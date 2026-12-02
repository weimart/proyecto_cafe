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

function jsonld(html) {
  const org = D + '/#organizacion';
  const sameAs = [ET.redes.instagram, ET.redes.tiktok];
  if (/^https:\/\//.test(ET.google.perfilUrl || '')) sameAs.push(ET.google.perfilUrl);
  const envio = (precio) => ({
    '@type': 'OfferShippingDetails',
    shippingRate: { '@type': 'MonetaryAmount', value: String(ET.costoEnvio(precio)), currency: ET.pago.moneda },
    shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'CO' },
    deliveryTime: {
      '@type': 'ShippingDeliveryTime',
      handlingTime: { '@type': 'QuantitativeValue', minValue: 1, maxValue: 2, unitCode: 'DAY' },
      transitTime: { '@type': 'QuantitativeValue', minValue: 2, maxValue: 6, unitCode: 'DAY' }
    }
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
      description: `${p.desc} ${cafe.origen}, ${cafe.altitud.toLocaleString('es-CO')} m, ${cafe.variedades.join(', ')}. Tostión ${cafe.tostion.toLowerCase()}. En grano o molido.`,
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

// ── 2. ?v= por huella de contenido ──────────────────────────────────────────
htmls().forEach((archivo) => {
  const dir = path.dirname(archivo);
  const html = fs.readFileSync(archivo, 'utf8');
  const nuevo = html.replace(/((?:src|href)=["'])([^"'?#]+\.(?:css|js))\?v=[^"']*(["'])/g, (m, a, ruta, c) => {
    if (/^https?:/.test(ruta)) return m;
    const abs = path.resolve(dir, ruta);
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
