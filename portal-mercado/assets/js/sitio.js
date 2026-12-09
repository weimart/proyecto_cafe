/* ============================================================================
   ESENCIA Y TAZA — sitio.js: lo común a TODAS las páginas
   Necesita config.js antes. Llena los datos de contacto y redes desde
   window.ET, pone el aviso vigente, el año, el número de bolsas del carrito
   (guardado en el navegador) y el menú del celular. La portada agrega lo suyo
   en main.js.
   ============================================================================ */
(function () {
  'use strict';
  var ET = window.ET;
  if (!ET) return;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  function datos() {
    var c = ET.contacto;
    $$('[data-et="telefono"]').forEach(function (e) { e.textContent = c.telefonoVisible; });
    $$('[data-et="correo"]').forEach(function (e) { e.textContent = c.correo; });
    $$('[data-et="ciudad"]').forEach(function (e) { e.textContent = c.ciudad; });
    $$('[data-et="usuario"]').forEach(function (e) { e.textContent = ET.redes.usuario; });
    $$('[data-et="anio"]').forEach(function (e) { e.textContent = new Date().getFullYear(); });
    $$('[data-et-tel]').forEach(function (e) { e.textContent = c.telefonoVisible; e.href = 'tel:+' + c.whatsapp; });
    $$('[data-et-correo]').forEach(function (e) { e.textContent = c.correo; e.href = 'mailto:' + c.correo; });
    $$('[data-et-wa]').forEach(function (e) { e.href = ET.wa(e.getAttribute('data-et-wa') || c.mensajeWhatsApp); });
    $$('[data-et-red]').forEach(function (e) { var u = ET.redes[e.getAttribute('data-et-red')]; if (u) e.href = u; });
  }

  // Barra de avisos: viene visible con un texto de respaldo para que la
  // página no salte al cargar; aquí se pone el aviso vigente o se oculta.
  function aviso() {
    var bar = $('#aviso'); if (!bar) return;
    var a = ET.avisoVigente();
    if (!a) { bar.hidden = true; return; }
    var clave = 'et_aviso_' + a.id;
    try { if (sessionStorage.getItem(clave)) { bar.hidden = true; return; } } catch (_) {}
    $('#aviso-texto').textContent = a.texto;
    var en = $('#aviso-enlace');
    if (a.enlace && a.accion) {
      // Los enlaces #seccion de config.js apuntan a la portada desde cualquier página
      var inicio = bar.getAttribute('data-inicio') || '';
      en.href = (a.enlace.charAt(0) === '#' ? inicio : '') + a.enlace;
      en.textContent = a.accion + ' →';
    } else en.remove();
    $('#aviso-cerrar').addEventListener('click', function () {
      bar.hidden = true;
      try { sessionStorage.setItem(clave, '1'); } catch (_) {}
    });
  }

  // Burbuja del carrito en páginas sin tienda (la portada la actualiza main.js)
  function burbuja() {
    var b = $('#cart-count'); if (!b || window.ETTienda) return;
    try {
      var d = JSON.parse(localStorage.getItem('et_carrito') || 'null');
      var n = d && d._exp > Date.now() && Array.isArray(d.items) ? d.items.reduce(function (s, i) { return s + (parseInt(i.cantidad, 10) || 0); }, 0) : 0;
      b.textContent = n;
    } catch (_) { b.textContent = '0'; }
  }

  function menu() {
    var lista = $('#nav-lista'), ham = $('#nav-hamburger'), cab = $('#cabecera');
    if (ham && lista) {
      var cerrar = function () { lista.classList.remove('abierta'); ham.setAttribute('aria-expanded', 'false'); };
      ham.addEventListener('click', function () { ham.setAttribute('aria-expanded', String(lista.classList.toggle('abierta'))); });
      $$('a', lista).forEach(function (a) { a.addEventListener('click', cerrar); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') cerrar(); });
      window.ETSitio = { cerrarMenu: cerrar };
    }
    if (cab) {
      var sombra = function () { cab.classList.toggle('con-sombra', window.scrollY > 8); };
      window.addEventListener('scroll', sombra, { passive: true }); sombra();
    }
  }

  // Ruta a la raíz del sitio, sacada de dónde se cargó este archivo
  var RAIZ = (function () {
    var s = document.currentScript && document.currentScript.getAttribute('src');
    return s ? s.replace(/assets\/js\/sitio\.js.*$/, '') : './';
  })();
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  };

  // Tabla de tarifas de envío por zona (portada, términos)
  function tablasEnvio() {
    var e = ET.envio, gratis = ET.hayEnvioGratis();
    $$('[data-et-tabla-envios]').forEach(function (tb) {
      // Sin envío gratis por monto, la columna «Envío gratis» sobra.
      var th3 = tb.parentNode.querySelector('thead th:nth-child(3)');
      if (th3 && !gratis) th3.remove();
      tb.innerHTML = e.zonas.map(function (z) {
        return '<tr><th scope="row">' + esc(z.nombre) + '<small>' + esc(z.texto || '') + '</small></th><td>' +
          (z.tarifa ? ET.cop(z.tarifa) : 'Sin costo') + '</td>' + (!gratis ? '' : '<td>' +
          (z.tarifa && !z.sinEnvioGratis ? 'Gratis desde ' + ET.cop(e.gratisDesde) : (z.tarifa ? 'No aplica' : '—')) + '</td>') + '</tr>';
      }).join('');
    });
  }

  // Tarjeta «Prueba el café» que lleva a la tienda (blog, 404…)
  function tarjetasCompra() {
    var p = ET.catalogo.filter(function (x) { return x.destacado; })[0] || ET.catalogo[0];
    var c = ET.cafe;
    $$('[data-et-compra]').forEach(function (el) {
      el.innerHTML = '<img src="' + RAIZ + 'assets/images/product-' + esc(p.id) + '.jpg" alt="Bolsa de ' + esc(c.nombre) + ' de ' + esc(p.tamano) + '" width="150" height="170" loading="lazy">' +
        '<div><h2>Prueba el café de ' + esc(c.origen.split(',')[0]) + '</h2>' +
        '<p>' + c.altitud.toLocaleString('es-CO') + ' m · ' + String(c.puntaje).replace('.', ',') + ' puntos · tostión ' + esc(c.tostion.toLowerCase()) +
        '. La bolsa de ' + esc(p.tamano) + ' cuesta ' + ET.cop(p.precio) + ' (' + ET.cop(ET.precioTaza(p)) + ' la taza). ' + (ET.hayEnvioGratis() ? 'Envío gratis desde ' + ET.cop(ET.envio.gratisDesde) : 'Envío a toda Colombia desde ' + ET.cop(ET.envioDesde()) + ' según el destino') + '.</p>' +
        '<div class="acciones"><a class="btn btn-primario" href="' + RAIZ + '#cafes">Elegir mi café</a>' +
        '<a class="btn btn-fantasma" href="' + RAIZ + '#quiz">¿Cuál me conviene?</a></div></div>';
    });
  }

  // Medición de visitas SIN cookies (backend/pedidos.gs → registrarVisita).
  // Manda solo: el evento, la página, de dónde llegó (utm_source o el dominio
  // que enlazó), si se abrió dentro de Instagram/Facebook/TikTok y el tipo de
  // aparato. Nada que identifique a la persona. Solo en esenciaytaza.com (no en
  // local ni en vistas previas), no a robots ni a quien pide «no rastrear».
  // Los socios pueden excluir su celular abriendo una vez ?no-medir
  // (y volver a contarse con ?medir).
  var medidos = {};
  function puedeMedir() {
    try {
      var q = location.search;
      if (/[?&]no-medir\b/.test(q)) localStorage.setItem('et_no_medir', '1');
      else if (/[?&]medir\b/.test(q)) localStorage.removeItem('et_no_medir');
      if (localStorage.getItem('et_no_medir')) return false;
    } catch (_) {}
    if (location.hostname !== 'esenciaytaza.com') return false;
    if (navigator.webdriver || navigator.doNotTrack === '1' || navigator.globalPrivacyControl) return false;
    return !/bot|crawl|spider|slurp|lighthouse|headless|preview/i.test(navigator.userAgent);
  }
  var MEDIR = puedeMedir();
  ET.medir = function (evento) {
    if (!MEDIR || medidos[evento]) return;   // cada evento cuenta una vez por página
    medidos[evento] = true;
    var ua = navigator.userAgent, ref = '';
    try { ref = document.referrer ? new URL(document.referrer).hostname : ''; } catch (_) {}
    var utm = (location.search.match(/[?&]utm_source=([^&#]+)/) || [])[1];
    var externo = ref && ref !== location.hostname;
    var datos = {
      token: ET.pago.clientToken, accion: 'visita', evento: evento,
      pagina: location.pathname,
      origen: utm ? utm.replace(/%[0-9a-f]{2}|\+/gi, '-').slice(0, 40) : (externo ? ref : ''),
      app: /Instagram/.test(ua) ? 'instagram' : /FBAN|FBAV|FB_IAB/.test(ua) ? 'facebook' : /musical_ly|BytedanceWebview|TikTok/i.test(ua) ? 'tiktok' : '',
      dispositivo: /iPad|Tablet/i.test(ua) ? 'tableta' : /Mobi|Android|iPhone/i.test(ua) ? 'celular' : 'computador',
      entrada: !ref || !!externo
    };
    var cuerpo = JSON.stringify(datos);
    try {
      if (navigator.sendBeacon && navigator.sendBeacon(ET.pago.pedidosUrl, cuerpo)) return;
    } catch (_) {}
    try { fetch(ET.pago.pedidosUrl, { method: 'POST', mode: 'no-cors', keepalive: true, body: cuerpo }); } catch (_) {}
  };
  function medicion() {
    ET.medir('vista');
    // Clic en cualquier enlace a WhatsApp (botón flotante, contacto, pedidos)
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href*="wa.me"], a[href*="api.whatsapp.com"]');
      if (a) ET.medir('whatsapp');
    }, true);
  }

  var iniciar = function () { datos(); aviso(); burbuja(); menu(); tablasEnvio(); tarjetasCompra(); medicion(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
