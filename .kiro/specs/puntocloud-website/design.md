# Design Document

## Overview

Este documento describe el diseño técnico del sitio web comercial de PuntoCloud (`puntocloud.com.co`): una landing page orientada a ventas con páginas comerciales por línea de negocio, catálogo de hardware POS, blog de contenidos y un formulario de contacto con procesamiento de leads del lado del servidor. El sitio se publica en español de Colombia (`es-CO`) y prioriza el SEO local, el rendimiento (Core Web Vitals) y la accesibilidad (WCAG 2.2 AA).

### Decisiones de arquitectura y su justificación

| Decisión | Elección | Justificación |
| --- | --- | --- |
| Framework | **Astro** (generación estática por defecto, "islas" de interactividad) | Astro renderiza HTML en tiempo de compilación y envía JavaScript mínimo, lo que favorece el presupuesto de 120 KB de JS y el LCP objetivo (Req. 18). Las *content collections* con esquemas Zod cubren el catálogo, el blog y las FAQ sin una base de datos (Req. 8). |
| Estilos | **Tailwind CSS** sobre tokens de diseño en variables CSS | Tailwind acelera el desarrollo responsivo; los colores se exponen como variables CSS para soportar modo claro/oscuro con `light-dark()` (Req. 21, 22). |
| Animaciones | **GSAP + ScrollTrigger**, cargadas tras el render inicial | Requisito del cliente (Req. 19). GSAP se importa de forma diferida para no retrasar el LCP. |
| Transiciones entre páginas | **View Transitions nativas de documento cruzado** (`@view-transition`), sin el ClientRouter de Astro | El enrutador cliente reinyecta scripts y provoca animaciones duplicadas o fugas de ScrollTrigger; las transiciones nativas son recargas completas que mantienen GSAP estable y degradan a navegación estándar donde no hay soporte (Req. 20). |
| Plataforma de despliegue | **Cloudflare Workers con Static Assets**, adaptador `@astrojs/cloudflare` | Cloudflare recomienda Workers con Static Assets para proyectos nuevos y concentra allí las nuevas funciones; el adaptador de Astro soporta solo Workers (ya no Pages) para rutas bajo demanda. La integración Git (Workers Builds) compila y publica en cada push y genera URLs de vista previa por rama/PR (Req. 25). |
| Procesamiento de formularios | Ruta Astro **bajo demanda** (`prerender = false`) ejecutada en el Worker | El resto del sitio es estático; solo el endpoint `/api/leads` corre en el servidor, con Turnstile, limitación de tasa y notificación por correo (Req. 10, 11). |

### Alcance de la generación estática vs. servidor

- **Estático (prerenderizado en compilación):** todas las Páginas_Comerciales, Fichas_Producto, Catálogo_Hardware, Seccion_Blog, Articulos, Paginas_Legales, `sitemap.xml`, `robots.txt`, `rss.xml` y la Pagina_Error_404.
- **Bajo demanda (Worker):** únicamente `POST /api/leads` (Servicio_Leads). Es la única ruta con `export const prerender = false`.

### Valores pendientes de confirmación del cliente

Estos datos no bloquean el diseño; se centralizan en un único módulo de configuración de marca (`src/config/site.ts`) y en secretos de Cloudflare, y se tratan como marcadores hasta que el cliente los confirme:

- Nombres, alcance y precios de los planes del software POS.
- Número de WhatsApp comercial, correo comercial y ciudad de operación.
- Proveedor de correo para la notificación de leads (Cloudflare Email Service con dirección verificada, o un proveedor externo tipo Resend/MailChannels mediante API).

## Architecture

### Diagrama de alto nivel

```mermaid
graph TD
  subgraph Repo[Repositorio Git]
    Content[Archivos_Contenido: MD/MDX/JSON + esquemas Zod]
    Pages[Páginas .astro + componentes]
    Config[src/config/site.ts]
  end

  subgraph Build[Compilación Astro en Workers Builds]
    Validate[Validador_Contenido]
    MetaCheck[Generador_Metadatos: validación de unicidad]
    StaticGen[Generador de páginas estáticas]
    SitemapGen[Generador_Sitemap + robots + RSS]
  end

  subgraph CF[Cloudflare Workers]
    Assets[(Static Assets: HTML/CSS/JS/imágenes)]
    Worker[Worker: ruta /api/leads]
  end

  subgraph Ext[Servicios externos]
    Turnstile[Verificador_Antispam: Turnstile]
    Mail[Notificador_Leads: servicio de correo]
    Analytics[Rastreador_Conversiones: analítica sin cookies]
  end

  Visitor[Visitante / navegador]

  Content --> Validate --> StaticGen
  Pages --> MetaCheck --> StaticGen
  Config --> StaticGen
  StaticGen --> Assets
  StaticGen --> SitemapGen --> Assets
  Visitor -->|GET páginas| Assets
  Visitor -->|POST formulario| Worker
  Worker --> Turnstile
  Worker --> Mail
  Visitor -. eventos .-> Analytics
```

