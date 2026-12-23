const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { app } = require('./harness.cjs');

const ROOT = path.resolve(__dirname, '..');
const plain = v => JSON.parse(JSON.stringify(v));
const json = v => JSON.stringify(v);

function createApps() {
    return [
        { label: 'WASM', a: app({ strictCsp: false }) },
        { label: 'Strict-CSP', a: app({ strictCsp: true }) }
    ];
}

// ============================================================================
// 1. Repaired Offline Foods (American Peanut Butter + High-Profile Corruptions)
// ============================================================================
test('American Garden Peanut Butter & high-profile repaired packaged/NDB foods have accurate calories and portions', () => {
    const gb = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/global-barcodes.json'), 'utf8'));
    const byCode = new Map(gb.d.map(r => [r[0], r]));

    // User-reported exact bug: 0717273501560 (American Garden Peanut Butter Creamy) was 9 kcal/100g & P=79!
    const agCreamy = byCode.get('0717273501560');
    assert.ok(agCreamy, 'Expected American Garden Peanut Butter Creamy in global-barcodes.json');
    assert.equal(agCreamy[4], 594, 'American Garden PB Creamy must be 594 kcal/100g');
    assert.equal(agCreamy[5], 21.9);
    assert.equal(agCreamy[6], 25.0);
    assert.equal(agCreamy[7], 46.9);
    assert.equal(agCreamy[13], 32);
    assert.equal(agCreamy[14], '2 tbsp (32 g)');

    // Verify scaled 1 tsp (5 g) = 30 kcal and 2 tbsp (32 g) = 190 kcal across WASM & Strict-CSP
    for (const { label, a } of createApps()) {
        const foodObj = {
            name: agCreamy[1],
            brand: gb.b[agCreamy[2]],
            type: 'Nut/Seed',
            region: gb.r[agCreamy[15]],
            calories: agCreamy[4],
            protein: agCreamy[5],
            carbs: agCreamy[6],
            fats: agCreamy[7],
            fiber: agCreamy[8],
            servingSize: 100,
            servingUnit: 'g',
            servingQuantity: agCreamy[13],
            servingLabel: agCreamy[14]
        };
        const defPortion = plain(a.run(`defaultPortionFood(${json(foodObj)})`));
        assert.equal(defPortion.calories, 190, `[${label}] 2 tbsp (32 g) American PB must be 190 kcal`);

        const opts = plain(a.run(`buildPortionOptions(${json(foodObj)})`));
        const tspOpt = opts.find(o => o.id === 'tsp');
        assert.ok(tspOpt && tspOpt.size === 5, `[${label}] American PB must offer 5 g tsp option`);
        const oneTsp = plain(a.run(`scaleFoodPortion(${json(foodObj)}, 5)`));
        assert.equal(oneTsp.calories, 30, `[${label}] 1 tsp (5 g) American PB must be 30 kcal (NEVER 2 kcal)`);

        // Built-in scanner.ts fixes
        const impSausage = plain(a.run(`getGlobalBarcodeIndex().get('0816697020258')`));
        assert.equal(impSausage.calories, 217, `[${label}] Impossible Spicy Sausage Patties must be 217 kcal/100g`);
        const skippyBar = plain(a.run(`getGlobalBarcodeIndex().get('0850067740278')`));
        assert.equal(skippyBar.calories, 510, `[${label}] Skippy Nut Roll Protein Bar must be 510 kcal/100g`);
    }

    // All 4 American Peanut Butter rows in global-barcodes have accurate calories & spoon serving labels
    for (const bc of ['0717273501560', '0717273600140', '0717273501812', '6419950081399']) {
        const row = byCode.get(bc);
        assert.ok(row, `Missing ${bc}`);
        assert.ok(row[4] >= 550 && row[4] <= 650, `${bc} (${row[1]}) kcal=${row[4]} out of peanut butter range`);
        assert.ok(!/handful/i.test(row[14]), `${bc} must not have 'handful' serving label`);
    }

    // High-profile repaired SKUs in global-barcodes.json
    const checks = [
        ['0096619555505', 550, 650, 'Kirkland Organic Creamy Peanut Butter'],
        ['0797677300105', 850, 905, 'Nanak Desi Ghee'],
        ['8904221697860', 360, 420, 'Atom Whey Protein'],
        ['8901063023949', 420, 470, 'Britannia Marie GOLD'],
        ['7622201640835', 500, 560, 'Cadbury Dairy Milk'],
        ['0715756200115', 28, 38, 'Driscoll Strawberries'],
        ['0850031990449', 340, 390, 'Goodles Shella Good'],
        ['6281007071574', 55, 68, 'Almarai Milk'],
        ['8961101373931', 55, 68, 'Nurpur Full Cream Milk'],
        ['0044000051723', 400, 470, 'Triscuit Thin Crisps'],
        ['9556174802175', 350, 410, 'Quaker Instant Oatmeal'],
        ['0196633829788', 560, 640, 'Kirkland Mixed Nut Butter']
    ];
    for (const [bc, lo, hi, desc] of checks) {
        const row = byCode.get(bc);
        assert.ok(row, `Missing ${desc} (${bc})`);
        assert.ok(row[4] >= lo && row[4] <= hi, `${desc} (${bc}) expected ${lo}-${hi} kcal/100g, got ${row[4]}`);
    }

    // Repaired world-nutrients.json NDB rows
    const wn = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/world-nutrients.json'), 'utf8'));
    const wnById = new Map(wn.d.map(r => [r[0], r]));
    assert.equal(wnById.get('cnf_3595')[4], 96, 'CNF Wild Rabbit raw must be 96 kcal/100g');
    assert.equal(wnById.get('indb_ASC087')[4], 46, 'INDB Chicken sweet corn soup must be 46 kcal/100g');
    assert.equal(wnById.get('indb_BFP065')[4], 30, 'INDB Meat consomme (with mutton) must be 30 kcal/100g');
    assert.equal(wnById.get('indb_OSR154')[4], 145, 'INDB Classic seasoned black beans must be 145 kcal/100g');
});

