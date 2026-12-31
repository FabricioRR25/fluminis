import { useCallback, useEffect, useState } from 'react';
import { precisaDeCopia } from '../nucleo/regras.mjs';
import { alternar, aoMudarEmOutraAba, apagar, apagarSerie, carregar, contarPendentes, gravarCaminhada, gravarCorda, gravarDor, gravarMedida, gravarPlano, gravarSerie, gravarTroca, importar, salvarPerfil } from './banco';
import type { Dor, Intervalos, Perfil, Progresso, Serie } from './banco';
import { useConta } from './conta';
import type { Conta } from './conta';
import type { Atividade, Escolha, Letra, PlanoProprio } from './plano';
import { hojeLocal } from './formato';

/** Data do aparelho. Confere o relógio em vez de agendar a meia-noite, que se perde se o aparelho dormir. */
export function useHoje() {
  const [hoje, setHoje] = useState(() => hojeLocal());
  useEffect(() => {
    const conferir = () => setHoje(hojeLocal());
    const relogio = setInterval(conferir, 15_000);
    window.addEventListener('focus', conferir);
    document.addEventListener('visibilitychange', conferir);
    return () => {
      clearInterval(relogio);
      window.removeEventListener('focus', conferir);
      document.removeEventListener('visibilitychange', conferir);
    };
  }, []);
  return hoje;
}

/** Estado de tela guardado neste aparelho, para continuar de onde parou. Não entra na cópia nem na sincronização. */
export function useLocal<T>(chave: string, inicial: T) {
  const nome = `treino-2027:${chave}`;
  const [valor, setValor] = useState<T>(() => {
    try {
      return JSON.parse(localStorage.getItem(nome) ?? 'null') ?? inicial;
    } catch {
      return inicial;
    }
  });
  const definir = useCallback((novo: T) => {
    setValor(novo);
    try {
      localStorage.setItem(nome, JSON.stringify(novo));
    } catch {
      // Sem espaço, o rascunho vale só até fechar; as séries salvas não dependem dele.
    }
  }, [nome]);
  return [valor, definir] as const;
}

/** Série aberta na tela, ainda não salva. Com `indice`, é a correção de uma série existente. */
export interface Rascunho {
  data: string; exercicio: string; indice: number | null; kg: string; valor: string;
  /** Segundos medidos no cronômetro, um por lado. */
  medidos?: number[];
}

/** Sessão no cronômetro. `inicio` é o instante do primeiro pulo; ao continuar de uma pausa, ele anda para a frente. */
export interface SessaoCorda extends Intervalos { id: string; data: string; inicio: number; pausadoEm: number | null; encerrada: boolean }

// Vale só para este aparelho: não entra no arquivo exportado nem na sincronização.
const ULTIMA_COPIA = 'treino-2027:ultima-copia';

