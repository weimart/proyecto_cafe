#!/usr/bin/env node
/* ============================================================================
   verificar.js — Revisión estática de la web antes de publicar.
     node herramientas/web/verificar.js
   Sale con código 1 si hay errores (✗). Los avisos (!) no bloquean.

   Revisa:
     · config.js carga y sus datos son coherentes (precios, avisos, Google…)
     · precios, moliendas, envío y token coinciden con backend/pedidos.gs
     · cada archivo local que enlazan los HTML existe
     · sin scripts en línea ni onclick= (la CSP de Netlify los bloquea)
     · el ?v= de cada CSS/JS corresponde a su contenido (si no: sincronizar.js)
     · el JSON-LD de index.html es JSON válido y está al día con config.js
     · frases sin respaldo que la marca decidió no usar
   ============================================================================ */
'use strict';
const { fs, path, WEB, cargarConfig, leerBackend, hash, htmls } = require('./comun');
const errores = [], avisos = [];
const mal = (m) => errores.push(m), ojo = (m) => avisos.push(m);

// ── config.js ────────────────────────────────────────────────────────────────
let ET;
try { ET = cargarConfig(); } catch (e) { console.error('✗ config.js no carga: ' + e.message); process.exit(1); }
const fecha = /^\d{4}-\d{2}-\d{2}$/;
if (!/^57\d{10}$/.test(ET.contacto.whatsapp)) mal('contacto.whatsapp debe ser 57 + 10 dígitos, sin + ni espacios');
if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(ET.contacto.correo)) mal('contacto.correo no parece un correo');
const ids = new Set();
ET.catalogo.forEach((p) => {
  if (ids.has(p.id)) mal('catalogo: id repetido ' + p.id); ids.add(p.id);
  if (!(p.precio > 0) || !Number.isInteger(p.precio)) mal('catalogo ' + p.id + ': precio inválido');
  if (!(p.gramos > 0)) mal('catalogo ' + p.id + ': gramos inválidos');
  if (!fs.existsSync(path.join(WEB, 'assets/images/product-' + p.id + '.jpg'))) mal('falta la foto assets/images/product-' + p.id + '.jpg');
  if (!p.desc || p.desc.length > 220) ojo('catalogo ' + p.id + ': la descripción está vacía o pasa de 220 caracteres');
});
if (ET.catalogo.filter((p) => p.destacado).length > 1) ojo('hay más de un producto «destacado»');
if (ET.molienda.map((m) => m.id).indexOf(ET.moliendaPorDefecto) < 0) mal('moliendaPorDefecto no está en molienda');
ET.combos.forEach((c) => c.items.forEach((i) => {
  if (!ET.producto(i.id)) mal('combo «' + c.nombre + '»: producto inexistente ' + i.id);
  if (i.tipo !== undefined && ET.molienda.map((m) => m.id).indexOf(i.tipo) < 0) mal('combo «' + c.nombre + '»: molienda inválida ' + i.tipo);
}));
ET.avisos.forEach((a) => {
  if ((a.desde && !fecha.test(a.desde)) || (a.hasta && !fecha.test(a.hasta))) mal('aviso ' + a.id + ': fechas en formato AAAA-MM-DD');
  if (a.desde && a.hasta && a.desde > a.hasta) mal('aviso ' + a.id + ': «desde» es posterior a «hasta»');
  if (a.hasta && a.hasta < ET.hoyISO()) ojo('aviso ' + a.id + ' ya venció (' + a.hasta + '): puedes borrarlo');
});
if (!ET.avisoVigente()) ojo('hoy no hay ningún aviso vigente (la barra superior no se muestra)');
(ET.especiales || []).forEach((p) => {
  if (ids.has(p.id)) mal('especiales: id repetido ' + p.id); ids.add(p.id);
  if (!(p.precio > 0) || !Number.isInteger(p.precio)) mal('especial ' + p.id + ': precio inválido');
  if (!(p.gramos > 0)) mal('especial ' + p.id + ': gramos inválidos');
  if (!fecha.test(p.desde || '') || (p.hasta && !fecha.test(p.hasta))) mal('especial ' + p.id + ': desde (y hasta, si la tiene) en formato AAAA-MM-DD');
  if (p.hasta && p.hasta < ET.hoyISO()) ojo('la edición ' + p.id + ' terminó (' + p.hasta + '): puedes quitarla de config.js y de pedidos.gs');
  ['', '-2x'].forEach((suf) => {
    if (!fs.existsSync(path.join(WEB, 'assets/images/product-' + p.id + suf + '.jpg'))) mal('falta la foto assets/images/product-' + p.id + suf + '.jpg');
  });
  ['nombre', 'corto', 'tamano', 'origen', 'perfil', 'antetitulo'].forEach((k) => { if (!p[k]) mal('especial ' + p.id + ': falta ' + k); });
  if (!Array.isArray(p.notas) || !p.notas.length) mal('especial ' + p.id + ': faltan las notas de sabor');
});
const g = ET.google;
if (g.placeId && !/^[A-Za-z0-9_-]{20,}$/.test(g.placeId)) mal('google.placeId no tiene forma de id de lugar (ChIJ…)');
if (g.resenaUrl && !ET.googleListo()) mal('google.resenaUrl no es un enlace de Google válido (g.page/r/…/review)');
if (g.calificacion != null && !(g.calificacion > 0 && g.calificacion <= 5)) mal('google.calificacion debe estar entre 0 y 5');
if (g.calificacion != null && !(g.totalResenas > 0)) mal('google.calificacion sin totalResenas');
if (g.calificacion != null && !fecha.test(g.revisado || '')) ojo('google.revisado: anota la fecha en que copiaste las cifras de Google');
if (g.revisado && fecha.test(g.revisado)) {
  const dias = (Date.parse(ET.hoyISO()) - Date.parse(g.revisado)) / 864e5;
  if (dias > 45) ojo('las cifras de Google tienen ' + Math.round(dias) + ' días: vuelve a copiarlas de la ficha');
}
if (!g.resenaUrl && !g.placeId) ojo('google.resenaUrl vacío: el botón «Califica en Google» no se muestra (falta verificar el Perfil de Empresa)');

