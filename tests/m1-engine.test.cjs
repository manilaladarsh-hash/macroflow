const test = require('node:test');
const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const { app } = require('./harness.cjs');

const plain = value => JSON.parse(JSON.stringify(value));
const json = value => JSON.stringify(value);

const CANONICAL_REGIONS = [
    'Indian',
    'East Asian',
    'Southeast Asian',
    'South Asian',
    'Middle Eastern',
    'European',
    'African',
    'Latin American & Caribbean',
    'North American & Oceanian',
    'Global Staple'
];

const ALLOWED_FOOD_TYPES = new Set([
    'Fruit',
    'Vegetable',
    'Meat',
    'Seafood',
    'Dairy/Eggs',
    'Grain',
    'Nuts/Seeds',
    'Legume',
    'Fats/Oils',
    'Condiment',
    'Snack',
    'Mixed Dish',
    'Beverage',
    'Sweet',
    'Supplement'
]);

const VALID_CSS_TONES = new Set([
    'fruit',
    'veg',
    'dairy',
    'egg',
    'grain',
    'meat',
    'fish',
    'nuts',
    'fat',
    'sweet',
    'drink',
    'pack',
    'quick',
    'ai',
    'mine',
    'meal'
]);

test('M1 schema metadata & legacy lock (WASM + strict-CSP fallback parity)', () => {
    const a = app();
    a.run('var __fb = createMacroFlowJsFallback();');

    const wasmInit = plain(a.run('rustWasm.initialStapleFoods()'));
    const fbInit = plain(a.run('__fb.initialStapleFoods()'));
    assert.equal(wasmInit.length, 44);
    assert.equal(fbInit.length, 44);
    assert.deepEqual(
        wasmInit.map(f => f.name),
        fbInit.map(f => f.name)
    );

    const wasmFull = plain(a.run('rustWasm.fullStapleFoods()'));
    const fbFull = plain(a.run('__fb.fullStapleFoods()'));
    assert.equal(wasmFull.length, fbFull.length);
    assert.ok(wasmFull.length >= 150, `expected >= 150 staples, got ${wasmFull.length}`);

    const microIds = plain(a.run('rustWasm.micronutrientDefinitions()')).map(m => m.id);
    assert.equal(microIds.length, 26);

    const regionSet = new Set(CANONICAL_REGIONS);
    for (let i = 0; i < wasmFull.length; i++) {
        const wf = wasmFull[i];
        const ff = fbFull[i];
        assert.equal(wf.name, ff.name);
        assert.ok(regionSet.has(wf.region), `invalid WASM region '${wf.region}' for ${wf.name}`);
        assert.equal(ff.region, wf.region);
        assert.ok(ALLOWED_FOOD_TYPES.has(wf.type), `invalid type '${wf.type}' for ${wf.name}`);
        assert.equal(ff.type, wf.type);
        assert.equal(ff.cuisine || '', wf.cuisine || '');
        assert.deepEqual(ff.aliases || [], wf.aliases || []);

        assert.equal(Object.keys(wf.micros).length, 26);
        assert.equal(Object.keys(ff.micros).length, 26);
        assert.deepEqual(ff.micros, wf.micros);
    }

    const byName = new Map(wasmFull.map(f => [f.name, f]));
    for (const indianName of [
        'Paneer (Indian Cheese)',
        'Dal (Cooked Yellow Lentils)',
        'Naan Bread',
        'Basmati Rice (Cooked)'
    ]) {
        const item = byName.get(indianName);
        assert.ok(item, `missing legacy Indian staple: ${indianName}`);
        assert.equal(item.region, 'Indian');
        assert.ok(item.cuisine && item.cuisine.length > 0);
        assert.ok(Array.isArray(item.aliases) && item.aliases.length >= 2);
    }
    assert.ok(byName.get('Dal (Cooked Yellow Lentils)').aliases.includes('daal'));
    assert.ok(byName.get('Dal (Cooked Yellow Lentils)').aliases.includes('dhal'));
    assert.ok(byName.get('Naan Bread').aliases.includes('naans'));

    for (const regionalName of [
        'Kimchi (Napa Cabbage)',
        'Bibimbap Rice Bowl (Estimated, per 100g)',
        'Hummus (Classic)',
        'Falafel (Baked)',
        'Guacamole (Fresh)',
        'Corn Tortilla',
        'Fish and Chips (Battered Cod, per 100g)',
        'Poutine (Estimated, per 100g)',
        'Stroopwafel',
        'Vegemite'
    ]) {
        const item = byName.get(regionalName);
        assert.ok(item, `missing legacy regional staple: ${regionalName}`);
        assert.notEqual(item.region, 'Global Staple');
        assert.ok(item.cuisine && item.cuisine.length > 0);
    }
});

test('M1 compact fallback bundle (zero-stripped raw MACROFLOW_FALLBACK_DATA + lazy 26-key hydration)', () => {
    const a = app();
    a.run('var __fb = createMacroFlowJsFallback();');

    assert.equal(a.run('MACROFLOW_FALLBACK_DATA.initialCount'), 44);
    assert.equal(a.run('MACROFLOW_FALLBACK_DATA.initialStaples'), undefined);

    const rawFull = plain(a.run('MACROFLOW_FALLBACK_DATA.fullStaples'));
    assert.ok(rawFull.length >= 150);
    let hasSparseEntry = false;
    for (const f of rawFull) {
        assert.equal(typeof f.micros, 'object');
        assert.ok(f.micros !== null);
        const vals = Object.values(f.micros);
        assert.ok(
            vals.every(v => typeof v === 'number' && Number.isFinite(v) && v !== 0),
            `raw fallback food '${f.name}' contained zero/invalid micro`
        );
        if (vals.length < 26) hasSparseEntry = true;
    }
    assert.equal(hasSparseEntry, true, 'expected zero-valued micros to be stripped in raw fallback data');

    // Clone isolation: mutating returned array/item must not corrupt cached staples
    a.run(`
        var __mut = __fb.fullStapleFoods();
        __mut[0].name = 'CORRUPTED';
        __mut[0].micros.iron = 99999;
    `);
    const fresh = plain(a.run('__fb.fullStapleFoods()'));
    assert.notEqual(fresh[0].name, 'CORRUPTED');
    assert.notEqual(fresh[0].micros.iron, 99999);
    assert.equal(Object.keys(fresh[0].micros).length, 26);
});

