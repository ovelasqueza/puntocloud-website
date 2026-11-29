# Implementation Plan: puntocloud-website

## Overview

El plan implementa el sitio de PuntoCloud en TypeScript sobre Astro (generación estática con islas), Tailwind CSS sobre tokens en variables CSS, GSAP + ScrollTrigger cargados de forma diferida, View Transitions nativas de documento cruzado y un Worker de Cloudflare con Static Assets que solo atiende `POST /api/leads` (Turnstile, límite de tasa en KV y notificación por correo).

El orden es incremental: primero la base del proyecto y los módulos de lógica pura de `src/lib` con sus pruebas de propiedades (fast-check + Vitest), después las colecciones de contenido con esquemas Zod, el layout y los componentes globales, el formulario y el Servicio_Leads, las páginas comerciales, el catálogo, el blog, las páginas legales y de error, sitemap y robots, animaciones y transiciones, y al final seguridad, pipeline de despliegue y auditorías (Playwright, axe, Lighthouse).

Las tareas que implementan UI, CSS o JavaScript de cliente deben consultar antes el skill `modern-web-guidance` (`.agents/skills/modern-web-guidance`) y aplicar sus guías pertinentes (por ejemplo `navbar`, `dark-mode-toggle`, `color`, `motion`, `cross-document-transitions`, `validate-input-after-interaction`, `accessible-error-announcement`, `optimize-image-priority`, container queries).

## Tasks

- [x] 1. Configurar la base del proyecto
  - [x] 1.1 Inicializar el proyecto Astro con TypeScript, Tailwind CSS y el adaptador de Cloudflare
    - Crear `package.json`, `tsconfig.json` (modo estricto), `astro.config.mjs` con `site: 'https://puntocloud.com.co'`, `output` estático por defecto, adaptador `@astrojs/cloudflare` y política de barra final explícita (`trailingSlash`)
    - Instalar en este paso todas las dependencias de ejecución: `astro`, `@astrojs/cloudflare`, `tailwindcss`, `gsap`, `zod`, `@astrojs/rss`, para que las tareas posteriores no modifiquen `package.json` salvo la 16.4
    - Crear `wrangler.jsonc` con el nombre del Worker, `assets` (`run_worker_first: false`), binding de KV para el límite de tasa, binding nativo de Rate Limiting (limit 60, period 60) y los nombres de los secretos (`TURNSTILE_SECRET_KEY`, credenciales del correo) sin valores
    - Crear la estructura de carpetas `src/config`, `src/lib`, `src/content`, `src/layouts`, `src/components`, `src/pages`, `src/styles`, `src/scripts`, `src/server`, `public`, `tests`
    - _Requirements: 25.1, 11.9, 26.3_

  - [x] 1.2 Configurar el entorno de pruebas
    - Instalar como dependencias de desarrollo `vitest`, `fast-check`, `@playwright/test`, `@axe-core/playwright`, `@lhci/cli` y un parser de HTML para pruebas
    - Crear `vitest.config.ts` (incluye `tests/unit` y `tests/properties`) y `playwright.config.ts` (servidor de vista previa de Astro, proyectos móvil y escritorio)
    - Añadir scripts `test` (`vitest --run`), `test:e2e` y `typecheck` (`astro check`)
    - _Requirements: 25.6_

  - [x] 1.3 Crear el módulo de configuración de marca `src/config/site.ts`
    - Exportar nombre, dominio, número de WhatsApp, correo comercial, ciudad, redes sociales, dirección y área de servicio, como marcadores claramente señalados hasta la confirmación del cliente
    - Exportar los planes POS (`PlanPOS[]`), las líneas de negocio con su ruta y los Mensajes_Prellenados de WhatsApp por línea de negocio
    - Exportar la lista de navegación principal (Inicio, Software POS, Desarrollo web, Soluciones de IA, Hardware POS, Blog, Contacto)
    - _Requirements: 1.2, 1.9, 3.2, 12.3_

- [x] 2. Implementar el formato de precios, la validación de celular y el saneamiento
  - [x] 2.1 Implementar el Formateador_Precio en `src/lib/price.ts`
    - `formatCOP(value)` → `$ 1.250.000` (símbolo, espacio, punto como separador de miles, sin decimales); rechaza valores no enteros o negativos
    - `parseCOP(text)` → entero; lanza `FormatoPrecioError` con el texto inválido si no cumple el formato exacto
    - _Requirements: 9.1, 9.2, 9.3_

  - [ ]* 2.2 Escribir prueba de propiedad del formato de precio en `tests/properties/p01-price-format.test.ts`
    - **Property 1: Formato de precio en pesos colombianos**
    - **Validates: Requirements 9.1**

  - [ ]* 2.3 Escribir prueba de propiedad de ida y vuelta del precio en `tests/properties/p02-price-roundtrip.test.ts`
    - **Property 2: Ida y vuelta del precio**
    - **Validates: Requirements 9.2, 9.4**

  - [ ]* 2.4 Escribir prueba de propiedad del error ante texto inválido en `tests/properties/p03-price-invalid.test.ts`
    - **Property 3: Error ante texto de precio inválido**
    - **Validates: Requirements 9.3**

  - [x] 2.5 Implementar la validación de celular colombiano en `src/lib/phone.ts`
    - `normalizePhone(input)` acepta 10 dígitos que empiezan por 3, con o sin `+57`, y devuelve el número en formato E.164; en cualquier otro caso devuelve `null`
    - _Requirements: 10.5_

  - [ ]* 2.6 Escribir prueba de propiedad del celular en `tests/properties/p04-phone.test.ts`
    - **Property 4: Validación del celular colombiano**
    - **Validates: Requirements 10.5, 11.1**

  - [x] 2.7 Implementar el saneamiento de valores del lead en `src/lib/sanitize.ts`
    - `sanitizeLeadField(value)` elimina etiquetas HTML y caracteres de control y es idempotente
    - _Requirements: 11.10_

  - [ ]* 2.8 Escribir prueba de propiedad del saneamiento en `tests/properties/p35-sanitize.test.ts`
    - **Property 35: Saneamiento de valores del lead**
    - **Validates: Requirements 11.10**

