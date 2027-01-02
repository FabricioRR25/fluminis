import test from 'node:test';
import assert from 'node:assert/strict';
import { criarNuvem, lerRetorno } from '../nucleo/nuvem.mjs';

const sessao = { usuario: 'u1', email: 'a@exemplo.com', acesso: 'token', renovacao: 'r1', expiraEm: 0 };
const resposta = (status, corpo) => new Response(corpo === undefined ? null : JSON.stringify(corpo), { status });

/** Troca a rede por uma função e guarda os pedidos feitos. */
function comRede(responder) {
  const pedidos = [];
  const nuvem = criarNuvem({
    url: 'https://banco.exemplo/', chave: 'publica',
    buscar: async (url, opcoes) => {
      const pedido = { url: new URL(url), ...opcoes, corpo: opcoes.body && JSON.parse(opcoes.body) };
      pedidos.push(pedido);
      return responder(pedido);
    },
  });
  return { nuvem, pedidos };
}

test('baixar segue até acabar, mesmo se o servidor entregar páginas menores', async () => {
  const todas = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id, colecao: 'pesos', dados: { id } }));
  const { nuvem } = comRede(({ url }) => {
    const depois = url.searchParams.get('id')?.replace('gt.', '') ?? '';
    return resposta(200, todas.filter((l) => l.id > depois).slice(0, 2));
  });
  assert.deepEqual((await nuvem.baixar(sessao)).map((l) => l.id), ['a', 'b', 'c', 'd', 'e']);
});

test('com o total na resposta, baixar para na última página, sem um pedido a mais', async () => {
  const todas = ['a', 'b', 'c'].map((id) => ({ id, colecao: 'pesos', dados: { id } }));
  const { nuvem, pedidos } = comRede(({ url }) => {
    const depois = url.searchParams.get('id')?.replace('gt.', '') ?? '';
    const restam = todas.filter((l) => l.id > depois);
    return new Response(JSON.stringify(restam.slice(0, 2)), { headers: { 'content-range': `0-1/${restam.length}` } });
  });
  assert.deepEqual((await nuvem.baixar(sessao)).map((l) => l.id), ['a', 'b', 'c']);
  assert.equal(pedidos.length, 2);
});

test('enviar divide em lotes e usa a data do registro como versão', async () => {
  const { nuvem, pedidos } = comRede(() => resposta(201));
  const linhas = Array.from({ length: 501 }, (_, i) => ({ id: `p${i}`, colecao: 'pesos', dados: { id: `p${i}`, atualizadoEm: '2027-01-04T10:00:00Z' } }));
  await nuvem.enviar(sessao, linhas);
  assert.deepEqual(pedidos.map((p) => p.corpo.length), [500, 1]);
  assert.equal(pedidos[0].url.searchParams.get('on_conflict'), 'usuario,id');
  assert.equal(pedidos[0].headers.Authorization, 'Bearer token');
  assert.deepEqual(pedidos[1].corpo[0], {
    usuario: 'u1', id: 'p500', colecao: 'pesos', dados: linhas[500].dados, atualizado_em: '2027-01-04T10:00:00Z',
  });
});

test('entrar devolve a sessão; senha errada tem erro próprio', async () => {
  const certo = comRede(() => resposta(200, {
    access_token: 't', refresh_token: 'r', expires_in: 3600, user: { id: 'u1', email: 'a@exemplo.com' },
  }));
  const antes = Date.now();
  const { expiraEm, ...resto } = await certo.nuvem.entrar('a@exemplo.com', 'senha');
  assert.deepEqual(resto, { usuario: 'u1', email: 'a@exemplo.com', acesso: 't', renovacao: 'r', privacidade: null });
  assert.ok(expiraEm >= antes + 3_600_000);
  // O plano original depende da marca que só o dono do banco põe; a que a própria pessoa altera não vale.
  const comUsuario = (user) => comRede(() => resposta(200, { access_token: 't', refresh_token: 'r', expires_in: 3600, user: { id: 'u1', email: 'a@exemplo.com', ...user } }));
  assert.equal((await comUsuario({ app_metadata: { plano_original: true } }).nuvem.renovar(sessao)).planoOriginal, true);
  assert.equal((await comUsuario({ user_metadata: { plano_original: true }, app_metadata: {} }).nuvem.entrar('a@exemplo.com', 'senha')).planoOriginal, undefined);
  const errado = comRede(() => resposta(400, { error_code: 'invalid_credentials' }));
  await assert.rejects(errado.nuvem.entrar('a@exemplo.com', 'x'), { tipo: 'acesso', codigo: 'invalid_credentials' });
});

test('só a recusa da conta encerra a sessão; queda de rede ou do servidor, não', async () => {
  const tipoDe = async (responder) => comRede(responder).nuvem.renovar(sessao).then(() => null, (e) => e.tipo);
  assert.equal(await tipoDe(() => resposta(400, { error_code: 'refresh_token_not_found' })), 'acesso');
  assert.equal(await tipoDe(() => resposta(429, {})), 'falha');
  assert.equal(await tipoDe(() => new Response('<html>', { status: 503 })), 'falha');
  assert.equal(await tipoDe(() => { throw new TypeError('sem rede'); }), 'sem-conexao');
});

