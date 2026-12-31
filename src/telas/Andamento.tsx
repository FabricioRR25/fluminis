import { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Pulador } from './Pulador';

/** Tempo do círculo: dá para ler o que vai mudar e cancelar. A gravação só começa no fim dele. */
const ESPERA_MS = 2500;
const PRONTO_MS = 1500;

/** `salvando`: o círculo fechou e a gravação começou; não dá mais para cancelar. */
export type Passo = 'parado' | 'esperando' | 'salvando' | 'pronto';

/** Espera, grava, mostra que deu certo e fecha. Se a gravação falhar, volta a `parado` com `falhou`. */
export function useAndamento(inicial: Passo, gravar: () => Promise<boolean>, fechar: () => void) {
  const [passo, setPasso] = useState(inicial);
  const [falhou, setFalhou] = useState(false);
  const titulo = useRef<HTMLHeadingElement>(null);
  const acao = useRef({ gravar, fechar });
  acao.current = { gravar, fechar };
  useEffect(() => {
    // O botão tocado some a cada passo; o foco vai para o título novo.
    titulo.current?.focus();
    if (passo === 'parado' || passo === 'salvando') return;
    const relogio = setTimeout(async () => {
      if (passo === 'pronto') return acao.current.fechar();
      setPasso('salvando');
      const deuCerto = await acao.current.gravar();
      setFalhou(!deuCerto);
      setPasso(deuCerto ? 'pronto' : 'parado');
    }, passo === 'pronto' ? PRONTO_MS : ESPERA_MS);
    return () => clearTimeout(relogio);
  }, [passo]);
  return {
    passo, falhou, titulo,
    comecar: () => { setFalhou(false); setPasso('esperando'); },
    cancelar: () => setPasso('parado'),
  };
}

/** O círculo que enche até a gravação, gira enquanto ela demora e fica verde no fim. */
export function Circulo({ passo, children }: { passo: Passo; children: ReactNode }) {
  return (
    <div className={`andamento-circulo ${passo}`} style={{ '--espera': `${ESPERA_MS}ms` } as CSSProperties}>
      {children}
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle className="trilho" cx="60" cy="60" r="56" />
        <circle className="feito" cx="60" cy="60" r="56" pathLength="1" />
      </svg>
      {passo === 'pronto' && <i className="completo" aria-hidden="true">✓</i>}
    </div>
  );
}

interface Pedido {
  /** Título de cada passo. */
  esperando: string; salvando: string; pronto: string;
  detalhe: string;
  gravar: () => Promise<boolean>;
}
const Pedir = createContext<(pedido: Pedido) => void>(() => {});

/** Abre o popup que salva um treino. */
export const usePopupDeSalvar = () => useContext(Pedir);

/** Fica por fora das telas: no primeiro acesso, salvar o treino troca a tela inteira e o popup precisa continuar. */
export function ComPopupDeSalvar({ children }: { children: ReactNode }) {
  const [pedido, setPedido] = useState<Pedido | null>(null);
  return <Pedir value={setPedido}>{children}{pedido && <Popup pedido={pedido} fechar={() => setPedido(null)} />}</Pedir>;
}

function Popup({ pedido, fechar }: { pedido: Pedido; fechar: () => void }) {
  const janela = useRef<HTMLDialogElement>(null);
  const { passo, titulo, comecar } = useAndamento('esperando', pedido.gravar, () => janela.current?.close());
  useEffect(() => { janela.current?.showModal(); }, []);
  return (
    <dialog ref={janela} className="popup" aria-labelledby="salvar-titulo" onClose={fechar}>
      <div className="andamento-popup">
        {passo !== 'parado' && <Circulo passo={passo}><Pulador estado={passo === 'pronto' ? '' : 'pulando'} /></Circulo>}
        <h2 id="salvar-titulo" ref={titulo} tabIndex={-1}>{passo === 'parado' ? 'Não deu para salvar' : pedido[passo]}</h2>
        <p>{passo === 'parado' ? 'Confira o espaço livre do aparelho e tente de novo.' : pedido.detalhe}</p>
        {passo === 'parado' && <button type="button" className="botao" onClick={comecar}>Tentar de novo</button>}
        {(passo === 'esperando' || passo === 'parado') && <button type="button" className="secundario" onClick={() => janela.current?.close()}>Cancelar</button>}
      </div>
    </dialog>
  );
}
