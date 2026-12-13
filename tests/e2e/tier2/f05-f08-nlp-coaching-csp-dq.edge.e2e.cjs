'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const {
    bootApp,
    plain,
    readStylesCss,
    loadRawWasmInstance,
    assertWasmMethod,
    searchStaples,
    searchStaplesByCuisine,
    fullStapleFoods,
    parseNaturalMeal
} = require('../helpers.cjs');
const {
    CANONICAL_MICRO_KEYS,
    NON_LIMIT_MICRO_KEYS
} = require('../lib/contracts.cjs');
const {
    assertTotalCarbs,
    assertDualAtwater,
    assertAdvisorSafety
} = require('../lib/dq-validator.cjs');

function extractCssIconTones(css) {
    const tones = new Set();
    for (const m of css.matchAll(/\.fi-([a-z0-9-]+)\b/gi)) {
        tones.add(m[1].toLowerCase());
    }
    return tones;
}

// ============================================================================
// F5 Edge/Boundary Tests (6 Tier 2 tests)
// ============================================================================

test('[T2-F05-01] Fractions, Unicode fractions & spelled-out numbers with global units', () => {
    const app = bootApp({ mode: 'wasm' });
    const fullKatori = parseNaturalMeal(app, '1 katori dal', []);
    const halfKatori = parseNaturalMeal(app, '1/2 katori dal', []);
    assert.equal(fullKatori.items[0].matched, true);
    assert.equal(halfKatori.items[0].matched, true);
    assert.ok(halfKatori.items[0].amount >= 65 && halfKatori.items[0].amount <= 95, `1/2 katori dal=${halfKatori.items[0].amount}`);
    assert.ok(
        Math.abs(halfKatori.items[0].amount - fullKatori.items[0].amount * 0.5) <= 10,
        `1/2 katori (${halfKatori.items[0].amount}) not ~0.5x of 1 katori (${fullKatori.items[0].amount})`
    );

    const halfGlass = parseNaturalMeal(app, '½ glass whole milk', []);
    assert.equal(halfGlass.items[0].matched, true);
    assert.ok(halfGlass.items[0].amount >= 100 && halfGlass.items[0].amount <= 135, `½ glass milk=${halfGlass.items[0].amount}`);

    const twoNaan = parseNaturalMeal(app, 'two naan', []);
    assert.equal(twoNaan.items[0].matched, true);
    assert.ok(twoNaan.items[0].amount >= 120 && twoNaan.items[0].amount <= 260, `two naan=${twoNaan.items[0].amount}`);

    const oatBowls = parseNaturalMeal(app, '1.5 bowls oatmeal', []);
    assert.equal(oatBowls.items[0].matched, true);
    assert.ok(oatBowls.items[0].amount >= 250 && oatBowls.items[0].amount <= 500, `1.5 bowls oatmeal=${oatBowls.items[0].amount}`);

    const oneFalafel = parseNaturalMeal(app, '1 falafel', []);
    const threeFalafel = parseNaturalMeal(app, 'three falafel', []);
    assert.equal(threeFalafel.items[0].matched, true);
    const ratio = threeFalafel.items[0].amount / oneFalafel.items[0].amount;
    assert.ok(ratio >= 2.7 && ratio <= 3.3, `three falafel scaling ratio=${ratio.toFixed(2)}`);
});

test('[T2-F05-02] Adjective-strip guard on dish-defining cooked/fried/roasted/steamed/grilled phrases', () => {
    const app = bootApp({ mode: 'wasm' });

    const rChana = parseNaturalMeal(app, '1 cup roasted chana', []);
    assert.equal(rChana.items[0].matched, true);
    assert.match(rChana.items[0].food.name, /roasted\s*chana|bhuna\s*chana/i, `Got "${rChana.items[0].food.name}"`);

    const momos = parseNaturalMeal(app, '4 steamed momos', []);
    assert.equal(momos.items[0].matched, true);
    assert.match(momos.items[0].food.name, /momo/i, `Got "${momos.items[0].food.name}"`);
    assert.ok(
        momos.items[0].amount >= 75 && momos.items[0].amount <= 155,
        `4 steamed momos resolved to ${momos.items[0].amount}g (must not double-count to 600g)`
    );

    const plantain = parseNaturalMeal(app, '1 cup fried plantain', []);
    assert.equal(plantain.items[0].matched, true);
    assert.match(plantain.items[0].food.name, /plantain/i, `Got "${plantain.items[0].food.name}"`);

    const tikka = parseNaturalMeal(app, '4 pieces grilled paneer tikka', []);
    assert.equal(tikka.items[0].matched, true);
    assert.match(tikka.items[0].food.name, /paneer\s*tikka/i, `Got "${tikka.items[0].food.name}"`);
});

