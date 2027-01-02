import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import * as R from '../nucleo/regras.mjs';

const ler = (nome) => JSON.parse(readFileSync(new URL(`../dados/${nome}`, import.meta.url), 'utf8'));
const plano = ler('plano.json');
const exemplo = ler('exemplo.json');
const INICIO = '2027-01-04';
const em = '2027-01-01T12:00:00Z';
const treino = (data, exercicio, kg, reps, extra = {}) => ({
  id: `${data}-${exercicio}`, data, treino: 'A', atualizadoEm: em,
  series: reps.map((r) => ({ exercicio, kg, reps: r })), ...extra,
});

test('semanas contam de segunda a domingo', () => {
  assert.equal(R.semanaDoPrograma(INICIO, '2027-01-03'), 0);
  assert.equal(R.semanaDoPrograma(INICIO, '2027-01-10'), 1);
  assert.equal(R.semanaDoPrograma(INICIO, '2027-01-11'), 2);
  assert.equal(R.semanaDoPrograma('2027-01-06', '2027-01-11'), 2);
});

test('fases não deixam buraco nem se sobrepõem', () => {
  for (const fases of [plano.academia.fases, plano.corda.fases]) {
    for (let s = 1; s <= 60; s++) {
      assert.equal(fases.filter((f) => s >= f.daSemana && (f.ateSemana === null || s <= f.ateSemana)).length, 1);
    }
  }
});

test('dias de corda da agenda batem com a meta de cada fase', () => {
  for (let s = 1; s <= 20; s++) {
    let dias = 0;
    for (let d = 0; d < 7; d++) {
      const a = R.atividadeDoDia(plano, INICIO, R.somarDias(INICIO, (s - 1) * 7 + d));
      if (a.tipo === 'corda' || a.aquecerComCorda) dias++;
    }
    assert.equal(dias, R.faseCorda(plano, s).diasPorSemana, `semana ${s}`);
  }
});

test('corda na segunda, quarta, quinta e sábado: nunca três dias seguidos', () => {
  const temCorda = (d) => {
    const a = R.atividadeDoDia(plano, INICIO, R.somarDias(INICIO, d));
    return a.tipo === 'corda' || a.aquecerComCorda === true;
  };
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map(temCorda), [true, false, true, true, false, true, false]);
});

test('corda antes do treino não troca o treino do dia nem conta como exercício', () => {
  const quarta = '2027-01-06';
  const p = vazio();
  p.feitos = [R.alternarFeito(undefined, quarta, { tipo: 'corda' }, null, em)];
  const ver = (escolha) => R.situacaoDoDia(plano, p, quarta, escolha);
  assert.deepEqual([ver().atividade.treino, ver().situacao], ['B', 'nada']);
  assert.equal(ver({ tipo: 'academia', treino: 'B' }).atividade.aquecerComCorda, true);
  assert.equal(ver({ tipo: 'academia', treino: 'A' }).atividade.aquecerComCorda, undefined);
  p.treinos = [treino(quarta, 'agachamento', 20, [12], { treino: 'B' })];
  assert.deepEqual([ver().atividade.treino, ver().situacao], ['B', 'parte']);
  assert.equal(R.resumoDaSemana(plano, p, quarta).corda.feitos, 1);
});

test('carga só aumenta com todas as séries no topo da faixa', () => {
  const s = (reps, extra) => R.sugestaoDeCarga(plano, [treino('2027-02-08', 'supino-halteres', 100, reps, extra)], 'supino-halteres', 6);
  assert.deepEqual([s([8, 8, 8]).deKg, s([8, 8, 8]).ateKg], [102, 105]);
  assert.equal(s([8, 8, 7]).acao, 'manter');
  assert.equal(s([8, 8]).acao, 'manter');
  assert.equal(s([8, 8, 8], { dor: { local: 'joelho', nivel: 3 } }).acao, 'manter');
});

test('na adaptação a faixa é de 10 a 12', () => {
  assert.equal(R.sugestaoDeCarga(plano, [treino('2027-01-04', 'leg-press', 100, [10, 10, 10])], 'leg-press', 1).acao, 'manter');
});

const semanaDe = (n, dia = 0) => R.somarDias(INICIO, (n - 1) * 7 + dia);

test('estagnação compara 3 semanas com as 3 anteriores; mais repetições é evolução', () => {
  const montar = (repsFinais, faltas = []) => ['leg-press', 'supino-halteres'].flatMap((e) => [6, 7, 8, 9, 10, 11]
    .filter((s) => !faltas.includes(s)).map((s) => treino(semanaDe(s), e, 50, s === 11 ? repsFinais : [6, 6, 6])));
  const ver = (...a) => R.estagnacao(plano, montar(...a), semanaDe(11, 6));
  assert.equal(ver([6, 6, 6]).estagnado, true);
  assert.equal(ver([7, 7, 7]).estagnado, false);
  assert.equal(ver([6, 6, 6], [10]).estagnado, true, 'uma falta ainda permite avaliar');
  assert.equal(ver([6, 6, 6], [9, 10]).avaliados, 0);
});

test('estagnação só mexe na corda quando a maioria parada é de perna', () => {
  const alerta = (ids) => {
    const p = { ...vazio(), treinos: ids.flatMap((e) => [10, 11, 12, 13, 14, 15].map((s) => treino(semanaDe(s), e, 50, [6, 6, 6]))) };
    p.cordas = sessoes(1, 14);
    return R.resumoDaSemana(plano, p, semanaDe(15, 6)).alertas.find((a) => a.startsWith('Sem evolução'));
  };
  assert.match(alerta(['leg-press', 'agachamento']), /tire a corda de um dos dias/);
  assert.doesNotMatch(alerta(['supino-halteres', 'puxada-frente']), /corda/);
  assert.match(alerta(['supino-halteres', 'puxada-frente']), /semana leve: 2 séries/);
});

test('com sobra no topo, ou em exercício de perna, a carga pode subir até 10%', () => {
  const s = (id, reps, semana = 5) => R.sugestaoDeCarga(plano, [treino('2027-01-29', id, 100, reps)], id, semana);
  assert.deepEqual([s('supino-halteres', [12, 12, 12]).ateKg, s('supino-halteres', [12, 12, 12]).comSobra], [110, true]);
  assert.deepEqual([s('supino-halteres', [10, 10, 9]).ateKg, s('supino-halteres', [10, 10, 9]).comSobra], [105, false]);
  assert.equal(s('leg-press', [8, 8, 8]).ateKg, 110);
  assert.equal(s('panturrilha', [15, 15]).ateKg, 105);
});

test('terra romeno fica em 8 a 10 na fase de força', () => {
  const s = (reps) => R.sugestaoDeCarga(plano, [treino('2027-02-12', 'terra-romeno', 50, reps)], 'terra-romeno', 7);
  assert.equal(s([8, 8, 8]).acao, 'manter');
  assert.equal(s([10, 10, 10]).acao, 'aumentar');
  assert.equal(R.valoresDaSerie(plano, 'terra-romeno', 5, [], null).reps, 8);
});

/** Três dias de corda por semana, o mínimo para avançar. */
function sessoes(de, ate, dias = [0, 2, 3]) {
  const lista = [];
  for (let s = de; s <= ate; s++) {
    for (const d of dias) lista.push({ id: `c-${s}-${d}`, data: semanaDe(s, d), repeticoes: 6, pularS: 20, descansarS: 40, atualizadoEm: em });
  }
  return lista;
}
const semanaDaCorda = (p, data, hoje) => R.semanaDaCorda(plano, { ...vazio(), ...p }, data, hoje);

