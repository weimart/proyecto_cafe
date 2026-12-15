/* ============================================================================
   ESENCIA Y TAZA — Apps Script: Pedidos & Clientes
   Despliega como: Aplicación web → Ejecutar como: Yo → Acceso: Cualquier usuario
   =========================================================================== */

const SHEET_PEDIDOS  = '1hyx7y9qdXwfiXFlLsm4hcCCiBUm_tH3xzwvZ7uRBR4Y';
const SHEET_CLIENTES = '1brrITidrtD78AbLOagFTVLQ47KXqNzq7Bk1WflGDjBE';
// Medición de visitas (sin cookies): una fila por página vista o evento, en
// la hoja «Esencia y Taza — Visitas web» (carpeta «Ventas diarias»). Vacío =
// no se mide. Ver registrarVisita().
const SHEET_VISITAS  = '1kwbnrfgkr-N6QHnmAH9fy9AA1WohawIjByMnt0WT3Gw';
const EMAIL_VENDEDOR = 'comercial@esenciaytaza.com';
const WHATSAPP_VENDEDOR = '573022573244';

// Enlace para dejar reseña en el Perfil de Empresa de Google (Perfil →
// «Pedir opiniones»). Es el mismo valor que ENLACE en resenas-google.js.
// Vacío = el correo no muestra el botón.
const ENLACE_RESENAS = '';

// Debe coincidir con CLIENT_TOKEN en main.js / gracias.js. NO es un secreto
// (viaja en el JS público); solo filtra bots y llamadas directas triviales.
const CLIENT_TOKEN = 'et_cli_v1_9f3a2b7c1d';

// API pública de Wompi para verificar el estado real de una transacción.
const WOMPI_API = 'https://production.wompi.co/v1/transactions/';
// Comercio de Esencia y Taza en Wompi (datos públicos: GET /v1/merchants/<llave
// pública>). Sirven para comprobar que un pago confirmado desde el navegador
// es de ESTA tienda y no de otro comercio con la misma referencia y el mismo
// monto. WOMPI_PUBLIC_KEY debe coincidir con ET.pago.wompiPublicKey (verificar.js).
const WOMPI_PUBLIC_KEY = 'pub_prod_i8kgq0AwhbR6ZGuKKrvH1Nh6Fq8EnXZn';
const WOMPI_MERCHANT_ID = '459791';
const WOMPI_MERCHANT_NOMBRE = 'ESENCIA Y TAZA CAFE';

// Llaves secretas de Wompi: NO van en el código. Se guardan en
// Configuración del proyecto → Propiedades del script:
//   WOMPI_INTEGRITY_SECRET → Panel Wompi → Desarrolladores → "Integridad"
//   WOMPI_EVENTS_SECRET    → Panel Wompi → Desarrolladores → "Eventos"
function _secreto(nombre) {
  return PropertiesService.getScriptProperties().getProperty(nombre) || '';
}

// ── Catálogo (fuente autoritativa del precio) ─────────────────────────────────
// Debe coincidir con PRESENTACIONES en main.js. Si cambias un precio, cámbialo
// en los dos sitios: el que se cobra es SIEMPRE el de aquí.
const PRECIOS = { '125 g': 20000, '250 g': 33000, '500 g': 60000, '2.5 kg': 240000 };
const TIPOS   = ['En grano', 'Molido'];

// Cafés de edición limitada (el café de especialidad del mes). Deben coincidir
// con ET.especiales en config.js en id, nombre, tamaño, precio y fechas
// (verificar.js los compara). El navegador manda `producto` con el id; el
// precio y el nombre se toman de aquí.
// `cupo` = bolsas a la venta en la web. Cuentan todos los pedidos que no estén
// CANCELADO; un pago en línea sin terminar (PAGO_PENDIENTE) suelta su bolsa a
// los MINUTOS_APARTADO. Un pedido por WhatsApp que no se concretó: ponerle
// CANCELADO en la hoja para devolver la bolsa.
// Cambiar el cupo SIN publicar otra versión: Configuración del proyecto →
// Propiedades del script → CUPO_BOURBON_250G = número de bolsas (manda sobre
// el valor de aquí).
// `maxPorPedido` = tope de bolsas en un mismo pedido (entre todas las moliendas).
const ESPECIALES = {
  'bourbon-250g': { nombre: 'Café Bourbon Amarillo', tamano: '250 g', precio: 70000, cupo: 30, maxPorPedido: 3, desde: '2026-12-07', hasta: '' }   // hasta vacío = sin fecha de fin (se acaba con el cupo)
};
const MINUTOS_APARTADO = 30;          // pago en línea sin terminar: suelta la bolsa a los 30 min
const HORAS_APARTADO_WHATSAPP = 48;   // pedido por WhatsApp sin confirmar: suelta la bolsa a las 48 h
// Bolsas apartadas SIN pagar (pagos pendientes + WhatsApp sin confirmar) que
// cuentan contra el cupo. Así nadie puede «apartar» toda la edición con pedidos
// que nunca paga: como mucho se descuentan estas mientras se pagan.
const MAX_APARTADAS_SIN_PAGAR = 6;

// Envío por zonas (decisión del 2026-12-02, ver skill web-envios). Debe
// coincidir con ET.envio en config.js, donde solo se MUESTRA: el que se cobra
// es este. verificar.js compara los dos. La zona sale del departamento (y de
// la ciudad para la entrega local); se toma la primera zona que coincide.
const ENVIO = {
  gratisDesde: 0,   // 0 = sin envío gratis por monto (desde 2026-12-03), igual que config.js
  zonas: [
    { id: 'santa-rosa', tarifa: 0, departamentos: ['Antioquia'], ciudades: ['santa rosa de osos', 'santa rosa'] },
    { id: 'antioquia', tarifa: 10000, departamentos: ['Antioquia'] },
    { id: 'especial', tarifa: 35000, sinEnvioGratis: true, departamentos: ['San Andrés y Providencia', 'Amazonas', 'Guainía', 'Guaviare', 'Vaupés', 'Vichada'] },
    { id: 'nacional', tarifa: 15000, departamentos: ['*'] }
  ]
};
function _normTxt(s) {
  return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
}
function _zonaEnvio(departamento, ciudad) {
  const d = _normTxt(departamento), c = _normTxt(ciudad);
  for (let i = 0; i < ENVIO.zonas.length; i++) {
    const z = ENVIO.zonas[i];
    const okDepto = z.departamentos.indexOf('*') >= 0 || z.departamentos.some(function (x) { return _normTxt(x) === d; });
    const okCiudad = !z.ciudades || z.ciudades.some(function (x) { return c === _normTxt(x) || c.indexOf(_normTxt(x) + ' ') === 0; });
    if (okDepto && okCiudad) return z;
  }
  return ENVIO.zonas[ENVIO.zonas.length - 1];
}
function _costoEnvio(subtotal, departamento, ciudad) {
  const z = _zonaEnvio(departamento, ciudad);
  if (!z.tarifa) return 0;
  if (!z.sinEnvioGratis && ENVIO.gratisDesde > 0 && subtotal >= ENVIO.gratisDesde) return 0;
  return z.tarifa;
}

