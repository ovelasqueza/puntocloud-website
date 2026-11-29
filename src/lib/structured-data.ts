/**
 * Generador_Datos_Estructurados: entidades schema.org serializadas como
 * bloques JSON-LD.
 *
 * - `StructuredEntity` es una unión discriminada por `@type` con las entidades
 *   que publica el Sitio_Web: `Organization`, `LocalBusiness`, `Product` (con
 *   `Offer` en `COP`), `Service`, `FAQPage`, `BreadcrumbList` y `Article`.
 * - Los constructores (`buildOrganization`, `buildProduct`, …) validan la
 *   entrada, convierten rutas en URL absolutas de `https://puntocloud.com.co`,
 *   convierten fechas a ISO 8601 y omiten los campos opcionales vacíos, de modo
 *   que la entidad contiene solo valores JSON (cadenas, números finitos,
 *   arreglos y objetos) y la ida y vuelta es exacta (Req. 15.8).
 * - `toJsonLd` serializa y escapa `<`, `>`, `&`, U+2028 y U+2029 como
 *   secuencias `\uXXXX`, que siguen siendo JSON válido pero no pueden cerrar el
 *   `<script type="application/ld+json">` contenedor (Req. 15.7).
 * - `fromJsonLd` hace la interpretación inversa y comprueba la forma mínima de
 *   cada tipo.
 *
 * Los datos de la organización (teléfono, correo, dirección, área de servicio
 * y redes) se toman de `src/config/site.ts`, que aún contiene marcadores.
 *
 * Requirements: 15.1, 15.2, 15.3, 15.4, 15.5, 15.6, 15.7, 15.8
 */

import { site } from '../config/site';
import { SITE_ORIGIN, canonicalUrl } from './seo';

// ---------------------------------------------------------------------------
// Constantes
// ---------------------------------------------------------------------------

export const SCHEMA_CONTEXT = 'https://schema.org' as const;

/** Moneda de todas las ofertas del Sitio_Web. */
export const OFFER_CURRENCY = 'COP' as const;

/** Logotipo de la marca (`public/logo.png`, 512 × 512 px). */
export const LOGO_PATH = '/logo.png';

/** Identificadores de nodo para referenciar la organización desde otras entidades. */
export const ORGANIZATION_ID = `${SITE_ORIGIN}/#organization`;
export const LOCAL_BUSINESS_ID = `${SITE_ORIGIN}/#localbusiness`;
export const WEBSITE_ID = `${SITE_ORIGIN}/#website`;

/** Disponibilidad del contenido del catálogo → URL de `schema:ItemAvailability`. */
export const AVAILABILITY_URL = {
  disponible: 'https://schema.org/InStock',
  agotado: 'https://schema.org/OutOfStock',
  'bajo-pedido': 'https://schema.org/BackOrder',
} as const;

export type Disponibilidad = keyof typeof AVAILABILITY_URL;
export type AvailabilityUrl = (typeof AVAILABILITY_URL)[Disponibilidad];

// ---------------------------------------------------------------------------
// Tipos de las entidades (forma exacta del JSON-LD)
// ---------------------------------------------------------------------------

interface WithContext {
  '@context': typeof SCHEMA_CONTEXT;
}

export interface PostalAddressLd {
  '@type': 'PostalAddress';
  streetAddress?: string;
  addressLocality: string;
  addressRegion: string;
  postalCode?: string;
  addressCountry: string;
}

/** Zona atendida: Country para países y Place para regiones (schema.org reaServed). */
export interface AreaServedLd {
  '@type': 'Country' | 'Place';
  name: string;
}

/** Referencia a la organización proveedora o editora. */
export interface OrganizationRefLd {
  '@type': 'Organization';
  '@id': string;
  name: string;
  url: string;
}

export interface OrganizationLd extends WithContext {
  '@type': 'Organization';
  '@id': string;
  name: string;
  url: string;
  logo: string;
  telephone: string;
  email: string;
  address: PostalAddressLd;
  areaServed: AreaServedLd[];
  /** Solo perfiles reales y confirmados; se omite si no hay ninguno. */
  sameAs?: string[];
}

