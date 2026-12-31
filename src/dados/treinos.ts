import { banco, alterar, ativos, excluir, novoRegistro, PERFIL_ID } from './banco';
import { diaLocal } from '../formato';
import { nivelProntidao } from '../regras/prontidao';
import { sugerir } from '../regras/progressao';
import { musculosDeAtencao } from './fichas';
import { semanaLeveAtiva } from './semanaLeve';
import type { Exercicio, Ficha, FichaExercicio, Id, ItemTreino, Prontidao, Serie, SessaoExercicio, TipoRegistro, Treino } from '../tipos';

export type DadosSerie = Pick<Serie, 'aquecimento' | 'cargaKg' | 'reps' | 'segundos' | 'metros' | 'rir'>;
/** O alvo do item é o sugerido; recalcular a partir dele, e não de `original`, acumularia a faixa ampliada. */
export type ItemComSugestao = ItemTreino;
/** Erro cuja mensagem pode ser mostrada ao usuário. */
export class ErroTreino extends Error {}

export const usaCarga = (tipo: TipoRegistro) => tipo === 'carga-reps' || tipo === 'carga-distancia';
/** "Quantas ainda dava para fazer" só faz sentido contando repetições. */
export const usaRir = (tipo: TipoRegistro) => tipo === 'carga-reps' || tipo === 'reps';
export const campoValor = (tipo: TipoRegistro): 'reps' | 'segundos' | 'metros' =>
  tipo === 'tempo' ? 'segundos' : tipo === 'carga-distancia' ? 'metros' : 'reps';
export const ordenados = (itens: ItemTreino[]): ItemComSugestao[] => [...itens].sort((a, b) => a.ordem - b.ordem);
export const validasDoItem = (series: Serie[], itemId: Id) => series.filter((s) => s.itemId === itemId && !s.aquecimento && !s.excluidoEm);
const porHora = (a: Serie, b: Serie) => a.feitaEm.localeCompare(b.feitaEm) || a.ordem - b.ordem;

// ---- Leitura ----
export async function treinoAberto(): Promise<Treino | null> {
  return ativos(await banco.treinos.toArray()).filter((t) => !t.fim).sort((a, b) => b.inicio.localeCompare(a.inicio))[0] ?? null;
}
export async function seriesDoTreino(treinoId: Id): Promise<Serie[]> {
  return ativos(await banco.series.where('treinoId').equals(treinoId).toArray()).sort(porHora);
}
/** Exercícios da ficha que ainda existem, na ordem. */
export async function itensDaFicha(fichaId: Id): Promise<{ item: FichaExercicio; exercicio: Exercicio }[]> {
  const itens = ativos(await banco.fichaExercicios.where('fichaId').equals(fichaId).toArray()).sort((a, b) => a.ordem - b.ordem);
  const exercicios = await banco.exercicios.bulkGet(itens.map((i) => i.exercicioId));
  return itens.flatMap((item, n) => { const exercicio = exercicios[n]; return exercicio && !exercicio.excluidoEm ? [{ item, exercicio }] : []; });
}
/** Fichas em uso que têm pelo menos um exercício. */
export async function fichasTreinaveis(): Promise<Ficha[]> {
  const fichas = ativos(await banco.fichas.toArray()).filter((f) => !f.arquivada).sort((a, b) => a.ordem - b.ordem || a.criadoEm.localeCompare(b.criadoEm));
  const comItens = await Promise.all(fichas.map(async (f) => (await itensDaFicha(f.id)).length > 0));
  return fichas.filter((_, n) => comItens[n]);
}
export async function finalizados(): Promise<Treino[]> {
  return ativos(await banco.treinos.toArray()).filter((t) => t.fim).sort((a, b) => b.inicio.localeCompare(a.inicio));
}
/** A ficha seguinte à do último treino concluído; depois da última, volta à primeira. */
export async function proximaFicha(): Promise<Ficha | null> {
  const fichas = await fichasTreinaveis();
  if (!fichas.length) return null;
  const ultimo = (await finalizados()).find((t) => t.fichaId);
  if (!ultimo) return fichas[0];
  const n = fichas.findIndex((f) => f.id === ultimo.fichaId);
  if (n >= 0) return fichas[(n + 1) % fichas.length];
  const antiga = await banco.fichas.get(ultimo.fichaId!);
  return (antiga && fichas.find((f) => f.ordem > antiga.ordem)) || fichas[0];
}

