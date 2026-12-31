import { describe, expect, it } from 'vitest';
import type { EntradaProgressao, Nota, Prontidao, SessaoExercicio, TipoRegistro } from '../src/tipos';
import { sugerir } from '../src/regras/progressao';
import { nivelProntidao } from '../src/regras/prontidao';
import { deveSugerirSemanaLeve, repMaxEstimada } from '../src/regras/estimativas';

type S = SessaoExercicio['series'][number];
const serie = (p: Partial<S> = {}): S => ({ cargaKg: 40, reps: 10, segundos: null, metros: null, rir: 2, ...p });
const vezes = (n: number, p: Partial<S> = {}) => Array.from({ length: n }, () => serie(p));
const sessao = (p: Partial<SessaoExercicio> = {}): SessaoExercicio => ({
  data: '2026-03-28T12:00:00Z', alvoMin: 8, alvoMax: 12, rirAlvo: 2, tecnica: 'boa', dor: false,
  semanaLeve: false, prontidaoBaixa: false, faixaAmpliada: false, series: vezes(3), ...p,
});
const top = (p: Partial<S> = {}, s: Partial<SessaoExercicio> = {}) => sessao({ series: vezes(3, { reps: 12, ...p }), ...s });
const ruim = (p: Partial<S> = {}, s: Partial<SessaoExercicio> = {}) => sessao({ series: vezes(3, { reps: 6, ...p }), ...s });
const rodar = (historico: SessaoExercicio[], p: Partial<EntradaProgressao> = {}, tipo: TipoRegistro = 'carga-reps', inc = 2.5) =>
  sugerir({
    exercicio: { tipo, incrementoKg: inc, nome: 'x' }, alvo: { series: 3, min: 8, max: 12, rir: 2 },
    historico, prontidao: null, semanaLeve: false, agora: '2026-03-30T12:00:00Z', ...p,
  });
const pront = (a: Nota, b: Nota, c: Nota): Prontidao => ({ sono: a, disposicao: b, descanso: c });
const baixa = pront(2, 2, 2);
const haDias = (n: number) => new Date(Date.parse('2026-03-30T12:00:00Z') - n * 86_400_000).toISOString();

describe('dor', () => {
  it('não sobe, sugere alternativa e recomenda avaliação', () => {
    const r = rodar([top({}, { dor: true })]);
    expect(r).toMatchObject({ acao: 'dor', cargaKg: 40, sugerirAlternativa: true, series: 3 });
    expect(r.motivo).toMatch(/forte, persistir ou piorar.*avaliação profissional/);
  });
  it('vence pausa, semana leve e prontidão baixa', () => {
    expect(rodar([top({}, { dor: true, data: haDias(40) })], { semanaLeve: true, prontidao: baixa }).acao).toBe('dor');
  });
  it('só olha a última sessão', () => {
    expect(rodar([sessao(), sessao({ dor: true })]).acao).toBe('manter');
  });
});

describe('volta de pausa', () => {
  it.each([[13, 'manter', 100], [14, 'volta-de-pausa', 90], [27, 'volta-de-pausa', 90], [28, 'volta-de-pausa', 80]])(
    '%i dias', (dias, acao, carga) => {
      expect(rodar([sessao({ data: haDias(dias), series: vezes(3, { cargaKg: 100 }) })])).toMatchObject({ acao, cargaKg: carga });
    });
  it('conta dias de calendário em São Paulo', () => {
    // 02:00Z ainda é dia 16 em São Paulo: são 14 dias até 30/03.
    expect(rodar([sessao({ data: '2026-03-17T02:00:00Z' })], { agora: '2026-03-30T03:01:00Z' }).acao).toBe('volta-de-pausa');
    expect(rodar([sessao({ data: '2026-03-17T04:00:00Z' })], { agora: '2026-03-30T23:00:00Z' }).acao).toBe('manter');
  });
  it('vence semana leve', () => {
    expect(rodar([sessao({ data: haDias(20) })], { semanaLeve: true }).acao).toBe('volta-de-pausa');
  });
  it('arredondamento não anula a redução', () => {
    expect(rodar([sessao({ data: haDias(14), series: vezes(3, { cargaKg: 20 }) })], {}, 'carga-reps', 5).cargaKg).toBe(15);
    expect(rodar([sessao({ data: haDias(14), series: vezes(3, { cargaKg: 2 }) })], {}, 'carga-reps', 5).cargaKg).toBe(2);
  });
});

describe('achados da revisão', () => {
  const antes = top({ cargaKg: 100, rir: 3 }, { data: haDias(33) });
  it.each([['prontidaoBaixa'], ['semanaLeve']])('depois da volta com %s, não retoma a carga de antes da pausa', (campo) => {
    const volta = top({ cargaKg: 80 }, { data: haDias(3), [campo]: true });
    expect(rodar([volta, antes], {}, 'carga-reps', 5)).toMatchObject({ acao: 'manter', cargaKg: 80 });
  });
  it('queda de antes da pausa não conta para reduzir', () => {
    expect(rodar([ruim({}, { data: haDias(3) }), ruim({}, { data: haDias(33) })]).acao).toBe('manter');
  });
  it('faixa editada na ficha não é confundida com faixa ampliada', () => {
    expect(rodar([sessao({ alvoMin: 10, alvoMax: 14 })])).toMatchObject({ alvoMin: 8, alvoMax: 12, faixaAmpliada: false });
  });
});

