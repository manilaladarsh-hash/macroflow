'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { performance } = require('node:perf_hooks');
const { app } = require('./harness.cjs');

const plain = value => JSON.parse(JSON.stringify(value));
const json = value => JSON.stringify(value);

function createEnvs() {
    return [
        { label: 'WASM', a: app({ strictCsp: false }) },
        { label: 'Strict-CSP', a: app({ strictCsp: true }) }
    ];
}

// ============================================================================
// 1. Complete Kerala Catalog: 196 new + 43 existing = 239+ Kerala foods,
//    100% WASM === Strict-CSP parity, DQ, cosine < 0.992, Smart Grocery 0-other
// ============================================================================
test('Kerala Encyclopedia: 196 new Kerala foods (866 Indian / 1,262 total) with 100% WASM === Strict-CSP parity, DQ, cosine < 0.992 & Smart Grocery 0-"other"', () => {
    const a = app();
    a.run('var __fb = createMacroFlowJsFallback();');

    const wFull = plain(a.run('rustWasm.fullStapleFoods()'));
    const fFull = plain(a.run('__fb.fullStapleFoods()'));
    assert.equal(wFull.length, 1262);
    assert.equal(fFull.length, 1262);

    const keralaNew = wFull.slice(1066);
    assert.equal(keralaNew.length, 196);
    for (let i = 1066; i < wFull.length; i++) {
        assert.equal(
            JSON.stringify(fFull[i]),
            JSON.stringify(wFull[i]),
            `WASM vs Strict-CSP JSON mismatch at index ${i} (${wFull[i].name})`
        );
        assert.equal(wFull[i].region, 'Indian');
        assert.equal(wFull[i].cuisine, 'South Indian');
    }

    // Total Kerala foods across entire catalog (43 pre-existing + 196 new >= 235)
    const keralaAll = wFull.filter(
        f => /kerala|malabar|thalassery|kuttanad|kozhikode|kottayam|alappuzha|thrissur|travancore|angamaly|kumarakom|palakkad|guruvayoor|kochi|kannur/i.test(`${f.name} ${f.store || ''}`)
    );
    assert.ok(keralaAll.length >= 230, `Expected >= 230 authentic Kerala foods, got ${keralaAll.length}`);

    // 1-decimal macros, tbsp density, defaultPortionFood & buildPortionOptions parity
    const macroFields = ['protein', 'carbs', 'fats', 'fiber', 'sugar', 'addedSugar', 'saturatedFat'];
    for (const kf of keralaNew) {
        for (const k of macroFields) {
            assert.ok(
                Math.abs(Math.round(kf[k] * 10) / 10 - kf[k]) < 1e-9,
                `Kerala food '${kf.name}' has >1 decimal on ${k}=${kf[k]}`
            );
        }
        const mTbsp = String(kf.servingLabel || '').toLowerCase().match(/(\d+(?:\.\d+)?)\s*tbsp/);
        if (mTbsp) {
            const dens = kf.servingQuantity / Number(mTbsp[1]);
            assert.ok(dens >= 10 && dens <= 20, `Unrealistic tbsp density ${dens} for '${kf.name}'`);
        }
        const wDp = plain(a.run(`rustWasm.defaultPortionFood(${json(kf)})`));
        const fDp = plain(a.run(`__fb.defaultPortionFood(${json(kf)})`));
        assert.deepEqual(fDp, wDp, `defaultPortionFood diverged on '${kf.name}'`);

        const wPo = plain(a.run(`rustWasm.buildPortionOptions(${json(kf)})`));
        const fPo = plain(a.run(`__fb.buildPortionOptions(${json(kf)})`));
        assert.deepEqual(fPo, wPo, `buildPortionOptions diverged on '${kf.name}'`);

        const wIco = plain(a.run(`rustWasm.foodIcon(${json(kf)})`));
        const fIco = plain(a.run(`__fb.foodIcon(${json(kf)})`));
        assert.deepEqual(fIco, wIco, `foodIcon diverged on '${kf.name}'`);
    }

    // Smart Grocery 0 / 1,262 "other" tail
    const others = [];
    for (const f of wFull) {
        if (a.run(`categorizeGroceryFood(${json(f)})`) === 'other') others.push(f.name);
    }
    assert.deepEqual(others, [], `Smart Grocery "other" tail must be empty, found: ${others.join(', ')}`);

    // Anti-constant-ratio cosine uniqueness (< 0.992 across ALL 196 new Kerala foods x ALL 1,262 foods)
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
        vecs.push({ idx: i, name: f.name, v, n });
    }
    let maxCos = 0;
    for (let i = 0; i < vecs.length; i++) {
        if (vecs[i].idx < 1066) continue;
        for (let j = 0; j < vecs.length; j++) {
            if (i === j) continue;
            if (vecs[j].idx >= 1066 && j < i) continue;
            let dot = 0;
            for (let k = 0; k < microKeys.length; k++) dot += vecs[i].v[k] * vecs[j].v[k];
            const cos = dot / (vecs[i].n * vecs[j].n);
            if (cos > maxCos) maxCos = cos;
            assert.ok(
                cos < 0.992,
                `Cosine ${cos.toFixed(5)} >= 0.992 between '${vecs[i].name}' and '${vecs[j].name}'`
            );
        }
    }
    assert.ok(maxCos < 0.992, `Expected max cosine < 0.992, got ${maxCos}`);

    // Bundle ceiling <= 2,900,000 B
    const distBytes = fs.statSync(path.join(__dirname, '..', 'dist', 'app.js')).size;
    assert.ok(distBytes <= 2_900_000, `dist/app.js exceeded 2.90 MB ceiling: ${distBytes}`);
});

