const test = require('node:test');
const assert = require('node:assert/strict');
const { app } = require('./harness.cjs');

const plain = value => JSON.parse(JSON.stringify(value));
const json = value => JSON.stringify(value);

test('v3.63 Scientific Math 1: NASEM food-only ULs, micronutrient KPI parity & exact NIST 1959 unit constants (WASM === Strict-CSP)', () => {
    const a = app('2026-12-20T12:00:00Z');
    a.run('var __fb = createMacroFlowJsFallback();');

    // 1. NASEM food-only ULs: magnesium, niacin, folate have supplement-only ULs and MUST NOT be in food upperLimits()
    for (const [label, eng] of [['wasm', 'rustWasm'], ['fallback', '__fb']]) {
        const uls = plain(a.run(`${eng}.upperLimits()`));
        assert.equal(uls.magnesium, undefined, `[${label}] magnesium UL is supplement-only (NASEM)`);
        assert.equal(uls.niacin, undefined, `[${label}] niacin UL is supplement-only (NASEM)`);
        assert.equal(uls.folate, undefined, `[${label}] folate UL is folic-acid supplement-only (NASEM)`);
        assert.equal(uls.sodium, 2300, `[${label}] sodium CDRR/UL retained`);
        assert.equal(uls.iron, 45, `[${label}] iron UL retained`);
        assert.equal(uls.zinc, 40, `[${label}] zinc UL retained`);
        assert.equal(uls.calcium, 2500, `[${label}] calcium UL retained`);
        assert.equal(uls.vitd, 100, `[${label}] vitd UL retained`);
    }
    assert.deepStrictEqual(
        plain(a.run('rustWasm.upperLimits()')),
        plain(a.run('__fb.upperLimits()')),
        'upperLimits() must match identically between WASM and Strict-CSP'
    );

    // 2. Exact NIST 1959 pound constant (1 lb = 0.45359237 kg exactly)
    const lbPerKg = a.run('LB_PER_KG');
    assert.ok(Math.abs(lbPerKg - 1 / 0.45359237) < 1e-12, `LB_PER_KG must be exact 1/0.45359237, got ${lbPerKg}`);

    // 3. male_51_plus eating 420mg dietary magnesium MUST NOT trigger a false UL alert, and KPI counts match barRows statuses
    a.run(`
        document.getElementById('rda-profile-selector').value = 'male_51_plus';
        applyRDAProfilePreset();
        const d = appState.currentDate;
        const log = ensureDayLog(d);
        log.meals.lunch = [{
            id: 'mg_food_1',
            name: 'Pumpkin Seeds + Spinach Bowl',
            calories: 520,
            protein: 24,
            carbs: 30,
            fats: 34,
            fiber: 8,
            servingSize: 100,
            servingUnit: 'g',
            micros: { magnesium: 420, niacin: 40, folate: 1100, sodium: 2600, iron: 12, zinc: 12 }
        }];
        renderMicronutrientAdvisor();
    `);
    const overText = a.document.getElementById('micro-ul-count').innerText;
    const metText = a.document.getElementById('micro-met-count').innerText;
    const lowText = a.document.getElementById('micro-low-count').innerText;
    assert.equal(Number(overText), 1, `Only sodium (2600 > 2300) should exceed UL, got over=${overText}`);
    assert.ok(Number(metText) >= 5, `Magnesium/niacin/folate/iron/zinc should count as met, got met=${metText}`);
    const barRowCounts = plain(a.run(`({
        ok: lastMicroBarRows.filter(r => r.status === 'ok').length,
        low: lastMicroBarRows.filter(r => r.status === 'low').length,
        ul: lastMicroBarRows.filter(r => r.status === 'ul').length
    })`));
    assert.equal(Number(metText), barRowCounts.ok, 'KPI met pill must equal filter-row ok count');
    assert.equal(Number(lowText), barRowCounts.low, 'KPI low pill must equal filter-row low count');
    assert.equal(Number(overText), barRowCounts.ul, 'KPI UL pill must equal filter-row ul count');
});