test('[T2-F05-03] All 4 meal-slot overrides stripped cleanly from Indian/global inputs', () => {
    const app = bootApp({ mode: 'wasm' });
    const cases = [
        ['2 idlis for breakfast', 'breakfast', 1],
        ['1 plate chicken biryani for lunch', 'lunch', 1],
        ['2 rotis and 1 katori dal for dinner', 'dinner', 2],
        ['1 samosa and 1 cup masala chai for snack', 'snacks', 2]
    ];
    for (const [text, expectedSlot, expectedCount] of cases) {
        const res = parseNaturalMeal(app, text, []);
        assert.equal(res.mealOverride, expectedSlot, `"${text}" mealOverride="${res.mealOverride}"`);
        assert.equal(res.items.length, expectedCount, `"${text}" items count=${res.items.length}`);
        assert.ok(res.items.every(i => i.matched && i.food), `"${text}" had unmatched items`);
    }
});

test('[T2-F05-04] Diacritic & regional alias clauses inside parseNaturalMeal', () => {
    const app = bootApp({ mode: 'wasm' });
    const indian = parseNaturalMeal(app, '2 chapatis and 1 katori daal', []);
    assert.equal(indian.items.length, 2);
    assert.ok(indian.items.every(i => i.matched && i.food), 'Alias clause "2 chapatis and 1 katori daal" failed');
    assert.match(indian.items[0].food.name, /roti|chapati/i);
    assert.match(indian.items[1].food.name, /\bdal\b/i);

    const chaas = parseNaturalMeal(app, '1 glass chaas', []);
    assert.equal(chaas.items[0].matched, true);
    assert.match(chaas.items[0].food.name, /chaas|buttermilk/i);

    const pho = parseNaturalMeal(app, '1 bowl phở', []);
    assert.equal(pho.items[0].matched, true);
    assert.match(pho.items[0].food.name, /\bpho\b|phở/i);

    const banhMi = parseNaturalMeal(app, '1 bánh mì', []);
    assert.equal(banhMi.items[0].matched, true);
    assert.match(banhMi.items[0].food.name, /banh\s*mi|bánh\s*mì/i);
});

test('[T2-F05-05] Mixed valid + unmatched clauses isolate failures cleanly without NaN totals', () => {
    const app = bootApp({ mode: 'wasm' });
    const res = parseNaturalMeal(app, '1 naan, 2 zyxwvut_mystery_dishes, 100g paneer', []);
    assert.equal(res.items.length, 3);
    assert.equal(res.items[0].matched, true);
    assert.equal(res.items[1].matched, false);
    assert.equal(res.items[1].food, null);
    assert.equal(res.items[2].matched, true);

    const sumKcal = Number(res.items[0].food.calories) + Number(res.items[2].food.calories);
    assert.ok(Number.isFinite(res.totals.calories));
    assert.ok(Math.abs(res.totals.calories - sumKcal) <= 2, `Totals kcal (${res.totals.calories}) != sum of matched items (${sumKcal})`);
});

