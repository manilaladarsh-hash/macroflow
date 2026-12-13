const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { performance } = require('node:perf_hooks');
const { app } = require('./harness.cjs');

const plain = value => JSON.parse(JSON.stringify(value));
const json = value => JSON.stringify(value);

const VALID_CSS_TONES = new Set([
    'fruit', 'veg', 'dairy', 'egg', 'grain', 'meat', 'fish', 'nuts',
    'fat', 'sweet', 'drink', 'pack', 'quick', 'ai', 'mine', 'meal'
]);

test('M2 Indian catalog inventory, legacy preservation & sub-cuisine breadth (WASM + fallback parity)', () => {
    const a = app();
    a.run('var __fb = createMacroFlowJsFallback();');

    const wCuisines = plain(a.run('rustWasm.listCuisines()'));
    const fCuisines = plain(a.run('__fb.listCuisines()'));
    assert.deepEqual(fCuisines, wCuisines);
    assert.equal(wCuisines[0].id, 'Indian');
    assert.equal(wCuisines[0].label, 'Indian');
    assert.ok(wCuisines[0].count >= 850, `expected >= 850 Indian foods, got ${wCuisines[0].count}`);
    assert.equal(wCuisines[0].count, 866);

    const wFull = plain(a.run('rustWasm.fullStapleFoods()'));
    const fFull = plain(a.run('__fb.fullStapleFoods()'));
    assert.equal(wFull.length, fFull.length);
    assert.ok(wFull.length >= 1200, `expected >= 1200 built-in staples, got ${wFull.length}`);
    assert.equal(
        wCuisines.reduce((sum, c) => sum + c.count, 0),
        wFull.length
    );

    // searchStaplesByCuisine('', 'Indian', 2000) exact parity & count
    const wInd = plain(a.run("rustWasm.searchStaplesByCuisine('', 'Indian', 2000)"));
    const fInd = plain(a.run("__fb.searchStaplesByCuisine('', 'Indian', 2000)"));
    assert.equal(wInd.length, 866);
    assert.deepEqual(fInd.map(f => f.name), wInd.map(f => f.name));
    assert.ok(wInd.every(f => f.region === 'Indian'));

    // Zero duplicate names across all Indian foods; all 4 legacy IFCDB entries preserved
    const names = wInd.map(f => f.name.toLowerCase());
    assert.equal(new Set(names).size, wInd.length);
    for (const legacy of [
        'Paneer (Indian Cheese)',
        'Basmati Rice (Cooked)',
        'Dal (Cooked Yellow Lentils)',
        'Naan Bread'
    ]) {
        assert.ok(wInd.some(f => f.name === legacy), `missing legacy IFCDB staple: ${legacy}`);
    }

    // All 5 Indian sub-cuisines populated and verified in both WASM and fallback
    const subCuisineCounts = {
        'North Indian': 168, // 48 M2 + 1 legacy Naan Bread + 119 extended
        'South Indian': 328, // 32 M2 + 100 extended + 196 Kerala
        'West Indian': 98,   // 21 M2 + 77 extended
        'East Indian': 85    // 15 M2 + 70 extended (East & Northeast India)
    };
    for (const [sub, expectedCount] of Object.entries(subCuisineCounts)) {
        const wSub = plain(a.run(`rustWasm.searchStaplesByCuisine('', ${json(sub)}, 500)`));
        const fSub = plain(a.run(`__fb.searchStaplesByCuisine('', ${json(sub)}, 500)`));
        assert.equal(wSub.length, expectedCount, `unexpected count for '${sub}'`);
        assert.deepEqual(fSub.map(f => f.name), wSub.map(f => f.name));
        assert.ok(wSub.every(f => f.region === 'Indian' && f.cuisine === sub));
    }

    // Pan-Indian staples/street/mithai/beverages (`cuisine === 'Indian'`)
    const panIndian = wInd.filter(f => f.cuisine === 'Indian');
    assert.equal(panIndian.length, 187); // 66 M2 + 3 legacy + 118 extended
});

