// MacroFlow v3.0 — Today / Diary, Concentric Rings, Secondary Macros, Meal Cards,
// Quick Log, + Log Sheet, Repeat Meal, Exercise, Water, Micronutrients (with UL warnings) & Entry Editor.
// Compiled via `tsconfig.json` (`"outFile": "dist/app.js"`, shared global scope — no ES module syntax).

interface DayTotalsSummary {
    calories: number;
    protein: number;
    carbs: number;
    fats: number;
    fiber: number;
    sugar: number;
    addedSugar: number;
    saturatedFat: number;
    netCarbs: number;
    itemCount: number;
}

type QuickLogItem =
    | { kind: 'meal'; meal: SavedMeal }
    | { kind: 'food'; food: FoodItem };

interface LastMealMatch {
    key: string;
    foods: FoodItem[];
    label: string;
}

interface RemovedEntrySnapshot {
    dateKey: string;
    meal: MealSlot;
    index: number;
    entry: FoodItem;
    batch?: { index: number; entry: FoodItem }[];
}

interface DiaryEntryContext {
    date: string;
    meal: MealSlot;
    id?: string;
    groupIds?: string[];
}

interface ActiveDiaryPortionState extends DiaryEntryContext {
    food: FoodItem;
    options: PortionOption[];
    optionId: string;
    targetMeal?: MealSlot;
}

interface GroupedMealEntry {
    key: string;
    food: FoodItem;
    entries: FoodItem[];
    ids: string[];
    count: number;
    totalCalories: number;
    totalProtein: number;
    totalCarbs: number;
    totalFats: number;
    totalFiber: number;
    totalServingSize: number;
    latestTime: string;
    hasRecurring: boolean;
}

function mealEntryGroupKey(food: FoodItem): string {
    const name: string = String(food?.name || '').trim().toLowerCase();
    const brand: string = String(food?.brand || '').trim().toLowerCase();
    const barcode: string = String(food?.barcode || '').trim();
    const unit: string = String(food?.servingUnit || '').trim().toLowerCase();
    const size: number = Math.round((Number(food?.servingSize) || 0) * 100);
    const cal: number = Math.round((Number(food?.calories) || 0) * 10);
    return `${name}\u0000${brand}\u0000${barcode}\u0000${unit}\u0000${size}\u0000${cal}`;
}

function groupMealEntries(foods: FoodItem[]): GroupedMealEntry[] {
    const groups: GroupedMealEntry[] = [];
    const byKey = new Map<string, GroupedMealEntry>();
    for (const food of foods) {
        if (!food) continue;
        const key: string = mealEntryGroupKey(food);
        const existing: GroupedMealEntry | undefined = byKey.get(key);
        const timePart: string = food.loggedAt || food.timestamp || '';
        const isRec: boolean = Boolean(food.recurringId);
        if (existing) {
            existing.entries.push(food);
            if (food.id) existing.ids.push(food.id);
            existing.count++;
            existing.totalCalories += Number(food.calories) || 0;
            existing.totalProtein += Number(food.protein) || 0;
            existing.totalCarbs += Number(food.carbs) || 0;
            existing.totalFats += Number(food.fats) || 0;
            existing.totalFiber += Number(food.fiber) || 0;
            existing.totalServingSize += Number(food.servingSize) || 0;
            if (timePart && !(isRec && timePart === 'Auto')) {
                existing.latestTime = timePart;
            }
            if (isRec) existing.hasRecurring = true;
        } else {
            const g: GroupedMealEntry = {
                key,
                food,
                entries: [food],
                ids: food.id ? [food.id] : [],
                count: 1,
                totalCalories: Number(food.calories) || 0,
                totalProtein: Number(food.protein) || 0,
                totalCarbs: Number(food.carbs) || 0,
                totalFats: Number(food.fats) || 0,
                totalFiber: Number(food.fiber) || 0,
                totalServingSize: Number(food.servingSize) || 0,
                latestTime: isRec && timePart === 'Auto' ? '' : timePart,
                hasRecurring: isRec
            };
            byKey.set(key, g);
            groups.push(g);
        }
    }
    return groups;
}

const MEAL_KEYS: MealSlot[] = ['breakfast', 'lunch', 'dinner', 'snacks'];

const MEAL_LABELS: Record<MealSlot, string> = {
    breakfast: 'Breakfast',
    lunch: 'Lunch',
    dinner: 'Dinner',
    snacks: 'Snacks'
};

const RING_RADII: Readonly<Record<'kcal' | 'protein' | 'carbs' | 'fat', number>> = {
    kcal: 87,
    protein: 65,
    carbs: 43,
    fat: 21
};

interface ExerciseCategoryGroup {
    id: string;
    label: string;
    shortLabel: string;
    items: readonly [string, number][];
}

const EXERCISE_CATEGORIES: readonly ExerciseCategoryGroup[] = [
    {
        id: 'cardio',
        label: 'Cardio & Machines',
        shortLabel: 'Cardio',
        items: [
            ['Walking', 3.5],
            ['Brisk walking', 4.3],
            ['Incline walking', 6.0],
            ['Jogging', 7.0],
            ['Running', 9.8],
            ['Trail running', 10.0],
            ['Sprinting', 12.5],
            ['Cycling', 7.5],
            ['Stationary bike / Spin', 7.0],
            ['Swimming', 7.0],
            ['Elliptical', 5.0],
            ['Stair climber', 8.8],
            ['Rowing machine', 7.0],
            ['Jump rope', 11.8],
            ['Hiking', 6.0]
        ]
    },
    {
        id: 'strength',
        label: 'Strength & Conditioning',
        shortLabel: 'Strength',
        items: [
            ['Strength training', 3.5],
            ['Heavy weightlifting', 6.0],
            ['HIIT', 8.0],
            ['Circuit training', 7.5],
            ['CrossFit', 8.5],
            ['Kettlebell workout', 7.5],
            ['Calisthenics / Bodyweight', 5.5],
            ['Core / Abs workout', 3.8],
            ['Resistance bands', 3.5]
        ]
    },
    {
        id: 'sports',
        label: 'Sports & Martial Arts',
        shortLabel: 'Sports',
        items: [
            ['Sports', 7.0],
            ['Basketball', 8.0],
            ['Soccer / Football', 8.0],
            ['Cricket', 5.0],
            ['Tennis', 7.3],
            ['Badminton', 5.5],
            ['Pickleball', 4.5],
            ['Volleyball', 4.0],
            ['Table tennis', 4.0],
            ['Boxing / Kickboxing', 9.0],
            ['Martial arts / BJJ', 8.0],
            ['Rock climbing', 7.5],
            ['Golf (walking)', 4.3]
        ]
    },
    {
        id: 'mind',
        label: 'Mind, Mobility & Dance',
        shortLabel: 'Mind',
        items: [
            ['Yoga', 2.5],
            ['Power / Vinyasa yoga', 4.0],
            ['Pilates', 3.0],
            ['Stretching & mobility', 2.3],
            ['Dancing', 5.0],
            ['Zumba / Aerobics', 6.5]
        ]
    },
    {
        id: 'daily',
        label: 'Outdoor & Daily',
        shortLabel: 'Outdoor',
        items: [
            ['Skating / Rollerblading', 7.0],
            ['Skiing / Snowboarding', 6.8],
            ['Kayaking / Paddleboarding', 5.0],
            ['Gardening / Yard work', 4.0],
            ['Housework / Cleaning', 3.3]
        ]
    }
];

const EXERCISE_TYPES: readonly [string, number][] = [
    ...EXERCISE_CATEGORIES.flatMap((g: ExerciseCategoryGroup): readonly [string, number][] => g.items),
    ['Other', 5.0]
];

const HIDDEN_GENERIC_OR_NDB_STORE_RE: RegExp =
    /^(?:Generic(?:\s+Staple)?|Open\s+Food\s+Facts|Verified\s+(?:Indian|Global)\s+(?:FSSAI|Grocery|Barcode)(?:\s+Catalog)?|Official\s+NDB|Manual\s+Entry|Custom|Quick\s+Log|AI(?:\s+(?:photo\s+)?estimate|\s+label)?|(?:IFCT|IFCDB|INDB|USDA|MEXT|CFCD|K-FCT|ASEAN|FAO|WAFCT|TBCA|TACO|CIQUAL|CREA|CoFID|NEVO|NUTTAB|AFCD|AUSNUT|CNF|BLS|BEDCA|INFOODS|FSANZ|SLV|Frida)(?:\s*\([^)]*\)|\s+(?:FDC|Branded|SR(?:\s+Legacy)?|Foundation|FNDDS|FoodData\s+Central|NDB|\d{4}))?|[A-Za-z][A-Za-z\s-]{1,24}\s+NDB)$/i;

function isHiddenGenericOrNdbStore(store: string | null | undefined): boolean {
    const s: string = String(store || '').trim();
    if (!s) return true;
    return HIDDEN_GENERIC_OR_NDB_STORE_RE.test(s);
}

function getDisplayBrand(food: FoodItem | null | undefined): string {
    if (!food) return '';
    const explicitBrand: string = String(food.brand || '').trim();
    if (explicitBrand && !isHiddenGenericOrNdbStore(explicitBrand)) {
        return explicitBrand;
    }
    const store: string = String(food.store || '').trim();
    if (store && !isHiddenGenericOrNdbStore(store)) {
        return store;
    }
    return '';
}

// ============================================================================
// Day Log Accessors, Secondary Macro Totals & Energy Equations
// ============================================================================

