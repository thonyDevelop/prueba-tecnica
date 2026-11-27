/** Utilidades para las pruebas HTTP (supertest expone el body como any). */
import { createHmac } from 'node:crypto';
import type request from 'supertest';

export function bodyOf(res: request.Response): Record<string, unknown> {
  return res.body as Record<string, unknown>;
}

export function messageOf(res: request.Response): unknown {
  return bodyOf(res).message;
}

export function b64url(value: object): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

/** Firma un JWT HS256 a mano, para fabricar tokens maliciosos. */
export function signHs256(payload: object, secret: string): string {
  const unsigned = `${b64url({ alg: 'HS256', typ: 'JWT' })}.${b64url(payload)}`;
  const signature = createHmac('sha256', secret)
    .update(unsigned)
    .digest('base64url');
  return `${unsigned}.${signature}`;
}

export function payloadOf(token: string): Record<string, unknown> {
  return JSON.parse(
    Buffer.from(token.split('.')[1], 'base64url').toString(),
  ) as Record<string, unknown>;
}

/** Claves exactas del formato uniforme de error (AllExceptionsFilter). */
export const ERROR_KEYS = [
  'error',
  'errorId',
  'message',
  'path',
  'statusCode',
  'timestamp',
];
