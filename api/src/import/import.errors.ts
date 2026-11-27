/**
 * Error esperado de la carga: archivo inexistente, encabezado inválido o CSV
 * mal formado. El mensaje es apto para mostrarse al usuario (no incluye rutas
 * absolutas, SQL ni detalles internos).
 */
export class ImportFailedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ImportFailedError';
  }
}
