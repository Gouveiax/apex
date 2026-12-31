import type { Equipamento, Musculo, Padrao, RegiaoLimitacao, TipoRegistro } from './tipos';
const FUSO = 'America/Sao_Paulo';
export const kg = (n: number) => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} kg`;
export const dataCurta = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { timeZone: FUSO, day: '2-digit', month: 'short' });
/** AAAA-MM-DD no fuso de São Paulo. */
export const diaLocal = (iso: string) => new Date(iso).toLocaleDateString('sv-SE', { timeZone: FUSO });
export const relogio = (seg: number) => `${Math.floor(seg / 60)}:${String(Math.floor(seg % 60)).padStart(2, '0')}`;
export const UNIDADE: Record<TipoRegistro, string> = { 'carga-reps': 'reps', reps: 'reps', tempo: 's', 'carga-distancia': 'm' };
export const PADROES: Record<Padrao, string> = { agachar: 'Agachar', quadril: 'Levantar do chão e quadril', empurrar: 'Empurrar', puxar: 'Puxar', carregar: 'Carregar', tronco: 'Tronco', bracos: 'Braços', panturrilha: 'Panturrilha', mobilidade: 'Mobilidade e equilíbrio' };
export const MUSCULOS: Record<Musculo, string> = { quadriceps: 'Quadríceps', posteriores: 'Posteriores da coxa', gluteos: 'Glúteos', panturrilhas: 'Panturrilhas', peito: 'Peito', costas: 'Costas', ombros: 'Ombros', biceps: 'Bíceps', triceps: 'Tríceps', antebracos: 'Antebraços', abdomen: 'Abdômen', lombar: 'Lombar', adutores: 'Adutores' };
export const EQUIPAMENTOS: Record<Equipamento, string> = { nenhum: 'Sem equipamento', barra: 'Barra e anilhas', halteres: 'Halteres', kettlebell: 'Kettlebell', polia: 'Polia', maquina: 'Máquinas', banco: 'Banco', 'barra-fixa': 'Barra fixa', paralelas: 'Paralelas', 'barra-hexagonal': 'Barra hexagonal', treno: 'Trenó', elastico: 'Elástico' };
export const REGIOES: Record<RegiaoLimitacao, string> = { ombro: 'Ombro', cotovelo: 'Cotovelo', punho: 'Punho', lombar: 'Lombar', quadril: 'Quadril', joelho: 'Joelho', tornozelo: 'Tornozelo' };
