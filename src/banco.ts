import {
  acharTreino, alternarFeito, COLECOES, definirDor, idFeito, juntar, novoTreino, podeMarcar, removerSerie, salvarMedida, salvarSerie, validar,
} from '../nucleo/regras.mjs';
import { plano } from './plano';
import type { Atividade, Letra } from './plano';

export interface Dor { local: string; nivel: number }
export interface Serie { exercicio: string; kg?: number; reps?: number; segundos?: number }

interface Registro {
  id: string;
  data: string;
  dor?: Dor;
  atualizadoEm: string;
  excluido?: true;
}
export interface Treino extends Registro { treino: Letra; series: Serie[] }

export interface Intervalos { repeticoes: number; pularS: number; descansarS: number }
export interface Corda extends Registro, Intervalos {}

export interface Medida extends Registro { kg?: number; cm?: number }

export interface Feito extends Registro {
  tipo: 'academia' | 'corda' | 'caminhada';
  treino?: string;
  exercicios?: string[];
}

export interface Meta { mes: number; minKg: number; maxKg: number }

export interface Perfil {
  alturaCm: number | null;
  pesoInicialKg: number | null;
  dataInicio: string | null;
  metas?: Meta[];
  atualizadoEm?: string | null;
}

export interface Progresso {
  versao: 1;
  perfil: Perfil;
  treinos: Treino[];
  cordas: Corda[];
  pesos: Medida[];
  cinturas: Medida[];
  feitos: Feito[];
  [colecao: string]: unknown;
}

// Uma linha por registro, no mesmo formato da tabela do Supabase.
interface Linha { id: string; colecao: string; dados: unknown }

const canal = new BroadcastChannel('treino-2027');
let conexao: Promise<IDBDatabase> | null = null;

function abrir() {
  conexao ??= new Promise<IDBDatabase>((resolve, reject) => {
    const pedido = indexedDB.open('treino-2027', 1);
    pedido.onupgradeneeded = () => pedido.result.createObjectStore('registros', { keyPath: 'id' });
    pedido.onsuccess = () => {
      // Deixa uma versão mais nova do site, em outra aba, atualizar o banco.
      pedido.result.onversionchange = () => { pedido.result.close(); conexao = null; };
      resolve(pedido.result);
    };
    pedido.onerror = () => { conexao = null; reject(pedido.error); };
  });
  return conexao;
}

const PERFIL_VAZIO: Perfil = { alturaCm: null, pesoInicialKg: null, dataInicio: null, metas: [], atualizadoEm: null };

function montar(linhas: Linha[]): Progresso {
  const listas = Object.fromEntries(
    COLECOES.map((nome) => [nome, linhas.filter((l) => l.colecao === nome).map((l) => l.dados as { data: string })
      .sort((a, b) => a.data.localeCompare(b.data))]),
  );
  const perfil = linhas.find((l) => l.id === 'perfil')?.dados as Perfil | undefined;
  // Quem começou antes do perfil completo só tem a data; o resto entra como não preenchido.
  const completo = perfil?.alturaCm !== undefined ? perfil : { ...PERFIL_VAZIO, ...perfil };
  return { versao: 1, perfil: completo, ...listas } as unknown as Progresso;
}

export async function carregar(): Promise<Progresso> {
  const banco = await abrir();
  return new Promise((resolve, reject) => {
    const pedido = banco.transaction('registros').objectStore('registros').getAll();
    pedido.onsuccess = () => resolve(montar(pedido.result));
    pedido.onerror = () => reject(pedido.error);
  });
}

type Gravacao = { colecao: string; dados: { id: string } } | null;

/** Lê e grava na mesma transação, para toques rápidos e outras abas não se atropelarem. */
async function alterar(mudar: (progresso: Progresso, agora: string) => Gravacao) {
  const banco = await abrir();
  await new Promise<void>((resolve, reject) => {
    const transacao = banco.transaction('registros', 'readwrite');
    const linhas = transacao.objectStore('registros');
    const pedido = linhas.getAll();
    pedido.onsuccess = () => {
      const novo = mudar(montar(pedido.result), new Date().toISOString());
      if (novo) linhas.put({ id: novo.dados.id, ...novo });
    };
    transacao.oncomplete = () => resolve();
    transacao.onabort = () => reject(transacao.error);
  });
  canal.postMessage('mudou');
}

export async function salvarPerfil(perfil: Omit<Perfil, 'atualizadoEm'>) {
  const banco = await abrir();
  await new Promise<void>((resolve, reject) => {
    const transacao = banco.transaction('registros', 'readwrite');
    const linhas = transacao.objectStore('registros');
    const pedido = linhas.get('perfil');
    pedido.onsuccess = () => linhas.put({
      id: 'perfil', colecao: 'perfil', dados: { ...PERFIL_VAZIO, ...pedido.result?.dados, ...perfil, atualizadoEm: new Date().toISOString() },
    });
    transacao.oncomplete = () => resolve();
    transacao.onabort = () => reject(transacao.error);
  });
  canal.postMessage('mudou');
  // Pede ao navegador para não descartar os dados quando faltar espaço.
  void navigator.storage?.persist?.().catch(() => {});
}