test('M1 multi-script diacritic folding, alias/cuisine/region search & false-positive regressions (WASM + fallback parity)', () => {
    const a = app();
    a.run('var __fb = createMacroFlowJsFallback();');

    const syntheticDb = [
        { name: 'Pho Bo (Beef Noodle Soup)', calories: 95, protein: 7, carbs: 11, fats: 2.5, servingSize: 100, servingUnit: 'g' },
        { name: 'Banh Mi (Vietnamese Baguette)', calories: 235, protein: 10, carbs: 32, fats: 7, servingSize: 100, servingUnit: 'g' },
        { name: 'Gyoza (Pan-Fried Dumplings)', calories: 215, protein: 9, carbs: 26, fats: 8, servingSize: 100, servingUnit: 'g' },
        { name: 'Doner Kebab', calories: 225, protein: 16, carbs: 14, fats: 11, servingSize: 100, servingUnit: 'g' },
        { name: 'Paczki (Polish Doughnut)', calories: 365, protein: 6, carbs: 52, fats: 15, servingSize: 100, servingUnit: 'g' },
        { name: 'Pao de Queijo', calories: 310, protein: 7, carbs: 38, fats: 14, servingSize: 100, servingUnit: 'g' },
        { name: 'Smorrebrod (Open Rye Sandwich)', calories: 210, protein: 10, carbs: 24, fats: 8, servingSize: 100, servingUnit: 'g' },
        { name: 'Manti (Turkish Dumplings)', calories: 240, protein: 11, carbs: 30, fats: 8, servingSize: 100, servingUnit: 'g' },
        { name: 'Dal Tadka', calories: 118, protein: 6.5, carbs: 15, fats: 3.5, servingSize: 100, servingUnit: 'g' }
    ];

    const diacriticCases = [
        ['phở bò', 'Pho Bo'],
        ['bánh mì', 'Banh Mi'],
        ['gyōza', 'Gyoza'],
        ['döner', 'Doner Kebab'],
        ['pączki', 'Paczki'],
        ['pão de queijo', 'Pao de Queijo'],
        ['smørrebrød', 'Smorrebrod'],
        ['mantı', 'Manti'],
        ['dāl', 'Dal Tadka']
    ];

    for (const [label, eng] of [['wasm', 'rustWasm'], ['fallback', '__fb']]) {
        for (const [q, expected] of diacriticCases) {
            const hits = plain(a.run(`${eng}.localFuzzyMatches(${json(q)}, ${json(syntheticDb)})`));
            assert.ok(
                hits.length > 0 && hits[0].name.includes(expected),
                `[${label}] query '${q}' failed to rank '${expected}' first; got ${JSON.stringify(hits.map(h => h.name))}`
            );
        }

        // Alias & cuisine/region search on live staples
        for (const aliasQ of ['daal', 'dhal']) {
            const hits = plain(a.run(`${eng}.searchStaples(${json(aliasQ)}, 10)`));
            assert.ok(hits.length > 0 && hits[0].name === 'Dal (Cooked Yellow Lentils)', `[${label}] '${aliasQ}' failed`);
        }

        const indianHits = plain(a.run(`${eng}.searchStaples('indian', 25)`));
        assert.ok(indianHits.length >= 4, `[${label}] expected >=4 Indian hits`);
        assert.ok(!indianHits.some(f => f.name.includes('Fish and Chips')), `[${label}] 'indian' matched Fish and Chips`);

        // False-positive regression locks
        const ramenHits = plain(a.run(`${eng}.searchStaples('ramen', 25)`));
        assert.ok(!ramenHits.some(f => f.name.includes('Multivitamin')), `[${label}] 'ramen' matched Multivitamin`);

        const tacoHits = plain(a.run(`${eng}.searchStaples('taco', 25)`));
        assert.ok(!tacoHits.some(f => f.name.includes('Bacon')), `[${label}] 'taco' matched Bacon`);

        const dimSumHits = plain(a.run(`${eng}.searchStaples('dim sum', 25)`));
        assert.ok(!dimSumHits.some(f => f.type === 'Condiment'), `[${label}] 'dim sum' matched Condiment`);

        const phoBoHits = plain(a.run(`${eng}.searchStaples('pho bo', 25)`));
        assert.ok(!phoBoHits.some(f => f.name.includes('Bok Choy') || f.name.includes('Boiled')), `[${label}] 'pho bo' false positive`);

        const banhMiHits = plain(a.run(`${eng}.searchStaples('banh mi', 25)`));
        assert.ok(
            !banhMiHits.some(f => f.name.includes('Miso') || f.name.includes('Coconut Milk') || f.name.includes('Lamb Mince')),
            `[${label}] 'banh mi' false positive`
        );

        // Typo recall preserved
        for (const [typo, expectSub] of [
            ['chiken breast', 'chicken breast'],
            ['avacado', 'avocado'],
            ['brocoli', 'broccoli'],
            ['oatmel', 'oatmeal'],
            ['jalapeno', 'jalapeño'],
            ['café', 'café']
        ]) {
            const hits = plain(a.run(`${eng}.searchStaples(${json(typo)}, 10)`));
            assert.ok(
                hits.some(f => f.name.toLowerCase().includes(expectSub)),
                `[${label}] typo '${typo}' missed '${expectSub}'`
            );
        }

        // Apple -> Pineapple compound-suffix ranking preserved
        const appleDb = [
            { name: 'Pineapple', calories: 50, protein: 0.5, carbs: 13, fats: 0.1, servingSize: 100, servingUnit: 'g' },
            { name: 'Apple Juice', calories: 46, protein: 0.1, carbs: 11, fats: 0.1, servingSize: 100, servingUnit: 'g' },
            { name: 'Apple', calories: 52, protein: 0.3, carbs: 14, fats: 0.2, servingSize: 100, servingUnit: 'g' }
        ];
        const appleRanked = plain(a.run(`${eng}.localFuzzyMatches('apple', ${json(appleDb)})`));
        assert.deepEqual(appleRanked.map(f => f.name), ['Apple', 'Apple Juice', 'Pineapple']);
    }

    // normalizeSmartSearchQuery exact parity
    for (const q of ['pc popcoen', '2 pc chicken', 'costco mens hommes multivitamin', 'café au lait']) {
        assert.deepEqual(
            plain(a.run(`__fb.normalizeSmartSearchQuery(${json(q)})`)),
            plain(a.run(`rustWasm.normalizeSmartSearchQuery(${json(q)})`))
        );
    }
});

test('M1 searchStaplesByCuisine & listCuisines API parity (WASM + fallback)', () => {
    const a = app();
    a.run('var __fb = createMacroFlowJsFallback();');

    const wasmCuisines = plain(a.run('rustWasm.listCuisines()'));
    const fbCuisines = plain(a.run('__fb.listCuisines()'));
    assert.deepEqual(fbCuisines, wasmCuisines);
    assert.equal(wasmCuisines[0].id, 'Indian');
    assert.ok(wasmCuisines[0].count >= 4);
    assert.ok(wasmCuisines.every(c => c.count > 0));
    const totalCount = wasmCuisines.reduce((sum, c) => sum + c.count, 0);
    assert.equal(totalCount, a.run('rustWasm.fullStapleFoods().length'));

    // Browse empty query with Indian filter
    const wasmInd = plain(a.run("rustWasm.searchStaplesByCuisine('', 'Indian', 60)"));
    const fbInd = plain(a.run("__fb.searchStaplesByCuisine('', 'Indian', 60)"));
    assert.ok(wasmInd.length >= 4);
    assert.deepEqual(fbInd.map(f => f.name), wasmInd.map(f => f.name));
    assert.ok(wasmInd.every(f => f.region === 'Indian'));

    // Case-insensitive & whitespace
    assert.deepEqual(
        plain(a.run("rustWasm.searchStaplesByCuisine('', '  indian  ', 60)")).map(f => f.name),
        wasmInd.map(f => f.name)
    );
    assert.deepEqual(
        plain(a.run("__fb.searchStaplesByCuisine('', 'INDIAN', 60)")).map(f => f.name),
        wasmInd.map(f => f.name)
    );

    // Fine-grained cuisine filter
    for (const fine of ['Japanese', 'Korean', 'Chinese']) {
        const wRes = plain(a.run(`rustWasm.searchStaplesByCuisine('', ${json(fine)}, 60)`));
        const fRes = plain(a.run(`__fb.searchStaplesByCuisine('', ${json(fine)}, 60)`));
        assert.ok(wRes.length >= 2, `expected >= 2 ${fine} foods`);
        assert.deepEqual(fRes.map(f => f.name), wRes.map(f => f.name));
        assert.ok(wRes.every(f => f.cuisine === fine || f.region === fine));
    }

    // Combined query + region
    const wIndRice = plain(a.run("rustWasm.searchStaplesByCuisine('rice', 'Indian', 25)"));
    const fIndRice = plain(a.run("__fb.searchStaplesByCuisine('rice', 'Indian', 25)"));
    assert.deepEqual(fIndRice.map(f => f.name), wIndRice.map(f => f.name));
    assert.ok(wIndRice.some(f => f.name === 'Basmati Rice (Cooked)'));
    assert.ok(wIndRice.every(f => f.region === 'Indian'));

    const wEaRice = plain(a.run("rustWasm.searchStaplesByCuisine('rice', 'East Asian', 25)"));
    const fEaRice = plain(a.run("__fb.searchStaplesByCuisine('rice', 'East Asian', 25)"));
    assert.deepEqual(fEaRice.map(f => f.name), wEaRice.map(f => f.name));
    assert.ok(!wEaRice.some(f => f.name === 'Basmati Rice (Cooked)'));
    assert.ok(wEaRice.every(f => f.region === 'East Asian'));

    // Empty query + '' or 'all' returns []
    assert.deepEqual(plain(a.run("rustWasm.searchStaplesByCuisine('', '', 60)")), []);
    assert.deepEqual(plain(a.run("rustWasm.searchStaplesByCuisine('', 'all', 60)")), []);
    assert.deepEqual(plain(a.run("__fb.searchStaplesByCuisine('', '', 60)")), []);
    assert.deepEqual(plain(a.run("__fb.searchStaplesByCuisine('', 'all', 60)")), []);

    // Limit clamping
    assert.ok(plain(a.run("rustWasm.searchStaplesByCuisine('', 'Indian', 2)")).length <= 2);
    assert.ok(plain(a.run("__fb.searchStaplesByCuisine('', 'Indian', 2)")).length <= 2);
    assert.ok(plain(a.run("rustWasm.searchStaplesByCuisine('', 'Global Staple', 999)")).length <= 500);
    assert.ok(plain(a.run("__fb.searchStaplesByCuisine('', 'Global Staple', 999)")).length <= 500);
});

