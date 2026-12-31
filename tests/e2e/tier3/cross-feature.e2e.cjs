'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const {
    bootApp,
    plain,
    decodeHtmlEntities,
    readIndexHtml,
    extractHtmlButtonsInContainer,
    extractDescribeExampleButtons,
    extractRowNames,
    assertGlobalFunction,
    clickCspElement,
    runOfflineSearch,
    runInTimezoneSubprocess,
    findTopMatch,
    searchStaples,
    searchStaplesByCuisine,
    listCuisines,
    fullStapleFoods,
    initialStapleFoods,
    parseNaturalMeal
} = require('../helpers.cjs');
const {
    CANONICAL_REGIONS,
    CANONICAL_MICRO_KEYS,
    RAW_NDB_BLEED_RE
} = require('../lib/contracts.cjs');
const {
    assertAdvisorSafety
} = require('../lib/dq-validator.cjs');

// ============================================================================
// Tier 3 — 26 Cross-Feature Pairwise Combination Tests ([T3-01]..[T3-26])
// ============================================================================

test('[T3-01] F17 x F9/F12 x F4: Cuisine Chip + High-Protein Density + Text Query intersection', async () => {
    const app = bootApp({ mode: 'wasm' });
    const byName = new Map(fullStapleFoods(app).map(f => [f.name, f]));

    const paneerRes = await runOfflineSearch(app, { query: 'paneer', cuisine: 'Indian', density: 'high_protein' });
    const paneerItems = extractRowNames(paneerRes.container).map(n => byName.get(n)).filter(Boolean);
    assert.ok(paneerItems.length >= 2, `Expected >= 2 Indian high_protein paneer results, got ${paneerItems.length}`);
    for (let i = 0; i < paneerItems.length; i++) {
        assert.equal(paneerItems[i].region, 'Indian');
        assert.ok(paneerItems[i].protein >= 5);
        if (i > 0) {
            const prev = paneerItems[i - 1].protein / Math.max(1, paneerItems[i - 1].calories);
            const cur = paneerItems[i].protein / Math.max(1, paneerItems[i].calories);
            assert.ok(prev + 1e-6 >= cur, 'High-protein density sort violated');
        }
    }

    const chkRes = await runOfflineSearch(app, { query: 'chicken', cuisine: 'Indian', density: 'high_protein' });
    const chkItems = extractRowNames(chkRes.container).map(n => byName.get(n)).filter(Boolean);
    assert.ok(chkItems.length >= 2, `Expected >= 2 Indian high_protein chicken results, got ${chkItems.length}`);
    assert.ok(chkItems.every(f => f.region === 'Indian' && f.protein >= 5));
});

test('[T3-02] F17 x F10/F12: Cuisine Chip pagination -> High-Fiber Density reset & sort order', () => {
    const app = bootApp({ mode: 'wasm' });
    assertGlobalFunction(app, 'setSearchCuisineFilter', 'T3-02');
    assertGlobalFunction(app, 'loadMoreSearchResults', 'T3-02');
    const byName = new Map(fullStapleFoods(app).map(f => [f.name, f]));
    const container = app.document.getElementById('search-results-container');

    app.run('openFoodSearchModal("lunch")');
    app.run('setSearchCuisineFilter("Indian")');
    assert.equal(extractRowNames(container).length, 30);

    app.run('loadMoreSearchResults()');
    assert.equal(extractRowNames(container).length, 60);

    app.run('setSearchDensityFilter("high_fiber")');
    const items = extractRowNames(container).map(n => byName.get(n)).filter(Boolean);
    assert.ok(items.length >= 5 && items.length <= 30, `Expected 5..30 paginated Indian high_fiber items, got ${items.length}`);
    for (let i = 0; i < items.length; i++) {
        assert.equal(items[i].region, 'Indian');
        assert.ok(items[i].fiber >= 2.5, `"${items[i].name}" fiber=${items[i].fiber} < 2.5`);
        if (i > 0) assert.ok(items[i - 1].fiber + 1e-6 >= items[i].fiber, 'High-fiber sort order broken');
    }
});

test('[T3-03] F17 x F16: Cuisine Chip + Low-Carb Density on African & Latin American/Caribbean', () => {
    const app = bootApp({ mode: 'wasm' });
    assertGlobalFunction(app, 'setSearchCuisineFilter', 'T3-03');
    const byName = new Map(fullStapleFoods(app).map(f => [f.name, f]));
    const container = app.document.getElementById('search-results-container');

    app.run('openFoodSearchModal("lunch")');
    app.run('setSearchCuisineFilter("African"); setSearchDensityFilter("low_carb");');
    const africanLowCarb = extractRowNames(container).map(n => byName.get(n)).filter(Boolean);
    assert.ok(africanLowCarb.length >= 2, `Expected >= 2 African low-carb items, got ${africanLowCarb.length}`);
    assert.ok(africanLowCarb.every(f => f.region === 'African' && f.netCarbs <= 12.01));
    assert.ok(africanLowCarb.some(f => /biltong|suya|nyama\s*choma|egusi/i.test(f.name)), 'Expected African low-carb protein staples');

    app.run('setSearchCuisineFilter("Latin American & Caribbean"); setSearchDensityFilter("low_carb");');
    const latinLowCarb = extractRowNames(container).map(n => byName.get(n)).filter(Boolean);
    assert.ok(latinLowCarb.length >= 2, `Expected >= 2 Latin/Caribbean low-carb items, got ${latinLowCarb.length}`);
    assert.ok(latinLowCarb.every(f => f.region === 'Latin American & Caribbean' && f.netCarbs <= 12.01));
    assert.ok(latinLowCarb.some(f => /ceviche|jerk\s*chicken|ropa\s*vieja|guacamole/i.test(f.name)), 'Expected Latin/Caribbean low-carb staples');
});

