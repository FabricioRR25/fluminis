import { useEffect, useRef, useState } from 'react';
import montador from '../../dados/montador.json';
import { conversa, montar } from '../../nucleo/montador.mjs';
import { ativos, catalogo, historico, pesoAtual, segundaDaSemana, semanaDoPrograma, somarDias } from '../../nucleo/regras.mjs';
import type { Dados } from '../estado';
import { diaPorExtenso, numero } from '../formato';
import { padraoComoProprio, planoPadrao } from '../plano';
import type { Exercicio, PlanoProprio } from '../plano';
import { usePopupDeSalvar } from './Andamento';

interface Opcao { id: string; texto: string }
interface Pergunta { id: string; texto: string; dica?: string; itens?: string[]; opcoes: Opcao[]; varias?: boolean; nenhuma?: string }
type Resposta = string | string[];
type Respostas = Record<string, Resposta>;
interface Conversa {
  passos: { pergunta: Pergunta; resposta: Resposta }[];
  proxima: Pergunta | null;
  bloqueio: { titulo: string; texto: string; urgente?: string } | null;
}

const NOMES = new Map((catalogo(planoPadrao) as Exercicio[]).map((e) => [e.id, e.nome]));
const DIAS = { segunda: 'segunda', terca: 'terça', quarta: 'quarta', quinta: 'quinta', sexta: 'sexta', sabado: 'sábado', domingo: 'domingo' };

/** Altura e peso já estão no perfil e nas pesagens; o montador não pergunta de novo. */
const corpoDe = ({ progresso, hoje }: Dados) => ({ alturaCm: progresso.perfil.alturaCm!, pesoKg: pesoAtual(progresso, hoje) as number });

/** A posição entra no histórico do navegador, para o botão ou o gesto de voltar do celular voltar uma pergunta. */
function useSlides() {
  const [{ posicao, sentido }, ir] = useState({ posicao: 0, sentido: '' });
  useEffect(() => {
    history.replaceState(null, '');
    const mudar = (e: PopStateEvent) => {
      const nova = (e.state as { slide?: number } | null)?.slide ?? 0;
      ir((antes) => ({ posicao: nova, sentido: nova < antes.posicao ? 'volta' : 'avanca' }));
    };
    window.addEventListener('popstate', mudar);
    return () => window.removeEventListener('popstate', mudar);
  }, []);
  return {
    posicao, sentido,
    avancar: () => {
      history.pushState({ slide: posicao + 1 }, '');
      ir({ posicao: posicao + 1, sentido: 'avanca' });
    },
    voltar: () => history.back(),
    /** Tira os slides do histórico, para "voltar" não passar de novo por eles. */
    encerrar: () => { if (posicao) history.go(-posicao); },
  };
}

/**
 * Uma pergunta por slide, até o plano. Voltar mostra a resposta dada, que pode ser trocada.
 * As respostas vivem só nesta tela: por serem de saúde, não são gravadas.
 */
