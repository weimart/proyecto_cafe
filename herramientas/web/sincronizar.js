#!/usr/bin/env node
/* ============================================================================
   sincronizar.js — Propaga config.js a lo que no puede leerlo en vivo.

     node herramientas/web/sincronizar.js          aplica los cambios
     node herramientas/web/sincronizar.js --ver    solo muestra qué cambiaría

   1. Datos estructurados de Google (JSON-LD) en index.html, entre las marcas
      ET:JSONLD:INICIO / ET:JSONLD:FIN: negocio, horarios, productos con precio
      y envío, política de devoluciones y preguntas frecuentes (sacadas del
      propio HTML, para que lo que ve Google sea lo que ve el cliente).
   2. Caché: cambia el ?v= de cada CSS/JS local por la huella de su contenido,
      así los navegadores bajan la versión nueva (Netlify guarda /assets un año).
   3. sitemap.xml: lastmod de la portada = config.actualizado.
   ============================================================================ */
'use strict';
const { fs, path, WEB, cargarConfig, hash, htmls } = require('./comun');
const SOLO_VER = process.argv.includes('--ver');
const ET = cargarConfig();
const D = ET.marca.dominio.replace(/\/$/, '');
const cambios = [];

function escribir(archivo, nuevo) {
  const viejo = fs.readFileSync(archivo, 'utf8');
  if (viejo === nuevo) return;
  const r = path.relative(WEB, archivo); if (!cambios.includes(r)) cambios.push(r);
  if (!SOLO_VER) fs.writeFileSync(archivo, nuevo);
}

// ── 1. JSON-LD ───────────────────────────────────────────────────────────────
function textoPlano(html) {
  return html.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
}
function faqDesdeHTML(html) {
  const out = [];
  const re = /<details>\s*<summary>([\s\S]*?)<\/summary>\s*<p[^>]*>([\s\S]*?)<\/p>\s*<\/details>/g;
  let m;
  while ((m = re.exec(html))) out.push({ '@type': 'Question', name: textoPlano(m[1]), acceptedAnswer: { '@type': 'Answer', text: textoPlano(m[2]) } });
  return out;
}

