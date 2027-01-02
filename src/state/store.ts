// MacroFlow v3.0 — State Store, Persistence, IndexedDB Mirror, Unit Helpers & Theme Controller
// Replaces legacy `src/data.ts` + persistence/unit helpers with full `strict: true` typing.
// Compiled via `tsconfig.json` (`"outFile": "dist/app.js"`, shared global scope — no ES module syntax).

// ============================================================================
// Typed DOM Helpers (safe in browser & `tests/harness.cjs` mock DOM)
// ============================================================================

function byId<T extends HTMLElement = HTMLElement>(id: string): T | null {
    if (typeof document === 'undefined' || typeof document.getElementById !== 'function') {
        return null;
    }
    return document.getElementById(id) as T | null;
}

function domEl(id: string): any {
    if (typeof document === 'undefined' || typeof document.getElementById !== 'function') {
        return null;
    }
    return document.getElementById(id) as any;
}

function el(id: string): any {
    return domEl(id);
}

// ============================================================================
// Constants, API Keys & Date/ID Utilities
// ============================================================================

const LB_PER_KG = 1 / 0.45359237;

const CONFIG: MacroFlowConfig =
    typeof window !== 'undefined' && window.MACROFLOW_CONFIG ? window.MACROFLOW_CONFIG : {};
const GEMINI_KEY_STORAGE = 'macroflow_gemini_key';
const USDA_KEY_STORAGE = 'macroflow_usda_key';
const LOCAL_STORAGE_KEY = 'macroflow_v2_state';

const IDB_NAME = 'macroflow_db';
const IDB_STORE = 'kv';
const IDB_STATE_KEY = 'state_v3';
const FOOD_FREQUENCY_MAX = 300;

const GEMINI_DEFAULT_MODELS: readonly string[] = [
    'gemini-flash-lite-latest',
    'gemini-3.5-flash-lite',
    'gemini-3.1-flash-lite',
    'gemini-2.5-flash-lite',
    'gemini-flash-latest'
];
const GEMINI_MODELS: string[] = CONFIG.geminiModel
    ? [CONFIG.geminiModel]
    : GEMINI_DEFAULT_MODELS.slice();
let geminiModelIndex = 0;
let geminiModelDiscoveryAttempted = false;

function getActiveGeminiModel(): string {
    return GEMINI_MODELS[geminiModelIndex] || GEMINI_MODELS[0] || 'gemini-flash-lite-latest';
}

function resetGeminiModelSelection(): void {
    const base = CONFIG.geminiModel ? [CONFIG.geminiModel] : GEMINI_DEFAULT_MODELS;
    GEMINI_MODELS.splice(0, GEMINI_MODELS.length, ...base);
    geminiModelIndex = 0;
    geminiModelDiscoveryAttempted = false;
}

const memoryFallbackStorage: Record<string, string> = {};

function isStorageSecurityError(err: unknown): boolean {
    if (!err || typeof err !== 'object') return false;
    const name = String((err as { name?: unknown }).name || '');
    const msg = String((err as { message?: unknown }).message || '');
    return (
        name === 'SecurityError' ||
        /sandboxed|allow-same-origin|Access is denied|insecure/i.test(msg)
    );
}

function safeStorageGet(key: string): string | null {
    try {
        if (typeof localStorage !== 'undefined' && localStorage) {
            return localStorage.getItem(key);
        }
    } catch (_e) {
        // Fall through to in-memory storage when sandboxed
    }
    return Object.prototype.hasOwnProperty.call(memoryFallbackStorage, key)
        ? memoryFallbackStorage[key]
        : null;
}

function safeStorageSet(key: string, value: string): { ok: boolean; sandboxed: boolean; error?: unknown } {
    try {
        if (typeof localStorage !== 'undefined' && localStorage) {
            localStorage.setItem(key, value);
            memoryFallbackStorage[key] = value;
            return { ok: true, sandboxed: false };
        }
        memoryFallbackStorage[key] = value;
        return { ok: true, sandboxed: true };
    } catch (e) {
        if (isStorageSecurityError(e)) {
            memoryFallbackStorage[key] = value;
            return { ok: true, sandboxed: true };
        }
        return { ok: false, sandboxed: false, error: e };
    }
}

function safeStorageRemove(key: string): void {
    delete memoryFallbackStorage[key];
    try {
        if (typeof localStorage !== 'undefined' && localStorage) {
            localStorage.removeItem(key);
        }
    } catch (_e) {}
}

function getSafeIndexedDB(): IDBFactory | null {
    try {
        if (typeof indexedDB !== 'undefined' && indexedDB && typeof indexedDB.open === 'function') {
            return indexedDB;
        }
    } catch (_e) {}
    return null;
}

function getGeminiKey(): string {
    return safeStorageGet(GEMINI_KEY_STORAGE) || CONFIG.geminiApiKey || '';
}

function getUsdaKey({ allowDemo = false }: { allowDemo?: boolean } = {}): string {
    const key = safeStorageGet(USDA_KEY_STORAGE) || '';
    return key || CONFIG.usdaApiKey || (allowDemo ? 'DEMO_KEY' : '');
}

