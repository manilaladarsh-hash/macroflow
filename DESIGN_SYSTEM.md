# MacroFlow Design System & Figma MCP Integration Rules

This document defines the authoritative design system architecture, tokens, component patterns, icon conventions, styling methodology, and project layout for **MacroFlow (v7.0 — Precision Nutrition Studio)**. Use these rules whenever translating Figma frames or components into MacroFlow code via Model Context Protocol (MCP) tools.

---

## 1. Token Definitions

### Location & Format
All design tokens are defined as CSS Custom Properties (`--token-name`) inside a single local stylesheet:
- **Source of truth**: [`styles/app.css`](styles/app.css)
- **Theme scopes**:
  - `:root` — Light theme default (Clinical Neutral Light)
  - `:root[data-theme="dark"]` — Explicit Dark theme (Obsidian Precision)
  - `@media (prefers-color-scheme: dark)` (`:root:not([data-theme="light"])`) — Automatic OS dark mode
- **Transformation system**: None. Tokens are consumed natively at runtime via CSS `var(--token)` and read dynamically in JavaScript for SVG chart rendering via `themeColor(name, fallback)` in [`src/features/coaching-insights.ts`](src/features/coaching-insights.ts).

### Core Token Reference

```css
/* styles/app.css — Spacing Scale (4px base) & Architectural Radii */
:root {
    --sp-1: 4px;   --sp-2: 8px;   --sp-3: 12px;  --sp-4: 16px;
    --sp-5: 20px;  --sp-6: 24px;  --sp-8: 32px;

    --r-xs: 6px;   --r-sm: 8px;   --r-md: 10px;
    --r-lg: 12px;  --r-xl: 14px;  --r-pill: 999px;

    /* Surfaces & Ink (Light) */
    --bg: #F6F7F9;
    --sidebar-bg: #FBFBFD;
    --surface: #FFFFFF;
    --surface-2: #F1F3F6;
    --surface-3: #E5E9F0;
    --text: #111827;
    --text-2: #374151;
    --muted: #5B6576;
    --faint: #8490A3;
    --line: rgba(17, 24, 39, 0.08);
    --line-strong: rgba(17, 24, 39, 0.14);

    /* Semantic Nutrition Pigments */
    --btn-primary-bg: #0E7C57; /* Botanical Emerald CTA */
    --kcal: #34c759;           /* Required test invariant */
    --ink-kcal: #0E8F63;       /* Calories & primary ring */
    --protein: #D94E3B;        /* Terracotta / Coral */
    --carbs: #2563EB;          /* Precision Cobalt */
    --fat: #C78212;            /* Warm Ochre */
    --fiber: #0D9488;          /* Sage Teal */
    --water: #0284C7;          /* Hydration Azure */
    --ai: #D97706;             /* Warm Amber (never purple!) */
    --warn: #D97706;
    --danger: #DC3F39;
}
```

### Hard Guardrails
1. **No purple/violet accents** on dark or light themes (`--ai` must remain warm amber `#D97706` / `#F59E0B`; `--kcal: #34c759` must be preserved).
2. **Tabular numerals** (`.num`, `font-variant-numeric: tabular-nums`) are required on all calorie, macro, micronutrient, weight, and date counters to prevent horizontal jitter during updates.
3. **Disciplined geometry**: Do not exceed `14px` radius on standard cards or `16px` on sheets/modals; avoid decorative radial gradients inside cards.

---

## 2. Component Library

### Location & Architecture
MacroFlow uses a **pre-rendered zero-framework HTML shell + modular TypeScript controllers** compiled into a single global bundle (`dist/app.js`) with zero external runtime dependencies:

- **App Shell & Modals**: [`src/ui/shell.ts`](src/ui/shell.ts) defines `APP_SHELL_HTML` (mounted into `#app-root` at build time into `index.html` and hydrated at runtime via `mountAppShell()`).
- **Interactive Overlay System**:
  - `.overlay` + `.sheet` — Bottom sheets on mobile, centered dialogs on desktop (`.sheet-wide` for studio flows like Recipes & Daily Routine).
  - `.screen` — Full-viewport panels on mobile, wide desktop panels (`#modal-food-search`, `#modal-settings`).
  - Dynamic stacking via `showOverlay(id)` / `hideOverlay(id)` (`overlayStack` assigns escalating `z-index`, traps keyboard focus, restores focus on close, and closes on `Escape`).
