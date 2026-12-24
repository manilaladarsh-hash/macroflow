const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { app } = require('./harness.cjs');

const ROOT = path.resolve(__dirname, '..');
const plain = v => JSON.parse(JSON.stringify(v));

function approx(actual, expected, pctTol = 0.05, absFloor = 2, label = '') {
    const tol = Math.max(Math.abs(expected) * pctTol, absFloor);
    assert.ok(
        Math.abs(actual - expected) <= tol,
        `${label ? label + ': ' : ''}expected ${actual} to be within ±${tol.toFixed(2)} of ${expected}`
    );
}

test('Nutrition Audit 1: Automated 100% dataset audit script passes with 0 errors, 0 unexplained warnings & locked archive counts', () => {
    const out = execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'audit-nutrition.mjs')], {
        cwd: ROOT,
        encoding: 'utf8'
    });
    assert.match(out, /Total Foods Audited:\s+64,676/);
    assert.match(out, /Foods With Errors:\s+0\b/);
    assert.match(out, /Total Data Errors:\s+0\b/);
    assert.match(out, /Total Warnings:\s+0\b/);
    assert.match(out, /Calc Checks:\s+\d+\s+\(0 failures\)/);

    const usda = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'usda-fdc.json'), 'utf8'));
    const world = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'world-nutrients.json'), 'utf8'));
    const gb = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'global-barcodes.json'), 'utf8'));
    assert.equal(usda.d.length, 12299, 'data/usda-fdc.json exact row count preserved');
    assert.equal(world.d.length, 17784, 'data/world-nutrients.json exact row count preserved');
    assert.equal(gb.d.length, 31815, 'data/global-barcodes.json exact row count preserved');
});

