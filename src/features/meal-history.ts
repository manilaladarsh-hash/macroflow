// Past meals and Nutrition share the same diary entries. Only the final
// confirmation writes a copy; searches and portion changes are transient.
interface PastMeal {
    date: string;
    meal: MealSlot;
    foods: FoodItem[];
    text: string;
}

interface HistoryScope {
    label: string;
    dates: Set<string>;
    meal?: MealSlot;
    foodKey?: string;
}

interface HistoryPortion {
    source: FoodItem;
    food: FoodItem;
    selected: boolean;
    factor: number;
}

function historyFoodKey(food: FoodItem): string {
    return JSON.stringify([food.name, food.brand].map(part => String(part || '').trim().toLowerCase()));
}

function historyDateLabel(date: string): string {
    const today = localDateKey();
    if (date === today) return 'Today';
    if (date === localDateKey(localDayOffset(-1))) return 'Yesterday';
    if (date === localDateKey(localDayOffset(1))) return 'Tomorrow';
    return formatDateShort(date) + (date.slice(0, 4) === today.slice(0, 4) ? '' : `, ${date.slice(0, 4)}`);
}

let pastMeals: PastMeal[] = [];
let historyScope: HistoryScope | undefined;
let historyPortions: HistoryPortion[] = [];
type MealReview =
    | { kind: 'history'; index: number }
    | { kind: 'search' }
    | { kind: 'plan'; date: string; meal: MealSlot; plan: MealPlan };

let activeReview: MealReview | undefined;
let searchReviewDraft: {
    date: string;
    meal: MealSlot;
    portions: Map<FoodItem, HistoryPortion>;
} | undefined;
let historyLimit = 12;

function openMealHistory(scope?: HistoryScope): void {
    const today = localDateKey();
    pastMeals = [];
    historyScope = scope;
    historyPortions = [];
    activeReview = undefined;
    for (const date of Object.keys(appState.dailyLogs).filter(isValidDateKey).sort().reverse()) {
        if (date > today) continue;
        const meals = getDayLog(date).meals;
        for (const meal of MEAL_KEYS) {
            const foods = meals?.[meal] || [];
            if (!foods.length) continue;
            const text = [date, MEAL_LABELS[meal], ...foods.map(f => `${f.name} ${f.brand || ''}`)].join(' ').toLowerCase();
            pastMeals.push({ date, meal, foods, text });
        }
    }
    domEl('history-query').value = '';
    domEl('history-filter').value = scope?.meal || '';
    domEl('history-meal').value = isOverlayOpen('modal-log') ? logSheetMeal : guessMealForNow();
    domEl('history-date').value = appState.currentDate;
    domEl('history-scope').setAttribute('aria-label', `Clear filter ${scope?.label || ''}`);
    domEl('history-scope').innerHTML = scope
        ? `<span>${escapeHTML(scope.label)}</span> ${svgIcon('xmark')}` : '';
    setHistoryStage(false);
    filterMealHistory();
    showOverlay('modal-meal-history');
}

function clearHistoryScope(): void {
    historyScope = undefined;
    domEl('history-filter').value = '';
    setHistoryStage(false);
    filterMealHistory();
}

function setHistoryStage(review: boolean): void {
    domEl('modal-meal-history').classList.toggle('is-reviewing', review);
    domEl('history-title').textContent = review ? 'Review portions' : 'Past meals';
    for (const id of ['history-results', 'history-filters']) domEl(id).classList.toggle('hidden', review);
    for (const id of ['history-destination', 'history-review', 'history-footer']) domEl(id).classList.toggle('hidden', !review);
    domEl('history-scope').classList.toggle('hidden', review || !historyScope);
}

function backMealHistory(): void {
    if (activeReview?.kind !== 'history') return closeMealHistory();
    const index = activeReview.index;
    activeReview = undefined;
    historyPortions = [];
    setHistoryStage(false);
    byId(`past-meal-${index}`)?.focus?.({ preventScroll: true });
}

function closeMealHistory(): void {
    if (activeReview?.kind === 'search' && searchReviewDraft) {
        searchReviewDraft.date = domEl('history-date').value;
        searchReviewDraft.meal = domEl('history-meal').value;
        currentSearchMealSlot = searchReviewDraft.meal;
        setSegActive('search-meal-seg', currentSearchMealSlot);
    }
    hideOverlay('modal-meal-history');
    activeReview = undefined;
    historyPortions = [];
    pastMeals = [];
    historyScope = undefined;
}

