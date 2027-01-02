import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as R from '../nucleo/regras.mjs';
import { conversa, montar, proximaEtapa } from '../nucleo/montador.mjs';

const ler = (nome) => JSON.parse(readFileSync(new URL(`../dados/${nome}`, import.meta.url), 'utf8'));
const padrao = ler('plano.json');
const m = ler('montador.json');
const guias = ler('exercicios.json').exercicios;
const catalogo = R.catalogo(padrao);
const porId = new Map(catalogo.map((e) => [e.id, e]));
const em = '2027-01-04T12:00:00Z';

const subconjuntos = (lista) => lista.reduce((todos, x) => [...todos, ...todos.map((s) => [...s, x])], [[]]);

/** Anda por todos os caminhos da conversa, até o plano ou o bloqueio. */
function* caminhos(corpo, respostas = {}) {
  const { proxima, bloqueio } = conversa(m, respostas, corpo);
  if (!proxima) { yield { respostas, bloqueio }; return; }
  const ids = proxima.opcoes.map((o) => o.id);
  for (const valor of proxima.varias ? subconjuntos(ids) : ids) yield* caminhos(corpo, { ...respostas, [proxima.id]: valor });
}
// IMC de cerca de 16, 23, 33 e 42: abaixo do indicado, sem limite, com entrada gradual e acima dela.
const TODOS = [50, 70, 100, 130].map((pesoKg) => ({ alturaCm: 175, pesoKg })).flatMap((corpo) => [...caminhos(corpo)].map((c) => ({ ...c, corpo })));
const PLANOS = TODOS.filter((c) => !c.bloqueio).map((c) => ({ ...c, ...montar(m, catalogo, c.respostas, { ...c.corpo, semana: 1, data: '2027-01-04' }) }));
/** Uma falha só, com as respostas que a causaram. */
const todos = (lista, certo, nome) => {
  const ruim = lista.find((c) => !certo(c));
  assert.equal(ruim, undefined, ruim && `${nome}: ${JSON.stringify(ruim.respostas)} ${ruim.corpo?.pesoKg} ${JSON.stringify(ruim.plano?.treinos)}`);
};
const usados = (c) => Object.values(c.plano.treinos).flat().map((e) => e.id);
const temCorda = (c) => Object.values(c.plano.semana).some((d) => d.tipo === 'corda' || d.aquecerComCorda);
const leve = ({ respostas: r }) => r.idade === 'idoso' || r.sintomas === 'sim' || r.condicoes === 'sim' || r.dor.length > 0;

const MOVIMENTOS = {
  joelho: ['leg-press', 'agachamento', 'agachamento-cadeira', 'avanco', 'cadeira-extensora'],
  quadril: ['elevacao-pelvica', 'terra-romeno', 'terra-romeno-halteres', 'ponte', 'cadeira-flexora'],
  empurrar: ['supino-halteres', 'supino-inclinado', 'desenvolvimento', 'flexao', 'flexao-apoio'],
  puxar: ['puxada-frente', 'remada-baixa', 'remada-maquina', 'remada-halter', 'remada-elastico'],
};

test('todo caminho termina, e todo plano é aceito pelo site', () => {
  assert.ok(PLANOS.length > 5000, `${PLANOS.length} planos`);
  const perfil = { alturaCm: 175, pesoInicialKg: 80, dataInicio: '2027-01-04', atualizadoEm: em };
  const vazio = { versao: 1, perfil, pesos: [], cinturas: [], treinos: [], cordas: [], caminhadas: [] };
  const vistos = new Set();
  for (const c of PLANOS) {
    const texto = JSON.stringify(c.plano);
    if (vistos.has(texto)) continue;
    vistos.add(texto);
    assert.deepEqual(R.validar(padrao, { ...vazio, planos: [{ id: 'p', data: '2027-01-04', atualizadoEm: em, ...c.plano }] }), [], JSON.stringify(c.respostas));
  }
});

