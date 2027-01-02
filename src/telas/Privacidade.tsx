import { useState } from 'react';
import type { Conta } from '../conta';
import type { Dados } from '../estado';
import { NOME } from '../nome';
import { Moldura } from './Entrada';
import { BotaoMensagem } from './Mensagens';

/** Ao mudar o que o site guarda ou com quem divide, mude também `VERSAO_DA_PRIVACIDADE` (nucleo/regras.mjs): todos aceitam de novo. */
export function AvisoDePrivacidade() {
  return (
    <div className="privacidade">
      <h2>O que o {NOME} guarda</h2>
      <ul className="lista">
        <li>O e-mail da conta. A senha fica embaralhada no serviço de contas; ninguém consegue lê-la.</li>
        <li>Altura, peso, cintura, metas e data de início.</li>
        <li>Treinos, cargas, corda, caminhada e as dores que você registrar.</li>
        <li>As mensagens que você mandar para quem cuida do site.</li>
      </ul>
      <p>As respostas de saúde do montador de treino não são guardadas. Não há anúncios nem rastreadores.</p>
      <h2>Para que serve</h2>
      <p>Só para mostrar o seu treino e o seu progresso, nos seus aparelhos. Nada é vendido.</p>
      <h2>Onde fica e quem vê</h2>
      <ul className="lista">
        <li>No seu aparelho e na Supabase, empresa que hospeda o banco de dados. Os servidores podem ficar fora do Brasil.</li>
        <li>Outras pessoas que usam o site não veem nada seu.</li>
        <li>Quem cuida do site lê as mensagens e administra o banco, e por isso tem acesso técnico aos dados.</li>
        <li>Os e-mails de confirmação e de nova senha saem por um serviço de envio, que recebe o seu endereço.</li>
        <li>O GitHub hospeda as páginas e recebe o endereço de internet de quem abre o site. Os vídeos abrem no YouTube, fora daqui.</li>
      </ul>
      <h2>Por quanto tempo e seus direitos</h2>
      <ul className="lista">
        <li>Os dados ficam até você apagar a conta. Cópias de segurança do serviço podem levar alguns dias para sumir.</li>
        <li>Você pode corrigir seus dados e baixar tudo em Conta &gt; Cópia de segurança.</li>
        <li>Pode mudar de ideia quando quiser: apagar a conta, em Conta &gt; Privacidade, retira o seu aceite e apaga os dados.</li>
      </ul>
      <h2>Quem cuida do site</h2>
      <p>É um projeto pessoal, do dono do perfil <a href="https://github.com/FabricioRR25" target="_blank" rel="noreferrer">FabricioRR25 no GitHub</a>. Com a conta aberta, escreva por Conta &gt; Privacidade. O site é para maiores de 18 anos.</p>
    </div>
  );
}

/** O aceite vem separado e desmarcado: a pessoa precisa escolher. */
export function Aceite({ marcado, marcar }: { marcado: boolean; marcar: (sim: boolean) => void }) {
  return (
    <>
      <details className="largo">
        <summary>Ler o aviso de privacidade</summary>
        <AvisoDePrivacidade />
      </details>
      <label className="aceite">
        <input type="checkbox" checked={marcado} onChange={(e) => marcar(e.target.checked)} />
        <span>Tenho 18 anos ou mais e aceito que o {NOME} guarde meus dados de saúde, como peso, medidas, dores e treinos, para mostrar meu treino e meu progresso.</span>
      </label>
    </>
  );
}
export const FALTA_ACEITAR = 'Para continuar, leia o aviso e marque que aceita.';

/** Para quem já tinha conta antes do aviso, ou quando ele muda. */
export function PedirAceite({ conta }: { conta: Conta }) {
  const [marcado, setMarcado] = useState(false);
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [apagando, setApagando] = useState(false);

  async function aceitar() {
    if (!marcado) return setErro(FALTA_ACEITAR);
    setErro('');
    setOcupado(true);
    setErro(await conta.aceitarPrivacidade());
    setOcupado(false);
  }

  if (apagando) {
    return (
      <Moldura titulo="Apagar a conta">
        <ApagarConta conta={conta} cancelar={() => setApagando(false)} />
      </Moldura>
    );
  }
  return (
    <Moldura titulo="Seus dados de saúde">
      <p>O {NOME} agora tem um aviso de privacidade. Ele explica o que é guardado, onde fica e como apagar. Nada do que você registrou mudou.</p>
      <form className="formulario" noValidate onSubmit={(e) => { e.preventDefault(); void aceitar(); }}>
        <Aceite marcado={marcado} marcar={(sim) => { setMarcado(sim); setErro(''); }} />
        {erro && <p className="erro-campo" role="alert">{erro}</p>}
        <button type="submit" className="botao" disabled={ocupado}>{ocupado ? 'Salvando…' : 'Aceitar e continuar'}</button>
      </form>
      <p className="videos">
        <button type="button" className="texto" onClick={() => void conta.sair(false)}>Sair da conta</button>
        <button type="button" className="texto" onClick={() => setApagando(true)}>Não aceito, apagar minha conta</button>
      </p>
    </Moldura>
  );
}

function ApagarConta({ conta, cancelar }: { conta: Conta; cancelar: () => void }) {
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);

  async function apagar() {
    if (!senha) return setErro('Digite a sua senha.');
    setErro('');
    setOcupado(true);
    // Quando dá certo, a página recarrega na entrada.
    setErro(await conta.apagarConta(senha));
    setOcupado(false);
  }

  return (
    <form className="bloco conta formulario" noValidate aria-label="Apagar a conta" onSubmit={(e) => { e.preventDefault(); void apagar(); }}>
      <p>Apaga a conta <strong>{conta.email}</strong> e tudo o que ela guarda, aqui e no banco. <strong>Não dá para desfazer.</strong></p>
      <p>Em outro aparelho onde você entrou, os dados continuam até você sair e apagar lá.</p>
      <input type="email" autoComplete="username" value={conta.email ?? ''} readOnly hidden />
      <div className="campo largo">
        <label htmlFor="senha-apagar">Sua senha, para confirmar</label>
        <input id="senha-apagar" type="password" autoComplete="current-password" value={senha} onChange={(e) => { setSenha(e.target.value); setErro(''); }} />
      </div>
      {erro && <p className="erro-campo" role="alert">{erro}</p>}
      <p className="videos">
        <button type="submit" className="botao" disabled={ocupado}>{ocupado ? 'Apagando…' : 'Apagar para sempre'}</button>
        <button type="button" className="secundario" disabled={ocupado} onClick={cancelar}>Cancelar</button>
      </p>
    </form>
  );
}

export function Privacidade({ dados: { conta } }: { dados: Dados }) {
  const [apagando, setApagando] = useState(false);
  return (
    <section className="conta">
      <AvisoDePrivacidade />
      <p className="videos"><BotaoMensagem conta={conta} assunto="privacidade" rotulo="Perguntar sobre meus dados" /></p>
      {conta.email && conta.situacao !== 'encerrada' && (
        <>
          <h2>Apagar minha conta</h2>
          {apagando ? <ApagarConta conta={conta} cancelar={() => setApagando(false)} /> : (
            <>
              <p>Quer guardar o que registrou? Antes, baixe o arquivo em <a href="#conta/copia">Cópia de segurança</a>.</p>
              <button type="button" className="secundario" onClick={() => setApagando(true)}>Apagar minha conta</button>
            </>
          )}
        </>
      )}
    </section>
  );
}