- **Core UI Primitives** (defined in [`styles/app.css`](styles/app.css)):
  - **Buttons**: `.btn`, `.btn-primary`, `.btn-soft`, `.btn-ghost`, `.btn-danger`, `.btn-sm`, `.btn-block`, `.icon-btn`, `.chip`, `.water-btn`, `.show-more-btn` (full-width `44px` paginated browse CTA).
  - **Inputs & Controls**: `.input`, `.input-unit`, `.select`, `.textarea`, `.seg` (segmented controls), `.disclosure` (expandable accordion row), `.stepper`, `.amount-row` (mobile flex portion stepper + ellipsis unit selector for Indian household portions `katori`/`bowl`/`glass`/`cup`/`tbsp`/`tsp`), `.filter-chips`, `.cuisine-chips` (horizontal scrollable regional cuisine strip directly below `#search-filter-chips`), `#scanner-actions` (2×2 multi-mode scanner grid: Photo, Type number, Nutrition label, Meal plate).
  - **Cards & Data Surfaces**: `.hero` (Calorie + 4-Macro Hero), `.meal` (Meal card with `.entry` rows and `.em-col` macro pills), `.card` (Analytics / Progress container), `.tile` (KPI stat tile), `.rail-group` (Grouped telemetry card), `.insight-row` (Actionable nutrition summary with `.ins-tag.is-target` / `.is-estimate` / `.is-ul`), `.micro-bar-cell` (Vitamin/mineral progress cell), `.badge.cuisine` (subtle botanical-teal cuisine pill on regional search rows & `#review-badges`), `.scan-suggestions` / `.scan-sug-row` (1-tap verified Indian staple miss-recovery cards inside `#modal-scanner`).
  - **Feedback**: `#toast-container` (`.toast` with optional Undo button), `.mf-skel-row` (shimmer skeleton rows), `#mf-chart-tooltip` (pointer-tracked interactive SVG chart popover).

### Component Pattern Example (Meal Card)
```ts
// src/ui/shell.ts
function renderMealCardHtml(slot: ShellMealSlot): string {
    const { key, label } = slot;
    return `
        <section class="meal" id="meal-${key}">
            <div class="meal-head">
                <div class="meal-title">
                    <h3>${label}</h3>
                    <span class="meal-pro-dot hidden" id="meal-pro-hit-${key}"></span>
                    <span class="meal-kcal" id="badge-${key}-cal"></span>
                </div>
                <div class="meal-head-actions">
                    <button type="button" class="meal-plus" onclick="openFoodSearchModal('${key}')"
                        aria-label="Add food to ${label}">${svgIcon('plus')}</button>
                </div>
            </div>
            <div class="meal-macros hidden" id="meal-macros-${key}" aria-hidden="true"></div>
            <div id="meal-content-${key}" class="meal-content">
                <div id="logged-list-${key}"></div>
                <div id="suggestion-slot-${key}"></div>
            </div>
        </section>`;
}
```

### Storybook / Visual Documentation
There is no external Storybook. Instead, MacroFlow uses automated headless Chromium visual verification (`verify_ui.py`) capturing Desktop (`1440×900`), Tablet (`820×1180`), and Mobile (`390×844`) renders across Light and Dark themes, paired with `v5_button_verifier.py` and `e2e_test.py`.

---

## 3. Frameworks & Libraries

- **UI Framework**: None (Vanilla HTML5 + Strict TypeScript 5.8, `"strict": true`). **Important**: `tsconfig.json` uses `"outFile": "dist/app.js"`, so TypeScript files in `src/` share a single global scope and MUST NOT use ES module `import` / `export` syntax.
- **Core Computation Engine**: Rust (`crates/macroflow-core`) compiled to WebAssembly (`pkg/macroflow_core.wasm`, inlined as base64 in `src/wasm-bytes.ts`), paired with a pure-TypeScript CSP fallback (`src/wasm-fallback.ts`) when `wasm-unsafe-eval` is restricted.
- **Styling**: 100% Vanilla CSS in [`styles/app.css`](styles/app.css). Zero Tailwind CDN, zero CSS-in-JS, zero CSS preprocessors.
- **Build System**: Custom Node build pipeline in [`scripts/build.mjs`](scripts/build.mjs):
  - `npm run build:wasm` — Compiles `crates/macroflow-core` to `wasm32-unknown-unknown`, encodes base64 into `src/wasm-bytes.ts`, extracts `MACROFLOW_FALLBACK_DATA`.
  - `npm run build:ts` — Compiles `src/**/*.ts` → `dist/app.js` and `src/sw.ts` → `sw.js`, and pre-renders `APP_SHELL_HTML` directly into `index.html`.
  - `npm run typecheck` — Strict typecheck across app and service worker configs.

