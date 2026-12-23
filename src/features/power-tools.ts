// MacroFlow — Studio Power Tools Controller
// 1. Offline Natural-Language Meal Parser & Global ⌘K Omnibox
// 2. Day-Type Macro Cycling (Standard / Training / Rest — 7-day calorie neutral)
// 3. "What Fits My Macros?" Gap Solver
// 4. Scratch Batch Recipe & Meal-Prep Builder (Servings + Cooked Pot Weight in g)
// 5. 7-Day Micronutrient Completeness Score & Deficiency Food Advisor
// 6. Body Circumference Tape Log & U.S. Navy Body-Fat % / FFMI / WHtR Calculator

// ============================================================================
// 1. Day-Type Macro Cycling (Standard · Training · Rest)
// ============================================================================

function getDayType(dateKey: string = appState.currentDate): DayType {
    const raw: DayType | undefined = appState.dailyLogs?.[dateKey]?.dayType;
    if (raw === 'training' || raw === 'rest' || raw === 'refeed') return raw;
    return 'standard';
}

function activeTargetsForDate(dateKey: string = appState.currentDate): MacroTargets {
    const base: MacroTargets = appState.targets;
    const dt: DayType = getDayType(dateKey);
    if (dt === 'standard') return base;

    const maintCal: number | undefined =
        dt === 'refeed' && typeof activeMaintenanceTdee === 'function'
            ? activeMaintenanceTdee()
            : undefined;

    const numOr = (v: unknown, fallback: number, allowZero: boolean = true): number => {
        const n = Number(v);
        if (v !== undefined && v !== null && v !== '' && Number.isFinite(n)) {
            if (allowZero ? n >= 0 : n > 0) return n;
        }
        return fallback;
    };

    const cycled: CycledTargetsOutput = computeCycledTargets({
        baseTargets: {
            calories: numOr(base.calories, 2000, false),
            protein: numOr(base.protein, 150, true),
            carbs: numOr(base.carbs, 200, true),
            fats: numOr(base.fats, 65, true),
            fiber: numOr(base.fiber, 28, true),
            sugarMax: numOr(base.sugarMax, 50, true),
            saturatedFatMax: numOr(base.saturatedFatMax, 22, true)
        },
        dayType: dt,
        trainingDaysPerWeek: 4,
        maintenanceCalories: maintCal
    });

    return {
        ...base,
        calories: cycled.calories,
        protein: cycled.protein,
        carbs: cycled.carbs,
        fats: cycled.fats,
        fiber: cycled.fiber,
        sugarMax: cycled.sugarMax,
        saturatedFatMax: cycled.saturatedFatMax
    };
}

function setDayType(dayType: DayType): void {
    const valid: DayType =
        dayType === 'training' || dayType === 'rest' || dayType === 'refeed' ? dayType : 'standard';
    const log: DayLog = ensureDayLog(appState.currentDate);
    if (valid === 'standard') {
        delete log.dayType;
    } else {
        log.dayType = valid;
    }
    if (typeof syncDayTypeRecurringChanges === 'function') {
        syncDayTypeRecurringChanges(appState.currentDate);
    }
    saveStateToLocalStorage();
    renderAll();
}

function renderDayTypeBar(): void {
    const barEl: any = domEl('day-type-bar');
    if (barEl) {
        const t: string = appState.activeTab || 'nutrition';
        barEl.classList.toggle('hidden', t !== 'nutrition' && t !== 'diary');
    }
    const dt: DayType = getDayType(appState.currentDate);
    (['standard', 'training', 'rest', 'refeed'] as DayType[]).forEach((mode: DayType): void => {
        const btn: any = domEl(`day-type-${mode}`);
        if (!btn) return;
        const active: boolean = mode === dt;
        btn.classList.toggle('is-active', active);
        if (typeof btn.setAttribute === 'function') {
            btn.setAttribute('aria-pressed', String(active));
        }
    });

    const badgeEl: any = domEl('day-type-badge');
    if (badgeEl) {
        if (dt === 'standard') {
            badgeEl.innerText = '';
        } else {
            const activeTargets: MacroTargets = activeTargetsForDate(appState.currentDate);
            const delta: number = activeTargets.calories - (Number(appState.targets.calories) || 0);
            const sign: string = delta >= 0 ? '+' : '−';
            badgeEl.innerText =
                dt === 'training'
                    ? `${sign}${Math.abs(delta)} kcal · High-carb fuel`
                    : dt === 'refeed'
                      ? `${sign}${Math.abs(delta)} kcal · Maintenance refeed`
                      : `${sign}${Math.abs(delta)} kcal · Recovery balance`;
        }
    }
}

// ============================================================================
// 2. Inline Diary Portion Quick-Stepper
// ============================================================================

function stepLoggedEntryPortion(
    dateKey: string,
    meal: MealSlot,
    entryId: string,
    direction: number
): void {
    const list: FoodItem[] | undefined = appState.dailyLogs?.[dateKey]?.meals?.[meal];
    if (!Array.isArray(list)) return;
    const idx: number = list.findIndex((f: FoodItem): boolean => f.id === entryId);
    if (idx < 0) return;

    const current: FoodItem = list[idx];
    const curAmt: number = Number(current.servingSize) || 1;
    const unit: string = String(current.servingUnit || 'g').toLowerCase();
    let step: number;
    if (unit === 'g' || unit === 'ml') {
        step = curAmt >= 100 ? 25 : curAmt >= 30 ? 10 : 5;
    } else if (unit === 'oz' || unit === 'fl oz') {
        step = 0.5;
    } else {
        step = curAmt >= 2 ? 0.5 : 0.25;
    }
    const nextAmt: number = Math.round(Math.max(step * 0.5, curAmt + direction * step) * 100) / 100;
    if (nextAmt <= 0 || nextAmt === curAmt) return;

    try {
        const scaled: FoodItem = scaleFoodPortion(current, nextAmt);
        list[idx] = {
            ...scaled,
            id: current.id,
            timestamp: current.timestamp,
            loggedAt: current.loggedAt
        };
        saveStateToLocalStorage();
        renderAll();
    } catch (_e) {
        // Ignore out-of-bounds step
    }
}

// ============================================================================
// 3. Offline Natural-Language Quick-Logger & Global ⌘K Omnibox
// ============================================================================

let activeNlpMealOverride: MealSlot | null = null;
let omniboxSelectedIndex = 0;
let omniboxCurrentFoods: FoodItem[] = [];
let omniboxMatchedMeals: SavedMeal[] = [];
let omniboxLastParsed: NaturalMealParseOutput | null = null;

const NATURAL_MEAL_UNIT_PATTERN: string =
    '(?:g|gms?|grams?|kg|kgs?|kilograms?|oz|ounces?|lbs?|pounds?|ml|mls?|millilit(?:er|re)s?|l|lit(?:er|re)s?|fl\\.?\\s*oz|fluid\\s+ounces?|tbsp|tbsps?|tbs|tablespoons?|tsp|tsps?|teaspoons?|cups?|scoops?|slices?|servings?|pcs?|pieces?|cans?|tins?|bottles?|packs?|packets?|box(?:es)?|tubs?|jars?|cartons?|trays?|sticks?|bars?|squares?|cubes?|biscuits?|cookies?|rusks?|cloves?|katoris?|vatis?|bowls?|bowlfuls?|plates?|thalis?|glass(?:es)?|mugs?|pints?|pots?|bags?|ladles?|karchh?is?|skewers?|rolls?|patt(?:y|ies)|rotis?|chapat(?:i|is|ti|tis)|phulkas?|parathas?|parottas?|porottas?|pathiris?|orottis?|kutt(?:y|ies)|adas?|naans?|kulchas?|pooris?|puris?|bhatur(?:a|as|e)|theplas?|bhakris?|luchis?|appams?|idl(?:i|is|y|ys)|dosas?|dosais?|vadas?|uttapams?|samosas?|kachoris?|pakoras?|bajjis?|bondas?|puffs?|cutlets?|dhoklas?|tikkis?|chillas?|papads?|pappadams?|poppadoms?|ladoos?|laddus?|jalebis?|gulab\\s+jamuns?|jamuns?|rasgullas?|momos?|dumplings?|gyozas?|baos?|buns?|onigiris?|sushis?|wontons?|tacos?|burritos?|quesadillas?|tamales?|empanadas?|arepas?|pupusas?|enchiladas?|churros?|croissants?|pretzels?|pierogis?|pancakes?|crepes?|bagels?|muffins?|scones?|crumpets?|teacakes?|farls?|baps?|butt(?:y|ies)|sarnies?|past(?:y|ies)|bakes?|pies?|rashers?|chipolatas?|roasties?|puddings?|fingers?|oatcakes?|tarts?|wedges?|crackers?|falafels?|pitas?|tortillas?|wraps?|kebabs?|kabobs?|kababs?|plantains?|eggs?)';

const NATURAL_MEAL_QTY_UNIT_RE: RegExp = new RegExp(
    `(?:^|[\\s(])(?:(?:\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d+[½¼¾⅓⅔⅛⅜⅝⅞]|\\d+(?:\\.\\d+)?|[½¼¾⅓⅔⅛⅜⅝⅞])\\s*|(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|dozen|couple|half|quarter)\\s+)${NATURAL_MEAL_UNIT_PATTERN}\\b`,
    'i'
);

const NATURAL_MEAL_VESSEL_OF_RE: RegExp =
    /^(?:cups?|scoops?|slices?|servings?|tbsp|tsp|tablespoons?|teaspoons?|bottles?|cans?|tins?|packs?|packets?|box(?:es)?|tubs?|jars?|cartons?|trays?|katoris?|vatis?|bowls?|plates?|thalis?|glass(?:es)?|mugs?|pints?|pots?|bags?|ladles?|karchh?is?)\s+of\s+\S/i;

const NATURAL_MEAL_COMPOUND_DISH_RE: RegExp =
    /\b(?:hot\s+and\s+sour(?:\s+soup)?|(?:jamaican\s+)?rice\s+and\s+peas|bangers\s+and\s+mash|(?:british\s+)?sausages\s+and\s+mash|beef\s+and\s+broccoli(?:\s+stir[\s-]?fry)?|(?:thai\s+)?green\s+curry\s+with\s+chicken|chicken\s+satay\s+with\s+peanut\s+sauce|steak\s+and\s+ale(?:\s+pie)?|steak\s+and\s+kidney(?:\s+pie)?|chicken\s+and\s+mushroom(?:\s+pie)?|chicken\s+and\s+leek(?:\s+pie)?|fish\s+and\s+chips|bubble\s+and\s+squeak|haggis[\s,]+neeps\s+and\s+tatties|toad\s+in\s+the\s+hole|beans\s+on\s+toast|cheese\s+on\s+toast|pigs\s+in\s+blankets|liver\s+and\s+bacon|bread\s+and\s+butter\s+pudding|gammon[\s,]+egg\s+and\s+pineapple|beef\s+stew\s+and\s+dumplings|dippy\s+egg\s+and\s+soldiers|cheese\s+and\s+pickle|cheese\s+and\s+onion|salt\s+and\s+vinegar|sage\s+and\s+onion(?:\s+stuffing)?|dandelion\s+and\s+burdock|poppadom\s+and\s+mango\s+chutney|mac(?:aroni)?\s+and\s+cheese|sweet\s+and\s+sour|peanut\s+butter\s+and\s+jelly|cookies\s+and\s+cream)\b/gi;

function shouldTreatAsNaturalMeal(raw: string): boolean {
    const s: string = String(raw || '').trim();
    if (!s || !/\p{L}/u.test(s)) return false;
    // Mask known single-dish compound "and"/"with" names before conjunction check
    const masked: string = s.replace(NATURAL_MEAL_COMPOUND_DISH_RE, 'dish');
    // Multi-item separators, explicit conjunctions, or meal-slot phrases with food context
    if (/[,;+\n]|\S\s+(?:and|with)\s+\S|\S\s+for\s+(?:breakfast|lunch|dinner|snacks?)\b|\bfor\s+(?:breakfast|lunch|dinner|snacks?)[\s:,-]+\S/i.test(masked)) {
        return true;
    }
    // Leading numeric, fraction, Unicode fraction, or word quantity ("2 rotis", "1/2 avocado", "1½ bowls dal", "a banana")
    if (/^(?:\d+(?:\.\d+)?|\d+\/\d+|\d+\s+\d+\/\d+|\d+[½¼¾⅓⅔⅛⅜⅝⅞]|[½¼¾⅓⅔⅛⅜⅝⅞]|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|dozen|couple|half|quarter|a|an)\s+\S/i.test(s)) {
        return true;
    }
    // Leading, attached, or mid-string quantified unit / countable Indian & global food noun ("dal 1 katori", "1katori dal", "had 2 rotis", "paneer 100g")
    if (NATURAL_MEAL_QTY_UNIT_RE.test(s)) return true;
    // Implicit single vessel ("katori of dal", "bowl of ramen", "plate of biryani")
    if (NATURAL_MEAL_VESSEL_OF_RE.test(s)) return true;
    return false;
}

function resolveNlpTargetMeal(parsed: NaturalMealParseOutput | null): MealSlot {
    if (activeNlpMealOverride && MEAL_KEYS.includes(activeNlpMealOverride)) {
        return activeNlpMealOverride;
    }
    if (parsed?.mealOverride && MEAL_KEYS.includes(parsed.mealOverride)) {
        return parsed.mealOverride;
    }
    return guessMealForNow();
}

function setNlpTargetMeal(meal: MealSlot): void {
    activeNlpMealOverride = meal;
    const inputEl: any = domEl('nlp-quick-input');
    if (inputEl && inputEl.value) {
        previewNaturalQuickLog(String(inputEl.value));
    }
    const omniEl: any = domEl('omnibox-input');
    if (omniEl && omniEl.value && isOverlayOpen('modal-omnibox')) {
        onOmniboxInput(String(omniEl.value));
    }
}

function renderNlpPreviewMarkup(parsed: NaturalMealParseOutput, source: 'inline' | 'omnibox'): string {
    const matchedItems: NaturalMealParsedItem[] = (parsed.items || []).filter(
        (it: NaturalMealParsedItem): boolean => Boolean(it.matched && it.food)
    );
    if (matchedItems.length === 0) return '';

    const meal: MealSlot = resolveNlpTargetMeal(parsed);
    const mealButtons: string = MEAL_KEYS.map(
        (m: MealSlot): string =>
            `<button type="button" class="chip ${m === meal ? 'is-active' : ''}" onclick="setNlpTargetMeal('${m}')">${MEAL_LABELS[m]}</button>`
    ).join('');

    const rowsHtml: string = (parsed.items || [])
        .map((it: NaturalMealParsedItem): string => {
            if (!it.matched || !it.food) {
                return `<div class="nlp-tray-item muted"><span>No offline match for "${escapeHTML(it.clause)}"</span></div>`;
            }
            const f: FoodItem = it.food;
            return `<div class="nlp-tray-item">
                <div class="min-w-0 flex-1">
                    <b>${escapeHTML(f.name)}</b>
                    <span class="small muted"> · ${escapeHTML(it.unitLabel || `${formatAmount(f.servingSize)} ${f.servingUnit}`)}</span>
                </div>
                <span class="small num muted">${Math.round(f.protein)}P · ${Math.round(f.carbs)}C · ${Math.round(f.fats)}F · <b style="color:var(--text)">${Math.round(f.calories)} kcal</b></span>
            </div>`;
        })
        .join('');

    const submitFn: string =
        source === 'omnibox' ? 'submitOmniboxNaturalMeal()' : 'submitNaturalQuickLog()';

    return `
        <div class="nlp-tray-head">
            <span class="tiny uppercase muted" style="letter-spacing:.06em;font-weight:600">Instant Offline Parse · ${matchedItems.length} item${matchedItems.length === 1 ? '' : 's'}</span>
            <div class="flex items-center gap-1">${mealButtons}</div>
        </div>
        <div class="nlp-tray-list">${rowsHtml}</div>
        <div class="nlp-tray-foot">
            <span class="small num">Total: <b>${parsed.totals.calories} kcal</b> · ${parsed.totals.protein}g P · ${parsed.totals.carbs}g C · ${parsed.totals.fats}g F · ${parsed.totals.fiber}g Fib</span>
            <button type="button" class="btn btn-primary btn-sm" onclick="${submitFn}">Log to ${MEAL_LABELS[meal]} ↵</button>
        </div>
    `;
}

let inlineAutocompleteFoods: FoodItem[] = [];

function quickLogInlineAutocomplete(index: number): void {
    const food: FoodItem | undefined = inlineAutocompleteFoods[index];
    if (!food) return;
    const meal: MealSlot = resolveNlpTargetMeal(null);
    quickLogFood(food, meal);
    const inputEl: any = domEl('nlp-quick-input');
    const tray: any = domEl('nlp-preview-tray');
    const submitBtn: any = domEl('nlp-quick-submit');
    if (inputEl) inputEl.value = '';
    if (tray) {
        tray.innerHTML = '';
        tray.classList.add('hidden');
    }
    if (submitBtn) submitBtn.classList.add('hidden');
    inlineAutocompleteFoods = [];
    activeNlpMealOverride = null;
}

function reviewInlineAutocomplete(index: number): void {
    const food: FoodItem | undefined = inlineAutocompleteFoods[index];
    if (!food) return;
    const meal: MealSlot = resolveNlpTargetMeal(null);
    const tray: any = domEl('nlp-preview-tray');
    if (tray) tray.classList.add('hidden');
    openFoodReview(food, { meal });
}

function renderInlineAutocompleteMarkup(text: string, hits: FoodItem[]): string {
    const meal: MealSlot = resolveNlpTargetMeal(null);
    const mealButtons: string = MEAL_KEYS.map(
        (m: MealSlot): string =>
            `<button type="button" class="chip ${m === meal ? 'is-active' : ''}" onclick="setNlpTargetMeal('${m}')">${MEAL_LABELS[m]}</button>`
    ).join('');

    const rowsHtml: string = hits
        .map((f: FoodItem, idx: number): string => {
            const isFav: boolean = typeof isFavoriteFood === 'function' && isFavoriteFood(f);
            const freqCount: number =
                typeof getFoodFrequencyCount === 'function' ? getFoodFrequencyCount(f) : 0;
            const badge: string = isFav
                ? '<span class="ac-badge is-fav">Favorite</span>'
                : freqCount >= 2
                  ? `<span class="ac-badge">×${freqCount}</span>`
                  : '';
            const portion: string = `${formatAmount(f.servingSize)} ${f.servingUnit || 'g'}`;
            return `<div class="nlp-tray-item ac-row" onclick="reviewInlineAutocomplete(${idx})">
                <div class="min-w-0 flex-1">
                    <div class="ac-name-row"><b>${escapeHTML(f.name)}</b>${badge}</div>
                    <span class="tiny muted">${escapeHTML(portion)} · ${Math.round(f.protein)}P · ${Math.round(f.carbs)}C · ${Math.round(f.fats)}F · <b style="color:var(--text)">${Math.round(f.calories)} kcal</b></span>
                </div>
                <button type="button" class="btn btn-soft btn-sm ac-add-btn" onclick="event.stopPropagation(); quickLogInlineAutocomplete(${idx})" aria-label="Log ${escapeHTML(f.name)}">+ Add</button>
            </div>`;
        })
        .join('');

    return `
        <div class="nlp-tray-head">
            <span class="tiny uppercase muted" style="letter-spacing:.06em;font-weight:600">Instant matches · tap to edit or + Add</span>
            <div class="flex items-center gap-1">${mealButtons}</div>
        </div>
        <div class="nlp-tray-list">${rowsHtml}</div>
        <div class="nlp-tray-foot">
            <span class="tiny muted">Tip: type quantities like "2 eggs, 80g oats" to log multiple items at once</span>
            <button type="button" class="btn btn-ghost btn-sm" onclick="openSearchWithPrefill()">Full search →</button>
        </div>
    `;
}