### Flujo de una petición

1. **Navegación a una página:** el navegador pide una URL; Cloudflare sirve el HTML estático desde Static Assets. El Worker no se invoca para assets (`run_worker_first = false`).
2. **Envío del formulario:** el navegador hace `POST /api/leads`; Cloudflare invoca el Worker, que valida, verifica el token antispam, aplica límite de tasa, notifica por correo y responde.
3. **Cabeceras y redirecciones:** las cabeceras de seguridad y las reglas de redirección (`www` → raíz, `http` → `https`) se declaran en `public/_headers` y `public/_redirects`, servidas por Static Assets.

### Estructura del repositorio

```
/
├─ astro.config.mjs          # integración Cloudflare, sitemap, security.csp
├─ wrangler.jsonc            # nombre del Worker, assets, ratelimits, bindings, secretos
├─ tailwind.config.ts
├─ src/
│  ├─ config/site.ts         # datos de marca, WhatsApp, correo, planes (marcadores)
│  ├─ content.config.ts      # colecciones + esquemas Zod (Validador_Contenido)
│  ├─ content/
│  │  ├─ hardware/           # Productos_Hardware (MD/MDX)
│  │  ├─ combos/             # Combos_POS (MD/MDX)
│  │  ├─ blog/               # Articulos (MDX)
│  │  └─ faqs/               # preguntas frecuentes (JSON/MD)
│  ├─ layouts/               # BaseLayout, PageLayout
│  ├─ components/            # Header, Footer, WhatsAppButton, ContactForm, Cards...
│  ├─ lib/
│  │  ├─ price.ts            # Formateador_Precio
│  │  ├─ phone.ts            # validación de celular colombiano
│  │  ├─ seo.ts              # Generador_Metadatos
│  │  ├─ structured-data.ts  # Generador_Datos_Estructurados (JSON-LD)
│  │  ├─ catalog-filter.ts   # estado de filtros ↔ URL
│  │  └─ sanitize.ts         # limpieza de valores de lead
│  ├─ pages/
│  │  ├─ index.astro
│  │  ├─ software-pos.astro
│  │  ├─ desarrollo-web.astro
│  │  ├─ soluciones-ia.astro
│  │  ├─ hardware-pos/index.astro        # Catálogo_Hardware
│  │  ├─ hardware-pos/[slug].astro       # Ficha_Producto
│  │  ├─ blog/...                        # listados, categorías, artículos
│  │  ├─ contacto.astro
│  │  ├─ legal/...                       # Paginas_Legales
│  │  ├─ 404.astro
│  │  └─ api/leads.ts                    # Servicio_Leads (prerender = false)
│  └─ styles/
└─ public/
   ├─ _headers                           # cabeceras de seguridad
   ├─ _redirects                         # www→raíz, http→https
   └─ ...
```

## Components and Interfaces

### Componentes de presentación (Astro)

- **BaseLayout**: define `<html lang="es-CO">`, cabeceras `<meta>`, el script inline de prevención de FOUC de tema, el enlace "Saltar al contenido", y los puntos de referencia `header`/`main`/`footer`. Incluye el `@view-transition` opt-in global.
- **Header (Encabezado)**: una sola `<nav aria-label="Principal">` que usa el patrón popover responsivo: menú desplegable (`popover="auto"`) cuando los enlaces no caben, navegación en línea cuando caben. Marca la página actual con `aria-current="page"`. Se fija al desplazarse más de 80 px mediante `position: sticky` y una clase activada por IntersectionObserver/scroll. El cierre con Escape y la restauración de foco los provee el popover nativo (Req. 1).
- **Footer (Pie_Pagina)**: WhatsApp, correo, ciudad, redes y enlaces legales (Req. 1.9).
- **Breadcrumbs (Migas_de_pan)**: se renderizan cuando la profundidad de URL es ≥ 2 niveles; alimentan también el JSON-LD `BreadcrumbList` desde la misma fuente de datos (Req. 1.8, 15.5).
- **WhatsAppButton (Boton_WhatsApp)**: botón flotante inferior derecho en todas las páginas salvo la 404; abre `https://wa.me/<número>?text=<Mensaje_Prellenado codificado>`. Nombre accesible "Escribir a PuntoCloud por WhatsApp". En pantallas < 768 px se reubica para no cubrir el Formulario_Contacto (Req. 12).
- **ContactForm (Formulario_Contacto)**: formulario HTML nativo con `method="post" action="/api/leads"` (funciona sin JS, Req. 10.11); una isla de cliente añade validación progresiva (`:user-invalid`, sincronización de `aria-invalid`, región viva, estado de envío con `fetch`). Lee parámetros de consulta para preseleccionar interés/producto (Req. 10.10).
- **Cards** (servicios, productos, artículos): diseño adaptable por *container queries* (Req. 22.4).
- **ThemeToggle (Sistema_Temas)**: control de dos estados en el Encabezado que actualiza `<meta name="color-scheme">` y persiste en `localStorage`; el script inline evita el destello de modo contrario (Req. 21).
- **ConsentBanner (Banner_Consentimiento)**: aviso de cookies con "Aceptar" y "Rechazar" de igual prominencia; persiste la decisión 12 meses (Req. 13).

