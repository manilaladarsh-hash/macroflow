'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const {
    bootApp,
    plain,
    assertWasmMethod,
    assertGlobalFunction,
    findTopMatch,
    searchStaples,
    searchStaplesByCuisine,
    fullStapleFoods,
    initialStapleFoods
} = require('../helpers.cjs');
const {
    LEGACY_SUPPLEMENT_NAMES,
    expectedNetCarbs
} = require('../lib/contracts.cjs');

// ============================================================================
// F1 Edge/Boundary Tests (6 Tier 2 tests)
// ============================================================================

test('[T2-F01-01] Empty aliases omission & alias token hygiene across 100% of staples', () => {
    const app = bootApp({ mode: 'wasm' });
    const full = fullStapleFoods(app);
    const issues = [];
    let withAliasesCount = 0;

    for (const item of full) {
        if (Object.prototype.hasOwnProperty.call(item, 'aliases')) {
            if (!Array.isArray(item.aliases) || item.aliases.length === 0) {
                issues.push(`${item.name}: aliases must be omitted when empty (got ${JSON.stringify(item.aliases)})`);
                continue;
            }
            withAliasesCount += 1;
            for (const alias of item.aliases) {
                if (typeof alias !== 'string' || alias.trim() !== alias || alias.length < 2 || alias.includes(',')) {
                    issues.push(`${item.name}: malformed alias ${JSON.stringify(alias)}`);
                }
            }
        }
    }

    assert.ok(withAliasesCount >= 30, `Expected >= 30 staples carrying searchable aliases, got ${withAliasesCount}`);
    assert.equal(issues.length, 0, `Alias hygiene violations (${issues.length}): ${issues.slice(0, 8).join('; ')}`);
});

test('[T2-F01-02] initialStapleFoods() is exact 44-item prefix of fullStapleFoods()', () => {
    const app = bootApp({ mode: 'wasm' });
    const init = initialStapleFoods(app);
    const fullPrefix = fullStapleFoods(app).slice(0, 44);
    assert.equal(init.length, 44);
    assert.equal(fullPrefix.length, 44);

    for (let i = 0; i < 44; i++) {
        for (const field of ['name', 'calories', 'protein', 'carbs', 'fats', 'type', 'region']) {
            assert.deepEqual(
                init[i][field],
                fullPrefix[i][field],
                `Prefix mismatch at index ${i} (${init[i].name}) field "${field}"`
            );
        }
        assert.deepEqual(init[i].micros, fullPrefix[i].micros, `Prefix micros mismatch at index ${i} (${init[i].name})`);
    }
});

test('[T2-F01-03] Derived netCarbs formula consistency across 100% of staples', () => {
    const app = bootApp({ mode: 'wasm' });
    const full = fullStapleFoods(app);
    const mismatches = [];

    for (const item of full) {
        const expected = expectedNetCarbs(item.carbs, item.fiber);
        if (!Number.isFinite(item.netCarbs) || item.netCarbs < 0 || Math.abs(item.netCarbs - expected) > 0.05) {
            mismatches.push(`${item.name}: netCarbs=${item.netCarbs} expected=${expected} (C=${item.carbs}, fib=${item.fiber})`);
        }
    }
    assert.equal(mismatches.length, 0, `netCarbs drift (${mismatches.length}): ${mismatches.slice(0, 8).join('; ')}`);
});

test('[T2-F01-04] Legacy Indian entries respond to regional alias search (daal, dhal, plain naan, indian cheese)', () => {
    const app = bootApp({ mode: 'wasm' });
    findTopMatch(searchStaples(app, 'daal', 5), /\bdal\b/i, 'daal');
    findTopMatch(searchStaples(app, 'dhal', 5), /\bdal\b/i, 'dhal');
    findTopMatch(searchStaples(app, 'indian cheese', 3), /paneer/i, 'indian cheese');
    findTopMatch(searchStaples(app, 'plain naan', 3), /naan/i, 'plain naan');
});

