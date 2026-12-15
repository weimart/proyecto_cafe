#!/usr/bin/env node
/* ============================================================================
   auditar.js — Prueba la web en un navegador real (Playwright) y toma capturas.

     node herramientas/web/auditar.js                 sirve portal-mercado/ localmente
     node herramientas/web/auditar.js https://esenciaytaza.com/   audita la web publicada
     node herramientas/web/auditar.js --sin-capturas  solo métricas y pruebas

   Hace, en escritorio (1366×860) y celular (390×844):
     · carga, peso, peticiones, LCP, CLS, errores de consola, desborde horizontal,
       botones sin nombre, objetivos táctiles pequeños, imágenes sin alt
     · recorrido de compra: agregar bolsa → abrir carrito → abrir checkout →
       validar campos vacíos (NO envía pedidos ni abre Wompi)
     · test «Encuentra tu café» completo y calculadora
   Capturas en herramientas/web/salida/ (ignorada por git).
   Sale con código 1 si hay errores de consola o falla el recorrido de compra.
   Necesita Playwright: usa el de Proyecto_CDA si no está instalado aquí.
   ============================================================================ */
'use strict';
const http = require('http');
const { fs, path, WEB, RAIZ } = require('./comun');

let chromium;
for (const p of ['playwright', path.join(RAIZ, '..', 'Proyecto_CDA', 'node_modules', 'playwright')]) {
  try { ({ chromium } = require(p)); break; } catch (_) {}
}
if (!chromium) { console.error('✗ No encontré Playwright (npm i -D playwright, o el de Proyecto_CDA)'); process.exit(1); }

const args = process.argv.slice(2);
const urlExterna = args.find((a) => /^https?:/.test(a));
const capturas = !args.includes('--sin-capturas');
const SALIDA = path.join(__dirname, 'salida');
fs.mkdirSync(SALIDA, { recursive: true });

const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.xml': 'application/xml', '.txt': 'text/plain', '.json': 'application/json' };
function servidor() {
  return new Promise((ok) => {
    const s = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split('?')[0]);
      if (p.endsWith('/')) p += 'index.html';
      let f = path.join(WEB, p);
      if (!f.startsWith(WEB)) { res.writeHead(403); return res.end(); }
      if (!fs.existsSync(f) && fs.existsSync(f + '.html')) f += '.html';
      if (!fs.existsSync(f)) { res.writeHead(404); return res.end('404'); }
      res.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' });
      fs.createReadStream(f).pipe(res);
    }).listen(0, '127.0.0.1', () => ok(s));
  });
}

