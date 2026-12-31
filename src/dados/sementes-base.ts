import type { NovoExercicio } from '../tipos';

const DOR = ' Pare se sentir dor e procure um profissional se ela persistir.';

/** Completa os campos comuns: marca como não personalizado e anexa a orientação sobre dor. */
export function exercicio(dados: Omit<NovoExercicio, 'personalizado'>): NovoExercicio {
  return { ...dados, cuidados: dados.cuidados + DOR, personalizado: false };
}
