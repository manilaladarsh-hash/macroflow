// MacroFlow v3.0 — TypeScript Domain Layer & Cross-Feature Utilities
// Backed by the Rust WebAssembly core (`rustWasm`) with pure-TS hot-path HTML escaping,
// zero-CDN inline SVG food badges, unified offline/local search, and shared UI helpers.
// Compiled via `tsconfig.json` (`"outFile": "dist/app.js"`, shared global scope — no ES module syntax).

const HTML_ESCAPE_MAP: Readonly<Record<string, string>> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
};

const HTML_ESCAPE_RE: RegExp = /[&<>"']/g;

function escapeHTML(value: unknown): string {
    if (value === null || value === undefined) return '';
    const str: string = String(value);
    if (!str || !/[&<>"']/.test(str)) return str;
    return str.replace(HTML_ESCAPE_RE, (ch: string): string => HTML_ESCAPE_MAP[ch] || ch);
}

function formatAmount(value: number): string {
    return rustWasm.formatAmount(value);
}

// ============================================================================
// Cross-Feature Network, Overlay & UI Helpers
// ============================================================================

async function fetchWithTimeout(
    url: string,
    options: RequestInit = {},
    timeoutMs: number = 12000
): Promise<Response> {
    const controller: AbortController | null =
        typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer: ReturnType<typeof setTimeout> | null = controller
        ? setTimeout((): void => controller.abort(), timeoutMs)
        : null;
    try {
        return await fetch(url, { ...options, signal: controller?.signal });
    } finally {
        if (timer) clearTimeout(timer);
    }
}

function isOverlayOpen(id: string): boolean {
    return overlayStack.includes(id);
}

function setSegActive(segId: string, value: string): void {
    const seg: HTMLElement | null = byId(segId);
    if (!seg || typeof seg.querySelectorAll !== 'function') return;
    const buttons: NodeListOf<HTMLButtonElement> = seg.querySelectorAll('button');
    buttons.forEach((btn: HTMLButtonElement): void => {
        const btnVal: string | undefined =
            btn.dataset?.meal ?? btn.getAttribute?.('data-value') ?? undefined;
        const active: boolean = btnVal === value;
        if (btn.classList) btn.classList.toggle('is-active', active);
        if (typeof btn.setAttribute === 'function') {
            btn.setAttribute('aria-pressed', String(active));
        }
    });
}

function prefersPointer(): boolean {
    return (
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        Boolean(window.matchMedia('(pointer: fine)')?.matches)
    );
}

function triggerConfetti(): void {
    if (typeof document === 'undefined' || !document.body) return;
    const confettiContainer: HTMLDivElement = document.createElement('div');
    confettiContainer.className = 'fixed inset-0 pointer-events-none overflow-hidden';
    confettiContainer.style.zIndex = '95';
    document.body.appendChild(confettiContainer);

    const colors: readonly string[] = ['#34d399', '#60a5fa', '#fbbf24', '#fb7185', '#a78bfa'];
    for (let i = 0; i < 60; i++) {
        const particle: HTMLDivElement = document.createElement('div');
        particle.className = 'confetti-particle';
        particle.style.left = `${Math.random() * 100}vw`;
        particle.style.top = '-5vh';
        const size: number = Math.random() * 8 + 5;
        particle.style.width = `${size}px`;
        particle.style.height = `${size}px`;
        particle.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
        particle.style.borderRadius = Math.random() > 0.5 ? '50%' : '20%';
        particle.style.animation = `confetti-fall ${Math.random() * 1.5 + 1.5}s ease-out ${Math.random() * 1.2}s forwards`;
        confettiContainer.appendChild(particle);
    }

    setTimeout((): void => {
        if (typeof confettiContainer.remove === 'function') confettiContainer.remove();
    }, 4500);
    showToast('🎯 You hit your calorie target for the day!');
}

// ============================================================================
// Smart Search, Indexed Staples & Unified Offline/Local Search
// ============================================================================

let builtinStapleNamesCache: Set<string> | null = null;

function getExtraMutatedStapleEntries(): FoodItem[] {
    if (!Array.isArray(localFoodDatabase) || localFoodDatabase.length === 0) {
        return [];
    }
    let unrecognized: FoodItem[] | null = null;
    for (let i = 0; i < localFoodDatabase.length; i++) {
        const f: FoodItem | undefined = localFoodDatabase[i];
        if (!f || typeof f !== 'object') continue;
        if (BUILTIN_STAPLE_REF_NAMES.get(f) !== f.name) {
            if (!unrecognized) unrecognized = [];
            unrecognized.push(f);
        }
    }
    // Untouched built-in staple snapshot: ~3 µs scan, zero allocations, zero fullStapleFoods() FFI calls
    if (!unrecognized) {
        return [];
    }
    if (!builtinStapleNamesCache) {
        builtinStapleNamesCache = new Set<string>(
            rustWasm.fullStapleFoods().map((f: FoodItem): string => f.name)
        );
    }
    return unrecognized.filter(
        (f: FoodItem): boolean => Boolean(f && f.name && !builtinStapleNamesCache!.has(f.name))
    );
}

function normalizeSmartSearchQuery(rawQuery: string): SmartSearchQuery {
    return rustWasm.normalizeSmartSearchQuery(rawQuery);
}

function listCuisines(): CuisineSummary[] {
    return rustWasm.listCuisines();
}

function searchStaplesByCuisine(
    query: string,
    cuisineOrRegion: string,
    limit: number = 60
): FoodItem[] {
    return rustWasm.searchStaplesByCuisine(query, cuisineOrRegion, limit);
}

function matchesFoodCuisineFilter(food: FoodItem | null | undefined, filterLower: string): boolean {
    if (!food) return false;
    const r: string = String(food.region || '').trim().toLowerCase();
    const c: string = String(food.cuisine || '').trim().toLowerCase();
    return r === filterLower || c === filterLower;
}

function localFuzzyMatches(query: string, limit: number = 25): FoodItem[] {
    const cap: number = Math.max(1, Math.min(2000, Math.floor(Number(limit) || 25)));
    if (Array.isArray(localFoodDatabase) && localFoodDatabase.length >= 44) {
        const indexedHits: FoodItem[] =
            cap > 100
                ? rustWasm.searchStaplesByCuisine(query, 'all', cap)
                : rustWasm.searchStaples(query, cap);
        const extras: FoodItem[] = getExtraMutatedStapleEntries();
        if (extras.length > 0) {
            const extraHits: FoodItem[] = rustWasm.localFuzzyMatches(query, extras);
            return extraHits.length > 0 ? dedupeFoods([...extraHits, ...indexedHits]).slice(0, cap) : indexedHits;
        }
        return indexedHits;
    }
    return rustWasm.localFuzzyMatches(query, localFoodDatabase || []).slice(0, cap);
}

function dedupeFoods(list: FoodItem[]): FoodItem[] {
    return rustWasm.dedupeFoods(list || []);
}

function searchLocalUnified(
    query: string,
    opts?: LocalSearchOptions
): { meals: SavedMeal[]; foods: FoodItem[] } {
    const rawTrimmed: string = String(query || '').trim();
    const rawCuisine: string = String(opts?.cuisine || '').trim();
    const cuisineLower: string = rawCuisine.toLowerCase();
    const hasCuisineFilter: boolean = Boolean(cuisineLower && cuisineLower !== 'all');
    const includeStaples: boolean = opts?.includeStaples !== false;
    const includeCustom: boolean = opts?.includeCustom !== false;
    const explicitLimit: number | undefined =
        typeof opts?.limit === 'number' && Number.isFinite(opts.limit) && opts.limit > 0
            ? Math.max(1, Math.min(2000, Math.floor(opts.limit)))
            : undefined;

    // Empty query: preserve exact [] behavior when no cuisine filter; browse cuisine staples when cuisine is set
    if (!rawTrimmed) {
        if (!hasCuisineFilter) {
            return { meals: [], foods: [] };
        }
        const browseFoods: FoodItem[] = [];
        if (includeCustom && Array.isArray(appState?.customPacks)) {
            appState.customPacks.forEach((f: FoodItem): void => {
                if (matchesFoodCuisineFilter(f, cuisineLower)) {
                    browseFoods.push({ ...f, type: f.type || 'Custom Import' });
                }
            });
        }
        let indexed: FoodItem[] = [];
        if (includeStaples) {
            const extras: FoodItem[] = getExtraMutatedStapleEntries().filter((f: FoodItem): boolean =>
                matchesFoodCuisineFilter(f, cuisineLower)
            );
            browseFoods.push(...extras);
            indexed = rustWasm.searchStaplesByCuisine('', rawCuisine, explicitLimit ?? 60);
        }
        if (browseFoods.length === 0) {
            return {
                meals: [],
                foods: explicitLimit ? indexed.slice(0, explicitLimit) : indexed
            };
        }
        browseFoods.push(...indexed);
        const dedupedBrowse: FoodItem[] = dedupeFoods(browseFoods);
        return {
            meals: [],
            foods: explicitLimit ? dedupedBrowse.slice(0, explicitLimit) : dedupedBrowse
        };
    }

    const smart: SmartSearchQuery = normalizeSmartSearchQuery(rawTrimmed);
    const normQuery: string = smart.normalized || rawTrimmed;
    const rawLower: string = rawTrimmed.toLowerCase();
    const normLower: string = normQuery.toLowerCase();
    const rawWords: string[] = rawLower.split(/\s+/).filter(Boolean);
    const normWords: string[] = normLower.split(/\s+/).filter(Boolean);
    const digitsOnly: string = rawTrimmed.replace(/\D/g, '');

    // 1. Saved Meals / Recipes (skipped when narrowing to a specific cuisine)
    const savedMeals: SavedMeal[] =
        !hasCuisineFilter && Array.isArray(appState?.savedMeals) ? appState.savedMeals : [];
    const matchedMeals: SavedMeal[] = savedMeals
        .filter((meal: SavedMeal): boolean => {
            if (!meal || !meal.name) return false;
            const ingText: string = Array.isArray(meal.items)
                ? meal.items.map((item: FoodItem): string => item?.name || '').join(' ')
                : '';
            const haystack: string = `${meal.name} ${ingText}`.toLowerCase();
            const matchesRaw: boolean =
                rawWords.length > 0 && rawWords.every((w: string): boolean => haystack.includes(w));
            const matchesNorm: boolean =
                normWords.length > 0 && normWords.every((w: string): boolean => haystack.includes(w));
            return matchesRaw || matchesNorm;
        })
        .slice()
        .sort((a: SavedMeal, b: SavedMeal): number => {
            const aStarts: number = a.name.toLowerCase().startsWith(rawLower) ? 1 : 0;
            const bStarts: number = b.name.toLowerCase().startsWith(rawLower) ? 1 : 0;
            if (bStarts !== aStarts) return bStarts - aStarts;
            return (b.lastUsedAt || b.createdAt || 0) - (a.lastUsedAt || a.createdAt || 0);
        });

    const prioritizedFoods: FoodItem[] = [];
    const acceptCuisine = (f: FoodItem): boolean =>
        !hasCuisineFilter || matchesFoodCuisineFilter(f, cuisineLower);

    // 2. Custom Foods (`appState.customPacks`)
    if (includeCustom && Array.isArray(appState?.customPacks) && appState.customPacks.length > 0) {
        const taggedCustoms: FoodItem[] = appState.customPacks
            .map((f: FoodItem): FoodItem => ({ ...f, type: f.type || 'Custom Import' }))
            .filter(acceptCuisine);
        if (taggedCustoms.length > 0) {
            const fuzzyCustoms: FoodItem[] = rustWasm.localFuzzyMatches(normQuery, taggedCustoms);
            const wordOrBarcodeCustoms: FoodItem[] = taggedCustoms.filter((f: FoodItem): boolean => {
                if (digitsOnly.length >= 6 && f.barcode && String(f.barcode).includes(digitsOnly)) return true;
                const hay: string = `${f.name || ''} ${f.brand || ''} ${f.store || ''} ${f.barcode || ''}`.toLowerCase();
                return (
                    (normWords.length > 0 && normWords.every((w: string): boolean => hay.includes(w))) ||
                    (rawWords.length > 0 && rawWords.every((w: string): boolean => hay.includes(w)))
                );
            });
            prioritizedFoods.push(...fuzzyCustoms, ...wordOrBarcodeCustoms);
        }
    }

    // 3. Previously Logged / Frequent Foods (`appState.foodFrequency`, including online & AI foods)
    const freqEntries: FoodFrequencyEntry[] = Object.values(appState?.foodFrequency || {})
        .filter((entry: FoodFrequencyEntry): boolean =>
            Boolean(entry && entry.food && entry.food.name && acceptCuisine(entry.food))
        )
        .sort((a: FoodFrequencyEntry, b: FoodFrequencyEntry): number => {
            if ((b.count || 0) !== (a.count || 0)) return (b.count || 0) - (a.count || 0);
            return (b.lastUsedAt || 0) - (a.lastUsedAt || 0);
        });
    if (freqEntries.length > 0) {
        const freqFoods: FoodItem[] = freqEntries.map((entry: FoodFrequencyEntry): FoodItem => entry.food);
        const rawFreqMatches: FoodItem[] = rustWasm.localFuzzyMatches(normQuery, freqFoods);
        const primaryFreqMatches: FoodItem[] = rawFreqMatches.filter((f: FoodItem): boolean => {
            const baseRaw: string = String(f.name || '').split('(')[0].toLowerCase();
            const brandRaw: string = String(f.brand || '').toLowerCase();
            const primaryHay: string = `${baseRaw} ${brandRaw}`;
            if (normWords.length > 0 && normWords.every((w: string): boolean => primaryHay.includes(w))) {
                return true;
            }
            if (Array.isArray(f.aliases)) {
                return f.aliases.some((a: string): boolean => String(a || '').toLowerCase().trim() === normLower);
            }
            return false;
        });
        prioritizedFoods.push(...primaryFreqMatches);
    }

    // 4. Barcode Cache (`appState.barcodeCache`)
    const cachedFoods: FoodItem[] = Object.values(appState?.barcodeCache || {}).filter(
        (f: FoodItem): boolean => Boolean(f && f.name && acceptCuisine(f))
    );
    if (cachedFoods.length > 0) {
        if (digitsOnly.length >= 6) {
            cachedFoods.forEach((f: FoodItem): void => {
                if (f.barcode && String(f.barcode).includes(digitsOnly)) {
                    prioritizedFoods.push(f);
                }
            });
        }
        prioritizedFoods.push(...rustWasm.localFuzzyMatches(normQuery, cachedFoods));
    }

    // 4b. Verified Offline Indian & Global Packaged Barcodes (triggered ONLY by barcode digits or brand names)
    if (
        includeStaples &&
        (!hasCuisineFilter || cuisineLower === 'indian') &&
        typeof searchBuiltinIndianPackaged === 'function'
    ) {
        const packagedHits: FoodItem[] = searchBuiltinIndianPackaged(rawTrimmed, 12);
        if (packagedHits.length > 0) {
            prioritizedFoods.push(...packagedHits);
        }
    }
    if (includeStaples && typeof searchBuiltinGlobalPackaged === 'function') {
        const globalPackagedHits: FoodItem[] = searchBuiltinGlobalPackaged(
            rawTrimmed,
            12,
            hasCuisineFilter ? rawCuisine : undefined
        );
        if (globalPackagedHits.length > 0) {
            prioritizedFoods.push(...globalPackagedHits);
        }
    }

    // 5. Built-in Staples
    let stapleHitsCount: number = 0;
    if (includeStaples) {
        if (hasCuisineFilter) {
            const indexed: FoodItem[] = rustWasm.searchStaplesByCuisine(
                normQuery,
                rawCuisine,
                explicitLimit ?? 60
            );
            const extras: FoodItem[] = getExtraMutatedStapleEntries().filter(acceptCuisine);
            if (extras.length > 0) {
                const extraHits: FoodItem[] =
                    normQuery.length >= 2 ? rustWasm.localFuzzyMatches(normQuery, extras) : extras;
                stapleHitsCount = extraHits.length + indexed.length;
                prioritizedFoods.push(...extraHits, ...indexed);
            } else {
                stapleHitsCount = indexed.length;
                prioritizedFoods.push(...indexed);
            }
        } else {
            const stapleHits: FoodItem[] = localFuzzyMatches(normQuery, explicitLimit ?? 25);
            stapleHitsCount = stapleHits.length;
            prioritizedFoods.push(...stapleHits);
        }

        // 5b. Generic offline packaged product matches (all 508 distinct verified SKUs / 1,005 barcodes)
        // Placed cleanly after the top 8 staples when searching across all cuisines so staples keep #1-#8
        // while packaged matches always surface on Page 1 (never truncated by explicitLimit), or when
        // cuisine staple matches are sparse (< 3).
        if (
            typeof searchAllBuiltinPackagedOffline === 'function' &&
            (!hasCuisineFilter || stapleHitsCount < 3)
        ) {
            const offlinePackagedHits: FoodItem[] = searchAllBuiltinPackagedOffline(
                normQuery,
                12,
                hasCuisineFilter ? rawCuisine : undefined
            );
            if (offlinePackagedHits.length > 0) {
                if (!hasCuisineFilter && stapleHitsCount > 8) {
                    const insertAt: number = prioritizedFoods.length - (stapleHitsCount - 8);
                    prioritizedFoods.splice(insertAt, 0, ...offlinePackagedHits);
                } else {
                    prioritizedFoods.push(...offlinePackagedHits);
                }
            }
        }
    }

    const deduped: FoodItem[] = dedupeFoods(prioritizedFoods);
    return {
        meals: matchedMeals,
        foods: explicitLimit ? deduped.slice(0, explicitLimit) : deduped
    };
}

// ============================================================================
// Nutrition, Portions, USDA/OFF Normalization & Label Verification (Rust Wasm)
// ============================================================================

function generateFallbackFoodId(): string {
    return Date.now().toString() + '_' + Math.random().toString(36).slice(2, 7);
}

function normalizeNutritionObject(sourceObj: Record<string, any>): FoodItem {
    return rustWasm.normalizeNutritionObject(sourceObj, generateFallbackFoodId());
}

function normalizeUSDANutrients(fdcFood: Record<string, any>): FoodItem {
    return rustWasm.normalizeUsdaNutrients(fdcFood, generateFallbackFoodId());
}

function offNumber(nutriments: Record<string, any> | null | undefined, key: string): number | null {
    return rustWasm.offNumber(nutriments, key);
}

function offMicrosPer100(nutriments: Record<string, any> | null | undefined): MicronutrientMap {
    return rustWasm.offMicrosPer100(nutriments);
}

function foodFromOpenFoodFactsProduct(
    product: Record<string, any> | null | undefined,
    scannedCode: string = ''
): FoodItem {
    return rustWasm.foodFromOpenFoodFactsProduct(product, scannedCode);
}

function checkLabelReading(r: LabelReadingInput | null | undefined): LabelReadingResult {
    return rustWasm.checkLabelReading(r);
}

function buildPortionOptions(food: FoodItem): PortionOption[] {
    return rustWasm.buildPortionOptions(food);
}

function defaultPortionFood(food: FoodItem): FoodItem {
    return rustWasm.defaultPortionFood(food);
}

function portionDescription(food: FoodItem): string {
    return rustWasm.portionDescription(food);
}

function scaleFoodPortion(food: FoodItem, amount: number): FoodItem {
    return rustWasm.scaleFoodPortion(food, amount);
}

function isAiFood(food: FoodItem | null | undefined): boolean {
    return rustWasm.isAiFood(food);
}

function sourceBadge(food: FoodItem | null | undefined): string {
    const raw: string = rustWasm.sourceBadge(food);
    if (!raw) {
        const src: string = String(food?.source || '');
        if (/^USDA\b/i.test(src)) return '<span class="badge">USDA</span>';
        if (/^CNF\b/i.test(src)) return '<span class="badge">CNF</span>';
        if (/^CoFID\b/i.test(src)) return '<span class="badge">CoFID</span>';
        if (/^CIQUAL\b/i.test(src)) return '<span class="badge">CIQUAL</span>';
        if (/^(?:AFCD|AUSNUT|FSANZ)\b/i.test(src)) return '<span class="badge">FSANZ</span>';
        if (/^(?:IFCT|INDB)\b/i.test(src)) return '<span class="badge">IFCT</span>';
        if (/^FAO\b/i.test(src)) return '<span class="badge">FAO</span>';
        if (/^TACO\b/i.test(src)) return '<span class="badge">TACO</span>';
        return '';
    }
    if (!raw.includes('<i ')) return raw;
    return raw.replace(/<i class="([^"]+)"><\/i>/g, (_m: string, cls: string): string => svgIcon(cls));
}

function foodIcon(food: FoodItem | null | undefined): [string, string] {
    return rustWasm.foodIcon(food);
}

function foodIconHtml(food: FoodItem | null | undefined, size: string = ''): string {
    return renderFoodIconBadge(foodIcon(food), size, food);
}

// ============================================================================
// Barcode & GTIN Engine (Rust Wasm)
// ============================================================================

function gtinCheckDigit(body: string): number {
    return rustWasm.gtinCheckDigit(body);
}

function isValidGtin(code: string): boolean {
    return rustWasm.isValidGtin(code);
}

function expandUpcE(code: string): string | null {
    return rustWasm.expandUpcE(code);
}

function cleanBarcode(raw: string): string {
    return rustWasm.cleanBarcode(raw);
}

function isAcceptableBarcode(raw: string, format: string = ''): boolean {
    return rustWasm.isAcceptableBarcode(raw, format);
}

function barcodeCandidates(raw: string): string[] {
    return rustWasm.barcodeCandidates(raw);
}

function formatBarcode(code: string): string {
    return rustWasm.formatBarcode(code);
}

function isIndianBarcode(raw: string): boolean {
    return rustWasm.isIndianBarcode(raw);
}

function isLikelyFssaiLicense(raw: string): boolean {
    return rustWasm.isLikelyFssaiLicense(raw);
}

function isInstoreVariableBarcode(raw: string): boolean {
    return rustWasm.isInstoreVariableBarcode(raw);
}

function classifyBarcodeRegion(raw: string): string {
    return rustWasm.classifyBarcodeRegion(raw);
}

function usdaGtinSpellings(rawCode: string): string[] {
    return rustWasm.usdaGtinSpellings(rawCode);
}

function titleCaseIfShouting(text: string): string {
    return rustWasm.titleCaseIfShouting(text);
}

function foodFromUsdaBranded(item: Record<string, any>, code: string): FoodItem {
    return rustWasm.foodFromUsdaBranded(item, code, generateFallbackFoodId());
}

function pickIosCloseUpCamera<T extends { label?: string }>(devices: T[]): T | null {
    if (!Array.isArray(devices) || !devices.length) return null;
    const idx: number = rustWasm.pickIosCloseUpCameraIndex(devices.map((d: T): string => d?.label || ''));
    return idx >= 0 && idx < devices.length ? devices[idx] : null;
}

// ============================================================================
// Analytics, Weight Trend EMA & SVG Chart Builders (Rust Wasm)
// ============================================================================

const svgNum = (n: number): number => rustWasm.svgNum(n);

function niceCeil(v: number): number {
    return rustWasm.niceCeil(v);
}

function goalLineSvg({
    width,
    padL,
    padR,
    y,
    label
}: {
    width: number;
    padL: number;
    padR: number;
    y: number;
    label: string;
}): string {
    return rustWasm.goalLineSvg({ width, padL, padR, y, label });
}

function shortNum(n: number): string {
    return rustWasm.shortNum(n);
}

function topRoundedBar(
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    fill: string
): string {
    return rustWasm.topRoundedBar(x, y, w, h, r, fill);
}

function barChartSvg({
    width,
    height = 176,
    bars,
    goal = null,
    goalLabel = 'Goal',
    lines = [],
    onTap = '',
    fmt = shortNum
}: BarChartOptions): string {
    return rustWasm.barChartSvg({
        width,
        height,
        bars,
        goal,
        goalLabel,
        lines,
        onTap,
        fmtKind: fmt !== shortNum ? 'round' : 'short'
    });
}

function pairBarChartSvg({
    width,
    height = 168,
    items,
    colors,
    onTap = '',
    fmt = shortNum
}: PairBarChartOptions): string {
    return rustWasm.pairBarChartSvg({
        width,
        height,
        items,
        colors,
        onTap,
        fmtKind: fmt !== shortNum ? 'round' : 'short'
    });
}

function lineChartSvg(opts: LineChartOptions): string {
    const extOpts = opts as LineChartOptions & {
        rawColor?: string;
        areaOpacity?: number;
        yMin?: number | null;
        yMax?: number | null;
    };
    const rawPoints: LineChartPoint[] = Array.isArray(opts.points) ? opts.points : [];
    const hasAnyTrend: boolean = rawPoints.some(
        (pt: LineChartPoint): boolean => pt.trend !== undefined && pt.trend !== null
    );
    const normalizedPoints = rawPoints.map((pt: LineChartPoint) => {
        const ptAny = pt as LineChartPoint & { raw?: number | null };
        const rawVal: number | null =
            ptAny.raw !== undefined
                ? ptAny.raw
                : Number.isFinite(Number(pt.value))
                  ? Number(pt.value)
                  : null;
        const trendVal: number | null =
            pt.trend !== undefined && pt.trend !== null
                ? Number(pt.trend)
                : !hasAnyTrend && rawVal !== null
                  ? rawVal
                  : null;
        return {
            ...pt,
            key: pt.key || pt.date || '',
            label: pt.label || (pt.date ? pt.date.slice(5) : ''),
            value: rawVal ?? 0,
            raw: rawVal,
            trend: trendVal
        };
    });

    const payload: LineChartOptions & Record<string, unknown> = {
        ...opts,
        width: opts.width,
        height: opts.height ?? 176,
        points: normalizedPoints,
        rawColor: extOpts.rawColor || opts.dotColor || opts.color || 'var(--carbs-2)',
        trendColor: opts.trendColor || opts.color || 'var(--kcal)',
        areaOpacity:
            extOpts.areaOpacity !== undefined ? extOpts.areaOpacity : opts.fill === false ? 0 : 0.14,
        goal: opts.goal ?? null,
        goalLabel: opts.goalLabel ?? 'Goal',
        yMin: extOpts.yMin !== undefined ? extOpts.yMin : (opts.minY ?? null),
        yMax: extOpts.yMax !== undefined ? extOpts.yMax : (opts.maxY ?? null),
        onTap: opts.onTap || '',
        fmtKind: opts.fmtKind || (opts.fmt && opts.fmt !== shortNum ? 'round' : 'short')
    };
    return rustWasm.lineChartSvg(payload);
}

function donutSvg(parts: DonutPart[], size: number = 112, stroke: number = 16): string {
    return rustWasm.donutSvg(parts, size, stroke);
}

function macroSegments(day: {
    kcal: number;
    protein: number;
    carbs: number;
    fats: number;
}): ChartSegment[] {
    return rustWasm.macroSegments(day);
}

function weightTrend(points: { date: string; value: number }[], alpha: number = 0.1): number[] {
    return rustWasm.weightTrend(points, alpha);
}

// ============================================================================
// Health Sync, CSV & Apple Health Shortcut Parser (Rust Wasm)
// ============================================================================

function parseCsv(text: string): string[][] {
    return rustWasm.parseCsv(text);
}

function parseHealthDate(value: unknown): string | null {
    if (value === null || value === undefined || value === '') return null;
    if (typeof value === 'number' || /^\d{10,13}$/.test(String(value).trim())) {
        const n: number = Number(value);
        const d: Date = new Date(n < 1e12 ? n * 1000 : n);
        return Number.isNaN(d.getTime()) ? null : localDateKey(d);
    }
    const s: string = String(value).trim();
    if (/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.test(s) && /(Z|[+-]\d{2}:?\d{2})$/.test(s)) {
        const d: Date = new Date(s);
        if (!Number.isNaN(d.getTime())) return localDateKey(d);
    }
    const fromRust: string | null = rustWasm.parseHealthDateStr(s);
    if (fromRust) return fromRust;
    const d: Date = new Date(s);
    if (!Number.isNaN(d.getTime()) && /[a-z]/i.test(s) && /\d{4}/.test(s)) return localDateKey(d);
    return null;
}

function healthNumber(value: unknown): number | null {
    return rustWasm.healthNumber(value);
}

function classifyHealthField(name: string, fileName: string = ''): HealthFieldClassification | null {
    return rustWasm.classifyHealthField(name, fileName);
}

function pickDateField(names: string[]): string | undefined {
    return rustWasm.pickDateField(names);
}

function parseShortcutValue(raw: string, metric: string): ShortcutValueParsed | null {
    return rustWasm.parseShortcutValue(raw, metric);
}

function parseShortcutLine(line: string): { metric: string; date: string; value: number } | null {
    const parsed: ShortcutLineParsed | null = rustWasm.parseShortcutLine(line);
    if (!parsed) return null;
    const rawDate: string = parsed.date || parsed.dateStr || '';
    const date: string = parseHealthDate(rawDate) || rawDate;
    if (!date) return null;
    return { metric: parsed.metric, date, value: parsed.value };
}

function shortcutReport(
    text: string,
    { requireHeader = false }: { requireHeader?: boolean } = {}
): ShortcutReport {
    return rustWasm.shortcutReport(text, {
        requireHeader,
        tzOffsetMinutes: -new Date().getTimezoneOffset(),
        today: localDateKey(),
        weightUnit:
            typeof appState !== 'undefined' && appState?.bodyProfile?.unit === 'kg' ? 'kg' : 'lbs'
    });
}

function parseShortcutPayload(
    text: string,
    { requireHeader = true }: { requireHeader?: boolean } = {}
): ShortcutPayloadSummary | null {
    return shortcutReport(text, { requireHeader }).summary;
}

function parseHealthFile(fileName: string, text: string): HealthFileParseResult {
    return rustWasm.parseHealthFile(fileName, text);
}

function mergeHealthResults(results: HealthFileParseResult[]): MergedHealthSummary {
    return rustWasm.mergeHealthResults(results, appState.bodyProfile?.unit || 'lbs');
}

// ============================================================================
// Mifflin-St Jeor Targets & Adaptive Expenditure Coaching (Rust Wasm)
// ============================================================================

function computeTargets(input: TargetCalculationInput): TargetCalculationOutput {
    const dietStyle: string =
        input.dietStyle || appState?.bodyProfile?.dietStyle || 'balanced';
    return rustWasm.computeTargets({
        sex: input.sex,
        age: input.age,
        heightCm: input.heightCm,
        weightLbs: input.weightLbs,
        activity: input.activity,
        goal: input.goal,
        dietStyle
    });
}

function computeAdaptiveExpenditure(input: AdaptiveExpenditureInput): AdaptiveExpenditureOutput {
    const rawAny = (input || {}) as AdaptiveExpenditureInput & {
        intakeDays?: { date: string; calories: number; logged?: boolean }[];
        weightsKg?: { date: string; value: number }[];
        todayKey?: string;
        lastCheckInDate?: string | null;
    };

    const profile: Partial<BodyProfile> = appState?.bodyProfile || {};
    const heightCm: number =
        input?.heightCm ||
        profile.heightCm ||
        ftInToCm(profile.heightFt || 5, profile.heightIn ?? 10);
    const weightLbs: number =
        input?.weightLbs ||
        (input?.weightKg ? input.weightKg * LB_PER_KG : profile.weight || currentWeightKg() * LB_PER_KG);
    const sex: string = input?.sex || profile.sex || 'male';
    const age: number = input?.age || profile.age || 25;
    const activity: string = input?.activity || profile.activityLevel || 'moderate';
    const goal: string = input?.goal || profile.goal || 'recomp';
    const dietStyle: string = input?.dietStyle || profile.dietStyle || 'balanced';

    const baselineTdee: number =
        input?.baselineTdee && input.baselineTdee > 0
            ? input.baselineTdee
            : computeTargets({ sex, age, heightCm, weightLbs, activity, goal, dietStyle }).tdee;

    let intakeDays: { date: string; calories: number; logged: boolean }[] = [];
    if (Array.isArray(rawAny.intakeDays)) {
        intakeDays = rawAny.intakeDays.map(d => ({
            date: d.date,
            calories: Number(d.calories) || 0,
            logged: d.logged !== undefined ? Boolean(d.logged) : (Number(d.calories) || 0) > 0
        }));
    } else {
        const listSource: AdaptiveIntakePoint[] | undefined =
            input?.intakes ||
            input?.intake ||
            input?.days ||
            (Array.isArray(input?.dailyIntake) ? input.dailyIntake : undefined);
        if (Array.isArray(listSource)) {
            intakeDays = listSource.map((pt: AdaptiveIntakePoint) => {
                const kcal: number = Number(pt.calories ?? pt.kcal ?? pt.intake ?? 0) || 0;
                return { date: pt.date, calories: kcal, logged: kcal > 0 };
            });
        } else if (input?.dailyIntake && typeof input.dailyIntake === 'object') {
            intakeDays = Object.entries(input.dailyIntake).map(([date, kcalVal]) => {
                const kcal: number = Number(kcalVal) || 0;
                return { date, calories: kcal, logged: kcal > 0 };
            });
        }
    }

    let weightsKg: { date: string; value: number }[] = [];
    if (Array.isArray(rawAny.weightsKg)) {
        weightsKg = rawAny.weightsKg.map(w => ({ date: w.date, value: Number(w.value) || 0 }));
    } else if (Array.isArray(input?.weights)) {
        weightsKg = input.weights.map((w: AdaptiveWeightPoint) => ({
            date: w.date,
            value: Number(w.kg ?? w.weightKg ?? w.value ?? 0) || 0
        }));
    }

    const payload: AdaptiveExpenditureInput & Record<string, unknown> = {
        ...input,
        baselineTdee,
        heightCm,
        weightLbs,
        goal,
        dietStyle,
        todayKey: rawAny.todayKey || input?.today || localDateKey(),
        lastCheckInDate: rawAny.lastCheckInDate ?? input?.lastCheckIn ?? '',
        intakeDays,
        weightsKg
    };

    return rustWasm.computeAdaptiveExpenditure(payload);
}

function parseNaturalMeal(text: string, extraFoods?: FoodItem[]): NaturalMealParseOutput {
    if (extraFoods !== undefined) {
        return rustWasm.parseNaturalMeal(text, extraFoods);
    }
    const extras: FoodItem[] = [...(appState.customPacks || [])];
    for (const sm of appState.savedMeals || []) {
        if (!sm || !Array.isArray(sm.items) || sm.items.length === 0) continue;
        const servs: number = sm.servings && sm.servings > 0 ? sm.servings : 1;
        const sumMicros: MicronutrientMap = {};
        const sum = sm.items.reduce(
            (acc, f) => {
                acc.calories += Number(f.calories) || 0;
                acc.protein += Number(f.protein) || 0;
                acc.carbs += Number(f.carbs) || 0;
                acc.fats += Number(f.fats) || 0;
                acc.fiber += Number(f.fiber) || 0;
                acc.sugar += Number(f.sugar) || 0;
                acc.addedSugar += Number(f.addedSugar) || 0;
                acc.saturatedFat += Number(f.saturatedFat) || 0;
                if (f.micros && typeof f.micros === 'object') {
                    for (const m of micronutrients) {
                        const v: number = Number(f.micros[m.id]);
                        if (Number.isFinite(v) && v > 0) {
                            sumMicros[m.id] = (sumMicros[m.id] || 0) + v;
                        }
                    }
                }
                return acc;
            },
            {
                calories: 0,
                protein: 0,
                carbs: 0,
                fats: 0,
                fiber: 0,
                sugar: 0,
                addedSugar: 0,
                saturatedFat: 0
            }
        );
        const perSrvMicros: MicronutrientMap = {};
        for (const m of micronutrients) {
            perSrvMicros[m.id] = sumMicros[m.id]
                ? Math.round((sumMicros[m.id] / servs) * 100) / 100
                : 0;
        }
        const cookedPerSrv: number = sm.cookedWeightG
            ? Math.max(1, Math.round(sm.cookedWeightG / servs))
            : 1;
        extras.push({
            id: sm.id,
            name: sm.name,
            calories: Math.round(sum.calories / servs),
            protein: Math.round((sum.protein / servs) * 10) / 10,
            carbs: Math.round((sum.carbs / servs) * 10) / 10,
            fats: Math.round((sum.fats / servs) * 10) / 10,
            fiber: Math.round((sum.fiber / servs) * 10) / 10,
            sugar: Math.round((sum.sugar / servs) * 10) / 10,
            addedSugar: Math.round((sum.addedSugar / servs) * 10) / 10,
            saturatedFat: Math.round((sum.saturatedFat / servs) * 10) / 10,
            netCarbs: Math.round(Math.max(0, (sum.carbs - sum.fiber) / servs) * 10) / 10,
            servingSize: cookedPerSrv,
            servingUnit: sm.cookedWeightG ? 'g' : 'serving',
            servingQuantity: cookedPerSrv,
            servingLabel: '1 serving',
            type: 'Saved Recipe',
            micros: perSrvMicros
        });
    }
    if (typeof getIndianPackagedFoodsForNlp === 'function') {
        const indianPackaged: FoodItem[] = getIndianPackagedFoodsForNlp(text);
        if (indianPackaged.length > 0) {
            extras.push(...indianPackaged);
        }
    }
    if (typeof getGlobalPackagedFoodsForNlp === 'function') {
        const globalPackaged: FoodItem[] = getGlobalPackagedFoodsForNlp(text);
        if (globalPackaged.length > 0) {
            extras.push(...globalPackaged);
        }
    }
    return rustWasm.parseNaturalMeal(text, extras);
}

function suggestMacroFillers(input: MacroFillerInput): MacroFillerOutput {
    return rustWasm.suggestMacroFillers(input);
}

function computeBodyComposition(input: BodyCompositionInput): BodyCompositionOutput {
    return rustWasm.computeBodyComposition(input);
}

function computeCycledTargets(input: CycledTargetsInput): CycledTargetsOutput {
    return rustWasm.computeCycledTargets(input);
}

function computeGoalSimulation(input: GoalSimulationInput): GoalSimulationOutput {
    return rustWasm.computeGoalSimulation(input);
}

function micronutrientGapAdvice(input: MicronutrientGapAdviceInput): MicronutrientGapAdviceOutput {
    return rustWasm.micronutrientGapAdvice(input);
}
