import { banco, novoRegistro, PERFIL_ID } from './banco';
import { EXERCICIOS_INICIAIS } from './sementes';
import type { Equipamento } from '../tipos';

const ACADEMIA: Equipamento[] = ['nenhum', 'barra', 'halteres', 'kettlebell', 'polia', 'maquina', 'banco', 'barra-fixa', 'paralelas', 'elastico'];
/** Cria perfil e biblioteca na primeira abertura. Nunca sobrescreve o que o usuário editou. */
export async function iniciarDados(): Promise<void> {
  await banco.transaction('rw', banco.perfil, banco.exercicios, async () => {
    if (!(await banco.perfil.get(PERFIL_ID))) {
      await banco.perfil.add({
        ...novoRegistro(PERFIL_ID), nascimento: null, alturaCm: null, experiencia: 'iniciante',
        diasPorSemana: 3, minutosPorTreino: 60, equipamentos: ACADEMIA, limitacoes: [], observacoes: '',
        tema: 'escuro', semanaLeve: false,
      });
    }
    const existentes = new Set(await banco.exercicios.toCollection().primaryKeys());
    await banco.exercicios.bulkAdd(Object.entries(EXERCICIOS_INICIAIS)
      .filter(([id]) => !existentes.has(id)).map(([id, e]) => ({ ...novoRegistro(id), ...e })));
  });
}
