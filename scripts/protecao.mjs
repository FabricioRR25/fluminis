/**
 * Diz ao navegador o que o site publicado pode carregar: só os próprios arquivos e a conta. Código injetado não roda.
 * Fica na página, e não no servidor, porque o GitHub Pages não deixa escolher os cabeçalhos.
 * @param {string | undefined} conta endereço do Supabase
 * @returns {import('vite').Plugin}
 */
export function protecao(conta) {
  const regras = [
    "default-src 'none'", "script-src 'self'", "style-src 'self'", "img-src 'self'", "font-src 'self'", "manifest-src 'self'", "worker-src 'self'",
    `connect-src 'self'${conta ? ` ${new URL(conta).origin}` : ''}`, "base-uri 'none'", "form-action 'none'",
  ];
  return {
    name: 'protecao',
    apply: 'build',
    transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: regras.join('; ') }, injectTo: 'head-prepend' }],
  };
}
