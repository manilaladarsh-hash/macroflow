'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
    bootApp,
    plain,
    findTopMatch,
    searchStaples,
    searchStaplesByCuisine,
    fullStapleFoods,
    parseNaturalMeal
} = require('../helpers.cjs');
const {
    LEGACY_INDIAN_NAMES,
    CANONICAL_MICRO_KEYS,
    NON_LIMIT_MICRO_KEYS
} = require('../lib/contracts.cjs');
const {
    assertAdvisorSafety
} = require('../lib/dq-validator.cjs');

// ============================================================================
// F9 Edge/Boundary Tests — North Indian (6 Tier 2 tests)
// ============================================================================

test('[T2-F09-01] North Indian preparation realism ordering invariants (fried vs plain, creamy vs light, grilled vs gravy)', () => {
    const app = bootApp({ mode: 'wasm' });
    const pooriHits = searchStaples(app, 'poori', 10).filter(f => !/pani\s*puri|bhel\s*puri|sev\s*puri|dahi\s*puri/i.test(f.name));
    const poori = findTopMatch(pooriHits, /poori|puri/i, 'poori');
    const roti = findTopMatch(searchStaples(app, 'roti', 5), /roti|chapati/i, 'roti');
    const dalMakhani = findTopMatch(searchStaples(app, 'dal makhani', 5), /dal\s*makhani/i, 'dal makhani');
    const dalTadka = findTopMatch(searchStaples(app, 'dal tadka', 5), /dal\s*tadka/i, 'dal tadka');
    const tandoori = findTopMatch(searchStaples(app, 'tandoori chicken', 5), /tandoori\s*chicken/i, 'tandoori chicken');
    const butterChk = findTopMatch(searchStaples(app, 'butter chicken', 5), /butter\s*chicken|murgh\s*makhani/i, 'butter chicken');
    const paneerParatha = findTopMatch(searchStaples(app, 'paneer paratha', 5), /paneer\s*paratha/i, 'paneer paratha');
    const alooParatha = findTopMatch(searchStaples(app, 'aloo paratha', 5), /aloo\s*paratha/i, 'aloo paratha');

    assert.ok(poori.calories > roti.calories && poori.fats > roti.fats, 'Poori must be higher kcal & fat than Roti');
    assert.ok(dalMakhani.fats > dalTadka.fats, `Dal Makhani fats (${dalMakhani.fats}) must exceed Dal Tadka (${dalTadka.fats})`);
    assert.ok(tandoori.protein > butterChk.protein, `Tandoori Chicken protein (${tandoori.protein}) must exceed Butter Chicken (${butterChk.protein})`);
    assert.ok(paneerParatha.protein > alooParatha.protein, `Paneer Paratha protein (${paneerParatha.protein}) must exceed Aloo Paratha (${alooParatha.protein})`);
});

test('[T2-F09-02] North Indian Hindi/Punjabi/Mughlai transliteration aliases', () => {
    const app = bootApp({ mode: 'wasm' });
    const coreCases = [
        ['murgh makhani', /butter\s*chicken|murgh\s*makhani/i],
        ['saag paneer', /palak\s*paneer|saag\s*paneer/i],
        ['chhole', /chole|chana/i],
        ['zeera rice', /jeera\s*rice|zeera\s*rice/i],
        ['bhindi', /bhindi/i],
        ['boondi raita', /raita/i]
    ];
    for (const [alias, re] of coreCases) {
        const hit = findTopMatch(searchStaples(app, alias, 5), re, alias);
        assert.equal(hit.region, 'Indian', `Core alias "${alias}" matched "${hit.name}" with region="${hit.region}"`);
    }

    const extendedCases = [
        ['channa masala', /chole|chana/i],
        ['rajmah', /rajma/i],
        ['anda curry', /egg\s*curry|anda\s*curry/i],
        ['gobhi paratha', /gobi\s*paratha|gobhi\s*paratha|paratha/i],
        ['brinjal bharta', /baingan\s*bharta|brinjal\s*bharta/i]
    ];
    let matched = 0;
    const missed = [];
    for (const [alias, re] of extendedCases) {
        const hits = searchStaples(app, alias, 5);
        const hit = hits.find(f => re.test(`${f.name} ${(f.aliases || []).join(' ')}`));
        if (hit) {
            assert.equal(hit.region, 'Indian', `Alias "${alias}" matched "${hit.name}" with region="${hit.region}"`);
            matched += 1;
        } else {
            missed.push(`${alias} -> [${hits.map(h => h.name).join(', ')}]`);
        }
    }
    assert.ok(matched >= 4, `Expected >= 4/5 extended North Indian transliteration aliases, got ${matched}/5; missed: ${missed.join('; ')}`);
});

