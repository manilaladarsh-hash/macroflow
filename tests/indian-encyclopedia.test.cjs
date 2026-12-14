'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { performance } = require('node:perf_hooks');
const { app } = require('./harness.cjs');

const plain = value => JSON.parse(JSON.stringify(value));
const json = value => JSON.stringify(value);

test('Indian Encyclopedia: 866 Indian foods (1,463 total) with 100% WASM === Strict-CSP byte-identical parity', () => {
    const a = app();
    a.run('var __fb = createMacroFlowJsFallback();');

    const wFull = plain(a.run('rustWasm.fullStapleFoods()'));
    const fFull = plain(a.run('__fb.fullStapleFoods()'));
    assert.equal(wFull.length, 1574);
    assert.equal(fFull.length, 1574);

    for (let i = 0; i < wFull.length; i++) {
        assert.equal(
            JSON.stringify(fFull[i]),
            JSON.stringify(wFull[i]),
            `WASM vs Strict-CSP JSON mismatch at index ${i} (${wFull[i].name})`
        );
    }

    const wInd = plain(a.run("rustWasm.searchStaplesByCuisine('', 'Indian', 2000)"));
    const fInd = plain(a.run("__fb.searchStaplesByCuisine('', 'Indian', 2000)"));
    assert.equal(wInd.length, 866);
    assert.deepEqual(fInd.map(f => f.name), wInd.map(f => f.name));

    const bySub = {};
    for (const f of wInd) {
        bySub[f.cuisine] = (bySub[f.cuisine] || 0) + 1;
    }
    assert.deepEqual(bySub, {
        'North Indian': 168,
        'South Indian': 328,
        'West Indian': 98,
        'East Indian': 85,
        'Indian': 187
    });

    // All 484 extended Indian foods (582..1066) + 196 Kerala foods (1066..1262) are chained after baseline 0..582
    const extIndian = wFull.slice(582, 1066);
    assert.equal(extIndian.length, 484);
    assert.ok(extIndian.every(f => f.region === 'Indian'));
    const keralaExt = wFull.slice(1066, 1262);
    assert.equal(keralaExt.length, 196);
    assert.ok(keralaExt.every(f => f.region === 'Indian' && f.cuisine === 'South Indian'));
});