const PIOR_TECNICA = ['ruim', 'regular', 'boa'] as const;
/** Da sessão mais recente para a mais antiga. Repetido no mesmo treino conta como uma sessão só. */
export async function historicoDoExercicio(exercicioId: Id, antesDoTreino: Pick<Treino, 'id' | 'inicio'> | null = null): Promise<SessaoExercicio[]> {
  const series = ativos(await banco.series.where('exercicioId').equals(exercicioId).toArray()).filter((s) => !s.aquecimento).sort(porHora);
  const treinos = ativos((await banco.treinos.bulkGet([...new Set(series.map((s) => s.treinoId))])).filter((t): t is Treino => !!t))
    .filter((t) => t.fim && (!antesDoTreino || (t.id !== antesDoTreino.id && t.inicio < antesDoTreino.inicio)))
    .sort((a, b) => b.inicio.localeCompare(a.inicio));
  return treinos.flatMap((t) => {
    const minhas = series.filter((s) => s.treinoId === t.id);
    const itens = ordenados(t.itens).filter((i) => minhas.some((s) => s.itemId === i.id));
    if (!itens.length) return [];
    const { alvoMin, alvoMax, rirAlvo } = itens[0];
    return [{
      data: t.inicio, alvoMin, alvoMax, rirAlvo,
      tecnica: PIOR_TECNICA.find((x) => itens.some((i) => i.tecnica === x)) ?? null,
      dor: itens.some((i) => i.dor === true) ? true : itens.some((i) => i.dor === false) ? false : null,
      semanaLeve: t.semanaLeve, prontidaoBaixa: nivelProntidao(t.prontidao) === 'baixa',
      faixaAmpliada: itens[0].sugestao?.faixaAmpliada ?? false,
      series: minhas.map(({ cargaKg, reps, segundos, metros, rir }) => ({ cargaKg, reps, segundos, metros, rir })),
    }];
  });
}
/** Aplica as regras sobre `original` e grava o resultado no item. */
async function comSugestao(t: Treino, item: ItemTreino, exercicio: Exercicio, original: { series: number; min: number; max: number }): Promise<ItemComSugestao> {
  const sugestao = sugerir({
    exercicio, alvo: { ...original, rir: item.rirAlvo }, historico: await historicoDoExercicio(exercicio.id, t),
    prontidao: t.prontidao, semanaLeve: t.semanaLeve, agora: t.inicio,
  });
  return { ...item, exercicioId: exercicio.id, series: Math.max(1, sugestao.series), alvoMin: sugestao.alvoMin, alvoMax: sugestao.alvoMax, original, sugestao };
}

