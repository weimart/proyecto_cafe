# Esencia y Taza — tienda web

Tienda de **Esencia y Taza**, café de origen de Caicedo y Santa Rosa de Osos,
Antioquia (Colombia). En línea en **https://esenciaytaza.com**.

## Carpetas

| Carpeta | Qué hay | ¿Se publica? |
|---|---|---|
| `portal-mercado/` | La web: páginas, imágenes, CSS y JS, `robots.txt`, `sitemap.xml` | Sí, Netlify publica solo esta carpeta (`netlify.toml`) |
| `backend/` | `pedidos.gs` (pedidos y pagos Wompi) y `dashboard.gs` (versión 1.0 del panel, solo de referencia: el publicado es más nuevo) | No. Se copian a mano en Google Apps Script |
| `herramientas/` | `generar-marca.js` (logos y favicons) y `web/` (sincronizar, verificar, auditar, fuentes) | No |
| `marca/`, `img/` | Manual de marca, logos y piezas de campaña | No |
| `plantilla-control/` | Plantillas CSV de ventas, gastos y clientes | No |
| `archivo/` | Prototipos y versiones anteriores, solo de consulta | No |

`index.html` y `links.html` en la raíz solo redirigen a esenciaytaza.com, por si
alguien llega por la dirección antigua de GitHub Pages.

## Parámetros de la tienda

Precios, contacto, horarios, avisos por fecha, combos, reseñas de Google y ficha del café
están en **`portal-mercado/assets/js/config.js`**. Después de cambiarlo:

```
node herramientas/web/sincronizar.js   # datos para Google (JSON-LD), ?v= de caché, sitemap
node herramientas/web/verificar.js     # coherencia con backend/pedidos.gs, enlaces, CSP
node herramientas/web/auditar.js       # prueba en navegador real (necesita Playwright)
```

Precios, moliendas y envío también están en `backend/pedidos.gs`, que es el que cobra:
si cambian, se cambian en los dos y se publican juntos.

## Publicar cambios

1. Cambios en `portal-mercado/`: abrir un pull request; Netlify crea una vista previa.
   Al fusionar en `main` se publica en esenciaytaza.com.
2. Cambios en `backend/`: pegar el archivo en su proyecto de Apps Script y publicar una
   **nueva versión** de la implementación existente (así la URL no cambia).
3. `/assets/*` se guarda en caché un año: al cambiar un CSS o JS, sube el `?v=` con que
   lo carga el HTML.

Las llaves de Wompi y el PIN del panel van en *Propiedades del script*, nunca en el código.
Detalle de la puesta en marcha del pago: `PASOS-publicar-pagos-2026-10-21.md`.
