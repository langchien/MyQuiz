import 'dotenv/config'
import fs from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { EXPORT_SCHEMA_VERSION } from '../lib/export-json-schema'
import { createDbClient, type PrismaDb } from '../lib/prisma'
import { resolveE2eDatabaseUrl } from '../playwright.config'
import { resetE2eDatabase } from './helpers/e2e-db'

const PHASE2_QUIZ_JSON = {
  title: 'E2E Phase2 — Kanji & Mạng',
  description: 'Bộ đề kiểm thử trọn luồng Giai đoạn 2 (M6–M9)',
  tags: ['kanji-n4', 'on-thi'],
  questions: [
    {
      type: 'SINGLE_CHOICE',
      question: 'P2-Q1: Cách đọc đúng của **出発** là gì?',
      hint: 'P2-HINT-1: Chú ý biến âm hàng は sau âm ngắt っ.',
      explanation: '出発 = しゅっぱつ (khởi hành).',
      options: [
        { text: 'P2-Q1-CORRECT: しゅっぱつ', isCorrect: true, explanation: 'Đúng.' },
        { text: 'P2-Q1-WRONG: しゅつはつ', isCorrect: false, explanation: 'Sai.' },
      ],
    },
    {
      type: 'SINGLE_CHOICE',
      question: 'P2-Q2: Giao thức nào bảo đảm truyền tin cậy theo kết nối?',
      hint: 'P2-HINT-2: Bắt tay 3 bước.',
      explanation: 'TCP dùng bắt tay 3 bước và ACK.',
      options: [
        { text: 'P2-Q2-CORRECT: TCP', isCorrect: true, explanation: 'Đúng.' },
        { text: 'P2-Q2-WRONG: UDP', isCorrect: false, explanation: 'Sai.' },
      ],
    },
  ],
}

let e2eDb: PrismaDb

