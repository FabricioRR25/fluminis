// Montador de treino: das respostas de botão ao plano próprio, por regras fixas. Sem tela, sem rede e sem IA.
// Perguntas, exercícios evitados, fases e textos vêm de dados/montador.json; as fontes estão em docs/montador.md.

import { entradaNaCorda, proprioDoDia, segundaDaSemana, somarDias } from './regras.mjs';

const DIAS = ['segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado', 'domingo'];

/** O que as respostas querem dizer para o treino. Resposta que falta conta como o caso mais cuidadoso. */
function situacao(m, r, { alturaCm, pesoKg }) {
  const dores = r.dor ?? [];
  const imc = alturaCm && pesoKg ? pesoKg / (alturaCm / 100) ** 2 : undefined;
  const idoso = r.idade === 'idoso';
  const liberado = r.sintomas === 'sim' || r.condicoes === 'sim';
  const comecando = r.experiencia !== 'treina';
  const semImpacto = imc === undefined || imc >= m.imcSemImpacto;
  const leve = idoso || liberado || dores.length > 0;
  return {
    dores, idoso, liberado, comecando, semImpacto, leve,
    pesoBaixo: imc !== undefined && imc < m.imcBaixo,
    podeCorda: !leve && !semImpacto,
    podeEntrar: !leve && semImpacto && imc < m.imcSemCorda,
    equipamento: r.local === 'casa' ? r.equipamento ?? [] : null,
  };
}

/** As perguntas que cabem para estas respostas, na ordem, cada uma com as opções que valem. */
function roteiro(m, r, corpo) {
  const s = situacao(m, r, corpo);
  // Mais de 3 dias pede treino dividido: exercícios de sobra e ninguém que precise de mais folga entre os treinos.
  const semHalteres = r.local === 'casa' && !s.equipamento.includes('halteres');
  const dividir = !s.leve && !semHalteres;
  const ids = [
    'idade', 'sintomas', 'condicoes', !s.idoso && 'gestacao', s.liberado && 'liberacao', 'objetivo', 'experiencia',
    'dor', s.dores.length && 'alerta', s.dores.length && r.alerta === 'sim' && 'avaliacaoDor',
    'local', r.local === 'casa' && 'equipamento', !s.idoso && 'dias', 'corda', r.corda === 'quero' && 'avisoCorda',
  ].filter(Boolean);
  return ids.map((id) => {
    const { motivos, dicas, ...p } = m.perguntas[id];
    const vale = {
      dias: (o) => o <= '3' || dividir,
      // O caminho recomendado e, para quem não teria corda no começo, a escolha de pular mesmo assim.
      corda: (o) => o === 'nao' || o === (s.podeCorda ? 'sim' : 'quero') || (o === 'gradual' && s.podeEntrar),
    }[id] ?? (() => true);
    const itens = motivos && [s.dores.length && 'dor', s.liberado && 'liberado', s.idoso && 'idoso', s.semImpacto && 'semImpacto']
      .filter(Boolean).map((motivo) => motivos[motivo]);
    const dica = dicas?.[s.leve ? 'leve' : semHalteres ? 'semHalteres' : s.comecando ? 'comecando' : ''];
    return { id, ...p, ...(itens && { itens }), ...(dica && { dica }), opcoes: p.opcoes.filter((o) => vale(o.id)) };
  });
}

function bloqueioDe(r, id) {
  if (id === 'idade' && r.idade === 'menor') return 'menor';
  if (id === 'gestacao' && r.gestacao === 'sim') return 'gestacao';
  if (id === 'liberacao' && r.liberacao === 'nao') return 'liberacao';
  if (id === 'avaliacaoDor' && r.avaliacaoDor === 'nao') return 'alerta';
  return null;
}

