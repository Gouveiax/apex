import { useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate } from 'react-router-dom';
import { ativos, banco } from '../../dados/banco';
import { faixa, salvarLista, unidadeCombina } from '../../dados/importar';
import { MUSCULOS, UNIDADE } from '../../formato';
import { encontrar, lerLista, palpite, type LinhaLida } from '../../regras/lista';
import type { Exercicio, Musculo } from '../../tipos';
import './fichas.css';

const EXEMPLO = `Treino A
Supino reto 3x8-12
Remada baixa 3x10
Prancha 3x30s

Treino B
Agachamento 4x6-8 descanso 2min
Farmer's walk 3x20m`;
const RASCUNHO = 'apex-colar';
type Escolha = { exercicioId?: string | null; musculo?: Musculo };
const faixaTexto = (min: number, max: number, un: string) => `${min === max ? min : `${min} a ${max}`} ${un}`;

export function ColarTreino() {
  const navegar = useNavigate();
  const biblioteca = useLiveQuery(async () => ativos(await banco.exercicios.toArray()).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')));
  const [texto, setTexto] = useState(() => { try { return sessionStorage.getItem(RASCUNHO) ?? ''; } catch { return ''; } });
  const [escolhas, setEscolhas] = useState<Record<string, Escolha>>({});
  const [erro, setErro] = useState('');
  const salvando = useRef(false);
  const mudarTexto = (t: string) => { setTexto(t); setErro(''); try { sessionStorage.setItem(RASCUNHO, t); } catch { /* só conveniência */ } };
  const leitura = useMemo(() => lerLista(texto), [texto]);
  if (!biblioteca) return <main className="tela"><p className="apagado">Carregando…</p></main>;

  const resolver = (l: LinhaLida) => {
    const e = escolhas[l.nome] ?? {}, achado = encontrar(l.nome, biblioteca);
    const exercicioId = e.exercicioId !== undefined ? e.exercicioId : achado.exercicio?.id ?? null;
    return { linha: l, exercicioId, exercicio: biblioteca.find((x) => x.id === exercicioId) ?? null, musculo: e.musculo ?? palpite(l.nome).musculo, confirmar: e.exercicioId === undefined && !!achado.exercicio && !achado.certeza };
  };
  const fichas = leitura.fichas.map((f) => ({ nome: f.nome, itens: f.linhas.map(resolver) }));
  const itens = fichas.flatMap((f) => f.itens), faltam = itens.filter((i) => !i.exercicioId && !i.musculo).length;
  const escolher = (nome: string, m: Escolha) => setEscolhas((a) => ({ ...a, [nome]: { ...a[nome], ...m } }));
  const salvar = async () => {
    if (salvando.current) return;
    salvando.current = true;
    try {
      const ids = await salvarLista(fichas);
      try { sessionStorage.removeItem(RASCUNHO); } catch { /* idem */ }
      navegar(ids.length === 1 ? `/fichas/${ids[0]}` : '/fichas', { replace: true });
    } catch (e) { console.error(e); setErro('Não foi possível salvar. Nada foi criado; tente de novo.'); } finally { salvando.current = false; }
  };
  const mostrarFalta = () => { const c = document.querySelector<HTMLSelectElement>('select[aria-invalid=true]'); c?.scrollIntoView({ block: 'center' }); c?.focus({ preventScroll: true }); };
  return (
    <main className="tela">
      <Link className="botao fi-voltar" to="/fichas">Voltar</Link>
      <div><h1>Colar treino</h1><p className="apagado">Um exercício por linha, com séries e repetições.</p></div>
      <label className="campo"><span>Seu treino</span>
        <textarea className="fi-texto" rows={9} value={texto} placeholder={EXEMPLO} autoCorrect="off" spellCheck={false} onChange={(e) => mudarTexto(e.target.value)} /></label>
      <div className="dupla">
        <label className="botao fi-arquivo">Abrir arquivo .txt<input type="file" accept=".txt,.md,.csv,text/plain" onChange={async (e) => {
          const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
          if (f.size > 200_000) return setErro('Arquivo grande demais para ser uma lista de treino.');
          try { mudarTexto(await f.text()); } catch { setErro('Não foi possível abrir o arquivo.'); }
        }} /></label>
        {texto ? <button type="button" className="botao" onClick={() => { mudarTexto(''); setEscolhas({}); }}>Limpar</button> : <button type="button" className="botao" onClick={() => mudarTexto(EXEMPLO)}>Ver exemplo</button>}
      </div>
      {leitura.ignoradas.length > 0 && <section className="painel fi-pilha" role="status"><h2 className="alerta">Não entendi {leitura.ignoradas.length === 1 ? 'esta linha' : 'estas linhas'}</h2>
        <ul className="fi-ignoradas">{leitura.ignoradas.slice(0, 8).map((l, n) => <li key={n}>{l}</li>)}</ul><p className="apagado pequeno">Escreva como "Supino reto 3x10". O que ficar aqui não será salvo.</p></section>}
      {fichas.map((f, n) => (
        <section key={n} className="painel fi-pilha"><h2 className="titulo fi-nome">{f.nome}</h2>
          <ul className="lista">{f.itens.map((i, k) => <Linha key={k} {...i} biblioteca={biblioteca} escolher={(m) => escolher(i.linha.nome, m)} />)}</ul></section>
      ))}
      {erro && <p className="alerta" role="alert">{erro}</p>}
      {itens.length > 0 && <div className="fi-salvar">
        <button type="button" className="botao principal largo" onClick={faltam ? mostrarFalta : salvar}>{faltam ? (faltam === 1 ? 'Falta 1 músculo: mostrar' : `Faltam ${faltam} músculos: mostrar`) : fichas.length === 1 ? 'Salvar ficha' : `Salvar ${fichas.length} fichas`}</button></div>}
    </main>
  );
}
function Linha({ linha, exercicioId, exercicio, musculo, confirmar, biblioteca, escolher }: { linha: LinhaLida; exercicioId: string | null; exercicio: Exercicio | null; musculo: Musculo | null; confirmar: boolean; biblioteca: Exercicio[]; escolher: (m: Escolha) => void }) {
  const [min, max] = exercicio ? faixa(linha, exercicio) : [linha.min, linha.max];
  const [mudando, setMudando] = useState(false);
  const aberto = mudando || confirmar || !exercicio;
  const un = exercicio ? UNIDADE[exercicio.tipo] : linha.unidade;
  return (
    <li className="fi-lida">
      <p><strong>{linha.nome}</strong><span className="numero">{linha.series} × {faixaTexto(min, max, un)}</span></p>
      {!aberto && <div className="fi-certo"><span className="apagado pequeno">{exercicio.nome.toLowerCase() === linha.nome.toLowerCase() ? 'Encontrado no app' : `No app: ${exercicio.nome}`}</span><button type="button" className="botao simples" aria-label={`Mudar ${linha.nome}`} onClick={() => setMudando(true)}>Mudar</button></div>}
      {aberto && <label className="campo"><span>{confirmar ? 'Confira: é este exercício?' : exercicioId ? 'Exercício do app' : 'Não achei no app: será criado'}</span>
        <select value={exercicioId ?? ''} onChange={(e) => { setMudando(true); escolher({ exercicioId: e.target.value || null }); }}>
          <option value="">Criar "{linha.nome}"</option>{biblioteca.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
        </select></label>}
      {!exercicioId && <label className="campo"><span>Músculo principal</span>
        <select value={musculo ?? ''} aria-invalid={!musculo} onChange={(e) => escolher({ musculo: e.target.value as Musculo })}>
          <option value="" disabled>Escolha</option>{Object.entries(MUSCULOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select></label>}
      {exercicio && !unidadeCombina(linha, exercicio) && <p className="alerta pequeno">Este exercício é contado em {{ reps: 'repetições', s: 'segundos', m: 'metros' }[UNIDADE[exercicio.tipo] as 'reps' | 's' | 'm']}, então usei a faixa padrão.</p>}
      {linha.avisos.map((a) => <p key={a} className="apagado pequeno">{a}</p>)}
    </li>
  );
}