describe('semana leve e prontidão baixa', () => {
  it.each([[1, 1], [3, 2], [4, 2], [5, 3]])('semana leve com %i séries faz %i', (series, esperado) => {
    const r = rodar([top()], { semanaLeve: true, alvo: { series, min: 8, max: 12, rir: 2 } });
    expect(r).toMatchObject({ acao: 'semana-leve', series: esperado, cargaKg: 40 });
  });
  it('semana leve vence prontidão baixa e primeira vez', () => {
    expect(rodar([], { semanaLeve: true, prontidao: baixa })).toMatchObject({ acao: 'semana-leve', cargaKg: null, valor: 8 });
  });
  it('prontidão baixa tira uma série, mínimo uma', () => {
    expect(rodar([top()], { prontidao: baixa })).toMatchObject({ acao: 'prontidao-baixa', series: 2, cargaKg: 40 });
    expect(rodar([], { prontidao: baixa, alvo: { series: 1, min: 8, max: 12, rir: 2 } }).series).toBe(1);
  });
  it('soma 7 já é normal e alta não aumenta sozinha', () => {
    expect(rodar([sessao()], { prontidao: pront(3, 2, 2) }).acao).toBe('manter');
    expect(rodar([sessao()], { prontidao: pront(5, 5, 5) }).cargaKg).toBe(40);
  });
});

describe('primeira vez e carga de referência', () => {
  it('histórico vazio ou sem carga', () => {
    for (const h of [[], [sessao({ series: vezes(3, { cargaKg: null }) })]]) {
      expect(rodar(h)).toMatchObject({ acao: 'primeira-vez', cargaKg: null, valor: 8 });
    }
  });
  it('sem carga só é primeira vez com histórico vazio', () => {
    expect(rodar([], {}, 'reps', 0).acao).toBe('primeira-vez');
    expect(rodar([sessao({ series: vezes(3, { cargaKg: null }) })], {}, 'reps', 0).acao).toBe('manter');
  });
  it('maior carga em pelo menos metade das séries', () => {
    const series = [serie({ cargaKg: 50 }), serie(), serie()];
    expect(rodar([sessao({ series })]).cargaKg).toBe(40);
    expect(rodar([sessao({ series: [serie({ cargaKg: 30 }), serie(), serie({ cargaKg: 50 })] })]).cargaKg).toBe(50);
  });
  it('ignora semana leve', () => {
    expect(rodar([sessao({ semanaLeve: true, series: vezes(2, { cargaKg: 30 }) }), sessao()]).cargaKg).toBe(40);
  });
});

describe('reduzir', () => {
  it('duas sessões com 2+ séries abaixo do mínimo', () => {
    const r = rodar([ruim({ cargaKg: 100 }), ruim({ cargaKg: 100 })]);
    expect(r).toMatchObject({ acao: 'reduzir', cargaKg: 95, valor: 8 });
    expect(r.motivo).toContain('95 kg');
  });
  it('arredondamento não anula', () => {
    expect(rodar([ruim(), ruim()]).cargaKg).toBe(37.5);
  });
  it('uma sessão só, ou uma série só não reduzem', () => {
    const uma = sessao({ series: [serie({ reps: 6 }), serie(), serie()] });
    expect(rodar([ruim()]).acao).toBe('manter');
    expect(rodar([uma, ruim()]).acao).toBe('manter');
    expect(rodar([ruim({ cargaKg: 45 }), ruim()])).toMatchObject({ acao: 'reduzir', cargaKg: 42.5 });
  });
  it('pula semana leve e prontidão baixa', () => {
    expect(rodar([ruim(), ruim({}, { semanaLeve: true }), ruim({}, { prontidaoBaixa: true }), ruim()]).acao).toBe('reduzir');
    expect(rodar([ruim(), ruim({}, { prontidaoBaixa: true })]).acao).toBe('manter');
  });
  it('compara com o alvo gravado na sessão', () => {
    expect(rodar([ruim({}, { alvoMin: 5 }), ruim()]).acao).toBe('manter');
  });
});

