import { useEffect, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { useArraste } from './arraste';
import { Descanso } from './telas/Descanso';
import { Cronometro } from './telas/Cronometro';
import { Hoje } from './telas/Hoje';
import { useDados } from './estado';
import type { Dados } from './estado';
import { Calendario } from './telas/Calendario';
import { Progresso } from './telas/Progresso';
import { AbaConta } from './telas/AbaConta';
import { NOME } from './nome';
import { textoDaSincronizacao } from './conta';
import { naoLidas } from './telas/Mensagens';
import { jaEscolheuPlano, portaDeEntrada } from '../nucleo/regras.mjs';
import { Marca } from './telas/Marca';
import { Buscando, Entrada } from './telas/Entrada';
import { PedirAceite } from './telas/Privacidade';
import { Inicio, PrimeiroPlano } from './telas/Inicio';

const ABAS: { id: string; nome: string; Tela: (p: { dados: Dados; parte: string }) => ReactNode; icone: string }[] = [
  { id: 'hoje', nome: 'Hoje', Tela: Hoje, icone: 'M2 12h3M19 12h3M5 7v10M8 5v14M16 5v14M19 7v10M8 12h8' },
  { id: 'calendario', nome: 'Calendário', Tela: Calendario, icone: 'M4 6h16v14H4zM4 11h16M8 3v5M16 3v5' },
  { id: 'progresso', nome: 'Progresso', Tela: Progresso, icone: 'M4 4v16h16M8 9l4 4 3-2 5 5' },
  { id: 'conta', nome: 'Conta', Tela: AbaConta, icone: 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 20c0-4 4-5.5 8-5.5s8 1.5 8 5.5' },
];

const IDS = ABAS.map((a) => a.id);

/** O endereço é `#aba` ou `#aba/parte`. `#ajustes` é o nome antigo da aba Conta, que pode estar salvo nos favoritos. */
function lerEndereco() {
  const [id, parte = ''] = location.hash.slice(1).split('/');
  return { aba: ABAS.find((a) => a.id === (id === 'ajustes' ? 'conta' : id)) ?? ABAS[0], parte };
}

/** Conta, perfil e plano antes dos treinos. Isto organiza o acesso; quem protege os dados é o banco (supabase/esquema.sql). */
export function App() {
  const { dados, erro } = useDados();

  const pronto = dados !== null || erro !== null;
  useEffect(() => {
    const abertura = document.getElementById('abertura');
    if (!pronto || !abertura) return;
    abertura.classList.add('saindo');
    // A tela já responde ao toque enquanto a abertura some.
    setTimeout(() => abertura.remove(), 350);
  }, [pronto]);

  const aviso = erro && <p className="erro" role="alert">{erro}</p>;
  if (!dados) return aviso && <main className="entrada">{aviso}</main>;

  const { conta, progresso } = dados;
  const porta = portaDeEntrada({
    configurada: conta.configurada,
    entrou: conta.email !== null,
    encerrada: conta.situacao === 'encerrada',
    buscou: conta.buscou,
    buscando: conta.situacao === 'sincronizando',
    trocandoSenha: conta.retorno?.tipo === 'recuperar',
    faltaAceitar: conta.faltaAceitar,
    perfil: progresso.perfil,
    escolheuPlano: jaEscolheuPlano(progresso),
  });
  if (porta === 'treinos') return <Site dados={dados} aviso={aviso} />;
  return (
    <>
      {aviso}
      {porta === 'privacidade' ? <PedirAceite conta={conta} />
        : porta === 'perfil' ? <Inicio dados={dados} />
        : porta === 'montador' ? <PrimeiroPlano dados={dados} />
        : porta === 'buscando' || porta === 'sem-dados' ? <Buscando conta={conta} falhou={porta === 'sem-dados'} />
        : <Entrada conta={conta} trocandoSenha={porta === 'nova-senha'} />}
    </>
  );
}

function Site({ dados, aviso }: { dados: Dados; aviso: ReactNode }) {
  const [{ aba, parte }, setEndereco] = useState(lerEndereco);
  const indice = ABAS.indexOf(aba);
  const novas = naoLidas(dados.conta);
  const { area, pista, vizinha } = useArraste(IDS, indice, (novo) => {
    history.pushState(null, '', `#${IDS[novo]}`);
    setEndereco({ aba: ABAS[novo], parte: '' });
    window.scrollTo(0, 0);
  });

  useEffect(() => {
    // Quem chega do perfil ou do montador vem de uma página rolada.
    window.scrollTo(0, 0);
    const trocar = () => {
      setEndereco(lerEndereco());
      window.scrollTo(0, 0);
    };
    // popstate cobre o botão voltar depois de um arraste, que não muda o endereço por link.
    window.addEventListener('hashchange', trocar);
    window.addEventListener('popstate', trocar);
    return () => {
      window.removeEventListener('hashchange', trocar);
      window.removeEventListener('popstate', trocar);
    };
  }, []);

  useEffect(() => {
    document.title = `${aba.nome} | ${NOME}`;
  }, [aba]);

  return (
    <div className="app">
      <nav className="abas" aria-label="Telas" style={{ '--aba': indice } as CSSProperties}>
        <Marca classe="marca" />
        {ABAS.map((a) => (
          <a key={a.id} href={`#${a.id}`} aria-current={a === aba ? 'page' : undefined}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={a.icone} /></svg>
            {a.nome}
            {a.id === 'conta' && novas > 0 && <small className="novas"><span aria-hidden="true">{novas}</span><span className="so-leitor">, {novas === 1 ? '1 mensagem nova' : `${novas} mensagens novas`}</span></small>}
          </a>
        ))}
      </nav>
      <main ref={area}>
        {aviso}
        <div className="pista" ref={pista}>
          {ABAS.map((a, i) => (a === aba || i === vizinha) && (
            <div
              key={a.id} className={`pagina tela-${a.id}`} inert={a !== aba}
              // Ao lado da atual e na altura em que a tela está rolada, para aparecer pelo começo.
              style={a === aba ? undefined : { position: 'absolute', top: window.scrollY, left: `calc(${Math.sign(i - indice)} * (100% + 24px))` }}
            >
              {/* A aba Conta já mostra o estado na opção de login. */}
              {dados.conta.email && a.id !== 'conta' && <p className="sincronia">{textoDaSincronizacao(dados.conta)}</p>}
              <a.Tela dados={dados} parte={a === aba ? parte : ''} />
            </div>
          ))}
        </div>
      </main>
      <Descanso dados={dados} />
      <Cronometro dados={dados} />
    </div>
  );
}
