// MacroFlow v3.0 — Barcode Scanner, Camera/Multi-Lens Controller, Batch Mode & AI OCR Recovery
// Compiled via `tsconfig.json` (`"outFile": "dist/app.js"`, shared global scope — no ES module syntax).

interface ScannerImagePayload {
    dataUrl: string;
    base64: string;
    mimeType: string;
}

interface ScannerCustomFoodPrefill extends Partial<FoodItem> {
    barcode?: string;
    name?: string;
    brand?: string;
    meal?: MealSlot;
    aiWarnings?: string[];
    onSaved?: (food: FoodItem) => void;
}

interface ScannerBatchPending {
    food: FoodItem;
    code: string;
}

interface ScannerLabelCaptureState {
    prefill: ScannerCustomFoodPrefill;
    label: ScannerImagePayload | null;
    front: ScannerImagePayload | null;
    kind: 'label' | 'front';
}

type BarcodeFetchFn = (
    url: string,
    options?: RequestInit
) => Promise<{ status: number; ok: boolean; json(): Promise<any> }>;

const ZXING_URL: string = 'https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js';
// ZXing-C++ compiled to WebAssembly (BarcodeDetector ponyfill). Reads UPC-E and
// damaged/blurred codes that the JavaScript ZXing port misses.
const BARCODE_WASM_URL: string =
    'https://cdn.jsdelivr.net/npm/barcode-detector@3.2.2/dist/iife/ponyfill.min.js';
const CAMERA_PREF_KEY: string = 'macroflow_scanner_camera';
const SCAN_HINT: string =
    'Hold the phone about 15–20 cm (6–8 in) away so the camera can focus, with the barcode inside the frame.';
const RETAIL_FORMATS: string[] = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];
const SCAN_CONFIRMATIONS: number = 2;
const SCAN_WINDOW_MS: number = 1500;

const scanner: ScannerState = {
    session: 0,
    stream: null,
    track: null,
    running: false,
    busy: false,
    timer: null,
    decoder: null,
    reads: [],
    torchOn: false,
    canvas: null,
    frames: 0,
    devices: [],
    zoomLevels: [],
    zoomIndex: 0,
    batch: false, // keep the camera on and log several products in a row
    batchCount: 0,
    ignoreCode: null, // the product just handled, ignored briefly after resuming
    ignoreUntil: 0,
    lastPhoto: null,
    autoLensDone: false,
    startedAt: 0,
    hinted: false,
    lastMiss: null,
    resumeOnShow: false
};

const BATCH_IGNORE_MS: number = 3000;

let batchPending: ScannerBatchPending | null = null;
let labelCapture: ScannerLabelCaptureState | null = null;
let scannerMissSuggestions: FoodItem[] = [];

// ============================================================================
// Verified Offline Indian Packaged Barcode Catalog (77 real GS1 India 890 SKUs)
// ============================================================================
// Compact tuple schema (all macros per 100 g or per 100 ml, grounded in FSSAI
// back-of-pack labels & Open Food Facts India; every barcode mathematically
// passes GTIN-13 validation):
// [codes, name, brand, type, kcal, protein, carbs, fats, fiber, sugar, satFat, sodiumMg, unit, servingQty, servingLabel, packNote?]
type IndianPackagedSpec = readonly [
    readonly string[],
    string,
    string,
    string,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    'g' | 'ml',
    number,
    string
];

const INDIAN_PACKAGED_SPECS: readonly IndianPackagedSpec[] = [
    // Dairy, Paneer, Dahi, Milk & High-Protein Dairy
    [['8901262010320'], 'Amul Pasteurised Butter', 'Amul', 'Fats/Oils', 722, 0.5, 0, 80, 0, 0, 48, 836, 'g', 10, '1 tbsp (10 g)'],
    [['8901262153577'], 'Amul Taaza Toned Milk', 'Amul', 'Dairy/Eggs', 58, 3, 4.8, 3, 0, 4.8, 2, 37, 'ml', 180, '1 pack (180 ml)'],
    [['8901262260107', '8901262150095'], 'Amul Gold Full Cream Milk', 'Amul', 'Dairy/Eggs', 87, 3.1, 5, 6, 0, 5, 3.9, 45, 'ml', 200, '1 glass (200 ml)'],
    [['8901262180108'], 'Amul Malai Paneer', 'Amul', 'Dairy/Eggs', 314, 20, 4.5, 25, 0, 1.5, 15, 35, 'g', 50, '1 portion (50 g)'],
    [['8901262200677', '8901262202381'], 'Amul Masti Dahi (Curd)', 'Amul', 'Dairy/Eggs', 65, 3.9, 4.6, 3.1, 0, 4.6, 2, 48, 'g', 100, '1 cup (100 g)'],
    [['8901262153607'], 'Amul High Protein Plain Lassi', 'Amul', 'Beverage', 54, 7.5, 4.5, 0.6, 0, 2, 0.4, 55, 'ml', 200, '1 pack (200 ml)'],
    [['8901262202046'], 'Amul Rose / Sweet Lassi', 'Amul', 'Beverage', 84, 2.3, 14.5, 1.8, 0, 12.5, 1.2, 40, 'ml', 200, '1 pack (200 ml)'],
    [['8901262020404'], 'Amul Processed Cheese Slices', 'Amul', 'Dairy/Eggs', 311, 20, 1.5, 25, 0, 0, 16, 1200, 'g', 20, '1 slice (20 g)'],
    [['8901262020039'], 'Amul Processed Cheese Cubes', 'Amul', 'Dairy/Eggs', 311, 20, 1.5, 25, 0, 0, 16, 1200, 'g', 25, '1 cube (25 g)'],
    [['8901648004424'], 'Mother Dairy Fit Life Low Fat Milk', 'Mother Dairy', 'Dairy/Eggs', 46, 3.2, 4.9, 1.5, 0, 4.9, 1, 40, 'ml', 200, '1 glass (200 ml)'],
    [['8901648181866', '8901648022169'], 'Mother Dairy Classic Dahi (Curd)', 'Mother Dairy', 'Dairy/Eggs', 62, 3.5, 4.8, 3.1, 0, 4.5, 2, 45, 'g', 100, '1 cup (100 g)'],
    [['8901648097983'], 'Mother Dairy Ultimate Dahi', 'Mother Dairy', 'Dairy/Eggs', 74, 3.8, 5, 4.3, 0, 4.5, 2.8, 45, 'g', 100, '1 cup (100 g)'],
    [['8904083302339'], 'Milky Mist Greek Yogurt', 'Milky Mist', 'Dairy/Eggs', 102, 7.2, 13.4, 2.2, 0.5, 10.8, 1.4, 59, 'g', 100, '1 cup (100 g)'],
    [['8906059636721'], 'Epigamia Turbo High Protein Greek Yogurt', 'Epigamia', 'Dairy/Eggs', 67, 12, 4.8, 0, 0, 3.5, 0, 45, 'g', 140, '1 cup (140 g)'],
    [['8904132973718'], 'Independence Pure Desi Ghee', 'Independence', 'Fats/Oils', 897, 0, 0, 99.7, 0, 0, 62, 0, 'g', 5, '1 tsp (5 g)'],

    // Fitness, Protein Bars, Peanut Butter, Oats & Indian Breakfast Mixes
    [['8908010900087', '8908010900094', '8908010900384', '8906136650633'], 'Pintola All Natural Peanut Butter', 'Pintola', 'Nuts/Seeds', 633, 30, 18, 49, 9, 3, 7, 19, 'g', 32, '2 tbsp (32 g)'],
    [['8908013479139'], 'The Whole Truth Cranberry Protein Bar', 'The Whole Truth', 'Snack', 392, 23.1, 46.2, 13.5, 7.7, 25, 2.5, 85, 'g', 52, '1 bar (52 g)'],
    [['8908005144618'], 'Yogabar Super Muesli (No Added Sugar)', 'Yogabar', 'Grain', 385, 12, 65, 9, 10, 6, 1.5, 60, 'g', 40, '1 bowl (40 g)'],
    [['8904335601890', '8904335603931'], 'Yogabar High Protein Muesli', 'Yogabar', 'Grain', 396, 21, 56, 9.5, 8.5, 9, 2, 140, 'g', 50, '1 bowl (50 g)'],
    [['8906116956243'], 'MuscleBlaze Rolled Oats', 'MuscleBlaze', 'Grain', 389, 13.5, 66.3, 7, 10.6, 1, 1.3, 5, 'g', 40, '1 bowl (40 g)'],
    [['8906116957585'], 'MuscleBlaze High Protein Oats', 'MuscleBlaze', 'Grain', 390, 22, 58, 7.5, 11, 6, 1.8, 120, 'g', 50, '1 bowl (50 g)'],
    [['8906116954973'], 'MuscleBlaze Chocolate Peanut Butter', 'MuscleBlaze', 'Nuts/Seeds', 606, 27, 26, 44, 7.5, 11, 8, 95, 'g', 32, '2 tbsp (32 g)'],
    [['8901088759533', '8901088129800', '8901088065559', '8901088068741'], 'Saffola Classic Masala Oats', 'Saffola', 'Grain', 392, 9.2, 69.5, 8.2, 9, 3.5, 2.5, 1150, 'g', 38, '1 sachet (38 g)'],
    [['8906020580541'], 'iD Fresh Idly & Dosa Batter', 'iD Fresh', 'Grain', 142, 4.5, 29.5, 0.5, 2, 0, 0.1, 210, 'g', 100, '2 idlis / 1 dosa (100 g)'],
    [['8906020582743'], 'iD Fresh Protein Idly & Dosa Batter', 'iD Fresh', 'Grain', 186, 15.2, 30.5, 0.3, 2.9, 0, 0.2, 164, 'g', 100, '2 idlis / 1 dosa (100 g)'],
    [['8901042967325'], 'MTR 3-Minute Breakfast Poha Mix', 'MTR', 'Grain', 415, 7.5, 72, 10.5, 3.5, 4.5, 3, 860, 'g', 60, '1 packet (60 g)'],

    // Instant Noodles, Atta, Dal & Pantry Staples
    [['8901058000290', '8901058856446', '8901058004144', '8901058901559', '8901058905274'], 'Maggi 2-Minute Masala Noodles', 'Maggi', 'Grain', 427, 8, 63.5, 15.7, 3.6, 1.2, 6.8, 1028, 'g', 70, '1 packet (70 g)'],
    [['8901058030792'], 'Maggi Nutri-licious Veg Atta Noodles', 'Maggi', 'Grain', 404, 9.5, 62.5, 13, 5.5, 2.2, 5.5, 980, 'g', 72.5, '1 packet (72.5 g)'],
    [['8901725121129', '8901725121136'], 'Aashirvaad Shudh Chakki Atta', 'Aashirvaad', 'Grain', 369, 10.8, 77.4, 1.8, 11.1, 5.6, 0.4, 5, 'g', 30, '1 roti dry atta (30 g)'],
    [['8904043926315'], 'Tata Sampann Unpolished Moong Dal', 'Tata Sampann', 'Legume', 348, 24.5, 59.9, 1.2, 8.2, 2.5, 0.3, 18, 'g', 30, '1 dry portion (30 g)'],
    [['8904043926223'], 'Tata Sampann Unpolished Toor Dal', 'Tata Sampann', 'Legume', 343, 22.3, 62.8, 1.5, 9.1, 2.2, 0.3, 17, 'g', 30, '1 dry portion (30 g)'],
    [['8904043926117'], 'Tata Sampann Unpolished Urad Dal', 'Tata Sampann', 'Legume', 347, 23, 60, 1, 11.7, 1.5, 0.2, 25, 'g', 30, '1 dry portion (30 g)'],
    [['8901207051180', '8901207051166'], 'Dabur Pure Honey', 'Dabur', 'Condiment', 320, 0.3, 80, 0, 0, 78, 0, 4, 'g', 15, '1 tbsp (15 g)'],
    [['8901030492136', '8901030699085'], 'Kissan Fresh Tomato Ketchup', 'Kissan', 'Condiment', 133, 1, 31.1, 0.4, 0.5, 29.2, 0.1, 1100, 'g', 15, '1 tbsp (15 g)'],
    [['8901030992087'], 'Brooke Bond Red Label Tea (Dry)', 'Brooke Bond', 'Beverage', 100, 20, 4, 0, 0, 0, 0, 5, 'g', 2, '1 tsp tea leaves (2 g)'],

    // Biscuits, Namkeen, Snacks & Malt Drinks
    [['8901719134845', '8901719134852', '8901719121906', '8901719101038', '8901719101090'], 'Parle-G Original Glucose Biscuits', 'Parle', 'Snack', 448, 7, 78.4, 11.8, 0.7, 25.5, 6.2, 260, 'g', 45, '1 small pack (45 g)'],
    [['8901063162648', '8901063162464', '8901063162242'], 'Britannia Marie Gold Biscuits', 'Britannia', 'Snack', 445, 7.9, 79.5, 10.6, 2.2, 21.2, 5.1, 316, 'g', 25, '4 biscuits (25 g)'],
    [['8901063092884', '8901063151338', '8901063151499'], 'Britannia Good Day Cashew Cookies', 'Britannia', 'Snack', 512, 6.6, 67, 24, 2, 22, 11, 320, 'g', 28, '3 cookies (28 g)'],
    [['8901063142022', '8901063142855', '8901063136403'], 'Britannia NutriChoice Digestive Biscuits', 'Britannia', 'Snack', 475, 7.5, 66, 20, 6, 15, 9, 410, 'g', 30, '3 biscuits (30 g)'],
    [['8904004400083', '8904063200051'], "Haldiram's Bhujia Sev", "Haldiram's", 'Snack', 575, 12, 36, 43, 3.5, 1, 11.5, 788, 'g', 30, '1 handful (30 g)'],
    [['8901491100519', '8901491367219'], 'Kurkure Masala Munch', 'Kurkure', 'Snack', 545, 6, 56, 31, 2.5, 2, 10, 570, 'g', 30, '1 serving (30 g)'],
    [['8901491000789', '8901491001137', '8901491503020', '8901491502023'], "Lay's India's Magic Masala Chips", "Lay's", 'Snack', 555, 7.2, 51.2, 35.7, 3.5, 1, 14.5, 815, 'g', 28, '1 small pack (28 g)'],
    [['8906090572132'], 'Too Yumm! Karare Baked Munchy Masala', 'Too Yumm!', 'Snack', 448, 7.2, 69, 15.8, 3, 5.5, 5.5, 780, 'g', 30, '1 serving (30 g)'],
    [['8909106038714'], 'Horlicks Classic Malt Drink Mix', 'Horlicks', 'Beverage', 368, 11, 76, 2, 1.5, 13.5, 0.8, 390, 'g', 27, '3 tbsp (27 g)'],
    [['8901233020341'], 'Cadbury Bournvita Health Drink Mix', 'Cadbury', 'Beverage', 382, 7, 84, 2, 2.5, 37, 1.2, 210, 'g', 20, '2 tbsp (20 g)']
];

