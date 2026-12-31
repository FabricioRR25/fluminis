import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { acharTreino, alvoDoExercicio, dorRecente, LIMITES, opcoesDeTroca, proximoPasso, sugestaoDeCarga, sugestaoSemCarga, ultimaVez, valoresDaSerie } from '../../nucleo/regras.mjs';
import type { Serie, Treino as RegistroDeTreino } from '../banco';
import type { Dados, Rascunho } from '../estado';
import { diaCurtoComMes, faixa, lerNumero, numero } from '../formato';
import { planoDe, planoPadrao } from '../plano';
import type { Exercicio, FaseAcademia, Letra } from '../plano';
import { prepararSom } from '../sinal';
import { BotaoComoFazer, imagemDe } from './ComoFazer';
import { Troca } from './Troca';

interface UltimaVez { data: string; series: Serie[] }
interface Sugestao { acao: 'aumentar' | 'manter'; deKg: number; ateKg: number; comSobra: boolean; repsComSobra: number }

const medida = (s: Serie) => (s.segundos ? `${s.segundos} s` : `${s.reps}`);
const descrever = (s: Serie) =>
  s.segundos ? `${s.segundos} s` : s.kg === undefined ? `${s.reps} repetições` : `${numero(s.kg)} kg x ${s.reps}`;

function resumir({ series }: UltimaVez) {
  const [primeira] = series;
  const mesmaCarga = series.every((s) => s.kg === primeira.kg);
  if (!mesmaCarga) return series.map(descrever).join('; ');
  return `${primeira.kg === undefined ? '' : `${numero(primeira.kg)} kg x `}${series.map(medida).join(', ')}`;
}

