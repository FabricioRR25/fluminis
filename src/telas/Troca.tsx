import { useEffect, useRef, useState } from 'react';
import type { Exercicio } from '../plano';
import { Circulo, useAndamento } from './Andamento';
import { BotaoComoFazer, imagemDe, musculosDe } from './ComoFazer';

/** O músculo principal: o primeiro citado no guia. */
const principal = (id: string) => musculosDe(id).split(/,| e /)[0];

/** Com o peso do corpo ou elástico. */
const semPeso = ({ casa }: Exercicio) => casa !== undefined && !casa.includes('halteres');

/** Popup para trocar um exercício por outro do mesmo movimento, só no dia ou de vez. */
export function Troca({ de, opcoes, hoje, trocar, fechar }: {
  de: Exercicio; opcoes: Exercicio[]; hoje: boolean; trocar: (para: Exercicio, soNoDia: boolean) => Promise<boolean>; fechar: () => void;
}) {
  const janela = useRef<HTMLDialogElement>(null);
  const [para, setPara] = useState<Exercicio | null>(null);
  const [soNoDia, setSoNoDia] = useState(true);
  const { passo, falhou, titulo, comecar, cancelar } = useAndamento('parado', () => trocar(para!, soNoDia), () => janela.current?.close());
  useEffect(() => { janela.current?.showModal(); }, []);
  const escolher = (so: boolean) => { setSoNoDia(so); comecar(); };
  // Primeiro os do mesmo músculo; entre eles, os feitos com peso, quando o atual também é.
  const longe = (e: Exercicio) => 2 * Number(principal(e.id) !== principal(de.id)) + Number(semPeso(e) !== semPeso(de));
  const lista = [...opcoes].sort((a, b) => longe(a) - longe(b));
  const quando = soNoDia ? (hoje ? 'Só hoje' : 'Só neste dia') : 'Daqui em diante';

  return (
    <dialog
      // O guia aberto de dentro também avisa quando fecha; só o próprio popup conta.
      ref={janela} className="popup" aria-labelledby="troca-titulo" onClose={(e) => { if (e.target === janela.current) fechar(); }}
      onClick={(e) => { if (e.target === janela.current) janela.current.close(); }}
    >
      {passo === 'parado' || !para ? (
        <div className="troca">
          <h2 id="troca-titulo" ref={titulo} tabIndex={-1}>Trocar {de.nome}</h2>
          <p>{opcoes.length > 1 ? `${opcoes.length} opções com movimento parecido` : 'Uma opção com movimento parecido'}. Trabalha {musculosDe(de.id).toLowerCase()}.</p>
          {falhou && <p className="erro-campo" role="alert">Não deu para salvar a troca. Tente de novo.</p>}
          <ul className="opcoes">
            {lista.map((o) => (
              <li key={o.id} className="linha">
                <BotaoComoFazer id={o.id} nome={o.nome} />
                <button type="button" aria-pressed={o.id === para?.id} onClick={() => setPara(o)}>{o.nome} <small>{musculosDe(o.id)}</small></button>
              </li>
            ))}
          </ul>
          <div className="troca-acoes">
            <button type="button" className="botao" disabled={!para} onClick={() => escolher(true)}>{hoje ? 'Só hoje' : 'Só neste dia'}</button>
            <button type="button" className="secundario" disabled={!para} onClick={() => escolher(false)}>Daqui em diante</button>
            <button type="button" className="texto" onClick={() => janela.current?.close()}>Não trocar</button>
          </div>
        </div>
      ) : (
        <div className="andamento-popup">
          <Circulo passo={passo}><img src={imagemDe(para.id)} alt="" /></Circulo>
          <h2 id="troca-titulo" ref={titulo} tabIndex={-1}>{{ esperando: 'Trocando o exercício…', salvando: 'Salvando a troca…', pronto: 'Exercício trocado' }[passo]}</h2>
          <p>{passo === 'pronto' ? 'Agora é' : `${de.nome} dá lugar a`} <strong>{para.nome}</strong>. {quando}.</p>
          {passo === 'esperando' && <button type="button" className="secundario" onClick={() => cancelar()}>Cancelar</button>}
        </div>
      )}
    </dialog>
  );
}
