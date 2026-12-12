'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const {
    bootApp,
    plain,
    readRepoFile,
    repoFileExists,
    fileSizeBytes,
    sha256File,
    readIndexHtml,
    readStylesCss,
    readServiceWorker,
    extractHtmlElementTag,
    extractHtmlButtonsInContainer,
    extractDescribeExampleButtons,
    extractRowNames,
    findShowMoreButtons,
    assertGlobalFunction,
    assertDomIdInHtml,
    clickCspElement,
    runOfflineSearch,
    runInTimezoneSubprocess,
    findTopMatch,
    searchStaples,
    fullStapleFoods,
    initialStapleFoods
} = require('../helpers.cjs');
const {
    CANONICAL_CUISINE_CHIPS,
    RAW_NDB_BLEED_RE,
    ANDROID_STAGED_ASSETS
} = require('../lib/contracts.cjs');

// ============================================================================
// F17: Mobile-First Cuisine Discovery UI, Composable Filtering, Pagination & Badges (8 Tier 1 tests)
// ============================================================================

test('[T1-F17-01] Pre-rendered #search-cuisine-chips contains all 11 canonical chips with CSP-safe handlers', () => {
    const html = readIndexHtml();
    assertDomIdInHtml(html, 'search-filter-chips', 'F17 filter chips');
    assertDomIdInHtml(html, 'search-cuisine-chips', 'F17 cuisine chips');

    const filterPos = html.indexOf('id="search-filter-chips"');
    const cuisinePos = html.indexOf('id="search-cuisine-chips"');
    assert.ok(cuisinePos > filterPos, 'Expected #search-cuisine-chips to be placed directly after #search-filter-chips');

    const buttons = extractHtmlButtonsInContainer(html, 'search-cuisine-chips');
    assert.equal(
        buttons.length,
        CANONICAL_CUISINE_CHIPS.length,
        `Expected ${CANONICAL_CUISINE_CHIPS.length} cuisine chips, found ${buttons.length}`
    );

    const app = bootApp({ mode: 'wasm' });
    assertGlobalFunction(app, 'setSearchCuisineFilter', 'F17 chip CSP execution');
    app.run('openFoodSearchModal("lunch")');

    for (let i = 0; i < CANONICAL_CUISINE_CHIPS.length; i++) {
        const spec = CANONICAL_CUISINE_CHIPS[i];
        const btn = buttons.find(b => b.dataset.cuisine === spec.id);
        assert.ok(btn, `Missing cuisine chip button with data-cuisine="${spec.id}"`);
        assert.match(
            btn.onclick,
            new RegExp(`setSearchCuisineFilter\\(['"]${spec.id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['"]\\)`),
            `Chip "${spec.id}" onclick must invoke setSearchCuisineFilter('${spec.id}'), got "${btn.onclick}"`
        );
        clickCspElement(app, btn);
    }
});

test('[T1-F17-02] Empty-query cuisine browse hides #often-logged-panel and paginates at 30 items', () => {
    const app = bootApp({ mode: 'wasm' });
    assertGlobalFunction(app, 'setSearchCuisineFilter', 'F17 empty-query browse');

    app.run('openFoodSearchModal("lunch")');
    app.run('setSearchCuisineFilter("Indian")');

    const panel = app.document.getElementById('often-logged-panel');
    assert.equal(panel.classList.contains('hidden'), true, 'Expected #often-logged-panel hidden during cuisine browse');

    const container = app.document.getElementById('search-results-container');
    const rows = container.children.filter(c => c.classList && c.classList.contains('result'));
    assert.equal(rows.length, 30, `Expected initial cuisine browse page to render exact 30 rows, got ${rows.length}`);

    const showMoreBtns = findShowMoreButtons(container);
    assert.ok(showMoreBtns.length >= 1, 'Expected .show-more-btn rendered when Indian staples > 30');
    const btnText = showMoreBtns[0].text || `${showMoreBtns[0].innerText || ''} ${showMoreBtns[0].textContent || ''} ${showMoreBtns[0].innerHTML || ''}`;
    assert.match(btnText, /show\s*more.*\d+/i, `Expected Show more button with remaining count, got "${btnText}"`);

    const byName = new Map(fullStapleFoods(app).map(f => [f.name, f]));
    const names = extractRowNames(container);
    for (const name of names) {
        const item = byName.get(name);
        assert.ok(item && item.region === 'Indian', `Row "${name}" is not an Indian staple`);
    }
});