function formatDiaryDateFallback(dateStr: string): string {
    if (typeof formatDateShort === 'function') {
        return formatDateShort(dateStr);
    }
    const d: Date = parseLocalDate(dateStr);
    return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

function getDayLog(dateKey: string = appState.currentDate): DayLog {
    return (
        appState.dailyLogs[dateKey] || {
            meals: { breakfast: [], lunch: [], dinner: [], snacks: [] },
            water: 0
        }
    );
}

function ensureDayLog(dateKey: string = appState.currentDate): DayLog {
    if (!appState.dailyLogs[dateKey]) {
        appState.dailyLogs[dateKey] = {
            meals: { breakfast: [], lunch: [], dinner: [], snacks: [] },
            water: 0
        };
    }
    const log: DayLog = appState.dailyLogs[dateKey];
    if (!log.meals) {
        log.meals = { breakfast: [], lunch: [], dinner: [], snacks: [] };
    }
    MEAL_KEYS.forEach((m: MealSlot): void => {
        if (!Array.isArray(log.meals[m])) {
            log.meals[m] = [];
        }
    });
    return log;
}

function dayTotals(dateKey: string = appState.currentDate): DayTotalsSummary {
    let calories = 0;
    let protein = 0;
    let carbs = 0;
    let fats = 0;
    let fiber = 0;
    let sugar = 0;
    let addedSugar = 0;
    let saturatedFat = 0;
    let netCarbs = 0;
    let itemCount = 0;

    const meals: DayMeals = getDayLog(dateKey).meals || {};
    Object.values(meals).forEach((foods: FoodItem[] | undefined): void => {
        (foods || []).forEach((f: FoodItem): void => {
            if (!f) return;
            itemCount++;
            const cVal: number = Number(f.carbs) || 0;
            const fibVal: number = Number(f.fiber) || 0;
            const ncVal: number =
                f.netCarbs !== undefined && Number.isFinite(Number(f.netCarbs))
                    ? Number(f.netCarbs)
                    : Math.max(0, cVal - fibVal);

            calories += Number(f.calories) || 0;
            protein += Number(f.protein) || 0;
            carbs += cVal;
            fats += Number(f.fats) || 0;
            fiber += fibVal;
            sugar += Number(f.sugar) || 0;
            addedSugar += Number(f.addedSugar) || 0;
            saturatedFat += Number(f.saturatedFat) || 0;
            netCarbs += ncVal;
        });
    });

    const roundClean = (n: number): number => Math.round(n * 100) / 100;
    return {
        calories: Math.round(calories),
        protein: roundClean(protein),
        carbs: roundClean(carbs),
        fats: roundClean(fats),
        fiber: roundClean(fiber),
        sugar: roundClean(sugar),
        addedSugar: roundClean(addedSugar),
        saturatedFat: roundClean(saturatedFat),
        netCarbs: roundClean(netCarbs),
        itemCount
    };
}

function guessMealForNow(): MealSlot {
    const h: number = new Date().getHours();
    if (h < 11) return 'breakfast';
    if (h < 15) return 'lunch';
    if (h >= 17 && h < 22) return 'dinner';
    return 'snacks';
}

function getDayExercise(dateKey: string = appState.currentDate): ExerciseEntry[] {
    const list: ExerciseEntry[] | undefined = appState.dailyLogs[dateKey]?.exercise;
    return Array.isArray(list) ? list : [];
}

function exerciseCaloriesFor(dateKey: string = appState.currentDate): number {
    return getDayExercise(dateKey).reduce(
        (sum: number, e: ExerciseEntry): number => sum + (Number(e.calories) || 0),
        0
    );
}

function dayGoal(dateKey: string = appState.currentDate): number {
    const activeTargets: MacroTargets =
        typeof activeTargetsForDate === 'function' ? activeTargetsForDate(dateKey) : appState.targets;
    const base: number = activeTargets.calories || 2000;
    return appState.settings?.exerciseAddsToGoal ? base + exerciseCaloriesFor(dateKey) : base;
}

function estimateBmr(): number {
    const p: Partial<BodyProfile> = appState.bodyProfile || {};
    const hasExactCm = Number.isFinite(Number(p.heightCm)) && Number(p.heightCm) > 0;
    const hFt = hasExactCm ? 0 : (Number.isFinite(Number(p.heightFt)) && Number(p.heightFt) > 0 ? Number(p.heightFt) : 5);
    const hIn = hasExactCm ? Number(p.heightCm) / 2.54 : (Number.isFinite(Number(p.heightIn)) ? Number(p.heightIn) : 10);
    return rustWasm.estimateBmr(
        p.sex || 'male',
        p.age || 25,
        hFt,
        hIn,
        currentWeightKg()
    );
}

function restingKcalFor(dateKey: string, now: Date = new Date()): number {
    const bmr: number = estimateBmr();
    if (dateKey !== localDateKey(now)) return bmr;
    return bmr * ((now.getHours() * 60 + now.getMinutes()) / 1440);
}

function estimateExerciseKcal(type: string, minutes: number): number {
    return rustWasm.estimateExerciseKcal(type, minutes, currentWeightKg());
}

// ============================================================================
// Hero Concentric Rings, Carb Mode Toggle & Secondary Macro Strip
// ============================================================================

function toggleMealSection(_meal?: string): void {
    // Meals remain expanded in v3; preserved for legacy callers.
}

function setCalorieDisplayMode(mode: CalorieDisplayMode | string): void {
    appState.calorieDisplayMode = mode === 'remaining' ? 'remaining' : 'consumed';
    renderAll();
    saveStateToLocalStorage();
}

function toggleCalorieDisplayMode(): void {
    setCalorieDisplayMode(appState.calorieDisplayMode === 'consumed' ? 'remaining' : 'consumed');
}

function toggleCarbDisplayMode(): void {
    const current: CarbDisplayMode = appState.settings?.carbMode === 'net' ? 'net' : 'total';
    const next: CarbDisplayMode = current === 'net' ? 'total' : 'net';
    appState.settings = { ...(appState.settings || {}), carbMode: next };
    renderAll();
    saveStateToLocalStorage();
}

function setRing(name: string, fraction: number): void {
    const arc: any = domEl(`ring-${name}`);
    const lap: any = domEl(`ring-${name}-lap`);
    if (!arc || !lap) return;
    const m: RingStrokeMetrics = rustWasm.ringStrokeMetrics(name, fraction);
    arc.style.strokeDasharray = m.dasharray;
    lap.style.strokeDasharray = m.dasharray;
    arc.style.strokeDashoffset = m.dashoffset;
    lap.style.strokeDashoffset = m.lapDashoffset;
    arc.style.opacity = m.opacity;
    lap.style.opacity = m.lapOpacity;
}

function setMacroLiquidFill(tileId: string, value: number, goal: number, metric?: TodayVesselMetric): void {
    const tile = domEl(tileId);
    if (!tile) return;
    // The four meters share the daily ring calculation. Fall back to the same
    // limits when the batch renderer is unavailable.
    const rawPct = metric?.rawPct ?? (Number.isFinite(value) && value > 0 && goal > 0
        ? Math.min(100, (value / goal) * 100)
        : 0);
    const state = metric?.state ?? (rawPct <= 0.05 ? 'empty' : rawPct >= 99.5 ? 'full' : 'partial');
    const visualPct = metric?.visualPct ?? (
        state === 'empty' ? 0 : state === 'full' ? 100 : Math.min(98, Math.max(6, rawPct))
    );
    if (tile.style && typeof tile.style.setProperty === 'function') {
        tile.style.setProperty('--hm-fill', `${visualPct.toFixed(1)}%`);
    } else if (tile.style) {
        tile.style['--hm-fill'] = `${visualPct.toFixed(1)}%`;
    }
    if (tile.dataset) {
        tile.dataset.fillState = state;
        tile.dataset.fillPct = String(Math.round(rawPct));
    }
    if (typeof tile.setAttribute === 'function') {
        tile.setAttribute('data-fill-state', state);
        tile.setAttribute('data-fill-pct', String(Math.round(rawPct)));
    }
}

function renderSecondaryMacrosStrip(totals: DayTotalsSummary, targets: MacroTargets): void {
    const fiberTarget: number = Number(targets.fiber) || 28;
    const netCarbTarget: number = Math.max(10, (Number(targets.carbs) || 200) - fiberTarget);
    const sugarMax: number = Number(targets.sugarMax) || 50;
    const satFatMax: number = Number(targets.saturatedFatMax) || 22;

    const netLoggedEl: any = domEl('netcarbs-logged');
    const netTargetEl: any = domEl('netcarbs-target-display');
    const netBarEl: any = domEl('netcarbs-bar');
    if (netLoggedEl) netLoggedEl.innerText = Math.round(totals.netCarbs);
    if (netTargetEl) netTargetEl.innerText = netCarbTarget;
    if (netBarEl) {
        const pct: number = Math.min(100, Math.max(0, (totals.netCarbs / (netCarbTarget || 1)) * 100));
        netBarEl.style.width = `${pct.toFixed(1)}%`;
        netBarEl.style.background =
            totals.netCarbs > netCarbTarget ? 'var(--warn)' : 'var(--carbs)';
    }

    const sugarLoggedEl: any = domEl('sugar-logged');
    const sugarMaxEl: any = domEl('sugar-max-display');
    const sugarBarEl: any = domEl('sugar-bar');
    if (sugarLoggedEl) sugarLoggedEl.innerText = Math.round(totals.sugar);
    if (sugarMaxEl) sugarMaxEl.innerText = sugarMax;
    if (sugarBarEl) {
        const pct: number = Math.min(100, Math.max(0, (totals.sugar / (sugarMax || 1)) * 100));
        sugarBarEl.style.width = `${pct.toFixed(1)}%`;
        sugarBarEl.style.background =
            totals.sugar > sugarMax * 1.25
                ? 'var(--danger)'
                : totals.sugar > sugarMax
                  ? 'var(--warn)'
                  : 'var(--sugar)';
    }

    const satLoggedEl: any = domEl('satfat-logged');
    const satMaxEl: any = domEl('satfat-max-display');
    const satBarEl: any = domEl('satfat-bar');
    if (satLoggedEl) satLoggedEl.innerText = Math.round(totals.saturatedFat);
    if (satMaxEl) satMaxEl.innerText = satFatMax;
    if (satBarEl) {
        const pct: number = Math.min(
            100,
            Math.max(0, (totals.saturatedFat / (satFatMax || 1)) * 100)
        );
        satBarEl.style.width = `${pct.toFixed(1)}%`;
        satBarEl.style.background =
            totals.saturatedFat > satFatMax * 1.25
                ? 'var(--danger)'
                : totals.saturatedFat > satFatMax
                  ? 'var(--warn)'
                  : 'var(--fat)';
    }
}

function renderMealMacroBar(meal: MealSlot, foods: FoodItem[]): void {
    const barEl: any = domEl(`meal-macros-${meal}`);
    if (!barEl) return;
    let pKcal = 0;
    let netCKcal = 0;
    let fibKcal = 0;
    let fKcal = 0;
    foods.forEach((f: FoodItem): void => {
        const cVal: number = Number(f.carbs) || 0;
        const fibVal: number = Math.min(cVal, Math.max(0, Number(f.fiber) || 0));
        const ncVal: number = Math.max(0, cVal - fibVal);
        pKcal += (Number(f.protein) || 0) * 4;
        netCKcal += ncVal * 4;
        fibKcal += fibVal * 2;
        fKcal += (Number(f.fats) || 0) * 9;
    });
    const total: number = pKcal + netCKcal + fibKcal + fKcal;
    barEl.classList.toggle('hidden', !total);
    if (!total) {
        barEl.innerHTML = '';
        return;
    }
    const segs: [number, string][] = [
        [pKcal, 'var(--protein)'],
        [netCKcal, 'var(--carbs)'],
        [fKcal, 'var(--fat)'],
        [fibKcal, 'var(--fiber)']
    ];
    barEl.innerHTML = segs
        .filter(([v]: [number, string]): boolean => v > 0)
        .map(
            ([v, color]: [number, string]): string =>
                `<div style="width:${((v / total) * 100).toFixed(1)}%;background:${color}"></div>`
        )
        .join('');
}

// ============================================================================
// Master Today / Diary Render Pipeline (`renderAll`)
// ============================================================================

function renderAll(): void {
    if (typeof renderDateNavigator === 'function') {
        renderDateNavigator();
    }
    if (typeof renderHealthSyncBanner === 'function') {
        renderHealthSyncBanner();
    }

    const dateKey: string = appState.currentDate;
    const log: DayLog = getDayLog(dateKey);
    const targets: MacroTargets =
        typeof activeTargetsForDate === 'function' ? activeTargetsForDate(dateKey) : appState.targets;
    const isNetCarb: boolean = appState.settings?.carbMode === 'net';
    const fiberTarget: number = Number(targets.fiber) || 28;
    const activeCarbTarget: number = isNetCarb
        ? Math.max(10, (Number(targets.carbs) || 200) - fiberTarget)
        : Number(targets.carbs) || 200;

    const carbsLabelEl = byId('carbs-label-text');
    if (carbsLabelEl) carbsLabelEl.innerText = isNetCarb ? 'Net carbs' : 'Carbs';
    byId('hm-carbs')?.classList.toggle('is-net', isNetCarb);
    byId('carb-mode-toggle')?.setAttribute(
        'aria-label', isNetCarb ? 'Net carbs, switch to total carbs' : 'Carbs, switch to net carbs'
    );

    const microLogged: MicronutrientMap = {};
    micronutrients.forEach((m: MicronutrientDefinition): void => {
        microLogged[m.id] = 0;
    });

    let proteinHitMeals = 0;
    const isViewingToday: boolean = dateKey === localDateKey();
    let totalKcalRaw = 0;
    let totalP = 0;
    let totalC = 0;
    let totalF = 0;
    let totalFiber = 0;
    let totalSugar = 0;
    let totalAddedSugar = 0;
    let totalSatFat = 0;
    let totalNetCarbs = 0;
    let totalItemCount = 0;

    MEAL_KEYS.forEach((meal: MealSlot): void => {
        const foods: FoodItem[] = log.meals?.[meal] || [];
        let mealCal = 0;
        let mealProt = 0;
        let mealCarb = 0;
        let mealFat = 0;
        let mealFib = 0;

        const mealCardEl: any = domEl(`meal-${meal}`);
        if (mealCardEl && mealCardEl.classList) {
            mealCardEl.classList.toggle('is-empty', foods.length === 0);
            mealCardEl.classList.toggle('has-entries', foods.length > 0);
            if (foods.length === 0) {
                mealCardEl.classList.remove('is-open');
            }
        }

        const listContainer: any = domEl(`logged-list-${meal}`);
        let mealSig = `${dateKey}|${meal}|${foods.length}`;

        for (let fi = 0; fi < foods.length; fi++) {
            const food = foods[fi];
            if (!food) continue;
            totalItemCount++;
            const fCal = Number(food.calories) || 0;
            const fPro = Number(food.protein) || 0;
            const fCarb = Number(food.carbs) || 0;
            const fFat = Number(food.fats) || 0;
            const fFib = Number(food.fiber) || 0;
            const fNc =
                food.netCarbs !== undefined && Number.isFinite(Number(food.netCarbs))
                    ? Number(food.netCarbs)
                    : Math.max(0, fCarb - fFib);

            mealCal += fCal;
            mealProt += fPro;
            mealCarb += fCarb;
            mealFat += fFat;
            mealFib += fFib;

            totalKcalRaw += fCal;
            totalP += fPro;
            totalC += fCarb;
            totalF += fFat;
            totalFiber += fFib;
            totalSugar += Number(food.sugar) || 0;
            totalAddedSugar += Number(food.addedSugar) || 0;
            totalSatFat += Number(food.saturatedFat) || 0;
            totalNetCarbs += fNc;

            mealSig += `|${food.id || ''}:${food.name || ''}:${fCal}:${fPro}:${fCarb}:${fFat}:${food.servingSize || ''}:${food.servingUnit || ''}:${food.loggedAt || ''}:${food.recurringId ? 1 : 0}`;

            if (food.micros) {
                for (let mi = 0; mi < micronutrients.length; mi++) {
                    const mid = micronutrients[mi].id;
                    const mv = Number(food.micros[mid]);
                    if (mv) microLogged[mid] += mv;
                }
            }
        }

        if (listContainer) {
            const grouped: GroupedMealEntry[] = foods.length > 0 ? groupMealEntries(foods) : [];
            const curLen: number = listContainer.children ? listContainer.children.length : -1;
            const canSkipMealDom: boolean =
                listContainer._mfMealSig === mealSig && curLen === grouped.length;
            if (!canSkipMealDom) {
                listContainer._mfMealSig = mealSig;
                listContainer.innerHTML = '';
                if (grouped.length > 0) {
                    const frag: any =
                        typeof document !== 'undefined' && typeof document.createDocumentFragment === 'function'
                            ? document.createDocumentFragment()
                            : null;
                    const targetParent: any = frag || listContainer;
                    grouped.forEach((group: GroupedMealEntry): void => {
                        const food: FoodItem = group.food;
                        const count: number = group.count;
                        const item: any = document.createElement('div');
                        item.className = 'entry';
                        if (typeof item.setAttribute === 'function') {
                            item.setAttribute('data-entry-id', String(food.id || ''));
                            item.setAttribute('data-entry-meal', meal);
                            item.setAttribute('data-entry-date', dateKey);
                            item.setAttribute('data-entry-count', String(count));
                            if (count > 1) {
                                item.setAttribute('data-entry-group-ids', group.ids.join(','));
                            }
                            item.setAttribute('data-swipe-label', count > 1 ? `Remove ×${count}` : 'Remove');
                        }
                        const storePart: string = getDisplayBrand(food);
                        const unitStr: string = `${formatAmount(food.servingSize)} ${food.servingUnit || ''}`.trim();
                        const portionPart: string =
                            count > 1
                                ? Number(food.servingSize) > 0
                                    ? `${count} × ${unitStr} (${formatAmount(group.totalServingSize)} ${food.servingUnit || ''})`.replace(/\s+\)/, ')')
                                    : `${count} × ${unitStr}`
                                : unitStr;
                        const metaParts: string[] = [portionPart, storePart, group.latestTime]
                            .filter(Boolean)
                            .map(escapeHTML);
                        if (group.hasRecurring) {
                            metaParts.push('<span class="entry-auto-tag" title="Auto-logged from Daily Routine">Daily</span>');
                        }
                        const meta: string = metaParts.join(' · ');

                        const pVal: number = Math.round(group.totalProtein);
                        const cVal: number = Math.round(group.totalCarbs);
                        const fVal: number = Math.round(group.totalFats);
                        const kcalVal: number = Math.round(group.totalCalories);
                        const nameHtml: string =
                            count > 1
                                ? `<p class="entry-name has-qty"><span class="entry-name-text">${escapeHTML(food.name)}</span><span class="entry-qty-badge" aria-label="${count} times">×${count}</span></p>`
                                : `<p class="entry-name">${escapeHTML(food.name)}</p>`;

                        const minusBtnClass: string = count > 1 ? 'entry-step entry-step-minus' : 'entry-step entry-step-minus is-remove';
                        const minusContent: string = count > 1 ? '−' : svgIcon('trash-can');
                        item.innerHTML = `
                            ${foodIconHtml(food, 'xs')}
                            <button type="button" class="diary-details entry-main" aria-label="Edit ${escapeHTML(food.name)}${count > 1 ? ` ×${count}` : ''}">
                                ${nameHtml}
                                <p class="entry-meta">${meta}</p>
                            </button>
                            <div class="entry-steppers" aria-label="${count > 1 ? 'Remove one or add another' : 'Remove or double item'}">
                                <button type="button" class="${minusBtnClass}" title="${count > 1 ? 'Remove one' : 'Remove item'}" aria-label="${count > 1 ? 'Remove one' : 'Remove'} ${escapeHTML(food.name)}">${minusContent}</button>
                                <button type="button" class="entry-step entry-step-plus" title="${count > 1 ? 'Add one more' : 'Add another (×2)'}" aria-label="${count > 1 ? 'Add one more' : 'Add another'} ${escapeHTML(food.name)}">+</button>
                            </div>
                            <div class="entry-macros-cols">
                                <span class="em-col em-p" title="Protein">${pVal}<small>P</small></span>
                                <span class="em-col em-c" title="Carbs">${cVal}<small>C</small></span>
                                <span class="em-col em-f" title="Fat">${fVal}<small>F</small></span>
                                <span class="entry-kcal">${kcalVal.toLocaleString('en-US')}<small>kcal</small></span>
                            </div>
                        `;

                        const ctx: DiaryEntryContext =
                            count > 1
                                ? { date: dateKey, meal, id: food.id, groupIds: group.ids.slice() }
                                : { date: dateKey, meal, id: food.id };

                        const detailsBtn: any = item.querySelector('.diary-details');
                        if (detailsBtn) {
                            detailsBtn.onclick = (): void => {
                                openNutritionLabel(food, ctx);
                            };
                        }
                        const minusBtn: any = item.querySelector('.entry-step-minus');
                        if (minusBtn && food.id) {
                            const entryId: string = food.id;
                            const lastId: string = group.ids[group.ids.length - 1] || entryId;
                            minusBtn.onclick = (ev: Event): void => {
                                ev.stopPropagation();
                                removeFood(count > 1 ? lastId : entryId, meal, dateKey);
                            };
                        }
                        const plusBtn: any = item.querySelector('.entry-step-plus');
                        if (plusBtn && food.id) {
                            plusBtn.onclick = (ev: Event): void => {
                                ev.stopPropagation();
                                addOneCopyToMeal(food, meal, dateKey);
                            };
                        }
                        item.onclick = (e: any): void => {
                            if (e?.target === item || e?.target?.classList?.contains('entry-kcal')) {
                                openNutritionLabel(food, ctx);
                            }
                        };
                        targetParent.appendChild(item);
                    });
                    if (frag) listContainer.appendChild(frag);
                    bindMealRowSwipeToRemove();
                }
            }
        }

        const mealHitPro: boolean = mealProt >= 25;
        if (mealHitPro) proteinHitMeals++;

        const proDotEl: any = domEl(`meal-pro-hit-${meal}`);
        if (proDotEl) {
            proDotEl.classList.toggle('hidden', !mealHitPro);
        }

        const copyMealBtn: any = domEl(`meal-copy-today-${meal}`);
        if (copyMealBtn) {
            copyMealBtn.classList.toggle('hidden', isViewingToday || foods.length === 0);
        }

        const kcalEl: any = domEl(`badge-${meal}-cal`);
        if (kcalEl) {
            if (foods.length > 0) {
                const calLabel: string = `${Math.round(mealCal).toLocaleString('en-US')} kcal`;
                const macroSuffix: string = `${Math.round(mealProt)}P · ${Math.round(mealCarb)}C · ${Math.round(mealFat)}F`;
                kcalEl.innerText = `${calLabel} · ${macroSuffix}`;
                kcalEl.innerHTML = `<span class="meal-kcal-total">${calLabel}</span><span class="meal-kcal-macros"><span class="mk-sep" aria-hidden="true"> · </span>${macroSuffix}</span>`;
            } else {
                kcalEl.innerText = '';
                kcalEl.innerHTML = '';
            }
        }
        const protEl: any = domEl(`badge-${meal}-protein`);
        if (protEl) {
            protEl.innerText = `${Math.round(mealProt)}g protein`;
        }
        renderMealMacroBar(meal, foods);
        renderSmartSuggestionSlot(meal);
        renderPlannedMeal(meal);
    });

    const roundClean = (n: number): number => Math.round(n * 100) / 100;
    const totals: DayTotalsSummary = {
        calories: Math.round(totalKcalRaw),
        protein: roundClean(totalP),
        carbs: roundClean(totalC),
        fats: roundClean(totalF),
        fiber: roundClean(totalFiber),
        sugar: roundClean(totalSugar),
        addedSugar: roundClean(totalAddedSugar),
        saturatedFat: roundClean(totalSatFat),
        netCarbs: roundClean(totalNetCarbs),
        itemCount: totalItemCount
    };
    const totalKcal: number = totals.calories;
    totalP = totals.protein;
    totalC = totals.carbs;
    totalF = totals.fats;
    const shownCarbs: number = isNetCarb ? totals.netCarbs : totalC;

    const ledgerProEl: any = domEl('ledger-protein-summary');
    if (ledgerProEl) {
        ledgerProEl.innerText = totals.itemCount > 0
            ? `Protein timing: ${proteinHitMeals} of 4 meals ≥ 25g P · ${totals.itemCount} ${totals.itemCount === 1 ? 'item' : 'items'}`
            : 'Tip: tap + Add on a meal, or the green + button, to search, scan a barcode, or describe what you ate.';
        if (ledgerProEl.classList) {
            let loggedDays: number = 0;
            if (totals.itemCount === 0) {
                for (const k of Object.keys(appState.dailyLogs || {})) {
                    const meals: any = (appState.dailyLogs as any)[k]?.meals || {};
                    if (Object.values(meals).some((arr: any): boolean => Array.isArray(arr) && arr.length > 0)) {
                        loggedDays += 1;
                        if (loggedDays >= 5) break;
                    }
                }
            }
            ledgerProEl.classList.toggle('is-empty-hint', totals.itemCount === 0 && loggedDays < 5);
        }
    }

    // Rings + calorie equation
    const target: number = dayGoal(dateKey) || 1;
    const exerciseBonus: number = target - (targets.calories || 0);
    const remaining: number = target - totalKcal;
    const consumedMode: boolean = appState.calorieDisplayMode !== 'remaining';
    const fmt = (n: number): string => Number(n).toLocaleString('en-US');

    const bigNumEl: any = domEl('calorie-big-number');
    const subEl: any = domEl('calorie-state-subtitle');
    const bigUnitEl: any = domEl('calorie-big-unit');
    const calTargetEl: any = domEl('calorie-target-display');
    const eqExEl: any = domEl('eq-exercise');
    const eqExOpEl: any = domEl('eq-exercise-op');
    const calExEl: any = domEl('calorie-exercise-display');
    const calEatenEl: any = domEl('calorie-eaten-display');
    const calLeftEl: any = domEl('calorie-left-display');
    const calLeftLblEl: any = domEl('calorie-left-label');
    const eqLeftEl: any = domEl('eq-left');

    const pctEl: any = domEl('hero-goal-pct');
    if (pctEl) {
        const pct: number = Math.round((totalKcal / Math.max(1, target)) * 100);
        pctEl.innerText = `${pct}%`;
        pctEl.classList.toggle('is-over', pct > 108);
        pctEl.classList.toggle('is-hit', pct >= 90 && pct <= 108);
    }
    if (bigNumEl) bigNumEl.innerText = fmt(consumedMode ? totalKcal : Math.abs(remaining));
    if (subEl) {
        subEl.innerText = consumedMode
            ? 'Calories eaten'
            : remaining >= 0
              ? 'Remaining'
              : 'Over target';
    }
    if (bigUnitEl) {
        bigUnitEl.innerText = consumedMode
            ? `of ${fmt(target)} kcal`
            : remaining >= 0
              ? `kcal left of ${fmt(target)}`
              : `kcal over ${fmt(target)}`;
    }
    if (calTargetEl) calTargetEl.innerText = fmt(targets.calories);
    if (eqExEl) eqExEl.classList.toggle('hidden', !(exerciseBonus > 0));
    if (eqExOpEl) eqExOpEl.classList.toggle('hidden', !(exerciseBonus > 0));
    if (calExEl) calExEl.innerText = fmt(exerciseBonus);
    if (calEatenEl) calEatenEl.innerText = fmt(totalKcal);
    if (calLeftEl) calLeftEl.innerText = fmt(Math.abs(remaining));
    if (calLeftLblEl) calLeftLblEl.innerText = remaining >= 0 ? 'Left' : 'Over';
    if (eqLeftEl) eqLeftEl.classList.toggle('over', remaining < 0);

    // v3.25 Bubbly hero capsule: always shows the complementary number to the big figure
    const leftPillEl: any = domEl('hero-left-pill');
    if (leftPillEl) {
        leftPillEl.innerText = consumedMode
            ? remaining >= 0
                ? `${fmt(remaining)} left`
                : `${fmt(Math.abs(remaining))} over`
            : `${fmt(totalKcal)} eaten`;
        if (leftPillEl.classList) leftPillEl.classList.toggle('is-over', consumedMode && remaining < 0);
    }

    // v3.75.0: plain-English note when today's goal differs from the Profile goal
    const goalNoteEl: any = domEl('hero-goal-note');
    if (goalNoteEl) {
        const baseCal: number = Math.round(Number(appState.targets?.calories) || 0);
        const dayCal: number = Math.round(Number(targets.calories) || 0);
        const dayType: string = typeof getDayType === 'function' ? String(getDayType(dateKey)) : 'standard';
        const dayLabels: Record<string, string> = { training: 'Training day', rest: 'Rest day', refeed: 'Refeed day' };
        const bits: string[] = [];
        if (dayType !== 'standard' && dayLabels[dayType] && dayCal !== baseCal && baseCal > 0) {
            const diff: number = dayCal - baseCal;
            bits.push(`${dayLabels[dayType]} ${diff > 0 ? '+' : '−'}${fmt(Math.abs(diff))}`);
        }
        if (exerciseBonus > 0) bits.push(`+${fmt(Math.round(exerciseBonus))} exercise`);
        const note: string = bits.length ? bits.join(' · ') : '';
        goalNoteEl.innerText = note;
        goalNoteEl.classList.toggle('hidden', !note);
        goalNoteEl.setAttribute('title', note ? `Your Profile goal is ${fmt(baseCal)} kcal` : '');
    }

    // Calculate the calorie summary and four nutrient rings in one call.
    const batchMetrics: TodayBatchMetrics | null =
        rustWasm && typeof rustWasm.batchTodayRingAndVesselMetrics === 'function'
            ? rustWasm.batchTodayRingAndVesselMetrics(
                  totalKcal,
                  target,
                  totalP,
                  targets.protein || 1,
                  shownCarbs,
                  activeCarbTarget || 1,
                  totalF,
                  targets.fats || 1,
                  totals.fiber,
                  fiberTarget
              )
            : null;

    if (batchMetrics && batchMetrics.rings) {
        const applyRingMetrics = (name: string, m: RingStrokeMetrics): void => {
            const arc: any = domEl(`ring-${name}`);
            const lap: any = domEl(`ring-${name}-lap`);
            if (!arc || !lap || !m) return;
            arc.style.strokeDasharray = m.dasharray;
            lap.style.strokeDasharray = m.dasharray;
            arc.style.strokeDashoffset = m.dashoffset;
            lap.style.strokeDashoffset = m.lapDashoffset;
            arc.style.opacity = m.opacity;
            lap.style.opacity = m.lapOpacity;
        };
        applyRingMetrics('kcal', batchMetrics.rings.kcal);
        applyRingMetrics('protein', batchMetrics.rings.protein);
        applyRingMetrics('carbs', batchMetrics.rings.carbs);
        applyRingMetrics('fat', batchMetrics.rings.fat);
    } else {
        setRing('kcal', totalKcal / target);
        setRing('protein', totalP / (targets.protein || 1));
        setRing('carbs', shownCarbs / (activeCarbTarget || 1));
        setRing('fat', totalF / (targets.fats || 1));
    }

    const rings: any = domEl('hero-rings');
    if (rings && typeof rings.setAttribute === 'function') {
        rings.setAttribute(
            'aria-label',
            `${fmt(totalKcal)} of ${fmt(target)} kcal; protein ${Math.round(totalP)} of ${targets.protein} g; ${isNetCarb ? 'net carbs' : 'carbs'} ${Math.round(shownCarbs)} of ${activeCarbTarget} g; fat ${Math.round(totalF)} of ${targets.fats} g`
        );
    }

    const macroRows: [MacroHelperKind, number, number][] = [
        ['protein', totalP, targets.protein],
        ['carbs', shownCarbs, activeCarbTarget],
        ['fats', totalF, targets.fats],
        ['fiber', totals.fiber, fiberTarget]
    ];
    for (const [key, value, goal] of macroRows) {
        const loggedEl = domEl(`${key}-logged`);
        const targetEl = domEl(`${key}-target-display`);
        const leftEl = domEl(`${key}-left`);
        if (loggedEl) loggedEl.innerText = Math.round(value);
        if (targetEl) targetEl.innerText = goal;
        if (leftEl) {
            const left = Math.round(goal - value);
            leftEl.innerText = left > 0 ? `${left} g left` :
                left === 0 || key === 'fiber' ? 'Target met' : `${-left} g over`;
        }
        setMacroLiquidFill(`hm-${key}`, value, goal, batchMetrics?.vessels?.[key]);
    }

    renderSecondaryMacrosStrip(totals, targets);

    if (typeof renderWeeklyCalorieBank === 'function') {
        renderWeeklyCalorieBank();
    }
    if (typeof renderDayTypeBar === 'function') {
        renderDayTypeBar();
    }
    if (typeof renderMacroSolver === 'function') {
        renderMacroSolver();
    }

    const copyBtn: any = domEl('copy-prev-day');
    if (copyBtn) {
        const prev: Date = parseLocalDate(dateKey);
        prev.setDate(prev.getDate() - 1);
        const showCopyPrev: boolean = totals.itemCount === 0 && dayTotals(localDateKey(prev)).calories > 0;
        copyBtn.classList.toggle('hidden', !showCopyPrev);
        copyBtn.classList.toggle('is-primary-hint', showCopyPrev);
    }

    const copyNextBtn: any = domEl('copy-next-day');
    if (copyNextBtn) {
        copyNextBtn.classList.toggle('hidden', totals.itemCount === 0);
    }

    const copySummaryBtn: any = domEl('copy-day-summary');
    if (copySummaryBtn && copySummaryBtn.classList) {
        copySummaryBtn.classList.toggle('is-empty-day', totals.itemCount === 0);
    }

    // Update sticky Food Diary macro ribbon
    const ribbonKcal: any = domEl('diary-ribbon-kcal');
    const ribbonPro: any = domEl('diary-ribbon-pro');
    const ribbonCarb: any = domEl('diary-ribbon-carb');
    const ribbonFat: any = domEl('diary-ribbon-fat');
    const ribbonFib: any = domEl('diary-ribbon-fib');
    if (ribbonKcal) ribbonKcal.innerText = `${fmt(totalKcal)} / ${fmt(target)}`;
    if (ribbonPro) ribbonPro.innerText = `${Math.round(totalP)} / ${targets.protein}g`;
    if (ribbonCarb) ribbonCarb.innerText = `${Math.round(shownCarbs)} / ${activeCarbTarget}g`;
    if (ribbonFat) ribbonFat.innerText = `${Math.round(totalF)} / ${targets.fats}g`;
    if (ribbonFib) ribbonFib.innerText = `${Math.round(totals.fiber)} / ${Number(targets.fiber) || 28}g`;

    renderWaterSection();
    if (typeof renderCaffeineCard === 'function') {
        renderCaffeineCard(dateKey);
    }
    renderExerciseSection();
    renderDayNotesCard();

    const summaryEl: any = domEl('meals-summary');
    if (summaryEl) {
        summaryEl.innerText = totals.itemCount
            ? `${totals.itemCount} item${totals.itemCount === 1 ? '' : 's'}`
            : '';
    }

    renderQuickLog();
    if (typeof renderDailyRoutineBand === 'function') {
        renderDailyRoutineBand();
    }
    if (typeof renderSetupCard === 'function') {
        renderSetupCard();
    }
    if (typeof renderTodayCoachingCard === 'function') {
        renderTodayCoachingCard();
    }
    if (typeof isOverlayOpen === 'function' && isOverlayOpen('modal-food-search')) {
        if (typeof updateSearchBudgetPill === 'function') updateSearchBudgetPill();
        if (typeof renderSearchMacroHint === 'function') renderSearchMacroHint();
    }
    if (typeof renderFastingUI === 'function') {
        renderFastingUI();
    }

    updateMicronutrientsVisuals(microLogged);
    renderDailyInsights(totals, targets, microLogged);

    if (typeof calculateStreak === 'function') {
        calculateStreak();
    }
    if (typeof scheduleBadgeCheck === 'function') {
        scheduleBadgeCheck();
    }
    if (appState.activeTab === 'dashboard' && typeof renderDashboardTab === 'function') {
        renderDashboardTab();
    }
}

