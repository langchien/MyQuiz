# Quy ước UI (`shadcn/ui` + `@base-ui/react` + Tailwind CSS v4)

Tài liệu này lưu lại các quy ước con trỏ chuột (`cursor-pointer`) và hành vi form component để áp dụng nhất quán khi cài mới hoặc cập nhật component từ `shadcn CLI`.

---

## 1. Lý do phải bổ sung `cursor-pointer` thủ công

1. **Tailwind CSS v4** đã bỏ rule `button { cursor: pointer }` khỏi `preflight.css` để quay về mặc định của trình duyệt (`cursor: default` cho `<button>`, `cursor: pointer` chỉ cho `<a>`).
2. **shadcn/ui v4 + Base UI** giữ nguyên quy ước này và đặt thêm `cursor-default` trên một số menu/option item.
3. Trong web app `GeminiQuiz`, dự án chọn hiển thị con trỏ bàn tay (`cursor-pointer`) cho các phần tử bấm được để tăng độ rõ ràng khi thao tác bằng chuột trên Desktop.
4. **Lưu ý cú pháp Tailwind:** Dùng `cursor-pointer` (không phải `pointer-cursor`).

---

## 2. Danh sách 15 file trong `next-app/components/ui/` đã cấu hình `cursor-pointer`

Khi chạy `shadcn add` để cài component mới hoặc ghi đè (`--overwrite`), cần kiểm tra lại và giữ nguyên các cấu hình sau:

| File                | Thành phần đã thêm / đổi sang `cursor-pointer`                                                                                              | Ghi chú trạng thái disabled                                                               |
| :------------------ | :------------------------------------------------------------------------------------------------------------------------------------------ | :---------------------------------------------------------------------------------------- |
| `button.tsx`        | `buttonVariants`                                                                                                                            | Giữ `disabled:pointer-events-none`                                                        |
| `checkbox.tsx`      | `Checkbox`                                                                                                                                  | Giữ `disabled:cursor-not-allowed`                                                         |
| `radio-group.tsx`   | `RadioGroupItem`                                                                                                                            | Giữ `disabled:cursor-not-allowed`                                                         |
| `switch.tsx`        | `Switch`                                                                                                                                    | Giữ `data-disabled:cursor-not-allowed`                                                    |
| `tabs.tsx`          | `TabsTrigger`                                                                                                                               | Giữ `disabled:pointer-events-none aria-disabled:pointer-events-none`                      |
| `toggle.tsx`        | `toggleVariants` (tự áp dụng cho `ToggleGroupItem`)                                                                                         | Giữ `disabled:pointer-events-none`                                                        |
| `accordion.tsx`     | `AccordionTrigger`                                                                                                                          | Giữ `aria-disabled:pointer-events-none`                                                   |
| `collapsible.tsx`   | `CollapsibleTrigger` (`cn("cursor-pointer disabled:cursor-not-allowed", className)`)                                                        | Dùng `disabled:cursor-not-allowed`                                                        |
| `select.tsx`        | `SelectTrigger`; đổi `cursor-default` → `cursor-pointer` ở `SelectItem`, `SelectScrollUpButton`, `SelectScrollDownButton`                   | Giữ `disabled:cursor-not-allowed` / `data-disabled:pointer-events-none`                   |
| `dropdown-menu.tsx` | Đổi `cursor-default` → `cursor-pointer` ở `DropdownMenuItem`, `DropdownMenuSubTrigger`, `DropdownMenuCheckboxItem`, `DropdownMenuRadioItem` | Giữ `data-disabled:pointer-events-none` (nơi có sẵn)                                      |
| `combobox.tsx`      | `ComboboxTrigger`; đổi `cursor-default` → `cursor-pointer` ở `ComboboxItem`                                                                 | Giữ `data-disabled:pointer-events-none`                                                   |
| `command.tsx`       | Đổi `cursor-default` → `cursor-pointer` ở `CommandItem`                                                                                     | Giữ `data-[disabled=true]:pointer-events-none`                                            |
| `label.tsx`         | `Label` (tự áp dụng cho `FieldLabel`)                                                                                                       | Giữ `group-data-[disabled=true]:pointer-events-none peer-disabled:cursor-not-allowed`     |
| `breadcrumb.tsx`    | `BreadcrumbLink`                                                                                                                            | `BreadcrumbPage` giữ nguyên                                                               |
| `sidebar.tsx`       | `SidebarGroupAction`, `SidebarMenuButton`, `SidebarMenuAction`, `SidebarMenuSubButton`                                                      | Giữ `disabled:pointer-events-none` và `SidebarRail` (`cursor-w-resize`/`cursor-e-resize`) |

> **Lưu ý khi dùng `<Button>` bị khóa qua `aria-disabled`:** Vì `buttonVariants` có `cursor-pointer`, nơi nào muốn hiện mũi tên mặc định khi bị khóa cần truyền override `cursor-default` (như đang làm trong `next-app/features/quiz/components/quiz-progress-bar.tsx`). `cn` + `tailwind-merge` sẽ tự ghi đè đúng.

---

## 3. Các component giữ nguyên cursor mặc định / chuyên biệt

- **`Input`, `Textarea`, `InputGroupAddon`**: giữ `cursor-text`.
- **`SidebarRail`**: giữ `cursor-w-resize` / `cursor-e-resize`.
- **`SidebarResizeHandle`**: giữ `cursor-col-resize`.
- **`Card`, `Badge`, `Avatar`, `Table`, `Separator`, `BreadcrumbPage`**: giữ `cursor-default`. Chỉ thêm `className="cursor-pointer"` ở nơi sử dụng nếu gắn hành động click / điều hướng.
- Các **Trigger không tự gắn style** (`DialogTrigger`, `AlertDialogTrigger`, `SheetTrigger`, `PopoverTrigger`, `DropdownMenuTrigger`, `TooltipTrigger`) kế thừa cursor từ element truyền vào qua `render`.

---
