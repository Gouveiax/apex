import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { ativos, banco, novoRegistro, PERFIL_ID } from '../src/dados/banco';
import { criarFicha, criarFichasIniciais, duplicarFicha, excluirFicha, itensDaFicha, moverItem, validarItem } from '../src/dados/fichas';
import type { Equipamento, Exercicio, RegiaoLimitacao } from '../src/tipos';

const IDS = ['agachamento-goblet', 'supino-reto', 'remada-baixa', 'farmers-walk', 'prancha', 'terra-romeno', 'desenvolvimento-halteres', 'puxada-frente', 'avanco', 'pallof-press', 'leg-press', 'flexao', 'remada-unilateral', 'caminhada-carga-um-lado', 'dead-bug'];
const ex = (id: string, m: Partial<Exercicio> = {}): Exercicio => ({
  ...novoRegistro(id), nome: id, nomeEn: '', padrao: 'tronco', musculosPrincipais: ['abdomen'], musculosSecundarios: [],
  equipamentos: ['nenhum'], nivel: 'iniciante', tipo: 'carga-reps', porLado: false, posicaoInicial: '', posicaoFinal: '',
  passos: [], respiracao: '', amplitude: '', ajuste: '', erros: [], cuidados: '', exige: [], substitutos: [], incrementoKg: 0,
  personalizado: false, ...m,
});
async function preparar(equipamentos: Equipamento[] = ['maquina'], limitacoes: RegiaoLimitacao[] = [], extras: Exercicio[] = []) {
  await banco.perfil.add({ ...novoRegistro(PERFIL_ID), nascimento: null, alturaCm: null, experiencia: 'iniciante', diasPorSemana: 3, minutosPorTreino: 60, equipamentos, limitacoes, observacoes: '', tema: 'escuro', semanaLeve: false });
  const mapa = new Map(IDS.map((id) => [id, ex(id)]));
  for (const e of extras) mapa.set(e.id, e);
  await banco.exercicios.bulkAdd([...mapa.values()]);
}
const fichas = async () => ativos(await banco.fichas.orderBy('ordem').toArray());

beforeEach(async () => { await Promise.all(banco.tables.map((t) => t.clear())); });

describe('fichas iniciais', () => {
  it('cria 3 dias com 5 exercícios, uma vez só mesmo com toque duplo', async () => {
    await preparar();
    const [a, b] = await Promise.all([criarFichasIniciais(), criarFichasIniciais()]);
    expect([a.criou, b.criou].sort()).toEqual([false, true]);
    const f = await fichas();
    expect(f.map((x) => x.nome)).toEqual(['Treino A', 'Treino B', 'Treino C']);
    for (const x of f) expect(await itensDaFicha(x.id)).toHaveLength(5);
    expect((await itensDaFicha(f[0].id))[0]).toMatchObject({ series: 3, alvoMin: 8, alvoMax: 12, rirAlvo: 2, descansoSeg: 120 });
  });
  it('troca por equipamento e limitação e avisa o que ficou de fora', async () => {
    await preparar([], ['joelho'], [
      ex('supino-reto', { equipamentos: ['barra'], substitutos: ['flexao', 'flexao-inclinada'] }),
      ex('flexao-inclinada', { tipo: 'reps' }),
      ex('leg-press', { exige: ['joelho'], padrao: 'panturrilha' }),
    ]);
    const r = await criarFichasIniciais();
    // flexao não está no Dia A, então é o primeiro substituto válido
    expect(r.trocas).toMatchObject([{ dia: 'Treino A', de: 'supino-reto', para: 'flexao' }]);
    expect(r.semSubstituto).toMatchObject([{ dia: 'Treino C', nome: 'leg-press' }]);
    expect(await itensDaFicha((await fichas())[2].id)).toHaveLength(4);
  });
  it('não cria fichas vazias sem biblioteca', async () => {
    expect((await criarFichasIniciais()).criou).toBe(false);
    expect(await fichas()).toHaveLength(0);
  });
});

describe('edição', () => {
  it('duplica, move e exclui sem afetar a original', async () => {
    await preparar();
    await criarFichasIniciais();
    const [a] = await fichas();
    const copia = (await duplicarFicha(a.id))!;
    const antes = await itensDaFicha(copia);
    await moverItem(antes[1].id, -1);
    await moverItem(antes[4].id, 1);
    expect((await itensDaFicha(copia)).map((i) => i.exercicioId).slice(0, 2)).toEqual(['supino-reto', 'agachamento-goblet']);
    expect((await itensDaFicha(a.id))[0].exercicioId).toBe('agachamento-goblet');
    await excluirFicha(copia);
    expect(await itensDaFicha(copia)).toHaveLength(0);
    expect(await fichas()).toHaveLength(3);
  });
  it('cria do zero no fim da lista', async () => {
    const um = await criarFicha(), dois = await criarFicha('B');
    expect((await fichas()).map((f) => f.id)).toEqual([um, dois]);
  });
  it('recusa vazio, zero e faixa invertida', () => {
    const base = { series: '3', alvoMin: '8', alvoMax: '12', rirAlvo: '0', descansoSeg: '90' };
    expect(validarItem(base).erros).toEqual({});
    expect(validarItem({ ...base, series: '0' }).valores.series).toBeUndefined();
    expect(validarItem({ ...base, descansoSeg: '' }).erros.descansoSeg).toBeDefined();
    const r = validarItem({ ...base, alvoMin: '13' });
    expect(r.erros.alvoMax).toBeDefined();
    expect(r.valores).not.toHaveProperty('alvoMin');
    expect(r.valores).not.toHaveProperty('alvoMax');
  });
});
