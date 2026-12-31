import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const ler = (arquivo) => readFileSync(new URL(`../${arquivo}`, import.meta.url), 'utf8');

test('o nome do site é o mesmo em todo lugar que a pessoa vê', () => {
  const nome = ler('src/nome.ts').match(/NOME = '(.+)'/)[1];
  assert.equal(JSON.parse(ler('public/manifest.webmanifest')).name, nome);
  assert.match(ler('index.html'), new RegExp(`<title>${nome}</title>`));
  assert.match(ler('index.html'), new RegExp(`<p>${nome}</p>`));
  assert.match(ler('supabase/aviso-por-email.sql'), new RegExp(`'${nome} <onboarding@resend.dev>'`));
});
