import { useRef, useState } from 'react';
import dados from '../../dados/exercicios.json';

interface Guia {
  musculos: string;
  passos: string[];
  erros: string[];
  imagens: string[];
  creditoImagem: string;
  /** Sem um vídeo escolhido, fica só a busca. */
  video?: { titulo: string; url: string };
  buscaDeVideo: string;
}
const guias = dados.exercicios as Record<string, Guia>;
const LICENCA = 'CC BY-SA 4.0';
const endereco = (imagem: string) => import.meta.env.BASE_URL + imagem;

export const musculosDe = (id: string) => guias[id].musculos;

/** O primeiro desenho do exercício. */
export const imagemDe = (id: string) => endereco(guias[id].imagens[0]);

/** Miniatura do exercício; ao tocar, o guia abre por cima da tela. */
export function BotaoComoFazer({ id, nome }: { id: string; nome: string }) {
  const janela = useRef<HTMLDialogElement>(null);
  const [aberta, setAberta] = useState(false);
  return (
    <>
      <button
        type="button" className="miniatura" aria-label={`Como fazer: ${nome}`}
        onClick={() => { setAberta(true); janela.current?.showModal(); }}
      >
        <img src={imagemDe(id)} alt="" loading="lazy" decoding="async" />
        <span>Como fazer</span>
      </button>
      <dialog
        ref={janela} aria-label={`Como fazer: ${nome}`} onClose={() => setAberta(false)}
        onClick={(e) => { if (e.target === janela.current) janela.current.close(); }}
      >
        {aberta && (
          <div className="janela">
            <p className="fechar"><button type="button" className="secundario" onClick={() => janela.current?.close()}>Fechar</button></p>
            <ComoFazer id={id} nome={nome} />
          </div>
        )}
      </dialog>
    </>
  );
}

/** Guia de execução de um exercício do plano, ou da corda. */
export function ComoFazer({ id, nome }: { id: string; nome: string }) {
  const guia = guias[id];
  return (
    <section className="guia">
      <h2>Como fazer: {nome}</h2>
      <p>Trabalha {guia.musculos.toLowerCase()}.</p>
      <div className={guia.imagens.length === 1 ? 'imagens uma' : 'imagens'}>
        {guia.imagens.map((imagem, i) => (
          <img key={imagem} src={endereco(imagem)} alt={guia.imagens.length === 1 ? nome : `${nome}, ${i === 0 ? 'posição inicial' : 'posição final'}`} />
        ))}
      </div>
      <ol className="passos">{guia.passos.map((p) => <li key={p}>{p}</li>)}</ol>
      <h3>Erros comuns</h3>
      <ul className="erros-comuns">{guia.erros.map((e) => <li key={e}>{e}</li>)}</ul>
      <p className="videos">
        {guia.video && <a className="botao" href={guia.video.url} target="_blank" rel="noreferrer">Ver vídeo</a>}
        <a className={guia.video ? 'secundario' : 'botao'} href={guia.buscaDeVideo} target="_blank" rel="noreferrer">{guia.video ? 'Procurar outro vídeo' : 'Procurar vídeo'}</a>
      </p>
      <p className="credito">Imagens: {guia.creditoImagem.replace(LICENCA, '').replace(/, $/, '')}
        {guia.creditoImagem.includes(LICENCA) && <>, <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.pt-br" target="_blank" rel="noreferrer">{LICENCA}</a></>}
        . O vídeo abre no YouTube e precisa de internet.</p>
    </section>
  );
}