test('[T2-F05-06] Custom extraFoods resolution with Indian household unit katori', () => {
    const app = bootApp({ mode: 'wasm' });
    const extra = [{
        name: 'Grandma Special Curry',
        calories: 140,
        protein: 8,
        carbs: 12,
        fats: 6,
        fiber: 2,
        servingSize: 100,
        servingUnit: 'g',
        servingQuantity: 150,
        servingLabel: '1 katori (150 g)',
        type: 'Mixed Dish'
    }];
    const res = parseNaturalMeal(app, '1 katori grandma special curry', extra);
    assert.equal(res.items.length, 1);
    assert.equal(res.items[0].matched, true);
    assert.equal(res.items[0].food.name, 'Grandma Special Curry');
    assert.equal(res.items[0].amount, 150);
    assert.ok(Math.abs(res.items[0].food.calories - 210) <= 1, `Expected 210 kcal, got ${res.items[0].food.calories}`);
});

// ============================================================================
// F6 Edge/Boundary Tests (6 Tier 2 tests)
// ============================================================================

test('[T2-F06-01] Cold vs hot global beverages map to valid drink icons with inline SVG markup', () => {
    const app = bootApp({ mode: 'wasm' });
    const drinks = [
        { name: 'Masala Chai', type: 'Beverage' },
        { name: 'Sweet Lassi', type: 'Beverage' },
        { name: 'Chaas / Buttermilk', type: 'Beverage' },
        { name: 'Horchata', type: 'Beverage' },
        { name: 'Matcha Latte', type: 'Beverage' }
    ];
    for (const d of drinks) {
        const tuple = plain(app.run(`rustWasm.foodIcon(${JSON.stringify(d)})`));
        assert.equal(tuple[1], 'drink', `${d.name}: expected tone="drink", got "${tuple[1]}"`);
        assert.ok(['fa-mug-hot', 'fa-glass-water'].includes(tuple[0]), `${d.name}: unexpected drink icon "${tuple[0]}"`);
        const html = app.run(`foodIconHtml(${JSON.stringify(d)}, 'sm')`);
        assert.match(html, /<svg\b[\s\S]*<(?:path|circle|rect|line|polygon|polyline)\b/i, `${d.name}: invalid SVG markup`);
    }
});

test('[T2-F06-02] Advisor excludes Indian mithai, ghee, achaar, jaggery, chaat snacks & drinks under severe deficiencies', () => {
    const app = bootApp({ mode: 'wasm' });
    const deficient = new Set(['calcium', 'iron', 'vita', 'vitc', 'magnesium', 'potassium', 'manganese', 'zinc', 'folate']);
    const targets = {};
    const avgIntakes = {};
    for (const k of CANONICAL_MICRO_KEYS) {
        targets[k] = 100;
        avgIntakes[k] = deficient.has(k) ? 0 : 120;
    }

    const advice = plain(app.run(`rustWasm.micronutrientGapAdvice(${JSON.stringify({ avgIntakes, targets, daysCount: 7 })})`));
    assertAdvisorSafety(advice, 'severe-mineral-deficiency', { minGaps: 1 });

    const forbiddenRe = /gulab\s*jamun|kaju\s*katli|ladoo|halwa|baklava|\bghee\b|achaar|pickle|jaggery|samosa|bhujia|masala\s*chai|\blassi\b/i;
    for (const gap of (advice.gaps || [])) {
        for (const entry of (gap.topFoods || [])) {
            const food = entry.food || entry;
            assert.doesNotMatch(food.name, forbiddenRe, `Forbidden food "${food.name}" recommended for gap "${gap.id}"`);
        }
    }
});