test('v3.63 Scientific Math 2: USDA Folate DFE, Vitamin A RAE carotenoids/IU & Energy Atwater+alcohol (WASM === Strict-CSP)', () => {
    const a = app('2026-12-20T12:00:00Z');
    a.run('var __fb = createMacroFlowJsFallback();');

    const cases = [
        // Case A: Folate DFE via 1.7 * folic acid (1186) + food folate (1187); Vit A RAE via retinol + carotenoids; Energy via kJ (1062)
        {
            description: 'Fortified Spinach Pasta',
            servingSize: 100,
            servingSizeUnit: 'g',
            foodNutrients: [
                { nutrientId: 1062, value: 1506.24 }, // 360 kcal in kJ
                { nutrientId: 1003, value: 13 },
                { nutrientId: 1005, value: 70 },
                { nutrientId: 1004, value: 2 },
                { nutrientId: 1186, value: 100 }, // folic acid -> 170 DFE
                { nutrientId: 1187, value: 45 },  // food folate -> 45 DFE -> total 215 DFE
                { nutrientId: 1105, value: 20 },  // retinol 20 ug
                { nutrientId: 1107, value: 1200 }, // beta-carotene / 12 = 100 ug RAE
                { nutrientId: 1108, value: 240 },  // alpha-carotene / 24 = 10 ug RAE
                { nutrientId: 1120, value: 240 }   // beta-cryptoxanthin / 24 = 10 ug RAE -> total 140 ug RAE
            ]
        },
        // Case B: Plant Vit A IU (1104 * 0.05) vs Animal Vit A IU (1104 * 0.3)
        {
            description: 'Raw Organic Carrots',
            servingSize: 100,
            servingSizeUnit: 'g',
            foodNutrients: [
                { nutrientId: 1008, value: 41 },
                { nutrientId: 1003, value: 0.9 },
                { nutrientId: 1005, value: 9.6 },
                { nutrientId: 1004, value: 0.2 },
                { nutrientId: 1104, value: 10000 } // plant beta-carotene IU * 0.05 = 500 ug RAE
            ]
        },
        {
            description: 'Beef Liver Pan-Fried',
            servingSize: 100,
            servingSizeUnit: 'g',
            foodNutrients: [
                { nutrientId: 1008, value: 175 },
                { nutrientId: 1003, value: 26 },
                { nutrientId: 1005, value: 5 },
                { nutrientId: 1004, value: 4.7 },
                { nutrientId: 1104, value: 10000 } // animal retinol IU * 0.3 = 3000 ug RAE
            ]
        },
        // Case C: Energy fallback includes alcohol (1018) * 7 kcal/g & labelNutrients ignored when servingSize <= 0
        {
            description: 'Dry Red Wine',
            servingSize: 0,
            servingSizeUnit: 'ml',
            labelNutrients: { calories: { value: 999 } },
            foodNutrients: [
                { nutrientId: 1003, value: 0.1 },
                { nutrientId: 1005, value: 2.6 },
                { nutrientId: 1004, value: 0 },
                { nutrientId: 1018, value: 10.6 } // 10.6g alcohol -> 74.2 kcal + 10.8 = 85 kcal
            ]
        },
        // Case D: Direct Folate DFE (1190) preferred over 1177/1186/1187; Atwater Specific (2048) preferred over 1062
        {
            description: 'Enriched Bread',
            servingSize: 100,
            servingSizeUnit: 'g',
            foodNutrients: [
                { nutrientId: 2048, value: 266 },
                { nutrientId: 1003, value: 9 },
                { nutrientId: 1005, value: 49 },
                { nutrientId: 1004, value: 3.2 },
                { nutrientId: 1190, value: 185 },
                { nutrientId: 1177, value: 110 }
            ]
        }
    ];

    for (const c of cases) {
        const w = plain(a.run(`rustWasm.normalizeUsdaNutrients(${json(c)})`));
        const fb = plain(a.run(`__fb.normalizeUsdaNutrients(${json(c)})`));
        assert.deepStrictEqual(fb, w, `USDA parity failed for ${c.description}`);
    }

    const pasta = plain(a.run(`rustWasm.normalizeUsdaNutrients(${json(cases[0])})`));
    assert.equal(pasta.calories, 360);
    assert.equal(pasta.micros.folate, 215);
    assert.equal(pasta.micros.vita, 140);

    const carrot = plain(a.run(`rustWasm.normalizeUsdaNutrients(${json(cases[1])})`));
    assert.equal(carrot.micros.vita, 500);

    const liver = plain(a.run(`rustWasm.normalizeUsdaNutrients(${json(cases[2])})`));
    assert.equal(liver.micros.vita, 3000);

    const wine = plain(a.run(`rustWasm.normalizeUsdaNutrients(${json(cases[3])})`));
    assert.equal(wine.calories, 85, `Wine calories should include 7 kcal/g alcohol (85), not bogus labelNutrients 999`);

    const bread = plain(a.run(`rustWasm.normalizeUsdaNutrients(${json(cases[4])})`));
    assert.equal(bread.calories, 266);
    assert.equal(bread.micros.folate, 185);
});

