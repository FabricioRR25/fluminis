import { NOME } from '../nome';

/** O símbolo do site: um halter acima do rio. `index.html` e `public/icone.svg` repetem este desenho. */
const Simbolo = () => (
  <svg className="simbolo" viewBox="0 1 47 43" aria-hidden="true">
    <path className="halter" d="M4.5 11.8h38a2 2 0 0 1 2 2v0.4a2 2 0 0 1-2 2h-38a2 2 0 0 1-2-2v-0.4a2 2 0 0 1 2-2zM10.9 3h2.2a2 2 0 0 1 2 2v18a2 2 0 0 1-2 2h-2.2a2 2 0 0 1-2-2v-18a2 2 0 0 1 2-2zM33.9 3h2.2a2 2 0 0 1 2 2v18a2 2 0 0 1-2 2h-2.2a2 2 0 0 1-2-2v-18a2 2 0 0 1 2-2zM5.9 6.8h2a1.8 1.8 0 0 1 1.8 1.8v10.8a1.8 1.8 0 0 1-1.8 1.8h-2a1.8 1.8 0 0 1-1.8-1.8v-10.8a1.8 1.8 0 0 1 1.8-1.8zM39.1 6.8h2a1.8 1.8 0 0 1 1.8 1.8v10.8a1.8 1.8 0 0 1-1.8 1.8h-2a1.8 1.8 0 0 1-1.8-1.8v-10.8a1.8 1.8 0 0 1 1.8-1.8z" />
    <path className="rio" d="M2.5 32q4.2-4.8 8.4 0t8.4 0t8.4 0t8.4 0t8.4 0" />
    <path className="rio" d="M2.5 39.5q4.2-4.8 8.4 0t8.4 0t8.4 0t8.4 0t8.4 0" />
  </svg>
);

export const Marca = ({ classe }: { classe: string }) => <p className={classe}><Simbolo />{NOME}</p>;
