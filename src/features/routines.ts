// MacroFlow — Recurring Daily Routine Auto-Logger & Pinned Usuals / Favorites Engine
// Handles automatic daily/scheduled logging (e.g. Costco Kirkland Men's/Hommes Multivitamin,
// Vitamin D3, Creatine, Coffee) with instant pause/resume & skip-today, plus frequency-ranked Usuals.
// Compiled via `tsconfig.json` (`"outFile": "dist/app.js"`, shared global scope — no ES module syntax).

interface RecurringPreset {
    readonly id: string;
    readonly label: string;
    readonly subtitle: string;
    readonly meal: MealSlot;
    readonly schedule: RecurringSchedule;
    readonly food: FoodItem;
}

interface UsualFoodEntry {
    food: FoodItem;
    count: number;
    pinned: boolean;
    meals: string[];
    lastUsedAt: number;
}

const RECURRING_SCHEDULE_LABELS: Readonly<Record<RecurringSchedule, string>> = {
    daily: 'Every day',
    weekdays: 'Weekdays',
    weekends: 'Weekends',
    training: 'Training days',
    rest: 'Rest days'
};

const RECURRING_PRESETS: readonly RecurringPreset[] = [
    {
        id: 'preset_costco_mens_multi',
        label: "Kirkland Men's (Hommes) Multivitamin",
        subtitle: 'Costco · 1 tablet · 23 vitamins & minerals',
        meal: 'breakfast',
        schedule: 'daily',
        food: {
            name: "Kirkland Signature Men's (Hommes) Multivitamin (Costco)",
            brand: 'Kirkland Signature',
            store: 'Costco / Kirkland',
            calories: 5,
            protein: 0,
            carbs: 1,
            fats: 0,
            fiber: 0,
            sugar: 0,
            addedSugar: 0,
            saturatedFat: 0,
            netCarbs: 1,
            servingSize: 1,
            servingUnit: 'tablet',
            servingQuantity: 1,
            servingLabel: '1 tablet',
            type: 'Supplement',
            micros: {
                vita: 900,
                vitc: 90,
                vitd: 25,
                vite: 15,
                vitk: 80,
                thiamin: 1.5,
                riboflavin: 1.7,
                niacin: 20,
                pantothenic: 10,
                vitb6: 3,
                biotin: 30,
                folate: 400,
                vitb12: 25,
                calcium: 210,
                magnesium: 100,
                zinc: 11,
                selenium: 55,
                copper: 0.9,
                manganese: 2.3,
                chromium: 35,
                molybdenum: 45,
                iodine: 150,
                potassium: 80
            }
        }
    },
    {
        id: 'preset_costco_womens_multi',
        label: "Kirkland Women's (Femmes) Multivitamin",
        subtitle: 'Costco · 1 tablet · Iron, Calcium & Folate',
        meal: 'breakfast',
        schedule: 'daily',
        food: {
            name: "Kirkland Signature Women's (Femmes) Multivitamin (Costco)",
            brand: 'Kirkland Signature',
            store: 'Costco / Kirkland',
            calories: 5,
            protein: 0,
            carbs: 1,
            fats: 0,
            fiber: 0,
            sugar: 0,
            addedSugar: 0,
            saturatedFat: 0,
            netCarbs: 1,
            servingSize: 1,
            servingUnit: 'tablet',
            servingQuantity: 1,
            servingLabel: '1 tablet',
            type: 'Supplement',
            micros: {
                vita: 700,
                vitc: 75,
                vitd: 25,
                vite: 15,
                vitk: 50,
                thiamin: 1.1,
                riboflavin: 1.1,
                niacin: 14,
                pantothenic: 5,
                vitb6: 2,
                biotin: 40,
                folate: 400,
                vitb12: 6,
                calcium: 250,
                iron: 18,
                magnesium: 50,
                zinc: 8,
                selenium: 55,
                copper: 0.5,
                manganese: 2.3,
                chromium: 35,
                molybdenum: 45,
                iodine: 150
            }
        }
    },
    {
        id: 'preset_vit_d3',
        label: 'Vitamin D3 (2000 IU)',
        subtitle: '1 softgel · 50 mcg Vitamin D',
        meal: 'breakfast',
        schedule: 'daily',
        food: {
            name: 'Vitamin D3 (2000 IU)',
            store: 'Supplement',
            calories: 0,
            protein: 0,
            carbs: 0,
            fats: 0,
            fiber: 0,
            sugar: 0,
            saturatedFat: 0,
            netCarbs: 0,
            servingSize: 1,
            servingUnit: 'softgel',
            servingQuantity: 1,
            servingLabel: '1 softgel',
            type: 'Supplement',
            micros: { vitd: 50 }
        }
    },
    {
        id: 'preset_omega3',
        label: 'Omega-3 Fish Oil (1000 mg)',
        subtitle: '1 softgel · 10 kcal · 1g fat',
        meal: 'breakfast',
        schedule: 'daily',
        food: {
            name: 'Omega-3 Fish Oil (1000 mg)',
            store: 'Supplement',
            calories: 10,
            protein: 0,
            carbs: 0,
            fats: 1,
            fiber: 0,
            sugar: 0,
            saturatedFat: 0.3,
            netCarbs: 0,
            servingSize: 1,
            servingUnit: 'softgel',
            servingQuantity: 1,
            servingLabel: '1 softgel',
            type: 'Supplement',
            micros: {}
        }
    },
    {
        id: 'preset_creatine',
        label: 'Creatine Monohydrate (5g)',
        subtitle: '1 scoop · 0 kcal · Daily performance',
        meal: 'snacks',
        schedule: 'daily',
        food: {
            name: 'Creatine Monohydrate (5g)',
            store: 'Supplement',
            calories: 0,
            protein: 0,
            carbs: 0,
            fats: 0,
            fiber: 0,
            sugar: 0,
            saturatedFat: 0,
            netCarbs: 0,
            servingSize: 1,
            servingUnit: 'scoop',
            servingQuantity: 1,
            servingLabel: '1 scoop (5g)',
            type: 'Supplement',
            micros: {}
        }
    },
    {
        id: 'preset_whey_shake',
        label: 'Whey Protein Isolate Shake',
        subtitle: '30g scoop · 115 kcal · 26g protein · Training days',
        meal: 'snacks',
        schedule: 'training',
        food: {
            name: 'Whey Protein Isolate',
            store: 'Supplement',
            calories: 115,
            protein: 26.1,
            carbs: 0.9,
            fats: 0.5,
            fiber: 0,
            sugar: 0.6,
            saturatedFat: 0.2,
            netCarbs: 0.9,
            servingSize: 30,
            servingUnit: 'g',
            servingQuantity: 30,
            servingLabel: '1 scoop (30g)',
            type: 'Supplement',
            micros: { calcium: 120, potassium: 135, sodium: 55 }
        }
    },
    {
        id: 'preset_black_coffee',
        label: 'Black Coffee (Brewed)',
        subtitle: '1 mug (240 ml) · 2 kcal',
        meal: 'breakfast',
        schedule: 'daily',
        food: {
            name: 'Black Coffee (Brewed)',
            store: 'Beverage',
            calories: 2,
            protein: 0.3,
            carbs: 0,
            fats: 0,
            fiber: 0,
            sugar: 0,
            saturatedFat: 0,
            netCarbs: 0,
            servingSize: 240,
            servingUnit: 'ml',
            servingQuantity: 240,
            servingLabel: '1 mug',
            type: 'Beverage',
            micros: { potassium: 116, magnesium: 7, riboflavin: 0.18, niacin: 0.46 }
        }
    },
    {
        id: 'preset_magnesium',
        label: 'Magnesium Glycinate (200 mg)',
        subtitle: '1 capsule · 200 mg Magnesium · Evening',
        meal: 'dinner',
        schedule: 'daily',
        food: {
            name: 'Magnesium Glycinate (200 mg)',
            store: 'Supplement',
            calories: 0,
            protein: 0,
            carbs: 0,
            fats: 0,
            fiber: 0,
            sugar: 0,
            saturatedFat: 0,
            netCarbs: 0,
            servingSize: 1,
            servingUnit: 'capsule',
            servingQuantity: 1,
            servingLabel: '1 capsule',
            type: 'Supplement',
            micros: { magnesium: 200 }
        }
    }
];

