# PuntoCloud: sitio web comercial

Sitio de [puntocloud.com.co](https://puntocloud.com.co): software POS, hardware POS, desarrollo web y soluciones de IA para comercios en Colombia. Contenido en español (`es-CO`).

## Stack

- **Astro 7**, generación estática (islas de interactividad). Solo `POST /api/leads` se ejecuta en el servidor.
- **Tailwind CSS 4** sobre tokens en variables CSS (modo claro/oscuro).
- **GSAP + ScrollTrigger**, cargados tras el render inicial.
- **View Transitions** nativas de documento cruzado.
- **Cloudflare Workers con Static Assets** (`@astrojs/cloudflare`). El Servicio_Leads usa Turnstile, KV (límite de tasa) y un proveedor de correo.
- Pruebas: Vitest + fast-check (unitarias y de propiedades), Playwright + axe (e2e), Lighthouse CI.

## Requisitos

- Node.js `>=22.23.4` (`engines` en `package.json`; `.nvmrc` fija `24`).
- npm.

## Scripts

| Script | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo de Astro. |
| `npm run typecheck` | `astro check` (tipos). |
| `npm test` | Vitest, una pasada. |
| `npm run build` | `astro build`: genera `dist/` y ejecuta las validaciones de contenido y metadatos (detienen la compilación si fallan). |
| `npm run check` | `typecheck` + `test` + `build`. |
| `npm run build:release` | Lo mismo que `check`, pero fija `PUBLIC_SITE_HOST` según la rama (ver más abajo). Es el comando de compilación del pipeline. |
| `npm run preview` | Vista previa local de la compilación. |
| `npm run deploy` | `wrangler deploy` (publicación manual en producción). |
| `npm run deploy:preview` | `wrangler versions upload` (sube una versión sin promoverla). |
| `npm run test:e2e` | Playwright. |

## Estructura

```
src/config/site.ts     datos de marca, contacto (correos, WhatsApp, Cali), planes POS (marcadores TODO(cliente))
src/content/           productos, combos, blog (oculto, ver "Blog oculto") y FAQ (esquemas Zod en schemas.ts)
src/lib/               lógica pura (precios, SEO, JSON-LD, filtros, validación de leads)
src/server/            Servicio_Leads: límite de tasa, Turnstile, correo
src/pages/             rutas; api/leads.ts es la única con prerender = false
src/integrations/      validación del HTML generado y enlaces externos
public/_headers        cabeceras de seguridad
public/_redirects      redirecciones por ruta
wrangler.jsonc         Worker, assets, KV, límite de ráfaga, secretos requeridos
scripts/release-build.mjs  compilación de publicación
tests/                 unit, properties, e2e
```

## Variables de entorno y secretos

| Nombre | Tipo | Dónde | Descripción |
| --- | --- | --- | --- |
| `PUBLIC_SITE_HOST` | Variable de **compilación** | Workers Builds / CI | Debe ser `puntocloud.com.co` en la compilación de producción. Con cualquier otro valor (o vacío), todas las páginas salen con `noindex` y `robots.txt` bloquea el rastreo. |
| `PUBLIC_TURNSTILE_SITE_KEY` | Variable de **compilación** (pública) | Workers Builds | Clave pública del widget de Turnstile. Sin ella se usa la clave de prueba de Cloudflare, que siempre aprueba. Obligatoria en producción. |
| `TURNSTILE_SECRET_KEY` | **Secreto** del Worker | `wrangler secret put` | Clave secreta de Turnstile. |
| `MAIL_API_KEY` | **Secreto** del Worker | `wrangler secret put` | Credencial del proveedor de correo. |
| `MAIL_API_URL` | Variable del Worker (opcional) | Panel o `wrangler.jsonc` `vars` | Endpoint del proveedor. Por defecto, API de Resend. |
| `MAIL_FROM` | Variable del Worker (opcional) | Ídem | Remitente verificado en el proveedor. Por defecto, `PuntoCloud <ventas@puntocloud.com.co>`. |
| `MAIL_TO` | Variable del Worker (opcional) | Ídem | Destinatarios separados por comas. Por defecto, `site.emails.ventas` (`ventas@puntocloud.com.co`). |

Desarrollo local: copia `.dev.vars.example` a `.dev.vars` (secretos del Worker) y `.env.example` a `.env`. Ambos están ignorados por Git. Los secretos nunca se guardan en el repositorio (Req. 26.3).

Las variables `PUBLIC_*` se incrustan en el HTML al compilar. Se definen como **Build variables** en Workers Builds, no como variables del Worker.

## Despliegue en Cloudflare (Workers Builds, integración con Git)

El adaptador de Astro genera `dist/server/wrangler.json` y un archivo de redirección en `.wrangler/deploy/config.json`. `wrangler deploy` lo detecta solo, por lo que el comando de despliegue es simplemente `npx wrangler deploy`.

### 1. Crear el KV del límite de tasa

```powershell
npx wrangler kv namespace create LEADS_RATE_LIMIT_KV
```

Copia el `id` devuelto en `wrangler.jsonc`, dentro de `kv_namespaces[0]`:

```jsonc
{ "binding": "LEADS_RATE_LIMIT_KV", "id": "<id-devuelto>" }
```

Haz commit del cambio. Sin `id`, Wrangler intenta aprovisionar el namespace en el primer despliegue.

### 2. Crear el widget de Turnstile

En el panel de Cloudflare: Turnstile → Add widget, con el dominio `puntocloud.com.co`. Guarda la clave pública (`PUBLIC_TURNSTILE_SITE_KEY`) y la secreta (`TURNSTILE_SECRET_KEY`).

### 3. Conectar el repositorio

Workers & Pages → Create → Import a repository, y elige el repositorio. Configuración:

| Campo | Valor |
| --- | --- |
| Nombre del Worker | `puntocloud-website` (debe coincidir con `name` en `wrangler.jsonc`) |
| Production branch | `main` |
| Build command | `npm run build:release` |
| Deploy command | `npx wrangler deploy` |
| Non-production branch deploy command | `npx wrangler versions upload` |
| Build variables | `NODE_VERSION=24` (o el que indique `.nvmrc`), `PUBLIC_TURNSTILE_SITE_KEY=<clave pública>` |
| Branch/PR builds | Activados |

Si `build:release` falla (tipos, pruebas, validación de contenido o de metadatos), el comando de despliegue no se ejecuta y Cloudflare conserva la versión publicada (Req. 25.3, 25.6).

No definas `PUBLIC_SITE_HOST` como build variable fija: `build:release` lo calcula por rama. En `main` usa `puntocloud.com.co`; en las demás ramas queda vacío y el resultado sale con `noindex`. Si prefieres definirlo explícitamente, `PUBLIC_SITE_HOST=puntocloud.com.co` solo debe aplicarse a producción.

### 4. Secretos del Worker

```powershell
npx wrangler secret put TURNSTILE_SECRET_KEY
npx wrangler secret put MAIL_API_KEY
```

El Worker debe existir antes (haz primero un despliegue). Si usas otro proveedor de correo, define también `MAIL_API_URL`, `MAIL_FROM` y `MAIL_TO` en Settings → Variables del Worker.

### 5. Dominio personalizado

Worker → Settings → Domains & Routes → Add → Custom domain: `puntocloud.com.co`. La zona DNS debe estar en Cloudflare. Este es el dominio principal.

### 6. HTTPS y redirección de `www` al dominio raíz (Req. 25.4)

`_redirects` de Static Assets solo coincide por ruta, no por host. Estas reglas se configuran en el panel de la zona:

1. SSL/TLS → Edge Certificates → **Always Use HTTPS**: activado. Esto redirige `http://` a `https://` con 301.
2. Registra `www.puntocloud.com.co` en DNS (registro `A`/`AAAA` o `CNAME` con proxy activado, por ejemplo hacia `puntocloud.com.co`).
3. Rules → Redirect Rules → Create rule:
   - Cuando: *Hostname* es igual a `www.puntocloud.com.co`.
   - Entonces: Dynamic, expresión `concat("https://puntocloud.com.co", http.request.uri.path)`, código **301**, con *Preserve query string* activado.

### 7. Cabeceras de seguridad (Req. 26)

`public/_headers` aplica `Strict-Transport-Security`, `Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy` y `Permissions-Policy`. La CSP actual usa `'unsafe-inline'` para scripts y estilos. Mejora pendiente: sustituirlo por hashes con `security.csp` de Astro.

## Comportamiento por entorno

| | Producción (`main`, `puntocloud.com.co`) | Vista previa (PR o rama) |
| --- | --- | --- |
| `PUBLIC_SITE_HOST` | `puntocloud.com.co` | vacío |
| Meta `robots` | indexable | `noindex` en todas las páginas |
| `robots.txt` | permite y apunta a `sitemap.xml` | `Disallow: /` |
| Publicación | `wrangler deploy` | `wrangler versions upload` (URL de vista previa única) |

## Blog oculto

El blog está desactivado por ahora, pero su código y contenido siguen en el repositorio (`src/pages/blog/`, `src/content/blog/`, `src/lib/blog*.ts`, `src/components/sections/BlogListing.astro` y `ArticleCard.astro`). Un único interruptor lo controla: `features.blog` en `src/config/site.ts` (hoy `false`).

Con `features.blog = false`:

- Las rutas dinámicas `/blog`, `/blog/<n>`, `/blog/<slug>` y `/blog/categoria/...` devuelven `getStaticPaths` vacío: no se genera ninguna página (Astro puede avisar "returned an empty array"; es esperado).
- `src/pages/_rss.xml.ts` lleva el prefijo `_`, así que Astro no publica `/rss.xml`.
- `mainNav` (encabezado y página 404) y el pie de página no muestran "Blog". El pie conserva la columna "Recursos" solo si tiene 2 o más enlaces; sin ella, el enlace a `/contacto` pasa al bloque de contacto.
- El sitemap no incluye URL del blog y el `<head>` no emite el `<link rel="alternate">` del RSS.
- `public/_redirects` no tiene la regla `/blog/categoria`.
- La colección `blog` de `src/content.config.ts` se sigue validando en cada compilación (los artículos deben seguir siendo válidos).

Para reactivarlo:

1. Poner `features.blog = true` en `src/config/site.ts`.
2. Renombrar `src/pages/_rss.xml.ts` a `src/pages/rss.xml.ts`. La prueba `tests/unit/site-pages.test.ts` falla si el nombre no coincide con el interruptor.
3. Restaurar la línea `/blog/categoria /blog 301` en `public/_redirects` y la expectativa correspondiente en `tests/unit/headers.test.ts`.
4. Ejecutar `npm run build:release`.

## Lista de verificación previa al lanzamiento

### Datos marcados `TODO(cliente)`

Regenera el inventario con:

```powershell
Select-String -Path (Get-ChildItem src -Recurse -File).FullName -Pattern 'TODO\(cliente\)'
```

Estado al momento de escribir este README (por archivo):

- `src/config/site.ts`: dirección física exacta, redes sociales reales y planes POS (nombres, precios, funciones). **Confirmados**: WhatsApp (+57 310 884 4273), correos (ventas@, soporte@, gerencia@) y ciudad (Cali, Valle del Cauca).
- `src/pages/legal/politica-de-datos.astro` y `src/pages/legal/terminos.astro`: razón social, NIT, dirección, finalidades, encargados, ley aplicable, garantías y fecha de actualización. Requieren **revisión legal** (Ley 1581 de 2012) antes de publicar.
- `src/pages/index.astro`: cifras y señales de confianza (logotipos, testimonios reales).
- `src/pages/desarrollo-web.astro`: proyectos del portafolio y alcance y precios de los paquetes.
- `src/pages/software-pos.astro`, `src/components/sections/PricingTable.astro`, `src/pages/contacto.astro` (horario): datos provisionales señalados en comentarios.
- `src/server/mailer.ts`: proveedor de correo y remitente verificado.

### Lista

- [ ] Reemplazar todos los `TODO(cliente)` y `SITE_PLACEHOLDER` en `site.ts`.
- [ ] Reemplazar el contenido de ejemplo de `src/content/` (productos, combos, FAQ, imágenes; los artículos del blog solo cuando se reactive) y retirar el aviso de contenido provisional.
- [ ] Revisión legal de política de datos y términos.
- [ ] Elegir proveedor de correo: verificar el dominio de envío (SPF/DKIM), definir `MAIL_API_KEY`, `MAIL_API_URL`, `MAIL_FROM`, `MAIL_TO` y probar un lead real.
- [ ] Elegir proveedor de analítica. Hoy el Rastreador_Conversiones publica eventos en `dataLayer`; falta conectar el proveedor y, si usa cookies, activarlo solo tras el consentimiento. Actualiza la CSP para ese origen.
- [ ] Crear el KV real y poner su `id` en `wrangler.jsonc`.
- [ ] Crear el widget de Turnstile y cargar `PUBLIC_TURNSTILE_SITE_KEY` y `TURNSTILE_SECRET_KEY`.
- [ ] Blog oculto (`features.blog = false`): confirmar que `dist/` no contiene `blog/` ni `rss.xml`, y que `sitemap.xml` no lista URL del blog. Para publicarlo más adelante, ver "Blog oculto".
- [ ] Compilar y publicar con `npm run build:release`. Si compilas en tu equipo y subes con `npm run deploy`, define antes `PUBLIC_SITE_HOST=puntocloud.com.co` (PowerShell: `$env:PUBLIC_SITE_HOST = 'puntocloud.com.co'`); sin esa variable, y fuera de Workers Builds en `main`, todo sale con `noindex`.
- [ ] Mover `public/equipo pos/` (fotos originales, ~1,7 MB, con nombres de archivo de otra tienda) fuera de `public/`, por ejemplo a `assets-source/`: todo lo que está en `public/` se publica. Las fotos que usa el sitio ya están en `src/content/hardware/images/` y `src/content/combos/images/`.
- [ ] Confirmar que la compilación de `main` usa `PUBLIC_SITE_HOST=puntocloud.com.co` (ver una página en producción: sin `noindex`, solo `/404` y `/contacto/gracias` con `noindex`).
- [ ] Dominio personalizado, Always Use HTTPS y regla `www` → raíz verificados con `curl -I`.
- [ ] Google Search Console: verificar la propiedad y enviar `https://puntocloud.com.co/sitemap.xml`.
- [ ] Bing Webmaster Tools: verificar el dominio y enviar el sitemap (o importar desde Search Console).
- [ ] Perfil de Empresa de Google (Google Business Profile) para Cali, con el mismo nombre, teléfono y correo del sitio.
- [ ] Crear perfiles reales en redes sociales y agregarlos a `site.social` (alimenta el pie y `sameAs`; hoy está vacío a propósito).
- [x] Logotipo definitivo recibido: `public/logo.png`, `logo-mark.*`, favicons, `apple-touch-icon.png` y `og/default.jpg` se generan desde `assets-source/logo-original.jpg` (no se despliega). Si cambia la marca, regenerar esos activos.
- [ ] Construir enlaces entrantes (directorios del sector, aliados, prensa local de Cali) hacia el dominio.
- [ ] Ejecutar `npx lhci autorun` y `npm run test:e2e` contra la vista previa (objetivos: LCP ≤ 2,5 s, CLS ≤ 0,1, JS inicial ≤ 120 KB, Rendimiento ≥ 90, resto ≥ 95).
- [ ] Probar el formulario en producción (Turnstile real, correo recibido, 429 tras el sexto envío).

## Solución de problemas

- **PowerShell devuelve código de salida 1 tras `wrangler secret put` o comandos de npm**: PowerShell trata como error lo que el comando escribe en stderr (por ejemplo, advertencias de `npm warn`). Revisa el mensaje: si es solo una advertencia, el comando terminó bien. Usa `npm.cmd` y `npx.cmd` en PowerShell para evitar la política de ejecución de scripts.
- **Todas las páginas salen con `noindex` en producción**: la compilación se hizo sin `PUBLIC_SITE_HOST=puntocloud.com.co`. Revisa la rama de la compilación y las build variables.
- **El formulario siempre aprueba Turnstile**: falta `PUBLIC_TURNSTILE_SITE_KEY` y se usa la clave de prueba.
- **Todos los envíos responden 502**: falta `MAIL_API_KEY` o el remitente no está verificado en el proveedor. Revisa los logs del Worker (Observability).
- **`wrangler deploy` no encuentra `dist/server/wrangler.json`**: ejecuta antes `npm run build`.
- **Falla la compilación con un error de contenido o metadatos**: el mensaje indica la ruta del archivo o de la página y el campo. Corrígelo; es el comportamiento esperado (Req. 8, 14).