- [x] 3. Implementar la validación compartida del lead y la notificación
  - [x] 3.1 Implementar el validador compartido en `src/lib/lead-validation.ts`
    - Definir `LeadInput` y `validateLead(input)` → `{ ok: true, lead } | { ok: false, errores: [{ campo, motivo }] }` con mensajes en español que indiquen cómo corregir el valor
    - Reglas: `nombre`, `interes` (valores del enum), `autorizacionDatos = true` y al menos uno válido entre `email` y `celular` (usa `normalizePhone`)
    - Exportar `leadFromFormData(formData)` para que cliente y servidor conviertan los datos del formulario de la misma forma
    - _Requirements: 10.2, 10.4, 10.5, 11.1, 11.2_

  - [ ]* 3.2 Escribir prueba de propiedad de obligatoriedad en `tests/properties/p05-lead-required.test.ts`
    - **Property 5: Reglas de obligatoriedad del lead**
    - **Validates: Requirements 10.2, 11.1**

  - [ ]* 3.3 Escribir prueba de propiedad de consistencia cliente-servidor en `tests/properties/p06-lead-client-server.test.ts`
    - Comparar la ruta de validación del cliente (`leadFromFormData` + `validateLead`) con la del servidor sobre `FormData` generados
    - **Property 6: Consistencia de validación cliente-servidor**
    - **Validates: Requirements 11.1, 11.2**

  - [x] 3.4 Implementar la construcción de la notificación en `src/lib/lead-notification.ts`
    - `buildLeadEmail(lead, paginaOrigen, fecha)` → asunto y cuerpo (texto plano) con todos los campos saneados con `sanitizeLeadField`, la página de origen y la fecha y hora formateadas en `America/Bogota` (UTC-5)
    - _Requirements: 11.6, 11.10_

  - [ ]* 3.5 Escribir prueba de propiedad de la notificación en `tests/properties/p07-lead-notification.test.ts`
    - **Property 7: La notificación preserva el lead, el origen y la hora de Colombia**
    - **Validates: Requirements 11.6**

- [x] 4. Implementar la lógica de catálogo, WhatsApp, blog, analítica y enlaces
  - [x] 4.1 Implementar el filtrado del catálogo en `src/lib/catalog-filter.ts`
    - `FilterState`, `filterStateToSearchParams`, `searchParamsToFilterState` (normaliza y descarta valores desconocidos), `applyFilters` (cumple todos los filtros a la vez) y `catalogView(items, state)` → `{ visibles, conteo }`
    - _Requirements: 6.3, 6.4, 6.5, 6.7_

  - [ ]* 4.2 Escribir prueba de propiedad del filtrado en `tests/properties/p09-catalog-filter.test.ts`
    - **Property 9: Corrección del filtrado del catálogo**
    - **Validates: Requirements 6.3**

  - [ ]* 4.3 Escribir prueba de propiedad de filtros ↔ URL en `tests/properties/p10-filter-url-roundtrip.test.ts`
    - **Property 10: Ida y vuelta entre filtros y URL**
    - **Validates: Requirements 6.4, 6.5**

  - [ ]* 4.4 Escribir prueba de propiedad del conteo en `tests/properties/p11-catalog-count.test.ts`
    - **Property 11: El conteo refleja los elementos filtrados**
    - **Validates: Requirements 6.7**

  - [x] 4.5 Implementar los enlaces de WhatsApp en `src/lib/whatsapp.ts`
    - `buildWhatsAppLink(mensaje)` → `https://wa.me/<número>?text=<mensaje codificado>` con el número de `site.ts`
    - `getPrefilledMessage(contexto)` para cada línea de negocio y para una Ficha_Producto (incluye nombre del producto y URL de la ficha)
    - _Requirements: 7.4, 12.2, 12.3_

  - [ ]* 4.6 Escribir prueba de propiedad del enlace de WhatsApp en `tests/properties/p25-whatsapp-roundtrip.test.ts`
    - **Property 25: Ida y vuelta del mensaje de WhatsApp**
    - **Validates: Requirements 12.2**

  - [ ]* 4.7 Escribir prueba de propiedad de mensajes por contexto en `tests/properties/p26-whatsapp-context.test.ts`
    - **Property 26: Mensaje de WhatsApp definido por contexto**
    - **Validates: Requirements 12.3**

  - [x] 4.8 Implementar el orden y la paginación del blog en `src/lib/blog.ts`
    - `sortArticles` (fecha de publicación descendente, desempate estable), `paginate(items, 12)`, `groupByCategory` y `readingTime(texto)`
    - _Requirements: 17.1, 17.2, 17.3, 17.5_

  - [ ]* 4.9 Escribir prueba de propiedad del orden en `tests/properties/p23-blog-order.test.ts`
    - **Property 23: Orden descendente de los artículos**
    - **Validates: Requirements 17.1**

  - [ ]* 4.10 Escribir prueba de propiedad de la paginación en `tests/properties/p24-blog-pagination.test.ts`
    - **Property 24: Paginación del blog en bloques de doce**
    - **Validates: Requirements 17.5**

  - [x] 4.11 Implementar el Rastreador_Conversiones en `src/lib/analytics.ts`
    - `buildEventPayload(tipo, datos)` para `cta_click` (identificador del CTA y página de origen), `whatsapp_click` (página de origen) y `lead_enviado` (interés, sin datos personales)
    - `createTracker({ consentido, transporte, almacenamiento })` que, mientras no haya consentimiento, solo usa analítica sin cookies ni identificadores persistentes
    - _Requirements: 13.1, 13.2, 13.3, 13.5_

  - [ ]* 4.12 Escribir prueba de propiedad de los eventos en `tests/properties/p28-conversion-events.test.ts`
    - **Property 28: Los eventos de conversión llevan contexto y no llevan datos personales**
    - **Validates: Requirements 13.1, 13.2, 13.3**

  - [ ]* 4.13 Escribir prueba de propiedad sin cookies antes del consentimiento en `tests/properties/p29-no-cookies.test.ts`
    - Usar dobles de `document.cookie` y `localStorage` que registren escrituras
    - **Property 29: Sin cookies antes del consentimiento**
    - **Validates: Requirements 13.5**

  - [x] 4.14 Implementar la selección de elementos relacionados en `src/lib/related.ts`
    - `relatedByCategory(item, items, max)` excluye el propio elemento y devuelve hasta `max` de la misma categoría (4 para productos, 3 para artículos)
    - _Requirements: 7.6, 17.4_

  - [ ]* 4.15 Escribir pruebas unitarias de `related.ts` en `tests/unit/related.test.ts`
    - Casos: sin relacionados, más candidatos que el máximo, exclusión del propio elemento
    - _Requirements: 7.6, 17.4_

  - [x] 4.16 Implementar el helper de enlaces externos en `src/lib/links.ts`
    - `externalLinkAttrs(href, abrirEnPestañaNueva)` devuelve `target="_blank"` con `rel="noopener noreferrer"` para orígenes externos
    - _Requirements: 26.4_

