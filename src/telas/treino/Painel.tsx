import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { banco, PERFIL_ID } from '../../dados/banco';
import { musculosDeAtencao } from '../../dados/fichas';
import { Anilhas } from './Anilhas';
import { useLiveQuery } from 'dexie-react-hooks';
import { campoValor, concluirSerie, encerrarDescanso, historicoDoExercicio, registrarFimDoExercicio, usaCarga, usaRir, validasDoItem, type DadosSerie, type ItemComSugestao } from '../../dados/treinos';
import { dataCurta, MUSCULOS, relogio, UNIDADE } from '../../formato';
import type { Exercicio, Serie, TipoRegistro, Treino } from '../../tipos';
import { descrever, escreverNumero, gravarLocal, lerLocal, lerNumero, useAgora, type Rascunho } from './apoio';
import { Ajuste, Reserva } from './Campos';

type Gravar = (acao: () => Promise<unknown>, principal?: boolean) => Promise<boolean>;
export const nomeValor = (tipo: TipoRegistro, porLado: boolean) =>
  `${{ 'carga-reps': 'repetições', reps: 'repetições', tempo: 'segundos', 'carga-distancia': 'metros' }[tipo]}${porLado ? ' por lado' : ''}`;
export const passoValor = (tipo: TipoRegistro) => (usaRir(tipo) ? 1 : 5);
export const passoCarga = (e: Exercicio) => e.incrementoKg || 2.5;
/** Muda a cada série feita ou desfeita: cada série tem o próprio rascunho. */
export const chaveRascunho = (item: ItemComSugestao, exercicioId: string, ultima: Serie | undefined) => `${item.id}:${exercicioId}:${ultima?.id ?? 'inicio'}`;

interface Props {
  treino: Treino; item: ItemComSugestao; exercicio: Exercicio; doItem: Serie[]; gravar: Gravar; setErro: (e: string) => void;
  chave: string; descanso: ReactNode; aviso: ReactNode; feitas: ReactNode; trocar: () => void;
}
/** Registro de uma série. O pai remonta este componente a cada `chave`. */
export function Painel({ treino, item, exercicio, doItem, gravar, setErro, chave, descanso, aviso, feitas, trocar }: Props) {
  const { tipo, porLado } = exercicio, campo = campoValor(tipo), { sugestao } = item;
  const validas = validasDoItem(doItem, item.id);
  const [r, setR] = useState<Rascunho>(() => {
    const anterior = validas.at(-1);
    return lerLocal<Rascunho>(treino.id, chave) ?? {
      carga: escreverNumero(anterior ? anterior.cargaKg : sugestao?.cargaKg ?? null),
      valor: escreverNumero(anterior ? anterior[campo] : sugestao?.valor ?? item.alvoMin),
      rir: null, aquecimento: false, cronometro: null,
    };
  });
  const mudar = (m: Partial<Rascunho>) => { const novo = { ...r, ...m }; setR(novo); gravarLocal(treino.id, chave, novo); setErro(''); };
  const agora = useAgora(r.cronometro !== null);
  const corridos = r.cronometro === null ? 0 : Math.min(3600, Math.max(0, Math.floor((agora - r.cronometro) / 1000)));
  const parado = () => Math.min(3600, Math.max(1, Math.round((Date.now() - r.cronometro!) / 1000)));
  const atencao = musculosDeAtencao(exercicio, useLiveQuery(() => banco.perfil.get(PERFIL_ID)));
  const ultima = useLiveQuery(async () => (await historicoDoExercicio(exercicio.id, treino))[0] ?? null, [exercicio.id, treino.id]);

  const concluir = () => {
    const cargaKg = usaCarga(tipo) ? lerNumero(r.carga) : null;
    const valor = r.cronometro !== null ? parado() : lerNumero(r.valor, tipo === 'carga-distancia' ? 1 : 0);
    if (usaCarga(tipo) && cargaKg === null) return setErro('Informe a carga em kg. Use 0 se for sem peso.');
    if (!valor) return setErro(`Informe ${nomeValor(tipo, porLado)}.`);
    const dados: DadosSerie = { aquecimento: r.aquecimento, rir: r.rir, cargaKg, reps: null, segundos: null, metros: null, [campo]: valor };
    void gravar(() => concluirSerie(treino.id, item.id, dados), true);
  };
  const alternarCronometro = () => {
    if (r.cronometro !== null) return mudar({ cronometro: null, valor: String(parado()) });
    mudar({ cronometro: Date.now() });
    if (treino.descansoInicio) void gravar(() => encerrarDescanso(treino.id));
  };
  // Depois da primeira série o motivo já foi lido: desce para o RIR caber na tela junto do descanso.
  const motivo = sugestao && <p className={`pequeno ${sugestao.acao === 'dor' ? 'alerta' : 'apagado'}`}>{sugestao.motivo}</p>;
  const faixa = item.alvoMin === item.alvoMax ? item.alvoMin : `${item.alvoMin} a ${item.alvoMax}`;
  return (
    <>
      <div className="corpo">
        <div className="nome-ex"><h1>{exercicio.nome}</h1><Link className="botao simples" to={`/exercicios/${exercicio.id}`}>Como fazer</Link></div>
        <div className="serie-atual">
          <p><strong className="numero">{r.aquecimento ? 'Aquecimento' : `Série ${validas.length + 1} de ${item.series}`}</strong><br /><span className="apagado">{faixa} {UNIDADE[tipo]}{porLado && ' por lado'}</span></p>
          <button className="opcao" aria-pressed={r.aquecimento} onClick={() => mudar({ aquecimento: !r.aquecimento, rir: null })}>Aquecimento</button>
        </div>
        {feitas}
        <div className="contexto pequeno">
          {!validas.length && atencao.length > 0 && <p className="bronze"><strong>Cuidado com {atencao.map((m) => MUSCULOS[m].toLowerCase()).join(' e ')}: comece leve e pare se sentir dor ou fisgada.</strong></p>}
          {ultima && <p><span className="apagado">Última vez, {dataCurta(ultima.data)}: </span><span className="numero">{descrever(ultima.series, tipo)}</span></p>}
          {!validas.length && motivo}
          {!validas.length && sugestao?.sugerirAlternativa && <button className="botao" onClick={trocar}>Ver alternativas</button>}
        </div>
        {usaCarga(tipo) && <Ajuste rotulo="kg" nome="carga" valor={r.carga} passo={passoCarga(exercicio)} casas={2} minimo={0} mudar={(carga) => mudar({ carga })} />}
        {tipo === 'carga-reps' && exercicio.equipamentos.includes('barra') && <Anilhas carga={lerNumero(r.carga)} />}
        {r.cronometro === null
          ? <Ajuste rotulo={nomeValor(tipo, porLado)} nome={nomeValor(tipo, false)} valor={r.valor} passo={passoValor(tipo)} casas={tipo === 'carga-distancia' ? 1 : 0} minimo={1} mudar={(valor) => mudar({ valor })} />
          : <p className="cronometro numero" role="timer" aria-label="Tempo da série">{relogio(corridos)}</p>}
        {tipo === 'tempo' && <button className="botao largo" onClick={alternarCronometro}>{r.cronometro === null ? 'Iniciar cronômetro' : 'Parar cronômetro'}</button>}
        {usaRir(tipo) && <Reserva valor={r.rir} desligado={r.aquecimento} mudar={(rir) => mudar({ rir })} />}
        {validas.length > 0 && motivo}
      </div>
      <div className="rodape">
        {aviso}
        {descanso}
        <button className="botao principal largo grande" onClick={concluir}>{r.cronometro !== null ? 'Parar e concluir' : r.aquecimento ? 'Concluir aquecimento' : 'Concluir série'}</button>
      </div>
    </>
  );
}

