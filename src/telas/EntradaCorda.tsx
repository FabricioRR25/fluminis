import montador from '../../dados/montador.json';
import { proximaEtapa } from '../../nucleo/montador.mjs';
import { entradaNaCorda } from '../../nucleo/regras.mjs';
import type { Dados } from '../estado';
import { diaPorExtenso } from '../formato';
import { planoPadrao } from '../plano';
import type { PlanoProprio } from '../plano';
import { usePopupDeSalvar } from './Andamento';

interface Situacao {
  etapa: 'preparo' | 'entrada'; semanas: number; total: number; semDor: boolean; andou: boolean;
  caminhadaMinima: number; marcada: string | null; pronto: boolean;
}

/** O caminho gradual da caminhada até a corda. Em Hoje aparece só na hora de passar de etapa; em Conta > Meu treino, sempre. */
export function EntradaCorda({ dados, soPronto }: { dados: Dados; soPronto?: boolean }) {
  const abrir = usePopupDeSalvar();
  const s = entradaNaCorda(planoPadrao, dados.progresso, dados.hoje) as Situacao | null;
  if (!s || (soPronto && !s.pronto)) return null;
  const preparo = s.etapa === 'preparo';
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
          <p>{preparo ? 'Etapa 1 de 3: só caminhada.' : 'Etapa 2 de 3: corda leve em 2 dias por semana.'} {s.semanas} de {s.total} semanas feitas.</p>
          {!s.semDor && <p>Há dor registrada nas últimas 4 semanas. A próxima etapa espera ela passar; se continuar, procure um profissional de saúde.</p>}
          {!s.andou && <p>Para começar a pular, registre pelo menos {s.caminhadaMinima} min de caminhada em 3 das últimas 4 semanas.</p>}
        </>
      )}
    </section>
  );
}