// ============================================================================
// 1. Pinned Favorites & Frequency-Weighted Usuals Engine
// ============================================================================

function normalizedFoodKey(food: Pick<FoodItem, 'name'> | null | undefined): string {
    return String(food?.name || '')
        .trim()
        .toLowerCase();
}

function getFavoriteFoods(): FoodItem[] {
    if (!Array.isArray(appState.favoriteFoods)) {
        appState.favoriteFoods = [];
    }
    return appState.favoriteFoods;
}

function isFavoriteFood(food: FoodItem | null | undefined): boolean {
    const key: string = normalizedFoodKey(food);
    if (!key) return false;
    return getFavoriteFoods().some((f: FoodItem): boolean => normalizedFoodKey(f) === key);
}

function toggleFavoriteFood(food: FoodItem | null | undefined): boolean {
    const key: string = normalizedFoodKey(food);
    if (!key || !food) return false;

    const favs: FoodItem[] = getFavoriteFoods();
    const idx: number = favs.findIndex((f: FoodItem): boolean => normalizedFoodKey(f) === key);
    let nowPinned: boolean;
    if (idx >= 0) {
        favs.splice(idx, 1);
        nowPinned = false;
        showToast(`Unpinned "${food.name}" from Usuals.`);
    } else {
        const snapshot: FoodItem = JSON.parse(JSON.stringify(defaultPortionFood(food))) as FoodItem;
        delete snapshot.id;
        delete snapshot.timestamp;
        delete snapshot.loggedAt;
        delete snapshot.recurringId;
        favs.unshift(snapshot);
        nowPinned = true;
        showToast(`Pinned "${food.name}" to Usuals.`);
    }
    saveStateToLocalStorage();
    renderQuickLog();
    if (typeof renderSmartSuggestionSlot === 'function') {
        MEAL_KEYS.forEach((m: MealSlot): void => renderSmartSuggestionSlot(m));
    }
    if (isOverlayOpen('modal-food-search')) {
        const hasSubmittedOrFiltered: boolean = Boolean(
            lastSearchQueryText ||
                activeSearchDensityFilter !== 'all' ||
                activeSearchCuisineFilter !== 'all'
        );
        if (hasSubmittedOrFiltered) {
            if (activeSearchDensityFilter === 'usuals') {
                setSearchDensityFilter('usuals');
            } else {
                renderSearchResults(applyDensityFilterAndSort(lastSearchResults), {
                    pending: lastRenderedPending,
                    matchedMeals:
                        activeSearchDensityFilter === 'all' && activeSearchCuisineFilter === 'all'
                            ? lastMatchedMeals
                            : []
                });
            }
        } else {
            renderOftenLoggedSection(currentSearchMealSlot);
        }
    }
    if (isOverlayOpen('modal-log')) {
        renderLogSheetRecent();
    }
    syncReviewFavoriteButton();
    syncLabelRoutineButtons();
    return nowPinned;
}

