import { useState } from 'react';
import type { ReactNode } from 'react';
import { PREPARO_S } from '../../nucleo/regras.mjs';
import type { FaseCorda } from '../plano';
import type { Dados } from '../estado';
import { prepararSom } from '../sinal';
import { CartaoCorda } from './SequenciaCorda';

/** O cartão da corda, com o cronômetro e as sessões do dia. */
export function RegistroCorda({ titulo, dados, data, fase, pode, comDor, children }: {
  titulo: string; dados: Dados; data: string; fase: FaseCorda; pode: boolean; comDor: boolean; children?: ReactNode;
}) {
  const [minimo, maximo] = fase.repeticoes;
  const [escolhidas, setEscolhidas] = useState(minimo);
  // Com dor registrada, não se oferece mais do que o mínimo da fase.
  const repeticoes = comDor ? minimo : escolhidas;
  const sessoes = dados.progresso.cordas.filter((c) => c.data === data && !c.excluido);

  const comecar = () => {
    prepararSom();
    dados.definirDescanso(null);
    const agora = Date.now();
    dados.definirCorda({
      id: `corda-${data}-${agora}`, data, repeticoes, pularS: fase.pularS, descansarS: fase.descansarS,
      inicio: agora + PREPARO_S * 1000, pausadoEm: null, encerrada: false,
    });
  };

  return (
    <CartaoCorda titulo={titulo} fase={fase} comDor={comDor}>
      {sessoes.map((s) => (
        <div className="linha" key={s.id}>
          <i className="completo" aria-hidden="true">✓</i>
          <p><b>{s.repeticoes} x {s.pularS} s</b>, descanso de {s.descansarS} s</p>
          <button type="button" className="secundario" onClick={() => void dados.remover('cordas', s.id)}>Excluir</button>
        </div>
      ))}
      {maximo > minimo && !comDor && (
        <fieldset>
          <legend>Quantas vezes?</legend>
          <div className="niveis">
            {Array.from({ length: maximo - minimo + 1 }, (_, i) => minimo + i).map((n) => (
              <label key={n}><input type="radio" name="repeticoes" checked={repeticoes === n} onChange={() => setEscolhidas(n)} /><span>{n}</span></label>
            ))}
          </div>
        </fieldset>
      )}
      <button type="button" className={sessoes.length || comDor ? 'secundario registrar' : 'botao registrar'} onClick={comecar}>
        {!pode ? 'Testar o cronômetro' : sessoes.length ? 'Fazer outra sessão' : 'Começar a pular'}
      </button>
      {!pode && <p>O teste funciona igual, mas não é salvo.</p>}
      {children}
    </CartaoCorda>
  );
}
