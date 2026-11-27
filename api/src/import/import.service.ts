import { Injectable, Logger } from '@nestjs/common';
import { hash } from 'bcryptjs';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { DataSource, EntityManager, In } from 'typeorm';
import { Category } from '../catalog/category.entity';
import { Subcategory } from '../catalog/subcategory.entity';
import { toIsoUtc } from '../common/utils/iso-date';
import { Product } from '../products/product.entity';
import { User } from '../users/user.entity';
import { readCatalogCsv } from './csv-reader';
import { ImportLedger } from './import-ledger.entity';
import { ImportPlan, planImport } from './import-planner';
import { ImportRow } from './import-row.entity';
import { ImportRun } from './import-run.entity';
import { ImportFailedError } from './import.errors';
import { BCRYPT_COST, INITIAL_USERS } from './initial-users';

/** Clave del advisory lock que impide que dos cargas corran a la vez. */
const IMPORT_LOCK_KEY = 4_120_260_001;

export interface ImportSummary {
  runId: number;
  file: string;
  fileSha256: string;
  /** true si este mismo archivo (mismo SHA-256) ya se había cargado con éxito. */
  alreadyProcessed: boolean;
  startedAt: string;
  finishedAt: string;
  totalRows: number;
  rows: {
    accepted: number;
    duplicate: number;
    superseded: number;
    rejected: number;
  };
  categories: { created: number; total: number };
  subcategories: { created: number; total: number };
  products: {
    created: number;
    /** UPC que ya se habían importado antes (están en import_ledger). */
    skippedAlreadyImported: number;
    /** UPC que ya existían en el catálogo, por ejemplo creados desde el CRUD. */
    skippedExistingInCatalog: number;
    total: number;
  };
  /** UPC válidos registrados en import_ledger (procesados al menos una vez). */
  ledger: { registered: number; total: number };
  users: { created: number; total: number };
  importRows: { registered: number; alreadyRegistered: number };
  rejected: { line: number; sourceId: string; reasons: string[] }[];
  warnings: { line: number; sourceId: string; warnings: string[] }[];
  duplicates: { line: number; sourceId: string; keptLine: number }[];
  superseded: { line: number; sourceId: string; keptLine: number }[];
}

/**
 * Carga inicial del catálogo desde el CSV (HU-01).
 *
 * Flujo:
 * 1. Leer el archivo y calcular su SHA-256.
 * 2. Parsear (csv-reader).
 * 3. Dentro de UNA transacción, con un advisory lock:
 *    - planificar contra las subcategorías existentes (import-planner);
 *    - registrar la ejecución, las categorías, las subcategorías, los productos
 *      nuevos, el ledger, las filas originales y los usuarios.
 * 4. Si algo falla, se hace ROLLBACK de todo y la ejecución fallida se registra
 *    aparte, sin datos de negocio.
 *
 * Idempotencia (D-I10, D-I11): todos los INSERT son `ON CONFLICT DO NOTHING`.
 * Un producto solo se inserta si su UPC no está en import_ledger ni en
 * products, así que una recarga no pisa ediciones del CRUD ni recrea productos
 * eliminados.
 */
@Injectable()
export class ImportService {
  private readonly logger = new Logger(ImportService.name);

  constructor(private readonly dataSource: DataSource) {}

  async importFile(filePath: string): Promise<ImportSummary> {
    const content = await this.readSource(filePath);
    const fileSha256 = createHash('sha256').update(content).digest('hex');
    const startedAt = new Date();

    try {
      const sourceRows = readCatalogCsv(content.toString('utf8'));
      return await this.dataSource.transaction((manager) =>
        this.persist(manager, {
          file: basename(filePath),
          fileSha256,
          startedAt,
          sourceRows,
        }),
      );
    } catch (error) {
      await this.recordFailedRun(fileSha256, startedAt, error);
      throw error;
    }
  }

  private async readSource(filePath: string): Promise<Buffer> {
    try {
      return await readFile(filePath);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      throw new ImportFailedError(
        code === 'ENOENT'
          ? 'No se encontró el archivo CSV configurado'
          : `No se pudo leer el archivo CSV (${code ?? 'error desconocido'})`,
      );
    }
  }