### Módulos de lógica (`src/lib`)

```ts
// price.ts — Formateador_Precio
export function formatCOP(value: number): string;            // 1250000 -> "$ 1.250.000"
export function parseCOP(text: string): number;              // "$ 1.250.000" -> 1250000 (lanza FormatoPrecioError si no cumple)
export class FormatoPrecioError extends Error {}

// phone.ts — validación de celular colombiano
export function normalizePhone(input: string): string | null; // 10 dígitos que empiezan por 3, con o sin +57 -> E.164, o null

// catalog-filter.ts — estado de filtros del catálogo ↔ URL
export interface FilterState { categorias: string[]; tipo: 'producto' | 'combo' | 'todos'; }
export function filterStateToSearchParams(state: FilterState): URLSearchParams;
export function searchParamsToFilterState(params: URLSearchParams): FilterState;
export function applyFilters<T extends CatalogItem>(items: T[], state: FilterState): T[];

// seo.ts — Generador_Metadatos
export interface PageMeta { title: string; description: string; canonical: string; ogImage: string; type: string; noindex?: boolean; }
export function buildMeta(input: PageMetaInput): PageMeta; // valida longitudes; lanza en compilación si faltan campos

// structured-data.ts — Generador_Datos_Estructurados
export function toJsonLd(entity: StructuredEntity): string; // JSON-LD serializado y escapado para <script>
export function fromJsonLd(json: string): StructuredEntity; // interpretación inversa (para pruebas de ida y vuelta)

// sanitize.ts — limpieza de valores de lead
export function sanitizeLeadField(value: string): string;   // elimina etiquetas HTML y caracteres de control
```

### Servicio del lado del servidor

- **Servicio_Leads** (`src/pages/api/leads.ts`, `prerender = false`): maneja `POST`. Secuencia: (1) parsea el cuerpo; (2) limita la tasa por IP; (3) valida el token de Turnstile contra siteverify; (4) revalida todos los campos con las reglas compartidas del formulario; (5) sanea los valores; (6) invoca al Notificador_Leads; (7) responde con el código correspondiente.
  - **Límite de tasa:** el requisito es "más de 5 envíos por IP en 10 minutos". El *binding* nativo de Rate Limiting de Workers solo admite periodos de 10 o 60 segundos, por lo que la ventana de 10 minutos se implementa con un contador en **Cloudflare KV** (clave `rl:lead:<ip>`, TTL 600 s) que cuenta envíos y rechaza con HTTP 429 a partir del sexto. Se añade además el binding nativo (limit 60, period 60) como protección de ráfaga de primer nivel.
  - **Verificador_Antispam:** `POST https://challenges.cloudflare.com/turnstile/v0/siteverify` con `secret` (secreto de Cloudflare), `response` (token) y `remoteip`. Falla cerrado: sin token válido, HTTP 403.
  - **Notificador_Leads:** envía el correo con todos los campos del Lead, la página de origen y la fecha/hora en zona horaria de Colombia (UTC-5). Credenciales desde secretos de Cloudflare. Si falla, registra el error sin datos personales y responde HTTP 502.

#### Contrato HTTP de `/api/leads`

| Situación | Código | Cuerpo |
| --- | --- | --- |
| Lead válido y notificado | 200 | `{ ok: true, etaMensaje }` |
| Campos inválidos | 400 | `{ ok: false, errores: [{ campo, motivo }] }` |
| Token antispam inválido o ausente | 403 | `{ ok: false }` |
| Más de 5 envíos/IP en 10 min | 429 | `{ ok: false }` |
| Fallo del Notificador_Leads | 502 | `{ ok: false }` |

### Integración de animaciones y transiciones

- **Motor_Animaciones (GSAP):** se importa dinámicamente tras el render inicial. Cada página registra sus timelines y ScrollTriggers dentro de un contexto (`gsap.context()`) y los limpia en `pagereveal`/`pagehide` para no dejar fugas tras una View Transition (Req. 19.6). Anima solo `transform` y `opacity`. El contenido se marca visible por defecto y las animaciones se activan dentro de `@media (prefers-reduced-motion: no-preference)`; con movimiento reducido se usan transiciones de opacidad ≤ 200 ms (Req. 19.4, 19.5).
- **Transicion_Pagina:** opt-in nativo `@view-transition { navigation: auto }` dentro de `prefers-reduced-motion: no-preference`; duración ≤ 400 ms; morph de la imagen del producto de tarjeta a ficha con `view-transition-name`; degradación a navegación estándar sin soporte; al finalizar, se mueve el foco al inicio de `main` y se anuncia el título (Req. 20).

