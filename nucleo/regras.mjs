// Regras do plano em funções puras: sem tela, sem disco, sem data do sistema.
// O resumo do terminal e o aplicativo usam este mesmo arquivo.

const DIA_MS = 86_400_000;
const DIAS = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];
export const COLECOES = ['pesos', 'cinturas', 'treinos', 'cordas', 'caminhadas', 'feitos', 'planos'];
/** Listas criadas depois das primeiras cópias de segurança: podem faltar no arquivo. */
const OPCIONAIS = ['feitos', 'planos'];
export const LETRAS = ['A', 'B', 'C', 'D', 'E'];

const emMs = (data) => Date.parse(`${data}T00:00:00Z`);
const emTexto = (ms) => new Date(ms).toISOString().slice(0, 10);
export const somarDias = (data, n) => emTexto(emMs(data) + n * DIA_MS);
export const diasEntre = (a, b) => Math.round((emMs(b) - emMs(a)) / DIA_MS);

export function dataValida(data) {
  return typeof data === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data)
    && !Number.isNaN(emMs(data)) && emTexto(emMs(data)) === data;
}

export function segundaDaSemana(data) {
  const dia = new Date(emMs(data)).getUTCDay();
  return somarDias(data, -((dia + 6) % 7));
}

/** Semana 1 é a semana (segunda a domingo) que contém a data de início. 0 = ainda não começou. */
export function semanaDoPrograma(dataInicio, data) {
  if (data < dataInicio) return 0;
  return Math.floor(diasEntre(segundaDaSemana(dataInicio), data) / 7) + 1;
}

const naFase = (fases, semana) =>
  fases.find((f) => semana >= f.daSemana && (f.ateSemana === null || semana <= f.ateSemana)) ?? null;
export const faseAcademia = (plano, semana) => naFase(plano.academia.fases, semana);
export const faseCorda = (plano, semana) => naFase(plano.corda.fases, semana);

/** Séries, repetições e descanso: os do bloco, com o que o catálogo e a exceção da fase mudam no exercício. */
export const alvoDoExercicio = (fase, exercicio) => ({ ...fase.blocos[exercicio.bloco], ...exercicio.alvo, ...fase.excecoes?.[exercicio.id] });

export function atividadeDoDia(plano, dataInicio, data) {
  const semana = semanaDoPrograma(dataInicio, data);
  if (semana === 0) return null;
  return { semana, ...plano.semana[DIAS[new Date(emMs(data)).getUTCDay()]] };
}

/** Os exercícios do plano, uma vez cada, mesmo que apareçam em mais de um treino. */
export function exercicios(plano) {
  return [...new Map(Object.values(plano.academia.treinos).flat().map((e) => [e.id, e])).values()];
}

export const ativos = (lista) => lista.filter((r) => !r.excluido);
const porData = (a, b) => a.data.localeCompare(b.data);
const noPeriodo = (lista, de, ate) => ativos(lista).filter((r) => r.data >= de && r.data <= ate);

/** Tudo o que um plano pode usar: os exercícios do plano padrão e os que só entram em planos próprios. */
export const catalogo = (padrao) => [...exercicios(padrao), ...(padrao.catalogo ?? [])];

export const proprioDoDia = (progresso, data) => ativos(progresso.planos ?? []).filter((p) => p.data <= data).sort(porData).at(-1);

/**
 * O plano original como ele é escolhido hoje: 4 dias de musculação e as mesmas doses de corda.
 * A semana e os treinos antigos continuam no plano padrão, para não mudar os dias de quem os segue sem ter plano próprio.
 */
export const originalRefeito = (padrao) => ({ semana: padrao.original.semana, treinos: padrao.original.treinos });

/** O plano padrão no formato de plano próprio. */
export const comoProprio = (padrao) => ({
  semana: padrao.semana,
  treinos: Object.fromEntries(Object.entries(padrao.academia.treinos).map(([letra, lista]) => [letra, lista.map(({ id, bloco }) => ({ id, bloco }))])),
});

/**
 * O plano que vale no dia: o próprio mais recente até ele ou, sem nenhum, o padrão. Trocar de plano não muda os dias
 * anteriores. O próprio guarda só o que difere; nomes, corda e textos vêm do padrão.
 */
export function planoDoDia(padrao, progresso, data) {
  const proprio = proprioDoDia(progresso, data);
  if (!proprio) return padrao;
  const porId = new Map(catalogo(padrao).map((e) => [e.id, e]));
  const treinos = Object.fromEntries(Object.entries(proprio.treinos)
    .map(([letra, lista]) => [letra, lista.map(({ id, bloco }) => {
      const e = porId.get(id);
      // O que é do bloco final no plano padrão segue podendo ser salvo sem carga em outro bloco.
      return { ...e, bloco, ...(e.bloco === 'final' && bloco !== 'final' && { cargaOpcional: true }) };
    })]));
  const { etapa, desde } = proprio.corda ?? {};
  const corda = etapa ? { ...padrao.corda, ...(etapa === 'entrada' && padrao.corda.entrada), desde } : padrao.corda;
  return { ...padrao, semana: proprio.semana, corda, academia: { ...padrao.academia, fases: proprio.fases ?? padrao.academia.fases, treinos },
    caminhada: { ...padrao.caminhada, ...(proprio.caminhada && { fases: proprio.caminhada }) } };
}

/** Dias da semana com corda, contando a de antes do treino. */
const diasDeCorda = (plano) => Object.values(plano.semana).filter((d) => d.tipo === 'corda' || d.aquecerComCorda).length;

/** Meta de caminhada em minutos por semana: a do plano próprio ou, nos planos com corda, a que acompanha a fase dela. */
export const metaDeCaminhada = (plano, semana, semanaCorda) =>
  (plano.caminhada.fases ? naFase(plano.caminhada.fases, semana)?.minutos ?? 0 : faseCorda(plano, semanaCorda).caminhadaMin);

/** O que pode entrar no lugar de um exercício: o mesmo movimento, fora deste treino e entre os permitidos do plano. */
function opcoesNoPlano(padrao, proprio, letra, id) {
  const treino = proprio.treinos[letra] ?? [];
  const atual = treino.find((e) => e.id === id);
  if (!atual) return [];
  const todos = catalogo(padrao);
  const { movimento } = todos.find((e) => e.id === id);
  const blocoDe = new Map(Object.values(proprio.treinos).flat().map((e) => [e.id, e.bloco]));
  return todos.filter((e) => e.movimento === movimento && !treino.some((t) => t.id === e.id)
    && (!proprio.permitidos || proprio.permitidos.includes(e.id))
    && (blocoDe.get(e.id) ?? atual.bloco) === atual.bloco);
}

export const opcoesDeTroca = (padrao, progresso, data, letra, id) =>
  opcoesNoPlano(padrao, proprioDoDia(progresso, data) ?? comoProprio(padrao), letra, id);

/**
 * Os registros que mudam ao trocar um exercício de um treino. `soNoDia`: no dia seguinte o plano volta a ser o de antes.
 * Sem isso, a troca vale também nos planos já marcados para depois, quando couber neles.
 */
