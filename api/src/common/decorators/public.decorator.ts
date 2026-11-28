import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/**
 * Marca una ruta como pública: el guard JWT global no la protege.
 * Rutas públicas: GET /auth/login y POST /load por contrato del enunciado (§9),
 * y GET /health (HU-E2). Cualquier otra ruta exige token por defecto.
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