test('[T3-04] F5 x F9 x F18: Indian NLP Quick Log -> Diary Totals -> Smart Grocery List aisles', () => {
    const app = bootApp({ mode: 'wasm' });
    app.document.getElementById('nlp-quick-input').value = '2 rotis, 1 katori dal tadka, 100g paneer for dinner';
    app.run('submitNaturalQuickLog()');

    const dinner = plain(app.run('appState.dailyLogs[appState.currentDate].meals.dinner'));
    assert.equal(dinner.length, 3, `Expected 3 Indian dinner items logged via quick NLP, got ${dinner.length}`);

    const totals = plain(app.run('dayTotals()'));
    const sumKcal = dinner.reduce((s, f) => s + Number(f.calories || 0), 0);
    assert.ok(Math.abs(totals.calories - sumKcal) <= 1, 'dayTotals() mismatch with logged dinner');

    const groceries = plain(app.run('generateGroceryList("today")'));
    const rotiG = groceries.find(g => /roti|chapati/i.test(g.name));
    const dalG = groceries.find(g => /dal/i.test(g.name));
    const paneerG = groceries.find(g => /paneer/i.test(g.name));
    assert.ok(rotiG && rotiG.category === 'grains', `Roti grocery category mismatch: ${JSON.stringify(rotiG)}`);
    assert.ok(dalG && dalG.category === 'pantry', `Dal grocery category mismatch: ${JSON.stringify(dalG)}`);
    assert.ok(paneerG && paneerG.category === 'dairy', `Paneer grocery category mismatch: ${JSON.stringify(paneerG)}`);
});

test('[T3-05] F5 x F12 x F6: Logging Indian Sweets + Whole Foods -> Micronutrient Advisor safety', () => {
    const app = bootApp({ mode: 'wasm' });
    const gulab = findTopMatch(searchStaples(app, 'gulab jamun', 5), /gulab\s*jamun/i, 'gulab jamun');
    const jalebi = findTopMatch(searchStaples(app, 'jalebi', 5), /jalebi/i, 'jalebi');
    const samosa = findTopMatch(searchStaples(app, 'samosa', 5), /samosa/i, 'samosa');
    const rice = findTopMatch(searchStaples(app, 'basmati rice', 5), /basmati/i, 'basmati rice');

    for (const f of [gulab, jalebi, samosa, rice]) {
        app.run(`logFood(defaultPortionFood(${JSON.stringify(f)}), 'snacks', { silent: true })`);
    }

    const loggedMicros = plain(app.run('computeMicrosForDay()'));
    const targets = {};
    for (const k of CANONICAL_MICRO_KEYS) targets[k] = 100;
    targets.calcium = 1000;
    targets.iron = 18;
    targets.vitd = 15;
    targets.magnesium = 400;

    const advice = plain(app.run(`rustWasm.micronutrientGapAdvice(${JSON.stringify({ avgIntakes: loggedMicros, targets, daysCount: 1 })})`));
    assert.ok(advice.gaps.length >= 1, 'Expected micronutrient gaps after sweet-heavy day');
    assertAdvisorSafety(advice, 'T3-05', { minGaps: 1 });

    const forbidden = /gulab\s*jamun|jalebi|kaju\s*katli|mysore\s*pak|samosa|masala\s*chai/i;
    for (const gap of advice.gaps) {
        for (const e of gap.topFoods) {
            assert.doesNotMatch((e.food || e).name, forbidden);
        }
    }
});

test('[T3-06] F1 x F12 x F17: Custom Indian food coexists with built-in staple across unified search & chips', () => {
    const app = bootApp({ mode: 'wasm' });
    assertGlobalFunction(app, 'setSearchCuisineFilter', 'T3-06');

    app.run(`
        appState.customPacks = appState.customPacks || [];
        appState.customPacks.push({
            id: 'cust_moms_bhurji',
            name: "Mom's Homemade Paneer Bhurji",
            calories: 245,
            protein: 15,
            carbs: 8,
            fats: 17,
            fiber: 2,
            servingSize: 100,
            servingUnit: 'g',
            type: 'Custom'
        });
    `);

    const unified = plain(app.run('searchLocalUnified("paneer bhurji")'));
    assert.ok(unified.foods.some(f => f.name === "Mom's Homemade Paneer Bhurji"), 'Custom Paneer Bhurji missing from unified search');
    assert.ok(unified.foods.some(f => /paneer\s*bhurji/i.test(f.name) && f.region === 'Indian'), 'Built-in Paneer Bhurji deduped away');

    app.run('openFoodSearchModal("lunch"); setSearchCuisineFilter("all"); setSearchDensityFilter("custom");');
    const customNames = extractRowNames(app.document.getElementById('search-results-container'));
    assert.deepEqual(customNames, ["Mom's Homemade Paneer Bhurji"]);

    app.run('setSearchDensityFilter("all"); setSearchCuisineFilter("Indian");');
    const indianNames = extractRowNames(app.document.getElementById('search-results-container'));
    assert.equal(indianNames.length, 30);
});

