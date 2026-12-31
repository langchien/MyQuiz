export const SIDEBAR_WIDTH_COOKIE = 'sidebar_width'
export const SIDEBAR_WIDTH_COOKIE_MAX_AGE = 60 * 60 * 24 * 365 // 1 năm
export const SIDEBAR_WIDTH_DEFAULT = 304 // 19rem
export const SIDEBAR_WIDTH_MIN = 240
export const SIDEBAR_WIDTH_MAX = 420
export const SIDEBAR_WIDTH_STEP = 16

export const SIDEBAR_TREE_INDENT_PX = 12
export const SIDEBAR_TREE_MAX_INDENT_DEPTH = 4 // Cấp 5 (depth = 4) là trần thụt lề = 48px

/** Giới hạn độ rộng Sidebar trong khoảng an toàn [240px, 420px]. */
export function clampSidebarWidth(value: number): number {
  if (!Number.isFinite(value)) {
    return SIDEBAR_WIDTH_DEFAULT
  }
  return Math.min(SIDEBAR_WIDTH_MAX, Math.max(SIDEBAR_WIDTH_MIN, Math.round(value)))
}

/** Đọc giá trị độ rộng Sidebar từ cookie SSR; trả về mặc định (304px) nếu không hợp lệ. */
export function parseSidebarWidthCookie(raw: string | undefined): number {
  if (!raw) {
    return SIDEBAR_WIDTH_DEFAULT
  }
  const trimmed = raw.trim()
  if (!/^\d+(?:\.\d+)?$/.test(trimmed)) {
    return SIDEBAR_WIDTH_DEFAULT
  }
  const parsed = Number.parseFloat(trimmed)
  if (!Number.isFinite(parsed)) {
    return SIDEBAR_WIDTH_DEFAULT
  }
  return clampSidebarWidth(parsed)
}

/** Tính độ thụt lề ngang cho nút thư mục theo `depth` (0-indexed), trần tại cấp 5. */
export function getFolderIndentPx(depth: number): number {
  if (!Number.isFinite(depth) || depth <= 0) {
    return 0
  }
  const clampedDepth = Math.min(Math.floor(depth), SIDEBAR_TREE_MAX_INDENT_DEPTH)
  return clampedDepth * SIDEBAR_TREE_INDENT_PX
}

/** Tạo chuỗi `document.cookie` để lưu độ rộng Sidebar trên trình duyệt. */
export function serializeSidebarWidthCookie(widthPx: number): string {
  const clamped = clampSidebarWidth(widthPx)
  return `${SIDEBAR_WIDTH_COOKIE}=${clamped}; path=/; max-age=${SIDEBAR_WIDTH_COOKIE_MAX_AGE}; SameSite=Lax`
}