test('[T2-F01-05] Non-supplement servingSize===100 vs discrete Supplement units preserved', () => {
    const app = bootApp({ mode: 'wasm' });
    const full = fullStapleFoods(app);
    const byName = new Map(full.map(f => [f.name, f]));

    for (const suppName of LEGACY_SUPPLEMENT_NAMES) {
        const s = byName.get(suppName);
        assert.ok(s, `Missing legacy supplement "${suppName}"`);
        assert.equal(s.type, 'Supplement');
        assert.ok(s.servingSize === 1 || s.servingSize === 100, `Supplement "${suppName}" servingSize=${s.servingSize}`);
    }

    const nonSupp = full.filter(f => f.type !== 'Supplement');
    for (const f of nonSupp) {
        assert.equal(f.servingSize, 100, `Non-supplement "${f.name}" servingSize=${f.servingSize}`);
        assert.ok(f.servingUnit === 'g' || f.servingUnit === 'ml', `Non-supplement "${f.name}" servingUnit="${f.servingUnit}"`);
    }
});

test('[T2-F01-06] JSON roundtrip & lossless portion scaling on metadata-enriched foods', () => {
    const app = bootApp({ mode: 'wasm' });
    assertWasmMethod(app, 'scaleFoodPortion', 'F1 portion roundtrip');

    const full = fullStapleFoods(app);
    const probes = [
        full.find(f => f.name === 'Paneer (Indian Cheese)'),
        full.find(f => f.name === 'Kimchi (Napa Cabbage)'),
        full.find(f => f.name === 'Bibimbap Rice Bowl (Estimated, per 100g)'),
        full.find(f => f.region === 'Indian' && Array.isArray(f.aliases) && f.aliases.length > 0)
    ].filter(Boolean);

    assert.ok(probes.length >= 4, 'Expected legacy + metadata-enriched Indian staple for scaling roundtrip');

    for (const item of probes) {
        const cloned = JSON.parse(JSON.stringify(item));
        const scaled = plain(app.run(`rustWasm.scaleFoodPortion(${JSON.stringify(cloned)}, ${cloned.servingQuantity})`));
        const restored = plain(app.run(`rustWasm.scaleFoodPortion(${JSON.stringify(scaled)}, 100)`));

        for (const k of ['calories', 'protein', 'carbs', 'fats', 'fiber', 'netCarbs']) {
            assert.ok(Number.isFinite(scaled[k]), `${item.name}: scaled.${k} non-finite`);
            assert.ok(Number.isFinite(restored[k]), `${item.name}: restored.${k} non-finite`);
        }
        assert.ok(Math.abs(restored.calories - item.calories) <= 2, `${item.name}: calories roundtrip drift ${restored.calories} vs ${item.calories}`);
        assert.ok(Math.abs(restored.protein - item.protein) <= 0.3, `${item.name}: protein roundtrip drift`);
        assert.ok(Math.abs(restored.carbs - item.carbs) <= 0.3, `${item.name}: carbs roundtrip drift`);
        assert.ok(Math.abs(restored.fats - item.fats) <= 0.3, `${item.name}: fats roundtrip drift`);
    }
});

// ============================================================================
// F2 Edge/Boundary Tests (6 Tier 2 tests)
// ============================================================================

test('[T2-F02-01] Uppercase & mixed-case multi-script diacritics fold identically to ASCII', () => {
    const app = bootApp({ mode: 'wasm' });
    const pairs = [
        ['PHỞ BÒ', 'Pho Bo'],
        ['BÁNH MÌ', 'Banh Mi'],
        ['DÖNER', 'Doner Kebab'],
        ['PĄCZKI', 'Paczki'],
        ['GYŌZA', 'Gyoza'],
        ['RUGBRØD', 'Rugbrod'],
        ['PÃO DE QUEIJO', 'Pao de Queijo'],
        ['AÇAÍ', 'Acai Bowl'],
        ['TORTILLA ESPAÑOLA', 'Tortilla Espanola']
    ];
    const db = pairs.map(([, name]) => ({
        name, calories: 200, protein: 8, carbs: 24, fats: 6, servingSize: 100, servingUnit: 'g', type: 'Mixed Dish', store: 'Test'
    }));

    for (const [upper, expected] of pairs) {
        const hits = plain(app.run(`rustWasm.localFuzzyMatches(${JSON.stringify(upper)}, ${JSON.stringify(db)})`));
        assert.ok(hits.length >= 1 && hits[0].name === expected, `Uppercase "${upper}" failed to match "${expected}" #1`);
    }
});