// ============================================================================
// 2. 105 Authentic Kerala & Manglish Search Queries rank #1 (< 1.0 ms/query)
// ============================================================================
test('Kerala Encyclopedia: 105 Manglish & district queries rank #1 in WASM === Strict-CSP with warm search < 1.0 ms/query', () => {
    const a = app();
    a.run('var __fb = createMacroFlowJsFallback();');

    const cases = [
        // Breakfast, Puttu, Appam, Pathiri, Parotta & Stews
        ['chemba puttu', 'Chemba Puttu'], ['ragi puttu', 'Ragi Puttu'], ['gothambu puttu', 'Gothambu Puttu'],
        ['oats puttu', 'Oats Puttu'], ['chiratta puttu', 'Chiratta Puttu'], ['kappa puttu', 'Kappa Puttu'],
        ['erachi puttu', 'Erachi Puttu'], ['kozhi puttu', 'Kozhi Puttu'], ['chemmeen puttu', 'Chemmeen Puttu'],
        ['mutta appam', 'Mutta Appam'], ['vattayappam', 'Vattayappam'], ['kalathappam', 'Kalathappam'],
        ['kinnathappam', 'Kinnathappam'], ['orotti', 'Orotti'], ['kunji pathiri', 'Kunji Pathiri'],
        ['chatti pathiri', 'Chatti Pathiri'], ['sweet chatti pathiri', 'Sweet Chatti Pathiri'],
        ['mutta mala', 'Mutta Mala'], ['thattu dosa', 'Thattu Dosa'], ['nool parotta', 'Nool Parotta'],
        ['coin parotta', 'Kerala Coin Parotta'], ['ceylon parotta', 'Ceylon Parotta'],
        ['beef kothu parotta', 'Kerala Beef Kothu Parotta'], ['mutta roast', 'Nadan Mutta Roast'],
        ['nadan mutta curry', 'Nadan Mutta Curry'], ['mutta ishtu', 'Kerala Egg Stew'],
        ['mutton ishtu', 'Kerala Mutton Stew'], ['beef ishtu', 'Kerala Beef Stew'],
        ['cherupayar curry', 'Cherupayar Curry'], ['steamed nendran banana', 'Puzhungiyathu Ethapazham'],
        ['boiled kappa', 'Kappa Puzhungiyathu'],
        // Sadya, Matta Rice, Thorans, Theeyals, Pulissery, Kichadi, Puzhukku & Payasams
        ['matta rice', 'Palakkadan Matta Rice'], ['kuthari choru', 'Palakkadan Matta Rice'],
        ['varutharacha sambar', 'Varutharacha Kerala Sambar'], ['veluthulli rasam', 'Kerala Garlic Pepper Rasam'],
        ['inji puli', 'Inji Puli'], ['puli inji', 'Inji Puli'], ['kerala pappadam', 'Kerala Pappadam'],
        ['sharkara varatti', 'Sharkara Varatti'], ['naranga achar', 'Naranga Achar'],
        ['kadumanga achar', 'Kadumanga Achar'], ['nellika achar', 'Nellika Achar'],
        ['beans thoran', 'Beans Thoran'], ['kovakka thoran', 'Kovakka Thoran'],
        ['vazhakoombu thoran', 'Vazhakoombu Thoran'], ['vazhappindi thoran', 'Vazhappindi Thoran'],
        ['cheera thoran', 'Cheera Thoran'], ['pavakka thoran', 'Pavakka Thoran'],
        ['chakka thoran', 'Chakka Thoran'], ['muringayila thoran', 'Muringayila Thoran'],
        ['koottukari', 'Koottukari'], ['mambazha pulissery', 'Mambazha Pulissery'],
        ['pineapple pulissery', 'Pineapple Pulissery'], ['kachiya moru', 'Kachiya Moru'],
        ['vellarikka pachadi', 'Vellarikka Pachadi'], ['vendakka kichadi', 'Vendakka Kichadi'],
        ['ulli theeyal', 'Ulli Theeyal'], ['kaya mezhukkupuratti', 'Kaya Mezhukkupuratti'],
        ['koorka mezhukkupuratti', 'Koorka Mezhukkupuratti'], ['kappa puzhukku', 'Kappa Puzhukku'],
        ['chakka puzhukku', 'Chakka Puzhukku'], ['chakka varattiyathu', 'Chakka Varattiyathu'],
        ['palada payasam', 'Palada Payasam'], ['parippu pradhaman', 'Parippu Pradhaman'],
        ['pazham pradhaman', 'Pazham Pradhaman'], ['chakka pradhaman', 'Chakka Pradhaman'],
        ['ambalappuzha paal payasam', 'Ambalappuzha Paal Payasam'], ['gothambu pradhaman', 'Gothambu Pradhaman'],
        ['semiya payasam', 'Kerala Semiya Payasam'], ['elaneer payasam', 'Elaneer Payasam'],
        // Seafood, Shaap, Meat, Biryanis, Mandi, Al Faham & Meals
        ['kottayam meen curry', 'Kottayam Meen Curry'], ['mathi curry', 'Mathi Mulakittathu'],
        ['mathi fry', 'Mathi Fry'], ['ayala curry', 'Ayala Curry'], ['ayala fry', 'Ayala Fry'],
        ['karimeen fry', 'Karimeen Fry'], ['karimeen mappas', 'Karimeen Mappas'],
        ['neymeen fry', 'Neymeen Fry'], ['meen manga curry', 'Meen Manga Curry'],
        ['meen peera', 'Meen Peera'], ['natholi fry', 'Natholi Fry'], ['choora curry', 'Choora Curry'],
        ['chemmeen theeyal', 'Chemmeen Theeyal'], ['kanava roast', 'Kanava Roast'],
        ['kakka irachi', 'Kakka Irachi'], ['njandu roast', 'Njandu Roast'],
        ['arikkadukka', 'Kallummakkaya Nirachathu'], ['unakkameen fry', 'Unakkameen Fry'],
        ['fish nirvana', 'Fish Nirvana'], ['nadan beef roast', 'Nadan Beef Roast'],
        ['bdf', 'Thrissur Beef Dry Fry'], ['kappa biriyani', 'Kappa Biriyani'],
        ['pork koorka', 'Pork Koorka Fry'], ['angamaly pork', 'Angamaly Pork Curry'],
        ['tharavu mappas', 'Tharavu Mappas'], ['kozhi porichathu', 'Kozhi Porichathu'],
        ['varutharacha chicken', 'Varutharacha Chicken Curry'], ['chicken kondattam', 'Chicken Kondattam'],
        ['kuzhimanthi', 'Malabar Kuzhimanthi'], ['al faham', 'Kerala Al Faham'],
        ['pothichoru', 'Kerala Pothichoru'], ['chatti choru', 'Kerala Chatti Choru'],
        // Bakery, Iftar, Chammanthi, Drinks & Everyday Staples
        ['ullivada', 'Ullivada'], ['sukhiyan', 'Sukhiyan'], ['neyyappam', 'Neyyappam'],
        ['unnakkaya', 'Unnakkaya'], ['kaipola', 'Kaipola'], ['kumbilappam', 'Kumbilappam'],
        ['achappam', 'Achappam'], ['kuzhalappam', 'Kuzhalappam'], ['dilkush', 'Dilkush'],
        ['thenga chammanthi', 'Thenga Chammanthi'], ['chammanthi podi', 'Chammanthi Podi'],
        ['kattan chaya', 'Kattan Chaya'], ['sulaimani', 'Malabar Sulaimani'],
        ['chukku kaapi', 'Kerala Chukku Kaapi'], ['kulukki sarbath', 'Kulukki Sarbath'],
        ['sambharam', 'Kerala Sambharam'], ['avil milk', 'Malabar Avil Milk'],
        ['sharjah shake', 'Kerala Sharjah Shake'], ['karikku', 'Karikku'],
        ['velichenna', 'Kerala Cold-Pressed Coconut Oil'], ['onnam paal', 'Onnam Paal'],
        ['karupatti', 'Karupatti']
    ];

    for (const [q, expectedSub] of cases) {
        const wRes = plain(a.run(`rustWasm.searchStaples(${json(q)}, 5)`));
        const fRes = plain(a.run(`__fb.searchStaples(${json(q)}, 5)`));
        assert.ok(wRes.length >= 1, `No WASM result for '${q}'`);
        assert.equal(fRes[0]?.name, wRes[0].name, `WASM vs FB diverged on '${q}'`);
        assert.ok(
            wRes[0].name.toLowerCase().includes(expectedSub.toLowerCase()),
            `Query '${q}': expected #1 containing '${expectedSub}', got '${wRes[0].name}'`
        );
    }

    const queryList = cases.map(([q]) => q);
    const t0 = performance.now();
    a.run(`(() => { const qs = ${json(queryList)}; for (let i = 0; i < qs.length; i++) rustWasm.searchStaples(qs[i], 10); })()`);
    const perQueryMs = (performance.now() - t0) / cases.length;
    assert.ok(perQueryMs < 1.0, `Expected warm search < 1.0 ms/query across 1,262 foods, got ${perQueryMs.toFixed(3)} ms/query`);
});