// Límites anti-abuso
const MAX_PEDIDOS_POR_MINUTO   = 12;  // global
const MAX_PEDIDOS_POR_TELEFONO = 4;   // pedidos nuevos de un mismo teléfono cada 30 min
const MAX_CORREOS_POR_HORA     = 30;  // correos de pedidos por WhatsApp (los de pagos verificados no cuentan)
const MAX_VISITAS_POR_MINUTO   = 120; // medición: lo que pase de aquí se descarta (robots)
const MAX_VISITAS_POR_DIA      = 5000;
const TOTAL_MAX_COP            = 5000000;
const MAX_ITEMS                = 30;

// Ejecuta esta función desde el editor para autorizar permisos (solo 1 vez)
function _autorizar() {
  const ss = SpreadsheetApp.openById(SHEET_PEDIDOS);
  Logger.log('✅ Sheet pedidos OK: ' + ss.getName());
  const ss2 = SpreadsheetApp.openById(SHEET_CLIENTES);
  Logger.log('✅ Sheet clientes OK: ' + ss2.getName());
  UrlFetchApp.fetch('https://production.wompi.co/v1/merchants/x', { muteHttpExceptions: true });
  Logger.log('✅ Permiso UrlFetch OK (verificación de pagos Wompi)');
  MailApp.sendEmail({
    to: EMAIL_VENDEDOR,
    subject: '✅ Esencia y Taza — Script de pedidos autorizado',
    body: 'El script de pedidos quedó correctamente autorizado. Ya puede recibir pedidos en línea.'
  });
  Logger.log('🎉 Autorización completa. El web app está listo.');
}

function _json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// ── Utilidades de seguridad ─────────────────────────────────────────────────
function _esc(v) {
  return String(v == null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
// Texto plano: quita caracteres de control y recorta longitud.
function _limpiar(v, max) {
  return String(v == null ? '' : v)
    .replace(/\p{Cc}+/gu, ' ')
    .trim()
    .slice(0, max || 300);
}
// Prefijo ' para que Sheets nunca interprete un campo como fórmula
// (p. ej. un nombre que empiece por =IMPORTXML(...)).
function _safeCelda(v) {
  const s = String(v == null ? '' : v);
  return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
}

// Error que se le puede mostrar al cliente tal cual. Cualquier otro error se
// responde con un mensaje genérico (no se filtran detalles internos).
function _errorCliente(msg) { const e = new Error(msg); e.cliente = true; return e; }

// Enlaces en nombre o dirección: con ellos alguien podría usar nuestro correo
// de confirmación para mandar un enlace engañoso a nombre de Esencia y Taza.
const _RE_ENLACE = /(https?:|www\.|[a-z0-9-]+\.(com|co|net|org|io|xyz|ly|me|info|app|link|site|online|top|click|shop|store|vip)\b|\/\/)/i;
function _sinEnlaces(v, campo) {
  if (_RE_ENLACE.test(v)) throw _errorCliente('Revisa ' + campo + ': no puede llevar enlaces ni direcciones web.');
  return v;
}

function _esEmail(v) {
  return /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/.test(v);
}

// Rechaza (y sanea) un pedido mal formado. Devuelve el objeto saneado o lanza Error.
function _validarPedido(d) {
  if (!d || typeof d !== 'object') throw _errorCliente('Pedido inválido');

  const nombre   = _limpiar(d.nombre, 100);
  const email    = _limpiar(d.email, 120).toLowerCase();
  const telefono = _limpiar(d.telefono, 25).replace(/[^\d+\s()-]/g, '');

  if (nombre.length < 2)        throw _errorCliente('Nombre inválido');
  if (!_esEmail(email))         throw _errorCliente('Correo inválido');
  if (telefono.replace(/\D/g, '').length < 7) throw _errorCliente('Teléfono inválido');
  _sinEnlaces(nombre, 'el nombre');

  // El total se recalcula aquí con PRECIOS: se ignoran el total y los precios
  // que mande el navegador (se pueden manipular).
  const crudos = Array.isArray(d.items) ? d.items.slice(0, MAX_ITEMS) : [];
  const items = [];
  crudos.forEach(function (i) {
    const tamano   = _limpiar(i && i.tamano, 20);
    const tipo     = _limpiar(i && i.tipo, 20);
    const producto = _limpiar(i && i.producto, 40);
    const cantidad = parseInt(i && i.cantidad, 10);
    let nombreItem = 'Café Origen Caicedo', precio;
    if (producto) {
      const esp = _especialVigente(producto);
      if (!esp) throw _errorCliente('Esa edición limitada ya terminó. Quítala del carrito para seguir con tu pedido.');
      if (tamano !== esp.tamano) throw _errorCliente('Producto inválido');
      nombreItem = esp.nombre; precio = esp.precio;
    } else {
      if (!PRECIOS.hasOwnProperty(tamano)) throw _errorCliente('Producto inválido');
      precio = PRECIOS[tamano];
    }
    if (TIPOS.indexOf(tipo) < 0)          throw _errorCliente('Molienda inválida');
    if (!(cantidad >= 1 && cantidad <= 99)) throw _errorCliente('Cantidad inválida');
    items.push({ producto: producto, nombre: nombreItem, tamano: tamano, tipo: tipo,
                 precio: precio, cantidad: cantidad });
  });
  if (!items.length) throw _errorCliente('Carrito vacío');

  // Tope por pedido de cada edición limitada (sumando sus moliendas)
  const porEspecial = {};
  items.forEach(function (i) { if (i.producto) porEspecial[i.producto] = (porEspecial[i.producto] || 0) + i.cantidad; });
  Object.keys(porEspecial).forEach(function (id) {
    const tope = ESPECIALES[id].maxPorPedido;
    if (tope && porEspecial[id] > tope)
      throw _errorCliente('Máximo ' + tope + ' bolsas de ' + ESPECIALES[id].nombre + ' por pedido. Ajusta la cantidad en el carrito.');
  });

  const subtotal = items.reduce(function (s, i) { return s + i.precio * i.cantidad; }, 0);
  const envio    = _costoEnvio(subtotal, d.departamento, d.ciudad);
  const total    = subtotal + envio;
  if (total > TOTAL_MAX_COP) throw _errorCliente('Total inválido');

  const fmt = function (v) { return '$' + Number(v).toLocaleString('es-CO'); };
  const productos = items.map(function (i) {
    return '• ' + i.cantidad + 'x ' + i.nombre + ' ' + i.tamano + ' (' + i.tipo + ') — ' + fmt(i.precio * i.cantidad);
  }).join('\n') + '\n• Envío — ' + (envio ? fmt(envio)
    : (_zonaEnvio(d.departamento, d.ciudad).id === 'santa-rosa' ? 'entrega local en Santa Rosa de Osos, sin costo (VERIFICAR que la dirección sea del pueblo)' : 'gratis'));

  const referencia = _limpiar(d.referencia, 40).replace(/[^A-Za-z0-9_-]/g, '');
  if (!referencia) throw _errorCliente('Referencia inválida');
  // La referencia trae la hora del pedido (ET-<ms>-XXXX) y con ella se suelta
  // la bolsa apartada: no se acepta una hora inventada (más de un día de
  // diferencia), que dejaría la bolsa apartada indefinidamente.
  const mRef = /^ET-(\d{13})-[A-Z0-9]{1,4}$/.exec(referencia);
  if (!mRef || Math.abs(Date.now() - Number(mRef[1])) > 864e5)
    throw _errorCliente('No pudimos registrar el pedido. Revisa que la fecha y la hora de tu celular o computador estén bien e intenta de nuevo.');

  const departamento = _limpiar(d.departamento, 60), ciudad = _limpiar(d.ciudad, 60);
  const direccion = _limpiar(d.direccion, 200), complemento = _limpiar(d.complemento, 120);
  const razonSocial = _limpiar(d.razonSocial, 140);
  _sinEnlaces(departamento + ' ' + ciudad, 'la ciudad');
  _sinEnlaces(direccion + ' ' + complemento, 'la dirección');
  _sinEnlaces(razonSocial, 'la razón social');

  return {
    accion:       'nuevo_pedido',
    idPedido:     referencia,
    referencia:   referencia,
    metodo:       d.metodo === 'wompi' ? 'wompi' : 'whatsapp',
    productos:    productos,
    subtotal:     subtotal,
    envio:        envio,
    total:        total,
    items:        items,
    nombre:       nombre,
    email:        email,
    telefono:     telefono,
    departamento: departamento,
    ciudad:       ciudad,
    direccion:    direccion,
    complemento:  complemento,
    factura:      d.factura === true || d.factura === 'true',
    // Permiso para el recordatorio de recompra por WhatsApp (casilla sin marcar por defecto)
    recordatorio: d.recordatorio === true || d.recordatorio === 'true',
    tipoDoc:      _limpiar(d.tipoDoc, 10).replace(/[^A-Za-z]/g, ''),
    numeroDoc:    _limpiar(d.numeroDoc, 20).replace(/[^0-9A-Za-z-]/g, ''),
    razonSocial:  razonSocial
  };
}

function _correoClienteOk(email) {
  try {
    const cache = CacheService.getScriptCache();
    const clave = 'mail_' + Utilities.base64EncodeWebSafe(
      Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, String(email)));
    if (cache.get(clave)) return false;
    cache.put(clave, '1', 600);
    return true;
  } catch (err) {
    return true;
  }
}

// Límite de tasa global por minuto. (Ya no hay bloqueo por correo: hacía que
// un cliente que reintentaba el pago perdiera el pedido sin enterarse.)
function _rateOk() {
  try {
    const cache = CacheService.getScriptCache();
    const gKey  = 'ped_g_' + Math.floor(Date.now() / 60000);
    const g     = Number(cache.get(gKey) || 0) + 1;
    cache.put(gKey, String(g), 120);
    return g <= MAX_PEDIDOS_POR_MINUTO;
  } catch (err) {
    return true;
  }
}

// Tope de correos por hora para pedidos por WhatsApp (los manda cualquiera que
// llene el formulario). Al pasarlo se avisa UNA vez al vendedor y se dejan de
// mandar hasta la hora siguiente; los pedidos se siguen guardando en la hoja.
function _correoPedidoOk() {
  try {
    const cache = CacheService.getScriptCache();
    const clave = 'mail_h_' + Math.floor(Date.now() / 3600000);
    const n = Number(cache.get(clave) || 0) + 1;
    cache.put(clave, String(n), 7200);
    if (n === MAX_CORREOS_POR_HORA + 1) {
      MailApp.sendEmail({
        to: EMAIL_VENDEDOR,
        subject: '⚠️ Esencia y Taza — muchos pedidos por WhatsApp en la última hora',
        body: 'Llegaron más de ' + MAX_CORREOS_POR_HORA + ' pedidos por WhatsApp en la última hora. ' +
              'Se siguen guardando en la hoja, pero los correos se pausan hasta la próxima hora.\n\n' +
              'Si no reconoces esos pedidos puede ser un robot: márcalos CANCELADO en la hoja.\n' +
              'https://docs.google.com/spreadsheets/d/' + SHEET_PEDIDOS
      });
    }
    return n <= MAX_CORREOS_POR_HORA;
  } catch (err) {
    return true;
  }
}

// Pedidos nuevos de este teléfono en los últimos 30 minutos.
function _pedidosRecientesDe(filas, telefono) {
  const tel = String(telefono).replace(/\D/g, '').slice(-10);
  if (!tel) return 0;
  const limite = Date.now() - 30 * 60000;
  let n = 0;
  for (let r = 1; r < filas.length; r++) {
    if (String(filas[r][8]).replace(/\D/g, '').slice(-10) === tel && _msPedido(filas[r]) >= limite) n++;
  }
  return n;
}

function _sha256Hex(texto) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, texto, Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 0xFF).toString(16)).slice(-2); }).join('');
}

