# LogiSearch · Turquoise Operations

## Fuente de verdad de producción

La edición pública vive en [manuelalvarez.dev/apps/logisearch/](https://manuelalvarez.dev/apps/logisearch/) y el repositorio `manu-alvarez/manu-alvarez.github.io`, ruta `apps/logisearch/`. Release `d271cbe019dedce4b20de085af4198699cbb9ed1` del 25/12/2026. La versión React/Vite de `src/` es histórica y no debe sobreescribir automáticamente este artefacto con integraciones de proveedores anteriores. El Worker público se mantiene independiente.

La actualización visual conserva el runtime original exacto de producción (blob Git `9d5d2ba1396e54fa428aa797a4defad649444029`, archivo `release-v3/index-logisearch-v2-persist.js`). La transformación es reproducible, con hash de entrada y anclas únicas obligatorias; permite conservar todos los componentes/handlers existentes sin recompilar la versión fuente histórica. No modifica módulos de backend, historial guardado, cuotas, seguridad o conexión de voz.

## Reproducir

Desde una copia autorizada del portfolio en el commit indicado, tomar el runtime original intacto. Ejecutar Node 22:

```sh
node premium-patch.mjs /ruta/portfolio/apps/logisearch/release-v3/index-logisearch-v2-persist.js /ruta/portfolio/apps/logisearch/release-v3/index-logisearch-premium.js
```

Copiar las plantillas `index.html`, `texto.html` y los assets `release-v3/ls-premium.css`, `release-v3/ls-route-art.svg` a sus rutas equivalentes del portfolio. Mantener el resto de assets, runtime-config y gateway-client existentes. La entrada incluye versionado en URL; no se detectó registro de service worker en artefacto original, por lo que no se ha introducido caché/PWA nueva ni dependencias. El artefacto original permanece para rollback.

## Diseño y límites

Fondo obsidiana #030809, tinta #f2fbfc, turquesa eléctrico #00f7e5, líneas de ruta abstractas decorativas (no representan mapas ni rutas reales), efectos sutiles y `prefers-reduced-motion`. Navegación móvil de cuatro accesos y voz en cabecera, filtros locales de herramientas sin llamadas, estados de disponibilidad consultados del health, once herramientas agrupadas, formulario de cálculo existente claramente orientativo. Seguimiento a través de plataformas externas; no equivale a rastreo en vivo. Texto e imagen activos con topes globales (8/2 al día); búsqueda general y catálogo integrado en pausa; enlace al portal oficial UE. No se añadieron funcionalidades de pago ni datos inventados.

## Validación limitada y real

- Referencia visual: composición turquesa/negro con hero ruta, nav, buscador, tres grupos y calculadora. Se conservaron marca y pictogramas reales, se sustituyó el mapa ficticio por ruta abstracta decorativa y se corrigieron los falsos estados de pausa del concepto: las calculadoras locales están activas; trackers son externos y no visten resultados en vivo. Los textos y las acciones son HTML/React reales.
- Browser Chrome revisión local escritorio 1920 y móvil 390×844, ajuste de nav móvil para cuatro accesos visibles y voz no superpuesta; Asistente de texto inspeccionado. Un cálculo local real, 1 contenedor 40ft, 5000 km, total orientativo 2755 USD con advertencia. Sin llamada de inferencia ni cambio de cuota. Sintaxis Node comprobada.
- Comprobación en producción de entrada pública: hero nuevo, grupos y disponibilidad real «IA: texto e imágenes · cuota gratuita / Web general: en pausa». No equivale a auditoría WCAG completa ni test de dispositivo físico.

SHA-256 release: JS `ec6629cd0e06817eca185c0550b422adee3905b5dff5672ce619e7315e934cf6`, CSS `4345cf97076b8ada0ffdbb0af6a6107115fb7b5caa6a54f0a593a466a16e6c1b`, SVG `83c2576b570856c2bae7c27279fdac0917bcd71fbb01a8c9de4b6263808426ce`. Rollback de interfaz: revertir exclusivamente los cinco archivos del commit de portfolio, no forzar refs ni tocar Worker o registros de cuota.