export function trocarExercicio(padrao, progresso, data, letra, de, para, soNoDia, agora) {
  const antes = proprioDoDia(progresso, data) ?? comoProprio(padrao);
  const cabe = (p) => opcoesNoPlano(padrao, p, letra, de).some((e) => e.id === para);
  if (!cabe(antes)) return [];
  // No treino cadastrado, as séries e repetições são da ficha: passam para o exercício que entra.
  const comAlvo = (f) => (f.excecoes?.[de] && !f.excecoes[para] ? { ...f, excecoes: { ...f.excecoes, [para]: f.excecoes[de] } } : f);
  const trocado = (p) => ({
    ...p, atualizadoEm: agora, ...(p.cadastrado && { fases: p.fases.map(comAlvo) }), treinos: { ...p.treinos, [letra]: p.treinos[letra].map((e) => (e.id === de ? { ...e, id: para } : e)) },
  });
  const em = (p, dia) => ({ ...p, id: p.data === dia ? p.id : `plano-${dia}`, data: dia, atualizadoEm: agora });
  const depois = ativos(progresso.planos ?? []).filter((p) => p.data > data);
  const seguinte = somarDias(data, 1);
  if (soNoDia) return [em(trocado(antes), data), ...(depois.some((p) => p.data === seguinte) ? [] : [em(antes, seguinte)])];
  return [em(trocado(antes), data), ...depois.filter(cabe).map(trocado)];
}

/** Quem já tem plano próprio ou qualquer treino registrado não passa pelo montador ao entrar. */
export const jaEscolheuPlano = (progresso) =>
  ['planos', 'treinos', 'cordas', 'feitos', 'caminhadas'].some((nome) => ativos(progresso[nome] ?? []).length > 0);

/** Os registros que mudam quando um plano passa a valer em `data`: ele e os próprios que começariam depois, retirados. */
export function trocarPlano(planos, data, plano, agora) {
  const id = `plano-${data}`;
  return [
    { ...plano, id, data, atualizadoEm: agora },
    ...ativos(planos).filter((p) => p.data >= data && p.id !== id).map((p) => ({ ...p, excluido: true, atualizadoEm: agora })),
  ];
}

const comDor = (progresso) => ['treinos', 'cordas', 'feitos'].flatMap((nome) => ativos(progresso[nome] ?? [])).filter((r) => r.dor);

/**
 * Em que semana da progressão da corda a pessoa está. Refaz o caminho pelos registros, sem guardar nada:
 * avança com os dias mínimos e sem dor, repete quando faltam dias e volta uma fase depois de dor,
 * de 2 semanas parada e de novo com 4. De `hoje` em diante, supõe o plano seguido. Com `desde`, conta só a partir dessa data.
 */
export function semanaDaCorda(plano, progresso, data, hoje = data) {
  const { dataInicio } = progresso.perfil;
  const total = semanaDoPrograma(dataInicio, data);
  const { fases, diasParaAvancar, desde = dataInicio } = plano.corda;
  const primeira = Math.max(1, semanaDoPrograma(dataInicio, desde));
  if (total <= primeira) return Math.min(total, 1);
  const dias = new Map();
  const pulos = [...ativos(progresso.cordas), ...ativos(progresso.feitos ?? []).filter((f) => f.tipo === 'corda')].filter((r) => r.data >= desde);
  for (const r of pulos) {
    const s = semanaDoPrograma(dataInicio, r.data);
    dias.set(s, (dias.get(s) ?? new Set()).add(r.data));
  }
  const dores = new Set(comDor(progresso).map((r) => semanaDoPrograma(dataInicio, r.data)));
  const emCurso = semanaDoPrograma(dataInicio, hoje);
  const voltar = (s) => fases[Math.max(0, fases.indexOf(faseCorda(plano, s)) - 1)].daSemana;

  let atual = 1;
  let paradas = 0;
  for (let s = primeira; s < total; s++) {
    const pulou = dias.get(s)?.size ?? 0;
    paradas = pulou || s >= emCurso ? 0 : paradas + 1;
    if (dores.has(s)) {
      // Dor que continua sem pular segura a fase, mas não derruba outra.
      if (pulou || !dores.has(s - 1)) atual = voltar(atual);
    } else if (paradas === 2 || paradas === 4) {
      atual = voltar(atual);
    } else if (pulou >= diasParaAvancar || s >= emCurso) {
      atual += 1;
    }
  }
  return atual;
}

/**
 * Onde a pessoa está no caminho gradual até a corda: `preparo` (só caminhada) ou `entrada` (2 dias de pulos curtos).
 * A etapa seguinte depende do que foi feito e de 4 semanas sem dor, nunca só da data. Nulo para quem não está nesse caminho.
 * `previsao` é a segunda em que a etapa seguinte pode começar.
 */
export function entradaNaCorda(padrao, progresso, hoje, prever = true) {
  const { etapa, desde } = proprioDoDia(progresso, hoje)?.corda ?? {};
  if (etapa !== 'preparo' && etapa !== 'entrada') return null;
  const { semanasDePreparo, caminhadaMinima, semanasParaCompletar } = padrao.corda.entrada;
  const marcada = ativos(progresso.planos).filter((p) => p.data > hoje && p.corda?.etapa !== etapa).sort(porData)[0]?.data ?? null;
  const semDor = !comDor(progresso).some((r) => r.data > somarDias(hoje, -28) && r.data <= hoje);
  const total = etapa === 'preparo' ? semanasDePreparo : semanasParaCompletar;
  const semanas = Math.min(total, etapa === 'preparo'
    ? Math.floor(diasEntre(desde, hoje) / 7) : semanaDaCorda(planoDoDia(padrao, progresso, hoje), progresso, hoje) - 1);
  // Nas últimas 4 semanas, 3 precisam ter chegado ao mínimo: quem parou de andar não começa a pular.
  const andou = etapa !== 'preparo' || [0, 7, 14, 21].filter((n) => noPeriodo(progresso.caminhadas, somarDias(hoje, -n - 6), somarDias(hoje, -n))
    .reduce((soma, c) => soma + c.minutos, 0) >= caminhadaMinima).length >= 3;
  const estado = { etapa, semanas, total, semDor, andou, caminhadaMinima, marcada, pronto: !marcada && semanas >= total && semDor && andou };
  return prever ? { ...estado, previsao: marcada ?? segundaDaSemana(somarDias(liberaEm(padrao, progresso, hoje, estado, desde), 7)) } : estado;
}