test('[T3-07] F2 x F13 x F17: Diacritic Vietnamese search -> Food Review scaling (0.5x/1.5x/2x) -> Nutrition Label', () => {
    const app = bootApp({ mode: 'wasm' });
    const pho = findTopMatch(searchStaples(app, 'phở bò', 5), /\bpho\b|phở/i, 'phở bò');

    app.run(`openFoodReview(${JSON.stringify(pho)}, { meal: 'lunch' })`);
    const badgesHtml = String(app.document.getElementById('review-badges').innerHTML || '');
    assert.match(badgesHtml, /badge\s+cuisine|cuisine\s+badge/i, `Missing cuisine badge in #review-badges: ${badgesHtml}`);

    const basePortion = plain(app.run('getReviewPortion()'));
    app.run('scaleReviewPortion(0.5)');
    const halfPortion = plain(app.run('getReviewPortion()'));
    app.run('scaleReviewPortion(1.5)');
    const oneHalfPortion = plain(app.run('getReviewPortion()'));
    app.run('scaleReviewPortion(2)');
    const doublePortion = plain(app.run('getReviewPortion()'));

    assert.ok(Math.abs(halfPortion.calories - basePortion.calories * 0.5) <= 2, '0.5x scaling drift');
    assert.ok(Math.abs(oneHalfPortion.calories - basePortion.calories * 1.5) <= 3, '1.5x scaling drift');
    assert.ok(Math.abs(doublePortion.calories - basePortion.calories * 2) <= 3, '2x scaling drift');
    assert.ok(Math.abs(doublePortion.protein - basePortion.protein * 2) <= 0.5, '2x protein scaling drift');

    app.run('confirmFoodReview()');
    const lunch = plain(app.run('appState.dailyLogs[appState.currentDate].meals.lunch'));
    assert.equal(lunch.length, 1);

    app.run(`openNutritionLabel(${JSON.stringify(lunch[0])})`);
    const labelBrand = String(app.document.getElementById('label-food-brand').innerText || '');
    assert.doesNotMatch(labelBrand, RAW_NDB_BLEED_RE, `#label-food-brand leaked raw NDB source: "${labelBrand}"`);
});

test('[T3-08] F7 x F2 x F4 x F5 x F6: Strict-CSP fallback end-to-end browse + diacritics + NLP + coaching', () => {
    const fbApp = bootApp({ mode: 'fallback', setupStaples: true });
    assert.equal(fbApp.isWasmActive(), false);
    assertGlobalFunction(fbApp, 'setSearchCuisineFilter', 'T3-08');
    assert.ok(fbApp.run('localFoodDatabase.length') >= 500, 'Fallback localFoodDatabase < 500');

    fbApp.run('openFoodSearchModal("lunch"); setSearchCuisineFilter("Indian");');
    assert.equal(extractRowNames(fbApp.document.getElementById('search-results-container')).length, 30);

    fbApp.run('setSearchCuisineFilter("East Asian");');
    assert.ok(extractRowNames(fbApp.document.getElementById('search-results-container')).length >= 25);

    findTopMatch(searchStaples(fbApp, 'bánh mì', 5), /banh\s*mi|bánh\s*mì/i, 'fb:bánh mì');
    findTopMatch(searchStaples(fbApp, 'döner', 5), /doner|döner/i, 'fb:döner');

    const parsed = parseNaturalMeal(fbApp, '2 idlis, 1 cup sambar, 1 bowl fried rice', []);
    assert.equal(parsed.items.length, 3);
    assert.ok(parsed.items.every(i => i.matched && i.food), 'Fallback 3-item Indian+Asian NLP failed');

    const fillers = plain(fbApp.run('rustWasm.suggestMacroFillers({ remCalories: 500, remProtein: 40, remCarbs: 50, remFats: 12 })'));
    assert.ok(fillers.suggestions.length >= 1);

    const targets = {};
    const avgIntakes = {};
    for (const k of CANONICAL_MICRO_KEYS) {
        targets[k] = 100;
        avgIntakes[k] = ['calcium', 'iron', 'vitd', 'folate'].includes(k) ? 0 : 120;
    }
    const advice = plain(fbApp.run(`rustWasm.micronutrientGapAdvice(${JSON.stringify({ avgIntakes, targets, daysCount: 7 })})`));
    assert.ok(Array.isArray(advice.gaps) && advice.gaps.length >= 1, 'Expected >= 1 micronutrient gap in T3-08 fallback');
    assertAdvisorSafety(advice, 'T3-08-fallback', { minGaps: 1 });
});

test('[T3-09] F17 x F10: Paginated Indian browse -> Show more -> Quick log 3x -> Usuals frequency boost', () => {
    const app = bootApp({ mode: 'wasm' });
    assertGlobalFunction(app, 'setSearchCuisineFilter', 'T3-09');
    assertGlobalFunction(app, 'loadMoreSearchResults', 'T3-09');

    app.run('openFoodSearchModal("breakfast"); setSearchCuisineFilter("Indian"); loadMoreSearchResults();');
    const page2Food = plain(app.run('lastSearchResults[35]'));
    assert.ok(page2Food && page2Food.region === 'Indian', 'Expected page-2 Indian food at index 35');

    for (let i = 0; i < 3; i++) {
        app.run(`logFood(defaultPortionFood(${JSON.stringify(page2Food)}), 'breakfast', { silent: true })`);
    }

    app.run('setSearchCuisineFilter("all"); setSearchDensityFilter("usuals");');
    const container = app.document.getElementById('search-results-container');
    const rows = container.children.filter(c => c.classList && c.classList.contains('result'));
    const matchRow = rows.find(r => decodeHtmlEntities(r.innerHTML || '').includes(page2Food.name));
    assert.ok(matchRow, `Page-2 logged Indian dish "${page2Food.name}" missing from usuals`);
    assert.match(matchRow.innerHTML, /result-freq[^>]*>×3</i, `Expected ×3 frequency badge on "${page2Food.name}"`);
});

