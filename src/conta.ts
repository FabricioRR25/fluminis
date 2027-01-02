import { useCallback, useEffect, useRef, useState } from 'react';
import { criarNuvem, ErroDaNuvem, lerRetorno } from '../nucleo/nuvem.mjs';
import { VERSAO_DA_PRIVACIDADE } from '../nucleo/regras.mjs';
import type { Mensagem, Sessao } from '../nucleo/nuvem.mjs';
import { apagarTudo, contarPendentes, esquecerEnvios, lerPendentes, marcarEnviados, temDados, unirComConta } from './banco';

const PREFIXO = 'treino-2027:';
const SESSAO = `${PREFIXO}sessao`;
/** Conta à qual pertencem os dados deste aparelho; continua depois de sair. */
const DONO = `${PREFIXO}dono`;

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const chave = import.meta.env.VITE_SUPABASE_CHAVE_PUBLICA as string | undefined;
const nuvem = url && chave ? criarNuvem({ url, chave }) : null;

/** Para onde o link do e-mail volta: este mesmo site, sem a aba aberta. */
const ENDERECO = location.origin + location.pathname;

// Lido uma vez, antes de as abas usarem o endereço, e apagado para não ficar no histórico.
const APAGADA = `${PREFIXO}conta-apagada`;
const retornoInicial = !nuvem ? null : sessionStorage.getItem(APAGADA) ? { tipo: 'apagada' as const } : lerRetorno(location.hash);
sessionStorage.removeItem(APAGADA);
if (retornoInicial) history.replaceState(null, '', ENDERECO);

/** `encerrada`: a conta recusou renovar o acesso; é preciso digitar a senha de novo. */
type SessaoLocal = Sessao & { encerrada?: true };

function ler<T>(nome: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(nome) ?? 'null');
  } catch {
    return null;
  }
}
const lerSessao = () => (nuvem ? ler<SessaoLocal>(SESSAO) : null);
const guardarSessao = (sessao: SessaoLocal) => localStorage.setItem(SESSAO, JSON.stringify(sessao));

/** Uma operação da conta por vez, contando todas as abas: o código de renovação só pode ser usado uma vez. */
const comTrava = <T,>(acao: () => Promise<T>): Promise<T> =>
  (navigator.locks ? navigator.locks.request(`${PREFIXO}conta`, acao) as Promise<T> : acao());

export type Situacao = 'sincronizando' | 'sincronizado' | 'sem-conexao' | 'falha' | 'nao-reconhecido' | 'encerrada';

async function renovar(sessao: Sessao) {
  try {
    const nova = await nuvem!.renovar(sessao);
    guardarSessao(nova);
    return nova;
  } catch (erro) {
    if (!(erro instanceof ErroDaNuvem && erro.tipo === 'acesso')) throw erro;
    guardarSessao({ ...sessao, encerrada: true });
    return null;
  }
}

/** Um pedido em nome de quem entrou. Renova o acesso vencido e tenta mais uma vez. */
const comAcesso = <T,>(acao: (sessao: Sessao) => Promise<T>) => comTrava(async () => {
  const semSessao = () => new ErroDaNuvem('acesso', 'encerrada');
  let sessao: Sessao | null = lerSessao();
  if (!sessao || (sessao as SessaoLocal).encerrada) throw semSessao();
  if (sessao.expiraEm - 60_000 < Date.now()) sessao = await renovar(sessao);
  if (!sessao) throw semSessao();
  try {
    return await acao(sessao);
  } catch (erro) {
    if (!(erro instanceof ErroDaNuvem && erro.tipo === 'acesso')) throw erro;
    const nova = await renovar(sessao);
    if (!nova) throw semSessao();
    return acao(nova);
  }
});

/** Depois de um registro, só ele sobe. O banco recusa o que for mais velho do que já tem (supabase/esquema.sql). */
async function soEnviar(): Promise<Resultado> {
  const fim = (situacao: Situacao): Resultado => ({ situacao, recebeu: false, perfilMudou: false });
  try {
    await comAcesso(async (sessao) => {
      const { enviar, versoes } = await lerPendentes();
      await nuvem!.enviar(sessao, enviar);
      await marcarEnviados(versoes);
    });
    return fim('sincronizado');
  } catch (erro) {
    if (lerSessao()?.encerrada) return fim('encerrada');
    return fim(erro instanceof ErroDaNuvem && erro.tipo === 'sem-conexao' ? 'sem-conexao' : 'falha');
  }
}

