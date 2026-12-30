// Guarda o site inteiro no aparelho, para abrir sem internet. Só arquivos: os registros ficam no IndexedDB.
// VERSAO e ARQUIVOS são escritos por scripts/sem-internet.mjs ao gerar o site.
/* global VERSAO, ARQUIVOS */

const PREFIXO = 'treino-2027-';
const CACHE = PREFIXO + VERSAO;

self.addEventListener('install', (evento) => {
  evento.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // Tudo ou nada, e direto da rede: o cache do navegador pode ter um arquivo da versão anterior.
    await cache.addAll(ARQUIVOS.map((arquivo) => new Request(arquivo, { cache: 'reload' })));
    // A página aberta continua como está; a versão nova aparece na próxima abertura.
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil((async () => {
    // O endereço github.io é dividido com outros sites da mesma pessoa: só apaga o que é deste.
    const antigos = (await caches.keys()).filter((nome) => nome.startsWith(PREFIXO) && nome !== CACHE);
    await Promise.all(antigos.map((nome) => caches.delete(nome)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (evento) => {
  const { request } = evento;
  // O Supabase fica de fora: dados da conta nunca são guardados aqui.
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  evento.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const guardado = await cache.match(request.mode === 'navigate' ? 'index.html' : request, { ignoreSearch: true });
    return guardado ?? fetch(request);
  })());
});
