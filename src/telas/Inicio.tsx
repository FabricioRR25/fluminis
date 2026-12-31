import type { Dados } from '../estado';
import { SecaoConta } from './Conta';
import { Importar } from './Copia';
import { Moldura } from './Entrada';
import { Montador } from './Montador';
import { FormularioPerfil } from './Perfil';

/** Perfil do primeiro acesso. Os treinos só abrem depois dele. */
export function Inicio({ dados }: { dados: Dados }) {
  return (
    <Moldura titulo="Seu perfil">
      <p>A data de início define a semana do plano e o que aparece em cada dia.</p>
      <FormularioPerfil key={dados.progresso.perfil.atualizadoEm} dados={dados} botao="Continuar" />
      <details>
        <summary>Já tenho uma cópia dos meus dados</summary>
        <Importar dados={dados} />
      </details>
      {dados.conta.email && (
        <details>
          <summary>Minha conta</summary>
          <SecaoConta conta={dados.conta} />
        </details>
      )}
    </Moldura>
  );
}

/** O plano do primeiro acesso, logo depois do perfil. */
export function PrimeiroPlano({ dados }: { dados: Dados }) {
  return (
    <Moldura titulo="Vamos montar seu treino">
      <Montador dados={dados} />
      {dados.conta.email && (
        <details>
          <summary>Minha conta</summary>
          <SecaoConta conta={dados.conta} />
        </details>
      )}
    </Moldura>
  );
}
