'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const {
    bootApp,
    plain,
    readIndexHtml,
    readStylesCss,
    readServiceWorker,
    fileSizeBytes,
    repoFileExists,
    assertWasmMethod,
    assertFallbackMethod,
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
    ALLOWED_TYPES,
    CANONICAL_MICRO_KEYS,
    NON_LIMIT_MICRO_KEYS,
    LEGACY_ICON_TUPLES
} = require('../lib/contracts.cjs');
const {
    MICRO_BOUNDS,
    assertTotalCarbs,
    assertDualAtwater,
    assertUniqueAndNonDuped,
    assertMicronutrientRichnessAndUniqueness,
    assertAdvisorSafety
} = require('../lib/dq-validator.cjs');

// ============================================================================
// F5: Offline NLP Global Units & Adjective-Strip Guard (6 Tier 1 tests)
// ============================================================================

test('[T1-F05-01] Multi-item North Indian dinner meal NLP parse (DQ-11 primary gate)', () => {
    const app = bootApp({ mode: 'wasm' });
    const parsed = parseNaturalMeal(app, '2 rotis, 1 katori dal tadka, 100g paneer for dinner', []);

    assert.equal(parsed.mealOverride, 'dinner', `Expected mealOverride="dinner", got "${parsed.mealOverride}"`);
    assert.equal(parsed.items.length, 3, `Expected 3 parsed clauses, got ${parsed.items.length}`);
    for (let i = 0; i < 3; i++) {
        assert.equal(parsed.items[i].matched, true, `Clause ${i} ("${parsed.items[i].clause}") failed to match`);
        assert.ok(parsed.items[i].food, `Clause ${i} food missing`);
    }

    assert.match(parsed.items[0].food.name, /roti|chapati/i, `Item 0 matched "${parsed.items[0].food.name}"`);
    assert.ok(
        parsed.items[0].amount >= 55 && parsed.items[0].amount <= 95,
        `Expected 2 rotis amount in [55..95]g, got ${parsed.items[0].amount}`
    );

    assert.match(parsed.items[1].food.name, /\bdal\b/i, `Item 1 matched "${parsed.items[1].food.name}"`);
    assert.ok(
        parsed.items[1].amount >= 120 && parsed.items[1].amount <= 185,
        `Expected 1 katori dal tadka amount in [120..185]g, got ${parsed.items[1].amount}`
    );

    assert.match(parsed.items[2].food.name, /paneer/i, `Item 2 matched "${parsed.items[2].food.name}"`);
    assert.equal(parsed.items[2].amount, 100, `Expected 100g paneer, got ${parsed.items[2].amount}`);

    assert.ok(
        parsed.totals.calories >= 450 && parsed.totals.calories <= 850,
        `Expected dinner calories in [450..850], got ${parsed.totals.calories}`
    );
    assert.ok(parsed.totals.protein >= 22, `Expected dinner protein >= 22g, got ${parsed.totals.protein}`);
});

test('[T1-F05-02] Multi-item South Indian breakfast meal NLP parse + anti-double-count idli check', () => {
    const app = bootApp({ mode: 'wasm' });
    const parsed = parseNaturalMeal(app, '2 idlis, 1 cup sambar, 1 masala dosa', []);

    assert.equal(parsed.items.length, 3, `Expected 3 clauses, got ${parsed.items.length}`);
    for (let i = 0; i < 3; i++) {
        assert.equal(parsed.items[i].matched, true, `Clause ${i} failed to match`);
        assert.ok(parsed.items[i].food);
    }

    assert.match(parsed.items[0].food.name, /idli/i, `Item 0 matched "${parsed.items[0].food.name}"`);
    assert.ok(
        parsed.items[0].amount >= 60 && parsed.items[0].amount <= 115,
        `Expected 2 idlis in [60..115]g (no double-count to 160g!), got ${parsed.items[0].amount}`
    );

    assert.match(parsed.items[1].food.name, /sambar/i, `Item 1 matched "${parsed.items[1].food.name}"`);
    assert.ok(
        parsed.items[1].amount >= 140 && parsed.items[1].amount <= 280,
        `Expected 1 cup sambar in [140..280]g, got ${parsed.items[1].amount}`
    );

    assert.match(parsed.items[2].food.name, /masala\s*dosa|dosa/i, `Item 2 matched "${parsed.items[2].food.name}"`);
    assert.ok(
        parsed.items[2].amount >= 130 && parsed.items[2].amount <= 240,
        `Expected 1 masala dosa in [130..240]g, got ${parsed.items[2].amount}`
    );

    assert.ok(
        parsed.totals.calories >= 400 && parsed.totals.calories <= 850,
        `Expected South Indian breakfast calories in [400..850], got ${parsed.totals.calories}`
    );
});

