import { and } from '@prisma/orm-postgres/orm-client'
import type { PrismaDb } from '@/lib/prisma'
import {
  MAX_TAGS_PER_QUIZ_SET,
  compareTags,
  dedupeTagNames,
  normalizeTagNameForCompare,
} from '@/lib/tag-utils'
import {
  addTagToQuizSetSchema,
  createAndAttachTagSchema,
  createTagSchema,
  deleteTagSchema,
  removeTagFromQuizSetSchema,
  renameTagSchema,
  setQuizSetTagsSchema,
  type AddTagToQuizSetInput,
  type AttachTagResult,
  type CreateAndAttachTagInput,
  type CreateAndAttachTagResult,
  type CreateTagInput,
  type DeleteTagInput,
  type DeleteTagResult,
  type DetachTagResult,
  type RemoveTagFromQuizSetInput,
  type RenameTagInput,
  type SetQuizSetTagsInput,
  type SetQuizSetTagsResult,
  type SidebarTagItem,
  type TagErrorCode,
  type TagSummary,
} from './schemas'

export class TagServiceError extends Error {
  readonly code: TagErrorCode

  constructor(code: TagErrorCode, message: string) {
    super(message)
    this.name = 'TagServiceError'
    this.code = code
  }
}

export type TagTx = Parameters<Parameters<PrismaDb['transaction']>[0]>[0]

function isPgUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false
  }
  const record = error as { code?: unknown; cause?: unknown; message?: unknown }
  if (record.code === '23505') {
    return true
  }
  if (record.cause && isPgUniqueViolation(record.cause)) {
    return true
  }
  if (typeof record.message === 'string') {
    return /duplicate key|unique constraint|23505/i.test(record.message)
  }
  return false
}

export async function createTag(
  dbClient: PrismaDb,
  rawInput: CreateTagInput,
): Promise<SidebarTagItem> {
  const parsed = createTagSchema.safeParse(rawInput)
  if (!parsed.success) {
    throw new TagServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Dữ liệu tạo Tag không hợp lệ.',
    )
  }

  const name = parsed.data.name
  const normalizedName = normalizeTagNameForCompare(name)

  try {
    return await dbClient.transaction(async (tx) => {
      const existing = await tx.orm.public.Tag.where({ normalizedName })
        .select('id', 'name')
        .first()
      if (existing) {
        throw new TagServiceError(
          'DUPLICATE_NAME',
          `Tag "#${existing.name}" đã tồn tại (không phân biệt chữ hoa/thường).`,
        )
      }

      const created = await tx.orm.public.Tag.select('id', 'name', 'normalizedName').create({
        name,
        normalizedName,
      })

      return {
        ...created,
        quizSetCount: 0,
        flashcardDeckCount: 0,
      }
    })
  } catch (error) {
    if (error instanceof TagServiceError) {
      throw error
    }
    if (isPgUniqueViolation(error)) {
      throw new TagServiceError(
        'DUPLICATE_NAME',
        `Tag "#${name}" đã tồn tại (không phân biệt chữ hoa/thường).`,
      )
    }
    throw error
  }
}

