'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
    bootApp,
    plain,
    findTopMatch,
    searchStaples,
    searchStaplesByCuisine,
    listCuisines,
    fullStapleFoods,
    parseNaturalMeal
} = require('../helpers.cjs');
const {
    CANONICAL_REGIONS,
    CANONICAL_MICRO_KEYS
} = require('../lib/contracts.cjs');
const {
    assertAllFoodInvariants,
    assertUniqueAndNonDuped,
    assertMicronutrientRichnessAndUniqueness,
    assertAdvisorSafety
} = require('../lib/dq-validator.cjs');

// ============================================================================
// F13 Edge/Boundary Tests — East & Southeast Asian (7 Tier 2 tests)
// ============================================================================

test('[T2-F13-01] False-positive regression guard: "ramen" ↛ Multivitamin, "dim sum" ↛ Condiment', () => {
    const app = bootApp({ mode: 'wasm' });
    const ramenHits = searchStaples(app, 'ramen', 5);
    assert.ok(ramenHits.length >= 1, 'Expected ramen matches in top-5');
    assert.ok(!ramenHits.some(f => f.type === 'Supplement' || /multivitamin/i.test(f.name)), 'ramen leaked Supplement/Multivitamin');

    const dimSumHits = searchStaples(app, 'dim sum', 5);
    assert.ok(dimSumHits.length >= 1, 'Expected dim sum matches in top-5');
    assert.ok(!dimSumHits.some(f => f.type === 'Condiment'), `dim sum leaked Condiment: [${dimSumHits.map(h => h.name).join(', ')}]`);
});

test('[T2-F13-02] Short 2-char multi-word token guard: "pho bo", "banh mi"', () => {
    const app = bootApp({ mode: 'wasm' });
    const phoBo = searchStaples(app, 'pho bo', 5);
    assert.ok(phoBo.length >= 1, 'Expected pho bo matches');
    assert.match(phoBo[0].name, /\bpho\b|phở/i, `Top result for "pho bo" was "${phoBo[0].name}"`);
    assert.ok(!phoBo.some(f => /bok\s*choy|boiled\s*egg/i.test(f.name)), 'pho bo leaked Bok Choy / Boiled Egg');

    const banhMi = searchStaples(app, 'banh mi', 5);
    assert.ok(banhMi.length >= 1, 'Expected banh mi matches');
    assert.match(banhMi[0].name, /banh\s*mi|bánh\s*mì/i, `Top result for "banh mi" was "${banhMi[0].name}"`);
    assert.ok(!banhMi.some(f => /miso\s*paste|coconut\s*milk|lamb\s*mince/i.test(f.name)), 'banh mi leaked via "mi" token');
});

test('[T2-F13-03] Diacritic Unicode normalization & mixed case resilience (PHỞ BÒ, BÁNH MÌ, GYŌZA, NFD)', () => {
    const app = bootApp({ mode: 'wasm' });
    findTopMatch(searchStaples(app, 'PHỞ BÒ', 3), /\bpho\b|phở/i, 'PHỞ BÒ');
    findTopMatch(searchStaples(app, 'BÁNH MÌ', 3), /banh\s*mi|bánh\s*mì/i, 'BÁNH MÌ');
    findTopMatch(searchStaples(app, 'GYŌZA', 3), /gyoza|gyōza/i, 'GYŌZA');

    findTopMatch(searchStaples(app, 'pho\u031b\u0309', 5), /\bpho\b|phở/i, 'NFD pho\\u031b\\u0309');
    findTopMatch(searchStaples(app, 'ba\u0301nh mi\u0300', 5), /banh\s*mi|bánh\s*mì/i, 'NFD ba\\u0301nh mi\\u0300');
});