test('[T1-F05-03] Adjective-strip guard preserves "1 bowl fried rice" (NOT plain white rice or Bibimbap)', () => {
    const app = bootApp({ mode: 'wasm' });
    const parsed = parseNaturalMeal(app, '1 bowl fried rice', []);

    assert.equal(parsed.items.length, 1);
    assert.equal(parsed.items[0].matched, true, 'Expected "1 bowl fried rice" to match');
    assert.ok(parsed.items[0].food);
    assert.match(parsed.items[0].food.name, /fried\s*rice/i, `Expected Fried Rice, got "${parsed.items[0].food.name}"`);
    assert.doesNotMatch(parsed.items[0].food.name, /white\s*rice|bibimbap/i);
    assert.ok(
        parsed.items[0].amount >= 150 && parsed.items[0].amount <= 360,
        `Expected 1 bowl fried rice in [150..360]g, got ${parsed.items[0].amount}`
    );
});

test('[T1-F05-04] Multi-item Mexican meal NLP parse ("2 tacos and 2 tbsp guacamole")', () => {
    const app = bootApp({ mode: 'wasm' });
    const parsed = parseNaturalMeal(app, '2 tacos and 2 tbsp guacamole', []);

    assert.equal(parsed.items.length, 2, `Expected 2 items, got ${parsed.items.length}`);
    assert.equal(parsed.items[0].matched, true, 'Tacos failed to match');
    assert.equal(parsed.items[1].matched, true, 'Guacamole failed to match');
    assert.match(parsed.items[0].food.name, /taco/i, `Got "${parsed.items[0].food.name}"`);
    assert.ok(parsed.items[0].amount >= 110 && parsed.items[0].amount <= 270, `2 tacos amount=${parsed.items[0].amount}`);
    assert.match(parsed.items[1].food.name, /guacamole/i, `Got "${parsed.items[1].food.name}"`);
    assert.ok(parsed.items[1].amount >= 24 && parsed.items[1].amount <= 40, `2 tbsp guacamole amount=${parsed.items[1].amount}`);
    assert.ok(parsed.totals.calories >= 250 && parsed.totals.calories <= 850, `Totals kcal=${parsed.totals.calories}`);
});

test('[T1-F05-05] Global & Indian household unit weights (katori, ladle/karchhi, glass, mug, bowl, plate, thali, skewer, roll, dumpling)', () => {
    const app = bootApp({ mode: 'wasm' });
    const rollCase = searchStaples(app, 'kimbap', 3).some(f => /kimbap|gimbap/i.test(f.name))
        ? ['1 roll kimbap', /kimbap|gimbap/i, 120, 320]
        : ['1 roll spring roll', /spring\s*roll|lumpia/i, 40, 180];
    const unitCases = [
        ['1 katori dal', /\bdal\b/i, 130, 175],
        ['2 ladles dal', /\bdal\b/i, 160, 240],
        ['1 karchhi dal', /\bdal\b/i, 80, 125],
        ['1 glass whole milk', /whole\s*milk/i, 200, 260],
        ['1 mug cafe latte', /latte/i, 180, 300],
        ['1 bowl oatmeal', /oat/i, 180, 320],
        ['1 plate dal', /\bdal\b/i, 240, 360],
        ['1 thali dal', /\bdal\b/i, 140, 450],
        ['1 plate chicken biryani', /biryani/i, 220, 420],
        ['2 skewers chicken satay', /satay/i, 70, 240],
        rollCase,
        ['6 dumplings gyoza', /gyoza/i, 90, 220]
    ];

    for (const [clause, nameRe, minAmt, maxAmt] of unitCases) {
        const res = parseNaturalMeal(app, clause, []);
        assert.equal(res.items.length, 1, `Expected 1 item for "${clause}"`);
        assert.equal(res.items[0].matched, true, `Clause "${clause}" failed to match`);
        assert.match(res.items[0].food.name, nameRe, `"${clause}" matched unexpected "${res.items[0].food.name}"`);
        assert.ok(
            res.items[0].amount >= minAmt && res.items[0].amount <= maxAmt,
            `"${clause}" resolved to amount=${res.items[0].amount}, expected [${minAmt}..${maxAmt}]`
        );
    }
});

