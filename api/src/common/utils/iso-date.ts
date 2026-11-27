/** Formato exigido por el enunciado (§4): YYYY-MM-DDTHH:mm:ssZ, siempre en UTC. */
const ISO_UTC_SECONDS = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

/**
 * Formatea una fecha como UTC ISO 8601 sin milisegundos: YYYY-MM-DDTHH:mm:ssZ.
 */
export function toIsoUtc(date: Date): string {
  return date.toISOString().replace(/\.\d{3}Z$/, 'Z');
}

/**
 * Convierte un texto con formato YYYY-MM-DDTHH:mm:ssZ en Date. Devuelve null si
 * el formato es otro o si la fecha no existe.
 *
 * `new Date('2026-02-30T10:00:00Z')` no falla: JavaScript lo "desborda" a
 * 2026-03-02. Por eso, además de la regex, se comprueba la ida y vuelta: la fecha
 * formateada debe ser idéntica al texto recibido (decisión D-U4).
 */
export function parseIsoUtc(value: string): Date | null {
  if (!ISO_UTC_SECONDS.test(value)) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return toIsoUtc(date) === value ? date : null;
}
