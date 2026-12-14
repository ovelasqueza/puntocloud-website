/**
 * Configuración de marca de PuntoCloud.
 *
 * Fuente única de los datos de marca, contacto, planes POS, líneas de negocio,
 * Mensajes_Prellenados de WhatsApp y navegación principal.
 *
 * ⚠️ MARCADORES: los valores señalados con `TODO(cliente)` son provisionales y
 * deben reemplazarse cuando el cliente los confirme. Mientras existan, el flag
 * `SITE_PLACEHOLDER` permanece en `true` y `PLACEHOLDER_FIELDS` enumera los
 * campos pendientes.
 *
 * Requisitos: 1.2, 1.9, 3.2, 12.3
 */

/** `true` mientras existan datos provisionales pendientes de confirmación del cliente. */
export const SITE_PLACEHOLDER = true;

/** Campos de esta configuración que todavía son marcadores provisionales. */
export const PLACEHOLDER_FIELDS = [
  'site.address',
  'site.social',
  'posPlans',
] as const;

/**
 * Interruptores de funciones del sitio.
 *
 * `blog`: el blog está oculto por ahora. Todo su código y contenido sigue en el
 * repositorio (`src/pages/blog/`, `src/content/blog/`, `src/lib/blog*.ts`).
 * Con `false` no se generan sus páginas, ni el RSS, ni aparece en la navegación,
 * el pie, el sitemap o el `<head>`.
 *
 * Para reactivarlo:
 *   1. Cambiar `blog` a `true`.
 *   2. Renombrar `src/pages/_rss.xml.ts` a `src/pages/rss.xml.ts`
 *      (el prefijo `_` hace que Astro no lo publique).
 *   3. Restaurar la redirección `/blog/categoria /blog 301` en `public/_redirects`
 *      y la expectativa correspondiente en `tests/unit/headers.test.ts`.
 *   4. Ejecutar `npm run build:release`.
 */
export const features = {
  blog: false,
} as const;

// ---------------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------------

/** Identificador de cada línea de negocio; coincide con el valor de `interes` del Lead. */
export type BusinessLineId = 'software-pos' | 'hardware-pos' | 'desarrollo-web' | 'soluciones-ia';

export interface BusinessLine {
  id: BusinessLineId;
  /** Nombre visible de la línea de negocio. */
  nombre: string;
  /** Ruta de la Página_Comercial correspondiente. */
  ruta: `/${string}`;
  /** Etiqueta del interés en el Formulario_Contacto. */
  interesEtiqueta: string;
}

export interface PlanPOS {
  id: string;
  nombre: string;
  /** Precio mensual en pesos colombianos (entero, sin decimales). */
  precioMensual: number;
  funciones: string[];
  destacado?: boolean;
}

export interface NavItem {
  etiqueta: string;
  href: `/${string}` | '/';
}

export interface SocialProfile {
  red: 'facebook' | 'instagram' | 'linkedin' | 'tiktok' | 'youtube';
  etiqueta: string;
  url: string;
}

export interface PostalAddress {
  /** Opcional hasta que el cliente confirme la dirección exacta. */
  streetAddress?: string;
  addressLocality: string;
  addressRegion: string;
  postalCode?: string;
  /** Código ISO 3166-1 alfa-2. */
  addressCountry: 'CO';
}

export interface SiteConfig {
  nombre: string;
  /** Dominio sin protocolo. */
  dominio: string;
  /** URL absoluta de producción, sin barra final. */
  url: string;
  locale: 'es-CO';
  whatsapp: {
    /** Número en formato internacional solo con dígitos, para `https://wa.me/<numero>`. */
    numero: string;
    /** Número formateado para mostrar al Visitante. */
    numeroVisible: string;
  };
  /** Correo comercial público (igual a `emails.ventas`). */
  email: string;
  emails: {
    ventas: string;
    soporte: string;
    /** Contacto de la gerencia; canal de la Ley 1581 en las páginas legales. */
    gerencia: string;
  };
  city: string;
  address: PostalAddress;
  /** Área de servicio (schema.org `areaServed`). */
  serviceArea: string[];
  social: SocialProfile[];
}

// ---------------------------------------------------------------------------
// Datos de marca y contacto
// ---------------------------------------------------------------------------

export const site: SiteConfig = {
  nombre: 'PuntoCloud',
  dominio: 'puntocloud.com.co',
  url: 'https://puntocloud.com.co',
  locale: 'es-CO',
  whatsapp: {
    numero: '573108844273',
    numeroVisible: '+57 310 884 4273',
  },
  /** Correo comercial público (sitio, pie de página, JSON-LD y destinatario de leads). */
  email: 'ventas@puntocloud.com.co',
  emails: {
    ventas: 'ventas@puntocloud.com.co',
    soporte: 'soporte@puntocloud.com.co',
    gerencia: 'gerencia@puntocloud.com.co',
  },
  city: 'Cali',
  // TODO(cliente): confirmar la dirección física exacta (calle y código postal).
  // Mientras no exista, el JSON-LD publica solo ciudad, departamento y país.
  address: {
    addressLocality: 'Cali',
    addressRegion: 'Valle del Cauca',
    addressCountry: 'CO',
  },
  serviceArea: ['Colombia', 'Latinoamérica'],
  // TODO(cliente): agregar solo perfiles reales y confirmados. Mientras la lista
  // esté vacía no se muestran redes en el pie ni se emite `sameAs` con URL inventadas.
  social: [],
};

