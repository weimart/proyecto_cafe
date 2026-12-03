#!/usr/bin/env node
/* ============================================================================
   qr-resenas.js — Tarjeta con QR al formulario de reseñas de Google.
     node herramientas/web/qr-resenas.js            usa ET.google (config.js)
     node herramientas/web/qr-resenas.js <enlace>   prueba con otro enlace
   Sale en herramientas/web/salida/: qr-resenas.svg (solo el QR, para imprenta)
   y tarjeta-resenas.png (10 × 7 cm a 300 ppp, para meter en la caja o pegar).
   El QR lo dibuja qrcode-generator (el mismo de los QR de la Novena) dentro de
   Playwright. Comprueba el QR leyéndolo de vuelta no hace falta: el enlace
   sale escrito debajo para revisarlo a ojo.
   ============================================================================ */
'use strict';
const { fs, path, RAIZ, cargarConfig } = require('./comun');
let chromium;
for (const p of ['playwright', path.join(RAIZ, '..', 'Proyecto_CDA', 'node_modules', 'playwright')]) {
  try { ({ chromium } = require(p)); break; } catch (_) {}
}
if (!chromium) { console.error('✗ No encontré Playwright'); process.exit(1); }

const ET = cargarConfig();
const enlace = process.argv[2] || ET.google.resenaUrl;
if (!/^https:\/\/(g\.page|www\.google\.com|maps\.app\.goo\.gl|search\.google\.com|goo\.gl)\//.test(enlace || '')) {
  console.error('✗ Falta el enlace de reseñas de Google: pon google.resenaUrl o google.placeId en config.js (skill web-resenas-google).');
  process.exit(1);
}
const SALIDA = path.join(__dirname, 'salida');
fs.mkdirSync(SALIDA, { recursive: true });
const logo = 'data:image/png;base64,' + fs.readFileSync(path.join(RAIZ, 'portal-mercado/assets/images/isotipo.png')).toString('base64');
const fuente = (f) => 'data:font/woff2;base64,' + fs.readFileSync(path.join(RAIZ, 'portal-mercado/assets/fonts', f)).toString('base64');

const html = `<!doctype html><meta charset="utf-8">
<script src="https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js"></script>
<style>
@font-face{font-family:Jost;src:url(${fuente('jost-semibold.woff2')})}
@font-face{font-family:Lora;src:url(${fuente('lora-regular.woff2')})}
body{margin:0}
.t{width:1181px;height:827px;box-sizing:border-box;padding:70px 80px;background:#FAF7F2;display:grid;grid-template-columns:1fr 420px;gap:60px;align-items:center;font-family:Lora,serif;color:#3B2214}
.t img{width:120px}
h1{font-family:Jost,sans-serif;font-size:64px;letter-spacing:.06em;text-transform:uppercase;line-height:1.05;margin:18px 0}
p{font-size:30px;line-height:1.45;margin:0;color:#6F5A46}
.estrellas{font-size:54px;color:#D89B2B;letter-spacing:8px;margin-top:22px}
.qr svg{width:420px;height:420px;display:block}
.u{font-family:monospace;font-size:15px;color:#6F5A46;word-break:break-all;margin-top:14px;text-align:center}
</style>
<div class="t"><div><img src="${logo}" alt=""><h1>¿Cómo te<br>pareció el café?</h1>
<p>Cuéntalo en Google, sea lo que sea: escanea el código. Tu opinión ayuda a que más personas encuentren café de Caicedo.</p>
<div class="estrellas">★★★★★</div></div>
<div><div class="qr" id="qr"></div><div class="u" id="u"></div></div></div>
<script>
const q = qrcode(0, 'M'); q.addData(${JSON.stringify(enlace)}); q.make();
document.getElementById('qr').innerHTML = q.createSvgTag({ cellSize: 10, margin: 2, scalable: true });
document.getElementById('u').textContent = ${JSON.stringify(enlace)};
window.svg = q.createSvgTag({ cellSize: 10, margin: 4, scalable: true });
</script>`;

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1181, height: 827 } });
  await p.setContent(html, { waitUntil: 'networkidle' });
  fs.writeFileSync(path.join(SALIDA, 'qr-resenas.svg'), await p.evaluate(() => window.svg));
  await p.screenshot({ path: path.join(SALIDA, 'tarjeta-resenas.png') });
  await b.close();
  console.log('✓ ' + path.join(SALIDA, 'qr-resenas.svg') + '\n✓ ' + path.join(SALIDA, 'tarjeta-resenas.png') + '\n  Enlace: ' + enlace);
})().catch((e) => { console.error(e); process.exit(1); });
