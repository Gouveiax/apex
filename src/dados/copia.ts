import { banco } from './banco';

const APP = 'homem-funcional';
/** Cópia completa em JSON, enquanto não existe nuvem. */
export async function gerarCopia(): Promise<string> {
  return banco.transaction('r', banco.tables, async () => {
    const tabelas: Record<string, unknown[]> = {};
    for (const t of banco.tables) tabelas[t.name] = await t.toArray();
    return JSON.stringify({ app: APP, versao: 1, geradoEm: new Date().toISOString(), tabelas });
  });
}
/** Devolve false se o usuário cancelar. No iPhone usa a folha de compartilhar, pois o app instalado não baixa arquivos bem. */
export async function baixarCopia(): Promise<boolean> {
  const nome = `apex-${new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })}.json`;
  const arquivo = new File([await gerarCopia()], nome, { type: 'application/json' });
  if (navigator.canShare?.({ files: [arquivo] })) {
    try { await navigator.share({ files: [arquivo] }); return true; } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return false;
    }
  }
  const url = URL.createObjectURL(arquivo);
  const a = document.createElement('a');
  a.href = url; a.download = nome; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return true;
}

type Linha = { id: string };
/** Confere o arquivo inteiro antes de mexer em qualquer dado. */
export function lerCopia(texto: string): { tabelas: Record<string, Linha[]>; treinos: number; geradoEm: string } {
  const erro = new Error('Este arquivo não é uma cópia válida do APEX.');
  let c: { app?: unknown; versao?: unknown; geradoEm?: unknown; tabelas?: Record<string, unknown> };
  try { c = JSON.parse(texto); } catch { throw erro; }
  if (!c || c.app !== APP || c.versao !== 1 || typeof c.geradoEm !== 'string' || Number.isNaN(Date.parse(c.geradoEm)) || !c.tabelas) throw erro;
  // Cópias anteriores ao Logos não têm esta tabela.
  if (c.tabelas.versiculos === undefined) c.tabelas.versiculos = [];
  for (const t of banco.tables) {
    const linhas = c.tabelas[t.name];
    if (!Array.isArray(linhas) || linhas.some((l) => !l || typeof l.id !== 'string')) throw erro;
  }
  const tabelas = c.tabelas as Record<string, Linha[]>;
  if (!tabelas.perfil.length) throw erro;
  const treinos = (tabelas.treinos as unknown as { fim: unknown; excluidoEm: unknown }[]).filter((t) => t.fim && !t.excluidoEm).length;
  return { tabelas, treinos, geradoEm: c.geradoEm };
}
/** Troca tudo pelo conteúdo da cópia. Se algo falhar, nada muda. */
export async function restaurarCopia(tabelas: Record<string, Linha[]>): Promise<void> {
  await banco.transaction('rw', banco.tables, async () => {
    for (const t of banco.tables) { await t.clear(); await t.bulkAdd(tabelas[t.name]); }
  });
}
