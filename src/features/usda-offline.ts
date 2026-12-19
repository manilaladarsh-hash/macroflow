// MacroFlow — Zero-API-Key Built-in Offline USDA FoodData Central Archive Engine
// Indexes and searches all 12,299 official public-domain USDA Foundation, SR Legacy & FNDDS
// foods locally in < 3 ms with zero API key and zero external network calls.
// Compiled via `tsconfig.json` (`"outFile": "dist/app.js"`, shared global scope — no ES module syntax).

type CompactUsdaArchiveRow = readonly [
    number, // 0: fdcId
    string, // 1: name
    number, // 2: typeIdx
    number, // 3: srcIdx (0=Foundation, 1=SR Legacy, 2=FNDDS)
    number, // 4: kcal
    number, // 5: protein
    number, // 6: carbs
    number, // 7: fats
    number, // 8: fiber
    number, // 9: sugar
    number, // 10: satFat
    number, // 11: unitIdx (0='g', 1='ml')
    number, // 12: servingQty
    string, // 13: servingLabel
    readonly number[] // 14: flat [microIdx, val, ...]
];

interface CompactUsdaArchive {
    v: number;
    s: readonly string[];
    t: readonly string[];
    m: readonly string[];
    u?: readonly string[];
    d: readonly CompactUsdaArchiveRow[];
}

interface UsdaOfflineIndexState {
    archive: CompactUsdaArchive;
    foldedNames: string[];
    headSegments: string[];
    rowFlags: Uint8Array;
    tokenMap: Map<string, number[]>;
    uniqueTokens: string[];
    validMicroKeys: Set<string>;
}

const ARCHIVE_FLAG_PLAIN_DESC = 1 << 0;
const ARCHIVE_FLAG_NOISY_COMPOUND = 1 << 1;
const ARCHIVE_FLAG_RAW_OR_DRY = 1 << 2;
const ARCHIVE_FLAG_COMPOSITE_TYPE = 1 << 3;

const RE_ARCHIVE_PLAIN_DESC =
    /\b(plain|white|brown|whole|black|green|cooked|boiled|brewed|regular|unsweetened|generic|fresh|cheddar|greek|rolled|basmati|jasmine|steamed|baked|grilled|leaf|tap|bottled)\b/;
const RE_ARCHIVE_NOISY_COMPOUND =
    /\b(cake|cakes|cookie|cookies|biscuit|biscuits|pie|pudding|mix|powder|instant|flavour|flavoured|flavor|flavored|sweetened|candied|milkshake|shake|nog|roll|rolls|stick|sticks|burrito|sandwich|pizza|soup|salad|dip|sauce|babyfood|infant|tundra|alaska|navajo|hopi|apache|shoshone|chips|crackers|pretzels|cereal|candy|chocolate|bar|bars|breaded|battered|casserole|lasagna|stew|gravy|curry|noodles|pasta|muffin|pancake|waffle|donut|doughnut|pastry|tart|scone|fritter|dumpling|kheer|payasam|halwa|ladoo|barfi|syrup|jam|jelly|gelato|sorbet|spanish|cheese|banana|cornbread|salvadoran|lemon|fruit|strawberry|blueberry|vanilla|cinnamon|coconut)\b/;
const RE_ARCHIVE_RAW_OR_DRY = /\b(unprepared|dry mix|refuse|raw|uncooked|dehydrated|dried|dry)\b/;

let usdaOfflineIndex: UsdaOfflineIndexState | null = null;
let usdaOfflineLoadPromise: Promise<boolean> | null = null;
let usdaOfflineFetchFailed = false;

const USDA_VALID_MICRO_KEYS: readonly string[] = [
    'vita',
    'vitd',
    'vite',
    'vitk',
    'vitc',
    'thiamin',
    'riboflavin',
    'niacin',
    'pantothenic',
    'vitb6',
    'biotin',
    'folate',
    'vitb12',
    'calcium',
    'iron',
    'magnesium',
    'phosphorus',
    'zinc',
    'copper',
    'manganese',
    'selenium',
    'iodine',
    'chromium',
    'molybdenum',
    'potassium',
    'sodium'
];