test('M1 search latency benchmark (< 1.0 ms/query average)', () => {
    const a = app();
    a.run("rustWasm.searchStaples('chicken', 25)");

    const queries = [
        'chiken breast',
        'avacado',
        'indian',
        'daal',
        'ramen',
        'taco',
        'dim sum',
        'banh mi',
        'paneer',
        'greek yogurt'
    ];
    const iterations = 20; // 200 queries total
    const start = performance.now();
    for (let i = 0; i < iterations; i++) {
        for (const q of queries) {
            a.run(`rustWasm.searchStaples(${json(q)}, 25)`);
        }
    }
    const elapsedMs = performance.now() - start;
    const avgMs = elapsedMs / (iterations * queries.length);
    assert.ok(
        avgMs < 1.0,
        `expected average WASM search latency < 1.0 ms/query, measured ${avgMs.toFixed(3)} ms/query (${elapsedMs.toFixed(1)} ms / 200 queries)`
    );
});

test('M1 NLP global household units, countable nouns & adjective-strip guard (WASM + fallback parity)', () => {
    const a = app();
    a.run('var __fb = createMacroFlowJsFallback();');

    const extraFoods = [
        {
            name: 'Idli',
            calories: 146,
            protein: 4.2,
            carbs: 30.2,
            fats: 0.6,
            fiber: 1.5,
            servingSize: 100,
            servingUnit: 'g',
            servingQuantity: 80,
            servingLabel: '2 idlis (80 g)'
        },
        {
            name: 'Roti',
            calories: 264,
            protein: 9.0,
            carbs: 51.0,
            fats: 2.5,
            fiber: 7.5,
            servingSize: 100,
            servingUnit: 'g',
            servingQuantity: 35,
            servingLabel: '1 roti (35 g)'
        },
        {
            name: 'Egg Fried Rice',
            calories: 165,
            protein: 5.5,
            carbs: 24.0,
            fats: 5.0,
            fiber: 1.2,
            servingSize: 100,
            servingUnit: 'g',
            servingQuantity: 200,
            servingLabel: '1 bowl (200 g)'
        },
        {
            name: 'Chicken Taco',
            calories: 210,
            protein: 14.0,
            carbs: 19.0,
            fats: 8.5,
            fiber: 2.5,
            servingSize: 100,
            servingUnit: 'g',
            servingQuantity: 85,
            servingLabel: '1 taco (85 g)'
        },
        {
            name: 'Chicken 65',
            calories: 260,
            protein: 22.0,
            carbs: 8.0,
            fats: 15.0,
            fiber: 0.5,
            servingSize: 100,
            servingUnit: 'g',
            servingQuantity: 150,
            servingLabel: '1 serving (150 g)'
        }
    ];

    for (const [label, eng] of [['wasm', 'rustWasm'], ['fallback', '__fb']]) {
        // 1 katori dal -> ~150g (NOT 198g US cup!)
        const k1 = plain(a.run(`${eng}.parseNaturalMeal('1 katori dal')`));
        assert.equal(k1.items.length, 1);
        assert.equal(k1.items[0].food.name, 'Dal (Cooked Yellow Lentils)');
        assert.ok(k1.items[0].amount >= 140 && k1.items[0].amount <= 160, `[${label}] 1 katori dal = ${k1.items[0].amount}g`);
        assert.equal(Object.keys(k1.items[0].food.micros).length, 26);

        // 2 katoris dal, 100g paneer
        const k2 = plain(a.run(`${eng}.parseNaturalMeal('2 katoris dal, 100g paneer')`));
        assert.equal(k2.items.length, 2);
        assert.equal(k2.items[0].amount, 300);
        assert.equal(k2.items[1].food.name, 'Paneer (Indian Cheese)');
        assert.equal(k2.items[1].amount, 100);

        // 1 glass whole milk -> 240ml
        const glass = plain(a.run(`${eng}.parseNaturalMeal('1 glass whole milk')`));
        assert.equal(glass.items[0].amount, 240);

        // 1 cup cafe latte -> 355ml (label "12 fl oz cup" must NOT divide by 12!)
        const latte = plain(a.run(`${eng}.parseNaturalMeal('1 cup cafe latte')`));
        assert.equal(latte.items[0].amount, 355);

        // 2 naans -> 180g
        const naans = plain(a.run(`${eng}.parseNaturalMeal('2 naans')`));
        assert.equal(naans.items[0].food.name, 'Naan Bread');
        assert.equal(naans.items[0].amount, 180);

        // Synthetic dishes with multi-piece labels, adjective-strip guard & trailing-digit guard
        const idlis = plain(a.run(`${eng}.parseNaturalMeal('2 idlis', ${json(extraFoods)})`));
        assert.equal(idlis.items[0].food.name, 'Idli');
        assert.equal(idlis.items[0].amount, 80, `[${label}] 2 idlis should scale to 80g, not 160g`);

        const rotis = plain(a.run(`${eng}.parseNaturalMeal('3 rotis', ${json(extraFoods)})`));
        assert.equal(rotis.items[0].food.name, 'Roti');
        assert.equal(rotis.items[0].amount, 105);

        const friedRice = plain(a.run(`${eng}.parseNaturalMeal('1 bowl egg fried rice', ${json(extraFoods)})`));
        assert.equal(friedRice.items[0].food.name, 'Egg Fried Rice');
        assert.equal(friedRice.items[0].amount, 200);

        const friedRiceShort = plain(a.run(`${eng}.parseNaturalMeal('1 bowl fried rice', ${json(extraFoods)})`));
        assert.equal(friedRiceShort.items[0].food.name, 'Egg Fried Rice', `[${label}] 'fried rice' should not be hijacked by plain white rice`);

        const tacos = plain(a.run(`${eng}.parseNaturalMeal('2 chicken tacos and 2 tbsp guacamole', ${json(extraFoods)})`));
        assert.equal(tacos.items.length, 2);
        assert.equal(tacos.items[0].food.name, 'Chicken Taco');
        assert.equal(tacos.items[0].amount, 170);
        assert.equal(tacos.items[1].food.name, 'Guacamole (Fresh)');
        assert.equal(tacos.items[1].amount, 30);

        const ch65 = plain(a.run(`${eng}.parseNaturalMeal('chicken 65', ${json(extraFoods)})`));
        assert.equal(ch65.items[0].food.name, 'Chicken 65');
        assert.equal(ch65.items[0].amount, 150);
    }
});

