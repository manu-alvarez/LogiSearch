# Worker público de LogiSearch

Fuente desplegada 24/12/2026, versión `2c31a1ac-ac6a-497d-923c-6ce7bbfdc895`. El endpoint público de estado es https://logisearch-v2.manuelalvarezdianez.workers.dev/health. Se mantiene la sesión mediante Turnstile, el origen de portfolio y cuota persistente D1. No es el gateway Node local descrito en `docs/GATEWAY.md`.

- Modelo de texto explícito `@cf/meta/llama-3.3-70b-instruct-fp8-fast` en Workers Free, 8 solicitudes diarias como máximo. Modelo anterior no disponible.
- Imágenes y búsqueda Tavily desactivadas hasta confirmar cuota gratuita y cualquier cargo adicional; se aplica techo de 24 diarias y 700 mensuales a la búsqueda cuando se autorice. No existe reintento de pago.
- Bytes de entrada limitados, método POST explícito, errores de cuota, sin bypass legado por defecto ni registro de query. No incluir secretos ni sustituir bindings D1 en producción.
- Prueba de API pública: health online con generate=true, search=false, image=false; solicitudes no autorizadas reciben 401 y origen ajeno 403. La nueva ruta pública /apps/logisearch/texto.html generó correctamente una respuesta real a la pregunta conceptual «Explica en una frase qué significa logística inversa» el 24/12 a las 15:04 CET. Se verificó la sesión automática de navegador y el resultado en el panel; no se realizó búsqueda ni imagen.

Pruebas offline: `node --test worker.test.mjs`. Los proveedores y cuota se simulan exclusivamente dentro de la prueba; no son resultados del servicio. Configuración de despliegue existente se conserva de forma privada; para otro entorno hay que vincular su propio D1/AI/Turnstile en el panel y verificar política de costes, sin usar datos de este propietario.
