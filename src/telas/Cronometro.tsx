import { useEffect, useRef, useState } from 'react';
import { atividadeDoDia, momentoDaCorda, podeMarcar, PREPARO_S, sinaisDaCorda } from '../../nucleo/regras.mjs';
import { planoDe } from '../plano';
import type { Atividade } from '../plano';
import type { Dados, SessaoCorda } from '../estado';
import { diaPorExtenso, minutosESegundos } from '../formato';
import { agendarSinais, calar, prepararSom, somLigado, vibrar } from '../sinal';
import type { Sinal } from '../sinal';
import { AnelDeCorda, Pulador } from './Pulador';

const TITULOS = { preparar: 'Prepare-se', pular: 'Pule', descansar: 'Descanse', fim: 'Sessão completa' };
type Etapa = keyof typeof TITULOS;
const PARADO = { preparar: 'Antes de começar', pular: 'No meio do pulo', descansar: 'No meio do descanso', fim: '' };

/** Cronômetro de corda, por cima de qualquer aba. */
export function Cronometro({ dados }: { dados: Dados }) {
  return dados.corda && <Sessao key={dados.corda.id} dados={dados} sessao={dados.corda} />;
}

function Sessao({ dados, sessao }: { dados: Dados; sessao: SessaoCorda }) {
  const { definirCorda } = dados;
  const janela = useRef<HTMLDialogElement>(null);
  const [agora, setAgora] = useState(() => Date.now());
  const { inicio, pausadoEm, encerrada } = sessao;
  const pausada = pausadoEm !== null;
  const momento = momentoDaCorda(sessao, ((pausadoEm ?? Math.max(agora, inicio - 5_000)) - inicio) / 1000);
  const etapa = momento.etapa as Etapa;
  const acabou = encerrada || etapa === 'fim';
  const duracaoS = etapa === 'pular' ? sessao.pularS : etapa === 'descansar' ? sessao.descansarS : PREPARO_S;

  useEffect(() => {
    if (!janela.current?.open) janela.current?.showModal();
  }, []);

  useEffect(() => {
    if (pausada) return;
    const sinais = sinaisDaCorda(sessao) as Sinal[];
    const conferir = () => { setAgora(Date.now()); agendarSinais(inicio, sinais); };
    conferir();
    const relogio = setInterval(conferir, 200);
    document.addEventListener('visibilitychange', conferir);
    return () => {
      clearInterval(relogio);
      document.removeEventListener('visibilitychange', conferir);
      calar();
    };
  }, [sessao, inicio, pausada]);

  useEffect(() => {
    if (!pausada) vibrar(etapa);
  }, [etapa, pausada]);

  useTelaLigada(!pausada && !acabou);

  const pausar = () => definirCorda({ ...sessao, pausadoEm: Date.now() });
  const continuar = () => {
    prepararSom();
    const instante = Date.now();
    setAgora(instante);
    definirCorda({ ...sessao, inicio: inicio + instante - pausadoEm!, pausadoEm: null });
  };

  return (
    <dialog
      ref={janela} className={`cronometro ${acabou ? 'fim' : etapa}`} aria-label="Cronômetro de corda"
      // Esc e o botão voltar do celular não podem apagar a sessão no meio.
      onCancel={(e) => e.preventDefault()}
      onClose={() => janela.current?.showModal()}
    >
      {acabou
        ? <Fim dados={dados} sessao={sessao} feitos={momento.feitos} aoVoltar={etapa === 'fim' ? null : () => definirCorda({ ...sessao, encerrada: false })} />
        : (
          <>
            <div className="contagem">
              <p>Intervalo {momento.intervalo} de {sessao.repeticoes}</p>
              <div className="contas" aria-hidden="true">
                {Array.from({ length: sessao.repeticoes }, (_, i) => (
                  <i key={i} className={i < momento.feitos ? 'cheia' : i === momento.intervalo - 1 ? 'atual' : undefined} />
                ))}
              </div>
            </div>
            <div className="palco">
              <h2 role="status">{pausada ? 'Pausado' : TITULOS[etapa]}</h2>
              <div className="mostrador">
                <AnelDeCorda key={etapa} fracao={momento.faltaS / duracaoS} />
                <Pulador estado={pausada || etapa === 'descansar' ? 'descansando' : etapa === 'pular' ? 'pulando' : ''} />
                <p className="tempo" role="timer">{minutosESegundos(Math.ceil(momento.faltaS))}</p>
              </div>
              <p>{pausada ? PARADO[etapa] : etapa === 'descansar' && momento.intervalo === sessao.repeticoes ? 'Último descanso' : `Depois: ${etapa === 'pular' ? 'descansar' : 'pular'}`}</p>
              <p>Faltam {minutosESegundos(Math.ceil(momento.restanteS))} no total</p>
            </div>
            <div className="comandos">
              {pausada && <Urgencia />}
              {!pausada && !somLigado() && <button type="button" onClick={prepararSom}>Ligar o som</button>}
              <button type="button" className="forte" onClick={pausada ? continuar : pausar}>{pausada ? 'Continuar' : 'Pausar'}</button>
              <button type="button" onClick={() => definirCorda({ ...sessao, pausadoEm: pausadoEm ?? Date.now(), encerrada: true })}>Encerrar</button>
            </div>
          </>
        )}
    </dialog>
  );
}