// ── backend/pedidos.gs ───────────────────────────────────────────────────────
const B = leerBackend();
if (!B) ojo('no encontré backend/pedidos.gs para comparar precios');
else {
  ET.catalogo.forEach((p) => {
    if (!B.PRECIOS || !(p.tamano in B.PRECIOS)) mal('pedidos.gs no conoce el tamaño «' + p.tamano + '» (el pago fallaría)');
    else if (B.PRECIOS[p.tamano] !== p.precio) mal('precio de ' + p.tamano + ': web ' + p.precio + ' ≠ servidor ' + B.PRECIOS[p.tamano] + ' (el servidor cobra el suyo)');
  });
  if (B.PRECIOS) Object.keys(B.PRECIOS).forEach((t) => { if (!ET.producto(t)) ojo('pedidos.gs vende «' + t + '», que no está en la web'); });
  const tw = ET.molienda.map((m) => m.id).sort().join('|'), tb = (B.TIPOS || []).slice().sort().join('|');
  if (tw !== tb) mal('moliendas distintas: web [' + tw + '] ≠ servidor [' + tb + ']');
  // Envío por zonas: deben ser idénticos los campos que deciden el cobro
  const clave = (z) => JSON.stringify({ id: z.id, tarifa: z.tarifa, departamentos: z.departamentos, ciudades: z.ciudades || null, sinEnvioGratis: !!z.sinEnvioGratis });
  if (!B.ENVIO || !Array.isArray(B.ENVIO.zonas)) mal('pedidos.gs no tiene ENVIO con zonas (¿versión vieja?)');
  else {
    if (B.ENVIO.gratisDesde !== ET.envio.gratisDesde) mal('envío gratis: web ' + ET.envio.gratisDesde + ' ≠ servidor ' + B.ENVIO.gratisDesde);
    const zw = ET.envio.zonas.map(clave).join('\n'), zb = B.ENVIO.zonas.map(clave).join('\n');
    if (zw !== zb) mal('zonas de envío distintas entre config.js y pedidos.gs (el servidor cobraría otra cifra)');
  }
  const ult = ET.envio.zonas[ET.envio.zonas.length - 1];
  if (!ult || ult.departamentos.indexOf('*') < 0) mal('la última zona de envío debe tener departamentos [\'*\'] (resto del país)');
  if (B.CLIENT_TOKEN && B.CLIENT_TOKEN !== ET.pago.clientToken) mal('clientToken distinto entre config.js y pedidos.gs');
  // Ediciones limitadas: el servidor cobra con ESPECIALES y lleva el cupo
  const E = B.ESPECIALES || {};
  (ET.especiales || []).forEach((p) => {
    const s = E[p.id];
    if (!s) return mal('pedidos.gs no conoce la edición «' + p.id + '» (ESPECIALES): no se podría comprar');
    ['nombre', 'tamano', 'precio', 'maxPorPedido', 'desde', 'hasta'].forEach((k) => {
      if (s[k] !== p[k]) mal('edición ' + p.id + ': ' + k + ' web «' + p[k] + '» ≠ servidor «' + s[k] + '»');
    });
    if (!(Number.isInteger(s.cupo) && s.cupo >= 0)) mal('edición ' + p.id + ': ESPECIALES.cupo debe ser un entero (bolsas a la venta)');
  });
  Object.keys(E).forEach((id) => { if (!(ET.especiales || []).some((p) => p.id === id)) ojo('pedidos.gs vende la edición «' + id + '», que no está en la web'); });
  // El servidor comprueba que un pago confirmado sea de este comercio
  if (B.WOMPI_PUBLIC_KEY !== (ET.pago && ET.pago.wompiPublicKey)) mal('llave pública de Wompi: web «' + (ET.pago && ET.pago.wompiPublicKey) + '» ≠ servidor «' + B.WOMPI_PUBLIC_KEY + '» (WOMPI_PUBLIC_KEY en pedidos.gs)');
}

