"""Traz do Workout Guide só os quadros conferidos um a um, recorta a sobra em volta e grava em public/exercicios/.
Uso: python3 desenhos/importar.py <pasta packages/workout-guide/assets>"""
import json, os, re, subprocess, sys
from playwright.sync_api import sync_playwright
AQUI = os.path.dirname(os.path.abspath(__file__)); DEST = os.path.join(AQUI, '..', 'public', 'exercicios')
# id -> (pasta de origem, quadros na ordem início, fim)
MAPA = {
 'agachamento-livre': ('squat', 1, 3), 'agachamento-goblet': ('goblet-squat', 3, 1), 'leg-press': ('leg-press', 1, 3), 'agachamento-bulgaro': ('bulgarian-split-squat', 3, 1),
 'avanco': ('forward-lunge', 3, 1), 'subida-banco': ('step-up', 3, 1), 'terra-romeno': ('dumbbell-romanian-deadlift', 3, 1), 'terra-barra-hexagonal': ('trap-bar-deadlift', 1, 3),
 'elevacao-quadril': ('hip-thrust', 3, 1), 'mesa-flexora': ('lying-leg-curl', 3, 1), 'balanco-kettlebell': ('kettlebell-swing', 3, 1), 'supino-reto': ('bench-press', 1, 3),
 'supino-inclinado-halteres': ('incline-dumbbell-press', 1, 3), 'flexao': ('push-up', 1, 3), 'desenvolvimento-halteres': ('seated-dumbbell-press', 3, 1), 'desenvolvimento-em-pe': ('overhead-press', 3, 1),
 'paralelas': ('dip', 1, 3), 'elevacao-lateral': ('lateral-raise', 3, 1), 'barra-fixa': ('pull-up', 3, 1), 'puxada-frente': ('lat-pulldown', 3, 1), 'remada-curvada': ('barbell-row', 3, 1),
 'remada-baixa': ('seated-row', 3, 1), 'remada-unilateral': ('one-arm-dumbbell-row', 3, 1), 'face-pull': ('face-pull', 3, 1), 'rosca-direta': ('ez-bar-curl', 3, 1), 'triceps-polia': ('tricep-pushdown', 3, 1),
 'panturrilha-pe': ('standing-calf-raise', 3, 1), 'farmers-walk': ('farmer-carry', 1, 3), 'prancha': ('plank', 1), 'prancha-lateral': ('side-plank', 1), 'dead-bug': ('dead-bug', 3, 1),
 'elevacao-pernas': ('lying-leg-raise', 1, 3), 'alongamento-flexor-quadril': ('kneeling-hip-flexor-stretch', 1, 3), 'caminhada-inclinada': ('treadmill-incline-walk', 1), 'caminhada-esteira': ('walking', 1),
 'bicicleta': ('cycling', 1), 'mobilidade-ombros': ('arm-circles', 1), 'cadeira-extensora': ('leg-extension', 3, 1), 'supino-maquina': ('machine-chest-press', 3, 1),
 'crucifixo-halteres': ('dumbbell-fly', 1, 3), 'crucifixo-maquina': ('pec-deck', 1, 3), 'rosca-martelo': ('hammer-curl', 3, 1), 'triceps-corda': ('rope-tricep-pushdown', 3, 1),
}
def main(origem):
    os.makedirs(DEST, exist_ok=True)
    with sync_playwright() as p:
        g = p.chromium.launch(executable_path='/usr/bin/google-chrome').new_page()
        for nome, (pasta, *quadros) in MAPA.items():
            svgs = [open(f'{origem}/{pasta}/frame-{q}.svg').read() for q in quadros]
            g.set_content(''.join(svgs))
            x0, y0, x1, y1 = g.evaluate("""() => { let r=[512,512,0,0]; for (const s of document.querySelectorAll('svg')) { const b=s.getBBox();
              r=[Math.min(r[0],b.x),Math.min(r[1],b.y),Math.max(r[2],b.x+b.width),Math.max(r[3],b.y+b.height)] } return r }""")
            lado = max(x1 - x0, y1 - y0) + 24; cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
            caixa = f'viewBox="{cx-lado/2:.0f} {cy-lado/2:.0f} {lado:.0f} {lado:.0f}"'
            for i, s in enumerate(svgs, 1): open(f'{DEST}/{nome}-{i}.svg', 'w').write(re.sub(r' width="512" height="512" viewBox="[^"]+"', ' ' + caixa, s, count=1))
main(sys.argv[1])
