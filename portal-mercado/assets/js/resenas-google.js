/* ============================================================================
   resenas-google.js — Opiniones en Google
   Pinta, en cada elemento [data-google-resenas], lo que haya en ET.google
   (config.js):
     · calificación y número de reseñas, si se copiaron de la ficha de Google
     · botón «Califica nuestro café en Google» → formulario de reseñas
     · si aún no hay enlace (perfil sin verificar): invitación a contar la
       experiencia por WhatsApp, sin botón de Google
   En gracias.html, sin contenedor marcado, se pone debajo de los botones.

   Reglas de Google que este archivo respeta (incumplirlas puede borrar las
   reseñas o la ficha): se invita a TODOS por igual, sin filtrar a los
   contentos, y no se ofrece nada a cambio de opinar. Las cifras nunca se
   inventan: solo se muestran las que alguien copió de la ficha real.
   ============================================================================ */
(function () {
  'use strict';
  var ET = window.ET;
  if (!ET || !ET.google) return;
  var g = ET.google;
  var listo = ET.googleListo();
  var perfilOk = /^https:\/\/(g\.page|www\.google\.com|maps\.app\.goo\.gl|maps\.google\.com|goo\.gl)\//.test(g.perfilUrl || '');
  var tieneNota = typeof g.calificacion === 'number' && g.calificacion > 0 && g.calificacion <= 5 && g.totalResenas > 0;

  var LOGO = '<svg class="g-logo" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';

  var el = function (tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

  function panel(variante) {
    var p = el('div', 'g-panel');
    if (tieneNota) {
      var nota = el('div', 'g-nota');
      nota.appendChild(el('span', 'g-num', g.calificacion.toFixed(1).replace('.', ',')));
      var col = el('div');
      var est = el('span', 'g-estrellas', '★★★★★');
      est.style.setProperty('--p', (g.calificacion / 5 * 100) + '%');
      est.setAttribute('role', 'img');
      est.setAttribute('aria-label', g.calificacion.toFixed(1).replace('.', ',') + ' de 5 estrellas');
      col.appendChild(est);
      col.appendChild(el('p', 'g-meta', g.totalResenas + (g.totalResenas === 1 ? ' opinión' : ' opiniones') + ' en Google'));
      nota.appendChild(col);
      p.appendChild(nota);
    }
    if (listo) {
      var a = el('a', 'g-boton');
      a.href = g.resenaUrl; a.target = '_blank'; a.rel = 'noopener noreferrer';
      a.innerHTML = LOGO;
      a.appendChild(document.createTextNode(variante === 'pie' ? 'Califícanos en Google' : 'Califica nuestro café en Google'));
      p.appendChild(a);
      if (perfilOk && tieneNota) {
        var v = el('a', 'g-boton secundario', 'Leer las opiniones');
        v.href = g.perfilUrl; v.target = '_blank'; v.rel = 'noopener noreferrer';
        p.appendChild(v);
      }
      if (variante !== 'pie') p.appendChild(el('p', 'g-aviso', 'Toma un minuto. Se abre Google con tu cuenta.'));
    } else {
      if (variante === 'pie') return null;   // en el pie no mostramos nada hasta tener el enlace
      var w = el('a', 'g-boton');
      w.href = ET.wa('Hola Esencia y Taza, quiero contarles cómo me pareció el café: ');
      w.target = '_blank'; w.rel = 'noopener';
      w.textContent = '💬 Cuéntanos cómo te pareció';
      p.appendChild(w);
      p.appendChild(el('p', 'g-aviso', 'Muy pronto podrás calificarnos también en Google.'));
    }
    return p;
  }

  var contenedores = document.querySelectorAll('[data-google-resenas]');
  if (contenedores.length) {
    Array.prototype.forEach.call(contenedores, function (c) {
      var p = panel(c.getAttribute('data-google-resenas'));
      if (p) c.appendChild(p);
    });
    return;
  }

  // gracias.html: debajo de los botones de la compra
  var wa = document.getElementById('gr-btn-wa');
  if (wa && wa.parentNode && listo) {
    var caja = el('div', 'resena-google');
    caja.appendChild(el('p', null, '¿Ya probaste el café? Cuéntalo en Google: tu opinión ayuda a que más personas encuentren café de Caicedo.'));
    caja.appendChild(panel('gracias'));
    wa.parentNode.parentNode.insertBefore(caja, wa.parentNode.nextSibling);
  }
})();