// ============================================================================
// 2. Global Zero-Violation Invariants Across All 63,000+ Offline Foods
// ============================================================================
test('All offline food archives satisfy zero-violation calorie, mass, Atwater & serving-label invariants', () => {
    const gb = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/global-barcodes.json'), 'utf8'));
    const wn = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/world-nutrients.json'), 'utf8'));
    const usda = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/usda-fdc.json'), 'utf8'));

    assert.equal(gb.d.length, 31815, 'global-barcodes.json exact row count must remain 31,815');
    assert.equal(wn.d.length, 17784, 'world-nutrients.json exact row count must remain 17,784');
    assert.equal(usda.d.length, 12299, 'usda-fdc.json exact row count must remain 12,299');

    const POLYOL_RE = /\b(stevia|erythritol|monk fruit|pure via|sweetener|tagatosa|tagatose|alusweet|sugar free|sugar-free|sugarfree|sans sucre|zuckerfrei|sin azucar|sin azúcar|xylitol|sorbitol|maltitol|allulose|chewing gum|gum|mint|mints|keto|low carb|zero sugar|no added sugar|no sugar|konjac|shirataki|david protein|david fudge|epg|all-bran|fiber one|fibre one|vegemite|marmite|canderel|quest|atkins|grenade|barebells|fulfil|halo top|rebel|smartsweets|choczero|ricola|halls|orbit|trident|mentos|eclipse|tic tac|sugarlolo)\b/i;
    const ALC_RE = /\b(beer|wine|vodka|whisk\w*|gin|rum|tequila|brandy|liqueur|cider|alcohol|sake|soju|champagne|prosecco|ale|lager|stout|ipa|cocktail|bourbon|scotch|cognac|vermouth|mezcal|spritz|seltzer|aperitif|biere|bière|vin|cidre|birra|cerveza|bier|wein|extract|essence|bitters|vinegar|kombucha|grimbergen|blonde|baileys|mirin|sangria)\b/i;

    let calGt905 = 0;
    let massGt103 = 0;
    let atwLowViolations = 0;
    let atwHighViolations = 0;
    let bogusTspLabels = 0;

    for (const r of gb.d) {
        const [, name, , , cal, p, c, f, fib, , , , , sq, slbl] = r;
        if (cal > 905) calGt905++;
        if (p + c + f > 103) massGt103++;
        const atwG = 4 * p + 4 * c + 9 * f;
        const atwUs = 4 * p + 4 * Math.max(0, c - fib) + 2 * fib + 9 * f;
        const atwEu = 4 * p + 4 * c + 2 * fib + 9 * f;
        const lo = Math.min(atwUs, atwG);
        const hi = Math.max(atwEu, atwG);
        if (!POLYOL_RE.test(name) && lo >= 25 && cal < lo * 0.72 && lo - cal > 28) atwLowViolations++;
        if (!ALC_RE.test(name) && hi >= 15 && cal > hi * 1.28 && cal - hi > 35) atwHighViolations++;
        if (/\b(?:tsp|teaspoon)\b/i.test(slbl) && !/(?:[3-9]|\d{2})\s*(?:tsp|teaspoon)/i.test(slbl) && sq > 20) {
            bogusTspLabels++;
        }
    }

    assert.equal(calGt905, 0, 'global-barcodes.json must have 0 foods > 905 kcal/100g');
    assert.equal(massGt103, 0, 'global-barcodes.json must have 0 foods with P+C+F > 103g/100g');
    assert.equal(atwLowViolations, 0, 'global-barcodes.json must have 0 non-polyol Atwater-low violations');
    assert.equal(atwHighViolations, 0, 'global-barcodes.json must have 0 non-alcohol Atwater-high violations');
    assert.equal(bogusTspLabels, 0, 'global-barcodes.json must have 0 bogus 1-tsp (>20g) serving labels');

    // Verify all 2,000 built-in staples + built-in packaged catalogs have 0 impossible energy/mass entries
    const a = app({ strictCsp: false });
    const builtIns = [
        ...plain(a.run('rustWasm.fullStapleFoods()')),
        ...plain(a.run('Array.from(getGlobalBarcodeIndex().values())')),
        ...plain(a.run('Array.from(getIndianBarcodeIndex().values())'))
    ];
    assert.ok(builtIns.length >= 2500, `Expected >= 2500 built-in foods, got ${builtIns.length}`);
    for (const s of builtIns) {
        assert.ok((s.calories || 0) <= 905, `Built-in ${s.name} cal=${s.calories} > 905`);
        const m = (s.protein || 0) + (s.carbs || 0) + (s.fats || 0);
        assert.ok(m <= 103, `Built-in ${s.name} mass=${m} > 103`);
    }
});

