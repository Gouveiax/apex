import { mesmoExercicio } from '../regras/lista';
import type { Exercicio, Id } from '../tipos';
import { EXERCICIOS_INICIAIS } from './sementes';

/** Esquemas simples feitos para o APEX (desenhos/esquemas.py); os demais vêm do Workout Guide. */
export const ESQUEMAS = ['levantamento-terra', 'mobilidade-tornozelo', 'empurrar-treno', 'caminhada-peso-abracado', 'caminhada-carga-um-lado', 'equilibrio-uma-perna', 'rotacao-toracica', 'pallof-press', 'supino-inclinado-maquina'];
/** Um quadro só: posição parada ou movimento contínuo. */
export const UM_QUADRO = ['prancha', 'prancha-lateral', 'caminhada-inclinada', 'caminhada-esteira', 'bicicleta', 'mobilidade-ombros'];
/** Diferenças entre o desenho e o texto, ditas às claras. */
const NOTAS: Record<Id, string> = {
  avanco: 'No desenho, sem peso. Na ficha, segure um halter em cada mão.',
  'subida-banco': 'O desenho mostra o começo da subida. Termine em pé sobre o banco.',
  'terra-romeno': 'No desenho, com halteres. Com a barra o movimento é o mesmo, com ela rente às pernas.',
  'rosca-direta': 'No desenho, com a barra W. Com a barra reta o movimento é o mesmo.',
  'remada-unilateral': 'No desenho, os dois pés ficam no chão. Apoiar um joelho no banco também vale.',
  'balanco-kettlebell': 'O desenho mostra o balanço já em andamento. A primeira saída é do chão.',
  'caminhada-inclinada': 'No desenho ele segura a barra. Prefira soltar as mãos quando se sentir firme.',
  'caminhada-esteira': 'No desenho ele segura a barra. Prefira soltar as mãos quando se sentir firme.',
  'supino-inclinado-maquina': 'As máquinas variam; o que vale é o encosto inclinado e o empurrão para cima e à frente.',
  'rotacao-toracica': 'Visto de cima: você está deitado de lado no colchonete.',
  'pallof-press': 'Visto de cima: a polia fica ao seu lado e as mãos vão para a frente.',
  'caminhada-carga-um-lado': 'A linha pontilhada mostra os ombros nivelados, mesmo com peso de um lado só.',
};

export const idDoModelo = (e: Pick<Exercicio, 'id' | 'nome' | 'personalizado'>): Id | null =>
  (e.personalizado ? mesmoExercicio(e.nome, EXERCICIOS_INICIAIS) : e.id in EXERCICIOS_INICIAIS ? e.id : null);

export function demonstracaoDe(e: Pick<Exercicio, 'id' | 'nome' | 'personalizado'>) {
  const id = idDoModelo(e);
  if (!id) return null;
  const url = (n: number) => `${import.meta.env.BASE_URL}exercicios/${id}-${n}.svg`;
  return { quadros: UM_QUADRO.includes(id) ? [url(1)] : [url(1), url(2)], nota: NOTAS[id] ?? '', proprio: ESQUEMAS.includes(id) };
}

/** Exercício próprio sem texto e com o mesmo nome de um da biblioteca: mostra as instruções dela, sem gravar nada. */
export function comInstrucoes(e: Exercicio): Exercicio {
  const id = e.personalizado && !e.passos.length ? idDoModelo(e) : null;
  if (!id) return e;
  const m = EXERCICIOS_INICIAIS[id], ou = (a: string, b: string) => a || b;
  const principais = [...new Set([...e.musculosPrincipais, ...m.musculosPrincipais])];
  return {
    ...e, nomeEn: ou(e.nomeEn, m.nomeEn), musculosPrincipais: principais, musculosSecundarios: m.musculosSecundarios.filter((x) => !principais.includes(x)), equipamentos: e.equipamentos.every((q) => q === 'nenhum') ? m.equipamentos : e.equipamentos,
    posicaoInicial: ou(e.posicaoInicial, m.posicaoInicial), posicaoFinal: ou(e.posicaoFinal, m.posicaoFinal), passos: m.passos, respiracao: ou(e.respiracao, m.respiracao), amplitude: ou(e.amplitude, m.amplitude),
    ajuste: ou(e.ajuste, m.ajuste), erros: e.erros.length ? e.erros : m.erros, cuidados: ou(e.cuidados, m.cuidados), exige: [...new Set([...e.exige, ...m.exige])], substitutos: e.substitutos.length ? e.substitutos : m.substitutos,
  };
}