test('[T3-10] F18 x F5 x F13/F16: Omnibox (Cmd+K) single-dish autocomplete vs inline multi-cuisine NLP logging', () => {
    const app = bootApp({ mode: 'wasm' });
    app.run('openOmniboxModal()');

    // Non-quantified Indian dish -> autocomplete without NLP preview
    app.run('onOmniboxInput("masala dosa")');
    const autoFoods = plain(app.run('omniboxCurrentFoods'));
    assert.ok(autoFoods.some(f => /masala\s*dosa/i.test(f.name)), 'Omnibox autocomplete missing Masala Dosa');
    assert.equal(app.document.getElementById('omnibox-nlp-preview').classList.contains('hidden'), true, '#omnibox-nlp-preview must stay hidden for single non-quantified dish');

    // Quantified multi-cuisine meal -> NLP preview + log
    app.run('onOmniboxInput("2 tacos, 1 bowl pho for lunch")');
    assert.equal(app.document.getElementById('omnibox-nlp-preview').classList.contains('hidden'), false, '#omnibox-nlp-preview must be visible for quantified meal');
    app.run('submitOmniboxNaturalMeal()');

    const lunch = plain(app.run('appState.dailyLogs[appState.currentDate].meals.lunch'));
    assert.equal(lunch.length, 2, `Expected 2 Omnibox NLP items logged to lunch, got ${lunch.length}`);
    assert.ok(lunch.some(f => /taco/i.test(f.name)));
    assert.ok(lunch.some(f => /\bpho\b|phở/i.test(f.name)));
});

test('[T3-11] F9/F10 x F18: Multi-region Batch Recipe (1200g cooked pot) -> 300g cooked log -> Recipe Grocery List', () => {
    const app = bootApp({ mode: 'wasm' });
    const dal = findTopMatch(searchStaples(app, 'toor dal', 5), /toor\s*dal|dal/i, 'toor dal');
    const spinach = findTopMatch(searchStaples(app, 'spinach', 5), /spinach/i, 'spinach');
    const paneer = findTopMatch(searchStaples(app, 'paneer', 5), /paneer/i, 'paneer');
    const rice = findTopMatch(searchStaples(app, 'basmati rice', 5), /basmati/i, 'basmati rice');

    app.run('openRecipeBuilderModal()');
    app.document.getElementById('recipe-name').value = 'Palak Dal Paneer Pot';
    app.document.getElementById('recipe-servings').value = '4';
    app.document.getElementById('recipe-cooked-weight').value = '1200';
    for (const ing of [dal, spinach, paneer, rice]) {
        app.run(`addRecipeIngredient(${JSON.stringify(ing)})`);
    }
    app.run('saveRecipeBuilder()');

    const saved = plain(app.run('appState.savedMeals[appState.savedMeals.length - 1]'));
    assert.ok(saved && saved.cookedWeightG === 1200);
    const totalBatchKcal = saved.items.reduce((s, f) => s + Number(f.calories || 0), 0);

    app.run(`logSavedMealByCookedGrams(${JSON.stringify(saved.id)}, 300, 'dinner')`);
    const totals = plain(app.run('dayTotals()'));
    assert.ok(
        Math.abs(totals.calories - totalBatchKcal * 0.25) <= 6,
        `300g/1200g cooked pot should log 25% of ${totalBatchKcal} kcal (${(totalBatchKcal * 0.25).toFixed(1)}), got ${totals.calories}`
    );

    const groceries = plain(app.run('generateGroceryList("recipes")'));
    const cats = new Set(groceries.map(g => g.category));
    assert.ok(cats.has('pantry'), 'Recipe groceries missing pantry (dal)');
    assert.ok(cats.has('produce'), 'Recipe groceries missing produce (spinach)');
    assert.ok(cats.has('dairy'), 'Recipe groceries missing dairy (paneer)');
    assert.ok(cats.has('grains'), 'Recipe groceries missing grains (basmati rice)');
});

test('[T3-12] F6 x F12/F13/F15 x F17: Icon + Cuisine Badge rendering across Mixed Dish, Beverage, Sweet', () => {
    const app = bootApp({ mode: 'wasm' });
    const specs = [
        ['butter chicken', /butter\s*chicken/i, 'meal'],
        ['masala chai', /masala\s*chai|chai/i, 'drink'],
        ['gulab jamun', /gulab\s*jamun/i, 'sweet'],
        ['pho bo', /\bpho\b|phở/i, 'meal'],
        ['matcha latte', /matcha\s*latte/i, 'drink'],
        ['tiramisu', /tiramisu/i, 'sweet']
    ];

    for (const [q, re, expectedTone] of specs) {
        const hit = findTopMatch(searchStaples(app, q, 5), re, q);
        const icon = plain(app.run(`rustWasm.foodIcon(${JSON.stringify(hit)})`));
        assert.equal(icon[1], expectedTone, `"${hit.name}" icon tone=${icon[1]}, expected "${expectedTone}"`);
        assert.notEqual(icon[0], 'fa-basket-shopping', `"${hit.name}" fell back to generic pack icon`);

        const box = app.document.createElement('div');
        app.context.__e2eRowBox = box;
        app.run(`renderFoodResultRow(${JSON.stringify(hit)}, __e2eRowBox)`);
        const html = box.children.map(c => c.innerHTML || '').join('');
        assert.match(
            html,
            /class=["'][^"']*(?:\bbadge\b[^"']*\bcuisine\b|\bcuisine\b[^"']*\bbadge\b)[^"']*["']/i,
            `"${hit.name}" row missing cuisine badge`
        );
    }
});