// Firma de integridad de Wompi, calculada con el monto que guardó el servidor.
function _firmaIntegridad(referencia, montoEnCentavos) {
  const secreto = _secreto('WOMPI_INTEGRITY_SECRET');
  if (!secreto) throw new Error('Falta WOMPI_INTEGRITY_SECRET en las propiedades del script');
  return _sha256Hex(referencia + montoEnCentavos + 'COP' + secreto);
}

// ── Ediciones limitadas: vigencia y bolsas disponibles ───────────────────────
function _especialVigente(id) {
  if (!ESPECIALES.hasOwnProperty(id)) return null;
  const e = ESPECIALES[id];
  const hoy = Utilities.formatDate(new Date(), 'America/Bogota', 'yyyy-MM-dd');
  if ((e.desde && hoy < e.desde) || (e.hasta && hoy > e.hasta)) return null;
  return e;
}

function _cupoDe(id) {
  const prop = _secreto('CUPO_' + id.toUpperCase().replace(/[^A-Z0-9]/g, '_'));
  const n = parseInt(prop, 10);
  return prop !== '' && n >= 0 ? n : ESPECIALES[id].cupo;
}

// Momento en que se creó el pedido: va en la referencia (ET-<ms>-XXXX).
function _msPedido(fila) {
  const m = /^ET-(\d{13})-/.exec(String(fila[3]));
  if (m) return Number(m[1]);
  return fila[1] instanceof Date ? fila[1].getTime() : 0;
}

// Bolsas de una edición ya comprometidas en la hoja de pedidos:
// vendidas (PAGADO o cualquier estado que el vendedor haya puesto, salvo
// CANCELADO) + apartadas sin pagar, estas con tope MAX_APARTADAS_SIN_PAGAR.
// Un pago en línea sin terminar aparta 30 min; un WhatsApp sin confirmar, 48 h
// (al confirmarlo, cambiarle el estado en la hoja, p. ej. a CONFIRMADO).
function _comprometidas(filas, esp) {
  const nombre = esp.nombre.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp('(\\d+)x ' + nombre + ' ' + esp.tamano, 'g');
  const ahora = Date.now();
  const limitePago = ahora - MINUTOS_APARTADO * 60000;
  const limiteWA   = ahora - HORAS_APARTADO_WHATSAPP * 3600000;
  let vendidas = 0, apartadas = 0;
  for (let r = 1; r < filas.length; r++) {
    const estado = String(filas[r][2]);
    if (estado === 'CANCELADO') continue;
    const sinPagar = estado === 'PAGO_PENDIENTE' || estado === 'WHATSAPP_PENDIENTE';
    if (estado === 'PAGO_PENDIENTE' && _msPedido(filas[r]) < limitePago) continue;
    if (estado === 'WHATSAPP_PENDIENTE' && _msPedido(filas[r]) < limiteWA) continue;
    const txt = String(filas[r][4]);
    let m, n = 0;
    re.lastIndex = 0;
    while ((m = re.exec(txt))) n += Number(m[1]);
    if (sinPagar) apartadas += n; else vendidas += n;
  }
  return vendidas + Math.min(apartadas, MAX_APARTADAS_SIN_PAGAR);
}

