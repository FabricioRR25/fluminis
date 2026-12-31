import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as R from '../nucleo/regras.mjs';
import { proximaEtapa } from '../nucleo/montador.mjs';
import { cadastrar, conversaDoCadastro, ressalvas } from '../nucleo/cadastro.mjs';

const ler = (nome) => JSON.parse(readFileSync(new URL(`../dados/${nome}`, import.meta.url), 'utf8'));
const padrao = ler('plano.json');
const m = ler('montador.json');
const catalogo = R.catalogo(padrao);
const em = '2027-01-04T12:00:00Z';
const corpo = { alturaCm: 175, pesoKg: 70 };
const pesado = { alturaCm: 175, pesoKg: 100 };

const alvo = (series, repsMin, repsMax = repsMin) => ({ series, repsMin, repsMax });
const todosCom = (ids, a) => Object.fromEntries(ids.map((id) => [id, a]));
const INTEIRO = ['leg-press', 'supino-maquina', 'remada-baixa', 'mesa-flexora'];
/** Uma ficha sem nenhuma ressalva: corpo inteiro em 2 dias, para quem já treina. */
const base = {
  idade: 'adulto', sintomas: 'nao', condicoes: 'nao', gestacao: 'nao', experiencia: 'treina', dor: [], quantos: '1',
  'exercicios-A': INTEIRO, 'alvos-A': todosCom(INTEIRO, alvo(3, 8, 12)), semana: { segunda: 'A', quinta: 'A' }, corda: 'nao',
};
const fazer = (r, c = corpo) => {
  const { proxima, bloqueio } = conversaDoCadastro(m, catalogo, r, c);
  assert.equal(proxima?.id, undefined);
  assert.equal(bloqueio, null);
  const feito = cadastrar(m, catalogo, r, { ...c, semana: 1, data: '2027-01-04' });
  const perfil = { alturaCm: 175, pesoInicialKg: 80, dataInicio: '2027-01-04', atualizadoEm: em };
  const progresso = {
    versao: 1, perfil, pesos: [], cinturas: [], treinos: [], cordas: [], caminhadas: [],
    planos: [{ id: 'plano-2027-01-04', data: '2027-01-04', atualizadoEm: em, ...feito.plano }],
  };
  assert.deepEqual(R.validar(padrao, progresso), []);
  return { ...feito, progresso };
};
const fora = (mudar, c) => fazer({ ...base, ...mudar }, c).fora;
const tem = (frases, trecho) => assert.ok(frases.some((f) => f.includes(trecho)), `"${trecho}" em ${JSON.stringify(frases)}`);

test('a conversa pergunta a saúde, os treinos um a um, os dias e a corda', () => {
  const ordem = [];
  const r = {};
  const completo = {
    ...base, quantos: '2', 'exercicios-B': ['leg-press', 'rosca-martelo'], 'alvos-B': { 'rosca-martelo': alvo(3, 12) }, semana: { segunda: 'A', quinta: 'B' },
  };
  for (let p; (p = conversaDoCadastro(m, catalogo, r, corpo).proxima);) { ordem.push(p.id); r[p.id] = completo[p.id]; }
  assert.deepEqual(ordem, ['idade', 'sintomas', 'condicoes', 'gestacao', 'experiencia', 'dor', 'quantos',
    'exercicios-A', 'alvos-A', 'exercicios-B', 'alvos-B', 'semana', 'corda']);
  // Um treino só com exercícios já vistos não pergunta as séries de novo.
  assert.equal(conversaDoCadastro(m, catalogo, { ...completo, 'exercicios-B': ['leg-press'], 'alvos-B': undefined }, corpo).proxima, null);
});

test('os bloqueios de saúde valem também para o treino que veio pronto', () => {
  for (const r of [{ idade: 'menor' }, { sintomas: 'sim', liberacao: 'nao' }, { gestacao: 'sim' }, { dor: ['lombar'], alerta: 'sim', avaliacaoDor: 'nao' }]) {
    assert.ok(conversaDoCadastro(m, catalogo, { ...base, ...r }, corpo).bloqueio, JSON.stringify(r));
  }
});