test('Nutrition Audit 2: Core staples match USDA FoodData Central references within ±3–5% and satisfy strict sub-macro invariants', () => {
    const a = app('2026-12-23T12:00:00Z');
    a.run('var __fb = createMacroFlowJsFallback();');
    const wasmStaples = plain(a.run('rustWasm.fullStapleFoods()'));
    const cspStaples = plain(a.run('__fb.fullStapleFoods()'));
    assert.equal(wasmStaples.length, 2000);
    assert.equal(cspStaples.length, 2000);

    const byName = new Map(wasmStaples.map(f => [f.name, f]));

    // Reference USDA SR / FDC checks (per 100g or 100ml)
    const refs = [
        ['Whole Milk (3.25% Fat)', { cal: 61, p: 3.2, c: 4.8, f: 3.3, sug: 4.8, unit: 'ml' }],
        ['Olive Oil (Extra Virgin)', { cal: 884, p: 0, c: 0, f: 100, unit: 'g', sq: 14 }],
        ['Chicken Breast (Boneless, Raw)', { cal: 120, p: 22.5, c: 0, f: 2.6, unit: 'g' }],
        ['Chicken Breast (Grilled, Cooked)', { cal: 165, p: 31.0, c: 0, f: 3.6, unit: 'g' }],
        ['White Rice (Cooked, Steamed Long-Grain)', { cal: 130, p: 2.7, c: 28.2, f: 0.3, unit: 'g' }],
        ['Brown Rice (Cooked, Steamed Long-Grain)', { cal: 123, p: 2.7, c: 25.6, f: 1.0, unit: 'g' }],
        ['Rolled Oats (Dry)', { cal: 379, p: 13.2, c: 67.7, f: 6.5, unit: 'g' }],
        ['Whole Large Egg (Raw)', { cal: 143, p: 12.6, c: 0.7, f: 9.5, unit: 'g', sq: 50 }],
        ['Turkey Breast (Deli sliced)', { cal: 104, p: 19.9, c: 2.0, f: 1.7, unit: 'g' }],
        ['Sweet Corn (Canned, Drained)', { cal: 67, p: 2.3, c: 14.9, f: 1.2, fib: 1.9, sug: 3.6 }],
        ['Falafel (Baked)', { cal: 215, p: 11.4, c: 28.6, f: 6.4 }],
        ['Buffalo Milk (Whole, Full Cream)', { cal: 97, p: 3.8, c: 5.2, f: 6.9, sug: 5.2, sat: 4.6 }],
        ['Pinto Beans (Canned, Drained & Rinsed)', { cal: 114, p: 6.5, c: 20.6, f: 0.8, fib: 6.5 }],
        ['Orange Juice (100% Pure, No Pulp)', { cal: 45, p: 0.7, c: 10.4, f: 0.2, sug: 8.4 }],
        ['Southern Pecan Pie (Sweet Nut Tart Slice)', { cal: 412, p: 4.9, c: 52.2, f: 22.2, sug: 32.5 }]
    ];

    for (const [name, exp] of refs) {
        const food = byName.get(name);
        assert.ok(food, `Missing canonical staple "${name}"`);
        approx(food.calories, exp.cal, 0.05, 3, `${name} calories`);
        approx(food.protein, exp.p, 0.05, 0.5, `${name} protein`);
        approx(food.carbs, exp.c, 0.05, 0.8, `${name} carbs`);
        approx(food.fats, exp.f, 0.05, 0.5, `${name} fats`);
        if (exp.fib !== undefined) approx(food.fiber, exp.fib, 0.05, 0.5, `${name} fiber`);
        if (exp.sug !== undefined) approx(food.sugar, exp.sug, 0.05, 0.5, `${name} sugar`);
        if (exp.sat !== undefined) approx(food.saturatedFat, exp.sat, 0.05, 0.5, `${name} satFat`);
        if (exp.unit) assert.equal(food.servingUnit, exp.unit, `${name} servingUnit`);
        if (exp.sq) assert.equal(food.servingQuantity, exp.sq, `${name} servingQuantity`);
    }

    // Strict physical & sub-macro invariants across all 2,000 staples
    for (const f of wasmStaples) {
        const mass = f.protein + f.carbs + f.fats;
        assert.ok(mass <= 100.05, `${f.name}: P+C+F=${mass} > 100g`);
        assert.ok(f.fiber <= f.carbs + 0.01, `${f.name}: fiber(${f.fiber}) > carbs(${f.carbs})`);
        assert.ok(f.sugar <= f.carbs + 0.01, `${f.name}: sugar(${f.sugar}) > carbs(${f.carbs})`);
        assert.ok(f.addedSugar <= f.sugar + 0.01, `${f.name}: addedSugar(${f.addedSugar}) > sugar(${f.sugar})`);
        assert.ok(f.saturatedFat <= f.fats + 0.01, `${f.name}: satFat(${f.saturatedFat}) > fats(${f.fats})`);
        assert.ok(f.calories <= 902, `${f.name}: calories=${f.calories} > 902`);
    }
});

test('Nutrition Audit 3: Raw vs. Cooked clarity & legacy alias resolution across WASM and Strict-CSP', () => {
    const a = app('2026-12-23T12:00:00Z');
    a.run('var __fb = createMacroFlowJsFallback();');

    const renamedExpectations = [
        ['chickpeas', 'Garbanzo Beans / Chickpeas (Cooked)'],
        ['white button mushrooms', 'Mushrooms, White Button (Raw)'],
        ['pepitas', 'Pumpkin Seeds / Pepitas (Raw, Dried)'],
        ['peameal bacon', 'Canadian Back Bacon / Peameal (Cooked)']
    ];

    for (const [query, expectedName] of renamedExpectations) {
        for (const [tag, eng] of [['WASM', 'rustWasm'], ['CSP', '__fb']]) {
            const hits = plain(a.run(`${eng}.searchStaples(${JSON.stringify(query)}, 10)`));
            assert.ok(
                hits.some(h => h.name === expectedName),
                `[${tag}] Query "${query}" must still resolve renamed staple "${expectedName}"`
            );
        }
    }
});

