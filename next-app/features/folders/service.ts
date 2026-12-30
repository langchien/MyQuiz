import { cleanupUnreferencedUploads } from '@/lib/image-cleanup'
import type { PrismaDb } from '@/lib/prisma'
import {
  createFolderSchema,
  deleteFolderSchema,
  moveFolderSchema,
  moveQuizSetSchema,
  renameFolderSchema,
  deleteQuizSetSchema,
  type CreateFolderInput,
  type DeleteFolderInput,
  type DeleteFolderResult,
  type FolderErrorCode,
  type FolderMutationData,
  type MoveFolderInput,
  type MoveQuizSetInput,
  type QuizSetMutationData,
  type RenameFolderInput,
  type DeleteQuizSetInput,
} from './schemas'
import {
  compareFolderRows,
  detectFolderCycle,
  getSubtreeFolderIds,
  normalizeFolderNameForCompare,
} from './tree'

export class FolderServiceError extends Error {
  readonly code: FolderErrorCode

  constructor(code: FolderErrorCode, message: string) {
    super(message)
    this.name = 'FolderServiceError'
    this.code = code
  }
}

function getSiblingFoldersQuery(
  tx: Parameters<Parameters<PrismaDb['transaction']>[0]>[0],
  parentId: string | null,
) {
  return parentId === null
    ? tx.orm.public.Folder.where((f) => f.parentId.isNull())
    : tx.orm.public.Folder.where({ parentId })
}

async function assertNoDuplicateSiblingName(
  tx: Parameters<Parameters<PrismaDb['transaction']>[0]>[0],
  parentId: string | null,
  name: string,
  excludeFolderId?: string,
): Promise<void> {
  const siblings = await getSiblingFoldersQuery(tx, parentId).select('id', 'name').all()
  const targetKey = normalizeFolderNameForCompare(name)
  const conflict = siblings.find(
    (sibling) =>
      sibling.id !== excludeFolderId && normalizeFolderNameForCompare(sibling.name) === targetKey,
  )

  if (conflict) {
    throw new FolderServiceError(
      'DUPLICATE_NAME',
      `Thư mục "${conflict.name}" đã tồn tại trong cùng cấp thư mục này.`,
    )
  }
}

async function getNextSiblingPosition(
  tx: Parameters<Parameters<PrismaDb['transaction']>[0]>[0],
  parentId: string | null,
): Promise<number> {
  const agg = await getSiblingFoldersQuery(tx, parentId).aggregate((a) => ({
    maxPosition: a.max('position'),
  }))
  return (agg.maxPosition ?? -1) + 1
}

export async function createFolder(
  dbClient: PrismaDb,
  rawInput: CreateFolderInput,
): Promise<FolderMutationData> {
  const parsed = createFolderSchema.safeParse(rawInput)
  if (!parsed.success) {
    throw new FolderServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Dữ liệu tạo thư mục không hợp lệ.',
    )
  }

  const { name, parentId } = parsed.data

  return dbClient.transaction(async (tx) => {
    if (parentId !== null) {
      const parent = await tx.orm.public.Folder.select('id').first({ id: parentId })
      if (!parent) {
        throw new FolderServiceError('PARENT_NOT_FOUND', 'Thư mục cha không tồn tại.')
      }
    }

    await assertNoDuplicateSiblingName(tx, parentId, name)
    const nextPosition = await getNextSiblingPosition(tx, parentId)

    const created = await tx.orm.public.Folder.select('id', 'name', 'parentId', 'position').create({
      name,
      parentId,
      position: nextPosition,
    })

    return created
  })
}

export async function renameFolder(
  dbClient: PrismaDb,
  rawInput: RenameFolderInput,
): Promise<FolderMutationData> {
  const parsed = renameFolderSchema.safeParse(rawInput)
  if (!parsed.success) {
    throw new FolderServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Dữ liệu đổi tên thư mục không hợp lệ.',
    )
  }

  const { id, name } = parsed.data

  return dbClient.transaction(async (tx) => {
    const existing = await tx.orm.public.Folder.select('id', 'name', 'parentId', 'position').first({
      id,
    })
    if (!existing) {
      throw new FolderServiceError('FOLDER_NOT_FOUND', 'Thư mục không tồn tại.')
    }

    await assertNoDuplicateSiblingName(tx, existing.parentId, name, id)

    const updated = await tx.orm.public.Folder.where({ id })
      .select('id', 'name', 'parentId', 'position')
      .updateFirst({ name })

    if (!updated) {
      throw new FolderServiceError('FOLDER_NOT_FOUND', 'Thư mục không tồn tại.')
    }

    return updated
  })
}

