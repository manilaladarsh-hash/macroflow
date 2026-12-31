'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const {
    bootApp,
    plain,
    readRepoFile,
    repoFileExists,
    fileSizeBytes,
    readServiceWorker,
    findShowMoreButtons,
    assertGlobalFunction,
    measureSearchLatencyMs,
    runInTimezoneSubprocess,
    findTopMatch,
    searchStaples,
    fullStapleFoods
} = require('../helpers.cjs');
const {
    CANONICAL_MICRO_KEYS
} = require('../lib/contracts.cjs');

function countResultRows(container) {
    return container.children.filter(c => c.classList && c.classList.contains('result')).length;
}

// ============================================================================
// F17 Edge/Boundary Tests — Cuisine UI, Pagination & XSS Safety (8 Tier 2 tests)
// ============================================================================

test('[T2-F17-01] Invalid / unknown regionId passed to setSearchCuisineFilter normalizes safely to "all"', () => {
    const app = bootApp({ mode: 'wasm' });
    assertGlobalFunction(app, 'setSearchCuisineFilter', 'T2-F17-01');
    app.run('openFoodSearchModal("lunch")');

    const panel = app.document.getElementById('often-logged-panel');
    const container = app.document.getElementById('search-results-container');

    for (const invalid of ['Atlantis', '', null]) {
        app.run('setSearchCuisineFilter("Indian")');
        assert.equal(panel.classList.contains('hidden'), true, 'Expected #often-logged-panel hidden while Indian chip active');
        assert.ok(countResultRows(container) > 0, 'Expected Indian browse rows before invalid reset');

        app.run(`setSearchCuisineFilter(${JSON.stringify(invalid)})`);
        assert.equal(panel.classList.contains('hidden'), false, `Invalid cuisine ${JSON.stringify(invalid)} should normalize to "all" and restore #often-logged-panel`);
        assert.equal(countResultRows(container), 0, `Invalid cuisine ${JSON.stringify(invalid)} should clear browse rows on normalization to "all"`);
    }
});

test('[T2-F17-02] Resetting cuisine to "all" restores #often-logged-panel and clears browse list', () => {
    const app = bootApp({ mode: 'wasm' });
    assertGlobalFunction(app, 'setSearchCuisineFilter', 'T2-F17-02');
    app.run('openFoodSearchModal("lunch")');
    app.document.getElementById('food-search-input').value = '';

    app.run('setSearchCuisineFilter("Indian")');
    const panel = app.document.getElementById('often-logged-panel');
    const container = app.document.getElementById('search-results-container');
    assert.equal(panel.classList.contains('hidden'), true, 'Expected #often-logged-panel hidden while Indian chip active');
    assert.ok(countResultRows(container) > 0, 'Expected Indian browse rows');

    app.run('setSearchCuisineFilter("all")');
    assert.equal(panel.classList.contains('hidden'), false, 'Expected #often-logged-panel restored after resetting cuisine to "all"');
    assert.equal(countResultRows(container), 0, 'Expected #search-results-container cleared on reset to "all"');
});

test('[T2-F17-03] Narrowed region/density subset with <= 30 results renders zero "Show more" button', () => {
    const app = bootApp({ mode: 'wasm' });
    assertGlobalFunction(app, 'setSearchCuisineFilter', 'T2-F17-03');
    app.run('openFoodSearchModal("lunch")');

    app.run('setSearchCuisineFilter("South Asian")');
    const container = app.document.getElementById('search-results-container');
    const saTotal = fullStapleFoods(app).filter(f => f.region === 'South Asian').length;
    assert.ok(saTotal >= 14, `Expected >= 14 South Asian foods, got ${saTotal}`);
    if (saTotal <= 30) {
        assert.equal(countResultRows(container), saTotal);
        assert.equal(findShowMoreButtons(container).length, 0, 'No .show-more-btn expected when total <= 30');
    } else {
        app.run('setSearchDensityFilter("low_carb")');
        const rows = countResultRows(container);
        assert.ok(rows <= 30);
        assert.equal(findShowMoreButtons(container).length, 0);
    }
});

