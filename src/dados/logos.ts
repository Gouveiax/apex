import { diaLocal } from '../formato';
import type { Id, VersiculoPessoal } from '../tipos';
import { banco, novoRegistro } from './banco';
import { TRADUCAO, VERSICULOS } from './versiculos';

const PERGUNTAS = [
  'Qual série você faria diferente hoje se a fizesse de todo o coração?',
  'O que você pode fazer bem-feito hoje, mesmo que ninguém veja?',
  'Onde a pressa está atrapalhando a sua técnica?',
  'Quem se beneficia quando você está forte e disposto?',
  'O que você vem adiando e pode começar nos próximos dez minutos?',
  'Por qual parte do seu corpo você pode agradecer hoje?',
  'Descansar bem hoje também seria disciplina?',
];
export interface Versiculo { id: Id; referencia: string; texto: string; traducao: string; guardado: boolean; editado: boolean }

const montar = (n: number, p: VersiculoPessoal | undefined): Versiculo => {
  const [id, referencia, texto] = VERSICULOS[n];
  return { id, referencia, texto: p?.texto ?? texto, traducao: p?.texto ? p.traducao || 'Texto seu' : TRADUCAO, guardado: p?.guardado ?? false, editado: !!p?.texto };
};
/** Um por dia, no fuso de São Paulo; recomeça quando a lista acaba. */
const numeroDoDia = (agora: string) => Math.round(Date.parse(diaLocal(agora)) / 86_400_000);
export async function versiculoDoDia(agora = new Date().toISOString()): Promise<Versiculo & { pergunta: string }> {
  const dia = numeroDoDia(agora), n = dia % VERSICULOS.length;
  return { ...montar(n, await banco.versiculos.get(VERSICULOS[n][0])), pergunta: PERGUNTAS[dia % PERGUNTAS.length] };
}
export async function guardados(): Promise<Versiculo[]> {
  const pessoais = (await banco.versiculos.toArray()).filter((p) => p.guardado && !p.excluidoEm);
  return pessoais.flatMap((p) => { const n = VERSICULOS.findIndex(([id]) => id === p.id); return n < 0 ? [] : [montar(n, p)]; });
}
export function mudarVersiculo(id: Id, m: Partial<Pick<VersiculoPessoal, 'guardado' | 'texto' | 'traducao'>>): Promise<void> {
  return banco.transaction('rw', banco.versiculos, async () => {
    const atual = (await banco.versiculos.get(id)) ?? { ...novoRegistro(id), guardado: false, texto: null, traducao: null };
    await banco.versiculos.put({ ...atual, ...m, atualizadoEm: new Date().toISOString() });
  });
}