export async function renameTag(dbClient: PrismaDb, rawInput: RenameTagInput): Promise<TagSummary> {
  const parsed = renameTagSchema.safeParse(rawInput)
  if (!parsed.success) {
    throw new TagServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Dữ liệu đổi tên Tag không hợp lệ.',
    )
  }

  const { id, name } = parsed.data
  const normalizedName = normalizeTagNameForCompare(name)

  try {
    return await dbClient.transaction(async (tx) => {
      const existing = await tx.orm.public.Tag.select('id', 'name', 'normalizedName').first({ id })
      if (!existing) {
        throw new TagServiceError('TAG_NOT_FOUND', 'Tag không tồn tại hoặc đã bị xóa.')
      }

      const conflict = await tx.orm.public.Tag.where({ normalizedName })
        .select('id', 'name')
        .first()
      if (conflict && conflict.id !== id) {
        throw new TagServiceError(
          'DUPLICATE_NAME',
          `Tag "#${conflict.name}" đã tồn tại. Không thể đổi sang tên trùng lặp.`,
        )
      }

      if (existing.name === name && existing.normalizedName === normalizedName) {
        return existing
      }

      const updated = await tx.orm.public.Tag.where({ id })
        .select('id', 'name', 'normalizedName')
        .updateFirst({
          name,
          normalizedName,
          updatedAt: new Date(),
        })

      if (!updated) {
        throw new TagServiceError('TAG_NOT_FOUND', 'Tag không tồn tại hoặc đã bị xóa.')
      }

      return updated
    })
  } catch (error) {
    if (error instanceof TagServiceError) {
      throw error
    }
    if (isPgUniqueViolation(error)) {
      throw new TagServiceError(
        'DUPLICATE_NAME',
        `Tag "#${name}" đã tồn tại. Không thể đổi sang tên trùng lặp.`,
      )
    }
    throw error
  }
}

export async function deleteTag(
  dbClient: PrismaDb,
  rawInput: DeleteTagInput,
): Promise<DeleteTagResult> {
  const parsed = deleteTagSchema.safeParse(rawInput)
  if (!parsed.success) {
    throw new TagServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Dữ liệu xóa Tag không hợp lệ.',
    )
  }

  const { id } = parsed.data

  return dbClient.transaction(async (tx) => {
    const existing = await tx.orm.public.Tag.select('id', 'name')
      .include('quizSetTags', (qt) => qt.count())
      .include('flashcardDeckTags', (dt) => dt.count())
      .first({ id })

    if (!existing) {
      throw new TagServiceError('TAG_NOT_FOUND', 'Tag cần xóa không tồn tại.')
    }

    await tx.orm.public.Tag.where({ id }).deleteFirst()

    return {
      id: existing.id,
      name: existing.name,
      detachedQuizSetCount: existing.quizSetTags,
      detachedFlashcardDeckCount: existing.flashcardDeckTags,
    }
  })
}

export async function addTagToQuizSet(
  dbClient: PrismaDb,
  rawInput: AddTagToQuizSetInput,
): Promise<AttachTagResult> {
  const parsed = addTagToQuizSetSchema.safeParse(rawInput)
  if (!parsed.success) {
    throw new TagServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Dữ liệu gắn Tag không hợp lệ.',
    )
  }

  const { quizSetId, tagId } = parsed.data

  return dbClient.transaction(async (tx) => {
    const [quizSet, tag] = await Promise.all([
      tx.orm.public.QuizSet.select('id').first({ id: quizSetId }),
      tx.orm.public.Tag.select('id', 'name', 'normalizedName').first({ id: tagId }),
    ])

    if (!quizSet) {
      throw new TagServiceError('QUIZ_SET_NOT_FOUND', 'Bộ đề không tồn tại hoặc đã bị xóa.')
    }
    if (!tag) {
      throw new TagServiceError('TAG_NOT_FOUND', 'Tag không tồn tại hoặc đã bị xóa.')
    }

    const existingLinks = await tx.orm.public.QuizSetTag.where({ quizSetId }).select('tagId').all()

    if (existingLinks.some((link) => link.tagId === tagId)) {
      return { quizSetId, tag, attached: false }
    }

    if (existingLinks.length >= MAX_TAGS_PER_QUIZ_SET) {
      throw new TagServiceError(
        'TAG_LIMIT_EXCEEDED',
        `Mỗi bộ đề chỉ được gắn tối đa ${MAX_TAGS_PER_QUIZ_SET} Tag.`,
      )
    }

    try {
      await tx.transaction(async (sp) => {
        await sp.orm.public.QuizSetTag.create({
          quizSetId,
          tagId,
        })
      })
      return { quizSetId, tag, attached: true }
    } catch (error) {
      if (isPgUniqueViolation(error)) {
        return { quizSetId, tag, attached: false }
      }
      throw error
    }
  })
}