test('[T2-F17-04] Calling loadMoreSearchResults() on empty state or at end of list is a safe no-op', () => {
    const app = bootApp({ mode: 'wasm' });
    assertGlobalFunction(app, 'setSearchCuisineFilter', 'T2-F17-04');
    assertGlobalFunction(app, 'loadMoreSearchResults', 'T2-F17-04');

    // Before opening / empty state
    app.run('loadMoreSearchResults()');

    app.run('openFoodSearchModal("lunch")');
    app.run('setSearchCuisineFilter("South Asian")');
    const container = app.document.getElementById('search-results-container');
    let guard = 0;
    while (findShowMoreButtons(container).length > 0 && guard < 10) {
        app.run('loadMoreSearchResults()');
        guard += 1;
    }
    const finalCount = countResultRows(container);
    app.run('loadMoreSearchResults()');
    app.run('loadMoreSearchResults()');
    assert.equal(countResultRows(container), finalCount, 'Extra loadMoreSearchResults() calls must not duplicate rows');
    assert.equal(findShowMoreButtons(container).length, 0, 'Expected zero .show-more-btn after reaching end of list');
});

test('[T2-F17-05] Switching cuisine resets pagination window back to 30', () => {
    const app = bootApp({ mode: 'wasm' });
    assertGlobalFunction(app, 'setSearchCuisineFilter', 'T2-F17-05');
    assertGlobalFunction(app, 'loadMoreSearchResults', 'T2-F17-05');

    app.run('openFoodSearchModal("lunch")');
    app.run('setSearchCuisineFilter("Indian")');
    const container = app.document.getElementById('search-results-container');
    assert.equal(countResultRows(container), 30);

    app.run('loadMoreSearchResults()');
    assert.equal(countResultRows(container), 60, 'Expected 60 rows after page 2');

    app.run('setSearchCuisineFilter("European")');
    const euroTotal = fullStapleFoods(app).filter(f => f.region === 'European').length;
    assert.equal(countResultRows(container), Math.min(30, euroTotal), 'Switching to European must reset visible rows to <= 30');

    app.run('setSearchCuisineFilter("Indian")');
    assert.equal(countResultRows(container), 30, 'Switching back to Indian must start fresh at 30 rows');
});

test('[T2-F17-06] Cuisine filter + "custom" density filter with 0 matching custom foods renders clean empty state', () => {
    const app = bootApp({ mode: 'wasm' });
    assertGlobalFunction(app, 'setSearchCuisineFilter', 'T2-F17-06');

    app.run('openFoodSearchModal("lunch")');
    app.run('setSearchCuisineFilter("Indian")');
    app.run('setSearchDensityFilter("custom")');

    const container = app.document.getElementById('search-results-container');
    assert.equal(countResultRows(container), 0, 'Built-in staples must not leak into Indian+custom when 0 custom foods exist');
    const text = [
        container.innerHTML,
        container.innerText,
        container.textContent,
        ...container.children.map(c => `${c.innerHTML || ''} ${c.innerText || ''} ${c.textContent || ''}`)
    ].filter(Boolean).join(' ');
    assert.ok(text.trim().length > 0, 'Expected clean empty-state message in #search-results-container');
});

test('[T2-F17-07] Multi-add selection across paginated cuisine browse logs all selected items', () => {
    const app = bootApp({ mode: 'wasm' });
    assertGlobalFunction(app, 'setSearchCuisineFilter', 'T2-F17-07');
    assertGlobalFunction(app, 'loadMoreSearchResults', 'T2-F17-07');
    assertGlobalFunction(app, 'toggleMultiAddMode', 'T2-F17-07');
    assertGlobalFunction(app, 'reviewSelectedFoods', 'T2-F17-07');

    app.run('openFoodSearchModal("dinner")');
    app.run('toggleMultiAddMode(true)');
    app.run('setSearchCuisineFilter("Indian")');

    const container = app.document.getElementById('search-results-container');
    assert.equal(countResultRows(container), 30, 'Expected 30 rows on page 1');

    // Select 2 items from page 1
    app.run(`
        toggleSearchFoodSelection(lastSearchResults[0], null);
        toggleSearchFoodSelection(lastSearchResults[1], null);
    `);
    app.run('loadMoreSearchResults()');
    assert.ok(countResultRows(container) >= 60, 'Expected >= 60 rows on page 2');

    // Select 1 item from page 2
    app.run('toggleSearchFoodSelection(lastSearchResults[35], null);');
    assert.equal(app.run('selectedSearchFoods.length'), 3);

    app.run('reviewSelectedFoods()');
    assert.equal(app.run('historyPortions.length'), 3);
    assert.equal(app.run('dayTotals().itemCount'), 0);
    app.run('addHistoryMeal()');
    const dinner = plain(app.run('appState.dailyLogs[appState.currentDate].meals.dinner'));
    assert.equal(dinner.length, 3, `Expected 3 multi-added Indian foods in dinner, got ${dinner.length}`);
});

