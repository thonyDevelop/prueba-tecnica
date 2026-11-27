import { registerDecorator, ValidationOptions } from 'class-validator';
import { parseIsoUtc } from '../utils/iso-date';

/**
 * Valida una fecha con formato YYYY-MM-DDTHH:mm:ssZ que además exista en el
 * calendario (rechaza 2026-02-30). Es la misma regla que aplica la carga del CSV.
 */
export function IsIsoUtcDate(options?: ValidationOptions): PropertyDecorator {
  return (target: object, propertyName: string | symbol) =>
    registerDecorator({
      name: 'isIsoUtcDate',
      target: target.constructor,
      propertyName: String(propertyName),
      options: {
        message: `${String(propertyName)} debe tener el formato YYYY-MM-DDTHH:mm:ssZ (UTC) y ser una fecha válida`,
        ...options,
      },
      validator: {
        validate: (value: unknown) =>
          typeof value === 'string' && parseIsoUtc(value) !== null,
      },
    });
}