// ============================================================================
// Daily Water Intake Tracking & Actionable Nutrition Insights Engine
// ============================================================================

function waterTargetMl(): number {
    const raw: number = Number(appState.targets?.water);
    if (!Number.isFinite(raw) || raw <= 0) return 2500;
    return raw < 25 ? Math.round(raw * 1000) : Math.round(raw);
}

function dayWaterMl(dateKey: string = appState.currentDate): number {
    const raw: number = Number(getDayLog(dateKey).water) || 0;
    if (raw <= 0) return 0;
    return raw < 25 || getDayLog(dateKey).healthConnectWaterMl ? Math.round(raw * 1000) : Math.round(raw);
}

function localWaterMl(date: string): number {
    const log = getDayLog(date);
    return Math.max(0, dayWaterMl(date) - (log.healthConnectWaterMl || 0) - (log.legacyWaterMl || 0));
}

function addWater(deltaMl: number): void {
    const step: number = Number(deltaMl) || 0;
    if (!step) return;
    const dateKey: string = appState.currentDate;
    const log: DayLog = ensureDayLog(dateKey);
    const prevMl: number = dayWaterMl(dateKey);
    const imported = log.healthConnectWaterMl || 0;
    if (step < 0 && imported > 0 && prevMl <= imported) {
        showToast('Edit imported water in the original app, then sync again.');
        return;
    }
    const nextMl = step > 0 ? Math.max(prevMl, Math.min(20000, prevMl + step)) : Math.max(imported, prevMl + step);
    const legacy = log.legacyWaterMl || 0;
    if (legacy) log.legacyWaterMl = Math.min(legacy, nextMl - imported);
    if (nextMl === prevMl) return;

    log.water = Math.round((nextMl / 1000) * 1000) / 1000;
    saveStateToLocalStorage();
    renderWaterSection();
    renderDailyInsights(dayTotals(dateKey), activeTargetsForDate(dateKey), computeMicrosForDay(dateKey));
    if (appState.activeTab === 'dashboard' && typeof renderDashboardTab === 'function') {
        renderDashboardTab();
    }

    const label: string =
        step > 0
            ? `Added ${nextMl - prevMl} ml water (${nextMl.toLocaleString('en-US')} / ${waterTargetMl().toLocaleString('en-US')} ml)`
            : `Removed ${prevMl - nextMl} ml water (${nextMl.toLocaleString('en-US')} ml)`;
    showToast(label, false, {
        label: 'Undo',
        onClick: (): void => {
            const current = ensureDayLog(dateKey);
            if (legacy) current.legacyWaterMl = legacy;
            current.water = Math.max(current.healthConnectWaterMl || 0, dayWaterMl(dateKey) + prevMl - nextMl) / 1000;
            saveStateToLocalStorage();
            renderWaterSection();
            renderDailyInsights(
                dayTotals(dateKey),
                activeTargetsForDate(dateKey),
                computeMicrosForDay(dateKey)
            );
            if (appState.activeTab === 'dashboard' && typeof renderDashboardTab === 'function') {
                renderDashboardTab();
            }
        }
    });
}

function updateLogSheetWater(dateKey: string = appState.currentDate): void {
    const waterLiveEl: any = domEl('log-water-live');
    const curMl: number = typeof dayWaterMl === 'function' ? dayWaterMl(dateKey) : 0;
    const goalMl: number = typeof waterTargetMl === 'function' ? waterTargetMl() : 3000;
    if (waterLiveEl) {
        waterLiveEl.innerText = `${curMl.toLocaleString('en-US')} / ${goalMl.toLocaleString('en-US')} ml`;
    }
    const minusBtn: any = domEl('log-water-minus');
    if (minusBtn && minusBtn.classList) {
        minusBtn.classList.toggle('hidden', curMl <= 0);
    }
    const strip: any =
        typeof document !== 'undefined' && typeof document.querySelector === 'function'
            ? document.querySelector('#modal-log .log-water-quick')
            : null;
    if (strip && strip.classList) {
        strip.classList.toggle('has-water', curMl > 0);
    }
}

function renderWaterSection(): void {
    updateLogSheetWater(appState.currentDate);
    const section: any = domEl('water-section');
    if (!section) return;
    const enabled: boolean = appState.settings?.showWaterTracker !== false;
    section.classList.toggle('hidden', !enabled);
    if (!enabled) return;

    const ml: number = dayWaterMl(appState.currentDate);
    const targetMl: number = waterTargetMl();
    const pct: number = Math.min(100, Math.round((ml / Math.max(1, targetMl)) * 100));

    const dispEl: any = domEl('water-display');
    const targetEl: any = domEl('water-target-display');
    const pctEl: any = domEl('water-pct');
    const barEl: any = domEl('water-bar');

    const source = byId('water-source');
    const { healthConnectWaterMl: imported, legacyWaterMl: legacy } = getDayLog();
    if (source) {
        source.classList.toggle('hidden', !imported && !legacy);
        source.innerText = [
            imported && `Includes ${imported.toLocaleString('en-US')} ml from Health Connect`,
            legacy && `${legacy.toLocaleString('en-US')} ml from an older log stays on this device`
        ].filter(Boolean).join(' · ');
    }
    if (dispEl) dispEl.innerText = ml.toLocaleString('en-US');
    if (targetEl) targetEl.innerText = targetMl.toLocaleString('en-US');
    if (pctEl) {
        pctEl.innerText = `${pct}%`;
        pctEl.classList.toggle('is-met', ml >= targetMl);
    }
    if (barEl && barEl.style) {
        barEl.style.width = `${pct}%`;
    }
}

interface ActionableInsightItem {
    readonly html: string;
    readonly badge: string;
    readonly kind: 'target' | 'estimate' | 'ul';
    readonly tone: 'ok' | 'info' | 'warn' | 'danger';
}

function buildNutritionInsights(
    totals: DayTotalsSummary = dayTotals(appState.currentDate),
    targets: MacroTargets = activeTargetsForDate(appState.currentDate),
    microLogged: MicronutrientMap = computeMicrosForDay(appState.currentDate),
    maxItems: number = 4
): ActionableInsightItem[] {
    const out: ActionableInsightItem[] = [];
    const dateKey: string = appState.currentDate;
    const isToday: boolean = dateKey === localDateKey();
    const dayWord: string = isToday ? 'today' : `on ${formatDateShort(dateKey)}`;

    // 1. Upper Limit (UL) safety alert always surfaces first (clearly distinguished as UL)
    const overUl: { name: string; val: number; ul: number; unit: string }[] = [];
    micronutrients.forEach((m: MicronutrientDefinition): void => {
        const ul: number | undefined = upperLimits[m.id];
        const val: number = Number(microLogged[m.id]) || 0;
        if (ul && val > ul) {
            overUl.push({ name: m.name, val: Math.round(val * 10) / 10, ul, unit: m.unit });
        }
    });
    if (overUl.length > 0) {
        const first = overUl[0];
        const more = overUl.length > 1 ? ` (+${overUl.length - 1} more)` : '';
        out.push({
            html: `<b>${escapeHTML(first.name)}</b> (${first.val.toLocaleString('en-US')} ${escapeHTML(first.unit)}) is above the established Upper Limit (${first.ul.toLocaleString('en-US')} ${escapeHTML(first.unit)})${more}.`,
            badge: 'Upper Limit (UL)',
            kind: 'ul',
            tone: 'danger'
        });
    }

    if (typeof dailyCaffeineTotalMg === 'function' && typeof projectedBedtimeCaffeineMg === 'function') {
        const cafTotal: number = dailyCaffeineTotalMg(dateKey);
        const cafLimit: number = Number(appState.settings?.caffeineLimitMg) || 400;
        const cafBed: number = projectedBedtimeCaffeineMg(dateKey);
        if (cafTotal > cafLimit) {
            out.push({
                html: `<b>Caffeine</b> (${cafTotal} mg) is above your ${cafLimit} mg daily cap ${dayWord} (~${cafBed} mg estimated at bedtime).`,
                badge: 'Caffeine',
                kind: 'ul',
                tone: 'danger'
            });
        } else if (cafBed > 100) {
            out.push({
                html: `Estimated bedtime caffeine is <b>~${cafBed} mg</b> ${dayWord} — may reduce deep sleep quality.`,
                badge: 'Sleep',
                kind: 'ul',
                tone: 'warn'
            });
        }
    }

    // 2. Daily protein remaining / met
    const proTarget: number = Number(targets.protein) || 150;
    const proRem: number = Math.round(proTarget - totals.protein);
    if (totals.itemCount === 0) {
        out.push({
            html: `Your targets for ${isToday ? 'today' : formatDateShort(dateKey)} are <b>${Math.round(dayGoal(dateKey)).toLocaleString('en-US')} kcal</b>, <b>${proTarget} g</b> protein, and <b>${Number(targets.fiber) || 28} g</b> fiber.`,
            badge: 'Target',
            kind: 'target',
            tone: 'info'
        });
    } else if (proRem > 8) {
        out.push({
            html: `You have <b>${proRem} g of protein</b> left ${dayWord}. You logged ${Math.round(totals.protein)} of ${proTarget} g.`,
            badge: 'Target',
            kind: 'target',
            tone: 'info'
        });
    } else {
        out.push({
            html: `You met your protein target ${dayWord} with <b>${Math.round(totals.protein)} g</b> logged.`,
            badge: 'Target',
            kind: 'target',
            tone: 'ok'
        });
    }

    // 3. 7-day Fiber trend & 7-day Calorie consistency vs goal
    const endDate: Date = parseLocalDate(dateKey);
    let loggedDays = 0;
    let sumCal = 0;
    let sumGoal = 0;
    let sumFib = 0;
    for (let i = 0; i < 7; i++) {
        const k: string = localDateKey(localDayOffset(-i, endDate));
        const t: DayTotalsSummary = dayTotals(k);
        if (t.itemCount > 0) {
            loggedDays++;
            sumCal += t.calories;
            sumGoal += dayGoal(k);
            sumFib += t.fiber;
        }
    }

    const fibTarget: number = Number(targets.fiber) || 28;
    if (loggedDays >= 2) {
        const avgFib: number = Math.round(sumFib / loggedDays);
        if (avgFib < fibTarget * 0.85) {
            out.push({
                html: `You averaged <b>${avgFib} g of fiber</b> a day this week. Your target is ${fibTarget} g.`,
                badge: 'Target',
                kind: 'target',
                tone: 'warn'
            });
        } else {
            out.push({
                html: `You averaged <b>${avgFib} g of fiber</b> a day this week. Your target is ${fibTarget} g.`,
                badge: 'Target',
                kind: 'target',
                tone: 'ok'
            });
        }

        const avgCal: number = Math.round(sumCal / loggedDays);
        const avgGoal: number = Math.round(sumGoal / loggedDays);
        const pctDiff: number = avgGoal > 0 ? Math.abs(avgCal - avgGoal) / avgGoal : 0;
        if (pctDiff <= 0.1) {
            out.push({
                html: `Your average calorie intake (<b>${avgCal.toLocaleString('en-US')} kcal/day</b>) is consistent with your selected goal.`,
                badge: 'Estimate',
                kind: 'estimate',
                tone: 'ok'
            });
        } else if (avgCal < avgGoal) {
            out.push({
                html: `Your 7-day average intake (<b>${avgCal.toLocaleString('en-US')} kcal/day</b>) is <b>${(avgGoal - avgCal).toLocaleString('en-US')} kcal</b> below your daily goal.`,
                badge: 'Estimate',
                kind: 'estimate',
                tone: 'info'
            });
        } else {
            out.push({
                html: `Your 7-day average intake (<b>${avgCal.toLocaleString('en-US')} kcal/day</b>) is <b>${(avgCal - avgGoal).toLocaleString('en-US')} kcal</b> above your daily goal.`,
                badge: 'Estimate',
                kind: 'estimate',
                tone: 'warn'
            });
        }
    } else if (totals.itemCount > 0) {
        const fibRem: number = Math.round(fibTarget - totals.fiber);
        if (fibRem > 4) {
            out.push({
                html: `You have <b>${fibRem} g of fiber</b> remaining ${dayWord} toward your ${fibTarget} g target.`,
                badge: 'Target',
                kind: 'target',
                tone: 'info'
            });
        }
    }

    // 4. Micronutrient low-intake watch (when today has meaningful logs)
    if (totals.itemCount >= 2 && out.length < maxItems) {
        const lowMicros: string[] = [];
        micronutrients.forEach((m: MicronutrientDefinition): void => {
            if (m.id === 'sodium') return;
            const tgt: number = Number(appState.targets[m.targetKey]) || 0;
            const val: number = Number(microLogged[m.id]) || 0;
            if (tgt > 0 && val / tgt < 0.5) lowMicros.push(m.name);
        });
        if (lowMicros.length >= 2) {
            out.push({
                html: `<b>${escapeHTML(lowMicros.slice(0, 2).join(' and '))}</b>${lowMicros.length > 2 ? ` (+${lowMicros.length - 2} more)` : ''} are currently under 50% of daily reference targets.`,
                badge: 'Target',
                kind: 'target',
                tone: 'info'
            });
        }
    }

    return out.slice(0, maxItems);
}

let nutritionInsightsExpanded = false;
let lastNutritionInsightsItems: ActionableInsightItem[] = [];
const NUTRITION_INSIGHTS_PREVIEW_LIMIT = 2;

function insightIconNameFor(item: ActionableInsightItem): string {
    const badgeLower: string = String(item.badge || '').toLowerCase();
    if (badgeLower.includes('sleep')) return 'moon';
    if (badgeLower.includes('pattern')) return 'activity';
    if (item.kind === 'ul' || item.tone === 'danger') return 'triangle-exclamation';
    if (item.tone === 'warn') return 'circle-exclamation';
    if (item.tone === 'ok') return 'circle-check';
    if (item.kind === 'estimate') return 'chart-line';
    return 'bullseye';
}

function toggleNutritionInsightsExpanded(): void {
    nutritionInsightsExpanded = !nutritionInsightsExpanded;
    renderInsightsListInto('nutrition-insights-list', lastNutritionInsightsItems);
}

function renderInsightsListInto(containerId: string, items: ActionableInsightItem[]): void {
    const elNode: any = domEl(containerId);
    if (!elNode) return;

    const isNutritionCard: boolean = containerId === 'nutrition-insights-list';
    let visibleItems: ActionableInsightItem[] = items;

    if (isNutritionCard) {
        lastNutritionInsightsItems = items.slice();
        const total: number = items.length;
        const hasMore: boolean = total > NUTRITION_INSIGHTS_PREVIEW_LIMIT;
        visibleItems =
            nutritionInsightsExpanded || !hasMore
                ? items
                : items.slice(0, NUTRITION_INSIGHTS_PREVIEW_LIMIT);

        const countEl: any = domEl('nutrition-insights-count');
        if (countEl) {
            countEl.innerText = total > 0 ? `${total}` : '';
            countEl.classList.toggle('hidden', total === 0);
        }

        const toggleBtn: any = domEl('nutrition-insights-toggle');
        if (toggleBtn) {
            toggleBtn.classList.toggle('hidden', !hasMore);
            if (typeof toggleBtn.setAttribute === 'function') {
                toggleBtn.setAttribute('aria-expanded', String(Boolean(hasMore && nutritionInsightsExpanded)));
            }
            toggleBtn.classList.toggle('is-expanded', Boolean(hasMore && nutritionInsightsExpanded));
            const toggleText: any = domEl('nutrition-insights-toggle-text');
            if (toggleText) {
                const hiddenCount: number = Math.max(0, total - NUTRITION_INSIGHTS_PREVIEW_LIMIT);
                toggleText.innerText = nutritionInsightsExpanded
                    ? 'Show fewer tips'
                    : `Show ${hiddenCount} more tip${hiddenCount === 1 ? '' : 's'}`;
            }
        }
    }

    elNode.innerHTML = visibleItems
        .map((item: ActionableInsightItem): string => {
            const iconName: string = insightIconNameFor(item);
            let kickerText: string = String(item.badge || '');
            let bodyHtml: string = String(item.html || '');
            const patternMatch: RegExpMatchArray | null = bodyHtml.match(/^Pattern\s*\(([^)]+)\):\s*/i);
            if (patternMatch) {
                kickerText = `${kickerText} · ${patternMatch[1]}`;
                bodyHtml = bodyHtml.slice(patternMatch[0].length);
            } else if (/^Sleep pattern:\s*/i.test(bodyHtml)) {
                kickerText = 'Sleep pattern';
                bodyHtml = bodyHtml.replace(/^Sleep pattern:\s*/i, '');
            }
            return `<div class="insight-row is-${item.tone} is-kind-${item.kind}">
                <span class="insight-ico-wrap" aria-hidden="true">${svgIcon(iconName)}</span>
                <div class="insight-body">
                    <span class="insight-kicker">${escapeHTML(kickerText)}</span>
                    <p class="insight-text">${bodyHtml}</p>
                </div>
            </div>`;
        })
        .join('');
}