- [x] 5. Implementar metadatos SEO, datos estructurados, migas de pan y sitemap
  - [x] 5.1 Implementar el Generador_Metadatos en `src/lib/seo.ts`
    - `buildMeta(input)` valida título (30–60), descripción (70–160) e imagen OG (1200 × 630) y lanza un error con la ruta y el campo faltante o inválido
    - `canonicalUrl(path)` absoluta en `https://puntocloud.com.co`, sin parámetros, con la política de barra final de `astro.config.mjs`
    - `validateMetaSet(paginas)` detiene la compilación ante títulos o descripciones duplicados e informa ambas rutas
    - `isValidRoutePath(path)` (minúsculas, palabras con guiones) y `shouldNoindex({ host, noindex })` (`noindex` fuera de `puntocloud.com.co` o en páginas marcadas)
    - _Requirements: 14.1, 14.2, 14.3, 14.4, 14.5, 14.8, 14.9, 14.10, 16.5, 16.6_

  - [ ]* 5.2 Escribir prueba de propiedad de longitudes en `tests/properties/p14-meta-length.test.ts`
    - **Property 14: Longitud de título y meta descripción**
    - **Validates: Requirements 14.1, 14.2**

  - [ ]* 5.3 Escribir prueba de propiedad de la URL canónica en `tests/properties/p15-canonical.test.ts`
    - **Property 15: Forma de la URL canónica**
    - **Validates: Requirements 14.3**

  - [ ]* 5.4 Escribir prueba de propiedad de unicidad y presencia en `tests/properties/p16-meta-uniqueness.test.ts`
    - **Property 16: Unicidad y presencia de metadatos**
    - **Validates: Requirements 14.8, 14.9**

  - [ ]* 5.5 Escribir prueba de propiedad de la forma de las URL en `tests/properties/p17-route-shape.test.ts`
    - **Property 17: Forma de las URL del sitio**
    - **Validates: Requirements 14.10**

  - [ ]* 5.6 Escribir prueba de propiedad de `noindex` fuera de producción en `tests/properties/p22-noindex-preview.test.ts`
    - **Property 22: `noindex` fuera del dominio de producción**
    - **Validates: Requirements 16.5**

  - [x] 5.7 Implementar el Generador_Datos_Estructurados en `src/lib/structured-data.ts`
    - Unión discriminada `StructuredEntity` y constructores para `Organization`, `LocalBusiness`, `Product` (con `Offer` en `COP`), `Service`, `FAQPage`, `BreadcrumbList` y `Article`
    - `toJsonLd(entity)` escapa `<`, `>` y `&` para no cerrar el `<script>`; `fromJsonLd(json)` hace la interpretación inversa
    - _Requirements: 15.1, 15.2, 15.3, 15.4, 15.5, 15.6, 15.7, 15.8_

  - [ ]* 5.8 Escribir prueba de propiedad de JSON-LD válido y escapado en `tests/properties/p18-jsonld-escape.test.ts`
    - **Property 18: JSON-LD válido y escapado**
    - **Validates: Requirements 15.7**

  - [ ]* 5.9 Escribir prueba de propiedad de ida y vuelta del JSON-LD en `tests/properties/p19-jsonld-roundtrip.test.ts`
    - **Property 19: Ida y vuelta de los datos estructurados**
    - **Validates: Requirements 15.8**

  - [x] 5.10 Implementar la navegación actual y las migas de pan en `src/lib/navigation.ts`
    - `currentNavItem(path, items)` devuelve como máximo una entrada activa
    - `buildBreadcrumbs(path, titulos)` devuelve elementos solo si la profundidad de la URL es de dos o más niveles; la misma salida alimenta el componente visible y el `BreadcrumbList`
    - _Requirements: 1.6, 1.8, 15.5_

  - [ ]* 5.11 Escribir prueba de propiedad de la página actual en `tests/properties/p33-aria-current.test.ts`
    - **Property 33: Indicación de la página actual**
    - **Validates: Requirements 1.6**

  - [ ]* 5.12 Escribir prueba de propiedad de las migas de pan en `tests/properties/p34-breadcrumb-depth.test.ts`
    - **Property 34: Migas de pan según la profundidad de la URL**
    - **Validates: Requirements 1.8**

  - [x] 5.13 Implementar la selección del sitemap en `src/lib/sitemap.ts`
    - `selectSitemapEntries(paginas)` incluye la canónica de cada página indexable con su `lastmod` y excluye 404, confirmaciones y páginas `noindex`; `renderSitemapXml(entradas)`
    - _Requirements: 16.1, 16.2, 16.3_

  - [ ]* 5.14 Escribir prueba de propiedad del sitemap en `tests/properties/p21-sitemap.test.ts`
    - **Property 21: El sitemap contiene exactamente las canónicas indexables**
    - **Validates: Requirements 16.1, 16.2, 16.3**

