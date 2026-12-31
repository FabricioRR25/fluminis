import { metaDeCaminhada, minutosDeCaminhada, semanaDaCorda, semanaDoPrograma } from '../../nucleo/regras.mjs';
import { planoDe } from '../plano';
import type { Dados } from '../estado';

/** Meta de caminhada da semana, somada aos poucos em qualquer dia. Não troca a atividade do dia. */
export function Caminhada({ dados, data }: { dados: Dados; data: string }) {
  const plano = planoDe(dados.progresso, data);
  const { blocoMin } = plano.caminhada;
  const semanaDoPlano = semanaDoPrograma(dados.progresso.perfil.dataInicio, data);
  const caminhadaMin: number = metaDeCaminhada(plano, semanaDoPlano, semanaDaCorda(plano, dados.progresso, data, dados.hoje));
  const { semana, dia } = minutosDeCaminhada(dados.progresso, data) as { semana: number; dia: number };
  if (!caminhadaMin && !semana) return null;
  const pode = data <= dados.hoje;
  return (
    <section className="bloco corda" aria-label="Caminhada da semana">
      <h3>Caminhada da semana</h3>
      <p role="status">
        <span className="series">{caminhadaMin ? `${semana} de ${caminhadaMin} min` : `${semana} min`}</span>
        {dia > 0 && ` ${dia} min neste dia`}
      </p>
      <p>
        {!caminhadaMin ? 'A corda já cobre o seu aeróbico. Caminhar agora é opcional.'
          : semana >= caminhadaMin ? 'Meta da semana cumprida.'
            : `Junte de ${blocoMin} em ${blocoMin} min, quando couber: indo a algum lugar, ao telefone ou ouvindo algo.`}
      </p>
      {pode && (
        <p className="videos">
          <button type="button" className="secundario" onClick={() => void dados.somarCaminhada(data, blocoMin)}>Andei {blocoMin} min</button>
          {dia > 0 && <button type="button" className="secundario" onClick={() => void dados.somarCaminhada(data, -blocoMin)}>Tirar {Math.min(blocoMin, dia)} min</button>}
        </p>
      )}
    </section>
  );
}
