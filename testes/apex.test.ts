import 'fake-indexeddb/auto';
import { beforeEach, expect, it } from 'vitest';
import { alterar, banco, PERFIL_ID } from '../src/dados/banco';
import { gerarCopia, lerCopia, restaurarCopia } from '../src/dados/copia';
import { ajustarFicha, conflitosDaFicha, criarFichasIniciais, itensDaFicha, musculosDeAtencao } from '../src/dados/fichas';
import { iniciarDados } from '../src/dados/iniciar';
import { guardados, guardarVersiculo, versiculoDoDia } from '../src/dados/logos';
import { GRAVURAS, VERSICULOS } from '../src/dados/versiculos';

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
it('guarda e solta, sempre com o texto da tradução fixa', async () => {
  const v = await versiculoDoDia();
  await guardarVersiculo(v.id, true);
  await banco.versiculos.update(v.id, { texto: 'Meu texto', traducao: 'NVI' });
  expect(await guardados()).toMatchObject([{ id: v.id, texto: v.texto, traducao: 'Bíblia Livre', guardado: true }]);
  await guardarVersiculo(v.id, false);
  expect(await guardados()).toEqual([]);
});
it('devocionais completos, sem repetição, sem sobra de nota da tradução e com gravura', () => {
  const arquivos = Object.keys(import.meta.glob('../public/gravuras/*')).map((a) => a.split('/').pop()!);
  expect(VERSICULOS).toHaveLength(70);
  for (const campo of ['id', 'titulo', 'silencio', 'reflexao', 'oracao'] as const) expect(new Set(VERSICULOS.map((d) => d[campo])).size, campo).toBe(70);
  for (const d of VERSICULOS) {
    expect(d.referencia).toMatch(/\d+:\d+(-\d+)?$/);
    for (const t of [d.texto, d.contexto, d.sentido, d.reflexao, d.silencio, d.oracao]) expect(t, d.id).toMatch(/^[A-ZÀ-Ú“].*[.!?”]$/);
    expect(d.texto).not.toMatch(/\\|  |\b(TR|RP|Lit|lit)\b/);
    // O devocional é descanso com Deus: não fala de treino.
    expect([d.titulo, d.contexto, d.sentido, d.reflexao, d.silencio, d.oracao].join(' '), d.id).not.toMatch(/\b(treino|treinar|série|séries|carga|academia|exercício|músculo)\b/i);
    expect(d.oracao).toMatch(/Amém\.$/);
    expect(GRAVURAS[d.gravura], d.gravura).toBeTruthy(); expect(arquivos).toContain(`${d.gravura}.webp`);
  }
  expect(arquivos.sort()).toEqual([...new Set(VERSICULOS.map((d) => d.gravura)), 'inicio'].map((g) => `${g}.webp`).sort());
});
it('cópia antiga, sem Logos, ainda restaura', async () => {
  const c = JSON.parse(await gerarCopia()); delete c.tabelas.versiculos;
  await restaurarCopia(lerCopia(JSON.stringify(c)).tabelas);
  expect(await banco.exercicios.count()).toBeGreaterThan(40);
});