test('M1 foodIcon() parity, new types & CSS tone validity (WASM + fallback)', () => {
    const a = app();
    a.run('var __fb = createMacroFlowJsFallback();');

    const cases = [
        // 8 exact legacy tuples from tests/redesign.test.cjs
        [{ name: 'Rolled Oats (Dry)', type: 'Grain' }, ['fa-wheat-awn', 'grain']],
        [{ name: 'Greek yogurt, plain' }, ['fa-cheese', 'dairy']],
        [{ name: 'Peanut butter, creamy' }, ['fa-seedling', 'nuts']],
        [{ name: 'Nutella', type: 'Open Food Facts' }, ['fa-cookie', 'sweet']],
        [{ name: 'Chicken salad' }, ['fa-drumstick-bite', 'meat']],
        [{ name: 'Grilled salmon 150 g, rice', type: 'AI estimate' }, ['fa-wand-magic-sparkles', 'ai']],
        [{ name: 'Quick add', type: 'Quick Add' }, ['fa-bolt', 'quick']],
        [{ name: 'Mystery product', type: 'Open Food Facts' }, ['fa-basket-shopping', 'pack']],
        // New types & hot/cold beverages & collision safety
        [{ name: 'Chicken Biryani', type: 'Mixed Dish' }, ['fa-bowl-food', 'meal']],
        [{ name: 'Gulab Jamun', type: 'Sweet' }, ['fa-cookie', 'sweet']],
        [{ name: 'Masala Chai', type: 'Beverage' }, ['fa-mug-hot', 'drink']],
        [{ name: 'Mango Lassi', type: 'Beverage' }, ['fa-glass-water', 'drink']],
        [{ name: 'Paneer Tikka' }, ['fa-cheese', 'dairy']],
        [{ name: 'Paneer Bhurji' }, ['fa-cheese', 'dairy']],
        [{ name: 'Pho Bo' }, ['fa-bowl-food', 'meal']]
    ];

    for (const [food, expected] of cases) {
        assert.deepEqual(plain(a.run(`rustWasm.foodIcon(${json(food)})`)), expected);
        assert.deepEqual(plain(a.run(`__fb.foodIcon(${json(food)})`)), expected);
    }

    // Verify EVERY built-in staple returns a valid icon in MF_ICON_PATHS and a valid CSS tone on BOTH WASM & fallback
    const iconKeys = new Set(plain(a.run('Object.keys(MF_ICON_PATHS)')));
    const allStaples = plain(a.run('rustWasm.fullStapleFoods()'));
    for (const food of allStaples) {
        const wIco = plain(a.run(`rustWasm.foodIcon(${json(food)})`));
        const fIco = plain(a.run(`__fb.foodIcon(${json(food)})`));
        assert.deepEqual(fIco, wIco, `foodIcon mismatch for '${food.name}': WASM=${wIco}, FB=${fIco}`);
        assert.ok(VALID_CSS_TONES.has(wIco[1]), `invalid CSS tone '${wIco[1]}' for '${food.name}'`);
        assert.ok(iconKeys.has(wIco[0].replace(/^fa-/, '')), `missing MF_ICON_PATHS key '${wIco[0]}' for '${food.name}'`);
    }
});

test('M1 coaching & micronutrient advisor safety filtering (WASM + fallback parity)', () => {
    const a = app();
    a.run('var __fb = createMacroFlowJsFallback();');

    const excludedTypes = new Set(['Condiment', 'Fats/Oils', 'Mixed Dish', 'Supplement', 'Sweet', 'Beverage']);
    const targets = plain(a.run('rustWasm.rdaProfiles().male_19_50'));
    const lowIntakes = {};
    for (const k of Object.keys(targets)) {
        lowIntakes[k] = 0;
    }

    for (const [label, eng] of [['wasm', 'rustWasm'], ['fallback', '__fb']]) {
        const advice = plain(
            a.run(`${eng}.micronutrientGapAdvice(${json({ avgIntakes: lowIntakes, targets })})`)
        );
        assert.ok(advice.gaps.length >= 1, `[${label}] expected micronutrient gaps`);
        for (const g of advice.gaps) {
            assert.notEqual(g.id, 'sodium');
            assert.ok(g.topFoods.length >= 1);
            for (const tf of g.topFoods) {
                const f = tf.food;
                if (f.name !== 'Dark Chocolate (70% Cacao)') {
                    assert.ok(!excludedTypes.has(f.type), `[${label}] advisor returned excluded type '${f.type}' (${f.name})`);
                    assert.notEqual(f.type, 'Snack', `[${label}] advisor returned non-whitelist Snack (${f.name})`);
                    assert.ok((Number(f.addedSugar) || 0) <= 10, `[${label}] advisor returned high addedSugar (${f.name})`);
                }
            }
        }

        const fillers = plain(
            a.run(`${eng}.suggestMacroFillers(${json({ remCalories: 500, remProtein: 40, remCarbs: 45, remFats: 15 })})`)
        );
        assert.ok(fillers.suggestions.length >= 3, `[${label}] expected >= 3 macro filler suggestions`);
        for (const s of fillers.suggestions) {
            for (const it of s.items) {
                if (it.name !== 'Dark Chocolate (70% Cacao)') {
                    assert.ok(!excludedTypes.has(it.type), `[${label}] filler returned excluded type '${it.type}' (${it.name})`);
                    assert.notEqual(it.type, 'Snack', `[${label}] filler returned Snack (${it.name})`);
                }
            }
        }
    }
});

test('M1 domain.ts getExtraMutatedStapleEntries O(1) fix & searchLocalUnified cuisine/limit options', () => {
    const a = app();
    a.run(`
        setupLocalStaples();
        var __fullStapleCalls = 0;
        var __origFullStaples = rustWasm.fullStapleFoods.bind(rustWasm);
        rustWasm.fullStapleFoods = function () {
            __fullStapleCalls++;
            return __origFullStaples();
        };
    `);

    // Repeated searches must NOT invoke rustWasm.fullStapleFoods()
    a.run(`
        localFuzzyMatches('paneer');
        localFuzzyMatches('chicken');
        searchLocalUnified('rice');
        searchLocalUnified('rice', { cuisine: 'Indian' });
        searchLocalUnified('', { cuisine: 'Indian' });
    `);
    assert.equal(a.run('__fullStapleCalls'), 0, 'getExtraMutatedStapleEntries should avoid fullStapleFoods() FFI');
    assert.equal(plain(a.run('getExtraMutatedStapleEntries()')).length, 0);

    // Mutating localFoodDatabase directly is detected immediately
    a.run(`
        localFoodDatabase.push({
            name: 'Custom Sattu Protein Mix',
            calories: 220,
            protein: 20,
            carbs: 26,
            fats: 4,
            servingSize: 100,
            servingUnit: 'g'
        });
    `);
    assert.equal(plain(a.run('getExtraMutatedStapleEntries()')).length, 1);
    const customHits = plain(a.run("localFuzzyMatches('Custom Sattu Protein Mix')"));
    assert.equal(customHits[0].name, 'Custom Sattu Protein Mix');

    // searchLocalUnified cuisine & limit options
    const indRice = plain(a.run("searchLocalUnified('rice', { cuisine: 'Indian' })"));
    assert.ok(indRice.foods.some(f => f.name === 'Basmati Rice (Cooked)'));
    assert.ok(indRice.foods.every(f => f.region === 'Indian' || f.cuisine === 'Indian'));

    const indBrowse = plain(a.run("searchLocalUnified('', { cuisine: 'Indian' })"));
    assert.ok(indBrowse.foods.length >= 4);
    assert.equal(indBrowse.meals.length, 0);

    const allEmpty = plain(a.run("searchLocalUnified('', { cuisine: 'all' })"));
    assert.equal(allEmpty.foods.length, 0);

    const limited = plain(a.run("searchLocalUnified('rice', { limit: 2 })"));
    assert.ok(limited.foods.length <= 2);

    // Fractional limit 0.5 clamps to 1 instead of flooring to 0
    const fracLimited = plain(a.run("searchLocalUnified('rice', { limit: 0.5 })"));
    assert.equal(fracLimited.foods.length, 1);

    // localFuzzyMatches strictly enforces `limit` even when extras.length > 0
    a.run(`
        localFoodDatabase.push(
            { name: 'Custom Chicken 1', calories: 165, protein: 31, carbs: 0, fats: 3.6, servingSize: 100, servingUnit: 'g' },
            { name: 'Custom Chicken 2', calories: 165, protein: 31, carbs: 0, fats: 3.6, servingSize: 100, servingUnit: 'g' },
            { name: 'Custom Chicken 3', calories: 165, protein: 31, carbs: 0, fats: 3.6, servingSize: 100, servingUnit: 'g' }
        );
    `);
    const cappedFuzzy = plain(a.run("localFuzzyMatches('chicken', 2)"));
    assert.equal(cappedFuzzy.length, 2, `expected localFuzzyMatches('chicken', 2) <= 2, got ${cappedFuzzy.length}`);

    // WeakMap catches middle-index replacement with `region`, end-index replacement with `region`, and in-place `.name` mutation
    const b = app();
    b.run('setupLocalStaples();');
    b.run(`
        localFoodDatabase[50] = {
            name: 'Secret Middle Indian Dish',
            region: 'Indian',
            cuisine: 'North Indian',
            calories: 210, protein: 12, carbs: 24, fats: 7, servingSize: 100, servingUnit: 'g'
        };
        localFoodDatabase[localFoodDatabase.length - 1] = {
            name: 'Custom End Indian Dish',
            region: 'Indian',
            cuisine: 'South Indian',
            calories: 180, protein: 8, carbs: 28, fats: 4, servingSize: 100, servingUnit: 'g'
        };
        localFoodDatabase[0].name = 'Mutated First Food Name';
    `);
    const detectedNames = plain(b.run('getExtraMutatedStapleEntries()')).map(f => f.name);
    assert.ok(detectedNames.includes('Secret Middle Indian Dish'), 'missed middle replacement with region');
    assert.ok(detectedNames.includes('Custom End Indian Dish'), 'missed end replacement with region');
    assert.ok(detectedNames.includes('Mutated First Food Name'), 'missed in-place .name mutation');
    assert.equal(plain(b.run("localFuzzyMatches('Secret Middle Indian Dish')"))[0].name, 'Secret Middle Indian Dish');
    assert.equal(plain(b.run("localFuzzyMatches('Custom End Indian Dish')"))[0].name, 'Custom End Indian Dish');
    assert.equal(plain(b.run("localFuzzyMatches('Mutated First Food Name')"))[0].name, 'Mutated First Food Name');
});