export async function removeTagFromQuizSet(
  dbClient: PrismaDb,
  rawInput: RemoveTagFromQuizSetInput,
): Promise<DetachTagResult> {
  const parsed = removeTagFromQuizSetSchema.safeParse(rawInput)
  if (!parsed.success) {
    throw new TagServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Dữ liệu gỡ Tag không hợp lệ.',
    )
  }

  const { quizSetId, tagId } = parsed.data

  return dbClient.transaction(async (tx) => {
    const deletedCount = await tx.orm.public.QuizSetTag.where({
      quizSetId,
      tagId,
    }).deleteAndCount()

    return {
      quizSetId,
      tagId,
      detached: deletedCount > 0,
    }
  })
}

export async function createAndAttachTag(
  dbClient: PrismaDb,
  rawInput: CreateAndAttachTagInput,
): Promise<CreateAndAttachTagResult> {
  const parsed = createAndAttachTagSchema.safeParse(rawInput)
  if (!parsed.success) {
    throw new TagServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Dữ liệu tạo và gắn Tag không hợp lệ.',
    )
  }

  const { quizSetId, name } = parsed.data
  const normalizedName = normalizeTagNameForCompare(name)

  return dbClient.transaction(async (tx) => {
    const quizSet = await tx.orm.public.QuizSet.select('id').first({ id: quizSetId })
    if (!quizSet) {
      throw new TagServiceError('QUIZ_SET_NOT_FOUND', 'Bộ đề không tồn tại hoặc đã bị xóa.')
    }

    let tag = await tx.orm.public.Tag.where({ normalizedName })
      .select('id', 'name', 'normalizedName')
      .first()
    let created = false

    if (!tag) {
      const existingLinks = await tx.orm.public.QuizSetTag.where({ quizSetId })
        .select('tagId')
        .all()
      if (existingLinks.length >= MAX_TAGS_PER_QUIZ_SET) {
        throw new TagServiceError(
          'TAG_LIMIT_EXCEEDED',
          `Mỗi bộ đề chỉ được gắn tối đa ${MAX_TAGS_PER_QUIZ_SET} Tag.`,
        )
      }

      try {
        tag = await tx.transaction(async (sp) =>
          sp.orm.public.Tag.select('id', 'name', 'normalizedName').create({
            name,
            normalizedName,
          }),
        )
        created = true
      } catch (error) {
        if (!isPgUniqueViolation(error)) {
          throw error
        }
        const concurrent = await tx.orm.public.Tag.where({ normalizedName })
          .select('id', 'name', 'normalizedName')
          .first()
        if (!concurrent) {
          throw error
        }
        tag = concurrent
      }
    }

    const currentLinks = await tx.orm.public.QuizSetTag.where({ quizSetId }).select('tagId').all()

    if (currentLinks.some((link) => link.tagId === tag.id)) {
      return { quizSetId, tag, created, attached: false }
    }

    if (currentLinks.length >= MAX_TAGS_PER_QUIZ_SET) {
      throw new TagServiceError(
        'TAG_LIMIT_EXCEEDED',
        `Mỗi bộ đề chỉ được gắn tối đa ${MAX_TAGS_PER_QUIZ_SET} Tag.`,
      )
    }

    try {
      await tx.transaction(async (sp) => {
        await sp.orm.public.QuizSetTag.create({
          quizSetId,
          tagId: tag.id,
        })
      })
      return { quizSetId, tag, created, attached: true }
    } catch (error) {
      if (isPgUniqueViolation(error)) {
        return { quizSetId, tag, created, attached: false }
      }
      throw error
    }
  })
}

export interface ResolveAndAttachTagsInput {
  tagIds?: readonly string[]
  newTagNames?: readonly string[]
}

export interface ResolveAndAttachTagsOutput {
  tags: TagSummary[]
  createdTags: TagSummary[]
}

