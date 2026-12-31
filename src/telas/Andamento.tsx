import { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Pulador } from './Pulador';

/** Tempo do círculo. A gravação começa junto com ele, no toque: aqui é só o bastante para dar para ver. */
const ESPERA_MS = 500;
const PRONTO_MS = 700;

/** `salvando`: o círculo fechou e a gravação ainda não terminou. */
export type Passo = 'parado' | 'esperando' | 'salvando' | 'pronto';

/** Grava, mostra que deu certo e fecha. Se a gravação falhar, volta a `parado` com `falhou`. */
export function useAndamento(inicial: Passo, gravar: () => Promise<boolean>, fechar: () => void) {
  const [passo, setPasso] = useState(inicial);
  const [falhou, setFalhou] = useState(false);
  const titulo = useRef<HTMLHeadingElement>(null);
  const acao = useRef({ gravar, fechar });
  acao.current = { gravar, fechar };
  const gravacao = useRef<Promise<boolean> | null>(null);
  useEffect(() => {
    // O botão tocado some a cada passo; o foco vai para o título novo.
    titulo.current?.focus();
    if (passo === 'parado') return;
    let valendo = true;
    if (passo === 'salvando') {
      void gravacao.current!.then((deuCerto) => {
        gravacao.current = null;
        if (!valendo) return;
        setFalhou(!deuCerto);
        setPasso(deuCerto ? 'pronto' : 'parado');
      });
    }
    // Uma gravação por vez, mesmo que o React repita o efeito.
    if (passo === 'esperando') gravacao.current ??= acao.current.gravar();
    const relogio = passo === 'salvando' ? undefined
      : setTimeout(() => (passo === 'pronto' ? acao.current.fechar() : setPasso('salvando')), passo === 'pronto' ? PRONTO_MS : ESPERA_MS);
    return () => { valendo = false; clearTimeout(relogio); };
  }, [passo]);
  return {
    passo, falhou, titulo,
    comecar: () => { setFalhou(false); setPasso('esperando'); },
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
        {passo === 'parado' && <button type="button" className="secundario" onClick={() => janela.current?.close()}>Cancelar</button>}
      </div>
    </dialog>
  );
}
