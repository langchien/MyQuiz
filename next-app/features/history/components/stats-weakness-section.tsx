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
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from '@/components/ui/item'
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

function WeaknessOutcomeSummary({
  stat,
}: {
  stat: Pick<
    WeakQuizSetStat,
    | 'totalAnswered'
    | 'correctWithoutHintCount'
    | 'correctWithHintCount'
    | 'wrongCount'
    | 'wrongRatePercent'
    | 'hintRatePercent'
  >
}) {
  return (
    <div className="flex max-w-md flex-col gap-1 pt-0.5">
      <MiniOutcomeBar
        total={stat.totalAnswered}
        correctWithoutHintCount={stat.correctWithoutHintCount}
        correctWithHintCount={stat.correctWithHintCount}
        wrongCount={stat.wrongCount}
      />
      <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs tabular-nums">
        {stat.totalAnswered > 0 ? (
          <>
            <span className="text-destructive font-medium">
              Sai {stat.wrongRatePercent}% ({stat.wrongCount})
            </span>
            <span className="text-warning font-medium">
              Gợi ý {stat.hintRatePercent}% ({stat.correctWithHintCount})
            </span>
            <span>{stat.totalAnswered} lượt</span>
          </>
        ) : (
          <span>Chưa có lượt mới · còn câu trong Kho câu sai</span>
        )}
      </div>
    </div>
  )
}

function WeaknessOverflowSection({
  open,
  onOpenChange,
  moreLabel,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  moreLabel: string
  children: React.ReactNode
}) {
  return (
    <Collapsible open={open} onOpenChange={onOpenChange} className="flex flex-col gap-2.5">
      <CollapsibleContent>
        <ItemGroup className="gap-2.5">{children}</ItemGroup>
      </CollapsibleContent>
      <div className="flex justify-center pt-1">
        <CollapsibleTrigger render={<Button type="button" variant="ghost" size="sm" />}>
          {open ? (
            <>
              <ChevronUpIcon data-icon="inline-start" aria-hidden="true" />
              Thu gọn
            </>
          ) : (
            <>
              <ChevronDownIcon data-icon="inline-start" aria-hidden="true" />
              {moreLabel}
            </>
          )}
        </CollapsibleTrigger>
      </div>
    </Collapsible>
  )
}

function PositiveNoWeaknessNotice({ label }: { label: string }) {
  return (
    <Alert variant="success">
      <CheckCircle2Icon />
      <AlertDescription className="text-success">
        Chưa phát hiện {label} nào có câu sai hoặc dùng gợi ý trong giai đoạn này.
      </AlertDescription>
    </Alert>
  )
}

function WeakSetRow({ item }: { item: WeakQuizSetStat }) {
  const mistakesHref = buildMistakesListUrl({
    status: 'ACTIVE',
    folderId: item.folderId,
    query: item.title,
  })

  return (
    <Item variant="outline" size="sm" className="bg-card/60 flex-col items-stretch sm:flex-row sm:items-center">
      <ItemContent className="min-w-0 gap-1.5">
        <ItemTitle className="w-full flex-wrap">
          <Link
            href={`/sets/${item.quizSetId}`}
            className="text-foreground hover:text-brand truncate font-medium underline-offset-4 hover:underline"
          >
            {item.title}
          </Link>
          {item.activeMistakeCount > 0 ? (
            <Badge
              variant="destructive"
              render={<Link href={mistakesHref} />}
              className="tabular-nums"
            >
              <BookXIcon data-icon="inline-start" aria-hidden="true" />
              {item.activeMistakeCount} câu sai
            </Badge>
          ) : null}
        </ItemTitle>

        <ItemDescription className="line-clamp-1 text-xs">{item.folderPath}</ItemDescription>

        <WeaknessOutcomeSummary stat={item} />
      </ItemContent>

      <ItemActions className="shrink-0">
        <ButtonGroup>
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
            variant="outline"
            aria-label={`Xem chi tiết bộ đề ${item.title}`}
            render={<Link href={`/sets/${item.quizSetId}`} />}
            nativeButton={false}
          >
            <ExternalLinkIcon aria-hidden="true" />
          </Button>
        </ButtonGroup>
      </ItemActions>
    </Item>
  )
}