test('M2 DQ-10 Top-5 search recall across 47 Indian queries, spelling aliases, diacritics & zero false positives', () => {
    const a = app();
    a.run('var __fb = createMacroFlowJsFallback();');

    // [query, expectedTop5Substring, optionalExactTop1Name]
    const queries = [
        ['roti', 'Roti / Chapati', 'Roti / Chapati (Whole Wheat)'],
        ['chapati', 'Roti / Chapati', 'Roti / Chapati (Whole Wheat)'],
        ['phulka', 'Roti / Chapati', 'Roti / Chapati (Whole Wheat)'],
        ['dosa', 'Plain Dosa', 'Plain Dosa (Fermented Rice-Lentil Crepe)'],
        ['dosai', 'Plain Dosa', 'Plain Dosa (Fermented Rice-Lentil Crepe)'],
        ['idli', 'Idli (Steamed Rice Cake)', 'Idli (Steamed Rice Cake)'],
        ['idly', 'Idli (Steamed Rice Cake)', 'Idli (Steamed Rice Cake)'],
        ['biryani', 'Chicken Biryani', 'Chicken Biryani (North Indian / Lucknowi)'],
        ['butter chicken', 'Butter Chicken', 'Butter Chicken (Murgh Makhani)'],
        ['dal tadka', 'Dal Tadka', 'Dal Tadka / Dal Fry (Tempered Yellow Lentils)'],
        ['dal makhani', 'Dal Makhani', 'Dal Makhani (Creamy Black Lentils)'],
        ['chole', 'Chole / Chana Masala', 'Chole / Chana Masala (Chickpea Curry)'],
        ['chhole', 'Chole / Chana Masala', 'Chole / Chana Masala (Chickpea Curry)'],
        ['rajma', 'Rajma Masala', 'Rajma Masala (Red Kidney Bean Curry)'],
        ['palak paneer', 'Palak Paneer', 'Palak Paneer (Spinach & Paneer Curry)'],
        ['poha', 'Kanda Poha', 'Kanda Poha (Flattened Rice with Onion & Peanuts)'],
        ['upma', 'Rava Upma', 'Rava Upma (Savory Semolina Porridge)'],
        ['samosa', 'Samosa', 'Samosa (Potato & Pea Fried Pastry)'],
        ['golgappa', 'Pani Puri / Golgappa', 'Pani Puri / Golgappa (Spiced Water & Filling)'],
        ['pani puri', 'Pani Puri / Golgappa', 'Pani Puri / Golgappa (Spiced Water & Filling)'],
        ['dhokla', 'Khaman Dhokla', 'Khaman Dhokla (Steamed Chickpea Flour Cake)'],
        ['thepla', 'Methi Thepla', 'Methi Thepla (Gujarati Fenugreek Flatbread)'],
        ['vada pav', 'Vada Pav', 'Vada Pav (Spiced Potato Fritter in Bun)'],
        ['pav bhaji', 'Pav Bhaji', 'Pav Bhaji (Spiced Vegetable Mash & Buttered Pav)'],
        ['litti chokha', 'Litti Chokha', 'Litti Chokha (Bihari Roasted Sattu Dough & Mash)'],
        ['macher jhol', 'Macher Jhol', 'Macher Jhol (Bengali Fish & Potato Curry)'],
        ['momos', 'Steamed Veg Momos', 'Steamed Veg Momos (Himalayan Vegetable Dumplings)'],
        ['gulab jamun', 'Gulab Jamun', 'Gulab Jamun (Milk Solid Dumpling in Syrup)'],
        ['masala chai', 'Masala Chai (Spiced Milk Tea, Sweetened)', 'Masala Chai (Spiced Milk Tea, Sweetened)'],
        ['lassi', 'Sweet Lassi', 'Sweet Lassi (Punjabi Yogurt Drink)'],
        ['chaas', 'Chaas / Masala Buttermilk', 'Chaas / Masala Buttermilk (Spiced Curd Drink)'],
        ['dahi', 'Dahi (Plain Indian Curd)', 'Dahi (Plain Indian Curd)'],
        ['curd', 'Dahi (Plain Indian Curd)', 'Dahi (Plain Indian Curd)'],
        ['ghee', 'Ghee (Clarified Butter)', 'Ghee (Clarified Butter)'],
        ['ragi', 'Ragi (Finger Millet, Dry)', 'Ragi (Finger Millet, Dry)'],
        ['jowar', 'Jowar (Sorghum Millet, Dry)', 'Jowar (Sorghum Millet, Dry)'],
        ['bajra', 'Bajra (Pearl Millet, Dry)', 'Bajra (Pearl Millet, Dry)'],
        ['soya chunks', 'Soya Chunks / Textured Soy Protein (Dry)', 'Soya Chunks / Textured Soy Protein (Dry)'],
        // IAST diacritic queries
        ['dāl', 'Dal (Cooked Yellow Lentils)', 'Dal (Cooked Yellow Lentils)'],
        ['rājmā', 'Rajma Masala', 'Rajma Masala (Red Kidney Bean Curry)'],
        ['ḍosā', 'Plain Dosa', 'Plain Dosa (Fermented Rice-Lentil Crepe)'],
        ['ṭīkkā', 'Chicken Tikka Masala', 'Chicken Tikka Masala (Creamy Spiced Curry)'],
        // Regional & colloquial additions verified in Iteration 2
        ['pork vindaloo', 'Goan Pork Vindaloo', 'Goan Pork Vindaloo (Tangy Spiced Pork Curry)'],
        ['panipuri', 'Pani Puri / Golgappa', 'Pani Puri / Golgappa (Spiced Water & Filling)'],
        ['ladyfinger', 'Bhindi Masala', 'Bhindi Masala (Spiced Okra Sabzi)'],
        ['goat curry', 'Mutton Rogan Josh', 'Mutton Rogan Josh (Kashmiri Lamb Curry)'],
        ['aloo bhujia', 'Bhujia / Namkeen Sev', 'Bhujia / Namkeen Sev (Spiced Chickpea Noodles)']
    ];

    assert.ok(queries.length >= 38);

    for (const [q, expectedSub, expectedTop1] of queries) {
        const wHits = plain(a.run(`rustWasm.searchStaples(${json(q)}, 5)`));
        const fHits = plain(a.run(`__fb.searchStaples(${json(q)}, 5)`));
        assert.deepEqual(
            fHits.map(x => x.name),
            wHits.map(x => x.name),
            `WASM vs fallback top-5 diverged for '${q}'`
        );
        assert.ok(
            wHits.some(x => x.name.includes(expectedSub)),
            `query '${q}' missed '${expectedSub}' in top-5: ${JSON.stringify(wHits.map(x => x.name))}`
        );
        if (expectedTop1) {
            assert.equal(wHits[0].name, expectedTop1, `query '${q}' top-1 mismatch`);
        }
    }

    // Also verify secondary variants surface in top-5
    const biryaniTop5 = plain(a.run("rustWasm.searchStaples('biryani', 5)")).map(x => x.name);
    assert.ok(biryaniTop5.includes('Hyderabadi Chicken Dum Biryani'));
    const soyaTop5 = plain(a.run("rustWasm.searchStaples('soya chunks', 5)")).map(x => x.name);
    assert.ok(soyaTop5.includes('Soya Chunks (Boiled / Rehydrated)'));
    const tikkaTop5 = plain(a.run("rustWasm.searchStaples('ṭīkkā', 5)")).map(x => x.name);
    assert.ok(tikkaTop5.includes('Paneer Tikka (Tandoori Grilled)'));

    // Zero false positives on regression queries in both engines
    for (const [label, eng] of [['wasm', 'rustWasm'], ['fallback', '__fb']]) {
        const indianHits = plain(a.run(`${eng}.searchStaples('indian', 25)`));
        assert.ok(!indianHits.some(f => f.name.includes('Fish and Chips')), `[${label}] 'indian' matched Fish and Chips`);

        const ramenHits = plain(a.run(`${eng}.searchStaples('ramen', 25)`));
        assert.ok(!ramenHits.some(f => f.name.includes('Multivitamin')), `[${label}] 'ramen' matched Multivitamin`);

        const dimSumHits = plain(a.run(`${eng}.searchStaples('dim sum', 25)`));
        assert.ok(!dimSumHits.some(f => f.type === 'Condiment'), `[${label}] 'dim sum' matched Condiment`);

        const tacoHits = plain(a.run(`${eng}.searchStaples('taco', 25)`));
        assert.ok(!tacoHits.some(f => f.name.includes('Bacon')), `[${label}] 'taco' matched Bacon`);
    }

    // Iteration 3 Fix 1: Unicode & control whitespace normalization parity (NBSP, NNBSP, VT, FF)
    for (const [raw, expectedNorm, expectedStore] of [
        ['no\u00A0name', 'no name', 'nofrills'],
        ['no\u202Fname', 'no name', 'nofrills'],
        ['chicken\u00A0tikka', 'chicken tikka', 'all'],
        ['soya\u00A0chunks', 'soya chunks', 'all'],
        ['chicken\u202Ftikka', 'chicken tikka', 'all'],
        ['dal\x0btadka', 'dal tadka', 'all'],
        ['dal\x0ctadka', 'dal tadka', 'all']
    ]) {
        const wNorm = plain(a.run(`rustWasm.normalizeSmartSearchQuery(${json(raw)})`));
        const fNorm = plain(a.run(`__fb.normalizeSmartSearchQuery(${json(raw)})`));
        assert.deepEqual(fNorm, wNorm, `normalizeSmartSearchQuery diverged for ${json(raw)}`);
        assert.equal(wNorm.normalized, expectedNorm, `normalized mismatch for ${json(raw)}`);
        assert.equal(wNorm.inferredStore, expectedStore, `inferredStore mismatch for ${json(raw)}`);
    }
    for (const [wsQ, asciiQ] of [
        ['chicken\u00A0tikka', 'chicken tikka'],
        ['soya\u00A0chunks', 'soya chunks'],
        ['chicken\u202Ftikka', 'chicken tikka'],
        ['dal\x0btadka', 'dal tadka'],
        ['dal\x0ctadka', 'dal tadka']
    ]) {
        const wWs = plain(a.run(`rustWasm.searchStaples(${json(wsQ)}, 5)`)).map(x => x.name);
        const fWs = plain(a.run(`__fb.searchStaples(${json(wsQ)}, 5)`)).map(x => x.name);
        const wAsc = plain(a.run(`rustWasm.searchStaples(${json(asciiQ)}, 5)`)).map(x => x.name);
        assert.deepEqual(fWs, wWs, `searchStaples whitespace parity diverged for ${json(wsQ)}`);
        assert.deepEqual(wWs, wAsc, `searchStaples whitespace vs ASCII diverged for ${json(wsQ)}`);

        const wCui = plain(a.run(`rustWasm.searchStaplesByCuisine(${json(wsQ)}, 'Indian', 5)`)).map(x => x.name);
        const fCui = plain(a.run(`__fb.searchStaplesByCuisine(${json(wsQ)}, 'Indian', 5)`)).map(x => x.name);
        const wCuiAsc = plain(a.run(`rustWasm.searchStaplesByCuisine(${json(asciiQ)}, 'Indian', 5)`)).map(x => x.name);
        assert.deepEqual(fCui, wCui, `searchStaplesByCuisine whitespace parity diverged for ${json(wsQ)}`);
        assert.deepEqual(wCui, wCuiAsc, `searchStaplesByCuisine whitespace vs ASCII diverged for ${json(wsQ)}`);
    }
});

