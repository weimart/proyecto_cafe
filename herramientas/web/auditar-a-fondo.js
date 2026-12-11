#!/usr/bin/env node
/* ============================================================================
   auditar-a-fondo.js — Auditoría profunda (complementa auditar.js).
     node herramientas/web/auditar-a-fondo.js [url]      (sin url: sirve portal-mercado/)
   Revisa en navegador real:
     · Estructura de las 11 páginas: ids repetidos, un h1, saltos de títulos,
       regiones (main/nav/footer), lang, title (≤ 60) y description (≤ 160),
       canonical, imágenes sin alt o sin tamaño, botones/enlaces sin nombre.
     · Diseño: contraste WCAG de cada texto visible contra su fondo real
       (marca < 4,5:1 en texto normal y < 3:1 en texto grande), desbordes en
       320 / 768 / 1024 / 1440 px, foco visible al tabular.
     · 3D y animación del inicio: cuadros por segundo con CPU 4× más lenta,
       tareas largas, que la animación se pause fuera de pantalla y con
       «reducir movimiento», y la nitidez de la foto de la bolsa
       (píxeles de la imagen / píxeles en pantalla).
   Nunca envía pedidos (bloquea Apps Script y Wompi). Imprime un JSON.
   ============================================================================ */
'use strict';
const http = require('http');
const { fs, path, WEB, RAIZ } = require('./comun');
let chromium;
for (const p of ['playwright', path.join(RAIZ, '..', 'Proyecto_CDA', 'node_modules', 'playwright')]) {
  try { ({ chromium } = require(p)); break; } catch (_) {}
}
if (!chromium) { console.error('✗ No encontré Playwright'); process.exit(1); }

const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.xml': 'application/xml' };
const servidor = () => new Promise((ok) => {
  const s = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
    let f = path.join(WEB, p); if (!f.startsWith(WEB)) { res.writeHead(403); return res.end(); }
    if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
  }).listen(0, '127.0.0.1', () => ok(s));
});
const PAGINAS = ['index.html', 'blog.html', 'blog/metodos-preparacion.html', 'blog/tipos-de-cafe.html', 'blog/del-grano-a-la-taza.html', 'novena.html', 'bourbon-amarillo.html', 'link.html', 'privacidad.html', 'terminos.html', 'gracias.html', '404.html'];