function filterMealHistory(more = false): void {
    const container = domEl('history-results');
    if (!more) container.scrollTop = 0;
    historyLimit = more ? historyLimit + 12 : 12;
    const terms = domEl('history-query').value.trim().toLowerCase().split(/\s+/) as string[];
    const slot = domEl('history-filter').value;
    const scope = historyScope;
    let last = '';
    let html = '';
    let count = 0;
    for (const [i, item] of pastMeals.entries()) {
        if (slot && slot !== item.meal) continue;
        if (scope && !scope.dates.has(item.date)) continue;
        if (scope?.foodKey && !item.foods.some(f => historyFoodKey(f) === scope.foodKey)) continue;
        if (!terms.every(t => item.text.includes(t))) continue;
        if (++count > historyLimit) {
            html += '<button type="button" class="btn btn-soft" onclick="filterMealHistory(true)">Show more meals</button>';
            break;
        }
        if (last !== item.date) {
            last = item.date;
            html += `<h4>${historyDateLabel(last)}</h4>`;
        }
        const kcal = item.foods.reduce((sum, f) => sum + Number(f.calories || 0), 0);
        const names = item.foods.map(f => f.name).join(', ');
        html += `<button type="button" class="past-meal" id="past-meal-${i}" onclick="reviewHistoryMeal(${i})">
            ${foodIconHtml(item.foods[0], 'sm')}
            <span><strong>${MEAL_LABELS[item.meal]}</strong><small>${escapeHTML(names)}</small></span>
            <b>${plotNumber(kcal)} kcal</b>${svgIcon('chevron-right')}</button>`;
    }
    container.innerHTML = html || `<p class="history-empty">${pastMeals.length
        ? 'No matches. Try another food or meal.' : 'Meals you log will appear here.'}</p>`;
}

function reviewHistoryMeal(index: number): void {
    const item = pastMeals[index];
    if (!item) return;
    activeReview = { kind: 'history', index };
    historyPortions = item.foods.map(source => ({
        source, food: source, factor: 1, selected: !historyScope?.foodKey || historyFoodKey(source) === historyScope.foodKey
    }));
    showPortionReview(domEl('history-date').value, domEl('history-meal').value,
        `${historyDateLabel(item.date)} · ${MEAL_LABELS[item.meal]}`);
}

function reviewSelectedFoods(): void {
    if (!selectedSearchFoods.length) return;
    // Retain the actual search objects and edits across Back and new queries.
    const draft = searchReviewDraft ??= {
        date: appState.currentDate, meal: currentSearchMealSlot, portions: new Map<FoodItem, HistoryPortion>()
    };
    activeReview = { kind: 'search' };
    historyPortions = selectedSearchFoods.map(food => {
        const previous = draft.portions.get(food);
        if (previous) return previous;
        const source = defaultPortionFood(food);
        const catalogKey = bowlCatalogKey(food);
        if (catalogKey) source.catalogKey = catalogKey;
        const part = { source, food: source, factor: 1, selected: true };
        draft.portions.set(food, part);
        return part;
    });
    showPortionReview(draft.date, draft.meal, 'Selected foods');
}

function showPortionReview(date: string, meal: MealSlot, heading: string, note = ''): void {
    const editing = activeReview?.kind === 'plan';
    domEl('history-date').value = date;
    domEl('history-meal').value = meal;
    const body = domEl('history-review');
    const title = editing ? `${historyDateLabel(date)} · ${heading}` : heading;
    body.innerHTML = `<h4>${escapeHTML(title)}</h4>` +
        (note ? `<p class="plan-note">${escapeHTML(note)}</p>` : '') +
        historyPortions.map(({ source, selected }, i) => {
            const name = escapeHTML(source.name);
            return `<div class="history-portion">
                <label><input type="checkbox" ${selected ? 'checked' : ''} onchange="chooseHistoryFood(${i},this.checked)">
                <span><strong>${name}</strong><small id="history-size-${i}"></small></span></label>
                <div class="portion-step">
                    <button type="button" id="history-less-${i}" aria-label="Less ${name}" onclick="adjustHistoryFood(${i},-0.5)">${svgIcon('minus')}</button>
                    <span id="history-factor-${i}"></span>
                    <button type="button" id="history-more-${i}" aria-label="More ${name}" onclick="adjustHistoryFood(${i},0.5)">${svgIcon('plus')}</button>
                </div></div>`;
        }).join('');
    setHistoryStage(true);
    if (editing) {
        domEl('history-destination').classList.add('hidden');
        domEl('history-title').textContent = 'Edit plan';
        body.innerHTML += '<button type="button" class="plan-remove" onclick="removeMealPlan()">Remove plan</button>';
    }
    if (activeReview?.kind !== 'history') showOverlay('modal-meal-history', { focus: false });
    body.scrollTop = 0;
    historyPortions.forEach((_, i) => syncHistoryFood(i));
    updateHistoryTotals();
    const focus = editing ? byId('history-review')?.querySelector<HTMLInputElement>('input') : byId('history-meal');
    focus?.focus?.({ preventScroll: true });
}