test('[T2-F09-03] Complete stuffed & flavored paratha coverage (plain, aloo, paneer, gobi, methi)', () => {
    const app = bootApp({ mode: 'wasm' });
    const queries = [
        ['plain paratha', /paratha/i],
        ['aloo paratha', /aloo\s*paratha/i],
        ['paneer paratha', /paneer\s*paratha/i],
        ['gobi paratha', /gobi.*paratha|gobhi.*paratha/i],
        ['methi paratha', /methi.*paratha|thepla/i]
    ];
    const distinctNames = new Set();
    for (const [q, re] of queries) {
        const hit = findTopMatch(searchStaples(app, q, 5), re, q);
        assert.equal(hit.region, 'Indian');
        assert.ok(hit.calories >= 180 && hit.calories <= 390, `${hit.name} calories=${hit.calories}`);
        distinctNames.add(hit.name);
    }
    assert.ok(distinctNames.size >= 4, `Expected >= 4 distinct paratha varieties, got ${distinctNames.size}: [${[...distinctNames].join(', ')}]`);
});

test('[T2-F09-04] Authentic North Indian micronutrient signatures (Sarson ka Saag, Tandoori Chicken, Rajma, Chole)', () => {
    const app = bootApp({ mode: 'wasm' });
    const saag = findTopMatch(searchStaples(app, 'sarson ka saag', 5), /saag/i, 'sarson ka saag');
    assert.ok((saag.micros.vita >= 100 || saag.micros.vitk >= 50) && saag.micros.iron >= 1.0, `Saag leafy-green micros too low`);

    const tandoori = findTopMatch(searchStaples(app, 'tandoori chicken', 5), /tandoori\s*chicken/i, 'tandoori chicken');
    assert.ok(tandoori.micros.niacin >= 4 || tandoori.micros.vitb6 >= 0.25, 'Tandoori Chicken poultry B-vitamins missing');

    const legSpecs = [
        ['rajma', /rajma/i, null],
        ['chole', /chole|chana\s*masala/i, /bhature|bhatura/i]
    ];
    for (const [q, re, excludeRe] of legSpecs) {
        const rawHits = searchStaples(app, q, 10);
        const filtered = excludeRe ? rawHits.filter(f => !excludeRe.test(f.name)) : rawHits;
        const leg = findTopMatch(filtered.length ? filtered : rawHits, re, q);
        assert.ok(
            leg.micros.folate >= 25 && leg.micros.iron >= 1.0 && leg.micros.potassium >= 150,
            `${leg.name}: expected legume folate/iron/potassium micros`
        );
    }
});

test('[T2-F09-05] End-to-end North Indian meal portion scaling & diary logging', () => {
    const app = bootApp({ mode: 'wasm' });
    const roti = findTopMatch(searchStaples(app, 'roti', 5), /roti|chapati/i, 'roti');
    const dal = findTopMatch(searchStaples(app, 'dal tadka', 5), /dal\s*tadka/i, 'dal tadka');

    const scaledRoti = plain(app.run(`rustWasm.scaleFoodPortion(${JSON.stringify(roti)}, ${roti.servingQuantity * 2})`));
    const defaultDal = plain(app.run(`rustWasm.defaultPortionFood(${JSON.stringify(dal)})`));

    app.run(`logFood(${JSON.stringify(scaledRoti)}, 'dinner', { silent: true })`);
    app.run(`logFood(${JSON.stringify(defaultDal)}, 'dinner', { silent: true })`);

    const dinner = plain(app.run('appState.dailyLogs[appState.currentDate].meals.dinner'));
    assert.equal(dinner.length, 2);
    const totals = plain(app.run('dayTotals()'));
    assert.ok(Math.abs(totals.calories - (scaledRoti.calories + defaultDal.calories)) <= 2);
    assert.ok(Math.abs(totals.protein - (scaledRoti.protein + defaultDal.protein)) <= 0.5);
    assert.ok(Math.abs(totals.fiber - (scaledRoti.fiber + defaultDal.fiber)) <= 0.5);
});

test('[T2-F09-06] North Indian breadth inside searchStaplesByCuisine & zero collision with legacy 4 Indian items', () => {
    const app = bootApp({ mode: 'wasm' });
    const indian = searchStaplesByCuisine(app, '', 'Indian', 500);
    const names = indian.map(f => f.name);
    const lowerSet = new Set(names.map(n => n.toLowerCase()));
    assert.equal(lowerSet.size, names.length, 'Duplicate names inside Indian region browse');

    for (const legacy of LEGACY_INDIAN_NAMES) {
        assert.ok(names.includes(legacy), `Legacy Indian staple "${legacy}" missing from Indian browse`);
    }

    const northQueries = [
        'roti', 'tandoori roti', 'plain paratha', 'aloo paratha', 'paneer paratha', 'gobi paratha',
        'garlic naan', 'kulcha', 'poori', 'bhatura', 'makki di roti', 'dal tadka', 'dal makhani',
        'rajma', 'chole', 'kala chana', 'palak paneer', 'paneer butter masala', 'matar paneer',
        'kadai paneer', 'paneer tikka', 'paneer bhurji', 'butter chicken', 'chicken tikka masala',
        'tandoori chicken', 'chicken curry', 'rogan josh', 'egg curry', 'chicken biryani',
        'veg pulao', 'jeera rice', 'kadhi pakora', 'sarson ka saag', 'aloo gobi', 'bhindi masala', 'raita'
    ];
    const distinctHits = new Set();
    for (const q of northQueries) {
        const hit = searchStaples(app, q, 3).find(f => f.region === 'Indian');
        if (hit) distinctHits.add(hit.name);
    }
    assert.ok(distinctHits.size >= 30, `Expected >= 30 distinct North Indian dishes, got ${distinctHits.size}`);
});