test('[T3-13] F6 x F9/F12: Macro Gap Solver after high-protein Indian lunch', () => {
    const app = bootApp({ mode: 'wasm' });
    app.run('appState.targets = { calories: 2200, protein: 160, carbs: 240, fats: 65, fiber: 30 };');

    const tandoori = findTopMatch(searchStaples(app, 'tandoori chicken', 5), /tandoori\s*chicken/i, 'tandoori chicken');
    const roti = findTopMatch(searchStaples(app, 'roti', 5), /roti|chapati/i, 'roti');
    const dal = findTopMatch(searchStaples(app, 'dal tadka', 5), /dal\s*tadka/i, 'dal tadka');

    app.run(`
        logFood(scaleFoodPortion(${JSON.stringify(tandoori)}, 200), 'lunch', { silent: true });
        logFood(scaleFoodPortion(${JSON.stringify(roti)}, 70), 'lunch', { silent: true });
        logFood(scaleFoodPortion(${JSON.stringify(dal)}, 150), 'lunch', { silent: true });
    `);

    const totals = plain(app.run('dayTotals()'));
    assert.ok(totals.protein >= 45, `Expected high-protein Indian lunch >= 45g P, got ${totals.protein}`);

    const req = {
        remCalories: 2200 - totals.calories,
        remProtein: 160 - totals.protein,
        remCarbs: 240 - totals.carbs,
        remFats: 65 - totals.fats,
        remFiber: 30 - totals.fiber
    };
    const t0 = performance.now();
    const res = plain(app.run(`rustWasm.suggestMacroFillers(${JSON.stringify(req)})`));
    const elapsed = performance.now() - t0;

    assert.ok(res.suggestions.length >= 3, `Expected >= 3 Macro Gap Solver suggestions, got ${res.suggestions.length}`);
    assert.ok(elapsed < 150, `Macro Gap Solver took ${elapsed.toFixed(2)}ms (expected < 150ms)`);
});

test('[T3-14] F19 x F9/F13: Indian & Global multi-meal logging + CSV export across Asia/Kolkata & America/Toronto', () => {
    const script = `
        const dosa = helpers.findTopMatch(helpers.searchStaples(app, 'masala dosa', 5), /masala\\s*dosa/i, 'masala dosa');
        const pho = helpers.findTopMatch(helpers.searchStaples(app, 'phở bò', 5), /\\bpho\\b|phở/i, 'phở bò');
        app.run('logFood(defaultPortionFood(' + JSON.stringify(dosa) + '), "breakfast", { silent: true })');
        app.run('logFood(defaultPortionFood(' + JSON.stringify(pho) + '), "dinner", { silent: true })');
        return {
            date: app.run('appState.currentDate'),
            totals: helpers.plain(app.run('dayTotals()')),
            csv: app.run('buildNutritionCsv()')
        };
    `;

    const ist = runInTimezoneSubprocess('Asia/Kolkata', '2026-10-05T19:00:00Z', script);
    const tor = runInTimezoneSubprocess('America/Toronto', '2026-10-05T19:00:00Z', script);

    assert.equal(ist.date, '2026-10-06');
    assert.equal(tor.date, '2026-10-05');
    assert.equal(ist.totals.calories, tor.totals.calories);
    assert.equal(ist.totals.fiber, tor.totals.fiber);
    assert.equal(ist.totals.netCarbs, tor.totals.netCarbs);
    assert.ok(ist.csv.includes('2026-10-06') && !ist.csv.includes('NaN'));
    assert.ok(tor.csv.includes('2026-10-05') && !tor.csv.includes('NaN'));
});

test('[T3-15] F1 x F8 x F12: Carb Display Mode toggle (Total vs Net Carbs) on IFCT high-fiber Indian foods', () => {
    const app = bootApp({ mode: 'wasm' });
    const foods = [
        findTopMatch(searchStaples(app, 'bajra', 5), /bajra/i, 'bajra'),
        findTopMatch(searchStaples(app, 'ragi', 5), /ragi/i, 'ragi'),
        findTopMatch(searchStaples(app, 'kala chana', 5), /kala\s*chana/i, 'kala chana'),
        findTopMatch(searchStaples(app, 'soya chunks', 5), /soya\s*chunk|soy\s*chunk/i, 'soya chunks')
    ];
    for (const f of foods) {
        app.run(`logFood(defaultPortionFood(${JSON.stringify(f)}), 'lunch', { silent: true })`);
    }

    const totals = plain(app.run('dayTotals()'));
    assert.ok(totals.fiber >= 10, `Expected high logged fiber >= 10g, got ${totals.fiber}`);
    assert.ok(totals.carbs > totals.netCarbs, 'Total carbs must strictly exceed net carbs on high-fiber Indian day');
    assert.ok(Math.abs((totals.carbs - totals.fiber) - totals.netCarbs) <= 0.3, `carbs(${totals.carbs}) - fiber(${totals.fiber}) != netCarbs(${totals.netCarbs})`);

    app.run('toggleCarbDisplayMode()');
    const mode1 = app.run('appState.settings && appState.settings.carbMode');
    app.run('toggleCarbDisplayMode()');
    const mode2 = app.run('appState.settings && appState.settings.carbMode');
    assert.notEqual(mode1, mode2, 'toggleCarbDisplayMode() must flip carbMode cleanly');
});

test('[T3-16] F17 x F19: CSP delegated handler execution of real index.html cuisine chips & Indian Describe chip', () => {
    const html = readIndexHtml();
    const cuisineBtns = extractHtmlButtonsInContainer(html, 'search-cuisine-chips');
    const describeBtns = extractDescribeExampleButtons(html);

    const app = bootApp({ mode: 'wasm' });
    assertGlobalFunction(app, 'setSearchCuisineFilter', 'T3-16');
    app.run('openFoodSearchModal("lunch")');

    for (const regionId of ['Indian', 'East Asian', 'Latin American & Caribbean']) {
        const btn = cuisineBtns.find(b => b.dataset.cuisine === regionId);
        assert.ok(btn, `Missing #search-cuisine-chips button for "${regionId}"`);
        clickCspElement(app, btn);
        const rows = extractRowNames(app.document.getElementById('search-results-container'));
        assert.ok(rows.length >= 15, `CSP click on "${regionId}" rendered only ${rows.length} rows`);
    }

    const indDesc = describeBtns.find(b => /roti|chapati|dal|paneer|idli|dosa|sambar|paratha|biryani|poha/i.test(`${b.text} ${b.onclick}`));
    assert.ok(indDesc, 'Missing Indian Describe Meal example button in index.html');
    app.run('openDescribeModal("dinner")');
    clickCspElement(app, indDesc);
    assert.ok(app.document.getElementById('describe-meal-textarea').value.trim().length > 0);
    assert.equal(app.document.getElementById('describe-offline-preview').classList.contains('hidden'), false);
});

