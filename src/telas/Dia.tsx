import type { CSSProperties, ReactNode } from 'react';
import { atividadeDoDia, dorRecente, faseAcademia, faseCorda, podeMarcar, semanaDaCorda, situacaoDoDia } from '../../nucleo/regras.mjs';
import { planoDe } from '../plano';
import type { Atividade, Escolha, FaseAcademia, FaseCorda, Letra } from '../plano';
import type { Dados } from '../estado';
import { registroDaDor } from '../banco';
import type { Dor as RegistroDeDor } from '../banco';
import { diaCurto, diaPorExtenso } from '../formato';
import { Caminhada } from './Caminhada';
import { ComoFazer } from './ComoFazer';
import { Dor } from './Dor';
import { Icone } from './Icone';
import { RegistroCorda } from './RegistroCorda';
import { SequenciaCorda } from './SequenciaCorda';
import { Treino } from './Treino';

const NOMES = { corda: 'Corda', caminhada: 'Caminhada', descanso: 'Descanso' };

interface Situacao {
  atividade: Atividade | null;
  situacao: 'nada' | 'parte' | 'feito';
  feitos: string[];
  porSeries: string[];
  total: number;
}
export const situacaoDe = (dados: Dados, data: string) => situacaoDoDia(planoDe(dados.progresso, data), dados.progresso, data, dados.trocas[data]) as Situacao;

/** A atividade do dia, já com a troca feita na tela. */
export const atividadeDe = (dados: Dados, data: string) => situacaoDe(dados, data).atividade;

export const nomeDaAtividade = (a: Escolha) => (a.tipo === 'academia' ? `Treino ${a.treino}` : NOMES[a.tipo]);

export function DiaBotao({ dados, data, topo, escolhido, fraco, aoEscolher }: {
  dados: Dados; data: string; topo: 'dia' | 'numero'; escolhido: boolean; fraco?: boolean; aoEscolher: (data: string) => void;
}) {
  const { atividade, situacao, feitos, total } = situacaoDe(dados, data);
  const hoje = data === dados.hoje;
  const andamento = situacao === 'feito' ? 'feito' : situacao === 'parte' ? `${feitos.length} de ${total} feitos` : '';
  const nome = [diaPorExtenso(data), hoje && 'hoje', atividade && nomeDaAtividade(atividade), andamento].filter(Boolean).join(', ');
  return (
    <button
      type="button"
      className={['dia', situacao, hoje && 'hoje', fraco && 'fraco'].filter(Boolean).join(' ')}
      aria-pressed={escolhido}
      aria-current={hoje ? 'date' : undefined}
      aria-label={nome}
      onClick={() => aoEscolher(data)}
    >
      <span>{topo === 'dia' ? diaCurto(data) : Number(data.slice(8))}</span>
      {atividade && (
        <i className="circulo" style={{ '--parte': situacao === 'feito' ? 1 : feitos.length / Math.max(total, 1) } as CSSProperties}>
          <b>{atividade.tipo === 'academia' ? atividade.treino : <Icone nome={atividade.tipo} />}</b>
          {situacao === 'feito' && <small>✓</small>}
        </i>
      )}
    </button>
  );
}

