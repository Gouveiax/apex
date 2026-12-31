import { equipamentosDoNome, padraoDoMusculo, tipoDaUnidade, unidadeDoTipo, type LinhaLida } from '../regras/lista';
import type { Exercicio, Ficha, FichaExercicio, Id, Musculo } from '../tipos';
import { ativos, banco, novoRegistro } from './banco';
import { FAIXA_PADRAO } from './fichas';

/** `exercicioId` nulo cria um exercício próprio com o nome escrito. */
export interface ItemPronto { linha: LinhaLida; exercicioId: Id | null; musculo: Musculo | null }
export interface FichaPronta { nome: string; itens: ItemPronto[] }

/** Grava tudo ou nada. Devolve os ids das fichas criadas. */
export function salvarLista(fichas: FichaPronta[]): Promise<Id[]> {
  return banco.transaction('rw', banco.fichas, banco.fichaExercicios, banco.exercicios, async () => {
    let ordemFicha = ativos(await banco.fichas.toArray()).reduce((m, f) => Math.max(m, f.ordem + 1), 0);
    const novos = new Map<string, Exercicio>(), ids: Id[] = [];
    for (const f of fichas) {
      const ficha: Ficha = { ...novoRegistro(), nome: f.nome.trim() || 'Novo treino', ordem: ordemFicha++, arquivada: false };
      await banco.fichas.add(ficha); ids.push(ficha.id);
      for (const [ordem, { linha, exercicioId, musculo }] of f.itens.entries()) {
        let exercicio = exercicioId ? await banco.exercicios.get(exercicioId) : novos.get(linha.nome.toLowerCase());
        if (!exercicio) {
          if (!musculo) throw new Error(`Falta o músculo de ${linha.nome}.`);
          exercicio = criarProprio(linha, musculo);
          novos.set(linha.nome.toLowerCase(), exercicio);
          await banco.exercicios.add(exercicio);
        }
        const [alvoMin, alvoMax] = faixa(linha, exercicio);
        const item: FichaExercicio = { ...novoRegistro(), fichaId: ficha.id, exercicioId: exercicio.id, ordem, series: linha.series, alvoMin, alvoMax, rirAlvo: 2, descansoSeg: linha.descansoSeg ?? 90 };
        await banco.fichaExercicios.add(item);
      }
    }
    return ids;
  });
}
/** Unidade escrita diferente da do exercício (ex.: prancha 3x10): usa a faixa padrão dele. */
export const unidadeCombina = (l: LinhaLida, e: Exercicio) => unidadeDoTipo(e.tipo) === l.unidade;
export const faixa = (l: LinhaLida, e: Exercicio): [number, number] => (unidadeCombina(l, e) ? [l.min, l.max] : FAIXA_PADRAO[e.tipo]);

function criarProprio(l: LinhaLida, musculo: Musculo): Exercicio {
  const tipo = tipoDaUnidade(l.unidade);
  return {
    ...novoRegistro(), nome: l.nome, nomeEn: '', padrao: padraoDoMusculo(musculo), musculosPrincipais: [musculo], musculosSecundarios: [],
    equipamentos: equipamentosDoNome(l.nome), nivel: 'iniciante', tipo, porLado: false, posicaoInicial: '', posicaoFinal: '', passos: [], respiracao: '',
    amplitude: '', ajuste: '', erros: [], cuidados: '', exige: [], substitutos: [], incrementoKg: tipo === 'tempo' ? 0 : 2.5, personalizado: true,
  };
}
