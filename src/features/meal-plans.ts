// A plan is a snapshot. Intake, food history and exports only read dailyLogs.
function isValidPlanFood(food: FoodItem): boolean {
    if (!food || typeof food.name !== 'string' || !food.name.trim() ||
        typeof food.servingUnit !== 'string' || !food.servingUnit.trim()) return false;
    const amount = (n: unknown): boolean => typeof n === 'number' && Number.isFinite(n) && n >= 0;
    const nutrients = (f: FoodItem | Record<string, any>): boolean =>
        amount(f.servingSize) && f.servingSize > 0 &&
        [f.calories, f.protein, f.carbs, f.fats].every(amount) &&
        [f.fiber, f.netCarbs, f.sugar, f.addedSugar, f.saturatedFat].every(n => n == null || amount(n)) &&
        (f.micros == null || (typeof f.micros === 'object' && !Array.isArray(f.micros) &&
            Object.values(f.micros).every(amount)));
    return nutrients(food) && (!food.portionBase || nutrients(food.portionBase));
}

function planFoodSnapshot(food: FoodItem): FoodItem {
    const copy: FoodItem = JSON.parse(JSON.stringify(food));
    delete copy.id;
    delete copy.timestamp;
    delete copy.loggedAt;
    delete copy.recurringId;
    return copy;
}

function mealPlan(date: string, meal: MealSlot): MealPlan | undefined {
    return appState.mealPlans?.[date]?.[meal];
}

function changedPlans(date: string, meal: MealSlot, next?: MealPlan): MealPlans {
    const plans = { ...appState.mealPlans };
    const slots = { ...plans[date] };
    if (next) slots[meal] = next;
    else delete slots[meal];
    if (Object.keys(slots).length) plans[date] = slots;
    else delete plans[date];
    return plans;
}

function planIsCurrent(date: string, meal: MealSlot, expected?: MealPlan): boolean {
    const current = mealPlan(date, meal);
    if (current?.id === expected?.id && current?.revision === expected?.revision) return true;
    showToast('This plan changed. Reopen it to see the latest portions.', true);
    return false;
}

function mealEnergy(foods: FoodItem[]): number {
    return foods.reduce((total, food) => total + Number(food.calories || 0), 0);
}

function pendingEnergy(date: string, except?: MealSlot): number {
    return MEAL_KEYS.reduce((sum, m) => sum + (m === except ? 0 : mealEnergy(mealPlan(date, m)?.foods || [])), 0);
}

// Preview an optional replacement without counting the old version too.
function planProjection(date: string, extra = 0, replacing?: MealSlot): string {
    const slots = MEAL_KEYS.filter(m => m === replacing || mealPlan(date, m));
    if (!slots.length) return '';
    const pending = pendingEnergy(date, replacing);
    const left = Math.round(dayGoal(date) - dayTotals(date).calories - pending - extra);
    const label = slots.length > 1 ? 'all plans' : MEAL_LABELS[slots[0]].toLowerCase();
    return `<span class="plan-projection"><span>After ${label}</span><b>${plotNumber(Math.abs(left))} kcal ${left < 0 ? 'over' : 'left'}</b></span>`;
}

function renderPlannedMeal(meal: MealSlot): void {
    const el = byId(`planned-${meal}`);
    if (!el) return;
    const date = appState.currentDate;
    const plan = mealPlan(date, meal);
    el.classList.toggle('hidden', !plan);
    if (!plan) {
        el.innerHTML = '';
        return;
    }
    const names = plan.foods.map(f => f.name).join(', ');
    const protein = plan.foods.reduce((sum, f) => sum + f.protein, 0);
    const label = MEAL_LABELS[meal].toLowerCase();
    el.innerHTML = `<div class="planned-info">${foodIconHtml(plan.foods[0], 'sm')}
        <div><strong>${escapeHTML(names)}</strong>
        <small><b>Planned</b> · ${plotNumber(mealEnergy(plan.foods))} kcal · ${plotNumber(protein)} g protein</small></div></div>
        ${planProjection(date)}
        <div class="planned-actions">
            <button type="button" class="history-link" onclick="editMealPlan('${meal}')" aria-label="Edit ${label} plan">Edit plan</button>
            ${date <= localDateKey() ? `<button type="button" class="btn btn-primary" onclick="logMealPlan('${meal}')">Log ${label}</button>` : ''}
        </div>`;
}

