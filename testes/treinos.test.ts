import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { banco, novoRegistro, PERFIL_ID, ativos } from '../src/dados/banco';
import * as T from '../src/dados/treinos';
import type { DadosSerie } from '../src/dados/treinos';
import type { Exercicio, Treino } from '../src/tipos';

const ex = (id: string, m: Partial<Exercicio> = {}): Exercicio => ({
  ...novoRegistro(id), nome: id, nomeEn: id, padrao: 'empurrar', musculosPrincipais: [], musculosSecundarios: [], equipamentos: ['barra'],
  nivel: 'iniciante', tipo: 'carga-reps', porLado: false, posicaoInicial: '', posicaoFinal: '', passos: [], respiracao: '', amplitude: '', ajuste: '',
  erros: [], cuidados: '', exige: [], substitutos: [], incrementoKg: 2.5, personalizado: false, ...m,
});
const dados = (m: Partial<DadosSerie> = {}): DadosSerie => ({ aquecimento: false, cargaKg: 40, reps: 10, segundos: null, metros: null, rir: null, ...m });
const ler = async (id: string) => (await banco.treinos.get(id))!;
const diasAtras = (n: number) => new Date(Date.now() - n * 86400_000).toISOString();
async function ficha(id: string, ordem: number, exercicios: string[]) {
  await banco.fichas.add({ ...novoRegistro(id), nome: id, ordem, arquivada: false });
  await banco.fichaExercicios.bulkAdd(exercicios.map((exercicioId, n) => ({ ...novoRegistro(), fichaId: id, exercicioId, ordem: n, series: 3, alvoMin: 8, alvoMax: 12, rirAlvo: 2, descansoSeg: 90 })));
}
/** Treino antigo já gravado, com uma série por carga. */
async function passado(inicio: string, cargas: number[], m: Partial<Treino> = {}, serie: Partial<DadosSerie> = {}) {
  const id = crypto.randomUUID(), itemId = crypto.randomUUID();
  await banco.treinos.add({ ...novoRegistro(id), fichaId: 'A', nome: 'A', inicio, fim: inicio, prontidao: null, semanaLeve: false, observacoes: '', descansoInicio: null, descansoSeg: null,
    itens: [{ id: itemId, exercicioId: 'supino', ordem: 0, series: 3, alvoMin: 8, alvoMax: 12, rirAlvo: 2, descansoSeg: 90, situacao: 'concluido', tecnica: 'boa', dor: false }], ...m });
  await banco.series.bulkAdd(cargas.map((cargaKg, ordem) => ({ ...novoRegistro(), treinoId: id, itemId, exercicioId: 'supino', ordem, feitaEm: inicio, ...dados({ cargaKg, ...serie }) })));
  return id;
}
beforeEach(async () => {
  await Promise.all(banco.tables.map((t) => t.clear()));
  await banco.perfil.add({ ...novoRegistro(PERFIL_ID), nascimento: null, alturaCm: null, experiencia: 'iniciante', diasPorSemana: 3, minutosPorTreino: 60, equipamentos: ['barra', 'halteres'], limitacoes: ['ombro'], observacoes: '', tema: 'escuro', semanaLeve: false });
  await banco.exercicios.bulkAdd([ex('supino', { substitutos: ['zeta'] }), ex('remada', { padrao: 'puxar' }), ex('alfa'), ex('zeta', { equipamentos: ['halteres'] }),
    ex('na-polia', { equipamentos: ['polia'] }), ex('forca-ombro', { exige: ['ombro'] }), ex('apagado', { excluidoEm: 'x' }), ex('flexao', { tipo: 'tempo', equipamentos: ['nenhum'] })]);
  await ficha('A', 0, ['supino', 'remada']);
});