test('[T2-F02-02] Decomposed Unicode NFD combining marks & emoji/punctuation safety', () => {
    const app = bootApp({ mode: 'wasm' });
    const nfdCases = [
        ['pho\u031B\u0309', 'Pho Bo'],
        ['ba\u0301nh mi\u0300', 'Banh Mi'],
        ['do\u0308ner', 'Doner Kebab'],
        ['espan\u0303ola', 'Tortilla Espanola'],
        ['a\u0304loo', 'Aloo Gobi'],
        ['🍜 phở', 'Pho Bo'],
        ['☕ café—latte', 'Cafe Latte'],
        ['jalapen\u0303o!', 'Jalapeno']
    ];
    const synthDb = [
        'Pho Bo', 'Banh Mi', 'Doner Kebab', 'Tortilla Espanola', 'Aloo Gobi', 'Cafe Latte', 'Jalapeno'
    ].map((name, i) => ({
        name, calories: 150 + i, protein: 6, carbs: 20, fats: 4,
        servingSize: 100, servingUnit: 'g', type: 'Mixed Dish', store: 'Test DB'
    }));

    for (const [q, expected] of nfdCases) {
        const norm = plain(app.run(`rustWasm.normalizeSmartSearchQuery(${JSON.stringify(q)})`));
        assert.ok(
            typeof norm === 'string' || (norm && typeof norm.normalized === 'string'),
            `normalizeSmartSearchQuery("${q}") must return string or { normalized: string }, got ${JSON.stringify(norm)}`
        );
        const synthHits = plain(app.run(`rustWasm.localFuzzyMatches(${JSON.stringify(q)}, ${JSON.stringify(synthDb)})`));
        assert.ok(
            Array.isArray(synthHits) && synthHits.length >= 1 && synthHits[0].name === expected,
            `NFD/emoji query "${q}" expected #1 "${expected}", got [${(synthHits || []).map(h => h.name).join(', ')}]`
        );
    }

    findTopMatch(searchStaples(app, 'cafe\u0301 latte', 5), /latte/i, 'cafe\\u0301 latte');
    findTopMatch(searchStaples(app, '☕ café—latte', 5), /latte/i, '☕ café—latte');
    findTopMatch(searchStaples(app, 'jalapen\u0303o!', 5), /jalape[nñ]o/i, 'jalapen\\u0303o!');
});

test('[T2-F02-03] Scoring hierarchy: exact name > exact alias > fuzzy/typo', () => {
    const app = bootApp({ mode: 'wasm' });
    const db = [
        { name: 'Chapatti Mix', calories: 340, protein: 11, carbs: 70, fats: 2, servingSize: 100, servingUnit: 'g', type: 'Grain', store: 'Test' },
        { name: 'Roti (Flatbread)', aliases: ['chapati', 'phulka'], calories: 270, protein: 9, carbs: 54, fats: 2, servingSize: 100, servingUnit: 'g', type: 'Grain', store: 'Test' },
        { name: 'Chapati', calories: 270, protein: 9, carbs: 54, fats: 2, servingSize: 100, servingUnit: 'g', type: 'Grain', store: 'Test' }
    ];

    const chapatiHits = plain(app.run(`rustWasm.localFuzzyMatches("chapati", ${JSON.stringify(db)})`));
    assert.ok(chapatiHits.length >= 2, `Expected >= 2 hits for "chapati", got ${chapatiHits.length}`);
    assert.equal(chapatiHits[0].name, 'Chapati', `Expected exact name "Chapati" at rank #1, got "${chapatiHits[0].name}"`);
    assert.equal(chapatiHits[1].name, 'Roti (Flatbread)', `Expected exact alias "Roti (Flatbread)" at rank #2, got "${chapatiHits[1].name}"`);

    const phulkaHits = plain(app.run(`rustWasm.localFuzzyMatches("phulka", ${JSON.stringify(db)})`));
    assert.ok(phulkaHits.length >= 1 && phulkaHits[0].name === 'Roti (Flatbread)', `Expected exact alias "phulka" to rank "Roti (Flatbread)" #1`);
});