test('[T3-17] F1 x F14/F15: Micronutrient accumulation & UL awareness on high-sodium / high-Vit-A global staples', () => {
    const app = bootApp({ mode: 'wasm' });
    const achaar = findTopMatch(searchStaples(app, 'mango pickle', 5), /pickle|achaar/i, 'mango pickle');
    const miso = findTopMatch(searchStaples(app, 'miso paste', 5), /miso\s*paste/i, 'miso paste');
    const ghee = findTopMatch(searchStaples(app, 'ghee', 5), /\bghee\b/i, 'ghee');
    const palak = findTopMatch(searchStaples(app, 'palak paneer', 5), /palak\s*paneer/i, 'palak paneer');

    app.run(`
        logFood(scaleFoodPortion(${JSON.stringify(achaar)}, 50), 'lunch', { silent: true });
        logFood(scaleFoodPortion(${JSON.stringify(miso)}, 40), 'lunch', { silent: true });
        logFood(scaleFoodPortion(${JSON.stringify(ghee)}, 30), 'dinner', { silent: true });
        logFood(scaleFoodPortion(${JSON.stringify(palak)}, 250), 'dinner', { silent: true });
        initializeMicronutrientsUI();
        renderAll();
    `);

    const micros = plain(app.run('computeMicrosForDay()'));
    assert.ok(micros.sodium >= 2000, `Expected high accumulated sodium >= 2000mg from Achaar + Miso, got ${micros.sodium}`);
    assert.ok(micros.vita >= 300, `Expected elevated Vitamin A >= 300mcg from Ghee + Palak Paneer, got ${micros.vita}`);
    assert.ok(micros.calcium >= 150, `Expected meaningful Calcium from Palak Paneer, got ${micros.calcium}`);
});

test('[T3-18] F17 x F3: Fast repeated search across 500+ regional staples + extra mutated staple detection', () => {
    const app = bootApp({ mode: 'wasm', setupStaples: true });
    assert.ok(app.run('localFoodDatabase.length') >= 500);

    const t0 = performance.now();
    for (let i = 0; i < 50; i++) {
        app.run('localFuzzyMatches("paneer"); searchLocalUnified("dosa");');
    }
    const elapsed = performance.now() - t0;
    assert.ok(elapsed < 1000, `50 searchLocalUnified+localFuzzyMatches cycles took ${elapsed.toFixed(1)}ms (expected < 1000ms)`);

    app.run(`
        localFoodDatabase.push({
            name: 'Zesty Unicorn Millet Bowl',
            calories: 195,
            protein: 9,
            carbs: 30,
            fats: 4,
            servingSize: 100,
            servingUnit: 'g',
            type: 'Mixed Dish',
            store: 'Custom Test'
        });
    `);
    const hits = plain(app.run('localFuzzyMatches("zesty unicorn millet")'));
    assert.ok(hits.some(f => f.name === 'Zesty Unicorn Millet Bowl'), 'Manually pushed extra staple was not detected by localFuzzyMatches');
});

test('[T3-19] F5 x F11/F12: Offline voice transcript pipeline with Indian tiffin meal', () => {
    const app = bootApp({ mode: 'wasm' });
    app.run('openDescribeModal("breakfast")');
    app.run('fillDescribeExample("2 idlis, 1 katori sambar, 1 cup masala chai")');
    assert.equal(app.document.getElementById('describe-offline-preview').classList.contains('hidden'), false);

    app.run('logDescribeOfflineMeal()');
    const breakfast = plain(app.run('appState.dailyLogs[appState.currentDate].meals.breakfast'));
    assert.equal(breakfast.length, 3, `Expected 3 Indian tiffin items logged, got ${breakfast.length}`);
    assert.ok(breakfast.some(f => /idli/i.test(f.name)));
    assert.ok(breakfast.some(f => /sambar/i.test(f.name)));
    assert.ok(breakfast.some(f => /chai/i.test(f.name)));
});

test('[T3-20] F17 x F15: Saved meal search coexists with cuisine filter in searchLocalUnified', () => {
    const app = bootApp({ mode: 'wasm' });
    const bolognese = findTopMatch(searchStaples(app, 'bolognese', 5), /bolognese/i, 'bolognese');

    app.run(`
        appState.savedMeals = appState.savedMeals || [];
        appState.savedMeals.push({
            id: 'meal_italian_pasta',
            name: 'Italian Pasta Night',
            servings: 1,
            items: [${JSON.stringify(bolognese)}]
        });
    `);

    const allRes = plain(app.run('searchLocalUnified("pasta", { cuisine: "all" })'));
    assert.ok(allRes.meals.some(m => m.name === 'Italian Pasta Night'), 'Saved meal missing under cuisine="all"');

    const euroRes = plain(app.run('searchLocalUnified("pasta", { cuisine: "European" })'));
    assert.ok(euroRes.foods.length >= 1, 'Expected >= 1 European pasta food under cuisine="European"');
    assert.ok(euroRes.foods.every(f => f.region === 'European'), 'Non-European food leaked into European pasta query');

    const indRes = plain(app.run('searchLocalUnified("pasta", { cuisine: "Indian" })'));
    assert.ok(indRes.foods.every(f => f.region === 'Indian'), 'European pasta leaked into Indian cuisine query');
});