/** Junta o arquivo ao que existe aqui, tudo ou nada. Devolve os problemas; vazio quando deu certo. */
export async function importar(arquivo: Progresso): Promise<string[]> {
  const banco = await abrir();
  let problemas: string[] = [];
  await new Promise<void>((resolve, reject) => {
    const transacao = banco.transaction('registros', 'readwrite');
    const linhas = transacao.objectStore('registros');
    const pedido = linhas.getAll();
    pedido.onsuccess = () => {
      const local = montar(pedido.result);
      const junto = juntar(local, arquivo) as unknown as Progresso;
      // O arquivo já foi validado; aqui aparece um id que pertence a outra lista neste aparelho.
      problemas = validar(plano, junto);
      if (problemas.length) return;
      if (junto.perfil !== local.perfil) linhas.put({ id: 'perfil', colecao: 'perfil', dados: junto.perfil });
      for (const colecao of COLECOES) {
        const atuais = new Set(local[colecao] as unknown[]);
        for (const dados of junto[colecao] as { id: string }[]) {
          if (!atuais.has(dados)) linhas.put({ id: dados.id, colecao, dados });
        }
      }
    };
    transacao.oncomplete = () => resolve();
    transacao.onabort = () => reject(transacao.error);
  });
  if (!problemas.length) canal.postMessage('mudou');
  return problemas;
}

export const alternar = (data: string, hoje: string, atividade: Atividade, exercicio: string | null) =>
  alterar((p, agora) => {
    if (!podeMarcar(plano, p.perfil.dataInicio, data, hoje, atividade)) return null;
    const atual = p.feitos.find((f) => f.id === idFeito(data, atividade.tipo));
    return { colecao: 'feitos', dados: alternarFeito(atual, data, atividade, exercicio, agora) };
  });

export const gravarSerie = (data: string, letra: Letra, serie: Serie, indice: number | null) =>
  alterar((p, agora) => ({ colecao: 'treinos', dados: salvarSerie(acharTreino(p.treinos, data, letra), data, letra, serie, indice, agora) }));

export const apagarSerie = (data: string, letra: Letra, indice: number) =>
  alterar((p, agora) => {
    const treino = acharTreino(p.treinos, data, letra);
    return treino && !treino.excluido ? { colecao: 'treinos', dados: removerSerie(treino, indice, agora) } : null;
  });

export const gravarCorda = (id: string, data: string, { repeticoes, pularS, descansarS }: Intervalos) =>
  alterar((_, agora) => ({ colecao: 'cordas', dados: { id, data, repeticoes, pularS, descansarS, atualizadoEm: agora } }));

export const gravarMedida = (colecao: 'pesos' | 'cinturas', data: string, valor: number) =>
  alterar((p, agora) => ({ colecao, dados: salvarMedida(p[colecao], colecao, data, valor, agora) }));

export const apagar = (colecao: 'cordas' | 'pesos' | 'cinturas', id: string) =>
  alterar((p, agora) => {
    const registro = (p[colecao] as Registro[]).find((r) => r.id === id);
    return registro ? { colecao, dados: { ...registro, excluido: true, atualizadoEm: agora } } : null;
  });

/**
 * Onde fica a dor daquele dia: no treino ou na marcação. Sessões de corda importadas podem já trazer a sua;
 * as novas não guardam, para a dor não sumir com a exclusão da sessão.
 */
export function registroDaDor(p: Progresso, data: string, atividade: Atividade) {
  const ativo = <T extends { data: string; excluido?: true }>(lista: T[]) => lista.find((r) => r.data === data && !r.excluido);
  if (atividade.tipo === 'academia') {
    const treino = acharTreino(p.treinos, data, atividade.treino) as Treino | undefined;
    return { colecao: 'treinos', registro: treino && !treino.excluido ? treino : undefined };
  }
  const corda = atividade.tipo === 'corda' ? ativo(p.cordas.filter((c) => c.dor)) : undefined;
  if (corda) return { colecao: 'cordas', registro: corda };
  return { colecao: 'feitos', registro: ativo(p.feitos.filter((f) => f.tipo === atividade.tipo)) };
}

export const gravarDor = (data: string, atividade: Atividade, dor: Dor | null) =>
  alterar((p, agora) => {
    const { colecao, registro } = registroDaDor(p, data, atividade);
    const base = registro ?? (atividade.tipo === 'academia'
      ? novoTreino(data, atividade.treino)
      : { id: idFeito(data, atividade.tipo), data, tipo: atividade.tipo });
    return { colecao, dados: definirDor(base, dor, agora) as { id: string } };
  });

export function aoMudarEmOutraAba(avisar: () => void) {
  canal.addEventListener('message', avisar);
  return () => canal.removeEventListener('message', avisar);
}
