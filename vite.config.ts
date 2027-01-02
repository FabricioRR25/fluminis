import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { protecao } from './scripts/protecao.mjs';
import { semInternet } from './scripts/sem-internet.mjs';

export default defineConfig(({ mode }) => ({
  // Relativo: funciona na subpasta do GitHub Pages, qualquer que seja o nome do repositório.
  base: './',
  plugins: [react(), protecao(loadEnv(mode, '.').VITE_SUPABASE_URL), semInternet()],
  server: {
    fs: {
      // A lista substitui a padrão do Vite, por isso repete os itens dela.
      // Os dados pessoais nunca são servidos, nem no computador de desenvolvimento.
      deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/dados/progresso*.json', '**/dados/backups/**'],
    },
  },
}));