/** O primeiro dia em que a etapa seguinte pode ser liberada, se de `hoje` em diante o plano for seguido e não houver dor. */
function liberaEm(padrao, progresso, hoje, { etapa, total, caminhadaMinima }, desde) {
  const ultimaDor = comDor(progresso).map((r) => r.data).filter((d) => d <= hoje).sort().at(-1);
  const semDor = ultimaDor ? somarDias(ultimaDor, 28) : hoje;
  const maior = (...datas) => datas.sort().at(-1);
  if (etapa === 'preparo') {
    const porDia = Math.ceil(caminhadaMinima / 7);
    const andando = { ...progresso, caminhadas: [...(progresso.caminhadas ?? []),
      ...Array.from({ length: 28 + diasEntre(hoje, maior(hoje, semDor, somarDias(desde, total * 7))) }, (_, i) => ({ data: somarDias(hoje, i + 1), minutos: porDia }))] };
    let dia = maior(hoje, semDor, somarDias(desde, total * 7));
    while (!entradaNaCorda(padrao, andando, dia, false).andou) dia = somarDias(dia, 1);
    return dia;
  }
  const plano = planoDoDia(padrao, progresso, hoje);
  let dia = hoje;
  while (semanaDaCorda(plano, progresso, dia, hoje) - 1 < total) dia = somarDias(segundaDaSemana(dia), 7);
  return maior(dia, semDor);
}

export const idFeito = (data, tipo) => `feito-${data}-${tipo}`;

/** Só dá para marcar treino já previsto, de hoje ou de um dia passado. */
export function podeMarcar(plano, dataInicio, data, hoje, escolha) {
  const prevista = atividadeDoDia(plano, dataInicio, data);
  const atividade = prevista && (escolha ?? prevista);
  return data <= hoje && atividade !== null && atividade.tipo !== 'descanso';
}

/** Marca ou desmarca e devolve o registro novo. Na academia, um exercício por vez. */
export function alternarFeito(atual, data, atividade, exercicioId, agora) {
  const { tipo, treino } = atividade;
  const marcado = atual && !atual.excluido;
  const base = { id: idFeito(data, tipo), data, tipo, ...(atual?.dor && { dor: atual.dor }), atualizadoEm: agora };
  if (tipo !== 'academia') return marcado ? { ...base, excluido: true } : base;
  const antes = marcado && atual.treino === treino ? atual.exercicios : [];
  const lista = antes.includes(exercicioId) ? antes.filter((e) => e !== exercicioId) : [...antes, exercicioId];
  return { ...base, treino, exercicios: lista, ...(lista.length ? {} : { excluido: true }) };
}

/** A atividade do dia: a escolhida na tela, a prevista ou, se só houver registro de outra, essa outra. */
function atividadeEfetiva(plano, progresso, data, escolha) {
  const prevista = atividadeDoDia(plano, progresso.perfil.dataInicio, data);
  if (!prevista) return null;
  const { semana } = prevista;
  const igual = (a) => a.tipo === prevista.tipo && a.treino === prevista.treino;
  // Registro feito com outro plano pode citar um treino que este não tem.
  const existe = (a) => a.tipo !== 'academia' || Object.hasOwn(plano.academia.treinos, a.treino);
  if (escolha && existe(escolha)) return igual(escolha) ? prevista : { semana, ...escolha };
  const doDia = (nome) => noPeriodo(progresso[nome] ?? [], data, data);
  const marcas = doDia('feitos');
  const feitas = [
    ...[...doDia('treinos'), ...marcas.filter((f) => f.tipo === 'academia')].map((r) => ({ tipo: 'academia', treino: r.treino })),
    ...[...doDia('cordas'), ...marcas.filter((f) => f.tipo === 'corda')].map(() => ({ tipo: 'corda' })),
    // Minutos de caminhada somam à semana e convivem com o treino; só a marcação diz que houve troca.
    ...marcas.filter((f) => f.tipo === 'caminhada').map(() => ({ tipo: 'caminhada' })),
  ].filter(existe);
  // A corda de aquecimento não quer dizer que o treino foi trocado.
  const outra = feitas.find((f) => !(prevista.aquecerComCorda && f.tipo === 'corda'));
  return !outra || feitas.some(igual) ? prevista : { semana, ...outra };
}

/** O previsto e o que já foi feito no dia, por marcação ou por registro completo. */
export function situacaoDoDia(plano, progresso, data, escolha) {
  const atividade = atividadeEfetiva(plano, progresso, data, escolha);
  if (!atividade || atividade.tipo === 'descanso') return { atividade, situacao: 'nada', feitos: [], porSeries: [], total: 0 };
  const { tipo } = atividade;
  const doDia = (nome) => noPeriodo(progresso[nome] ?? [], data, data);
  const marca = doDia('feitos').find((f) => f.tipo === tipo);
  let previstos = [tipo];
  let feitos;
  let porSeries = [];
  let comecou = false;
  if (tipo === 'academia') {
    previstos = plano.academia.treinos[atividade.treino].map((e) => e.id);
    const fase = faseAcademia(plano, atividade.semana);
    const series = doDia('treinos').filter((t) => t.treino === atividade.treino).flatMap((t) => t.series);
    comecou = series.length > 0;
    porSeries = plano.academia.treinos[atividade.treino]
      .filter((e) => series.filter((s) => s.exercicio === e.id).length >= alvoDoExercicio(fase, e).series).map((e) => e.id);
    const marcados = marca?.treino === atividade.treino ? marca.exercicios : [];
    feitos = previstos.filter((id) => marcados.includes(id) || porSeries.includes(id));
  } else {
    feitos = marca || doDia(tipo === 'corda' ? 'cordas' : 'caminhadas').length ? previstos : [];
  }
  const situacao = feitos.length === 0 ? (comecou ? 'parte' : 'nada') : feitos.length < previstos.length ? 'parte' : 'feito';
  return { atividade, situacao, feitos, porSeries, total: previstos.length };
}

export const idTreino = (data, letra) => `treino-${data}-${letra}`;
export const novoTreino = (data, letra) => ({ id: idTreino(data, letra), data, treino: letra, series: [] });

/** O registro ativo daquele treino no dia; na falta, o excluído de mesmo id, que será reaproveitado. */
export function acharTreino(treinos, data, letra) {
  return ativos(treinos).find((t) => t.data === data && t.treino === letra)
    ?? treinos.find((t) => t.id === idTreino(data, letra));
}

/** Acrescenta uma série ou, com o índice, corrige a que já existe. */
export function salvarSerie(atual, data, letra, serie, indice, agora) {
  const base = atual && !atual.excluido ? atual : novoTreino(data, letra);
  const series = indice === null ? [...base.series, serie] : base.series.map((s, i) => (i === indice ? serie : s));
  return { ...base, series, atualizadoEm: agora };
}

// Sem série e sem dor não sobra nada a guardar: vira exclusão, para não voltar na junção.
const ouExcluido = (treino) => (treino.series.length || treino.dor ? treino : { ...treino, excluido: true });

export function removerSerie(treino, indice, agora) {
  return ouExcluido({ ...treino, series: treino.series.filter((_, i) => i !== indice), atualizadoEm: agora });
}

/** Registra a dor em um treino ou em uma marcação; null retira. */
export function definirDor(registro, dor, agora) {
  const { dor: _antiga, ...resto } = registro;
  const novo = { ...resto, ...(dor && { dor }), atualizadoEm: agora };
  return novo.series ? ouExcluido(novo) : novo;
}

/** A dor mais recente nos 7 dias que terminam na data. */
export function dorRecente(progresso, data) {
  return noPeriodo(comDor(progresso), somarDias(data, -6), data).sort(porData).at(-1) ?? null;
}

