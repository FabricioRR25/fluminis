import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { SENHA_MIN } from '../../nucleo/regras.mjs';
import type { Conta } from '../conta';
import { NOME } from '../nome';
import { FormularioConta } from './Conta';
import { Marca } from './Marca';
import { Aceite, AvisoDePrivacidade, FALTA_ACEITAR } from './Privacidade';

/** Moldura das telas de antes dos treinos, sem o menu. */
export function Moldura({ titulo, children }: { titulo: string; children: ReactNode }) {
  const topo = useRef<HTMLHeadingElement>(null);
  const primeira = useRef(titulo);
  useEffect(() => {
    document.title = `${titulo} | ${NOME}`;
    window.scrollTo(0, 0);
    // Ao trocar de tela, o botão tocado some; o foco vai para o título, para o leitor de tela acompanhar.
    if (titulo !== primeira.current) topo.current?.focus();
    primeira.current = titulo;
  }, [titulo]);
  return (
    <main className="entrada">
      <Marca classe="entrada-marca" />
      <h1 ref={topo} tabIndex={-1}>{titulo}</h1>
      {children}
    </main>
  );
}

type Tela = 'entrar' | 'criar' | 'recuperar' | 'privacidade';

export function Entrada({ conta, trocandoSenha }: { conta: Conta; trocandoSenha: boolean }) {
  const { retorno } = conta;
  const [tela, setTela] = useState<Tela>('entrar');
  const [email, setEmail] = useState(conta.email ?? '');
  const [senhaTrocada, setSenhaTrocada] = useState(false);

  const ir = (nova: Tela) => {
    conta.esquecerRetorno();
    setSenhaTrocada(false);
    setTela(nova);
  };

  if (trocandoSenha) {
    return (
      <Moldura titulo="Nova senha">
        <FormularioSenha
          botao="Trocar senha" enviar={conta.trocarSenha}
          aoTerminar={() => { conta.esquecerRetorno(); setTela('entrar'); setSenhaTrocada(true); }}
        />
        <button type="button" className="texto" onClick={() => ir('recuperar')}>Pedir outro link</button>
      </Moldura>
    );
  }

  if (tela === 'criar') {
    return (
      <Moldura titulo="Criar conta">
        <PedirEmail
          botao="Criar conta" email={email} aoDigitar={setEmail} comSenha enviar={conta.criarConta}
          enviado="Abra o link que enviamos para confirmar a conta e depois entre com a sua senha. Se este e-mail já tinha conta, é só entrar."
        />
        <button type="button" className="texto" onClick={() => ir('entrar')}>Já tenho conta</button>
      </Moldura>
    );
  }

  if (tela === 'privacidade') {
    return (
      <Moldura titulo="Privacidade">
        <AvisoDePrivacidade />
        <button type="button" className="texto" onClick={() => ir('entrar')}>Voltar para entrar</button>
      </Moldura>
    );
  }

  if (tela === 'recuperar') {
    return (
      <Moldura titulo="Esqueci a senha">
        <PedirEmail
          botao="Enviar link" email={email} aoDigitar={setEmail} enviar={conta.recuperar}
          enviado="Se este e-mail tiver conta, você vai receber um link para criar uma nova senha."
        />
        <button type="button" className="texto" onClick={() => ir('entrar')}>Voltar para entrar</button>
      </Moldura>
    );
  }

  return (
    <Moldura titulo="Entrar">
      {retorno?.tipo === 'confirmado' && <p className="aviso" role="status">E-mail confirmado. Agora entre com a sua senha.</p>}
      {retorno?.tipo === 'apagada' && <p className="aviso" role="status">Conta apagada, com tudo o que ela guardava.</p>}
      {retorno?.tipo === 'vencido' && <p className="aviso" role="status">Este link venceu ou já foi usado. Tente entrar; se não der, peça outro.</p>}
      {senhaTrocada && <p className="aviso" role="status">Senha trocada. Entre com a nova.</p>}
      {conta.situacao === 'encerrada' && conta.email && <p className="aviso">Seu acesso terminou. Entre de novo; o que você registrou continua neste aparelho.</p>}
      <FormularioConta conta={conta} inicial={email} aoDigitar={setEmail} />
      <button type="button" className="texto" onClick={() => ir('recuperar')}>Esqueci a senha</button>
      <div className="entrada-outra">
        <p>Primeira vez aqui?</p>
        <button type="button" className="secundario" onClick={() => ir('criar')}>Criar conta</button>
      </div>
      <button type="button" className="texto" onClick={() => ir('privacidade')}>Privacidade</button>
    </Moldura>
  );
}

const senhaCurta = (senha: string) => (senha.length < SENHA_MIN ? `Use pelo menos ${SENHA_MIN} caracteres na senha.` : '');