## Data Models

### Content collections (esquemas Zod — Validador_Contenido)

```ts
// Producto_Hardware
const hardware = z.object({
  id: z.string().min(1),                       // identificador único
  nombre: z.string().min(1),
  categoria: z.enum(['impresora','lector','cajon','terminal','accesorio', /* ... */]),
  precio: z.number().int().positive(),         // entero > 0 en COP
  ivaIncluido: z.boolean().default(false),
  imagenes: z.array(z.object({ src: z.string(), alt: z.string().min(1) })).min(1),
  especificaciones: z.array(z.object({ clave: z.string(), valor: z.string() })),
  disponibilidad: z.enum(['disponible','agotado','bajo-pedido']),
  estado: z.enum(['publicado','borrador']),
  sku: z.string().optional(),
  marca: z.string().optional(),
});

// Combo_POS
const combo = z.object({
  id: z.string().min(1),
  nombre: z.string().min(1),
  categoria: z.string().min(1),
  precio: z.number().int().positive(),
  ivaIncluido: z.boolean().default(false),
  imagenes: z.array(z.object({ src: z.string(), alt: z.string().min(1) })).min(1),
  productos: z.array(z.string().min(1)).min(2),   // referencias a hardware.id
  planSoftwareIncluido: z.string().optional(),     // referencia a un plan POS
  disponibilidad: z.enum(['disponible','agotado','bajo-pedido']),
  estado: z.enum(['publicado','borrador']),
});

// Articulo
const blog = z.object({
  titulo: z.string().min(1),
  extracto: z.string().min(1),
  imagen: z.object({ src: z.string(), alt: z.string().min(1) }),
  categoria: z.string().min(1),
  autor: z.string().min(1),
  fechaPublicacion: z.date(),
  fechaModificacion: z.date().optional(),
  estado: z.enum(['publicado','borrador']),
});

// Pregunta frecuente
const faq = z.object({ pregunta: z.string().min(1), respuesta: z.string().min(1), pagina: z.string() });
```

Validaciones adicionales en compilación (más allá del esquema de campo), que **detienen la compilación** con la ruta del archivo y el motivo (Req. 8.3–8.5):
- Referencias de `combo.productos` que no existen entre los `hardware.id` → error con el id inexistente.
- `id` o URL duplicados dentro del mismo tipo → error con ambos archivos.
- Los elementos con `estado: 'borrador'` se excluyen del listado, del sitemap y de la generación de páginas (Req. 8.6).

### Modelo del plan POS (configuración)

```ts
interface PlanPOS { id: string; nombre: string; precioMensual: number; funciones: string[]; destacado?: boolean; }
```
Definido en `src/config/site.ts` con valores marcadores hasta la confirmación del cliente.

### Modelo del Lead (servidor)

```ts
interface LeadInput {
  nombre: string; negocio?: string; email?: string; celular?: string; ciudad?: string;
  interes: 'software-pos' | 'hardware-pos' | 'desarrollo-web' | 'soluciones-ia' | 'otro';
  producto?: string; mensaje?: string; autorizacionDatos: boolean;
  paginaOrigen: string; turnstileToken: string;
}
```
Reglas de obligatoriedad: `nombre`, `interes`, `autorizacionDatos = true` y **al menos uno** de `email` o `celular` (Req. 10.2, 11.1).

### Modelo de metadatos y datos estructurados

- **PageMeta** (ver interfaz en Components): `title` 30–60 car., `description` 70–160 car., `canonical` absoluto en `https://puntocloud.com.co` sin query, imagen OG 1200×630, `og:locale = es_CO`, `twitter:card = summary_large_image` (Req. 14).
- **StructuredEntity**: unión discriminada por `@type` (`Organization`, `LocalBusiness`, `Product`, `Service`, `FAQPage`, `BreadcrumbList`, `Article`) que serializa a JSON-LD válido y escapa `<`/`>`/`&` para no cerrar el `<script>` contenedor (Req. 15.7).

## Correctness Properties

*Una propiedad es una característica o comportamiento que debe cumplirse en todas las ejecuciones válidas de un sistema: en esencia, un enunciado formal sobre lo que el sistema debe hacer. Las propiedades son el puente entre las especificaciones legibles por personas y las garantías de corrección verificables por máquina.*

Reflexión de propiedades: se consolidaron los criterios de formato de precio con su ida y vuelta (sin eliminar la verificación del patrón, que valida algo distinto), se unificaron los criterios 16.1/16.2/16.3 en una sola propiedad de sitemap, y se agruparon los criterios de eventos de conversión (13.1–13.3) en una propiedad con un enunciado universal por tipo de evento. Las métricas de Core Web Vitals (Req. 18), la accesibilidad auditable con herramientas (Req. 23), las animaciones (Req. 19, 20) y los flujos de UI dependientes de red (Req. 10.7–10.9, 21.3–21.5) se excluyen de las propiedades por no ser universalmente cuantificables; se cubren en la estrategia de pruebas con ejemplos e integración.

