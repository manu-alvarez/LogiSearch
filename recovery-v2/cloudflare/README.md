# Backend alternativo para LogiSearch v2 (Workers Free)
Separado de Supabase. Reutiliza el contrato del frontend v2. Usar solo el plan Free, sin activar facturación, créditos ni suscripciones.
- Bindings: `AI` (Workers AI) y `QUOTAS` (D1 independiente con `quota.sql`).
- Secretos: `LOGISEARCH_PILOT_TOKEN` (aleatorio, mínimo 32 caracteres; **no** va en el frontend) y `LOGISEARCH_TAVILY_KEY` (clave dedicada con límite). No pide clave externa para texto ni imágenes.
- El piloto negocia solo el origen `https://manuelalvarez.dev`. Sin bindings o token queda cerrado; sin Tavily devuelve un mensaje explícito. D1 limita al día 60 consultas de texto, 33 búsquedas y 4 imágenes; también manda el límite más estricto de Workers AI Free.
- Antes de abrirlo en el portfolio: sustituir el token compartido del piloto por una sesión verificada de visitantes (p. ej., Turnstile validado en servidor más sesión corta y cuotas). No publicar el token ni usar CORS como autenticación.
- Compilar en la raíz de la carpeta de recuperación con esbuild: `esbuild cloudflare/worker.mjs --bundle --format=esm --outfile=cloudflare/deploy-worker.mjs`.
- Verificación local: `node --test cloudflare/worker.test.mjs edge/handler.test.mjs`. Node 22.13+ para SQLite de pruebas; esto no acredita llamadas reales a Cloudflare ni Tavily.
