#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/b639d18f6a60373e4e66d1e25ebcb65e2bc460c9682d8f5ef7890f8df652695d/contract';
import endContract from '../../snapshots/b639d18f6a60373e4e66d1e25ebcb65e2bc460c9682d8f5ef7890f8df652695d/contract.json' with { type: 'json' };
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

export default class M extends Migration<never, End> {
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createSchema({ schema: 'public' }),
      this.createTable({
        schema: 'public',
        table: 'attempt_answers',
        columns: [
          col('answered_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('attempt_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('is_correct', 'bool', { notNull: true, codecRef: { codecId: 'pg/bool@1' } }),
          col('question_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('selected_option_ids', 'uuid[]', {
            notNull: true,
            codecRef: { codecId: 'pg/uuid@1', many: true },
          }),
          col('submitted_text', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('used_hint', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'attempt_answers_selected_option_ids_elem_not_null_39858330',
            sql`array_position("selected_option_ids", NULL) IS NULL`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'folders',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('parent_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('position', 'int4', {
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
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'question_options',
        columns: [
          col('explanation', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('is_correct', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('position', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('question_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('text', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'questions',
        columns: [
          col('content', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('explanation', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('explanation_image_url', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('hint', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('image_url', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('position', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('quiz_set_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('type', 'text', {
            notNull: true,
            default: lit('SINGLE_CHOICE'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('questions_type_check_d535d7f2', sql`"type" IN ('SINGLE_CHOICE')`),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'quiz_attempts',
        columns: [
          col('completed_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('correct_with_hint_count', 'int4', {
            notNull: true,
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('correct_without_hint_count', 'int4', {
            notNull: true,
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('quiz_set_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('source_title', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('source_type', 'text', {
            notNull: true,
            default: lit('QUIZ_SET'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('total_questions', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('wrong_count', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'quiz_attempts_counts_valid_a2fcb894',
            sql`total_questions >= 0 AND correct_without_hint_count >= 0 AND correct_with_hint_count >= 0 AND wrong_count >= 0 AND (correct_without_hint_count + correct_with_hint_count + wrong_count) = total_questions`,
          ),
          checkExpression(
            'quiz_attempts_source_type_check_844ab749',
            sql`"source_type" IN ('QUIZ_SET', 'CUSTOM_PRACTICE', 'MISTAKE_REVIEW')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'quiz_sets',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('folder_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('title', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createIndex({
        schema: 'public',
        table: 'attempt_answers',
        index: 'attempt_answers_attempt_id_idx_c03213e6',
        columns: ['attempt_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'attempt_answers',
        index: 'attempt_answers_question_id_idx_fcfb223c',
        columns: ['question_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'folders',
        index: 'folders_parent_id_idx_ab33b399',
        columns: ['parent_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'folders',
        index: 'folders_parent_id_position_idx_f79cd3a2',
        columns: ['parent_id', 'position'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'question_options',
        index: 'question_options_question_id_idx_fcfb223c',
        columns: ['question_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'question_options',
        index: 'question_options_question_id_position_idx_4e5c961f',
        columns: ['question_id', 'position'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'questions',
        index: 'questions_quiz_set_id_idx_d5519c81',
        columns: ['quiz_set_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'questions',
        index: 'questions_quiz_set_id_position_idx_1e4eb984',
        columns: ['quiz_set_id', 'position'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'quiz_attempts',
        index: 'quiz_attempts_completed_at_idx_86b0ba0a',
        columns: [{ name: 'completed_at', direction: 'desc' }],
      }),
      this.createIndex({
        schema: 'public',
        table: 'quiz_attempts',
        index: 'quiz_attempts_quiz_set_id_completed_at_idx_b56c9669',
        columns: ['quiz_set_id', { name: 'completed_at', direction: 'desc' }],
      }),
      this.createIndex({
        schema: 'public',
        table: 'quiz_attempts',
        index: 'quiz_attempts_quiz_set_id_idx_d5519c81',
        columns: ['quiz_set_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'quiz_sets',
        index: 'quiz_sets_folder_id_idx_61252c35',
        columns: ['folder_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'quiz_sets',
        index: 'quiz_sets_folder_id_updated_at_idx_5a07aafa',
        columns: ['folder_id', { name: 'updated_at', direction: 'desc' }],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'attempt_answers',
        foreignKey: {
          name: 'attempt_answers_attempt_id_fkey',
          columns: ['attempt_id'],
          references: { schema: 'public', table: 'quiz_attempts', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'attempt_answers',
        foreignKey: {
          name: 'attempt_answers_question_id_fkey',
          columns: ['question_id'],
          references: { schema: 'public', table: 'questions', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'folders',
        foreignKey: {
          name: 'folders_parent_id_fkey',
          columns: ['parent_id'],
          references: { schema: 'public', table: 'folders', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'question_options',
        foreignKey: {
          name: 'question_options_question_id_fkey',
          columns: ['question_id'],
          references: { schema: 'public', table: 'questions', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'questions',
        foreignKey: {
          name: 'questions_quiz_set_id_fkey',
          columns: ['quiz_set_id'],
          references: { schema: 'public', table: 'quiz_sets', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'quiz_attempts',
        foreignKey: {
          name: 'quiz_attempts_quiz_set_id_fkey',
          columns: ['quiz_set_id'],
          references: { schema: 'public', table: 'quiz_sets', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'quiz_sets',
        foreignKey: {
          name: 'quiz_sets_folder_id_fkey',
          columns: ['folder_id'],
          references: { schema: 'public', table: 'folders', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