function previewNaturalQuickLog(rawValue: string): void {
    const tray: any = domEl('nlp-preview-tray');
    const submitBtn: any = domEl('nlp-quick-submit');
    const text: string = String(rawValue || '').trim();

    if (!text) {
        activeNlpMealOverride = null;
        inlineAutocompleteFoods = [];
        if (tray) {
            tray.innerHTML = '';
            tray.classList.add('hidden');
        }
        if (submitBtn) submitBtn.classList.add('hidden');
        return;
    }

    // For partial/single-term food searches without explicit quantities, show intelligent instant autocomplete
    if (!shouldTreatAsNaturalMeal(text) && text.length >= 2 && typeof localFuzzyMatches === 'function') {
        const rawHits: FoodItem[] = localFuzzyMatches(text) || [];
        const ranked: FoodItem[] = rawHits
            .slice()
            .sort((a: FoodItem, b: FoodItem): number => {
                const fa: number = typeof isFavoriteFood === 'function' && isFavoriteFood(a) ? 1 : 0;
                const fb: number = typeof isFavoriteFood === 'function' && isFavoriteFood(b) ? 1 : 0;
                if (fb !== fa) return fb - fa;
                const ca: number = typeof getFoodFrequencyCount === 'function' ? getFoodFrequencyCount(a) : 0;
                const cb: number = typeof getFoodFrequencyCount === 'function' ? getFoodFrequencyCount(b) : 0;
                if (cb !== ca) return cb - ca;
                return 0;
            })
            .slice(0, 5);
        if (ranked.length > 0) {
            inlineAutocompleteFoods = ranked;
            if (tray) {
                tray.innerHTML = renderInlineAutocompleteMarkup(text, ranked);
                tray.classList.remove('hidden');
            }
            if (submitBtn) {
                submitBtn.innerText = 'Log 1';
                submitBtn.classList.remove('hidden');
            }
            return;
        }
    }

    inlineAutocompleteFoods = [];
    const parsed: NaturalMealParseOutput = parseNaturalMeal(text);
    const matchedCount: number = (parsed.items || []).filter(
        (it: NaturalMealParsedItem): boolean => Boolean(it.matched && it.food)
    ).length;

    if (matchedCount === 0) {
        if (tray) {
            tray.innerHTML = `<div class="nlp-tray-foot"><span class="small muted">Press Enter to search full database for "${escapeHTML(text)}"</span><button type="button" class="btn btn-soft btn-sm" onclick="openSearchWithPrefill()">Search all →</button></div>`;
            tray.classList.remove('hidden');
        }
        if (submitBtn) submitBtn.classList.add('hidden');
        return;
    }

    if (tray) {
        tray.innerHTML = renderNlpPreviewMarkup(parsed, 'inline');
        tray.classList.remove('hidden');
    }
    if (submitBtn) {
        submitBtn.innerText = `Log ${matchedCount}`;
        submitBtn.classList.remove('hidden');
    }
}

function openSearchWithPrefill(queryOverride?: string): void {
    const q: string =
        queryOverride !== undefined
            ? queryOverride
            : String(domEl('nlp-quick-input')?.value || '').trim();
    const tray: any = domEl('nlp-preview-tray');
    if (tray) tray.classList.add('hidden');
    openFoodSearchModal(guessMealForNow());
    const searchInput: any = domEl('food-search-input');
    if (searchInput && q) {
        searchInput.value = q;
        void triggerMainSearch();
    }
}

function logParsedMealOutput(parsed: NaturalMealParseOutput, targetMeal: MealSlot): number {
    const matched: FoodItem[] = (parsed.items || [])
        .filter((it: NaturalMealParsedItem): boolean => Boolean(it.matched && it.food))
        .map((it: NaturalMealParsedItem): FoodItem => it.food!);
    if (matched.length === 0) return 0;

    const addedIds: string[] = [];
    matched.forEach((food: FoodItem): void => {
        const logged: FoodItem = logFood(food, targetMeal, { silent: true });
        if (logged.id) addedIds.push(logged.id);
    });
    const addedDate: string = appState.currentDate;
    showToast(
        `Logged ${matched.length} item${matched.length === 1 ? '' : 's'} (${parsed.totals.calories} kcal) to ${MEAL_LABELS[targetMeal]}`,
        false,
        {
            label: 'Undo',
            onClick: (): void => {
                addedIds.forEach((id: string): void => removeFood(id, targetMeal, addedDate));
            }
        }
    );
    return matched.length;
}

function submitNaturalQuickLog(): void {
    const inputEl: any = domEl('nlp-quick-input');
    const text: string = String(inputEl?.value || '').trim();
    if (!text) {
        openFoodSearchModal(guessMealForNow());
        return;
    }

    if (inlineAutocompleteFoods.length > 0 && !shouldTreatAsNaturalMeal(text)) {
        quickLogInlineAutocomplete(0);
        return;
    }

    const parsed: NaturalMealParseOutput = parseNaturalMeal(text);
    const meal: MealSlot = resolveNlpTargetMeal(parsed);
    const count: number = logParsedMealOutput(parsed, meal);
    if (count > 0) {
        if (inputEl) inputEl.value = '';
        activeNlpMealOverride = null;
        previewNaturalQuickLog('');
    } else {
        openSearchWithPrefill(text);
    }
}

function openOmniboxModal(): void {
    activeNlpMealOverride = null;
    omniboxSelectedIndex = 0;
    omniboxMatchedMeals = [];
    showOverlay('modal-omnibox');
    const inputEl: any = domEl('omnibox-input');
    if (inputEl) {
        inputEl.value = '';
        onOmniboxInput('');
        setTimeout((): void => inputEl?.focus?.(), 20);
    }
}

function closeOmniboxModal(): void {
    hideOverlay('modal-omnibox');
    omniboxLastParsed = null;
    omniboxMatchedMeals = [];
}

function submitOmniboxNaturalMeal(): void {
    if (!omniboxLastParsed) return;
    const meal: MealSlot = resolveNlpTargetMeal(omniboxLastParsed);
    const count: number = logParsedMealOutput(omniboxLastParsed, meal);
    if (count > 0) {
        closeOmniboxModal();
    }
}

function onOmniboxInput(rawValue: string): void {
    const text: string = String(rawValue || '').trim();
    const nlpBox: any = domEl('omnibox-nlp-preview');
    const resBox: any = domEl('omnibox-results');
    if (!resBox) return;

    if (!text) {
        omniboxLastParsed = null;
        omniboxMatchedMeals = [];
        if (nlpBox) {
            nlpBox.innerHTML = '';
            nlpBox.classList.add('hidden');
        }
        const usuals: FoodItem[] =
            typeof getMostUsualFoods === 'function'
                ? getMostUsualFoods(6).map((u: UsualFoodEntry): FoodItem => u.food)
                : getRecentFoods(6);
        omniboxCurrentFoods = usuals.length ? usuals : localFoodDatabase.slice(0, 6);
        omniboxSelectedIndex = 0;
        renderOmniboxResultsList(text);
        return;
    }

    // Always run fast Rust NLP parse if it looks like a natural meal or matches cleanly
    const parsed: NaturalMealParseOutput = parseNaturalMeal(text);
    const matchedCount: number = (parsed.items || []).filter(
        (it: NaturalMealParsedItem): boolean => Boolean(it.matched && it.food)
    ).length;

    if (nlpBox && matchedCount > 0 && shouldTreatAsNaturalMeal(text)) {
        omniboxLastParsed = parsed;
        nlpBox.innerHTML = renderNlpPreviewMarkup(parsed, 'omnibox');
        nlpBox.classList.remove('hidden');
    } else if (nlpBox) {
        omniboxLastParsed = matchedCount > 0 ? parsed : null;
        nlpBox.innerHTML = '';
        nlpBox.classList.add('hidden');
    }

    const unified = searchLocalUnified(text);
    omniboxCurrentFoods = unified.foods.slice(0, 8);
    omniboxMatchedMeals = unified.meals;
    omniboxSelectedIndex = 0;
    renderOmniboxResultsList(text, omniboxMatchedMeals);
}

function renderOmniboxResultsList(query: string, matchedMeals: SavedMeal[] = []): void {
    const resBox: any = domEl('omnibox-results');
    if (!resBox) return;
    resBox.innerHTML = '';

    const mealSlot: MealSlot = resolveNlpTargetMeal(omniboxLastParsed);

    // Quick Navigation / Action commands when query is empty or matches command keywords
    if (!query) {
        const isAndroid: boolean = typeof isNativeAndroid === 'function' && isNativeAndroid();
        const healthCmdLabel: string = isAndroid
            ? 'Health Connect Hub (Google, Samsung Health, Fitbit &amp; Wear OS)'
            : 'Apple Health Hub (Auto-Sync URL, file import &amp; write-back)';
        const healthCmdBadge: string = isAndroid ? 'Health Connect →' : 'Apple Health →';
        const actionsHtml = `
            <div class="omnibox-section-lbl tiny muted" style="padding:6px 12px">Quick actions</div>
            <button type="button" class="omnibox-item" onclick="closeOmniboxModal(); openHealthSync('guide')">
                <span>${healthCmdLabel}</span>
                <span class="tiny muted">${healthCmdBadge}</span>
            </button>
            <button type="button" class="omnibox-item" onclick="closeOmniboxModal(); openMealPlannerModal()">
                <span>Meal Plan &amp; Day Templates (save or apply full-day meals)</span>
                <span class="tiny muted">Meal Plan →</span>
            </button>
            <button type="button" class="omnibox-item" onclick="closeOmniboxModal(); openGroceryListModal()">
                <span>Smart Grocery List (auto-grouped by supermarket aisle)</span>
                <span class="tiny muted">Groceries →</span>
            </button>
            <button type="button" class="omnibox-item" onclick="closeOmniboxModal(); openRecurringModal()">
                <span>Manage daily recurring items &amp; vitamins (auto-log)</span>
                <span class="tiny muted">Daily routine →</span>
            </button>
            <button type="button" class="omnibox-item" onclick="closeOmniboxModal(); openRecipeBuilderModal()">
                <span>Build a batch recipe (servings &amp; cooked pot weight)</span>
                <span class="tiny muted">Recipes →</span>
            </button>
            <button type="button" class="omnibox-item" onclick="closeOmniboxModal(); switchTab('nutrition'); toggleMacroSolver(true)">
                <span>Solve remaining macros ("What fits my targets?")</span>
                <span class="tiny muted">Solver →</span>
            </button>
        `;
        const wrap: any = document.createElement('div');
        wrap.innerHTML = actionsHtml;
        resBox.appendChild(wrap);
    }

    matchedMeals.slice(0, 3).forEach((sm: SavedMeal): void => {
        const servs: number = sm.servings && sm.servings > 0 ? sm.servings : 1;
        const totalKcal: number = Math.round(
            (sm.items || []).reduce((s: number, i: FoodItem) => s + (Number(i.calories) || 0), 0) / servs
        );
        const btn: any = document.createElement('button');
        btn.type = 'button';
        btn.className = 'omnibox-item';
        btn.innerHTML = `
            <div class="min-w-0 flex-1 text-left">
                <b>${escapeHTML(sm.name)}</b>
                <span class="tiny muted"> · Recipe (1 of ${servs} srv)</span>
            </div>
            <span class="small num">${totalKcal} kcal · + ${MEAL_LABELS[mealSlot]}</span>
        `;
        btn.onclick = (): void => {
            logSavedMeal(sm.id, mealSlot, 1);
            closeOmniboxModal();
        };
        resBox.appendChild(btn);
    });

    omniboxCurrentFoods.forEach((food: FoodItem, idx: number): void => {
        const shown: FoodItem = defaultPortionFood(food);
        const row: any = document.createElement('div');
        row.className = `omnibox-item${idx === omniboxSelectedIndex ? ' is-active' : ''}`;
        row.innerHTML = `
            <button type="button" class="min-w-0 flex-1 text-left" style="background:none;border:0;padding:0;color:inherit;cursor:pointer">
                <b class="truncate">${escapeHTML(food.name)}</b>
                <span class="tiny muted"> · ${escapeHTML(portionDescription(food))}</span>
            </button>
            <div class="flex items-center gap-2">
                <span class="tiny num muted">${Math.round(shown.protein)}P · ${Math.round(shown.carbs)}C · ${Math.round(shown.fats)}F · <b style="color:var(--text)">${Math.round(shown.calories)} kcal</b></span>
                <button type="button" class="chip omnibox-quick-log">+1</button>
            </div>
        `;
        row.onclick = (): void => {
            closeOmniboxModal();
            openFoodReview(food, { meal: mealSlot });
        };
        const quickBtn: any = row.querySelector('.omnibox-quick-log');
        if (quickBtn) {
            quickBtn.onclick = (e: Event): void => {
                e.stopPropagation();
                logFood(shown, mealSlot);
                closeOmniboxModal();
            };
        }
        resBox.appendChild(row);
    });
}

function onOmniboxKeydown(event: KeyboardEvent): void {
    if (event.key === 'ArrowDown') {
        event.preventDefault();
        if (omniboxCurrentFoods.length > 0) {
            omniboxSelectedIndex = (omniboxSelectedIndex + 1) % omniboxCurrentFoods.length;
            renderOmniboxResultsList(String(domEl('omnibox-input')?.value || '').trim(), omniboxMatchedMeals);
        }
    } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        if (omniboxCurrentFoods.length > 0) {
            omniboxSelectedIndex =
                (omniboxSelectedIndex - 1 + omniboxCurrentFoods.length) % omniboxCurrentFoods.length;
            renderOmniboxResultsList(String(domEl('omnibox-input')?.value || '').trim(), omniboxMatchedMeals);
        }
    } else if (event.key === 'Enter') {
        event.preventDefault();
        const raw: string = String(domEl('omnibox-input')?.value || '').trim();
        if (omniboxLastParsed && shouldTreatAsNaturalMeal(raw)) {
            submitOmniboxNaturalMeal();
            return;
        }
        if (omniboxCurrentFoods[omniboxSelectedIndex]) {
            const food: FoodItem = omniboxCurrentFoods[omniboxSelectedIndex];
            const mealSlot: MealSlot = resolveNlpTargetMeal(omniboxLastParsed);
            closeOmniboxModal();
            openFoodReview(food, { meal: mealSlot });
        } else if (raw) {
            closeOmniboxModal();
            openSearchWithPrefill(raw);
        }
    }
}

// ============================================================================
// 4. "What Fits My Macros?" Gap Solver
// ============================================================================

let macroSolverExpanded = false;
let lastMacroSuggestions: MacroFillerSuggestion[] = [];

function toggleMacroSolver(forceOpen?: boolean): void {
    macroSolverExpanded = forceOpen !== undefined ? forceOpen : !macroSolverExpanded;
    const bodyEl: any = domEl('macro-solver-body');
    const toggleBtn: any = domEl('macro-solver-toggle');
    if (bodyEl) bodyEl.classList.toggle('hidden', !macroSolverExpanded);
    if (toggleBtn) {
        toggleBtn.innerText = macroSolverExpanded ? 'Hide' : 'Suggest';
        if (typeof toggleBtn.setAttribute === 'function') {
            toggleBtn.setAttribute('aria-expanded', String(macroSolverExpanded));
        }
    }
    if (macroSolverExpanded) {
        renderMacroSolver();
    }
}

function renderMacroSolver(): void {
    const bodyEl: any = domEl('macro-solver-body');
    const summaryEl: any = domEl('macro-solver-summary');
    const listEl: any = domEl('macro-solver-list');
    if (!bodyEl || !listEl) return;
    if (!macroSolverExpanded) return;

    const dateKey: string = appState.currentDate;
    const totals = dayTotals(dateKey);
    const activeTargets: MacroTargets = activeTargetsForDate(dateKey);
    const goalKcal: number = dayGoal(dateKey);

    const remCalories: number = Math.round(goalKcal - totals.calories);
    const remProtein: number = Math.max(0, Math.round((Number(activeTargets.protein) || 0) - totals.protein));
    const remCarbs: number = Math.max(0, Math.round((Number(activeTargets.carbs) || 0) - totals.carbs));
    const remFats: number = Math.max(0, Math.round((Number(activeTargets.fats) || 0) - totals.fats));
    const remFiber: number = Math.max(0, Math.round((Number(activeTargets.fiber) || 28) - totals.fiber));

    if (summaryEl) {
        summaryEl.innerText =
            remCalories > 60
                ? `Remaining: ${remCalories} kcal · ${remProtein}g P · ${remCarbs}g C · ${remFats}g F`
                : 'Daily calorie target reached.';
    }

    if (remCalories <= 60) {
        listEl.innerHTML = `<p class="small muted">You are within 60 kcal of your target for ${relativeDayLabel(dateKey).toLowerCase()}.</p>`;
        lastMacroSuggestions = [];
        return;
    }

    const extraPool: FoodItem[] = [
        ...(appState.customPacks || []),
        ...getRecentFoods(10)
    ];

    const output: MacroFillerOutput = suggestMacroFillers({
        remCalories,
        remProtein,
        remCarbs,
        remFats,
        remFiber,
        extraFoods: extraPool
    });

    lastMacroSuggestions = output?.suggestions || [];
    listEl.innerHTML = '';

    if (lastMacroSuggestions.length === 0) {
        listEl.innerHTML = `<p class="small muted">No balanced combinations needed for this small gap.</p>`;
        return;
    }

    const targetMeal: MealSlot = guessMealForNow();
    lastMacroSuggestions.forEach((sug: MacroFillerSuggestion, idx: number): void => {
        const card: any = document.createElement('div');
        card.className = 'solver-item';
        const portionsDesc: string = (sug.items || [])
            .map((it: FoodItem): string => `${formatAmount(it.servingSize)}${it.servingUnit} ${it.name}`)
            .join(' + ');
        card.innerHTML = `
            <div class="min-w-0 flex-1">
                <div class="flex items-center gap-2">
                    <b class="small">${escapeHTML(sug.title)}</b>
                    <span class="badge">${sug.matchScore}% fit</span>
                </div>
                <p class="tiny muted mt-0.5">${escapeHTML(portionsDesc)}</p>
                <p class="tiny num mt-1"><b>${sug.calories} kcal</b> · ${Math.round(sug.protein)}g P · ${Math.round(sug.carbs)}g C · ${Math.round(sug.fats)}g F · ${Math.round(sug.fiber)}g Fib</p>
            </div>
            <button type="button" class="btn btn-soft btn-sm solver-log-btn">+ ${MEAL_LABELS[targetMeal]}</button>
        `;
        const btn: any = card.querySelector('.solver-log-btn');
        if (btn) {
            btn.onclick = (): void => logMacroSuggestion(idx, targetMeal);
        }
        listEl.appendChild(card);
    });
}