test('corda avança uma semana só depois de 3 dias pulados e sem dor', () => {
  assert.equal(semanaDaCorda({ cordas: sessoes(1, 6) }, semanaDe(7)), 7);
  assert.equal(semanaDaCorda({ cordas: [...sessoes(1, 3), ...sessoes(4, 4, [0, 2]), ...sessoes(5, 6)] }, semanaDe(7)), 6);
  assert.equal(semanaDaCorda({}, R.somarDias(INICIO, -1)), 0);
  const marcas = [0, 2, 3].map((d) => ({ id: `f${d}`, data: semanaDe(1, d), tipo: 'corda', atualizadoEm: em }));
  assert.equal(semanaDaCorda({ feitos: marcas }, semanaDe(2)), 2, 'marcação também conta');
});

test('corda volta uma fase depois de dor, e não de novo se a pessoa parou de pular', () => {
  const dor = (s) => ({ id: `d${s}`, data: semanaDe(s), tipo: 'caminhada', dor: { local: 'canela', nivel: 3 }, atualizadoEm: em });
  const base = { cordas: sessoes(1, 9), feitos: [dor(9)] };
  assert.equal(semanaDaCorda({ ...base }, semanaDe(9, 6)), 9, 'a semana em curso não muda no meio');
  assert.equal(semanaDaCorda({ ...base }, semanaDe(10)), 7);
  assert.equal(semanaDaCorda({ ...base, feitos: [dor(9), dor(10)] }, semanaDe(11)), 7);
  assert.equal(semanaDaCorda({ cordas: sessoes(1, 1), feitos: [dor(1)] }, semanaDe(2)), 1);
});

test('corda volta uma fase com 2 semanas parada e duas com 4', () => {
  const parada = (n) => semanaDaCorda({ cordas: sessoes(1, 13) }, semanaDe(14 + n));
  assert.deepEqual([0, 1, 2, 3, 4, 7].map(parada), [14, 14, 11, 11, 9, 9]);
});

test('dias futuros supõem o plano seguido', () => {
  const p = { ...vazio(), cordas: sessoes(1, 2) };
  assert.equal(R.semanaDaCorda(plano, p, semanaDe(11), semanaDe(3)), 11);
});

test('progressão da corda: sobe pouco por vez, sem saltos no total nem no tempo seguido', () => {
  const { fases } = plano.corda;
  const minutos = (f, i = 0) => ((2 * f.antesDoTreino + 2 * f.repeticoes[i]) * f.pularS) / 60;
  assert.ok(minutos(fases[0]) <= 5);
  fases.slice(1).forEach((f, i) => {
    const antes = fases[i];
    assert.ok(minutos(f) >= minutos(antes) && minutos(f) <= minutos(antes) * 1.2501, `total na semana ${f.daSemana}`);
    assert.ok(f.pularS <= antes.pularS * 1.5, `tempo seguido na semana ${f.daSemana}`);
  });
});

test('caminhada completa o aeróbico até a corda substituir tudo', () => {
  const total = (f) => {
    const vezes = 2 * f.antesDoTreino + 2 * f.repeticoes[0];
    // Corda é intensa e conta em dobro; marcha antes e depois soma 20 min por semana.
    return 2 * (vezes * (f.pularS + f.descansarS)) / 60 + 20 + f.caminhadaMin;
  };
  const { fases } = plano.corda;
  for (const f of fases.slice(1)) assert.ok(total(f) >= 140 && total(f) <= 165, `semana ${f.daSemana}: ${total(f)}`);
  assert.equal(fases.at(-1).caminhadaMin, 0);
  for (const f of fases) assert.equal(f.caminhadaMin % plano.caminhada.blocoMin, 0);
});

test('caminhada soma em blocos no dia, sem trocar o treino', () => {
  let p = vazio();
  const andar = (min, data = INICIO) => {
    const r = R.somarCaminhada(p.caminhadas, data, min, em);
    if (r) p = { ...p, caminhadas: [...p.caminhadas.filter((c) => c.id !== r.id), r] };
  };
  andar(10); andar(10); andar(10, '2027-01-10'); andar(10, '2027-01-11');
  assert.deepEqual(R.minutosDeCaminhada(p, INICIO), { semana: 30, dia: 20 });
  assert.equal(R.situacaoDoDia(plano, p, INICIO).atividade.treino, 'A');
  assert.equal(R.resumoDaSemana(plano, p, '2027-01-10').caminhadaMeta, 70);
  andar(-10); andar(-10);
  assert.equal(p.caminhadas.find((c) => c.data === INICIO).excluido, true);
  assert.equal(R.somarCaminhada(p.caminhadas, INICIO, -10, em), null);
  assert.deepEqual(R.validar(plano, { ...semNada(), caminhadas: p.caminhadas }), []);
  andar(10);
  assert.deepEqual(R.minutosDeCaminhada(p, INICIO), { semana: 20, dia: 10 });
});

test('corda antes do treino é curta e não sobe na semana em que a carga muda', () => {
  for (const f of plano.corda.fases) {
    assert.ok(f.antesDoTreino * (f.pularS + f.descansarS) <= 360, `semana ${f.daSemana}`);
    assert.ok(f.antesDoTreino < f.repeticoes[0]);
  }
  for (const { daSemana } of plano.academia.fases.slice(1)) {
    assert.equal(R.faseCorda(plano, daSemana), R.faseCorda(plano, daSemana - 1));
  }
});

test('tendência de peso', () => {
  const p = (data, kg) => ({ id: data, data, kg, atualizadoEm: em });
  const t = R.tendenciaDePeso([p('2027-02-01', 112), p('2027-02-08', 111.5), p('2027-02-15', 111)], '2027-02-15');
  assert.ok(Math.abs(t + 0.5) < 1e-9);
  assert.equal(R.tendenciaDePeso([p('2027-02-01', 112), p('2027-02-08', 111)], '2027-02-15'), null);
});

test('dor gera alerta', () => {
  const p = structuredClone(exemplo);
  p.cordas.push({ id: 'dor', data: '2027-02-13', repeticoes: 5, pularS: 30, descansarS: 30, dor: { local: 'canela', nivel: 4 }, atualizadoEm: em });
  assert.ok(R.resumoDaSemana(plano, p, '2027-02-14').alertas.some((a) => a.includes('canela')));
});

test('juntar mantém o registro mais novo, inclusive exclusões', () => {
  const vazio = { pesos: [], cinturas: [], treinos: [], cordas: [], caminhadas: [] };
  const a = { ...vazio, pesos: [{ id: '1', data: '2027-01-04', kg: 100, atualizadoEm: '2027-01-04T10:00:00Z' }] };
  const b = { ...vazio, pesos: [{ id: '1', data: '2027-01-04', kg: 100, excluido: true, atualizadoEm: '2027-01-05T10:00:00Z' }] };
  assert.equal(R.juntar(a, b).pesos[0].excluido, true);
  assert.equal(R.juntar(b, a).pesos[0].excluido, true);
});

test('validação aceita o exemplo e aponta erros', () => {
  assert.deepEqual(R.validar(plano, exemplo), []);
  const ruim = structuredClone(exemplo);
  ruim.pesos[0].kg = 1150;
  ruim.treinos[0].series[0].exercicio = 'supino-magico';
  ruim.pesos[1].data = '2027-02-31';
  assert.equal(R.validar(plano, ruim).length, 3);
});

test('juntar mantém o perfil mais novo', () => {
  const vazio = { pesos: [], cinturas: [], treinos: [], cordas: [], caminhadas: [] };
  const a = { ...vazio, perfil: { alturaCm: 175, atualizadoEm: null } };
  const b = { ...vazio, perfil: { alturaCm: 176, atualizadoEm: em } };
  assert.equal(R.juntar(a, b).perfil.alturaCm, 176);
  assert.equal(R.juntar(b, a).perfil.alturaCm, 176);
});

