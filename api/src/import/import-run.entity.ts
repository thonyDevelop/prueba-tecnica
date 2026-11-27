import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/**
 * Cada ejecución de la carga (CLI o POST /load). Guarda el hash del archivo y el
 * resumen devuelto (decisión D-I12). Una ejecución sin `finishedAt` no terminó.
 */
@Entity({ name: 'import_runs' })
export class ImportRun {
  @PrimaryGeneratedColumn({ primaryKeyConstraintName: 'pk_import_runs' })
  id!: number;

  @Column({ name: 'file_sha256', type: 'char', length: 64 })
  fileSha256!: string;

  @Column({ name: 'started_at', type: 'timestamptz' })
  startedAt!: Date;

  @Column({ name: 'finished_at', type: 'timestamptz', nullable: true })
  finishedAt!: Date | null;

  @Column({ type: 'jsonb', nullable: true })
  summary!: Record<string, unknown> | null;
}