function logMacroSuggestion(index: number, meal: MealSlot = guessMealForNow()): void {
    const sug: MacroFillerSuggestion | undefined = lastMacroSuggestions[index];
    if (!sug || !Array.isArray(sug.items)) return;
    sug.items.forEach((item: FoodItem): void => {
        logFood(item, meal, { silent: true });
    });
    showToast(`Logged ${sug.title} (${sug.calories} kcal) to ${MEAL_LABELS[meal]}`);
}

// ============================================================================
// 5. Recipes & Meal-Prep Studio (Saved Recipes + Kitchen-Scale Grams + Builder)
// ============================================================================

let recipeDraftItems: FoodItem[] = [];
let recipeStudioMeal: MealSlot = 'lunch';
let recipeStudioTab: 'saved' | 'builder' = 'saved';

function setRecipeStudioTab(tab: 'saved' | 'builder'): void {
    const nextTab: 'saved' | 'builder' = tab === 'builder' ? 'builder' : 'saved';
    recipeStudioTab = nextTab;
    const modal: any = domEl('modal-recipe-builder');
    if (modal) {
        if (modal.dataset) modal.dataset.activeRecipeTab = nextTab;
        if (typeof modal.setAttribute === 'function') modal.setAttribute('data-active-recipe-tab', nextTab);
    }
    const tabsWrap: any = domEl('recipe-studio-tabs');
    if (tabsWrap && typeof tabsWrap.querySelectorAll === 'function') {
        tabsWrap.querySelectorAll('button[data-recipe-tab]').forEach((b: any): void => {
            const on: boolean = b.dataset?.recipeTab === nextTab;
            b.classList.toggle('is-active', on);
            if (typeof b.setAttribute === 'function') b.setAttribute('aria-selected', String(on));
        });
    }
    const scrollEl: any = modal?.querySelector?.('.recipe-studio-scroll');
    if (scrollEl) scrollEl.scrollTop = 0;
}

function startNewRecipeInStudio(): void {
    resetRecipeBuilderForm();
    setRecipeStudioTab('builder');
    domEl('recipe-name')?.focus?.();
}

function setRecipeLogMeal(meal: MealSlot): void {
    if (!MEAL_KEYS.includes(meal)) return;
    recipeStudioMeal = meal;
    const wrap: any = domEl('recipe-saved-meal-pills');
    if (wrap && typeof wrap.querySelectorAll === 'function') {
        wrap.querySelectorAll('button[data-meal]').forEach((b: any): void => {
            const on: boolean = b.dataset?.meal === meal;
            b.classList.toggle('is-active', on);
            if (typeof b.setAttribute === 'function') b.setAttribute('aria-pressed', String(on));
        });
    }
}

function resetRecipeBuilderForm(): void {
    const idEl: any = domEl('recipe-edit-id');
    const titleEl: any = domEl('recipe-builder-title');
    const headingEl: any = domEl('recipe-form-heading');
    const tabLbl: any = domEl('recipe-builder-tab-label');
    const resetBtn: any = domEl('recipe-reset-btn');
    const nameEl: any = domEl('recipe-name');
    const servEl: any = domEl('recipe-servings');
    const cookedEl: any = domEl('recipe-cooked-weight');
    const queryEl: any = domEl('recipe-ing-query');
    const resEl: any = domEl('recipe-ing-results');
    const delBtn: any = domEl('recipe-delete-btn');
    const saveBtn: any = domEl('recipe-save-btn');

    if (idEl) idEl.value = '';
    if (titleEl) titleEl.innerText = 'Recipes & meal prep';
    if (headingEl) headingEl.innerText = 'New batch recipe';
    if (tabLbl) tabLbl.innerText = 'New recipe';
    if (resetBtn) resetBtn.classList.add('hidden');
    if (nameEl) nameEl.value = '';
    if (servEl) servEl.value = '4';
    if (cookedEl) cookedEl.value = '';
    if (queryEl) queryEl.value = '';
    if (resEl) {
        resEl.innerHTML = '';
        resEl.classList.add('hidden');
    }
    if (delBtn) delBtn.classList.add('hidden');
    if (saveBtn) saveBtn.innerHTML = `${svgIcon('floppy-disk')}<span>Save recipe</span>`;
    recipeDraftItems = [];
    renderRecipeBuilder();
}

function renderSavedRecipesInStudio(): void {
    const sectionEl: any = domEl('recipe-saved-section');
    const emptyEl: any = domEl('recipe-saved-empty');
    const countEl: any = domEl('recipe-saved-count');
    const listEl: any = domEl('recipe-saved-list');
    if (!sectionEl || !listEl) return;

    const savedList: SavedMeal[] = Array.isArray(appState.savedMeals) ? appState.savedMeals : [];
    sectionEl.classList.toggle('hidden', savedList.length === 0);
    if (emptyEl) emptyEl.classList.toggle('hidden', savedList.length > 0);
    if (countEl) countEl.innerText = String(savedList.length);
    setRecipeLogMeal(recipeStudioMeal);
    listEl.innerHTML = '';
    if (savedList.length === 0) return;

    savedList.forEach((meal: SavedMeal): void => {
        const srv: number = Math.max(0.25, Number(meal.servings) || 1);
        const totals = (meal.items || []).reduce(
            (acc, it: FoodItem) => {
                acc.kcal += Number(it.calories) || 0;
                acc.p += Number(it.protein) || 0;
                acc.c += Number(it.carbs) || 0;
                acc.f += Number(it.fats) || 0;
                acc.fib += Number(it.fiber) || 0;
                return acc;
            },
            { kcal: 0, p: 0, c: 0, f: 0, fib: 0 }
        );
        const perKcal: number = Math.round(totals.kcal / srv);
        const perP: number = Math.round(totals.p / srv);
        const perC: number = Math.round(totals.c / srv);
        const perF: number = Math.round(totals.f / srv);
        const perFib: number = Math.round(totals.fib / srv);
        const cookedG: number = Number(meal.cookedWeightG) || 0;
        const defaultBowlG: number = cookedG > 0 ? Math.max(1, Math.round(cookedG / srv)) : 0;

        const card: any = document.createElement('div');
        card.className = 'recipe-saved-card';
        const yieldMeta: string =
            cookedG > 0
                ? `${formatAmount(srv)} srv · ${cookedG.toLocaleString('en-US')}g cooked (${defaultBowlG}g/srv)`
                : `${formatAmount(srv)} ${srv === 1 ? 'serving' : 'servings'} · ${(meal.items || []).length} ingredients`;

        const weighRowHtml: string =
            cookedG > 0
                ? `<div class="recipe-weigh-row">
                        <span class="recipe-weigh-lbl">${svgIcon('weight-scale')}<span>Weigh bowl</span></span>
                        <div class="input-unit recipe-weigh-input-wrap">
                            <input type="number" class="input recipe-weigh-input num" min="1" step="5" value="${defaultBowlG}" inputmode="numeric" aria-label="Cooked grams of ${escapeHTML(meal.name)}">
                            <span>g</span>
                        </div>
                        <span class="recipe-weigh-kcal num">${perKcal} kcal</span>
                        <button type="button" class="btn btn-sm recipe-log-grams-btn">Log g</button>
                   </div>`
                : '';

        card.innerHTML = `
            <div class="recipe-saved-top">
                <div class="min-w-0 flex-1">
                    <p class="recipe-saved-name">${escapeHTML(meal.name)}</p>
                    <p class="recipe-saved-meta num">${escapeHTML(yieldMeta)}</p>
                </div>
                <div class="recipe-saved-icon-actions">
                    <button type="button" class="icon-btn recipe-edit-saved-btn" aria-label="Edit ${escapeHTML(meal.name)}" title="Edit recipe">${svgIcon('pen')}</button>
                    <button type="button" class="icon-btn recipe-del-saved-btn" aria-label="Delete ${escapeHTML(meal.name)}" title="Delete recipe">${svgIcon('trash-can')}</button>
                </div>
            </div>
            <div class="recipe-saved-macros num">
                <div class="recipe-saved-kcal"><b>${perKcal}</b><span>kcal / srv</span></div>
                <div class="recipe-saved-pills">
                    <span class="mf-macro-pill is-pro"><b>${perP}g</b> P</span>
                    <span class="mf-macro-pill is-carb"><b>${perC}g</b> C</span>
                    <span class="mf-macro-pill is-fat"><b>${perF}g</b> F</span>
                    ${perFib > 0 ? `<span class="mf-macro-pill is-fib"><b>${perFib}g</b> Fib</span>` : ''}
                </div>
            </div>
            <div class="recipe-saved-cta-row">
                <button type="button" class="btn btn-soft btn-sm recipe-fit-pro-btn" title="Auto-scale servings to fit remaining protein">${svgIcon('bullseye')}<span>Fit protein</span></button>
                <button type="button" class="btn btn-primary btn-sm recipe-log-srv-btn">${svgIcon('plus')}<span>Log 1 srv</span></button>
            </div>
            ${weighRowHtml}
        `;

        const fitProBtn: any = card.querySelector('.recipe-fit-pro-btn');
        if (fitProBtn) {
            fitProBtn.onclick = (): void => {
                if (typeof autoScaleRecipePortion === 'function') {
                    autoScaleRecipePortion(meal.id, 'protein', recipeStudioMeal);
                }
            };
        }

        const logSrvBtn: any = card.querySelector('.recipe-log-srv-btn');
        if (logSrvBtn) {
            logSrvBtn.onclick = (): void => {
                logSavedMeal(meal.id, recipeStudioMeal, 1);
                closeRecipeBuilderModal();
            };
        }

        const editBtn: any = card.querySelector('.recipe-edit-saved-btn');
        if (editBtn) {
            editBtn.onclick = (): void => {
                openRecipeBuilderModal(meal.id);
            };
        }

        const delBtn: any = card.querySelector('.recipe-del-saved-btn');
        if (delBtn) {
            delBtn.onclick = (): void => {
                deleteSavedMeal(meal.id);
                if (String(domEl('recipe-edit-id')?.value || '') === meal.id) {
                    resetRecipeBuilderForm();
                }
                renderSavedRecipesInStudio();
            };
        }

        if (cookedG > 0) {
            const gramsInput: any = card.querySelector('.recipe-weigh-input');
            const gramsKcal: any = card.querySelector('.recipe-weigh-kcal');
            const logGramsBtn: any = card.querySelector('.recipe-log-grams-btn');
            if (gramsInput && gramsKcal) {
                gramsInput.oninput = (): void => {
                    const g: number = Number(gramsInput.value);
                    const est: number =
                        Number.isFinite(g) && g > 0 ? Math.round((totals.kcal * g) / cookedG) : 0;
                    gramsKcal.innerText = `${Number.isFinite(est) ? est : 0} kcal`;
                };
            }
            if (logGramsBtn && gramsInput) {
                logGramsBtn.onclick = (): void => {
                    const g: number = Number(gramsInput.value);
                    if (!Number.isFinite(g) || !(g > 0)) {
                        showToast('Enter weighed grams greater than 0.', true);
                        return;
                    }
                    logSavedMealByCookedGrams(meal.id, g, recipeStudioMeal);
                    closeRecipeBuilderModal();
                };
            }
        }

        listEl.appendChild(card);
    });
}

function openRecipeBuilderModal(editId?: string): void {
    recipeStudioMeal =
        isOverlayOpen('modal-food-search') && MEAL_KEYS.includes(currentSearchMealSlot)
            ? currentSearchMealSlot
            : guessMealForNow();

    const idEl: any = domEl('recipe-edit-id');
    const titleEl: any = domEl('recipe-builder-title');
    const headingEl: any = domEl('recipe-form-heading');
    const tabLbl: any = domEl('recipe-builder-tab-label');
    const resetBtn: any = domEl('recipe-reset-btn');
    const nameEl: any = domEl('recipe-name');
    const servEl: any = domEl('recipe-servings');
    const cookedEl: any = domEl('recipe-cooked-weight');
    const queryEl: any = domEl('recipe-ing-query');
    const resEl: any = domEl('recipe-ing-results');
    const delBtn: any = domEl('recipe-delete-btn');
    const saveBtn: any = domEl('recipe-save-btn');

    const existing: SavedMeal | undefined = editId
        ? (appState.savedMeals || []).find((m: SavedMeal): boolean => m.id === editId)
        : undefined;

    if (existing) {
        if (idEl) idEl.value = existing.id;
        if (titleEl) titleEl.innerText = 'Edit batch recipe';
        if (headingEl) headingEl.innerText = `Editing: ${existing.name}`;
        if (tabLbl) tabLbl.innerText = 'Edit recipe';
        if (resetBtn) resetBtn.classList.remove('hidden');
        if (nameEl) nameEl.value = existing.name;
        if (servEl) servEl.value = String(existing.servings || 1);
        if (cookedEl) cookedEl.value = existing.cookedWeightG ? String(existing.cookedWeightG) : '';
        recipeDraftItems = (existing.items || []).map((it: FoodItem): FoodItem => ({ ...it }));
        if (delBtn) delBtn.classList.remove('hidden');
        if (saveBtn) saveBtn.innerHTML = `${svgIcon('floppy-disk')}<span>Update recipe</span>`;
    } else {
        if (idEl) idEl.value = '';
        if (titleEl) titleEl.innerText = 'Recipes & meal prep';
        if (headingEl) headingEl.innerText = 'New batch recipe';
        if (tabLbl) tabLbl.innerText = 'New recipe';
        if (resetBtn) resetBtn.classList.add('hidden');
        if (nameEl) nameEl.value = '';
        if (servEl) servEl.value = '4';
        if (cookedEl) cookedEl.value = '';
        recipeDraftItems = [];
        if (delBtn) delBtn.classList.add('hidden');
        if (saveBtn) saveBtn.innerHTML = `${svgIcon('floppy-disk')}<span>Save recipe</span>`;
    }

    if (queryEl) queryEl.value = '';
    if (resEl) {
        resEl.innerHTML = '';
        resEl.classList.add('hidden');
    }

    renderSavedRecipesInStudio();
    renderRecipeBuilder();
    const hasSaved: boolean = Array.isArray(appState.savedMeals) && appState.savedMeals.length > 0;
    setRecipeStudioTab(existing || !hasSaved ? 'builder' : 'saved');
    showOverlay('modal-recipe-builder');
}

function closeRecipeBuilderModal(): void {
    hideOverlay('modal-recipe-builder');
}

function searchRecipeIngredients(rawQuery: string): void {
    const resEl: any = domEl('recipe-ing-results');
    if (!resEl) return;
    const q: string = String(rawQuery || '').trim();
    if (!q) {
        resEl.innerHTML = '';
        resEl.classList.add('hidden');
        return;
    }

    // Also support natural quantity syntax like "400g chicken breast"!
    const parsed: NaturalMealParseOutput = parseNaturalMeal(q);
    const matches: FoodItem[] = searchLocalUnified(q).foods.slice(0, 6);
    resEl.innerHTML = '';

    if (parsed.items?.length === 1 && parsed.items[0].matched && parsed.items[0].food && /\d/.test(q)) {
        const pf: FoodItem = parsed.items[0].food;
        const opt: any = document.createElement('button');
        opt.type = 'button';
        opt.className = 'recipe-ing-opt is-parsed';
        opt.innerHTML = `${foodIconHtml(pf, 'xs')}<span class="min-w-0 flex-1 truncate"><b>${escapeHTML(pf.name)}</b> <small class="muted">(${formatAmount(pf.servingSize)} ${escapeHTML(pf.servingUnit)})</small></span><span class="recipe-ing-opt-right num"><span>${Math.round(pf.calories)} kcal</span><span class="recipe-opt-plus" aria-hidden="true">${svgIcon('plus')}</span></span>`;
        opt.onclick = (): void => addRecipeIngredient(pf);
        resEl.appendChild(opt);
    }

    matches.forEach((food: FoodItem): void => {
        const shown: FoodItem = defaultPortionFood(food);
        const opt: any = document.createElement('button');
        opt.type = 'button';
        opt.className = 'recipe-ing-opt';
        opt.innerHTML = `${foodIconHtml(food, 'xs')}<span class="min-w-0 flex-1 truncate">${escapeHTML(food.name)} <small class="muted">(${formatAmount(shown.servingSize)} ${escapeHTML(shown.servingUnit)})</small></span><span class="recipe-ing-opt-right num"><span>${Math.round(shown.calories)} kcal</span><span class="recipe-opt-plus" aria-hidden="true">${svgIcon('plus')}</span></span>`;
        opt.onclick = (): void => addRecipeIngredient(shown);
        resEl.appendChild(opt);
    });

    resEl.classList.toggle('hidden', resEl.children.length === 0);
}

function addRecipeIngredient(food: FoodItem): void {
    recipeDraftItems.push({ ...food, id: createDiaryEntryId() });
    const queryEl: any = domEl('recipe-ing-query');
    const resEl: any = domEl('recipe-ing-results');
    if (queryEl) queryEl.value = '';
    if (resEl) {
        resEl.innerHTML = '';
        resEl.classList.add('hidden');
    }
    renderRecipeBuilder();
}

function updateRecipeIngAmount(index: number, rawAmount: string): void {
    const item: FoodItem | undefined = recipeDraftItems[index];
    if (!item) return;
    const amt: number = Number(rawAmount);
    if (!(amt > 0)) return;
    try {
        const scaled: FoodItem = scaleFoodPortion(item, amt);
        recipeDraftItems[index] = { ...scaled, id: item.id };
        const rowEl: any = domEl('recipe-ing-list')?.children?.[index];
        const metaEl: any = rowEl?.querySelector?.('.recipe-ing-meta');
        if (metaEl) {
            metaEl.innerText = `${Math.round(Number(scaled.calories) || 0)} kcal · ${Math.round(Number(scaled.protein) || 0)}P · ${Math.round(Number(scaled.carbs) || 0)}C · ${Math.round(Number(scaled.fats) || 0)}F`;
        }
        updateRecipeMacroSummary();
    } catch (_e) {
        // Ignore transient invalid input
    }
}

function removeRecipeIngredient(index: number): void {
    recipeDraftItems.splice(index, 1);
    renderRecipeBuilder();
}