test('[T2-F17-08] HTML escaping / XSS safety on custom food cuisine/name in search row & Food Review', () => {
    const app = bootApp({ mode: 'wasm' });
    const malicious = {
        id: 'cust_xss_1',
        name: '<img src=x onerror=alert(1)> Curry',
        brand: '<script>alert(2)</script>',
        cuisine: '<b>Indian</b>',
        calories: 210,
        protein: 10,
        carbs: 20,
        fats: 9,
        fiber: 3,
        servingSize: 100,
        servingUnit: 'g',
        type: 'Custom'
    };

    const container = app.document.createElement('div');
    app.context.__e2eXssContainer = container;
    app.run(`renderFoodResultRow(${JSON.stringify(malicious)}, __e2eXssContainer)`);
    const rowHtml = container.children.map(c => c.innerHTML || '').join('\n');
    assert.doesNotMatch(rowHtml, /<img\s+src=x/i, 'Raw <img tag rendered unescaped in search row');
    assert.doesNotMatch(rowHtml, /<script>/i, 'Raw <script> tag rendered unescaped in search row');
    assert.ok(rowHtml.includes('&lt;img'), 'Expected escaped &lt;img in search row');

    app.run(`openFoodReview(${JSON.stringify(malicious)}, { meal: 'lunch' })`);
    const reviewBadges = String(app.document.getElementById('review-badges').innerHTML || '');
    assert.doesNotMatch(reviewBadges, /<script>|<b>/i, 'Raw HTML tag rendered unescaped in #review-badges');
});

// ============================================================================
// F18 Edge/Boundary Tests — NLP Trigger & Grocery Edge Cases (7 Tier 2 tests)
// ============================================================================

test('[T2-F18-01] Non-quantified single-term food queries do NOT prematurely trigger NLP', () => {
    const app = bootApp({ mode: 'wasm' });
    assertGlobalFunction(app, 'shouldTreatAsNaturalMeal', 'T2-F18-01');

    const singles = [
        'paneer', 'roti', 'dosa', 'idli', 'biryani', 'ramen',
        'shawarma', 'jollof', 'katori', 'dal tadka', 'masala dosa',
        'pad thai', 'bánh mì'
    ];
    for (const q of singles) {
        assert.equal(
            app.run(`shouldTreatAsNaturalMeal(${JSON.stringify(q)})`),
            false,
            `Single non-quantified query "${q}" must NOT trigger NLP mode`
        );
    }
});

test('[T2-F18-02] Empty, whitespace, punctuation-only & numeric-only strings in shouldTreatAsNaturalMeal', () => {
    const app = bootApp({ mode: 'wasm' });
    assertGlobalFunction(app, 'shouldTreatAsNaturalMeal', 'T2-F18-02');
    for (const bad of ['', '   ', '...', '123', '---']) {
        assert.equal(
            app.run(`shouldTreatAsNaturalMeal(${JSON.stringify(bad)})`),
            false,
            `shouldTreatAsNaturalMeal(${JSON.stringify(bad)}) must return false`
        );
    }
});

test('[T2-F18-03] Boundary unit pluralization & case insensitivity in shouldTreatAsNaturalMeal', () => {
    const app = bootApp({ mode: 'wasm' });
    assertGlobalFunction(app, 'shouldTreatAsNaturalMeal', 'T2-F18-03');
    const phrases = [
        'Dal 2 KATORIS',
        'Curry 1 PLATE',
        'Sambar 2 LADLES',
        'Chai 1 MUG',
        'Lunch 1 THALI',
        'Suya 3 SKEWERS',
        'Chai 2 GLASSES',
        'Gyoza 5 DUMPLINGS',
        'Kimbap 2 ROLLS',
        'Ramen 1 BOWL'
    ];
    for (const p of phrases) {
        assert.equal(
            app.run(`shouldTreatAsNaturalMeal(${JSON.stringify(p)})`),
            true,
            `Plural/uppercase unit phrase "${p}" should trigger NLP`
        );
    }
});

