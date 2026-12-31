import { useState } from 'react';
import montador from '../../dados/montador.json';
import { cadastrar, novosDoTreino, ressalvas } from '../../nucleo/cadastro.mjs';
import { alvoDoExercicio, semanaDoPrograma } from '../../nucleo/regras.mjs';
import type { Dados } from '../estado';
import { faixa } from '../formato';
import type { Exercicio, Letra, PlanoProprio } from '../plano';
import { BotaoComoFazer, musculosDe } from './ComoFazer';
import { BotaoMensagem } from './Mensagens';
import { corpoDe, DIAS, EXERCICIOS, inicios, NOMES, Quando, SuaSemana, useSalvarTreino } from './Proposta';
import type { Alvo, Pergunta, Resposta, Respostas, Titulo } from './Proposta';

const { grupos, repeticoes, seriesMax, alvoInicial } = montador.cadastro;
const POR_ID = new Map(EXERCICIOS.map((e) => [e.id, e]));
const simples = (texto: string) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

interface Passo {
  dados: Dados; pergunta: Pergunta; respostas: Respostas; sentido: string; titulo: Titulo;
  /** Guarda a resposta sem sair da pergunta. */
  mudar: (r: Resposta) => void;
  responder: (r: Resposta) => void;
}

/** As perguntas do cadastro que não são só botões: os exercícios, as séries e os dias de cada treino. */
export function SlideDoCadastro(p: Passo) {
  const Conteudo = { exercicios: Exercicios, alvos: Alvos, semana: Semana }[p.pergunta.tipo!];
  return (
    <section className={`slide ${p.sentido}`} aria-labelledby={`pergunta-${p.pergunta.id}`}>
      <h2 id={`pergunta-${p.pergunta.id}`} ref={p.titulo} tabIndex={-1}>{p.pergunta.texto}</h2>
      <Conteudo {...p} />
    </section>
  );
}

function Exercicios({ dados, pergunta, respostas, mudar, responder }: Passo) {
  const escolhidos = (respostas[pergunta.id] as string[] | undefined) ?? [];
  const [grupo, setGrupo] = useState(grupos[0]);
  const [busca, setBusca] = useState('');
  const palavras = simples(busca).split(/\s+/).filter(Boolean);
  const lista = palavras.length
    ? EXERCICIOS.filter((e) => palavras.every((x) => simples(`${e.nome} ${musculosDe(e.id)}`).includes(x)))
    : EXERCICIOS.filter((e) => grupo.movimentos.includes(e.movimento));
  const tocar = (id: string) => mudar(escolhidos.includes(id) ? escolhidos.filter((x) => x !== id) : [...escolhidos, id]);

  return (
    <>
      <p>Toque na ordem da sua ficha. O número mostra a posição de cada um.</p>
      <div className="campo busca">
        <label htmlFor="busca">Procurar pelo nome</label>
        <input id="busca" type="search" autoComplete="off" value={busca} onChange={(e) => setBusca(e.target.value)} />
      </div>
      {!palavras.length && (
        <div className="grupos" role="group" aria-label="Parte do corpo">
          {grupos.map((g) => <button key={g.nome} type="button" aria-pressed={g === grupo} onClick={() => setGrupo(g)}>{g.nome}</button>)}
        </div>
      )}
      <ul className="opcoes escolha">
        {lista.map((e) => {
          const posicao = escolhidos.indexOf(e.id) + 1;
          const cuidados: string[] = posicao ? ressalvas(montador, respostas, corpoDe(dados), e.id) : [];
          return (
            <li key={e.id} className="linha">
              <BotaoComoFazer id={e.id} nome={e.nome} />
              <button type="button" aria-pressed={posicao > 0} onClick={() => tocar(e.id)}>
                <span>{e.nome} <small>{musculosDe(e.id)}</small>{cuidados.map((c) => <small key={c} className="cuidado">Atenção: {c[0].toLowerCase() + c.slice(1)}.</small>)}</span>
                {posicao > 0 && <b className="posicao">{posicao}</b>}
              </button>
            </li>
          );
        })}
      </ul>
      {!lista.length && <p role="status">Nenhum exercício com esse nome. Às vezes a ficha usa outro: tente o aparelho ou a parte do corpo.</p>}
      <BotaoMensagem key={lista.length ? 'lista' : 'vazia'} conta={dados.conta} assunto="exercicio" rotulo="Não achei um exercício" inicial={lista.length ? '' : busca} />
      {escolhidos.length > 0 && (
        <p className="slide-rodape">
          <button type="button" className="botao" onClick={() => responder(escolhidos)}>
            Continuar com {escolhidos.length === 1 ? '1 exercício' : `${escolhidos.length} exercícios`}
          </button>
        </p>
      )}
    </>
  );
}

