'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { performance } = require('node:perf_hooks');
const { app } = require('./harness.cjs');

const ROOT = path.resolve(__dirname, '..');
const APP_JS_PATH = path.join(ROOT, 'dist', 'app.js');

const plain = x => JSON.parse(JSON.stringify(x));
const json = x => JSON.stringify(x);

// ============================================================================
// MacroFlow v3.61.0 Worldwide Food Expansion (+265 -> 2,000 Built-In Staples)
// Verifies scientific calorie/macro/Atwater accuracy, 100% Rust WASM ===
// Strict-CSP parity, RDA-cosine uniqueness (< 0.992), Dark Chocolate Advisor
// Lock across all 4 RDA profiles, Smart Grocery 0-"other", global cuisine
// recall, Offline NLP parity, basic staple #1 ranking locks, warm search
// speed < 1.0 ms/query, and dist/app.js <= 2,900,000 B.
// ============================================================================

test('v3.61.0 Global Food Expansion: 265 new curated world foods (1735..2000) pass scientific accuracy, WASM===Strict-CSP parity, RDA-cosine < 0.992, 4-profile Advisor Lock & Smart Grocery 0-"other"', () => {
    const a = app();
    a.run('var __fb = createMacroFlowJsFallback();');

    const wFull = plain(a.run('rustWasm.fullStapleFoods()'));
    const fFull = plain(a.run('__fb.fullStapleFoods()'));
    assert.equal(wFull.length, 2000);
    assert.equal(fFull.length, 2000);

    // Baseline 0..1735 stays intact and 1735..2000 contains exactly 265 new dishes
    assert.equal(wFull[0].name, 'Apple, Gala (Raw, with skin)');
    assert.equal(wFull[1729].name, 'Black Tea (Plain, Unsweetened)');
    assert.equal(wFull[1734].name, 'Water (Plain, Drinking)');

    const v361New = wFull.slice(1735, 2000);
    assert.equal(v361New.length, 265);

    const regions = new Map();
    const cuisines = new Set();
    const macroFields = ['protein', 'carbs', 'fats', 'fiber', 'sugar', 'addedSugar', 'saturatedFat'];

    for (let i = 1735; i < 2000; i++) {
        const wf = wFull[i];
        const ff = fFull[i];

        // 100% JSON parity between compiled Rust WASM and Strict-CSP JS fallback
        assert.equal(
            JSON.stringify(ff),
            JSON.stringify(wf),
            `WASM vs Strict-CSP JSON mismatch at index ${i} (${wf.name})`
        );

        // Zero NDB provenance leakage into brand subtitle
        assert.equal(
            a.run(`getDisplayBrand(${json(wf)})`),
            '',
            `NDB store leaked into brand subtitle on '${wf.name}' (store=${wf.store})`
        );

        regions.set(wf.region, (regions.get(wf.region) || 0) + 1);
        cuisines.add(wf.cuisine);

        // Exact 1-decimal macros & physical mass/sub-macro bounds
        for (const k of macroFields) {
            assert.ok(
                Number.isFinite(wf[k]) && wf[k] >= 0,
                `Invalid macro ${k}=${wf[k]} on '${wf.name}'`
            );
            assert.ok(
                Math.abs(Math.round(wf[k] * 10) / 10 - wf[k]) < 1e-9,
                `Macro ${k}=${wf[k]} has >1 decimal on '${wf.name}'`
            );
        }
        assert.ok(wf.protein + wf.carbs + wf.fats <= 100.0 + 1e-9, `P+C+F > 100g on '${wf.name}'`);
        assert.ok(wf.fiber <= wf.carbs + 1e-9, `Fiber > carbs on '${wf.name}'`);
        assert.ok(wf.sugar <= wf.carbs + 1e-9, `Sugar > carbs on '${wf.name}'`);
        assert.ok(wf.addedSugar <= wf.sugar + 1e-9, `AddedSugar > sugar on '${wf.name}'`);
        assert.ok(wf.saturatedFat <= wf.fats + 1e-9, `SatFat > fats on '${wf.name}'`);

        // Tight fiber-adjusted Atwater accuracy (<= 1 kcal drift) AND standard Atwater sanity
        const eFib = 4 * wf.protein + 4 * (wf.carbs - wf.fiber) + 2 * wf.fiber + 9 * wf.fats;
        const eStd = 4 * wf.protein + 4 * wf.carbs + 9 * wf.fats;
        assert.ok(
            Math.abs(wf.calories - eFib) <= 1.0,
            `Fiber-adjusted Atwater drift on '${wf.name}': cal=${wf.calories}, E_fib=${eFib.toFixed(2)}`
        );
        assert.ok(
            Math.abs(wf.calories - eStd) <= Math.max(18.0, 0.14 * wf.calories),
            `Standard Atwater drift on '${wf.name}': cal=${wf.calories}, E_std=${eStd.toFixed(1)}`
        );

        // Realistic household serving
        assert.ok(wf.servingUnit === 'g' || wf.servingUnit === 'ml', `Invalid unit on '${wf.name}'`);
        assert.ok(
            wf.servingQuantity >= 15 && wf.servingQuantity <= 450,
            `Out-of-range servingQuantity=${wf.servingQuantity} on '${wf.name}'`
        );
        assert.ok(
            typeof wf.servingLabel === 'string' && wf.servingLabel.trim().length > 0,
            `Empty servingLabel on '${wf.name}'`
        );

        // At least 10 biologically verified non-zero micronutrients
        const nonzeroMicros = Object.values(wf.micros || {}).filter(v => typeof v === 'number' && v > 0).length;
        assert.ok(nonzeroMicros >= 10, `Expected >= 10 non-zero micros on '${wf.name}', got ${nonzeroMicros}`);

        // Portion scaling & foodIcon WASM === Strict-CSP parity
        const wDef = plain(a.run(`rustWasm.defaultPortionFood(${json(wf)})`));
        const fDef = plain(a.run(`__fb.defaultPortionFood(${json(wf)})`));
        assert.deepEqual(fDef, wDef, `defaultPortionFood diverged on '${wf.name}'`);

        const wOpts = plain(a.run(`rustWasm.buildPortionOptions(${json(wf)})`));
        const fOpts = plain(a.run(`__fb.buildPortionOptions(${json(wf)})`));
        assert.deepEqual(fOpts, wOpts, `buildPortionOptions diverged on '${wf.name}'`);

        const wScaled = plain(a.run(`rustWasm.scaleFoodPortion(${json(wf)}, 1.5, ${json(wf.servingQuantity)}, ${json(wf.servingLabel)})`));
        const fScaled = plain(a.run(`__fb.scaleFoodPortion(${json(wf)}, 1.5, ${json(wf.servingQuantity)}, ${json(wf.servingLabel)})`));
        assert.deepEqual(fScaled, wScaled, `scaleFoodPortion diverged on '${wf.name}'`);

        assert.deepEqual(
            plain(a.run(`__fb.foodIcon(${json(wf)})`)),
            plain(a.run(`rustWasm.foodIcon(${json(wf)})`)),
            `foodIcon diverged on '${wf.name}'`
        );
    }

    // All 8 international regions & 50+ distinct cuisines represented
    for (const [reg, minCount] of [
        ['European', 60],
        ['East Asian', 35],
        ['Southeast Asian', 35],
        ['Middle Eastern', 25],
        ['African', 28],
        ['Latin American & Caribbean', 35],
        ['South Asian', 18],
        ['North American & Oceanian', 12]
    ]) {
        assert.ok(
            (regions.get(reg) || 0) >= minCount,
            `Expected >= ${minCount} new foods in ${reg}, got ${regions.get(reg) || 0}`
        );
    }
    assert.ok(cuisines.size >= 50, `Expected >= 50 global cuisines in v3.61.0, got ${cuisines.size}`);

    // Smart Grocery 0 / 2,000 staples in "other" (including veal Ossobuco -> protein)
    const otherStaples = wFull.filter(f => a.run(`categorizeGroceryFood(${json(f)})`) === 'other').map(f => f.name);
    assert.deepEqual(otherStaples, [], `Smart Grocery "other" tail must be empty: ${otherStaples.join(', ')}`);
    const ossobuco = v361New.find(f => f.name.startsWith('Ossobuco alla Milanese'));
    assert.equal(a.run(`categorizeGroceryFood(${json(ossobuco)})`), 'protein');

    // RDA-normalized pairwise cosine uniqueness < 0.992 across ALL 265 new x ALL 2,000 staples
    const rda = plain(a.run('rustWasm.rdaProfiles().male_19_50'));
    const microKeys = Object.keys(rda).sort();
    const isExempt = f =>
        f.type === 'Supplement' ||
        (f.type === 'Fats/Oils' && f.fats >= 95.0) ||
        (f.carbs >= 95.0 && f.sugar >= 90.0 && f.fiber < 1.0) ||
        (f.type === 'Beverage' && f.calories <= 10);

    const vecs = [];
    for (let i = 0; i < wFull.length; i++) {
        const f = wFull[i];
        if (isExempt(f)) continue;
        const v = microKeys.map(k => (f.micros[k] || 0) / (rda[k] || 1));
        const n = Math.sqrt(v.reduce((s, x) => s + x * x, 0));
        if (n > 0) vecs.push({ idx: i, name: f.name, v, n });
    }
    let maxCos = 0;
    for (let i = 0; i < vecs.length; i++) {
        if (vecs[i].idx < 1735) continue;
        for (let j = 0; j < vecs.length; j++) {
            if (i === j || (vecs[j].idx >= 1735 && j < i)) continue;
            let dot = 0;
            for (let k = 0; k < microKeys.length; k++) dot += vecs[i].v[k] * vecs[j].v[k];
            const cos = dot / (vecs[i].n * vecs[j].n);
            if (cos > maxCos) maxCos = cos;
            assert.ok(cos < 0.992, `Cosine ${cos.toFixed(5)} >= 0.992 between '${vecs[i].name}' and '${vecs[j].name}'`);
        }
    }
    assert.ok(maxCos < 0.990, `Expected max cosine < 0.990, got ${maxCos.toFixed(5)}`);

    // Dark Chocolate Iron #2 & Copper #3 Advisor Lock preserved across ALL 4 RDA profiles
    for (const profile of ['male_19_50', 'female_19_50', 'male_51_plus', 'female_51_plus']) {
        const targets = plain(a.run(`rustWasm.rdaProfiles()[${json(profile)}]`));
        const ironIn = { ...targets, iron: 0 };
        const ironAdv = plain(a.run(`rustWasm.micronutrientGapAdvice({ avgIntakes: ${json(ironIn)}, targets: ${json(targets)} })`));
        const ironGap = ironAdv.gaps.find(g => g.id === 'iron');
        assert.equal(ironGap.topFoods[1].food.name, 'Dark Chocolate (70% Cacao)', `${profile} Iron #2 drifted`);

        const copIn = { ...targets, copper: 0 };
        const copAdv = plain(a.run(`rustWasm.micronutrientGapAdvice({ avgIntakes: ${json(copIn)}, targets: ${json(targets)} })`));
        const copGap = copAdv.gaps.find(g => g.id === 'copper');
        assert.equal(copGap.topFoods[2].food.name, 'Dark Chocolate (70% Cacao)', `${profile} Copper #3 drifted`);
    }

    // Bundle ceiling lock <= 2,900,000 B
    const bundleBytes = fs.statSync(APP_JS_PATH).size;
    assert.ok(bundleBytes <= 2_900_000, `dist/app.js ${bundleBytes} B exceeds 2,900,000 B lock`);
});

