import Dexie from 'dexie';
import { useSyncExternalStore } from 'react';
import { createClient, type Session } from '@supabase/supabase-js';
import { banco } from './banco';
import { iniciarDados } from './iniciar';
import { desvincular, OutraConta, sincronizar, vincular, type LinhaNuvem, type Nuvem } from './sincronia';

/** Lido antes de criar o cliente, que limpa o endereço logo ao abrir. */
const LINK = new URLSearchParams(location.hash.slice(1));

// Chave pública por natureza: quem protege os dados são as regras do banco (nuvem/esquema.sql).
const cliente = createClient('https://ctxxbgnzsoarepsdlate.supabase.co', 'sb_publishable_qDLvBzK-UIqaWz3s3Qw32A__x1RCM-z', {
  // O link do e-mail abre no Safari, fora do app instalado: o fluxo não pode depender de algo guardado aqui.
  auth: { flowType: 'implicit', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'apex-conta' },
});
const nuvem: Nuvem = {
  async baixar(cursor, limite) {
    const { data, error } = await cliente.from('registros').select('tabela,id,dados,versao').gt('versao', cursor).order('versao').limit(limite);
    if (error) throw error;
    return data as LinhaNuvem[];
  },
  async enviar(linhas) {
    const { error } = await cliente.from('registros').upsert(linhas.map((l) => ({ ...l, atualizado_em: l.dados.atualizadoEm })), { onConflict: 'user_id,tabela,id' });
    if (error) throw error;
  },
};

export type Situacao = 'parada' | 'sincronizando' | 'em-dia' | 'sem-internet' | 'erro' | 'outra-conta';
interface Estado { pronta: boolean; email: string | null; situacao: Situacao; ultima: number | null; trocandoSenha: boolean; avisoLink: string }
let estado: Estado = { pronta: false, email: null, situacao: 'parada', ultima: null, trocandoSenha: false, avisoLink: '' };
const ouvintes = new Set<() => void>();
const mudar = (m: Partial<Estado>) => { estado = { ...estado, ...m }; ouvintes.forEach((f) => f()); };
export const useConta = () => useSyncExternalStore((f) => { ouvintes.add(f); return () => ouvintes.delete(f); }, () => estado);

let sessao: Session | null = null, rodando: Promise<void> | null = null, denovo = false, espera: ReturnType<typeof setTimeout> | undefined;
/** Uma sincronização por vez; pedidos feitos no meio rodam logo depois. */
export function sincronizarAgora(): Promise<void> {
  if (rodando) { denovo = true; return rodando; }
  rodando = (async () => {
    do {
      denovo = false;
      if (!sessao) return;
      if (!navigator.onLine) return mudar({ situacao: 'sem-internet' });
      const conta = sessao.user.id;
      mudar({ situacao: 'sincronizando' });
      try {
        const passo = async () => { await vincular(conta, nuvem); await sincronizar(conta, nuvem); };
        await (navigator.locks ? navigator.locks.request('apex-sincronia', passo) : passo());
        mudar({ situacao: 'em-dia', ultima: Date.now() });
      } catch (e) {
        if (e instanceof OutraConta) { mudar({ situacao: sessao ? 'outra-conta' : 'parada' }); return; }
        console.warn('Sincronização', e);
        mudar({ situacao: semRede(e) ? 'sem-internet' : 'erro' });
        return;
      }
    } while (denovo);
  })().finally(() => { rodando = null; });
  return rodando;
}
const agendar = (ms: number) => { if (!sessao) return; clearTimeout(espera); espera = setTimeout(() => void sincronizarAgora(), ms); };
const semRede = (e: unknown) => !navigator.onLine || /fetch|network|load failed|timeout/i.test(String((e as { message?: string })?.message ?? e));