/** O que vem depois de uma série. Na dupla, faz os dois exercícios antes de descansar. */
export function proximoPasso(plano, letra, semana, exercicioId, contagem, feitos) {
  const lista = plano.academia.treinos[letra];
  const fase = faseAcademia(plano, semana);
  const quantas = (e) => contagem[e.id] ?? 0;
  const falta = (e) => !feitos.includes(e.id) && quantas(e) < alvoDoExercicio(fase, e).series;
  const atual = lista.find((e) => e.id === exercicioId);
  const pendentes = lista.filter(falta);
  if (!pendentes.length) return { descansoS: 0, proximo: null };
  const descansoS = alvoDoExercicio(fase, atual).descansoS[0];
  if (atual.bloco === 'dupla') {
    const dupla = pendentes.filter((e) => e.bloco === 'dupla').sort((a, b) => quantas(a) - quantas(b));
    if (dupla.length) {
      const atrasado = dupla[0].id !== exercicioId && quantas(dupla[0]) < quantas(atual);
      return { descansoS: atrasado ? 0 : descansoS, proximo: dupla[0].id };
    }
  }
  return { descansoS, proximo: falta(atual) ? exercicioId : pendentes[0].id };
}

/** Último treino, antes da data, em que o exercício foi registrado. */
export function ultimaVez(treinos, exercicioId, antesDe) {
  const treino = ativos(treinos).filter((t) => t.data < antesDe).sort(porData)
    .findLast((t) => t.series.some((s) => s.exercicio === exercicioId));
  return treino ? { data: treino.data, series: treino.series.filter((s) => s.exercicio === exercicioId) } : null;
}

/** Valores para preencher a próxima série: os da última vez, com a carga que já estiver em uso hoje. */
export function valoresDaSerie(plano, exercicioId, semana, seriesDeHoje, ultima) {
  const exercicio = exercicios(plano).find((e) => e.id === exercicioId);
  const anterior = ultima?.series[seriesDeHoje.length] ?? ultima?.series.at(-1);
  const deHoje = seriesDeHoje.at(-1);
  if (exercicio.medida === 'segundos') return { segundos: anterior?.segundos ?? deHoje?.segundos ?? exercicio.segundosMin };
  return {
    kg: (deHoje ? deHoje.kg : anterior?.kg) ?? null,
    reps: anterior?.reps ?? deHoje?.reps ?? alvoDoExercicio(faseAcademia(plano, semana), exercicio).repsMin,
  };
}

/** Meses no formato AAAA-MM. */
export function somarMeses(mes, n) {
  const [ano, m] = mes.split('-').map(Number);
  return new Date(Date.UTC(ano, m - 1 + n, 1)).toISOString().slice(0, 7);
}

/** Semanas de segunda a domingo que cobrem o mês, com os dias vizinhos nas pontas. */
export function semanasDoMes(mes) {
  const fim = `${somarMeses(mes, 1)}-01`;
  const semanas = [];
  for (let s = segundaDaSemana(`${mes}-01`); s < fim; s = somarDias(s, 7)) {
    semanas.push(Array.from({ length: 7 }, (_, i) => somarDias(s, i)));
  }
  return semanas;
}

/** Aumentar só quando todas as séries chegaram ao topo da faixa, com a mesma carga e sem dor. */
export function sugestaoDeCarga(plano, treinos, exercicioId, semana) {
  const exercicio = exercicios(plano).find((e) => e.id === exercicioId);
  const fase = faseAcademia(plano, semana);
  if (!exercicio || !fase || exercicio.medida === 'segundos') return null;
  const ultimo = ativos(treinos).sort(porData)
    .findLast((t) => t.series.some((s) => s.exercicio === exercicioId && s.kg > 0));
  if (!ultimo) return null;
  const series = ultimo.series.filter((s) => s.exercicio === exercicioId && s.kg > 0);
  const alvo = alvoDoExercicio(fase, exercicio);
  const kg = Math.max(...series.map((s) => s.kg));
  const base = { exercicio: exercicioId, nome: exercicio.nome, kgAtual: kg };
  if (ultimo.dor) return { ...base, acao: 'manter', motivo: 'houve dor no último treino' };
  const completo = series.length >= alvo.series
    && series.every((s) => s.kg === kg && s.reps >= alvo.repsMax);
  if (!completo) {
    return { ...base, acao: 'manter', motivo: `falta chegar a ${alvo.series}x${alvo.repsMax}` };
  }
  const { aumentoMinPct, aumentoMaxPct, repsAlemDoTopo, aumentoMaxComSobraPct } = plano.academia.progressao;
  // Passar do topo em todas as séries acontece ao mudar de fase e quando falta um peso intermediário.
  const repsComSobra = alvo.repsMax + repsAlemDoTopo;
  const comSobra = series.every((s) => s.reps >= repsComSobra);
  const maximo = Math.max(exercicio.aumentoMaxPct ?? aumentoMaxPct, comSobra ? aumentoMaxComSobraPct : 0);
  const arredondar = (n) => Math.round(n * 10) / 10;
  return {
    ...base, acao: 'aumentar', comSobra, repsComSobra,
    deKg: arredondar(kg * (1 + aumentoMinPct / 100)),
    ateKg: arredondar(kg * (1 + maximo / 100)),
  };
}

/** Sem peso para aumentar: com todas as séries no topo da faixa e sem dor, sugere uma forma mais difícil. */
export function sugestaoSemCarga(plano, treinos, exercicioId, semana) {
  const exercicio = exercicios(plano).find((e) => e.id === exercicioId);
  const fase = faseAcademia(plano, semana);
  if (!exercicio?.maisDificil || !fase) return null;
  const ultimo = ativos(treinos).sort(porData).findLast((t) => t.series.some((s) => s.exercicio === exercicioId));
  if (!ultimo || ultimo.dor) return null;
  const series = ultimo.series.filter((s) => s.exercicio === exercicioId);
  const alvo = alvoDoExercicio(fase, exercicio);
  return series.length >= alvo.series && series.every((s) => !s.kg && s.reps >= alvo.repsMax) ? exercicio.maisDificil : null;
}

/** Melhor marca do período: primeiro a carga, depois o total de repetições nessa carga. */
function melhorMarca(treinos, exercicioId) {
  let melhor = null;
  for (const t of treinos) {
    const series = t.series.filter((s) => s.exercicio === exercicioId && s.kg > 0);
    if (!series.length) continue;
    const kg = Math.max(...series.map((s) => s.kg));
    const reps = series.filter((s) => s.kg === kg).reduce((n, s) => n + s.reps, 0);
    if (!melhor || kg > melhor.kg || (kg === melhor.kg && reps > melhor.reps)) melhor = { kg, reps };
  }
  return melhor;
}

