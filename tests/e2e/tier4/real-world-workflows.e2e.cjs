'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
    bootApp,
    plain,
    readIndexHtml,
    readServiceWorker,
    repoFileExists,
    extractHtmlButtonsInContainer,
    findShowMoreButtons,
    assertGlobalFunction,
    clickCspElement,
    runOfflineSearch,
    runInTimezoneSubprocess,
    findTopMatch,
    searchStaples,
    listCuisines,
    fullStapleFoods,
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

function logViaReview(app, food, meal, scaleMultiplier = 1) {
    app.run(`openFoodReview(${JSON.stringify(food)}, { meal: ${JSON.stringify(meal)} })`);
    if (scaleMultiplier !== 1) {
        app.run(`scaleReviewPortion(${Number(scaleMultiplier)})`);
    }
    app.run('confirmFoodReview()');
}

// ============================================================================
// Tier 4 — 12 Real-World End-to-End Application Workflows ([T4-01]..[T4-12])
// ============================================================================

test('[T4-01] North Indian Vegetarian Day (Describe NLP + Cuisine Search + 2x Scaling + Grocery + Advisor Safety)', async () => {
    const app = bootApp({ mode: 'wasm' });
    app.run('appState.targets = { calories: 2100, protein: 90, carbs: 270, fats: 65, fiber: 32 };');

    // 1. Breakfast via Describe Meal offline NLP
    app.run('openDescribeModal("breakfast"); fillDescribeExample("1 aloo paratha, 1 cup masala chai for breakfast"); logDescribeOfflineMeal();');

    // 2. Lunch via Indian cuisine search + Food Review (2x roti scaling)
    await runOfflineSearch(app, { query: 'dal tadka', meal: 'lunch', cuisine: 'Indian' });
    const dalTadka = findTopMatch(searchStaples(app, 'dal tadka', 5), /dal\s*tadka/i, 'dal tadka');
    const roti = findTopMatch(searchStaples(app, 'roti', 5), /roti|chapati/i, 'roti');
    const palakPaneer = findTopMatch(searchStaples(app, 'palak paneer', 5), /palak\s*paneer/i, 'palak paneer');
    const raita = findTopMatch(searchStaples(app, 'raita', 5), /raita/i, 'raita');

    logViaReview(app, dalTadka, 'lunch', 1);
    logViaReview(app, roti, 'lunch', 2);
    logViaReview(app, palakPaneer, 'lunch', 1);
    logViaReview(app, raita, 'lunch', 1);

    // 3. Snacks via Search
    const samosa = findTopMatch(searchStaples(app, 'samosa', 5), /samosa/i, 'samosa');
    const chanaChaat = findTopMatch(searchStaples(app, 'chana chaat', 5), /chana\s*chaat/i, 'chana chaat');
    logViaReview(app, samosa, 'snacks', 1);
    logViaReview(app, chanaChaat, 'snacks', 1);

    // 4. Dinner via Omnibox search + Review
    app.run('openOmniboxModal(); onOmniboxInput("rajma");');
    const rajma = findTopMatch(searchStaples(app, 'rajma', 5), /rajma/i, 'rajma');
    const jeeraRice = findTopMatch(searchStaples(app, 'jeera rice', 5), /jeera\s*rice/i, 'jeera rice');
    const kheer = findTopMatch(searchStaples(app, 'kheer', 5), /kheer|payasam/i, 'kheer');
    logViaReview(app, rajma, 'dinner', 1);
    logViaReview(app, jeeraRice, 'dinner', 1);
    logViaReview(app, kheer, 'dinner', 1);

    const log = plain(app.run('appState.dailyLogs[appState.currentDate].meals'));
    assert.ok(log.breakfast.length >= 2 && log.lunch.length === 4 && log.snacks.length === 2 && log.dinner.length === 3);

    const totals = plain(app.run('dayTotals()'));
    assert.ok(totals.calories >= 1500 && totals.calories <= 3000, `Full North Indian Veg day kcal=${totals.calories}`);
    assert.ok(totals.fiber >= 25, `Expected fiber >= 25g, got ${totals.fiber}`);
    assert.ok(totals.protein >= 55, `Expected protein >= 55g, got ${totals.protein}`);
    assert.ok(Math.abs((totals.carbs - totals.fiber) - totals.netCarbs) <= 0.5);

    const micros = plain(app.run('computeMicrosForDay()'));
    assert.ok(micros.vita >= 100 && micros.calcium >= 350 && micros.iron >= 8 && micros.folate >= 120, `Micros too low: ${JSON.stringify({ vita: micros.vita, ca: micros.calcium, fe: micros.iron, folate: micros.folate })}`);

    const groceries = plain(app.run('generateGroceryList("today")'));
    assert.ok(groceries.some(g => /roti|chapati/i.test(g.name) && g.category === 'grains'));
    assert.ok(groceries.some(g => /dal/i.test(g.name) && g.category === 'pantry'));
    const allowedRaitaCats = raita.type === 'Dairy/Eggs' ? ['dairy'] : ['dairy', 'pantry', 'other'];
    assert.ok(groceries.some(g => /raita/i.test(g.name) && allowedRaitaCats.includes(g.category)));

    const targets = {};
    for (const k of CANONICAL_MICRO_KEYS) targets[k] = 100;
    targets.vitd = 15;
    targets.vitb12 = 2.4;
    const advice = plain(app.run(`rustWasm.micronutrientGapAdvice(${JSON.stringify({ avgIntakes: micros, targets, daysCount: 1 })})`));
    assert.ok(Array.isArray(advice.gaps) && advice.gaps.length >= 1, 'Expected >= 1 micronutrient gap in T4-01');
    assertAdvisorSafety(advice, 'T4-01', { minGaps: 1 });
    for (const gap of advice.gaps) {
        for (const e of gap.topFoods) {
            assert.doesNotMatch((e.food || e).name, /kheer|samosa|masala\s*chai/i);
        }
    }
});