test('[T1-F05-06] Countable Indian & world nouns scale proportionally (2x vs 1x)', () => {
    const app = bootApp({ mode: 'wasm' });
    const coreNouns = [
        ['naan', 'naan', /naan/i, 60, 130],
        ['falafel', 'falafel', /falafel/i, 15, 140],
        ['roti', 'rotis', /roti|chapati/i, 25, 55],
        ['chapati', 'chapatis', /roti|chapati/i, 25, 55],
        ['paratha', 'parathas', /paratha/i, 45, 160],
        ['idli', 'idlis', /idli/i, 30, 55],
        ['dosa', 'dosas', /dosa/i, 70, 220],
        ['samosa', 'samosas', /samosa/i, 50, 120],
        ['momo', 'momos', /momo/i, 20, 45],
        ['taco', 'tacos', /taco/i, 55, 150],
        ['empanada', 'empanadas', /empanada/i, 60, 160]
    ];

    for (const [singular, plural, re, minOne, maxOne] of coreNouns) {
        const one = parseNaturalMeal(app, `1 ${singular}`, []);
        const two = parseNaturalMeal(app, `2 ${plural}`, []);
        assert.equal(one.items[0].matched, true, `"1 ${singular}" failed to match`);
        assert.equal(two.items[0].matched, true, `"2 ${plural}" failed to match`);
        assert.match(one.items[0].food.name, re, `"1 ${singular}" matched "${one.items[0].food.name}"`);
        assert.ok(
            one.items[0].amount >= minOne && one.items[0].amount <= maxOne,
            `"1 ${singular}" amount=${one.items[0].amount} outside [${minOne}..${maxOne}]`
        );
        const ratio = two.items[0].amount / one.items[0].amount;
        assert.ok(
            ratio >= 1.85 && ratio <= 2.15,
            `"2 ${plural}" / "1 ${singular}" scaling ratio=${ratio.toFixed(2)} (amounts: ${two.items[0].amount} vs ${one.items[0].amount})`
        );
    }

    const extendedNouns = [
        ['arepa', 'arepas', /arepa/i, 70, 180],
        ['pupusa', 'pupusas', /pupusa/i, 70, 180],
        ['pierogi', 'pierogi', /pierogi/i, 25, 220],
        ['croissant', 'croissants', /croissant/i, 40, 85]
    ];
    let extMatched = 0;
    const extMissed = [];
    for (const [singular, plural, re, minOne, maxOne] of extendedNouns) {
        const one = parseNaturalMeal(app, `1 ${singular}`, []);
        const two = parseNaturalMeal(app, `2 ${plural}`, []);
        if (!one.items[0] || !one.items[0].matched || !one.items[0].food || !re.test(one.items[0].food.name)) {
            extMissed.push(singular);
            continue;
        }
        assert.equal(two.items[0].matched, true, `"2 ${plural}" failed to match after "1 ${singular}" matched "${one.items[0].food.name}"`);
        assert.ok(
            one.items[0].amount >= minOne && one.items[0].amount <= maxOne,
            `"1 ${singular}" amount=${one.items[0].amount} outside [${minOne}..${maxOne}]`
        );
        const ratio = two.items[0].amount / one.items[0].amount;
        assert.ok(
            ratio >= 1.85 && ratio <= 2.15,
            `"2 ${plural}" / "1 ${singular}" scaling ratio=${ratio.toFixed(2)} (amounts: ${two.items[0].amount} vs ${one.items[0].amount})`
        );
        extMatched += 1;
    }
    assert.ok(
        extMatched >= 3,
        `Expected >= 3/4 extended world countable nouns matched & scaled, got ${extMatched}/4; missed: [${extMissed.join(', ')}]`
    );
});

// ============================================================================
// F6: Food Icons & Coaching/Advisor Safety (6 Tier 1 tests)
// ============================================================================

test('[T1-F06-01] Exact preservation of all 8 legacy redesign.test.cjs foodIcon() tuples', () => {
    const app = bootApp({ mode: 'wasm' });
    assertWasmMethod(app, 'foodIcon', 'F6 legacy icon tuples');
    for (const { food, expected } of LEGACY_ICON_TUPLES) {
        const got = plain(app.run(`rustWasm.foodIcon(${JSON.stringify(food)})`));
        assert.deepEqual(got, expected, `Legacy foodIcon(${JSON.stringify(food)}) drifted`);
    }
});

test('[T1-F06-02] Explicit type mappings for Mixed Dish, Beverage, and Sweet + CSS tone rules', () => {
    const app = bootApp({ mode: 'wasm' });
    assertWasmMethod(app, 'foodIcon', 'F6 type icon mapping');
    const css = readStylesCss();

    const mixed = plain(app.run('rustWasm.foodIcon({ name: "Custom Entry", type: "Mixed Dish" })'));
    assert.deepEqual(mixed, ['fa-bowl-food', 'meal'], `Mixed Dish icon mismatch: ${JSON.stringify(mixed)}`);

    const bev = plain(app.run('rustWasm.foodIcon({ name: "Custom Entry", type: "Beverage" })'));
    assert.equal(bev[1], 'drink', `Beverage tone expected "drink", got "${bev[1]}"`);
    assert.ok(['fa-mug-hot', 'fa-glass-water'].includes(bev[0]), `Beverage icon unexpected: "${bev[0]}"`);

    const sweet = plain(app.run('rustWasm.foodIcon({ name: "Custom Entry", type: "Sweet" })'));
    assert.deepEqual(sweet, ['fa-cookie', 'sweet'], `Sweet icon mismatch: ${JSON.stringify(sweet)}`);

    assert.match(css, /\.fi-meal\b/, 'styles/app.css missing .fi-meal');
    assert.match(css, /\.fi-drink\b/, 'styles/app.css missing .fi-drink');
    assert.match(css, /\.fi-sweet\b/, 'styles/app.css missing .fi-sweet');
});