/** Exercícios principais sem evolução nas últimas 3 semanas, comparadas às 3 anteriores. Pede 2 treinos em cada período. */
export function estagnacao(plano, treinos, hoje) {
  const recentes = noPeriodo(treinos, somarDias(hoje, -20), hoje);
  const anteriores = noPeriodo(treinos, somarDias(hoje, -41), somarDias(hoje, -21));
  const avaliados = [];
  for (const e of exercicios(plano).filter((x) => x.bloco === 'principal')) {
    const vezes = (lista) => lista.filter((t) => t.series.some((s) => s.exercicio === e.id && s.kg > 0)).length;
    const agora = melhorMarca(recentes, e.id);
    const antes = melhorMarca(anteriores, e.id);
    if (vezes(recentes) < 2 || vezes(anteriores) < 2) continue;
    const evoluiu = agora.kg > antes.kg || (agora.kg === antes.kg && agora.reps > antes.reps);
    avaliados.push({ nome: e.nome, perna: e.perna === true, evoluiu });
  }
  const semEvoluir = avaliados.filter((a) => !a.evoluiu);
  const parados = semEvoluir.map((a) => a.nome);
  const maioriaDePerna = semEvoluir.filter((a) => a.perna).length * 2 > semEvoluir.length;
  return { avaliados: avaliados.length, parados, maioriaDePerna, estagnado: avaliados.length >= 2 && parados.length * 2 >= avaliados.length };
}

/** Reta de tendência do peso (regressão linear), com as pontas. Exige 3 pesagens em pelo menos 14 dias. */
export function retaDoPeso(pesos, hoje, dias = 28) {
  const pontos = noPeriodo(pesos, somarDias(hoje, -dias), hoje).sort(porData);
  if (pontos.length < 3 || diasEntre(pontos[0].data, pontos.at(-1).data) < 14) return null;
  const xs = pontos.map((p) => diasEntre(pontos[0].data, p.data) / 7);
  const ys = pontos.map((p) => p.kg);
  const media = (v) => v.reduce((a, b) => a + b, 0) / v.length;
  const mx = media(xs);
  const my = media(ys);
  const cima = xs.reduce((soma, x, i) => soma + (x - mx) * (ys[i] - my), 0);
  const baixo = xs.reduce((soma, x) => soma + (x - mx) ** 2, 0);
  const kgPorSemana = cima / baixo;
  const ponta = (i) => ({ data: pontos.at(i).data, kg: my + kgPorSemana * (xs.at(i) - mx) });
  return { kgPorSemana, de: ponta(0), ate: ponta(-1) };
}

/** O peso mais recente até hoje: a última pesagem ou, sem nenhuma, o do perfil. */
export const pesoAtual = (progresso, hoje) =>
  noPeriodo(progresso.pesos, '0000-01-01', hoje).sort(porData).at(-1)?.kg ?? progresso.perfil.pesoInicialKg;

/** Tendência em kg por semana. */
export const tendenciaDePeso = (pesos, hoje, dias) => retaDoPeso(pesos, hoje, dias)?.kgPorSemana ?? null;

/** A última medida de cada mês. */
export function cinturaPorMes(cinturas, hoje) {
  const meses = new Map();
  for (const c of noPeriodo(cinturas, '0000-01-01', hoje).sort(porData)) meses.set(c.data.slice(0, 7), c);
  return [...meses.values()];
}

/** O melhor valor de cada dia: a maior carga ou, em exercício sem carga, os segundos ou as repetições. */
export function evolucaoDoExercicio(treinos, exercicioId, hoje) {
  const dias = noPeriodo(treinos, '0000-01-01', hoje).sort(porData)
    .map((t) => ({ data: t.data, series: t.series.filter((s) => s.exercicio === exercicioId) }));
  const series = dias.flatMap((d) => d.series);
  const [campo, unidade] = series.some((s) => s.kg > 0) ? ['kg', 'kg'] : series.some((s) => s.segundos) ? ['segundos', 's'] : ['reps', 'repetições'];
  const pontos = dias.map((d) => ({ data: d.data, valor: Math.max(0, ...d.series.map((s) => s[campo] ?? 0)) }));
  return { unidade, pontos: pontos.filter((p) => p.valor > 0) };
}

/** O dia em que a meta vence, contando do início do plano. */
export const dataDaMeta = (dataInicio, mes) => somarDias(dataInicio, Math.round((mes * 365) / 12));

/** A primeira meta que ainda não venceu ou, vencidas todas, a última. */
export function proximaMeta({ dataInicio, metas }, hoje) {
  if (!dataInicio || !metas?.length) return null;
  const comData = [...metas].sort((a, b) => a.mes - b.mes)
    .map((m) => ({ ...m, data: dataDaMeta(dataInicio, m.mes) }));
  return comData.find((m) => m.data >= hoje) ?? comData.at(-1);
}

const MEDIDAS = { pesos: ['peso', 'kg'], cinturas: ['cintura', 'cm'] };

/** Uma medida por dia: salvar de novo corrige a que existe. */
export function salvarMedida(lista, colecao, data, valor, agora) {
  const [nome, campo] = MEDIDAS[colecao];
  const atual = ativos(lista).find((r) => r.data === data);
  return { id: `${nome}-${data}`, data, ...atual, [campo]: valor, atualizadoEm: agora };
}

/** Um registro por dia, que cresce ou diminui. Devolve null quando não há o que tirar. */
export function somarCaminhada(lista, data, minutos, agora) {
  const atual = ativos(lista).find((c) => c.data === data);
  if (!atual && minutos <= 0) return null;
  const total = Math.min(600, (atual?.minutos ?? 0) + minutos);
  const base = { id: `caminhada-${data}`, data, ...atual, atualizadoEm: agora };
  return total > 0 ? { ...base, minutos: total } : { ...base, excluido: true };
}

/** Minutos de caminhada na semana (segunda a domingo) e no dia. */
export function minutosDeCaminhada(progresso, data) {
  const somar = (lista) => lista.reduce((n, c) => n + c.minutos, 0);
  const segunda = segundaDaSemana(data);
  return {
    semana: somar(noPeriodo(progresso.caminhadas, segunda, somarDias(segunda, 6))),
    dia: somar(noPeriodo(progresso.caminhadas, data, data)),
  };
}

