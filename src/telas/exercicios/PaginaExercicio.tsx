import type { ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Demonstracao } from '../../componentes/Demonstracao';
import { MapaCorpo } from '../../componentes/MapaCorpo';
import { ativos, banco, PERFIL_ID } from '../../dados/banco';
import { comInstrucoes } from '../../dados/demonstracoes';
import { excluirExercicio, impedimento, musculosDeAtencao } from '../../dados/fichas';
import { EQUIPAMENTOS, kg, MUSCULOS, PADROES, REGIOES } from '../../formato';
import './exercicios.css';

const NIVEIS = { iniciante: 'Iniciante', intermediario: 'Intermediário', avancado: 'Avançado' };
function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return <section className="ex-secao"><h2>{titulo}</h2>{children}</section>;
}
const Texto = ({ titulo, texto }: { titulo: string; texto: string }) =>
  texto ? <Secao titulo={titulo}><p>{texto}</p></Secao> : null;

export function PaginaExercicio() {
  const { id = '' } = useParams();
  const navegar = useNavigate();
  const dados = useLiveQuery(async () => {
    const gravado = await banco.exercicios.get(id), e = gravado && comInstrucoes(gravado);
    if (!e || e.excluidoEm) return { id, e: null, substitutos: [], perfil: undefined };
    const substitutos = ativos((await banco.exercicios.bulkGet(e.substitutos)).filter((s) => !!s));
    return { id, e, substitutos, perfil: await banco.perfil.get(PERFIL_ID) };
  }, [id]);
  if (!dados || dados.id !== id) return <main className="tela"><p className="apagado">Carregando…</p></main>;
  const { e, substitutos, perfil } = dados;
  if (!e) return <main className="tela"><h1>Exercício não encontrado</h1><Link className="botao" to="/exercicios">Ver exercícios</Link></main>;

  async function apagar() {
    if (!confirm(`Excluir "${e!.nome}"? Ele também sai das fichas.`)) return;
    await excluirExercicio(e!.id);
    navegar('/exercicios', { replace: true });
  }
  const nomes = <T extends string>(l: T[], r: Record<T, string>) => l.map((x) => r[x]).join(', ');
  // Foto só de ambiente: nunca mostra a execução.
  const foto = e.equipamentos.some((q) => q === 'halteres' || q === 'kettlebell') ? 'halter' : e.equipamentos.some((q) => q === 'barra' || q === 'barra-hexagonal') ? 'barra' : 'atleta';
  const atencao = musculosDeAtencao(e, perfil), limitacao = impedimento(e, perfil) === 'limitação';
  return (
    <main>
      <section className={`capa noite ex-capa ${foto}`}><img src={`${import.meta.env.BASE_URL}fotos/${foto}.jpg`} alt="" />
        <button type="button" className="botao ex-voltar" onClick={() => (window.history.state?.idx > 0 ? navegar(-1) : navegar('/exercicios'))}>Voltar</button>
        <header><h1>{e.nome}</h1><p className="pequeno">{e.nomeEn && <span lang="en">{e.nomeEn}. </span>}{NIVEIS[e.nivel]}.</p></header></section>
      <div className="tela ex-resto">
      {(atencao.length > 0 || limitacao) && <section className="painel ex-secao">
        <h2 className={limitacao ? 'alerta' : 'bronze'}>{limitacao ? 'Força uma limitação do seu perfil' : `Cuidado com ${nomes(atencao, MUSCULOS).toLowerCase()}`}</h2>
        <p>{limitacao ? 'Prefira um dos substitutos no fim da página.' : 'Este exercício usa bastante esse músculo. Comece leve e pare se sentir dor ou fisgada.'}</p></section>}
      <Demonstracao exercicio={e} />
      <MapaCorpo principais={e.musculosPrincipais} secundarios={e.musculosSecundarios} />
      <dl className="ex-ficha">
        <dt>Movimento</dt><dd>{PADROES[e.padrao]}</dd>
        <dt>Equipamento</dt><dd>{nomes(e.equipamentos, EQUIPAMENTOS)}</dd>
        <dt>Músculos principais</dt><dd>{nomes(e.musculosPrincipais, MUSCULOS)}</dd>
        {e.musculosSecundarios.length > 0 && <><dt>Também trabalha</dt><dd>{nomes(e.musculosSecundarios, MUSCULOS)}</dd></>}
        {e.porLado && <><dt>Contagem</dt><dd>Cada lado separado</dd></>}
        {e.incrementoKg > 0 && <><dt>Aumento de carga</dt><dd>{kg(e.incrementoKg)}</dd></>}
        {e.exige.length > 0 && <><dt>Exige mais de</dt><dd>{nomes(e.exige, REGIOES)}</dd></>}
      </dl>
      <Texto titulo="Posição inicial" texto={e.posicaoInicial} />
      <Texto titulo="Posição final" texto={e.posicaoFinal} />
      {e.passos.length > 0 && <Secao titulo="Passo a passo"><ol>{e.passos.map((p, i) => <li key={i}>{p}</li>)}</ol></Secao>}
      <Texto titulo="Respiração" texto={e.respiracao} />
      <Texto titulo="Amplitude" texto={e.amplitude} />
      <Texto titulo="Ajuste do equipamento" texto={e.ajuste} />
      {e.erros.length > 0 && <Secao titulo="Erros comuns"><ul>{e.erros.map((p, i) => <li key={i}>{p}</li>)}</ul></Secao>}
      <Texto titulo="Cuidados" texto={e.cuidados} />
      {substitutos.length > 0 && <Secao titulo="Substitutos"><ul className="lista">
        {substitutos.map((s) => <li key={s.id}><Link className="linha" to={`/exercicios/${s.id}`}>{s.nome}</Link></li>)}
      </ul></Secao>}
      {e.personalizado && <button type="button" className="botao perigo" onClick={apagar}>Excluir exercício</button>}
      </div>
    </main>
  );
}
