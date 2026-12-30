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
 * @typedef {{ usuario: string, email: string, acesso: string, renovacao: string, expiraEm: number }} Sessao
 * @typedef {{ id: string, colecao: string, dados: any }} Linha
 * @param {{ url: string, chave: string, buscar?: (url: string, opcoes: RequestInit) => Promise<Response> }} opcoes
 */
export function criarNuvem({ url, chave, buscar = (...a) => fetch(...a) }) {
  const base = url.replace(/\/+$/, '');

  async function pedir(caminho, { metodo = 'POST', acesso = '', corpo = undefined, extras = {} } = {}) {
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
    if (resposta.ok) return lido;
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
    };
  }

  return {
    entrar: (/** @type {string} */ email, /** @type {string} */ senha) => autenticar('password', { email, password: senha }),
    renovar: (/** @type {Sessao} */ sessao) => autenticar('refresh_token', { refresh_token: sessao.renovacao }),
    /** Encerra só a sessão deste aparelho. */
    sair: (/** @type {Sessao} */ sessao) => pedir('/auth/v1/logout?scope=local', { acesso: sessao.acesso }),

    /** @returns {Promise<Linha[]>} */
    async baixar(/** @type {Sessao} */ sessao) {
      const linhas = [];
      // Continua depois do último id, e não por posição: uma linha criada no meio não faz pular outra.
      for (let ultimo = null; ;) {
        const filtro = new URLSearchParams({ select: 'id,colecao,dados', order: 'id.asc', limit: `${PAGINA}` });
        if (ultimo !== null) filtro.set('id', `gt.${ultimo}`);
        const pagina = await pedir(`/rest/v1/registros?${filtro}`, { metodo: 'GET', acesso: sessao.acesso });
        if (!pagina.length) return linhas;
        linhas.push(...pagina);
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
