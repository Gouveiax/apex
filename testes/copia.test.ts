import 'fake-indexeddb/auto';
import { beforeEach, expect, it } from 'vitest';
import { banco, novoRegistro } from '../src/dados/banco';
import { gerarCopia, lerCopia, restaurarCopia } from '../src/dados/copia';
import { criarFichasIniciais } from '../src/dados/fichas';
import { iniciarDados } from '../src/dados/iniciar';

const foto = async () => Object.fromEntries(await Promise.all(banco.tables.map(async (t) => [t.name, await t.toArray()])));
beforeEach(async () => { await banco.delete(); await banco.open(); await iniciarDados(); await criarFichasIniciais(); });

it('restaurar devolve exatamente os mesmos dados', async () => {
  const antes = await foto(), texto = await gerarCopia();
  await banco.fichas.clear();
  await banco.fichas.add({ ...novoRegistro(), nome: 'Outra', ordem: 0, arquivada: false });
  await restaurarCopia(lerCopia(texto).tabelas);
  expect(await foto()).toEqual(antes);
});
it('recusa arquivo errado', () => {
  for (const t of ['', '{}', 'null', '{"app":"outro"}', '{"app":"homem-funcional","versao":1,"geradoEm":"2026-01-01","tabelas":{}}']) expect(() => lerCopia(t)).toThrow('não é uma cópia válida');
});
it('falha no meio não altera nada', async () => {
  const antes = await foto(), c = lerCopia(await gerarCopia());
  c.tabelas.series = [{ id: 'x' }, { id: 'x' }];
  await expect(restaurarCopia(c.tabelas)).rejects.toThrow();
  expect(await foto()).toEqual(antes);
});
