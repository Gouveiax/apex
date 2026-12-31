import { diaLocal } from '../formato';
import { CONFIG } from '../regras/config';
import { deveSugerirSemanaLeve } from '../regras/estimativas';
import type { Perfil, Treino } from '../tipos';
import { alterar, banco, PERFIL_ID } from './banco';

const DIA = 86_400_000;
const recente = (iso: string | null | undefined, agora: string) => !!iso && Date.parse(agora) - Date.parse(iso) < 7 * DIA;
/** Dura 7 dias a partir do início e termina sozinha. */
export const semanaLeveAtiva = (p: Pick<Perfil, 'semanaLeve' | 'semanaLeveDesde'> | undefined, agora = new Date().toISOString()) =>
  !!p?.semanaLeve && (!p.semanaLeveDesde || recente(p.semanaLeveDesde, agora));
export const ligarSemanaLeve = (ligar: boolean) =>
  alterar(banco.perfil, PERFIL_ID, { semanaLeve: ligar, semanaLeveDesde: ligar ? new Date().toISOString() : null });
/** A sugestão só volta depois de 7 dias. */
export const recusarSemanaLeve = () => alterar(banco.perfil, PERFIL_ID, { semanaLeveRecusadaEm: new Date().toISOString() });

/** Número da semana, de segunda a domingo, no fuso de São Paulo. */
const semanaDe = (iso: string) => Math.floor((Date.parse(diaLocal(iso)) / DIA + 3) / 7);

/** Motivo para sugerir uma semana leve, ou null. Conta só o que veio depois da última semana leve. */
export function motivoSemanaLeve(finalizados: Treino[], perfil: Perfil | undefined, agora = new Date().toISOString()): string | null {
  if (!perfil || semanaLeveAtiva(perfil, agora) || recente(perfil.semanaLeveRecusadaEm, agora)) return null;
  const ultimaLeve = Math.max(-1, ...finalizados.filter((t) => t.semanaLeve).map((t) => semanaDe(t.inicio)));
  const contam = finalizados.filter((t) => semanaDe(t.inicio) > ultimaLeve);
  const semanas = new Set(contam.map((t) => semanaDe(t.inicio))), atual = semanaDe(agora);
  let semanasSeguidas = 0;
  for (let s = semanas.has(atual) ? atual : atual - 1; semanas.has(s); s--) semanasSeguidas++;
  const emQueda = new Set(contam.filter((t) => semanaDe(t.inicio) === atual)
    .flatMap((t) => t.itens.filter((i) => i.sugestao?.acao === 'reduzir').map((i) => i.exercicioId))).size;
  if (!deveSugerirSemanaLeve({ semanasSeguidas, exerciciosEmQueda: emQueda })) return null;
  return emQueda >= CONFIG.semanaLeve.exerciciosEmQueda
    ? `${emQueda} exercícios caíram de rendimento nesta semana.` : `Você treinou ${semanasSeguidas} semanas seguidas.`;
}
