import assert from 'node:assert/strict'
import path from 'node:path'
import { describe, it } from 'node:test'
import {
  ImageStorageError,
  detectImageSignature,
  resolveSafeUploadFilePath,
} from '../../lib/image-storage'
import {
  MAX_IMAGE_UPLOAD_BYTES,
  buildManagedUploadUrl,
  extractManagedUploadFilename,
  formatImageByteSize,
  getExtensionFromFilename,
  getMimeTypeForExtension,
  isSafeUploadFilename,
  validateImageFileMetaClient,
} from '../../lib/image-upload-config'
import { isValidImageUrl } from '../../lib/quiz-json-schema'

const VALID_PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00])
const VALID_JPEG = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10])
const VALID_GIF87A = Uint8Array.from([0x47, 0x49, 0x46, 0x38, 0x37, 0x61, 0x01, 0x00])
const VALID_GIF89A = Uint8Array.from([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x01, 0x00])
const VALID_WEBP = Uint8Array.from([
  0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38,
])
const FAKE_RIFF_WAV = Uint8Array.from([
  0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x41, 0x56, 0x45,
])

const SAMPLE_UUID = '0195c000-0000-7000-8000-000000000abc'

describe('image-storage magic bytes detection', () => {
  it('recognizes PNG, JPEG, GIF87a, GIF89a, and WebP signatures', () => {
    assert.deepEqual(detectImageSignature(VALID_PNG), { mimeType: 'image/png', ext: 'png' })
    assert.deepEqual(detectImageSignature(VALID_JPEG), { mimeType: 'image/jpeg', ext: 'jpg' })
    assert.deepEqual(detectImageSignature(VALID_GIF87A), { mimeType: 'image/gif', ext: 'gif' })
    assert.deepEqual(detectImageSignature(VALID_GIF89A), { mimeType: 'image/gif', ext: 'gif' })
    assert.deepEqual(detectImageSignature(VALID_WEBP), { mimeType: 'image/webp', ext: 'webp' })
  })

  it('rejects SVG, HTML, plain text, RIFF WAV, and empty/short buffers', () => {
    const svg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
    )
    const html = Buffer.from('<!doctype html><html><body>hi</body></html>')
    const txt = Buffer.from('not an image at all')

    assert.equal(detectImageSignature(svg), null)
    assert.equal(detectImageSignature(html), null)
    assert.equal(detectImageSignature(txt), null)
    assert.equal(detectImageSignature(FAKE_RIFF_WAV), null)
    assert.equal(detectImageSignature(new Uint8Array(0)), null)
    assert.equal(detectImageSignature(new Uint8Array([0x89, 0x50])), null)
  })
})

