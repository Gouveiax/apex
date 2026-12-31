import 'fake-indexeddb/auto';
import { expect, it } from 'vitest';
import { novoRegistro } from '../src/dados/banco';
import { motivoSemanaLeve, semanaLeveAtiva } from '../src/dados/semanaLeve';
import type { ItemTreino, Perfil, Treino } from '../src/tipos';

const agora = '2026-12-30T15:00:00Z'; // quarta-feira
const ha = (d: number) => new Date(Date.parse(agora) - d * 86400000).toISOString();
const perfil = { ...novoRegistro('perfil'), semanaLeve: false } as Perfil;
const treino = (d: number, p: Partial<Treino> = {}) => ({ ...novoRegistro(), inicio: ha(d), fim: ha(d), semanaLeve: false, itens: [], ...p }) as unknown as Treino;
const cinco = [7, 14, 21, 28, 35].map((d) => treino(d));

it('sugere com 5 semanas seguidas, não com 4 nem com buraco', () => {
  expect(motivoSemanaLeve(cinco, perfil, agora)).toContain('5 semanas');
  expect(motivoSemanaLeve(cinco.slice(0, 4), perfil, agora)).toBeNull();
  expect(motivoSemanaLeve([treino(42), ...cinco.filter((_, n) => n !== 2)], perfil, agora)).toBeNull();
});
it('recomeça a contar depois de uma semana leve e respeita a recusa', () => {
  expect(motivoSemanaLeve([...cinco.slice(1), treino(7, { semanaLeve: true })], perfil, agora)).toBeNull();
  expect(motivoSemanaLeve(cinco, { ...perfil, semanaLeveRecusadaEm: ha(3) }, agora)).toBeNull();
  expect(motivoSemanaLeve(cinco, { ...perfil, semanaLeveRecusadaEm: ha(8) }, agora)).not.toBeNull();
});
it('sugere com 3 exercícios em queda na semana', () => {
  const itens = ['a', 'b', 'c'].map((exercicioId) => ({ exercicioId, sugestao: { acao: 'reduzir' } }) as unknown as ItemTreino);
  expect(motivoSemanaLeve([treino(1, { itens })], perfil, agora)).toContain('3 exercícios');
  expect(motivoSemanaLeve([treino(1, { itens: itens.slice(1) })], perfil, agora)).toBeNull();
});
it('termina sozinha em 7 dias', () => {
  expect(semanaLeveAtiva({ semanaLeve: true, semanaLeveDesde: ha(6) }, agora)).toBe(true);
  expect(semanaLeveAtiva({ semanaLeve: true, semanaLeveDesde: ha(7) }, agora)).toBe(false);
});
