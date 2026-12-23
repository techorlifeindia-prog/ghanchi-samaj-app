# 🎯 Ghanchi Samaj App — Coding Rules & Standards

## 1. KISS Principle & Architecture (Keep It Simple & Smart)
- **Single Responsibility & Domain Cohesion (DDD)**: Group code cleanly by features/domains so files stay few, cohesive, and easy to navigate. Do not scatter a simple feature across many tiny micro-files.
- **Single-Domain File Size Standard (500–700 Lines Ceiling)**: A cohesive single-domain file up to **500–700 lines** is allowed as an **upper ceiling** to prevent splitting modules into tiny micro-files — NOT a target to fill. Aim for 150–350 compact lines whenever possible.
  - Only split a file when it exceeds **700+ lines** (mixing unrelated domains, e.g., `server/storage.ts`), OR when extracting a genuinely reusable component/hook needed across multiple screens.
  - Keep every feature module strictly within **1–3 meaningful files max** (avoid creating single-use `utils/` or one-off micro header component files).
- **Compact-First & Zero-Duplication KISS Rule**: Never make a file long through copy-pasted JSX, repeated fetch/toast wrappers, or over-wrapped formatting.
  - Whenever **2+ inputs, cards, tabs, stats items, or API actions** share the same pattern, write **one local helper or config array + `.map()`** inside the same file.
  - Write concise **1–3 line JSX** for simple elements (`<button>`, `<input>`, badges) instead of stretching single props across 6–10 lines.
  - **Minimum-Diff Hook & Handler Rule**: Never stretch simple effects, refs, handlers, or scroll/focus logic across 8–12 lines — keep simple `useEffect`/event logic to **1–3 compact lines**, avoid speculative wrapper timers unless strictly required, and aim for minimal line additions (`+1` to `+4` lines for small UI fixes).
  - **Reuse Before Adding**: Check existing shared components/helpers first instead of duplicating forms or logic across pages (e.g., Auth forms, `VillageInput`, `locationGotraData`).
- **Clear Section Navigation**: Larger single-domain files (400–700 lines) MUST organize blocks cleanly with `[GSA-...-01]`, `-02`, `-03` section headers for instant navigation.
- **Single Source of Truth**: State management for global features (like Language Translation & Navigation) must use React Context (`LanguageContext`).

## 2. Apple Glassmorphism Design System
- **Unified Glass Utility Classes**: Always use predefined utility classes from `index.css`:
  - `.glass-panel` for primary background cards & hero banners.
  - `.glass-card` for interactive hoverable grid items.
  - `.glass-nav` for frosted glass navigation headers.
  - `.apple-gradient-gold` for primary high-converting call-to-action buttons.
- **Responsive Layout Integrity**: Ensure top header controls (`Logo`, `Language Switcher`, `AI Bot`) and mobile bottom dock never overlap or collide.

## 3. Bilingual Support (Hindi & English)
- **Mandatory Translation Keys**: Every UI text string must be registered in `LanguageContext.tsx` with both `hi` (Hindi) and `en` (English) definitions.
- **Dynamic Translation Hook**: Access translations using `const { t } = useLanguage();`.

## 4. Code Quality & Performance
- **Zero Errors & Clean Build**: Code must compile cleanly with `npx tsc --noEmit`.
- **Standard CSS Imports**: Use `@import "tailwindcss/..."` syntax in `index.css` to prevent IDE CSS linter warnings.

## 5. Mandatory 100% Collision-Free Code Tagging Standard (`GSA-`)
- **File Header Tag (Line 1)**: Every file in `client/` and `server/` MUST declare an absolute namespace tag on Line 1: `// [GSA-<MODULE>-<TIER>-<TYPE>]` (e.g. `// [GSA-NAV-F-CM]`).
- **Numeric Section S.No (`-01`, `-02`)**: Main logic blocks MUST use numeric serial numbers (e.g. `// [GSA-MAT-F-PG-01: Filter State & Hooks]`).
- **Alphabetic Sub-Block S.No (`-01.A`, `-01.B`)**: Sub-logic branches MUST use alphabetic serial numbers (e.g. `// [GSA-MAT-F-PG-01.A: 2-Gotra Exclusion Helper]`).
- **No Semi/Short Abbreviations**: Abbreviated or ambiguous tags like `[GSA-MAT]` are strictly forbidden. Always use full namespaces.

## 6. Database Safety Rules (KhataHisab Standard)
- **Mandatory Migrations over Push**: Never use raw `drizzle-kit push` in production. Always use `drizzle-kit generate` to create SQL migration files in `./migrations`, manually review them to ensure no accidental `DROP TABLE` or `DROP COLUMN` statements exist, and then apply them.
- **Pre-Change Backup**: Any command affecting database schema or production data MUST be preceded by a full database backup.

## 7. Data Persistence (DB-First Rule)
- **No LocalStorage for Core Data**: Never use `localStorage` to save core business data like Member Profiles, KYC details, or Family Trees. All such data MUST be sent to the backend (PostgreSQL via API routes) immediately upon form submission so that the Admin Panel and Database remain the Single Source of Truth. LocalStorage is strictly reserved for UI preferences (like selected language or theme).