describe('image-upload-config filename & path traversal safety', () => {
  it('accepts strictly formatted <uuid>.<allowedExt> filenames and extracts managed URLs', () => {
    const filename = `${SAMPLE_UUID}.png`
    assert.equal(isSafeUploadFilename(filename), true)
    assert.equal(isSafeUploadFilename(`${SAMPLE_UUID.toUpperCase()}.WEBP`), true)
    assert.equal(getExtensionFromFilename(filename), 'png')
    assert.equal(getMimeTypeForExtension('webp'), 'image/webp')
    assert.equal(buildManagedUploadUrl(filename), `/api/uploads/${filename}`)
    assert.equal(
      extractManagedUploadFilename(`/api/uploads/${SAMPLE_UUID.toUpperCase()}.JPG`),
      `${SAMPLE_UUID}.jpg`,
    )
  })

  it('rejects path traversal, SVG extensions, nested paths, and external URLs', () => {
    const badNames = [
      '../secret.png',
      '..\\secret.png',
      'sub/file.png',
      `${SAMPLE_UUID}.svg`,
      `${SAMPLE_UUID}.html`,
      `${SAMPLE_UUID}.jpeg`,
      'diagram.png',
      `${SAMPLE_UUID}.png?x=1`,
      `${SAMPLE_UUID}.png\u0000.jpg`,
    ]

    for (const bad of badNames) {
      assert.equal(isSafeUploadFilename(bad), false, `expected invalid filename: ${bad}`)
      assert.throws(
        () => resolveSafeUploadFilePath(bad, path.resolve('/tmp/uploads-test')),
        (err: unknown) => err instanceof ImageStorageError && err.code === 'INVALID_FILENAME',
      )
    }

    assert.equal(extractManagedUploadFilename('https://example.com/a.png'), null)
    assert.equal(extractManagedUploadFilename('/api/uploads/../secret.png'), null)
    assert.equal(extractManagedUploadFilename('/api/uploads/diagram.png'), null)
    assert.equal(extractManagedUploadFilename(null), null)

    // Encoded traversal blocked by isValidImageUrl too
    assert.equal(isValidImageUrl('/api/uploads/%2e%2e/secret.png'), false)
    assert.equal(isValidImageUrl('/api/uploads/%5csecret.png'), false)
    assert.equal(isValidImageUrl('/api/uploads/a\\b.png'), false)
  })

  it('resolves safe filename strictly inside target uploadDir', () => {
    const baseDir = path.resolve(process.cwd(), 'tmp-test-uploads')
    const resolved = resolveSafeUploadFilePath(`${SAMPLE_UUID}.png`, baseDir)
    assert.equal(resolved, path.join(baseDir, `${SAMPLE_UUID}.png`))
  })
})

describe('validateImageFileMetaClient & formatImageByteSize', () => {
  it('accepts valid raster images within 5 MB limit', () => {
    assert.deepEqual(
      validateImageFileMetaClient({ name: 'diagram.png', size: 128_000, type: 'image/png' }),
      { ok: true },
    )
    assert.deepEqual(
      validateImageFileMetaClient({
        name: 'photo.jpg',
        size: MAX_IMAGE_UPLOAD_BYTES,
        type: 'image/jpeg',
      }),
      { ok: true },
    )
    // Empty MIME fallback checks allowed extension
    assert.deepEqual(validateImageFileMetaClient({ name: 'shot.webp', size: 1024, type: '' }), {
      ok: true,
    })
  })

  it('rejects empty files, oversized files, SVG, and non-image MIME types', () => {
    const emptyRes = validateImageFileMetaClient({ name: 'a.png', size: 0, type: 'image/png' })
    assert.equal(emptyRes.ok, false)
    if (!emptyRes.ok) assert.equal(emptyRes.code, 'EMPTY_FILE')

    const largeRes = validateImageFileMetaClient({
      name: 'huge.png',
      size: MAX_IMAGE_UPLOAD_BYTES + 1,
      type: 'image/png',
    })
    assert.equal(largeRes.ok, false)
    if (!largeRes.ok) assert.equal(largeRes.code, 'FILE_TOO_LARGE')

    const svgMime = validateImageFileMetaClient({
      name: 'vector.svg',
      size: 2048,
      type: 'image/svg+xml',
    })
    assert.equal(svgMime.ok, false)
    if (!svgMime.ok) assert.equal(svgMime.code, 'UNSUPPORTED_IMAGE_TYPE')

    const svgExt = validateImageFileMetaClient({
      name: 'sneaky.svg',
      size: 2048,
      type: '',
    })
    assert.equal(svgExt.ok, false)
    if (!svgExt.ok) assert.equal(svgExt.code, 'UNSUPPORTED_IMAGE_TYPE')

    const pdf = validateImageFileMetaClient({
      name: 'doc.pdf',
      size: 2048,
      type: 'application/pdf',
    })
    assert.equal(pdf.ok, false)
    if (!pdf.ok) assert.equal(pdf.code, 'UNSUPPORTED_IMAGE_TYPE')
  })

  it('formats byte sizes cleanly', () => {
    assert.equal(formatImageByteSize(512), '512 B')
    assert.equal(formatImageByteSize(2048), '2.0 KB')
    assert.equal(formatImageByteSize(5 * 1024 * 1024), '5.00 MB')
  })
})
