import { useEffect, useRef, type ReactNode } from 'react';

export function Folha({ titulo, fechar, children }: { titulo: string; fechar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); }, []);
  return (
    <dialog ref={ref} className="folha" aria-label={titulo} onCancel={(e) => { e.preventDefault(); fechar(); }}>
      <header><h2>{titulo}</h2><button className="botao" onClick={fechar}>Fechar</button></header>
      {children}
    </dialog>
  );
}
