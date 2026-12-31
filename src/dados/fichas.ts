import { alterar, ativos, banco, excluir, novoRegistro, PERFIL_ID } from './banco';
import type { Exercicio, Ficha, FichaExercicio, Id, Musculo, Perfil, TipoRegistro } from '../tipos';

type Modelo = [exercicioId: Id, series: number, min: number, max: number, descansoSeg: number];
const DIAS: { nome: string; itens: Modelo[] }[] = [
  { nome: 'Treino A', itens: [['agachamento-goblet', 3, 8, 12, 120], ['supino-reto', 3, 6, 10, 120], ['remada-baixa', 3, 8, 12, 90], ['farmers-walk', 3, 30, 30, 90], ['prancha', 3, 30, 45, 60]] },
  { nome: 'Treino B', itens: [['terra-romeno', 3, 8, 10, 120], ['desenvolvimento-halteres', 3, 8, 12, 120], ['puxada-frente', 3, 8, 12, 90], ['avanco', 2, 8, 12, 90], ['pallof-press', 2, 10, 12, 60]] },
  { nome: 'Treino C', itens: [['leg-press', 3, 10, 12, 120], ['flexao', 3, 8, 15, 120], ['remada-unilateral', 3, 8, 12, 90], ['caminhada-carga-um-lado', 3, 20, 20, 90], ['dead-bug', 2, 8, 12, 60]] },
];

const NIVEIS: Perfil['experiencia'][] = ['iniciante', 'intermediario', 'avancado'];
export interface Troca { dia: string; de: string; para: string; motivo: string }
export interface SemSubstituto { dia: string; nome: string; motivo: string }
export interface ResultadoFichas { criou: boolean; trocas: Troca[]; semSubstituto: SemSubstituto[] }

/** Por que o exercício não serve para o perfil; null quando serve. */
export function impedimento(e: Exercicio, perfil: Pick<Perfil, 'equipamentos' | 'limitacoes'> | undefined): 'equipamento' | 'limitação' | null {
  if (!perfil) return null;
  if (e.exige.some((r) => perfil.limitacoes.includes(r))) return 'limitação';
  if (e.equipamentos.some((q) => q !== 'nenhum' && !perfil.equipamentos.includes(q))) return 'equipamento';
  return null;
}

async function proximaOrdem(): Promise<number> {
  return ativos(await banco.fichas.toArray()).reduce((m, f) => Math.max(m, f.ordem + 1), 0);
}
const novaFicha = (nome: string, ordem: number): Ficha => ({ ...novoRegistro(), nome, ordem, arquivada: false });

/** Só cria quando não há nenhuma ficha; a transação protege contra toque duplo. */
export function criarFichasIniciais(): Promise<ResultadoFichas> {
  return banco.transaction('rw', banco.fichas, banco.fichaExercicios, banco.exercicios, banco.perfil, async () => {
    const resultado: ResultadoFichas = { criou: false, trocas: [], semSubstituto: [] };
    if (ativos(await banco.fichas.toArray()).length) return resultado;
    const perfil = await banco.perfil.get(PERFIL_ID);
    const porId = new Map(ativos(await banco.exercicios.toArray()).map((e) => [e.id, e]));
    // Biblioteca ainda não carregada: melhor não criar fichas vazias.
    if (!DIAS.some((d) => d.itens.some(([id]) => porId.has(id)))) return resultado;
    let ordemFicha = await proximaOrdem();
    for (const dia of DIAS) {
      const ficha = novaFicha(dia.nome, ordemFicha++);
      await banco.fichas.add(ficha);
      const usados = new Set<Id>();
      // Os originais que servem ficam reservados, para um substituto não repeti-los.
      const originais = new Set(dia.itens.map(([id]) => id).filter((id) => {
        const e = porId.get(id); return e && !impedimento(e, perfil);
      }));
      let ordem = 0;
      for (const [id, series, min, max, descansoSeg] of dia.itens) {
        const original = porId.get(id);
        if (!original) { resultado.semSubstituto.push({ dia: dia.nome, nome: id, motivo: 'não está na biblioteca' }); continue; }
        let escolhido = original;
        const problema = impedimento(original, perfil);
        if (problema) {
          const motivo = problema === 'limitação' ? 'por causa de uma limitação do seu perfil' : 'por falta de equipamento';
          const sub = substituto(original, porId, perfil, new Set([...usados, ...originais]));
          if (!sub) { resultado.semSubstituto.push({ dia: dia.nome, nome: original.nome, motivo }); continue; }
          resultado.trocas.push({ dia: dia.nome, de: original.nome, para: sub.nome, motivo });
          escolhido = sub;
        }
        usados.add(escolhido.id);
        const [alvoMin, alvoMax] = faixaPara(original, escolhido, min, max);
        await banco.fichaExercicios.add({ ...novoRegistro(), fichaId: ficha.id, exercicioId: escolhido.id, ordem: ordem++, series, alvoMin, alvoMax, rirAlvo: 2, descansoSeg });
      }
    }
    resultado.criou = true;
    return resultado;
  });
}