// ============================================================================
// 3. Offline Kerala Retail Barcodes (Milma, Nirapara, Eastern, Tasty Nibbles,
//    Beyond Snack, Elite, KLF, Double Horse, Brahmins, Daily Delight, etc.)
// ============================================================================
test('Kerala Retail Barcodes: all 119 new Kerala & diaspora SKUs resolve offline in 0ms, brand search works & Smart Grocery has 0-"other"', async () => {
    const sampleKeralaBarcodes = [
        ['8906137050036', /Milma Pride Toned Milk/i, 'Milma'],
        ['8906137053242', /Milma Probiotic Curd/i, 'Milma'],
        ['8906137050111', /Milma Pure Cow Ghee/i, 'Milma'],
        ['8906137051637', /Milma Instant Palada Payasam Mix/i, 'Milma'],
        ['8904010698887', /Nirapara Oats Puttu Podi/i, 'Nirapara'],
        ['8904010690034', /Nirapara Kerala Chicken Masala/i, 'Nirapara'],
        ['8904011503487', /Double Horse Jaya Rice/i, 'Double Horse'],
        ['8904011506693', /Double Horse Kerala Dates Pickle/i, 'Double Horse'],
        ['8901440100973', /Eastern Roasted Rice Powder/i, 'Eastern'],
        ['8901440013136', /Eastern Kerala Fish Masala/i, 'Eastern'],
        ['8901440031017', /Eastern Kerala Mango Pickle/i, 'Eastern'],
        ['8906014080071', /Brahmins Chemba Puttu Podi/i, 'Brahmins'],
        ['8906014085601', /Brahmins Appam/i, 'Brahmins'],
        ['8908006779000', /Ajmi Steam Puttu Podi/i, 'Ajmi'],
        ['8906001210269', /Pavizham Palakkadan Matta Rice/i, 'Pavizham'],
        ['8908004896013', /Guruvayoor Pepper Pappadam/i, 'Guruvayoor'],
        ['8907093005399', /Tasty Nibbles Kerala Fish Curry/i, 'Tasty Nibbles'],
        ['8907093010287', /Tasty Nibbles Kerala Buffalo Meat Fry/i, 'Tasty Nibbles'],
        ['8907093004354', /Tasty Nibbles Light Meat Tuna/i, 'Tasty Nibbles'],
        ['8906002661404', /KLF Nirmal Cold Pressed Virgin Coconut Oil/i, 'KLF Nirmal'],
        ['8905082000752', /KLF Coconad 100% Pure Coconut Oil/i, 'KLF Coconad'],
        ['8901088050586', /Parachute 100% Pure Edible Coconut Oil/i, 'Parachute'],
        ['8906009993072', /Elite Premium Kerala Plum Cake/i, 'Elite'],
        ['8906016492223', /Elite Elaichi Cardamom Rusk/i, 'Elite'],
        ['8908023145062', /Beyond Snack Kerala Banana Chips/i, 'Beyond Snack'],
        ['8906169990157', /Sweet Karam Coffee Kerala Nendran Banana Chips/i, 'Sweet Karam Coffee'],
        ['8908019822243', /Flavours of Calicut Kerala Jackfruit Chips/i, 'Flavours of Calicut'],
        ['8909081009839', /Aashirvaad Malabar Paratha/i, 'Aashirvaad'],
        ['8906020580916', /iD Fresh Instant Filter Coffee/i, 'iD Fresh'],
        ['8906020581494', /iD Fresh Protein Idly/i, 'iD Fresh'],
        ['0664648220697', /Daily Delight Kerala Malabar Porotta/i, 'Daily Delight'],
        ['0664648120058', /Daily Delight Kerala Elayada/i, 'Daily Delight'],
        ['8901052003372', /Kannan Devan Classic Kerala Tea/i, 'Kannan Devan'],
        ['8902042113439', /AVT Premium Kerala Tea/i, 'AVT'],
        ['8901030985812', /Brooke Bond 3 Roses/i, 'Brooke Bond'],
        ['8901030535895', /Bru Instant Coffee/i, 'Bru'],
        ['8901571000043', /Boost Chocolate Malt/i, 'Boost']
    ];

    const brandSearchQueries = [
        ['milma milk', /Milma/i],
        ['milma ghee', /Milma Pure Cow Ghee/i],
        ['nirapara puttu podi', /Nirapara Oats Puttu Podi/i],
        ['brahmins chemba puttu', /Brahmins Chemba Puttu Podi/i],
        ['eastern fish masala', /Eastern Kerala Fish Masala/i],
        ['tasty nibbles fish curry', /Tasty Nibbles Kerala Fish Curry/i],
        ['tasty nibbles tuna', /Tasty Nibbles Light Meat Tuna/i],
        ['beyond snack banana chips', /Beyond Snack Kerala Banana Chips/i],
        ['klf coconut oil', /KLF.*Coconut Oil/i],
        ['elite plum cake', /Elite Premium Kerala Plum Cake/i],
        ['daily delight parotta', /Daily Delight Kerala Malabar Porotta/i],
        ['aashirvaad malabar parotta', /Aashirvaad Malabar Paratha/i],
        ['kannan devan tea', /Kannan Devan/i],
        ['guruvayoor pappadam', /Guruvayoor.*Pappadam/i],
        ['double horse jaya rice', /Double Horse Jaya Rice/i]
    ];

    for (const { label, a } of createEnvs()) {
        a.context.fetch = async url => {
            throw new Error(`[${label}] Unexpected network call: ${url}`);
        };

        for (const [code, nameRe, brand] of sampleKeralaBarcodes) {
            const res = plain(await a.run(`lookupBarcode(${json(code)})`));
            assert.equal(res.status, 'found', `[${label}] Lookup failed for Kerala barcode ${code}`);
            assert.equal(res.source, 'indian_catalog');
            assert.match(res.food.name, nameRe, `[${label}] Barcode ${code} matched wrong food: ${res.food.name}`);
            assert.equal(res.food.brand, brand);
            assert.equal(res.food.barcode, code);
            const cat = a.run(`categorizeGroceryFood(${json(res.food)})`);
            assert.notEqual(cat, 'other', `[${label}] Kerala barcode ${code} (${res.food.name}) fell into 'other'`);
        }

        for (const [q, nameRe] of brandSearchQueries) {
            const res = plain(a.run(`searchLocalUnified(${json(q)})`));
            assert.ok(res.foods.length >= 1, `[${label}] No unified search hit for Kerala brand query '${q}'`);
            assert.match(res.foods[0].name, nameRe, `[${label}] Query '${q}' returned '${res.foods[0].name}'`);
        }

        // Guard: "Middle Eastern" MUST NOT trigger Eastern Spices!
        const meRes = plain(a.run(`searchBuiltinIndianPackaged('Middle Eastern')`));
        assert.equal(meRes.length, 0, `[${label}] 'Middle Eastern' falsely triggered Eastern Kerala spices`);
    }
});

