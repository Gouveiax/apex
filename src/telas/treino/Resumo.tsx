import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router-dom';
import { ordenados, resumir, ultimaEvolucao, validasDoItem } from '../../dados/treinos';
import { dataCurta, kg } from '../../formato';
import type { Exercicio, Id, Serie, Treino } from '../../tipos';
import { descrever } from './apoio';

export const duracao = (seg: number) => {
  const min = Math.max(1, Math.round(seg / 60));
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`;
};
export function Numeros({ treino, series, exercicios }: { treino: Treino; series: Serie[]; exercicios: Map<Id, Exercicio> }) {
  const r = resumir(treino, series, exercicios);
  return (
    <dl className="numeros">
      <div><dt>séries</dt><dd className="numero">{r.series}</dd></div>
      <div><dt>duração</dt><dd className="numero">{duracao(r.duracaoSeg)}</dd></div>
      {r.volumeKg > 0 && <div><dt>volume (carga × repetições)</dt><dd className="numero">{kg(Math.round(r.volumeKg))}</dd></div>}
    </dl>
  );
}
export function Resumo({ treino, series, exercicios }: { treino: Treino; series: Serie[]; exercicios: Map<Id, Exercicio> }) {
  const evolucao = useLiveQuery(ultimaEvolucao);
  return (
    <main className="tela">
      <div><p className="apagado">Treino finalizado, {dataCurta(treino.inicio)}</p><h1>{treino.nome}</h1></div>
      <Numeros treino={treino} series={series} exercicios={exercicios} />
      {evolucao?.treinoId === treino.id && <p className="bronze"><strong>Carga recorde em {evolucao.nome}: de {kg(evolucao.de)} para {kg(evolucao.para)}</strong></p>}
      <ul className="lista">{ordenados(treino.itens).map((i) => {
        const e = exercicios.get(i.exercicioId), feitas = validasDoItem(series, i.id);
        return <li key={i.id} className="linha-resumo"><strong>{e?.nome ?? 'Exercício removido'}</strong><span className={feitas.length ? 'numero' : 'apagado'}>{feitas.length && e ? descrever(feitas, e.tipo) : 'Não feito'}</span></li>;
      })}</ul>
      {treino.observacoes && <p>{treino.observacoes}</p>}
      <Link className="botao principal largo" to="/">Voltar para Hoje</Link>
    </main>
  );
}