function renderDailyInsights(
    totals: DayTotalsSummary = dayTotals(appState.currentDate),
    targets: MacroTargets = activeTargetsForDate(appState.currentDate),
    microLogged: MicronutrientMap = computeMicrosForDay(appState.currentDate)
): void {
    const items: ActionableInsightItem[] = buildNutritionInsights(totals, targets, microLogged, 3);
    renderInsightsListInto('daily-insights-list', items);
}

// ============================================================================
// Quick Log / Usuals, Repeat Meal, + Log Sheet & Diary Food Mutations
// ============================================================================

let quickLogMeal: MealSlot | null = null;
let quickLogFilter: QuickLogFilterMode = 'all';

function quickLogTargetMeal(): MealSlot {
    return quickLogMeal || guessMealForNow();
}

function cycleQuickLogMeal(): void {
    const i: number = MEAL_KEYS.indexOf(quickLogTargetMeal());
    quickLogMeal = MEAL_KEYS[(i + 1) % MEAL_KEYS.length];
    renderQuickLog();
}

function setQuickLogFilter(mode: QuickLogFilterMode): void {
    const valid: readonly QuickLogFilterMode[] = ['all', 'frequent', 'recent', 'favorites', 'saved'];
    quickLogFilter = valid.includes(mode) ? mode : 'all';
    renderQuickLog();
}

function quickLogItems(limit: number = 10, filter: QuickLogFilterMode = 'all'): QuickLogItem[] {
    const saved: QuickLogItem[] = (appState.savedMeals || [])
        .slice()
        .sort(
            (a: SavedMeal, b: SavedMeal): number =>
                (b.lastUsedAt || b.createdAt || 0) - (a.lastUsedAt || a.createdAt || 0)
        )
        .slice(0, filter === 'saved' ? limit : 3)
        .map((meal: SavedMeal): QuickLogItem => ({ kind: 'meal', meal }));

    if (filter === 'saved') return saved;

    if (filter === 'recent') {
        return getRecentFoods(limit).map((food: FoodItem): QuickLogItem => ({ kind: 'food', food }));
    }

    const usualEntries: UsualFoodEntry[] =
        typeof getMostUsualFoods === 'function'
            ? getMostUsualFoods(limit, quickLogTargetMeal())
            : getRecentFoods(limit).map((food: FoodItem): UsualFoodEntry => ({
                  food,
                  count: 1,
                  pinned: false,
                  meals: [],
                  lastUsedAt: 0
              }));

    if (filter === 'favorites') {
        return usualEntries
            .filter((u: UsualFoodEntry): boolean => u.pinned)
            .map((u: UsualFoodEntry): QuickLogItem => ({ kind: 'food', food: u.food }));
    }

    if (filter === 'frequent') {
        return usualEntries
            .slice()
            .sort((a: UsualFoodEntry, b: UsualFoodEntry): number => b.count - a.count)
            .map((u: UsualFoodEntry): QuickLogItem => ({ kind: 'food', food: u.food }));
    }

    const pinnedFoods: QuickLogItem[] = usualEntries
        .filter((u: UsualFoodEntry): boolean => u.pinned)
        .map((u: UsualFoodEntry): QuickLogItem => ({ kind: 'food', food: u.food }));
    const regularFoods: QuickLogItem[] = usualEntries
        .filter((u: UsualFoodEntry): boolean => !u.pinned)
        .map((u: UsualFoodEntry): QuickLogItem => ({ kind: 'food', food: u.food }));
    return [...pinnedFoods, ...saved, ...regularFoods];
}

// Capture the destination now. The user may switch dates before pressing Undo.
// Reverting a batch must not create a second, single-item removal action.
function mealAdditionUndo(
    ids: (string | undefined)[],
    meal: MealSlot,
    dateKey: string = appState.currentDate,
    plan?: MealPlan,
    previousFrequency?: AppState['foodFrequency']
): ToastAction {
    const added = new Set(ids.filter(Boolean));
    const addedSnapshot = (entries: FoodItem[]) => JSON.stringify(entries.filter(e => added.has(e.id)));
    const logged = plan && addedSnapshot(getDayLog(dateKey).meals[meal] || []);
    // A staged batch copies only changed frequency entries. Capture those
    // changes (including evictions) without reverting later food suggestions.
    const frequencyChanges = new Map<string, string | undefined>();
    if (previousFrequency) {
        for (const key of new Set([...Object.keys(previousFrequency), ...Object.keys(appState.foodFrequency)])) {
            if (previousFrequency[key] !== appState.foodFrequency[key]) {
                frequencyChanges.set(key, JSON.stringify(appState.foodFrequency[key]));
            }
        }
    }
    return {
        label: 'Undo',
        onClick: (): void => {
            const log = appState.dailyLogs[dateKey];
            const entries = log?.meals[meal];
            if (!entries?.length) return;
            const kept = entries.filter((entry: FoodItem) => !entry.id || !added.has(entry.id));
            const count = entries.length - kept.length;
            if (!count) return;
            if (plan && (count !== added.size || mealPlan(dateKey, meal) || logged !== addedSnapshot(entries))) {
                showToast('This meal changed. Review it before removing entries.', true);
                return;
            }
            const foodFrequency = { ...appState.foodFrequency };
            if (previousFrequency) {
                for (const [key, after] of frequencyChanges) {
                    if (JSON.stringify(foodFrequency[key]) !== after) continue;
                    if (Object.prototype.hasOwnProperty.call(previousFrequency, key)) {
                        Object.defineProperty(foodFrequency, key, {
                            value: previousFrequency[key], writable: true, enumerable: true, configurable: true
                        });
                    } else delete foodFrequency[key];
                }
            }
            if (!commitMealChanges({
                dailyLogs: withMealEntries(dateKey, meal, kept),
                ...(previousFrequency ? { foodFrequency } : {}),
                ...(plan ? { mealPlans: changedPlans(dateKey, meal, plan) } : {})
            })) return;
            renderAll();
            showToast(`Removed ${count} item${count === 1 ? '' : 's'} from ${MEAL_LABELS[meal].toLowerCase()}.`);
        }
    };
}

function quickLogFood(food: FoodItem, meal: MealSlot = quickLogTargetMeal()): FoodItem {
    const entry: FoodItem = logFood(food, meal, { silent: true });
    showToast(
        `Added ${entry.name} to ${MEAL_LABELS[meal].toLowerCase()} · ${entry.calories} kcal`,
        false,
        mealAdditionUndo([entry.id], meal)
    );
    return entry;
}

function renderQuickLog(): void {
    const section: any = domEl('quick-log-section');
    const list: any = domEl('quick-log-list');
    if (!section || !list) return;
    const targetMeal: MealSlot = quickLogTargetMeal();
    const allItems: QuickLogItem[] = quickLogItems(12, 'all');
    const items: QuickLogItem[] =
        quickLogFilter === 'all' ? allItems : quickLogItems(12, quickLogFilter);
    section.classList.toggle('hidden', !allItems.length);
    const picker = byId<HTMLSelectElement>('quick-log-target');
    if (picker) picker.value = targetMeal;
    const mealLbl: any = domEl('quick-log-meal');
    if (mealLbl && mealLbl.innerText !== MEAL_LABELS[targetMeal]) {
        mealLbl.innerText = MEAL_LABELS[targetMeal];
    }
    setSegActive('ql-meal-pills', targetMeal);

    const filterBar: any = domEl('ql-filter-pills');
    if (filterBar && typeof filterBar.querySelectorAll === 'function') {
        Array.from(filterBar.querySelectorAll('button')).forEach((btn: any): void => {
            btn.classList.toggle('is-active', btn.dataset?.qlFilter === quickLogFilter);
        });
    }

    let qlSig = `${quickLogFilter}|${allItems.length}|${items.length}`;
    for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (it.kind === 'meal') {
            const m = it.meal;
            const mc = (m.items || []).reduce((s: number, f: FoodItem) => s + (Number(f.calories) || 0), 0);
            qlSig += `|M:${m.id}:${m.name}:${m.servings || 1}:${m.items?.length || 0}:${Math.round(mc)}`;
        } else {
            const f = it.food;
            const pin = typeof isFavoriteFood === 'function' && isFavoriteFood(f) ? 1 : 0;
            const cnt = typeof getFoodFrequencyCount === 'function' ? getFoodFrequencyCount(f) : 0;
            qlSig += `|F:${f.name}:${Math.round(Number(f.calories) || 0)}:${Math.round(Number(f.protein) || 0)}:${f.servingSize || ''}:${f.servingUnit || ''}:${pin}:${cnt}`;
        }
    }
    const expectedLen: number = items.length > 0 ? items.length : allItems.length > 0 ? 1 : 0;
    const curLen: number = list.children ? list.children.length : -1;
    if (list._mfQuickSig === qlSig && curLen === expectedLen) {
        return;
    }
    list._mfQuickSig = qlSig;
    list.innerHTML = '';

    if (!items.length && allItems.length > 0) {
        const emptyHint: string =
            quickLogFilter === 'favorites'
                ? 'Tap the star next to a food to pin it here.'
                : quickLogFilter === 'saved'
                  ? 'Save a meal in Recipes to see it here.'
                  : 'Log foods to see them here.';
        list.innerHTML = `<div class="ql-empty-hint tiny muted">${escapeHTML(emptyHint)}</div>`;
        return;
    }

    const frag: any =
        typeof document !== 'undefined' && typeof document.createDocumentFragment === 'function'
            ? document.createDocumentFragment()
            : null;
    const targetParent: any = frag || list;

    items.forEach((item: QuickLogItem): void => {
        const card: any = document.createElement('div');
        card.className = 'ql-item';
        if (item.kind === 'meal') {
            const yieldServings: number =
                Number(item.meal.servings) > 0 ? Number(item.meal.servings) : 1;
            const totalKcal: number = (item.meal.items || []).reduce(
                (sum: number, f: FoodItem): number => sum + (Number(f.calories) || 0),
                0
            );
            const totalPro: number = (item.meal.items || []).reduce(
                (sum: number, f: FoodItem): number => sum + (Number(f.protein) || 0),
                0
            );
            const perServingKcal: number = Math.round(totalKcal / yieldServings);
            const perServingPro: number = Math.round(totalPro / yieldServings);
            const proBit: string =
                perServingPro >= 8 ? ` · <span class="ql-pro">${perServingPro}g P</span>` : '';
            const yieldBit: string =
                yieldServings !== 1
                    ? ` · 1/${formatAmount(yieldServings)}`
                    : ` · ${item.meal.items.length} items`;
            card.title = item.meal.name;
            card.innerHTML = `<span class="fi sm fi-meal" aria-hidden="true">${svgIcon('bookmark')}</span>
                <div class="ql-info">
                    <p class="ql-name">${escapeHTML(item.meal.name)}</p>
                    <p class="ql-kcal">${perServingKcal.toLocaleString('en-US')} kcal<span class="ql-extra">${proBit}${escapeHTML(yieldBit)}</span></p>
                </div>
                <button type="button" class="ql-add" aria-label="Log ${escapeHTML(item.meal.name)}">${svgIcon('plus')}</button>`;
            const addBtn: any = card.querySelector('.ql-add');
            if (addBtn) {
                addBtn.onclick = (event?: any): void => {
                    event?.stopPropagation?.();
                    logSavedMeal(item.meal.id, quickLogTargetMeal(), 1);
                };
            }
            card.onclick = (event?: any): void => {
                if (!event?.target?.closest?.('.ql-add')) {
                    logSavedMeal(item.meal.id, quickLogTargetMeal(), 1);
                }
            };
        } else {
            const food: FoodItem = item.food;
            const pinned: boolean = typeof isFavoriteFood === 'function' && isFavoriteFood(food);
            const count: number = typeof getFoodFrequencyCount === 'function' ? getFoodFrequencyCount(food) : 0;
            if (pinned) card.classList.add('is-pinned');
            card.title = food.name;
            const leadHtml: string = pinned
                ? `<span class="ql-pin-ico" title="Pinned usual" aria-hidden="true">${svgIcon('star-solid')}</span>`
                : foodIconHtml(food, 'sm');
            const proVal: number = Math.round(Number(food.protein) || 0);
            const proBit: string = proVal >= 8 ? ` · <span class="ql-pro">${proVal}g P</span>` : '';
            const countBit: string = count >= 3 ? ` · ×${count}` : '';
            const portionBit: string = `${formatAmount(food.servingSize)} ${food.servingUnit || ''}`.trim();
            card.innerHTML = `${leadHtml}
                <button type="button" class="ql-info" aria-label="Review ${escapeHTML(food.name)} portion">
                    <span class="ql-name">${escapeHTML(shortFoodName(food.name))}</span>
                    <span class="ql-kcal">${Number(food.calories || 0).toLocaleString('en-US')} kcal<span class="ql-extra">${proBit} · ${escapeHTML(portionBit)}${countBit}</span></span>
                </button>
                <button type="button" class="ql-add" aria-label="Log ${escapeHTML(food.name)} again">${svgIcon('plus')}</button>`;
            const addBtn: any = card.querySelector('.ql-add');
            if (addBtn) {
                addBtn.onclick = (event?: any): void => {
                    event?.stopPropagation?.();
                    quickLogFood(food);
                };
            }
            card.onclick = (event?: any): void => {
                if (!event?.target?.closest?.('.ql-add')) {
                    openFoodReview(food, { meal: quickLogTargetMeal() });
                }
            };
        }
        targetParent.appendChild(card);
    });
    if (frag) list.appendChild(frag);
}