test('[T2-F13-04] Sweet & sugary East/SE Asian drinks/desserts excluded from Micronutrient Advisor', () => {
    const app = bootApp({ mode: 'wasm' });
    const targets = {};
    const avgIntakes = {};
    for (const k of CANONICAL_MICRO_KEYS) {
        targets[k] = 100;
        avgIntakes[k] = ['calcium', 'iron', 'magnesium', 'vitc', 'potassium', 'vitk'].includes(k) ? 0 : 120;
    }
    const advice = plain(app.run(`rustWasm.micronutrientGapAdvice(${JSON.stringify({ avgIntakes, targets, daysCount: 7 })})`));
    assertAdvisorSafety(advice, 'F13-advisor', { minGaps: 1 });

    const forbidden = /bubble\s*tea|\bboba\b|thai\s*iced\s*tea|ca\s*phe\s*sua\s*da|mango\s*sticky\s*rice/i;
    for (const gap of advice.gaps) {
        for (const e of gap.topFoods) {
            const food = e.food || e;
            assert.doesNotMatch(food.name, forbidden, `Forbidden F13 item "${food.name}" recommended for "${gap.id}"`);
        }
    }
});

test('[T2-F13-05] Region boundary isolation: East Asian vs Southeast Asian', () => {
    const app = bootApp({ mode: 'wasm' });
    const padThaiInEA = searchStaplesByCuisine(app, 'pad thai', 'East Asian', 20);
    assert.ok(!padThaiInEA.some(f => /pad\s*thai/i.test(f.name)), 'Pad Thai leaked into East Asian region');

    const ramenInSEA = searchStaplesByCuisine(app, 'ramen', 'Southeast Asian', 20);
    assert.ok(!ramenInSEA.some(f => /ramen/i.test(f.name)), 'Ramen leaked into Southeast Asian region');
});

test('[T2-F13-06] Beverage vs solid servingUnit & realistic serving bounds across F13', () => {
    const app = bootApp({ mode: 'wasm' });
    const ea = searchStaplesByCuisine(app, '', 'East Asian', 200);
    const sea = searchStaplesByCuisine(app, '', 'Southeast Asian', 200);
    const combined = [...ea, ...sea];
    assert.ok(combined.length >= 65, `Expected >= 65 combined East+SE Asian foods, got ${combined.length}`);

    for (const f of combined) {
        assert.equal(f.servingSize, 100, `${f.name}: servingSize=${f.servingSize}`);
        assert.ok(f.servingQuantity >= 3 && f.servingQuantity <= 600, `${f.name}: servingQuantity=${f.servingQuantity}`);
        if (f.type === 'Beverage') {
            assert.ok(f.servingUnit === 'ml' || f.servingUnit === 'g');
            assert.ok(f.servingQuantity >= 150 && f.servingQuantity <= 600, `Beverage "${f.name}" servingQuantity=${f.servingQuantity}`);
        }
    }
});

test('[T2-F13-07] Strict-CSP fallback parity for East & Southeast Asian search & diacritics', () => {
    const wasmApp = bootApp({ mode: 'wasm' });
    const fbApp = bootApp({ mode: 'fallback' });

    findTopMatch(searchStaples(fbApp, 'phở bò', 5), /\bpho\b|phở/i, 'fb:phở bò');
    findTopMatch(searchStaples(fbApp, 'bánh mì', 5), /banh\s*mi|bánh\s*mì/i, 'fb:bánh mì');
    findTopMatch(searchStaples(fbApp, 'natto', 5), /natto/i, 'fb:natto');
    const dimSum = searchStaples(fbApp, 'dim sum', 5);
    assert.ok(dimSum.length >= 1 && !dimSum.some(f => f.type === 'Condiment'), 'Fallback dim sum leaked Condiment');

    const wSea = searchStaplesByCuisine(wasmApp, '', 'Southeast Asian', 200);
    const fSea = searchStaplesByCuisine(fbApp, '', 'Southeast Asian', 200);
    assert.equal(fSea.length, wSea.length, `Fallback Southeast Asian count (${fSea.length}) != WASM (${wSea.length})`);
});

// ============================================================================
// F14 Edge/Boundary Tests — South Asian Neighbors & Middle Eastern (7 Tier 2 tests)
// ============================================================================

test('[T2-F14-01] False-positive regression guard: "pita" ranks Pita Bread #1 (NOT Pepitas)', () => {
    const app = bootApp({ mode: 'wasm' });
    const hits = searchStaples(app, 'pita', 5);
    assert.ok(hits.length >= 1, 'Expected pita matches');
    assert.match(hits[0].name, /pita/i, `Top hit for "pita" was "${hits[0].name}"`);
    assert.doesNotMatch(hits[0].name, /pepitas|pumpkin\s*seeds/i);
});

