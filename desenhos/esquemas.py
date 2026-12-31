"""Esquemas próprios do APEX para exercícios sem desenho livre correto.
Uso: python3 desenhos/esquemas.py  -> grava em public/exercicios/. As medidas do corpo são fixas."""
import math, os
DEST = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'exercicios')
FUNDO = '#161815'
COXA, CANELA, BRACO, ANTE = 105, 95, 78, 77

def cap(pts, w=26):
    d = 'M' + 'L'.join(f'{x:.0f} {y:.0f}' for x, y in pts)
    a = 'fill="none" stroke-linecap="round" stroke-linejoin="round"'
    return f'<path d="{d}" {a} stroke="#fff" stroke-width="{w+7}"/><path d="{d}" {a} stroke="{FUNDO}" stroke-width="{w}"/>'
def lin(x1, y1, x2, y2, w=5, extra=''): return f'<path d="M{x1:.0f} {y1:.0f}L{x2:.0f} {y2:.0f}" stroke="#fff" stroke-width="{w}" stroke-linecap="round" fill="none" {extra}/>'
def cir(x, y, r, w=4, cheio=False): return f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{r}" fill="{"#fff" if cheio else FUNDO}" stroke="#fff" stroke-width="{w}"/>'
def ret(x, y, l, a, r=5): return f'<rect x="{x}" y="{y}" width="{l}" height="{a}" rx="{r}" fill="{FUNDO}" stroke="#fff" stroke-width="4"/>'
def seta(d): return f'<path d="{d}" fill="none" stroke="#d8ad60" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 12"/>'
def ponta(x, y, ang): 
    a = math.radians(ang); p = [(x, y)] + [(x - 18*math.cos(a+s), y - 18*math.sin(a+s)) for s in (.5, -.5)]
    return '<path d="M' + 'L'.join(f'{i:.0f} {j:.0f}' for i, j in p) + 'Z" fill="#d8ad60"/>'
def dobra(a, b, l1, l2, lado):
    dx, dy = b[0]-a[0], b[1]-a[1]; d = math.hypot(dx, dy)
    assert d <= l1+l2+3, (a, b, d); d2 = min(d, l1+l2-.01)
    c = (l1*l1-l2*l2+d2*d2)/(2*d2); h = math.sqrt(max(0, l1*l1-c*c))
    return (a[0]+dx/d*c-dy/d*h*lado, a[1]+dy/d*c+dx/d*h*lado)
def perna(q, t, lado=-1, pe=(42, 6), w=30):
    j = dobra(q, t, COXA, CANELA, lado); return cap([t, (t[0]+pe[0], t[1]+pe[1])], 16) + cap([q, j, t], w)
def braco(o, m, lado=1, w=22): return cap([o, dobra(o, m, BRACO, ANTE, lado), m], w)
def tronco(q, o, w=54): return cap([q, o], w)
def cabeca(q, o, sobe=0):
    d = math.hypot(o[0]-q[0], o[1]-q[1]); u = ((o[0]-q[0])/d, (o[1]-q[1])/d)
    return cir(o[0]+u[0]*62+4, o[1]+u[1]*62-sobe, 27)
CHAO = lin(20, 476, 492, 476, 3, 'opacity=".5"')

def terra(q, o, m, sobe): 
    t = (240, 455); return CHAO + cir(m[0], m[1], 45) + cabeca(q, o, sobe) + tronco(q, o) + perna(q, t) + braco(o, m, 1) + cir(*m, 9, 4, True)
def tornozelo(q, o, joelho):
    return CHAO + lin(408, 30, 408, 476, 6) + perna(q, (185, 440), -1, (36, 24)) + cabeca(q, o) + tronco(q, o) + cap([(335, 455), (377, 461)], 16) + cap([q, joelho, (335, 455)], 30) + braco(o, (396, 205), 1)
def treno(q, o, t1, t2):
    return CHAO + ret(392, 455, 112, 16) + lin(440, 452, 440, 225, 9) + ret(462, 400, 14, 54) + ret(480, 400, 14, 54) + perna(q, t2, -1) + cabeca(q, o) + tronco(q, o) + perna(q, t1, -1, (34, 26)) + braco(o, (436, 265), 1)
def abracado(t1, t2):
    q, o = (235, 262), (235, 142)
    return CHAO + perna(q, t2, -1, (36, 22)) + cabeca(q, o) + tronco(q, o) + perna(q, t1) + ret(272, 158, 46, 20) + ret(285, 178, 20, 62) + ret(272, 240, 46, 20) + braco(o, (314, 208), 1)