test('v3.63 Scientific Math 3: OpenFoodFacts *_value micro disambiguation, %DV guard, dense ml, EU fiber, alcohol & label check (WASM === Strict-CSP)', () => {
    const a = app('2026-12-20T12:00:00Z');
    a.run('var __fb = createMacroFlowJsFallback();');

    // 1. Real OFF API payload: calcium_100g=0.12 (grams) with calcium_value=120 & calcium_unit='mg' -> MUST be 120 mg (not 0.12 mg!)
    //    AND vitamin-c_unit='%' MUST NOT multiply by 1e6!
    const offMilk = {
        product_name: 'Whole Milk Classic',
        brands: 'Dairy Co',
        serving_size: '240 ml',
        nutriments: {
            'energy-kcal_100g': 61,
            proteins_100g: 3.2,
            carbohydrates_100g: 4.8,
            fat_100g: 3.3,
            calcium_100g: 0.12,
            calcium_value: 120,
            calcium_unit: 'mg',
            'vitamin-d_100g': 0.0000012,
            'vitamin-d_value': 1.2,
            'vitamin-d_unit': 'µg',
            'vitamin-c_100g': 15,
            'vitamin-c_value': 15,
            'vitamin-c_unit': '%',
            'folic-acid_100g': 0.00001,
            'folic-acid_value': 10,
            'folic-acid_unit': 'µg'
        }
    };
    const wMilk = plain(a.run(`rustWasm.foodFromOpenFoodFactsProduct(${json(offMilk)})`));
    const fbMilk = plain(a.run(`__fb.foodFromOpenFoodFactsProduct(${json(offMilk)})`));
    assert.deepStrictEqual(fbMilk, wMilk, 'OFF milk parity failed');
    assert.equal(wMilk.micros.calcium, 120, 'calcium_100g=0.12g with calcium_value=120 mg must decode to 120 mg');
    assert.equal(wMilk.micros.vitd, 1.2, 'vitamin-d_100g=1.2e-6g with value=1.2 µg must decode to 1.2 µg');
    assert.equal(wMilk.micros.vitc || 0, 0, 'vitamin-c in % DV must be ignored, never multiplied by 1e6');
    assert.equal(wMilk.micros.folate, 17, 'folic-acid 10 µg must scale by 1.7 DFE -> 17 µg');

    // 2. Dense liquid ml Guard A: Honey sold in ml (density ~1.40 g/ml -> 115g carbs & 426 kcal per 100 ml!)
    const offHoney = {
        product_name: 'Pure Raw Honey',
        serving_size: '15 ml',
        nutriments: {
            'energy-kcal_100g': 426,
            proteins_100g: 0.4,
            carbohydrates_100g: 115,
            sugars_100g: 115,
            fat_100g: 0
        }
    };
    const wHoney = plain(a.run(`rustWasm.foodFromOpenFoodFactsProduct(${json(offHoney)})`));
    const fbHoney = plain(a.run(`__fb.foodFromOpenFoodFactsProduct(${json(offHoney)})`));
    assert.deepStrictEqual(fbHoney, wHoney, 'OFF dense liquid honey parity failed');
    assert.ok(wHoney && wHoney.carbs === 115 && wHoney.calories === 426, 'Dense liquid honey per 100 ml must not be falsely rejected by 100g guard');

    // 3. EU available carbs + fiber preserved (carbs=10g available, fiber=42g -> total carbs = 52g, fiber = 42g!)
    const offEuBran = {
        product_name: 'EU Wheat Bran',
        countries_tags: ['en:germany'],
        serving_size: '40 g',
        nutriments: {
            'energy-kcal_100g': 216,
            proteins_100g: 15,
            carbohydrates_100g: 10,
            fiber_100g: 42,
            fat_100g: 4
        }
    };
    const wBran = plain(a.run(`rustWasm.foodFromOpenFoodFactsProduct(${json(offEuBran)})`));
    const fbBran = plain(a.run(`__fb.foodFromOpenFoodFactsProduct(${json(offEuBran)})`));
    assert.deepStrictEqual(fbBran, wBran, 'OFF EU fiber parity failed');
    assert.equal(wBran.fiber, 42, 'EU fiber (42g) must be preserved intact even when > available carbs (10g)');
    assert.equal(wBran.carbs, 10, 'EU available carbs (10g) preserved cleanly alongside 42g fiber');
    assert.equal(wBran.calories, 216, 'EU kcal (216) fits atw_eu (220 kcal) and must be preserved');

    // 4. Alcohol % vol in OFF contributes 0.789 * 7 kcal/ml
    const offBeer = {
        product_name: 'Craft Pilsner Beer',
        serving_size: '330 ml',
        nutriments: {
            'energy-kcal_100g': 43,
            proteins_100g: 0.5,
            carbohydrates_100g: 3.6,
            fat_100g: 0,
            alcohol_100g: 5.0
        }
    };
    const wBeer = plain(a.run(`rustWasm.foodFromOpenFoodFactsProduct(${json(offBeer)})`));
    const fbBeer = plain(a.run(`__fb.foodFromOpenFoodFactsProduct(${json(offBeer)})`));
    assert.deepStrictEqual(fbBeer, wBeer, 'OFF alcohol parity failed');
    assert.equal(wBeer.calories, 43, 'Beer with 5% ABV (27.6 kcal alcohol + 16.4 kcal macros = 44 kcal) must keep 43 kcal intact');

    // 5. checkLabelReading: insoluble fiber tolerance (shirataki/bran), ml density bounds, sugar/addedSugar warnings & netCarbs parity
    const labelChecks = [
        { servingSize: 100, servingUnit: 'g', calories: 160, protein: 20, carbs: 25, fats: 2, fiber: 20 },
        { servingSize: 100, servingUnit: 'ml', calories: 426, protein: 0.4, carbs: 115, fats: 0, sugar: 115 },
        { servingSize: 100, servingUnit: 'g', calories: 250, protein: 5, carbs: 20, fats: 10, sugar: 30, addedSugar: 35 }
    ];
    for (const lc of labelChecks) {
        const w = plain(a.run(`rustWasm.checkLabelReading(${json(lc)})`));
        const fb = plain(a.run(`__fb.checkLabelReading(${json(lc)})`));
        assert.deepStrictEqual(fb, w, `checkLabelReading parity failed for ${json(lc)}`);
    }
    const checkInsol = plain(a.run(`rustWasm.checkLabelReading(${json(labelChecks[0])})`));
    assert.equal(checkInsol.warnings.length, 0, `High-fiber label within [atw_insol, atw_eu] must produce 0 warnings, got ${json(checkInsol.warnings)}`);
    assert.equal(checkInsol.prefill.netCarbs, 5);
    const checkSugar = plain(a.run(`rustWasm.checkLabelReading(${json(labelChecks[2])})`));
    assert.ok(checkSugar.warnings.some(x => /sugar/i.test(x)), 'Impossible sugar > carbs must warn');
    assert.ok(checkSugar.warnings.some(x => /added sugar/i.test(x)), 'Impossible addedSugar > sugar must warn');
});

