import { useEffect, useRef, useState } from 'react';
import montador from '../../dados/montador.json';
import { conversaDoCadastro } from '../../nucleo/cadastro.mjs';
import { conversa, montar } from '../../nucleo/montador.mjs';
import { semanaDoPrograma } from '../../nucleo/regras.mjs';
import { useLocal } from '../estado';
import type { Dados } from '../estado';
import { diaPorExtenso, numero } from '../formato';
import { planoOriginal } from '../plano';
import type { PlanoProprio } from '../plano';
import { PropostaDoCadastro, SlideDoCadastro } from './Cadastro';
import { BotaoMensagem } from './Mensagens';
import { corpoDe, EXERCICIOS, inicios, NOMES, Quando, SuaSemana, useSalvarTreino } from './Proposta';
import type { Pergunta, Resposta, Respostas, Titulo } from './Proposta';

interface Conversa {
  passos: { pergunta: Pergunta; resposta: Resposta }[];
  proxima: Pergunta | null;
  bloqueio: { titulo: string; texto: string; urgente?: string } | null;
}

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

/** O que é da ficha da academia, e não de saúde. */
const daFicha = (id: string) => /^(quantos|semana|exercicios-|alvos-)/.test(id);

/**
 * Uma pergunta por slide, até o plano: montado pelas regras ou cadastrado pela pessoa. Voltar mostra a resposta dada,
 * que pode ser trocada. As respostas de saúde vivem só nesta tela e não são gravadas. A ficha fica no aparelho até
 * virar treino: é comum sair para olhar o aplicativo da academia, e o celular pode recarregar a página.
 */
export function Montador({ dados, aoTerminar, aoCancelar }: { dados: Dados; aoTerminar?: (data: string) => void; aoCancelar?: () => void }) {
  const [cadastro, setCadastro] = useState(false);
  const [saude, setSaude] = useState<Respostas>({});
  const [ficha, setFicha] = useLocal<Respostas>('ficha', {});
  const respostas = { ...saude, ...ficha };
  const guardar = (id: string, r: Resposta) => (daFicha(id) ? setFicha({ ...ficha, [id]: r }) : setSaude({ ...saude, [id]: r }));
  const { posicao, sentido, avancar, voltar, encerrar } = useSlides();
  const { passos, proxima, bloqueio } = (cadastro
    ? conversaDoCadastro(montador, EXERCICIOS, respostas, corpoDe(dados)) : conversa(montador, respostas, corpoDe(dados))) as unknown as Conversa;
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
  const terminou = (data: string) => { if (cadastro) setFicha({}); encerrar(); aoTerminar?.(data); };
  const comecar = (comFicha: boolean) => { setCadastro(comFicha); avancar(); };
  const Fim = cadastro ? PropostaDoCadastro : Proposta;

  if (indice < 0) {
    return (
      <div className="montador">
        <div className={`slide ${sentido}`}>
          <p>São perguntas rápidas, começando pelas de saúde. Dá para voltar quando quiser.</p>
          {dados.conta.planoOriginal && <Original dados={dados} aoTerminar={aoTerminar} />}
          <div className="caminho">
            <button type="button" className="botao" onClick={() => comecar(false)}>Montar um treino para mim</button>
            <p>Sai de regras baseadas em pesquisas, sem inteligência artificial. Não substitui a avaliação de um profissional.</p>
          </div>
          <div className="caminho">
            <button type="button" className="secundario" onClick={() => comecar(true)}>{ficha.quantos ? 'Continuar o cadastro do meu treino' : 'Já tenho o treino da academia'}</button>
            <p>Você escolhe os exercícios de cada treino, e o site avisa o que foge do recomendado para você.</p>
          </div>
          {dados.conta.email && (
            <div className="caminho">
              <BotaoMensagem conta={dados.conta} assunto="treino" rotulo="Pedir ajuda com o treino" />
              <p>Envia uma mensagem para quem cuida do site.</p>
            </div>
          )}
          <p>A altura e o peso vêm do que você já informou: {numero(corpoDe(dados).alturaCm)} cm e {numero(corpoDe(dados).pesoKg)} kg.{aoCancelar && ' Se o peso mudou, registre em Progresso antes de começar.'}</p>
          <p>As respostas de saúde não são guardadas nem enviadas. Só o treino pronto é salvo.</p>
          {aoCancelar && <button type="button" className="texto" onClick={aoCancelar}>Cancelar</button>}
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
        <progress max={1} value={pergunta ? Math.min(.95, indice / (cadastro ? 10 + 2 * Number(respostas.quantos ?? 3) : 11)) : 1} aria-label="Andamento das perguntas" />
      </div>
      {pergunta?.tipo ? (
        <SlideDoCadastro
          key={pergunta.id} dados={dados} pergunta={pergunta} respostas={respostas} sentido={sentido} titulo={titulo}
          mudar={(r) => guardar(pergunta.id, r)} responder={(r) => { guardar(pergunta.id, r); avancar(); }}
        />
      ) : pergunta ? (
        <Slide
          key={pergunta.id} pergunta={pergunta} dada={passos[indice]?.resposta} sentido={sentido} titulo={titulo}
          responder={(r) => { guardar(pergunta.id, r); avancar(); }}
        />
      ) : bloqueio ? (
        <section className={`slide ${sentido}`}>
          <h2 ref={titulo} tabIndex={-1}>{bloqueio.titulo}</h2>
          <p>{bloqueio.texto}</p>
          {bloqueio.urgente && <p className="aviso"><strong>{bloqueio.urgente}</strong></p>}
          <p>Tocou errado? Use "Voltar" e troque a resposta.</p>
        </section>
      ) : <Fim dados={dados} respostas={respostas} titulo={titulo} sentido={sentido} aoTerminar={terminou} refazendo={!!aoTerminar} />}
    </div>
  );
}

function Slide({ pergunta: p, dada, sentido, titulo, responder }: {
  pergunta: Pergunta; dada?: Resposta; sentido: string; titulo: Titulo; responder: (r: Resposta) => void;
}) {
  const [marcadas, setMarcadas] = useState<string[]>(p.varias && Array.isArray(dada) ? dada : []);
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
        {p.varias && <button type="button" aria-pressed={!marcadas.length && Array.isArray(dada) && !dada.length} onClick={() => responder([])}>{p.nenhuma}</button>}
      </div>
      {marcadas.length > 0 && <p className="slide-rodape"><button type="button" className="botao" onClick={() => responder(marcadas)}>Continuar</button></p>}
      {!p.varias && dada && <p className="slide-rodape"><button type="button" className="botao" onClick={() => responder(dada)}>Manter resposta</button></p>}
    </section>
  );
}

