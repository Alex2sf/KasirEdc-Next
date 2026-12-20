# DESIGN.md - SHANTI BASRI CELL

## Identity & Purpose
- **Product Name**: SHANTI BASRI CELL (BRILink & Konter Management POS)
- **Wordmark**: `SHANTI BASRI CELL` rendered in bold typographic header (no fabricated logo graphic, per R-23). User badge uses initial avatar + active user name and role.
- **Dial**: `ENERGY 1 / RHYTHM 2 / MOTION 1`
  - **ENERGY 1**: Calm, high-legibility financial workspace built for daily counter operations.
  - **RHYTHM 2**: Consistent data grids paired with focused summary strips and interactive modal flows.
  - **MOTION 1**: Subtle hover states and crisp modal open/close transitions only; zero decorative bounce or scroll animations.

## Color Palette (R-29, R-25, R-34)
Maximum 2 core colors + 1 accent, verified for WCAG AA contrast (>= 4.5:1) in both Light Mode and Dark Mode:
1. **Primary Core (Banking Blue)**:
   - Light Mode: `#0F4C81` (Deep Banking Blue for navigation, primary buttons, active tabs)
   - Dark Mode: `#3B82F6` (Clear Blue for primary controls) with `#0F172A` / `#1E293B` surfaces
2. **Neutral Surfaces**:
   - Light Mode: `#F8FAFC` page canvas, `#FFFFFF` cards, `#E2E8F0` borders, `#0F172A` primary text, `#475569` secondary text
   - Dark Mode: `#0B1120` page canvas, `#111827` cards, `#1F2937` borders, `#F8FAFC` primary text, `#94A3B8` secondary text
3. **Accent (Profit Emerald)**:
   - Light Mode: `#15803D` (`#DCFCE7` soft badge surface) for net profit, completed cash-in, and positive stock
   - Dark Mode: `#22C55E` (`#052E16` soft badge surface)
4. **Semantic Alert (Danger Red)**:
   - Light Mode: `#B91C1C` / Dark Mode: `#EF4444` for Void, Cash-Out, Low Stock, and Unpaid Debt (`Hutang Belum Lunas`)

## Typography & Number Discipline
- **Font**: `Plus Jakarta Sans` (UI & headings) + system tabular numeric rendering (`tabular-nums`).
- **Currency Rule**: Every Rupiah display uses `whitespace-nowrap tabular-nums` so `Rp` never wraps onto a separate line from its nominal value.
- **Layout Rule**: Full-width responsive grid (`grid-cols-2 md:grid-cols-4 xl:grid-cols-5`) for account balances so operators see all 13 accounts at a glance on desktop/tablet without cramped horizontal scrolling.
- **Copywriting Rule**: Zero em dashes (Unicode U+2014) anywhere in UI text or documentation.