### Property 1: Formato de precio en pesos colombianos

*Para todo* entero no negativo, `formatCOP` produce un texto con el símbolo `$`, un espacio, los dígitos agrupados de a tres con punto como separador de miles y sin decimales.

**Validates: Requirements 9.1**

### Property 2: Ida y vuelta del precio

*Para todo* entero no negativo `x`, `parseCOP(formatCOP(x))` es igual a `x`.

**Validates: Requirements 9.2, 9.4**

### Property 3: Error ante texto de precio inválido

*Para toda* cadena que no cumple el formato de precio definido, `parseCOP` lanza `FormatoPrecioError` indicando el texto inválido.

**Validates: Requirements 9.3**

### Property 4: Validación del celular colombiano

*Para toda* secuencia de 10 dígitos que comienza por `3`, `normalizePhone` la acepta con o sin el prefijo `+57` y devuelve el mismo número normalizado; *para toda* entrada que no cumple ese patrón, devuelve `null`.

**Validates: Requirements 10.5, 11.1**

### Property 5: Reglas de obligatoriedad del lead

*Para todo* `LeadInput`, el validador compartido lo considera válido si y solo si están presentes `nombre`, `interes` y `autorizacionDatos = true` y es válido al menos uno entre `email` y `celular`.

**Validates: Requirements 10.2, 11.1**

### Property 6: Consistencia de validación cliente-servidor

*Para todo* `LeadInput`, la validación del Servicio_Leads acepta o rechaza exactamente igual que la validación del Formulario_Contacto, y cuando rechaza produce la lista de campos inválidos con su motivo.

**Validates: Requirements 11.1, 11.2**

### Property 7: La notificación preserva el lead, el origen y la hora de Colombia

*Para todo* Lead válido, el mensaje construido por el Notificador_Leads contiene todos los valores saneados del Lead, la página de origen y una fecha y hora expresada en la zona horaria de Colombia (UTC-5).

**Validates: Requirements 11.6**

### Property 8: El registro de fallo no contiene datos personales

*Para todo* Lead, cuando el Notificador_Leads falla, la entrada de registro no contiene nombre, correo, celular ni mensaje, y el Servicio_Leads responde con código HTTP 502.

**Validates: Requirements 11.8**

### Property 9: Corrección del filtrado del catálogo

*Para todo* conjunto de Productos_Hardware y Combos_POS y *para todo* estado de filtros, cada elemento devuelto por `applyFilters` cumple todos los filtros seleccionados y ningún elemento excluido los cumple.

**Validates: Requirements 6.3**

### Property 10: Ida y vuelta entre filtros y URL

*Para todo* `FilterState` válido, `searchParamsToFilterState(filterStateToSearchParams(state))` es igual al estado original normalizado.

**Validates: Requirements 6.4, 6.5**

### Property 11: El conteo refleja los elementos filtrados

*Para todo* catálogo y estado de filtros, el número de elementos mostrado es igual a la longitud del resultado de `applyFilters`.

**Validates: Requirements 6.7**

### Property 12: Validación del esquema de contenido

*Para todo* Archivo_Contenido conforme al esquema, el Validador_Contenido tiene éxito; *para todo* Archivo_Contenido al que le falta un campo obligatorio o tiene un valor inválido (incluido un precio no entero o no positivo, o una imagen sin texto alternativo), el Validador_Contenido falla e identifica el campo inválido.

**Validates: Requirements 8.2**

### Property 13: Integridad referencial y unicidad del contenido

*Para todo* conjunto de Archivos_Contenido, el Validador_Contenido detiene la compilación si y solo si existe un Combo_POS que referencia un identificador de Producto_Hardware inexistente o dos archivos del mismo tipo comparten identificador o URL.

**Validates: Requirements 8.3, 8.4, 8.5**

### Property 14: Longitud de título y meta descripción

*Para toda* definición de página válida, el Generador_Metadatos produce un `title` de entre 30 y 60 caracteres y una meta descripción de entre 70 y 160 caracteres.

**Validates: Requirements 14.1, 14.2**

### Property 15: Forma de la URL canónica

*Para toda* página, la URL canónica es absoluta, comienza por `https://puntocloud.com.co`, no contiene parámetros de consulta y aplica la misma política de barra final en todo el Sitio_Web.

**Validates: Requirements 14.3**

### Property 16: Unicidad y presencia de metadatos

*Para todo* conjunto de páginas, el Generador_Metadatos detiene la compilación si y solo si a alguna página le falta título, meta descripción o imagen Open Graph, o dos páginas producen el mismo `title` o la misma meta descripción.

