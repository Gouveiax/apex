import { diaLocal, kg, UNIDADE } from '../formato';
import type { EntradaProgressao, SessaoExercicio, Sugestao, TipoRegistro } from '../tipos';
import { CONFIG } from './config';
import { nivelProntidao } from './prontidao';

const EPS = 1e-9;
const limpo = (n: number) => Math.round(n * 1000) / 1000;
const limitar = (n: number, min: number, max: number) => Math.min(Math.max(n, min), max);
const comCarga = (tipo: TipoRegistro) => tipo === 'carga-reps' || tipo === 'carga-distancia';

const resultados = (s: SessaoExercicio, tipo: TipoRegistro): number[] =>
  s.series
    .map((x) => (tipo === 'tempo' ? x.segundos : tipo === 'carga-distancia' ? x.metros : x.reps))
    .filter((v): v is number => v !== null);

const cargas = (s: SessaoExercicio): number[] => s.series.map((x) => x.cargaKg).filter((c): c is number => c !== null);

/** A maior carga usada em pelo menos metade das séries válidas; se nenhuma chegar à metade, a maior da sessão. */
function cargaDaSessao(s: SessaoExercicio | undefined): number | null {
  if (!s) return null;
  const todas = cargas(s);
  if (!todas.length) return null;
  const frequentes = todas.filter((c) => todas.filter((o) => o === c).length * 2 >= s.series.length);
  return Math.max(...(frequentes.length ? frequentes : todas));
}

/** Múltiplo do incremento abaixo da carga atual, o mais próximo da redução pedida. */
function reduzirCarga(carga: number, fracao: number, inc: number): number {
  const alvo = carga * (1 - fracao);
  if (inc <= 0) return limpo(Math.max(0, alvo));
  let v = Math.round(alvo / inc + EPS) * inc;
  if (v >= carga - EPS) v = (Math.ceil(carga / inc - EPS) - 1) * inc;
  // Nunca zera a carga: abaixo do menor passo, fica como está.
  return v <= EPS ? carga : limpo(v);
}

/** Múltiplo do incremento acima da carga atual, o mais próximo de carga + incremento. */
function subirCarga(carga: number, inc: number): number {
  let v = Math.round((carga + inc) / inc + EPS) * inc;
  if (v <= carga + EPS) v = (Math.floor(carga / inc + EPS) + 1) * inc;
  return limpo(v);
}

const diasDeCalendario = (de: string, ate: string) =>
  Math.round((Date.parse(diaLocal(ate)) - Date.parse(diaLocal(de))) / 86_400_000);

const PAUSA_MINIMA = Math.min(...CONFIG.pausa.map((p) => p.dias));

/**
 * Aplica as regras da seção 7 na ordem; a primeira que servir decide.
 *
 * Carga de referência (ver `cargaDaSessao`): vem da última sessão com carga que não seja
 * semana leve; se todas forem leves, da última com carga. Reduzir e subir partem da carga
 * da sessão contável que avaliam (contável = nem semana leve nem prontidão baixa).
 *
 * Depois de uma pausa, só valem as sessões feitas desde a volta: as anteriores não servem
 * mais para medir subida nem queda.
 *
 * A faixa ampliada (aumento acima de 10%) vem marcada na sessão, em `faixaAmpliada`.
 */