test('[T3-21] F16 x F18: Multi-cuisine Day Template save -> apply to tomorrow -> Template Grocery List', () => {
    const app = bootApp({ mode: 'wasm', now: '2026-10-05T14:00:00Z' });
    const dosa = findTopMatch(searchStaples(app, 'masala dosa', 5), /masala\s*dosa/i, 'masala dosa');
    const ramen = findTopMatch(searchStaples(app, 'ramen', 5), /ramen/i, 'ramen');
    const tacos = findTopMatch(searchStaples(app, 'tacos', 5), /taco/i, 'tacos');

    app.run(`
        logFood(defaultPortionFood(${JSON.stringify(dosa)}), 'breakfast', { silent: true });
        logFood(defaultPortionFood(${JSON.stringify(ramen)}), 'lunch', { silent: true });
        logFood(defaultPortionFood(${JSON.stringify(tacos)}), 'dinner', { silent: true });
    `);

    const tpl = plain(app.run('saveCurrentDayAsTemplate("Global Cut Day")'));
    assert.ok(tpl && tpl.id, 'Failed to save multi-cuisine day template');

    const tomorrow = app.run('localDateKey(localDayOffset(1))');
    app.run(`applyDayTemplate(${JSON.stringify(tpl.id)}, ${JSON.stringify(tomorrow)}, 'append')`);

    const tmrwTotals = plain(app.run(`dayTotals(${JSON.stringify(tomorrow)})`));
    const todayTotals = plain(app.run('dayTotals()'));
    assert.equal(tmrwTotals.calories, todayTotals.calories, 'Applied template tomorrow calories mismatch');
    assert.equal(tmrwTotals.itemCount, 3);

    const groceries = plain(app.run('generateGroceryList("templates")'));
    assert.ok(groceries.length >= 3, `Expected >= 3 template grocery items, got ${groceries.length}`);
});

test('[T3-22] F2 x F3 x F14/F15: Combined diacritic + typo resilience + zero false-positive traps', () => {
    const app = bootApp({ mode: 'wasm' });
    findTopMatch(searchStaples(app, 'chiken tikka', 5), /tikka/i, 'chiken tikka');
    findTopMatch(searchStaples(app, 'döner', 5), /doner|döner/i, 'döner');
    findTopMatch(searchStaples(app, 'phở', 5), /\bpho\b|phở/i, 'phở');

    assert.ok(!searchStaples(app, 'ramen', 10).some(f => /multivitamin/i.test(f.name)));
    assert.ok(!searchStaples(app, 'taco', 10).some(f => /\bbacon\b/i.test(f.name)));
    assert.ok(!searchStaples(app, 'dim sum', 10).some(f => f.type === 'Condiment'));
    assert.ok(!searchStaples(app, 'pita', 10).some(f => /pepitas|pumpkin\s*seeds/i.test(f.name)));
    assert.ok(!searchStaples(app, 'indian', 15).some(f => /fish\s+and\s+chips/i.test(f.name)));
});

test('[T3-23] F1 x F12/F16: Backup Export -> Import roundtrip preserving Indian, African & Latin entries + favorites', () => {
    const app = bootApp({ mode: 'wasm' });
    const dosa = findTopMatch(searchStaples(app, 'masala dosa', 5), /masala\s*dosa/i, 'masala dosa');
    const palak = findTopMatch(searchStaples(app, 'palak paneer', 5), /palak\s*paneer/i, 'palak paneer');
    const jollof = findTopMatch(searchStaples(app, 'jollof', 5), /jollof/i, 'jollof');
    const ceviche = findTopMatch(searchStaples(app, 'ceviche', 5), /ceviche/i, 'ceviche');

    app.run(`
        logFood(defaultPortionFood(${JSON.stringify(dosa)}), 'breakfast', { silent: true });
        logFood(defaultPortionFood(${JSON.stringify(palak)}), 'lunch', { silent: true });
        logFood(defaultPortionFood(${JSON.stringify(jollof)}), 'lunch', { silent: true });
        logFood(defaultPortionFood(${JSON.stringify(ceviche)}), 'dinner', { silent: true });
        toggleFavoriteFood(${JSON.stringify(dosa)});
    `);

    const exported = plain(app.run('appState'));
    const origTotals = plain(app.run('dayTotals()'));

    // Wipe and restore in a fresh VM instance
    const app2 = bootApp({ mode: 'wasm' });
    app2.run(`replaceStateFromImport(${JSON.stringify(exported)})`);

    const restoredTotals = plain(app2.run('dayTotals()'));
    assert.equal(restoredTotals.calories, origTotals.calories);
    assert.equal(restoredTotals.fiber, origTotals.fiber);
    assert.equal(restoredTotals.netCarbs, origTotals.netCarbs);
    assert.equal(app2.run(`isFavoriteFood(${JSON.stringify(dosa)})`), true, 'Pinned Indian favorite lost on import');
});