test('[T2-F18-04] categorizeGroceryFood handles empty/malformed/unknown items safely', () => {
    const app = bootApp({ mode: 'wasm' });
    assertGlobalFunction(app, 'categorizeGroceryFood', 'T2-F18-04');
    for (const item of [{}, { name: '' }, { name: 'Mystery Fusion X99', type: '' }, { name: '   ', type: 'Unknown' }]) {
        assert.equal(app.run(`categorizeGroceryFood(${JSON.stringify(item)})`), 'other');
    }
});

test('[T2-F18-05] Mixed unit aggregation (>= 1000g -> kg & >= 1000ml -> L) with global foods', () => {
    const app = bootApp({ mode: 'wasm' });
    const rice = findTopMatch(searchStaples(app, 'basmati rice', 5), /basmati/i, 'basmati rice');
    const chai = findTopMatch(searchStaples(app, 'masala chai', 5), /masala\s*chai|chai/i, 'masala chai');

    app.run(`
        logFood(scaleFoodPortion(${JSON.stringify(rice)}, 600), 'lunch', { silent: true });
        logFood(scaleFoodPortion(${JSON.stringify(rice)}, 500), 'dinner', { silent: true });
        logFood(scaleFoodPortion(${JSON.stringify(chai)}, 600), 'breakfast', { silent: true });
        logFood(scaleFoodPortion(${JSON.stringify(chai)}, 500), 'snacks', { silent: true });
    `);

    const list = plain(app.run('generateGroceryList("today")'));
    const riceRow = list.find(g => /basmati/i.test(g.name));
    const chaiRow = list.find(g => /chai/i.test(g.name));

    assert.ok(riceRow, 'Basmati Rice missing from grocery list');
    assert.equal(riceRow.category, 'grains');
    assert.match(String(riceRow.amountText), /1\.1\s*kg/i, `Expected 1.1 kg Basmati Rice, got "${riceRow.amountText}"`);

    assert.ok(chaiRow, 'Masala Chai missing from grocery list');
    assert.equal(chaiRow.category, 'pantry');
    assert.match(String(chaiRow.amountText), /1\.1\s*l/i, `Expected 1.1 L Masala Chai, got "${chaiRow.amountText}"`);
});

test('[T2-F18-06] previewNaturalQuickLog switches cleanly between autocomplete and NLP preview for Indian inputs', () => {
    const app = bootApp({ mode: 'wasm', setupStaples: true });
    app.run('previewNaturalQuickLog("paneer")');
    const autoCount = app.run('inlineAutocompleteFoods.length');
    assert.ok(autoCount >= 1, `Expected >= 1 inline autocomplete hit for "paneer", got ${autoCount}`);

    app.run('previewNaturalQuickLog("2 rotis, 1 katori dal tadka")');
    const tray = app.document.getElementById('nlp-preview-tray');
    assert.equal(tray.classList.contains('hidden'), false, '#nlp-preview-tray should be visible for NLP meal');
    assert.match(tray.innerHTML, /2\s*items/i, `Expected 2 items in NLP preview tray, got: ${tray.innerHTML.slice(0, 250)}`);
});

test('[T2-F18-07] Custom Indian grocery item addition, check-off, clear & Reminders text preservation', () => {
    const app = bootApp({ mode: 'wasm' });
    const roti = findTopMatch(searchStaples(app, 'roti', 5), /roti|chapati/i, 'roti');
    const dal = findTopMatch(searchStaples(app, 'dal tadka', 5), /dal/i, 'dal tadka');
    app.run(`
        logFood(defaultPortionFood(${JSON.stringify(roti)}), 'lunch', { silent: true });
        logFood(defaultPortionFood(${JSON.stringify(dal)}), 'lunch', { silent: true });
    `);

    const list = plain(app.run('generateGroceryList("today")'));
    assert.ok(list.length >= 2);
    const firstId = list[0].id;
    app.run(`toggleGroceryItem(${JSON.stringify(firstId)})`);

    app.document.getElementById('grocery-custom-name').value = 'Kashmiri Red Chili Powder';
    app.document.getElementById('grocery-custom-amount').value = '1 pack';
    app.run('addCustomGroceryItem()');
    app.run('clearCheckedGroceries()');

    const remaining = plain(app.run('appState.groceryList'));
    assert.ok(!remaining.some(g => g.id === firstId), 'Checked grocery item was not cleared');
    assert.ok(remaining.some(g => /Kashmiri Red Chili Powder/i.test(g.name)), 'Custom Indian item missing after clear');

    const remindersText = app.run('formatGroceryListText()');
    assert.match(remindersText, /Kashmiri Red Chili Powder/i);
});