test('[T2-F02-04] Cuisine & region metadata keyword searchability (indian, japanese, korean, mexican, thai, ethiopian)', () => {
    const app = bootApp({ mode: 'wasm' });
    const cases = [
        ['indian', f => f.region === 'Indian', 3],
        ['japanese', f => /japanese/i.test(f.cuisine || '') || f.region === 'East Asian', 3],
        ['korean', f => /korean/i.test(f.cuisine || '') || f.region === 'East Asian', 3],
        ['mexican', f => /mexican/i.test(f.cuisine || '') || f.region === 'Latin American & Caribbean', 3],
        ['thai', f => /thai/i.test(f.cuisine || '') || f.region === 'Southeast Asian', 3],
        ['african', f => f.region === 'African', 3],
        ['ethiopian', f => /ethiopian/i.test(f.cuisine || '') || f.region === 'African', 2]
    ];

    for (const [kw, pred, minHits] of cases) {
        const hits = searchStaples(app, kw, 5);
        assert.ok(hits.length >= minHits, `Expected >= ${minHits} hits for cuisine keyword "${kw}", got ${hits.length}`);
        const matching = hits.filter(pred).length;
        assert.ok(
            matching / hits.length >= 0.8,
            `Expected >= 80% of top-${hits.length} for "${kw}" to belong to that cuisine/region, got ${matching}/${hits.length}: [${hits.map(h => `${h.name}(${h.region}/${h.cuisine})`).join(', ')}]`
        );
    }
});

test('[T2-F02-05] Turkish dotted/dotless I/ı/İ UTF-8 boundary safety', () => {
    const app = bootApp({ mode: 'wasm' });
    const db = [
        { name: 'Mercimek Corbasi', calories: 110, protein: 6, carbs: 16, fats: 2, servingSize: 100, servingUnit: 'g', type: 'Mixed Dish', store: 'Test' },
        { name: 'Iskender Kebab', calories: 230, protein: 16, carbs: 14, fats: 12, servingSize: 100, servingUnit: 'g', type: 'Mixed Dish', store: 'Test' }
    ];

    for (const q of ['mercimek çorbası', 'MERCİMEK ÇORBASI']) {
        const hits = plain(app.run(`rustWasm.localFuzzyMatches(${JSON.stringify(q)}, ${JSON.stringify(db)})`));
        assert.ok(hits.length >= 1 && hits[0].name === 'Mercimek Corbasi', `Turkish query "${q}" failed`);
    }
    for (const q of ['İskender', 'ıskender']) {
        const hits = plain(app.run(`rustWasm.localFuzzyMatches(${JSON.stringify(q)}, ${JSON.stringify(db)})`));
        assert.ok(hits.length >= 1 && hits[0].name === 'Iskender Kebab', `Turkish dotted/dotless query "${q}" failed`);
    }
});

test('[T2-F02-06] IAST Indic macron & retroflex dot queries against built-in Indian catalog', () => {
    const app = bootApp({ mode: 'wasm' });
    const cases = [
        ['rōṭī', /roti|chapati/i],
        ['ḍāl', /\bdal\b/i],
        ['pūrī', /poori|puri/i],
        ['dōsā', /dosa/i],
        ['sāmbār', /sambar/i],
        ['rāgī', /ragi/i]
    ];
    for (const [q, re] of cases) {
        const match = findTopMatch(searchStaples(app, q, 5), re, q);
        assert.equal(match.region, 'Indian', `IAST query "${q}" matched "${match.name}" with region="${match.region}"`);
    }
});

// ============================================================================
// F3 Edge/Boundary Tests (6 Tier 2 tests)
// ============================================================================

