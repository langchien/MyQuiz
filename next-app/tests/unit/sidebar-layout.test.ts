import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  SIDEBAR_TREE_INDENT_PX,
  SIDEBAR_TREE_MAX_INDENT_DEPTH,
  SIDEBAR_WIDTH_COOKIE,
  SIDEBAR_WIDTH_DEFAULT,
  SIDEBAR_WIDTH_MAX,
  SIDEBAR_WIDTH_MIN,
  clampSidebarWidth,
  getFolderIndentPx,
  parseSidebarWidthCookie,
  serializeSidebarWidthCookie,
} from '../../lib/sidebar-layout'

describe('sidebar-layout helpers', () => {
  it('clamps sidebar width strictly within [min, max]', () => {
    assert.equal(SIDEBAR_WIDTH_DEFAULT, 304)
    assert.equal(clampSidebarWidth(100), SIDEBAR_WIDTH_MIN)
    assert.equal(clampSidebarWidth(SIDEBAR_WIDTH_MIN), SIDEBAR_WIDTH_MIN)
    assert.equal(clampSidebarWidth(315.6), 316)
    assert.equal(clampSidebarWidth(SIDEBAR_WIDTH_MAX), SIDEBAR_WIDTH_MAX)
    assert.equal(clampSidebarWidth(900), SIDEBAR_WIDTH_MAX)
    assert.equal(clampSidebarWidth(Number.NaN), SIDEBAR_WIDTH_DEFAULT)
    assert.equal(clampSidebarWidth(Number.POSITIVE_INFINITY), SIDEBAR_WIDTH_DEFAULT)
  })

  it('parses sidebar_width cookie safely and falls back to default on invalid values', () => {
    assert.equal(parseSidebarWidthCookie(undefined), SIDEBAR_WIDTH_DEFAULT)
    assert.equal(parseSidebarWidthCookie(''), SIDEBAR_WIDTH_DEFAULT)
    assert.equal(parseSidebarWidthCookie('abc'), SIDEBAR_WIDTH_DEFAULT)
    assert.equal(parseSidebarWidthCookie('-120'), SIDEBAR_WIDTH_DEFAULT)
    assert.equal(parseSidebarWidthCookie('320px'), SIDEBAR_WIDTH_DEFAULT)
    assert.equal(parseSidebarWidthCookie(' 360 '), 360)
    assert.equal(parseSidebarWidthCookie('180'), SIDEBAR_WIDTH_MIN)
    assert.equal(parseSidebarWidthCookie('640'), SIDEBAR_WIDTH_MAX)
  })

  it('serializes sidebar_width cookie with clamped integer value', () => {
    const serialized = serializeSidebarWidthCookie(355.4)
    assert.ok(serialized.startsWith(`${SIDEBAR_WIDTH_COOKIE}=355;`))
    assert.ok(serialized.includes('path=/'))
    assert.ok(serialized.includes('SameSite=Lax'))
  })

  it('calculates 12px/level indentation capped at level 5 (depth = 4)', () => {
    assert.equal(SIDEBAR_TREE_INDENT_PX, 12)
    assert.equal(SIDEBAR_TREE_MAX_INDENT_DEPTH, 4)
    assert.equal(getFolderIndentPx(-1), 0)
    assert.equal(getFolderIndentPx(0), 0)
    assert.equal(getFolderIndentPx(1), 12)
    assert.equal(getFolderIndentPx(2), 24)
    assert.equal(getFolderIndentPx(3), 36)
    assert.equal(getFolderIndentPx(4), 48)
    assert.equal(getFolderIndentPx(5), 48)
    assert.equal(getFolderIndentPx(9), 48)
  })
})