test('mudar uma resposta reabre só o que deixou de valer', () => {
  const proxima = (r) => conversaDoCadastro(m, catalogo, { ...base, ...r }, corpo).proxima?.id;
  assert.equal(proxima({ 'exercicios-A': [...INTEIRO, 'crucifixo'] }), 'alvos-A');
  assert.equal(proxima({ 'exercicios-A': [] }), 'exercicios-A');
  assert.equal(proxima({ 'exercicios-A': ['nao-existe'] }), 'exercicios-A');
  assert.equal(proxima({ quantos: '2' }), 'exercicios-B');
  assert.equal(proxima({ semana: { segunda: 'B' } }), 'semana');
  assert.equal(proxima({ semana: {} }), 'semana');
});

test('o treino do dia mostra a ordem, as séries e as repetições da ficha', () => {
  const ids = ['abdominal', 'leg-press', 'prancha', 'crucifixo'];
  const { progresso } = fazer({ ...base, 'exercicios-A': ids, 'alvos-A': { ...todosCom(ids, alvo(4, 12)), 'leg-press': alvo(5, 6, 8) } });
  const plano = R.planoDoDia(padrao, progresso, '2027-01-04');
  assert.deepEqual(plano.academia.treinos.A.map((e) => e.id), ids);
  const fase = R.faseAcademia(plano, 30);
  const alvoDe = (id) => R.alvoDoExercicio(fase, plano.academia.treinos.A.find((e) => e.id === id));
  assert.deepEqual([alvoDe('leg-press').series, alvoDe('leg-press').repsMin, alvoDe('leg-press').repsMax], [5, 6, 8]);
  assert.deepEqual([alvoDe('crucifixo').repsMin, alvoDe('crucifixo').repsMax], [12, 12]);
  assert.equal(alvoDe('prancha').series, 4);
  // O abdominal pode ser salvo sem carga mesmo fora do bloco final.
  assert.equal(plano.academia.treinos.A[0].cargaOpcional, true);

  // O exercício só fica feito, e o descanso só acaba, com as séries da ficha.
  const serie = { exercicio: 'leg-press', kg: 80, reps: 8 };
  const com = (n) => R.situacaoDoDia(plano, { ...progresso, treinos: [{ id: 't', data: '2027-01-04', treino: 'A', series: Array(n).fill(serie), atualizadoEm: em }] }, '2027-01-04').porSeries;
  assert.deepEqual([com(3), com(5)], [[], ['leg-press']]);
  assert.equal(R.proximoPasso(plano, 'A', 1, 'leg-press', { 'leg-press': 4 }, []).proximo, 'leg-press');
});

test('na troca, o exercício novo herda as séries da ficha', () => {
  const { progresso } = fazer({ ...base, 'alvos-A': { ...base['alvos-A'], 'leg-press': alvo(5, 15) } });
  const [novo] = R.trocarExercicio(padrao, progresso, '2027-01-04', 'A', 'leg-press', 'agachamento-hack', false, em);
  assert.deepEqual(novo.fases[0].excecoes['agachamento-hack'], { series: 5, repsMin: 15, repsMax: 15 });
});

test('ficha dentro do recomendado não recebe aviso', () => {
  assert.deepEqual(fora({}), []);
  // Dias seguidos só pesam para quem começa ou precisa de folga.
  assert.deepEqual(fora({ semana: { segunda: 'A', terca: 'A' } }), []);
});

