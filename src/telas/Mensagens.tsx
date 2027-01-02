import { useEffect, useRef, useState } from 'react';
import type { Mensagem } from '../../nucleo/nuvem.mjs';
import type { Conta } from '../conta';
import { diaCurtoComMes, hojeLocal } from '../formato';
import { NOME } from '../nome';

const TEXTOS = {
  exercicio: { titulo: 'Qual exercício está faltando?', rotulo: 'Nome do exercício e em qual treino ele está', dica: 'Se ele tiver outro nome ou um link de vídeo, escreva também. Enquanto isso, você pode continuar com os outros.' },
  treino: { titulo: 'Pedir ajuda com o treino', rotulo: 'Sua mensagem', dica: 'Conte o que você precisa: por exemplo, que ainda não tem um treino ou que quer enviar o da sua academia.' },
  privacidade: { titulo: 'Perguntar sobre meus dados', rotulo: 'Sua mensagem', dica: 'Pergunte o que é guardado ou peça uma correção. Para apagar tudo, use "Apagar minha conta", nesta mesma tela.' },
};
const ASSUNTOS: Record<Mensagem['assunto'], string> = { exercicio: 'Falta um exercício', treino: 'Pedido de treino', privacidade: 'Sobre dados pessoais' };
const MAX = 1000;

/** Botão que abre um popup para escrever a quem cuida do site. Some para quem não entrou em uma conta. */
export function BotaoMensagem({ conta, assunto, rotulo, inicial = '' }: { conta: Conta; assunto: Mensagem['assunto']; rotulo: string; inicial?: string }) {
  const [aberto, setAberto] = useState(false);
  if (!conta.email) return null;
  return (
    <>
      <button type="button" className="secundario" aria-haspopup="dialog" onClick={() => setAberto(true)}>{rotulo}</button>
      {aberto && <Popup conta={conta} assunto={assunto} inicial={inicial} fechar={() => setAberto(false)} />}
    </>
  );
}

function Popup({ conta, assunto, inicial, fechar }: { conta: Conta; assunto: Mensagem['assunto']; inicial: string; fechar: () => void }) {
  const janela = useRef<HTMLDialogElement>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const [texto, setTexto] = useState(inicial);
  const [passo, setPasso] = useState<'escrevendo' | 'enviando' | 'enviada'>('escrevendo');
  const [erro, setErro] = useState('');
  const t = TEXTOS[assunto];
  useEffect(() => { janela.current?.showModal(); }, []);
  useEffect(() => { if (passo !== 'enviando') titulo.current?.focus(); }, [passo]);

  async function enviar() {
    if (!texto.trim()) return setErro('Escreva a mensagem.');
    setErro('');
    setPasso('enviando');
    const problema = await conta.enviarMensagem({ assunto, texto: texto.trim() });
    setErro(problema);
    setPasso(problema ? 'escrevendo' : 'enviada');
  }

  return (
    // Tocar fora não fecha: quem só quer esconder o teclado perderia o que escreveu.
    <dialog ref={janela} className="popup" aria-labelledby="mensagem-titulo" onClose={fechar}>
      {passo === 'enviada' ? (
        <div className="serie">
          <h2 id="mensagem-titulo" ref={titulo} tabIndex={-1}>Mensagem enviada</h2>
          <p>Quem cuida do site vai ler e responder por e-mail.</p>
          <div className="serie-acoes"><button type="button" className="botao" onClick={() => janela.current?.close()}>Fechar</button></div>
        </div>
      ) : (
        <form className="serie" noValidate onSubmit={(e) => { e.preventDefault(); if (passo === 'escrevendo') void enviar(); }}>
          <h2 id="mensagem-titulo" ref={titulo} tabIndex={-1}>{t.titulo}</h2>
          <p>{t.dica}</p>
          <div className="campo">
            <label htmlFor="mensagem">{t.rotulo}</label>
            <textarea id="mensagem" rows={4} maxLength={MAX} value={texto} onChange={(e) => { setTexto(e.target.value); setErro(''); }} />
          </div>
          <p className="ultima">Quem cuida do site recebe a mensagem e o seu e-mail, para poder responder. Não escreva dados de saúde.</p>
          {erro && <p className="erro-campo" role="alert">{erro}</p>}
          <div className="serie-acoes">
            <button type="submit" className="botao" disabled={passo === 'enviando'}>{passo === 'enviando' ? 'Enviando…' : 'Enviar mensagem'}</button>
            <button type="button" className="texto" onClick={() => janela.current?.close()}>Cancelar</button>
          </div>
        </form>
      )}
    </dialog>
  );
}

export const naoLidas = ({ caixa }: Conta) => (caixa.mensagens ?? []).filter((m) => !m.lida_em).length;

/** O que as pessoas mandaram. Só a conta dona vê. */
export function CaixaDeMensagens({ conta }: { conta: Conta }) {
  const { mensagens, erro, atualizar } = conta.caixa;
  if (!conta.dono) return null;
  return (
    <section className="conta">
      {erro && <p className="erro-campo" role="alert">{erro}</p>}
      {!mensagens ? !erro && <p>Buscando…</p> : !mensagens.length ? <p>Nenhuma mensagem por enquanto.</p> : (
        <ul className="mensagens">{mensagens.map((m) => <Item key={m.id} mensagem={m} conta={conta} />)}</ul>
      )}
      <button type="button" className="texto" onClick={() => void atualizar()}>Buscar de novo</button>
    </section>
  );
}

function Item({ mensagem: m, conta }: { mensagem: Mensagem; conta: Conta }) {
  const [apagando, setApagando] = useState(false);
  return (
    <li className={`bloco conta ${m.lida_em ? '' : 'nova'}`}>
      <h2>{ASSUNTOS[m.assunto]}{!m.lida_em && ' (nova)'}</h2>
      <p className="escrita">{m.texto}</p>
      <p className="ultima">{m.email ?? 'Sem e-mail'}, {diaCurtoComMes(hojeLocal(new Date(m.criada_em)))}</p>
      <p className="videos">
        {m.email && <a className="secundario" href={`mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent(NOME)}`}>Responder</a>}
        {!m.lida_em && <button type="button" className="secundario" onClick={() => void conta.caixa.marcarLida(m.id)}>Marcar como lida</button>}
        {apagando
          ? <button type="button" className="secundario" onClick={() => void conta.caixa.apagar(m.id)}>Apagar de vez</button>
          : <button type="button" className="texto" onClick={() => setApagando(true)}>Apagar</button>}
      </p>
    </li>
  );
}
