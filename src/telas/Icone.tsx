const TRACOS = {
  corda: 'M4 15C0-1 24-1 20 15M4 14v5M20 14v5M12 9v.01M12 13v4M12 17l-2 5M12 17l2 5',
  caminhada: 'M13 4.5v.01M12 9l-3 3M12 9l1 6 3 5M12 9l4 3M13 15l-4 5',
  descanso: 'M19 14.5A7.5 7.5 0 1 1 10 5a6 6 0 0 0 9 9.5z',
};

export const Icone = ({ nome }: { nome: keyof typeof TRACOS }) => (
  <svg className="icone" viewBox="0 0 24 24" aria-hidden="true"><path d={TRACOS[nome]} /></svg>
);