test('M1 Iteration 2: zero WASM UTF-8 panics, Turkish I, Pinyin, non-Latin tokenization & u32 limit parity', () => {
    const a = app();
    a.run('var __fb = createMacroFlowJsFallback();');

    // 1. All 21 global diacritic / Devanagari / Arabic / emoji NLP strings must NEVER panic in WASM
    const utf8Meals = [
        'breakfast: 1 katori dāl',
        '1 katori dāl',
        '1 bánh mì',
        '1 phở bò',
        '2 döner',
        '2 pączki',
        '1 pão de queijo',
        '2 rājmā',
        '100g ṭīkkā',
        '100g रोटी',
        '100g حمص',
        '2 spätzle',
        '1 crème brûlée',
        '1 gyōza',
        '1 smørrebrød',
        'medium crème brûlée',
        'large phở',
        'small रोटी',
        'small dāl',
        'medium pão',
        '1 🍛 dal'
    ];
    for (const text of utf8Meals) {
        const wRes = plain(a.run(`rustWasm.parseNaturalMeal(${json(text)})`));
        const fRes = plain(a.run(`__fb.parseNaturalMeal(${json(text)})`));
        assert.equal(fRes.mealOverride, wRes.mealOverride, `mealOverride mismatch on '${text}'`);
        assert.equal(fRes.items.length, wRes.items.length, `items len mismatch on '${text}'`);
        for (let i = 0; i < wRes.items.length; i++) {
            assert.equal(fRes.items[i].matched, wRes.items[i].matched, `matched mismatch on '${text}'`);
            assert.equal(fRes.items[i].amount, wRes.items[i].amount, `amount mismatch on '${text}'`);
            assert.equal(fRes.items[i].food?.name ?? null, wRes.items[i].food?.name ?? null, `food mismatch on '${text}'`);
        }
    }
    const dalRes = plain(a.run("rustWasm.parseNaturalMeal('1 katori dāl')"));
    assert.equal(dalRes.items[0].matched, true);
    assert.equal(dalRes.items[0].food.name, 'Dal (Cooked Yellow Lentils)');
    assert.equal(dalRes.items[0].amount, 150);

    // 2. Turkish 'İ' normalizeSmartSearchQuery exact parity (no UTF-16 index shift)
    for (const q of [
        'İstanbul popcoen',
        'İstanbul pc',
        'İstanbul pc popcoen',
        'İstanbul yoghurt',
        'İ protien',
        'İzmir yoghurt'
    ]) {
        assert.deepEqual(
            plain(a.run(`__fb.normalizeSmartSearchQuery(${json(q)})`)),
            plain(a.run(`rustWasm.normalizeSmartSearchQuery(${json(q)})`)),
            `Turkish I mismatch on '${q}'`
        );
    }

    // 3. Non-Latin scripts + Chinese Pinyin + Latin Extended-A localFuzzyMatches parity
    const multiScriptDb = [
        { name: 'रोटी', calories: 264, protein: 9, carbs: 51, fats: 2.5, servingSize: 100, servingUnit: 'g' },
        { name: 'दाल', calories: 116, protein: 7, carbs: 19, fats: 1, servingSize: 100, servingUnit: 'g' },
        { name: 'حمص', calories: 166, protein: 8, carbs: 14, fats: 9, servingSize: 100, servingUnit: 'g' },
        { name: 'فلافل', calories: 333, protein: 13, carbs: 32, fats: 18, servingSize: 100, servingUnit: 'g' },
        { name: '寿司', calories: 150, protein: 6, carbs: 28, fats: 1.5, servingSize: 100, servingUnit: 'g' },
        { name: '김치', calories: 15, protein: 1.1, carbs: 2.4, fats: 0.5, servingSize: 100, servingUnit: 'g' },
        { name: 'Jiaozi (Dumplings)', calories: 215, protein: 9, carbs: 26, fats: 8, servingSize: 100, servingUnit: 'g' },
        { name: 'Mifan (Steamed Rice)', calories: 130, protein: 2.7, carbs: 28, fats: 0.3, servingSize: 100, servingUnit: 'g' },
        { name: 'Ludou (Mung Bean)', calories: 105, protein: 7, carbs: 19, fats: 0.4, servingSize: 100, servingUnit: 'g' }
    ];
    for (const [q, expected] of [
        ['रोटी', 'रोटी'],
        ['दाल', 'दाल'],
        ['حمص', 'حمص'],
        ['فلافل', 'فلافل'],
        ['寿司', '寿司'],
        ['김치', '김치'],
        ['jiǎozi', 'Jiaozi'],
        ['mǐfàn', 'Mifan'],
        ['lǜdòu', 'Ludou']
    ]) {
        const wHits = plain(a.run(`rustWasm.localFuzzyMatches(${json(q)}, ${json(multiScriptDb)})`));
        const fHits = plain(a.run(`__fb.localFuzzyMatches(${json(q)}, ${json(multiScriptDb)})`));
        assert.ok(wHits.length > 0 && wHits[0].name.includes(expected), `[wasm] '${q}' missed '${expected}'`);
        assert.deepEqual(fHits.map(x => x.name), wHits.map(x => x.name), `[fallback] '${q}' diverged from WASM`);
    }

    // 4. searchStaples u32 limit overflow clamping parity
    for (const limExpr of ['Infinity', '4294967296', '4294967297', '-5', '0.5', '10']) {
        const wRes = plain(a.run(`rustWasm.searchStaples('raw', ${limExpr})`));
        const fRes = plain(a.run(`__fb.searchStaples('raw', ${limExpr})`));
        assert.deepEqual(
            fRes.map(x => x.name),
            wRes.map(x => x.name),
            `searchStaples('raw', ${limExpr}) diverged: WASM=${wRes.length}, FB=${fRes.length}`
        );
    }
});