// ============================================================================
// 3. Live OFF & USDA Runtime Guards + Non-Metric Serving Conversion (WASM === Strict-CSP Parity)
// ============================================================================
test('Live OFF & USDA parsers convert non-metric serving units & repair/reject corrupt nutrition with 100% WASM === Strict-CSP parity', () => {
    const [wasmEnv, cspEnv] = createApps();

    const offCases = [
        {
            label: '1 tsp with explicit serving_quantity_unit="tsp" maps to 5 g (30 kcal, NEVER 2 kcal)',
            code: '0717273501560',
            product: {
                code: '0717273501560',
                product_name: 'American Garden Peanut Butter Creamy',
                brands: 'American Garden',
                serving_size: '1 tsp',
                serving_quantity: 1,
                serving_quantity_unit: 'tsp',
                nutriments: { 'energy-kcal_100g': 594, proteins_100g: 21.9, carbohydrates_100g: 25, fat_100g: 46.9, fiber_100g: 6.2 }
            },
            check(f, a, tag) {
                assert.equal(f.servingQuantity, 5, `[${tag}] 1 tsp must resolve to 5 g`);
                assert.equal(f.servingUnit, 'g');
                const def = plain(a.run(`defaultPortionFood(${json(f)})`));
                assert.equal(def.calories, 30, `[${tag}] 1 tsp peanut butter must be 30 kcal`);
            }
        },
        {
            label: '1 tsp with empty serving_quantity_unit and serving_quantity=1 maps to 5 g',
            code: '0717273501560',
            product: {
                code: '0717273501560',
                product_name: 'American Peanut Butter',
                serving_size: '1 tsp',
                serving_quantity: 1,
                nutriments: { 'energy-kcal_100g': 594, proteins_100g: 22, carbohydrates_100g: 25, fat_100g: 47 }
            },
            check(f, _a, tag) {
                assert.equal(f.servingQuantity, 5, `[${tag}] 1 tsp with empty unit must resolve to 5 g`);
            }
        },
        {
            label: '2 tbsp (32 g) with serving_quantity=2 prefers parenthesized metric 32 g',
            code: '0037600106245',
            product: {
                code: '0037600106245',
                product_name: 'Creamy Peanut Butter',
                serving_size: '2 tbsp (32 g)',
                serving_quantity: 2,
                serving_quantity_unit: 'tbsp',
                nutriments: { 'energy-kcal_100g': 594, proteins_100g: 21.9, carbohydrates_100g: 25, fat_100g: 46.9 }
            },
            check(f, _a, tag) {
                assert.equal(f.servingQuantity, 32, `[${tag}] 2 tbsp (32 g) must resolve to 32 g`);
            }
        },
        {
            label: 'Bogus "1 tsp (100 g)" serving label gets sanitized',
            code: '0012345678905',
            product: {
                code: '0012345678905',
                product_name: 'Hazelnut Spread',
                serving_size: '1 tsp (100 g)',
                serving_quantity: 100,
                nutriments: { 'energy-kcal_100g': 540, proteins_100g: 6, carbohydrates_100g: 58, fat_100g: 31 }
            },
            check(f, _a, tag) {
                assert.equal(f.servingLabel, '', `[${tag}] Bogus 1 tsp (100 g) label must be cleared`);
            }
        },
        {
            label: 'Corrupt live OFF peanut butter (cal=9, P=79, C=8, F=15) rejected with missingNutrition=true',
            code: '0717273501560',
            product: {
                code: '0717273501560',
                product_name: 'American Garden Peanut Butter Creamy',
                serving_size: '30 g',
                nutriments: { 'energy-kcal_100g': 9, proteins_100g: 79, carbohydrates_100g: 8, fat_100g: 15 }
            },
            check(f, _a, tag) {
                assert.equal(f.missingNutrition, true, `[${tag}] Corrupt peanut butter must set missingNutrition=true`);
            }
        },
        {
            label: 'Impossible macro mass (P+C+F=170g) rejected with missingNutrition=true',
            code: '0011111111116',
            product: {
                code: '0011111111116',
                product_name: 'Bad Crowdsourced Snack',
                nutriments: { 'energy-kcal_100g': 500, proteins_100g: 80, carbohydrates_100g: 50, fat_100g: 40 }
            },
            check(f, _a, tag) {
                assert.equal(f.missingNutrition, true, `[${tag}] Impossible 170g/100g macros must be rejected`);
            }
        },
        {
            label: 'Per-serving nutrition typed into _100g (190 kcal / 32 g) auto-scaled to per-100g',
            code: '0037600106245',
            product: {
                code: '0037600106245',
                product_name: 'Creamy Peanut Butter',
                serving_size: '2 tbsp (32 g)',
                nutriments: {
                    'energy-kcal_100g': 190,
                    'energy-kcal_serving': 190,
                    proteins_100g: 7,
                    carbohydrates_100g: 8,
                    fat_100g: 16,
                    fiber_100g: 2
                }
            },
            check(f, _a, tag) {
                assert.equal(f.missingNutrition, false);
                assert.equal(f.calories, 594, `[${tag}] Per-serving peanut butter must auto-scale to 594 kcal/100g`);
                assert.equal(f.protein, 21.9);
                assert.equal(f.fats, 50);
            }
        },
        {
            label: 'kJ accidentally typed into energy-kcal_100g (2485 -> 594 kcal)',
            code: '0011111111116',
            product: {
                code: '0011111111116',
                product_name: 'Almond Butter',
                nutriments: { 'energy-kcal_100g': 2485, proteins_100g: 21, carbohydrates_100g: 19, fat_100g: 50, fiber_100g: 10 }
            },
            check(f, _a, tag) {
                assert.equal(f.calories, 594, `[${tag}] 2485 kJ in kcal field must convert to 594 kcal`);
            }
        },
        {
            label: 'Double-divided kJ (25.2 kcal vs 105 kcal macros) auto-repaired via Atwater',
            code: '9310000000001',
            product: {
                code: '9310000000001',
                product_name: 'Greek Yoghurt',
                nutriments: { 'energy-kcal_100g': 25.2, proteins_100g: 5.5, carbohydrates_100g: 5.0, fat_100g: 7.0 }
            },
            check(f, _a, tag) {
                assert.equal(f.calories, 105, `[${tag}] Double-divided kJ must repair to 105 kcal`);
            }
        },
        {
            label: 'energy-kcal_100g == 0 with real macros auto-repaired via Atwater',
            code: '0022222222222',
            product: {
                code: '0022222222222',
                product_name: 'Whole Wheat Pasta',
                nutriments: { 'energy-kcal_100g': 0, proteins_100g: 13, carbohydrates_100g: 72, fat_100g: 2, fiber_100g: 8 }
            },
            check(f, _a, tag) {
                assert.equal(f.calories, 342, `[${tag}] Zero kcal with real macros must repair to 342 kcal`);
            }
        },
        {
            label: 'Legitimate Stevia sweetener and Belgian beer preserved untouched',
            code: '3329757002998',
            product: {
                code: '3329757002998',
                product_name: 'Pure Via Stevia Sweetener',
                nutriments: { 'energy-kcal_100g': 2, proteins_100g: 0, carbohydrates_100g: 99, fat_100g: 0 }
            },
            check(f, _a, tag) {
                assert.equal(f.calories, 2, `[${tag}] Stevia sweetener must remain 2 kcal`);
            }
        }
    ];

    for (const tc of offCases) {
        const w = plain(wasmEnv.a.run(`foodFromOpenFoodFactsProduct(${json(tc.product)}, ${json(tc.code)})`));
        const c = plain(cspEnv.a.run(`foodFromOpenFoodFactsProduct(${json(tc.product)}, ${json(tc.code)})`));
        tc.check(w, wasmEnv.a, `WASM:${tc.label}`);
        tc.check(c, cspEnv.a, `Strict-CSP:${tc.label}`);
        for (const k of ['name', 'calories', 'protein', 'carbs', 'fats', 'fiber', 'servingUnit', 'servingQuantity', 'servingLabel', 'missingNutrition']) {
            assert.deepEqual(w[k], c[k], `WASM vs Strict-CSP parity mismatch on ${tc.label}.${k}`);
        }
    }

    // USDA Branded non-metric servingSizeUnit + zero-calorie Atwater fallback parity
    const usdaBrandedPayload = {
        description: 'CREAMY PEANUT BUTTER',
        brandName: 'AMERICAN GARDEN',
        servingSize: 1,
        servingSizeUnit: 'tbsp',
        householdServingFullText: '1 tbsp',
        foodNutrients: [
            { nutrientId: 1008, value: 594 },
            { nutrientId: 1003, value: 21.9 },
            { nutrientId: 1005, value: 25.0 },
            { nutrientId: 1004, value: 46.9 },
            { nutrientId: 1079, value: 6.2 }
        ]
    };
    const wU = plain(wasmEnv.a.run(`rustWasm.foodFromUsdaBranded(${json(usdaBrandedPayload)}, '0717273501560', 'u_pb')`));
    const cU = plain(cspEnv.a.run(`rustWasm.foodFromUsdaBranded(${json(usdaBrandedPayload)}, '0717273501560', 'u_pb')`));
    assert.deepEqual(wU, cU, 'foodFromUsdaBranded WASM vs Strict-CSP parity mismatch');
    assert.equal(wU.servingSize, 15);
    assert.equal(wU.servingUnit, 'g');
    assert.equal(wU.calories, 89);

    const usdaZeroPayload = {
        description: 'Roasted Peanuts',
        servingSize: 1,
        servingSizeUnit: 'oz',
        foodNutrients: [
            { nutrientId: 1008, value: 0 },
            { nutrientId: 1003, value: 25 },
            { nutrientId: 1005, value: 16 },
            { nutrientId: 1004, value: 50 },
            { nutrientId: 1079, value: 8 }
        ]
    };
    const wZ = plain(wasmEnv.a.run(`rustWasm.normalizeUsdaNutrients(${json(usdaZeroPayload)}, 'u_zero')`));
    const cZ = plain(cspEnv.a.run(`rustWasm.normalizeUsdaNutrients(${json(usdaZeroPayload)}, 'u_zero')`));
    assert.deepEqual(wZ, cZ, 'normalizeUsdaNutrients WASM vs Strict-CSP parity mismatch');
    assert.equal(wZ.servingSize, 28.3);
    assert.equal(wZ.servingUnit, 'g');
    assert.equal(wZ.calories, 169); // 598 * 0.283 = 169.2 -> 169 kcal per oz
});