test('todo exercício do catálogo e a corda têm guia, imagens e vídeo ou busca', () => {
  const guia = ler('exercicios.json').exercicios;
  const ids = [...R.catalogo(plano).map((e) => e.id), 'corda'];
  assert.deepEqual(Object.keys(guia).sort(), ids.sort());
  for (const id of ids) {
    const g = guia[id];
    assert.ok(g.passos.length && g.erros.length && g.imagens.length, id);
    for (const i of g.imagens) assert.ok(existsSync(new URL(`../public/${i}`, import.meta.url)), i);
    if (g.video) assert.match(g.video.url, /^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/);
    assert.match(g.buscaDeVideo, /^https:\/\/www\.youtube\.com\/results\?/);
  }
});

const vazio = () => ({ perfil: { dataInicio: INICIO }, pesos: [], cinturas: [], treinos: [], cordas: [], caminhadas: [], feitos: [] });
const marcar = (p, data, exercicio = null) => {
  const atividade = R.atividadeDoDia(plano, INICIO, data);
  const id = R.idFeito(data, atividade.tipo);
  const novo = R.alternarFeito(p.feitos.find((f) => f.id === id), data, atividade, exercicio, em);
  return { ...p, feitos: [...p.feitos.filter((f) => f.id !== id), novo] };
};

test('dia de academia passa de nada para parte e feito, e desmarcar volta', () => {
  let p = vazio();
  const situacao = () => R.situacaoDoDia(plano, p, INICIO).situacao;
  assert.equal(situacao(), 'nada');
  const ids = plano.academia.treinos.A.map((e) => e.id);
  p = marcar(p, INICIO, ids[0]);
  assert.equal(situacao(), 'parte');
  for (const id of ids.slice(1)) p = marcar(p, INICIO, id);
  assert.equal(situacao(), 'feito');
  assert.equal(p.feitos.length, 1);
  for (const id of ids) p = marcar(p, INICIO, id);
  assert.equal(situacao(), 'nada');
  assert.equal(p.feitos[0].excluido, true);
  p = marcar(p, INICIO, ids[0]);
  assert.equal(situacao(), 'parte');
});

test('corda tem uma marcação só; descanso e antes do início não têm', () => {
  for (const data of ['2027-01-07', '2027-01-09']) {
    let p = marcar(vazio(), data);
    assert.equal(R.situacaoDoDia(plano, p, data).situacao, 'feito');
    p = marcar(p, data);
    assert.equal(R.situacaoDoDia(plano, p, data).situacao, 'nada');
  }
  assert.equal(R.podeMarcar(plano, INICIO, '2027-01-07', '2027-01-07'), true);
  assert.equal(R.podeMarcar(plano, INICIO, '2027-01-04', '2027-01-05'), true);
  assert.equal(R.podeMarcar(plano, INICIO, '2027-01-06', '2027-01-05'), false);
  assert.equal(R.podeMarcar(plano, INICIO, '2027-01-03', '2027-01-05'), false);
  assert.equal(R.podeMarcar(plano, INICIO, '2027-01-10', '2027-01-12'), false);
});

test('registros completos também aparecem como feitos', () => {
  for (const data of ['2027-01-04', '2027-01-07', '2027-01-09']) {
    assert.equal(R.situacaoDoDia(plano, exemplo, data).situacao, 'feito', data);
  }
});

test('marcações contam no resumo sem somar duas vezes', () => {
  let p = marcar(vazio(), '2027-01-04', 'leg-press');
  p = marcar(p, '2027-01-07');
  p.feitos.push(R.alternarFeito(undefined, '2027-01-09', { tipo: 'caminhada' }, null, em));
  p.cordas.push({ id: 'c', data: '2027-01-07', repeticoes: 6, pularS: 20, descansarS: 40, atualizadoEm: em });
  const r = R.resumoDaSemana(plano, p, '2027-01-10');
  assert.deepEqual([r.academia.feitos, r.corda.feitos, r.caminhadaMin, r.caminhadasSemTempo], [1, 1, 0, 1]);
});

test('validação e junção aceitam arquivos com e sem marcações', () => {
  const p = { ...structuredClone(exemplo), feitos: marcar(marcar(vazio(), '2027-01-04', 'prancha'), '2027-01-07').feitos };
  assert.deepEqual(R.validar(plano, p), []);
  assert.equal(R.juntar(exemplo, p).feitos.length, 2);
  assert.equal(R.juntar(p, exemplo).feitos.length, 2);
  p.feitos[0].exercicios = ['supino-magico'];
  p.feitos[1].tipo = 'natacao';
  assert.equal(R.validar(plano, p).length, 2);
});

test('o mês vira semanas completas, de segunda a domingo', () => {
  const jan = R.semanasDoMes('2027-01');
  assert.equal(jan[0][0], '2026-12-28');
  assert.equal(jan.at(-1)[6], '2027-01-31');
  assert.equal(R.semanasDoMes('2027-02').length, 4);
  assert.equal(R.semanasDoMes('2027-08').length, 6);
  assert.ok(jan.every((s) => s.length === 7));
  assert.deepEqual([R.somarMeses('2026-12', 1), R.somarMeses('2027-01', -1)], ['2027-01', '2026-12']);
});

const semNada = () => ({ versao: 1, perfil: { alturaCm: null, pesoInicialKg: null, dataInicio: null, metas: [], atualizadoEm: null }, pesos: [], cinturas: [], treinos: [], cordas: [], caminhadas: [], feitos: [] });

test('importar em um aparelho vazio traz tudo, e de novo não muda nada', () => {
  const antes = R.mudancas(semNada(), exemplo);
  assert.equal(antes.perfil, 'muda');
  assert.deepEqual([antes.novos.pesos, antes.novos.treinos, antes.total], [exemplo.pesos.length, exemplo.treinos.length,
    exemplo.pesos.length + exemplo.cinturas.length + exemplo.treinos.length + exemplo.cordas.length + exemplo.caminhadas.length]);
  const junto = R.juntar(semNada(), exemplo);
  assert.deepEqual(junto.perfil, exemplo.perfil);
  const depois = R.mudancas(junto, exemplo);
  assert.deepEqual([depois.perfil, depois.total], ['igual', 0]);
});

test('mudanças separam novos, alterados e excluídos, e avisam do perfil mantido', () => {
  const peso = (id, kg, dia, extra = {}) => ({ id, data: '2027-01-04', kg, atualizadoEm: `2027-01-${dia}T10:00:00Z`, ...extra });
  const local = { ...semNada(), perfil: { alturaCm: 175, atualizadoEm: em }, pesos: [peso('1', 100, '04'), peso('2', 99, '04'), peso('3', 98, '09')] };
  const vindo = { ...semNada(), perfil: { alturaCm: 170, atualizadoEm: null }, pesos: [peso('1', 101, '05'), peso('2', 99, '05', { excluido: true }), peso('3', 97, '05'), peso('4', 96, '05')] };
  const m = R.mudancas(local, vindo);
  assert.deepEqual([m.novos.pesos, m.alterados.pesos, m.excluidos.pesos, m.total, m.perfil], [1, 1, 1, 3, 'mantido']);
});

test('perfil pode estar incompleto, mas não errado', () => {
  assert.deepEqual(R.validar(plano, semNada()), []);
  const com = (perfil) => R.validar(plano, { ...semNada(), perfil: { ...semNada().perfil, ...perfil } }).length;
  assert.equal(com({ alturaCm: 1.75 }), 1);
  assert.equal(com({ metas: 'x' }), 1);
  assert.equal(com({ metas: [{ mes: 3, minKg: 96, maxKg: 94 }] }), 1);
  assert.equal(com({ metas: [{ mes: 3, minKg: 94, maxKg: 96 }] }), 0);
});