test('M2 DQ-11 offline NLP Indian meal parsing & strict-CSP fallback parity', () => {
    const a = app();
    a.run('var __fb = createMacroFlowJsFallback();');

    const mealCases = [
        [
            '2 rotis, 1 katori dal tadka, 100g paneer for dinner',
            'dinner',
            [
                ['Roti / Chapati (Whole Wheat)', 70],
                ['Dal Tadka / Dal Fry (Tempered Yellow Lentils)', 150],
                ['Paneer (Indian Cheese)', 100]
            ]
        ],
        [
            '2 idlis, 1 cup sambar, 1 masala dosa',
            null,
            [
                ['Idli (Steamed Rice Cake)', 80],
                ['Sambar (Lentil & Vegetable Tamarind Stew)', 185],
                ['Masala Dosa (Potato-Stuffed Crepe)', 180]
            ]
        ],
        [
            '1 plate chicken biryani',
            null,
            [['Chicken Biryani (North Indian / Lucknowi)', 300]]
        ],
        [
            '1 bowl kanda poha, 1 cup masala chai',
            null,
            [
                ['Kanda Poha (Flattened Rice with Onion & Peanuts)', 160],
                ['Masala Chai (Spiced Milk Tea, Sweetened)', 150]
            ]
        ],
        [
            '2 parathas, 1 katori dahi',
            null,
            [
                ['Plain Paratha (Whole Wheat Tawa)', 120],
                ['Dahi (Plain Indian Curd)', 150]
            ]
        ],
        [
            '1 plate pav bhaji, 1 glass chaas',
            null,
            [
                ['Pav Bhaji (Spiced Vegetable Mash & Buttered Pav)', 280],
                ['Chaas / Masala Buttermilk (Spiced Curd Drink)', 250]
            ]
        ],
        [
            '6 veg momos',
            null,
            [['Steamed Veg Momos (Himalayan Vegetable Dumplings)', 150]]
        ],
        [
            '2 gulab jamuns',
            null,
            [['Gulab Jamun (Milk Solid Dumpling in Syrup)', 100]]
        ],
        // COUNTABLE_KWS & smart_piece_grams protection cases
        [
            '1 egg bhurji, 1 egg curry, 1 puran poli, 1 chicken 65',
            null,
            [
                ['Egg Bhurji (Indian Spiced Scrambled Eggs)', 120],
                ['Egg Curry (Anda Masala Gravy)', 180],
                ['Puran Poli (Sweet Lentil-Stuffed Flatbread)', 95],
                ['Chicken 65 (Spicy Fried South Indian Chicken)', 150]
            ]
        ],
        [
            '2 rasmalai, 4 paniyaram, 2 khakhra',
            null,
            [
                ['Rasmalai (Chhena Patties in Saffron Milk)', 100],
                ['Paniyaram / Paddu (Spiced Batter Dumplings)', 100],
                ['Khakhra (Roasted Crisp Wheat Flatbread)', 30]
            ]
        ]
    ];

    for (const [input, expectedMeal, expectedItems] of mealCases) {
        const wRes = plain(a.run(`rustWasm.parseNaturalMeal(${json(input)})`));
        const fRes = plain(a.run(`__fb.parseNaturalMeal(${json(input)})`));
        assert.deepEqual(fRes, wRes, `WASM != fallback on '${input}'`);
        assert.equal(wRes.mealOverride, expectedMeal, `mealOverride mismatch on '${input}'`);
        assert.equal(wRes.items.length, expectedItems.length, `item count mismatch on '${input}'`);
        for (let i = 0; i < expectedItems.length; i++) {
            assert.equal(wRes.items[i].matched, true, `item ${i} unmatched on '${input}'`);
            assert.equal(wRes.items[i].food.name, expectedItems[i][0], `item ${i} name mismatch on '${input}'`);
            assert.equal(wRes.items[i].amount, expectedItems[i][1], `item ${i} amount mismatch on '${input}'`);
            assert.equal(Object.keys(wRes.items[i].food.micros).length, 26);
        }
    }

    // Broad alias strict-CSP parity sweep across regional Indian colloquialisms
    const aliasParitySamples = [
        '1 phulka', '1 aloo paratha', '1 garlic naan', '2 pooris', '1 bhatura',
        '1 katori dal makhani', '1 katori chole', '1 katori rajma', '1 katori palak paneer',
        '1 bowl butter chicken', '1 bowl chicken tikka masala', '2 tandoori chicken',
        '1 bowl rogan josh', '1 katori sarson ka saag', '1 katori aloo gobi',
        '1 katori bhindi masala', '1 katori baingan bharta', '1 katori raita',
        '1 plain dosa', '1 rava upma', '1 bowl ven pongal', '2 appam',
        '1 malabar parotta', '1 bowl curd rice', '1 bowl lemon rice', '1 bowl bisi bele bath',
        '1 plate hyderabadi biryani', '1 cup kaapi', '1 vada pav', '1 plate misal pav',
        '2 dhoklas', '2 theplas', '1 bhakri', '1 bowl khichdi', '1 litti chokha',
        '1 bowl macher jhol', '2 samosas', '1 plate golgappa', '1 plate bhel puri',
        '1 plate chole bhature', '2 dahi vada', '4 pakoras', '1 besan chilla',
        '30g soya chunks', '1 cup makhana', '1 papad', '2 jalebis', '2 rasgullas',
        '1 katori kheer', '1 katori gajar halwa', '1 kaju katli', '1 cup unsweetened chai',
        '1 glass mango lassi', '1 glass shikanji', '1 mug haldi doodh', '1 tsp desi ghee',
        '1 tbsp green chutney', '1 tbsp imli chutney', '1 tbsp achaar', '1 tbsp gur',
        '35g atta', '30g besan', '40g ragi', '40g jowar', '40g bajra'
    ];
    for (const phrase of aliasParitySamples) {
        const wRes = plain(a.run(`rustWasm.parseNaturalMeal(${json(phrase)})`));
        const fRes = plain(a.run(`__fb.parseNaturalMeal(${json(phrase)})`));
        assert.equal(wRes.items.length, 1, `expected 1 item for '${phrase}'`);
        assert.equal(wRes.items[0].matched, true, `WASM failed to match '${phrase}'`);
        assert.equal(fRes.items[0].matched, true, `fallback failed to match '${phrase}'`);
        assert.equal(
            fRes.items[0].food.name,
            wRes.items[0].food.name,
            `alias parity food mismatch for '${phrase}': WASM='${wRes.items[0].food.name}' vs FB='${fRes.items[0].food.name}'`
        );
        assert.equal(
            fRes.items[0].amount,
            wRes.items[0].amount,
            `alias parity amount mismatch for '${phrase}': WASM=${wRes.items[0].amount} vs FB=${fRes.items[0].amount}`
        );
    }

    // Prep-adjective strict-CSP fallback NLP parity (WASM === fallback, zero Guacamole/Oatmeal/Falafel hijacks)
    const prepAdjectiveCases = [
        ['100g fresh paneer', 'Paneer (Indian Cheese)', 100],
        ['1 plain roti', 'Roti / Chapati (Whole Wheat)', 35],
        ['1 katori plain dal', 'Dal (Cooked Yellow Lentils)', 150],
        ['1 katori fresh dahi', 'Dahi (Plain Indian Curd)', 150],
        ['1 baked samosa', 'Samosa (Potato & Pea Fried Pastry)', 85],
        ['1 fried pakora', 'Onion / Vegetable Pakora (Gram Flour Fritter)', 20],
        ['1 plain poha', 'Kanda Poha (Flattened Rice with Onion & Peanuts)', 160],
        ['1 plain upma', 'Rava Upma (Savory Semolina Porridge)', 160],
        ['1 plain khichdi', 'Khichdi / Moong Dal Khichuri (Rice & Lentils)', 220],
        ['1 plain chaas', 'Chaas / Masala Buttermilk (Spiced Curd Drink)', 250],
        ['1 fresh rasmalai', 'Rasmalai (Chhena Patties in Saffron Milk)', 50],
        ['1 fresh guacamole', 'Guacamole (Fresh)', 30],
        ['1 plain oatmeal', 'Oatmeal (Cooked, Plain)', 234],
        ['1 baked falafel', 'Falafel (Baked)', 17]
    ];
    for (const [phrase, expectedName, expectedAmt] of prepAdjectiveCases) {
        const wRes = plain(a.run(`rustWasm.parseNaturalMeal(${json(phrase)})`));
        const fRes = plain(a.run(`__fb.parseNaturalMeal(${json(phrase)})`));
        assert.deepEqual(fRes, wRes, `prep-adjective WASM != fallback for '${phrase}'`);
        assert.equal(wRes.items[0].matched, true, `unmatched '${phrase}'`);
        assert.equal(wRes.items[0].food.name, expectedName, `wrong food for '${phrase}'`);
        assert.equal(wRes.items[0].amount, expectedAmt, `wrong amount for '${phrase}'`);
    }

    // extraFoods prefix-collision parity (WASM === fallback)
    const extraCollisionCases = [
        ['1 katori chole', [{ name: 'Chole Masala Homemade', calories: 150, protein: 7, carbs: 20, fats: 4, servingSize: 100, servingUnit: 'g', servingQuantity: 150, servingLabel: '1 katori (150 g)' }]],
        ['1 katori dahi', [{ name: 'Dahi Homemade', calories: 65, protein: 3.5, carbs: 4.5, fats: 3.5, servingSize: 100, servingUnit: 'g', servingQuantity: 150, servingLabel: '1 katori (150 g)' }]],
        ['1 bowl saag paneer', [{ name: 'Saag Paneer Restaurant', calories: 180, protein: 9, carbs: 6, fats: 13, servingSize: 100, servingUnit: 'g', servingQuantity: 180, servingLabel: '1 bowl (180 g)' }]],
        ['1 bowl murgh makhani', [{ name: 'Murgh Makhani Restaurant', calories: 190, protein: 14, carbs: 7, fats: 12, servingSize: 100, servingUnit: 'g', servingQuantity: 180, servingLabel: '1 bowl (180 g)' }]]
    ];
    for (const [phrase, extra] of extraCollisionCases) {
        const wRes = plain(a.run(`rustWasm.parseNaturalMeal(${json(phrase)}, ${json(extra)})`));
        const fRes = plain(a.run(`__fb.parseNaturalMeal(${json(phrase)}, ${json(extra)})`));
        assert.deepEqual(fRes, wRes, `extraFoods parity mismatch for '${phrase}'`);
    }

    // Bajra (Pearl Millet) portion integrity (NOT hijacked to 182g pear!) + actual pear check
    for (const [phrase, expectedName, expectedAmt] of [
        ['1 bajra', 'Bajra (Pearl Millet, Dry)', 40],
        ['1 bajra flour', 'Bajra (Pearl Millet, Dry)', 40],
        ['1 pearl millet', 'Bajra (Pearl Millet, Dry)', 40],
        ['1 pear', 'Pear, Bartlett (Raw, with skin)', 178]
    ]) {
        const wRes = plain(a.run(`rustWasm.parseNaturalMeal(${json(phrase)})`));
        const fRes = plain(a.run(`__fb.parseNaturalMeal(${json(phrase)})`));
        assert.deepEqual(fRes, wRes, `portion parity mismatch for '${phrase}'`);
        assert.equal(wRes.items[0].food.name, expectedName);
        assert.equal(wRes.items[0].amount, expectedAmt);
    }
    const unlabeledPear = [{ name: 'Anjou Pear', calories: 57, protein: 0.4, carbs: 15.2, fats: 0.1, fiber: 3.1, servingSize: 100, servingUnit: 'g' }];
    const wAnjou = plain(a.run(`rustWasm.parseNaturalMeal('1 anjou pear', ${json(unlabeledPear)})`));
    const fAnjou = plain(a.run(`__fb.parseNaturalMeal('1 anjou pear', ${json(unlabeledPear)})`));
    assert.deepEqual(fAnjou, wAnjou);
    assert.equal(wAnjou.items[0].amount, 182);

    // Iteration 2 new dish & plural/regional NLP regressions
    for (const [phrase, expectedName, expectedAmt] of [
        ['1 bowl pork vindaloo', 'Goan Pork Vindaloo (Tangy Spiced Pork Curry)', 180],
        ['4 pakodas', 'Onion / Vegetable Pakora (Gram Flour Fritter)', 80],
        ['1 panipuri', 'Pani Puri / Golgappa (Spiced Water & Filling)', 25],
        ['2 dosais', 'Plain Dosa (Fermented Rice-Lentil Crepe)', 190],
        ['2 pedas', 'Kaju Katli / Milk Barfi (Cashew Fudge)', 50],
        ['1 katori ladyfinger', 'Bhindi Masala (Spiced Okra Sabzi)', 120],
        ['1 bowl goat curry', 'Mutton Rogan Josh (Kashmiri Lamb Curry)', 180],
        ['1 bowl aloo bhujia', 'Bhujia / Namkeen Sev (Spiced Chickpea Noodles)', 30]
    ]) {
        const wRes = plain(a.run(`rustWasm.parseNaturalMeal(${json(phrase)})`));
        const fRes = plain(a.run(`__fb.parseNaturalMeal(${json(phrase)})`));
        assert.deepEqual(fRes, wRes, `NLP regression parity mismatch for '${phrase}'`);
        assert.equal(wRes.items[0].matched, true, `unmatched '${phrase}'`);
        assert.equal(wRes.items[0].food.name, expectedName, `wrong food for '${phrase}'`);
        assert.equal(wRes.items[0].amount, expectedAmt, `wrong amount for '${phrase}'`);
    }

    // Iteration 3 Fix 1: NBSP / NNBSP / control whitespace NLP parity
    for (const [wsPhrase, asciiPhrase] of [
        ['1 chicken\u00A0tikka', '1 chicken tikka'],
        ['1 soya\u00A0chunks', '1 soya chunks'],
        ['1 chicken\u202Ftikka', '1 chicken tikka'],
        ['1 katori dal\x0btadka', '1 katori dal tadka'],
        ['1 katori dal\x0ctadka', '1 katori dal tadka']
    ]) {
        const wWs = plain(a.run(`rustWasm.parseNaturalMeal(${json(wsPhrase)})`));
        const fWs = plain(a.run(`__fb.parseNaturalMeal(${json(wsPhrase)})`));
        const wAsc = plain(a.run(`rustWasm.parseNaturalMeal(${json(asciiPhrase)})`));
        assert.deepEqual(fWs, wWs, `NLP whitespace parity mismatch for ${json(wsPhrase)}`);
        assert.equal(wWs.items[0].food.name, wAsc.items[0].food.name, `NLP whitespace vs ASCII food mismatch for ${json(wsPhrase)}`);
        assert.equal(wWs.items[0].amount, wAsc.items[0].amount, `NLP whitespace vs ASCII amount mismatch for ${json(wsPhrase)}`);
    }

    // Iteration 3 Fix 2: Voice-dictation / sentence-ending punctuation & quoted dish parity
    const voicePunctCases = [
        [
            '2 idlis, 1 cup sambar, 1 dosa.',
            [
                ['Idli (Steamed Rice Cake)', 80],
                ['Sambar (Lentil & Vegetable Tamarind Stew)', 185],
                ['Plain Dosa (Fermented Rice-Lentil Crepe)', 95]
            ]
        ],
        ['1 bowl poha.', [['Kanda Poha (Flattened Rice with Onion & Peanuts)', 160]]],
        ['4 pakora.', [['Onion / Vegetable Pakora (Gram Flour Fritter)', 80]]],
        ['2 bhature.', [['Bhatura (Leavened Deep-Fried Bread)', 150]]],
        ['1 "bhature"', [['Bhatura (Leavened Deep-Fried Bread)', 75]]],
        ['6 momos.', [['Steamed Veg Momos (Himalayan Vegetable Dumplings)', 150]]],
        ['1 plate biryani.', [['Chicken Biryani (North Indian / Lucknowi)', 300]]],
        ['100g soya chunks.', [['Soya Chunks / Textured Soy Protein (Dry)', 100]]],
        ['1 chicken tikka.', [['Tandoori Chicken (Roasted Spiced, Edible)', 75]]],
        ['1 glass doodh.', [['Buffalo Milk (Whole, Full Cream)', 200]]],
        ['1 bowl khichdi.', [['Khichdi / Moong Dal Khichuri (Rice & Lentils)', 220]]],
        ['2 dosai!', [['Plain Dosa (Fermented Rice-Lentil Crepe)', 190]]]
    ];
    for (const [phrase, expectedItems] of voicePunctCases) {
        const wRes = plain(a.run(`rustWasm.parseNaturalMeal(${json(phrase)})`));
        const fRes = plain(a.run(`__fb.parseNaturalMeal(${json(phrase)})`));
        assert.deepEqual(fRes, wRes, `voice-punctuation WASM != fallback for ${json(phrase)}`);
        assert.equal(wRes.items.length, expectedItems.length, `item count mismatch for ${json(phrase)}`);
        for (let i = 0; i < expectedItems.length; i++) {
            assert.equal(wRes.items[i].matched, true, `item ${i} unmatched for ${json(phrase)}`);
            assert.equal(wRes.items[i].food.name, expectedItems[i][0], `item ${i} food mismatch for ${json(phrase)}`);
            assert.equal(wRes.items[i].amount, expectedItems[i][1], `item ${i} amount mismatch for ${json(phrase)}`);
        }
    }

    // Iteration 3 Fix 3: smartPieceGrams Unicode & underscore word-boundary parity
    const boundaryExtra = [
        { name: 'anjou_pear', calories: 57, protein: 0.4, carbs: 15.2, fats: 0.1, fiber: 3.1, servingSize: 100, servingUnit: 'g', servingQuantity: 100, servingLabel: '100 g' },
        { name: 'pearé', calories: 57, protein: 0.4, carbs: 15.2, fats: 0.1, fiber: 3.1, servingSize: 100, servingUnit: 'g', servingQuantity: 100, servingLabel: '100 g' }
    ];
    for (const [phrase, expectedName, expectedAmt] of [
        ['1 anjou_pear', 'anjou_pear', 182],
        ['1 pearé', 'pearé', 100]
    ]) {
        const wRes = plain(a.run(`rustWasm.parseNaturalMeal(${json(phrase)}, ${json(boundaryExtra)})`));
        const fRes = plain(a.run(`__fb.parseNaturalMeal(${json(phrase)}, ${json(boundaryExtra)})`));
        assert.deepEqual(fRes, wRes, `smartPieceGrams boundary WASM != fallback for ${json(phrase)}`);
        assert.equal(wRes.items[0].matched, true);
        assert.equal(wRes.items[0].food.name, expectedName);
        assert.equal(wRes.items[0].amount, expectedAmt);
    }

    // Iteration 4: Stage 1 extraFoods q_match symmetry under voice-dictated trailing punctuation & quotes (WASM === fallback)
    const mkCustom = (name, unit = 'g', qty = 100, label = '1 serving (100 g)') => ({
        name,
        calories: 150,
        protein: 6,
        carbs: 18,
        fats: 5,
        fiber: 2,
        servingSize: 100,
        servingUnit: unit,
        servingQuantity: qty,
        servingLabel: label
    });
    const extraVoicePunctCases = [
        ['2 tbsp hummus.', [mkCustom('Hummus', 'g', 30, '2 tbsp (30 g)')], 'Hummus'],
        ['2 tbsp hummus.', [mkCustom('Hummus Homemade', 'g', 30, '2 tbsp (30 g)')], 'Hummus Homemade'],
        ['2 tbsp "hummus"', [mkCustom('Hummus', 'g', 30, '2 tbsp (30 g)')], 'Hummus'],
        ['100g kimchi.', [mkCustom('Kimchi', 'g', 100, '100 g')], 'Kimchi'],
        ['1 bowl "quinoa"', [mkCustom('Quinoa', 'g', 185, '1 cup (185 g)')], 'Quinoa'],
        ['1 katori chole.', [mkCustom('Chole Masala Homemade', 'g', 150, '1 katori (150 g)')], 'Chole Masala Homemade'],
        ['1 katori dahi.', [mkCustom('Dahi Homemade', 'g', 150, '1 katori (150 g)')], 'Dahi Homemade'],
        ['2 ladoo.', [mkCustom('Besan Ladoo Grandma', 'g', 40, '1 ladoo (40 g)')], 'Besan Ladoo Grandma'],
        ['1 lassi.', [mkCustom('Lassi Sweet Custom', 'ml', 250, '1 glass (250 ml)')], 'Lassi Sweet Custom'],
        ['1 chicken 65.', [mkCustom('Chicken 65 Crispy', 'g', 150, '1 serving (150 g)')], 'Chicken 65 Crispy'],
        ['1 bowl poha.', [mkCustom('Poha', 'g', 160, '1 bowl (160 g)')], 'Poha'],
        ['2 dosa.', [mkCustom('Dosa', 'g', 95, '1 dosa (95 g)')], 'Dosa'],
        ['2 dosa!', [mkCustom('Dosa', 'g', 95, '1 dosa (95 g)')], 'Dosa'],
        ['1 plate biryani.', [mkCustom('Biryani', 'g', 300, '1 plate (300 g)')], 'Biryani'],
        ['1 cup milk (2%)', [mkCustom('Milk (2%)', 'ml', 240, '1 cup (240 ml)')], 'Milk (2%)'],
        ['1 cup milk (2%).', [mkCustom('Milk (2%)', 'ml', 240, '1 cup (240 ml)')], 'Milk (2%)']
    ];
    for (const [phrase, extra, expectedName] of extraVoicePunctCases) {
        const wRes = plain(a.run(`rustWasm.parseNaturalMeal(${json(phrase)}, ${json(extra)})`));
        const fRes = plain(a.run(`__fb.parseNaturalMeal(${json(phrase)}, ${json(extra)})`));
        assert.deepEqual(fRes, wRes, `extraFoods voice-punct WASM != fallback for ${json(phrase)}`);
        assert.equal(wRes.items[0].matched, true, `extraFoods unmatched for ${json(phrase)}`);
        assert.equal(wRes.items[0].food.name, expectedName, `custom food lost to staple for ${json(phrase)}`);
    }

    // Iteration 5: >=2-char guard on cleaned in q_match (0/26 a.-z. & 0/10 0.-9. false matches, no abbreviated-unit phantoms, no & double-log)
    for (const ch of 'abcdefghijklmnopqrstuvwxyz0123456789') {
        const phrase = `${ch}.`;
        const wRes = plain(a.run(`rustWasm.parseNaturalMeal(${json(phrase)})`));
        const fRes = plain(a.run(`__fb.parseNaturalMeal(${json(phrase)})`));
        assert.deepEqual(fRes, wRes, `1-char punct WASM != fallback for ${json(phrase)}`);
        assert.equal(wRes.items[0].matched, false, `expected ${json(phrase)} unmatched, got ${wRes.items[0].food && wRes.items[0].food.name}`);
    }
    for (const phrase of ['1 a.', '1 a!', '1 b?', '1 (c)', '1 "d"', "1 'e'", '1 [f]', '1 "a".', '1 2%.', '1 5.', '1 ā.']) {
        const wRes = plain(a.run(`rustWasm.parseNaturalMeal(${json(phrase)})`));
        const fRes = plain(a.run(`__fb.parseNaturalMeal(${json(phrase)})`));
        assert.deepEqual(fRes, wRes, `1-char wrapped WASM != fallback for ${json(phrase)}`);
        assert.equal(wRes.items[0].matched, false, `expected ${json(phrase)} unmatched, got ${wRes.items[0].food && wRes.items[0].food.name}`);
    }
    for (const [phrase, firstExpected] of [
        ['2 eggs, 1 c.', 'Whole Large Egg (Raw)'],
        ['1 cup tea, 1 g.', 'Masala Chai (Spiced Milk Tea, Sweetened)'],
        ['1 tbsp olive oil, 1 t.', 'Olive Oil (Extra Virgin)'],
        ['1 egg and a.', 'Whole Large Egg (Raw)']
    ]) {
        const wRes = plain(a.run(`rustWasm.parseNaturalMeal(${json(phrase)})`));
        const fRes = plain(a.run(`__fb.parseNaturalMeal(${json(phrase)})`));
        assert.deepEqual(fRes, wRes, `abbreviated-unit WASM != fallback for ${json(phrase)}`);
        assert.equal(wRes.items.length, 2, `item count mismatch for ${json(phrase)}`);
        assert.equal(wRes.items[0].matched, true);
        assert.equal(wRes.items[0].food.name, firstExpected);
        assert.equal(wRes.items[1].matched, false, `phantom food injected for ${json(phrase)}: ${wRes.items[1].food && wRes.items[1].food.name}`);
    }
    const awExtra = [mkCustom('A&W Root Beer', 'ml', 355, '1 can (355 ml)')];
    const wAw = plain(a.run(`rustWasm.parseNaturalMeal(${json('1 can "a&w root beer"')}, ${json(awExtra)})`));
    const fAw = plain(a.run(`__fb.parseNaturalMeal(${json('1 can "a&w root beer"')}, ${json(awExtra)})`));
    assert.deepEqual(fAw, wAw, 'quoted ampersand custom brand WASM != fallback');
    assert.equal(wAw.items.length, 2);
    assert.equal(wAw.items[0].matched, false);
    assert.equal(wAw.items[1].matched, true);
    assert.equal(wAw.items[1].food.name, 'A&W Root Beer');

    const litAExtra = [mkCustom('A.', 'g', 100, '1 serving (100 g)')];
    const wLitA = plain(a.run(`rustWasm.parseNaturalMeal('1 a.', ${json(litAExtra)})`));
    const fLitA = plain(a.run(`__fb.parseNaturalMeal('1 a.', ${json(litAExtra)})`));
    assert.deepEqual(fLitA, wLitA, 'literal custom A. WASM != fallback');
    assert.equal(wLitA.items[0].matched, true);
    assert.equal(wLitA.items[0].food.name, 'A.');
});

