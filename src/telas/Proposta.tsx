// O que o montador e o cadastro têm em comum: as perguntas, a semana pronta e o salvar.
import { ativos, catalogo, historico, pesoAtual, segundaDaSemana, somarDias } from '../../nucleo/regras.mjs';
import type { Dados } from '../estado';
import { diaPorExtenso } from '../formato';
import { planoPadrao } from '../plano';
import type { Exercicio, Letra, PlanoProprio } from '../plano';
import { usePopupDeSalvar } from './Andamento';

export interface Opcao { id: string; texto: string }
export interface Pergunta {
  id: string; texto: string; dica?: string; itens?: string[]; opcoes: Opcao[]; varias?: boolean; nenhuma?: string;
  /** Pergunta do cadastro, sem opções prontas; `letra` é a do treino. */
  tipo?: 'exercicios' | 'alvos' | 'semana'; letra?: Letra;
}
export interface Alvo { series: number; repsMin: number; repsMax: number }
/** Texto ou lista, nos botões; por exercício, nas séries; por dia, na semana. */
export type Resposta = string | string[] | Record<string, Alvo> | Record<string, Letra>;
export type Respostas = Record<string, Resposta>;
export type Titulo = React.RefObject<HTMLHeadingElement | null>;

export const EXERCICIOS = catalogo(planoPadrao) as Exercicio[];
export const NOMES = new Map(EXERCICIOS.map((e) => [e.id, e.nome]));
export const DIAS = { segunda: 'segunda', terca: 'terça', quarta: 'quarta', quinta: 'quinta', sexta: 'sexta', sabado: 'sábado', domingo: 'domingo' };

/** Altura e peso já estão no perfil e nas pesagens; o montador não pergunta de novo. */
export const corpoDe = ({ progresso, hoje }: Dados) => ({ alturaCm: progresso.perfil.alturaCm!, pesoKg: pesoAtual(progresso, hoje) as number });

/** Quando o plano novo pode começar. Hoje só se nada foi registrado, para o dia não mudar depois de feito. */
export function inicios({ hoje, progresso }: Dados) {
  if (!ativos(progresso.planos).length || hoje < progresso.perfil.dataInicio!) return [hoje];
  const segunda: string = segundaDaSemana(somarDias(hoje, 7));
  const fezHoje = (historico(progresso, hoje) as { data: string }[]).some((d) => d.data === hoje);
  return fezHoje ? [segunda] : [segunda, hoje];
}

/** Salva o treino pelo popup, que só grava depois do tempo para cancelar. */
export function useSalvarTreino(dados: Dados, aoTerminar?: (data: string) => void) {
  const abrir = usePopupDeSalvar();
  return (data: string, plano: PlanoProprio) => {
    const dias = Object.values(plano.semana).filter((d) => d.tipo === 'academia').length;
    abrir({
      esperando: 'Preparando seu treino…', salvando: 'Salvando seu treino…', pronto: 'Treino salvo',
      detalhe: `Musculação em ${dias === 1 ? '1 dia' : `${dias} dias`} por semana, a partir de ${data === dados.hoje ? 'hoje' : diaPorExtenso(data)}.`,
      gravar: async () => {
        const deuCerto = await dados.salvarPlano(data, plano);
        if (deuCerto) aoTerminar?.(data);
        return deuCerto;
      },
    });
  };
}

/** Os sete dias do plano e a meta de caminhada. */
export function SuaSemana({ plano }: { plano: PlanoProprio }) {
  return (
    <div className="bloco">
      <h3>Sua semana</h3>
      <dl className="quadro">
        {Object.entries(DIAS).map(([dia, nome]) => {
          const a = plano.semana[dia];
          const oQue = a.tipo === 'academia' ? `Treino ${a.treino}${a.aquecerComCorda ? ', com corda antes' : ''}`
            : { corda: 'Corda', caminhada: 'Caminhada', descanso: 'Descanso' }[a.tipo];
          return <div key={dia} style={{ display: 'contents' }}><dt>{nome}</dt><dd>{oQue}</dd></div>;
        })}
      </dl>
      {plano.caminhada ? (
        <p>Caminhada: comece com {plano.caminhada[0].minutos} min por semana, somados em qualquer dia{plano.caminhada.length > 1 && `, até chegar a ${plano.caminhada.at(-1)!.minutos}`}.</p>
      ) : <p>Caminhada: comece com {planoPadrao.corda.fases[0].caminhadaMin} min por semana, somados em qualquer dia. Conforme a corda cresce, ela diminui, até ficar só a corda.</p>}
    </div>
  );
}

/** A escolha da data, quando dá para começar em mais de uma. */
export function Quando({ hoje, datas, data, escolher, emAjustes }: {
  hoje: string; datas: string[]; data: string; escolher: (data: string) => void; emAjustes: boolean;
}) {
  if (datas.length === 1) return emAjustes ? <p>Vale a partir de {diaPorExtenso(data)}.</p> : null;
  return (
    <div className="opcoes" role="group" aria-label="Quando começar">
      {datas.map((d) => (
        <button key={d} type="button" aria-pressed={d === data} onClick={() => escolher(d)}>
          {d === hoje ? 'Começar hoje' : `Começar ${diaPorExtenso(d)}`}
        </button>
      ))}
    </div>
  );
}