describe('iniciar', () => {
  it('toque duplo cria um treino só', async () => {
    const [a, b] = await Promise.all([T.iniciarTreino('A', null), T.iniciarTreino('A', null)]);
    expect(a).toBe(b);
    expect(await banco.treinos.count()).toBe(1);
    expect((await ler(a)).itens.map((i) => i.exercicioId)).toEqual(['supino', 'remada']);
  });
  it('recusa ficha sem exercícios', async () => {
    await ficha('vazia', 5, []);
    await expect(T.iniciarTreino('vazia', null)).rejects.toThrow('não tem exercícios');
  });
  it('semana leve do perfil reduz as séries, e dá para acrescentar', async () => {
    await banco.perfil.update(PERFIL_ID, { semanaLeve: true });
    const id = await T.iniciarTreino('A', null);
    expect(await ler(id)).toMatchObject({ semanaLeve: true, itens: [{ series: 2 }, { series: 2 }] });
    await T.adicionarSerie(id, (await ler(id)).itens[0].id);
    expect((await ler(id)).itens[0].series).toBe(3);
  });
  it('faixa ampliada fica no item e não acumula nos treinos seguintes', async () => {
    // 20 kg + 2,5 passa de 10%: amplia de 8-12 para 10-14.
    await passado(diasAtras(6), [20, 20, 20], {}, { reps: 12, rir: 2 });
    const a = await T.iniciarTreino('A', null), item = (await ler(a)).itens[0];
    expect(item).toMatchObject({ alvoMin: 10, alvoMax: 14, original: { min: 8, max: 12 } });
    await T.concluirSerie(a, item.id, dados({ cargaKg: 20, reps: 11 }));
    await T.finalizarTreino(a);
    await banco.treinos.update(a, { inicio: diasAtras(2) });
    const b = await ler(await T.iniciarTreino('A', null));
    expect(b.itens[0]).toMatchObject({ alvoMin: 10, alvoMax: 14, sugestao: { cargaKg: 20 } });
    await T.trocarExercicio(b.id, b.itens[0].id, 'zeta');
    expect((await ler(b.id)).itens[0]).toMatchObject({ exercicioId: 'zeta', alvoMin: 8, alvoMax: 12, sugestao: { acao: 'primeira-vez' } });
  });
});

describe('séries', () => {
  it('conclui, inicia o descanso e desfaz a última', async () => {
    const id = await T.iniciarTreino('A', null), item = (await ler(id)).itens[0].id;
    await T.concluirSerie(id, item, dados());
    await T.concluirSerie(id, item, dados({ cargaKg: 42.5, rir: 2 }));
    expect(await ler(id)).toMatchObject({ descansoSeg: 90, descansoInicio: expect.any(String) });
    expect((await T.desfazerUltimaSerie(id))?.cargaKg).toBe(42.5);
    expect((await T.seriesDoTreino(id)).map((s) => [s.cargaKg, s.rir])).toEqual([[40, null]]);
    expect((await ler(id)).descansoInicio).toBeNull();
  });
  it('desfazer reabre o exercício encerrado', async () => {
    const id = await T.iniciarTreino('A', null), item = (await ler(id)).itens[0].id;
    await T.concluirSerie(id, item, dados());
    await T.registrarFimDoExercicio(id, item, { tecnica: 'boa', dor: false });
    await T.desfazerUltimaSerie(id);
    expect((await ler(id)).itens[0]).toMatchObject({ situacao: 'pendente', tecnica: null, dor: null });
  });
  it('exige carga, aceita zero e não passa do número de séries', async () => {
    const id = await T.iniciarTreino('A', null), item = (await ler(id)).itens[0].id;
    await expect(T.concluirSerie(id, item, dados({ cargaKg: null }))).rejects.toThrow('Informe a carga');
    expect(await T.seriesDoTreino(id)).toHaveLength(0);
    expect((await ler(id)).descansoInicio).toBeNull();
    await T.concluirSerie(id, item, dados({ aquecimento: true, rir: 3 }));
    expect((await T.seriesDoTreino(id))[0].rir).toBeNull();
    for (let n = 0; n < 3; n++) await T.concluirSerie(id, item, dados({ cargaKg: 0 }));
    await expect(T.concluirSerie(id, item, dados())).rejects.toThrow('já foram feitas');
    await T.adicionarSerie(id, item);
    await T.concluirSerie(id, item, dados());
  });
  it('edita, pula e reordena', async () => {
    const id = await T.iniciarTreino('A', null), [a, b] = (await ler(id)).itens;
    const s = await T.concluirSerie(id, a.id, dados());
    await T.editarSerie(id, s, { reps: 7 });
    expect((await banco.series.get(s))?.reps).toBe(7);
    await T.reordenar(id, b.id, -1);
    expect(T.ordenados((await ler(id)).itens).map((i) => i.id)).toEqual([b.id, a.id]);
    await T.pular(id, a.id); await T.pular(id, b.id);
    const itens = (await ler(id)).itens;
    expect(itens.find((i) => i.id === a.id)?.situacao).toBe('concluido');
    expect(itens.find((i) => i.id === b.id)?.situacao).toBe('pulado');
  });
  it('+15 s depois do fim conta a partir de agora', async () => {
    const id = await T.iniciarTreino('A', null);
    await banco.treinos.update(id, { descansoInicio: new Date(Date.now() - 100_000).toISOString(), descansoSeg: 60 });
    await T.somarDescanso(id, 15);
    expect((await ler(id)).descansoSeg).toBeGreaterThanOrEqual(115);
  });
});