/**
 * Resolves selected tag IDs + pending new tag names inside an existing transaction
 * without attaching them to a specific parent model. Shared by QuizSet and FlashcardDeck.
 */
export async function resolveTagSummariesInTx(
  tx: TagTx,
  input: ResolveAndAttachTagsInput,
): Promise<ResolveAndAttachTagsOutput> {
  const uniqueTagIds = [...new Set(input.tagIds ?? [])]
  const dedupedNewNames = dedupeTagNames(input.newTagNames ?? [])

  const resolvedTagMap = new Map<string, TagSummary>()
  const createdTags: TagSummary[] = []

  if (uniqueTagIds.length > 0) {
    const existingByIds = await tx.orm.public.Tag.where((t) => t.id.in(uniqueTagIds))
      .select('id', 'name', 'normalizedName')
      .all()

    if (existingByIds.length !== uniqueTagIds.length) {
      throw new TagServiceError(
        'TAG_NOT_FOUND',
        'Một hoặc nhiều Tag đã chọn không còn tồn tại. Vui lòng tải lại danh sách Tag.',
      )
    }

    for (const tag of existingByIds) {
      resolvedTagMap.set(tag.id, tag)
    }
  }

  if (dedupedNewNames.length > 0) {
    const normalizedCandidates = dedupedNewNames.map((item) => item.normalizedName)
    const existingByNormalized = await tx.orm.public.Tag.where((t) =>
      t.normalizedName.in(normalizedCandidates),
    )
      .select('id', 'name', 'normalizedName')
      .all()

    const existingMap = new Map<string, TagSummary>()
    for (const row of existingByNormalized) {
      existingMap.set(row.normalizedName, row)
    }

    const toCreate: Array<{ name: string; normalizedName: string }> = []
    for (const item of dedupedNewNames) {
      const found = existingMap.get(item.normalizedName)
      if (found) {
        resolvedTagMap.set(found.id, found)
      } else {
        toCreate.push(item)
      }
    }

    if (resolvedTagMap.size + toCreate.length > MAX_TAGS_PER_QUIZ_SET) {
      throw new TagServiceError(
        'TAG_LIMIT_EXCEEDED',
        `Mỗi bộ chỉ được gắn tối đa ${MAX_TAGS_PER_QUIZ_SET} Tag.`,
      )
    }

    if (toCreate.length > 0) {
      try {
        const inserted = await tx.transaction(async (sp) =>
          sp.orm.public.Tag.select('id', 'name', 'normalizedName').createAll(toCreate),
        )
        for (const created of inserted) {
          resolvedTagMap.set(created.id, created)
          createdTags.push(created)
        }
      } catch (error) {
        if (!isPgUniqueViolation(error)) {
          throw error
        }
        for (const item of toCreate) {
          try {
            const insertedOne = await tx.transaction(async (sp) =>
              sp.orm.public.Tag.select('id', 'name', 'normalizedName').create(item),
            )
            resolvedTagMap.set(insertedOne.id, insertedOne)
            createdTags.push(insertedOne)
          } catch (innerError) {
            if (!isPgUniqueViolation(innerError)) {
              throw innerError
            }
            const concurrent = await tx.orm.public.Tag.where({
              normalizedName: item.normalizedName,
            })
              .select('id', 'name', 'normalizedName')
              .first()
            if (!concurrent) {
              throw innerError
            }
            resolvedTagMap.set(concurrent.id, concurrent)
          }
        }
      }
    }
  }

  if (resolvedTagMap.size > MAX_TAGS_PER_QUIZ_SET) {
    throw new TagServiceError(
      'TAG_LIMIT_EXCEEDED',
      `Mỗi bộ chỉ được gắn tối đa ${MAX_TAGS_PER_QUIZ_SET} Tag.`,
    )
  }

  const tags = [...resolvedTagMap.values()].sort(compareTags)
  createdTags.sort(compareTags)

  return { tags, createdTags }
}

