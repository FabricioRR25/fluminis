import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { Exercicio } from '../plano';
import { BotaoComoFazer, imagemDe } from './ComoFazer';

/** Tempo do círculo: dá para ler o que vai mudar e cancelar. A troca só é gravada no fim dele. */
const ESPERA_MS = 2500;
const PRONTO_MS = 1500;

/** `salvando`: o círculo fechou e a gravação começou; não dá mais para cancelar. */
type Etapa = 'escolher' | 'trocando' | 'salvando' | 'pronto';

/** Popup para trocar um exercício por outro do mesmo movimento, só no dia ou de vez. */
export function Troca({ de, opcoes, hoje, trocar, fechar }: {
  de: Exercicio; opcoes: Exercicio[]; hoje: boolean; trocar: (para: Exercicio, soNoDia: boolean) => Promise<boolean>; fechar: () => void;
}) {
  const janela = useRef<HTMLDialogElement>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const [para, setPara] = useState<Exercicio | null>(null);
  const [soNoDia, setSoNoDia] = useState(true);
  const [etapa, setEtapa] = useState<Etapa>('escolher');
  const [falhou, setFalhou] = useState(false);
  const acao = useRef({ trocar, fechar });
  acao.current = { trocar, fechar };

  useEffect(() => { janela.current?.showModal(); }, []);
  useEffect(() => {
    // O botão tocado some a cada etapa; o foco vai para o título novo.
    titulo.current?.focus();
    if (etapa === 'escolher') return;
    if (etapa === 'salvando') return;
    const relogio = setTimeout(async () => {
      if (etapa === 'pronto') return void janela.current?.close();
      setEtapa('salvando');
      const deuCerto = await acao.current.trocar(para!, soNoDia);
      setFalhou(!deuCerto);
      setEtapa(deuCerto ? 'pronto' : 'escolher');
    }, etapa === 'pronto' ? PRONTO_MS : ESPERA_MS);
    return () => clearTimeout(relogio);
  }, [etapa]);

  const comecar = (so: boolean) => { setSoNoDia(so); setFalhou(false); setEtapa('trocando'); };
  const quando = soNoDia ? (hoje ? 'Só hoje' : 'Só neste dia') : 'Daqui em diante';

  return (
    <dialog
      // O guia aberto de dentro também avisa quando fecha; só o próprio popup conta.
      ref={janela} className="popup" aria-labelledby="troca-titulo" onClose={(e) => { if (e.target === janela.current) acao.current.fechar(); }}
      onClick={(e) => { if (e.target === janela.current) janela.current.close(); }}
    >
      {etapa === 'escolher' || !para ? (
        <div className="troca">
          <h2 id="troca-titulo" ref={titulo} tabIndex={-1}>Trocar {de.nome}</h2>
          <p>{opcoes.length > 1 ? 'Estes trabalham' : 'Este trabalha'} o mesmo movimento:</p>
          {falhou && <p className="erro-campo" role="alert">Não deu para salvar a troca. Tente de novo.</p>}
          <ul className="opcoes">
            {opcoes.map((o) => (
              <li key={o.id} className="linha">
                <BotaoComoFazer id={o.id} nome={o.nome} />
                <button type="button" aria-pressed={o.id === para?.id} onClick={() => setPara(o)}>{o.nome}</button>
              </li>
            ))}
          </ul>
          <div className="troca-acoes">
            <button type="button" className="botao" disabled={!para} onClick={() => comecar(true)}>{hoje ? 'Só hoje' : 'Só neste dia'}</button>
            <button type="button" className="secundario" disabled={!para} onClick={() => comecar(false)}>Daqui em diante</button>
            <button type="button" className="texto" onClick={() => janela.current?.close()}>Não trocar</button>
          </div>
        </div>
      ) : (
        <div className="troca trocando">
          <div className={`progresso-troca ${etapa}`} style={{ '--espera': `${ESPERA_MS}ms` } as CSSProperties}>
            <img src={imagemDe(para.id)} alt="" />
            <svg viewBox="0 0 120 120" aria-hidden="true">
              <circle className="trilho" cx="60" cy="60" r="56" />
              <circle className="feito" cx="60" cy="60" r="56" pathLength="1" />
            </svg>
            {etapa === 'pronto' && <i className="completo" aria-hidden="true">✓</i>}
          </div>
          <h2 id="troca-titulo" ref={titulo} tabIndex={-1}>{{ trocando: 'Trocando o exercício…', salvando: 'Salvando a troca…', pronto: 'Exercício trocado' }[etapa]}</h2>
          <p>{etapa === 'pronto' ? 'Agora é' : `${de.nome} dá lugar a`} <strong>{para.nome}</strong>. {quando}.</p>
          {etapa === 'trocando' && <button type="button" className="secundario" onClick={() => setEtapa('escolher')}>Cancelar</button>}
        </div>
      )}
    </dialog>
  );
}