- [x] 6. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 7. Implementar las colecciones de contenido y el Validador_Contenido
  - [x] 7.1 Definir los esquemas Zod en `src/content/schemas.ts` y registrarlos en `src/content.config.ts`
    - Esquemas `hardware`, `combo`, `blog` y `faq` según el diseño (precio entero positivo, al menos una imagen con `alt`, `estado`), exportados para poder probarlos fuera de Astro
    - _Requirements: 8.2_

  - [x] 7.2 Implementar la integridad del contenido en `src/lib/content-integrity.ts`
    - `validateComboReferences` (informa el identificador inexistente), `validateUniqueness` (informa ambos archivos por id o URL duplicados), `formatSchemaError` (ruta, campo y motivo) y `onlyPublished` (excluye borradores)
    - `assertContentIntegrity()` que se invoca desde las rutas estáticas al cargar las colecciones y lanza un error que detiene la compilación
    - _Requirements: 8.3, 8.4, 8.5, 8.6_

  - [ ]* 7.3 Escribir prueba de propiedad del esquema en `tests/properties/p12-content-schema.test.ts`
    - **Property 12: Validación del esquema de contenido**
    - **Validates: Requirements 8.2**

  - [ ]* 7.4 Escribir prueba de propiedad de integridad y unicidad en `tests/properties/p13-content-integrity.test.ts`
    - **Property 13: Integridad referencial y unicidad del contenido**
    - **Validates: Requirements 8.3, 8.4, 8.5**

  - [x] 7.5 Crear contenido inicial de ejemplo en `src/content/`
    - Al menos seis Productos_Hardware de varias categorías, dos Combos_POS (uno con plan de software incluido), un borrador, al menos tres Articulos en dos categorías y FAQ para inicio (al menos cinco) y software POS, marcados como contenido provisional
    - _Requirements: 2.5, 3.5, 7.2, 7.3, 8.1, 8.6_

  - [ ]* 7.6 Escribir pruebas unitarias de exclusión de borradores en `tests/unit/drafts.test.ts`
    - _Requirements: 8.6_

- [x] 8. Implementar tokens de diseño, layout y componentes globales
  - [x] 8.1 Definir la paleta y los tokens de diseño
    - Consultar `modern-web-guidance` (`color`, `dark-mode-toggle`, responsive design)
    - Paleta en `src/styles/palette.ts` (primario, secundario, acento, neutros, éxito, error, advertencia en modo claro y oscuro) y su salida como variables CSS con `light-dark()` en `src/styles/global.css`; mapeo en la configuración de Tailwind
    - Incluir anillo de foco visible (contraste ≥ 3:1), áreas táctiles mínimas de 44 × 44 px y ajustes para Forced Colors
    - _Requirements: 21.1, 21.2, 22.2, 23.4_

  - [ ]* 8.2 Escribir prueba de propiedad del contraste en `tests/properties/p30-contrast.test.ts`
    - **Property 30: Contraste de la paleta de colores**
    - **Validates: Requirements 21.2**

  - [x] 8.3 Crear el componente de imagen responsiva y la carga de fuentes
    - Consultar `modern-web-guidance` (`optimize-image-priority`, CWV)
    - `src/components/ResponsiveImage.astro` sobre `<Picture>` de Astro: AVIF/WebP, `width`/`height` explícitos, `srcset` por ancho, `loading="lazy"` por defecto y `fetchpriority="high"` sin `lazy` para la imagen LCP
    - `src/styles/fonts.css` con `font-display: swap` y precarga de la fuente principal
    - _Requirements: 18.6, 18.7, 18.8, 23.5_

  - [x] 8.4 Implementar el ThemeToggle en `src/components/ThemeToggle.astro`
    - Consultar `modern-web-guidance` (`dark-mode-toggle`, `switch`)
    - Alterna claro/oscuro, actualiza `<meta name="color-scheme">`, persiste en `localStorage` con respaldo en memoria si falla
    - _Requirements: 21.3, 21.4_

  - [x] 8.5 Implementar el Encabezado en `src/components/Header.astro`
    - Consultar `modern-web-guidance` (`navbar`, popover)
    - Una sola `<nav aria-label="Principal">` con los enlaces de `site.ts`, `aria-current="page"` vía `currentNavItem`, CTA principal a `/contacto`, menú `popover="auto"` bajo 1024 px (Escape cierra y devuelve el foco), fijación tras 80 px de desplazamiento e integración del ThemeToggle
    - _Requirements: 1.2, 1.3, 1.4, 1.5, 1.6, 1.7_

  - [x] 8.6 Implementar el Pie_Pagina en `src/components/Footer.astro`
    - WhatsApp, correo, ciudad, redes sociales (con `externalLinkAttrs`) y enlaces a las Paginas_Legales
    - _Requirements: 1.9, 24.1, 26.4_

  - [x] 8.7 Implementar las migas de pan en `src/components/Breadcrumbs.astro`
    - Renderiza la salida de `buildBreadcrumbs` y emite el `BreadcrumbList` con `toJsonLd` desde los mismos datos
    - _Requirements: 1.8, 15.5_

  - [x] 8.8 Implementar el componente CTA y el Boton_WhatsApp
    - `src/components/Cta.astro` con `data-cta-id` que registra `cta_click` mediante el Rastreador_Conversiones
    - `src/components/WhatsAppButton.astro`: flotante inferior derecho, nombre accesible "Escribir a PuntoCloud por WhatsApp", enlace con `buildWhatsAppLink`, registro de `whatsapp_click`, prop para ocultarlo en la 404 y reubicación bajo 768 px cuando el Formulario_Contacto está visible (IntersectionObserver)
    - _Requirements: 12.1, 12.2, 12.4, 12.5, 13.1, 13.2_

  - [x] 8.9 Implementar el Banner_Consentimiento en `src/components/ConsentBanner.astro`
    - Consultar `modern-web-guidance` (diálogos/popovers, accesibilidad)
    - Botones "Aceptar" y "Rechazar" de igual prominencia; guarda la decisión con vencimiento de 12 meses, oculta el banner y activa el modo con cookies del tracker solo tras aceptar
    - _Requirements: 13.4, 13.5, 13.6_

  - [x] 8.10 Implementar `src/layouts/BaseLayout.astro` y `src/layouts/PageLayout.astro`
    - Consultar `modern-web-guidance` (accesibilidad, `dark-mode-toggle`)
    - `<html lang="es-CO">`, metadatos de `buildMeta` (title, description, canonical, Open Graph con `og:locale=es_CO`, `twitter:card=summary_large_image`), `robots noindex` según `shouldNoindex` y la variable de entorno de despliegue, slot para JSON-LD
    - Script inline de tema antes del primer renderizado, enlace "Saltar al contenido" como primer enfocable, puntos de referencia `header`/`nav`/`main`/`footer`, Header, Footer, Breadcrumbs, WhatsAppButton y ConsentBanner
    - _Requirements: 1.1, 14.4, 14.5, 14.6, 16.5, 16.6, 21.3, 21.5, 23.2, 23.6_

  - [ ]* 8.11 Escribir pruebas de renderizado de componentes en `tests/unit/layout.test.ts` con la Container API de Astro
    - Verificar `lang`, enlace de salto como primer enfocable, puntos de referencia, `aria-current`, nombre accesible del Boton_WhatsApp, botones del banner y etiquetas Open Graph
    - _Requirements: 1.1, 1.6, 12.4, 13.4, 14.4, 14.6, 23.2, 23.6_

