# CampusOne — Design System Specification

## 1. Colour Tokens & WCAG 2.2 AA Contrast
| Token | Light | Dark | Contrast / Usage |
| :--- | :--- | :--- | :--- |
| `--primary` | `#1E3A8A` | `#3B82F6` | Primary buttons, active nav, links (≥7:1 on `#FFFFFF`, ≥4.5:1 dark) |
| `--accent` | `#0F766E` | `#14B8A6` | Secondary emphasis, confirm admit/save actions |
| `--bg` | `#F8FAFC` | `#0F172A` | Application canvas |
| `--surface` | `#FFFFFF` | `#1E293B` | Cards, tables, sidebar, topbar |
| `--text` | `#0F172A` | `#F8FAFC` | Primary copy (17.7:1 light, 15.8:1 dark) |
| `--muted` | `#475569` | `#94A3B8` | Labels, secondary metadata (7.5:1 light, 6.2:1 dark) |
| `--border` | `#E2E8F0` | `#334155` | 1px hairline borders |
| `--hover` | `#F1F5F9` | `#273549` | Row & menu hover surface |
| `--selected` | `#EFF6FF` | `#1E3A8A33` | Selected table row / card |
| `--disabled` | `#CBD5E1` | `#475569` | Disabled controls |
| `--focus-ring` | `#1E3A8A` | `#60A5FA` | 2px solid outline + 2px offset |
| `--success` | `#15803D` | `#22C55E` | Present, Paid, Published (with Check icon) |
| `--warning` | `#B45309` | `#F59E0B` | Pending, Low confidence, Shortage 65–74% (with Alert icon) |
| `--danger` | `#B91C1C` | `#EF4444` | Absent, Arrear, Error, <65% (with X icon) |
| `--chart-1..4` | `#1E3A8A`, `#0F766E`, `#B45309`, `#64748B` | Same/brightened | Always paired with accessible `<table />` toggle |

## 2. Typography, Spacing, Radius, Elevation & Z-Index
- **Font**: `Inter` (self-hosted `@fontsource/inter`), `font-variant-numeric: tabular-nums` on `.tabular-nums` (marks, INR currency, attendance %).
- **Type Scale**: `12px` caption/badge, `14px` body (`16px` on mobile `<input>`/`<select>`/`<textarea>`), `16px` card heading, `20px` page title, `24px` stat KPI.
- **Grid**: `8px` spacing (`4px` tight table cells). Touch targets ≥ `44px` height on mobile.
- **Radius**: `4px` badges, `6px` inputs/buttons, `8px` cards/modals.
- **Elevation**: Flat 1px borders (`--border`) instead of heavy shadows/glassmorphism; `shadow-sm` only for popovers/modals.
- **Z-Index**: `10` sticky table headers, `20` sidebar/bottom nav, `30` topbar, `40` drawers, `50` modals/confirms, `60` toasts.

## 3. Component Matrix (Variants, States, Keyboard)
| Component | Variants | States | Keyboard / A11y |
| :--- | :--- | :--- | :--- |
| **Button / IconButton** | Primary, Secondary, Danger, Ghost | Default, Hover, Focus, Active, Disabled, Loading | `Enter`/`Space`, `aria-busy`, `aria-label` on icon-only |
| **Link** | Inline, Nav | Default, Hover, Focus, Active | Standard anchor / router link |
| **Text/Number/Select/Combobox/Date/Time** | Standard, Inline-table | Default, Focus, Disabled, Error (`aria-invalid` + `aria-describedby`) | Arrow nav in Combobox, Esc closes popover |
| **Checkbox / Radio / Switch / FileUpload** | Group, Single, Dropzone | Checked, Unchecked, Indeterminate, Disabled, Error | `Space` toggles, `role="switch"` `aria-checked` |
| **DataTable** | Standard, Card-stack (<768px) | Loading (Skeleton), Empty, Error, Bulk-selected | Sticky header, sort buttons, column chooser, CSV export |
| **StatCard & Chart+Table** | KPI, Bar/Trend + Table switch | Loading, Empty | `aria-pressed` on Chart/Table toggle |
| **Modal / Drawer / ConfirmDialog** | Center Modal, Right Drawer | Open, Closed | Focus trap, `Esc` closes, returns focus to trigger |
| **Tabs & Stepper** | Horizontal Tabs, Linear Stepper | Active, Completed, Disabled | `ArrowLeft/Right` on Tabs, `aria-current="step"` |
| **StatusBadge & Banner** | Neutral, Primary, Success, Warning, Danger | Static, Dismissible | Icon + text always paired (never colour alone) |
| **KanbanBoard** | 6-Stage CRM | Empty column, Drag/Keyboard move | Keyboard "Move Stage" button on every card |
| **Calendar & TimetableGrid** | Month/Week Calendar, Period Grid | Holiday, Clash, Substitution | Grid navigation + readable period labels |
| **AttendanceRoster** | 60-student fast toggle grid | Present (default), Absent, Leave-locked | Tap/Space toggles absent; summary live count |
| **MarksEntryGrid** | Keyboard + Excel-paste grid | Draft, Locked, Error (>maxMarks) | `ArrowUp/Down/Enter/Tab` moves cells; `Ctrl+V` parses TSV |
| **ScanViewer** | Side-by-side image + form | Zoom 100–200%, Rotate 90°, Highlight cell | Keyboard zoom/rotate controls |
| **ApprovalBar & Timeline** | Sticky Bottom Bar, Vertical Timeline | Pending, Approved, Returned | Explicit action labels ("Approve marks", "Return") |
| **Toast, EmptyState, Skeleton, PrintLayout** | Info/Success/Error Toast, Print `@media print` | Visible, Reduced-motion | `role="status"` / `role="alert"` |