function foldUsdaSearchText(s: string): string {
    return String(s || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/['’]/g, '')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
}

function singularizeUsdaToken(tok: string): string {
    if (tok.length <= 3) return tok;
    if (tok.endsWith('ies') && tok.length > 4) return tok.slice(0, -3) + 'y';
    if (tok.endsWith('es') && /(ches|shes|sses|xes|zes|oes)$/.test(tok)) return tok.slice(0, -2);
    if (tok.endsWith('s') && !tok.endsWith('ss') && !tok.endsWith('us')) return tok.slice(0, -1);
    return tok;
}

function extractArchiveHeadSegment(rawName: string): string {
    const raw = String(rawName || '');
    const cutComma = raw.indexOf(',');
    const cutParen = raw.indexOf('(');
    let cut = raw.length;
    if (cutComma !== -1 && cutComma < cut) cut = cutComma;
    if (cutParen !== -1 && cutParen < cut) cut = cutParen;
    return foldUsdaSearchText(raw.slice(0, cut));
}

function computeArchiveRowFlags(folded: string, foodType: string): number {
    let flags = 0;
    if (RE_ARCHIVE_PLAIN_DESC.test(folded)) flags |= ARCHIVE_FLAG_PLAIN_DESC;
    if (RE_ARCHIVE_NOISY_COMPOUND.test(folded)) flags |= ARCHIVE_FLAG_NOISY_COMPOUND;
    if (RE_ARCHIVE_RAW_OR_DRY.test(folded)) flags |= ARCHIVE_FLAG_RAW_OR_DRY;
    if (foodType === 'Mixed Dish' || foodType === 'Sweet' || foodType === 'Snack') {
        flags |= ARCHIVE_FLAG_COMPOSITE_TYPE;
    }
    return flags;
}

function buildUsdaOfflineIndex(archive: CompactUsdaArchive): UsdaOfflineIndexState {
    const rows = archive.d;
    const foldedNames: string[] = new Array(rows.length);
    const headSegments: string[] = new Array(rows.length);
    const rowFlags = new Uint8Array(rows.length);
    const tokenMap = new Map<string, number[]>();
    const validMicroKeys = new Set<string>(USDA_VALID_MICRO_KEYS);

    for (let i = 0; i < rows.length; i++) {
        const rawName = rows[i][1];
        const folded = foldUsdaSearchText(rawName);
        foldedNames[i] = folded;
        headSegments[i] = extractArchiveHeadSegment(rawName) || folded;
        rowFlags[i] = computeArchiveRowFlags(folded, archive.t[rows[i][2]] || '');
        if (!folded) continue;
        const parts = folded.split(' ');
        const seenInRow = new Set<string>();
        for (let j = 0; j < parts.length; j++) {
            const w = parts[j];
            if (w.length < 2) continue;
            if (!seenInRow.has(w)) {
                seenInRow.add(w);
                let bucket = tokenMap.get(w);
                if (!bucket) {
                    bucket = [];
                    tokenMap.set(w, bucket);
                }
                bucket.push(i);
            }
            const stem = singularizeUsdaToken(w);
            if (stem !== w && stem.length >= 2 && !seenInRow.has(stem)) {
                seenInRow.add(stem);
                let bucket = tokenMap.get(stem);
                if (!bucket) {
                    bucket = [];
                    tokenMap.set(stem, bucket);
                }
                bucket.push(i);
            }
        }
    }

    const uniqueTokens = Array.from(tokenMap.keys()).sort();
    return { archive, foldedNames, headSegments, rowFlags, tokenMap, uniqueTokens, validMicroKeys };
}

function isValidCompactUsdaArchive(obj: unknown): obj is CompactUsdaArchive {
    if (!obj || typeof obj !== 'object') return false;
    const o = obj as Partial<CompactUsdaArchive>;
    return (
        Array.isArray(o.d) &&
        o.d.length > 0 &&
        Array.isArray(o.s) &&
        Array.isArray(o.t) &&
        Array.isArray(o.m)
    );
}

let usdaRustReady = false;
let usdaRustRowCount = 0;

function setOfflineUsdaArchiveBytes(bytes: Uint8Array): boolean {
    if (!bytes || !bytes.length) return false;
    if (rustWasm && rustWasm.raw && typeof rustWasm.loadUsdaArchiveBytes === 'function') {
        const count = rustWasm.loadUsdaArchiveBytes(bytes);
        if (count > 0) {
            usdaRustReady = true;
            usdaRustRowCount = count;
            usdaOfflineIndex = null;
            usdaOfflineFetchFailed = false;
            return true;
        }
        return false;
    }
    try {
        const jsonText =
            typeof TextDecoder === 'function'
                ? new TextDecoder('utf-8').decode(bytes)
                : decodeUtf8Fallback(bytes);
        return setOfflineUsdaArchive(JSON.parse(jsonText));
    } catch {
        return false;
    }
}

function setOfflineUsdaArchive(archive: unknown): boolean {
    if (archive instanceof Uint8Array) {
        return setOfflineUsdaArchiveBytes(archive);
    }
    if (!isValidCompactUsdaArchive(archive)) return false;
    if (rustWasm && rustWasm.raw && typeof rustWasm.loadUsdaArchiveBytes === 'function') {
        const bytes = encodeUtf8(JSON.stringify(archive));
        const count = rustWasm.loadUsdaArchiveBytes(bytes);
        if (count > 0) {
            usdaRustReady = true;
            usdaRustRowCount = count;
            usdaOfflineIndex = null;
            usdaOfflineFetchFailed = false;
            return true;
        }
    }
    usdaOfflineIndex = buildUsdaOfflineIndex(archive);
    usdaRustReady = false;
    usdaRustRowCount = 0;
    usdaOfflineFetchFailed = false;
    return true;
}

function tryHydrateEmbeddedUsdaArchive(): boolean {
    if (usdaRustReady || usdaOfflineIndex) return true;
    const g: any = typeof window !== 'undefined' ? window : globalThis;
    if (g && g.MACROFLOW_USDA_ARCHIVE && isValidCompactUsdaArchive(g.MACROFLOW_USDA_ARCHIVE)) {
        return setOfflineUsdaArchive(g.MACROFLOW_USDA_ARCHIVE);
    }
    if (
        g &&
        typeof g.MACROFLOW_USDA_ARCHIVE_B64 === 'string' &&
        g.MACROFLOW_USDA_ARCHIVE_B64.length > 64 &&
        typeof decodeBase64ToBytes === 'function' &&
        typeof inflateRawBytes === 'function'
    ) {
        try {
            const compressed = decodeBase64ToBytes(g.MACROFLOW_USDA_ARCHIVE_B64);
            const rawBytes = inflateRawBytes(compressed, compressed.length * 4);
            return setOfflineUsdaArchiveBytes(rawBytes);
        } catch (err: unknown) {
            console.warn('Could not decode embedded offline USDA archive:', err);
        }
    }
    return false;
}

function decodeUtf8Fallback(bytes: Uint8Array): string {
    let out = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
        out += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + chunk)));
    }
    try {
        return decodeURIComponent(escape(out));
    } catch (_e) {
        return out;
    }
}

