// Match a measured portion only to its original catalog food. Some local
// staples have no ID, so use their full preparation name and nutrition basis.
function bowlCatalogKey(food: FoodItem): string | undefined {
    if (!/^g(rams?)?$/i.test(food.servingUnit || '')) return;
    if (typeof food.catalogKey === 'string' && food.catalogKey.startsWith('bowl:')) return food.catalogKey;
    const identity = [food.name, food.brand || '', food.store || '', food.source || ''];
    const id = String(food.id || '');
    if (food.barcode) return 'bowl:' + JSON.stringify(['barcode', food.barcode, ...identity]);
    if (id && !/^entry_|^\d{12,}_/.test(id)) return 'bowl:' + JSON.stringify(['catalog', id, ...identity]);
    const basis = food.portionBase || food;
    const same = localFoodDatabase.find(item => item.name === food.name && item.servingUnit === food.servingUnit &&
        (item.brand || '') === (food.brand || '') && (item.store || '') === (food.store || '') &&
        (item.source || '') === (food.source || '') &&
        item.servingSize === basis.servingSize && item.calories === basis.calories &&
        item.protein === basis.protein && item.carbs === basis.carbs && item.fats === basis.fats);
    if (!same) return;
    return 'bowl:' + JSON.stringify(['staple', ...identity, same.servingSize, same.calories, same.protein, same.carbs, same.fats]);
}

function validBowlWeight(grams: unknown): grams is number {
    return typeof grams === 'number' && Number.isFinite(grams) && grams >= 0.01 && grams <= 2000;
}

function reviewPortionOptions(food: FoodItem): PortionOption[] {
    const options = buildPortionOptions(food);
    const key = bowlCatalogKey(food);
    const grams = key ? appState.myBowls?.[key] : undefined;
    if (validBowlWeight(grams)) {
        options.splice(1, 0, {
            id: 'my-bowl', label: `My bowl · ${formatAmount(grams)} g`, size: grams, defaultAmount: 1, step: 0.5
        });
    }
    return options;
}

function renderReviewUnits(): void {
    if (!reviewState) return;
    const select = domEl('review-unit');
    select.innerHTML = reviewState.options.map(o =>
        `<option value="${escapeHTML(o.id)}">${escapeHTML(o.label)}</option>`).join('');
    select.value = reviewState.optionId;
    const key = bowlCatalogKey(reviewState.food);
    domEl('personal-portion').classList.toggle('hidden', !key);
    if (key) {
        const weight = appState.myBowls?.[key];
        domEl('bowl-link').textContent = weight ? `Edit my bowl · ${formatAmount(weight)} g` : 'Save as my bowl';
        domEl('bowl-forget').classList.toggle('hidden', !weight);
    }
    closeBowlEditor();
}

function closeBowlEditor(): void {
    domEl('bowl-editor').classList.add('hidden');
    domEl('bowl-open').classList.remove('hidden');
    domEl('bowl-open').setAttribute('aria-expanded', 'false');
}

function openBowlEditor(): void {
    if (!reviewState) return;
    const key = bowlCatalogKey(reviewState.food);
    if (!key) return;
    const input = domEl('bowl-grams');
    input.value = appState.myBowls?.[key] ||
        formatAmount(Number(domEl('review-amount').value) * currentReviewOption().size);
    domEl('bowl-editor').classList.remove('hidden');
    domEl('bowl-open').classList.add('hidden');
    domEl('bowl-open').setAttribute('aria-expanded', 'true');
    previewBowlWeight();
    input.focus?.();
    input.select?.();
}

function previewBowlWeight(): void {
    if (!reviewState) return;
    const grams = Number(domEl('bowl-grams').value);
    let sample: FoodItem | undefined;
    if (validBowlWeight(grams)) {
        try { sample = scaleFoodPortion(reviewState.food, grams); } catch { /* Invalid serving basis. */ }
    }
    domEl('bowl-impact').textContent = sample
        ? `1 bowl · ${plotNumber(sample.calories)} kcal. Only for this food.`
        : 'Enter a weight between 0.01 and 2,000 g.';
    domEl('bowl-save').disabled = !sample;
}

function saveBowlWeight(): void {
    if (!reviewState) return;
    const key = bowlCatalogKey(reviewState.food);
    const grams = Number(domEl('bowl-grams').value);
    previewBowlWeight();
    if (!key || !validBowlWeight(grams) || domEl('bowl-save').disabled) return;
    if (!commitMealChanges({ myBowls: { ...appState.myBowls, [key]: grams } })) return;
    reviewState.options = reviewPortionOptions(reviewState.food);
    reviewState.optionId = 'my-bowl';
    domEl('review-amount').value = 1;
    renderReviewUnits();
    renderFoodReview();
    domEl('review-unit').focus?.({ preventScroll: true });
    showToast('My bowl saved for this food.');
}

function forgetBowl(): void {
    if (!reviewState) return;
    const key = bowlCatalogKey(reviewState.food);
    if (!key) return;
    const myBowls = { ...appState.myBowls };
    delete myBowls[key];
    if (!commitMealChanges({ myBowls })) return;
    const current = currentReviewOption();
    reviewState.options = reviewPortionOptions(reviewState.food);
    if (current.id === 'my-bowl') {
        const next = reviewState.options.find(o => o.id === 'unit') || reviewState.options[0];
        reviewState.optionId = next.id;
        const amount = domEl('review-amount');
        amount.value = formatAmount(Number(amount.value) * current.size / next.size);
    }
    renderReviewUnits();
    renderFoodReview();
    domEl('review-unit').focus?.({ preventScroll: true });
    showToast('My bowl removed.');
}