/** O treino do dia, com as marcações. */
export function DiaDetalhe({ dados, data }: { dados: Dados; data: string }) {
  const { atividade, situacao, feitos, porSeries, total } = situacaoDe(dados, data);
  const inicio = dados.progresso.perfil.dataInicio!;
  if (!atividade) return <p>O plano começa {diaPorExtenso(inicio)}.</p>;
  const troca = data <= dados.hoje && <Trocar dados={dados} data={data} atual={atividade} />;
  if (atividade.tipo === 'descanso') return <div className="detalhe"><p>Dia sem treino. O descanso faz parte do plano.</p><Caminhada dados={dados} data={data} />{troca}</div>;

  const plano = planoDe(dados.progresso, data);
  const pode = podeMarcar(plano, inicio, data, dados.hoje, atividade);
  // A sessão registrada já marca o dia; a caixa não conseguiria desmarcá-la.
  const comSessao = atividade.tipo === 'corda' && dados.progresso.cordas.some((c) => c.data === data && !c.excluido);
  const recente = dorRecente(dados.progresso, data) as { data: string; dor: RegistroDeDor } | null;
  const semanaCorda = semanaDaCorda(plano, dados.progresso, data, dados.hoje);
  const corda = faseCorda(plano, semanaCorda) as FaseCorda;
  const ritmoDaCorda = semanaCorda < atividade.semana && (
    <p className="aviso">
      <strong>Sua corda está na semana {semanaCorda} da progressão.</strong>{' '}
      Ela avança depois de uma semana com {plano.corda.diasParaAvancar} dias de corda e sem dor, e volta uma fase depois de dor ou de 2 semanas sem pular.
    </p>
  );
  const cordaAntes = atividade.tipo === 'academia' && atividade.aquecerComCorda === true;
  // Sem caixa desativada: ela parece defeito. O motivo aparece no aviso.
  const marca = (chave: string, conteudo: ReactNode, exercicio?: string) => !pode ? <div className="marca-feito"><span>{conteudo}</span></div> : (
    <label className="marca-feito">
      <input
        type="checkbox"
        checked={feitos.includes(chave)}
        onChange={() => dados.marcar(data, atividade, exercicio)}
      />
      <span>{conteudo}</span>
    </label>
  );

  return (
    <div className="detalhe">
      {!pode && (
        <div className="aviso">
          <p><strong>Ainda não dá para marcar este dia.</strong> A marcação abre {diaPorExtenso(data)}.</p>
          {dados.hoje < inicio && <p><a className="secundario" href="#conta/perfil">Já comecei: mudar a data de início</a></p>}
        </div>
      )}
      {recente && (
        <p className="aviso">
          <strong>Dor em {diaPorExtenso(recente.data)}: {recente.dor.local}, nível {recente.dor.nivel}.</strong>{' '}
          Não aumente cargas nem pule corda até melhorar; se quiser se mexer, prefira caminhada ou bicicleta. Se persistir, procure um profissional de saúde.
          {' '}Dor em um ponto fixo da canela, dor em repouso ou mancar: pare qualquer impacto e procure um profissional logo.
        </p>
      )}
      {pode && atividade.tipo === 'academia' && (
        <div className="andamento">
          <p role="status">{situacao === 'feito' ? 'Tudo feito neste dia' : `${feitos.length} de ${total} exercícios feitos`}</p>
          <progress max={total} value={feitos.length} aria-hidden="true" />
        </div>
      )}
      {pode && atividade.tipo !== 'academia' && <p className="andamento" role="status">{situacao === 'feito' && 'Tudo feito neste dia'}</p>}
      {atividade.tipo === 'corda' && (
        <>
          {ritmoDaCorda}
          <RegistroCorda key={data} titulo="Sessão de corda" dados={dados} data={data} fase={corda} pode={pode} comDor={recente !== null}>
            {pode && !comSessao && marca('corda', <b>Fiz a sequência da corda</b>)}
          </RegistroCorda>
          <SequenciaCorda plano={plano} fase={corda} />
        </>
      )}
      {cordaAntes && !recente && <CordaAntes dados={dados} data={data} semana={atividade.semana} fase={corda} pode={pode} ritmo={ritmoDaCorda} />}
      {atividade.tipo === 'academia'
        ? (
          <Treino
            dados={dados} data={data} letra={atividade.treino} semana={atividade.semana}
            fase={faseAcademia(plano, atividade.semana) as FaseAcademia}
            aquecimento={cordaAntes && !recente ? plano.academia.aquecimentoComCorda : plano.academia.aquecimento}
            pode={pode} feitos={feitos} porSeries={porSeries} marca={marca}
          />
        )
        : pode && atividade.tipo === 'caminhada' && (
          <section className="bloco">
            {marca('caminhada', <b>Fiz a caminhada</b>)}
          </section>
        )}
      {pode && <Dor key={`${data}-${chaveDe(atividade)}`} dados={dados} data={data} atividade={atividade} atual={registroDaDor(dados.progresso, data, atividade).registro?.dor ?? null} />}
      <Caminhada dados={dados} data={data} />
      {troca}
      {atividade.tipo === 'corda' && <ComoFazer id="corda" nome="Corda" />}
    </div>
  );
}

/** A corda curta do dia de academia. Tem marcação própria e não conta como exercício do treino. */
function CordaAntes({ dados, data, semana, fase, pode, ritmo }: {
  dados: Dados; data: string; semana: number; fase: FaseCorda; pode: boolean; ritmo: ReactNode;
}) {
  const doDia = (lista: { data: string; excluido?: true }[]) => lista.some((r) => r.data === data && !r.excluido);
  const comSessao = doDia(dados.progresso.cordas);
  const curta: FaseCorda = { ...fase, repeticoes: [fase.antesDoTreino, fase.antesDoTreino] };
  return (
    <>
      {ritmo}
      <RegistroCorda key={data} titulo="Corda antes do treino" dados={dados} data={data} fase={curta} pode={pode} comDor={false}>
        {pode && !comSessao && (
          <label className="marca-feito">
            <input
              type="checkbox" checked={doDia(dados.progresso.feitos.filter((f) => f.tipo === 'corda'))}
              onChange={() => dados.marcar(data, { semana, tipo: 'corda' })}
            />
            <b>Fiz a corda</b>
          </label>
        )}
        <p>Marche no lugar por 2 min antes de pular. Se preferir, deixe a corda para depois do treino, mas faça só uma vez.</p>
      </RegistroCorda>
    </>
  );
}

const chaveDe = (e: Escolha) => (e.tipo === 'academia' ? `academia:${e.treino}` : e.tipo);

/** Para quando o dia não sai como no plano. */
function Trocar({ dados, data, atual }: { dados: Dados; data: string; atual: Atividade }) {
  const plano = planoDe(dados.progresso, data);
  const prevista = atividadeDoDia(plano, dados.progresso.perfil.dataInicio, data) as Atividade;
  const opcoes: Escolha[] = [
    ...(Object.keys(plano.academia.treinos) as Letra[]).map((treino) => ({ tipo: 'academia' as const, treino })),
    { tipo: 'corda' }, { tipo: 'caminhada' },
    ...(prevista.tipo === 'descanso' ? [{ tipo: 'descanso' as const }] : []),
  ];
  return (
    <div className="campo trocar">
      <label htmlFor="trocar">Fez outra atividade neste dia?</label>
      <select id="trocar" value={chaveDe(atual)} onChange={(e) => dados.trocar(data, opcoes.find((o) => chaveDe(o) === e.target.value)!)}>
        {opcoes.map((o) => (
          <option key={chaveDe(o)} value={chaveDe(o)}>{nomeDaAtividade(o)}{chaveDe(o) === chaveDe(prevista) ? ' (do plano)' : ''}</option>
        ))}
      </select>
    </div>
  );
}
