import type { ReactNode } from 'react';

const DESENHOS: Record<'corda' | 'caminhada' | 'descanso', ReactNode> = {
  // A mesma figura da marca, com traços grossos para se ler pequena.
  corda: (
    <>
      <path strokeWidth="1.5" d="M4 15.5C-.5-3 24.5-3 20 15.5" />
      <circle cx="12" cy="7.8" r="2.3" fill="currentColor" stroke="none" />
      <path strokeWidth="1.6" d="m10.6 12.2-3 3.6H4M13.4 12.2l3 3.6H20" />
      <path strokeWidth="4" d="M12 13.4v2.6" />
      <path strokeWidth="1.9" d="M11 17v5.5M13 17v5.5" />
    </>
  ),
  caminhada: <path d="M13 4.5v.01M12 9l-3 3M12 9l1 6 3 5M12 9l4 3M13 15l-4 5" />,
  descanso: <path d="M19 14.5A7.5 7.5 0 1 1 10 5a6 6 0 0 0 9 9.5z" />,
};

export const Icone = ({ nome }: { nome: keyof typeof DESENHOS }) => (
  <svg className="icone" viewBox="0 0 24 24" aria-hidden="true">{DESENHOS[nome]}</svg>
);
