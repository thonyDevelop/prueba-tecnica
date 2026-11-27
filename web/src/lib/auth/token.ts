/**
 * Lectura de los claims del JWT para la interfaz. Módulo puro.
 *
 * IMPORTANTE: esto NO verifica la firma (el Front no conoce el secreto y no
 * debe conocerlo, D-S2). Los datos solo deciden qué se muestra; la API valida
 * el token y el rol contra la base de datos en cada petición (D-S14). Un token
 * alterado en localStorage solo cambia lo que se dibuja: la API responde 401 y
 * la sesión se descarta.
 */

import type { Role } from '../../types/api';

const ROLES: readonly Role[] = ['admin', 'manager'];

/** Payload que emite la API: { sub, username, role, iat } (api/src/auth/jwt-payload.ts). */
export interface SessionUser {
  id: number;
  username: string;
  role: Role;
}

function decodeSegment(segment: string | undefined): unknown {
  if (!segment || !/^[A-Za-z0-9_-]+$/.test(segment)) return null;
  const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
  try {
    const bytes = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes)) as unknown;
  } catch {
    return null;
  }
}

function isRole(value: unknown): value is Role {
  return (ROLES as readonly unknown[]).includes(value);
}

/** Devuelve el usuario del token, o null si no tiene la forma esperada. */
export function readSessionUser(
  token: string,
  nowMs: number = Date.now(),
): SessionUser | null {
  const parts = token.split('.');
  if (parts.length !== 3 || !parts[2]) return null;

  const header = decodeSegment(parts[0]) as { alg?: unknown } | null;
  if (header?.alg !== 'HS256') return null;

  const payload = decodeSegment(parts[1]);
  if (typeof payload !== 'object' || payload === null) return null;

  const { sub, username, role, exp } = payload as Record<string, unknown>;
  if (typeof sub !== 'number' || !Number.isInteger(sub) || sub <= 0) {
    return null;
  }
  if (typeof username !== 'string' || !username) return null;
  if (!isRole(role)) return null;
  // La API no emite `exp` (D-S5); si un token lo trae y ya venció, se descarta.
  if (typeof exp === 'number' && exp * 1000 <= nowMs) return null;

  return { id: sub, username, role };
}