test('cada movimento é treinado em pelo menos 2 dias por semana', () => {
  for (const [nome, ids] of Object.entries(MOVIMENTOS)) {
    const dias = (c) => Object.values(c.plano.treinos).filter((t) => t.some((e) => ids.includes(e.id))).length;
    const semPuxar = ({ respostas: r }) => nome === 'puxar' && r.local === 'casa' && !r.equipamento.length;
    todos(PLANOS, (c) => (semPuxar(c) ? dias(c) === 0 && c.avisos.includes(m.avisos.semPuxar) : dias(c) >= 2), nome);
  }
});

test('de 2 a 5 dias, com folga para cada parte do corpo e um dia inteiro de descanso', () => {
  todos(PLANOS, (c) => {
    const { pergunta } = conversa(m, c.respostas, c.corpo).passos.find((p) => p.pergunta.id === 'dias') ?? {};
    if (c.respostas.idade === 'idoso') return !pergunta;
    const { local, equipamento } = c.respostas;
    return pergunta.opcoes.map((o) => o.id).join() === (leve(c) || (local === 'casa' && !equipamento.includes('halteres')) ? '2,3' : '2,3,4,5');
  }, 'opções');
  todos(PLANOS, (c) => Object.values(c.plano.semana).some((d) => d.tipo === 'descanso'), 'descanso');
  // Em dias seguidos, nenhum dos quatro movimentos se repete, contando o domingo com a segunda.
  todos(PLANOS, (c) => {
    const dias = Object.values(c.plano.semana).map((d) => (d.tipo === 'academia' ? c.plano.treinos[d.treino].map((e) => e.id) : []));
    return dias.every((hoje, i) => Object.values(MOVIMENTOS).every((ids) => ![hoje, dias[(i + 1) % 7]].every((t) => t.some((id) => ids.includes(id)))));
  }, 'folga');
});

test('o volume por movimento fica entre 4 e 12 séries por semana', () => {
  const depois = (c) => c.plano.fases.at(-1).blocos;
  for (const [nome, ids] of Object.entries(MOVIMENTOS)) {
    const series = (c) => Object.values(c.plano.treinos).flat().filter((e) => ids.includes(e.id)).reduce((n, e) => n + depois(c)[e.bloco].series, 0);
    todos(PLANOS, (c) => series(c) === 0 || (series(c) >= 4 && series(c) <= 12), nome);
  }
});

test('bíceps e tríceps têm exercício próprio em 2 dias por semana, depois dos principais', () => {
  const doMovimento = (nome) => (e) => porId.get(e.id).movimento === nome;
  for (const nome of ['biceps', 'triceps']) {
    todos(PLANOS.filter((c) => c.respostas.local === 'academia'), (c) => {
      const treinos = Object.values(c.plano.treinos);
      const dias = treinos.filter((t) => t.some(doMovimento(nome))).length;
      return dias >= (c.respostas.idade === 'idoso' ? 1 : 2) && treinos.flat().filter(doMovimento(nome)).every((e) => e.bloco === 'final');
    }, nome);
  }
});

test('treinos têm de 4 a 7 exercícios, sem repetir, com guia', () => {
  todos(PLANOS, (c) => Object.values(c.plano.treinos).every((t) => t.length >= 4 && t.length <= 7 && new Set(t.map((e) => e.id)).size === t.length), 'tamanho');
  for (const id of new Set(PLANOS.flatMap(usados))) assert.ok(guias[id]?.passos.length && guias[id].imagens.length, id);
});

test('em casa, só entra o que a pessoa tem', () => {
  todos(PLANOS.filter((c) => c.respostas.local === 'casa'),
    (c) => usados(c).every((id) => porId.get(id).casa?.every((x) => c.respostas.equipamento.includes(x))), 'equipamento');
});

test('dor, idade, peso e falta de prática tiram os exercícios da lista de evitados', () => {
  for (const motivo of ['joelho', 'ombro', 'lombar']) {
    todos(PLANOS.filter((c) => c.respostas.dor.includes(motivo)), (c) => !usados(c).some((id) => m.evitar[motivo].includes(id)), motivo);
  }
  todos(PLANOS.filter((c) => c.respostas.experiencia === 'comecando'), (c) => !usados(c).some((id) => m.evitar.comecando.includes(id)), 'comecando');
  todos(PLANOS.filter((c) => c.respostas.idade === 'idoso'), (c) => !usados(c).some((id) => m.evitar.idoso.includes(id)), 'idoso');
  // Mudar o nome de um exercício no catálogo não pode desligar a proteção em silêncio.
  for (const id of [...Object.values(m.evitar).flat(), ...Object.values(m.padroes).flatMap((p) => Object.values(p).flat(2))]) assert.ok(porId.has(id), id);
});