// ============================================================================
// F19 Edge/Boundary Tests — SW Assets, Latency, Module Hygiene, TZ & Migration (7 Tier 2 tests)
// ============================================================================

test('[T2-F19-01] Every SHELL path in sw.js resolves to an actual non-empty file on disk', () => {
    const sw = readServiceWorker();
    const m = sw.match(/const\s+SHELL\s*=\s*\[([\s\S]*?)\]/);
    assert.ok(m, 'Could not find SHELL array in sw.js');

    const paths = [...m[1].matchAll(/['"]([^'"]+)['"]/g)].map(x => x[1]);
    assert.ok(paths.length >= 5, `Expected >= 5 SHELL precache paths, found ${paths.length}`);

    for (const p of paths) {
        const clean = p === './' ? 'index.html' : p.replace(/^\.\//, '');
        assert.ok(repoFileExists(clean), `sw.js SHELL path "${p}" -> "${clean}" does not exist on disk (404 precache trap)`);
        assert.ok(fileSizeBytes(clean) > 0, `sw.js SHELL file "${clean}" is empty`);
    }
});

test('[T2-F19-02] Search latency performance budget (< 2.0 ms/query) at full 500+ catalog scale', () => {
    const app = bootApp({ mode: 'wasm' });
    assert.ok(fullStapleFoods(app).length >= 500, 'Catalog must be >= 500 for full-scale latency gate');

    const queries = [
        'roti', 'chiken breast', 'phở bò', 'masala dosa', 'tortilla española',
        'jollof', 'ramen', 'paneer', 'biltong', 'dim sum'
    ];
    const stats = measureSearchLatencyMs(app, queries, {
        method: 'searchStaples',
        limit: 25,
        warmup: 20,
        iterations: 100
    });
    assert.ok(
        stats.meanMs < 2.0,
        `Mean search latency ${stats.meanMs.toFixed(3)}ms exceeded 2.0ms budget (median=${stats.medianMs.toFixed(3)}ms, p95=${stats.p95Ms.toFixed(3)}ms)`
    );
});

test('[T2-F19-03] Zero ES module syntax (import/export) in dist/app.js classic-script contract', () => {
    const code = readRepoFile('dist/app.js');
    assert.doesNotMatch(code, /^\s*export\s+(?:default|const|let|var|function|class|\{)/m, 'dist/app.js contains top-level ES export');
    assert.doesNotMatch(code, /^\s*import\s+(?:[\w*{].*\s+from\s+)?['"]/m, 'dist/app.js contains top-level ES import');
    // Verify classic vm.Script compilation succeeds without module SyntaxError
    const compiled = new vm.Script(code, { filename: 'dist/app.js' });
    assert.ok(compiled);
});

test('[T2-F19-04] Midnight boundary timezone split (2026-10-05T19:00:00Z -> IST 2026-10-06 vs Toronto 2026-10-05)', () => {
    const script = `
        const paneer = helpers.findTopMatch(helpers.searchStaples(app, 'paneer', 5), /paneer/i, 'paneer');
        app.run('logFood(' + JSON.stringify(paneer) + ', "dinner", { silent: true })');
        return {
            localKey: app.run('localDateKey()'),
            currentDate: app.run('appState.currentDate'),
            loggedDates: Object.keys(helpers.plain(app.run('appState.dailyLogs')))
        };
    `;

    const ist = runInTimezoneSubprocess('Asia/Kolkata', '2026-10-05T19:00:00Z', script);
    const tor = runInTimezoneSubprocess('America/Toronto', '2026-10-05T19:00:00Z', script);

    assert.equal(ist.localKey, '2026-10-06', `IST expected 2026-10-06, got ${ist.localKey}`);
    assert.equal(ist.currentDate, '2026-10-06');
    assert.ok(ist.loggedDates.includes('2026-10-06') && !ist.loggedDates.includes('2026-10-05'), 'IST leaked UTC date');

    assert.equal(tor.localKey, '2026-10-05', `Toronto expected 2026-10-05, got ${tor.localKey}`);
    assert.equal(tor.currentDate, '2026-10-05');
    assert.ok(tor.loggedDates.includes('2026-10-05') && !tor.loggedDates.includes('2026-10-06'), 'Toronto leaked next day');
});

test('[T2-F19-05] DST spring-forward & fall-back boundary date continuity in America/Toronto', () => {
    const script = `
        const d0 = app.run('localDateKey()');
        const prev = app.run('localDateKey(localDayOffset(-1))');
        const next = app.run('localDateKey(localDayOffset(1))');
        const week = [];
        for (let i = -3; i <= 3; i++) {
            week.push(app.run('localDateKey(localDayOffset(' + i + '))'));
        }
        return { d0, prev, next, week };
    `;

    const fallBack = runInTimezoneSubprocess('America/Toronto', '2026-11-01T04:30:00Z', script);
    assert.equal(new Set(fallBack.week).size, 7, `DST fall-back duplicated a day: [${fallBack.week.join(', ')}]`);
    assert.notEqual(fallBack.prev, fallBack.d0);
    assert.notEqual(fallBack.next, fallBack.d0);

    const springFwd = runInTimezoneSubprocess('America/Toronto', '2026-03-08T07:30:00Z', script);
    assert.equal(new Set(springFwd.week).size, 7, `DST spring-forward duplicated/skipped a day: [${springFwd.week.join(', ')}]`);
    assert.notEqual(springFwd.prev, springFwd.d0);
    assert.notEqual(springFwd.next, springFwd.d0);
});

test('[T2-F19-06] Strict-CSP fallback lazy micro hydration parity on sampled signature Indian & global foods', () => {
    const wasmApp = bootApp({ mode: 'wasm' });
    const fbApp = bootApp({ mode: 'fallback' });

    const queries = [
        ['ragi', /ragi/i, 'calcium'],
        ['natto', /natto/i, 'vitk'],
        ['paneer', /paneer/i, 'calcium'],
        ['miso paste', /miso\s*paste/i, 'sodium']
    ];
    for (const [q, re, key] of queries) {
        const wHit = findTopMatch(searchStaples(wasmApp, q, 5), re, `wasm:${q}`);
        const fHit = findTopMatch(searchStaples(fbApp, q, 5), re, `fb:${q}`);
        assert.equal(Object.keys(fHit.micros).length, 26, `Fallback "${fHit.name}" missing 26 hydrated keys`);
        for (const mk of CANONICAL_MICRO_KEYS) {
            assert.ok(Number.isFinite(fHit.micros[mk]), `Fallback "${fHit.name}".micros.${mk} is NaN`);
        }
        assert.ok(Math.abs(fHit.micros[key] - wHit.micros[key]) <= 1e-6, `${fHit.name}.${key} diverged: fb=${fHit.micros[key]} vs wasm=${wHit.micros[key]}`);
    }
});

test('[T2-F19-07] Zero user storage migration regression: legacy v3.5 localStorage snapshot loads cleanly into v3.6', () => {
    const legacySnapshot = {
        currentDate: '2026-10-05',
        targets: { calories: 2100, protein: 140, carbs: 220, fats: 70, fiber: 30 },
        dailyLogs: {
            '2026-10-04': {
                meals: {
                    breakfast: [{
                        id: 'legacy_entry_1',
                        name: 'Paneer (Indian Cheese)',
                        calories: 265,
                        protein: 18.3,
                        carbs: 1.2,
                        fats: 20.8,
                        fiber: 0,
                        servingSize: 100,
                        servingUnit: 'g',
                        type: 'Dairy/Eggs',
                        store: 'IFCDB (Indian)'
                    }],
                    lunch: [],
                    dinner: [],
                    snacks: []
                },
                waterMl: 1200
            }
        }
    };

    const app = bootApp({
        mode: 'wasm',
        setupStaples: true,
        storageSeed: { macroflow_v2_state: JSON.stringify(legacySnapshot) }
    });

    const preserved = plain(app.run('appState.dailyLogs["2026-10-04"].meals.breakfast'));
    assert.equal(preserved.length, 1, 'Legacy v3.5 diary entry was lost during boot');
    assert.equal(preserved[0].name, 'Paneer (Indian Cheese)');
    assert.equal(preserved[0].calories, 265);

    const localCount = app.run('localFoodDatabase.length');
    assert.ok(localCount >= 500, `Expected >= 500 built-in staples alongside migrated legacy logs, got ${localCount}`);
});