export function resumoDaSemana(padrao, progresso, hoje) {
  const plano = planoDoDia(padrao, progresso, hoje);
  const { dataInicio } = progresso.perfil;
  const semana = semanaDoPrograma(dataInicio, hoje);
  if (semana === 0) return { semana, alertas: [] };
  const de = segundaDaSemana(hoje);
  const diasDistintos = (lista) => new Set(lista.map((r) => r.data)).size;
  const treinos = noPeriodo(progresso.treinos, de, hoje);
  const cordas = noPeriodo(progresso.cordas, de, hoje);
  const caminhadas = noPeriodo(progresso.caminhadas, de, hoje);
  const marcados = (tipo) => noPeriodo(progresso.feitos ?? [], de, hoje).filter((f) => f.tipo === tipo);
  const diasCom = (vale) => Object.values(plano.semana).filter(vale).length;
  const semanaCorda = semanaDaCorda(plano, progresso, hoje);
  const corda = faseCorda(plano, semanaCorda);
  const pesos = noPeriodo(progresso.pesos, '0000-01-01', hoje).sort(porData);
  const tendencia = tendenciaDePeso(progresso.pesos, hoje);
  const parada = estagnacao(plano, progresso.treinos, hoje);
  const metaCorda = Math.min(corda.diasPorSemana, diasDeCorda(plano));

  const alertas = [];
  const dores = [...treinos, ...cordas, ...noPeriodo(progresso.feitos ?? [], de, hoje)].filter((r) => r.dor);
  for (const r of dores) {
    alertas.push(`Dor registrada em ${r.data} (${r.dor.local}, nível ${r.dor.nivel}). ${metaCorda ? 'Não pule corda até melhorar; se' : 'Se'} quiser se mexer, prefira caminhada ou bicicleta. Também não aumente cargas; se persistir, procure um profissional de saúde.`);
  }
  if (parada.estagnado) {
    const { series, reducaoPct } = plano.academia.progressao.semanaLeve;
    const menosCorda = parada.maioriaDePerna && metaCorda > 2
      ? ' Como a maioria é de perna, tire a corda de um dos dias de academia até voltar a evoluir.' : '';
    alertas.push(`Sem evolução há 3 semanas em: ${parada.parados.join(', ')}. Confira primeiro sono, faltas e dores.${menosCorda} Se continuar, faça uma semana leve: ${series} séries por exercício, com cerca de ${reducaoPct}% menos carga.`);
  }
  if (tendencia !== null && tendencia < -1 && semana > 4) {
    alertas.push('A perda está acima de 1 kg por semana. Vale conferir a alimentação com médico ou nutricionista.');
  }

  return {
    semana, de, ate: hoje,
    fase: faseAcademia(plano, semana).nome,
    academia: { feitos: diasDistintos([...treinos.filter((t) => t.series.length), ...marcados('academia')]), meta: diasCom((d) => d.tipo === 'academia') },
    corda: { feitos: diasDistintos([...cordas, ...marcados('corda')]), meta: metaCorda, fase: corda, semana: semanaCorda },
    caminhadaMin: caminhadas.reduce((n, c) => n + c.minutos, 0),
    caminhadaMeta: metaDeCaminhada(plano, semana, semanaCorda),
    caminhadasSemTempo: marcados('caminhada').filter((f) => !caminhadas.some((c) => c.data === f.data)).length,
    peso: pesos.length ? { data: pesos.at(-1).data, kg: pesos.at(-1).kg } : null,
    tendenciaKgPorSemana: tendencia,
    // Com dor nos últimos 7 dias, nenhuma carga sobe.
    cargas: dorRecente(progresso, hoje) ? [] : exercicios(plano)
      .map((e) => sugestaoDeCarga(plano, progresso.treinos, e.id, semana))
      .filter((s) => s?.acao === 'aumentar'),
    alertas,
  };
}

/** Limites aceitos nos campos do perfil. */
export const LIMITES = { alturaCm: [100, 250], pesoKg: [30, 350], cinturaCm: [40, 250], mesDaMeta: [1, 60], cargaKg: [0, 1000], reps: [1, 200], segundos: [1, 3600] };

const semanasAte = (meses) => (meses * 52) / 12;

/** Uma meta não pode pedir perda acima de 1 kg por semana. */
export function metaSegura(pesoInicialKg, meta) {
  return pesoInicialKg - meta.minKg <= semanasAte(meta.mes);
}

/** O que dá para pedir dentro do limite: o menor peso até o mês ou o primeiro mês em que o peso cabe. */
export const menorPesoAte = (pesoInicialKg, mes) => Math.ceil((pesoInicialKg - semanasAte(mes)) * 10) / 10;
export const mesesParaChegar = (pesoInicialKg, kg) => Math.max(1, Math.ceil(((pesoInicialKg - kg) * 12) / 52));

/** Quantos kg por semana a meta pede; negativo é ganhar. */
export const ritmoDaMeta = (pesoInicialKg, kg, mes) => (pesoInicialKg - kg) / semanasAte(mes);

/** Lembrar da cópia de segurança quando a última, ou o primeiro registro, passou do prazo. */
export function precisaDeCopia(progresso, ultimaCopia, hoje, prazoDias = 7) {
  const datas = COLECOES.flatMap((nome) => progresso[nome] ?? []).map((r) => r.atualizadoEm.slice(0, 10)).sort();
  if (!datas.length) return false;
  return diasEntre(ultimaCopia ?? datas[0], hoje) > prazoDias;
}

const quando = (r) => (r?.atualizadoEm ? Date.parse(r.atualizadoEm) : 0);

const perfilVazio = (p) => !p || (!p.dataInicio && !p.alturaCm && !p.pesoInicialKg);
const perfilMuda = (local, importado) =>
  !perfilVazio(importado) && (perfilVazio(local) || quando(importado) > quando(local));

/** O que a importação vai fazer, para mostrar antes de gravar. */
export function mudancas(local, importado) {
  const iguais = JSON.stringify(local.perfil) === JSON.stringify(importado.perfil);
  const saida = {
    perfil: perfilMuda(local.perfil, importado.perfil) ? 'muda' : iguais || perfilVazio(importado.perfil) ? 'igual' : 'mantido',
    novos: {}, alterados: {}, excluidos: {}, total: 0,
  };
  for (const nome of COLECOES) {
    const atuais = new Map((local[nome] ?? []).map((r) => [r.id, r]));
    const contar = { novos: 0, alterados: 0, excluidos: 0 };
    for (const r of importado[nome] ?? []) {
      const atual = atuais.get(r.id);
      if (atual && quando(r) <= quando(atual)) continue;
      contar[r.excluido ? 'excluidos' : atual ? 'alterados' : 'novos']++;
      saida.total++;
    }
    for (const tipo of Object.keys(contar)) saida[tipo][nome] = contar[tipo];
  }
  return saida;
}

/** Junta dois históricos pelo id; em conflito, no perfil também, vale o que foi alterado por último. */
export function juntar(local, importado) {
  const saida = { ...local, perfil: perfilMuda(local.perfil, importado.perfil) ? importado.perfil : local.perfil };
  for (const nome of COLECOES) {
    const mapa = new Map((local[nome] ?? []).map((r) => [r.id, r]));
    for (const r of importado[nome] ?? []) {
      const atual = mapa.get(r.id);
      if (!atual || quando(r) > quando(atual)) mapa.set(r.id, r);
    }
    saida[nome] = [...mapa.values()].sort(porData);
  }
  return saida;
}

/** O que `junto` tem de novo em relação a `base`: serve para gravar no aparelho e para enviar à conta. */
export function novidades(junto, base) {
  const saida = perfilMuda(base.perfil, junto.perfil) ? [{ colecao: 'perfil', dados: junto.perfil }] : [];
  for (const colecao of COLECOES) {
    const atuais = new Map((base[colecao] ?? []).map((r) => [r.id, r]));
    for (const dados of junto[colecao] ?? []) {
      const atual = atuais.get(dados.id);
      if (!atual || quando(dados) > quando(atual)) saida.push({ colecao, dados });
    }
  }
  return saida;
}

const BLOCOS = ['principal', 'dupla', 'final'];

