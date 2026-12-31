/** Data no dia local do aparelho, no formato AAAA-MM-DD. */
export function hojeLocal(agora = new Date()): string {
  const dois = (n: number) => String(n).padStart(2, '0');
  return `${agora.getFullYear()}-${dois(agora.getMonth() + 1)}-${dois(agora.getDate())}`;
}

/** "fase de força"; o treino cadastrado não tem fases. */
export const textoDaFase = (nome: string) => (/^Treino/.test(nome) ? nome.toLowerCase() : `fase de ${nome.toLowerCase()}`);

export const faixa = ([de, ate]: [number, number]) => (de === ate ? `${de}` : `${de} a ${ate}`);

export const minutosESegundos = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

const formatar = (data: string, opcoes: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('pt-BR', { ...opcoes, timeZone: 'UTC' }).format(new Date(`${data}T00:00:00Z`));
const maiuscula = (texto: string) => texto[0].toUpperCase() + texto.slice(1);

export const diaPorExtenso = (data: string) => formatar(data, { weekday: 'long', day: 'numeric', month: 'long' });
export const diaEMes = (data: string) => formatar(data, { day: 'numeric', month: 'long' });
export const diaCurto = (data: string) => maiuscula(formatar(data, { weekday: 'short' }).slice(0, 3));
export const diaCurtoComMes = (data: string) => formatar(data, { day: 'numeric', month: 'short' }).replace('.', '');
export const mesPorExtenso = (mes: string) => maiuscula(formatar(`${mes}-01`, { month: 'long', year: 'numeric' }));

/** Lê um número digitado com vírgula ou ponto; null quando não é número. */
export function lerNumero(texto: string): number | null {
  const limpo = texto.trim().replace(',', '.');
  return /^\d+(\.\d+)?$/.test(limpo) ? Number(limpo) : null;
}
/** Número com casas fixas e sinal de menos de verdade, para tendências e diferenças. */
export const casas = (n: number, quantas: number) => n.toFixed(quantas).replace('.', ',').replace(/^-(?=[0,]*$)/, '').replace('-', '−');
export const numero = (n: number | null) => (n === null ? '' : String(n).replace('.', ','));
