import { escreverNumero } from './apoio';

const BARRA = 20, DISCOS: [kg: number, altura: number, largura: number][] = [[20, 46, 12], [15, 42, 12], [10, 36, 11], [5, 28, 9], [2.5, 22, 8], [1.25, 17, 7]];
/** O que vai em cada lado da barra; `sobra` é o que não dá para montar com estes discos. */
export function montar(carga: number): { lado: typeof DISCOS; sobra: number } {
  let resto = Math.max(0, (carga - BARRA) / 2); const lado: typeof DISCOS = [];
  for (const d of DISCOS) while (resto >= d[0] - 0.001) { lado.push(d); resto -= d[0]; }
  return { lado, sobra: Math.round(resto * 200) / 100 };
}
export function Anilhas({ carga }: { carga: number | null }) {
  if (carga === null || carga <= 0 || carga > 400) return null;
  const { lado, sobra } = montar(carga);
  const texto = carga < BARRA ? 'Menos que a barra de 20 kg' : !lado.length && !sobra ? 'Só a barra' : `${lado.map(([k]) => escreverNumero(k)).join(' + ') || '0'} kg`;
  return (
    <div className="anilhas">
      <div className="barra" aria-hidden="true"><i className="eixo" /><i className="trava" />{lado.map(([k, h, w], n) => <i key={n} className="disco" title={`${k}`} style={{ height: h, width: w }} />)}<i className="ponta" /></div>
      <p className="pequeno"><span className="apagado">Cada lado, barra de 20 kg</span><br /><strong>{texto}</strong>{sobra > 0 && <span className="apagado"> (faltam {escreverNumero(sobra)} kg)</span>}</p>
    </div>
  );
}