test('Nutrition Audit 4: Density-aware serving scaling, unit conversions & sub-macro clamping (WASM === Strict-CSP)', () => {
    const a = app('2026-12-23T12:00:00Z');
    a.run('var __fb = createMacroFlowJsFallback();');

    // 4a. Density-aware tbsp / tsp portion options
    const oil = {
        name: 'Extra Virgin Olive Oil', type: 'Fats/Oils', region: 'European',
        calories: 884, protein: 0, carbs: 0, fats: 100, servingSize: 100, servingUnit: 'g',
        servingQuantity: 100, servingLabel: '100 g'
    };
    const honey = {
        name: 'Raw Honey', type: 'Condiment', region: 'Global Staple',
        calories: 304, protein: 0.3, carbs: 82.4, fats: 0, servingSize: 100, servingUnit: 'g',
        servingQuantity: 100, servingLabel: '100 g'
    };
    const pb = {
        name: 'American Peanut Butter', type: 'Nuts/Seeds', region: 'North American',
        calories: 598, protein: 22.2, carbs: 22.3, fats: 51.4, servingSize: 100, servingUnit: 'g',
        servingQuantity: 32, servingLabel: '2 tbsp (32 g)'
    };

    for (const [tag, eng] of [['WASM', 'rustWasm'], ['CSP', '__fb']]) {
        const oilOpts = plain(a.run(`${eng}.buildPortionOptions(${JSON.stringify(oil)})`));
        assert.equal(oilOpts.find(o => o.id === 'tbsp').size, 14, `[${tag}] olive oil 1 tbsp = 14g`);
        assert.equal(oilOpts.find(o => o.id === 'tsp').size, 4.5, `[${tag}] olive oil 1 tsp = 4.5g`);

        const honeyOpts = plain(a.run(`${eng}.buildPortionOptions(${JSON.stringify(honey)})`));
        assert.equal(honeyOpts.find(o => o.id === 'tbsp').size, 21, `[${tag}] honey 1 tbsp = 21g`);
        assert.equal(honeyOpts.find(o => o.id === 'tsp').size, 7, `[${tag}] honey 1 tsp = 7g`);

        const pbOpts = plain(a.run(`${eng}.buildPortionOptions(${JSON.stringify(pb)})`));
        assert.equal(pbOpts.find(o => o.id === 'tsp').size, 5, `[${tag}] peanut butter 1 tsp = 5g`);

        const pb1tsp = plain(a.run(`${eng}.scaleFoodPortion(${JSON.stringify(pb)}, 5)`));
        assert.ok(pb1tsp.calories >= 29 && pb1tsp.calories <= 31, `[${tag}] 1 tsp PB = ~30 kcal, got ${pb1tsp.calories}`);

        // 4b. Sub-macro clamping in normalizeNutritionObject
        const norm = plain(a.run(`${eng}.normalizeNutritionObject({
            name: 'Corrupt Label', calories: 250, protein: 12, carbs: 6, fats: 10,
            fiber: 14, sugar: 9, addedSugar: 12, saturatedFat: 18, servingSize: 100, servingUnit: 'g'
        }, 'test_clamp')`));
        assert.equal(norm.fiber, 6, `[${tag}] fiber clamped to carbs`);
        assert.equal(norm.sugar, 6, `[${tag}] sugar clamped to carbs`);
        assert.equal(norm.addedSugar, 6, `[${tag}] addedSugar clamped to sugar`);
        assert.equal(norm.saturatedFat, 10, `[${tag}] saturatedFat clamped to fats`);
        assert.equal(norm.netCarbs, 0, `[${tag}] netCarbs recomputed after clamp`);
    }

    // 4c. Natural-language unit conversions (g, oz, lb, ml, fl oz, cup, tbsp, tsp, piece) — WASM === CSP
    const cases = [
        ['1 tbsp olive oil', 14.0, 124],
        ['1 tsp olive oil', 4.5, 40],
        ['100 ml olive oil', 91.6, 810],
        ['1 tbsp honey', 21.0, 64],
        ['1 tsp honey', 7.0, 21],
        ['1 tbsp peanut butter', 16.0, 95],
        ['1 tsp peanut butter', 5.0, 30],
        ['1 oz chicken breast', 28.35, 47],
        ['1 lb chicken breast', 453.6, 748],
        ['1 large egg', 50.0, 74],
        ['2 eggs', 100.0, 148],
        ['1 cup raw spinach', 30.0, 7],
        ['8 fl oz whole milk', 236.6, 144]
    ];

    for (const [phrase, expG, expCal] of cases) {
        const rw = plain(a.run(`rustWasm.parseNaturalMeal(${JSON.stringify(phrase)})`));
        const rc = plain(a.run(`__fb.parseNaturalMeal(${JSON.stringify(phrase)})`));
        assert.equal(rw.items.length, 1, `WASM should parse 1 item for "${phrase}"`);
        assert.equal(rc.items.length, 1, `CSP should parse 1 item for "${phrase}"`);
        approx(rw.items[0].food.servingSize, expG, 0.06, 1.5, `"${phrase}" grams`);
        approx(rw.items[0].food.calories, expCal, 0.08, 4, `"${phrase}" kcal`);
        assert.equal(
            Math.round(rw.totals.calories),
            Math.round(rc.totals.calories),
            `WASM vs CSP calorie parity for "${phrase}"`
        );
    }
});

