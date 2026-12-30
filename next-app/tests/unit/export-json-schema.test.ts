import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  EXPORT_SCHEMA_VERSION,
  MAX_FOLDER_BRANCH_DEPTH,
  buildContentDispositionHeader,
  buildExportFilename,
  detectExportPackageKind,
  validateFolderBranchJson,
  validateFullBackupJson,
  type FullBackupExportPayload,
} from '../../lib/export-json-schema'

const UUID = {
  folderRoot: '0195b000-0000-7000-8000-000000000001',
  folderChild: '0195b000-0000-7000-8000-000000000002',
  tag1: '0195b000-0000-7000-8000-000000000011',
  tag2: '0195b000-0000-7000-8000-000000000012',
  set1: '0195b000-0000-7000-8000-000000000021',
  q1: '0195b000-0000-7000-8000-000000000031',
  q2: '0195b000-0000-7000-8000-000000000032',
  opt1: '0195b000-0000-7000-8000-000000000041',
  opt2: '0195b000-0000-7000-8000-000000000042',
  attempt1: '0195b000-0000-7000-8000-000000000051',
  ans1: '0195b000-0000-7000-8000-000000000061',
  mistake1: '0195b000-0000-7000-8000-000000000071',
  mistake2: '0195b000-0000-7000-8000-000000000072',
  missing: '0195b000-0000-7000-8000-999999999999',
}

const ISO = '2026-12-30T08:00:00.000Z'

