// Uso: node scripts/resumo.mjs [arquivo] [--hoje=AAAA-MM-DD] [--json]
import { readFileSync } from 'node:fs';
import { dataValida, resumoDaSemana, validar } from '../nucleo/regras.mjs';

const args = process.argv.slice(2);
const arquivo = args.find((a) => !a.startsWith('--')) ?? new URL('../dados/progresso.json', import.meta.url);
const agora = new Date();
const local = [agora.getFullYear(), agora.getMonth() + 1, agora.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
const hoje = args.find((a) => a.startsWith('--hoje='))?.slice(7) ?? local;
const sair = (texto) => { console.error(texto); process.exit(1); };
if (!dataValida(hoje)) sair('Data inválida em --hoje. Use AAAA-MM-DD.');

const ler = (caminho) => {
  try { return JSON.parse(readFileSync(caminho, 'utf8')); }
  catch (e) { return sair(`Não consegui ler ${caminho}: ${e.message}`); }
};
const plano = ler(new URL('../dados/plano.json', import.meta.url));
const progresso = ler(arquivo);
const erros = validar(plano, progresso);
if (erros.length) sair(`O arquivo de progresso tem problemas:\n- ${erros.join('\n- ')}`);
if (!progresso.perfil.dataInicio) sair('Falta a data de início em perfil.dataInicio (de preferência uma segunda-feira).');

const r = resumoDaSemana(plano, progresso, hoje);
if (args.includes('--json')) { console.log(JSON.stringify(r, null, 2)); process.exit(0); }
if (r.semana === 0) { console.log(`O programa começa em ${progresso.perfil.dataInicio}.`); process.exit(0); }

const n = (v, casas = 1) => v.toFixed(casas).replace('.', ',');
const f = r.corda.fase;
const vezes = f.repeticoes[0] === f.repeticoes[1] ? f.repeticoes[0] : f.repeticoes.join(' a ');
console.log(`Semana ${r.semana} (${r.de} a ${r.ate}), fase ${r.fase}`);
console.log(`Academia: ${r.academia.feitos} de ${r.academia.meta}`);
console.log(`Corda: ${r.corda.feitos} de ${r.corda.meta} (fase atual: ${vezes}x ${f.pularS} s / ${f.descansarS} s${r.corda.semana < r.semana ? `, semana ${r.corda.semana} da progressão` : ''})`);
if (r.caminhadaMin || r.caminhadaMeta || r.caminhadasSemTempo) console.log(`Caminhada: ${r.caminhadaMin}${r.caminhadaMeta ? ` de ${r.caminhadaMeta}` : ''} min${r.caminhadasSemTempo ? ` e ${r.caminhadasSemTempo} marcada(s) sem tempo` : ''}`);
console.log(r.peso ? `Último peso: ${n(r.peso.kg)} kg em ${r.peso.data}` : 'Peso: sem registro');
console.log(r.tendenciaKgPorSemana === null
  ? 'Tendência: ainda faltam pesagens (3 em pelo menos 14 dias)'
  : `Tendência: ${n(r.tendenciaKgPorSemana, 2)} kg por semana`);
console.log('\nCargas para aumentar:');
console.log(r.cargas.length ? r.cargas.map((c) => `- ${c.nome}: de ${n(c.kgAtual)} para ${n(c.deKg)} a ${n(c.ateKg)} kg`).join('\n') : '- nenhuma por enquanto');
console.log('\nAlertas:');
console.log(r.alertas.length ? r.alertas.map((a) => `- ${a}`).join('\n') : '- nenhum');
