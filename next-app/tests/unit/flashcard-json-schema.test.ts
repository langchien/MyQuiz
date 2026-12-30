import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  EXPORT_SCHEMA_VERSION,
  detectExportPackageKind,
  validateFolderBranchJson,
  validateFullBackupJson,
} from '../../lib/export-json-schema'
import {
  MAX_CARDS_PER_DECK,
  validateFlashcardImportJson,
} from '../../lib/flashcard-json-schema'

const UUID = {
  folder1: '0195c000-0000-7000-8000-000000000001',
  tag1: '0195c000-0000-7000-8000-000000000011',
  deck1: '0195c000-0000-7000-8000-000000000021',
  card1: '0195c000-0000-7000-8000-000000000031',
  card2: '0195c000-0000-7000-8000-000000000032',
  prog1: '0195c000-0000-7000-8000-000000000041',
  missing: '0195c000-0000-7000-8000-999999999999',
}

const ISO = '2026-12-30T10:00:00.000Z'

describe('flashcard JSON schema & v5 export/backup compatibility', () => {
  it('validates clean Flashcard JSON including markdown code fence stripping', () => {
    const raw = `Đây là bộ thẻ của bạn:
\`\`\`json
{
  "exportType": "flashcard_deck",
  "title": "Kanji N4 — Cơ bản",
  "description": "Ôn tập từ ghép",
  "tags": ["kanji-n4", "#on-thi"],
  "cards": [
    {
      "id": "${UUID.card1}",
      "front": "**出発**",
      "hint": "Xuất + Phát",
      "back": "**しゅっぱつ** — Khởi hành",
      "frontImageUrl": "/api/uploads/0195c000-0000-7000-8000-000000000099.png"
    },
    {
      "front": "**到着**",
      "back": "**とうちゃく** — Đến nơi"
    }
  ]
}
\`\`\``

    const detected = detectExportPackageKind(raw)
    assert.equal(detected.kind, 'flashcard_deck')
    assert.equal(detected.explicitExportType, true)

    const result = validateFlashcardImportJson(raw)
    assert.equal(result.valid, true)
    assert.equal(result.errors.length, 0)
    assert.equal(result.warnings.length, 0)
    assert.equal(result.extraction.strippedCodeFence, true)
    assert.equal(result.data?.cards.length, 2)
    assert.equal(result.summary.cardsWithHint, 1)
    assert.equal(result.summary.cardsWithImages, 1)
    assert.deepEqual(result.data?.tags, ['kanji-n4', 'on-thi'])
  })

  it('auto-detects flashcard_deck without explicit exportType when cards array is present', () => {
    const raw = JSON.stringify({
      title: 'Flashcard không có exportType',
      cards: [{ front: 'TCP', back: 'Transmission Control Protocol' }],
    })

    const detected = detectExportPackageKind(raw)
    assert.equal(detected.kind, 'flashcard_deck')
    assert.equal(detected.explicitExportType, false)
  })

  it('reports blocking errors for missing fields, invalid URLs, duplicate IDs, and card limit', () => {
    const invalid = validateFlashcardImportJson(
      JSON.stringify({
        title: '',
        cards: [
          { id: UUID.card1, front: '', back: 'OK', frontImageUrl: 'javascript:alert(1)' },
          { id: UUID.card1, front: 'OK', back: '' },
        ],
      }),
    )

    assert.equal(invalid.valid, false)
    const codes = new Set(invalid.errors.map((e) => e.code))
    assert.ok(codes.has('MISSING_TITLE'))
    assert.ok(codes.has('MISSING_CARD_FRONT'))
    assert.ok(codes.has('MISSING_CARD_BACK'))
    assert.ok(codes.has('INVALID_IMAGE_URL'))
    assert.ok(codes.has('DUPLICATE_CARD_ID'))

    const tooMany = validateFlashcardImportJson(
      JSON.stringify({
        title: 'Quá nhiều thẻ',
        cards: Array.from({ length: MAX_CARDS_PER_DECK + 1 }, (_, i) => ({
          front: `F${i}`,
          back: `B${i}`,
        })),
      }),
    )
    assert.equal(tooMany.valid, false)
    assert.equal(tooMany.errors[0]?.code, 'TOO_MANY_CARDS')
  })

  it('emits non-blocking warning on duplicate card front while keeping valid=true', () => {
    const res = validateFlashcardImportJson(
      JSON.stringify({
        title: 'Trùng mặt trước',
        cards: [
          { front: '出発', back: 'しゅっぱつ' },
          { front: '  出発  ', back: 'Khởi hành' },
        ],
      }),
    )
    assert.equal(res.valid, true)
    assert.equal(res.warnings.length, 1)
    assert.equal(res.warnings[0]?.code, 'DUPLICATE_CARD_FRONT')
  })

  it('validates Level 2 folder_branch containing flashcardDecks and rejects cross-branch duplicate card IDs', () => {
    const branchPayload = {
      schemaVersion: EXPORT_SCHEMA_VERSION,
      exportType: 'folder_branch',
      exportedAt: ISO,
      rootFolder: {
        name: 'Tiếng Nhật',
        position: 0,
        quizSets: [],
        flashcardDecks: [
          {
            title: 'Kanji N4',
            description: null,
            tags: ['kanji-n4'],
            cards: [{ id: UUID.card1, front: '出発', back: 'しゅっぱつ' }],
          },
        ],
        children: [
          {
            name: 'N3',
            position: 0,
            quizSets: [],
            flashcardDecks: [
              {
                title: 'Kanji N3',
                description: null,
                tags: [],
                cards: [{ id: UUID.card2, front: '到着', back: 'とうちゃく' }],
              },
            ],
            children: [],
          },
        ],
      },
    }

    const okRes = validateFolderBranchJson(JSON.stringify(branchPayload))
    assert.equal(okRes.valid, true)
    assert.equal(okRes.summary.flashcardDeckCount, 2)
    assert.equal(okRes.summary.flashcardCount, 2)

    // Duplicate card ID across child folders must fail
    branchPayload.rootFolder.children[0]!.flashcardDecks[0]!.cards[0]!.id = UUID.card1
    const dupRes = validateFolderBranchJson(JSON.stringify(branchPayload))
    assert.equal(dupRes.valid, false)
    assert.ok(dupRes.errors.some((e) => e.code === 'DUPLICATE_CARD_ID'))
  })

  it('validates Level 3 full_backup v5 with Flashcard tables and keeps v4 backward compatibility', () => {
    const v5Backup = {
      schemaVersion: 5,
      exportType: 'full_backup',
      exportedAt: ISO,
      app: 'GeminiQuiz',
      stats: {
        folders: 1,
        tags: 1,
        quizSets: 0,
        quizSetTags: 0,
        questions: 0,
        questionOptions: 0,
        quizAttempts: 0,
        attemptAnswers: 0,
        mistakeRecords: 0,
        flashcardDecks: 1,
        flashcardDeckTags: 1,
        flashcards: 1,
        flashcardProgresses: 1,
      },
      data: {
        folders: [
          {
            id: UUID.folder1,
            name: 'Tiếng Nhật',
            parentId: null,
            position: 0,
            createdAt: ISO,
            updatedAt: ISO,
          },
        ],
        tags: [
          {
            id: UUID.tag1,
            name: 'kanji-n4',
            normalizedName: 'kanji-n4',
            createdAt: ISO,
            updatedAt: ISO,
          },
        ],
        quizSets: [],
        quizSetTags: [],
        questions: [],
        questionOptions: [],
        quizAttempts: [],
        attemptAnswers: [],
        mistakeRecords: [],
        flashcardDecks: [
          {
            id: UUID.deck1,
            folderId: UUID.folder1,
            title: 'Bộ thẻ N4',
            description: null,
            createdAt: ISO,
            updatedAt: ISO,
          },
        ],
        flashcardDeckTags: [{ deckId: UUID.deck1, tagId: UUID.tag1, createdAt: ISO }],
        flashcards: [
          {
            id: UUID.card1,
            deckId: UUID.deck1,
            front: '出発',
            back: 'しゅっぱつ',
            hint: 'Xuất phát',
            frontImageUrl: `/api/uploads/${UUID.card2}.png`,
            backImageUrl: null,
            position: 0,
            createdAt: ISO,
            updatedAt: ISO,
          },
        ],
        flashcardProgresses: [
          {
            id: UUID.prog1,
            flashcardId: UUID.card1,
            status: 'MASTERED',
            intervalDays: 7,
            streak: 3,
            reviewCount: 3,
            lapseCount: 0,
            dueAt: '2027-01-06T00:00:00.000Z',
            lastReviewedAt: ISO,
            createdAt: ISO,
            updatedAt: ISO,
          },
        ],
      },
    }

    const v5Res = validateFullBackupJson(JSON.stringify(v5Backup))
    assert.equal(v5Res.valid, true)
    assert.equal(v5Res.stats?.flashcardDecks, 1)
    assert.equal(v5Res.stats?.flashcards, 1)
    assert.equal(v5Res.stats?.flashcardProgresses, 1)
    assert.equal(v5Res.assetSummary?.referencedLocalImages, 1)
    assert.equal(v5Res.assetSummary?.missingEmbeddedAssets, 1)

    // Broken FK on flashcardProgresses must be rejected
    v5Backup.data.flashcardProgresses[0]!.flashcardId = UUID.missing
    const brokenRes = validateFullBackupJson(JSON.stringify(v5Backup))
    assert.equal(brokenRes.valid, false)
    assert.ok(brokenRes.errors.some((e) => e.code === 'BROKEN_FK'))

    // Legacy v4 backup without Flashcard tables must still validate cleanly
    const v4Backup = {
      schemaVersion: 4,
      exportType: 'full_backup',
      exportedAt: ISO,
      app: 'GeminiQuiz',
      data: {
        folders: v5Backup.data.folders,
        tags: [],
        quizSets: [],
        quizSetTags: [],
        questions: [],
        questionOptions: [],
        quizAttempts: [],
        attemptAnswers: [],
        mistakeRecords: [],
      },
    }
    const v4Res = validateFullBackupJson(JSON.stringify(v4Backup))
    assert.equal(v4Res.valid, true)
    assert.equal(v4Res.data?.data.flashcardDecks.length, 0)
    assert.equal(v4Res.data?.data.questionFlashcardProgresses.length, 0)

    // Level 3 v6 backup with QuizSet.flashcardEnabled + questionFlashcardProgresses
    const qSetId = '0195c000-0000-7000-8000-000000000051'
    const qId = '0195c000-0000-7000-8000-000000000052'
    const optId = '0195c000-0000-7000-8000-000000000053'
    const qProgId = '0195c000-0000-7000-8000-000000000054'
    const v6Backup = {
      schemaVersion: EXPORT_SCHEMA_VERSION,
      exportType: 'full_backup',
      exportedAt: ISO,
      app: 'GeminiQuiz',
      data: {
        folders: v5Backup.data.folders,
        tags: [],
        quizSets: [
          {
            id: qSetId,
            folderId: UUID.folder1,
            title: 'Quiz bật Flashcard',
            description: null,
            flashcardEnabled: true,
            createdAt: ISO,
            updatedAt: ISO,
          },
        ],
        quizSetTags: [],
        questions: [
          {
            id: qId,
            quizSetId: qSetId,
            type: 'SINGLE_CHOICE',
            content: 'Câu hỏi mẫu',
            hint: null,
            explanation: null,
            imageUrl: null,
            explanationImageUrl: null,
            caseSensitive: false,
            position: 0,
            createdAt: ISO,
            updatedAt: ISO,
          },
        ],
        questionOptions: [
          { id: optId, questionId: qId, text: 'A', isCorrect: true, explanation: null, position: 0 },
          {
            id: '0195c000-0000-7000-8000-000000000055',
            questionId: qId,
            text: 'B',
            isCorrect: false,
            explanation: null,
            position: 1,
          },
        ],
        quizAttempts: [],
        attemptAnswers: [],
        mistakeRecords: [],
        flashcardDecks: [],
        flashcardDeckTags: [],
        flashcards: [],
        flashcardProgresses: [],
        questionFlashcardProgresses: [
          {
            id: qProgId,
            questionId: qId,
            status: 'LEARNING',
            intervalDays: 3,
            streak: 2,
            reviewCount: 2,
            lapseCount: 0,
            dueAt: '2027-01-02T00:00:00.000Z',
            lastReviewedAt: ISO,
            createdAt: ISO,
            updatedAt: ISO,
          },
        ],
      },
    }
    const v6Res = validateFullBackupJson(JSON.stringify(v6Backup))
    assert.equal(v6Res.valid, true)
    assert.equal(v6Res.data?.data.quizSets[0]?.flashcardEnabled, true)
    assert.equal(v6Res.stats?.questionFlashcardProgresses, 1)

    // Broken FK in questionFlashcardProgresses must fail
    v6Backup.data.questionFlashcardProgresses[0]!.questionId = UUID.missing
    const v6Broken = validateFullBackupJson(JSON.stringify(v6Backup))
    assert.equal(v6Broken.valid, false)
    assert.ok(v6Broken.errors.some((e) => e.code === 'BROKEN_FK'))

    // Legacy v5 backup (missing flashcardEnabled & questionFlashcardProgresses) validates cleanly
    const legacyV5 = {
      ...v5Backup,
      schemaVersion: 5,
      data: {
        ...v5Backup.data,
        flashcardProgresses: [],
      },
    }
    const legacyV5Res = validateFullBackupJson(JSON.stringify(legacyV5))
    assert.equal(legacyV5Res.valid, true)
    assert.equal(legacyV5Res.data?.data.questionFlashcardProgresses.length, 0)
  })
})