interface Resultado { situacao: Situacao; recebeu: boolean; perfilMudou: boolean }

async function baixarUnirEnviar(): Promise<Resultado> {
  const resultado: Resultado = { situacao: 'sincronizado', recebeu: false, perfilMudou: false };
  const fim = (situacao: Situacao) => ({ ...resultado, situacao });
  try {
    let sessao: SessaoLocal | null = lerSessao();
    if (!sessao || sessao.encerrada) return fim('encerrada');
    if (sessao.expiraEm - 60_000 < Date.now()) sessao = await renovar(sessao);
    if (!sessao) return fim('encerrada');

    let linhas;
    try {
      linhas = await nuvem!.baixar(sessao);
    } catch (erro) {
      // O relógio do aparelho pode estar errado e o acesso ter vencido antes do previsto.
      if (!(erro instanceof ErroDaNuvem && erro.tipo === 'acesso')) throw erro;
      sessao = await renovar(sessao);
      if (!sessao) return fim('encerrada');
      linhas = await nuvem!.baixar(sessao);
    }

    const { problemas, enviar, versoes, recebeu, perfilMudou } = await unirComConta(linhas);
    Object.assign(resultado, { recebeu, perfilMudou });
    if (problemas.length) return fim('nao-reconhecido');
    await nuvem!.enviar(sessao, enviar);
    await marcarEnviados(versoes);
    return resultado;
  } catch (erro) {
    return fim(erro instanceof ErroDaNuvem && erro.tipo === 'sem-conexao' ? 'sem-conexao' : 'falha');
  }
}

/** Apaga também os rascunhos e recarrega, para nada do que estava na memória ser gravado de novo. */
async function limparAparelho(depois?: SessaoLocal) {
  await apagarTudo();
  Object.keys(localStorage).filter((k) => k.startsWith(PREFIXO)).forEach((k) => localStorage.removeItem(k));
  if (depois) assumir(depois);
  location.reload();
}

function assumir(sessao: SessaoLocal) {
  guardarSessao(sessao);
  localStorage.setItem(DONO, JSON.stringify({ usuario: sessao.usuario, email: sessao.email }));
}

const MENSAGENS: Record<string, string> = {
  invalid_credentials: 'E-mail ou senha incorretos.',
  email_not_confirmed: 'Falta confirmar o e-mail. Abra o link que enviamos ou peça outro.',
  over_request_rate_limit: 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.',
  over_email_send_rate_limit: 'Muitos e-mails enviados em pouco tempo. Espere alguns minutos e tente de novo.',
  weak_password: 'Esta senha é fácil de descobrir. Use uma mais longa, com letras e números.',
  same_password: 'A nova senha precisa ser diferente da atual.',
  email_address_invalid: 'Confira o e-mail digitado.',
  validation_failed: 'Confira o e-mail digitado.',
  email_address_not_authorized: 'O site ainda não consegue enviar e-mails para este endereço. Avise quem cuida do site.',
  signup_disabled: 'O site não está aceitando contas novas no momento.',
  P0005: 'Você já mandou 5 mensagens nas últimas 24 horas. Tente de novo amanhã.',
  P0007: 'Não deu para confirmar a senha. Tente de novo.',
  PGRST202: 'Apagar a conta ainda não foi ligado neste site. Escreva em Conta > Privacidade.',
  PGRST205: 'As mensagens ainda não foram ligadas neste site.',
  encerrada: 'Seu acesso terminou. Entre de novo em Conta.',
};

function mensagemDeErro(erro: unknown) {
  if (!(erro instanceof ErroDaNuvem)) return 'Algo deu errado. Recarregue a página e tente de novo.';
  if (erro.tipo === 'sem-conexao') return 'Sem conexão com a conta. Confira a internet e tente de novo.';
  return MENSAGENS[erro.codigo ?? ''] ?? 'A conta não respondeu como esperado. Tente de novo daqui a pouco.';
}

/** Faz o pedido e devolve o erro para mostrar; vazio quando deu certo. */
async function tentar(acao: () => Promise<unknown>) {
  try {
    await acao();
    return '';
  } catch (erro) {
    return mensagemDeErro(erro);
  }
}