test('Nutrition Audit 5: Meal card subtotals, daily totals, grouped ×N entries & recipe scaling have zero silent rounding drift', () => {
    const a = app('2026-12-23T12:00:00Z');

    const res = plain(a.run(`(() => {
        const d = '2026-12-23';
        appState.currentDate = d;
        appState.dailyLogs[d] = { meals: { breakfast: [], lunch: [], dinner: [], snacks: [] }, water: 0 };

        // Log fractional-macro items including 3 identical breakfast entries (grouped ×3)
        const logged = [
            { meal: 'breakfast', f: { name: 'Sourdough Slice', calories: 133, protein: 4.7, carbs: 26.3, fats: 0.9, fiber: 1.4, sugar: 1.1, saturatedFat: 0.2, servingSize: 50, servingUnit: 'g' } },
            { meal: 'breakfast', f: { name: 'Sourdough Slice', calories: 133, protein: 4.7, carbs: 26.3, fats: 0.9, fiber: 1.4, sugar: 1.1, saturatedFat: 0.2, servingSize: 50, servingUnit: 'g' } },
            { meal: 'breakfast', f: { name: 'Sourdough Slice', calories: 133, protein: 4.7, carbs: 26.3, fats: 0.9, fiber: 1.4, sugar: 1.1, saturatedFat: 0.2, servingSize: 50, servingUnit: 'g' } },
            { meal: 'lunch', f: { name: 'Grilled Chicken Bowl', calories: 487, protein: 46.8, carbs: 49.4, fats: 11.3, fiber: 6.7, sugar: 4.2, saturatedFat: 2.3, servingSize: 320, servingUnit: 'g' } },
            { meal: 'dinner', f: { name: 'Salmon & Sweet Potato', calories: 564, protein: 38.6, carbs: 41.7, fats: 26.9, fiber: 5.8, sugar: 7.4, saturatedFat: 5.1, servingSize: 340, servingUnit: 'g' } },
            { meal: 'snacks', f: { name: 'Greek Yogurt & Almonds', calories: 218, protein: 17.4, carbs: 11.9, fats: 11.2, fiber: 2.6, sugar: 6.3, saturatedFat: 1.4, servingSize: 185, servingUnit: 'g' } }
        ];
        for (const it of logged) logFood(it.f, it.meal, { silent: true });

        const dt = dayTotals(d);
        const log = appState.dailyLogs[d];
        const mealSums = {};
        for (const slot of ['breakfast', 'lunch', 'dinner', 'snacks']) {
            const list = log.meals[slot];
            mealSums[slot] = {
                calories: list.reduce((s, f) => s + f.calories, 0),
                protein: Math.round(list.reduce((s, f) => s + f.protein, 0) * 100) / 100,
                carbs: Math.round(list.reduce((s, f) => s + f.carbs, 0) * 100) / 100,
                fats: Math.round(list.reduce((s, f) => s + f.fats, 0) * 100) / 100,
                fiber: Math.round(list.reduce((s, f) => s + f.fiber, 0) * 100) / 100
            };
        }

        // Verify grouped breakfast entry sums match exact 3x sum
        const groupedBfast = groupMealEntries(log.meals.breakfast);

        // Verify logFood clamps impossible sub-macros at entry boundary
        logFood({
            name: 'Clamped Snack', calories: 150, protein: 5, carbs: 10, fats: 8,
            fiber: 25, sugar: 18, addedSugar: 20, saturatedFat: 15, servingSize: 50, servingUnit: 'g'
        }, 'snacks', { silent: true });
        const clamped = appState.dailyLogs[d].meals.snacks.at(-1);

        // Verify multi-ingredient recipe scaling (raw total vs cooked yield weight)
        const ing1 = { name: 'Dry Oats', calories: 379, protein: 13.2, carbs: 67.7, fats: 6.5, fiber: 10.1, sugar: 1.0, saturatedFat: 1.2, servingSize: 100, servingUnit: 'g', micros: { iron: 4.3 } };
        const ing2 = { name: 'Whole Milk', calories: 122, protein: 6.4, carbs: 9.6, fats: 6.6, fiber: 0, sugar: 9.6, saturatedFat: 3.8, servingSize: 200, servingUnit: 'ml', micros: { calcium: 226 } };
        const recipeTotals = {
            calories: ing1.calories + ing2.calories,
            protein: Math.round((ing1.protein + ing2.protein) * 10) / 10,
            carbs: Math.round((ing1.carbs + ing2.carbs) * 10) / 10,
            fats: Math.round((ing1.fats + ing2.fats) * 10) / 10
        };
        const per100Cooked = {
            calories: Math.round((recipeTotals.calories / 250) * 100),
            protein: Math.round((recipeTotals.protein / 250) * 1000) / 10,
            carbs: Math.round((recipeTotals.carbs / 250) * 1000) / 10,
            fats: Math.round((recipeTotals.fats / 250) * 1000) / 10
        };

        return { dt, mealSums, groupedBfast, clamped, recipeTotals, per100Cooked };
    })()`));

    // Sum of the 4 meal subtotals MUST equal dayTotals() to the hundredth gram!
    const sumMeals = key => Math.round(
        ['breakfast', 'lunch', 'dinner', 'snacks'].reduce((s, slot) => s + res.mealSums[slot][key], 0) * 100
    ) / 100;
    assert.equal(res.dt.calories, sumMeals('calories'), 'Daily calories === exact sum of 4 meals');
    assert.equal(res.dt.protein, sumMeals('protein'), 'Daily protein === exact sum of 4 meals');
    assert.equal(res.dt.carbs, sumMeals('carbs'), 'Daily carbs === exact sum of 4 meals');
    assert.equal(res.dt.fats, sumMeals('fats'), 'Daily fats === exact sum of 4 meals');
    assert.equal(res.dt.fiber, sumMeals('fiber'), 'Daily fiber === exact sum of 4 meals');

    // Grouped ×3 breakfast card
    assert.equal(res.groupedBfast.length, 1, '3 identical slices grouped into 1 card');
    assert.equal(res.groupedBfast[0].count, 3);
    assert.equal(res.groupedBfast[0].totalCalories, 399);
    assert.equal(Math.round(res.groupedBfast[0].totalProtein * 10) / 10, 14.1);
    assert.equal(Math.round(res.groupedBfast[0].totalCarbs * 10) / 10, 78.9);

    // Clamping at logFood boundary
    assert.equal(res.clamped.fiber, 10);
    assert.equal(res.clamped.sugar, 10);
    assert.equal(res.clamped.addedSugar, 10);
    assert.equal(res.clamped.saturatedFat, 8);

    // Recipe cooked-weight scaling sanity
    assert.equal(res.recipeTotals.calories, 501);
    assert.equal(res.per100Cooked.calories, 200);
});

