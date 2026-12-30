import { useState } from 'react';
import type { ReactNode } from 'react';
import { dataValida, LIMITES, metaSegura, segundaDaSemana, somarDias } from '../../nucleo/regras.mjs';
import type { Meta } from '../banco';
import type { Dados } from '../estado';
import { diaPorExtenso, lerNumero, numero } from '../formato';

interface MetaDigitada { chave: number; mes: string; minKg: string; maxKg: string }

const dentro = (n: number | null, [min, max]: number[]) => n !== null && n >= min && n <= max;

/** Perfil, usado no primeiro acesso e em Ajustes. As metas só aparecem em Ajustes. */
export function FormularioPerfil({ dados, botao, comMetas = false }: { dados: Dados; botao: string; comMetas?: boolean }) {
  const { perfil } = dados.progresso;
  const [altura, setAltura] = useState(numero(perfil.alturaCm));
  const [peso, setPeso] = useState(numero(perfil.pesoInicialKg));
  // Hoje, se for segunda; senão, a próxima segunda.
  const [data, setData] = useState<string>(perfil.dataInicio ?? segundaDaSemana(somarDias(dados.hoje, 6)));
  const [metas, setMetas] = useState<MetaDigitada[]>(() =>
    (perfil.metas ?? []).map((m, chave) => ({ chave, mes: `${m.mes}`, minKg: numero(m.minKg), maxKg: numero(m.maxKg) })));
  const [erros, setErros] = useState<Record<string, string>>({});
  const [salvo, setSalvo] = useState(false);

  const mudou = () => { setSalvo(false); setErros({}); };
  const mudarMeta = (chave: number, campo: keyof MetaDigitada, valor: string) => {
    mudou();
    setMetas(metas.map((m) => (m.chave === chave ? { ...m, [campo]: valor } : m)));
  };

  async function salvar() {
    const novos: Record<string, string> = {};
    const alturaCm = lerNumero(altura);
    const pesoInicialKg = lerNumero(peso);
    if (!dentro(alturaCm, LIMITES.alturaCm)) novos.altura = `Digite a altura em centímetros, de ${LIMITES.alturaCm.join(' a ')}.`;
    if (!dentro(pesoInicialKg, LIMITES.pesoKg)) novos.peso = `Digite o peso em quilos, de ${LIMITES.pesoKg.join(' a ')}.`;
    if (!dataValida(data)) novos.data = 'Escolha a data de início.';
    const prontas = metas.map((m) => {
      const meta = { mes: lerNumero(m.mes), minKg: lerNumero(m.minKg), maxKg: lerNumero(m.maxKg) };
      const chave = `meta${m.chave}`;
      if (!Number.isInteger(meta.mes) || !dentro(meta.mes, LIMITES.mesDaMeta)) novos[chave] = `Digite o mês do plano, de ${LIMITES.mesDaMeta.join(' a ')}.`;
      else if (!dentro(meta.minKg, LIMITES.pesoKg) || !dentro(meta.maxKg, LIMITES.pesoKg)) novos[chave] = 'Digite os dois pesos em quilos.';
      else if (meta.minKg! > meta.maxKg!) novos[chave] = 'O primeiro peso precisa ser o menor.';
      else if (!novos.peso && !metaSegura(pesoInicialKg, meta)) novos[chave] = 'Esta meta pede mais de 1 kg por semana. Escolha um peso maior ou um mês mais adiante.';
      return meta as Meta;
    });
    setErros(novos);
    if (Object.keys(novos).length) return;
    prontas.sort((a, b) => a.mes - b.mes);
    setSalvo(await dados.salvarPerfil({
      alturaCm: alturaCm!, pesoInicialKg: pesoInicialKg!, dataInicio: data, ...(comMetas ? { metas: prontas } : {}),
    }));
  }

  return (
    <form className="formulario" noValidate onSubmit={(e) => { e.preventDefault(); void salvar(); }}>
      <Campo id="altura" nome="Altura em cm" erro={erros.altura}>
        <input id="altura" inputMode="decimal" autoComplete="off" value={altura} aria-invalid={!!erros.altura} aria-describedby="altura-ajuda" onChange={(e) => { mudou(); setAltura(e.target.value); }} />
      </Campo>
      <Campo id="peso" nome="Peso inicial em kg" erro={erros.peso}>
        <input id="peso" inputMode="decimal" autoComplete="off" value={peso} aria-invalid={!!erros.peso} aria-describedby="peso-ajuda" onChange={(e) => { mudou(); setPeso(e.target.value); }} />
      </Campo>
      <Campo id="inicio" nome="Data de início" erro={erros.data} ajuda={dataValida(data) ? `Começa ${diaPorExtenso(data)}. De preferência, escolha uma segunda-feira.` : undefined}>
        <input id="inicio" type="date" value={data} aria-invalid={!!erros.data} aria-describedby="inicio-ajuda" onChange={(e) => { mudou(); setData(e.target.value); }} />
      </Campo>

      {comMetas && (
        <fieldset>
          <legend>Metas de peso</legend>
          <p>Opcional. Para cada mês do plano, a faixa de peso que você quer alcançar.</p>
          {metas.map((m, i) => (
            <div key={m.chave} className="meta" role="group" aria-label={`Meta ${i + 1}`}>
              <label>Mês<input inputMode="numeric" autoComplete="off" value={m.mes} onChange={(e) => mudarMeta(m.chave, 'mes', e.target.value)} /></label>
              <label>De (kg)<input inputMode="decimal" autoComplete="off" value={m.minKg} onChange={(e) => mudarMeta(m.chave, 'minKg', e.target.value)} /></label>
              <label>Até (kg)<input inputMode="decimal" autoComplete="off" value={m.maxKg} onChange={(e) => mudarMeta(m.chave, 'maxKg', e.target.value)} /></label>
              <button type="button" className="secundario" onClick={() => { mudou(); setMetas(metas.filter((x) => x !== m)); }}>Remover</button>
              {erros[`meta${m.chave}`] && <p className="erro-campo" role="alert">{erros[`meta${m.chave}`]}</p>}
            </div>
          ))}
          <button
            type="button" className="secundario"
            onClick={() => { mudou(); setMetas([...metas, { chave: Math.max(-1, ...metas.map((m) => m.chave)) + 1, mes: '', minKg: '', maxKg: '' }]); }}
          >
            Adicionar meta
          </button>
        </fieldset>
      )}

      <button type="submit" className="botao">{botao}</button>
      <p role="status">{salvo && 'Perfil salvo.'}</p>
    </form>
  );
}

function Campo({ id, nome, erro, ajuda, children }: { id: string; nome: string; erro?: string; ajuda?: string; children: ReactNode }) {
  return (
    <div className="campo">
      <label htmlFor={id}>{nome}</label>
      {children}
      <p id={`${id}-ajuda`} className={erro ? 'erro-campo' : undefined} role={erro ? 'alert' : undefined}>{erro ?? ajuda}</p>
    </div>
  );
}