export interface OutraConta {
  /** E-mail da conta a que pertencem os dados que já estão no aparelho. */
  email: string;
  pendentes: number;
  unir: () => Promise<void>;
  substituir: () => Promise<void>;
  cancelar: () => void;
}

export interface Conta {
  /** Falso quando o endereço e a chave pública não foram informados ao gerar o site. */
  configurada: boolean;
  /** E-mail de quem entrou; `null` fora da conta. */
  email: string | null;
  /** Conta que pode escolher o plano original: a dona do site ou a marcada no banco para isso. */
  planoOriginal: boolean;
  /** Conta marcada no banco para ler as mensagens do site. */
  dono: boolean;
  /** A conta ainda não aceitou o aviso de privacidade atual e está respondendo. */
  faltaAceitar: boolean;
  caixa: Caixa;
  situacao: Situacao;
  pendentes: number;
  sincronizar: () => Promise<void>;
  /** Sobe só o que mudou aqui, sem baixar a conta de novo. */
  enviar: () => Promise<void>;
  /** Os dados da conta já chegaram desde que a pessoa entrou ou abriu o site. */
  buscou: boolean;
  buscarDeNovo: () => void;
  /** O que o link do e-mail trouxe; `null` em uma abertura comum. */
  retorno: typeof retornoInicial;
  esquecerRetorno: () => void;
  // Estes devolvem o erro para mostrar; vazio quando deu certo.
  criarConta: (email: string, senha: string) => Promise<string>;
  reenviar: (email: string) => Promise<string>;
  recuperar: (email: string) => Promise<string>;
  trocarSenha: (senha: string) => Promise<string>;
  enviarMensagem: (mensagem: Pick<Mensagem, 'assunto' | 'texto'>) => Promise<string>;
  aceitarPrivacidade: () => Promise<string>;
  /** Apaga a conta e os dados deste aparelho, e recarrega a página. */
  apagarConta: (senha: string) => Promise<string>;
  /** Devolve um erro para mostrar, ou a pergunta a fazer quando os dados daqui são de outra conta. */
  entrar: (email: string, senha: string) => Promise<{ erro?: string; semConfirmar?: boolean; outra?: OutraConta }>;
  sair: (apagar: boolean) => Promise<void>;
}

export function textoDaSincronizacao({ situacao, pendentes }: Pick<Conta, 'situacao' | 'pendentes'>) {
  const faltam = pendentes ? `, ${pendentes} para enviar` : '';
  if (situacao === 'encerrada') return `Entre de novo em Conta para sincronizar${faltam}`;
  if (situacao === 'sem-conexao') return `Sem conexão${faltam}`;
  if (situacao === 'falha' || situacao === 'nao-reconhecido') return `Não sincronizado${faltam}`;
  if (pendentes) return `Pendente${faltam}`;
  return situacao === 'sincronizado' ? 'Sincronizado' : 'Sincronizando…';
}

/** As mensagens das pessoas, para a conta dona. `null` até chegarem. */
export function useMensagens(dono: boolean) {
  const [mensagens, setMensagens] = useState<Mensagem[] | null>(null);
  const [erro, setErro] = useState('');
  const fazer = useCallback((acao?: (s: Sessao) => Promise<unknown>) => tentar(async () => {
    setMensagens(await comAcesso(async (s) => {
      await acao?.(s);
      return nuvem!.lerMensagens(s);
    }));
  }).then(setErro), []);
  useEffect(() => {
    if (!dono) return;
    const aoVoltar = () => { if (document.visibilityState === 'visible') void fazer(); };
    aoVoltar();
    document.addEventListener('visibilitychange', aoVoltar);
    return () => document.removeEventListener('visibilitychange', aoVoltar);
  }, [dono, fazer]);
  return {
    mensagens, erro,
    atualizar: () => fazer(),
    marcarLida: (id: string) => fazer((s) => nuvem!.marcarLida(s, id)),
    apagar: (id: string) => fazer((s) => nuvem!.apagarMensagem(s, id)),
  };
}
export type Caixa = ReturnType<typeof useMensagens>;

