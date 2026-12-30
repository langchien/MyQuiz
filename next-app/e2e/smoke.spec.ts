import 'dotenv/config'
import { expect, test } from '@playwright/test'
import { all } from '@prisma/orm-postgres/orm-client'
import { createDbClient, type PrismaDb } from '../lib/prisma'

function resolveE2eDatabaseUrl(): string {
  const isCi = Boolean(process.env['CI'] && process.env['CI'] !== 'false')
  const testUrl = process.env['TEST_DATABASE_URL']?.trim()
  const devUrl = process.env['DATABASE_URL']?.trim()

  if (testUrl) {
    if (!isCi && devUrl && testUrl === devUrl) {
      throw new Error(
        'An toàn dữ liệu: TEST_DATABASE_URL không được trùng với DATABASE_URL trên máy local. Hãy trỏ TEST_DATABASE_URL sang database test riêng (gemini_quiz_test).',
      )
    }
    return testUrl
  }

  if (isCi && devUrl) {
    return devUrl
  }

  throw new Error(
    'Thiếu biến môi trường TEST_DATABASE_URL. Hãy cấu hình TEST_DATABASE_URL trỏ tới database test riêng (ví dụ gemini_quiz_test) trước khi chạy E2E.',
  )
}

async function resetE2eDatabase(db: PrismaDb): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.orm.public.AttemptAnswer.where(all()).deleteAll()
    await tx.orm.public.QuizAttempt.where(all()).deleteAll()
    await tx.orm.public.QuizSetTag.where(all()).deleteAll()
    await tx.orm.public.Tag.where(all()).deleteAll()
    await tx.orm.public.QuestionOption.where(all()).deleteAll()
    await tx.orm.public.Question.where(all()).deleteAll()
    await tx.orm.public.QuizSet.where(all()).deleteAll()
    await tx.orm.public.Folder.where(all()).updateAll({ parentId: null })
    await tx.orm.public.Folder.where(all()).deleteAll()
  })
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

const FOLDER_NAME = 'E2E Smoke MVP'
const QUIZ_TITLE = 'E2E Smoke — Bộ đề 3 câu MVP'

const Q1 = {
  content: 'E2E-Q1: Giao thức nào hoạt động ở tầng Transport và đảm bảo truyền tin cậy?',
  hint: 'E2E-HINT-1: Giao thức này sử dụng bắt tay 3 bước trước khi truyền dữ liệu.',
  correct: 'E2E-Q1-OPT-CORRECT: TCP (Transmission Control Protocol)',
  wrongA: 'E2E-Q1-OPT-WRONG-A: UDP (User Datagram Protocol)',
  wrongB: 'E2E-Q1-OPT-WRONG-B: ICMP (Internet Control Message Protocol)',
  wrongC: 'E2E-Q1-OPT-WRONG-C: ARP (Address Resolution Protocol)',
}

const Q2 = {
  content:
    'E2E-Q2: Phương thức HTTP nào có tính idempotent để cập nhật toàn bộ tài nguyên tại URI xác định?',
  hint: 'E2E-HINT-2: Không phải POST và cũng không phải PATCH.',
  correct: 'E2E-Q2-OPT-CORRECT: PUT',
  wrongA: 'E2E-Q2-OPT-WRONG-A: POST',
  wrongB: 'E2E-Q2-OPT-WRONG-B: PATCH',
  wrongC: 'E2E-Q2-OPT-WRONG-C: CONNECT',
}

const Q3 = {
  content: 'E2E-Q3: Cấu trúc dữ liệu nào tuân theo nguyên tắc FIFO (vào trước ra trước)?',
  hint: 'E2E-HINT-3: Hãy nghĩ tới hàng đợi xếp hàng mua vé.',
  correct: 'E2E-Q3-OPT-CORRECT: Queue (Hàng đợi)',
  wrongPick: 'E2E-Q3-OPT-WRONG-PICK: Stack (Ngăn xếp)',
  wrongB: 'E2E-Q3-OPT-WRONG-B: Binary Heap (Đống nhị phân)',
  wrongC: 'E2E-Q3-OPT-WRONG-C: Hash Map (Bảng băm)',
  wrongPickExplanation:
    'E2E-Q3-EXP-WRONG: Stack hoạt động theo nguyên tắc LIFO (vào sau ra trước), không phải FIFO.',
  correctExplanation:
    'E2E-Q3-EXP-CORRECT: Queue lấy phần tử ở đầu hàng ra trước nên đảm bảo đúng nguyên tắc FIFO.',
}

