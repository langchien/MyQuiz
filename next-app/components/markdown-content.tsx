import type { Components } from 'react-markdown'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Separator } from '@/components/ui/separator'
import { isValidImageUrl } from '@/lib/quiz-json-schema'
import { cn } from '@/lib/utils'

export interface MarkdownContentProps {
  content: string
  compact?: boolean
  className?: string
}

const markdownComponents: Components = {
  a: ({ children, href, ...props }) => (
    <a
      {...props}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-primary underline underline-offset-4 hover:opacity-80"
    >
      {children}
    </a>
  ),
  img: ({ src, alt }) => {
    if (typeof src !== 'string' || !isValidImageUrl(src)) {
      return null
    }
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={src.trim()}
        alt={typeof alt === 'string' && alt.trim().length > 0 ? alt : 'Hình ảnh minh họa'}
        loading="lazy"
        className="border-border bg-image-canvas my-1.5 max-h-72 max-w-full rounded-xl border object-contain p-1"
      />
    )
  },
  p: ({ children }) => <p className="leading-relaxed">{children}</p>,
  ul: ({ children }) => <ul className="flex list-disc flex-col gap-1 pl-5">{children}</ul>,
  ol: ({ children }) => <ol className="flex list-decimal flex-col gap-1 pl-5">{children}</ol>,
  li: ({ children }) => <li className="leading-relaxed">{children}</li>,
  blockquote: ({ children }) => (
    <blockquote className="border-border text-muted-foreground border-l-2 pl-3 italic">
      {children}
    </blockquote>
  ),
  pre: ({ children }) => (
    <pre className="border-border bg-muted/70 overflow-x-auto rounded-xl border p-3 font-mono text-xs leading-relaxed [&_code]:rounded-none [&_code]:bg-transparent [&_code]:p-0 [&_code]:text-inherit">
      {children}
    </pre>
  ),
  code: ({ children }) => (
    <code className="bg-muted rounded-md px-1.5 py-0.5 font-mono text-[0.875em]">{children}</code>
  ),
  hr: () => <Separator className="my-2" />,
  h1: ({ children }) => <h3 className="text-base font-semibold tracking-tight">{children}</h3>,
  h2: ({ children }) => <h4 className="text-sm font-semibold tracking-tight">{children}</h4>,
  h3: ({ children }) => <h5 className="text-sm font-medium">{children}</h5>,
  strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
}

export function MarkdownContent({ content, compact = false, className }: MarkdownContentProps) {
  return (
    <div
      className={cn(
        'text-foreground flex min-w-0 flex-col break-words',
        compact ? 'gap-1.5 text-sm' : 'gap-2.5 text-sm lg:text-[15px]',
        '[&_table]:border-border [&_th]:bg-muted/60 [&_table]:w-full [&_table]:border-collapse [&_table]:text-xs [&_td]:border [&_td]:px-2.5 [&_td]:py-1.5 [&_th]:border [&_th]:px-2.5 [&_th]:py-1.5 [&_th]:text-left [&_th]:font-semibold',
        className,
      )}
    >
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
        {content}
      </ReactMarkdown>
    </div>
  )
}
