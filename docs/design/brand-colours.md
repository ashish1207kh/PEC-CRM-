# CampusOne — Extracted Brand Colours (`https://prathyusha.edu.in`)

Extracted directly from the live website HTML & Elementor/theme CSS on 14 Dec 2026:

| Element / CSS Source | Extracted Hex | Usage in CampusOne |
| :--- | :---: | :--- |
| `#pec-scholarship-float .pec-action`, `#pec-scholarship-float h3` | **`#981A1E`** | **`--primary` (Light)**: Primary buttons, active navigation, links, headings emphasis (8.39:1 on white — passes WCAG AA/AAA). |
| `#TopHeader.top-header-icon.elementor-element-9f5770f` | `#A90F0F` | Top strip crimson variant; documented brand crimson companion. |
| `:root { --color-secondary; --color-title; }`, CTA hover | **`#110C2D`** | **`--accent` (Light)**: Deep indigo-navy secondary action buttons, emphasis badges (18.85:1 on white — passes WCAG AAA). |
| `.bottom-header.elementor-element-7f97142b`, `body` | `#FFFFFF` | Matches `--surface` (`#FFFFFF`). |
| `.pec-alumni-subtitle` | `#FFE3A0` | Warm gold accent (used only on dark/crimson surfaces, never as text on light background due to low contrast). |
| `footer#colophon` (`.elementor-12769`) | `#181818` | Dark charcoal footer reference. |

## Dark Theme Derivation
- `--primary` (button fill with `#FFFFFF` text): `#981A1E` (7.65:1 with white text).
- `--primary-text` / link highlight on `#1E293B` surface: `#FCA5A5` (8.16:1 — passes WCAG AAA).
- `--accent` (button fill with `#FFFFFF` text): `#312E81` (derived lighter indigo from `#110C2D`, 9.21:1 with white text); `--accent-soft` text on `#1E293B`: `#A5B4FC` (7.61:1).
- Neutral background (`#0F172A`), surface (`#1E293B`), text (`#F8FAFC`), muted (`#94A3B8`), success (`#4ADE80`), warning (`#FBBF24`), danger (`#F87171`).
- Local Logo: Saved offline to `apps/web/public/pec-logo.png` (`768x131`, 82 KB) from `https://prathyusha.edu.in/wp-content/uploads/2024/09/PRATHYUSHA-ENGINEERING-COLLEGE-An-Autonomous-Institution.png`.
