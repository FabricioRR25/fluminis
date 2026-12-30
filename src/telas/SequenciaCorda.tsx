import { plano } from '../plano';
import type { FaseCorda } from '../plano';
import { faixa } from '../formato';

/** A sessão inteira, na ordem em que se faz. */
export function SequenciaCorda({ fase }: { fase: FaseCorda }) {
  return (
    <ol className="sequencia">
      <li>
        <h3>Aqueça</h3>
        <p>{plano.corda.aquecimento}.</p>
      </li>
      <li>
        <h3>Pule e descanse, {faixa(fase.repeticoes)} vezes</h3>
        <Intervalos fase={fase} />
      </li>
      <li>
        <h3>Volte à calma</h3>
        <p>{plano.corda.final}.</p>
      </li>
    </ol>
  );
}

/** Desenha os intervalos em escala: cada parte tem a largura proporcional ao seu tempo. */
export function Intervalos({ fase }: { fase: FaseCorda }) {
  return (
    <>
      <div className="barra" aria-hidden="true">
        {Array.from({ length: fase.repeticoes[1] }, (_, i) => (
          <span key={i} style={{ flexGrow: fase.pularS + fase.descansarS }}>
            <i style={{ flexGrow: fase.pularS }} />
            <b style={{ flexGrow: fase.descansarS }} />
          </span>
        ))}
      </div>
      <p className="legenda">
        <span><i className="pular" />Pular {fase.pularS} s</span>
        <span><i className="descansar" />Descansar {fase.descansarS} s</span>
      </p>
    </>
  );
}
