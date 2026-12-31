import { useState } from 'react';
import type { ReactNode } from 'react';
import { dataDaMeta, dataValida, LIMITES, menorPesoAte, mesesParaChegar, metaSegura, ritmoDaMeta, segundaDaSemana, somarDias } from '../../nucleo/regras.mjs';
import type { Meta } from '../banco';
import type { Dados } from '../estado';
import { casas, diaEMes, diaPorExtenso, lerNumero, numero } from '../formato';

/** `faixa`: as metas antigas guardavam dois pesos, e continuam assim enquanto a pessoa não mudar o número. */
interface MetaDigitada { chave: number; mes: string; kg: string; faixa?: { minKg: number; maxKg: number; kg: string } }

function digitada(m: Meta, chave: number, pesoInicialKg: number | null): MetaDigitada {
  // De uma faixa, o número mostrado é o mais longe do peso inicial.
  const kg = numero(m.minKg < (pesoInicialKg ?? Infinity) ? m.minKg : m.maxKg);
  return { chave, mes: `${m.mes}`, kg, ...(m.minKg !== m.maxKg && { faixa: { minKg: m.minKg, maxKg: m.maxKg, kg } }) };
}

function lerMeta({ mes, kg, faixa }: MetaDigitada) {
  const peso = lerNumero(kg);
  return { mes: lerNumero(mes), ...(faixa?.kg === kg ? { minKg: faixa.minKg, maxKg: faixa.maxKg } : { minKg: peso, maxKg: peso }) };
}

const dentro = (n: number | null, [min, max]: number[]) => n !== null && n >= min && n <= max;

/** Perfil, usado no primeiro acesso e em Conta. As metas só aparecem em Conta. */
export function FormularioPerfil({ dados, botao, comMetas = false }: { dados: Dados; botao: string; comMetas?: boolean }) {
  const { perfil } = dados.progresso;
  const [altura, setAltura] = useState(numero(perfil.alturaCm));
  const [peso, setPeso] = useState(numero(perfil.pesoInicialKg));
  // Hoje, se for segunda; senão, a próxima segunda.
  const [data, setData] = useState<string>(perfil.dataInicio ?? segundaDaSemana(somarDias(dados.hoje, 6)));
  const [metas, setMetas] = useState<MetaDigitada[]>(() =>
    (perfil.metas ?? []).map((m, chave) => digitada(m, chave, perfil.pesoInicialKg)));
  const [erros, setErros] = useState<Record<string, string>>({});
  const [salvo, setSalvo] = useState(false);

  const mudou = () => { setSalvo(false); setErros({}); };
  const mudarMeta = (chave: number, campo: 'mes' | 'kg', valor: string) => {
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
      const meta = lerMeta(m);
      const chave = `meta${m.chave}`;
      if (!Number.isInteger(meta.mes) || !dentro(meta.mes, LIMITES.mesDaMeta)) novos[chave] = `Digite em quantos meses, de ${LIMITES.mesDaMeta.join(' a ')}.`;
      else if (!dentro(meta.minKg, LIMITES.pesoKg)) novos[chave] = `Digite o peso que quer alcançar, de ${LIMITES.pesoKg.join(' a ')} kg.`;
      else if (!novos.peso && !metaSegura(pesoInicialKg, meta)) novos[chave] = foraDoLimite(pesoInicialKg!, meta as Meta);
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
          <p>Opcional. Diga que peso quer alcançar e em quantos meses, a partir da data de início. Serve para emagrecer, ganhar ou manter.</p>
          {metas.map((m, i) => (
            <div key={m.chave} className="meta" role="group" aria-label={`Meta ${i + 1}`}>
              <label>Quero chegar a (kg)<input inputMode="decimal" autoComplete="off" value={m.kg} onChange={(e) => mudarMeta(m.chave, 'kg', e.target.value)} /></label>
              <label>Em quantos meses<input inputMode="numeric" autoComplete="off" value={m.mes} onChange={(e) => mudarMeta(m.chave, 'mes', e.target.value)} /></label>
              {!erros[`meta${m.chave}`] && <Resumo meta={lerMeta(m)} pesoInicialKg={lerNumero(peso)} dataInicio={data} />}
              {erros[`meta${m.chave}`] && <p className="erro-campo" role="alert">{erros[`meta${m.chave}`]}</p>}
              <button type="button" className="texto" aria-label={`Remover meta ${i + 1}`} onClick={() => { mudou(); setMetas(metas.filter((x) => x !== m)); }}>Remover meta</button>
            </div>
          ))}
          <button
            type="button" className="secundario"
            onClick={() => { mudou(); setMetas([...metas, { chave: Math.max(-1, ...metas.map((m) => m.chave)) + 1, mes: '', kg: '' }]); }}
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

const meses = (n: number) => `${n} ${n === 1 ? 'mês' : 'meses'}`;

/** Diz o que cabe no limite, para a pessoa não ter de adivinhar. */
function foraDoLimite(pesoInicialKg: number, { mes, minKg }: Meta) {
  const precisa = mesesParaChegar(pesoInicialKg, minKg);
  return `O limite aqui é perder 1 kg por semana. Em ${meses(mes)}, dá para chegar a ${numero(menorPesoAte(pesoInicialKg, mes))}\u00a0kg.${
    precisa <= LIMITES.mesDaMeta[1] ? ` Para ${numero(minKg)}\u00a0kg, coloque ${meses(precisa)} ou mais.` : ''}`;
}

/** A meta em uma frase, para conferir se é isso mesmo. Só aparece quando tudo está preenchido e dentro do limite. */
function Resumo({ meta, pesoInicialKg, dataInicio }: { meta: ReturnType<typeof lerMeta>; pesoInicialKg: number | null; dataInicio: string }) {
  const { mes, minKg, maxKg } = meta;
  if (!Number.isInteger(mes) || !dentro(mes, LIMITES.mesDaMeta) || !dentro(minKg, LIMITES.pesoKg) || !dentro(pesoInicialKg, LIMITES.pesoKg)
    || !dataValida(dataInicio) || !metaSegura(pesoInicialKg, meta)) return null;
  const quando = dataDaMeta(dataInicio, mes) as string;
  const ate = `até ${diaEMes(quando)} de ${quando.slice(0, 4)}`;
  if (minKg !== maxKg) return <p>Ficar entre {numero(minKg)} e {numero(maxKg)} kg {ate}.</p>;
  if (minKg === pesoInicialKg) return <p>Manter {numero(minKg)} kg {ate}.</p>;
  const ritmo = ritmoDaMeta(pesoInicialKg, minKg, mes) as number;
  return <p>De {numero(pesoInicialKg)} para {numero(minKg)} kg {ate}: {ritmo > 0 ? 'perder' : 'ganhar'} cerca de {casas(Math.abs(ritmo), Math.abs(ritmo) < 0.1 ? 2 : 1)} kg por semana.</p>;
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