/** A conversa até aqui, para o corpo do perfil (`alturaCm` e `pesoKg`): o que já foi respondido e a próxima pergunta, ou o motivo de parar. Sem os dois, dá para montar. */
export function conversa(m, respostas, corpo) {
  const passos = [];
  for (const pergunta of roteiro(m, respostas, corpo)) {
    const resposta = respostas[pergunta.id];
    const existe = (id) => pergunta.opcoes.some((o) => o.id === id);
    const valida = pergunta.varias ? Array.isArray(resposta) && resposta.every(existe) : existe(resposta);
    if (!valida) return { passos, proxima: pergunta, bloqueio: null };
    passos.push({ pergunta, resposta });
    const bloqueio = bloqueioDe(respostas, pergunta.id);
    if (bloqueio) return { passos, proxima: null, bloqueio: m.bloqueios[bloqueio] };
  }
  return { passos, proxima: null, bloqueio: null };
}

/** Fases seguidas a partir da semana em que o plano começa; a primeira cobre também as semanas anteriores. */
function emSemanas(etapas, semana) {
  let de = 1;
  return etapas.map(({ semanas, ...etapa }) => {
    const ate = semanas ? (de === 1 ? semana - 1 : de - 1) + semanas : null;
    const fase = { ...etapa, daSemana: de, ateSemana: ate };
    de = ate + 1;
    return fase;
  });
}

/** O que a pessoa pode fazer com o que tem e sem o que foi evitado. */
function permitidosPara(m, catalogo, s) {
  const evitados = new Set([
    ...s.dores, s.comecando && 'comecando', s.idoso && 'idoso', s.semImpacto && 'semImpacto',
  ].filter(Boolean).flatMap((motivo) => m.evitar[motivo]));
  return catalogo.filter((e) => !evitados.has(e.id) && (s.equipamento === null || e.casa?.every((item) => s.equipamento.includes(item)))).map((e) => e.id);
}

function montarTreinos(m, permitidos, r, s, dias) {
  const usos = new Map();
  const blocoDe = new Map();
  /** O exercício menos usado na semana para o movimento; no empate, o primeiro da lista. */
  const escolher = (padrao, bloco, treino) => m.padroes[r.local][padrao]
    .map((grupo) => grupo.find((id) => permitidos.includes(id)))
    // A sugestão de carga é por exercício: ele fica no mesmo bloco em todos os treinos.
    .filter((id) => id && !treino.some((e) => e.id === id) && (blocoDe.get(id) ?? bloco) === bloco)
    .sort((a, b) => (usos.get(a) ?? 0) - (usos.get(b) ?? 0))[0];

  return Object.fromEntries(m.treinos[dias].map((modelo, i) => {
    const treino = [];
    const por = (padrao, bloco) => {
      const id = escolher(padrao, bloco, treino);
      if (!id) return false;
      treino.push({ id, bloco });
      usos.set(id, (usos.get(id) ?? 0) + 1);
      blocoDe.set(id, bloco);
      return true;
    };
    // Aos 65 ou mais, um exercício de braço por treino, alternado: o equilíbrio já ocupa um lugar.
    const pula = s.idoso && (i % 2 ? 'biceps' : 'triceps');
    const faltou = m.modelos[modelo].filter(({ padrao }) => padrao !== pula).filter(({ padrao, bloco }) => !por(padrao, bloco)).map((v) => v.padrao);
    if (faltou.includes('puxar') || faltou.includes('centro') || treino.length < 4) por('panturrilha', 'final');
    if (s.idoso) por('equilibrio', 'final');
    return ['ABCDE'[i], treino];
  }));
}

const semanaDe = (dias) => Object.fromEntries(dias.map((d, i) => [DIAS[i], /^[A-E]\+?$/.test(d)
  ? { tipo: 'academia', treino: d[0], ...(d[1] && { aquecerComCorda: true }) } : { tipo: d }]));

/** O plano com a etapa seguinte do caminho até a corda, na próxima segunda, com os mesmos treinos. Nulo se ainda não é hora. */
export function proximaEtapa(m, padrao, progresso, hoje) {
  const agora = entradaNaCorda(padrao, progresso, hoje);
  if (!agora?.pronto) return null;
  const data = segundaDaSemana(somarDias(hoje, 7));
  const { caminhada, ...plano } = proprioDoDia(progresso, data);
  const dias = Object.keys(plano.treinos).length;
  return {
    data,
    // No plano com corda completo, a caminhada volta a acompanhar a fase da corda, até sair.
    plano: agora.etapa === 'preparo'
      ? { ...plano, caminhada, semana: semanaDe(m.semanas.entrada[dias]), corda: { etapa: 'entrada', desde: data } }
      : { ...plano, semana: semanaDe(m.semanas.comCorda[dias]), corda: { etapa: 'completa', desde: data } },
  };
}