describe('subir', () => {
  const t100 = (p: Partial<S> = {}, s: Partial<SessaoExercicio> = {}) => top({ cargaKg: 100, ...p }, s);
  it('soma o incremento e volta ao mínimo', () => {
    expect(rodar([t100()])).toMatchObject({ acao: 'subir', cargaKg: 102.5, valor: 8, alvoMin: 8, alvoMax: 12 });
  });
  it('carga fora da grade e ponto flutuante', () => {
    expect(rodar([top({ cargaKg: 101 })]).cargaKg).toBe(102.5);
    expect(rodar([top({ cargaKg: 4.2 })], {}, 'carga-reps', 0.1).cargaKg).toBe(4.3);
  });
  it('exatamente 10% sobe; acima amplia a faixa e depois sobe', () => {
    expect(rodar([top({ cargaKg: 25 })]).cargaKg).toBe(27.5);
    const r = rodar([top({ cargaKg: 10 })]);
    expect(r).toMatchObject({ acao: 'subir', cargaKg: 10, alvoMin: 10, alvoMax: 14, valor: 13 });
    const ampliada = { alvoMin: 10, alvoMax: 14, faixaAmpliada: true };
    expect(rodar([top({ cargaKg: 10, reps: 14 }, ampliada)])).toMatchObject({ cargaKg: 12.5, alvoMax: 12, valor: 8 });
    expect(rodar([top({ cargaKg: 10, reps: 12 }, ampliada)])).toMatchObject({ acao: 'manter', cargaKg: 10, alvoMin: 10, alvoMax: 14, valor: 13 });
  });
  it.each([
    ['RIR ausente', sessao({ series: [serie({ reps: 12 }), serie({ reps: 12 }), serie({ reps: 12, rir: null })] }), /RIR não foi informado/],
    ['RIR baixo', top({ rir: 1 }), /RIR médio/],
    ['série faltando', sessao({ series: vezes(2, { reps: 12 }) }), /2 de 3/],
    ['técnica', top({}, { tecnica: 'regular' }), /técnica/],
    ['dor não informada', top({}, { dor: null }), /dor/],
  ])('mantém com %s', (_n, s, motivo) => {
    const r = rodar([s]);
    expect(r).toMatchObject({ acao: 'manter', cargaKg: 40 });
    expect(r.motivo).toMatch(motivo);
  });
  it('avalia a sessão normal anterior', () => {
    expect(rodar([sessao({ prontidaoBaixa: true }), t100()])).toMatchObject({ acao: 'subir', cargaKg: 102.5 });
  });
});

describe('manter e tipos de registro', () => {
  it('menor resultado mais um, dentro da faixa', () => {
    expect(rodar([sessao({ series: [serie({ reps: 11 }), serie({ reps: 9 }), serie()] })]).valor).toBe(10);
    expect(rodar([sessao({ series: vezes(3, { reps: 3 }) })]).valor).toBe(8);
  });
  const alvo = { series: 3, min: 20, max: 40, rir: 2 };
  const tempo = (seg: number) => sessao({ alvoMin: 20, alvoMax: 40, series: vezes(3, { cargaKg: null, reps: null, segundos: seg }) });
  it('tempo avança 5 s e no topo sugere variação', () => {
    expect(rodar([tempo(30)], { alvo }, 'tempo', 0)).toMatchObject({ acao: 'manter', valor: 35, cargaKg: null });
    expect(rodar([tempo(38)], { alvo }, 'tempo', 0).valor).toBe(40);
    const semRir = sessao({ alvoMin: 20, alvoMax: 40, series: vezes(3, { cargaKg: null, reps: null, segundos: 40, rir: null }) });
    expect(rodar([semRir], { alvo }, 'tempo', 0).acao).toBe('subir');
    const r = rodar([tempo(40)], { alvo }, 'tempo', 0);
    expect(r).toMatchObject({ acao: 'subir', sugerirAlternativa: true, cargaKg: null, valor: 40 });
    expect(r.motivo).toContain('variação mais difícil');
  });
  it('reps sem carga', () => {
    expect(rodar([sessao({ series: vezes(3, { cargaKg: null }) })], {}, 'reps', 0).valor).toBe(11);
    expect(rodar([top({ cargaKg: null })], {}, 'reps', 0)).toMatchObject({ acao: 'subir', sugerirAlternativa: true });
  });
  it('carga-distância sobe a carga', () => {
    const s = sessao({ alvoMin: 20, alvoMax: 40, series: vezes(3, { cargaKg: 60, reps: null, metros: 40 }) });
    expect(rodar([s], { alvo }, 'carga-distancia', 5)).toMatchObject({ acao: 'subir', cargaKg: 65, valor: 20 });
  });
});

describe('prontidão e estimativas', () => {
  it('limites 6/7/11/12 e nulo', () => {
    expect([pront(2, 2, 2), pront(3, 2, 2), pront(4, 4, 3), pront(4, 4, 4), null].map(nivelProntidao))
      .toEqual(['baixa', 'normal', 'normal', 'alta', 'normal']);
  });
  it('Epley só de 1 a 10', () => {
    expect(repMaxEstimada(100, 1)).toBe(100);
    expect(repMaxEstimada(90, 10)).toBeCloseTo(120);
    expect(repMaxEstimada(100, 0)).toBeNull();
    expect(repMaxEstimada(100, 11)).toBeNull();
  });
  it('sugestão de semana leve', () => {
    expect(deveSugerirSemanaLeve({ semanasSeguidas: 4, exerciciosEmQueda: 2 })).toBe(false);
    expect(deveSugerirSemanaLeve({ semanasSeguidas: 5, exerciciosEmQueda: 0 })).toBe(true);
    expect(deveSugerirSemanaLeve({ semanasSeguidas: 0, exerciciosEmQueda: 3 })).toBe(true);
  });
});
