import { useState } from 'react';
import { aparelho, instalar, useInstalacao } from '../instalar';

const PASSOS = {
  android: ['Abra este site no Chrome.', 'Toque nos três pontos, no alto da tela.', 'Toque em "Instalar app" ou em "Adicionar à tela inicial" e confirme.'],
  iphone: ['Abra este site no Safari.', 'Toque em Compartilhar, o quadrado com a seta para cima.', 'Role a lista, toque em "Adicionar à Tela de Início" e confirme.'],
  computador: ['Abra este site no Chrome ou no Edge.', 'Clique no ícone de instalar, no fim da barra de endereço, ou procure "Instalar" no menu do navegador.', 'Confirme.'],
};

/** Conta > Instalar o aplicativo: o botão, quando o navegador deixa, e o caminho pelo menu. */
export function Instalar() {
  const situacao = useInstalacao();
  const [ocupado, setOcupado] = useState(false);
  const onde = aparelho();
  if (situacao === 'instalado') {
    return <section className="bloco" role="status"><h2>Fluminis instalado</h2><p>Abra pelo ícone, junto dos seus outros aplicativos.</p></section>;
  }
  return (
    <>
      <section className="bloco instalar">
        <h2>Fluminis na tela inicial</h2>
        <p>Abre como aplicativo, em tela cheia, e funciona sem internet.</p>
        {situacao === 'pronto' && (
          <button
            type="button" className="botao" disabled={ocupado}
            onClick={() => { setOcupado(true); void instalar().finally(() => setOcupado(false)); }}
          >
            Instalar agora
          </button>
        )}
        <h3>{situacao === 'pronto' ? 'Se o botão não funcionar' : 'Como instalar'}</h3>
        <ol>{PASSOS[onde].map((passo) => <li key={passo}>{passo}</li>)}</ol>
      </section>
      <section className="bloco instalar">
        <h2>Tem o "Treino 2027" instalado?</h2>
        <p>É o endereço antigo, que não recebe mais versões novas. Remova e fique só com o Fluminis.</p>
        <ol>
          <li>Antes, confira em Conta se a sincronização está em dia.</li>
          <li>{onde === 'computador' ? 'Abra o aplicativo antigo e, no menu dele, escolha desinstalar.' : 'Segure o ícone antigo e escolha desinstalar ou remover.'}</li>
          <li>Se aparecer a opção de apagar também os dados do site, deixe desmarcada: os dois usam o mesmo lugar para guardar seus treinos.</li>
        </ol>
      </section>
    </>
  );
}