test('[T2-F06-03] Macro Gap Solver edge cases (remCalories <= 60, negative gaps, sodium ceiling)', () => {
    const app = bootApp({ mode: 'wasm' });
    const tiny = plain(app.run('rustWasm.suggestMacroFillers({ remCalories: 50, remProtein: 10, remCarbs: 5, remFats: 2 })'));
    assert.deepEqual(tiny.suggestions, [], 'remCalories <= 60 must return []');

    const neg = plain(app.run('rustWasm.suggestMacroFillers({ remCalories: -100, remProtein: -10, remCarbs: 0, remFats: 0 })'));
    assert.deepEqual(neg.suggestions, [], 'Negative remaining calories must return []');

    const normal = plain(app.run('rustWasm.suggestMacroFillers({ remCalories: 500, remProtein: 45, remCarbs: 45, remFats: 12 })'));
    assert.ok(Array.isArray(normal.suggestions) && normal.suggestions.length >= 1, 'Expected >= 1 suggestion for normal remaining macros');
    for (const s of normal.suggestions) {
        assert.ok(Array.isArray(s.items) && s.items.length >= 1, `Suggestion "${s.title}" missing items array`);
        for (const item of s.items) {
            const per100Na = item.portionBase && item.portionBase.micros
                ? Number(item.portionBase.micros.sodium || 0)
                : (Number(item.servingSize) > 0
                    ? (Number((item.micros && item.micros.sodium) || 0) * 100) / Number(item.servingSize)
                    : 0);
            assert.ok(
                per100Na <= 2200,
                `Macro solver recommended excessively high-sodium item "${item.name}" (${per100Na.toFixed(1)}mg/100g)`
            );
        }
    }

    const extraSalty = [{
        name: 'Ultra Salty Jerky Test',
        calories: 250, protein: 50, carbs: 2, fats: 4, fiber: 0, sugar: 0, addedSugar: 0, saturatedFat: 1,
        servingSize: 100, servingUnit: 'g', servingQuantity: 100, servingLabel: '100 g',
        type: 'Meat', store: 'Test',
        micros: { sodium: 5500, iron: 2, zinc: 4, potassium: 300, phosphorus: 200 }
    }];
    const saltyRes = plain(app.run(`rustWasm.suggestMacroFillers({ remCalories: 260, remProtein: 48, remCarbs: 2, remFats: 4, extraFoods: ${JSON.stringify(extraSalty)} })`));
    assert.ok(Array.isArray(saltyRes.suggestions) && saltyRes.suggestions.length >= 1, 'Expected suggestions even when salty extraFood is excluded');
    for (const s of saltyRes.suggestions) {
        assert.ok(
            !(s.items || []).some(it => it.name === 'Ultra Salty Jerky Test'),
            `High-sodium (5500mg) extraFoods item was NOT excluded from suggestion "${s.title}"`
        );
    }

    const extraClean = [{
        name: 'Clean High Protein Test',
        calories: 220, protein: 48, carbs: 2, fats: 2, fiber: 0, sugar: 0, addedSugar: 0, saturatedFat: 0.5,
        servingSize: 100, servingUnit: 'g', servingQuantity: 100, servingLabel: '100 g',
        type: 'Meat', store: 'Test',
        micros: { sodium: 150, iron: 2, zinc: 4, potassium: 300, phosphorus: 200 }
    }];
    const cleanRes = plain(app.run(`rustWasm.suggestMacroFillers({ remCalories: 230, remProtein: 48, remCarbs: 2, remFats: 2, extraFoods: ${JSON.stringify(extraClean)} })`));
    assert.ok(
        (cleanRes.suggestions || []).some(s => (s.items || []).some(it => it.name === 'Clean High Protein Test')),
        'Positive control failed: low-sodium extraFoods candidate was not considered by suggestMacroFillers'
    );
});

test('[T2-F06-04] Micronutrient Gap Advisor edge cases (100% met targets, sodium exclusion, empty intakes)', () => {
    const app = bootApp({ mode: 'wasm' });
    const targets = {};
    const metIntakes = {};
    for (const k of CANONICAL_MICRO_KEYS) {
        targets[k] = 100;
        metIntakes[k] = k === 'sodium' ? 0 : 120;
    }

    const met = plain(app.run(`rustWasm.micronutrientGapAdvice(${JSON.stringify({ avgIntakes: metIntakes, targets, daysCount: 7 })})`));
    assert.equal(met.gaps.length, 0, 'Met targets (with sodium=0) must produce 0 deficiency gaps');
    assert.ok(met.completenessScore >= 95, `Expected completenessScore >= 95, got ${met.completenessScore}`);
    assertAdvisorSafety(met, 'T2-F06-04-met');

    const empty = plain(app.run(`rustWasm.micronutrientGapAdvice(${JSON.stringify({ avgIntakes: {}, targets, daysCount: 7 })})`));
    assert.ok(Array.isArray(empty.gaps) && empty.gaps.length <= 4, `Empty intakes must cap gaps at <= 4, got ${empty.gaps.length}`);
    assert.ok(empty.gaps.every(g => g.id !== 'sodium'), 'Sodium must never be flagged as a gap');
    assertAdvisorSafety(empty, 'T2-F06-04-empty', { minGaps: 1 });
});