test('nenhuma troca traz de volta o que foi evitado nem quebra o plano', () => {
  const vistos = new Set();
  let trocas = 0;
  for (const c of PLANOS) {
    const chave = JSON.stringify([c.plano.treinos, c.plano.permitidos]);
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    const p = comPlano({ planos: R.trocarPlano([], '2027-01-04', c.plano, em) });
    const proibidos = c.respostas.dor.flatMap((d) => m.evitar[d]);
    for (const [letra, lista] of Object.entries(c.plano.treinos)) {
      for (const { id } of lista) {
        for (const o of R.opcoesDeTroca(padrao, p, '2027-01-04', letra, id)) {
          trocas++;
          assert.ok(!proibidos.includes(o.id), o.id);
          if (c.respostas.local === 'casa') assert.ok(o.casa?.every((x) => c.respostas.equipamento.includes(x)), o.id);
          const novo = R.trocarExercicio(padrao, p, '2027-01-04', letra, id, o.id, false, em);
          assert.deepEqual(R.validar(padrao, { ...p, planos: novo }), []);
        }
      }
    }
  }
  assert.ok(trocas > 1000, `${trocas} trocas`);
});

const imcDe = ({ corpo }) => corpo.pesoKg / (corpo.alturaCm / 100) ** 2;

test('corda no começo só é recomendada sem dor, sem restrição, antes dos 65 e com IMC abaixo de 30', () => {
  todos(PLANOS, (c) => {
    const { opcoes } = conversa(m, c.respostas, c.corpo).passos.find((p) => p.pergunta.id === 'corda').pergunta;
    const certas = !leve(c) && imcDe(c) < 30 ? 'sim,nao' : !leve(c) && imcDe(c) < 40 ? 'gradual,nao,quero' : 'nao,quero';
    return opcoes.map((o) => o.id).join() === certas;
  }, 'opções');
  // A tabela da corda e a caminhada que a acompanha contam com 4 dias.
  todos(PLANOS.filter(temCorda), (c) => !c.plano.caminhada && Object.values(c.plano.semana).filter((d) => d.tipo === 'corda' || d.aquecerComCorda).length === 4, '4 dias');
  todos(PLANOS.filter((c) => !temCorda(c)), (c) => c.plano.caminhada.at(-1).minutos >= 150 && c.plano.caminhada.at(-1).minutos <= 300, 'caminhada');
});

test('quem quer corda sem ser o recomendado vê os motivos e só recebe a corda se confirmar', () => {
  const contra = PLANOS.filter((c) => c.respostas.corda === 'quero');
  assert.ok(contra.length);
  const { motivos } = m.perguntas.avisoCorda;
  todos(contra, (c) => {
    const { pergunta } = conversa(m, c.respostas, c.corpo).passos.at(-1);
    const r = c.respostas;
    const certos = [r.dor.length && 'dor', (r.sintomas === 'sim' || r.condicoes === 'sim') && 'liberado', r.idade === 'idoso' && 'idoso', imcDe(c) >= 30 && 'semImpacto'].filter(Boolean);
    return pergunta.id === 'avisoCorda' && certos.length > 0 && pergunta.itens.join() === certos.map((id) => motivos[id]).join();
  }, 'motivos');
  todos(PLANOS, (c) => temCorda(c) === (c.respostas.corda === 'sim' || (c.respostas.corda === 'quero' && c.respostas.avisoCorda === 'sim')), 'corda');
  todos(PLANOS, (c) => c.avisos.includes(m.avisos.cordaContra) === (c.respostas.corda === 'quero' && c.respostas.avisoCorda === 'sim'), 'aviso');
  // A confirmação que sobrou de antes não vale para outra escolha.
  const plano = montar(m, catalogo, { ...BASE, dor: ['joelho'], alerta: 'nao', corda: 'nao', avisoCorda: 'sim' }, { ...CORPO, semana: 1, data: '2027-01-04' });
  assert.ok(!temCorda(plano));
});

