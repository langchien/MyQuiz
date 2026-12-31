import 'dotenv/config'
import fs from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { EXPORT_SCHEMA_VERSION } from '../lib/export-json-schema'
import { createDbClient, type PrismaDb } from '../lib/prisma'
import { resolveE2eDatabaseUrl } from '../playwright.config'
import { resetE2eDatabase } from './helpers/e2e-db'

const MULTI_TYPE_QUIZ_JSON = {
  title: 'E2E Phase4 — Đủ 4 dạng bài M13',
  description: 'Kiểm thử SINGLE_CHOICE, MULTIPLE_CHOICE, TRUE_FALSE và FILL_BLANK',
  tags: ['phase4', 'http'],
  questions: [
    {
      type: 'SINGLE_CHOICE',
      question: 'P4-Q1 (1 đáp án): Mã HTTP tạo tài nguyên thành công là gì?',
      options: [
        { text: 'P4-Q1-OK: 201 Created', isCorrect: true, explanation: 'Đúng.' },
        { text: 'P4-Q1-NO: 204 No Content', isCorrect: false, explanation: 'Sai.' },
      ],
    },
    {
      type: 'MULTIPLE_CHOICE',
      question: 'P4-Q2 (Nhiều đáp án): Chọn các phương thức HTTP idempotent.',
      options: [
        { text: 'P4-Q2-A: GET', isCorrect: true, explanation: 'Đúng.' },
        { text: 'P4-Q2-B: PUT', isCorrect: true, explanation: 'Đúng.' },
        { text: 'P4-Q2-C: POST', isCorrect: false, explanation: 'Sai.' },
      ],
    },
    {
      type: 'TRUE_FALSE',
      question: 'P4-Q3 (Đúng/Sai): 401 và 403 có ý nghĩa giống hệt nhau.',
      options: [
        { text: 'Đúng', isCorrect: false, explanation: 'Sai.' },
        {
          text: 'Sai',
          isCorrect: true,
          explanation: 'Đúng, 401 là xác thực còn 403 là phân quyền.',
        },
      ],
    },
    {
      type: 'FILL_BLANK',
      question: 'P4-Q4 (Điền từ): Header chỉ URI tài nguyên mới tạo cùng mã 201 là ____.',
      acceptedAnswers: ['Location'],
      caseSensitive: false,
      explanation: 'Header Location chỉ URI tài nguyên mới.',
    },
  ],
}

const FLASHCARD_DECK_JSON = {
  exportType: 'flashcard_deck',
  title: 'E2E Flashcard — Kanji & HTTP',
  description: 'Bộ thẻ kiểm thử trọn luồng M14',
  tags: ['kanji-n4', 'flashcard-e2e'],
  cards: [
    {
      front: 'P4-FC1: Cách đọc của **出発**?',
      hint: 'P4-FC1-HINT: Xuất + Phát (biến âm っ + は).',
      back: 'P4-FC1-BACK: **しゅっぱつ** — Khởi hành',
    },
    {
      front: 'P4-FC2: Nghĩa của mã HTTP `201`?',
      back: 'P4-FC2-BACK: **Created** — Đã tạo tài nguyên mới',
    },
  ],
}

let e2eDb: PrismaDb