/** Treinos finalizados na semana de `agora`, de segunda a domingo, no fuso de São Paulo. */
export async function treinosDaSemana(agora = new Date().toISOString()): Promise<Treino[]> {
  const dia = new Date(`${diaLocal(agora)}T00:00:00Z`);
  const somar = (n: number) => new Date(dia.getTime() + n * 86400000).toISOString().slice(0, 10);
  const desdeSegunda = (dia.getUTCDay() + 6) % 7;
  const segunda = somar(-desdeSegunda), domingo = somar(6 - desdeSegunda);
  return (await finalizados()).filter((t) => { const d = diaLocal(t.inicio); return d >= segunda && d <= domingo; });
}
export interface Evolucao { treinoId: Id; exercicioId: Id; nome: string; de: number; para: number; data: string }
/** A última vez em que a carga passou de tudo que já tinha sido feito antes naquele exercício. */
export async function ultimaEvolucao(): Promise<Evolucao | null> {
  const maximos = new Map<Id, number>();
  const todas = ativos(await banco.series.toArray()).filter((s) => !s.aquecimento && s.cargaKg !== null);
  let achada: Omit<Evolucao, 'nome'> | null = null;
  for (const t of (await finalizados()).reverse()) {
    const noTreino = new Map<Id, number>();
    for (const s of todas) if (s.treinoId === t.id) noTreino.set(s.exercicioId, Math.max(noTreino.get(s.exercicioId) ?? 0, s.cargaKg!));
    for (const [exercicioId, para] of noTreino) {
      const de = maximos.get(exercicioId);
      if (de !== undefined && para > de) achada = { treinoId: t.id, exercicioId, de, para, data: t.inicio };
      maximos.set(exercicioId, Math.max(de ?? 0, para));
    }
  }
  const nome = achada && (await banco.exercicios.get(achada.exercicioId))?.nome;
  return achada && nome ? { ...achada, nome } : null;
}

export function resumir(treino: Treino, series: Serie[], exercicios: Map<Id, Exercicio>) {
  const validas = ativos(series).filter((s) => !s.aquecimento);
  const volumeKg = validas.reduce((v, s) => v + (s.cargaKg ?? 0) * (s.reps ?? 0) * (exercicios.get(s.exercicioId)?.porLado ? 2 : 1), 0);
  const fim = treino.fim ? new Date(treino.fim).getTime() : Date.now();
  return { series: validas.length, volumeKg, duracaoSeg: Math.max(0, Math.round((fim - new Date(treino.inicio).getTime()) / 1000)) };
}
/** Estimativa: execução, descanso e um minuto para trocar de exercício. */
export function segundosRestantes(treino: Treino, series: Serie[], exercicios: Map<Id, Exercicio>): number {
  return treino.itens.filter((i) => i.situacao === 'pendente').reduce((total, i) => {
    const faltam = Math.max(0, i.series - validasDoItem(series, i.id).length);
    const e = exercicios.get(i.exercicioId);
    const execucao = (e?.tipo === 'tempo' ? i.alvoMax : 40) * (e?.porLado ? 2 : 1);
    return total + faltam * (execucao + i.descansoSeg) + (faltam ? 60 : 0);
  }, 0);
}

// ---- Escrita ----
/** Um treino aberto por vez: se já houver um, devolve o dele (toque duplo não cria outro). */
export async function iniciarTreino(fichaId: Id, prontidao: Prontidao | null): Promise<Id> {
  return banco.transaction('rw', [banco.treinos, banco.series, banco.fichas, banco.fichaExercicios, banco.exercicios, banco.perfil], async () => {
    const aberto = await treinoAberto();
    if (aberto) return aberto.id;
    const ficha = await banco.fichas.get(fichaId);
    const daFicha = await itensDaFicha(fichaId);
    if (!ficha || ficha.excluidoEm) throw new ErroTreino('Esta ficha não existe mais.');
    if (!daFicha.length) throw new ErroTreino('Esta ficha não tem exercícios.');
    const registro = novoRegistro();
    const treino: Treino = {
      ...registro, fichaId, nome: ficha.nome, inicio: registro.criadoEm, fim: null, prontidao, itens: [],
      semanaLeve: semanaLeveAtiva(await banco.perfil.get(PERFIL_ID)), observacoes: '', descansoInicio: null, descansoSeg: null,
    };
    for (const [ordem, { item: f, exercicio }] of daFicha.entries()) {
      const { exercicioId, series, alvoMin, alvoMax, rirAlvo, descansoSeg } = f;
      const item: ItemTreino = { id: crypto.randomUUID(), exercicioId, ordem, series, alvoMin, alvoMax, rirAlvo, descansoSeg, situacao: 'pendente', tecnica: null, dor: null };
      treino.itens.push(await comSugestao(treino, item, exercicio, { series, min: alvoMin, max: alvoMax }));
    }
    await banco.treinos.add(treino);
    return treino.id;
  });
}

