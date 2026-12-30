'use client'

import * as React from 'react'
import { PlayIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { MISTAKE_LIMIT_PRESETS, type MistakeStatus } from '../schemas'

const LIMIT_ITEMS: ReadonlyArray<{ value: string; label: string }> = [
  { value: 'all', label: 'Tất cả câu lọc' },
  ...MISTAKE_LIMIT_PRESETS.map((n) => ({ value: String(n), label: `${n} câu` })),
]

export interface MistakesReviewToolbarProps {
  status: MistakeStatus
  activeCount: number
  resolvedCount: number
  limitChoice: string
  shuffleQuestions: boolean
  reviewSessionCount: number
  onStatusTabChange: (nextValue: string) => void
  onLimitChoiceChange: (value: string) => void
  onShuffleQuestionsChange: (checked: boolean) => void
  onPracticeFiltered: () => void
}

export function MistakesReviewToolbar({
  status,
  activeCount,
  resolvedCount,
  limitChoice,
  shuffleQuestions,
  reviewSessionCount,
  onStatusTabChange,
  onLimitChoiceChange,
  onShuffleQuestionsChange,
  onPracticeFiltered,
}: MistakesReviewToolbarProps) {
  const shuffleSwitchId = React.useId()

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Tabs value={status} onValueChange={onStatusTabChange}>
        <TabsList>
          <TabsTrigger value="ACTIVE" className="gap-1.5">
            <span>Đang cần ôn</span>
            <Badge variant="secondary" className="px-1.5 tabular-nums">
              {activeCount}
            </Badge>
          </TabsTrigger>
          <TabsTrigger value="RESOLVED" className="gap-1.5">
            <span>Đã thuộc</span>
            <Badge variant="secondary" className="px-1.5 tabular-nums">
              {resolvedCount}
            </Badge>
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {status === 'ACTIVE' ? (
        <div className="flex flex-wrap items-center gap-3">
          <Select
            items={LIMIT_ITEMS}
            value={limitChoice}
            onValueChange={(value) => onLimitChoiceChange(value ?? 'all')}
          >
            <SelectTrigger className="h-9 w-36" aria-label="Giới hạn số câu ôn">
              <SelectValue />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
              <SelectGroup>
                {LIMIT_ITEMS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>

          <div className="flex items-center gap-2">
            <Switch
              id={shuffleSwitchId}
              checked={shuffleQuestions}
              onCheckedChange={onShuffleQuestionsChange}
            />
            <Label htmlFor={shuffleSwitchId} className="cursor-pointer text-xs">
              Đảo câu hỏi
            </Label>
          </div>

          <Button
            type="button"
            disabled={reviewSessionCount === 0}
            onClick={onPracticeFiltered}
            className="tabular-nums"
          >
            <PlayIcon data-icon="inline-start" aria-hidden="true" />
            Ôn ngay {reviewSessionCount} câu đang lọc
          </Button>
        </div>
      ) : null}
    </div>
  )
}