// ============================================================================
// F10 Edge/Boundary Tests — South Indian (6 Tier 2 tests)
// ============================================================================

test('[T2-F10-01] Multi-language South Indian aliases (Tamil / Malayalam / Kannada / Telugu)', () => {
    const app = bootApp({ mode: 'wasm' });
    const requiredCore = [
        ['dosai', /dosa/i],
        ['idly', /idli/i],
        ['sambhar', /sambar/i],
        ['kaapi', /filter\s*coffee|coffee/i],
        ['thayir sadam', /curd\s*rice/i],
        ['bisibelebath', /bisi\s*bele/i],
        ['meen curry', /fish\s*curry/i],
        ['porotta', /parotta|porotta/i]
    ];
    for (const [alias, re] of requiredCore) {
        const hit = findTopMatch(searchStaples(app, alias, 5), re, alias);
        assert.equal(hit.region, 'Indian', `Core South Indian alias "${alias}" wrong region`);
    }

    const extended = [
        ['chitranna', /lemon\s*rice/i],
        ['paddu', /paniyaram|paddu/i],
        ['noolappam', /idiyappam/i],
        ['palappam', /appam/i],
        ['aviyal', /avial|aviyal/i]
    ];
    let extendedMatched = 0;
    for (const [alias, re] of extended) {
        const hits = searchStaples(app, alias, 5);
        if (hits.some(f => f.region === 'Indian' && (re.test(f.name) || (f.aliases || []).some(a => re.test(a))))) {
            extendedMatched += 1;
        }
    }
    assert.ok(extendedMatched >= 4, `Expected >= 4/5 extended South Indian vernacular aliases to match, got ${extendedMatched}/5`);
});

test('[T2-F10-02] South Indian preparation realism comparisons', () => {
    const app = bootApp({ mode: 'wasm' });
    const vada = findTopMatch(searchStaples(app, 'medu vada', 5), /vada/i, 'medu vada');
    const idli = findTopMatch(searchStaples(app, 'idli', 5), /\bidli\b/i, 'idli');
    const parotta = findTopMatch(searchStaples(app, 'malabar parotta', 5), /parotta/i, 'malabar parotta');
    const idiyappam = findTopMatch(searchStaples(app, 'idiyappam', 5), /idiyappam/i, 'idiyappam');
    const sambar = findTopMatch(searchStaples(app, 'sambar', 5), /sambar/i, 'sambar');
    const rasam = findTopMatch(searchStaples(app, 'rasam', 5), /rasam/i, 'rasam');
    const pesarattu = findTopMatch(searchStaples(app, 'pesarattu', 5), /pesarattu/i, 'pesarattu');
    const plainDosa = findTopMatch(searchStaples(app, 'plain dosa', 5), /plain\s*dosa|\bdosa\b/i, 'plain dosa');

    assert.ok(vada.calories > idli.calories && vada.fats > idli.fats, 'Medu Vada must exceed Idli in kcal & fat');
    assert.ok(parotta.calories > idiyappam.calories && parotta.fats > idiyappam.fats, 'Malabar Parotta must exceed Idiyappam in kcal & fat');
    assert.ok(sambar.calories > rasam.calories, 'Sambar must exceed Rasam in calories');
    assert.ok(pesarattu.protein > plainDosa.protein, 'Pesarattu (moong dal dosa) must exceed Plain Dosa in protein');
});

