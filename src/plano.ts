import dados from '../dados/plano.json';

export type Bloco = 'principal' | 'dupla' | 'final';
export type Letra = 'A' | 'B' | 'C';

export interface Exercicio {
  id: string;
  nome: string;
  bloco: Bloco;
  medida?: 'segundos';
  segundosMin?: number;
  segundosMax?: number;
  perna?: true;
}

export interface AlvoDoBloco {
  series: number;
  repsMin: number;
  repsMax: number;
  descansoS: [number, number];
}

export interface FaseAcademia {
  nome: string;
  daSemana: number;
  ateSemana: number | null;
  blocos: Record<Bloco, AlvoDoBloco>;
  excecoes?: Record<string, Partial<AlvoDoBloco>>;
}

export interface FaseCorda {
  daSemana: number;
  ateSemana: number | null;
  diasPorSemana: number;
  pularS: number;
  descansarS: number;
  repeticoes: [number, number];
  /** Vezes no dia em que a corda serve de aquecimento para a musculação. */
  antesDoTreino: number;
  /** Meta de caminhada por semana, que diminui conforme a corda cresce. */
  caminhadaMin: number;
}

export type Atividade =
  | { semana: number; tipo: 'academia'; treino: Letra; aquecerComCorda?: true }
  | { semana: number; tipo: 'corda' | 'caminhada' | 'descanso' };

export type Escolha = { tipo: 'academia'; treino: Letra } | { tipo: 'corda' | 'caminhada' | 'descanso' };

interface Plano {
  academia: { aquecimento: string; aquecimentoComCorda: string; fases: FaseAcademia[]; treinos: Record<Letra, Exercicio[]> };
  corda: { aquecimento: string; final: string; diasParaAvancar: number; fases: FaseCorda[] };
  caminhada: { blocoMin: number };
}

// O JSON é inferido com textos e listas genéricos; aqui ele ganha os tipos exatos.
export const plano = dados as unknown as Plano;