function canFetchOfflineUsdaArchive(): boolean {
    if (typeof fetch !== 'function') return false;
    const g: any = typeof window !== 'undefined' ? window : globalThis;
    if (g && typeof g.MACROFLOW_USDA_ARCHIVE_URL === 'string' && g.MACROFLOW_USDA_ARCHIVE_URL.trim()) {
        return true;
    }
    // Only auto-fetch ./data/usda-fdc.json inside a real browser/WebView DOM
    // (prevents unexpected fetches inside synthetic Node unit-test sandboxes).
    if (typeof HTMLElement !== 'function' || typeof window === 'undefined' || !window.location) {
        return false;
    }
    const proto = String(window.location.protocol || '').toLowerCase();
    return proto === 'http:' || proto === 'https:' || proto === 'capacitor:' || proto === 'ionic:';
}

function canLoadOfflineUsdaArchive(): boolean {
    if (usdaRustReady || usdaOfflineIndex) return true;
    const g: any = typeof window !== 'undefined' ? window : globalThis;
    if (g && (g.MACROFLOW_USDA_ARCHIVE || g.MACROFLOW_USDA_ARCHIVE_B64)) return true;
    return !usdaOfflineFetchFailed && canFetchOfflineUsdaArchive();
}

function isOfflineUsdaArchiveReady(): boolean {
    if (usdaRustReady || usdaOfflineIndex) return true;
    return tryHydrateEmbeddedUsdaArchive();
}

function getOfflineUsdaArchiveCount(): number {
    if (isOfflineUsdaArchiveReady()) {
        if (usdaRustReady) return usdaRustRowCount || rustWasm.usdaArchiveCount() || 12299;
        if (usdaOfflineIndex) return usdaOfflineIndex.archive.d.length;
    }
    return 12299;
}

