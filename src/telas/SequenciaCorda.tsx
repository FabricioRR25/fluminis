import type { ReactNode } from 'react';
import { plano } from '../plano';
import type { FaseCorda } from '../plano';
import { faixa } from '../formato';
import { Pulador } from './Pulador';

/** O cartão da corda: quantas vezes, em que ritmo, e a ação. Com dor, fica sem cor de destaque. */
export function CartaoCorda({ titulo, fase, comDor = false, children }: {
  titulo: string; fase: FaseCorda; comDor?: boolean; children: ReactNode;
}) {
  const minutos = fase.repeticoes.map((n) => Math.round((n * (fase.pularS + fase.descansarS)) / 60)) as [number, number];
  return (
    <section className={comDor ? 'cartao-corda calmo' : 'cartao-corda'}>
      <div className="resumo-corda">
        <div>
          <h3>{titulo}</h3>
          <p className="vezes">{faixa(fase.repeticoes)} vezes</p>
          <p className="ritmo"><span>Pular {fase.pularS} s,</span> <span>descansar {fase.descansarS} s</span></p>
          <p>Cerca de {faixa(minutos)} min</p>
        </div>
        <Pulador />
      </div>
      {children}
    </section>
  );
}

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
        <p>O cronômetro avisa cada troca com som e cor.</p>
      </li>
      <li>
        <h3>Volte à calma</h3>
        <p>{plano.corda.final}.</p>
      </li>
    </ol>
  );
}