test('cada fuga do recomendado tem o seu aviso', () => {
  const novo = { experiencia: 'comecando' };
  const com = (...ids) => ({ 'exercicios-A': [...INTEIRO, ...ids], 'alvos-A': todosCom([...INTEIRO, ...ids], alvo(3, 10)) });
  tem(fora({ dor: ['ombro'], alerta: 'nao', ...com('crucifixo') }), 'dor no ombro: Crucifixo com halteres.');
  tem(fora({ ...novo, ...com('barra-fixa', 'levantamento-terra') }), 'professor ao lado: Barra fixa e Levantamento terra.');
  tem(fora(com('barra-fixa'), pesado), 'peso do corpo: Barra fixa.');
  tem(fora({ ...novo, semana: { segunda: 'A', terca: 'A' } }), 'Em dias seguidos');
  tem(fora({ ...novo, semana: { domingo: 'A', segunda: 'A' } }), 'Em dias seguidos');
  const cinco = { segunda: 'A', terca: 'A', quarta: 'A', quinta: 'A', sexta: 'A' };
  tem(fora({ ...novo, semana: cinco }), 'São 5 dias de musculação por semana. Para quem está começando');
  tem(fora({ dor: ['lombar'], alerta: 'nao', semana: cinco }), 'até 3');
  tem(fora({ semana: { ...cinco, sabado: 'A', domingo: 'A' } }), 'nenhum dia sem musculação');
  tem(fora({ semana: { ...cinco, sabado: 'A', domingo: 'A' } }), 'Mais de 20 séries');
  tem(fora({ ...novo, semana: { segunda: 'A', quarta: 'A', sexta: 'A' }, 'alvos-A': todosCom(INTEIRO, alvo(5, 10)) }), 'Mais de 12 séries');
  tem(fora({ semana: { segunda: 'A' } }), 'Só 1 dia por semana para: peito e ombros, costas, frente das coxas e glúteos');
  tem(fora({ 'exercicios-A': ['leg-press', 'crucifixo'], 'alvos-A': todosCom(['leg-press', 'crucifixo'], alvo(3, 12)) }), 'Nenhum exercício principal para: peito e ombros, costas');
  tem(fora({ ...novo, 'alvos-A': { ...base['alvos-A'], 'leg-press': alvo(5, 5) } }), 'Menos de 8 repetições');
  tem(fora({ idade: 'idoso' }), 'Falta equilíbrio');
  assert.deepEqual(ressalvas(m, { ...base, ...novo }, corpo, 'barra-fixa').length, 1);
  assert.deepEqual(ressalvas(m, base, corpo, 'barra-fixa'), []);
});

test('nenhum aviso sai com lacuna por preencher', () => {
  const todos = catalogo.map((e) => e.id);
  const frases = fora({
    idade: 'idoso', experiencia: 'comecando', dor: ['joelho', 'ombro', 'lombar'], alerta: 'sim', avaliacaoDor: 'sim',
    'exercicios-A': todos, 'alvos-A': todosCom(todos, alvo(6, 5)), semana: Object.fromEntries(['segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado', 'domingo'].map((d) => [d, 'A'])),
  }, pesado);
  assert.ok(frases.length > 6);
  assert.ok(frases.every((f) => !/[{}]|undefined/.test(f)), frases.join('\n'));
});

test('corda e caminhada entram nos dias livres, com um de descanso', () => {
  const dias = (r, c) => Object.values(fazer({ ...base, ...r }, c).plano.semana);
  const tipos = (lista) => lista.map((d) => (d.treino ? `${d.treino}${d.aquecerComCorda ? '+' : ''}` : d.tipo)).join(' ');
  assert.equal(tipos(dias({})), 'A caminhada descanso A descanso caminhada descanso');
  assert.equal(tipos(dias({ corda: 'sim' })), 'A+ corda descanso A+ descanso corda descanso');
  // Seis dias de treino: a corda vai toda antes da musculação e o domingo continua livre.
  const seis = tipos(dias({ corda: 'sim', semana: Object.fromEntries(['segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'].map((d) => [d, 'A'])) }));
  assert.equal(seis, 'A+ A+ A+ A+ A A descanso');
  // Quem tem ressalva para a corda só pula depois do aviso.
  assert.ok(!dias({ corda: 'quero', avisoCorda: 'nao' }, { alturaCm: 175, pesoKg: 130 }).some((d) => d.tipo === 'corda'));
  assert.ok(dias({ corda: 'quero', avisoCorda: 'sim' }, pesado).some((d) => d.tipo === 'corda'));
});

test('a entrada gradual na corda mantém os dias escolhidos', () => {
  const { progresso } = fazer({ ...base, corda: 'gradual' }, pesado);
  const caminhadas = ['2027-02-02', '2027-02-09', '2027-02-16', '2027-02-23'].map((data) => ({ id: `c${data}`, data, minutos: 120, atualizadoEm: em }));
  const etapa = proximaEtapa(m, padrao, { ...progresso, caminhadas }, '2027-03-01');
  assert.equal(etapa.plano.corda.etapa, 'entrada');
  assert.deepEqual(Object.entries(etapa.plano.semana).filter(([, d]) => d.treino).map(([d]) => d), ['segunda', 'quinta']);
  assert.equal(Object.values(etapa.plano.semana).filter((d) => d.tipo === 'corda').length, 2);
});
