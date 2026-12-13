# Historial de LogiSearch

El panel Guardados conserva búsquedas con sus fuentes, rutas, RFQ e imágenes en IndexedDB de ese navegador. No sincroniza ni guarda en el servidor. Puede descargar y eliminar cada elemento. Si no queda espacio (80 MiB aproximados), se avisa sin borrar resultados anteriores. El navegador puede liberar los datos del sitio; descargar los resultados importantes.

Reproducir la versión: ejecutar `python adapter/prepare.py` y `python adapter/prepare-persistence.py`; colocar `index-logisearch-v2-persist.js`, `browser-client-persist.mjs` renombrado como `logisearch-gateway-client.js`, `grounding.mjs`, `saved.mjs`, `history-store.mjs`, `image-prompt.mjs` y los tres módulos PDF en el mismo directorio de distribución. El archivo público de configuración contiene solo URL del Worker y sitekey pública.

Para ejecutar `node --test cloudflare/history.test.mjs`, instalar `fake-indexeddb` como dependencia de prueba (`npm install --no-save fake-indexeddb`). No incluir esa dependencia en producción.
