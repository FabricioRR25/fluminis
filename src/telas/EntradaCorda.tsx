import type { ReactNode } from 'react';
import montador from '../../dados/montador.json';
import { proximaEtapa } from '../../nucleo/montador.mjs';
import { diasEntre, entradaNaCorda } from '../../nucleo/regras.mjs';
import type { Dados } from '../estado';
import { diaEMes, diaPorExtenso } from '../formato';
import { planoDe, planoPadrao } from '../plano';
import type { PlanoProprio } from '../plano';
import { usePopupDeSalvar } from './Andamento';
import { Icone } from './Icone';

interface Situacao {
  etapa: 'preparo' | 'entrada'; semanas: number; total: number; semDor: boolean; andou: boolean;
  caminhadaMinima: number; marcada: string | null; pronto: boolean; previsao: string;
}

/** O caminho gradual da caminhada até a corda. Em Hoje, vira uma linha com a data prevista até a hora de passar de etapa. */
export function EntradaCorda({ dados, resumo }: { dados: Dados; resumo?: boolean }) {
  const abrir = usePopupDeSalvar();
  const s = entradaNaCorda(planoPadrao, dados.progresso, dados.hoje) as Situacao | null;
  if (!s) return !resumo && semCorda(dados) ? <SemCorda /> : null;
  const preparo = s.etapa === 'preparo';
  const semanasAte = Math.ceil(diasEntre(dados.hoje, s.previsao) / 7);
  const falta = semanasAte > 1 ? `faltam cerca de ${semanasAte} semanas` : 'falta menos de uma semana';
  if (resumo && !s.pronto) {
    return (
      <a className="opcao rumo-corda" href="#conta/treino">
        <Icone nome="corda" />
        <span>
          <b>{preparo ? 'Corda' : 'Corda completa'} em {diaEMes(s.previsao)}</b>
          <small>{s.marcada ? 'Data já marcada' : semanasAte > 1 ? `Previsão: em ${semanasAte} semanas` : 'Previsão: em poucos dias'}</small>
        </span>
        <svg className="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
      </a>
    );
  }
  const proxima = proximaEtapa(montador, planoPadrao, dados.progresso, dados.hoje) as unknown as { data: string; plano: PlanoProprio } | null;

  const passar = ({ data, plano }: NonNullable<typeof proxima>) => abrir({
    esperando: 'Preparando a próxima etapa…', salvando: 'Salvando a próxima etapa…', pronto: 'Próxima etapa salva',
    detalhe: `${preparo ? 'A corda leve' : 'O plano com corda completo'} começa ${diaPorExtenso(data)}.`,
    gravar: () => dados.salvarPlano(data, plano),
  });

  return (
    <section className="bloco">
      <h3>{proxima ? (preparo ? 'Hora de começar a corda' : 'Hora do plano com corda completo') : 'Seu caminho até a corda'}</h3>
      {proxima ? (
        <>
          <p>
            {preparo
              ? 'Você manteve a caminhada e não registrou dor. A corda entra em 2 dias por semana, com pulos de 10 segundos, e a caminhada continua.'
              : 'Você cumpriu as semanas de corda leve sem dor recente. Agora são 4 dias por semana, e a caminhada diminui conforme a corda cresce, até ficar só a corda.'}
          </p>
          <p><strong>Se sente dor no joelho, tornozelo, canela, quadril ou costas, espere.</strong> Se surgiu dor no peito, tontura ou falta de ar fora do normal, não pule e procure atendimento.</p>
          <p>
            <button type="button" className="botao" onClick={() => passar(proxima)}>
              Estou sem dor, começar {diaPorExtenso(proxima.data)}
            </button>
          </p>
        </>
      ) : s.marcada ? <p role="status">A próxima etapa começa {diaPorExtenso(s.marcada)}.</p> : (
        <>
          <p className="previsao">
            {preparo ? 'Você pode começar a pular a partir de' : 'O plano com corda completo pode começar a partir de'}
            <strong>{diaPorExtenso(s.previsao)}</strong>
          </p>
          <p>É uma previsão, e {falta}. Ela muda se {preparo ? 'a caminhada parar' : 'faltarem dias de corda'} ou se surgir dor.</p>
          <p>{preparo ? 'Etapa 1 de 3: só caminhada.' : 'Etapa 2 de 3: corda leve em 2 dias por semana.'} O que falta para passar:</p>
          <ul className="requisitos">
            <Requisito feito={s.semanas >= s.total}>{s.semanas} de {s.total} semanas feitas</Requisito>
            {preparo && <Requisito feito={s.andou}>{s.caminhadaMinima} min de caminhada em 3 das últimas 4 semanas</Requisito>}
            <Requisito feito={s.semDor}>4 semanas sem dor registrada</Requisito>
          </ul>
          {!s.semDor && <p>Se a dor continuar, procure um profissional de saúde.</p>}
        </>
      )}
    </section>
  );
}

const Requisito = ({ feito, children }: { feito: boolean; children: ReactNode }) => (
  <li>{feito ? <i className="completo" role="img" aria-label="Pronto">✓</i> : <i className="vazio" role="img" aria-label="Falta" />}<span>{children}</span></li>
);

/** Nem dia de corda, nem corda antes do treino. */
const semCorda = ({ progresso, hoje }: Dados) => Object.values(planoDe(progresso, hoje).semana).every((d) => d.tipo !== 'corda' && !('aquecerComCorda' in d && d.aquecerComCorda));

const SemCorda = () => (
  <section className="bloco">
    <h3>Seu treino não tem corda</h3>
    <p>Por isso não há uma data para começar. Para incluir, toque em "Refazer meu treino": no fim das perguntas, você escolhe se quer corda e vê se ela é indicada para você agora.</p>
  </section>
);