const SMOKE_QUIZ_PAYLOAD = {
  title: QUIZ_TITLE,
  description: 'Bộ đề deterministic phục vụ kiểm thử E2E MVP từ tạo thư mục đến lưu lịch sử.',
  questions: [
    {
      type: 'SINGLE_CHOICE',
      question: Q1.content,
      hint: Q1.hint,
      explanation: 'TCP thuộc tầng Transport, cung cấp cơ chế xác nhận và truyền lại gói tin.',
      options: [
        {
          text: Q1.correct,
          isCorrect: true,
          explanation: 'TCP đảm bảo thứ tự và độ tin cậy bằng cơ chế ACK và bắt tay 3 bước.',
        },
        {
          text: Q1.wrongA,
          isCorrect: false,
          explanation: 'UDP không kết nối và không đảm bảo truyền tin cậy.',
        },
        {
          text: Q1.wrongB,
          isCorrect: false,
          explanation: 'ICMP chủ yếu dùng để chẩn đoán lỗi mạng như ping/traceroute.',
        },
        {
          text: Q1.wrongC,
          isCorrect: false,
          explanation: 'ARP ánh xạ địa chỉ IP sang địa chỉ MAC ở tầng liên kết dữ liệu.',
        },
      ],
    },
    {
      type: 'SINGLE_CHOICE',
      question: Q2.content,
      hint: Q2.hint,
      explanation: 'PUT thay thế toàn bộ biểu diễn tài nguyên và có tính idempotent.',
      options: [
        {
          text: Q2.correct,
          isCorrect: true,
          explanation: 'Gọi PUT lặp lại nhiều lần với cùng payload sẽ cho cùng trạng thái đích.',
        },
        {
          text: Q2.wrongA,
          isCorrect: false,
          explanation: 'POST thường tạo tài nguyên mới và không đảm bảo idempotent.',
        },
        {
          text: Q2.wrongB,
          isCorrect: false,
          explanation: 'PATCH cập nhật một phần tài nguyên và không nhất thiết idempotent.',
        },
        {
          text: Q2.wrongC,
          isCorrect: false,
          explanation: 'CONNECT dùng để thiết lập đường hầm kết nối TCP tới máy chủ.',
        },
      ],
    },
    {
      type: 'SINGLE_CHOICE',
      question: Q3.content,
      hint: Q3.hint,
      explanation: 'FIFO nghĩa là First In, First Out — phần tử vào trước được xử lý trước.',
      options: [
        {
          text: Q3.correct,
          isCorrect: true,
          explanation: Q3.correctExplanation,
        },
        {
          text: Q3.wrongPick,
          isCorrect: false,
          explanation: Q3.wrongPickExplanation,
        },
        {
          text: Q3.wrongB,
          isCorrect: false,
          explanation: 'Binary Heap ưu tiên phần tử lớn nhất hoặc nhỏ nhất thay vì thứ tự vào.',
        },
        {
          text: Q3.wrongC,
          isCorrect: false,
          explanation: 'Hash Map lưu cặp khóa-giá trị để truy xuất nhanh, không theo FIFO.',
        },
      ],
    },
  ],
}

let e2eDb: PrismaDb