test('[T2-F14-02] Region boundary separation: South Asian vs Indian vs Middle Eastern', () => {
    const app = bootApp({ mode: 'wasm' });
    const sa = searchStaplesByCuisine(app, '', 'South Asian', 200);
    const ind = searchStaplesByCuisine(app, '', 'Indian', 300);
    const me = searchStaplesByCuisine(app, '', 'Middle Eastern', 200);

    const saNames = new Set(sa.map(f => f.name.toLowerCase()));
    const indNames = new Set(ind.map(f => f.name.toLowerCase()));
    for (const n of saNames) {
        assert.ok(!indNames.has(n), `Overlap between South Asian and Indian regions: "${n}"`);
    }

    assert.ok(sa.some(f => /nihari|kottu|dal\s*bhat/i.test(f.name)), 'South Asian missing Nihari/Kottu/Dal Bhat');
    assert.ok(ind.some(f => /masala\s*dosa|dal\s*tadka/i.test(f.name)), 'Indian missing Masala Dosa/Dal Tadka');
    assert.ok(me.some(f => /ghormeh\s*sabzi|shawarma/i.test(f.name)), 'Middle Eastern missing Ghormeh Sabzi/Shawarma');
});

test('[T2-F14-03] Turkish dotless ı / dotted İ, NFD combining marks & apostrophe handling (za\'atar, çorbası, döner)', () => {
    const app = bootApp({ mode: 'wasm' });
    findTopMatch(searchStaples(app, 'mercimek çorbası', 5), /mercimek|lentil\s*soup/i, 'mercimek çorbası');
    findTopMatch(searchStaples(app, 'MERCIMEK CORBASI', 5), /mercimek|lentil\s*soup/i, 'MERCIMEK CORBASI');
    findTopMatch(searchStaples(app, 'DÖNER', 5), /doner|döner/i, 'DÖNER');
    findTopMatch(searchStaples(app, 'do\u0308ner', 5), /doner|döner/i, 'NFD do\\u0308ner');

    // Deterministic apostrophe matching on synthetic DB (guaranteed non-vacuous)
    const apostropheDb = [{
        name: "Manakish Za'atar", aliases: ['zaatar bread'], calories: 270, protein: 8, carbs: 42, fats: 8,
        servingSize: 100, servingUnit: 'g', type: 'Grain', store: 'Test DB'
    }];
    for (const q of ["za'atar", 'zaatar', "manakish za'atar", 'manakish zaatar']) {
        const hits = plain(app.run(`rustWasm.localFuzzyMatches(${JSON.stringify(q)}, ${JSON.stringify(apostropheDb)})`));
        assert.ok(hits.length >= 1 && hits[0].name === "Manakish Za'atar", `Apostrophe query "${q}" failed to match Manakish Za'atar`);
    }

    // Also verify real catalog za'atar hit whenever present
    const full = fullStapleFoods(app);
    if (full.some(f => /za.?atar/i.test(`${f.name} ${(f.aliases || []).join(' ')}`))) {
        findTopMatch(searchStaples(app, "za'atar", 5), /za.?atar|manakish/i, "catalog za'atar");
    }
});

test('[T2-F14-04] High-sugar Middle Eastern & South Asian sweets/beverages excluded from Advisor', () => {
    const app = bootApp({ mode: 'wasm' });
    const targets = {};
    const avgIntakes = {};
    for (const k of CANONICAL_MICRO_KEYS) {
        targets[k] = 100;
        avgIntakes[k] = ['calcium', 'iron', 'zinc', 'magnesium', 'folate', 'vite'].includes(k) ? 0 : 120;
    }
    const advice = plain(app.run(`rustWasm.micronutrientGapAdvice(${JSON.stringify({ avgIntakes, targets, daysCount: 7 })})`));
    assertAdvisorSafety(advice, 'F14-advisor', { minGaps: 1 });

    const forbidden = /baklava|halva|sohan|sel\s*roti|ayran/i;
    for (const gap of advice.gaps) {
        for (const e of gap.topFoods) {
            const food = e.food || e;
            assert.doesNotMatch(food.name, forbidden, `Forbidden F14 item "${food.name}" recommended for "${gap.id}"`);
        }
    }
});