test('[T1-F06-03] Global & Indian dish keyword icon inference when type is omitted', () => {
    const app = bootApp({ mode: 'wasm' });
    const cases = [
        ['Chicken Biryani', ['meal', 'meat']],
        ['Vegetable Biryani', ['meal']],
        ['Palak Paneer', ['meal', 'dairy']],
        ['Tonkotsu Ramen', ['meal']],
        ['Pho Bo', ['meal']],
        ['Sambar', ['meal']],
        ['Seafood Paella', ['meal']],
        ['Jollof Rice', ['meal', 'grain']],
        ['Masala Chai', ['drink']],
        ['Mango Lassi', ['drink']],
        ['South Indian Filter Coffee', ['drink']],
        ['Whole Wheat Roti', ['grain']],
        ['Garlic Naan', ['grain']],
        ['Plain Dosa', ['grain', 'meal']],
        ['Gulab Jamun', ['sweet']],
        ['Baklava', ['sweet']]
    ];

    for (const [name, allowedTones] of cases) {
        const tuple = plain(app.run(`rustWasm.foodIcon({ name: ${JSON.stringify(name)} })`));
        assert.notDeepEqual(tuple, ['fa-basket-shopping', 'pack'], `"${name}" fell back to generic pack icon`);
        assert.ok(
            allowedTones.includes(tuple[1]),
            `"${name}" inferred tone "${tuple[1]}" (icon "${tuple[0]}"), expected one of [${allowedTones.join(', ')}]`
        );
    }

    const typedPadThai = plain(app.run('rustWasm.foodIcon({ name: "Pad Thai", type: "Mixed Dish" })'));
    assert.deepEqual(typedPadThai, ['fa-bowl-food', 'meal'], `Typed Pad Thai icon mismatch: ${JSON.stringify(typedPadThai)}`);
});

test('[T1-F06-04] Micronutrient Gap Advisor strict safety invariant across all 25 essential micronutrients', () => {
    const app = bootApp({ mode: 'wasm' });
    assertWasmMethod(app, 'micronutrientGapAdvice', 'F6 advisor safety');
    const rda = plain(app.run('rustWasm.rdaProfiles().adult_male || rustWasm.rdaProfiles().male || Object.values(rustWasm.rdaProfiles())[0]'));

    const targets = {};
    for (const k of CANONICAL_MICRO_KEYS) {
        targets[k] = Number(rda && rda[k]) || 100;
    }

    // Partition all 25 essential non-limit micronutrients into batches of 4
    for (let i = 0; i < NON_LIMIT_MICRO_KEYS.length; i += 4) {
        const batch = NON_LIMIT_MICRO_KEYS.slice(i, i + 4);
        const avgIntakes = {};
        for (const k of CANONICAL_MICRO_KEYS) {
            avgIntakes[k] = batch.includes(k) ? 0 : targets[k] * 1.25;
        }
        const advice = plain(app.run(`rustWasm.micronutrientGapAdvice(${JSON.stringify({ avgIntakes, targets, daysCount: 7 })})`));
        assert.ok(Array.isArray(advice.gaps) && advice.gaps.length >= 1, `Batch [${batch.join(',')}] returned no gaps`);
        for (const gap of advice.gaps) {
            assert.ok(Array.isArray(gap.topFoods) && gap.topFoods.length >= 1, `Gap "${gap.id}" returned empty topFoods`);
        }
        assertAdvisorSafety(advice, `batch[${batch.join(',')}]`, { minGaps: 1 });
    }
});

test('[T1-F06-05] Macro Gap Solver accuracy & O(44) performance across expanded catalog', () => {
    const app = bootApp({ mode: 'wasm' });
    assertWasmMethod(app, 'suggestMacroFillers', 'F6 macro solver');

    const profiles = [
        { remCalories: 550, remProtein: 48, remCarbs: 50, remFats: 14, remFiber: 8 },
        { remCalories: 300, remProtein: 45, remCarbs: 10, remFats: 8, remFiber: 2 },
        { remCalories: 400, remProtein: 15, remCarbs: 65, remFats: 8, remFiber: 12 }
    ];

    for (const prof of profiles) {
        const res = plain(app.run(`rustWasm.suggestMacroFillers(${JSON.stringify(prof)})`));
        assert.ok(res && Array.isArray(res.suggestions), 'Expected suggestions array');
        assert.ok(res.suggestions.length >= 1 && res.suggestions.length <= 5, `Expected 1..5 suggestions, got ${res.suggestions.length}`);
        assert.ok(
            res.suggestions[0].calories <= prof.remCalories + 100,
            `Top suggestion kcal (${res.suggestions[0].calories}) exceeded remCalories+100 (${prof.remCalories + 100})`
        );
    }

    const solverFn = app.run('req => rustWasm.suggestMacroFillers(req)');
    solverFn(profiles[0]); // warmup
    const t0 = performance.now();
    for (let i = 0; i < 20; i++) {
        solverFn(profiles[i % profiles.length]);
    }
    const avgMs = (performance.now() - t0) / 20;
    assert.ok(avgMs < 200.0, `Expected suggestMacroFillers average < 200ms/call (O(44) regression ceiling), got ${avgMs.toFixed(3)}ms`);
});

