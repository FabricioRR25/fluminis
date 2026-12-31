import { useEffect, useRef, useState } from 'react';
import type { Dados } from '../estado';
import { minutosESegundos } from '../formato';
import { avisar } from '../sinal';

/** Cronômetro de descanso. Conta pela hora do fim, para não atrasar com a tela apagada. `copia`: só mostra; quem apita é o da tela. */
export function Descanso({ dados, copia }: { dados: Dados; copia?: boolean }) {
  const { descanso, definirDescanso } = dados;
  const [agora, setAgora] = useState(() => Date.now());
  const avisado = useRef<number | null>(null);
  const fim = descanso?.fim ?? null;

  useEffect(() => {
    if (fim === null) return;
    const conferir = () => {
      const instante = Date.now();
      setAgora(instante);
      if (instante < fim || copia) return;
      if (avisado.current !== fim) {
        avisado.current = fim;
        avisar();
      }
      if (instante - fim > 60_000) definirDescanso(null);
    };
    conferir();
    const relogio = setInterval(conferir, 200);
    return () => clearInterval(relogio);
  }, [fim, copia, definirDescanso]);

  if (fim === null) return null;
  const falta = Math.max(0, Math.ceil((fim - agora) / 1000));
  const acabou = falta === 0;
  return (
    <aside className={acabou ? 'relogio acabou' : 'relogio'} aria-label="Descanso">
      <p>
        <span role="status">{acabou ? 'Pode começar a próxima série' : 'Descanse'}</span>
        {!acabou && <strong role="timer">{minutosESegundos(falta)}</strong>}
      </p>
      {!acabou && <button type="button" onClick={() => definirDescanso({ fim: fim + 30_000 })}>+30 s</button>}
      <button type="button" onClick={() => definirDescanso(null)}>{acabou ? 'Fechar' : 'Pular'}</button>
    </aside>
  );
}