function getFoodFrequencyCount(food: FoodItem | null | undefined): number {
    const key: string = normalizedFoodKey(food);
    if (!key || !appState.foodFrequency || !Object.prototype.hasOwnProperty.call(appState.foodFrequency, key)) {
        return 0;
    }
    return Number(appState.foodFrequency[key]?.count) || 0;
}

function getMostUsualFoods(limit: number = 12, targetMeal?: MealSlot): UsualFoodEntry[] {
    const byKey: Map<string, UsualFoodEntry> = new Map<string, UsualFoodEntry>();
    const freqMap: Record<string, FoodFrequencyEntry> = appState.foodFrequency || {};
    const now: number = Date.now();

    // 1. Seed pinned favorites first so they always stay accessible
    getFavoriteFoods().forEach((fav: FoodItem): void => {
        const key: string = normalizedFoodKey(fav);
        if (!key || byKey.has(key)) return;
        const freq: FoodFrequencyEntry | undefined = Object.prototype.hasOwnProperty.call(freqMap, key)
            ? freqMap[key]
            : undefined;
        byKey.set(key, {
            food: fav,
            count: Number(freq?.count) || 0,
            pinned: true,
            meals: Array.isArray(freq?.meals) ? freq!.meals.slice() : [],
            lastUsedAt: freq ? foodFrequencyTimestamp(freq) : 0
        });
    });

    // 2. Merge logged history from foodFrequency
    Object.values(freqMap).forEach((entry: FoodFrequencyEntry): void => {
        if (!entry?.food?.name) return;
        const key: string = normalizedFoodKey(entry.food);
        if (!key || byKey.has(key)) return;
        byKey.set(key, {
            food: entry.food,
            count: Number(entry.count) || 1,
            pinned: false,
            meals: Array.isArray(entry.meals) ? entry.meals.slice() : [],
            lastUsedAt: foodFrequencyTimestamp(entry)
        });
    });

    const entries: UsualFoodEntry[] = Array.from(byKey.values());
    const score = (e: UsualFoodEntry): number => {
        const mealMatch: number =
            targetMeal && e.meals.includes(targetMeal) ? 14 : 0;
        const ageDays: number =
            e.lastUsedAt > 0 ? Math.max(0, (now - e.lastUsedAt) / 86400000) : 30;
        const recencyBonus: number = Math.max(0, 8 - ageDays * 0.4);
        // Pinned items always rank ahead of unpinned items; within each group sort by frequency + meal fit + recency
        return (e.pinned ? 10000 : 0) + e.count * 10 + mealMatch + recencyBonus;
    };

    entries.sort((a: UsualFoodEntry, b: UsualFoodEntry): number => {
        const diff: number = score(b) - score(a);
        if (Math.abs(diff) > 0.001) return diff;
        if (b.count !== a.count) return b.count - a.count;
        return b.lastUsedAt - a.lastUsedAt;
    });

    return entries.slice(0, limit);
}

function setQuickLogMeal(meal: MealSlot): void {
    if (!MEAL_KEYS.includes(meal)) return;
    quickLogMeal = meal;
    renderQuickLog();
}

// ============================================================================
// 2. Recurring Daily Routine Auto-Logger
// ============================================================================

function getRecurringItems(): RecurringItem[] {
    if (!Array.isArray(appState.recurringItems)) {
        appState.recurringItems = [];
    }
    return appState.recurringItems;
}

function findRecurringItemForFood(food: FoodItem | null | undefined): RecurringItem | undefined {
    if (!food) return undefined;
    const list: RecurringItem[] = getRecurringItems();
    if (food.recurringId) {
        const byIdMatch: RecurringItem | undefined = list.find(
            (r: RecurringItem): boolean => r.id === food.recurringId
        );
        if (byIdMatch) return byIdMatch;
    }
    const key: string = normalizedFoodKey(food);
    if (!key) return undefined;
    return list.find((r: RecurringItem): boolean => normalizedFoodKey(r.food) === key);
}