export interface WebSiteLd extends WithContext {
  '@type': 'WebSite';
  '@id': string;
  name: string;
  url: string;
  inLanguage: 'es-CO';
  publisher: OrganizationRefLd;
}

export interface LocalBusinessLd extends WithContext {
  '@type': 'LocalBusiness';
  '@id': string;
  name: string;
  url: string;
  logo: string;
  image: string;
  telephone: string;
  email: string;
  address: PostalAddressLd;
  areaServed: AreaServedLd[];
  /** Solo perfiles reales y confirmados; se omite si no hay ninguno. */
  sameAs?: string[];
  parentOrganization: OrganizationRefLd;
}

export interface OfferLd {
  '@type': 'Offer';
  /** Precio entero en pesos colombianos. */
  price: number;
  priceCurrency: typeof OFFER_CURRENCY;
  availability: AvailabilityUrl;
  url: string;
}

export interface ProductLd extends WithContext {
  '@type': 'Product';
  name: string;
  image: string[];
  description: string;
  brand: { '@type': 'Brand'; name: string };
  sku: string;
  url: string;
  category?: string;
  offers: OfferLd;
}

export interface ServiceLd extends WithContext {
  '@type': 'Service';
  name: string;
  description: string;
  serviceType?: string;
  url: string;
  provider: OrganizationRefLd;
  areaServed: AreaServedLd[];
}

export interface QuestionLd {
  '@type': 'Question';
  name: string;
  acceptedAnswer: { '@type': 'Answer'; text: string };
}

export interface FaqPageLd extends WithContext {
  '@type': 'FAQPage';
  mainEntity: QuestionLd[];
}

export interface ListItemLd {
  '@type': 'ListItem';
  position: number;
  name: string;
  item: string;
}

export interface BreadcrumbListLd extends WithContext {
  '@type': 'BreadcrumbList';
  itemListElement: ListItemLd[];
}

export interface ArticleLd extends WithContext {
  '@type': 'Article';
  headline: string;
  description?: string;
  image: string[];
  author: { '@type': 'Person'; name: string };
  /** ISO 8601. */
  datePublished: string;
  /** ISO 8601; igual a `datePublished` si el artículo no se ha modificado. */
  dateModified: string;
  url: string;
  mainEntityOfPage: { '@type': 'WebPage'; '@id': string };
  publisher: OrganizationRefLd & { logo: { '@type': 'ImageObject'; url: string } };
  articleSection?: string;
}

/** Unión discriminada por `@type` de todas las entidades del Sitio_Web. */
export type StructuredEntity =
  | WebSiteLd
  | OrganizationLd
  | LocalBusinessLd
  | ProductLd
  | ServiceLd
  | FaqPageLd
  | BreadcrumbListLd
  | ArticleLd;

export type StructuredType = StructuredEntity['@type'];

export const STRUCTURED_TYPES: readonly StructuredType[] = [
  'WebSite',
  'Organization',
  'LocalBusiness',
  'Product',
  'Service',
  'FAQPage',
  'BreadcrumbList',
  'Article',
];

// ---------------------------------------------------------------------------
// Errores
// ---------------------------------------------------------------------------

/** Entrada inválida para un constructor o JSON-LD que no se puede interpretar. */
export class DatosEstructuradosError extends Error {
  readonly campo: string;

  constructor(campo: string, motivo: string) {
    super(`Datos estructurados inválidos (${campo}): ${motivo}`);
    this.name = 'DatosEstructuradosError';
    this.campo = campo;
  }
}

// ---------------------------------------------------------------------------
// Utilidades internas
// ---------------------------------------------------------------------------

function requireText(campo: string, value: string | null | undefined): string {
  const text = typeof value === 'string' ? value.trim() : '';
  if (text === '') {
    throw new DatosEstructuradosError(campo, 'El valor es obligatorio.');
  }
  return text;
}

function optionalText(value: string | null | undefined): string | undefined {
  const text = typeof value === 'string' ? value.trim() : '';
  return text === '' ? undefined : text;
}

/** URL canónica absoluta de una página del sitio (ruta o URL del origen de producción). */
function pageUrl(campo: string, path: string): string {
  try {
    return canonicalUrl(requireText(campo, path));
  } catch (error) {
    if (error instanceof DatosEstructuradosError) throw error;
    throw new DatosEstructuradosError(campo, `"${path}" no es una ruta del sitio.`);
  }
}

