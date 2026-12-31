import { useCallback, useEffect, useRef } from 'react';
import type { CSSProperties, PointerEvent } from 'react';

/** Rolar para um lugar: desliza, ou vai direto para quem pede menos movimento. */
export const deslize = (): ScrollBehavior => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');

/** Sem novos movimentos por este tempo, a régua parou. */
const PAROU_MS = 110;

/**
 * Régua para escolher um número inteiro deslizando. A rolagem é a do próprio navegador, com impulso.
 * Fica fora do leitor de tela e do teclado: o campo e os botões ao lado fazem o mesmo.
 */
export function Regua({ valor, min, max, espaco, rotulo, meta, mudar }: {
  valor: number | null; min: number; max: number;
  /** Largura de cada número, em px, e de quantos em quantos o número aparece escrito. */
  espaco: number; rotulo: number;
  /** Faixa pintada de verde. */
  meta?: [number, number];
  mudar: (n: number) => void;
}) {
  const caixa = useRef<HTMLDivElement>(null);
  /** O último número que saiu daqui. */
  const saiu = useRef<number | null>(null);
  /** A fita está andando por causa de um dedo, do mouse ou do impulso deles. */
  const daPessoa = useRef(false);
  const segurando = useRef(false);
  const relogio = useRef(0);
  const mouse = useRef<{ x: number; antes: number; moveu: boolean } | null>(null);
  const preso = (n: number) => Math.min(max, Math.max(min, n));
  const lugar = useCallback((n: number) => (Math.min(max, Math.max(min, n)) - min) * espaco, [min, max, espaco]);

  // O popup abre depois de a régua existir; antes disso ela não tem tamanho e não rola.
  const atual = useRef(0);
  atual.current = lugar(valor ?? min);
  useEffect(() => {
    const rolo = caixa.current!;
    const vigia = new ResizeObserver(() => { if (!daPessoa.current) rolo.scrollLeft = atual.current; });
    vigia.observe(rolo);
    return () => vigia.disconnect();
  }, []);
  useEffect(() => {
    // Em movimento, o `valor` pode chegar atrasado: seguir ele puxaria a fita para trás.
    if (valor === null || daPessoa.current) return;
    saiu.current = valor;
    caixa.current!.scrollTo({ left: lugar(valor), behavior: deslize() });
  }, [valor, lugar]);
  useEffect(() => {
    // Tocar em outro lugar, como no botão de mais, para o impulso no número que já aparece.
    const fora = (e: Event) => {
      if (!daPessoa.current || caixa.current!.contains(e.target as Node)) return;
      daPessoa.current = false;
      caixa.current!.scrollTo({ left: atual.current });
    };
    document.addEventListener('pointerdown', fora, true);
    return () => { document.removeEventListener('pointerdown', fora, true); clearTimeout(relogio.current); };
  }, []);

  const parar = () => {
    clearTimeout(relogio.current);
    relogio.current = window.setTimeout(() => {
      if (segurando.current || !daPessoa.current) return;
      daPessoa.current = false;
      if (saiu.current !== null) caixa.current?.scrollTo({ left: lugar(saiu.current), behavior: deslize() });
    }, PAROU_MS);
  };
  const aoRolar = () => {
    if (!daPessoa.current) return;
    const n = preso(min + Math.round(caixa.current!.scrollLeft / espaco));
    if (n !== saiu.current) { saiu.current = n; mudar(n); }
    parar();
  };
  const pegar = () => { daPessoa.current = true; segurando.current = true; };
  const soltar = () => { segurando.current = false; parar(); };

  // No PC, arrastar com o mouse não rola sozinho.
  const aoApertar = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    mouse.current = { x: e.clientX, antes: caixa.current!.scrollLeft, moveu: false };
    caixa.current!.setPointerCapture(e.pointerId);
  };
  const aoMover = (e: PointerEvent) => {
    const m = mouse.current;
    if (!m || (!m.moveu && Math.abs(e.clientX - m.x) < 4)) return;
    if (!m.moveu) { m.moveu = true; pegar(); }
    caixa.current!.scrollLeft = m.antes - (e.clientX - m.x);
  };
  const aoTocar = (x: number) => {
    const arrastou = mouse.current?.moveu;
    mouse.current = null;
    if (arrastou) return;
    const { left, width } = caixa.current!.getBoundingClientRect();
    mudar(preso(min + Math.round((caixa.current!.scrollLeft + x - left - width / 2) / espaco)));
  };

  const escritos = Array.from({ length: Math.floor(max / rotulo) - Math.ceil(min / rotulo) + 1 }, (_, i) => (Math.ceil(min / rotulo) + i) * rotulo);
  return (
    <div className="regua" aria-hidden="true">
      <div
        ref={caixa} className="regua-rolo" tabIndex={-1} onScroll={aoRolar}
        onTouchStart={pegar} onTouchEnd={soltar} onTouchCancel={soltar} onWheel={() => { daPessoa.current = true; }}
        onPointerDown={aoApertar} onPointerMove={aoMover} onPointerUp={() => { if (mouse.current?.moveu) soltar(); }}
        onPointerCancel={() => { mouse.current = null; }} onClick={(e) => aoTocar(e.clientX)}
      >
        <div className="regua-fita" style={{ width: (max - min) * espaco, '--espaco': `${espaco}px` } as CSSProperties}>
          {meta && <i style={{ left: lugar(meta[0]) - espaco / 2, width: (meta[1] - meta[0] + 1) * espaco }} />}
          {escritos.map((n) => <span key={n} style={{ left: lugar(n) }}>{n}</span>)}
        </div>
      </div>
    </div>
  );
}