function lastMealBefore(
    meal: MealSlot,
    dateKey: string = appState.currentDate,
    maxBack: number = 30
): LastMealMatch | null {
    const base: Date = parseLocalDate(dateKey);
    for (let i = 1; i <= maxBack; i++) {
        const d: Date = new Date(base);
        d.setDate(base.getDate() - i);
        const key: string = localDateKey(d);
        const foods: FoodItem[] = getDayLog(key).meals?.[meal] || [];
        if (foods.length) {
            const label: string =
                i === 1
                    ? 'yesterday'
                    : d.toLocaleDateString('en-US', { weekday: 'long' }) +
                      (i > 6
                          ? `, ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
                          : '');
            return { key, foods, label };
        }
    }
    return null;
}

function repeatMealFrom(fromKey: string, meal: MealSlot): FoodItem[] {
    const foods: FoodItem[] = getDayLog(fromKey).meals?.[meal] || [];
    if (!foods.length) return [];
    const entries: FoodItem[] = foods.map((f: FoodItem): FoodItem =>
        logFood(f, meal, { silent: true })
    );
    const kcal: number = entries.reduce(
        (sum: number, e: FoodItem): number => sum + (Number(e.calories) || 0),
        0
    );
    showToast(
        `Added ${entries.length} item${entries.length === 1 ? '' : 's'} to ${MEAL_LABELS[meal].toLowerCase()} · ${kcal.toLocaleString('en-US')} kcal`,
        false,
        mealAdditionUndo(entries.map((entry) => entry.id), meal)
    );
    return entries;
}

/** v3.77: how far back the Today-card "Repeat yesterday" chip looks (stale meals aren't offered). */
const MEAL_REPEAT_CHIP_MAX_BACK = 6;

/** Shows a one-tap "Repeat yesterday · 640 kcal" chip on an empty meal card's header. */
function syncMealRepeatChip(meal: MealSlot, count: number): void {
    const chip: any = domEl(`meal-repeat-${meal}`);
    const card: any = domEl(`meal-${meal}`);
    const last: LastMealMatch | null =
        count > 0 ? null : lastMealBefore(meal, appState.currentDate, MEAL_REPEAT_CHIP_MAX_BACK);
    const show: boolean = Boolean(last);
    if (chip) chip.classList.toggle('hidden', !show);
    if (card && card.classList) card.classList.toggle('has-repeat', show);
    if (!last || !chip) return;
    const kcal: number = last.foods.reduce(
        (sum: number, f: FoodItem): number => sum + (Number(f.calories) || 0),
        0
    );
    const names: string = groupMealEntries(last.foods)
        .map((g: GroupedMealEntry): string => (g.count > 1 ? `${g.food.name} ×${g.count}` : g.food.name))
        .join(', ');
    const dayLabel: string = last.label === 'yesterday' ? 'yesterday' : last.label;
    const textEl: any = domEl(`meal-repeat-text-${meal}`);
    if (textEl) textEl.innerText = `Repeat ${dayLabel}`;
    const kcalEl: any = domEl(`meal-repeat-kcal-${meal}`);
    if (kcalEl) kcalEl.innerText = `${kcal.toLocaleString('en-US')} kcal`;
    const label: string = `Repeat ${MEAL_LABELS[meal].toLowerCase()} from ${dayLabel}: ${names} (${kcal.toLocaleString('en-US')} kcal)`;
    if (typeof chip.setAttribute === 'function') {
        chip.setAttribute('aria-label', label);
        chip.setAttribute('title', label);
    }
}

/** One tap on the meal card chip: log last time's meal again (toast offers Undo). */
function repeatLastMealQuick(meal: MealSlot): FoodItem[] {
    const last: LastMealMatch | null = lastMealBefore(meal, appState.currentDate, MEAL_REPEAT_CHIP_MAX_BACK);
    if (!last) return [];
    return repeatMealFrom(last.key, meal);
}

let logSheetMeal: MealSlot = 'breakfast';

function openLogSheet(): void {
    setLogSheetMeal(guessMealForNow(), { skipRecent: true });
    const d: string = appState.currentDate;
    const dateEl: any = domEl('log-sheet-date');
    if (dateEl) {
        dateEl.innerText = d === localDateKey() ? 'Today' : formatDiaryDateFallback(d);
        if (dateEl.classList) dateEl.classList.toggle('is-today', d === localDateKey());
    }
    // Live remaining calorie context right in the Log Studio header
    const budgetEl: any = domEl('log-sheet-budget');
    if (budgetEl) {
        const goalKcal: number = Math.max(0, Number(dayGoal(d)) || 0);
        const eatenKcal: number = Math.max(0, Number(dayTotals(d).calories) || 0);
        const rem: number = goalKcal - eatenKcal;
        if (goalKcal > 0) {
            budgetEl.innerText =
                rem >= 0
                    ? `${Math.round(rem).toLocaleString('en-US')} kcal left`
                    : `${Math.round(Math.abs(rem)).toLocaleString('en-US')} kcal over`;
            if (budgetEl.classList) {
                budgetEl.classList.remove('hidden');
                budgetEl.classList.toggle('is-over', rem < 0);
            }
        } else if (budgetEl.classList) {
            budgetEl.classList.add('hidden');
        }
    }
    // Live hydration progress & undo chip inside Quick water strip
    updateLogSheetWater(d);
    const backLabelEl: any = domEl('log-sheet-back-label');
    if (backLabelEl) {
        const tabLabels: Record<string, string> = {
            nutrition: 'Back to Today',
            dashboard: 'Back to Nutrition',
            progress: 'Back to Progress',
            diary: 'Back to Diary'
        };
        backLabelEl.innerText = tabLabels[String(appState.activeTab || 'nutrition')] || 'Back';
    }
    toggleLogMoveChoices(false);
    toggleLogMoreTools(false);
    if (typeof syncAiFeatureVisibility === 'function') syncAiFeatureVisibility();
    renderLogSheetRecent();
    showOverlay('modal-log');
    const scrollBody: any = domEl('log-sheet-scroll-body');
    if (scrollBody) {
        if (typeof requestAnimationFrame === 'function') {
            requestAnimationFrame((): void => {
                if (scrollBody.scrollTop > 0) scrollBody.scrollTop = 0;
            });
        } else if (scrollBody.scrollTop > 0) {
            scrollBody.scrollTop = 0;
        }
    }
}

function closeLogSheet(): void {
    hideOverlay('modal-log');
}

function setLogSheetMeal(meal: MealSlot, opts?: { skipRecent?: boolean }): void {
    logSheetMeal = MEAL_KEYS.includes(meal) ? meal : 'snacks';
    setSegActive('log-meal-seg', logSheetMeal);
    const titleEl: any = domEl('log-title');
    if (titleEl) titleEl.innerText = `Add to ${MEAL_LABELS[logSheetMeal]}`;
    if (!opts?.skipRecent) renderLogSheetRecent();
}

/** Weight / Exercise tile: reveals the two choices inline so neither action is buried. */
// v3.27 Today (mockup): logged meals show as compact cards; tap to see their foods.
function toggleMealCard(meal: string, force?: boolean): void {
    const card: any = domEl(`meal-${meal}`);
    if (!card) return;
    if (typeof force !== 'boolean') {
        const listEl: any = domEl(`logged-list-${meal}`);
        const hasEntries: boolean = Boolean(listEl && listEl.children && listEl.children.length > 0);
        if (!hasEntries && typeof openFoodSearchModal === 'function') {
            openFoodSearchModal(meal as MealSlot);
            return;
        }
    }
    const open: boolean = typeof force === 'boolean' ? force : !card.classList.contains('is-open');
    card.classList.toggle('is-open', open);
    const btn: any = domEl(`meal-toggle-${meal}`);
    if (btn) {
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        const label: string = MEAL_LABELS[meal as MealSlot] || meal;
        btn.setAttribute('aria-label', `${open ? 'Hide' : 'Show'} ${label} foods`);
    }
}

function shortFoodName(name: string): string {
    const raw: string = String(name || '');
    const short: string = raw.replace(/\s*\([^)]*\)/g, '').replace(/\s{2,}/g, ' ').trim();
    return short || raw;
}

function toggleLogMoveChoices(force?: boolean): void {
    const box: any = domEl('log-move-choices');
    if (!box || !box.classList) return;
    const open: boolean = typeof force === 'boolean' ? force : box.classList.contains('hidden');
    box.classList.toggle('hidden', !open);
    const moveBtn: any = domEl('log-move-btn');
    if (moveBtn) {
        moveBtn.setAttribute?.('aria-expanded', open ? 'true' : 'false');
        moveBtn.classList?.toggle?.('is-expanded', open);
    }
}

function toggleLogMoreTools(force?: boolean): void {
    const body: any = domEl('log-more-tools-body');
    if (!body || !body.classList) return;
    const open: boolean = typeof force === 'boolean' ? force : body.classList.contains('hidden');
    body.classList.toggle('hidden', !open);
    const toggleBtn: any = domEl('log-more-tools-toggle');
    if (toggleBtn) {
        toggleBtn.setAttribute?.('aria-expanded', open ? 'true' : 'false');
        toggleBtn.classList?.toggle?.('is-open', open);
    }
}

function logSheetAction(action: string): void {
    const meal: MealSlot = logSheetMeal;
    closeLogSheet();
    switch (action) {
        case 'search':
            openFoodSearchModal(meal);
            return;
        case 'scan':
            if (typeof openScannerModal === 'function') openScannerModal(meal);
            return;
        case 'photo':
            triggerVisionUpload(meal);
            return;
        case 'describe':
            openDescribeModal(meal);
            return;
        case 'voice':
            openDescribeModal(meal);
            if (typeof toggleVoiceMealLogging === 'function') toggleVoiceMealLogging('describe');
            return;
        case 'quick':
            openQuickLogModal(meal);
            return;
        case 'routine':
            if (typeof openRecurringModal === 'function') openRecurringModal();
            return;
        case 'recipes':
            if (typeof openRecipeBuilderModal === 'function') openRecipeBuilderModal();
            return;
        case 'planner':
            if (typeof openMealPlannerModal === 'function') openMealPlannerModal();
            return;
        case 'groceries':
            if (typeof openGroceryListModal === 'function') openGroceryListModal();
            return;
        case 'health':
            if (typeof openHealthSync === 'function') openHealthSync('guide');
            return;
        case 'custom':
            if (typeof openCustomFoodModal === 'function') openCustomFoodModal();
            return;
        case 'exercise':
            openExerciseModal();
            return;
        case 'weight':
            if (typeof switchTab === 'function') switchTab('progress');
            if (typeof setProgressSubTab === 'function') setProgressSubTab('weight');
            domEl('weight-log-input')?.focus?.();
            return;
    }
}

function openUsualsManager(): void {
    const meal: MealSlot = quickLogTargetMeal();
    openFoodSearchModal(meal);
    if (typeof setSearchDensityFilter === 'function') {
        setSearchDensityFilter('usuals');
    }
}

/**
 * v3.77 smarter recents: keep the meal-aware order from getMostUsualFoods, but sink foods
 * you've already eaten today (you rarely have the same thing twice) and foods the
 * "Repeat … from yesterday" row already offers. Pinned usuals never sink.
 */
function rankLogSheetRecents(foods: FoodItem[], repeatFoods: FoodItem[] = []): FoodItem[] {
    const keyOf = (f: FoodItem): string =>
        typeof normalizedFoodKey === 'function' ? normalizedFoodKey(f) : String(f?.name || '').trim().toLowerCase();
    const eatenToday: Set<string> = new Set<string>();
    const meals: Partial<Record<MealSlot, FoodItem[]>> = getDayLog().meals || {};
    MEAL_KEYS.forEach((m: MealSlot): void => {
        (meals[m] || []).forEach((f: FoodItem): void => {
            eatenToday.add(keyOf(f));
        });
    });
    const offered: Set<string> = new Set<string>(repeatFoods.map(keyOf));
    const seen: Set<string> = new Set<string>();
    const fresh: FoodItem[] = [];
    const sunk: FoodItem[] = [];
    foods.forEach((food: FoodItem): void => {
        if (!food) return;
        const key: string = keyOf(food);
        if (!key || seen.has(key)) return;
        seen.add(key);
        const pinned: boolean = typeof isFavoriteFood === 'function' && isFavoriteFood(food);
        (!pinned && (eatenToday.has(key) || offered.has(key)) ? sunk : fresh).push(food);
    });
    return fresh.concat(sunk);
}

function renderLogSheetRecent(): void {
    const box: any = domEl('log-sheet-recent');
    if (!box) return;
    const last: LastMealMatch | null = lastMealBefore(logSheetMeal);
    const foods: FoodItem[] = rankLogSheetRecents(
        typeof getMostUsualFoods === 'function'
            ? getMostUsualFoods(12, logSheetMeal).map((u: UsualFoodEntry): FoodItem => u.food)
            : getRecentFoods(8),
        last ? last.foods : []
    ).slice(0, 5);
    box.innerHTML = '';

    if (last) {
        const kcal: number = last.foods.reduce(
            (sum: number, f: FoodItem): number => sum + (Number(f.calories) || 0),
            0
        );
        const row: any = document.createElement('button');
        row.type = 'button';
        row.className = 'repeat-row';
        row.innerHTML = `<span class="fi fi-meal" aria-hidden="true">${svgIcon('clock-rotate-left')}</span>
            <span class="rr-main"><b>Repeat ${escapeHTML(MEAL_LABELS[logSheetMeal].toLowerCase())} from ${escapeHTML(last.label)}</b>
            <span>${escapeHTML(last.foods.map((f: FoodItem): string => f.name).join(', '))}</span></span>
            <span class="rr-kcal">+${kcal.toLocaleString('en-US')} kcal</span>`;
        row.onclick = (): void => {
            closeLogSheet();
            repeatMealFrom(last.key, logSheetMeal);
        };
        box.appendChild(row);
    }

    if (foods.length || last || Object.keys(appState.dailyLogs).length) {
        const headRow: any = document.createElement('div');
        headRow.className = 'log-recent-head';
        headRow.innerHTML = `<p class="list-label">${foods.length ? 'Recent' : 'Diary'}</p>
            <button type="button" class="history-link" onclick="openMealHistory()">${svgIcon('clock-rotate-left')}Past meals</button>`;
        box.appendChild(headRow);
    }

    if (foods.length) {
        const group: any = document.createElement('div');
        group.className = 'log-recent-group';

        foods.forEach((food: FoodItem): void => {
            const pinned: boolean = typeof isFavoriteFood === 'function' && isFavoriteFood(food);
            const proG: number = Math.round(Number(food.protein) || 0);
            const servingStr: string = `${formatAmount(food.servingSize)} ${food.servingUnit || ''}`.trim();
            const metaParts: string[] = [`${Number(food.calories || 0).toLocaleString('en-US')} kcal`];
            if (proG > 0) metaParts.push(`${proG}g P`);
            if (servingStr) metaParts.push(servingStr);

            const row: any = document.createElement('div');
            row.className = 'entry';
            row.innerHTML = `${foodIconHtml(food, 'sm')}
                <div class="entry-main"><p class="entry-name">${escapeHTML(food.name)}${pinned ? ` <span class="ql-pin-ico" title="Pinned usual" aria-hidden="true">${svgIcon('star-solid')}</span>` : ''}</p><p class="entry-meta">${escapeHTML(metaParts.join(' · '))}</p></div>
                <button type="button" class="meal-plus" aria-label="Log ${escapeHTML(food.name)} again">${svgIcon('plus')}</button>`;
            const doQuickAdd = (): void => {
                closeLogSheet();
                quickLogFood(food, logSheetMeal);
            };
            row.onclick = doQuickAdd;
            const plusBtn: any = row.querySelector('.meal-plus');
            if (plusBtn) {
                plusBtn.onclick = (event?: any): void => {
                    event?.stopPropagation?.();
                    doQuickAdd();
                };
            }
            group.appendChild(row);
        });
        box.appendChild(group);
    }
}

function prepareDiaryFood(food: FoodItem): FoodItem {
    const normalized: FoodItem = normalizeNutritionObject(food);
    const round1 = (v: number): number => Math.round(v * 10) / 10;
    const carbsVal: number = Math.max(0, Number(normalized.carbs) || 0);
    const fatsVal: number = Math.max(0, Number(normalized.fats) || 0);
    normalized.fiber = Math.min(carbsVal, round1(Math.max(0, Number(normalized.fiber ?? food.fiber) || 0)));
    normalized.sugar = Math.min(carbsVal, round1(Math.max(0, Number(normalized.sugar ?? food.sugar) || 0)));
    normalized.addedSugar = Math.min(
        normalized.sugar,
        round1(Math.max(0, Number(normalized.addedSugar ?? food.addedSugar) || 0))
    );
    normalized.saturatedFat = Math.min(
        fatsVal,
        round1(Math.max(0, Number(normalized.saturatedFat ?? food.saturatedFat) || 0))
    );
    normalized.netCarbs = round1(Math.max(0, carbsVal - normalized.fiber));
    const trimmedBrand: string = String(food.brand || '').trim();
    if (trimmedBrand && !normalized.brand) {
        normalized.brand = trimmedBrand;
    }

    const catalogKey = bowlCatalogKey(food);
    if (catalogKey) normalized.catalogKey = catalogKey;
    normalized.id = createDiaryEntryId();
    normalized.timestamp = new Date().toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
    });
    return normalized;
}

function logFood(
    food: FoodItem,
    meal: MealSlot,
    { silent = false }: { silent?: boolean } = {}
): FoodItem {
    const resolvedMeal: MealSlot = MEAL_KEYS.includes(meal) ? meal : guessMealForNow();
    const dateKey: string = appState.currentDate;
    const log: DayLog = ensureDayLog(dateKey);

    const normalized = prepareDiaryFood(food);
    log.meals[resolvedMeal]!.push(normalized);

    updateFoodMemory(normalized, resolvedMeal);

    const target: number = appState.targets.calories;
    const newTotal: number = dayTotals(dateKey).calories;
    const prevTotal: number = newTotal - normalized.calories;
    if (prevTotal < target && newTotal >= target && newTotal <= target * 1.15) {
        triggerConfetti();
    }

    if (!silent) {
        toggleMealCard(resolvedMeal, true);
        showToast(
            `Added ${normalized.name} to ${MEAL_LABELS[resolvedMeal].toLowerCase()} · ${normalized.calories} kcal`,
            false,
            {
                label: 'Undo',
                onClick: (): void => {
                    undoJustLoggedFood(normalized, resolvedMeal, dateKey);
                }
            }
        );
    }
    renderAll();
    saveStateToLocalStorage();
    return normalized;
}

function undoJustLoggedFood(
    entry: FoodItem,
    meal: MealSlot,
    dateKey: string = appState.currentDate
): void {
    const entries: FoodItem[] | undefined = appState.dailyLogs[dateKey]?.meals?.[meal];
    if (!entries || !entry?.id) return;
    const beforeLen: number = entries.length;
    appState.dailyLogs[dateKey].meals[meal] = entries.filter(
        (x: FoodItem): boolean => x.id !== entry.id
    );
    if (appState.dailyLogs[dateKey].meals[meal]!.length === beforeLen) return;
    renderAll();
    saveStateToLocalStorage();
    if (typeof onSearchQuickAddUndone === 'function') {
        onSearchQuickAddUndone(entry);
    }
    showToast(`Undid ${entry.name}.`);
}

let lastRemovedEntry: RemovedEntrySnapshot | null = null;

function removeFood(
    id: string | undefined,
    meal: MealSlot,
    dateKey: string = appState.currentDate
): void {
    const entries: FoodItem[] | undefined = appState.dailyLogs[dateKey]?.meals?.[meal];
    let skippedRecurring = false;
    let removedName = '';
    let hadSiblingCopy = false;
    if (entries && id) {
        const index: number = entries.findIndex((x: FoodItem): boolean => x.id === id);
        if (index >= 0) {
            const targetEntry: FoodItem = entries[index];
            removedName = String(targetEntry.name || '').trim();
            const targetKey: string = mealEntryGroupKey(targetEntry);
            hadSiblingCopy = entries.some(
                (x: FoodItem): boolean => x.id !== id && mealEntryGroupKey(x) === targetKey
            );
            lastRemovedEntry = { dateKey, meal, index, entry: targetEntry };
            if (targetEntry.recurringId) {
                const log: DayLog = ensureDayLog(dateKey);
                if (!Array.isArray(log.skippedRecurringIds)) log.skippedRecurringIds = [];
                if (!log.skippedRecurringIds.includes(targetEntry.recurringId)) {
                    log.skippedRecurringIds.push(targetEntry.recurringId);
                }
                skippedRecurring = true;
            }
        }
        appState.dailyLogs[dateKey].meals[meal] = entries.filter(
            (x: FoodItem): boolean => x.id !== id
        );
    }
    const toastMsg: string = skippedRecurring
        ? 'Skipped for this day (still repeats automatically).'
        : removedName
          ? hadSiblingCopy
              ? `Removed 1 × ${removedName}.`
              : `Removed ${removedName}.`
          : 'Entry removed.';
    showToast(
        toastMsg,
        false,
        lastRemovedEntry ? { label: 'Undo', onClick: undoRemoveFood } : null
    );
    renderAll();
    saveStateToLocalStorage();
}

let mealRowSwipeBound = false;

function bindMealRowSwipeToRemove(): void {
    if (mealRowSwipeBound || typeof document === 'undefined') return;
    const host: any = domEl('meal-cards');
    if (!host || typeof host.addEventListener !== 'function') return;
    mealRowSwipeBound = true;

    let activeRow: HTMLElement | null = null;
    let startX = 0;
    let startY = 0;
    let startT = 0;
    let locked: 'h' | 'v' | null = null;
    let dx = 0;

    const resetRow = (row: HTMLElement | null): void => {
        if (!row) return;
        row.classList.remove('is-swiping', 'is-swipe-armed');
        row.style.transform = '';
    };

    host.addEventListener(
        'touchstart',
        (ev: TouchEvent): void => {
            if (!ev.touches || ev.touches.length !== 1) return;
            const target = ev.target as HTMLElement | null;
            if (!target || typeof target.closest !== 'function') return;
            if (target.closest('.entry-steppers, button.entry-step')) return;
            const row = target.closest('.entry[data-entry-id]') as HTMLElement | null;
            if (!row) return;
            activeRow = row;
            startX = ev.touches[0].clientX;
            startY = ev.touches[0].clientY;
            startT = Date.now();
            locked = null;
            dx = 0;
        },
        { passive: true }
    );

    host.addEventListener(
        'touchmove',
        (ev: TouchEvent): void => {
            if (!activeRow || !ev.touches || ev.touches.length !== 1) return;
            const rawDx: number = ev.touches[0].clientX - startX;
            const rawDy: number = ev.touches[0].clientY - startY;
            if (!locked) {
                if (Math.abs(rawDy) > 10 && Math.abs(rawDy) >= Math.abs(rawDx)) {
                    locked = 'v';
                    return;
                }
                if (rawDx < -12 && Math.abs(rawDx) > Math.abs(rawDy) * 1.35) {
                    locked = 'h';
                    activeRow.classList.add('is-swiping');
                } else {
                    return;
                }
            }
            if (locked !== 'h') return;
            if (ev.cancelable) ev.preventDefault();
            dx = Math.max(-132, Math.min(0, rawDx));
            activeRow.style.transform = `translate3d(${dx}px, 0, 0)`;
            activeRow.classList.toggle('is-swipe-armed', dx <= -72);
        },
        { passive: false }
    );

    const finishSwipe = (cancelled: boolean): void => {
        if (!activeRow) return;
        const row = activeRow;
        const wasHorizontal = locked === 'h';
        const finalDx = dx;
        const elapsed = Date.now() - startT;
        activeRow = null;
        locked = null;
        dx = 0;

        if (!wasHorizontal) return;
        const shouldRemove = !cancelled && (finalDx <= -72 || (finalDx <= -42 && elapsed < 220));
        resetRow(row);
        if (!shouldRemove) return;

        const entryId: string = row.getAttribute('data-entry-id') || '';
        const meal = (row.getAttribute('data-entry-meal') || 'breakfast') as MealSlot;
        const dateKey: string = row.getAttribute('data-entry-date') || appState.currentDate;
        const groupRaw: string = row.getAttribute('data-entry-group-ids') || '';
        const groupIds: string[] = groupRaw ? groupRaw.split(',').filter(Boolean) : [];
        if (groupIds.length > 1) {
            removeFoodGroup(groupIds, meal, dateKey);
        } else if (entryId) {
            removeFood(entryId, meal, dateKey);
        }
    };

    host.addEventListener('touchend', (): void => finishSwipe(false), { passive: true });
    host.addEventListener('touchcancel', (): void => finishSwipe(true), { passive: true });
}

function addOneCopyToMeal(
    food: FoodItem,
    meal: MealSlot,
    dateKey: string = appState.currentDate,
    silent: boolean = false
): FoodItem {
    const copy: FoodItem = JSON.parse(JSON.stringify(food)) as FoodItem;
    delete copy.id;
    delete copy.timestamp;
    delete copy.loggedAt;
    delete copy.recurringId;
    const prevDate: string = appState.currentDate;
    appState.currentDate = dateKey;
    const added: FoodItem = logFood(copy, meal, { silent });
    appState.currentDate = prevDate;
    return added;
}

function removeFoodGroup(
    ids: string[],
    meal: MealSlot,
    dateKey: string = appState.currentDate
): void {
    const entries: FoodItem[] | undefined = appState.dailyLogs[dateKey]?.meals?.[meal];
    const idSet = new Set<string>(ids.filter(Boolean));
    if (!entries || idSet.size === 0) return;

    const batch: { index: number; entry: FoodItem }[] = [];
    let skippedRecurring = false;
    entries.forEach((entry: FoodItem, index: number): void => {
        if (!entry.id || !idSet.has(entry.id)) return;
        batch.push({ index, entry });
        if (entry.recurringId) {
            const log: DayLog = ensureDayLog(dateKey);
            if (!Array.isArray(log.skippedRecurringIds)) log.skippedRecurringIds = [];
            if (!log.skippedRecurringIds.includes(entry.recurringId)) {
                log.skippedRecurringIds.push(entry.recurringId);
            }
            skippedRecurring = true;
        }
    });
    if (!batch.length) return;
    lastRemovedEntry = {
        dateKey,
        meal,
        index: batch[0].index,
        entry: batch[0].entry,
        batch
    };
    appState.dailyLogs[dateKey].meals[meal] = entries.filter(
        (x: FoodItem): boolean => !x.id || !idSet.has(x.id)
    );
    const label: string =
        batch.length > 1
            ? `Removed ${batch.length} × ${batch[0].entry.name}.`
            : skippedRecurring
              ? 'Skipped for this day (still repeats automatically).'
              : `Removed ${batch[0].entry.name}.`;
    showToast(label, false, { label: 'Undo', onClick: undoRemoveFood });
    renderAll();
    saveStateToLocalStorage();
}

function undoRemoveFood(): void {
    if (!lastRemovedEntry) return;
    const { dateKey, meal, index, entry, batch } = lastRemovedEntry;
    const log: DayLog = ensureDayLog(dateKey);
    const arr: FoodItem[] = log.meals[meal]!;
    const toRestore: { index: number; entry: FoodItem }[] =
        batch && batch.length ? batch : [{ index, entry }];
    toRestore.forEach((item: { index: number; entry: FoodItem }): void => {
        if (item.entry.recurringId && Array.isArray(log.skippedRecurringIds)) {
            log.skippedRecurringIds = log.skippedRecurringIds.filter(
                (sid: string): boolean => sid !== item.entry.recurringId
            );
        }
        arr.splice(Math.min(item.index, arr.length), 0, item.entry);
    });
    lastRemovedEntry = null;
    toggleMealCard(meal, true);
    renderAll();
    saveStateToLocalStorage();
}

function updateFoodMemory(food: FoodItem, meal: MealSlot, dateKey: string = appState.currentDate, state: AppState = appState): void {
    const hash: string = (food.name || '').toLowerCase().trim();
    if (!hash) return;
    if (!state.foodFrequency) state.foodFrequency = {};
    if (
        !Object.prototype.hasOwnProperty.call(state.foodFrequency, hash) ||
        !state.foodFrequency[hash] ||
        typeof state.foodFrequency[hash] !== 'object'
    ) {
        Object.defineProperty(state.foodFrequency, hash, {
            value: { food, count: 0, meals: [] },
            writable: true,
            enumerable: true,
            configurable: true
        });
    }
    const old = state.foodFrequency[hash];
    const entry: FoodFrequencyEntry = state === appState ? old :
        { ...old, meals: Array.isArray(old.meals) ? [...old.meals] : [] };
    state.foodFrequency[hash] = entry;
    entry.food = food;
    entry.count++;
    entry.lastUsed = dateKey;
    entry.lastUsedAt = Date.now();
    if (!Array.isArray(entry.meals)) entry.meals = [];
    if (!entry.meals.includes(meal)) {
        entry.meals.push(meal);
    }
    pruneFoodFrequency(state);
}

function getSuggestionsForMeal(meal: MealSlot): FoodItem[] {
    if (!appState.foodFrequency) return [];
    return Object.values(appState.foodFrequency)
        .filter((x: FoodFrequencyEntry): boolean => Array.isArray(x.meals) && x.meals.includes(meal))
        .sort((a: FoodFrequencyEntry, b: FoodFrequencyEntry): number => b.count - a.count)
        .map((x: FoodFrequencyEntry): FoodItem => x.food)
        .slice(0, 5);
}

function getRecentFoods(limit: number = 12): FoodItem[] {
    return Object.values(appState.foodFrequency || {})
        .sort(
            (a: FoodFrequencyEntry, b: FoodFrequencyEntry): number =>
                (b.lastUsedAt || 0) - (a.lastUsedAt || 0) ||
                String(b.lastUsed || '').localeCompare(String(a.lastUsed || '')) ||
                b.count - a.count
        )
        .map((x: FoodFrequencyEntry): FoodItem => x.food)
        .slice(0, limit);
}

function renderSmartSuggestionSlot(meal: MealSlot): void {
    const container: any = domEl(`suggestion-slot-${meal}`);
    if (!container) return;
    container.innerHTML = '';
    const count: number = (getDayLog().meals?.[meal] || []).length;
    const saveBtn: any = domEl(`meal-save-${meal}`);
    if (saveBtn) {
        saveBtn.classList.toggle('hidden', count < 1);
    }
    const footBar: any = domEl(`meal-foot-${meal}`);
    if (footBar) {
        footBar.classList.toggle('hidden', count < 1);
    }
    const planned = Boolean(mealPlan(appState.currentDate, meal));
    syncMealRepeatChip(meal, planned ? 1 : count);
    if (count > 0 || planned) return;

    const last: LastMealMatch | null = lastMealBefore(meal);
    if (last) {
        const kcal: number = last.foods.reduce(
            (sum: number, f: FoodItem): number => sum + (Number(f.calories) || 0),
            0
        );
        const repeat: any = document.createElement('button');
        repeat.type = 'button';
        repeat.className = 'suggest';
        repeat.onclick = (): void => {
            repeatMealFrom(last.key, meal);
        };
        const yesterdaySummary: string = groupMealEntries(last.foods)
            .map((g: GroupedMealEntry): string => (g.count > 1 ? `${g.food.name} ×${g.count}` : g.food.name))
            .join(', ');
        repeat.innerHTML = `${svgIcon('clock-rotate-left')}
            <span class="min-w-0 truncate">${last.label === 'yesterday' ? 'Same as yesterday' : `Same as ${escapeHTML(last.label)}`}: <b>${escapeHTML(yesterdaySummary)}</b></span>
            <span class="plus">+ ${kcal.toLocaleString('en-US')} kcal</span>`;
        container.appendChild(repeat);
    }

    const mealUsuals: FoodItem[] =
        typeof getMostUsualFoods === 'function'
            ? getMostUsualFoods(8, meal)
                  .filter((u: UsualFoodEntry): boolean => u.pinned || u.meals.includes(meal))
                  .map((u: UsualFoodEntry): FoodItem => u.food)
            : getSuggestionsForMeal(meal);

    if (!last && mealUsuals.length > 0) {
        const favorite: FoodItem = mealUsuals[0];
        const card: any = document.createElement('button');
        card.type = 'button';
        card.className = 'suggest';
        card.onclick = (): void => {
            quickLogFood(favorite, meal);
        };
        card.innerHTML = `${svgIcon('star')}
            <span class="min-w-0 truncate">Your usual: <b>${escapeHTML(favorite.name)}</b></span>
            <span class="plus">+ ${Math.round(Number(favorite.calories) || 0)} kcal</span>`;
        container.appendChild(card);
    }

    const chipPool: FoodItem[] = last ? mealUsuals.slice(0, 4) : mealUsuals.slice(1, 4);
    if (chipPool.length > 0) {
        const chipsRow: any = document.createElement('div');
        chipsRow.className = 'meal-usual-chips';
        chipPool.forEach((food: FoodItem): void => {
            const chip: any = document.createElement('button');
            chip.type = 'button';
            chip.className = 'meal-usual-chip';
            chip.innerHTML = `<span>+ ${escapeHTML(food.name.split('(')[0].trim())}</span><small>${Math.round(Number(food.calories) || 0)}</small>`;
            chip.onclick = (): void => {
                quickLogFood(food, meal);
            };
            chipsRow.appendChild(chip);
        });
        container.appendChild(chipsRow);
    }
}

function clearMealEntries(meal: MealSlot): void {
    const dateKey: string = appState.currentDate;
    const log: DayLog = ensureDayLog(dateKey);
    const prev: FoodItem[] = (log.meals[meal] || []).slice();
    if (!prev.length) return;
    log.meals[meal] = [];
    if (typeof toggleMealCard === 'function') toggleMealCard(meal, false);
    renderAll();
    saveStateToLocalStorage();
    const label: string = MEAL_LABELS[meal]?.toLowerCase() || meal;
    showToast(`Cleared ${prev.length} item${prev.length === 1 ? '' : 's'} from ${label}.`, false, {
        label: 'Undo',
        onClick: (): void => {
            const target: DayLog = ensureDayLog(dateKey);
            target.meals[meal] = [...prev, ...(target.meals[meal] || [])];
            if (typeof toggleMealCard === 'function') toggleMealCard(meal, true);
            renderAll();
            saveStateToLocalStorage();
        }
    });
}

function copyYesterdayMeals(): void {
    const todayStr: string = appState.currentDate;
    const yesterdayDate: Date = parseLocalDate(todayStr);
    yesterdayDate.setDate(yesterdayDate.getDate() - 1);
    const yesterdayStr: string = localDateKey(yesterdayDate);

    const yesterdayLog: DayLog | undefined = appState.dailyLogs[yesterdayStr];
    if (!yesterdayLog || !yesterdayLog.meals) {
        showToast('Nothing was logged the previous day.', true);
        return;
    }
    const added: { meal: MealSlot; id: string }[] = [];
    const log: DayLog = ensureDayLog(todayStr);
    const nowTime: string = new Date().toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
    });
    MEAL_KEYS.forEach((meal: MealSlot): void => {
        (yesterdayLog.meals[meal] || []).forEach((f: FoodItem): void => {
            const cloned: FoodItem = JSON.parse(JSON.stringify(f)) as FoodItem;
            cloned.id = createDiaryEntryId();
            cloned.timestamp = nowTime;
            log.meals[meal]!.push(cloned);
            added.push({ meal, id: cloned.id });
        });
    });
    if (added.length === 0) {
        showToast("The previous day's log was empty.", true);
        return;
    }
    renderAll();
    saveStateToLocalStorage();
    showToast(`Copied ${added.length} item${added.length === 1 ? '' : 's'} from the previous day.`, false, {
        label: 'Undo',
        onClick: (): void => {
            const target: DayLog | undefined = appState.dailyLogs[todayStr];
            if (!target) return;
            added.forEach(({ meal, id }): void => {
                target.meals[meal] = (target.meals[meal] || []).filter(
                    (item: FoodItem): boolean => item.id !== id
                );
            });
            renderAll();
            saveStateToLocalStorage();
            showToast('Copy undone.');
        }
    });
}

function copyMealToToday(meal: MealSlot): void {
    const sourceDate: string = appState.currentDate;
    const todayStr: string = localDateKey();
    if (sourceDate === todayStr) {
        showToast('Already viewing today.', true);
        return;
    }
    const sourceItems: FoodItem[] = appState.dailyLogs?.[sourceDate]?.meals?.[meal] || [];
    if (sourceItems.length === 0) {
        showToast(`No items in ${MEAL_LABELS[meal]} to copy.`, true);
        return;
    }
    const targetLog: DayLog = ensureDayLog(todayStr);
    const addedIds: string[] = [];
    const nowTime: string = new Date().toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
    });
    sourceItems.forEach((f: FoodItem): void => {
        const cloned: FoodItem = JSON.parse(JSON.stringify(f)) as FoodItem;
        cloned.id = createDiaryEntryId();
        cloned.timestamp = nowTime;
        targetLog.meals[meal]!.push(cloned);
        addedIds.push(cloned.id);
    });
    saveStateToLocalStorage();
    renderAll();
    showToast(
        `Copied ${addedIds.length} ${MEAL_LABELS[meal].toLowerCase()} item${addedIds.length === 1 ? '' : 's'} to today`,
        false,
        mealAdditionUndo(addedIds, meal, todayStr)
    );
}

function copyDayToTomorrow(): void {
    const sourceDate: string = appState.currentDate;
    const sourceLog: DayLog | undefined = appState.dailyLogs[sourceDate];
    if (!sourceLog || !sourceLog.meals) {
        showToast('Nothing logged on this day to copy.', true);
        return;
    }
    const nextDate: Date = parseLocalDate(sourceDate);
    nextDate.setDate(nextDate.getDate() + 1);
    const targetDate: string = localDateKey(nextDate);

    const targetLog: DayLog = ensureDayLog(targetDate);
    const added: { meal: MealSlot; id: string }[] = [];
    const nowTime: string = new Date().toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
    });
    MEAL_KEYS.forEach((meal: MealSlot): void => {
        (sourceLog.meals[meal] || []).forEach((f: FoodItem): void => {
            const cloned: FoodItem = JSON.parse(JSON.stringify(f)) as FoodItem;
            cloned.id = createDiaryEntryId();
            cloned.timestamp = nowTime;
            targetLog.meals[meal]!.push(cloned);
            added.push({ meal, id: cloned.id });
        });
    });
    if (added.length === 0) {
        showToast('Nothing logged on this day to copy.', true);
        return;
    }
    saveStateToLocalStorage();
    renderAll();
    showToast(
        `Copied ${added.length} item${added.length === 1 ? '' : 's'} to ${formatDiaryDateFallback(targetDate)}`,
        false,
        {
            label: 'Undo',
            onClick: (): void => {
                const log: DayLog | undefined = appState.dailyLogs[targetDate];
                if (!log) return;
                added.forEach(({ meal, id }): void => {
                    log.meals[meal] = (log.meals[meal] || []).filter(
                        (item: FoodItem): boolean => item.id !== id
                    );
                });
                saveStateToLocalStorage();
                renderAll();
                showToast('Copy to next day undone.');
            }
        }
    );
}

const FEELING_TAG_OPTIONS: readonly string[] = [
    'High energy',
    'Great workout',
    'Low hunger',
    'High hunger',
    'Poor sleep',
    'Recovered'
];

function toggleDayFeelingTag(tag: string): void {
    const cleanTag: string = String(tag || '').trim();
    if (!cleanTag) return;
    const log: DayLog = ensureDayLog(appState.currentDate);
    if (!Array.isArray(log.feelingTags)) log.feelingTags = [];
    const idx: number = log.feelingTags.indexOf(cleanTag);
    if (idx >= 0) {
        log.feelingTags.splice(idx, 1);
    } else {
        log.feelingTags.push(cleanTag);
    }
    saveStateToLocalStorage();
    renderDayNotesCard();
}

function onDayNotesInput(value: string): void {
    const log: DayLog = ensureDayLog(appState.currentDate);
    const text: string = String(value || '');
    if (text.trim()) {
        log.notes = text;
    } else {
        delete log.notes;
    }
    saveStateToLocalStorage();
    const statusEl: any = domEl('day-notes-status');
    if (statusEl) {
        statusEl.innerText = text.trim() ? 'Saved' : '';
    }
}

function renderDayNotesCard(): void {
    const log: DayLog = getDayLog(appState.currentDate);
    const activeTags: string[] = Array.isArray(log.feelingTags) ? log.feelingTags : [];
    const tagsWrap: any = domEl('day-feeling-tags');
    if (tagsWrap) {
        tagsWrap.innerHTML = '';
        FEELING_TAG_OPTIONS.forEach((tag: string): void => {
            const active: boolean = activeTags.includes(tag);
            const btn: any = document.createElement('button');
            btn.type = 'button';
            btn.className = `feeling-chip${active ? ' is-active' : ''}`;
            btn.innerText = tag;
            if (typeof btn.setAttribute === 'function') {
                btn.setAttribute('aria-pressed', String(active));
            }
            btn.onclick = (): void => toggleDayFeelingTag(tag);
            tagsWrap.appendChild(btn);
        });
    }
    const input: any = domEl('day-notes-input');
    if (input) {
        const expected: string = typeof log.notes === 'string' ? log.notes : '';
        if (input.value !== expected) {
            input.value = expected;
        }
    }
    const statusEl: any = domEl('day-notes-status');
    if (statusEl) {
        const count: number = activeTags.length;
        statusEl.innerText =
            count > 0
                ? `${count} tag${count === 1 ? '' : 's'}${log.notes?.trim() ? ' · Note saved' : ''}`
                : log.notes?.trim()
                  ? 'Note saved'
                  : '';
    }
}

function copyDayLog(): void {
    const date: string = appState.currentDate;
    const log: DayLog | undefined = appState.dailyLogs[date];
    const hasItems: boolean = Boolean(
        log &&
            Object.values(log.meals || {}).some(
                (m: FoodItem[] | undefined): boolean => Boolean(m && m.length)
            )
    );
    if (!hasItems || !log) {
        showToast('Nothing logged on this day yet.', true);
        return;
    }
    const totals: DayTotalsSummary = dayTotals(date);
    let text = `MacroFlow — ${formatDiaryDateFallback(date)}\n`;
    MEAL_KEYS.forEach((meal: MealSlot): void => {
        const items: FoodItem[] = log.meals[meal] || [];
        if (!items.length) return;
        text += `\n${MEAL_LABELS[meal]}\n`;
        groupMealEntries(items).forEach((group: GroupedMealEntry): void => {
            const food: FoodItem = group.food;
            const fibTotal: number = Math.round(group.totalFiber * 10) / 10;
            const fibPart: string =
                fibTotal > 0 ? `, Fiber ${formatAmount(fibTotal)}g` : '';
            const countPrefix: string = group.count > 1 ? ` ×${group.count}` : '';
            const portionStr: string =
                group.count > 1
                    ? `${group.count} × ${formatAmount(food.servingSize)} ${food.servingUnit}`
                    : `${formatAmount(food.servingSize)} ${food.servingUnit}`;
            text += `• ${food.name}${countPrefix} (${portionStr.trim()}) — ${Math.round(group.totalCalories)} kcal, P ${formatAmount(Math.round(group.totalProtein * 10) / 10)}g, C ${formatAmount(Math.round(group.totalCarbs * 10) / 10)}g, F ${formatAmount(Math.round(group.totalFats * 10) / 10)}g${fibPart}\n`;
        });
    });
    text += `\nTotal: ${totals.calories} kcal · P ${Math.round(totals.protein)}g · C ${Math.round(totals.carbs)}g · F ${Math.round(totals.fats)}g · Fiber ${Math.round(totals.fiber)}g (goal ${appState.targets.calories} kcal)`;
    if (Array.isArray(log.feelingTags) && log.feelingTags.length > 0) {
        text += `\nCheck-in: ${log.feelingTags.join(', ')}`;
    }
    if (log.notes && log.notes.trim()) {
        text += `\nNotes: ${log.notes.trim()}`;
    }

    void copyTextWithFallback(text, 'Day summary copied.', 'Copy day summary');
}

// ============================================================================
// Exercise Tracking
// ============================================================================

let exerciseEditing: ExerciseEntry | null = null;
let exerciseCaloriesTouched: boolean = false;
let activeExerciseCategory: string = 'all';

function markExerciseCaloriesTouched(): void {
    exerciseCaloriesTouched = true;
}

function syncExerciseMinChips(minutes: number): void {
    const wrap: any = domEl('exercise-min-chips');
    if (wrap && typeof wrap.querySelectorAll === 'function') {
        Array.from(wrap.querySelectorAll('button[data-min]')).forEach((b: any): void => {
            const m = Number(b.getAttribute?.('data-min') ?? b.dataset?.min);
            b.classList?.toggle('is-active', m === minutes);
        });
    }
}

function setQuickExerciseMinutes(minutes: number): void {
    const clean: number = Math.max(1, Math.round(Number(minutes) || 30));
    const minInput: any = domEl('exercise-minutes');
    if (minInput) minInput.value = String(clean);
    exerciseCaloriesTouched = false;
    syncExerciseMinChips(clean);
    estimateExerciseCalories();
}

function renderExerciseTypeOptions(catId: string = activeExerciseCategory, preserveValue?: string): void {
    const select: any = domEl('exercise-type');
    if (!select) return;
    const targetCat = String(catId || 'all');
    const prevVal = preserveValue !== undefined ? preserveValue : String(select.value || 'Walking');
    let html = '';
    let count = 0;
    let firstOption = 'Walking';
    const visibleValues: string[] = [];

    if (targetCat === 'all') {
        EXERCISE_CATEGORIES.forEach((group: ExerciseCategoryGroup): void => {
            html += `<optgroup label="${escapeHTML(group.label)}">`;
            group.items.forEach(([name]: [string, number]): void => {
                if (count === 0) firstOption = name;
                count++;
                visibleValues.push(name);
                html += `<option value="${escapeHTML(name)}">${escapeHTML(name)}</option>`;
            });
            html += '</optgroup>';
        });
        html += '<optgroup label="Custom"><option value="Other">Other</option></optgroup>';
    } else {
        const group = EXERCISE_CATEGORIES.find((g: ExerciseCategoryGroup): boolean => g.id === targetCat);
        const items = group ? group.items : [];
        items.forEach(([name]: [string, number], idx: number): void => {
            if (idx === 0) firstOption = name;
            count++;
            visibleValues.push(name);
            html += `<option value="${escapeHTML(name)}">${escapeHTML(name)}</option>`;
        });
        html += '<option value="Other">Other</option>';
    }

    select.innerHTML = html;
    const nextVal = prevVal === 'Other' || visibleValues.includes(prevVal) ? prevVal : firstOption;
    select.value = nextVal;

    const hintEl: any = domEl('exercise-count-hint');
    if (hintEl) {
        const group = EXERCISE_CATEGORIES.find((g: ExerciseCategoryGroup): boolean => g.id === targetCat);
        hintEl.innerText =
            targetCat === 'all'
                ? `${count} activities`
                : `${count} ${group ? group.shortLabel.toLowerCase() : ''} activities`;
    }
    domEl('exercise-name-field')?.classList?.toggle('hidden', nextVal !== 'Other');
}

function filterExerciseCategory(catId: string): void {
    activeExerciseCategory = String(catId || 'all');
    const wrap: any = domEl('exercise-cat-chips');
    if (wrap && typeof wrap.querySelectorAll === 'function') {
        Array.from(wrap.querySelectorAll('button[data-cat]')).forEach((b: any): void => {
            const c = b.getAttribute?.('data-cat') ?? b.dataset?.cat;
            b.classList?.toggle('is-active', c === activeExerciseCategory);
        });
    }
    renderExerciseTypeOptions(activeExerciseCategory);
    exerciseCaloriesTouched = false;
    estimateExerciseCalories();
}

function openExerciseModal(editId: string | null = null): void {
    exerciseEditing = editId
        ? getDayExercise().find((e: ExerciseEntry): boolean => e.id === editId) || null
        : null;
    exerciseCaloriesTouched = Boolean(exerciseEditing);
    const titleEl: any = domEl('exercise-title');
    if (titleEl) titleEl.innerText = exerciseEditing ? 'Edit exercise' : 'Log exercise';
    domEl('exercise-remove-btn')?.classList?.toggle('hidden', !exerciseEditing);

    const known: boolean = Boolean(
        exerciseEditing &&
            EXERCISE_TYPES.some(([tName]: [string, number]): boolean => tName === exerciseEditing!.name)
    );
    const initialVal = exerciseEditing ? (known ? exerciseEditing.name : 'Other') : 'Walking';
    activeExerciseCategory = 'all';
    const catWrap: any = domEl('exercise-cat-chips');
    if (catWrap && typeof catWrap.querySelectorAll === 'function') {
        Array.from(catWrap.querySelectorAll('button[data-cat]')).forEach((b: any): void => {
            const c = b.getAttribute?.('data-cat') ?? b.dataset?.cat;
            b.classList?.toggle('is-active', c === 'all');
        });
    }
    renderExerciseTypeOptions('all', initialVal);

    const nameInput: any = domEl('exercise-name');
    if (nameInput) nameInput.value = exerciseEditing && !known ? exerciseEditing.name : '';
    domEl('exercise-name-field')?.classList?.toggle('hidden', initialVal !== 'Other');

    const minInput: any = domEl('exercise-minutes');
    const calInput: any = domEl('exercise-calories');
    const initialMin = exerciseEditing?.minutes ?? 30;
    if (minInput) minInput.value = initialMin;
    syncExerciseMinChips(Number(initialMin));
    if (calInput) calInput.value = exerciseEditing?.calories ?? '';
    if (!exerciseEditing) estimateExerciseCalories();
    showOverlay('modal-exercise');
}

function onExerciseTypeChange(): void {
    const select: any = domEl('exercise-type');
    domEl('exercise-name-field')?.classList?.toggle('hidden', select?.value !== 'Other');
    estimateExerciseCalories();
}

function estimateExerciseCalories(): void {
    const minutes: number = Number(domEl('exercise-minutes')?.value);
    syncExerciseMinChips(minutes);
    if (exerciseCaloriesTouched) return;
    const type: string = domEl('exercise-type')?.value || 'Walking';
    if (minutes > 0) {
        const calInput: any = domEl('exercise-calories');
        if (calInput) calInput.value = estimateExerciseKcal(type, minutes);
    }
}

function closeExerciseModal(): void {
    hideOverlay('modal-exercise');
    exerciseEditing = null;
}

function saveExercise(): void {
    const type: string = domEl('exercise-type')?.value || 'Other';
    const rawCustomName: string = String(domEl('exercise-name')?.value || '').trim();
    const name: string = type === 'Other' ? rawCustomName || 'Exercise' : type;
    const rawMin = Number(domEl('exercise-minutes')?.value);
    const minutes: number | null = Number.isFinite(rawMin) && rawMin > 0 ? rawMin : null;
    const rawCal: string = String(domEl('exercise-calories')?.value ?? '');
    const calories: number = Math.round(Number(rawCal));

    if (!Number.isFinite(calories) || !(calories >= 0) || rawCal === '') {
        showToast('Enter the calories burned.', true);
        return;
    }

    const log: DayLog = ensureDayLog();
    if (!Array.isArray(log.exercise)) log.exercise = [];
    if (exerciseEditing) {
        const targetEntry: ExerciseEntry | undefined = log.exercise.find(
            (e: ExerciseEntry): boolean => e.id === exerciseEditing!.id
        );
        if (targetEntry) {
            Object.assign(targetEntry, { name, minutes, calories, source: 'manual' });
        }
    } else {
        log.exercise.push({
            id: createDiaryEntryId(),
            name,
            minutes,
            calories,
            source: 'manual'
        });
    }
    closeExerciseModal();
    saveStateToLocalStorage();
    renderAll();
    showToast(
        `${name} · ${calories} kcal ${appState.settings?.exerciseAddsToGoal ? 'added to your goal' : 'logged'}.`
    );
}

let lastRemovedExercise: { dateKey: string; index: number; entry: ExerciseEntry } | null = null;

function removeExerciseById(id: string | undefined, dateKey: string = appState.currentDate): void {
    if (!id) return;
    const log: DayLog = ensureDayLog(dateKey);
    const list: ExerciseEntry[] = log.exercise || [];
    const idx: number = list.findIndex((e: ExerciseEntry): boolean => e.id === id);
    if (idx < 0) return;
    const target: ExerciseEntry = list[idx];
    lastRemovedExercise = { dateKey, index: idx, entry: target };
    log.exercise = list.filter((e: ExerciseEntry): boolean => e.id !== id);
    saveStateToLocalStorage();
    renderAll();
    showToast(`Removed ${target.name || 'exercise'}.`, false, {
        label: 'Undo',
        onClick: undoRemoveExercise
    });
}

function undoRemoveExercise(): void {
    if (!lastRemovedExercise) return;
    const { dateKey, index, entry } = lastRemovedExercise;
    const log: DayLog = ensureDayLog(dateKey);
    if (!Array.isArray(log.exercise)) log.exercise = [];
    log.exercise.splice(Math.min(index, log.exercise.length), 0, entry);
    lastRemovedExercise = null;
    saveStateToLocalStorage();
    renderAll();
}

function removeExercise(): void {
    if (!exerciseEditing) return;
    const id: string | undefined = exerciseEditing.id;
    closeExerciseModal();
    removeExerciseById(id);
}

function renderExerciseSection(): void {
    const list: any = domEl('exercise-list');
    if (!list) return;
    list.innerHTML = '';
    const entries: ExerciseEntry[] = getDayExercise();
    entries.forEach((e: ExerciseEntry): void => {
        const row: any = document.createElement('div');
        row.className = 'entry';
        const isImport: boolean = e.source === 'import';
        row.innerHTML = `
            <span class="fi ${isImport ? 'fi-meat' : 'fi-quick'}" aria-hidden="true">${svgIcon(isImport ? 'heart-pulse' : 'person-running')}</span>
            <button type="button" class="entry-main" aria-label="Edit ${escapeHTML(e.name)}">
                <p class="entry-name">${escapeHTML(e.name)}</p>
                <p class="entry-meta">${[e.minutes ? `${e.minutes} min` : '', isImport ? (/Apple Health|Health Connect/.test(e.name) ? 'Synced' : 'Imported') : ''].filter(Boolean).join(' · ')}</p>
            </button>
            <button type="button" class="exercise-del-btn" title="Remove exercise" aria-label="Remove ${escapeHTML(e.name)}">${svgIcon('trash-can')}</button>
            <span class="entry-kcal">−${Number(e.calories || 0).toLocaleString('en-US')}</span>`;
        const delBtn: any = row.querySelector('.exercise-del-btn');
        if (delBtn && e.id) {
            const targetId: string = e.id;
            delBtn.onclick = (ev: Event): void => {
                ev.stopPropagation();
                removeExerciseById(targetId);
            };
        }
        row.onclick = (): void => openExerciseModal(e.id);
        list.appendChild(row);
    });

    const total: number = exerciseCaloriesFor();
    const kcalEl: any = domEl('exercise-kcal');
    if (kcalEl) kcalEl.innerText = total ? `${total.toLocaleString('en-US')} kcal` : '';

    const activity: ActivityRecord | undefined = appState.activity?.[appState.currentDate];
    const stepsLine: any = domEl('steps-line');
    if (stepsLine) {
        const parts: string[] = [];
        if (activity?.steps !== undefined) {
            parts.push(`${Number(activity.steps).toLocaleString('en-US')} steps`);
        }
        if (activity?.caloriesOut) {
            const isLiveSync: boolean =
                appState.currentDate === localDateKey() &&
                (activity.source === 'apple-health' || activity.source === 'health-connect');
            parts.push(
                `${Number(activity.caloriesOut).toLocaleString('en-US')} kcal burned${isLiveSync ? ' so far' : ' in total'}${activity.caloriesOutEstimated ? ' (incl. estimated resting)' : ''}`
            );
        }
        if (activity?.basalKcal) parts.push(`Basal rate ${activity.basalKcal.toLocaleString('en-US')} kcal/day`);
        if (parts.length && activity) {
            parts.push(
                activity.source === 'health-connect'
                    ? 'from Health Connect'
                    : activity.source === 'samsung-health'
                      ? 'from Samsung Health'
                      : activity.source === 'apple-health'
                        ? 'from Apple Health'
                        : 'imported'
            );
        }
        stepsLine.innerText = parts.join(' · ');
        stepsLine.classList.toggle('hidden', !parts.length);
    }

    if (typeof renderHealthSyncStatus === 'function') {
        renderHealthSyncStatus();
    }
    const note: any = domEl('exercise-goal-note');
    if (note) {
        note.classList.toggle('hidden', !total || Boolean(appState.settings?.exerciseAddsToGoal));
    }
}

// ============================================================================
// Micronutrients Engine with Tolerable Upper Limit (UL) Warnings & Live Refresh
// ============================================================================

function computeMicrosForDay(dateKey: string = appState.currentDate): MicronutrientMap {
    const microLogged: MicronutrientMap = {};
    micronutrients.forEach((m: MicronutrientDefinition): void => {
        microLogged[m.id] = 0;
    });
    Object.values(getDayLog(dateKey).meals || {}).forEach((meal: FoodItem[] | undefined): void => {
        (meal || []).forEach((food: FoodItem): void => {
            if (food.micros) {
                micronutrients.forEach((m: MicronutrientDefinition): void => {
                    microLogged[m.id] += Number(food.micros?.[m.id]) || 0;
                });
            }
        });
    });
    return microLogged;
}

function renderMicroContributionContent(microId: string, container: any): void {
    if (!container) return;
    container.innerHTML = '';
    const contributors: { name: string; value: number }[] = [];
    Object.values(getDayLog().meals || {}).forEach((meal: FoodItem[] | undefined): void => {
        (meal || []).forEach((food: FoodItem): void => {
            const val: number = Number(food.micros?.[microId]) || 0;
            if (val > 0) contributors.push({ name: food.name, value: val });
        });
    });
    if (contributors.length === 0) {
        container.innerHTML = '<p>No logged food reports this nutrient.</p>';
        return;
    }
    contributors.sort((a, b): number => b.value - a.value);
    const m: MicronutrientDefinition | undefined = micronutrients.find(
        (item: MicronutrientDefinition): boolean => item.id === microId
    );
    const unit: string = m?.unit || '';
    contributors.forEach((c: { name: string; value: number }): void => {
        const div: any = document.createElement('div');
        div.className = 'flex justify-between gap-3 py-0.5';
        div.innerHTML = `<span class="truncate">${escapeHTML(c.name)}</span><b style="color:var(--brand)">+${c.value.toFixed(1)} ${escapeHTML(unit)}</b>`;
        container.appendChild(div);
    });
}

function updateMicronutrientsVisuals(microLogged: MicronutrientMap): void {
    let metCount: number = 0;
    let totalEssential: number = 0;
    let overUlCount: number = 0;
    let anyLogged: boolean = false;

    micronutrients.forEach((m: MicronutrientDefinition): void => {
        const loggedVal: number = Number(microLogged[m.id]) || 0;
        if (loggedVal > 0) anyLogged = true;
        const rawTarget: number = Number(appState.targets[m.targetKey]) || 0;
        const denom: number = rawTarget > 0 ? rawTarget : 1;
        const percent: number = Math.min(100, Math.max(0, (loggedVal / denom) * 100));
        const ul: number | undefined = upperLimits[m.id];
        const overUl: boolean = typeof ul === 'number' && ul > 0 && loggedVal > ul;
        const overLimit: boolean = Boolean(m.isLimit && rawTarget > 0 && loggedVal > rawTarget);
        if (overUl) overUlCount++;
        if (!m.isLimit && rawTarget > 0) {
            totalEssential++;
            if (loggedVal >= rawTarget * 0.85) metCount++;
        }

        const labelLogged: any = domEl(`logged-${m.id}`);
        if (labelLogged) labelLogged.innerText = Math.round(loggedVal * 10) / 10;

        const targetSpan: any = domEl(`target-micro-${m.id}`);
        if (targetSpan) targetSpan.innerText = rawTarget;

        const ulSlot: any = domEl(`ul-${m.id}`);
        if (ulSlot) {
            ulSlot.innerHTML = overUl
                ? `<span class="ul-badge over">Over UL (${ul} ${escapeHTML(m.unit)})</span>`
                : '';
        }

        const bar: any = domEl(`bar-${m.id}`);
        if (bar) {
            bar.style.width = `${percent}%`;
            bar.style.background =
                overUl || overLimit
                    ? 'var(--danger)'
                    : loggedVal >= denom
                      ? 'var(--brand)'
                      : 'var(--carbs)';
        }

        const contribEl: any = domEl(`contrib-${m.id}`);
        if (contribEl && contribEl.classList && !contribEl.classList.contains('hidden')) {
            renderMicroContributionContent(m.id, contribEl);
        }
    });

    const microPillEl: any = domEl('micros-summary-pill');
    if (microPillEl) {
        if (!anyLogged) {
            microPillEl.classList.add('hidden');
        } else {
            microPillEl.classList.remove('hidden');
            microPillEl.classList.toggle('is-warn', overUlCount > 0);
            microPillEl.innerText =
                overUlCount > 0
                    ? `${overUlCount} over UL`
                    : `${metCount}/${totalEssential || 25} met`;
        }
    }
}

function toggleMicrosPanel(): void {
    const panel: any = domEl('micros-panel-content');
    const toggle: any = domEl('micros-toggle');
    if (!panel) return;
    const opening: boolean = panel.classList.contains('hidden');
    panel.classList.toggle('hidden', !opening);
    if (toggle && typeof toggle.setAttribute === 'function') {
        toggle.setAttribute('aria-expanded', String(opening));
    }
    const chevron: any = domEl('micros-panel-chevron');
    if (chevron && chevron.style) {
        chevron.style.transform = opening ? 'rotate(180deg)' : '';
    }
    if (opening) initializeMicronutrientsUI();
}

function initializeMicronutrientsUI(): void {
    const container: any = domEl('micros-panel-content');
    if (!container) return;
    container.innerHTML = '';

    const categories: string[] = [
        ...new Set(micronutrients.map((m: MicronutrientDefinition): string => m.category))
    ];
    categories.forEach((cat: string, index: number): void => {
        const catId = `micros-group-${index}`;
        const group: any = document.createElement('div');
        group.className = 'micro-group';
        group.innerHTML = `
            <button type="button" onclick="toggleSubCategory('${catId}')"><span>${escapeHTML(cat)}</span><span id="chevron-${catId}" class="chevron-wrap" style="transition:transform .2s;display:inline-flex">${svgIcon('chevron-down')}</span></button>
            <div id="container-${catId}" class="hidden"></div>
        `;
        container.appendChild(group);

        const listContainer: any = group.querySelector(`#container-${catId}`);
        micronutrients
            .filter((m: MicronutrientDefinition): boolean => m.category === cat)
            .forEach((m: MicronutrientDefinition): void => {
                const row: any = document.createElement('div');
                row.className = 'micro-row';
                row.onclick = (): void => toggleMicroContribution(m.id);
                row.innerHTML = `
                    <div class="top"><span>${escapeHTML(m.name)}${m.isLimit ? ' <span class="tiny faint">(limit)</span>' : ''}<span id="ul-${m.id}"></span></span>
                        <span class="muted num"><b id="logged-${m.id}" style="color:var(--text)">0</b> / <span id="target-micro-${m.id}">${appState.targets[m.targetKey] || 0}</span> ${escapeHTML(m.unit)}</span></div>
                    <div class="bar thin"><div id="bar-${m.id}" style="width:0%"></div></div>
                    <div id="contrib-${m.id}" class="hidden small muted" style="margin-top:8px"></div>
                `;
                if (listContainer) listContainer.appendChild(row);
            });
    });

    updateMicronutrientsVisuals(computeMicrosForDay());
}

function toggleMicroContribution(microId: string): void {
    const container: any = domEl(`contrib-${microId}`);
    if (!container) return;
    if (!container.classList.contains('hidden')) {
        container.classList.add('hidden');
        return;
    }
    container.classList.remove('hidden');
    renderMicroContributionContent(microId, container);
}

function toggleSubCategory(catId: string): void {
    const subEl: any = domEl(`container-${catId}`);
    const chevron: any = domEl(`chevron-${catId}`);
    if (!subEl) return;
    const opening: boolean = subEl.classList.contains('hidden');
    subEl.classList.toggle('hidden', !opening);
    if (chevron && chevron.style) {
        chevron.style.transform = opening ? 'rotate(180deg)' : 'rotate(0deg)';
    }
}

// ============================================================================
// Nutrition Label & Upgraded Diary Entry Editor (`#modal-nutrition-facts`)
// ============================================================================

let activeDiaryPortion: ActiveDiaryPortionState | null = null;

function currentDiaryPortionOption(): PortionOption {
    if (!activeDiaryPortion || !activeDiaryPortion.options.length) {
        return { id: 'unit', label: 'g', size: 1, defaultAmount: 100, step: 1 };
    }
    return (
        activeDiaryPortion.options.find(
            (o: PortionOption): boolean => o.id === activeDiaryPortion!.optionId
        ) ||
        activeDiaryPortion.options.find((o: PortionOption): boolean => o.id === 'unit') ||
        activeDiaryPortion.options[activeDiaryPortion.options.length - 1]
    );
}

function getActiveDiaryScaledFood(): FoodItem {
    if (!activeDiaryPortion) {
        throw new Error('No active diary entry.');
    }
    const option: PortionOption = currentDiaryPortionOption();
    const enteredAmount: number = Number(domEl('label-portion-amount')?.value);
    return scaleFoodPortion(activeDiaryPortion.food, enteredAmount * option.size);
}

function onDiaryUnitChange(): void {
    if (!activeDiaryPortion) return;
    const select: any = domEl('label-portion-unit-select');
    const amountInput: any = domEl('label-portion-amount');
    if (!select || !amountInput) return;

    const previous: PortionOption = currentDiaryPortionOption();
    const currentAmount: number = Number(amountInput.value) || 0;
    activeDiaryPortion.optionId = String(select.value || 'unit');
    const next: PortionOption = currentDiaryPortionOption();

    const converted: number =
        currentAmount > 0 ? (currentAmount * previous.size) / next.size : next.defaultAmount;
    amountInput.value = formatAmount(converted);
    const unitLabelEl: any = domEl('label-portion-unit');
    if (unitLabelEl) unitLabelEl.textContent = next.label;
    previewDiaryPortion();
}

function stepDiaryPortion(direction: number): void {
    if (!activeDiaryPortion) return;
    const option: PortionOption = currentDiaryPortionOption();
    const input: any = domEl('label-portion-amount');
    if (!input) return;
    const step: number = option.step > 0 ? option.step : 1;
    const cur: number = Number(input.value) || 0;
    const next: number = Math.max(step, Math.round((cur + direction * step) / step) * step);
    input.value = formatAmount(next);
    previewDiaryPortion();
}

/** v3.77: press-and-hold delay and repeat rate for the portion − / + steppers. */
const STEPPER_HOLD_DELAY_MS = 420;
const STEPPER_HOLD_REPEAT_MS = 90;
let stepperHoldTimer: ReturnType<typeof setTimeout> | null = null;
let stepperHoldInterval: ReturnType<typeof setInterval> | null = null;
let stepperHoldFired: boolean = false;
let stepperHoldBound: boolean = false;

function stopStepperHold(): void {
    if (stepperHoldTimer !== null && typeof clearTimeout === 'function') clearTimeout(stepperHoldTimer);
    if (stepperHoldInterval !== null && typeof clearInterval === 'function') clearInterval(stepperHoldInterval);
    stepperHoldTimer = null;
    stepperHoldInterval = null;
}

/**
 * Press-and-hold on any `.amount-row .stepper` (food review + logged-food edit sheet) keeps
 * stepping the amount, so 100 g → 250 g is one hold instead of 15 taps or the keyboard.
 * A plain tap still steps once through the button's own onclick.
 */
function initStepperHoldRepeat(): void {
    if (stepperHoldBound) return;
    if (typeof document === 'undefined' || typeof document.addEventListener !== 'function') return;
    if (typeof setTimeout !== 'function' || typeof setInterval !== 'function') return;
    stepperHoldBound = true;
    document.addEventListener(
        'pointerdown',
        (ev: any): void => {
            const btn: any = ev?.target?.closest?.('.amount-row .stepper');
            stopStepperHold();
            stepperHoldFired = false;
            if (!btn || btn.disabled || typeof btn.onclick !== 'function') return;
            if (typeof ev.button === 'number' && ev.button !== 0) return;
            stepperHoldTimer = setTimeout((): void => {
                stepperHoldFired = true;
                btn.onclick.call(btn, ev);
                stepperHoldInterval = setInterval((): void => {
                    if (!btn.isConnected) {
                        stopStepperHold();
                        return;
                    }
                    btn.onclick.call(btn, ev);
                }, STEPPER_HOLD_REPEAT_MS);
            }, STEPPER_HOLD_DELAY_MS);
        },
        { passive: true }
    );
    ['pointerup', 'pointercancel'].forEach((type: string): void => {
        document.addEventListener(type, stopStepperHold, { passive: true, capture: true });
    });
    // Element blur (focus leaving the amount input on press) must not cancel; only app/window blur.
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
        window.addEventListener('blur', stopStepperHold);
    }
    // The click that follows a hold must not add one extra step.
    document.addEventListener(
        'click',
        (ev: any): void => {
            if (!stepperHoldFired) return;
            if (!ev?.target?.closest?.('.amount-row .stepper')) return;
            stepperHoldFired = false;
            ev.preventDefault();
            ev.stopPropagation();
        },
        true
    );
}

