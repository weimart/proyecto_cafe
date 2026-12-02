/* ============================================================================
   ESENCIA Y TAZA — granos.js: granos de café que flotan por el banner y se
   deshacen en polvo de café molido.
   Dos lienzos: #granos-atras (detrás de la bolsa, más pequeños y suaves) y
   #granos-frente (pocos, grandes y desenfocados, como en primer plano).
   Se pausa fuera de pantalla o con la pestaña oculta. Con «reducir
   movimiento» solo pinta una escena quieta, sin polvo.
   ============================================================================ */
(function () {
  'use strict';
  var hero = document.getElementById('inicio');
  var cAtras = document.getElementById('granos-atras'), cFrente = document.getElementById('granos-frente');
  if (!hero || !cAtras || !cFrente || !cAtras.getContext) return;
  var reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var DPR = Math.min(window.devicePixelRatio || 1, 1.6);
  var TONOS = [   // claro, medio, oscuro: tostión media
    ['#9a6640', '#5e341c', '#2a140a'],
    ['#8a5634', '#4f2b16', '#241108'],
    ['#a8744a', '#6a3d22', '#33190c']
  ];
  var POLVO = ['#6b3e22', '#4a2814', '#8b5a36', '#3a1e0f', '#7a4a2a', '#a0703f'];
  var aleatorio = function (a, b) { return a + Math.random() * (b - a); };

  // Sprite de un grano (cuerpo con volumen, hendidura en S y brillo), con desenfoque opcional
  function sprite(tam, tono, desenfoque) {
    var pad = Math.ceil(tam * 0.3 + desenfoque * 3);
    var c = document.createElement('canvas');
    c.width = c.height = Math.ceil((tam + pad) * 2 * DPR);
    var g = c.getContext('2d');
    g.scale(DPR, DPR);
    g.translate(tam + pad, tam + pad);
    if (desenfoque) g.filter = 'blur(' + desenfoque + 'px)';
    var rx = tam * 0.62, ry = tam * 0.82;
    // sombra propia
    g.beginPath(); g.ellipse(tam * 0.06, tam * 0.08, rx, ry, 0, 0, Math.PI * 2);
    g.fillStyle = 'rgba(40,18,6,.35)'; g.fill();
    // cuerpo
    var gr = g.createRadialGradient(-rx * 0.4, -ry * 0.45, tam * 0.08, 0, 0, ry * 1.05);
    gr.addColorStop(0, tono[0]); gr.addColorStop(0.55, tono[1]); gr.addColorStop(1, tono[2]);
    g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); g.fillStyle = gr; g.fill();
    // borde un poco más oscuro
    g.lineWidth = tam * 0.05; g.strokeStyle = 'rgba(20,8,3,.35)'; g.stroke();
    // hendidura en S
    var s = function (dx) {
      g.beginPath(); g.moveTo(-tam * 0.04 + dx, -ry * 0.86);
      g.bezierCurveTo(tam * 0.26 + dx, -ry * 0.32, -tam * 0.26 + dx, ry * 0.32, tam * 0.04 + dx, ry * 0.86);
    };
    s(0); g.strokeStyle = 'rgba(22,9,3,.92)'; g.lineWidth = tam * 0.12; g.lineCap = 'round'; g.stroke();
    s(tam * 0.07); g.strokeStyle = 'rgba(255,214,170,.16)'; g.lineWidth = tam * 0.045; g.stroke();
    // brillo de la tostión
    var br = g.createRadialGradient(-rx * 0.35, -ry * 0.4, 0, -rx * 0.35, -ry * 0.4, rx * 0.7);
    br.addColorStop(0, 'rgba(255,235,210,.32)'); br.addColorStop(1, 'rgba(255,235,210,0)');
    g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); g.fillStyle = br; g.fill();
    return { c: c, r: (tam + pad) };
  }

  function Capa(canvas, opciones) {
    this.cv = canvas; this.g = canvas.getContext('2d'); this.o = opciones;
    this.granos = []; this.polvo = []; this.w = 0; this.h = 0;
  }
  Capa.prototype.medir = function () {
    var r = hero.getBoundingClientRect();
    this.w = r.width; this.h = r.height;
    this.cv.width = Math.round(this.w * DPR); this.cv.height = Math.round(this.h * DPR);
    this.cv.style.width = this.w + 'px'; this.cv.style.height = this.h + 'px';
    this.g.setTransform(DPR, 0, 0, DPR, 0, 0);
  };
  Capa.prototype.nuevo = function (inicial) {
    var o = this.o, tam = aleatorio(o.tam[0], o.tam[1]);
    var zonaX = o.zona ? o.zona(this.w) : [0, this.w];
    var b = {
      sp: sprite(tam, TONOS[(Math.random() * TONOS.length) | 0], o.desenfoque ? aleatorio(o.desenfoque[0], o.desenfoque[1]) : 0),
      tam: tam, x: aleatorio(zonaX[0], zonaX[1]), y: aleatorio(-20, this.h + 20),
      vx: (o.afuera ? aleatorio(0.02, 0.16) : aleatorio(-0.18, 0.18)) * o.vel, vy: aleatorio(-0.22, 0.06) * o.vel,
      rot: aleatorio(0, Math.PI * 2), vr: aleatorio(-0.006, 0.006),
      vida: aleatorio(o.vida[0], o.vida[1]) * (inicial ? Math.random() + 0.3 : 1),
      deshace: 0, alfa: inicial ? 1 : 0, op: aleatorio(o.op[0], o.op[1])
    };
    if (!inicial) {   // entra desde abajo o por un lado
      if (Math.random() < 0.6) b.y = this.h + tam * 1.5; else b.x = Math.random() < 0.5 ? -tam * 1.5 : this.w + tam * 1.5;
    }
    return b;
  };
  Capa.prototype.iniciar = function () {
    this.medir(); this.granos = [];
    for (var i = 0; i < this.o.n(this.w); i++) this.granos.push(this.nuevo(true));
  };
  Capa.prototype.polvoDe = function (b, cuantos) {
    for (var i = 0; i < cuantos && this.polvo.length < 1400; i++) {
      var ang = Math.random() * Math.PI * 2, rad = Math.sqrt(Math.random());
      var px = b.x + Math.cos(ang) * b.tam * 0.6 * rad, py = b.y + Math.sin(ang) * b.tam * 0.8 * rad;
      this.polvo.push({
        x: px, y: py, vx: b.vx + Math.cos(ang) * aleatorio(0.15, 0.9) + aleatorio(0.1, 0.45),
        vy: b.vy + Math.sin(ang) * aleatorio(0.15, 0.7) - aleatorio(0.05, 0.35),
        r: aleatorio(0.5, 1.9) * (this.o.escalaPolvo || 1), vida: aleatorio(90, 200), t: 0,
        col: POLVO[(Math.random() * POLVO.length) | 0], op: b.op
      });
    }
  };
  Capa.prototype.paso = function (dt) {
    var g = this.g, w = this.w, h = this.h;
    g.clearRect(0, 0, w, h);
    for (var i = 0; i < this.granos.length; i++) {
      var b = this.granos[i];
      b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.vr * dt;
      if (b.alfa < 1 && !b.deshace) b.alfa = Math.min(1, b.alfa + 0.02 * dt);
      b.vida -= dt;
      if (b.vida <= 0 && !b.deshace) b.deshace = 0.0001;
      var esc = 1;
      if (b.deshace) {   // se desmorona en ~1,5 s soltando polvo
        b.deshace += 0.011 * dt;
        esc = Math.max(0, 1 - b.deshace);
        this.polvoDe(b, Math.round((this.o.polvo || 7) * dt));
        if (b.deshace >= 1) { this.granos[i] = this.nuevo(false); continue; }
      }
      var fuera = b.x < -80 || b.x > w + 80 || b.y < -80 || b.y > h + 80;
      if (fuera && b.alfa >= 1 && (b.vy < 0 ? b.y < -80 : true)) { this.granos[i] = this.nuevo(false); continue; }
      g.save();
      g.globalAlpha = b.alfa * b.op * (b.deshace ? Math.pow(esc, 0.6) : 1);
      g.translate(b.x, b.y); g.rotate(b.rot); g.scale(esc, esc);
      g.drawImage(b.sp.c, -b.sp.r, -b.sp.r, b.sp.r * 2, b.sp.r * 2);
      g.restore();
    }
    for (var j = this.polvo.length - 1; j >= 0; j--) {
      var p = this.polvo[j];
      p.t += dt; p.vx *= Math.pow(0.985, dt); p.vy = p.vy * Math.pow(0.985, dt) + 0.003 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.t >= p.vida) { this.polvo.splice(j, 1); continue; }
      g.globalAlpha = p.op * (1 - p.t / p.vida) * 0.9;
      g.fillStyle = p.col;
      g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  };

  var movil = function (w) { return w < 720; };
  var atras = new Capa(cAtras, {
    n: function (w) { return movil(w) ? 14 : 30; }, tam: [9, 22], vel: 1, vida: [260, 720], op: [0.55, 0.95],
    desenfoque: [0, 1.2], polvo: 6
  });
  // Primer plano: pocos granos grandes y desenfocados en los bordes. No se deshacen
  // (el polvo encima de la bolsa o del texto ensuciaría la presentación).
  var frente = new Capa(cFrente, {
    n: function (w) { return movil(w) ? 0 : 4; }, tam: [26, 42], vel: 1.2, vida: [1e9, 1e9], op: [0.75, 0.95],
    desenfoque: [3, 5.5], polvo: 0,
    zona: function (w) { return [w * 0.9, w + 20]; }, afuera: true   // borde derecho, alejándose del centro
  });

  atras.iniciar(); frente.iniciar();
  if (reducido) { atras.paso(0); frente.paso(0); return; }

  var visible = true, ultimo = 0, corriendo = false;
  var bucle = function (t) {
    if (!visible || document.hidden) { corriendo = false; return; }
    var dt = ultimo ? Math.min(3, (t - ultimo) / 16.67) : 1; ultimo = t;
    atras.paso(dt); frente.paso(dt);
    requestAnimationFrame(bucle);
  };
  var arrancar = function () { if (!corriendo) { corriendo = true; ultimo = 0; requestAnimationFrame(bucle); } };
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (e) { visible = e[0].isIntersecting; if (visible) arrancar(); }).observe(hero);
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) arrancar(); });
  var to;
  window.addEventListener('resize', function () { clearTimeout(to); to = setTimeout(function () { atras.iniciar(); frente.iniciar(); }, 200); });
  arrancar();
})();
