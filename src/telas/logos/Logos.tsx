import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { guardados, guardarVersiculo, versiculoDoDia } from '../../dados/logos';
import { GRAVURAS } from '../../dados/versiculos';
import type { Id } from '../../tipos';
import { Leitura } from './Leitura';

export function Logos() {
  const dados = useLiveQuery(async () => ({ dia: await versiculoDoDia(), lista: await guardados() }));
  const [aberto, setAberto] = useState<Id | null>(null), [aviso, setAviso] = useState('');
  if (!dados) return <main className="tela"><p className="apagado">Carregando…</p></main>;
  const { dia, lista } = dados, d = lista.find((v) => v.id === aberto) ?? dia, outros = lista.filter((v) => v.id !== d.id);
  const abrir = (id: Id | null) => { setAberto(id); setAviso(''); window.scrollTo(0, 0); };
  const compartilhar = async () => {
    const text = `${d.texto}\n${d.referencia}, ${d.traducao}`;
    try {
      if (navigator.share) return void await navigator.share({ text });
      await navigator.clipboard.writeText(text); setAviso('Versículo copiado.');
    } catch (e) { if (!(e instanceof DOMException && e.name === 'AbortError')) setAviso('Não foi possível compartilhar.'); }
  };
  return (
    <main className="lg-pagina">
      <header><strong>Logos</strong>{d.id === dia.id ? <span className="pequeno">{new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: 'numeric', month: 'long' })}</span>
        : <button className="botao simples" onClick={() => abrir(null)}>Ver o de hoje</button>}</header>
      <Leitura d={d} />
      <div className="lg-acoes">
        <Link className="botao principal" to="/">Ir para o início</Link>
        <div className="dupla"><button className="botao" aria-pressed={d.guardado} onClick={() => guardarVersiculo(d.id, !d.guardado)}>{d.guardado ? 'Guardado' : 'Guardar'}</button>
          <button className="botao" onClick={compartilhar}>Compartilhar</button></div>
        {aviso && <p role="status" className="pequeno">{aviso}</p>}
        {outros.length > 0 && <section><h2>Guardados</h2><ul className="lista">{outros.map((v) => (
          <li key={v.id} className="lg-guardado"><button onClick={() => abrir(v.id)}><strong>{v.titulo}</strong><span className="bronze pequeno">{v.referencia}</span></button>
            <button className="botao simples" aria-label={`Tirar ${v.titulo} dos guardados`} onClick={() => guardarVersiculo(v.id, false)}>Tirar</button></li>))}</ul></section>}
        <p className="apagado pequeno">Texto bíblico: <a href="https://github.com/blivre/BibliaLivre" target="_blank" rel="noreferrer">Bíblia Livre</a>, versão do texto crítico, © Diego Santos, Mario Sérgio e Marco Teles, <a href="https://creativecommons.org/licenses/by/3.0/br/" target="_blank" rel="noreferrer">CC BY 3.0 BR</a>, com pontuação ajustada. Gravura: {GRAVURAS[d.gravura]}, Gustave Doré, 1866.</p>
      </div>
    </main>
  );
}
