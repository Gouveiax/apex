import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router-dom';
import { ativos, banco, PERFIL_ID } from '../../dados/banco';
import { ajustarFicha, conflitosDaFicha, itensDaFicha, musculosDeAtencao } from '../../dados/fichas';
import { MUSCULOS } from '../../formato';
import type { Id } from '../../tipos';

const lista = (l: string[]) => new Intl.ListFormat('pt-BR').format(l);
/** Compara a ficha com o perfil de agora, a cada treino. */
export function Cuidados({ fichaId }: { fichaId: Id }) {
  const [feito, setFeito] = useState('');
  const dados = useLiveQuery(async () => {
    const [conflitos, itens, perfil] = await Promise.all([conflitosDaFicha(fichaId), itensDaFicha(fichaId), banco.perfil.get(PERFIL_ID)]);
    const exercicios = ativos((await banco.exercicios.bulkGet(itens.map((i) => i.exercicioId))).filter((e) => !!e));
    return { conflitos, atencao: exercicios.flatMap((e) => { const m = musculosDeAtencao(e, perfil); return m.length ? [{ e, m }] : []; }) };
  }, [fichaId]);
  if (!dados) return null;
  const { conflitos, atencao } = dados;
  const ajustar = async () => {
    const r = await ajustarFicha(fichaId);
    setFeito([r.trocas.map((t) => `${t.para} entrou no lugar de ${t.de}.`).join(' '), r.semSubstituto.length ? `Sem substituto para ${lista(r.semSubstituto)}: pule no treino ou tire da ficha.` : ''].filter(Boolean).join(' '));
  };
  return (
    <>
      {feito && <p className="painel" role="status">{feito}</p>}
      {conflitos.length > 0 && <section className="painel cuidado"><h2 className="alerta">{conflitos.length === 1 ? '1 exercício não combina' : `${conflitos.length} exercícios não combinam`} com seu perfil</h2>
        <p className="pequeno">{conflitos.map((c) => `${c.exercicio.nome} (${c.problema === 'limitação' ? 'força uma limitação sua' : 'falta equipamento'})`).join(', ')}.</p>
        {!feito && <button className="botao" onClick={ajustar}>Trocar na ficha</button>}</section>}
      {atencao.length > 0 && <section className="painel cuidado"><h2 className="bronze">Cuidado com {lista([...new Set(atencao.flatMap((a) => a.m))].map((m) => MUSCULOS[m].toLowerCase()))}</h2>
        <p className="pequeno">{atencao.map(({ e }, n) => <span key={e.id}>{n > 0 && ', '}<Link to={`/exercicios/${e.id}`}>{e.nome}</Link></span>)}: comece leve e pare se sentir dor ou fisgada.</p></section>}
    </>
  );
}
