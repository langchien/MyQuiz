#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/5d560e3874512b4633c948bdb8fb9a77a6422f45fea310f5fcde2d25d4798c4c/contract';
import startContract from '../../snapshots/5d560e3874512b4633c948bdb8fb9a77a6422f45fea310f5fcde2d25d4798c4c/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/d9cd9bc01a4354ce41a3b39441fbff07413fde8a5868fc047df7c36237b342f9/contract';
import endContract from '../../snapshots/d9cd9bc01a4354ce41a3b39441fbff07413fde8a5868fc047df7c36237b342f9/contract.json' with { type: 'json' };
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
import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';

const rawDb = postgres({ contract: contractFromJson<End>(endContract) });

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'mistake_records',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('first_wrong_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('last_wrong_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('question_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('resolved_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('resolved_reason', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('ACTIVE'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('wrong_count', 'int4', {
            notNull: true,
            default: lit(1),
            codecRef: { codecId: 'pg/int4@1' },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'mistake_records_resolved_reason_check_d8ce4668',
            sql`"resolved_reason" IN ('AUTO_CORRECT', 'MANUAL')`,
          ),
          checkExpression(
            'mistake_records_status_check_5ba0840a',
            sql`"status" IN ('ACTIVE', 'RESOLVED')`,
          ),
          checkExpression(
            'mistake_records_status_consistency_44cc89de',
            sql`(status = 'ACTIVE' AND resolved_at IS NULL AND resolved_reason IS NULL) OR (status = 'RESOLVED' AND resolved_at IS NOT NULL AND resolved_reason IS NOT NULL)`,
          ),
          checkExpression('mistake_records_wrong_count_positive_d5d542ee', sql`wrong_count >= 1`),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'mistake_records',
        constraint: 'mistake_records_question_id_key',
        columns: ['question_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'mistake_records',
        index: 'mistake_records_status_last_wrong_at_idx_5eb6c0aa',
        columns: ['status', { name: 'last_wrong_at', direction: 'desc' }],
      }),
      this.createIndex({
        schema: 'public',
        table: 'mistake_records',
        index: 'mistake_records_status_wrong_count_last_wrong_at_idx_8c051625',
        columns: [
          'status',
          { name: 'wrong_count', direction: 'desc' },
          { name: 'last_wrong_at', direction: 'desc' },
        ],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'mistake_records',
        foreignKey: {
          name: 'mistake_records_question_id_fkey',
          columns: ['question_id'],
          references: { schema: 'public', table: 'questions', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      // Approved raw SQL inside dataTransform because the Prisma 8 Postgres SQL builder
      // does not yet support INSERT ... SELECT (prisma/orm#30488), CTEs (WITH), or DISTINCT ON.
      this.dataTransform(this.endContract, 'backfill-mistake-records', {
        check: () =>
          rawDb.raw.sql`
            SELECT aa.question_id AS id
            FROM public.attempt_answers aa
            INNER JOIN public.questions q ON q.id = aa.question_id
            WHERE aa.is_correct = false
              AND NOT EXISTS (
                SELECT 1
                FROM public.mistake_records mr
                WHERE mr.question_id = aa.question_id
              )
            LIMIT 1
          `.returnsRow({ id: 'pg/uuid@1' }),
        run: () =>
          rawDb.raw.sql`
            WITH valid_answers AS (
              SELECT
                aa.id,
                aa.question_id,
                aa.is_correct,
                aa.used_hint,
                aa.answered_at
              FROM public.attempt_answers aa
              INNER JOIN public.questions q ON q.id = aa.question_id
            ),
            wrong_stats AS (
              SELECT
                question_id,
                COUNT(*)::int4 AS wrong_count,
                MIN(answered_at) AS first_wrong_at,
                MAX(answered_at) AS last_wrong_at
              FROM valid_answers
              WHERE is_correct = false
              GROUP BY question_id
            ),
            latest_wrong AS (
              SELECT DISTINCT ON (question_id)
                question_id,
                answered_at AS last_wrong_at,
                id AS last_wrong_id
              FROM valid_answers
              WHERE is_correct = false
              ORDER BY question_id, answered_at DESC, id DESC
            ),
            resolved_after_last_wrong AS (
              SELECT
                va.question_id,
                MIN(va.answered_at) AS resolved_at
              FROM valid_answers va
              INNER JOIN latest_wrong lw ON lw.question_id = va.question_id
              WHERE va.is_correct = true
                AND va.used_hint = false
                AND (
                  va.answered_at > lw.last_wrong_at
                  OR (va.answered_at = lw.last_wrong_at AND va.id > lw.last_wrong_id)
                )
              GROUP BY va.question_id
            )
            INSERT INTO public.mistake_records (
              id,
              question_id,
              status,
              wrong_count,
              first_wrong_at,
              last_wrong_at,
              resolved_at,
              resolved_reason,
              created_at,
              updated_at
            )
            SELECT
              gen_random_uuid(),
              ws.question_id,
              CASE WHEN r.resolved_at IS NOT NULL THEN 'RESOLVED' ELSE 'ACTIVE' END,
              ws.wrong_count,
              ws.first_wrong_at,
              ws.last_wrong_at,
              r.resolved_at,
              CASE WHEN r.resolved_at IS NOT NULL THEN 'AUTO_CORRECT' ELSE NULL END,
              ws.first_wrong_at,
              COALESCE(r.resolved_at, ws.last_wrong_at)
            FROM wrong_stats ws
            LEFT JOIN resolved_after_last_wrong r ON r.question_id = ws.question_id
            ON CONFLICT (question_id) DO NOTHING
          `.affectedCount(),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