**Validates: Requirements 14.8, 14.9**

### Property 17: Forma de las URL del sitio

*Para toda* ruta publicada, la URL está en minúsculas y separa las palabras con guiones.

**Validates: Requirements 14.10**

### Property 18: JSON-LD válido y escapado

*Para toda* entidad del Sitio_Web, el bloque JSON-LD producido es sintácticamente válido (parseable) y no contiene secuencias sin escapar que puedan cerrar el elemento `script` contenedor.

**Validates: Requirements 15.7**

### Property 19: Ida y vuelta de los datos estructurados

*Para toda* entidad del Sitio_Web, interpretar el JSON-LD producido por el Generador_Datos_Estructurados devuelve los mismos valores de los campos de la entidad original.

**Validates: Requirements 15.8**

### Property 20: El JSON-LD coincide con el contenido visible

*Para toda* página que muestra una sección de preguntas frecuentes o migas de pan, el conjunto de preguntas y respuestas (o de elementos de migas) del bloque JSON-LD es igual al conjunto visible en la página.

**Validates: Requirements 15.4, 15.5**

### Property 21: El sitemap contiene exactamente las canónicas indexables

*Para todo* conjunto de páginas, el `sitemap.xml` incluye la URL canónica de cada página indexable, cada URL del sitemap es igual a la canónica declarada por su página, y no incluye la Pagina_Error_404, las páginas de confirmación ni ninguna página no indexable.

**Validates: Requirements 16.1, 16.2, 16.3**

### Property 22: `noindex` fuera del dominio de producción

*Para todo* host de despliegue distinto de `puntocloud.com.co`, todas las páginas incluyen la meta etiqueta `robots` con valor `noindex`.

**Validates: Requirements 16.5**

### Property 23: Orden descendente de los artículos

*Para todo* conjunto de Articulos publicados, el listado de la Seccion_Blog está en orden no creciente de fecha de publicación.

**Validates: Requirements 17.1**

### Property 24: Paginación del blog en bloques de doce

*Para toda* lista de Articulos publicados, al paginar en bloques de 12 cada página contiene a lo sumo 12 artículos y la concatenación de las páginas, en orden, es igual a la lista completa ordenada.

**Validates: Requirements 17.5**

### Property 25: Ida y vuelta del mensaje de WhatsApp

*Para todo* Mensaje_Prellenado, el enlace generado por el Boton_WhatsApp comienza con `https://wa.me/` seguido del número comercial, y al decodificar el parámetro `text` del enlace se obtiene el Mensaje_Prellenado original.

**Validates: Requirements 12.2**

### Property 26: Mensaje de WhatsApp definido por contexto

*Para cada* línea de negocio y *para cada* Ficha_Producto, existe un Mensaje_Prellenado específico y no vacío.

**Validates: Requirements 12.3**

### Property 27: Preselección del formulario desde parámetros

*Para todo* interés válido y nombre de producto, abrir el Formulario_Contacto con esos valores en los parámetros deja esos valores cargados en los campos correspondientes.

**Validates: Requirements 10.10**

### Property 28: Los eventos de conversión llevan contexto y no llevan datos personales

*Para todo* evento de conversión, el payload registrado por el Rastreador_Conversiones contiene el identificador del CTA y la página de origen (o, para `whatsapp_click`, la página de origen); y *para todo* evento `lead_enviado`, el payload contiene el interés seleccionado y no contiene datos personales del Visitante.

**Validates: Requirements 13.1, 13.2, 13.3**

### Property 29: Sin cookies antes del consentimiento

*Para toda* secuencia de interacciones ocurrida antes de que el Visitante acepte las cookies no esenciales, el Rastreador_Conversiones no crea cookies ni identificadores persistentes.

**Validates: Requirements 13.5**

### Property 30: Contraste de la paleta de colores

*Para todo* par (color de texto, color de fondo) definido en los tokens de diseño de un modo (claro u oscuro), la relación de contraste es de al menos 4,5:1 para texto normal y de al menos 3:1 para texto grande y componentes de interfaz.

**Validates: Requirements 21.2**

### Property 31: Sin desplazamiento horizontal en el rango de anchos

*Para todo* ancho de viewport en el rango de 320 px a 2560 px, el ancho del contenido no excede el ancho del viewport (no hay desplazamiento horizontal).

**Validates: Requirements 22.1**

### Property 32: Enlaces externos seguros

*Para toda* página renderizada, todo enlace que se abre en una pestaña nueva (`target="_blank"`) hacia un origen externo incluye el atributo `rel="noopener noreferrer"`.

**Validates: Requirements 26.4**

### Property 33: Indicación de la página actual

*Para toda* ruta con una entrada correspondiente en la navegación, el Encabezado marca ese enlace, y solo ese, con `aria-current="page"`.

**Validates: Requirements 1.6**

