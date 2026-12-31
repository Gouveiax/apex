import { diaLocal } from '../formato';
import type { Id, VersiculoPessoal } from '../tipos';
import { banco, novoRegistro } from './banco';
import { TRADUCAO, VERSICULOS, type Devocional } from './versiculos';

/** O texto é sempre o da tradução do app; troca de tradução feita em versão antiga é ignorada. */
export interface Versiculo extends Devocional { traducao: string; guardado: boolean }

const montar = (d: Devocional, p: VersiculoPessoal | undefined): Versiculo => ({ ...d, traducao: TRADUCAO, guardado: p?.guardado ?? false });
/** Um por dia, no fuso de São Paulo; recomeça quando a lista acaba. */
const numeroDoDia = (agora: string) => Math.round(Date.parse(diaLocal(agora)) / 86_400_000);
export async function versiculoDoDia(agora = new Date().toISOString()): Promise<Versiculo> {
  const d = VERSICULOS[numeroDoDia(agora) % VERSICULOS.length];
  return montar(d, await banco.versiculos.get(d.id));
}
export async function guardados(): Promise<Versiculo[]> {
  const pessoais = (await banco.versiculos.toArray()).filter((p) => p.guardado && !p.excluidoEm);
  return pessoais.flatMap((p) => { const d = VERSICULOS.find(({ id }) => id === p.id); return d ? [montar(d, p)] : []; });
}
export function guardarVersiculo(id: Id, guardado: boolean): Promise<void> {
  return banco.transaction('rw', banco.versiculos, async () => {
    const atual = (await banco.versiculos.get(id)) ?? { ...novoRegistro(id), guardado: false, texto: null, traducao: null };
    await banco.versiculos.put({ ...atual, guardado, atualizadoEm: new Date().toISOString() });
  });
}
