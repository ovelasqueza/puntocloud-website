/**
 * Saneamiento de los valores de un lead antes de incluirlos en la notificación
 * (Req. 11.10, Property 35).
 *
 * `sanitizeLeadField` elimina etiquetas HTML y caracteres de control, y es
 * idempotente: `sanitizeLeadField(sanitizeLeadField(x)) === sanitizeLeadField(x)`.
 *
 * Para garantizar la idempotencia se repite la limpieza hasta alcanzar un punto
 * fijo. Una sola pasada no basta: quitar una etiqueta o un carácter de control
 * puede unir fragmentos que forman una etiqueta nueva, por ejemplo
 * `"<<b>script>"` → `"<script>"` o `"<\u0000b>"` → `"<b>"`.
 *
 * El texto que no forma una etiqueta se conserva (por ejemplo `"precio < 100"`).
 * No se decodifican entidades HTML: la notificación es texto plano.
 */

export interface SanitizeOptions {
  /**
   * Conserva los saltos de línea (`\n`) para campos de varias líneas, como el
   * mensaje. Los finales `\r\n` y `\r` se normalizan a `\n`. Por defecto `false`:
   * se eliminan todos los caracteres de control, incluidos los saltos de línea.
   */
  multiline?: boolean;
}

/**
 * Etiqueta HTML (de apertura, cierre, comentario, doctype o instrucción de
 * procesamiento): `<` seguido de una letra, `/`, `!` o `?`, hasta el `>` más
 * cercano sin otro `<` ni `>` en medio. Las etiquetas anidadas o fragmentadas
 * se resuelven con las pasadas sucesivas.
 */
const HTML_TAG = /<[/!?a-zA-Z][^<>]*>/g;

/** Caracteres de control C0 (U+0000–U+001F), DEL (U+007F) y C1 (U+0080–U+009F). */
const CONTROL_CHARS = /[\u0000-\u001F\u007F-\u009F]/g;

/** Igual que `CONTROL_CHARS`, pero sin el salto de línea (U+000A). */
const CONTROL_CHARS_EXCEPT_LF = /[\u0000-\u0009\u000B-\u001F\u007F-\u009F]/g;

export function sanitizeLeadField(value: string, options: SanitizeOptions = {}): string {
  const multiline = options.multiline === true;
  const controlChars = multiline ? CONTROL_CHARS_EXCEPT_LF : CONTROL_CHARS;

  let current = multiline ? value.replace(/\r\n?/g, '\n') : value;
  let previous: string;
  do {
    previous = current;
    current = current.replace(controlChars, '').replace(HTML_TAG, '');
  } while (current !== previous);

  // Recortar no puede crear etiquetas ni caracteres de control, así que el
  // resultado sigue siendo un punto fijo de la limpieza.
  return current.trim();
}