test('[T1-F17-03] "Show more" pagination increments by 30 and disappears at end of list', () => {
    const app = bootApp({ mode: 'wasm' });
    assertGlobalFunction(app, 'setSearchCuisineFilter', 'F17 pagination');
    assertGlobalFunction(app, 'loadMoreSearchResults', 'F17 pagination');

    const totalIndian = fullStapleFoods(app).filter(f => f.region === 'Indian').length;
    assert.ok(totalIndian > 60, `Expected > 60 Indian staples to verify multi-page pagination, got ${totalIndian}`);

    app.run('openFoodSearchModal("lunch")');
    app.run('setSearchCuisineFilter("Indian")');

    const container = app.document.getElementById('search-results-container');
    const countRows = () => container.children.filter(c => c.classList && c.classList.contains('result')).length;
    assert.equal(countRows(), 30, 'Page 1 must show 30 rows');

    app.run('loadMoreSearchResults()');
    assert.equal(countRows(), Math.min(60, totalIndian), 'Page 2 must show 60 rows');

    let guard = 0;
    while (findShowMoreButtons(container).length > 0 && guard < 30) {
        app.run('loadMoreSearchResults()');
        guard += 1;
    }

    assert.equal(countRows(), totalIndian, `Expected all ${totalIndian} Indian rows visible at end of pagination, got ${countRows()}`);
    assert.equal(findShowMoreButtons(container).length, 0, '.show-more-btn must disappear once all items are loaded');
});

test('[T1-F17-04] Composable filtering: Cuisine + Density (high_protein, high_fiber, low_carb)', () => {
    const app = bootApp({ mode: 'wasm' });
    assertGlobalFunction(app, 'setSearchCuisineFilter', 'F17 composable density');
    const byName = new Map(fullStapleFoods(app).map(f => [f.name, f]));
    const container = app.document.getElementById('search-results-container');
    const resolveRows = (label) => {
        const names = extractRowNames(container);
        const items = names.map(n => byName.get(n));
        const missing = names.filter((_, idx) => !items[idx]);
        assert.equal(missing.length, 0, `${label}: rendered row names failed catalog lookup: [${missing.join(', ')}]`);
        return items;
    };

    app.run('openFoodSearchModal("lunch")');
    app.run('setSearchCuisineFilter("Indian")');

    // Indian + high_protein
    app.run('setSearchDensityFilter("high_protein")');
    const hpItems = resolveRows('Indian+high_protein');
    assert.ok(hpItems.length >= 5, `Expected >= 5 Indian high_protein items, got ${hpItems.length}`);
    for (let i = 0; i < hpItems.length; i++) {
        assert.equal(hpItems[i].region, 'Indian', `Non-Indian "${hpItems[i].name}" leaked in Indian+high_protein`);
        assert.ok(hpItems[i].protein >= 5, `"${hpItems[i].name}" protein=${hpItems[i].protein} < 5`);
        if (i > 0) {
            const prevDensity = hpItems[i - 1].protein / Math.max(1, hpItems[i - 1].calories);
            const curDensity = hpItems[i].protein / Math.max(1, hpItems[i].calories);
            assert.ok(prevDensity + 1e-6 >= curDensity, `Indian+high_protein sort order broken at index ${i}`);
        }
    }

    // Indian + high_fiber
    app.run('setSearchDensityFilter("high_fiber")');
    const hfItems = resolveRows('Indian+high_fiber');
    assert.ok(hfItems.length >= 5, `Expected >= 5 Indian high_fiber items, got ${hfItems.length}`);
    for (let i = 0; i < hfItems.length; i++) {
        assert.equal(hfItems[i].region, 'Indian', `Non-Indian "${hfItems[i].name}" leaked in Indian+high_fiber`);
        assert.ok(hfItems[i].fiber >= 2.5, `"${hfItems[i].name}" fiber=${hfItems[i].fiber} < 2.5`);
        if (i > 0) {
            assert.ok(hfItems[i - 1].fiber + 1e-6 >= hfItems[i].fiber, `Indian+high_fiber sort order broken at index ${i}`);
        }
    }

    // Indian + low_carb
    app.run('setSearchDensityFilter("low_carb")');
    const lcItems = resolveRows('Indian+low_carb');
    assert.ok(lcItems.length >= 3, `Expected >= 3 Indian low_carb items, got ${lcItems.length}`);
    for (const item of lcItems) {
        assert.equal(item.region, 'Indian', `Non-Indian "${item.name}" leaked in Indian+low_carb`);
        assert.ok(item.netCarbs <= 12.01, `"${item.name}" netCarbs=${item.netCarbs} > 12`);
    }
});

test('[T1-F17-05] Composable filtering: Cuisine + Text Query ("chicken" in Indian vs East Asian)', async () => {
    const app = bootApp({ mode: 'wasm' });
    const byName = new Map(fullStapleFoods(app).map(f => [f.name, f]));

    const indRes = await runOfflineSearch(app, { query: 'chicken', cuisine: 'Indian' });
    const indNames = extractRowNames(indRes.container);
    assert.ok(indNames.length >= 3, `Expected >= 3 Indian chicken results, got [${indNames.join(', ')}]`);
    for (const n of indNames) {
        const item = byName.get(n);
        assert.ok(item && item.region === 'Indian', `Non-Indian "${n}" leaked into chicken+Indian`);
    }

    const eaRes = await runOfflineSearch(app, { query: 'chicken', cuisine: 'East Asian' });
    const eaNames = extractRowNames(eaRes.container);
    assert.ok(eaNames.length >= 2, `Expected >= 2 East Asian chicken results, got [${eaNames.join(', ')}]`);
    for (const n of eaNames) {
        const item = byName.get(n);
        assert.ok(item && item.region === 'East Asian', `Non-East-Asian "${n}" leaked into chicken+East Asian`);
    }
});

