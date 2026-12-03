# Publicar el rediseño de la tienda (v3)

La web nueva y el servidor de pedidos cambian **juntos** (precios de 2,5 kg y envío por zonas).
Hacer los pasos el mismo día, en este orden.

## 1. Revisar la vista previa

Abrir el pull request de la rama `sitio/rediseno-v3`:
https://github.com/weimart/proyecto_cafe/pull/new/sitio/rediseno-v3

Netlify comenta en el PR un enlace de vista previa: revisarla en el celular y en el computador
(inicio, tienda, carrito con el departamento, test, blog, novena).

## 2. Publicar el servidor de pedidos (Apps Script)

1. Entrar con la cuenta de la empresa a https://script.google.com y abrir el proyecto
   **«Esencia y Taza Pedidos»**.
2. Reemplazar todo el contenido del archivo de código por `backend/pedidos.gs` de esta rama.
3. Guardar. **Implementar → Gestionar implementaciones → ✏️ (editar) → Versión: Nueva versión →
   Implementar.** La URL `/exec` no cambia, así que la web no necesita ningún ajuste.
4. No tocar las Propiedades del script (ahí viven las llaves de Wompi).

## 3. Fusionar el pull request

En GitHub, **Merge pull request**. Netlify publica esenciaytaza.com en aproximadamente un minuto.

## 4. Comprobar en vivo

1. Ctrl+F5 en https://esenciaytaza.com.
2. Compra real de **$20.000** (bolsa de 125 g) con envío a otra ciudad: el carrito debe mostrar
   el envío de la zona y Wompi debe cobrar **el mismo total**.
3. Anular la compra en el panel de Wompi.
4. Desde el equipo: `node herramientas/web/auditar.js https://esenciaytaza.com/`.

## Si algo sale mal

- **Wompi cobra una cifra distinta a la del carrito:** el paso 2 no quedó publicado. Repetirlo.
- **La página se ve mal:** en Netlify → Deploys, «Publish deploy» sobre el despliegue anterior
  (vuelve al instante). Luego revisar con calma.

## Después de publicar

- Pedidos con envío gratis a Santa Rosa de Osos llegan marcados «VERIFICAR que la dirección sea
  del pueblo»: confirmar la dirección antes de despachar.
- Cuando Google verifique el Perfil de Empresa, poner el enlace de reseñas en
  `portal-mercado/assets/js/config.js` → `google.resenaUrl`
  y correr `node herramientas/web/sincronizar.js`.