/** O problema de um plano próprio, ou `true`. */
function conferirPlano({ semana, treinos, fases, caminhada, permitidos, corda }, conhecidos) {
  const letras = Object.keys(treinos ?? {});
  if (!letras.length || !letras.every((l) => LETRAS.includes(l))) return 'treinos precisam ser de A a E';
  const blocoDe = new Map();
  for (const lista of Object.values(treinos)) {
    if (!Array.isArray(lista) || !lista.length) return 'treino sem exercícios';
    for (const e of lista) {
      if (!conhecidos.has(e?.id)) return `exercício desconhecido: ${e?.id}`;
      if (!BLOCOS.includes(e.bloco)) return `bloco desconhecido: ${e.bloco}`;
      // A sugestão de carga é por exercício: dois blocos dariam duas faixas de repetições.
      if ((blocoDe.get(e.id) ?? e.bloco) !== e.bloco) return `exercício em blocos diferentes: ${e.id}`;
      blocoDe.set(e.id, e.bloco);
    }
  }
  const diaCerto = (d) => (d?.tipo === 'academia' ? letras.includes(d.treino) : ['corda', 'caminhada', 'descanso'].includes(d?.tipo));
  if (!DIAS.every((dia) => diaCerto(semana?.[dia]))) return 'semana precisa dos sete dias, com treinos do plano';
  if (corda !== undefined && !(['preparo', 'entrada', 'completa'].includes(corda?.etapa) && dataValida(corda.desde))) return 'corda inválida';
  if (permitidos !== undefined && !(Array.isArray(permitidos) && permitidos.every((id) => conhecidos.has(id)))) return 'permitidos precisam ser do catálogo';
  const positivo = (n) => Number.isInteger(n) && n > 0;
  // Sem buraco entre as fases e sem fim: toda semana precisa de uma.
  const seguidas = (lista) => Array.isArray(lista) && lista.length > 0 && lista.at(-1)?.ateSemana === null
    && lista.every((f, i) => f?.daSemana === (i ? lista[i - 1].ateSemana + 1 : 1) && (i === lista.length - 1 || f.ateSemana >= f.daSemana));
  if (caminhada !== undefined && !(seguidas(caminhada) && caminhada.every((f) => positivo(f.minutos)))) return 'caminhada inválida';
  if (fases === undefined) return true;
  const alvoCerto = (a) => positivo(a?.series) && positivo(a.repsMin) && positivo(a.repsMax) && a.repsMin <= a.repsMax
    && Array.isArray(a.descansoS) && a.descansoS.length === 2 && a.descansoS.every(positivo);
  // A exceção troca só parte do alvo; vale conferir o resultado, no bloco em que o exercício está.
  const excecoesCertas = (f) => f.excecoes === undefined || (f.excecoes !== null && typeof f.excecoes === 'object' && Object.entries(f.excecoes)
    .every(([id, e]) => conhecidos.has(id) && alvoCerto({ ...f.blocos[blocoDe.get(id) ?? 'final'], ...e })));
  return (seguidas(fases) && fases.every((f) => typeof f.nome === 'string' && BLOCOS.every((b) => alvoCerto(f.blocos?.[b])) && excecoesCertas(f)))
    || 'fases inválidas';
}

/** Devolve a lista de problemas; vazia quando o arquivo está correto. */
export function validar(plano, progresso) {
  const erros = [];
  const numero = (v, min, max) => typeof v === 'number' && v >= min && v <= max;
  const inteiro = (v, min, max) => Number.isInteger(v) && numero(v, min, max);
  if (progresso?.versao !== 1) erros.push('versao precisa ser 1');
  const perfil = progresso?.perfil;
  if (!perfil) return [...erros, 'falta o perfil'];
  // null é perfil ainda não preenchido; assim a cópia de segurança funciona desde o começo.
  if (perfil.alturaCm !== null && !numero(perfil.alturaCm, ...LIMITES.alturaCm)) erros.push('perfil.alturaCm fora do esperado');
  if (perfil.pesoInicialKg !== null && !numero(perfil.pesoInicialKg, ...LIMITES.pesoKg)) erros.push('perfil.pesoInicialKg fora do esperado');
  if (perfil.dataInicio !== null && !dataValida(perfil.dataInicio)) erros.push('perfil.dataInicio inválida (use AAAA-MM-DD ou null)');

  if (perfil.atualizadoEm && Number.isNaN(Date.parse(perfil.atualizadoEm))) erros.push('perfil.atualizadoEm inválido');
  const metaCerta = (m) => inteiro(m?.mes, ...LIMITES.mesDaMeta) && numero(m.minKg, ...LIMITES.pesoKg)
    && numero(m.maxKg, ...LIMITES.pesoKg) && m.minKg <= m.maxKg;
  if (perfil.metas !== undefined && !(Array.isArray(perfil.metas) && perfil.metas.every(metaCerta))) erros.push('perfil.metas precisa de mes, minKg e maxKg');

  const conhecidos = new Set(catalogo(plano).map((e) => e.id));
  const ids = new Set();
  // O treino pode ser de um plano que já mudou: recusar travaria a sincronização inteira.
  const treinoExiste = (letra) => LETRAS.includes(letra);
  const conferir = {
    pesos: (r) => numero(r.kg, ...LIMITES.pesoKg) || 'kg fora do esperado',
    cinturas: (r) => numero(r.cm, ...LIMITES.cinturaCm) || 'cm fora do esperado',
    caminhadas: (r) => numero(r.minutos, 1, 600) || 'minutos fora do esperado',
    cordas: (r) => (inteiro(r.repeticoes, 1, 100) && inteiro(r.pularS, 1, 3600) && inteiro(r.descansarS, 0, 3600)) || 'repeticoes, pularS ou descansarS inválidos',
    feitos: (r) => {
      if (r.tipo === 'corda' || r.tipo === 'caminhada') return true;
      if (r.tipo !== 'academia') return 'tipo precisa ser academia, corda ou caminhada';
      if (!treinoExiste(r.treino)) return 'treino precisa ser de A a E';
      return (Array.isArray(r.exercicios) && r.exercicios.every((e) => conhecidos.has(e))) || 'exercicios precisam ser do plano';
    },
    planos: (r) => conferirPlano(r, conhecidos),
    treinos: (r) => {
      if (!treinoExiste(r.treino)) return 'treino precisa ser de A a E';
      if (!Array.isArray(r.series) || !(r.series.length || r.dor || r.excluido)) return 'faltam as séries';
      for (const s of r.series) {
        if (!conhecidos.has(s?.exercicio)) return `exercício desconhecido: ${s?.exercicio}`;
        const medida = inteiro(s.reps, ...LIMITES.reps) || inteiro(s.segundos, ...LIMITES.segundos);
        if (!medida) return `série sem reps ou segundos: ${s.exercicio}`;
        if (s.kg !== undefined && !numero(s.kg, ...LIMITES.cargaKg)) return `kg inválido: ${s.exercicio}`;
      }
      return true;
    },
  };
  for (const nome of COLECOES) {
    if (OPCIONAIS.includes(nome) && progresso[nome] === undefined) continue;
    if (!Array.isArray(progresso[nome])) { erros.push(`falta a lista ${nome}`); continue; }
    progresso[nome].forEach((r, i) => {
      const onde = `${nome}[${i}]`;
      if (!r || typeof r !== 'object') { erros.push(`${onde}: registro inválido`); return; }
      // "perfil" é o id reservado da linha do perfil.
      if (typeof r.id !== 'string' || !r.id || r.id === 'perfil' || ids.has(r.id)) erros.push(`${onde}: id ausente, inválido ou repetido`);
      ids.add(r.id);
      if (!dataValida(r.data)) erros.push(`${onde}: data inválida`);
      if (Number.isNaN(Date.parse(r.atualizadoEm))) erros.push(`${onde}: atualizadoEm inválido`);
      if (r.dor && !(r.dor.local && inteiro(r.dor.nivel, 1, 10))) erros.push(`${onde}: dor precisa de local e nivel de 1 a 10`);
      const ok = conferir[nome](r);
      if (ok !== true) erros.push(`${onde}: ${ok}`);
    });
  }
  return erros;
}