test('[T1-F06-06] foodIconHtml renders CSP-safe inline SVG with zero FontAwesome <i> tags', () => {
    const app = bootApp({ mode: 'wasm' });
    const samples = [
        [{ name: 'Palak Paneer', type: 'Mixed Dish' }, 'fi-meal'],
        [{ name: 'Masala Chai', type: 'Beverage' }, 'fi-drink'],
        [{ name: 'Gulab Jamun', type: 'Sweet' }, 'fi-sweet']
    ];
    for (const [food, expectedCls] of samples) {
        const html = app.run(`foodIconHtml(${JSON.stringify(food)}, 'sm')`);
        assert.match(html, /<svg\b/i, `foodIconHtml(${food.name}) must render inline <svg>`);
        assert.ok(html.includes(expectedCls), `foodIconHtml(${food.name}) missing class "${expectedCls}": ${html}`);
        assert.doesNotMatch(html, /<i\s+class=["'][^"']*fa-/i, 'FontAwesome <i> tags are strictly forbidden');
    }
});

// ============================================================================
// F7: Compact Fallback Bundle & Strict-CSP Parity (6 Tier 1 tests)
// ============================================================================

test('[T1-F07-01] Bundle size budget (dist/app.js < 3.0 MB) & static artifact hygiene', () => {
    assert.ok(repoFileExists('dist/app.js'), 'dist/app.js must exist');
    assert.ok(repoFileExists('pkg/macroflow_core.wasm'), 'pkg/macroflow_core.wasm must exist');

    const appBytes = fileSizeBytes('dist/app.js');
    assert.ok(
        appBytes < 3_000_000,
        `dist/app.js size ${appBytes} bytes (${(appBytes / 1_000_000).toFixed(2)} MB) exceeds 3.0 MB (3,000,000 B) budget`
    );

    const wasmBytes = fileSizeBytes('pkg/macroflow_core.wasm');
    assert.ok(wasmBytes > 100 * 1024, `pkg/macroflow_core.wasm unexpectedly small: ${wasmBytes} bytes`);

    const html = readIndexHtml();
    assert.doesNotMatch(html, /cdn\.tailwindcss\.com|cdnjs\.cloudflare\.com|unpkg\.com|fonts\.googleapis\.com/i, 'index.html contains external CDN URL');
    assert.doesNotMatch(html, /<i\s+class=["'][^"']*fa-/i, 'index.html contains forbidden FontAwesome <i> tags');

    const sw = readServiceWorker();
    const shellMatch = sw.match(/const\s+SHELL\s*=\s*\[([\s\S]*?)\]/);
    assert.ok(shellMatch, 'sw.js missing SHELL precache array');
    assert.doesNotMatch(shellMatch[1], /macroflow_core\.wasm|\.wasm\b/i, 'sw.js must NEVER list .wasm in SHELL/precache');
});

test('[T1-F07-02] Automatic strict-CSP boot fallback & catalog parity (count, names, metadata)', () => {
    const wasmApp = bootApp({ mode: 'wasm' });
    const fbApp = bootApp({ mode: 'fallback' });

    assert.equal(wasmApp.isWasmActive(), true, 'Expected WASM mode active');
    assert.equal(fbApp.isWasmActive(), false, 'Expected strict-CSP fallback mode active');

    const wasmInit = initialStapleFoods(wasmApp);
    const fbInit = initialStapleFoods(fbApp);
    assert.equal(fbInit.length, 44);
    assert.deepEqual(fbInit.map(f => f.name), wasmInit.map(f => f.name), 'Fallback initialStapleFoods() names mismatch WASM');

    const wasmFull = fullStapleFoods(wasmApp);
    const fbFull = fullStapleFoods(fbApp);
    assert.equal(fbFull.length, wasmFull.length, `Fallback fullStapleFoods length (${fbFull.length}) != WASM (${wasmFull.length})`);

    for (let i = 0; i < wasmFull.length; i++) {
        const w = wasmFull[i];
        const b = fbFull[i];
        assert.equal(b.name, w.name, `Index ${i} name mismatch`);
        assert.equal(b.calories, w.calories, `${w.name} calories mismatch`);
        assert.equal(b.protein, w.protein, `${w.name} protein mismatch`);
        assert.equal(b.carbs, w.carbs, `${w.name} carbs mismatch`);
        assert.equal(b.fats, w.fats, `${w.name} fats mismatch`);
        assert.equal(b.type, w.type, `${w.name} type mismatch`);
        assert.equal(b.region, w.region, `${w.name} region mismatch`);
        assert.equal(b.cuisine || '', w.cuisine || '', `${w.name} cuisine mismatch`);
    }
});

test('[T1-F07-03] Lazy 26-key micronutrient hydration exact numeric parity between Fallback and WASM', () => {
    const wasmApp = bootApp({ mode: 'wasm' });
    const fbApp = bootApp({ mode: 'fallback' });

    const wasmFull = fullStapleFoods(wasmApp);
    const fbFull = fullStapleFoods(fbApp);
    assert.equal(fbFull.length, wasmFull.length);

    const mismatches = [];
    for (let i = 0; i < wasmFull.length; i++) {
        const w = wasmFull[i];
        const b = fbFull[i];
        const keys = b.micros ? Object.keys(b.micros) : [];
        if (keys.length !== 26) {
            mismatches.push(`${b.name}: expected 26 hydrated micro keys, got ${keys.length}`);
            continue;
        }
        for (const k of CANONICAL_MICRO_KEYS) {
            const bv = Number(b.micros[k]);
            const wv = Number(w.micros[k]);
            if (!Number.isFinite(bv) || Math.abs(bv - wv) > 1e-6) {
                mismatches.push(`${b.name}.micros.${k}: fb=${bv} vs wasm=${wv}`);
                break;
            }
        }
        if (mismatches.length >= 10) break;
    }

    assert.equal(mismatches.length, 0, `Fallback micro hydration mismatches:\n  ${mismatches.join('\n  ')}`);
});

test('[T1-F07-04] listCuisines, searchStaplesByCuisine, and false-positive search parity in strict-CSP fallback', () => {
    const wasmApp = bootApp({ mode: 'wasm' });
    const fbApp = bootApp({ mode: 'fallback' });

    const wasmCuisines = listCuisines(wasmApp);
    const fbCuisines = listCuisines(fbApp);
    assert.deepEqual(
        fbCuisines.map(c => ({ id: c.id, count: c.count })),
        wasmCuisines.map(c => ({ id: c.id, count: c.count })),
        'Fallback listCuisines() counts diverged from WASM'
    );

    const wasmIndian = searchStaplesByCuisine(wasmApp, '', 'Indian', 500);
    const fbIndian = searchStaplesByCuisine(fbApp, '', 'Indian', 500);
    assert.deepEqual(fbIndian.map(f => f.name), wasmIndian.map(f => f.name), 'Fallback Indian browse order diverged from WASM');

    const fbIndianRice = searchStaplesByCuisine(fbApp, 'rice', 'Indian', 25);
    assert.ok(fbIndianRice.length >= 1, 'Expected Indian rice matches in fallback');
    assert.ok(fbIndianRice.every(f => f.region === 'Indian'), 'Fallback searchStaplesByCuisine leaked non-Indian item');

    // False-positive blocklist parity
    assert.ok(!searchStaples(fbApp, 'indian', 25).some(f => /fish\s+and\s+chips/i.test(f.name)), 'Fallback "indian" leaked Fish and Chips');
    assert.ok(!searchStaples(fbApp, 'ramen', 25).some(f => /multivitamin/i.test(f.name)), 'Fallback "ramen" leaked Multivitamin');
    assert.ok(!searchStaples(fbApp, 'dim sum', 25).some(f => f.type === 'Condiment'), 'Fallback "dim sum" leaked Condiment');
    assert.ok(!searchStaples(fbApp, 'taco', 25).some(f => /\bbacon\b/i.test(f.name)), 'Fallback "taco" leaked Bacon');
    assert.ok(!searchStaples(fbApp, 'pita', 25).some(f => /pepitas|pumpkin\s*seeds/i.test(f.name)), 'Fallback "pita" leaked Pepitas');
});

test('[T1-F07-05] Multi-script diacritic folding & alias search parity in pure-JS fallback', () => {
    const fbApp = bootApp({ mode: 'fallback' });
    assert.equal(fbApp.isWasmActive(), false);

    const syntheticPairs = [
        ['phở', 'Pho Bo'],
        ['bánh mì', 'Banh Mi'],
        ['döner', 'Doner Kebab'],
        ['pączki', 'Paczki'],
        ['gyōza', 'Gyoza'],
        ['köttbullar', 'Kottbullar'],
        ['rugbrød', 'Rugbrod'],
        ['pão de queijo', 'Pao de Queijo'],
        ['açaí', 'Acai Bowl'],
        ['tortilla española', 'Tortilla Espanola']
    ];
    const db = syntheticPairs.map(([, name]) => ({
        name, calories: 200, protein: 8, carbs: 25, fats: 6, servingSize: 100, servingUnit: 'g', type: 'Mixed Dish', store: 'Test'
    }));
    for (const [q, expected] of syntheticPairs) {
        const hits = plain(fbApp.run(`rustWasm.localFuzzyMatches(${JSON.stringify(q)}, ${JSON.stringify(db)})`));
        assert.ok(hits.length >= 1 && hits[0].name === expected, `Fallback diacritic "${q}" failed to rank "${expected}" #1`);
    }

    const catalogCases = [
        ['chapati', /roti|chapati/i],
        ['daal', /\bdal\b/i],
        ['dosai', /dosa/i],
        ['golgappa', /pani\s*puri|golgappa/i],
        ['dahi', /dahi|curd/i],
        ['nachni', /ragi/i],
        ['phở', /pho/i],
        ['bánh mì', /banh\s*mi/i],
        ['döner', /doner|döner/i],
        ['gyōza', /gyoza/i]
    ];
    for (const [q, re] of catalogCases) {
        findTopMatch(searchStaples(fbApp, q, 5), re, `fallback:${q}`);
    }
});

test('[T1-F07-06] parseNaturalMeal, foodIcon, and micronutrientGapAdvice parity in strict-CSP fallback', () => {
    const wasmApp = bootApp({ mode: 'wasm' });
    const fbApp = bootApp({ mode: 'fallback' });
    assertFallbackMethod(wasmApp, 'parseNaturalMeal', 'F7 fallback parity');

    const m1 = parseNaturalMeal(fbApp, '200g chicken breast, 1 katori dal', []);
    assert.equal(m1.items.length, 2);
    assert.equal(m1.items[0].matched, true);
    assert.equal(m1.items[1].matched, true);
    assert.ok(m1.items[1].amount >= 120 && m1.items[1].amount <= 185, `Fallback katori amount=${m1.items[1].amount}`);

    const m2 = parseNaturalMeal(fbApp, '2 rotis, 1 katori dal tadka, 100g paneer for dinner', []);
    assert.equal(m2.mealOverride, 'dinner');
    assert.equal(m2.items.length, 3);
    assert.ok(m2.items.every(it => it.matched && it.food), 'Fallback Indian dinner parse failed');

    const m3 = parseNaturalMeal(fbApp, '1 bowl fried rice', []);
    assert.equal(m3.items[0].matched, true);
    assert.match(m3.items[0].food.name, /fried\s*rice/i, `Fallback fried rice matched "${m3.items[0].food.name}"`);

    for (const { food, expected } of LEGACY_ICON_TUPLES) {
        const fbIcon = plain(fbApp.run(`rustWasm.foodIcon(${JSON.stringify(food)})`));
        assert.deepEqual(fbIcon, expected, `Fallback icon mismatch on "${food.name}"`);
    }
    for (const type of ['Mixed Dish', 'Beverage', 'Sweet']) {
        const wIcon = plain(wasmApp.run(`rustWasm.foodIcon({ name: "Test Dish", type: ${JSON.stringify(type)} })`));
        const fIcon = plain(fbApp.run(`rustWasm.foodIcon({ name: "Test Dish", type: ${JSON.stringify(type)} })`));
        assert.deepEqual(fIcon, wIcon, `Fallback icon diverged from WASM for type="${type}"`);
    }

    const targets = {};
    const avgIntakes = {};
    for (const k of CANONICAL_MICRO_KEYS) {
        targets[k] = 100;
        avgIntakes[k] = ['calcium', 'iron', 'magnesium', 'vitd', 'vita'].includes(k) ? 0 : 120;
    }
    const fbAdvice = plain(fbApp.run(`rustWasm.micronutrientGapAdvice(${JSON.stringify({ avgIntakes, targets, daysCount: 7 })})`));
    assert.ok(fbAdvice.gaps.length >= 1, 'Expected fallback advisor to report gaps');
    assertAdvisorSafety(fbAdvice, 'fallback-advisor', { minGaps: 1 });
});

// ============================================================================
// F8: Automated Nutritional Data Quality Gate DQ-1..DQ-9 (6 Tier 1 tests)
// ============================================================================

test('[T1-F08-01] DQ-1, DQ-2 & DQ-3: Identity uniqueness, zero dedupe loss, 100g/ml basis & 44 initial lock (WASM + Fallback)', () => {
    for (const mode of ['wasm', 'fallback']) {
        const app = bootApp({ mode });
        const init = initialStapleFoods(app);
        const full = fullStapleFoods(app);
        const deduped = plain(app.run(`rustWasm.dedupeFoods(${JSON.stringify(full)})`));

        assert.equal(init.length, 44, `[${mode}] DQ-3 initialStapleFoods length must be 44`);
        assertUniqueAndNonDuped(full, deduped, mode);

        const dq2Bad = [];
        for (const f of full) {
            if (f.type !== 'Supplement') {
                if (Number(f.servingSize) !== 100 || (f.servingUnit !== 'g' && f.servingUnit !== 'ml')) {
                    dq2Bad.push(`${f.name} (${f.servingSize} ${f.servingUnit})`);
                }
            } else if (Number(f.servingSize) !== 1 && Number(f.servingSize) !== 100) {
                dq2Bad.push(`${f.name} (Supplement size=${f.servingSize})`);
            }
        }
        assert.equal(dq2Bad.length, 0, `[${mode}] DQ-2 violations: ${dq2Bad.slice(0, 8).join('; ')}`);
    }
});

test('[T1-F08-02] DQ-4: Total Carbohydrate & Net Carb invariant across 100% of staples (WASM + Fallback)', () => {
    for (const mode of ['wasm', 'fallback']) {
        const app = bootApp({ mode });
        const full = fullStapleFoods(app);
        const errors = [];
        for (const f of full) {
            try {
                assertTotalCarbs(f, mode);
            } catch (e) {
                errors.push(e.message);
                if (errors.length >= 10) break;
            }
        }
        assert.equal(errors.length, 0, `[${mode}] DQ-4 Total-Carb violations:\n  ${errors.join('\n  ')}`);
    }
});

test('[T1-F08-03] DQ-5 & DQ-6: Non-negativity, mass/sat-fat ceilings & Dual Atwater energy balance (WASM + Fallback)', () => {
    for (const mode of ['wasm', 'fallback']) {
        const app = bootApp({ mode });
        const full = fullStapleFoods(app);
        const errors = [];
        for (const f of full) {
            for (const k of ['calories', 'protein', 'carbs', 'fats', 'fiber', 'sugar', 'addedSugar', 'saturatedFat']) {
                const v = f[k];
                if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) {
                    errors.push(`${f.name}: DQ-5 negative/non-finite ${k}=${JSON.stringify(v)} (${typeof v})`);
                }
            }
            if (typeof f.saturatedFat === 'number' && typeof f.fats === 'number' && f.saturatedFat > f.fats + 0.05) {
                errors.push(`${f.name}: DQ-5 satFat (${f.saturatedFat}) > fats (${f.fats})`);
            }
            if (f.type !== 'Supplement' && f.servingUnit === 'g' && f.servingSize === 100) {
                const mass = f.protein + f.carbs + f.fats;
                if (mass > 101.0) errors.push(`${f.name}: DQ-5 P+C+F=${mass.toFixed(1)} > 101`);
                if (f.calories > 905) errors.push(`${f.name}: DQ-5 calories=${f.calories} > 905`);
            }
            try {
                assertDualAtwater(f, mode);
            } catch (e) {
                errors.push(e.message);
            }
            if (errors.length >= 10) break;
        }
        assert.equal(errors.length, 0, `[${mode}] DQ-5/DQ-6 violations:\n  ${errors.join('\n  ')}`);
    }
});

test('[T1-F08-04] DQ-7 & DQ-8: Realistic household servings & valid taxonomy/store/region (WASM + Fallback)', () => {
    const allowedTypes = new Set(ALLOWED_TYPES);
    const allowedRegions = new Set(CANONICAL_REGIONS);

    for (const mode of ['wasm', 'fallback']) {
        const app = bootApp({ mode });
        const full = fullStapleFoods(app);
        const errors = [];
        for (const f of full) {
            if (!(Number(f.servingQuantity) > 0)) {
                errors.push(`${f.name}: DQ-7 servingQuantity=${f.servingQuantity}`);
            } else if (f.type !== 'Supplement' && (Number(f.servingQuantity) < 3.0 || Number(f.servingQuantity) > 600.0)) {
                errors.push(`${f.name}: DQ-7 servingQuantity=${f.servingQuantity} outside [3..600]`);
            }
            if (typeof f.servingLabel !== 'string' || f.servingLabel.trim().length === 0 || f.servingLabel !== f.servingLabel.trim()) {
                errors.push(`${f.name}: DQ-7 invalid servingLabel=${JSON.stringify(f.servingLabel)}`);
            }
            if (!allowedTypes.has(f.type)) {
                errors.push(`${f.name}: DQ-8 invalid type="${f.type}"`);
            }
            if (typeof f.store !== 'string' || f.store.trim().length === 0) {
                errors.push(`${f.name}: DQ-8 empty store`);
            }
            if (!allowedRegions.has(f.region)) {
                errors.push(`${f.name}: DQ-8 invalid/missing region="${f.region}"`);
            }
            if (errors.length >= 10) break;
        }
        assert.equal(errors.length, 0, `[${mode}] DQ-7/DQ-8 violations:\n  ${errors.join('\n  ')}`);
    }
});

test('[T1-F08-05] DQ-9 (Part A): Valid 26 micronutrient keys & biological upper bounds (WASM + Fallback)', () => {
    const validKeys = new Set(CANONICAL_MICRO_KEYS);

    for (const mode of ['wasm', 'fallback']) {
        const app = bootApp({ mode });
        const full = fullStapleFoods(app);
        const errors = [];
        for (const f of full) {
            const m = f.micros;
            if (!m || typeof m !== 'object') {
                errors.push(`${f.name}: missing micros`);
                continue;
            }
            const keys = Object.keys(m);
            if (keys.length !== 26) {
                errors.push(`${f.name}: expected 26 micro keys, got ${keys.length}`);
            }
            for (const k of keys) {
                if (!validKeys.has(k)) {
                    errors.push(`${f.name}: unknown micro key "${k}"`);
                    continue;
                }
                const v = m[k];
                if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) {
                    errors.push(`${f.name}.${k}=${JSON.stringify(v)} (${typeof v}) invalid`);
                    continue;
                }
                if (f.type !== 'Supplement' && Object.prototype.hasOwnProperty.call(MICRO_BOUNDS, k) && v > MICRO_BOUNDS[k]) {
                    errors.push(`${f.name}.${k}=${v} > bound ${MICRO_BOUNDS[k]}`);
                }
            }
            if (errors.length >= 10) break;
        }
        assert.equal(errors.length, 0, `[${mode}] DQ-9 Part A violations:\n  ${errors.join('\n  ')}`);
    }
});

test('[T1-F08-06] DQ-9 (Part B): Micronutrient richness (>= 5 non-zero) & zero copy-pasted micro vectors (WASM + Fallback)', () => {
    for (const mode of ['wasm', 'fallback']) {
        const app = bootApp({ mode });
        const full = fullStapleFoods(app);
        assertMicronutrientRichnessAndUniqueness(full, mode);
    }
});