test('M1 Iteration 2: full strict-CSP fallback NLP parity, negative/zero qty rejection & compound-and guards', () => {
    const a = app();
    a.run('var __fb = createMacroFlowJsFallback();');

    const parityCases = [
        ['for dinner 2 eggs and 1 banana', 'dinner', [['Whole Large Egg (Raw)', 100], ['Banana (Raw)', 118]]],
        ['breakfast 3 eggs', 'breakfast', [['Whole Large Egg (Raw)', 150]]],
        ['for dinner', 'dinner', []],
        ['100g Chicken Breast (Grilled, Cooked), 1 banana', null, [['Chicken Breast (Grilled, Cooked)', 100], ['Banana (Raw)', 118]]],
        ['100g Chicken Breast (Boneless, Raw)', null, [['Chicken Breast (Boneless, Raw)', 100]]],
        ['1 bowl oatmeal with 1 banana on top', null, [['Oatmeal (Cooked, Plain)', 250], ['Banana (Raw)', 118]]],
        ['1 plate fish and cheese', null, [['Fish and Chips (Battered Cod, per 100g)', 300], ['Cheddar Cheese (Full Fat)', 28]]],
        ['- 2 eggs\n- 1 banana', null, [['Whole Large Egg (Raw)', 100], ['Banana (Raw)', 118]]],
        ['chicken breast (220g)', null, [['Chicken Breast (Grilled, Cooked)', 220]]],
        ['eggs x3', null, [['Whole Large Egg (Raw)', 150]]],
        ['milk 8 fl oz', null, [['Whole Milk (3.25% Fat)', 236.6]]],
        ['salmon 6 fl oz', null, [['Atlantic Salmon (Grilled, Cooked)', 177.4]]],
        ['a half avocado, a dozen eggs', null, [['Avocado (Hass, Raw)', 68], ['Whole Large Egg (Raw)', 600]]],
        ['eleven almonds', null, [['Whole Almonds (Raw)', 13.2]]],
        ['0% greek yogurt', null, [['Plain Greek Yogurt (Nonfat)', 170]]],
        ['plain rice', null, [['White Rice (Cooked, Japanese Short Grain)', 158]]],
        ['2 scrambled eggs', null, [['Whole Large Egg (Raw)', 100]]]
    ];

    for (const [input, expectedMeal, expectedItems] of parityCases) {
        for (const [label, eng] of [['wasm', 'rustWasm'], ['fallback', '__fb']]) {
            const res = plain(a.run(`${eng}.parseNaturalMeal(${json(input)})`));
            assert.equal(res.mealOverride, expectedMeal, `[${label}] mealOverride for '${input}'`);
            assert.equal(res.items.length, expectedItems.length, `[${label}] items.length for '${input}': ${JSON.stringify(res.items.map(i => i.food?.name))}`);
            for (let i = 0; i < expectedItems.length; i++) {
                assert.equal(res.items[i].matched, true, `[${label}] item ${i} unmatched for '${input}'`);
                assert.equal(res.items[i].food.name, expectedItems[i][0], `[${label}] item ${i} name for '${input}'`);
                assert.equal(res.items[i].amount, expectedItems[i][1], `[${label}] item ${i} amount for '${input}'`);
            }
        }
    }

    // Negative & zero quantities rejected identically as unmatched in BOTH WASM & fallback
    for (const bad of ['-5 eggs', '-100g rice', '0g chicken', '0.0g oats', '0 eggs', '0/0g chicken', 'chicken breast (0g)', 'chicken breast (-100g)', 'eggs x0']) {
        for (const [label, eng] of [['wasm', 'rustWasm'], ['fallback', '__fb']]) {
            const res = plain(a.run(`${eng}.parseNaturalMeal(${json(bad)})`));
            assert.equal(res.items.length, 1, `[${label}] expected 1 item for '${bad}'`);
            assert.equal(res.items[0].matched, false, `[${label}] '${bad}' must be unmatched`);
            assert.equal(res.items[0].food, null, `[${label}] '${bad}' food must be null`);
        }
    }
});

test('M1 Iteration 2: coaching safety (Snack/Ghee/Soy/Miso/Sweet/DarkChoc), solver latency & advisor family dedup', () => {
    const a = app();
    a.run('var __fb = createMacroFlowJsFallback();');

    const unsafeExtras = [
        { name: 'Bikaneri Bhujia Sev', type: 'Snack', calories: 560, protein: 12, carbs: 42, fats: 38, servingSize: 100, servingUnit: 'g' },
        { name: 'Homemade Ghee', type: 'Custom Import', calories: 900, protein: 0, carbs: 0, fats: 100, servingSize: 100, servingUnit: 'g' },
        { name: 'Dark Soy Sauce', type: 'Custom Import', calories: 60, protein: 10.5, carbs: 5.6, fats: 0.1, servingSize: 100, servingUnit: 'ml' },
        { name: 'Miso Paste', type: 'Legume', calories: 199, protein: 12, carbs: 26, fats: 6, servingSize: 100, servingUnit: 'g', micros: { sodium: 3728 } },
        { name: 'Jalebi Special', type: 'Indian sweet', calories: 387, protein: 4, carbs: 65, fats: 12, addedSugar: 40, servingSize: 100, servingUnit: 'g' }
    ];

    for (const [label, eng] of [['wasm', 'rustWasm'], ['fallback', '__fb']]) {
        const res1 = plain(a.run(`${eng}.suggestMacroFillers(${json({ remCalories: 560, remProtein: 12, remCarbs: 42, remFats: 38, extraFoods: unsafeExtras })})`));
        assert.ok(res1.suggestions.length >= 1, `[${label}] expected suggestions`);
        for (const s of res1.suggestions) {
            const t = s.title.toLowerCase();
            for (const badKw of ['bhujia', 'ghee', 'soy sauce', 'miso', 'jalebi', 'dark chocolate']) {
                assert.ok(!t.includes(badKw), `[${label}] unsafe filler '${s.title}' leaked`);
            }
        }

        // Dark Chocolate must NEVER appear in suggestMacroFillers even on high-fat/carb gap
        const res2 = plain(a.run(`${eng}.suggestMacroFillers(${json({ remCalories: 350, remProtein: 5, remCarbs: 28, remFats: 25 })})`));
        for (const s of res2.suggestions) {
            assert.ok(!s.title.toLowerCase().includes('dark chocolate'), `[${label}] Dark Chocolate leaked into Macro Fillers`);
        }
    }

    // WASM suggestMacroFillers latency benchmark (< 5.0 ms/call average after scalar grid optimization)
    const solverInput = json({ remCalories: 500, remProtein: 40, remCarbs: 45, remFats: 15, remFiber: 6 });
    a.run(`var __solverInput = ${solverInput}; rustWasm.suggestMacroFillers(__solverInput);`);
    const t0 = performance.now();
    a.run('for (var __i = 0; __i < 30; __i++) { rustWasm.suggestMacroFillers(__solverInput); }');
    const solverAvgMs = (performance.now() - t0) / 30;
    assert.ok(solverAvgMs < 5.0, `expected WASM suggestMacroFillers < 5.0 ms/call, measured ${solverAvgMs.toFixed(2)} ms/call`);

    // Advisor parity across ALL 25 essential nutrients: Dark Chocolate surfaces on iron (#2) and copper (#3), zero duplicate families!
    const targets = plain(a.run('rustWasm.rdaProfiles().male_19_50'));
    const essentialNutrients = plain(a.run('rustWasm.micronutrientDefinitions()'))
        .filter(d => !d.isLimit)
        .map(d => d.id);
    assert.equal(essentialNutrients.length, 25);
    for (const nutrient of essentialNutrients) {
        const intakes = { ...targets, [nutrient]: 0 };
        const wAdv = plain(a.run(`rustWasm.micronutrientGapAdvice(${json({ avgIntakes: intakes, targets })})`));
        const fAdv = plain(a.run(`__fb.micronutrientGapAdvice(${json({ avgIntakes: intakes, targets })})`));
        assert.equal(wAdv.gaps[0].id, nutrient);
        assert.equal(fAdv.gaps[0].id, nutrient);
        assert.deepEqual(
            fAdv.gaps[0].topFoods.map(x => `${x.name}|${x.portionLabel}|${x.amount}`),
            wAdv.gaps[0].topFoods.map(x => `${x.name}|${x.portionLabel}|${x.amount}`),
            `advisor topFoods diverged on '${nutrient}'`
        );
        if (nutrient === 'iron') {
            assert.equal(fAdv.gaps[0].topFoods[1].name, 'Dark Chocolate (70% Cacao)');
        }
        if (nutrient === 'copper') {
            assert.equal(fAdv.gaps[0].topFoods[2].name, 'Dark Chocolate (70% Cacao)');
        }
    }
});