test('[T2-F03-01] Empty, whitespace-only, and 1-character queries return empty cleanly', () => {
    const app = bootApp({ mode: 'wasm' });
    assertGlobalFunction(app, 'searchLocalUnified', 'F3 empty queries');

    for (const q of ['', '   ', '\t\n', 'a', 'd', 'é']) {
        const hits = searchStaples(app, q, 25);
        assert.deepEqual(hits, [], `searchStaples(${JSON.stringify(q)}) must return []`);
    }
    for (const q of ['', '   ', '\t\n']) {
        const u = plain(app.run(`searchLocalUnified(${JSON.stringify(q)})`));
        assert.deepEqual(u, { meals: [], foods: [] }, `searchLocalUnified(${JSON.stringify(q)}) must return empty`);
    }
});

test('[T2-F03-02] Multi-word nonsense + 2-char stop-token noise rejected cleanly', () => {
    const app = bootApp({ mode: 'wasm' });
    for (const q of ['xyz in', 'qqq to', 'zzz bo', 'www mi', 'florp de']) {
        const hits = searchStaples(app, q, 25);
        assert.deepEqual(
            hits,
            [],
            `Nonsense + 2-char token query "${q}" leaked results: [${hits.map(h => h.name).join(', ')}]`
        );
    }
});

test('[T2-F03-03] searchStaples limit boundary handling (0, 1, 25, 500)', () => {
    const app = bootApp({ mode: 'wasm' });
    const lim1 = searchStaples(app, 'chicken', 1);
    assert.equal(lim1.length, 1, `limit=1 expected exactly 1 hit, got ${lim1.length}`);

    const lim0 = searchStaples(app, 'chicken', 0);
    assert.ok(Array.isArray(lim0), 'limit=0 must return array without panic');

    const lim25 = searchStaples(app, 'rice', 25);
    assert.ok(lim25.length >= 2 && lim25.length <= 25, `limit=25 expected 2..25 hits, got ${lim25.length}`);

    const lim500 = searchStaples(app, 'rice', 500);
    const total = fullStapleFoods(app).length;
    assert.ok(Array.isArray(lim500) && lim500.length >= 2 && lim500.length <= total && lim500.length <= 500, `limit=500 out of bounds: ${lim500.length}`);
});

test('[T2-F03-04] Hostile, long (300-char), and regex-metacharacter query safety & speed', () => {
    const app = bootApp({ mode: 'wasm' });
    const hostile = [
        'a'.repeat(300),
        '.*+?^${}()|[]\\',
        '--- /// @@@ ###',
        'chicken '.repeat(40)
    ];

    // Warm up OnceCell STAPLE_INDEX once before timing hostile queries
    searchStaples(app, 'chicken', 5);
    const searchFn = app.run('(q, lim) => rustWasm.searchStaples(q, lim)');

    const t0 = performance.now();
    for (const q of hostile) {
        const hits = plain(searchFn(q, 25));
        assert.ok(Array.isArray(hits), `Hostile query "${q.slice(0, 20)}" failed`);
    }
    const elapsed = performance.now() - t0;
    assert.ok(elapsed < 500, `Hostile query batch took ${elapsed.toFixed(2)}ms (expected < 500ms)`);
    assert.deepEqual(searchStaples(app, '.*+?^${}()|[]\\', 25), []);
    assert.deepEqual(searchStaples(app, '--- /// @@@ ###', 25), []);
});

test('[T2-F03-05] searchLocalUnified inclusion flags & custom food deduplication', () => {
    const app = bootApp({ mode: 'wasm', setupStaples: true });
    app.run(`
        appState.customPacks = appState.customPacks || [];
        appState.customPacks.push({
            id: 'cust_paneer_bowl',
            name: 'Homemade Paneer Bowl',
            calories: 380,
            protein: 24,
            carbs: 28,
            fats: 18,
            fiber: 4,
            servingSize: 100,
            servingUnit: 'g',
            type: 'Custom'
        });
    `);

    const customOnly = plain(app.run('searchLocalUnified("paneer", { includeStaples: false, includeCustom: true })'));
    assert.ok(customOnly.foods.some(f => f.name === 'Homemade Paneer Bowl'), 'Custom-only missing Homemade Paneer Bowl');
    assert.ok(!customOnly.foods.some(f => f.name === 'Paneer (Indian Cheese)'), 'Custom-only leaked built-in staple');

    const staplesOnly = plain(app.run('searchLocalUnified("paneer", { includeStaples: true, includeCustom: false })'));
    assert.ok(staplesOnly.foods.some(f => /paneer/i.test(f.name)), 'Staples-only missing Paneer staples');
    assert.ok(!staplesOnly.foods.some(f => f.name === 'Homemade Paneer Bowl'), 'Staples-only leaked custom pack');

    const both = plain(app.run('searchLocalUnified("paneer", { includeStaples: true, includeCustom: true })'));
    assert.ok(both.foods.some(f => f.name === 'Homemade Paneer Bowl'));
    assert.ok(both.foods.some(f => f.name === 'Paneer (Indian Cheese)'));
    const lowerNames = both.foods.map(f => f.name.toLowerCase());
    assert.equal(new Set(lowerNames).size, lowerNames.length, 'Unified search emitted duplicate food names');
});

