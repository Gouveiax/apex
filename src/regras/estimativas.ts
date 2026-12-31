import { CONFIG } from './config';

/** Repetição máxima estimada (Epley). Mostrar sempre como estimativa. */
export function repMaxEstimada(cargaKg: number, reps: number): number | null {
  const { repsMin, repsMax, divisor } = CONFIG.repMax;
  if (!Number.isFinite(cargaKg) || cargaKg < 0 || !Number.isInteger(reps) || reps < repsMin || reps > repsMax) return null;
  return reps === 1 ? cargaKg : cargaKg * (1 + reps / divisor);
}

/** Só sugere; quem decide é o usuário. */
export function deveSugerirSemanaLeve(e: { semanasSeguidas: number; exerciciosEmQueda: number }): boolean {
  return e.semanasSeguidas >= CONFIG.semanaLeve.semanasSeguidas || e.exerciciosEmQueda >= CONFIG.semanaLeve.exerciciosEmQueda;
}