function Proposta({ dados, respostas, titulo, sentido, aoTerminar, refazendo }: {
  dados: Dados; respostas: Respostas; titulo: Titulo; sentido: string; aoTerminar: (data: string) => void; refazendo: boolean;
}) {
  const { dataInicio } = dados.progresso.perfil;
  const datas = inicios(dados);
  const [escolhida, setEscolhida] = useState(datas[0]);
  const data = datas.includes(escolhida) ? escolhida : datas[0];
  const { plano, avisos } = montar(montador, EXERCICIOS, respostas, {
    ...corpoDe(dados), semana: semanaDoPrograma(dataInicio, data), data,
  }) as unknown as { plano: PlanoProprio; avisos: string[] };
  const fases = plano.fases!;
  const semanaInicial = Math.max(1, semanaDoPrograma(dataInicio, data));

  const usar = useSalvarTreino(dados, aoTerminar);

  return (
    <section className={`slide proposta ${sentido}`}>
      <h2 ref={titulo} tabIndex={-1}>Seu treino está pronto</h2>
      <SuaSemana plano={plano} />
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
      <Quando hoje={dados.hoje} datas={datas} data={data} escolher={setEscolhida} refazendo={refazendo} />
      <p className="slide-rodape"><button type="button" className="botao" onClick={() => usar(data, plano)}>Usar este treino</button></p>
    </section>
  );
}

function Original({ dados, aoTerminar }: { dados: Dados; aoTerminar?: (data: string) => void }) {
  const [data] = inicios(dados);
  const usar = useSalvarTreino(dados, aoTerminar);
  return (
    <details className="caminho-original">
      <summary>Usar o meu plano original</summary>
      <p>
        Academia em 4 dias: pernas na segunda e na quinta, costas e bíceps na terça, peito, ombro e tríceps na sexta. A corda continua em 4 dias, com as mesmas doses. Ele não considera dor, idade nem peso: use só se tem liberação para treinar.
        {aoTerminar && ` Vale a partir de ${diaPorExtenso(data)}.`}
      </p>
      <button
        type="button" className="secundario"
        onClick={() => usar(data, planoOriginal())}
      >
        Usar o plano original
      </button>
    </details>
  );
}
