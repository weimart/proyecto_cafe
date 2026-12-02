"""herramientas/web/gen-hero.py — Texturas del empaque 3D y fondos del banner, desde fotos reales.

    python -I herramientas/web/gen-hero.py

Fuentes:
  · Bolsa: foto real de la barra (marca/campanas/2026-11-miel/fotos/originales/miel-y-cafe-barra.jpg,
    4284×5712). Se endereza el frente con una transformación de perspectiva y se le redondean las
    esquinas. Con la misma tela se arman el lado (fuelle con su doblez) y la espalda (sin etiqueta).
  · Fondo: assets/images/hero-cafetal.jpg (cafetal con niebla al amanecer).
  · Mesa: franja de madera con granos de assets/images/hero-banner.jpg (debajo de los carritos de
    juguete y lejos de la marca de agua de la esquina).
Salida: portal-mercado/assets/images/hero/*.webp (las usa styles.css).
Si cambian las fotos de origen, ajustar ESQUINAS (coordenadas de las 4 esquinas del frente).
"""
import os
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance, ImageOps

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.abspath(os.path.join(AQUI, '..', '..'))
IMG = os.path.join(RAIZ, 'portal-mercado', 'assets', 'images')
OUT = os.path.join(IMG, 'hero')
os.makedirs(OUT, exist_ok=True)
FOTO = os.path.join(RAIZ, '..', 'proyecto_cafe', 'marca', 'campanas', '2026-11-miel', 'fotos', 'originales', 'miel-y-cafe-barra.jpg')
if not os.path.exists(FOTO):
    FOTO = os.path.join(RAIZ, 'marca', 'campanas', '2026-11-miel', 'fotos', 'originales', 'miel-y-cafe-barra.jpg')

# Esquinas del frente de la bolsa en la foto original (sup-izq, sup-der, inf-der, inf-izq)
ESQUINAS = [(1684, 3062), (4084, 3052), (4180, 5615), (1665, 5622)]
ANCHO, ALTO = 760, 790                       # textura del frente (≈ 2× lo que se ve en pantalla)


def perspectiva(src, quad, w, h):
    """Endereza el cuadrilátero `quad` a un rectángulo w×h."""
    import numpy as np  # noqa: F401  (solo para verificar que esté; PIL hace la cuenta)
    (x0, y0), (x1, y1), (x2, y2), (x3, y3) = quad
    # Coeficientes de la transformación proyectiva destino→origen
    A, B = [], []
    for (u, v), (x, y) in zip([(0, 0), (w, 0), (w, h), (0, h)], quad):
        A.append([u, v, 1, 0, 0, 0, -u * x, -v * x]); B.append(x)
        A.append([0, 0, 0, u, v, 1, -u * y, -v * y]); B.append(y)
    import numpy
    coef = numpy.linalg.solve(numpy.array(A, dtype=float), numpy.array(B, dtype=float))
    return src.transform((w, h), Image.PERSPECTIVE, tuple(coef), Image.BICUBIC)


def esquinas_redondas(im, r):
    m = Image.new('L', im.size, 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, im.size[0] - 1, im.size[1] - 1], r, fill=255)
    im = im.convert('RGBA'); im.putalpha(m)
    return im


foto = Image.open(FOTO).convert('RGB')
frente = perspectiva(foto, ESQUINAS, ANCHO, ALTO)
frente = ImageEnhance.Contrast(frente).enhance(1.04)
esquinas_redondas(frente, 14).save(os.path.join(OUT, 'bolsa-frente.webp'), quality=86, method=6)

# Tela sin etiqueta: franja izquierda del frente (entre el borde y la etiqueta)
tela = frente.crop((18, 130, 128, ALTO - 70))

# Lado (fuelle): tela más oscura con el doblez vertical al centro
LADO_W = 330
lado = tela.resize((LADO_W, ALTO), Image.BICUBIC).filter(ImageFilter.GaussianBlur(1.2))
lado = ImageEnhance.Brightness(lado).enhance(0.78)
d = ImageDraw.Draw(lado, 'RGBA')
c = LADO_W // 2
for i in range(40):   # sombra suave a un lado del doblez y brillo al otro
    d.line([(c - i, 30), (c - i, ALTO - 10)], fill=(0, 20, 30, int(38 * (1 - i / 40) ** 2)))
    d.line([(c + i, 30), (c + i, ALTO - 10)], fill=(255, 255, 255, int(16 * (1 - i / 40) ** 2)))
d.rectangle([0, 0, LADO_W, 58], fill=(10, 60, 80, 120))        # sello superior
lado = esquinas_redondas(lado, 8)
lado.save(os.path.join(OUT, 'bolsa-lado.webp'), quality=84, method=6)

# Espalda: el frente espejado con la zona de la etiqueta rellena de tela
espalda = ImageOps.mirror(frente).convert('RGB')
x0, y0, x1, y1 = 95, 225, 670, 640
relleno = espalda.crop((x0, 645, x1, 770)).resize((x1 - x0, y1 - y0), Image.BICUBIC).filter(ImageFilter.GaussianBlur(4))
mascara = Image.new('L', (x1 - x0, y1 - y0), 0)
ImageDraw.Draw(mascara).rounded_rectangle([22, 22, x1 - x0 - 22, y1 - y0 - 22], 40, fill=255)
mascara = mascara.filter(ImageFilter.GaussianBlur(16))
espalda.paste(relleno, (x0, y0), mascara)
espalda = ImageEnhance.Brightness(espalda).enhance(0.86)
esquinas_redondas(espalda, 14).save(os.path.join(OUT, 'bolsa-espalda.webp'), quality=82, method=6)

# Color medio de la tela (para la base y la tapa en CSS)
r, g, b = tela.resize((1, 1), Image.BOX).getpixel((0, 0))
print('color medio de la tela: #%02x%02x%02x' % (r, g, b))

# Fondo: cafetal (se ve desenfocado detrás del texto, así que 1600 px bastan)
fondo = Image.open(os.path.join(IMG, 'hero-cafetal.jpg')).convert('RGB')
fondo = fondo.resize((1600, int(1600 * fondo.size[1] / fondo.size[0])), Image.LANCZOS)
fondo.save(os.path.join(OUT, 'fondo-cafetal.webp'), quality=78, method=6)

# Mesa: franja de madera con granos (sin carritos ni marca de agua), un poco más alta por espejo
banner = Image.open(os.path.join(IMG, 'hero-banner.jpg')).convert('RGB')
franja = banner.crop((0, 690, 1700, 814))
mesa = Image.new('RGB', (1700, 124 + 70))
arriba = ImageOps.flip(banner.crop((0, 690, 1700, 760))).filter(ImageFilter.GaussianBlur(3))
mesa.paste(arriba, (0, 0)); mesa.paste(franja, (0, 70))
mesa = mesa.resize((1920, int(194 * 1920 / 1700)), Image.LANCZOS)
mesa.save(os.path.join(OUT, 'mesa.webp'), quality=80, method=6)

for f in sorted(os.listdir(OUT)):
    print(f, os.path.getsize(os.path.join(OUT, f)) // 1024, 'KB', Image.open(os.path.join(OUT, f)).size)