function persistMealPlan(date: string, meal: MealSlot, foods: FoodItem[], previous?: MealPlan): boolean {
    if (!isValidDateKey(date) || !MEAL_KEYS.includes(meal) || !foods.length ||
        (!previous && date < localDateKey()) || !planIsCurrent(date, meal, previous)) return false;
    if (!foods.every(isValidPlanFood)) {
        showToast('Check the serving sizes and nutrients before saving.', true);
        return false;
    }
    const plan: MealPlan = {
        id: previous?.id || createDiaryEntryId(),
        revision: (previous?.revision || 0) + 1,
        foods: foods.map(planFoodSnapshot)
    };
    return commitMealChanges({ mealPlans: changedPlans(date, meal, plan) });
}

function removeMealPlan(): void {
    const review = activeReview;
    if (review?.kind !== 'plan') return;
    const { date, meal, plan } = review;
    if (!planIsCurrent(date, meal, plan) || !commitMealChanges({ mealPlans: changedPlans(date, meal) })) return;
    closeMealHistory();
    renderAll();
    showToast('Plan removed.', false, {
        label: 'Undo',
        onClick: () => {
            if (!planIsCurrent(date, meal)) return;
            if (commitMealChanges({ mealPlans: changedPlans(date, meal, plan) })) renderAll();
        }
    });
}

function matchingPlanFoods(date: string, meal: MealSlot, foods: FoodItem[]): boolean[] {
    const logged = (getDayLog(date).meals[meal] || []).map(historyFoodKey);
    return foods.map(f => {
        const i = logged.indexOf(historyFoodKey(f));
        if (i < 0) return false;
        logged.splice(i, 1);
        return true;
    });
}

function editMealPlan(meal: MealSlot, checkMatches = false): void {
    const date = appState.currentDate;
    const plan = mealPlan(date, meal);
    if (!plan) return;
    const matches = matchingPlanFoods(date, meal, plan.foods);
    const hasMatches = matches.some(Boolean);
    activeReview = { kind: 'plan', date, meal, plan };
    historyPortions = plan.foods.map((source, i) => ({
        source, food: source, factor: 1, selected: !(checkMatches && matches[i])
    }));
    const note = hasMatches ? (checkMatches
        ? 'Matching foods are already logged. We unchecked them to avoid duplicates. Check them to log again, or remove the plan if you’re done.'
        : 'Some foods are already logged. Check the portions before logging again.') : '';
    showPortionReview(date, meal, 'Planned ' + MEAL_LABELS[meal].toLowerCase(), note);
}

function logMealPlan(meal: MealSlot): void {
    const date = appState.currentDate;
    const plan = mealPlan(date, meal);
    if (!plan || date > localDateKey()) return;
    if (matchingPlanFoods(date, meal, plan.foods).some(Boolean)) {
        editMealPlan(meal, true);
        return;
    }
    commitReviewedFoods(date, meal, plan.foods, plan);
}

function withMealEntries(date: string, meal: MealSlot, entries: FoodItem[]): Record<string, DayLog> {
    const log = getDayLog(date);
    return { ...appState.dailyLogs, [date]: { ...log, meals: { ...log.meals, [meal]: entries } } };
}

// Batch additions and plan confirmations use the same normalization and
// staged write. A failed write leaves the review and the previous plan intact.
function commitReviewedFoods(date: string, meal: MealSlot, foods: FoodItem[], plan?: MealPlan): void {
    if (!isValidDateKey(date) || !MEAL_KEYS.includes(meal) || !foods.length ||
        (plan && (date > localDateKey() || !planIsCurrent(date, meal, plan)))) return;
    const entries = foods.map(food => prepareDiaryFood(planFoodSnapshot(food)));
    const dailyLogs = withMealEntries(date, meal, [...(getDayLog(date).meals[meal] || []), ...entries]);
    const previousFrequency = appState.foodFrequency;
    const state = { ...appState, foodFrequency: { ...previousFrequency } };
    for (const entry of entries) updateFoodMemory(entry, meal, date, state);
    if (!commitMealChanges({
        dailyLogs, foodFrequency: state.foodFrequency,
        ...(plan ? { mealPlans: changedPlans(date, meal) } : {})
    })) return;
    if (activeReview) finishMealReview();
    renderAll();
    showToast(`Added to ${MEAL_LABELS[meal].toLowerCase()} · ${historyDateLabel(date)}`, false,
        mealAdditionUndo(entries.map(e => e.id), meal, date, plan, previousFrequency));
}
