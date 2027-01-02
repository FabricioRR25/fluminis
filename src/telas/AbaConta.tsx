import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { textoDaSincronizacao } from '../conta';
import type { Dados } from '../estado';
import { diaPorExtenso } from '../formato';
import { abertoComoApp } from '../instalar';
import { SecaoConta } from './Conta';
import { Exportar, Importar } from './Copia';
import { EntradaCorda } from './EntradaCorda';
import { Instalar } from './Instalar';
import { CaixaDeMensagens, naoLidas } from './Mensagens';
import { Montador } from './Montador';
import { FormularioPerfil } from './Perfil';
import { Privacidade } from './Privacidade';

interface Parte { id: string; nome: string; resumo: string; novas?: number; Tela: (p: { dados: Dados }) => ReactNode }

/** As opções da aba. Cada uma abre em `#conta/<id>`. */
function partesDe(dados: Dados): Parte[] {
  const { conta, ultimaCopia } = dados;
  const novas = naoLidas(conta);
  return [
    { id: 'treino', nome: 'Meu treino', resumo: 'Refazer ou cadastrar o da academia', Tela: MeuTreino },
    ...(conta.dono ? [{ id: 'mensagens', nome: 'Mensagens', resumo: novas ? (novas === 1 ? '1 nova' : `${novas} novas`) : 'O que as pessoas mandaram', novas, Tela: Mensagens }] : []),
    { id: 'perfil', nome: 'Perfil e metas', resumo: 'Altura, peso inicial, data de início e metas', Tela: Perfil },
    ...(conta.configurada ? [{ id: 'acesso', nome: 'Login e sincronização', resumo: conta.email ? textoDaSincronizacao(conta) : 'Entrar na conta', Tela: Acesso }] : []),
    { id: 'copia', nome: 'Cópia de segurança', resumo: ultimaCopia ? `Última: ${diaPorExtenso(ultimaCopia)}` : 'Você ainda não exportou', Tela: Copia },
    ...(conta.configurada ? [{ id: 'privacidade', nome: 'Privacidade', resumo: 'O que é guardado e como apagar a conta', Tela: Privacidade }] : []),
    ...(abertoComoApp() ? [] : [{ id: 'instalar', nome: 'Instalar o aplicativo', resumo: 'Fluminis na tela inicial, como um aplicativo', Tela: Instalar }]),
  ];
}

export function AbaConta({ dados, parte }: { dados: Dados; parte: string }) {
  const titulo = useRef<HTMLHeadingElement>(null);
  const partes = partesDe(dados);
  const aberta = partes.find((p) => p.id === parte);
  const anterior = useRef(aberta?.id);
  useEffect(() => {
    // A opção tocada some; o foco vai para o título da tela que abriu.
    if (anterior.current !== aberta?.id) titulo.current?.focus({ preventScroll: true });
    anterior.current = aberta?.id;
  }, [aberta?.id]);

  if (aberta) {
    return (
      <>
        <header className="topo">
          <a className="ao-menu" href="#conta">‹ Conta</a>
          <h1 ref={titulo} tabIndex={-1}>{aberta.nome}</h1>
        </header>
        <aberta.Tela dados={dados} />
      </>
    );
  }
  return (
    <>
      <header className="topo">
        <h1 ref={titulo} tabIndex={-1}>Conta</h1>
        <p>{dados.conta.email ? 'Seus dados ficam neste navegador e na sua conta.' : 'Seus dados ficam salvos só neste navegador.'}</p>
      </header>
      <ul className="opcoes-conta">
        {partes.map((p) => (
          <li key={p.id}>
            <a className="opcao" href={`#conta/${p.id}`}>
              <span><b>{p.nome}</b><small>{p.resumo}</small></span>
              {!!p.novas && <i className="contador" aria-hidden="true">{p.novas}</i>}
              <svg className="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}

function MeuTreino({ dados }: { dados: Dados }) {
  const [montando, setMontando] = useState(false);
  const [trocou, setTrocou] = useState('');
  if (montando) return <Montador dados={dados} aoTerminar={(data) => { setTrocou(data); setMontando(false); window.scrollTo(0, 0); }} aoCancelar={() => setMontando(false)} />;
  return (
    <>
      {trocou && <p role="status"><strong>Treino novo salvo.</strong> Ele vale a partir de {diaPorExtenso(trocou)}.</p>}
      <EntradaCorda dados={dados} />
      <p>Mudou de lugar, de objetivo, de peso ou sentiu dor? Responda de novo e o treino é refeito. Se a academia passou uma ficha, dá para cadastrar aqui também. O que você já registrou continua.</p>
      <button type="button" className="secundario" onClick={() => { setTrocou(''); setMontando(true); }}>Refazer meu treino</button>
    </>
  );
}

const Mensagens = ({ dados }: { dados: Dados }) => <CaixaDeMensagens conta={dados.conta} />;

const Acesso = ({ dados }: { dados: Dados }) => <SecaoConta conta={dados.conta} />;

const Perfil = ({ dados }: { dados: Dados }) => (
  <>
    {/* Recomeça o formulário quando uma importação ou a conta troca o perfil. */}
    <FormularioPerfil key={dados.perfilImportado} dados={dados} botao="Salvar perfil" comMetas />
    {dados.progresso.perfil.dataInicio && <p>Mudar a data ajusta as semanas do plano. As marcações continuam nos dias em que foram feitas.</p>}
  </>
);

const Copia = ({ dados }: { dados: Dados }) => (
  <>
    <p>
      {dados.ultimaCopia ? `Última exportação: ${diaPorExtenso(dados.ultimaCopia)}.` : 'Você ainda não exportou seus dados.'}
      {' '}{dados.conta.email
        ? 'O arquivo é uma garantia a mais, caso a conta fique fora do ar.'
        : 'Se os dados do navegador forem apagados, só o arquivo exportado traz tudo de volta.'}
    </p>
    <Exportar dados={dados} />
    <Importar dados={dados} />
  </>
);