test('arquivo estranho vira erro, sem quebrar a validação', () => {
  for (const ruim of [null, 3, 'texto', [], {}, { versao: 1, perfil: 'x' }]) assert.ok(R.validar(plano, ruim).length, JSON.stringify(ruim));
  const base = semNada();
  for (const parte of [
    { pesos: [null] }, { pesos: [{ id: 'perfil', data: INICIO, kg: 90, atualizadoEm: em }] },
    { pesos: [{ id: 7, data: INICIO, kg: 90, atualizadoEm: em }] },
    { treinos: [{ id: 'a', data: INICIO, treino: 'A', series: [null], atualizadoEm: em }] },
    { treinos: [{ id: 'a', data: INICIO, treino: 'constructor', series: [{ exercicio: 'prancha', segundos: 9 }], atualizadoEm: em }] },
    { feitos: [{ id: 'a', data: INICIO, tipo: 'academia', treino: 'constructor', exercicios: [], atualizadoEm: em }] },
  ]) assert.equal(R.validar(plano, { ...base, ...parte }).length, 1, JSON.stringify(parte));
});

test('meta não passa de 1 kg por semana', () => {
  assert.equal(R.metaSegura(100, { mes: 3, minKg: 94, maxKg: 96 }), true);
  assert.equal(R.metaSegura(100, { mes: 3, minKg: 87, maxKg: 96 }), true);
  assert.equal(R.metaSegura(100, { mes: 3, minKg: 86, maxKg: 96 }), false);
});

test('lembrete de cópia depois de 7 dias da última, ou do primeiro registro', () => {
  const p = { ...semNada(), feitos: [{ id: 'f', data: INICIO, tipo: 'corda', atualizadoEm: '2027-01-05T12:00:00Z' }] };
  assert.equal(R.precisaDeCopia(semNada(), null, '2027-03-01'), false);
  assert.equal(R.precisaDeCopia(p, null, '2027-01-12'), false);
  assert.equal(R.precisaDeCopia(p, null, '2027-01-13'), true);
  assert.equal(R.precisaDeCopia(p, '2027-01-10', '2027-01-17'), false);
  assert.equal(R.precisaDeCopia(p, '2027-01-10', '2027-01-18'), true);
});

const serie = (exercicio, kg, reps) => ({ exercicio, kg, reps });

test('séries são salvas, corrigidas e excluídas no mesmo registro', () => {
  let t = R.salvarSerie(undefined, INICIO, 'A', serie('leg-press', 80, 12), null, em);
  assert.equal(t.id, R.idTreino(INICIO, 'A'));
  t = R.salvarSerie(t, INICIO, 'A', serie('leg-press', 80, 11), null, em);
  t = R.salvarSerie(t, INICIO, 'A', serie('leg-press', 82, 10), 0, em);
  assert.deepEqual(t.series.map((s) => s.reps), [10, 11]);
  t = R.removerSerie(t, 0, em);
  assert.deepEqual(t.series, [serie('leg-press', 80, 11)]);
  t = R.removerSerie(t, 0, em);
  assert.equal(t.excluido, true);
  assert.deepEqual(R.validar(plano, { ...semNada(), treinos: [t] }), []);
  t = R.salvarSerie(t, INICIO, 'A', serie('leg-press', 70, 9), null, em);
  assert.deepEqual([t.excluido, t.series.length], [undefined, 1]);
});

test('exercício fica feito com todas as séries da fase, ou pela marcação', () => {
  const p = vazio();
  const ver = () => R.situacaoDoDia(plano, p, INICIO);
  p.treinos = [treino(INICIO, 'leg-press', 80, [12, 12])];
  assert.deepEqual([ver().situacao, ver().feitos], ['parte', []]);
  p.treinos = [treino(INICIO, 'leg-press', 80, [12, 12, 12])];
  assert.deepEqual([ver().feitos, ver().porSeries], [['leg-press'], ['leg-press']]);
});

test('na dupla o descanso só vem depois dos dois exercícios', () => {
  const passo = (id, contagem, feitos = []) => R.proximoPasso(plano, 'A', 1, id, contagem, feitos);
  assert.deepEqual(passo('leg-press', { 'leg-press': 1 }), { descansoS: 90, proximo: 'leg-press' });
  assert.deepEqual(passo('leg-press', { 'leg-press': 3 }), { descansoS: 90, proximo: 'supino-halteres' });
  const base = { 'leg-press': 3, 'supino-halteres': 3 };
  assert.deepEqual(passo('remada-baixa', { ...base, 'remada-baixa': 1 }), { descansoS: 0, proximo: 'cadeira-flexora' });
  assert.deepEqual(passo('cadeira-flexora', { ...base, 'remada-baixa': 1, 'cadeira-flexora': 1 }), { descansoS: 60, proximo: 'remada-baixa' });
  assert.deepEqual(passo('remada-baixa', { ...base, 'remada-baixa': 1 }, ['cadeira-flexora']), { descansoS: 60, proximo: 'remada-baixa' });
  assert.deepEqual(passo('prancha', { ...base, 'remada-baixa': 3, 'cadeira-flexora': 3, prancha: 2 }), { descansoS: 0, proximo: null });
});

test('a série vem preenchida pela última vez, e pela carga de hoje quando ela muda', () => {
  const antes = [treino('2027-01-04', 'leg-press', 80, [12, 11, 10]), treino('2027-01-11', 'leg-press', 90, [12])];
  const ultima = R.ultimaVez(antes, 'leg-press', '2027-01-11');
  assert.equal(ultima.data, '2027-01-04');
  const dados = (hoje, u) => R.valoresDaSerie(plano, 'leg-press', 1, hoje, u);
  assert.deepEqual(dados([], ultima), { kg: 80, reps: 12 });
  assert.deepEqual(dados([serie('leg-press', 85, 12)], ultima), { kg: 85, reps: 11 });
  assert.deepEqual(dados([], null), { kg: null, reps: 10 });
  assert.deepEqual(R.valoresDaSerie(plano, 'prancha', 1, [], null), { segundos: 20 });
});

test('dor recente em qualquer registro impede sugerir aumento', () => {
  const dor = { local: 'joelho', nivel: 4 };
  const p = vazio();
  p.treinos = [treino('2027-01-04', 'leg-press', 80, [12, 12, 12])];
  assert.equal(R.resumoDaSemana(plano, p, '2027-01-06').cargas.length, 1);
  p.feitos = [{ id: 'f', data: '2027-01-05', tipo: 'corda', dor, atualizadoEm: em }];
  const r = R.resumoDaSemana(plano, p, '2027-01-06');
  assert.equal(r.cargas.length, 0);
  assert.ok(r.alertas[0].includes('joelho'));
  assert.equal(R.dorRecente(p, '2027-01-11').dor.local, 'joelho');
  assert.equal(R.dorRecente(p, '2027-01-12'), null);
  assert.equal(R.dorRecente(p, '2027-01-04'), null);
});

test('dor sem nenhuma série é aceita e não conta como treino feito', () => {
  const t = R.definirDor(R.novoTreino(INICIO, 'A'), { local: 'ombro', nivel: 2 }, em);
  const p = { ...vazio(), versao: 1, perfil: { ...semNada().perfil, dataInicio: INICIO }, treinos: [t] };
  assert.deepEqual(R.validar(plano, p), []);
  assert.equal(R.resumoDaSemana(plano, p, INICIO).academia.feitos, 0);
  assert.equal(R.definirDor(t, null, em).excluido, true);
  const com = R.salvarSerie(t, INICIO, 'A', serie('leg-press', 80, 12), null, em);
  assert.equal(com.dor.local, 'ombro');
  assert.equal(R.removerSerie(com, 0, em).excluido, undefined);
  assert.equal(R.definirDor(com, null, em).excluido, undefined);
});

