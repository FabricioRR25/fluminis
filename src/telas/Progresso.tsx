import { useState } from 'react';
import { ativos, catalogo, cinturaPorMes, dorRecente, evolucaoDoExercicio, exercicios, proximaMeta, resumoDaSemana, retaDoPeso } from '../../nucleo/regras.mjs';
import type { Medida as RegistroDeMedida, Meta } from '../banco';
import type { Dados } from '../estado';
import { casas, diaCurtoComMes, diaPorExtenso, mesPorExtenso, numero, textoDaFase } from '../formato';
import { planoDe, planoPadrao } from '../plano';
import type { Exercicio } from '../plano';
import { Grafico } from './Grafico';
import type { Ponto } from './Grafico';
import { Historico } from './Historico';
import { Medida } from './Medida';

interface Reta { kgPorSemana: number; de: { data: string; kg: number }; ate: { data: string; kg: number } }
interface Carga { exercicio: string; nome: string; kgAtual: number; deKg: number; ateKg: number }
interface Resumo {
  semana: number; de: string; ate: string; fase: string;
  academia: { feitos: number; meta: number }; corda: { feitos: number; meta: number };
  caminhadaMin: number; caminhadaMeta: number; caminhadasSemTempo: number; cargas: Carga[]; alertas: string[];
}

export function Progresso({ dados }: { dados: Dados }) {
  const { progresso, hoje } = dados;
  const inicio = progresso.perfil.dataInicio;
  const resumo = inicio ? resumoDaSemana(planoPadrao, progresso, hoje) as unknown as Resumo : null;
  const comecou = resumo !== null && resumo.semana > 0;
  return (
    <>
      <header className="topo">
        <h1>Progresso</h1>
        <p>{comecou ? `Semana ${resumo.semana}, ${textoDaFase(resumo.fase)}` : inicio ? `O plano começa ${diaPorExtenso(inicio)}` : 'Falta escolher a data de início'}</p>
      </header>
      {!inicio && <p><a className="botao" href="#hoje">Escolher a data de início</a></p>}
      {comecou && resumo.alertas.map((a) => <p key={a} className="aviso">{a.replace(/\d{4}-\d{2}-\d{2}/, (d) => diaPorExtenso(d))}</p>)}
      <div className="paineis">
        {comecou && <Semana resumo={resumo} />}
        <Peso dados={dados} />
        <Cintura dados={dados} />
        <Cargas dados={dados} cargas={comecou ? resumo.cargas : []} />
        {comecou && <Historico dados={dados} />}
      </div>
    </>
  );
}

function Semana({ resumo: r }: { resumo: Resumo }) {
  const caminhada = [
    (r.caminhadaMeta > 0 || r.caminhadaMin > 0) && `${r.caminhadaMin}${r.caminhadaMeta ? ` de ${r.caminhadaMeta}` : ''} min`,
    r.caminhadasSemTempo > 0 && `${r.caminhadasSemTempo} ${r.caminhadasSemTempo === 1 ? 'marcada' : 'marcadas'}`,
  ].filter(Boolean).join(' e ');
  const vazia = !r.academia.feitos && !r.corda.feitos && !r.caminhadaMin && !r.caminhadasSemTempo;
  return (
    <section className="bloco painel desta-semana">
      <h2>Esta semana</h2>
      <dl className="cumprimento">
        {([['Musculação', r.academia], ['Corda', r.corda]] as const).filter(([, { feitos, meta }]) => feitos || meta).map(([nome, { feitos, meta }]) => (
          <div key={nome}>
            <dt>{nome}</dt>
            <dd>{feitos} de {meta}</dd>
            <dd className="partes" aria-hidden="true">{Array.from({ length: Math.max(meta, feitos) }, (_, i) => <i key={i} className={i < feitos ? 'cheia' : undefined} />)}</dd>
          </div>
        ))}
        {caminhada && <div><dt>Caminhada</dt><dd>{caminhada}</dd></div>}
      </dl>
      {vazia && <p>Registre as séries, use o cronômetro de corda ou marque o que fez em <a href="#hoje">Hoje</a>.</p>}
    </section>
  );
}

function Peso({ dados }: { dados: Dados }) {
  const { progresso, hoje } = dados;
  const pontos: Ponto[] = (ativos(progresso.pesos) as RegistroDeMedida[]).filter((p) => p.data <= hoje).map((p) => ({ data: p.data, valor: p.kg! }));
  const reta = retaDoPeso(progresso.pesos, hoje) as Reta | null;
  const meta = proximaMeta({ ...progresso.perfil, metas: progresso.perfil.metas ?? [] }, hoje) as (Meta & { data: string }) | null;
  return (
    <section className="bloco painel">
      <h2>Peso</h2>
      {reta && (
        <p className="destaque"><strong>{casas(reta.kgPorSemana, 2)} kg</strong> por semana, pela tendência das últimas 4 semanas</p>
      )}
      {!pontos.length && <p>Pese-se uma vez por semana, no mesmo dia e horário, e anote aqui. Com 3 pesagens em pelo menos 14 dias, aparece a tendência.</p>}
      {pontos.length > 0 && !reta && <p>Para mostrar a tendência, faltam pesagens recentes: são 3 em pelo menos 14 dias, dentro das últimas 4 semanas.</p>}
      {pontos.length > 0 && (
        <Grafico
          nome="peso" unidade="kg" pontos={pontos}
          reta={reta && [{ data: reta.de.data, valor: reta.de.kg }, { data: reta.ate.data, valor: reta.ate.kg }]}
          faixa={meta && { min: meta.minKg, max: meta.maxKg, nome: `Meta do mês ${meta.mes}` }}
        />
      )}
      {meta
        ? <p>Meta do mês {meta.mes}, em {diaCurtoComMes(meta.data)} de {meta.data.slice(0, 4)}: {meta.minKg === meta.maxKg ? numero(meta.minKg) : `de ${numero(meta.minKg)} a ${numero(meta.maxKg)}`} kg.</p>
        : pontos.length > 0 && <p>Para ver a meta no gráfico, <a href="#conta/perfil">adicione uma no perfil</a>.</p>}
      <Medida dados={dados} colecao="pesos" />
    </section>
  );
}