// Corre en la página: estructura + contraste
function revisarPagina() {
  const res = { problemas: [] };
  const P = (m) => res.problemas.push(m);
  const ids = {}; document.querySelectorAll('[id]').forEach((e) => { ids[e.id] = (ids[e.id] || 0) + 1; });
  Object.keys(ids).filter((k) => ids[k] > 1).forEach((k) => P('id repetido: #' + k));
  const h1 = document.querySelectorAll('h1').length; if (h1 !== 1) P(h1 + ' h1');
  let previo = 0;
  document.querySelectorAll('main h1, main h2, main h3, main h4').forEach((h) => {
    const n = +h.tagName[1]; if (previo && n > previo + 1) P('salto de título h' + previo + ' → h' + n + ' («' + h.textContent.trim().slice(0, 30) + '»)'); previo = n;
  });
  if (!document.querySelector('main')) P('sin <main>');
  if (!document.documentElement.lang) P('sin lang');
  const t = document.title; if (!t || t.length > 60) P('title de ' + t.length + ' caracteres');
  const d = document.querySelector('meta[name=description]'); if (d && d.content.length > 160) P('description de ' + d.content.length + ' caracteres');
  if (!document.querySelector('link[rel=canonical]') && !/404|gracias/.test(location.pathname)) P('sin canonical');
  document.querySelectorAll('img').forEach((i) => {
    if (!i.hasAttribute('alt')) P('img sin alt: ' + i.src.split('/').pop());
    if (!i.getAttribute('width') && !i.closest('[data-et-compra]')) P('img sin width/height: ' + i.src.split('/').pop());
  });
  const vis = (e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !e.closest('[hidden],[aria-hidden="true"]'); };
  document.querySelectorAll('a, button').forEach((e) => { if (vis(e) && !(e.textContent.trim() || e.getAttribute('aria-label') || e.querySelector('img[alt]:not([alt=""])'))) P('control sin nombre: ' + (e.id || e.className)); });

  // Contraste: color del texto contra el primer fondo opaco hacia arriba
  const rgb = (s) => { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const v = m[1].split(',').map(parseFloat); return { r: v[0], g: v[1], b: v[2], a: v.length > 3 ? v[3] : 1 }; };
  const lum = (c) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const mezcla = (a, b) => ({ r: a.r * a.a + b.r * (1 - a.a), g: a.g * a.a + b.g * (1 - a.a), b: a.b * a.a + b.b * (1 - a.a), a: 1 });
  const fondo = (el) => {
    let capas = [];
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.backgroundImage && cs.backgroundImage !== 'none' && /gradient|url/.test(cs.backgroundImage)) return null;   // fondo con imagen/degradado: no se puede medir
      const c = rgb(cs.backgroundColor); if (c && c.a > 0) { capas.push(c); if (c.a >= 1) break; }
    }
    let f = { r: 255, g: 255, b: 255, a: 1 };
    for (let i = capas.length - 1; i >= 0; i--) f = mezcla(capas[i], f);
    return f;
  };
  const vistos = new Set(), bajos = [];
  document.querySelectorAll('body *').forEach((el) => {
    if (!vis(el)) return;
    const txt = Array.from(el.childNodes).filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(' ').trim();
    if (!txt) return;
    const cs = getComputedStyle(el); const c = rgb(cs.color); const f = fondo(el); if (!c || !f) return;
    const cc = mezcla(c, f); const L1 = lum(cc), L2 = lum(f);
    const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const tam = parseFloat(cs.fontSize), negrita = parseInt(cs.fontWeight, 10) >= 700;
    const grande = tam >= 24 || (tam >= 18.66 && negrita);
    const min = grande ? 3 : 4.5;
    const clave = cs.color + '|' + JSON.stringify(f) + '|' + grande;
    if (ratio < min && !vistos.has(clave)) { vistos.add(clave); bajos.push(ratio.toFixed(2) + ':1 «' + txt.slice(0, 40) + '» (' + el.tagName.toLowerCase() + '.' + (el.className || '').toString().split(' ')[0] + ')'); }
  });
  res.contraste = bajos;
  return res;
}