test('[T4-02] South Indian Tiffin + Meals + Filter Coffee Day (NLP + 1.5x Scaling + Clean Subtitle)', () => {
    const app = bootApp({ mode: 'wasm' });

    // 1. Breakfast via NLP Quick Log + Coconut Chutney
    app.document.getElementById('nlp-quick-input').value = '2 idlis, 1 katori sambar, 1 cup filter coffee for breakfast';
    app.run('submitNaturalQuickLog()');
    const chutney = findTopMatch(searchStaples(app, 'coconut chutney', 5), /coconut\s*chutney/i, 'coconut chutney');
    logViaReview(app, chutney, 'breakfast', 1);

    const bfast = plain(app.run('appState.dailyLogs[appState.currentDate].meals.breakfast'));
    assert.equal(bfast.length, 4, `Expected 4 South Indian breakfast items, got ${bfast.length}`);
    const idliEntry = bfast.find(f => /idli/i.test(f.name));
    const sambarEntry = bfast.find(f => /sambar/i.test(f.name));
    assert.ok(idliEntry && idliEntry.servingSize >= 60 && idliEntry.servingSize <= 115, `2 idlis weight=${idliEntry && idliEntry.servingSize}`);
    assert.ok(sambarEntry && sambarEntry.servingSize >= 120 && sambarEntry.servingSize <= 185, `1 katori sambar weight=${sambarEntry && sambarEntry.servingSize}`);

    // 2. Lunch: Lemon Rice, Avial (1.5x), Curd Rice
    const lemonRice = findTopMatch(searchStaples(app, 'lemon rice', 5), /lemon\s*rice/i, 'lemon rice');
    const avial = findTopMatch(searchStaples(app, 'avial', 5), /avial/i, 'avial');
    const curdRice = findTopMatch(searchStaples(app, 'curd rice', 5), /curd\s*rice/i, 'curd rice');
    const avialDef = plain(app.run(`defaultPortionFood(${JSON.stringify(avial)})`));
    logViaReview(app, lemonRice, 'lunch', 1);
    logViaReview(app, avial, 'lunch', 1.5);
    logViaReview(app, curdRice, 'lunch', 1);

    const lunch = plain(app.run('appState.dailyLogs[appState.currentDate].meals.lunch'));
    const loggedAvial = lunch.find(f => /avial/i.test(f.name));
    assert.ok(Math.abs(loggedAvial.calories - avialDef.calories * 1.5) <= 4, 'Avial 1.5x scaling drift');

    // 3. Dinner: Masala Dosa + Rasam
    const dosa = findTopMatch(searchStaples(app, 'masala dosa', 5), /masala\s*dosa/i, 'masala dosa');
    const rasam = findTopMatch(searchStaples(app, 'rasam', 5), /rasam/i, 'rasam');
    logViaReview(app, dosa, 'dinner', 1);
    logViaReview(app, rasam, 'dinner', 1);

    const totals = plain(app.run('dayTotals()'));
    assert.equal(totals.itemCount, 9);
    assert.ok(totals.calories >= 1100 && totals.calories <= 2500, `South Indian day kcal=${totals.calories}`);

    // 4. Open Nutrition Label + renderAll -> zero raw NDB bleed
    app.run(`openNutritionLabel(${JSON.stringify(dosa)}); renderAll();`);
    assert.doesNotMatch(String(app.document.getElementById('label-food-brand').innerText || ''), RAW_NDB_BLEED_RE);
    const dinnerHtml = app.document.getElementById('logged-list-dinner').children.map(c => c.innerHTML || '').join('');
    assert.doesNotMatch(dinnerHtml, RAW_NDB_BLEED_RE);
});