test('65 ou mais: equilíbrio em 3 dias por semana', () => {
  todos(PLANOS.filter((c) => c.respostas.idade === 'idoso'), (c) => Object.values(c.plano.treinos).filter((t) => t.some((e) => e.id === 'equilibrio')).length === 3, 'equilíbrio');
});

test('quem precisa de cuidado nunca recebe menos de 10 repetições com carga', () => {
  todos(PLANOS.filter(leve), (c) => c.plano.fases[0].nome === 'Início leve' && c.plano.fases.every((f) => Object.values(c.plano.treinos).flat()
    .every((e) => porId.get(e.id).cargaOpcional || R.alvoDoExercicio(f, e).repsMin >= 10)), 'leve');
  todos(PLANOS.filter((c) => !leve(c) && c.respostas.experiencia === 'comecando'), (c) => c.plano.fases[0].nome === 'Adaptação', 'adaptação');
});

test('menor de idade, gestação e sinal sem avaliação param a conversa', () => {
  const parou = (certo, titulo) => {
    const lista = TODOS.filter((c) => certo(c.respostas));
    assert.ok(lista.length);
    todos(lista, (c) => c.bloqueio === m.bloqueios[titulo], titulo);
  };
  parou((r) => r.idade === 'menor', 'menor');
  parou((r) => r.gestacao === 'sim', 'gestacao');
  parou((r) => r.liberacao === 'nao', 'liberacao');
  parou((r) => r.avaliacaoDor === 'nao', 'alerta');
  todos(PLANOS, ({ respostas: r }) => !(r.sintomas === 'sim' || r.condicoes === 'sim') || r.liberacao === 'sim', 'sem liberação');
  todos(PLANOS, ({ respostas: r }) => r.alerta !== 'sim' || r.avaliacaoDor === 'sim', 'sem avaliação');
});

test('sem indicação de emagrecer, o plano é de saúde', () => {
  const baixo = PLANOS.filter((c) => c.corpo.pesoKg === 50 && c.respostas.objetivo === 'emagrecer');
  assert.ok(baixo.length);
  todos(baixo, (c) => c.avisos.includes(m.avisos.pesoBaixo) && !c.avisos.includes(m.avisos.emagrecer) && !c.plano.fases.some((f) => f.nome === 'Emagrecimento'), 'peso baixo');
});

const CORPO = { alturaCm: 175, pesoKg: 78 };
const BASE = {
  idade: 'adulto', sintomas: 'nao', condicoes: 'nao', gestacao: 'nao', objetivo: 'emagrecer', experiencia: 'comecando', dor: [],
  local: 'academia', dias: '3', corda: 'nao',
};

test('trocar uma resposta mantém as outras e volta a perguntar só o que deixou de valer', () => {
  const cinco = { ...BASE, experiencia: 'treina', dias: '5' };
  assert.equal(conversa(m, cinco, CORPO).proxima, null);
  assert.equal(conversa(m, { ...cinco, dor: ['joelho'], alerta: 'nao' }, CORPO).proxima.id, 'dias');
  assert.equal(conversa(m, { ...cinco, dor: ['joelho'] }, CORPO).proxima.id, 'alerta');
  assert.equal(conversa(m, { ...cinco, local: 'casa' }, CORPO).proxima.id, 'equipamento');
  // Uma resposta antiga de uma pergunta que saiu não pesa no plano.
  const antes = montar(m, catalogo, BASE, { ...CORPO, semana: 1 });
  assert.deepEqual(montar(m, catalogo, { ...BASE, equipamento: ['halteres'], alerta: 'sim', avaliacaoDor: 'sim', liberacao: 'sim' }, { ...CORPO, semana: 1 }), antes);
});

test('refeito no meio do ano, a adaptação e a caminhada começam na semana do plano', () => {
  const { plano } = montar(m, catalogo, BASE, { ...CORPO, semana: 20 });
  assert.deepEqual(plano.fases.map((f) => [f.daSemana, f.ateSemana]), [[1, 23], [24, null]]);
  assert.deepEqual(plano.caminhada.slice(0, 2).map((f) => [f.daSemana, f.ateSemana, f.minutos]), [[1, 21, 60], [22, 23, 90]]);
});