/** Contagem antes do primeiro intervalo de corda. */
export const PREPARO_S = 5;

/** Em que ponto está a sessão de corda, pelo tempo decorrido; negativo é a contagem para começar. */
export function momentoDaCorda({ repeticoes, pularS, descansarS }, decorridoS) {
  const ciclo = pularS + descansarS;
  const restanteS = Math.max(0, repeticoes * ciclo - Math.max(0, decorridoS));
  if (decorridoS < 0) return { etapa: 'preparar', intervalo: 1, faltaS: -decorridoS, restanteS, feitos: 0 };
  if (restanteS === 0) return { etapa: 'fim', intervalo: repeticoes, faltaS: 0, restanteS, feitos: repeticoes };
  const completos = Math.floor(decorridoS / ciclo);
  const noCiclo = decorridoS - completos * ciclo;
  const pulando = noCiclo < pularS;
  return {
    etapa: pulando ? 'pular' : 'descansar',
    intervalo: completos + 1,
    faltaS: (pulando ? pularS : ciclo) - noCiclo,
    restanteS,
    feitos: completos + (pulando ? 0 : 1),
  };
}

/** Quando tocar cada sinal, em segundos a partir do primeiro pulo. */
export function sinaisDaCorda({ repeticoes, pularS, descansarS }) {
  const ciclo = pularS + descansarS;
  const sinais = Array.from({ length: repeticoes }, (_, i) => i * ciclo).flatMap((s) => [
    ...[3, 2, 1].map((n) => ({ s: s - n, tipo: 'contagem' })),
    { s, tipo: 'pular' },
    { s: s + pularS, tipo: 'descansar' },
  ]);
  return [...sinais, { s: repeticoes * ciclo, tipo: 'fim' }];
}

/** Contagem antes de segurar: dá para largar o celular e tomar a posição. Vale também para trocar de lado. */
export const POSICAO_S = 10;

/** Em que ponto está um exercício de tempo, como a prancha; negativo é a contagem para começar. Termina no máximo do plano. */
export function momentoDoTempo({ segundosMin, segundosMax }, decorridoS) {
  if (decorridoS < 0) return { etapa: 'preparar', faltaS: Math.ceil(-decorridoS), feitoS: 0 };
  const feitoS = Math.min(segundosMax, Math.floor(decorridoS));
  return { etapa: feitoS === segundosMax ? 'fim' : feitoS >= segundosMin ? 'cumprida' : 'segurar', faltaS: segundosMax - feitoS, feitoS };
}

/** Quando tocar cada sinal do exercício de tempo, em segundos a partir do começo. */
export function sinaisDoTempo({ segundosMin, segundosMax }) {
  return [
    ...[3, 2, 1].map((n) => ({ s: -n, tipo: 'contagem' })),
    { s: 0, tipo: 'comecar' },
    ...(segundosMin < segundosMax ? [{ s: segundosMin, tipo: 'meta' }] : []),
    { s: segundosMax, tipo: 'fim' },
  ];
}

/** O que foi feito em cada dia, do mais novo para o mais antigo. Dias sem nada não aparecem. */
export function historico(progresso, hoje) {
  const colecoes = ['treinos', 'feitos', 'cordas', 'caminhadas'];
  const [treinos, feitos, cordas, caminhadas] = colecoes.map((c) => ativos(progresso[c] ?? []).filter((r) => r.data <= hoje));
  const datas = [...new Set([...treinos, ...feitos, ...cordas, ...caminhadas].map((r) => r.data))].sort().reverse();
  const doDia = (lista, data) => lista.filter((r) => r.data === data);
  const somar = (lista, valor) => lista.reduce((n, r) => n + valor(r), 0);

  return datas.map((data) => {
    const marcas = doDia(feitos, data);
    const marcados = marcas.filter((f) => f.tipo === 'academia');
    const letras = [...new Set([...doDia(treinos, data), ...marcados].map((r) => r.treino))].sort();
    const academia = letras.map((treino) => {
      const series = doDia(treinos, data).filter((t) => t.treino === treino).flatMap((t) => t.series);
      const nomes = marcados.filter((f) => f.treino === treino).flatMap((f) => f.exercicios ?? []);
      return { tipo: 'academia', treino, exercicios: new Set([...nomes, ...series.map((s) => s.exercicio)]).size, series: series.length };
    }).filter((a) => a.exercicios > 0);
    const pulos = doDia(cordas, data);
    const passeios = doDia(caminhadas, data);
    const houve = (tipo, lista) => lista.length > 0 || marcas.some((f) => f.tipo === tipo);
    return {
      data,
      itens: [
        ...academia,
        ...(houve('corda', pulos) ? [{ tipo: 'corda', intervalos: somar(pulos, (c) => c.repeticoes), segundos: somar(pulos, (c) => c.repeticoes * c.pularS) }] : []),
        ...(houve('caminhada', passeios) ? [{ tipo: 'caminhada', minutos: somar(passeios, (c) => c.minutos) }] : []),
      ],
    };
  }).filter((d) => d.itens.length > 0);
}

export const SENHA_MIN = 8;

/** Data do aviso de privacidade (src/telas/Privacidade.tsx). Mudar faz todos aceitarem de novo. */
export const VERSAO_DA_PRIVACIDADE = '2027-01-02';

export const perfilCompleto = ({ alturaCm, pesoInicialKg, dataInicio }) => Boolean(alturaCm && pesoInicialKg && dataInicio);

/**
 * O que mostrar ao abrir o site. `buscou`: os dados da conta já chegaram desde que a pessoa entrou.
 * O perfil e o plano só são pedidos depois disso, para quem já tem não preencher de novo.
 * `faltaAceitar`: a pessoa ainda não aceitou o aviso de privacidade atual.
 */
export function portaDeEntrada({ configurada, entrou, encerrada, buscou, buscando, trocandoSenha, faltaAceitar, perfil, escolheuPlano }) {
  if (trocandoSenha) return 'nova-senha';
  if (configurada && !entrou) return 'login';
  if (configurada && faltaAceitar && !encerrada) return 'privacidade';
  const completo = perfilCompleto(perfil);
  if (completo && escolheuPlano) return 'treinos';
  if (!configurada || buscou) return completo ? 'montador' : 'perfil';
  if (encerrada) return 'login';
  return buscando ? 'buscando' : 'sem-dados';
}