test('[T4-03] Indian High-Protein Fitness Day (Training Day + Indian/High-Protein Filter + Macro Gap Solver)', () => {
    const app = bootApp({ mode: 'wasm' });
    assertGlobalFunction(app, 'setSearchCuisineFilter', 'T4-03');
    app.run('appState.targets = { calories: 2200, protein: 150, carbs: 230, fats: 65, fiber: 32 }; setDayType("training");');

    app.run('openFoodSearchModal("breakfast"); setSearchCuisineFilter("Indian"); setSearchDensityFilter("high_protein");');
    const hpRows = app.document.getElementById('search-results-container').children.filter(c => c.classList && c.classList.contains('result'));
    assert.ok(hpRows.length >= 5, 'Expected >= 5 Indian high-protein choices');

    const bhurji = findTopMatch(searchStaples(app, 'paneer bhurji', 5), /paneer\s*bhurji/i, 'paneer bhurji');
    const roti = findTopMatch(searchStaples(app, 'roti', 5), /roti|chapati/i, 'roti');
    const soyaHits = searchStaples(app, 'soya chunks', 10);
    const boiledSoya = soyaHits.find(f => /boiled|cooked/i.test(f.name)) || findTopMatch(soyaHits, /soya|soy/i, 'soya chunks');
    const dalTadka = findTopMatch(searchStaples(app, 'dal tadka', 5), /dal\s*tadka/i, 'dal tadka');
    const dahiHits = searchStaples(app, 'dahi', 10).filter(f => !/vada|bhalla|puri|rice|kadhi|raita/i.test(f.name));
    const dahi = findTopMatch(dahiHits, /dahi|curd/i, 'dahi');
    const chana = findTopMatch(searchStaples(app, 'roasted chana', 5), /roasted\s*chana/i, 'roasted chana');
    const ragi = findTopMatch(searchStaples(app, 'ragi mudde', 5), /ragi/i, 'ragi mudde');
    const tikka = findTopMatch(searchStaples(app, 'paneer tikka', 5), /paneer\s*tikka/i, 'paneer tikka');

    // Scale boiled soya to 150g (or dry soya to 60g so protein is authentic ~30g either way)
    const soyaGrams = boiledSoya.protein >= 40 ? 60 : 150;
    app.run(`
        logFood(scaleFoodPortion(${JSON.stringify(bhurji)}, 150), 'breakfast', { silent: true });
        logFood(scaleFoodPortion(${JSON.stringify(roti)}, 70), 'breakfast', { silent: true });
        logFood(scaleFoodPortion(${JSON.stringify(boiledSoya)}, ${soyaGrams}), 'lunch', { silent: true });
        logFood(scaleFoodPortion(${JSON.stringify(dalTadka)}, 150), 'lunch', { silent: true });
        logFood(scaleFoodPortion(${JSON.stringify(dahi)}, 150), 'lunch', { silent: true });
        logFood(scaleFoodPortion(${JSON.stringify(chana)}, 45), 'snacks', { silent: true });
        logFood(scaleFoodPortion(${JSON.stringify(ragi)}, 150), 'snacks', { silent: true });
        logFood(scaleFoodPortion(${JSON.stringify(tikka)}, 150), 'dinner', { silent: true });
        logFood(scaleFoodPortion(${JSON.stringify(roti)}, 70), 'dinner', { silent: true });
    `);

    const totals = plain(app.run('dayTotals()'));
    assert.ok(totals.protein >= 85, `Expected high-protein veg Indian fitness day >= 85g P, got ${totals.protein}`);
    const micros = plain(app.run('computeMicrosForDay()'));
    assert.ok(micros.calcium >= 600, `Expected high calcium >= 600mg from Paneer+Dahi+Ragi, got ${micros.calcium}`);

    const remKcal = 2200 - totals.calories;
    const solver = plain(app.run(`rustWasm.suggestMacroFillers(${JSON.stringify({
        remCalories: remKcal,
        remProtein: Math.max(0, 150 - totals.protein),
        remCarbs: Math.max(0, 230 - totals.carbs),
        remFats: Math.max(0, 65 - totals.fats)
    })})`));
    assert.ok(Array.isArray(solver.suggestions));
    if (remKcal > 60) assert.ok(solver.suggestions.length >= 1);
});

test('[T4-04] West & East Indian Regional Day (Pagination > 30 + Cuisine Badges + Seafood/Grain Grocery)', () => {
    const app = bootApp({ mode: 'wasm' });
    assertGlobalFunction(app, 'setSearchCuisineFilter', 'T4-04');
    assertGlobalFunction(app, 'loadMoreSearchResults', 'T4-04');

    app.run('openFoodSearchModal("breakfast"); setSearchCuisineFilter("Indian");');
    const container = app.document.getElementById('search-results-container');
    assert.equal(container.children.filter(c => c.classList && c.classList.contains('result')).length, 30);
    assert.ok(findShowMoreButtons(container).length >= 1, 'Expected .show-more-btn on Indian browse page 1 in T4-04');
    app.run('loadMoreSearchResults()');
    assert.equal(container.children.filter(c => c.classList && c.classList.contains('result')).length, 60);

    const poha = findTopMatch(searchStaples(app, 'kanda poha', 5), /poha/i, 'kanda poha');
    const dhokla = findTopMatch(searchStaples(app, 'khaman dhokla', 5), /dhokla/i, 'khaman dhokla');
    const vadaPav = findTopMatch(searchStaples(app, 'vada pav', 5), /vada\s*pav/i, 'vada pav');
    const jhol = findTopMatch(searchStaples(app, 'macher jhol', 5), /macher\s*jhol/i, 'macher jhol');
    const rice = findTopMatch(searchStaples(app, 'basmati rice', 5), /basmati/i, 'basmati rice');
    const momos = findTopMatch(searchStaples(app, 'chicken momos', 5), /momo/i, 'chicken momos');

    for (const [food, meal] of [
        [poha, 'breakfast'], [dhokla, 'breakfast'],
        [vadaPav, 'snacks'],
        [jhol, 'lunch'], [rice, 'lunch'],
        [momos, 'dinner']
    ]) {
        app.run(`openFoodReview(${JSON.stringify(food)}, { meal: ${JSON.stringify(meal)} })`);
        assert.match(String(app.document.getElementById('review-badges').innerHTML || ''), /badge\s+cuisine|cuisine\s+badge/i);
        app.run('confirmFoodReview()');
    }

    const groceries = plain(app.run('generateGroceryList("today")'));
    assert.ok(groceries.some(g => /macher\s*jhol/i.test(g.name) && g.category === 'protein'));
    assert.ok(groceries.some(g => /basmati/i.test(g.name) && g.category === 'grains'));
    const pohaGrocery = groceries.find(g => /poha/i.test(g.name));
    assert.ok(pohaGrocery && pohaGrocery.category === 'grains', `Expected Kanda Poha in "grains" aisle, got ${JSON.stringify(pohaGrocery)}`);
});

