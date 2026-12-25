# LogiSearch AI

**Hub logístico inteligente con IA y herramientas de cálculo.** La edición pública ofrece asistencia de texto e imágenes generativas con cuota gratuita; los servicios que exigen datos de mercado o búsqueda web no están operativos sin una fuente confirmada.

## 🚀 Funciones del proyecto fuente (no todas activas en la edición pública)

- **Búsqueda inteligente** — Describe tu envío en lenguaje natural y obtén análisis completo
- **Nacional e internacional** — Soporte para envíos locales, europeos y globales
- **Costos en tiempo real** — Estimaciones basadas en datos de mercado actuales
- **Comparación de carriers** — Ranking de transportistas con ratings y precios
- **Regulaciones y compliance** — Documentación requerida, normativa aplicable, riesgos
- **Calculadora de costos** — Herramienta interactiva con recargos reales (BAF, THC, seguros)
- **RFQ profesional** — Generación de solicitudes de cotización normativas (Incoterms® 2020)
- **Exportación PDF** — Descarga documentos en formato A4 profesional
- **Historial de búsquedas** — Consulta y reutiliza búsquedas anteriores

## 🛠 Stack Tecnológico

| Capa | Tecnología |
|------|-----------|
| **Frontend** | React 19 + TypeScript |
| **Build** | Vite 7 |
| **UI Framework** | Material UI v7 (Material Design 3) |
| **Animations** | Framer Motion 12 |
| **IA** | Google Gemini 2.0 Flash |
| **Búsqueda web** | Tavily API |
| **Base de datos** | Supabase (PostgreSQL) |
| **PDF** | jsPDF |

## 📦 Instalación

```bash
# Clonar el repositorio
git clone https://github.com/manu-alvarez/LogiSearch.git
cd LogiSearch

# Instalar dependencias
npm ci

# Configurar variables de entorno
cp .env.example .env
# Editar .env con tus API keys
```

## ⚙️ Variables de Entorno

Crea un archivo `.env` en la raíz del proyecto:

```env
VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
VITE_SUPABASE_ANON_KEY=tu-anon-key
```

> ⚠️ **Nunca** incluyas la service key de Supabase en el frontend. Las claves Gemini y Tavily configuradas aquí quedan expuestas al navegador; no publicar builds que las contengan.

## 🚀 Desarrollo

```bash
# Servidor de desarrollo
npm run dev

# Verificar tipos
npx tsc -b

# Build de producción
npm run build
```

## 📁 Estructura del Proyecto

```
src/
├── App.tsx                    # Componente principal
├── main.tsx                   # Entry point con ThemeProvider
├── theme.ts                   # Tema Material Design 3
├── index.css                  # Estilos globales mínimos
├── components/
│   ├── ResultsView.tsx        # Vista de resultados completa
│   ├── RfqDialog.tsx          # Dialog RFQ con export PDF
│   ├── SearchHistory.tsx      # Drawer de historial
│   └── CostCalculator.tsx     # Calculadora interactiva de costos
├── services/
│   ├── gemini.ts              # Servicio IA (Gemini 2.0 Flash)
│   └── tavily.ts              # Servicio de búsqueda web
├── lib/
│   └── supabase.ts            # Cliente Supabase + tipos
└── utils/
    └── pdfExport.ts           # Generación de PDF profesional
```

## 🔒 Seguridad

- Las variables `VITE_*` se incorporan al JavaScript público. Las claves privadas de Gemini y Tavily no deben utilizarse en un despliegue público; requieren un backend autenticado con límites de uso. La integración actual solo debe usarse en un entorno local de confianza con credenciales propias y restringidas.
- Sin service keys en el frontend
- Supabase: verificar las políticas Row Level Security (RLS) en el proyecto desplegado.
- No incluir secretos en código, archivos de entorno versionados ni artefactos publicados.

## 📋 Normativa Soportada

- **Incoterms® 2020** (ICC)
- **Convenio CMR** (transporte terrestre)
- **Reglas de La Haya-Visby** (transporte marítimo)
- **Convenio de Montreal** (transporte aéreo)
- **ADR** (mercancías peligrosas por carretera)
- **IMDG** (mercancías peligrosas por mar)
- **Regulaciones aduaneras EU**
- **Normativa nacional de transporte**

## 📄 Licencia

Repositorio público — Todos los derechos reservados © 2026

## Server-side AI and search gateway
See [gateway setup](docs/GATEWAY.md) and `server.env.example`. Provider credentials belong only in the server environment. The candidate frontend requires a verified Supabase session and a same-origin gateway; validate public access and abuse controls before production rollout.

## Worker público en Cloudflare · 25/12/2026

El frontend de portfolio en https://manuelalvarez.dev/apps/logisearch/ se publica desde el repositorio del portfolio. Su gateway Cloudflare es independiente del gateway Node local de este repositorio. La fuente del Worker desplegado se conserva ahora en [`deployments/cloudflare`](deployments/cloudflare/README.md), con pruebas unitarias offline de límites y validación. Texto mediante Workers AI Llama 3.3 (8 consultas/día globales) e imágenes FLUX.1 Schnell (2 imágenes/día globales), con plan Free, sesión Turnstile y sin alternativa de pago. Generación de imagen comprobada en el Estudio Creativo (1024 × 1024). Tavily y la integración del catálogo UE permanecen desactivadas: cuenta/consumo Tavily sin verificar, acceso del Worker al catálogo UE no confirmado. El Asistente de texto enlaza al portal oficial data.europa.eu, sin fingir búsqueda universal. No se incluyen credenciales ni identificadores de infraestructura privada.

## Interfaz pública · Turquoise Operations (25/12/2026)

El rediseño del centro de operaciones está desplegado en [LogiSearch AI](https://manuelalvarez.dev/apps/logisearch/). Reorganiza once herramientas por IA/documentación, cálculo/operación y seguimiento/fuentes; búsqueda local de herramientas, navegación móvil completa, voz integrada en la cabecera cuando el navegador la soporta, calculadora claramente orientativa y Asistente de texto con identidad visual común. El estado de IA se comprueba desde el health público existente sin consumir cuota. FLUX 2/día y texto 8/día globales; Tavily y catálogo UE integrado siguen desactivados. Los enlaces a fuentes externas no son seguimiento en vivo dentro de la aplicación.

La producción del portfolio conserva su runtime React verificado: [capa visual reproducible](deployments/portfolio/README.md), sin reactivar proveedores antiguos del proyecto fuente ni cambiar Worker, Turnstile, contadores o credenciales. Commit del portfolio: `d271cbe019dedce4b20de085af4198699cbb9ed1`.
