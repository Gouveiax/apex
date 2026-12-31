import type { Exercicio } from '../../tipos';
export const semAcento = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
/** Todas as palavras digitadas precisam aparecer no nome (português ou inglês). */
export function buscar(lista: Exercicio[], texto: string): Exercicio[] {
  const termos = semAcento(texto).split(/\s+/).filter(Boolean);
  return lista.filter((e) => { const alvo = semAcento(`${e.nome} ${e.nomeEn}`); return termos.every((t) => alvo.includes(t)); })
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}
