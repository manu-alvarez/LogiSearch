# Restauración LogiSearch v2 · rama de validación

El repositorio original documenta el gateway y conserva las fuentes anteriores. La interfaz v2 exacta se recupera del despliegue público MSBross: mantiene las funciones y módulos originales. El adaptador usa la compilación original fijada por SHA-256, sustituye únicamente generación de texto, búsqueda web y generación de imágenes y elimina las llamadas directas del navegador a proveedores. La carpeta no se publica como una versión terminada.

## Preparación
1. Ejecuta `bash adapter/fetch-upstream.sh`. Verifica hashes; no publiques si la compilación de referencia cambió.
2. En un directorio de build instala `@supabase/supabase-js@2.98.0` y `esbuild@0.25.0`, copia `adapter/client.mjs` allí y compílalo ESM con `esbuild client.mjs --bundle --format=esm --minify --outfile=./logisearch-gateway-client.js`. Copia el resultado a `assets/`.
3. Crea el `runtime-config.js` **público** con `globalThis.LOGISEARCH_BACKEND={url:"https://PROJECT.supabase.co",key:"PUBLISHABLE_KEY",endpoint:"https://PROJECT.supabase.co/functions/v1/logisearch-v2"};`. Sólo la URL y la clave publicable. Nunca incluyas claves de proveedores o la clave service_role.
4. Aplica `edge/quota.sql` únicamente en el proyecto LogiSearch. Despliega `edge/index.ts`, `handler.mjs`, `providers.mjs` y `auth.mjs` como `logisearch-v2` con verificación JWT, conservando además la autenticación interna.
5. En secretos del servidor: `LOGISEARCH_APP_ORIGIN`, `LOGISEARCH_ALLOWED_USER_ID` (cuenta existente de prueba), `LOGISEARCH_OPENROUTER_KEY` (clave con presupuesto cero, se usa exclusivamente `openrouter/free`), `LOGISEARCH_TAVILY_KEY` y `LOGISEARCH_POLLINATIONS_KEY` (ambas con presupuesto/cuotas fijadas en proveedor). No habilitar usuarios anónimos ni copiar claves existentes de otros proyectos sin autorización.
6. Valida el retorno de la autenticación en la URL de prueba. Los visitantes sin autenticar pueden usar las herramientas locales; el piloto de IA se limita a la cuenta autorizada. Antes de abrirlo a terceros hay que acordar la política de acceso y verificar las cuotas contra abuso de forma efectiva.

## Validación antes de publicar
- `node --test edge/handler.test.mjs` comprueba autenticación, orígenes, cuotas, contratos, privacidad de errores y respuestas de imagen. Los proveedores de estas pruebas son simulados.
- Con una cuenta autorizada, probar una ruta sintética, sus fuentes web, RFQ/PDF, cálculo local, historial, voz según compatibilidad del navegador, enlace de rastreo oficial y una imagen generada. Verificar resultado real y fallos visibles; no presentar estimaciones como precios actuales ni enlaces de seguimiento como posiciones en directo.
- No reemplazar la ruta pública del portfolio hasta que las llamadas reales y el flujo de autenticación pasen. El original en msbross.me no se altera.
