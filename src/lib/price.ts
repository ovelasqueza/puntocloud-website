/**
 * Formateador_Precio: precios en pesos colombianos (COP).
 *
 * Formato canónico: símbolo `$`, un espacio, dígitos agrupados de a tres con
 * punto como separador de miles y sin decimales. Ejemplo: `1250000` → `$ 1.250.000`.
 *
 * El agrupamiento se hace a mano en lugar de usar `Intl.NumberFormat('es-CO')`
 * porque la salida de Intl varía entre motores (espacio duro U+00A0, sin
 * separador en números de cuatro cifras), y el formato debe ser exacto para
 * que `parseCOP(formatCOP(x)) === x`.
 *
 * Requirements: 9.1, 9.2, 9.3, 9.4
 */

/** Error lanzado cuando un texto no cumple el formato de precio definido. */
export class FormatoPrecioError extends Error {
  /** Texto que no cumple el formato. */
  readonly texto: string;

  constructor(texto: string) {
    super(
      `Formato de precio inválido: ${JSON.stringify(texto)}. ` +
        'Se esperaba "$ " seguido de dígitos agrupados de a tres con punto como separador de miles (por ejemplo, "$ 1.250.000").',
    );
    this.name = 'FormatoPrecioError';
    this.texto = texto;
  }
}

/**
 * `$ ` + `0`, o un grupo inicial de 1–3 dígitos sin cero a la izquierda
 * seguido de grupos de exactamente 3 dígitos precedidos por punto.
 */
const PRICE_PATTERN = /^\$ (0|[1-9]\d{0,2}(?:\.\d{3})*)$/;

/**
 * Convierte un entero no negativo en pesos colombianos al formato `$ 1.250.000`.
 *
 * @throws {RangeError} si el valor no es un entero seguro no negativo.
 */
export function formatCOP(value: number): string {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(
      `El precio debe ser un entero no negativo en COP; se recibió ${String(value)}.`,
    );
  }

  // `String(-0)` es "0", así que -0 se formatea como "$ 0".
  const digits = String(value);
  const grouped = digits.replace(/\B(?=(\d{3})+$)/g, '.');
  return `$ ${grouped}`;
}

/**
 * Interpreta un texto con el formato exacto de `formatCOP` y devuelve el entero.
 *
 * @throws {FormatoPrecioError} si el texto no cumple el formato o excede el
 *   rango de enteros seguros.
 */
export function parseCOP(text: string): number {
  const match = typeof text === 'string' ? PRICE_PATTERN.exec(text) : null;
  if (!match) {
    throw new FormatoPrecioError(String(text));
  }

  const value = Number(match[1]!.replaceAll('.', ''));
  if (!Number.isSafeInteger(value)) {
    throw new FormatoPrecioError(text);
  }
  return value;
}