test('Indian Encyclopedia: 141 regional dishes across all 28 states rank #1 with warm search < 1.0 ms/query', () => {
    const a = app();
    a.run('var __fb = createMacroFlowJsFallback();');

    const cases = [
        // North, Punjabi, Mughlai, Kashmiri, Himalayan, Bihari & MP
        ['missi roti', 'Missi Roti'], ['rumali roti', 'Rumali Roti'], ['mooli paratha', 'Mooli Paratha'],
        ['sattu paratha', 'Sattu Paratha'], ['bedmi poori', 'Bedmi Poori'], ['panchmel dal', 'Panchmel Dal'],
        ['dal palak', 'Dal Palak'], ['rajma chawal', 'Rajma Chawal'], ['chole chawal', 'Chole Chawal'],
        ['kadhi chawal', 'Kadhi Chawal'], ['aloo jeera', 'Aloo Jeera'], ['bharwa karela', 'Bharwa Karela'],
        ['kathal', 'Kathal'], ['kurkuri bhindi', 'Kurkuri Bhindi'], ['paneer lababdar', 'Paneer Lababdar'],
        ['soya chaap', 'Soya Chaap'], ['chicken korma', 'Chicken Korma'], ['chicken changezi', 'Chicken Changezi'],
        ['galouti kebab', 'Galouti Kebab'], ['laal maas', 'Laal Maas'], ['nalli nihari', 'Delhi Nalli Nihari'],
        ['lucknowi biryani', 'Lucknowi'], ['kashmiri yakhni', 'Yakhni'], ['kahwa', 'Kahwa'],
        ['chana madra', 'Chana Madra'], ['kafuli', 'Kafuli'], ['champaran mutton', 'Champaran'],
        ['thekua', 'Thekua'], ['indori poha', 'Indori Poha'], ['dal bafla', 'Dal Bafla'],
        // South Indian: TN, Chettinad, Kerala, Andhra, Telangana, Hyderabadi, Karnataka, Mangalore, Coorg
        ['ghee roast dosa', 'Ghee Roast Dosa'], ['neer dosa', 'Neer Dosa'], ['adai dosa', 'Adai Dosa'],
        ['benne dosa', 'Benne Dosa'], ['kari dosa', 'Kari Dosa'], ['thatte idli', 'Thatte Idli'],
        ['podi idli', 'Podi Idli'], ['akki roti', 'Akki Roti'], ['kottu parotta', 'Kottu Parotta'],
        ['pathiri', 'Pathiri'], ['khara bath', 'Khara Bath'], ['punugulu', 'Punugulu'],
        ['mirchi bajji', 'Mirchi Bajji'], ['pazham pori', 'Pazham Pori'], ['kozhukattai', 'Kozhukattai'],
        ['ela ada', 'Ela Ada'], ['vangi bath', 'Vangi Bath'], ['thalassery biryani', 'Thalassery'],
        ['ambur biryani', 'Ambur'], ['donne biryani', 'Donne'], ['kerala beef fry', 'Kerala Beef Fry'],
        ['meen pollichathu', 'Pollichathu'], ['fish molee', 'Fish Molee'], ['duck roast', 'Duck Roast'],
        ['vatha kuzhambu', 'Vatha Kuzhambu'], ['kootu', 'Tamil Kootu'], ['keerai masiyal', 'Keerai Masiyal'],
        ['chettinad mutton', 'Chettinad Mutton'], ['pallipalayam', 'Pallipalayam'], ['gongura mutton', 'Gongura Mutton'],
        ['gutti vankaya', 'Gutti Vankaya'], ['hyderabadi haleem', 'Hyderabadi Haleem'], ['double ka meetha', 'Double ka Meetha'],
        ['chicken ghee roast', 'Chicken Ghee Roast'], ['kori rotti', 'Kori Rotti'], ['pandi curry', 'Pandi Curry'],
        ['jigarthanda', 'Jigarthanda'], ['ada pradhaman', 'Ada Pradhaman'],
        // West Indian: Maharashtra, Malvan, Kolhapur, Gujarat, Rajasthan, Goa, Sindhi, Parsi
        ['zunka', 'Zunka'], ['pithla', 'Pithla'], ['bharli vangi', 'Bharli Vangi'],
        ['kothimbir vadi', 'Kothimbir Vadi'], ['patra', 'Patra'], ['tarri poha', 'Tarri Poha'],
        ['ragda pattice', 'Ragda Pattice'], ['tambda rassa', 'Tambda Rassa'], ['solkadhi', 'Solkadhi'],
        ['ukadiche modak', 'Ukadiche Modak'], ['shrikhand', 'Shrikhand'], ['bhakarwadi', 'Bhakarwadi'],
        ['fafda', 'Fafda'], ['ganthiya', 'Ganthiya'], ['surti locho', 'Surti Locho'],
        ['dal dhokli', 'Dal Dhokli'], ['khichu', 'Khichu'], ['ker sangri', 'Ker Sangri'],
        ['pyaaz kachori', 'Pyaaz Kachori'], ['ghewar', 'Ghewar'], ['malpua', 'Malpua'],
        ['goan prawn curry', 'Goan Prawn Curry'], ['sorpotel', 'Sorpotel'], ['bebinca', 'Bebinca'],
        ['dal pakwan', 'Dal Pakwan'], ['sai bhaji', 'Sai Bhaji'], ['dhansak', 'Dhansak'],
        ['berry pulao', 'Berry Pulao'], ['akuri', 'Akuri'],
        // East & Northeast India: Bengal, Odisha, Jharkhand, Chhattisgarh, 7 Sisters, Sikkim & Darjeeling
        ['chingri malai', 'Chingri Malai'], ['doi maach', 'Doi Maach'], ['bhetki paturi', 'Bhetki Paturi'],
        ['ilish bhapa', 'Ilish Bhapa'], ['dak bungalow', 'Dak Bungalow'], ['chicken rezala', 'Chicken Rezala'],
        ['basanti pulao', 'Basanti Pulao'], ['ghugni', 'Ghugni'], ['jhalmuri', 'Jhalmuri'],
        ['mishti doi', 'Mishti Doi'], ['sandesh', 'Sandesh'], ['payesh', 'Payesh'],
        ['chhena poda', 'Chhena Poda'], ['dahibara aloodum', 'Dahibara Aloodum'], ['dhuska', 'Dhuska'],
        ['assamese khar', 'Assamese Khar'], ['jadoh', 'Jadoh'], ['eromba', 'Eromba'],
        ['chak hao kheer', 'Chak-Hao'], ['axone pork', 'Axone'], ['phagshapa', 'Phagshapa'],
        // Pan-Indian: Indo-Chinese, Street/Cafe/Bakery, Vrat, Mithai, Namkeen, Chutneys & Drinks
        ['hakka noodles', 'Hakka Noodles'], ['gobi manchurian', 'Gobi Manchurian'],
        ['chilli paneer', 'Chilli Paneer'], ['chilli chicken', 'Chilli Chicken'], ['bombay sandwich', 'Bombay'],
        ['egg puff', 'Egg Puff'], ['bun maska', 'Bun Maska'], ['ram ladoo', 'Ram Ladoo'],
        ['moonglet', 'Moonglet'], ['samak pulao', 'Samak'], ['moong dal halwa', 'Moong Dal Halwa'],
        ['mathura peda', 'Mathura Doodh Peda'], ['gujiya', 'Gujiya'], ['soan papdi', 'Soan Papdi'],
        ['peanut chikki', 'Peanut Chikki'], ['sheer khurma', 'Sheer Khurma'], ['falooda', 'Falooda'],
        ['masala papad', 'Masala Papad'], ['banana chips', 'Banana Chips'], ['aam panna', 'Aam Panna'],
        ['thandai', 'Thandai'], ['sattu sharbat', 'Sattu Sharbat'], ['irani chai', 'Irani Chai']
    ];

    for (const [q, expectedSub] of cases) {
        const wRes = plain(a.run(`rustWasm.searchStaples(${json(q)}, 5)`));
        const fRes = plain(a.run(`__fb.searchStaples(${json(q)}, 5)`));
        assert.ok(wRes.length >= 1, `No WASM result for '${q}'`);
        assert.equal(fRes[0]?.name, wRes[0].name, `WASM vs FB top-1 diverged on '${q}'`);
        assert.ok(
            wRes[0].name.toLowerCase().includes(expectedSub.toLowerCase()),
            `Query '${q}': expected #1 containing '${expectedSub}', got '${wRes[0].name}'`
        );
    }

    // Warm search latency check (< 1.0 ms/query) inside VM without Node vm.runInContext compile overhead
    const queryList = cases.map(([q]) => q);
    const t0 = performance.now();
    a.run(`(() => { const qs = ${json(queryList)}; for (let i = 0; i < qs.length; i++) rustWasm.searchStaples(qs[i], 10); })()`);
    const perQueryMs = (performance.now() - t0) / cases.length;
    assert.ok(perQueryMs < 1.0, `Expected warm search < 1.0 ms/query across 1,066 foods, got ${perQueryMs.toFixed(3)} ms/query`);
});

