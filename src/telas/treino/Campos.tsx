import { useId } from 'react';
import type { Serie } from '../../tipos';
import { escreverNumero, lerNumero } from './apoio';

export function Ajuste({ rotulo, nome, valor, passo, casas, minimo, mudar }: {
  rotulo: string; nome: string; valor: string; passo: number; casas: number; minimo: number; mudar: (v: string) => void;
}) {
  const id = useId();
  const somar = (d: number) => mudar(escreverNumero(Math.min(9999, Math.max(minimo, (lerNumero(valor, casas) ?? 0) + d))));
  return (
    <div className="ajuste">
      <button type="button" aria-label={`Menos ${escreverNumero(passo)} em ${nome}`} onClick={() => somar(-passo)}>−</button>
      <div>
        <input id={id} className="numero" inputMode={casas ? 'decimal' : 'numeric'} autoComplete="off" value={valor} placeholder="?" maxLength={7}
          onChange={(e) => mudar(e.target.value)} onFocus={(e) => e.target.select()} />
        <label htmlFor={id}>{rotulo}</label>
      </div>
      <button type="button" aria-label={`Mais ${escreverNumero(passo)} em ${nome}`} onClick={() => somar(passo)}>+</button>
    </div>
  );
}

export function Reserva({ valor, mudar, desligado = false }: { valor: Serie['rir']; mudar: (r: Serie['rir']) => void; desligado?: boolean }) {
  return (
    <div className="reserva" role="group" aria-label="RIR: quantas ainda dava para fazer (opcional)">
      <span className="apagado pequeno">Quantas ainda dava para fazer? (RIR, opcional)</span>
      <div>{([0, 1, 2, 3, 4] as const).map((r) => (
        <button key={r} type="button" className="opcao numero" disabled={desligado} aria-pressed={valor === r} onClick={() => mudar(valor === r ? null : r)}>{r === 4 ? '4+' : r}</button>
      ))}</div>
    </div>
  );
}
