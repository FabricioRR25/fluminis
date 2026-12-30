import { useLayoutEffect, useRef, useState } from 'react';
import { diasEntre, somarDias } from '../../nucleo/regras.mjs';
import { diaCurtoComMes, numero } from '../formato';

export interface Ponto { data: string; valor: number }

const ALTURA = 220;
const MARGEM = { topo: 14, direita: 14, baixo: 30, esquerda: 48 };
// Afasta o primeiro ponto dos números do eixo.
const RECUO = 10;

/** Marcas redondas (1, 2 ou 5 vezes uma potência de 10) que cobrem os valores. */
function marcas(min: number, max: number) {
  const bruto = Math.max(max - min, 1) / 3;
  const potencia = 10 ** Math.floor(Math.log10(bruto));
  const passo = [1, 2, 5, 10].map((n) => n * potencia).find((n) => n >= bruto)!;
  const de = Math.floor(min / passo);
  const ate = Math.max(de + 1, Math.ceil(max / passo));
  return Array.from({ length: ate - de + 1 }, (_, i) => Number(((de + i) * passo).toFixed(6)));
}

/**
 * Valores ao longo do tempo. Com `reta`, os pontos ficam discretos e a tendência aparece na frente;
 * null é tendência ainda sem dados, só com os pontos. Sem a propriedade, uma linha liga os pontos.
 */
export function Grafico({ nome, unidade, pontos, reta, faixa }: {
  nome: string; unidade: string; pontos: Ponto[]; reta?: [Ponto, Ponto] | null; faixa?: { min: number; max: number; nome: string } | null;
}) {
  const caixa = useRef<HTMLDivElement>(null);
  const [largura, setLargura] = useState(0);
  const [marcado, setMarcado] = useState<number | null>(null);

  useLayoutEffect(() => {
    const medir = new ResizeObserver(([e]) => setLargura(e.contentRect.width));
    medir.observe(caixa.current!);
    return () => medir.disconnect();
  }, []);

  const valores = [...pontos, ...(reta ?? [])].map((p) => p.valor).concat(faixa ? [faixa.min, faixa.max] : []);
  const ticks = marcas(Math.min(...valores), Math.max(...valores));
  const primeiro = pontos[0].data;
  const dias = diasEntre(primeiro, pontos.at(-1)!.data);
  const x = (data: string) => {
    const util = largura - MARGEM.esquerda - RECUO - MARGEM.direita;
    return MARGEM.esquerda + RECUO + (dias ? (diasEntre(primeiro, data) / dias) * util : util / 2);
  };
  const y = (valor: number) => {
    const util = ALTURA - MARGEM.topo - MARGEM.baixo;
    return MARGEM.topo + (1 - (valor - ticks[0]) / (ticks.at(-1)! - ticks[0])) * util;
  };
  const caminho = (lista: Ponto[]) => lista.map((p, i) => `${i ? 'L' : 'M'}${x(p.data)} ${y(p.valor)}`).join('');
  const datas = dias === 0 ? [primeiro] : dias < 14 ? [primeiro, pontos.at(-1)!.data] : [primeiro, somarDias(primeiro, Math.round(dias / 2)), pontos.at(-1)!.data];

  const indice = Math.min(marcado ?? pontos.length - 1, pontos.length - 1);
  const atual = pontos[indice];
  const aproximar = (clientX: number) => {
    const alvo = clientX - caixa.current!.getBoundingClientRect().left;
    const distancia = (p: Ponto) => Math.abs(x(p.data) - alvo);
    setMarcado(pontos.reduce((melhor, p, i) => (distancia(p) < distancia(pontos[melhor]) ? i : melhor), 0));
  };

  return (
    <figure className="grafico">
      <p className="leitura" aria-live="polite"><b>{numero(atual.valor)} {unidade}</b> em {diaCurtoComMes(atual.data)}</p>
      <div
        ref={caixa} tabIndex={0} role="group" aria-label={`Gráfico: ${nome}. Use as setas para percorrer os valores.`}
        onPointerMove={(e) => aproximar(e.clientX)} onPointerDown={(e) => aproximar(e.clientX)} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setMarcado(null); }}
        onKeyDown={(e) => {
          const passo = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
          if (!passo) return;
          e.preventDefault();
          setMarcado(Math.min(pontos.length - 1, Math.max(0, indice + passo)));
        }}
      >
        {largura > 0 && (
          <svg width={largura} height={ALTURA} aria-hidden="true">
            {faixa && <rect className="meta-faixa" x={MARGEM.esquerda} width={largura - MARGEM.esquerda - MARGEM.direita} y={y(faixa.max)} height={Math.max(3, y(faixa.min) - y(faixa.max))} />}
            {ticks.map((t) => (
              <g key={t}>
                <line className="guia-y" x1={MARGEM.esquerda} x2={largura - MARGEM.direita} y1={y(t)} y2={y(t)} />
                <text x={MARGEM.esquerda - 8} y={y(t)} dy=".35em" textAnchor="end">{numero(t)}</text>
              </g>
            ))}
            {datas.map((d, i) => (
              <text key={d} x={x(d)} y={ALTURA - 8} textAnchor={datas.length === 1 ? 'middle' : i === 0 ? 'start' : i === datas.length - 1 ? 'end' : 'middle'}>{diaCurtoComMes(d)}</text>
            ))}
            <line className="mira" x1={x(atual.data)} x2={x(atual.data)} y1={MARGEM.topo} y2={ALTURA - MARGEM.baixo} />
            {reta !== null && <path className="traco" d={caminho(reta ?? pontos)} />}
            {pontos.map((p, i) => (
              <circle key={p.data} className={[reta !== undefined && 'discreto', i === indice && 'marcado'].filter(Boolean).join(' ')} cx={x(p.data)} cy={y(p.valor)} r={i === indice ? 6 : 4} />
            ))}
          </svg>
        )}
      </div>
      {reta !== undefined && (
        <figcaption className="legenda">
          <span><i className="ponto" />Pesagem</span>
          {reta && <span><i className="tendencia" />Tendência</span>}
          {faixa && <span><i className="faixa" />{faixa.nome}</span>}
        </figcaption>
      )}
    </figure>
  );
}