- [x] 9. Implementar el Formulario_Contacto y el Servicio_Leads
  - [x] 9.1 Implementar la preselección del formulario en `src/lib/form-prefill.ts`
    - `readPrefill(searchParams)` → `{ interes?, producto? }` solo con valores válidos
    - _Requirements: 10.10_

  - [ ]* 9.2 Escribir prueba de propiedad de la preselección en `tests/properties/p27-form-prefill.test.ts`
    - **Property 27: Preselección del formulario desde parámetros**
    - **Validates: Requirements 10.10**

  - [x] 9.3 Implementar `src/components/ContactForm.astro` y su isla `src/scripts/contact-form.ts`
    - Consultar `modern-web-guidance` (`forms`, `validate-input-after-interaction`, `accessible-error-announcement`, `required-field-feedback`)
    - HTML nativo con `method="post" action="/api/leads"`, etiquetas visibles, `autocomplete` (`name`, `organization`, `email`, `tel`, `address-level2`), casilla de autorización desmarcada con enlace a la política, widget de Turnstile y campo oculto de página de origen
    - Isla: errores tras `blur` con `:user-invalid` y `aria-invalid`, foco al primer inválido y región viva al enviar, botón deshabilitado con indicador de progreso, `fetch` con tiempo límite de 15 s, confirmación con tiempo estimado y enlace a WhatsApp, error que conserva los datos y ofrece WhatsApp, evento `lead_enviado`, preselección con `readPrefill`
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.6, 10.7, 10.8, 10.9, 10.10, 10.11, 13.3, 13.7_

  - [x] 9.4 Implementar el límite de tasa en `src/server/rate-limit.ts`
    - Contador en KV (`rl:lead:<ip>`, TTL 600 s) que rechaza a partir del sexto envío en 10 minutos, más el binding nativo como protección de ráfaga
    - _Requirements: 11.5_

  - [x] 9.5 Implementar la verificación de Turnstile en `src/server/turnstile.ts`
    - `POST` a siteverify con `secret` desde el entorno, `response` y `remoteip`; falla cerrado ante token ausente, inválido o error de red
    - _Requirements: 11.3, 11.4, 11.9_

  - [x] 9.6 Implementar el Notificador_Leads en `src/server/mailer.ts`
    - Interfaz `MailTransport` con un adaptador para el proveedor elegido (marcador configurable); credenciales desde el entorno; envía el mensaje de `buildLeadEmail`
    - _Requirements: 11.6, 11.9_

  - [x] 9.7 Implementar el endpoint `src/pages/api/leads.ts` (`prerender = false`)
    - Orden: parsear el cuerpo (JSON o `form-urlencoded`), límite de tasa, Turnstile, `validateLead`, saneamiento, notificación y respuesta según el contrato (200/400/403/429/502; 405 para otros métodos)
    - Para envíos HTML sin JavaScript, responder con redirección a `/contacto/gracias` o a `/contacto` con los errores
    - Registrar fallos del Notificador_Leads sin datos personales
    - _Requirements: 10.11, 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7, 11.8, 11.10_

  - [ ]* 9.8 Escribir prueba de propiedad del registro sin datos personales en `tests/properties/p08-lead-failure-log.test.ts`
    - Simular el fallo del transporte de correo y capturar el registro
    - **Property 8: El registro de fallo no contiene datos personales**
    - **Validates: Requirements 11.8**

  - [ ]* 9.9 Escribir pruebas de integración del endpoint en `tests/unit/leads-endpoint.test.ts`
    - Con dobles de KV, Turnstile y correo: 200 en menos de 5 s, 400 con lista de campos, 403 sin token, 429 en el sexto envío, 405 y redirección para envío HTML
    - _Requirements: 11.2, 11.3, 11.4, 11.5, 11.7, 10.11_

  - [x] 9.10 Crear `src/pages/contacto.astro` y `src/pages/contacto/gracias.astro`
    - Página de contacto con datos de contacto y Formulario_Contacto; página de confirmación marcada como `noindex`
    - _Requirements: 10.1, 10.8, 16.2_

  - [ ]* 9.11 Escribir pruebas Playwright del formulario en `tests/e2e/contact-form.spec.ts`
    - Errores al abandonar campos, foco al primer inválido, estados con respuestas simuladas 200/400/502 y timeout, preselección por parámetros y envío sin JavaScript
    - _Requirements: 10.4, 10.6, 10.7, 10.8, 10.9, 10.10, 10.11_