let indianBarcodeIndex: Map<string, FoodItem> | null = null;
let indianPackagedListCache: FoodItem[] | null = null;

function buildIndianPackagedFood(spec: IndianPackagedSpec, primaryCode: string): FoodItem {
    const [, name, brand, type, kcal, protein, carbs, fats, fiber, sugar, satFat, sodiumMg, unit, servingQty, servingLabel] = spec;
    const netCarbs = Math.round(Math.max(0, carbs - fiber) * 10) / 10;
    return {
        id: `in_bc_${primaryCode}`,
        name,
        brand,
        store: brand,
        type,
        cuisine: 'Indian',
        region: 'Indian',
        barcode: primaryCode,
        calories: kcal,
        protein,
        carbs,
        fats,
        fiber,
        sugar,
        saturatedFat: satFat,
        netCarbs,
        servingSize: 100,
        servingUnit: unit,
        servingQuantity: servingQty,
        servingLabel,
        source: 'Verified Indian FSSAI Catalog',
        sourceUrl: `https://in.openfoodfacts.org/product/${primaryCode}`,
        micros: sodiumMg > 0 ? { sodium: sodiumMg } : {},
        missingNutrition: false,
        hasName: true
    };
}

function getIndianBarcodeIndex(): Map<string, FoodItem> {
    if (!indianBarcodeIndex) {
        indianBarcodeIndex = new Map<string, FoodItem>();
        indianPackagedListCache = [];
        for (const spec of INDIAN_PACKAGED_SPECS) {
            const primary = buildIndianPackagedFood(spec, spec[0][0]);
            indianPackagedListCache.push(primary);
            for (const code of spec[0]) {
                indianBarcodeIndex.set(code, code === spec[0][0] ? primary : buildIndianPackagedFood(spec, code));
            }
        }
    }
    return indianBarcodeIndex;
}

function lookupBuiltinIndianBarcode(candidates: string[]): FoodItem | null {
    const idx = getIndianBarcodeIndex();
    for (const code of candidates) {
        const hit =
            idx.get(code) ||
            (code.length === 14 && code.startsWith('0') ? idx.get(code.slice(1)) : undefined);
        if (hit) return { ...hit, micros: { ...(hit.micros || {}) } };
    }
    return null;
}