export function Montador({ dados, aoTerminar, aoCancelar }: { dados: Dados; aoTerminar?: (data: string) => void; aoCancelar?: () => void }) {
  const [respostas, setRespostas] = useState<Respostas>({});
  const { posicao, sentido, avancar, voltar, encerrar } = useSlides();
  const { passos, proxima, bloqueio } = conversa(montador, respostas, corpoDe(dados)) as Conversa;
  // O slide 0 é a apresentação; depois das perguntas vem o plano ou a orientação.
  const indice = Math.min(posicao - 1, passos.length);
  const pergunta = passos[indice]?.pergunta ?? (indice >= 0 ? proxima : null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const onde = pergunta?.id ?? indice;
  const primeira = useRef(true);
  useEffect(() => {
    if (primeira.current) { primeira.current = false; return; }
    // O botão tocado some; o foco vai para o que aparece no lugar.
    window.scrollTo(0, 0);
    titulo.current?.focus({ preventScroll: true });
  }, [onde]);
  const terminou = (data: string) => { encerrar(); aoTerminar?.(data); };

  if (indice < 0) {
    return (
      <div className="montador">
        <div className={`slide ${sentido}`}>
          <p>São perguntas rápidas, uma por vez, e dá para voltar quando quiser. O treino sai de regras baseadas em pesquisas, sem inteligência artificial, e não substitui a avaliação de um profissional.</p>
          <p>A altura e o peso vêm do que você já informou: {numero(corpoDe(dados).alturaCm)} cm e {numero(corpoDe(dados).pesoKg)} kg.{aoCancelar && ' Se o peso mudou, registre em Progresso antes de começar.'}</p>
          <p>Suas respostas não são guardadas nem enviadas. Só o treino pronto é salvo.</p>
          <button type="button" className="botao" onClick={avancar}>{passos.length ? 'Continuar as perguntas' : 'Começar as perguntas'}</button>
          {dados.conta.planoOriginal && <Original dados={dados} aoTerminar={aoTerminar} />}
          {aoCancelar && <button type="button" className="texto" onClick={aoCancelar}>Cancelar e voltar aos ajustes</button>}
        </div>
      </div>
    );
  }
  return (
    <div className="montador">
      <div className="montador-topo">
        <button type="button" className="texto" onClick={voltar}>‹ Voltar</button>
        {pergunta && <span>Pergunta {indice + 1}</span>}
        {/* A quantidade muda com as respostas; a barra conta com as perguntas mais comuns. */}
        <progress max={1} value={pergunta ? Math.min(.95, indice / 11) : 1} aria-label="Andamento das perguntas" />
      </div>
      {pergunta ? (
        <Slide
          key={pergunta.id} pergunta={pergunta} dada={passos[indice]?.resposta} sentido={sentido} titulo={titulo}
          responder={(r) => { setRespostas({ ...respostas, [pergunta.id]: r }); avancar(); }}
        />
      ) : bloqueio ? (
        <section className={`slide ${sentido}`}>
          <h2 ref={titulo} tabIndex={-1}>{bloqueio.titulo}</h2>
          <p>{bloqueio.texto}</p>
          {bloqueio.urgente && <p className="aviso"><strong>{bloqueio.urgente}</strong></p>}
          <p>Tocou errado? Use "Voltar" e troque a resposta.</p>
        </section>
      ) : <Proposta dados={dados} respostas={respostas} titulo={titulo} sentido={sentido} aoTerminar={terminou} emAjustes={!!aoTerminar} />}
    </div>
  );
}

type Titulo = React.RefObject<HTMLHeadingElement | null>;

function Slide({ pergunta: p, dada, sentido, titulo, responder }: {
  pergunta: Pergunta; dada?: Resposta; sentido: string; titulo: Titulo; responder: (r: Resposta) => void;
}) {
  const [marcadas, setMarcadas] = useState<string[]>(p.varias && dada ? [dada].flat() : []);
  const escolhida = (id: string) => (p.varias ? marcadas.includes(id) : dada === id);
  const tocar = (id: string) => {
    if (!p.varias) responder(id);
    else setMarcadas(marcadas.includes(id) ? marcadas.filter((x) => x !== id) : [...marcadas, id]);
  };
  return (
    <section className={`slide ${sentido}`} aria-labelledby={`pergunta-${p.id}`}>
      <h2 id={`pergunta-${p.id}`} ref={titulo} tabIndex={-1}>{p.texto}</h2>
      {p.itens && <ul className="lista">{p.itens.map((i) => <li key={i}>{i}</li>)}</ul>}
      {p.dica && <p>{p.dica}</p>}
      {p.varias && <p>Pode marcar mais de um.</p>}
      <div className="opcoes">
        {p.opcoes.map((o) => (
          <button key={o.id} type="button" aria-pressed={p.varias || dada ? escolhida(o.id) : undefined} onClick={() => tocar(o.id)}>{o.texto}</button>
        ))}
        {p.varias && <button type="button" aria-pressed={!marcadas.length && dada?.length === 0} onClick={() => responder([])}>{p.nenhuma}</button>}
      </div>
      {marcadas.length > 0 && <p className="slide-rodape"><button type="button" className="botao" onClick={() => responder(marcadas)}>Continuar</button></p>}
      {!p.varias && dada && <p className="slide-rodape"><button type="button" className="botao" onClick={() => responder(dada)}>Manter resposta</button></p>}
    </section>
  );
}

/** Quando o plano novo pode começar. Hoje só se nada foi registrado, para o dia não mudar depois de feito. */
function inicios({ hoje, progresso }: Dados) {
  if (!ativos(progresso.planos).length || hoje < progresso.perfil.dataInicio!) return [hoje];
  const segunda: string = segundaDaSemana(somarDias(hoje, 7));
  const fezHoje = (historico(progresso, hoje) as { data: string }[]).some((d) => d.data === hoje);
  return fezHoje ? [segunda] : [segunda, hoje];
}

/** Salva o treino pelo popup, que só grava depois do tempo para cancelar. */
function useSalvarTreino(dados: Dados, aoTerminar?: (data: string) => void) {
  const abrir = usePopupDeSalvar();
  return (data: string, plano: PlanoProprio) => {
    const dias = Object.values(plano.semana).filter((d) => d.tipo === 'academia').length;
    abrir({
      esperando: 'Preparando seu treino…', salvando: 'Salvando seu treino…', pronto: 'Treino salvo',
      detalhe: `Musculação em ${dias} dias por semana, a partir de ${data === dados.hoje ? 'hoje' : diaPorExtenso(data)}.`,
      gravar: async () => {
        const deuCerto = await dados.salvarPlano(data, plano);
        if (deuCerto) aoTerminar?.(data);
        return deuCerto;
      },
    });
  };
}

function Proposta({ dados, respostas, titulo, sentido, aoTerminar, emAjustes }: {
  dados: Dados; respostas: Respostas; titulo: Titulo; sentido: string; aoTerminar: (data: string) => void; emAjustes: boolean;
}) {
  const { dataInicio } = dados.progresso.perfil;
  const datas = inicios(dados);
  const [escolhida, setEscolhida] = useState(datas[0]);
  const data = datas.includes(escolhida) ? escolhida : datas[0];
  const { plano, avisos } = montar(montador, catalogo(planoPadrao), respostas, {
    ...corpoDe(dados), semana: semanaDoPrograma(dataInicio, data), data,
  }) as unknown as { plano: PlanoProprio; avisos: string[] };
  const fases = plano.fases!;
  const semanaInicial = Math.max(1, semanaDoPrograma(dataInicio, data));

  const usar = useSalvarTreino(dados, aoTerminar);

  return (
    <section className={`slide proposta ${sentido}`}>
      <h2 ref={titulo} tabIndex={-1}>Seu treino está pronto</h2>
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
      {Object.entries(plano.treinos).map(([letra, lista]) => (
        <div key={letra} className="bloco">
          <h3>Treino {letra}</h3>
          <ul className="lista">{lista.map((e) => <li key={e.id}>{NOMES.get(e.id)}</li>)}</ul>
        </div>
      ))}
      <div className="bloco">
        <h3>Como avança</h3>
        <ul className="lista">
          {fases.map((f, i) => (
            <li key={f.nome}>
              {f.nome}{f.ateSemana ? `, nas primeiras ${f.ateSemana - (i ? f.daSemana : semanaInicial) + 1} semanas` : i ? ', depois' : ''}: {f.blocos.principal.series} séries de {f.blocos.principal.repsMin} a {f.blocos.principal.repsMax} nos exercícios principais
            </li>
          ))}
        </ul>
      </div>
      <div className="bloco">
        <h3>Para você</h3>
        <ul className="lista">{avisos.map((a) => <li key={a}>{a}</li>)}</ul>
        <p>Dor no peito, tontura ou falta de ar fora do normal durante o treino: pare e procure atendimento de urgência.</p>
      </div>
      {datas.length > 1 && (
        <div className="opcoes" role="group" aria-label="Quando começar">
          {datas.map((d) => (
            <button key={d} type="button" aria-pressed={d === data} onClick={() => setEscolhida(d)}>
              {d === dados.hoje ? 'Começar hoje' : `Começar ${diaPorExtenso(d)}`}
            </button>
          ))}
        </div>
      )}
      {datas.length === 1 && emAjustes && <p>Vale a partir de {diaPorExtenso(data)}.</p>}
      <p className="slide-rodape"><button type="button" className="botao" onClick={() => usar(data, plano)}>Usar este treino</button></p>
    </section>
  );
}

function Original({ dados, aoTerminar }: { dados: Dados; aoTerminar?: (data: string) => void }) {
  const [data] = inicios(dados);
  const usar = useSalvarTreino(dados, aoTerminar);
  return (
    <details>
      <summary>Usar o meu plano original</summary>
      <p>
        É o plano de academia em 3 dias, com corda em 4. Ele não considera dor, idade nem peso: use só se tem liberação para treinar.
        {aoTerminar && ` Vale a partir de ${diaPorExtenso(data)}.`}
      </p>
      <button
        type="button" className="secundario"
        onClick={() => usar(data, padraoComoProprio())}
      >
        Usar o plano original
      </button>
    </details>
  );
}
