"""herramientas/web/analizar-ventas.py — Resumen de ventas para decidir qué mostrar en la web.

    python -I herramientas/web/analizar-ventas.py pedidos.csv

pedidos.csv = la hoja «EsenciaYTaza Pedidos» exportada como CSV (Drive → Descargar → CSV,
o con el conector de Google Drive: download_file_content con exportMimeType text/csv).

Imprime SOLO cifras agregadas (nunca nombres, teléfonos ni direcciones): pedidos y ventas
por mes, tamaños y moliendas más vendidos, ciudades, ticket, pedidos que llegan al envío
gratis y recompra. NO guardes el CSV ni la salida en este repositorio: es público.

Lo que se usa en la web (config.js) y de dónde sale:
  · insignia «El más pedido»     → tamaño con más unidades
  · moliendaPorDefecto           → molienda con más unidades
  · envio.gratisDesde (sugerencia)→ cuántos pedidos ya lo alcanzan
"""
import csv, sys, re, collections, io

if len(sys.argv) < 2:
    print(__doc__); sys.exit(1)
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
rows = list(csv.reader(open(sys.argv[1], encoding='utf-8-sig')))
hi = next((i for i, r in enumerate(rows) if r and r[0].strip().startswith('# Pedido')), None)
if hi is None:
    sys.exit('No encontré la fila de títulos («# Pedido»). ¿Es la hoja de pedidos?')
H = [h.strip() for h in rows[hi]]

def num(s):
    s = re.sub(r'[^\d]', '', s or '')
    return int(s) if s else 0

def mes(s):
    s = (s or '').strip()
    m = re.match(r'(\d{4})-(\d{2})', s)
    if m: return m.group(1) + '-' + m.group(2)
    m = re.match(r'(\d{1,2})/(\d{1,2})/(\d{2,4})', s)
    if m:
        a = int(m.group(3)); a = a + 2000 if a < 100 else a
        return '%d-%02d' % (a, int(m.group(2)))
    return 'sin fecha'

lineas = []
for r in rows[hi + 1:]:
    if r and r[0].strip().upper() == 'TOTALES': break
    d = dict(zip(H, [c.strip() for c in r]))
    if not d.get('Producto') or d.get('Estado', '').lower().startswith('anul'): continue
    lineas.append(d)

pedidos = collections.defaultdict(lambda: {'valor': 0, 'envio': 0, 'mes': '', 'cliente': ''})
tam = collections.Counter(); mol = collections.Counter(); ciu = collections.Counter(); porMes = collections.defaultdict(lambda: [set(), 0])
for d in lineas:
    p = d['Producto'].lower().replace(' ', '')
    q = num(d.get('Cant.')) or 1
    m = re.match(r'([\d.,]+)\s*(kg|g)', p)
    tam[(m.group(1) + ' ' + m.group(2)) if m else p] += q
    mol['molido' if 'mol' in p else ('en grano' if 'gra' in p else 'otro')] += q
    n = d.get('# Pedido', '')
    pedidos[n]['valor'] += num(d.get('Total')); pedidos[n]['envio'] += num(d.get('Valor Envio'))
    pedidos[n]['cliente'] = d.get('Cliente', '').lower()
    k = mes(d.get('Fecha')); porMes[k][0].add(n); porMes[k][1] += num(d.get('Total'))
    c = re.sub(r'\s+(sas|de osos)$', '', d.get('Ciudad', '').lower().strip())
    ciu[c.title() or 'sin dato'] += 1

tot_u = sum(tam.values()) or 1
print('PEDIDOS: %d · ventas de producto: $%s' % (len(pedidos), format(sum(p['valor'] for p in pedidos.values()), ',').replace(',', '.')))
print('\nPor mes:')
for k in sorted(porMes): print('  %-9s %3d pedidos  $%s' % (k, len(porMes[k][0]), format(porMes[k][1], ',').replace(',', '.')))
print('\nTamaños (unidades):')
for k, v in tam.most_common(): print('  %-10s %4d  (%d %%)' % (k, v, round(v / tot_u * 100)))
print('\nMolienda (unidades):')
for k, v in mol.most_common(): print('  %-10s %4d  (%d %%)' % (k, v, round(v / tot_u * 100)))
print('\nCiudades (líneas de pedido):')
for k, v in ciu.most_common(8): print('  %-22s %d' % (k, v))
vals = sorted(p['valor'] for p in pedidos.values())
if vals:
    print('\nTicket de producto: mediana $%s · promedio $%s' % (format(vals[len(vals)//2], ',').replace(',', '.'), format(round(sum(vals)/len(vals)), ',').replace(',', '.')))
    print('Pedidos de $120.000 o más (envío gratis hoy): %d de %d' % (sum(1 for v in vals if v >= 120000), len(vals)))
cli = collections.Counter(p['cliente'] for p in pedidos.values() if p['cliente'] not in ('', 'sin confirmar', 'sin registrar'))
if cli:
    rep = sum(1 for v in cli.values() if v > 1)
    print('Clientes identificados: %d · compraron más de una vez: %d (%d %%)' % (len(cli), rep, round(rep / len(cli) * 100)))