const INDIAN_PACKAGED_BRAND_TRIGGER_RE =
    /\b(amul|maggi|maggie|parle|parle[\s-]*g|britannia|haldiram|haldirams|saffola|kurkure|lays|lay's|mother\s+dairy|milky\s+mist|epigamia|whole\s+truth|pintola|yogabar|yoga\s+bar|muscleblaze|muscle\s+blaze|aashirvaad|aashirwad|tata\s+sampann|sampann|id\s+fresh|id\s+batter|mtr|horlicks|bournvita|cadbury|dabur|kissan|brooke\s+bond|red\s+label|independence|too\s+yumm|too\s+yum|karare|marie\s+gold|good\s*day|nutrichoice|nutri\s+choice|taaza|masti\s+dahi|bhujia|masala\s+oats|protein\s+lassi|protein\s+muesli|protein\s+oats)\b/i;

function searchBuiltinIndianPackaged(query: string, limit: number = 15): FoodItem[] {
    const raw = String(query || '').trim();
    if (!raw) return [];
    const idx = getIndianBarcodeIndex();
    const digits = raw.replace(/\D/g, '');
    if (digits.length >= 6) {
        const exact = lookupBuiltinIndianBarcode(barcodeCandidates(digits));
        if (exact) return [exact];
        const partialHits: FoodItem[] = [];
        for (const [code, food] of idx.entries()) {
            if (code.includes(digits)) {
                partialHits.push({ ...food, micros: { ...(food.micros || {}) } });
                if (partialHits.length >= limit) break;
            }
        }
        return partialHits;
    }
    if (!INDIAN_PACKAGED_BRAND_TRIGGER_RE.test(raw)) return [];
    const list = indianPackagedListCache || [];
    const words = raw
        .toLowerCase()
        .replace(/['’]/g, '')
        .split(/[^a-z0-9]+/)
        .filter(w => w.length >= 2);
    const scored: { food: FoodItem; score: number }[] = [];
    for (const food of list) {
        const hay = `${food.name} ${food.brand || ''} ${food.barcode || ''}`
            .toLowerCase()
            .replace(/['’]/g, '');
        let hits = 0;
        for (const w of words) {
            if (hay.includes(w) || (w === 'maggie' && hay.includes('maggi')) || (w === 'aashirwad' && hay.includes('aashirvaad'))) {
                hits++;
            }
        }
        if (hits > 0 && (hits === words.length || hits >= Math.max(1, words.length - 1))) {
            const brandMatch = (food.brand || '').toLowerCase().replace(/['’]/g, '');
            const score = hits * 50 + (brandMatch && words.some(w => brandMatch.includes(w)) ? 25 : 0);
            scored.push({ food, score });
        }
    }
    scored.sort((a, b) => b.score - a.score || a.food.name.length - b.food.name.length);
    return scored.slice(0, limit).map(x => ({ ...x.food, micros: { ...(x.food.micros || {}) } }));
}

// ============================================================================
// Exact Barcode Product Lookup (Custom -> Indian Catalog -> OFF -> USDA -> Cache)
// ============================================================================

const OFF_PRODUCT_FIELDS: string =
    'code,product_name,product_name_en,product_name_hi,abbreviated_product_name,generic_name,generic_name_en,brands,nutriments,serving_size,serving_quantity,serving_quantity_unit,product_quantity_unit,image_front_small_url,image_small_url,quantity,countries_tags';

async function lookupUsdaBarcode(
    rawCode: string,
    fetchImpl: BarcodeFetchFn
): Promise<FoodItem | null> {
    const spellings: string[] = usdaGtinSpellings(rawCode);
    const wanted: Set<string> = new Set(spellings.map((c: string): string => c.replace(/^0+/, '')));
    const url: string = `https://api.nal.usda.gov/fdc/v1/foods/search?api_key=${encodeURIComponent(getUsdaKey({ allowDemo: true }))}&dataType=Branded&requireAllWords=false&pageSize=10&query=${encodeURIComponent(spellings.join(' '))}`;
    const res = await fetchImpl(url, { headers: { Accept: 'application/json' } });
    if (res.status === 429) throw new Error('USDA lookup limit reached');
    if (!res.ok) throw new Error(`USDA error ${res.status}`);
    const data: { foods?: Record<string, any>[] } = await res.json();
    const hit: Record<string, any> | undefined = (data.foods || []).find(
        (f: Record<string, any>): boolean =>
            Boolean(
                f.gtinUpc &&
                    wanted.has(
                        String(f.gtinUpc)
                            .replace(/\D/g, '')
                            .replace(/^0+/, '')
                    )
            )
    );
    return hit ? foodFromUsdaBranded(hit, cleanBarcode(rawCode)) : null;
}

async function fetchOffProductByCode(
    code: string,
    host: 'in' | 'world',
    fetchImpl: BarcodeFetchFn
): Promise<{ status: number; ok: boolean; json(): Promise<any> }> {
    return fetchImpl(
        `https://${host}.openfoodfacts.org/api/v2/product/${code}.json?fields=${OFF_PRODUCT_FIELDS}`,
        { headers: { Accept: 'application/json' } }
    );
}

async function lookupBarcode(
    rawCode: string,
    {
        fetchImpl = (u: string, o?: RequestInit) => fetchWithTimeout(u, o, 10000)
    }: { fetchImpl?: BarcodeFetchFn } = {}
): Promise<BarcodeLookupResult> {
    const candidates: string[] = barcodeCandidates(rawCode);
    const custom: FoodItem | undefined = (appState.customPacks || []).find(
        (f: FoodItem): boolean => Boolean(f.barcode && candidates.includes(cleanBarcode(f.barcode)))
    );
    if (custom) {
        return { status: 'found', food: { ...custom, type: 'Custom Import' }, source: 'custom' };
    }

    // Instant 0ms offline lookup for verified GS1 India 890 packaged staples
    const builtinIndian: FoodItem | null = lookupBuiltinIndianBarcode(candidates);
    if (builtinIndian) {
        return {
            status: 'found',
            food: builtinIndian,
            code: builtinIndian.barcode || candidates[0],
            source: 'indian_catalog'
        };
    }

    let networkError: unknown = null;
    let partial: { food: FoodItem; code: string } | null = null;

    for (const code of candidates) {
        const indianCode = isIndianBarcode(code);
        const hosts: readonly ('in' | 'world')[] = indianCode ? ['in', 'world'] : ['world'];
        for (let hi = 0; hi < hosts.length; hi++) {
            const host = hosts[hi];
            try {
                const res = await fetchOffProductByCode(code, host, fetchImpl);
                if (res.status === 404) {
                    networkError = null;
                    break; // OFF India and World share the same product store; 404 on in.openfoodfacts is authoritative
                }
                if (!res.ok) throw new Error(`Open Food Facts error ${res.status}`);
                const data: { status?: number; product?: Record<string, any> } = await res.json();
                networkError = null;
                if (data && data.status === 1 && data.product) {
                    const food: FoodItem = foodFromOpenFoodFactsProduct(data.product, code);
                    if (!food.missingNutrition) {
                        return { status: 'found', food, code, source: indianCode ? 'off_india' : 'off' };
                    }
                    partial = partial || { food, code };
                }
                break;
            } catch (err: unknown) {
                networkError = err;
                // If in.openfoodfacts.org failed transiently, fall back to world.openfoodfacts.org
            }
        }
    }

    let usdaError: unknown = null;
    try {
        const food: FoodItem | null = await lookupUsdaBarcode(rawCode, fetchImpl);
        if (food) return { status: 'found', food, code: food.barcode, source: 'usda' };
    } catch (err: unknown) {
        usdaError = err;
    }

    for (const code of candidates) {
        const cached: FoodItem | undefined = appState.barcodeCache?.[code];
        if (cached) return { status: 'found', food: { ...cached }, code, fromCache: true };
    }

    if (partial) return { status: 'no_nutrition', food: partial.food, code: partial.code };
    if (networkError) {
        return {
            status: 'error',
            code: candidates[0],
            message:
                typeof navigator !== 'undefined' && navigator.onLine === false
                    ? 'You are offline.'
                    : 'Could not reach Open Food Facts.'
        };
    }
    return { status: 'not_found', code: candidates[0], usdaSkipped: Boolean(usdaError) };
}

// ============================================================================
// Barcode Decoders (Native BarcodeDetector -> ZXing-C++ Wasm -> ZXing JS)
// ============================================================================

const scriptPromises: Record<string, Promise<any>> = {};

function loadScriptGlobal<T = any>(url: string, globalName: string): Promise<T> {
    const win = window as unknown as Record<string, any>;
    if (win[globalName]) return Promise.resolve(win[globalName] as T);
    if (!scriptPromises[url]) {
        scriptPromises[url] = new Promise<T>(
            (resolve: (val: T) => void, reject: (err: Error) => void): void => {
                const script: HTMLScriptElement = document.createElement('script');
                script.src = url;
                script.async = true;
                script.crossOrigin = 'anonymous';
                script.onload = (): void => {
                    if (win[globalName]) resolve(win[globalName] as T);
                    else reject(new Error('Barcode library failed to load.'));
                };
                script.onerror = (): void => {
                    delete scriptPromises[url];
                    reject(new Error('Could not download the barcode reader. Check your connection.'));
                };
                document.head.appendChild(script);
            }
        );
    }
    return scriptPromises[url] as Promise<T>;
}

function loadZXing(): Promise<any> {
    return loadScriptGlobal(ZXING_URL, 'ZXing');
}

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    return Promise.race([
        promise,
        new Promise<never>((_resolve, reject: (err: Error) => void): void => {
            timer = setTimeout((): void => reject(new Error(message)), ms);
        })
    ]).finally((): void => {
        if (timer !== undefined) clearTimeout(timer);
    });
}

function wrapDetector(
    kind: 'native' | 'wasm',
    detector: BarcodeDetectorInstance
): BarcodeDecoderAdapter {
    return {
        kind,
        async detect(
            source: HTMLVideoElement | HTMLCanvasElement
        ): Promise<{ text: string; format: string }[]> {
            const found = await detector.detect(source);
            return found.map(b => ({ text: b.rawValue, format: b.format }));
        }
    };
}

async function createNativeDecoder(): Promise<BarcodeDecoderAdapter | null> {
    if (
        typeof window === 'undefined' ||
        !('BarcodeDetector' in window) ||
        !window.BarcodeDetector ||
        window.BarcodeDetector === window.BarcodeDetectionAPI?.BarcodeDetector
    ) {
        return null;
    }
    try {
        const supported: string[] = await window.BarcodeDetector.getSupportedFormats();
        const formats: string[] = RETAIL_FORMATS.filter((f: string): boolean => supported.includes(f));
        if (formats.length < 2) return null;
        return wrapDetector('native', new window.BarcodeDetector({ formats }));
    } catch (e: unknown) {
        console.warn('Native BarcodeDetector unavailable.', e);
        return null;
    }
}

async function createWasmDecoder(): Promise<BarcodeDecoderAdapter | null> {
    if (typeof WebAssembly === 'undefined') return null;
    try {
        const api: BarcodeDetectionAPIGlobal = await loadScriptGlobal<BarcodeDetectionAPIGlobal>(
            BARCODE_WASM_URL,
            'BarcodeDetectionAPI'
        );
        const detector: BarcodeDetectorInstance = new api.BarcodeDetector({ formats: RETAIL_FORMATS });
        // Warm up: downloads and compiles the .wasm now, so a failure falls back
        // to the JavaScript decoder instead of silently scanning nothing.
        const probe: HTMLCanvasElement = document.createElement('canvas');
        probe.width = probe.height = 8;
        const ctx: CanvasRenderingContext2D | null = probe.getContext('2d');
        if (ctx) ctx.fillRect(0, 0, 8, 8);
        await withTimeout(detector.detect(probe), 20000, 'Barcode reader took too long to load.');
        return wrapDetector('wasm', detector);
    } catch (e: unknown) {
        console.warn('WebAssembly barcode reader unavailable, using ZXing JS.', e);
        return null;
    }
}

async function createZXingDecoder(): Promise<BarcodeDecoderAdapter> {
    const ZX: any = await loadZXing();
    const hints = new Map<any, any>();
    hints.set(ZX.DecodeHintType.POSSIBLE_FORMATS, [
        ZX.BarcodeFormat.EAN_13,
        ZX.BarcodeFormat.EAN_8,
        ZX.BarcodeFormat.UPC_A,
        ZX.BarcodeFormat.UPC_E
    ]);
    hints.set(ZX.DecodeHintType.TRY_HARDER, true);
    const reader = new ZX.MultiFormatReader();
    reader.setHints(hints);
    const formatName = (f: unknown): string => String(ZX.BarcodeFormat[f as any] || f).toLowerCase();
    return {
        kind: 'zxing',
        canvasOnly: true,
        async detect(
            canvas: HTMLVideoElement | HTMLCanvasElement
        ): Promise<{ text: string; format: string }[]> {
            try {
                const source = new ZX.HTMLCanvasElementLuminanceSource(canvas);
                const result = reader.decodeWithState(new ZX.BinaryBitmap(new ZX.HybridBinarizer(source)));
                return [{ text: result.getText(), format: formatName(result.getBarcodeFormat()) }];
            } catch (_e: unknown) {
                return [];
            } finally {
                reader.reset();
            }
        }
    };
}

async function createBarcodeDecoder(): Promise<BarcodeDecoderAdapter> {
    return (await createNativeDecoder()) || (await createWasmDecoder()) || (await createZXingDecoder());
}

// ============================================================================
// Scanner Modal, Camera & Multi-Lens Controller
// ============================================================================

function setScannerStatus(text: string, state: string = 'idle', hint: string | null = null): void {
    const statusText = domEl('scanner-status-text');
    const statusBox = domEl('scanner-status');
    if (statusText) statusText.innerText = text;
    if (statusBox) statusBox.className = `scan-status ${state}`;
    if (hint !== null) {
        const hintEl = domEl('scanner-hint');
        if (hintEl) hintEl.innerText = hint;
    }
}

function setScannerResult(html: string): void {
    const box = domEl('scanner-result');
    if (!box) return;
    box.innerHTML = html || '';
    box.classList.toggle('hidden', !html);
}

function openScannerModal(meal?: string): void {
    if (meal && MEAL_KEYS.includes(meal as MealSlot)) {
        currentSearchMealSlot = meal as MealSlot;
    }
    showOverlay('modal-scanner');
    const form = domEl('manual-barcode-form');
    const input = domEl('manual-barcode-input');
    const actions = domEl('scanner-actions');
    if (form) form.classList.add('hidden');
    if (input) input.value = '';
    if (actions) actions.classList.remove('hidden');
    setScannerResult('');
    scanner.batchCount = 0;
    labelCapture = null;
    batchPending = null;
    updateBatchUI();
    void startScannerCamera();
}

function closeScannerModal(): void {
    stopScannerCamera();
    hideOverlay('modal-scanner');
    labelCapture = null;
    batchPending = null;
    if (scanner.batch && scanner.batchCount) {
        const mealLabel = MEAL_LABELS[currentSearchMealSlot] || 'diary';
        showToast(
            `Added ${scanner.batchCount} item${scanner.batchCount === 1 ? '' : 's'} to ${mealLabel.toLowerCase()}.`
        );
    }
    scanner.batchCount = 0;
}

function toggleBatchMode(on: boolean = !scanner.batch): void {
    scanner.batch = Boolean(on);
    updateBatchUI();
    if (scanner.running) {
        setScannerStatus('Point at a barcode', 'live', scanner.batch ? batchHint() : SCAN_HINT);
    }
}

function batchHint(): string {
    const mealLabel = MEAL_LABELS[currentSearchMealSlot] || 'your meal';
    return `Each product you add goes to ${mealLabel}. The camera stays on for the next one.`;
}

function updateBatchUI(): void {
    const toggle = domEl('scanner-batch');
    if (toggle) toggle.checked = scanner.batch;
    const titleEl = domEl('scanner-title');
    if (titleEl) {
        titleEl.innerText = scanner.batch
            ? scanner.batchCount
                ? `${scanner.batchCount} added`
                : 'Batch scan'
            : 'Scan barcode';
    }
}

function pauseScanning(): void {
    scanner.running = false;
    if (scanner.timer !== null) {
        clearTimeout(scanner.timer as ReturnType<typeof setTimeout>);
        scanner.timer = null;
    }
}

function stopScannerCamera(): void {
    scanner.session++;
    scanner.running = false;
    scanner.busy = false;
    scanner.reads = [];
    if (scanner.timer !== null) {
        clearTimeout(scanner.timer as ReturnType<typeof setTimeout>);
        scanner.timer = null;
    }
    if (scanner.stream) {
        scanner.stream.getTracks().forEach((t: MediaStreamTrack): void => t.stop());
    }
    scanner.stream = null;
    scanner.track = null;
    scanner.torchOn = false;
    const video = byId<HTMLVideoElement>('scanner-video');
    if (video) {
        try {
            if (typeof video.pause === 'function') video.pause();
        } catch (_e: unknown) {}
        video.srcObject = null;
    }
    for (const id of ['scanner-torch', 'scanner-switch', 'scanner-zoom']) {
        const btn = domEl(id);
        if (btn) btn.classList.add('hidden');
    }
}

function cameraErrorMessage(err: unknown): string {
    const errName: string | undefined =
        err && typeof err === 'object' && 'name' in err ? String((err as { name?: unknown }).name) : undefined;
    switch (errName) {
        case 'NotAllowedError':
        case 'SecurityError':
            return 'Camera access is blocked. Allow the camera for this site in your browser settings, or use "From photo" / "Type number".';
        case 'NotFoundError':
        case 'OverconstrainedError':
            return 'No camera was found on this device. Use "From photo" or "Type number".';
        case 'NotReadableError':
        case 'AbortError':
            return 'The camera is busy in another app. Close it and try again.';
        default:
            return 'The camera could not start. Use "From photo" or "Type number".';
    }
}

async function startScannerCamera(): Promise<void> {
    stopScannerCamera();
    const session: number = scanner.session;
    const windowEl = domEl('scanner-window');
    if (windowEl) windowEl.classList.remove('is-found', 'is-paused');

    if (typeof window !== 'undefined' && 'isSecureContext' in window && !window.isSecureContext) {
        setScannerStatus(
            'Camera needs a secure (https) page',
            'error',
            'Open MacroFlow over https or on localhost, or use the options below.'
        );
        if (windowEl) windowEl.classList.add('is-paused');
        return;
    }
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setScannerStatus(
            'Live scanning is not supported here',
            'error',
            'This browser has no camera access. Use "From photo" or "Type number".'
        );
        if (windowEl) windowEl.classList.add('is-paused');
        return;
    }

    setScannerStatus('Starting camera…', 'busy', 'Allow camera access if your browser asks.');
    try {
        const decoderPromise: Promise<BarcodeDecoderAdapter> = scanner.decoder
            ? Promise.resolve(scanner.decoder)
            : createBarcodeDecoder();
        const preferredId: string | null = safeStorageGet(CAMERA_PREF_KEY);

        const size: MediaTrackConstraints = { width: { ideal: 1920 }, height: { ideal: 1080 } };
        let stream: MediaStream;
        try {
            stream = await navigator.mediaDevices.getUserMedia({
                audio: false,
                video: preferredId
                    ? { deviceId: { exact: preferredId }, ...size }
                    : { facingMode: { ideal: 'environment' }, ...size }
            });
        } catch (err: unknown) {
            const errName: string =
                err && typeof err === 'object' && 'name' in err
                    ? String((err as { name?: unknown }).name)
                    : '';
            if ((errName === 'OverconstrainedError' || errName === 'NotFoundError') && preferredId) {
                safeStorageRemove(CAMERA_PREF_KEY);
                stream = await navigator.mediaDevices.getUserMedia({
                    audio: false,
                    video: { facingMode: { ideal: 'environment' }, ...size }
                });
            } else if (errName === 'OverconstrainedError') {
                stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
            } else {
                throw err;
            }
        }

        if (session !== scanner.session) {
            stream.getTracks().forEach((t: MediaStreamTrack): void => t.stop());
            return;
        }
        scanner.stream = stream;
        scanner.track = stream.getVideoTracks()[0] || null;

        const video = byId<HTMLVideoElement>('scanner-video');
        if (video) {
            video.srcObject = stream;
            if (typeof video.play === 'function') {
                await video.play().catch((): void => {});
            }
        }

        if (scanner.track && typeof scanner.track.applyConstraints === 'function') {
            scanner.track
                .applyConstraints({ advanced: [{ focusMode: 'continuous' }] } as MediaTrackConstraints)
                .catch((): void => {});
        }
        const caps: MediaTrackCapabilities =
            scanner.track && typeof scanner.track.getCapabilities === 'function'
                ? (scanner.track.getCapabilities() as MediaTrackCapabilities)
                : {};
        const torchBtn = domEl('scanner-torch');
        if (torchBtn) torchBtn.classList.toggle('hidden', !Boolean(caps && caps.torch));
        setupZoom(caps);

        navigator.mediaDevices
            .enumerateDevices?.()
            .then((list: MediaDeviceInfo[]): void => {
                scanner.devices = list.filter((d: MediaDeviceInfo): boolean => d.kind === 'videoinput');
                if (session !== scanner.session) return;
                const switchBtn = domEl('scanner-switch');
                if (switchBtn) switchBtn.classList.toggle('hidden', scanner.devices.length < 2);
                // iPhone Pro models: the multi-lens camera switches to the macro lens for
                // close-ups, where the default wide lens can't focus. Chosen once; the
                // switch-camera button still overrides it.
                const lens: MediaDeviceInfo | null =
                    !preferredId && !scanner.autoLensDone && isAppleMobile()
                        ? pickIosCloseUpCamera(scanner.devices)
                        : null;
                scanner.autoLensDone = true;
                const current: string | undefined =
                    scanner.track && typeof scanner.track.getSettings === 'function'
                        ? scanner.track.getSettings().deviceId
                        : undefined;
                if (lens && lens.deviceId && lens.deviceId !== current) {
                    safeStorageSet(CAMERA_PREF_KEY, lens.deviceId);
                    void startScannerCamera();
                }
            })
            .catch((): void => {});

        scanner.decoder = await decoderPromise;
        if (session !== scanner.session) return;
        scanner.running = true;
        scanner.startedAt = Date.now();
        scanner.hinted = false;
        setScannerStatus('Point at a barcode', 'live', scanner.batch ? batchHint() : SCAN_HINT);
        scheduleScanFrame(session);
    } catch (err: unknown) {
        if (session !== scanner.session || scanner.lastMiss || labelCapture) return;
        console.warn('Scanner start failed:', err);
        stopScannerCamera();
        if (windowEl) windowEl.classList.add('is-paused');
        const errObj = err as { message?: string; name?: string } | null;
        setScannerStatus(
            'Camera unavailable',
            'error',
            errObj && errObj.message && !errObj.name ? errObj.message : cameraErrorMessage(err)
        );
    }
}

function scheduleScanFrame(session: number): void {
    if (!scanner.running || session !== scanner.session) return;
    const kind = scanner.decoder?.kind;
    const delay: number = kind === 'native' ? 90 : kind === 'wasm' ? 100 : 140;
    scanner.timer = setTimeout((): void => {
        void scanFrame(session);
    }, delay);
}

function grabScanRegion(
    video: HTMLVideoElement,
    mode: string = 'window'
): HTMLCanvasElement | null {
    const vw: number = video.videoWidth;
    const vh: number = video.videoHeight;
    if (!vw || !vh) return null;
    const rect: DOMRect = video.getBoundingClientRect();
    const winEl = byId('scanner-window');
    if (!winEl) return null;
    const win: DOMRect = winEl.getBoundingClientRect();
    const scale: number = Math.max(rect.width / vw, rect.height / vh);
    const offX: number = (rect.width - vw * scale) / 2;
    const offY: number = (rect.height - vh * scale) / 2;
    let sx: number = (win.left - rect.left - offX) / scale;
    let sy: number = (win.top - rect.top - offY) / scale;
    let sw: number = win.width / scale;
    let sh: number = win.height / scale;
    // Generous margin: the barcode often overhangs the guide.
    sx -= sw * 0.1;
    sw *= 1.2;
    sy -= sh * 0.25;
    sh *= 1.5;
    sx = Math.max(0, sx);
    sy = Math.max(0, sy);
    sw = Math.min(vw - sx, sw);
    sh = Math.min(vh - sy, sh);
    if (mode === 'band') {
        sx = 0;
        sw = vw;
        sy = Math.max(0, sy - sh * 0.25);
        sh = Math.min(vh - sy, sh * 1.5);
    }
    if (mode === 'full') {
        sx = 0;
        sy = 0;
        sw = vw;
        sh = vh;
    }
    if (sw < 40 || sh < 20) {
        sx = 0;
        sy = 0;
        sw = vw;
        sh = vh;
    }
    const outScale: number = Math.min(1, 1280 / Math.max(sw, mode === 'full' ? sh : 0));
    if (!scanner.canvas) scanner.canvas = document.createElement('canvas');
    const canvas: HTMLCanvasElement = scanner.canvas;
    canvas.width = Math.round(sw * outScale);
    canvas.height = Math.round(sh * outScale);
    const ctx: CanvasRenderingContext2D | null = canvas.getContext('2d', {
        willReadFrequently: true
    });
    if (!ctx) return null;
    ctx.drawImage(video, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    return canvas;
}

async function scanFrame(session: number): Promise<void> {
    if (!scanner.running || session !== scanner.session || scanner.busy || !scanner.decoder) return;
    const video = byId<HTMLVideoElement>('scanner-video');
    if (!video || video.readyState < 2) {
        scheduleScanFrame(session);
        return;
    }
    scanner.busy = true;
    try {
        scanner.frames++;
        // Cycle through the guide region, a full-width band and the whole frame,
        // so codes that overhang the guide or sit off-centre are still found.
        const modes: readonly string[] = ['window', 'band', 'full'];
        const mode: string = modes[scanner.frames % 3];
        const source: HTMLVideoElement | HTMLCanvasElement | null =
            mode === 'full' && !scanner.decoder.canvasOnly ? video : grabScanRegion(video, mode);
        const results: { text: string; format: string }[] = source
            ? await scanner.decoder.detect(source)
            : [];
        if (session !== scanner.session) return;
        for (const r of results) {
            if (registerScanRead(r.text, r.format)) return;
        }
        if (!scanner.hinted && Date.now() - (scanner.startedAt || 0) > 7000) {
            scanner.hinted = true;
            const extras: string[] = [];
            const torchBtn = domEl('scanner-torch');
            const switchBtn = domEl('scanner-switch');
            if (torchBtn && !torchBtn.classList.contains('hidden')) extras.push('turn on the light');
            if (switchBtn && !switchBtn.classList.contains('hidden')) extras.push('try another camera');
            setScannerStatus(
                'Still looking…',
                'live',
                `If the bars look blurry, move the phone back a little so it can focus${extras.length ? `, ${extras.join(' or ')}` : ''}. Or let AI read the printed numbers.`
            );
            offerAiDigits('camera');
        }
    } catch (err: unknown) {
        console.warn('Frame decode failed:', err);
    } finally {
        scanner.busy = false;
    }
    scheduleScanFrame(session);
}

function registerScanRead(text: string, format: string = ''): boolean {
    const code: string = cleanBarcode(text);
    if (!isAcceptableBarcode(code, format)) return false;
    const now: number = Date.now();
    if (code === scanner.ignoreCode && now < scanner.ignoreUntil) return false;
    scanner.reads = scanner.reads.filter(
        (r: { code: string; at: number }): boolean => now - r.at < SCAN_WINDOW_MS
    );
    scanner.reads.push({ code, at: now });
    const hits: number = scanner.reads.filter(
        (r: { code: string; at: number }): boolean => r.code === code
    ).length;
    if (hits < SCAN_CONFIRMATIONS) {
        setScannerStatus('Hold steady…', 'live');
        return false;
    }
    scanner.running = false;
    void onBarcodeScanSuccess(code);
    return true;
}

async function onBarcodeScanSuccess(decodedText: string): Promise<void> {
    const code: string = cleanBarcode(decodedText);
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(60);
    }
    if (scanner.batch && scanner.stream) pauseScanning();
    else stopScannerCamera();
    const windowEl = domEl('scanner-window');
    if (windowEl) windowEl.classList.add('is-found', 'is-paused');
    await handleScannedCode(code);
}

async function handleScannedCode(code: string): Promise<void> {
    const session: number = scanner.session;
    const manualForm = domEl('manual-barcode-form');
    if (manualForm) manualForm.classList.add('hidden');
    setScannerResult('');
    setScannerStatus(`Found ${formatBarcode(code)}`, 'busy', 'Looking up the product…');
    const result: BarcodeLookupResult = await lookupBarcode(code);
    if (session !== scanner.session || !isOverlayOpen('modal-scanner')) return;

    if (result.status === 'found' && result.food) {
        if (scanner.batch) {
            showBatchCard(result.food, result.code || code, Boolean(result.fromCache));
            return;
        }
        closeScannerModal();
        openFoodReview(result.food, {
            meal: currentSearchMealSlot,
            closeSearchOnAdd: true,
            note: result.fromCache
                ? 'Offline — showing the copy saved when you last scanned this product.'
                : '',
            noteKind: 'info'
        });
        return;
    }
    scanner.lastMiss = { result, code };
    renderMissPanel();
}

// ============================================================================
// Unknown Product Panel, Batch Scanning & Custom Food Handoff
// ============================================================================

function findClosestIndianMatchesForMiss(
    result: BarcodeLookupResult,
    code: string
): FoodItem[] {
    const rawName: string = String(result.food?.hasName ? result.food.name : '').trim();
    if (!rawName) return [];
    const brandRaw: string = String(result.food?.brand || '').trim();
    let cleaned: string = rawName;
    if (brandRaw) {
        const escapedBrand: string = brandRaw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        cleaned = cleaned.replace(new RegExp(`\\b${escapedBrand}\\b`, 'gi'), ' ');
    }
    cleaned = cleaned
        .replace(
            /\b(tata\s+sampann|mtr|haldiram'?s?|mother\s+dairy|gits|id\s+fresh|unpolished|ready\s+to\s+eat|instant|original|classic|pure|organic|natural|premium|fresh|homestyle|pack|pouch|jar|tin|box|bottle|mix|100%)\b/gi,
            ' '
        )
        .replace(/\([^)]*\)/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    const query: string = cleaned.length >= 3 ? cleaned : rawName;
    const indianBarcode: boolean =
        isIndianBarcode(result.code || code) || result.food?.region === 'Indian';
    let hits: FoodItem[] = indianBarcode
        ? searchStaplesByCuisine(query, 'Indian', 3)
        : [];
    if (!hits.length && query !== rawName && indianBarcode) {
        hits = searchStaplesByCuisine(rawName, 'Indian', 3);
    }
    if (!hits.length) {
        hits = rustWasm.searchStaples(query, 3);
    }
    return hits.slice(0, 3);
}

function pickScannerSuggestion(index: number): void {
    const food: FoodItem | undefined = scannerMissSuggestions[index];
    if (!food) return;
    if (scanner.batch) {
        showBatchCard(food, food.barcode || scanner.lastMiss?.code || '');
        return;
    }
    closeScannerModal();
    openFoodReview(food, {
        meal: currentSearchMealSlot,
        closeSearchOnAdd: true,
        note: 'Matched from built-in verified foods — check the portion before logging.',
        noteKind: 'info'
    });
}

function openIndianBrowseFromScanner(): void {
    const meal: MealSlot = currentSearchMealSlot;
    closeScannerModal();
    if (!isOverlayOpen('modal-food-search')) {
        openFoodSearchModal(meal);
    }
    setSearchCuisineFilter('Indian');
}

function startDirectLabelScan(): void {
    scanner.lastMiss = null;
    startLabelCapture();
}

function scanMealPhotoFromScanner(): void {
    const meal: MealSlot = currentSearchMealSlot;
    closeScannerModal();
    triggerVisionUpload(meal);
}

function renderMissPanel(): void {
    if (!scanner.lastMiss) return;
    const { result, code } = scanner.lastMiss;
    const resolvedCode: string = result.code || code;
    const pretty: string = escapeHTML(formatBarcode(resolvedCode));
    const looksFssai: boolean = isLikelyFssaiLicense(resolvedCode);
    const isIndianCode: boolean =
        isIndianBarcode(resolvedCode) || result.food?.region === 'Indian';

    scannerMissSuggestions = findClosestIndianMatchesForMiss(result, code);

    if (looksFssai && result.status === 'not_found') {
        setScannerStatus(
            'Looks like an FSSAI license number',
            'error',
            `${pretty} matches India's 14-digit FSSAI Lic. No. format, not a retail barcode. Scan or type the 13-digit 890… code under the black-and-white bars.`
        );
    } else if (result.status === 'no_nutrition' && result.food) {
        setScannerStatus(
            'No nutrition facts for this product',
            'error',
            `${result.food.name} (${pretty}) is in Open Food Facts without macros yet.${scannerMissSuggestions.length ? ' Pick a closest verified match below, or snap the FSSAI nutrition label.' : " Snap the nutrition label and it's saved for next time."}`
        );
    } else if (result.status === 'not_found') {
        setScannerStatus(
            'Product not found',
            'error',
            `${pretty} isn't in Open Food Facts${result.usdaSkipped ? '' : ' or USDA'}. Snap the ${isIndianCode ? 'FSSAI ' : ''}nutrition label to save it to My foods — it will scan instantly next time.`
        );
    } else {
        setScannerStatus(
            'Lookup failed',
            'error',
            `${result.message || ''} The barcode ${pretty} was read correctly — try again when you are online.`
        );
    }

    const suggestionsHtml: string = scannerMissSuggestions.length
        ? `<div class="scan-suggestions">
            <p class="tiny muted font-semibold">Closest verified matches</p>
            ${scannerMissSuggestions
                .map((f: FoodItem, idx: number): string => {
                    const p: FoodItem = defaultPortionFood(f);
                    return `<button type="button" class="scan-sug-row" onclick="pickScannerSuggestion(${idx})">
                        <span class="min-w-0 flex-1 text-left"><b>${escapeHTML(f.name)}</b><br><span class="tiny muted">${escapeHTML(portionDescription(f))} · P ${p.protein}g</span></span>
                        <span class="tiny num font-semibold">${Math.round(p.calories)} kcal</span>
                    </button>`;
                })
                .join('')}
           </div>`
        : '';

    const offline: boolean = result.status === 'error';
    const indianBrowseBtn: string = isIndianCode
        ? `<button type="button" class="btn btn-soft btn-block" onclick="openIndianBrowseFromScanner()">${svgIcon('magnifying-glass')}<span>Browse 186 Indian foods</span></button>`
        : '';

    setScannerResult(`
        <div class="grid gap-2">
            ${suggestionsHtml}
            ${offline ? '' : `<button type="button" class="btn btn-primary btn-block" onclick="startLabelCapture()">${svgIcon('wand-magic-sparkles')}<span>Snap ${isIndianCode ? 'FSSAI ' : ''}nutrition label (AI)</span></button>`}
            ${indianBrowseBtn}
            <div class="grid grid-cols-2 gap-2">
                <button type="button" class="btn btn-soft" onclick="createFoodFromScan()">${svgIcon('pen')}<span>Type it in</span></button>
                <button type="button" class="btn btn-soft" onclick="scanAgainAfterMiss()">${svgIcon('rotate-right')}<span>Scan again</span></button>
            </div>
        </div>`);
    const actionsEl = domEl('scanner-actions');
    const manualForm = domEl('manual-barcode-form');
    if (actionsEl) actionsEl.classList.add('hidden');
    if (manualForm) manualForm.classList.add('hidden');
}

function scanAgainAfterMiss(): void {
    const miss = scanner.lastMiss;
    if (miss && miss.result.status !== 'error') {
        scanner.ignoreCode = cleanBarcode(miss.result.code || miss.code);
        scanner.ignoreUntil = Date.now() + BATCH_IGNORE_MS;
    }
    resumeScanning();
}

function missPrefill(): ScannerCustomFoodPrefill {
    const miss = scanner.lastMiss;
    const result: Partial<BarcodeLookupResult> = miss ? miss.result : {};
    const code: string = miss ? miss.code : '';
    return {
        barcode: result.code || code,
        name: result.food?.hasName ? result.food.name : '',
        brand: result.food?.brand || '',
        meal: currentSearchMealSlot
    };
}

function createFoodFromScan(): void {
    openCreateFoodFromScanner(missPrefill());
}

function openCreateFoodFromScanner(prefill: ScannerCustomFoodPrefill): void {
    if (scanner.batch) {
        if (scanner.lastMiss) renderMissPanel();
        openCustomFoodModal({
            ...prefill,
            onSaved: (food: FoodItem): void =>
                showBatchCard({ ...food }, food.barcode || prefill.barcode || '')
        });
    } else {
        closeScannerModal();
        openCustomFoodModal(prefill);
    }
}

function resumeScanning(): void {
    setScannerResult('');
    labelCapture = null;
    batchPending = null;
    const actionsEl = domEl('scanner-actions');
    const manualForm = domEl('manual-barcode-form');
    if (actionsEl) actionsEl.classList.remove('hidden');
    if (manualForm) manualForm.classList.add('hidden');
    if (!scanner.stream) {
        void startScannerCamera();
        return;
    }
    const windowEl = domEl('scanner-window');
    if (windowEl) windowEl.classList.remove('is-found', 'is-paused');
    scanner.reads = [];
    scanner.running = true;
    scanner.startedAt = Date.now();
    scanner.hinted = false;
    setScannerStatus('Point at the next barcode', 'live', batchHint());
    scheduleScanFrame(scanner.session);
}

function showBatchCard(food: FoodItem, code: string, fromCache: boolean = false): void {
    batchPending = { food, code };
    const portion: FoodItem = defaultPortionFood(food);
    const brand: string = getDisplayBrand(food);
    setScannerStatus(fromCache ? 'Found (saved copy)' : 'Found', 'idle', '');
    setScannerResult(`
        <div class="batch-card">
            <div class="bc-main">
                <p class="bc-name">${escapeHTML(food.name)}</p>
                <p class="bc-meta">${escapeHTML([brand, portionDescription(food)].filter(Boolean).join(' · '))} · ${Number(portion.calories).toLocaleString('en-US')} kcal</p>
            </div>
            ${sourceBadge(food)}
        </div>
        <div class="batch-actions">
            <button type="button" class="btn btn-soft" onclick="skipBatchItem()">Skip</button>
            <button type="button" class="btn btn-soft" onclick="adjustBatchItem()">Adjust</button>
            <button type="button" class="btn btn-primary" onclick="addBatchItem()">${svgIcon('plus')}<span>Add</span></button>
        </div>`);
    const actionsEl = domEl('scanner-actions');
    const manualForm = domEl('manual-barcode-form');
    if (actionsEl) actionsEl.classList.add('hidden');
    if (manualForm) manualForm.classList.add('hidden');
}

function finishBatchItem(food: FoodItem, code: string, added: boolean): void {
    batchPending = null;
    if (added) scanner.batchCount++;
    updateBatchUI();
    scanner.ignoreCode = cleanBarcode(code);
    scanner.ignoreUntil = Date.now() + BATCH_IGNORE_MS;
    resumeScanning();
    if (added) {
        setScannerStatus(
            `Added ${food.name}`,
            'live',
            'Scan the next product, or close the scanner when you are done.'
        );
    }
}

function addBatchItem(): void {
    if (!batchPending) return;
    const { food, code } = batchPending;
    rememberBarcodeFood(food);
    logFood(defaultPortionFood(food), currentSearchMealSlot, { silent: true });
    finishBatchItem(food, code, true);
}

function adjustBatchItem(): void {
    if (!batchPending) return;
    const { food, code } = batchPending;
    openFoodReview(food, {
        meal: currentSearchMealSlot,
        onConfirm: (portion: FoodItem, meal: MealSlot): void => {
            rememberBarcodeFood(food);
            logFood(portion, meal, { silent: true });
            finishBatchItem(food, code, true);
        }
    });
}

function skipBatchItem(): void {
    if (!batchPending) return;
    finishBatchItem(batchPending.food, batchPending.code, false);
}

// ============================================================================
// AI Nutrition Label & Barcode Digits Recovery
// ============================================================================

function startLabelCapture(): void {
    if (!requireGemini()) return;
    stopScannerCamera();
    const windowEl = domEl('scanner-window');
    if (windowEl) windowEl.classList.add('is-paused');
    labelCapture = { prefill: missPrefill(), label: null, front: null, kind: 'label' };
    renderLabelCapture();
}

function renderLabelCapture(): void {
    const c = labelCapture;
    if (!c) return;
    const step = (kind: 'label' | 'front', title: string, sub: string): string => {
        const photo = c[kind];
        return `
        <div class="label-step">
            ${photo ? `<img src="${photo.dataUrl}" alt="">` : `<span style="width:40px;display:inline-flex;align-items:center;justify-content:center;color:var(--faint)">${svgIcon(kind === 'label' ? 'table-list' : 'box')}</span>`}
            <span class="ls-text"><b>${title}</b><br><span class="small faint">${sub}</span></span>
            <button type="button" class="btn btn-soft btn-sm" onclick="captureLabelPhoto('${kind}')">${photo ? 'Retake' : `${svgIcon('camera')}<span>Photo</span>`}</button>
        </div>`;
    };
    setScannerStatus(
        'Snap the nutrition label',
        'idle',
        'Fill the photo with the nutrition panel, flat and without glare. AI copies the numbers; you check them before saving.'
    );
    setScannerResult(`
        <div class="label-steps">
            ${step('label', 'Nutrition label', c.label ? 'Ready' : 'Required')}
            ${c.prefill.name ? '' : step('front', 'Front of pack', c.front ? 'Ready' : 'Optional — for the product name')}
        </div>
        <div class="grid grid-cols-2 gap-2 mt-3">
            <button type="button" class="btn btn-ghost" onclick="cancelLabelCapture()">Back</button>
            <button type="button" class="btn btn-primary" id="label-read-btn" onclick="readLabelWithAI()" ${c.label ? '' : 'disabled'}>${svgIcon('wand-magic-sparkles')}<span>Read label</span></button>
        </div>`);
    const actionsEl = domEl('scanner-actions');
    if (actionsEl) actionsEl.classList.add('hidden');
}

function captureLabelPhoto(kind: 'label' | 'front'): void {
    if (!labelCapture) return;
    labelCapture.kind = kind;
    const input = byId<HTMLInputElement>('label-photo-input');
    if (!input) return;
    input.value = '';
    input.click();
}

async function onLabelPhotoChosen(event: Event): Promise<void> {
    const target = event.target as HTMLInputElement | null;
    const file: File | undefined = target?.files?.[0];
    const c = labelCapture;
    if (!file || !c) return;
    try {
        c[c.kind] = await downscaleImage(file, 1600, 0.88);
        if (labelCapture === c) renderLabelCapture();
    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : 'Could not open that photo.';
        showToast(msg, true);
    }
}

function cancelLabelCapture(): void {
    labelCapture = null;
    if (scanner.lastMiss) renderMissPanel();
    else resumeScanning();
}

async function readLabelWithAI(): Promise<void> {
    const c = labelCapture;
    if (!c?.label || !requireGemini()) return;
    const btn = domEl('label-read-btn');
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = `${svgIcon('circle-notch spin')}<span>Reading…</span>`;
    }
    setScannerStatus('Reading the label…', 'busy', 'This usually takes a few seconds.');
    try {
        const images: ScannerImagePayload[] = [c.label, c.front].filter(
            (img): img is ScannerImagePayload => Boolean(img)
        );
        const { prefill, warnings } = checkLabelReading(await queryGeminiNutritionLabel(images));
        if (labelCapture !== c) return;
        labelCapture = null;
        openCreateFoodFromScanner({
            ...prefill,
            name: c.prefill.name || prefill.name,
            brand: c.prefill.brand || prefill.brand,
            barcode: c.prefill.barcode,
            meal: c.prefill.meal,
            aiWarnings: warnings
        });
    } catch (e: unknown) {
        if (labelCapture !== c) return;
        const msg = e instanceof Error && e.message ? e.message : 'Could not read the label.';
        showToast(msg, true);
        renderLabelCapture();
    }
}

function offerAiDigits(source: 'camera' | 'photo'): void {
    const box = domEl('scanner-result');
    if (box && String(box.innerHTML || '').trim() && !byId('ai-digits-btn')) {
        if (source !== 'photo') return;
    }
    const extra: string =
        source === 'photo'
            ? `<button type="button" class="btn btn-soft btn-block" onclick="resumeScanning()">${svgIcon('camera')}<span>Back to live camera</span></button>`
            : '';
    setScannerResult(`<div class="grid gap-2">
        <button type="button" class="btn btn-soft btn-block" id="ai-digits-btn" onclick="readDigitsWithAI('${source}')">${svgIcon('wand-magic-sparkles')}<span>Read the numbers with AI</span></button>${extra}</div>`);
}

function grabFullFrame(
    video: HTMLVideoElement | null,
    maxSide: number = 1600
): ScannerImagePayload | null {
    if (!video) return null;
    const vw: number = video.videoWidth;
    const vh: number = video.videoHeight;
    if (!vw || !vh) return null;
    const scale: number = Math.min(1, maxSide / Math.max(vw, vh));
    const canvas: HTMLCanvasElement = document.createElement('canvas');
    canvas.width = Math.round(vw * scale);
    canvas.height = Math.round(vh * scale);
    const ctx: CanvasRenderingContext2D | null = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl: string = canvas.toDataURL('image/jpeg', 0.9);
    return { dataUrl, base64: dataUrl.split(',')[1] || '', mimeType: 'image/jpeg' };
}

async function readDigitsWithAI(source: 'camera' | 'photo'): Promise<void> {
    if (!requireGemini()) return;
    const session: number = scanner.session;
    let image: ScannerImagePayload | null = null;
    try {
        image =
            source === 'photo' && scanner.lastPhoto
                ? await downscaleImage(scanner.lastPhoto, 1600, 0.9)
                : grabFullFrame(byId<HTMLVideoElement>('scanner-video'));
    } catch (_e: unknown) {
        /* handled below */
    }
    if (!image) {
        showToast('There is no picture to read yet. Point the camera at the barcode first.', true);
        return;
    }
    const btn = domEl('ai-digits-btn');
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = `${svgIcon('circle-notch spin')}<span>Reading the numbers…</span>`;
    }
    try {
        const { digits, readable } = await queryGeminiBarcodeDigits(image);
        if (session !== scanner.session) return;
        stopScannerCamera();
        const windowEl = domEl('scanner-window');
        if (windowEl) windowEl.classList.add('is-paused');
        setScannerResult('');
        const manualForm = domEl('manual-barcode-form');
        const manualInput = domEl('manual-barcode-input');
        if (manualForm) manualForm.classList.remove('hidden');
        if (manualInput) manualInput.value = digits;
        if (digits && isLikelyFssaiLicense(digits) && !isValidGtin(digits)) {
            setScannerStatus(
                'That looks like an FSSAI license number',
                'error',
                'Ignore the 14-digit FSSAI Lic. No. — point at or type the 13-digit 890… barcode under the black-and-white bars.'
            );
        } else if (digits && readable && isAcceptableBarcode(digits)) {
            setScannerStatus(
                `AI read ${formatBarcode(digits)}`,
                'idle',
                'Check these digits against the package, then tap Look up.'
            );
        } else if (digits) {
            setScannerStatus(
                "Those digits don't add up",
                'error',
                'At least one digit the AI read is wrong (the barcode check digit fails). Correct it from the package, then tap Look up.'
            );
        } else {
            setScannerStatus(
                "AI couldn't read the numbers",
                'error',
                'Type the digits printed under the barcode.'
            );
        }
    } catch (e: unknown) {
        if (session !== scanner.session) return;
        const msg = e instanceof Error && e.message ? e.message : 'Could not read the numbers.';
        showToast(msg, true);
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = `${svgIcon('wand-magic-sparkles')}<span>Read the numbers with AI</span>`;
        }
    }
}

function onBarcodeScanFailure(): void {}

// ============================================================================
// Camera Hardware Controls (Lens Switch, Optical/Digital Zoom, Torch) & Photo Decode
// ============================================================================

async function switchCamera(): Promise<void> {
    const devices: MediaDeviceInfo[] = scanner.devices || [];
    if (devices.length < 2) return;
    const currentId: string | null =
        scanner.track && typeof scanner.track.getSettings === 'function'
            ? scanner.track.getSettings().deviceId || null
            : null;
    const index: number = devices.findIndex(
        (d: MediaDeviceInfo): boolean => d.deviceId === currentId
    );
    const nextIndex: number = (index + 1) % devices.length;
    const next: MediaDeviceInfo = devices[nextIndex];
    safeStorageSet(CAMERA_PREF_KEY, next.deviceId);
    showToast(
        next.label ? `Camera: ${next.label}` : `Camera ${nextIndex + 1} of ${devices.length}`
    );
    void startScannerCamera();
}

function setupZoom(caps: MediaTrackCapabilities | null | undefined): void {
    const btn = domEl('scanner-zoom');
    const z: ZoomCapability | undefined = caps?.zoom;
    scanner.zoomLevels = [];
    if (z && Number(z.max) >= 1.5) {
        const min: number = Number(z.min) || 1;
        const max: number = Number(z.max);
        scanner.zoomLevels = [
            ...new Set(
                [min, Math.min(2, max), Math.min(3, max)].map(
                    (v: number): number => Math.round(v * 10) / 10
                )
            )
        ];
    }
    scanner.zoomIndex = 0;
    if (btn) {
        btn.classList.toggle('hidden', scanner.zoomLevels.length < 2);
        btn.innerText = '1×';
    }
}

async function cycleZoom(): Promise<void> {
    if (!scanner.track || scanner.zoomLevels.length < 2) return;
    scanner.zoomIndex = (scanner.zoomIndex + 1) % scanner.zoomLevels.length;
    const level: number = scanner.zoomLevels[scanner.zoomIndex];
    try {
        await scanner.track.applyConstraints({
            advanced: [{ zoom: level }]
        } as MediaTrackConstraints);
        const btn = domEl('scanner-zoom');
        if (btn) btn.innerText = `${scanner.zoomIndex === 0 ? 1 : level}×`;
    } catch (_e: unknown) {
        showToast('Zoom is not available on this camera.', true);
    }
}

async function toggleTorch(): Promise<void> {
    if (!scanner.track) return;
    const next: boolean = !scanner.torchOn;
    try {
        await scanner.track.applyConstraints({
            advanced: [{ torch: next }]
        } as MediaTrackConstraints);
        scanner.torchOn = next;
        const btn = domEl('scanner-torch');
        if (btn) {
            btn.classList.toggle('on', next);
            if (typeof btn.setAttribute === 'function') btn.setAttribute('aria-pressed', String(next));
        }
    } catch (_e: unknown) {
        showToast('Flashlight is not available on this camera.', true);
    }
}

function toggleManualBarcode(): void {
    const form = domEl('manual-barcode-form');
    if (!form) return;
    const opening: boolean = form.classList.contains('hidden');
    form.classList.toggle('hidden', !opening);
    if (opening) {
        const input = domEl('manual-barcode-input');
        if (input && typeof input.focus === 'function') input.focus();
    }
}

async function processManualBarcodeSearch(): Promise<void> {
    const input = domEl('manual-barcode-input');
    const code: string = cleanBarcode(String(input?.value || ''));
    if (!/^\d{6,14}$/.test(code)) {
        showToast('Enter the 8–14 digits printed under the barcode.', true);
        return;
    }
    if (isLikelyFssaiLicense(code) && !isValidGtin(code)) {
        stopScannerCamera();
        setScannerStatus(
            'Looks like an FSSAI license number',
            'error',
            'Ignore the 14-digit FSSAI Lic. No. — enter the 13-digit 890… barcode printed directly under the vertical bars.'
        );
        if (input && typeof input.select === 'function') input.select();
        return;
    }
    if (!isAcceptableBarcode(code)) {
        showToast('Those digits fail the barcode check — please re-check them.', true);
        return;
    }
    stopScannerCamera();
    const windowEl = domEl('scanner-window');
    if (windowEl) windowEl.classList.add('is-paused');
    await handleScannedCode(code);
}

function scanBarcodeFromPhoto(): void {
    const input = byId<HTMLInputElement>('barcode-photo-input');
    if (!input) return;
    input.value = '';
    input.click();
}

function enhanceCanvasBarcodeContrast(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number
): void {
    if (typeof ctx.getImageData !== 'function' || typeof ctx.putImageData !== 'function') return;
    try {
        const imgData = ctx.getImageData(0, 0, width, height);
        const d = imgData.data;
        let minL = 255;
        let maxL = 0;
        for (let i = 0; i < d.length; i += 4) {
            const lum = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
            if (lum < minL) minL = lum;
            if (lum > maxL) maxL = lum;
        }
        const span = Math.max(1, maxL - minL);
        for (let i = 0; i < d.length; i += 4) {
            const lum = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
            let norm = ((lum - minL) * 255) / span;
            // Mild S-curve contrast boost helps glossy/foil Indian snack pouches
            norm = norm < 128 ? norm * 0.85 : Math.min(255, 128 + (norm - 128) * 1.15);
            const v = norm < 0 ? 0 : norm > 255 ? 255 : Math.round(norm);
            d[i] = v;
            d[i + 1] = v;
            d[i + 2] = v;
        }
        ctx.putImageData(imgData, 0, 0);
    } catch (_err: unknown) {
        // Ignore security/tainted canvas errors gracefully
    }
}

async function decodeBarcodeFromImage(img: HTMLImageElement): Promise<string | null> {
    const decoder: BarcodeDecoderAdapter =
        scanner.decoder || (scanner.decoder = await createBarcodeDecoder());
    const W: number = img.naturalWidth || img.width;
    const H: number = img.naturalHeight || img.height;
    const attempts: readonly {
        rotateDeg: 0 | 90 | 270;
        crop: readonly [number, number, number, number];
        highContrast?: boolean;
    }[] = [
        { rotateDeg: 0, crop: [0, 0, 1, 1] },
        { rotateDeg: 0, crop: [0.15, 0.25, 0.7, 0.5] },
        { rotateDeg: 90, crop: [0, 0, 1, 1] },
        { rotateDeg: 0, crop: [0.25, 0.35, 0.5, 0.3] },
        { rotateDeg: 0, crop: [0.1, 0.2, 0.8, 0.6], highContrast: true },
        { rotateDeg: 270, crop: [0, 0, 1, 1], highContrast: true }
    ];
    for (const a of attempts) {
        const [cx, cy, cw, ch] = a.crop;
        const sw: number = W * cw;
        const sh: number = H * ch;
        const scale: number = Math.min(1, 1600 / Math.max(sw, sh));
        const canvas: HTMLCanvasElement = document.createElement('canvas');
        const outW: number = Math.round(sw * scale);
        const outH: number = Math.round(sh * scale);
        const rotated: boolean = a.rotateDeg !== 0;
        canvas.width = rotated ? outH : outW;
        canvas.height = rotated ? outW : outH;
        const ctx: CanvasRenderingContext2D | null = canvas.getContext('2d', {
            willReadFrequently: true
        });
        if (!ctx) continue;
        if (a.rotateDeg === 90) {
            ctx.translate(canvas.width, 0);
            ctx.rotate(Math.PI / 2);
        } else if (a.rotateDeg === 270) {
            ctx.translate(0, canvas.height);
            ctx.rotate(-Math.PI / 2);
        }
        ctx.drawImage(img, W * cx, H * cy, sw, sh, 0, 0, outW, outH);
        if (a.highContrast) {
            enhanceCanvasBarcodeContrast(ctx, canvas.width, canvas.height);
        }
        const results = await decoder.detect(canvas);
        const hit = results.find(r => isAcceptableBarcode(r.text, r.format));
        if (hit) return cleanBarcode(hit.text);
    }
    return null;
}

async function decodeBarcodePhoto(event: Event): Promise<void> {
    const target = event.target as HTMLInputElement | null;
    const file: File | undefined = target?.files?.[0];
    if (!file) return;
    stopScannerCamera();
    const session: number = scanner.session;
    setScannerResult('');
    const windowEl = domEl('scanner-window');
    if (windowEl) windowEl.classList.add('is-paused');
    setScannerStatus('Reading photo…', 'busy', '');
    let loaded: { img: HTMLImageElement; url: string } | undefined;
    try {
        loaded = await loadImageFromFile(file);
        const code: string | null = await decodeBarcodeFromImage(loaded.img);
        if (session !== scanner.session) return;
        if (!code) {
            scanner.lastPhoto = file;
            setScannerStatus(
                'No barcode found in that photo',
                'error',
                'Let AI read the printed numbers, take a sharper photo with the barcode filling most of the picture, or type the number.'
            );
            offerAiDigits('photo');
            return;
        }
        await handleScannedCode(code);
    } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : '';
        setScannerStatus('Could not read that photo', 'error', msg);
    } finally {
        if (loaded) URL.revokeObjectURL(loaded.url);
    }
}

async function lookupBarcodeGlobally(upc: string): Promise<BarcodeLookupResult> {
    const result: BarcodeLookupResult = await lookupBarcode(upc);
    if (result.status === 'found' && result.food) {
        openFoodReview(result.food, { meal: currentSearchMealSlot, closeSearchOnAdd: true });
    } else {
        showToast(
            result.status === 'error'
                ? result.message || 'Lookup failed.'
                : 'That barcode was not found.',
            true
        );
    }
    return result;
}
