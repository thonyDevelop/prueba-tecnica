import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { JwtModuleOptions } from '@nestjs/jwt';

/** Valor de ejemplo de .env.example; no debe usarse fuera de la evaluación. */
const EXAMPLE_SECRET = 'cambia-este-secreto';

/**
 * Configuración del JWT.
 *
 * - HS256 fijo al firmar y al verificar. `algorithms: ['HS256']` rechaza los
 *   tokens con `alg: none` u otro algoritmo.
 * - Sin `expiresIn`: el enunciado exige que el token no expire (D-S5). La
 *   variable JWT_EXPIRES_IN de .env.example se ignora a propósito.
 * - JWT_SECRET solo se exige aquí, al levantar la API. El CLI db:load no carga
 *   este módulo y no depende del secreto.
 */
export function buildJwtOptions(config: ConfigService): JwtModuleOptions {
  const secret = config.get<string>('JWT_SECRET');
  if (!secret) {
    throw new Error(
      'JWT_SECRET no está definida. Crea el .env con: cp .env.example .env',
    );
  }
  if (secret === EXAMPLE_SECRET) {
    new Logger('Auth').warn(
      'JWT_SECRET usa el valor de ejemplo de .env.example. Cámbialo fuera de la evaluación.',
    );
  }
  return {
    secret,
    signOptions: { algorithm: 'HS256' },
    verifyOptions: { algorithms: ['HS256'] },
  };
}