export async function moveFolder(
  dbClient: PrismaDb,
  rawInput: MoveFolderInput,
): Promise<FolderMutationData> {
  const parsed = moveFolderSchema.safeParse(rawInput)
  if (!parsed.success) {
    throw new FolderServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Dữ liệu di chuyển thư mục không hợp lệ.',
    )
  }

  const { id, targetParentId } = parsed.data

  return dbClient.transaction(async (tx) => {
    const existing = await tx.orm.public.Folder.select('id', 'name', 'parentId', 'position').first({
      id,
    })
    if (!existing) {
      throw new FolderServiceError('FOLDER_NOT_FOUND', 'Thư mục cần di chuyển không tồn tại.')
    }

    if (existing.parentId === targetParentId) {
      return existing
    }

    if (targetParentId === id) {
      throw new FolderServiceError(
        'CYCLE_DETECTED',
        'Không thể di chuyển một thư mục vào chính nó.',
      )
    }

    if (targetParentId !== null) {
      const targetParent = await tx.orm.public.Folder.select('id').first({ id: targetParentId })
      if (!targetParent) {
        throw new FolderServiceError('PARENT_NOT_FOUND', 'Thư mục đích không tồn tại.')
      }

      const allLinks = await tx.orm.public.Folder.select('id', 'parentId').all()
      if (detectFolderCycle(allLinks, id, targetParentId)) {
        throw new FolderServiceError(
          'CYCLE_DETECTED',
          'Không thể di chuyển thư mục vào thư mục con của chính nó.',
        )
      }
    }

    await assertNoDuplicateSiblingName(tx, targetParentId, existing.name, id)
    const nextPosition = await getNextSiblingPosition(tx, targetParentId)

    const updated = await tx.orm.public.Folder.where({ id })
      .select('id', 'name', 'parentId', 'position')
      .updateFirst({
        parentId: targetParentId,
        position: nextPosition,
      })

    if (!updated) {
      throw new FolderServiceError('FOLDER_NOT_FOUND', 'Thư mục cần di chuyển không tồn tại.')
    }

    return updated
  })
}

