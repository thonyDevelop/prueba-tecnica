/**
 * Configuración pública del Front.
 *
 * NEXT_PUBLIC_API_URL es la única variable de entorno (D-S2). Next.js la
 * incrusta en el JavaScript del navegador durante el build, así que nunca debe
 * contener secretos. El Front no conoce JWT_SECRET ni envía X-Jwt-Secret: la
 * API firma y valida con su propio secreto (D-S1).
 */
const DEFAULT_API_URL = 'http://localhost:3000';

export const API_URL = (
  process.env.NEXT_PUBLIC_API_URL?.trim() || DEFAULT_API_URL
).replace(/\/+$/, '');
