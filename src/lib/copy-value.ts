/**
 * Normalización del valor que copia el CopyButton.
 *
 * - Teléfonos / WhatsApp: se copia el número en formato internacional sin
 *   espacios ni separadores (`+57 310 884 4273` → `+573108844273`), que se pega
 *   limpio en WhatsApp o en el marcador del teléfono.
 * - Correos y cualquier otro texto: se copian tal cual (solo se recortan los
 *   espacios de los extremos).
 *
 * Sin dependencias de DOM para poder probarlo en Node.
 */

/** Solo dígitos, `+` inicial y separadores habituales (espacio, guion, punto, paréntesis). */
const PHONE_LIKE = /^\+?[\d\s\-.()]+$/;

const NON_PHONE_CHARS = /[^\d]/g;

/** `true` si el texto parece un número de teléfono (y no un correo u otro texto). */
export function isPhoneLike(valor: string): boolean {
  const limpio = valor.trim();
  return PHONE_LIKE.test(limpio) && limpio.replace(NON_PHONE_CHARS, '').length >= 7;
}

/**
 * Devuelve el texto que debe quedar en el portapapeles.
 *
 * @param valor Texto tal como se muestra (p. ej. `+57 310 884 4273`).
 */
export function normalizeCopyValue(valor: string): string {
  const limpio = valor.trim();
  if (!isPhoneLike(limpio)) return limpio;
  const digitos = limpio.replace(NON_PHONE_CHARS, '');
  return `${limpio.startsWith('+') ? '+' : ''}${digitos}`;
}

/** Nombre accesible del botón: «Copiar correo de ventas». */
export function copyButtonLabel(etiqueta: string): string {
  return `Copiar ${etiqueta.trim()}`;
}