function recurringMatchesDate(item: RecurringItem, dateKey: string): boolean {
    if (!item || !item.enabled) return false;
    const todayKey: string = localDateKey();
    if (dateKey > todayKey) return false;
    if (item.startDate && dateKey < item.startDate) return false;

    const sched: RecurringSchedule = item.schedule || 'daily';
    if (sched === 'daily') return true;

    const dow: number = parseLocalDate(dateKey).getDay(); // 0=Sun..6=Sat
    if (sched === 'weekdays') return dow >= 1 && dow <= 5;
    if (sched === 'weekends') return dow === 0 || dow === 6;

    const dt: DayType = typeof getDayType === 'function' ? getDayType(dateKey) : 'standard';
    if (sched === 'training') return dt === 'training';
    if (sched === 'rest') return dt === 'rest';
    return true;
}

function dayHasRecurringInstance(log: DayLog | undefined, recurringId: string): boolean {
    if (!log || !log.meals) return false;
    return MEAL_KEYS.some((meal: MealSlot): boolean =>
        (log.meals[meal] || []).some((f: FoodItem): boolean => f?.recurringId === recurringId)
    );
}

function removeUntouchedAutoEntryForDate(recurringId: string, dateKey: string): boolean {
    const log: DayLog | undefined = appState.dailyLogs?.[dateKey];
    if (!log || !log.meals) return false;
    let removed = false;
    MEAL_KEYS.forEach((meal: MealSlot): void => {
        const list: FoodItem[] = log.meals[meal] || [];
        const before: number = list.length;
        log.meals[meal] = list.filter((f: FoodItem): boolean => f?.recurringId !== recurringId);
        if (log.meals[meal]!.length < before) removed = true;
    });
    return removed;
}

function syncRecurringItemsForDate(dateKey: string = appState.currentDate): number {
    const items: RecurringItem[] = getRecurringItems();
    if (!items.length || !dateKey) return 0;

    const existingLog: DayLog | undefined = appState.dailyLogs?.[dateKey];
    const skipped: Set<string> = new Set<string>(existingLog?.skippedRecurringIds || []);
    let added = 0;

    items.forEach((item: RecurringItem): void => {
        if (!recurringMatchesDate(item, dateKey)) return;
        if (skipped.has(item.id)) return;
        if (dayHasRecurringInstance(appState.dailyLogs?.[dateKey], item.id)) return;

        const log: DayLog = ensureDayLog(dateKey);
        const targetMeal: MealSlot = MEAL_KEYS.includes(item.meal) ? item.meal : 'breakfast';
        const cloned: FoodItem = JSON.parse(JSON.stringify(item.food)) as FoodItem;
        const normalized: FoodItem = normalizeNutritionObject(cloned);
        const round1 = (v: number): number => Math.round(v * 10) / 10;
        normalized.fiber = round1(Math.max(0, Number(normalized.fiber ?? cloned.fiber) || 0));
        normalized.sugar = round1(Math.max(0, Number(normalized.sugar ?? cloned.sugar) || 0));
        normalized.addedSugar = round1(Math.max(0, Number(normalized.addedSugar ?? cloned.addedSugar) || 0));
        normalized.saturatedFat = round1(Math.max(0, Number(normalized.saturatedFat ?? cloned.saturatedFat) || 0));
        normalized.netCarbs = round1(Math.max(0, (Number(normalized.carbs) || 0) - normalized.fiber));
        normalized.id = createDiaryEntryId();
        normalized.recurringId = item.id;
        normalized.timestamp = 'Auto';

        log.meals[targetMeal]!.push(normalized);
        added++;
    });

    if (added > 0) {
        saveStateToLocalStorage();
    }
    return added;
}

function syncDayTypeRecurringChanges(dateKey: string = appState.currentDate): void {
    const items: RecurringItem[] = getRecurringItems();
    if (!items.length) return;
    let changed = false;
    items.forEach((item: RecurringItem): void => {
        if (item.schedule !== 'training' && item.schedule !== 'rest') return;
        if (!recurringMatchesDate(item, dateKey)) {
            if (removeUntouchedAutoEntryForDate(item.id, dateKey)) {
                changed = true;
            }
        }
    });
    const added: number = syncRecurringItemsForDate(dateKey);
    if (changed && added === 0) {
        saveStateToLocalStorage();
    }
}