test('[T2-F06-05] Exhaustive catalog icon & CSS tone validity across 100% of fullStapleFoods()', () => {
    const app = bootApp({ mode: 'wasm' });
    const cssTones = extractCssIconTones(readStylesCss());
    const full = fullStapleFoods(app);
    const bad = [];

    for (const item of full) {
        const tuple = plain(app.run(`rustWasm.foodIcon(${JSON.stringify(item)})`));
        if (!Array.isArray(tuple) || tuple.length !== 2 || !tuple[0] || !tuple[1]) {
            bad.push(`${item.name}: invalid tuple ${JSON.stringify(tuple)}`);
        } else if (!cssTones.has(String(tuple[1]).toLowerCase())) {
            bad.push(`${item.name}: unstyled CSS tone ".fi-${tuple[1]}"`);
        }
    }
    assert.equal(bad.length, 0, `Invalid/unstyled icon tones (${bad.length}): ${bad.slice(0, 10).join('; ')}`);
});

test('[T2-F06-06] AI estimate & Quick Add type precedence over global dish keywords', () => {
    const app = bootApp({ mode: 'wasm' });
    const ai = plain(app.run('rustWasm.foodIcon({ name: "Chicken Biryani (AI)", type: "AI estimate" })'));
    const quick = plain(app.run('rustWasm.foodIcon({ name: "Masala Chai", type: "Quick Add" })'));
    assert.deepEqual(ai, ['fa-wand-magic-sparkles', 'ai']);
    assert.deepEqual(quick, ['fa-bolt', 'quick']);
});

// ============================================================================
// F7 Edge/Boundary Tests (6 Tier 2 tests)
// ============================================================================

test('[T2-F07-01] Lazy hydration mutation isolation in pure-JS fallback', () => {
    const fbApp = bootApp({ mode: 'fallback' });
    assert.equal(fbApp.isWasmActive(), false);

    const mutatedCheck = plain(fbApp.run(`
        (function() {
            const a = rustWasm.fullStapleFoods();
            a[0].name = 'MUTATED_NAME';
            a[0].micros.iron = 99999;
            const b = rustWasm.fullStapleFoods();
            return { name: b[0].name, iron: b[0].micros.iron };
        })()
    `));
    assert.notEqual(mutatedCheck.name, 'MUTATED_NAME', 'Mutating returned food corrupted fallback cache');
    assert.notEqual(mutatedCheck.iron, 99999, 'Mutating returned micros corrupted fallback cache');
});