export function iniciarConta(): void {
  // O aviso do cliente pode sair antes de o app estar ouvindo; o link lido no começo garante.
  let recuperando = LINK.get('type') === 'recovery' && !!LINK.get('access_token');
  if (LINK.get('error_code')) {
    mudar({ avisoLink: LINK.get('error_code') === 'otp_expired' ? 'Este link já foi usado ou venceu. Peça outro.' : 'O link não funcionou. Peça outro.' });
    history.replaceState(history.state, '', location.pathname);
  } else if (LINK.get('type') === 'signup') mudar({ avisoLink: 'E-mail confirmado. Se você usa o APEX instalado, volte ao app e entre com sua senha.' });
  cliente.auth.onAuthStateChange((evento, s) => {
    sessao = s;
    const trocar = evento === 'PASSWORD_RECOVERY' || (recuperando && !!s);
    if (trocar) recuperando = false;
    mudar({ pronta: true, email: s?.user.email ?? null, ...(trocar ? { trocandoSenha: true } : {}), ...(s ? {} : { situacao: 'parada' as const }) });
    // Fora do aviso: chamar o Supabase aqui dentro trava a biblioteca.
    if (evento !== 'TOKEN_REFRESHED') agendar(0);
  });
  Dexie.on('storagemutated', () => agendar(4000));
  addEventListener('online', () => agendar(500));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') agendar(300); else if (sessao) void sincronizarAgora(); });
}

const RETORNO = () => location.origin + import.meta.env.BASE_URL;
export class ErroConta extends Error {}
function traduzir(e: { message: string; code?: string; status?: number }): ErroConta {
  const c = e.code ?? '', m = e.message;
  if (c === 'invalid_credentials') return new ErroConta('E-mail ou senha incorretos.');
  if (c === 'email_not_confirmed') return new ErroConta('Falta confirmar o e-mail. Abra o link que enviamos para você.');
  if (c === 'weak_password') return new ErroConta('Senha fraca. Use pelo menos 8 caracteres, sem ser uma senha comum.');
  if (c === 'same_password') return new ErroConta('Essa já é a sua senha. Escolha outra.');
  if (/rate_limit/.test(c) || e.status === 429) return new ErroConta('Muitas tentativas em pouco tempo. Espere cerca de uma hora e tente de novo.');
  if (/database error|cadastro fechado/i.test(m)) return new ErroConta('O cadastro está fechado para este e-mail.');
  if (c === 'email_address_not_authorized') return new ErroConta('Não foi possível enviar mensagem para este e-mail.');
  if (semRede(e)) return new ErroConta('Sem conexão com a nuvem. Confira a internet e tente de novo.');
  return new ErroConta('Não deu certo agora. Tente de novo em alguns minutos.');
}
const conferir = <T extends { error: { message: string } | null }>(r: T): T => { if (r.error) { console.warn('Conta', r.error); throw traduzir(r.error); } return r; };

export async function entrar(email: string, senha: string): Promise<void> {
  const { data } = conferir(await cliente.auth.signInWithPassword({ email, password: senha }));
  sessao = data.session; mudar({ email: data.user?.email ?? email, avisoLink: '' });
  await sincronizarAgora();
}
export const criarConta = async (email: string, senha: string) => { conferir(await cliente.auth.signUp({ email, password: senha, options: { emailRedirectTo: RETORNO() } })); };
export const pedirNovaSenha = async (email: string) => { conferir(await cliente.auth.resetPasswordForEmail(email, { redirectTo: RETORNO() })); };
export const trocarSenha = async (senha: string) => { conferir(await cliente.auth.updateUser({ password: senha })); mudar({ trocandoSenha: false }); };

/** `apagar` só depois de tudo ter subido: sem isso, o que falta enviar se perderia. */
export async function sair(apagar: boolean): Promise<void> {
  if (apagar) {
    await sincronizarAgora();
    if (estado.situacao !== 'em-dia') throw new ErroConta('Há dados que ainda não subiram. Conecte à internet e tente de novo.');
  }
  clearTimeout(espera); sessao = null;
  await cliente.auth.signOut({ scope: 'local' });
  await desvincular(apagar);
  if (apagar) await iniciarDados();
  mudar({ email: null, situacao: 'parada', ultima: null });
}
/** Os dados deste aparelho ficam. */
export async function apagarDaNuvem(): Promise<void> {
  if (!sessao) return;
  const conta = sessao.user.id;
  clearTimeout(espera); sessao = null; await rodando;
  conferir(await cliente.from('registros').delete().eq('user_id', conta));
  await banco.transaction('rw', banco.marcas, banco.vinculo, async () => { await banco.marcas.clear(); await banco.vinculo.clear(); });
  await cliente.auth.signOut({ scope: 'local' });
  mudar({ email: null, situacao: 'parada', ultima: null });
}
