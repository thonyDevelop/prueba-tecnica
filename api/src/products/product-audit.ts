import { BadRequestException } from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/jwt-payload';
import { parseIsoUtc } from '../common/utils/iso-date';
import type { Product } from './product.entity';

/**
 * Reglas de los campos de auditoría (HU-02 #7 y decisión D-S11, actualizada en
 * la Etapa 5).
 *
 * - addedBy y modifiedBy siempre son el usuario autenticado, leído de la base
 *   de datos por el guard. Si el body trae otro usuario, se responde 400: nadie
 *   puede registrar una operación a nombre de otro.
 * - dateAdded y updatedDate se aceptan del body, porque el enunciado pide
 *   guardarlas "tal como el usuario las ve en pantalla", con validación ISO UTC
 *   estricta. Si no llegan, se usa la hora del servidor.
 * - Al editar, dateAdded y addedBy no cambian. Si el body los trae con un valor
 *   distinto del guardado, se responde 400.
 */
export interface AuditInput {
  dateAdded?: string;
  updatedDate?: string;
  addedBy?: string;
  modifiedBy?: string;
}

export type AuditFields = Pick<
  Product,
  'dateAdded' | 'updatedDate' | 'addedBy' | 'modifiedBy'
>;

function assertSameUser(
  field: 'addedBy' | 'modifiedBy',
  value: string | undefined,
  expected: string,
): void {
  if (value !== undefined && value !== expected) {
    throw new BadRequestException(
      `${field} debe ser el usuario autenticado (${expected})`,
    );
  }
}

function dateOrNow(value: string | undefined, now: Date): Date {
  // El DTO ya validó el formato; parseIsoUtc no devuelve null aquí.
  return value === undefined ? now : (parseIsoUtc(value) ?? now);
}

export function auditForCreate(
  input: AuditInput,
  user: AuthenticatedUser,
  now = new Date(),
): AuditFields {
  assertSameUser('addedBy', input.addedBy, user.username);
  assertSameUser('modifiedBy', input.modifiedBy, user.username);
  return {
    dateAdded: dateOrNow(input.dateAdded, now),
    updatedDate: dateOrNow(input.updatedDate, now),
    addedBy: user.username,
    modifiedBy: user.username,
  };
}

export function auditForUpdate(
  input: AuditInput,
  existing: Product,
  user: AuthenticatedUser,
  now = new Date(),
): AuditFields {
  if (
    input.dateAdded !== undefined &&
    parseIsoUtc(input.dateAdded)?.getTime() !== existing.dateAdded.getTime()
  ) {
    throw new BadRequestException('dateAdded no se puede modificar');
  }
  if (input.addedBy !== undefined && input.addedBy !== existing.addedBy) {
    throw new BadRequestException('addedBy no se puede modificar');
  }
  assertSameUser('modifiedBy', input.modifiedBy, user.username);
  return {
    dateAdded: existing.dateAdded,
    addedBy: existing.addedBy,
    updatedDate: dateOrNow(input.updatedDate, now),
    modifiedBy: user.username,
  };
}