const SITE = 'https://site.exemplo/treino/';

test('criar conta, reenviar e recuperar mandam o endereço de volta', async () => {
  const { nuvem, pedidos } = comRede(() => resposta(200, {}));
  await nuvem.criarConta('a@exemplo.com', 'senha-longa', SITE, '2027-01-02');
  await nuvem.reenviar('a@exemplo.com', SITE);
  await nuvem.recuperar('a@exemplo.com', SITE);
  assert.deepEqual(pedidos.map((p) => [p.url.pathname, p.url.searchParams.get('redirect_to'), p.corpo]), [
    ['/auth/v1/signup', SITE, { email: 'a@exemplo.com', password: 'senha-longa', data: { privacidade: '2027-01-02' } }],
    ['/auth/v1/resend', SITE, { type: 'signup', email: 'a@exemplo.com' }],
    ['/auth/v1/recover', SITE, { email: 'a@exemplo.com' }],
  ]);
});

test('trocar a senha usa o acesso do link e devolve o e-mail', async () => {
  const { nuvem, pedidos } = comRede(() => resposta(200, { id: 'u1', email: 'a@exemplo.com' }));
  assert.equal(await nuvem.trocarSenha('do-link', 'senha-nova'), 'a@exemplo.com');
  assert.equal(pedidos[0].method, 'PUT');
  assert.equal(pedidos[0].url.pathname, '/auth/v1/user');
  assert.equal(pedidos[0].headers.Authorization, 'Bearer do-link');
  assert.deepEqual(pedidos[0].corpo, { password: 'senha-nova' });
});

test('o retorno do e-mail é reconhecido, sem confundir com as abas', () => {
  assert.equal(lerRetorno(''), null);
  assert.equal(lerRetorno('#calendario'), null);
  assert.deepEqual(lerRetorno('#access_token=t&refresh_token=r&type=recovery'), { tipo: 'recuperar', acesso: 't' });
  // A sessão da confirmação não é repassada: um link de outra pessoa não pode entrar na conta dela.
  assert.deepEqual(lerRetorno('#access_token=t&refresh_token=r&type=signup'), { tipo: 'confirmado' });
  assert.deepEqual(lerRetorno('#error=access_denied&error_code=otp_expired&error_description=x'), { tipo: 'vencido' });
});

test('a mensagem leva só o assunto e o texto; quem mandou é o banco que diz', async () => {
  const { nuvem, pedidos } = comRede(() => resposta(201));
  await nuvem.enviarMensagem(sessao, { assunto: 'exercicio', texto: 'Falta a remada', email: 'outro@exemplo.com' });
  assert.equal(pedidos[0].url.pathname, '/rest/v1/mensagens');
  assert.deepEqual(pedidos[0].corpo, { assunto: 'exercicio', texto: 'Falta a remada' });
  assert.equal(pedidos[0].headers.Authorization, 'Bearer token');
  await nuvem.marcarLida(sessao, 'm1');
  await nuvem.apagarMensagem(sessao, 'm1');
  assert.deepEqual(pedidos.slice(1).map((p) => [p.method, p.url.search]), [['PATCH', '?id=eq.m1'], ['DELETE', '?id=eq.m1']]);
});

test('a conta dona vem só do que o banco marcou', async () => {
  const usuario = (extra) => comRede(() => resposta(200, { user: { id: 'u1', email: 'a@exemplo.com', ...extra }, access_token: 't', refresh_token: 'r', expires_in: 3600 })).nuvem;
  assert.equal((await usuario({ app_metadata: { dono: true } }).entrar('a@exemplo.com', 'senha')).dono, true);
  assert.equal((await usuario({ user_metadata: { dono: true }, app_metadata: {} }).entrar('a@exemplo.com', 'senha')).dono, undefined);
});

test('o aceite da privacidade fica na conta, e apagar usa a sessão que acabou de digitar a senha', async () => {
  const { nuvem, pedidos } = comRede(({ url }) => resposta(url.pathname.endsWith('/token') ? 200 : 204, url.pathname.endsWith('/token')
    ? { access_token: 't', refresh_token: 'r', expires_in: 3600, user: { id: 'u1', email: 'a@exemplo.com', user_metadata: { privacidade: '2027-01-02' } } } : undefined));
  const nova = await nuvem.entrar('a@exemplo.com', 'senha');
  assert.equal(nova.privacidade, '2027-01-02');
  await nuvem.aceitarPrivacidade(nova, '2028-01-01');
  await nuvem.apagarConta(nova);
  assert.deepEqual(pedidos.slice(1).map((p) => [p.method, p.url.pathname, p.corpo, p.headers.Authorization]), [
    ['PUT', '/auth/v1/user', { data: { privacidade: '2028-01-01' } }, 'Bearer t'],
    ['POST', '/rest/v1/rpc/apagar_conta', {}, 'Bearer t'],
  ]);
});
