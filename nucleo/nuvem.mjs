// Conversa com o Supabase por HTTP: só o que o site usa. Não guarda nada; quem chama cuida da sessão.

const PAGINA = 1000;
const LOTE = 500;
const PRAZO_MS = 20_000;

/** `tipo`: sem-conexao (a rede não respondeu), acesso (a conta recusou) ou falha (o servidor não conseguiu). */
export class ErroDaNuvem extends Error {
  constructor(tipo, codigo) {
    super(`${tipo}${codigo ? `: ${codigo}` : ''}`);
    this.tipo = tipo;
    this.codigo = codigo;
  }
}

/**
 * O que um link de e-mail trouxe de volta no endereço do site. A sessão da confirmação é ignorada de propósito:
 * um link enviado por outra pessoa não pode colocar alguém na conta dela.
 * @param {string} hash
 * @returns {{ tipo: 'recuperar', acesso: string } | { tipo: 'confirmado' } | { tipo: 'vencido' } | null}
 */
export function lerRetorno(hash) {
  const campos = new URLSearchParams(hash.replace(/^#/, ''));
  if (campos.has('error') || campos.has('error_code')) return { tipo: 'vencido' };
  const acesso = campos.get('access_token');
  if (!acesso) return null;
  return campos.get('type') === 'recovery' ? { tipo: 'recuperar', acesso } : { tipo: 'confirmado' };
}

/**
 * @typedef {{ usuario: string, email: string, acesso: string, renovacao: string, expiraEm: number, planoOriginal?: true, dono?: true, privacidade?: string | null }} Sessao
 * @typedef {{ id: string, colecao: string, dados: any }} Linha
 * @typedef {{ id: string, email: string | null, assunto: 'exercicio' | 'treino' | 'privacidade', texto: string, criada_em: string, lida_em: string | null }} Mensagem
 * @param {{ url: string, chave: string, buscar?: (url: string, opcoes: RequestInit) => Promise<Response> }} opcoes
 */
export function criarNuvem({ url, chave, buscar = (...a) => fetch(...a) }) {
  const base = url.replace(/\/+$/, '');

  async function pedir(caminho, { metodo = 'POST', acesso = '', corpo = undefined, extras = {}, comTotal = false } = {}) {
    let resposta;
    let texto;
    try {
      resposta = await buscar(base + caminho, {
        method: metodo,
        headers: {
          apikey: chave,
          'Content-Type': 'application/json',
          ...(acesso && { Authorization: `Bearer ${acesso}` }),
          ...extras,
        },
        body: corpo && JSON.stringify(corpo),
        signal: AbortSignal.timeout(PRAZO_MS),
      });
      texto = await resposta.text();
    } catch {
      throw new ErroDaNuvem('sem-conexao');
    }
    let lido = null;
    try {
      lido = texto ? JSON.parse(texto) : null;
    } catch {
      // Página de erro ou de login de Wi-Fi no lugar da resposta esperada.
      throw new ErroDaNuvem('falha', `${resposta.status}`);
    }
    // Content-Range: 0-24/25. Sem ele, o total fica desconhecido (NaN).
    if (resposta.ok) return comTotal ? { lido, total: Number(resposta.headers.get('content-range')?.split('/')[1] ?? NaN) } : lido;
    const recusou = [400, 401, 403].includes(resposta.status);
    throw new ErroDaNuvem(recusou ? 'acesso' : 'falha', lido?.error_code ?? lido?.code ?? `${resposta.status}`);
  }

  /** @returns {Promise<Sessao>} */
  async function autenticar(modo, corpo) {
    const r = await pedir(`/auth/v1/token?grant_type=${modo}`, { corpo });
    return {
      usuario: r.user.id,
      email: r.user.email,
      acesso: r.access_token,
      renovacao: r.refresh_token,
      expiraEm: Date.now() + r.expires_in * 1000,
      // A versão do aviso que a pessoa aceitou. Ausente em uma sessão guardada antes de o aviso existir.
      privacidade: r.user.user_metadata?.privacidade ?? null,
      // Só o dono do banco altera app_metadata (supabase/plano-original.sql).
      ...(r.user.app_metadata?.plano_original === true && { planoOriginal: true }),
      // Decide só o que a tela mostra; quem pode ler as mensagens é o banco que confere (supabase/mensagens.sql).
      ...(r.user.app_metadata?.dono === true && { dono: true }),
    };
  }

  /** Pede um e-mail à conta; o link dele volta para `retorno`. */
  const comEmail = (caminho, corpo, retorno) => pedir(`/auth/v1/${caminho}?${new URLSearchParams({ redirect_to: retorno })}`, { corpo });

  return {
    criarConta: (/** @type {string} */ email, /** @type {string} */ senha, /** @type {string} */ retorno, /** @type {string} */ privacidade) =>
      comEmail('signup', { email, password: senha, data: { privacidade } }, retorno),
    reenviar: (/** @type {string} */ email, /** @type {string} */ retorno) => comEmail('resend', { type: 'signup', email }, retorno),
    recuperar: (/** @type {string} */ email, /** @type {string} */ retorno) => comEmail('recover', { email }, retorno),
    /** `acesso` vem do link de recuperação. Devolve o e-mail da conta. */
    trocarSenha: async (/** @type {string} */ acesso, /** @type {string} */ senha) =>
      /** @type {string} */ ((await pedir('/auth/v1/user', { metodo: 'PUT', acesso, corpo: { password: senha } })).email),
    entrar: (/** @type {string} */ email, /** @type {string} */ senha) => autenticar('password', { email, password: senha }),
    renovar: (/** @type {Sessao} */ sessao) => autenticar('refresh_token', { refresh_token: sessao.renovacao }),
    /** Encerra só a sessão deste aparelho. */
    sair: (/** @type {Pick<Sessao, 'acesso'>} */ sessao) => pedir('/auth/v1/logout?scope=local', { acesso: sessao.acesso }),

    aceitarPrivacidade: (/** @type {Sessao} */ sessao, /** @type {string} */ privacidade) =>
      pedir('/auth/v1/user', { metodo: 'PUT', acesso: sessao.acesso, corpo: { data: { privacidade } } }),
    /** O banco só aceita com a senha digitada há pouco (supabase/seguranca.sql). */
    apagarConta: (/** @type {Sessao} */ sessao) => pedir('/rest/v1/rpc/apagar_conta', { acesso: sessao.acesso, corpo: {} }),

    /** O banco preenche quem mandou. */
    enviarMensagem: (/** @type {Sessao} */ sessao, /** @type {Pick<Mensagem, 'assunto' | 'texto'>} */ { assunto, texto }) =>
      pedir('/rest/v1/mensagens', { acesso: sessao.acesso, extras: { Prefer: 'return=minimal' }, corpo: { assunto, texto } }),
    /** As mais novas primeiro. Só a conta dona recebe alguma. @returns {Promise<Mensagem[]>} */
    lerMensagens: (/** @type {Sessao} */ sessao) =>
      pedir('/rest/v1/mensagens?select=id,email,assunto,texto,criada_em,lida_em&order=criada_em.desc&limit=200', { metodo: 'GET', acesso: sessao.acesso }),
    marcarLida: (/** @type {Sessao} */ sessao, /** @type {string} */ id) =>
      pedir(`/rest/v1/mensagens?id=eq.${encodeURIComponent(id)}`, { metodo: 'PATCH', acesso: sessao.acesso, extras: { Prefer: 'return=minimal' }, corpo: { lida_em: new Date().toISOString() } }),
    apagarMensagem: (/** @type {Sessao} */ sessao, /** @type {string} */ id) =>
      pedir(`/rest/v1/mensagens?id=eq.${encodeURIComponent(id)}`, { metodo: 'DELETE', acesso: sessao.acesso, extras: { Prefer: 'return=minimal' } }),

    /** @returns {Promise<Linha[]>} */
    async baixar(/** @type {Sessao} */ sessao) {
      const linhas = [];
      // Continua depois do último id, e não por posição: uma linha criada no meio não faz pular outra.
      for (let ultimo = null; ;) {
        const filtro = new URLSearchParams({ select: 'id,colecao,dados', order: 'id.asc', limit: `${PAGINA}` });
        if (ultimo !== null) filtro.set('id', `gt.${ultimo}`);
        const { lido: pagina, total } = await pedir(`/rest/v1/registros?${filtro}`, {
          metodo: 'GET', acesso: sessao.acesso, extras: { Prefer: 'count=exact' }, comTotal: true,
        });
        linhas.push(...pagina);
        // Com o total, dispensa o pedido a mais que só confirmaria o fim.
        if (!pagina.length || pagina.length >= total) return linhas;
        ultimo = pagina.at(-1).id;
      }
    },

    async enviar(/** @type {Sessao} */ sessao, /** @type {Linha[]} */ linhas) {
      for (let i = 0; i < linhas.length; i += LOTE) {
        await pedir('/rest/v1/registros?on_conflict=usuario,id', {
          acesso: sessao.acesso,
          extras: { Prefer: 'resolution=merge-duplicates,return=minimal' },
          corpo: linhas.slice(i, i + LOTE).map(({ id, colecao, dados }) => ({
            usuario: sessao.usuario,
            id,
            colecao,
            dados,
            // Perfil importado de arquivo antigo não tem data: vale como o mais antigo.
            atualizado_em: dados.atualizadoEm ?? new Date(0).toISOString(),
          })),
        });
      }
    },
  };
}
