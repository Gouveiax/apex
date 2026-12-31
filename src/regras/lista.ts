import type { Equipamento, Exercicio, Id, Musculo, Padrao, TipoRegistro } from '../tipos';

/** Lê treinos escritos em texto livre. Funções puras: nada é gravado aqui. */
export interface LinhaLida {
  /** Texto original; serve de chave para o que a pessoa corrigir na tela. */
  chave: string; nome: string; series: number; min: number; max: number; unidade: 'reps' | 's' | 'm';
  descansoSeg: number | null; avisos: string[];
}
export interface FichaLida { nome: string; linhas: LinhaLida[] }
export interface Leitura { fichas: FichaLida[]; ignoradas: string[] }

const semAcento = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const TITULO = /^(treino|dia|ficha|segunda|terca|quarta|quinta|sexta|sabado|domingo|push|pull|legs|upper|lower|full ?body)\b/;
const N = '(\\d{1,4})', ATE = '\\s*(?:-|–|—|a|à|ate|até|/)\\s*';
const UNID = '\\s*(segundos?|segs?|s|"|minutos?|min|metros?|mts?|m|repeti[cç][oõ]es|repeti[cç][aã]o|reps?)?(?![a-zà-ú])';
const SERIES = new RegExp(`${N}\\s*(?:x|×|\\*|s[eé]ries?\\s*(?:de|x)?)\\s*${N}(?:${ATE}${N})?(?:/\\d+)*${UNID}`, 'i');
const FALHA = new RegExp(`${N}\\s*(?:x|×|\\*|s[eé]ries?\\s*(?:de|at[eé])?)\\s*(?:at[eé]\\s*)?(?:a\\s*)?(?:falha|m[aá]x(?:imo)?|amrap)`, 'i');
const TEMPO = "(\\d{1,3})\\s*(?:min(?:utos?)?|m|')\\s*(\\d{1,2})?\\s*(?:s|\")?|(\\d{1,3})\\s*(?:segundos?|segs?|s|\")?";
const DESCANSO = new RegExp(`(?:descanso|desc\\.?|intervalo|int\\.?|pausa|rest)\\s*(?:de|:)?\\s*(?:${TEMPO})`, 'i');
const CARGA = /(?:com\s+)?\d+(?:[.,]\d+)?\s*(?:kg|kilos?|quilos?)\b/i;

const limitar = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