/** URL absoluta de un recurso: ruta del sitio (`/img/x.webp`) o URL `https://`. */
function resourceUrl(campo: string, src: string): string {
  const value = requireText(campo, src);
  if (value.startsWith('/') && !value.startsWith('//')) {
    return new URL(value, SITE_ORIGIN).href;
  }
  if (/^https:\/\//i.test(value)) {
    try {
      return new URL(value).href;
    } catch {
      // Cae al error común.
    }
  }
  throw new DatosEstructuradosError(
    campo,
    `"${src}" debe ser una ruta absoluta del sitio ("/…") o una URL "https://".`,
  );
}

function toIsoDate(campo: string, value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new DatosEstructuradosError(campo, `"${String(value)}" no es una fecha válida.`);
  }
  return date.toISOString();
}

function nonEmptyList<T>(campo: string, items: readonly T[]): readonly T[] {
  if (items.length === 0) {
    throw new DatosEstructuradosError(campo, 'Debe contener al menos un elemento.');
  }
  return items;
}

function textList(campo: string, values: readonly string[]): string[] {
  return values.map((v, i) => requireText(`${campo}[${i}]`, v));
}

/** Países conocidos del área de servicio; el resto (p. ej. Latinoamérica) se publica como `Place`. */
const COUNTRY_NAMES = new Set(['Colombia']);

function areaServedList(campo: string, values: readonly string[]): AreaServedLd[] {
  return textList(campo, nonEmptyList(campo, values)).map((name) => ({
    '@type': COUNTRY_NAMES.has(name) ? 'Country' : 'Place',
    name,
  }));
}

/** Añade la clave solo si el valor está definido, para que la ida y vuelta sea exacta. */
function optional<K extends string, V>(key: K, value: V | undefined): { [P in K]?: V } {
  return (value === undefined ? {} : { [key]: value }) as { [P in K]?: V };
}

// ---------------------------------------------------------------------------
// Organización y negocio local (Req. 15.1)
// ---------------------------------------------------------------------------

export interface BusinessData {
  nombre: string;
  /** URL absoluta o ruta del sitio. */
  url: string;
  /** Ruta del sitio o URL `https://` del logotipo. */
  logo: string;
  /** Teléfono en formato internacional (E.164). */
  telefono: string;
  email: string;
  direccion: {
    streetAddress?: string;
    addressLocality: string;
    addressRegion: string;
    postalCode?: string;
    addressCountry: string;
  };
  areaServicio: readonly string[];
  redes: readonly string[];
}

/** Datos de la organización tomados de `site.ts`. */
export function siteBusinessData(): BusinessData {
  return {
    nombre: site.nombre,
    url: site.url,
    logo: LOGO_PATH,
    telefono: `+${site.whatsapp.numero}`,
    email: site.email,
    direccion: { ...site.address },
    areaServicio: site.serviceArea,
    redes: site.social.map((s) => s.url),
  };
}

function businessFields(data: BusinessData) {
  return {
    name: requireText('name', data.nombre),
    url: pageUrl('url', data.url),
    logo: resourceUrl('logo', data.logo),
    telephone: requireText('telephone', data.telefono),
    email: requireText('email', data.email),
    address: {
      '@type': 'PostalAddress' as const,
      ...optional('streetAddress', optionalText(data.direccion.streetAddress)),
      addressLocality: requireText('address.addressLocality', data.direccion.addressLocality),
      addressRegion: requireText('address.addressRegion', data.direccion.addressRegion),
      ...optional('postalCode', optionalText(data.direccion.postalCode)),
      addressCountry: requireText('address.addressCountry', data.direccion.addressCountry),
    },
    areaServed: areaServedList('areaServed', data.areaServicio),
    ...optional(
      'sameAs',
      data.redes.length > 0 ? data.redes.map((r, i) => resourceUrl(`sameAs[${i}]`, r)) : undefined,
    ),
  };
}

/** Referencia a la organización de PuntoCloud para `provider` y `publisher`. */
export function organizationRef(): OrganizationRefLd {
  return { '@type': 'Organization', '@id': ORGANIZATION_ID, name: site.nombre, url: canonicalUrl('/') };
}

