import type { NovoExercicio } from '../tipos';
import { ACADEMIA } from './sementes-academia';
import { GERAL } from './sementes-geral';
import { PERNAS } from './sementes-pernas';
import { SUPERIORES } from './sementes-superiores';

/** id fixo -> exercício (seção 8 do PROJETO.md). */
export const EXERCICIOS_INICIAIS: Record<string, NovoExercicio> = { ...PERNAS, ...SUPERIORES, ...GERAL, ...ACADEMIA };
