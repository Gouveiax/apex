import { useEffect, useState } from 'react';
import { demonstracaoDe } from '../dados/demonstracoes';
import type { Exercicio } from '../tipos';
import './demonstracao.css';

/** Começo e fim do movimento, alternando sozinhos até a pessoa pausar ou escolher um. */
export function Demonstracao({ exercicio }: { exercicio: Exercicio }) {
  const d = demonstracaoDe(exercicio), total = d?.quadros.length ?? 0;
  const [quadro, setQuadro] = useState(0);
  const [animar, setAnimar] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    if (!animar || total < 2) return;
    const t = setInterval(() => setQuadro((q) => 1 - q), 1500);
    return () => clearInterval(t);
  }, [animar, total]);
  if (!d) return <p className="painel">Ainda não há desenho para este exercício.</p>;
  const fixar = (q: number) => { setAnimar(false); setQuadro(q); };
  const nomes = ['Começo', 'Fim'];
  return (
    <section className="demo" aria-label="Demonstração">
      <div className="demo-palco noite">
        {d.quadros.map((src, i) => <img key={src} src={src} className={i === quadro ? 'ativo' : ''} aria-hidden={i !== quadro}
          alt={total < 2 ? `Desenho de ${exercicio.nome}` : `${nomes[i]} do movimento: ${i ? exercicio.posicaoFinal : exercicio.posicaoInicial}`} />)}
      </div>
      {total > 1 && <div className="demo-botoes">
        {nomes.map((n, i) => <button key={n} type="button" className="opcao" aria-pressed={!animar && quadro === i} onClick={() => fixar(i)}>{n}</button>)}
        <button type="button" className="opcao" aria-pressed={animar} onClick={() => setAnimar(!animar)}>{animar ? 'Pausar' : 'Animar'}</button>
      </div>}
      {d.nota && <p>{d.nota}</p>}
      <p className="apagado demo-credito">{d.proprio ? 'Esquema do APEX, CC BY-SA 4.0.'
        : <>Desenho: <a href="https://github.com/bryllim/workout-guide" target="_blank" rel="noreferrer">Bryl Lim, Workout Guide</a>, e <a href="https://github.com/everkinetic/data" target="_blank" rel="noreferrer">Everkinetic</a>, <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.pt-br" target="_blank" rel="noreferrer">CC BY-SA 4.0</a>, recortado.</>}</p>
    </section>
  );
}