function renderRecipeBuilder(): void {
    const listEl: any = domEl('recipe-ing-list');
    const countBadge: any = domEl('recipe-ing-count');
    if (countBadge) {
        countBadge.classList?.toggle('hidden', recipeDraftItems.length === 0);
        countBadge.innerText = `${recipeDraftItems.length} ${recipeDraftItems.length === 1 ? 'item' : 'items'}`;
    }
    if (listEl) {
        listEl.innerHTML = '';
        listEl.classList?.toggle('is-empty', recipeDraftItems.length === 0);
        if (recipeDraftItems.length === 0) {
            listEl.innerHTML = `<div class="recipe-ing-empty"><p class="recipe-ing-empty-title">No ingredients added yet</p><p class="recipe-ing-empty-sub">Search above — e.g. "500g ground beef", "rolled oats", or "basmati rice".</p></div>`;
        } else {
            recipeDraftItems.forEach((it: FoodItem, idx: number): void => {
                const row: any = document.createElement('div');
                row.className = 'recipe-ing-row';
                row.innerHTML = `
                    ${foodIconHtml(it, 'xs')}
                    <div class="min-w-0 flex-1">
                        <p class="recipe-ing-name truncate">${escapeHTML(it.name)}</p>
                        <p class="recipe-ing-meta num">${Math.round(Number(it.calories) || 0)} kcal · ${Math.round(Number(it.protein) || 0)}P · ${Math.round(Number(it.carbs) || 0)}C · ${Math.round(Number(it.fats) || 0)}F</p>
                    </div>
                    <div class="recipe-ing-controls">
                        <div class="input-unit recipe-ing-amt-wrap">
                            <input type="number" step="any" min="0.1" value="${Number.isFinite(Number(it.servingSize)) ? Number(it.servingSize) : 0}" class="input num" aria-label="Amount for ${escapeHTML(it.name)}">
                            <span>${escapeHTML(it.servingUnit || 'g')}</span>
                        </div>
                        <button type="button" class="icon-btn recipe-ing-rm" aria-label="Remove ${escapeHTML(it.name)}">${svgIcon('xmark')}</button>
                    </div>
                `;
                const inp: any = row.querySelector('input');
                if (inp) {
                    inp.oninput = (): void => updateRecipeIngAmount(idx, inp.value);
                }
                const del: any = row.querySelector('button');
                if (del) {
                    del.onclick = (): void => removeRecipeIngredient(idx);
                }
                listEl.appendChild(row);
            });
        }
    }
    updateRecipeMacroSummary();
}

function updateRecipeMacroSummary(): void {
    const summaryEl: any = domEl('recipe-macro-summary');
    if (!summaryEl) return;

    const rawServ: number = Number(domEl('recipe-servings')?.value);
    const servings: number = Number.isFinite(rawServ) && rawServ > 0 ? Math.max(0.25, rawServ) : 1;
    const rawCooked: number = Number(domEl('recipe-cooked-weight')?.value);
    const cookedG: number = Number.isFinite(rawCooked) && rawCooked > 0 ? rawCooked : 0;

    const batch = recipeDraftItems.reduce(
        (acc, it: FoodItem) => {
            acc.kcal += Number(it.calories) || 0;
            acc.p += Number(it.protein) || 0;
            acc.c += Number(it.carbs) || 0;
            acc.f += Number(it.fats) || 0;
            acc.fib += Number(it.fiber) || 0;
            return acc;
        },
        { kcal: 0, p: 0, c: 0, f: 0, fib: 0 }
    );

    const perSrvKcal: number = Math.round(batch.kcal / servings);
    const perSrvP: number = Math.round((batch.p / servings) * 10) / 10;
    const perSrvC: number = Math.round((batch.c / servings) * 10) / 10;
    const perSrvF: number = Math.round((batch.f / servings) * 10) / 10;
    const perSrvFib: number = Math.round((batch.fib / servings) * 10) / 10;

    let per100Html = '';
    if (cookedG > 0) {
        const f100: number = 100 / cookedG;
        per100Html = `<p class="recipe-summary-sub num">1 srv = ${Math.round(cookedG / servings)} g · Per 100g cooked: <b>${Math.round(batch.kcal * f100)} kcal</b> (${Math.round(batch.p * f100 * 10) / 10}P · ${Math.round(batch.c * f100 * 10) / 10}C · ${Math.round(batch.f * f100 * 10) / 10}F)</p>`;
    }

    summaryEl.innerHTML = `
        <div class="cf-live-top">
            <div class="min-w-0 flex-1">
                <p class="recipe-summary-kicker">Per serving (1 / ${formatAmount(servings)})</p>
                <p class="cf-live-sub num">${recipeDraftItems.length === 0 ? 'Add ingredients below to calculate' : `Whole batch: ${Math.round(batch.kcal).toLocaleString('en-US')} kcal`}</p>
            </div>
            <div class="cf-live-kcal-wrap">
                <span class="cf-live-kcal num">${perSrvKcal}</span>
                <span class="cf-live-unit">kcal</span>
            </div>
        </div>
        <div class="cf-live-pills num">
            <span class="mf-macro-pill is-pro"><b>${perSrvP}g</b><span>Protein</span></span>
            <span class="mf-macro-pill is-carb"><b>${perSrvC}g</b><span>Carbs</span></span>
            <span class="mf-macro-pill is-fat"><b>${perSrvF}g</b><span>Fat</span></span>
            <span class="mf-macro-pill is-fib"><b>${perSrvFib}g</b><span>Fiber</span></span>
        </div>
        ${per100Html}
    `;
}

function saveRecipeBuilder(): void {
    const name: string = String(domEl('recipe-name')?.value || '').trim();
    if (!name) {
        showToast('Enter a recipe name.', true);
        return;
    }
    if (recipeDraftItems.length === 0) {
        showToast('Add at least one ingredient to save this recipe.', true);
        return;
    }

    const editId: string = String(domEl('recipe-edit-id')?.value || '').trim();
    const rawServ = Number(domEl('recipe-servings')?.value);
    const servings: number = Number.isFinite(rawServ) && rawServ > 0 ? Math.max(0.25, rawServ) : 1;
    const rawCooked = Number(domEl('recipe-cooked-weight')?.value);
    const cookedWeightG: number | undefined = Number.isFinite(rawCooked) && rawCooked > 0 ? Math.round(rawCooked) : undefined;

    if (!Array.isArray(appState.savedMeals)) appState.savedMeals = [];

    if (editId) {
        const idx: number = appState.savedMeals.findIndex((m: SavedMeal): boolean => m.id === editId);
        if (idx >= 0) {
            appState.savedMeals[idx] = {
                ...appState.savedMeals[idx],
                name,
                servings,
                cookedWeightG,
                items: recipeDraftItems.map((it: FoodItem): FoodItem => ({ ...it })),
                updatedAt: Date.now()
            };
        }
    } else {
        appState.savedMeals.push({
            id: 'meal_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
            name,
            servings,
            cookedWeightG,
            items: recipeDraftItems.map((it: FoodItem): FoodItem => ({ ...it })),
            createdAt: Date.now(),
            updatedAt: Date.now()
        });
    }

    saveStateToLocalStorage();
    closeRecipeBuilderModal();
    renderAll();
    if (isOverlayOpen('modal-food-search')) {
        renderOftenLoggedSection(currentSearchMealSlot);
    }
    showToast(`Saved recipe "${name}" (${servings} servings${cookedWeightG ? ` · ${cookedWeightG}g cooked` : ''})`);
}

function deleteRecipeBuilder(): void {
    const editId: string = String(domEl('recipe-edit-id')?.value || '').trim();
    if (!editId) return;
    deleteSavedMeal(editId);
    closeRecipeBuilderModal();
}

function logSavedMealByCookedGrams(mealId: string, cookedGrams: number, meal: MealSlot = guessMealForNow()): void {
    const saved: SavedMeal | undefined = (appState.savedMeals || []).find(
        (m: SavedMeal): boolean => m.id === mealId
    );
    const cw = Number(saved?.cookedWeightG);
    if (!saved || !Number.isFinite(cw) || !(cw > 0) || !Number.isFinite(cookedGrams) || !(cookedGrams > 0)) return;
    const sv = Number(saved.servings);
    const servingsEquivalent: number = (cookedGrams / cw) * (Number.isFinite(sv) && sv > 0 ? sv : 1);
    logSavedMeal(mealId, meal, servingsEquivalent);
}

// ============================================================================
// 6. Multi-Day Micronutrient Completeness Score & Gap Food Advisor (Insights)
// ============================================================================

function renderMicronutrientAdvisor(): void {
    const scoreEl: any = domEl('micro-score-value');
    const subEl: any = domEl('micro-score-sub');
    const titleEl: any = domEl('ins-micro-advisor-title');
    const listEl: any = domEl('micro-gaps-list');
    const barsEl: any = domEl('micro-bars-grid');
    const metEl: any = domEl('micro-met-count');
    const lowEl: any = domEl('micro-low-count');
    const ulEl: any = domEl('micro-ul-count');
    if (!scoreEl || !listEl) return;

    const win =
        typeof activeInsightsWindow === 'function'
            ? activeInsightsWindow()
            : {
                  days: Number(appState.insightsRange) || 7,
                  endKey:
                      appState.currentDate && appState.currentDate <= localDateKey()
                          ? appState.currentDate
                          : localDateKey(),
                  isCustom: false,
                  titlePrefix: `${Number(appState.insightsRange) || 7}-Day`
              };

    const rangeDays: number = win.days;
    if (titleEl) {
        titleEl.innerText =
            win.isCustom
                ? `Vitamins & Minerals (${rangeDays}d)`
                : rangeDays === 1
                  ? "Today's Vitamins & Minerals"
                  : `Vitamins & Minerals (${rangeDays}D)`;
    }
    const endDate: Date = parseLocalDate(win.endKey);

    const sums: Record<string, number> = {};
    micronutrients.forEach((m: MicronutrientDefinition): void => {
        sums[m.id] = 0;
    });
    let loggedDaysCount = 0;

    for (let i = 0; i < rangeDays; i++) {
        const dKey: string = localDateKey(localDayOffset(-i, endDate));
        const totals = dayTotals(dKey);
        if (totals.itemCount <= 0) continue;
        loggedDaysCount++;
        const dayMicros: MicronutrientMap = computeMicrosForDay(dKey);
        micronutrients.forEach((m: MicronutrientDefinition): void => {
            sums[m.id] += Number(dayMicros[m.id]) || 0;
        });
    }

    const updateMicroScoreRing = (pct: number | null): void => {
        const arc: any = domEl('micro-score-ring-arc');
        if (!arc) return;
        const circ = 144.51;
        const clamped = pct === null ? 0 : Math.max(0, Math.min(100, pct));
        const offset = Math.round(circ * (1 - clamped / 100) * 100) / 100;
        if (arc.style) arc.style.strokeDashoffset = String(offset);
        if (typeof arc.setAttribute === 'function') arc.setAttribute('stroke-dashoffset', String(offset));
        if (arc.classList) {
            arc.classList.toggle('is-ok', pct !== null && clamped >= 75);
            arc.classList.toggle('is-mid', pct !== null && clamped >= 50 && clamped < 75);
            arc.classList.toggle('is-low', pct === null || clamped < 50);
        }
    };

    if (loggedDaysCount === 0) {
        scoreEl.innerText = '—';
        updateMicroScoreRing(null);
        if (metEl) metEl.innerText = '0';
        if (lowEl) lowEl.innerText = '0';
        if (ulEl) ulEl.innerText = '0';
        if (barsEl) barsEl.innerHTML = '';
        domEl('micro-bars-toggle')?.classList?.add('hidden');
        domEl('micro-gaps-toggle')?.classList?.add('hidden');
        domEl('micro-gaps-head')?.classList?.add('hidden');
        if (subEl) subEl.innerText = 'Log meals to see your 25-vitamin/mineral density score';
        listEl.innerHTML = `<p class="small muted">Whole-food recommendations will appear here once you log at least one day.</p>`;
        return;
    }

    const avgIntakes: Record<string, number> = {};
    const targetMap: Record<string, number> = {};
    let metCount = 0;
    let lowCount = 0;
    let overUlCount = 0;

    const barRows: MicroBarRow[] = [];

    micronutrients.forEach((m: MicronutrientDefinition): void => {
        const avgVal: number = sums[m.id] / loggedDaysCount;
        const tgtVal: number = Number(appState.targets[m.targetKey]) || 0;
        const ulVal: number | undefined = upperLimits[m.id];
        avgIntakes[m.id] = avgVal;
        targetMap[m.id] = tgtVal;

        const pct: number = tgtVal > 0 ? Math.round((avgVal / tgtVal) * 100) : 0;
        const isOverUl: boolean = Boolean(ulVal && avgVal > ulVal);
        let status: 'ul' | 'low' | 'mid' | 'ok' = 'mid';
        if (isOverUl) {
            status = 'ul';
        } else if (m.id === 'sodium') {
            status = tgtVal > 0 && avgVal > tgtVal ? 'ul' : 'ok';
        } else if (tgtVal > 0 && pct >= 80) {
            status = 'ok';
        } else if (tgtVal > 0 && pct < 70) {
            status = 'low';
        }
        if (tgtVal > 0) {
            if (status === 'ul') overUlCount++;
            else if (status === 'ok') metCount++;
            else if (status === 'low') lowCount++;
            barRows.push({
                id: m.id,
                name: m.name,
                unit: m.unit,
                avg: Math.round(avgVal * 10) / 10,
                target: tgtVal,
                ul: ulVal,
                pct,
                status
            });
        }
    });

    if (metEl) metEl.innerText = String(metCount);
    if (lowEl) lowEl.innerText = String(lowCount);
    if (ulEl) ulEl.innerText = String(overUlCount);

    const priorityRank = (s: 'ul' | 'low' | 'mid' | 'ok'): number =>
        s === 'ul' ? 0 : s === 'low' ? 1 : s === 'mid' ? 2 : 3;
    lastMicroBarRows = barRows
        .slice()
        .sort((a: MicroBarRow, b: MicroBarRow): number => {
            const pa = priorityRank(a.status);
            const pb = priorityRank(b.status);
            if (pa !== pb) return pa - pb;
            return a.pct - b.pct;
        });
    renderMicroBarsSection();

    const advice: MicronutrientGapAdviceOutput = micronutrientGapAdvice({
        avgIntakes,
        targets: targetMap,
        daysCount: loggedDaysCount
    });

    scoreEl.innerText = `${advice.completenessScore}%`;
    updateMicroScoreRing(advice.completenessScore);
    if (subEl) {
        subEl.innerText = `Based on ${loggedDaysCount} logged day${loggedDaysCount === 1 ? '' : 's'} · 25 essential nutrients`;
    }

    lastMicroGapItems = Array.isArray(advice.gaps) ? advice.gaps.slice() : [];
    renderMicroGapsSection();
}

interface MicroBarRow {
    id: string;
    name: string;
    unit: string;
    avg: number;
    target: number;
    ul: number | undefined;
    pct: number;
    status: 'ul' | 'low' | 'mid' | 'ok';
}

const MICRO_BARS_PREVIEW_LIMIT = 6;
const MICRO_GAPS_PREVIEW_LIMIT = 3;
let microBarsExpanded = false;
let microBarsFilter: 'all' | 'ok' | 'low' | 'ul' = 'all';
let microGapsExpanded = false;
let lastMicroBarRows: MicroBarRow[] = [];
let lastMicroGapItems: MicronutrientGapItem[] = [];

function toggleMicroBarsFilter(status: 'ok' | 'low' | 'ul'): void {
    microBarsFilter = microBarsFilter === status ? 'all' : status;
    renderMicroBarsSection();
}

function toggleMicroBarsExpanded(): void {
    microBarsExpanded = !microBarsExpanded;
    renderMicroBarsSection();
}

function toggleMicroGapsExpanded(): void {
    microGapsExpanded = !microGapsExpanded;
    renderMicroGapsSection();
}

function renderMicroBarsSection(): void {
    const barsEl: any = domEl('micro-bars-grid');
    if (!barsEl) return;

    (['ok', 'low', 'ul'] as const).forEach((st): void => {
        const pill: any = domEl(`micro-filter-${st}`);
        if (!pill) return;
        const active: boolean = microBarsFilter === st;
        pill.classList.toggle('is-selected', active);
        if (typeof pill.setAttribute === 'function') {
            pill.setAttribute('aria-pressed', String(active));
        }
    });

    const filtered: MicroBarRow[] =
        microBarsFilter === 'all'
            ? lastMicroBarRows
            : lastMicroBarRows.filter((r: MicroBarRow): boolean => r.status === microBarsFilter);

    const hasMore: boolean = filtered.length > MICRO_BARS_PREVIEW_LIMIT;
    const visible: MicroBarRow[] =
        microBarsExpanded || !hasMore ? filtered : filtered.slice(0, MICRO_BARS_PREVIEW_LIMIT);

    const toggleBtn: any = domEl('micro-bars-toggle');
    if (toggleBtn) {
        toggleBtn.classList.toggle('hidden', !hasMore);
        toggleBtn.classList.toggle('is-expanded', Boolean(hasMore && microBarsExpanded));
        if (typeof toggleBtn.setAttribute === 'function') {
            toggleBtn.setAttribute('aria-expanded', String(Boolean(hasMore && microBarsExpanded)));
        }
        const toggleText: any = domEl('micro-bars-toggle-text');
        if (toggleText) {
            toggleText.innerText = microBarsExpanded
                ? `Show top ${MICRO_BARS_PREVIEW_LIMIT}`
                : `Show all ${filtered.length} vitamins & minerals`;
        }
    }

    if (!visible.length) {
        const label =
            microBarsFilter === 'ul'
                ? 'No nutrients are above the safe daily limit.'
                : microBarsFilter === 'low'
                  ? 'Great job — no vitamins or minerals are running low.'
                  : 'No nutrients match this filter yet.';
        barsEl.innerHTML = `<p class="small muted py-2">${label}</p>`;
        return;
    }

    barsEl.innerHTML = visible
        .map((r: MicroBarRow): string => {
            const fillW: number = Math.min(100, Math.max(2, r.pct));
            const ulNote: string = r.ul ? ` · Limit ${r.ul.toLocaleString('en-US')} ${r.unit}` : '';
            const tip: string = `${r.name} | Avg ${r.avg.toLocaleString('en-US')} / ${r.target.toLocaleString('en-US')} ${r.unit} (${r.pct}% of daily goal${ulNote})`;
            const statusTag: string =
                r.status === 'ul'
                    ? '<span class="mbar-tag is-ul">High</span>'
                    : r.status === 'low'
                      ? `<span class="mbar-tag is-low">${r.pct}%</span>`
                      : r.status === 'mid'
                        ? `<span class="mbar-tag is-mid">${r.pct}%</span>`
                        : `<span class="mbar-tag is-ok">${r.pct}%</span>`;
            return `<div class="micro-bar-cell is-${r.status}" data-tip="${escapeHTML(tip)}">
                <div class="micro-bar-top">
                    <span class="micro-bar-name">${escapeHTML(r.name)}</span>
                    ${statusTag}
                </div>
                <div class="micro-bar-track"><div class="micro-bar-fill" style="width:${fillW}%"></div></div>
                <div class="micro-bar-meta num"><span>${r.avg.toLocaleString('en-US')} / ${r.target.toLocaleString('en-US')} ${escapeHTML(r.unit)}</span>${r.ul ? `<span class="faint">Max ${r.ul.toLocaleString('en-US')}</span>` : ''}</div>
            </div>`;
        })
        .join('');
}