---

## 4. Asset Management

- **Zero External CDNs**: `index.html`, `styles/app.css`, `dist/app.js`, and `sw.js` load **zero** third-party fonts, scripts, icons, or stylesheets at runtime (enforced by `tests/overhaul.test.cjs` and `verify_ui.py`).
- **Fonts**: Native system font stack (`--sans: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", "Segoe UI", Roboto, sans-serif`, `--serif` display stack, `--mono` monospace stack) for instant 0ms FCP and native iOS/macOS feel.
- **Charts & Graphics**: Dynamically generated inline SVGs from [`crates/macroflow-core/src/analytics.rs`](crates/macroflow-core/src/analytics.rs) (bar charts, pair-bar charts, dual-line trend charts, macro donuts) and inline SVG brand/icon vectors.
- **Offline Caching**: Service Worker ([`src/sw.ts`](src/sw.ts) → `sw.js`, cache `macroflow-v3.6`) caches static shell assets (`index.html`, `styles/app.css`, `config.js`, `dist/app.js`, `manifest.webmanifest`, app icons) with zero `.wasm` entries in `SHELL` (WASM is base64-embedded in `dist/app.js`).
- **Audio Policy**: Zero audio APIs or sound assets (enforced by `tests/setup.test.cjs`).

---

## 5. Icon System

### Location & Usage
All icons live in [`src/ui/icons.ts`](src/ui/icons.ts) inside `MF_ICON_PATHS` (`Readonly<Record<string, string>>`) as clean 24×24 stroke-based Lucide-style SVG path strings (`stroke="currentColor"`, `stroke-width="1.85"`, `stroke-linecap="round"`, `stroke-linejoin="round"`).

### API & Naming Convention
- **Naming**: Lowercase `kebab-case` semantic names (e.g., `'house'`, `'book-open'`, `'chart-simple'`, `'arrow-trend-up'`, `'user-circle'`, `'droplet'`, `'lightbulb'`, `'magnifying-glass'`, `'barcode'`, `'pot-food'`, `'repeat'`).
- **Helper Functions**:
  - `svgIcon(name, extraClass?)` — Renders `<svg class="mf-svg-icon" viewBox="0 0 24 24" ...>` (automatically strips legacy `fa-` prefixes and supports `spin`).
  - `renderFoodIconBadge(iconTuple, size?)` — Renders category-tinted `.fi.fi-<tone>` badges for food items.
  - `macroflowBrandMarkSvg()` — Renders the 28×28 rounded-squircle MacroFlow emblem with the Botanical Emerald vitality dot.

```ts
// Adding or using an icon (src/ui/icons.ts + src/ui/shell.ts)
'droplet': '<path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/>',

// Usage inside template literals:
`<button class="nav-btn">${svgIcon('house')}<span>Today</span></button>`
```

- **Strict Rule**: Never introduce FontAwesome `<i class="fa-...">` elements or external icon CDN fonts (blocked by `tests/overhaul.test.cjs`).

---

## 6. Styling Approach

- **Methodology**: Semantic BEM-adjacent component classes + state modifier classes (`.is-active`, `.is-selected`, `.is-diary-mode`, `.is-met`, `.is-over`, `.is-low`, `.is-ul`, `.hidden`) inside [`styles/app.css`](styles/app.css).
- **Responsive Breakpoints** (Mobile-first CSS):
  - **Mobile (`< 768px`)**: Single-column workspace, 5-destination frosted bottom navigation bar (`#bottom-nav` respecting `env(safe-area-inset-bottom)`), thumb-zone floating `+` action button (`#mb-log.nav-fab`), and CSS `order` priority on Today (`Hero → Search → Quick Add → Water → Daily Summary → Meals`).
  - **Tablet (`768px – 1099px`)**: Compact `82px` sticky left navigation rail (`#desktop-rail`), bottom nav hidden, adaptive single/two-column content grids.
  - **Desktop (`>= 1100px`)**: Full `240px` architectural left sidebar (`#desktop-rail`) with 5 primary destinations (`Today`, `Food Diary`, `Nutrition`, `Progress`, `Profile & Settings`), Tools group (`Recipes`, `Daily Routine`), streak counter, and theme switcher; 2-column Today grid (`1.32fr / 0.94fr`) or focused `960px` Food Diary view.