test.describe('E2E Giai đoạn 4 (M13 & M14): 4 dạng bài & Phân khu Flashcard Độc lập + Backup v5', () => {
  test.beforeAll(async () => {
    e2eDb = createDbClient(resolveE2eDatabaseUrl())
    await resetE2eDatabase(e2eDb)
  })

  test.beforeEach(async () => {
    await resetE2eDatabase(e2eDb)
  })

  test.afterAll(async () => {
    if (e2eDb) {
      try {
        await resetE2eDatabase(e2eDb)
      } finally {
        await e2eDb.close()
      }
    }
  })

  test('M13: Import & làm bài trọn vẹn đủ 4 dạng câu hỏi', async ({ page }) => {
    await page.goto('/')
    await page.locator('main').getByRole('button', { name: 'Tạo thư mục mới' }).click()
    const folderDialog = page.getByRole('dialog', { name: 'Tạo thư mục mới' })
    await folderDialog.getByLabel('Tên thư mục').fill('Kho M13')
    await folderDialog.getByRole('button', { name: 'Tạo thư mục' }).click()
    await expect(page).toHaveURL(/\/folders\/[0-9a-f-]+$/i)

    await page.getByRole('button', { name: 'Import vào thư mục này' }).click()
    await page.getByLabel('Nội dung JSON bộ đề').fill(JSON.stringify(MULTI_TYPE_QUIZ_JSON, null, 2))
    await page.getByRole('button', { name: 'Kiểm tra & Xem trước' }).click()
    await page.getByRole('button', { name: 'Lưu bộ đề vào thư mục' }).first().click()
    await expect(page).toHaveURL(/\/sets\/[0-9a-f-]+$/i)

    await page.getByRole('button', { name: 'Bắt đầu làm bài' }).click()
    const shuffleSwitch = page.getByRole('switch', { name: 'Đảo thứ tự câu hỏi' })
    if ((await shuffleSwitch.getAttribute('aria-checked')) === 'true') {
      await shuffleSwitch.click()
    }
    await page.getByRole('button', { name: 'Bắt đầu làm bài' }).click()

    // Q1: SINGLE_CHOICE
    await expect(page.getByText('Câu 1 / 4')).toBeVisible()
    await page.getByRole('button', { name: /P4-Q1-OK/ }).click()
    await page.getByRole('button', { name: 'Câu tiếp theo' }).click()

    // Q2: MULTIPLE_CHOICE (chọn 2 đáp án đúng rồi bấm Kiểm tra đáp án)
    await expect(page.getByText('Câu 2 / 4')).toBeVisible()
    await page.getByRole('button', { name: /P4-Q2-A/ }).click()
    await page.getByRole('button', { name: /P4-Q2-B/ }).click()
    await page.getByRole('button', { name: /Kiểm tra đáp án/ }).click()
    await expect(page.getByText('Đúng hoàn toàn', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Câu tiếp theo' }).click()

    // Q3: TRUE_FALSE
    await expect(page.getByText('Câu 3 / 4')).toBeVisible()
    await page
      .getByRole('button', { name: /^B\s+Sai$|^A\s+Sai$|Sai/ })
      .first()
      .click()
    await expect(page.getByText('Đúng hoàn toàn', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Câu tiếp theo' }).click()

    // Q4: FILL_BLANK (nhập có khoảng trắng thừa + chữ thường -> vẫn chấm đúng)
    await expect(page.getByText('Câu 4 / 4')).toBeVisible()
    await page.getByLabel('Nhập đáp án của bạn').fill('  location  ')
    await page.getByRole('button', { name: /Kiểm tra đáp án/ }).click()
    await expect(page.getByText('Đúng hoàn toàn', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Hoàn thành' }).click()

    await expect(page.getByText('Đã lưu lịch sử')).toBeVisible({ timeout: 10_000 })
    await expect(page.getByText('100%', { exact: true })).toBeVisible()
  })

  test('M14: Phân khu Flashcard độc lập, Import JSON, Sửa thẻ giữ ID, Học lật thẻ SRS & Backup/Restore v5', async ({
    page,
  }) => {
    // 1. Tạo thư mục dùng chung rồi chuyển Sidebar sang phân khu Flashcard
    await page.goto('/')
    await page.locator('main').getByRole('button', { name: 'Tạo thư mục mới' }).click()
    const folderDialog = page.getByRole('dialog', { name: 'Tạo thư mục mới' })
    await folderDialog.getByLabel('Tên thư mục').fill('Kho Flashcard E2E')
    await folderDialog.getByRole('button', { name: 'Tạo thư mục' }).click()
    await expect(page).toHaveURL(/\/folders\/[0-9a-f-]+$/i)

    // Chuyển sang phân khu Flashcard từ Sidebar
    await page.locator('aside').getByRole('link', { name: 'Tổng quan Flashcard' }).click()
    await expect(page).toHaveURL(/\/flashcards$/i)
    await expect(page.getByRole('heading', { name: 'Kho Flashcard cá nhân' })).toBeVisible()

    // 2. Import JSON bộ thẻ Flashcard qua /import?type=flashcards
    await page.locator('aside').getByRole('link', { name: 'Import JSON' }).click()
    await expect(page).toHaveURL(/\/import\?type=flashcards/i)

    await page.getByLabel('Nội dung JSON bộ đề').fill(JSON.stringify(FLASHCARD_DECK_JSON, null, 2))
    await page.getByRole('button', { name: 'Kiểm tra & Xem trước' }).click()
    await expect(page.getByText('Bộ thẻ Flashcard', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Lưu bộ thẻ vào thư mục' }).first().click()
    await expect(page).toHaveURL(/\/flashcards\/[0-9a-f-]+$/i)
    const deckUrl = page.url()

    const initialCards = await e2eDb.orm.public.Flashcard.select('id', 'front')
      .orderBy((c) => c.position.asc())
      .all()
    expect(initialCards).toHaveLength(2)
    const firstCardId = initialCards[0]!.id

    // 3. Học lật thẻ chế độ Ôn thẻ đến hạn (dùng phím tắt Space, H, 1 lặp lại, 3 Đã nhớ)
    await page.getByRole('button', { name: 'Ôn thẻ đến hạn (2)' }).click()
    await expect(page).toHaveURL(/\/flashcards\/[0-9a-f-]+\/study\?mode=due/i)

    // Thẻ 1: mở gợi ý (H) -> lật (Space) -> bấm 1 (Chưa nhớ) để lặp lại cuối phiên
    await expect(page.getByText('P4-FC1: Cách đọc của')).toBeVisible()
    await page.keyboard.press('h')
    await expect(page.getByText('P4-FC1-HINT:')).toBeVisible()
    await page.keyboard.press('Space')
    await expect(page.getByText('P4-FC1-BACK:')).toBeVisible()
    await page.keyboard.press('1')

    // Chuyển sang Thẻ 2 -> lật -> bấm 3 (Đã nhớ)
    await expect(page.getByText('P4-FC2: Nghĩa của mã HTTP')).toBeVisible()
    await page.keyboard.press('Space')
    await expect(page.getByText('P4-FC2-BACK:')).toBeVisible()
    await page.keyboard.press('3')

    // Quay lại Thẻ 1 (Ôn lại trong phiên) -> lật -> bấm 3 (Đã nhớ) -> Tổng kết
    await expect(page.getByText('Ôn lại trong phiên')).toBeVisible()
    await expect(page.getByText('P4-FC1: Cách đọc của')).toBeVisible()
    await page.keyboard.press('Space')
    await expect(page.getByText('P4-FC1-BACK:')).toBeVisible()
    await page.keyboard.press('3')

    await expect(page.getByText('Hoàn thành phiên học Flashcard!')).toBeVisible()
    await expect(page.getByText('50%', { exact: true })).toBeVisible()

    // Quay về bộ thẻ -> số thẻ đến hạn hôm nay phải còn 0
    await page.locator('main').getByRole('button', { name: 'Quay về bộ thẻ' }).click()
    await expect(page).toHaveURL(deckUrl)
    await expect(page.getByRole('button', { name: 'Ôn thẻ đến hạn (0)' })).toBeDisabled()

    // 4. Sửa thẻ 1 và xác minh giữ nguyên ID & tiến độ SRS
    await page.getByRole('button', { name: 'Chỉnh sửa bộ thẻ' }).click()
    await expect(page).toHaveURL(/\/flashcards\/[0-9a-f-]+\/edit$/i)
    await page.getByRole('button', { name: 'Sửa', exact: true }).first().click()
    const editDialog = page.getByRole('dialog', { name: 'Chỉnh sửa thẻ Flashcard' })
    await editDialog
      .getByLabel('Mặt trước (Câu hỏi / Từ vựng / Kanji)')
      .fill('P4-FC1 (Đã sửa): Cách đọc của **出発**?')
    await editDialog.getByRole('button', { name: 'Lưu thay đổi' }).click()
    await expect(editDialog).toBeHidden({ timeout: 10_000 })

    const updatedCard = await e2eDb.orm.public.Flashcard.include('progress', (p) =>
      p.select('intervalDays', 'lapseCount'),
    ).first({ id: firstCardId })
    expect(updatedCard?.front).toContain('P4-FC1 (Đã sửa)')
    expect(updatedCard?.progress?.intervalDays).toBe(1)
    expect(updatedCard?.progress?.lapseCount).toBe(1)

    // 5. Xuất bộ thẻ lẻ JSON (Cấp 1) & Full Backup v5 (Cấp 3) + Restore
    await page.goto(deckUrl)
    const deckDownloadPromise = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Xuất JSON' }).click()
    const deckDownload = await deckDownloadPromise
    const deckPath = await deckDownload.path()
    const deckExportJson = JSON.parse(await fs.readFile(deckPath!, 'utf8')) as {
      exportType: string
      schemaVersion: number
      cards: unknown[]
    }
    expect(deckExportJson.exportType).toBe('flashcard_deck')
    expect(deckExportJson.schemaVersion).toBe(EXPORT_SCHEMA_VERSION)
    expect(deckExportJson.cards).toHaveLength(2)

    await page.goto('/backup')
    const backupDownloadPromise = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Tải xuống bản sao lưu (.json)' }).click()
    const backupDownload = await backupDownloadPromise
    const backupText = await fs.readFile((await backupDownload.path())!, 'utf8')
    const backupJson = JSON.parse(backupText) as {
      schemaVersion: number
      stats: { flashcardDecks: number; flashcards: number; flashcardProgresses: number }
    }
    expect(backupJson.schemaVersion).toBe(EXPORT_SCHEMA_VERSION)
    expect(backupJson.stats.flashcardDecks).toBe(1)
    expect(backupJson.stats.flashcards).toBe(2)
    expect(backupJson.stats.flashcardProgresses).toBe(2)

    // Xóa DB và khôi phục bằng bản sao lưu v5
    await resetE2eDatabase(e2eDb)
    await page.reload()

    await page.locator('input[type="file"]').setInputFiles({
      name: 'geminiquiz-backup-v5-e2e.json',
      mimeType: 'application/json',
      buffer: Buffer.from(backupText, 'utf8'),
    })
    await expect(page.getByText('Hợp lệ — Toàn vẹn khóa ngoại')).toBeVisible()
    await page.getByRole('button', { name: 'Khôi phục (Gộp an toàn)' }).click()
    await expect(page.getByText(/Khôi phục thành công \(Gộp an toàn\)/)).toBeVisible({
      timeout: 10_000,
    })

    const restoredDecks = await e2eDb.orm.public.FlashcardDeck.select('id').all()
    const restoredProgresses = await e2eDb.orm.public.FlashcardProgress.select('id').all()
    expect(restoredDecks).toHaveLength(1)
    expect(restoredProgresses).toHaveLength(2)
  })

  test('Hybrid Opt-in: Bật Flashcard trên QuizSet, ẩn đáp án + nút Xem các phương án (C), giữ SRS khi tắt & bật lại', async ({
    page,
  }) => {
    // 1. Tạo thư mục và Import bộ đề M13 đủ 4 dạng bài
    await page.goto('/')
    await page.locator('main').getByRole('button', { name: 'Tạo thư mục mới' }).click()
    const folderDialog = page.getByRole('dialog', { name: 'Tạo thư mục mới' })
    await folderDialog.getByLabel('Tên thư mục').fill('Kho Hybrid E2E')
    await folderDialog.getByRole('button', { name: 'Tạo thư mục' }).click()
    await expect(page).toHaveURL(/\/folders\/[0-9a-f-]+$/i)

    await page.getByRole('button', { name: 'Import vào thư mục này' }).click()
    await page.getByLabel('Nội dung JSON bộ đề').fill(JSON.stringify(MULTI_TYPE_QUIZ_JSON, null, 2))
    await page.getByRole('button', { name: 'Kiểm tra & Xem trước' }).click()
    await page.getByRole('button', { name: 'Lưu bộ đề vào thư mục' }).first().click()
    await expect(page).toHaveURL(/\/sets\/[0-9a-f-]+$/i)
    const setUrl = page.url()

    // 2. Mặc định chưa bật Flashcard -> chuyển sang /flashcards phải thấy 0 bộ thẻ; Sidebar chỉ hiện thư mục (ẩn mục lá)
    await page.goto('/flashcards')
    await expect(page.locator('main').getByText('E2E Phase4 — Đủ 4 dạng bài M13')).toBeHidden()
    await expect(page.locator('aside').getByText('E2E Phase4 — Đủ 4 dạng bài M13')).toBeHidden()
    const hybridFolderItem = page
      .locator('aside li')
      .filter({ hasText: 'Kho Hybrid E2E' })
    await expect(hybridFolderItem.getByRole('link', { name: 'Kho Hybrid E2E' })).toBeVisible()
    await expect(hybridFolderItem.locator('[data-slot="sidebar-menu-badge"]')).toHaveCount(0)

    // 3. Quay lại /sets/[id] và bật công tắc "Học dạng Flashcard (SRS)"
    await page.goto(setUrl)
    const flashcardSwitch = page.getByRole('switch', { name: 'Học dạng Flashcard (SRS)' })
    await expect(flashcardSwitch).toHaveAttribute('aria-checked', 'false')
    await flashcardSwitch.click()
    await expect(flashcardSwitch).toHaveAttribute('aria-checked', 'true')
    await expect(page.getByRole('button', { name: 'Học Flashcard (4)' })).toBeVisible()

    // Kiểm tra bộ đề đã xuất hiện trong main (/flashcards & /flashcards/folders/[id]) và Sidebar hiển thị badge 1 (ẩn mục lá)
    await page.goto('/flashcards')
    await expect(page.locator('main').getByText('E2E Phase4 — Đủ 4 dạng bài M13')).toBeVisible()
    await expect(page.locator('main').getByText('Từ Trắc nghiệm')).toBeVisible()
    await expect(page.locator('aside').getByText('E2E Phase4 — Đủ 4 dạng bài M13')).toBeHidden()
    await expect(hybridFolderItem.locator('[data-slot="sidebar-menu-badge"]')).toHaveText('1')
    await hybridFolderItem.getByRole('link', { name: 'Kho Hybrid E2E' }).click()
    await expect(page).toHaveURL(/\/flashcards\/folders\/[0-9a-f-]+$/i)
    await expect(page.locator('main').getByText('E2E Phase4 — Đủ 4 dạng bài M13')).toBeVisible()

    // 4. Vào học Flashcard trực tiếp từ trang bộ thẻ -> kiểm tra mặt trước ẩn phương án + nút Xem các phương án (C)
    await page.goto(setUrl)
    await page.getByRole('button', { name: 'Học Flashcard (4)' }).click()
    await expect(page).toHaveURL(/\/flashcards\/quiz\/[0-9a-f-]+\/study\?mode=due/i)

    // Thẻ 1 (SINGLE_CHOICE): các phương án phải ẨN mặc định
    await expect(page.getByText('P4-Q1 (1 đáp án):')).toBeVisible()
    await expect(page.getByText('P4-Q1-OK: 201 Created')).toBeHidden()
    await expect(page.getByText('P4-Q1-NO: 204 No Content')).toBeHidden()

    // Bấm phím C để mở các phương án (chỉ hiển thị trung tính, chưa lộ đáp án)
    await page.keyboard.press('c')
    await expect(page.getByText('Các phương án lựa chọn')).toBeVisible()
    await expect(page.getByText('P4-Q1-OK: 201 Created')).toBeVisible()
    await expect(page.getByText('P4-Q1-NO: 204 No Content')).toBeVisible()

    // Lật thẻ (Space) -> thấy Đáp án đúng -> đánh giá 3 (Đã nhớ)
    await page.keyboard.press('Space')
    await expect(page.getByText('Đáp án đúng:')).toBeVisible()
    await page.keyboard.press('3')

    // Thẻ 2 (MULTIPLE_CHOICE): ẩn mặc định -> lật -> đánh giá 3
    await expect(page.getByText('P4-Q2 (Nhiều đáp án):')).toBeVisible()
    await expect(page.getByText('P4-Q2-A: GET')).toBeHidden()
    await page.keyboard.press('Space')
    await expect(page.getByText('Các đáp án đúng:')).toBeVisible()
    await page.keyboard.press('3')

    // Thẻ 3 (TRUE_FALSE): có nút Xem các phương án (C) -> lật -> đánh giá 3
    await expect(page.getByText('P4-Q3 (Đúng/Sai):')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Xem các phương án (C)' })).toBeVisible()
    await page.keyboard.press('Space')
    await page.keyboard.press('3')

    // Thẻ 4 (FILL_BLANK): KHÔNG hiện nút Xem các phương án (C) để tránh lộ đáp án
    await expect(page.getByText('P4-Q4 (Điền từ):')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Xem các phương án (C)' })).toBeHidden()
    await page.keyboard.press('Space')
    await expect(page.getByText('Đáp án: Location')).toBeVisible()
    await page.keyboard.press('3')

    await expect(page.getByText('Hoàn thành phiên học Flashcard!')).toBeVisible()

    // 5. Quay về trang chi tiết Flashcard của QuizSet -> số thẻ đến hạn còn 0
    await page.locator('main').getByRole('button', { name: 'Quay về bộ thẻ' }).click()
    await expect(page).toHaveURL(/\/flashcards\/quiz\/[0-9a-f-]+$/i)
    await expect(page.getByRole('button', { name: 'Ôn thẻ đến hạn (0)' })).toBeDisabled()

    // 6. Tắt công tắc trên /sets/[id] -> ẩn khỏi /flashcards nhưng bật lại vẫn giữ 0 thẻ đến hạn (đã học xong)
    await page.goto(setUrl)
    const switchAgain = page.getByRole('switch', { name: 'Học dạng Flashcard (SRS)' })
    await switchAgain.click()
    await expect(switchAgain).toHaveAttribute('aria-checked', 'false')
    await expect(page.getByText('Đã tắt chế độ Flashcard cho bộ đề')).toBeVisible({
      timeout: 10_000,
    })

    await page.goto('/flashcards')
    await expect(page.locator('main').getByText('E2E Phase4 — Đủ 4 dạng bài M13')).toBeHidden()
    await expect(page.locator('aside').getByText('E2E Phase4 — Đủ 4 dạng bài M13')).toBeHidden()
    await expect(hybridFolderItem.locator('[data-slot="sidebar-menu-badge"]')).toHaveCount(0)

    await page.goto(setUrl)
    await page.getByRole('switch', { name: 'Học dạng Flashcard (SRS)' }).click()
    await expect(page.getByText('Đã xong hôm nay')).toBeVisible()
  })
})
