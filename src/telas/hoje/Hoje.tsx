import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate } from 'react-router-dom';
import { banco, PERFIL_ID } from '../../dados/banco';
import { ligarSemanaLeve, motivoSemanaLeve, recusarSemanaLeve } from '../../dados/semanaLeve';
import { ErroTreino, finalizados, fichasTreinaveis, iniciarTreino, itensDaFicha, proximaFicha, treinoAberto, treinosDaSemana, ultimaEvolucao } from '../../dados/treinos';
import { versiculoDoDia } from '../../dados/logos';
import { dataCurta, diaLocal, kg, UNIDADE } from '../../formato';
import type { Id, Nota, Prontidao } from '../../tipos';
import { BoasVindas } from './BoasVindas';
import { Cuidados } from './Cuidados';
import { AntesDoTreino } from '../logos/AntesDoTreino';
import { Triagem, triagemEmDia } from './Triagem';
import './hoje.css';

const PERGUNTAS: [keyof Prontidao, string][] = [['sono', 'Como você dormiu?'], ['disposicao', 'Como está a disposição?'], ['descanso', 'O corpo está descansado?']];

const DIAS = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];
/** 0 é segunda-feira. */
const diaDaSemana = (iso: string) => (new Date(`${diaLocal(iso)}T12:00:00Z`).getUTCDay() + 6) % 7;

/** Tempo longo em minutos: "20 min", não "1200 s". */
const alvo = (min: number, max: number, unidade: string) => {
  const emMin = unidade === 's' && min >= 120 && min % 60 === 0 && max % 60 === 0, d = emMin ? 60 : 1;
  return `${min === max ? min / d : `${min / d}-${max / d}`} ${emMin ? 'min' : unidade}`;
};

