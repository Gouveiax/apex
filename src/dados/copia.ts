import { banco } from './banco';
/** Cópia completa em JSON, enquanto não existe nuvem. */
export async function gerarCopia(): Promise<string> {
  const tabelas: Record<string, unknown[]> = {};
  for (const t of banco.tables) tabelas[t.name] = await t.toArray();
  return JSON.stringify({ app: 'homem-funcional', versao: 1, geradoEm: new Date().toISOString(), tabelas });
}
export async function baixarCopia(): Promise<void> {
  const url = URL.createObjectURL(new Blob([await gerarCopia()], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url; a.download = `homem-funcional-${new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })}.json`;
  a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000);
}
