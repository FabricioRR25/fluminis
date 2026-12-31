import { useEffect, useRef, useState } from 'react';
import { alvoDoExercicio, faseAcademia, faseCorda, historico, semanaDaCorda, semanasDoMes, somarMeses } from '../../nucleo/regras.mjs';
import type { Dados } from '../estado';
import { registroDaDor } from '../banco';
import { diaCurto, diaPorExtenso, faixa, mesPorExtenso } from '../formato';
import { planoDe } from '../plano';
import type { FaseAcademia, FaseCorda } from '../plano';
import { musculosDe } from './ComoFazer';
import { Descanso } from './Descanso';
import { DiaBotao, DiaDetalhe, nomeDaAtividade, situacaoDe } from './Dia';
import { contar, descrever } from './Historico';
import type { Item } from './Historico';
import { Icone } from './Icone';

export function Calendario({ dados }: { dados: Dados }) {
  const { hoje } = dados;
  // A navegação vale só para o dia em que foi feita: quando a data vira, volta para hoje.
  const [vista, setVista] = useState({ em: hoje, mes: hoje.slice(0, 7), data: hoje });

  const { mes, data } = vista.em === hoje ? vista : { mes: hoje.slice(0, 7), data: hoje };
  const semanas: string[][] = semanasDoMes(mes);
  const irPara = (novoMes: string, novaData = data) => setVista({ em: hoje, mes: novoMes, data: novaData });
  const [aberto, setAberto] = useState(false);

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
      <ResumoDoDia dados={dados} data={data} abrir={() => setAberto(true)} />
      {aberto && <PopupDoDia dados={dados} data={data} fechar={() => setAberto(false)} />}
    </div>
  );
}

/** O músculo principal, o primeiro citado no guia, sem dizer a parte dele: "parte alta do peito" vira "peito". */
const regiaoDe = (id: string) => {
  const musculo = musculosDe(id).split(/,| e /)[0].toLowerCase().replace(/^.* d[aeo]s? /, '');
  return musculo === 'coxa' ? 'coxas' : musculo;
};

/** O que está previsto no dia, em uma ou duas linhas. */
function previstoDe(dados: Dados, data: string): string[] {
  const { atividade } = situacaoDe(dados, data);
  const plano = planoDe(dados.progresso, data);
  if (atividade?.tipo === 'academia') {
    const fase = faseAcademia(plano, atividade.semana) as FaseAcademia;
    const lista = plano.academia.treinos[atividade.treino];
    const series = lista.reduce((n, e) => n + (alvoDoExercicio(fase, e).series as number), 0);
    const musculos = [...new Set(lista.map((e) => regiaoDe(e.id)))];
    const nomes = new Intl.ListFormat('pt-BR').format(musculos);
    return [`${contar(lista.length, 'exercício', 'exercícios')}, ${series} séries${atividade.aquecerComCorda ? ', com corda antes' : ''}`, nomes[0].toUpperCase() + nomes.slice(1)];
  }
  if (atividade?.tipo === 'corda') {
    const fase = faseCorda(plano, semanaDaCorda(plano, dados.progresso, data, dados.hoje)) as FaseCorda;
    return [`${faixa(fase.repeticoes)} vezes: pular ${fase.pularS} s, descansar ${fase.descansarS} s`];
  }
  if (atividade?.tipo === 'caminhada') return ['Some minutos para a meta da semana'];
  return [atividade ? 'O descanso faz parte do plano' : 'Antes do início do seu plano'];
}

const VER = { academia: 'Ver exercícios', corda: 'Ver a sessão de corda', caminhada: 'Ver a caminhada', descanso: 'Ver o dia' };

function ResumoDoDia({ dados, data, abrir }: { dados: Dados; data: string; abrir: () => void }) {
  const { atividade, situacao, feitos, total } = situacaoDe(dados, data);
  const itens = (historico(dados.progresso, dados.hoje) as { data: string; itens: Item[] }[]).find((d) => d.data === data)?.itens ?? [];
  const dor = atividade && registroDaDor(dados.progresso, data, atividade).registro?.dor;
  return (
    <section className="resumo-dia" aria-label="Dia escolhido">
      <div className="resumo-topo">
        {atividade && <span className={`selo ${atividade.tipo}`} aria-hidden="true">{atividade.tipo === 'academia' ? atividade.treino : <Icone nome={atividade.tipo} />}</span>}
        <div>
          <p>{data === dados.hoje && 'Hoje, '}{diaPorExtenso(data)}</p>
          <h2>{atividade ? nomeDaAtividade(atividade) : 'Sem treino'}{situacao === 'parte' && ' '}{situacao === 'parte' && <strong>{feitos.length} de {total} feitos</strong>}</h2>
        </div>
        {situacao === 'feito' && <i className="completo" role="img" aria-label="Tudo feito">✓</i>}
      </div>
      <div className="resumo-texto">
        {previstoDe(dados, data).map((linha) => <p key={linha}>{linha}</p>)}
        {itens.map((item) => {
          // Os exercícios feitos do treino previsto já estão no alto do cartão.
          const previsto = item.tipo === 'academia' && atividade?.tipo === 'academia' && item.treino === atividade.treino;
          if (previsto && !item.series) return null;
          const [nome, detalhe] = previsto ? ['Feito', contar(item.series, 'série registrada', 'séries registradas')] : descrever(item);
          return <p key={nome} className="feito-no-dia"><b>{nome}:</b> {detalhe[0].toLowerCase() + detalhe.slice(1)}</p>;
        })}
        {dor && <p><b>Dor:</b> {dor.local}, nível {dor.nivel}</p>}
      </div>
      {atividade && <button type="button" className="secundario" aria-haspopup="dialog" onClick={abrir}>{VER[atividade.tipo]}</button>}
    </section>
  );
}

/** O dia inteiro, com as marcações, por cima do calendário. */
function PopupDoDia({ dados, data, fechar }: { dados: Dados; data: string; fechar: () => void }) {
  const janela = useRef<HTMLDialogElement>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const { atividade } = situacaoDe(dados, data);
  useEffect(() => { janela.current?.showModal(); titulo.current?.focus(); }, []);
  return (
    <dialog
      // Os popups abertos de dentro também avisam quando fecham; só este conta.
      ref={janela} className="popup folha dia-popup" aria-labelledby="dia-titulo" onClose={(e) => { if (e.target === janela.current) fechar(); }}
      onClick={(e) => {
        const alvo = e.target as Element;
        if (alvo === janela.current || alvo.closest('a[href^="#"]')) janela.current?.close();
      }}
    >
      <header>
        <div>
          <h2 id="dia-titulo" ref={titulo} tabIndex={-1}>{atividade ? nomeDaAtividade(atividade) : 'Sem treino'}</h2>
          <p>{diaPorExtenso(data)}</p>
        </div>
        <button type="button" className="secundario" onClick={() => janela.current?.close()}>Fechar</button>
      </header>
      <DiaDetalhe dados={dados} data={data} />
      <Descanso dados={dados} copia />
    </dialog>
  );
}
