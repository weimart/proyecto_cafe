/* ============================================================================
   ESENCIA Y TAZA — config.js
   TODOS los parámetros de la tienda en un solo lugar. Las páginas los leen de
   aquí (window.ET); no repitas estos datos en el HTML ni en otros JS.

   Después de cambiar algo:
     node herramientas/web/sincronizar.js   (datos para Google + caché ?v=)
     node herramientas/web/verificar.js     (revisa que todo cuadre)

   OJO — tres datos viven también en el servidor (backend/pedidos.gs), que es
   quien cobra: los PRECIOS por tamaño, los TIPOS de molienda y la regla de
   ENVÍO. Si los cambias aquí, cámbialos allá y publica una versión nueva del
   Apps Script; verificar.js avisa si no coinciden.
   ============================================================================ */
window.ET = (function () {
  'use strict';

  var ET = {
    actualizado: '2026-12-10',

    marca: {
      nombre : 'Esencia y Taza',
      eslogan: 'El arte del origen, tradición que se cultiva',
      lema   : 'El origen en cada taza.',
      dominio: 'https://esenciaytaza.com'
    },

    contacto: {
      whatsapp       : '573022573244',          // sin + ni espacios (para wa.me)
      telefonoVisible: '+57 302 257 3244',
      correo         : 'comercial@esenciaytaza.com',
      ciudad         : 'Santa Rosa de Osos, Antioquia, Colombia',
      mensajeWhatsApp: 'Hola Esencia y Taza, quiero información sobre el café.'
    },

    horarios: [
      { dias: 'Lunes a viernes', texto: '8:00 a. m. – 12:30 p. m. y 1:30 – 5:00 p. m.' },
      { dias: 'Sábado',          texto: '8:00 a. m. – 2:00 p. m.' },
      { dias: 'Domingo y festivos', texto: 'Respondemos el siguiente día hábil' }
    ],

    // Lo mismo, en el formato que entiende Google (datos estructurados)
    horariosSchema: [
      { dias: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], abre: '08:00', cierra: '12:30' },
      { dias: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], abre: '13:30', cierra: '17:00' },
      { dias: ['Saturday'], abre: '08:00', cierra: '14:00' }
    ],

    redes: {
      usuario  : '@esenciaytazacafe',
      instagram: 'https://instagram.com/esenciaytazacafe',
      tiktok   : 'https://tiktok.com/@esenciaytazacafe'
    },

    // Ficha del café — sale de la calcomanía vigente (oct 2026). Solo datos
    // verificables: no agregues notas de sabor sin confirmarlas con el dueño.
    cafe: {
      nombre    : 'Café Origen Caicedo',
      origen    : 'Caicedo, Antioquia',
      region    : 'Occidente antioqueño',
      altitud   : 2000,                                  // m s. n. m.
      variedades: ['Caturra', 'Castillo', 'Colombia'],
      tostion   : 'Media',
      proceso   : 'Lavado',                              // así dice la etiqueta real
      puntaje   : 84.5,                                  // escala de especialidad: desde 80
      perfil    : { acidez: 2.5, dulzor: 3, cuerpo: 4 }   // sobre 5
    },

    gramosPorTaza: 15,            // cálculo de tazas y precio por taza (hogar)

    // Envío por zonas (análisis de transportadoras del 2026-12-02, skill
    // web-envios). gratisDesde, y de cada zona id/tarifa/departamentos/
    // ciudades/sinEnvioGratis, deben ser IGUALES a ENVIO en pedidos.gs, que es
    // quien cobra. Se toma la primera zona que coincide; '*' = cualquier otro.
    envio: {
      // 0 = sin envío gratis por monto (decisión del 2026-12-03). Para volver a
      // activarlo, pon el monto (antes 99000) aquí Y en ENVIO de pedidos.gs.
      // La entrega en Santa Rosa de Osos sigue sin costo (tarifa 0 de su zona).
      gratisDesde   : 0,
      diasCiudades  : '2 a 4 días hábiles',
      diasMunicipios: '4 a 6 días hábiles',
      zonas: [
        { id: 'santa-rosa', nombre: 'Santa Rosa de Osos', tarifa: 0, departamentos: ['Antioquia'], ciudades: ['santa rosa de osos', 'santa rosa'],
          texto: 'Entrega en el pueblo, sin costo' },
        { id: 'antioquia', nombre: 'Antioquia', tarifa: 10000, departamentos: ['Antioquia'],
          texto: 'Medellín y municipios de Antioquia' },
        { id: 'especial', nombre: 'Destinos especiales', tarifa: 35000, sinEnvioGratis: true,
          departamentos: ['San Andrés y Providencia', 'Amazonas', 'Guainía', 'Guaviare', 'Vaupés', 'Vichada'],
          texto: 'Islas y Amazonía/Orinoquía: la transportadora cobra tarifa especial' },
        { id: 'nacional', nombre: 'Resto de Colombia', tarifa: 15000, departamentos: ['*'],
          texto: 'Bogotá, Cali, Barranquilla y demás departamentos' }
      ]
    },

    // Catálogo. `tamano` debe ser IDÉNTICO a la clave de PRECIOS en pedidos.gs.
    // `insignia`: texto corto sobre la foto (sale de las ventas reales).
    // `gramosPorTaza` propio: solo para la bolsa de negocios.
    catalogo: [
      { id: '125g',  tamano: '125 g',  gramos: 125,  precio: 20000,
        insignia: 'Para probar', uso: 'Para conocerlo',
        desc: 'La forma de probar Caicedo antes de pedir más. Alcanza para una semana de una taza diaria.' },
      { id: '250g',  tamano: '250 g',  gramos: 250,  precio: 33000, destacado: true,
        insignia: 'El más pedido', uso: 'Consumo diario',
        desc: 'La bolsa que más se pide: 6 de cada 10 bolsas vendidas son de 250 g. Dos semanas de café para una persona.' },
      { id: '500g',  tamano: '500 g',  gramos: 500,  precio: 60000,
        insignia: 'Mejor precio por taza', uso: 'Para la casa',
        desc: 'Para la casa entera. Es la bolsa con el menor precio por taza del hogar.' },
      { id: '2500g', tamano: '2.5 kg', gramos: 2500, precio: 240000, gramosPorTaza: 10,
        insignia: 'Para negocios', uso: 'Cafeterías y oficinas',
        // Precio desde 2026-12-02. El envío se suma según la zona (skill web-envios).
        desc: 'Para cafeterías, restaurantes y oficinas: 250 tazas de 10 g. El envío se suma según el destino.' }
    ],

    // Café de especialidad del mes (edición limitada). Se muestra en la franja
    // «Café del mes» bajo el hero solo entre desde y hasta (inclusivas, hora de
    // Colombia; `hasta` vacío = sin fecha de fin, se acaba con el cupo). id, nombre, tamano, precio, desde y hasta deben ser IGUALES a
    // ESPECIALES en pedidos.gs, que cobra y lleva la cuenta: el número de bolsas
    // a la venta (cupo) vive SOLO allá y la web pregunta cuántas quedan.
    // Foto: assets/images/product-<id>.jpg (480×560) y product-<id>-2x.jpg.
    // Datos del perfil confirmados por el dueño el 2026-12-04; vereda, altura,
    // proceso, caficultor, acidez y cuerpo corregidos por él el 2026-12-07.
    especiales: [
      { id: 'bourbon-250g', nombre: 'Café Bourbon Amarillo', corto: 'Bourbon Amarillo',
        tamano: '250 g', gramos: 250, precio: 70000, maxPorPedido: 3, desde: '2026-12-07', hasta: '',
        origen: 'Caicedo, Antioquia', vereda: 'La Manga', altitud: 2100, puntaje: 86.5,
        proceso: 'Lavado', caficultor: 'Jhon Edison Castrillón',
        fotoV: 2,   // subirlo al rehacer la foto (etiqueta v5 del 2026-12-07)
        notas: ['guarapo de caña', 'naranja', 'floral'],
        perfil: 'Fragancia aromática y floral, acidez media cítrica a naranja y cuerpo medio, sutil y delicado.',
        antetitulo: 'Café de especialidad del mes · Edición limitada',
        // Página propia para Google (ficha completa). Sus datos estructurados los
        // escribe sincronizar.js; el texto de la página se edita a mano.
        pagina: 'bourbon-amarillo.html' }
    ],

    molienda: [
      { id: 'En grano', texto: 'En grano', ayuda: 'Si tienes molino: conserva mejor el aroma.' },
      { id: 'Molido',   texto: 'Molido',   ayuda: 'Listo para greca, goteo o prensa.' }
    ],
    moliendaPorDefecto: 'En grano',   // 8 de cada 10 bolsas vendidas son en grano

    // Combos: solo agrupan productos del catálogo al precio normal (el servidor
    // no conoce descuentos). `items[].id` = id del catálogo.
    // · Con `tipo` en cada ítem, la molienda es fija. Sin `tipo`, el cliente la
    //   elige en la tarjeta (En grano / Molido y, si son 2 bolsas, «1 y 1»).
    // · `temporada`: solo se muestra mientras esa temporada esté vigente, y
    //   entonces reemplaza a los combos de siempre (los que no la llevan).
    // · `desde`/`hasta` propios (opcionales) acotan un combo dentro de la temporada.
    combos: [
      { id: 'duo', nombre: 'Dúo para regalar', desc: 'Una para ti y otra para regalar.',
        items: [{ id: '250g', tipo: 'En grano', cantidad: 2 }] },
      { id: 'despensa', nombre: 'Despensa del mes', desc: 'Café para todo el mes en casa: dos bolsas de 500 g en grano.',
        items: [{ id: '500g', tipo: 'En grano', cantidad: 2 }] },
      { id: 'descubre', nombre: 'Grano y molido', desc: 'Prueba las dos moliendas y quédate con la tuya.',
        items: [{ id: '250g', tipo: 'En grano', cantidad: 1 }, { id: '250g', tipo: 'Molido', cantidad: 1 }] },

      // Navidad 2026 (diseño propuesto por Antigravity, revisado por Claude)
      { id: 'aguinaldo', temporada: 'navidad-2026', nombre: 'Aguinaldo para probar', etiqueta: 'Para regalar',
        desc: 'Dos bolsas pequeñas para repartir en intercambios o estrenar café de Caicedo.',
        items: [{ id: '125g', cantidad: 2 }] },
      { id: 'novena', temporada: 'navidad-2026', hasta: '2026-12-09', destacado: true,
        nombre: 'Noches de Novena', etiqueta: 'Especial Novena',
        desc: '750 g en dos bolsas para acompañar las nueve noches, del 16 al 24 de diciembre.',
        nota: 'Pide hasta el 9 de dic. para recibir antes del 16 (ciudades principales).',
        items: [{ id: '500g', cantidad: 1 }, { id: '250g', cantidad: 1 }] },
      { id: 'regalo-navidad', temporada: 'navidad-2026', desde: '2026-12-10', destacado: true,
        nombre: 'Regalo de Navidad', etiqueta: 'Para regalar',
        desc: '750 g en dos bolsas (500 g + 250 g) para regalar o compartir en las fiestas.',
        items: [{ id: '500g', cantidad: 1 }, { id: '250g', cantidad: 1 }] },
      { id: 'duo-arbol', temporada: 'navidad-2026', nombre: 'Dúo bajo el árbol', etiqueta: 'Para dos',
        desc: 'Una bolsa de 250 g para tu casa y otra lista para regalar.',
        items: [{ id: '250g', cantidad: 2 }] },
      { id: 'mesa-navidena', temporada: 'navidad-2026', nombre: 'Mesa navideña', etiqueta: 'Para compartir',
        desc: 'Un kilo en dos bolsas de 500 g para visitas largas, finca u oficina.',
        items: [{ id: '500g', cantidad: 2 }] }
    ],

    // Temporadas de combos (fechas inclusivas, hora de Colombia). `banda`
    // (opcional) es la franja que va debajo de los combos.
    temporadas: [
      { id: 'navidad-2026', desde: '2026-12-01', hasta: '2026-12-24',
        titulo: 'Café de Caicedo para regalar y compartir',
        sub: 'Combos de Navidad al precio de siempre',
        banda: { antetitulo: '16 al 24 de diciembre',
                 titulo: 'Nueve noches para encontrarnos alrededor de una taza',
                 texto: 'Las oraciones, consideraciones y villancicos de cada noche, en nuestra página.',
                 enlace: './novena.html', accion: 'Abrir la Novena' } }
    ],

    // Barra de avisos. Se muestra el primero vigente (fechas inclusivas, hora de
    // Colombia). Deja `hasta` vacío para un aviso sin fecha de fin.
    avisos: [
      { id: 'navidad-limite-ciudades-2026', desde: '2026-12-15', hasta: '2026-12-16',
        texto: '🎄 Para que llegue antes del 24 a las ciudades principales: pide hasta el 16 de diciembre.',
        enlace: '#combos', accion: 'Ver combos' },
      { id: 'navidad-santa-rosa-2026', desde: '2026-12-17', hasta: '2026-12-23',
        texto: '🎄 En Santa Rosa de Osos todavía llega para Navidad: pide hasta el 23 de diciembre.',
        enlace: '#combos', accion: 'Ver combos' },
      { id: 'bourbon-2026-12', desde: '2026-12-07', hasta: '',
        texto: '✨ Café del mes: Bourbon Amarillo de Caicedo, 86,5 puntos. Edición limitada.',
        enlace: '#cafe-del-mes', accion: 'Comprar' },
      { id: 'navidad-regalo-2026', desde: '2026-12-10', hasta: '2026-12-24',
        texto: '🎁 Regala café de Caicedo esta Navidad. Lo enviamos a toda Colombia.',
        enlace: '#combos', accion: 'Ver combos' },
      { id: 'pago-seguro', desde: '', hasta: '',
        texto: '🔒 Paga en línea con Wompi: tarjeta, PSE o Nequi.',
        enlace: '#cafes', accion: 'Comprar' }
    ],

    // Reseñas de Google. Se llenan cuando Google verifique el Perfil de Empresa:
    //  resenaUrl : Perfil → «Pedir opiniones» → enlace (https://g.page/r/XXXX/review)
    //  perfilUrl : enlace público de la ficha en Maps (https://maps.app.goo.gl/XXXX)
    //  calificacion / totalResenas: copiar a mano de la ficha (no inventar).
    // Mientras resenaUrl esté vacío no se muestra el botón de Google.
    google: {
      placeId     : '',       // alternativa a resenaUrl: id del lugar (ChIJ…); arma el enlace de reseña solo
      resenaUrl   : '',
      perfilUrl   : '',
      calificacion: null,     // ej. 4.9
      totalResenas: null,     // ej. 23
      revisado    : ''        // fecha en que se copiaron las cifras, ej. '2026-12-15'
    },

    pago: {
      wompiPublicKey: 'pub_prod_i8kgq0AwhbR6ZGuKKrvH1Nh6Fq8EnXZn',
      moneda        : 'COP',
      redirectUrl   : 'https://esenciaytaza.com/gracias.html',
      pedidosUrl    : 'https://script.google.com/macros/s/AKfycbwVbUa59Zlb-pD5dsLEKqw4AnnKBQdvQI3YhVgRAl4ZUwEC-hxhzafSXsrcJIB2FwU/exec',
      // NO es un secreto (viaja en el JS público): solo filtra bots. = CLIENT_TOKEN en pedidos.gs
      clientToken   : 'et_cli_v1_9f3a2b7c1d'
    }
  };

  // ── Utilidades derivadas (no son parámetros) ─────────────────────────────
  ET.cop = function (v) { return '$' + Math.round(v).toLocaleString('es-CO'); };
  // Busca por id o por tamaño en el catálogo; las ediciones limitadas, solo por id.
  ET.producto = function (id) {
    for (var i = 0; i < ET.catalogo.length; i++) if (ET.catalogo[i].id === id || ET.catalogo[i].tamano === id) return ET.catalogo[i];
    for (var j = 0; j < (ET.especiales || []).length; j++) if (ET.especiales[j].id === id) return ET.especiales[j];
    return null;
  };
  ET.esEspecial = function (p) { return !!p && (ET.especiales || []).indexOf(p) >= 0; };
  ET.tazas = function (p) { return Math.floor(p.gramos / (p.gramosPorTaza || ET.gramosPorTaza)); };
  ET.precioTaza = function (p) { return Math.round(p.precio / (p.gramos / (p.gramosPorTaza || ET.gramosPorTaza)) / 10) * 10; };
  // Misma lógica que _zonaEnvio/_costoEnvio en pedidos.gs
  ET.normTxt = function (s) {
    return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  };
  ET.zonaEnvio = function (departamento, ciudad) {
    var d = ET.normTxt(departamento), c = ET.normTxt(ciudad), zs = ET.envio.zonas;
    for (var i = 0; i < zs.length; i++) {
      var z = zs[i];
      var okD = z.departamentos.indexOf('*') >= 0 || z.departamentos.some(function (x) { return ET.normTxt(x) === d; });
      var okC = !z.ciudades || z.ciudades.some(function (x) { return c === ET.normTxt(x) || c.indexOf(ET.normTxt(x) + ' ') === 0; });
      if (okD && okC) return z;
    }
    return zs[zs.length - 1];
  };
  // Sin departamento devuelve null (aún no se sabe a dónde va).
  ET.costoEnvio = function (subtotal, departamento, ciudad) {
    if (subtotal <= 0) return 0;
    if (!departamento) return null;
    var z = ET.zonaEnvio(departamento, ciudad);
    if (!z.tarifa) return 0;
    if (!z.sinEnvioGratis && ET.alcanzaGratis(subtotal)) return 0;
    return z.tarifa;
  };
  // Envío gratis por monto: apagado si envio.gratisDesde es 0.
  ET.hayEnvioGratis = function () { return ET.envio.gratisDesde > 0; };
  ET.alcanzaGratis = function (monto) { return ET.hayEnvioGratis() && monto >= ET.envio.gratisDesde; };
  ET.envioDesde = function () {   // tarifa más baja con costo (para textos «desde $X»)
    return Math.min.apply(null, ET.envio.zonas.map(function (z) { return z.tarifa || Infinity; }));
  };
  ET.zona = function (id) { return ET.envio.zonas.filter(function (z) { return z.id === id; })[0]; };
  ET.wa = function (texto) {
    return 'https://wa.me/' + ET.contacto.whatsapp + (texto ? '?text=' + encodeURIComponent(texto) : '');
  };
  ET.hoyISO = function () {
    // Fecha de hoy en Colombia (UTC-5, sin horario de verano)
    var d = new Date(Date.now() - 5 * 3600 * 1000);
    return d.toISOString().slice(0, 10);
  };
  ET.avisoVigente = function () {
    var hoy = ET.hoyISO();
    for (var i = 0; i < ET.avisos.length; i++) {
      var a = ET.avisos[i];
      if ((!a.desde || a.desde <= hoy) && (!a.hasta || hoy <= a.hasta)) return a;
    }
    return null;
  };
  ET.enFechas = function (x) {
    var hoy = ET.hoyISO();
    return (!x.desde || x.desde <= hoy) && (!x.hasta || hoy <= x.hasta);
  };
  ET.especialVigente = function () {
    return (ET.especiales || []).filter(ET.enFechas)[0] || null;
  };
  ET.temporadaVigente = function () {
    return (ET.temporadas || []).filter(ET.enFechas)[0] || null;
  };
  // Combos a mostrar hoy: los de la temporada vigente o, si no hay, los de siempre
  ET.combosVigentes = function () {
    var t = ET.temporadaVigente();
    var lista = ET.combos.filter(function (c) {
      return t ? (c.temporada === t.id && ET.enFechas(c)) : !c.temporada;
    });
    return lista.length ? lista : ET.combos.filter(function (c) { return !c.temporada; });
  };
  // Enlace al formulario de reseña: resenaUrl, o el que se arma con placeId
  if (!ET.google.resenaUrl && /^[A-Za-z0-9_-]{20,}$/.test(ET.google.placeId || '')) {
    ET.google.resenaUrl = 'https://search.google.com/local/writereview?placeid=' + ET.google.placeId;
  }
  ET.googleListo = function () {
    return /^https:\/\/(g\.page|www\.google\.com|maps\.app\.goo\.gl|search\.google\.com|goo\.gl)\//.test(ET.google.resenaUrl || '');
  };

  return ET;
})();
