#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/47d2ce6b759cfef6972c847bd7286fd47d76f1188df96dc2d6dd4caed068cb4d/contract';
import endContract from '../../snapshots/47d2ce6b759cfef6972c847bd7286fd47d76f1188df96dc2d6dd4caed068cb4d/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/79f52bc7dfa5609f761e5f28fb609ff510b7d64f3828b9ca6eafd889385a9cee/contract';
import startContract from '../../snapshots/79f52bc7dfa5609f761e5f28fb609ff510b7d64f3828b9ca6eafd889385a9cee/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  fn,
  lit,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'question_flashcard_progresses',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('due_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('interval_days', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('lapse_count', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('last_reviewed_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('question_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('review_count', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('status', 'text', {
            notNull: true,
            default: lit('NEW'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('streak', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'question_flashcard_progresses_counters_non_negative_b3b3520a',
            sql`interval_days >= 0 AND streak >= 0 AND review_count >= 0 AND lapse_count >= 0`,
          ),
          checkExpression(
            'question_flashcard_progresses_status_check_70cd59dd',
            sql`"status" IN ('NEW', 'LEARNING', 'MASTERED')`,
          ),
        ],
      }),
      this.addColumn({
        schema: 'public',
        table: 'quiz_sets',
        column: col('flashcard_enabled', 'bool', {
          notNull: true,
          default: lit(false),
          codecRef: { codecId: 'pg/bool@1' },
        }),
      }),
      this.addUnique({
        schema: 'public',
        table: 'question_flashcard_progresses',
        constraint: 'question_flashcard_progresses_question_id_key',
        columns: ['question_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'question_flashcard_progresses',
        index: 'question_flashcard_progresses_due_at_idx_266b4393',
        columns: ['due_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'question_flashcard_progresses',
        index: 'question_flashcard_progresses_status_due_at_idx_4934f71d',
        columns: ['status', 'due_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'quiz_sets',
        index: 'quiz_sets_flashcard_enabled_idx_7595440d',
        columns: ['flashcard_enabled'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'question_flashcard_progresses',
        foreignKey: {
          name: 'question_flashcard_progresses_question_id_fkey',
          columns: ['question_id'],
          references: { schema: 'public', table: 'questions', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