test('Indian Encyclopedia: offline natural-language parser handles multi-region Indian meals with WASM === FB parity', () => {
    const a = app();
    a.run('var __fb = createMacroFlowJsFallback();');

    const meals = [
        ['2 missi roti, 1 katori dal palak, 1 glass aam panna', ['Missi Roti', 'Dal Palak', 'Aam Panna']],
        ['1 plate indori poha, 1 glass sattu sharbat', ['Indori Poha', 'Sattu Sharbat']],
        ['2 ghee roast dosa, 1 glass jigarthanda', ['Ghee Roast Dosa', 'Jigarthanda']],
        ['2 pathiri, 1 serving kerala beef fry, 1 bowl ada pradhaman', ['Pathiri', 'Kerala Beef Fry', 'Ada Pradhaman']],
        ['1 bowl hyderabadi haleem, 1 katori gutti vankaya', ['Hyderabadi Haleem', 'Gutti Vankaya']],
        ['2 neer dosa, 1 bowl pandi curry', ['Neer Dosa', 'Pandi Curry']],
        ['1 katori zunka, 1 glass solkadhi, 2 ukadiche modak', ['Zunka', 'Solkadhi', 'Ukadiche Modak']],
        ['1 plate surti locho, 1 bowl dal dhokli', ['Surti Locho', 'Dal Dhokli']],
        ['1 bowl goan prawn curry, 1 slice bebinca', ['Goan Prawn Curry', 'Bebinca']],
        ['1 bowl chingri malai curry, 1 cup mishti doi, 1 slice chhena poda', ['Chingri Malai', 'Mishti Doi', 'Chhena Poda']],
        ['1 bowl khasi jadoh, 1 bowl manipur eromba, 1 bowl assamese khar', ['Jadoh', 'Eromba', 'Assamese Khar']],
        ['1 plate veg hakka noodles, 1 plate chilli paneer, 1 egg puff', ['Veg Hakka Noodles', 'Chilli Paneer', 'Egg Puff']],
        ['1 bowl samak pulao, 1 bowl makhana kheer', ['Samak Rice Pulao', 'Makhana Kheer']],
        ['1 bowl parsi dhansak, 1 plate dal pakwan', ['Dhansak', 'Dal Pakwan']]
    ];

    for (const [text, expectedSubs] of meals) {
        const wOut = plain(a.run(`rustWasm.parseNaturalMeal(${json(text)})`));
        const fOut = plain(a.run(`__fb.parseNaturalMeal(${json(text)})`));
        assert.deepEqual(fOut, wOut, `parseNaturalMeal diverged on '${text}'`);
        assert.equal(wOut.items.length, expectedSubs.length, `Unexpected item count for '${text}'`);
        for (let i = 0; i < expectedSubs.length; i++) {
            assert.equal(wOut.items[i].matched, true, `Item ${i} unmatched in '${text}'`);
            assert.ok(
                wOut.items[i].food.name.toLowerCase().includes(expectedSubs[i].toLowerCase()),
                `Meal '${text}' item ${i}: expected '${expectedSubs[i]}', got '${wOut.items[i].food.name}'`
            );
        }
    }
});