test('[T4-05] East & Southeast Asian Full Day (Dim Sum safe + Diacritics + Icons + Advisor Safety)', async () => {
    const app = bootApp({ mode: 'wasm' });

    const dimSumRes = await runOfflineSearch(app, { query: 'dim sum', meal: 'breakfast', cuisine: 'East Asian' });
    assert.ok(dimSumRes.results.length >= 1);
    assert.ok(!dimSumRes.results.some(f => f.type === 'Condiment'), 'Dim sum leaked Condiment');

    const dimSum = dimSumRes.results[0];
    const matcha = findTopMatch(searchStaples(app, 'matcha latte', 5), /matcha\s*latte/i, 'matcha latte');
    const pho = findTopMatch(searchStaples(app, 'phở bò', 5), /\bpho\b|phở/i, 'phở bò');
    const banhMi = findTopMatch(searchStaples(app, 'bánh mì', 5), /banh\s*mi|bánh\s*mì/i, 'bánh mì');
    const padThai = findTopMatch(searchStaples(app, 'pad thai', 5), /pad\s*thai/i, 'pad thai');
    const mangoSticky = findTopMatch(searchStaples(app, 'mango sticky rice', 5), /mango\s*sticky/i, 'mango sticky rice');

    logViaReview(app, dimSum, 'breakfast', 1);
    logViaReview(app, matcha, 'breakfast', 1);
    logViaReview(app, pho, 'lunch', 1);
    logViaReview(app, banhMi, 'lunch', 1);
    logViaReview(app, padThai, 'dinner', 1);
    logViaReview(app, mangoSticky, 'dinner', 1);

    assert.equal(plain(app.run(`rustWasm.foodIcon(${JSON.stringify(pho)})`))[1], 'meal');
    assert.equal(plain(app.run(`rustWasm.foodIcon(${JSON.stringify(matcha)})`))[1], 'drink');
    assert.equal(plain(app.run(`rustWasm.foodIcon(${JSON.stringify(mangoSticky)})`))[1], 'sweet');

    const totals = plain(app.run('dayTotals()'));
    assert.equal(totals.itemCount, 6);
    assert.ok(totals.calories >= 1200 && totals.calories <= 3200);
    assert.ok(Math.abs((totals.carbs - totals.fiber) - totals.netCarbs) <= 0.5);

    const micros = plain(app.run('computeMicrosForDay()'));
    const targets = {};
    for (const k of CANONICAL_MICRO_KEYS) targets[k] = 100;
    targets.calcium = 1000;
    targets.vitd = 15;
    const advice = plain(app.run(`rustWasm.micronutrientGapAdvice(${JSON.stringify({ avgIntakes: micros, targets, daysCount: 1 })})`));
    assert.ok(Array.isArray(advice.gaps) && advice.gaps.length >= 1, 'Expected >= 1 micronutrient gap in T4-05');
    assertAdvisorSafety(advice, 'T4-05', { minGaps: 1 });
    for (const gap of advice.gaps) {
        for (const e of gap.topFoods) {
            assert.doesNotMatch((e.food || e).name, /mango\s*sticky|matcha\s*latte/i);
        }
    }
});

test('[T4-06] Middle Eastern & Mediterranean Full Day (Diacritics + Pita safe + Legacy Hummus + 1.5x Scaling)', async () => {
    const app = bootApp({ mode: 'wasm' });

    const pitaRes = await runOfflineSearch(app, { query: 'pita', meal: 'breakfast', cuisine: 'Middle Eastern' });
    assert.ok(pitaRes.results.length >= 1 && !pitaRes.results.some(f => /pepitas|pumpkin\s*seeds/i.test(f.name)));
    const pita = findTopMatch(pitaRes.results, /pita/i, 'pita');
    const shakshuka = findTopMatch(searchStaples(app, 'shakshuka', 5), /shakshuka/i, 'shakshuka');
    logViaReview(app, shakshuka, 'breakfast', 1);
    logViaReview(app, pita, 'breakfast', 1);

    const doner = findTopMatch(searchStaples(app, 'döner', 5), /doner|döner/i, 'döner');
    const tabbouleh = findTopMatch(searchStaples(app, 'tabbouleh', 5), /tabbouleh/i, 'tabbouleh');
    const hummus = findTopMatch(searchStaples(app, 'hummus', 5), /hummus/i, 'hummus');
    logViaReview(app, doner, 'lunch', 1);
    logViaReview(app, tabbouleh, 'lunch', 1);
    logViaReview(app, hummus, 'lunch', 1);

    await runOfflineSearch(app, { query: 'greek salad', meal: 'dinner', cuisine: 'European' });
    const paella = findTopMatch(searchStaples(app, 'paella', 5), /paella/i, 'paella');
    const greekSalad = findTopMatch(searchStaples(app, 'greek salad', 5), /greek\s*salad/i, 'greek salad');
    const gsDef = plain(app.run(`defaultPortionFood(${JSON.stringify(greekSalad)})`));
    logViaReview(app, paella, 'dinner', 1);
    logViaReview(app, greekSalad, 'dinner', 1.5);

    const dinner = plain(app.run('appState.dailyLogs[appState.currentDate].meals.dinner'));
    const loggedGs = dinner.find(f => /greek\s*salad/i.test(f.name));
    assert.ok(Math.abs(loggedGs.calories - gsDef.calories * 1.5) <= 4);

    const totals = plain(app.run('dayTotals()'));
    assert.ok(totals.calories >= 1200 && totals.calories <= 3000, `Middle East + Med day kcal=${totals.calories}`);
    const micros = plain(app.run('computeMicrosForDay()'));
    assert.ok(micros.vitc >= 25 && micros.vitk >= 40, 'Expected Vit C & Vit K from Tabbouleh + Greek Salad');
});

