/* ============================================================================
   ESENCIA Y TAZA — blog.js: solo lo propio de los artículos
   (cabecera, pie, menú y datos de contacto los maneja sitio.js)
   ============================================================================ */
(function () {
  'use strict';
  // Botón «Compartir por WhatsApp»: comparte la página actual
  var a = document.querySelector('.share-wa-btn');
  if (a) {
    var titulo = (document.querySelector('h1') || {}).textContent || document.title;
    a.href = 'https://wa.me/?text=' + encodeURIComponent(titulo.trim() + ': ' + location.href.split('#')[0]);
  }
}());