test('v3.63 Scientific Math 4: Keto fiber<=carbs, carb-cycling fat conservation, cutting floor guard & ACSM Net Active kcal (WASM === Strict-CSP)', () => {
    const a = app('2026-12-20T12:00:00Z');
    a.run('var __fb = createMacroFlowJsFallback();');

    // 1. Keto at 3500 kcal: fiber MUST stay <= carbs (never 49g fiber on 44g carbs!)
    for (const [label, eng] of [['wasm', 'rustWasm'], ['fallback', '__fb']]) {
        const t = plain(a.run(`${eng}.computeTargets({ sex: 'MALE', age: 28, weightKg: 95, heightCm: 188, activity: 1.725, goal: 'lean_bulk', dietStyle: 'keto' })`));
        assert.ok(t.fiber <= t.carbs, `[${label}] keto fiber (${t.fiber}) must never exceed carbs (${t.carbs})`);
        assert.equal(t.netCarbs, Math.max(0, t.carbs - t.fiber));
    }
    assert.deepStrictEqual(
        plain(a.run(`rustWasm.computeTargets({ sex: 'FEMALE', age: 30, weightKg: 62, heightCm: 165, activity: 1.55, goal: 'cut', dietStyle: 'keto' })`)),
        plain(a.run(`__fb.computeTargets({ sex: 'FEMALE', age: 30, weightKg: 62, heightCm: 165, activity: 1.55, goal: 'cut', dietStyle: 'keto' })`))
    );

    // 2. Carb cycling: weekly calories & weekly fat conserved across training + rest days, protein <= target_cal/4
    const cycBase = { calories: 2000, protein: 160, carbs: 200, fats: 62, fiber: 28 };
    for (const dayType of ['training', 'rest', 'refeed']) {
        const w = plain(a.run(`rustWasm.computeCycledTargets({ baseTargets: ${json(cycBase)}, dayType: '${dayType}', trainingDaysPerWeek: 4, maintenanceCalories: 2400 })`));
        const fb = plain(a.run(`__fb.computeCycledTargets({ baseTargets: ${json(cycBase)}, dayType: '${dayType}', trainingDaysPerWeek: 4, maintenanceCalories: 2400 })`));
        assert.deepStrictEqual(fb, w, `computeCycledTargets parity failed for ${dayType}`);
        assert.ok(w.fiber <= w.carbs, `${dayType} fiber (${w.fiber}) must stay <= carbs (${w.carbs})`);
        assert.ok(w.protein * 4 <= w.calories + 4, `${dayType} protein calories must not exceed daily calorie target`);
    }
    const tr = plain(a.run(`rustWasm.computeCycledTargets({ baseTargets: ${json(cycBase)}, dayType: 'training', trainingDaysPerWeek: 4 })`));
    const re = plain(a.run(`rustWasm.computeCycledTargets({ baseTargets: ${json(cycBase)}, dayType: 'rest', trainingDaysPerWeek: 4 })`));
    const weeklyFatAvg = (tr.fats * 4 + re.fats * 3) / 7;
    assert.ok(Math.abs(weeklyFatAvg - cycBase.fats) <= 1.5, `Weekly average fat (${weeklyFatAvg.toFixed(1)}g) should stay close to base (${cycBase.fats}g)`);

    // 3. Goal Simulator: petite woman with TDEE 1150 cutting must NEVER flip to a calorie surplus (floor = min(1200, tdee))!
    const simLowTdeeInput = {
        currentWeightKg: 52,
        goalWeightKg: 48,
        tdee: 1150,
        heightCm: 152,
        sex: 'female',
        dietStyle: 'balanced',
        today: '2026-12-20',
        weeklyRatePct: 0.5
    };
    const wSimLow = plain(a.run(`rustWasm.computeGoalSimulation(${json(simLowTdeeInput)})`));
    const fbSimLow = plain(a.run(`__fb.computeGoalSimulation(${json(simLowTdeeInput)})`));
    assert.deepStrictEqual(fbSimLow, wSimLow, 'GoalSimulation low-TDEE parity failed');
    assert.ok(wSimLow.dailyCalories <= 1150, `Cutting with TDEE 1150 must NOT prescribe surplus (${wSimLow.dailyCalories})`);
    assert.ok(wSimLow.dailyDelta <= 0, `Cutting dailyDelta must be <= 0, got ${wSimLow.dailyDelta}`);
    assert.ok(wSimLow.sugarMax > 0 && wSimLow.saturatedFatMax > 0, 'GoalSimulation must emit sugarMax and saturatedFatMax');

    // 4. ACSM Net Active Calories + 2024 Compendium METs (Strength training 3.5, Jump rope 11.8)
    for (const [type, min, kg, expected] of [
        ['Strength training', 60, 80, Math.round((3.5 - 1.0) * 3.5 * 80 / 200 * 60)], // 210 kcal net active
        ['Jump rope', 30, 70, Math.round((11.8 - 1.0) * 3.5 * 70 / 200 * 30)],        // 397 kcal net active
        ['Running', 40, 75, Math.round((9.8 - 1.0) * 3.5 * 75 / 200 * 40)],           // 462 kcal net active
        ['Walking', -15, 75, 0],
        ['Running', 30, 0, 0],
        ['Cycling', Infinity, 75, 0]
    ]) {
        const w = a.run(`rustWasm.estimateExerciseKcal(${json(type)}, ${min}, ${kg})`);
        const fb = a.run(`__fb.estimateExerciseKcal(${json(type)}, ${min}, ${kg})`);
        assert.equal(w, expected, `WASM estimateExerciseKcal(${type}, ${min}, ${kg})`);
        assert.equal(fb, expected, `Strict-CSP estimateExerciseKcal(${type}, ${min}, ${kg})`);
    }
});