function renderMicroGapsSection(): void {
    const listEl: any = domEl('micro-gaps-list');
    const headEl: any = domEl('micro-gaps-head');
    const toggleBtn: any = domEl('micro-gaps-toggle');
    if (!listEl) return;

    listEl.innerHTML = '';
    if (!lastMicroGapItems.length) {
        if (headEl) headEl.classList.add('hidden');
        if (toggleBtn) toggleBtn.classList.add('hidden');
        listEl.innerHTML = `<p class="small" style="color:var(--brand)">All 25 essential vitamins &amp; minerals are on track (80%+ of daily goals).</p>`;
        return;
    }

    if (headEl) headEl.classList.remove('hidden');
    const hasMore: boolean = lastMicroGapItems.length > MICRO_GAPS_PREVIEW_LIMIT;
    const visible: MicronutrientGapItem[] =
        microGapsExpanded || !hasMore
            ? lastMicroGapItems
            : lastMicroGapItems.slice(0, MICRO_GAPS_PREVIEW_LIMIT);

    if (toggleBtn) {
        toggleBtn.classList.toggle('hidden', !hasMore);
        toggleBtn.classList.toggle('is-expanded', Boolean(hasMore && microGapsExpanded));
        if (typeof toggleBtn.setAttribute === 'function') {
            toggleBtn.setAttribute('aria-expanded', String(Boolean(hasMore && microGapsExpanded)));
        }
        const toggleText: any = domEl('micro-gaps-toggle-text');
        if (toggleText) {
            const hiddenCount: number = Math.max(0, lastMicroGapItems.length - MICRO_GAPS_PREVIEW_LIMIT);
            toggleText.innerText = microGapsExpanded
                ? 'Show fewer nutrient gaps'
                : `Show ${hiddenCount} more nutrient gap${hiddenCount === 1 ? '' : 's'}`;
        }
    }

    visible.forEach((gap: MicronutrientGapItem): void => {
        const row: any = document.createElement('div');
        row.className = 'micro-gap-row';
        const foodChips: string = (gap.topFoods || [])
            .map((tf: MicronutrientGapFood, fIdx: number): string => {
                const boost = `+${Math.round(tf.amount * 10) / 10} ${gap.unit}`;
                return `<button type="button" class="chip gap-food-btn" data-gap="${escapeHTML(gap.id)}" data-idx="${fIdx}" title="Log ${escapeHTML(tf.portionLabel)} ${escapeHTML(tf.name)}">
                    ${foodIconHtml({ name: tf.name } as FoodItem, 'xs')}
                    <span class="gap-food-copy">
                        <span class="gap-food-name">${escapeHTML(tf.name)}</span>
                        <span class="gap-food-sub num">${escapeHTML(tf.portionLabel)} · <b>${escapeHTML(boost)}</b></span>
                    </span>
                    <span class="gap-food-cta" aria-hidden="true">+ Add</span>
                </button>`;
            })
            .join('');

        row.innerHTML = `
            <div class="flex items-center justify-between gap-2">
                <b class="small">${escapeHTML(gap.name)}</b>
                <span class="tiny num muted">${Math.round(gap.avg * 10) / 10} / ${gap.target} ${escapeHTML(gap.unit)} (<b>${gap.pct}%</b>)</span>
            </div>
            <div class="gap-food-stack">${foodChips}</div>
        `;
        const btns: any[] = Array.from(row.querySelectorAll?.('.gap-food-btn') || []);
        btns.forEach((btn: any, idx: number): void => {
            const tf: MicronutrientGapFood | undefined = gap.topFoods[idx];
            if (tf && tf.food) {
                btn.onclick = (): void => {
                    const meal: MealSlot = guessMealForNow();
                    logFood(tf.food, meal);
                };
            }
        });
        listEl.appendChild(row);
    });
}

// ============================================================================
// 7. Body Circumference Tape Log & U.S. Navy Body-Fat % / FFMI / WHtR
// ============================================================================

let measurementsFormOpen = false;

function toggleMeasurementsForm(forceState?: boolean): void {
    measurementsFormOpen = typeof forceState === 'boolean' ? forceState : !measurementsFormOpen;
    const formEl: any = domEl('meas-form-fields');
    const toggleBtn: any = domEl('meas-form-toggle');
    const toggleText: any = domEl('meas-form-toggle-text');
    if (formEl) formEl.classList.toggle('hidden', !measurementsFormOpen);
    if (toggleBtn) {
        toggleBtn.classList.toggle('is-expanded', measurementsFormOpen);
        if (typeof toggleBtn.setAttribute === 'function') {
            toggleBtn.setAttribute('aria-expanded', String(measurementsFormOpen));
        }
    }
    if (toggleText) {
        toggleText.innerText = measurementsFormOpen ? 'Hide measurements' : 'Add measurements';
    }
}

function currentTapeUnit(): 'cm' | 'in' {
    if (appState.bodyProfile?.tapeUnit === 'cm' || appState.bodyProfile?.tapeUnit === 'in') {
        return appState.bodyProfile.tapeUnit;
    }
    return appState.bodyProfile?.unit === 'kg' ? 'cm' : 'in';
}

function switchTapeUnit(nextUnit: 'cm' | 'in'): void {
    const target: 'cm' | 'in' = nextUnit === 'in' ? 'in' : 'cm';
    const prev: 'cm' | 'in' = currentTapeUnit();
    if (prev !== target) {
        ['meas-waist', 'meas-neck', 'meas-hip', 'meas-chest', 'meas-arm'].forEach((id: string): void => {
            const el: any = domEl(id);
            if (!el) return;
            const v: number = parseFloat(String(el.value || ''));
            if (Number.isFinite(v) && v > 0) {
                const converted: number = target === 'in' ? v / 2.54 : v * 2.54;
                el.value = String(Math.round(converted * 10) / 10);
            }
        });
        appState.bodyProfile.tapeUnit = target;
        saveStateToLocalStorage();
    }
    renderBodyMeasurementsCard();
    if (typeof previewNavyBodyFat === 'function') previewNavyBodyFat();
}

function toCmFromTape(val: number, unit: 'cm' | 'in'): number {
    return unit === 'in' ? val * 2.54 : val;
}

function computeNavyFromValues(waistCm: number, neckCm?: number, hipCm?: number): BodyCompositionOutput {
    const profile: BodyProfile = appState.bodyProfile;
    const heightInVal: number =
        profile.heightIn !== undefined && profile.heightIn !== null && Number.isFinite(Number(profile.heightIn))
            ? Number(profile.heightIn)
            : 9;
    const heightCm: number =
        profile.heightCm && profile.heightCm > 0
            ? profile.heightCm
            : ftInToCm(profile.heightFt || 5, heightInVal);
    const weightKg: number = currentWeightKg();
    return computeBodyComposition({
        sex: profile.sex || 'male',
        heightCm,
        waistCm,
        neckCm,
        hipCm,
        weightKg
    });
}

function previewNavyBodyFat(): void {
    const resEl: any = domEl('meas-navy-result');
    if (!resEl) return;
    const unit: 'cm' | 'in' = currentTapeUnit();
    const rawWaist: number = Number(domEl('meas-waist')?.value) || 0;
    const rawNeck: number = Number(domEl('meas-neck')?.value) || 0;
    const rawHip: number = Number(domEl('meas-hip')?.value) || 0;

    if (!(rawWaist > 0)) {
        renderLatestMeasurementSummary(resEl);
        return;
    }

    const out: BodyCompositionOutput = computeNavyFromValues(
        toCmFromTape(rawWaist, unit),
        rawNeck > 0 ? toCmFromTape(rawNeck, unit) : undefined,
        rawHip > 0 ? toCmFromTape(rawHip, unit) : undefined
    );
    resEl.innerHTML = formatBodyCompMarkup(out);
    resEl.classList.remove('hidden');
}

function formatBodyCompMarkup(out: BodyCompositionOutput): string {
    const parts: string[] = [];
    if (out.bodyFatPct !== null && out.bodyFatPct !== undefined) {
        parts.push(`Body fat: <b>${out.bodyFatPct}%</b>${out.bodyFatCategory ? ` (${escapeHTML(out.bodyFatCategory)})` : ''}`);
    }
    if (out.leanMassKg !== null && out.leanMassKg !== undefined) {
        const isKg: boolean = appState.bodyProfile?.unit === 'kg';
        const lbmDisp: string = isKg
            ? `${out.leanMassKg.toFixed(1)} kg`
            : `${(out.leanMassKg * LB_PER_KG).toFixed(1)} lbs`;
        parts.push(`Lean mass: <b>${lbmDisp}</b>`);
    }
    if (out.whtr !== null && out.whtr !== undefined) {
        parts.push(`Waist ratio: <b>${out.whtr}</b>${out.whtrStatus ? ` (${escapeHTML(out.whtrStatus)})` : ''}`);
    }
    return parts.length
        ? `<div class="small num">${parts.join(' · ')}</div>`
        : `<div class="tiny muted">Enter waist &amp; neck${appState.bodyProfile?.sex === 'female' ? ' &amp; hip' : ''} to estimate body fat %.</div>`;
}

function renderLatestMeasurementSummary(resEl: any): void {
    const list: BodyMeasurementRecord[] = appState.measurementHistory || [];
    if (!list.length) {
        resEl.innerHTML = '';
        resEl.classList.add('hidden');
        return;
    }
    const latest: BodyMeasurementRecord = list[list.length - 1];
    if (latest.waist && latest.waist > 0) {
        const out: BodyCompositionOutput = computeNavyFromValues(
            toCmFromTape(latest.waist, latest.unit),
            latest.neck ? toCmFromTape(latest.neck, latest.unit) : undefined,
            latest.hip ? toCmFromTape(latest.hip, latest.unit) : undefined
        );
        resEl.innerHTML = formatBodyCompMarkup(out);
        resEl.classList.remove('hidden');
    }
}

function saveBodyMeasurement(): void {
    const unit: 'cm' | 'in' = currentTapeUnit();
    const dateKey: string = String(domEl('meas-date')?.value || '').trim() || appState.currentDate || localDateKey();
    const waist: number | undefined = Number(domEl('meas-waist')?.value) > 0 ? Number(domEl('meas-waist')?.value) : undefined;
    const neck: number | undefined = Number(domEl('meas-neck')?.value) > 0 ? Number(domEl('meas-neck')?.value) : undefined;
    const hip: number | undefined = Number(domEl('meas-hip')?.value) > 0 ? Number(domEl('meas-hip')?.value) : undefined;
    const chest: number | undefined = Number(domEl('meas-chest')?.value) > 0 ? Number(domEl('meas-chest')?.value) : undefined;
    const arm: number | undefined = Number(domEl('meas-arm')?.value) > 0 ? Number(domEl('meas-arm')?.value) : undefined;

    if (!waist && !neck && !hip && !chest && !arm) {
        showToast('Enter at least one tape measurement.', true);
        return;
    }

    let bodyFatPct: number | null = null;
    let whtr: number | null = null;
    if (waist) {
        const comp: BodyCompositionOutput = computeNavyFromValues(
            toCmFromTape(waist, unit),
            neck ? toCmFromTape(neck, unit) : undefined,
            hip ? toCmFromTape(hip, unit) : undefined
        );
        bodyFatPct = comp.bodyFatPct;
        whtr = comp.whtr;
    }

    if (!Array.isArray(appState.measurementHistory)) appState.measurementHistory = [];
    const rec: BodyMeasurementRecord = {
        date: dateKey,
        unit,
        waist,
        neck,
        hip,
        chest,
        arm,
        bodyFatPct,
        whtr
    };
    const existingIdx: number = appState.measurementHistory.findIndex(
        (m: BodyMeasurementRecord): boolean => m.date === dateKey
    );
    if (existingIdx >= 0) {
        appState.measurementHistory[existingIdx] = rec;
    } else {
        appState.measurementHistory.push(rec);
        appState.measurementHistory.sort((a, b): number => a.date.localeCompare(b.date));
    }

    ['meas-waist', 'meas-neck', 'meas-hip', 'meas-chest', 'meas-arm'].forEach((id: string): void => {
        const elInput: any = domEl(id);
        if (elInput) elInput.value = '';
    });

    saveStateToLocalStorage();
    renderBodyMeasurementsCard();
    toggleMeasurementsForm(false);
    showToast(`Saved tape measurements${bodyFatPct ? ` · Navy BF ${bodyFatPct}%` : ''}`);
}

function deleteBodyMeasurement(dateKey: string): void {
    if (!Array.isArray(appState.measurementHistory)) return;
    appState.measurementHistory = appState.measurementHistory.filter(
        (m: BodyMeasurementRecord): boolean => m.date !== dateKey
    );
    saveStateToLocalStorage();
    renderBodyMeasurementsCard();
}

function renderBodyMeasurementsCard(): void {
    const dateInput: any = domEl('meas-date');
    if (dateInput && !dateInput.value) {
        dateInput.value = appState.currentDate || localDateKey();
    }
    const unit: 'cm' | 'in' = currentTapeUnit();
    if (typeof syncUnitPill === 'function') syncUnitPill('meas-unit-seg', unit);
    if (typeof document !== 'undefined' && typeof document.querySelectorAll === 'function') {
        const labels: any[] = Array.from(document.querySelectorAll('.meas-unit-lbl') || []);
        labels.forEach((lbl: any): void => {
            lbl.innerText = unit;
        });
    }
    const ph: Record<string, string> =
        unit === 'in'
            ? { 'meas-waist': '32', 'meas-neck': '15', 'meas-hip': '38', 'meas-chest': '40', 'meas-arm': '14' }
            : { 'meas-waist': '80', 'meas-neck': '38', 'meas-hip': '96', 'meas-chest': '100', 'meas-arm': '35' };
    Object.keys(ph).forEach((id: string): void => {
        const inp: any = domEl(id);
        if (inp) inp.placeholder = ph[id];
    });

    const resEl: any = domEl('meas-navy-result');
    if (resEl) renderLatestMeasurementSummary(resEl);

    const listEl: any = domEl('meas-history-list');
    if (!listEl) return;
    listEl.innerHTML = '';

    const history: BodyMeasurementRecord[] = (appState.measurementHistory || []).slice().reverse().slice(0, 8);
    history.forEach((rec: BodyMeasurementRecord): void => {
        const row: any = document.createElement('div');
        row.className = 'meas-row';
        const metrics: string[] = [];
        if (rec.waist) metrics.push(`Waist ${rec.waist}${rec.unit}`);
        if (rec.neck) metrics.push(`Neck ${rec.neck}${rec.unit}`);
        if (rec.hip) metrics.push(`Hip ${rec.hip}${rec.unit}`);
        if (rec.chest) metrics.push(`Chest ${rec.chest}${rec.unit}`);
        if (rec.arm) metrics.push(`Arm ${rec.arm}${rec.unit}`);
        if (rec.bodyFatPct) metrics.push(`${rec.bodyFatPct}% body fat`);
        if (rec.whtr) metrics.push(`Waist ratio ${rec.whtr}`);

        row.innerHTML = `
            <div class="min-w-0 flex-1">
                <span class="small font-semibold">${escapeHTML(formatDateShort(rec.date))}</span>
                <span class="tiny num muted"> · ${escapeHTML(metrics.join(' · '))}</span>
            </div>
            <button type="button" class="icon-btn" aria-label="Delete measurement ${escapeHTML(rec.date)}">${svgIcon('trash-can')}</button>
        `;
        const delBtn: any = row.querySelector('button');
        if (delBtn) {
            delBtn.onclick = (): void => deleteBodyMeasurement(rec.date);
        }
        listEl.appendChild(row);
    });
}

// ============================================================================
// 8. Weekly Calorie Bank & Rollover Budget (`renderWeeklyCalorieBank`)
// ============================================================================

const BANK_DOW_SHORT: readonly string[] = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const BANK_DOW_NARROW: readonly string[] = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const BANK_MONTH_SHORT: readonly string[] = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
];

function renderWeeklyCalorieBank(): void {
    const summaryEl: any = domEl('weekly-bank-summary');
    const daysEl: any = domEl('weekly-bank-days');
    const subEl: any = domEl('weekly-bank-sub');
    if (!summaryEl || !daysEl) return;

    const selectedDate: Date = parseLocalDate(appState.currentDate);
    const todayKey: string = localDateKey();
    // Anchor Monday..Sunday week containing selectedDate
    const dow: number = selectedDate.getDay(); // 0=Sun..6=Sat
    const mondayOffset: number = dow === 0 ? -6 : 1 - dow;
    const monday: Date = new Date(selectedDate);
    monday.setDate(selectedDate.getDate() + mondayOffset);

    let weeklyBudget = 0;
    let weeklyLogged = 0;
    let remainingDays = 0;
    let loggedDayCount = 0;
    const weekCells: { d: Date; key: string; goal: number; eaten: number }[] = [];
    let sig = `${todayKey}|${appState.currentDate}`;

    for (let i = 0; i < 7; i++) {
        const d: Date = new Date(monday);
        d.setDate(monday.getDate() + i);
        const key: string = localDateKey(d);
        const goal: number = dayGoal(key) || (Number(appState.targets.calories) || 2000);
        const eaten: number = dayTotals(key).calories;
        weeklyBudget += goal;
        weeklyLogged += eaten;
        if (eaten > 0) loggedDayCount++;
        if (key >= todayKey) remainingDays++;
        sig += `|${key}:${eaten}:${goal}`;
        weekCells.push({ d, key, goal, eaten });
    }

    const curChildren: number = daysEl.children ? daysEl.children.length : -1;
    if (daysEl._mfBankSig === sig && curChildren === 7) {
        return;
    }
    daysEl._mfBankSig = sig;
    daysEl.innerHTML = '';

    const frag: any =
        typeof document !== 'undefined' && typeof document.createDocumentFragment === 'function'
            ? document.createDocumentFragment()
            : null;
    const targetParent: any = frag || daysEl;

    for (let i = 0; i < 7; i++) {
        const { d, key, goal, eaten } = weekCells[i];
        const pct: number = Math.min(100, Math.round((eaten / Math.max(1, goal)) * 100));
        const over: boolean = eaten > goal * 1.05;
        const cell: any = document.createElement('button');
        cell.type = 'button';
        cell.className = `bank-day${key === appState.currentDate ? ' is-selected' : ''}${eaten > 0 ? ' has-log' : ''}${over ? ' is-over' : ''}`;
        if (typeof cell.setAttribute === 'function') {
            const dowShort = BANK_DOW_SHORT[d.getDay()];
            const monShort = BANK_MONTH_SHORT[d.getMonth()];
            cell.setAttribute('aria-label', `${dowShort}, ${monShort} ${d.getDate()}: ${eaten} of ${goal} kcal`);
            cell.setAttribute('title', `${dowShort}: ${eaten.toLocaleString('en-US')} / ${goal.toLocaleString('en-US')} kcal`);
        }
        cell.innerHTML = `<span class="bank-bar-track"><span class="bank-bar-fill" style="height:${pct}%"></span></span><span class="bank-dow">${BANK_DOW_NARROW[d.getDay()]}</span>`;
        cell.onclick = (): void => {
            if (typeof selectDate === 'function') selectDate(key);
        };
        targetParent.appendChild(cell);
    }
    if (frag) daysEl.appendChild(frag);

    const bankLeft: number = Math.round(weeklyBudget - weeklyLogged);
    const fmt = (n: number): string => Math.round(n).toLocaleString('en-US');
    summaryEl.innerText = `${fmt(weeklyLogged)} / ${fmt(weeklyBudget)} kcal`;
    if (subEl) {
        if (loggedDayCount === 0) {
            subEl.innerText = `Mon–Sun budget: ${fmt(weeklyBudget)} kcal (${fmt(weeklyBudget / 7)}/day avg)`;
        } else if (remainingDays > 0 && bankLeft >= 0) {
            const perRemDay: number = Math.round(bankLeft / remainingDays);
            subEl.innerText = `${fmt(bankLeft)} kcal banked · ${fmt(perRemDay)} kcal/day across ${remainingDays} ${remainingDays === 1 ? 'day' : 'days'} left`;
        } else if (bankLeft < 0) {
            subEl.innerText = `${fmt(Math.abs(bankLeft))} kcal over Mon–Sun weekly budget`;
        } else {
            subEl.innerText = `Week finished ${bankLeft >= 0 ? `${fmt(bankLeft)} kcal under` : `${fmt(Math.abs(bankLeft))} kcal over`} budget`;
        }
    }
}