test('M2 nutritional invariants & signature Indian micronutrient authenticity (WASM + fallback)', () => {
    const a = app();
    a.run('var __fb = createMacroFlowJsFallback();');

    const wInd = plain(a.run("rustWasm.searchStaplesByCuisine('', 'Indian', 2000)"));
    const fInd = plain(a.run("__fb.searchStaplesByCuisine('', 'Indian', 2000)"));
    assert.equal(wInd.length, 866);
    assert.equal(fInd.length, 866);

    const microVecSeen = new Map();
    for (let i = 0; i < wInd.length; i++) {
        const wf = wInd[i];
        const ff = fInd[i];
        assert.equal(ff.name, wf.name);
        assert.deepEqual(ff.micros, wf.micros, `micros diverged for '${wf.name}'`);
        assert.equal(Object.keys(wf.micros).length, 26);

        // Total Carbohydrate & netCarbs invariants
        assert.ok(wf.carbs >= wf.fiber - 0.01, `carbs < fiber for ${wf.name}`);
        assert.ok(wf.carbs >= wf.sugar - 0.01, `carbs < sugar for ${wf.name}`);
        assert.ok(wf.sugar >= wf.addedSugar - 0.01, `sugar < addedSugar for ${wf.name}`);
        const expectedNet = Math.floor(Math.max(0, wf.carbs - wf.fiber) * 10 + 0.5) / 10;
        assert.equal(wf.netCarbs, expectedNet, `netCarbs mismatch for ${wf.name}`);

        const nonzero = Object.entries(wf.micros)
            .filter(([, v]) => v > 0)
            .sort((x, y) => x[0].localeCompare(y[0]));
        assert.ok(nonzero.length >= 5, `expected >= 5 non-zero micros for ${wf.name}, got ${nonzero.length}`);
        const sig = nonzero.map(([k, v]) => `${k}:${v.toFixed(4)}`).join('|');
        assert.ok(
            !microVecSeen.has(sig),
            `duplicate micronutrient vector shared by '${microVecSeen.get(sig)}' and '${wf.name}'`
        );
        microVecSeen.set(sig, wf.name);
    }

    // Landmark Indian micronutrient authenticity ranges
    const byName = new Map(wInd.map(f => [f.name, f]));
    const get = name => {
        const item = byName.get(name);
        assert.ok(item, `missing expected Indian food '${name}'`);
        return item;
    };

    assert.ok(get('Ragi (Finger Millet, Dry)').micros.calcium >= 320);
    assert.ok(get('Ragi Mudde (Steamed Finger Millet Ball)').micros.calcium >= 100);
    assert.ok(get('Ghee (Clarified Butter)').micros.vita >= 700);
    assert.ok(get('Ghee (Clarified Butter)').micros.vite >= 2.0);
    const palak = get('Palak Paneer (Spinach & Paneer Curry)');
    assert.ok(palak.micros.vita >= 200 && palak.micros.vitk >= 180 && palak.micros.calcium >= 200 && palak.micros.iron >= 1.8);
    const saag = get('Sarson ka Saag (Punjabi Mustard Greens)');
    assert.ok(saag.micros.vita >= 240 && saag.micros.vitk >= 220 && saag.micros.vitc >= 20);
    const soya = get('Soya Chunks / Textured Soy Protein (Dry)');
    assert.ok(
        soya.protein >= 50 &&
        soya.micros.calcium >= 320 &&
        soya.micros.potassium >= 1700 &&
        soya.micros.magnesium >= 260 &&
        soya.micros.phosphorus >= 600
    );
    assert.ok(get('Indian Mango / Mixed Pickle (Achaar)').micros.sodium >= 2500);
    const papad = get('Roasted Papad (Urad Dal Crisp Wafer)');
    assert.ok(papad.micros.sodium >= 1500 && papad.protein >= 20);
    const mintChutney = get('Mint-Coriander Chutney (Hari Chutney)');
    assert.ok(mintChutney.micros.vitc >= 25 && mintChutney.micros.vitk >= 150);
    const buffMilk = get('Buffalo Milk (Whole, Full Cream)');
    assert.ok(buffMilk.micros.calcium >= 110 && buffMilk.micros.vitb12 >= 0.4);
    const dahi = get('Dahi (Plain Indian Curd)');
    assert.ok(dahi.micros.calcium >= 110 && dahi.micros.vitb12 >= 0.35);
    const jaggery = get('Jaggery (Gur / Unrefined Cane Sugar)');
    assert.ok(jaggery.micros.iron >= 9 && jaggery.micros.potassium >= 900);
    const gajar = get('Gajar ka Halwa (Carrot Milk & Ghee Pudding)');
    assert.ok(gajar.micros.vita >= 300 && gajar.micros.calcium >= 90);
    assert.ok(get('Aloo Posto (Bengali Potatoes in Poppy Seed Paste)').micros.calcium >= 150);

    // Iteration 2 animal/paneer/dairy B12 & egg calcium biological completeness
    assert.ok(get('Chicken Xacuti (Goan Roasted Coconut Curry)').micros.vitb12 >= 0.25);
    assert.ok(palak.micros.vitb12 >= 0.25);
    assert.ok(get('Matar Paneer (Peas & Paneer Curry)').micros.vitb12 >= 0.2);
    assert.ok(get('Kadai Paneer (Spiced Bell Pepper Paneer)').micros.vitb12 >= 0.2);
    assert.ok(get('Malai Kofta (Paneer-Potato Dumplings in Gravy)').micros.vitb12 >= 0.18);
    assert.ok(get('Dal Makhani (Creamy Black Lentils)').micros.vitb12 >= 0.1);
    assert.ok(get('Khandvi (Rolled Gram Flour & Yogurt Snack)').micros.vitb12 >= 0.1);
    assert.ok(get('Papdi Chaat (Crispy Wafer & Yogurt Chaat)').micros.vitb12 >= 0.12);
    assert.ok(get('Sev Puri / Dahi Puri (Crispy Chaat)').micros.vitb12 >= 0.12);
    assert.ok(get('Egg Curry (Anda Masala Gravy)').micros.calcium >= 30);
    assert.ok(get('Egg Bhurji (Indian Spiced Scrambled Eggs)').micros.calcium >= 35);
    const porkVindaloo = get('Goan Pork Vindaloo (Tangy Spiced Pork Curry)');
    assert.ok(porkVindaloo.micros.thiamin >= 0.35 && porkVindaloo.micros.vitb12 >= 0.45 && porkVindaloo.micros.selenium >= 20);

    // Hyderabadi Chicken Dum Biryani vs Lucknowi Chicken Biryani distinct micronutrient profile
    const lucknowi = get('Chicken Biryani (North Indian / Lucknowi)');
    const hyderabadi = get('Hyderabadi Chicken Dum Biryani');
    assert.ok(hyderabadi.micros.vitk >= 12 && hyderabadi.micros.folate >= 15 && hyderabadi.micros.riboflavin >= 0.1);
    const rda = plain(a.run('rustWasm.rdaProfiles().male_19_50'));
    let dot = 0, n1 = 0, n2 = 0;
    for (const k of Object.keys(lucknowi.micros)) {
        const d = rda[k] || 1;
        const v1 = (lucknowi.micros[k] || 0) / d;
        const v2 = (hyderabadi.micros[k] || 0) / d;
        dot += v1 * v2;
        n1 += v1 * v1;
        n2 += v2 * v2;
    }
    const biryaniRdaCos = dot / Math.sqrt(n1 * n2);
    assert.ok(biryaniRdaCos < 0.99, `expected differentiated Biryani RDA cosine < 0.99, got ${biryaniRdaCos}`);
});