let ESPECIAL_LD = () => null;   // lo llena jsonld(): el Product del especial, para su página propia
function jsonld(html) {
  const org = D + '/#organizacion';
  const sameAs = [ET.redes.instagram, ET.redes.tiktok];
  if (/^https:\/\//.test(ET.google.perfilUrl || '')) sameAs.push(ET.google.perfilUrl);
  // Un OfferShippingDetails por zona (Google toma el más específico). Códigos ISO 3166-2 sin «CO-».
  const ISO = { 'Antioquia': 'ANT', 'San Andrés y Providencia': 'SAP', 'Amazonas': 'AMA', 'Guainía': 'GUA', 'Guaviare': 'GUV', 'Vaupés': 'VAU', 'Vichada': 'VID' };
  const envio = (precio) => ET.envio.zonas.filter((z) => z.tarifa > 0).map((z) => {
    const deptos = z.departamentos.includes('*') ? null : z.departamentos.map((d) => ISO[d]).filter(Boolean);
    const valor = (!z.sinEnvioGratis && ET.envio.gratisDesde > 0 && precio >= ET.envio.gratisDesde) ? 0 : z.tarifa;
    return {
      '@type': 'OfferShippingDetails',
      shippingLabel: z.nombre,
      shippingRate: { '@type': 'MonetaryAmount', value: String(valor), currency: ET.pago.moneda },
      shippingDestination: deptos && deptos.length ? { '@type': 'DefinedRegion', addressCountry: 'CO', addressRegion: deptos } : { '@type': 'DefinedRegion', addressCountry: 'CO' },
      deliveryTime: {
        '@type': 'ShippingDeliveryTime',
        handlingTime: { '@type': 'QuantitativeValue', minValue: 1, maxValue: 2, unitCode: 'DAY' },
        transitTime: { '@type': 'QuantitativeValue', minValue: z.id === 'antioquia' ? 1 : 2, maxValue: z.id === 'especial' ? 8 : 6, unitCode: 'DAY' }
      }
    };
  });
  const cafe = ET.cafe;
  const grafo = [
    {
      '@type': ['Organization', 'Store'], '@id': org, name: ET.marca.nombre, url: D + '/', slogan: ET.marca.eslogan,
      logo: D + '/assets/images/logo-grande.png', image: D + '/assets/images/og-image.jpg',
      description: `Café de especialidad de ${cafe.origen}: ${cafe.altitud.toLocaleString('es-CO')} m, ${String(cafe.puntaje).replace('.', ',')} puntos, tostión ${cafe.tostion.toLowerCase()}. En grano o molido, con envío a toda Colombia.`,
      telephone: '+' + ET.contacto.whatsapp, email: ET.contacto.correo, priceRange: '$$', currenciesAccepted: 'COP',
      paymentAccepted: 'Tarjeta de crédito, tarjeta débito, PSE, Nequi, transferencia',
      address: { '@type': 'PostalAddress', addressLocality: 'Santa Rosa de Osos', addressRegion: 'Antioquia', addressCountry: 'CO' },
      geo: { '@type': 'GeoCoordinates', latitude: 6.6483, longitude: -75.4617 },
      areaServed: { '@type': 'Country', name: 'Colombia' },
      openingHoursSpecification: ET.horariosSchema.map((h) => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: h.dias, opens: h.abre, closes: h.cierra })),
      contactPoint: { '@type': 'ContactPoint', telephone: '+' + ET.contacto.whatsapp, email: ET.contacto.correo, contactType: 'customer service', availableLanguage: 'Spanish', areaServed: 'CO' },
      sameAs
    },
    { '@type': 'WebSite', '@id': D + '/#sitio', url: D + '/', name: ET.marca.nombre, inLanguage: 'es-CO', publisher: { '@id': org } },
    {
      '@type': 'MerchantReturnPolicy', '@id': D + '/#devoluciones', applicableCountry: 'CO',
      returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow', merchantReturnDays: 5,
      returnMethod: 'https://schema.org/ReturnByMail', returnFees: 'https://schema.org/ReturnFeesCustomerResponsibility',
      merchantReturnLink: D + '/terminos.html'
    }
  ];
  ET.catalogo.forEach((p) => {
    grafo.push({
      '@type': 'Product', '@id': D + '/#cafe-' + p.id,
      name: `${cafe.nombre} ${p.tamano} — ${ET.marca.nombre}`,
      description: `${p.desc} ${cafe.origen}, ${cafe.altitud.toLocaleString('es-CO')} m, ${cafe.variedades.join(', ')}.${cafe.proceso ? ' Proceso ' + cafe.proceso.toLowerCase() + '.' : ''} Tostión ${cafe.tostion.toLowerCase()}. En grano o molido.`,
      image: D + '/assets/images/product-' + p.id + '.jpg', sku: 'ET-' + p.id.toUpperCase(),
      brand: { '@type': 'Brand', name: ET.marca.nombre },
      weight: { '@type': 'QuantitativeValue', value: p.gramos, unitCode: 'GRM' },
      countryOfOrigin: 'CO',
      offers: {
        '@type': 'Offer', url: D + '/#cafes', priceCurrency: ET.pago.moneda, price: String(p.precio),
        availability: 'https://schema.org/InStock', itemCondition: 'https://schema.org/NewCondition',
        seller: { '@id': org }, shippingDetails: envio(p.precio), hasMerchantReturnPolicy: { '@id': D + '/#devoluciones' }
      }
    });
  });
  // Edición limitada vigente (el JSON-LD se regenera en cada sincronizar: al
  // terminar la edición deja de salir). LimitedAvailability: hay pocas bolsas.
  const esp = ET.especialVigente();
  if (esp) {
    grafo.push({
      '@type': 'Product', '@id': D + '/#cafe-' + esp.id,
      name: `${esp.nombre} ${esp.tamano} — ${ET.marca.nombre}`,
      description: `Edición limitada. ${esp.perfil} ${esp.vereda ? 'Vereda ' + esp.vereda + ', ' : ''}${esp.origen}, ${esp.altitud.toLocaleString('es-CO')} m, ${String(esp.puntaje).replace('.', ',')} puntos.${esp.proceso ? ' Proceso ' + esp.proceso.toLowerCase() + '.' : ''}${esp.caficultor ? ' Caficultor: ' + esp.caficultor + '.' : ''} Notas: ${esp.notas.join(', ')}.`,
      image: D + '/assets/images/product-' + esp.id + '-2x.jpg', sku: 'ET-' + esp.id.toUpperCase(),
      brand: { '@type': 'Brand', name: ET.marca.nombre },
      weight: { '@type': 'QuantitativeValue', value: esp.gramos, unitCode: 'GRM' },
      countryOfOrigin: 'CO',
      offers: {
        '@type': 'Offer', url: esp.pagina ? D + '/' + esp.pagina : D + '/#cafe-del-mes', priceCurrency: ET.pago.moneda, price: String(esp.precio),
        ...(esp.hasta ? { priceValidUntil: esp.hasta } : {}),
        availability: 'https://schema.org/LimitedAvailability', itemCondition: 'https://schema.org/NewCondition',
        seller: { '@id': org }, shippingDetails: envio(esp.precio), hasMerchantReturnPolicy: { '@id': D + '/#devoluciones' }
      }
    });
  }
  ESPECIAL_LD = (e) => grafo.filter((x) => x['@id'] === D + '/#cafe-' + e.id)[0] || null;
  const faq = faqDesdeHTML(html);
  if (faq.length) grafo.push({ '@type': 'FAQPage', mainEntity: faq });
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': grafo }, null, 2);
}