test('[T2-F07-02] Compact fallback payload efficiency check (zero-micro stripping & no 44-item duplication)', () => {
    const fbApp = bootApp({ mode: 'fallback' });
    const stats = plain(fbApp.run(`
        (function() {
            const fullLen = rustWasm.fullStapleFoods().length;
            const hasGlobal = typeof MACROFLOW_FALLBACK_DATA !== 'undefined' && MACROFLOW_FALLBACK_DATA;
            const rawFull = hasGlobal && Array.isArray(MACROFLOW_FALLBACK_DATA.fullStaples) ? MACROFLOW_FALLBACK_DATA.fullStaples : [];
            let zeroMicroEntries = 0;
            let totalMicroKeys = 0;
            for (const f of rawFull) {
                const vals = Object.values((f && f.micros) || {});
                totalMicroKeys += vals.length;
                if (vals.some(v => v === 0)) zeroMicroEntries += 1;
            }
            const bytes = hasGlobal ? JSON.stringify(MACROFLOW_FALLBACK_DATA).length : -1;
            const hasDupInitial = hasGlobal && Array.isArray(MACROFLOW_FALLBACK_DATA.initialStaples) && MACROFLOW_FALLBACK_DATA.initialStaples.length === 44;
            return {
                fullLen,
                rawFullLen: rawFull.length,
                hasGlobal: Boolean(hasGlobal),
                bytes,
                hasDupInitial,
                zeroMicroEntries,
                avgMicroKeys: rawFull.length > 0 ? totalMicroKeys / rawFull.length : 0
            };
        })()
    `));

    assert.equal(stats.hasGlobal, true, 'Expected MACROFLOW_FALLBACK_DATA in bundle');
    assert.equal(stats.rawFullLen, stats.fullLen, 'MACROFLOW_FALLBACK_DATA.fullStaples length mismatch');
    assert.equal(stats.hasDupInitial, false, 'MACROFLOW_FALLBACK_DATA must derive initialStaples from fullStaples.slice(0, 44) instead of duplicating 44 records');
    assert.equal(stats.zeroMicroEntries, 0, `MACROFLOW_FALLBACK_DATA must strip zero-valued micros entries (found ${stats.zeroMicroEntries} unstripped foods)`);
    assert.ok(
        stats.avgMicroKeys > 0 && stats.avgMicroKeys < 20,
        `Expected compact average micro keys < 20 (vs 26 uncompacted), got ${stats.avgMicroKeys.toFixed(2)}`
    );
    const maxExpectedBytes = 600 * stats.fullLen + 40000;
    assert.ok(
        stats.bytes <= maxExpectedBytes,
        `MACROFLOW_FALLBACK_DATA (${stats.bytes} B for ${stats.fullLen} foods = ${(stats.bytes / stats.fullLen).toFixed(1)} B/food) exceeds compact budget (${maxExpectedBytes} B)`
    );
});

test('[T2-F07-03] Full end-to-end user session under strict CSP (WASM completely disabled)', () => {
    const fbApp = bootApp({ mode: 'fallback', setupStaples: true });
    assert.equal(fbApp.isWasmActive(), false);

    const unified = plain(fbApp.run('searchLocalUnified("paneer")'));
    assert.ok(unified.foods.length >= 1, 'Fallback searchLocalUnified("paneer") returned no foods');

    const parsed = parseNaturalMeal(fbApp, '200g chicken breast, 1 katori dal', []);
    assert.equal(parsed.items.length, 2);
    assert.ok(parsed.items.every(i => i.matched && i.food));

    const scaled = plain(fbApp.run(`rustWasm.scaleFoodPortion(${JSON.stringify(unified.foods[0])}, 150)`));
    assert.ok(scaled.calories > 0);

    const fillers = plain(fbApp.run('rustWasm.suggestMacroFillers({ remCalories: 450, remProtein: 40, remCarbs: 40, remFats: 12 })'));
    assert.ok(Array.isArray(fillers.suggestions) && fillers.suggestions.length >= 1);

    fbApp.run(`logFood(${JSON.stringify(scaled)}, 'lunch', { silent: true })`);
    const lunch = plain(fbApp.run('appState.dailyLogs[appState.currentDate].meals.lunch'));
    assert.equal(lunch.length, 1);
    assert.equal(Object.keys(lunch[0].micros || {}).length, 26);
});

test('[T2-F07-04] Fallback searchStaplesByCuisine edge cases match WASM', () => {
    const fbApp = bootApp({ mode: 'fallback' });
    assert.deepEqual(searchStaplesByCuisine(fbApp, '', 'Martian', 25), []);
    assert.equal(searchStaplesByCuisine(fbApp, '', 'Global Staple', 5).length, 5);
    assert.ok(searchStaplesByCuisine(fbApp, '', 'Indian', 9999).length <= 2000);

    const allChicken = searchStaplesByCuisine(fbApp, 'chicken', 'all', 25);
    const baseChicken = searchStaples(fbApp, 'chicken', 25);
    assert.deepEqual(allChicken.slice(0, 5).map(f => f.name), baseChicken.slice(0, 5).map(f => f.name));

    const lowerIndian = searchStaplesByCuisine(fbApp, '', 'indian', 50);
    assert.ok(lowerIndian.length >= 4 && lowerIndian.every(f => f.region === 'Indian'));
});