export function Hoje() {
  const navegar = useNavigate();
  const [escolhida, setEscolhida] = useState<Id | null>(null);
  const [perguntando, setPerguntando] = useState(false);
  /** Resposta de prontidão já dada; enquanto existe, o devocional está na tela. */
  const [leitura, setLeitura] = useState<{ prontidao: Prontidao | null } | null>(null);
  const [notas, setNotas] = useState<Partial<Prontidao>>({});
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const dados = useLiveQuery(async () => {
    const [aberto, fichas, proxima, semana, evolucao, perfil, verso] = await Promise.all([treinoAberto(), fichasTreinaveis(), proximaFicha(), treinosDaSemana(), ultimaEvolucao(), banco.perfil.get(PERFIL_ID), versiculoDoDia()]);
    const listas = new Map(await Promise.all(fichas.map(async (f) => [f.id, await itensDaFicha(f.id)] as const)));
    return { aberto, fichas, proxima, semana, evolucao, verso, nome: perfil?.nome, meta: perfil?.diasPorSemana ?? 3, listas, triado: triagemEmDia(perfil), leve: motivoSemanaLeve(await finalizados(), perfil) };
  });
  if (!dados) return <main className="tela"><p className="apagado">Carregando…</p></main>;
  const { aberto, fichas, proxima, semana, evolucao, verso, nome, meta, listas, triado, leve } = dados;
  if (nome === undefined) return <BoasVindas />;
  const ficha = fichas.find((f) => f.id === escolhida) ?? proxima;

  const iniciar = async (prontidao: Prontidao | null) => {
    if (!ficha || ocupado) return;
    setOcupado(true); setErro('');
    try { navegar(`/treino/${await iniciarTreino(ficha.id, prontidao)}`); } catch (e) {
      console.error(e);
      setErro(e instanceof ErroTreino ? e.message : 'Não foi possível iniciar o treino. Tente de novo.');
      setOcupado(false);
    }
  };
  const ler = (prontidao: Prontidao | null) => { setLeitura({ prontidao }); window.scrollTo(0, 0); };
  const aviso = erro && <p className="alerta" role="alert">{erro}</p>;

  if (perguntando && !triado && !aberto) return <Triagem aoConcluir={() => window.scrollTo(0, 0)} aoVoltar={() => { setPerguntando(false); window.scrollTo(0, 0); }} />;
  if (leitura && ficha && !aberto) return <AntesDoTreino devocional={verso} ocupado={ocupado} erro={erro} aoComecar={() => iniciar(leitura.prontidao)} aoVoltar={() => { setLeitura(null); setErro(''); window.scrollTo(0, 0); }} />;
  if (perguntando && ficha && !aberto) {
    const { sono, disposicao, descanso } = notas;
    return (
      <main className="tela prontidao">
        <div><h1>Como você está?</h1><p className="apagado">1 é péssimo, 5 é ótimo.</p></div>
        {PERGUNTAS.map(([campo, pergunta]) => (
          <div key={campo} role="group" aria-label={pergunta}><h2>{pergunta}</h2>
            <div className="notas">{([1, 2, 3, 4, 5] as Nota[]).map((n) => <button key={n} className="opcao numero" aria-pressed={notas[campo] === n} onClick={() => setNotas({ ...notas, [campo]: n })}>{n}</button>)}</div>
          </div>
        ))}
        <Cuidados fichaId={ficha.id} />
        {aviso}
        <button className="botao principal largo" disabled={ocupado || !sono || !disposicao || !descanso} onClick={() => sono && disposicao && descanso && ler({ sono, disposicao, descanso })}>Continuar</button>
        <div className="dupla"><button className="botao" onClick={() => setPerguntando(false)}>Voltar</button><button className="botao" disabled={ocupado} onClick={() => ler(null)}>Pular</button></div>
      </main>
    );
  }
  const hora = Number(new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo', hour: 'numeric', hourCycle: 'h23' }));
  const itens = ficha ? listas.get(ficha.id) ?? [] : [];
  const minutos = Math.round(itens.reduce((n, { item, exercicio }) => n + item.series * (item.descansoSeg + (exercicio.porLado ? 80 : 40)), 0) / 60);
  return (
    <main>
      <section className="inicio">
        <div className="gravura noite"><img src={`${import.meta.env.BASE_URL}gravuras/inicio.webp`} alt="Sansão sobe o monte carregando os portões de Gaza. Gravura de Gustave Doré." />
          <header><div><strong className="marca">APEX</strong><p className="lema">AD SUMMA PER DISCIPLINAM</p></div>
            <p className="pequeno">{hora < 5 || hora >= 18 ? 'Boa noite' : hora < 12 ? 'Bom dia' : 'Boa tarde'}{nome && `, ${nome}`}</p></header></div>
        <div className="treino-dia">
          {aberto ? <>
            <p className="apagado pequeno">Em andamento, {aberto.itens.filter((i) => i.situacao !== 'pendente').length} de {aberto.itens.length} exercícios encerrados</p>
            <h1>{aberto.nome}</h1>
            <Link className="botao principal largo" to={`/treino/${aberto.id}`}>Continuar treino</Link>
          </> : ficha ? <>
            <h1>{ficha.nome}</h1>
            <p className="apagado pequeno">{itens.length} {itens.length === 1 ? 'exercício' : 'exercícios'}, cerca de {minutos} min</p>
            <button className="botao principal largo" onClick={() => { setNotas({}); setPerguntando(true); window.scrollTo(0, 0); }}>Iniciar treino</button>
          </> : <>
            <h1>Monte seu treino</h1>
            <p className="apagado pequeno">A ficha diz quais exercícios fazer em cada dia.</p>
            <Link className="botao principal largo" to="/fichas">Criar ficha</Link>
          </>}
        </div>
      </section>
      <div className="tela inicio-resto">
        {!aberto && ficha && <Cuidados key={ficha.id} fichaId={ficha.id} />}
        <section className="painel semana"><div><h2 className="apagado">Treinos na semana</h2><p className="grandao">{semana.length}<span className="apagado"> de {meta}</span></p></div>
          <ol aria-label="Dias da semana">{['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((d, n) => {
            const treinou = semana.some((t) => diaDaSemana(t.inicio) === n), hoje = diaDaSemana(new Date().toISOString()) === n;
            return <li key={n} className={`${treinou ? 'feito' : ''} ${hoje ? 'hoje' : ''}`} aria-label={`${DIAS[n]}${treinou ? ', treinou' : ''}`}>{d}</li>;
          })}</ol></section>
        <Link className="painel hoje-logos" to="/logos"><span className="apagado pequeno">Devocional de hoje</span><strong>{verso.titulo}</strong><span className="bronze pequeno">{verso.referencia}</span></Link>
        {evolucao && <section className="painel"><h2 className="apagado">Última evolução, {dataCurta(evolucao.data)}</h2><p>{evolucao.nome}</p><p className="bronze grandao">{kg(evolucao.de)} para {kg(evolucao.para)}</p></section>}
        {!aberto && ficha && <>
          {leve && <section className="painel cuidado"><h2>Que tal uma semana leve?</h2><p className="pequeno">{leve} Por 7 dias, você mantém a carga e faz cerca de metade das séries.</p>
            <div className="dupla"><button className="botao" onClick={() => ligarSemanaLeve(true)}>Aceitar</button><button className="botao" onClick={() => recusarSemanaLeve()}>Agora não</button></div></section>}
          <section><h2>Exercícios de hoje</h2>
            {fichas.length > 1 && <div className="opcoes escolha" role="group" aria-label="Escolher ficha">{fichas.map((f) => <button key={f.id} className="opcao" aria-pressed={f.id === ficha.id} onClick={() => setEscolhida(f.id)}>{f.nome}</button>)}</div>}
            <ul className="lista">{itens.map(({ item, exercicio }) => <li key={item.id}><Link className="linha" to={`/exercicios/${exercicio.id}`}><span>{exercicio.nome}</span><span className="numero apagado">{item.series} × {alvo(item.alvoMin, item.alvoMax, UNIDADE[exercicio.tipo])}</span></Link></li>)}</ul></section>
        </>}
      </div>
    </main>
  );
}
