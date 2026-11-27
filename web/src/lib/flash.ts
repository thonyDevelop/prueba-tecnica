/**
 * Mensaje de confirmación que sobrevive a una navegación del cliente (por
 * ejemplo, "Producto creado" al volver al listado). Vive en memoria: no se
 * guarda en el navegador y desaparece al recargar.
 */
export interface FlashMessage {
  tone: 'success' | 'warning';
  message: string;
}

let pending: FlashMessage | null = null;

export function setFlash(flash: FlashMessage): void {
  pending = flash;
}

export function peekFlash(): FlashMessage | null {
  return pending;
}

export function clearFlash(): void {
  pending = null;
}