test('[T4-07] African Full Day (West/East/North/Southern African + 60g Biltong Protein + Grocery + Advisor)', () => {
    const app = bootApp({ mode: 'wasm' });
    assertGlobalFunction(app, 'setSearchCuisineFilter', 'T4-07');

    app.run('openFoodSearchModal("breakfast"); setSearchCuisineFilter("African");');
    const africanRows = app.document.getElementById('search-results-container').children.filter(c => c.classList && c.classList.contains('result'));
    assert.ok(africanRows.length >= 20);

    const injera = findTopMatch(searchStaples(app, 'injera', 5), /injera/i, 'injera');
    const misir = findTopMatch(searchStaples(app, 'misir wat', 5), /misir\s*wat/i, 'misir wat');
    const jollof = findTopMatch(searchStaples(app, 'jollof', 5), /jollof/i, 'jollof');
    const egusi = findTopMatch(searchStaples(app, 'egusi', 5), /egusi/i, 'egusi');
    const plantain = findTopMatch(searchStaples(app, 'fried plantain', 5), /plantain/i, 'fried plantain');
    const biltong = findTopMatch(searchStaples(app, 'biltong', 5), /biltong/i, 'biltong');
    const koshari = findTopMatch(searchStaples(app, 'koshari', 5), /koshari|kushari/i, 'koshari');

    logViaReview(app, injera, 'breakfast', 1);
    logViaReview(app, misir, 'breakfast', 1);
    logViaReview(app, jollof, 'lunch', 1);
    logViaReview(app, egusi, 'lunch', 1);
    logViaReview(app, plantain, 'lunch', 1);
    app.run(`logFood(scaleFoodPortion(${JSON.stringify(biltong)}, 60), 'snacks', { silent: true })`);
    logViaReview(app, koshari, 'dinner', 1);

    const snackBiltong = plain(app.run('appState.dailyLogs[appState.currentDate].meals.snacks[0]'));
    assert.ok(snackBiltong.protein >= 24, `60g Biltong expected >= 24g protein, got ${snackBiltong.protein}`);

    const totals = plain(app.run('dayTotals()'));
    assert.ok(totals.calories >= 1300 && totals.calories <= 3200, `African full day kcal=${totals.calories}`);
    assert.ok(totals.fiber >= 20, `Expected African full day fiber >= 20g, got ${totals.fiber}`);

    const groceries = plain(app.run('generateGroceryList("today")'));
    assert.ok(groceries.some(g => /plantain/i.test(g.name) && g.category === 'produce'));
    assert.ok(groceries.some(g => /biltong/i.test(g.name) && g.category === 'protein'));

    const micros = plain(app.run('computeMicrosForDay()'));
    const targets = {};
    for (const k of CANONICAL_MICRO_KEYS) targets[k] = 100;
    targets.calcium = 1000;
    targets.vitd = 15;
    const advice = plain(app.run(`rustWasm.micronutrientGapAdvice(${JSON.stringify({ avgIntakes: micros, targets, daysCount: 1 })})`));
    assert.ok(Array.isArray(advice.gaps) && advice.gaps.length >= 1, 'Expected >= 1 micronutrient gap in T4-07');
    assertAdvisorSafety(advice, 'T4-07', { minGaps: 1 });
});

