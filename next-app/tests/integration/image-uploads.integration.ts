import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { after, before, beforeEach, describe, it } from 'node:test'
import { GET as getUploadedImageRoute } from '../../app/api/uploads/[filename]/route'
import { POST as postUploadRoute } from '../../app/api/uploads/route'
import {
  createQuestion,
  createQuizSet,
  deleteQuestion,
  updateQuestion,
} from '../../features/editor/service'
import { createFolder, deleteFolder, deleteQuizSet } from '../../features/folders/service'
import {
  exportFullBackup,
  getBackupOverviewStats,
} from '../../features/import-export/export-service'
import { restoreFullBackup } from '../../features/import-export/restore-service'
import { EXPORT_SCHEMA_VERSION } from '../../lib/export-json-schema'
import {
  deleteUploadedImageIfUnreferenced,
  getLocalUploadStorageStats,
  sweepOrphanUploads,
} from '../../lib/image-cleanup'
import {
  ImageStorageError,
  readUploadedImageFile,
  saveUploadedImageBuffer,
} from '../../lib/image-storage'
import { MAX_IMAGE_UPLOAD_BYTES, extractManagedUploadFilename } from '../../lib/image-upload-config'
import { createTestDb, resetTestDatabase } from './helpers/test-db'

const testDb = createTestDb()

// Valid minimal binary payloads with genuine file signatures
const VALID_PNG_BYTES = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
  0x89, 0x00, 0x00, 0x00, 0x0a, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
  0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae,
  0x42, 0x60, 0x82,
])
const VALID_JPEG_BYTES = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0xff, 0xd9,
])
const VALID_WEBP_BYTES = Buffer.from([
  0x52, 0x49, 0x46, 0x46, 0x14, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20,
  0x08, 0x00, 0x00, 0x00, 0x30, 0x01, 0x00, 0x9d, 0x01, 0x2a, 0x01, 0x00,
])
const VALID_GIF_BYTES = Buffer.from(
  'GIF89a\x01\x00\x01\x00\x80\x00\x00\xff\xff\xff\x00\x00\x00!\xf9\x04\x00\x00\x00\x00\x00,\x00\x00\x00\x00\x01\x00\x01\x00\x00\x02\x02D\x01\x00;',
  'binary',
)

function buildOptions() {
  return [
    { text: 'Phương án đúng', isCorrect: true, explanation: 'Đúng.' },
    { text: 'Phương án sai', isCorrect: false, explanation: 'Sai.' },
  ]
}

