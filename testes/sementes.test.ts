import { describe, expect, it } from 'vitest';
import { EXERCICIOS_INICIAIS } from '../src/dados/sementes';

const OBRIGATORIOS = ['agachamento-goblet', 'supino-reto', 'remada-baixa', 'farmers-walk', 'prancha', 'terra-romeno', 'desenvolvimento-halteres', 'puxada-frente', 'avanco', 'pallof-press', 'leg-press', 'flexao', 'remada-unilateral', 'caminhada-carga-um-lado', 'dead-bug'];
const lista = Object.entries(EXERCICIOS_INICIAIS);

describe('exercícios iniciais', () => {
  it('tem os 41 da seção 8, os 11 de academia e os IDs obrigatórios', () => {
    expect(lista).toHaveLength(52);
    for (const id of OBRIGATORIOS) expect(EXERCICIOS_INICIAIS).toHaveProperty(id);
  });

  it.each(lista)('%s é consistente', (id, e) => {
    const textos = [e.nome, e.nomeEn, e.posicaoInicial, e.posicaoFinal, e.respiracao, e.amplitude, e.ajuste, e.cuidados, ...e.passos, ...e.erros];
    for (const t of textos) expect(t.trim()).not.toBe('');
    expect(e.passos.length).toBeGreaterThanOrEqual(4);
    expect(e.passos.length).toBeLessThanOrEqual(6);
    expect(e.erros.length).toBeGreaterThanOrEqual(3);
    expect(e.erros.length).toBeLessThanOrEqual(4);
    expect(e.substitutos.length).toBeGreaterThanOrEqual(2);
    expect(e.substitutos.length).toBeLessThanOrEqual(4);
    expect(new Set(e.substitutos).size).toBe(e.substitutos.length);
    expect(e.substitutos).not.toContain(id);
    for (const s of e.substitutos) expect(EXERCICIOS_INICIAIS).toHaveProperty(s);
    const usaCarga = e.tipo === 'carga-reps' || e.tipo === 'carga-distancia';
    expect(e.incrementoKg === 0).toBe(!usaCarga);
    expect(e.equipamentos.length).toBeGreaterThan(0);
    if (e.equipamentos.includes('nenhum')) expect(e.equipamentos).toEqual(['nenhum']);
    expect(e.personalizado).toBe(false);
  });
});
