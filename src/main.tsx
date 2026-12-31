import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { ComPopupDeSalvar } from './telas/Andamento';
import './estilo.css';

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <ComPopupDeSalvar><App /></ComPopupDeSalvar>
  </StrictMode>,
);

// Só no site gerado: em desenvolvimento, arquivos guardados esconderiam as mudanças.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register('./sw.js').then((registro) => {
    // Instalado na tela inicial, o site pode ficar dias sem recarregar; ao voltar, procura versão nova.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') void registro.update().catch(() => {});
    });
  }).catch(() => {});
}
