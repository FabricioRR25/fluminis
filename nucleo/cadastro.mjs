// Cadastro do treino que a pessoa já tem: da ficha da academia ao plano próprio, com o aviso do que foge do recomendado.
// Usa as mesmas perguntas de saúde, listas e limites do montador (dados/montador.json); as fontes estão em docs/montador.md.

import { andar, deSaude, DIAS, emSemanas, escolhaDeCorda, motivosDeEvitar, permitidosPara, perguntasDe, semanaCom, situacao } from './montador.mjs';

const LETRAS = [...'ABCDE'];
const letrasDe = (r) => LETRAS.slice(0, Number(r.quantos) || 0);
const lista = (itens) => (itens.length < 2 ? itens.join('') : `${itens.slice(0, -1).join(', ')} e ${itens.at(-1)}`);

/** Os exercícios que aparecem pela primeira vez neste treino. As séries são por exercício: não se pergunta de novo. */
export function novosDoTreino(r, letra) {
  const antes = new Set(letrasDe(r).filter((l) => l < letra).flatMap((l) => r[`exercicios-${l}`] ?? []));
  return (r[`exercicios-${letra}`] ?? []).filter((id) => !antes.has(id));
}

/** A conversa do cadastro até aqui, no mesmo formato da do montador. */
export function conversaDoCadastro(m, catalogo, r, corpo) {
  const s = situacao(m, r, corpo);
  const conhecidos = new Set(catalogo.map((e) => e.id));
  const letras = letrasDe(r);
  const inteiro = (n, max) => Number.isInteger(n) && n > 0 && n <= max;
  const confere = {
    exercicios: (_, ids) => Array.isArray(ids) && ids.length > 0 && new Set(ids).size === ids.length && ids.every((id) => conhecidos.has(id)),
    alvos: ({ letra }, alvos) => novosDoTreino(r, letra).every((id) => inteiro(alvos?.[id]?.series, m.cadastro.seriesMax)
      && inteiro(alvos[id].repsMin, 100) && inteiro(alvos[id].repsMax, 100) && alvos[id].repsMin <= alvos[id].repsMax),
    // Todo treino precisa de um dia; senão ele nunca apareceria.
    semana: (_, dias) => Boolean(dias) && Object.entries(dias).every(([d, l]) => DIAS.includes(d) && letras.includes(l))
      && letras.every((l) => Object.values(dias).includes(l)),
  };
  const ids = [
    ...deSaude(r, s), 'quantos', ...letras.flatMap((l) => [`exercicios-${l}`, novosDoTreino(r, l).length && `alvos-${l}`]),
    'semana', 'corda', r.corda === 'quero' && 'avisoCorda',
  ];
  return andar(m, perguntasDe(m, ids, r, s), r, (pergunta, resposta) => confere[pergunta.tipo](pergunta, resposta));
}

/** Por que um exercício não é o recomendado para estas respostas. Vazio quando não há ressalva. */
export function ressalvas(m, r, corpo, id) {
  return motivosDeEvitar(situacao(m, r, corpo)).filter((motivo) => m.evitar[motivo].includes(id)).map((motivo) => m.cadastro.motivos[motivo]);
}

