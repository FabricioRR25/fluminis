import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    fs: {
      // A lista substitui a padrão do Vite, por isso repete os itens dela.
      // Os dados pessoais nunca são servidos, nem no computador de desenvolvimento.
      deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/dados/progresso*.json', '**/dados/backups/**'],
    },
  },
});
