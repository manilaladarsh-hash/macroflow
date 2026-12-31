interface GroceryPlanChoice {
    date: string;
    meal: MealSlot;
    plan: MealPlan;
    selected: boolean;
}

let groceryPlanChoices: GroceryPlanChoice[] = [];

function closePlanGroceries(): void {
    groceryPlanChoices = [];
    byId('grocery-gen-plans')?.setAttribute('aria-expanded', 'false');
    byId('grocery-upcoming')?.classList.add('hidden');
}

function togglePlanGroceries(): void {
    const panel = domEl('grocery-upcoming');
    if (!panel.classList.contains('hidden')) return closePlanGroceries();
    groceryPlanChoices = [];
    const today = new Date();
    for (let i = 0; i < 7; i++) {
        const date = localDateKey(localDayOffset(i, today));
        for (const meal of MEAL_KEYS) {
            const plan = mealPlan(date, meal);
            if (plan) groceryPlanChoices.push({ date, meal, plan, selected: true });
        }
    }
    panel.classList.remove('hidden');
    domEl('grocery-gen-plans').setAttribute('aria-expanded', 'true');
    domEl('grocery-pick').innerHTML = groceryPlanChoices.map(({ date, meal, plan }, i) =>
        `<label><input type="checkbox" checked onchange="chooseGroceryPlan(${i},this.checked)">
            <span><b>${historyDateLabel(date)} · ${MEAL_LABELS[meal]}</b>
            <small>${escapeHTML(plan.foods.map(f => f.name).join(', '))}</small></span></label>`
    ).join('') || '<p>No meals planned for the next seven days. Choose Plan for later in Past meals or when reviewing selected foods.</p>';
    previewPlanGroceries();
}

function chooseGroceryPlan(index: number, selected: boolean): void {
    if (!groceryPlanChoices[index]) return;
    groceryPlanChoices[index].selected = selected;
    previewPlanGroceries();
}

// Convert only exact mass/volume units. Keep cooked weights, count units,
// brands and different preparations distinct. Never estimate raw quantities.
function groceryAmount(food: FoodItem): [number, string] {
    const unit = food.servingUnit.trim().toLowerCase();
    const size = food.servingSize;
    switch (unit) {
        case 'g': case 'gram': case 'grams': return [size, 'g'];
        case 'kg': case 'kilogram': case 'kilograms': return [size * 1000, 'g'];
        case 'ml': case 'milliliter': case 'milliliters': return [size, 'ml'];
        case 'l': case 'liter': case 'liters': return [size * 1000, 'ml'];
        default: return [size, unit];
    }
}

function planGroceryItems(choices: GroceryPlanChoice[]): GroceryItem[] {
    const buckets = new Map<string, { food: FoodItem; quantity: number; unit: string }>();
    for (const { plan, selected } of choices) {
        if (!selected) continue;
        for (const food of plan.foods) {
            const [quantity, unit] = groceryAmount(food);
            const key = JSON.stringify([historyFoodKey(food), unit, food.barcode || '']);
            const bucket = buckets.get(key) || { food, quantity: 0, unit };
            bucket.quantity += quantity;
            buckets.set(key, bucket);
        }
    }
    const previous = new Map((appState.groceryList || []).filter(item => !item.custom && item.ingredientKey)
        .map(item => [item.ingredientKey, item]));
    const items: GroceryItem[] = [];
    for (const [key, { food, quantity, unit }] of buckets) {
        const last = previous.get(key);
        const plannedQuantity = Math.round(quantity * 10000) / 10000;
        const checked = Boolean(last?.checked && (last.plannedQuantity || 0) >= plannedQuantity);
        const amountText = unit === 'g' && plannedQuantity >= 1000 ? `${formatAmount(plannedQuantity / 1000)} kg`
            : unit === 'ml' && plannedQuantity >= 1000 ? `${formatAmount(plannedQuantity / 1000)} L`
            : `${formatAmount(plannedQuantity)} ${unit}`;
        items.push({
            id: last?.id || `plan_${fnv1aBase36(key)}_${items.length}`,
            name: [food.name, food.brand].filter(Boolean).join(' · '),
            category: categorizeGroceryFood(food), ingredientKey: key, amountText, plannedQuantity, checked
        });
    }
    return items.sort((a, b) => GROCERY_CATEGORY_ORDER.indexOf(a.category) - GROCERY_CATEGORY_ORDER.indexOf(b.category)
        || a.name.localeCompare(b.name));
}

function previewPlanGroceries(): void {
    const items = planGroceryItems(groceryPlanChoices);
    const count = groceryPlanChoices.filter(choice => choice.selected).length;
    const box = domEl('grocery-preview');
    const make = domEl('grocery-make');
    make.disabled = !items.length;
    make.classList.toggle('hidden', !groceryPlanChoices.length);
    make.textContent = (appState.groceryList || []).some(g => !g.custom) ? 'Update shopping list' : 'Make shopping list';
    if (!count) {
        box.textContent = groceryPlanChoices.length ? 'Select at least one meal.' : '';
        return;
    }
    box.innerHTML = `<h4>${count} meal${count === 1 ? '' : 's'} · ${items.length} item${items.length === 1 ? '' : 's'}</h4>` +
        items.map(g => `<div><span>${g.checked ? svgIcon('check') : ''}${escapeHTML(g.name)}</span><b>${escapeHTML(g.amountText)}</b></div>`).join('') +
        '<small>Replaces generated items. Keeps items added by hand.</small>';
}

function applyPlanGroceries(): void {
    for (const choice of groceryPlanChoices) {
        if (choice.selected && (!planIsCurrent(choice.date, choice.meal, choice.plan) || choice.date < localDateKey())) {
            closePlanGroceries();
            togglePlanGroceries();
            return;
        }
    }
    const items = planGroceryItems(groceryPlanChoices);
    if (!items.length) return;
    const custom = (appState.groceryList || []).filter(g => g.custom);
    if (!commitMealChanges({ groceryList: [...items, ...custom] })) return;
    closePlanGroceries();
    renderGroceryListModal();
    domEl('grocery-gen-plans').focus?.({ preventScroll: true });
    showToast(`Shopping list updated · ${items.length} from plans`);
}
