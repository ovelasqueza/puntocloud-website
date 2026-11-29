/**
 * Validación y normalización del número de celular colombiano.
 *
 * Regla (Req. 10.5): un celular válido tiene 10 dígitos y empieza por `3`,
 * con o sin el prefijo internacional `+57`.
 *
 * Tolerancia de escritura: se ignoran los espacios al inicio y al final, y se
 * admite un único espacio o guion entre dígitos (y tras `+57`), por ejemplo
 * `+57 300 123 4567` o `300-123-4567`. Cualquier otra forma (prefijo `57` sin
 * `+`, `0057`, paréntesis, letras, separadores dobles o al inicio) es inválida.
 *
 * El módulo no tiene dependencias de I/O para que cliente y servidor apliquen
 * exactamente la misma regla.
 */

/** Código de país de Colombia en formato E.164. */
export const COLOMBIA_COUNTRY_CODE = '+57';

/**
 * `+57` opcional (con un separador opcional), luego `3` y nueve dígitos más,
 * cada uno precedido opcionalmente por un único espacio o guion.
 */
const CO_MOBILE_PATTERN = /^(?:\+57[ -]?)?(3(?:[ -]?[0-9]){9})$/;

const SEPARATORS = /[ -]/g;

/**
 * Normaliza un celular colombiano a formato E.164 (`+573001234567`).
 *
 * @param input Texto escrito por el Visitante.
 * @returns El número en formato E.164, o `null` si no es un celular válido.
 */
export function normalizePhone(input: string): string | null {
  if (typeof input !== 'string') return null;

  const match = CO_MOBILE_PATTERN.exec(input.trim());
  if (!match?.[1]) return null;

  return `${COLOMBIA_COUNTRY_CODE}${match[1].replace(SEPARATORS, '')}`;
}