test('[T4-08] Latin American & Caribbean Full Day (Diacritics + Taco NLP + Taco↛Bacon + Protein Grocery)', () => {
    const app = bootApp({ mode: 'wasm' });
    assertGlobalFunction(app, 'setSearchCuisineFilter', 'T4-08');
    app.run('openFoodSearchModal("breakfast"); setSearchCuisineFilter("Latin American & Caribbean");');

    const pao = findTopMatch(searchStaples(app, 'pão de queijo', 5), /p[aã]o\s*de\s*queijo/i, 'pão de queijo');
    const arepa = findTopMatch(searchStaples(app, 'arepa', 5), /arepa/i, 'arepa');
    logViaReview(app, pao, 'breakfast', 1);
    logViaReview(app, arepa, 'breakfast', 1);

    // Lunch via NLP
    app.document.getElementById('nlp-quick-input').value = '2 tacos and 2 tbsp guacamole for lunch';
    app.run('submitNaturalQuickLog()');
    const lunch = plain(app.run('appState.dailyLogs[appState.currentDate].meals.lunch'));
    assert.equal(lunch.length, 2);

    // Snack & Dinner
    const empanada = findTopMatch(searchStaples(app, 'empanada', 5), /empanada/i, 'empanada');
    const feijoada = findTopMatch(searchStaples(app, 'feijoada', 5), /feijoada/i, 'feijoada');
    const ceviche = findTopMatch(searchStaples(app, 'ceviche', 5), /ceviche/i, 'ceviche');
    const jerk = findTopMatch(searchStaples(app, 'jerk chicken', 5), /jerk\s*chicken/i, 'jerk chicken');

    logViaReview(app, empanada, 'snacks', 1);
    logViaReview(app, feijoada, 'dinner', 1);
    logViaReview(app, ceviche, 'dinner', 1);
    logViaReview(app, jerk, 'dinner', 1);

    assert.ok(!searchStaples(app, 'taco', 5).some(f => /\bbacon\b/i.test(f.name)));
    for (const f of [pao, arepa, empanada, feijoada, ceviche, jerk]) {
        assert.equal(f.region, 'Latin American & Caribbean');
    }

    const totals = plain(app.run('dayTotals()'));
    assert.ok(totals.calories >= 1400 && totals.calories <= 3200, `Latin/Caribbean day kcal=${totals.calories}`);
    assert.ok(totals.protein >= 65, `Expected high protein from Ceviche+Jerk+Feijoada, got ${totals.protein}`);

    const groceries = plain(app.run('generateGroceryList("today")'));
    assert.ok(groceries.some(g => /ceviche/i.test(g.name) && g.category === 'protein'));
    assert.ok(groceries.some(g => /jerk/i.test(g.name) && g.category === 'protein'));
});

