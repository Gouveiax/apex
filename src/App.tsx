import { useEffect } from 'react';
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
    </BrowserRouter>
  );
}
