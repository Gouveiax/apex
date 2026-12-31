// Contratos compartilhados. Mudanças aqui afetam todos os módulos.
export type Id = string;
export interface Registro { id: Id; criadoEm: string; atualizadoEm: string; excluidoEm: string | null }

export type Padrao = 'agachar' | 'quadril' | 'empurrar' | 'puxar' | 'carregar' | 'tronco' | 'bracos' | 'panturrilha' | 'mobilidade';
export type Musculo = 'quadriceps' | 'posteriores' | 'gluteos' | 'panturrilhas' | 'peito' | 'costas' | 'ombros' | 'biceps' | 'triceps' | 'antebracos' | 'abdomen' | 'lombar' | 'adutores';
export type Equipamento = 'nenhum' | 'barra' | 'halteres' | 'kettlebell' | 'polia' | 'maquina' | 'banco' | 'barra-fixa' | 'paralelas' | 'barra-hexagonal' | 'treno' | 'elastico';
export type RegiaoLimitacao = 'ombro' | 'cotovelo' | 'punho' | 'lombar' | 'quadril' | 'joelho' | 'tornozelo';
/** O que se registra por série. */
export type TipoRegistro = 'carga-reps' | 'reps' | 'tempo' | 'carga-distancia';

export interface Exercicio extends Registro {
  nome: string; nomeEn: string; padrao: Padrao;
  musculosPrincipais: Musculo[]; musculosSecundarios: Musculo[];
  /** Todos são necessários ao mesmo tempo. */
  equipamentos: Equipamento[];
  nivel: 'iniciante' | 'intermediario' | 'avancado';
  tipo: TipoRegistro;
  /** Séries, repetições, segundos e metros são registrados por lado. */
  porLado: boolean;
  posicaoInicial: string; posicaoFinal: string; passos: string[];
  respiracao: string; amplitude: string; ajuste: string; erros: string[]; cuidados: string;
  /** Regiões que o exercício exige mais; usadas para filtrar por limitação. */
  exige: RegiaoLimitacao[];
  /** IDs dos substitutos. */
  substitutos: Id[];
  /** Incremento de carga em kg; 0 quando não usa carga. */
  incrementoKg: number;
  personalizado: boolean;
}
export type NovoExercicio = Omit<Exercicio, keyof Registro>;

export interface Perfil extends Registro {
  nascimento: string | null; alturaCm: number | null;
  experiencia: 'iniciante' | 'intermediario' | 'avancado';
  diasPorSemana: number; minutosPorTreino: number;
  equipamentos: Equipamento[]; limitacoes: RegiaoLimitacao[]; observacoes: string;
  /** Ausente até as boas-vindas serem respondidas. */
  nome?: string;
  /** Músculos que pedem cuidado (lesão antiga, por exemplo): o app avisa, mas não tira o exercício. */
  musculosAtencao?: Musculo[];
  tema: 'escuro' | 'claro';
  semanaLeve: boolean;
  /** Início da semana leve, que dura 7 dias. */
  semanaLeveDesde?: string | null;
  semanaLeveRecusadaEm?: string | null;
  /** Triagem de saúde; ausente até ser respondida. */
  triagem?: { data: string; algumSim: boolean };
}
/** O que o usuário mudou em um versículo; o id é o da lista de versículos. */
export interface VersiculoPessoal extends Registro { guardado: boolean; texto: string | null; traducao: string | null }
export interface Ficha extends Registro { nome: string; ordem: number; arquivada: boolean }
export interface FichaExercicio extends Registro {
  fichaId: Id; exercicioId: Id; ordem: number; series: number;
  /** Faixa alvo, na unidade do tipo: repetições, segundos ou metros. */
  alvoMin: number; alvoMax: number; rirAlvo: number; descansoSeg: number;
}
export type Nota = 1 | 2 | 3 | 4 | 5;
export interface Prontidao { sono: Nota; disposicao: Nota; descanso: Nota }

/** Item do treino em andamento: cópia da ficha no momento do início. */
export interface ItemTreino {
  id: Id; exercicioId: Id; ordem: number; series: number;
  alvoMin: number; alvoMax: number; rirAlvo: number; descansoSeg: number;
  situacao: 'pendente' | 'concluido' | 'pulado';
  tecnica: 'boa' | 'regular' | 'ruim' | null; dor: boolean | null;
  /** Alvo original da ficha e sugestão, calculada uma única vez ao iniciar. */
  original?: { series: number; min: number; max: number }; sugestao?: Sugestao;
}
export interface Treino extends Registro {
  fichaId: Id | null; nome: string; inicio: string; fim: string | null;
  prontidao: Prontidao | null; semanaLeve: boolean; observacoes: string;
  itens: ItemTreino[];
  /** Descanso ativo: calculado pelo horário, nunca por contagem. */
  descansoInicio: string | null; descansoSeg: number | null;
}
export interface Serie extends Registro {
  treinoId: Id; itemId: Id; exercicioId: Id; ordem: number; aquecimento: boolean;
  cargaKg: number | null; reps: number | null; segundos: number | null; metros: number | null;
  rir: 0 | 1 | 2 | 3 | 4 | null; feitaEm: string;
}

// ---- Regras de progressão ----
export type Acao = 'dor' | 'volta-de-pausa' | 'semana-leve' | 'prontidao-baixa' | 'primeira-vez' | 'reduzir' | 'subir' | 'manter';
/** Uma sessão passada de um exercício, só com séries válidas. */
export interface SessaoExercicio {
  data: string; alvoMin: number; alvoMax: number; rirAlvo: number;
  tecnica: 'boa' | 'regular' | 'ruim' | null; dor: boolean | null;
  semanaLeve: boolean; prontidaoBaixa: boolean;
  /** O alvo desta sessão era a faixa ampliada em 2. */
  faixaAmpliada: boolean;
  series: Pick<Serie, 'cargaKg' | 'reps' | 'segundos' | 'metros' | 'rir'>[];
}
export interface EntradaProgressao {
  exercicio: Pick<Exercicio, 'tipo' | 'incrementoKg' | 'nome'>;
  alvo: { series: number; min: number; max: number; rir: number };
  /** Da mais recente para a mais antiga. */
  historico: SessaoExercicio[];
  prontidao: Prontidao | null; semanaLeve: boolean; agora: string;
}
export interface Sugestao {
  acao: Acao; cargaKg: number | null; series: number; alvoMin: number; alvoMax: number;
  /** Valor pré-preenchido, na unidade do tipo. */
  valor: number;
  motivo: string;
  sugerirAlternativa: boolean;
  faixaAmpliada: boolean;
}