  private async persist(
    manager: EntityManager,
    input: {
      file: string;
      fileSha256: string;
      startedAt: Date;
      sourceRows: ReturnType<typeof readCatalogCsv>;
    },
  ): Promise<ImportSummary> {
    await manager.query('SELECT pg_advisory_xact_lock($1)', [IMPORT_LOCK_KEY]);

    const alreadyProcessed = await manager
      .getRepository(ImportRun)
      .createQueryBuilder('r')
      .where('r.fileSha256 = :sha AND r.finishedAt IS NOT NULL', {
        sha: input.fileSha256,
      })
      .getExists();

    const existingSubcategories = new Map(
      (await manager.find(Subcategory)).map((s) => [s.code, s.categoryCode]),
    );
    const plan = planImport(input.sourceRows, existingSubcategories);

    const run = await manager.save(
      manager.create(ImportRun, {
        fileSha256: input.fileSha256,
        startedAt: input.startedAt,
        finishedAt: null,
        summary: null,
      }),
    );

    const categoriesCreated = await this.insertIgnore(
      manager,
      Category,
      plan.categoryCodes.map((code) => ({ code, name: null })),
    );
    const subcategoriesCreated = await this.insertIgnore(
      manager,
      Subcategory,
      [...plan.subcategories].map(([code, categoryCode]) => ({
        code,
        categoryCode,
        name: null,
      })),
    );
    const { products: productResult, ledgerRegistered } =
      await this.insertNewProducts(manager, plan);
    const rowsRegistered = await this.insertIgnore(
      manager,
      ImportRow,
      plan.rows.map((r) => ({
        fileSha256: input.fileSha256,
        lineNumber: r.lineNumber,
        rawLine: r.rawLine,
        status: r.status,
        reasons: r.reasons,
        warnings: r.warnings,
        firstRunId: run.id,
      })),
    );
    const usersCreated = await this.insertInitialUsers(manager);

    const finishedAt = new Date();
    const summary: ImportSummary = {
      runId: run.id,
      file: input.file,
      fileSha256: input.fileSha256,
      alreadyProcessed,
      startedAt: toIsoUtc(input.startedAt),
      finishedAt: toIsoUtc(finishedAt),
      totalRows: plan.rows.length,
      rows: {
        accepted: plan.rows.filter((r) => r.status === 'accepted').length,
        duplicate: plan.rows.filter((r) => r.status === 'duplicate').length,
        superseded: plan.rows.filter((r) => r.status === 'superseded').length,
        rejected: plan.rows.filter((r) => r.status === 'rejected').length,
      },
      categories: {
        created: categoriesCreated,
        total: await manager.count(Category),
      },
      subcategories: {
        created: subcategoriesCreated,
        total: await manager.count(Subcategory),
      },
      products: { ...productResult, total: await manager.count(Product) },
      ledger: {
        registered: ledgerRegistered,
        total: await manager.count(ImportLedger),
      },
      users: { created: usersCreated, total: await manager.count(User) },
      importRows: {
        registered: rowsRegistered,
        alreadyRegistered: plan.rows.length - rowsRegistered,
      },
      rejected: plan.rows
        .filter((r) => r.status === 'rejected')
        .map((r) => ({
          line: r.lineNumber,
          sourceId: r.sourceIdText,
          reasons: r.reasons,
        })),
      warnings: plan.rows
        .filter((r) => r.warnings.length > 0)
        .map((r) => ({
          line: r.lineNumber,
          sourceId: r.sourceIdText,
          warnings: r.warnings,
        })),
      duplicates: this.keptRefs(plan, 'duplicate'),
      superseded: this.keptRefs(plan, 'superseded'),
    };

    run.finishedAt = finishedAt;
    run.summary = { ...summary };
    await manager.save(run);
    return summary;
  }