export function buildOrganization(data: BusinessData = siteBusinessData()): OrganizationLd {
  return {
    '@context': SCHEMA_CONTEXT,
    '@type': 'Organization',
    '@id': ORGANIZATION_ID,
    ...businessFields(data),
  };
}

/** `WebSite` (nombre del sitio para buscadores). Sin `SearchAction`: el sitio no tiene buscador. */
export function buildWebSite(): WebSiteLd {
  return {
    '@context': SCHEMA_CONTEXT,
    '@type': 'WebSite',
    '@id': WEBSITE_ID,
    name: site.nombre,
    url: canonicalUrl('/'),
    inLanguage: site.locale,
    publisher: organizationRef(),
  };
}

export function buildLocalBusiness(data: BusinessData = siteBusinessData()): LocalBusinessLd {
  const fields = businessFields(data);
  return {
    '@context': SCHEMA_CONTEXT,
    '@type': 'LocalBusiness',
    '@id': LOCAL_BUSINESS_ID,
    ...fields,
    image: fields.logo,
    parentOrganization: organizationRef(),
  };
}

// ---------------------------------------------------------------------------
// Producto y combo (Req. 15.2)
// ---------------------------------------------------------------------------

export interface ProductInput {
  /** Identificador del contenido; se usa como SKU si no hay `sku`. */
  id: string;
  nombre: string;
  descripcion: string;
  /** Ruta de la Ficha_Producto (`/hardware-pos/<slug>`). */
  ruta: string;
  /** Rutas o URL `https://` de las imágenes; al menos una. */
  imagenes: readonly string[];
  /** Precio entero no negativo en COP. */
  precio: number;
  disponibilidad: Disponibilidad;
  sku?: string;
  /** Marca; si falta se usa el nombre de PuntoCloud (por ejemplo, en combos). */
  marca?: string;
  categoria?: string;
}

export function buildProduct(input: ProductInput): ProductLd {
  if (!Number.isSafeInteger(input.precio) || input.precio < 0) {
    throw new DatosEstructuradosError(
      'offers.price',
      `${String(input.precio)} no es un precio entero no negativo en COP.`,
    );
  }
  const availability = AVAILABILITY_URL[input.disponibilidad] as AvailabilityUrl | undefined;
  if (availability === undefined) {
    throw new DatosEstructuradosError(
      'offers.availability',
      `"${String(input.disponibilidad)}" no es una disponibilidad conocida.`,
    );
  }
  const url = pageUrl('url', input.ruta);

  return {
    '@context': SCHEMA_CONTEXT,
    '@type': 'Product',
    name: requireText('name', input.nombre),
    image: nonEmptyList('image', input.imagenes).map((src, i) => resourceUrl(`image[${i}]`, src)),
    description: requireText('description', input.descripcion),
    brand: { '@type': 'Brand', name: optionalText(input.marca) ?? site.nombre },
    sku: optionalText(input.sku) ?? requireText('sku', input.id),
    url,
    ...optional('category', optionalText(input.categoria)),
    offers: {
      '@type': 'Offer',
      price: input.precio,
      priceCurrency: OFFER_CURRENCY,
      availability,
      url,
    },
  };
}

// ---------------------------------------------------------------------------
// Servicio (Req. 15.3)
// ---------------------------------------------------------------------------

export interface ServiceInput {
  nombre: string;
  descripcion: string;
  /** Ruta de la Página_Comercial del servicio. */
  ruta: string;
  tipoServicio?: string;
  /** Área de servicio; por defecto la de `site.ts`. */
  areaServicio?: readonly string[];
}

export function buildService(input: ServiceInput): ServiceLd {
  const area = input.areaServicio ?? site.serviceArea;
  return {
    '@context': SCHEMA_CONTEXT,
    '@type': 'Service',
    name: requireText('name', input.nombre),
    description: requireText('description', input.descripcion),
    ...optional('serviceType', optionalText(input.tipoServicio)),
    url: pageUrl('url', input.ruta),
    provider: organizationRef(),
    areaServed: areaServedList('areaServed', area),
  };
}

// ---------------------------------------------------------------------------
// Preguntas frecuentes (Req. 15.4)
// ---------------------------------------------------------------------------

