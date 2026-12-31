import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { alterar, banco, PERFIL_ID } from '../../dados/banco';
import { baixarCopia, lerCopia, restaurarCopia } from '../../dados/copia';
import { dataCurta, EQUIPAMENTOS, MUSCULOS, REGIOES } from '../../formato';
import { ligarSemanaLeve, semanaLeveAtiva } from '../../dados/semanaLeve';
import { Link } from 'react-router-dom';
import { useConta } from '../../dados/conta';
import { Triagem } from '../hoje/Triagem';
import type { Equipamento, Musculo, Perfil, RegiaoLimitacao } from '../../tipos';
import './perfil.css';

const salvar = (m: Partial<Perfil>) => alterar(banco.perfil, PERFIL_ID, m);
/** Lê e grava na mesma transação, para toques seguidos não se perderem. */
function alternar<K extends 'equipamentos' | 'limitacoes' | 'musculosAtencao'>(campo: K, valor: NonNullable<Perfil[K]>[number]) {
  return banco.transaction('rw', banco.perfil, async () => {
    const lista = ((await banco.perfil.get(PERFIL_ID))![campo] ?? []) as string[];
    await salvar({ [campo]: lista.includes(valor) ? lista.filter((v) => v !== valor) : [...lista, valor] });
  });
}

function Campo({ rotulo, tipo = 'text', teclado = 'numeric', inicial, validar }: { rotulo: string; tipo?: string; teclado?: 'text' | 'numeric'; inicial: string; validar: (t: string) => Partial<Perfil> | string }) {
  const [texto, setTexto] = useState(inicial);
  const r = validar(texto);
  return (
    <div>
      <label className="campo"><span>{rotulo}</span>
        <input type={tipo} inputMode={tipo === 'text' ? teclado : undefined} value={texto} aria-invalid={typeof r === 'string'}
          onChange={(e) => { setTexto(e.target.value); const n = validar(e.target.value); if (typeof n !== 'string') void salvar(n); }} /></label>
      {typeof r === 'string' && <p className="alerta pequeno" role="alert">{r} Não salvo.</p>}
    </div>
  );
}
const inteiro = (t: string, min: number, max: number) => (/^\d+$/.test(t.trim()) && +t >= min && +t <= max ? +t : null);

