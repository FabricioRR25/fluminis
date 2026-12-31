import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as R from '../nucleo/regras.mjs';
import { conversa, montar } from '../nucleo/montador.mjs';

const ler = (nome) => JSON.parse(readFileSync(new URL(`../dados/${nome}`, import.meta.url), 'utf8'));
const padrao = ler('plano.json');
const m = ler('montador.json');
const guias = ler('exercicios.json').exercicios;
const catalogo = R.catalogo(padrao);
const porId = new Map(catalogo.map((e) => [e.id, e]));
const em = '2027-01-04T12:00:00Z';

const subconjuntos = (lista) => lista.reduce((todos, x) => [...todos, ...todos.map((s) => [...s, x])], [[]]);

/** Anda por todos os caminhos da conversa, até o plano ou o bloqueio. */
function* caminhos(alturaCm, respostas = {}) {
  const { proxima, bloqueio } = conversa(m, respostas, alturaCm);
  if (!proxima) { yield { respostas, bloqueio }; return; }
  const ids = proxima.opcoes.map((o) => o.id);
  for (const valor of proxima.varias ? subconjuntos(ids) : ids) yield* caminhos(alturaCm, { ...respostas, [proxima.id]: valor });
}
const TODOS = [150, 175, 200].flatMap((alturaCm) => [...caminhos(alturaCm)].map((c) => ({ ...c, alturaCm })));
const PLANOS = TODOS.filter((c) => !c.bloqueio).map((c) => ({ ...c, ...montar(m, catalogo, c.respostas, { alturaCm: c.alturaCm, semana: 1 }) }));
/** Uma falha só, com as respostas que a causaram. */
const todos = (lista, certo, nome) => {
  const ruim = lista.find((c) => !certo(c));
  assert.equal(ruim, undefined, ruim && `${nome}: ${JSON.stringify(ruim.respostas)} ${ruim.alturaCm} ${JSON.stringify(ruim.plano?.treinos)}`);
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

test('o volume por movimento fica entre 4 e 12 séries por semana', () => {
  const depois = (c) => c.plano.fases.at(-1).blocos;
  for (const [nome, ids] of Object.entries(MOVIMENTOS)) {
    const series = (c) => Object.values(c.plano.treinos).flat().filter((e) => ids.includes(e.id)).reduce((n, e) => n + depois(c)[e.bloco].series, 0);
    todos(PLANOS, (c) => series(c) === 0 || (series(c) >= 4 && series(c) <= 12), nome);
  }
});

test('treinos têm de 4 a 6 exercícios, sem repetir, com guia', () => {
  todos(PLANOS, (c) => Object.values(c.plano.treinos).every((t) => t.length >= 4 && t.length <= 6 && new Set(t.map((e) => e.id)).size === t.length), 'tamanho');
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

test('corda só sem dor, sem restrição, antes dos 65 e abaixo do limite de peso para a altura', () => {
  todos(PLANOS.filter(temCorda), (c) => {
    const { ate } = m.perguntas.peso.opcoes.find((o) => o.id === c.respostas.peso);
    return !leve(c) && c.respostas.corda === 'sim' && ate !== null && ate / (c.alturaCm / 100) ** 2 < 30;
  }, 'corda');
  assert.ok(PLANOS.some(temCorda));
  // A tabela da corda e a caminhada que a acompanha contam com 4 dias.
  todos(PLANOS.filter(temCorda), (c) => !c.plano.caminhada && Object.values(c.plano.semana).filter((d) => d.tipo === 'corda' || d.aquecerComCorda).length === 4, '4 dias');
  todos(PLANOS.filter((c) => !temCorda(c)), (c) => c.plano.caminhada.at(-1).minutos >= 150 && c.plano.caminhada.at(-1).minutos <= 300, 'caminhada');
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
  const baixo = PLANOS.filter((c) => c.alturaCm === 200 && c.respostas.peso === '60' && c.respostas.objetivo === 'emagrecer');
  assert.ok(baixo.length);
  todos(baixo, (c) => c.avisos.includes(m.avisos.pesoBaixo) && !c.avisos.includes(m.avisos.emagrecer) && !c.plano.fases.some((f) => f.nome === 'Emagrecimento'), 'peso baixo');
});

const BASE = {
  idade: 'adulto', sintomas: 'nao', condicoes: 'nao', gestacao: 'nao', objetivo: 'emagrecer', experiencia: 'comecando', peso: '80', dor: [],
  local: 'academia', dias: '3', corda: 'nao',
};

test('trocar uma resposta mantém as outras e volta a perguntar só o que deixou de valer', () => {
  const quatro = { ...BASE, experiencia: 'treina', dias: '4' };
  assert.equal(conversa(m, quatro, 175).proxima, null);
  assert.equal(conversa(m, { ...quatro, experiencia: 'comecando' }, 175).proxima.id, 'dias');
  assert.equal(conversa(m, { ...quatro, dor: ['joelho'] }, 175).proxima.id, 'alerta');
  assert.equal(conversa(m, { ...quatro, local: 'casa' }, 175).proxima.id, 'equipamento');
  // Uma resposta antiga de uma pergunta que saiu não pesa no plano.
  const antes = montar(m, catalogo, BASE, { alturaCm: 175, semana: 1 });
  assert.deepEqual(montar(m, catalogo, { ...BASE, equipamento: ['halteres'], alerta: 'sim', avaliacaoDor: 'sim', liberacao: 'sim' }, { alturaCm: 175, semana: 1 }), antes);
});

test('refeito no meio do ano, a adaptação e a caminhada começam na semana do plano', () => {
  const { plano } = montar(m, catalogo, BASE, { alturaCm: 175, semana: 20 });
  assert.deepEqual(plano.fases.map((f) => [f.daSemana, f.ateSemana]), [[1, 23], [24, null]]);
  assert.deepEqual(plano.caminhada.slice(0, 2).map((f) => [f.daSemana, f.ateSemana, f.minutos]), [[1, 21, 60], [22, 23, 90]]);
});

const comPlano = (extra) => ({
  versao: 1, perfil: { alturaCm: 175, pesoInicialKg: 80, dataInicio: '2027-01-04', atualizadoEm: em }, pesos: [], cinturas: [], treinos: [], cordas: [], caminhadas: [], ...extra,
});

test('sem corda, a meta de caminhada vem do plano e não some com o tempo', () => {
  const { plano } = montar(m, catalogo, BASE, { alturaCm: 175, semana: 1 });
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
  const { plano } = montar(m, catalogo, { ...BASE, local: 'casa', equipamento: [] }, { alturaCm: 175, semana: 1 });
  const dia = R.planoDoDia(padrao, comPlano({ planos: R.trocarPlano([], '2027-01-04', plano, em) }), '2027-01-06');
  const feito = (reps, extra) => [{ id: 't', data: '2027-01-04', treino: 'A', atualizadoEm: em, series: reps.map((r) => ({ exercicio: 'flexao-apoio', reps: r })), ...extra }];
  const dica = (treinos) => R.sugestaoSemCarga(dia, treinos, 'flexao-apoio', 1);
  assert.equal(dica(feito([15, 15])), porId.get('flexao-apoio').maisDificil);
  assert.equal(dica(feito([15, 14])), null);
  assert.equal(dica(feito([15])), null);
  assert.equal(dica(feito([15, 15], { dor: { local: 'Ombro', nivel: 3 } })), null);
  assert.equal(dica([]), null);
});
