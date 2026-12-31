import 'fake-indexeddb/auto';
import { beforeEach, expect, it } from 'vitest';
import { alterar, ativos, banco, excluir, PERFIL_ID, TABELAS } from '../src/dados/banco';
import { gerarCopia, lerCopia, restaurarCopia } from '../src/dados/copia';
import { criarFicha, criarFichasIniciais } from '../src/dados/fichas';
import { iniciarDados } from '../src/dados/iniciar';
import { desvincular, OutraConta, sincronizar, vincular, type LinhaNuvem, type Nuvem } from '../src/dados/sincronia';

/** Mesmo comportamento do gatilho no Postgres: ignora o mais antigo e numera o que entra. */
class Falsa implements Nuvem {
  linhas = new Map<string, LinhaNuvem>(); versao = 0; envios = 0; cair = false; aoEnviar: (() => Promise<unknown>) | null = null;
  async baixar(cursor: number, limite: number) { return structuredClone([...this.linhas.values()].filter((l) => l.versao > cursor).sort((a, b) => a.versao - b.versao).slice(0, limite)); }
  async enviar(ls: Omit<LinhaNuvem, 'versao'>[]) {
    if (this.cair) throw new Error('sem internet');
    this.envios += ls.length; await this.aoEnviar?.();
    for (const l of structuredClone(ls)) { const k = `${l.tabela}:${l.id}`, a = this.linhas.get(k); if (!a || Date.parse(l.dados.atualizadoEm) > Date.parse(a.dados.atualizadoEm)) this.linhas.set(k, { ...l, versao: ++this.versao }); }
  }
}
const espera = () => new Promise((r) => setTimeout(r, 3));
const foto = async () => Object.fromEntries(await Promise.all(TABELAS.map(async (t) => [t, await banco.table(t).orderBy('id').toArray()])));
const outroAparelho = async () => { await banco.delete(); await banco.open(); await iniciarDados(); };
const carregar = async (f: Record<string, unknown[]>, extras: { marcas: unknown[]; vinculo: unknown[] }) => { await banco.delete(); await banco.open(); for (const [t, l] of Object.entries({ ...f, ...extras })) await banco.table(t).bulkAdd(l); };
const extras = async () => ({ marcas: await banco.marcas.toArray(), vinculo: await banco.vinculo.toArray() });
let n: Falsa;
beforeEach(async () => { n = new Falsa(); await outroAparelho(); });
const ligar = async (c = 'eu') => { await vincular(c, n); return sincronizar(c, n); };