function applyDiaryPortionMultiplier(mult: number): void {
    if (!activeDiaryPortion) return;
    const option: PortionOption = currentDiaryPortionOption();
    const input: any = domEl('label-portion-amount');
    if (!input) return;
    const baseAmt: number =
        option.defaultAmount > 0
            ? option.defaultAmount
            : Number(activeDiaryPortion.food.servingSize) || 1;
    const next: number = Math.max(0.1, Math.round(baseAmt * mult * 100) / 100);
    input.value = formatAmount(next);
    previewDiaryPortion();
}

function syncLabelGroupBar(singleFood?: FoodItem): void {
    const bar: any = domEl('label-group-bar');
    const count: number =
        activeDiaryPortion?.groupIds && activeDiaryPortion.groupIds.length > 1
            ? activeDiaryPortion.groupIds.length
            : 0;
    const remTxt: any = domEl('label-entry-remove-text');
    if (remTxt) remTxt.innerText = count > 1 ? `Remove ×${count}` : 'Remove';
    const remBtn: any = domEl('label-entry-remove-btn');
    if (remBtn && typeof remBtn.setAttribute === 'function') {
        remBtn.setAttribute('aria-label', count > 1 ? `Remove all ${count} entries` : 'Remove entry');
    }
    if (!bar) return;
    bar.classList.toggle('hidden', count <= 1);
    if (count <= 1) return;
    const countEl: any = domEl('label-group-count');
    if (countEl) countEl.innerText = `×${count}`;
    const refFood: FoodItem | null = singleFood || activeLabelFood || activeDiaryPortion?.food || null;
    const totalEl: any = domEl('label-group-total');
    if (totalEl && refFood) {
        const totalKcal: number = Math.round((Number(refFood.calories) || 0) * count);
        totalEl.innerText = `${totalKcal.toLocaleString('en-US')} kcal total`;
    }
}

