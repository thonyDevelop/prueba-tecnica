import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/**
 * Marca una ruta como pública: el guard JWT global no la protege.
 * Solo dos rutas son públicas por contrato del enunciado: GET /auth/login y
 * POST /load (§9). Cualquier otra ruta exige token por defecto.
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
