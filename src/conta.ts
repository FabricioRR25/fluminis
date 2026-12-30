import { useCallback, useEffect, useRef, useState } from 'react';
import { criarNuvem, ErroDaNuvem } from '../nucleo/nuvem.mjs';
import type { Sessao } from '../nucleo/nuvem.mjs';
import { apagarTudo, contarPendentes, esquecerEnvios, marcarEnviados, temDados, unirComConta } from './banco';

const PREFIXO = 'treino-2027:';
const SESSAO = `${PREFIXO}sessao`;
/** Conta à qual pertencem os dados deste aparelho; continua depois de sair. */
const DONO = `${PREFIXO}dono`;

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const chave = import.meta.env.VITE_SUPABASE_CHAVE_PUBLICA as string | undefined;
const nuvem = url && chave ? criarNuvem({ url, chave }) : null;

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

function mensagemDeEntrada(erro: unknown) {
  if (!(erro instanceof ErroDaNuvem)) return 'Não consegui entrar. Recarregue a página e tente de novo.';
  if (erro.tipo === 'sem-conexao') return 'Sem conexão com a conta. Confira a internet e tente de novo.';
  if (erro.codigo === 'invalid_credentials') return 'E-mail ou senha incorretos.';
  if (erro.codigo === 'email_not_confirmed') return 'O e-mail desta conta ainda não foi confirmado no painel do Supabase.';
  if (erro.codigo === 'over_request_rate_limit') return 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.';
  return 'A conta não respondeu como esperado. Tente de novo daqui a pouco.';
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
  situacao: Situacao;
  pendentes: number;
  sincronizar: () => Promise<void>;
  /** Devolve um erro para mostrar, ou a pergunta a fazer quando os dados daqui são de outra conta. */
  entrar: (email: string, senha: string) => Promise<{ erro?: string; outra?: OutraConta }>;
  sair: (apagar: boolean) => Promise<void>;
}

export function textoDaSincronizacao({ situacao, pendentes }: Pick<Conta, 'situacao' | 'pendentes'>) {
  const faltam = pendentes ? `, ${pendentes} para enviar` : '';
  if (situacao === 'encerrada') return `Entre de novo em Ajustes para sincronizar${faltam}`;
  if (situacao === 'sem-conexao') return `Sem conexão${faltam}`;
  if (situacao === 'falha' || situacao === 'nao-reconhecido') return `Não sincronizado${faltam}`;
  if (pendentes) return `Pendente${faltam}`;
  return situacao === 'sincronizado' ? 'Sincronizado' : 'Sincronizando…';
}

export function useConta(pendentes: number, aoAtualizar: (perfilMudou: boolean) => Promise<void>): Conta {
  const [sessao, setSessao] = useState(lerSessao);
  const [situacao, setSituacao] = useState<Situacao>('sincronizando');
  const rodando = useRef<Promise<void> | null>(null);
  const repetir = useRef(false);

  const sincronizar = useCallback((): Promise<void> => {
    if (!lerSessao()) return Promise.resolve();
    // Um registro salvo durante o envio pede mais uma volta, em vez de outra em paralelo.
    if (rodando.current) {
      repetir.current = true;
      return rodando.current;
    }
    const rodar = async () => {
      do {
        repetir.current = false;
        const { situacao: nova, perfilMudou } = await comTrava(baixarUnirEnviar);
        setSituacao(nova);
        await aoAtualizar(perfilMudou);
      } while (repetir.current);
      setSessao(lerSessao());
    };
    rodando.current = rodar().finally(() => { rodando.current = null; });
    return rodando.current;
  }, [aoAtualizar]);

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
    setSessao(nova);
    setSituacao('sincronizando');
    // Pede ao navegador para não descartar os dados quando faltar espaço.
    void navigator.storage?.persist?.().catch(() => {});
    await sincronizar();
  };

  return {
    configurada: nuvem !== null,
    email: sessao?.email ?? null,
    situacao: sessao?.encerrada ? 'encerrada' : situacao,
    pendentes,
    sincronizar,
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
        return { erro: mensagemDeEntrada(erro) };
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
