import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Esquema inicial del catálogo UPC (Etapa 2).
 * Diseño: ia/planes/03-plan-implementacion.md · Decisiones: ia/planes/02-matriz-decisiones.md
 *
 * Las tablas se crean en orden de dependencias y se eliminan en orden inverso.
 * El SQL equivale al que genera TypeORM a partir de las entidades (se comprueba
 * con `npm run db:migration:generate`, que no debe detectar cambios).
 */
export class InitialSchema1795810141792 implements MigrationInterface {
  name = 'InitialSchema1795810141792';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // ---------- Catálogo: Categoría 1:N SubCategoría 1:N Producto ----------
    await queryRunner.query(`
      CREATE TABLE "categories" (
        "code" character varying(20)  NOT NULL,
        "name" character varying(100),
        CONSTRAINT "pk_categories" PRIMARY KEY ("code")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "subcategories" (
        "code"          character varying(30)  NOT NULL,
        "category_code" character varying(20)  NOT NULL,
        "name"          character varying(100),
        CONSTRAINT "pk_subcategories" PRIMARY KEY ("code"),
        -- Destino de la FK compuesta de products (pertenencia subcategoría → categoría)
        CONSTRAINT "uq_subcategories_category_code" UNIQUE ("category_code", "code"),
        CONSTRAINT "fk_subcategories_category" FOREIGN KEY ("category_code")
          REFERENCES "categories" ("code") ON DELETE RESTRICT ON UPDATE NO ACTION
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "products" (
        "id"               SERIAL                   NOT NULL,
        "source_id"        integer,
        "upc_code"         character varying(12)    NOT NULL,
        "upc_description"  character varying(255),
        "category_code"    character varying(20)    NOT NULL,
        "subcategory_code" character varying(30)    NOT NULL,
        "date_added"       TIMESTAMP WITH TIME ZONE NOT NULL,
        "updated_date"     TIMESTAMP WITH TIME ZONE NOT NULL,
        "added_by"         character varying(100)   NOT NULL,
        "modified_by"      character varying(100)   NOT NULL,
        CONSTRAINT "pk_products" PRIMARY KEY ("id"),
        CONSTRAINT "uq_products_upc_code" UNIQUE ("upc_code"),
        CONSTRAINT "ck_products_upc_code_format" CHECK ("upc_code" ~ '^[0-9]{12}$'),
        CONSTRAINT "fk_products_subcategory" FOREIGN KEY ("category_code", "subcategory_code")
          REFERENCES "subcategories" ("category_code", "code") ON DELETE RESTRICT ON UPDATE NO ACTION
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "ix_products_category_subcategory"
        ON "products" ("category_code", "subcategory_code")
    `);

    // ---------- Usuarios ----------
    await queryRunner.query(`
      CREATE TABLE "users" (
        "id"            SERIAL                 NOT NULL,
        "username"      character varying(150) NOT NULL,
        "password_hash" character varying(100) NOT NULL,
        "role"          character varying(20)  NOT NULL,
        CONSTRAINT "pk_users" PRIMARY KEY ("id"),
        CONSTRAINT "uq_users_username" UNIQUE ("username"),
        CONSTRAINT "ck_users_role" CHECK ("role" IN ('admin', 'manager'))
      )
    `);

    // ---------- Trazabilidad de la carga del CSV ----------
    await queryRunner.query(`
      CREATE TABLE "import_runs" (
        "id"          SERIAL                   NOT NULL,
        "file_sha256" character(64)            NOT NULL,
        "started_at"  TIMESTAMP WITH TIME ZONE NOT NULL,
        "finished_at" TIMESTAMP WITH TIME ZONE,
        "summary"     jsonb,
        CONSTRAINT "pk_import_runs" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "import_rows" (
        "id"           SERIAL        NOT NULL,
        "file_sha256"  character(64) NOT NULL,
        "line_number"  integer       NOT NULL,
        "raw_line"     text          NOT NULL,
        "status"       character varying(20) NOT NULL,
        "reasons"      text array    NOT NULL DEFAULT '{}',
        "warnings"     text array    NOT NULL DEFAULT '{}',
        "first_run_id" integer       NOT NULL,
        CONSTRAINT "pk_import_rows" PRIMARY KEY ("id"),
        CONSTRAINT "uq_import_rows_file_line" UNIQUE ("file_sha256", "line_number"),
        CONSTRAINT "ck_import_rows_status"
          CHECK ("status" IN ('accepted', 'duplicate', 'superseded', 'rejected')),
        CONSTRAINT "fk_import_rows_first_run" FOREIGN KEY ("first_run_id")
          REFERENCES "import_runs" ("id") ON DELETE RESTRICT ON UPDATE NO ACTION
      )
    `);

    // Sin FK a products: debe sobrevivir al borrado de un producto (D-I11).
    await queryRunner.query(`
      CREATE TABLE "import_ledger" (
        "upc_code"          character varying(12)    NOT NULL,
        "first_imported_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        CONSTRAINT "pk_import_ledger" PRIMARY KEY ("upc_code")
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Orden inverso de dependencias; DROP TABLE elimina también índices y FKs propias.
    await queryRunner.query(`DROP TABLE "import_ledger"`);
    await queryRunner.query(`DROP TABLE "import_rows"`);
    await queryRunner.query(`DROP TABLE "import_runs"`);
    await queryRunner.query(`DROP TABLE "users"`);
    await queryRunner.query(`DROP TABLE "products"`);
    await queryRunner.query(`DROP TABLE "subcategories"`);
    await queryRunner.query(`DROP TABLE "categories"`);
  }
}