function Cintura({ dados }: { dados: Dados }) {
  const meses = cinturaPorMes(dados.progresso.cinturas, dados.hoje) as RegistroDeMedida[];
  const pontos: Ponto[] = meses.map((c) => ({ data: c.data, valor: c.cm! }));
  const diferenca = pontos.length > 1 ? pontos.at(-1)!.valor - pontos[0].valor : null;
  return (
    <section className="bloco painel">
      <h2>Cintura por mês</h2>
      {diferenca !== null && <p className="destaque"><strong>{casas(diferenca, 1)} cm</strong> desde {mesPorExtenso(meses[0].data.slice(0, 7)).toLowerCase()}</p>}
      {!pontos.length && <p>Meça uma vez por mês, sempre no mesmo ponto, com a fita na altura do umbigo e sem apertar.</p>}
      {pontos.length > 0 && <Grafico nome="cintura por mês" unidade="cm" pontos={pontos} />}
      {pontos.length > 0 && <p className="credito">Vale a última medida de cada mês.</p>}
      <Medida dados={dados} colecao="cinturas" />
    </section>
  );
}

function Cargas({ dados, cargas }: { dados: Dados; cargas: Carga[] }) {
  const { progresso, hoje } = dados;
  const plano = planoDe(progresso, hoje);
  const treinos = Object.entries(plano.academia.treinos);
  const evolucao = (id: string) => evolucaoDoExercicio(progresso.treinos, id, hoje) as { unidade: string; pontos: Ponto[] };
  const [escolhido, setEscolhido] = useState<string | null>(null);
  const doPlano = exercicios(plano) as Exercicio[];
  // O que foi registrado com um plano anterior continua à vista.
  const anteriores = (catalogo(planoPadrao) as Exercicio[]).filter((e) => !doPlano.some((d) => d.id === e.id) && evolucao(e.id).pontos.length);
  const todos = [...doPlano, ...anteriores];
  const id = escolhido ?? todos.find((e) => evolucao(e.id).pontos.length)?.id;
  if (!id) {
    return (
      <section className="bloco painel">
        <h2>Cargas</h2>
        <p>Em <a href="#hoje">Hoje</a>, abra um treino de academia e toque no círculo de cada série. Só marcar o exercício inteiro não guarda a carga.</p>
      </section>
    );
  }
  const { unidade, pontos } = evolucao(id);
  const [primeiro, ultimo] = [pontos[0], pontos.at(-1)];
  return (
    <section className="bloco painel">
      <h2>Cargas</h2>
      <div className="campo trocar">
        <label htmlFor="exercicio">Exercício</label>
        <select id="exercicio" value={id} onChange={(e) => setEscolhido(e.target.value)}>
          {treinos.map(([letra, lista]) => (
            <optgroup key={letra} label={`Treino ${letra}`}>{lista.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</optgroup>
          ))}
          {anteriores.length > 0 && <optgroup label="De planos anteriores">{anteriores.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</optgroup>}
        </select>
      </div>
      {primeiro && ultimo && pontos.length > 1 && (
        <p className="destaque"><strong>{numero(primeiro.valor)} → {numero(ultimo.valor)} {unidade}</strong> desde {diaCurtoComMes(primeiro.data)}</p>
      )}
      {pontos.length
        ? <Grafico key={id} nome={todos.find((e) => e.id === id)!.nome} unidade={unidade} pontos={pontos} />
        : <p>Ainda não há séries deste exercício.</p>}
      {pontos.length > 0 && (
        <details>
          <summary>Ver os valores ({pontos.length})</summary>
          <ul className="valores">{pontos.toReversed().map((p) => <li key={p.data}><span>{diaCurtoComMes(p.data)} de {p.data.slice(0, 4)}</span><b>{numero(p.valor)} {unidade}</b></li>)}</ul>
        </details>
      )}
      <h3>Cargas para aumentar</h3>
      {cargas.length > 0
        ? (
          <ul className="valores">
            {cargas.map((c) => <li key={c.exercicio}><span>{c.nome}</span><b>{numero(c.kgAtual)} → {numero(c.deKg)} a {numero(c.ateKg)} kg</b></li>)}
          </ul>
        )
        : <p>{dorRecente(progresso, hoje) ? 'Com dor registrada nos últimos 7 dias, mantenha as cargas como estão.' : 'Nenhuma por enquanto. A sugestão aparece quando todas as séries chegam ao topo da faixa.'}</p>}
    </section>
  );
}