### Property 34: Migas de pan según la profundidad de la URL

*Para toda* ruta, el Sitio_Web muestra migas de pan si y solo si la profundidad de la URL es de dos o más niveles.

**Validates: Requirements 1.8**

### Property 35: Saneamiento de valores del lead

*Para toda* cadena de entrada, `sanitizeLeadField` elimina las etiquetas HTML y los caracteres de control, y aplicarla dos veces produce el mismo resultado que aplicarla una vez (idempotencia).

**Validates: Requirements 11.10**

## Error Handling

### Errores de compilación (fallan rápido y detienen el despliegue)

El Pipeline_Despliegue ejecuta estas validaciones antes de publicar; cualquier fallo deja publicada la versión anterior (Req. 25.3, 25.6):

- **Validador_Contenido**: esquema inválido, referencia de combo inexistente o identificador/URL duplicado → detiene la compilación e informa ruta, campo y motivo (Req. 8.3–8.5).
- **Generador_Metadatos**: campo de metadatos faltante o título/descripción duplicados → detiene la compilación e informa las rutas afectadas (Req. 14.8, 14.9).
- **Verificación de tipos** (`astro check`/`tsc`): errores de tipo detienen la compilación.

### Errores en tiempo de ejecución del Servicio_Leads

| Error | Respuesta | Comportamiento |
| --- | --- | --- |
| Campos inválidos | 400 | Lista de campos con su motivo; no se envía correo. |
| Token antispam inválido/ausente | 403 | Se descarta el envío (falla cerrado). |
| Exceso de tasa (> 5 /IP /10 min) | 429 | Se rechazan los envíos adicionales. |
| Fallo del Notificador_Leads | 502 | Se registra el error sin datos personales. |
| Cuerpo malformado o método no permitido | 400 / 405 | Respuesta de error sin efectos secundarios. |

### Errores del lado del cliente

- **Fallo o timeout (15 s) del Servicio_Leads**: el Formulario_Contacto conserva los datos, muestra un mensaje de error y ofrece el Boton_WhatsApp como canal alternativo (Req. 10.9).
- **Sin JavaScript**: el formulario se envía con un `POST` HTML estándar; el catálogo muestra el listado completo sin filtrar (Req. 10.11, 6.8).
- **Sin soporte de View Transitions**: navegación estándar sin transición (Req. 20.3).
- **Fallo de `localStorage`** (tema/consentimiento): se aplica el valor en memoria sin romper la página.

### Errores de navegación

- **URL inexistente**: HTTP 404 con la Pagina_Error_404 en español, enlace a inicio y a las Páginas_Comerciales (Req. 24.2, 24.3).

## Testing Strategy

### Enfoque dual

- **Pruebas unitarias y de ejemplo**: casos concretos, de borde y de error (render de componentes, flujos de UI, interacciones con teclado).
- **Pruebas basadas en propiedades (PBT)**: verifican las propiedades universales de la sección anterior sobre amplios espacios de entrada.

Como el stack es TypeScript, las propiedades se implementan con **fast-check** junto a **Vitest**. No se implementa PBT desde cero. Cada prueba de propiedad:

- Ejecuta un mínimo de **100 iteraciones** (`fc.assert(..., { numRuns: 100 })`).
- Lleva un comentario con la etiqueta: **Feature: puntocloud-website, Property {número}: {texto de la propiedad}**.
- Implementa una única propiedad del diseño con una sola prueba de propiedad.

Las funciones puras objeto de PBT (`price.ts`, `phone.ts`, `catalog-filter.ts`, `seo.ts`, `structured-data.ts`, `sanitize.ts`, validadores de contenido, paginación y orden del blog, construcción de enlaces de WhatsApp y de payloads de analítica) se diseñan sin dependencias de I/O para ser verificables de forma aislada.

### PBT con límites del entorno

- **Servicio_Leads**: la lógica de validación, saneamiento y construcción de la notificación se prueba con propiedades usando *mocks* de Turnstile, KV y el servicio de correo (Properties 5–8). La verificación real del token (Req. 11.3, 11.4) y la latencia (Req. 11.7) se cubren con pruebas de integración de 1–3 ejemplos.
- **Contraste de la paleta (Property 30)**: se calcula la relación de contraste de cada par de tokens con una función determinista sobre todos los pares definidos.
- **Sin scroll horizontal (Property 31)**: se muestrean anchos representativos del rango con pruebas de navegador headless (Playwright).

### Pruebas por ejemplo e integración (no PBT)