function _disponibles(filas, id) {
  const esp = _especialVigente(id);
  if (!esp) return 0;
  return Math.max(0, _cupoDe(id) - _comprometidas(filas, esp));
}

// GET ?accion=cupos → { ok, cupos: { id: { disponibles, cupo } } } (caché 60 s)
function cupos() {
  const cache = CacheService.getScriptCache();
  const enCache = cache.get('cupos');
  if (enCache) return JSON.parse(enCache);
  const hoja = SpreadsheetApp.openById(SHEET_PEDIDOS).getSheetByName('Pedidos');
  const filas = hoja ? hoja.getDataRange().getValues() : [];
  const out = { ok: true, cupos: {} };
  Object.keys(ESPECIALES).forEach(function (id) {
    if (_especialVigente(id)) out.cupos[id] = { disponibles: _disponibles(filas, id), cupo: _cupoDe(id) };
  });
  cache.put('cupos', JSON.stringify(out), 60);
  return out;
}

// ── Medición de visitas ──────────────────────────────────────────────────────
// POST { accion:'visita', evento, pagina, origen, app, dispositivo, entrada }
// desde sitio.js. Sin cookies, sin IP (Apps Script no la recibe) y sin datos
// de la persona: solo qué página, de dónde llegó (sitio o utm_source), si
// abrió desde la app de Instagram/Facebook/TikTok y el tipo de aparato.
// Todo se valida contra listas cerradas; con topes por minuto y por día.
const EVENTOS_VISITA = ['vista', 'carrito', 'whatsapp'];
const APPS_VISITA = ['instagram', 'facebook', 'tiktok', ''];
const DISPOSITIVOS_VISITA = ['celular', 'tableta', 'computador'];
function registrarVisita(d) {
  if (!SHEET_VISITAS) return { ok: true };
  const evento = EVENTOS_VISITA.indexOf(d.evento) >= 0 ? d.evento : '';
  const dispositivo = DISPOSITIVOS_VISITA.indexOf(d.dispositivo) >= 0 ? d.dispositivo : '';
  if (!evento || !dispositivo) return { ok: false };
  const app = APPS_VISITA.indexOf(d.app || '') >= 0 ? (d.app || '') : '';
  let pagina = _limpiar(d.pagina, 80).toLowerCase();
  if (!/^\/[a-z0-9\/._-]*$/.test(pagina)) pagina = '(otra)';
  let origen = _limpiar(d.origen, 40).toLowerCase().replace(/^www\./, '');
  if (!/^[a-z0-9._-]*$/.test(origen)) origen = '(otro)';
  try {
    const cache = CacheService.getScriptCache();
    const ahora = Date.now();
    const kMin = 'vis_m_' + Math.floor(ahora / 60000);
    const kDia = 'vis_d_' + Utilities.formatDate(new Date(), 'America/Bogota', 'yyyyMMdd');
    const nMin = Number(cache.get(kMin) || 0) + 1;
    const nDia = Number(cache.get(kDia) || 0) + 1;
    cache.put(kMin, String(nMin), 120);
    cache.put(kDia, String(nDia), 21600 * 4);
    if (nMin > MAX_VISITAS_POR_MINUTO || nDia > MAX_VISITAS_POR_DIA) return { ok: false };
  } catch (err) { /* sin caché se registra igual */ }
  const hoja = SpreadsheetApp.openById(SHEET_VISITAS).getSheets()[0];
  hoja.appendRow([
    Utilities.formatDate(new Date(), 'America/Bogota', 'yyyy-MM-dd HH:mm'),
    evento, _safeCelda(pagina), _safeCelda(origen || '(directo)'), app, dispositivo, d.entrada === true ? 'sí' : 'no'
  ]);
  return { ok: true };
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (String(p.token || '') !== CLIENT_TOKEN) return _json({ error: 'No autorizado' });
  if (p.accion === 'confirmar_pago') return _json(confirmarPago(p));
  if (p.accion === 'cupos') return _json(cupos());
  return _json({ status: 'ok' });
}

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);

    // Evento de Wompi (webhook). No trae CLIENT_TOKEN: se valida con su checksum.
    if (data && data.event && data.signature) return _json(eventoWompi(data));

    if (String(data.token || '') !== CLIENT_TOKEN) return _json({ error: 'No autorizado' });

    if (data.accion === 'visita') return _json(registrarVisita(data));

    if (data.accion === 'nuevo_pedido') {
      const limpio = _validarPedido(data);
      if (!_rateOk()) return _json({ error: 'Demasiadas solicitudes. Intenta en un momento.' });
      return _json(guardarPedido(limpio));
    }
    if (data.accion === 'confirmar_pago') return _json(confirmarPago(data));
    return _json({ error: 'Acción desconocida' });
  } catch (err) {
    if (err && err.cliente) return _json({ error: err.message, cliente: true });
    console.error(err);
    return _json({ error: 'No pudimos registrar el pedido en este momento. Intenta de nuevo o escríbenos por WhatsApp.' });
  }
}

// ── Guardar pedido nuevo ──────────────────────────────────────────────────────
function guardarPedido(data) {
  const lock = LockService.getScriptLock();
  try { lock.waitLock(20000); } catch (e) { return { ok: false, error: 'Sistema ocupado, reintenta' }; }
  try {
    const ssPedidos = SpreadsheetApp.openById(SHEET_PEDIDOS);
    let hoja = ssPedidos.getSheetByName('Pedidos');
    if (!hoja) {
      hoja = ssPedidos.insertSheet('Pedidos');
      hoja.appendRow([
        'ID Pedido','Fecha','Estado','Referencia','Productos','Total (COP)',
        'Nombre','Email','Teléfono','Departamento','Ciudad','Dirección','Complemento',
        'Tipo Doc','Número Doc','Razón Social','Requiere Factura','ID Transacción Wompi'
      ]);
      hoja.getRange(1,1,1,18).setFontWeight('bold');
    }

    // Idempotente: si el navegador reenvía la misma referencia, no se duplica
    // y se cobra el total que ya quedó guardado.
    const previo = _buscarFila(hoja, data.referencia);
    if (previo.fila >= 0) {
      data.total = Number(previo.filas[previo.fila][5]) || data.total;
    } else {
      if (_pedidosRecientesDe(previo.filas, data.telefono) >= MAX_PEDIDOS_POR_TELEFONO)
        return { ok: false, cliente: true, error: 'Ya registramos varios pedidos con este teléfono hace poco. Espera unos minutos o escríbenos por WhatsApp.' };
      // Ediciones limitadas: se revisa dentro del candado para no vender de más
      // si dos personas compran la última bolsa al mismo tiempo.
      const pedidas = {};
      data.items.forEach(function (i) { if (i.producto) pedidas[i.producto] = (pedidas[i.producto] || 0) + i.cantidad; });
      for (const id in pedidas) {
        const disp = _disponibles(previo.filas, id);
        if (pedidas[id] > disp) {
          const nom = ESPECIALES[id].nombre;
          return { ok: false, cliente: true, agotado: true, producto: id, disponibles: disp,
                   error: disp > 0 ? (disp === 1 ? 'Solo queda 1 bolsa' : 'Solo quedan ' + disp + ' bolsas') + ' de ' + nom + '. Ajusta la cantidad en el carrito.'
                                   : 'Se agotó el ' + nom + '. Quítalo del carrito para seguir con tu pedido.' };
        }
      }
      if (Object.keys(pedidas).length) CacheService.getScriptCache().remove('cupos');
      _asegurarEncabezado(hoja, 19, 'Recordatorio WhatsApp');
      _agregarFila(hoja, data);
      _upsertCliente(data);
      if (data.metodo === 'whatsapp' && _correoPedidoOk()) {
        _notificarVendedor(data, data.idPedido, null);
        // Un bot podría usar el formulario para mandar correos con tu marca a
        // cualquier dirección: máximo un correo por destinatario cada 10 min.
        if (_correoClienteOk(data.email)) _confirmarCliente(data, data.idPedido, null);
      }
      // Para Wompi: los emails se envían al confirmar el pago (ya verificado).
    }
  } finally {
    lock.releaseLock();
  }

  const resp = { ok: true, idPedido: data.idPedido, referencia: data.referencia,
                 subtotal: data.subtotal, envio: data.envio, total: data.total };
  if (data.metodo === 'wompi') {
    resp.montoEnCentavos = String(data.total * 100);
    resp.firma = _firmaIntegridad(data.referencia, resp.montoEnCentavos);
  }
  return resp;
}

