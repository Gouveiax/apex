import { describe, expect, it } from 'vitest';
import { novoRegistro } from '../src/dados/banco';
import { comInstrucoes, demonstracaoDe } from '../src/dados/demonstracoes';
import { EXERCICIOS_INICIAIS } from '../src/dados/sementes';
import type { Exercicio } from '../src/tipos';

const arquivos = Object.keys(import.meta.glob('../public/exercicios/*')).map((a) => a.split('/').pop()!);
const proprio = (nome: string): Exercicio => ({ ...novoRegistro(), nome, nomeEn: '', padrao: 'empurrar', musculosPrincipais: ['peito'], musculosSecundarios: [], equipamentos: ['nenhum'], nivel: 'iniciante', tipo: 'carga-reps', porLado: false,
  posicaoInicial: '', posicaoFinal: '', passos: [], respiracao: '', amplitude: '', ajuste: '', erros: [], cuidados: '', exige: [], substitutos: [], incrementoKg: 2.5, personalizado: true });

describe('demonstrações', () => {
  it('todo exercício da biblioteca tem seus desenhos, e não sobra arquivo', () => {
    const usados = Object.entries(EXERCICIOS_INICIAIS).flatMap(([id, e]) => demonstracaoDe({ id, ...e })!.quadros.map((q) => q.split('/').pop()!));
    expect(arquivos.sort()).toEqual([...usados].sort());
  });
  it.each([['Bicicleta', 'bicicleta'], ['Caminhada inclinada', 'caminhada-inclinada'], ['Caminhada na esteira', 'caminhada-esteira'], ['Supino reto na máquina', 'supino-maquina'], ['Supino inclinado na máquina', 'supino-inclinado-maquina'], ['Mobilidade de ombros', 'mobilidade-ombros']])(
    '"%s" criado na lista ganha desenho e texto', (nome, id) => {
      const e = proprio(nome), v = comInstrucoes(e);
      expect(demonstracaoDe(e)!.quadros[0]).toContain(`/${id}-1.svg`);
      expect(v).toMatchObject({ id: e.id, nome, personalizado: true });
      expect(v.passos).toEqual(EXERCICIOS_INICIAIS[id].passos);
      expect(e.passos).toEqual([]);
    });
  it('não chuta: nome parecido ou desconhecido fica sem desenho', () => {
    for (const n of ['Supino declinado', 'Mobilidade', 'Remada cavalinho', 'Bicicleta no ar']) expect(demonstracaoDe(proprio(n)), n).toBeNull();
  });
  it('texto escrito pela pessoa prevalece', () => {
    const e = { ...proprio('Bicicleta'), passos: ['Do meu jeito.'] };
    expect(comInstrucoes(e)).toBe(e);
  });
});
