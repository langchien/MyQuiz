#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/5d560e3874512b4633c948bdb8fb9a77a6422f45fea310f5fcde2d25d4798c4c/contract';
import endContract from '../../snapshots/5d560e3874512b4633c948bdb8fb9a77a6422f45fea310f5fcde2d25d4798c4c/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/b639d18f6a60373e4e66d1e25ebcb65e2bc460c9682d8f5ef7890f8df652695d/contract';
import startContract from '../../snapshots/b639d18f6a60373e4e66d1e25ebcb65e2bc460c9682d8f5ef7890f8df652695d/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, primaryKey, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'quiz_set_tags',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('quiz_set_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('tag_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['quiz_set_id', 'tag_id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'tags',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('normalized_name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addUnique({
        schema: 'public',
        table: 'tags',
        constraint: 'tags_normalized_name_key',
        columns: ['normalized_name'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'quiz_set_tags',
        index: 'quiz_set_tags_quiz_set_id_idx_d5519c81',
        columns: ['quiz_set_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'quiz_set_tags',
        index: 'quiz_set_tags_tag_id_idx_94b47830',
        columns: ['tag_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'tags',
        index: 'tags_name_idx_ce87e6ba',
        columns: ['name'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'quiz_set_tags',
        foreignKey: {
          name: 'quiz_set_tags_quiz_set_id_fkey',
          columns: ['quiz_set_id'],
          references: { schema: 'public', table: 'quiz_sets', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'quiz_set_tags',
        foreignKey: {
          name: 'quiz_set_tags_tag_id_fkey',
          columns: ['tag_id'],
          references: { schema: 'public', table: 'tags', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
