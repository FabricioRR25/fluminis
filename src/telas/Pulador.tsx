/** Figura de frente pulando corda. Vista assim, a corda que gira é um arco que encolhe e inverte. */
export function Pulador({ estado = '' }: { estado?: 'pulando' | 'descansando' | '' }) {
  return (
    <svg className={`pulador ${estado}`} viewBox="36 0 128 206" aria-hidden="true">
      <path className="chao" d="M62 200h76" />
      <g className="corpo">
        <circle cx="100" cy="42" r="15" />
        <path className="tronco" d="M100 78v36" />
        <path className="braco" d="M88 72 72 96l-20 8M112 72l16 24 20 8" />
        <path className="perna" d="M93 120l-2 32 2 32M107 120l2 32-2 32" />
        <path className="fio" d="M52 104C20-20 180-20 148 104" />
      </g>
    </svg>
  );
}

/** A marca do site: alguém pulando, com a corda por cima. */
export const Marca = ({ classe }: { classe: string }) => <p className={classe}><Pulador />Treino 2027</p>;

const RAIO = 146;

/** Anel feito de corda, que encurta conforme o tempo da etapa acaba. */
export function AnelDeCorda({ fracao }: { fracao: number }) {
  const resta = Math.min(1, Math.max(0, fracao));
  return (
    <svg className="anel" viewBox="0 0 320 320" aria-hidden="true">
      <mask id="corda-que-resta" maskUnits="userSpaceOnUse" x="0" y="0" width="320" height="320">
        <circle className="resta" cx="160" cy="160" r={RAIO} pathLength="1" style={{ strokeDashoffset: 1 - resta }} />
      </mask>
      <circle className="trilho" cx="160" cy="160" r={RAIO} />
      <g mask="url(#corda-que-resta)">
        <circle className="corda-base" cx="160" cy="160" r={RAIO} />
        <circle className="corda-trama" cx="160" cy="160" r={RAIO} />
      </g>
    </svg>
  );
}