let offlineArchiveParseChain: Promise<void> = Promise.resolve();

function yieldBeforeArchiveParse(): Promise<void> {
    if (typeof window === 'undefined' || typeof requestAnimationFrame !== 'function') {
        return Promise.resolve();
    }
    return new Promise<void>((resolve: () => void): void => {
        const startedAt: number = Date.now();
        let done = false;
        const finish = (): void => {
            if (done) return;
            done = true;
            resolve();
        };
        const checkAndYield = (): void => {
            if (done) return;
            const g: any = window as any;
            const lastAct: number = typeof g.__mfLastUserActivityAt === 'number' ? g.__mfLastUserActivityAt : 0;
            const sinceAct: number = lastAct > 0 ? Date.now() - lastAct : 9999;
            if (sinceAct < 420 && Date.now() - startedAt < 1100) {
                setTimeout(checkAndYield, Math.max(60, 440 - sinceAct));
                return;
            }
            requestAnimationFrame((): void => {
                requestAnimationFrame((): void => {
                    setTimeout(finish, 0);
                });
            });
        };
        checkAndYield();
        setTimeout(finish, 1200);
    });
}

function runSerializedArchiveParse<T>(fn: () => T): Promise<T> {
    const next = offlineArchiveParseChain.then(async (): Promise<T> => {
        await yieldBeforeArchiveParse();
        return fn();
    });
    offlineArchiveParseChain = next.then(
        (): void => undefined,
        (): void => undefined
    );
    return next;
}

function nextCalmArchiveSlice(): Promise<void> {
    if (typeof window === 'undefined' || typeof requestAnimationFrame !== 'function') {
        return Promise.resolve();
    }
    return new Promise<void>((resolve: () => void): void => {
        const startedAt: number = Date.now();
        let done = false;
        const finish = (): void => {
            if (done) return;
            done = true;
            resolve();
        };
        const schedule = (): void => {
            if (done) return;
            const g: any = window as any;
            const lastScroll: number = typeof g.__mfLastScrollAt === 'number' ? g.__mfLastScrollAt : 0;
            const sinceScroll: number = lastScroll > 0 ? Date.now() - lastScroll : 9999;
            // Pause ingestion during active finger/wheel scroll so 120Hz scrolling never drops a frame
            if (sinceScroll < 200 && Date.now() - startedAt < 1200) {
                setTimeout(schedule, Math.max(48, 210 - sinceScroll));
                return;
            }
            requestAnimationFrame((): void => {
                setTimeout(finish, 0);
            });
        };
        schedule();
        setTimeout(finish, 1400);
    });
}

function runChunkedArchiveBytesLoad(kind: 0 | 1 | 2, bytes: Uint8Array): Promise<number> {
    if (!bytes || !bytes.length) return Promise.resolve(-1);
    const hasIncremental =
        !!(
            rustWasm &&
            rustWasm.raw &&
            typeof rustWasm.beginArchiveLoad === 'function' &&
            typeof rustWasm.stepArchiveLoad === 'function'
        );
    const syncFallback = (): number => {
        if (!rustWasm || !rustWasm.raw) return -1;
        if (kind === 0) return rustWasm.loadUsdaArchiveBytes(bytes);
        if (kind === 1) return rustWasm.loadWorldArchiveBytes(bytes);
        return rustWasm.loadGlobalBarcodesBytes(bytes);
    };
    if (!hasIncremental || typeof window === 'undefined' || typeof requestAnimationFrame !== 'function') {
        return runSerializedArchiveParse(syncFallback);
    }

    const next = offlineArchiveParseChain.then(async (): Promise<number> => {
        await yieldBeforeArchiveParse();
        const started = rustWasm.beginArchiveLoad(kind, bytes);
        if (started <= 0) {
            return syncFallback();
        }
        // Self-tuning time-slice loop keeping each Rust parse chunk <= 3.8ms (120Hz safe)
        let batchRows = kind === 2 ? 750 : 450;
        const targetSliceMs = 3.8;
        const nowFn =
            typeof performance !== 'undefined' && typeof performance.now === 'function'
                ? (): number => performance.now()
                : (): number => Date.now();
        for (let iter = 0; iter < 1200; iter++) {
            await nextCalmArchiveSlice();
            const t0 = nowFn();
            const status = rustWasm.stepArchiveLoad(kind, batchRows);
            const dt = nowFn() - t0;
            if (status > 0) return status;
            if (status < 0) return -1;
            if (dt > targetSliceMs * 1.15) {
                batchRows = Math.max(120, Math.floor(batchRows * (targetSliceMs / Math.max(dt, 0.5))));
            } else if (dt < targetSliceMs * 0.65) {
                batchRows = Math.min(2800, Math.ceil(batchRows * 1.35));
            }
        }
        return -1;
    });
    offlineArchiveParseChain = next.then(
        (): void => undefined,
        (): void => undefined
    );
    return next;
}