test('M2 Micronutrient Advisor & Fallback Macro Gap Solver safety (WASM + fallback)', () => {
    const a = app();
    a.run('var __fb = createMacroFlowJsFallback();');

    const excludedTypes = new Set(['Sweet', 'Snack', 'Beverage', 'Condiment', 'Fats/Oils', 'Mixed Dish', 'Supplement']);
    const targets = plain(a.run('rustWasm.rdaProfiles().male_19_50'));
    const essentialNutrients = plain(a.run('rustWasm.micronutrientDefinitions()'))
        .filter(d => !d.isLimit)
        .map(d => d.id);
    assert.equal(essentialNutrients.length, 25);

    for (const nutrient of essentialNutrients) {
        const intakes = { ...targets, [nutrient]: 0 };
        const wAdv = plain(a.run(`rustWasm.micronutrientGapAdvice(${json({ avgIntakes: intakes, targets })})`));
        const fAdv = plain(a.run(`__fb.micronutrientGapAdvice(${json({ avgIntakes: intakes, targets })})`));
        assert.deepEqual(
            fAdv.gaps[0].topFoods.map(x => `${x.name}|${x.portionLabel}|${x.amount}`),
            wAdv.gaps[0].topFoods.map(x => `${x.name}|${x.portionLabel}|${x.amount}`),
            `advisor topFoods diverged on '${nutrient}'`
        );
        for (const tf of wAdv.gaps[0].topFoods) {
            const f = tf.food;
            if (f.region === 'Indian') {
                assert.ok(!excludedTypes.has(f.type), `Indian ${f.type} leaked into ${nutrient} advisor: ${f.name}`);
                assert.ok((Number(f.addedSugar) || 0) <= 10, `high addedSugar Indian food leaked: ${f.name}`);
            }
        }
    }

    // Strict-CSP fallback suggestMacroFillers safety across extreme high-fat/carb gap profiles
    const blockedIndianBreads = new Set([
        'Poori / Puri (Deep-Fried Whole Wheat Bread)',
        'Bhatura (Leavened Deep-Fried Bread)',
        'Luchi (Bengali Deep-Fried White Flour Bread)',
        'Amritsari Kulcha (Stuffed Tandoori Bread)',
        'Butter Naan (Tandoori Flatbread)',
        'Garlic Naan (Tandoori Butter Flatbread)',
        'Malabar Parotta (Flaky Layered Flatbread)',
        'Ghee Roti / Butter Chapati (Whole Wheat)',
        'Plain Paratha (Whole Wheat Tawa)'
    ]);
    for (const profile of [
        { remCalories: 680, remProtein: 42, remCarbs: 85, remFats: 18, remFiber: 8 },
        { remCalories: 400, remProtein: 8, remCarbs: 46, remFats: 20, remFiber: 3 },
        { remCalories: 500, remProtein: 10, remCarbs: 60, remFats: 24, remFiber: 4 },
        { remCalories: 360, remProtein: 8, remCarbs: 46, remFats: 16, remFiber: 2 }
    ]) {
        const fbFillers = plain(a.run(`__fb.suggestMacroFillers(${json(profile)})`));
        for (const sug of fbFillers.suggestions) {
            for (const item of sug.items || []) {
                assert.ok(
                    !blockedIndianBreads.has(item.name),
                    `deep-fried/stuffed/high-fat Indian bread leaked into fallback suggestMacroFillers: ${item.name}`
                );
                if (item.region === 'Indian') {
                    assert.ok(!excludedTypes.has(item.type), `excluded Indian type ${item.type} leaked: ${item.name}`);
                }
            }
        }
    }
});

