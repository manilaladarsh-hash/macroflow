# MacroFlow

A personal nutrition tracker for logging meals, scanning packaged foods, and tracking calories, macronutrients, weight, and strength progress. Designed for phones first, and works in desktop browsers too.

**[Open MacroFlow](https://manilaladarsh-hash.github.io/macroflow/)**

On a phone, use your browser's **Add to Home Screen** option to open MacroFlow like an app.

## How to use

0. **Light or dark, and silent:** MacroFlow makes no sounds, and looks and feels like an iPhone app: system font, large bold titles, grey grouped lists, one green accent and colourful activity rings. It follows your phone's appearance setting (light or dark). Search, scan and the + button sit within thumb reach. Charts, rings and icons switch with it, even while the app is open.
1. **Set your targets:** on first use, **Set up in 30 seconds** on Today asks your sex, age, height, weight (kg·cm or lb·ft), activity and goal, and shows your daily calories, protein, carbs and fat before you apply them. You can change them any time in **Settings**, where **Calculate my targets** does the same; the profile weight there is in the unit you chose under Weight unit.
2. **Read your rings:** Today opens with four activity-style rings — calories (green, outside), protein (pink), carbs (blue) and fat (yellow, inside). A full ring means you hit that target; going past it draws a second lap. Beside the rings are the numbers, and underneath is the day's equation: goal − food (+ exercise, if you turned that on) = calories left. Tap **Eaten** to switch the big number to calories remaining.
3. **Log fast:**
   - The colourful **Search**, **Scan**, **Photo AI** and **Quick add** buttons sit right under the rings, and the green **+** in the bottom bar opens the same options (plus describe-a-meal, exercise, water and weight) from any tab, with a meal picker and your last few foods.
   - **Quick log** shows your saved meals and recent foods; its **+** logs the same portion again in one tap (with **Undo**). Tap **to Lunch** to change which meal it adds to.
   - **Eating the same thing most days:** an empty meal offers **Same as yesterday** (or **Same as Saturday**, whichever is the last day you had that meal, up to 30 days back) with every food and its calories, and one tap adds it all. The **+** sheet also shows **Repeat lunch from yesterday** for whichever meal you pick, even when that meal already has food. Both have **Undo**, and once a meal has two or more foods the bookmark on its card saves it as a named meal for Quick log.
   - If an empty meal has no history yet, it offers your usual food for it instead.
4. **Add food:** from the Add food screen you can search or browse **582 built-in verified foods across Indian (`186` regional dishes & staples) and 10 global cuisine regions** using the scrollable cuisine chips (`All cuisines`, `Indian`, `East Asian`, `Southeast Asian`, `South Asian`, `Middle Eastern`, `European`, `African`, `Latin & Caribbean`, `N. America & Oceania`, `Basics`) composable with macro-density filters (`Usuals`, `High protein / kcal`, `High fiber`, `Low carb`, `My foods`) and 30-item paginated browsing, or scan a barcode, describe the meal, snap a photo, quick-add calories, or create your own food. Choosing a food opens a review sheet where you set the amount (in servings or grams/ml) and the meal before adding it. The **+** on a search result adds one default serving straight away.
5. **Scan barcodes:** point the camera at the barcode. MacroFlow looks the product up by its exact code in Open Food Facts and USDA's branded foods database. If a product isn't found, **Snap the nutrition label (AI)** reads the label into a new food for you to check and save, and the next scan finds it instantly. If the bars won't read, **Read the numbers with AI** reads the digits under the barcode, or use **From photo** / **Type number**. Tick **Scan several products in a row** to add products one after another without closing the camera.
6. **Edit or remove entries:** each meal is a card with a colour stripe showing its protein / carbs / fat split, and every food has an icon for its type. Tap a food to change the amount eaten (including fractional servings) with a live nutrition preview, move it to another meal, **Log again**, or remove it. Closing the sheet cancels the change.
7. **Save meals you repeat:** when a meal has two or more foods, tap the bookmark on its card. It then appears in **Quick log** and under **My meals** in Add food, where one tap logs every item.
8. **Exercise and water:** log workouts under **Exercise** (calories are estimated from your weight, or enter your watch's number) and tap **+250 ml** / **+500 ml** under **Water** — each glass is 250 ml of your target. Exercise calories are only added to your daily goal if you turn that on in **Settings → Exercise** — leave it off if your calorie target already accounts for your activity level.
9. **Other days and micronutrients:** use the week strip at the top to view or log other days — each day's ring shows how close you were to your goal. On an empty day, **Copy meals from the previous day** repeats yesterday's log. **Vitamins & minerals** at the bottom of Today expands a breakdown; tap a nutrient to see which foods supplied it.
10. **Insights:** choose 7, 14 or 30 days to see:
    - **Calories** as bars split by protein, carbs and fat against your goal;
    - **Eaten vs burned** for finished days with burn data from Apple Health or an import;
    - **Protein** by day against your target;
    - your average **Macro split** next to your target split;
    - **Steps**;
    - a 7-day summary, your logging streak and a fasting timer.

    Tap a bar to open that day.
11. **Progress:** your **weight trend** is a smoothed line through your weigh-ins (10% per day, so one heavy day doesn't swing it), with the weekly rate and your goal line once you use the goal estimator. Progress also has strength check-ins and daily calories, with a 7-day average line and a 4-week heat map.

Diary dates, streaks, and calorie trends follow your browser's local calendar, including daylight saving changes. The app opens today when you return; older records remain accessible through the date bar.

## Health data (Apple Health Hub, Apple Watch, Fitbit & Google Health)

Open the **Apple Health** button in the sidebar (or **Profile & Settings → Apple Health & Wearables → Apple Health Hub**) for three seamless, 100% private integration paths:

### 1. Zero-Paste iPhone Auto-Sync (Recommended — 60-second setup)

1. Open **Shortcuts** on iPhone, tap **+**, and name it **MacroFlow Health**.
2. Add **Find Health Samples** for each metric you want (**Steps**, **Active Energy**, **Resting Energy** for Apple Watch, **Weight**, **Body Fat Percentage**; set *Start Date is in the last 7 days* and *Group by Day* for Steps & Energy).
3. Add one **Text** action using the template copied from **Apple Health Hub → Copy Text template** (no Repeat blocks needed).
4. Add **URL Encode** (input: *Text*), then **Open URLs** pointing to your MacroFlow Auto-Sync prefix (`https://manilaladarsh-hash.github.io/macroflow/#health-sync=`) followed by *URL Encoded Text*. (Alternatively, pass single-day query parameters via `#health-sync?steps=...&active=...&resting=...&weight=...&unit=kg&bf=...&water=...`, or simply end with **Copy to Clipboard**.)
5. Optional hands-free sync: in **Shortcuts → Automation → + → Time of Day** (e.g., 6:30 AM), choose **Daily**, **Run Immediately**, and select **MacroFlow Health**.

Whenever that URL opens, MacroFlow syncs automatically, shows an **Undo** toast, and clears the URL hash cleanly.

### 2. Direct Drag-and-Drop File Import

Open **Apple Health Hub → Import File** (or **Settings → Import health files**) and drop or pick:
- **Health Auto Export** app `.json` exports (`step_count`, `active_energy`, `basal_energy_burned`, `weight_body_mass`, `body_fat_percentage`, `dietary_water` with automatic `kJ → kcal`, `lb → kg`, and water unit conversion),
- **Apple Health** `export.zip` or `export.xml` (Health app → Profile → Export All Health Data),
- **Google Takeout / Fitbit CSV** or `.txt` Shortcut exports.

You always see a preview before importing, manual weigh-ins and manual exercises are never overwritten, and **Remove imported** clears synced health records without touching your food log.

### 3. 2-Way Write-Back to Apple Health & CSV Export

Open **Apple Health Hub → Send to Health** to view today's exact calories, protein, carbs, fat, fiber, sugar, sodium, and water, then tap **Open in Apple Shortcuts** (or **Copy Nutrition JSON**) to write directly into Apple Health via a 3-action companion Shortcut (`MacroFlow Log Nutrition`), or download your full history via **Export CSV**.

## Barcode scanning

- Live scanning uses the browser's built-in barcode detector where available (for example Chrome on Android) and otherwise ZXing-C++ compiled to WebAssembly, loaded on demand (with the JavaScript ZXing port as a last resort). Each scan alternates between the on-screen frame, a wide band, and the whole picture, so off-centre and rotated codes are still read.
- A code is accepted only when its check digit is valid and it has been read in two frames, which filters out blurry misreads. Retail EAN-13, EAN-8, UPC-A, and UPC-E barcodes are supported.
- Lookups are exact: My foods, then Open Food Facts, then USDA FoodData Central's branded foods (matched by the exact GTIN), then a copy saved from your last scan for offline use. MacroFlow never substitutes a "similar" product or an AI guess for an unknown barcode.
- **AI help (needs a Gemini key):** for an unknown product, photograph the nutrition label (and optionally the front of the pack). The AI copies the printed numbers into **Create a food**, flags readings that don't add up (calories versus protein, carbs and fat, or more than the serving can hold), and saves nothing until you check and save. When the bars are too blurry, **Read the numbers with AI** reads the printed digits; they must pass the barcode check digit and you confirm them before the lookup.
- **Batch scanning:** with **Scan several products in a row** ticked, each product shows a card with **Add** (one serving), **Adjust** (amount and meal) or **Skip**, and the camera keeps running. The same product is ignored for 3 seconds so it isn't added twice.
- The camera needs HTTPS (as on GitHub Pages) or `localhost`, plus camera permission. Flashlight, zoom, and switch-camera buttons appear when your device supports them; the chosen camera is remembered. On iPhone Pro models MacroFlow picks the multi-lens back camera, which switches to the macro lens up close; use the switch-camera button if another lens works better. Hold the phone about 15–20 cm away.

## Back up and restore

In **Settings → Your data**:

- **Export** downloads a JSON backup of your saved app data.
- **Import** loads a previously exported JSON backup after you confirm. Export your current data first, because importing can replace existing records and settings.
- **Print / save PDF report** opens the browser print dialog for the current day.

Data is saved in this browser using `localStorage`; there is no account-based sync. Keep backups before clearing browser data or switching devices, and use export/import to move your records.

## Run locally

The app uses `index.html` and `config.js`, with no build step or package installation.

```sh
git clone https://github.com/manilaladarsh-hash/macroflow.git
cd macroflow
python -m http.server 8000
```

With Python 3 installed, open **http://localhost:8000**. On Windows, use `py -m http.server 8000` if `python` is unavailable. Stop the server with **Ctrl+C**.

After the first visit, MacroFlow works offline: a service worker keeps the app, its libraries and fonts cached, so you can open it and log food without a connection. Online food searches, barcode lookups, and AI features need a connection.

## Optional services

- **Gemini (AI):** describe-a-meal, photo estimates, AI search suggestions, and the scanner's label and digit reading need your own Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey). Paste it in **Settings → AI features**; it is stored only in that browser and is never included in exports. AI results always open for review before anything is logged. MacroFlow uses `gemini-flash-latest` and falls back to `gemini-3.8-flash` or `gemini-2.5-flash` if your key can't use it; set an optional `geminiModel` property in `config.js` to force one model.
- **Food databases:** Open Food Facts for search and barcodes, plus USDA FoodData Central. Open Food Facts' search server is often overloaded, so a failed search is retried once and then answered from USDA instead. Without a key, USDA is used through its shared `DEMO_KEY` (a few requests an hour); a free personal key from [api.data.gov](https://fdc.nal.usda.gov/api-key-signup) in **Settings → Food databases** lifts that limit and adds USDA results to every search. Built-in foods and manual entries do not require API credentials.
- **Privacy:** AI requests send the relevant meal description or image to Google; online searches and barcode lookups contact the selected food services. A `config.js` served by a website is readable by visitors, so never put a personal key in it on a hosted copy.

## Built with

- **Rust (`crates/macroflow-core` → `pkg/macroflow_core.wasm`):** Zero-dependency core domain engine compiled to `wasm32-unknown-unknown` WebAssembly — offline natural-language meal parser (`parser.rs`) supporting Indian and global household units & countable dishes (`katori`, `bowl`, `plate`, `thali`, `glass`, `mug`, `ladle`, `roti`, `idli`, `dosa`, `samosa`, `momo`, `taco`, `empanada`, etc.), rolling Adaptive Expenditure (TDEE) & weekly target coaching (`coaching.rs`), "What Fits My Macros?" gap solver, 7-day calorie-neutral Training/Rest macro cycling, 7-day micronutrient completeness & deficiency food advisor, U.S. Navy Body-Fat % / WHtR / FFMI calculator, 5 diet style presets with safe macro clamping, GTIN/UPC-E barcode validation and candidate expansion, Open Food Facts & USDA nutrient normalization (Fiber, Net Carbs, Sugar, Added Sugar, Saturated Fat, 26 micronutrients), lossless portion scaling, AI nutrition-label verification, multi-script diacritic-folding & regional-alias indexed staple search across **582 verified foods and supplements across Indian (`186`) and all `10` global cuisine regions** (IFCT 2017, USDA FDC, FAO/INFOODS, MEXT, CFCD, K-FCT, ASEAN, CIQUAL, CREA, CoFID, etc., plus Kirkland Men's/Hommes & Women's Multivitamins, Vitamin D3, Omega-3, Creatine) with cuisine-filtered lookup (`searchStaplesByCuisine`, `listCuisines`), Hacker's-Diet exponential weight trend smoothing, SVG bar/donut/line chart builders, and CSV/JSON/Apple Health `export.xml` & Shortcut parsers.
- **TypeScript (`src/**/*.ts` → `dist/app.js`, `src/sw.ts` → `sw.js`):** Modular `strict: true` browser UI across `src/state/`, `src/ui/`, and `src/features/` (`diary.ts`, `search-ai.ts`, `coaching-insights.ts`, `progress-health.ts`, `scanner.ts`, `power-tools.ts`, `routines.ts`, `settings-app.ts`), inline SVG vector icon dictionary (`src/ui/icons.ts`), accessible focus-trapped responsive mobile + desktop shell with dynamic overlay z-index stacking (`src/ui/shell.ts`), **Recipes & Meal-Prep Studio** (saved recipes library with 1-tap serving logs and kitchen-scale cooked-gram logger), **offline-first Describe Meal** (instant Rust NLP parsing with Indian thali & western meal examples + optional Gemini AI), **in-app Fasting Start-Time Editor, Confirmation Sheet, and Copy Fallback Sheet** (zero native `prompt`/`confirm` blockers), **Daily Routine auto-logger** (scheduled recurring vitamins/staples with instant Pause/Resume, Skip-today + Undo, and 1-tap presets), **Pinned Usuals & frequency-ranked quick-add strip** (`B · L · D · S` direct meal pills, `Manage` drawer, `★` star pinning, `Usuals` search filter, and inline empty-meal chips), global `⌘K` Omnibox, Weekly Calorie Bank rollover, **cuisine discovery chips composable with macro-density search filters, 30-item paginated browse, subtle cuisine badges, clean brand subtitles (suppressing raw NDB source labels), Indian & global Smart Grocery categorization**, IndexedDB backup mirror alongside `localStorage`, camera/MediaStream barcode scanner orchestration, and `macroflow-v3.6` offline Service Worker calling into the synchronous Rust WebAssembly bridge (`src/wasm.ts`).
- **Web platform & libraries:** Self-contained Editorial Precision Vanilla CSS design system (`styles/app.css` with archival paper Light / matte carbon Dark / System themes and zero runtime CDN dependencies), pre-rendered static HTML shell (`index.html`), on-demand ZXing-C++ (`barcode-detector` Wasm ponyfill), ZXing, and `fflate`, plus optional Open Food Facts, USDA FoodData Central, and Gemini integrations. Prebuilt artifacts (`pkg/macroflow_core.wasm`, `dist/app.js`, `sw.js`, `index.html`) are committed so GitHub Pages and static servers run with zero runtime build step.

### Rebuilding from source

With Rust (`wasm32-unknown-unknown` target) and Node.js 18+:

```sh
npm install
npm run build        # Compiles Rust -> pkg/macroflow_core.wasm, TypeScript -> dist/app.js + sw.js, and pre-renders index.html
npm run android:web  # Stages the 9 Capacitor Android runtime web assets into www/
npm run typecheck    # Strictly type-checks src/**/*.ts and src/sw.ts
npm run test:rust    # Runs native Rust unit & nutritional data-quality tests in crates/macroflow-core
```

## Regression checks

With Node.js 18 or later, run `npm test` (or `node --test tests/*.test.cjs`), `npm run test:rust`, and `node tests/e2e/run-e2e.cjs --tier=all`. These suites run **68 native Rust unit tests**, **173 Node VM harness tests**, and **283 4-tier opaque-box E2E acceptance tests** (`tests/e2e/`, Tiers 1–4) covering Rust Wasm self-tests, UTF-8 safety, the **582-food Indian & global verified catalog (`DQ-1`–`DQ-11`)**, multi-script diacritic & alias search precision, **mobile-first cuisine discovery chips, composable cuisine + density filtering, 30-item pagination, cuisine badges, clean brand subtitles, Indian & global Smart Grocery categorization**, strict-CSP JavaScript fallback parity, offline natural-language meal parsing & offline-first Describe Meal, **Recipes & Meal-Prep Studio** (saved recipes + cooked-gram logging), **dynamic overlay z-index stacking**, **in-app Confirmation, Fasting Editor, and Copy Fallback modals**, **Recurring Daily Routine auto-logging** (Costco Men's/Hommes Multivitamin preset, Pause/Resume, Skip-today + Undo, Training/Rest day-type schedules, no historical backfill), **Pinned Usuals & frequency-weighted quick-add** (`★` pinning, `Usuals` filter, `Manage`, `B/L/D/S` meal pills), Weekly Calorie Bank rollover, per-meal copy-to-today, macro-density search filters (`High protein / kcal`, `High fiber`, `Low carb`), Adaptive TDEE expenditure convergence & coaching check-ins, Training/Rest macro cycling, Macro Gap Solver, Multi-Day Micronutrient Completeness Advisor, U.S. Navy Body-Fat % & WHtR, diet style presets, Fiber / Net Carbs / Sugar / Saturated Fat scaling, Tolerable Upper Limit (UL) warnings, custom food & weigh-in CRUD, `kg`/`lbs` unit conversions, safe Settings backup import, Apple Health Shortcut & `export.xml` imports, barcode check digits, two-frame scan confirmation, USDA GTIN matching, AI label checks, Gemini model fallback, batch scanning, Light/Dark/System themes, and Insights/Progress SVG charts. To exercise different time zones on macOS/Linux, prefix the command with `TZ=America/Toronto`, `TZ=Asia/Kolkata`, or `TZ=Pacific/Kiritimati`.
