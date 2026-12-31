import { useSyncExternalStore } from 'react';

/** O pedido de instalação do Chrome, do Edge e parecidos. O Safari e o Firefox não têm. */
interface Convite extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

let convite: Convite | null = null;
let instalado = false;
const ouvintes = new Set<() => void>();
const avisar = () => ouvintes.forEach((ouvinte) => ouvinte());

// O navegador oferece uma vez, logo ao abrir o site; guardado, o convite serve para o botão em Conta.
window.addEventListener('beforeinstallprompt', (evento) => {
  evento.preventDefault();
  convite = evento as Convite;
  avisar();
});
window.addEventListener('appinstalled', () => {
  convite = null;
  instalado = true;
  avisar();
});

const ouvir = (ouvinte: () => void) => { ouvintes.add(ouvinte); return () => { ouvintes.delete(ouvinte); }; };
const situacao = () => (instalado ? 'instalado' : convite ? 'pronto' : 'manual');

/** `pronto`: o botão instala. `manual`: só pelo menu do navegador. */
export const useInstalacao = () => useSyncExternalStore(ouvir, situacao);

/** O site aberto pelo ícone, e não pelo navegador. */
export const abertoComoApp = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

export async function instalar() {
  const atual = convite;
  if (!atual) return;
  await atual.prompt();
  await atual.userChoice;
  // Cada convite vale uma vez só; se a pessoa recusou, o navegador pode mandar outro.
  if (convite === atual) convite = null;
  avisar();
}

/** Em que aparelho a pessoa está, para mostrar o caminho certo. */
export function aparelho(): 'iphone' | 'android' | 'computador' {
  const { userAgent, maxTouchPoints } = navigator;
  // O iPad se apresenta como Mac; a tela de toque o entrega.
  if (/iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)) return 'iphone';
  return /Android/.test(userAgent) ? 'android' : 'computador';
}