function isValidDateKey(s: unknown): s is string {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    const y = Number(s.slice(0, 4));
    const m = Number(s.slice(5, 7));
    const d = Number(s.slice(8, 10));
    if (y < 1900 || y > 2200) return false;
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function localDateKey(date: Date = new Date()): string {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** Keep only well-formed badge unlocks (id → YYYY-MM-DD) and the seeded flag. */
function sanitizeGameState(raw: unknown): GameState {
    const out: GameState = { badges: {}, seeded: false };
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    const r = raw as Record<string, unknown>;
    const badges = r.badges;
    if (badges && typeof badges === 'object' && !Array.isArray(badges)) {
        Object.entries(badges as Record<string, unknown>).forEach(([id, when]): void => {
            if (/^[a-z0-9_]{1,40}$/.test(id) && typeof when === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(when)) {
                out.badges[id] = when;
            }
        });
    }
    out.seeded = r.seeded === true;
    return out;
}

function localDayOffset(offset: number, date: Date = new Date()): Date {
    const shifted = new Date(date);
    shifted.setHours(12, 0, 0, 0);
    shifted.setDate(shifted.getDate() + offset);
    return shifted;
}

function parseLocalDate(dateKey: string): Date {
    const trimmed = String(dateKey || '').trim();
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
    if (match) {
        return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12, 0, 0, 0);
    }
    const parsed = new Date(trimmed);
    return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

function createDiaryEntryId(): string {
    const uuid = typeof window !== 'undefined' ? window.crypto?.randomUUID?.() : undefined;
    return 'entry_' + (uuid || Date.now() + '_' + Math.random().toString(36).slice(2));
}

// ============================================================================
// Canonical Unit Conversion Helpers (`lbs` <-> `kg`, `ft/in` <-> `cm`)
// ============================================================================

function ftInToCm(ft: number, inches: number): number {
    const safeFt = Number.isFinite(Number(ft)) ? Number(ft) : 0;
    const safeIn = Number.isFinite(Number(inches)) ? Number(inches) : 0;
    return Math.round((safeFt * 12 + safeIn) * 2.54 * 100) / 100;
}

function cmToFtIn(cm: number): { ft: number; inches: number } {
    const safeCm = Number.isFinite(Number(cm)) && Number(cm) > 0 ? Number(cm) : 170;
    const totalIn = Math.round(safeCm / 2.54);
    return {
        ft: Math.floor(totalIn / 12),
        inches: totalIn % 12
    };
}

function weightToUnit(value: number, fromUnit: string | undefined, toUnit: WeightUnit): number {
    const num = Number(value);
    if (!Number.isFinite(num)) return 0;
    const normalizedFrom: WeightUnit =
        fromUnit && /^kg/i.test(fromUnit.trim()) ? 'kg' : 'lbs';
    if (normalizedFrom === toUnit) return num;
    return toUnit === 'kg' ? num / LB_PER_KG : num * LB_PER_KG;
}

function weightRecordInUnit(rec: WeightRecord, targetUnit: WeightUnit): number {
    const recUnit = rec.unit || appState?.bodyProfile?.unit || 'lbs';
    return weightToUnit(rec.value, recUnit, targetUnit);
}

function weightPointsInUnit(
    history: WeightRecord[] = appState?.weightHistory || [],
    targetUnit: WeightUnit = appState?.bodyProfile?.unit === 'kg' ? 'kg' : 'lbs'
): { date: string; value: number; source?: string }[] {
    return (history || [])
        .filter(r => Boolean(r && typeof r.date === 'string' && Number.isFinite(Number(r.value)) && Number(r.value) > 0))
        .slice()
        .sort((a, b) => a.date.localeCompare(b.date))
        .map(r => {
            const converted = weightRecordInUnit(r, targetUnit);
            const value = Math.round(converted * 100) / 100;
            return r.source !== undefined ? { date: r.date, value, source: r.source } : { date: r.date, value };
        });
}

function currentWeightKg(): number {
    const history = (appState?.weightHistory || []).filter(
        r => Boolean(r && typeof r.date === 'string' && Number.isFinite(Number(r.value)) && Number(r.value) > 0)
    );
    if (history.length > 0) {
        const sorted = history.slice().sort((a, b) => a.date.localeCompare(b.date));
        const latest = sorted[sorted.length - 1];
        return weightRecordInUnit(latest, 'kg');
    }
    const profileLbs =
        Number.isFinite(Number(appState?.bodyProfile?.weight)) && Number(appState.bodyProfile.weight) > 0
            ? Number(appState.bodyProfile.weight)
            : 165;
    return profileLbs / LB_PER_KG;
}

// ============================================================================
// Default State & Rust-Backed Nutrient/Staple Food Tables
// ============================================================================

function createDefaultTargets(): MacroTargets {
    return {
        calories: 2000,
        protein: 150,
        carbs: 200,
        fats: 65,
        fiber: 28,
        sugarMax: 50,
        saturatedFatMax: 22,
        water: 2.5,
        vita: 900,
        vitd: 15,
        vite: 15,
        vitk: 120,
        vitc: 90,
        thiamin: 1.2,
        riboflavin: 1.3,
        niacin: 16,
        pantothenic: 5,
        vitb6: 1.3,
        biotin: 30,
        folate: 400,
        vitb12: 2.4,
        calcium: 1000,
        iron: 8,
        magnesium: 400,
        phosphorus: 700,
        zinc: 11,
        copper: 0.9,
        manganese: 2.3,
        selenium: 55,
        iodine: 150,
        chromium: 35,
        molybdenum: 45,
        potassium: 3400,
        sodium: 2300
    };
}

function createDefaultState(): AppState {
    return {
        fasting: {
            isFasting: false,
            startDate: null,
            targetHours: 16,
            history: []
        },
        multiAddEnabled: false,
        targets: createDefaultTargets(),
        currentDate: localDateKey(),
        dailyLogs: {},
        mealPlans: {},
        myBowls: {},
        bodyProfile: {
            sex: 'male',
            age: 25,
            heightFt: 5,
            heightIn: 10,
            heightCm: 177.8,
            weight: 165,
            unit: 'lbs',
            activityLevel: 'moderate',
            goal: 'recomp',
            dietStyle: 'balanced'
        },
        weightHistory: [],
        weighInFrequency: 7,
        strengthHistory: [],
        liftHistory: [],
        foodFrequency: {},
        customPacks: [],
        savedMeals: [],
        dayTemplates: [],
        groceryList: [],
        recurringItems: [],
        favoriteFoods: [],
        barcodeCache: {},
        activity: {},
        settings: {
            exerciseAddsToGoal: false,
            theme: 'system',
            carbMode: 'total',
            showWaterTracker: true,
            insightsCustomMode: false,
            insightsCustomStart: null,
            insightsCustomEnd: null,
            lastCoachingCheckIn: null,
            coachingDismissedFor: null,
            caffeineLimitMg: 400,
            bedtime: '22:30',
            goalRefeedDays: 0
        },
        lastHealthImport: null,
        lastHealthSync: null,
        goalWeight: null,
        bestStreak: 0,
        game: { badges: {}, seeded: false },
        activeTab: 'nutrition',
        calorieDisplayMode: 'consumed',
        expandedMeals: { breakfast: true, lunch: true, dinner: true, snacks: true },
        progressRange: 30,
        progressSubTab: 'weight',
        insightsRange: 7
    };
}

let appState: AppState = createDefaultState();

// Loaded from the Rust WebAssembly core (`crates/macroflow-core/src/staples.rs`)
const micronutrients: MicronutrientDefinition[] = rustWasm.micronutrientDefinitions();
const upperLimits: Record<string, number> = rustWasm.upperLimits();
const rdaProfiles: Record<string, Record<string, number>> = rustWasm.rdaProfiles();
const localFoodDatabase: FoodItem[] = rustWasm.initialStapleFoods();

function enrichStapleFood(food: FoodItem, customMicros: MicronutrientMap = {}): FoodItem {
    const baseMicros: MicronutrientMap = {};
    micronutrients.forEach((m: MicronutrientDefinition) => {
        baseMicros[m.id] = 0;
    });
    food.micros = { ...baseMicros, ...customMicros };
    return food;
}

function setupLocalStaples(): void {
    const full = rustWasm.fullStapleFoods();
    localFoodDatabase.length = 0;
    localFoodDatabase.push(...full);
}

// ============================================================================
// State Migration, Sanitization & Pruning
// ============================================================================

// Older versions reused food IDs. Repair duplicates without altering nutrition.
function ensureUniqueDiaryEntryIds(state: AppState = appState): void {
    const seen = new Set<string>();
    for (const log of Object.values(state.dailyLogs || {})) {
        for (const entries of Object.values(log?.meals || {})) {
            if (!Array.isArray(entries)) continue;
            for (const entry of entries) {
                if (!entry) continue;
                const rawId = entry.id as unknown;
                if (typeof rawId === 'number' && Number.isFinite(rawId)) {
                    entry.id = String(rawId);
                }
                if (typeof entry.id !== 'string' || !entry.id.trim() || seen.has(entry.id.trim())) {
                    entry.id = createDiaryEntryId();
                } else {
                    entry.id = entry.id.trim();
                }
                seen.add(entry.id);
            }
        }
    }
}

function foodFrequencyTimestamp(entry: FoodFrequencyEntry | undefined): number {
    if (!entry) return 0;
    if (typeof entry.lastUsedAt === 'number' && Number.isFinite(entry.lastUsedAt)) {
        return entry.lastUsedAt;
    }
    if (typeof entry.lastLogged === 'number' && Number.isFinite(entry.lastLogged)) {
        return entry.lastLogged;
    }
    if (typeof entry.lastUsed === 'string' && entry.lastUsed) {
        const parsed = Date.parse(entry.lastUsed + 'T12:00:00');
        if (Number.isFinite(parsed)) return parsed;
    }
    return 0;
}

function pruneFoodFrequency(state: AppState = appState, maxEntries: number = FOOD_FREQUENCY_MAX): void {
    const freq = state.foodFrequency;
    if (!freq || typeof freq !== 'object') return;
    const keys = Object.keys(freq);
    if (keys.length <= maxEntries) return;

    // Evict single-use (`count <= 1`) entries first, oldest `lastUsedAt` first.
    keys.sort((ka, kb) => {
        const a = freq[ka];
        const b = freq[kb];
        const aSingle = (a?.count || 0) <= 1 ? 0 : 1;
        const bSingle = (b?.count || 0) <= 1 ? 0 : 1;
        if (aSingle !== bSingle) return aSingle - bSingle;
        const timeDiff = foodFrequencyTimestamp(a) - foodFrequencyTimestamp(b);
        if (timeDiff !== 0) return timeDiff;
        return (a?.count || 0) - (b?.count || 0);
    });

    const removeCount = keys.length - maxEntries;
    for (let i = 0; i < removeCount; i++) {
        delete freq[keys[i]];
    }
}

function isValidDietStyle(val: unknown): val is DietStyle {
    return (
        val === 'balanced' ||
        val === 'high_protein' ||
        val === 'low_carb' ||
        val === 'keto' ||
        val === 'plant_forward'
    );
}

function isValidThemePreference(val: unknown): val is ThemePreference {
    return val === 'system' || val === 'light' || val === 'dark';
}

function migrateAndSanitizeState(raw: Partial<AppState> | null | undefined): AppState {
    const base = createDefaultState();
    if (!raw || typeof raw !== 'object') {
        return base;
    }

    const isPlainObj = (x: unknown): x is Record<string, unknown> =>
        Boolean(x && typeof x === 'object' && !Array.isArray(x));
    const isProtoKey = (k: string): boolean =>
        k === '__proto__' || k === 'constructor' || k === 'prototype';
    const toNonNeg = (v: unknown): number => {
        if (v === null || v === undefined || (typeof v === 'string' && !v.trim())) return 0;
        const n = Number(v);
        return Number.isFinite(n) && n >= 0 ? n : 0;
    };
    const sanitizeFoodObj = (rawFood: unknown): FoodItem | null => {
        if (!isPlainObj(rawFood) || typeof rawFood.name !== 'string' || !rawFood.name.trim()) {
            return null;
        }
        const out: Record<string, unknown> = { ...rawFood };
        out.calories = toNonNeg(rawFood.calories);
        out.protein = toNonNeg(rawFood.protein);
        out.carbs = toNonNeg(rawFood.carbs);
        out.fats = toNonNeg(rawFood.fats);
        out.servingSize = toNonNeg(rawFood.servingSize);
        out.servingUnit =
            typeof rawFood.servingUnit === 'string' && rawFood.servingUnit.trim()
                ? rawFood.servingUnit
                : 'g';
        for (const k of ['fiber', 'sugar', 'addedSugar', 'saturatedFat', 'netCarbs', 'cachedAt'] as const) {
            if (rawFood[k] !== undefined) out[k] = toNonNeg(rawFood[k]);
        }
        if (rawFood.servingQuantity !== undefined) {
            const sq = toNonNeg(rawFood.servingQuantity);
            if (sq > 0) out.servingQuantity = sq;
            else delete out.servingQuantity;
        }
        if (rawFood.id !== undefined) {
            if (typeof rawFood.id === 'string' && rawFood.id.trim()) {
                out.id = rawFood.id.trim();
            } else if (typeof rawFood.id === 'number' && Number.isFinite(rawFood.id)) {
                out.id = String(rawFood.id);
            } else {
                delete out.id;
            }
        }
        if (rawFood.barcode !== undefined) {
            if (typeof rawFood.barcode === 'string' && rawFood.barcode.trim()) {
                out.barcode = rawFood.barcode.trim();
            } else if (typeof rawFood.barcode === 'number' && Number.isFinite(rawFood.barcode)) {
                out.barcode = String(rawFood.barcode);
            } else {
                delete out.barcode;
            }
        }
        if (rawFood.micros !== undefined) {
            if (isPlainObj(rawFood.micros)) {
                const micros: MicronutrientMap = {};
                for (const [mk, mv] of Object.entries(rawFood.micros)) {
                    if (isProtoKey(mk) || mv === undefined) continue;
                    micros[mk] = toNonNeg(mv);
                }
                out.micros = micros;
            } else {
                delete out.micros;
            }
        }
        if (rawFood.aliases !== undefined) {
            if (Array.isArray(rawFood.aliases)) {
                out.aliases = rawFood.aliases.filter(
                    (a): a is string => typeof a === 'string' && a.trim().length > 0
                );
            } else {
                delete out.aliases;
            }
        }
        if (rawFood.portionBase !== undefined && !isPlainObj(rawFood.portionBase)) {
            delete out.portionBase;
        }
        return out as unknown as FoodItem;
    };
    const sanitizeFoodList = (arr: unknown): FoodItem[] =>
        Array.isArray(arr) ? arr.map(sanitizeFoodObj).filter((f): f is FoodItem => f !== null) : [];
    const targets: MacroTargets = { ...base.targets };
    if (isPlainObj(raw.targets)) {
        for (const [k, v] of Object.entries(raw.targets)) {
            if (isProtoKey(k)) continue;
            if (v === null || v === undefined || (typeof v === 'string' && v === '')) continue;
            const num = Number(v);
            if (Number.isFinite(num) && num >= 0) {
                targets[k] = num;
            }
        }
    }

    // 2. Deep-merge bodyProfile
    const rawProfile: Partial<BodyProfile> =
        raw.bodyProfile && typeof raw.bodyProfile === 'object' ? raw.bodyProfile : {};
    const sex: Sex = rawProfile.sex === 'female' ? 'female' : 'male';
    const unit: WeightUnit = rawProfile.unit === 'kg' ? 'kg' : 'lbs';
    const age =
        Number.isFinite(Number(rawProfile.age)) && Number(rawProfile.age) > 0
            ? Number(rawProfile.age)
            : base.bodyProfile.age;
    const heightFt =
        Number.isFinite(Number(rawProfile.heightFt)) && Number(rawProfile.heightFt) > 0
            ? Number(rawProfile.heightFt)
            : base.bodyProfile.heightFt;
    const heightIn =
        rawProfile.heightIn !== undefined && Number.isFinite(Number(rawProfile.heightIn)) && Number(rawProfile.heightIn) >= 0
            ? Number(rawProfile.heightIn)
            : base.bodyProfile.heightIn;
    const heightCm =
        rawProfile.heightCm !== undefined && Number.isFinite(Number(rawProfile.heightCm)) && Number(rawProfile.heightCm) > 0
            ? Number(rawProfile.heightCm)
            : ftInToCm(heightFt, heightIn);
    const weight =
        Number.isFinite(Number(rawProfile.weight)) && Number(rawProfile.weight) > 0
            ? Number(rawProfile.weight)
            : base.bodyProfile.weight;
    const activityLevel =
        typeof rawProfile.activityLevel === 'string' && rawProfile.activityLevel.trim()
            ? rawProfile.activityLevel
            : base.bodyProfile.activityLevel;
    const goal =
        typeof rawProfile.goal === 'string' && rawProfile.goal.trim()
            ? rawProfile.goal
            : base.bodyProfile.goal;
    const dietStyle: DietStyle = isValidDietStyle(rawProfile.dietStyle)
        ? rawProfile.dietStyle
        : 'balanced';

    const bodyProfile: BodyProfile = {
        sex,
        age,
        heightFt,
        heightIn,
        heightCm,
        weight,
        unit,
        activityLevel,
        goal,
        dietStyle
    };

    // 3. Deep-merge fasting
    const toStrictNum = (v: unknown): number =>
        typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v) : NaN;
    const rawFasting: Partial<FastingState> =
        raw.fasting && typeof raw.fasting === 'object' ? raw.fasting : {};
    const rawFastingTarget = toStrictNum(rawFasting.targetHours);
    const fasting: FastingState = {
        isFasting: Boolean(rawFasting.isFasting),
        startDate: typeof rawFasting.startDate === 'string' ? rawFasting.startDate : null,
        targetHours: Number.isFinite(rawFastingTarget) && rawFastingTarget > 0 ? rawFastingTarget : 16,
        history: Array.isArray(rawFasting.history)
            ? rawFasting.history
                  .filter((h: unknown): h is Record<string, unknown> => {
                      if (!isPlainObj(h)) return false;
                      const th = toStrictNum(h.targetHours);
                      const ch = toStrictNum(h.completedHours);
                      return (
                          typeof h.startDate === 'string' &&
                          h.startDate.trim().length > 0 &&
                          typeof h.endDate === 'string' &&
                          h.endDate.trim().length > 0 &&
                          Number.isFinite(th) &&
                          th > 0 &&
                          Number.isFinite(ch) &&
                          ch >= 0
                      );
                  })
                  .map((h): FastRecord => ({
                      startDate: h.startDate as string,
                      endDate: h.endDate as string,
                      targetHours: toStrictNum(h.targetHours),
                      completedHours: toStrictNum(h.completedHours)
                  }))
            : []
    };

    // 4. Deep-merge settings
    const rawSettings: Partial<AppSettings> =
        raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
    const settings: AppSettings = {
        exerciseAddsToGoal: Boolean(rawSettings.exerciseAddsToGoal),
        theme: isValidThemePreference(rawSettings.theme) ? rawSettings.theme : 'system',
        carbMode: rawSettings.carbMode === 'net' ? 'net' : 'total',
        showWaterTracker: rawSettings.showWaterTracker !== false,
        insightsCustomMode: Boolean(rawSettings.insightsCustomMode),
        insightsCustomStart: isValidDateKey(rawSettings.insightsCustomStart)
            ? rawSettings.insightsCustomStart
            : null,
        insightsCustomEnd: isValidDateKey(rawSettings.insightsCustomEnd)
            ? rawSettings.insightsCustomEnd
            : null,
        lastCoachingCheckIn:
            typeof rawSettings.lastCoachingCheckIn === 'string' ? rawSettings.lastCoachingCheckIn : null,
        coachingDismissedFor:
            typeof rawSettings.coachingDismissedFor === 'string' ? rawSettings.coachingDismissedFor : null,
        healthConnectAutoSync: Boolean(rawSettings.healthConnectAutoSync),
        reminders:
            rawSettings.reminders && typeof rawSettings.reminders === 'object'
                ? rawSettings.reminders
                : undefined,
        caffeineLimitMg:
            Number.isFinite(Number(rawSettings.caffeineLimitMg)) && Number(rawSettings.caffeineLimitMg) >= 50
                ? Math.min(1000, Math.round(Number(rawSettings.caffeineLimitMg)))
                : 400,
        bedtime:
            typeof rawSettings.bedtime === 'string' && /^\d{2}:\d{2}$/.test(rawSettings.bedtime)
                ? rawSettings.bedtime
                : '22:30',
        goalPacePct:
            Number.isFinite(Number(rawSettings.goalPacePct)) && Number(rawSettings.goalPacePct) !== 0
                ? Math.max(0.1, Math.min(1.25, Math.abs(Number(rawSettings.goalPacePct))))
                : undefined,
        goalTargetDate: isValidDateKey(rawSettings.goalTargetDate) ? rawSettings.goalTargetDate : null,
        goalRefeedDays:
            Number.isFinite(Number(rawSettings.goalRefeedDays))
                ? Math.max(0, Math.min(2, Math.round(Number(rawSettings.goalRefeedDays))))
                : 0
    };

    // Pre-v85 sync replaced the water total and did not store its source. Avoid
    // silently exporting those totals or adding the same water on the first refresh.
    const previousSync = raw.lastHealthSync;
    const untrackedWater = previousSync?.origin === 'health-connect' &&
        !previousSync.waterSourcesTracked && previousSync.counts?.water &&
        previousSync.from && previousSync.to ? { from: previousSync.from, to: previousSync.to } : null;

    // 5. Sanitize dailyLogs
    const dailyLogs: Record<string, DayLog> = {};
    if (isPlainObj(raw.dailyLogs)) {
        for (const [dateKey, rawLog] of Object.entries(raw.dailyLogs)) {
            if (!isValidDateKey(dateKey) || !isPlainObj(rawLog)) continue;
            const rawMeals: Record<string, unknown> = isPlainObj(rawLog.meals) ? rawLog.meals : {};
            const meals: DayMeals = {
                breakfast: sanitizeFoodList(rawMeals.breakfast),
                lunch: sanitizeFoodList(rawMeals.lunch),
                dinner: sanitizeFoodList(rawMeals.dinner),
                snacks: sanitizeFoodList(rawMeals.snacks)
            };
            const dayLog: DayLog = {
                ...(rawLog as unknown as DayLog),
                meals,
                water:
                    Number.isFinite(Number(rawLog.water)) && Number(rawLog.water) >= 0
                        ? Number(rawLog.water)
                        : 0
            };
            const importedWater = rawLog.healthConnectWaterMl;
            if (!Number.isSafeInteger(importedWater) || Number(importedWater) <= 0 ||
                Number(importedWater) > Math.round(dayLog.water * 1000)) delete dayLog.healthConnectWaterMl;
            const unclassified = untrackedWater && dateKey >= untrackedWater.from &&
                dateKey <= untrackedWater.to && !dayLog.healthConnectWaterMl
                ? Math.round(dayLog.water * 1000) : rawLog.legacyWaterMl;
            if (typeof unclassified === 'number' && Number.isSafeInteger(unclassified) && unclassified > 0 &&
                unclassified + (dayLog.healthConnectWaterMl || 0) <= Math.round(dayLog.water * 1000)) {
                dayLog.legacyWaterMl = unclassified;
            } else delete dayLog.legacyWaterMl;
            if (typeof rawLog.notes === 'string') dayLog.notes = rawLog.notes;
            else delete dayLog.notes;
            if (
                rawLog.dayType !== undefined &&
                !['standard', 'training', 'rest', 'refeed'].includes(String(rawLog.dayType))
            ) {
                delete dayLog.dayType;
            }
            if (Array.isArray(rawLog.caffeine)) {
                dayLog.caffeine = rawLog.caffeine
                    .filter(
                        (c): c is CaffeineEntry =>
                            Boolean(
                                isPlainObj(c) &&
                                    Number.isFinite(Number(c.mg)) &&
                                    Number(c.mg) > 0
                            )
                    )
                    .map(c => ({
                        id: typeof c.id === 'string' && c.id.trim() ? c.id : createDiaryEntryId(),
                        name: typeof c.name === 'string' && c.name.trim() ? c.name.trim() : 'Caffeine',
                        mg: Math.min(1000, Math.round(Number(c.mg))),
                        time: typeof c.time === 'string' && /^\d{2}:\d{2}$/.test(c.time) ? c.time : '09:00',
                        timestamp: typeof c.timestamp === 'string' ? c.timestamp : undefined
                    }));
            } else {
                delete dayLog.caffeine;
            }
            if (Array.isArray(rawLog.exercise)) {
                dayLog.exercise = rawLog.exercise
                    .filter((e): e is ExerciseEntry => isPlainObj(e))
                    .map(e => ({
                        id: typeof e.id === 'string' && e.id.trim() ? e.id : createDiaryEntryId(),
                        name: typeof e.name === 'string' && e.name.trim() ? e.name.trim() : 'Exercise',
                        calories: Math.round(toNonNeg(e.calories)),
                        minutes:
                            e.minutes !== null &&
                            e.minutes !== undefined &&
                            Number.isFinite(Number(e.minutes)) &&
                            Number(e.minutes) > 0
                                ? Math.round(Number(e.minutes))
                                : null,
                        ...(typeof e.source === 'string' ? { source: e.source } : {})
                    }));
            } else {
                delete dayLog.exercise;
            }
            if (Array.isArray(rawLog.feelingTags)) {
                dayLog.feelingTags = rawLog.feelingTags.filter(
                    (tag): tag is string => typeof tag === 'string' && tag.trim().length > 0
                );
            } else {
                delete dayLog.feelingTags;
            }
            if (Array.isArray(rawLog.skippedRecurringIds)) {
                dayLog.skippedRecurringIds = rawLog.skippedRecurringIds.filter(
                    (id): id is string => typeof id === 'string' && id.trim().length > 0
                );
            } else {
                delete dayLog.skippedRecurringIds;
            }
            dailyLogs[dateKey] = dayLog;
        }
    }

    // 6. Sanitize weightHistory & strengthHistory (defaulting to [] — never fake entries)
    const weightHistory: WeightRecord[] = Array.isArray(raw.weightHistory)
        ? raw.weightHistory
              .filter(
                  (w): w is WeightRecord =>
                      Boolean(
                          isPlainObj(w) &&
                              isValidDateKey(w.date) &&
                              Number.isFinite(Number(w.value)) &&
                              Number(w.value) > 0
                      )
              )
              .map(w => {
                  const wUnit: WeightUnit = /^kg/i.test(String(w.unit || '')) ? 'kg' : 'lbs';
                  const rec: WeightRecord = {
                      date: w.date,
                      value: Number(w.value),
                      unit: wUnit
                  };
                  if (w.source !== undefined) rec.source = String(w.source);
                  return rec;
              })
        : [];

    const strengthHistory: StrengthRecord[] = Array.isArray(raw.strengthHistory)
        ? raw.strengthHistory
              .filter(
                  (s): s is StrengthRecord =>
                      Boolean(isPlainObj(s) && isValidDateKey(s.date) && Number.isFinite(Number(s.rating)))
              )
              .map(s => ({
                  date: s.date,
                  rating: Number(s.rating),
                  notes: typeof s.notes === 'string' ? s.notes : ''
              }))
        : [];

    const liftHistory: LiftEntry[] = Array.isArray(raw.liftHistory)
        ? raw.liftHistory
              .filter(
                  (l): l is LiftEntry =>
                      Boolean(
                          isPlainObj(l) &&
                              isValidDateKey(l.date) &&
                              typeof l.lift === 'string' &&
                              l.lift.trim() &&
                              Number.isFinite(Number(l.weight)) &&
                              Number(l.weight) > 0 &&
                              Number.isFinite(Number(l.reps)) &&
                              Number(l.reps) >= 1
                      )
              )
              .map(l => ({
                  id: typeof l.id === 'string' && l.id.trim() ? l.id : createDiaryEntryId(),
                  date: l.date,
                  lift: l.lift.trim(),
                  weight: Math.round(Number(l.weight) * 10) / 10,
                  unit: /^kg/i.test(String(l.unit || '')) ? 'kg' : 'lbs',
                  reps: Math.max(1, Math.min(30, Math.round(Number(l.reps)))),
                  notes: typeof l.notes === 'string' ? l.notes.trim() : undefined
              }))
        : [];

    const measurementHistory: BodyMeasurementRecord[] = Array.isArray(raw.measurementHistory)
        ? raw.measurementHistory.filter(
              (m): m is BodyMeasurementRecord => Boolean(isPlainObj(m) && isValidDateKey(m.date))
          )
        : [];

    // 7. Sanitize savedMeals (defaulting servings yield to 1)
    const savedMeals: SavedMeal[] = Array.isArray(raw.savedMeals)
        ? raw.savedMeals
              .filter((m): m is SavedMeal => Boolean(isPlainObj(m) && Array.isArray(m.items)))
              .map(m => ({
                  ...m,
                  id:
                      typeof m.id === 'string' && m.id.trim()
                          ? m.id.trim()
                          : typeof (m.id as unknown) === 'number' && Number.isFinite(m.id as unknown as number)
                            ? String(m.id)
                            : createDiaryEntryId(),
                  name: typeof m.name === 'string' && m.name.trim() ? m.name : 'Saved meal',
                  items: sanitizeFoodList(m.items),
                  servings:
                      Number.isFinite(Number(m.servings)) && Number(m.servings) > 0
                          ? Number(m.servings)
                          : 1,
                  cookedWeightG:
                      Number.isFinite(Number(m.cookedWeightG)) && Number(m.cookedWeightG) > 0
                          ? Number(m.cookedWeightG)
                          : undefined
              }))
        : [];

    // 7a. Sanitize dayTemplates & groceryList
    const dayTemplates: DayTemplate[] = Array.isArray(raw.dayTemplates)
        ? raw.dayTemplates
              .filter((t): t is DayTemplate => Boolean(isPlainObj(t) && isPlainObj(t.meals)))
              .map(t => ({
                  id: typeof t.id === 'string' && t.id.trim() ? t.id : `tpl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                  name: typeof t.name === 'string' && t.name.trim() ? t.name.trim() : 'Day template',
                  dayType: t.dayType === 'training' || t.dayType === 'rest' || t.dayType === 'refeed' ? t.dayType : undefined,
                  meals: {
                      breakfast: sanitizeFoodList(t.meals.breakfast),
                      lunch: sanitizeFoodList(t.meals.lunch),
                      dinner: sanitizeFoodList(t.meals.dinner),
                      snacks: sanitizeFoodList(t.meals.snacks)
                  },
                  createdAt: typeof t.createdAt === 'number' && Number.isFinite(t.createdAt) ? t.createdAt : Date.now(),
                  lastUsedAt: typeof t.lastUsedAt === 'number' && Number.isFinite(t.lastUsedAt) ? t.lastUsedAt : undefined
              }))
        : [];

    const validGroceryCats: GroceryCategory[] = ['produce', 'protein', 'dairy', 'grains', 'pantry', 'other'];
    const groceryList: GroceryItem[] = Array.isArray(raw.groceryList)
        ? raw.groceryList
              .filter((g): g is GroceryItem => Boolean(isPlainObj(g) && typeof g.name === 'string' && g.name.trim()))
              .map(g => ({
                  id: typeof g.id === 'string' && g.id.trim() ? g.id : `groc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                  name: g.name.trim(),
                  amountText: typeof g.amountText === 'string' ? g.amountText : '',
                  category: validGroceryCats.includes(g.category) ? g.category : 'other',
                  checked: Boolean(g.checked),
                  custom: Boolean(g.custom),
                  ...(typeof g.ingredientKey === 'string' && Number.isFinite(g.plannedQuantity) && g.plannedQuantity! > 0
                      ? { ingredientKey: g.ingredientKey, plannedQuantity: g.plannedQuantity } : {})
              }))
        : [];

    // 7b. Sanitize recurringItems & favoriteFoods
    const validMeals: MealSlot[] = ['breakfast', 'lunch', 'dinner', 'snacks'];
    const validSchedules: RecurringSchedule[] = ['daily', 'weekdays', 'weekends', 'training', 'rest'];
    const recurringItems: RecurringItem[] = [];
    if (Array.isArray(raw.recurringItems)) {
        for (const r of raw.recurringItems) {
            if (!isPlainObj(r)) continue;
            const food = sanitizeFoodObj(r.food);
            if (!food) continue;
            recurringItems.push({
                id:
                    typeof r.id === 'string' && r.id.trim()
                        ? r.id
                        : `rec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                food,
                meal: validMeals.includes(r.meal as MealSlot) ? (r.meal as MealSlot) : 'breakfast',
                schedule: validSchedules.includes(r.schedule as RecurringSchedule)
                    ? (r.schedule as RecurringSchedule)
                    : 'daily',
                enabled: r.enabled !== false,
                startDate: isValidDateKey(r.startDate) ? r.startDate : localDateKey(),
                createdAt:
                    typeof r.createdAt === 'number' && Number.isFinite(r.createdAt) ? r.createdAt : Date.now()
            });
        }
    }

    const favoriteFoods: FoodItem[] = sanitizeFoodList(raw.favoriteFoods);

    // 8. Sanitize foodFrequency, customPacks, barcodeCache, activity
    const foodFrequency: Record<string, FoodFrequencyEntry> = {};
    if (isPlainObj(raw.foodFrequency)) {
        for (const [k, v] of Object.entries(raw.foodFrequency)) {
            if (!isPlainObj(v)) continue;
            const food = sanitizeFoodObj(v.food);
            if (!food) continue;
            const entry: FoodFrequencyEntry = {
                food,
                count: Math.round(toNonNeg(v.count)),
                meals: Array.isArray(v.meals)
                    ? v.meals.filter((m): m is string => typeof m === 'string' && m.trim().length > 0)
                    : []
            };
            if (typeof v.lastUsed === 'string') entry.lastUsed = v.lastUsed;
            if (v.lastUsedAt !== undefined && Number.isFinite(Number(v.lastUsedAt))) {
                entry.lastUsedAt = Number(v.lastUsedAt);
            }
            if (v.lastLogged !== undefined && Number.isFinite(Number(v.lastLogged))) {
                entry.lastLogged = Number(v.lastLogged);
            }
            Object.defineProperty(foodFrequency, k, {
                value: entry,
                writable: true,
                enumerable: true,
                configurable: true
            });
        }
    }

    const customPacks: FoodItem[] = sanitizeFoodList(raw.customPacks).map(f =>
        f.id ? f : { ...f, id: createDiaryEntryId() }
    );

    const barcodeCache: Record<string, FoodItem> = {};
    if (isPlainObj(raw.barcodeCache)) {
        for (const [k, v] of Object.entries(raw.barcodeCache)) {
            if (isProtoKey(k)) continue;
            const food = sanitizeFoodObj(v);
            if (food) barcodeCache[k] = food;
        }
    }

    const activity: Record<string, ActivityRecord> = {};
    if (isPlainObj(raw.activity)) {
        for (const [k, v] of Object.entries(raw.activity)) {
            if (!isValidDateKey(k) || !isPlainObj(v)) continue;
            const rec: ActivityRecord = {};
            if (v.steps !== undefined && Number.isFinite(Number(v.steps)) && Number(v.steps) >= 0) {
                rec.steps = Math.round(Number(v.steps));
            }
            if (v.caloriesOut !== undefined && Number.isFinite(Number(v.caloriesOut)) && Number(v.caloriesOut) >= 0) {
                rec.caloriesOut = Math.round(Number(v.caloriesOut));
            }
            if (typeof v.basalKcal === 'number' && Number.isFinite(v.basalKcal) && v.basalKcal > 0) {
                rec.basalKcal = Math.round(v.basalKcal);
            }
            if (typeof v.caloriesOutEstimated === 'boolean') rec.caloriesOutEstimated = v.caloriesOutEstimated;
            if (v.bodyFat !== undefined && Number.isFinite(Number(v.bodyFat)) && Number(v.bodyFat) > 0) {
                rec.bodyFat = Number(v.bodyFat);
            }
            if (typeof v.source === 'string') rec.source = v.source;
            activity[k] = rec;
        }
    }

    const mealPlans: MealPlans = {};
    if (isPlainObj(raw.mealPlans)) {
        for (const [date, slots] of Object.entries(raw.mealPlans)) {
            if (!isValidDateKey(date) || !isPlainObj(slots)) continue;
            for (const meal of validMeals) {
                const p = slots[meal];
                if (!p || typeof p.id !== 'string' || !p.id.trim() ||
                    !Number.isSafeInteger(p.revision) || p.revision < 1 ||
                    !Array.isArray(p.foods) || !p.foods.length || !p.foods.every(isValidPlanFood)) continue;
                const foods = sanitizeFoodList(p.foods).map(planFoodSnapshot);
                (mealPlans[date] ??= {})[meal] = { id: p.id, revision: p.revision, foods };
            }
        }
    }
    const myBowls: Record<string, number> = {};
    if (isPlainObj(raw.myBowls)) {
        for (const [key, grams] of Object.entries(raw.myBowls)) {
            if (key.startsWith('bowl:') && validBowlWeight(grams)) myBowls[key] = grams;
        }
    }

    const next: AppState = {
        fasting,
        multiAddEnabled: Boolean(raw.multiAddEnabled),
        targets,
        currentDate: isValidDateKey(raw.currentDate) ? raw.currentDate : localDateKey(),
        dailyLogs,
        mealPlans,
        myBowls,
        bodyProfile,
        weightHistory,
        weighInFrequency:
            Number.isFinite(Number(raw.weighInFrequency)) && Number(raw.weighInFrequency) > 0
                ? Number(raw.weighInFrequency)
                : 7,
        strengthHistory,
        liftHistory,
        measurementHistory,
        foodFrequency,
        customPacks,
        savedMeals,
        dayTemplates,
        groceryList,
        recurringItems,
        favoriteFoods,
        barcodeCache,
        activity,
        settings,
        lastHealthImport:
            raw.lastHealthImport && typeof raw.lastHealthImport === 'object'
                ? raw.lastHealthImport
                : null,
        lastHealthSync:
            previousSync && typeof previousSync === 'object' ? { ...previousSync, waterSourcesTracked: true } : null,
        goalWeight:
            raw.goalWeight !== undefined &&
            raw.goalWeight !== null &&
            Number.isFinite(Number(raw.goalWeight)) &&
            Number(raw.goalWeight) > 0
                ? Number(raw.goalWeight)
                : null,
        bestStreak:
            typeof raw.bestStreak === 'number' && Number.isFinite(raw.bestStreak) && raw.bestStreak >= 0
                ? raw.bestStreak
                : 0,
        game: sanitizeGameState(raw.game),
        activeTab: typeof raw.activeTab === 'string' && raw.activeTab ? raw.activeTab : 'nutrition',
        calorieDisplayMode: raw.calorieDisplayMode === 'remaining' ? 'remaining' : 'consumed',
        expandedMeals:
            raw.expandedMeals && typeof raw.expandedMeals === 'object' && !Array.isArray(raw.expandedMeals)
                ? { ...base.expandedMeals, ...raw.expandedMeals }
                : base.expandedMeals,
        progressRange:
            Number.isFinite(Number(raw.progressRange)) && Number(raw.progressRange) > 0
                ? Number(raw.progressRange)
                : 30,
        progressSubTab:
            typeof raw.progressSubTab === 'string' && raw.progressSubTab ? raw.progressSubTab : 'weight',
        insightsRange: [1, 7, 14, 30].includes(Number(raw.insightsRange))
            ? Number(raw.insightsRange)
            : 7
    };

    if (typeof raw.onboarded === 'boolean') {
        next.onboarded = raw.onboarded;
    }
    if (typeof raw.healthBannerDismissed === 'boolean') {
        next.healthBannerDismissed = raw.healthBannerDismissed;
    }

    ensureUniqueDiaryEntryIds(next);
    pruneFoodFrequency(next);
    return next;
}

// ============================================================================
// IndexedDB Asynchronous Backup Mirror (ITP Eviction Recovery)
// ============================================================================

function openMacroFlowIdb(): Promise<IDBDatabase | null> {
    const idb = getSafeIndexedDB();
    if (!idb) {
        return Promise.resolve(null);
    }
    return new Promise<IDBDatabase | null>(resolve => {
        try {
            const req = idb.open(IDB_NAME, 1);
            req.onupgradeneeded = () => {
                const db = req.result;
                if (!db.objectStoreNames.contains(IDB_STORE)) {
                    db.createObjectStore(IDB_STORE);
                }
            };
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => resolve(null);
            req.onblocked = () => resolve(null);
        } catch (_e) {
            resolve(null);
        }
    });
}

async function idbMirrorSave(serializedState?: string): Promise<boolean> {
    const db = await openMacroFlowIdb();
    if (!db) return false;
    const payload = serializedState ?? JSON.stringify(appState);
    return new Promise<boolean>(resolve => {
        try {
            const tx = db.transaction(IDB_STORE, 'readwrite');
            const store = tx.objectStore(IDB_STORE);
            store.put(payload, IDB_STATE_KEY);
            tx.oncomplete = () => {
                db.close();
                resolve(true);
            };
            tx.onerror = () => {
                db.close();
                resolve(false);
            };
            tx.onabort = () => {
                db.close();
                resolve(false);
            };
        } catch (_e) {
            try {
                db.close();
            } catch (_err) {}
            resolve(false);
        }
    });
}

async function idbLoadFallback(): Promise<string | null> {
    const db = await openMacroFlowIdb();
    if (!db) return null;
    return new Promise<string | null>(resolve => {
        try {
            const tx = db.transaction(IDB_STORE, 'readonly');
            const store = tx.objectStore(IDB_STORE);
            const req = store.get(IDB_STATE_KEY);
            req.onsuccess = () => {
                const res = typeof req.result === 'string' ? req.result : null;
                db.close();
                resolve(res);
            };
            req.onerror = () => {
                db.close();
                resolve(null);
            };
        } catch (_e) {
            try {
                db.close();
            } catch (_err) {}
            resolve(null);
        }
    });
}

async function idbClearMirror(): Promise<boolean> {
    const db = await openMacroFlowIdb();
    if (!db) return false;
    return new Promise<boolean>(resolve => {
        try {
            const tx = db.transaction(IDB_STORE, 'readwrite');
            tx.objectStore(IDB_STORE).delete(IDB_STATE_KEY);
            tx.oncomplete = () => {
                db.close();
                resolve(true);
            };
            tx.onerror = () => {
                db.close();
                resolve(false);
            };
        } catch (_e) {
            try {
                db.close();
            } catch (_err) {}
            resolve(false);
        }
    });
}

async function recoverStateFromIndexedDBIfNeeded(): Promise<boolean> {
    const existing: string | null = safeStorageGet(LOCAL_STORAGE_KEY) || null;
    if (existing) return false;

    const fallbackJson = await idbLoadFallback();
    if (!fallbackJson) return false;
    try {
        const parsed = JSON.parse(fallbackJson) as Partial<AppState>;
        appState = migrateAndSanitizeState(parsed);
        appState.currentDate = localDateKey();
        safeStorageSet(LOCAL_STORAGE_KEY, JSON.stringify(appState));
        applyTheme(getThemePreference());
        return true;
    } catch (_e) {
        return false;
    }
}

// ============================================================================
// Synchronous LocalStorage Persistence & Clean Import Replacement
// ============================================================================

let idbMirrorPendingPayload: string | null = null;
let idbMirrorTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleIdbMirrorSave(serialized: string): void {
    if (!serialized || !getSafeIndexedDB()) return;
    idbMirrorPendingPayload = serialized;
    if (idbMirrorTimer !== null) return;
    const flush = (): void => {
        idbMirrorTimer = null;
        const payload = idbMirrorPendingPayload;
        idbMirrorPendingPayload = null;
        if (payload) void idbMirrorSave(payload);
    };
    const ric =
        typeof window !== 'undefined' && typeof (window as any).requestIdleCallback === 'function'
            ? (window as any).requestIdleCallback
            : null;
    if (ric) {
        idbMirrorTimer = setTimeout((): void => {
            ric(flush, { timeout: 600 });
        }, 120);
    } else {
        idbMirrorTimer = setTimeout(flush, 150);
    }
}

function saveStateToLocalStorage(): void {
    pruneFoodFrequency(appState);
    persistAppState(appState);
}

// Publish a staged edit only after the local write succeeds. The existing
// in-memory fallback still works in privacy-restricted browser contexts.
function commitMealChanges(changes: Partial<AppState>): boolean {
    if (!persistAppState({ ...appState, ...changes })) return false;
    Object.assign(appState, changes);
    return true;
}

function persistAppState(state: AppState): boolean {
    let serialized = '';
    try {
        serialized = JSON.stringify(state);
    } catch (e) {
        console.error('Could not serialize MacroFlow data:', e);
        showToast('Could not save these changes.', true);
        return false;
    }
    const res = safeStorageSet(LOCAL_STORAGE_KEY, serialized);
    if (!res.ok) {
        console.error('Could not save MacroFlow data:', res.error);
        const toastFn = (
            typeof globalThis !== 'undefined'
                ? (globalThis as Record<string, unknown>).showToast
                : undefined
        ) as ((msg: string, isError?: boolean) => void) | undefined;
        if (typeof toastFn === 'function') {
            toastFn('Could not save — browser storage may be full or blocked.', true);
        }
        // Existing writes still use the backup mirror on quota failure.
        if (state === appState) scheduleIdbMirrorSave(serialized);
        return false;
    }
    scheduleIdbMirrorSave(serialized);
    return true;
}

function loadStateFromLocalStorage(): boolean {
    const data: string | null = safeStorageGet(LOCAL_STORAGE_KEY) || null;
    if (data) {
        try {
            const parsed = JSON.parse(data) as Partial<AppState>;
            appState = migrateAndSanitizeState(parsed);
            applyTheme(getThemePreference());
            return true;
        } catch (e) {
            console.warn('Corrupt local storage database. Reverting...', e);
        }
    }
    applyTheme(getThemePreference());
    return false;
}

function replaceStateFromImport(raw: Partial<AppState>): AppState {
    appState = migrateAndSanitizeState(raw);
    appState.currentDate = localDateKey();
    applyTheme(getThemePreference());
    saveStateToLocalStorage();
    return appState;
}

// ============================================================================
// Theme Preference Controller (`system` | `light` | `dark`)
// ============================================================================

function getThemePreference(): ThemePreference {
    const raw = appState?.settings?.theme;
    return isValidThemePreference(raw) ? raw : 'system';
}

function resolveTheme(pref: ThemePreference = getThemePreference()): 'light' | 'dark' {
    if (pref === 'light' || pref === 'dark') return pref;
    const prefersDark =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        Boolean(window.matchMedia('(prefers-color-scheme: dark)')?.matches);
    return prefersDark ? 'dark' : 'light';
}

function applyTheme(pref?: ThemePreference): void {
    const chosen: ThemePreference = isValidThemePreference(pref) ? pref : getThemePreference();
    const resolved = resolveTheme(chosen);
    const themeColor = resolved === 'dark' ? '#000000' : '#f3f5f8';

    if (typeof document === 'undefined') return;

    if (document.documentElement && typeof document.documentElement.setAttribute === 'function') {
        document.documentElement.setAttribute('data-theme', resolved);
        document.documentElement.setAttribute('data-theme-pref', chosen);
    }

    if (typeof document.querySelectorAll === 'function') {
        const metas = document.querySelectorAll('meta[name="theme-color"]');
        metas.forEach(meta => {
            if (typeof meta.setAttribute === 'function') {
                meta.setAttribute('content', themeColor);
            }
        });

        const segBtns = document.querySelectorAll(
            '#settings-theme-seg button, #theme-seg button, [data-theme-option], [data-theme-pref]'
        );
        segBtns.forEach(btn => {
            const val =
                btn.getAttribute('data-theme-option') ||
                btn.getAttribute('data-theme-pref') ||
                btn.getAttribute('data-value') ||
                btn.getAttribute('data-theme') ||
                (btn as HTMLElement).dataset?.meal;
            if (!val) return;
            const active = val === chosen;
            btn.classList?.toggle('is-active', active);
            btn.setAttribute?.('aria-pressed', String(active));
        });
    }

    const modes: ThemePreference[] = ['system', 'light', 'dark'];
    for (const mode of modes) {
        const active = mode === chosen;
        for (const prefix of ['theme-btn-', 'settings-theme-']) {
            if (typeof document.querySelector === 'function') {
                const btn = document.querySelector(`#${prefix}${mode}`);
                if (btn) {
                    btn.classList?.toggle('is-active', active);
                    btn.setAttribute?.('aria-pressed', String(active));
                }
            }
        }
    }

    if (typeof syncAndroidSystemBars === 'function') {
        syncAndroidSystemBars(resolved);
    }
}

function setThemePreference(pref: ThemePreference): void {
    const valid: ThemePreference = isValidThemePreference(pref) ? pref : 'system';
    appState.settings = { ...(appState.settings || {}), theme: valid };
    applyTheme(valid);
    saveStateToLocalStorage();
}