function stepActiveDiaryGroupCount(delta: number): void {
    if (!activeDiaryPortion || !Array.isArray(activeDiaryPortion.groupIds) || activeDiaryPortion.groupIds.length === 0) {
        return;
    }
    const { date, meal } = activeDiaryPortion;
    const entries: FoodItem[] | undefined = appState.dailyLogs[date]?.meals?.[meal];
    if (!entries) return;

    if (delta > 0) {
        const base: FoodItem | undefined =
            entries.find((e: FoodItem): boolean => Boolean(e.id && activeDiaryPortion!.groupIds!.includes(e.id))) ||
            activeDiaryPortion.food;
        const added: FoodItem = addOneCopyToMeal(base, meal, date, true);
        if (added.id) {
            activeDiaryPortion.groupIds.push(added.id);
        }
    } else if (delta < 0 && activeDiaryPortion.groupIds.length > 1) {
        const dropId: string | undefined = activeDiaryPortion.groupIds.pop();
        if (dropId) {
            const idx: number = entries.findIndex((e: FoodItem): boolean => e.id === dropId);
            if (idx >= 0) {
                entries.splice(idx, 1);
            }
            if (activeDiaryPortion.id === dropId) {
                activeDiaryPortion.id = activeDiaryPortion.groupIds[0];
            }
            saveStateToLocalStorage();
            renderAll();
        }
    }
    let previewFood: FoodItem | undefined;
    try {
        previewFood = getActiveDiaryScaledFood();
    } catch (_e) {
        previewFood = activeLabelFood || activeDiaryPortion.food;
    }
    syncLabelGroupBar(previewFood);
}