// ── HTML: enlaces locales, CSP, caché ───────────────────────────────────────
htmls().forEach((archivo) => {
  const rel = path.relative(WEB, archivo), dir = path.dirname(archivo);
  const html = fs.readFileSync(archivo, 'utf8');
  // Cabecera y pie compartidos en todas las páginas (salvo el archivo de verificación de Google)
  if (!/^google[0-9a-f]+\.html$/.test(path.basename(archivo))) {
    ['CABECERA', 'PIE'].forEach((m) => { if (html.indexOf('<!-- ET:' + m + ':INICIO') < 0) mal(rel + ': no tiene las marcas ET:' + m + ' (cabecera/pie compartidos)'); });
    if (!/assets\/css\/sitio\.css/.test(html)) mal(rel + ': no carga sitio.css');
    if (!/assets\/js\/sitio\.js/.test(html)) mal(rel + ': no carga sitio.js');
  }
  if (/\son[a-z]+\s*=\s*["']/i.test(html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, ''))) mal(rel + ': tiene manejadores en línea (onclick=…), la CSP los bloquea');
  const scripts = html.match(/<script(?![^>]*\bsrc=)(?![^>]*application\/ld\+json)[^>]*>[\s\S]*?<\/script>/g) || [];
  scripts.forEach(() => mal(rel + ': tiene un <script> en línea, la CSP (script-src \'self\') lo bloquea'));
  const refs = html.match(/(?:src|href)=["']([^"'#]+)["']/g) || [];
  refs.forEach((r) => {
    let u = r.replace(/^(?:src|href)=["']/, '').replace(/["']$/, '');
    if (/^(https?:|mailto:|tel:|data:|\/\/)/.test(u) || u.startsWith('#')) return;
    const limpio = u.split('?')[0];
    let abs = limpio.startsWith('/') ? path.join(WEB, limpio) : path.resolve(dir, limpio);
    if (!fs.existsSync(abs) && !fs.existsSync(abs + '.html') && !fs.existsSync(path.join(abs, 'index.html'))) mal(rel + ': enlace roto ' + u);
    const v = u.match(/\?v=([^&]+)/);
    if (v && /\.(css|js)$/.test(limpio) && fs.existsSync(abs) && v[1] !== hash(abs)) ojo(rel + ': ?v= de ' + limpio + ' no coincide con su contenido → node herramientas/web/sincronizar.js');
  });
});

// ── JSON-LD ─────────────────────────────────────────────────────────────────
const index = fs.readFileSync(path.join(WEB, 'index.html'), 'utf8');
const ld = index.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g) || [];
if (!ld.length) mal('index.html sin datos estructurados → node herramientas/web/sincronizar.js');
ld.forEach((b) => {
  try {
    const j = JSON.parse(b.replace(/<\/?script[^>]*>/g, ''));
    const prods = (j['@graph'] || []).filter((x) => x['@type'] === 'Product');
    prods.forEach((p) => {
      const id = p['@id'].split('#cafe-')[1], c = ET.producto(id);
      if (!c) mal('JSON-LD: producto ' + id + ' ya no está en config.js → sincronizar.js');
      else if (String(c.precio) !== p.offers.price) mal('JSON-LD: precio de ' + id + ' desactualizado → sincronizar.js');
    });
    if (prods.length !== ET.catalogo.length + (ET.especialVigente() ? 1 : 0)) mal('JSON-LD: número de productos distinto al catálogo (+ edición del mes) → sincronizar.js');
    if ((j['@graph'] || []).some((x) => x.aggregateRating)) mal('JSON-LD: no pongas aggregateRating de reseñas propias (Google lo trata como autoproclamado)');
  } catch (e) { mal('JSON-LD inválido en index.html: ' + e.message); }
});

// ── Frases sin respaldo (decisión de marca, ver skill web-ficha-cafe) ──────
const PROHIBIDAS = [/tostado bajo pedido/i, /tostamos en lotes/i, /lo molemos justo antes/i, /chocolate,? caramelo/i, /el mejor café/i, /pasión por el café/i, /experiencia única/i];
['index.html', 'gracias.html', 'assets/js/config.js', 'assets/js/main.js'].forEach((f) => {
  const s = fs.readFileSync(path.join(WEB, f), 'utf8');
  PROHIBIDAS.forEach((re) => { if (re.test(s)) ojo(f + ': usa «' + s.match(re)[0] + '», que no tiene respaldo o está fuera de la voz de marca'); });
});

// ── Resultado ───────────────────────────────────────────────────────────────
avisos.forEach((a) => console.log('! ' + a));
errores.forEach((e) => console.log('✗ ' + e));
console.log(errores.length ? `\n✗ ${errores.length} error(es), ${avisos.length} aviso(s).` : `\n✓ Sin errores (${avisos.length} aviso(s)).`);
process.exit(errores.length ? 1 : 0);