test('[T1-F17-06] Cuisine badge <span class="badge cuisine"> renders in Search rows AND #review-badges', async () => {
    const app = bootApp({ mode: 'wasm' });
    const res = await runOfflineSearch(app, { query: 'masala dosa', cuisine: 'Indian' });
    assert.ok(res.rows.length >= 1, 'Expected >= 1 search row for masala dosa');

    const CUISINE_BADGE_RE = /<span\b[^>]*\bclass=["'][^"']*(?:\bbadge\b[^"']*\bcuisine\b|\bcuisine\b[^"']*\bbadge\b)[^"']*["'][^>]*>[^<]+<\/span>/i;
    const rowHtml = res.rows[0].innerHTML || '';
    assert.match(
        rowHtml,
        CUISINE_BADGE_RE,
        `Search row missing <span class="badge cuisine"> badge: ${rowHtml}`
    );

    const dosa = findTopMatch(searchStaples(app, 'masala dosa', 5), /masala\s*dosa/i, 'masala dosa');
    app.run(`openFoodReview(${JSON.stringify(dosa)}, { meal: 'breakfast' })`);
    const reviewBadgesHtml = app.document.getElementById('review-badges').innerHTML || '';
    assert.match(
        reviewBadgesHtml,
        CUISINE_BADGE_RE,
        `#review-badges missing <span class="badge cuisine"> badge: ${reviewBadgesHtml}`
    );
});

test('[T1-F17-07] Clean Diary, Food Review & Nutrition Label subtitle (zero raw NDB/source bleed)', () => {
    const app = bootApp({ mode: 'wasm' });
    const full = fullStapleFoods(app);
    const byName = new Map(full.map(f => [f.name, f]));

    const probeFoods = [
        byName.get('Paneer (Indian Cheese)'),
        byName.get('Miso Paste (Red)'),
        byName.get('Fish and Chips (Battered Cod, per 100g)'),
        findTopMatch(searchStaples(app, 'masala dosa', 5), /dosa/i, 'masala dosa')
    ].filter(Boolean);
    assert.equal(probeFoods.length, 4, 'Expected all 4 probe foods present');

    for (const food of probeFoods) {
        app.run(`openFoodReview(${JSON.stringify(food)}, { meal: 'lunch' })`);
        const reviewBrand = String(app.document.getElementById('review-brand').innerText || '');
        assert.doesNotMatch(reviewBrand, RAW_NDB_BLEED_RE, `#review-brand leaked raw NDB source on "${food.name}": "${reviewBrand}"`);

        app.run(`openNutritionLabel(${JSON.stringify(food)})`);
        const labelBrand = String(app.document.getElementById('label-food-brand').innerText || '');
        assert.doesNotMatch(labelBrand, RAW_NDB_BLEED_RE, `#label-food-brand leaked raw NDB source on "${food.name}": "${labelBrand}"`);

        app.run(`logFood(${JSON.stringify(food)}, 'lunch', { silent: true })`);
    }

    app.run('renderAll()');
    const lunchContainer = app.document.getElementById('logged-list-lunch');
    const diaryText = lunchContainer.children.map(c => `${c.innerHTML || ''} ${c.innerText || ''}`).join('\n') + (lunchContainer.innerHTML || '');
    assert.doesNotMatch(diaryText, RAW_NDB_BLEED_RE, `Diary rows leaked raw NDB source: ${diaryText.slice(0, 400)}`);
});