export function FimDoExercicio({ treino, item, exercicio, gravar, avancar, descanso, aviso, feitas }: Omit<Props, 'doItem' | 'setErro' | 'chave' | 'trocar'> & { avancar: () => void }) {
  const guardar = (m: Partial<Pick<ItemComSugestao, 'tecnica' | 'dor'>>) => void gravar(() => registrarFimDoExercicio(treino.id, item.id, m, false));
  const faltam = treino.itens.some((i) => i.id !== item.id && i.situacao === 'pendente');
  return (
    <>
      <div className="corpo">
        <div><p className="apagado">Séries feitas</p><h1>{exercicio.nome}</h1></div>
        <div className="pergunta" role="group" aria-label="Como foi a técnica?"><h2>Como foi a técnica?</h2>
          <div>{(['boa', 'regular', 'ruim'] as const).map((t) => <button key={t} className="opcao" aria-pressed={item.tecnica === t} onClick={() => guardar({ tecnica: t })}>{t[0].toUpperCase() + t.slice(1)}</button>)}</div>
        </div>
        <div className="pergunta" role="group" aria-label="Sentiu dor?"><h2>Sentiu dor?</h2>
          <div>{([false, true] as const).map((d) => <button key={String(d)} className="opcao" aria-pressed={item.dor === d} onClick={() => guardar({ dor: d })}>{d ? 'Sim' : 'Não'}</button>)}</div>
        </div>
        {item.dor && <div className="alerta" role="alert">
          <p><strong>Dor no peito, falta de ar anormal, tontura ou desmaio: pare o treino e procure atendimento de urgência. No Brasil, ligue 192.</strong></p>
          <p><strong>Não insista neste exercício hoje.</strong> Dor forte, que persiste ou piora pede avaliação profissional.</p>
        </div>}
        {(item.tecnica === null || item.dor === null) && <p className="apagado pequeno">Pode deixar sem resposta, mas aí a carga não sobe na próxima vez.</p>}
        {feitas}
      </div>
      <div className="rodape">
        {aviso}
        {!item.dor && descanso}
        <button className="botao principal largo grande" onClick={async () => { if (await gravar(() => registrarFimDoExercicio(treino.id, item.id, {}), true)) avancar(); }}>{faltam ? 'Próximo exercício' : 'Encerrar exercício'}</button>
      </div>
    </>
  );
}