const INDEX = path.join(WEB, 'index.html');
let index = fs.readFileSync(INDEX, 'utf8');
const ini = index.indexOf('<!-- ET:JSONLD:INICIO'), fin = index.indexOf('<!-- ET:JSONLD:FIN -->');
if (ini < 0 || fin < 0) { console.error('✗ index.html no tiene las marcas ET:JSONLD:INICIO / FIN'); process.exit(1); }
const cabeza = index.slice(ini, index.indexOf('-->', ini) + 3);
const bloque = cabeza + '\n  <script type="application/ld+json">\n' + jsonld(index).replace(/^/gm, '  ') + '\n  </script>\n  ';
index = index.slice(0, ini) + bloque + index.slice(fin);
escribir(INDEX, index);

// ── 1a. Página propia del café del mes (config.js → especiales[].pagina) ────
// Mismo Product que la portada, más la ruta de migas. Si la edición ya no está
// vigente, la página sigue en pie pero Google la ve como agotada.
(ET.especiales || []).filter((e) => e.pagina).forEach((e) => {
  const archivo = path.join(WEB, e.pagina);
  if (!fs.existsSync(archivo)) { console.error('✗ especiales: falta la página ' + e.pagina); process.exit(1); }
  let html = fs.readFileSync(archivo, 'utf8');
  const i = html.indexOf('<!-- ET:JSONLD:INICIO'), f = html.indexOf('<!-- ET:JSONLD:FIN -->');
  if (i < 0 || f < 0) { console.error('✗ ' + e.pagina + ' no tiene las marcas ET:JSONLD:INICIO / FIN'); process.exit(1); }
  const url = D + '/' + e.pagina;
  const base = ESPECIAL_LD(e);
  const prod = JSON.parse(JSON.stringify(base || {}));
  if (!base) {   // fuera de fechas: sin oferta vigente
    Object.assign(prod, { '@type': 'Product', name: e.nombre + ' ' + e.tamano + ' — ' + ET.marca.nombre, image: D + '/assets/images/product-' + e.id + '-2x.jpg',
      sku: 'ET-' + e.id.toUpperCase(), brand: { '@type': 'Brand', name: ET.marca.nombre }, description: e.perfil,
      offers: { '@type': 'Offer', url, priceCurrency: ET.pago.moneda, price: String(e.precio), availability: 'https://schema.org/OutOfStock' } });
  }
  prod['@id'] = url + '#producto';
  const migas = { '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Inicio', item: D + '/' },
    { '@type': 'ListItem', position: 2, name: 'Café del mes', item: D + '/#cafe-del-mes' },
    { '@type': 'ListItem', position: 3, name: e.corto || e.nombre, item: url }
  ] };
  const ld = JSON.stringify({ '@context': 'https://schema.org', '@graph': [prod, migas] }, null, 2);
  const cab = html.slice(i, html.indexOf('-->', i) + 3);
  html = html.slice(0, i) + cab + '\n  <script type="application/ld+json">\n' + ld.replace(/^/gm, '  ') + '\n  </script>\n  ' + html.slice(f);
  escribir(archivo, html);
});