test.describe('E2E Giai đoạn 2 (M6–M9): Sửa bài, Tag, Tìm kiếm, Tổng hợp & Export/Restore 3 cấp', () => {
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

  test('M6–M8: sửa câu hỏi giữ nguyên ID, lọc Tag, tìm nhanh Ctrl+K & làm bài tổng hợp', async ({
    page,
  }) => {
    // 1. Tạo nhánh 2 cấp: "Nhánh Cha P2" -> "Nhánh Con P2"
    await page.goto('/')
    await page.locator('main').getByRole('button', { name: 'Tạo thư mục mới' }).click()
    const rootDialog = page.getByRole('dialog', { name: 'Tạo thư mục mới' })
    await rootDialog.getByLabel('Tên thư mục').fill('Nhánh Cha P2')
    await rootDialog.getByRole('button', { name: 'Tạo thư mục' }).click()
    await expect(page).toHaveURL(/\/folders\/[0-9a-f-]+$/i)

    await page.getByRole('button', { name: 'Tạo thư mục con' }).click()
    const childDialog = page.getByRole('dialog', { name: 'Tạo thư mục con' })
    await childDialog.getByLabel('Tên thư mục').fill('Nhánh Con P2')
    await childDialog.getByRole('button', { name: 'Tạo thư mục' }).click()
    const childFolderCardLink = page.locator('main').getByRole('link', { name: /Nhánh Con P2/ })
    await expect(childFolderCardLink).toBeVisible()

    // Vào thư mục con và Import bộ đề kèm Tag
    await childFolderCardLink.click()
    await expect(page.getByRole('heading', { name: 'Nhánh Con P2' })).toBeVisible()

    // Kiểm tra UX Sidebar mới: thanh kéo mặc định 304px, Dữ liệu & Hệ thống ghim footer, nút Thu gọn tất cả hoạt động
    const resizeHandle = page.getByRole('separator', {
      name: 'Kéo để thay đổi độ rộng thanh điều hướng',
    })
    await expect(resizeHandle).toHaveAttribute('aria-valuenow', '304')
    await expect(
      page
        .locator('[data-slot="sidebar-footer"]')
        .getByRole('link', { name: 'Sao lưu & Khôi phục' }),
    ).toBeVisible()
    const collapseAllBtn = page
      .locator('aside')
      .getByRole('button', { name: 'Thu gọn tất cả thư mục' })
    await expect(collapseAllBtn).toBeEnabled()
    await collapseAllBtn.click()
    await expect(page.locator('aside').getByRole('link', { name: 'Nhánh Con P2' })).toBeHidden()
    await expect(collapseAllBtn).toBeDisabled()

    await page.getByRole('button', { name: 'Import vào thư mục này' }).click()
    await expect(page).toHaveURL(/\/import\?folderId=/i)

    await page.getByLabel('Nội dung JSON bộ đề').fill(JSON.stringify(PHASE2_QUIZ_JSON, null, 2))
    await page.getByRole('button', { name: 'Kiểm tra & Xem trước' }).click()
    await page.getByRole('button', { name: 'Lưu bộ đề vào thư mục' }).first().click()
    await expect(page).toHaveURL(/\/sets\/[0-9a-f-]+$/i)

    const initialQuestions = await e2eDb.orm.public.Question.select('id', 'content')
      .orderBy((q) => q.position.asc())
      .all()
    expect(initialQuestions).toHaveLength(2)
    const firstQuestionId = initialQuestions[0]!.id

    // 2. M6: Chỉnh sửa câu 1 trực tiếp và xác minh giữ nguyên questionId
    await page.getByRole('button', { name: 'Chỉnh sửa bộ đề' }).click()
    await expect(page).toHaveURL(/\/sets\/[0-9a-f-]+\/edit$/i)

    await page.getByRole('button', { name: 'Sửa', exact: true }).first().click()
    const editDialog = page.getByRole('dialog', { name: 'Chỉnh sửa câu hỏi' })
    await expect(editDialog).toBeVisible()
    await editDialog
      .getByLabel('Nội dung câu hỏi')
      .fill('P2-Q1 (Đã sửa): Cách đọc chuẩn của **出発** là gì?')
    await editDialog.getByRole('button', { name: 'Lưu thay đổi' }).click()
    await expect(editDialog).toBeHidden({ timeout: 10_000 })
    await expect(page.locator('main').getByText('P2-Q1 (Đã sửa): Cách đọc chuẩn của')).toBeVisible()

    const updatedQ1 = await e2eDb.orm.public.Question.first({ id: firstQuestionId })
    expect(updatedQ1?.content).toContain('P2-Q1 (Đã sửa)')

    // 3. M7: Click Tag trên Sidebar để lọc bộ đề
    await page
      .locator('aside')
      .getByRole('link', { name: /kanji-n4/i })
      .click()
    await expect(page).toHaveURL(/\/tags\/[0-9a-f-]+$/i)
    await expect(page.locator('main').getByText('E2E Phase2 — Kanji & Mạng')).toBeVisible()

    // 4. M8: Tìm kiếm nhanh Ctrl+K
    await page.keyboard.press('Control+k')
    const searchInput = page.getByPlaceholder(/Tìm bộ đề, Tag, thư mục/i)
    await expect(searchInput).toBeVisible()
    await searchInput.fill('Kanji & Mạng')
    await page.getByRole('option', { name: /E2E Phase2 — Kanji & Mạng/i }).click()
    await expect(page).toHaveURL(/\/sets\/[0-9a-f-]+$/i)

    // 5. M8: Làm bài tổng hợp theo thư mục cha (gom đệ quy con)
    await page.locator('aside').getByRole('link', { name: 'Làm bài tổng hợp' }).click()
    await expect(page).toHaveURL(/\/practice\/custom$/i)
    const startCustomBtn = page.getByRole('button', {
      name: /Bắt đầu làm bài tổng hợp \(2 câu\)/,
    })
    await expect(startCustomBtn).toBeVisible()
    await startCustomBtn.click()
    await expect(page).toHaveURL(/\/practice\/custom\/session/i)
    await expect(page.getByText(/Câu 1 \/ 2/)).toBeVisible()
  })

  test('M9: Export 3 cấp độ, Import lại Cấp 1 & Cấp 2, và Restore Cấp 3 (merge + replace 2 bước)', async ({
    page,
  }) => {
    // 1. Tạo nhánh 2 cấp + bộ đề có Tag + 1 phiên lịch sử làm bài
    await page.goto('/')
    await page.locator('main').getByRole('button', { name: 'Tạo thư mục mới' }).click()
    const m9RootDialog = page.getByRole('dialog', { name: 'Tạo thư mục mới' })
    await m9RootDialog.getByLabel('Tên thư mục').fill('Kho Tiếng Nhật M9')
    await m9RootDialog.getByRole('button', { name: 'Tạo thư mục' }).click()
    await expect(page).toHaveURL(/\/folders\/[0-9a-f-]+$/i)
    const rootFolderUrl = page.url()

    await page.getByRole('button', { name: 'Tạo thư mục con' }).click()
    const m9ChildDialog = page.getByRole('dialog', { name: 'Tạo thư mục con' })
    await m9ChildDialog.getByLabel('Tên thư mục').fill('N4 M9')
    await m9ChildDialog.getByRole('button', { name: 'Tạo thư mục' }).click()

    await page.locator('main').getByRole('link', { name: /N4 M9/ }).click()
    await expect(page.getByRole('heading', { name: 'N4 M9' })).toBeVisible()
    await page.getByRole('button', { name: 'Import vào thư mục này' }).click()
    await page.getByLabel('Nội dung JSON bộ đề').fill(JSON.stringify(PHASE2_QUIZ_JSON, null, 2))
    await page.getByRole('button', { name: 'Kiểm tra & Xem trước' }).click()
    await page.getByRole('button', { name: 'Lưu bộ đề vào thư mục' }).first().click()
    await expect(page).toHaveURL(/\/sets\/[0-9a-f-]+$/i)
    const setUrl = page.url()

    // Làm xong 1 phiên để tạo dữ liệu lịch sử thật
    await page.getByRole('button', { name: 'Bắt đầu làm bài' }).click()
    const shuffleSwitch = page.getByRole('switch', { name: 'Đảo thứ tự câu hỏi' })
    if ((await shuffleSwitch.getAttribute('aria-checked')) === 'true') {
      await shuffleSwitch.click()
    }
    await page.getByRole('button', { name: 'Bắt đầu làm bài' }).click()
    await page.getByRole('button', { name: /P2-Q1-CORRECT/ }).click()
    await page.getByRole('button', { name: 'Câu tiếp theo' }).click()
    await page.getByRole('button', { name: /P2-Q2-CORRECT/ }).click()
    await page.getByRole('button', { name: 'Hoàn thành' }).click()
    await expect(page.getByText('Đã lưu lịch sử')).toBeVisible({ timeout: 10_000 })

    // 2. Cấp 1: Xuất 1 bộ đề lẻ (đề trắng) từ trang bộ đề & Import lại qua /import
    await page.goto(setUrl)
    const level1DownloadPromise = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Xuất JSON' }).click()
    const level1Download = await level1DownloadPromise
    const level1Path = await level1Download.path()
    expect(level1Path).toBeTruthy()
    const level1Text = await fs.readFile(level1Path!, 'utf8')
    const level1Json = JSON.parse(level1Text) as Record<string, unknown>
    expect(level1Json.exportType).toBe('quiz_set')
    expect(level1Json.schemaVersion).toBe(EXPORT_SCHEMA_VERSION)
    expect('quizAttempts' in level1Json).toBe(false)

    // Đem file Cấp 1 import lại qua /import thành công
    await page.goto('/import')
    await page.getByLabel('Nội dung JSON bộ đề').fill(level1Text)
    await page.getByRole('button', { name: 'Kiểm tra & Xem trước' }).click()
    await expect(page.getByText('Lỗi bắt buộc').locator('..')).toContainText('0')
    await page.getByRole('button', { name: 'Lưu bộ đề vào thư mục' }).first().click()
    await expect(page).toHaveURL(/\/sets\/[0-9a-f-]+$/i)

    // 3. Cấp 2: Xuất nhánh thư mục từ menu "..." trên trang thư mục gốc & Import lại qua /import
    await page.goto(rootFolderUrl)
    const level2DownloadPromise = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Thao tác thêm với thư mục' }).click()
    await page.getByRole('menuitem', { name: 'Xuất nhánh thư mục (.json)' }).click()
    const level2Download = await level2DownloadPromise
    const level2Path = await level2Download.path()
    expect(level2Path).toBeTruthy()
    const level2Text = await fs.readFile(level2Path!, 'utf8')
    const level2Json = JSON.parse(level2Text) as {
      exportType: string
      rootFolder: { name: string; children: Array<{ name: string }> }
    }
    expect(level2Json.exportType).toBe('folder_branch')
    expect(level2Json.rootFolder.name).toBe('Kho Tiếng Nhật M9')
    expect(level2Json.rootFolder.children[0]?.name).toBe('N4 M9')

    await page.goto('/import')
    await page.getByLabel('Nội dung JSON bộ đề').fill(level2Text)
    await page.getByRole('button', { name: 'Kiểm tra & Xem trước' }).click()
    await expect(page.getByText('Nhánh thư mục (Cấp 2)')).toBeVisible()
    await page.getByRole('button', { name: 'Lưu nhánh thư mục' }).first().click()
    await expect(page).toHaveURL(/\/folders\/[0-9a-f-]+$/i)
    await expect(page.getByRole('heading', { name: 'Kho Tiếng Nhật M9 (Bản sao)' })).toBeVisible()
    await expect(page.locator('main').getByText('N4 M9')).toBeVisible()

    // 4. Cấp 3: Vào /backup từ chân Sidebar -> tải Full Backup
    await page.locator('aside').getByRole('link', { name: 'Sao lưu & Khôi phục' }).click()
    await expect(page).toHaveURL(/\/backup$/i)

    const level3DownloadPromise = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Tải xuống bản sao lưu (.json)' }).click()
    const level3Download = await level3DownloadPromise
    const level3Path = await level3Download.path()
    expect(level3Path).toBeTruthy()
    const level3Text = await fs.readFile(level3Path!, 'utf8')
    const level3Json = JSON.parse(level3Text) as {
      exportType: string
      schemaVersion: number
      stats: { folders: number; quizSets: number; quizAttempts: number }
    }
    expect(level3Json.exportType).toBe('full_backup')
    expect(level3Json.schemaVersion).toBe(EXPORT_SCHEMA_VERSION)
    expect(level3Json.stats.folders).toBe(4)
    expect(level3Json.stats.quizAttempts).toBe(1)

    // 5. Cross-package guard: thả file Full Backup vào /import -> báo và dẫn sang /backup
    await page.goto('/import')
    await page.getByLabel('Nội dung JSON bộ đề').fill(level3Text)
    await page.getByRole('button', { name: 'Kiểm tra & Xem trước' }).click()
    await expect(page.getByText(/Phát hiện tệp Sao lưu toàn bộ/i)).toBeVisible()
    await page.getByRole('button', { name: /Mở trang Sao lưu & Khôi phục/i }).click()
    await expect(page).toHaveURL(/\/backup$/i)

    // 6. Xóa sạch DB -> Khôi phục chế độ Gộp an toàn (merge) qua UI /backup
    await resetE2eDatabase(e2eDb)
    await page.reload()

    const fileInput = page.locator('input[type="file"]')
    await fileInput.setInputFiles({
      name: 'geminiquiz-backup-e2e.json',
      mimeType: 'application/json',
      buffer: Buffer.from(level3Text, 'utf8'),
    })

    await expect(page.getByText('Hợp lệ — Toàn vẹn khóa ngoại')).toBeVisible()
    await page.getByRole('button', { name: 'Khôi phục (Gộp an toàn)' }).click()
    await expect(page.getByText(/Khôi phục thành công \(Gộp an toàn\)/)).toBeVisible({
      timeout: 10_000,
    })

    const attemptsAfterMerge = await e2eDb.orm.public.QuizAttempt.select('id').all()
    expect(attemptsAfterMerge).toHaveLength(1)

    // 7. Tạo thêm thư mục rác rồi kiểm tra chế độ Thay thế toàn bộ (replace) có xác nhận 2 bước
    await e2eDb.orm.public.Folder.create({
      name: 'Rác Trước Replace',
      parentId: null,
      position: 99,
    })

    await page.getByText('Thay thế toàn bộ (Replace)').click()
    await page.getByRole('button', { name: 'Thay thế toàn bộ dữ liệu...' }).click()

    const confirmDialog = page.getByRole('alertdialog')
    await expect(confirmDialog).toBeVisible()
    const confirmAction = confirmDialog.getByRole('button', { name: 'Xác nhận thay thế toàn bộ' })
    await expect(confirmAction).toBeDisabled()

    await confirmDialog.getByPlaceholder('THAY THE').fill('THAY THE')
    await expect(confirmAction).toBeEnabled()
    await confirmAction.click()

    await expect(page.getByText(/Khôi phục thành công \(Thay thế toàn bộ\)/)).toBeVisible({
      timeout: 10_000,
    })

    const foldersAfterReplace = await e2eDb.orm.public.Folder.select('id', 'name').all()
    expect(foldersAfterReplace).toHaveLength(4)
    expect(foldersAfterReplace.some((f) => f.name === 'Rác Trước Replace')).toBe(false)

    const attemptsAfterReplace = await e2eDb.orm.public.QuizAttempt.select('id').all()
    expect(attemptsAfterReplace).toHaveLength(1)
  })
})