test('[T2-F03-06] Combined positive recall + negative precision on all 9 former defect queries', () => {
    const app = bootApp({ mode: 'wasm' });
    const matrix = [
        ['indian', f => f.region === 'Indian', f => /fish\s+and\s+chips/i.test(f.name)],
        ['ramen', f => /ramen/i.test(f.name), f => /multivitamin/i.test(f.name)],
        ['dim sum', f => /dim\s*sum|har\s*gow|siu\s*mai|xiaolongbao|bao/i.test(f.name), f => f.type === 'Condiment'],
        ['taco', f => /taco/i.test(f.name), f => /\bbacon\b/i.test(f.name)],
        ['pita', f => /pita/i.test(f.name), f => /pepitas|pumpkin\s*seeds/i.test(f.name)],
        ['chole', f => /chole|chana/i.test(f.name), f => /whole\s+almonds|whole\s+large\s+egg/i.test(f.name)],
        ['lassi', f => /lassi/i.test(f.name), f => /hummus|avocado/i.test(f.name)],
        ['pho bo', f => /\bpho\b|phở/i.test(f.name), f => /bok\s*choy|boiled/i.test(f.name)],
        ['banh mi', f => /banh\s*mi|bánh\s*mì/i.test(f.name), f => /miso\s*paste|\bmilk\b|lamb\s*mince/i.test(f.name)]
    ];

    for (const [q, goodPred, badPred] of matrix) {
        const hits = searchStaples(app, q, 10);
        const top5 = hits.slice(0, 5);
        assert.ok(
            top5.some(goodPred),
            `Query "${q}" missing authentic hit in top-5: [${top5.map(h => h.name).join(', ')}]`
        );
        const bad = hits.filter(badPred);
        assert.equal(
            bad.length,
            0,
            `Query "${q}" leaked forbidden false positives: [${bad.map(h => h.name).join(', ')}]`
        );
    }
});

// ============================================================================
// F4 Edge/Boundary Tests (6 Tier 2 tests)
// ============================================================================

test('[T2-F04-01] searchStaplesByCuisine limit clamping & 2000 browse ceiling', () => {
    const app = bootApp({ mode: 'wasm' });
    const full = fullStapleFoods(app);
    const expectedGlobal = full.filter(f => f.region === 'Global Staple').length;
    const expectedIndian = full.filter(f => f.region === 'Indian' || /^indian$/i.test(f.cuisine || '')).length;

    assert.equal(searchStaplesByCuisine(app, '', 'Global Staple', 5).length, 5);
    assert.equal(searchStaplesByCuisine(app, '', 'Indian', 1).length, 1);

    const highGlobal = searchStaplesByCuisine(app, 'a', 'Global Staple', 9999);
    assert.equal(highGlobal.length, Math.min(expectedGlobal, 2000), `limit=9999 Global Staple expected ${Math.min(expectedGlobal, 2000)}, got ${highGlobal.length}`);
    assert.ok(highGlobal.length >= 50 && highGlobal.length <= 2000);

    const highIndian = searchStaplesByCuisine(app, '', 'Indian', 9999);
    assert.equal(highIndian.length, Math.min(expectedIndian, 2000), `limit=9999 Indian expected ${Math.min(expectedIndian, 2000)}, got ${highIndian.length}`);
    assert.ok(highIndian.length >= 1 && highIndian.length <= 2000);

    const highQueryAll = searchStaplesByCuisine(app, 'ri', 'all', 9999);
    assert.ok(highQueryAll.length >= 2 && highQueryAll.length <= 2000, `limit=9999 query "ri" on "all" out of bounds: ${highQueryAll.length}`);

    assert.deepEqual(searchStaplesByCuisine(app, '', 'all', 9999), [], 'Empty query with "all" must return []');
});

