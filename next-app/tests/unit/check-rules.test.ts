import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { analyzeSourceFile } from '../../scripts/check-rules.mjs'

describe('check-rules (R1–R10)', () => {
  it('R1: blocks asChild and render={<Link />} without nativeButton={false}', () => {
    const badAsChild = analyzeSourceFile(
      'components/nav.tsx',
      `export function Nav() { return <Button asChild><a href="/">Home</a></Button> }`,
    )
    assert.ok(badAsChild.some((f) => f.rule === 'R1' && f.severity === 'ERROR'))

    const badRender = analyzeSourceFile(
      'components/nav.tsx',
      `export function Nav() { return <Button render={<Link href="/" />}>Home</Button> }`,
    )
    assert.ok(badRender.some((f) => f.rule === 'R1' && f.severity === 'ERROR'))

    const goodRender = analyzeSourceFile(
      'components/nav.tsx',
      `export function Nav() { return <Button render={<Link href="/" />} nativeButton={false}>Home</Button> }`,
    )
    assert.equal(goodRender.length, 0)

    const goodUseRenderPrimitives = analyzeSourceFile(
      'components/nav.tsx',
      `export function Nav() { return <><BreadcrumbLink render={<Link href="/" />}>Home</BreadcrumbLink><Badge render={<Link href="/tags/1" />}>Tag</Badge><Item render={<Link href="/sets/1" />}>Set</Item><TooltipTrigger render={<SidebarMenuButton render={<Link href="/folders/1" />} />}>Folder</TooltipTrigger></> }`,
    )
    assert.equal(goodUseRenderPrimitives.length, 0)
  })

  it('R2: blocks space-x-* and space-y-* utilities', () => {
    const bad = analyzeSourceFile(
      'components/list.tsx',
      `export function List() { return <div className="md:space-y-4">Hi</div> }`,
    )
    assert.ok(bad.some((f) => f.rule === 'R2' && f.severity === 'ERROR'))

    const good = analyzeSourceFile(
      'components/list.tsx',
      `export function List() { return <div className="flex flex-col gap-4">Hi</div> }`,
    )
    assert.equal(good.length, 0)
  })

  it('R3: blocks raw HTML form/layout tags outside components/ui/', () => {
    const bad = analyzeSourceFile(
      'app/page.tsx',
      `export default function Page() { return <button type="button">Click</button> }`,
    )
    assert.ok(bad.some((f) => f.rule === 'R3' && f.severity === 'ERROR'))

    const ignoredInUi = analyzeSourceFile(
      'components/ui/button.tsx',
      `export function Button() { return <button type="button">Click</button> }`,
    )
    assert.equal(ignoredInUi.filter((f) => f.rule === 'R3').length, 0)
  })

  it('R4: blocks raw Tailwind colors and dark: color overrides', () => {
    const badRaw = analyzeSourceFile(
      'components/card.tsx',
      `export function Card() { return <div className="bg-blue-500 text-slate-900" /> }`,
    )
    assert.equal(badRaw.filter((f) => f.rule === 'R4').length, 2)

    const badDark = analyzeSourceFile(
      'components/card.tsx',
      `export function Card() { return <div className="dark:bg-muted dark:text-foreground" /> }`,
    )
    assert.equal(badDark.filter((f) => f.rule === 'R4').length, 2)

    const good = analyzeSourceFile(
      'components/card.tsx',
      `export function Card() { return <div className="bg-card text-card-foreground border-border" /> }`,
    )
    assert.equal(good.length, 0)
  })

  it('R5: blocks forwardRef and useContext(', () => {
    const bad = analyzeSourceFile(
      'components/box.tsx',
      `import { forwardRef, useContext } from 'react'
export const Box = forwardRef(() => { const x = useContext(Ctx); return <div>{x}</div> })`,
    )
    const r5 = bad.filter((f) => f.rule === 'R5' && f.severity === 'ERROR')
    assert.ok(r5.some((f) => f.message.includes('forwardRef')))
    assert.ok(r5.some((f) => f.message.includes('useContext')))
  })

  it('ignores rule keywords inside comments and handles Windows paths', () => {
    const commented = analyzeSourceFile(
      'components/safe.tsx',
      `// asChild space-y-4 bg-blue-500 forwardRef <button>
/* dangerouslySetInnerHTML */
export function Safe() { return <div className="flex gap-2">OK</div> }`,
    )
    assert.equal(commented.length, 0)

    const winPathViolation = analyzeSourceFile(
      'features\\quiz\\components\\view.tsx',
      `import { Tree } from '@/features/folders/components/tree'
export function View() { return <Tree /> }`,
    )
    assert.ok(winPathViolation.some((f) => f.rule === 'R9' && f.severity === 'ERROR'))
  })

  it('R6: blocks dangerouslySetInnerHTML everywhere including components/ui/', () => {
    const bad = analyzeSourceFile(
      'components/ui/raw.tsx',
      `export function Raw() { return <div dangerouslySetInnerHTML={{ __html: '<b>hi</b>' }} /> }`,
    )
    assert.ok(bad.some((f) => f.rule === 'R6' && f.severity === 'ERROR'))
  })

  it('R7: warns (not error) when .tsx exceeds 400 lines', () => {
    const longFile = Array.from({ length: 405 }, () => '// line').join('\n')
    const res = analyzeSourceFile('components/big.tsx', longFile)
    assert.ok(res.some((f) => f.rule === 'R7' && f.severity === 'WARN'))
    assert.equal(res.filter((f) => f.severity === 'ERROR').length, 0)
  })

  it('R8: blocks DB/Prisma imports in client files and components/ui/', () => {
    const badClient = analyzeSourceFile(
      'features/quiz/components/runner.tsx',
      `'use client'
import { prisma } from '@/lib/prisma'
export function Runner() { return <div>{String(prisma)}</div> }`,
    )
    assert.ok(badClient.some((f) => f.rule === 'R8' && f.severity === 'ERROR'))

    const goodServer = analyzeSourceFile(
      'features/quiz/queries.ts',
      `import { prisma } from '@/lib/prisma'
export async function getQuiz() { return prisma }`,
    )
    assert.equal(goodServer.length, 0)
  })

  it('R9: blocks cross-feature deep component imports', () => {
    const bad = analyzeSourceFile(
      'features/quiz/components/view.tsx',
      `import { FolderTree } from '@/features/folders/components/folder-tree'
export function View() { return <FolderTree /> }`,
    )
    assert.ok(bad.some((f) => f.rule === 'R9' && f.severity === 'ERROR'))

    const goodSameFeature = analyzeSourceFile(
      'features/quiz/components/view.tsx',
      `import { Progress } from '@/features/quiz/components/progress'
export function View() { return <Progress /> }`,
    )
    assert.equal(goodSameFeature.length, 0)
  })

  it('R10: requires use server directive and zod import in features/*/actions.ts', () => {
    const bad = analyzeSourceFile(
      'features/folders/actions.ts',
      `export async function createFolder(name: string) { return name }`,
    )
    assert.equal(bad.filter((f) => f.rule === 'R10').length, 2)

    const good = analyzeSourceFile(
      'features/folders/actions.ts',
      `'use server'
import { z } from 'zod'
export async function createFolder(name: string) { return z.string().parse(name) }`,
    )
    assert.equal(good.length, 0)
  })
})
