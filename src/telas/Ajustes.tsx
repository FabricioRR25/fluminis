import type { Dados } from '../estado';
import { diaPorExtenso } from '../formato';
import { Exportar, Importar } from './Copia';
import { FormularioPerfil } from './Perfil';

export function Ajustes({ dados }: { dados: Dados }) {
  const { ultimaCopia, progresso } = dados;
  return (
    <>
      <header className="topo">
        <h1>Ajustes</h1>
        <p>Seus dados ficam salvos só neste navegador, por enquanto.</p>
      </header>

      <h2>Perfil</h2>
      {/* Recomeça o formulário quando uma importação troca o perfil. */}
      <FormularioPerfil key={dados.perfilImportado} dados={dados} botao="Salvar perfil" comMetas />
      {progresso.perfil.dataInicio && <p>Mudar a data ajusta as semanas do plano. As marcações continuam nos dias em que foram feitas.</p>}

      <h2>Cópia de segurança</h2>
      <p>
        {ultimaCopia ? `Última exportação: ${diaPorExtenso(ultimaCopia)}.` : 'Você ainda não exportou seus dados.'}
        {' '}Se os dados do navegador forem apagados, só o arquivo exportado traz tudo de volta.
      </p>
      <Exportar dados={dados} />
      <Importar dados={dados} />
    </>
  );
}
