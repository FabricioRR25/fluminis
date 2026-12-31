import { useEffect, useRef, useState } from 'react';
import { momentoDoTempo, POSICAO_S, sinaisDoTempo } from '../../nucleo/regras.mjs';
import { faixa } from '../formato';
import type { Exercicio } from '../plano';
import { agendarSinais, calar, prepararSom, somLigado, vibrar } from '../sinal';
import type { Sinal } from '../sinal';
import { lembreteDe } from './ComoFazer';
import { useTelaLigada } from './Cronometro';

type Etapa = 'preparar' | 'segurar' | 'cumprida' | 'fim';
/** O aviso do fim toca inteiro antes de a tela mudar. */
const FIM_MS = 1200;
const RAIO = 148;
const VOLTA = 2 * Math.PI * RAIO;

/** Cronômetro de um exercício de tempo. Conta para cima até o máximo do plano; parar antes vale o que deu. */
export function Tempo({ exercicio, serie, terminar, cancelar }: {
  exercicio: Exercicio; serie: string; terminar: (medidos: number[]) => void; cancelar: () => void;
}) {
  const lados = exercicio.porLado ? 2 : 1;
  const alvo = { segundosMin: exercicio.segundosMin!, segundosMax: exercicio.segundosMax! };
  const { segundosMin, segundosMax } = alvo;
  const janela = useRef<HTMLDialogElement>(null);
  const [medidos, setMedidos] = useState<number[]>([]);
  const [inicio, setInicio] = useState(() => Date.now() + POSICAO_S * 1000);
  const [agora, setAgora] = useState(() => Date.now());
  const momento = momentoDoTempo(alvo, (agora - inicio) / 1000);
  const etapa = momento.etapa as Etapa;
  const ultimo = medidos.length + 1 === lados;

  useEffect(() => { if (!janela.current?.open) janela.current?.showModal(); }, []);

  useEffect(() => {
    const sinais = sinaisDoTempo({ segundosMin, segundosMax }) as Sinal[];
    const conferir = () => { setAgora(Date.now()); agendarSinais(inicio, sinais); };
    conferir();
    const relogio = setInterval(conferir, 200);
    document.addEventListener('visibilitychange', conferir);
    return () => {
      clearInterval(relogio);
      document.removeEventListener('visibilitychange', conferir);
      calar();
    };
  }, [inicio, segundosMin, segundosMax]);

  useEffect(() => { vibrar(etapa); }, [etapa]);
  useTelaLigada(true);

  const concluir = (segundos: number) => {
    const todos = [...medidos, segundos];
    if (todos.length === lados) return terminar(todos);
    const instante = Date.now();
    setMedidos(todos);
    setAgora(instante);
    setInicio(instante + POSICAO_S * 1000);
  };
  const aoAcabar = useRef(concluir);
  aoAcabar.current = concluir;
  useEffect(() => {
    if (etapa !== 'fim') return;
    const espera = setTimeout(() => aoAcabar.current(segundosMax), FIM_MS);
    return () => clearTimeout(espera);
  }, [etapa, segundosMax]);

  /** Sem o segundo lado, fica o que o primeiro deu. */
  const desistir = () => (medidos.length ? terminar(medidos) : cancelar());
  const parar = () => {
    // A hora do toque, e não a da última conferida.
    const { feitoS } = momentoDoTempo(alvo, (Date.now() - inicio) / 1000);
    if (feitoS > 0) concluir(feitoS); else desistir();
  };

  const preparando = etapa === 'preparar';
  const titulo = preparando ? (medidos.length ? 'Troque de lado' : 'Tome a posição')
    : etapa === 'segurar' ? 'Segure' : etapa === 'cumprida' ? 'Meta feita' : ultimo ? 'Tempo completo' : 'Lado completo';
  const resta = (preparando ? momento.faltaS / POSICAO_S : momento.feitoS / segundosMax) * VOLTA;

  return (
    <dialog
      ref={janela} className={`cronometro tempo-de-segurar ${etapa}`} aria-label={`Cronômetro: ${exercicio.nome}`}
      // Esc e o botão voltar do celular não podem apagar o tempo no meio.
      onCancel={(e) => e.preventDefault()}
    >
      <div className="contagem">
        <p>{exercicio.nome}</p>
        <p className="vez">{serie}{lados > 1 && `, lado ${medidos.length + 1} de ${lados}`}</p>
      </div>
      <div className="palco">
        <h2 role="status">{titulo}</h2>
        <div className="mostrador">
          <svg className="anel" viewBox="0 0 320 320" aria-hidden="true">
            <circle className="trilho" cx="160" cy="160" r={RAIO} />
            {resta > 0 && <circle className="cheio" cx="160" cy="160" r={RAIO} strokeDasharray={`${resta} ${VOLTA}`} />}
            {/* Onde fica a meta mínima. */}
            {!preparando && segundosMin < segundosMax && (
              <path className="marco" d="M294 160h28" transform={`rotate(${(segundosMin / segundosMax) * 360} 160 160)`} />
            )}
          </svg>
          <p className="tempo" role="timer">{preparando ? momento.faltaS : momento.feitoS}</p>
        </div>
        <p>{etapa === 'cumprida' ? `Se a postura estiver firme, vá até ${segundosMax} s` : `Meta: ${faixa([segundosMin, segundosMax])} s${lados > 1 ? ' de cada lado' : ''}`}</p>
        <p>{lembreteDe(exercicio.id)}</p>
      </div>
      <div className="comandos">
        {preparando
          ? <button type="button" onClick={desistir}>{medidos.length ? 'Terminar aqui' : 'Cancelar'}</button>
          : <button type="button" className="forte" disabled={etapa === 'fim'} onClick={parar}>Parar</button>}
        {!somLigado() && <button type="button" onClick={prepararSom}>Ligar o som</button>}
      </div>
    </dialog>
  );
}
