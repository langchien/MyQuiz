'use client'

import { AlertTriangleIcon, LightbulbIcon, PlayIcon } from 'lucide-react'
import Link from 'next/link'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field'
import { Switch } from '@/components/ui/switch'
import {
  SUPPORTED_QUESTION_TYPES,
  getQuestionTypeShortLabel,
  type SupportedQuestionType,
} from '@/lib/question-types'
import { getQuestionTypeBadgeVariant } from '@/lib/semantic-badges'
import { hasQuestionHint } from '../engine'
import { DEFAULT_BACK_LABEL, type PracticeQuizData } from '../schemas'

export interface QuizSetupViewProps {
  data: PracticeQuizData
  shuffleQuestions: boolean
  onShuffleQuestionsChange: (next: boolean) => void
  onStart: () => void
}

const KBD_CLASS =
  'border-border bg-muted text-muted-foreground rounded-md border px-1.5 py-0.5 font-mono text-xs'

export function QuizSetupView({
  data,
  shuffleQuestions,
  onShuffleQuestionsChange,
  onStart,
}: QuizSetupViewProps) {
  const hintCount = data.questions.filter(hasQuestionHint).length
  const typeCounts = SUPPORTED_QUESTION_TYPES.map((type) => ({
    type,
    count: data.questions.filter((q) => q.type === type).length,
  })).filter((entry): entry is { type: SupportedQuestionType; count: number } => entry.count > 0)

  return (
    <Card className="mx-auto w-full max-w-2xl">
      <CardHeader className="gap-3">
        <div className="flex flex-col gap-1.5">
          <CardTitle className="text-xl font-semibold tracking-tight sm:text-2xl">
            {data.title}
          </CardTitle>
          {data.description ? (
            <CardDescription className="text-sm leading-relaxed">
              {data.description}
            </CardDescription>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="brand">{data.questions.length} câu hỏi</Badge>
          <Badge variant={hintCount > 0 ? 'warning' : 'outline'}>
            <LightbulbIcon data-icon="inline-start" />
            {hintCount} câu có gợi ý
          </Badge>
          {typeCounts.length > 1 ||
          (typeCounts.length === 1 && typeCounts[0]?.type !== 'SINGLE_CHOICE')
            ? typeCounts.map((entry) => (
                <Badge
                  key={entry.type}
                  variant={getQuestionTypeBadgeVariant(entry.type)}
                  className="tabular-nums"
                >
                  {getQuestionTypeShortLabel(entry.type)}: {entry.count}
                </Badge>
              ))
            : null}
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-5">
        {data.skippedInvalidQuestionCount > 0 ? (
          <Alert className="border-warning/40 bg-warning/10">
            <AlertTriangleIcon className="text-warning" />
            <AlertTitle>Một số câu hỏi được tạm bỏ qua</AlertTitle>
            <AlertDescription>
              Có {data.skippedInvalidQuestionCount} câu hỏi chưa đủ điều kiện hợp lệ theo dạng bài
              nên sẽ tạm bỏ qua trong phiên này.
            </AlertDescription>
          </Alert>
        ) : null}

        <FieldGroup>
          <Field
            orientation="horizontal"
            className="border-border bg-muted/20 items-center justify-between gap-4 rounded-2xl border p-4"
          >
            <FieldContent>
              <FieldLabel htmlFor="shuffle-questions">Đảo thứ tự câu hỏi</FieldLabel>
              <FieldDescription>
                Phương án của câu 1 đáp án &amp; nhiều đáp án luôn tự động đảo ngẫu nhiên (câu Đúng
                / Sai giữ nguyên thứ tự cố định).
              </FieldDescription>
            </FieldContent>
            <Switch
              id="shuffle-questions"
              checked={shuffleQuestions}
              onCheckedChange={onShuffleQuestionsChange}
            />
          </Field>
        </FieldGroup>

        <div className="border-border bg-muted/15 flex flex-col gap-2.5 rounded-2xl border p-4">
          <p className="text-sm font-medium">Phím tắt tự học nhanh</p>
          <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
            <div className="flex items-center gap-2">
              <div className="flex shrink-0 items-center gap-1">
                <kbd className={KBD_CLASS}>1–8</kbd>
                <span className="text-muted-foreground">/</span>
                <kbd className={KBD_CLASS}>A–G</kbd>
              </div>
              <span className="text-muted-foreground">Chọn / bật-tắt phương án</span>
            </div>
            <div className="flex items-center gap-2">
              <kbd className={KBD_CLASS}>H</kbd>
              <span className="text-muted-foreground">Mở / đóng gợi ý</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex shrink-0 items-center gap-1">
                <kbd className={KBD_CLASS}>Enter</kbd>
                <span className="text-muted-foreground">/</span>
                <kbd className={KBD_CLASS}>→</kbd>
              </div>
              <span className="text-muted-foreground">Kiểm tra đáp án / sang câu tiếp</span>
            </div>
            <div className="flex items-center gap-2">
              <kbd className={KBD_CLASS}>←</kbd>
              <span className="text-muted-foreground">Xem lại câu trước</span>
            </div>
          </div>
        </div>
      </CardContent>

      <CardFooter className="border-border flex flex-wrap items-center justify-between gap-3 border-t">
        <Button variant="outline" render={<Link href={data.backHref} />} nativeButton={false}>
          {data.backLabel ?? DEFAULT_BACK_LABEL}
        </Button>
        <Button type="button" size="lg" onClick={onStart}>
          <PlayIcon data-icon="inline-start" />
          Bắt đầu làm bài
        </Button>
      </CardFooter>
    </Card>
  )
}
