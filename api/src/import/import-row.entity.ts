import {
  Check,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { ImportRun } from './import-run.entity';

/** Resultado de cada fila del CSV (decisiones D-I1, D-I4, D-I5, D-I6). */
export const IMPORT_ROW_STATUSES = [
  'accepted',
  'duplicate',
  'superseded',
  'rejected',
] as const;

export type ImportRowStatus = (typeof IMPORT_ROW_STATUSES)[number];

/**
 * Copia en crudo de **todas** las filas del CSV, incluidas las rechazadas, con su
 * estado y sus motivos. Así no se pierde ningún registro de la fuente oficial
 * (HU-01 #3).
 *
 * UNIQUE (file_sha256, line_number) hace que volver a cargar el mismo archivo no
 * duplique filas (decisión D-I10). `first_run_id` indica en qué ejecución se
 * registró la fila por primera vez.
 */
@Entity({ name: 'import_rows' })
@Unique('uq_import_rows_file_line', ['fileSha256', 'lineNumber'])
@Check(
  'ck_import_rows_status',
  `"status" IN ('accepted', 'duplicate', 'superseded', 'rejected')`,
)
export class ImportRow {
  @PrimaryGeneratedColumn({ primaryKeyConstraintName: 'pk_import_rows' })
  id!: number;

  @Column({ name: 'file_sha256', type: 'char', length: 64 })
  fileSha256!: string;

  @Column({ name: 'line_number', type: 'integer' })
  lineNumber!: number;

  @Column({ name: 'raw_line', type: 'text' })
  rawLine!: string;

  @Column({ type: 'varchar', length: 20 })
  status!: ImportRowStatus;

  @Column({ type: 'text', array: true, default: () => `'{}'` })
  reasons!: string[];

  @Column({ type: 'text', array: true, default: () => `'{}'` })
  warnings!: string[];

  @Column({ name: 'first_run_id', type: 'integer' })
  firstRunId!: number;

  @ManyToOne(() => ImportRun, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'first_run_id',
    foreignKeyConstraintName: 'fk_import_rows_first_run',
  })
  firstRun!: ImportRun;
}