// ============================================================================
// 9. One-Click Sample 16-Day Dataset Loader (`loadSampleWeekDemo`)
// ============================================================================

function loadSampleWeekDemo(): void {
    const todayKey: string = localDateKey();
    appState.onboarded = true;
    if (typeof closeWelcome === 'function') closeWelcome();
    appState.bodyProfile = {
        sex: 'male',
        age: 29,
        heightFt: 5,
        heightIn: 11,
        heightCm: 180,
        heightUnit: 'cm',
        weight: 174.2,
        unit: 'kg',
        tapeUnit: 'cm',
        activityLevel: 'moderate',
        goal: 'recomp',
        dietStyle: 'high_protein'
    };
    appState.goalWeight = 75;
    const gwInp: any = domEl('goal-weight-input');
    if (gwInp) {
        gwInp.value = '';
        if (gwInp.dataset) gwInp.dataset.unit = 'kg';
    }
    appState.targets = {
        ...appState.targets,
        calories: 2350,
        protein: 185,
        carbs: 235,
        fats: 74,
        fiber: 33,
        sugarMax: 58,
        saturatedFatMax: 26,
        water: 3.0
    };
    appState.settings = {
        ...(appState.settings || {}),
        lastCoachingCheckIn: null,
        coachingDismissedFor: null
    };
    appState.weightHistory = [];
    appState.activity = {};
    for (let i = 16; i >= 1; i--) {
        const d: string = localDateKey(localDayOffset(-i));
        const kcal: number = 2240 + ((i % 4) - 1.5) * 85;
        const p: number = 178 + (i % 3) * 8;
        const c: number = 215 + (i % 4) * 12;
        const f: number = Math.max(45, Math.round((kcal - p * 4 - c * 4) / 9));
        const bP = Math.round(p * 0.3), bC = Math.round(c * 0.32), bF = Math.round(f * 0.25), bFib = 9;
        const lP = Math.round(p * 0.38), lC = Math.round(c * 0.36), lF = Math.round(f * 0.35), lFib = 12;
        const dP = Math.round(p * 0.32), dC = Math.round(c * 0.32), dF = Math.round(f * 0.4), dFib = 10;
        const bCal = Math.round(bP * 4 + (bC - bFib) * 4 + bFib * 2 + bF * 9);
        const lCal = Math.round(lP * 4 + (lC - lFib) * 4 + lFib * 2 + lF * 9);
        const dCal = Math.round(dP * 4 + (dC - dFib) * 4 + dFib * 2 + dF * 9);
        appState.dailyLogs[d] = {
            dayType: i % 3 === 0 ? 'rest' : i % 2 === 0 ? 'training' : undefined,
            meals: {
                breakfast: [
                    { id: `demo_b_${i}`, name: 'Greek Yogurt & Oats Bowl', calories: bCal, protein: bP, carbs: bC, fats: bF, fiber: bFib, sugar: 11, saturatedFat: 3, servingSize: 1, servingUnit: 'serving', micros: { calcium: 290, potassium: 540, vitc: 24, magnesium: 95, thiamin: 0.48, riboflavin: 0.62, pantothenic: 2.1, biotin: 16, vitb12: 1.5, phosphorus: 410, zinc: 2.8, manganese: 2.1, iodine: 68, chromium: 14, molybdenum: 48 } }
                ],
                lunch: [
                    { id: `demo_l_${i}`, name: 'Grilled Chicken & Quinoa Bowl', calories: lCal, protein: lP, carbs: lC, fats: lF, fiber: lFib, sugar: 6, saturatedFat: 4, servingSize: 1, servingUnit: 'serving', micros: { iron: 4.9, magnesium: 130, potassium: 980, niacin: 21, vitb6: 1.3, folate: 195, zinc: 4.8, copper: 0.65, phosphorus: 520, vitk: 78, vitc: 48, vite: 4.5, pantothenic: 2.6, thiamin: 0.38, riboflavin: 0.42, sodium: 640 } }
                ],
                dinner: [
                    { id: `demo_d_${i}`, name: 'Wild Salmon, Roasted Potatoes & Greens', calories: dCal, protein: dP, carbs: dC, fats: dF, fiber: dFib, sugar: 5, saturatedFat: 5, servingSize: 1, servingUnit: 'serving', micros: { vita: 680, vitd: 8.5, vitb12: 4.2, selenium: 52, potassium: 1280, folate: 185, vitc: 55, vitk: 92, vite: 5.8, thiamin: 0.45, riboflavin: 0.55, niacin: 13, vitb6: 1.1, iron: 3.4, zinc: 3.1, copper: 0.42, manganese: 0.9, iodine: 52, chromium: 16, sodium: 580 } }
                ],
                snacks: []
            },
            water: 2.75,
            exercise: i % 2 === 0 ? [{ id: `demo_ex_${i}`, name: 'Strength Training', calories: 330, minutes: 55, source: 'manual' }] : []
        };
        const demoHealthSrc: string =
            typeof isNativeAndroid === 'function' && isNativeAndroid() ? 'health-connect' : 'apple-health';
        appState.activity[d] = { steps: 8900 + (i % 5) * 900, caloriesOut: 2610 + (i % 3) * 75, source: demoHealthSrc };
        if (i % 2 === 0) {
            const wKg: number = Number((79.9 - (16 - i) * 0.048 + ((i % 3) - 1) * 0.14).toFixed(1));
            appState.weightHistory.push({ date: d, value: wKg, unit: 'kg', source: i % 4 === 0 ? 'import' : 'manual' });
        }
    }
    const todayDemoHealthSrc: string =
        typeof isNativeAndroid === 'function' && isNativeAndroid() ? 'health-connect' : 'apple-health';
    appState.weightHistory.push({ date: todayKey, value: 79.0, unit: 'kg', source: 'manual' });
    appState.activity[todayKey] = { steps: 7640, bodyFat: 15.6, source: todayDemoHealthSrc };
    appState.measurementHistory = [
        { date: localDateKey(localDayOffset(-14)), waist: 82.8, neck: 38.5, chest: 101.0, arm: 35.8, unit: 'cm', bodyFatPct: 16.5, whtr: 0.46 },
        { date: todayKey, waist: 81.4, neck: 38.5, chest: 101.5, arm: 36.1, unit: 'cm', bodyFatPct: 15.6, whtr: 0.45 }
    ];
    appState.strengthHistory = [
        { date: localDateKey(localDayOffset(-10)), rating: 0, notes: 'Steady bench volume' },
        { date: localDateKey(localDayOffset(-5)), rating: 1, notes: 'Squat +5 lb PR' },
        { date: localDateKey(localDayOffset(-1)), rating: 1, notes: 'Strong overhead press' }
    ];
    appState.dailyLogs[todayKey] = {
        dayType: 'training',
        meals: {
            breakfast: [
                { id: 'demo_tb1', name: 'Rolled Oats (Dry)', calories: 227, protein: 7.9, carbs: 40.6, fats: 3.9, fiber: 6.1, sugar: 0.6, saturatedFat: 0.7, servingSize: 60, servingUnit: 'g', type: 'Grain', timestamp: '07:45', micros: { iron: 2.6, magnesium: 83, zinc: 2.2 } },
                { id: 'demo_tb2', name: 'Greek Yogurt (Plain, 0% Fat)', calories: 118, protein: 20.6, carbs: 7.2, fats: 0.8, fiber: 0, sugar: 6.5, saturatedFat: 0.2, servingSize: 200, servingUnit: 'g', type: 'Dairy', timestamp: '07:45', micros: { calcium: 220, vitb12: 1.5, potassium: 282 } },
                { id: 'demo_tb3', name: 'Blueberries (Raw)', calories: 57, protein: 0.7, carbs: 14.5, fats: 0.3, fiber: 2.4, sugar: 10.0, saturatedFat: 0, servingSize: 100, servingUnit: 'g', type: 'Fruit', timestamp: '07:46', micros: { vitc: 9.7, vitk: 19.3 } }
            ],
            lunch: [
                { id: 'demo_tl1', name: 'Chicken Breast (Cooked, Skinless)', calories: 330, protein: 62.0, carbs: 0, fats: 7.2, fiber: 0, sugar: 0, saturatedFat: 2.0, servingSize: 200, servingUnit: 'g', type: 'Meat', timestamp: '12:30', micros: { niacin: 27.4, vitb6: 1.2, selenium: 55, phosphorus: 456 } },
                { id: 'demo_tl2', name: 'Cooked Quinoa', calories: 222, protein: 8.1, carbs: 39.4, fats: 3.6, fiber: 5.2, sugar: 1.6, saturatedFat: 0.4, servingSize: 185, servingUnit: 'g', type: 'Grain', timestamp: '12:30', micros: { magnesium: 118, folate: 78, iron: 2.8 } },
                { id: 'demo_tl3', name: 'Avocado (Hass, Raw)', calories: 160, protein: 2.0, carbs: 8.5, fats: 14.7, fiber: 6.7, sugar: 0.7, saturatedFat: 2.1, servingSize: 100, servingUnit: 'g', type: 'Fruit', timestamp: '12:31', micros: { potassium: 485, folate: 81, vite: 2.1 } }
            ],
            dinner: [],
            snacks: []
        },
        water: 2.0,
        exercise: [{ id: 'demo_tex1', name: 'Upper Body Hypertrophy', calories: 320, minutes: 50, source: 'manual' }]
    };
    appState.savedMeals = [
        {
            id: 'demo_recipe_1',
            name: 'High-Protein Turkey Chili Batch',
            servings: 4,
            cookedWeightG: 1480,
            items: [
                { id: 'dr1', name: 'Ground Turkey (93% Lean, Cooked)', calories: 704, protein: 108.4, carbs: 0, fats: 30.4, fiber: 0, servingSize: 400, servingUnit: 'g' },
                { id: 'dr2', name: 'Black Beans (Cooked)', calories: 528, protein: 35.6, carbs: 94.8, fats: 2.0, fiber: 34.8, servingSize: 400, servingUnit: 'g' },
                { id: 'dr3', name: 'Sweet Potato (Baked)', calories: 270, protein: 6.0, carbs: 62.1, fats: 0.5, fiber: 9.9, servingSize: 300, servingUnit: 'g' }
            ],
            createdAt: Date.now()
        }
    ];
    appState.fasting = {
        isFasting: true,
        startDate: new Date(Date.now() - (13 * 3600 + 24 * 60) * 1000).toISOString(),
        targetHours: 16,
        history: [{ startDate: new Date(Date.now() - 86400000).toISOString(), endDate: new Date(Date.now() - 28800000).toISOString(), targetHours: 16, completedHours: 16.2 }]
    };

    const nowMs: number = Date.now();
    const demoOats: FoodItem = { name: 'Rolled Oats (Dry)', calories: 227, protein: 7.9, carbs: 40.6, fats: 3.9, fiber: 6.1, sugar: 0.6, saturatedFat: 0.7, servingSize: 60, servingUnit: 'g', type: 'Grain', micros: { iron: 2.6, magnesium: 83, zinc: 2.2 } };
    const demoYogurt: FoodItem = { name: 'Greek Yogurt (Plain, 0% Fat)', calories: 118, protein: 20.6, carbs: 7.2, fats: 0.8, fiber: 0, sugar: 6.5, saturatedFat: 0.2, servingSize: 200, servingUnit: 'g', type: 'Dairy', micros: { calcium: 220, vitb12: 1.5, potassium: 282 } };
    const demoChicken: FoodItem = { name: 'Chicken Breast (Cooked, Skinless)', calories: 330, protein: 62.0, carbs: 0, fats: 7.2, fiber: 0, sugar: 0, saturatedFat: 2.0, servingSize: 200, servingUnit: 'g', type: 'Meat', micros: { niacin: 27.4, vitb6: 1.2, selenium: 55, phosphorus: 456 } };
    const demoQuinoa: FoodItem = { name: 'Cooked Quinoa', calories: 222, protein: 8.1, carbs: 39.4, fats: 3.6, fiber: 5.2, sugar: 1.6, saturatedFat: 0.4, servingSize: 185, servingUnit: 'g', type: 'Grain', micros: { magnesium: 118, folate: 78, iron: 2.8 } };
    const demoAvocado: FoodItem = { name: 'Avocado (Hass, Raw)', calories: 160, protein: 2.0, carbs: 8.5, fats: 14.7, fiber: 6.7, sugar: 0.7, saturatedFat: 2.1, servingSize: 100, servingUnit: 'g', type: 'Fruit', micros: { potassium: 485, folate: 81, vite: 2.1 } };
    const demoBerries: FoodItem = { name: 'Blueberries (Raw)', calories: 57, protein: 0.7, carbs: 14.5, fats: 0.3, fiber: 2.4, sugar: 10.0, saturatedFat: 0, servingSize: 100, servingUnit: 'g', type: 'Fruit', micros: { vitc: 9.7, vitk: 19.3 } };
    const demoEggs: FoodItem = { name: 'Eggs (2 Large, Boiled)', calories: 155, protein: 12.6, carbs: 1.1, fats: 10.6, fiber: 0, sugar: 1.1, saturatedFat: 3.3, servingSize: 100, servingUnit: 'g', type: 'Dairy/Eggs', micros: { vitd: 2.2, vitb12: 1.1, selenium: 30.8, riboflavin: 0.51 } };
    const demoSalmon: FoodItem = { name: 'Atlantic Salmon (Baked)', calories: 309, protein: 33.1, carbs: 0, fats: 18.5, fiber: 0, sugar: 0, saturatedFat: 3.7, servingSize: 150, servingUnit: 'g', type: 'Seafood', micros: { vitd: 16.4, vitb12: 4.8, selenium: 62, potassium: 576 } };

    appState.foodFrequency = {
        'greek yogurt (plain, 0% fat)': { food: demoYogurt, count: 14, meals: ['breakfast', 'snacks'], lastUsed: todayKey, lastUsedAt: nowMs - 1000 },
        'rolled oats (dry)': { food: demoOats, count: 14, meals: ['breakfast'], lastUsed: todayKey, lastUsedAt: nowMs - 2000 },
        'chicken breast (cooked, skinless)': { food: demoChicken, count: 12, meals: ['lunch', 'dinner'], lastUsed: todayKey, lastUsedAt: nowMs - 3000 },
        'blueberries (raw)': { food: demoBerries, count: 11, meals: ['breakfast', 'snacks'], lastUsed: todayKey, lastUsedAt: nowMs - 4000 },
        'cooked quinoa': { food: demoQuinoa, count: 10, meals: ['lunch', 'dinner'], lastUsed: todayKey, lastUsedAt: nowMs - 5000 },
        'avocado (hass, raw)': { food: demoAvocado, count: 9, meals: ['lunch', 'breakfast'], lastUsed: todayKey, lastUsedAt: nowMs - 6000 },
        'atlantic salmon (baked)': { food: demoSalmon, count: 8, meals: ['dinner'], lastUsed: localDateKey(localDayOffset(-1)), lastUsedAt: nowMs - 86400000 },
        'eggs (2 large, boiled)': { food: demoEggs, count: 7, meals: ['breakfast', 'snacks'], lastUsed: localDateKey(localDayOffset(-1)), lastUsedAt: nowMs - 86400000 }
    };
    appState.favoriteFoods = [demoYogurt, demoChicken];

    const multiPreset = typeof RECURRING_PRESETS !== 'undefined' ? RECURRING_PRESETS[0] : null;
    const creatinePreset = typeof RECURRING_PRESETS !== 'undefined' ? RECURRING_PRESETS[4] : null;
    appState.recurringItems = [];
    if (multiPreset) {
        appState.recurringItems.push({
            id: 'demo_rec_costco_multi',
            food: JSON.parse(JSON.stringify(multiPreset.food)) as FoodItem,
            meal: 'breakfast',
            schedule: 'daily',
            enabled: true,
            startDate: todayKey,
            createdAt: nowMs - 86400000 * 7
        });
    }
    if (creatinePreset) {
        appState.recurringItems.push({
            id: 'demo_rec_creatine',
            food: JSON.parse(JSON.stringify(creatinePreset.food)) as FoodItem,
            meal: 'snacks',
            schedule: 'daily',
            enabled: false,
            startDate: todayKey,
            createdAt: nowMs - 86400000 * 5
        });
    }

    appState.dailyLogs[todayKey].feelingTags = ['High energy', 'Great workout'];
    appState.dailyLogs[todayKey].notes = 'Strong upper body session. Hitting protein early.';
    appState.dayTemplates = [
        {
            id: 'demo_tpl_training',
            name: 'High-Protein Training Day',
            dayType: 'training',
            meals: {
                breakfast: [
                    { ...demoOats, id: 'tpl_b1' },
                    { ...demoYogurt, id: 'tpl_b2' },
                    { ...demoBerries, id: 'tpl_b3' }
                ],
                lunch: [
                    { ...demoChicken, id: 'tpl_l1' },
                    { ...demoQuinoa, id: 'tpl_l2' },
                    { ...demoAvocado, id: 'tpl_l3' }
                ],
                dinner: [{ ...demoSalmon, id: 'tpl_d1' }],
                snacks: [{ ...demoEggs, id: 'tpl_s1' }]
            },
            createdAt: nowMs - 86400000 * 3
        }
    ];
    appState.groceryList = aggregateFoodsToGroceries([
        demoOats,
        demoYogurt,
        demoBerries,
        demoChicken,
        demoQuinoa,
        demoAvocado,
        demoSalmon,
        demoEggs
    ]);

    appState.currentDate = todayKey;
    if (typeof syncRecurringItemsForDate === 'function') {
        syncRecurringItemsForDate(todayKey);
    }
    saveStateToLocalStorage();
    renderAll();
    if (typeof calculateStreak === 'function') calculateStreak();
    if (typeof renderFastingUI === 'function') renderFastingUI();
    showToast('Loaded 16-day sample dataset. Clear anytime in Settings → Erase all data.');
}

// ============================================================================
// 10. Global Keyboard Shortcuts (⌘K / Ctrl+K Omnibox, `/` Quick Search)
// ============================================================================

let powerShortcutsBound = false;
function initPowerKeyboardShortcuts(): void {
    if (powerShortcutsBound || typeof document === 'undefined' || typeof document.addEventListener !== 'function') {
        return;
    }
    powerShortcutsBound = true;
    document.addEventListener('keydown', (e: KeyboardEvent): void => {
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
            e.preventDefault();
            if (isOverlayOpen('modal-omnibox')) {
                closeOmniboxModal();
            } else {
                openOmniboxModal();
            }
            return;
        }
        const activeTag: string = String((document.activeElement as HTMLElement | null)?.tagName || '').toUpperCase();
        const isTyping: boolean =
            activeTag === 'INPUT' ||
            activeTag === 'TEXTAREA' ||
            activeTag === 'SELECT' ||
            Boolean((document.activeElement as HTMLElement | null)?.isContentEditable);
        if (!isTyping && !e.metaKey && !e.ctrlKey && !e.altKey && overlayStack.length === 0) {
            if (e.key === '/') {
                e.preventDefault();
                openOmniboxModal();
            }
        }
    });
}

initPowerKeyboardShortcuts();

// ============================================================================
// 11. Day Templates & Meal Planner (`#modal-meal-planner`)
// ============================================================================