function baixar(progresso: Progresso, hoje: string) {
  // Listas opcionais só entram quando têm algo, para o arquivo abrir também em versões anteriores do site.
  const { feitos, planos, ...resto } = progresso;
  const conteudo = { ...resto, ...(feitos.length && { feitos }), ...(planos.length && { planos }) };
  const endereco = URL.createObjectURL(new Blob([JSON.stringify(conteudo, null, 1)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = endereco;
  link.download = `progresso-${hoje}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(endereco), 60_000);
}

export interface Dados {
  hoje: string;
  progresso: Progresso;
  conta: Conta;
  marcar: (data: string, atividade: Atividade, exercicio?: string) => void;
  salvarSerie: (data: string, letra: Letra, serie: Serie, indice: number | null) => Promise<boolean>;
  removerSerie: (data: string, letra: Letra, indice: number) => Promise<boolean>;
  salvarDor: (data: string, atividade: Atividade, dor: Dor | null) => Promise<boolean>;
  rascunho: Rascunho | null;
  definirRascunho: (rascunho: Rascunho | null) => void;
  descanso: { fim: number } | null;
  definirDescanso: (descanso: { fim: number } | null) => void;
  corda: SessaoCorda | null;
  definirCorda: (sessao: SessaoCorda | null) => void;
  salvarCorda: (sessao: SessaoCorda, repeticoes: number) => Promise<boolean>;
  salvarMedida: (colecao: 'pesos' | 'cinturas', data: string, valor: number) => Promise<boolean>;
  somarCaminhada: (data: string, minutos: number) => Promise<boolean>;
  remover: (colecao: 'cordas' | 'pesos' | 'cinturas', id: string) => Promise<boolean>;
  /** Atividades trocadas na tela, por data. */
  trocas: Record<string, Escolha>;
  trocar: (data: string, escolha: Escolha) => void;
  salvarPlano: (data: string, plano: PlanoProprio) => Promise<boolean>;
  trocarExercicio: (data: string, letra: Letra, de: string, para: string, soNoDia: boolean) => Promise<boolean>;
  salvarPerfil: (perfil: Omit<Perfil, 'atualizadoEm'>) => Promise<boolean>;
  exportar: () => Promise<boolean>;
  importar: (arquivo: Progresso) => Promise<string[]>;
  /** Muda quando o perfil vem de fora: de uma importação ou da conta. */
  perfilImportado: number;
  ultimaCopia: string | null;
  lembrarCopia: boolean;
}

export function useDados() {
  const hoje = useHoje();
  const [progresso, setProgresso] = useState<Progresso | null>(null);
  const [pendentes, setPendentes] = useState(0);
  const [erro, setErro] = useState<string | null>(null);
  const [ultimaCopia, setUltimaCopia] = useState(() => localStorage.getItem(ULTIMA_COPIA));
  const [perfilImportado, setPerfilImportado] = useState(0);
  const [rascunho, definirRascunho] = useLocal<Rascunho | null>('rascunho', null);
  const [descanso, definirDescanso] = useLocal<{ fim: number } | null>('descanso', null);
  const [corda, definirCorda] = useLocal<SessaoCorda | null>('corda', null);
  const [trocas, definirTrocas] = useLocal<Record<string, Escolha>>('trocas', {});

  const recarregar = useCallback(async () => {
    try {
      const [lido, faltam] = await Promise.all([carregar(), contarPendentes()]);
      setProgresso(lido);
      setPendentes(faltam);
    } catch {
      setErro('Não consegui abrir os dados deste aparelho. Feche a navegação anônima, se estiver usando, e recarregue a página.');
    }
  }, []);

  useEffect(() => {
    void recarregar();
    return aoMudarEmOutraAba(() => void recarregar());
  }, [recarregar]);

  const conta = useConta(pendentes, useCallback(async ({ recebeu, perfilMudou }: { recebeu: boolean; perfilMudou: boolean }) => {
    // Sem nada novo da conta, só a contagem muda, e a tela não precisa ser refeita.
    if (recebeu) await recarregar();
    else setPendentes(await contarPendentes());
    if (perfilMudou) setPerfilImportado((n) => n + 1);
  }, [recarregar]));

  const gravar = async (acao: () => Promise<void>) => {
    try {
      await acao();
      setErro(null);
    } catch {
      setErro('Não consegui salvar. Confira o espaço livre do aparelho e tente de novo.');
      return false;
    }
    await recarregar();
    // Sem esperar: a falta de internet não pode atrasar nem impedir o registro.
    void conta.enviar();
    return true;
  };

  const dados: Dados | null = progresso && {
    hoje,
    progresso,
    conta,
    marcar: (data, atividade, exercicio) => {
      void gravar(() => alternar(data, hoje, atividade, exercicio ?? null));
    },
    salvarSerie: (data, letra, serie, indice) => gravar(() => gravarSerie(data, letra, serie, indice)),
    removerSerie: (data, letra, indice) => gravar(() => apagarSerie(data, letra, indice)),
    salvarDor: (data, atividade, dor) => gravar(() => gravarDor(data, atividade, dor)),
    rascunho,
    definirRascunho,
    descanso,
    definirDescanso,
    corda,
    definirCorda,
    salvarCorda: (sessao, repeticoes) => gravar(() => gravarCorda(sessao.id, sessao.data, { ...sessao, repeticoes })),
    salvarMedida: (colecao, data, valor) => gravar(() => gravarMedida(colecao, data, valor)),
    somarCaminhada: (data, minutos) => gravar(() => gravarCaminhada(data, minutos)),
    remover: (colecao, id) => gravar(() => apagar(colecao, id)),
    trocas,
    trocar: (data, escolha) => definirTrocas({ ...trocas, [data]: escolha }),
    salvarPlano: (data, plano) => gravar(() => gravarPlano(data, plano)),
    trocarExercicio: (data, letra, de, para, soNoDia) => gravar(() => gravarTroca(data, letra, de, para, soNoDia)),
    salvarPerfil: (perfil) => gravar(() => salvarPerfil(perfil)),
    exportar: async () => {
      try {
        baixar(await carregar(), hoje);
        localStorage.setItem(ULTIMA_COPIA, hoje);
        setUltimaCopia(hoje);
        return true;
      } catch {
        setErro('Não consegui gerar o arquivo. Recarregue a página e tente de novo.');
        return false;
      }
    },
    importar: async (arquivo) => {
      let problemas: string[] = [];
      const deu = await gravar(async () => { problemas = await importar(arquivo); });
      if (!deu) return ['não foi possível gravar neste aparelho'];
      if (!problemas.length) setPerfilImportado((n) => n + 1);
      return problemas;
    },
    perfilImportado,
    ultimaCopia,
    lembrarCopia: precisaDeCopia(progresso, ultimaCopia, hoje, conta.email ? 30 : 7),
  };
  return { dados, erro };
}