const comPlano = (extra) => ({
  versao: 1, perfil: { alturaCm: 175, pesoInicialKg: 80, dataInicio: '2027-01-04', atualizadoEm: em }, pesos: [], cinturas: [], treinos: [], cordas: [], caminhadas: [], ...extra,
});

test('sem corda, a meta de caminhada vem do plano e não some com o tempo', () => {
  const { plano } = montar(m, catalogo, BASE, { ...CORPO, semana: 1 });
  const p = comPlano({ planos: R.trocarPlano([], '2027-01-04', plano, em) });
  assert.equal(R.resumoDaSemana(padrao, p, '2027-01-05').caminhadaMeta, 60);
  assert.equal(R.resumoDaSemana(padrao, p, '2027-12-28').caminhadaMeta, 200);
  assert.equal(R.resumoDaSemana(padrao, p, '2027-01-05').corda.meta, 0);
  assert.equal(R.resumoDaSemana(padrao, comPlano({}), '2027-01-05').caminhadaMeta, padrao.corda.fases[0].caminhadaMin);
});

test('um plano novo retira os que começariam depois e mantém os de antes', () => {
  const plano = { semana: padrao.semana, treinos: {} };
  const antes = R.trocarPlano([], '2027-02-01', plano, em);
  const futuro = R.trocarPlano(antes, '2027-03-08', plano, em);
  assert.equal(futuro.length, 1);
  const agora = R.trocarPlano([...antes, ...futuro], '2027-03-03', plano, '2027-03-03T10:00:00Z');
  assert.deepEqual(agora.map((p) => [p.id, Boolean(p.excluido)]), [['plano-2027-03-03', false], ['plano-2027-03-08', true]]);
  // No mesmo dia, o novo ocupa o lugar do anterior, mesmo excluído.
  assert.equal(R.trocarPlano([{ ...antes[0], excluido: true }], '2027-02-01', plano, em)[0].excluido, undefined);
  assert.equal(R.jaEscolheuPlano(comPlano({})), false);
  assert.equal(R.jaEscolheuPlano(comPlano({ planos: antes })), true);
  assert.equal(R.jaEscolheuPlano(comPlano({ planos: [{ ...antes[0], excluido: true }] })), false);
});

test('sem peso, o topo da faixa em todas as séries sugere uma forma mais difícil', () => {
  const { plano } = montar(m, catalogo, { ...BASE, local: 'casa', equipamento: [] }, { ...CORPO, semana: 1 });
  const dia = R.planoDoDia(padrao, comPlano({ planos: R.trocarPlano([], '2027-01-04', plano, em) }), '2027-01-06');
  const feito = (reps, extra) => [{ id: 't', data: '2027-01-04', treino: 'A', atualizadoEm: em, series: reps.map((r) => ({ exercicio: 'flexao-apoio', reps: r })), ...extra }];
  const dica = (treinos) => R.sugestaoSemCarga(dia, treinos, 'flexao-apoio', 1);
  assert.equal(dica(feito([15, 15])), porId.get('flexao-apoio').maisDificil);
  assert.equal(dica(feito([15, 14])), null);
  assert.equal(dica(feito([15])), null);
  assert.equal(dica(feito([15, 15], { dor: { local: 'Ombro', nivel: 3 } })), null);
  assert.equal(dica([]), null);
});

test('a entrada gradual só aparece sem cuidado especial, com IMC de 30 a menos de 40, e começa só com caminhada', () => {
  const lista = PLANOS.filter((c) => c.plano.corda);
  assert.ok(lista.length);
  todos(lista, (c) => !leve(c) && imcDe(c) >= 30 && imcDe(c) < 40 && !temCorda(c) && c.plano.corda.etapa === 'preparo' && c.avisos.includes(m.avisos.entradaCorda), 'entrada');
  todos(PLANOS.filter((c) => c.respostas.corda === 'gradual'), (c) => c.plano.corda, 'gradual');
});