export function TelaPerfil() {
  const perfil = useLiveQuery(async () => (await banco.perfil.get(PERFIL_ID)) ?? null);
  const { email } = useConta();
  const [copia, setCopia] = useState('');
  const [triando, setTriando] = useState(false);
  if (perfil === undefined) return <main className="tela"><p className="apagado">Carregando…</p></main>;
  if (!perfil) return <main className="tela"><h1>Perfil</h1><p className="alerta">Perfil não encontrado. Feche e abra o app.</p></main>;
  const fecharTriagem = () => { setTriando(false); window.scrollTo(0, 0); };
  if (triando) return <Triagem aoConcluir={fecharTriagem} aoVoltar={fecharTriagem} />;
  const leve = semanaLeveAtiva(perfil);
  const hoje = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });

  async function baixar() {
    try { setCopia(await baixarCopia() ? 'Cópia gerada. Confira se o arquivo foi salvo.' : 'Cópia cancelada.'); }
    catch { setCopia('Não foi possível gerar a cópia.'); }
  }
  async function restaurar(arquivo: File | undefined) {
    if (!arquivo) return;
    try {
      const c = lerCopia(await arquivo.text());
      if (!confirm(`Trocar tudo o que está neste aparelho pela cópia de ${dataCurta(c.geradoEm)}, com ${c.treinos} ${c.treinos === 1 ? 'treino' : 'treinos'}? Não dá para desfazer.`)) return;
      await restaurarCopia(c.tabelas);
      location.reload();
    } catch (e) { setCopia(e instanceof Error && e.message.startsWith('Este arquivo') ? e.message : 'Não foi possível restaurar. Seus dados não mudaram.'); }
  }
  return (
    <main className="tela">
      <h1>Perfil</h1>
      <section className="painel pf-secao"><h2>Conta</h2>
        <p className="apagado pequeno">{email ?? 'Entre para salvar seus treinos na nuvem e usar em outro aparelho.'}</p>
        <Link className={`botao ${email ? '' : 'principal'}`} to="/conta">{email ? 'Ver conta' : 'Entrar ou criar conta'}</Link></section>
      <section className="painel pf-secao"><h2>Dados</h2>
        <Campo rotulo="Nome" inicial={perfil.nome ?? ''} teclado="text" validar={(t) => ({ nome: t.trim().slice(0, 30) })} />
        <Campo rotulo="Data de nascimento" tipo="date" inicial={perfil.nascimento ?? ''}
          validar={(t) => !t ? { nascimento: null } : t >= '1900-01-01' && t <= hoje ? { nascimento: t } : 'Data inválida.'} />
        <Campo rotulo="Altura (cm)" inicial={perfil.alturaCm?.toString() ?? ''}
          validar={(t) => { if (!t.trim()) return { alturaCm: null }; const n = inteiro(t, 100, 250); return n === null ? 'Use de 100 a 250.' : { alturaCm: n }; }} />
        <label className="campo"><span>Experiência</span>
          <select value={perfil.experiencia} onChange={(e) => salvar({ experiencia: e.target.value as Perfil['experiencia'] })}>
            <option value="iniciante">Iniciante</option><option value="intermediario">Intermediário</option><option value="avancado">Avançado</option>
          </select></label>
        <Campo rotulo="Dias por semana" inicial={String(perfil.diasPorSemana)}
          validar={(t) => { const n = inteiro(t, 1, 7); return n === null ? 'Use de 1 a 7.' : { diasPorSemana: n }; }} />
        <Campo rotulo="Minutos por treino" inicial={String(perfil.minutosPorTreino)}
          validar={(t) => { const n = inteiro(t, 10, 240); return n === null ? 'Use de 10 a 240.' : { minutosPorTreino: n }; }} />
        <label className="campo"><span>Observações</span>
          <textarea rows={3} defaultValue={perfil.observacoes} onChange={(e) => salvar({ observacoes: e.target.value })} /></label>
      </section>
      <section className="painel pf-secao"><h2 id="pf-equip">Equipamentos que você tem</h2>
        <div className="opcoes" role="group" aria-labelledby="pf-equip">
          {(Object.keys(EQUIPAMENTOS) as Equipamento[]).filter((k) => k !== 'nenhum').map((k) => (
            <button type="button" key={k} className="opcao" aria-pressed={perfil.equipamentos.includes(k)} onClick={() => alternar('equipamentos', k)}>{EQUIPAMENTOS[k]}</button>))}
        </div>
      </section>
      <section className="painel pf-secao"><h2 id="pf-mus">Músculos que pedem cuidado</h2>
        <p className="apagado pequeno">Uma lesão antiga, por exemplo. O app avisa antes e durante o treino, mas mantém o exercício.</p>
        <div className="opcoes" role="group" aria-labelledby="pf-mus">
          {(Object.keys(MUSCULOS) as Musculo[]).map((k) => (
            <button type="button" key={k} className="opcao" aria-pressed={!!perfil.musculosAtencao?.includes(k)} onClick={() => alternar('musculosAtencao', k)}>{MUSCULOS[k]}</button>))}
        </div>
      </section>
      <section className="painel pf-secao"><h2 id="pf-lim">Articulações que não pode forçar</h2>
        <p className="apagado pequeno">Antes de cada treino, o app confere a ficha e oferece a troca do que não combina.</p>
        <div className="opcoes" role="group" aria-labelledby="pf-lim">
          {(Object.keys(REGIOES) as RegiaoLimitacao[]).map((k) => (
            <button type="button" key={k} className="opcao" aria-pressed={perfil.limitacoes.includes(k)} onClick={() => alternar('limitacoes', k)}>{REGIOES[k]}</button>))}
        </div>
      </section>
      <section className="painel pf-secao"><h2>Triagem de saúde</h2>
        <p className="apagado pequeno">{perfil.triagem ? `Respondida em ${new Date(perfil.triagem.data).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })}. Refaça se sua saúde mudar.` : 'Ainda não respondida.'}</p>
        <button type="button" className="botao" onClick={() => { setTriando(true); window.scrollTo(0, 0); }}>{perfil.triagem ? 'Refazer triagem' : 'Responder agora'}</button>
      </section>
      <section className="painel pf-secao"><h2 id="pf-tema">Tema</h2>
        <div className="opcoes" role="group" aria-labelledby="pf-tema">
          {(['escuro', 'claro'] as const).map((t) => (
            <button type="button" key={t} className="opcao" aria-pressed={perfil.tema === t} onClick={() => salvar({ tema: t })}>{t === 'escuro' ? 'Escuro' : 'Claro'}</button>))}
        </div>
      </section>
      <section className="painel pf-secao"><h2>Semana leve</h2>
        <p className="apagado pequeno">Para descansar o corpo: mesma carga, com cerca de metade das séries. Termina sozinha em 7 dias.</p>
        <button type="button" className="opcao" aria-pressed={leve} onClick={() => ligarSemanaLeve(!leve)}>
          {leve ? 'Semana leve ligada' : 'Semana leve desligada'}</button>
      </section>
      <section className="painel pf-secao"><h2>Seus dados</h2>
        <p>{email ? 'Seus dados ficam neste aparelho e na nuvem.' : 'Os dados ficam só neste aparelho. Apagar o app apaga o histórico.'}</p>
        <button type="button" className="botao" onClick={baixar}>Baixar cópia dos dados</button>
        <label className="campo"><span>Restaurar de uma cópia</span>
          <input type="file" accept=".json,application/json" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; void restaurar(f); }} /></label>
        {copia && <p className="pequeno" role="status">{copia}</p>}
      </section>
      <p className="apagado pequeno">Este app não substitui médico ou treinador.</p>
    </main>
  );
}
