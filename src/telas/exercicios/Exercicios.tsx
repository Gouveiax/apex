import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router-dom';
import { ativos, banco } from '../../dados/banco';
import { demonstracaoDe, idDoModelo } from '../../dados/demonstracoes';
import { EQUIPAMENTOS, MUSCULOS } from '../../formato';
import type { Equipamento, Exercicio, Musculo } from '../../tipos';
import { buscar } from './busca';
import '../../componentes/demonstracao.css';
import './exercicios.css';

function Miniatura({ exercicio }: { exercicio: Exercicio }) {
  const d = demonstracaoDe(exercicio);
  return <span className="ex-mini">{d && <img src={d.quadros.at(-1)} alt="" loading="lazy" />}</span>;
}

export function Exercicios() {
  const lista = useLiveQuery(async () => {
    const todos = ativos(await banco.exercicios.toArray());
    // Exercício próprio igual a um da biblioteca: mostra só o da pessoa, que é o das fichas dela.
    const repetidos = new Set(todos.filter((e) => e.personalizado).map(idDoModelo));
    return todos.filter((e) => e.personalizado || !repetidos.has(e.id));
  });
  const [texto, setTexto] = useState('');
  const [musculo, setMusculo] = useState<Musculo | ''>('');
  const [equipamento, setEquipamento] = useState<Equipamento | ''>('');
  const filtrados = lista && buscar(lista, texto).filter((e) =>
    (!musculo || e.musculosPrincipais.includes(musculo) || e.musculosSecundarios.includes(musculo)) &&
    (!equipamento || e.equipamentos.includes(equipamento)));
  return (
    <main className="tela">
      <h1>Exercícios</h1>
      <label className="campo"><span>Buscar pelo nome</span>
        <input type="search" value={texto} onChange={(e) => setTexto(e.target.value)} /></label>
      <div className="ex-par">
        <label className="campo"><span>Músculo</span>
          <select value={musculo} onChange={(e) => setMusculo(e.target.value as Musculo | '')}>
            <option value="">Todos</option>
            {Object.entries(MUSCULOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select></label>
        <label className="campo"><span>Equipamento</span>
          <select value={equipamento} onChange={(e) => setEquipamento(e.target.value as Equipamento | '')}>
            <option value="">Todos</option>
            {Object.entries(EQUIPAMENTOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select></label>
      </div>
      <Link className="botao largo" to="/exercicios/novo">Novo exercício</Link>
      {!filtrados ? <p className="apagado">Carregando…</p>
        : !filtrados.length ? <p className="apagado">{lista!.length ? 'Nenhum exercício com essa busca.' : 'Ainda não há exercícios.'}</p>
        : <ul className="lista">{filtrados.map((e) => (
          <li key={e.id}><Link className="linha" to={`/exercicios/${e.id}`}>
            <Miniatura exercicio={e} /><span className="ex-nome"><strong>{e.nome}</strong><br /><span className="apagado pequeno">{e.musculosPrincipais.map((m) => MUSCULOS[m]).join(', ')}</span></span>
          </Link></li>))}</ul>}
    </main>
  );
}