const GRADUAL = { ...BASE, corda: 'gradual' };
const comecar = (dias = '3') => {
  const { plano } = montar(m, catalogo, { ...GRADUAL, dias, experiencia: dias >= '4' ? 'treina' : 'comecando' }, { alturaCm: 175, pesoKg: 98, semana: 1, data: '2027-01-04' });
  return comPlano({ planos: R.trocarPlano([], '2027-01-04', plano, em) });
};
const andar = (semanas, minutos = 120, de = '2027-01-04') => Array.from({ length: semanas }, (_, i) => {
  const data = R.somarDias(de, i * 7);
  return { id: `caminhada-${data}`, data, minutos, atualizadoEm: em };
});
const pular = (semanas, de, dias = [2, 5]) => Array.from({ length: semanas }, (_, i) => dias.map((d) => {
  const data = R.somarDias(de, i * 7 + d);
  return { id: `feito-${data}-corda`, data, tipo: 'corda', atualizadoEm: em };
})).flat();
const passar = (p, hoje) => {
  const { data, plano } = proximaEtapa(m, padrao, p, hoje);
  return { ...p, planos: R.juntar(p, { ...comPlano({}), planos: R.trocarPlano(p.planos, data, plano, '2027-03-01T10:00:00Z') }).planos };
};

test('do preparo para a corda: 8 semanas, caminhada mantida e sem dor', () => {
  const p = { ...comecar(), caminhadas: andar(8) };
  const pronto = (x, hoje = '2027-03-01') => R.entradaNaCorda(padrao, x, hoje).pronto;
  assert.equal(pronto(p, '2027-02-28'), false);
  assert.equal(pronto(p), true);
  assert.equal(pronto({ ...p, caminhadas: andar(8, 60) }), false);
  assert.equal(pronto({ ...p, caminhadas: andar(4) }), false);
  const dor = (data) => ({ ...p, feitos: [{ id: 'd', data, tipo: 'caminhada', dor: { local: 'Joelho', nivel: 3 }, atualizadoEm: em }] });
  assert.equal(pronto(dor('2027-02-10')), false);
  assert.equal(pronto(dor('2027-01-20')), true);
  assert.equal(proximaEtapa(m, padrao, dor('2027-02-10'), '2027-03-01'), null);
  assert.equal(R.entradaNaCorda(padrao, comPlano({}), '2027-03-01'), null);
});

test('a entrada pula 2 dias, sobe devagar, volta com dor e termina no plano com corda completo', () => {
  for (const dias of ['2', '3', '4', '5']) {
    const base = { ...comecar(dias), caminhadas: andar(30) };
    const p = passar(base, '2027-03-01');
    assert.deepEqual(R.validar(padrao, p), []);
    assert.equal(R.entradaNaCorda(padrao, p, '2027-03-01').marcada, '2027-03-08');
    assert.equal(proximaEtapa(m, padrao, p, '2027-03-01'), null);
    const plano = R.planoDoDia(padrao, p, '2027-03-08');
    assert.deepEqual(plano.academia.treinos, R.planoDoDia(padrao, p, '2027-03-01').academia.treinos);
    assert.equal(Object.values(plano.semana).filter((d) => d.tipo === 'corda' || d.aquecerComCorda).length, 2);
    assert.equal(R.faseCorda(plano, R.semanaDaCorda(plano, p, '2027-03-10')).pularS, 10);
    assert.ok(R.resumoDaSemana(padrao, p, '2027-03-10').caminhadaMeta >= 150);
    // Pulos de antes da etapa não adiantam a corda.
    assert.equal(R.semanaDaCorda(plano, { ...p, feitos: pular(8, '2027-01-04') }, '2027-03-10'), 1);
    // Sem pular, não avança: só a data não basta.
    assert.equal(R.entradaNaCorda(padrao, p, '2027-06-01').pronto, false);

    const fez = { ...p, feitos: pular(10, '2027-03-08') };
    assert.equal(R.entradaNaCorda(padrao, fez, '2027-05-10').pronto, false);
    assert.equal(R.entradaNaCorda(padrao, fez, '2027-05-17').pronto, true);
    const comDor = { ...fez, feitos: fez.feitos.map((f) => (f.data === '2027-05-15' ? { ...f, dor: { local: 'Canela', nivel: 4 } } : f)) };
    assert.equal(R.entradaNaCorda(padrao, comDor, '2027-05-17').pronto, false);
    assert.ok(R.entradaNaCorda(padrao, comDor, '2027-05-17').semanas < 9);

    const fim = passar(fez, '2027-05-17');
    assert.deepEqual(R.validar(padrao, fim), []);
    const completo = R.planoDoDia(padrao, fim, '2027-05-24');
    assert.equal(R.semanaDaCorda(completo, fim, '2027-05-24'), 1);
    assert.equal(R.faseCorda(completo, 1).pularS, padrao.corda.fases[0].pularS);
    assert.equal(R.resumoDaSemana(padrao, fim, '2027-05-24').corda.meta, 4);
    assert.equal(R.metaDeCaminhada(completo, 60, 49), 0);
    assert.equal(R.entradaNaCorda(padrao, fim, '2027-05-24'), null);
  }
});

