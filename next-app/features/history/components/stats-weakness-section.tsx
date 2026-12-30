'use client'

import Link from 'next/link'
import * as React from 'react'
import {
  AlertTriangleIcon,
  BookXIcon,
  CheckCircle2Icon,
  ChevronDownIcon,
  ChevronUpIcon,
  ExternalLinkIcon,
  HashIcon,
  PlayIcon,
  ShuffleIcon,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { buildMistakesListUrl } from '@/features/mistakes/search-params'
import { buildCustomPracticeConfigUrl } from '@/features/search/search-params'
import {
  DEFAULT_WEAKNESS_DISPLAY_LIMIT,
  type StatsTimeRange,
  type WeakQuizSetStat,
  type WeakTagStat,
} from '../schemas'

export interface StatsWeaknessSectionProps {
  weakQuizSets: readonly WeakQuizSetStat[]
  weakTags: readonly WeakTagStat[]
  range: StatsTimeRange
}

function toPct(count: number, total: number): string {
  if (total <= 0 || count <= 0) return '0%'
  return `${Math.max(0, Math.min(100, (count / total) * 100))}%`
}

function MiniOutcomeBar({
  total,
  correctWithoutHintCount,
  correctWithHintCount,
  wrongCount,
}: {
  total: number
  correctWithoutHintCount: number
  correctWithHintCount: number
  wrongCount: number
}) {
  if (total <= 0) {
    return <div className="bg-muted h-2 w-full rounded-full" />
  }

  return (
    <div
      role="img"
      aria-label={`${correctWithoutHintCount} đúng hoàn toàn, ${correctWithHintCount} đúng có gợi ý, ${wrongCount} sai trên ${total} lượt`}
      className="bg-muted flex h-2 w-full overflow-hidden rounded-full"
    >
      {correctWithoutHintCount > 0 ? (
        <div
          className="bg-success h-full"
          style={{ width: toPct(correctWithoutHintCount, total) }}
        />
      ) : null}
      {correctWithHintCount > 0 ? (
        <div
          className="quiz-progress-hint h-full"
          style={{ width: toPct(correctWithHintCount, total) }}
        />
      ) : null}
      {wrongCount > 0 ? (
        <div className="bg-destructive h-full" style={{ width: toPct(wrongCount, total) }} />
      ) : null}
    </div>
  )
}

function PositiveNoWeaknessNotice({ label }: { label: string }) {
  return (
    <div className="border-success/30 bg-success/10 text-success flex items-center gap-3 rounded-xl border px-4 py-3.5 text-sm">
      <CheckCircle2Icon className="size-4 shrink-0" aria-hidden="true" />
      <span>Chưa phát hiện {label} nào có câu sai hoặc dùng gợi ý trong giai đoạn này.</span>
    </div>
  )
}

export function StatsWeaknessSection({ weakQuizSets, weakTags, range }: StatsWeaknessSectionProps) {
  const [activeTab, setActiveTab] = React.useState<'sets' | 'tags'>('sets')
  const [showAllSets, setShowAllSets] = React.useState(false)
  const [showAllTags, setShowAllTags] = React.useState(false)

  const visibleSets = showAllSets
    ? weakQuizSets
    : weakQuizSets.slice(0, DEFAULT_WEAKNESS_DISPLAY_LIMIT)
  const visibleTags = showAllTags ? weakTags : weakTags.slice(0, DEFAULT_WEAKNESS_DISPLAY_LIMIT)

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertTriangleIcon className="text-warning size-4" aria-hidden="true" />
              <span>Điểm yếu cần ưu tiên ôn</span>
            </CardTitle>
            <CardDescription>
              Xếp theo tỷ lệ chưa vững (sai + dùng gợi ý) giảm dần, ưu tiên các mục còn câu sai đang
              chờ trong Kho câu sai.
              {range !== 'all' ? ' Badge Kho câu sai phản ánh trạng thái hiện tại.' : ''}
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        <Tabs
          value={activeTab}
          onValueChange={(value) => setActiveTab(value === 'tags' ? 'tags' : 'sets')}
        >
          <TabsList>
            <TabsTrigger value="sets" className="gap-1.5">
              <span>Theo Bộ đề</span>
              <Badge variant="secondary" className="px-1.5 tabular-nums">
                {weakQuizSets.length}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="tags" className="gap-1.5">
              <span>Theo Tag</span>
              <Badge variant="secondary" className="px-1.5 tabular-nums">
                {weakTags.length}
              </Badge>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="sets" className="mt-3 flex flex-col gap-2.5">
            {weakQuizSets.length === 0 ? (
              <PositiveNoWeaknessNotice label="bộ đề" />
            ) : (
              <>
                {visibleSets.map((item) => {
                  const mistakesHref = buildMistakesListUrl({
                    status: 'ACTIVE',
                    folderId: item.folderId,
                    query: item.title,
                  })
                  return (
                    <div
                      key={item.quizSetId}
                      className="border-border bg-card/60 flex flex-col gap-3 rounded-xl border p-3.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/sets/${item.quizSetId}`}
                            className="text-foreground hover:text-primary truncate font-medium underline-offset-4 hover:underline"
                          >
                            {item.title}
                          </Link>
                          {item.activeMistakeCount > 0 ? (
                            <Button
                              variant="outline"
                              size="xs"
                              className="border-destructive/40 text-destructive hover:bg-destructive/10 h-6 px-2 tabular-nums"
                              render={<Link href={mistakesHref} />}
                              nativeButton={false}
                            >
                              <BookXIcon data-icon="inline-start" aria-hidden="true" />
                              {item.activeMistakeCount} câu sai
                            </Button>
                          ) : null}
                        </div>

                        <p className="text-muted-foreground truncate text-xs">{item.folderPath}</p>

                        <div className="flex max-w-md flex-col gap-1 pt-0.5">
                          <MiniOutcomeBar
                            total={item.totalAnswered}
                            correctWithoutHintCount={item.correctWithoutHintCount}
                            correctWithHintCount={item.correctWithHintCount}
                            wrongCount={item.wrongCount}
                          />
                          <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs tabular-nums">
                            {item.totalAnswered > 0 ? (
                              <>
                                <span className="text-destructive font-medium">
                                  Sai {item.wrongRatePercent}% ({item.wrongCount})
                                </span>
                                <span className="text-warning font-medium">
                                  Gợi ý {item.hintRatePercent}% ({item.correctWithHintCount})
                                </span>
                                <span>{item.totalAnswered} lượt</span>
                              </>
                            ) : (
                              <span>Chưa có lượt mới · còn câu trong Kho câu sai</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          render={<Link href={`/sets/${item.quizSetId}/practice`} />}
                          nativeButton={false}
                        >
                          <PlayIcon data-icon="inline-start" aria-hidden="true" />
                          Làm lại
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label={`Xem chi tiết bộ đề ${item.title}`}
                          render={<Link href={`/sets/${item.quizSetId}`} />}
                          nativeButton={false}
                        >
                          <ExternalLinkIcon aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                  )
                })}

                {weakQuizSets.length > DEFAULT_WEAKNESS_DISPLAY_LIMIT ? (
                  <div className="flex justify-center pt-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowAllSets((prev) => !prev)}
                    >
                      {showAllSets ? (
                        <>
                          <ChevronUpIcon data-icon="inline-start" aria-hidden="true" />
                          Thu gọn
                        </>
                      ) : (
                        <>
                          <ChevronDownIcon data-icon="inline-start" aria-hidden="true" />
                          Xem thêm {weakQuizSets.length - DEFAULT_WEAKNESS_DISPLAY_LIMIT} bộ đề
                        </>
                      )}
                    </Button>
                  </div>
                ) : null}
              </>
            )}
          </TabsContent>

          <TabsContent value="tags" className="mt-3 flex flex-col gap-2.5">
            {weakTags.length === 0 ? (
              <PositiveNoWeaknessNotice label="Tag" />
            ) : (
              <>
                <p className="text-muted-foreground text-xs">
                  Lưu ý: một bộ đề có thể gắn nhiều Tag nên lượt trả lời được tính chung cho từng
                  Tag liên quan.
                </p>

                {visibleTags.map((item) => {
                  const practiceHref = buildCustomPracticeConfigUrl({
                    folderId: null,
                    tagIds: [item.tagId],
                    tagMatchMode: 'any',
                  })
                  const mistakesHref = buildMistakesListUrl({
                    status: 'ACTIVE',
                    tagIds: [item.tagId],
                  })

                  return (
                    <div
                      key={item.tagId}
                      className="border-border bg-card/60 flex flex-col gap-3 rounded-xl border p-3.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/tags/${item.tagId}`}
                            className="text-foreground hover:text-primary inline-flex items-center gap-1 font-medium underline-offset-4 hover:underline"
                          >
                            <HashIcon
                              className="text-muted-foreground size-3.5"
                              aria-hidden="true"
                            />
                            <span className="truncate">{item.name}</span>
                          </Link>
                          <Badge variant="outline" className="text-[11px] tabular-nums">
                            {item.quizSetCount} bộ đề
                          </Badge>
                          {item.activeMistakeCount > 0 ? (
                            <Button
                              variant="outline"
                              size="xs"
                              className="border-destructive/40 text-destructive hover:bg-destructive/10 h-6 px-2 tabular-nums"
                              render={<Link href={mistakesHref} />}
                              nativeButton={false}
                            >
                              <BookXIcon data-icon="inline-start" aria-hidden="true" />
                              {item.activeMistakeCount} câu sai
                            </Button>
                          ) : null}
                        </div>

                        <div className="flex max-w-md flex-col gap-1 pt-0.5">
                          <MiniOutcomeBar
                            total={item.totalAnswered}
                            correctWithoutHintCount={item.correctWithoutHintCount}
                            correctWithHintCount={item.correctWithHintCount}
                            wrongCount={item.wrongCount}
                          />
                          <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs tabular-nums">
                            {item.totalAnswered > 0 ? (
                              <>
                                <span className="text-destructive font-medium">
                                  Sai {item.wrongRatePercent}% ({item.wrongCount})
                                </span>
                                <span className="text-warning font-medium">
                                  Gợi ý {item.hintRatePercent}% ({item.correctWithHintCount})
                                </span>
                                <span>{item.totalAnswered} lượt</span>
                              </>
                            ) : (
                              <span>Chưa có lượt mới · còn câu trong Kho câu sai</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          render={<Link href={practiceHref} />}
                          nativeButton={false}
                        >
                          <ShuffleIcon data-icon="inline-start" aria-hidden="true" />
                          Ôn tổng hợp
                        </Button>
                      </div>
                    </div>
                  )
                })}

                {weakTags.length > DEFAULT_WEAKNESS_DISPLAY_LIMIT ? (
                  <div className="flex justify-center pt-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowAllTags((prev) => !prev)}
                    >
                      {showAllTags ? (
                        <>
                          <ChevronUpIcon data-icon="inline-start" aria-hidden="true" />
                          Thu gọn
                        </>
                      ) : (
                        <>
                          <ChevronDownIcon data-icon="inline-start" aria-hidden="true" />
                          Xem thêm {weakTags.length - DEFAULT_WEAKNESS_DISPLAY_LIMIT} Tag
                        </>
                      )}
                    </Button>
                  </div>
                ) : null}
              </>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  )
}
