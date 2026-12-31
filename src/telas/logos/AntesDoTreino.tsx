import { useState } from 'react';
import type { Devocional } from '../../dados/versiculos';
import { Aplicacao, Passagem } from './Leitura';

/** Devocional de um minuto entre "Como você está?" e a primeira série. Sempre dá para pular. */
export function AntesDoTreino({ devocional: d, ocupado, erro, aoComecar, aoVoltar }: { devocional: Devocional; ocupado: boolean; erro: string; aoComecar: () => void; aoVoltar: () => void }) {
  const [parte, setParte] = useState(1);
  const ir = (n: number) => { setParte(n); window.scrollTo(0, 0); };
  return (
    <main className="lg-antes">
      <header><strong>Antes do treino</strong><button className="botao simples" disabled={ocupado} onClick={aoComecar}>Pular</button></header>
      {parte === 1 ? <Passagem d={d} /> : <Aplicacao d={d} />}
      <div className="lg-rodape">
        {erro && <p className="alerta" role="alert">{erro}</p>}
        <button className="botao" disabled={ocupado} onClick={() => (parte === 1 ? aoVoltar() : ir(1))}>Voltar</button>
        {parte === 1 ? <button className="botao principal" onClick={() => ir(2)}>Continuar</button>
          : <button className="botao principal" disabled={ocupado} onClick={aoComecar}>Começar treino</button>}
      </div>
    </main>
  );
}