/** Exercícios da ficha que não servem para o perfil de hoje, que pode ter mudado depois de criada a ficha. */
export async function conflitosDaFicha(fichaId: Id): Promise<{ item: FichaExercicio; exercicio: Exercicio; problema: 'equipamento' | 'limitação' }[]> {
  const [itens, perfil] = await Promise.all([itensDaFicha(fichaId), banco.perfil.get(PERFIL_ID)]);
  const exercicios = await banco.exercicios.bulkGet(itens.map((i) => i.exercicioId));
  return itens.flatMap((item, n) => {
    const exercicio = exercicios[n], problema = exercicio && !exercicio.excluidoEm ? impedimento(exercicio, perfil) : null;
    return exercicio && problema ? [{ item, exercicio, problema }] : [];
  });
}
/** Troca na própria ficha o que não serve para o perfil. O que não tem substituto fica como está e é devolvido. */
export function ajustarFicha(fichaId: Id): Promise<{ trocas: Omit<Troca, 'dia'>[]; semSubstituto: string[] }> {
  return banco.transaction('rw', banco.fichaExercicios, banco.exercicios, banco.perfil, async () => {
    const perfil = await banco.perfil.get(PERFIL_ID), usados = new Set((await itensDaFicha(fichaId)).map((i) => i.exercicioId));
    const porId = new Map(ativos(await banco.exercicios.toArray()).map((e) => [e.id, e]));
    const trocas: Omit<Troca, 'dia'>[] = [], semSubstituto: string[] = [];
    for (const { item, exercicio, problema } of await conflitosDaFicha(fichaId)) {
      const sub = substituto(exercicio, porId, perfil, usados);
      if (!sub) { semSubstituto.push(exercicio.nome); continue; }
      usados.add(sub.id);
      const [alvoMin, alvoMax] = faixaPara(exercicio, sub, item.alvoMin, item.alvoMax);
      await alterar(banco.fichaExercicios, item.id, { exercicioId: sub.id, alvoMin, alvoMax });
      trocas.push({ de: exercicio.nome, para: sub.nome, motivo: problema });
    }
    return { trocas, semSubstituto };
  });
}
/** Primeiro o que cabe no nível da pessoa: indicado ou, na falta, do mesmo movimento. */
function substituto(original: Exercicio, porId: Map<Id, Exercicio>, perfil: Perfil | undefined, evitar: Set<Id>): Exercicio | undefined {
  const serve = (s: Exercicio | undefined): s is Exercicio => !!s && s.id !== original.id && !impedimento(s, perfil) && !evitar.has(s.id);
  const noNivel = (s: Exercicio) => NIVEIS.indexOf(s.nivel) <= NIVEIS.indexOf(perfil?.experiencia ?? 'iniciante');
  const indicados = original.substitutos.map((s) => porId.get(s)).filter(serve);
  return indicados.find(noNivel) ?? [...porId.values()].find((s) => s.padrao === original.padrao && serve(s) && noNivel(s)) ?? indicados[0];
}
/** Faixa de outra unidade (ex.: metros virando repetições) não vale para o substituto. */
const faixaPara = (de: Exercicio, para: Exercicio, min: number, max: number) => (unidade(de.tipo) === unidade(para.tipo) ? [min, max] : FAIXA_PADRAO[para.tipo]);
/** Músculos do exercício que o perfil marcou como "pede cuidado". */
export const musculosDeAtencao = (e: Exercicio, perfil: Pick<Perfil, 'musculosAtencao'> | undefined): Musculo[] =>
  e.musculosPrincipais.filter((m) => perfil?.musculosAtencao?.includes(m));

const unidade = (t: TipoRegistro) => (t === 'carga-reps' || t === 'reps' ? 'reps' : t);
export const FAIXA_PADRAO: Record<TipoRegistro, [number, number]> = { 'carga-reps': [8, 12], reps: [8, 12], tempo: [30, 45], 'carga-distancia': [20, 30] };

export function criarFicha(nome = 'Nova ficha'): Promise<Id> {
  return banco.transaction('rw', banco.fichas, async () => {
    const ficha = novaFicha(nome, await proximaOrdem());
    await banco.fichas.add(ficha);
    return ficha.id;
  });
}

