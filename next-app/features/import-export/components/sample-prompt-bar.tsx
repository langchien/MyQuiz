'use client'

import * as React from 'react'
import { CheckIcon, ChevronDownIcon, CopyIcon, SparklesIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { toast } from '@/components/ui/toast'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import {
  DEFAULT_SAMPLE_PROMPT_ID,
  SAMPLE_PROMPT_PRESETS,
  getSamplePromptPreset,
  type SamplePromptPresetId,
} from '@/lib/sample-prompt'
import { cn } from '@/lib/utils'

const SHORT_PRESET_LABELS: Record<SamplePromptPresetId, string> = {
  general: 'Đa năng',
  japanese: 'Tiếng Nhật',
  it: 'Lý thuyết CNTT',
}

export function SamplePromptBar() {
  const [presetId, setPresetId] = React.useState<SamplePromptPresetId>(DEFAULT_SAMPLE_PROMPT_ID)
  const [copied, setCopied] = React.useState(false)
  const [promptOpen, setPromptOpen] = React.useState(false)
  const copyTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)

  const currentPreset = getSamplePromptPreset(presetId)

  React.useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current)
      }
    }
  }, [])

  const handleCopyPrompt = async () => {
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Clipboard API unavailable')
      }
      await navigator.clipboard.writeText(currentPreset.prompt)
      setCopied(true)
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current)
      }
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000)

      toast.add({
        type: 'success',
        title: 'Đã sao chép Prompt mẫu',
        description: `Mẫu "${currentPreset.label}" đã sẵn sàng để dán vào Gemini.`,
      })
    } catch {
      setPromptOpen(true)
      toast.add({
        type: 'warning',
        title: 'Không thể tự động sao chép',
        description:
          'Trình duyệt đang chặn truy cập clipboard. Hãy copy thủ công từ khung Prompt vừa mở.',
      })
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-1">
          <CardTitle className="flex items-center gap-2 text-base">
            <SparklesIcon className="text-primary size-4 shrink-0" aria-hidden="true" />
            <span>Prompt mẫu cho Gemini</span>
          </CardTitle>
          <CardDescription>{currentPreset.description}</CardDescription>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Button type="button" onClick={handleCopyPrompt}>
            {copied ? (
              <CheckIcon data-icon="inline-start" aria-hidden="true" />
            ) : (
              <CopyIcon data-icon="inline-start" aria-hidden="true" />
            )}
            {copied ? 'Đã sao chép' : 'Copy Prompt mẫu'}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-3 pt-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <ToggleGroup
            value={[presetId]}
            onValueChange={(values) => {
              const next = values[0] as SamplePromptPresetId | undefined
              if (next) {
                setPresetId(next)
                setCopied(false)
              }
            }}
            variant="outline"
            size="sm"
            aria-label="Chọn mẫu Prompt theo môn học"
          >
            {SAMPLE_PROMPT_PRESETS.map((preset) => (
              <ToggleGroupItem key={preset.id} value={preset.id}>
                {SHORT_PRESET_LABELS[preset.id]}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>

          <Collapsible open={promptOpen} onOpenChange={setPromptOpen} className="contents">
            <CollapsibleTrigger render={<Button type="button" variant="ghost" size="sm" />}>
              <ChevronDownIcon
                data-icon="inline-start"
                className={cn('transition-transform duration-150', promptOpen && 'rotate-180')}
                aria-hidden="true"
              />
              {promptOpen ? 'Ẩn nội dung Prompt' : 'Xem nội dung Prompt'}
            </CollapsibleTrigger>

            <CollapsibleContent className="w-full">
              <pre className="border-border bg-muted/60 text-foreground mt-1 max-h-72 overflow-auto rounded-xl border p-3.5 font-mono text-xs leading-relaxed whitespace-pre-wrap select-all">
                {currentPreset.prompt}
              </pre>
            </CollapsibleContent>
          </Collapsible>
        </div>
      </CardContent>
    </Card>
  )
}
