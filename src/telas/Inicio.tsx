import type { Dados } from '../estado';
import { FormularioConta } from './Conta';
import { Importar } from './Copia';
import { FormularioPerfil } from './Perfil';

export function Inicio({ dados }: { dados: Dados }) {
  return (
    <>
      <header className="topo">
        <h1>Vamos começar</h1>
        <p>A data de início define a semana do plano e o que aparece em cada dia.</p>
      </header>
      {/* Antes do formulário: quem já tem conta não deve preencher o perfil de novo. */}
      {dados.conta.configurada && !dados.conta.email && (
        <details>
          <summary>Já uso em outro aparelho</summary>
          <FormularioConta conta={dados.conta} />
        </details>
      )}
      <FormularioPerfil key={dados.progresso.perfil.atualizadoEm} dados={dados} botao="Começar" />
      <h2>Já tem uma cópia dos seus dados?</h2>
      <Importar dados={dados} />
    </>
  );
}
