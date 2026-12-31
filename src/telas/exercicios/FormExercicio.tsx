import { useRef, useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate } from 'react-router-dom';
import { ativos, banco, novoRegistro } from '../../dados/banco';
import { EQUIPAMENTOS, MUSCULOS, PADROES, REGIOES } from '../../formato';
import type { Equipamento, Exercicio, Id, Musculo, Padrao, RegiaoLimitacao, TipoRegistro } from '../../tipos';
import { buscar } from './busca';
import './exercicios.css';

const TIPOS: Record<TipoRegistro, string> = { 'carga-reps': 'Carga e repetições', reps: 'Só repetições', tempo: 'Tempo', 'carga-distancia': 'Carga e distância' };
const linhas = (s: string) => s.split('\n').map((l) => l.trim()).filter(Boolean);

function Marcar<T extends string>({ titulo, opcoes, valor, mudar, erro }: { titulo: string; opcoes: Record<T, string>; valor: T[]; mudar: (v: T[]) => void; erro?: string }) {
  return (
    <fieldset className="ex-grupo"><legend>{titulo}</legend>
      <div className="opcoes">{(Object.keys(opcoes) as T[]).map((k) => (
        <button type="button" key={k} className="opcao" aria-pressed={valor.includes(k)}
          onClick={() => mudar(valor.includes(k) ? valor.filter((v) => v !== k) : [...valor, k])}>{opcoes[k]}</button>))}
      </div>
      {erro && <p className="alerta pequeno" role="alert">{erro}</p>}
    </fieldset>
  );
}
function Area({ nome, rotulo }: { nome: string; rotulo: string }) {
  return <label className="campo"><span>{rotulo}</span><textarea name={nome} rows={3} /></label>;
}