export function Treino({ aquecimento, dados, data, letra, semana, fase, pode, feitos, porSeries, marca }: {
  dados: Dados; data: string; letra: Letra; semana: number; fase: FaseAcademia; pode: boolean;
  aquecimento: string; feitos: string[]; porSeries: string[]; marca: (chave: string, conteudo: ReactNode, exercicio?: string) => ReactNode;
}) {
  const plano = planoDe(dados.progresso, data);
  const lista = plano.academia.treinos[letra];
  const blocos = [...new Set(lista.map((e) => e.bloco))];
  const { treinos } = dados.progresso;
  const registro = acharTreino(treinos, data, letra) as RegistroDeTreino | undefined;
  const series = (registro && !registro.excluido ? registro.series : []).map((serie, indice) => ({ serie, indice }));
  const doExercicio = (id: string) => series.filter((s) => s.serie.exercicio === id);
  const ultimaDe = (id: string) => ultimaVez(treinos, id, data) as UltimaVez | null;
  const comDor = dorRecente(dados.progresso, data) !== null;
  const [trocando, setTrocando] = useState<{ de: Exercicio; opcoes: Exercicio[] } | null>(null);
  const [trocado, setTrocado] = useState('');
  /** De quem é a próxima série, depois de salvar uma. Objeto novo a cada vez, para a tela ir até o botão de novo. */
  const [proximo, setProximo] = useState<{ id: string } | null>(null);
  useEffect(() => {
    const botao = proximo && document.getElementById(`registrar-${proximo.id}`);
    botao?.focus({ preventScroll: true });
    botao?.scrollIntoView({ block: 'center' });
  }, [proximo]);
  const anteriores = treinos.filter((t) => t.data < data);
  const { rascunho } = dados;
  const aberto = pode && rascunho?.data === data ? lista.find((e) => e.id === rascunho.exercicio) : undefined;

  const abrir = (id: string, deHoje: Serie[]) => {
    const v = valoresDaSerie(plano, id, semana, deHoje, ultimaDe(id)) as { kg?: number | null; reps?: number; segundos?: number };
    dados.definirRascunho({ data, exercicio: id, indice: null, kg: numero(v.kg ?? null), valor: `${v.segundos ?? v.reps}` });
  };

  async function salvar(serie: Serie, indice: number | null) {
    prepararSom();
    if (!(await dados.salvarSerie(data, letra, serie, indice))) return;
    if (indice !== null) { dados.definirRascunho(null); return; }
    const todas = [...series.map((s) => s.serie), serie];
    const contagem: Record<string, number> = {};
    for (const s of todas) contagem[s.exercicio] = (contagem[s.exercicio] ?? 0) + 1;
    const passo = proximoPasso(plano, letra, semana, serie.exercicio, contagem, feitos) as { descansoS: number; proximo: string | null };
    // Em outra data é só anotação: não há o que descansar.
    if (data === dados.hoje) dados.definirDescanso(passo.descansoS ? { fim: Date.now() + passo.descansoS * 1000 } : null);
    // Na dupla não há descanso no meio: a série do outro exercício abre em seguida.
    if (passo.proximo && !passo.descansoS) return abrir(passo.proximo, todas.filter((s) => s.exercicio === passo.proximo));
    dados.definirRascunho(null);
    setProximo(passo.proximo ? { id: passo.proximo } : null);
  }

  async function trocar(de: Exercicio, para: Exercicio, soNoDia: boolean) {
    if (!(await dados.trocarExercicio(data, letra, de.id, para.id, soNoDia))) return false;
    if (dados.rascunho?.data === data && dados.rascunho.exercicio === de.id) dados.definirRascunho(null);
    setTrocado(`${de.nome} deu lugar a ${para.nome}, ${soNoDia ? 'só neste dia' : `daqui em diante no treino ${letra}`}.`);
    return true;
  }

  return (
    <>
      <section className="bloco">
        <h3>Aquecimento</h3>
        <p>{aquecimento}.</p>
      </section>
      <p className="troca-feita" role="status">{trocado}</p>
      {/* Fora da lista, porque o exercício trocado sai dela antes de o popup fechar. */}
      {trocando && (
        <Troca
          key={trocando.de.id} {...trocando} hoje={data === dados.hoje}
          trocar={(para, soNoDia) => trocar(trocando.de, para, soNoDia)} fechar={() => setTrocando(null)}
        />
      )}
      {aberto && (
        <PopupSerie
          key={`${aberto.id}-${rascunho!.indice}`}
          exercicio={aberto} rascunho={rascunho!} fase={fase} ultima={ultimaDe(aberto.id)}
          numeros={doExercicio(aberto.id).map((s) => s.indice)}
          mudar={dados.definirRascunho} salvar={salvar}
          excluir={async (indice) => { if (await dados.removerSerie(data, letra, indice)) dados.definirRascunho(null); }}
        />
      )}
      {blocos.map((bloco) => (
        <section key={bloco} className={`bloco ${bloco}`}>
          {bloco === 'dupla' && lista.filter((e) => e.bloco === bloco).length > 1 && <h3>Em dupla: faça uma série de cada e só então descanse</h3>}
          <ul className="exercicios">
            {lista.filter((e) => e.bloco === bloco).map((e) => {
              const minhas = doExercicio(e.id);
              const alvo = alvoDoExercicio(fase, e).series;
              const ultima = ultimaDe(e.id);
              const sugestao = comDor ? null : (sugestaoDeCarga(plano, anteriores, e.id, semana) as Sugestao | null);
              const maisDificil: string | null = comDor ? null : sugestaoSemCarga(plano, anteriores, e.id, semana);
              // Depois de começar o exercício, a troca esconderia o que já foi registrado nele.
              const opcoes = data >= dados.hoje && !minhas.length && !feitos.includes(e.id)
                ? opcoesDeTroca(planoPadrao, dados.progresso, data, letra, e.id) as Exercicio[] : [];
              const conteudo = <><b>{e.nome}</b> <span className="series">{meta(e, fase)}</span></>;
              return (
                <li key={e.id}>
                  <div className="linha">
                    {porSeries.includes(e.id)
                      ? <div className="marca-feito"><i className="completo" role="img" aria-label="Feito">✓</i><span>{conteudo}</span></div>
                      : marca(e.id, conteudo, e.id)}
                    <BotaoComoFazer id={e.id} nome={e.nome} />
                  </div>
                  {ultima && <p className="ultima">Última vez, {diaCurtoComMes(ultima.data)}: {resumir(ultima)}</p>}
                  {sugestao?.acao === 'aumentar' && (
                    <p className="sugestao">
                      Dá para subir para {numero(sugestao.deKg)} a {numero(sugestao.ateKg)} kg. {sugestao.comSobra
                        ? 'Se o próximo peso passar disso, já pode usá-lo, começando com menos repetições.'
                        : `Se o próximo peso passar disso, chegue antes a ${sugestao.repsComSobra} repetições em todas as séries.`}
                    </p>
                  )}
                  {maisDificil && <p className="sugestao">Você chegou ao topo das repetições. Para avançar: {maisDificil}.</p>}
                  {(pode || minhas.length > 0) && (
                    <ul className="registradas" aria-label={`Séries de ${e.nome}`}>
                      {minhas.map(({ serie, indice }, i) => (
                        <li key={indice}>
                          <button
                            type="button" aria-haspopup="dialog" aria-label={`Corrigir série ${i + 1}: ${descrever(serie)}`}
                            onClick={() => dados.definirRascunho({ data, exercicio: e.id, indice, kg: numero(serie.kg ?? null), valor: `${serie.segundos ?? serie.reps}` })}
                          >
                            {descrever(serie)}
                          </button>
                        </li>
                      ))}
                      {/* Lugares das séries que faltam; a contagem já está no botão de registrar. */}
                      {!feitos.includes(e.id) && Array.from({ length: Math.max(0, alvo - minhas.length) }, (_, i) => (
                        <li key={`falta-${i}`} className="falta" aria-hidden="true">{minhas.length + i + 1}</li>
                      ))}
                    </ul>
                  )}
                  {pode && (
                    <button
                      type="button" id={`registrar-${e.id}`} aria-haspopup="dialog"
                      className={`${proximo?.id === e.id ? 'botao' : 'secundario'} registrar`} onClick={() => abrir(e.id, minhas.map((m) => m.serie))}
                    >
                      {minhas.length < alvo ? `Registrar série ${minhas.length + 1}` : 'Registrar série extra'}
                    </button>
                  )}
                  {opcoes.length > 0 && (
                    <button type="button" className="texto" aria-haspopup="dialog" aria-label={`Trocar ${e.nome}`} onClick={() => setTrocando({ de: e, opcoes })}>
                      Trocar exercício
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="descanso">Descanso de {faixa(fase.blocos[bloco].descansoS)} s</p>
        </section>
      ))}
    </>
  );
}

/** Popup para anotar a carga e as repetições de uma série, ou corrigir uma já salva. */
function PopupSerie({ exercicio, rascunho, fase, ultima, numeros, mudar, salvar, excluir }: {
  exercicio: Exercicio; rascunho: Rascunho; fase: FaseAcademia; ultima: UltimaVez | null;
  /** Posição, no registro do dia, das séries já feitas deste exercício. */
  numeros: number[]; mudar: (r: Rascunho | null) => void;
  salvar: (serie: Serie, indice: number | null) => Promise<void>; excluir: (indice: number) => Promise<void>;
}) {
  const porTempo = exercicio.medida === 'segundos';
  const cargaOpcional = exercicio.cargaOpcional ?? exercicio.bloco === 'final';
  const alvo = alvoDoExercicio(fase, exercicio);
  const nova = numeros.length + 1;
  const vez = rascunho.indice !== null ? `Corrigir série ${numeros.indexOf(rascunho.indice) + 1}`
    : nova > alvo.series ? `Série ${nova} (extra)` : `Série ${nova} de ${alvo.series}`;
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const janela = useRef<HTMLDialogElement>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  // O foco vai para o título: em um campo, o teclado do celular abriria por cima.
  useEffect(() => { janela.current?.showModal(); titulo.current?.focus(); }, []);

  const escrever = (campo: 'kg' | 'valor', texto: string) => { setErro(''); mudar({ ...rascunho, [campo]: texto }); };

  async function enviar() {
    const kg = lerNumero(rascunho.kg);
    const valor = lerNumero(rascunho.valor);
    const [min, max] = porTempo ? LIMITES.segundos : LIMITES.reps;
    if (!porTempo && kg === null && !(cargaOpcional && !rascunho.kg.trim())) return setErro('Digite a carga em kg. Sem peso, use 0.');
    if (kg !== null && kg > LIMITES.cargaKg[1]) return setErro(`A carga vai até ${LIMITES.cargaKg[1]} kg.`);
    if (valor === null || !Number.isInteger(valor) || valor < min || valor > max) {
      return setErro(`Digite ${porTempo ? 'os segundos' : 'as repetições'}, de ${min} a ${max}.`);
    }
    setOcupado(true);
    await salvar({ exercicio: exercicio.id, ...(porTempo ? { segundos: valor } : { ...(kg !== null && { kg }), reps: valor }) }, rascunho.indice);
    setOcupado(false);
  }

  return (
    // Tocar fora não fecha: quem só quer esconder o teclado perderia o que digitou.
    <dialog ref={janela} className="popup" aria-labelledby="serie-titulo" onClose={() => mudar(null)}>
      <form className="serie" noValidate onSubmit={(e) => { e.preventDefault(); if (!ocupado) void enviar(); }}>
        <div className="serie-topo">
          <img src={imagemDe(exercicio.id)} alt="" />
          <div>
            <h2 id="serie-titulo" ref={titulo} tabIndex={-1}>{exercicio.nome}</h2>
            <p><strong>{vez}</strong></p>
            <p>Meta: {porTempo ? `${faixa([exercicio.segundosMin!, exercicio.segundosMax!])} segundos` : `${faixa([alvo.repsMin, alvo.repsMax])} repetições`}</p>
          </div>
        </div>
        {ultima && <p className="ultima">Última vez, {diaCurtoComMes(ultima.data)}: {resumir(ultima)}</p>}
        {!porTempo && (
          <Passo nome={cargaOpcional ? 'Carga em kg, se usar' : 'Carga em kg'} unidade="kg" texto={rascunho.kg} passo={1} minimo={0} mudar={(t) => escrever('kg', t)} />
        )}
        <Passo
          nome={porTempo ? 'Segundos' : 'Repetições'} unidade={porTempo ? 'segundos' : 'repetição'} texto={rascunho.valor}
          passo={porTempo ? 5 : 1} minimo={1} mudar={(t) => escrever('valor', t)}
        />
        {erro && <p className="erro-campo" role="alert">{erro}</p>}
        <p className="serie-acoes">
          <button type="submit" className="botao" disabled={ocupado}>{rascunho.indice === null ? 'Salvar série' : 'Salvar correção'}</button>
          {rascunho.indice !== null && <button type="button" className="secundario" onClick={() => void excluir(rascunho.indice!)}>Excluir série</button>}
          <button type="button" className="texto" onClick={() => janela.current?.close()}>Cancelar</button>
        </p>
      </form>
    </dialog>
  );
}

function Passo({ nome, unidade, texto, passo, minimo, mudar }: {
  nome: string; unidade: string; texto: string; passo: number; minimo: number; mudar: (texto: string) => void;
}) {
  const somar = (n: number) => mudar(numero(Math.max(minimo, Math.round(((lerNumero(texto) ?? 0) + n) * 100) / 100)));
  return (
    <div className="passo" role="group" aria-label={nome}>
      <span>{nome}</span>
      <button type="button" aria-label={`Menos ${passo} ${unidade}`} onClick={() => somar(-passo)}>−</button>
      <input inputMode="decimal" autoComplete="off" aria-label={nome} value={texto} onFocus={(e) => e.target.select()} onChange={(e) => mudar(e.target.value)} />
      <button type="button" aria-label={`Mais ${passo} ${unidade}`} onClick={() => somar(passo)}>+</button>
    </div>
  );
}

function meta(e: Exercicio, fase: FaseAcademia) {
  const alvo = alvoDoExercicio(fase, e);
  return e.medida === 'segundos'
    ? `${alvo.series} x ${faixa([e.segundosMin!, e.segundosMax!])} s`
    : `${alvo.series} x ${faixa([alvo.repsMin, alvo.repsMax])}`;
}
