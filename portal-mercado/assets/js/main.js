/* ============================================================================
   ESENCIA Y TAZA — main.js (v3)
   Tienda: catálogo, combos, carrito, test «Encuentra tu café», calculadora de
   preparación y pago (Wompi / WhatsApp). Todos los datos salen de config.js
   (window.ET). Los efectos 3D están aparte, en efectos3d.js.

   Contrato con el servidor (backend/pedidos.gs), NO cambiarlo sin cambiar allá:
     POST text/plain JSON { accion:'nuevo_pedido', metodo:'wompi'|'whatsapp',
       items:[{tamano:'250 g', tipo:'En grano', cantidad:N}], datos del cliente,
       token } → para Wompi responde { ok, firma, montoEnCentavos, referencia, total }
   El servidor recalcula precios y envío: lo de aquí solo se MUESTRA.
   ============================================================================ */
(function () {
  'use strict';
  var ET = window.ET;
  if (!ET) { console.error('Falta config.js'); return; }

  // ── Utilidades ─────────────────────────────────────────────────────────────
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  // Quita caracteres de control (CR/LF permiten inyectar cabeceras en mailto:)
  var limpiar = function (s, max) {
    return String(s == null ? '' : s).replace(/[\u0000-\u001F\u007F]+/g, ' ').trim().slice(0, max || 300);
  };
  var cop = ET.cop;
  var guardarLS = function (k, v) { try { localStorage.setItem(k, v); } catch (_) {} };
  var leerLS = function (k) { try { return localStorage.getItem(k); } catch (_) { return null; } };
  var reducido = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // `fotoV` en config.js cambia la URL cuando se rehace una foto: /assets/ se
  // guarda en caché un año («immutable») y sin esto se seguiría viendo la vieja.
  var verFoto = function (id) { var p = ET.producto(id); return p && p.fotoV ? '?v=' + p.fotoV : ''; };
  var foto = function (id) { return './assets/images/product-' + id + '.jpg' + verFoto(id); };

  // ── Textos de la portada que salen de config (lo común lo pone sitio.js) ──
  var Datos = {
    init: function () {
      var c = ET.contacto;
      var wa = $('#canal-wa'); if (wa) wa.href = ET.wa(c.mensajeWhatsApp);
      var tel = $('#canal-tel'); if (tel) tel.href = 'tel:+' + c.whatsapp;
      var mail = $('#canal-correo'); if (mail) mail.href = 'mailto:' + c.correo;
      var h = $('#horario');
      if (h) h.innerHTML = ET.horarios.map(function (x) { return '<dt>' + esc(x.dias) + '</dt><dd>' + esc(x.texto) + '</dd>'; }).join('');

      var e = ET.envio, za = ET.zona('antioquia'), zn = ET.zona('nacional'), zl = ET.zona('santa-rosa'), ze = ET.zona('especial');
      var resumen = (zl ? zl.nombre + ' sin costo · ' : '') + 'Antioquia ' + cop(za.tarifa) + ' · resto de Colombia ' + cop(zn.tarifa) +
        (ET.hayEnvioGratis() ? ' · gratis desde ' + cop(e.gratisDesde) : '') + '.';
      var ne = $('#nota-envio'); if (ne) ne.textContent = 'Envío: ' + resumen + ' Ciudades principales: ' + e.diasCiudades + '; municipios: ' + e.diasMunicipios + '.';
      var ce = $('#confianza-envio'); if (ce) ce.textContent = resumen + ' Ciudades principales: ' + e.diasCiudades + '.';
      var fe = $('#faq-envio');
      if (fe) fe.textContent = 'Depende del destino: ' + resumen.replace(/\.$/, '') +
        (ze ? ' (en ' + ze.departamentos.join(', ') + ' el envío cuesta ' + cop(ze.tarifa) + (ET.hayEnvioGratis() ? ' y no aplica el envío gratis' : '') + ')' : '') +
        '. Lo ves en el carrito apenas eliges el departamento. A ciudades principales tarda ' + e.diasCiudades + ' desde que confirmamos el pedido; a municipios, ' + e.diasMunicipios + '.';
      var p500 = ET.producto('500g'), ct = $('#cifra-taza');
      if (p500 && ct) ct.textContent = cop(ET.precioTaza(p500));
    }
  };

  // ── Toast ──────────────────────────────────────────────────────────────────
  var Toast = (function () {
    var t, timer;
    var mostrar = function (msg, accion, fn) {
      t = t || $('#toast');
      if (!t) return;
      t.innerHTML = '';
      var s = document.createElement('span'); s.textContent = msg; t.appendChild(s);
      if (accion) {
        var b = document.createElement('button'); b.type = 'button'; b.textContent = accion;
        b.addEventListener('click', function () { ocultar(); fn && fn(); });
        t.appendChild(b);
      }
      t.classList.add('visible');
      clearTimeout(timer); timer = setTimeout(ocultar, 4200);
    };
    var ocultar = function () { if (t) t.classList.remove('visible'); };
    return { mostrar: mostrar };
  })();

  // Grano que vuela desde el botón hasta el carrito
  var volarAlCarrito = function (origen) {
    var destino = $('#cart-toggle');
    if (reducido || !origen || !destino) return;
    var a = origen.getBoundingClientRect(), b = destino.getBoundingClientRect();
    var g = document.createElement('span'); g.className = 'grano-volador';
    document.body.appendChild(g);
    var x0 = a.left + a.width / 2, y0 = a.top + a.height / 2, x1 = b.left + b.width / 2, y1 = b.top + b.height / 2;
    var anim = g.animate([
      { transform: 'translate(' + x0 + 'px,' + y0 + 'px) rotate(0deg) scale(1)' },
      { transform: 'translate(' + ((x0 + x1) / 2) + 'px,' + (Math.min(y0, y1) - 140) + 'px) rotate(260deg) scale(1.3)', offset: .5 },
      { transform: 'translate(' + x1 + 'px,' + y1 + 'px) rotate(520deg) scale(.4)' }
    ], { duration: 750, easing: 'cubic-bezier(.3,.6,.4,1)' });
    g.style.left = '-9px'; g.style.top = '-12px';
    anim.onfinish = function () {
      g.remove();
      destino.classList.remove('salta'); void destino.offsetWidth; destino.classList.add('salta');
    };
  };

  // Bolsas que quedan de cada edición limitada, según el servidor (CafeMes).
  // undefined = aún no se sabe.
  var cupoEspecial = {};
  var nombreDe = function (p) { return ET.esEspecial(p) ? p.nombre : ET.cafe.nombre; };
  // Tope de una edición limitada: lo que quede y lo máximo por pedido.
  var maxPedido = function (p) { return ET.esEspecial(p) && p.maxPorPedido ? p.maxPorPedido : 99; };
  var topeDe = function (p) { var c = cupoEspecial[p.id]; return Math.min(99, maxPedido(p), typeof c === 'number' ? c : 99); };
  var avisoTope = function (p) {
    var c = cupoEspecial[p.id];
    return typeof c === 'number' && c <= maxPedido(p) ? 'Ya tienes en el carrito todas las bolsas que quedan de ' + p.corto + '.'
      : 'Máximo ' + maxPedido(p) + ' bolsas de ' + p.corto + ' por pedido, para que alcance para más personas.';
  };

  // ── Carrito ────────────────────────────────────────────────────────────────
  var Cart = (function () {
    var items = []; // { key, nombre, tamano, tipo, precio, cantidad, id }
    var CLAVE = 'et_carrito', DURACION = 7 * 24 * 3600 * 1000;
    var tipos = ET.molienda.map(function (m) { return m.id; });

    var guardar = function () {
      if (items.length) guardarLS(CLAVE, JSON.stringify({ items: items, _exp: Date.now() + DURACION }));
      else { try { localStorage.removeItem(CLAVE); } catch (_) {} }
    };
    // Al cargar se toman los precios ACTUALES del catálogo, no los guardados.
    var cargar = function () {
      try {
        var d = JSON.parse(leerLS(CLAVE) || 'null');
        if (!d || !Array.isArray(d.items) || !(d._exp > Date.now())) return;
        items = d.items.map(function (i) {
          var p = ET.producto(i.id) || ET.producto(i.tamano);
          var tipo = tipos.indexOf(i.tipo) >= 0 ? i.tipo : ET.moliendaPorDefecto;
          var cant = Math.min(99, parseInt(i.cantidad, 10) || 0);
          if (!p || cant < 1) return null;
          if (ET.esEspecial(p) && !ET.enFechas(p)) return null;   // la edición ya terminó
          if (ET.esEspecial(p)) cant = Math.min(cant, maxPedido(p));
          return { key: p.id + '-' + tipo, id: p.id, nombre: nombreDe(p), tamano: p.tamano, tipo: tipo, precio: p.precio, cantidad: cant };
        }).filter(Boolean);
      } catch (_) { items = []; }
    };
    cargar();

    var add = function (id, tipo, cantidad, silencioso) {
      var p = ET.producto(id); if (!p) return;
      tipo = tipos.indexOf(tipo) >= 0 ? tipo : ET.moliendaPorDefecto;
      cantidad = cantidad || 1;
      var key = p.id + '-' + tipo;
      var ex = items.filter(function (i) { return i.key === key; })[0];
      // Edición limitada: entre todas sus moliendas no pasa de las bolsas que quedan
      var libres = topeDe(p) - items.filter(function (i) { return i.id === p.id; }).reduce(function (n, i) { return n + i.cantidad; }, 0);
      cantidad = Math.min(cantidad, ET.esEspecial(p) ? libres : 99);
      if (cantidad < 1) { Toast.mostrar(avisoTope(p), 'Ver carrito', abrir); return false; }
      if (ex) ex.cantidad = Math.min(99, ex.cantidad + cantidad);
      else items.push({ key: key, id: p.id, nombre: nombreDe(p), tamano: p.tamano, tipo: tipo, precio: p.precio, cantidad: cantidad });
      render();
      if (ET.medir) ET.medir('carrito');
      if (!silencioso) Toast.mostrar('Agregaste ' + (ET.esEspecial(p) ? p.corto + ' ' : 'café ') + p.tamano + ' ' + tipo.toLowerCase() + '.', 'Ver carrito', abrir);
      return true;
    };
    var cambiar = function (key, delta) {
      var it = items.filter(function (i) { return i.key === key; })[0]; if (!it) return;
      var p = ET.producto(it.id);
      if (delta > 0 && ET.esEspecial(p) && items.filter(function (i) { return i.id === p.id; }).reduce(function (n, i) { return n + i.cantidad; }, 0) >= topeDe(p)) {
        Toast.mostrar(avisoTope(p)); return;
      }
      it.cantidad = Math.min(99, it.cantidad + delta);
      if (it.cantidad <= 0) items = items.filter(function (i) { return i.key !== key; });
      render();
    };
    var subtotal = function () { return items.reduce(function (s, i) { return s + i.precio * i.cantidad; }, 0); };
    // A dónde va el pedido: lo elige en el carrito o en el checkout; se recuerda.
    var destino = (function () { try { return JSON.parse(leerLS('et_destino') || 'null') || {}; } catch (_) { return {}; } })();
    var fijarDestino = function (departamento, ciudad) {
      destino = { departamento: departamento || '', ciudad: ciudad || '' };
      guardarLS('et_destino', JSON.stringify(destino));
      render();
    };
    // null = aún no se sabe el destino
    var envio = function () { return items.length ? ET.costoEnvio(subtotal(), destino.departamento, destino.ciudad) : 0; };
    var total = function () { return subtotal() + (envio() || 0); };
    var unidades = function () { return items.reduce(function (s, i) { return s + i.cantidad; }, 0); };

    var focoPrevio = null;
    var abrir = function () {
      var panel = $('#cart-panel'); if (!panel || panel.classList.contains('abierto')) return;
      focoPrevio = document.activeElement;
      var t = $('#toast'); if (t) t.classList.remove('visible');
      panel.classList.add('abierto'); panel.setAttribute('aria-hidden', 'false');
      $('#cart-overlay').classList.add('visible');
      $('#cart-toggle').setAttribute('aria-expanded', 'true');
      document.body.style.overflow = 'hidden';
      setTimeout(function () { $('#cart-close').focus(); }, 50);
    };
    var cerrar = function (devolver) {
      var panel = $('#cart-panel'); if (!panel || !panel.classList.contains('abierto')) return;
      panel.classList.remove('abierto'); panel.setAttribute('aria-hidden', 'true');
      $('#cart-overlay').classList.remove('visible');
      $('#cart-toggle').setAttribute('aria-expanded', 'false');
      document.body.style.overflow = '';
      if (devolver !== false && focoPrevio && document.contains(focoPrevio)) focoPrevio.focus();
      focoPrevio = null;
    };

    // Sugerencia honesta para llegar al envío gratis: la bolsa más barata que
    // alcanza el umbral, y cuánto cuesta de más frente a pagar el envío.
    var sugerencia = function () {
      if (!ET.hayEnvioGratis()) return null;
      var st = subtotal(), falta = ET.envio.gratisDesde - st, en = envio();
      if (!items.length || falta <= 0 || !en) return null;   // sin destino, gratis o zona sin envío gratis
      var z = ET.zonaEnvio(destino.departamento, destino.ciudad);
      if (z.sinEnvioGratis) return null;
      var opciones = ET.catalogo.filter(function (p) { return p.precio >= falta && p.gramos <= 500; })
        .sort(function (a, b) { return a.precio - b.precio; });
      var p = opciones[0];
      if (!p || p.precio - en > 40000) return null;
      var tipo = items[items.length - 1].tipo;
      return { p: p, tipo: tipo, extra: p.precio - en };
    };

    var render = function () {
      guardar();
      var n = unidades(), st = subtotal(), en = envio(), tt = total();
      var badge = $('#cart-count'); if (badge) badge.textContent = n;
      var bc = $('#barra-cantidad'); if (bc) bc.textContent = n + (n === 1 ? ' bolsa' : ' bolsas');
      var bt = $('#barra-total'); if (bt) bt.textContent = cop(tt);
      var vac = $('#cart-vaciar'); if (vac) vac.hidden = !items.length;

      // Meta de envío gratis
      var meta = $('#envio-meta'), mt = $('#envio-meta-texto'), barra = $('#envio-barra');
      if (meta) meta.hidden = !ET.hayEnvioGratis();
      if (meta && !meta.hidden) {
        var falta = ET.envio.gratisDesde - st, zz = destino.departamento ? ET.zonaEnvio(destino.departamento, destino.ciudad) : null;
        meta.classList.toggle('gratis', items.length > 0 && en === 0);
        if (zz && (zz.sinEnvioGratis || !zz.tarifa)) falta = 0;
        if (!items.length) mt.innerHTML = 'Envío gratis en pedidos desde <b>' + cop(ET.envio.gratisDesde) + '</b>';
        else if (zz && zz.sinEnvioGratis) mt.textContent = zz.nombre + ': el envío cuesta ' + cop(zz.tarifa) + '.';
        else if (en === 0) mt.textContent = zz && !zz.tarifa ? '¡' + zz.nombre + ': te lo entregamos sin costo!' : '¡Tu envío es gratis! 🎉';
        else mt.innerHTML = 'Te faltan <b>' + cop(falta) + '</b> para el envío gratis';
        barra.style.width = Math.min(100, st / ET.envio.gratisDesde * 100) + '%';
      }

      var cont = $('#cart-items');
      if (!cont) return;
      if (!items.length) {
        cont.innerHTML = '<div class="vacio"><span class="emoji" aria-hidden="true">☕</span>Tu carrito está vacío.<br>Elige tu bolsa y te la enviamos.</div>';
      } else {
        cont.innerHTML = items.map(function (i) {
          var k = esc(i.key);
          return '<div class="item">' +
            '<img src="' + foto(i.id) + '" alt="" width="64" height="70" loading="lazy">' +
            '<div class="item-info"><b>' + esc(i.nombre) + ' ' + esc(i.tamano) + '</b><span>' + esc(i.tipo) + ' · ' + cop(i.precio) + ' c/u</span></div>' +
            '<div><div class="item-precio">' + cop(i.precio * i.cantidad) + '</div>' +
            '<div class="paso"><button type="button" class="paso-btn" data-key="' + k + '" data-d="-1" aria-label="Quitar una">−</button>' +
            '<span class="paso-valor">' + (Number(i.cantidad) || 0) + '</span>' +
            '<button type="button" class="paso-btn" data-key="' + k + '" data-d="1" aria-label="Agregar una">+</button></div></div>' +
            '</div>';
        }).join('');
      }

      var sug = sugerencia(), caja = $('#cart-sugerencia');
      if (caja) {
        if (sug) {
          caja.hidden = false;
          caja.innerHTML = '<span>Agrega una bolsa de <b>' + esc(sug.p.tamano) + '</b> y el envío sale gratis: son ' +
            cop(sug.extra) + ' más que pagar el envío, y te llevas ' + ET.tazas(sug.p) + ' tazas.</span>' +
            '<button type="button" id="sug-agregar">Agregar</button>';
          $('#sug-agregar').addEventListener('click', function () { add(sug.p.id, sug.tipo, 1, true); });
        } else caja.hidden = true;
      }

      $('#cart-subtotal').textContent = cop(st);
      $('#cart-envio').textContent = !items.length ? '—' : (en === null ? 'Elige el destino' : (en ? cop(en) : 'Sin costo'));
      var sel = $('#cart-depto');
      if (sel) {
        var v = destino.departamento ? destino.departamento + (ET.zonaEnvio(destino.departamento, destino.ciudad).id === 'santa-rosa' ? '|Santa Rosa de Osos' : '') : '';
        if (sel.value !== v) sel.value = v;
      }
      var zt = $('#cart-zona');
      if (zt) { var zd = destino.departamento ? ET.zonaEnvio(destino.departamento, destino.ciudad) : null; zt.textContent = zd ? zd.nombre + ' · ' + (zd.texto || '') + (zd.tarifa ? '' : '. Solo para direcciones en Santa Rosa de Osos.') : 'El envío depende del destino.'; }
      $('#cart-total').textContent = cop(tt);
      ['#cart-pagar', '#cart-checkout'].forEach(function (s) { $(s).disabled = !items.length; });
    };

    // Delegación: botones +/− del carrito
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('#cart-items .paso-btn');
      if (b) cambiar(b.getAttribute('data-key'), parseInt(b.getAttribute('data-d'), 10));
    });

    var vaciar = function () { items = []; render(); };
    return { add: add, abrir: abrir, cerrar: cerrar, render: render, vaciar: vaciar,
      subtotal: subtotal, envio: envio, total: total, unidades: unidades,
      destino: function () { return Object.assign({}, destino); }, fijarDestino: fijarDestino,
      items: function () { return items.map(function (i) { return Object.assign({}, i); }); } };
  })();

  // ── Catálogo ───────────────────────────────────────────────────────────────
  var Catalogo = (function () {
    var consumo = Math.max(1, Math.min(12, parseInt(leerLS('et_consumo'), 10) || 2));

    var duracion = function (p) {
      if (p.gramosPorTaza) return ET.tazas(p) + ' tazas';        // negocio: se cuenta en tazas
      var d = Math.floor(ET.tazas(p) / consumo);
      return d < 1 ? 'menos de 1 día' : (d === 1 ? '1 día' : d + ' días');
    };

    var render = function () {
      var grid = $('#products-grid'); if (!grid) return;
      grid.innerHTML = ET.catalogo.map(function (p) {
        var m0 = ET.moliendaPorDefecto;
        return '<article class="producto revelar' + (p.destacado ? ' destacado' : '') + '" data-id="' + esc(p.id) + '" data-tipo="' + esc(m0) + '">' +
          '<div class="producto-foto">' +
            '<img src="' + foto(p.id) + '" alt="Bolsa de ' + esc(ET.cafe.nombre) + ' de ' + esc(p.tamano) + '" width="480" height="560" loading="lazy" decoding="async">' +
            (p.insignia ? '<span class="insignia">' + (p.destacado ? '★ ' : '') + esc(p.insignia) + '</span>' : '') +
            '<span class="producto-tamano" aria-hidden="true">' + esc(p.tamano) + '</span>' +
          '</div>' +
          '<div class="producto-cuerpo">' +
            '<h3 class="producto-nombre">' + esc(ET.cafe.nombre) + ' ' + esc(p.tamano) + '</h3>' +
            '<p class="producto-desc">' + esc(p.desc) + '</p>' +
            '<div class="producto-rinde">' +
              '<div class="rinde"><b>' + cop(ET.precioTaza(p)) + '</b><span>por taza' + (p.gramosPorTaza ? ' de ' + p.gramosPorTaza + ' g' : '') + '</span></div>' +
              '<div class="rinde"><b class="dura">' + duracion(p) + '</b><span>' + (p.gramosPorTaza ? 'por bolsa' : 'te dura') + '</span></div>' +
            '</div>' +
            '<div class="segmento" role="group" aria-label="Molienda">' +
              ET.molienda.map(function (m) {
                return '<button type="button" data-tipo="' + esc(m.id) + '" aria-pressed="' + (m.id === m0) + '">' + esc(m.texto) + '</button>';
              }).join('') +
            '</div>' +
            '<p class="producto-ayuda">' + esc((ET.molienda.filter(function (m) { return m.id === m0; })[0] || {}).ayuda || '') + '</p>' +
            '<div class="producto-compra">' +
              '<p class="precio">' + cop(p.precio) + '<small>' + esc(p.tamano) + (ET.alcanzaGratis(p.precio) ? ' · envío gratis' : '') + '</small></p>' +
              '<button type="button" class="btn-agregar" data-agregar="' + esc(p.id) + '">Agregar</button>' +
            '</div>' +
          '</div>' +
        '</article>';
      }).join('');

      grid.addEventListener('click', function (e) {
        var seg = e.target.closest('.segmento button');
        if (seg) {
          var card = seg.closest('.producto');
          $$('.segmento button', card).forEach(function (b) { b.setAttribute('aria-pressed', String(b === seg)); });
          card.dataset.tipo = seg.dataset.tipo;
          var m = ET.molienda.filter(function (x) { return x.id === seg.dataset.tipo; })[0];
          $('.producto-ayuda', card).textContent = m ? m.ayuda : '';
          return;
        }
        var btn = e.target.closest('[data-agregar]');
        if (btn) {
          var c = btn.closest('.producto');
          Cart.add(btn.dataset.agregar, c.dataset.tipo, 1);
          volarAlCarrito(btn);
          btn.textContent = '✓ Agregado'; btn.classList.add('listo');
          setTimeout(function () { btn.textContent = 'Agregar'; btn.classList.remove('listo'); }, 1600);
        }
      });
    };

    var actualizarConsumo = function () {
      var out = $('#consumo-valor'); if (out) out.textContent = consumo;
      $$('#products-grid .producto').forEach(function (card) {
        var p = ET.producto(card.dataset.id), d = $('.dura', card);
        if (p && d) d.textContent = duracion(p);
      });
      guardarLS('et_consumo', String(consumo));
    };

    var initConsumo = function () {
      $$('[data-consumo]').forEach(function (b) {
        b.addEventListener('click', function () {
          consumo = Math.max(1, Math.min(12, consumo + parseInt(b.dataset.consumo, 10)));
          actualizarConsumo();
        });
      });
      actualizarConsumo();
    };

    // Combos: los de la temporada vigente (config.js → temporadas) o los de siempre.
    // Si los ítems no traen `tipo`, la tarjeta deja elegir la molienda.
    var MIXTO = 'Mixto';
    var bolsasDe = function (c) { return c.items.reduce(function (n, it) { return n + it.cantidad; }, 0); };
    var eligeMolienda = function (c) { return c.items.every(function (it) { return !it.tipo; }); };
    var itemsConMolienda = function (c, tipo) {
      if (tipo !== MIXTO) return c.items.map(function (it) { return { id: it.id, tipo: it.tipo || tipo, cantidad: it.cantidad }; });
      if (c.items.length === 1) return [{ id: c.items[0].id, tipo: 'En grano', cantidad: 1 }, { id: c.items[0].id, tipo: 'Molido', cantidad: 1 }];
      return [{ id: c.items[0].id, tipo: 'En grano', cantidad: 1 }, { id: c.items[1].id, tipo: 'Molido', cantidad: 1 }];
    };
    var detalleMixto = function (c) {
      return itemsConMolienda(c, MIXTO).map(function (it) { return ET.producto(it.id).tamano + ' ' + it.tipo.toLowerCase(); }).join(' + ');
    };

    var renderCombos = function () {
      var cont = $('#combos-rejilla'); if (!cont) return;
      var combos = ET.combosVigentes();
      var t = ET.temporadaVigente();
      if (t) {
        var titulo = $('#combos .combos-titulo');
        if (titulo) titulo.innerHTML = esc(t.titulo) + ' <span>' + esc(t.sub) + '</span>';
        var banda = $('#combos-banda');
        if (banda && t.banda) {
          banda.innerHTML = '<img src="./assets/images/isotipo-claro.png" alt="" width="48" height="48" loading="lazy">' +
            '<div class="combos-banda-texto"><p class="combos-banda-ante">' + esc(t.banda.antetitulo) + '</p>' +
            '<p class="combos-banda-titulo">' + esc(t.banda.titulo) + '</p><p>' + esc(t.banda.texto) + '</p></div>' +
            '<a class="btn combos-banda-btn" href="' + esc(t.banda.enlace) + '">' + esc(t.banda.accion) + ' →</a>';
          banda.hidden = false;
        }
      }
      cont.classList.toggle('combos-rejilla--4', combos.length === 4);

      cont.innerHTML = combos.map(function (c, idx) {
        var precio = 0, gramos = 0, tazas = 0, fotos = [], porTamano = {}, partes;
        c.items.forEach(function (it) {
          var p = ET.producto(it.id); if (!p) return;
          precio += p.precio * it.cantidad;
          gramos += p.gramos * it.cantidad;
          tazas += ET.tazas(p) * it.cantidad;
          porTamano[p.tamano] = (porTamano[p.tamano] || 0) + it.cantidad;
          for (var k = 0; k < it.cantidad && fotos.length < 2; k++) fotos.push(p.id);
        });
        if (fotos.length === 1) fotos.push(fotos[0]);
        partes = Object.keys(porTamano).map(function (k) { return porTamano[k] + ' × ' + k; });
        var porTaza = Math.round(precio / (gramos / ET.gramosPorTaza) / 10) * 10;   // = ET.precioTaza
        var total = gramos >= 1000 ? (gramos / 1000).toLocaleString('es-CO') + ' kg' : gramos + ' g';
        var molienda = '';
        if (eligeMolienda(c)) {
          var ops = ET.molienda.map(function (m) { return { id: m.id, texto: m.texto }; });
          if (bolsasDe(c) === 2) ops.push({ id: MIXTO, texto: '1 y 1' });
          molienda = '<div class="combo-molienda" role="group" aria-label="Molienda de ' + esc(c.nombre) + '">' +
            ops.map(function (o) { return '<button type="button" data-mol="' + esc(o.id) + '" aria-pressed="' + (o.id === ET.moliendaPorDefecto) + '">' + esc(o.texto) + '</button>'; }).join('') +
            '</div><p class="combo-mol-ayuda" aria-live="polite"></p>';
        }
        return '<article class="combo' + (c.destacado ? ' combo--destacado' : '') + ' revelar" data-tipo="' + esc(ET.moliendaPorDefecto) + '">' +
          '<div class="combo-cabeza">' +
            '<div class="combo-fotos" aria-hidden="true">' + fotos.map(function (f) { return '<img src="' + foto(f) + '" alt="" loading="lazy" width="54" height="64">'; }).join('') + '</div>' +
            '<div class="combo-nombre">' + (c.etiqueta ? '<span class="combo-etiqueta">' + esc(c.etiqueta) + '</span>' : '') + '<h4>' + esc(c.nombre) + '</h4></div>' +
          '</div>' +
          '<p class="combo-desc">' + esc(c.desc) + '</p>' +
          (c.nota ? '<p class="combo-nota">' + esc(c.nota) + '</p>' : '') +
          '<p class="combo-datos">' + esc(partes.join(' + ')) + ' · ' + esc(total) + ' en total<br>' +
            '<b>' + tazas + ' tazas</b> · ' + esc(cop(porTaza)) + ' la taza</p>' +
          molienda +
          '<div class="combo-pie"><span class="combo-precio">' + cop(precio) + '</span>' +
            (ET.alcanzaGratis(precio) ? '<span class="combo-envio">envío gratis</span>' : '') +
            '<button type="button" class="btn-agregar" data-combo="' + idx + '">Agregar</button></div>' +
        '</article>';
      }).join('');

      cont.addEventListener('click', function (e) {
        var m = e.target.closest('[data-mol]');
        if (m) {
          var tarjeta = m.closest('.combo'); if (!tarjeta) return;
          var cm = combos[+tarjeta.querySelector('[data-combo]').dataset.combo];
          tarjeta.dataset.tipo = m.dataset.mol;
          $$('[data-mol]', tarjeta).forEach(function (x) { x.setAttribute('aria-pressed', String(x === m)); });
          var ayuda = $('.combo-mol-ayuda', tarjeta);
          if (ayuda) ayuda.textContent = m.dataset.mol === MIXTO ? detalleMixto(cm) : '';
          return;
        }
        var b = e.target.closest('[data-combo]'); if (!b) return;
        var c = combos[+b.dataset.combo];
        var tipo = b.closest('.combo').dataset.tipo || ET.moliendaPorDefecto;
        itemsConMolienda(c, tipo).forEach(function (it) { Cart.add(it.id, it.tipo, it.cantidad, true); });
        volarAlCarrito(b);
        Toast.mostrar('Agregaste el combo «' + c.nombre + '».', 'Ver carrito', Cart.abrir);
      });
    };

    return { init: function () { render(); renderCombos(); initConsumo(); } };
  })();

  // ── Test «Encuentra tu café» ───────────────────────────────────────────────
  var Quiz = (function () {
    var resp = {};
    var PREGUNTAS = [
      { id: 'molino', texto: '¿Tienes molino de café en casa?', ops: [
        { v: 'si', e: '⚙️', t: 'Sí, tengo molino', s: 'Muelo justo antes de preparar' },
        { v: 'no', e: '🥄', t: 'No tengo', s: 'Lo quiero listo para usar' },
        { v: 'nose', e: '🤔', t: 'No estoy seguro', s: 'Recomiéndame' } ] },
      { id: 'metodo', texto: '¿Cómo lo preparas casi siempre?', ops: [
        { v: 'greca', e: '🫖', t: 'Greca', s: 'Cafetera italiana' },
        { v: 'goteo', e: '☕', t: 'Cafetera de goteo', s: 'La eléctrica de filtro' },
        { v: 'prensa', e: '🧋', t: 'Prensa francesa', s: 'De émbolo' },
        { v: 'v60', e: '🔻', t: 'V60 o Chemex', s: 'Filtro a mano' },
        { v: 'espresso', e: '⚡', t: 'Máquina espresso', s: 'Con portafiltro' },
        { v: 'olla', e: '🍲', t: 'Olla y colador', s: 'Como en la finca' } ] },
      { id: 'tazas', texto: '¿Cuántas tazas se toman al día en casa?', ops: [
        { v: '1', e: '1️⃣', t: 'Una', s: 'Solo yo, una al día' },
        { v: '3', e: '👫', t: 'De 2 a 3', s: 'En pareja o un par cada uno' },
        { v: '5', e: '👨‍👩‍👧', t: '4 o más', s: 'Familia cafetera' },
        { v: 'negocio', e: '🏪', t: 'Es para un negocio', s: 'Cafetería u oficina' } ] }
    ];
    var CONSEJO = {
      greca: 'En greca: llena el filtro sin apretar y retírala del fuego apenas empiece a sonar.',
      goteo: 'En cafetera de goteo: 15 g (unas 2 cucharadas y media) por cada taza de 240 ml.',
      prensa: 'En prensa francesa: deja reposar 4 minutos antes de bajar el émbolo.',
      v60: 'En V60: agua a 92–94 °C, primero un poco para «despertar» el café y luego en círculos.',
      espresso: 'En espresso: unos 18 g por doble, buscando 36 g de bebida en 25–30 segundos.',
      olla: 'En olla: apaga cuando hierva el agua, agrega el café, revuelve y deja reposar 4 minutos antes de colar.'
    };
    var cont, barra;

    var pintar = function (i) {
      barra.style.width = (i / PREGUNTAS.length * 100) + '%';
      if (i >= PREGUNTAS.length) return resultado();
      var q = PREGUNTAS[i];
      cont.innerHTML = '<div class="quiz-anim"><p class="quiz-pregunta">' + esc(q.texto) + '</p><div class="quiz-opciones">' +
        q.ops.map(function (o) {
          return '<button type="button" class="quiz-op" data-v="' + esc(o.v) + '"><span class="emoji" aria-hidden="true">' + o.e + '</span><b>' + esc(o.t) + '</b><small>' + esc(o.s) + '</small></button>';
        }).join('') + '</div>' + (i > 0 ? '<button type="button" class="quiz-volver" data-atras="' + (i - 1) + '">← Volver</button>' : '') + '</div>';
      $$('.quiz-op', cont).forEach(function (b) {
        b.addEventListener('click', function () { resp[q.id] = b.dataset.v; pintar(i + 1); });
      });
      var at = $('[data-atras]', cont);
      if (at) at.addEventListener('click', function () { pintar(+at.dataset.atras); });
    };

    var resultado = function () {
      var tipo = resp.molino === 'si' ? 'En grano' : 'Molido';
      if (resp.molino === 'nose') tipo = (resp.metodo === 'espresso') ? 'En grano' : 'Molido';
      var id, cant = 1, porDia = parseInt(resp.tazas, 10) || 0;
      if (resp.tazas === 'negocio') id = '2500g';
      else if (porDia <= 1) id = '250g';
      else if (porDia <= 3) id = '500g';
      else { id = '500g'; cant = 2; }
      var p = ET.producto(id);
      var tazas = ET.tazas(p) * cant;
      var dias = porDia ? Math.floor(tazas / porDia) : 0;
      var precio = p.precio * cant;
      var lineas = [
        tipo === 'En grano' ? 'En grano, para moler justo antes de preparar.' : 'Molido, listo para tu ' + ({ greca: 'greca', goteo: 'cafetera', prensa: 'prensa', v60: 'filtro', espresso: 'máquina', olla: 'olla' }[resp.metodo] || 'método') + '.',
        porDia ? 'Te dura unos ' + dias + ' días a ' + porDia + (porDia === 1 ? ' taza' : ' tazas') + ' por día.' : tazas + ' tazas de ' + p.gramosPorTaza + ' g por bolsa.',
        'Sale a ' + cop(ET.precioTaza(p)) + ' la taza.',
        ET.alcanzaGratis(precio) ? 'El envío es gratis (excepto destinos especiales).' : 'Envío desde ' + cop(ET.envioDesde()) + (ET.hayEnvioGratis() ? '; gratis desde ' + cop(ET.envio.gratisDesde) : ' según el destino; en Santa Rosa de Osos, sin costo') + '.'
      ];
      cont.innerHTML = '<div class="resultado quiz-anim">' +
        '<img src="' + foto(p.id) + '" alt="Bolsa de café de ' + esc(p.tamano) + '" loading="lazy" width="480" height="560">' +
        '<div><p class="sobretitulo">Tu café</p><h3>' + (cant > 1 ? cant + ' × ' : '') + esc(p.tamano) + ' ' + esc(tipo.toLowerCase()) + '</h3>' +
        '<ul>' + lineas.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ul>' +
        '<p class="producto-ayuda">' + esc(CONSEJO[resp.metodo] || '') + '</p>' +
        '<div class="resultado-acciones"><button type="button" class="btn btn-primario" id="quiz-agregar">Agregar por ' + cop(precio) + '</button>' +
        '<button type="button" class="quiz-volver" id="quiz-otra" style="color:var(--texto-suave);margin:0">Hacer el test otra vez</button></div></div></div>';
      $('#quiz-agregar').addEventListener('click', function (e) {
        Cart.add(p.id, tipo, cant, true); volarAlCarrito(e.currentTarget);
        Toast.mostrar('¡Listo! Agregaste tu café recomendado.', 'Ver carrito', Cart.abrir);
      });
      $('#quiz-otra').addEventListener('click', function () { resp = {}; pintar(0); });
    };

    return { init: function () {
      cont = $('#quiz-pasos'); barra = $('#quiz-barra');
      if (cont) pintar(0);
    } };
  })();

  // ── Calculadora de preparación ─────────────────────────────────────────────
  var Calculadora = (function () {
    // ratio = ml de agua por gramo de café (proporción de referencia)
    var METODOS = [
      { id: 'goteo', e: '☕', t: 'Goteo', s: '1:16', ratio: 16, g: null, consejo: 'Molienda media. Agua recién hervida que haya reposado un minuto.' },
      { id: 'greca', e: '🫖', t: 'Greca', s: '1:9', ratio: 9, g: null, consejo: 'Llena el filtro sin apretar. Fuego medio y retírala apenas empiece a borbotear.' },
      { id: 'prensa', e: '🧋', t: 'Prensa', s: '1:15', ratio: 15, g: null, consejo: 'Molienda gruesa. Reposa 4 minutos, rompe la costra y baja el émbolo despacio.' },
      { id: 'v60', e: '🔻', t: 'V60', s: '1:16', ratio: 16, g: null, consejo: 'Agua a 92–94 °C. Pre-infusión de 30 s con el doble de agua que de café; total de 3 minutos.' },
      { id: 'espresso', e: '⚡', t: 'Espresso', s: '1:2', ratio: 2, g: 18, consejo: 'Por cada doble: 18 g de café, 36 g de bebida en 25–30 segundos. Ajusta la molienda si sale muy rápido.' },
      { id: 'olla', e: '🍲', t: 'Olla', s: '1:15', ratio: 15, g: null, consejo: 'Hierve el agua, apaga, agrega el café, revuelve y deja reposar 4 minutos antes de colar.' }
    ];
    var actual = METODOS[0];
    var calcular = function () {
      var n = +$('#calc-tazas').value;
      $('#calc-tazas-v').textContent = n;
      var g = (actual.g || ET.gramosPorTaza) * n;
      var ml = Math.round(g * actual.ratio / 5) * 5;
      $('#calc-g').textContent = g;
      $('#calc-ml').textContent = ml;
      $('#calc-cuch').textContent = Math.round(g / 6);
      $('#calc-consejo').textContent = actual.consejo;
      $('.calc-uni', $('#calc-ml').parentNode).textContent = actual.id === 'espresso' ? 'g de bebida' : 'ml de agua';
    };
    return { init: function () {
      var cont = $('#metodos'); if (!cont) return;
      cont.innerHTML = METODOS.map(function (m, i) {
        return '<button type="button" class="metodo" role="radio" aria-checked="' + (i === 0) + '" data-m="' + i + '"><span class="emoji" aria-hidden="true">' + m.e + '</span><b>' + esc(m.t) + '</b><small>' + esc(m.s) + '</small></button>';
      }).join('');
      cont.addEventListener('click', function (e) {
        var b = e.target.closest('.metodo'); if (!b) return;
        actual = METODOS[+b.dataset.m];
        $$('.metodo', cont).forEach(function (x) { x.setAttribute('aria-checked', String(x === b)); });
        calcular();
      });
      $('#calc-tazas').addEventListener('input', calcular);
      calcular();
    } };
  })();

  // ── Café del mes: edición limitada (ET.especiales) ─────────────────────────
  // Solo se puede comprar cuando el servidor confirma que quedan bolsas: así
  // nunca se cobra con un servidor que aún no conoce la edición.
  var CafeMes = (function () {
    var p = null, tipo = ET.moliendaPorDefecto, cant = 1, estado = 'consultando', cupo = null;

    var foto2x = function (id) { return './assets/images/product-' + id + '-2x.jpg' + verFoto(id); };
    var dec = function (n) { return String(n).replace('.', ','); };

    var pintar = function () {
      var cont = $('#mes'); if (!cont) return;
      var m0 = ET.molienda.filter(function (m) { return m.id === tipo; })[0] || {};
      cont.innerHTML =
        '<figure class="mes-foto">' +
          '<img src="' + foto(p.id) + '" srcset="' + foto(p.id) + ' 480w, ' + foto2x(p.id) + ' 960w" sizes="(max-width: 960px) 340px, 440px" ' +
            'width="480" height="560" loading="lazy" decoding="async" alt="Bolsa marfil de ' + esc(p.nombre) + ' de ' + esc(p.tamano) + ' con su etiqueta: ' + esc(p.origen) + ', ' + p.altitud.toLocaleString('es-CO') + ' m, ' + dec(p.puntaje) + ' puntos">' +
          '<span class="mes-sello" aria-hidden="true"><span><b>' + dec(p.puntaje) + '</b><span>puntos</span></span></span>' +
        '</figure>' +
        '<div class="mes-texto">' +
          '<p class="sobretitulo">' + esc(p.antetitulo) + '</p>' +
          '<h2 id="mes-titulo" class="mes-titulo">' + esc(p.corto) + '</h2>' +
          '<p class="mes-origen">' + (p.vereda ? 'Vereda ' + esc(p.vereda) + ' · ' : '') + esc(p.origen) + ' · ' + p.altitud.toLocaleString('es-CO') + ' m s. n. m.</p>' +
          (p.proceso || p.caficultor ? '<p class="mes-ficha">' + [p.proceso ? 'Proceso ' + esc(p.proceso.toLowerCase()) : '', p.caficultor ? 'Caficultor: ' + esc(p.caficultor) : ''].filter(Boolean).join(' · ') + '</p>' : '') +
          '<ul class="mes-notas" aria-label="Notas de sabor">' + p.notas.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul>' +
          '<p class="mes-perfil">' + esc(p.perfil) + '</p>' +
          (p.pagina ? '<p class="mes-ficha-enlace"><a href="./' + esc(p.pagina) + '">Ficha completa: origen, caficultor y preparación →</a></p>' : '') +
          '<div class="mes-cupo" id="mes-cupo" aria-live="polite"></div>' +
          '<div class="mes-compra" id="mes-compra">' +
            '<div class="segmento" role="group" aria-label="Molienda">' + ET.molienda.map(function (m) {
              return '<button type="button" data-mes-tipo="' + esc(m.id) + '" aria-pressed="' + (m.id === tipo) + '">' + esc(m.texto) + '</button>';
            }).join('') + '</div>' +
            '<p class="mes-pago" id="mes-ayuda">' + esc(m0.ayuda || '') + '</p>' +
            '<div class="mes-fila">' +
              '<p class="mes-precio">' + cop(p.precio) + '<small>' + esc(p.tamano) + ' · ' + ET.tazas(p) + ' tazas · ' + cop(ET.precioTaza(p)) + ' la taza</small></p>' +
              '<div class="paso" role="group" aria-label="Cantidad de bolsas">' +
                '<button type="button" class="paso-btn" data-mes-cant="-1" aria-label="Una bolsa menos">−</button>' +
                '<output class="paso-valor" id="mes-cant" aria-live="polite">' + cant + '</output>' +
                '<button type="button" class="paso-btn" data-mes-cant="1" aria-label="Una bolsa más">+</button>' +
              '</div>' +
            '</div>' +
            '<div class="mes-botones">' +
              '<button type="button" class="btn btn-grande btn-oro" id="mes-comprar">Comprar con Wompi</button>' +
              '<button type="button" class="btn btn-fantasma" id="mes-agregar">Agregar al carrito</button>' +
            '</div>' +
            '<p class="mes-pago" id="mes-nota-pago">Tarjeta, PSE o Nequi · envío a toda Colombia según el destino.</p>' +
          '</div>' +
        '</div>';
      actualizar();
    };

    var actualizar = function () {
      var caja = $('#mes-cupo'), compra = $('#mes-compra'); if (!caja) return;
      var hay = estado === 'ok' && cupoEspecial[p.id] > 0;
      var queda = cupoEspecial[p.id];
      var hc = $('#hero-mes-cupo');   // etiqueta del banner del hero
      if (hc) hc.textContent = estado !== 'ok' ? 'Edición limitada' : (!hay ? 'Agotado' : (queda === 1 ? 'Queda 1 bolsa' : 'Quedan ' + queda + ' bolsas'));
      if (estado === 'consultando') caja.innerHTML = '<p>Consultando cuántas bolsas quedan…</p>';
      else if (estado === 'error') caja.innerHTML = '<p>Edición limitada. No pudimos consultar las bolsas disponibles en este momento.</p>';
      else if (!hay) caja.innerHTML = '<p class="mes-agotado">Se agotaron las bolsas de esta edición. Escríbenos y te avisamos cuando llegue el próximo café del mes.</p>';
      else caja.innerHTML = '<p>' + (queda === 1 ? 'Queda <b>1</b>' : 'Quedan <b>' + queda + '</b>') + (cupo ? ' de ' + cupo : '') + (queda === 1 && !cupo ? ' bolsa' : ' bolsas') + ' de esta edición.</p>' +
        (cupo ? '<div class="mes-barra" aria-hidden="true"><i style="width:' + Math.max(4, Math.round(queda / cupo * 100)) + '%"></i></div>' : '') +
        (p.maxPorPedido && queda > p.maxPorPedido ? '<p class="mes-tope">Máximo ' + p.maxPorPedido + ' bolsas por pedido.</p>' : '');
      if (!compra) return;
      if (hay && cant > queda) cant = queda;
      var out = $('#mes-cant'); if (out) out.textContent = cant;
      var comprar = $('#mes-comprar'), agregar = $('#mes-agregar');
      comprar.disabled = agregar.disabled = !hay;
      comprar.hidden = agregar.hidden = $('#mes-nota-pago').hidden = estado === 'error';
      comprar.textContent = estado === 'consultando' ? 'Consultando disponibilidad…' : (hay ? 'Comprar con Wompi' : 'Agotado');
      $$('[data-mes-cant]', compra).forEach(function (b) { b.disabled = !hay; });
      // Sin respuesta del servidor: el pedido sigue por WhatsApp
      var wa = $('#mes-wa');
      if (estado === 'error' && !wa) {
        wa = document.createElement('a'); wa.id = 'mes-wa'; wa.className = 'btn btn-wa';
        wa.target = '_blank'; wa.rel = 'noopener'; wa.textContent = 'Pedir por WhatsApp';
        wa.href = ET.wa('Hola Esencia y Taza, quiero el ' + p.nombre + ' de ' + p.tamano + ' (' + cop(p.precio) + '). ¿Tienen disponibilidad?');
        $('.mes-botones', compra).appendChild(wa);
      } else if (wa && estado !== 'error') wa.remove();
    };

    var consultar = function (forzar) {
      if (!ET.pago.pedidosUrl) { estado = 'error'; return actualizar(); }
      if (forzar) { estado = 'consultando'; actualizar(); }
      var ctrl = new AbortController(), to = setTimeout(function () { ctrl.abort(); }, 15000);
      fetch(ET.pago.pedidosUrl + '?accion=cupos&token=' + encodeURIComponent(ET.pago.clientToken) + (forzar ? '&t=' + Date.now() : ''),
        { redirect: 'follow', signal: ctrl.signal })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (j) {
          if (!j || !j.ok || !j.cupos) throw new Error('El servidor aún no conoce las ediciones limitadas');
          var c = j.cupos[p.id];
          cupoEspecial[p.id] = c ? Math.max(0, parseInt(c.disponibles, 10) || 0) : 0;
          cupo = c && c.cupo > 0 ? c.cupo : null;
          estado = 'ok';
        })
        .catch(function (e) { console.warn('[Café del mes]', e && e.message); estado = 'error'; })
        .finally(function () { clearTimeout(to); actualizar(); });
    };

    var init = function () {
      var sec = $('#cafe-del-mes');
      p = ET.especialVigente();
      if (!p) { if (sec) sec.hidden = true; return; }
      var hp = $('#hero-mes-precio'); if (hp) hp.textContent = cop(p.precio);
      if (!sec) return;
      pintar();
      consultar(false);
      sec.addEventListener('click', function (e) {
        var t = e.target.closest('[data-mes-tipo]');
        if (t) {
          tipo = t.dataset.mesTipo;
          $$('[data-mes-tipo]', sec).forEach(function (b) { b.setAttribute('aria-pressed', String(b === t)); });
          var m = ET.molienda.filter(function (x) { return x.id === tipo; })[0];
          $('#mes-ayuda').textContent = (m && m.ayuda) || '';
          return;
        }
        var c = e.target.closest('[data-mes-cant]');
        if (c) { cant = Math.max(1, Math.min(topeDe(p), cant + parseInt(c.dataset.mesCant, 10))); actualizar(); return; }
        if (e.target.closest('#mes-agregar')) { if (Cart.add(p.id, tipo, cant)) volarAlCarrito(e.target); return; }
        if (e.target.closest('#mes-comprar')) {
          // Si ya está en el carrito no se duplica: se va directo a pagar
          var ya = Cart.items().some(function (i) { return i.id === p.id; });
          if (ya || Cart.add(p.id, tipo, cant, true)) Checkout.abrir('wompi');
        }
      });
    };
    return { init: init, consultar: consultar };
  })();

  // ── Carrusel del hero: un banner cada 5 s ──────────────────────────────────
  // Se detiene con el botón de pausa (WCAG 2.2.2), mientras el puntero o el
  // foco están sobre el hero, si la pestaña o el hero no se ven, y no arranca
  // solo con «reducir movimiento». El banner 2 solo existe con un café del mes.
  var Carrusel = (function () {
    var INTERVALO = 5000;
    var hero, diapos = [], puntos = [], pausa, actual = 0, reloj = null;
    var pausadoUsuario = false, encima = false, visible = true;
    var reducido = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

    var ir = function (i) {
      actual = (i + diapos.length) % diapos.length;
      diapos.forEach(function (d, k) {
        var on = k === actual;
        d.classList.toggle('activa', on);
        if (on) { d.removeAttribute('aria-hidden'); d.inert = false; d.removeAttribute('inert'); }
        else { d.setAttribute('aria-hidden', 'true'); d.inert = true; d.setAttribute('inert', ''); }
      });
      puntos.forEach(function (b, k) { if (k === actual) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
      hero.classList.toggle('en-diapo-2', actual === 1);
    };
    var detener = function () { if (reloj) { clearInterval(reloj); reloj = null; } };
    var programar = function () {
      detener();
      if (pausadoUsuario || encima || !visible || document.hidden) return;
      reloj = setInterval(function () { ir(actual + 1); }, INTERVALO);
    };
    var fijarPausa = function (v) {
      pausadoUsuario = v;
      pausa.setAttribute('aria-pressed', String(v));
      pausa.setAttribute('aria-label', v ? 'Reanudar el cambio de banners' : 'Pausar el cambio de banners');
      programar();
    };

    var init = function () {
      hero = $('#inicio'); var mes = $('#hero-diapo-mes'), ctr = $('#hero-controles');
      if (!hero || !mes || !ctr) return;
      if (!ET.especialVigente()) { mes.remove(); return; }   // sin café del mes: un solo banner
      diapos = $$('.hero-diapo', hero); puntos = $$('.hero-punto', ctr); pausa = $('#hero-pausa');
      ctr.hidden = false;
      ctr.addEventListener('click', function (e) {
        var b = e.target.closest('[data-diapo]');
        if (b) { ir(parseInt(b.dataset.diapo, 10)); programar(); }
      });
      pausa.addEventListener('click', function () { fijarPausa(!pausadoUsuario); });
      hero.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { encima = true; programar(); } });
      hero.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') { encima = false; programar(); } });
      hero.addEventListener('focusin', function () { encima = true; programar(); });
      hero.addEventListener('focusout', function (e) { if (!hero.contains(e.relatedTarget)) { encima = false; programar(); } });
      document.addEventListener('visibilitychange', programar);
      if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { visible = en[0].isIntersecting; programar(); }, { threshold: 0.3 }).observe(hero);
      // Deslizar con el dedo sobre el texto (no sobre la bolsa, que se arrastra en 3D)
      var x0 = null;
      hero.addEventListener('touchstart', function (e) { x0 = e.target.closest('#escena') ? null : e.touches[0].clientX; }, { passive: true });
      hero.addEventListener('touchend', function (e) {
        if (x0 === null) return;
        var dx = e.changedTouches[0].clientX - x0; x0 = null;
        if (Math.abs(dx) > 50) { ir(actual + (dx < 0 ? 1 : -1)); programar(); }
      }, { passive: true });
      ir(0);
      fijarPausa(reducido);
    };
    return { init: init, ir: function (i) { ir(i); programar(); } };
  })();

  // ── Checkout (Wompi / WhatsApp) ────────────────────────────────────────────
  var Checkout = (function () {
    var metodo = 'wompi', focoPrevio = null;
    var abrir = function (m) {
      metodo = m || 'wompi';
      var ov = $('#checkout-overlay'); if (!ov) return;
      var dst = Cart.destino();
      if (dst.departamento && !$('#co-depto').value) $('#co-depto').value = dst.departamento;
      if (dst.ciudad && !$('#co-ciudad').value) $('#co-ciudad').value = dst.ciudad;
      resumen();
      focoPrevio = document.activeElement;
      Cart.cerrar(false);
      ov.hidden = false;
      document.body.style.overflow = 'hidden';
      // El botón del método elegido va primero
      var pagar = $('#co-btn-pagar'), wa = $('#co-btn-wa');
      if (metodo === 'whatsapp') wa.parentNode.insertBefore(wa, pagar); else pagar.parentNode.insertBefore(pagar, wa);
      setTimeout(function () { $('#co-nombre').focus(); }, 60);
    };
    var resumen = function () {
      var en = Cart.envio(), el = $('#co-total-resumen');
      var d = Cart.destino(), z = d.departamento ? ET.zonaEnvio(d.departamento, d.ciudad) : null;
      el.textContent = en === null ? cop(Cart.subtotal()) + ' + envío (elige el departamento)'
        : cop(Cart.total()) + (en ? ' (incluye envío ' + cop(en) + ')' : (z && !z.tarifa ? ' (entrega en Santa Rosa de Osos, sin costo)' : ' (envío gratis)'));
    };
    var cerrar = function () {
      var ov = $('#checkout-overlay'); if (!ov || ov.hidden) return;
      ov.hidden = true; document.body.style.overflow = '';
      if (focoPrevio && document.contains(focoPrevio)) focoPrevio.focus();
    };

    var validar = function (form) {
      var ok = true, primero = null;
      $$('[required]', form).forEach(function (el) {
        el.classList.remove('error'); el.removeAttribute('aria-invalid');
        if (!el.value.trim()) { el.classList.add('error'); el.setAttribute('aria-invalid', 'true'); ok = false; primero = primero || el; }
      });
      var em = $('#co-email');
      if (em.value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em.value.trim())) { em.classList.add('error'); ok = false; primero = primero || em; }
      var tel = $('#co-tel'), dig = tel.value.replace(/\D/g, '');
      if (tel.value.trim() && (dig.length < 7 || dig.length > 15)) { tel.classList.add('error'); ok = false; primero = primero || tel; }
      if ($('#co-req-factura').checked) {
        ['#co-tipo-doc', '#co-num-doc'].forEach(function (s) { var el = $(s); if (!el.value.trim()) { el.classList.add('error'); ok = false; primero = primero || el; } });
        if ($('#co-tipo-doc').value === 'NIT' && !$('#co-razon').value.trim()) { $('#co-razon').classList.add('error'); ok = false; primero = primero || $('#co-razon'); }
      }
      $('#co-error').textContent = ok ? '' : 'Revisa los campos marcados en rojo.';
      if (primero) { primero.focus(); primero.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
      return ok;
    };

    var lineasDe = function (items) {
      return items.map(function (i) { return '• ' + i.cantidad + 'x ' + i.nombre + ' ' + i.tamano + ' (' + i.tipo + ') — ' + cop(i.precio * i.cantidad); }).join('\n');
    };

    var guardarParaGracias = function (pedido) {
      try { sessionStorage.setItem('et_pedido_pendiente', JSON.stringify(Object.assign({}, pedido, { _exp: Date.now() + 30 * 60 * 1000 }))); } catch (_) {}
    };

    // Pedido por WhatsApp: no esperamos respuesta (keepalive evita cortarlo al salir).
    var registrarSinEsperar = function (payload) {
      if (!ET.pago.pedidosUrl) return;
      fetch(ET.pago.pedidosUrl, { method: 'POST', mode: 'no-cors', keepalive: true,
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(Object.assign({}, payload, { token: ET.pago.clientToken })) }).catch(function () {});
    };
    // Pago en línea: el servidor registra y devuelve monto y firma. text/plain
    // evita el preflight de CORS, que Apps Script no admite.
    var registrarParaPago = function (payload) {
      var ctrl = new AbortController(), to = setTimeout(function () { ctrl.abort(); }, 20000);
      return fetch(ET.pago.pedidosUrl, { method: 'POST', redirect: 'follow', signal: ctrl.signal,
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(Object.assign({}, payload, { token: ET.pago.clientToken })) })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (j) {
          if (!j.ok || !j.firma || !j.montoEnCentavos) {
            var err = new Error(j.error || 'Respuesta incompleta');
            err.cliente = !!(j.cliente || j.agotado);   // mensaje pensado para mostrarse tal cual
            throw err;
          }
          return j;
        })
        .finally(function () { clearTimeout(to); });
    };

    var mensajeWA = function (p) {
      var m = 'Hola Esencia y Taza, quiero hacer este pedido:\n\n' + p.productos + '\n\n*Total: ' + cop(p.total) + ' COP*\n\n';
      m += '📦 *Envío a:* ' + p.ciudad + ', ' + p.departamento + '\n' + p.direccion + (p.complemento ? ', ' + p.complemento : '') + '\n';
      m += '👤 *Nombre:* ' + p.nombre + '\n📱 *Tel:* ' + p.telefono + '\n';
      if (p.factura) m += '🧾 *Factura:* ' + p.tipoDoc + ' ' + p.numeroDoc + (p.razonSocial ? ' — ' + p.razonSocial : '') + '\n';
      if (p.recordatorio) m += '🔔 Quiero que me avisen cuando se me esté acabando el café.\n';
      return m + '\n¿Me confirman disponibilidad?';
    };

    var pagarWompi = function (pedido) {
      var btn = $('#co-btn-pagar'), txt = btn.innerHTML;
      btn.disabled = true; btn.textContent = 'Preparando pago seguro…';
      registrarParaPago(pedido).then(function (r) {
        pedido.total = Number(r.total) || pedido.total;
        guardarParaGracias(pedido);
        var tel = pedido.telefono.replace(/\D/g, '').slice(-10);
        var q = new URLSearchParams({
          'public-key': ET.pago.wompiPublicKey, 'currency': ET.pago.moneda,
          'amount-in-cents': r.montoEnCentavos, 'reference': r.referencia, 'signature:integrity': r.firma,
          'redirect-url': ET.pago.redirectUrl,
          'customer-data:email': pedido.email, 'customer-data:full-name': pedido.nombre, 'customer-data:phone-number': tel,
          'shipping-address:address-line-1': pedido.direccion, 'shipping-address:city': pedido.ciudad,
          'shipping-address:region': pedido.departamento, 'shipping-address:country': 'CO', 'shipping-address:phone-number': tel
        });
        window.location.href = 'https://checkout.wompi.co/p/?' + q.toString();
      }).catch(function (e) {
        console.error('[Wompi] No se pudo registrar el pedido:', e && e.message);
        btn.disabled = false; btn.innerHTML = txt;
        $('#co-error').innerHTML = '';
        // Edición limitada agotada o terminada: el servidor explica qué ajustar
        if ((e && e.cliente) || /agot|quedan|edición limitada/i.test((e && e.message) || '')) {
          $('#co-error').textContent = e.message;
          if (/agot|quedan|edición limitada|por pedido/i.test(e.message) && window.ETTienda && window.ETTienda.CafeMes) window.ETTienda.CafeMes.consultar(true);
          return;
        }
        var s = document.createElement('span');
        s.textContent = 'No pudimos abrir el pago en línea en este momento. ';
        var a = document.createElement('a');
        a.href = ET.wa(mensajeWA(pedido)); a.target = '_blank'; a.rel = 'noopener';
        a.textContent = 'Termina tu pedido por WhatsApp';
        $('#co-error').appendChild(s); $('#co-error').appendChild(a);
      });
    };

    var init = function () {
      var ov = $('#checkout-overlay'), form = $('#co-form'); if (!ov || !form) return;
      $('#co-close').addEventListener('click', cerrar);
      ov.addEventListener('click', function (e) { if (e.target === ov) cerrar(); });
      var chk = $('#co-req-factura'), tipo = $('#co-tipo-doc');
      chk.addEventListener('change', function () { $('#co-factura-fields').hidden = !chk.checked; });
      tipo.addEventListener('change', function () { $('#co-razon-field').hidden = tipo.value !== 'NIT'; });
      // El destino del formulario manda: recalcula el envío al cambiarlo
      var alDestino = function () { Cart.fijarDestino($('#co-depto').value, $('#co-ciudad').value); resumen(); };
      $('#co-depto').addEventListener('change', alDestino);
      $('#co-ciudad').addEventListener('change', alDestino);
      form.addEventListener('click', function (e) { var b = e.target.closest('[data-metodo]'); if (b) metodo = b.dataset.metodo; });
      form.addEventListener('input', function (e) { if (e.target.classList.contains('error') && e.target.value.trim()) e.target.classList.remove('error'); });

      form.addEventListener('submit', function (e) {
        e.preventDefault();
        if (e.submitter && e.submitter.dataset.metodo) metodo = e.submitter.dataset.metodo;
        if (!validar(form)) return;
        var items = Cart.items(); if (!items.length) return cerrar();
        Cart.fijarDestino($('#co-depto').value, $('#co-ciudad').value);
        var d = new FormData(form), en = Cart.envio() || 0;
        var ref = 'ET-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
        var pedido = {
          accion: 'nuevo_pedido', idPedido: ref, referencia: ref, metodo: metodo,
          productos: lineasDe(items) + '\n• Envío — ' + (en ? cop(en) : 'sin costo (Santa Rosa de Osos)'),
          envio: en, total: Cart.total(),           // solo para mostrar: el servidor recalcula
          items: items.map(function (i) {
            var o = { id: i.id, nombre: i.nombre, tamano: i.tamano, tipo: i.tipo, precio: i.precio, cantidad: i.cantidad };
            if (ET.esEspecial(ET.producto(i.id))) o.producto = i.id;   // el servidor cobra la edición limitada por su id
            return o;
          }),
          nombre: limpiar(d.get('nombre'), 100), email: limpiar(d.get('email'), 120), telefono: limpiar(d.get('telefono'), 20),
          departamento: limpiar(d.get('departamento'), 60), ciudad: limpiar(d.get('ciudad'), 80),
          direccion: limpiar(d.get('direccion'), 160), complemento: limpiar(d.get('complemento'), 120),
          factura: chk.checked, tipoDoc: limpiar(d.get('tipoDoc'), 5), numeroDoc: limpiar(d.get('numeroDoc'), 20),
          razonSocial: limpiar(d.get('razonSocial'), 120),
          recordatorio: !!($('#co-recordatorio') && $('#co-recordatorio').checked)
        };
        if (metodo === 'whatsapp') {
          guardarParaGracias(pedido);
          registrarSinEsperar(pedido);
          window.open(ET.wa(mensajeWA(pedido)), '_blank', 'noopener');
          window.location.href = new URL('gracias.html', window.location.href).href;
        } else {
          pagarWompi(pedido);
        }
      });
    };
    return { init: init, abrir: abrir, cerrar: cerrar };
  })();

  // ── Enlace activo del menú según la sección visible (menú: sitio.js) ──────
  var Nav = {
    init: function () {
      var lista = $('#nav-lista'); if (!lista || !('IntersectionObserver' in window)) return;
      var enlaces = $$('a[href^="#"]', lista);
      var io = new IntersectionObserver(function (ents) {
        ents.forEach(function (en) {
          if (!en.isIntersecting) return;
          enlaces.forEach(function (a) { a.classList.toggle('activo', a.getAttribute('href') === '#' + en.target.id); });
        });
      }, { rootMargin: '-45% 0px -50% 0px' });
      enlaces.forEach(function (a) { var sec = $(a.getAttribute('href')); if (sec) io.observe(sec); });
    }
  };

  // ── Barra de compra fija en celular ────────────────────────────────────────
  var BarraCompra = {
    init: function () {
      var barra = $('#barra-compra'), tienda = $('#cafes'), hero = $('#inicio');
      if (!barra || !tienda || !('IntersectionObserver' in window)) return;
      var enTienda = false, enHero = true;
      var act = function () {
        var mostrar = !enHero && !enTienda;
        barra.hidden = !mostrar;
        document.body.classList.toggle('con-barra', mostrar);
        $('#barra-cta').textContent = Cart.unidades() ? 'Pagar' : 'Comprar café';
      };
      new IntersectionObserver(function (e) { enTienda = e[0].isIntersecting; act(); }, { threshold: 0.15 }).observe(tienda);
      new IntersectionObserver(function (e) { enHero = e[0].isIntersecting; act(); }, { threshold: 0.2 }).observe(hero);
      $('#barra-carrito').addEventListener('click', Cart.abrir);
      $('#barra-cta').addEventListener('click', function (e) {
        if (Cart.unidades()) { e.preventDefault(); Checkout.abrir('wompi'); }
      });
    }
  };

  // ── Novedades por WhatsApp ─────────────────────────────────────────────────
  var Novedades = {
    init: function () {
      var f = $('#newsletter-form'); if (!f) return;
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var nom = limpiar($('#nl-nombre').value, 80), tel = limpiar($('#nl-telefono').value, 20).replace(/[^\d+]/g, '');
        var err = $('#nl-error');
        if (!nom || !tel) { err.textContent = 'Escribe tu nombre y tu WhatsApp.'; return; }
        if (!/^\+?\d{7,15}$/.test(tel)) { err.textContent = 'Revisa el número: debe tener entre 7 y 15 dígitos.'; return; }
        err.textContent = '';
        window.open(ET.wa('Hola Esencia y Taza, soy *' + nom + '* (' + tel + ') y quiero recibir novedades del café por WhatsApp. ☕'), '_blank', 'noopener');
        f.reset();
      });
    }
  };

  // ── Arranque ───────────────────────────────────────────────────────────────
  var iniciar = function () {
    Datos.init(); Catalogo.init(); Cart.render(); Quiz.init(); Calculadora.init();
    Checkout.init(); Nav.init(); BarraCompra.init(); Novedades.init(); CafeMes.init(); Carrusel.init();
    $('#cart-toggle').addEventListener('click', function (e) { e.preventDefault(); Cart.abrir(); });
    // Destino desde el carrito: opciones = departamentos del checkout + entrega local
    var selD = $('#cart-depto');
    if (selD) {
      var opts = $$('#co-depto option').filter(function (o) { return o.value; }).map(function (o) { return o.value; });
      var zl = ET.zona('santa-rosa');
      selD.innerHTML = '<option value="">Elige el departamento…</option>' +
        (zl ? '<option value="Antioquia|Santa Rosa de Osos">' + esc(zl.nombre) + ' (entrega local)</option>' : '') +
        opts.map(function (d) { return '<option value="' + esc(d) + '">' + esc(d) + '</option>'; }).join('');
      selD.addEventListener('change', function () {
        var par = selD.value.split('|');
        Cart.fijarDestino(par[0], par[1] || ($('#co-depto').value === par[0] ? $('#co-ciudad').value : ''));
      });
      Cart.render();
    }
    $('#cart-close').addEventListener('click', function () { Cart.cerrar(); });
    $('#cart-overlay').addEventListener('click', function () { Cart.cerrar(); });
    $('#cart-vaciar').addEventListener('click', Cart.vaciar);
    $('#cart-checkout').addEventListener('click', function () { Checkout.abrir('whatsapp'); });
    $('#cart-pagar').addEventListener('click', function () { Checkout.abrir('wompi'); });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      Checkout.cerrar(); Cart.cerrar(); if (window.ETSitio) window.ETSitio.cerrarMenu();
    });
    // #carrito en la URL abre el carrito (útil para enlaces desde redes)
    if (location.hash === '#carrito') Cart.abrir();
    window.ETTienda = { Cart: Cart, Checkout: Checkout, CafeMes: CafeMes, Carrusel: Carrusel };   // para efectos3d.js y pruebas
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