  /**
   * Inserta solo los productos cuyo UPC no esté en import_ledger (ya procesado
   * antes, aunque luego se haya editado o borrado) ni en products (por ejemplo,
   * creado desde el CRUD).
   *
   * Registra en el ledger **todos** los UPC válidos del archivo, incluidos los
   * que no se insertaron porque el producto ya existía. Así, si ese producto se
   * borra después, una recarga no lo vuelve a crear con los datos del CSV
   * (decisión D-I11).
   */
  private async insertNewProducts(
    manager: EntityManager,
    plan: ImportPlan,
  ): Promise<{
    products: Omit<ImportSummary['products'], 'total'>;
    ledgerRegistered: number;
  }> {
    const upcs = plan.products.map((p) => p.upcCode);
    if (upcs.length === 0) {
      return {
        products: {
          created: 0,
          skippedAlreadyImported: 0,
          skippedExistingInCatalog: 0,
        },
        ledgerRegistered: 0,
      };
    }

    const inLedger = new Set(
      (
        await manager.find(ImportLedger, {
          select: { upcCode: true },
          where: { upcCode: In(upcs) },
        })
      ).map((l) => l.upcCode),
    );
    const candidates = plan.products.filter((p) => !inLedger.has(p.upcCode));

    let inserted: { upc_code: string }[] = [];
    if (candidates.length > 0) {
      const result = await manager
        .createQueryBuilder()
        .insert()
        .into(Product)
        .values(candidates)
        .orIgnore()
        .updateEntity(false)
        // Columna como texto: TypeORM 0.3 omite el RETURNING si se pasa ['upc_code'] (nombre de columna en un arreglo).
        .returning('upc_code')
        .execute();
      inserted = result.raw as { upc_code: string }[];
    }

    const now = new Date();
    const ledgerRegistered = await this.insertIgnore(
      manager,
      ImportLedger,
      upcs
        .filter((upc) => !inLedger.has(upc))
        .map((upcCode) => ({ upcCode, firstImportedAt: now })),
    );

    return {
      products: {
        created: inserted.length,
        skippedAlreadyImported: inLedger.size,
        skippedExistingInCatalog: candidates.length - inserted.length,
      },
      ledgerRegistered,
    };
  }

  private async insertInitialUsers(manager: EntityManager): Promise<number> {
    const existing = new Set(
      (
        await manager.find(User, {
          select: { username: true },
          where: { username: In(INITIAL_USERS.map((u) => u.username)) },
        })
      ).map((u) => u.username),
    );
    const missing = INITIAL_USERS.filter((u) => !existing.has(u.username));
    const values = await Promise.all(
      missing.map(async (u) => ({
        username: u.username,
        passwordHash: await hash(u.password, BCRYPT_COST),
        role: u.role,
      })),
    );
    return this.insertIgnore(manager, User, values);
  }

  /** INSERT … ON CONFLICT DO NOTHING; devuelve cuántas filas se insertaron. */
  private async insertIgnore<T extends object>(
    manager: EntityManager,
    entity: new () => T,
    values: object[],
  ): Promise<number> {
    if (values.length === 0) return 0;
    const result = await manager
      .createQueryBuilder()
      .insert()
      .into(entity)
      .values(values)
      .orIgnore()
      .updateEntity(false)
      .returning('1')
      .execute();
    return (result.raw as unknown[]).length;
  }

  private keptRefs(plan: ImportPlan, status: 'duplicate' | 'superseded') {
    return plan.rows
      .filter((r) => r.status === status)
      .map((r) => ({
        line: r.lineNumber,
        sourceId: r.sourceIdText,
        keptLine: r.keptLineNumber!,
      }));
  }

  /**
   * Registra una ejecución fallida fuera de la transacción revertida, sin
   * finished_at, con el motivo del fallo. No toca datos de negocio.
   */
  private async recordFailedRun(
    fileSha256: string,
    startedAt: Date,
    error: unknown,
  ): Promise<void> {
    const reason =
      error instanceof ImportFailedError
        ? error.message
        : 'Error interno durante la carga; se revirtieron todos los cambios';
    try {
      await this.dataSource.getRepository(ImportRun).insert({
        fileSha256,
        startedAt,
        finishedAt: null,
        summary: { status: 'failed', error: reason },
      });
    } catch (recordError) {
      this.logger.error(
        'No se pudo registrar la ejecución fallida',
        recordError instanceof Error ? recordError.stack : String(recordError),
      );
    }
  }
}
