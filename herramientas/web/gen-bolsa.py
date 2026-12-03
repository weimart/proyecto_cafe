"""herramientas/web/gen-bolsa.py — Recorta la bolsa real de la foto, en alta definición y con fondo transparente.

    python -I herramientas/web/gen-bolsa.py [--revisar]

Fuente: marca/campanas/2026-11-miel/fotos/originales/miel-y-cafe-barra.jpg (4284×5712, foto real
de la barra). La bolsa se separa del fondo por su color (azul petróleo), se rellenan la etiqueta y
los brillos, y el contorno se cierra con la envolvente convexa (la bolsa es casi rectangular: así se
recupera el borde que tapa el frasco de miel). Borde suavizado de 1,5 px.
Salida: portal-mercado/assets/images/hero/bolsa-real.webp (1200 px de ancho) y bolsa-real-800.webp
(para celular). --revisar guarda además una vista sobre fondo de color en herramientas/web/salida/.
"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.abspath(os.path.join(AQUI, '..', '..'))
OUT = os.path.join(RAIZ, 'portal-mercado', 'assets', 'images', 'hero')
os.makedirs(OUT, exist_ok=True)
FOTO = os.path.join(RAIZ, '..', 'proyecto_cafe', 'marca', 'campanas', '2026-11-miel', 'fotos', 'originales', 'miel-y-cafe-barra.jpg')
if not os.path.exists(FOTO):
    FOTO = os.path.join(RAIZ, 'marca', 'campanas', '2026-11-miel', 'fotos', 'originales', 'miel-y-cafe-barra.jpg')

CAJA = (1560, 2930, 4284, 5680)          # zona de la foto donde está la bolsa (con margen)

foto = Image.open(FOTO).convert('RGB')
rec = foto.crop(CAJA)
a = np.asarray(rec).astype(np.float32) / 255.0
r, g, b = a[..., 0], a[..., 1], a[..., 2]
mx, mn = a.max(-1), a.min(-1)
sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
# tono en grados
h = np.zeros_like(mx)
d = np.maximum(mx - mn, 1e-6)
h = np.where(mx == r, (60 * ((g - b) / d) + 360) % 360, h)
h = np.where(mx == g, 60 * ((b - r) / d) + 120, h)
h = np.where(mx == b, 60 * ((r - g) / d) + 240, h)
azul = (h > 180) & (h < 222) & (sat > 0.42) & (mx > 0.18)

# Limpieza: la mancha azul más grande, huecos rellenos (etiqueta, brillos)
azul = ndimage.binary_opening(azul, iterations=3)
lab, n = ndimage.label(azul)
tam = ndimage.sum(azul, lab, range(1, n + 1))
bolsa = lab == (1 + int(np.argmax(tam)))
bolsa = ndimage.binary_fill_holes(ndimage.binary_closing(bolsa, iterations=12))

# Envolvente convexa del contorno (recupera el borde tapado por el frasco)
ys, xs = np.nonzero(bolsa)
pts = sorted(set(zip(xs[::7].tolist(), ys[::7].tolist())))
def cruz(o, a, b): return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
inf, sup = [], []
for p in pts:
    while len(inf) >= 2 and cruz(inf[-2], inf[-1], p) <= 0: inf.pop()
    inf.append(p)
for p in reversed(pts):
    while len(sup) >= 2 and cruz(sup[-2], sup[-1], p) <= 0: sup.pop()
    sup.append(p)
casco = inf[:-1] + sup[:-1]
mascara = Image.new('L', rec.size, 0)
ImageDraw.Draw(mascara).polygon(casco, fill=255)
# La envolvente es la forma real salvo en esquinas: se intersecta con la mancha dilatada
real = Image.fromarray((ndimage.binary_dilation(bolsa, iterations=2) * 255).astype(np.uint8))
mascara = Image.fromarray(np.minimum(np.asarray(mascara), np.asarray(real)))
# ...pero el borde izquierdo inferior (frasco) se toma de la envolvente
izq = Image.new('L', rec.size, 0)
ImageDraw.Draw(izq).polygon(casco, fill=255)
m = np.asarray(mascara).copy(); mi = np.asarray(izq)
m[:, :260] = np.maximum(m[:, :260], mi[:, :260]) * (np.asarray(izq)[:, :260] > 0)
mascara = Image.fromarray(m).filter(ImageFilter.GaussianBlur(1.5))

# Recorte ajustado y salida
x0, y0, x1, y1 = mascara.getbbox()
rgba = rec.convert('RGBA'); rgba.putalpha(mascara)
rgba = rgba.crop((x0, y0, x1, y1))
for ancho, nombre, q in [(1200, 'bolsa-real.webp', 88), (760, 'bolsa-real-800.webp', 86)]:
    alto = round(rgba.size[1] * ancho / rgba.size[0])
    rgba.resize((ancho, alto), Image.LANCZOS).save(os.path.join(OUT, nombre), quality=q, method=6)
    print(nombre, ancho, 'x', alto, os.path.getsize(os.path.join(OUT, nombre)) // 1024, 'KB')

if '--revisar' in sys.argv:
    sal = os.path.join(AQUI, 'salida'); os.makedirs(sal, exist_ok=True)
    v = rgba.resize((600, round(rgba.size[1] * 600 / rgba.size[0])), Image.LANCZOS)
    fondo = Image.new('RGBA', (v.size[0] + 80, v.size[1] + 80), (238, 214, 182, 255))
    fondo.alpha_composite(v, (40, 40)); fondo.convert('RGB').save(os.path.join(sal, 'revisar-bolsa.jpg'))
    print('vista:', os.path.join(sal, 'revisar-bolsa.jpg'))