test('[T4-09] Strict-CSP Offline Android/PWA Simulation Across All 10 Regions (WASM & localStorage Blocked)', () => {
    const fbApp = bootApp({ mode: 'fallback', blockStorage: true, setupStaples: true });
    assert.equal(fbApp.isWasmActive(), false);
    assertGlobalFunction(fbApp, 'setSearchCuisineFilter', 'T4-09');

    const full = fullStapleFoods(fbApp);
    assert.ok(full.length >= 500, `Expected >= 500 foods in strict-CSP fallback, got ${full.length}`);

    const cuisines = listCuisines(fbApp);
    assert.equal(cuisines.length, CANONICAL_REGIONS.length);
    for (const r of CANONICAL_REGIONS) {
        assert.ok(cuisines.some(c => c.id === r && c.count > 0), `Fallback missing region "${r}"`);
    }

    // Browse all 10 region chips via real index.html CSP handlers
    const html = readIndexHtml();
    const chips = extractHtmlButtonsInContainer(html, 'search-cuisine-chips');
    assert.equal(chips.length, 11);
    fbApp.run('openFoodSearchModal("lunch")');
    for (const chip of chips) {
        clickCspElement(fbApp, chip);
    }

    // Diacritic & alias queries under strict CSP
    for (const [q, re] of [
        ['chapati', /roti|chapati/i],
        ['phở bò', /\bpho\b|phở/i],
        ['döner', /doner|döner/i],
        ['tortilla española', /tortilla\s*espa[nñ]ola|spanish.*omelette/i],
        ['pão de queijo', /p[aã]o\s*de\s*queijo/i]
    ]) {
        findTopMatch(searchStaples(fbApp, q, 5), re, `csp:${q}`);
    }

    // Offline Indian + Global NLP logging with sandboxed storage
    fbApp.document.getElementById('nlp-quick-input').value = '2 rotis, 1 katori dal tadka, 1 bowl fried rice';
    fbApp.run('submitNaturalQuickLog()');
    const totals = plain(fbApp.run('dayTotals()'));
    assert.equal(totals.itemCount, 3);
    assert.ok(totals.calories >= 450);

    // Advisor safety under strict CSP
    const targets = {};
    const avgIntakes = {};
    for (const k of CANONICAL_MICRO_KEYS) {
        targets[k] = 100;
        avgIntakes[k] = ['calcium', 'iron', 'vitd', 'folate'].includes(k) ? 0 : 120;
    }
    const advice = plain(fbApp.run(`rustWasm.micronutrientGapAdvice(${JSON.stringify({ avgIntakes, targets, daysCount: 7 })})`));
    assert.ok(Array.isArray(advice.gaps) && advice.gaps.length >= 1, 'Expected >= 1 micronutrient gap in T4-09 strict-CSP fallback');
    assertAdvisorSafety(advice, 'T4-09-csp', { minGaps: 1 });

    // SW offline shell validation
    const sw = readServiceWorker();
    assert.match(sw, /CACHE\s*=\s*['"]macroflow-v3\.6['"]/);
    const shellMatch = sw.match(/const\s+SHELL\s*=\s*\[([\s\S]*?)\]/);
    assert.ok(shellMatch, 'Could not find SHELL array in sw.js');
    assert.doesNotMatch(shellMatch[1], /\.wasm\b/i, 'sw.js SHELL must never list any .wasm asset');
    for (const m of shellMatch[1].matchAll(/['"]([^'"]+)['"]/g)) {
        const rel = m[1] === './' ? 'index.html' : m[1].replace(/^\.\//, '');
        assert.ok(repoFileExists(rel), `SW SHELL missing file on disk: ${rel}`);
    }
});

test('[T4-10] Multi-Cuisine Omnibox (Cmd+K) + Batch NLP + Natto Vit K Micros + Combined Smart Grocery', () => {
    const app = bootApp({ mode: 'wasm' });

    // 1. Indian breakfast via Omnibox NLP
    app.run('openOmniboxModal(); onOmniboxInput("2 idlis, 1 katori sambar for breakfast"); submitOmniboxNaturalMeal();');

    // 2. Japanese lunch via Omnibox search + log
    const nigiri = findTopMatch(searchStaples(app, 'salmon nigiri', 5), /nigiri|sushi/i, 'salmon nigiri');
    const natto = findTopMatch(searchStaples(app, 'natto', 5), /natto/i, 'natto');
    const misoSoup = findTopMatch(searchStaples(app, 'miso soup', 5), /miso\s*soup|miso/i, 'miso soup');
    app.run(`
        openOmniboxModal();
        onOmniboxInput('natto');
        logFood(defaultPortionFood(${JSON.stringify(nigiri)}), 'lunch', { silent: true });
        logFood(defaultPortionFood(${JSON.stringify(natto)}), 'lunch', { silent: true });
        logFood(defaultPortionFood(${JSON.stringify(misoSoup)}), 'lunch', { silent: true });
        closeOmniboxModal();
    `);

    // 3. Mexican dinner via Omnibox NLP
    app.run('openOmniboxModal(); onOmniboxInput("2 tacos, 2 tbsp guacamole for dinner"); submitOmniboxNaturalMeal();');

    // 4. Switch to Nutrition/Dashboard & inspect micronutrients + advisor + grocery
    app.run('initializeMicronutrientsUI(); switchTab("dashboard"); renderAll();');
    const micros = plain(app.run('computeMicrosForDay()'));
    assert.ok(micros.vitk >= 80, `Expected significantly elevated Vitamin K from Natto, got ${micros.vitk}`);
    assert.ok(micros.sodium >= 400, `Expected sodium reflected from Miso Soup + meals, got ${micros.sodium}`);

    const targets = {};
    for (const k of CANONICAL_MICRO_KEYS) targets[k] = 100;
    const advice = plain(app.run(`rustWasm.micronutrientGapAdvice(${JSON.stringify({ avgIntakes: micros, targets, daysCount: 1 })})`));
    assert.ok(Array.isArray(advice.gaps) && advice.gaps.length >= 1, 'Expected >= 1 micronutrient gap in T4-10');
    assertAdvisorSafety(advice, 'T4-10', { minGaps: 1 });

    const groceries = plain(app.run('generateGroceryList("today")'));
    assert.ok(groceries.length >= 5);
    const reminders = app.run('formatGroceryListText()');
    assert.ok(reminders.length > 50);
});

test('[T4-11] Multi-Timezone Cross-Border User Workflow (Asia/Kolkata IST vs America/Toronto EDT at 19:00Z)', () => {
    const script = `
        const poha = helpers.findTopMatch(helpers.searchStaples(app, 'kanda poha', 5), /poha/i, 'kanda poha');
        const chai = helpers.findTopMatch(helpers.searchStaples(app, 'masala chai', 5), /masala\\s*chai|chai/i, 'masala chai');
        const dal = helpers.findTopMatch(helpers.searchStaples(app, 'dal tadka', 5), /dal\\s*tadka/i, 'dal tadka');
        const roti = helpers.findTopMatch(helpers.searchStaples(app, 'roti', 5), /roti|chapati/i, 'roti');
        const pho = helpers.findTopMatch(helpers.searchStaples(app, 'phở bò', 5), /\\bpho\\b|phở/i, 'phở bò');

        app.run('logFood(defaultPortionFood(' + JSON.stringify(poha) + '), "breakfast", { silent: true })');
        app.run('logFood(defaultPortionFood(' + JSON.stringify(chai) + '), "breakfast", { silent: true })');
        app.run('logFood(defaultPortionFood(' + JSON.stringify(dal) + '), "lunch", { silent: true })');
        app.run('logFood(scaleFoodPortion(' + JSON.stringify(roti) + ', 70), "lunch", { silent: true })');
        app.run('logFood(defaultPortionFood(' + JSON.stringify(pho) + '), "dinner", { silent: true })');
        app.run('addWater(1500)');
        app.document.getElementById('weight-log-input').value = '72.5';
        app.run('logCurrentWeight()');
        app.run('saveCurrentDayAsTemplate("Cross Border Day")');
        app.run('copyDayToTomorrow()');

        const today = app.run('appState.currentDate');
        const tomorrow = app.run('localDateKey(localDayOffset(1))');
        return {
            today,
            tomorrow,
            todayTotals: helpers.plain(app.run('dayTotals(' + JSON.stringify(today) + ')')),
            tomorrowTotals: helpers.plain(app.run('dayTotals(' + JSON.stringify(tomorrow) + ')')),
            waterMl: app.run('dayWaterMl(' + JSON.stringify(today) + ')'),
            csv: app.run('buildNutritionCsv()')
        };
    `;

    const ist = runInTimezoneSubprocess('Asia/Kolkata', '2026-10-05T19:00:00Z', script);
    const tor = runInTimezoneSubprocess('America/Toronto', '2026-10-05T19:00:00Z', script);

    assert.equal(ist.today, '2026-10-06');
    assert.equal(ist.tomorrow, '2026-10-07');
    assert.equal(tor.today, '2026-10-05');
    assert.equal(tor.tomorrow, '2026-10-06');

    assert.deepEqual(ist.todayTotals, tor.todayTotals, 'Cross-border macro totals diverged across timezones');
    assert.equal(ist.tomorrowTotals.calories, ist.todayTotals.calories);
    assert.equal(tor.tomorrowTotals.calories, tor.todayTotals.calories);
    assert.equal(ist.waterMl, 1500);
    assert.equal(tor.waterMl, 1500);
    assert.ok(ist.csv.includes('2026-10-06') && ist.csv.includes('2026-10-07') && !ist.csv.includes('2026-10-05'));
    assert.ok(tor.csv.includes('2026-10-05') && tor.csv.includes('2026-10-06') && !tor.csv.includes('2026-10-07'));
});

test('[T4-12] Custom Family Recipe + Built-in Indian Catalog Workflow (Dedup Coexistence + 2-Serving Thali + Grocery)', () => {
    const app = bootApp({ mode: 'wasm' });

    // 1. Create custom family food via real UI form
    app.run('openCustomFoodModal()');
    app.document.getElementById('custom-food-name').value = "Grandma's Millet Khichdi";
    app.document.getElementById('custom-food-size').value = '100';
    app.document.getElementById('custom-food-unit').value = 'g';
    app.document.getElementById('custom-food-calories').value = '145';
    app.document.getElementById('custom-food-protein').value = '5.5';
    app.document.getElementById('custom-food-carbs').value = '24';
    app.document.getElementById('custom-food-fats').value = '3';
    app.document.getElementById('custom-food-fiber').value = '4.5';
    app.run('saveCustomFood()');

    // 2. Verify coexistence with built-in Khichdi in searchLocalUnified
    const search = plain(app.run('searchLocalUnified("khichdi")'));
    const customKhichdi = search.foods.find(f => f.name === "Grandma's Millet Khichdi");
    const builtinKhichdi = search.foods.find(f => /khichdi|khichuri/i.test(f.name) && f.region === 'Indian');
    assert.ok(customKhichdi, 'Custom family khichdi missing from searchLocalUnified');
    assert.ok(builtinKhichdi, 'Built-in Indian khichdi missing or deduped away');

    // 3. Build 2-serving "Sunday Family Thali" recipe combining custom + built-in Indian staples
    const palak = findTopMatch(searchStaples(app, 'palak paneer', 5), /palak\s*paneer/i, 'palak paneer');
    const roti = findTopMatch(searchStaples(app, 'roti', 5), /roti|chapati/i, 'roti');
    const dahiHits = searchStaples(app, 'dahi', 10).filter(f => !/vada|bhalla|puri|rice|kadhi|raita/i.test(f.name));
    const dahi = findTopMatch(dahiHits, /dahi|curd/i, 'dahi');

    app.run('openRecipeBuilderModal()');
    app.document.getElementById('recipe-name').value = 'Sunday Family Thali';
    app.document.getElementById('recipe-servings').value = '2';
    app.run(`
        addRecipeIngredient(scaleFoodPortion(${JSON.stringify(customKhichdi)}, 200));
        addRecipeIngredient(defaultPortionFood(${JSON.stringify(palak)}));
        addRecipeIngredient(scaleFoodPortion(${JSON.stringify(roti)}, 70));
        addRecipeIngredient(defaultPortionFood(${JSON.stringify(dahi)}));
        saveRecipeBuilder();
    `);

    const saved = plain(app.run('appState.savedMeals[appState.savedMeals.length - 1]'));
    assert.equal(saved.name, 'Sunday Family Thali');
    assert.equal(saved.servings, 2);
    const totalRecipeKcal = saved.items.reduce((s, f) => s + Number(f.calories || 0), 0);

    // 4. Log 1 serving (50% of 2-serving recipe) to lunch & verify Diary + Recipe Grocery List
    app.run(`logSavedMeal(${JSON.stringify(saved.id)}, 'lunch', 1)`);
    const lunch = plain(app.run('appState.dailyLogs[appState.currentDate].meals.lunch'));
    assert.equal(lunch.length, 4, `Expected all 4 Thali components logged, got ${lunch.length}`);
    const totals = plain(app.run('dayTotals()'));
    assert.ok(
        Math.abs(totals.calories - totalRecipeKcal * 0.5) <= 6,
        `1 serving of 2-serving Thali expected ~${(totalRecipeKcal * 0.5).toFixed(1)} kcal, got ${totals.calories}`
    );

    const groceries = plain(app.run('generateGroceryList("recipes")'));
    assert.ok(groceries.length >= 4, `Expected >= 4 recipe grocery items, got ${groceries.length}`);
    assert.ok(groceries.some(g => /Grandma's Millet Khichdi/i.test(g.name)));
});