test('o dia mostra o que foi feito quando não era o previsto', () => {
  const p = vazio();
  const tipo = (escolha) => R.situacaoDoDia(plano, p, INICIO, escolha).atividade;
  assert.equal(tipo().treino, 'A');
  assert.equal(tipo({ tipo: 'caminhada' }).tipo, 'caminhada');
  p.feitos = [R.alternarFeito(undefined, INICIO, { tipo: 'caminhada' }, null, em)];
  assert.deepEqual([tipo().tipo, R.situacaoDoDia(plano, p, INICIO).situacao], ['caminhada', 'feito']);
  p.treinos = [treino(INICIO, 'leg-press', 80, [12])];
  assert.equal(tipo().tipo, 'academia');
  const domingo = '2027-01-10';
  assert.equal(R.podeMarcar(plano, INICIO, domingo, domingo, { tipo: 'corda' }), true);
});

const corda = (semana, repeticoes) => {
  const { pularS, descansarS, repeticoes: [de] } = R.faseCorda(plano, semana);
  return { repeticoes: repeticoes ?? de, pularS, descansarS };
};

test('corda: cada momento da sessão sai do tempo decorrido', () => {
  const s = corda(1, 6);
  const em = (t) => { const { etapa, intervalo, faltaS, feitos } = R.momentoDaCorda(s, t); return [etapa, intervalo, faltaS, feitos]; };
  assert.deepEqual(em(-R.PREPARO_S), ['preparar', 1, 5, 0]);
  assert.deepEqual(em(0), ['pular', 1, 20, 0]);
  assert.deepEqual(em(19), ['pular', 1, 1, 0]);
  assert.deepEqual(em(20), ['descansar', 1, 40, 1]);
  assert.deepEqual(em(60), ['pular', 2, 20, 1]);
  assert.deepEqual(em(359), ['descansar', 6, 1, 6]);
  assert.deepEqual(em(360), ['fim', 6, 0, 6]);
  assert.deepEqual(em(90_000), ['fim', 6, 0, 6]);
});

test('corda: toda fase termina em repetições vezes pular mais descansar', () => {
  for (const { daSemana, repeticoes } of plano.corda.fases) {
    for (const n of repeticoes) {
      const s = corda(daSemana, n);
      const total = n * (s.pularS + s.descansarS);
      assert.equal(R.momentoDaCorda(s, total - 0.5).etapa, 'descansar');
      assert.equal(R.momentoDaCorda(s, total).etapa, 'fim');
      assert.equal(R.momentoDaCorda(s, 0).restanteS, total);
    }
  }
});

test('corda: os sinais tocam nas trocas, com contagem antes de pular', () => {
  const s = corda(1, 6);
  const sinais = R.sinaisDaCorda(s);
  const de = (tipo) => sinais.filter((x) => x.tipo === tipo).map((x) => x.s);
  assert.deepEqual(de('pular'), [0, 60, 120, 180, 240, 300]);
  assert.deepEqual(de('descansar'), [20, 80, 140, 200, 260, 320]);
  assert.deepEqual(de('contagem').slice(0, 6), [-3, -2, -1, 57, 58, 59]);
  assert.deepEqual(de('fim'), [360]);
  for (const x of sinais.filter((y) => y.tipo !== 'contagem')) assert.equal(R.momentoDaCorda(s, x.s).etapa, x.tipo);
});

test('a reta do peso tem a mesma inclinação da tendência', () => {
  const reta = R.retaDoPeso(exemplo.pesos, '2027-02-14');
  assert.equal(reta.kgPorSemana, R.tendenciaDePeso(exemplo.pesos, '2027-02-14'));
  assert.equal(reta.ate.data, '2027-02-08');
  const semanas = R.diasEntre(reta.de.data, reta.ate.data) / 7;
  assert.ok(Math.abs((reta.ate.kg - reta.de.kg) / semanas - reta.kgPorSemana) < 1e-9);
  assert.equal(R.retaDoPeso(exemplo.pesos.slice(0, 2), '2027-02-14'), null);
});

test('cintura por mês fica com a última medida de cada mês', () => {
  const c = (data, cm, extra) => ({ id: data, data, cm, atualizadoEm: em, ...extra });
  const lista = [c('2027-01-20', 108), c('2027-01-04', 109), c('2027-02-01', 106), c('2027-02-20', 90, { excluido: true }), c('2027-04-01', 100)];
  assert.deepEqual(R.cinturaPorMes(lista, '2027-03-01').map((x) => x.cm), [108, 106]);
});

test('evolução usa a maior carga do dia; sem carga, segundos ou repetições', () => {
  const t = (data, series, extra) => ({ id: data, data, treino: 'A', series, atualizadoEm: em, ...extra });
  const lista = [
    t('2027-01-11', [{ exercicio: 'leg-press', kg: 85, reps: 10 }, { exercicio: 'leg-press', kg: 82, reps: 12 }]),
    t('2027-01-04', [{ exercicio: 'leg-press', kg: 80, reps: 12 }, { exercicio: 'prancha', segundos: 20 }, { exercicio: 'prancha', segundos: 25 }]),
    t('2027-01-18', [{ exercicio: 'leg-press', kg: 200, reps: 1 }], { excluido: true }),
    t('2027-01-15', [{ exercicio: 'abdominal', reps: 12 }]),
  ];
  assert.deepEqual(R.evolucaoDoExercicio(lista, 'leg-press', '2027-02-01'), { unidade: 'kg', pontos: [{ data: '2027-01-04', valor: 80 }, { data: '2027-01-11', valor: 85 }] });
  assert.deepEqual(R.evolucaoDoExercicio(lista, 'prancha', '2027-02-01'), { unidade: 's', pontos: [{ data: '2027-01-04', valor: 25 }] });
  assert.equal(R.evolucaoDoExercicio(lista, 'abdominal', '2027-02-01').unidade, 'repetições');
  assert.deepEqual(R.evolucaoDoExercicio(lista, 'agachamento', '2027-02-01').pontos, []);
});

test('meta recusada: o peso e o prazo sugeridos cabem no limite, e um pouco além não', () => {
  for (const [inicial, kg, mes] of [[100, 80, 2], [82.5, 70, 1], [140, 90, 5], [100, 86.9, 3]]) {
    const cabe = (peso, prazo) => R.metaSegura(inicial, { mes: prazo, minKg: peso, maxKg: peso });
    assert.equal(cabe(kg, mes), false);
    const [menor, prazo] = [R.menorPesoAte(inicial, mes), R.mesesParaChegar(inicial, kg)];
    assert.ok(cabe(menor, mes) && !cabe(menor - 0.11, mes), `${inicial} em ${mes}`);
    assert.ok(cabe(kg, prazo) && !cabe(kg, prazo - 1), `${inicial} para ${kg}`);
  }
  assert.equal(R.ritmoDaMeta(100, 87, 3), 1);
  assert.ok(R.ritmoDaMeta(60, 65, 6) < 0);
});