test('[T2-F10-03] South Indian icon & tone classification consistency', () => {
    const app = bootApp({ mode: 'wasm' });
    const iconOf = food => plain(app.run(`rustWasm.foodIcon(${JSON.stringify(food)})`));

    const coffee = findTopMatch(searchStaples(app, 'filter coffee', 5), /filter\s*coffee/i, 'filter coffee');
    assert.equal(iconOf(coffee)[1], 'drink');

    const chutney = findTopMatch(searchStaples(app, 'coconut chutney', 5), /coconut\s*chutney/i, 'coconut chutney');
    assert.notEqual(iconOf(chutney)[1], 'pack');

    const dosa = findTopMatch(searchStaples(app, 'masala dosa', 5), /masala\s*dosa/i, 'masala dosa');
    assert.ok(['meal', 'grain'].includes(iconOf(dosa)[1]), `Masala Dosa icon tone=${iconOf(dosa)[1]}`);

    const idli = findTopMatch(searchStaples(app, 'idli', 5), /\bidli\b/i, 'idli');
    assert.ok(['grain', 'meal'].includes(iconOf(idli)[1]), `Idli icon tone=${iconOf(idli)[1]}`);

    const fishCurry = findTopMatch(searchStaples(app, 'kerala fish curry', 5), /fish\s*curry/i, 'kerala fish curry');
    assert.ok(['fish', 'meal'].includes(iconOf(fishCurry)[1]), `Kerala Fish Curry icon tone=${iconOf(fishCurry)[1]}`);
});

test('[T2-F10-04] Non-veg South Indian micronutrient fidelity (Kerala Fish Curry & Chettinad Chicken)', () => {
    const app = bootApp({ mode: 'wasm' });
    const fish = findTopMatch(searchStaples(app, 'kerala fish curry', 5), /fish\s*curry/i, 'kerala fish curry');
    assert.ok(
        fish.micros.selenium >= 10 || fish.micros.vitb12 >= 0.5 || fish.micros.phosphorus >= 80,
        `Kerala Fish Curry missing fish micros (Se=${fish.micros.selenium}, B12=${fish.micros.vitb12}, P=${fish.micros.phosphorus})`
    );

    const chicken = findTopMatch(searchStaples(app, 'chettinad chicken', 5), /chettinad/i, 'chettinad chicken');
    assert.ok(
        chicken.micros.niacin >= 3 || chicken.micros.vitb6 >= 0.2 || chicken.micros.phosphorus >= 80,
        `Chettinad Chicken missing poultry micros`
    );
});

test('[T2-F10-05] South Indian multi-item NLP meal parsing', () => {
    const app = bootApp({ mode: 'wasm' });
    const parsed = parseNaturalMeal(app, '2 idlis, 1 katori sambar, 2 tbsp coconut chutney, 1 cup filter coffee', []);
    assert.equal(parsed.items.length, 4, `Expected 4 clauses, got ${parsed.items.length}`);
    assert.ok(parsed.items.every(i => i.matched && i.food), 'One or more South Indian breakfast clauses failed');
    assert.ok(parsed.items[0].amount >= 60 && parsed.items[0].amount <= 115, `2 idlis=${parsed.items[0].amount}`);
    assert.ok(parsed.items[1].amount >= 120 && parsed.items[1].amount <= 185, `1 katori sambar=${parsed.items[1].amount}`);
    assert.ok(parsed.items[2].amount >= 24 && parsed.items[2].amount <= 45, `2 tbsp chutney=${parsed.items[2].amount}`);
    assert.ok(parsed.items[3].amount >= 140 && parsed.items[3].amount <= 260, `1 cup filter coffee=${parsed.items[3].amount}`);
});

test('[T2-F10-06] South Indian cuisine filtering & zero cross-cuisine bleed', () => {
    const app = bootApp({ mode: 'wasm' });
    const dosas = searchStaplesByCuisine(app, 'dosa', 'Indian', 20);
    assert.ok(dosas.length >= 2, `Expected >= 2 dosa varieties in Indian filter, got ${dosas.length}`);
    assert.ok(dosas.every(f => f.region === 'Indian'));

    const appams = searchStaplesByCuisine(app, 'appam', 'Indian', 20);
    assert.ok(appams.length >= 1 && appams.every(f => f.region === 'Indian'));

    assert.deepEqual(searchStaplesByCuisine(app, 'sambar', 'East Asian', 20), []);
});

// ============================================================================
// F11 Edge/Boundary Tests — West, East & NE Indian (6 Tier 2 tests)
// ============================================================================

test('[T2-F11-01] Regional West/East/NE vernacular & spelling aliases', () => {
    const app = bootApp({ mode: 'wasm' });
    const coreCases = [
        ['wada pav', /vada\s*pav/i],
        ['pao bhaji', /pav\s*bhaji/i],
        ['jowar bhakri', /bhakri/i],
        ['khaman', /dhokla|khaman/i],
        ['bengali fish curry', /macher\s*jhol|fish/i]
    ];
    for (const [alias, re] of coreCases) {
        const hit = findTopMatch(searchStaples(app, alias, 5), re, alias);
        assert.equal(hit.region, 'Indian', `Core regional alias "${alias}" matched "${hit.name}" with region="${hit.region}"`);
    }

    const extendedCases = [
        ['holige', /puran\s*poli|holige|obbattu/i],
        ['xitt kodi', /goan\s*fish|fish\s*curry/i],
        ['masor tenga', /tenga/i],
        ['poita bhat', /pakhala|poita|panta/i],
        ['darjeeling momo', /momo/i]
    ];
    let matched = 0;
    const missed = [];
    for (const [alias, re] of extendedCases) {
        const hits = searchStaples(app, alias, 5);
        const hit = hits.find(f => re.test(`${f.name} ${(f.aliases || []).join(' ')}`));
        if (hit) {
            assert.equal(hit.region, 'Indian', `Regional alias "${alias}" matched "${hit.name}" with region="${hit.region}"`);
            matched += 1;
        } else {
            missed.push(`${alias} -> [${hits.map(h => h.name).join(', ')}]`);
        }
    }
    assert.ok(matched >= 3, `Expected >= 3/5 extended West/East/NE vernacular aliases, got ${matched}/5; missed: ${missed.join('; ')}`);
});