function syncHistoryFood(index: number): void {
    const { food, factor, selected } = historyPortions[index];
    domEl(`history-size-${index}`).textContent = `${formatAmount(food.servingSize)} ${food.servingUnit} · ${plotNumber(food.calories)} kcal`;
    domEl(`history-factor-${index}`).textContent = `${factor}×`;
    domEl(`history-less-${index}`).disabled = !selected || factor <= 0.5;
    domEl(`history-more-${index}`).disabled = !selected || factor >= 4;
}

function chooseHistoryFood(index: number, selected: boolean): void {
    historyPortions[index].selected = selected;
    syncHistoryFood(index);
    updateHistoryTotals();
}

function adjustHistoryFood(index: number, delta: number): void {
    const part = historyPortions[index];
    if (!part?.selected) return;
    const factor = Math.max(0.5, Math.min(4, part.factor + delta));
    try {
        part.food = factor === 1 ? part.source : scaleFoodPortion(part.source, part.source.servingSize * factor);
        part.factor = factor;
    } catch {
        showToast('This serving cannot be scaled to that size.', true);
        return;
    }
    syncHistoryFood(index);
    updateHistoryTotals();
}

function updateHistoryTotals(): void {
    const date = domEl('history-date').value;
    const parts = historyPortions.filter(p => p.selected);
    const sum = (key: 'calories' | 'protein' | 'carbs' | 'fats') =>
        parts.reduce((n, p) => n + Number(p.food[key] || 0), 0);
    const meal: MealSlot = domEl('history-meal').value;
    const valid = isValidDateKey(date) && MEAL_KEYS.includes(meal);
    const editing = activeReview?.kind === 'plan';
    const existing = valid && mealPlan(date, meal);
    const left = valid ? dayGoal(date) - dayTotals(date).calories - sum('calories') : 0;
    const planBtn = domEl('history-plan');
    const logBtn = domEl('history-add');
    planBtn.disabled = logBtn.disabled = !valid || !parts.length;
    planBtn.classList.toggle('hidden', valid && date < localDateKey() && !editing);
    logBtn.classList.toggle('hidden', editing && date > localDateKey());
    planBtn.textContent = editing ? 'Save plan' : existing ? 'Replace plan' : 'Plan for later';
    logBtn.textContent = !valid ? 'Add to diary' : editing || date === localDateKey()
        ? `Log ${MEAL_LABELS[meal].toLowerCase()}` : `Log · ${historyDateLabel(date)}`;
    const replacement = left - (existing ? pendingEnergy(date, meal) : 0);
    const projection = !valid ? '' : editing ? planProjection(date, sum('calories'), meal)
        : existing && date >= localDateKey()
        ? `<small>If replacing plan · ${plotNumber(Math.abs(replacement))} kcal ${replacement < 0 ? 'over' : 'left'} after plans</small>`
        : planProjection(date, sum('calories'));
    const balance = editing ? '' :
        `${plotNumber(Math.abs(left))} kcal ${left < 0 ? 'over goal' : 'left'} after adding`;
    domEl('history-totals').innerHTML = !valid ? 'Choose a valid date.' : !parts.length ? 'Select a food to add.' :
        `<div><b>${plotNumber(sum('calories'))} kcal</b>${balance}</div>
        <small>${plotNumber(sum('protein'))} g protein · ${plotNumber(sum('carbs'))} g carbs · ${plotNumber(sum('fats'))} g fat</small>
        ${projection}`;
}

function finishMealReview(): void {
    const fromSearch = activeReview?.kind === 'search';
    closeMealHistory();
    if (fromSearch) closeFoodSearchModal();
    if (isOverlayOpen('modal-log')) closeLogSheet();
}

