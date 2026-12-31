import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate } from 'react-router-dom';
import { banco, PERFIL_ID } from '../../dados/banco';
import { ligarSemanaLeve, motivoSemanaLeve, recusarSemanaLeve } from '../../dados/semanaLeve';
import { ErroTreino, finalizados, fichasTreinaveis, iniciarTreino, itensDaFicha, proximaFicha, treinoAberto, treinosDaSemana, ultimaEvolucao } from '../../dados/treinos';
import { dataCurta, kg, UNIDADE } from '../../formato';
import type { Id, Nota, Prontidao } from '../../tipos';
import { Triagem, triagemEmDia } from './Triagem';
import './hoje.css';

const PERGUNTAS: [keyof Prontidao, string][] = [['sono', 'Como você dormiu?'], ['disposicao', 'Como está a disposição?'], ['descanso', 'O corpo está descansado?']];

export function Hoje() {
  const navegar = useNavigate();
  const [escolhida, setEscolhida] = useState<Id | null>(null);
  const [perguntando, setPerguntando] = useState(false);
  const [notas, setNotas] = useState<Partial<Prontidao>>({});
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const dados = useLiveQuery(async () => {
    const [aberto, fichas, proxima, semana, evolucao, perfil] = await Promise.all([treinoAberto(), fichasTreinaveis(), proximaFicha(), treinosDaSemana(), ultimaEvolucao(), banco.perfil.get(PERFIL_ID)]);
    const listas = new Map(await Promise.all(fichas.map(async (f) => [f.id, await itensDaFicha(f.id)] as const)));
    return { aberto, fichas, proxima, semana: semana.length, evolucao, meta: perfil?.diasPorSemana ?? 3, listas, triado: triagemEmDia(perfil), leve: motivoSemanaLeve(await finalizados(), perfil) };
  });
  if (!dados) return <main className="tela"><h1>Hoje</h1><p className="apagado">Carregando…</p></main>;
  const { aberto, fichas, proxima, semana, evolucao, meta, listas, triado, leve } = dados;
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
  const aviso = erro && <p className="alerta" role="alert">{erro}</p>;

  if (perguntando && !triado && !aberto) return <Triagem aoConcluir={() => window.scrollTo(0, 0)} aoVoltar={() => { setPerguntando(false); window.scrollTo(0, 0); }} />;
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
        {aviso}
        <button className="botao principal largo" disabled={ocupado || !sono || !disposicao || !descanso} onClick={() => sono && disposicao && descanso && iniciar({ sono, disposicao, descanso })}>Começar treino</button>
        <div className="dupla"><button className="botao" onClick={() => setPerguntando(false)}>Voltar</button><button className="botao" disabled={ocupado} onClick={() => iniciar(null)}>Pular</button></div>
      </main>
    );
  }
  return (
    <main className="tela">
      <h1>Hoje</h1>
      {aberto ? (
        <section className="do-dia"><p className="apagado">Treino em andamento, iniciado em {dataCurta(aberto.inicio)}</p><h2>{aberto.nome}</h2>
          <p>{aberto.itens.filter((i) => i.situacao !== 'pendente').length} de {aberto.itens.length} exercícios encerrados</p>
          <Link className="botao principal largo" to={`/treino/${aberto.id}`}>Continuar treino</Link>
        </section>
      ) : ficha ? (
        <>
        {leve && <section className="do-dia"><h2>Que tal uma semana leve?</h2><p>{leve} Por 7 dias, você mantém a carga e faz cerca de metade das séries.</p>
          <div className="dupla"><button className="botao" onClick={() => ligarSemanaLeve(true)}>Aceitar</button><button className="botao" onClick={() => recusarSemanaLeve()}>Agora não</button></div></section>}
        <section className="do-dia"><p className="apagado">Treino do dia</p><h2>{ficha.nome}</h2>
          {fichas.length > 1 && <div className="opcoes" role="group" aria-label="Escolher ficha">{fichas.map((f) => <button key={f.id} className="opcao" aria-pressed={f.id === ficha.id} onClick={() => setEscolhida(f.id)}>{f.nome}</button>)}</div>}
          <button className="botao principal largo" onClick={() => { setNotas({}); setPerguntando(true); window.scrollTo(0, 0); }}>Começar</button>
          <ul className="lista">{listas.get(ficha.id)?.map(({ item, exercicio }) => <li key={item.id} className="linha"><span>{exercicio.nome}</span><span className="numero apagado">{item.series} × {item.alvoMin === item.alvoMax ? item.alvoMin : `${item.alvoMin}-${item.alvoMax}`} {UNIDADE[exercicio.tipo]}</span></li>)}</ul>
        </section>
        </>
      ) : (
        <section className="do-dia"><h2>Monte sua primeira ficha</h2><p className="apagado">A ficha diz quais exercícios fazer em cada treino.</p><Link className="botao principal largo" to="/fichas">Ir para Fichas</Link></section>
      )}
      <section><p className="semana"><strong className="numero">{semana}<span className="apagado"> de {meta}</span></strong> {semana === 1 ? 'treino' : 'treinos'} nesta semana</p></section>
      {evolucao && <section className="evolucao"><p className="apagado">Última evolução, {dataCurta(evolucao.data)}</p><p><strong>{evolucao.nome}</strong></p><p className="bronze numero">{kg(evolucao.de)} para {kg(evolucao.para)}</p></section>}
    </main>
  );
}