// Devuelve { filas, fila } con la fila (base 0, sin encabezado = 1..n) de una referencia, o -1.
function _buscarFila(hoja, referencia) {
  const filas = hoja.getDataRange().getValues();
  for (let i = 1; i < filas.length; i++) {
    if (String(filas[i][3]) === referencia) return { filas: filas, fila: i };
  }
  return { filas: filas, fila: -1 };
}

function _agregarFila(hoja, data) {
  const fecha = Utilities.formatDate(new Date(), 'America/Bogota', 'dd/MM/yyyy HH:mm:ss');
  const estado = data.metodo === 'wompi' ? 'PAGO_PENDIENTE' : 'WHATSAPP_PENDIENTE';

  const safe = _safeCelda;

  hoja.appendRow([
    safe(data.idPedido), fecha, estado, safe(data.referencia),
    safe(data.productos), data.total,
    safe(data.nombre), safe(data.email), safe(data.telefono),
    safe(data.departamento), safe(data.ciudad), safe(data.direccion), safe(data.complemento),
    safe(data.tipoDoc), safe(data.numeroDoc), safe(data.razonSocial),
    data.factura ? 'Sí' : 'No', '',
    data.recordatorio ? 'Sí' : 'No'
  ]);
}

// Agrega un encabezado al final de la fila 1 si todavía no existe (hojas creadas
// antes de que existiera la columna). No mueve ni renombra las demás.
function _asegurarEncabezado(hoja, columna, titulo) {
  const celda = hoja.getRange(1, columna);
  if (!String(celda.getValue())) celda.setValue(titulo).setFontWeight('bold');
}

// ¿La transacción es de nuestro comercio? 'si' | 'no' | 'desconocido' (Wompi no
// mandó los datos del comercio). Se acepta cualquiera de sus identificadores.
function _comercioDe(txn) {
  const m = txn && txn.merchant;
  if (!m || typeof m !== 'object') return 'desconocido';
  const ids = [m.id, m.public_key, m.merchant_id].filter(function (x) { return x != null; }).map(String);
  if (ids.indexOf(WOMPI_MERCHANT_ID) >= 0 || ids.indexOf(WOMPI_PUBLIC_KEY) >= 0) return 'si';
  // El nombre no basta para aceptar (otro comercio podría llamarse igual), pero
  // si coincide y el id viene en otro formato, se deja para revisar a mano.
  if (_normTxt(m.name) === _normTxt(WOMPI_MERCHANT_NOMBRE)) return 'desconocido';
  return ids.length || m.name ? 'no' : 'desconocido';
}

