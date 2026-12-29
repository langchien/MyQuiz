import { CheckCircle2Icon, DatabaseIcon, XCircleIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { WelcomeToastDemo } from '@/components/welcome-toast-demo'
import { checkDatabaseHealth } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const dbHealth = await checkDatabaseHealth()

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">Milestone M0</Badge>
          <Badge variant="outline">Next.js 16 · React 19 · Prisma ORM 8</Badge>
        </div>
        <h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">
          Chào mừng đến với GeminiQuiz
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground lg:text-base">
          Nền tảng trắc nghiệm tự học cá nhân chạy local, tối ưu cho văn bản tiếng Việt, tiếng
          Nhật và lý thuyết CNTT.
        </p>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <DatabaseIcon className="size-4 text-muted-foreground" aria-hidden="true" />
              Kết nối PostgreSQL (Prisma ORM 8)
            </CardTitle>
            <CardDescription>
              Kiểm chứng trực tiếp client Prisma 8 tới container Docker local (port 15433).
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {dbHealth.ok ? (
              <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/50 px-3 py-2 text-sm">
                <CheckCircle2Icon className="size-4 shrink-0 text-success" aria-hidden="true" />
                <span>
                  Đã kết nối thành công ({dbHealth.latencyMs}ms)
                </span>
              </div>
            ) : (
              <div className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                <XCircleIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>Chưa kết nối được DB: {dbHealth.error}</span>
              </div>
            )}
          </CardContent>
          <CardFooter className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-xs text-muted-foreground">
              postgres:16-alpine · +postgres16
            </span>
            <WelcomeToastDemo />
          </CardFooter>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Kiểm chứng Typography & Semantic Tokens</CardTitle>
            <CardDescription>
              Bộ 3 font Noto Sans, Noto Sans JP và Geist Mono cùng màu ngữ nghĩa Sáng / Tối.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium text-muted-foreground">Tiếng Việt (Noto Sans)</span>
              <p>Ôn tập trắc nghiệm hiệu quả với giải thích chi tiết từng phương án.</p>
            </div>
            <Separator />
            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium text-muted-foreground">
                Tiếng Nhật (Noto Sans JP)
              </span>
              <p lang="ja">毎日少しずつ日本語の漢字と文法を復習しましょう。</p>
            </div>
            <Separator />
            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium text-muted-foreground">
                Mã nguồn CNTT (Geist Mono)
              </span>
              <code className="rounded-md bg-muted px-2.5 py-1.5 font-mono text-xs">
                SELECT id, type FROM questions WHERE set_id = $1;
              </code>
            </div>
          </CardContent>
          <CardFooter className="flex flex-wrap gap-2">
            <span className="rounded-md bg-success/15 px-2 py-0.5 text-xs font-medium text-success">
              Đúng hoàn toàn
            </span>
            <span className="rounded-md bg-warning/20 px-2 py-0.5 text-xs font-medium text-warning">
              Có dùng gợi ý
            </span>
            <span className="rounded-md bg-destructive/15 px-2 py-0.5 text-xs font-medium text-destructive">
              Làm sai
            </span>
          </CardFooter>
        </Card>
      </div>
    </div>
  )
}
