/* ============================================================================
   ESENCIA Y TAZA — efectos3d.js
   Movimiento y profundidad, todo con CSS 3D (sin librerías, cumple la CSP):
     · la bolsa real del inicio (foto recortada en alta definición): se inclina en
       3D con el mouse o arrastrándola, con un reflejo que se desliza
     · (los granos que se vuelven polvo están en granos.js)
     · tarjetas de producto que se inclinan con brillo bajo el puntero
     · aparición al hacer scroll, contadores y medidor de puntaje
   Si la persona pidió «reducir movimiento», solo se muestran los estados finales.
   ============================================================================ */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var punteroFino = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var raf = window.requestAnimationFrame.bind(window);

  // ── La bolsa real: se inclina en 3D con el mouse o arrastrándola ──────────
  // (es una foto: se inclina hasta ±16°, no da la vuelta completa)
  function bolsa3d() {
    var escena = $('#escena'), hero = $('#inicio');
    if (!escena) return;
    var rx = 0, ry = 0;
    var aplicar = function () {
      escena.style.setProperty('--rx', rx.toFixed(2) + 'deg');
      escena.style.setProperty('--ry', ry.toFixed(2) + 'deg');
      escena.style.setProperty('--brillo', (50 + ry * 2.6).toFixed(1) + '%');
    };
    if (reducido) { aplicar(); return; }
    var lim = function (v, m) { return Math.max(-m, Math.min(m, v)); };

    var arrastrando = false, ultimo = 0;
    if (punteroFino) {
      hero.addEventListener('pointermove', function (e) {
        if (arrastrando) return;
        var r = hero.getBoundingClientRect();
        var nx = (e.clientX - r.left) / r.width * 2 - 1, ny = (e.clientY - r.top) / r.height * 2 - 1;
        raf(function () { rx = -ny * 7; ry = nx * 12; aplicar(); });
      });
      hero.addEventListener('pointerleave', function () { if (!arrastrando) { rx = 0; ry = 0; aplicar(); } });
    }
    var x0 = 0, y0 = 0, rx0 = 0, ry0 = 0;
    escena.addEventListener('pointerdown', function (e) {
      arrastrando = true; escena.classList.add('arrastrando');
      x0 = e.clientX; y0 = e.clientY; rx0 = rx; ry0 = ry;
      try { escena.setPointerCapture(e.pointerId); } catch (_) {}
    });
    escena.addEventListener('pointermove', function (e) {
      if (!arrastrando) return;
      ry = lim(ry0 + (e.clientX - x0) * 0.12, 16);
      rx = lim(rx0 - (e.clientY - y0) * 0.08, 10);
      raf(aplicar);
    });
    var soltar = function () {
      if (!arrastrando) return;
      arrastrando = false; escena.classList.remove('arrastrando'); ultimo = Date.now();
      rx = 0; ry = 0; aplicar();
    };
    escena.addEventListener('pointerup', soltar);
    escena.addEventListener('pointercancel', soltar);

    // En pantallas táctiles: un vaivén suave mientras se ve
    if (!punteroFino) {
      var t0 = performance.now();
      var vaiven = function (t) {
        if (!arrastrando && Date.now() - ultimo > 2500 && estaVisible(escena)) {
          ry = Math.sin((t - t0) / 1700) * 9; rx = Math.sin((t - t0) / 2300) * 3; aplicar();
        }
        raf(vaiven);
      };
      raf(vaiven);
    }
  }

  var visibles = new WeakMap();
  function estaVisible(el) { return visibles.has(el) ? visibles.get(el) : true; }
  if ('IntersectionObserver' in window) {
    var ioVis = new IntersectionObserver(function (e) { e.forEach(function (x) { visibles.set(x.target, x.isIntersecting); }); });
    var esc = document.getElementById('escena'); if (esc) ioVis.observe(esc);
  }

  // ── Tarjetas que se inclinan ───────────────────────────────────────────────
  function inclinar() {
    if (reducido || !punteroFino) return;
    var grid = $('#products-grid'); if (!grid) return;
    grid.addEventListener('pointermove', function (e) {
      var card = e.target.closest('.producto'); if (!card) return;
      var r = card.getBoundingClientRect();
      var px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      raf(function () {
        card.style.setProperty('--ty', ((px - .5) * 10) + 'deg');
        card.style.setProperty('--tx', ((.5 - py) * 8) + 'deg');
        card.style.setProperty('--mx', (px * 100) + '%');
        card.style.setProperty('--my', (py * 100) + '%');
      });
    });
    grid.addEventListener('pointerout', function (e) {
      var card = e.target.closest('.producto');
      if (card && !card.contains(e.relatedTarget)) { card.style.setProperty('--tx', '0deg'); card.style.setProperty('--ty', '0deg'); }
    });
  }

  // ── Montaña del origen: capas que se separan al hacer scroll ──────────────
  function montana() {
    var m = $('#montana3d'); if (!m || reducido) return;
    var capas = $$('.m-capa', m);
    var mover = function () {
      var r = m.getBoundingClientRect(), vh = window.innerHeight;
      if (r.bottom < 0 || r.top > vh) return;
      var k = (r.top + r.height / 2 - vh / 2) / vh;   // -0.5 … 0.5
      capas.forEach(function (c, i) { c.style.transform = 'translate3d(0,' + (k * (3 - i) * 26) + 'px,0) scale(' + (1 + i * .015) + ')'; });
    };
    window.addEventListener('scroll', function () { raf(mover); }, { passive: true });
    mover();
  }

  // ── Aparición, contadores y medidor ────────────────────────────────────────
  function contar(el) {
    var fin = parseFloat(el.dataset.contar), dec = +(el.dataset.dec || 0), miles = el.dataset.miles;
    var fmt = function (v) {
      var s = v.toFixed(dec).replace('.', ',');
      return miles ? Math.round(v).toLocaleString('es-CO') : s;
    };
    if (reducido) { el.textContent = fmt(fin); return; }
    var t0 = performance.now(), dur = 1400;
    var paso = function (t) {
      var p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(fin * e);
      if (p < 1) raf(paso);
    };
    raf(paso);
  }

  function apariciones() {
    // Se marcan aquí (no en el HTML) para que sin JavaScript todo se vea.
    $$('.seccion-cabeza, .origen-foto, .ficha, .tarjeta-confianza, .faq details, .canal, .novedades, .calc-panel, .metodos, .opiniones-caja').forEach(function (el) { el.classList.add('revelar'); });
    var medidor = $('#medidor-valor'), barras = $('#barras');
    var marcar = function (el) {
      el.classList.add('visto');
      if (el.matches('.cifras')) $$('[data-contar]', el).forEach(contar);
    };
    if (!('IntersectionObserver' in window)) { $$('.revelar').forEach(marcar); return; }
    var io = new IntersectionObserver(function (ents) {
      ents.forEach(function (en) {
        if (!en.isIntersecting) return;
        marcar(en.target);
        if (en.target === barras && medidor) {
          // 84,5 en la escala 80–100 → fracción del arco
          var pts = (window.ET && window.ET.cafe.puntaje) || 84.5;
          var frac = Math.max(0, Math.min(1, (pts - 80) / 20));
          medidor.style.strokeDashoffset = String(158 * (1 - (0.35 + frac * 0.65)));
        }
        io.unobserve(en.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    $$('.revelar, .cifras').forEach(function (el) { io.observe(el); });
    if (barras) io.observe(barras);
    // Las tarjetas que main.js pinta después también deben aparecer
    var grid = $('#products-grid');
    if (grid && 'MutationObserver' in window) {
      new MutationObserver(function () { $$('.revelar:not(.visto)', grid).forEach(function (el) { io.observe(el); }); })
        .observe(grid, { childList: true });
      $$('.revelar', grid).forEach(function (el) { io.observe(el); });
    }
    var combos = $('#combos-rejilla');
    if (combos) $$('.revelar', combos).forEach(function (el) { io.observe(el); });
  }

  // Puntaje de la ficha desde config (por si cambia)
  function datosFicha() {
    var ET = window.ET; if (!ET) return;
    var n = $('#medidor-num'); if (n) n.textContent = String(ET.cafe.puntaje).replace('.', ',');
  }

  var iniciar = function () { if (!reducido) document.documentElement.classList.add('anima'); datosFicha(); bolsa3d(); inclinar(); montana(); apariciones(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