const chave = (a: Alvo) => `${a.repsMin}-${a.repsMax}`;
const lerFaixa = (texto: string) => { const [repsMin, repsMax] = texto.split('-').map(Number); return { repsMin, repsMax }; };

function Alvos({ pergunta, respostas, mudar, responder }: Passo) {
  const letra = pergunta.letra!;
  const novos: string[] = novosDoTreino(respostas, letra);
  const dados = respostas[pergunta.id] as Record<string, Alvo> | undefined;
  const alvos = Object.fromEntries(novos.map((id) => [id, dados?.[id] ?? alvoInicial]));
  const repetidos = (respostas[`exercicios-${letra}`] as string[]).filter((id) => !novos.includes(id));
  const trocar = (ids: string[], parte: Partial<Alvo>) => mudar({ ...alvos, ...Object.fromEntries(ids.map((id) => [id, { ...alvos[id], ...parte }])) });
  const comum = <T,>(de: (a: Alvo) => T) => {
    const valores = new Set(novos.map((id) => de(alvos[id])));
    return valores.size === 1 ? [...valores][0] : '';
  };
  return (
    <>
      <p>Copie da sua ficha. Em "3 x 12", são 3 séries de 12 repetições.</p>
      {repetidos.length > 0 && <p>{repetidos.map((id) => NOMES.get(id)).join(', ')}: {repetidos.length > 1 ? 'valem' : 'vale'} o que você já informou em outro treino.</p>}
      <ul className="alvos">
        {novos.length > 1 && <LinhaDeAlvo nome="Todos" series={comum((a) => a.series)} reps={comum(chave)} mudar={(parte) => trocar(novos, parte)} />}
        {novos.map((id) => (
          <LinhaDeAlvo
            key={id} nome={NOMES.get(id)!} series={alvos[id].series} reps={chave(alvos[id])}
            tempo={(POR_ID.get(id) as Exercicio).medida === 'segundos'} mudar={(parte) => trocar([id], parte)}
          />
        ))}
      </ul>
      <p className="slide-rodape"><button type="button" className="botao" onClick={() => responder(alvos)}>Continuar</button></p>
    </>
  );
}

function LinhaDeAlvo({ nome, series, reps, tempo, mudar }: {
  nome: string; series: number | ''; reps: string; tempo?: boolean; mudar: (parte: Partial<Alvo>) => void;
}) {
  return (
    <li>
      <b>{nome}</b>
      <select aria-label={`Séries: ${nome}`} value={series} onChange={(e) => mudar({ series: Number(e.target.value) })}>
        {series === '' && <option value="" disabled>Séries</option>}
        {Array.from({ length: seriesMax }, (_, i) => <option key={i} value={i + 1}>{i ? `${i + 1} séries` : '1 série'}</option>)}
      </select>
      {tempo ? <span>por tempo</span> : (
        <select aria-label={`Repetições: ${nome}`} value={reps} onChange={(e) => mudar(lerFaixa(e.target.value))}>
          {reps === '' && <option value="" disabled>Repetições</option>}
          {repeticoes.map((r) => <option key={r.join('-')} value={r.join('-')}>{faixa(r as [number, number])} rep.</option>)}
        </select>
      )}
    </li>
  );
}