// ---------------------------------------------------------------------------
// Líneas de negocio
// ---------------------------------------------------------------------------

export const businessLines: BusinessLine[] = [
  {
    id: 'software-pos',
    nombre: 'Software POS',
    ruta: '/software-pos',
    interesEtiqueta: 'Software POS',
  },
  {
    id: 'hardware-pos',
    nombre: 'Equipos POS',
    ruta: '/hardware-pos',
    interesEtiqueta: 'Equipos POS',
  },
  {
    id: 'desarrollo-web',
    nombre: 'Desarrollo web',
    ruta: '/desarrollo-web',
    interesEtiqueta: 'Desarrollo web',
  },
  {
    id: 'soluciones-ia',
    nombre: 'Soluciones de IA',
    ruta: '/soluciones-ia',
    interesEtiqueta: 'Soluciones de IA',
  },
];

// ---------------------------------------------------------------------------
// Planes del software POS
// ---------------------------------------------------------------------------

// TODO(cliente): confirmar nombres, precios y funciones de los planes POS.
// TODO(cliente): el dueño decidió NO mostrar IVA en los planes del software POS ni en la instalación
// (/software-pos usa `mostrarIva={false}`); confirmar si los precios incluyen IVA por si se vuelve a mostrar.
// TODO(cliente): "control" (plan Esencial) se interpretó como control de inventario; confirmar el alcance.
// TODO(cliente): la frase del plan Completo quedó cortada tras "trabajo sin conexión (offline)"
// ("... y que ..."); completar con las funciones faltantes.
export const posPlans: PlanPOS[] = [
  {
    id: 'esencial',
    nombre: 'Esencial',
    precioMensual: 100000,
    funciones: [
      'Ventas y caja',
      'Reportes y estadísticas',
      'Control de inventario',
      'Usuarios y permisos',
      'Facturación normal (no electrónica)',
    ],
  },
  {
    id: 'completo',
    nombre: 'Completo',
    precioMensual: 150000,
    funciones: [
      'Todo lo del plan Esencial',
      'Facturación electrónica (DIAN)',
      'Trabajo sin conexión (offline)',
    ],
    destacado: true,
  },
];

export interface InstalacionPOS {
  /** Precio en pesos colombianos (entero). */
  precio: number;
  /** El precio aplica por cada computador. */
  porEquipo: boolean;
  /** Se paga una sola vez; después solo se paga la mensualidad. */
  pagoUnico: boolean;
}

/** Instalación fija del software POS, común a todos los planes. TODO(cliente): el dueño decidió no mostrar IVA en /software-pos; confirmar si lo incluye. */
export const posInstalacion: InstalacionPOS = { precio: 400000, porEquipo: true, pagoUnico: true };
// ---------------------------------------------------------------------------
// Mensajes_Prellenados de WhatsApp por línea de negocio
// ---------------------------------------------------------------------------

/** Mensaje_Prellenado por línea de negocio (Req. 12.3). */
export const whatsappMessages: Record<BusinessLineId, string> = {
  'software-pos':
    'Hola PuntoCloud, quiero información sobre el software POS para mi negocio.',
  'hardware-pos':
    'Hola PuntoCloud, quiero cotizar equipos POS.',
  'desarrollo-web':
    'Hola PuntoCloud, quiero cotizar el desarrollo de mi sitio web.',
  'soluciones-ia':
    'Hola PuntoCloud, quiero una asesoría sobre soluciones de IA y automatización.',
};

/** Mensaje_Prellenado para páginas que no pertenecen a una línea de negocio. */
export const whatsappDefaultMessage = 'Hola PuntoCloud, quiero más información sobre sus servicios.';

// ---------------------------------------------------------------------------
// Navegación principal
// ---------------------------------------------------------------------------

/** Navegación principal del Encabezado (Req. 1.2). */
const allNav: NavItem[] = [
  { etiqueta: 'Inicio', href: '/' },
  { etiqueta: 'Software POS', href: '/software-pos' },
  { etiqueta: 'Equipos POS', href: '/hardware-pos' },
  { etiqueta: 'Desarrollo web', href: '/desarrollo-web' },
  { etiqueta: 'Soluciones de IA', href: '/soluciones-ia' },
  { etiqueta: 'Blog', href: '/blog' },
  { etiqueta: 'Contacto', href: '/contacto' },
];

/** Navegación visible: sin "/blog" mientras features.blog sea false. */
export const mainNav: NavItem[] = allNav.filter((item) => features.blog || item.href !== '/blog');

/** Ruta de la Página_Contacto, destino del CTA principal del Encabezado (Req. 1.3). */
export const contactPath = '/contacto';

/**
 * Costo de envío de los equipos (COP). En Cali se paga contraentrega; al resto
 * del país el pedido se envía solo con el pago completo (sin contraentrega).
 */
export const shipping = {
  cali: 15000,
  resto: 20000,
} as const;