test('v3.63 Scientific Math 5: Offline NLP physical densities, cup densities, piece exclusions & non-metric servings (WASM === Strict-CSP)', () => {
    const a = app('2026-12-20T12:00:00Z');
    a.run('var __fb = createMacroFlowJsFallback();');

    const nlpCases = [
        ['100 ml olive oil', 91.6],  // Olive Oil (Extra Virgin) is stored per 100 g -> 0.916 g/ml physical oil density
        ['100 ml ghee', 91.6],       // Ghee is stored per 100 g -> 0.916 g/ml physical oil/ghee density
        ['100 ml honey', 140],       // Honey is stored per 100 g -> 1.40 g/ml physical honey density
        ['100 ml rolled oats', 33.3], // Dry oats density -> 80g/240ml * 100 = 33.3g
        ['salmon 6 fl oz', 177.4],   // Tissue density ~1.0 g/ml (not 140/240 air-gap cup density)
        ['1 cup peanut butter', 250],
        ['2 dl whole milk', 200],
        ['33 cl whole milk', 330]
    ];
    for (const [q, expectedAmt] of nlpCases) {
        const w = plain(a.run(`rustWasm.parseNaturalMeal(${json(q)})`));
        const fb = plain(a.run(`__fb.parseNaturalMeal(${json(q)})`));
        assert.deepStrictEqual(fb, w, `NLP parity failed for '${q}'`);
        assert.equal(w.items.length, 1, `Expected 1 item for '${q}'`);
        assert.equal(w.items[0].matched, true, `Expected matched=true for '${q}'`);
        assert.equal(w.items[0].amount, expectedAmt, `Expected amount=${expectedAmt} for '${q}', got ${w.items[0].amount}`);
    }

    // Custom dry/non-metric conversions & piece exclusions
    const customExtras = [
        { name: 'Steel-Cut Oats (Dry)', calories: 375, protein: 12.5, carbs: 67.5, fats: 6.3, servingSize: 100, servingUnit: 'g' },
        { name: 'Homemade Chili Bowl', calories: 340, protein: 24, carbs: 32, fats: 12, servingSize: 1, servingUnit: 'serving', servingQuantity: 250, servingLabel: '1 bowl (250g)' },
        { name: 'Olive Oil (Weight Basis)', calories: 884, protein: 0, carbs: 0, fats: 100, servingSize: 100, servingUnit: 'g' }
    ];
    for (const [q, expectedAmt] of [
        ['1 cup steel-cut oats', 160],
        ['125g homemade chili bowl', 0.5],
        ['100 ml olive oil (weight basis)', 91.6]
    ]) {
        const w = plain(a.run(`rustWasm.parseNaturalMeal(${json(q)}, ${json(customExtras)})`));
        const fb = plain(a.run(`__fb.parseNaturalMeal(${json(q)}, ${json(customExtras)})`));
        assert.deepStrictEqual(fb, w, `Custom NLP parity failed for '${q}'`);
        assert.equal(w.items[0].amount, expectedAmt, `Expected ${expectedAmt} for '${q}', got ${w.items[0].amount}`);
    }
});