(async () => {
  let srv = null, base = process.argv[2];
  if (!base) { srv = await servidor(); base = 'http://127.0.0.1:' + srv.address().port + '/'; }
  const b = await chromium.launch();
  const informe = { estructura: {}, contraste: {}, anchos: {}, foco: null, animacion: {} };
  const bloquear = async (ctx) => ctx.route(/script\.google\.com|wompi\.co/, (r) => r.abort());

  // 1. Estructura y contraste por página (escritorio)
  let ctx = await b.newContext({ viewport: { width: 1366, height: 860 } }); await bloquear(ctx);
  let page = await ctx.newPage();
  for (const p of PAGINAS) {
    await page.goto(new URL(p, base).href, { waitUntil: 'networkidle' }); await page.waitForTimeout(300);
    const r = await page.evaluate(revisarPagina);
    informe.estructura[p] = r.problemas.length ? r.problemas : 'ok';
    if (r.contraste.length) informe.contraste[p] = r.contraste;
  }
  // 2. Foco visible con teclado en la portada
  await page.goto(base, { waitUntil: 'networkidle' });
  const sinFoco = [];
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press('Tab');
    const f = await page.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null; const cs = getComputedStyle(e); const visible = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || cs.boxShadow !== 'none'; return { n: (e.textContent || e.getAttribute('aria-label') || e.id).trim().slice(0, 24), visible }; });
    if (f && !f.visible) sinFoco.push(f.n);
  }
  informe.foco = sinFoco.length ? 'sin indicador de foco: ' + sinFoco.join(', ') : 'ok (25 tabulaciones)';
  await ctx.close();

  // 3. Desbordes en varios anchos
  for (const w of [320, 768, 1024, 1440]) {
    ctx = await b.newContext({ viewport: { width: w, height: 900 }, isMobile: w < 800, hasTouch: w < 800 }); await bloquear(ctx);
    page = await ctx.newPage();
    const malos = [];
    for (const p of PAGINAS) {
      await page.goto(new URL(p, base).href, { waitUntil: 'networkidle' });
      const d = await page.evaluate(() => {
        const W = document.documentElement.clientWidth; const fuera = [];
        document.querySelectorAll('body *').forEach((e) => { const r = e.getBoundingClientRect(); if (r.width && r.right > W + 2 && getComputedStyle(e).position !== 'fixed' && !e.closest('.hero-granos, canvas, .tabla-scroll, .art-table, [aria-hidden="true"]')) fuera.push((e.id ? '#' + e.id : e.tagName.toLowerCase() + '.' + (e.className || '').toString().split(' ')[0])); });
        return { scroll: document.documentElement.scrollWidth > W + 1, fuera: [...new Set(fuera)].slice(0, 4) };
      });
      if (d.scroll || d.fuera.length) malos.push(p + (d.scroll ? ' (scroll lateral)' : '') + ': ' + d.fuera.join(', '));
    }
    informe.anchos[w] = malos.length ? malos : 'ok';
    await ctx.close();
  }

  // 4. Animación y 3D del inicio
  for (const [nombre, vp, movil] of [['escritorio', { width: 1366, height: 860 }, false], ['celular', { width: 390, height: 844 }, true]]) {
    ctx = await b.newContext({ viewport: vp, isMobile: movil, hasTouch: movil, deviceScaleFactor: movil ? 2 : 1 }); await bloquear(ctx);
    page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await page.goto(base, { waitUntil: 'networkidle' });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await page.evaluate(() => { window.__lt = 0; new PerformanceObserver((l) => { window.__lt += l.getEntries().length; }).observe({ type: 'longtask', buffered: false }); });
    const fps = await page.evaluate(() => new Promise((ok) => { let n = 0; const t0 = performance.now(); const f = (t) => { n++; if (t - t0 < 3000) requestAnimationFrame(f); else ok(Math.round(n / ((t - t0) / 1000))); }; requestAnimationFrame(f); }));
    const lt = await page.evaluate(() => window.__lt);
    // nitidez de la bolsa
    const nit = await page.evaluate(() => { const i = document.querySelector('.bolsa-real img'); if (!i) return null; const r = i.getBoundingClientRect(); return { natural: i.naturalWidth, pantalla: Math.round(r.width * devicePixelRatio), archivo: (i.currentSrc || '').split('/').pop() }; });
    // pausa fuera de pantalla: mido cambios del lienzo tras bajar
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(400);
    const quieto = await page.evaluate(() => new Promise((ok) => { const c = document.getElementById('granos-atras'); const a = c.toDataURL(); setTimeout(() => ok(a === c.toDataURL()), 600); }));
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    informe.animacion[nombre] = { fpsCpu4x: fps, tareasLargas3s: lt, bolsa: nit, nitidez: nit ? (nit.natural / nit.pantalla).toFixed(2) + '× (≥ 1 es nítida)' : '—', pausaFueraDePantalla: quieto ? 'sí' : 'NO' };
    await ctx.close();
  }
  // con «reducir movimiento»
  ctx = await b.newContext({ viewport: { width: 1366, height: 860 }, reducedMotion: 'reduce' }); await bloquear(ctx);
  page = await ctx.newPage(); await page.goto(base, { waitUntil: 'networkidle' });
  const quietoRM = await page.evaluate(() => new Promise((ok) => { const c = document.getElementById('granos-atras'); const a = c.toDataURL(); const anim = getComputedStyle(document.querySelector('.bolsa-real')).animationName; setTimeout(() => ok({ lienzo: a === c.toDataURL(), bolsa: anim }), 700); }));
  informe.animacion.reducirMovimiento = (quietoRM.lienzo && quietoRM.bolsa === 'none') ? 'ok: escena quieta' : 'se mueve: ' + JSON.stringify(quietoRM);
  await ctx.close();

  await b.close(); if (srv) srv.close();
  console.log(JSON.stringify(informe, null, 1));
})().catch((e) => { console.error(e); process.exit(1); });
