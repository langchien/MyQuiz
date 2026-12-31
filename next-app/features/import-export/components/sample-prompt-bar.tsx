'use client'

import * as React from 'react'
import {
  BookOpenCheckIcon,
  BracesIcon,
  CheckIcon,
  ChevronDownIcon,
  CopyIcon,
  LayersIcon,
  SparklesIcon,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area'
import { toast } from '@/components/ui/toast'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import {
  FLASHCARD_JSON_STRUCTURE_PROMPT,
  FLASHCARD_SAMPLE_PROMPT_PRESETS,
  getFlashcardSamplePromptPreset,
} from '@/lib/flashcard-sample-prompt'
import {
  DEFAULT_SAMPLE_PROMPT_ID,
  QUIZ_JSON_STRUCTURE_PROMPT,
  SAMPLE_PROMPT_PRESETS,
  getSamplePromptPreset,
  type SamplePromptPresetId,
} from '@/lib/sample-prompt'
import { cn } from '@/lib/utils'

export type SamplePromptDomain = 'quiz' | 'flashcards'
type CopyTarget = 'prompt' | 'schema'

const SHORT_PRESET_LABELS: Record<SamplePromptPresetId, string> = {
  general: 'Đa năng',
  japanese: 'Tiếng Nhật',
  it: 'Lý thuyết CNTT',
}

export interface SamplePromptBarProps {
  initialDomain?: SamplePromptDomain
}

export function SamplePromptBar({ initialDomain = 'quiz' }: SamplePromptBarProps) {
  const [domain, setDomain] = React.useState<SamplePromptDomain>(initialDomain)
  const [prevInitialDomain, setPrevInitialDomain] =
    React.useState<SamplePromptDomain>(initialDomain)
  const [presetId, setPresetId] = React.useState<SamplePromptPresetId>(DEFAULT_SAMPLE_PROMPT_ID)
  const [copiedTarget, setCopiedTarget] = React.useState<CopyTarget | null>(null)
  const [previewMode, setPreviewMode] = React.useState<CopyTarget>('prompt')
  const [promptOpen, setPromptOpen] = React.useState(false)
  const copyTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)

  if (initialDomain !== prevInitialDomain) {
    setPrevInitialDomain(initialDomain)
    setDomain(initialDomain)
    setCopiedTarget(null)
  }

  const presets = domain === 'flashcards' ? FLASHCARD_SAMPLE_PROMPT_PRESETS : SAMPLE_PROMPT_PRESETS
  const currentPreset =
    domain === 'flashcards'
      ? getFlashcardSamplePromptPreset(presetId)
      : getSamplePromptPreset(presetId)
  const currentStructurePrompt =
    domain === 'flashcards' ? FLASHCARD_JSON_STRUCTURE_PROMPT : QUIZ_JSON_STRUCTURE_PROMPT
  const domainLabel = domain === 'flashcards' ? 'Flashcard' : 'Trắc nghiệm'

  React.useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current)
      }
    }
  }, [])

  const copyTextToClipboard = async (target: CopyTarget, content: string) => {
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Clipboard API unavailable')
      }
      await navigator.clipboard.writeText(content)
      setPreviewMode(target)
      setCopiedTarget(target)
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current)
      }
      copyTimerRef.current = setTimeout(() => setCopiedTarget(null), 2000)

      if (target === 'schema') {
        toast.add({
          type: 'success',
          title: 'Đã sao chép cấu trúc JSON',
          description: `Cấu trúc JSON ${domainLabel} kèm lưu ý bắt buộc đã sẵn sàng để dán cho bất kỳ AI nào.`,
        })
      } else {
        toast.add({
          type: 'success',
          title: 'Đã sao chép Prompt mẫu',
          description: `Mẫu ${domainLabel} "${currentPreset.label}" đã sẵn sàng để dán vào AI.`,
        })
      }
    } catch {
      setPreviewMode(target)
      setPromptOpen(true)
      toast.add({
        type: 'warning',
        title: 'Không thể tự động sao chép',
        description:
          'Trình duyệt đang chặn truy cập clipboard. Hãy copy thủ công từ khung nội dung vừa mở.',
      })
    }
  }

  const previewContent = previewMode === 'schema' ? currentStructurePrompt : currentPreset.prompt

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <SparklesIcon className="text-brand size-4 shrink-0" aria-hidden="true" />
          <span>Prompt &amp; Cấu trúc JSON cho AI</span>
        </CardTitle>
        <CardDescription>{currentPreset.description}</CardDescription>

        <CardAction>
          <ButtonGroup className="flex-wrap">
            <Button
              type="button"
              variant="outline"
              onClick={() => copyTextToClipboard('schema', currentStructurePrompt)}
            >
              {copiedTarget === 'schema' ? (
                <CheckIcon data-icon="inline-start" aria-hidden="true" />
              ) : (
                <BracesIcon data-icon="inline-start" aria-hidden="true" />
              )}
              {copiedTarget === 'schema' ? 'Đã copy cấu trúc' : 'Copy cấu trúc JSON'}
            </Button>

            <Button
              type="button"
              onClick={() => copyTextToClipboard('prompt', currentPreset.prompt)}
            >
              {copiedTarget === 'prompt' ? (
                <CheckIcon data-icon="inline-start" aria-hidden="true" />
              ) : (
                <CopyIcon data-icon="inline-start" aria-hidden="true" />
              )}
              {copiedTarget === 'prompt' ? 'Đã sao chép' : 'Copy Prompt mẫu'}
            </Button>
          </ButtonGroup>
        </CardAction>
      </CardHeader>

      <CardContent className="flex flex-col gap-3 pt-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <ToggleGroup
              value={[domain]}
              onValueChange={(values) => {
                const next = values[0] as SamplePromptDomain | undefined
                if (next) {
                  setDomain(next)
                  setCopiedTarget(null)
                }
              }}
              variant="outline"
              size="sm"
              aria-label="Chọn loại dữ liệu"
            >
              <ToggleGroupItem value="quiz">
                <BookOpenCheckIcon data-icon="inline-start" aria-hidden="true" />
                Trắc nghiệm
              </ToggleGroupItem>
              <ToggleGroupItem value="flashcards">
                <LayersIcon data-icon="inline-start" aria-hidden="true" />
                Flashcard
              </ToggleGroupItem>
            </ToggleGroup>

            <ToggleGroup
              value={[presetId]}
              onValueChange={(values) => {
                const next = values[0] as SamplePromptPresetId | undefined
                if (next) {
                  setPresetId(next)
                  setCopiedTarget(null)
                }
              }}
              variant="outline"
              size="sm"
              aria-label="Chọn mẫu Prompt theo môn học"
            >
              {presets.map((preset) => (
                <ToggleGroupItem key={preset.id} value={preset.id}>
                  {SHORT_PRESET_LABELS[preset.id]}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>

          <Collapsible open={promptOpen} onOpenChange={setPromptOpen} className="contents">
            <CollapsibleTrigger render={<Button type="button" variant="ghost" size="sm" />}>
              <ChevronDownIcon
                data-icon="inline-start"
                className={cn('transition-transform duration-150', promptOpen && 'rotate-180')}
                aria-hidden="true"
              />
              {promptOpen ? 'Ẩn nội dung' : 'Xem nội dung'}
            </CollapsibleTrigger>

            <CollapsibleContent className="flex w-full flex-col gap-2 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <ToggleGroup
                  value={[previewMode]}
                  onValueChange={(values) => {
                    const next = values[0] as CopyTarget | undefined
                    if (next) {
                      setPreviewMode(next)
                    }
                  }}
                  variant="outline"
                  size="sm"
                  aria-label="Chọn nội dung xem trước"
                >
                  <ToggleGroupItem value="prompt">
                    Prompt mẫu ({SHORT_PRESET_LABELS[presetId]})
                  </ToggleGroupItem>
                  <ToggleGroupItem value="schema">Cấu trúc JSON ({domainLabel})</ToggleGroupItem>
                </ToggleGroup>

                <span className="text-muted-foreground text-xs">
                  {previewMode === 'schema'
                    ? 'Chỉ gồm cấu trúc JSON đầy đủ và lưu ý bắt buộc để dán cho bất kỳ AI nào.'
                    : 'Prompt hoàn chỉnh theo môn học, sẵn sàng dán chủ đề để AI tạo đề.'}
                </span>
              </div>

              <ScrollArea className="border-border bg-muted/60 max-h-72 rounded-xl border">
                <pre className="text-foreground p-3.5 font-mono text-xs leading-relaxed whitespace-pre-wrap select-all">
                  {previewContent}
                </pre>
                <ScrollBar orientation="horizontal" />
              </ScrollArea>
            </CollapsibleContent>
          </Collapsible>
        </div>
      </CardContent>
    </Card>
  )
}
