#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/a7b8e0e104ec40e8c00ef7de92453d2b0ba220595758805eca806021312f5434/contract';
import endContract from '../../snapshots/a7b8e0e104ec40e8c00ef7de92453d2b0ba220595758805eca806021312f5434/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/d9cd9bc01a4354ce41a3b39441fbff07413fde8a5868fc047df7c36237b342f9/contract';
import startContract from '../../snapshots/d9cd9bc01a4354ce41a3b39441fbff07413fde8a5868fc047df7c36237b342f9/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropCheckConstraint({
        schema: 'public',
        table: 'questions',
        constraint: 'questions_type_check_d535d7f2',
      }),
      this.addColumn({
        schema: 'public',
        table: 'questions',
        column: col('case_sensitive', 'bool', {
          notNull: true,
          default: lit(false),
          codecRef: { codecId: 'pg/bool@1' },
        }),
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'questions',
        constraint: 'questions_type_check_715ede39',
        expression: sql`"type" IN ('SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'FILL_BLANK', 'TRUE_FALSE')`,
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