test('[T2-F14-05] Total-carb & Dual-Atwater integrity across 100% of F14 foods', () => {
    const app = bootApp({ mode: 'wasm' });
    const sa = searchStaplesByCuisine(app, '', 'South Asian', 200);
    const me = searchStaplesByCuisine(app, '', 'Middle Eastern', 200);
    assert.ok(sa.length >= 14 && me.length >= 25);
    assertAllFoodInvariants([...sa, ...me], 'F14-all');
});

test('[T2-F14-06] Case-insensitive sub-cuisine filter via searchStaplesByCuisine across F14 sub-cuisines', () => {
    const app = bootApp({ mode: 'wasm' });
    const f14Foods = [
        ...searchStaplesByCuisine(app, '', 'Middle Eastern', 200),
        ...searchStaplesByCuisine(app, '', 'South Asian', 200)
    ];
    const bySub = new Map();
    for (const f of f14Foods) {
        const c = (f.cuisine || '').trim();
        if (!c || c.toLowerCase() === (f.region || '').toLowerCase()) continue;
        const key = c.toLowerCase();
        bySub.set(key, (bySub.get(key) || 0) + 1);
    }

    const qualifying = [...bySub.entries()].filter(([, cnt]) => cnt >= 3).map(([k]) => k);
    assert.ok(
        qualifying.length >= 3,
        `Expected >= 3 distinct F14 sub-cuisines with >= 3 items each, got: ${JSON.stringify([...bySub.entries()])}`
    );

    for (const sub of qualifying.slice(0, 6)) {
        const lowerHits = searchStaplesByCuisine(app, '', sub.toLowerCase(), 100);
        const upperHits = searchStaplesByCuisine(app, '', sub.toUpperCase(), 100);
        assert.ok(lowerHits.length >= 3, `Expected >= 3 items for sub-cuisine "${sub}", got ${lowerHits.length}`);
        assert.deepEqual(
            lowerHits.map(f => f.name),
            upperHits.map(f => f.name),
            `Case-insensitivity mismatch for sub-cuisine "${sub}"`
        );
        for (const h of lowerHits) {
            assert.ok(
                (h.cuisine || '').toLowerCase() === sub || (h.region || '').toLowerCase() === sub,
                `Item "${h.name}" (cuisine=${h.cuisine}, region=${h.region}) did not match sub-cuisine "${sub}"`
            );
        }
    }
});

test('[T2-F14-07] Strict-CSP fallback parity for Turkish diacritics & F14 cuisine browse', () => {
    const wasmApp = bootApp({ mode: 'wasm' });
    const fbApp = bootApp({ mode: 'fallback' });

    findTopMatch(searchStaples(fbApp, 'döner', 5), /doner|döner/i, 'fb:döner');
    findTopMatch(searchStaples(fbApp, 'mercimek çorbası', 5), /mercimek|lentil\s*soup/i, 'fb:mercimek çorbası');
    findTopMatch(searchStaples(fbApp, 'kottu roti', 5), /kottu|kothu/i, 'fb:kottu roti');
    findTopMatch(searchStaples(fbApp, 'ghormeh sabzi', 5), /ghormeh\s*sabzi/i, 'fb:ghormeh sabzi');

    const wMe = searchStaplesByCuisine(wasmApp, '', 'Middle Eastern', 200);
    const fMe = searchStaplesByCuisine(fbApp, '', 'Middle Eastern', 200);
    assert.equal(fMe.length, wMe.length);
});

// ============================================================================
// F15 Edge/Boundary Tests — European & Mediterranean (7 Tier 2 tests)
// ============================================================================

test('[T2-F15-01] False-positive guard: "indian" NEVER returns UK Fish and Chips', () => {
    const app = bootApp({ mode: 'wasm' });
    const hits = searchStaples(app, 'indian', 25);
    assert.ok(hits.length >= 5, 'Expected Indian hits');
    assert.ok(!hits.some(f => /fish\s+and\s+chips/i.test(f.name)), '"indian" leaked Fish and Chips');
});