test('v3.63 Scientific Math 6: Caffeine circadian rollover + post-bedtime doses & Nutrition SVG geometry (WASM === Strict-CSP)', () => {
    const a = app('2026-12-20T12:00:00Z');
    a.run('var __fb = createMacroFlowJsFallback();');

    // 1. Late-night bedtime 01:00 (60 min) with 14:00 (840 min) and 00:30 (30 min) doses
    const lateNightInput = {
        nowMinutes: 30, // 00:30 AM next morning
        bedtimeMinutes: 60, // 01:00 AM
        dailyLimitMg: 400,
        sleepThresholdMg: 50,
        entries: [
            { mg: 100, minutes: 840 }, // 14:00 -> 11h before 01:00 -> 100 * 0.5^(11/5) = 21.76 mg
            { mg: 100, minutes: 30 }   // 00:30 -> 0.5h before 01:00 -> 100 * 0.5^(0.5/5) = 93.30 mg
        ]
    };
    const wLate = plain(a.run(`rustWasm.computeCaffeineSummary(${json(lateNightInput)})`));
    const fbLate = plain(a.run(`__fb.computeCaffeineSummary(${json(lateNightInput)})`));
    assert.deepStrictEqual(fbLate, wLate, 'Circadian post-midnight caffeine parity failed');
    assert.ok(wLate.atBedtimeMg > 110 && wLate.atBedtimeMg < 120, `Expected ~115 mg at 01:00 bedtime, got ${wLate.atBedtimeMg}`);
    assert.equal(wLate.sleepAlert, true);

    // 2. Post-bedtime dose (23:30 when bedtime is 22:00) MUST NOT drop to 0 mg!
    const postBedInput = {
        nowMinutes: 1410,
        bedtimeMinutes: 1320,
        entries: [{ mg: 150, minutes: 1410 }]
    };
    const wPost = plain(a.run(`rustWasm.computeCaffeineSummary(${json(postBedInput)})`));
    const fbPost = plain(a.run(`__fb.computeCaffeineSummary(${json(postBedInput)})`));
    assert.deepStrictEqual(fbPost, wPost, 'Post-bedtime caffeine parity failed');
    assert.equal(wPost.atBedtimeMg, 150);
    assert.equal(wPost.sleepAlert, true);

    // 3. Single-digit hour caffeine time parser ('9:30' -> 570)
    assert.equal(a.run("parseTimeToMinutes('9:30')"), 570);

    // 4. Nutrition Charts (WASM + Strict-CSP fallback parity checks):
    //    - Balance = 0 renders "0" (never "−0")
    //    - Unlogged day (eaten=0, burned=2200) shows "No meals logged"
    //    - Tiny fat slice (< 6%) produces non-overlapping donut with positive dasharray
    //    - Unexplained extra calories (alcohol) use neutral nc-cal-other gradient
    const balSeries = [
        { key: '2026-12-18', label: 'F', kcal: 2000, burned: 2000, protein: 150, carbs: 200, fats: 67, fiber: 30 },
        { key: '2026-12-19', label: 'S', kcal: 0, burned: 2200, protein: 0, carbs: 0, fats: 0, fiber: 0 },
        { key: '2026-12-20', label: 'S', kcal: 1850, burned: 2100, protein: 140, carbs: 190, fats: 60, fiber: 28 }
    ];
    const calSeries = [
        { key: '2026-12-20', label: 'S', kcal: 1500, protein: 100, carbs: 150, fats: 20, fiber: 25, selected: true }
    ];

    const wBalSvg = a.run(`nutPairedBalanceSvg(320, 174, ${json(balSeries)}, '2026-12-20')`);
    const wCalSvg = a.run(`nutStackedCaloriesSvg(320, 176, ${json(calSeries)}, 2000)`);
    const wDonutSvg = a.run('nutMacroDonutSvg(1000, 1000, 10, 2010)');

    // Also test the Strict-CSP JS fallback SVG renderers in coaching-insights.ts
    a.run('rustWasm._savedRaw = rustWasm.raw; rustWasm.raw = null;');
    const fbBalSvg = a.run(`nutPairedBalanceSvg(320, 174, ${json(balSeries)}, '2026-12-20')`);
    const fbCalSvg = a.run(`nutStackedCaloriesSvg(320, 176, ${json(calSeries)}, 2000)`);
    const fbDonutSvg = a.run('nutMacroDonutSvg(1000, 1000, 10, 2010)');
    a.run('rustWasm.raw = rustWasm._savedRaw; delete rustWasm._savedRaw;');

    for (const [label, bal, cal, don] of [
        ['wasm', wBalSvg, wCalSvg, wDonutSvg],
        ['fallback', fbBalSvg, fbCalSvg, fbDonutSvg]
    ]) {
        assert.ok(!bal.includes('−0') && !bal.includes('-0 kcal'), `[${label}] balance chart must never render negative zero`);
        assert.ok(bal.includes('No meals logged'), `[${label}] unlogged day must say "No meals logged"`);
        assert.ok(cal.includes('nc-cal-other'), `[${label}] unexplained calories (alcohol/rounding) must render neutral nc-cal-other segment`);
        assert.ok(!/stroke-dasharray="-/.test(don), `[${label}] tiny donut slice must never produce negative stroke-dasharray`);
        assert.ok(!/NaN|Infinity/.test(bal + cal + don), `[${label}] SVGs must never contain NaN/Infinity`);
    }
});

test('v3.63 Scientific Math 7: Health import (Apple Watch dedup, DST, EU commas, kJ/st/oz, mixed-unit merge & water units)', () => {
    const a = app('2026-12-20T12:00:00Z');
    a.run('var __fb = createMacroFlowJsFallback();');

    // 1. European decimal commas in healthNumber (WASM === Strict-CSP)
    for (const [raw, expected] of [
        ['74,5', 74.5],
        ['1.234,5', 1234.5],
        ['1,234', 1234],
        ['1,234.5', 1234.5],
        ['-12,75', -12.75],
        ['', null],
        ['abc', null]
    ]) {
        assert.equal(a.run(`rustWasm.healthNumber(${json(raw)})`), expected, `WASM healthNumber(${raw})`);
        assert.equal(a.run(`__fb.healthNumber(${json(raw)})`), expected, `Strict-CSP healthNumber(${raw})`);
    }

    // 2. Apple Health XML per-sourceName dedup (Apple Watch + iPhone overlap MUST NOT double-count steps!)
    const appleXml = [
        '<HealthData>',
        '  <Record type="HKQuantityTypeIdentifierStepCount" sourceName="Adarsh’s Apple Watch" startDate="2026-12-18 09:00:00 -0500" value="6000"/>',
        '  <Record type="HKQuantityTypeIdentifierStepCount" sourceName="iPhone" startDate="2026-12-18 09:00:00 -0500" value="5800"/>',
        '  <Record type="HKQuantityTypeIdentifierActiveEnergyBurned" sourceName="Adarsh’s Apple Watch" unit="kcal" startDate="2026-12-18 10:00:00 -0500" value="450"/>',
        '  <Record type="HKQuantityTypeIdentifierActiveEnergyBurned" sourceName="iPhone" unit="kcal" startDate="2026-12-18 10:00:00 -0500" value="400"/>',
        '  <Record type="HKQuantityTypeIdentifierBasalEnergyBurned" sourceName="Adarsh’s Apple Watch" unit="kcal" startDate="2026-12-18 10:00:00 -0500" value="1750"/>',
        '  <Record type="HKQuantityTypeIdentifierBodyMass" sourceName="Scale" unit="st" startDate="2026-12-18 08:00:00 -0500" value="12"/>',
        '</HealthData>'
    ].join('\n');
    const xmlRes = plain(a.run(`rustWasm.parseHealthFile('export.xml', ${json(appleXml)})`));
    assert.equal(xmlRes.days['2026-12-18'].steps, 6000, 'Watch+iPhone steps must deduplicate to Watch (6000), never 11800');
    assert.equal(xmlRes.days['2026-12-18'].active, 450, 'Watch+iPhone active kcal must deduplicate to Watch (450)');
    assert.equal(xmlRes.days['2026-12-18'].resting, 1750);
    assert.equal(xmlRes.days['2026-12-18'].total, 2200, 'total must equal resting + active (2200)');
    assert.ok(Math.abs(xmlRes.days['2026-12-18'].weight - 76.2) <= 0.1, `12 stone must convert cleanly to ~76.2 kg, got ${xmlRes.days['2026-12-18'].weight}`);

    // 3. French months & invalid ISO hour rejection in parseHealthDateStr
    assert.equal(a.run("rustWasm.parseHealthDateStr('15 juin 2026')"), '2026-06-15');
    assert.equal(a.run("rustWasm.parseHealthDateStr('14 juil. 2026')"), '2026-07-14');
    assert.equal(a.run("rustWasm.parseHealthDateStr('2026-12-18T25:99:00Z')"), null);

    // 4. mergeHealthResults mixed kg + lbs files normalize cleanly to kg (WASM === Strict-CSP) & ignore weight <= 0
    const mixedInputs = [
        { file: 'a.csv', rows: 2, weightUnit: 'kg', caloriesKind: 'active', days: { '2026-12-18': { weight: 80, steps: 7000 }, '2026-12-19': { weight: 0 } } },
        { file: 'b.csv', rows: 1, weightUnit: 'lbs', caloriesKind: 'active', days: { '2026-12-19': { weight: 176.37, steps: 9000 } } }
    ];
    const wMerged = plain(a.run(`rustWasm.mergeHealthResults(${json(mixedInputs)}, 'lbs')`));
    const fbMerged = plain(a.run(`__fb.mergeHealthResults(${json(mixedInputs)}, 'lbs')`));
    assert.deepStrictEqual(fbMerged, wMerged, 'mergeHealthResults mixed-unit parity failed');
    assert.equal(wMerged.weightUnit, 'kg');
    assert.equal(wMerged.days['2026-12-18'].weight, 80);
    assert.equal(wMerged.days['2026-12-19'].weight, 80);

    // 5. Explicit waterMl = 15 MUST stay 15 mL (NOT 15,000 mL!), and oz uses exact 29.5735295625
    a.run(`
        applyHealthImport({
            days: { '2026-12-18': { waterMl: 15 }, '2026-12-19': { water: 16 } },
            counts: { steps: 0, calories: 0, weight: 0, bodyFat: 0 },
            caloriesKind: 'active',
            weightUnit: 'kg',
            from: '2026-12-18',
            to: '2026-12-19',
            files: ['hc.json'],
            origin: 'health-connect'
        });
    `);
    assert.equal(a.run("dayWaterMl('2026-12-18')"), 15, 'Explicit waterMl: 15 must NOT be misclassified as 15 Liters');
});

test('v3.63 Scientific Math 8: TS UI math (Hamilton 100% pie, fasting precision, auto-scale, settings 6\'0\" & goalWeight, CSV, lifts, templates)', () => {
    const a = app('2026-12-20T12:00:00Z');

    // 1. Hamilton largest-remainder macro percentages always sum to exact 100%
    for (const [p, c, f] of [[100, 100, 100], [334, 333, 333], [1, 1, 98], [412, 389, 199], [7, 13, 19]]) {
        const res = plain(a.run(`splitMacroPercentages(${p}, ${c}, ${f})`));
        assert.equal(res[0] + res[1] + res[2], 100, `splitMacroPercentages(${p},${c},${f}) = ${json(res)} must sum to 100`);
    }
    assert.deepStrictEqual(plain(a.run('splitMacroPercentages(0, 0, 0)')), [0, 0, 0]);

    // 2. Fasting: 36h format, unrounded goalReached, and 99% cap before 100%
    a.run(`
        appState.fasting.targetHours = 36;
        appState.fasting.isFasting = false;
        toggleFastingState();
        // Set start 35.9h ago (99.7% -> must show 99%, NOT 100%, and ending must record goalReached: false)
        appState.fasting.startDate = new Date(Date.now() - Math.round(35.9 * 3600000)).toISOString();
        renderFastingUI();
    `);
    assert.equal(a.document.getElementById('fasting-percent-display').innerText, '99%', '99.7% elapsed fast must NOT round prematurely to 100%');
    assert.ok(a.document.getElementById('fasting-compact-summary').innerText.includes('36h'), '36h fast must display "36h", never "36:-12"');
    a.run('toggleFastingState();');
    assert.equal(a.run('appState.fasting.history[0].goalReached'), false, 'Stopping at 35.9h / 36h must record goalReached=false');

    // 3. Settings heightIn === 0 (6'0") & goalWeight conversion on lbs <-> kg toggle + Navy BF%
    a.run(`
        appState.bodyProfile = { sex: 'male', age: 30, weight: 176.4, heightFt: 6, heightIn: 0, heightCm: 0, activity: 'moderate', goal: 'cut', unit: 'lbs', dietStyle: 'balanced' };
        appState.goalWeight = 176.4;
        document.getElementById('settings-weight-unit').value = 'kg';
        document.getElementById('settings-profile-sex').value = 'male';
        document.getElementById('settings-profile-age').value = '30';
        document.getElementById('settings-profile-weight').value = '80';
        document.getElementById('settings-profile-height-cm').value = '182.88';
        document.getElementById('settings-profile-activity').value = 'moderate';
        document.getElementById('settings-profile-goal').value = 'cut';
        document.getElementById('settings-diet-style').value = 'balanced';
        updateSettingsProfileSummary();
    `);
    assert.ok(a.document.getElementById('settings-profile-stats').innerText.includes("6'0\""), "6'0\" height must render 0 inches, never fallback to 6'10\"");
    const navy60 = plain(a.run('computeNavyFromValues(82, 39)'));
    assert.ok(navy60 && navy60.bodyFatPct > 10 && navy60.bodyFatPct < 20, `Navy BF% for 6'0\" must compute accurately, got ${json(navy60)}`);

    a.run('calculateTDEETargets();');
    assert.ok(Math.abs(a.run('appState.goalWeight') - 80) <= 0.2, `goalWeight 176.4 lbs must convert to ~80 kg on unit toggle, got ${a.run('appState.goalWeight')}`);

    // 4. Auto-Scale tbsp precision (0.25 step via option.id !== 'g', no integer truncation!)
    a.run(`
        appState.targets = { calories: 2000, protein: 150, carbs: 200, fats: 65, fiber: 30 };
        const d = appState.currentDate;
        ensureDayLog(d).meals.breakfast = [{ id: 'a1', name: 'Base', calories: 1500, protein: 140, carbs: 180, fats: 40, fiber: 20, servingSize: 100, servingUnit: 'g' }];
        reviewState = {
            food: { name: 'Peanut Butter', calories: 190, protein: 7, carbs: 7, fats: 16, servingSize: 32, servingUnit: 'g', servingQuantity: 32, servingLabel: '2 tbsp' },
            meal: 'lunch',
            optionId: 'tbsp',
            options: [
                { id: 'tbsp', label: 'tbsp (16 g)', size: 16, defaultAmount: 1 },
                { id: 'unit', label: 'g', size: 1, defaultAmount: 100 }
            ],
            editingId: null
        };
        autoScaleReviewPortion('calories');
    `);
    const scaledTbsp = Number(a.document.getElementById('review-amount').value);
    assert.equal(scaledTbsp, 5.25, `500 rem kcal / 95 kcal per tbsp = 5.26 -> must round cleanly to 5.25 tbsp, got ${scaledTbsp}`);

    // 5. CSV export includes measurementHistory-only dates, falls back to Navy bodyFatPct, keeps null empty & counts multiline notes accurately
    a.run(`
        appState.measurementHistory = [{ date: '2026-12-10', waistCm: 80, neckCm: 38, bodyFatPct: 14.2 }, { date: '2026-12-11', waistCm: 80, bodyFatPct: null }];
        appState.weightHistory = [{ date: '2026-12-11', weight: 80 }];
        ensureDayLog('2026-12-12').notes = 'Line 1\\nLine 2\\nLine 3';
    `);
    const csvRows = plain(a.run('buildNutritionCsvRows()'));
    assert.ok(csvRows.some(r => r.startsWith('2026-12-10,') && r.includes(',14.2,')), 'CSV must include measurementHistory-only date with Navy BF%');
    const nullBfRow = csvRows.find(r => r.startsWith('2026-12-11,'));
    assert.ok(nullBfRow, '2026-12-11 row must exist');
    const nullBfCols = nullBfRow.split(',');
    assert.equal(nullBfCols[16], '', 'null bodyFatPct must export as empty cell in column 16 (Body Fat %), never 0');
    const csvFull = a.run('buildNutritionCsv()');
    assert.ok(csvFull.includes('"Line 1\nLine 2\nLine 3"'), 'Multiline note must stay RFC-4180 quoted');

    // 6. Lift PR tracker: case-insensitive trimmed grouping & first entry never falsely marked PR
    a.run(`
        appState.liftHistory = [];
        document.getElementById('lift-name-input').value = '  Bench Press  ';
        document.getElementById('lift-weight-input').value = '80';
        document.getElementById('lift-reps-input').value = '1';
        logLiftEntry();
    `);
    const firstListHtml = a.document.getElementById('lift-history-list').innerHTML;
    assert.ok(!firstListHtml.includes('pr-badge'), 'First-ever lift must NOT be falsely marked as a PR');
    assert.equal(a.run("liftEntry1RMInUnit(appState.liftHistory[0], appState.liftHistory[0].unit)"), 80, '1-rep lift must equal exact weight (80), not 1.033x');
    a.run(`
        document.getElementById('lift-name-input').value = 'bench press';
        document.getElementById('lift-weight-input').value = '85';
        document.getElementById('lift-reps-input').value = '1';
        logLiftEntry();
    `);
    assert.equal(a.run('appState.liftHistory.length'), 2);
    const listHtml = a.document.getElementById('lift-history-list').innerHTML;
    assert.ok(listHtml.includes('pr-badge'), 'Beating prior 1RM under lowercase "bench press" must match "  Bench Press  " and earn PR badge');

    // 7. activeTargetsForDate preserves intentional 0 targets & Day Templates preserve refeed dayType
    a.run(`
        appState.targets = { calories: 2000, protein: 150, carbs: 0, fats: 155, fiber: 0 };
        ensureDayLog('2026-12-20').dayType = 'normal';
    `);
    assert.equal(a.run("activeTargetsForDate('2026-12-20').carbs"), 0, 'Intentional 0g carb target must NOT revert to 200g');
    assert.equal(a.run("activeTargetsForDate('2026-12-20').fiber"), 0, 'Intentional 0g fiber target must NOT revert to 30g');
    a.run(`
        appState.dayTemplates = [{ id: 'tpl_refeed', name: 'High-Carb Refeed', dayType: 'refeed', meals: { breakfast: [], lunch: [], dinner: [], snacks: [] } }];
        applyDayTemplate('tpl_refeed', appState.currentDate);
    `);
    assert.equal(a.run('ensureDayLog(appState.currentDate).dayType'), 'refeed', 'applyDayTemplate must preserve refeed dayType');
});
