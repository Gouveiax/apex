import Dexie, { type Table } from 'dexie';
import type { Exercicio, Ficha, FichaExercicio, Id, Perfil, Registro, Serie, Treino, VersiculoPessoal } from '../tipos';

/** Só deste aparelho: o que já está igual na nuvem e de qual conta são os dados. Não entram na cópia nem sobem. */
export interface Marca { id: string; em: string }
export interface Vinculo { id: 'nuvem'; conta: Id; cursor: number }

class Banco extends Dexie {
  perfil!: Table<Perfil, Id>;
  exercicios!: Table<Exercicio, Id>;
  fichas!: Table<Ficha, Id>;
  fichaExercicios!: Table<FichaExercicio, Id>;
  treinos!: Table<Treino, Id>;
  series!: Table<Serie, Id>;
  versiculos!: Table<VersiculoPessoal, Id>;
  marcas!: Table<Marca, string>;
  vinculo!: Table<Vinculo, string>;
  constructor() {
    // Nome antigo mantido de propósito: trocar perderia os dados já gravados.
    super('homem-funcional');
    this.version(1).stores({
      perfil: 'id', exercicios: 'id, nome, padrao', fichas: 'id, ordem',
      fichaExercicios: 'id, fichaId, exercicioId', treinos: 'id, inicio, fim',
      series: 'id, treinoId, exercicioId, itemId, feitaEm',
    });
    this.version(2).stores({ versiculos: 'id' });
    this.version(3).stores({ marcas: 'id', vinculo: 'id' });
  }
}
export const banco = new Banco();
/** Tabelas com dados da pessoa: entram na cópia e na nuvem. */
export const TABELAS = ['perfil', 'exercicios', 'fichas', 'fichaExercicios', 'treinos', 'series', 'versiculos'] as const;
export type Tabela = (typeof TABELAS)[number];
export const tabelasPessoais = () => TABELAS.map((n) => banco.table<Registro, Id>(n));
export const PERFIL_ID = 'perfil';

export function novoRegistro(id: Id = crypto.randomUUID()): Registro {
  const agora = new Date().toISOString();
  return { id, criadoEm: agora, atualizadoEm: agora, excluidoEm: null };
}
/** Atualiza e carimba a data. Use sempre no lugar de table.update. */
export async function alterar<T extends Registro>(tabela: Table<T, Id>, id: Id, mudancas: Partial<T>): Promise<void> {
  await tabela.update(id, { ...mudancas, atualizadoEm: new Date().toISOString() } as never);
}
/** Exclusão lógica. Toda leitura deve ignorar registros com excluidoEm. */
export const excluir = <T extends Registro>(tabela: Table<T, Id>, id: Id) =>
  alterar(tabela, id, { excluidoEm: new Date().toISOString() } as Partial<T>);
export const ativos = <T extends Registro>(lista: T[]): T[] => lista.filter((r) => !r.excluidoEm);