function reviewedMeal() {
    const date: string = domEl('history-date').value;
    const meal: MealSlot = domEl('history-meal').value;
    const foods = historyPortions.filter(p => p.selected).map(p => p.food);
    if (!activeReview || !isValidDateKey(date) || !MEAL_KEYS.includes(meal) || !foods.length) return;
    if (activeReview.kind === 'plan' && (activeReview.date !== date || activeReview.meal !== meal)) return;
    return { date, meal, foods, review: activeReview };
}

function saveReviewedPlan(): void {
    const selection = reviewedMeal();
    if (!selection) return;
    const { date, meal, foods, review } = selection;
    if (date < localDateKey() && review.kind !== 'plan') return;
    const previous = review.kind === 'plan' ? review.plan : mealPlan(date, meal);
    const save = (): void => {
        if (activeReview !== review || !persistMealPlan(date, meal, foods, previous)) return;
        finishMealReview();
        renderAll();
        showToast(`${MEAL_LABELS[meal]} planned · ${historyDateLabel(date)}`);
    };
    if (previous && review.kind !== 'plan') {
        openConfirmDialog({
            title: `Replace planned ${MEAL_LABELS[meal].toLowerCase()}?`,
            message: `${historyDateLabel(date)} · ${previous.foods.map(f => f.name).join(', ')} (${plotNumber(mealEnergy(previous.foods))} kcal). Your logged foods will stay the same.`,
            confirmLabel: 'Replace plan', onConfirm: save
        });
    } else save();
}

function addHistoryMeal(): void {
    const selection = reviewedMeal();
    if (!selection) return;
    const { date, meal, foods, review } = selection;
    const plan = review.kind === 'plan' ? review.plan : undefined;
    const add = (): void => {
        if (activeReview === review) commitReviewedFoods(date, meal, foods, plan);
    };
    if (plan && matchingPlanFoods(date, meal, foods).some(Boolean)) {
        openConfirmDialog({
            title: 'Log matching foods again?',
            message: 'This meal already contains some of the selected foods. Go back to uncheck them or add another serving.',
            confirmLabel: 'Log again', onConfirm: add
        });
    } else add();
}

type FoodReportView = 'meals' | 'foods' | 'compare';
const FOOD_REPORT_METRICS = {
    calories: 'Calories', protein: 'Protein', carbs: 'Total carbs', fats: 'Fat', fiber: 'Fiber', sugar: 'Sugar'
};
type FoodReportMetric = keyof typeof FOOD_REPORT_METRICS;

let foodReportOpen = false;
let foodReportView: FoodReportView = 'meals';
let foodReportScopes: HistoryScope[] = [];

function toggleFoodReport(): void {
    foodReportOpen = !foodReportOpen;
    domEl('food-report-toggle').setAttribute('aria-expanded', String(foodReportOpen));
    domEl('food-report').classList.toggle('hidden', !foodReportOpen);
    renderFoodBreakdown();
}

function setFoodReport(view: FoodReportView): void {
    foodReportView = view;
    renderFoodBreakdown();
}

function openReportMeals(index: number): void {
    if (foodReportScopes[index]) openMealHistory(foodReportScopes[index]);
}

function foodReportPeriod(days: number, endKey: string) {
    const end = parseLocalDate(endKey);
    const logged = new Map<string, DayTotalsSummary>();
    for (let offset = 0; offset < days; offset++) {
        const key = localDateKey(localDayOffset(-offset, end));
        const totals = dayTotals(key);
        if (totals.calories > 0) logged.set(key, totals);
    }
    const dateLabel = (date: Date) => date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const label = days === 1 ? dateLabel(end) : `${dateLabel(localDayOffset(1 - days, end))} – ${dateLabel(end)}`;
    const coverage = days === 1 ? (logged.size ? 'Logged' : 'No entries') : `${logged.size} of ${days} days logged`;
    function average(metric: FoodReportMetric): number | null {
        if (!logged.size) return null;
        let sum = 0;
        for (const day of logged.values()) sum += day[metric];
        return sum / logged.size;
    }
    return { label, coverage, logged, average };
}

function foodReportAmount(value: number, metric: FoodReportMetric): string {
    if (metric === 'calories') return `${plotNumber(value)} kcal`;
    return `${value.toLocaleString('en-US', { maximumFractionDigits: 1 })} g`;
}