test('a previsão da corda bate com o dia em que ela é liberada', () => {
  const ver = (x, hoje) => R.entradaNaCorda(padrao, x, hoje);
  const dor = (data) => [{ id: 'd', data, tipo: 'caminhada', dor: { local: 'Joelho', nivel: 3 }, atualizadoEm: em }];
  // Seguindo o plano desde o começo: libera depois de 8 semanas e começa na segunda seguinte.
  assert.equal(ver({ ...comecar(), caminhadas: andar(1) }, '2027-01-06').previsao, '2027-03-08');
  // Dor recente empurra para 4 semanas depois dela.
  const doeu = { ...comecar(), caminhadas: andar(30), feitos: dor('2027-02-20') };
  assert.equal(ver(doeu, '2027-02-22').previsao, '2027-03-22');
  assert.deepEqual(['2027-03-19', '2027-03-20'].map((d) => ver(doeu, d).pronto), [false, true]);
  // Quem parou de andar precisa de 3 semanas boas a partir de agora.
  assert.equal(ver({ ...comecar(), caminhadas: [] }, '2027-03-01').previsao, '2027-03-29');
  // No dia em que libera, a previsão é a data que o botão oferece.
  const p = { ...comecar(), caminhadas: andar(8) };
  assert.equal(ver(p, '2027-03-01').previsao, proximaEtapa(m, padrao, p, '2027-03-01').data);
  // Já marcada: vale a data marcada.
  const leve = passar({ ...comecar(), caminhadas: andar(30) }, '2027-03-01');
  assert.equal(ver(leve, '2027-03-01').previsao, '2027-03-08');
  // Na corda leve, prevê o plano completo e recua quando faltam semanas de pulo.
  assert.equal(ver(leve, '2027-03-09').previsao, '2027-05-24');
  assert.equal(ver({ ...leve, feitos: pular(10, '2027-03-08') }, '2027-05-17').previsao, '2027-05-24');
  assert.ok(ver(leve, '2027-04-05').previsao > '2027-05-24');
  // Seguindo o plano, a previsão feita no começo não muda no caminho e é cumprida.
  for (let d = '2027-01-04'; d < '2027-03-01'; d = R.somarDias(d, 1)) {
    const ate = { ...comecar(), caminhadas: andar(9).filter((c) => c.data <= d) };
    assert.equal(ver(ate, d).previsao, '2027-03-08', d);
  }
});

test('o tempo no ar da entrada só cresce e fica abaixo do começo do plano com corda', () => {
  const noAr = padrao.corda.entrada.fases.map((f) => f.pularS * f.repeticoes[1] * f.diasPorSemana);
  assert.ok(noAr.every((s, i) => !i || s > noAr[i - 1]));
  const f = padrao.corda.fases[0];
  assert.ok(noAr.at(-1) < f.pularS * (f.repeticoes[1] + f.antesDoTreino) * 2);
});

