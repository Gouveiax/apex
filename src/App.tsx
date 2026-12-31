import { useEffect, useRef, useState } from 'react';
import Dexie from 'dexie';
import { registerSW } from 'virtual:pwa-register';
import { useLiveQuery } from 'dexie-react-hooks';
import { BrowserRouter, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { banco, PERFIL_ID } from './dados/banco';
import { treinoAberto } from './dados/treinos';
import { diaLocal } from './formato';
import { Hoje } from './telas/hoje/Hoje';
import { ModoTreino } from './telas/treino/ModoTreino';
import { Fichas } from './telas/fichas/Fichas';
import { ColarTreino } from './telas/fichas/ColarTreino';
import { EditarFicha } from './telas/fichas/EditarFicha';
import { Exercicios } from './telas/exercicios/Exercicios';
import { PaginaExercicio } from './telas/exercicios/PaginaExercicio';
import { FormExercicio } from './telas/exercicios/FormExercicio';
import { Logos } from './telas/logos/Logos';
import { useConta } from './dados/conta';
import { Conta } from './telas/conta/Conta';
import { TelaPerfil } from './telas/perfil/TelaPerfil';

const ABAS: [para: string, nome: string, desenho: string][] = [
  ['/', 'Início', 'M3 10.5 L11 4 L19 10.5 V19 H13.5 V13.5 H8.5 V19 H3 Z'],
  ['/fichas', 'Fichas', 'M5 3 H17 V19 H5 Z M8.5 7.5 H13.5 M8.5 11 H13.5 M8.5 14.5 H11.5'],
  ['/exercicios', 'Exercícios', 'M2 11 H20 M5 6.5 V15.5 M8 4.5 V17.5 M14 4.5 V17.5 M17 6.5 V15.5'],
  ['/logos', 'Logos', 'M11 5.5 C8.5 3.8 5.5 3.6 3 4.2 V17.2 C5.5 16.6 8.5 16.8 11 18.5 C13.5 16.8 16.5 16.6 19 17.2 V4.2 C16.5 3.6 13.5 3.8 11 5.5 Z M11 5.5 V18.5'],
  ['/perfil', 'Perfil', 'M11 3.7 a3.8 3.8 0 1 1 0 7.6 a3.8 3.8 0 1 1 0 -7.6 M3.5 19 C4 14.8 7 13.4 11 13.4 C15 13.4 18 14.8 18.5 19'],
];
function Navegacao() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  if (pathname.startsWith('/treino')) return null;
  return (
    <nav className="nav" aria-label="Principal">
      {ABAS.map(([para, nome, d]) => <NavLink key={para} to={para} end={para === '/'}><svg viewBox="0 0 22 22" aria-hidden="true"><path d={d} /></svg>{nome}</NavLink>)}
    </nav>
  );
}
const VISTO = 'apex-logos-visto';
/** A primeira tela do dia é o Logos. Depois disso, ou com treino aberto, o app abre onde a pessoa pediu. */
function Abertura() {
  const navegar = useNavigate(), { pathname } = useLocation(), aqui = useRef(pathname);
  aqui.current = pathname;
  useEffect(() => {
    const abrir = async () => {
      if (document.visibilityState !== 'visible' || (aqui.current !== '/' && aqui.current !== '/logos')) return;
      const hoje = diaLocal(new Date().toISOString());
      try { if (localStorage.getItem(VISTO) === hoje) return; } catch { return; }
      const [perfil, aberto] = await Promise.all([banco.perfil.get(PERFIL_ID), treinoAberto()]);
      if (perfil?.nome === undefined || aberto) return;
      try { localStorage.setItem(VISTO, hoje); } catch { return; }
      navegar('/logos', { replace: true });
    };
    void abrir();
    document.addEventListener('visibilitychange', abrir);
    return () => document.removeEventListener('visibilitychange', abrir);
  }, [navegar]);
  return null;
}
/** Avisa quando há versão nova; nunca troca sozinho, para não interromper uma série. */
function VersaoNova() {
  const [atualizar, setAtualizar] = useState<(() => void) | null>(null), [trocando, setTrocando] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => {
    const trocar = registerSW({
      onNeedRefresh: () => setAtualizar(() => () => { setTrocando(true); void trocar(true); setTimeout(() => location.reload(), 4000); }),
      onRegisteredSW: (_url, registro) => {
        const procurar = () => { if (registro && document.visibilityState === 'visible' && navigator.onLine) registro.update().catch(() => { /* tenta na próxima */ }); };
        document.addEventListener('visibilitychange', procurar);
        setInterval(procurar, 30 * 60_000);
      },
    });
  }, []);
  if (!atualizar || pathname.startsWith('/treino')) return null;
  return <div className="falha nova" role="status"><p>Há uma versão nova do APEX.</p><button className="botao" disabled={trocando} onClick={atualizar}>{trocando ? 'Atualizando…' : 'Atualizar'}</button></div>;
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
  const { trocandoSenha } = useConta();
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <Routes>
        <Route path="/" element={trocandoSenha ? <Conta /> : <Hoje />} />
        <Route path="/treino/:id" element={<ModoTreino />} />
        <Route path="/fichas" element={<Fichas />} />
        <Route path="/fichas/colar" element={<ColarTreino />} />
        <Route path="/fichas/:id" element={<EditarFicha />} />
        <Route path="/exercicios" element={<Exercicios />} />
        <Route path="/exercicios/novo" element={<FormExercicio />} />
        <Route path="/exercicios/:id" element={<PaginaExercicio />} />
        <Route path="/logos" element={<Logos />} />
        <Route path="/conta" element={<Conta />} />
        <Route path="/perfil" element={<TelaPerfil />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Navegacao />
      <Abertura /><VersaoNova />
      <FalhaAoSalvar />
    </BrowserRouter>
  );
}
