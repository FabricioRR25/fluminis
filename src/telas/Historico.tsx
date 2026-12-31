import { useState } from 'react';
import { historico } from '../../nucleo/regras.mjs';
import type { Dados } from '../estado';
import { diaPorExtenso, minutosESegundos } from '../formato';
import { Icone } from './Icone';

export type Item =
  | { tipo: 'academia'; treino: string; exercicios: number; series: number }
  | { tipo: 'corda'; intervalos: number; segundos: number }
  | { tipo: 'caminhada'; minutos: number };

export const contar = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

export function descrever(item: Item): [string, string] {
  if (item.tipo === 'academia') {
    const series = item.series > 0 && contar(item.series, 'série registrada', 'séries registradas');
    return [`Treino ${item.treino}`, [contar(item.exercicios, 'exercício', 'exercícios'), series].filter(Boolean).join(', ')];
  }
  if (item.tipo === 'corda') {
    return ['Corda', item.segundos ? `${contar(item.intervalos, 'intervalo', 'intervalos')}, ${minutosESegundos(item.segundos)} min pulando` : 'Marcada como feita'];
  }
  return ['Caminhada', item.minutos ? `${item.minutos} min` : 'Marcada como feita'];
}

const POR_VEZ = 7;

/** Os dias com atividade, do mais novo para o mais antigo. Dia sem registro não aparece. */
export function Historico({ dados }: { dados: Dados }) {
  const [quantos, setQuantos] = useState(POR_VEZ);
  const dias = historico(dados.progresso, dados.hoje) as { data: string; itens: Item[] }[];
  return (
    <section className="bloco painel">
      <h2>Histórico</h2>
      {!dias.length && <p>O que você fizer aparece aqui, dia por dia.</p>}
      <ol className="historico">
        {dias.slice(0, quantos).map(({ data, itens }) => (
          <li key={data}>
            <h3>{data === dados.hoje ? 'Hoje' : diaPorExtenso(data)}</h3>
            <ul>
              {itens.map((item) => {
                const [nome, detalhe] = descrever(item);
                return (
                  <li key={nome}>
                    <span className={`selo ${item.tipo}`} aria-hidden="true">{item.tipo === 'academia' ? item.treino : <Icone nome={item.tipo} />}</span>
                    <p><b>{nome}</b>{detalhe}</p>
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ol>
      {dias.length > quantos && (
        <button type="button" className="secundario registrar" onClick={() => setQuantos(quantos + POR_VEZ)}>Mostrar dias anteriores</button>
      )}
    </section>
  );
}
