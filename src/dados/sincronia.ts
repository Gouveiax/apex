import type { Exercicio, Id, Perfil, Registro } from '../tipos';
import { banco, PERFIL_ID, TABELAS, tabelasPessoais, type Marca, type Tabela } from './banco';

/** Uma linha na nuvem. `dados` é o registro inteiro do aparelho. */
export interface LinhaNuvem { tabela: Tabela; id: Id; dados: Registro; versao: number }
export interface Nuvem {
  /** Linhas com versão maior que o cursor, em ordem de versão. */
  baixar(cursor: number, limite: number): Promise<LinhaNuvem[]>;
  /** A nuvem ignora o que for mais antigo do que ela já tem. */
  enviar(linhas: Omit<LinhaNuvem, 'versao'>[]): Promise<void>;
}
export class OutraConta extends Error {}

const PAGINA = 500, LOTE = 200;
const chave = (tabela: string, id: Id) => `${tabela}:${id}`;
const ms = (r: Registro) => Date.parse(r.atualizadoEm);
/** A biblioteca vem com o app e o perfil em branco não vale nada: não sobem. */
const vaiParaNuvem = (tabela: Tabela, r: Registro) =>
  tabela === 'exercicios' ? (r as Exercicio).personalizado : tabela === 'perfil' ? (r as Perfil).nome !== undefined : true;

/**
 * Liga este aparelho à conta. Ao entrar, tudo é conferido de novo e o perfil da nuvem vence o daqui,
 * que pode ter acabado de nascer. Dados de outra conta nunca se misturam.
 */
export async function vincular(conta: Id, nuvem: Nuvem): Promise<void> {
  const atual = await banco.vinculo.get('nuvem');
  if (atual && atual.conta !== conta) throw new OutraConta();
  if (atual) return;
  const perfil = await acharPerfil(nuvem);
  await banco.transaction('rw', banco.vinculo, banco.marcas, banco.perfil, async () => {
    await banco.marcas.clear();
    if (perfil) { await banco.perfil.put(perfil); await banco.marcas.put({ id: chave('perfil', PERFIL_ID), em: perfil.atualizadoEm }); }
    await banco.vinculo.put({ id: 'nuvem', conta, cursor: 0 });
  });
}
async function acharPerfil(nuvem: Nuvem): Promise<Perfil | null> {
  for (let cursor = 0; ;) {
    const pagina = await nuvem.baixar(cursor, PAGINA), p = pagina.find((l) => l.tabela === 'perfil');
    if (p) return p.dados as Perfil;
    if (pagina.length < PAGINA) return null;
    cursor = pagina.at(-1)!.versao;
  }
}

/** Baixa e depois envia. Vale a alteração mais recente de cada registro. */
export async function sincronizar(conta: Id, nuvem: Nuvem): Promise<{ baixados: number; enviados: number }> {
  let baixados = 0, enviados = 0;
  const conferir = async () => { const v = await banco.vinculo.get('nuvem'); if (!v || v.conta !== conta) throw new OutraConta(); return v; };
  for (let cheia = true; cheia;) {
    const { cursor } = await conferir(), pagina = await nuvem.baixar(cursor, PAGINA);
    cheia = pagina.length === PAGINA;
    if (!pagina.length) break;
    await banco.transaction('rw', [...tabelasPessoais(), banco.marcas, banco.vinculo], async () => {
      await conferir();
      for (const l of pagina) {
        // Tabela de uma versão mais nova do app: fica para quando este aparelho atualizar.
        if (!TABELAS.includes(l.tabela)) continue;
        const tabela = banco.table<Registro, Id>(l.tabela), daqui = await tabela.get(l.id);
        if (!daqui || ms(l.dados) > ms(daqui)) { await tabela.put(l.dados); baixados++; }
        if (!daqui || ms(l.dados) >= ms(daqui)) await banco.marcas.put({ id: chave(l.tabela, l.id), em: l.dados.atualizadoEm });
      }
      await banco.vinculo.update('nuvem', { cursor: pagina.at(-1)!.versao });
    });
  }
  const marcas = new Map((await banco.marcas.toArray()).map((m) => [m.id, m.em]));
  const pendentes: Omit<LinhaNuvem, 'versao'>[] = [];
  for (const nome of TABELAS) for (const r of await banco.table<Registro, Id>(nome).toArray())
    if (vaiParaNuvem(nome, r) && marcas.get(chave(nome, r.id)) !== r.atualizadoEm) pendentes.push({ tabela: nome, id: r.id, dados: r });
  for (let i = 0; i < pendentes.length; i += LOTE) {
    const lote = pendentes.slice(i, i + LOTE);
    await conferir();
    await nuvem.enviar(lote);
    // Marca o que foi enviado, não o que está no banco agora: mudança feita durante o envio sobe na próxima.
    await banco.transaction('rw', banco.marcas, banco.vinculo, async () => {
      await conferir();
      await banco.marcas.bulkPut(lote.map<Marca>((l) => ({ id: chave(l.tabela, l.id), em: l.dados.atualizadoEm })));
    });
    enviados += lote.length;
  }
  return { baixados, enviados };
}
/** Solta o aparelho da conta. Com `apagar`, tira também os dados pessoais daqui. */
export async function desvincular(apagar: boolean): Promise<void> {
  await banco.transaction('rw', [...tabelasPessoais(), banco.marcas, banco.vinculo], async () => {
    if (!apagar) return;
    for (const t of tabelasPessoais()) await t.clear();
    await banco.marcas.clear(); await banco.vinculo.clear();
  });
}
