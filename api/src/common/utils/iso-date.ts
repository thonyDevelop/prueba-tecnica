/**
 * Formatea una fecha como UTC ISO 8601 sin milisegundos: YYYY-MM-DDTHH:mm:ssZ
 * (formato exigido por el enunciado, §4).
 */
export function toIsoUtc(date: Date): string {
  return date.toISOString().replace(/\.\d{3}Z$/, 'Z');
}
