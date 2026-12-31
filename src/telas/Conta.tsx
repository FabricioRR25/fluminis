import { useState } from 'react';
import { textoDaSincronizacao } from '../conta';
import type { Conta, OutraConta } from '../conta';

const registros = (n: number) => (n === 1 ? '1 registro' : `${n} registros`);

export function SecaoConta({ conta }: { conta: Conta }) {
  if (!conta.configurada) return null;
  return (
    <section className="conta" aria-labelledby="titulo-conta">
      <h2 id="titulo-conta">Conta</h2>
      {conta.email && conta.situacao !== 'encerrada' ? <Conectada conta={conta} /> : (
        <>
          <p>
            {conta.situacao === 'encerrada'
              ? 'Seu acesso terminou. Entre de novo para voltar a sincronizar; o que você registrou continua neste aparelho.'
              : 'Entre para ver os mesmos dados no computador e no celular.'}
          </p>
          <FormularioConta conta={conta} />
        </>
      )}
    </section>
  );
}

function Conectada({ conta }: { conta: Conta }) {
  const [saindo, setSaindo] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const { pendentes, situacao } = conta;

  const fazer = async (acao: () => Promise<void>) => {
    setOcupado(true);
    await acao();
    setOcupado(false);
  };

  return (
    <>
      <p>Você entrou como <strong>{conta.email}</strong>.</p>
      <p role="status">{ocupado && !saindo ? 'Sincronizando…' : `${textoDaSincronizacao(conta)}.`}</p>
      {situacao === 'falha' && <p className="aviso">A conta não respondeu como esperado. Seus registros estão salvos aqui e o envio será tentado de novo.</p>}
      {situacao === 'nao-reconhecido' && (
        <p className="aviso">Há um registro que esta versão do site não reconhece, então nada foi trocado com a conta. Recarregue a página para usar a versão mais nova.</p>
      )}
      {saindo ? (
        <div className="bloco conta" role="region" aria-label="Sair da conta">
          <h3>Apagar os dados deste aparelho?</h3>
          <p>O que já foi enviado continua na conta. Em um aparelho que não é seu, apague.</p>
          {pendentes > 0 && <p className="aviso">{registros(pendentes)} ainda não {pendentes === 1 ? 'foi enviado' : 'foram enviados'} à conta e {pendentes === 1 ? 'será perdido' : 'serão perdidos'} se você apagar.</p>}
          <p className="videos">
            <button type="button" className="botao" disabled={ocupado} onClick={() => void fazer(() => conta.sair(false))}>Sair e manter</button>
            <button type="button" className="secundario" disabled={ocupado} onClick={() => void fazer(() => conta.sair(true))}>Sair e apagar</button>
            <button type="button" className="secundario" disabled={ocupado} onClick={() => setSaindo(false)}>Cancelar</button>
          </p>
        </div>
      ) : (
        <p className="videos">
          <button type="button" className="secundario" disabled={ocupado} onClick={() => void fazer(conta.sincronizar)}>Sincronizar agora</button>
          <button type="button" className="secundario" disabled={ocupado} onClick={() => setSaindo(true)}>Sair</button>
        </p>
      )}
    </>
  );
}

export function FormularioConta({ conta, inicial = conta.email ?? '', aoDigitar }: { conta: Conta; inicial?: string; aoDigitar?: (email: string) => void }) {
  const [email, setEmail] = useState(inicial);
  const [semConfirmar, setSemConfirmar] = useState(false);
  const [aviso, setAviso] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [outra, setOutra] = useState<OutraConta | null>(null);

  async function entrar() {
    if (!email.trim() || !senha) {
      setErro('Digite o e-mail e a senha.');
      return;
    }
    setErro('');
    setAviso('');
    setOcupado(true);
    const resposta = await conta.entrar(email.trim(), senha);
    setOcupado(false);
    setSemConfirmar(resposta.semConfirmar ?? false);
    if (resposta.erro) setErro(resposta.erro);
    else setSenha('');
    setOutra(resposta.outra ?? null);
  }

  async function reenviar() {
    setOcupado(true);
    const problema = await conta.reenviar(email.trim());
    setOcupado(false);
    setErro(problema);
    if (problema) return;
    setSemConfirmar(false);
    setAviso('Enviamos outro link. Procure também no spam.');
  }

  if (outra) {
    const escolher = async (acao: () => Promise<void>) => {
      setOcupado(true);
      await acao();
      setOcupado(false);
      setOutra(null);
    };
    return (
      <div className="bloco conta" role="region" aria-label="Dados de outra conta">
        <h3>Este aparelho tem dados de outra conta</h3>
        <p>Eles são de <strong>{outra.email}</strong>. O que fazer com eles?</p>
        {outra.pendentes > 0 && <p className="aviso">{registros(outra.pendentes)} {outra.pendentes === 1 ? 'existe' : 'existem'} só neste aparelho e {outra.pendentes === 1 ? 'será perdido' : 'serão perdidos'} se você apagar.</p>}
        <p className="videos">
          <button type="button" className="botao" disabled={ocupado} onClick={() => { outra.cancelar(); setOutra(null); }}>Cancelar</button>
          <button type="button" className="secundario" disabled={ocupado} onClick={() => void escolher(outra.unir)}>Juntar à minha conta</button>
          <button type="button" className="secundario" disabled={ocupado} onClick={() => void escolher(outra.substituir)}>Apagar daqui e entrar</button>
        </p>
      </div>
    );
  }

  return (
    <form className="formulario" noValidate onSubmit={(e) => { e.preventDefault(); void entrar(); }}>
      <div className="campo largo">
        <label htmlFor="email">E-mail</label>
        <input id="email" type="email" autoComplete="username" value={email} onChange={(e) => { setEmail(e.target.value); setSemConfirmar(false); aoDigitar?.(e.target.value); }} />
      </div>
      <div className="campo largo">
        <label htmlFor="senha">Senha</label>
        <input id="senha" type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} />
      </div>
      {erro && <p className="erro-campo" role="alert">{erro}</p>}
      {semConfirmar && <button type="button" className="secundario" disabled={ocupado} onClick={() => void reenviar()}>Enviar outro link</button>}
      <p role="status">{aviso}</p>
      <button type="submit" className="botao" disabled={ocupado}>{ocupado ? 'Entrando…' : 'Entrar'}</button>
    </form>
  );
}
