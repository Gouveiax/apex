import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { guardados, mudarVersiculo, versiculoDoDia, type Versiculo } from '../../dados/logos';
import './logos.css';

function Editar({ v, fechar }: { v: Versiculo; fechar: () => void }) {
  const [texto, setTexto] = useState(v.texto), [traducao, setTraducao] = useState(v.editado ? v.traducao : 'NVI');
  return (
    <section className="painel lg-editar">
      <h2>Usar outra tradução</h2>
      <p className="apagado pequeno">Cole aqui o texto de {v.referencia} da Bíblia que você prefere. Fica salvo só neste aparelho.</p>
      <label className="campo"><span>Texto</span><textarea rows={5} value={texto} onChange={(e) => setTexto(e.target.value)} /></label>
      <label className="campo"><span>Tradução</span><input value={traducao} onChange={(e) => setTraducao(e.target.value)} /></label>
      <div className="dupla"><button className="botao" onClick={fechar}>Cancelar</button>
        <button className="botao principal" disabled={!texto.trim()} onClick={async () => { await mudarVersiculo(v.id, { texto: texto.trim(), traducao: traducao.trim() || null }); fechar(); }}>Salvar</button></div>
      {v.editado && <button className="botao simples" onClick={async () => { await mudarVersiculo(v.id, { texto: null, traducao: null }); fechar(); }}>Voltar ao texto original</button>}
    </section>
  );
}
export function Logos() {
  const dados = useLiveQuery(async () => ({ dia: await versiculoDoDia(), lista: await guardados() }));
  const [editando, setEditando] = useState(false), [aviso, setAviso] = useState('');
  if (!dados) return <main className="tela"><p className="apagado">Carregando…</p></main>;
  const { dia, lista } = dados, outros = lista.filter((v) => v.id !== dia.id);
  const compartilhar = async () => {
    const text = `${dia.texto}\n${dia.referencia}, ${dia.traducao}`;
    try {
      if (navigator.share) return void await navigator.share({ text });
      await navigator.clipboard.writeText(text); setAviso('Versículo copiado.');
    } catch (e) { if (!(e instanceof DOMException && e.name === 'AbortError')) setAviso('Não foi possível compartilhar.'); }
  };
  return (
    <main>
      <section className="capa noite logos">
        <img src={`${import.meta.env.BASE_URL}fotos/montanha.jpg`} alt="" />
        <header><strong className="marca">LOGOS</strong><span className="pequeno">{new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: 'numeric', month: 'long' })}</span></header>
        <blockquote className={dia.texto.length > 130 ? 'longo' : ''}><p>{dia.texto}</p><cite>{dia.referencia}, {dia.traducao}</cite></blockquote>
        <div className="lg-pe">
          <div><h2 className="bronze pequeno">Para levar ao treino</h2><p>{dia.pergunta}</p></div>
          <div className="dupla"><button className="botao principal" aria-pressed={dia.guardado} onClick={() => mudarVersiculo(dia.id, { guardado: !dia.guardado })}>{dia.guardado ? 'Guardado' : 'Guardar'}</button>
            <button className="botao" onClick={compartilhar}>Compartilhar</button></div>
          {aviso && <p role="status" className="pequeno">{aviso}</p>}
        </div>
      </section>
      <div className="tela lg-resto">
        {editando ? <Editar v={dia} fechar={() => setEditando(false)} /> : <button className="botao largo" onClick={() => setEditando(true)}>Usar outra tradução</button>}
        {outros.length > 0 && <section><h2>Guardados</h2><ul className="lista">{outros.map((v) => (
          <li key={v.id} className="lg-guardado"><p>{v.texto}</p><div className="linha"><span className="bronze pequeno">{v.referencia}, {v.traducao}</span><button className="botao simples" onClick={() => mudarVersiculo(v.id, { guardado: false })}>Tirar</button></div></li>))}</ul></section>}
        <p className="apagado pequeno">Textos: Biblica® Open Nova Bíblia Viva, © 2007, 2010 Biblica, Inc., licença CC BY-SA 4.0, com pontuação ajustada.</p>
      </div>
    </main>
  );
}