export function FormExercicio() {
  const navegar = useNavigate();
  const lista = useLiveQuery(async () => buscar(ativos(await banco.exercicios.toArray()), ''));
  const [principais, setPrincipais] = useState<Musculo[]>([]);
  const [secundarios, setSecundarios] = useState<Musculo[]>([]);
  const [equipamentos, setEquipamentos] = useState<Equipamento[]>([]);
  const [exige, setExige] = useState<RegiaoLimitacao[]>([]);
  const [substitutos, setSubstitutos] = useState<Id[]>([]);
  const [tipo, setTipo] = useState<TipoRegistro>('carga-reps');
  const [erros, setErros] = useState<Record<string, string>>({});
  const salvando = useRef(false);

  async function salvar(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    if (salvando.current) return;
    const f = new FormData(ev.currentTarget);
    const t = (n: string) => String(f.get(n) ?? '').trim();
    const novos: Record<string, string> = {};
    if (!t('nome')) novos.nome = 'Informe o nome.';
    if (!t('padrao')) novos.padrao = 'Escolha o movimento.';
    if (!principais.length) novos.musculos = 'Marque pelo menos um músculo.';
    if (!equipamentos.length) novos.equipamentos = 'Marque o equipamento, ou "Sem equipamento".';
    const usaCarga = tipo === 'carga-reps' || tipo === 'carga-distancia';
    const textoInc = t('incremento').replace(',', '.');
    const incrementoKg = !usaCarga ? 0 : textoInc ? Number(textoInc) : 2.5;
    if (usaCarga && !(incrementoKg > 0 && incrementoKg <= 50)) novos.incremento = 'Use um número maior que 0, até 50.';
    setErros(novos);
    if (Object.keys(novos).length) return;
    salvando.current = true;
    const exercicio: Exercicio = {
      ...novoRegistro(), nome: t('nome'), nomeEn: t('nomeEn'), padrao: t('padrao') as Padrao,
      musculosPrincipais: principais, musculosSecundarios: secundarios.filter((m) => !principais.includes(m)),
      equipamentos, nivel: t('nivel') as Exercicio['nivel'], tipo, porLado: f.has('porLado'),
      posicaoInicial: t('posicaoInicial'), posicaoFinal: t('posicaoFinal'), passos: linhas(t('passos')),
      respiracao: t('respiracao'), amplitude: t('amplitude'), ajuste: t('ajuste'), erros: linhas(t('erros')),
      cuidados: t('cuidados'), exige, substitutos, incrementoKg, personalizado: true,
    };
    try {
      await banco.exercicios.add(exercicio);
      navegar(`/exercicios/${exercicio.id}`, { replace: true });
    } finally { salvando.current = false; }
  }
  const Erro = ({ campo }: { campo: string }) => erros[campo] ? <p className="alerta pequeno" role="alert">{erros[campo]}</p> : null;
  return (
    <main className="tela">
      <Link className="botao ex-voltar" to="/exercicios">Voltar</Link>
      <h1>Novo exercício</h1>
      <form className="ex-form" onSubmit={salvar} noValidate>
        <div><label className="campo"><span>Nome</span><input name="nome" /></label><Erro campo="nome" /></div>
        <div><label className="campo"><span>Movimento</span>
          <select name="padrao" defaultValue=""><option value="">Escolha</option>
            {Object.entries(PADROES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label><Erro campo="padrao" /></div>
        <label className="campo"><span>O que registrar em cada série</span>
          <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoRegistro)}>
            {Object.entries(TIPOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <Marcar titulo="Músculos principais" opcoes={MUSCULOS} valor={principais} mudar={setPrincipais} erro={erros.musculos} />
        <Marcar titulo="Equipamento necessário" opcoes={EQUIPAMENTOS} valor={equipamentos} erro={erros.equipamentos}
          mudar={(v) => setEquipamentos(v.includes('nenhum') && !equipamentos.includes('nenhum') ? ['nenhum'] : v.length > 1 ? v.filter((x) => x !== 'nenhum') : v)} />
        <p className="apagado pequeno">O restante é opcional.</p>
        <label className="campo"><span>Nome em inglês</span><input name="nomeEn" /></label>
        <label className="campo"><span>Nível</span>
          <select name="nivel"><option value="iniciante">Iniciante</option><option value="intermediario">Intermediário</option><option value="avancado">Avançado</option></select></label>
        <label className="ex-check"><input type="checkbox" name="porLado" />Contar cada lado separado</label>
        {(tipo === 'carga-reps' || tipo === 'carga-distancia') && <div>
          <label className="campo"><span>Aumento de carga em kg (vazio usa 2,5)</span><input name="incremento" inputMode="decimal" /></label><Erro campo="incremento" /></div>}
        <Marcar titulo="Também trabalha" opcoes={MUSCULOS} valor={secundarios} mudar={setSecundarios} />
        <Marcar titulo="Exige mais de" opcoes={REGIOES} valor={exige} mudar={setExige} />
        <Area nome="posicaoInicial" rotulo="Posição inicial" />
        <Area nome="posicaoFinal" rotulo="Posição final" />
        <Area nome="passos" rotulo="Passo a passo (um por linha)" />
        <Area nome="respiracao" rotulo="Respiração" />
        <Area nome="amplitude" rotulo="Amplitude" />
        <Area nome="ajuste" rotulo="Ajuste do equipamento" />
        <Area nome="erros" rotulo="Erros comuns (um por linha)" />
        <Area nome="cuidados" rotulo="Cuidados" />
        {!!lista?.length && <label className="campo"><span>Adicionar substituto</span>
          <select value="" onChange={(e) => e.target.value && setSubstitutos([...substitutos, e.target.value])}>
            <option value="">Escolha</option>
            {lista.filter((x) => !substitutos.includes(x.id)).map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></label>}
        {substitutos.length > 0 && <ul className="lista">{substitutos.map((s) => (
          <li key={s} className="linha"><span>{lista?.find((x) => x.id === s)?.nome}</span>
            <button type="button" className="botao" onClick={() => setSubstitutos(substitutos.filter((x) => x !== s))}>Tirar</button></li>))}</ul>}
        {Object.keys(erros).length > 0 && <p className="alerta" role="alert">Falta corrigir campos acima.</p>}
        <button className="botao principal largo">Salvar exercício</button>
      </form>
    </main>
  );
}