export async function deleteFolder(
  dbClient: PrismaDb,
  rawInput: DeleteFolderInput,
  serviceOptions: { uploadDir?: string } = {},
): Promise<DeleteFolderResult> {
  const parsed = deleteFolderSchema.safeParse(rawInput)
  if (!parsed.success) {
    throw new FolderServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Dữ liệu xóa thư mục không hợp lệ.',
    )
  }

  const { id, mode, reassignQuizSetsToFolderId } = parsed.data
  const candidateImageUrls: string[] = []

  const result = await dbClient.transaction(async (tx) => {
    const allFolders = await tx.orm.public.Folder.select('id', 'name', 'parentId', 'position').all()
    const targetFolder = allFolders.find((f) => f.id === id)
    if (!targetFolder) {
      throw new FolderServiceError('FOLDER_NOT_FOUND', 'Thư mục cần xóa không tồn tại.')
    }

    const directChildren = allFolders.filter((f) => f.parentId === id).sort(compareFolderRows)

    const [directQuizSetAgg, directDeckAgg] = await Promise.all([
      tx.orm.public.QuizSet.where({ folderId: id }).aggregate((a) => ({
        count: a.count(),
      })),
      tx.orm.public.FlashcardDeck.where({ folderId: id }).aggregate((a) => ({
        count: a.count(),
      })),
    ])
    const directQuizSetCount = directQuizSetAgg.count
    const directFlashcardDeckCount = directDeckAgg.count
    const directItemCount = directQuizSetCount + directFlashcardDeckCount

    // Empty folder can always be deleted cleanly in one step
    if (directChildren.length === 0 && directItemCount === 0) {
      await tx.orm.public.Folder.where({ id }).deleteFirst()
      return {
        deletedFolderCount: 1,
        deletedQuizSetCount: 0,
        deletedFlashcardDeckCount: 0,
        movedFolderCount: 0,
        movedQuizSetCount: 0,
        movedFlashcardDeckCount: 0,
        parentId: targetFolder.parentId,
      }
    }

    if (mode === 'restrict') {
      const parts: string[] = []
      if (directChildren.length > 0) parts.push(`${directChildren.length} thư mục con trực tiếp`)
      if (directQuizSetCount > 0) parts.push(`${directQuizSetCount} bộ đề trực tiếp`)
      if (directFlashcardDeckCount > 0)
        parts.push(`${directFlashcardDeckCount} bộ thẻ Flashcard trực tiếp`)
      throw new FolderServiceError(
        'FOLDER_NOT_EMPTY',
        `Thư mục "${targetFolder.name}" vẫn còn dữ liệu bên trong (${parts.join(', ')}).`,
      )
    }

    if (mode === 'move_to_parent') {
      const targetParentId = targetFolder.parentId
      const destinationSiblings = allFolders.filter(
        (f) => f.parentId === targetParentId && f.id !== id,
      )
      const destinationNameSet = new Set(
        destinationSiblings.map((f) => normalizeFolderNameForCompare(f.name)),
      )

      for (const child of directChildren) {
        const key = normalizeFolderNameForCompare(child.name)
        if (destinationNameSet.has(key)) {
          throw new FolderServiceError(
            'DUPLICATE_NAME',
            `Không thể chuyển thư mục con "${child.name}" ra ngoài vì cấp đích đã có thư mục trùng tên. Hãy đổi tên trước khi xóa.`,
          )
        }
        destinationNameSet.add(key)
      }

      if (directItemCount > 0) {
        const itemDestinationId = reassignQuizSetsToFolderId ?? targetParentId
        if (!itemDestinationId) {
          throw new FolderServiceError(
            'REASSIGN_TARGET_REQUIRED',
            'Thư mục gốc đang chứa bộ đề hoặc bộ thẻ Flashcard. Vui lòng chọn một thư mục khác để chuyển dữ liệu trước khi xóa.',
          )
        }
        if (itemDestinationId === id) {
          throw new FolderServiceError(
            'INVALID_REASSIGN_TARGET',
            'Không thể chuyển dữ liệu vào chính thư mục đang xóa.',
          )
        }
        const destExists = allFolders.some((f) => f.id === itemDestinationId)
        if (!destExists) {
          throw new FolderServiceError(
            'TARGET_FOLDER_NOT_FOUND',
            'Thư mục đích để chuyển dữ liệu không tồn tại.',
          )
        }

        if (directQuizSetCount > 0) {
          await tx.orm.public.QuizSet.where({ folderId: id }).updateAll({
            folderId: itemDestinationId,
          })
        }
        if (directFlashcardDeckCount > 0) {
          await tx.orm.public.FlashcardDeck.where({ folderId: id }).updateAll({
            folderId: itemDestinationId,
          })
        }
      }

      if (directChildren.length > 0) {
        let nextPosition = await getNextSiblingPosition(tx, targetParentId)
        for (const child of directChildren) {
          await tx.orm.public.Folder.where({ id: child.id }).updateFirst({
            parentId: targetParentId,
            position: nextPosition,
          })
          nextPosition += 1
        }
      }

      await tx.orm.public.Folder.where({ id }).deleteFirst()

      return {
        deletedFolderCount: 1,
        deletedQuizSetCount: 0,
        deletedFlashcardDeckCount: 0,
        movedFolderCount: directChildren.length,
        movedQuizSetCount: directQuizSetCount,
        movedFlashcardDeckCount: directFlashcardDeckCount,
        parentId: targetParentId,
      }
    }

    // mode === 'delete_recursive'
    const subtreeIds = getSubtreeFolderIds(allFolders, id)

    // Collect local upload URLs from questions and flashcards inside the subtree before deleting
    const [subtreeSets, subtreeDecks] = await Promise.all([
      tx.orm.public.QuizSet.where((s) => s.folderId.in(subtreeIds))
        .select('id')
        .all(),
      tx.orm.public.FlashcardDeck.where((d) => d.folderId.in(subtreeIds))
        .select('id')
        .all(),
    ])
    if (subtreeSets.length > 0) {
      const setIds = subtreeSets.map((s) => s.id)
      const questionImages = await tx.orm.public.Question.where((q) => q.quizSetId.in(setIds))
        .select('imageUrl', 'explanationImageUrl')
        .all()
      for (const q of questionImages) {
        if (q.imageUrl) candidateImageUrls.push(q.imageUrl)
        if (q.explanationImageUrl) candidateImageUrls.push(q.explanationImageUrl)
      }
    }
    if (subtreeDecks.length > 0) {
      const deckIds = subtreeDecks.map((d) => d.id)
      const cardImages = await tx.orm.public.Flashcard.where((c) => c.deckId.in(deckIds))
        .select('frontImageUrl', 'backImageUrl')
        .all()
      for (const c of cardImages) {
        if (c.frontImageUrl) candidateImageUrls.push(c.frontImageUrl)
        if (c.backImageUrl) candidateImageUrls.push(c.backImageUrl)
      }
    }

    // 1. Delete all quiz sets & flashcard decks inside subtree
    const deletedQuizSetCount = await tx.orm.public.QuizSet.where((s) =>
      s.folderId.in(subtreeIds),
    ).deleteAndCount()
    const deletedFlashcardDeckCount = await tx.orm.public.FlashcardDeck.where((d) =>
      d.folderId.in(subtreeIds),
    ).deleteAndCount()

    // 2. Detach parent references inside subtree so self-referencing ON DELETE RESTRICT succeeds at any depth
    await tx.orm.public.Folder.where((f) => f.id.in(subtreeIds)).updateAll({
      parentId: null,
    })

    // 3. Delete all folders in subtree
    const deletedFolderCount = await tx.orm.public.Folder.where((f) =>
      f.id.in(subtreeIds),
    ).deleteAndCount()

    return {
      deletedFolderCount,
      deletedQuizSetCount,
      deletedFlashcardDeckCount,
      movedFolderCount: 0,
      movedQuizSetCount: 0,
      movedFlashcardDeckCount: 0,
      parentId: targetFolder.parentId,
    }
  })

  if (candidateImageUrls.length > 0) {
    await cleanupUnreferencedUploads(dbClient, candidateImageUrls, {
      uploadDir: serviceOptions.uploadDir,
    })
  }

  return result
}