describe('M11 image upload, serving, reference-safe cleanup & v3 backup integration', () => {
  let tempUploadDir = ''
  const originalUploadDirEnv = process.env['UPLOAD_DIR']

  before(async () => {
    tempUploadDir = await fs.mkdtemp(path.join(os.tmpdir(), 'geminiquiz-m11-uploads-'))
    process.env['UPLOAD_DIR'] = tempUploadDir
  })

  beforeEach(async () => {
    await resetTestDatabase(testDb)
    // Clear tempUploadDir between tests
    const entries = await fs.readdir(tempUploadDir)
    for (const entry of entries) {
      await fs.rm(path.join(tempUploadDir, entry), { recursive: true, force: true })
    }
  })

  after(async () => {
    if (originalUploadDirEnv === undefined) {
      delete process.env['UPLOAD_DIR']
    } else {
      process.env['UPLOAD_DIR'] = originalUploadDirEnv
    }
    await resetTestDatabase(testDb)
    if (tempUploadDir) {
      await fs.rm(tempUploadDir, { recursive: true, force: true })
    }
    await testDb.close()
  })

  it('POST /api/uploads and GET /api/uploads/[filename] save, serve with security headers, and reject invalid/oversized/traversal requests', async () => {
    // 1. Upload valid PNG via Route Handler
    const form = new FormData()
    form.append('file', new File([VALID_PNG_BYTES], 'diagram.png', { type: 'image/png' }))
    const postRes = await postUploadRoute(
      new Request('http://localhost:3000/api/uploads', { method: 'POST', body: form }),
    )
    assert.equal(postRes.status, 201)
    const postBody = (await postRes.json()) as {
      ok: boolean
      data: { url: string; filename: string; mimeType: string; size: number }
    }
    assert.equal(postBody.ok, true)
    assert.equal(postBody.data.mimeType, 'image/png')
    assert.equal(postBody.data.size, VALID_PNG_BYTES.byteLength)
    assert.ok(postBody.data.url.startsWith('/api/uploads/'))
    assert.ok(postBody.data.filename.endsWith('.png'))

    // 2. Serve uploaded PNG with hardened security headers
    const getRes = await getUploadedImageRoute(
      new Request(`http://localhost:3000${postBody.data.url}`),
      { params: Promise.resolve({ filename: postBody.data.filename }) },
    )
    assert.equal(getRes.status, 200)
    assert.equal(getRes.headers.get('content-type'), 'image/png')
    assert.equal(getRes.headers.get('x-content-type-options'), 'nosniff')
    assert.equal(getRes.headers.get('content-security-policy'), "default-src 'none'; sandbox")
    assert.match(getRes.headers.get('cache-control') ?? '', /immutable/)
    const servedBytes = Buffer.from(await getRes.arrayBuffer())
    assert.deepEqual(servedBytes, VALID_PNG_BYTES)

    // 3. Reject disguised SVG renamed to .png (Magic Bytes check)
    const svgForm = new FormData()
    svgForm.append(
      'file',
      new File(
        [Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')],
        'evil.png',
        { type: 'image/png' },
      ),
    )
    const svgRes = await postUploadRoute(
      new Request('http://localhost:3000/api/uploads', { method: 'POST', body: svgForm }),
    )
    assert.equal(svgRes.status, 415)
    const svgBody = (await svgRes.json()) as { ok: false; code: string }
    assert.equal(svgBody.ok, false)
    assert.equal(svgBody.code, 'UNSUPPORTED_IMAGE_TYPE')

    // 4. Reject empty file (0 bytes) and oversized file (> 5 MB)
    const emptyForm = new FormData()
    emptyForm.append('file', new File([], 'empty.png', { type: 'image/png' }))
    const emptyRes = await postUploadRoute(
      new Request('http://localhost:3000/api/uploads', { method: 'POST', body: emptyForm }),
    )
    assert.equal(emptyRes.status, 400)

    const oversizedBytes = Buffer.alloc(MAX_IMAGE_UPLOAD_BYTES + 16)
    VALID_PNG_BYTES.copy(oversizedBytes)
    const oversizedForm = new FormData()
    oversizedForm.append('file', new File([oversizedBytes], 'huge.png', { type: 'image/png' }))
    const oversizedRes = await postUploadRoute(
      new Request('http://localhost:3000/api/uploads', { method: 'POST', body: oversizedForm }),
    )
    assert.equal(oversizedRes.status, 413)

    // 5. Reject path traversal & non-existent filenames without leaking disk paths
    for (const badName of [
      '../etc/passwd',
      '..\\secret.png',
      'not-a-uuid.png',
      '0195c000-0000-7000-8000-000000000999.png',
    ]) {
      const badRes = await getUploadedImageRoute(
        new Request('http://localhost:3000/api/uploads/x'),
        { params: Promise.resolve({ filename: badName }) },
      )
      assert.equal(badRes.status, 404)
      const text = await badRes.text()
      assert.equal(text.includes(tempUploadDir), false)
    }

    // 6. Safe deletion refuses referenced files (FILE_IN_USE) and deletes unreferenced files
    const folder = await createFolder(testDb, { name: 'Ảnh tạm', parentId: null })
    const set = await createQuizSet(testDb, { folderId: folder.id, title: 'Bộ đề giữ ảnh' })
    const attachedQ = await createQuestion(testDb, {
      quizSetId: set.id,
      content: 'Câu đang giữ ảnh',
      imageUrl: postBody.data.url,
      options: buildOptions(),
    })

    const blockedDelete = await deleteUploadedImageIfUnreferenced(testDb, postBody.data.filename, {
      uploadDir: tempUploadDir,
    })
    assert.equal(blockedDelete.ok, false)
    if (!blockedDelete.ok) {
      assert.equal(blockedDelete.code, 'FILE_IN_USE')
    }
    assert.ok(await readUploadedImageFile(postBody.data.filename, { uploadDir: tempUploadDir }))

    // Detach image then delete cleanly
    await updateQuestion(
      testDb,
      {
        questionId: attachedQ.id,
        content: 'Câu đã gỡ ảnh',
        imageUrl: null,
        options: attachedQ.options.map((opt) => ({
          id: opt.id,
          text: opt.text,
          isCorrect: opt.isCorrect,
          explanation: opt.explanation,
        })),
      },
      { uploadDir: tempUploadDir },
    )
    assert.equal(
      await readUploadedImageFile(postBody.data.filename, { uploadDir: tempUploadDir }),
      null,
    )

    // Deleting an unreferenced fresh upload removes it cleanly
    const tempUpload = await saveUploadedImageBuffer(VALID_JPEG_BYTES, { uploadDir: tempUploadDir })
    const cleanDelete = await deleteUploadedImageIfUnreferenced(testDb, tempUpload.filename, {
      uploadDir: tempUploadDir,
    })
    assert.equal(cleanDelete.ok, true)
    if (cleanDelete.ok) {
      assert.equal(cleanDelete.deleted, true)
    }
    assert.equal(
      await readUploadedImageFile(tempUpload.filename, { uploadDir: tempUploadDir }),
      null,
    )
  })

  it('stores JPEG/WebP/GIF images, protects shared references on question/set/folder deletion, and cleans up unreferenced files', async () => {
    const imgQ1 = await saveUploadedImageBuffer(VALID_JPEG_BYTES, { uploadDir: tempUploadDir })
    const imgQ1Replaced = await saveUploadedImageBuffer(VALID_WEBP_BYTES, {
      uploadDir: tempUploadDir,
    })
    const imgSharedExp = await saveUploadedImageBuffer(VALID_GIF_BYTES, {
      uploadDir: tempUploadDir,
    })

    const folder = await createFolder(testDb, { name: 'Mạng máy tính', parentId: null })
    const quizSet = await createQuizSet(testDb, {
      folderId: folder.id,
      title: 'TCP/IP & Sơ đồ',
      description: null,
    })

    // 1. Create Q1 with question image + explanation image
    const q1 = await createQuestion(testDb, {
      quizSetId: quizSet.id,
      content: 'Sơ đồ bắt tay 3 bước TCP',
      imageUrl: imgQ1.url,
      explanationImageUrl: imgSharedExp.url,
      options: buildOptions(),
    })
    assert.equal(q1.imageUrl, imgQ1.url)
    assert.equal(q1.explanationImageUrl, imgSharedExp.url)

    // 2. Create Q2 sharing the SAME explanation image URL (e.g. after re-importing an exported set)
    const q2 = await createQuestion(testDb, {
      quizSetId: quizSet.id,
      content: 'Câu thứ 2 dùng chung ảnh giải thích',
      imageUrl: null,
      explanationImageUrl: imgSharedExp.url,
      options: buildOptions(),
    })

    // 3. Updating Q1 to replace imgQ1 with imgQ1Replaced must delete imgQ1 (refCount = 0)
    //    while keeping imgQ1Replaced and imgSharedExp intact
    const updatedQ1 = await updateQuestion(
      testDb,
      {
        questionId: q1.id,
        content: 'Sơ đồ bắt tay 3 bước TCP (đã cập nhật)',
        imageUrl: imgQ1Replaced.url,
        explanationImageUrl: imgSharedExp.url,
        options: q1.options.map((opt) => ({
          id: opt.id,
          text: opt.text,
          isCorrect: opt.isCorrect,
          explanation: opt.explanation,
        })),
      },
      { uploadDir: tempUploadDir },
    )
    assert.equal(updatedQ1.id, q1.id)
    assert.equal(updatedQ1.imageUrl, imgQ1Replaced.url)
    assert.equal(await readUploadedImageFile(imgQ1.filename, { uploadDir: tempUploadDir }), null)
    assert.ok(await readUploadedImageFile(imgQ1Replaced.filename, { uploadDir: tempUploadDir }))

    // 4. Updating Q1 WITHOUT passing imageUrl preserves existing images (backward compatibility)
    const preservedQ1 = await updateQuestion(
      testDb,
      {
        questionId: q1.id,
        content: 'Chỉ sửa chữ không truyền field ảnh',
        options: updatedQ1.options.map((opt) => ({
          id: opt.id,
          text: opt.text,
          isCorrect: opt.isCorrect,
          explanation: opt.explanation,
        })),
      },
      { uploadDir: tempUploadDir },
    )
    assert.equal(preservedQ1.imageUrl, imgQ1Replaced.url)
    assert.equal(preservedQ1.explanationImageUrl, imgSharedExp.url)

    // 5. Deleting Q1 removes imgQ1Replaced (refCount=0) but KEEPS imgSharedExp (still used by Q2!)
    await deleteQuestion(testDb, { questionId: q1.id }, { uploadDir: tempUploadDir })
    assert.equal(
      await readUploadedImageFile(imgQ1Replaced.filename, { uploadDir: tempUploadDir }),
      null,
    )
    assert.ok(await readUploadedImageFile(imgSharedExp.filename, { uploadDir: tempUploadDir }))

    // 6. Deleting the QuizSet removes Q2 and finally cleans up imgSharedExp (now refCount=0)
    await deleteQuizSet(testDb, { id: quizSet.id }, { uploadDir: tempUploadDir })
    assert.equal(
      await readUploadedImageFile(imgSharedExp.filename, { uploadDir: tempUploadDir }),
      null,
    )

    // 7. Recursive folder deletion also cleans up unreferenced images inside nested sets
    const subFolder = await createFolder(testDb, { name: 'Con', parentId: folder.id })
    const subSet = await createQuizSet(testDb, { folderId: subFolder.id, title: 'Bộ đề con' })
    const imgSub = await saveUploadedImageBuffer(VALID_PNG_BYTES, { uploadDir: tempUploadDir })
    await createQuestion(testDb, {
      quizSetId: subSet.id,
      content: 'Câu hỏi trong thư mục con',
      imageUrl: imgSub.url,
      options: buildOptions(),
    })

    await deleteFolder(
      testDb,
      { id: folder.id, mode: 'delete_recursive' },
      { uploadDir: tempUploadDir },
    )
    assert.equal(await readUploadedImageFile(imgSub.filename, { uploadDir: tempUploadDir }), null)
    // Verify q2 variable usage
    assert.ok(q2.id)
  })

  it('reports local storage stats and sweeps only expired unreferenced orphan files', async () => {
    const folder = await createFolder(testDb, { name: 'Kanji', parentId: null })
    const set = await createQuizSet(testDb, { folderId: folder.id, title: 'Kanji N4' })

    const activeImg = await saveUploadedImageBuffer(VALID_PNG_BYTES, { uploadDir: tempUploadDir })
    const oldOrphan = await saveUploadedImageBuffer(VALID_JPEG_BYTES, { uploadDir: tempUploadDir })
    const freshOrphan = await saveUploadedImageBuffer(VALID_WEBP_BYTES, {
      uploadDir: tempUploadDir,
    })

    await createQuestion(testDb, {
      quizSetId: set.id,
      content: 'Câu có ảnh đang dùng',
      imageUrl: activeImg.url,
      options: buildOptions(),
    })

    // Backdate oldOrphan by 20 minutes so it passes the 10-minute grace period
    const twentyMinutesAgo = new Date(Date.now() - 20 * 60 * 1000)
    await fs.utimes(
      path.join(tempUploadDir, oldOrphan.filename),
      twentyMinutesAgo,
      twentyMinutesAgo,
    )

    const statsBefore = await getLocalUploadStorageStats(testDb, { uploadDir: tempUploadDir })
    assert.equal(statsBefore.totalFiles, 3)
    assert.equal(statsBefore.referencedFiles, 1)
    assert.equal(statsBefore.orphanFiles, 1)
    assert.equal(statsBefore.recentUnreferencedFiles, 1)

    const sweep = await sweepOrphanUploads(testDb, { uploadDir: tempUploadDir })
    assert.equal(sweep.deletedCount, 1)
    assert.deepEqual(sweep.deletedFilenames, [oldOrphan.filename])
    assert.equal(sweep.skippedRecentCount, 1)

    // Active image & fresh orphan stay untouched; old orphan is deleted
    assert.ok(await readUploadedImageFile(activeImg.filename, { uploadDir: tempUploadDir }))
    assert.ok(await readUploadedImageFile(freshOrphan.filename, { uploadDir: tempUploadDir }))
    assert.equal(
      await readUploadedImageFile(oldOrphan.filename, { uploadDir: tempUploadDir }),
      null,
    )
  })

  it('Level 3 Backup v3 embeds local images and restores both DB and binary files into a clean upload directory', async () => {
    const folder = await createFolder(testDb, { name: 'Hệ điều hành', parentId: null })
    const set = await createQuizSet(testDb, { folderId: folder.id, title: 'Deadlock' })

    const qImg = await saveUploadedImageBuffer(VALID_PNG_BYTES, { uploadDir: tempUploadDir })
    const expImg = await saveUploadedImageBuffer(VALID_WEBP_BYTES, { uploadDir: tempUploadDir })

    await createQuestion(testDb, {
      quizSetId: set.id,
      content: 'Đồ thị cấp phát tài nguyên',
      imageUrl: qImg.url,
      explanationImageUrl: expImg.url,
      options: buildOptions(),
    })

    const overview = await getBackupOverviewStats(testDb, { uploadDir: tempUploadDir })
    assert.equal(overview.ok, true)
    assert.equal(overview.localImages.referencedFiles, 2)
    assert.equal(overview.localImages.canEmbedInBackup, true)

    // 1. Export full backup WITH embedded assets
    const backupWithAssets = await exportFullBackup(testDb, {
      includeAssets: true,
      uploadDir: tempUploadDir,
    })
    assert.equal(backupWithAssets.payload.schemaVersion, EXPORT_SCHEMA_VERSION)
    assert.ok(backupWithAssets.payload.assets)
    assert.equal(Object.keys(backupWithAssets.payload.assets).length, 2)
    assert.ok(backupWithAssets.payload.assets[qImg.filename])
    assert.ok(backupWithAssets.payload.assets[expImg.filename])

    // 2. Export full backup WITHOUT embedded assets
    const backupWithoutAssets = await exportFullBackup(testDb, {
      includeAssets: false,
      uploadDir: tempUploadDir,
    })
    assert.equal(backupWithoutAssets.payload.assets, undefined)

    // 3. Restore backup WITH assets into a completely fresh empty upload directory + clean DB
    const restoreUploadDir = await fs.mkdtemp(path.join(os.tmpdir(), 'geminiquiz-m11-restore-'))
    try {
      await resetTestDatabase(testDb)

      const restored = await restoreFullBackup(
        testDb,
        {
          kind: 'full_backup',
          rawJson: JSON.stringify(backupWithAssets.payload),
          mode: 'replace',
          confirmReplace: true,
        },
        { uploadDir: restoreUploadDir },
      )

      assert.equal(restored.assets.restored, 2)
      assert.equal(restored.assets.skippedExisting, 0)
      assert.equal(restored.assets.missingLocalRefs, 0)
      assert.equal(restored.assets.failed, 0)

      const restoredQFile = await readUploadedImageFile(qImg.filename, {
        uploadDir: restoreUploadDir,
      })
      const restoredExpFile = await readUploadedImageFile(expImg.filename, {
        uploadDir: restoreUploadDir,
      })
      assert.ok(restoredQFile)
      assert.ok(restoredExpFile)
      assert.deepEqual(restoredQFile.buffer, VALID_PNG_BYTES)
      assert.deepEqual(restoredExpFile.buffer, VALID_WEBP_BYTES)

      // 4. Restoring backup WITHOUT assets into another empty dir reports missingLocalRefs accurately
      const emptyDir = await fs.mkdtemp(path.join(os.tmpdir(), 'geminiquiz-m11-empty-'))
      try {
        const restoredNoAssets = await restoreFullBackup(
          testDb,
          {
            kind: 'full_backup',
            rawJson: JSON.stringify(backupWithoutAssets.payload),
            mode: 'replace',
            confirmReplace: true,
          },
          { uploadDir: emptyDir },
        )
        assert.equal(restoredNoAssets.assets.restored, 0)
        assert.equal(restoredNoAssets.assets.missingLocalRefs, 2)
      } finally {
        await fs.rm(emptyDir, { recursive: true, force: true })
      }
    } finally {
      await fs.rm(restoreUploadDir, { recursive: true, force: true })
    }
  })

  it('rejects mismatched binary signature vs targetFilename when restoring tampered assets', async () => {
    await assert.rejects(
      () =>
        saveUploadedImageBuffer(VALID_JPEG_BYTES, {
          uploadDir: tempUploadDir,
          targetFilename: '0195c000-0000-7000-8000-000000000099.png',
        }),
      (err: unknown) => err instanceof ImageStorageError && err.code === 'UNSUPPORTED_IMAGE_TYPE',
    )

    assert.equal(
      extractManagedUploadFilename('/api/uploads/0195c000-0000-7000-8000-000000000099.png'),
      '0195c000-0000-7000-8000-000000000099.png',
    )
  })
})