test('M1 Iteration 2: normalizeNutritionObject & scaleFoodPortion WASM vs strict-CSP fallback parity', () => {
    const a = app();
    a.run('var __fb = createMacroFlowJsFallback();');

    const cases = [
        // 1. Partial/sparse micros with mixed-case/alias keys + secondary macros
        {
            name: 'Masala Oats',
            calories: 210,
            protein: 12.4,
            carbs: 28.6,
            fats: 5.2,
            'Dietary Fiber': 6.4,
            Sugars: 3.1,
            'Added Sugars': 1.2,
            'Saturated Fat': 1.1,
            servingSize: 60,
            servingUnit: 'g',
            store: 'Indian Grocery',
            type: 'Grain',
            cuisine: 'Indian',
            region: 'Indian',
            aliases: ['oats upma', 'savory oats'],
            micros: {
                Sodium: 240,
                'Vitamin D': 2.5,
                VITAMIN_B12: 0.8,
                fe: 3.4
            }
        },
        // 2. Full built-in staple food (all 26 micros + cuisine/region/aliases)
        plain(a.run("rustWasm.fullStapleFoods().find(f => f.name === 'Dal (Cooked Yellow Lentils)')")),
        // 3. Missing micros completely
        {
            name: 'Minimal Custom Food',
            calories: 150,
            protein: 10,
            carbs: 15,
            fats: 5
        }
    ];

    for (const rawFood of cases) {
        const wNorm = plain(a.run(`rustWasm.normalizeNutritionObject(${json(rawFood)}, 'fb-id-1')`));
        const fNorm = plain(a.run(`__fb.normalizeNutritionObject(${json(rawFood)}, 'fb-id-1')`));
        assert.deepEqual(fNorm, wNorm, `normalizeNutritionObject parity failed for '${rawFood.name}'`);
        assert.equal(Object.keys(fNorm.micros).length, 26, `expected 26 micros for '${rawFood.name}'`);
    }

    // scaleFoodPortion round-trip parity (portionBase prevents drift when rescaling back)
    const dal = cases[1];
    const wHalf = plain(a.run(`rustWasm.scaleFoodPortion(${json(dal)}, 50)`));
    const fHalf = plain(a.run(`__fb.scaleFoodPortion(${json(dal)}, 50)`));
    assert.deepEqual(fHalf, wHalf);
    const wBack = plain(a.run(`rustWasm.scaleFoodPortion(${json(wHalf)}, 100)`));
    const fBack = plain(a.run(`__fb.scaleFoodPortion(${json(fHalf)}, 100)`));
    assert.deepEqual(fBack, wBack);
});