test('próxima meta é a primeira que ainda não venceu; depois, a última', () => {
  const metas = [{ mes: 6, minKg: 90, maxKg: 92 }, { mes: 3, minKg: 94, maxKg: 96 }];
  const perfil = { dataInicio: INICIO, metas };
  assert.equal(R.proximaMeta(perfil, '2027-02-01').mes, 3);
  assert.equal(R.proximaMeta(perfil, '2027-02-01').data, '2027-04-05');
  assert.equal(R.proximaMeta(perfil, '2027-05-01').mes, 6);
  assert.equal(R.proximaMeta(perfil, '2028-05-01').mes, 6);
  assert.equal(R.proximaMeta({ dataInicio: INICIO }, '2027-02-01'), null);
});

test('medida no mesmo dia corrige a que existe, com qualquer id', () => {
  const [antigo] = exemplo.pesos;
  const corrigido = R.salvarMedida([{ ...antigo, id: 'outro' }], 'pesos', antigo.data, 99.5, em);
  assert.equal(corrigido.id, 'outro');
  assert.equal(corrigido.kg, 99.5);
  const novo = R.salvarMedida([], 'cinturas', '2027-03-01', 104, em);
  assert.deepEqual(novo, { id: 'cintura-2027-03-01', data: '2027-03-01', cm: 104, atualizadoEm: em });
  const refeito = R.salvarMedida([{ ...novo, excluido: true }], 'cinturas', '2027-03-01', 103, em);
  assert.equal(refeito.excluido, undefined);
  assert.deepEqual(R.validar(plano, { ...exemplo, cinturas: [novo] }), []);
});

test('dor do domingo ainda segura as cargas na segunda', () => {
  const p = structuredClone(exemplo);
  p.cordas.at(-1).data = '2027-02-14';
  p.cordas.at(-1).dor = { local: 'joelho', nivel: 3 };
  assert.deepEqual(R.resumoDaSemana(plano, p, '2027-02-15').cargas, []);
  assert.ok(R.resumoDaSemana(plano, p, '2027-02-21').cargas.length > 0);
});

const peso = (id, hora, extra = {}) => ({ id, data: '2027-01-04', kg: 100, atualizadoEm: `2027-01-04T${hora}:00Z`, ...extra });

test('sincronizar: cada lado recebe só o que não tem ou tem mais antigo', () => {
  const aqui = { ...semNada(), pesos: [peso('a', '10:00'), peso('b', '12:00', { kg: 99 }), peso('c', '10:00')] };
  const conta = { ...semNada(), pesos: [peso('b', '10:00'), peso('c', '10:00'), peso('d', '10:00')] };
  const junto = R.juntar(aqui, conta);
  const ids = (lista) => lista.map((l) => `${l.colecao}:${l.dados.id}`);
  assert.deepEqual(ids(R.novidades(junto, conta)), ['pesos:a', 'pesos:b']);
  assert.deepEqual(ids(R.novidades(junto, aqui)), ['pesos:d']);
});

test('sincronizar: exclusão mais nova vai para a conta e não volta', () => {
  const aqui = { ...semNada(), pesos: [peso('a', '12:00', { excluido: true })] };
  const conta = { ...semNada(), pesos: [peso('a', '10:00')] };
  const junto = R.juntar(aqui, conta);
  assert.equal(R.novidades(junto, conta)[0].dados.excluido, true);
  assert.deepEqual(R.novidades(junto, aqui), []);
});

test('sincronizar: perfil vazio não vai; preenchido vai uma vez', () => {
  const cheio = { ...semNada(), perfil: { ...exemplo.perfil, atualizadoEm: em } };
  assert.deepEqual(R.novidades(semNada(), semNada()), []);
  assert.deepEqual(R.novidades(cheio, semNada()), [{ colecao: 'perfil', dados: cheio.perfil }]);
  assert.deepEqual(R.novidades(cheio, cheio), []);
});

test('histórico junta o que foi feito em cada dia, do mais novo para o mais antigo', () => {
  const p = {
    ...vazio(),
    treinos: [
      { ...treino('2027-01-04', 'leg-press', 80, [12, 12]), dor: { local: 'joelho', nivel: 2 } },
      { id: 'so-dor', data: '2027-01-06', treino: 'B', series: [], dor: { local: 'ombro', nivel: 1 }, atualizadoEm: em },
      treino('2027-01-08', 'leg-press', 80, [12], { excluido: true }),
    ],
    feitos: [
      { id: 'f1', data: '2027-01-04', tipo: 'academia', treino: 'A', exercicios: ['leg-press', 'prancha'], atualizadoEm: em },
      { id: 'f2', data: '2027-01-07', tipo: 'corda', atualizadoEm: em },
    ],
    cordas: [
      { id: 'c1', data: '2027-01-04', repeticoes: 3, pularS: 20, descansarS: 40, atualizadoEm: em },
      { id: 'c2', data: '2027-01-04', repeticoes: 2, pularS: 30, descansarS: 30, atualizadoEm: em },
      { id: 'c3', data: '2027-01-20', repeticoes: 2, pularS: 30, descansarS: 30, atualizadoEm: em },
    ],
    caminhadas: [{ id: 'w1', data: '2027-01-05', minutos: 20, atualizadoEm: em }],
  };
  assert.deepEqual(R.historico(p, '2027-01-10'), [
    { data: '2027-01-07', itens: [{ tipo: 'corda', intervalos: 0, segundos: 0 }] },
    { data: '2027-01-05', itens: [{ tipo: 'caminhada', minutos: 20 }] },
    { data: '2027-01-04', itens: [
      { tipo: 'academia', treino: 'A', exercicios: 2, series: 2 },
      { tipo: 'corda', intervalos: 5, segundos: 120 },
    ] },
  ]);
  assert.deepEqual(R.historico(vazio(), '2027-01-10'), []);
});

test('perfil só está completo com altura, peso inicial e data de início', () => {
  assert.ok(R.perfilCompleto(exemplo.perfil));
  for (const campo of ['alturaCm', 'pesoInicialKg', 'dataInicio']) {
    assert.equal(R.perfilCompleto({ ...exemplo.perfil, [campo]: null }), false);
  }
});

test('a porta de entrada só abre os treinos com conta e perfil', () => {
  const porta = (mudar) => R.portaDeEntrada({
    configurada: true, entrou: true, encerrada: false, buscou: true, buscando: false, trocandoSenha: false, faltaAceitar: false, perfil: exemplo.perfil, escolheuPlano: true, ...mudar,
  });
  const perfil = { alturaCm: null, pesoInicialKg: null, dataInicio: null };
  assert.equal(porta({}), 'treinos');
  assert.equal(porta({ entrou: false }), 'login');
  assert.equal(porta({ trocandoSenha: true }), 'nova-senha');
  // O aviso de privacidade vem antes de tudo o que usa os dados, mas não para quem está fora da conta.
  assert.equal(porta({ faltaAceitar: true }), 'privacidade');
  assert.equal(porta({ faltaAceitar: true, entrou: false }), 'login');
  assert.equal(porta({ faltaAceitar: true, encerrada: true }), 'treinos');
  // Na academia: sem internet ou com o acesso vencido, quem já tem perfil continua.
  assert.equal(porta({ buscou: false }), 'treinos');
  assert.equal(porta({ buscou: false, encerrada: true }), 'treinos');
  // O montador vem depois do perfil, e só com a certeza de que a conta não tem um plano.
  assert.equal(porta({ escolheuPlano: false }), 'montador');
  assert.equal(porta({ escolheuPlano: false, buscou: false, buscando: true }), 'buscando');
  assert.equal(porta({ perfil, escolheuPlano: false }), 'perfil');
  // Perfil em branco só depois de confirmar que a conta não tem um.
  assert.equal(porta({ perfil, buscou: false, buscando: true }), 'buscando');
  assert.equal(porta({ perfil, buscou: false }), 'sem-dados');
  assert.equal(porta({ perfil, buscou: false, encerrada: true }), 'login');
  assert.equal(porta({ perfil }), 'perfil');
  // Uma falha depois da busca não apaga o que está sendo digitado.
  assert.equal(porta({ perfil, buscando: true }), 'perfil');
  // Desenvolvimento sem Supabase: não há onde entrar.
  assert.equal(porta({ perfil, configurada: false, entrou: false }), 'perfil');
  assert.equal(porta({ configurada: false, entrou: false }), 'treinos');
});