/** Uma sessão guardada antes de o aviso existir não diz se a pessoa aceitou; a próxima renovação diz. */
const semAceite = (sessao: Sessao | null) => sessao?.privacidade !== undefined && sessao.privacidade !== VERSAO_DA_PRIVACIDADE;

export function useConta(pendentes: number, aoAtualizar: (mudou: { recebeu: boolean; perfilMudou: boolean }) => Promise<void>): Conta {
  const [sessao, setSessao] = useState(lerSessao);
  const [situacao, setSituacao] = useState<Situacao>('sincronizando');
  const [buscou, setBuscou] = useState(false);
  const [retorno, setRetorno] = useState(retornoInicial);
  // Decidido ao abrir o site ou ao entrar: se surgisse depois, interromperia um treino em andamento.
  const [faltaAceitar, setFaltaAceitar] = useState(() => navigator.onLine && semAceite(lerSessao()));
  // Sem resposta da conta não dá para aceitar, e ninguém fica sem treino por isso.
  if (faltaAceitar && (situacao === 'sem-conexao' || situacao === 'falha')) setFaltaAceitar(false);
  const caixa = useMensagens(sessao?.dono === true && !sessao.encerrada);
  const rodando = useRef<Promise<void> | null>(null);
  const repetir = useRef(false);
  /** Falta uma volta completa: ao abrir o site, ao voltar para ele, ao trocar de conta ou depois de uma falha. */
  const completa = useRef(true);

  const rodarUma = useCallback((): Promise<void> => {
    if (!lerSessao()) return Promise.resolve();
    // Um registro salvo durante o envio pede mais uma volta, em vez de outra em paralelo.
    if (rodando.current) {
      repetir.current = true;
      return rodando.current;
    }
    const rodar = async () => {
      do {
        repetir.current = false;
        const inteira = completa.current;
        completa.current = false;
        const { situacao: nova, recebeu, perfilMudou } = await (inteira ? comTrava(baixarUnirEnviar) : soEnviar());
        if (nova !== 'sincronizado') completa.current = true;
        // Os dados primeiro: a tela de perfil não pode aparecer antes do perfil que acabou de chegar.
        await aoAtualizar({ recebeu, perfilMudou });
        setSituacao(nova);
        if (nova === 'sincronizado') setBuscou(true);
      } while (repetir.current);
      setSessao(lerSessao());
    };
    rodando.current = rodar().finally(() => { rodando.current = null; });
    return rodando.current;
  }, [aoAtualizar]);
  const sincronizar = useCallback(() => { completa.current = true; return rodarUma(); }, [rodarUma]);

  useEffect(() => {
    // Voltar à aba dispara dois eventos; o segundo encontra a sincronização em andamento.
    const aoVoltar = () => {
      if (document.visibilityState === 'visible' && !rodando.current) void sincronizar();
    };
    const semRede = () => setSituacao((atual) => (atual === 'encerrada' ? atual : 'sem-conexao'));
    const outraAba = (e: StorageEvent) => {
      if (e.key !== SESSAO && e.key !== null) return;
      const nova = lerSessao();
      setSessao(nova);
      if (nova?.encerrada) setSituacao('encerrada');
      // Outra pessoa entrou pela outra aba: o que foi buscado antes não vale para ela.
      const antes = e.oldValue ? (JSON.parse(e.oldValue) as SessaoLocal).usuario : null;
      if (nova && nova.usuario !== antes) {
        setBuscou(false);
        setSituacao('sincronizando');
        setFaltaAceitar(semAceite(nova));
        void sincronizar();
      }
    };
    aoVoltar();
    window.addEventListener('focus', aoVoltar);
    window.addEventListener('online', aoVoltar);
    window.addEventListener('offline', semRede);
    window.addEventListener('storage', outraAba);
    document.addEventListener('visibilitychange', aoVoltar);
    return () => {
      window.removeEventListener('focus', aoVoltar);
      window.removeEventListener('online', aoVoltar);
      window.removeEventListener('offline', semRede);
      window.removeEventListener('storage', outraAba);
      document.removeEventListener('visibilitychange', aoVoltar);
    };
  }, [sincronizar]);

  const comecar = async (nova: SessaoLocal) => {
    await comTrava(async () => assumir(nova));
    setBuscou(false);
    setSituacao('sincronizando');
    setSessao(nova);
    setFaltaAceitar(semAceite(nova));
    // Pede ao navegador para não descartar os dados quando faltar espaço.
    void navigator.storage?.persist?.().catch(() => {});
    await sincronizar();
  };

  return {
    configurada: nuvem !== null,
    email: sessao?.email ?? null,
    planoOriginal: sessao?.planoOriginal === true || sessao?.dono === true,
    dono: sessao?.dono === true,
    faltaAceitar,
    caixa,
    situacao: sessao?.encerrada ? 'encerrada' : situacao,
    pendentes,
    sincronizar,
    enviar: rodarUma,
    buscou,
    buscarDeNovo: () => {
      setSituacao('sincronizando');
      void sincronizar();
    },
    retorno,
    esquecerRetorno: () => setRetorno(null),
    criarConta: (email, senha) => tentar(async () => {
      try {
        await nuvem!.criarConta(email, senha, ENDERECO, VERSAO_DA_PRIVACIDADE);
      } catch (erro) {
        // Mesma resposta de uma conta nova, para não revelar quem já tem cadastro.
        if (!(erro instanceof ErroDaNuvem && ['user_already_exists', 'email_exists'].includes(erro.codigo ?? ''))) throw erro;
      }
    }),
    reenviar: (email) => tentar(() => nuvem!.reenviar(email, ENDERECO)),
    recuperar: (email) => tentar(() => nuvem!.recuperar(email, ENDERECO)),
    enviarMensagem: (mensagem) => tentar(() => comAcesso((s) => nuvem!.enviarMensagem(s, mensagem))),
    aceitarPrivacidade: () => tentar(async () => {
      await comAcesso(async (s) => {
        await nuvem!.aceitarPrivacidade(s, VERSAO_DA_PRIVACIDADE);
        guardarSessao({ ...s, privacidade: VERSAO_DA_PRIVACIDADE });
      });
      setSessao(lerSessao());
      setFaltaAceitar(false);
    }),
    apagarConta: (senha) => tentar(() => comTrava(async () => {
      const atual = lerSessao();
      if (!atual) throw new ErroDaNuvem('acesso', 'encerrada');
      const nova = await nuvem!.entrar(atual.email, senha);
      try {
        await nuvem!.apagarConta(nova);
      } catch (erro) {
        void nuvem!.sair(nova).catch(() => {});
        throw erro;
      }
      sessionStorage.setItem(APAGADA, '1');
      await limparAparelho();
    })),
    trocarSenha: async (senha) => {
      if (retorno?.tipo !== 'recuperar') return 'Este link não vale mais. Peça outro.';
      const { acesso } = retorno;
      try {
        await nuvem!.trocarSenha(acesso, senha);
      } catch (erro) {
        const venceu = erro instanceof ErroDaNuvem && erro.tipo === 'acesso' && !MENSAGENS[erro.codigo ?? ''];
        return venceu ? 'Este link não vale mais. Peça outro.' : mensagemDeErro(erro);
      }
      // O acesso do link só servia para isto.
      void nuvem!.sair({ acesso }).catch(() => {});
      return '';
    },
    entrar: async (email, senha) => {
      try {
        const nova = await nuvem!.entrar(email, senha);
        const dono = ler<{ usuario: string; email: string }>(DONO);
        if (!dono || dono.usuario === nova.usuario || !(await temDados())) {
          await comecar(nova);
          return {};
        }
        return {
          outra: {
            email: dono.email,
            pendentes: await contarPendentes(),
            unir: async () => {
              await esquecerEnvios();
              await comecar(nova);
            },
            substituir: () => comTrava(() => limparAparelho(nova)),
            cancelar: () => { void nuvem!.sair(nova).catch(() => {}); },
          },
        };
      } catch (erro) {
        return { erro: mensagemDeErro(erro), semConfirmar: erro instanceof ErroDaNuvem && erro.codigo === 'email_not_confirmed' };
      }
    },
    sair: (apagar) => comTrava(async () => {
      const atual = lerSessao();
      localStorage.removeItem(SESSAO);
      // Sem internet, a sessão deste aparelho já foi esquecida; o servidor a encerra com o tempo.
      if (atual && !atual.encerrada) await nuvem!.sair(atual).catch(() => {});
      if (apagar) await limparAparelho();
      setSessao(null);
    }),
  };
}