export interface FaqItemInput {
  pregunta: string;
  respuesta: string;
}

/**
 * `FAQPage` con las preguntas en el mismo orden recibido. El componente `Faq`
 * debe renderizar las preguntas visibles desde la misma lista.
 */
export function buildFaqPage(items: readonly FaqItemInput[]): FaqPageLd {
  return {
    '@context': SCHEMA_CONTEXT,
    '@type': 'FAQPage',
    mainEntity: nonEmptyList('mainEntity', items).map((item, i) => ({
      '@type': 'Question',
      name: requireText(`mainEntity[${i}].name`, item.pregunta),
      acceptedAnswer: {
        '@type': 'Answer',
        text: requireText(`mainEntity[${i}].acceptedAnswer.text`, item.respuesta),
      },
    })),
  };
}

// ---------------------------------------------------------------------------
// Migas de pan (Req. 15.5)
// ---------------------------------------------------------------------------

export interface BreadcrumbInput {
  nombre: string;
  /** Ruta o URL del origen de producción. */
  href: string;
}

/**
 * `BreadcrumbList` con las posiciones numeradas desde 1 en el orden recibido.
 * Debe alimentarse con la misma salida que renderiza el componente visible.
 */
export function buildBreadcrumbList(items: readonly BreadcrumbInput[]): BreadcrumbListLd {
  return {
    '@context': SCHEMA_CONTEXT,
    '@type': 'BreadcrumbList',
    itemListElement: nonEmptyList('itemListElement', items).map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: requireText(`itemListElement[${i}].name`, item.nombre),
      item: pageUrl(`itemListElement[${i}].item`, item.href),
    })),
  };
}

// ---------------------------------------------------------------------------
// Artículo (Req. 15.6)
// ---------------------------------------------------------------------------

export interface ArticleInput {
  titulo: string;
  extracto?: string;
  /** Ruta del Articulo (`/blog/<slug>`). */
  ruta: string;
  /** Ruta o URL `https://` de la imagen. */
  imagen: string;
  autor: string;
  fechaPublicacion: Date | string;
  /** Si falta, se usa la fecha de publicación. */
  fechaModificacion?: Date | string;
  categoria?: string;
}

export function buildArticle(input: ArticleInput): ArticleLd {
  const url = pageUrl('url', input.ruta);
  const datePublished = toIsoDate('datePublished', input.fechaPublicacion);
  const dateModified =
    input.fechaModificacion === undefined
      ? datePublished
      : toIsoDate('dateModified', input.fechaModificacion);

  return {
    '@context': SCHEMA_CONTEXT,
    '@type': 'Article',
    headline: requireText('headline', input.titulo),
    ...optional('description', optionalText(input.extracto)),
    image: [resourceUrl('image', input.imagen)],
    author: { '@type': 'Person', name: requireText('author.name', input.autor) },
    datePublished,
    dateModified,
    url,
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    publisher: {
      ...organizationRef(),
      logo: { '@type': 'ImageObject', url: resourceUrl('publisher.logo', LOGO_PATH) },
    },
    ...optional('articleSection', optionalText(input.categoria)),
  };
}

// ---------------------------------------------------------------------------
// Serialización e interpretación (Req. 15.7, 15.8)
// ---------------------------------------------------------------------------

const SCRIPT_UNSAFE = /[<>&\u2028\u2029]/g;

function escapeChar(char: string): string {
  return `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`;
}

/**
 * Serializa la entidad como JSON-LD apto para insertarse en
 * `<script type="application/ld+json">` con `set:html`.
 *
 * `<`, `>`, `&`, U+2028 y U+2029 se escriben como `\uXXXX`: el resultado sigue
 * siendo JSON válido con los mismos valores, y no puede contener `</script`
 * ni `<!--`.
 */
export function toJsonLd(entity: StructuredEntity): string {
  return JSON.stringify(entity).replace(SCRIPT_UNSAFE, escapeChar);
}

type JsonObject = Record<string, unknown>;

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasStrings(obj: JsonObject, keys: readonly string[]): boolean {
  return keys.every((k) => typeof obj[k] === 'string');
}

function isStringArray(value: unknown): boolean {
  return Array.isArray(value) && value.every((v) => typeof v === 'string');
}