test('[T2-F11-02] Puran Poli sweet safety vs savory West/East staples in Micronutrient Advisor', () => {
    const app = bootApp({ mode: 'wasm' });
    const puran = findTopMatch(searchStaples(app, 'puran poli', 5), /puran\s*poli/i, 'puran poli');
    assert.ok(
        puran.type === 'Sweet' || Number(puran.addedSugar || 0) > 10,
        `Puran Poli should be Sweet or addedSugar > 10g (got type="${puran.type}", addedSugar=${puran.addedSugar})`
    );

    const targets = {};
    const avgIntakes = {};
    for (const k of CANONICAL_MICRO_KEYS) {
        targets[k] = 100;
        avgIntakes[k] = ['iron', 'folate', 'potassium', 'magnesium'].includes(k) ? 0 : 120;
    }
    const advice = plain(app.run(`rustWasm.micronutrientGapAdvice(${JSON.stringify({ avgIntakes, targets, daysCount: 7 })})`));
    assertAdvisorSafety(advice, 'west-east-advisor', { minGaps: 1 });
    for (const gap of advice.gaps) {
        assert.ok(
            !gap.topFoods.some(e => /puran\s*poli/i.test((e.food || e).name)),
            'Puran Poli must never be recommended by Micronutrient Advisor'
        );
    }

    for (const [q, re] of [['bhakri', /bhakri/i], ['dalma', /dalma/i], ['shukto', /shukto/i]]) {
        const h = findTopMatch(searchStaples(app, q, 5), re, q);
        assert.ok(['Grain', 'Legume', 'Vegetable', 'Mixed Dish'].includes(h.type), `${h.name} unexpected type "${h.type}"`);
    }
});

test('[T2-F11-03] Regional micronutrient authenticity (Aloo Posto, Sattu, Bhakri, Macher Jhol)', () => {
    const app = bootApp({ mode: 'wasm' });
    const posto = findTopMatch(searchStaples(app, 'aloo posto', 5), /posto/i, 'aloo posto');
    assert.ok(posto.micros.calcium >= 30 && posto.micros.manganese >= 0.2, 'Aloo Posto missing poppy seed Ca/Mn');

    const sattuHits = searchStaples(app, 'sattu', 10);
    const sattu = sattuHits.find(f => /sattu/i.test(f.name) && !/litti/i.test(f.name) && f.type !== 'Beverage' && f.calories >= 250)
        || findTopMatch(sattuHits, /sattu/i, 'sattu');
    assert.ok(sattu.micros.iron >= 3.0 && sattu.micros.folate >= 80 && sattu.micros.magnesium >= 70, 'Sattu missing Fe/folate/Mg');

    const bhakri = findTopMatch(searchStaples(app, 'bhakri', 5), /bhakri/i, 'bhakri');
    assert.ok(bhakri.micros.magnesium >= 40 && bhakri.micros.phosphorus >= 100, 'Bhakri missing millet Mg/P');

    const jhol = findTopMatch(searchStaples(app, 'macher jhol', 5), /macher\s*jhol/i, 'macher jhol');
    assert.ok(jhol.micros.selenium >= 8 || jhol.micros.vitb12 >= 0.5 || jhol.micros.phosphorus >= 70, 'Macher Jhol missing fish micros');
});