function WeakTagRow({ item }: { item: WeakTagStat }) {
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
    <Item variant="outline" size="sm" className="bg-card/60 flex-col items-stretch sm:flex-row sm:items-center">
      <ItemContent className="min-w-0 gap-1.5">
        <ItemTitle className="w-full flex-wrap">
          <Link
            href={`/tags/${item.tagId}`}
            className="text-foreground hover:text-brand inline-flex items-center gap-1 font-medium underline-offset-4 hover:underline"
          >
            <HashIcon className="text-note size-3.5" aria-hidden="true" />
            <span className="truncate">{item.name}</span>
          </Link>
          <Badge variant="outline" className="tabular-nums">
            {item.quizSetCount} bộ đề
          </Badge>
          {item.activeMistakeCount > 0 ? (
            <Badge
              variant="destructive"
              render={<Link href={mistakesHref} />}
              className="tabular-nums"
            >
              <BookXIcon data-icon="inline-start" aria-hidden="true" />
              {item.activeMistakeCount} câu sai
            </Badge>
          ) : null}
        </ItemTitle>

        <WeaknessOutcomeSummary stat={item} />
      </ItemContent>

      <ItemActions className="shrink-0">
        <Button
          size="sm"
          variant="secondary"
          render={<Link href={practiceHref} />}
          nativeButton={false}
        >
          <ShuffleIcon data-icon="inline-start" aria-hidden="true" />
          Ôn tổng hợp
        </Button>
      </ItemActions>
    </Item>
  )
}

export function StatsWeaknessSection({ weakQuizSets, weakTags, range }: StatsWeaknessSectionProps) {
  const [activeTab, setActiveTab] = React.useState<'sets' | 'tags'>('sets')
  const [showAllSets, setShowAllSets] = React.useState(false)
  const [showAllTags, setShowAllTags] = React.useState(false)

  const initialSets = weakQuizSets.slice(0, DEFAULT_WEAKNESS_DISPLAY_LIMIT)
  const overflowSets = weakQuizSets.slice(DEFAULT_WEAKNESS_DISPLAY_LIMIT)
  const initialTags = weakTags.slice(0, DEFAULT_WEAKNESS_DISPLAY_LIMIT)
  const overflowTags = weakTags.slice(DEFAULT_WEAKNESS_DISPLAY_LIMIT)

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <AlertTriangleIcon className="text-warning size-4" aria-hidden="true" />
          <span>Điểm yếu cần ưu tiên ôn</span>
        </CardTitle>
        <CardDescription>
          Xếp theo tỷ lệ chưa vững (sai + dùng gợi ý) giảm dần, ưu tiên các mục còn câu sai đang chờ
          trong Kho câu sai.
          {range !== 'all' ? ' Badge Kho câu sai phản ánh trạng thái hiện tại.' : ''}
        </CardDescription>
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
                <ItemGroup className="gap-2.5">
                  {initialSets.map((item) => (
                    <WeakSetRow key={item.quizSetId} item={item} />
                  ))}
                </ItemGroup>

                {overflowSets.length > 0 ? (
                  <WeaknessOverflowSection
                    open={showAllSets}
                    onOpenChange={setShowAllSets}
                    moreLabel={`Xem thêm ${overflowSets.length} bộ đề`}
                  >
                    {overflowSets.map((item) => (
                      <WeakSetRow key={item.quizSetId} item={item} />
                    ))}
                  </WeaknessOverflowSection>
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

                <ItemGroup className="gap-2.5">
                  {initialTags.map((item) => (
                    <WeakTagRow key={item.tagId} item={item} />
                  ))}
                </ItemGroup>

                {overflowTags.length > 0 ? (
                  <WeaknessOverflowSection
                    open={showAllTags}
                    onOpenChange={setShowAllTags}
                    moreLabel={`Xem thêm ${overflowTags.length} Tag`}
                  >
                    {overflowTags.map((item) => (
                      <WeakTagRow key={item.tagId} item={item} />
                    ))}
                  </WeaknessOverflowSection>
                ) : null}
              </>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  )
}