function templateMacroSummary(tpl: DayTemplate): {
    calories: number;
    protein: number;
    carbs: number;
    fats: number;
    fiber: number;
    itemCount: number;
} {
    let calories = 0;
    let protein = 0;
    let carbs = 0;
    let fats = 0;
    let fiber = 0;
    let itemCount = 0;
    MEAL_KEYS.forEach((meal: MealSlot): void => {
        (tpl.meals?.[meal] || []).forEach((f: FoodItem): void => {
            calories += Number(f.calories) || 0;
            protein += Number(f.protein) || 0;
            carbs += Number(f.carbs) || 0;
            fats += Number(f.fats) || 0;
            fiber += Number(f.fiber) || 0;
            itemCount++;
        });
    });
    return {
        calories: Math.round(calories),
        protein: Math.round(protein),
        carbs: Math.round(carbs),
        fats: Math.round(fats),
        fiber: Math.round(fiber),
        itemCount
    };
}

function openMealPlannerModal(): void {
    const targetDateEl: any = domEl('planner-target-date');
    if (targetDateEl && !targetDateEl.value) {
        targetDateEl.value = localDateKey(localDayOffset(1));
    }
    const nameInput: any = domEl('planner-template-name');
    if (nameInput) nameInput.value = '';
    renderMealPlannerModal();
    showOverlay('modal-meal-planner');
}

function closeMealPlannerModal(): void {
    hideOverlay('modal-meal-planner');
}

function setPlannerTargetPreset(offsetDays: number): void {
    const targetDateEl: any = domEl('planner-target-date');
    if (targetDateEl) {
        targetDateEl.value = localDateKey(localDayOffset(offsetDays));
    }
    renderMealPlannerModal();
}

function saveCurrentDayAsTemplate(explicitName?: string): DayTemplate | null {
    const dateKey: string = appState.currentDate || localDateKey();
    const log: DayLog = getDayLog(dateKey);
    const itemsCount: number = MEAL_KEYS.reduce(
        (sum: number, m: MealSlot): number => sum + (log.meals?.[m]?.length || 0),
        0
    );
    if (itemsCount === 0) {
        showToast('Log at least one food on this day before saving a day template.', true);
        return null;
    }

    const inputEl: any = domEl('planner-template-name');
    const rawName: string = String(explicitName ?? inputEl?.value ?? '').trim();
    const dt: DayType = getDayType(dateKey);
    const fallbackName: string =
        dt === 'training'
            ? 'Training Day Plan'
            : dt === 'rest'
              ? 'Rest Day Plan'
              : dt === 'refeed'
                ? 'Refeed Day Plan'
                : `Day Plan (${formatDateShort(dateKey)})`;
    const name: string = rawName || fallbackName;

    const clonedMeals: DayMeals = {
        breakfast: JSON.parse(JSON.stringify(log.meals?.breakfast || [])) as FoodItem[],
        lunch: JSON.parse(JSON.stringify(log.meals?.lunch || [])) as FoodItem[],
        dinner: JSON.parse(JSON.stringify(log.meals?.dinner || [])) as FoodItem[],
        snacks: JSON.parse(JSON.stringify(log.meals?.snacks || [])) as FoodItem[]
    };

    const tpl: DayTemplate = {
        id: `tpl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name,
        dayType: dt === 'standard' ? undefined : dt,
        meals: clonedMeals,
        createdAt: Date.now()
    };

    if (!Array.isArray(appState.dayTemplates)) appState.dayTemplates = [];
    appState.dayTemplates.unshift(tpl);
    if (inputEl) inputEl.value = '';
    saveStateToLocalStorage();
    renderMealPlannerModal();
    showToast(`Saved day template "${name}" (${itemsCount} items).`);
    return tpl;
}

function applyDayTemplate(
    templateId: string,
    targetDateKey?: string,
    mode: 'append' | 'replace' = 'append'
): number {
    const tpl: DayTemplate | undefined = (appState.dayTemplates || []).find(
        (t: DayTemplate): boolean => t.id === templateId
    );
    if (!tpl) {
        showToast('Day template not found.', true);
        return 0;
    }

    const inputDate: string = String(domEl('planner-target-date')?.value || '').trim();
    const resolvedDate: string =
        targetDateKey && /^\d{4}-\d{2}-\d{2}$/.test(targetDateKey)
            ? targetDateKey
            : /^\d{4}-\d{2}-\d{2}$/.test(inputDate)
              ? inputDate
              : appState.currentDate || localDateKey();

    const modeSelect: any = domEl('planner-apply-mode');
    const resolvedMode: 'append' | 'replace' =
        mode === 'replace' || (mode === 'append' && modeSelect?.value === 'replace' && !targetDateKey)
            ? 'replace'
            : mode;

    const targetLog: DayLog = ensureDayLog(resolvedDate);
    const prevSnapshot: { meals: DayMeals; dayType?: DayType } = JSON.parse(
        JSON.stringify({ meals: targetLog.meals, dayType: targetLog.dayType })
    ) as { meals: DayMeals; dayType?: DayType };

    if (resolvedMode === 'replace') {
        targetLog.meals = { breakfast: [], lunch: [], dinner: [], snacks: [] };
    }
    if (tpl.dayType === 'training' || tpl.dayType === 'rest' || tpl.dayType === 'refeed') {
        targetLog.dayType = tpl.dayType;
    }

    let addedCount = 0;
    const nowTime: string = new Date().toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
    });
    MEAL_KEYS.forEach((meal: MealSlot): void => {
        if (!Array.isArray(targetLog.meals[meal])) targetLog.meals[meal] = [];
        (tpl.meals?.[meal] || []).forEach((f: FoodItem): void => {
            const cloned: FoodItem = JSON.parse(JSON.stringify(f)) as FoodItem;
            cloned.id = createDiaryEntryId();
            cloned.timestamp = nowTime;
            targetLog.meals[meal]!.push(cloned);
            addedCount++;
        });
    });

    tpl.lastUsedAt = Date.now();
    saveStateToLocalStorage();
    renderAll();
    renderMealPlannerModal();

    const dateLabel: string =
        resolvedDate === localDateKey()
            ? 'Today'
            : resolvedDate === localDateKey(localDayOffset(1))
              ? 'Tomorrow'
              : formatDateShort(resolvedDate);
    showToast(
        `Applied "${tpl.name}" (${addedCount} items) to ${dateLabel}.`,
        false,
        {
            label: 'Undo',
            onClick: (): void => {
                const log: DayLog = ensureDayLog(resolvedDate);
                log.meals = prevSnapshot.meals;
                if (prevSnapshot.dayType) log.dayType = prevSnapshot.dayType;
                else delete log.dayType;
                saveStateToLocalStorage();
                renderAll();
                showToast('Template application undone.');
            }
        }
    );
    return addedCount;
}

function deleteDayTemplate(templateId: string): void {
    const tpl: DayTemplate | undefined = (appState.dayTemplates || []).find(
        (t: DayTemplate): boolean => t.id === templateId
    );
    if (!tpl) return;
    openConfirmDialog({
        title: 'Delete day template?',
        message: `Remove "${tpl.name}" from your saved day templates? Logged days won't be changed.`,
        confirmLabel: 'Delete template',
        danger: true,
        onConfirm: (): void => {
            appState.dayTemplates = (appState.dayTemplates || []).filter(
                (t: DayTemplate): boolean => t.id !== templateId
            );
            saveStateToLocalStorage();
            renderMealPlannerModal();
            showToast('Day template deleted.');
        }
    });
}

function sendTemplateToGroceries(templateId: string): void {
    const tpl: DayTemplate | undefined = (appState.dayTemplates || []).find(
        (t: DayTemplate): boolean => t.id === templateId
    );
    if (!tpl) return;
    const foods: FoodItem[] = [];
    MEAL_KEYS.forEach((m: MealSlot): void => {
        (tpl.meals?.[m] || []).forEach((f: FoodItem): void => {
            foods.push(f);
        });
    });
    const customKept: GroceryItem[] = (appState.groceryList || []).filter(
        (g: GroceryItem): boolean => Boolean(g.custom && !g.checked)
    );
    appState.groceryList = [...aggregateFoodsToGroceries(foods), ...customKept];
    saveStateToLocalStorage();
    closeMealPlannerModal();
    openGroceryListModal();
    showToast(`Built grocery list from "${tpl.name}".`);
}

function renderMealPlannerModal(): void {
    const curPreviewEl: any = domEl('planner-current-summary');
    const dateKey: string = appState.currentDate || localDateKey();
    const curTotals: DayTotalsSummary = dayTotals(dateKey);
    if (curPreviewEl) {
        const dayLbl: string =
            dateKey === localDateKey() ? 'Today' : formatDateShort(dateKey);
        curPreviewEl.innerText =
            curTotals.itemCount > 0
                ? `${dayLbl}: ${curTotals.itemCount} items · ${curTotals.calories.toLocaleString('en-US')} kcal · ${Math.round(curTotals.protein)}P · ${Math.round(curTotals.carbs)}C · ${Math.round(curTotals.fats)}F`
                : `${dayLbl} has no foods logged yet. Log meals first, then save as a reusable day template.`;
    }

    const listEl: any = domEl('planner-templates-list');
    if (!listEl) return;
    const templates: DayTemplate[] = appState.dayTemplates || [];
    if (!templates.length) {
        listEl.innerHTML = `<div class="planner-empty small muted">No saved day templates yet. Save today's full meal plan above to reuse it on any training or rest day in 1 tap.</div>`;
        return;
    }

    const targetDateVal: string =
        String(domEl('planner-target-date')?.value || '').trim() || localDateKey(localDayOffset(1));
    const applyModeVal: 'append' | 'replace' =
        domEl('planner-apply-mode')?.value === 'replace' ? 'replace' : 'append';
    const targetLbl: string =
        targetDateVal === localDateKey()
            ? 'Today'
            : targetDateVal === localDateKey(localDayOffset(1))
              ? 'Tomorrow'
              : formatDateShort(targetDateVal);

    listEl.innerHTML = '';
    templates.forEach((tpl: DayTemplate): void => {
        const sum = templateMacroSummary(tpl);
        const dayBadge: string =
            tpl.dayType === 'training'
                ? '<span class="badge">Training</span>'
                : tpl.dayType === 'rest'
                  ? '<span class="badge">Rest</span>'
                  : tpl.dayType === 'refeed'
                    ? '<span class="badge">Refeed</span>'
                    : '';
        const mealNames: string = MEAL_KEYS.map((m: MealSlot): string => {
            const count: number = (tpl.meals?.[m] || []).length;
            return count > 0 ? `${MEAL_LABELS[m]} (${count})` : '';
        })
            .filter(Boolean)
            .join(' · ');

        const card: any = document.createElement('div');
        card.className = 'day-tpl-card';
        card.innerHTML = `
            <div class="day-tpl-head">
                <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-2 flex-wrap">
                        <b class="small">${escapeHTML(tpl.name)}</b>
                        ${dayBadge}
                    </div>
                    <p class="tiny num muted mt-0.5"><b>${sum.calories.toLocaleString('en-US')} kcal</b> · ${sum.protein}g P · ${sum.carbs}g C · ${sum.fats}g F · ${sum.fiber}g Fib</p>
                    <p class="tiny faint mt-0.5">${escapeHTML(mealNames || `${sum.itemCount} items`)}</p>
                </div>
                <button type="button" class="icon-btn tpl-del-btn" aria-label="Delete ${escapeHTML(tpl.name)}" title="Delete template">${svgIcon('trash-can')}</button>
            </div>
            <div class="day-tpl-actions">
                <button type="button" class="btn btn-primary btn-sm tpl-apply-target">${svgIcon('calendar-check')}<span>Apply to ${escapeHTML(targetLbl)}</span></button>
                <button type="button" class="btn btn-soft btn-sm tpl-apply-today">Today</button>
                <button type="button" class="btn btn-ghost btn-sm tpl-to-groceries" title="Generate grocery list from this template">${svgIcon('cart-shopping')}<span>Groceries</span></button>
            </div>
        `;
        const delBtn: any = card.querySelector('.tpl-del-btn');
        if (delBtn) delBtn.onclick = (): void => deleteDayTemplate(tpl.id);
        const applyTargetBtn: any = card.querySelector('.tpl-apply-target');
        if (applyTargetBtn) {
            applyTargetBtn.onclick = (): void => {
                applyDayTemplate(tpl.id, targetDateVal, applyModeVal);
                closeMealPlannerModal();
            };
        }
        const applyTodayBtn: any = card.querySelector('.tpl-apply-today');
        if (applyTodayBtn) {
            applyTodayBtn.onclick = (): void => {
                applyDayTemplate(tpl.id, localDateKey(), applyModeVal);
                closeMealPlannerModal();
            };
        }
        const grocBtn: any = card.querySelector('.tpl-to-groceries');
        if (grocBtn) grocBtn.onclick = (): void => sendTemplateToGroceries(tpl.id);
        listEl.appendChild(card);
    });
}

// ============================================================================
// 12. Smart Categorized Grocery List (`#modal-grocery-list`)
// ============================================================================

const GROCERY_CATEGORY_ORDER: readonly GroceryCategory[] = [
    'produce',
    'protein',
    'dairy',
    'grains',
    'pantry',
    'other'
];

const GROCERY_CATEGORY_LABELS: Readonly<Record<GroceryCategory, string>> = {
    produce: 'Produce',
    protein: 'Meat & Seafood',
    dairy: 'Dairy & Eggs',
    grains: 'Grains & Bread',
    pantry: 'Pantry & Supplements',
    other: 'Other'
};