test('M2 foodIcon() parity & semantic icon/tone validation for all 866 Indian foods', () => {
    const a = app();
    a.run('var __fb = createMacroFlowJsFallback();');

    const iconKeys = new Set(plain(a.run('Object.keys(MF_ICON_PATHS)')));
    const indFoods = plain(a.run("rustWasm.searchStaplesByCuisine('', 'Indian', 2000)"));
    assert.equal(indFoods.length, 866);
    const byName = new Map(indFoods.map(f => [f.name, f]));

    for (const food of indFoods) {
        const wIco = plain(a.run(`rustWasm.foodIcon(${json(food)})`));
        const fIco = plain(a.run(`__fb.foodIcon(${json(food)})`));
        assert.deepEqual(fIco, wIco, `foodIcon diverged for '${food.name}'`);
        assert.ok(VALID_CSS_TONES.has(wIco[1]), `invalid CSS tone '${wIco[1]}' for '${food.name}'`);
        assert.ok(iconKeys.has(wIco[0].replace(/^fa-/, '')), `missing MF_ICON_PATHS key '${wIco[0]}' for '${food.name}'`);
    }

    // Hot beverages -> fa-mug-hot / drink
    for (const name of [
        'Masala Chai (Spiced Milk Tea, Sweetened)',
        'Unsweetened Masala Chai (Spiced Milk Tea)',
        'South Indian Filter Coffee (With Milk & Sugar)',
        'Haldi Doodh (Golden Turmeric Milk)'
    ]) {
        assert.deepEqual(plain(a.run(`rustWasm.foodIcon(${json(byName.get(name))})`)), ['fa-mug-hot', 'drink']);
    }

    // Cold beverages -> fa-glass-water / drink
    for (const name of [
        'Sweet Lassi (Punjabi Yogurt Drink)',
        'Mango Lassi (Sweet Mango Yogurt Drink)',
        'Salted Lassi (Spiced Namkeen Yogurt Drink)',
        'Chaas / Masala Buttermilk (Spiced Curd Drink)',
        'Nimbu Pani / Shikanji (Spiced Limeade)'
    ]) {
        assert.deepEqual(plain(a.run(`rustWasm.foodIcon(${json(byName.get(name))})`)), ['fa-glass-water', 'drink']);
    }

    // Mithai -> fa-cookie / sweet
    for (const name of [
        'Gulab Jamun (Milk Solid Dumpling in Syrup)',
        'Jalebi (Crispy Fried Saffron Syrup Spiral)',
        'Rasgulla (Spongy Chhena Ball in Syrup)',
        'Rasmalai (Chhena Patties in Saffron Milk)',
        'Kaju Katli / Milk Barfi (Cashew Fudge)',
        'Gajar ka Halwa (Carrot Milk & Ghee Pudding)'
    ]) {
        assert.deepEqual(plain(a.run(`rustWasm.foodIcon(${json(byName.get(name))})`)), ['fa-cookie', 'sweet']);
    }

    // Curries -> fa-bowl-food / meal
    for (const name of [
        'Butter Chicken (Murgh Makhani)',
        'Palak Paneer (Spinach & Paneer Curry)',
        'Dal Tadka / Dal Fry (Tempered Yellow Lentils)',
        'Dal Makhani (Creamy Black Lentils)',
        'Rajma Masala (Red Kidney Bean Curry)',
        'Chole / Chana Masala (Chickpea Curry)',
        'Sambar (Lentil & Vegetable Tamarind Stew)',
        'Macher Jhol (Bengali Fish & Potato Curry)',
        'Kerala Fish Curry (Meen Coconut-Tamarind)',
        'Goan Fish Curry (Coconut & Kokum Gravy)',
        'Goan Pork Vindaloo (Tangy Spiced Pork Curry)'
    ]) {
        assert.deepEqual(plain(a.run(`rustWasm.foodIcon(${json(byName.get(name))})`)), ['fa-bowl-food', 'meal']);
    }
});

