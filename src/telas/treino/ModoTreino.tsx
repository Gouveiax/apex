import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { banco } from '../../dados/banco';
import {
  adicionarSerie, campoValor, descartarTreino, desfazerUltimaSerie, finalizarTreino, ordenados, pular, retomar, salvarObservacao,
  segundosRestantes, seriesDoTreino, trocarExercicio, validasDoItem,
} from '../../dados/treinos';
import type { Exercicio, Id, Serie, Treino } from '../../tipos';
import { descrever, escreverNumero, gravarLocal, lerLocal, limparLocal, useGravar, useTelaAcesa, type Rascunho } from './apoio';
import { Descanso } from './Descanso';
import { Confirmar, EditarSerie, ListaDoTreino, Trocar } from './Folhas';
import { chaveRascunho, FimDoExercicio, Painel } from './Painel';
import { duracao, Numeros, Resumo } from './Resumo';
import './treino.css';

export function ModoTreino() {
  const { id = '' } = useParams();
  const dados = useLiveQuery(async () => {
    const treino = await banco.treinos.get(id);
    if (!treino || treino.excluidoEm) return { id, treino: null };
    const exercicios = await banco.exercicios.bulkGet([...new Set(treino.itens.map((i) => i.exercicioId))]);
    return { id, treino, series: await seriesDoTreino(id), exercicios: new Map(exercicios.flatMap((e) => (e ? [[e.id, e] as const] : []))) };
  }, [id]);
  if (!dados || dados.id !== id) return <main className="tela"><p className="apagado">Carregando treino…</p></main>;
  if (!dados.treino) return <main className="tela"><h1>Treino não encontrado</h1><p>Ele pode ter sido descartado.</p><Link className="botao principal" to="/">Voltar para Hoje</Link></main>;
  const { treino, series, exercicios } = dados;
  return treino.fim ? <Resumo treino={treino} series={series} exercicios={exercicios} /> : <EmAndamento key={id} treino={treino} series={series} exercicios={exercicios} />;
}

type Aberta = { tipo: 'lista' | 'trocar' | 'finalizar' | 'descartar' } | { tipo: 'editar'; serie: Serie } | null;

