import dados from '../dados/plano.json';
import { originalRefeito, planoDoDia } from '../nucleo/regras.mjs';
import type { Progresso } from './banco';

export type Bloco = 'principal' | 'dupla' | 'final';
export type Letra = 'A' | 'B' | 'C' | 'D' | 'E';

export interface Exercicio {
  id: string;
  nome: string;
  bloco: Bloco;
  movimento: string;
  medida?: 'segundos';
  segundosMin?: number;
  segundosMax?: number;
  /** O tempo é de cada lado: uma série são os dois. */
  porLado?: true;
  perna?: true;
  /** Muda o alvo do bloco: exercícios de uma articulação só ficam em faixas mais altas, com menos peso. */
  alvo?: Partial<AlvoDoBloco>;
  /** Feito com o peso do corpo ou elástico: a série pode ser salva sem carga. Sem dizer, só o bloco final pode. */
  cargaOpcional?: boolean;
  /** Como avançar quando não há peso para aumentar. */
  maisDificil?: string;
  /** O que é preciso para fazer em casa; vazio é nada, ausente é só na academia. */
  casa?: ('halteres' | 'elastico')[];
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

export interface FaseCaminhada { daSemana: number; ateSemana: number | null; minutos: number }

export type Atividade =
  | { semana: number; tipo: 'academia'; treino: Letra; aquecerComCorda?: true }
  | { semana: number; tipo: 'corda' | 'caminhada' | 'descanso' };

export type Escolha = { tipo: 'academia'; treino: Letra } | { tipo: 'corda' | 'caminhada' | 'descanso' };

export interface Plano {
  academia: { aquecimento: string[]; aquecimentoComCorda: string[]; fases: FaseAcademia[]; treinos: Record<string, Exercicio[]> };
  semana: PlanoProprio['semana'];
  corda: { aquecimento: string; final: string; diasParaAvancar: number; fases: FaseCorda[]; desde?: string };
  /** Sem `fases`, a meta acompanha a fase da corda. */
  caminhada: { blocoMin: number; fases?: FaseCaminhada[] };
}

// O JSON é inferido com textos e listas genéricos; aqui ele ganha os tipos exatos.
export const planoPadrao = dados as unknown as Plano;

/** O plano da pessoa naquele dia. As telas usam este; o padrão vale para quem não tem plano próprio. */
export const planoDe = (progresso: Progresso, data: string) => planoDoDia(planoPadrao, progresso, data) as Plano;

/** Plano próprio, como é guardado: só o que muda em relação ao padrão. */
export interface PlanoProprio {
  semana: Record<string, Escolha & { aquecerComCorda?: true }>;
  treinos: Partial<Record<Letra, { id: string; bloco: Bloco }[]>>;
  fases?: FaseAcademia[];
  /** Treino que a pessoa já tinha: séries e repetições vêm da ficha, em `excecoes`. */
  cadastrado?: true;
  /** Do montador: o que pode entrar em uma troca. Ausente, o catálogo todo. Não diz o motivo de um exercício ficar fora. */
  permitidos?: string[];
  /** Só para quem entra na corda aos poucos. */
  corda?: { etapa: 'preparo' | 'entrada' | 'completa'; desde: string };
  /** Só nos planos sem corda. */
  caminhada?: FaseCaminhada[];
}

/** O plano original, com a musculação refeita, para a conta que pode escolhê-lo. */
export const planoOriginal = () => originalRefeito(planoPadrao) as unknown as PlanoProprio;