def umlado(p1, p2):
    o = 142; f = CHAO + cap([(228, 262), (222, 360), p1], 32) + cap([(272, 262), (278, 360), p2], 32)
    f += cap([(188, o+4), (172, 220), (166, 292)], 24) + cap([(312, o+4), (328, 220), (334, 292)], 24)
    f += cir(250, 78, 28) + f'<path d="M190 128Q250 112 310 128L282 272H218Z" fill="{FUNDO}" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>'
    return f + ret(318, 296, 32, 12) + ret(306, 280, 14, 44) + ret(348, 280, 14, 44) + seta('M150 118H350')
def equilibrio(alto):
    q, o, t = (240, 260), (240, 140), (240, 455)
    f = CHAO + lin(440, 30, 440, 476, 6)
    f += cap([q, dobra(q, (268, 385) if alto else (246, 455), COXA, CANELA, -1), (268, 385) if alto else (246, 455)], 30) + (cap([(268, 385), (306, 398)], 16) if alto else cap([(246, 455), (292, 461)], 16))
    return f + cabeca(q, o) + tronco(q, o) + perna(q, t) + braco(o, (258, 288), 1)
def rotacao(aberto):
    q, o = (300, 215), (180, 215)
    f = ret(30, 40, 452, 420, 14).replace('stroke="#fff"', 'stroke="#fff" opacity=".45"') + cir(116, 215, 27) + cap([o, (182, 293), (184, 368)], 22) + cap([q, (312, 319), (406, 325), (412, 350)], 32) + tronco(q, o)
    f += cap([o, (170, 138), (164, 66)], 22) if aberto else cap([o, (196, 292), (204, 366)], 22)
    return f + (seta('M236 372Q330 215 206 84') + ponta(196, 72, 222) if aberto else '')
def pallof(longe):
    m = (240, 385) if longe else (240, 262)
    f = ret(440, 200, 44, 130) + lin(m[0], m[1], 440, 262, 4)
    for s in (-1, 1): f += cap([(240+s*58, 190), (240+s*(44 if longe else 92), 290 if longe else 252), m], 22)
    f += f'<ellipse cx="240" cy="180" rx="86" ry="34" fill="{FUNDO}" stroke="#fff" stroke-width="4"/>' + cir(240, 178, 30) + cir(*m, 15)
    return f + (seta('M160 290V372') + ponta(160, 390, 90) if longe else '')
def inclinado(m):
    q, o = (215, 380), (145, 283); p = (78, 79)
    f = CHAO + lin(52, 476, 52, 70, 6) + lin(52, 79, *p, 6) + lin(*p, *m, 7) + lin(112, 268, 192, 408, 12) + lin(180, 416, 290, 416, 12) + lin(230, 416, 230, 476, 7)
    f += cir(*p, 9, 4, True) + cabeca(q, o) + tronco(q, o) + perna(q, (335, 455)) + braco(o, m, 1)
    return f + cir(*m, 9, 4, True)
QUADROS = {
 'levantamento-terra': [terra((175, 330), (280, 272), (258, 425), 14), terra((240, 257), (240, 137), (256, 288), 0)],
 'mobilidade-tornozelo': [tornozelo((285, 271), (300, 152), (340, 360)), tornozelo((320, 300), (335, 181), (390, 378))],
 'empurrar-treno': [treno((220, 310), (318, 241), (72, 442), (235, 452)), treno((220, 310), (318, 241), (120, 446), (268, 440))],
 'caminhada-peso-abracado': [abracado((285, 452), (190, 442)), abracado((240, 457), (215, 425))],
 'caminhada-carga-um-lado': [umlado((220, 462), (280, 446)), umlado((220, 446), (280, 462))],
 'equilibrio-uma-perna': [equilibrio(False), equilibrio(True)],
 'rotacao-toracica': [rotacao(False), rotacao(True)],
 'pallof-press': [pallof(False), pallof(True)],
 'supino-inclinado-maquina': [inclinado((195, 262)), inclinado((267, 192))],
}
if __name__ == '__main__':
    os.makedirs(DEST, exist_ok=True)
    for nome, qs in QUADROS.items():
        for i, c in enumerate(qs, 1): open(f'{DEST}/{nome}-{i}.svg', 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">{c}</svg>')
