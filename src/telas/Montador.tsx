import { useEffect, useRef, useState } from 'react';
import montador from '../../dados/montador.json';
import { conversa, montar } from '../../nucleo/montador.mjs';
import { ativos, catalogo, historico, segundaDaSemana, semanaDoPrograma, somarDias } from '../../nucleo/regras.mjs';
import type { Dados } from '../estado';
import { diaPorExtenso } from '../formato';
import { padraoComoProprio, planoPadrao } from '../plano';
import type { Exercicio, PlanoProprio } from '../plano';

interface Opcao { id: string; texto: string }
interface Pergunta { id: string; texto: string; itens?: string[]; opcoes: Opcao[]; varias?: boolean; nenhuma?: string }
type Resposta = string | string[];
type Respostas = Record<string, Resposta>;
interface Conversa {
  passos: { pergunta: Pergunta; resposta: Resposta }[];
  proxima: Pergunta | null;
  bloqueio: { titulo: string; texto: string; urgente?: string } | null;
}

const NOMES = new Map((catalogo(planoPadrao) as Exercicio[]).map((e) => [e.id, e.nome]));
const DIAS = { segunda: 'segunda', terca: 'terça', quarta: 'quarta', quinta: 'quinta', sexta: 'sexta', sabado: 'sábado', domingo: 'domingo' };

function escrever({ opcoes, nenhuma }: Pergunta, resposta: Resposta) {
  const ids = [resposta].flat();
  return ids.length ? opcoes.filter((o) => ids.includes(o.id)).map((o) => o.texto).join(', ') : nenhuma;
}

/** Perguntas com botões que terminam em um plano. As respostas vivem só nesta tela: por serem de saúde, não são gravadas. */
export function Montador({ dados, aoTerminar }: { dados: Dados; aoTerminar?: (data: string) => void }) {
  const [respostas, setRespostas] = useState<Respostas>({});
  const alturaCm = dados.progresso.perfil.alturaCm!;
  const { passos, proxima, bloqueio } = conversa(montador, respostas, alturaCm) as Conversa;
  const atual = useRef<HTMLHeadingElement>(null);
  const onde = bloqueio ? 'bloqueio' : proxima?.id ?? 'proposta';
  const primeira = useRef(true);
  useEffect(() => {
    if (primeira.current) { primeira.current = false; return; }
    // O botão tocado some; o foco vai para o que aparece no lugar.
    atual.current?.focus({ preventScroll: true });
    atual.current?.scrollIntoView({ block: 'start' });
  }, [onde]);

  const responder = (id: string, resposta: Resposta) => setRespostas({ ...respostas, [id]: resposta });
  const trocar = (id: string) => setRespostas(Object.fromEntries(Object.entries(respostas).filter(([k]) => k !== id)));

  return (
    <>
      {!passos.length && (
        <>
          <p>Responda tocando nos botões. O treino sai de regras baseadas em pesquisas, sem inteligência artificial, e não substitui a avaliação de um profissional.</p>
          <p>Suas respostas não são guardadas nem enviadas. Só o treino pronto é salvo.</p>
        </>
      )}
      <div className="conversa">
        {passos.map(({ pergunta, resposta }) => (
          <div key={pergunta.id} className="passo-respondido">
            <p className="fala">{pergunta.texto}</p>
            <button type="button" className="resposta" onClick={() => trocar(pergunta.id)}>
              {escrever(pergunta, resposta)} <small>Trocar</small>
            </button>
          </div>
        ))}
        {proxima && <Perguntar key={proxima.id} pergunta={proxima} titulo={atual} responder={(r) => responder(proxima.id, r)} />}
        {bloqueio && (
          <section className="proposta">
            <h2 ref={atual} tabIndex={-1}>{bloqueio.titulo}</h2>
            <p>{bloqueio.texto}</p>
            {bloqueio.urgente && <p className="aviso"><strong>{bloqueio.urgente}</strong></p>}
            <p>Tocou errado? Use "Trocar" na resposta.</p>
          </section>
        )}
        {onde === 'proposta' && <Proposta dados={dados} respostas={respostas} titulo={atual} aoTerminar={aoTerminar} />}
      </div>
      {!passos.length && <Original dados={dados} aoTerminar={aoTerminar} />}
    </>
  );
}

