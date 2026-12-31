import { useRef, useState } from 'react';
import { mudancas, validar } from '../../nucleo/regras.mjs';
import type { Progresso } from '../banco';
import type { Dados } from '../estado';
import { planoPadrao } from '../plano';

const NOMES: Record<string, [string, string]> = {
  pesos: ['peso', 'pesos'], cinturas: ['cintura', 'cinturas'], treinos: ['treino', 'treinos'],
  cordas: ['corda', 'cordas'], caminhadas: ['caminhada', 'caminhadas'], feitos: ['marcação', 'marcações'], planos: ['plano', 'planos'],
};

interface Mudancas {
  perfil: 'muda' | 'igual' | 'mantido';
  novos: Record<string, number>;
  alterados: Record<string, number>;
  excluidos: Record<string, number>;
  total: number;
}

const contar = (grupo: Record<string, number>) => Object.entries(grupo)
  .filter(([, n]) => n > 0).map(([nome, n]) => `${n} ${NOMES[nome][n === 1 ? 0 : 1]}`).join(', ');

export function Exportar({ dados }: { dados: Dados }) {
  const [pronto, setPronto] = useState(false);
  return (
    <>
      <p><button type="button" className="botao" onClick={async () => setPronto(await dados.exportar())}>Exportar meus dados</button></p>
      <p role="status">{pronto && 'Arquivo gerado. Procure em Downloads e guarde em um lugar seguro: ele tem seus dados pessoais.'}</p>
    </>
  );
}

export function Importar({ dados }: { dados: Dados }) {
  const campo = useRef<HTMLInputElement>(null);
  const [vindo, setVindo] = useState<(Progresso & { aviso?: unknown }) | null>(null);
  const [erros, setErros] = useState<string[]>([]);
  const [mensagem, setMensagem] = useState('');

  async function escolher(arquivo: File | undefined) {
    setVindo(null); setErros([]); setMensagem('');
    if (!arquivo) return;
    try {
      const lido = JSON.parse(await arquivo.text());
      const problemas: string[] = validar(planoPadrao, lido);
      if (problemas.length) setErros(problemas);
      else setVindo(lido);
    } catch {
      setErros(['o conteúdo não é um arquivo de progresso']);
    }
    // Permite escolher o mesmo arquivo de novo.
    if (campo.current) campo.current.value = '';
  }

  // Calculado a cada desenho, para refletir o que mudar neste aparelho antes da confirmação.
  const m = vindo && (mudancas(dados.progresso, vindo) as Mudancas);
  const nada = m && m.total === 0 && m.perfil !== 'muda';

  return (
    <>
      <p>
        <input
          ref={campo} id="arquivo" className="arquivo" type="file" accept=".json,application/json"
          onChange={(e) => void escolher(e.target.files?.[0])}
        />
        <label htmlFor="arquivo" className="secundario">Importar um arquivo</label>
      </p>
      {erros.length > 0 && (
        <div className="erro" role="alert">
          <p><strong>Este arquivo não pode ser importado. Nada foi alterado.</strong></p>
          <ul>{erros.slice(0, 5).map((e) => <li key={e}>{e}</li>)}</ul>
          {erros.length > 5 && <p>E mais {erros.length - 5}.</p>}
        </div>
      )}
      {m && vindo && (
        <div className="bloco" role="region" aria-label="O que vai mudar">
          <h3>{nada ? 'Nada para importar' : 'O que vai mudar'}</h3>
          {typeof vindo.aviso === 'string' && <p className="aviso">Aviso do arquivo: {vindo.aviso}</p>}
          <ul className="mudancas">
            {nada && <li>Tudo o que está no arquivo já está neste aparelho.</li>}
            {contar(m.novos) && <li><strong>Entram:</strong> {contar(m.novos)}</li>}
            {contar(m.alterados) && <li><strong>São atualizados:</strong> {contar(m.alterados)}</li>}
            {contar(m.excluidos) && <li><strong>São excluídos:</strong> {contar(m.excluidos)}</li>}
            {m.perfil === 'muda' && <li><strong>Perfil:</strong> passa a ser o do arquivo</li>}
            {m.perfil === 'mantido' && <li><strong>Perfil:</strong> fica o deste aparelho</li>}
          </ul>
          <p className="videos">
            {!nada && (
              <button
                type="button" className="botao"
                onClick={async () => {
                  const problemas = await dados.importar(vindo);
                  setVindo(null);
                  if (problemas.length) setErros(problemas);
                  else setMensagem('Dados importados.');
                }}
              >
                Confirmar importação
              </button>
            )}
            <button type="button" className="secundario" onClick={() => setVindo(null)}>{nada ? 'Fechar' : 'Cancelar'}</button>
          </p>
        </div>
      )}
      <p role="status">{mensagem}</p>
    </>
  );
}
