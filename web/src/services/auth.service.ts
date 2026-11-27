import { apiRequest } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import type { LoginResponse } from '@/types/api';

/**
 * GET /auth/login?username=&password= (§7, §9). El contrato exige las
 * credenciales en la query; buildUrl las codifica. No se envía X-Jwt-Secret
 * (D-S2).
 */
export async function login(
  username: string,
  password: string,
): Promise<string> {
  const data = await apiRequest<LoginResponse | null>('/auth/login', {
    query: { username, password },
  });
  if (typeof data?.accessToken !== 'string' || !data.accessToken) {
    throw new ApiError(502, ['La API no devolvió un token de acceso.']);
  }
  return data.accessToken;
}
