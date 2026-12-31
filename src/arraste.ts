import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

const DURACAO_MS = 240;
const SUAVE = 'cubic-bezier(.2, .8, .2, 1)';
/** Faixa da borda que fica para o gesto de voltar do celular. */
const BORDA_PX = 24;
/** Onde o dedo já tem outra função. */
const FORA = 'dialog, input, select, textarea, .grafico, .montador';

const semMovimento = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Troca de aba arrastando para os lados, com o dedo ou com o mouse, e o efeito da troca pelo menu.
 * `vizinha` é o índice da aba que aparece ao lado durante o arraste.
 */
export function useArraste(ids: string[], atual: number, trocarPara: (indice: number) => void) {
  const area = useRef<HTMLElement>(null);
  const pista = useRef<HTMLDivElement>(null);
  const [vizinha, setVizinha] = useState<number | null>(null);
  const estado = useRef({ atual, trocarPara });
  estado.current = { atual, trocarPara };
  // Quem chegou arrastando já deslizou; só a troca pelo menu ganha a entrada.
  const mostrada = useRef(atual);

  useLayoutEffect(() => {
    const antes = mostrada.current;
    mostrada.current = atual;
    if (antes === atual || semMovimento()) return;
    pista.current?.animate(
      [{ transform: `translateX(${atual > antes ? 35 : -35}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }],
      { duration: DURACAO_MS, easing: SUAVE },
    );
  }, [atual]);

  useEffect(() => {
    const main = area.current!;
    const trilho = pista.current!;
    let toque: { id: number; x: number; y: number; dx: number; quando: number; ritmo: number; arrastando: boolean } | null = null;
    let ocupado = false;

    const mover = (dx: number) => {
      trilho.style.transform = dx ? `translateX(${dx}px)` : '';
      document.documentElement.style.setProperty('--arraste', `${-dx / main.clientWidth}`);
    };
    const existe = (indice: number) => indice >= 0 && indice < ids.length;

    const comecar = (e: PointerEvent) => {
      const naBorda = e.pointerType !== 'mouse' && (e.clientX < BORDA_PX || e.clientX > innerWidth - BORDA_PX);
      if (toque && e.pointerId !== toque.id) return void soltar(e, true);
      if (ocupado || e.button !== 0 || naBorda || (e.target as Element).closest(FORA)) return;
      toque = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, quando: e.timeStamp, ritmo: 0, arrastando: false };
    };

    const arrastar = (e: PointerEvent) => {
      if (!toque || e.pointerId !== toque.id) return;
      const dx = e.clientX - toque.x;
      const dy = e.clientY - toque.y;
      if (!toque.arrastando) {
        if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { toque = null; return; }
        if (Math.abs(dx) < 12 || Math.abs(dx) < 1.5 * Math.abs(dy)) return;
        toque.arrastando = true;
        main.setPointerCapture(e.pointerId);
        main.classList.add('arrastando');
        getSelection()?.removeAllRanges();
      }
      const passou = e.timeStamp - toque.quando;
      if (passou > 0) toque.ritmo = (dx - toque.dx) / passou;
      Object.assign(toque, { dx, quando: e.timeStamp });
      const alvo = estado.current.atual + (dx < 0 ? 1 : -1);
      setVizinha(existe(alvo) ? alvo : null);
      // Na primeira e na última aba, a tela resiste em vez de travar.
      mover(existe(alvo) ? dx : dx / 4);
    };

    const soltar = async (e: PointerEvent, desistir = false) => {
      if (!toque || (e.pointerId !== toque.id && !desistir)) return;
      const { dx, ritmo, arrastando } = toque;
      toque = null;
      if (!arrastando) return;
      ocupado = true;
      // O clique que vem depois do arraste não pode acionar o que estava sob o dedo.
      const engolir = (c: Event) => { c.preventDefault(); c.stopPropagation(); };
      addEventListener('click', engolir, { capture: true, once: true });
      setTimeout(() => removeEventListener('click', engolir, { capture: true }), 50);

      const alvo = estado.current.atual + (dx < 0 ? 1 : -1);
      const rapido = Math.abs(ritmo) > .4 && Math.sign(ritmo) === Math.sign(dx);
      const troca = !desistir && existe(alvo) && (Math.abs(dx) > main.clientWidth * .3 || rapido);
      const destino = troca ? Math.sign(dx) * (trilho.clientWidth + 24) : 0;
      document.documentElement.style.setProperty('--arraste', troca ? `${-Math.sign(dx)}` : '0');
      main.classList.remove('arrastando');
      if (!semMovimento()) {
        await trilho.animate([{ transform: `translateX(${destino}px)` }], { duration: DURACAO_MS, easing: SUAVE, fill: 'forwards' }).finished
          .then((a) => a.cancel(), () => {});
      }
      flushSync(() => {
        if (troca) { mostrada.current = alvo; estado.current.trocarPara(alvo); }
        setVizinha(null);
      });
      mover(0);
      ocupado = false;
    };

    const cancelar = (e: PointerEvent) => void soltar(e, true);
    const semCopia = (e: DragEvent) => e.preventDefault();
    main.addEventListener('pointerdown', comecar);
    main.addEventListener('pointermove', arrastar);
    main.addEventListener('pointerup', soltar);
    main.addEventListener('pointercancel', cancelar);
    main.addEventListener('dragstart', semCopia);
    return () => {
      main.removeEventListener('pointerdown', comecar);
      main.removeEventListener('pointermove', arrastar);
      main.removeEventListener('pointerup', soltar);
      main.removeEventListener('pointercancel', cancelar);
      main.removeEventListener('dragstart', semCopia);
    };
  }, [ids]);

  return { area, pista, vizinha };
}