async function loadOfflineUsdaArchive(
    { forceFetch = false }: { forceFetch?: boolean } = {}
): Promise<boolean> {
    if (isOfflineUsdaArchiveReady()) return true;
    if (usdaOfflineLoadPromise) return usdaOfflineLoadPromise;
    if (!forceFetch && !canFetchOfflineUsdaArchive()) return false;
    if (typeof fetch !== 'function') return false;

    const g: any = typeof window !== 'undefined' ? window : globalThis;
    const url: string =
        g && typeof g.MACROFLOW_USDA_ARCHIVE_URL === 'string' && g.MACROFLOW_USDA_ARCHIVE_URL.trim()
            ? g.MACROFLOW_USDA_ARCHIVE_URL.trim()
            : './data/usda-fdc.json';

    usdaOfflineLoadPromise = (async (): Promise<boolean> => {
        try {
            const res = await fetch(url);
            if (!res || !res.ok) {
                usdaOfflineFetchFailed = true;
                return false;
            }
            let ok = false;
            if (rustWasm && rustWasm.raw && typeof res.arrayBuffer === 'function') {
                const buf = await res.arrayBuffer();
                const count = await runChunkedArchiveBytesLoad(0, new Uint8Array(buf));
                if (count > 0) {
                    usdaRustReady = true;
                    usdaRustRowCount = count;
                    usdaOfflineIndex = null;
                    usdaOfflineFetchFailed = false;
                    ok = true;
                }
            } else {
                const data: unknown = await res.json();
                ok = await runSerializedArchiveParse((): boolean => setOfflineUsdaArchive(data));
            }
            if (!ok) usdaOfflineFetchFailed = true;
            return ok;
        } catch (_err: unknown) {
            usdaOfflineFetchFailed = true;
            return false;
        } finally {
            usdaOfflineLoadPromise = null;
        }
    })();

    return usdaOfflineLoadPromise;
}

function preloadOfflineUsdaArchive(): void {
    if (isOfflineUsdaArchiveReady()) return;
    if (canFetchOfflineUsdaArchive() && !usdaOfflineFetchFailed) {
        void loadOfflineUsdaArchive();
    }
}

function hydrateUsdaArchiveRow(idx: UsdaOfflineIndexState, rowIndex: number): FoodItem {
    const { archive, validMicroKeys } = idx;
    const r = archive.d[rowIndex];
    const fdcId = r[0];
    const name = r[1];
    const foodType = archive.t[r[2]] || 'Mixed Dish';
    const srcLabel = archive.s[r[3]] || 'USDA FoodData Central';
    const calories = r[4];
    const protein = r[5];
    const carbs = r[6];
    const fats = r[7];
    const fiber = r[8];
    const sugar = r[9];
    const saturatedFat = r[10];
    const servingUnit: 'g' | 'ml' =
        Array.isArray(archive.u) ? (archive.u[r[11]] === 'ml' ? 'ml' : 'g') : r[11] === 1 ? 'ml' : 'g';
    const servingQuantity = r[12] || 100;
    const servingLabel = r[13] || `100 ${servingUnit}`;
    const flatMicros = r[14];
    const micros: Record<string, number> = {};
    for (let i = 0; i < flatMicros.length; i += 2) {
        const mk = archive.m[flatMicros[i]];
        const mv = flatMicros[i + 1];
        if (mk && mv > 0 && validMicroKeys.has(mk)) {
            micros[mk] = mv;
        }
    }
    const netCarbs = Math.round(Math.max(0, carbs - fiber) * 10) / 10;
    const isPreparedOrChain =
        foodType === 'Mixed Dish' ||
        foodType === 'Snack' ||
        foodType === 'Sweet' ||
        /\b(mcdonald|wendy|burger king|chick-fil-a|taco bell|subway|domino|pizza hut|kfc|popeyes|olive garden|cracker barrel|applebee|chili's|denny|ihop|dunkin|starbucks|panera|chipotle|little caesars|papa john|arby|hardee|carl's jr|jack in the box|sonic|dairy queen|culver|in-n-out|five guys|panda express)\b/i.test(
            name
        );
    const region = isPreparedOrChain ? 'North American & Oceanian' : 'Global Staple';

    return {
        id: `usda_fdc_${fdcId}`,
        name,
        type: foodType,
        cuisine: isPreparedOrChain ? 'American' : 'Global Staple',
        region,
        calories,
        protein,
        carbs,
        fats,
        fiber,
        sugar,
        saturatedFat,
        netCarbs,
        servingSize: 100,
        servingUnit,
        servingQuantity,
        servingLabel,
        source: srcLabel,
        store: srcLabel,
        micros,
        hasName: true,
        missingNutrition: false
    };
}