test('[T2-F07-05] Pure-JS fallback search latency check (< 50 ms/query avg across 50 queries)', () => {
    const fbApp = bootApp({ mode: 'fallback' });
    const queries = ['chicken', 'chiken breast', 'phở', 'döner', 'paneer', 'masala dosa', 'ramen', 'taco', 'dim sum', 'qxzwvut'];
    const fn = fbApp.run('(q, lim) => rustWasm.searchStaples(q, lim)');
    fn('chicken', 25); // warmup
    const t0 = performance.now();
    for (let i = 0; i < 50; i++) {
        fn(queries[i % queries.length], 25);
    }
    const avgMs = (performance.now() - t0) / 50;
    assert.ok(avgMs < 50.0, `Fallback searchStaples avg=${avgMs.toFixed(2)}ms exceeded 50ms budget`);
});

test('[T2-F07-06] Fallback foodIcon tone CSS validity across 100% of staples', () => {
    const fbApp = bootApp({ mode: 'fallback' });
    const cssTones = extractCssIconTones(readStylesCss());
    const full = fullStapleFoods(fbApp);
    const bad = [];
    for (const item of full) {
        const tuple = plain(fbApp.run(`rustWasm.foodIcon(${JSON.stringify(item)})`));
        if (!Array.isArray(tuple) || !cssTones.has(String(tuple[1]).toLowerCase())) {
            bad.push(`${item.name}: ${JSON.stringify(tuple)}`);
        }
    }
    assert.equal(bad.length, 0, `Fallback unstyled icon tones (${bad.length}): ${bad.slice(0, 8).join('; ')}`);
});

// ============================================================================
// F8 Edge/Boundary Tests (6 Tier 2 tests)
// ============================================================================

test('[T2-F08-01] WASM vs Fallback full-dataset item-by-item equality audit', () => {
    const wasmFull = fullStapleFoods(bootApp({ mode: 'wasm' }));
    const fbFull = fullStapleFoods(bootApp({ mode: 'fallback' }));
    assert.equal(fbFull.length, wasmFull.length, `Dataset length mismatch: fb=${fbFull.length} vs wasm=${wasmFull.length}`);

    const fields = ['name', 'calories', 'protein', 'carbs', 'fats', 'fiber', 'sugar', 'addedSugar', 'saturatedFat', 'netCarbs', 'servingSize', 'servingUnit', 'servingQuantity', 'servingLabel', 'type', 'store', 'region', 'cuisine'];
    for (let i = 0; i < wasmFull.length; i++) {
        const w = wasmFull[i];
        const b = fbFull[i];
        for (const f of fields) {
            assert.deepEqual(b[f] ?? '', w[f] ?? '', `Item ${i} ("${w.name}") field "${f}" diverged`);
        }
        for (const mk of CANONICAL_MICRO_KEYS) {
            assert.ok(
                Math.abs(Number(b.micros[mk]) - Number(w.micros[mk])) <= 1e-6,
                `Item "${w.name}".micros.${mk} diverged: fb=${b.micros[mk]} vs wasm=${w.micros[mk]}`
            );
        }
    }
});

test('[T2-F08-02] Portion builder & defaultPortionFood scaling health across 100% of catalog', () => {
    const app = bootApp({ mode: 'wasm' });
    assertWasmMethod(app, 'buildPortionOptions', 'F8 portion health');
    assertWasmMethod(app, 'defaultPortionFood', 'F8 portion health');

    const issues = plain(app.run(`
        (function() {
            const full = rustWasm.fullStapleFoods();
            const bad = [];
            for (const f of full) {
                const opts = rustWasm.buildPortionOptions(f);
                if (!Array.isArray(opts) || opts.length < 1) {
                    bad.push(f.name + ': empty portion options');
                    continue;
                }
                const def = rustWasm.defaultPortionFood(f);
                if (!def || !Number.isFinite(def.calories) || def.calories < 0 || !(def.servingSize > 0)) {
                    bad.push(f.name + ': invalid defaultPortionFood');
                    continue;
                }
                if (Number(def.fiber || 0) > Number(def.carbs || 0) + 0.25) {
                    bad.push(f.name + ': scaled fiber > carbs');
                }
                if (Number(def.saturatedFat || 0) > Number(def.fats || 0) + 0.25) {
                    bad.push(f.name + ': scaled satFat > fats');
                }
                if (bad.length >= 10) break;
            }
            return bad;
        })()
    `));

    assert.equal(issues.length, 0, `Portion builder issues: ${issues.join('; ')}`);
});