test('v3.61.0 Global Recall, Offline NLP, Cuisine Browse, Basic Staple Locks & < 1.0 ms Warm Search across 2,000 staples', () => {
    const a = app();
    a.run('var __fb = createMacroFlowJsFallback();');

    // Iconic newly added dishes across every continent rank #1 in BOTH Rust WASM and Strict-CSP fallback
    const worldProbes = [
        ['francesinha', /Francesinha/i],
        ['caldo verde', /Caldo Verde/i],
        ['kanelbulle', /Kanelbulle/i],
        ['lohikeitto', /Lohikeitto/i],
        ['loukoumades', /Loukoumades/i],
        ['pulpo a la gallega', /Pulpo a la Gallega/i],
        ['bitterballen', /Bitterballen/i],
        ['moules frites', /Moules-Frites/i],
        ['sauerbraten', /Sauerbraten/i],
        ['cevapi', /Cevapi/i],
        ['khinkali', /Khinkali/i],
        ['ossobuco', /Ossobuco/i],
        ['oyster omelette', /Oyster Omelette/i],
        ['three cup chicken', /Three Cup Chicken/i],
        ['chicken karaage', /Chicken Karaage/i],
        ['chirashi don', /Chirashi Don/i],
        ['kimchi fried rice', /Kimchi Fried Rice/i],
        ['samgyetang', /Samgyetang/i],
        ['jianbing', /Jianbing/i],
        ['roujiamo', /Roujiamo/i],
        ['mohinga', /Mohinga/i],
        ['fish amok', /Fish Amok/i],
        ['nasi kandar', /Nasi Kandar/i],
        ['teh tarik', /Teh Tarik/i],
        ['popiah', /Popiah/i],
        ['sate lilit', /Sate Lilit/i],
        ['bulalo', /Bulalo/i],
        ['khao soi', /Khao Soi/i],
        ['uzbek plov', /Uzbek Plov/i],
        ['gozleme', /Gozleme/i],
        ['kuku sabzi', /Kuku Sabzi/i],
        ['muhammara', /Muhammara/i],
        ['puff puff', /Puff Puff/i],
        ['msemen', /Msemen/i],
        ['tunisian brik', /Tunisian Brik/i],
        ['somali suqaar', /Somali Suqaar/i],
        ['melktert', /Melktert/i],
        ['bobo de camarao', /Bobo de Camarao/i],
        ['pique macho', /Pique Macho/i],
        ['cochinita pibil', /Cochinita Pibil/i],
        ['guatemalan pepian', /Guatemalan Pepian/i],
        ['shinwari chicken karahi', /Shinwari Chicken Karahi/i],
        ['bhapa pitha', /Bhapa Pitha/i],
        ['kiribath', /Kiribath/i],
        ['jhol momo', /Jhol Momo/i],
        ['green lipped mussels', /Green-Lipped Mussels/i],
        ['maori hangi', /Maori Hangi/i],
        ['peameal bacon sandwich', /Peameal Bacon Sandwich/i],
        ['lobster bisque', /Lobster Bisque/i]
    ];

    a.run("rustWasm.searchStaples('rice', 5)"); // warm index
    for (const [q, rx] of worldProbes) {
        const wRes = plain(a.run(`rustWasm.searchStaples(${json(q)}, 5)`));
        const fRes = plain(a.run(`__fb.searchStaples(${json(q)}, 5)`));
        assert.ok(wRes.length > 0 && rx.test(wRes[0].name), `WASM top hit for '${q}' was '${wRes[0]?.name}'`);
        assert.equal(fRes[0]?.name, wRes[0]?.name, `Strict-CSP top hit mismatch for '${q}'`);
    }

    // Specific newly boosted cuisines return rich collections via searchStaplesByCuisine
    for (const [cuisine, minItems] of [
        ['Portuguese', 10],
        ['Nordic', 12],
        ['Greek', 14],
        ['Spanish', 14],
        ['Peruvian', 10],
        ['Taiwanese', 12],
        ['West African', 20],
        ['North African', 15]
    ]) {
        const wCui = plain(a.run(`rustWasm.searchStaplesByCuisine('', ${json(cuisine)}, 60)`));
        const fCui = plain(a.run(`__fb.searchStaplesByCuisine('', ${json(cuisine)}, 60)`));
        assert.ok(wCui.length >= minItems, `Expected >= ${minItems} items for cuisine '${cuisine}', got ${wCui.length}`);
        assert.equal(fCui.length, wCui.length, `Strict-CSP cuisine count mismatch for '${cuisine}'`);
    }

    // Offline NLP parses multi-culture meals accurately in BOTH WASM & Strict-CSP fallback
    const nlpQuery = '1 bowl caldo verde, 1 kanelbulle, and 1 cup teh tarik';
    const wNlp = plain(a.run(`rustWasm.parseNaturalMeal(${json(nlpQuery)})`));
    const fNlp = plain(a.run(`__fb.parseNaturalMeal(${json(nlpQuery)})`));
    assert.equal(wNlp.items.length, 3, `Expected 3 parsed global meal items, got ${wNlp.items.length}`);
    assert.ok(wNlp.items.every(x => x.matched === true), 'All 3 global meal items must match');
    assert.match(wNlp.items[0].food.name, /Caldo Verde/i);
    assert.match(wNlp.items[1].food.name, /Kanelbulle/i);
    assert.match(wNlp.items[2].food.name, /Teh Tarik/i);
    assert.deepEqual(
        fNlp.items.map(x => [x.food.name, x.amount, x.food.calories]),
        wNlp.items.map(x => [x.food.name, x.amount, x.food.calories]),
        'WASM vs Strict-CSP Offline NLP diverged on global meal'
    );

    // Basic everyday staples still dominate top results (zero ranking regression!)
    for (const [q, rx] of [
        ['rice', /White Rice|Jasmine Rice|Basmati Rice/i],
        ['tea', /Black Tea|Green Tea|Milk Tea/i],
        ['water', /Water \(Plain/i],
        ['egg', /Egg/i],
        ['milk', /Milk/i]
    ]) {
        const res = plain(a.run(`rustWasm.searchStaples(${json(q)}, 5)`));
        assert.ok(res.length > 0 && rx.test(res[0].name), `Basic staple regression for '${q}': got '${res[0]?.name}'`);
    }

    // Warm core staple search speed < 1.0 ms/query across all 2,000 staples
    const qsJson = json(worldProbes.slice(0, 20).map(p => p[0]));
    const t0 = performance.now();
    a.run(`(() => {
        const qs = ${qsJson};
        for (let r = 0; r < 10; r++) {
            for (let i = 0; i < qs.length; i++) rustWasm.searchStaples(qs[i], 10);
        }
    })()`);
    const msPerQ = (performance.now() - t0) / (20 * 10);
    assert.ok(msPerQ < 1.0, `Warm search across 2,000 staples too slow: ${msPerQ.toFixed(3)} ms/query`);
});
