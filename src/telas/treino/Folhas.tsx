import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { campoValor, editarSerie, opcoesDeTroca, ordenados, reordenar, usaCarga, usaRir, validasDoItem } from '../../dados/treinos';
import { EQUIPAMENTOS } from '../../formato';
import type { Exercicio, Id, ItemTreino, Serie, Treino } from '../../tipos';
import { escreverNumero, lerNumero } from './apoio';
import { Ajuste, Reserva } from './Campos';
import { Folha } from './Folha';
import { nomeValor, passoCarga, passoValor } from './Painel';

type Gravar = (acao: () => Promise<unknown>, principal?: boolean) => Promise<boolean>;
type Mapa = Map<Id, Exercicio>;

export function ListaDoTreino({ treino, series, exercicios, atual, erro, gravar, ir, fechar, finalizar, descartar }: {
  treino: Treino; series: Serie[]; exercicios: Mapa; atual: Id | null; erro: string; gravar: Gravar; ir: (id: Id) => void; fechar: () => void; finalizar: () => void; descartar: () => void;
}) {
  const itens = ordenados(treino.itens);
  return (
    <Folha titulo="Lista do treino" fechar={fechar}>
      {erro && <p className="alerta" role="alert">{erro}</p>}
      <ol className="lista">{itens.map((i, n) => {
        const nome = exercicios.get(i.exercicioId)?.nome ?? 'Exercício removido';
        return (
          <li key={i.id} className="linha-item">
            <button className="ir" aria-current={i.id === atual || undefined} onClick={() => ir(i.id)}>
              <strong>{nome}</strong>
              <span className="apagado pequeno">{i.situacao === 'pulado' ? 'Pulado' : `${validasDoItem(series, i.id).length} de ${i.series} ${i.series === 1 ? 'série' : 'séries'}${i.situacao === 'concluido' ? ', encerrado' : ''}`}{i.id === atual && ' · na tela'}</span>
            </button>
            <button className="botao" aria-label={`Subir ${nome}`} disabled={n === 0} onClick={() => gravar(() => reordenar(treino.id, i.id, -1))}>↑</button>
            <button className="botao" aria-label={`Descer ${nome}`} disabled={n === itens.length - 1} onClick={() => gravar(() => reordenar(treino.id, i.id, 1))}>↓</button>
          </li>
        );
      })}</ol>
      <button className="botao largo" onClick={finalizar}>Finalizar treino</button>
      <button className="botao perigo largo" onClick={descartar}>Descartar treino</button>
    </Folha>
  );
}

export function Trocar({ treino, item, nome, erro, escolher, fechar }: { treino: Treino; item: ItemTreino; nome: string; erro: string; escolher: (id: Id) => void; fechar: () => void }) {
  const opcoes = useLiveQuery(() => opcoesDeTroca(treino, item.id), [treino, item.id]);
  return (
    <Folha titulo="Trocar exercício" fechar={fechar}>
      <p className="apagado">No lugar de {nome}, com o que você tem disponível. As séries já feitas continuam registradas.</p>
      {erro && <p className="alerta" role="alert">{erro}</p>}
      {opcoes === undefined ? <p className="apagado">Carregando…</p> : !opcoes.length
        ? <p>Nenhum exercício do mesmo tipo combina com seus equipamentos e limitações. Você pode pular este ou rever o Perfil.</p>
        : <ul className="lista">{opcoes.map((e) => (
          <li key={e.id}><button className="ir" onClick={() => escolher(e.id)}><strong>{e.nome}</strong><span className="apagado pequeno">{e.equipamentos.map((x) => EQUIPAMENTOS[x]).join(', ')}</span></button></li>
        ))}</ul>}
    </Folha>
  );
}

export function EditarSerie({ serie, exercicio, erro, gravar, fechar }: { serie: Serie; exercicio: Exercicio; erro: string; gravar: Gravar; fechar: () => void }) {
  const { tipo, porLado } = exercicio, campo = campoValor(tipo), casas = tipo === 'carga-distancia' ? 1 : 0;
  const [carga, setCarga] = useState(escreverNumero(serie.cargaKg)), [valor, setValor] = useState(escreverNumero(serie[campo]));
  const [rir, setRir] = useState(serie.rir), [aquecimento, setAquecimento] = useState(serie.aquecimento);
  const salvar = async () => {
    if (await gravar(() => editarSerie(serie.treinoId, serie.id, { cargaKg: lerNumero(carga), [campo]: lerNumero(valor, casas), rir, aquecimento }))) fechar();
  };
  return (
    <Folha titulo="Corrigir série" fechar={fechar}>
      {usaCarga(tipo) && <Ajuste rotulo="kg" nome="carga" valor={carga} passo={passoCarga(exercicio)} casas={2} minimo={0} mudar={setCarga} />}
      <Ajuste rotulo={nomeValor(tipo, porLado)} nome={nomeValor(tipo, false)} valor={valor} passo={passoValor(tipo)} casas={casas} minimo={1} mudar={setValor} />
      {usaRir(tipo) && <Reserva valor={rir} mudar={setRir} desligado={aquecimento} />}
      <button className="opcao" aria-pressed={aquecimento} onClick={() => setAquecimento(!aquecimento)}>Foi aquecimento</button>
      {erro && <p className="alerta" role="alert">{erro}</p>}
      <button className="botao principal largo" onClick={salvar}>Salvar correção</button>
    </Folha>
  );
}

export function Confirmar({ titulo, texto, acao, perigo, erro, confirmar, fechar }: { titulo: string; texto: string; acao: string; perigo?: boolean; erro: string; confirmar: () => void; fechar: () => void }) {
  return (
    <Folha titulo={titulo} fechar={fechar}>
      <p>{texto}</p>
      {erro && <p className="alerta" role="alert">{erro}</p>}
      <button className={`botao largo ${perigo ? 'perigo' : 'principal'}`} onClick={confirmar}>{acao}</button>
    </Folha>
  );
}
