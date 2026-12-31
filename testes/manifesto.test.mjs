import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('a identidade do aplicativo é a pasta do site, e não o domínio', () => {
  const manifesto = JSON.parse(readFileSync(new URL('../public/manifest.webmanifest', import.meta.url), 'utf8'));
  // O navegador resolve `id` pela raiz do domínio: "./" dava a mesma identidade a todos os sites do github.io da pessoa,
  // e o celular com um deles instalado não deixava instalar o outro. Sem `id`, vale o `start_url`, que tem a pasta.
  assert.equal(manifesto.id, undefined);
  assert.equal(manifesto.start_url, './');
});