test('uma troca só para hoje, no domingo, não fica presa na etapa seguinte', () => {
  const p = { ...comecar(), caminhadas: andar(9) };
  const [{ id }] = R.planoDoDia(padrao, p, '2027-03-07').academia.treinos.A;
  const para = R.opcoesDeTroca(padrao, p, '2027-03-07', 'A', id)[0].id;
  const trocado = { ...p, planos: [...p.planos, ...R.trocarExercicio(padrao, p, '2027-03-07', 'A', id, para, true, em)] };
  assert.equal(proximaEtapa(m, padrao, trocado, '2027-03-07').plano.treinos.A[0].id, id);
});

test('o plano original tem 4 dias de academia, a mesma dose de corda e folga para as pernas', () => {
  const proprio = R.originalRefeito(padrao);
  const planos = [{ id: 'plano-2027-01-04', data: '2027-01-04', ...proprio, atualizadoEm: '2027-01-01T00:00:00.000Z' }];
  const vazio = Object.fromEntries(['pesos', 'cinturas', 'treinos', 'cordas', 'caminhadas', 'feitos'].map((c) => [c, []]));
  const progresso = { versao: 1, ...vazio, perfil: { alturaCm: 175, pesoInicialKg: 80, dataInicio: '2027-01-04' }, planos };
  assert.deepEqual(R.validar(padrao, progresso), []);
  const plano = R.planoDoDia(padrao, progresso, '2027-01-04');
  assert.deepEqual([plano.corda, plano.caminhada, plano.academia.fases], [padrao.corda, padrao.caminhada, padrao.academia.fases]);

  const semana = Object.values(proprio.semana);
  const dose = (dias) => [dias.filter((d) => d.aquecerComCorda).length, dias.filter((d) => d.tipo === 'corda').length];
  assert.deepEqual(dose(semana), dose(Object.values(padrao.semana)));
  assert.deepEqual(semana.filter((d) => d.tipo === 'academia').map((d) => d.treino), ['A', 'B', 'C', 'D']);

  // O histórico de carga continua: os exercícios principais e das duplas são os mesmos, uma vez cada, no mesmo bloco.
  const base = (treinos) => Object.values(treinos).flat().filter((e) => e.bloco !== 'final').map((e) => `${e.id} ${e.bloco}`).sort();
  assert.deepEqual(base(proprio.treinos), base(padrao.academia.treinos));

  const noDia = semana.map((d) => (d.treino ? plano.academia.treinos[d.treino] : []));
  for (const movimento of ['joelho', 'quadril', 'empurrar', 'puxar', 'centro']) {
    const tem = noDia.map((t) => t.some((e) => e.movimento === movimento));
    assert.equal(tem.filter(Boolean).length, 2, movimento);
    assert.ok(tem.every((sim, i) => !sim || !tem[(i + 1) % 7]), `${movimento} em dias seguidos`);
  }
  // Terça é de costas e bíceps; sexta, de peito, ombro e tríceps. O outro grupo fica com um exercício, para uma falta não zerar a semana.
  const quantos = (treino) => ['puxar', 'biceps', 'empurrar', 'triceps'].map((m) => plano.academia.treinos[treino].filter((e) => e.movimento === m).length);
  assert.deepEqual([quantos('B'), quantos('D')], [[2, 2, 1, 0], [1, 0, 3, 2]]);
  for (const fase of plano.academia.fases) {
    assert.deepEqual(Object.values(plano.academia.treinos).map((t) => t.reduce((n, e) => n + R.alvoDoExercicio(fase, e).series, 0)), [13, 13, 11, 15]);
    for (const movimento of ['joelho', 'quadril', 'empurrar', 'puxar']) {
      const series = noDia.flat().filter((e) => e.movimento === movimento && !e.alvo).reduce((n, e) => n + R.alvoDoExercicio(fase, e).series, 0);
      assert.equal(series, 9, movimento);
    }
  }

  semana.forEach((d, i) => {
    const amanha = semana[(i + 1) % 7];
    const pulaEm = (n) => { const x = semana[(i + n) % 7]; return x.tipo === 'corda' || !!x.aquecerComCorda; };
    if (noDia[i].some((e) => e.perna || e.movimento === 'panturrilha')) assert.notEqual(amanha.tipo, 'corda', 'perna na véspera da sessão de corda');
    assert.ok(!(pulaEm(0) && pulaEm(1) && pulaEm(2)), 'três dias seguidos de impacto');
  });
});