/** Formulário que termina com um e-mail a caminho. */
function PedirEmail({ botao, email, aoDigitar, comSenha = false, enviar, enviado }: {
  botao: string; email: string; aoDigitar: (email: string) => void; comSenha?: boolean;
  enviar: (email: string, senha: string) => Promise<string>; enviado: string;
}) {
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [para, setPara] = useState('');
  const [aceitou, setAceitou] = useState(false);

  async function mandar() {
    const endereco = email.trim();
    const problema = /^\S+@\S+\.\S+$/.test(endereco) ? (comSenha ? senhaCurta(senha) || (aceitou ? '' : FALTA_ACEITAR) : '') : 'Digite um e-mail válido.';
    setErro(problema);
    if (problema) return;
    setOcupado(true);
    const resposta = await enviar(endereco, senha);
    setOcupado(false);
    setErro(resposta);
    if (!resposta) setPara(endereco);
  }

  if (para) {
    return (
      <div className="bloco" role="status">
        <h2>Confira seu e-mail</h2>
        <p><strong>{para}</strong></p>
        <p>{enviado}</p>
        <p>Não chegou em alguns minutos? Procure no spam.</p>
      </div>
    );
  }
  return (
    <form className="formulario" noValidate onSubmit={(e) => { e.preventDefault(); void mandar(); }}>
      <div className="campo largo">
        <label htmlFor="email">E-mail</label>
        <input id="email" type="email" autoComplete="username" value={email} onChange={(e) => aoDigitar(e.target.value)} />
      </div>
      {comSenha && <CampoSenha nome="Senha" valor={senha} aoDigitar={setSenha} />}
      {comSenha && <Aceite marcado={aceitou} marcar={(sim) => { setAceitou(sim); setErro(''); }} />}
      {erro && <p className="erro-campo" role="alert">{erro}</p>}
      <button type="submit" className="botao" disabled={ocupado}>{ocupado ? 'Enviando…' : botao}</button>
    </form>
  );
}

function FormularioSenha({ botao, enviar, aoTerminar }: { botao: string; enviar: (senha: string) => Promise<string>; aoTerminar: () => void }) {
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);

  async function mandar() {
    const problema = senhaCurta(senha);
    setErro(problema);
    if (problema) return;
    setOcupado(true);
    const resposta = await enviar(senha);
    setOcupado(false);
    if (resposta) setErro(resposta);
    else aoTerminar();
  }

  return (
    <form className="formulario" noValidate onSubmit={(e) => { e.preventDefault(); void mandar(); }}>
      <CampoSenha nome="Nova senha" valor={senha} aoDigitar={setSenha} />
      {erro && <p className="erro-campo" role="alert">{erro}</p>}
      <button type="submit" className="botao" disabled={ocupado}>{ocupado ? 'Salvando…' : botao}</button>
    </form>
  );
}

/** Senha nova: dá para conferir o que foi digitado, em vez de digitar duas vezes. */
function CampoSenha({ nome, valor, aoDigitar }: { nome: string; valor: string; aoDigitar: (senha: string) => void }) {
  const [visivel, setVisivel] = useState(false);
  return (
    <div className="campo largo">
      <label htmlFor="senha">{nome}</label>
      <input
        id="senha" type={visivel ? 'text' : 'password'} autoComplete="new-password" autoCapitalize="none" spellCheck={false}
        aria-describedby="senha-ajuda" value={valor} onChange={(e) => aoDigitar(e.target.value)}
      />
      <p id="senha-ajuda">Pelo menos {SENHA_MIN} caracteres.</p>
      <button type="button" className="texto" aria-pressed={visivel} onClick={() => setVisivel(!visivel)}>Mostrar senha</button>
    </div>
  );
}

/** Entre o login e o perfil: os dados da conta ainda não chegaram. */
export function Buscando({ conta, falhou }: { conta: Conta; falhou: boolean }) {
  if (!falhou) return <Moldura titulo="Buscando seus dados…"><p role="status">Isso leva poucos segundos.</p></Moldura>;
  return (
    <Moldura titulo="Seus dados não chegaram">
      <p role="alert">
        {conta.situacao === 'sem-conexao' && 'Você está sem conexão. Confira a internet e tente de novo.'}
        {conta.situacao === 'nao-reconhecido' && 'Há um registro que esta versão do site não reconhece. Recarregue a página para usar a versão mais nova.'}
        {conta.situacao === 'falha' && 'A conta não respondeu como esperado. Tente de novo daqui a pouco.'}
      </p>
      <button type="button" className="botao" onClick={conta.buscarDeNovo}>Tentar de novo</button>
      <button type="button" className="texto" onClick={() => void conta.sair(false)}>Sair da conta</button>
    </Moldura>
  );
}