function makeValidFullBackup(): FullBackupExportPayload {
  return {
    schemaVersion: EXPORT_SCHEMA_VERSION,
    exportType: 'full_backup',
    exportedAt: ISO,
    app: 'GeminiQuiz',
    stats: {
      folders: 2,
      tags: 1,
      quizSets: 1,
      quizSetTags: 1,
      questions: 1,
      questionOptions: 2,
      quizAttempts: 1,
      attemptAnswers: 1,
      mistakeRecords: 1,
      flashcardDecks: 0,
      flashcardDeckTags: 0,
      flashcards: 0,
      flashcardProgresses: 0,
      questionFlashcardProgresses: 0,
    },
    data: {
      folders: [
        {
          id: UUID.folderRoot,
          name: 'Tiếng Nhật',
          parentId: null,
          position: 0,
          createdAt: ISO,
          updatedAt: ISO,
        },
        {
          id: UUID.folderChild,
          name: 'N4',
          parentId: UUID.folderRoot,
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
      quizSets: [
        {
          id: UUID.set1,
          folderId: UUID.folderChild,
          title: 'Kanji cơ bản',
          description: 'Ôn tập N4',
          flashcardEnabled: false,
          createdAt: ISO,
          updatedAt: ISO,
        },
      ],
      quizSetTags: [{ quizSetId: UUID.set1, tagId: UUID.tag1, createdAt: ISO }],
      questions: [
        {
          id: UUID.q1,
          quizSetId: UUID.set1,
          type: 'SINGLE_CHOICE',
          content: 'Cách đọc của **出発**?',
          hint: 'Chú ý âm ngắt っ.',
          explanation: 'しゅっぱつ',
          imageUrl: '/api/uploads/kanji.png',
          explanationImageUrl: null,
          caseSensitive: false,
          position: 0,
          createdAt: ISO,
          updatedAt: ISO,
        },
      ],
      questionOptions: [
        {
          id: UUID.opt1,
          questionId: UUID.q1,
          text: 'しゅっぱつ',
          isCorrect: true,
          explanation: 'Đúng.',
          position: 0,
        },
        {
          id: UUID.opt2,
          questionId: UUID.q1,
          text: 'しゅつはつ',
          isCorrect: false,
          explanation: 'Sai.',
          position: 1,
        },
      ],
      quizAttempts: [
        {
          id: UUID.attempt1,
          quizSetId: UUID.set1,
          sourceType: 'QUIZ_SET',
          sourceTitle: 'Kanji cơ bản',
          totalQuestions: 1,
          correctWithoutHintCount: 1,
          correctWithHintCount: 0,
          wrongCount: 0,
          completedAt: ISO,
          createdAt: ISO,
        },
      ],
      attemptAnswers: [
        {
          id: UUID.ans1,
          attemptId: UUID.attempt1,
          questionId: UUID.q1,
          selectedOptionIds: [UUID.opt1],
          submittedText: null,
          isCorrect: true,
          usedHint: false,
          answeredAt: ISO,
        },
      ],
      mistakeRecords: [
        {
          id: UUID.mistake1,
          questionId: UUID.q1,
          status: 'RESOLVED',
          wrongCount: 2,
          firstWrongAt: '2026-12-28T08:00:00.000Z',
          lastWrongAt: '2026-12-29T08:00:00.000Z',
          resolvedAt: ISO,
          resolvedReason: 'AUTO_CORRECT',
          createdAt: '2026-12-28T08:00:00.000Z',
          updatedAt: ISO,
        },
      ],
      flashcardDecks: [],
      flashcardDeckTags: [],
      flashcards: [],
      flashcardProgresses: [],
      questionFlashcardProgresses: [],
    },
  }
}

describe('detectExportPackageKind', () => {
  it('detects legacy Gemini JSON (without exportType) and fenced Markdown as quiz_set', () => {
    const raw = `\uFEFFDưới đây là đề:\n\`\`\`json\n{"title":"Đề mẫu","questions":[]}\n\`\`\``
    const res = detectExportPackageKind(raw)
    assert.equal(res.kind, 'quiz_set')
    assert.equal(res.explicitExportType, false)
    assert.equal(res.extraction.strippedCodeFence, true)
    assert.equal(res.extraction.hadBom, true)
  })

  it('detects explicit quiz_set, folder_branch, full_backup, and rejects unknown exportType', () => {
    const setRes = detectExportPackageKind(
      JSON.stringify({ schemaVersion: 1, exportType: 'quiz_set', title: 'A', questions: [] }),
    )
    assert.equal(setRes.kind, 'quiz_set')
    assert.equal(setRes.explicitExportType, true)

    const branchRes = detectExportPackageKind(
      JSON.stringify({ schemaVersion: 1, exportType: 'folder_branch', rootFolder: {} }),
    )
    assert.equal(branchRes.kind, 'folder_branch')

    const backupRes = detectExportPackageKind(
      JSON.stringify({ schemaVersion: 1, exportType: 'full_backup', data: {} }),
    )
    assert.equal(backupRes.kind, 'full_backup')

    const unknownRes = detectExportPackageKind(
      JSON.stringify({ schemaVersion: 1, exportType: 'flashcards_bundle' }),
    )
    assert.equal(unknownRes.kind, 'unsupported_type')
  })

  it('handles empty input, broken JSON syntax, and non-object root cleanly', () => {
    assert.equal(detectExportPackageKind('   ').kind, 'empty')
    const broken = detectExportPackageKind('{"title": ')
    assert.equal(broken.kind, 'invalid_json')
    assert.equal(broken.location.line, 1)

    const arr = detectExportPackageKind('[1, 2, 3]')
    assert.equal(arr.kind, 'invalid_root')
  })
})

describe('validateFolderBranchJson', () => {
  it('validates a multi-level folder branch including empty quiz sets (with warning) and tags', () => {
    const payload = {
      schemaVersion: EXPORT_SCHEMA_VERSION,
      exportType: 'folder_branch',
      exportedAt: ISO,
      rootFolder: {
        name: 'Tiếng Nhật',
        position: 0,
        quizSets: [
          {
            title: 'Bộ đề soạn dở',
            description: null,
            tags: ['jlpt'],
            questions: [],
          },
        ],
        children: [
          {
            name: 'N4',
            position: 0,
            quizSets: [
              {
                title: 'Kanji N4',
                description: 'Từ ghép',
                tags: ['kanji-n4', 'jlpt'],
                questions: [
                  {
                    id: UUID.q1,
                    type: 'SINGLE_CHOICE',
                    question: 'Cách đọc **出発**?',
                    hint: 'Chú ý っ',
                    explanation: null,
                    imageUrl: null,
                    explanationImageUrl: null,
                    options: [
                      { text: 'しゅっぱつ', isCorrect: true, explanation: 'Đúng' },
                      { text: 'しゅつはつ', isCorrect: false, explanation: 'Sai' },
                    ],
                  },
                ],
              },
            ],
            children: [{ name: 'Thư mục rỗng', position: 1, quizSets: [], children: [] }],
          },
        ],
      },
    }

    const res = validateFolderBranchJson(JSON.stringify(payload))
    assert.equal(res.valid, true)
    assert.ok(res.data)
    assert.equal(res.summary.folderCount, 3)
    assert.equal(res.summary.quizSetCount, 2)
    assert.equal(res.summary.emptyQuizSetCount, 1)
    assert.equal(res.summary.questionCount, 1)
    assert.deepEqual(res.summary.uniqueTagNames, ['jlpt', 'kanji-n4'])
    assert.ok(res.warnings.some((w) => w.code === 'EMPTY_QUESTIONS'))
  })

  it('rejects unsupported schemaVersion, duplicate sibling folder names, duplicate question IDs across sets, and excessive depth', () => {
    const badVersion = validateFolderBranchJson(
      JSON.stringify({
        schemaVersion: 99,
        exportType: 'folder_branch',
        rootFolder: { name: 'Root', position: 0, quizSets: [], children: [] },
      }),
    )
    assert.equal(badVersion.valid, false)
    assert.equal(badVersion.errors[0]?.code, 'UNSUPPORTED_SCHEMA_VERSION')

    const dupSibling = validateFolderBranchJson(
      JSON.stringify({
        schemaVersion: 1,
        exportType: 'folder_branch',
        rootFolder: {
          name: 'Root',
          position: 0,
          quizSets: [],
          children: [
            { name: 'Kanji', position: 0, quizSets: [], children: [] },
            { name: 'kanji', position: 1, quizSets: [], children: [] },
          ],
        },
      }),
    )
    assert.equal(dupSibling.valid, false)
    assert.ok(dupSibling.errors.some((e) => e.code === 'DUPLICATE_SIBLING_FOLDER'))

    const dupQuestionId = validateFolderBranchJson(
      JSON.stringify({
        schemaVersion: 1,
        exportType: 'folder_branch',
        rootFolder: {
          name: 'Root',
          position: 0,
          quizSets: [
            {
              title: 'Set 1',
              questions: [
                {
                  id: UUID.q1,
                  question: 'Q1',
                  hint: 'H',
                  options: [
                    { text: 'A', isCorrect: true, explanation: 'ok' },
                    { text: 'B', isCorrect: false, explanation: 'no' },
                  ],
                },
              ],
            },
            {
              title: 'Set 2',
              questions: [
                {
                  id: UUID.q1,
                  question: 'Q2 trùng ID',
                  hint: 'H',
                  options: [
                    { text: 'A', isCorrect: true, explanation: 'ok' },
                    { text: 'B', isCorrect: false, explanation: 'no' },
                  ],
                },
              ],
            },
          ],
          children: [],
        },
      }),
    )
    assert.equal(dupQuestionId.valid, false)
    assert.ok(dupQuestionId.errors.some((e) => e.code === 'DUPLICATE_QUESTION_ID'))

    // Exceed max nesting depth
    let deepNode: Record<string, unknown> = {
      name: 'Leaf',
      position: 0,
      quizSets: [],
      children: [],
    }
    for (let i = 0; i <= MAX_FOLDER_BRANCH_DEPTH; i += 1) {
      deepNode = { name: `Level ${i}`, position: 0, quizSets: [], children: [deepNode] }
    }
    const tooDeep = validateFolderBranchJson(
      JSON.stringify({ schemaVersion: 1, exportType: 'folder_branch', rootFolder: deepNode }),
    )
    assert.equal(tooDeep.valid, false)
    assert.ok(tooDeep.errors.some((e) => e.code === 'MAX_DEPTH_EXCEEDED'))
  })
})

describe('validateFullBackupJson', () => {
  it('accepts a valid 9-table full backup including mistakeRecords and nullable historical links', () => {
    const backup = makeValidFullBackup()
    backup.data.quizAttempts.push({
      id: '0195b000-0000-7000-8000-000000000052',
      quizSetId: null,
      sourceType: 'CUSTOM_PRACTICE',
      sourceTitle: 'Đề tổng hợp đã xóa',
      totalQuestions: 1,
      correctWithoutHintCount: 0,
      correctWithHintCount: 0,
      wrongCount: 1,
      completedAt: ISO,
      createdAt: ISO,
    })
    backup.data.attemptAnswers.push({
      id: '0195b000-0000-7000-8000-000000000062',
      attemptId: '0195b000-0000-7000-8000-000000000052',
      questionId: null,
      selectedOptionIds: [UUID.opt2],
      submittedText: null,
      isCorrect: false,
      usedHint: false,
      answeredAt: ISO,
    })

    const res = validateFullBackupJson(JSON.stringify(backup))
    assert.equal(res.valid, true)
    assert.equal(res.schemaVersion, EXPORT_SCHEMA_VERSION)
    assert.equal(res.totalErrorCount, 0)
    assert.equal(res.stats?.folders, 2)
    assert.equal(res.stats?.quizAttempts, 2)
    assert.equal(res.stats?.attemptAnswers, 2)
    assert.equal(res.stats?.mistakeRecords, 1)
  })

  it('remains backward-compatible with legacy v1 full backups missing mistakeRecords', () => {
    const v2 = makeValidFullBackup()
    const v1Tables = Object.fromEntries(
      Object.entries(v2.data).filter(([key]) => key !== 'mistakeRecords'),
    )
    const legacyV1 = {
      schemaVersion: 1,
      exportType: 'full_backup',
      exportedAt: ISO,
      app: 'GeminiQuiz',
      data: v1Tables,
    }

    const res = validateFullBackupJson(JSON.stringify(legacyV1))
    assert.equal(res.valid, true)
    assert.equal(res.schemaVersion, 1)
    assert.equal(res.data?.schemaVersion, 1)
    assert.deepEqual(res.data?.data.mistakeRecords, [])
    assert.equal(res.stats?.mistakeRecords, 0)
  })

  it('rejects future schemaVersion, folder cycles, broken FKs, duplicate tag names, invalid attempt counts, and invalid mistakeRecords', () => {
    const future = makeValidFullBackup()
    ;(future as { schemaVersion: number }).schemaVersion = 99
    const futureRes = validateFullBackupJson(JSON.stringify(future))
    assert.equal(futureRes.valid, false)
    assert.equal(futureRes.errors[0]?.code, 'UNSUPPORTED_SCHEMA_VERSION')

    // v2 missing mistakeRecords table
    const missingMistakeTable = makeValidFullBackup()
    const rawMissing = JSON.parse(JSON.stringify(missingMistakeTable)) as {
      data: Record<string, unknown>
    }
    delete rawMissing.data['mistakeRecords']
    const missingTableRes = validateFullBackupJson(JSON.stringify(rawMissing))
    assert.equal(missingTableRes.valid, false)
    assert.ok(missingTableRes.errors.some((e) => e.code === 'MISSING_TABLE'))

    // MistakeRecord status consistency violation (ACTIVE with resolvedAt)
    const badStatus = makeValidFullBackup()
    badStatus.data.mistakeRecords[0]!.status = 'ACTIVE'
    const badStatusRes = validateFullBackupJson(JSON.stringify(badStatus))
    assert.equal(badStatusRes.valid, false)
    assert.ok(badStatusRes.errors.some((e) => e.code === 'INVALID_ROW'))

    // Duplicate questionId in mistakeRecords & broken questionId FK
    const badMistakeLinks = makeValidFullBackup()
    badMistakeLinks.data.mistakeRecords.push({
      ...badMistakeLinks.data.mistakeRecords[0]!,
      id: UUID.mistake2,
    })
    const dupMistakeRes = validateFullBackupJson(JSON.stringify(badMistakeLinks))
    assert.equal(dupMistakeRes.valid, false)
    assert.ok(dupMistakeRes.errors.some((e) => e.code === 'DUPLICATE_MISTAKE_QUESTION'))

    const brokenMistakeFk = makeValidFullBackup()
    brokenMistakeFk.data.mistakeRecords[0]!.questionId = UUID.missing
    const brokenMistakeRes = validateFullBackupJson(JSON.stringify(brokenMistakeFk))
    assert.equal(brokenMistakeRes.valid, false)
    assert.ok(brokenMistakeRes.errors.some((e) => e.code === 'BROKEN_FK'))

    // Folder cycle A <-> B
    const cyclic = makeValidFullBackup()
    cyclic.data.folders[0]!.parentId = UUID.folderChild
    const cyclicRes = validateFullBackupJson(JSON.stringify(cyclic))
    assert.equal(cyclicRes.valid, false)
    assert.ok(cyclicRes.errors.some((e) => e.code === 'FOLDER_CYCLE'))

    // Broken FK on QuizSet.folderId and AttemptAnswer.questionId
    const brokenFk = makeValidFullBackup()
    brokenFk.data.quizSets[0]!.folderId = UUID.missing
    brokenFk.data.attemptAnswers[0]!.questionId = UUID.missing
    const brokenFkRes = validateFullBackupJson(JSON.stringify(brokenFk))
    assert.equal(brokenFkRes.valid, false)
    assert.ok(brokenFkRes.errors.filter((e) => e.code === 'BROKEN_FK').length >= 2)

    // Attempt count check constraint violation
    const badCounts = makeValidFullBackup()
    badCounts.data.quizAttempts[0]!.totalQuestions = 5
    const badCountsRes = validateFullBackupJson(JSON.stringify(badCounts))
    assert.equal(badCountsRes.valid, false)
    assert.ok(badCountsRes.errors.some((e) => e.code === 'INVALID_ROW'))

    // Duplicate normalized Tag name
    const dupTag = makeValidFullBackup()
    dupTag.data.tags.push({
      id: UUID.tag2,
      name: 'KANJI-N4',
      normalizedName: 'kanji-n4',
      createdAt: ISO,
      updatedAt: ISO,
    })
    const dupTagRes = validateFullBackupJson(JSON.stringify(dupTag))
    assert.equal(dupTagRes.valid, false)
    assert.ok(dupTagRes.errors.some((e) => e.code === 'DUPLICATE_TAG_NAME'))

    // SINGLE_CHOICE with 2 correct options
    const twoCorrect = makeValidFullBackup()
    twoCorrect.data.questionOptions[1]!.isCorrect = true
    const twoCorrectRes = validateFullBackupJson(JSON.stringify(twoCorrect))
    assert.equal(twoCorrectRes.valid, false)
    assert.ok(twoCorrectRes.errors.some((e) => e.code === 'INVALID_QUESTION_OPTIONS'))
  })

  it('validates v3 embedded local image assets and rejects unsafe asset filenames or MIME mismatches', () => {
    const assetFilename = '0195b000-0000-7000-8000-000000000888.png'
    const pngBase64 = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).toString(
      'base64',
    )

    // Valid v3 backup with embedded asset
    const withAsset = makeValidFullBackup()
    withAsset.data.questions[0]!.imageUrl = `/api/uploads/${assetFilename}`
    withAsset.assets = {
      [assetFilename]: {
        mimeType: 'image/png',
        base64: pngBase64,
        size: 8,
      },
    }
    const validAssetRes = validateFullBackupJson(JSON.stringify(withAsset))
    assert.equal(validAssetRes.valid, true)
    assert.equal(validAssetRes.assetSummary?.referencedLocalImages, 1)
    assert.equal(validAssetRes.assetSummary?.embeddedAssets, 1)
    assert.equal(validAssetRes.assetSummary?.missingEmbeddedAssets, 0)

    // v2 backup without assets still validates cleanly and counts missing embedded local refs
    const v2WithoutAsset = makeValidFullBackup()
    v2WithoutAsset.schemaVersion = 2
    v2WithoutAsset.data.questions[0]!.imageUrl = `/api/uploads/${assetFilename}`
    const v2Res = validateFullBackupJson(JSON.stringify(v2WithoutAsset))
    assert.equal(v2Res.valid, true)
    assert.equal(v2Res.assetSummary?.referencedLocalImages, 1)
    assert.equal(v2Res.assetSummary?.embeddedAssets, 0)
    assert.equal(v2Res.assetSummary?.missingEmbeddedAssets, 1)

    // Invalid filename (path traversal / SVG) in assets is rejected
    const badFilename = makeValidFullBackup()
    badFilename.assets = {
      '../evil.png': {
        mimeType: 'image/png',
        base64: pngBase64,
        size: 8,
      },
    }
    const badFilenameRes = validateFullBackupJson(JSON.stringify(badFilename))
    assert.equal(badFilenameRes.valid, false)
    assert.ok(badFilenameRes.errors.some((e) => e.code === 'INVALID_ASSET_FILENAME'))

    // Mismatched mimeType vs file extension is rejected
    const badMime = makeValidFullBackup()
    badMime.assets = {
      [assetFilename]: {
        mimeType: 'image/jpeg',
        base64: pngBase64,
        size: 8,
      },
    }
    const badMimeRes = validateFullBackupJson(JSON.stringify(badMime))
    assert.equal(badMimeRes.valid, false)
    assert.ok(badMimeRes.errors.some((e) => e.code === 'ASSET_MIME_MISMATCH'))
  })

  it('validates v4 full backup with all 4 question types and stays backward compatible with v3 backups missing caseSensitive', () => {
    // 1. Legacy v3 backup where question row has no caseSensitive property -> defaults to false
    const legacyV3 = makeValidFullBackup()
    legacyV3.schemaVersion = 3
    const legacyRaw = JSON.parse(JSON.stringify(legacyV3)) as Record<string, unknown>
    const legacyQuestions = (legacyRaw['data'] as Record<string, unknown>)['questions'] as Array<
      Record<string, unknown>
    >
    delete legacyQuestions[0]!['caseSensitive']

    const legacyRes = validateFullBackupJson(JSON.stringify(legacyRaw))
    assert.equal(legacyRes.valid, true, legacyRes.errors.map((e) => e.message).join('; '))
    assert.equal(legacyRes.data?.data.questions[0]?.caseSensitive, false)

    // 2. Full backup v4 containing MULTIPLE_CHOICE, TRUE_FALSE, and FILL_BLANK
    const v4 = makeValidFullBackup()
    const qMc = '0195b000-0000-7000-8000-000000000033'
    const qTf = '0195b000-0000-7000-8000-000000000034'
    const qFb = '0195b000-0000-7000-8000-000000000035'
    v4.data.questions.push(
      {
        id: qMc,
        quizSetId: UUID.set1,
        type: 'MULTIPLE_CHOICE',
        content: 'Chọn 2 đáp án',
        hint: null,
        explanation: null,
        imageUrl: null,
        explanationImageUrl: null,
        caseSensitive: false,
        position: 1,
        createdAt: ISO,
        updatedAt: ISO,
      },
      {
        id: qTf,
        quizSetId: UUID.set1,
        type: 'TRUE_FALSE',
        content: 'Đúng hay Sai?',
        hint: null,
        explanation: null,
        imageUrl: null,
        explanationImageUrl: null,
        caseSensitive: false,
        position: 2,
        createdAt: ISO,
        updatedAt: ISO,
      },
      {
        id: qFb,
        quizSetId: UUID.set1,
        type: 'FILL_BLANK',
        content: 'Điền từ ____',
        hint: null,
        explanation: 'Giải thích',
        imageUrl: null,
        explanationImageUrl: null,
        caseSensitive: true,
        position: 3,
        createdAt: ISO,
        updatedAt: ISO,
      },
    )
    v4.data.questionOptions.push(
      {
        id: '0195b000-0000-7000-8000-000000000101',
        questionId: qMc,
        text: 'A',
        isCorrect: true,
        explanation: null,
        position: 0,
      },
      {
        id: '0195b000-0000-7000-8000-000000000102',
        questionId: qMc,
        text: 'B',
        isCorrect: true,
        explanation: null,
        position: 1,
      },
      {
        id: '0195b000-0000-7000-8000-000000000103',
        questionId: qMc,
        text: 'C',
        isCorrect: false,
        explanation: null,
        position: 2,
      },
      {
        id: '0195b000-0000-7000-8000-000000000104',
        questionId: qTf,
        text: 'Đúng',
        isCorrect: true,
        explanation: null,
        position: 0,
      },
      {
        id: '0195b000-0000-7000-8000-000000000105',
        questionId: qTf,
        text: 'Sai',
        isCorrect: false,
        explanation: null,
        position: 1,
      },
      {
        id: '0195b000-0000-7000-8000-000000000106',
        questionId: qFb,
        text: 'EXPLAIN ANALYZE',
        isCorrect: true,
        explanation: null,
        position: 0,
      },
    )

    const v4Res = validateFullBackupJson(JSON.stringify(v4))
    assert.equal(v4Res.valid, true, v4Res.errors.map((e) => e.message).join('; '))
    assert.equal(v4Res.data?.data.questions[3]?.caseSensitive, true)

    // 3. Reject FILL_BLANK option with isCorrect: false
    v4.data.questionOptions[v4.data.questionOptions.length - 1]!.isCorrect = false
    const badFbRes = validateFullBackupJson(JSON.stringify(v4))
    assert.equal(badFbRes.valid, false)
    assert.ok(badFbRes.errors.some((e) => e.code === 'INVALID_QUESTION_OPTIONS'))
  })
})

describe('buildExportFilename & buildContentDispositionHeader', () => {
  it('generates safe ASCII + UTF-8 filenames for Vietnamese, Japanese, and backup exports', () => {
    const fixedDate = new Date(2026, 11, 30)

    const viFile = buildExportFilename('quiz-set', 'Tiếng Nhật — Đề kiểm tra N4', fixedDate)
    assert.equal(
      viFile.asciiFilename,
      'geminiquiz-quiz-set-tieng-nhat-de-kiem-tra-n4-2026-12-30.json',
    )
    assert.ok(viFile.utf8Filename.includes('Tiếng-Nhật'))
    const header = buildContentDispositionHeader(viFile)
    assert.ok(header.startsWith('attachment; filename="geminiquiz-quiz-set-'))
    assert.ok(header.includes("filename*=UTF-8''"))

    const jpFile = buildExportFilename('folder', '漢字N4テスト', fixedDate)
    assert.equal(jpFile.asciiFilename, 'geminiquiz-folder-n4-2026-12-30.json')
    assert.equal(jpFile.utf8Filename, 'geminiquiz-folder-漢字N4テスト-2026-12-30.json')

    const backupFile = buildExportFilename('backup', undefined, fixedDate)
    assert.equal(backupFile.asciiFilename, 'geminiquiz-backup-2026-12-30.json')
    assert.equal(backupFile.utf8Filename, 'geminiquiz-backup-2026-12-30.json')
  })
})