// ── 1b. Cabecera y pie compartidos (plantillas/) en todas las páginas ──────
const PLANT = path.join(__dirname, 'plantillas');
const cabecera = fs.readFileSync(path.join(PLANT, 'cabecera.html'), 'utf8');
const pie = fs.readFileSync(path.join(PLANT, 'pie.html'), 'utf8');
function rellenar(tpl, archivo) {
  const rel = path.relative(WEB, archivo).split(path.sep);
  // 404.html se sirve en cualquier ruta: necesita rutas absolutas
  const P = rel[0] === '404.html' ? '/' : (rel.length > 1 ? '../'.repeat(rel.length - 1) : './');
  const esInicio = rel.length === 1 && rel[0] === 'index.html';
  const H = esInicio ? '' : P;
  const esBlog = rel[0] === 'blog' || rel[0] === 'blog.html';
  return tpl.split('{{P}}').join(P).split('{{H}}').join(H)
    .split('{{INICIO}}').join(esInicio ? '#inicio' : P)
    .split('{{ACTUAL_BLOG}}').join(esBlog ? ' aria-current="page"' : '');
}
function insertar(html, marca, contenido) {
  const ini = html.indexOf('<!-- ET:' + marca + ':INICIO'), fin = html.indexOf('<!-- ET:' + marca + ':FIN -->');
  if (ini < 0 || fin < 0) return html;
  const cab = html.slice(ini, html.indexOf('-->', ini) + 3);
  return html.slice(0, ini) + cab + '\n' + contenido + '  ' + html.slice(fin);
}
htmls().forEach((archivo) => {
  const html = fs.readFileSync(archivo, 'utf8');
  escribir(archivo, insertar(insertar(html, 'CABECERA', rellenar(cabecera, archivo)), 'PIE', rellenar(pie, archivo)));
});

// ── 2. ?v= por huella de contenido ──────────────────────────────────────────
htmls().forEach((archivo) => {
  const dir = path.dirname(archivo);
  const html = fs.readFileSync(archivo, 'utf8');
  const nuevo = html.replace(/((?:src|href)=["'])([^"'?#]+\.(?:css|js))\?v=[^"']*(["'])/g, (m, a, ruta, c) => {
    if (/^https?:/.test(ruta)) return m;
    const abs = ruta.startsWith('/') ? path.join(WEB, ruta) : path.resolve(dir, ruta);
    if (!fs.existsSync(abs)) return m;
    return a + ruta + '?v=' + hash(abs) + c;
  });
  escribir(archivo, nuevo);
});

// ── 3. sitemap ──────────────────────────────────────────────────────────────
const SM = path.join(WEB, 'sitemap.xml');
if (fs.existsSync(SM)) {
  const sm = fs.readFileSync(SM, 'utf8').replace(
    /(<loc>https:\/\/esenciaytaza\.com\/<\/loc>\s*<lastmod>)[^<]*(<\/lastmod>)/, '$1' + ET.actualizado + '$2');
  escribir(SM, sm);
}

console.log(cambios.length
  ? (SOLO_VER ? 'Cambiaría: ' : '✓ Actualizado: ') + cambios.join(', ')
  : '✓ Todo estaba al día.');
