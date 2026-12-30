import { useState } from 'react';
import { diasEntre, faseAcademia, segundaDaSemana, somarDias } from '../../nucleo/regras.mjs';
import { plano } from '../plano';
import type { FaseAcademia } from '../plano';
import type { Dados } from '../estado';
import { diaPorExtenso } from '../formato';
import { atividadeDe, DiaBotao, DiaDetalhe, nomeDaAtividade } from './Dia';
import { Inicio } from './Inicio';

export function Hoje({ dados }: { dados: Dados }) {
  const { hoje, progresso } = dados;
  const inicio = progresso.perfil.dataInicio;
  // A escolha vale só para o dia em que foi feita: quando a data vira, a tela volta para hoje.
  const [escolha, setEscolha] = useState({ em: hoje, data: '' });
  if (!inicio) return <Inicio dados={dados} />;

  const base = hoje < inicio ? inicio : hoje;
  const segunda = segundaDaSemana(base);
  const dias: string[] = Array.from({ length: 7 }, (_, i) => somarDias(segunda, i));
  const data = escolha.em === hoje && dias.includes(escolha.data) ? escolha.data : base;
  const atividade = atividadeDe(dados, data);
  const faltam = diasEntre(hoje, inicio);

  return (
    <>
      <header className="topo">
        <h1>{atividade ? nomeDaAtividade(atividade) : 'Antes do início'}</h1>
        <p>
          {data === hoje ? `Hoje, ${diaPorExtenso(data)}` : diaPorExtenso(data)}
          {atividade && `. Semana ${atividade.semana}, fase de ${(faseAcademia(plano, atividade.semana) as FaseAcademia).nome.toLowerCase()}`}
        </p>
      </header>
      {faltam > 0 && (
        <p className="aviso">
          O plano começa {diaPorExtenso(inicio)}, {faltam === 1 ? 'amanhã' : `em ${faltam} dias`}. Esta é uma prévia da primeira semana.
        </p>
      )}
      <div className="semana" role="group" aria-label="Dias da semana">
        {dias.map((d) => (
          <DiaBotao key={d} dados={dados} data={d} topo="dia" escolhido={d === data} aoEscolher={(x) => setEscolha({ em: hoje, data: x })} />
        ))}
      </div>
      <DiaDetalhe dados={dados} data={data} />
      {(progresso.perfil.alturaCm === null || progresso.perfil.pesoInicialKg === null) && (
        <p className="aviso">Falta completar a altura e o peso inicial. <a href="#ajustes">Completar em Ajustes</a></p>
      )}
      {dados.lembrarCopia && (
        <p className="aviso">Faz mais de uma semana que seus dados não têm uma cópia nova. <a href="#ajustes">Exportar em Ajustes</a></p>
      )}
    </>
  );
}
