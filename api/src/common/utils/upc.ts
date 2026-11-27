/** Formato de UPC aceptado: exactamente 12 dígitos (decisión D-U1). */
export const UPC_PATTERN = /^\d{12}$/;

export function isValidUpcFormat(value: string): boolean {
  return UPC_PATTERN.test(value);
}

/**
 * Comprueba el dígito verificador UPC-A. El enunciado no lo exige, así que
 * se usa solo para emitir una advertencia, no para rechazar (decisión D-I9).
 */
export function hasValidUpcCheckDigit(upc: string): boolean {
  if (!isValidUpcFormat(upc)) return false;
  const d = [...upc].map(Number);
  const sum =
    3 * (d[0] + d[2] + d[4] + d[6] + d[8] + d[10]) +
    (d[1] + d[3] + d[5] + d[7] + d[9]);
  return (10 - (sum % 10)) % 10 === d[11];
}
