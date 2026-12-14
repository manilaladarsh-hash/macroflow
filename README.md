# MacroFlow

A personal nutrition tracker for logging meals, scanning packaged foods, and tracking calories, macronutrients, weight, and strength progress. Designed for phones first, and works in desktop browsers too.

**[Open MacroFlow](https://manilaladarsh-hash.github.io/macroflow/)**

On a phone, use your browser's **Add to Home Screen** option to open MacroFlow like an app.

## How to use

0. **Light or dark, and silent:** MacroFlow makes no sounds, and looks and feels like an iPhone app: system font, large bold titles, grey grouped lists, one green accent and colourful activity rings. It follows your phone's appearance setting (light or dark). Search, scan and the + button sit within thumb reach. Charts, rings and icons switch with it, even while the app is open.
1. **Set your targets immediately on first launch:** opening MacroFlow for the first time launches a quick 20-second setup sheet for your units (`kg·cm` or `lb·ft`), sex, age, height, weight, optional goal weight, activity level, goal, and diet preference — previewing your daily calories, protein, carbs, and fat live and matching your age/sex vitamin & mineral RDAs automatically before you tap **Save & start** (or **Skip for now**). Returning users go straight to Today, and you can edit any profile detail anytime in **Profile & Settings**.
2. **Read your rings:** Today opens with four activity-style rings — calories (green, outside), protein (pink), carbs (blue) and fat (yellow, inside). A full ring means you hit that target; going past it draws a second lap. Beside the rings are the numbers, and underneath is the day's equation: goal − food (+ exercise, if you turned that on) = calories left. Tap **Eaten** to switch the big number to calories remaining.
3. **Log fast:**
   - The colourful **Search**, **Scan**, **Photo AI** and **Quick add** buttons sit right under the rings, and the green **+** in the bottom bar opens the same options (plus describe-a-meal, exercise, water and weight) from any tab, with a meal picker and your last few foods.
   - **Quick log** shows your saved meals and recent foods; its **+** logs the same portion again in one tap (with **Undo**). Tap **to Lunch** to change which meal it adds to.
   - **Eating the same thing most days:** an empty meal offers **Same as yesterday** (or **Same as Saturday**, whichever is the last day you had that meal, up to 30 days back) with every food and its calories, and one tap adds it all. The **+** sheet also shows **Repeat lunch from yesterday** for whichever meal you pick, even when that meal already has food. Both have **Undo**, and once a meal has two or more foods the bookmark on its card saves it as a named meal for Quick log.
   - If an empty meal has no history yet, it offers your usual food for it instead.
4. **Add food (63,000+ worldwide foods offline — zero API key needed):** from the Add food screen you can search or browse **30,083 official public-domain & open-government laboratory foods** built directly into the app with up to 26 micronutrients (including **6,928 foods with real Iodine** and **3,875 with real Biotin**):
   - **`12,299` US USDA FoodData Central** (`356` Dec 2025 Foundation Foods + `7,259` SR Legacy + `4,684` FNDDS 2021–2023 Survey Foods & major US chains),
   - **`5,127` Health Canada CNF 2026** (Canadian Nutrient File),
   - **`4,086` Australia FSANZ** (`3,700` AUSNUT 2023 + `386` AFCD Release 3),
   - **`2,774` UK McCance & Widdowson CoFID 2021**,
   - **`2,687` EU ANSES-CIQUAL 2020**,
   - **`1,508` India ICMR-NIN IFCT 2017 & INDB**,
   - **`1,021` FAO West African Food Composition Table 2019**,
   - **`581` Brazil UNICAMP TACO 4**,
   plus **`1,729` curated global & regional core staples** across all `10` world regions (including `866` Indian & Kerala dishes, `283` European/UK, `90` North American & Oceanian, `76` East Asian, `59` Latin American & Caribbean, `50` Southeast Asian, `48` Middle Eastern, `46` African, `28` South Asian, and `183` basics), PLUS **`32,987` GTIN-validated offline retail barcodes across 55 countries** (`31,815` worldwide retail SKUs + `1,172` curated US, Canadian, UK, Indian, Kerala & global brands). Use scrollable cuisine chips (`All cuisines`, `Indian`, `East Asian`, `Southeast Asian`, `South Asian`, `Middle Eastern`, `European`, `African`, `Latin & Caribbean`, `N. America & Oceania`, `Basics`), **Packaged** & macro-density chips (`Usuals`, `Packaged`, `High protein / kcal`, `High fiber`, `Low carb`, `My foods`), 1-tap **Browse all 1,729 offline foods**, offline meal NLP, direct 8–14 digit barcode search, and free zero-key Open Food Facts search when online. Choosing a food opens a review sheet with US, Canadian, British, European, Indian, Kerala & global household portions (`cup`, `oz`, `slice`, `crumpet`, `scone`, `bap`, `pie`, `rasher`, `katori`, `bowl`, `glass`, `tbsp`, `tsp`, `kutty`, `porotta`) and `0.5×–4×` countable scale pills. The **+** on a search result adds one default serving straight away.
5. **Scan barcodes, international nutrition labels & meal plates:** point the camera at any retail barcode worldwide (or use the 2×2 scanner actions: **From photo**, **Type number**, **Nutrition label**, **Meal plate**). MacroFlow's built-in zero-CDN 1D barcode decoder natively reads **EAN-13, UPC-A, EAN-8, and UPC-E (NS 0 & 1) — upright, 180° upside-down, and 90° vertical on cans & pouches** completely offline, cycles a live contrast-enhanced frame mode to cut glare on glossy foil pouches, resolves **`32,987` verified worldwide retail barcodes across 55 countries in < 1 ms completely offline** (`31,815` global archive SKUs + `1,172` curated US/Canada, UK, European, Indian, Kerala, East/SE/South Asian, Middle Eastern, African & Latin American brands), classifies GS1 country prefixes across all 10 world regions, routes unknown Indian `890…` codes to `in.openfoodfacts.org` and unknown UK `50…` codes to `uk.openfoodfacts.org` first with free zero-key global Open Food Facts fallback, flags both India's 14-digit **FSSAI Lic. No.** and supermarket **variable-weight deli / meat / bakery stickers (`20–29`, UPC-A `2…`, GTIN-14 `02…`)** with clear guidance, and parses multilingual Open Food Facts records (`fr`, `de`, `es`, `pt`, `it`, `nl`, `pl`, `hi`, `ja`, `ko`, `zh`, `th`, `ar`) including European decimal commas (`37,5 g`) and `cl`/`l`/`oz`/`fl oz` servings. If a product isn't found or lacks nutrition, MacroFlow suggests the closest verified regional staples and official NDB matches in 1 tap, offers a region-aware **Browse … foods** shortcut (e.g. `Browse 283 European foods`, `Browse 866 Indian foods`, `Browse 1729 verified global foods`), or lets **Snap nutrition label (AI)** read international back-of-pack tables (US FDA, Canada CFIA, EU Reg 1169/2011 & UK available carbs + fiber sum, ANZ FSANZ, China GB 28050 kJ-only + NRV%, Japan `食塩相当量` salt-to-sodium, Mexico NOM-051, Brazil ANVISA, and India FSSAI) into a saved custom food with automatic region tagging. **Meal plate** photo AI splits multi-dish global plates (Full English, Sunday Roast, Kerala Sadya, Indian thalis, Japanese bento, Korean banchan, mezze, taco plates) into individual reviewable items. Tick **Scan several products in a row** to batch-log multiple items without closing the camera.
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

- Live scanning uses the browser's built-in barcode detector where available (for example Chrome on Android), ZXing-C++ compiled to WebAssembly when online/cached, and a **built-in zero-dependency 1D retail barcode decoder (EAN-13, UPC-A, EAN-8, and UPC-E NS 0 & 1 — upright, 180° upside-down, and 90° vertical)** compiled right into the app so both live camera and photo scanning work **100% offline with zero CDN downloads**. Each live scan alternates between the on-screen frame, a wide band, and the whole picture, while photo decoding also applies grayscale contrast stretching and 90°/270° rotation passes for glossy/foil pouches.
- A code is accepted only when its check digit is valid and it has been read in two frames, which filters out blurry misreads. Retail EAN-13, EAN-8, UPC-A, UPC-E, JAN, and GTIN-14 barcodes are supported worldwide; India's 14-digit FSSAI Lic. No. format and supermarket variable-weight deli/meat/bakery stickers (`20–29`, UPC-A `2…`, GTIN-14 `02…`) are automatically detected and explained.
- Lookups are exact and offline-first: My foods → Curated offline packaged catalogs (`1,172` GTIN-validated barcodes across US, Canada, UK, Europe, India, Kerala & global brands, 0 ms) → **Worldwide offline barcode archive (`data/global-barcodes.json` — `31,815` GTIN-validated retail SKUs across 55 countries & all 9 regions, O(1) instant lookup — `32,987` offline retail barcodes total, also directly searchable by brand/product name!)** → local barcode cache (instant 0 ms when offline) → Open Food Facts India (`in.openfoodfacts.org`, first for `890` codes) / UK (`uk.openfoodfacts.org`, first for `50` codes) → Open Food Facts Global (`world.openfoodfacts.org`, zero API key) → optional USDA FoodData Central branded API. Real-world international Open Food Facts quirks (missing `energy` via Atwater derivation, `kJ`-only labels, `_serving`-only scaling, European decimal commas `"37,5"`, `cl`/`l`/`oz`/`fl oz` servings, multilingual & non-Latin names, and automatic GS1/country region tagging) are normalized identically in both Rust WASM and Strict-CSP fallback.
- **Smart global miss recovery & AI help (optional Gemini key):** when a barcode is unlisted or lacks nutrition on Open Food Facts, MacroFlow strips brand/supermarket packaging noise to suggest the closest verified regional staples, official NDB foods, and similar packaged products in 1 tap (with portion-scaled protein & calories), provides a region-aware **Browse … foods** shortcut (matching the product's GS1 region or all 1,729 core global staples), and offers **Snap nutrition label (AI)** right from the scanner sheet. The AI reads international back-of-pack standards (US FDA, Canada CFIA, EU/UK available carbs + fiber sum, ANZ FSANZ, China kJ-only + NRV%, Japan `食塩相当量`, Mexico NOM-051, Brazil ANVISA, India FSSAI) into **Create a food** (with `katori`, `bowl`, `cup`, `packet`, `can`, and `bottle` units and automatic global region tagging), converts `kJ → kcal` and `saltG → sodiumMg`, flags readings that don't add up (including EU/UK/ANZ available-carb fiber traps and `% RDA` mixups), and saves nothing until you confirm. When bars are damaged, **Read the numbers with AI** reads the printed digits while ignoring 14-digit FSSAI license numbers.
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
- **Food databases (no API key required):** Over **63,000** foods are built directly into MacroFlow and work **100% offline with zero API key**: **30,083** official government & FAO lab foods (`12,299` US USDA + `5,127` Health Canada CNF 2026 + `4,086` Australia FSANZ + `2,774` UK CoFID 2021 + `2,687` EU CIQUAL 2020 + `1,508` India IFCT/INDB + `1,021` FAO West Africa + `581` Brazil TACO 4), **`1,729`** curated global & regional staples, and **`32,987`** retail barcodes across 55 countries. Online barcode & packaged product search uses **Open Food Facts** for free with no account or key needed. Power users who also want live queries against USDA's US Branded REST API can optionally save a free personal key from [api.data.gov](https://fdc.nal.usda.gov/api-key-signup) inside the collapsed advanced section of **Settings → Food databases**.
- **Privacy:** AI requests send the relevant meal description or image to Google; online searches and barcode lookups contact the selected food services. A `config.js` served by a website is readable by visitors, so never put a personal key in it on a hosted copy.

## Built with

- **Rust (`crates/macroflow-core` → `pkg/macroflow_core.wasm`):** Zero-dependency core domain engine compiled to `wasm32-unknown-unknown` WebAssembly — offline natural-language meal parser (`parser.rs`) supporting US, Canadian, British, Indian, Kerala and global household units & countable dishes (`katori`, `bowl`, `plate`, `thali`, `glass`, `mug`, `ladle`, `roti`, `idli`, `dosa`, `porotta`, `pathiri`, `orotti`, `kutty`, `pappadam`, `crumpet`, `scone`, `bap`, `pie`, `rasher`, `samosa`, `momo`, `taco`, `empanada`, etc.), rolling Adaptive Expenditure (TDEE) & weekly target coaching (`coaching.rs`), "What Fits My Macros?" gap solver, 7-day calorie-neutral Training/Rest macro cycling, 7-day micronutrient completeness & deficiency food advisor, U.S. Navy Body-Fat % / WHtR / FFMI calculator, 5 diet style presets with safe macro clamping, GTIN/UPC-E barcode validation and candidate expansion, Open Food Facts & USDA nutrient normalization (Fiber, Net Carbs, Sugar, Added Sugar, Saturated Fat, 26 micronutrients), lossless portion scaling, AI nutrition-label verification, multi-script diacritic-folding & regional-alias indexed staple search across **`1,729` verified core foods and supplements across all `10` world regions** paired with **`30,083` official lab foods** (`data/usda-fdc.json` + `data/world-nutrients.json`) and **`32,987` offline retail barcodes across 55 countries** (`data/global-barcodes.json` + curated catalogs), Hacker's-Diet exponential weight trend smoothing, SVG bar/donut/line chart builders, and CSV/JSON/Apple Health `export.xml` & Shortcut parsers.
- **TypeScript (`src/**/*.ts` → `dist/app.js`, `src/sw.ts` → `sw.js`):** Modular `strict: true` browser UI across `src/state/`, `src/ui/`, and `src/features/` (`diary.ts`, `usda-offline.ts`, `world-offline.ts`, `search-ai.ts`, `coaching-insights.ts`, `progress-health.ts`, `scanner.ts`, `power-tools.ts`, `routines.ts`, `settings-app.ts`), inline SVG vector icon dictionary (`src/ui/icons.ts`), accessible focus-trapped responsive mobile + desktop shell with dynamic overlay z-index stacking (`src/ui/shell.ts`), **zero-API-key offline archive search & O(1) barcode engine (`usda-offline.ts` + `world-offline.ts`)** with inverted token indexing (< 5 ms offline search across 63,000+ foods), **Recipes & Meal-Prep Studio** (saved recipes library with 1-tap serving logs and kitchen-scale cooked-gram logger), **offline-first Describe Meal** (instant Rust NLP parsing + optional Gemini AI), **in-app Fasting Start-Time Editor, Confirmation Sheet, and Copy Fallback Sheet** (zero native `prompt`/`confirm` blockers), **Daily Routine auto-logger** (scheduled recurring vitamins/staples with instant Pause/Resume, Skip-today + Undo, and 1-tap presets), **Pinned Usuals & frequency-ranked quick-add strip** (`B · L · D · S` direct meal pills, `Manage` drawer, `★` star pinning, `Usuals` search filter, and inline empty-meal chips), global `⌘K` Omnibox, Weekly Calorie Bank rollover, **cuisine discovery chips composable with macro-density search filters, 30-item paginated browse, subtle cuisine badges, clean brand subtitles (suppressing raw NDB source labels), global Smart Grocery categorization**, IndexedDB backup mirror alongside `localStorage`, zero-CDN 1D barcode scanner orchestration (EAN-13, UPC-A, EAN-8, UPC-E, 180° & 90° vertical), and `macroflow-v3.6` offline Service Worker (precaching `data/usda-fdc.json`, `data/world-nutrients.json`, and `data/global-barcodes.json`) calling into the synchronous Rust WebAssembly bridge (`src/wasm.ts`).
- **Web platform & libraries:** Self-contained Editorial Precision Vanilla CSS design system (`styles/app.css` with archival paper Light / matte carbon Dark / System themes and zero runtime CDN dependencies), pre-rendered static HTML shell (`index.html`), precached public-domain & open-government offline archives (`data/usda-fdc.json`, `data/world-nutrients.json`, `data/global-barcodes.json`), on-demand ZXing-C++ (`barcode-detector` Wasm ponyfill), ZXing, and `fflate`, plus optional free zero-key Open Food Facts and Gemini integrations. Prebuilt artifacts (`pkg/macroflow_core.wasm`, `dist/app.js`, `data/*.json`, `sw.js`, `index.html`) are committed so GitHub Pages and static servers run with zero runtime build step.

### Rebuilding from source

With Rust (`wasm32-unknown-unknown` target) and Node.js 18+:

```sh
npm install
npm run build        # Compiles Rust -> pkg/macroflow_core.wasm, TypeScript -> dist/app.js + sw.js, and pre-renders index.html
npm run android:web  # Stages the 12 Capacitor Android runtime web assets (including data/*.json) into www/
npm run typecheck    # Strictly type-checks src/**/*.ts and src/sw.ts
npm run test:rust    # Runs native Rust unit & nutritional data-quality tests in crates/macroflow-core
```

## Regression checks

With Node.js 18 or later, run `npm test` (or `node --test tests/*.test.cjs`), `npm run test:rust`, and `node tests/e2e/run-e2e.cjs --tier=all`. These suites run **74 native Rust unit tests**, **214 Node VM harness tests**, and **283 4-tier opaque-box E2E acceptance tests** (`tests/e2e/`, Tiers 1–4) covering Rust Wasm self-tests, UTF-8 safety, the **1,574-food global core staple catalog (`DQ-1`–`DQ-11`)**, **12,299-food zero-API-key offline USDA FoodData Central archive (`usda-no-key.test.cjs`)**, **1,172 offline retail barcodes**, multi-script diacritic & alias search precision, **mobile-first cuisine discovery chips, composable cuisine + density filtering, 30-item pagination, cuisine badges, clean brand subtitles, global Smart Grocery categorization**, strict-CSP JavaScript fallback parity, offline natural-language meal parsing & offline-first Describe Meal, **Recipes & Meal-Prep Studio**, **dynamic overlay z-index stacking**, **in-app Confirmation, Fasting Editor, and Copy Fallback modals**, **Recurring Daily Routine auto-logging**, **Pinned Usuals & frequency-weighted quick-add**, Weekly Calorie Bank rollover, per-meal copy-to-today, macro-density search filters, Adaptive TDEE expenditure convergence & coaching check-ins, Training/Rest macro cycling, Macro Gap Solver, Multi-Day Micronutrient Completeness Advisor, U.S. Navy Body-Fat % & WHtR, diet style presets, Fiber / Net Carbs / Sugar / Saturated Fat scaling, Tolerable Upper Limit (UL) warnings, custom food & weigh-in CRUD, `kg`/`lbs` unit conversions, safe Settings backup import, Apple Health Shortcut & `export.xml` imports, barcode check digits, two-frame scan confirmation, USDA GTIN matching, AI label checks, Gemini model fallback, batch scanning, Light/Dark/System themes, and Insights/Progress SVG charts. To exercise different time zones on macOS/Linux, prefix the command with `TZ=America/Toronto`, `TZ=Asia/Kolkata`, or `TZ=Pacific/Kiritimati`.
