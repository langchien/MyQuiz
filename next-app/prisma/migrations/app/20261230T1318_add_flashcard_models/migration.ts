#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/79f52bc7dfa5609f761e5f28fb609ff510b7d64f3828b9ca6eafd889385a9cee/contract';
import endContract from '../../snapshots/79f52bc7dfa5609f761e5f28fb609ff510b7d64f3828b9ca6eafd889385a9cee/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/a7b8e0e104ec40e8c00ef7de92453d2b0ba220595758805eca806021312f5434/contract';
import startContract from '../../snapshots/a7b8e0e104ec40e8c00ef7de92453d2b0ba220595758805eca806021312f5434/contract.json' with { type: 'json' };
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
        table: 'flashcard_deck_tags',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('deck_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('tag_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['deck_id', 'tag_id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'flashcard_decks',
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
      this.createTable({
        schema: 'public',
        table: 'flashcard_progresses',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('due_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('flashcard_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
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
            'flashcard_progresses_counters_non_negative_b3b3520a',
            sql`interval_days >= 0 AND streak >= 0 AND review_count >= 0 AND lapse_count >= 0`,
          ),
          checkExpression(
            'flashcard_progresses_status_check_70cd59dd',
            sql`"status" IN ('NEW', 'LEARNING', 'MASTERED')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'flashcards',
        columns: [
          col('back', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('back_image_url', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('deck_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('front', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('front_image_url', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('hint', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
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
      this.addUnique({
        schema: 'public',
        table: 'flashcard_progresses',
        constraint: 'flashcard_progresses_flashcard_id_key',
        columns: ['flashcard_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'flashcard_deck_tags',
        index: 'flashcard_deck_tags_deck_id_idx_c038090d',
        columns: ['deck_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'flashcard_deck_tags',
        index: 'flashcard_deck_tags_tag_id_idx_94b47830',
        columns: ['tag_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'flashcard_decks',
        index: 'flashcard_decks_folder_id_idx_61252c35',
        columns: ['folder_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'flashcard_decks',
        index: 'flashcard_decks_folder_id_updated_at_idx_5a07aafa',
        columns: ['folder_id', { name: 'updated_at', direction: 'desc' }],
      }),
      this.createIndex({
        schema: 'public',
        table: 'flashcard_progresses',
        index: 'flashcard_progresses_due_at_idx_266b4393',
        columns: ['due_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'flashcard_progresses',
        index: 'flashcard_progresses_status_due_at_idx_4934f71d',
        columns: ['status', 'due_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'flashcards',
        index: 'flashcards_deck_id_idx_c038090d',
        columns: ['deck_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'flashcards',
        index: 'flashcards_deck_id_position_idx_818549cc',
        columns: ['deck_id', 'position'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'flashcard_deck_tags',
        foreignKey: {
          name: 'flashcard_deck_tags_deck_id_fkey',
          columns: ['deck_id'],
          references: { schema: 'public', table: 'flashcard_decks', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'flashcard_deck_tags',
        foreignKey: {
          name: 'flashcard_deck_tags_tag_id_fkey',
          columns: ['tag_id'],
          references: { schema: 'public', table: 'tags', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'flashcard_decks',
        foreignKey: {
          name: 'flashcard_decks_folder_id_fkey',
          columns: ['folder_id'],
          references: { schema: 'public', table: 'folders', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'flashcard_progresses',
        foreignKey: {
          name: 'flashcard_progresses_flashcard_id_fkey',
          columns: ['flashcard_id'],
          references: { schema: 'public', table: 'flashcards', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'flashcards',
        foreignKey: {
          name: 'flashcards_deck_id_fkey',
          columns: ['deck_id'],
          references: { schema: 'public', table: 'flashcard_decks', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