function foldGroceryText(raw: unknown): string {
    return String(raw || '')
        .replace(/[\u0300-\u036f\u1dc0-\u1dff\u20d0-\u20ff\ufe20-\ufe2f]+/g, '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]+/g, '')
        .replace(/[đð]/gi, 'd')
        .replace(/ł/gi, 'l')
        .replace(/ø/gi, 'o')
        .toLowerCase();
}

function categorizeGroceryFood(food: { name?: string; type?: string } | null | undefined): GroceryCategory {
    if (!food || typeof food !== 'object') return 'other';
    const typeStr: string = foldGroceryText(food.type);
    const nameStr: string = foldGroceryText(food.name);
    if (!typeStr.trim() && !nameStr.trim()) return 'other';

    // 0a. Specific soup/yogurt-dip overrides before generic tofu/condiment rules
    if (/\bmiso\s+soup\b/.test(nameStr)) return 'pantry';
    if (/\b(raita|tzatziki|labneh)\b/.test(nameStr)) return 'dairy';

    // 0. Dedicated plant-protein staples (consistent 'protein' even when DB type is 'Legume')
    if (/\b(tofu|tempeh|seitan|soya\s+chunks?|soy\s+chunks?|soya\s+chaap|soya\s+keema|tvp)\b/.test(nameStr)) {
        return 'protein';
    }

    // 1. Explicit taxonomy rules from food.type
    if (/fruit|veg|produce/.test(typeStr)) return 'produce';
    if (/meat|seafood|poultry|fish/.test(typeStr)) return 'protein';
    if (/dairy|egg/.test(typeStr)) return 'dairy';
    if (/grain|bread|bakery|cereal/.test(typeStr)) return 'grains';
    if (/supplement|vitamin|nut|fat|oil|legume|pantry|beverage|drink|condiment/.test(typeStr)) return 'pantry';

    // 2a. Meat, seafood & plant-protein anchors first (e.g. "Butter Chicken", "Chicken Biryani", "Macher Jhol", "Ceviche", "Biltong")
    if (/\b(chicken|kozhi|murgh|turkey|beef|veal|erachi|irachi|steak|sirloin|ribeye|picanha|churrasco|pork|panni|ham|gammon|jamon|bacon|sausages?|bangers?|chipolatas?|saveloy|black\s+pudding|white\s+pudding|haggis|liver(?!\s+oil)|chorizo|choripan|salami|cutlet|milanesa|lamb|mutton|aattirachi|gosht|mangsho|goat|keema|mince|kebab|kabob|kabab|shawarma|alfaham|faham|kuzhimanthi|mandi|bulgogi|meatballs?|kottbullar|biltong|bison|duck|tharavu|venison|kangaroo|ground meat|minced meat|meat|fish(?!\s+(?:sauce|oil))|saltfish|ackee|macher|meen|mathi|ayala|karimeen|neymeen|natholi|kozhuva|choora|chemmeen|kanava|koonthal|kakka(?!\s+orotti)|njandu|kallummakkaya|arikkadukka|unakkameen|salmon|tuna|shrimp|prawns?|scampi|cod(?!\s+liver\s+oil)|haddock|smokie|kippers?|tilapia|trout|sardines?|mackerel|herring|anchov(?:y|ies)|snapper|halibut|barramundi|hilsa|rohu|pomfret|ceviche|crab|lobster|clams?|mussels?|oysters?(?!\s+sauce)|squid|calamari|octopus|seafood|tofu|tempeh|seitan|quorn|mycoprotein|soya chunks?|soy chunks?|tvp)\b/.test(nameStr)) {
        return 'protein';
    }

    // 2a-bis. Indian & British milk-solid/custard/cream sweets & curd dishes (before Stage 2b 'dumplings?'/'cake' and Stage 2c 'syrup')
    if (/\b(gulab\s+jamuns?|rasgullas?|rasmalai|dahi\s+vada|dahi\s+bhalla|palada|paal\s+payasam|semiya\s+payasam|elaneer\s+payasam|milk\s+peda|custard|trifle|eton\s+mess|cranachan|banoffee)\b/.test(nameStr)) {
        return 'dairy';
    }

    // 2a-ter. Legume-flour snacks & Rajasthani sabzi before Stage 2b ('cake'/'pastry'/'dumpling') and Stage 2d/2e
    if (/\b(khaman\s+dhokla|dhokla|khandvi|samosa|pakora|ullivada|sukhiyan|pakkavada|pappadam|poppadoms?|achappam|kuzhalappam)\b/.test(nameStr)) {
        return 'pantry';
    }
    if (/\bgatte\s+ki\s+sabzi\b/.test(nameStr)) {
        return 'produce';
    }

    // 2b. Grains, flatbreads, rice dishes, noodles & baked staples (before dairy & produce so "Butter Naan", "Ghee Roti", "Aloo Paratha", "Kanda Poha", "Masala Dosa", "Egg Noodles" -> grains)
    const isPlantMilk: boolean = /\b(oat|rice|almond|soy|coconut)\s+milk\b/.test(nameStr);
    const isLegumeFlour: boolean = /\b(besan|sattu|gram\s+flour|chickpea\s+flour|lentil\s+flour|soy\s+flour)\b/.test(nameStr);
    if (!isPlantMilk) {
        if (
            /\b(oats?|oatmeal|porridge|oatcakes?|flapjacks?|rice|risotto|arancini|basmati|sona masoori|matta|pothichoru|chatti choru|poha|aval|avil|murmura|pulao|pilau|biryani|biriyani|khichdi|khichuri|pongal|congee|jook|quinoa|bread|loaf|sourdough|baguette|focaccia|ciabatta|brioche|toast|rusks?|pasta|spaghetti|macaroni|noodles?|udon|ramen|soba|chow mein|lo mein|pancit|pho|pad thai|vermicelli|semiya|tortillas?|wraps?|bagels?|buns?|baps?|butt(?:y|ies)|sarnies?|farls?|teacakes?|bara\s+brith|dilkush|pav|pao de queijo|vetkoek|amagwinya|atta|maida|sooji|rava|semolina|dalia|ragi|jowar|bajra|millet|sorghum|maize|buckwheat|kasha|farro|barley|couscous|bulgur|polenta|grits|cornbread|cornmeal|masa|cereal|granola|muesli|weetabix|bran|crackers?|pitas?|english muffin|crumpets?|scones?|rotis?|orottis?|chapat(?:i|is|ti|tis)|phulkas?|parathas?|parottas?|porottas?|pathiris?|naans?|kulchas?|bhatur(?:a|as|e)|pooris?|puris?|luchis?|theplas?|bhakris?|thalipeeth|khakhras?|appams?|vattayappam|kalathappam|kinnathappam|neyyappam|kumbilappam|puttu|idiyappam|idl(?:i|is)|dosas?|uttapams?|upma|injera|ugali|posho|nshima|fufu|arepas?|pupusas?|tacos?|burritos?|quesadillas?|tamales?|empanadas?|tapioca|sabudana|croissants?|pretzels?|pancakes?|crepes?|waffles?|stroopwafels?|pizza|lavash|sangak|manakish|lahmacun|pide|simit|banh mi|sushi|maki|onigiri|gyoza|momos?|dumplings?|wontons?|bao|pierogi|spring rolls?|churros?|baklava|pastry|past(?:y|ies)|puffs?|pies?|tarts?|cakes?|cheesecakes?|donuts?|doughnuts?|brownies?|uncrustables?|sponge|bakewells?|fancies|battenbergs?|viennese\s+whirls?|parkin|shortbread|biscuits?|cookies?|digestives?|hobnobs?|bourbons?|rich\s+tea|ginger\s+nuts?|jamm(?:y|ie)\s+dodgers?|crumble|spotted\s+dick|roly[\s-]?poly|puddings?|stuffing|muffins?|sandwich(?:es)?|ploughman|rarebit|twiglets|wholewheat|wheat)\b/.test(nameStr) ||
            (!isLegumeFlour && /\bflour\b/.test(nameStr))
        ) {
            return 'grains';
        }
    }

    // 2c. Explicit pantry condiments, cooking fats/ghee, nut butters, beverages & supplements (before dairy & produce)
    if (/\b(ghee|clarified butter|peanut butter|almond butter|cashew butter|nut butter|olive oil|sesame oil|coconut oil|vegetable oil|canola oil|avocado oil|mustard oil|chili oil|miso|doenjang|jjigae|tahini|gochujang|sambal|chutney|chammanthi|achaar|achar|pickle|piccalilli|tamarind|garam masala|jaggery|sharkara|karupatti|gur|harissa|chimichurri|pesto|vegemite|marmite|bovril|vinegar|soy sauce|tamari|fish sauce|oyster sauce|hot sauce|brown sauce|mint sauce|horseradish|tartare|salad cream|gravy|salsa|honey|maple syrup|golden syrup|treacle|syrup|marmalade|lemon curd|jam|conserve|chai|chaya|sulaimani|coffee|kaapi|ca phe|cafe latte|espresso|matcha|boba|tea|yerba mate|horchata|shikanji|nimbu pani|sarbath|lassi|chaas|sambharam|ayran|kombucha|squash|cordial|ginger beer|dandelion|irn[\s-]?bru|lucozade|shandy|cider|stout|ale|bitter|vitamin|multivitamin|creatine|omega|magnesium|electrolyte|protein powder|amino\s+energy|huel|spice|salt)\b/.test(nameStr)) {
        return 'pantry';
    }

    // 2c-bis. Fresh salads containing cheese (Greek / Caprese) belong in produce rather than dairy
    if (/\b(greek\s+salad|caprese\s+salad)\b/.test(nameStr)) {
        return 'produce';
    }

    // 2d. Dairy & Eggs (before produce so "Palak Paneer", "Paneer Butter Masala", "Kadai Paneer", "Egg Bhurji" -> dairy)
    if (/\b(milk|buttermilk|moru|pulissery|pachadi|kichadi|yogurt|yoghurt|greek yogurt|dahi|curd|raita|tzatziki|labneh|cheese|fondue|gruyere|emmental|paneer|chhena|brie|cheddar|red\s+leicester|double\s+gloucester|stilton|wensleydale|caerphilly|lancashire|mozzarella|parmesan|feta|gouda|cottage|ricotta|mascarpone|halloumi|queso|eggs?|mutta|omelette|omelet|frittata|shakshuka|butter|cream|kefir|whey|casein|skyr|kulfi|rasmalai|rasgulla|gulab jamun)\b/.test(nameStr)) {
        return 'dairy';
    }

    // 2e. Produce (fruits, vegetables, tubers, fermented veggies & Indian/global vegetable dishes)
    if (/\b(apples?|bananas?|nendran|ethapazham|pazham|berr(?:y|ies)|blueberr(?:y|ies)|strawberr(?:y|ies)|raspberr(?:y|ies)|blackberr(?:y|ies)|cherr(?:y|ies)|acai|rhubarb|spinach|cheera|palak|saag|sarson|methi|fenugreek|moringa|muringayila|muringakka|broccoli|avocados?|guacamole|potato(?:es)?|roasties|spud|jacket|chips|crisps|urulakizhangu|sweet potato(?:es)?|aloo|poutine|carrots?|gajar|parsnips?|swede|neeps|rutabaga|tomato(?:es)?|lettuce|kale|salad|onions?|shallots?|ulli|kanda|leeks?|garlic|peppers?|bell pepper|jalapeno|cucumbers?|vellarikka|zucchini|courgettes?|mushrooms?|lemons?|limes?|oranges?|grapefruit|grapes?|mangos?|mangoes|manga|peach(?:es)?|pears?|pineapples?|watermelons?|kiwis?|dates?|celery|asparagus|green beans?|runner beans?|broad beans?|cauliflower|gobi|gobhi|cabbage|bubble\s+and\s+squeak|arugula|herbs?|okra|bhindi|vendakka|eggplant|aubergine|brinjal|baingan|begun|laverbread|seaweed|avial|thoran|theeyal|mezhukkupuratti|puzhukku|erissery|koottukari|sabzi|undhiyu|shukto|ratatouille|gazpacho|plantains?|kaya|ethakka|tostones|mofongo|taro|chembu|colocasia|patra|poi|cassava|kappa|yuca|yams?|chena|koorka|kimchi|sauerkraut|gundruk|bok choy|sukuma wiki|collard|greens|peas|matar|corn|sweetcorn|elote|beets?|beetroot|radish(?:es)?|daikon|turnip|brussels?\s+sprouts?|squash|pumpkin|gourd|kovakka|padavalanga|pavakka|kumbalanga|karela|lauki|jackfruit|chakka|vegetable|vegetables|veg|veggie|olives?)\b/.test(nameStr)) {
        return 'produce';
    }

    // 2f. Pantry: dals, legumes, legume flours, soups, nuts, seeds, oils, snacks & sweets
    if (/\b(dal|daal|dhal|parippu|cherupayar|toor|arhar|moong|mung|masoor|chana|chole|rajma|urad|lobhia|black-eyed\s+peas?|kadala|sambar|rasam|dalma|besan|sattu|gram\s+flour|lentils?|beans?|beanz|black beans?|kidney beans?|chickpeas?|garbanzo|edamame|hummus|falafel|natto|moi moi|erwtensoep|pea\s+soup|hot\s+and\s+sour\s+soup|minestrone|broth|cawl|scouse|stovies|hotpot|soup|papad|pappadam|vada|bonda|dhokla|khandvi|pakora|bajji|fritters?|fafda|namak\s+para|bhujia|sev|namkeen|murukku|chakli|chaat|samosa|kachori|makhana|ladoo|laddu|barfi|jalebi|halva|halwa|payasam|pradhaman|elayada|ela ada|undampori|unnakkaya|meetha|mysore pak|soan\s+papdi|kurkure|mad\s+angles|tedhe\s+medhe|karare|hide\s*&\s*seek|little\s+hearts|dark\s+fantasy|cheddars?|wotsits?|cheetos?|crunch|chocolate|cadbury|galaxy|maltesers|kitkat|toffee|caramel|fudge|sweets?|candy|gumm(?:y|ies)|oil|olive|peanuts?|almonds?|walnuts?|cashews?|pistachios?|chia|flax|hemp|seeds?|pepitas?|sesame|coconut|sauce|sugar|cocoa|popcorn|crisps|bar|bars|snack)\b/.test(nameStr)) {
        return 'pantry';
    }

    return 'other';
}

function fnv1aBase36(str: string): string {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 0x01000193);
    }
    return (h >>> 0).toString(36);
}

function aggregateFoodsToGroceries(foods: FoodItem[]): GroceryItem[] {
    interface Bucket {
        displayName: string;
        category: GroceryCategory;
        unitTotals: Map<string, number>;
        occurrences: number;
    }
    const buckets: Map<string, Bucket> = new Map<string, Bucket>();

    for (const f of foods || []) {
        if (!f || !f.name) continue;
        const cleanName: string = String(f.name).trim();
        if (!cleanName) continue;
        const key: string = cleanName.toLowerCase();
        let b: Bucket | undefined = buckets.get(key);
        if (!b) {
            b = {
                displayName: cleanName,
                category: categorizeGroceryFood(f),
                unitTotals: new Map<string, number>(),
                occurrences: 0
            };
            buckets.set(key, b);
        }
        b.occurrences++;
        const qty: number = Number(f.servingSize);
        const unit: string = String(f.servingUnit || 'serving').trim().toLowerCase() || 'serving';
        if (Number.isFinite(qty) && qty > 0) {
            b.unitTotals.set(unit, (b.unitTotals.get(unit) || 0) + qty);
        }
    }

    const items: GroceryItem[] = Array.from(buckets.entries()).map(([key, b]): GroceryItem => {
        const parts: string[] = Array.from(b.unitTotals.entries()).map(([unit, total]): string => {
            if (unit === 'g' && total >= 1000) {
                return `${Math.round((total / 1000) * 100) / 100} kg`;
            }
            if (unit === 'ml' && total >= 1000) {
                return `${Math.round((total / 1000) * 100) / 100} L`;
            }
            return `${formatAmount(total)} ${unit}`;
        });
        const amountText: string =
            parts.length > 0 ? parts.join(' + ') : `×${b.occurrences}`;
        const slug: string = key.replace(/[^a-z0-9]/g, '').slice(0, 14) || 'item';
        return {
            id: `groc_${slug}_${fnv1aBase36(key)}_${b.occurrences}`,
            name: b.displayName,
            amountText,
            category: b.category,
            checked: false
        };
    });

    items.sort((a: GroceryItem, b: GroceryItem): number => {
        const ca = GROCERY_CATEGORY_ORDER.indexOf(a.category);
        const cb = GROCERY_CATEGORY_ORDER.indexOf(b.category);
        if (ca !== cb) return ca - cb;
        return a.name.localeCompare(b.name);
    });
    return items;
}

function generateGroceryList(source: 'today' | 'week' | 'recipes' | 'templates' = 'week'): GroceryItem[] {
    const foods: FoodItem[] = [];
    const anchorDate: string = appState.currentDate || localDateKey();

    if (source === 'today') {
        const log: DayLog = getDayLog(anchorDate);
        MEAL_KEYS.forEach((m: MealSlot): void => {
            (log.meals?.[m] || []).forEach((f: FoodItem): void => {
                foods.push(f);
            });
        });
    } else if (source === 'week') {
        const base: Date = parseLocalDate(anchorDate);
        for (let i = 0; i < 7; i++) {
            const d: string = localDateKey(localDayOffset(-i, base));
            const log: DayLog | undefined = appState.dailyLogs?.[d];
            if (!log?.meals) continue;
            MEAL_KEYS.forEach((m: MealSlot): void => {
                (log.meals[m] || []).forEach((f: FoodItem): void => {
                    foods.push(f);
                });
            });
        }
    } else if (source === 'recipes') {
        (appState.savedMeals || []).forEach((sm: SavedMeal): void => {
            (sm.items || []).forEach((f: FoodItem): void => {
                foods.push(f);
            });
        });
    } else if (source === 'templates') {
        (appState.dayTemplates || []).forEach((tpl: DayTemplate): void => {
            MEAL_KEYS.forEach((m: MealSlot): void => {
                (tpl.meals?.[m] || []).forEach((f: FoodItem): void => {
                    foods.push(f);
                });
            });
        });
    }

    if (foods.length === 0) {
        const labelMap: Record<string, string> = {
            today: 'today’s diary',
            week: 'the last 7 days',
            recipes: 'saved recipes',
            templates: 'day templates'
        };
        showToast(`No foods found in ${labelMap[source] || source} yet.`, true);
        return appState.groceryList || [];
    }

    const generated: GroceryItem[] = aggregateFoodsToGroceries(foods);
    const customKept: GroceryItem[] = (appState.groceryList || []).filter(
        (g: GroceryItem): boolean => Boolean(g.custom && !g.checked)
    );
    appState.groceryList = [...generated, ...customKept];
    saveStateToLocalStorage();
    renderGroceryListModal();
    showToast(`Generated ${generated.length} grocery item${generated.length === 1 ? '' : 's'} grouped by aisle.`);
    return appState.groceryList;
}

function openGroceryListModal(): void {
    if (!Array.isArray(appState.groceryList)) appState.groceryList = [];
    renderGroceryListModal();
    showOverlay('modal-grocery-list');
}

function closeGroceryListModal(): void {
    hideOverlay('modal-grocery-list');
}

function toggleGroceryItem(id: string): void {
    const item: GroceryItem | undefined = (appState.groceryList || []).find(
        (g: GroceryItem): boolean => g.id === id
    );
    if (!item) return;
    item.checked = !item.checked;
    saveStateToLocalStorage();
    renderGroceryListModal();
}

function addCustomGroceryItem(): void {
    const nameEl: any = domEl('grocery-custom-name');
    const amtEl: any = domEl('grocery-custom-amount');
    const name: string = String(nameEl?.value || '').trim();
    if (!name) {
        showToast('Enter an item name to add.', true);
        return;
    }
    const amountText: string = String(amtEl?.value || '').trim();
    if (!Array.isArray(appState.groceryList)) appState.groceryList = [];
    appState.groceryList.push({
        id: `groc_custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name,
        amountText,
        category: categorizeGroceryFood({ name }),
        checked: false,
        custom: true
    });
    if (nameEl) nameEl.value = '';
    if (amtEl) amtEl.value = '';
    saveStateToLocalStorage();
    renderGroceryListModal();
    showToast(`Added "${name}" to grocery list.`);
}

function removeGroceryItem(id: string): void {
    appState.groceryList = (appState.groceryList || []).filter(
        (g: GroceryItem): boolean => g.id !== id
    );
    saveStateToLocalStorage();
    renderGroceryListModal();
}

function clearCheckedGroceries(): void {
    const before: number = (appState.groceryList || []).length;
    appState.groceryList = (appState.groceryList || []).filter(
        (g: GroceryItem): boolean => !g.checked
    );
    const removed: number = before - appState.groceryList.length;
    if (removed === 0) {
        showToast('No checked items to clear.');
        return;
    }
    saveStateToLocalStorage();
    renderGroceryListModal();
    showToast(`Cleared ${removed} checked item${removed === 1 ? '' : 's'}.`);
}

function formatGroceryListText(): string {
    const list: GroceryItem[] = (appState.groceryList || []).filter(
        (g: GroceryItem): boolean => !g.checked
    );
    if (!list.length) return '';
    const sections: string[] = [];
    for (const cat of GROCERY_CATEGORY_ORDER) {
        const group: GroceryItem[] = list.filter((g: GroceryItem): boolean => g.category === cat);
        if (!group.length) continue;
        const lines: string[] = [
            GROCERY_CATEGORY_LABELS[cat].toUpperCase(),
            ...group.map(
                (g: GroceryItem): string =>
                    `☐ ${g.name}${g.amountText ? ` — ${g.amountText}` : ''}`
            )
        ];
        sections.push(lines.join('\n'));
    }
    return `MacroFlow Grocery List\n\n${sections.join('\n\n')}`;
}

async function copyGroceryListForReminders(): Promise<void> {
    const text: string = formatGroceryListText();
    if (!text) {
        showToast('Your unchecked grocery list is empty.', true);
        return;
    }
    const isAndroid: boolean = typeof isNativeAndroid === 'function' && isNativeAndroid();
    await copyTextWithFallback(
        text,
        isAndroid
            ? 'Grocery checklist copied! Paste straight into Google Keep or Notes.'
            : 'Grocery checklist copied! Paste straight into Apple Reminders or Notes.',
        'Copy Grocery List'
    );
}

function renderGroceryListModal(): void {
    const listEl: any = domEl('grocery-list-container');
    const summaryEl: any = domEl('grocery-list-summary');
    if (!listEl) return;

    const list: GroceryItem[] = appState.groceryList || [];
    const remaining: number = list.filter((g: GroceryItem): boolean => !g.checked).length;
    const checked: number = list.length - remaining;

    if (summaryEl) {
        summaryEl.innerText = list.length
            ? `${remaining} to buy · ${checked} checked`
            : 'Generate a categorized shopping list from your meals, recipes, or day templates.';
    }

    if (!list.length) {
        listEl.innerHTML = `<div class="planner-empty small muted">Tap <b>Today</b>, <b>Last 7 days</b>, <b>Saved recipes</b>, or <b>Templates</b> above to build a supermarket checklist automatically.</div>`;
        return;
    }

    listEl.innerHTML = '';
    for (const cat of GROCERY_CATEGORY_ORDER) {
        const groupItems: GroceryItem[] = list.filter(
            (g: GroceryItem): boolean => g.category === cat
        );
        if (!groupItems.length) continue;

        const section: any = document.createElement('div');
        section.className = 'grocery-group';
        const remInCat: number = groupItems.filter((g: GroceryItem): boolean => !g.checked).length;
        section.innerHTML = `<div class="grocery-group-head"><span>${escapeHTML(GROCERY_CATEGORY_LABELS[cat])}</span><span class="tiny num faint">${remInCat}/${groupItems.length}</span></div>`;

        groupItems.forEach((item: GroceryItem): void => {
            const row: any = document.createElement('div');
            row.className = `grocery-item${item.checked ? ' is-checked' : ''}`;
            row.innerHTML = `
                <label class="grocery-check-lbl">
                    <input type="checkbox" ${item.checked ? 'checked' : ''} aria-label="Mark ${escapeHTML(item.name)} bought">
                    <span class="grocery-name">${escapeHTML(item.name)}</span>
                </label>
                <div class="grocery-right">
                    ${item.amountText ? `<span class="grocery-amt num">${escapeHTML(item.amountText)}</span>` : ''}
                    <button type="button" class="icon-btn grocery-del" aria-label="Remove ${escapeHTML(item.name)}">${svgIcon('xmark')}</button>
                </div>
            `;
            const cb: any = row.querySelector('input');
            if (cb) cb.onchange = (): void => toggleGroceryItem(item.id);
            const del: any = row.querySelector('.grocery-del');
            if (del) del.onclick = (): void => removeGroceryItem(item.id);
            section.appendChild(row);
        });
        listEl.appendChild(section);
    }
}