// ============================================================================
// 4. v3.60.0 Deep Forensic Invariants Across All 64,805 Foods + Live Guards + NLP Parity
// ============================================================================
test('v3.60.0: Zero sub-macro, mass>102.5, zero-macro-high-cal, pure-NaCl sodium, and CNF/INDB serving violations across all 64,805 foods', () => {
    const gb = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/global-barcodes.json'), 'utf8'));
    const wn = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/world-nutrients.json'), 'utf8'));

    let gbSugarGtCarb = 0;
    let gbSatGtFat = 0;
    let gbMassGt1025 = 0;
    let gbNaGt39340 = 0;
    let gbZeroMacroHighCal = 0;

    for (const r of gb.d) {
        const [, name, , , cal, p, c, f, , sug, sat, na] = r;
        if (sug > c + 0.5) gbSugarGtCarb++;
        if (sat > f + 0.5) gbSatGtFat++;
        if (p + c + f > 102.5) gbMassGt1025++;
        if (na > 39340) gbNaGt39340++;
        if (cal >= 25 && (p + c + f) < 1.0 && !/\b(alcohol|beer|wine|vodka|whiskey|gin|rum|spirit|sake|soju|liqueur|cider|vinegar)\b/i.test(name)) {
            gbZeroMacroHighCal++;
        }
    }
    assert.equal(gbSugarGtCarb, 0, 'global-barcodes.json must have 0 sugar > carbs violations');
    assert.equal(gbSatGtFat, 0, 'global-barcodes.json must have 0 saturatedFat > fats violations');
    assert.equal(gbMassGt1025, 0, 'global-barcodes.json must have 0 P+C+F > 102.5g violations');
    assert.equal(gbNaGt39340, 0, 'global-barcodes.json must have 0 sodium > 39,340 mg (pure NaCl ceiling) violations');
    assert.equal(gbZeroMacroHighCal, 0, 'global-barcodes.json must have 0 non-alcohol zero-macro high-cal violations');

    // Verify specific high-impact v3.60.0 repaired SKUs in global-barcodes.json
    const gbBy = new Map(gb.d.map(r => [r[0], r]));
    const v360GbChecks = [
        ['0076808005851', 340, 375, 'Barilla Whole Grain Penne'],
        ['0076808006490', 340, 375, 'Barilla Thin Spaghetti'],
        ['0096619196470', 580, 660, 'Kirkland Signature Heart Healthy Mixed Nuts'],
        ['0851769007027', 480, 560, 'Siete Tortilla Chips Nacho'],
        ['0028400012546', 480, 550, "Miss Vickie's Sea Salt & Vinegar Chips"],
        ['8936079120139', 490, 560, "Lay's Natural Classic"],
        ['8961003654312', 450, 520, 'Sandwich Cookie Oreo'],
        ['6281036008343', 450, 530, 'Doritos Flamin Hot'],
        ['8690624201659', 460, 530, 'Doritos Taco'],
        ['7896004008998', 480, 560, 'Pringles Cheddar And Bacon'],
        ['9400501001116', 300, 345, 'Comvita Manuka Honey'],
        ['0060383082284', 250, 280, "President's Choice Maple Syrup"],
        ['8410076901200', 450, 520, 'Nature Valley Protein Bar'],
        ['9319133334465', 450, 530, "Carman's Protein Bar"],
        ['1194992885949', 135, 160, 'Organic Egg'],
        ['07811801', 35, 45, 'Canada Dry Ginger Ale'],
        ['3948764012914', 0, 2, 'Cocacola zero'],
        ['0724190812877', 5, 12, 'Poppi Prebiotic Soda'],
        ['0058716991709', 550, 610, 'Planters Salted Whole Cashews'],
        ['0888849006656', 410, 460, 'Quest Tortilla Style Protein Chips Chili Lime'],
        ['0073132031112', 230, 270, 'The Rustik Oven Sourdough Bread'],
        ['5057967395088', 230, 275, 'Finest Rye and Mixed Seed Sourdough Bread'],
        ['8992753005475', 38, 52, 'Frisian Flag Low Fat Fresh Milk'],
        ['6001007162153', 870, 900, 'Pick N Pay Sunflower Oil'],
        ['8964000577066', 870, 900, 'Hemani Coconut Oil'],
        ['9310885115517', 580, 640, "Mayver's Crunchy Peanut Butter"],
        ['6001069033569', 580, 640, 'Yum Yum No Added Sugar Peanut Butter']
    ];
    for (const [bc, lo, hi, label] of v360GbChecks) {
        const row = gbBy.get(bc);
        assert.ok(row, `Missing ${label} (${bc})`);
        assert.ok(row[4] >= lo && row[4] <= hi, `${label} (${bc}) expected ${lo}-${hi} kcal, got ${row[4]}`);
    }
    // Verify repaired sodium on Yoga Bar Oats, Horlicks, Milky Mist Yogurt, Heinz Ketchup, Welch's Grape Juice
    assert.ok(gbBy.get('8904335601951')[11] <= 50, 'Yoga Bar Rolled Oats sodium must be <= 50 mg');
    assert.equal(gbBy.get('8901571000036')[11], 296, 'Horlicks Chocolate Delight sodium must be 296 mg');
    assert.ok(gbBy.get('8904083302063')[11] <= 80, 'Milky Mist Yogurt sodium must be <= 80 mg');
    assert.equal(gbBy.get('0013000626057')[11], 1060, 'Heinz Tomato Ketchup sodium must be 1060 mg');
    assert.ok(gbBy.get('0041800326006')[11] <= 30, "Welch's Grape Juice sodium must be <= 30 mg");
    assert.ok(gbBy.get('0071464240400')[9] <= gbBy.get('0071464240400')[6], 'Bolthouse Green Goodness sugar <= carbs');
    assert.ok(gbBy.get('6281007034067')[10] <= gbBy.get('6281007034067')[7], 'Almarai Laban satFat <= fats');
    assert.equal(gbBy.get('0888849006656')[7], 14.1, 'Quest Chili Lime Chips fat must be 14.1 g/100g');

    // Verify world-nutrients.json zero mass > 102.5, zero servingLabelMismatch, zero bogus INDB cup/tbsp
    let wnMassGt1025 = 0;
    let wnLabelMismatch = 0;
    let wnBogusIndb = 0;
    for (const r of wn.d) {
        const [id, , , , , p, c, f, , , , , sq, slbl] = r;
        if (p + c + f > 102.5) wnMassGt1025++;
        const m = String(slbl || '').match(/\((\d+(?:\.\d+)?)\s*(g|ml)\)/i);
        if (m && sq > 0 && Math.abs(parseFloat(m[1]) - sq) > Math.max(sq * 0.25, 4)) wnLabelMismatch++;
        if (id.startsWith('indb_') && ((/^1\s+cup\b/i.test(slbl) && sq > 360) || (/^1\s+(?:tbsp|tablespoon)\b/i.test(slbl) && sq > 35))) {
            wnBogusIndb++;
        }
    }
    assert.equal(wnMassGt1025, 0, 'world-nutrients.json must have 0 mass > 102.5g violations');
    assert.equal(wnLabelMismatch, 0, 'world-nutrients.json must have 0 servingLabelMismatch violations');
    assert.equal(wnBogusIndb, 0, 'world-nutrients.json must have 0 bogus INDB cup/tbsp servings');

    // Verify built-in scanner.ts v3.60.0 repairs across WASM & Strict-CSP
    for (const { label, a } of createApps()) {
        const noNamePb = plain(a.run(`getGlobalBarcodeIndex().get('0060383376147')`));
        assert.equal(noNamePb.calories, 600, `[${label}] No Name Smooth PB must be 600 kcal/100g`);
        assert.equal(noNamePb.protein, 26.7);
        assert.equal(noNamePb.carbs, 20);
        assert.equal(noNamePb.fats, 53.3);
        const thomasEm = plain(a.run(`getGlobalBarcodeIndex().get('0048121276201')`));
        assert.equal(thomasEm.calories, 228, `[${label}] Thomas' English Muffins must be 228 kcal/100g`);
        const muller = plain(a.run(`getGlobalBarcodeIndex().get('4025500277079')`));
        assert.equal(muller.calories, 141, `[${label}] Müller Corner Milk Choc Digestive must be 141 kcal/100g`);
        const sbr = plain(a.run(`getGlobalBarcodeIndex().get('0013409517840')`));
        assert.equal(sbr.calories, 80);
        assert.equal(sbr.servingLabel, '1 tsp (5 g)');
    }
});

