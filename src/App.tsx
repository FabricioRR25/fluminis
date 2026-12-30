import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Descanso } from './telas/Descanso';
import { Cronometro } from './telas/Cronometro';
import { Hoje } from './telas/Hoje';
import { useDados } from './estado';
import type { Dados } from './estado';
import { Calendario } from './telas/Calendario';
import { Progresso } from './telas/Progresso';
import { Ajustes } from './telas/Ajustes';
import { textoDaSincronizacao } from './conta';

const ABAS: { id: string; nome: string; Tela: (p: { dados: Dados }) => ReactNode; icone: string }[] = [
  { id: 'hoje', nome: 'Hoje', Tela: Hoje, icone: 'M2 12h3M19 12h3M5 7v10M8 5v14M16 5v14M19 7v10M8 12h8' },
  { id: 'calendario', nome: 'Calendário', Tela: Calendario, icone: 'M4 6h16v14H4zM4 11h16M8 3v5M16 3v5' },
  { id: 'progresso', nome: 'Progresso', Tela: Progresso, icone: 'M4 4v16h16M8 9l4 4 3-2 5 5' },
  { id: 'ajustes', nome: 'Ajustes', Tela: Ajustes, icone: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4' },
];

const abaDoEndereco = () => ABAS.find((a) => `#${a.id}` === location.hash) ?? ABAS[0];

export function App() {
  const [aba, setAba] = useState(abaDoEndereco);
  const { dados, erro } = useDados();

  useEffect(() => {
    const trocar = () => {
      setAba(abaDoEndereco());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', trocar);
    return () => window.removeEventListener('hashchange', trocar);
  }, []);

  useEffect(() => {
    document.title = `${aba.nome} | Treino 2027`;
  }, [aba]);

  return (
    <div className="app">
      <nav className="abas" aria-label="Telas">
        <p className="marca">Treino 2027</p>
        {ABAS.map((a) => (
          <a key={a.id} href={`#${a.id}`} aria-current={a === aba ? 'page' : undefined}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={a.icone} /></svg>
            {a.nome}
          </a>
        ))}
      </nav>
      <main>
        {erro && <p className="erro" role="alert">{erro}</p>}
        {/* Em Ajustes, a seção da conta já mostra o estado. */}
        {dados?.conta.email && aba.id !== 'ajustes' && <p className="sincronia">{textoDaSincronizacao(dados.conta)}</p>}
        {dados && <aba.Tela dados={dados} />}
      </main>
      {dados && <Descanso dados={dados} />}
      {dados && <Cronometro dados={dados} />}
    </div>
  );
}