- [x] 10. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 11. Implementar las páginas comerciales
  - [x] 11.1 Crear los componentes de sección en `src/components/sections/`
    - Consultar `modern-web-guidance` (container queries, `css-layout`, `accessibility`)
    - `Hero`, `ServiceCard`, `ProductCard` (imagen con `view-transition-name` por producto), `ArticleCard`, `TrustSignals`, `Faq` (renderiza las preguntas y emite `FAQPage` desde los mismos datos), `PricingTable` y `PriceTag` (usa `formatCOP` y la leyenda "IVA incluido")
    - Tarjetas adaptables con container queries; contenido visible por defecto y atributos `data-animate` para el Motor_Animaciones
    - _Requirements: 2.2, 2.4, 2.5, 9.5, 15.4, 22.4_

  - [x] 11.2 Crear la Página_Inicio en `src/pages/index.astro`
    - Hero con titular, subtítulo, CTA a contacto y CTA de WhatsApp; tarjetas de las cuatro líneas de negocio enlazadas; señales de confianza; FAQ (al menos cinco); sección final de conversión; JSON-LD `Organization` y `LocalBusiness`
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 15.1_

  - [x] 11.3 Crear la Página_POS_Software en `src/pages/software-pos.astro`
    - Funciones por categoría, tabla de planes desde `site.ts`, tipos de negocio, CTA "Solicitar demostración" (`/contacto?interes=software-pos`), FAQ propias, enlace a combos con licencia y JSON-LD `Service`
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 15.3_

  - [x] 11.4 Crear la Página_Desarrollo_Web en `src/pages/desarrollo-web.astro`
    - Tipos de proyecto, proceso en etapas numeradas, portafolio de al menos tres proyectos, paquetes con precio desde, CTA "Cotizar mi sitio web" (`interes=desarrollo-web`) y JSON-LD `Service`
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 15.3_

  - [x] 11.5 Crear la Página_Soluciones_IA en `src/pages/soluciones-ia.astro`
    - Soluciones ofrecidas, al menos tres casos de uso (problema, solución, beneficio), integraciones, CTA "Agendar asesoría" (`interes=soluciones-ia`) y JSON-LD `Service`
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 15.3_

  - [ ]* 11.6 Escribir prueba de propiedad de JSON-LD frente a contenido visible en `tests/properties/p20-jsonld-visible.test.ts`
    - Renderizar `Faq` y `Breadcrumbs` con datos generados mediante la Container API y comparar el JSON-LD con el HTML visible
    - **Property 20: El JSON-LD coincide con el contenido visible**
    - **Validates: Requirements 15.4, 15.5**

  - [ ]* 11.7 Escribir pruebas Playwright de la UI global en `tests/e2e/global-ui.spec.ts`
    - Menú móvil (Escape cierra y devuelve el foco), encabezado fijo tras 80 px, tema según el SO, conmutación y persistencia sin destello, banner de consentimiento y su persistencia, tarjetas de servicio que navegan a su página
    - _Requirements: 1.4, 1.5, 1.7, 2.3, 13.4, 13.6, 21.3, 21.4, 21.5_

- [x] 12. Implementar el Catálogo_Hardware y la Ficha_Producto
  - [x] 12.1 Crear el Catálogo_Hardware en `src/pages/hardware-pos/index.astro` y su isla `src/scripts/catalog.ts`
    - Consultar `modern-web-guidance` (forms, accesibilidad)
    - HTML estático con todos los elementos publicados (funciona sin JavaScript), filtros por categoría y tipo, conteo visible, mensaje "sin resultados" con botón para limpiar
    - Isla: aplica `catalogView` sin recargar, sincroniza con `history.replaceState` y aplica filtros desde la URL al cargar
    - Llamar a `assertContentIntegrity()` al cargar las colecciones
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 6.8, 8.3, 8.4, 8.5_

  - [x] 12.2 Crear la Ficha_Producto en `src/pages/hardware-pos/[slug].astro`
    - `getStaticPaths` solo con elementos publicados; galería, precio con `PriceTag`, descripción, tabla de especificaciones y disponibilidad
    - Para combos: productos incluidos enlazados y plan de software con enlace a `/software-pos`
    - CTA "Cotizar por WhatsApp" con el mensaje de la ficha y CTA "Solicitar cotización" (`interes=hardware-pos&producto=<nombre>`), hasta cuatro relacionados, migas de pan y JSON-LD `Product`
    - Imagen principal con el mismo `view-transition-name` que su tarjeta
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 8.1, 8.6, 12.3, 15.2, 20.2_

  - [ ]* 12.3 Escribir pruebas Playwright del catálogo en `tests/e2e/catalog.spec.ts`
    - Filtrado sin recarga, parámetros en la URL, carga con parámetros, estado sin resultados y limpieza, listado completo sin JavaScript
    - _Requirements: 6.3, 6.4, 6.5, 6.6, 6.7, 6.8_