const DESCANSO = { tipo: 'descanso' };
const comInicio = () => ({ ...semNada(), perfil: { ...semNada().perfil, dataInicio: INICIO } });
const planoProprio = (data, extra = {}) => ({
  id: `plano-${data}`, data, atualizadoEm: em,
  semana: {
    segunda: { tipo: 'academia', treino: 'A' }, terca: DESCANSO, quarta: { tipo: 'caminhada' }, quinta: { tipo: 'academia', treino: 'D' },
    sexta: DESCANSO, sabado: DESCANSO, domingo: DESCANSO,
  },
  treinos: { A: [{ id: 'agachamento', bloco: 'principal' }, { id: 'prancha', bloco: 'final' }], D: [{ id: 'abdominal', bloco: 'final' }] },
  ...extra,
});

test('cada dia usa o plano que valia nele; sem plano próprio, o padrão', () => {
  const p = { ...comInicio(), planos: [planoProprio('2027-03-01'), planoProprio('2027-02-01', { excluido: true })] };
  assert.equal(R.planoDoDia(plano, semNada(), '2027-03-01'), plano);
  assert.equal(R.planoDoDia(plano, p, '2027-02-28'), plano);
  const novo = R.planoDoDia(plano, p, '2027-03-04');
  assert.deepEqual(R.atividadeDoDia(novo, INICIO, '2027-03-04'), { semana: 9, tipo: 'academia', treino: 'D' });
  // Nome e medida vêm do catálogo; o bloco, do plano.
  assert.deepEqual(novo.academia.treinos.A[1], { ...R.exercicios(plano).find((e) => e.id === 'prancha'), bloco: 'final' });
  assert.equal(novo.corda, plano.corda);
  assert.equal(novo.academia.fases, plano.academia.fases);
  const fases = [{ ...plano.academia.fases[0], ateSemana: null }];
  assert.equal(R.planoDoDia(plano, { ...p, planos: [planoProprio('2027-03-01', { fases })] }, '2027-03-01').academia.fases, fases);
});

test('registro feito com o plano antigo não quebra o dia nem a validação', () => {
  // Treino B em outro aparelho, que ainda não tinha recebido o plano novo, sem B.
  const p = {
    ...comInicio(), planos: [planoProprio('2027-03-01')],
    treinos: [{ ...treino('2027-03-01', 'leg-press', 80, [12]), treino: 'B' }],
    feitos: [{ id: 'feito-2027-03-01-academia', data: '2027-03-01', tipo: 'academia', treino: 'B', exercicios: ['leg-press'], atualizadoEm: em }],
  };
  assert.deepEqual(R.validar(plano, p), []);
  const novo = R.planoDoDia(plano, p, '2027-03-01');
  const dia = R.situacaoDoDia(novo, p, '2027-03-01');
  assert.equal(dia.atividade.treino, 'A');
  assert.deepEqual(dia.feitos, []);
  // Uma troca de dia guardada no aparelho também pode citar um treino que não existe mais.
  assert.equal(R.situacaoDoDia(novo, p, '2027-03-01', { tipo: 'academia', treino: 'B' }).atividade.treino, 'A');
  // E o contrário: registro do plano novo em um dia do padrão.
  const d = { ...p.treinos[0], id: 'd', data: '2027-02-01', treino: 'D' };
  assert.equal(R.situacaoDoDia(plano, { ...p, treinos: [d] }, '2027-02-01').atividade.treino, 'A');
});

test('as metas de academia e corda seguem os dias do plano', () => {
  const p = { ...comInicio(), planos: [planoProprio('2027-03-01')] };
  assert.equal(R.resumoDaSemana(plano, p, '2027-02-14').academia.meta, 3);
  assert.equal(R.resumoDaSemana(plano, p, '2027-03-04').academia.meta, 2);
  assert.equal(R.resumoDaSemana(plano, p, '2027-02-14').corda.meta, 4);
  assert.equal(R.resumoDaSemana(plano, p, '2027-03-04').corda.meta, 0);
});

test('exercício em dois treinos aparece uma vez nas sugestões', () => {
  const treinos = { A: [{ id: 'leg-press', bloco: 'principal' }], D: [{ id: 'leg-press', bloco: 'principal' }] };
  const p = { ...comInicio(), planos: [planoProprio('2027-01-04', { treinos })], treinos: [treino('2027-01-04', 'leg-press', 80, [12, 12, 12])] };
  assert.deepEqual(R.resumoDaSemana(plano, p, '2027-01-05').cargas.map((c) => c.exercicio), ['leg-press']);
});

test('plano próprio entra e sai com as outras listas; o malfeito é recusado', () => {
  const p = { ...comInicio(), planos: [planoProprio('2027-03-01')] };
  assert.deepEqual(R.validar(plano, p), []);
  assert.deepEqual(R.juntar(semNada(), p).planos, p.planos);
  assert.deepEqual(R.novidades(p, semNada()).map((n) => n.colecao).filter((c) => c === 'planos'), ['planos']);
  const base = planoProprio('2027-03-01');
  const fase = plano.academia.fases[0];
  for (const ruim of [
    { semana: undefined }, { semana: { ...base.semana, terca: undefined } }, { semana: { ...base.semana, terca: { tipo: 'academia', treino: 'B' } } },
    { treinos: {} }, { treinos: { ...base.treinos, A: [] } }, { treinos: { ...base.treinos, F: base.treinos.A } },
    { treinos: { ...base.treinos, A: [{ id: 'nao-existe', bloco: 'final' }] } }, { treinos: { ...base.treinos, A: [{ id: 'prancha', bloco: 'outro' }] } },
    { treinos: { ...base.treinos, D: [{ id: 'prancha', bloco: 'dupla' }] } },
    { fases: [] }, { fases: [fase] }, { fases: [{ ...fase, daSemana: 2, ateSemana: null }] }, { fases: [{ ...fase, ateSemana: null, blocos: {} }] },
    { fases: [{ ...fase, ateSemana: null, excecoes: { 'nao-existe': { repsMin: 8 } } }] }, { fases: [{ ...fase, ateSemana: null, excecoes: { agachamento: { repsMin: 20 } } }] },
    { corda: null }, { corda: { etapa: 'outra', desde: '2027-01-04' } }, { corda: { etapa: 'preparo' } },
    { permitidos: 'leg-press' }, { permitidos: ['nao-existe'] },
    { caminhada: [] }, { caminhada: [{ daSemana: 1, ateSemana: null, minutos: 0 }] }, { caminhada: [{ daSemana: 1, ateSemana: 4, minutos: 60 }] },
  ]) assert.equal(R.validar(plano, { ...p, planos: [{ ...base, ...ruim }] }).length, 1, JSON.stringify(ruim));
});