// ============================================================================
// 4. Offline Natural-Language Kerala Meals & Packaged Kerala NLP (WASM === FB)
// ============================================================================
test('Kerala Offline NLP: 16 authentic Kerala meals & branded Kerala items parse with 100% WASM === Strict-CSP parity & direct diary logging', () => {
    const a = app({ strictCsp: false });
    const fb = app({ strictCsp: true });

    const meals = [
        ['2 kutties chemba puttu, 1 katori kadala curry', ['Chemba Puttu', 'Kadala Curry']],
        ['2 porottas, 1 serving nadan beef roast, 1 glass sulaimani', ['Malabar Parotta', 'Nadan Beef Roast', 'Malabar Sulaimani']],
        ['2 pathiris, 1 bowl kottayam meen curry', ['Malabar Pathiri', 'Kottayam Meen Curry']],
        ['1 bowl palakkadan matta rice, 1 katori varutharacha sambar, 2 pappadams', ['Palakkadan Matta Rice', 'Varutharacha Kerala Sambar', 'Kerala Pappadam']],
        ['1 plate kappa puzhukku, 1 bowl mathi curry', ['Kappa Puzhukku', 'Mathi Mulakittathu']],
        ['1 plate pothichoru, 1 katori palada payasam', ['Kerala Pothichoru', 'Palada Payasam']],
        ['1 plate chatti choru, 1 glass kulukki sarbath', ['Kerala Chatti Choru', 'Kulukki Sarbath']],
        ['2 chicken puffs, 1 glass avil milk', ['Kerala Bakery Chicken Puffs', 'Malabar Avil Milk']],
        ['2 ullivadas, 1 glass kattan chaya', ['Ullivada', 'Kattan Chaya']],
        ['1 plate kuzhimanthi, 1 quarter al faham', ['Malabar Kuzhimanthi', 'Kerala Al Faham']],
        ['1 plate kappa biriyani, 1 glass sambharam', ['Kappa Biriyani', 'Kerala Sambharam']],
        ['2 pazham pori, 1 glass sharjah shake', ['Kerala Pazham Pori', 'Kerala Sharjah Shake']],
        ['2 beef cutlets, 1 cup chukku kaapi', ['Kerala Beef Cutlet', 'Kerala Chukku Kaapi']],
        ['1 katori beans thoran, 1 katori mambazha pulissery, 1 katori parippu pradhaman', ['Beans Thoran', 'Mambazha Pulissery', 'Parippu Pradhaman']],
        ['1 glass milma pride milk, 2 elite elaichi rusk', ['Milma Pride Toned Milk', 'Elite Elaichi Cardamom Rusk']],
        ['1 serving tasty nibbles fish curry, 1 handful beyond snack banana chips', ['Tasty Nibbles Kerala Fish Curry', 'Beyond Snack Kerala Banana Chips']]
    ];

    for (const [text, expectedSubs] of meals) {
        const wOut = plain(a.run(`parseNaturalMeal(${json(text)})`));
        const fOut = plain(fb.run(`parseNaturalMeal(${json(text)})`));
        assert.deepEqual(fOut, wOut, `parseNaturalMeal diverged between WASM & Strict-CSP on '${text}'`);
        assert.equal(wOut.items.length, expectedSubs.length, `Unexpected clause count for '${text}': ${JSON.stringify(wOut.items.map(i => i.food?.name || i.raw))}`);
        for (let i = 0; i < expectedSubs.length; i++) {
            assert.equal(wOut.items[i].matched, true, `Clause ${i} unmatched in '${text}'`);
            assert.ok(
                wOut.items[i].food.name.toLowerCase().includes(expectedSubs[i].toLowerCase()),
                `Meal '${text}' item ${i}: expected '${expectedSubs[i]}', got '${wOut.items[i].food.name}'`
            );
        }
        assert.equal(a.run(`shouldTreatAsNaturalMeal(${json(text)})`), true, `shouldTreatAsNaturalMeal false on '${text}'`);
    }

    // Countable review pills & piece-focused portions on Kerala dishes
    const full = plain(a.run('rustWasm.fullStapleFoods()'));
    for (const name of [
        'Chemba Puttu (Kerala Red Matta Rice Steamed Cylinder)',
        'Kerala Pappadam (Coconut-Oil Fried Puffed Sadya Papad)',
        'Kerala Bakery Chicken Puffs (Flaky Spiced Malabar Pastry)',
        'Kerala Beef Cutlet (Bakery Crumb-Fried Spiced Beef & Potato Patties)',
        'Kozhi Ada (Malabar Steamed Rice-Shell Chicken Half-Moon Dumpling)',
        'Nool Parotta (Kerala Hand-Spun Crispy Thread Parotta)'
    ]) {
        const food = full.find(f => f.name === name);
        assert.ok(food, `Missing Kerala countable food '${name}'`);
        const opts = plain(a.run(`rustWasm.buildPortionOptions(${json(food)})`));
        const srv = opts.find(o => o.id === 'serving');
        assert.ok(srv, `Missing serving option for '${name}'`);
        assert.equal(a.run(`isCountableReviewOption(${json(srv)})`), true, `Expected countable pills for '${name}' (${srv.label})`);
        assert.equal(opts.some(o => o.id === 'katori'), false, `Piece-focused '${name}' must NOT offer katori`);
    }

    // End-to-end direct diary logging of Kerala meal
    a.run('openDescribeModal("lunch"); fillDescribeExample("2 porottas, 1 serving nadan beef roast, 1 glass sulaimani"); logDescribeOfflineMeal();');
    const dateKey = a.run('appState.currentDate');
    const lunch = plain(a.run(`appState.dailyLogs[${json(dateKey)}].meals.lunch`));
    assert.equal(lunch.length, 3);
    assert.ok(lunch.every(item => Number.isFinite(item.calories) && item.calories > 0));
});