- [x] 13. Implementar la Seccion_Blog
  - [x] 13.1 Crear los listados en `src/pages/blog/[...page].astro` y `src/pages/blog/categoria/[categoria]/[...page].astro`
    - Orden con `sortArticles`, páginas de 12 con URL propias, título, extracto, imagen, categoría y fecha
    - _Requirements: 17.1, 17.2, 17.5_

  - [x] 13.2 Crear la página de Articulo en `src/pages/blog/[slug].astro`
    - Título, autor, fecha, tiempo de lectura, contenido, CTA a la Página_Comercial de su categoría, hasta tres relacionados, migas de pan y JSON-LD `Article`
    - _Requirements: 17.3, 17.4, 15.6_

  - [x] 13.3 Crear el feed RSS en `src/pages/rss.xml.ts`
    - Con `@astrojs/rss`, solo Articulos publicados
    - _Requirements: 17.6_

  - [ ]* 13.4 Escribir pruebas unitarias del blog en `tests/unit/blog-pages.test.ts`
    - Páginas por categoría, CTA por categoría, tiempo de lectura y contenido del RSS
    - _Requirements: 17.2, 17.3, 17.6_

- [x] 14. Implementar páginas legales, 404, sitemap, robots y validaciones de compilación
  - [x] 14.1 Crear las Paginas_Legales en `src/pages/legal/politica-de-datos.astro` y `src/pages/legal/terminos.astro`
    - Texto provisional estructurado según la Ley 1581 de 2012, marcado para revisión del cliente
    - _Requirements: 24.1, 13.7_

  - [x] 14.2 Crear la Pagina_Error_404 en `src/pages/404.astro`
    - Mensaje en español, enlace a inicio y a las Páginas_Comerciales principales, sin Boton_WhatsApp, `noindex`
    - _Requirements: 24.2, 24.3, 12.1_

  - [x] 14.3 Crear `src/pages/sitemap.xml.ts` y `src/pages/robots.txt.ts`
    - Sitemap con `selectSitemapEntries` sobre páginas estáticas y contenido publicado; robots que permite el rastreo e indica `sitemap.xml` (y `Disallow: /` fuera de producción)
    - _Requirements: 16.1, 16.2, 16.3, 16.4, 16.5, 8.6_

  - [x] 14.4 Crear la integración de validación de compilación en `src/integrations/build-checks.ts` y registrarla en `astro.config.mjs`
    - En `astro:build:done`, analizar el HTML generado: recopilar metadatos y ejecutar `validateMetaSet`, verificar un solo `h1` y jerarquía sin saltos, comprobar que cada URL del sitemap coincide con la canónica de su página; ante errores, detener la compilación con la ruta y el motivo
    - _Requirements: 14.7, 14.8, 14.9, 16.3, 25.6_

  - [ ]* 14.5 Escribir pruebas unitarias de la integración en `tests/unit/build-checks.test.ts`
    - HTML de ejemplo con dos `h1`, salto de nivel, título duplicado y canónica distinta del sitemap
    - _Requirements: 14.7, 14.9, 16.3_

- [x] 15. Implementar animaciones y transiciones entre páginas
  - [x] 15.1 Implementar el Motor_Animaciones en `src/scripts/animations.ts` e incluirlo desde `BaseLayout`
    - Consultar `modern-web-guidance` (`motion`, scroll-driven animations)
    - Importación dinámica de GSAP y ScrollTrigger tras el renderizado inicial (después de `load`/inactividad); `gsap.matchMedia()` con `prefers-reduced-motion`
    - Secuencia del hero ≤ 1,5 s, revelado por sección con `data-animate`, solo `transform` y `opacity`, contenido visible por defecto, opacidad ≤ 200 ms con movimiento reducido, control de pausa para animaciones > 5 s o en bucle, limpieza con `gsap.context().revert()` en `pagehide`
    - _Requirements: 19.1, 19.2, 19.3, 19.4, 19.5, 19.6, 19.7, 19.8, 19.9_

  - [x] 15.2 Implementar la Transicion_Pagina en `src/styles/transitions.css` y `src/scripts/navigation-a11y.ts`, incluidos desde `BaseLayout`
    - Consultar `modern-web-guidance` (`cross-document-transitions`)
    - `@view-transition { navigation: auto }` dentro de `prefers-reduced-motion: no-preference`, duración ≤ 400 ms, fundido ≤ 200 ms con movimiento reducido, morph de la imagen del producto
    - En `pagereveal`, mover el foco al inicio de `main` y anunciar el título en una región viva
    - _Requirements: 20.1, 20.2, 20.3, 20.4, 20.5_

  - [ ]* 15.3 Escribir pruebas Playwright de animaciones y transiciones en `tests/e2e/motion.spec.ts`
    - Contenido visible con JavaScript deshabilitado, comportamiento con movimiento reducido, ausencia de ScrollTriggers de la página anterior, foco y anuncio tras navegar, navegación estándar sin soporte de View Transitions
    - _Requirements: 19.4, 19.5, 19.6, 20.3, 20.4, 20.5_