test('[T2-F11-04] Comparative energy-density sanity across cooking methods (Luchi, Pakhala, Shukto, Kosha, Tenga, Vada Pav, Dhokla)', () => {
    const app = bootApp({ mode: 'wasm' });
    const luchi = findTopMatch(searchStaples(app, 'luchi', 5), /luchi/i, 'luchi');
    const pakhala = findTopMatch(searchStaples(app, 'pakhala bhata', 5), /pakhala/i, 'pakhala bhata');
    const shukto = findTopMatch(searchStaples(app, 'shukto', 5), /shukto/i, 'shukto');
    const kosha = findTopMatch(searchStaples(app, 'kosha mangsho', 5), /kosha\s*mangsho/i, 'kosha mangsho');
    const tenga = findTopMatch(searchStaples(app, 'fish tenga', 5), /tenga/i, 'fish tenga');
    const vadaPav = findTopMatch(searchStaples(app, 'vada pav', 5), /vada\s*pav/i, 'vada pav');
    const dhokla = findTopMatch(searchStaples(app, 'khaman dhokla', 5), /dhokla/i, 'khaman dhokla');

    assert.ok(luchi.calories > pakhala.calories * 2.5, 'Luchi must be >2.5x Pakhala calories');
    assert.ok(luchi.calories > shukto.calories * 2.0, 'Luchi must be >2x Shukto calories');
    assert.ok(kosha.calories > tenga.calories, 'Kosha Mangsho must exceed Fish Tenga calories');
    assert.ok(vadaPav.calories > dhokla.calories, 'Vada Pav must exceed steamed Dhokla calories');
});

test('[T2-F11-05] West & Himalayan Indian NLP meal parsing (poha, dhokla, 6 chicken momos, thukpa)', () => {
    const app = bootApp({ mode: 'wasm' });
    const m1 = parseNaturalMeal(app, '1 bowl poha, 2 pieces dhokla', []);
    assert.equal(m1.items.length, 2);
    assert.ok(m1.items.every(i => i.matched && i.food));
    assert.match(m1.items[0].food.name, /poha/i);
    assert.match(m1.items[1].food.name, /dhokla/i);

    const m2 = parseNaturalMeal(app, '6 chicken momos and 1 bowl thukpa', []);
    assert.equal(m2.items.length, 2);
    assert.ok(m2.items.every(i => i.matched && i.food));
    assert.match(m2.items[0].food.name, /momo/i);
    assert.ok(m2.items[0].amount >= 120 && m2.items[0].amount <= 210, `6 chicken momos=${m2.items[0].amount}g (anti-double-count check)`);
    assert.match(m2.items[1].food.name, /thukpa/i);
    assert.ok(m2.items[1].amount >= 240 && m2.items[1].amount <= 450, `1 bowl thukpa=${m2.items[1].amount}g`);
});

test('[T2-F11-06] Regional West/East/NE cuisine filtering consistency under Indian filter', () => {
    const app = bootApp({ mode: 'wasm' });
    for (const q of ['poha', 'dhokla', 'vindaloo', 'macher jhol', 'litti', 'momos']) {
        const hits = searchStaplesByCuisine(app, q, 'Indian', 10);
        assert.ok(hits.length >= 1, `Expected >= 1 hit for "${q}" under Indian filter`);
        assert.ok(hits.every(h => h.region === 'Indian'));
    }
});

// ============================================================================
// F12 Edge/Boundary Tests — Indian Staples, Aliases, Safety & Parity (6 Tier 2 tests)
// ============================================================================

test('[T2-F12-01] Pan-Indian vernacular ingredient & street-food aliases', () => {
    const app = bootApp({ mode: 'wasm' });
    const required = [
        ['golgappa', /pani\s*puri|golgappa/i],
        ['puchka', /pani\s*puri|golgappa/i],
        ['roshogolla', /rasgulla|roshogolla/i],
        ['payasam', /kheer|payasam/i],
        ['laddu', /ladoo|laddu/i],
        ['gur', /jaggery|\bgur\b/i],
        ['arhar', /toor\s*dal|arhar/i],
        ['nachni', /ragi/i]
    ];
    for (const [alias, re] of required) {
        const hit = findTopMatch(searchStaples(app, alias, 5), re, alias);
        assert.equal(hit.region, 'Indian', `Core alias "${alias}" wrong region`);
    }

    const regionalVariants = [
        ['nutrela', /soya\s*chunk|soy\s*chunk/i],
        ['jola', /jowar/i],
        ['kambu', /bajra/i]
    ];
    let regHitCount = 0;
    for (const [alias, re] of regionalVariants) {
        const hits = searchStaples(app, alias, 5);
        const hit = hits.find(f => f.region === 'Indian' && (re.test(f.name) || (f.aliases || []).some(a => re.test(a))));
        if (hit) regHitCount += 1;
    }
    assert.ok(regHitCount >= 2, `Expected >= 2/3 regional brand/millet aliases (nutrela/jola/kambu), got ${regHitCount}/3`);

    const additional = [
        ['bhajiya', /pakora|bhajiya/i],
        ['gajrela', /gajar.*halwa/i],
        ['bellam', /jaggery/i],
        ['thayir', /dahi|curd/i],
        ['mattha', /chaas|buttermilk/i],
        ['majjiga', /chaas|buttermilk/i],
        ['meal maker', /soya\s*chunk|soy\s*chunk/i],
        ['phool makhana', /makhana/i],
        ['bhuna chana', /roasted\s*chana/i],
        ['chakki atta', /atta|whole\s*wheat/i]
    ];
    let hitCount = 0;
    for (const [alias, re] of additional) {
        const hits = searchStaples(app, alias, 5);
        if (hits.some(f => f.region === 'Indian' && (re.test(f.name) || (f.aliases || []).some(a => re.test(a))))) {
            hitCount += 1;
        }
    }
    assert.ok(hitCount >= 8, `Expected >= 8/10 additional pan-Indian vernacular aliases to hit, got ${hitCount}/10`);
});

