/**
 * Enlaces y Mensajes_Prellenados del Boton_WhatsApp.
 *
 * Funciones puras, sin I/O, para que el Boton_WhatsApp flotante, los CTA de
 * WhatsApp y la Ficha_Producto construyan el enlace de la misma forma.
 *
 * Requisitos: 7.4, 12.2, 12.3
 */

import { site, whatsappDefaultMessage, whatsappMessages, type BusinessLineId } from '../config/site';

/** Origen de los enlaces de WhatsApp (Req. 12.2). */
export const WHATSAPP_BASE_URL = 'https://wa.me/';

/** Contexto de página que determina el Mensaje_Prellenado. */
export type WhatsAppContext =
  /** Página_Comercial de una línea de negocio. */
  | { tipo: 'linea'; linea: BusinessLineId }
  /** Ficha_Producto de un Producto_Hardware o Combo_POS. */
  | {
      tipo: 'producto';
      /** Nombre visible del producto. */
      nombre: string;
      /** Ruta (`/hardware-pos/<slug>`) o URL absoluta de la Ficha_Producto. */
      url: string;
    }
  /** Cualquier otra página (inicio, blog, contacto, legales). */
  | { tipo: 'general' };

/**
 * Construye `https://wa.me/<número>?text=<mensaje codificado>` con el número
 * comercial de `site.ts`. El mensaje se codifica con `encodeURIComponent`, de
 * modo que `URLSearchParams#get('text')` devuelve el mensaje original.
 */
export function buildWhatsAppLink(mensaje: string, numero: string = site.whatsapp.numero): string {
  const digitos = numero.replace(/\D/g, '');
  if (digitos.length === 0) {
    throw new Error('El número de WhatsApp debe contener dígitos.');
  }
  return `${WHATSAPP_BASE_URL}${digitos}?text=${encodeURIComponent(mensaje)}`;
}

/**
 * Convierte una ruta o URL de la Ficha_Producto en una URL absoluta del
 * Sitio_Web, sin parámetros de consulta ni fragmento.
 */
function absoluteProductUrl(url: string): string {
  const absoluta = new URL(url, `${site.url}/`);
  absoluta.search = '';
  absoluta.hash = '';
  return absoluta.href;
}

/**
 * Devuelve el Mensaje_Prellenado del contexto (Req. 12.3):
 * - Línea de negocio: el mensaje definido en `site.ts`.
 * - Ficha_Producto: incluye el nombre del producto y la URL de la ficha (Req. 7.4).
 * - Otras páginas: el mensaje general.
 */
export function getPrefilledMessage(contexto: WhatsAppContext): string {
  switch (contexto.tipo) {
    case 'linea':
      return whatsappMessages[contexto.linea];
    case 'producto': {
      const nombre = contexto.nombre.trim().replace(/\s+/g, ' ');
      const url = absoluteProductUrl(contexto.url);
      return `Hola ${site.nombre}, quiero cotizar el producto "${nombre}": ${url}`;
    }
    case 'general':
      return whatsappDefaultMessage;
  }
}

/** Atajo: enlace de WhatsApp con el Mensaje_Prellenado del contexto. */
export function buildWhatsAppLinkFor(contexto: WhatsAppContext): string {
  return buildWhatsAppLink(getPrefilledMessage(contexto));
}
