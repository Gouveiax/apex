import { useCallback, useEffect, useRef, useState } from 'react';
import { ErroTreino, campoValor, usaCarga } from '../../dados/treinos';
import { kg, UNIDADE } from '../../formato';
import type { Id, Serie, TipoRegistro } from '../../tipos';

export type Medidas = Pick<Serie, 'cargaKg' | 'reps' | 'segundos' | 'metros'>;
/** Aceita vírgula ou ponto. Texto vazio ou inválido vira null, nunca zero. */
export function lerNumero(texto: string, casas = 2): number | null {
  const limpo = texto.trim().replace(',', '.');
  return new RegExp(casas ? `^\\d{1,4}(\\.\\d{0,${casas}})?$` : '^\\d{1,4}$').test(limpo) ? Number(limpo) : null;
}
export const escreverNumero = (n: number | null) => (n === null ? '' : String(Math.round(n * 100) / 100).replace('.', ','));

/** "40 kg × 10, 10, 9" quando a carga é a mesma; senão, série a série. */
export function descrever(series: Medidas[], tipo: TipoRegistro): string {
  const un = tipo === 'carga-reps' ? '' : ` ${UNIDADE[tipo]}`, valor = (s: Medidas) => s[campoValor(tipo)] ?? 0;
  if (!usaCarga(tipo)) return `${series.map(valor).join(', ')}${un}`;
  const mesma = series.every((s) => s.cargaKg === series[0].cargaKg);
  return mesma ? `${kg(series[0].cargaKg ?? 0)} × ${series.map(valor).join(', ')}${un}` : series.map((s) => `${kg(s.cargaKg ?? 0)} × ${valor(s)}${un}`).join(' · ');
}

// ---- Rascunho: só conveniência, por isso falhas de armazenamento são ignoradas ----
export interface Rascunho { carga: string; valor: string; rir: Serie['rir']; aquecimento: boolean; cronometro: number | null }
const prefixo = (treinoId: Id) => `treino:${treinoId}:`;
export function lerLocal<T>(treinoId: Id, chave: string): T | null {
  try { return JSON.parse(localStorage.getItem(prefixo(treinoId) + chave) ?? 'null') as T | null; } catch { return null; }
}
export function gravarLocal(treinoId: Id, chave: string, valor: unknown) {
  try { localStorage.setItem(prefixo(treinoId) + chave, JSON.stringify(valor)); } catch { /* sem espaço ou bloqueado */ }
}
export function limparLocal(treinoId: Id) {
  try { for (const k of Object.keys(localStorage)) if (k.startsWith(prefixo(treinoId))) localStorage.removeItem(k); } catch { /* bloqueado */ }
}

/** Executa uma gravação por vez. Em caso de falha, mostra o erro e devolve false. */
export function useGravar() {
  const [erro, setErro] = useState('');
  const ocupado = useRef(false), ultimaPrincipal = useRef(0);
  const gravar = useCallback(async (acao: () => Promise<unknown>, principal = false): Promise<boolean> => {
    // O botão grande muda de função ao ser tocado: um toque duplo não pode valer por dois.
    if (ocupado.current || (principal && Date.now() - ultimaPrincipal.current < 700)) return false;
    ocupado.current = true;
    try {
      await acao();
      if (principal) ultimaPrincipal.current = Date.now();
      setErro('');
      return true;
    } catch (e) {
      console.error(e);
      setErro(e instanceof ErroTreino ? e.message : 'Não foi possível salvar. Nada foi registrado; tente de novo.');
      return false;
    } finally { ocupado.current = false; }
  }, []);
  return { erro, setErro, gravar };
}

/** Hora atual, atualizada enquanto `ligado` e ao voltar para o app. */
export function useAgora(ligado: boolean): number {
  const [agora, setAgora] = useState(Date.now);
  useEffect(() => {
    if (!ligado) return;
    const bater = () => setAgora(Date.now());
    bater();
    const t = setInterval(bater, 250);
    document.addEventListener('visibilitychange', bater);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', bater); };
  }, [ligado]);
  return agora;
}

/** Mantém a tela acesa quando o aparelho permite; o sistema solta ao sair do app. */
export function useTelaAcesa(ligado: boolean) {
  useEffect(() => {
    if (!ligado) return;
    let trava: WakeLockSentinel | null = null, ativo = true;
    const pedir = async () => {
      if (document.visibilityState !== 'visible' || (trava && !trava.released)) return;
      try {
        const nova = await navigator.wakeLock.request('screen');
        if (ativo) trava = nova; else void nova.release();
      } catch { /* sem suporte ou bateria fraca */ }
    };
    void pedir();
    document.addEventListener('visibilitychange', pedir);
    return () => { ativo = false; document.removeEventListener('visibilitychange', pedir); void trava?.release().catch(() => {}); };
  }, [ligado]);
}