- **Componentes y UI**: Header (Escape cierra el menú y restaura el foco, Req. 1.5), ContactForm (mensajes de error, foco al primer inválido, estados de envío con respuestas simuladas 200/400/502 y timeout), ThemeToggle (preferencia del SO, conmutación, persistencia, sin FOUC), ConsentBanner, animaciones (contenido visible por defecto y limpieza de ScrollTriggers tras navegación, respuesta a `prefers-reduced-motion`).
- **Rendimiento (Req. 18)**: auditoría de **Lighthouse** móvil en CI con presupuestos (LCP ≤ 2,5 s, CLS ≤ 0,1, INP ≤ 200 ms, JS inicial ≤ 120 KB, puntuaciones ≥ 90/95). No aplica PBT: las métricas las miden herramientas externas y no varían de forma útil con entradas aleatorias.
- **Accesibilidad (Req. 23)**: auditoría **axe** por página y pruebas de navegación por teclado, además del contraste cubierto por la Property 30.
- **Despliegue (Req. 25)**: verificación de las reglas de `_redirects` (www/http → https raíz, Req. 25.4) y de la respuesta 404 con rutas representativas; comprobación de que las validaciones de contenido, metadatos y tipos se ejecutan antes de publicar.
- **Seguridad (Req. 26)**: comprobación de la presencia de las cabeceras de seguridad en las respuestas (prueba de humo) y de la Content-Security-Policy restringida a los orígenes propios, de Turnstile y de la analítica.

### Resumen de trazabilidad

| Requisito | Cobertura principal |
| --- | --- |
| 1.5, 1.6, 1.8 | Ejemplo (menú) / Property 33, 34 |
| 6.3–6.7 | Properties 9, 10, 11 (+ ejemplo 6.6, 6.8) |
| 8.2–8.6 | Properties 12, 13 (+ ejemplo exclusión de borradores) |
| 9.1–9.4 | Properties 1, 2, 3 |
| 10.2, 10.5, 10.10 | Properties 5, 4, 27 (+ ejemplos 10.1, 10.4, 10.6–10.9, 10.11) |
| 11.1, 11.2, 11.6, 11.8, 11.10 | Properties 6, 7, 8, 35 (+ integración 11.3–11.5, 11.7) |
| 12.2, 12.3 | Properties 25, 26 |
| 13.1–13.3, 13.5 | Properties 28, 29 (+ ejemplo 13.6) |
| 14.1–14.3, 14.8–14.10 | Properties 14, 15, 16, 17 (+ ejemplo 14.6, 14.7) |
| 15.4, 15.5, 15.7, 15.8 | Properties 20, 18, 19 |
| 16.1–16.3, 16.5 | Properties 21, 22 (+ ejemplo robots/RSS) |
| 17.1, 17.5 | Properties 23, 24 (+ ejemplo 17.2–17.4, 17.6) |
| 18.x | Integración (Lighthouse) |
| 19.x, 20.x | Ejemplo / integración |
| 21.2 | Property 30 (+ ejemplo 21.3–21.5) |
| 22.1 | Property 31 (+ ejemplo 22.2–22.4) |
| 23.x | Integración (axe, teclado) + Property 30 |
| 24.2, 24.3 | Ejemplo |
| 25.x | Integración / ejemplo |
| 26.1, 26.4 | Property 32 (+ humo de cabeceras) |

### Modern Web Guidance

- **`cross-document-transitions`**: adopté el opt-in `@view-transition { navigation: auto }` sobre recargas completas en vez del ClientRouter de Astro, lo que evita la reinyección de scripts y las fugas de ScrollTrigger, con degradación a navegación estándar donde no hay soporte ("If a browser does not support view transitions ... it will perform a standard instant page navigation").
- **`dark-mode-toggle`**: el Sistema_Temas sincroniza `<meta name="color-scheme">` con `localStorage` y aplica el valor en un script inline para prevenir el FOUC, en lugar de depender de una clase `.dark` aplicada por JS ("To avoid a flash of the wrong scheme, apply the stored value in an inline script").
- **`color`**: definí los tokens de contraste sobre los mínimos de WCAG y planifiqué fallbacks de Forced Colors, dado que "box-shadow ... and gradient backgrounds" desaparecen en modo de colores forzados.
- **`motion`**: las animaciones GSAP se activan dentro de `@media (prefers-reduced-motion: no-preference)` y conservan el estado final visible, evitando dejar contenido en `opacity: 0` ("When you turn off an animation, make sure the element still ends in its final state").
- **`navbar`**: el Encabezado usa una sola `<nav>` con popover nativo y `aria-current="page"` como gancho de estilo, sin roles de menú, porque "it is navigation, not an application menu".
- **`validate-input-after-interaction`** y **`accessible-error-announcement`**: el Formulario_Contacto difiere los errores con `:user-invalid` y sincroniza `aria-invalid` más una región viva única, en vez de anunciar errores al cargar ("defer the error state until the user has 'committed' to a value").
- **`optimize-image-priority`**: la imagen LCP del hero lleva `fetchpriority="high"` sin `loading="lazy"`, y las imágenes fuera de pantalla usan `loading="lazy"`, porque es obligatorio no combinar ambos ("DO NOT combine fetchpriority='high' with loading='lazy'").