describe('troca', () => {
  it('filtra por padrão, equipamento e limitação, com substitutos primeiro', async () => {
    const t = await ler(await T.iniciarTreino('A', null));
    expect((await T.opcoesDeTroca(t, t.itens[0].id)).map((e) => e.id)).toEqual(['zeta', 'alfa', 'flexao']);
  });
  it('sem séries feitas, troca no mesmo item e ajusta o alvo ao tipo', async () => {
    const id = await T.iniciarTreino('A', null), item = (await ler(id)).itens[0].id;
    expect(await T.trocarExercicio(id, item, 'flexao')).toBe(item);
    expect((await ler(id)).itens[0]).toMatchObject({ exercicioId: 'flexao', alvoMin: 30, alvoMax: 45, situacao: 'pendente', series: 3 });
    await T.concluirSerie(id, item, dados({ segundos: 30, rir: 2 }));
    expect((await T.seriesDoTreino(id))[0]).toMatchObject({ cargaKg: null, reps: null, segundos: 30, rir: null });
    await expect(T.trocarExercicio(id, item, 'na-polia')).rejects.toThrow('não pode entrar');
  });
  it('com séries feitas, elas ficam no original e o resto vira item novo', async () => {
    const id = await T.iniciarTreino('A', null), item = (await ler(id)).itens[0].id;
    await T.concluirSerie(id, item, dados());
    const novo = await T.trocarExercicio(id, item, 'zeta');
    const itens = T.ordenados((await ler(id)).itens);
    expect(itens.map((i) => [i.exercicioId, i.series, i.ordem])).toEqual([['supino', 1, 0], ['zeta', 2, 1], ['remada', 3, 2]]);
    expect(itens[1].id).toBe(novo);
    expect((await T.seriesDoTreino(id))[0]).toMatchObject({ exercicioId: 'supino', itemId: item });
  });
});

describe('histórico', () => {
  it('ignora aquecimento, treino aberto, excluídos e posteriores', async () => {
    await passado('2026-01-05T12:00:00.000Z', [40, 40]);
    await passado('2026-01-07T12:00:00.000Z', [20], {}, { aquecimento: true });
    await passado('2026-01-08T12:00:00.000Z', [50], { fim: null });
    await passado('2026-01-09T12:00:00.000Z', [60], { excluidoEm: 'x' });
    await passado('2026-01-12T12:00:00.000Z', [45], { prontidao: { sono: 1, disposicao: 2, descanso: 2 } });
    const s = await passado('2026-01-14T12:00:00.000Z', [70]);
    for (const x of await banco.series.where('treinoId').equals(s).toArray()) await banco.series.update(x.id, { excluidoEm: 'x' });
    const h = await T.historicoDoExercicio('supino');
    expect(h.map((x) => x.series.map((y) => y.cargaKg))).toEqual([[45], [40, 40]]);
    expect(h.map((x) => x.prontidaoBaixa)).toEqual([true, false]);
    expect(await T.historicoDoExercicio('supino', { id: 'outro', inicio: '2026-01-10T00:00:00.000Z' })).toHaveLength(1);
  });
  it('evolução é só carga maior que tudo que veio antes', async () => {
    await passado('2026-01-05T12:00:00.000Z', [40]);
    expect(await T.ultimaEvolucao()).toBeNull();
    await passado('2026-01-07T12:00:00.000Z', [45]);
    await passado('2026-01-09T12:00:00.000Z', [42.5]);
    expect(await T.ultimaEvolucao()).toMatchObject({ nome: 'supino', de: 40, para: 45 });
  });
});