test('[T2-F15-02] European sweets & pastries excluded from Micronutrient Gap Advisor', () => {
    const app = bootApp({ mode: 'wasm' });
    const targets = {};
    const avgIntakes = {};
    for (const k of CANONICAL_MICRO_KEYS) {
        targets[k] = 100;
        avgIntakes[k] = ['calcium', 'iron', 'vita', 'vitb12', 'folate', 'selenium'].includes(k) ? 0 : 120;
    }
    const advice = plain(app.run(`rustWasm.micronutrientGapAdvice(${JSON.stringify({ avgIntakes, targets, daysCount: 7 })})`));
    assertAdvisorSafety(advice, 'F15-advisor', { minGaps: 1 });

    const forbidden = /tiramisu|pastel\s*de\s*nata|churros|stroopwafel/i;
    for (const gap of advice.gaps) {
        for (const e of gap.topFoods) {
            assert.doesNotMatch((e.food || e).name, forbidden, `European sweet "${(e.food || e).name}" leaked into advisor`);
        }
    }
});

test('[T2-F15-03] Apostrophe & punctuation edge queries (shepherd\'s pie, crêpe, boeuf bourguignon)', () => {
    const app = bootApp({ mode: 'wasm' });
    const sp1 = findTopMatch(searchStaples(app, "shepherd's pie", 3), /shepherd/i, "shepherd's pie");
    const sp2 = findTopMatch(searchStaples(app, 'shepherds pie', 3), /shepherd/i, 'shepherds pie');
    assert.equal(sp1.name, sp2.name);

    const cr1 = findTopMatch(searchStaples(app, 'crêpe', 3), /crepe|crêpe/i, 'crêpe');
    const cr2 = findTopMatch(searchStaples(app, 'crepe', 3), /crepe|crêpe/i, 'crepe');
    assert.equal(cr1.name, cr2.name);

    const bb1 = findTopMatch(searchStaples(app, 'boeuf bourguignon', 5), /bourguignon/i, 'boeuf bourguignon');
    const bb2 = findTopMatch(searchStaples(app, 'beef bourguignon', 5), /bourguignon/i, 'beef bourguignon');
    assert.equal(bb1.name, bb2.name);
});

test('[T2-F15-04] Uppercase & mixed-case Nordic/Slavic diacritics (KÖTTBULLAR, RUGBRØD, ĆEVAPI, SPÄTZLE)', () => {
    const app = bootApp({ mode: 'wasm' });
    const corePairs = [
        ['KÖTTBULLAR', 'köttbullar', /meatball|kottbullar|köttbullar/i],
        ['RUGBRØD', 'rugbrød', /rugbrod|rugbrød|rye\s*bread/i],
        ['GULYÁS', 'gulyás', /goulash|gulyas|gulyás/i]
    ];
    for (const [upper, lower, re] of corePairs) {
        const uHit = findTopMatch(searchStaples(app, upper, 5), re, upper);
        const lHit = findTopMatch(searchStaples(app, lower, 5), re, lower);
        assert.equal(uHit.name, lHit.name, `Uppercase "${upper}" diverged from lowercase "${lower}"`);
    }

    // Deterministic uppercase Slavic/German diacritic check (non-vacuous regardless of catalog dish swap)
    const synthDb = [
        { name: 'Cevapi', calories: 260, protein: 18, carbs: 2, fats: 20, servingSize: 100, servingUnit: 'g', type: 'Meat', store: 'Test' },
        { name: 'Spatzle', calories: 170, protein: 6, carbs: 30, fats: 3, servingSize: 100, servingUnit: 'g', type: 'Grain', store: 'Test' }
    ];
    for (const [upper, lower, expected] of [['ĆEVAPI', 'ćevapi', 'Cevapi'], ['SPÄTZLE', 'spätzle', 'Spatzle']]) {
        const uHits = plain(app.run(`rustWasm.localFuzzyMatches(${JSON.stringify(upper)}, ${JSON.stringify(synthDb)})`));
        const lHits = plain(app.run(`rustWasm.localFuzzyMatches(${JSON.stringify(lower)}, ${JSON.stringify(synthDb)})`));
        assert.ok(uHits.length >= 1 && uHits[0].name === expected, `Uppercase "${upper}" failed on synthetic DB`);
        assert.equal(uHits[0].name, lHits[0].name, `Uppercase "${upper}" diverged from lowercase "${lower}"`);
    }
});

