/* ============================================================================
   ESENCIA Y TAZA — link.js: página de enlaces (biografía de redes)
   Pinta las bolsas con precio y precio por taza desde config.js.
   ============================================================================ */
(function () {
  'use strict';
  var ET = window.ET, cont = document.getElementById('mini-bolsas');
  if (!ET || !cont) return;
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  };
  cont.innerHTML = ET.catalogo.map(function (p) {
    return '<a class="mini-bolsa' + (p.destacado ? ' destacada' : '') + '" href="./#cafes">' +
      '<img src="./assets/images/product-' + esc(p.id) + '.jpg" alt="" width="240" height="280" loading="lazy">' +
      '<span class="mb-tamano">' + esc(p.tamano) + '</span>' +
      '<span class="mb-insignia">' + esc(p.insignia || p.uso) + '</span>' +
      '<span class="mb-precio">' + ET.cop(p.precio) + '</span>' +
      '<span class="mb-taza">' + ET.cop(ET.precioTaza(p)) + ' la taza</span></a>';
  }).join('');
  // El texto del envío sale de config (envío gratis solo si gratisDesde > 0)
  var b = document.querySelector('.boton-enlace.principal span');
  if (b) b.textContent = 'Pago en línea · ' + (ET.hayEnvioGratis() ? 'envío gratis desde ' + ET.cop(ET.envio.gratisDesde) : 'envío a toda Colombia');
}());
