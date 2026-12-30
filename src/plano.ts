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
}

export interface FaseCorda {
  daSemana: number;
  ateSemana: number | null;
  diasPorSemana: number;
  pularS: number;
  descansarS: number;
  repeticoes: [number, number];
}

export type Atividade =
  | { semana: number; tipo: 'academia'; treino: Letra }
  | { semana: number; tipo: 'corda' | 'caminhada' | 'descanso' };

export type Escolha = { tipo: 'academia'; treino: Letra } | { tipo: 'corda' | 'caminhada' | 'descanso' };

interface Plano {
  academia: { aquecimento: string; fases: FaseAcademia[]; treinos: Record<Letra, Exercicio[]> };
  corda: { aquecimentoMin: number; caminhadaFinalMin: [number, number]; fases: FaseCorda[] };
}

// O JSON é inferido com textos e listas genéricos; aqui ele ganha os tipos exatos.
export const plano = dados as unknown as Plano;