/** Muda treino e séries na mesma transação. `mudar` altera o objeto recebido. */
async function noTreino<T>(treinoId: Id, mudar: (t: Treino, series: Serie[]) => T | Promise<T>): Promise<T> {
  return banco.transaction('rw', [banco.treinos, banco.series, banco.exercicios, banco.perfil], async () => {
    const t = await banco.treinos.get(treinoId);
    if (!t || t.excluidoEm) throw new ErroTreino('Este treino não existe mais.');
    if (t.fim) throw new ErroTreino('Este treino já foi finalizado.');
    const resultado = await mudar(t, await seriesDoTreino(treinoId));
    const { itens, fim, observacoes, descansoInicio, descansoSeg } = t;
    await alterar(banco.treinos, treinoId, { itens, fim, observacoes, descansoInicio, descansoSeg });
    return resultado;
  });
}
function achar(t: Treino, itemId: Id): ItemComSugestao {
  const item = t.itens.find((i) => i.id === itemId);
  if (!item) throw new ErroTreino('Este exercício não está mais no treino.');
  return item;
}
function pararDescanso(t: Treino) { t.descansoInicio = null; t.descansoSeg = null; }

/** Deixa só os campos do tipo e recusa valor ausente, em vez de inventar. */
function conferir(d: DadosSerie, tipo: TipoRegistro): DadosSerie {
  const campo = campoValor(tipo), valor = d[campo];
  if (usaCarga(tipo) && (d.cargaKg === null || !Number.isFinite(d.cargaKg) || d.cargaKg < 0)) throw new ErroTreino('Informe a carga. Use 0 se for sem peso.');
  if (valor === null || !Number.isFinite(valor) || valor <= 0) throw new ErroTreino('Informe quanto você fez.');
  return { aquecimento: d.aquecimento, rir: d.aquecimento || !usaRir(tipo) ? null : d.rir, cargaKg: usaCarga(tipo) ? d.cargaKg : null, reps: null, segundos: null, metros: null, [campo]: valor };
}
async function lerExercicio(id: Id): Promise<Exercicio> {
  const e = await banco.exercicios.get(id);
  if (!e) throw new ErroTreino('Exercício não encontrado.');
  return e;
}