test('M2 warm Indian search latency (< 1.0 ms/query) & bundle size budget (< 2.75 MB)', () => {
    const a = app();
    const queries = [
        'roti', 'chapati', 'dosa', 'idli', 'biryani',
        'butter chicken', 'dal tadka', 'dal makhani', 'chole', 'rajma',
        'palak paneer', 'poha', 'samosa', 'golgappa', 'dhokla',
        'vada pav', 'macher jhol', 'momos', 'masala chai', 'ragi'
    ];
    // Warm STAPLE_INDEX OnceCell & V8 JIT inside VM before timing
    a.run(`(() => { const qs = ${json(queries.slice(0, 6))}; for (const q of qs) rustWasm.searchStaples(q, 25); })()`);

    const iterations = 20; // 400 warm queries inside a single VM run
    const t0 = performance.now();
    a.run(`(() => {
        const qs = ${json(queries)};
        for (let i = 0; i < ${iterations}; i++) {
            for (const q of qs) rustWasm.searchStaples(q, 25);
        }
    })()`);
    const elapsedMs = performance.now() - t0;
    const avgMs = elapsedMs / (iterations * queries.length);
    assert.ok(
        avgMs < 1.0,
        `expected average warm Indian search latency < 1.0 ms/query, measured ${avgMs.toFixed(3)} ms/query (${elapsedMs.toFixed(1)} ms / 400 queries)`
    );

    const appJsBytes = fs.statSync(path.join(__dirname, '..', 'dist', 'app.js')).size;
    assert.ok(
        appJsBytes < 3_000_000,
        `dist/app.js exceeded strict release budget (< 3,000,000 B): ${appJsBytes} B`
    );
});
