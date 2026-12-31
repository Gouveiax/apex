import { useState } from 'react';
import { alterar, banco, PERFIL_ID } from '../../dados/banco';
import type { Perfil } from '../../tipos';

const PERGUNTAS = [
  'Você tem algum problema de coração conhecido?',
  'Sente dor no peito, parado ou fazendo esforço?',
  'Teve tontura forte ou desmaio nos últimos 12 meses?',
  'Tem pressão alta ou outra doença crônica?',
  'Toma algum remédio de uso contínuo?',
  'Tem lesão ou dor que piora com exercício?',
  'Algum médico já disse para você só treinar com supervisão?',
];
/** Vale por 12 meses. */
export const triagemEmDia = (p: Perfil | undefined) => !!p?.triagem && Date.now() - Date.parse(p.triagem.data) < 365 * 86400000;

/** Guarda só a data e se houve algum "sim", nunca as respostas. */
export function Triagem({ aoConcluir, aoVoltar }: { aoConcluir: () => void; aoVoltar: () => void }) {
  const [respostas, setRespostas] = useState<(boolean | null)[]>(PERGUNTAS.map(() => null));
  const [aviso, setAviso] = useState(false);
  const [erro, setErro] = useState('');
  const salvar = async (algumSim: boolean) => {
    try { await alterar(banco.perfil, PERFIL_ID, { triagem: { data: new Date().toISOString(), algumSim } }); aoConcluir(); }
    catch { setErro('Não foi possível salvar. Tente de novo.'); }
  };
  if (aviso) return (
    <main className="tela">
      <h1>Fale com um médico antes de começar</h1>
      <p>Você respondeu sim a pelo menos uma pergunta. Isso não quer dizer que não possa treinar, mas vale ter a orientação de um médico antes.</p>
      <p className="alerta">Dor no peito, falta de ar anormal ou desmaio: não treine e procure atendimento de urgência. No Brasil, ligue 192.</p>
      {erro && <p className="alerta" role="alert">{erro}</p>}
      <button className="botao principal largo" onClick={aoVoltar}>Voltar e não treinar agora</button>
      <button className="botao largo" onClick={() => salvar(true)}>Já tenho liberação médica</button>
    </main>
  );
  return (
    <main className="tela">
      <div><h1>Sua saúde</h1><p className="apagado">Sete perguntas para responder antes de treinar. O app não faz diagnóstico.</p></div>
      {PERGUNTAS.map((p, n) => (
        <div key={p} role="group" aria-label={p}><p>{p}</p>
          <div className="dupla">{[false, true].map((v) => <button key={String(v)} className="opcao" aria-pressed={respostas[n] === v} onClick={() => setRespostas(respostas.map((r, i) => (i === n ? v : r)))}>{v ? 'Sim' : 'Não'}</button>)}</div>
        </div>
      ))}
      {erro && <p className="alerta" role="alert">{erro}</p>}
      <button className="botao principal largo" disabled={respostas.includes(null)} onClick={() => (respostas.includes(true) ? setAviso(true) : salvar(false))}>Continuar</button>
      <button className="botao largo" onClick={aoVoltar}>Voltar</button>
    </main>
  );
}