function EmAndamento({ treino, series, exercicios }: { treino: Treino; series: Serie[]; exercicios: Map<Id, Exercicio> }) {
  const navegar = useNavigate();
  const { erro, setErro, gravar } = useGravar();
  const [escolhido, setEscolhido] = useState<Id | null>(() => lerLocal<Id>(treino.id, 'atual'));
  const [folha, setFolha] = useState<Aberta>(null);
  const [observacao, setObservacao] = useState(treino.observacoes);
  useTelaAcesa(true);

  const itens = ordenados(treino.itens);
  const item = itens.find((i) => i.id === escolhido) ?? itens.find((i) => i.situacao === 'pendente') ?? null;
  const exercicio = item && exercicios.get(item.exercicioId);
  const abrir = (f: Aberta) => { setErro(''); setFolha(f); };
  const ir = (id: Id | null) => { setEscolhido(id); gravarLocal(treino.id, 'atual', id); setErro(''); setFolha(null); };
  /** Próximo pendente depois do atual; no fim da lista, volta ao que ficou para trás. */
  const avancar = () => {
    const n = itens.findIndex((i) => i.id === item?.id);
    ir([...itens.slice(n + 1), ...itens.slice(0, Math.max(0, n))].find((i) => i.situacao === 'pendente')?.id ?? null);
  };
  const desfazer = () => gravar(async () => {
    const s = await desfazerUltimaSerie(treino.id);
    if (!s) return;
    // Devolve os valores aos campos: desfazer costuma ser para corrigir.
    const i = itens.find((x) => x.id === s.itemId), e = exercicios.get(s.exercicioId);
    const anterior = series.filter((x) => x.itemId === s.itemId && x.id !== s.id).at(-1);
    if (i && e) gravarLocal(treino.id, chaveRascunho(i, e.id, anterior), { carga: escreverNumero(s.cargaKg), valor: escreverNumero(s[campoValor(e.tipo)]), rir: s.rir, aquecimento: s.aquecimento, cronometro: null } satisfies Rascunho);
    ir(s.itemId);
  });

  const doItem = item ? series.filter((s) => s.itemId === item.id) : [];
  const validas = series.filter((s) => !s.aquecimento).length;
  const completo = !!item && validasDoItem(series, item.id).length >= item.series;
  const pendentes = itens.filter((i) => i.situacao === 'pendente').length;
  const minutos = Math.max(1, Math.round(segundosRestantes(treino, series, exercicios) / 60));
  const aviso = erro && !folha ? <p className="alerta" role="alert">{erro}</p> : null;
  const descanso = treino.descansoInicio && pendentes > 0 ? <Descanso treino={treino} gravar={gravar} /> : null;

  const feitas = exercicio && doItem.length > 0 && (
    <div className="feitas"><span className="apagado pequeno">Séries feitas. Toque para corrigir.</span>
      <div className="opcoes">{doItem.map((s) => <button key={s.id} className="opcao numero" onClick={() => abrir({ tipo: 'editar', serie: s })}>{descrever([s], exercicio.tipo)}{s.aquecimento && <span className="apagado"> aquec.</span>}</button>)}</div>
    </div>
  );
  const desfazerBotao = series.length > 0 && <button className="botao" onClick={desfazer}>Desfazer última série</button>;
  const acoes = item && (
    <div className="acoes">
      {desfazerBotao}
      <button className="botao" onClick={() => gravar(() => adicionarSerie(treino.id, item.id))}>Mais uma série</button>
      {item.situacao === 'pendente' && !completo && <>
        <button className="botao" onClick={() => abrir({ tipo: 'trocar' })}>Trocar exercício</button>
        <button className="botao" onClick={async () => { if (await gravar(() => pular(treino.id, item.id))) avancar(); }}>{validasDoItem(series, item.id).length ? 'Parar por aqui' : 'Pular exercício'}</button>
      </>}
      {exercicio && <Link className="botao" to={`/exercicios/${exercicio.id}`}>Como fazer</Link>}
      <CampoObservacao valor={observacao} mudar={(v) => { setObservacao(v); salvarObservacao(treino.id, v).then(() => setErro(''), () => setErro('A observação não foi salva. Tente de novo.')); }} />
    </div>
  );
  const finalizar = () => abrir({ tipo: validas ? 'finalizar' : 'descartar' });
  const concluirTreino = async () => { if (await gravar(() => finalizarTreino(treino.id), true)) limparLocal(treino.id); };
  const comuns = { treino, gravar, aviso, descanso, feitas, acoes };

  return (
    <main className="modo-treino">
      <header>
        <Link className="botao" to="/" aria-label="Sair e continuar depois">Sair</Link>
        <p className="pequeno"><strong>{itens.length - pendentes} de {itens.length} exercícios</strong><br /><span className="apagado">{pendentes ? `faltam cerca de ${duracao(minutos * 60)}` : 'tudo feito'}</span></p>
        <button className="botao" onClick={() => abrir({ tipo: 'lista' })}>Lista</button>
        <progress aria-label="Séries feitas" value={validas} max={Math.max(1, itens.reduce((n, i) => n + (i.situacao === 'pendente' ? i.series : validasDoItem(series, i.id).length), 0))} />
      </header>

      {!item ? (
        <>
          <div className="corpo"><h1>Treino completo</h1><Numeros treino={treino} series={series} exercicios={exercicios} />
            <div className="acoes">{desfazerBotao}<CampoObservacao valor={observacao} mudar={(v) => { setObservacao(v); salvarObservacao(treino.id, v).then(() => setErro(''), () => setErro('A observação não foi salva. Tente de novo.')); }} /></div></div>
          <div className="rodape">{aviso}<button className="botao principal largo grande" onClick={validas ? concluirTreino : finalizar}>{validas ? 'Finalizar treino' : 'Descartar treino'}</button></div>
        </>
      ) : item.situacao !== 'pendente' || !exercicio ? (
        <>
          <div className="corpo"><h1>{exercicio?.nome ?? 'Exercício removido'}</h1><p className="apagado">{item.situacao === 'pulado' ? 'Você pulou este exercício.' : 'Exercício encerrado.'}</p>{feitas}
            {item.situacao === 'pulado' ? exercicio && <button className="botao" onClick={() => gravar(() => retomar(treino.id, item.id))}>Fazer este exercício</button> : exercicio && acoes}</div>
          <div className="rodape">{aviso}{descanso}<button className="botao principal largo grande" onClick={avancar}>{pendentes ? 'Voltar ao treino' : 'Ir para o final'}</button></div>
        </>
      ) : completo ? (
        <FimDoExercicio {...comuns} item={item} exercicio={exercicio} avancar={avancar} />
      ) : (
        <Painel {...comuns} key={chaveRascunho(item, exercicio.id, doItem.at(-1))} chave={chaveRascunho(item, exercicio.id, doItem.at(-1))}
          item={item} exercicio={exercicio} doItem={doItem} setErro={setErro} trocar={() => abrir({ tipo: 'trocar' })} />
      )}

      {folha?.tipo === 'lista' && <ListaDoTreino {...{ treino, series, exercicios, erro, gravar, ir }} atual={item?.id ?? null} fechar={() => abrir(null)} finalizar={finalizar} descartar={() => abrir({ tipo: 'descartar' })} />}
      {folha?.tipo === 'trocar' && item && <Trocar treino={treino} item={item} nome={exercicio?.nome ?? ''} erro={erro} fechar={() => abrir(null)}
        escolher={async (novo) => {
          // Com séries feitas, fica no original para responder técnica e dor antes de seguir.
          const temValidas = validasDoItem(series, item.id).length > 0;
          let novoItem = item.id;
          if (await gravar(async () => { novoItem = await trocarExercicio(treino.id, item.id, novo); })) ir(temValidas ? item.id : novoItem);
        }} />}
      {folha?.tipo === 'editar' && exercicios.get(folha.serie.exercicioId) && <EditarSerie serie={folha.serie} exercicio={exercicios.get(folha.serie.exercicioId)!} erro={erro} gravar={gravar} fechar={() => abrir(null)} />}
      {folha?.tipo === 'finalizar' && <Confirmar titulo="Finalizar treino?" acao="Finalizar treino" erro={erro} fechar={() => abrir(null)} confirmar={concluirTreino}
        texto={pendentes ? `${pendentes === 1 ? 'Falta 1 exercício' : `Faltam ${pendentes} exercícios`}. O que você já fez será guardado.` : 'Todos os exercícios foram encerrados.'} />}
      {folha?.tipo === 'descartar' && <Confirmar titulo="Descartar treino?" perigo acao="Descartar treino" erro={erro} fechar={() => abrir(null)}
        texto={validas ? `${validas === 1 ? 'A série registrada sai' : `As ${validas} séries registradas saem`} do seu histórico.` : 'Nenhuma série foi registrada, então não há o que guardar.'}
        confirmar={async () => { if (await gravar(() => descartarTreino(treino.id))) { limparLocal(treino.id); navegar('/', { replace: true }); } }} />}
    </main>
  );
}
function CampoObservacao({ valor, mudar }: { valor: string; mudar: (v: string) => void }) {
  return <label className="campo"><span>Observação do treino</span><textarea rows={2} value={valor} onChange={(e) => mudar(e.target.value)} /></label>;
}
