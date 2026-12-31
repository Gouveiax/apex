import 'fake-indexeddb/auto';
import { beforeEach, expect, it } from 'vitest';
import { alterar, banco, PERFIL_ID } from '../src/dados/banco';
import { gerarCopia, lerCopia, restaurarCopia } from '../src/dados/copia';
import { ajustarFicha, conflitosDaFicha, criarFichasIniciais, itensDaFicha, musculosDeAtencao } from '../src/dados/fichas';
import { iniciarDados } from '../src/dados/iniciar';
import { guardados, mudarVersiculo, versiculoDoDia } from '../src/dados/logos';
import { VERSICULOS } from '../src/dados/versiculos';

beforeEach(async () => { await banco.delete(); await banco.open(); await iniciarDados(); });
const fichaA = async () => (await banco.fichas.orderBy('ordem').first())!.id;

it('limitação marcada depois aparece na ficha antiga e pode ser corrigida', async () => {
  await criarFichasIniciais();
  const id = await fichaA();
  expect(await conflitosDaFicha(id)).toEqual([]);
  await alterar(banco.perfil, PERFIL_ID, { limitacoes: ['joelho'] });
  const antes = await conflitosDaFicha(id), total = (await itensDaFicha(id)).length;
  expect(antes.map((c) => c.exercicio.id)).toContain('agachamento-goblet');
  const r = await ajustarFicha(id);
  expect(r.trocas.length + r.semSubstituto.length).toBe(antes.length);
  expect((await conflitosDaFicha(id)).map((c) => c.exercicio.nome)).toEqual(r.semSubstituto);
  const itens = await itensDaFicha(id);
  expect(itens).toHaveLength(total);
  expect(new Set(itens.map((i) => i.exercicioId)).size).toBe(total);
});
it('músculo que pede cuidado avisa, mas não tira o exercício', async () => {
  await criarFichasIniciais();
  const perfil = { musculosAtencao: ['quadriceps' as const] };
  await alterar(banco.perfil, PERFIL_ID, perfil);
  expect(musculosDeAtencao((await banco.exercicios.get('agachamento-goblet'))!, perfil)).toEqual(['quadriceps']);
  expect(musculosDeAtencao((await banco.exercicios.get('supino-reto'))!, perfil)).toEqual([]);
  expect(await conflitosDaFicha(await fichaA())).toEqual([]);
});
it('versículo muda à meia-noite de São Paulo e fica igual no mesmo dia', async () => {
  const a = await versiculoDoDia('2026-12-31T03:00:00Z'), b = await versiculoDoDia('2027-01-01T02:59:00Z'), c = await versiculoDoDia('2027-01-01T03:00:00Z');
  expect(a.id).toBe(b.id); expect(c.id).not.toBe(a.id);
});
it('guarda e troca o texto sem perder o original', async () => {
  const v = await versiculoDoDia();
  await mudarVersiculo(v.id, { texto: 'Meu texto', traducao: 'NVI' }); await mudarVersiculo(v.id, { guardado: true });
  expect(await guardados()).toMatchObject([{ id: v.id, texto: 'Meu texto', traducao: 'NVI', guardado: true }]);
  await mudarVersiculo(v.id, { texto: null });
  expect((await versiculoDoDia()).texto).toBe(v.texto);
});
it('lista de versículos sem repetição nem texto quebrado', () => {
  expect(new Set(VERSICULOS.map(([id]) => id)).size).toBe(VERSICULOS.length);
  for (const [, ref, t] of VERSICULOS) { expect(ref).toMatch(/\d+:\d+$/); expect(t).toMatch(/^[A-ZÀ-Ú“].*[.!?”]$/); }
});
it('cópia antiga, sem Logos, ainda restaura', async () => {
  const c = JSON.parse(await gerarCopia()); delete c.tabelas.versiculos;
  await restaurarCopia(lerCopia(JSON.stringify(c)).tabelas);
  expect(await banco.exercicios.count()).toBeGreaterThan(40);
});