export async function itensDaFicha(fichaId: Id): Promise<FichaExercicio[]> {
  return ativos(await banco.fichaExercicios.where('fichaId').equals(fichaId).toArray()).sort((a, b) => a.ordem - b.ordem);
}

export function duplicarFicha(fichaId: Id): Promise<Id | null> {
  return banco.transaction('rw', banco.fichas, banco.fichaExercicios, async () => {
    const origem = await banco.fichas.get(fichaId);
    if (!origem || origem.excluidoEm) return null;
    const copia = novaFicha(`${origem.nome} (cópia)`, await proximaOrdem());
    await banco.fichas.add(copia);
    await banco.fichaExercicios.bulkAdd((await itensDaFicha(fichaId)).map((i) => ({ ...i, ...novoRegistro(), fichaId: copia.id })));
    return copia.id;
  });
}

export function excluirFicha(fichaId: Id): Promise<void> {
  return banco.transaction('rw', banco.fichas, banco.fichaExercicios, async () => {
    for (const i of await itensDaFicha(fichaId)) await excluir(banco.fichaExercicios, i.id);
    await excluir(banco.fichas, fichaId);
  });
}

export function adicionarItem(fichaId: Id, exercicio: Pick<Exercicio, 'id' | 'tipo'>): Promise<void> {
  return banco.transaction('rw', banco.fichaExercicios, async () => {
    const itens = await itensDaFicha(fichaId);
    const [alvoMin, alvoMax] = FAIXA_PADRAO[exercicio.tipo];
    const ordem = itens.length ? itens[itens.length - 1].ordem + 1 : 0;
    await banco.fichaExercicios.add({ ...novoRegistro(), fichaId, exercicioId: exercicio.id, ordem, series: 3, alvoMin, alvoMax, rirAlvo: 2, descansoSeg: 90 });
  });
}

/** direcao: -1 sobe, 1 desce. Nas pontas não faz nada. */
export function moverItem(itemId: Id, direcao: -1 | 1): Promise<void> {
  return banco.transaction('rw', banco.fichaExercicios, async () => {
    const item = await banco.fichaExercicios.get(itemId);
    if (!item) return;
    const itens = await itensDaFicha(item.fichaId);
    const de = itens.findIndex((i) => i.id === itemId), para = de + direcao;
    if (de < 0 || para < 0 || para >= itens.length) return;
    [itens[de], itens[para]] = [itens[para], itens[de]];
    for (const [ordem, i] of itens.entries()) if (i.ordem !== ordem) await alterar(banco.fichaExercicios, i.id, { ordem });
  });
}

/** Exclui um exercício próprio e o tira das fichas. Os da biblioteca não saem. */
export function excluirExercicio(id: Id): Promise<void> {
  return banco.transaction('rw', banco.exercicios, banco.fichaExercicios, async () => {
    if (!(await banco.exercicios.get(id))?.personalizado) return;
    for (const i of ativos(await banco.fichaExercicios.where('exercicioId').equals(id).toArray())) await excluir(banco.fichaExercicios, i.id);
    await excluir(banco.exercicios, id);
  });
}

export type CampoItem = 'series' | 'alvoMin' | 'alvoMax' | 'rirAlvo' | 'descansoSeg';
const LIMITES: Record<CampoItem, [number, number]> = { series: [1, 20], alvoMin: [1, 3600], alvoMax: [1, 3600], rirAlvo: [0, 4], descansoSeg: [1, 900] };

/** Devolve só o que pode ser gravado e o erro de cada campo recusado. */
export function validarItem(texto: Record<CampoItem, string>): { valores: Partial<Record<CampoItem, number>>; erros: Partial<Record<CampoItem, string>> } {
  const valores: Partial<Record<CampoItem, number>> = {}, erros: Partial<Record<CampoItem, string>> = {};
  for (const campo of Object.keys(LIMITES) as CampoItem[]) {
    const t = texto[campo].trim(), [min, max] = LIMITES[campo], n = Number(t);
    if (!t) erros[campo] = 'Preencha.';
    else if (!/^\d+$/.test(t) || n < min || n > max) erros[campo] = `Use um número de ${min} a ${max}.`;
    else valores[campo] = n;
  }
  if (valores.alvoMin !== undefined && valores.alvoMax !== undefined && valores.alvoMin > valores.alvoMax) {
    erros.alvoMax = 'O máximo não pode ser menor que o mínimo.';
  }
  // A faixa é gravada em par, para nunca ficar invertida no banco.
  if (erros.alvoMin || erros.alvoMax) { delete valores.alvoMin; delete valores.alvoMax; }
  return { valores, erros };
}
