import {
  BadRequestException,
  Injectable,
  NotFoundException,
  PipeTransform,
} from '@nestjs/common';

/** Máximo de una columna SERIAL / INTEGER de PostgreSQL. */
const PG_INTEGER_MAX = 2_147_483_647;

/**
 * Convierte el :id de la ruta en un entero positivo.
 * - Si no es un entero positivo, responde 400.
 * - Si es un entero que no cabe en INTEGER, responde 404: ese registro no puede
 *   existir. Así el valor nunca llega a PostgreSQL, que respondería con un
 *   error interno (500).
 */
@Injectable()
export class ParseIdPipe implements PipeTransform<string, number> {
  constructor(private readonly resource = 'El registro') {}

  transform(value: string): number {
    if (!/^\d+$/.test(value) || Number(value) < 1) {
      throw new BadRequestException(
        'El identificador debe ser un entero positivo',
      );
    }
    const id = Number(value);
    if (id > PG_INTEGER_MAX) {
      throw new NotFoundException(`${this.resource} ${value} no existe`);
    }
    return id;
  }
}