function Semana({ pergunta, respostas, mudar, responder }: Passo) {
  const letras = [...'ABCDE'].slice(0, Number(respostas.quantos)) as Letra[];
  // Um treino que deixou de existir não segue marcado.
  const dias = Object.fromEntries(Object.entries((respostas[pergunta.id] as Record<string, Letra> | undefined) ?? {}).filter(([, l]) => letras.includes(l)));
  const faltam = letras.filter((l) => !Object.values(dias).includes(l));
  const marcar = (dia: string, letra: Letra | null) => {
    const { [dia]: _antes, ...resto } = dias;
    mudar(letra ? { ...resto, [dia]: letra } : resto);
  };
  return (
    <>
      <p>O mesmo treino pode ir em mais de um dia. O traço é dia sem musculação.</p>
      <div className="dias-do-treino">
        {Object.entries(DIAS).map(([dia, nome]) => (
          <div key={dia} role="group" aria-label={nome}>
            <span aria-hidden="true">{nome}</span>
            <button type="button" aria-label={`${nome}: sem musculação`} aria-pressed={!dias[dia]} onClick={() => marcar(dia, null)}>–</button>
            {letras.map((l) => <button key={l} type="button" aria-label={`${nome}: treino ${l}`} aria-pressed={dias[dia] === l} onClick={() => marcar(dia, l)}>{l}</button>)}
          </div>
        ))}
      </div>
      {faltam.length > 0
        ? <p role="status">Falta escolher o dia {faltam.length > 1 ? 'dos treinos' : 'do treino'} {faltam.join(', ')}.</p>
        : <p className="slide-rodape"><button type="button" className="botao" onClick={() => responder(dias)}>Continuar</button></p>}
    </>
  );
}

/** O treino cadastrado, para conferir, com o que foge do recomendado para a pessoa. */
export function PropostaDoCadastro({ dados, respostas, titulo, sentido, aoTerminar, emAjustes }: {
  dados: Dados; respostas: Respostas; titulo: Titulo; sentido: string; aoTerminar: (data: string) => void; emAjustes: boolean;
}) {
  const datas = inicios(dados);
  const [escolhida, setEscolhida] = useState(datas[0]);
  const data = datas.includes(escolhida) ? escolhida : datas[0];
  const { plano, fora, avisos } = cadastrar(montador, EXERCICIOS, respostas, {
    ...corpoDe(dados), semana: semanaDoPrograma(dados.progresso.perfil.dataInicio, data), data,
  }) as unknown as { plano: PlanoProprio; fora: string[]; avisos: string[] };
  const usar = useSalvarTreino(dados, aoTerminar);
  const meta = (id: string) => {
    const e = POR_ID.get(id)!;
    const alvo = alvoDoExercicio(plano.fases![0], { ...e, bloco: 'principal' });
    return `${alvo.series} x ${e.medida === 'segundos' ? `${faixa([e.segundosMin!, e.segundosMax!])} s` : faixa([alvo.repsMin, alvo.repsMax])}`;
  };
  return (
    <section className={`slide proposta ${sentido}`}>
      <h2 ref={titulo} tabIndex={-1}>{fora.length ? 'Seu treino tem pontos de atenção' : 'Confira seu treino'}</h2>
      {fora.length > 0 && (
        <div className="bloco fora">
          <h3>Fora do recomendado para você</h3>
          <ul className="lista">{fora.map((f) => <li key={f}>{f}</li>)}</ul>
          <p>Isso é um aviso geral. Quem montou seu treino pode ter um motivo: mostre estes pontos antes de começar. Para mudar algo, use "Voltar".</p>
        </div>
      )}
      <SuaSemana plano={plano} />
      {Object.entries(plano.treinos).map(([letra, lista]) => (
        <div key={letra} className="bloco">
          <h3>Treino {letra}</h3>
          <ul className="lista">{lista.map((e) => <li key={e.id}>{NOMES.get(e.id)}, {meta(e.id)}</li>)}</ul>
        </div>
      ))}
      <div className="bloco">
        <h3>Para você</h3>
        <ul className="lista">{avisos.map((a) => <li key={a}>{a}</li>)}</ul>
        <p>Dor no peito, tontura ou falta de ar fora do normal durante o treino: pare e procure atendimento de urgência.</p>
      </div>
      <Quando hoje={dados.hoje} datas={datas} data={data} escolher={setEscolhida} emAjustes={emAjustes} />
      <p className="slide-rodape">
        <button type="button" className="botao" onClick={() => usar(data, plano)}>{fora.length ? 'Entendi, usar mesmo assim' : 'Usar este treino'}</button>
      </p>
    </section>
  );
}