export function sugerir(e: EntradaProgressao): Sugestao {
  const { exercicio, alvo, historico } = e;
  const { tipo, incrementoKg: inc } = exercicio;
  const usaCarga = comCarga(tipo);
  const unidade = UNIDADE[tipo];
  const passo = CONFIG.passoValor[tipo];
  /** Repetições em reserva só fazem sentido quando se contam repetições. */
  const usaRir = tipo === 'carga-reps' || tipo === 'reps';

  const todas = historico.filter((s) => s.series.length > 0);
  const volta = todas.findIndex((s, n) => n + 1 < todas.length && diasDeCalendario(todas[n + 1].data, s.data) >= PAUSA_MINIMA);
  const feitas = volta < 0 ? todas : todas.slice(0, volta + 1);
  const contaveis = feitas.filter((s) => !s.semanaLeve && !s.prontidaoBaixa);
  const comPeso = feitas.filter((s) => cargas(s).length > 0);
  const referencia = feitas.find((s) => !s.semanaLeve) ?? feitas[0];
  const carga = usaCarga ? cargaDaSessao(comPeso.find((s) => !s.semanaLeve) ?? comPeso[0]) : null;

  const ultimaContavel = contaveis[0];
  const ampliar = CONFIG.subir.ampliarFaixa;
  const faixaAmpliada =
    !!ultimaContavel?.faixaAmpliada && ultimaContavel.alvoMin === alvo.min + ampliar && ultimaContavel.alvoMax === alvo.max + ampliar;
  const faixa = faixaAmpliada ? { min: alvo.min + ampliar, max: alvo.max + ampliar } : { min: alvo.min, max: alvo.max };

  const piorDe = (s: SessaoExercicio | undefined): number | null => {
    const r = s ? resultados(s, tipo) : [];
    return r.length ? Math.min(...r) : null;
  };
  const pior = piorDe(referencia);
  /** Repete o que já foi feito, dentro da faixa. */
  const repetir = pior === null ? faixa.min : limitar(pior, faixa.min, faixa.max);
  const naCarga = carga === null ? '' : ` em ${kg(carga)}`;

  const base = {
    cargaKg: carga, series: alvo.series, alvoMin: faixa.min, alvoMax: faixa.max, valor: repetir, sugerirAlternativa: false, faixaAmpliada,
  };

  // 1. Dor
  if (historico[0]?.dor === true) {
    return {
      ...base, acao: 'dor', sugerirAlternativa: true,
      motivo: `Houve dor na última vez, então não suba${carga === null ? '' : ` de ${kg(carga)}`} e considere uma alternativa; se a dor for forte, persistir ou piorar, procure avaliação profissional.`,
    };
  }

  // 2. Volta de pausa
  const dias = feitas[0] ? diasDeCalendario(feitas[0].data, e.agora) : 0;
  const pausa = CONFIG.pausa.find((p) => dias >= p.dias);
  if (pausa) {
    const nova = carga === null ? null : reduzirCarga(carga, pausa.reducao, inc);
    const reduzido = pior === null ? alvo.min : Math.max(1, Math.min(alvo.min, Math.floor(pior * (1 - pausa.reducao))));
    return {
      ...base, acao: 'volta-de-pausa', faixaAmpliada: false, cargaKg: nova, alvoMin: alvo.min, alvoMax: alvo.max,
      valor: usaCarga ? alvo.min : reduzido,
      motivo: nova === null
        ? `Você voltou após ${dias} dias, então retome com ${usaCarga ? alvo.min : reduzido} ${unidade}, sem forçar.`
        : nova === carga
          ? `Você voltou após ${dias} dias, então retome com ${kg(nova)}, sem forçar.`
          : `Você voltou após ${dias} dias, então a carga cai de ${kg(carga!)} para ${kg(nova)}.`,
    };
  }

  // 3. Semana leve
  if (e.semanaLeve) {
    const series = Math.max(CONFIG.seriesMinimas, Math.ceil(alvo.series * CONFIG.semanaLeve.fracaoSeries));
    return { ...base, acao: 'semana-leve', series, motivo: `Semana leve: faça ${series} de ${alvo.series} séries${naCarga}, sem aumentar.` };
  }

  // 4. Prontidão baixa
  if (nivelProntidao(e.prontidao) === 'baixa') {
    const series = Math.max(CONFIG.seriesMinimas, alvo.series - CONFIG.prontidaoBaixa.seriesAMenos);
    return { ...base, acao: 'prontidao-baixa', series, motivo: `Prontidão baixa hoje: faça ${series} de ${alvo.series} séries${naCarga}, sem aumentar.` };
  }

  // 5. Primeira vez
  if (!feitas.length || (usaCarga && carga === null)) {
    return {
      ...base, acao: 'primeira-vez', cargaKg: null, valor: alvo.min,
      motivo: usaCarga
        ? `Primeira vez com carga neste exercício: comece leve e suba até sobrarem cerca de ${CONFIG.primeiraVez.rirOrientado} repetições.`
        : `Primeira vez neste exercício: comece com ${alvo.min} ${unidade}, com folga e boa técnica.`,
    };
  }

  // 6. Reduzir
  const duas = contaveis.slice(0, CONFIG.reduzir.sessoes);
  const falhou = (s: SessaoExercicio) => resultados(s, tipo).filter((v) => v < s.alvoMin).length >= CONFIG.reduzir.seriesAbaixo;
  if (duas.length === CONFIG.reduzir.sessoes && duas.every(falhou)) {
      const atual = usaCarga ? cargaDaSessao(duas[0]) ?? carga : null;
      const nova = atual === null ? null : reduzirCarga(atual, CONFIG.reduzir.fracao, inc);
      const valor = usaCarga ? alvo.min : Math.max(1, Math.floor(piorDe(duas[0])! * (1 - CONFIG.reduzir.fracao)));
      return {
        ...base, acao: 'reduzir', faixaAmpliada: false, cargaKg: nova, alvoMin: alvo.min, alvoMax: alvo.max, valor, sugerirAlternativa: !usaCarga || nova === atual,
        motivo: nova === atual && atual !== null
          ? `Duas sessões seguidas abaixo do mínimo com ${kg(atual)}: use uma carga menor, se tiver, ou uma variação mais fácil.`
          : nova === null
          ? `Duas sessões seguidas abaixo do mínimo: faça ${valor} ${unidade} ou escolha uma variação mais fácil.`
          : `Duas sessões seguidas abaixo do mínimo da faixa, então reduza de ${kg(atual!)} para ${kg(nova)}.`,
      };
  }

  // 7. Subir
  let falta: string | null = null;
  if (ultimaContavel) {
    const s = ultimaContavel;
    const feitos = resultados(s, tipo);
    const rirs = s.series.map((x) => x.rir);
    const media = rirs.reduce<number>((t, r) => t + (r ?? 0), 0) / rirs.length;
    if (s.series.length < alvo.series) falta = `foram feitas ${s.series.length} de ${alvo.series} séries`;
    else if (feitos.length < s.series.length || feitos.some((v) => v < faixa.max)) falta = `nem todas as séries chegaram a ${faixa.max} ${unidade}`;
    else if (usaRir && rirs.some((r) => r === null)) falta = 'o RIR não foi informado em todas as séries';
    else if (usaRir && media < alvo.rir) falta = `o RIR médio ficou abaixo de ${alvo.rir}`;
    else if (s.tecnica !== 'boa') falta = s.tecnica === null ? 'a técnica não foi informada' : `a técnica foi ${s.tecnica}`;
    else if (s.dor !== false) falta = 'não foi informado se houve dor';

    if (falta === null) {
      const anterior = usaCarga ? cargaDaSessao(s) ?? carga : null;
      const subiu = { ...base, acao: 'subir' as const, faixaAmpliada: false, alvoMin: alvo.min, alvoMax: alvo.max, valor: alvo.min };
      if (anterior === null || inc <= 0) {
        return {
          // Quem seguir na mesma variação repete o topo, sem regredir.
          ...subiu, cargaKg: anterior, sugerirAlternativa: true, valor: alvo.max,
          motivo: `Todas as séries chegaram a ${faixa.max} ${unidade}: passe para uma variação mais difícil.`,
        };
      }
      const nova = subirCarga(anterior, inc);
      const salto = nova - anterior > anterior * CONFIG.subir.aumentoMaximo + EPS;
      if (salto && !faixaAmpliada) {
        const min = alvo.min + ampliar;
        const max = alvo.max + ampliar;
        return {
          ...subiu, faixaAmpliada: true, cargaKg: anterior, alvoMin: min, alvoMax: max, valor: limitar(piorDe(s)! + passo, min, max),
          motivo: `Passar de ${kg(anterior)} para ${kg(nova)} é mais de ${CONFIG.subir.aumentoMaximo * 100}%, então mantenha a carga e busque de ${min} a ${max} ${unidade}.`,
        };
      }
      return { ...subiu, cargaKg: nova, motivo: `Você chegou a ${faixa.max} ${unidade} em todas as séries com folga, então suba de ${kg(anterior)} para ${kg(nova)}.` };
    }
  }

  // 8. Manter
  const valor = pior === null ? faixa.min : limitar(pior + passo, faixa.min, faixa.max);
  return {
    ...base, acao: 'manter', valor,
    motivo: `${carga === null ? 'Siga na mesma variação' : `Mantenha ${kg(carga)}`} e busque ${valor} ${unidade}${falta ? `, porque ${falta} na última sessão completa` : ''}.`,
  };
}