function previewDiaryPortion(): void {
    if (!activeDiaryPortion) return;
    const errEl: any = domEl('label-portion-error');
    const saveBtn: any = domEl('label-portion-save');
    try {
        const food: FoodItem = getActiveDiaryScaledFood();
        renderNutritionLabel(food);
        syncLabelGroupBar(food);
        if (errEl) errEl.textContent = '';
        if (saveBtn) saveBtn.disabled = false;
    } catch (error: unknown) {
        const msg: string = error instanceof Error ? error.message : 'Invalid portion amount.';
        if (errEl) errEl.textContent = msg;
        if (saveBtn) saveBtn.disabled = true;
    }
}

function saveDiaryPortion(): void {
    if (!activeDiaryPortion) return;
    const { date, meal, id, groupIds } = activeDiaryPortion;
    const entries: FoodItem[] | undefined = appState.dailyLogs[date]?.meals?.[meal];
    const targetIds: string[] =
        Array.isArray(groupIds) && groupIds.length > 1
            ? groupIds.filter((gid: string): boolean => Boolean(entries?.some((e: FoodItem): boolean => e.id === gid)))
            : id && entries?.some((e: FoodItem): boolean => e.id === id)
              ? [id]
              : [];
    if (!entries || targetIds.length === 0) {
        showToast('This diary entry is no longer available.', true);
        closeNutritionFactsModal();
        return;
    }
    let updated: FoodItem;
    try {
        updated = getActiveDiaryScaledFood();
    } catch (error: unknown) {
        const msg: string = error instanceof Error ? error.message : 'Invalid portion amount.';
        const errEl: any = domEl('label-portion-error');
        if (errEl) errEl.textContent = msg;
        return;
    }
    const targetMeal: MealSlot = activeDiaryPortion.targetMeal || meal;
    const moving: boolean = targetMeal !== meal && MEAL_KEYS.includes(targetMeal);
    const idSet = new Set<string>(targetIds);
    const movedItems: FoodItem[] = [];

    for (let i = entries.length - 1; i >= 0; i--) {
        const cur: FoodItem = entries[i];
        if (!cur.id || !idSet.has(cur.id)) continue;
        const nextEntry: FoodItem = JSON.parse(JSON.stringify(updated)) as FoodItem;
        nextEntry.id = cur.id;
        if (cur.timestamp) nextEntry.timestamp = cur.timestamp;
        if (cur.loggedAt) nextEntry.loggedAt = cur.loggedAt;
        if (cur.recurringId) nextEntry.recurringId = cur.recurringId;
        if (moving) {
            entries.splice(i, 1);
            movedItems.unshift(nextEntry);
        } else {
            entries[i] = nextEntry;
        }
    }
    if (moving && movedItems.length) {
        const dest: FoodItem[] = ensureDayLog(date).meals[targetMeal]!;
        movedItems.forEach((mItem: FoodItem): void => {
            dest.push(mItem);
        });
    }
    saveStateToLocalStorage();
    closeNutritionFactsModal();
    renderAll();
    showToast(
        moving
            ? `Moved${movedItems.length > 1 ? ` ${movedItems.length} items` : ''} to ${MEAL_LABELS[targetMeal].toLowerCase()}.`
            : targetIds.length > 1
              ? `Updated ${targetIds.length} entries.`
              : 'Entry updated.'
    );
}

let labelMicrosExpanded = false;
let activeLabelFood: FoodItem | null = null;

const LABEL_KEY_MICRO_LIMIT = 4;
const LABEL_PRIORITY_MICRO_IDS: ReadonlySet<string> = new Set<string>([
    'sodium',
    'potassium',
    'iron',
    'calcium',
    'vitd',
    'vitb12',
    'vitc',
    'folate',
    'magnesium',
    'zinc',
    'vita',
    'iodine'
]);

interface RankedLabelMicro {
    def: MicronutrientDefinition;
    val: number;
    pct: number;
    order: number;
}

function selectKeyLabelMicros(allEntries: RankedLabelMicro[]): RankedLabelMicro[] {
    if (allEntries.length <= LABEL_KEY_MICRO_LIMIT) {
        return allEntries;
    }
    const ranked = allEntries
        .slice()
        .sort((a: RankedLabelMicro, b: RankedLabelMicro): number => {
            const aScore = a.pct + (LABEL_PRIORITY_MICRO_IDS.has(a.def.id) ? 8 : 0);
            const bScore = b.pct + (LABEL_PRIORITY_MICRO_IDS.has(b.def.id) ? 8 : 0);
            if (bScore !== aScore) return bScore - aScore;
            return a.order - b.order;
        });
    const picked: RankedLabelMicro[] = ranked.slice(0, LABEL_KEY_MICRO_LIMIT);
    // Always surface notable sodium (>= 15% daily target) in the key summary if not already included
    const sodiumEntry = allEntries.find((x: RankedLabelMicro): boolean => x.def.id === 'sodium');
    if (
        sodiumEntry &&
        sodiumEntry.pct >= 15 &&
        !picked.some((x: RankedLabelMicro): boolean => x.def.id === 'sodium')
    ) {
        picked[picked.length - 1] = sodiumEntry;
    }
    return picked;
}

function toggleLabelMicros(): void {
    labelMicrosExpanded = !labelMicrosExpanded;
    if (activeLabelFood) {
        renderNutritionLabel(activeLabelFood);
    }
    const scrollBody: any = domEl('label-scroll-body');
    if (scrollBody) {
        const targetTop: number = labelMicrosExpanded
            ? Math.max(0, (domEl('label-micros-section')?.offsetTop || 0) + 1)
            : 0;
        if (typeof scrollBody.scrollTo === 'function') {
            try {
                scrollBody.scrollTo({ top: targetTop, behavior: 'smooth' });
            } catch (_err) {
                scrollBody.scrollTop = targetTop;
            }
        } else {
            scrollBody.scrollTop = targetTop;
        }
    }
}

function openNutritionLabel(
    food: FoodItem,
    diaryContext: DiaryEntryContext | null = null
): void {
    labelMicrosExpanded = false;
    activeLabelFood = food;
    showOverlay('modal-nutrition-facts');

    const scrollBody: any = domEl('label-scroll-body');
    if (scrollBody) scrollBody.scrollTop = 0;
    const labelIcon: any = domEl('label-icon-badge');
    if (labelIcon) labelIcon.innerHTML = foodIconHtml(food, 'lg');

    if (diaryContext) {
        const cloned: FoodItem = JSON.parse(JSON.stringify(food)) as FoodItem;
        const options: PortionOption[] = buildPortionOptions(cloned);
        const unitOpt: PortionOption =
            options.find((o: PortionOption): boolean => o.id === 'unit') ||
            options[options.length - 1] || {
                id: 'unit',
                label: cloned.servingUnit || 'g',
                size: 1,
                defaultAmount: cloned.servingSize || 100,
                step: 1
            };
        activeDiaryPortion = {
            ...diaryContext,
            food: cloned,
            options,
            optionId: unitOpt.id
        };

        const unitSelect: any = domEl('label-portion-unit-select');
        if (unitSelect) {
            unitSelect.innerHTML = options
                .map(
                    (o: PortionOption): string =>
                        `<option value="${escapeHTML(o.id)}">${escapeHTML(o.label)}</option>`
                )
                .join('');
            unitSelect.value = unitOpt.id;
        }

        const amountInput: any = domEl('label-portion-amount');
        if (amountInput) {
            amountInput.value = unitOpt.size === 1 ? cloned.servingSize : formatAmount((cloned.servingSize || 1) / unitOpt.size);
        }
        const unitLabelEl: any = domEl('label-portion-unit');
        if (unitLabelEl) unitLabelEl.textContent = cloned.servingUnit || unitOpt.label;
        setSegActive('label-meal-seg', activeDiaryPortion.meal);
    } else {
        activeDiaryPortion = null;
    }

    domEl('label-portion-controls')?.classList?.toggle('hidden', !activeDiaryPortion);
    domEl('label-entry-actions')?.classList?.toggle('hidden', !activeDiaryPortion);
    domEl('label-meal-field')?.classList?.toggle('hidden', !activeDiaryPortion);
    domEl('label-routine-bar')?.classList?.toggle('hidden', !activeDiaryPortion);
    if (typeof syncLabelRoutineButtons === 'function') {
        syncLabelRoutineButtons();
    }

    const errEl: any = domEl('label-portion-error');
    if (errEl) errEl.textContent = '';
    const saveBtn: any = domEl('label-portion-save');
    if (saveBtn) saveBtn.disabled = false;

    renderNutritionLabel(food);
    syncLabelGroupBar(food);
    if (activeDiaryPortion && prefersPointer()) {
        try {
            domEl('label-portion-amount')?.focus?.({ preventScroll: true });
        } catch (_err) {
            domEl('label-portion-amount')?.focus?.();
        }
    }
}

function renderNutritionLabel(food: FoodItem): void {
    activeLabelFood = food;
    const nameEl: any = domEl('label-food-name');
    if (nameEl) nameEl.innerText = food.name;

    const brand: string = getDisplayBrand(food);
    const brandEl: any = domEl('label-food-brand');
    if (brandEl) {
        brandEl.innerText = [brand, food.barcode ? `Barcode ${food.barcode}` : '']
            .filter(Boolean)
            .join(' · ');
    }

    const servingEl: any = domEl('label-serving-display');
    if (servingEl) {
        servingEl.innerText = `${formatAmount(food.servingSize)} ${food.servingUnit || ''}`.trim();
    }

    const calEl: any = domEl('label-calories');
    const fatEl: any = domEl('label-fat');
    const carbsEl: any = domEl('label-carbs');
    const protEl: any = domEl('label-protein');
    const fiberEl: any = domEl('label-fiber');
    const sugarEl: any = domEl('label-sugar');
    const satFatEl: any = domEl('label-satfat');

    if (calEl) calEl.innerText = food.calories;
    if (fatEl) fatEl.innerText = food.fats;
    if (carbsEl) carbsEl.innerText = food.carbs;
    if (protEl) protEl.innerText = food.protein;
    if (fiberEl) fiberEl.innerText = formatAmount(Number(food.fiber) || 0);
    if (sugarEl) sugarEl.innerText = formatAmount(Number(food.sugar) || 0);
    if (satFatEl) satFatEl.innerText = formatAmount(Number(food.saturatedFat) || 0);

    const fatPctEl: any = domEl('label-fat-pct');
    const carbsPctEl: any = domEl('label-carbs-pct');
    const protPctEl: any = domEl('label-protein-pct');
    if (fatPctEl) fatPctEl.innerText = Math.round(((Number(food.fats) || 0) / (appState.targets.fats || 1)) * 100);
    if (carbsPctEl) carbsPctEl.innerText = Math.round(((Number(food.carbs) || 0) / (appState.targets.carbs || 1)) * 100);
    if (protPctEl) protPctEl.innerText = Math.round(((Number(food.protein) || 0) / (appState.targets.protein || 1)) * 100);

    const container: any = domEl('label-micros-panel');
    if (!container) return;
    container.innerHTML = '';

    const allMicros: RankedLabelMicro[] = [];
    if (food.micros) {
        micronutrients.forEach((m: MicronutrientDefinition, order: number): void => {
            const val: number = Number(food.micros?.[m.id]) || 0;
            if (val > 0) {
                const pct: number = Math.round((val / (appState.targets[m.targetKey] || 1)) * 100);
                allMicros.push({ def: m, val, pct, order });
            }
        });
    }

    const totalCount: number = allMicros.length;
    const hasMore: boolean = totalCount > LABEL_KEY_MICRO_LIMIT;
    const visibleMicros: RankedLabelMicro[] =
        labelMicrosExpanded || !hasMore ? allMicros : selectKeyLabelMicros(allMicros);

    const headingEl: any = domEl('label-micros-heading');
    if (headingEl) {
        headingEl.innerText =
            !totalCount || !hasMore || labelMicrosExpanded
                ? 'Vitamins & minerals'
                : 'Key nutrients';
    }
    const countEl: any = domEl('label-micros-count');
    if (countEl) {
        countEl.innerText = totalCount > 0 ? `${totalCount} tracked` : '';
    }

    if (visibleMicros.length > 0) {
        visibleMicros.forEach((entry: RankedLabelMicro): void => {
            const div: any = document.createElement('div');
            div.className = 'row';
            div.innerHTML = `<span>${escapeHTML(entry.def.name)}</span><span>${entry.val < 10 ? entry.val.toFixed(2) : entry.val.toFixed(1)} ${escapeHTML(entry.def.unit)} <span class="faint">· ${entry.pct}%</span></span>`;
            container.appendChild(div);
        });
    } else {
        const p: any = document.createElement('p');
        p.className = 'small faint py-2';
        p.innerText = 'No vitamin or mineral data for this food.';
        container.appendChild(p);
    }

    const toggleBtn: any = domEl('label-micros-toggle');
    if (toggleBtn) {
        toggleBtn.classList.toggle('hidden', !hasMore);
        if (typeof toggleBtn.setAttribute === 'function') {
            toggleBtn.setAttribute('aria-expanded', String(Boolean(hasMore && labelMicrosExpanded)));
        }
        toggleBtn.classList.toggle('is-expanded', Boolean(hasMore && labelMicrosExpanded));
        const toggleText: any = domEl('label-micros-toggle-text');
        if (toggleText) {
            toggleText.innerText = labelMicrosExpanded
                ? 'Show key nutrients only'
                : `Show all ${totalCount} vitamins & minerals`;
        }
    }
}

function setEntryMeal(meal: MealSlot): void {
    if (!activeDiaryPortion) return;
    activeDiaryPortion.targetMeal = meal;
    setSegActive('label-meal-seg', meal);
}

function duplicateActiveDiaryEntry(): void {
    if (!activeDiaryPortion) return;
    let copy: FoodItem;
    try {
        copy = getActiveDiaryScaledFood();
    } catch (error: unknown) {
        const msg: string = error instanceof Error ? error.message : 'Invalid portion amount.';
        const errEl: any = domEl('label-portion-error');
        if (errEl) errEl.textContent = msg;
        return;
    }
    const { date } = activeDiaryPortion;
    const meal: MealSlot = activeDiaryPortion.targetMeal || activeDiaryPortion.meal;
    closeNutritionFactsModal();
    const previous: string = appState.currentDate;
    appState.currentDate = date;
    logFood(copy, meal);
    appState.currentDate = previous;
}

function removeActiveDiaryEntry(): void {
    if (!activeDiaryPortion) return;
    const { date, meal, id, groupIds } = activeDiaryPortion;
    closeNutritionFactsModal();
    if (Array.isArray(groupIds) && groupIds.length > 1) {
        removeFoodGroup(groupIds, meal, date);
    } else {
        removeFood(id, meal, date);
    }
}

function closeNutritionFactsModal(): void {
    activeDiaryPortion = null;
    activeLabelFood = null;
    labelMicrosExpanded = false;
    domEl('label-group-bar')?.classList?.add('hidden');
    hideOverlay('modal-nutrition-facts');
}