export async function moveQuizSet(
  dbClient: PrismaDb,
  rawInput: MoveQuizSetInput,
): Promise<QuizSetMutationData> {
  const parsed = moveQuizSetSchema.safeParse(rawInput)
  if (!parsed.success) {
    throw new FolderServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Dữ liệu di chuyển bộ đề không hợp lệ.',
    )
  }

  const { id, targetFolderId } = parsed.data

  return dbClient.transaction(async (tx) => {
    const existing = await tx.orm.public.QuizSet.select('id', 'folderId', 'title').first({ id })
    if (!existing) {
      throw new FolderServiceError('QUIZ_SET_NOT_FOUND', 'Bộ đề không tồn tại.')
    }

    if (existing.folderId === targetFolderId) {
      return existing
    }

    const targetFolder = await tx.orm.public.Folder.select('id').first({ id: targetFolderId })
    if (!targetFolder) {
      throw new FolderServiceError('TARGET_FOLDER_NOT_FOUND', 'Thư mục đích không tồn tại.')
    }

    const updated = await tx.orm.public.QuizSet.where({ id })
      .select('id', 'folderId', 'title')
      .updateFirst({ folderId: targetFolderId })

    if (!updated) {
      throw new FolderServiceError('QUIZ_SET_NOT_FOUND', 'Bộ đề không tồn tại.')
    }

    return updated
  })
}

export async function deleteQuizSet(
  dbClient: PrismaDb,
  rawInput: DeleteQuizSetInput,
  serviceOptions: { uploadDir?: string } = {},
): Promise<QuizSetMutationData> {
  const parsed = deleteQuizSetSchema.safeParse(rawInput)
  if (!parsed.success) {
    throw new FolderServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Dữ liệu xóa bộ đề không hợp lệ.',
    )
  }

  const { id } = parsed.data
  const candidateImageUrls: string[] = []

  const existing = await dbClient.transaction(async (tx) => {
    const found = await tx.orm.public.QuizSet.select('id', 'folderId', 'title').first({ id })
    if (!found) {
      throw new FolderServiceError('QUIZ_SET_NOT_FOUND', 'Bộ đề cần xóa không tồn tại.')
    }

    const questionImages = await tx.orm.public.Question.where({ quizSetId: id })
      .select('imageUrl', 'explanationImageUrl')
      .all()
    for (const q of questionImages) {
      if (q.imageUrl) candidateImageUrls.push(q.imageUrl)
      if (q.explanationImageUrl) candidateImageUrls.push(q.explanationImageUrl)
    }

    await tx.orm.public.QuizSet.where({ id }).deleteFirst()
    return found
  })

  if (candidateImageUrls.length > 0) {
    await cleanupUnreferencedUploads(dbClient, candidateImageUrls, {
      uploadDir: serviceOptions.uploadDir,
    })
  }

  return existing
}