/**
 * Resolves selected tag IDs + pending new tag names and synchronizes a QuizSet's
 * tag links inside an existing database transaction. Shared by `setQuizSetTags`,
 * `importQuizSet`, and `createQuizSet`.
 */
export async function resolveAndAttachTagsInTx(
  tx: TagTx,
  quizSetId: string,
  input: ResolveAndAttachTagsInput,
): Promise<ResolveAndAttachTagsOutput> {
  const { tags, createdTags } = await resolveTagSummariesInTx(tx, input)

  const desiredIds = new Set(tags.map((tag) => tag.id))
  const currentLinks = await tx.orm.public.QuizSetTag.where({ quizSetId }).select('tagId').all()
  const currentIds = new Set(currentLinks.map((link) => link.tagId))

  const toRemove: string[] = []
  for (const currentId of currentIds) {
    if (!desiredIds.has(currentId)) {
      toRemove.push(currentId)
    }
  }

  const toAdd: Array<{ quizSetId: string; tagId: string }> = []
  for (const desiredId of desiredIds) {
    if (!currentIds.has(desiredId)) {
      toAdd.push({ quizSetId, tagId: desiredId })
    }
  }

  if (toRemove.length > 0) {
    await tx.orm.public.QuizSetTag.where((qt) =>
      and(qt.quizSetId.eq(quizSetId), qt.tagId.in(toRemove)),
    ).deleteAll()
  }

  if (toAdd.length > 0) {
    await tx.orm.public.QuizSetTag.createAndCount(toAdd)
  }

  return { tags, createdTags }
}

/**
 * Resolves selected tag IDs + pending new tag names and synchronizes a FlashcardDeck's
 * tag links inside an existing database transaction.
 */
export async function resolveAndAttachDeckTagsInTx(
  tx: TagTx,
  deckId: string,
  input: ResolveAndAttachTagsInput,
): Promise<ResolveAndAttachTagsOutput> {
  const { tags, createdTags } = await resolveTagSummariesInTx(tx, input)

  const desiredIds = new Set(tags.map((tag) => tag.id))
  const currentLinks = await tx.orm.public.FlashcardDeckTag.where({ deckId }).select('tagId').all()
  const currentIds = new Set(currentLinks.map((link) => link.tagId))

  const toRemove: string[] = []
  for (const currentId of currentIds) {
    if (!desiredIds.has(currentId)) {
      toRemove.push(currentId)
    }
  }

  const toAdd: Array<{ deckId: string; tagId: string }> = []
  for (const desiredId of desiredIds) {
    if (!currentIds.has(desiredId)) {
      toAdd.push({ deckId, tagId: desiredId })
    }
  }

  if (toRemove.length > 0) {
    await tx.orm.public.FlashcardDeckTag.where((dt) =>
      and(dt.deckId.eq(deckId), dt.tagId.in(toRemove)),
    ).deleteAll()
  }

  if (toAdd.length > 0) {
    await tx.orm.public.FlashcardDeckTag.createAndCount(toAdd)
  }

  return { tags, createdTags }
}

export async function setQuizSetTags(
  dbClient: PrismaDb,
  rawInput: SetQuizSetTagsInput,
): Promise<SetQuizSetTagsResult> {
  const parsed = setQuizSetTagsSchema.safeParse(rawInput)
  if (!parsed.success) {
    throw new TagServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Dữ liệu cập nhật Tag bộ đề không hợp lệ.',
    )
  }

  const { quizSetId, tagIds, newTagNames } = parsed.data

  return dbClient.transaction(async (tx) => {
    const quizSet = await tx.orm.public.QuizSet.select('id').first({ id: quizSetId })
    if (!quizSet) {
      throw new TagServiceError('QUIZ_SET_NOT_FOUND', 'Bộ đề không tồn tại hoặc đã bị xóa.')
    }

    const { tags, createdTags } = await resolveAndAttachTagsInTx(tx, quizSetId, {
      tagIds,
      newTagNames,
    })

    return {
      quizSetId,
      tags,
      createdTags,
    }
  })
}