// ── Confirmar pago Wompi (con verificación real contra la API de Wompi) ───────
// `desdeWompi` = viene del evento firmado con NUESTRA llave de eventos, así que
// la transacción es de este comercio. Desde el navegador (gracias.html) se
// comprueba además el comercio de la transacción.
function confirmarPago(data, desdeWompi) {
  const referencia   = _limpiar(data.referencia, 40).replace(/[^A-Za-z0-9_-]/g, '');
  const transaccionId = _limpiar(data.transaccionId, 64).replace(/[^A-Za-z0-9_-]/g, '');
  if (!referencia || !transaccionId) return { ok: false, error: 'Faltan datos' };

  const lock = LockService.getScriptLock();
  try { lock.waitLock(20000); } catch (e) { return { ok: false, error: 'Sistema ocupado' }; }
  try {
    const ssPedidos = SpreadsheetApp.openById(SHEET_PEDIDOS);
    const hoja = ssPedidos.getSheetByName('Pedidos');
    if (!hoja) return { ok: false, error: 'Hoja no encontrada' };

    const busq  = _buscarFila(hoja, referencia);
    const filas = busq.filas;
    const fila  = busq.fila;
    if (fila < 0) return { ok: false, error: 'Referencia no encontrada' };

    // Ya procesado → idempotente, no re-notificar.
    if (String(filas[fila][2]) === 'PAGADO') return { ok: true, yaProcesado: true };

    // ── Verificación con Wompi ──
    let txn;
    try {
      const resp = UrlFetchApp.fetch(WOMPI_API + encodeURIComponent(transaccionId), { muteHttpExceptions: true });
      if (resp.getResponseCode() !== 200) return { ok: false, error: 'No se pudo verificar con Wompi' };
      txn = JSON.parse(resp.getContentText()).data;
    } catch (e) {
      return { ok: false, error: 'Error verificando el pago' };
    }
    if (!txn) return { ok: false, error: 'Transacción no encontrada en Wompi' };

    const totalEsperado = Number(filas[fila][5]) || 0;
    const okStatus = txn.status === 'APPROVED';
    const okRef    = String(txn.reference || '') === referencia;
    const okMonto  = Number(txn.amount_in_cents || 0) === Math.round(totalEsperado * 100);

    if (!okStatus || !okRef || !okMonto) {
      return { ok: false, error: 'El pago no coincide o no está aprobado', status: txn.status || '' };
    }
    // Pago de OTRO comercio con la misma referencia y monto: no se marca.
    const comercio = desdeWompi === true ? 'si' : _comercioDe(txn);
    if (comercio === 'no') {
      // No se marca PAGADO. Si el pago sí era nuestro, el evento de Wompi lo
      // confirma enseguida; igual se avisa al vendedor para revisarlo.
      try {
        const cache = CacheService.getScriptCache();
        if (cache.get('alerta_' + transaccionId)) throw new Error('ya avisado');
        cache.put('alerta_' + transaccionId, '1', 21600);
        MailApp.sendEmail({
          to: EMAIL_VENDEDOR,
          subject: '⚠️ Pago no reconocido — pedido ' + referencia,
          body: 'Se intentó confirmar el pedido ' + referencia + ' con la transacción ' + transaccionId +
                ', pero Wompi la reporta de otro comercio. El pedido NO se marcó PAGADO.\n\n' +
                'Revisa en tu panel de Wompi si ese pago te llegó antes de despachar.'
        });
      } catch (e) {}
      return { ok: false, error: 'El pago no corresponde a esta tienda' };
    }

    hoja.getRange(fila + 1, 3).setValue('PAGADO');
    hoja.getRange(fila + 1, 18).setValue(transaccionId);

    const pedido = {
      idPedido: filas[fila][0], productos: filas[fila][4], total: filas[fila][5],
      nombre: filas[fila][6], email: filas[fila][7], telefono: filas[fila][8],
      departamento: filas[fila][9], ciudad: filas[fila][10],
      direccion: filas[fila][11], complemento: filas[fila][12],
      tipoDoc: filas[fila][13], numeroDoc: filas[fila][14],
      razonSocial: filas[fila][15], factura: filas[fila][16] === 'Sí', metodo: 'wompi'
    };
    pedido.verificarComercio = comercio !== 'si';
    _notificarVendedor(pedido, pedido.idPedido, transaccionId);
    _confirmarCliente(pedido, pedido.idPedido, transaccionId);
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

// ── Webhook de Wompi ─────────────────────────────────────────────────────────
// Panel Wompi → Desarrolladores → URL de eventos = la URL /exec de este script.
// Confirma el pago aunque el cliente nunca regrese a gracias.html, y resuelve
// los pagos PSE/Nequi que quedan PENDING y se aprueban minutos después.
function eventoWompi(evt) {
  const secreto = _secreto('WOMPI_EVENTS_SECRET');
  if (!secreto) return { ok: false, error: 'Falta WOMPI_EVENTS_SECRET' };

  // checksum = SHA256( valores de signature.properties + timestamp + secreto )
  const props = (evt.signature && evt.signature.properties) || [];
  const valores = props.map(function (ruta) {
    return String(ruta.split('.').reduce(function (o, k) { return o == null ? o : o[k]; }, evt.data));
  }).join('');
  const calculado = _sha256Hex(valores + evt.timestamp + secreto);
  if (calculado !== String(evt.signature.checksum || '').toLowerCase()) {
    return { ok: false, error: 'Checksum inválido' };
  }

  if (evt.event !== 'transaction.updated') return { ok: true, ignorado: evt.event };
  const txn = (evt.data && evt.data.transaction) || {};

  if (txn.status === 'APPROVED') {
    // confirmarPago vuelve a consultar la API de Wompi y compara referencia y monto.
    return confirmarPago({ referencia: txn.reference, transaccionId: txn.id }, true);
  }
  if (['DECLINED', 'VOIDED', 'ERROR'].indexOf(txn.status) >= 0) {
    return marcarPagoFallido(txn.reference, txn.id, txn.status);
  }
  return { ok: true, status: txn.status };
}

function marcarPagoFallido(referenciaCruda, transaccionIdCruda, status) {
  const referencia = _limpiar(referenciaCruda, 40).replace(/[^A-Za-z0-9_-]/g, '');
  const lock = LockService.getScriptLock();
  try { lock.waitLock(20000); } catch (e) { return { ok: false, error: 'Sistema ocupado' }; }
  try {
    const hoja = SpreadsheetApp.openById(SHEET_PEDIDOS).getSheetByName('Pedidos');
    if (!hoja) return { ok: false, error: 'Hoja no encontrada' };
    const busq = _buscarFila(hoja, referencia);
    if (busq.fila < 0) return { ok: false, error: 'Referencia no encontrada' };
    // Solo se toca un pedido que sigue esperando pago; nunca uno ya PAGADO.
    if (String(busq.filas[busq.fila][2]) !== 'PAGO_PENDIENTE') return { ok: true, sinCambios: true };
    hoja.getRange(busq.fila + 1, 3).setValue('CANCELADO');
    hoja.getRange(busq.fila + 1, 18).setValue(
      _limpiar(transaccionIdCruda, 64).replace(/[^A-Za-z0-9_-]/g, '') + ' (' + _limpiar(status, 20) + ')');
    return { ok: true, cancelado: true };
  } finally {
    lock.releaseLock();
  }
}

// ── Upsert cliente ────────────────────────────────────────────────────────────
function _upsertCliente(data) {
  const ss = SpreadsheetApp.openById(SHEET_CLIENTES);
  let hoja = ss.getSheetByName('Clientes');
  if (!hoja) {
    hoja = ss.insertSheet('Clientes');
    hoja.appendRow([
      'Primera Compra','Última Compra','Nombre','Email','Teléfono',
      'Departamento','Ciudad','Dirección','Tipo Doc','Número Doc',
      'Razón Social','Total Pedidos','Total Acumulado (COP)'
    ]);
    hoja.getRange(1,1,1,13).setFontWeight('bold');
  }

  _asegurarEncabezado(hoja, 14, 'Recordatorio WhatsApp');
  const fecha = Utilities.formatDate(new Date(), 'America/Bogota', 'dd/MM/yyyy HH:mm:ss');
  const filas = hoja.getDataRange().getValues();

  for (let i = 1; i < filas.length; i++) {
    if (filas[i][3] === data.email || filas[i][4] === data.telefono) {
      hoja.getRange(i+1, 2).setValue(fecha);
      hoja.getRange(i+1, 12).setValue((Number(filas[i][11]) || 0) + 1);
      hoja.getRange(i+1, 13).setValue((Number(filas[i][12]) || 0) + Number(data.total));
      // Solo se registra el «sí»: no marcar la casilla en otro pedido no borra un
      // permiso anterior. Quien responde NO se anota a mano como «No».
      if (data.recordatorio && !/^no/i.test(String(filas[i][13] || '')))
        hoja.getRange(i+1, 14).setValue('Sí ' + fecha.slice(0, 10));
      return;
    }
  }

  const safe = _safeCelda;
  hoja.appendRow([
    fecha, fecha,
    safe(data.nombre), safe(data.email), safe(data.telefono),
    safe(data.departamento), safe(data.ciudad), safe(data.direccion),
    safe(data.tipoDoc), safe(data.numeroDoc), safe(data.razonSocial),
    1, Number(data.total),
    data.recordatorio ? 'Sí ' + fecha.slice(0, 10) : ''
  ]);
}

// ── Email de confirmación al cliente ─────────────────────────────────────────
function _confirmarCliente(p, idPedido, transaccionId) {
  if (!p.email) return;

  const fecha    = Utilities.formatDate(new Date(), 'America/Bogota', 'dd/MM/yyyy HH:mm');
  const metodo   = p.metodo === 'wompi' ? 'Pago en línea (Wompi)' : 'Pedido por WhatsApp';
  const idE      = _esc(idPedido);
  const txnLinea = transaccionId ? `<tr><td style="color:#6B4226;padding:4px 0">ID transacción</td><td style="font-weight:600;text-align:right">${_esc(transaccionId)}</td></tr>` : '';
  const factLinea = p.factura
    ? `<tr><td style="color:#6B4226;padding:4px 0">Documento</td><td style="font-weight:600;text-align:right">${_esc(p.tipoDoc)}: ${_esc(p.numeroDoc)}${p.razonSocial ? ' — ' + _esc(p.razonSocial) : ''}</td></tr>`
    : '';
  const complemento = p.complemento ? `, ${_esc(p.complemento)}` : '';

  const waUrl = `https://wa.me/573022573244?text=${encodeURIComponent('Hola Esencia y Taza, tengo una consulta sobre mi pedido ' + idPedido)}`;

  const html = `<!DOCTYPE html>
<html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Confirmación de pedido</title></head>
<body style="margin:0;padding:0;background:#FAF5EE;font-family:'Helvetica Neue',Arial,sans-serif">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table width="100%" style="max-width:560px;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,.08)">

  <!-- Header -->
  <tr><td style="background:#3D2817;padding:28px 32px;text-align:center">
    <p style="margin:0;font-size:22px;font-weight:700;color:#C8962E;letter-spacing:.5px">Esencia y Taza</p>
    <p style="margin:6px 0 0;font-size:13px;color:rgba(255,255,255,.7)">Café artesanal de origen · Caicedo, Antioquia</p>
  </td></tr>

  <!-- Estado -->
  <tr><td style="background:${p.metodo === 'wompi' ? '#2E7D32' : '#1565C0'};padding:20px 32px;text-align:center">
    <p style="margin:0;font-size:28px">${p.metodo === 'wompi' ? '✅' : '💬'}</p>
    <p style="margin:6px 0 0;font-size:18px;font-weight:700;color:#fff">${p.metodo === 'wompi' ? '¡Pedido confirmado!' : '¡Pedido recibido!'}</p>
    <p style="margin:4px 0 0;font-size:13px;color:rgba(255,255,255,.85)">${p.metodo === 'wompi' ? 'Tu pago fue procesado exitosamente.' : 'Nos pondremos en contacto para coordinar el envío.'}</p>
  </td></tr>

  <!-- Cuerpo -->
  <tr><td style="padding:28px 32px">

    <!-- Referencia -->
    <table width="100%" style="background:#FAF5EE;border-radius:8px;margin-bottom:24px"><tr>
      <td style="padding:12px 16px">
        <p style="margin:0;font-size:11px;color:#6B4226;text-transform:uppercase;letter-spacing:.08em">Número de pedido</p>
        <p style="margin:4px 0 0;font-size:16px;font-weight:700;color:#3D2817;font-family:monospace">${idE}</p>
      </td>
      <td style="padding:12px 16px;text-align:right">
        <p style="margin:0;font-size:11px;color:#6B4226;text-transform:uppercase;letter-spacing:.08em">Fecha</p>
        <p style="margin:4px 0 0;font-size:14px;font-weight:600;color:#3D2817">${fecha}</p>
      </td>
    </tr></table>

    <!-- Productos -->
    <p style="margin:0 0 8px;font-size:11px;font-weight:700;color:#C8962E;text-transform:uppercase;letter-spacing:.08em;border-bottom:1px solid rgba(200,150,46,.2);padding-bottom:6px">Productos</p>
    <p style="margin:0 0 4px;font-size:13px;color:#2C1A0E;white-space:pre-line">${_esc(p.productos)}</p>
    <table width="100%" style="margin-top:10px;border-top:2px solid #3D2817;padding-top:8px"><tr>
      <td style="font-size:15px;font-weight:700;color:#3D2817;padding-top:8px">Total</td>
      <td style="font-size:16px;font-weight:700;color:#3D2817;text-align:right;padding-top:8px">$${Number(p.total).toLocaleString('es-CO')} COP</td>
    </tr></table>

    <!-- Método y transacción -->
    <p style="margin:24px 0 8px;font-size:11px;font-weight:700;color:#C8962E;text-transform:uppercase;letter-spacing:.08em;border-bottom:1px solid rgba(200,150,46,.2);padding-bottom:6px">Pago</p>
    <table width="100%">
      <tr><td style="color:#6B4226;padding:4px 0">Método</td><td style="font-weight:600;text-align:right">${metodo}</td></tr>
      ${txnLinea}
    </table>

    <!-- Envío -->
    <p style="margin:24px 0 8px;font-size:11px;font-weight:700;color:#C8962E;text-transform:uppercase;letter-spacing:.08em;border-bottom:1px solid rgba(200,150,46,.2);padding-bottom:6px">Dirección de envío</p>
    <table width="100%">
      <tr><td style="color:#6B4226;padding:4px 0">Destinatario</td><td style="font-weight:600;text-align:right">${_esc(p.nombre)}</td></tr>
      <tr><td style="color:#6B4226;padding:4px 0">Teléfono</td><td style="font-weight:600;text-align:right">${_esc(p.telefono)}</td></tr>
      <tr><td style="color:#6B4226;padding:4px 0">Ciudad</td><td style="font-weight:600;text-align:right">${_esc(p.ciudad)}, ${_esc(p.departamento)}</td></tr>
      <tr><td style="color:#6B4226;padding:4px 0">Dirección</td><td style="font-weight:600;text-align:right">${_esc(p.direccion)}${complemento}</td></tr>
    </table>

    ${p.factura ? `
    <!-- Factura -->
    <p style="margin:24px 0 8px;font-size:11px;font-weight:700;color:#C8962E;text-transform:uppercase;letter-spacing:.08em;border-bottom:1px solid rgba(200,150,46,.2);padding-bottom:6px">Datos de factura</p>
    <table width="100%">${factLinea}</table>` : ''}

    ${/^https:\/\/(g\.page|www\.google\.com|maps\.app\.goo\.gl|search\.google\.com)\//.test(ENLACE_RESENAS) ? `
    <!-- Reseña en Google -->
    <div style="text-align:center;margin:28px 0 0;padding:16px;background:#FAF5EE;border-radius:8px">
      <p style="margin:0 0 10px;font-size:13px;color:#6B4226">Cuando pruebes el café, cuéntalo en Google: ayuda a que más personas encuentren café de Caicedo.</p>
      <a href="${_esc(ENLACE_RESENAS)}" style="display:inline-block;background:#fff;color:#3B2214;text-decoration:none;font-weight:700;font-size:14px;padding:10px 22px;border-radius:999px;border:1px solid #E8D9C5">
        <span style="color:#D89B2B">★★★★★</span> Califica nuestro café en Google
      </a>
    </div>` : ''}

    <!-- CTA -->
    <div style="text-align:center;margin:28px 0 0">
      <a href="${waUrl}" style="display:inline-block;background:#25D366;color:#fff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 28px;border-radius:8px">
        💬 Contactar por WhatsApp
      </a>
    </div>

  </td></tr>

  <!-- Brochure de productos -->
  <tr><td style="background:#2C1A0E;padding:28px 32px">
    <p style="margin:0 0 4px;font-size:11px;font-weight:700;color:#C8962E;text-transform:uppercase;letter-spacing:.1em;text-align:center">También te puede interesar</p>
    <p style="margin:0 0 20px;font-size:15px;font-weight:700;color:#FAF5EE;text-align:center">Nuestra línea completa de café</p>
    <table width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td width="49%" valign="top" style="background:rgba(255,255,255,.07);border:1px solid rgba(200,150,46,.25);padding:14px 12px;border-radius:8px">
          <p style="margin:0 0 2px;font-size:10px;color:#C8962E;font-weight:700;text-transform:uppercase;letter-spacing:.05em">125 g · $20.000 COP</p>
          <p style="margin:0 0 6px;font-size:13px;font-weight:700;color:#FAF5EE">Ideal para probar</p>
          <p style="margin:0 0 12px;font-size:11px;color:rgba(250,245,238,.75);line-height:1.5">Notas de chocolate oscuro y caramelo. Perfecto en espresso o prensa francesa.</p>
          <a href="https://wa.me/573022573244?text=Hola%20Esencia%20y%20Taza%20%F0%9F%91%8B%20Quiero%20pedir%20el%20Caf%C3%A9%20Origen%20Caicedo%20125%20g%20(%2420.000%20COP).%20%C2%BFTienen%20disponibilidad%3F" style="display:inline-block;background:#C8962E;color:#fff;text-decoration:none;font-size:11px;font-weight:700;padding:7px 14px;border-radius:6px">Pedir →</a>
        </td>
        <td width="2%"></td>
        <td width="49%" valign="top" style="background:rgba(255,255,255,.07);border:1px solid rgba(200,150,46,.25);padding:14px 12px;border-radius:8px">
          <p style="margin:0 0 2px;font-size:10px;color:#C8962E;font-weight:700;text-transform:uppercase;letter-spacing:.05em">250 g · $33.000 COP</p>
          <p style="margin:0 0 6px;font-size:13px;font-weight:700;color:#FAF5EE">Consumo diario</p>
          <p style="margin:0 0 12px;font-size:11px;color:rgba(250,245,238,.75);line-height:1.5">Dulzura natural del grano de altura. Ideal para V60, espresso o drip.</p>
          <a href="https://wa.me/573022573244?text=Hola%20Esencia%20y%20Taza%20%F0%9F%91%8B%20Quiero%20pedir%20el%20Caf%C3%A9%20Origen%20Caicedo%20250%20g%20(%2433.000%20COP).%20%C2%BFTienen%20disponibilidad%3F" style="display:inline-block;background:#C8962E;color:#fff;text-decoration:none;font-size:11px;font-weight:700;padding:7px 14px;border-radius:6px">Pedir →</a>
        </td>
      </tr>
      <tr><td colspan="3" style="height:10px"></td></tr>
      <tr>
        <td width="49%" valign="top" style="background:rgba(200,150,46,.15);border:1px solid rgba(200,150,46,.5);padding:14px 12px;border-radius:8px">
          <p style="margin:0 0 2px;font-size:10px;color:#C8962E;font-weight:700;text-transform:uppercase;letter-spacing:.05em">⭐ Más pedido · 500 g · $60.000 COP</p>
          <p style="margin:0 0 6px;font-size:13px;font-weight:700;color:#FAF5EE">Consumo semanal</p>
          <p style="margin:0 0 12px;font-size:11px;color:rgba(250,245,238,.75);line-height:1.5">El favorito. Granos seleccionados de Caicedo tostados bajo pedido a precio justo.</p>
          <a href="https://wa.me/573022573244?text=Hola%20Esencia%20y%20Taza%20%F0%9F%91%8B%20Quiero%20pedir%20el%20Caf%C3%A9%20Origen%20Caicedo%20500%20g%20(%2460.000%20COP).%20%C2%BFTienen%20disponibilidad%3F" style="display:inline-block;background:#C8962E;color:#fff;text-decoration:none;font-size:11px;font-weight:700;padding:7px 14px;border-radius:6px">Pedir →</a>
        </td>
        <td width="2%"></td>
        <td width="49%" valign="top" style="background:rgba(255,255,255,.07);border:1px solid rgba(200,150,46,.25);padding:14px 12px;border-radius:8px">
          <p style="margin:0 0 2px;font-size:10px;color:#C8962E;font-weight:700;text-transform:uppercase;letter-spacing:.05em">2.5 kg · $240.000 COP</p>
          <p style="margin:0 0 6px;font-size:13px;font-weight:700;color:#FAF5EE">Negocios y cafeterías</p>
          <p style="margin:0 0 12px;font-size:11px;color:rgba(250,245,238,.75);line-height:1.5">250 tazas de 10 g para tu negocio. Envío según el destino.</p>
          <a href="https://wa.me/573022573244?text=Hola%20Esencia%20y%20Taza%20%F0%9F%91%8B%20Quiero%20informaci%C3%B3n%20sobre%20el%20Caf%C3%A9%20Origen%20Caicedo%202.5%20kg%20(%24240.000%20COP)%20para%20mi%20negocio" style="display:inline-block;background:#C8962E;color:#fff;text-decoration:none;font-size:11px;font-weight:700;padding:7px 14px;border-radius:6px">Consultar →</a>
        </td>
      </tr>
    </table>
    <p style="margin:20px 0 0;text-align:center">
      <a href="https://esenciaytaza.com/#cafes" style="display:inline-block;border:1px solid rgba(200,150,46,.5);color:#C8962E;text-decoration:none;font-size:12px;font-weight:700;padding:10px 24px;border-radius:8px">
        🛒 Ver tienda completa →
      </a>
    </p>
  </td></tr>

  <!-- Footer -->
  <tr><td style="background:#FAF5EE;padding:20px 32px;text-align:center;border-top:1px solid rgba(0,0,0,.06)">
    <p style="margin:0;font-size:12px;color:#6B4226">¿Preguntas? Escríbenos a <a href="mailto:comercial@esenciaytaza.com" style="color:#C8962E">comercial@esenciaytaza.com</a></p>
    <p style="margin:6px 0 0;font-size:11px;color:#999">© ${new Date().getFullYear()} Esencia y Taza · Santa Rosa de Osos, Antioquia, Colombia</p>
  </td></tr>

</table>
</td></tr></table>
</body></html>`;

  MailApp.sendEmail({
    to: p.email,
    subject: `✅ Pedido ${idPedido} — Esencia y Taza`,
    htmlBody: html,
    replyTo: EMAIL_VENDEDOR,
  });
}

// ── Email al vendedor ─────────────────────────────────────────────────────────
function _notificarVendedor(p, idPedido, transaccionId) {
  const metodoStr = p.metodo === 'wompi' ? '💳 Pago en línea (Wompi)' : '💬 WhatsApp';
  const txnLine   = (transaccionId ? `🔐 ID Transacción Wompi: ${transaccionId}\n` : '')
    + (p.verificarComercio ? '⚠️ Antes de despachar, confirma que este pago aparece en tu panel de Wompi.\n' : '');
  const factLine  = p.factura
    ? `Sí — ${p.tipoDoc}: ${p.numeroDoc}${p.razonSocial ? ' / ' + p.razonSocial : ''}`
    : 'No';

  const cuerpo = `
┌─────────────────────────────────────┐
  NUEVO PEDIDO — Esencia y Taza
└─────────────────────────────────────┘

📦 ID Pedido : ${idPedido}
📅 Fecha     : ${Utilities.formatDate(new Date(), 'America/Bogota', 'dd/MM/yyyy HH:mm')}
${metodoStr}
${txnLine}
─────── PRODUCTOS ───────
${p.productos}
💰 Total: $${Number(p.total).toLocaleString('es-CO')} COP

─────── CLIENTE ─────────
👤 Nombre  : ${p.nombre}
📧 Email   : ${p.email}
📱 Teléfono: ${p.telefono}

─────── ENVÍO ───────────
🗺  Depto   : ${p.departamento}
🏙  Ciudad  : ${p.ciudad}
🏠 Dirección: ${p.direccion}
${p.complemento ? '📍 Complemento: ' + p.complemento + '\n' : ''}
─────── FACTURA ─────────
${factLine}

─────────────────────────
Ver pedidos: https://docs.google.com/spreadsheets/d/${SHEET_PEDIDOS}
`;

  MailApp.sendEmail({
    to: EMAIL_VENDEDOR,
    subject: `🛒 Nuevo pedido ${idPedido} — ${p.nombre}`,
    body: cuerpo
  });
}