type Titulo = React.RefObject<HTMLHeadingElement | null>;

function Perguntar({ pergunta: p, titulo, responder }: { pergunta: Pergunta; titulo: Titulo; responder: (r: Resposta) => void }) {
  const [marcadas, setMarcadas] = useState<string[]>([]);
  const tocar = (id: string) => {
    if (!p.varias) responder(id);
    else setMarcadas(marcadas.includes(id) ? marcadas.filter((x) => x !== id) : [...marcadas, id]);
  };
  return (
    <section className="pergunta" aria-labelledby={`pergunta-${p.id}`}>
      <h2 id={`pergunta-${p.id}`} ref={titulo} tabIndex={-1}>{p.texto}</h2>
      {p.itens && <ul className="lista">{p.itens.map((i) => <li key={i}>{i}</li>)}</ul>}
      {p.varias && <p>Pode marcar mais de um.</p>}
      <div className="opcoes">
        {p.opcoes.map((o) => (
          <button key={o.id} type="button" aria-pressed={p.varias ? marcadas.includes(o.id) : undefined} onClick={() => tocar(o.id)}>{o.texto}</button>
        ))}
        {p.varias && !marcadas.length && <button type="button" onClick={() => responder([])}>{p.nenhuma}</button>}
      </div>
      {marcadas.length > 0 && <p><button type="button" className="botao" onClick={() => responder(marcadas)}>Continuar</button></p>}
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

function Proposta({ dados, respostas, titulo, aoTerminar }: { dados: Dados; respostas: Respostas; titulo: Titulo; aoTerminar?: (data: string) => void }) {
  const { alturaCm, dataInicio } = dados.progresso.perfil;
  const datas = inicios(dados);
  const [escolhida, setEscolhida] = useState(datas[0]);
  const data = datas.includes(escolhida) ? escolhida : datas[0];
  const [ocupado, setOcupado] = useState(false);
  const { plano, avisos } = montar(montador, catalogo(planoPadrao), respostas, {
    alturaCm, semana: semanaDoPrograma(dataInicio, data), data,
  }) as unknown as { plano: PlanoProprio; avisos: string[] };
  const fases = plano.fases!;
  const semanaInicial = Math.max(1, semanaDoPrograma(dataInicio, data));

  async function usar() {
    setOcupado(true);
    if (await dados.salvarPlano(data, plano)) aoTerminar?.(data);
    setOcupado(false);
  }

  return (
    <section className="proposta">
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
        {plano.caminhada && <p>Caminhada: comece com {plano.caminhada[0].minutos} min por semana, somados em qualquer dia{plano.caminhada.length > 1 && `, até chegar a ${plano.caminhada.at(-1)!.minutos}`}.</p>}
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
      {datas.length === 1 && aoTerminar && <p>Vale a partir de {diaPorExtenso(data)}.</p>}
      <button type="button" className="botao" disabled={ocupado} onClick={() => void usar()}>{ocupado ? 'Salvando…' : 'Usar este treino'}</button>
    </section>
  );
}

function Original({ dados, aoTerminar }: { dados: Dados; aoTerminar?: (data: string) => void }) {
  const [data] = inicios(dados);
  return (
    <details>
      <summary>Já sigo o plano original do site</summary>
      <p>
        É o plano de academia em 3 dias, com corda em 4. Ele não considera dor, idade nem peso: use só se já era o seu e você tem liberação para treinar.
        {aoTerminar && ` Vale a partir de ${diaPorExtenso(data)}.`}
      </p>
      <button
        type="button" className="secundario"
        onClick={async () => { if (await dados.salvarPlano(data, padraoComoProprio())) aoTerminar?.(data); }}
      >
        Usar o plano original
      </button>
    </details>
  );
}
