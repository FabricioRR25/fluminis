import { useState } from 'react';
import type { Dados } from '../estado';
import { diaPorExtenso } from '../formato';
import { SecaoConta } from './Conta';
import { Exportar, Importar } from './Copia';
import { EntradaCorda } from './EntradaCorda';
import { Montador } from './Montador';
import { CaixaDeMensagens } from './Mensagens';
import { FormularioPerfil } from './Perfil';

export function Ajustes({ dados }: { dados: Dados }) {
  const { ultimaCopia, progresso, conta } = dados;
  const [montando, setMontando] = useState(false);
  const [trocou, setTrocou] = useState('');
  if (montando) {
    return (
      <>
        <header className="topo"><h1>Refazer meu treino</h1></header>
        <Montador dados={dados} aoTerminar={(data) => { setTrocou(data); setMontando(false); window.scrollTo(0, 0); }} aoCancelar={() => setMontando(false)} />
      </>
    );
  }
  return (
    <>
      <header className="topo">
        <h1>Ajustes</h1>
        <p>{conta.email ? 'Seus dados ficam neste navegador e na sua conta.' : 'Seus dados ficam salvos só neste navegador.'}</p>
      </header>

      <CaixaDeMensagens conta={conta} />

      <h2>Meu treino</h2>
      {trocou && <p role="status"><strong>Treino novo salvo.</strong> Ele vale a partir de {diaPorExtenso(trocou)}.</p>}
      <EntradaCorda dados={dados} />
      <p>Mudou de lugar, de objetivo, de peso ou sentiu dor? Responda de novo e o treino é refeito. Se a academia passou uma ficha, dá para cadastrar aqui também. O que você já registrou continua.</p>
      <button type="button" className="secundario" onClick={() => { setTrocou(''); setMontando(true); }}>Refazer meu treino</button>

      <h2>Perfil</h2>
      {/* Recomeça o formulário quando uma importação ou a conta troca o perfil. */}
      <FormularioPerfil key={dados.perfilImportado} dados={dados} botao="Salvar perfil" comMetas />
      {progresso.perfil.dataInicio && <p>Mudar a data ajusta as semanas do plano. As marcações continuam nos dias em que foram feitas.</p>}

      <SecaoConta conta={conta} />

      <h2>Cópia de segurança</h2>
      <p>
        {ultimaCopia ? `Última exportação: ${diaPorExtenso(ultimaCopia)}.` : 'Você ainda não exportou seus dados.'}
        {' '}{conta.email
          ? 'O arquivo é uma garantia a mais, caso a conta fique fora do ar.'
          : 'Se os dados do navegador forem apagados, só o arquivo exportado traz tudo de volta.'}
      </p>
      <Exportar dados={dados} />
      <Importar dados={dados} />
    </>
  );
}