export const Urgencia = () => (
  <p className="aviso"><strong>Dor no peito, tontura ou falta de ar fora do normal:</strong> pare agora e procure atendimento de urgência.</p>
);

/** Confere quantos intervalos foram feitos de verdade e salva. */
function Fim({ dados, sessao, feitos, aoVoltar }: { dados: Dados; sessao: SessaoCorda; feitos: number; aoVoltar: (() => void) | null }) {
  const [quantos, setQuantos] = useState(feitos);
  const [falhou, setFalhou] = useState(false);
  const { data, repeticoes } = sessao;
  const plano = planoDe(dados.progresso, data);
  const podeSalvar = podeMarcar(plano, dados.progresso.perfil.dataInicio, data, dados.hoje, { tipo: 'corda' });
  const prevista = atividadeDoDia(plano, dados.progresso.perfil.dataInicio, data) as Atividade | null;
  const antesDoTreino = prevista?.tipo === 'academia' && prevista.aquecerComCorda;
  const fechar = () => dados.definirCorda(null);
  return (
    <>
      <div>
        <h2 role="status">{aoVoltar ? 'Sessão encerrada' : TITULOS.fim}</h2>
        <p>{antesDoTreino ? 'Se ainda vai treinar, descanse 2 min e siga para as séries leves do primeiro exercício.' : `Agora volte à calma: ${plano.corda.final}.`}</p>
      </div>
      {podeSalvar
        ? (
          <div className="passo" role="group" aria-label="Intervalos que você pulou">
            <span>Intervalos que você pulou, de {repeticoes}</span>
            <button type="button" aria-label="Diminuir" onClick={() => setQuantos(Math.max(0, quantos - 1))}>−</button>
            <output>{quantos}</output>
            <button type="button" aria-label="Aumentar" onClick={() => setQuantos(Math.min(repeticoes, quantos + 1))}>+</button>
          </div>
        )
        : <p>Foi um teste: {diaPorExtenso(data)} ainda não chegou, então nada será salvo.</p>}
      <div className="comandos">
        <Urgencia />
        {falhou && <p className="erro-campo" role="alert">Não consegui salvar. Confira o espaço livre do aparelho e tente de novo.</p>}
        {podeSalvar && quantos > 0 && (
          <button type="button" className="forte" onClick={async () => { if (await dados.salvarCorda(sessao, quantos)) fechar(); else setFalhou(true); }}>
            Salvar em {diaPorExtenso(data)}
          </button>
        )}
        {aoVoltar && <button type="button" onClick={aoVoltar}>Voltar ao cronômetro</button>}
        <button type="button" onClick={fechar}>{podeSalvar ? 'Sair sem salvar' : 'Fechar'}</button>
      </div>
    </>
  );
}

/** O navegador solta a tela quando a aba some; por isso o pedido se repete na volta. */
export function useTelaLigada(ligada: boolean) {
  useEffect(() => {
    if (!ligada || !navigator.wakeLock) return;
    let trava: WakeLockSentinel | null = null;
    let valendo = true;
    const pedir = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const nova = await navigator.wakeLock.request('screen');
        if (valendo) trava = nova; else void nova.release();
      } catch {
        // Bateria fraca ou sem permissão: o cronômetro funciona igual, só a tela pode apagar.
      }
    };
    void pedir();
    document.addEventListener('visibilitychange', pedir);
    return () => {
      valendo = false;
      document.removeEventListener('visibilitychange', pedir);
      void trava?.release();
    };
  }, [ligada]);
}