it('semana vai de segunda a domingo no fuso de São Paulo', async () => {
  await passado('2026-01-05T02:59:00.000Z', [40]); // domingo 23:59
  await passado('2026-01-05T03:00:00.000Z', [40]); // segunda 00:00
  await passado('2026-01-12T02:59:00.000Z', [40]); // domingo 23:59
  await passado('2026-01-12T03:00:00.000Z', [40]); // segunda seguinte
  expect(await T.treinosDaSemana('2026-01-07T12:00:00.000Z')).toHaveLength(2);
  expect(await T.treinosDaSemana('2026-01-12T02:00:00.000Z')).toHaveLength(2);
  expect(await T.treinosDaSemana('2026-01-12T03:30:00.000Z')).toHaveLength(1);
});

it('alterna as fichas pelo último treino concluído', async () => {
  await ficha('B', 1, ['remada']); await ficha('vazia', 2, []); await ficha('C', 3, ['alfa']);
  expect((await T.proximaFicha())?.id).toBe('A');
  await passado('2026-01-05T12:00:00.000Z', [40]);
  expect((await T.proximaFicha())?.id).toBe('B');
  await passado('2026-01-06T12:00:00.000Z', [40], { fichaId: 'B', fim: null });
  expect((await T.proximaFicha())?.id).toBe('B');
  await passado('2026-01-07T12:00:00.000Z', [40], { fichaId: 'B' });
  await banco.fichas.update('B', { arquivada: true });
  expect((await T.proximaFicha())?.id).toBe('C');
  await passado('2026-01-08T12:00:00.000Z', [40], { fichaId: 'C' });
  expect((await T.proximaFicha())?.id).toBe('A');
});

describe('finalizar e descartar', () => {
  it('finaliza uma vez, encerra pendentes e trava alterações', async () => {
    const id = await T.iniciarTreino('A', null), [a, b] = (await ler(id)).itens;
    await expect(T.finalizarTreino(id)).rejects.toThrow('Nenhuma série');
    await T.concluirSerie(id, a.id, dados());
    await T.concluirSerie(id, a.id, dados({ aquecimento: true }));
    await T.finalizarTreino(id);
    const t = await ler(id);
    expect(t.itens.map((i) => i.situacao)).toEqual(['concluido', 'pulado']);
    expect(T.resumir(t, await T.seriesDoTreino(id), new Map())).toMatchObject({ series: 1, volumeKg: 400 });
    await T.finalizarTreino(id);
    expect((await ler(id)).fim).toBe(t.fim);
    await expect(T.concluirSerie(id, b.id, dados())).rejects.toThrow('finalizado');
    expect(await T.treinoAberto()).toBeNull();
  });
  it('treino esquecido termina na última série', async () => {
    const id = await T.iniciarTreino('A', null);
    const s = await T.concluirSerie(id, (await ler(id)).itens[0].id, dados());
    const antes = diasAtras(1);
    await banco.series.update(s, { feitaEm: antes });
    await T.finalizarTreino(id);
    expect((await ler(id)).fim).toBe(antes);
  });
  it('descartar some com treino e séries, e libera um novo', async () => {
    const id = await T.iniciarTreino('A', null);
    await T.concluirSerie(id, (await ler(id)).itens[0].id, dados());
    await T.descartarTreino(id);
    expect(ativos(await banco.series.toArray())).toHaveLength(0);
    expect((await ler(id)).excluidoEm).not.toBeNull();
    expect(await T.iniciarTreino('A', null)).not.toBe(id);
  });
});