test('[T2-F04-02] Unknown cuisine filter & whitespace-only filter edge cases', () => {
    const app = bootApp({ mode: 'wasm' });
    assert.deepEqual(searchStaplesByCuisine(app, '', 'Martian', 25), []);
    assert.deepEqual(searchStaplesByCuisine(app, 'chicken', 'Atlantean', 25), []);

    const ws = searchStaplesByCuisine(app, 'chicken', '   ', 25);
    const plainRes = searchStaplesByCuisine(app, 'chicken', '', 25);
    assert.deepEqual(ws.slice(0, 5).map(f => f.name), plainRes.slice(0, 5).map(f => f.name));
});

test('[T2-F04-03] Cross-region negative isolation (zero leakage into Indian filter)', () => {
    const app = bootApp({ mode: 'wasm' });
    assert.deepEqual(searchStaplesByCuisine(app, 'poutine', 'Indian', 25), []);
    assert.deepEqual(searchStaplesByCuisine(app, 'kimchi', 'Indian', 25), []);
    assert.deepEqual(searchStaplesByCuisine(app, 'sushi', 'Indian', 25), []);
});

test('[T2-F04-04] Composing diacritic & alias queries with cuisine filter', () => {
    const app = bootApp({ mode: 'wasm' });
    findTopMatch(searchStaplesByCuisine(app, 'chapati', 'Indian', 10), /roti|chapati/i, 'chapati+Indian');
    findTopMatch(searchStaplesByCuisine(app, 'dosai', 'Indian', 10), /dosa/i, 'dosai+Indian');
    findTopMatch(searchStaplesByCuisine(app, 'phở', 'Southeast Asian', 10), /\bpho\b|phở/i, 'phở+Southeast Asian');
    assert.deepEqual(searchStaplesByCuisine(app, 'phở', 'Indian', 10), []);
});

test('[T2-F04-05] Deterministic catalog-order stability on repeated browse calls', () => {
    const app = bootApp({ mode: 'wasm' });
    const full = fullStapleFoods(app);
    const first = searchStaplesByCuisine(app, '', 'East Asian', 100).map(f => f.name);
    const second = searchStaplesByCuisine(app, '', 'East Asian', 100).map(f => f.name);

    assert.deepEqual(first, second, 'Repeated cuisine browse calls must be deterministic');
    const catalogIndices = first.map(name => full.findIndex(f => f.name === name));
    for (let i = 1; i < catalogIndices.length; i++) {
        assert.ok(catalogIndices[i] > catalogIndices[i - 1], 'Cuisine browse order must strictly follow catalog order');
    }
});

test('[T2-F04-06] searchLocalUnified(q, { cuisine }) TS domain integration enforces region isolation', () => {
    const app = bootApp({ mode: 'wasm', setupStaples: true });
    const indian = plain(app.run('searchLocalUnified("rice", { cuisine: "Indian" })'));
    const eastAsian = plain(app.run('searchLocalUnified("rice", { cuisine: "East Asian" })'));

    assert.ok(indian.foods.length >= 1, 'Expected Indian rice dishes via searchLocalUnified');
    assert.ok(indian.foods.every(f => f.region === 'Indian'), `Non-Indian rice leaked: [${indian.foods.map(f => `${f.name}(${f.region})`).join(', ')}]`);

    assert.ok(eastAsian.foods.length >= 1, 'Expected East Asian rice dishes via searchLocalUnified');
    assert.ok(eastAsian.foods.every(f => f.region === 'East Asian'), `Non-East-Asian rice leaked: [${eastAsian.foods.map(f => `${f.name}(${f.region})`).join(', ')}]`);
});
