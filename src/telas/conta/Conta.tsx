import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apagarDaNuvem, criarConta, entrar, ErroConta, pedirNovaSenha, sair, sincronizarAgora, trocarSenha, useConta, type Situacao } from '../../dados/conta';
import './conta.css';

type Modo = 'entrar' | 'criar' | 'esqueci';
const TITULOS: Record<Modo, string> = { entrar: 'Entrar', criar: 'Criar conta', esqueci: 'Nova senha' };
const SITUACOES: Record<Situacao, string> = {
  parada: 'Aguardando', sincronizando: 'Salvando na nuvem…', 'em-dia': 'Tudo salvo na nuvem', 'sem-internet': 'Sem conexão. Seus treinos continuam salvos aqui e sobem depois.',
  erro: 'A nuvem não respondeu. Seus treinos continuam salvos aqui.', 'outra-conta': 'Este aparelho tem dados de outra conta, então nada foi misturado.',
};
const mensagem = (e: unknown) => { if (!(e instanceof ErroConta)) console.error(e); return e instanceof ErroConta ? e.message : 'Não deu certo agora. Tente de novo.'; };

function useAcao() {
  const [ocupado, setOcupado] = useState(false), [erro, setErro] = useState(''), [aviso, setAviso] = useState('');
  const fazer = async (acao: () => Promise<string | void>) => {
    if (ocupado) return;
    setOcupado(true); setErro(''); setAviso('');
    try { setAviso((await acao()) ?? ''); } catch (e) { setErro(mensagem(e)); } finally { setOcupado(false); }
  };
  return { ocupado, fazer, limpar: () => { setErro(''); setAviso(''); }, retorno: <>{erro && <p className="alerta" role="alert">{erro}</p>}{aviso && <p className="painel" role="status">{aviso}</p>}</> };
}
function Senha({ rotulo, nova }: { rotulo: string; nova: boolean }) {
  const [ver, setVer] = useState(false);
  return (
    <div className="ct-senha"><label className="campo"><span>{rotulo}</span>
      <input name="senha" type={ver ? 'text' : 'password'} required minLength={nova ? 8 : undefined} autoComplete={nova ? 'new-password' : 'current-password'} autoCapitalize="none" autoCorrect="off" spellCheck={false} /></label>
      <button type="button" className="botao simples" aria-pressed={ver} onClick={() => setVer(!ver)}>{ver ? 'Esconder' : 'Mostrar'}</button></div>
  );
}
const campo = (ev: FormEvent<HTMLFormElement>, n: string) => String(new FormData(ev.currentTarget).get(n) ?? '');

