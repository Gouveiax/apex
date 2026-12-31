import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useParams } from 'react-router-dom';
import { alterar, ativos, banco, excluir, PERFIL_ID } from '../../dados/banco';
import { adicionarItem, impedimento, itensDaFicha, moverItem, validarItem, type CampoItem } from '../../dados/fichas';
import { UNIDADE } from '../../formato';
import type { Exercicio, Ficha, FichaExercicio, Id, Perfil } from '../../tipos';
import { buscar } from '../exercicios/busca';
import './fichas.css';

function Nome({ ficha }: { ficha: Ficha }) {
  const [nome, setNome] = useState(ficha.nome);
  return (
    <div>
      <label className="campo"><span>Nome da ficha</span>
        <input value={nome} aria-invalid={!nome.trim()} onChange={(e) => {
          setNome(e.target.value);
          if (e.target.value.trim()) void alterar(banco.fichas, ficha.id, { nome: e.target.value.trim() });
        }} /></label>
      {!nome.trim() && <p className="alerta pequeno" role="alert">Dê um nome à ficha. O anterior continua salvo.</p>}
    </div>
  );
}

function Item({ item, exercicio, primeiro, ultimo }: { item: FichaExercicio; exercicio: Exercicio | undefined; primeiro: boolean; ultimo: boolean }) {
  const [texto, setTexto] = useState<Record<CampoItem, string>>({
    series: String(item.series), alvoMin: String(item.alvoMin), alvoMax: String(item.alvoMax),
    rirAlvo: String(item.rirAlvo), descansoSeg: String(item.descansoSeg),
  });
  const { erros } = validarItem(texto);
  const nome = exercicio?.nome ?? 'Exercício removido';
  const un = exercicio ? UNIDADE[exercicio.tipo] : 'reps';
  const campo = (c: CampoItem, rotulo: string) => (
    <div>
      <label className="campo"><span>{rotulo}</span>
        <input inputMode="numeric" value={texto[c]} aria-invalid={!!erros[c]} onChange={(e) => {
          const novo = { ...texto, [c]: e.target.value };
          setTexto(novo);
          const { valores } = validarItem(novo);
          if (Object.keys(valores).length) void alterar(banco.fichaExercicios, item.id, valores as Partial<FichaExercicio>);
        }} /></label>
      {erros[c] && <p className="alerta pequeno" role="alert">{erros[c]} Não salvo.</p>}
    </div>
  );
  return (
    <li className="fi-item painel">
      <h2>{exercicio ? <Link className="linha" to={`/exercicios/${exercicio.id}`}>{nome}</Link> : nome}</h2>
      {exercicio?.porLado && <p className="apagado pequeno">Valores para cada lado.</p>}
      <div className="fi-campos">
        {campo('series', 'Séries')}{campo('rirAlvo', 'RIR (reps sobrando)')}
        {campo('alvoMin', `Mínimo (${un})`)}{campo('alvoMax', `Máximo (${un})`)}
        {campo('descansoSeg', 'Descanso (s)')}
      </div>
      <div className="fi-acoes">
        <button type="button" className="botao" disabled={primeiro} aria-label={`Subir ${nome}`} onClick={() => moverItem(item.id, -1)}>Subir</button>
        <button type="button" className="botao" disabled={ultimo} aria-label={`Descer ${nome}`} onClick={() => moverItem(item.id, 1)}>Descer</button>
        <button type="button" className="botao perigo" aria-label={`Remover ${nome}`}
          onClick={() => { if (confirm(`Remover ${nome} da ficha?`)) void excluir(banco.fichaExercicios, item.id); }}>Remover</button>
      </div>
    </li>
  );
}

function Adicionar({ fichaId, exercicios, perfil }: { fichaId: Id; exercicios: Exercicio[]; perfil: Perfil | undefined }) {
  const [aberto, setAberto] = useState(false);
  const [texto, setTexto] = useState('');
  if (!aberto) return <button type="button" className="botao principal" onClick={() => setAberto(true)}>Adicionar exercício</button>;
  const achados = buscar(exercicios, texto);
  return (
    <section className="fi-pilha">
      <label className="campo"><span>Buscar exercício</span>
        <input type="search" autoFocus value={texto} onChange={(e) => setTexto(e.target.value)} /></label>
      <button type="button" className="botao" onClick={() => setAberto(false)}>Cancelar</button>
      {!achados.length ? <p className="apagado">Nenhum exercício encontrado.</p> : (
        <ul className="lista">{achados.map((e) => {
          const problema = impedimento(e, perfil);
          return (
            <li key={e.id}><button type="button" className="linha fi-escolha"
              onClick={async () => { setAberto(false); setTexto(''); await adicionarItem(fichaId, e); }}>
              <span>{e.nome}</span>
              {problema && <span className="alerta pequeno">{problema === 'limitação' ? 'Atenção à sua limitação' : 'Falta equipamento'}</span>}
            </button></li>
          );
        })}</ul>
      )}
    </section>
  );
}

export function EditarFicha() {
  const { id = '' } = useParams();
  const dados = useLiveQuery(async () => {
    const ficha = await banco.fichas.get(id);
    return {
      id, ficha: ficha && !ficha.excluidoEm ? ficha : null,
      itens: await itensDaFicha(id),
      exercicios: await banco.exercicios.toArray(),
      perfil: await banco.perfil.get(PERFIL_ID),
    };
  }, [id]);
  if (!dados || dados.id !== id) return <main className="tela"><p className="apagado">Carregando…</p></main>;
  const { ficha, itens, exercicios, perfil } = dados;
  if (!ficha) return <main className="tela"><h1>Ficha não encontrada</h1><Link className="botao" to="/fichas">Ver fichas</Link></main>;
  const porId = new Map(exercicios.map((e) => [e.id, e]));
  return (
    <main className="tela" key={ficha.id}>
      <Link className="botao fi-voltar" to="/fichas">Voltar</Link>
      <h1>Editar ficha</h1>
      <Nome ficha={ficha} />
      <p className="apagado pequeno">As mudanças são salvas sozinhas.</p>
      {!itens.length ? <p className="apagado">Nenhum exercício nesta ficha.</p> : (
        <ul className="fi-fichas">{itens.map((i, n) => (
          <Item key={i.id} item={i} exercicio={porId.get(i.exercicioId)} primeiro={n === 0} ultimo={n === itens.length - 1} />))}</ul>
      )}
      <Adicionar fichaId={ficha.id} exercicios={ativos(exercicios)} perfil={perfil} />
    </main>
  );
}