function collectPrefixPostings(idx: UsdaOfflineIndexState, prefix: string, maxTokens: number = 48): number[] {
    const tokens = idx.uniqueTokens;
    // Binary search for first token >= prefix
    let lo = 0;
    let hi = tokens.length;
    while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (tokens[mid] < prefix) lo = mid + 1;
        else hi = mid;
    }
    const resultSet = new Set<number>();
    let matchedTokens = 0;
    for (let i = lo; i < tokens.length && matchedTokens < maxTokens; i++) {
        const tok = tokens[i];
        if (!tok.startsWith(prefix)) break;
        matchedTokens++;
        const list = idx.tokenMap.get(tok);
        if (list) {
            for (let j = 0; j < list.length; j++) {
                resultSet.add(list[j]);
            }
        }
    }
    return Array.from(resultSet);
}

function searchOfflineUsdaArchive(
    query: string,
    limit: number = 30,
    cuisineFilter?: string
): FoodItem[] {
    if (!isOfflineUsdaArchiveReady()) return [];
    if (usdaRustReady && rustWasm && rustWasm.raw && typeof rustWasm.searchUsdaArchive === 'function') {
        return rustWasm.searchUsdaArchive(query, limit, cuisineFilter || '');
    }
    if (!usdaOfflineIndex) return [];
    const filterLower = String(cuisineFilter || '').trim().toLowerCase();
    // Respect explicit non-USDA regional cuisine filters (e.g. Indian, East Asian, European)
    if (
        filterLower &&
        filterLower !== 'all' &&
        filterLower !== 'global staple' &&
        filterLower !== 'north american & oceanian' &&
        filterLower !== 'american'
    ) {
        return [];
    }

    const normQ = foldUsdaSearchText(query);
    if (!normQ || normQ.length < 2) return [];
    const rawTokens = normQ.split(' ').filter((w: string): boolean => w.length >= 2);
    if (rawTokens.length === 0) return [];

    const idx = usdaOfflineIndex;
    const postingsPerToken: { token: string; stem: string; exact: Set<number>; expanded: number[] }[] = [];

    for (let i = 0; i < rawTokens.length; i++) {
        const tok = rawTokens[i];
        const stem = singularizeUsdaToken(tok);
        const exactArr = idx.tokenMap.get(tok) || [];
        const stemArr = stem !== tok ? idx.tokenMap.get(stem) || [] : [];
        const exactSet = new Set<number>(exactArr);
        for (let j = 0; j < stemArr.length; j++) exactSet.add(stemArr[j]);

        let expanded: number[];
        if (exactSet.size >= 8 || tok.length < 3) {
            expanded = Array.from(exactSet);
        } else {
            const pref = collectPrefixPostings(idx, tok);
            if (exactSet.size === 0) {
                expanded = pref;
            } else {
                const merged = new Set<number>(exactSet);
                for (let j = 0; j < pref.length; j++) merged.add(pref[j]);
                expanded = Array.from(merged);
            }
        }
        postingsPerToken.push({ token: tok, stem, exact: exactSet, expanded });
    }

    // Score candidate rows matching at least all tokens (or N-1 when >= 3 query words)
    const minHits = rawTokens.length <= 2 ? rawTokens.length : rawTokens.length - 1;
    const hitCounts = new Map<number, number>();
    const exactCounts = new Map<number, number>();

    for (let t = 0; t < postingsPerToken.length; t++) {
        const entry = postingsPerToken[t];
        const list = entry.expanded;
        for (let j = 0; j < list.length; j++) {
            const rowIdx = list[j];
            hitCounts.set(rowIdx, (hitCounts.get(rowIdx) || 0) + 1);
            if (entry.exact.has(rowIdx)) {
                exactCounts.set(rowIdx, (exactCounts.get(rowIdx) || 0) + 1);
            }
        }
    }

    const userAskedRaw = /\braw\b|\buncooked\b|\bdry\b|\bfrozen\b|\bpowder\b/.test(normQ);
    const userAskedNoisy = RE_ARCHIVE_NOISY_COMPOUND.test(normQ);
    const isSingle = rawTokens.length === 1;
    const singleStem = isSingle ? postingsPerToken[0].stem : '';
    const scored: { rowIdx: number; score: number }[] = [];
    const rows = idx.archive.d;
    const headSegments = idx.headSegments;
    const rowFlags = idx.rowFlags;

    hitCounts.forEach((hits: number, rowIdx: number): void => {
        if (hits < minHits) return;
        const foldedName = idx.foldedNames[rowIdx];
        const head = headSegments[rowIdx];
        const flags = rowFlags[rowIdx];
        const exactHits = exactCounts.get(rowIdx) || 0;
        let score = hits * 110 + exactHits * 45;
        if (hits === rawTokens.length) score += 90;

        if (foldedName === normQ) {
            score += 320;
        } else if (
            head === normQ ||
            (isSingle && (head === singleStem || singularizeUsdaToken(head) === singleStem))
        ) {
            score += 250;
        } else if (
            isSingle &&
            (head.endsWith(' ' + normQ) || (singleStem && head.endsWith(' ' + singleStem))) &&
            head.indexOf(' ', head.indexOf(' ') + 1) === -1
        ) {
            score += 215;
        } else if (!isSingle && (head === normQ || head.startsWith(normQ + ' ') || head.startsWith(normQ))) {
            score += 215;
        } else if (foldedName.startsWith(normQ + ' ') || foldedName.startsWith(normQ)) {
            score += isSingle ? 125 : 185;
        } else if (foldedName.includes(' ' + normQ + ' ') || foldedName.endsWith(' ' + normQ)) {
            score += isSingle ? 105 : 120;
        } else if (foldedName.includes(normQ)) {
            score += 75;
        }

        // Source authority: Foundation (0) > SR Legacy (1) > FNDDS (2)
        const srcIdx = rows[rowIdx][3];
        if (srcIdx === 0) score += 45;
        else if (srcIdx === 1) score += 22;
        else score += 14;

        // Everyday plain staple preference & noisy compound/novelty demotion
        if ((flags & ARCHIVE_FLAG_PLAIN_DESC) !== 0) score += 22;
        if (
            isSingle &&
            !userAskedNoisy &&
            ((flags & ARCHIVE_FLAG_NOISY_COMPOUND) !== 0 || (flags & ARCHIVE_FLAG_COMPOSITE_TYPE) !== 0)
        ) {
            score -= 48;
        }

        // Concise, clean title preference
        score -= Math.min(55, foldedName.length * 0.45);

        // Mild demotion of unprepared/raw/dry variants when user didn't request them
        if (!userAskedRaw && (flags & ARCHIVE_FLAG_RAW_OR_DRY) !== 0) {
            score -= 18;
        }

        scored.push({ rowIdx, score });
    });

    if (scored.length === 0) return [];
    scored.sort((a, b) => b.score - a.score);

    const out: FoodItem[] = [];
    const cap = Math.max(1, limit);
    const wantNorthAmOnly = filterLower === 'north american & oceanian' || filterLower === 'american';
    const wantGlobalOnly = filterLower === 'global staple';

    for (let i = 0; i < scored.length && out.length < cap; i++) {
        const food = hydrateUsdaArchiveRow(idx, scored[i].rowIdx);
        if (wantNorthAmOnly && food.region !== 'North American & Oceanian') continue;
        if (wantGlobalOnly && food.region !== 'Global Staple') continue;
        out.push(food);
    }
    return out;
}
