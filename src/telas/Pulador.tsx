/** Figura de frente pulando corda. Vista assim, a corda que gira é um arco que encolhe e inverte. */
export function Pulador({ estado = '' }: { estado?: 'pulando' | 'descansando' | '' }) {
  if (estado === 'descansando') return <Descansando />;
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

/** Em pé, com a mão na cintura e a corda dobrada na outra mão. Só o tronco respira; os pés ficam no chão. */
const Descansando = () => (
  <svg className="pulador descansando" viewBox="36 0 128 206" aria-hidden="true">
    <path className="chao" d="M62 200h76" />
    <path className="perna" d="M93 120l-5 34-2 38M107 120l5 34 2 38" />
    <g className="folego">
      <circle cx="100" cy="44" r="15" />
      <path className="tronco" d="M100 80v36" />
      <path className="braco" d="M88 74 60 94l22 20M112 74l18 26 4 24" />
      <path className="fio" d="M134 124c-16 24-12 48-3 48s14-24 3-48c18 20 24 40 15 42s-15-20-15-42" />
    </g>
  </svg>
);

const RAIO = 146;
const VOLTA = 2 * Math.PI * RAIO;
/** Um fio da trama e o espaço até o próximo. */
const TRAMA = 9.5;

/** Anel feito de corda, que encurta conforme o tempo da etapa acaba. */
export function AnelDeCorda({ fracao }: { fracao: number }) {
  // Sem máscara nem transição: as duas juntas redesenhavam a tela inteira sem parar, desde a contagem.
  const resta = Math.min(1, Math.max(0, fracao)) * VOLTA;
  const fios = Math.floor(resta / TRAMA);
  return (
    <svg className="anel" viewBox="0 0 320 320" aria-hidden="true">
      <circle className="trilho" cx="160" cy="160" r={RAIO} />
      {resta > 0 && <circle className="corda-base" cx="160" cy="160" r={RAIO} strokeDasharray={`${resta} ${VOLTA}`} />}
      {fios > 0 && <circle className="corda-trama" cx="160" cy="160" r={RAIO} strokeDasharray={`${'2.5 7 '.repeat(fios)}0 ${VOLTA}`} />}
    </svg>
  );
}