test('[T2-F15-05] Region filter isolation: European query inside Indian vs European', () => {
    const app = bootApp({ mode: 'wasm' });
    assert.deepEqual(searchStaplesByCuisine(app, 'carbonara', 'Indian', 20), []);
    const euro = searchStaplesByCuisine(app, 'carbonara', 'European', 20);
    assert.ok(euro.length >= 1 && euro.some(f => /carbonara/i.test(f.name)));
});

test('[T2-F15-06] Micronutrient richness & unique micro vectors across 100% of European foods', () => {
    const app = bootApp({ mode: 'wasm' });
    const euro = searchStaplesByCuisine(app, '', 'European', 200);
    assert.ok(euro.length >= 45, `Expected >= 45 European foods, got ${euro.length}`);
    assertMicronutrientRichnessAndUniqueness(euro, 'European');
});

test('[T2-F15-07] Strict-CSP fallback parity for European diacritics & European region count', () => {
    const wasmApp = bootApp({ mode: 'wasm' });
    const fbApp = bootApp({ mode: 'fallback' });

    for (const [q, re] of [
        ['tortilla española', /tortilla\s*espa[nñ]ola|spanish.*omelette/i],
        ['köttbullar', /meatball|kottbullar/i],
        ['rugbrød', /rugbrod|rye\s*bread/i],
        ['gulyás', /goulash|gulyas|gulyás/i]
    ]) {
        findTopMatch(searchStaples(fbApp, q, 5), re, `fb:${q}`);
    }

    assert.equal(
        searchStaplesByCuisine(fbApp, '', 'European', 200).length,
        searchStaplesByCuisine(wasmApp, '', 'European', 200).length
    );
});

// ============================================================================
// F16 Edge/Boundary Tests — Africa, Latin America, Caribbean, N. America/Oceania (7 Tier 2 tests)
// ============================================================================

test('[T2-F16-01] False-positive regression guard: "taco" ranks Taco #1 and NEVER returns Bacon', () => {
    const app = bootApp({ mode: 'wasm' });
    const hits = searchStaples(app, 'taco', 5);
    assert.ok(hits.length >= 1, 'Expected taco matches');
    assert.match(hits[0].name, /taco/i, `Top hit for "taco" was "${hits[0].name}"`);
    assert.ok(!hits.some(f => /\bbacon\b/i.test(f.name)), `"taco" leaked Bacon: [${hits.map(h => h.name).join(', ')}]`);
});

test('[T2-F16-02] Adjective-strip collision guard on global dishes ("1 cup fried plantain", "1 cup baked beans")', () => {
    const app = bootApp({ mode: 'wasm' });
    const plantain = parseNaturalMeal(app, '1 cup fried plantain', []);
    assert.equal(plantain.items[0].matched, true);
    assert.match(plantain.items[0].food.name, /plantain/i, `Got "${plantain.items[0].food.name}"`);

    const beans = parseNaturalMeal(app, '1 cup baked beans', []);
    assert.equal(beans.items[0].matched, true);
    assert.match(beans.items[0].food.name, /baked\s*beans/i, `Got "${beans.items[0].food.name}"`);
});

test('[T2-F16-03] Sweets & desserts across African/Latin/Oceanian excluded from Advisor', () => {
    const app = bootApp({ mode: 'wasm' });
    const targets = {};
    const avgIntakes = {};
    for (const k of CANONICAL_MICRO_KEYS) {
        targets[k] = 100;
        avgIntakes[k] = ['calcium', 'iron', 'magnesium', 'potassium', 'vita', 'vitc', 'vitd', 'vitb12'].includes(k) ? 0 : 120;
    }
    const advice = plain(app.run(`rustWasm.micronutrientGapAdvice(${JSON.stringify({ avgIntakes, targets, daysCount: 7 })})`));
    assertAdvisorSafety(advice, 'F16-advisor', { minGaps: 1 });

    const forbidden = /tim\s*tam|tres\s*leches|\bflan\b|lamington|pavlova|mandazi|horchata/i;
    for (const gap of advice.gaps) {
        for (const e of gap.topFoods) {
            assert.doesNotMatch((e.food || e).name, forbidden, `Forbidden F16 sweet/drink "${(e.food || e).name}" leaked into advisor`);
        }
    }
});

