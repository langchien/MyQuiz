import 'dotenv/config'
import { defineConfig, devices } from '@playwright/test'

export function resolveE2eDatabaseUrl(): string {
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

function buildWebServerEnv(): Record<string, string> {
  const env: Record<string, string> = {}
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined) {
      env[key] = value
    }
  }
  env['DATABASE_URL'] = resolveE2eDatabaseUrl()
  return env
}

const externalBaseUrl = process.env['PLAYWRIGHT_BASE_URL']

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 2 : 0,
  reporter: [['html', { open: 'never' }]],
  use: {
    baseURL: externalBaseUrl ?? 'http://127.0.0.1:3100',
    trace: 'on-first-retry',
  },
  webServer: externalBaseUrl
    ? undefined
    : {
        command: 'pnpm exec next start -H 127.0.0.1 -p 3100',
        url: 'http://127.0.0.1:3100',
        reuseExistingServer: false,
        timeout: 60_000,
        env: buildWebServerEnv(),
      },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
})
