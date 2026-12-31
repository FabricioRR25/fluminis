let audio: AudioContext | null = null;

/** Precisa ser chamado durante um toque: os navegadores só liberam som depois dele. */
export function prepararSom() {
  try {
    audio ??= new AudioContext();
    void audio.resume();
  } catch {
    audio = null;
  }
}

export const somLigado = () => audio?.state === 'running';

/** Um tom em um instante do relógio do áudio. */
function tom(contexto: AudioContext, quando: number, frequencia: number, duracao: number) {
  const som = contexto.createOscillator();
  const volume = contexto.createGain();
  som.frequency.value = frequencia;
  volume.gain.value = 0.3;
  som.connect(volume).connect(contexto.destination);
  som.start(quando);
  som.stop(quando + duracao);
  return som;
}

/** Dois bipes curtos e vibração, no que o aparelho permitir. */
export function avisar() {
  navigator.vibrate?.([200, 100, 200]);
  if (audio?.state !== 'running') return;
  for (const atraso of [0, 0.25]) tom(audio, audio.currentTime + atraso, 880, 0.15);
}

type Tipo = 'contagem' | 'pular' | 'descansar' | 'fim' | 'comecar' | 'meta';
export interface Sinal { s: number; tipo: Tipo }

// Atraso, frequência e duração. Agudo e longo para pular, dois graves para descansar.
const TONS: Record<Tipo, [number, number, number][]> = {
  contagem: [[0, 660, 0.08]],
  pular: [[0, 1040, 0.5]],
  descansar: [[0, 520, 0.18], [0.25, 520, 0.18]],
  comecar: [[0, 1040, 0.5]],
  meta: [[0, 880, 0.12], [0.18, 1175, 0.2]],
  fim: [[0, 1040, 0.2], [0.3, 1040, 0.2], [0.6, 1040, 0.5]],
};

let agenda: { inicio: number; desvio: number; sons: OscillatorNode[] } | null = null;
let visto = -1;

export function calar() {
  // Só desligar não basta: o som marcado continuaria existindo até a hora dele.
  agenda?.sons.forEach((som) => { som.stop(); som.disconnect(); });
  agenda = null;
}

/**
 * Deixa todos os sinais marcados no relógio do áudio, que não atrasa com a aba escondida.
 * Chamar sempre: só remarca se o início mudar ou se o áudio tiver parado no meio. Com o relógio do áudio preso, como
 * ao abrir um fone Bluetooth, espera: remarcar a cada chamada juntaria centenas de sons e pesaria no aparelho.
 */
export function agendarSinais(inicio: number, sinais: Sinal[]) {
  if (audio?.state !== 'running') return;
  const contexto = audio;
  if (contexto.currentTime === visto) return;
  visto = contexto.currentTime;
  const desvio = Date.now() / 1000 - contexto.currentTime;
  if (agenda?.inicio === inicio && Math.abs(agenda.desvio - desvio) < 0.25) return;
  calar();
  const sons = sinais.flatMap(({ s, tipo }) => {
    const quando = inicio / 1000 + s - desvio;
    return quando < contexto.currentTime ? [] : TONS[tipo].map(([atraso, frequencia, duracao]) => tom(contexto, quando + atraso, frequencia, duracao));
  });
  agenda = { inicio, desvio, sons };
}

const VIBRACOES: Partial<Record<string, number[]>> = { pular: [500], segurar: [500], cumprida: [150, 100, 150], descansar: [150, 100, 150], fim: [200, 100, 200, 100, 500] };
export const vibrar = (etapa: string) => { navigator.vibrate?.(VIBRACOES[etapa] ?? []); };