(async () => {
  let srv = null, base = urlExterna;
  if (!base) { srv = await servidor(); base = 'http://127.0.0.1:' + srv.address().port + '/'; }
  const browser = await chromium.launch();
  const informe = {}; let falla = false;

  for (const [nombre, vp, movil] of [['escritorio', { width: 1366, height: 860 }, false], ['movil', { width: 390, height: 844 }, true]]) {
    const ctx = await browser.newContext({ viewport: vp, isMobile: movil, hasTouch: movil, deviceScaleFactor: movil ? 2 : 1, locale: 'es-CO' });
    // Las peticiones al servidor de pedidos se bloquean: la auditoría nunca registra pedidos
    await ctx.route(/script\.google\.com|checkout\.wompi\.co|production\.wompi\.co/, (r) => r.abort());
    const page = await ctx.newPage();
    const errores = []; let bytes = 0, peticiones = 0;
    // La barra de las vistas previas de Netlify (app.netlify.com) la bloquea la CSP; no existe en producción.
    page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED|net::|app\.netlify\.com/.test(m.text())) errores.push(m.text()); });
    page.on('pageerror', (e) => errores.push('pageerror: ' + e.message));
    page.on('response', async (r) => { peticiones++; try { bytes += (await r.body()).length; } catch (_) {} });
    await page.addInitScript(() => {
      window.__cls = 0; window.__lcp = 0;
      new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
      new PerformanceObserver((l) => { const e = l.getEntries(); window.__lcp = e[e.length - 1].startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
      try { localStorage.clear(); sessionStorage.clear(); } catch (_) {}
    });
    const t0 = Date.now();
    await page.goto(base, { waitUntil: 'networkidle' });
    const carga = Date.now() - t0;
    if (capturas) await page.screenshot({ path: path.join(SALIDA, nombre + '-inicio.png') });

    // Recorrer la página para disparar apariciones
    const alto = await page.evaluate(() => document.body.scrollHeight);
    for (let y = 0; y < alto; y += 500) { await page.evaluate((v) => window.scrollTo(0, v), y); await page.waitForTimeout(90); }
    await page.waitForTimeout(600);
    const m = await page.evaluate(() => {
      const visibles = (e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && !e.closest('[hidden],[aria-hidden="true"]'); };
      return {
        lcpMs: Math.round(window.__lcp), cls: +window.__cls.toFixed(3),
        desbordeHorizontal: document.documentElement.scrollWidth > window.innerWidth + 1,
        imgsSinAlt: [...document.images].filter((i) => !i.hasAttribute('alt')).length,
        botonesSinNombre: [...document.querySelectorAll('button,a')].filter((b) => visibles(b) && !(b.textContent.trim() || b.getAttribute('aria-label'))).length,
        tactilesPequenos: [...document.querySelectorAll('button,a,input,select,summary')].filter((e) => { if (!visibles(e)) return false; const r = e.getBoundingClientRect(); return (r.width < 40 || r.height < 40) && !e.closest('p,li,dd,address,small,.pie-legal,.calc-nota'); }).map((e) => (e.id || e.className || e.tagName) + ' ' + e.textContent.trim().slice(0, 20)).slice(0, 12),
        h1: document.querySelectorAll('h1').length,
        alto: document.body.scrollHeight
      };
    });
    if (capturas) await page.screenshot({ path: path.join(SALIDA, nombre + '-completa.png'), fullPage: true });

    // Recorrido de compra
    const pasos = [];
    try {
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.click('#cafes .producto[data-id="250g"] [data-agregar]');
      await page.waitForTimeout(400);
      pasos.push('agregar: ' + (await page.textContent('#cart-count')));
      await page.click('#cart-toggle');
      await page.waitForSelector('#cart-panel.abierto', { timeout: 3000 });
      await page.waitForTimeout(500);
      pasos.push('carrito sin destino: ' + (await page.textContent('#cart-envio')));
      // Envío por zonas (deben coincidir con config.js / pedidos.gs)
      const zonas = [];
      for (const v of ['Antioquia|Santa Rosa de Osos', 'Antioquia', 'Bogotá D.C.', 'Amazonas']) {
        await page.selectOption('#cart-depto', v);
        await page.waitForTimeout(80);
        zonas.push(v.split('|').pop() + '=' + (await page.textContent('#cart-envio')).trim());
      }
      pasos.push('envío por zona: ' + zonas.join(', '));
      if (!/Santa Rosa de Osos=Sin costo/.test(zonas[0]) || !/\$10\.000/.test(zonas[1]) || !/\$15\.000/.test(zonas[2])) throw new Error('las tarifas por zona no son las esperadas');
      await page.selectOption('#cart-depto', 'Bogotá D.C.');
      pasos.push('carrito: ' + (await page.textContent('#cart-total')) + ' · ' + (await page.textContent('#envio-meta-texto')).trim());
      if (capturas) await page.screenshot({ path: path.join(SALIDA, nombre + '-carrito.png') });
      await page.click('#cart-pagar');
      await page.waitForSelector('#checkout-overlay:not([hidden])', { timeout: 3000 });
      await page.click('#co-btn-pagar');
      const marcados = await page.$$eval('#co-form .error', (e) => e.length);
      pasos.push('validación: ' + marcados + ' campos marcados');
      if (marcados < 5) throw new Error('la validación del checkout no marcó los campos vacíos');
      if (capturas) await page.screenshot({ path: path.join(SALIDA, nombre + '-checkout.png') });
      await page.keyboard.press('Escape');
      // Test
      await page.locator('#quiz').scrollIntoViewIfNeeded();
      for (let i = 0; i < 3; i++) { await page.click('#quiz-pasos .quiz-op >> nth=1'); await page.waitForTimeout(250); }
      pasos.push('test: ' + (await page.textContent('#quiz-pasos h3')).trim());
      if (capturas) await page.locator('#quiz').screenshot({ path: path.join(SALIDA, nombre + '-test.png') });
      await page.click('#metodos .metodo >> nth=2');
      await page.fill('#calc-tazas', '4');
      await page.dispatchEvent('#calc-tazas', 'input');
      pasos.push('calculadora: ' + (await page.textContent('#calc-g')) + ' g / ' + (await page.textContent('#calc-ml')) + ' ml');
    } catch (e) { pasos.push('✗ ' + e.message.split('\n')[0]); falla = true; }

    // Las demás páginas: cargan sin errores, sin desborde, con cabecera y pie comunes
    const paginas = {};
    for (const ruta of ['blog.html', 'blog/metodos-preparacion.html', 'blog/tipos-de-cafe.html', 'blog/del-grano-a-la-taza.html', 'novena.html', 'bourbon-amarillo.html', 'origen-caicedo.html', 'blog/que-significa-el-puntaje.html', 'blog/cuanto-cafe-por-taza.html', 'blog/cafe-de-especialidad-antioquia.html', 'blog/cafe-para-regalar.html', 'link.html', 'privacidad.html', 'terminos.html', 'gracias.html', '404.html']) {
      const antes = errores.length;
      try {
        await page.goto(new URL(ruta, base).href, { waitUntil: 'networkidle' });
        await page.waitForTimeout(250);
        const r = await page.evaluate(() => ({
          cabecera: !!document.querySelector('header.cabecera .nav-lista'), pie: !!document.querySelector('footer.pie'),
          desborde: document.documentElement.scrollWidth > window.innerWidth + 1, h1: document.querySelectorAll('h1').length,
          inicio: !!document.querySelector('.cabecera a.marca[href]')
        }));
        const probs = [];
        if (!r.cabecera || !r.pie) probs.push('sin cabecera/pie común');
        if (r.desborde) probs.push('desborde horizontal');
        if (r.h1 !== 1) probs.push(r.h1 + ' h1');
        if (errores.length > antes) probs.push('errores de consola');
        paginas[ruta] = probs.length ? '✗ ' + probs.join(', ') : 'ok';
        if (probs.length) falla = true;
        if (capturas) await page.screenshot({ path: path.join(SALIDA, nombre + '-' + ruta.replace(/[\/.]/g, '_') + '.png'), fullPage: false });
      } catch (e) { paginas[ruta] = '✗ ' + e.message.split('\n')[0]; falla = true; }
    }

    informe[nombre] = { cargaMs: carga, kb: Math.round(bytes / 1024), peticiones, ...m, errores, pasos, paginas };
    if (errores.length) falla = true;
    await ctx.close();
  }
  await browser.close();
  if (srv) srv.close();
  console.log(JSON.stringify(informe, null, 1));
  if (capturas) console.log('\nCapturas en ' + SALIDA);
  process.exit(falla ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