test('[T2-F12-02] Indian NLP alias table end-to-end multi-meal parsing', () => {
    const app = bootApp({ mode: 'wasm' });
    const s1 = parseNaturalMeal(app, '1 cup masala chai and 2 samosas for snack', []);
    assert.equal(s1.mealOverride, 'snacks');
    assert.equal(s1.items.length, 2);
    assert.ok(s1.items.every(i => i.matched && i.food));
    assert.ok(s1.items[1].amount >= 120 && s1.items[1].amount <= 240, `2 samosas=${s1.items[1].amount}`);

    const s2 = parseNaturalMeal(app, '1 glass chaas, 1 katori dahi, 1 tsp ghee', []);
    assert.equal(s2.items.length, 3);
    assert.ok(s2.items.every(i => i.matched && i.food));
    assert.ok(s2.items[0].amount >= 190 && s2.items[0].amount <= 270, `1 glass chaas=${s2.items[0].amount}`);
    assert.ok(s2.items[2].amount >= 4 && s2.items[2].amount <= 7, `1 tsp ghee=${s2.items[2].amount}`);

    const s3 = parseNaturalMeal(app, '50g soya chunks, 100g atta, 1 glass lassi', []);
    assert.equal(s3.items.length, 3);
    assert.ok(s3.items.every(i => i.matched && i.food));
    assert.equal(s3.items[0].amount, 50);

    const s4 = parseNaturalMeal(app, '2 gulab jamun, 1 katori kheer', []);
    assert.equal(s4.items.length, 2);
    assert.ok(s4.items.every(i => i.matched && i.food));
    assert.ok(s4.items[0].amount >= 70 && s4.items[0].amount <= 140, `2 gulab jamun=${s4.items[0].amount}`);
});

test('[T2-F12-03] Zero Indian mithai, chaat snacks, beverages, ghee, achaar, or jaggery in Micronutrient Advisor', () => {
    const app = bootApp({ mode: 'wasm' });
    const targets = {};
    for (const k of CANONICAL_MICRO_KEYS) targets[k] = 100;

    for (let i = 0; i < NON_LIMIT_MICRO_KEYS.length; i += 4) {
        const batch = NON_LIMIT_MICRO_KEYS.slice(i, i + 4);
        const avgIntakes = {};
        for (const k of CANONICAL_MICRO_KEYS) avgIntakes[k] = batch.includes(k) ? 0 : 120;
        const advice = plain(app.run(`rustWasm.micronutrientGapAdvice(${JSON.stringify({ avgIntakes, targets, daysCount: 7 })})`));
        assertAdvisorSafety(advice, `indian-advisor-batch[${batch.join(',')}]`, { minGaps: 1 });
        for (const gap of advice.gaps) {
            for (const entry of gap.topFoods) {
                const food = entry.food || entry;
                if (food.region === 'Indian') {
                    assert.ok(
                        !['Sweet', 'Snack', 'Beverage', 'Condiment', 'Fats/Oils'].includes(food.type),
                        `Indian ${food.type} "${food.name}" leaked into advisor gap "${gap.id}"`
                    );
                }
            }
        }
    }
});

test('[T2-F12-04] Dry-vs-cooked hydration ratios (Poha, Dals, Soya Chunks)', () => {
    const app = bootApp({ mode: 'wasm' });
    const dryPoha = searchStaples(app, 'dry poha', 5).find(f => /poha/i.test(f.name) && f.calories >= 300)
        || findTopMatch(searchStaples(app, 'flattened rice', 5), /poha|flattened\s*rice/i, 'dry poha');
    const kandaPoha = findTopMatch(searchStaples(app, 'kanda poha', 5), /kanda\s*poha/i, 'kanda poha');
    assert.ok(dryPoha.calories >= kandaPoha.calories * 1.8, `Dry Poha (${dryPoha.calories}) vs Kanda Poha (${kandaPoha.calories})`);

    const dryToor = searchStaples(app, 'toor dal', 10).find(f => /toor\s*dal/i.test(f.name) && f.calories >= 280);
    assert.ok(dryToor, 'Expected dry Toor Dal entry');
    const dalTadka = findTopMatch(searchStaples(app, 'dal tadka', 5), /dal\s*tadka/i, 'dal tadka');
    assert.ok(dryToor.calories >= dalTadka.calories * 2.2, `Dry Toor Dal (${dryToor.calories}) vs Dal Tadka (${dalTadka.calories})`);

    const soyaHits = searchStaples(app, 'soya chunks', 10);
    const drySoya = soyaHits.find(f => /soya|soy/i.test(f.name) && f.protein >= 42);
    const cookedSoya = soyaHits.find(f => /soya|soy/i.test(f.name) && f.protein >= 12 && f.protein < 30);
    assert.ok(drySoya, `Expected dry soya chunks entry (protein >= 42g), got: [${soyaHits.map(s => `${s.name}(P=${s.protein})`).join(', ')}]`);
    assert.ok(cookedSoya, `Expected cooked/rehydrated soya chunks entry (protein 12..30g, contracted by PROJECT.md F12), got: [${soyaHits.map(s => `${s.name}(P=${s.protein})`).join(', ')}]`);
    assert.ok(drySoya.protein >= cookedSoya.protein * 2.2, `Dry soya P=${drySoya.protein} vs cooked P=${cookedSoya.protein}`);
});

