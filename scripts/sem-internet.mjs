import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';

/**
 * Gera o sw.js com a lista de tudo o que foi publicado. Qualquer arquivo diferente muda a versão.
 * @returns {import('vite').Plugin}
 */
export function semInternet() {
  return {
    name: 'sem-internet',
    apply: 'build',
    enforce: 'post',
    generateBundle: {
      order: 'post',
      handler(_, gerados) {
        const publicos = readdirSync('public', { recursive: true, withFileTypes: true })
          .filter((f) => f.isFile() && !f.name.endsWith('.md'))
          .map((f) => `${f.parentPath}/${f.name}`.replaceAll('\\', '/'));
        const arquivos = new Map(publicos.map((f) => [f.replace('public/', ''), readFileSync(f)]));
        for (const f of Object.values(gerados)) arquivos.set(f.fileName, f.type === 'chunk' ? f.code : f.source);
        const codigo = readFileSync('src/sw.js', 'utf8');
        const resumo = createHash('sha256').update(codigo);
        const nomes = [...arquivos.keys()].sort();
        for (const nome of nomes) resumo.update(nome).update(arquivos.get(nome));
        const versao = resumo.digest('hex').slice(0, 12);
        this.emitFile({
          type: 'asset', fileName: 'sw.js',
          source: `const VERSAO = '${versao}';\nconst ARQUIVOS = ${JSON.stringify(nomes)};\n${codigo}`,
        });
      },
    },
  };
}
