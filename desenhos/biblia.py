"""Tira da Bíblia Livre (textos/f4, versão n4: texto crítico) os versículos pedidos.
Uso: python3 desenhos/biblia.py <pasta textos/f4> ID [ID...]   com ID = MAT.6.34 ou PSA.121.1-2"""
import glob, re, sys
def carregar(raiz):
    v = {}
    for p in glob.glob(f'{raiz}/geral/*.txt') + glob.glob(f'{raiz}/n4/*.txt'):
        t = open(p, encoding='utf-8-sig').read()
        m = re.search(r'\\ubs-code\s+(\w+)', t)
        if not m: continue
        for ref, corpo in re.findall(r'\\v (\S+)\n(.*?)(?=\n\\v |\Z)', t, re.S):
            _, c, n = ref.rsplit('.', 2); v[f'{m[1]}.{c}.{n}'] = limpar(corpo)
    return v
def limpar(s):
    # Notas e títulos saem; palavras acrescentadas pelo tradutor ficam.
    s = re.sub(r'\\(fn|key|ref|psalm-title)\b.*?\\\*\1\b', ' ', s, flags=re.S)
    s = re.sub(r'\\\*?[\w-]+', ' ', s)
    return re.sub(r'\s+([,.;:!?”’])', r'\1', re.sub(r'\s+', ' ', s)).strip()
if __name__ == '__main__':
    v = carregar(sys.argv[1])
    for i in sys.argv[2:]: print(i, '|', v.get(i, '???'))