test('[T2-F12-05] Nutritional differentiation across Indian beverages, snacks, mithai & buffalo vs cow milk', () => {
    const app = bootApp({ mode: 'wasm' });
    const chaas = findTopMatch(searchStaples(app, 'chaas', 5), /chaas|buttermilk/i, 'chaas');
    const sweetLassi = searchStaples(app, 'sweet lassi', 5).find(f => /lassi/i.test(f.name) && f.sugar >= 6)
        || findTopMatch(searchStaples(app, 'mango lassi', 5), /lassi/i, 'sweet/mango lassi');
    assert.ok(chaas.calories < sweetLassi.calories && chaas.sugar < sweetLassi.sugar, 'Chaas must be lower kcal & sugar than Sweet/Mango Lassi');

    const chana = findTopMatch(searchStaples(app, 'roasted chana', 5), /roasted\s*chana/i, 'roasted chana');
    const bhujia = findTopMatch(searchStaples(app, 'bhujia', 5), /bhujia|namkeen/i, 'bhujia');
    assert.ok(chana.fats < bhujia.fats, 'Roasted Chana must be lower fat than Bhujia/Namkeen');

    const rasgulla = findTopMatch(searchStaples(app, 'rasgulla', 5), /rasgulla/i, 'rasgulla');
    const gulab = findTopMatch(searchStaples(app, 'gulab jamun', 5), /gulab\s*jamun/i, 'gulab jamun');
    const mysore = findTopMatch(searchStaples(app, 'mysore pak', 5), /mysore\s*pak/i, 'mysore pak');
    assert.ok(rasgulla.fats < gulab.fats && rasgulla.fats < mysore.fats, 'Rasgulla must be lower fat than Gulab Jamun & Mysore Pak');

    const buffMilk = findTopMatch(searchStaples(app, 'buffalo milk', 5), /buffalo\s*milk/i, 'buffalo milk');
    const cowMilk = findTopMatch(searchStaples(app, 'whole milk', 5), /whole\s*milk/i, 'whole milk');
    assert.ok(buffMilk.fats > cowMilk.fats, `Buffalo milk fat (${buffMilk.fats}) must exceed cow whole milk (${cowMilk.fats})`);
});

test('[T2-F12-06] Indian catalog macro-completeness (>= 140 items, >= 11 types) & Fallback-CSP parity', () => {
    const wasmApp = bootApp({ mode: 'wasm' });
    const fbApp = bootApp({ mode: 'fallback' });

    const wasmIndian = fullStapleFoods(wasmApp).filter(f => f.region === 'Indian');
    const fbIndian = fullStapleFoods(fbApp).filter(f => f.region === 'Indian');
    assert.ok(wasmIndian.length >= 140, `Expected >= 140 Indian staples in WASM, got ${wasmIndian.length}`);
    assert.equal(fbIndian.length, wasmIndian.length, `Fallback Indian count (${fbIndian.length}) != WASM (${wasmIndian.length})`);

    const types = new Set(wasmIndian.map(f => f.type));
    assert.ok(types.size >= 11, `Expected Indian catalog spanning >= 11 food types, got ${types.size}: [${[...types].join(', ')}]`);

    for (const [q, re] of [
        ['roti', /roti|chapati/i],
        ['masala dosa', /masala\s*dosa/i],
        ['ragi', /ragi/i],
        ['soya chunks', /soya\s*chunk|soy\s*chunk/i],
        ['gulab jamun', /gulab\s*jamun/i],
        ['masala chai', /masala\s*chai|chai/i],
        ['ghee', /\bghee\b/i],
        ['samosa', /samosa/i],
        ['macher jhol', /macher\s*jhol/i],
        ['vada pav', /vada\s*pav/i]
    ]) {
        findTopMatch(searchStaples(fbApp, q, 5), re, `fallback:${q}`);
    }
});
