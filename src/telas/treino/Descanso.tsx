import { useEffect, useRef } from 'react';
import { encerrarDescanso, somarDescanso } from '../../dados/treinos';
import { relogio } from '../../formato';
import type { Treino } from '../../tipos';
import { useAgora } from './apoio';

export function Descanso({ treino, gravar }: { treino: Treino; gravar: (a: () => Promise<unknown>) => Promise<boolean> }) {
  const agora = useAgora(true);
  const total = treino.descansoSeg ?? 0;
  const passou = Math.max(0, (agora - new Date(treino.descansoInicio!).getTime()) / 1000);
  const resta = Math.ceil(total - passou), acabou = resta <= 0;
  const contava = useRef(false);
  useEffect(() => {
    if (!acabou) contava.current = true;
    else if (contava.current) { contava.current = false; try { navigator.vibrate?.([200, 100, 200]); } catch { /* opcional */ } }
  }, [acabou]);
  return (
    <div className="descanso">
      <div role="timer" aria-label="Descanso">
        <span className="pequeno apagado">{acabou ? 'Descanso feito' : 'Descanso'}</span>
        <strong className="numero">{acabou ? 'Pronto' : relogio(resta)}</strong>
      </div>
      <button className="botao" aria-label="Mais 15 segundos de descanso" onClick={() => gravar(() => somarDescanso(treino.id, 15))}>+15 s</button>
      <button className="botao" onClick={() => gravar(() => encerrarDescanso(treino.id))}>{acabou ? 'Fechar' : 'Pular'}</button>
    </div>
  );
}
