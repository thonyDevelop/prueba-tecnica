import { Check, Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';
import type { Role } from './role';

/**
 * Usuario de la aplicación. El rol se guarda en la misma tabla, restringido por
 * un CHECK: hay solo dos roles fijos y su administración está fuera de alcance (§6).
 * La contraseña se guarda como hash bcrypt, nunca en claro (decisión D-S3).
 */
@Entity({ name: 'users' })
@Unique('uq_users_username', ['username'])
@Check('ck_users_role', `"role" IN ('admin', 'manager')`)
export class User {
  @PrimaryGeneratedColumn({ primaryKeyConstraintName: 'pk_users' })
  id!: number;

  @Column({ type: 'varchar', length: 150 })
  username!: string;

  @Column({ name: 'password_hash', type: 'varchar', length: 100 })
  passwordHash!: string;

  @Column({ type: 'varchar', length: 20 })
  role!: Role;
}
