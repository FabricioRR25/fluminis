import { useState } from 'react';
import { semanasDoMes, somarMeses } from '../../nucleo/regras.mjs';
import type { Dados } from '../estado';
import { diaCurto, diaPorExtenso, mesPorExtenso } from '../formato';
import { atividadeDe, DiaBotao, DiaDetalhe, nomeDaAtividade } from './Dia';
import { Inicio } from './Inicio';

export function Calendario({ dados }: { dados: Dados }) {
  const { hoje, progresso } = dados;
  const inicio = progresso.perfil.dataInicio;
  // A navegação vale só para o dia em que foi feita: quando a data vira, volta para hoje.
  const [vista, setVista] = useState({ em: hoje, mes: hoje.slice(0, 7), data: hoje });
  if (!inicio) return <Inicio dados={dados} />;

  const { mes, data } = vista.em === hoje ? vista : { mes: hoje.slice(0, 7), data: hoje };
  const semanas: string[][] = semanasDoMes(mes);
  const irPara = (novoMes: string, novaData = data) => setVista({ em: hoje, mes: novoMes, data: novaData });
  const atividade = atividadeDe(dados, data);

  return (
    <div className="calendario">
      <section>
        <header className="mes">
          <button type="button" aria-label="Mês anterior" onClick={() => irPara(somarMeses(mes, -1))}>‹</button>
          <h1 aria-live="polite">{mesPorExtenso(mes)}</h1>
          <button type="button" aria-label="Próximo mês" onClick={() => irPara(somarMeses(mes, 1))}>›</button>
        </header>
        <div className="semana cabecalho" aria-hidden="true">
          {semanas[0].map((d) => <span key={d}>{diaCurto(d)}</span>)}
        </div>
        <div className="semana grade" role="group" aria-label={`Dias de ${mesPorExtenso(mes)}`}>
          {semanas.flat().map((d) => (
            <DiaBotao
              key={d} dados={dados} data={d} topo="numero" escolhido={d === data}
              fraco={!d.startsWith(mes)} aoEscolher={(x) => irPara(x.slice(0, 7), x)}
            />
          ))}
        </div>
        {(mes !== hoje.slice(0, 7) || data !== hoje) && (
          <button type="button" className="voltar" onClick={() => irPara(hoje.slice(0, 7), hoje)}>Voltar para hoje</button>
        )}
      </section>
      <section aria-label="Dia escolhido">
        <h2>{diaPorExtenso(data)}{atividade && `: ${nomeDaAtividade(atividade)}`}</h2>
        <DiaDetalhe dados={dados} data={data} />
      </section>
    </div>
  );
}