test('exercícios de casa entram em um plano próprio e dizem o que pedem', () => {
  const todos = R.catalogo(plano);
  assert.equal(new Set(todos.map((e) => e.id)).size, todos.length);
  const emCasa = todos.filter((e) => e.casa);
  assert.ok(emCasa.every((e) => e.casa.every((item) => ['halteres', 'elastico'].includes(item))));
  // Sem nada em casa dá para empurrar, treinar pernas e abdômen; puxar pede halteres ou elástico.
  const semNadaEmCasa = emCasa.filter((e) => !e.casa.length).map((e) => e.id);
  for (const id of ['flexao', 'flexao-apoio', 'agachamento-cadeira', 'avanco', 'ponte', 'prancha', 'abdominal']) assert.ok(semNadaEmCasa.includes(id), id);
  // Sem peso nas mãos, a série precisa poder ser salva só com as repetições.
  assert.ok(plano.catalogo.filter((e) => e.casa).every((e) => Boolean(e.cargaOpcional) === !e.casa.includes('halteres')));
  assert.deepEqual(todos.find((e) => e.id === 'remada-halter').casa, ['halteres']);
  assert.deepEqual(todos.find((e) => e.id === 'remada-elastico').casa, ['elastico']);
  const p = { ...comInicio(), planos: [planoProprio('2027-03-01', { treinos: { A: [{ id: 'flexao', bloco: 'principal' }], D: [{ id: 'ponte', bloco: 'final' }] } })] };
  assert.deepEqual(R.validar(plano, p), []);
  assert.equal(R.planoDoDia(plano, p, '2027-03-01').academia.treinos.A[0].nome, 'Flexão de braço');
});

const ids = (lista) => lista.map((e) => e.id);
const trocar = (p, data, letra, de, para, soNoDia, agora = em) =>
  R.juntar(p, { ...semNada(), planos: R.trocarExercicio(plano, p, data, letra, de, para, soNoDia, agora) });
const treinoNoDia = (p, data, letra) => ids(R.planoDoDia(plano, p, data).academia.treinos[letra]);
const [DEPOIS, MAIS_TARDE] = ['2027-02-01T10:00:00Z', '2027-02-01T11:00:00Z'];

test('todo exercício tem movimento, e a troca só oferece o mesmo', () => {
  assert.ok(R.catalogo(plano).every((e) => e.movimento));
  const p = comInicio();
  const opcoes = R.opcoesDeTroca(plano, p, '2027-02-01', 'A', 'leg-press');
  assert.ok(opcoes.length && opcoes.every((e) => e.movimento === 'joelho'));
  assert.ok(!ids(opcoes).includes('leg-press'));
  // A extensora é da dupla no treino C: não pode virar principal no A.
  assert.ok(!ids(opcoes).includes('cadeira-extensora'));
  assert.deepEqual(R.opcoesDeTroca(plano, p, '2027-02-01', 'A', 'agachamento'), []);
  const proprio = { ...p, planos: [planoProprio('2027-01-04', { permitidos: ['agachamento', 'leg-press'] })] };
  assert.deepEqual(ids(R.opcoesDeTroca(plano, proprio, '2027-02-01', 'A', 'agachamento')), ['leg-press']);
});

test('trocar só no dia volta no seguinte; trocar de vez continua', () => {
  const p = comInicio();
  const dia = trocar(p, '2027-02-01', 'A', 'leg-press', 'agachamento', true);
  assert.deepEqual(R.validar(plano, dia), []);
  assert.equal(treinoNoDia(dia, '2027-01-31', 'A')[0], 'leg-press');
  assert.equal(treinoNoDia(dia, '2027-02-01', 'A')[0], 'agachamento');
  assert.equal(treinoNoDia(dia, '2027-02-02', 'A')[0], 'leg-press');
  // Outra troca no mesmo dia não desfaz a primeira nem passa para amanhã.
  const duas = trocar(dia, '2027-02-01', 'A', 'prancha', 'abdominal', true, DEPOIS);
  assert.deepEqual([treinoNoDia(duas, '2027-02-01', 'A')[0], treinoNoDia(duas, '2027-02-01', 'A').at(-1)], ['agachamento', 'abdominal']);
  assert.deepEqual(treinoNoDia(duas, '2027-02-02', 'A'), treinoNoDia(p, '2027-02-02', 'A'));
  // E uma troca de vez depois dessas alcança o plano que volta amanhã.
  const deVez = trocar(duas, '2027-02-01', 'A', 'supino-halteres', 'flexao', false, MAIS_TARDE);
  assert.equal(treinoNoDia(deVez, '2027-02-01', 'A')[1], 'flexao');
  assert.deepEqual(treinoNoDia(deVez, '2027-03-01', 'A').slice(0, 2), ['leg-press', 'flexao']);
  assert.equal(treinoNoDia(deVez, '2027-01-31', 'A')[1], 'supino-halteres');
  assert.deepEqual(R.validar(plano, deVez), []);
});

test('a troca de vez não mexe em um plano futuro que não permite o exercício, nem troca o que não cabe', () => {
  const futuro = planoProprio('2027-02-08', { treinos: { A: [{ id: 'leg-press', bloco: 'principal' }], D: [{ id: 'abdominal', bloco: 'final' }] }, permitidos: ['leg-press'] });
  const p = trocar({ ...comInicio(), planos: [futuro] }, '2027-02-01', 'A', 'leg-press', 'agachamento', false);
  assert.equal(treinoNoDia(p, '2027-02-01', 'A')[0], 'agachamento');
  assert.equal(treinoNoDia(p, '2027-02-08', 'A')[0], 'leg-press');
  assert.deepEqual(R.trocarExercicio(plano, comInicio(), '2027-02-01', 'A', 'leg-press', 'prancha', false, em), []);
});

test('o peso atual é a última pesagem até hoje, ou o do perfil', () => {
  const pesagem = (data, kg, extra) => ({ id: `p-${data}`, data, kg, atualizadoEm: '2027-01-04T10:00:00Z', ...extra });
  const p = (...pesos) => ({ perfil: { pesoInicialKg: 80 }, pesos });
  assert.equal(R.pesoAtual(p(), '2027-02-01'), 80);
  assert.equal(R.pesoAtual(p(pesagem('2027-01-20', 78), pesagem('2027-01-11', 79), pesagem('2027-03-01', 75), pesagem('2027-01-25', 70, { excluido: true })), '2027-02-01'), 78);
});

test('exercício de tempo: conta para tomar a posição, avisa na meta e termina no máximo do plano', () => {
  const alvo = { segundosMin: 20, segundosMax: 40 };
  const em = (s) => { const m = R.momentoDoTempo(alvo, s); return [m.etapa, m.faltaS, m.feitoS]; };
  assert.deepEqual(em(-R.POSICAO_S), ['preparar', 10, 0]);
  assert.deepEqual(em(-0.1), ['preparar', 1, 0]);
  assert.deepEqual(em(0), ['segurar', 40, 0]);
  assert.deepEqual(em(19.9), ['segurar', 21, 19]);
  assert.deepEqual(em(20), ['cumprida', 20, 20]);
  assert.deepEqual(em(39.9), ['cumprida', 1, 39]);
  // O celular pode ter dormido: nunca registra mais do que o plano pede.
  assert.deepEqual(em(500), ['fim', 0, 40]);
  assert.deepEqual(R.sinaisDoTempo(alvo).map((x) => [x.s, x.tipo]),
    [[-3, 'contagem'], [-2, 'contagem'], [-1, 'contagem'], [0, 'comecar'], [20, 'meta'], [40, 'fim']]);
  assert.equal(R.sinaisDoTempo({ segundosMin: 30, segundosMax: 30 }).some((x) => x.tipo === 'meta'), false);
});

test('todo exercício de tempo tem lembrete, e os de um lado só pedem os dois', () => {
  const guia = ler('exercicios.json').exercicios;
  const deTempo = R.catalogo(plano).filter((e) => e.medida === 'segundos');
  for (const e of deTempo) assert.ok(guia[e.id].lembrete, e.id);
  assert.deepEqual(deTempo.filter((e) => e.porLado).map((e) => e.id).sort(), ['equilibrio', 'prancha-lateral']);
});
