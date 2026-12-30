import { useState } from 'react';
import type { Dor as RegistroDeDor } from '../banco';
import type { Atividade } from '../plano';
import type { Dados } from '../estado';
import { Urgencia } from './Cronometro';

/** Registrar, corrigir ou retirar a dor do dia. */
export function Dor({ dados, data, atividade, atual }: { dados: Dados; data: string; atividade: Atividade; atual: RegistroDeDor | null }) {
  const [aberto, setAberto] = useState(false);
  const [local, setLocal] = useState('');
  const [nivel, setNivel] = useState<number | null>(null);
  const [erro, setErro] = useState('');

  const abrir = () => { setLocal(atual?.local ?? ''); setNivel(atual?.nivel ?? null); setErro(''); setAberto(true); };

  if (!aberto) {
    return (
      <section className="dor">
        {atual && <p><strong>Dor registrada:</strong> {atual.local}, nível {atual.nivel}.</p>}
        <p className="videos">
          <button type="button" className="secundario" onClick={abrir}>{atual ? 'Corrigir dor' : 'Senti dor'}</button>
          {atual && <button type="button" className="secundario" onClick={() => void dados.salvarDor(data, atividade, null)}>Retirar dor</button>}
        </p>
      </section>
    );
  }

  return (
    <form
      className="bloco dor"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!local.trim() || nivel === null) { setErro('Diga onde dói e escolha o nível.'); return; }
        if (await dados.salvarDor(data, atividade, { local: local.trim(), nivel })) setAberto(false);
      }}
    >
      <Urgencia />
      <p>Anote dor em articulação, osso ou tendão. Músculo dolorido por um ou dois dias depois do treino é comum e não precisa entrar aqui.</p>
      <div className="campo">
        <label htmlFor="local-da-dor">Onde dói?</label>
        <input id="local-da-dor" autoComplete="off" maxLength={60} value={local} onChange={(e) => { setErro(''); setLocal(e.target.value); }} />
      </div>
      <fieldset>
        <legend>Nível, de 1 (leve) a 10 (muito forte)</legend>
        <div className="niveis">
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
            <label key={n}><input type="radio" name="nivel" checked={nivel === n} onChange={() => { setErro(''); setNivel(n); }} /><span>{n}</span></label>
          ))}
        </div>
      </fieldset>
      {atividade.tipo !== 'academia' && !atual && <p>Salvar a dor também marca o dia como feito.</p>}
      {erro && <p className="erro-campo" role="alert">{erro}</p>}
      <p className="videos">
        <button type="submit" className="botao">Salvar dor</button>
        <button type="button" className="secundario" onClick={() => setAberto(false)}>Cancelar</button>
      </p>
    </form>
  );
}