function compareFoodPeriods(win: InsightsWindowInfo, current: ReturnType<typeof foodReportPeriod>): string {
    const previousEnd = localDateKey(localDayOffset(-win.days, parseLocalDate(win.endKey)));
    const previous = foodReportPeriod(win.days, previousEnd);
    const heading = `<div class="period-pair">${[previous, current].map(p =>
        `<div><b>${p.label}</b><small>${p.coverage}</small></div>`).join('')}</div>`;
    if (!previous.logged.size || !current.logged.size) {
        return heading + '<p class="history-empty">Log food in both periods to compare daily averages.</p>';
    }
    const rows = (Object.keys(FOOD_REPORT_METRICS) as FoodReportMetric[]).map(metric => {
        const prev = previous.average(metric)!;
        const now = current.average(metric)!;
        const precision = metric === 'calories' ? 1 : 10;
        const delta = (Math.round(now * precision) - Math.round(prev * precision)) / precision;
        const sign = delta < 0 ? '−' : delta > 0 ? '+' : '';
        return `<tr><th scope="row">${FOOD_REPORT_METRICS[metric]}</th>
            <td>${foodReportAmount(prev, metric)}</td><td>${foodReportAmount(now, metric)}</td>
            <td>${sign}${foodReportAmount(Math.abs(delta), metric)}</td></tr>`;
    }).join('');
    return heading + `<table><caption>Daily averages on logged days</caption>
        <thead><tr><th>Nutrient</th><th>Prior</th><th>Selected</th><th>Change</th></tr></thead>
        <tbody>${rows}</tbody></table>`;
}

function renderFoodBreakdown(limit = 5): void {
    if (!foodReportOpen) return;
    const win = activeInsightsWindow();
    const current = foodReportPeriod(win.days, win.endKey);
    const body = domEl('food-report-body');
    foodReportScopes = [];
    for (const view of ['meals', 'foods', 'compare']) {
        const btn = domEl(`report-${view}`);
        btn.setAttribute('aria-pressed', String(view === foodReportView));
        btn.classList.toggle('is-active', view === foodReportView);
    }
    domEl('food-report-options').classList.toggle('hidden', foodReportView === 'compare');
    if (foodReportView === 'compare') {
        body.innerHTML = compareFoodPeriods(win, current);
        return;
    }
    const metric: FoodReportMetric = domEl('food-report-metric').value || 'calories';
    const dates = new Set(current.logged.keys());
    const byMeal = foodReportView === 'meals';
    const groups = new Map<string, { label: string; amount: number; meal?: MealSlot; foodKey?: string }>();
    let total = 0;
    for (const date of dates) {
        const meals = getDayLog(date).meals;
        for (const meal of MEAL_KEYS) {
            for (const food of meals?.[meal] || []) {
                const amount = Number(food[metric]) || 0;
                if (amount <= 0) continue;
                const key = byMeal ? meal : historyFoodKey(food);
                const label = byMeal ? MEAL_LABELS[meal] : [food.name, food.brand].filter(Boolean).join(' · ');
                const group = groups.get(key) || { label, amount: 0, ...(byMeal ? { meal } : { foodKey: key }) };
                group.amount += amount;
                groups.set(key, group);
                total += amount;
            }
        }
    }
    domEl('food-report-days').innerHTML = `<b>${foodReportAmount(total, metric)} total</b><small>${dates.size} day${dates.size === 1 ? '' : 's'} logged</small>`;
    const sorted = [...groups.values()].sort((a, b) => b.amount - a.amount);
    const rows = sorted.slice(0, limit).map(({ label, amount, meal, foodKey }, i) => {
        const pct = amount / total * 100;
        foodReportScopes.push({ label: `${label} · ${current.label}`, dates, meal, foodKey });
        return `<button class="food-source" type="button" onclick="openReportMeals(${i})">
            <span><strong>${escapeHTML(label)}</strong><b>${foodReportAmount(amount, metric)} · ${pct < 1 ? '&lt;1' : Math.round(pct)}%</b></span>
            <span class="food-track"><i style="width:${pct}%"></i></span>${svgIcon('chevron-right')}</button>`;
    }).join('');
    const more = sorted.length > limit
        ? `<button type="button" class="history-link" onclick="renderFoodBreakdown(${limit + 10})">Show more foods</button>` : '';
    body.innerHTML = rows ? rows + more : `<p class="history-empty">No ${FOOD_REPORT_METRICS[metric].toLowerCase()} recorded in this period.</p>`;
}