export function Conta() {
  const conta = useConta(), navegar = useNavigate();
  if (conta.trocandoSenha) return <TrocarSenha />;
  if (conta.email) return <Conectado />;
  return <Acesso aoEntrar={() => navegar('/', { replace: true })} avisoLink={conta.avisoLink} />;
}
function Acesso({ aoEntrar, avisoLink }: { aoEntrar: () => void; avisoLink: string }) {
  const [modo, setModo] = useState<Modo>('entrar');
  const { ocupado, fazer, limpar, retorno } = useAcao();
  const ir = (m: Modo) => { limpar(); setModo(m); };
  const enviar = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const email = campo(ev, 'email').trim().toLowerCase(), senha = campo(ev, 'senha');
    void fazer(async () => {
      if (modo === 'entrar') { await entrar(email, senha); aoEntrar(); return; }
      if (modo === 'criar') { await criarConta(email, senha); return 'Enviamos um link para o seu e-mail. Abra o link para confirmar e depois volte aqui para entrar. Se não chegar, veja o spam.'; }
      await pedirNovaSenha(email); return 'Se este e-mail tiver conta, o link para criar outra senha chega em alguns minutos.';
    });
  };
  return (
    <main className="tela">
      <Link className="botao ct-voltar" to="/">Voltar</Link>
      <div><strong className="marca">APEX</strong><p className="lema">AD SUMMA PER DISCIPLINAM</p></div>
      <div><h1>{TITULOS[modo]}</h1><p className="apagado">{modo === 'esqueci' ? 'Enviamos um link para você criar outra senha.' : 'Seus treinos ficam salvos na nuvem e aparecem em qualquer aparelho seu.'}</p></div>
      {avisoLink && <p className="painel" role="status">{avisoLink}</p>}
      <form className="ct-form" onSubmit={enviar} key={modo}>
        <label className="campo"><span>E-mail</span><input name="email" type="email" required autoComplete="email" autoCapitalize="none" inputMode="email" /></label>
        {modo !== 'esqueci' && <Senha rotulo={modo === 'criar' ? 'Crie uma senha, com 8 caracteres ou mais' : 'Senha'} nova={modo === 'criar'} />}
        {retorno}
        <button className="botao principal largo" disabled={ocupado}>{ocupado ? 'Aguarde…' : { entrar: 'Entrar', criar: 'Criar conta', esqueci: 'Enviar link' }[modo]}</button>
      </form>
      <div className="ct-trocas">
        {modo !== 'entrar' && <button className="botao simples" onClick={() => ir('entrar')}>Já tenho conta</button>}
        {modo !== 'criar' && <button className="botao simples" onClick={() => ir('criar')}>Criar conta</button>}
        {modo !== 'esqueci' && <button className="botao simples" onClick={() => ir('esqueci')}>Esqueci minha senha</button>}
      </div>
      {modo === 'criar' && <p className="apagado pequeno">Sobem para a nuvem: seu nome, fichas, treinos, versículos guardados e o que você marcou no Perfil, inclusive cuidados com músculos e articulações. Só a sua conta consegue ler.</p>}
    </main>
  );
}
function TrocarSenha() {
  const { ocupado, fazer, retorno } = useAcao();
  return (
    <main className="tela"><div><h1>Crie outra senha</h1><p className="apagado">Depois, use a senha nova para entrar no app.</p></div>
      <form className="ct-form" onSubmit={(ev) => { ev.preventDefault(); const s = campo(ev, 'senha'); void fazer(() => trocarSenha(s)); }}>
        <Senha rotulo="Senha nova, com 8 caracteres ou mais" nova />{retorno}
        <button className="botao principal largo" disabled={ocupado}>Salvar senha</button></form></main>
  );
}
function Conectado() {
  const { email, situacao, ultima } = useConta(), { ocupado, fazer, retorno } = useAcao();
  return (
    <main className="tela">
      <Link className="botao ct-voltar" to="/perfil">Voltar</Link>
      <h1>Sua conta</h1>
      <section className="painel ct-form"><div><p className="apagado pequeno">Conectado como</p><p className="ct-email">{email}</p></div>
        <p role="status" className={situacao === 'erro' || situacao === 'outra-conta' ? 'alerta' : 'bronze'}>{SITUACOES[situacao]}{situacao === 'em-dia' && ultima && `, às ${new Date(ultima).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`}</p>
        <button className="botao" disabled={situacao === 'sincronizando'} onClick={() => void sincronizarAgora()}>Sincronizar agora</button></section>
      {retorno}
      <section className="painel ct-form"><h2>Sair</h2>
        <button className="botao" disabled={ocupado} onClick={() => fazer(() => sair(false))}>Sair e manter os treinos aqui</button>
        {situacao !== 'outra-conta' && <button className="botao" disabled={ocupado} onClick={() => { if (confirm('Sair e tirar os treinos deste aparelho? Eles continuam na nuvem.')) void fazer(() => sair(true)); }}>Sair e tirar deste aparelho</button>}</section>
      <section className="painel ct-form"><h2>Apagar da nuvem</h2><p className="apagado pequeno">Apaga todos os seus dados da nuvem e sai da conta. O que está neste aparelho continua aqui.</p>
        <button className="botao simples perigo ct-voltar" disabled={ocupado} onClick={() => { if (confirm('Apagar todos os seus dados da nuvem? Não dá para desfazer.')) void fazer(apagarDaNuvem); }}>Apagar meus dados da nuvem</button></section>
    </main>
  );
}