test('[T2-F08-03] High-fiber IFCT available-carb double-subtraction canary (fiber >= 8g foods)', () => {
    const app = bootApp({ mode: 'wasm' });
    const full = fullStapleFoods(app);
    const highFiber = full.filter(f => f.type !== 'Supplement' && Number(f.fiber || 0) >= 8.0);
    assert.ok(highFiber.length >= 10, `Expected >= 10 high-fiber (>=8g) foods, got ${highFiber.length}`);

    for (const f of highFiber) {
        assertTotalCarbs(f, 'high-fiber-canary');
        assertDualAtwater(f, 'high-fiber-canary');
    }
});

test('[T2-F08-04] Solid vs liquid servingUnit consistency check across catalog', () => {
    const app = bootApp({ mode: 'wasm' });
    const full = fullStapleFoods(app);
    const solidTypes = new Set(['Meat', 'Seafood', 'Grain', 'Legume', 'Nuts/Seeds', 'Vegetable', 'Fruit', 'Snack', 'Sweet']);
    const liquidSolidTypeExceptionRe = /\b(?:juice|soup|broth|gazpacho|salmorejo|water|milk)\b/i;
    const pourableDrinkRe = /chai|lassi|chaas|buttermilk|coffee|horchata|boba|bubble\s*tea|ayran|yerba\s*mate|iced\s*tea|flat\s*white|shikanji|nimbu\s*pani|matcha\s*latte/i;

    const bad = [];
    for (const f of full) {
        if (solidTypes.has(f.type) && !liquidSolidTypeExceptionRe.test(f.name) && f.servingUnit !== 'g') {
            bad.push(`${f.name} (${f.type}) has unit="${f.servingUnit}" instead of "g"`);
        }
        if (f.type === 'Beverage' && pourableDrinkRe.test(f.name) && f.servingUnit !== 'ml') {
            bad.push(`${f.name} (Beverage) has unit="${f.servingUnit}" instead of "ml"`);
        }
    }
    assert.equal(bad.length, 0, `Solid/liquid servingUnit inconsistencies: ${bad.slice(0, 10).join('; ')}`);
});

test('[T2-F08-05] String whitespace & control-character hygiene across all metadata fields', () => {
    const app = bootApp({ mode: 'wasm' });
    const full = fullStapleFoods(app);
    const bad = [];

    const checkStr = (foodName, field, val) => {
        if (val === undefined || val === null) return;
        const s = String(val);
        if (s !== s.trim() || /[\t\r\n]/.test(s) || /  /.test(s)) {
            bad.push(`${foodName}.${field}=${JSON.stringify(s)}`);
        }
    };

    for (const f of full) {
        checkStr(f.name, 'name', f.name);
        checkStr(f.name, 'servingLabel', f.servingLabel);
        checkStr(f.name, 'store', f.store);
        checkStr(f.name, 'cuisine', f.cuisine);
        checkStr(f.name, 'region', f.region);
        if (Array.isArray(f.aliases)) {
            f.aliases.forEach((a, idx) => checkStr(f.name, `aliases[${idx}]`, a));
        }
        if (bad.length >= 10) break;
    }

    assert.equal(bad.length, 0, `Metadata whitespace/control-char hygiene failures: ${bad.join('; ')}`);
});

test('[T2-F08-06] Compiled raw WASM binary self-test suite passes (wasm_run_self_tests === 1)', async () => {
    const instance = await loadRawWasmInstance();
    assert.equal(typeof instance.exports.wasm_run_self_tests, 'function', 'Missing wasm_run_self_tests export');
    assert.equal(instance.exports.wasm_run_self_tests(), 1, 'Raw WASM wasm_run_self_tests() failed');

    const app = bootApp({ mode: 'wasm' });
    assert.equal(app.run('rustWasm.runSelfTests()'), true, 'rustWasm.runSelfTests() failed');
});
