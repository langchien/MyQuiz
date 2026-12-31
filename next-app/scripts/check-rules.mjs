import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const SCAN_DIRS = ['app', 'components', 'features', 'lib']
const IGNORED_SEGMENTS = new Set([
  'node_modules',
  '.next',
  'generated',
  'dist',
  'build',
  'out',
])

const RAW_COLOR_PALETTE =
  'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose'

const RAW_COLOR_REGEX = new RegExp(
  `(?<![a-zA-Z0-9_-])(?:[a-z0-9-]+:)*(?:bg|text|border|ring|fill|stroke|from|via|to)-(?:${RAW_COLOR_PALETTE})-\\d{2,3}(?:/\\d+)?(?![a-zA-Z0-9_-])`,
  'g',
)

const DARK_COLOR_OVERRIDE_REGEX =
  /(?<![a-zA-Z0-9_-])dark:(?:[a-z0-9-]+:)*(?:bg|text|border|ring|fill|stroke|from|via|to)-[a-zA-Z0-9[\]()/.-]+/g

const SPACE_UTILITY_REGEX =
  /(?<![a-zA-Z0-9_-])(?:[a-z0-9-]+:)*space-[xy]-[^\s"'`{}]+/g

const RAW_HTML_TAG_REGEX = /<(button|input|select|textarea|hr|table)(?=[\s/>])/g

const DB_IMPORT_REGEX =
  /(?:from\s+['"]|import\s*\(\s*['"])([^'"]*(?:@\/lib\/prisma|@prisma\/orm-|prisma\/contract|generated\/prisma)[^'"]*)['"]/g

const CROSS_FEATURE_COMPONENT_IMPORT_REGEX =
  /(?:from\s+['"]|import\s*\(\s*['"])(@\/features\/([^/'"]+)\/components(?:\/[^'"]*)?|(?:\.\.\/)+([^/'"]+)\/components(?:\/[^'"]*)?)['"]/g

/**
 * Strip single-line and block comments while preserving line count
 * so reported line numbers stay accurate.
 */
function stripCommentsPreserveLines(source) {
  let result = ''
  let i = 0
  let inSingle = false
  let inDouble = false
  let inTemplate = false

  while (i < source.length) {
    const ch = source[i]
    const next = source[i + 1]

    if (inSingle) {
      result += ch
      if (ch === '\\' && i + 1 < source.length) {
        result += next
        i += 2
        continue
      }
      if (ch === "'") inSingle = false
      i += 1
      continue
    }

    if (inDouble) {
      result += ch
      if (ch === '\\' && i + 1 < source.length) {
        result += next
        i += 2
        continue
      }
      if (ch === '"') inDouble = false
      i += 1
      continue
    }

    if (inTemplate) {
      result += ch
      if (ch === '\\' && i + 1 < source.length) {
        result += next
        i += 2
        continue
      }
      if (ch === '`') inTemplate = false
      i += 1
      continue
    }

    if (ch === '/' && next === '/') {
      while (i < source.length && source[i] !== '\n') {
        result += ' '
        i += 1
      }
      continue
    }

    if (ch === '/' && next === '*') {
      result += '  '
      i += 2
      while (i < source.length && !(source[i] === '*' && source[i + 1] === '/')) {
        result += source[i] === '\n' ? '\n' : ' '
        i += 1
      }
      if (i < source.length) {
        result += '  '
        i += 2
      }
      continue
    }

    if (ch === "'") inSingle = true
    else if (ch === '"') inDouble = true
    else if (ch === '`') inTemplate = true

    result += ch
    i += 1
  }

  return result
}

function getLineNumber(source, index) {
  let line = 1
  for (let i = 0; i < index && i < source.length; i += 1) {
    if (source[i] === '\n') line += 1
  }
  return line
}

function isClientFile(strippedSource) {
  const firstCodeLine = strippedSource
    .split('\n')
    .map((line) => line.trim())
    .find((line) => line.length > 0)
  return firstCodeLine === "'use client'" || firstCodeLine === '"use client"' || firstCodeLine === "'use client';" || firstCodeLine === '"use client";'
}

function hasUseServerDirective(strippedSource) {
  const firstCodeLine = strippedSource
    .split('\n')
    .map((line) => line.trim())
    .find((line) => line.length > 0)
  return firstCodeLine === "'use server'" || firstCodeLine === '"use server"' || firstCodeLine === "'use server';" || firstCodeLine === '"use server";'
}

const USE_RENDER_NON_BUTTON_COMPONENTS = new Set([
  'Badge',
  'BreadcrumbLink',
  'ButtonGroupText',
  'Item',
  'SidebarGroupAction',
  'SidebarGroupLabel',
  'SidebarMenuAction',
  'SidebarMenuButton',
  'SidebarMenuSubButton',
  'TooltipTrigger',
])

function findNonButtonRenderViolations(strippedSource) {
  const violations = []
  const renderRegex = /\brender\s*=\s*\{/g
  let match

  while ((match = renderRegex.exec(strippedSource)) !== null) {
    const braceStart = match.index + match[0].length - 1
    let depth = 0
    let endIdx = braceStart
    for (let i = braceStart; i < strippedSource.length; i += 1) {
      if (strippedSource[i] === '{') depth += 1
      else if (strippedSource[i] === '}') {
        depth -= 1
        if (depth === 0) {
          endIdx = i
          break
        }
      }
    }

    const renderExpr = strippedSource.slice(braceStart, endIdx + 1)
    if (!/<(a|Link|span)(?=[\s/>])/.test(renderExpr)) {
      continue
    }

    // Locate enclosing JSX opening tag around match.index
    let tagStart = match.index
    while (tagStart > 0 && strippedSource[tagStart] !== '<') {
      tagStart -= 1
    }

    let tagEnd = endIdx + 1
    let braceDepth = 0
    while (tagEnd < strippedSource.length) {
      const ch = strippedSource[tagEnd]
      if (ch === '{') braceDepth += 1
      else if (ch === '}') braceDepth = Math.max(0, braceDepth - 1)
      else if (ch === '>' && braceDepth === 0) break
      tagEnd += 1
    }

    const openingTag = strippedSource.slice(tagStart, tagEnd + 1)
    const tagNameMatch = openingTag.match(/^<([A-Za-z0-9_.]+)/)
    if (tagNameMatch && USE_RENDER_NON_BUTTON_COMPONENTS.has(tagNameMatch[1])) {
      continue
    }

    if (!/\bnativeButton\s*=\s*\{\s*false\s*\}/.test(openingTag)) {
      violations.push({
        line: getLineNumber(strippedSource, match.index),
        message: 'render={<a|<Link|<span .../>} bắt buộc phải có nativeButton={false}',
      })
    }
  }

  return violations
}

/**
 * Analyze a single file against R1–R10.
 * @param {string} relPath Normalized POSIX relative path from next-app root.
 * @param {string} content Raw UTF-8 source text.
 * @returns {Array<{ rule: string, severity: 'ERROR' | 'WARN', file: string, line: number, message: string }>}
 */
export function analyzeSourceFile(relPath, content) {
  const normalizedPath = relPath.replaceAll('\\', '/')
  const findings = []
  const stripped = stripCommentsPreserveLines(content)
  const isUiPrimitive =
    normalizedPath.startsWith('components/ui/') || normalizedPath.includes('/components/ui/')
  const isTsx = normalizedPath.endsWith('.tsx')

  const push = (rule, severity, line, message) => {
    findings.push({ rule, severity, file: normalizedPath, line, message })
  }

  // R6: Forbid dangerouslySetInnerHTML everywhere (including components/ui)
  const dangerousRegex = /\bdangerouslySetInnerHTML\b/g
  let m
  while ((m = dangerousRegex.exec(stripped)) !== null) {
    push('R6', 'ERROR', getLineNumber(stripped, m.index), 'Cấm sử dụng dangerouslySetInnerHTML')
  }

  // R8: DB boundary for 'use client' files and components/ui/*
  if (isUiPrimitive || isClientFile(stripped)) {
    DB_IMPORT_REGEX.lastIndex = 0
    while ((m = DB_IMPORT_REGEX.exec(stripped)) !== null) {
      push(
        'R8',
        'ERROR',
        getLineNumber(stripped, m.index),
        `File client/UI không được import lớp DB/Prisma: ${m[1]}`,
      )
    }
  }

  // R9: Module boundary between features/<A> and features/<B>/components/*
  const featureMatch = normalizedPath.match(/^features\/([^/]+)\//)
  if (featureMatch) {
    const currentDomain = featureMatch[1]
    CROSS_FEATURE_COMPONENT_IMPORT_REGEX.lastIndex = 0
    while ((m = CROSS_FEATURE_COMPONENT_IMPORT_REGEX.exec(stripped)) !== null) {
      const targetDomain = m[2] ?? m[3]
      if (targetDomain && targetDomain !== currentDomain) {
        push(
          'R9',
          'ERROR',
          getLineNumber(stripped, m.index),
          `features/${currentDomain} không được import sâu vào features/${targetDomain}/components/*`,
        )
      }
    }
  }

  // R10: Server Action Guard for features/*/actions.ts
  if (/^features\/[^/]+\/actions\.ts$/.test(normalizedPath)) {
    if (!hasUseServerDirective(stripped)) {
      push('R10', 'ERROR', 1, "File actions.ts bắt buộc phải có 'use server' ở dòng lệnh đầu tiên")
    }
    if (!/from\s+['"]zod['"]/.test(stripped)) {
      push('R10', 'ERROR', 1, 'File actions.ts bắt buộc phải import zod để validate đầu vào')
    }
  }

  // Rules R1–R5 & R7 exclude generated shadcn primitives in components/ui/*
  if (!isUiPrimitive) {
    // R1: Forbid asChild & require nativeButton={false} on non-button render
    const asChildRegex = /\basChild\b/g
    while ((m = asChildRegex.exec(stripped)) !== null) {
      push(
        'R1',
        'ERROR',
        getLineNumber(stripped, m.index),
        'Cấm sử dụng asChild (dùng prop render của Base UI)',
      )
    }
    for (const v of findNonButtonRenderViolations(stripped)) {
      push('R1', 'ERROR', v.line, v.message)
    }

    // R2: Forbid space-x-* / space-y-*
    SPACE_UTILITY_REGEX.lastIndex = 0
    while ((m = SPACE_UTILITY_REGEX.exec(stripped)) !== null) {
      push(
        'R2',
        'ERROR',
        getLineNumber(stripped, m.index),
        `Cấm dùng ${m[0]} (hãy dùng flex/grid + gap-*)`,
      )
    }

    // R3: Forbid raw HTML form/layout tags in TSX outside components/ui/
    if (isTsx) {
      RAW_HTML_TAG_REGEX.lastIndex = 0
      while ((m = RAW_HTML_TAG_REGEX.exec(stripped)) !== null) {
        push(
          'R3',
          'ERROR',
          getLineNumber(stripped, m.index),
          `Cấm dùng thẻ HTML thuần <${m[1]}> ngoài components/ui/`,
        )
      }
    }

    // R4: Forbid raw Tailwind colors & dark: color overrides
    RAW_COLOR_REGEX.lastIndex = 0
    while ((m = RAW_COLOR_REGEX.exec(stripped)) !== null) {
      push(
        'R4',
        'ERROR',
        getLineNumber(stripped, m.index),
        `Cấm dùng màu Tailwind raw "${m[0]}" (dùng semantic token trong globals.css)`,
      )
    }
    DARK_COLOR_OVERRIDE_REGEX.lastIndex = 0
    while ((m = DARK_COLOR_OVERRIDE_REGEX.exec(stripped)) !== null) {
      push(
        'R4',
        'ERROR',
        getLineNumber(stripped, m.index),
        `Cấm dùng dark: color override "${m[0]}" (dùng semantic token)`,
      )
    }

    // R5: Forbid forwardRef and useContext(
    const forwardRefRegex = /\bforwardRef\b/g
    while ((m = forwardRefRegex.exec(stripped)) !== null) {
      push('R5', 'ERROR', getLineNumber(stripped, m.index), 'Cấm dùng forwardRef trong React 19')
    }
    const useContextRegex = /\buseContext\s*\(/g
    while ((m = useContextRegex.exec(stripped)) !== null) {
      push(
        'R5',
        'ERROR',
        getLineNumber(stripped, m.index),
        'Cấm dùng useContext( trực tiếp trong React 19 (dùng use())',
      )
    }

    // R7: Warn if .tsx exceeds 400 lines
    if (isTsx) {
      const lineCount = content.split('\n').length
      if (lineCount > 400) {
        push(
          'R7',
          'WARN',
          lineCount,
          `File .tsx dài ${lineCount} dòng (vượt ngưỡng khuyến nghị 400 dòng)`,
        )
      }
    }
  }

  return findings
}

function collectFiles(rootDir) {
  const files = []

  const walk = (dir) => {
    if (!fs.existsSync(dir)) return
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (IGNORED_SEGMENTS.has(entry.name)) continue
      const fullPath = path.join(dir, entry.name)
      if (entry.isDirectory()) {
        walk(fullPath)
      } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) {
        files.push(fullPath)
      }
    }
  }

  for (const sub of SCAN_DIRS) {
    walk(path.join(rootDir, sub))
  }

  return files
}

export function runRulesCheck(rootDir) {
  const files = collectFiles(rootDir)
  const allFindings = []

  for (const filePath of files) {
    const relPath = path.relative(rootDir, filePath).replaceAll('\\', '/')
    const content = fs.readFileSync(filePath, 'utf8')
    allFindings.push(...analyzeSourceFile(relPath, content))
  }

  return {
    scannedCount: files.length,
    findings: allFindings,
    errorCount: allFindings.filter((f) => f.severity === 'ERROR').length,
    warnCount: allFindings.filter((f) => f.severity === 'WARN').length,
  }
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)

if (isMain) {
  const nextAppRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
  const { scannedCount, findings, errorCount, warnCount } = runRulesCheck(nextAppRoot)

  for (const finding of findings) {
    const prefix = finding.severity === 'ERROR' ? '[ERROR]' : '[WARN ]'
    console.log(
      `${prefix} ${finding.rule} ${finding.file}:${finding.line} — ${finding.message}`,
    )
  }

  console.log(
    `\ncheck-rules: scanned ${scannedCount} file(s), ${errorCount} error(s), ${warnCount} warning(s).`,
  )

  if (errorCount > 0) {
    process.exit(1)
  }
}