it('o que foi feito em um aparelho aparece igual no outro, sem subir a biblioteca', async () => {
  await alterar(banco.perfil, PERFIL_ID, { nome: 'Gui', musculosAtencao: ['quadriceps'] }); await criarFichasIniciais(); await ligar();
  expect([...n.linhas.values()].some((l) => l.tabela === 'exercicios')).toBe(false);
  const fichas = await banco.fichas.orderBy('id').toArray(), itens = await banco.fichaExercicios.orderBy('id').toArray();
  await outroAparelho(); await ligar();
  expect(await banco.fichas.orderBy('id').toArray()).toEqual(fichas); expect(await banco.fichaExercicios.orderBy('id').toArray()).toEqual(itens);
  expect(await banco.perfil.get(PERFIL_ID)).toMatchObject({ nome: 'Gui', musculosAtencao: ['quadriceps'] });
});
it('ao entrar em aparelho novo, o perfil recém-preenchido não apaga o da nuvem', async () => {
  await alterar(banco.perfil, PERFIL_ID, { nome: 'Gui', musculosAtencao: ['quadriceps'] }); await ligar();
  await espera(); await outroAparelho(); await alterar(banco.perfil, PERFIL_ID, { nome: 'Outro', musculosAtencao: [] }); await ligar();
  expect(await banco.perfil.get(PERFIL_ID)).toMatchObject({ nome: 'Gui', musculosAtencao: ['quadriceps'] });
  expect(n.linhas.get('perfil:perfil')!.dados).toMatchObject({ nome: 'Gui' });
});
it('sem mudança não envia nada, e exclusão chega ao outro aparelho', async () => {
  const id = await criarFicha('A'); await ligar(); const f1 = await foto(), e1 = await extras();
  expect(await sincronizar('eu', n)).toEqual({ baixados: 0, enviados: 0 });
  await outroAparelho(); await ligar(); await espera(); await excluir(banco.fichas, id); await sincronizar('eu', n);
  await carregar(f1, e1); await sincronizar('eu', n);
  expect(ativos(await banco.fichas.toArray())).toEqual([]);
});
it('os dois mudaram: vale o mais recente, nos dois sentidos', async () => {
  const id = await criarFicha('A'); await ligar();
  await alterar(banco.fichas, id, { nome: 'antigo' }); const f1 = await foto(), e1 = await extras();
  await espera(); await outroAparelho(); await ligar(); await alterar(banco.fichas, id, { nome: 'novo' }); await sincronizar('eu', n);
  await carregar(f1, e1); await sincronizar('eu', n);
  expect((await banco.fichas.get(id))!.nome).toBe('novo'); expect(n.linhas.get(`fichas:${id}`)!.dados).toMatchObject({ nome: 'novo' });
  await espera(); await alterar(banco.fichas, id, { nome: 'mais novo' }); await sincronizar('eu', n);
  expect(n.linhas.get(`fichas:${id}`)!.dados).toMatchObject({ nome: 'mais novo' });
});
it('queda no envio não perde nada: sobe na próxima', async () => {
  await criarFicha('A'); await vincular('eu', n); n.cair = true;
  await expect(sincronizar('eu', n)).rejects.toThrow('sem internet');
  n.cair = false; expect((await sincronizar('eu', n)).enviados).toBe(1);
});
it('mudança feita durante o envio também sobe', async () => {
  const id = await criarFicha('A'); await vincular('eu', n);
  n.aoEnviar = async () => { n.aoEnviar = null; await espera(); await alterar(banco.fichas, id, { nome: 'B' }); };
  await sincronizar('eu', n); await sincronizar('eu', n);
  expect(n.linhas.get(`fichas:${id}`)!.dados).toMatchObject({ nome: 'B' });
});
it('mais de uma página e mais de um lote', async () => {
  for (let i = 0; i < 1203; i++) await banco.fichas.add({ id: `f${i}`, nome: `${i}`, ordem: i, arquivada: false, criadoEm: '2026-01-01T00:00:00.000Z', atualizadoEm: '2026-01-01T00:00:00.000Z', excluidoEm: null });
  await ligar(); expect(n.linhas.size).toBe(1203);
  await outroAparelho(); expect((await ligar()).baixados).toBe(1203); expect(await banco.fichas.count()).toBe(1203);
});
it('dados de uma conta nunca vão para outra', async () => {
  await criarFicha('A'); await ligar('eu'); await desvincular(false);
  await expect(vincular('estranho', n)).rejects.toBeInstanceOf(OutraConta); await expect(sincronizar('estranho', n)).rejects.toBeInstanceOf(OutraConta);
  await desvincular(true); expect(await banco.fichas.count()).toBe(0); await vincular('estranho', new Falsa());
});
it('restaurar cópia com conta ligada vence a nuvem', async () => {
  const id = await criarFicha('na cópia'); await ligar(); const copia = lerCopia(await gerarCopia());
  await espera(); await alterar(banco.fichas, id, { nome: 'mudou' }); const extra = await criarFicha('depois'); await sincronizar('eu', n);
  await espera(); await restaurarCopia(copia.tabelas); await sincronizar('eu', n); await outroAparelho(); await ligar();
  expect((await banco.fichas.get(id))!.nome).toBe('na cópia'); expect((await banco.fichas.get(extra))!.excluidoEm).not.toBeNull();
});
it('a cópia não leva dados de controle da conta', async () => { await ligar(); expect(Object.keys(JSON.parse(await gerarCopia()).tabelas).sort()).toEqual([...TABELAS].sort()); });