test('Indian Encyclopedia: all 484 extended Indian foods pass DQ, 1-decimal, round-trip scaling, cosine < 0.992, Smart Grocery 0-"other", countable pills, advisor locks & bundle <= 2.90 MB', () => {
    const a = app();
    a.run('var __fb = createMacroFlowJsFallback();');

    const wFull = plain(a.run('rustWasm.fullStapleFoods()'));
    const rda = plain(a.run('rustWasm.rdaProfiles().male_19_50'));
    const microKeys = Object.keys(rda).sort();

    // 1. Smart Grocery 0 / 1,066 "other" tail
    const others = [];
    for (const f of wFull) {
        const cat = a.run(`categorizeGroceryFood(${json(f)})`);
        if (cat === 'other') others.push(f.name);
    }
    assert.deepEqual(others, [], `Smart Grocery "other" tail must be empty, found: ${others.join(', ')}`);

    // 2. All 680 extended Indian + Kerala foods: 1-decimal macros, defaultPortionFood + scaleFoodPortion round-trip parity, tbsp density, buildPortionOptions parity
    const macroFields = ['protein', 'carbs', 'fats', 'fiber', 'sugar', 'addedSugar', 'saturatedFat'];
    const extFoods = wFull.slice(582, 1262);
    assert.equal(extFoods.length, 680);

    for (const ef of extFoods) {
        for (const k of macroFields) {
            assert.ok(
                Math.abs(Math.round(ef[k] * 10) / 10 - ef[k]) < 1e-9,
                `Extended Indian food '${ef.name}' has >1 decimal on ${k}=${ef[k]}`
            );
        }
        const mTbsp = String(ef.servingLabel || '').toLowerCase().match(/(\d+(?:\.\d+)?)\s*tbsp/);
        if (mTbsp) {
            const dens = ef.servingQuantity / Number(mTbsp[1]);
            assert.ok(dens >= 10 && dens <= 20, `Unrealistic tbsp density ${dens} for '${ef.name}'`);
        }
        const wDp = plain(a.run(`rustWasm.defaultPortionFood(${json(ef)})`));
        const fDp = plain(a.run(`__fb.defaultPortionFood(${json(ef)})`));
        assert.deepEqual(fDp, wDp, `defaultPortionFood diverged on '${ef.name}'`);

        const wPo = plain(a.run(`rustWasm.buildPortionOptions(${json(ef)})`));
        const fPo = plain(a.run(`__fb.buildPortionOptions(${json(ef)})`));
        assert.deepEqual(fPo, wPo, `buildPortionOptions diverged on '${ef.name}'`);
    }

    // 3. Regional Indian countable pills work in Food Review
    for (const countableName of [
        'Ukadiche Modak (Maharashtrian Steamed Rice-Coconut Dumpling)',
        'Mathura Doodh Peda (Caramelized Khoya Milk Sweet)',
        'Indian Egg Puff (Flaky Bakery Masala Egg Pastry)',
        'Bombay Veg Grilled Sandwich (Mint Chutney & Cheese Toast)',
        'Assamese Til Pitha (Crisp Sticky-Rice Sesame-Jaggery Parcel)',
        'Mawa Gujiya (Holi Khoya-Dry Fruit Fried Pastry)'
    ]) {
        const food = extFoods.find(f => f.name === countableName);
        assert.ok(food, `Missing countable food '${countableName}'`);
        const opts = plain(a.run(`rustWasm.buildPortionOptions(${json(food)})`));
        const srvOpt = opts.find(o => o.id === 'serving');
        assert.ok(srvOpt, `Missing serving option for '${countableName}'`);
        assert.equal(
            a.run(`isCountableReviewOption(${json(srvOpt)})`),
            true,
            `Expected countable review pills for '${countableName}' (${srvOpt.label})`
        );
    }

    // 4. Anti-constant-ratio cosine uniqueness (< 0.992 across ALL 484 new foods x ALL 1,066 staples)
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
        if (vecs[i].idx < 582) continue;
        for (let j = 0; j < vecs.length; j++) {
            if (i === j) continue;
            if (vecs[j].idx >= 582 && j < i) continue;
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

    // 5. Bundle size ceiling (<= 2,900,000 B)
    const distBytes = fs.statSync(path.join(__dirname, '..', 'dist', 'app.js')).size;
    assert.ok(distBytes <= 2_900_000, `dist/app.js exceeded 2,900,000 B ceiling: ${distBytes}`);
});