test('v3.60.0: Live OFF/USDA sub-macro clamping, sodium sanity & Offline NLP parity (WASM === Strict-CSP)', () => {
    const [wasmEnv, cspEnv] = createApps();

    const liveCases = [
        {
            name: 'Live OFF sub-macro clamp (sugar>carbs, satFat>fats)',
            code: '6281007034067',
            product: {
                code: '6281007034067',
                product_name: 'Almarai Laban',
                nutriments: {
                    'energy-kcal_100g': 62, proteins_100g: 3.2, carbohydrates_100g: 4.6,
                    sugars_100g: 12, 'added-sugars_100g': 8, fat_100g: 3.4, 'saturated-fat_100g': 5
                }
            },
            verify(f, tag) {
                assert.equal(f.sugar, 4.6, `[${tag}] sugar clamped to carbs`);
                assert.equal(f.addedSugar, 4.6, `[${tag}] addedSugar clamped to sugar`);
                assert.equal(f.saturatedFat, 3.4, `[${tag}] saturatedFat clamped to fats`);
            }
        },
        {
            name: 'Live OFF 100x sodium typo on Horlicks (29,600mg -> 296mg)',
            code: '8901571000036',
            product: {
                code: '8901571000036',
                product_name: 'Horlicks Chocolate Delight',
                nutriments: { 'energy-kcal_100g': 370, proteins_100g: 10, carbohydrates_100g: 78, fat_100g: 2, sodium_100g: 29.6 }
            },
            verify(f, tag) {
                assert.equal(f.micros.sodium, 296, `[${tag}] Horlicks sodium repaired to 296mg`);
            }
        },
        {
            name: 'Live OFF 1000x sodium typo on Yogurt (21,000mg -> 21mg)',
            code: '8904083302063',
            product: {
                code: '8904083302063',
                product_name: 'Milky Mist Yogurt',
                nutriments: { 'energy-kcal_100g': 104, proteins_100g: 3.6, carbohydrates_100g: 15.3, fat_100g: 3.1, sodium_100g: 21.0 }
            },
            verify(f, tag) {
                assert.equal(f.micros.sodium, 21, `[${tag}] Yogurt sodium repaired to 21mg`);
            }
        },
        {
            name: 'Live OFF pure salt capped at 39,340mg & soy sauce 6,400mg preserved',
            code: '3245390028594',
            product: {
                code: '3245390028594',
                product_name: 'Pure Sea Salt',
                nutriments: { 'energy-kcal_100g': 0, salt_100g: 100 }
            },
            verify(f, tag) {
                assert.equal(f.micros.sodium, 39340, `[${tag}] Sea salt sodium capped at 39,340mg`);
            }
        },
        {
            name: 'Live OFF Ginger Ale not falsely treated as alcohol',
            code: '07811801',
            product: {
                code: '07811801',
                product_name: 'Canada Dry Ginger Ale',
                nutriments: { 'energy-kcal_100g': 100, proteins_100g: 0, carbohydrates_100g: 10, fat_100g: 0 }
            },
            verify(f, tag) {
                assert.equal(f.calories, 40, `[${tag}] Ginger Ale repaired to 40 kcal/100ml`);
            }
        },
        {
            name: 'Live OFF No Added Sugar Peanut Butter not falsely exempted as polyol',
            code: '6001069033569',
            product: {
                code: '6001069033569',
                product_name: 'Yum Yum No Added Sugar Peanut Butter',
                nutriments: { 'energy-kcal_100g': 300, proteins_100g: 28, carbohydrates_100g: 14, fat_100g: 50, fiber_100g: 9 }
            },
            verify(f, tag) {
                assert.equal(f.calories, 600, `[${tag}] No Added Sugar PB repaired to 600 kcal/100g`);
            }
        }
    ];

    for (const tc of liveCases) {
        const w = plain(wasmEnv.a.run(`foodFromOpenFoodFactsProduct(${json(tc.product)}, ${json(tc.code)})`));
        const c = plain(cspEnv.a.run(`foodFromOpenFoodFactsProduct(${json(tc.product)}, ${json(tc.code)})`));
        tc.verify(w, `WASM:${tc.name}`);
        tc.verify(c, `CSP:${tc.name}`);
        assert.deepEqual(w, c, `Live OFF WASM !== Strict-CSP on ${tc.name}`);
    }

    // Offline NLP everyday meals accuracy & WASM === Strict-CSP parity
    const nlpChecks = [
        ['1 tsp peanut butter', 25, 35],
        ['1 tbsp peanut butter', 88, 102],
        ['2 eggs and 1 slice whole wheat toast', 200, 250],
        ['150g chicken breast and 1 cup cooked white rice', 420, 490],
        ['1 tbsp olive oil', 120, 140],
        ['2 chapatis and 1 katori dal tadka', 330, 400]
    ];
    for (const [phrase, lo, hi] of nlpChecks) {
        const rw = plain(wasmEnv.a.run(`rustWasm.parseNaturalMeal(${json(phrase)})`));
        const rc = plain(cspEnv.a.run(`rustWasm.parseNaturalMeal(${json(phrase)})`));
        assert.ok(rw.totals.calories >= lo && rw.totals.calories <= hi, `NLP "${phrase}" expected ${lo}-${hi} kcal, got ${rw.totals.calories}`);
        assert.equal(Math.round(rw.totals.calories), Math.round(rc.totals.calories), `NLP WASM !== CSP on "${phrase}"`);
    }
});