export const concluirSerie = (treinoId: Id, itemId: Id, dados: DadosSerie): Promise<Id> => noTreino(treinoId, async (t, series) => {
  const item = achar(t, itemId);
  if (item.situacao !== 'pendente') throw new ErroTreino('Este exercício já foi encerrado.');
  if (!dados.aquecimento && validasDoItem(series, itemId).length >= item.series) throw new ErroTreino('As séries deste exercício já foram feitas.');
  const limpos = conferir(dados, (await lerExercicio(item.exercicioId)).tipo);
  const registro = novoRegistro();
  // Sempre depois da anterior, para "desfazer" acertar mesmo se o relógio do aparelho mudar.
  const anterior = series.at(-1);
  const feitaEm = new Date(Math.max(Date.now(), anterior ? new Date(anterior.feitaEm).getTime() + 1 : 0)).toISOString();
  const ordem = Math.max(-1, ...series.filter((s) => s.itemId === itemId).map((s) => s.ordem)) + 1;
  await banco.series.add({ ...registro, treinoId, itemId, exercicioId: item.exercicioId, ordem, feitaEm, ...limpos });
  t.descansoInicio = registro.criadoEm; t.descansoSeg = item.descansoSeg;
  return registro.id;
});
export const desfazerUltimaSerie = (treinoId: Id): Promise<Serie | null> => noTreino(treinoId, async (t, series) => {
  const ultima = series.at(-1);
  if (!ultima) return null;
  await excluir(banco.series, ultima.id);
  Object.assign(achar(t, ultima.itemId), { situacao: 'pendente', tecnica: null, dor: null });
  pararDescanso(t);
  return ultima;
});
export const editarSerie = (treinoId: Id, serieId: Id, mudancas: Partial<DadosSerie>): Promise<void> => noTreino(treinoId, async (_, series) => {
  const s = series.find((x) => x.id === serieId);
  if (!s) throw new ErroTreino('Esta série não existe mais.');
  await alterar(banco.series, serieId, conferir({ ...s, ...mudancas }, (await lerExercicio(s.exercicioId)).tipo));
});
export const pular = (treinoId: Id, itemId: Id): Promise<void> => noTreino(treinoId, (t, series) => {
  // Com séries feitas, o exercício conta pelo que foi feito.
  achar(t, itemId).situacao = validasDoItem(series, itemId).length ? 'concluido' : 'pulado';
  pararDescanso(t);
});
export const retomar = (treinoId: Id, itemId: Id): Promise<void> => noTreino(treinoId, (t) => { achar(t, itemId).situacao = 'pendente'; });
export const adicionarSerie = (treinoId: Id, itemId: Id): Promise<void> => noTreino(treinoId, (t, series) => {
  const item = achar(t, itemId);
  item.series = Math.max(item.situacao === 'pendente' ? item.series : 0, validasDoItem(series, itemId).length) + 1;
  item.situacao = 'pendente';
});
export const reordenar = (treinoId: Id, itemId: Id, direcao: -1 | 1): Promise<void> => noTreino(treinoId, (t) => {
  const itens = ordenados(t.itens), de = itens.findIndex((i) => i.id === achar(t, itemId).id), para = de + direcao;
  if (para < 0 || para >= itens.length) return;
  [itens[de], itens[para]] = [itens[para], itens[de]];
  t.itens = itens.map((i, ordem) => ({ ...i, ordem }));
});
/** Com `encerrar` falso, só guarda a resposta e o exercício continua na tela. */
export const registrarFimDoExercicio = (treinoId: Id, itemId: Id, respostas: Partial<Pick<ItemTreino, 'tecnica' | 'dor'>>, encerrar = true): Promise<void> =>
  noTreino(treinoId, (t) => { Object.assign(achar(t, itemId), respostas, encerrar ? { situacao: 'concluido' } : {}); });