test('[T2-F16-04] Global catalog uniqueness & region taxonomy audit across all 10 canonical regions', () => {
    const app = bootApp({ mode: 'wasm' });
    const full = fullStapleFoods(app);
    const deduped = plain(app.run(`rustWasm.dedupeFoods(${JSON.stringify(full)})`));
    assert.ok(full.length >= 500, `Expected >= 500 total foods, got ${full.length}`);
    assertUniqueAndNonDuped(full, deduped, 'global-500-audit');

    const regionSet = new Set(CANONICAL_REGIONS);
    for (const f of full) {
        assert.ok(regionSet.has(f.region), `Food "${f.name}" has non-canonical region "${f.region}"`);
    }

    const cuisines = listCuisines(app);
    const present = new Set(cuisines.filter(c => c.count > 0).map(c => c.id));
    for (const r of CANONICAL_REGIONS) {
        assert.ok(present.has(r), `Canonical region "${r}" missing or count=0 in listCuisines()`);
    }
});

test('[T2-F16-05] Unmatched nonsense clauses mixed with valid global NLP items isolate cleanly', () => {
    const app = bootApp({ mode: 'wasm' });
    const res = parseNaturalMeal(app, '2 tacos, 1 bowl zyxwvut123, 1 arepa', []);
    assert.equal(res.items.length, 3);
    assert.equal(res.items[0].matched, true);
    assert.match(res.items[0].food.name, /taco/i);
    assert.equal(res.items[1].matched, false);
    assert.equal(res.items[1].food, null);
    assert.equal(res.items[2].matched, true);
    assert.match(res.items[2].food.name, /arepa/i);

    const expectedKcal = Number(res.items[0].food.calories) + Number(res.items[2].food.calories);
    assert.ok(Number.isFinite(res.totals.calories) && Math.abs(res.totals.calories - expectedKcal) <= 2);
});

test('[T2-F16-06] Region-name direct search (african, caribbean, mexican, brazilian, ethiopian)', () => {
    const app = bootApp({ mode: 'wasm' });
    const queries = [
        ['african', f => f.region === 'African'],
        ['caribbean', f => f.region === 'Latin American & Caribbean'],
        ['mexican', f => f.region === 'Latin American & Caribbean'],
        ['brazilian', f => f.region === 'Latin American & Caribbean'],
        ['ethiopian', f => f.region === 'African']
    ];
    for (const [q, pred] of queries) {
        const hits = searchStaples(app, q, 10);
        const matching = hits.filter(pred);
        assert.ok(
            matching.length >= 2,
            `Direct region/cuisine query "${q}" returned only ${matching.length} matching items: [${hits.map(h => h.name).join(', ')}]`
        );
    }
});

test('[T2-F16-07] Strict-CSP fallback parity for F16 regions & global NLP aliases', () => {
    const fbApp = bootApp({ mode: 'fallback' });
    const parsed = parseNaturalMeal(fbApp, '1 bowl fried rice, 2 tacos', []);
    assert.equal(parsed.items.length, 2);
    assert.ok(parsed.items.every(i => i.matched && i.food));
    assert.match(parsed.items[0].food.name, /fried\s*rice/i);
    assert.match(parsed.items[1].food.name, /taco/i);

    findTopMatch(searchStaples(fbApp, 'pão de queijo', 5), /p[aã]o\s*de\s*queijo/i, 'fb:pão de queijo');
    findTopMatch(searchStaples(fbApp, 'biltong', 5), /biltong/i, 'fb:biltong');
    const tacoHits = searchStaples(fbApp, 'taco', 5);
    assert.ok(!tacoHits.some(f => /\bbacon\b/i.test(f.name)), 'Fallback "taco" leaked Bacon');
});
