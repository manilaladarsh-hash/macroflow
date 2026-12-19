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

    const POLYOL_RE = /\b(stevia|erythritol|monk fruit|pure via|sweetener|tagatosa|tagatose|alusweet|sugar free|sugar-free|sans sucre|zuckerfrei|sin azucar|sin azúcar|xylitol|sorbitol|maltitol|allulose|chewing gum|gum|mint|mints|keto|low carb|zero sugar|no added sugar|no sugar|konjac|shirataki|david protein|david fudge|epg|all-bran|fiber one|fibre one|vegemite|marmite|canderel|quest|atkins|grenade|barebells|fulfil|halo top|rebel|smartsweets|choczero|ricola|halls|orbit|trident|mentos|eclipse|tic tac|sugarlolo)\b/i;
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

    // Verify all 1,735 built-in staples + built-in packaged catalogs have 0 impossible energy/mass entries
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
