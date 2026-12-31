import type { EntradaProgressao, Sugestao } from '../tipos';
/** PROVISÓRIO: substituído pelo módulo de regras. */
export function sugerir(e: EntradaProgressao): Sugestao {
  return { acao: 'manter', cargaKg: null, series: e.alvo.series, alvoMin: e.alvo.min, alvoMax: e.alvo.max, valor: e.alvo.min, motivo: '', sugerirAlternativa: false };
}
