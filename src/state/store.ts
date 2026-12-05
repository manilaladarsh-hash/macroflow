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

const LB_PER_KG = 2.20462;

const CONFIG: MacroFlowConfig =
    typeof window !== 'undefined' && window.MACROFLOW_CONFIG ? window.MACROFLOW_CONFIG : {};
const GEMINI_KEY_STORAGE = 'macroflow_gemini_key';
const USDA_KEY_STORAGE = 'macroflow_usda_key';
const LOCAL_STORAGE_KEY = 'macroflow_v2_state';

const IDB_NAME = 'macroflow_db';
const IDB_STORE = 'kv';
const IDB_STATE_KEY = 'state_v3';
const FOOD_FREQUENCY_MAX = 300;

const GEMINI_MODELS: string[] = CONFIG.geminiModel
    ? [CONFIG.geminiModel]
    : ['gemini-flash-latest', 'gemini-3.8-flash', 'gemini-2.5-flash'];
let geminiModelIndex = 0;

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
    memoryFallbackStorage[key] = value;
    try {
        if (typeof localStorage !== 'undefined' && localStorage) {
            localStorage.setItem(key, value);
            return { ok: true, sandboxed: false };
        }
        return { ok: true, sandboxed: true };
    } catch (e) {
        if (isStorageSecurityError(e)) {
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

function localDateKey(date: Date = new Date()): string {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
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
                if (!entry.id || seen.has(entry.id)) {
                    entry.id = createDiaryEntryId();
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

    // 1. Deep-merge targets onto v3 defaults (populating fiber: 28, sugarMax: 50, saturatedFatMax: 22, etc.)
    const targets: MacroTargets = { ...base.targets };
    if (raw.targets && typeof raw.targets === 'object' && !Array.isArray(raw.targets)) {
        for (const [k, v] of Object.entries(raw.targets)) {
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
    const rawFasting: Partial<FastingState> =
        raw.fasting && typeof raw.fasting === 'object' ? raw.fasting : {};
    const fasting: FastingState = {
        isFasting: Boolean(rawFasting.isFasting),
        startDate: typeof rawFasting.startDate === 'string' ? rawFasting.startDate : null,
        targetHours:
            Number.isFinite(Number(rawFasting.targetHours)) && Number(rawFasting.targetHours) > 0
                ? Number(rawFasting.targetHours)
                : 16,
        history: Array.isArray(rawFasting.history)
            ? rawFasting.history.filter(
                  (h): h is FastRecord =>
                      Boolean(
                          h &&
                              typeof h.startDate === 'string' &&
                              typeof h.endDate === 'string' &&
                              Number.isFinite(Number(h.targetHours)) &&
                              Number.isFinite(Number(h.completedHours))
                      )
              )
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
        insightsCustomStart:
            typeof rawSettings.insightsCustomStart === 'string' ? rawSettings.insightsCustomStart : null,
        insightsCustomEnd:
            typeof rawSettings.insightsCustomEnd === 'string' ? rawSettings.insightsCustomEnd : null,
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
            Number.isFinite(Number(rawSettings.goalPacePct))
                ? Math.max(-1.25, Math.min(0.75, Number(rawSettings.goalPacePct)))
                : undefined,
        goalTargetDate:
            typeof rawSettings.goalTargetDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rawSettings.goalTargetDate)
                ? rawSettings.goalTargetDate
                : null,
        goalRefeedDays:
            Number.isFinite(Number(rawSettings.goalRefeedDays))
                ? Math.max(0, Math.min(2, Math.round(Number(rawSettings.goalRefeedDays))))
                : 0
    };

    // 5. Sanitize dailyLogs
    const dailyLogs: Record<string, DayLog> = {};
    if (raw.dailyLogs && typeof raw.dailyLogs === 'object' && !Array.isArray(raw.dailyLogs)) {
        for (const [dateKey, rawLog] of Object.entries(raw.dailyLogs)) {
            if (!rawLog || typeof rawLog !== 'object') continue;
            const rawMeals = rawLog.meals && typeof rawLog.meals === 'object' ? rawLog.meals : {};
            const meals: DayMeals = {
                breakfast: Array.isArray(rawMeals.breakfast) ? rawMeals.breakfast : [],
                lunch: Array.isArray(rawMeals.lunch) ? rawMeals.lunch : [],
                dinner: Array.isArray(rawMeals.dinner) ? rawMeals.dinner : [],
                snacks: Array.isArray(rawMeals.snacks) ? rawMeals.snacks : []
            };
            const dayLog: DayLog = {
                ...rawLog,
                meals,
                water:
                    Number.isFinite(Number(rawLog.water)) && Number(rawLog.water) >= 0
                        ? Number(rawLog.water)
                        : 0
            };
            if (Array.isArray(rawLog.caffeine)) {
                dayLog.caffeine = rawLog.caffeine
                    .filter(
                        (c): c is CaffeineEntry =>
                            Boolean(
                                c &&
                                    typeof c === 'object' &&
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
            }
            if (Array.isArray(rawLog.exercise)) {
                dayLog.exercise = rawLog.exercise;
            }
            if (Array.isArray(rawLog.feelingTags)) {
                dayLog.feelingTags = rawLog.feelingTags.filter(
                    (tag): tag is string => typeof tag === 'string' && tag.trim().length > 0
                );
            }
            if (Array.isArray(rawLog.skippedRecurringIds)) {
                dayLog.skippedRecurringIds = rawLog.skippedRecurringIds.filter(
                    (id): id is string => typeof id === 'string' && id.trim().length > 0
                );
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
                          w &&
                              typeof w.date === 'string' &&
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
                      Boolean(s && typeof s.date === 'string' && Number.isFinite(Number(s.rating)))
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
                          l &&
                              typeof l === 'object' &&
                              typeof l.date === 'string' &&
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
              (m): m is BodyMeasurementRecord =>
                  Boolean(m && typeof m === 'object' && typeof m.date === 'string')
          )
        : [];

    // 7. Sanitize savedMeals (defaulting servings yield to 1)
    const savedMeals: SavedMeal[] = Array.isArray(raw.savedMeals)
        ? raw.savedMeals
              .filter((m): m is SavedMeal => Boolean(m && typeof m === 'object' && Array.isArray(m.items)))
              .map(m => ({
                  ...m,
                  id: m.id || createDiaryEntryId(),
                  name: typeof m.name === 'string' && m.name.trim() ? m.name : 'Saved meal',
                  items: m.items,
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
              .filter((t): t is DayTemplate => Boolean(t && typeof t === 'object' && t.meals && typeof t.meals === 'object'))
              .map(t => ({
                  id: typeof t.id === 'string' && t.id.trim() ? t.id : `tpl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                  name: typeof t.name === 'string' && t.name.trim() ? t.name.trim() : 'Day template',
                  dayType: t.dayType === 'training' || t.dayType === 'rest' || t.dayType === 'refeed' ? t.dayType : undefined,
                  meals: {
                      breakfast: Array.isArray(t.meals.breakfast) ? t.meals.breakfast : [],
                      lunch: Array.isArray(t.meals.lunch) ? t.meals.lunch : [],
                      dinner: Array.isArray(t.meals.dinner) ? t.meals.dinner : [],
                      snacks: Array.isArray(t.meals.snacks) ? t.meals.snacks : []
                  },
                  createdAt: typeof t.createdAt === 'number' && Number.isFinite(t.createdAt) ? t.createdAt : Date.now(),
                  lastUsedAt: typeof t.lastUsedAt === 'number' && Number.isFinite(t.lastUsedAt) ? t.lastUsedAt : undefined
              }))
        : [];

    const validGroceryCats: GroceryCategory[] = ['produce', 'protein', 'dairy', 'grains', 'pantry', 'other'];
    const groceryList: GroceryItem[] = Array.isArray(raw.groceryList)
        ? raw.groceryList
              .filter((g): g is GroceryItem => Boolean(g && typeof g === 'object' && typeof g.name === 'string' && g.name.trim()))
              .map(g => ({
                  id: typeof g.id === 'string' && g.id.trim() ? g.id : `groc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                  name: g.name.trim(),
                  amountText: typeof g.amountText === 'string' ? g.amountText : '',
                  category: validGroceryCats.includes(g.category) ? g.category : 'other',
                  checked: Boolean(g.checked),
                  custom: Boolean(g.custom)
              }))
        : [];

    // 7b. Sanitize recurringItems & favoriteFoods
    const validMeals: MealSlot[] = ['breakfast', 'lunch', 'dinner', 'snacks'];
    const validSchedules: RecurringSchedule[] = ['daily', 'weekdays', 'weekends', 'training', 'rest'];
    const recurringItems: RecurringItem[] = Array.isArray(raw.recurringItems)
        ? raw.recurringItems
              .filter(
                  (r): r is RecurringItem =>
                      Boolean(r && typeof r === 'object' && r.food && typeof r.food.name === 'string' && r.food.name.trim())
              )
              .map(r => ({
                  id: typeof r.id === 'string' && r.id.trim() ? r.id : `rec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                  food: r.food,
                  meal: validMeals.includes(r.meal) ? r.meal : 'breakfast',
                  schedule: validSchedules.includes(r.schedule) ? r.schedule : 'daily',
                  enabled: r.enabled !== false,
                  startDate:
                      typeof r.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.startDate)
                          ? r.startDate
                          : localDateKey(),
                  createdAt:
                      typeof r.createdAt === 'number' && Number.isFinite(r.createdAt)
                          ? r.createdAt
                          : Date.now()
              }))
        : [];

    const favoriteFoods: FoodItem[] = Array.isArray(raw.favoriteFoods)
        ? raw.favoriteFoods.filter(
              (f): f is FoodItem => Boolean(f && typeof f === 'object' && typeof f.name === 'string' && f.name.trim())
          )
        : [];

    // 8. Sanitize foodFrequency, customPacks, barcodeCache, activity
    const foodFrequency: Record<string, FoodFrequencyEntry> =
        raw.foodFrequency && typeof raw.foodFrequency === 'object' && !Array.isArray(raw.foodFrequency)
            ? { ...raw.foodFrequency }
            : {};

    const customPacks: FoodItem[] = Array.isArray(raw.customPacks) ? raw.customPacks.slice() : [];

    const barcodeCache: Record<string, FoodItem> =
        raw.barcodeCache && typeof raw.barcodeCache === 'object' && !Array.isArray(raw.barcodeCache)
            ? { ...raw.barcodeCache }
            : {};

    const activity: Record<string, ActivityRecord> =
        raw.activity && typeof raw.activity === 'object' && !Array.isArray(raw.activity)
            ? { ...raw.activity }
            : {};

    const next: AppState = {
        fasting,
        multiAddEnabled: Boolean(raw.multiAddEnabled),
        targets,
        currentDate:
            typeof raw.currentDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.currentDate)
                ? raw.currentDate
                : localDateKey(),
        dailyLogs,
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
            raw.lastHealthSync && typeof raw.lastHealthSync === 'object' ? raw.lastHealthSync : null,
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
        insightsRange: [7, 14, 30].includes(Number(raw.insightsRange))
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

function saveStateToLocalStorage(): void {
    pruneFoodFrequency(appState);
    let serialized = '';
    try {
        serialized = JSON.stringify(appState);
    } catch (e) {
        console.error('Could not serialize MacroFlow data:', e);
        return;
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
    }
    if (serialized && getSafeIndexedDB()) {
        void idbMirrorSave(serialized);
    }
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
    const themeColor = resolved === 'dark' ? '#0b0e13' : '#f3f5f8';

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