/** O que foge do recomendado para a pessoa, em frases. É aviso, não impedimento: a ficha veio de quem a acompanha. */
function foraDoRecomendado(m, porId, s, treinos, alvos, deDia) {
  const { limites, fora, motivos, principais } = m.cadastro;
  const cuidado = s.leve || s.comecando;
  const usados = [...new Set(Object.values(treinos).flat().map((e) => e.id))];
  const nomes = (ids) => lista(ids.map((id) => porId.get(id).nome));
  const texto = (id, valores) => Object.entries(valores).reduce((t, [chave, v]) => t.replace(`{${chave}}`, v), fora[id]);

  const saida = motivosDeEvitar(s).map((motivo) => [motivo, usados.filter((id) => m.evitar[motivo].includes(id))])
    .filter(([, ids]) => ids.length).map(([motivo, ids]) => `${motivos[motivo]}: ${nomes(ids)}.`);
  const por = (id, valores = {}) => saida.push(texto(id, valores));

  const dias = DIAS.map((d) => (deDia[d] ? treinos[deDia[d]].map((e) => porId.get(e.id)) : []));
  const n = dias.filter((d) => d.length).length;
  if (s.leve && n > limites.diasCuidado) por('dias', { n, max: limites.diasCuidado });
  else if (s.comecando && n > limites.diasCuidado) por('diasComecando', { n });
  if (n === 7) por('semDescanso');

  // Exercícios de uma articulação só têm `alvo` no catálogo e não contam como o principal do movimento.
  const grupos = Object.entries(principais).map(([movimento, nome]) => {
    const conta = (e) => e.movimento === movimento && !e.alvo;
    const tem = dias.map((d) => d.some(conta));
    return {
      nome, vezes: tem.filter(Boolean).length,
      seguidos: tem.some((hoje, i) => hoje && tem[(i + 1) % 7]),
      series: dias.flat().filter(conta).reduce((soma, e) => soma + alvos[e.id].series, 0),
    };
  });
  const comProblema = (id, certo, valores) => {
    const achados = grupos.filter(certo).map((g) => g.nome);
    if (achados.length) por(id, { ...valores, lista: lista(achados) });
  };
  comProblema('falta', (g) => g.vezes === 0);
  comProblema('umaVez', (g) => g.vezes === 1);
  if (cuidado) comProblema('seguidos', (g) => g.seguidos);
  const max = cuidado ? limites.seriesCuidado : limites.series;
  comProblema('volume', (g) => g.series > max, { max });

  const pesados = usados.filter((id) => porId.get(id).medida !== 'segundos' && alvos[id].repsMin < limites.repsCuidado);
  if (cuidado && pesados.length) por('reps', { min: limites.repsCuidado, lista: nomes(pesados) });
  if (s.idoso && dias.filter((d) => d.some((e) => e.movimento === 'equilibrio')).length < limites.diasDeEquilibrio) {
    por('equilibrio', { min: limites.diasDeEquilibrio });
  }
  return saida;
}

/**
 * O plano próprio de uma conversa de cadastro terminada, no formato da lista `planos`. `fora`: o que foge do
 * recomendado para a pessoa. `avisos`: o que vale lembrar de todo jeito.
 */
export function cadastrar(m, catalogo, r, { alturaCm, pesoKg, semana, data }) {
  const s = situacao(m, r, { alturaCm, pesoKg });
  const porId = new Map(catalogo.map((e) => [e.id, e]));
  const letras = letrasDe(r);
  // Um bloco só, para a tela mostrar os exercícios na ordem da ficha.
  const treinos = Object.fromEntries(letras.map((l) => [l, r[`exercicios-${l}`].map((id) => ({ id, bloco: 'principal' }))]));
  const alvos = Object.fromEntries(letras.flatMap((l) => novosDoTreino(r, l).map((id) => [id, r[`alvos-${l}`][id]])));
  const excecoes = Object.fromEntries(Object.entries(alvos).map(([id, { series, repsMin, repsMax }]) =>
    [id, porId.get(id).medida === 'segundos' ? { series } : { series, repsMin, repsMax }]));

  const { contra, corda, entrada } = escolhaDeCorda(s, r);
  const textos = { ...m.avisos, ...m.cadastro.avisos };
  const avisos = [
    (s.liberado || r.avaliacaoDor === 'sim' && r.alerta === 'sim' && s.dores.length > 0) && 'liberado',
    s.dores.length && 'dor', entrada && 'entradaCorda', contra && 'cordaContra', 'sempre',
  ].filter(Boolean).map((id) => textos[id]);

  return {
    plano: {
      cadastrado: true,
      semana: semanaCom(m, treinos, r.semana, porId, corda ? 'completa' : 'sem'),
      treinos,
      // Nas trocas, só o que é recomendado para a pessoa e o que já está na ficha.
      permitidos: [...new Set([...permitidosPara(m, catalogo, s), ...Object.keys(alvos)])],
      fases: [{ ...m.cadastro.fase, daSemana: 1, ateSemana: null, excecoes }],
      ...(!corda && { caminhada: emSemanas(m.caminhada[s.comecando || s.leve ? 'comecando' : 'treina'], Math.max(1, semana)) }),
      ...(entrada && { corda: { etapa: 'preparo', desde: data } }),
    },
    fora: foraDoRecomendado(m, porId, s, treinos, alvos, r.semana),
    avisos,
  };
}