function lerLinha(original: string): LinhaLida | null {
  const avisos: string[] = [];
  let t = original, descansoSeg: number | null = null;
  const d = t.match(DESCANSO);
  if (d) { descansoSeg = limitar(d[1] ? +d[1] * 60 + +(d[2] ?? 0) : +d[3], 10, 900); t = t.replace(d[0], ' '); }
  if (CARGA.test(t)) { t = t.replace(CARGA, ' '); avisos.push('A carga não entra na ficha: informe no treino.'); }
  let series: number, min: number, max: number, unidade: LinhaLida['unidade'] = 'reps', achado: string;
  const m = t.match(SERIES), f = m ? null : t.match(FALHA);
  if (m) {
    achado = m[0]; series = +m[1]; min = +m[2]; max = m[3] ? +m[3] : min;
    const u = semAcento(m[4] ?? '');
    if (/^min/.test(u)) { unidade = 's'; min *= 60; max *= 60; } else if (/^s|^"/.test(u)) unidade = 's'; else if (/^m/.test(u)) unidade = 'm';
    // 3x12/10/8: a faixa é do menor ao maior.
    const todos = achado.match(/\d+/g)!.slice(1).map((n) => +n * (/^min/.test(u) ? 60 : 1));
    min = Math.min(...todos); max = Math.max(...todos);
  } else if (f) { achado = f[0]; series = +f[1]; min = 8; max = 15; avisos.push('"Até a falha" virou 8 a 15 repetições. Ajuste depois, se quiser.'); } else return null;
  if (!series || !min) return null;
  if (series > 20) { avisos.push('Séries limitadas a 20.'); series = 20; }
  const nome = t.replace(achado, ' ').replace(/[([{][^)\]}]*$|[()[\]{}]/g, ' ').replace(/\s+/g, ' ').replace(/^[\s\-–—•*·:;,.|=]+|[\s\-–—•*·:;,.|=]+$/g, '').trim();
  if (!/\p{L}{2}/u.test(nome)) return null;
  return { chave: original, nome: nome[0].toUpperCase() + nome.slice(1), series, min: limitar(min, 1, 3600), max: limitar(max, 1, 3600), unidade, descansoSeg, avisos };
}

export function lerLista(texto: string): Leitura {
  const fichas: FichaLida[] = [], ignoradas: string[] = [];
  for (const bruta of texto.split(/\r?\n/)) {
    const linha = bruta.replace(/\*\*|__/g, '').replace(/^\s*(?:[-–—•*·]|\d{1,2}\s*[.)ºª-](?!\d))\s*/, '').trim();
    if (!linha) continue;
    const lida = lerLinha(linha);
    if (lida) { if (!fichas.length) fichas.push({ nome: 'Novo treino', linhas: [] }); fichas.at(-1)!.linhas.push(lida); continue; }
    const limpa = linha.replace(/^#+\s*/, '').replace(/[:\s]+$/, '');
    if (/^#|:$/.test(linha) || TITULO.test(semAcento(limpa))) fichas.push({ nome: limpa.slice(0, 40), linhas: [] });
    else ignoradas.push(linha);
  }
  return { fichas: fichas.filter((f) => f.linhas.length), ignoradas };
}

const VAZIAS = new Set(['com', 'de', 'do', 'da', 'na', 'no', 'em', 'a', 'o', 'e', 'os', 'as', 'para', 'uma', 'um', 'the', 'livre']);
const EQUIP: Record<string, Equipamento> = { barra: 'barra', halter: 'halteres', polia: 'polia', pulley: 'polia', cabo: 'polia', cross: 'polia', maquina: 'maquina', kettlebell: 'kettlebell', elastico: 'elastico' };
const raiz = (p: string) => (/^(triceps|biceps|press)$/.test(p) ? p : p === 'halteres' ? 'halter' : p.replace(/oes$/, 'ao').replace(/s$/, ''));
const palavras = (s: string) => semAcento(s).replace(/[^a-z0-9]+/g, ' ').trim().split(' ').map(raiz).filter((p) => p && !VAZIAS.has(p));
/** Nomes de academia que não aparecem no nome da biblioteca. */
const APELIDOS: Record<string, Id> = {
  supino: 'supino-reto', agachamento: 'agachamento-livre', terra: 'levantamento-terra', deadlift: 'levantamento-terra', stiff: 'terra-romeno', rdl: 'terra-romeno',
  'puxada alta': 'puxada-frente', 'puxada frontal': 'puxada-frente', 'puxador frente': 'puxada-frente', 'puxador frontal': 'puxada-frente', 'pulley frente': 'puxada-frente', 'puxada': 'puxada-frente',
  'remada sentada': 'remada-baixa', 'remada serrote': 'remada-unilateral', serrote: 'remada-unilateral', 'triceps pulley': 'triceps-polia', 'triceps corda': 'triceps-corda', 'triceps': 'triceps-polia',
  rosca: 'rosca-direta', 'biceps barra': 'rosca-direta', 'desenvolvimento ombro': 'desenvolvimento-halteres', 'desenvolvimento': 'desenvolvimento-halteres', 'desenvolvimento militar': 'desenvolvimento-em-pe',
  'flexao braco': 'flexao', 'flexao solo': 'flexao', 'passada': 'avanco', afundo: 'avanco', 'panturrilha': 'panturrilha-pe', 'gemeo pe': 'panturrilha-pe', 'elevacao pelvica': 'elevacao-quadril', 'mergulho': 'paralelas',
  'prancha abdominal': 'prancha', 'prancha frontal': 'prancha', bulgaro: 'agachamento-bulgaro', 'caminhada fazendeiro': 'farmers-walk',
  bicicleta: 'bicicleta', bike: 'bicicleta', 'bicicleta ergometrica': 'bicicleta', 'caminhada inclinada': 'caminhada-inclinada', 'esteira inclinada': 'caminhada-inclinada', esteira: 'caminhada-esteira', caminhada: 'caminhada-esteira',
  'supino maquina': 'supino-maquina', 'supino reto maquina': 'supino-maquina', 'supino inclinado maquina': 'supino-inclinado-maquina', 'mobilidade ombro': 'mobilidade-ombros', extensora: 'cadeira-extensora',
  'crucifixo maquina': 'crucifixo-maquina', 'peck deck': 'crucifixo-maquina', voador: 'crucifixo-maquina', martelo: 'rosca-martelo',
};
const apelidos = new Map(Object.entries(APELIDOS).map(([k, id]) => [palavras(k).join(' '), id]));

/** Id da biblioteca quando o nome é exatamente o mesmo exercício (ou um apelido dele); não aceita palpite. */
export function mesmoExercicio(nome: string, biblioteca: Record<Id, { nome: string }>): Id | null {
  const chave = (s: string) => palavras(s).sort().join(' '), alvo = chave(nome);
  const apelido = apelidos.get(palavras(nome).join(' '));
  return Object.keys(biblioteca).find((id) => chave(biblioteca[id].nome) === alvo) ?? (apelido && apelido in biblioteca ? apelido : null);
}

/** Só casa quando tudo o que foi escrito cabe no exercício; "supino máquina" não vira supino reto. */
export function encontrar(nome: string, biblioteca: Exercicio[]): { exercicio: Exercicio | null; certeza: boolean } {
  const ps = palavras(nome), porId = new Map(biblioteca.map((e) => [e.id, e]));
  if (!ps.length) return { exercicio: null, certeza: false };
  const apelido = porId.get(apelidos.get(ps.join(' ')) ?? '');
  const candidatos = biblioteca.flatMap((e) => {
    const notas = [e.nome, e.nomeEn].map((n) => {
      const alvo = palavras(n);
      const cabe = ps.every((p) => alvo.includes(p) || (EQUIP[p] && e.equipamentos.includes(EQUIP[p])));
      const comuns = ps.filter((p) => alvo.includes(p)).length;
      return cabe && comuns ? comuns / alvo.length : 0;
    });
    const nota = Math.max(...notas);
    return nota ? [{ e, nota }] : [];
  }).sort((a, b) => b.nota - a.nota);
  if (candidatos[0]?.nota === 1) return { exercicio: candidatos[0].e, certeza: true };
  if (apelido) return { exercicio: apelido, certeza: true };
  // Apelido com o equipamento junto: "stiff com barra", "tríceps corda na polia".
  const semEquip = ps.filter((p) => !EQUIP[p]), pe = porId.get(apelidos.get(semEquip.join(' ')) ?? '');
  if (pe && semEquip.length < ps.length && ps.every((p) => !EQUIP[p] || pe.equipamentos.includes(EQUIP[p]))) return { exercicio: pe, certeza: true };
  if (!candidatos.length) return { exercicio: null, certeza: false };
  return { exercicio: candidatos[0].e, certeza: candidatos.length === 1 };
}

const PISTAS: [RegExp, Musculo, Padrao][] = [
  [/bicicleta|bike|spinning|escada/, 'quadriceps', 'agachar'], [/caminhada|esteira|corrida|trote|eliptico|\bremo\b/, 'gluteos', 'quadril'],
  [/extensora|hack|agacha|leg press|sissy|passada|afundo/, 'quadriceps', 'agachar'], [/flexora|posterior de coxa|stiff|bom dia|nordic/, 'posteriores', 'quadril'],
  [/gluteo|pelvica|abdutora|coice/, 'gluteos', 'quadril'], [/adutora/, 'adutores', 'agachar'], [/panturrilha|gemeo|soleo/, 'panturrilhas', 'panturrilha'],
  [/triceps|testa|frances|mergulho/, 'triceps', 'bracos'], [/biceps|rosca|scott|martelo/, 'biceps', 'bracos'], [/punho|antebraco/, 'antebracos', 'bracos'],
  [/crucifixo inver|posterior de ombro|ombro|lateral|frontal|arnold|desenvolvimento|militar|encolhimento/, 'ombros', 'empurrar'],
  [/supino|crucifixo|peck|voador|crossover|cross over|peito|flexao/, 'peito', 'empurrar'], [/remada|puxad|pulley|pulldown|pull|barra fixa|costas/, 'costas', 'puxar'],
  [/lombar|extensao de tronco|hiperextens/, 'lombar', 'quadril'], [/abdom|prancha|crunch|infra|obliq|core/, 'abdomen', 'tronco'],
];
/** Palpite para exercício novo; a pessoa confirma na tela. */
export function palpite(nome: string): { musculo: Musculo | null; padrao: Padrao } {
  const p = PISTAS.find(([r]) => r.test(semAcento(nome)));
  return { musculo: p?.[1] ?? null, padrao: p?.[2] ?? 'empurrar' };
}
export const padraoDoMusculo = (m: Musculo): Padrao => PISTAS.find(([, x]) => x === m)?.[2] ?? 'empurrar';
export const equipamentosDoNome = (nome: string): Equipamento[] => {
  const e = [...new Set(palavras(nome).flatMap((p) => (EQUIP[p] ? [EQUIP[p]] : [])))];
  return e.length ? e : /extensora|flexora|adutora|abdutora|peck|voador|hack/.test(semAcento(nome)) ? ['maquina'] : ['nenhum'];
};
export const tipoDaUnidade = (u: LinhaLida['unidade']): TipoRegistro => (u === 's' ? 'tempo' : u === 'm' ? 'carga-distancia' : 'carga-reps');
export const unidadeDoTipo = (t: TipoRegistro): LinhaLida['unidade'] => (t === 'tempo' ? 's' : t === 'carga-distancia' ? 'm' : 'reps');
