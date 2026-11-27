/**
 * Carga inicial del catálogo desde la línea de comandos (HU-01, decisión D-A3).
 *
 *   npm run db:load                 → usa CSV_PATH (por defecto ../data/productos.csv)
 *   npm run db:load -- <ruta.csv>   → usa otro archivo
 *
 * Termina con código 0 si la carga fue exitosa y con código 1 si falló. No
 * imprime credenciales, hashes ni la cadena de conexión.
 */
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { LoadCliModule } from './load-cli.module';
import { ImportFailedError } from '../import/import.errors';
import { ImportService, ImportSummary } from '../import/import.service';

async function main(): Promise<number> {
  const app = await NestFactory.createApplicationContext(LoadCliModule, {
    logger: ['error', 'warn'],
  });
  try {
    const argPath = process.argv[2];
    const filePath = resolve(
      argPath ?? app.get(ConfigService).getOrThrow<string>('CSV_PATH'),
    );
    console.log(`Archivo: ${filePath}`);
    if (!existsSync(filePath)) {
      console.error('ERROR: el archivo no existe o no es accesible.');
      return 1;
    }

    const summary = await app.get(ImportService).importFile(filePath);
    printSummary(summary);
    return 0;
  } catch (error) {
    if (error instanceof ImportFailedError) {
      console.error(`ERROR: ${error.message}`);
    } else {
      // Error inesperado: se informa el mensaje, pero no el stack ni los parámetros SQL.
      console.error(
        `ERROR inesperado: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
    console.error(
      'La carga falló y se revirtieron todos los cambios. La ejecución quedó registrada en import_runs sin finished_at.',
    );
    return 1;
  } finally {
    await app.close();
  }
}

function printSummary(s: ImportSummary): void {
  const lines = [
    '',
    `Carga #${s.runId} completada (${s.startedAt} → ${s.finishedAt})`,
    `SHA-256: ${s.fileSha256}`,
    s.alreadyProcessed
      ? 'Este archivo ya se había cargado antes: no se duplicó información.'
      : 'Primera carga exitosa de este archivo.',
    '',
    `Filas leídas:    ${s.totalRows}`,
    `  aceptadas:     ${s.rows.accepted}`,
    `  duplicadas:    ${s.rows.duplicate}`,
    `  reemplazadas:  ${s.rows.superseded}  (UPC repetido; se conservó el UpdatedDate más reciente)`,
    `  rechazadas:    ${s.rows.rejected}`,
    `Filas registradas en import_rows: ${s.importRows.registered} nuevas, ${s.importRows.alreadyRegistered} ya registradas`,
    '',
    `Categorías:      ${s.categories.created} creadas, ${s.categories.total} en total`,
    `Subcategorías:   ${s.subcategories.created} creadas, ${s.subcategories.total} en total`,
    `Productos:       ${s.products.created} creados, ${s.products.skippedAlreadyImported} ya importados antes, ${s.products.skippedExistingInCatalog} ya existían en el catálogo, ${s.products.total} en total`,
    `UPC en ledger:   ${s.ledger.registered} registrados, ${s.ledger.total} en total`,
    `Usuarios:        ${s.users.created} creados, ${s.users.total} en total`,
  ];

  if (s.rejected.length) {
    lines.push('', 'Rechazadas:');
    for (const r of s.rejected) {
      lines.push(
        `  línea ${r.line} (Id ${r.sourceId || '-'}): ${r.reasons.join(', ')}`,
      );
    }
  }
  if (s.warnings.length) {
    lines.push('', 'Advertencias (fila aceptada):');
    for (const w of s.warnings) {
      lines.push(
        `  línea ${w.line} (Id ${w.sourceId || '-'}): ${w.warnings.join(', ')}`,
      );
    }
  }
  if (s.duplicates.length || s.superseded.length) {
    lines.push('', 'Duplicados por UPC:');
    for (const d of s.duplicates) {
      lines.push(
        `  línea ${d.line} (Id ${d.sourceId}): copia idéntica de la línea ${d.keptLine}`,
      );
    }
    for (const d of s.superseded) {
      lines.push(
        `  línea ${d.line} (Id ${d.sourceId}): reemplazada por la línea ${d.keptLine}`,
      );
    }
  }
  console.log(lines.join('\n'));
}

main()
  .then((code) => {
    process.exitCode = code;
  })
  .catch((error: unknown) => {
    Logger.error(
      error instanceof Error ? error.message : String(error),
      'db:load',
    );
    process.exitCode = 1;
  });
