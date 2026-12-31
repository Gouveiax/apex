import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useConta } from '../../dados/conta';
import { alterar, banco, PERFIL_ID } from '../../dados/banco';
import { MUSCULOS, REGIOES } from '../../formato';
import type { Musculo, RegiaoLimitacao } from '../../tipos';

/** Primeira abertura: só o que muda o app de imediato. O resto fica no Perfil. */
export function BoasVindas() {
  const [nome, setNome] = useState(''), [dias, setDias] = useState(3), [erro, setErro] = useState('');
  const [musculos, setMusculos] = useState<Musculo[]>([]), [regioes, setRegioes] = useState<RegiaoLimitacao[]>([]);
  const { avisoLink } = useConta();
  const alterna = <T,>(l: T[], v: T) => (l.includes(v) ? l.filter((x) => x !== v) : [...l, v]);
  const salvar = async () => {
    try { await alterar(banco.perfil, PERFIL_ID, { nome: nome.trim(), diasPorSemana: dias, musculosAtencao: musculos, limitacoes: regioes }); window.scrollTo(0, 0); }
    catch { setErro('Não foi possível salvar. Tente de novo.'); }
  };
  return (
    <main className="tela bv">
      <div><strong className="marca">APEX</strong><p className="lema">AD SUMMA PER DISCIPLINAM</p></div>
      {avisoLink && <p className="painel" role="status">{avisoLink}</p>}
      <Link className="botao largo" to="/conta">Já tenho conta</Link>
      <h1>Vamos ajustar para você</h1>
      <label className="campo"><span>Como quer ser chamado?</span><input value={nome} autoComplete="given-name" maxLength={30} onChange={(e) => setNome(e.target.value)} /></label>
      <section role="group" aria-label="Dias de treino por semana"><h2>Quantos dias por semana quer treinar?</h2>
        <div className="opcoes">{[2, 3, 4, 5, 6].map((d) => <button key={d} className="opcao numero" aria-pressed={dias === d} onClick={() => setDias(d)}>{d}</button>)}</div></section>
      <section role="group" aria-label="Músculos que pedem cuidado"><h2>Algum músculo pede cuidado?</h2><p className="apagado pequeno">Uma lesão antiga, por exemplo. O app avisa, mas mantém o exercício.</p>
        <div className="opcoes">{(Object.keys(MUSCULOS) as Musculo[]).map((m) => <button key={m} className="opcao" aria-pressed={musculos.includes(m)} onClick={() => setMusculos(alterna(musculos, m))}>{MUSCULOS[m]}</button>)}</div></section>
      <section role="group" aria-label="Articulações que não pode forçar"><h2>Alguma articulação que não pode forçar?</h2><p className="apagado pequeno">O app troca os exercícios que exigem muito dela.</p>
        <div className="opcoes">{(Object.keys(REGIOES) as RegiaoLimitacao[]).map((r) => <button key={r} className="opcao" aria-pressed={regioes.includes(r)} onClick={() => setRegioes(alterna(regioes, r))}>{REGIOES[r]}</button>)}</div></section>
      {erro && <p className="alerta" role="alert">{erro}</p>}
      <button className="botao principal largo" onClick={salvar}>Entrar no APEX</button>
    </main>
  );
}
