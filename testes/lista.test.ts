import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { ativos, banco, novoRegistro } from '../src/dados/banco';
import { salvarLista } from '../src/dados/importar';
import { iniciarDados } from '../src/dados/iniciar';
import { itensDaFicha } from '../src/dados/fichas';
import { EXERCICIOS_INICIAIS } from '../src/dados/sementes';
import { encontrar, lerLista, palpite } from '../src/regras/lista';
import type { Exercicio } from '../src/tipos';

const uma = (t: string) => { const r = lerLista(t); expect(r.ignoradas).toEqual([]); return r.fichas[0].linhas[0]; };
const biblioteca: Exercicio[] = Object.entries(EXERCICIOS_INICIAIS).map(([id, e]) => ({ ...novoRegistro(id), ...e }));

describe('leitura das linhas', () => {
  it.each([
    ['Supino reto 3x10', 'Supino reto', 3, 10, 10, 'reps'], ['supino reto - 3 x 8-12', 'Supino reto', 3, 8, 12, 'reps'], ['1. Supino reto: 4X6 a 8 reps', 'Supino reto', 4, 6, 8, 'reps'],
    ['• Supino reto 3 séries de 10 a 12 repetições', 'Supino reto', 3, 10, 12, 'reps'], ['4x12 Supino reto', 'Supino reto', 4, 12, 12, 'reps'], ['Supino reto (3x12/10/8)', 'Supino reto', 3, 8, 12, 'reps'],
    ['Prancha 3x30s', 'Prancha', 3, 30, 30, 's'], ['Prancha 3x1min', 'Prancha', 3, 60, 60, 's'], ['Prancha 3 x 30 a 45 seg', 'Prancha', 3, 30, 45, 's'],
    ["Farmer's walk 3x20m", "Farmer's walk", 3, 20, 20, 'm'], ['Corrida 5x100 metros', 'Corrida', 5, 100, 100, 'm'], ['Leg press 45 4x10', 'Leg press 45', 4, 10, 10, 'reps'],
    ['Caminhada inclinada 1x20-30min', 'Caminhada inclinada', 1, 1200, 1800, 's'],
    ['**Supino reto** 3×10', 'Supino reto', 3, 10, 10, 'reps'], ['Flexão 3x até a falha', 'Flexão', 3, 8, 15, 'reps'],
  ])('%s', (texto, nome, series, min, max, unidade) => { expect(uma(texto)).toMatchObject({ nome, series, min, max, unidade }); });
  it.each([['Supino 3x10 descanso 90s', 90], ['Supino 3x10, descanso: 2min', 120], ['Supino 3x10 intervalo 1min30', 90], ["Supino 3x10 desc. 1'30", 90], ['Supino 3x10', null]])('descanso em "%s"', (t, s) => {
    expect(uma(t)).toMatchObject({ nome: 'Supino', series: 3, min: 10, max: 10, descansoSeg: s });
  });
  it('carga sai do nome e avisa', () => { const l = uma('Supino reto 3x10 40kg'); expect(l.nome).toBe('Supino reto'); expect(l.avisos.join()).toContain('carga'); });
  it('separa fichas por título e mostra o que não entendeu', () => {
    const r = lerLista('TREINO A - Peito\nSupino 3x10\n\nSegunda-feira:\nRemada 3x8\nbeber água\n\nTreino vazio\n');
    expect(r.fichas.map((f) => [f.nome, f.linhas.length])).toEqual([['TREINO A - Peito', 1], ['Segunda-feira', 1]]);
    expect(r.ignoradas).toEqual(['beber água']);
  });
  it('texto vazio ou sem treino não cria nada', () => { expect(lerLista('').fichas).toEqual([]); expect(lerLista('oi\n123\n3x10').fichas).toEqual([]); });
});
describe('reconhecimento do exercício', () => {
  it.each([['Supino', 'supino-reto'], ['supino reto com barra', 'supino-reto'], ['Stiff', 'terra-romeno'], ['stiff com barra', 'terra-romeno'], ['Triceps corda', 'triceps-corda'], ['Tríceps pulley', 'triceps-polia'], ['Supino máquina', 'supino-maquina'], ['Supino reto na máquina', 'supino-maquina'], ['Cadeira extensora', 'cadeira-extensora'], ['Rosca martelo', 'rosca-martelo'], ['Bicicleta', 'bicicleta'], ['Caminhada inclinada', 'caminhada-inclinada'], ['Tríceps na polia', 'triceps-polia'], ['Puxada frontal', 'puxada-frente'], ['Lat pulldown', 'puxada-frente'], ['Agachamento', 'agachamento-livre'],
    ['Agachamento goblet', 'agachamento-goblet'], ['farmers walk', 'farmers-walk'], ["Farmer's walk", 'farmers-walk'], ['Leg press', 'leg-press'], ['Elevação lateral', 'elevacao-lateral'], ['Flexões', 'flexao'], ['Panturrilha em pé', 'panturrilha-pe'], ['Remada serrote', 'remada-unilateral']])('%s', (n, id) => {
    expect(encontrar(n, biblioteca)).toMatchObject({ exercicio: { id }, certeza: true });
  });
  it.each(['Supino declinado', 'Supino reto com halteres', 'Crucifixo inverso', 'Panturrilha sentado', 'Rosca Scott', 'Xyz'])('não força: %s', (n) => { expect(encontrar(n, biblioteca).exercicio).toBeNull(); });
  it('ambíguo pede confirmação', () => { for (const n of ['Remada', 'Crucifixo']) expect(encontrar(n, biblioteca)).toMatchObject({ certeza: false }); });
  it.each([['Cadeira extensora', 'quadriceps'], ['Crucifixo', 'peito'], ['Crucifixo inverso', 'ombros'], ['Rosca martelo', 'biceps'], ['Panturrilha sentado', 'panturrilhas'], ['Bicicleta', 'quadriceps'], ['Caminhada inclinada', 'gluteos'], ['Xyz', null]])('palpite de músculo: %s', (n, m) => { expect(palpite(n).musculo).toBe(m); });
});
describe('gravação', () => {
  beforeEach(async () => { await banco.delete(); await banco.open(); await iniciarDados(); });
  const linha = (t: string) => lerLista(t).fichas[0].linhas[0];
  it('cria fichas em ordem e um só exercício novo por nome', async () => {
    const total = await banco.exercicios.count();
    const novo = { linha: linha('Cadeira extensora 3x12 descanso 60s'), exercicioId: null, musculo: 'quadriceps' as const };
    const ids = await salvarLista([{ nome: 'A', itens: [{ linha: linha('Supino 4x6-8'), exercicioId: 'supino-reto', musculo: null }, novo] }, { nome: 'B', itens: [novo] }]);
    const [a, b] = await Promise.all(ids.map(itensDaFicha));
    expect(a).toMatchObject([{ exercicioId: 'supino-reto', series: 4, alvoMin: 6, alvoMax: 8, descansoSeg: 90 }, { series: 3, descansoSeg: 60 }]);
    expect(b[0].exercicioId).toBe(a[1].exercicioId);
    expect(await banco.exercicios.count()).toBe(total + 1);
    expect(await banco.exercicios.get(b[0].exercicioId)).toMatchObject({ musculosPrincipais: ['quadriceps'], equipamentos: ['maquina'], personalizado: true });
  });
  it('unidade diferente usa a faixa do exercício', async () => {
    const [id] = await salvarLista([{ nome: 'A', itens: [{ linha: linha('Prancha 3x10'), exercicioId: 'prancha', musculo: null }] }]);
    expect((await itensDaFicha(id))[0]).toMatchObject({ alvoMin: 30, alvoMax: 45 });
  });
  it('falha no meio não deixa ficha pela metade', async () => {
    await expect(salvarLista([{ nome: 'A', itens: [{ linha: linha('Xyz 3x10'), exercicioId: null, musculo: null }] }])).rejects.toThrow();
    expect(ativos(await banco.fichas.toArray())).toEqual([]);
  });
});