function addRecurringItem(
    food: FoodItem,
    meal: MealSlot = 'breakfast',
    schedule: RecurringSchedule = 'daily',
    opts?: { alreadyLoggedEntry?: FoodItem; silent?: boolean }
): RecurringItem {
    const list: RecurringItem[] = getRecurringItems();
    const resolvedMeal: MealSlot = MEAL_KEYS.includes(meal) ? meal : 'breakfast';
    const resolvedSchedule: RecurringSchedule =
        schedule in RECURRING_SCHEDULE_LABELS ? schedule : 'daily';
    const key: string = normalizedFoodKey(food);

    // If an identical recurring item already exists, re-enable/update it instead of duplicating
    const existing: RecurringItem | undefined = list.find(
        (r: RecurringItem): boolean => normalizedFoodKey(r.food) === key
    );
    if (existing) {
        existing.meal = resolvedMeal;
        existing.schedule = resolvedSchedule;
        existing.enabled = true;
        const todayKey: string = localDateKey();
        if (appState.currentDate === todayKey) {
            const log: DayLog | undefined = appState.dailyLogs?.[todayKey];
            if (log?.skippedRecurringIds) {
                log.skippedRecurringIds = log.skippedRecurringIds.filter(
                    (sid: string): boolean => sid !== existing.id
                );
            }
        }
        if (opts?.alreadyLoggedEntry) {
            opts.alreadyLoggedEntry.recurringId = existing.id;
        } else {
            syncRecurringItemsForDate(appState.currentDate);
        }
        saveStateToLocalStorage();
        renderAll();
        if (isOverlayOpen('modal-recurring')) renderRecurringModal();
        if (!opts?.silent) {
            showToast(`"${existing.food.name}" repeats ${RECURRING_SCHEDULE_LABELS[resolvedSchedule].toLowerCase()}.`);
        }
        return existing;
    }

    const foodSnapshot: FoodItem = JSON.parse(
        JSON.stringify(
            opts?.alreadyLoggedEntry ? food : defaultPortionFood(food)
        )
    ) as FoodItem;
    delete foodSnapshot.id;
    delete foodSnapshot.timestamp;
    delete foodSnapshot.loggedAt;
    delete foodSnapshot.recurringId;

    const todayKey: string = localDateKey();
    const startDate: string =
        appState.currentDate <= todayKey ? appState.currentDate : todayKey;

    const rec: RecurringItem = {
        id: `rec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        food: foodSnapshot,
        meal: resolvedMeal,
        schedule: resolvedSchedule,
        enabled: true,
        startDate,
        createdAt: Date.now()
    };

    list.push(rec);

    if (opts?.alreadyLoggedEntry) {
        opts.alreadyLoggedEntry.recurringId = rec.id;
    } else {
        syncRecurringItemsForDate(appState.currentDate);
    }

    saveStateToLocalStorage();
    renderAll();
    if (isOverlayOpen('modal-recurring')) {
        renderRecurringModal();
    }
    if (!opts?.silent) {
        showToast(
            `Added "${foodSnapshot.name}" to daily routine (${RECURRING_SCHEDULE_LABELS[resolvedSchedule]}).`
        );
    }
    return rec;
}

function addRecurringPreset(presetId: string): void {
    const preset: RecurringPreset | undefined = RECURRING_PRESETS.find(
        (p: RecurringPreset): boolean => p.id === presetId
    );
    if (!preset) return;
    addRecurringItem(preset.food, preset.meal, preset.schedule);
}

function toggleRecurringItem(id: string): void {
    const list: RecurringItem[] = getRecurringItems();
    const item: RecurringItem | undefined = list.find((r: RecurringItem): boolean => r.id === id);
    if (!item) return;

    const todayKey: string = localDateKey();
    item.enabled = !item.enabled;

    if (!item.enabled) {
        // Paused: keep historical days intact, remove today's auto-logged entry if present
        if (appState.currentDate === todayKey) {
            removeUntouchedAutoEntryForDate(item.id, todayKey);
        }
        showToast(`Paused "${item.food.name}" — resume anytime.`);
    } else {
        // Resumed: advance startDate to today so paused gap isn't retroactively filled
        item.startDate = appState.currentDate <= todayKey ? appState.currentDate : todayKey;
        const log: DayLog | undefined = appState.dailyLogs?.[appState.currentDate];
        if (log?.skippedRecurringIds) {
            log.skippedRecurringIds = log.skippedRecurringIds.filter(
                (sid: string): boolean => sid !== item.id
            );
        }
        syncRecurringItemsForDate(appState.currentDate);
        showToast(`Resumed "${item.food.name}" (${RECURRING_SCHEDULE_LABELS[item.schedule]}).`);
    }

    saveStateToLocalStorage();
    renderAll();
    if (isOverlayOpen('modal-recurring')) {
        renderRecurringModal();
    }
}

function updateRecurringItemMeal(id: string, meal: MealSlot): void {
    const item: RecurringItem | undefined = getRecurringItems().find(
        (r: RecurringItem): boolean => r.id === id
    );
    if (!item || !MEAL_KEYS.includes(meal) || item.meal === meal) return;
    const oldMeal: MealSlot = item.meal;
    item.meal = meal;

    // If viewing today and already auto-logged under oldMeal, move it cleanly
    const todayKey: string = localDateKey();
    if (appState.currentDate === todayKey) {
        const log: DayLog | undefined = appState.dailyLogs?.[todayKey];
        const oldList: FoodItem[] | undefined = log?.meals?.[oldMeal];
        if (oldList) {
            const idx: number = oldList.findIndex(
                (f: FoodItem): boolean => f?.recurringId === id
            );
            if (idx >= 0) {
                const [moved] = oldList.splice(idx, 1);
                ensureDayLog(todayKey).meals[meal]!.push(moved);
            }
        }
    }

    saveStateToLocalStorage();
    renderAll();
    if (isOverlayOpen('modal-recurring')) renderRecurringModal();
}

function updateRecurringItemSchedule(id: string, schedule: RecurringSchedule): void {
    const item: RecurringItem | undefined = getRecurringItems().find(
        (r: RecurringItem): boolean => r.id === id
    );
    if (!item || !(schedule in RECURRING_SCHEDULE_LABELS)) return;
    item.schedule = schedule;

    if (item.enabled) {
        if (!recurringMatchesDate(item, appState.currentDate)) {
            removeUntouchedAutoEntryForDate(item.id, appState.currentDate);
        } else {
            syncRecurringItemsForDate(appState.currentDate);
        }
    }

    saveStateToLocalStorage();
    renderAll();
    if (isOverlayOpen('modal-recurring')) renderRecurringModal();
}

function deleteRecurringItem(id: string): void {
    const list: RecurringItem[] = getRecurringItems();
    const idx: number = list.findIndex((r: RecurringItem): boolean => r.id === id);
    if (idx < 0) return;
    const [removed] = list.splice(idx, 1);

    const todayKey: string = localDateKey();
    if (appState.currentDate === todayKey) {
        removeUntouchedAutoEntryForDate(id, todayKey);
    }

    saveStateToLocalStorage();
    renderAll();
    if (isOverlayOpen('modal-recurring')) renderRecurringModal();

    showToast(`Removed "${removed.food.name}" from daily routine.`, false, {
        label: 'Undo',
        onClick: (): void => {
            getRecurringItems().splice(Math.min(idx, getRecurringItems().length), 0, removed);
            syncRecurringItemsForDate(appState.currentDate);
            saveStateToLocalStorage();
            renderAll();
            if (isOverlayOpen('modal-recurring')) renderRecurringModal();
        }
    });
}

// ============================================================================
// 3. Today Telemetry Band (`#daily-routine-card`) & Modal (`#modal-recurring`)
// ============================================================================

function renderDailyRoutineBand(): void {
    const summaryEl: any = domEl('daily-routine-summary');
    const listEl: any = domEl('daily-routine-preview');
    if (!summaryEl || !listEl) return;

    const items: RecurringItem[] = getRecurringItems();
    const activeCount: number = items.filter((r: RecurringItem): boolean => r.enabled).length;
    const pausedCount: number = items.length - activeCount;

    if (items.length === 0) {
        summaryEl.innerText = 'Auto-log daily vitamins & staples';
        listEl.innerHTML = `<p class="tiny muted">Add items you take daily (like a multivitamin or creatine) — pause anytime.</p>`;
        return;
    }

    summaryEl.innerText =
        pausedCount > 0
            ? `${activeCount} active · ${pausedCount} paused`
            : `${activeCount} active · auto-logged`;

    listEl.innerHTML = '';
    items.slice(0, 5).forEach((item: RecurringItem): void => {
        const row: any = document.createElement('div');
        row.className = `routine-mini-row${item.enabled ? '' : ' is-paused'}`;
        row.innerHTML = `
            <div class="min-w-0 flex-1">
                <p class="routine-mini-name">${escapeHTML(item.food.name)}</p>
                <p class="routine-mini-meta">${escapeHTML(MEAL_LABELS[item.meal])} · ${escapeHTML(RECURRING_SCHEDULE_LABELS[item.schedule])}</p>
            </div>
            <button type="button" class="routine-toggle-pill${item.enabled ? ' is-on' : ''}" aria-pressed="${item.enabled}" aria-label="${item.enabled ? 'Pause' : 'Resume'} ${escapeHTML(item.food.name)}">${item.enabled ? 'Active' : 'Paused'}</button>
        `;
        const btn: any = row.querySelector('.routine-toggle-pill');
        if (btn) {
            btn.onclick = (): void => toggleRecurringItem(item.id);
        }
        listEl.appendChild(row);
    });

    if (items.length > 5) {
        const more: any = document.createElement('p');
        more.className = 'tiny muted mt-1';
        more.innerText = `+${items.length - 5} more in Manage`;
        listEl.appendChild(more);
    }
}

let recurringSearchMatches: FoodItem[] = [];

function openRecurringModal(): void {
    showOverlay('modal-recurring');
    const searchInput: any = domEl('recurring-search-input');
    if (searchInput) searchInput.value = '';
    const resultsEl: any = domEl('recurring-search-results');
    if (resultsEl) resultsEl.innerHTML = '';
    recurringSearchMatches = [];
    renderRecurringModal();
}

function closeRecurringModal(): void {
    hideOverlay('modal-recurring');
}

function renderRecurringModal(): void {
    const listEl: any = domEl('recurring-items-list');
    const presetsEl: any = domEl('recurring-presets-list');
    if (listEl) {
        listEl.innerHTML = '';
        const items: RecurringItem[] = getRecurringItems();
        if (items.length === 0) {
            listEl.innerHTML = `<p class="small muted py-2">No recurring items yet. Search any food above or pick a one-tap supplement preset below.</p>`;
        } else {
            items.forEach((item: RecurringItem): void => {
                const row: any = document.createElement('div');
                row.className = `recurring-row${item.enabled ? '' : ' is-paused'}`;
                const mealOpts: string = MEAL_KEYS.map(
                    (m: MealSlot): string =>
                        `<option value="${m}"${item.meal === m ? ' selected' : ''}>${MEAL_LABELS[m]}</option>`
                ).join('');
                const schedOpts: string = (Object.keys(RECURRING_SCHEDULE_LABELS) as RecurringSchedule[])
                    .map(
                        (s: RecurringSchedule): string =>
                            `<option value="${s}"${item.schedule === s ? ' selected' : ''}>${RECURRING_SCHEDULE_LABELS[s]}</option>`
                    )
                    .join('');

                row.innerHTML = `
                    <div class="recurring-row-top">
                        <div class="min-w-0 flex-1">
                            <p class="recurring-name">${escapeHTML(item.food.name)}</p>
                            <p class="tiny muted num">${Math.round(Number(item.food.calories) || 0)} kcal · ${escapeHTML(`${formatAmount(item.food.servingSize)} ${item.food.servingUnit || ''}`.trim())}</p>
                        </div>
                        <button type="button" class="routine-toggle-pill${item.enabled ? ' is-on' : ''}" aria-pressed="${item.enabled}">${item.enabled ? 'Active' : 'Paused'}</button>
                        <button type="button" class="icon-btn recurring-del-btn" aria-label="Delete ${escapeHTML(item.food.name)}">${svgIcon('trash-can')}</button>
                    </div>
                    <div class="recurring-row-controls">
                        <select class="select recurring-select recurring-meal-sel" aria-label="Meal for ${escapeHTML(item.food.name)}">${mealOpts}</select>
                        <select class="select recurring-select recurring-sched-sel" aria-label="Schedule for ${escapeHTML(item.food.name)}">${schedOpts}</select>
                    </div>
                `;

                const toggleBtn: any = row.querySelector('.routine-toggle-pill');
                if (toggleBtn) toggleBtn.onclick = (): void => toggleRecurringItem(item.id);
                const delBtn: any = row.querySelector('.recurring-del-btn');
                if (delBtn) delBtn.onclick = (): void => deleteRecurringItem(item.id);
                const mealSel: any = row.querySelector('.recurring-meal-sel');
                if (mealSel) {
                    mealSel.onchange = (): void =>
                        updateRecurringItemMeal(item.id, String(mealSel.value) as MealSlot);
                }
                const schedSel: any = row.querySelector('.recurring-sched-sel');
                if (schedSel) {
                    schedSel.onchange = (): void =>
                        updateRecurringItemSchedule(
                            item.id,
                            String(schedSel.value) as RecurringSchedule
                        );
                }

                listEl.appendChild(row);
            });
        }
    }

    if (presetsEl) {
        presetsEl.innerHTML = '';
        const existingByKey: Map<string, RecurringItem> = new Map<string, RecurringItem>();
        getRecurringItems().forEach((r: RecurringItem): void => {
            existingByKey.set(normalizedFoodKey(r.food), r);
        });
        RECURRING_PRESETS.forEach((preset: RecurringPreset): void => {
            const match: RecurringItem | undefined = existingByKey.get(normalizedFoodKey(preset.food));
            const isActive: boolean = Boolean(match?.enabled);
            const isPaused: boolean = Boolean(match && !match.enabled);
            const btn: any = document.createElement('button');
            btn.type = 'button';
            btn.className = `recurring-preset-btn${isActive ? ' is-added' : ''}`;
            const badgeText: string = isActive ? 'Active ✓' : isPaused ? 'Paused' : '+ Daily';
            const badgeStyle: string = isPaused ? ' style="color:var(--muted)"' : '';
            btn.innerHTML = `
                <div class="min-w-0 flex-1 text-left">
                    <p class="recurring-preset-name">${escapeHTML(preset.label)}</p>
                    <p class="tiny muted">${escapeHTML(preset.subtitle)}</p>
                </div>
                <span class="recurring-preset-badge"${badgeStyle}>${badgeText}</span>
            `;
            btn.onclick = (): void => addRecurringPreset(preset.id);
            presetsEl.appendChild(btn);
        });
    }
}

function searchRecurringFood(rawQuery: string): void {
    const resultsEl: any = domEl('recurring-search-results');
    if (!resultsEl) return;
    const q: string = String(rawQuery || '').trim();
    if (!q) {
        resultsEl.innerHTML = '';
        recurringSearchMatches = [];
        return;
    }

    const unified = searchLocalUnified(q);
    recurringSearchMatches = unified.foods.slice(0, 6);
    resultsEl.innerHTML = '';

    if (recurringSearchMatches.length === 0) {
        const emptyRow: any = document.createElement('div');
        emptyRow.className = 'recurring-search-empty';
        emptyRow.innerHTML = `<span class="tiny muted">No local match for "${escapeHTML(q)}".</span><button type="button" class="btn btn-soft btn-sm recurring-create-custom-btn">Create custom food</button>`;
        const createBtn: any = emptyRow.querySelector('.recurring-create-custom-btn');
        if (createBtn) {
            createBtn.onclick = (): void => {
                closeRecurringModal();
                openCustomFoodModal({ name: q });
            };
        }
        resultsEl.appendChild(emptyRow);
        return;
    }

    recurringSearchMatches.forEach((food: FoodItem): void => {
        const shown: FoodItem = defaultPortionFood(food);
        const row: any = document.createElement('div');
        row.className = 'recurring-search-row';
        row.innerHTML = `
            <div class="min-w-0 flex-1">
                <p class="small font-semibold truncate">${escapeHTML(food.name)}</p>
                <p class="tiny muted num">${Math.round(Number(shown.calories) || 0)} kcal · ${escapeHTML(portionDescription(food))}</p>
            </div>
            <button type="button" class="btn btn-soft btn-sm recurring-add-btn">+ Daily</button>
        `;
        const addBtn: any = row.querySelector('.recurring-add-btn');
        if (addBtn) {
            addBtn.onclick = (): void => {
                const mealEl: any = domEl('recurring-add-meal');
                const meal: MealSlot =
                    mealEl && MEAL_KEYS.includes(String(mealEl.value) as MealSlot)
                        ? (String(mealEl.value) as MealSlot)
                        : 'breakfast';
                addRecurringItem(shown, meal, 'daily');
                const input: any = domEl('recurring-search-input');
                if (input) input.value = '';
                resultsEl.innerHTML = '';
            };
        }
        resultsEl.appendChild(row);
    });
}

// ============================================================================
// 4. Modal Integration Helpers (Food Review & Diary Entry Editor)
// ============================================================================

function syncReviewFavoriteButton(): void {
    const btn: any = domEl('review-fav-btn');
    if (!btn || !reviewState) return;
    const pinned: boolean = isFavoriteFood(reviewState.food);
    btn.classList.toggle('is-active', pinned);
    btn.innerHTML = svgIcon(pinned ? 'star-solid' : 'star');
    if (typeof btn.setAttribute === 'function') {
        btn.setAttribute('aria-pressed', String(pinned));
        btn.setAttribute('title', pinned ? 'Unpin from Usuals' : 'Pin to Usuals');
    }
}

function toggleReviewFavorite(): void {
    if (!reviewState) return;
    let targetFood: FoodItem = reviewState.food;
    try {
        targetFood = getReviewPortion();
    } catch (_e) {
        targetFood = reviewState.food;
    }
    toggleFavoriteFood(targetFood);
}

function onReviewRepeatToggle(checked: boolean): void {
    const sel: any = domEl('review-repeat-schedule');
    if (sel) sel.classList.toggle('hidden', !checked);
}

function syncLabelRoutineButtons(): void {
    const favBtn: any = domEl('label-fav-btn');
    const recBtn: any = domEl('label-recurring-btn');
    const food: FoodItem | null = activeDiaryPortion?.food || null;

    if (favBtn) {
        if (!food) {
            favBtn.classList.add('hidden');
        } else {
            favBtn.classList.remove('hidden');
            const pinned: boolean = isFavoriteFood(food);
            favBtn.classList.toggle('is-active', pinned);
            favBtn.innerHTML = `${svgIcon(pinned ? 'star-solid' : 'star')}<span>${pinned ? 'Pinned' : 'Pin usual'}</span>`;
            if (typeof favBtn.setAttribute === 'function') {
                favBtn.setAttribute('aria-pressed', String(pinned));
            }
        }
    }

    if (recBtn) {
        if (!food) {
            recBtn.classList.add('hidden');
        } else {
            recBtn.classList.remove('hidden');
            const existing: RecurringItem | undefined = findRecurringItemForFood(food);
            const active: boolean = Boolean(existing?.enabled);
            recBtn.classList.toggle('is-active', active);
            recBtn.innerHTML = `${svgIcon('repeat')}<span>${active ? 'Repeats daily ✓' : existing ? 'Resume daily' : 'Repeat daily'}</span>`;
            if (typeof recBtn.setAttribute === 'function') {
                recBtn.setAttribute('aria-pressed', String(active));
            }
        }
    }
}

function toggleLabelFavorite(): void {
    if (!activeDiaryPortion) return;
    let food: FoodItem = activeDiaryPortion.food;
    try {
        food = getActiveDiaryScaledFood();
    } catch (_e) {
        food = activeDiaryPortion.food;
    }
    toggleFavoriteFood(food);
}

function toggleLabelRecurring(): void {
    if (!activeDiaryPortion) return;
    const { date, meal, id } = activeDiaryPortion;
    const entries: FoodItem[] | undefined = appState.dailyLogs?.[date]?.meals?.[meal];
    const liveEntry: FoodItem | undefined = entries?.find((e: FoodItem): boolean => e.id === id);
    let portion: FoodItem = liveEntry || activeDiaryPortion.food;
    try {
        portion = getActiveDiaryScaledFood();
    } catch (_e) {
        // fallback to existing portion
    }

    const existing: RecurringItem | undefined = findRecurringItemForFood(portion);
    if (existing) {
        toggleRecurringItem(existing.id);
    } else {
        const targetMeal: MealSlot = activeDiaryPortion.targetMeal || meal;
        const rec: RecurringItem = addRecurringItem(portion, targetMeal, 'daily', {
            alreadyLoggedEntry: liveEntry
        });
        if (activeDiaryPortion) {
            activeDiaryPortion.food.recurringId = rec.id;
        }
    }
    syncLabelRoutineButtons();
}
