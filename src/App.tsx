import { useEffect, useState } from 'react';
import Dexie from 'dexie';
import { useLiveQuery } from 'dexie-react-hooks';
import { BrowserRouter, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { banco, PERFIL_ID } from './dados/banco';
import { Hoje } from './telas/hoje/Hoje';
import { ModoTreino } from './telas/treino/ModoTreino';
import { Fichas } from './telas/fichas/Fichas';
import { EditarFicha } from './telas/fichas/EditarFicha';
import { Exercicios } from './telas/exercicios/Exercicios';
import { PaginaExercicio } from './telas/exercicios/PaginaExercicio';
import { FormExercicio } from './telas/exercicios/FormExercicio';
import { TelaPerfil } from './telas/perfil/TelaPerfil';

function Navegacao() {
  const { pathname } = useLocation();
  if (pathname.startsWith('/treino')) return null;
  return (
    <nav className="nav" aria-label="Principal">
      <NavLink to="/" end>Hoje</NavLink><NavLink to="/fichas">Fichas</NavLink>
      <NavLink to="/exercicios">Exercícios</NavLink><NavLink to="/perfil">Perfil</NavLink>
    </nav>
  );
}
/** Rede de segurança: nenhuma gravação falha em silêncio. */
function FalhaAoSalvar() {
  const [falhou, setFalhou] = useState(false);
  useEffect(() => {
    const ouvir = (e: PromiseRejectionEvent) => {
      const r: unknown = e.reason;
      if (r instanceof Dexie.DexieError || (r instanceof DOMException && !/service ?worker/i.test(r.message))) setFalhou(true);
    };
    window.addEventListener('unhandledrejection', ouvir);
    return () => window.removeEventListener('unhandledrejection', ouvir);
  }, []);
  return falhou && (
    <div className="falha" role="alert"><p>A última mudança não foi salva. Confira o espaço do aparelho, recarregue e tente de novo.</p>
      <button className="botao" onClick={() => location.reload()}>Recarregar</button></div>
  );
}
export function App() {
  const perfil = useLiveQuery(() => banco.perfil.get(PERFIL_ID));
  useEffect(() => { if (perfil) document.documentElement.dataset.tema = perfil.tema; }, [perfil]);
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Hoje />} />
        <Route path="/treino/:id" element={<ModoTreino />} />
        <Route path="/fichas" element={<Fichas />} />
        <Route path="/fichas/:id" element={<EditarFicha />} />
        <Route path="/exercicios" element={<Exercicios />} />
        <Route path="/exercicios/novo" element={<FormExercicio />} />
        <Route path="/exercicios/:id" element={<PaginaExercicio />} />
        <Route path="/perfil" element={<TelaPerfil />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Navegacao />
      <FalhaAoSalvar />
    </BrowserRouter>
  );
}