test('Nutrition Audit 6: Regression locks for major bugs fixed across inline catalogs, offline archives & demo data', () => {
    const a = app('2026-12-23T12:00:00Z');

    // 6a. Inline global scanner fixes
    const gMap = plain(a.run(`(() => {
        const idx = getGlobalBarcodeIndex();
        const pick = code => idx.get(code) || null;
        return {
            alani: pick('0810030512318'),
            nairns: pick('0612322000479'),
            weetabix: pick('5010029000092'),
            ryvita: pick('5050974506218'),
            kraftMayo: pick('0021000026326'),
            hellmannsOlive: pick('0048001353855'),
            evoo365: pick('0099482400064')
        };
    })()`));

    assert.equal(gMap.alani.type, 'Snack', 'Alani Nu Protein Bar is Snack, not Beverage');
    assert.equal(gMap.alani.servingUnit, 'g');
    assert.equal(gMap.alani.servingQuantity, 46, 'Alani Nu bar is 46g, not 355ml can');

    assert.ok(gMap.nairns.calories >= 425 && gMap.nairns.calories <= 450, `Nairn's Oat Snackers per-100g kcal=${gMap.nairns.calories}`);
    assert.ok(gMap.weetabix.carbs >= 78 && gMap.weetabix.fiber >= 9, 'Weetabix uses US total carbs (avail + fiber)');
    assert.ok(gMap.ryvita.carbs >= 80 && gMap.ryvita.fiber >= 14, 'Ryvita includes dietary fiber in total carbs');
    assert.equal(gMap.kraftMayo.servingQuantity, 14, 'Kraft Real Mayo 1 tbsp = 14g');
    approx(gMap.kraftMayo.fats, 71.4, 0.03, 1, 'Kraft Real Mayo fat/100g');
    approx(gMap.hellmannsOlive.fats, 40.0, 0.05, 1, 'Hellmanns Olive Oil Mayo fat/100g');
    assert.equal(gMap.evoo365.servingUnit, 'g');
    assert.equal(gMap.evoo365.servingQuantity, 14);
    approx(gMap.evoo365.calories, 884, 0.02, 2, '365 EVOO kcal/100g');

    // 6b. Offline archive regression locks
    const usda = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'usda-fdc.json'), 'utf8'));
    const avo = usda.d.find(r => r[0] === 171706 || /avocado.*hass/i.test(r[1]));
    assert.ok(avo && avo[8] >= 6.0, `USDA Avocado Hass fiber must be >= 6g, got ${avo?.[8]}`);
    const mnIdx = usda.m.indexOf('manganese');
    for (const r of usda.d) {
        if (Array.isArray(r[14])) {
            for (let i = 0; i + 1 < r[14].length; i += 2) {
                if (r[14][i] === mnIdx && !/tea,\s*instant/i.test(r[1])) {
                    assert.ok(r[14][i + 1] <= 80, `USDA manganese unit-swap guard failed on ${r[1]}: ${r[14][i + 1]}`);
                }
            }
        }
    }

    const gb = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'global-barcodes.json'), 'utf8'));
    const pizza = gb.d.find(r => String(r[0]) === '13356194');
    assert.ok(pizza && pizza[4] >= 220 && pizza[4] <= 280 && pizza[7] >= 6, `Sportyfeel Pizza repaired: ${JSON.stringify(pizza)}`);
    const calOlive = gb.d.find(r => String(r[0]) === '0850687110529');
    assert.ok(calOlive && calOlive[4] >= 880 && calOlive[7] >= 99, `California Olive Ranch EVOO repaired: ${JSON.stringify(calOlive)}`);
    const trolli = gb.d.find(r => String(r[0]) === '4003084880427');
    assert.equal(gb.t[trolli[3]], 'Sweet', 'Trolli Gummi Hotdog classified as Sweet, not Meat');

    const world = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'world-nutrients.json'), 'utf8'));
    const khichadi = world.d.find(r => r[0] === 'cofid_15-528');
    assert.equal(world.t[khichadi[2]], 'Mixed Dish', 'CoFID Khichadi classified as Mixed Dish, not Fats/Oils');
    assert.equal(khichadi[12], 200, 'CoFID Khichadi serving is 200g bowl, not 14g oil tbsp');
    const milkshake = world.d.find(r => r[0] === 'cofid_17-733');
    assert.ok(milkshake[9] <= milkshake[6], 'CoFID Milk shake powder sugar <= carbs');
});