test('[T1-F17-08] CSS rules (.cuisine-chips, .badge.cuisine, .show-more-btn) & fast empty-query switching', () => {
    const css = readStylesCss();
    assert.match(css, /\.cuisine-chips\b/, 'styles/app.css missing .cuisine-chips');
    assert.match(css, /\.badge\.cuisine\b/, 'styles/app.css missing .badge.cuisine');
    assert.match(css, /\.show-more-btn\b/, 'styles/app.css missing .show-more-btn');
    assert.doesNotMatch(css, /#af52de|#bf5af2/i, 'styles/app.css must not contain forbidden purple hex accents');

    const app = bootApp({ mode: 'wasm' });
    assertGlobalFunction(app, 'setSearchCuisineFilter', 'F17 fast switch');
    app.run('openFoodSearchModal("lunch")');

    const regions = ['Indian', 'East Asian', 'European', 'African', 'all'];
    const densities = ['all', 'high_protein', 'high_fiber', 'low_carb'];

    const t0 = performance.now();
    for (let i = 0; i < 20; i++) {
        const r = regions[i % regions.length];
        const d = densities[i % densities.length];
        app.run(`setSearchCuisineFilter(${JSON.stringify(r)}); setSearchDensityFilter(${JSON.stringify(d)});`);
    }
    const avgMs = (performance.now() - t0) / 20;
    assert.ok(avgMs < 25.0, `Expected empty-query cuisine+density switch avg < 25ms, got ${avgMs.toFixed(2)}ms`);
});

// ============================================================================
// F18: Describe Meal Copy, NLP Unit Trigger & Global Smart Grocery Categorization (7 Tier 1 tests)
// ============================================================================

test('[T1-F18-01] Indian meal example chip exists in #modal-describe-meal and logs offline via CSP handler', () => {
    const html = readIndexHtml();
    const btns = extractDescribeExampleButtons(html);
    assert.ok(btns.length >= 1, 'Expected describe example buttons in #modal-describe-meal');

    const indianBtn = btns.find(b => /roti|chapati|dal|paneer|idli|dosa|sambar|paratha|biryani|poha/i.test(`${b.text} ${b.onclick}`));
    assert.ok(
        indianBtn,
        `Expected an Indian meal example chip in #modal-describe-meal .describe-examples, found: [${btns.map(b => b.text).join(' | ')}]`
    );

    const app = bootApp({ mode: 'wasm' });
    app.run('openDescribeModal("dinner")');
    clickCspElement(app, indianBtn);

    const text = app.document.getElementById('describe-meal-textarea').value;
    assert.ok(text.trim().length > 0, 'Indian describe chip failed to populate #describe-meal-textarea');
    const preview = app.document.getElementById('describe-offline-preview');
    assert.equal(preview.classList.contains('hidden'), false, '#describe-offline-preview remained hidden after clicking Indian example');

    app.run('logDescribeOfflineMeal()');
    const dinnerItems = plain(app.run('appState.dailyLogs[appState.currentDate].meals.dinner'));
    assert.ok(dinnerItems.length >= 2, `Expected >= 2 offline-parsed Indian items logged to dinner, got ${dinnerItems.length}`);
    const totals = plain(app.run('dayTotals()'));
    assert.ok(totals.calories > 150, `Expected dinner calories > 150, got ${totals.calories}`);
});

test('[T1-F18-02] Updated #food-search-input placeholder references Indian / global foods', () => {
    const html = readIndexHtml();
    const tag = extractHtmlElementTag(html, 'food-search-input');
    assert.ok(tag, '#food-search-input missing from index.html');
    const placeholder = String(tag.attrs.placeholder || '');
    assert.match(
        placeholder,
        /indian|roti|dosa|dal|paneer|sushi|taco|ramen|global|cuisine/i,
        `#food-search-input placeholder was not updated for Indian/global foods: "${placeholder}"`
    );
});

test('[T1-F18-03] shouldTreatAsNaturalMeal recognizes Indian & global units (including mid-string unit expressions)', () => {
    const app = bootApp({ mode: 'wasm' });
    assertGlobalFunction(app, 'shouldTreatAsNaturalMeal', 'F18 NLP trigger');

    const positives = [
        'dal tadka 1 katori',
        '2 rotis',
        '3 idlis',
        '1 masala dosa',
        'ramen 1 bowl',
        'biryani 1 plate',
        '2 tacos',
        '6 momos',
        '1 aloo paratha',
        'dal 2 ladles',
        'chai 1 mug',
        'veg 1 thali',
        'lassi 1 glass',
        'suya 2 skewers',
        'spring roll 2 rolls',
        'gyoza 5 dumplings',
        'sambar 1 katori',
        'chicken 2 skewers'
    ];

    const missed = [];
    for (const phrase of positives) {
        const ok = app.run(`shouldTreatAsNaturalMeal(${JSON.stringify(phrase)})`);
        if (!ok) missed.push(phrase);
    }
    assert.equal(
        missed.length,
        0,
        `shouldTreatAsNaturalMeal returned false for quantified global/Indian phrases: [${missed.join(', ')}]`
    );
});

test('[T1-F18-04] categorizeGroceryFood routes Indian & global Dairy / Fats & Grains accurately', () => {
    const app = bootApp({ mode: 'wasm' });
    assertGlobalFunction(app, 'categorizeGroceryFood', 'F18 grocery categorizer');

    const checkCat = (food, allowed) => {
        const cat = app.run(`categorizeGroceryFood(${JSON.stringify(food)})`);
        assert.ok(
            allowed.includes(cat),
            `categorizeGroceryFood(${JSON.stringify(food.name)}, type=${food.type || 'none'}) -> "${cat}", expected [${allowed.join('|')}]`
        );
    };

    // Core Indian & global bare-name dairy/fats staple keywords (no type)
    for (const name of ['Paneer', 'Dahi', 'Buffalo Milk']) {
        checkCat({ name }, ['dairy']);
    }
    checkCat({ name: 'Ghee' }, ['dairy', 'pantry']);
    checkCat({ name: 'Ghee', type: 'Fats/Oils' }, ['dairy', 'pantry']);

    // Core Indian & global bare-name grain staple keywords (no type)
    for (const name of ['Atta', 'Whole Wheat Flour (Atta)', 'Ragi', 'Jowar', 'Bajra', 'Roti', 'Naan', 'Idli', 'Dosa', 'Poha', 'Sooji', 'Couscous', 'Udon', 'Soba']) {
        checkCat({ name }, ['grains']);
    }

    // Real catalog objects (with canonical type intact) for staples & regional prepared dishes
    checkCat(findTopMatch(searchStaples(app, 'paneer', 5), /paneer/i, 'paneer'), ['dairy']);
    const dahiHits = searchStaples(app, 'dahi', 10).filter(f => !/vada|bhalla|puri|rice|kadhi|raita/i.test(f.name));
    checkCat(findTopMatch(dahiHits, /dahi|curd/i, 'dahi'), ['dairy']);
    checkCat(findTopMatch(searchStaples(app, 'labneh', 5), /labneh/i, 'labneh'), ['dairy']);
    const raita = findTopMatch(searchStaples(app, 'raita', 5), /raita/i, 'raita');
    checkCat(raita, raita.type === 'Dairy/Eggs' ? ['dairy'] : ['dairy', 'pantry', 'other']);
    checkCat(findTopMatch(searchStaples(app, 'roti', 5), /roti|chapati/i, 'roti'), ['grains']);
    checkCat(findTopMatch(searchStaples(app, 'injera', 5), /injera/i, 'injera'), ['grains']);
});

test('[T1-F18-05] categorizeGroceryFood routes Indian & global Pantry / Legumes / Beverages / Condiments accurately', () => {
    const app = bootApp({ mode: 'wasm' });
    assertGlobalFunction(app, 'categorizeGroceryFood', 'F18 pantry categorizer');

    const checkCat = (food, allowed) => {
        const cat = app.run(`categorizeGroceryFood(${JSON.stringify(food)})`);
        assert.ok(
            allowed.includes(cat),
            `categorizeGroceryFood(${JSON.stringify(food.name)}, type=${food.type || 'none'}) -> "${cat}", expected [${allowed.join('|')}]`
        );
    };

    // Core Indian & global bare-name pantry/legume staple keywords (no type)
    for (const name of ['Toor Dal', 'Moong Dal', 'Chana Dal', 'Urad Dal', 'Rajma', 'Chole', 'Miso Paste', 'Tahini']) {
        checkCat({ name }, ['pantry']);
    }

    // Real catalog Beverage & Legume objects (with canonical type)
    checkCat(findTopMatch(searchStaples(app, 'masala chai', 5), /masala\s*chai|chai/i, 'masala chai'), ['pantry']);
    checkCat(findTopMatch(searchStaples(app, 'soya chunks', 5), /soya\s*chunk|soy\s*chunk/i, 'soya chunks'), ['protein', 'pantry']);

    // Uncontracted Condiment catalog objects (type: Condiment may route to pantry or other unless explicitly mapped)
    checkCat(findTopMatch(searchStaples(app, 'gochujang', 5), /gochujang/i, 'gochujang'), ['pantry', 'other']);
    checkCat(findTopMatch(searchStaples(app, 'sambal', 5), /sambal/i, 'sambal'), ['pantry', 'other']);
    checkCat(findTopMatch(searchStaples(app, 'mint chutney', 5), /mint.*chutney|coriander.*chutney|hari\s*chutney/i, 'mint chutney'), ['pantry', 'other']);
    checkCat(findTopMatch(searchStaples(app, 'jaggery', 5), /jaggery|\bgur\b/i, 'jaggery'), ['pantry', 'other']);
    checkCat({ name: 'Mixed Pickle (Achaar)', type: 'Condiment' }, ['pantry', 'other']);
});

test('[T1-F18-06] categorizeGroceryFood routes Indian & global Proteins & Produce accurately', () => {
    const app = bootApp({ mode: 'wasm' });
    assertGlobalFunction(app, 'categorizeGroceryFood', 'F18 protein/produce categorizer');

    const checkCat = (food, allowed) => {
        const cat = app.run(`categorizeGroceryFood(${JSON.stringify(food)})`);
        assert.ok(
            allowed.includes(cat),
            `categorizeGroceryFood(${JSON.stringify(food.name)}, type=${food.type || 'none'}) -> "${cat}", expected [${allowed.join('|')}]`
        );
    };

    // Bare-name protein staples with explicit protein keywords (no type)
    for (const name of ['Tandoori Chicken', 'Chicken Shawarma', 'Jamaican Jerk Chicken', 'Beef Suya']) {
        checkCat({ name }, ['protein']);
    }
    // Regional prepared protein/seafood dishes via real catalog objects (canonical Meat/Seafood type)
    checkCat(findTopMatch(searchStaples(app, 'kerala fish curry', 5), /kerala\s*fish|meen\s*curry/i, 'kerala fish curry'), ['protein']);
    checkCat(findTopMatch(searchStaples(app, 'biltong', 5), /biltong/i, 'biltong'), ['protein']);
    checkCat(findTopMatch(searchStaples(app, 'bulgogi', 5), /bulgogi/i, 'bulgogi'), ['protein']);
    checkCat(findTopMatch(searchStaples(app, 'ceviche', 5), /ceviche/i, 'ceviche'), ['protein']);

    // Bare-name global produce staple keywords (no type)
    for (const name of ['Fried Sweet Plantain', 'Boiled Cassava']) {
        checkCat({ name }, ['produce']);
    }
    checkCat({ name: 'Kimchi' }, ['produce', 'pantry']);

    // Regional prepared produce/vegetable dishes via real catalog objects (canonical Vegetable type)
    checkCat(findTopMatch(searchStaples(app, 'kimchi', 5), /kimchi/i, 'kimchi'), ['produce']);
    checkCat(findTopMatch(searchStaples(app, 'bhindi masala', 5), /bhindi/i, 'bhindi masala'), ['produce']);
    checkCat(findTopMatch(searchStaples(app, 'sarson ka saag', 5), /saag/i, 'sarson ka saag'), ['produce']);
    checkCat(findTopMatch(searchStaples(app, 'aloo gobi', 5), /aloo\s*gobi/i, 'aloo gobi'), ['produce']);
    checkCat(findTopMatch(searchStaples(app, 'som tum', 5), /som\s*tum|papaya\s*salad/i, 'som tum'), ['produce']);
    checkCat(findTopMatch(searchStaples(app, 'sukuma wiki', 5), /sukuma\s*wiki|collard/i, 'sukuma wiki'), ['produce']);
    checkCat(findTopMatch(searchStaples(app, 'ratatouille', 5), /ratatouille/i, 'ratatouille'), ['produce']);
});

test('[T1-F18-07] End-to-end Smart Grocery List aggregation for Indian & global meals', () => {
    const app = bootApp({ mode: 'wasm' });
    const roti = findTopMatch(searchStaples(app, 'roti', 5), /roti|chapati/i, 'roti');
    const dal = findTopMatch(searchStaples(app, 'dal tadka', 5), /dal/i, 'dal tadka');
    const paneer = findTopMatch(searchStaples(app, 'paneer', 5), /paneer/i, 'paneer');
    const bhindi = findTopMatch(searchStaples(app, 'bhindi masala', 5), /bhindi/i, 'bhindi masala');
    const tandoori = findTopMatch(searchStaples(app, 'tandoori chicken', 5), /tandoori\s*chicken/i, 'tandoori chicken');
    const plantain = findTopMatch(searchStaples(app, 'plantain', 5), /plantain/i, 'plantain');

    app.run(`
        logFood(scaleFoodPortion(${JSON.stringify(roti)}, 70), 'lunch', { silent: true });
        logFood(scaleFoodPortion(${JSON.stringify(roti)}, 70), 'dinner', { silent: true });
        logFood(scaleFoodPortion(${JSON.stringify(dal)}, 150), 'lunch', { silent: true });
        logFood(scaleFoodPortion(${JSON.stringify(paneer)}, 100), 'lunch', { silent: true });
        logFood(scaleFoodPortion(${JSON.stringify(bhindi)}, 150), 'dinner', { silent: true });
        logFood(scaleFoodPortion(${JSON.stringify(tandoori)}, 150), 'dinner', { silent: true });
        logFood(scaleFoodPortion(${JSON.stringify(plantain)}, 100), 'breakfast', { silent: true });
    `);

    const list = plain(app.run('generateGroceryList("today")'));
    assert.ok(Array.isArray(list) && list.length >= 5, `Expected >= 5 aggregated grocery items, got ${list.length}`);

    const rotiItem = list.find(g => /roti|chapati/i.test(g.name));
    assert.ok(rotiItem, 'Roti missing from grocery list');
    assert.equal(rotiItem.category, 'grains');
    assert.match(String(rotiItem.amountText || ''), /140\s*g/i, `Expected aggregated 140g roti, got "${rotiItem.amountText}"`);

    const paneerItem = list.find(g => /paneer/i.test(g.name));
    assert.ok(paneerItem && paneerItem.category === 'dairy', `Paneer grocery item invalid: ${JSON.stringify(paneerItem)}`);

    const dalItem = list.find(g => /dal/i.test(g.name));
    assert.ok(dalItem && dalItem.category === 'pantry', `Dal grocery item invalid: ${JSON.stringify(dalItem)}`);

    const bhindiItem = list.find(g => /bhindi/i.test(g.name));
    assert.ok(bhindiItem && bhindiItem.category === 'produce', `Bhindi grocery item invalid: ${JSON.stringify(bhindiItem)}`);

    const tandooriItem = list.find(g => /tandoori/i.test(g.name));
    assert.ok(tandooriItem && tandooriItem.category === 'protein', `Tandoori grocery item invalid: ${JSON.stringify(tandooriItem)}`);

    const text = app.run('formatGroceryListText()');
    assert.ok(typeof text === 'string' && text.length > 40, 'formatGroceryListText() returned empty output');
});

// ============================================================================
// F19: Full Release Build, PWA Cache Bump, Android Staging & Documentation (7 Tier 1 tests)
// ============================================================================

test('[T1-F19-01] Service Worker cache bump (macroflow-v3.6) & zero .wasm in SHELL', () => {
    const swSrc = readRepoFile('src/sw.ts');
    const swDist = readServiceWorker();

    for (const [label, content] of [['src/sw.ts', swSrc], ['sw.js', swDist]]) {
        assert.match(content, /CACHE\s*=\s*['"]macroflow-v3\.6['"]/, `${label} must bump CACHE to 'macroflow-v3.6'`);
        const shellMatch = content.match(/const\s+SHELL(?:\s*:\s*string\[\])?\s*=\s*\[([\s\S]*?)\]/);
        assert.ok(shellMatch, `${label} missing SHELL precache array`);
        for (const asset of ['index.html', 'styles/app.css', 'config.js', 'dist/app.js', 'manifest.webmanifest']) {
            assert.ok(shellMatch[1].includes(asset), `${label} SHELL missing "${asset}"`);
        }
        assert.doesNotMatch(shellMatch[1], /macroflow_core\.wasm|\.wasm\b/i, `${label} must NEVER list .wasm in SHELL`);
        assert.doesNotMatch(content, /cdn\.tailwindcss\.com|cdnjs\.cloudflare\.com/i, `${label} contains forbidden CDN reference`);
    }
});

test('[T1-F19-02] Bundle size budget (< 3.0 MB) & compiled release artifact health', () => {
    const size = fileSizeBytes('dist/app.js');
    assert.ok(size < 3_000_000, `dist/app.js (${size} bytes) must be < 3,000,000 bytes (< 3.0 MB)`);
    assert.ok(repoFileExists('pkg/macroflow_core.wasm') && fileSizeBytes('pkg/macroflow_core.wasm') > 0);

    const html = readIndexHtml();
    assertDomIdInHtml(html, 'mf-root', 'pre-rendered shell');
    assertDomIdInHtml(html, 'search-cuisine-chips', 'pre-rendered cuisine chips');

    const app = bootApp({ mode: 'wasm' });
    assert.equal(app.run('rustWasm.runSelfTests()'), true, 'rustWasm.runSelfTests() must pass');
    assert.equal(initialStapleFoods(app).length, 44);
    assert.ok(fullStapleFoods(app).length >= 500, `Expected >= 500 staples in release bundle, got ${fullStapleFoods(app).length}`);
});

test('[T1-F19-03] Zero-CDN, zero-FontAwesome, zero-purple & strict design-system invariants', () => {
    const html = readIndexHtml();
    const css = readStylesCss();

    assert.doesNotMatch(html, /cdn\.tailwindcss\.com|cdnjs\.cloudflare\.com|fonts\.googleapis\.com|unpkg\.com/i);
    assert.doesNotMatch(html, /<i\s+class=["'][^"']*fa-/i);
    assert.doesNotMatch(html, /\bAudioContext\b|\bnew\s+Audio\s*\(/);

    assert.match(css, /--kcal:\s*#34c759/i, 'styles/app.css must preserve --kcal: #34c759');
    assert.match(css, /--ai:\s*#(9a6324|d49b4b|d97706|f59e0b)/i, 'styles/app.css must preserve amber --ai token');
    assert.doesNotMatch(css, /#af52de|#bf5af2|#8b5cf6|#a855f7/i, 'styles/app.css must contain zero purple/violet accents');
});

test('[T1-F19-04] Every inline handler in updated #modal-food-search & #modal-describe-meal executes via runCspSafeHandler', () => {
    const html = readIndexHtml();
    const cuisineBtns = extractHtmlButtonsInContainer(html, 'search-cuisine-chips');
    const filterBtns = extractHtmlButtonsInContainer(html, 'search-filter-chips');
    const describeBtns = extractDescribeExampleButtons(html);

    assert.ok(cuisineBtns.length === 11, `Expected 11 cuisine buttons, found ${cuisineBtns.length}`);
    assert.ok(filterBtns.length >= 5, `Expected >= 5 density filter buttons, found ${filterBtns.length}`);
    assert.ok(describeBtns.length >= 3, `Expected >= 3 describe example buttons, found ${describeBtns.length}`);

    const app = bootApp({ mode: 'wasm' });
    app.run('openFoodSearchModal("lunch")');
    for (const btn of [...cuisineBtns, ...filterBtns]) {
        assert.ok(btn.onclick, `Button "${btn.text}" missing onclick`);
        clickCspElement(app, btn);
    }
    app.run('openDescribeModal("dinner")');
    for (const btn of describeBtns) {
        assert.ok(btn.onclick, `Describe chip "${btn.text}" missing onclick`);
        clickCspElement(app, btn);
    }
});

test('[T1-F19-05] Android staging parity (scripts/stage-android-web.mjs & www/ SHA-256 sync)', () => {
    assert.ok(repoFileExists('scripts/stage-android-web.mjs'), 'scripts/stage-android-web.mjs must exist');
    const scriptText = readRepoFile('scripts/stage-android-web.mjs');
    for (const asset of ANDROID_STAGED_ASSETS) {
        const parts = asset.split('/');
        const referenced = scriptText.includes(asset) || parts.every(p => scriptText.includes(`'${p}'`) || scriptText.includes(`"${p}"`));
        assert.ok(referenced, `stage-android-web.mjs does not reference runtime asset "${asset}"`);
        assert.ok(repoFileExists(asset), `Root runtime asset missing: "${asset}"`);
        assert.ok(repoFileExists(`www/${asset}`), `Staged Android asset missing: "www/${asset}" (run npm run android:web)`);
    }
    for (const synced of ['dist/app.js', 'index.html', 'styles/app.css']) {
        assert.equal(
            sha256File(`www/${synced}`),
            sha256File(synced),
            `Android staged www/${synced} SHA-256 diverged from root ${synced}`
        );
    }
});

test('[T1-F19-06] Documentation synchronized (README.md & DESIGN_SYSTEM.md reflect 500+ Indian & global foods)', () => {
    const readme = readRepoFile('README.md');
    const design = readRepoFile('DESIGN_SYSTEM.md');
    const staleCountRe = /\b150\+?\s+(?:verified|whole-food|built-in)\s+(?:foods?|staples?)/i;
    const expandedCountRe = /(?<![#\w])(?!(?:19|20)\d{2}(?!\+)\b)(?:[5-9]\d{2}|[1-9]\d{3,})\+?(?!\s*(?:px|ms|mb|kb|gb|ml|g|mg|mcg|kcal|hz|%|x|×)\b)\s+(?:[a-z0-9&/,-]+\s+){0,8}(?:foods?|staples?|dishes?|items?|entries)\b/i;

    for (const [name, doc] of [['README.md', readme], ['DESIGN_SYSTEM.md', design]]) {
        assert.doesNotMatch(doc, staleCountRe, `${name} still claims stale 150-food count`);
        assert.match(doc, expandedCountRe, `${name} should document expanded >=500 food catalog count in food/staple context`);
        assert.match(doc, /indian/i, `${name} should mention Indian cuisine coverage`);
    }
});

test('[T1-F19-07] Multi-timezone date consistency (America/Toronto & Asia/Kolkata at midday UTC)', () => {
    const script = `
        const dKey = app.run('localDateKey()');
        const paneer = helpers.findTopMatch(helpers.searchStaples(app, 'paneer', 5), /paneer/i, 'paneer');
        const rice = helpers.findTopMatch(helpers.searchStaples(app, 'basmati rice', 5), /basmati/i, 'basmati rice');
        app.run('logFood(' + JSON.stringify(paneer) + ', "lunch", { silent: true })');
        app.run('logFood(' + JSON.stringify(rice) + ', "lunch", { silent: true })');
        return {
            dateKey: dKey,
            currentDate: app.run('appState.currentDate'),
            totals: helpers.plain(app.run('dayTotals()'))
        };
    `;

    const toronto = runInTimezoneSubprocess('America/Toronto', '2026-10-05T12:00:00Z', script);
    const kolkata = runInTimezoneSubprocess('Asia/Kolkata', '2026-10-05T12:00:00Z', script);

    assert.equal(toronto.dateKey, '2026-10-05');
    assert.equal(kolkata.dateKey, '2026-10-05');
    assert.equal(toronto.currentDate, '2026-10-05');
    assert.equal(kolkata.currentDate, '2026-10-05');
    assert.equal(toronto.totals.calories, kolkata.totals.calories);
    assert.equal(toronto.totals.protein, kolkata.totals.protein);
    assert.equal(toronto.totals.carbs, kolkata.totals.carbs);
    assert.equal(toronto.totals.fats, kolkata.totals.fats);
});