function isTyped(value: unknown, type: string): value is JsonObject {
  return isObject(value) && value['@type'] === type;
}

function isAreaServedList(value: unknown): boolean {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every((v) => (isTyped(v, 'Country') || isTyped(v, 'Place')) && typeof v.name === 'string')
  );
}

const BUSINESS_KEYS = ['@id', 'name', 'url', 'logo', 'telephone', 'email'] as const;

/** Comprueba la forma mínima de cada tipo; devuelve el motivo del fallo o `null`. */
function shapeProblem(obj: JsonObject): string | null {
  switch (obj['@type'] as StructuredType) {
    case 'WebSite':
      return hasStrings(obj, ['name', 'url', 'inLanguage'])
        ? null
        : 'El sitio web no tiene nombre, URL o idioma.';
    case 'Organization':
    case 'LocalBusiness':
      return hasStrings(obj, BUSINESS_KEYS) &&
        isTyped(obj.address, 'PostalAddress') &&
        isAreaServedList(obj.areaServed) &&
        (obj.sameAs === undefined || isStringArray(obj.sameAs))
        ? null
        : 'Faltan datos de la organización.';
    case 'Product': {
      const offer = obj.offers;
      return hasStrings(obj, ['name', 'description', 'sku', 'url']) &&
        isStringArray(obj.image) &&
        isTyped(obj.brand, 'Brand') &&
        isTyped(offer, 'Offer') &&
        typeof offer.price === 'number' &&
        offer.priceCurrency === OFFER_CURRENCY
        ? null
        : 'El producto no tiene la forma esperada (nombre, imagen, marca, SKU y oferta en COP).';
    }
    case 'Service':
      return hasStrings(obj, ['name', 'description', 'url']) &&
        isTyped(obj.provider, 'Organization') &&
        isAreaServedList(obj.areaServed)
        ? null
        : 'El servicio no tiene nombre, descripción, proveedor o área de servicio.';
    case 'FAQPage':
      return Array.isArray(obj.mainEntity) &&
        obj.mainEntity.every(
          (q) =>
            isTyped(q, 'Question') &&
            typeof q.name === 'string' &&
            isTyped(q.acceptedAnswer, 'Answer') &&
            typeof q.acceptedAnswer.text === 'string',
        )
        ? null
        : 'Las preguntas no tienen la forma Question/Answer.';
    case 'BreadcrumbList':
      return Array.isArray(obj.itemListElement) &&
        obj.itemListElement.every(
          (li) =>
            isTyped(li, 'ListItem') &&
            typeof li.position === 'number' &&
            hasStrings(li, ['name', 'item']),
        )
        ? null
        : 'Los elementos no tienen la forma ListItem.';
    case 'Article':
      return hasStrings(obj, ['headline', 'datePublished', 'dateModified', 'url']) &&
        isStringArray(obj.image) &&
        isTyped(obj.author, 'Person')
        ? null
        : 'El artículo no tiene titular, autor, fechas o imagen.';
    default:
      return `Tipo "${String(obj['@type'])}" no soportado.`;
  }
}

/**
 * Interpreta un bloque JSON-LD producido por `toJsonLd` y devuelve la entidad.
 *
 * @throws {DatosEstructuradosError} si el texto no es JSON, no usa el contexto
 *   de schema.org, tiene un `@type` desconocido o no tiene la forma del tipo.
 */
export function fromJsonLd(json: string): StructuredEntity {
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    throw new DatosEstructuradosError('json', 'El texto no es JSON válido.');
  }
  if (!isObject(value)) {
    throw new DatosEstructuradosError('json', 'El JSON-LD debe ser un objeto.');
  }
  if (value['@context'] !== SCHEMA_CONTEXT) {
    throw new DatosEstructuradosError('@context', `Debe ser "${SCHEMA_CONTEXT}".`);
  }
  if (!STRUCTURED_TYPES.includes(value['@type'] as StructuredType)) {
    throw new DatosEstructuradosError('@type', `Tipo "${String(value['@type'])}" no soportado.`);
  }
  const problem = shapeProblem(value);
  if (problem !== null) {
    throw new DatosEstructuradosError(String(value['@type']), problem);
  }
  return value as unknown as StructuredEntity;
}
