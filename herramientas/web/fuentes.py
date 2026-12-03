"""herramientas/web/fuentes.py — Fuentes de la marca para la web, servidas desde el propio sitio.

    python herramientas/web/fuentes.py [carpeta_ttf]

Toma los TTF oficiales (marca/tipografia/fuentes, licencia OFL), los recorta a los
caracteres del español (latín básico + latín-1 + puntuación) y los guarda como
WOFF2 en portal-mercado/assets/fonts/. Así la página no depende de Google Fonts
y no «salta» al cambiar de letra. Necesita: pip install fonttools brotli
"""
import os, sys
from fontTools import subset

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.abspath(os.path.join(AQUI, '..', '..'))
ORIGEN = sys.argv[1] if len(sys.argv) > 1 else os.path.join(RAIZ, '..', 'proyecto_cafe', 'marca', 'tipografia', 'fuentes')
if not os.path.isdir(ORIGEN):
    ORIGEN = os.path.join(RAIZ, 'marca', 'tipografia', 'fuentes')
DESTINO = os.path.join(RAIZ, 'portal-mercado', 'assets', 'fonts')
os.makedirs(DESTINO, exist_ok=True)

UNICODES = 'U+0020-007E,U+00A0-00FF,U+0131,U+0152-0153,U+02C6,U+02DA,U+02DC,U+2013-2014,U+2018-201E,U+2022,U+2026,U+2032-2033,U+20AC,U+2122,U+2190-2193,U+2212'
FUENTES = ['Jost-Medium', 'Jost-SemiBold', 'Lora-Regular', 'Lora-Medium', 'Inter-Regular', 'Inter-Medium', 'Inter-SemiBold']

for nombre in FUENTES:
    src = os.path.join(ORIGEN, nombre + '.ttf')
    if not os.path.exists(src):
        print('falta', src); continue
    out = os.path.join(DESTINO, nombre.lower() + '.woff2')
    opts = subset.Options()
    opts.flavor = 'woff2'
    opts.layout_features = ['kern', 'liga', 'calt', 'tnum', 'lnum', 'case']
    opts.name_IDs = ['*']
    opts.notdef_outline = True
    f = subset.load_font(src, opts)
    s = subset.Subsetter(opts)
    s.populate(unicodes=subset.parse_unicodes(UNICODES))
    s.subset(f)
    subset.save_font(f, out, opts)
    print(f'{nombre}: {os.path.getsize(src)//1024} KB -> {os.path.getsize(out)//1024} KB')