/** Mesmo padrão ou substituto indicado, com equipamento disponível e sem forçar uma limitação; substitutos indicados primeiro. */
export async function opcoesDeTroca(treino: Treino, itemId: Id): Promise<Exercicio[]> {
  const [atual, perfil] = await Promise.all([banco.exercicios.get(achar(treino, itemId).exercicioId), banco.perfil.get(PERFIL_ID)]);
  if (!atual) return [];
  const tem = new Set([...(perfil?.equipamentos ?? []), 'nenhum']), limites = new Set(perfil?.limitacoes ?? []);
  const jaNoTreino = new Set(treino.itens.filter((i) => i.situacao !== 'pulado').map((i) => i.exercicioId));
  const posicao = (e: Exercicio) => { const n = atual.substitutos.indexOf(e.id); return n < 0 ? Infinity : n; };
  return ativos(await banco.exercicios.toArray())
    .filter((e) => (e.padrao === atual.padrao || atual.substitutos.includes(e.id)) && e.id !== atual.id && !jaNoTreino.has(e.id) && e.equipamentos.every((x) => tem.has(x)) && !e.exige.some((r) => limites.has(r)))
    // O que não força um músculo que pede cuidado vem antes.
    .sort((a, b) => musculosDeAtencao(a, perfil).length - musculosDeAtencao(b, perfil).length || (posicao(a) === posicao(b) ? a.nome.localeCompare(b.nome, 'pt-BR') : posicao(a) - posicao(b)));
}
const ALVO_PADRAO: Record<TipoRegistro, [number, number]> = { 'carga-reps': [8, 12], reps: [8, 12], tempo: [30, 45], 'carga-distancia': [20, 30] };
/** Séries feitas ficam no exercício original; o que falta vira um item novo logo depois. Devolve o item do novo exercício. */
export const trocarExercicio = (treinoId: Id, itemId: Id, novoExercicioId: Id): Promise<Id> => noTreino(treinoId, async (t, series) => {
  const item = achar(t, itemId);
  if (item.situacao !== 'pendente') throw new ErroTreino('Este exercício já foi encerrado.');
  const exercicio = (await opcoesDeTroca(t, itemId)).find((e) => e.id === novoExercicioId);
  if (!exercicio) throw new ErroTreino('Este exercício não pode entrar na troca.');
  const mesmoTipo = (await lerExercicio(item.exercicioId)).tipo === exercicio.tipo;
  const antes = item.original ?? { series: item.series, min: item.alvoMin, max: item.alvoMax };
  const [min, max] = mesmoTipo ? [antes.min, antes.max] : ALVO_PADRAO[exercicio.tipo];
  const feitas = validasDoItem(series, itemId).length, temSerie = series.some((s) => s.itemId === itemId);
  const novo = await comSugestao(t, { ...item, id: temSerie ? crypto.randomUUID() : item.id, tecnica: null, dor: null }, exercicio, { series: antes.series, min, max });
  novo.series = Math.max(1, Math.min(novo.series, item.series - feitas));
  // Com séries, o original segue pendente e completo: a tela ainda pergunta técnica e dor dele.
  if (feitas) item.series = feitas; else item.situacao = 'pulado';
  t.itens = ordenados(t.itens).flatMap((i) => (i.id !== itemId ? [i] : temSerie ? [i, novo] : [novo])).map((i, ordem) => ({ ...i, ordem }));
  return novo.id;
});

export const salvarObservacao = (treinoId: Id, observacoes: string): Promise<void> => noTreino(treinoId, (t) => { t.observacoes = observacoes; });
export const encerrarDescanso = (treinoId: Id): Promise<void> => noTreino(treinoId, pararDescanso);
export const somarDescanso = (treinoId: Id, segundos: number): Promise<void> => noTreino(treinoId, (t) => {
  if (!t.descansoInicio || t.descansoSeg === null) return;
  const passou = Math.max(0, (Date.now() - new Date(t.descansoInicio).getTime()) / 1000);
  t.descansoSeg = Math.ceil(Math.max(t.descansoSeg, passou)) + segundos;
});

const ESQUECIDO_MS = 2 * 3600 * 1000;
export async function finalizarTreino(treinoId: Id): Promise<void> {
  const atual = await banco.treinos.get(treinoId);
  if (atual?.fim && !atual.excluidoEm) return;
  await noTreino(treinoId, (t, series) => {
    if (!series.some((s) => !s.aquecimento)) throw new ErroTreino('Nenhuma série registrada. Faça ao menos uma ou descarte o treino.');
    for (const i of t.itens) if (i.situacao === 'pendente') i.situacao = validasDoItem(series, i.id).length ? 'concluido' : 'pulado';
    // Treino esquecido aberto termina na última série, para não inflar a duração.
    const ultima = new Date(series.at(-1)!.feitaEm).getTime(), agora = Date.now();
    t.fim = new Date(agora - ultima > ESQUECIDO_MS ? ultima : agora).toISOString();
    pararDescanso(t);
  });
}
/** A confirmação é responsabilidade da tela. */
export async function descartarTreino(treinoId: Id): Promise<void> {
  await noTreino(treinoId, async (_, series) => {
    for (const s of series) await excluir(banco.series, s.id);
    await excluir(banco.treinos, treinoId);
  });
}
