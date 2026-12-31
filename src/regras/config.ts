/** Todos os números das regras. São pontos de partida (PROJETO.md, seções 6 e 7). */
export const CONFIG = {
  /** Soma das três notas: até `baixaAte` é baixa; a partir de `altaDesde` é alta. */
  prontidao: { baixaAte: 6, altaDesde: 12 },
  /** Do maior período para o menor; `dias` é inclusivo. */
  pausa: [{ dias: 28, reducao: 0.2 }, { dias: 14, reducao: 0.1 }],
  semanaLeve: { fracaoSeries: 0.5, semanasSeguidas: 5, exerciciosEmQueda: 3 },
  prontidaoBaixa: { seriesAMenos: 1 },
  seriesMinimas: 1,
  primeiraVez: { rirOrientado: 3 },
  reduzir: { fracao: 0.05, seriesAbaixo: 2, sessoes: 2 },
  subir: { aumentoMaximo: 0.1, ampliarFaixa: 2 },
  /** Quanto o valor pré-preenchido avança, por tipo de registro. */
  passoValor: { 'carga-reps': 1, reps: 1, tempo: 5, 'carga-distancia': 5 },
  repMax: { repsMin: 1, repsMax: 10, divisor: 30 },
};
