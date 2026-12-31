import { MUSCULOS } from '../formato';
import type { Musculo } from '../tipos';

type Forma = [musculo: Musculo | null, d: string];
/** Metade direita de cada vista; a outra é espelhada. Esquema simplificado, não é atlas de anatomia. */
const BRACO = 'M69 60 L76 61 L79 80 L72 82 Z', ANTEBRACO = 'M72 85 L79 83 L83 107 L78 109 Z', OMBRO = 'M63 42 Q75 41 78 52 L76 58 L68 57 L62 48 Z';
const FRENTE: Forma[] = [
  [null, 'M50 31 L55 31 L56 38 L50 40 Z'], ['ombros', OMBRO], ['peito', 'M51 44 L60 44 L67 57 Q63 68 51 67 Z'], ['biceps', BRACO], ['antebracos', ANTEBRACO],
  ['abdomen', 'M51 70 L64 67 L62 88 L64 100 L51 107 Z'], ['adutores', 'M51 110 L55 112 L56 138 L51 131 Z'], ['quadriceps', 'M57 112 L67 103 Q72 124 67 153 L57 153 Z'],
  [null, 'M57 157 L66 157 Q68 176 63 204 L57 204 Z'], [null, 'M57 207 L63 207 L67 213 L56 213 Z'], [null, 'M79 111 L84 109 L86 119 L81 121 Z'],
];
const COSTAS: Forma[] = [
  ['costas', 'M50 33 L55 33 L61 43 L67 58 L63 82 L51 90 Z'], ['ombros', OMBRO], ['triceps', BRACO], ['antebracos', ANTEBRACO],
  ['lombar', 'M51 93 L62 86 L63 100 L51 104 Z'], ['gluteos', 'M51 107 L65 103 Q71 116 66 125 L51 127 Z'], ['posteriores', 'M52 130 L68 128 Q71 142 66 154 L55 154 Z'],
  ['panturrilhas', 'M56 158 L66 158 Q70 174 63 190 L62 204 L57 204 Z'], [null, 'M57 207 L62 207 L64 213 L55 213 Z'], [null, 'M79 111 L84 109 L86 119 L81 121 Z'],
];
function Vista({ formas, x, principais, secundarios }: { formas: Forma[]; x: number; principais: Musculo[]; secundarios: Musculo[] }) {
  const cor = (m: Musculo | null) => (m && principais.includes(m) ? 'url(#mc-forte)' : m && secundarios.includes(m) ? 'var(--mc-medio)' : 'var(--mc-base)');
  const metade = formas.map(([m, d]) => <path key={d} d={d} fill={cor(m)} />);
  return <g transform={`translate(${x} 0)`}><ellipse cx="50" cy="17" rx="9" ry="12" fill="var(--mc-base)" />{metade}<g transform="translate(100 0) scale(-1 1)">{metade}</g></g>;
}
export function MapaCorpo({ principais, secundarios }: { principais: Musculo[]; secundarios: Musculo[] }) {
  return (
    <svg className="mapa-corpo" viewBox="8 0 184 218" role="img" aria-label={`Frente e costas, com destaque em ${principais.map((m) => MUSCULOS[m]).join(', ')}`}>
      <defs><linearGradient id="mc-forte" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffdf9e" /><stop offset="1" stopColor="#b5833a" /></linearGradient></defs>
      <Vista formas={FRENTE} x={0} principais={principais} secundarios={secundarios} /><Vista formas={COSTAS} x={100} principais={principais} secundarios={secundarios} />
    </svg>
  );
}
