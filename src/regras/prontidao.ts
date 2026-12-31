import type { Prontidao } from '../tipos';
import { CONFIG } from './config';

/** Registro pessoal, não é medida médica. Prontidão pulada conta como normal. */
export function nivelProntidao(p: Prontidao | null): 'baixa' | 'normal' | 'alta' {
  if (!p) return 'normal';
  const soma = p.sono + p.disposicao + p.descanso;
  if (soma <= CONFIG.prontidao.baixaAte) return 'baixa';
  return soma >= CONFIG.prontidao.altaDesde ? 'alta' : 'normal';
}