/**
 * O plano próprio para as respostas de uma conversa terminada, no formato da lista `planos`, e os avisos para a pessoa.
 * `data` é o dia em que o plano começa e `semana`, a semana do programa nesse dia.
 */
export function montar(m, catalogo, respostas, { alturaCm, pesoKg, semana, data }) {
  const r = respostas;
  const s = situacao(m, r, { alturaCm, pesoKg });
  const conhecidos = new Map(catalogo.map((e) => [e.id, e]));
  const inicio = Math.max(1, semana);
  const dias = s.idoso ? '3' : r.dias;
  const objetivo = s.pesoBaixo && r.objetivo === 'emagrecer' ? 'saude' : r.objetivo;
  const contra = !s.podeCorda && r.corda === 'quero' && r.avisoCorda === 'sim';
  const corda = contra || (s.podeCorda && r.corda === 'sim');
  // Quem desiste no aviso fica com o recomendado: a entrada gradual, onde ela cabe, ou só caminhada.
  const entrada = s.podeEntrar && !contra && r.corda !== 'nao';

  const permitidos = permitidosPara(m, catalogo, s);
  const treinos = montarTreinos(m, permitidos, r, s, dias);
  const usados = [...new Set(Object.values(treinos).flat().map((e) => e.id))];
  // Sem carga para ajustar, a faixa de repetições precisa ser mais larga. Vale também para o que pode entrar em uma troca.
  const semCarga = permitidos.filter((id) => conhecidos.get(id).cargaOpcional && conhecidos.get(id).medida !== 'segundos');
  const etapas = s.leve ? [['inicioLeve', m.semanasLeves], ['moderado']]
    : s.comecando ? [['adaptacao', m.semanasDeAdaptacao], [objetivo]] : [[objetivo]];
  const fases = emSemanas(etapas.map(([id, semanas]) => {
    const { excecoes = {}, ...fase } = m.fases[id];
    const minhas = Object.fromEntries([
      ...Object.entries(excecoes).filter(([e]) => permitidos.includes(e)), ...semCarga.map((e) => [e, m.repsSemCarga]),
    ]);
    return { ...fase, semanas, ...(Object.keys(minhas).length && { excecoes: minhas }) };
  }), inicio);

  const ritmo = s.comecando || s.leve ? 'comecando' : 'treina';
  const caminhada = m.caminhada[objetivo === 'emagrecer' && !s.leve ? `${ritmo}Emagrecer` : ritmo];

  const puxa = Object.values(m.padroes[r.local].puxar).flat();
  const avisos = [
    (s.liberado || r.avaliacaoDor === 'sim' && r.alerta === 'sim' && s.dores.length > 0) && 'liberado',
    s.dores.length && 'dor',
    s.pesoBaixo && r.objetivo === 'emagrecer' && 'pesoBaixo',
    s.idoso && 'idoso',
    entrada && 'entradaCorda',
    contra && 'cordaContra',
    s.semImpacto && !s.leve && !entrada && !corda && 'semImpacto',
    !usados.some((id) => puxa.includes(id)) && 'semPuxar',
    objetivo === 'forca' && s.equipamento && !s.equipamento.includes('halteres') && 'forcaSemPeso',
    objetivo === 'emagrecer' && 'emagrecer',
    'sempre',
  ].filter(Boolean).map((id) => m.avisos[id]);

  return {
    plano: {
      semana: semanaDe(m.semanas[corda ? 'comCorda' : 'semCorda'][dias]),
      treinos, permitidos, fases, ...(!corda && { caminhada: emSemanas(caminhada, inicio) }),
      ...(entrada && { corda: { etapa: 'preparo', desde: data } }),
    },
    avisos,
  };
}