- [x] 16. Implementar seguridad, pipeline de despliegue y auditorías
  - [x] 16.1 Crear `public/_headers` y `public/_redirects`
    - `Strict-Transport-Security`, `Content-Security-Policy` limitada a orígenes propios, Turnstile y la analítica, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` y `Permissions-Policy`
    - Redirecciones 301 de `www` y `http` hacia `https://puntocloud.com.co`; si Static Assets no admite reglas por host, dejar la regla equivalente de Cloudflare descrita en el README de la tarea 16.4
    - _Requirements: 26.1, 26.2, 25.4_

  - [x] 16.2 Crear el plugin rehype `src/integrations/rehype-external-links.ts` y registrarlo en `astro.config.mjs`
    - Aplica `externalLinkAttrs` a los enlaces del contenido Markdown/MDX
    - _Requirements: 26.4_

  - [ ]* 16.3 Escribir prueba de propiedad de enlaces externos en `tests/properties/p32-external-links.test.ts`
    - Generar enlaces arbitrarios y verificar la salida de `externalLinkAttrs` y del plugin rehype
    - **Property 32: Enlaces externos seguros**
    - **Validates: Requirements 26.4**

  - [x] 16.4 Configurar el pipeline de despliegue y documentarlo en el repositorio
    - Script `build` que ejecuta `astro check`, las pruebas de Vitest y `astro build` (validación de contenido y de metadatos) antes de publicar; script `deploy` con `wrangler deploy`
    - En `wrangler.jsonc`: `preview_urls`, ids de KV y variable de entorno de despliegue para `noindex` en vistas previas
    - `README.md` con comandos de compilación, versión de Node (`.nvmrc` y `engines`), variables de entorno y secretos requeridos, configuración de Workers Builds sobre `main` y reglas de redirección de dominio
    - _Requirements: 25.1, 25.2, 25.3, 25.5, 25.6, 26.3, 11.9, 16.5_

  - [ ]* 16.5 Escribir pruebas de humo de cabeceras, redirecciones y 404 en `tests/e2e/smoke.spec.ts`
    - Presencia y valores de las cabeceras de seguridad, CSP restringida, reglas de `_redirects` y respuesta 404 con la Pagina_Error_404
    - _Requirements: 26.1, 26.2, 25.4, 24.2_

  - [ ]* 16.6 Escribir prueba de propiedad sin desplazamiento horizontal en `tests/e2e/p31-no-horizontal-scroll.spec.ts`
    - Muestrear con fast-check anchos entre 320 y 2560 px sobre todas las Páginas_Comerciales
    - **Property 31: Sin desplazamiento horizontal en el rango de anchos**
    - **Validates: Requirements 22.1**

  - [ ]* 16.7 Escribir auditorías de accesibilidad y rendimiento
    - `tests/e2e/a11y.spec.ts`: axe por página (WCAG 2.2 AA), recorrido con teclado, zoom de texto al 200 % y áreas táctiles de 44 × 44 px
    - `lighthouserc.json` con presupuestos móviles: LCP ≤ 2,5 s, CLS ≤ 0,1, TBT como aproximación de INP ≤ 200 ms, JS inicial ≤ 120 KB, Rendimiento ≥ 90 y Accesibilidad, Buenas prácticas y SEO ≥ 95
    - _Requirements: 18.1, 18.2, 18.3, 18.4, 18.5, 22.2, 22.3, 23.1, 23.3, 23.4, 23.5_

- [x] 17. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Las tareas marcadas con `*` son opcionales y pueden omitirse para un MVP más rápido.
- Cada tarea referencia criterios de aceptación concretos para la trazabilidad.
- Cada prueba de propiedad usa fast-check con al menos 100 iteraciones (`numRuns: 100`) y lleva el comentario `Feature: puntocloud-website, Property {número}: {texto}`.
- Cada prueba de propiedad vive en su propio archivo para poder ejecutarse en paralelo sin conflictos.
- Los datos de marca, planes POS, número de WhatsApp, correo comercial, ciudad y proveedor de correo son marcadores en `src/config/site.ts` y en secretos de Cloudflare hasta que el cliente los confirme.
- Las tareas de UI, CSS o JavaScript de cliente deben consultar el skill `modern-web-guidance` antes de implementarse.
- La medición de INP de campo no es reproducible en laboratorio; Lighthouse usa TBT como aproximación y la verificación real requiere datos de campo.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "1.3"] },
    { "id": 2, "tasks": ["2.1", "2.5", "2.7", "4.1", "4.5", "4.8", "4.11", "4.14", "4.16", "5.1", "5.7", "5.10"] },
    { "id": 3, "tasks": ["2.2", "2.3", "2.4", "2.6", "2.8", "3.1", "3.4", "4.2", "4.3", "4.4", "4.6", "4.7", "4.9", "4.10", "4.12", "4.13", "4.15", "5.2", "5.3", "5.4", "5.5", "5.6", "5.8", "5.9", "5.11", "5.12", "5.13"] },
    { "id": 4, "tasks": ["3.2", "3.3", "3.5", "5.14"] },
    { "id": 5, "tasks": ["6"] },
    { "id": 6, "tasks": ["7.1", "8.1", "8.3", "9.1", "9.4", "9.5", "9.6"] },
    { "id": 7, "tasks": ["7.2", "7.5", "8.2", "8.4", "8.6", "8.7", "8.8", "8.9", "9.2", "9.3", "9.7"] },
    { "id": 8, "tasks": ["7.3", "7.4", "7.6", "8.5", "9.8", "9.9"] },
    { "id": 9, "tasks": ["8.10"] },
    { "id": 10, "tasks": ["8.11", "9.10"] },
    { "id": 11, "tasks": ["9.11"] },
    { "id": 12, "tasks": ["10"] },
    { "id": 13, "tasks": ["11.1", "14.1", "14.2"] },
    { "id": 14, "tasks": ["11.2", "11.3", "11.4", "11.5", "12.1", "12.2", "13.1", "13.2", "13.3"] },
    { "id": 15, "tasks": ["11.6", "11.7", "12.3", "13.4", "14.3", "15.1", "16.1", "16.2"] },
    { "id": 16, "tasks": ["14.4", "15.2", "16.3"] },
    { "id": 17, "tasks": ["14.5", "15.3", "16.4"] },
    { "id": 18, "tasks": ["16.5", "16.6", "16.7"] },
    { "id": 19, "tasks": ["17"] }
  ]
}
```
