'use client'

import * as React from 'react'
import {
  ContrastIcon,
  ExternalLinkIcon,
  ImageOffIcon,
  RefreshCwIcon,
  RotateCcwIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ButtonGroup, ButtonGroupText } from '@/components/ui/button-group'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area'
import { Toggle } from '@/components/ui/toggle'
import { cn } from '@/lib/utils'

const ZOOM_STEPS = [50, 75, 100, 125, 150, 200, 250, 300] as const
const DEFAULT_ZOOM = 100

export interface ZoomableImageProps {
  src: string | null | undefined
  alt: string
  title?: string
  caption?: string
  size?: 'default' | 'compact' | 'thumbnail'
  className?: string
}

const SIZE_IMAGE_CLASS: Record<NonNullable<ZoomableImageProps['size']>, string> = {
  default: 'max-h-72',
  compact: 'max-h-48',
  thumbnail: 'max-h-36',
}

export function ZoomableImage({
  src,
  alt,
  title,
  caption,
  size = 'default',
  className,
}: ZoomableImageProps) {
  const [failedState, setFailedState] = React.useState<{
    src: string
    retryKey: number
  } | null>(null)
  const [retryKey, setRetryKey] = React.useState(0)
  const [lightboxOpen, setLightboxOpen] = React.useState(false)
  const [zoomPercent, setZoomPercent] = React.useState<number>(DEFAULT_ZOOM)
  const [contrastCanvas, setContrastCanvas] = React.useState(false)
  const [naturalSize, setNaturalSize] = React.useState<{
    src: string
    width: number
    height: number
  } | null>(null)

  const trimmedSrc = src?.trim() ?? ''
  const hasFailed =
    trimmedSrc.length > 0 &&
    failedState !== null &&
    failedState.src === trimmedSrc &&
    failedState.retryKey === retryKey

  const stepZoom = React.useCallback((direction: 1 | -1) => {
    setZoomPercent((current) => {
      const idx = ZOOM_STEPS.findIndex((step) => step === current)
      const safeIdx = idx === -1 ? ZOOM_STEPS.indexOf(DEFAULT_ZOOM) : idx
      const nextIdx = Math.max(0, Math.min(ZOOM_STEPS.length - 1, safeIdx + direction))
      return ZOOM_STEPS[nextIdx] ?? DEFAULT_ZOOM
    })
  }, [])

  React.useEffect(() => {
    if (!lightboxOpen) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return
      if (event.key === '+' || event.key === '=') {
        event.preventDefault()
        stepZoom(1)
      } else if (event.key === '-' || event.key === '_') {
        event.preventDefault()
        stepZoom(-1)
      } else if (event.key === '0') {
        event.preventDefault()
        setZoomPercent(DEFAULT_ZOOM)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [lightboxOpen, stepZoom])

  if (!trimmedSrc) {
    return null
  }

  if (hasFailed) {
    return (
      <Alert className={cn('border-border bg-muted/30', className)}>
        <ImageOffIcon className="text-muted-foreground" />
        <AlertTitle>Không thể tải hình ảnh</AlertTitle>
        <AlertDescription className="flex flex-col gap-2 pt-1">
          <span className="min-w-0 truncate font-mono text-xs">{trimmedSrc}</span>
          <div>
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => {
                setFailedState(null)
                setRetryKey((prev) => prev + 1)
              }}
            >
              <RefreshCwIcon data-icon="inline-start" aria-hidden="true" />
              Thử tải lại
            </Button>
          </div>
        </AlertDescription>
      </Alert>
    )
  }

  const resolvedTitle = title ?? alt
  const canZoomOut = zoomPercent > ZOOM_STEPS[0]
  const canZoomIn = zoomPercent < ZOOM_STEPS[ZOOM_STEPS.length - 1]
  const isCustomZoom = zoomPercent !== DEFAULT_ZOOM

  const activeNaturalSize = naturalSize && naturalSize.src === trimmedSrc ? naturalSize : null

  const zoomedImageStyle: React.CSSProperties | undefined = isCustomZoom
    ? activeNaturalSize
      ? {
          width: `${Math.max(120, Math.round((activeNaturalSize.width * zoomPercent) / 100))}px`,
          maxWidth: 'none',
          height: 'auto',
        }
      : {
          width: `${zoomPercent}%`,
          maxWidth: 'none',
          height: 'auto',
        }
    : undefined

  return (
    <>
      <figure
        className={cn(
          'border-border bg-image-canvas flex flex-col gap-2 rounded-xl border p-2',
          className,
        )}
      >
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            setZoomPercent(DEFAULT_ZOOM)
            setLightboxOpen(true)
          }}
          aria-label={`Phóng to ${alt}`}
          className="group relative h-auto w-full justify-center overflow-hidden rounded-lg p-1 hover:bg-transparent"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={`${trimmedSrc}-${retryKey}`}
            src={trimmedSrc}
            alt={alt}
            loading="lazy"
            className={cn(
              'mx-auto w-auto rounded-lg object-contain transition-transform duration-150 group-hover:scale-[1.01]',
              SIZE_IMAGE_CLASS[size],
            )}
            onLoad={(event) => {
              const target = event.currentTarget
              if (target.naturalWidth > 0 && target.naturalHeight > 0) {
                setNaturalSize({
                  src: trimmedSrc,
                  width: target.naturalWidth,
                  height: target.naturalHeight,
                })
              }
            }}
            onError={() => setFailedState({ src: trimmedSrc, retryKey })}
          />
          <Badge
            variant="outline"
            className="bg-background/85 text-foreground pointer-events-none absolute right-2 bottom-2 shadow-xs backdrop-blur-xs transition-opacity sm:opacity-80 sm:group-hover:opacity-100"
          >
            <ZoomInIcon data-icon="inline-start" aria-hidden="true" />
            Phóng to
          </Badge>
        </Button>

        {caption ? (
          <figcaption className="text-muted-foreground text-center text-xs">{caption}</figcaption>
        ) : null}
      </figure>

      <Dialog open={lightboxOpen} onOpenChange={setLightboxOpen}>
        <DialogContent className="flex max-h-[92vh] w-full flex-col gap-4 p-4 sm:max-w-[92vw] sm:p-5">
          <DialogHeader className="pr-10">
            <DialogTitle className="text-sm sm:text-base">{resolvedTitle}</DialogTitle>
            <DialogDescription className="sr-only">
              Chế độ xem phóng to hình ảnh minh họa. Dùng nút cộng trừ hoặc phím cộng, trừ, 0 để
              điều chỉnh mức phóng to và nhấn Escape để đóng.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <ButtonGroup>
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                disabled={!canZoomOut}
                onClick={() => stepZoom(-1)}
                aria-label="Thu nhỏ ảnh"
              >
                <ZoomOutIcon aria-hidden="true" />
              </Button>
              <ButtonGroupText className="text-muted-foreground min-w-14 justify-center font-mono text-xs tabular-nums">
                {zoomPercent}%
              </ButtonGroupText>
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                disabled={!canZoomIn}
                onClick={() => stepZoom(1)}
                aria-label="Phóng to ảnh"
              >
                <ZoomInIcon aria-hidden="true" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!isCustomZoom}
                onClick={() => setZoomPercent(DEFAULT_ZOOM)}
              >
                <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
                Vừa khung
              </Button>
            </ButtonGroup>

            <div className="flex flex-wrap items-center gap-1.5">
              <Toggle
                variant="outline"
                size="sm"
                pressed={contrastCanvas}
                onPressedChange={setContrastCanvas}
              >
                <ContrastIcon data-icon="inline-start" aria-hidden="true" />
                {contrastCanvas ? 'Nền sáng (Đang bật)' : 'Nền sáng'}
              </Toggle>
              <Button
                variant="outline"
                size="sm"
                render={<a href={trimmedSrc} target="_blank" rel="noopener noreferrer" />}
                nativeButton={false}
              >
                <ExternalLinkIcon data-icon="inline-start" aria-hidden="true" />
                Mở tab mới
              </Button>
            </div>
          </div>

          <ScrollArea
            className={cn(
              'border-border flex min-h-48 flex-1 rounded-xl border',
              contrastCanvas ? 'bg-image-canvas-contrast' : 'bg-image-canvas',
            )}
          >
            <div
              className={cn(
                'flex min-h-48 w-full p-3',
                isCustomZoom ? 'items-start justify-start' : 'items-center justify-center',
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={trimmedSrc}
                alt={alt}
                style={zoomedImageStyle}
                className={cn(
                  'rounded-lg object-contain',
                  !isCustomZoom && 'max-h-[70vh] max-w-full',
                )}
                onLoad={(event) => {
                  const target = event.currentTarget
                  if (target.naturalWidth > 0 && target.naturalHeight > 0) {
                    setNaturalSize({
                      src: trimmedSrc,
                      width: target.naturalWidth,
                      height: target.naturalHeight,
                    })
                  }
                }}
              />
            </div>
            <ScrollBar orientation="horizontal" />
          </ScrollArea>

          {caption ? (
            <p className="text-muted-foreground text-center text-xs">{caption}</p>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  )
}