test('[T3-24] F6 x F11: Inline Diary Portion Stepper + lossless recalculation on Kanda Poha', () => {
    const app = bootApp({ mode: 'wasm' });
    const poha = findTopMatch(searchStaples(app, 'kanda poha', 5), /poha/i, 'kanda poha');

    app.run(`logFood(defaultPortionFood(${JSON.stringify(poha)}), 'breakfast', { silent: true })`);
    const dateKey = app.run('appState.currentDate');
    const initial = plain(app.run('appState.dailyLogs[appState.currentDate].meals.breakfast[0]'));

    app.run(`stepLoggedEntryPortion(${JSON.stringify(dateKey)}, 'breakfast', ${JSON.stringify(initial.id)}, 1)`);
    app.run(`stepLoggedEntryPortion(${JSON.stringify(dateKey)}, 'breakfast', ${JSON.stringify(initial.id)}, 1)`);
    const afterPlus2 = plain(app.run('appState.dailyLogs[appState.currentDate].meals.breakfast[0]'));
    assert.ok(afterPlus2.servingSize > initial.servingSize, 'Portion stepper +1 did not increase servingSize');
    assert.ok(afterPlus2.calories > initial.calories, 'Portion stepper +1 did not increase calories');

    app.run(`stepLoggedEntryPortion(${JSON.stringify(dateKey)}, 'breakfast', ${JSON.stringify(initial.id)}, -1)`);
    const afterMinus1 = plain(app.run('appState.dailyLogs[appState.currentDate].meals.breakfast[0]'));
    assert.ok(afterMinus1.servingSize < afterPlus2.servingSize && afterMinus1.servingSize > initial.servingSize);

    const totals = plain(app.run('dayTotals()'));
    assert.equal(totals.calories, afterMinus1.calories);
    app.run(`openNutritionLabel(${JSON.stringify(afterMinus1)})`);
    const labelCalEl = app.document.getElementById('label-calories');
    const renderedCalories = Number(labelCalEl.innerText || labelCalEl.textContent);
    assert.ok(
        Number.isFinite(renderedCalories) && renderedCalories > 0,
        `Expected openNutritionLabel() to populate #label-calories > 0, got innerText=${JSON.stringify(labelCalEl.innerText)} textContent=${JSON.stringify(labelCalEl.textContent)}`
    );
});

test('[T3-25] F17 x F18: Multi-Add SE Asian -> Copy Meal to Today -> Weekly Calorie Bank & CSV Export', () => {
    const app = bootApp({ mode: 'wasm', now: '2026-10-05T14:00:00Z' });
    assertGlobalFunction(app, 'setSearchCuisineFilter', 'T3-25');

    const today = app.run('localDateKey()');
    const yesterday = app.run('localDateKey(localDayOffset(-1))');
    app.run(`appState.currentDate = ${JSON.stringify(yesterday)};`);

    const pho = findTopMatch(searchStaples(app, 'phở bò', 5), /\bpho\b|phở/i, 'phở bò');
    const roll = findTopMatch(searchStaples(app, 'gỏi cuốn', 5), /goi\s*cuon|summer\s*roll|spring\s*roll/i, 'gỏi cuốn');

    app.run(`
        openFoodSearchModal('lunch');
        toggleMultiAddMode(true);
        setSearchCuisineFilter('Southeast Asian');
        toggleSearchFoodSelection(${JSON.stringify(pho)}, null);
        toggleSearchFoodSelection(${JSON.stringify(roll)}, null);
        reviewSelectedFoods();
        addHistoryMeal();
    `);

    const yestLunch = plain(app.run(`appState.dailyLogs[${JSON.stringify(yesterday)}].meals.lunch`));
    assert.equal(yestLunch.length, 2, 'Expected 2 SE Asian items logged to yesterday');

    app.run('copyMealToToday("lunch")');
    const todayLunch = plain(app.run(`appState.dailyLogs[${JSON.stringify(today)}].meals.lunch`));
    assert.equal(todayLunch.length, 2, 'Expected copyMealToToday to copy both SE Asian items to today');
    assert.notEqual(todayLunch[0].id, yestLunch[0].id, 'Copied entries must receive fresh unique IDs');

    app.run(`appState.currentDate = ${JSON.stringify(today)}; renderWeeklyCalorieBank();`);
    const csv = app.run('buildNutritionCsv()');
    assert.ok(csv.includes(yesterday) && csv.includes(today), 'CSV export missing yesterday or today row');
    assert.ok(!csv.includes('NaN'), 'CSV export contains NaN');
});

test('[T3-26] F1 x F7 x F19: Full-Catalog WASM vs Strict-CSP Fallback parity audit across all 10 regions', () => {
    const wasmApp = bootApp({ mode: 'wasm' });
    const fbApp = bootApp({ mode: 'fallback' });

    assert.equal(initialStapleFoods(wasmApp).length, 44);
    assert.equal(initialStapleFoods(fbApp).length, 44);

    const wFull = fullStapleFoods(wasmApp);
    const fFull = fullStapleFoods(fbApp);
    assert.ok(wFull.length >= 500);
    assert.equal(fFull.length, wFull.length);

    const wCuisines = listCuisines(wasmApp);
    const fCuisines = listCuisines(fbApp);
    assert.equal(wCuisines.length, CANONICAL_REGIONS.length);
    assert.deepEqual(
        fCuisines.map(c => ({ id: c.id, count: c.count })),
        wCuisines.map(c => ({ id: c.id, count: c.count }))
    );

    const tenRegionQueries = [
        ['masala dosa', /dosa/i],
        ['ramen', /ramen/i],
        ['phở bò', /\bpho\b|phở/i],
        ['kottu roti', /kottu|kothu/i],
        ['döner', /doner|döner/i],
        ['carbonara', /carbonara/i],
        ['jollof', /jollof/i],
        ['pão de queijo', /p[aã]o\s*de\s*queijo/i],
        ['poutine', /poutine/i],
        ['chicken breast', /chicken\s*breast/i]
    ];
    for (const [q, re] of tenRegionQueries) {
        const wHit = findTopMatch(searchStaples(wasmApp, q, 3), re, `wasm:${q}`);
        const fHit = findTopMatch(searchStaples(fbApp, q, 3), re, `fb:${q}`);
        assert.equal(fHit.name, wHit.name, `Top match diverged for "${q}": fb="${fHit.name}" vs wasm="${wHit.name}"`);
    }
});
