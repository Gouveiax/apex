import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate } from 'react-router-dom';
import { ativos, banco } from '../../dados/banco';
import { criarFicha, criarFichasIniciais, duplicarFicha, excluirFicha, itensDaFicha, type ResultadoFichas } from '../../dados/fichas';
import './fichas.css';

export function Fichas() {
  const navegar = useNavigate();
  const fichas = useLiveQuery(async () => {
    const lista = ativos(await banco.fichas.toArray()).filter((f) => !f.arquivada).sort((a, b) => a.ordem - b.ordem);
    return Promise.all(lista.map(async (f) => ({ ...f, total: (await itensDaFicha(f.id)).length })));
  });
  const [resultado, setResultado] = useState<ResultadoFichas | null>(null);
  const ocupado = useRef(false);
  async function uma(acao: () => Promise<unknown>) {
    if (ocupado.current) return;
    ocupado.current = true;
    try { await acao(); } finally { ocupado.current = false; }
  }
  const criarDoZero = () => uma(async () => navegar(`/fichas/${await criarFicha()}`));
  return (
    <main className="tela">
      <h1>Fichas</h1>
      {resultado && (resultado.trocas.length > 0 || resultado.semSubstituto.length > 0) && (
        <section className="fi-aviso painel" aria-live="polite">
          <h2>Ajustes pelo seu perfil</h2>
          <ul>
            {resultado.trocas.map((t) => <li key={t.dia + t.de}>{t.dia}: {t.para} no lugar de {t.de}, {t.motivo}.</li>)}
            {resultado.semSubstituto.map((s) => <li key={s.dia + s.nome} className="alerta">{s.dia}: {s.nome} ficou de fora, {s.motivo}. Não há substituto.</li>)}
          </ul>
          <button type="button" className="botao" onClick={() => setResultado(null)}>Entendi</button>
        </section>
      )}
      {!fichas ? <p className="apagado">Carregando…</p> : !fichas.length ? (
        <div className="fi-pilha">
          <p className="apagado">Você ainda não tem fichas.</p>
          <button type="button" className="botao principal" onClick={() => uma(async () => setResultado(await criarFichasIniciais()))}>Usar ficha de 3 dias</button>
          <Link className="botao" to="/fichas/colar">Colar meu treino</Link>
          <button type="button" className="botao" onClick={criarDoZero}>Criar do zero</button>
        </div>
      ) : (
        <>
          <ul className="fi-fichas">{fichas.map((f) => (
            <li key={f.id} className="painel">
              <Link className="fi-abrir" to={`/fichas/${f.id}`}><strong className="titulo">{f.nome}</strong>
                <span className="apagado pequeno">{f.total} {f.total === 1 ? 'exercício' : 'exercícios'}</span></Link>
              <div className="fi-acoes">
                <button type="button" className="botao simples" onClick={() => uma(() => duplicarFicha(f.id))}>Duplicar</button>
                <button type="button" className="botao simples perigo" onClick={() => { if (confirm(`Excluir a ficha "${f.nome}"?`)) void uma(() => excluirFicha(f.id)); }}>Excluir</button>
              </div>
            </li>))}</ul>
          <Link className="botao principal" to="/fichas/colar">Colar treino</Link>
          <button type="button" className="botao" onClick={criarDoZero}>Criar ficha do zero</button>
        </>
      )}
    </main>
  );
}
