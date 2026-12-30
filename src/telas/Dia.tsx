import type { ReactNode } from 'react';
import { atividadeDoDia, dorRecente, faseAcademia, faseCorda, podeMarcar, situacaoDoDia } from '../../nucleo/regras.mjs';
import { plano } from '../plano';
import type { Atividade, Escolha, FaseAcademia, FaseCorda, Letra } from '../plano';
import type { Dados } from '../estado';
import { registroDaDor } from '../banco';
import type { Dor as RegistroDeDor } from '../banco';
import { diaCurto, diaPorExtenso } from '../formato';
import { ComoFazer } from './ComoFazer';
import { Dor } from './Dor';
import { RegistroCorda } from './RegistroCorda';
import { SequenciaCorda } from './SequenciaCorda';
import { Treino } from './Treino';

const NOMES = { corda: 'Corda', caminhada: 'Caminhada', descanso: 'Descanso' };
const SIGLAS = { corda: 'Corda', caminhada: 'Andar', descanso: 'Folga' };

interface Situacao {
  atividade: Atividade | null;
  situacao: 'nada' | 'parte' | 'feito';
  feitos: string[];
  porSeries: string[];
  total: number;
}
const situacaoDe = (dados: Dados, data: string) => situacaoDoDia(plano, dados.progresso, data, dados.trocas[data]) as Situacao;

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
        <strong className={atividade.tipo === 'academia' ? 'letra' : undefined}>
          {atividade.tipo === 'academia' ? atividade.treino : SIGLAS[atividade.tipo]}
        </strong>
      )}
      <small>{situacao === 'feito' ? '✓' : situacao === 'parte' ? `${feitos.length}/${total}` : ''}</small>
    </button>
  );
}

/** O treino do dia, com as marcações. */
export function DiaDetalhe({ dados, data }: { dados: Dados; data: string }) {
  const { atividade, situacao, feitos, porSeries, total } = situacaoDe(dados, data);
  const inicio = dados.progresso.perfil.dataInicio!;
  if (!atividade) return <p>O plano começa {diaPorExtenso(inicio)}.</p>;
  const troca = data <= dados.hoje && <Trocar dados={dados} data={data} atual={atividade} />;
  if (atividade.tipo === 'descanso') return <div className="detalhe"><p>Dia sem treino. O descanso faz parte do plano.</p>{troca}</div>;

  const pode = podeMarcar(plano, inicio, data, dados.hoje, atividade);
  // A sessão registrada já marca o dia; a caixa não conseguiria desmarcá-la.
  const comSessao = atividade.tipo === 'corda' && dados.progresso.cordas.some((c) => c.data === data && !c.excluido);
  const recente = dorRecente(dados.progresso, data) as { data: string; dor: RegistroDeDor } | null;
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
          {dados.hoje < inicio && <p><a className="secundario" href="#ajustes">Já comecei: mudar a data de início</a></p>}
        </div>
      )}
      {recente && (
        <p className="aviso">
          <strong>Dor em {diaPorExtenso(recente.data)}: {recente.dor.local}, nível {recente.dor.nivel}.</strong>{' '}
          Não aumente cargas e troque a corda por caminhada ou bicicleta até melhorar. Se persistir, procure um profissional de saúde.
        </p>
      )}
      <p className="andamento" role="status">
        {pode && situacao === 'feito' && 'Tudo feito neste dia.'}
        {pode && situacao === 'parte' && (feitos.length ? `${feitos.length} de ${total} exercícios feitos.` : 'Treino começado.')}
        {pode && situacao === 'nada' && (atividade.tipo === 'academia' ? 'Registre as séries ou só marque o que você fez.' : atividade.tipo === 'corda' ? 'Use o cronômetro ou só marque quando fizer.' : 'Toque para marcar quando fizer.')}
      </p>
      {atividade.tipo === 'corda' && (
        <>
          <SequenciaCorda fase={faseCorda(plano, atividade.semana) as FaseCorda} />
          <RegistroCorda key={data} dados={dados} data={data} fase={faseCorda(plano, atividade.semana) as FaseCorda} pode={pode} comDor={recente !== null} />
        </>
      )}
      {atividade.tipo === 'academia'
        ? (
          <Treino
            dados={dados} data={data} letra={atividade.treino} semana={atividade.semana}
            fase={faseAcademia(plano, atividade.semana) as FaseAcademia}
            pode={pode} feitos={feitos} porSeries={porSeries} marca={marca}
          />
        )
        : pode && !comSessao && (
          <section className="bloco">
            {marca(atividade.tipo, <b>{atividade.tipo === 'corda' ? 'Fiz a sequência da corda' : 'Fiz a caminhada'}</b>)}
          </section>
        )}
      {pode && <Dor key={`${data}-${chaveDe(atividade)}`} dados={dados} data={data} atividade={atividade} atual={registroDaDor(dados.progresso, data, atividade).registro?.dor ?? null} />}
      {troca}
      {atividade.tipo === 'corda' && <ComoFazer id="corda" nome="Corda" />}
    </div>
  );
}

const chaveDe = (e: Escolha) => (e.tipo === 'academia' ? `academia:${e.treino}` : e.tipo);

/** Para quando o dia não sai como no plano. */
function Trocar({ dados, data, atual }: { dados: Dados; data: string; atual: Atividade }) {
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