test('M1 Iteration 3: Unicode alphabetic NLP, overflow/servingSize:0 safety, placement modifiers, meal-override negatives & parity polish', () => {
    const a = app();
    a.run('var __fb = createMacroFlowJsFallback();');

    // 1. Built-in M1 staple "1 gōhan" + accented global extraFoods (no ASCII regex chopping!)
    const accentedExtras = [
        { name: 'Lādoo (Besan)', calories: 470, protein: 10, carbs: 52, fats: 24, servingSize: 100, servingUnit: 'g', servingQuantity: 40, servingLabel: '1 ladoo (40 g)' },
        { name: 'Lāssi (Sweet)', calories: 85, protein: 3, carbs: 13, fats: 2.2, servingSize: 100, servingUnit: 'ml', servingQuantity: 250, servingLabel: '1 glass (250 ml)' },
        { name: 'Lǜdòu Tāng (Mung Bean Soup)', calories: 65, protein: 3.5, carbs: 12, fats: 0.4, servingSize: 100, servingUnit: 'g', servingQuantity: 250, servingLabel: '1 bowl (250 g)' },
        { name: 'Gājar Halwa', calories: 230, protein: 4, carbs: 30, fats: 10.5, servingSize: 100, servingUnit: 'g', servingQuantity: 100, servingLabel: '1 serving (100 g)' },
        { name: 'Gâteau au Chocolat', calories: 380, protein: 6, carbs: 46, fats: 19, servingSize: 100, servingUnit: 'g', servingQuantity: 90, servingLabel: '1 slice (90 g)' },
        { name: 'Smørrebrød', calories: 215, protein: 11, carbs: 22, fats: 9, servingSize: 100, servingUnit: 'g', servingQuantity: 120, servingLabel: '1 slice (120 g)' }
    ];

    const diacriticCases = [
        ['1 gōhan', [], null, [['White Rice (Cooked, Japanese Short Grain)', 158]]],
        ['2 lādoo', accentedExtras, null, [['Lādoo (Besan)', 80]]],
        ['1 lāssi', accentedExtras, null, [['Lāssi (Sweet)', 250]]],
        ['1 lǜdòu tāng', accentedExtras, null, [['Lǜdòu Tāng (Mung Bean Soup)', 250]]],
        ['1 gājar halwa', accentedExtras, null, [['Gājar Halwa', 100]]],
        ['1 gâteau au chocolat', accentedExtras, null, [['Gâteau au Chocolat', 90]]],
        ['1 smørrebrød', accentedExtras, null, [['Smørrebrød', 120]]]
    ];
    for (const [input, extras, expectedMeal, expectedItems] of diacriticCases) {
        const wRes = plain(a.run(`rustWasm.parseNaturalMeal(${json(input)}, ${json(extras)})`));
        const fRes = plain(a.run(`__fb.parseNaturalMeal(${json(input)}, ${json(extras)})`));
        assert.deepEqual(fRes, wRes, `WASM != fallback on '${input}'`);
        assert.equal(wRes.mealOverride, expectedMeal);
        assert.equal(wRes.items.length, expectedItems.length);
        assert.equal(wRes.items[0].matched, true, `'${input}' must match`);
        assert.equal(wRes.items[0].food.name, expectedItems[0][0]);
        assert.equal(wRes.items[0].amount, expectedItems[0][1]);
    }
    // "breakfast açaí bowl" must NOT slice 'a' off "açaí" as a qty indicator
    const wAcai = plain(a.run(`rustWasm.parseNaturalMeal('breakfast açaí bowl', [])`));
    const fAcai = plain(a.run(`__fb.parseNaturalMeal('breakfast açaí bowl', [])`));
    assert.deepEqual(fAcai, wAcai);
    assert.equal(wAcai.mealOverride, null);

    // 2. Zero servingSize extraFood + Infinity overflow safety (zero throws, exact WASM == fallback parity)
    const zeroSizeFood = [
        { name: 'Malformed Zero Size Food', calories: 100, protein: 10, carbs: 10, fats: 2, servingSize: 0, servingUnit: 'g', servingQuantity: 100 }
    ];
    for (const [input, extras] of [
        ['100g malformed zero size food', zeroSizeFood],
        ['1' + '0'.repeat(307) + ' kg chicken', []],
        ['9'.repeat(320) + 'g chicken', []]
    ]) {
        const wRes = plain(a.run(`rustWasm.parseNaturalMeal(${json(input)}, ${json(extras)})`));
        const fRes = plain(a.run(`__fb.parseNaturalMeal(${json(input)}, ${json(extras)})`));
        assert.deepEqual(fRes, wRes, `overflow/zero-size parity failed on '${input.slice(0, 32)}'`);
        assert.equal(wRes.items.length, 1);
        assert.equal(wRes.items[0].matched, false);
        assert.equal(wRes.items[0].food, null);
    }
    // suggestMacroFillers must NOT throw on raw { servingSize: 0 } extraFoods in either engine
    for (const [label, eng] of [['wasm', 'rustWasm'], ['fallback', '__fb']]) {
        const mf = plain(a.run(`${eng}.suggestMacroFillers(${json({ remCalories: 400, remProtein: 30, remCarbs: 35, remFats: 12, extraFoods: zeroSizeFood })})`));
        assert.ok(mf.suggestions.length >= 1, `[${label}] suggestMacroFillers must succeed with zero-size extraFood`);
        assert.ok(mf.suggestions.every(s => !s.title.includes('Malformed Zero Size')), `[${label}] zero-size extraFood leaked`);
    }
    // scaleFoodPortion rejects array portionBase & macro overflow matching Rust
    const arrPbFood = { name: 'Test Oats', calories: 150, protein: 5, carbs: 27, fats: 3, servingSize: 40, servingUnit: 'g', portionBase: [1, 2, 3] };
    assert.deepEqual(
        plain(a.run(`__fb.scaleFoodPortion(${json(arrPbFood)}, 80)`)),
        plain(a.run(`rustWasm.scaleFoodPortion(${json(arrPbFood)}, 80)`))
    );
    const hugeMacroFood = { name: 'Overflow Test', calories: 1e300, protein: 10, carbs: 10, fats: 10, servingSize: 1, servingUnit: 'g', micros: {} };
    assert.throws(() => a.run(`__fb.scaleFoodPortion(${json(hugeMacroFood)}, 1e20)`), /Amount is too large/);
    assert.throws(() => a.run(`rustWasm.scaleFoodPortion(${json(hugeMacroFood)}, 1e20)`), /Amount is too large/);

    // 3. Trailing "on top" / "on the side" stripping (NO phantom Top Sirloin Steak or Peanut Butter)
    const placementCases = [
        ['1 bowl oatmeal with 1 blueberry on top', [['Oatmeal (Cooked, Plain)', 250], ['Blueberries (Raw)', 148]]],
        ['1 bowl oatmeal with 1 strawberry on top', [['Oatmeal (Cooked, Plain)', 250], ['Strawberries (Raw)', 152]]],
        ['1 bowl oatmeal with 1 raspberry on top', [['Oatmeal (Cooked, Plain)', 250], ['Raspberries (Raw)', 123]]],
        ['1 bowl oatmeal with 1 blackberry on top', [['Oatmeal (Cooked, Plain)', 250], ['Blackberries (Raw)', 144]]],
        ['1 bowl dal with 1 tbsp butter on top', [['Dal (Cooked Yellow Lentils)', 250], ['Butter (Salted, Sweet Cream)', 14]]],
        ['1 bowl oatmeal with 1 almond on top', [['Oatmeal (Cooked, Plain)', 250], ['Whole Almonds (Raw)', 1.2]]],
        ['1 egg with 1 blueberry on the side', [['Whole Large Egg (Raw)', 50], ['Blueberries (Raw)', 148]]],
        ['1 banana with peanut butter on top', [['Banana (Raw)', 118], ['Peanut Butter (Creamy)', 32]]],
        ['1 banana with peanut butter on the side', [['Banana (Raw)', 118], ['Peanut Butter (Creamy)', 32]]]
    ];
    for (const [input, expectedItems] of placementCases) {
        const wRes = plain(a.run(`rustWasm.parseNaturalMeal(${json(input)})`));
        const fRes = plain(a.run(`__fb.parseNaturalMeal(${json(input)})`));
        assert.deepEqual(fRes, wRes, `placement modifier parity failed on '${input}'`);
        assert.equal(wRes.items.length, expectedItems.length, `items len for '${input}'`);
        for (let i = 0; i < expectedItems.length; i++) {
            assert.equal(wRes.items[i].matched, true, `item ${i} matched for '${input}'`);
            assert.equal(wRes.items[i].food.name, expectedItems[i][0], `item ${i} name for '${input}'`);
            assert.equal(wRes.items[i].amount, expectedItems[i][1], `item ${i} amount for '${input}'`);
        }
    }

    // 4. Meal-override negative-quantity preservation vs dash-space separators (exact WASM == Fallback parity)
    for (const [input, slot] of [
        ['breakfast: -5 eggs', 'breakfast'],
        ['for dinner -5 eggs', 'dinner'],
        ['for dinner: -100g rice', 'dinner'],
        ['breakfast -2 eggs', 'breakfast'],
        ['at lunch -1 banana', 'lunch'],
        ['breakfast −2 eggs', 'breakfast']
    ]) {
        const wRes = plain(a.run(`rustWasm.parseNaturalMeal(${json(input)})`));
        const fRes = plain(a.run(`__fb.parseNaturalMeal(${json(input)})`));
        assert.deepEqual(fRes, wRes, `meal-override negative parity failed on '${input}'`);
        assert.equal(wRes.mealOverride, slot);
        assert.equal(wRes.items.length, 1);
        assert.equal(wRes.items[0].matched, false);
        assert.equal(wRes.items[0].food, null);
    }
    for (const [input, slot] of [
        ['dinner - 2 eggs', 'dinner'],
        ['breakfast: - 2 eggs', 'breakfast']
    ]) {
        const wRes = plain(a.run(`rustWasm.parseNaturalMeal(${json(input)})`));
        const fRes = plain(a.run(`__fb.parseNaturalMeal(${json(input)})`));
        assert.deepEqual(fRes, wRes, `meal-override dash-space parity failed on '${input}'`);
        assert.equal(wRes.mealOverride, slot);
        assert.equal(wRes.items[0].matched, true);
        assert.equal(wRes.items[0].food.name, 'Whole Large Egg (Raw)');
        assert.equal(wRes.items[0].amount, 100);
    }

    // 5. P2/P3 parity polish: x.5 / xNaN / xinf, flexible fl.oz / fl  oz, tab mixed fractions & of\t
    for (const [input, expectedName, expectedAmt] of [
        ['eggs x.5', 'Whole Large Egg (Raw)', 25],
        ['milk 8 fl.oz', 'Whole Milk (3.25% Fat)', 236.6],
        ['milk 8 fl  oz', 'Whole Milk (3.25% Fat)', 236.6],
        ['milk 8 fl   oz', 'Whole Milk (3.25% Fat)', 236.6],
        ['1\t½ cups oats', 'Rolled Oats (Dry)', 120],
        ['1\t1/2 cups oats', 'Rolled Oats (Dry)', 120],
        ['cup of\toats', 'Rolled Oats (Dry)', 80]
    ]) {
        const wRes = plain(a.run(`rustWasm.parseNaturalMeal(${json(input)})`));
        const fRes = plain(a.run(`__fb.parseNaturalMeal(${json(input)})`));
        assert.deepEqual(fRes, wRes, `polish parity failed on '${input}'`);
        assert.equal(wRes.items[0].matched, true);
        assert.equal(wRes.items[0].food.name, expectedName);
        assert.equal(wRes.items[0].amount, expectedAmt);
    }
    for (const badX of ['eggs xNaN', 'eggs xinf', 'eggs xInfinity']) {
        const wRes = plain(a.run(`rustWasm.parseNaturalMeal(${json(badX)})`));
        const fRes = plain(a.run(`__fb.parseNaturalMeal(${json(badX)})`));
        assert.deepEqual(fRes, wRes, `bad x multiplier parity failed on '${badX}'`);
        assert.equal(wRes.items[0].matched, false);
        assert.equal(wRes.items[0].food, null);
    }
});