- **Accessibility & Motion**:
  - Every interactive control meets `>= 44px` tap targets on mobile and visible `:focus-visible` outlines.
  - Scoped `.chart > svg` sizing prevents oversized SVG collapse/bleed.
  - Complete `@media (prefers-reduced-motion: reduce)` rule disables transitions, panel entrance animations, and skeleton shimmer.
  - Dedicated `@media print` rules produce clean monochrome diary printouts.

---

## 7. Project Structure

```text
macroflow/
├── index.html                        # Pre-rendered shell (built by scripts/build.mjs)
├── manifest.webmanifest              # PWA manifest
├── DESIGN_SYSTEM.md                  # Figma MCP & design system rules (this file)
├── styles/
│   └── app.css                       # Unified tokens, themes, responsive layout & components
├── scripts/
│   └── build.mjs                     # Wasm + TypeScript + index.html pre-render build script
├── crates/macroflow-core/src/        # Rust WebAssembly core engine
│   ├── lib.rs                        # Wasm FFI exports & self-test suite
│   ├── nutrition.rs                  # TDEE, target clamping, scaling, USDA/OFF normalization
│   ├── analytics.rs                  # Weight trend EWMA, SVG bar/line/donut charts, weekly report
│   ├── coaching.rs                   # Adaptive TDEE, day-type cycling, macro solver, Navy BF%
│   ├── parser.rs                     # Offline natural-language meal parser
│   ├── search.rs                     # Typo-tolerant local food search & query normalization
│   ├── staples/                      # Verified 582 foods across Indian (186) & 10 global cuisine regions, 26 micros, RDAs, ULs & DQ-1..DQ-9 tests (mod.rs, core.rs, indian.rs, indian_aliases.rs, world.rs, world_aliases.rs)
│   ├── barcode.rs                    # GTIN normalization & iOS camera selection
│   └── health.rs                     # Apple Health / Shortcuts / CSV / XML parser
├── src/
│   ├── types.ts                      # Strict TypeScript domain & UI contracts
│   ├── wasm.ts                       # Rust Wasm loader with transparent JS fallback bridge
│   ├── wasm-fallback.ts              # Pure-TS fallback engine for strict-CSP sandboxes
│   ├── wasm-bytes.ts                 # Generated base64 Wasm & fallback dataset
│   ├── domain.ts                     # Shared domain bridges & nutrition wrappers
│   ├── sw.ts                         # Offline service worker
│   ├── state/
│   │   └── store.ts                  # State schema, safeStorage*, IndexedDB mirror, migrations
│   ├── ui/
│   │   ├── icons.ts                  # Zero-dependency inline SVG icon registry
│   │   └── shell.ts                  # App shell HTML, overlay stack, CSP delegation, chart tooltips
│   └── features/
│       ├── diary.ts                  # Today hero, 4 core macros, water, daily insights, meals, quick add
│       ├── power-tools.ts            # Instant autocomplete, NLP log, omnibox, recipes, micro matrix, tape log
│       ├── coaching-insights.ts      # Nutrition tab, custom ranges, SVG charts, averages table, fasting
│       ├── progress-health.ts        # Weight trend, goal estimator, strength, heatmap, Apple Health sync
│       ├── routines.ts               # Daily Routine recurring items & Usuals frequency ranking
│       ├── search-ai.ts              # Full food search, cuisine discovery chips, composable density+cuisine filtering, 30-item pagination, cuisine badges, offline-first Describe Meal, Gemini Vision/Text, USDA/OFF
│       ├── scanner.ts                # Camera barcode scanner & label OCR
│       └── settings-app.ts           # 5-destination router, date strip, Profile & Settings, onboarding
└── tests/                            # 173 multi-timezone Node VM regression tests (tests/*.test.cjs), 283 4-tier E2E acceptance tests (tests/e2e/), paired with 68 Rust unit tests (npm run test:rust)
```
