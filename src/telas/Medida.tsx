import { useState } from 'react';
import { ativos, dataValida, LIMITES } from '../../nucleo/regras.mjs';
import type { Medida as Registro } from '../banco';
import type { Dados } from '../estado';
import { diaCurtoComMes, lerNumero, numero } from '../formato';

const TIPOS = {
  pesos: { nome: 'Peso', unidade: 'kg', limites: LIMITES.pesoKg, valor: (r: Registro) => r.kg! },
  cinturas: { nome: 'Cintura', unidade: 'cm', limites: LIMITES.cinturaCm, valor: (r: Registro) => r.cm! },
};
export type ColecaoDeMedida = keyof typeof TIPOS;

/** Anotar peso ou cintura, ver a lista e excluir. */
export function Medida({ dados, colecao }: { dados: Dados; colecao: ColecaoDeMedida }) {
  const { nome, unidade, limites, valor } = TIPOS[colecao];
  const lista = (ativos(dados.progresso[colecao]) as Registro[]).toReversed();
  const [texto, setTexto] = useState('');
  // Vazia, a data acompanha o dia de hoje.
  const [escolhida, setEscolhida] = useState<string | null>(null);
  const [erro, setErro] = useState('');
  const [salvo, setSalvo] = useState('');
  const data = escolhida ?? dados.hoje;
  const existente = lista.find((r) => r.data === data);
  const id = `medida-${colecao}`;
  const mudou = () => { setErro(''); setSalvo(''); };

  async function salvar() {
    const n = lerNumero(texto);
    if (n === null || n < limites[0] || n > limites[1]) { setErro(`Digite ${nome === 'Peso' ? 'o peso' : 'a cintura'} em ${unidade}, de ${limites.join(' a ')}.`); return; }
    if (!dataValida(data) || data > dados.hoje) { setErro('Escolha uma data de hoje ou anterior.'); return; }
    if (!(await dados.salvarMedida(colecao, data, n))) return;
    setTexto('');
    setEscolhida(null);
    setSalvo(`Salvo: ${numero(n)} ${unidade} em ${diaCurtoComMes(data)}.`);
  }

  return (
    <>
      <form className="medida" noValidate onSubmit={(e) => { e.preventDefault(); void salvar(); }}>
        <div className="campo">
          <label htmlFor={id}>{nome} em {unidade}</label>
          <input id={id} inputMode="decimal" autoComplete="off" value={texto} aria-invalid={!!erro} aria-describedby={`${id}-aviso`} onChange={(e) => { mudou(); setTexto(e.target.value); }} />
        </div>
        <div className="campo">
          <label htmlFor={`${id}-data`}>Dia</label>
          <input id={`${id}-data`} type="date" max={dados.hoje} value={data} onChange={(e) => { mudou(); setEscolhida(e.target.value); }} />
        </div>
        <button type="submit" className="botao">Salvar {nome.toLowerCase()}</button>
        <p id={`${id}-aviso`} role="status" className={erro ? 'erro-campo' : undefined}>
          {erro || salvo || (existente && `Já há ${numero(valor(existente))} ${unidade} neste dia. Salvar corrige.`)}
        </p>
      </form>
      {lista.length > 0 && (
        <details>
          <summary>Ver e excluir registros ({lista.length})</summary>
          <ul className="valores">
            {lista.map((r) => (
              <li key={r.id}>
                <span>{diaCurtoComMes(r.data)} de {r.data.slice(0, 4)}</span><b>{numero(valor(r))} {unidade}</b>
                <button type="button" className="secundario" aria-label={`Excluir ${numero(valor(r))} ${unidade} de ${diaCurtoComMes(r.data)}`} onClick={() => { mudou(); void dados.remover(colecao, r.id); }}>Excluir</button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