test.describe('E2E Smoke MVP — Tạo thư mục, Import, Làm bài, Tổng kết, Lưu lịch sử & Làm lại', () => {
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

  test('luồng MVP đầy đủ với 3 câu deterministic', async ({ page }) => {
    // 1. Vào / -> tạo thư mục "E2E Smoke MVP" -> chờ vào /folders/...
    await page.goto('/')
    await page.locator('main').getByRole('button', { name: 'Tạo thư mục mới' }).click()

    const createFolderDialog = page.getByRole('dialog')
    await expect(createFolderDialog).toBeVisible()
    await createFolderDialog.getByLabel('Tên thư mục').fill(FOLDER_NAME)
    await createFolderDialog.getByRole('button', { name: 'Tạo thư mục' }).click()
    await expect(page).toHaveURL(/\/folders\/[0-9a-f-]+$/i)

    // 2. Vào /import -> dán JSON 3 câu -> Kiểm tra & Xem trước -> chọn thư mục -> lưu bộ đề
    await page.goto('/import')
    await page.getByLabel('Nội dung JSON bộ đề').fill(JSON.stringify(SMOKE_QUIZ_PAYLOAD, null, 2))
    await page.getByRole('button', { name: 'Kiểm tra & Xem trước' }).click()

    await expect(page.getByText('Tổng số câu').locator('..')).toContainText('3')
    await expect(page.getByText('Câu hợp lệ').locator('..')).toContainText('3')
    await expect(page.getByText('Lỗi bắt buộc').locator('..')).toContainText('0')

    const folderTrigger = page.getByLabel('Thư mục đích')
    const currentFolderLabel = (await folderTrigger.textContent()) ?? ''
    if (!currentFolderLabel.includes(FOLDER_NAME)) {
      await folderTrigger.click()
      await page.getByRole('option', { name: FOLDER_NAME }).click()
    }
    await expect(folderTrigger).toContainText(FOLDER_NAME)

    await page.getByRole('button', { name: 'Lưu bộ đề vào thư mục' }).first().click()
    await expect(page).toHaveURL(/\/sets\/[0-9a-f-]+$/i)

    // 3. Bấm "Bắt đầu làm bài" -> tắt "Đảo thứ tự câu hỏi" nếu đang bật -> bắt đầu phiên
    await page.getByRole('button', { name: 'Bắt đầu làm bài' }).click()
    await expect(page).toHaveURL(/\/sets\/[0-9a-f-]+\/practice$/i)

    const shuffleSwitch = page.getByRole('switch', { name: 'Đảo thứ tự câu hỏi' })
    await expect(shuffleSwitch).toBeVisible()
    if ((await shuffleSwitch.getAttribute('aria-checked')) === 'true') {
      await shuffleSwitch.click()
    }
    await expect(shuffleSwitch).toHaveAttribute('aria-checked', 'false')

    await page.getByRole('button', { name: 'Bắt đầu làm bài' }).click()

    // 4. Câu 1: chọn đáp án đúng (không mở gợi ý) -> verify "Đúng hoàn toàn" -> "Câu tiếp theo"
    await expect(page.getByText('Câu 1 / 3')).toBeVisible()
    await expect(page.getByText(Q1.content)).toBeVisible()
    await page.getByRole('button', { name: new RegExp(escapeRegExp(Q1.correct)) }).click()
    await expect(page.getByText('Đúng hoàn toàn', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Câu tiếp theo' }).click()

    // 5. Câu 2: mở gợi ý -> verify nội dung gợi ý -> chọn đáp án đúng -> verify "Đúng có dùng gợi ý"
    await expect(page.getByText('Câu 2 / 3')).toBeVisible()
    await expect(page.getByText(Q2.content)).toBeVisible()
    await page.getByRole('button', { name: /Gợi ý/ }).click()
    await expect(page.getByText(Q2.hint)).toBeVisible()
    await page.getByRole('button', { name: new RegExp(escapeRegExp(Q2.correct)) }).click()
    await expect(page.getByText('Đúng có dùng gợi ý', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Câu tiếp theo' }).click()

    // 6. Câu 3: cố tình chọn sai -> verify phản hồi 2 chiều & khóa câu -> "Hoàn thành"
    await expect(page.getByText('Câu 3 / 3')).toBeVisible()
    await expect(page.getByText(Q3.content)).toBeVisible()
    await page.getByRole('button', { name: new RegExp(escapeRegExp(Q3.wrongPick)) }).click()
    await expect(page.getByText('Chưa chính xác', { exact: true })).toBeVisible()
    await expect(page.getByText('Vì sao phương án bạn chọn chưa đúng')).toBeVisible()
    await expect(page.getByText('Vì sao đáp án đúng là đúng')).toBeVisible()
    await expect(page.getByRole('button', { name: /E2E-Q3-OPT-/ })).toHaveCount(0)
    await page.getByRole('button', { name: 'Hoàn thành' }).click()

    // 7. Màn hình Tổng kết + kiểm tra lưu DB phiên đầu tiên
    await expect(page.getByText('Đã lưu lịch sử')).toBeVisible({ timeout: 10_000 })
    await expect(page.getByText('67%', { exact: true })).toBeVisible()
    await expect(page.getByText('2 / 3 câu đúng')).toBeVisible()
    await expect(page.getByText(/Tự làm đúng không gợi ý:\s*33%/)).toBeVisible()

    const retryWrongButton = page.getByRole('button', { name: 'Chỉ làm lại câu sai (1)' })
    const retryWrongHintButton = page.getByRole('button', {
      name: 'Làm lại câu sai + câu đã xem gợi ý (2)',
    })
    const retryAllButton = page.getByRole('button', { name: 'Làm lại toàn bộ (3)' })

    await expect(retryWrongButton).toBeEnabled()
    await expect(retryWrongHintButton).toBeEnabled()
    await expect(retryAllButton).toBeEnabled()

    // Bấm lọc "Làm sai" -> chỉ còn 1 câu (Q3) -> mở rộng Collapsible xem giải thích
    await page.getByRole('button', { name: /^Làm sai\b/ }).click()
    await expect(page.getByText(Q1.content)).toHaveCount(0)
    await expect(page.getByText(Q2.content)).toHaveCount(0)

    const wrongItemTrigger = page.getByRole('button', {
      name: new RegExp(escapeRegExp(Q3.content)),
    })
    await expect(wrongItemTrigger).toBeVisible()
    await wrongItemTrigger.click()
    await expect(page.getByText(Q3.wrongPickExplanation)).toBeVisible()
    await expect(page.getByText(Q3.correctExplanation)).toBeVisible()

    const attemptsAfterFirst = await e2eDb.orm.public.QuizAttempt.select(
      'id',
      'totalQuestions',
      'correctWithoutHintCount',
      'correctWithHintCount',
      'wrongCount',
      'completedAt',
    )
      .orderBy([(a) => a.completedAt.desc()])
      .all()
    const answersAfterFirst = await e2eDb.orm.public.AttemptAnswer.select('id', 'attemptId').all()

    expect(attemptsAfterFirst).toHaveLength(1)
    expect(attemptsAfterFirst[0]?.totalQuestions).toBe(3)
    expect(attemptsAfterFirst[0]?.correctWithoutHintCount).toBe(1)
    expect(attemptsAfterFirst[0]?.correctWithHintCount).toBe(1)
    expect(attemptsAfterFirst[0]?.wrongCount).toBe(1)
    expect(answersAfterFirst).toHaveLength(3)

    // 8. Bấm "Chỉ làm lại câu sai (1)" -> làm đúng Q3 -> verify 100% & lưu DB phiên thứ 2
    await retryWrongButton.click()
    await expect(page.locator('header').getByText('Làm lại câu sai', { exact: true })).toBeVisible()
    await expect(page.getByText('Câu 1 / 1')).toBeVisible()
    await expect(page.getByText(Q3.content)).toBeVisible()

    await page.getByRole('button', { name: new RegExp(escapeRegExp(Q3.correct)) }).click()
    await page.getByRole('button', { name: 'Hoàn thành' }).click()

    await expect(page.getByText('Đã lưu lịch sử')).toBeVisible({ timeout: 10_000 })
    await expect(page.getByText('100%', { exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Chỉ làm lại câu sai (0)' })).toBeDisabled()

    const attemptsAfterSecond = await e2eDb.orm.public.QuizAttempt.select(
      'id',
      'totalQuestions',
      'correctWithoutHintCount',
      'correctWithHintCount',
      'wrongCount',
      'completedAt',
    )
      .orderBy([(a) => a.completedAt.desc()])
      .all()

    expect(attemptsAfterSecond).toHaveLength(2)
    expect(attemptsAfterSecond[0]?.totalQuestions).toBe(1)
    expect(attemptsAfterSecond[0]?.correctWithoutHintCount).toBe(1)
    expect(attemptsAfterSecond[0]?.wrongCount).toBe(0)

    // 9. Bấm "Làm lại toàn bộ (3)" -> trả lời 1 câu -> thoát ngang -> không lưu rác
    await page.getByRole('button', { name: 'Làm lại toàn bộ (3)' }).click()
    await expect(page.getByText('Câu 1 / 3')).toBeVisible()
    await expect(page.getByText(Q1.content)).toBeVisible()
    await page.getByRole('button', { name: new RegExp(escapeRegExp(Q1.correct)) }).click()

    await page.locator('header').getByRole('button', { name: 'Quay về bộ đề' }).click()
    const exitDialog = page.getByRole('alertdialog')
    await expect(exitDialog).toBeVisible()
    await exitDialog.getByRole('button', { name: 'Thoát về bộ đề' }).click()

    await expect(page).toHaveURL(/\/sets\/[0-9a-f-]+$/i)

    const attemptsAfterAbort = await e2eDb.orm.public.QuizAttempt.select('id').all()
    expect(attemptsAfterAbort).toHaveLength(2)
  })
})
