'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
    bootApp,
    plain,
    assertWasmMethod,
    assertGlobalFunction,
    findTopMatch,
    searchStaples,
    searchStaplesByCuisine,
    listCuisines,
    fullStapleFoods,
    initialStapleFoods,
    measureSearchLatencyMs
} = require('../helpers.cjs');
const {
    LEGACY_BASELINE,
    CANONICAL_REGIONS,
    LEGACY_KEYS,
    CANONICAL_MICRO_KEYS,
    LEGACY_INDIAN_NAMES
} = require('../lib/contracts.cjs');

const REGION_SET = new Set(CANONICAL_REGIONS);
const MICRO_SET = new Set(CANONICAL_MICRO_KEYS);

// ============================================================================
// F1: Modular Staple Schema & Legacy Lock (6 Tier 1 tests)
// ============================================================================

test('[T1-F01-01] Frozen 44-item initialStapleFoods() contract matches v3.5.0 baseline verbatim', () => {
    const app = bootApp({ mode: 'wasm', setupStaples: false });
    const init = initialStapleFoods(app);
    assert.equal(init.length, 44, `Expected exact 44 initial staples, got ${init.length}`);
    assert.deepEqual(
        init.map(f => f.name),
        LEGACY_BASELINE.initialNames,
        'INITIAL_STAPLE_FOODS names/order diverged from v3.5.0 baseline'
    );
});

test('[T1-F01-02] All 150 legacy baseline food names & core macros preserved verbatim', () => {
    const app = bootApp({ mode: 'wasm' });
    const full = fullStapleFoods(app);
    const byName = new Map(full.map(f => [f.name, f]));

    const missing = [];
    const drift = [];
    for (const base of LEGACY_BASELINE.fullFoods) {
        const cur = byName.get(base.name);
        if (!cur) {
            missing.push(base.name);
            continue;
        }
        for (const field of ['calories', 'protein', 'carbs', 'fats', 'servingSize']) {
            if (Math.abs(Number(cur[field]) - Number(base[field])) > 0.05) {
                drift.push(`${base.name}.${field}: expected ${base[field]}, got ${cur[field]}`);
            }
        }
        if (cur.servingUnit !== base.servingUnit) {
            drift.push(`${base.name}.servingUnit: expected ${base.servingUnit}, got ${cur.servingUnit}`);
        }
    }

    assert.equal(missing.length, 0, `Missing legacy baseline foods (${missing.length}): ${missing.slice(0, 8).join(', ')}`);
    assert.equal(drift.length, 0, `Legacy macro/serving drift (${drift.length}): ${drift.slice(0, 8).join('; ')}`);
});

test('[T1-F01-03] All 17 legacy JSON keys and 26 micronutrient keys preserved on every serialized staple', () => {
    const app = bootApp({ mode: 'wasm' });
    const full = fullStapleFoods(app);
    assert.ok(full.length >= 150, `Expected >= 150 staples, got ${full.length}`);

    const missingKeys = [];
    const badMicros = [];
    for (const item of full) {
        for (const key of LEGACY_KEYS) {
            if (!Object.prototype.hasOwnProperty.call(item, key)) {
                missingKeys.push(`${item.name} missing "${key}"`);
                break;
            }
        }
        const mKeys = item.micros && typeof item.micros === 'object' ? Object.keys(item.micros) : [];
        if (mKeys.length !== 26 || mKeys.some(k => !MICRO_SET.has(k))) {
            badMicros.push(`${item.name} (${mKeys.length} keys)`);
        }
    }

    assert.equal(missingKeys.length, 0, `Missing legacy JSON keys: ${missingKeys.slice(0, 8).join('; ')}`);
    assert.equal(badMicros.length, 0, `Invalid micros object keys: ${badMicros.slice(0, 8).join('; ')}`);
});

test('[T1-F01-04] New schema metadata (region, cuisine, aliases) serialization contract across catalog', () => {
    const app = bootApp({ mode: 'wasm' });
    const full = fullStapleFoods(app);
    const badRegion = [];
    const badCuisine = [];
    const badAliases = [];

    for (const item of full) {
        if (!REGION_SET.has(item.region)) {
            badRegion.push(`${item.name}: region=${JSON.stringify(item.region)}`);
        }
        if (Object.prototype.hasOwnProperty.call(item, 'cuisine')) {
            if (typeof item.cuisine !== 'string' || item.cuisine.trim().length === 0 || item.cuisine !== item.cuisine.trim()) {
                badCuisine.push(`${item.name}: cuisine=${JSON.stringify(item.cuisine)}`);
            }
        }
        if (Object.prototype.hasOwnProperty.call(item, 'aliases')) {
            if (!Array.isArray(item.aliases) || item.aliases.length === 0) {
                badAliases.push(`${item.name}: aliases=${JSON.stringify(item.aliases)}`);
            } else if (item.aliases.some(a => typeof a !== 'string' || a.trim().length === 0 || a !== a.trim())) {
                badAliases.push(`${item.name}: malformed alias element`);
            }
        }
    }

    assert.equal(badRegion.length, 0, `Invalid/missing canonical region (${badRegion.length}): ${badRegion.slice(0, 8).join('; ')}`);
    assert.equal(badCuisine.length, 0, `Invalid cuisine field (${badCuisine.length}): ${badCuisine.slice(0, 8).join('; ')}`);
    assert.equal(badAliases.length, 0, `Invalid aliases field (${badAliases.length}): ${badAliases.slice(0, 8).join('; ')}`);
});

test('[T1-F01-05] Legacy 4 Indian & 28 regional foods enriched with accurate region metadata without altering legacy identity', () => {
    const app = bootApp({ mode: 'wasm' });
    const full = fullStapleFoods(app);
    const byName = new Map(full.map(f => [f.name, f]));

    for (const name of LEGACY_INDIAN_NAMES) {
        const item = byName.get(name);
        assert.ok(item, `Missing legacy Indian food "${name}"`);
        assert.equal(item.region, 'Indian', `Expected "${name}" to have region="Indian", got "${item.region}"`);
        assert.ok(typeof item.cuisine === 'string' && item.cuisine.trim().length > 0, `Expected "${name}" to have non-empty cuisine`);
    }

    const storeRegionRules = {
        'CFCD (Chinese)': ['East Asian'],
        'Japanese NDB': ['East Asian'],
        'Korean NDB': ['East Asian'],
        'CoFID (UK)': ['European'],
        'NEVO (Netherlands)': ['European'],
        'CNF (Canadian)': ['North American & Oceanian'],
        'NUTTAB (Australian)': ['North American & Oceanian'],
        'USDA (Latin)': ['Latin American & Caribbean'],
        'USDA (Mediterranean)': ['Middle Eastern', 'European']
    };

    const legacyRegional = LEGACY_BASELINE.fullFoods.filter(f => Object.prototype.hasOwnProperty.call(storeRegionRules, f.store));
    assert.equal(legacyRegional.length, 28, 'Expected exact 28 non-Indian legacy regional foods in baseline');

    for (const base of legacyRegional) {
        const item = byName.get(base.name);
        assert.ok(item, `Missing legacy regional food "${base.name}"`);
        const allowed = storeRegionRules[base.store];
        assert.ok(
            allowed.includes(item.region),
            `Legacy regional "${base.name}" (${base.store}): expected region in [${allowed.join(', ')}], got "${item.region}"`
        );
    }
});

test('[T1-F01-06] Expanded catalog scale (>= 500 staples) & zero-localStorage offline boot wiring', () => {
    const app = bootApp({ mode: 'wasm', setupStaples: true });
    const full = fullStapleFoods(app);
    const localLen = app.run('localFoodDatabase.length');
    assert.equal(localLen, full.length, `localFoodDatabase.length (${localLen}) must equal fullStapleFoods().length (${full.length})`);
    assert.ok(full.length >= 500, `Expected expanded catalog >= 500 foods after M2/M3, got ${full.length}`);

    let storedBytes = 0;
    for (const [k, v] of app.storage.entries()) {
        storedBytes += String(k).length + String(v).length;
        assert.ok(
            !String(v).includes('Paneer (Indian Cheese)'),
            `Built-in staple database must NOT be serialized into localStorage key "${k}"`
        );
    }
    assert.ok(storedBytes < 16384, `Expected fresh boot localStorage < 16 KB, got ${storedBytes} bytes`);
});

// ============================================================================
// F2: Expanded Multi-Script Diacritic Folding & Alias Indexing (6 Tier 1 tests)
// ============================================================================

test('[T1-F02-01] Multi-script diacritic folding equivalence across all 8 script families (synthetic DB)', () => {
    const app = bootApp({ mode: 'wasm' });
    assertWasmMethod(app, 'localFuzzyMatches', 'F2 diacritic folding');

    const pairs = [
        ['phở', 'Pho Bo'],
        ['bánh mì', 'Banh Mi'],
        ['gỏi cuốn', 'Goi Cuon'],
        ['bún chả', 'Bun Cha'],
        ['cơm tấm', 'Com Tam'],
        ['döner', 'Doner Kebab'],
        ['mercimek çorbası', 'Mercimek Corbasi'],
        ['börek', 'Borek'],
        ['pączki', 'Paczki'],
        ['ćevapi', 'Cevapi'],
        ['gulyás', 'Gulyas'],
        ['spätzle', 'Spatzle'],
        ['köttbullar', 'Kottbullar'],
        ['rugbrød', 'Rugbrod'],
        ['gyōza', 'Gyoza'],
        ['nattō', 'Natto'],
        ['pão de queijo', 'Pao de Queijo'],
        ['açaí', 'Acai Bowl'],
        ['tortilla española', 'Tortilla Espanola'],
        ['salteña', 'Saltena'],
        ['pabellón', 'Pabellon Criollo'],
        ['sāmbār rōṭī', 'Sambar Roti']
    ];

    const syntheticDb = pairs.map(([, name], i) => ({
        name,
        calories: 180 + i,
        protein: 8,
        carbs: 24,
        fats: 5,
        servingSize: 100,
        servingUnit: 'g',
        type: 'Mixed Dish',
        store: 'Test DB'
    }));

    const failures = [];
    for (const [accented, expectedName] of pairs) {
        const hits = plain(app.run(`rustWasm.localFuzzyMatches(${JSON.stringify(accented)}, ${JSON.stringify(syntheticDb)})`));
        if (!Array.isArray(hits) || hits.length === 0 || hits[0].name !== expectedName) {
            failures.push(`"${accented}" -> expected #1 "${expectedName}", got [${(hits || []).slice(0, 3).map(h => h.name).join(', ')}]`);
        }
    }
    assert.equal(failures.length, 0, `Diacritic folding mismatches (${failures.length}):\n  ${failures.join('\n  ')}`);
});

test('[T1-F02-02] Built-in catalog Vietnamese diacritic search parity', () => {
    const app = bootApp({ mode: 'wasm' });
    const coreCases = [
        ['phở', 'pho', /\bpho\b|phở/i],
        ['bánh mì', 'banh mi', /banh\s*mi|bánh\s*mì/i]
    ];
    for (const [accented, ascii, re] of coreCases) {
        const accHits = searchStaples(app, accented, 5);
        const ascHits = searchStaples(app, ascii, 5);
        const accTop = findTopMatch(accHits.slice(0, 3), re, accented);
        const ascTop = findTopMatch(ascHits.slice(0, 3), re, ascii);
        assert.equal(
            accHits[0].name,
            ascHits[0].name,
            `Expected top-1 for "${accented}" (${accHits[0].name}) to match ASCII "${ascii}" (${ascHits[0].name})`
        );
        assert.equal(accTop.region, 'Southeast Asian', `Expected "${accTop.name}" in Southeast Asian region`);
        assert.ok(ascTop.name);
    }

    const extendedCases = [
        ['gỏi cuốn', 'goi cuon', /goi\s*cuon|gỏi\s*cuốn|summer\s*roll|spring\s*roll/i],
        ['bún chả', 'bun cha', /bun\s*cha|bún\s*chả|vermicelli/i],
        ['cơm tấm', 'com tam', /com\s*tam|cơm\s*tấm|broken\s*rice/i]
    ];
    let extMatched = 0;
    for (const [accented, ascii, re] of extendedCases) {
        const ascHits = searchStaples(app, ascii, 5);
        const ascHit = ascHits.slice(0, 3).find(f => re.test(f.name) || (f.aliases || []).some(a => re.test(a)));
        if (!ascHit) continue;
        const accHits = searchStaples(app, accented, 5);
        const accHit = findTopMatch(accHits.slice(0, 3), re, accented);
        assert.equal(
            accHits[0].name,
            ascHits[0].name,
            `Expected top-1 for "${accented}" (${accHits[0].name}) to match ASCII "${ascii}" (${ascHits[0].name})`
        );
        assert.equal(accHit.region, 'Southeast Asian', `Expected "${accHit.name}" in Southeast Asian region`);
        extMatched += 1;
    }
    assert.ok(extMatched >= 2, `Expected >= 2/3 extended Vietnamese diacritic dishes matched with exact ASCII parity, got ${extMatched}/3`);
});

test('[T1-F02-03] Built-in catalog Turkish, Slavic/Central European, Nordic & Japanese macron search', () => {
    const app = bootApp({ mode: 'wasm' });
    const coreCases = [
        ['döner', /doner|döner/i],
        ['gulyás', /goulash|gulyas|gulyás/i],
        ['köttbullar', /meatball|kottbullar|köttbullar/i],
        ['gyōza', /gyoza|gyōza/i],
        ['nattō', /natto|nattō/i]
    ];
    for (const [query, re] of coreCases) {
        const hits = searchStaples(app, query, 5);
        findTopMatch(hits, re, query);
    }

    const extendedCases = [
        ['mercimek çorbası', /mercimek|lentil\s*soup/i],
        ['börek', /borek|börek/i],
        ['ćevapi', /cevapi|ćevapi/i],
        ['spätzle', /spatzle|spätzle/i],
        ['rugbrød', /rugbrod|rugbrød|rye\s*bread/i]
    ];
    let matched = 0;
    const missed = [];
    for (const [query, re] of extendedCases) {
        const hits = searchStaples(app, query, 5);
        const hit = hits.find(f => re.test(`${f.name} ${(f.aliases || []).join(' ')}`));
        if (hit) matched += 1;
        else missed.push(`${query} -> [${hits.map(h => h.name).join(', ')}]`);
    }
    assert.ok(
        matched >= 3,
        `Expected >= 3/5 extended Turkish/Slavic/Central-EU/Nordic diacritic dishes (tightened regex), got ${matched}/5; missed: ${missed.join('; ')}`
    );
});

test('[T1-F02-04] Built-in catalog Portuguese & Spanish diacritic search', () => {
    const app = bootApp({ mode: 'wasm' });
    const coreCases = [
        ['pão de queijo', /p[aã]o\s*de\s*queijo/i],
        ['açaí', /a[cç]a[ií]/i],
        ['tortilla española', /tortilla\s*espa[nñ]ola|spanish.*omelette/i],
        ['jalapeño', /jalape[nñ]o/i]
    ];
    for (const [query, re] of coreCases) {
        const hits = searchStaples(app, query, 5);
        findTopMatch(hits, re, query);
    }

    const extendedCases = [
        ['salteña', /salte[nñ]a/i],
        ['pabellón', /pabell[oó]n/i]
    ];
    let matched = 0;
    const missed = [];
    for (const [query, re] of extendedCases) {
        const hits = searchStaples(app, query, 5);
        const hit = hits.find(f => re.test(`${f.name} ${(f.aliases || []).join(' ')}`));
        if (hit) matched += 1;
        else missed.push(`${query} -> [${hits.map(h => h.name).join(', ')}]`);
    }
    assert.ok(
        matched >= 1,
        `Expected >= 1/2 extended Latin diacritic dishes (tightened regex), got ${matched}/2; missed: ${missed.join('; ')}`
    );
});

test('[T1-F02-05] Regional Indian alias indexing (North & Pan-India variants)', () => {
    const app = bootApp({ mode: 'wasm' });
    const cases = [
        ['chapati', /roti|chapati/i],
        ['phulka', /roti|chapati|phulka/i],
        ['daal', /\bdal\b/i],
        ['chhole', /chole|chana/i],
        ['golgappa', /pani\s*puri|golgappa/i],
        ['puchka', /pani\s*puri|golgappa|puchka/i],
        ['dahi', /dahi|curd/i],
        ['curd', /dahi|curd/i]
    ];
    for (const [query, re] of cases) {
        const hits = searchStaples(app, query, 5);
        const match = findTopMatch(hits, re, query);
        assert.equal(match.region, 'Indian', `Alias "${query}" matched "${match.name}" with wrong region "${match.region}"`);
    }
});

test('[T1-F02-06] Regional Indian alias indexing (South, West & Millet vernaculars)', () => {
    const app = bootApp({ mode: 'wasm' });
    const dosai = findTopMatch(searchStaples(app, 'dosai', 5), /dosa/i, 'dosai');
    assert.equal(dosai.region, 'Indian', `Vernacular alias "dosai" matched "${dosai.name}" with region "${dosai.region}"`);

    const extendedCases = [
        ['kaapi', /filter\s*coffee|coffee/i],
        ['nachni', /ragi|finger\s*millet/i],
        ['jola', /jowar|sorghum/i],
        ['kambu', /bajra|pearl\s*millet/i]
    ];
    let matched = 0;
    const missed = [];
    for (const [query, re] of extendedCases) {
        const hits = searchStaples(app, query, 5);
        const match = hits.find(f => re.test(`${f.name} ${(f.aliases || []).join(' ')}`));
        if (match) {
            assert.equal(match.region, 'Indian', `Vernacular alias "${query}" matched "${match.name}" with region "${match.region}"`);
            matched += 1;
        } else {
            missed.push(`${query} -> [${hits.map(h => h.name).join(', ')}]`);
        }
    }
    assert.ok(
        matched >= 3,
        `Expected >= 3/4 South/West/Millet vernacular aliases in Indian region, got ${matched}/4; missed: ${missed.join('; ')}`
    );
});

// ============================================================================
// F3: Search Precision & Latency Fixes (6 Tier 1 tests)
// ============================================================================

test('[T1-F03-01] Dice bigram false-positive regression blocklist (indian, ramen, taco)', () => {
    const app = bootApp({ mode: 'wasm' });
    const indianHits = searchStaples(app, 'indian', 25);
    assert.ok(
        !indianHits.some(f => /fish\s+and\s+chips/i.test(f.name)),
        `Query "indian" leaked Fish and Chips: [${indianHits.map(f => f.name).join(', ')}]`
    );

    const ramenHits = searchStaples(app, 'ramen', 25);
    assert.ok(
        !ramenHits.some(f => /multivitamin/i.test(f.name)),
        `Query "ramen" leaked Multivitamin: [${ramenHits.map(f => f.name).join(', ')}]`
    );

    const tacoHits = searchStaples(app, 'taco', 25);
    assert.ok(
        !tacoHits.some(f => /\bbacon\b/i.test(f.name)),
        `Query "taco" leaked Bacon: [${tacoHits.map(f => f.name).join(', ')}]`
    );
});

test('[T1-F03-02] Meta-field inner-substring leak & loose Levenshtein blocklist (dim sum, pita, chole, lassi)', () => {
    const app = bootApp({ mode: 'wasm' });

    const dimSumHits = searchStaples(app, 'dim sum', 25);
    assert.ok(
        !dimSumHits.some(f => f.type === 'Condiment'),
        `Query "dim sum" leaked Condiment entries: [${dimSumHits.filter(f => f.type === 'Condiment').map(f => f.name).join(', ')}]`
    );

    const pitaHits = searchStaples(app, 'pita', 25);
    assert.ok(
        !pitaHits.some(f => /pepitas|pumpkin\s*seeds/i.test(f.name)),
        `Query "pita" leaked Pepitas/Pumpkin Seeds: [${pitaHits.map(f => f.name).join(', ')}]`
    );

    const choleHits = searchStaples(app, 'chole', 25);
    assert.ok(
        !choleHits.some(f => /whole\s+almonds|whole\s+large\s+egg/i.test(f.name)),
        `Query "chole" leaked Whole Almonds/Egg: [${choleHits.map(f => f.name).join(', ')}]`
    );

    const lassiHits = searchStaples(app, 'lassi', 25);
    assert.ok(
        !lassiHits.some(f => /hummus|avocado/i.test(f.name)),
        `Query "lassi" leaked Hummus/Avocado: [${lassiHits.map(f => f.name).join(', ')}]`
    );
});

test('[T1-F03-03] Short 2-character multi-word token guard (pho bo, banh mi)', () => {
    const app = bootApp({ mode: 'wasm' });

    const phoBoHits = searchStaples(app, 'pho bo', 25);
    assert.ok(
        !phoBoHits.some(f => /bok\s*choy|boiled/i.test(f.name)),
        `Query "pho bo" leaked via 2-char "bo" token: [${phoBoHits.map(f => f.name).join(', ')}]`
    );

    const banhMiHits = searchStaples(app, 'banh mi', 25);
    assert.ok(
        !banhMiHits.some(f => /miso\s*paste|\bmilk\b|lamb\s*mince/i.test(f.name)),
        `Query "banh mi" leaked via 2-char "mi" token: [${banhMiHits.map(f => f.name).join(', ')}]`
    );
});

test('[T1-F03-04] Search latency budget (< 2.0 ms/query average across 200 diverse queries)', () => {
    const app = bootApp({ mode: 'wasm' });
    const queries = [
        'chicken', 'chiken breast', 'avacado', 'biriyani', 'golgappa',
        'phở', 'döner', 'masala dosa', 'paneer', 'dal tadka',
        'ramen', 'taco', 'dim sum', 'jollof', 'biltong',
        'rugbrød', 'pão de queijo', 'salmon', 'qxzwvut', 'xyzzy food'
    ];
    const stats = measureSearchLatencyMs(app, queries, {
        method: 'searchStaples',
        limit: 25,
        warmup: 20,
        iterations: 200
    });
    assert.ok(
        stats.meanMs < 2.0,
        `Expected searchStaples average latency < 2.0 ms/query, got mean=${stats.meanMs.toFixed(3)}ms, median=${stats.medianMs.toFixed(3)}ms, p95=${stats.p95Ms.toFixed(3)}ms`
    );
});

test('[T1-F03-05] Legitimate typo tolerance & Costco query preserved after precision tightening', () => {
    const app = bootApp({ mode: 'wasm' });
    assertGlobalFunction(app, 'searchLocalUnified', 'Costco query check');

    findTopMatch(searchStaples(app, 'chiken breast', 3), /chicken\s*breast/i, 'chiken breast');
    findTopMatch(searchStaples(app, 'avacado', 3), /avocado/i, 'avacado');
    findTopMatch(searchStaples(app, 'brocoli', 3), /broccoli/i, 'brocoli');

    const costco = plain(app.run('searchLocalUnified("costco mens hommes multivitamin")'));
    assert.ok(costco && Array.isArray(costco.foods) && costco.foods.length >= 1, 'Expected Costco multivitamin match');
    assert.equal(
        costco.foods[0].name,
        "Kirkland Signature Men's (Hommes) Multivitamin (Costco)",
        `Expected Costco Men's Multivitamin at rank #1, got "${costco.foods[0].name}"`
    );
});

test('[T1-F03-06] searchLocalUnified avoids redundant fullStapleFoods() FFI re-scans on regional stores', () => {
    const app = bootApp({ mode: 'wasm', setupStaples: true });
    assertGlobalFunction(app, 'searchLocalUnified', 'searchLocalUnified O(N) check');

    app.run(`
        globalThis.__e2eFullStapleCalls = 0;
        const __origFullStaple = rustWasm.fullStapleFoods.bind(rustWasm);
        rustWasm.fullStapleFoods = function(...args) {
            globalThis.__e2eFullStapleCalls += 1;
            return __origFullStaple(...args);
        };
    `);

    const terms = ['chicken', 'paneer', 'rice', 'dal', 'salmon', 'naan', 'tofu', 'kimchi', 'hummus', 'guacamole'];
    for (const term of terms) {
        const res = plain(app.run(`searchLocalUnified(${JSON.stringify(term)})`));
        assert.ok(res && Array.isArray(res.foods), `Expected foods array for "${term}"`);
        const seen = new Set();
        for (const f of res.foods) {
            const k = String(f.name || '').toLowerCase();
            assert.ok(!seen.has(k), `Duplicate food "${f.name}" in searchLocalUnified("${term}")`);
            seen.add(k);
        }
    }

    const calls = app.run('globalThis.__e2eFullStapleCalls');
    assert.equal(
        calls,
        0,
        `searchLocalUnified triggered ${calls} redundant rustWasm.fullStapleFoods() FFI scans due to regional store names`
    );
});

// ============================================================================
// F4: Cuisine/Region Filter & Listing API (6 Tier 1 tests)
// ============================================================================

test('[T1-F04-01] listCuisines() schema, canonical IDs, and exact count conservation', () => {
    const app = bootApp({ mode: 'wasm' });
    const cuisines = listCuisines(app);
    const full = fullStapleFoods(app);

    assert.ok(Array.isArray(cuisines) && cuisines.length >= 1, 'listCuisines() must return non-empty array');
    const seenIds = new Set();
    let sum = 0;

    for (const c of cuisines) {
        assert.ok(REGION_SET.has(c.id), `Non-canonical region id in listCuisines(): "${c.id}"`);
        assert.ok(!seenIds.has(c.id), `Duplicate region id in listCuisines(): "${c.id}"`);
        seenIds.add(c.id);
        assert.ok(typeof c.label === 'string' && c.label.trim().length > 0, `Empty label for region "${c.id}"`);
        assert.ok(Number.isInteger(c.count) && c.count > 0, `Invalid count for region "${c.id}": ${c.count}`);
        const actualCount = full.filter(f => f.region === c.id).length;
        assert.equal(c.count, actualCount, `listCuisines() count for "${c.id}" (${c.count}) != catalog count (${actualCount})`);
        sum += c.count;
    }

    assert.equal(sum, full.length, `Sum of listCuisines() counts (${sum}) != fullStapleFoods().length (${full.length})`);
});

test('[T1-F04-02] Indian prominence in listCuisines() & all 10 canonical regions populated', () => {
    const app = bootApp({ mode: 'wasm' });
    const cuisines = listCuisines(app);
    const indianIdx = cuisines.findIndex(c => c.id === 'Indian');
    assert.ok(indianIdx >= 0 && indianIdx <= 1, `Expected "Indian" prominently at index 0 or 1, got index ${indianIdx}`);
    assert.ok(cuisines[indianIdx].count >= 140, `Expected Indian region count >= 140 after M2, got ${cuisines[indianIdx].count}`);

    const ids = new Set(cuisines.map(c => c.id));
    const missingRegions = CANONICAL_REGIONS.filter(r => !ids.has(r));
    assert.equal(
        missingRegions.length,
        0,
        `Expected all 10 canonical regions populated in listCuisines(); missing: [${missingRegions.join(', ')}]`
    );
});

test('[T1-F04-03] Empty & 1-char query browse mode returns full region in exact catalog order', () => {
    const app = bootApp({ mode: 'wasm' });
    const full = fullStapleFoods(app);
    const expectedNames = full
        .filter(f => f.region === 'Indian' || /^indian$/i.test(f.cuisine || ''))
        .map(f => f.name);

    const browseEmpty = searchStaplesByCuisine(app, '', 'Indian', 1000);
    const browseOneChar = searchStaplesByCuisine(app, 'a', 'Indian', 1000);

    assert.equal(browseEmpty.length, expectedNames.length, 'Empty-query browse length mismatch for Indian');
    assert.deepEqual(browseEmpty.map(f => f.name), expectedNames, 'Empty-query browse must preserve catalog order');
    assert.deepEqual(browseOneChar.map(f => f.name), expectedNames, '1-char query browse must match empty-query catalog order');
});

test('[T1-F04-04] Combined text query + region filter enforces strict region isolation', () => {
    const app = bootApp({ mode: 'wasm' });

    const indianRice = searchStaplesByCuisine(app, 'rice', 'Indian', 50);
    assert.ok(indianRice.length >= 1, 'Expected >= 1 Indian rice dish');
    for (const f of indianRice) {
        assert.ok(
            f.region === 'Indian' || /^indian$/i.test(f.cuisine || ''),
            `Non-Indian item "${f.name}" (region=${f.region}) leaked into searchStaplesByCuisine("rice", "Indian")`
        );
    }
    assert.ok(!indianRice.some(f => /japanese|jasmine|bibimbap/i.test(f.name)), 'Non-Indian rice leaked into Indian filter');

    const indianChicken = searchStaplesByCuisine(app, 'chicken', 'Indian', 50);
    assert.ok(indianChicken.length >= 4, `Expected >= 4 Indian chicken dishes, got ${indianChicken.length}`);
    for (const f of indianChicken) {
        assert.equal(f.region, 'Indian', `Non-Indian item "${f.name}" leaked into Indian chicken search`);
    }
});

test('[T1-F04-05] Case-insensitive matching across BOTH region AND fine-grained cuisine', () => {
    const app = bootApp({ mode: 'wasm' });
    const full = fullStapleFoods(app);

    const lowerIndian = searchStaplesByCuisine(app, '', 'indian', 50);
    const upperIndian = searchStaplesByCuisine(app, '', 'INDIAN', 50);
    const titleIndian = searchStaplesByCuisine(app, '', 'Indian', 50);
    assert.deepEqual(lowerIndian.map(f => f.name), titleIndian.map(f => f.name), 'Lowercase region filter must match canonical');
    assert.deepEqual(upperIndian.map(f => f.name), titleIndian.map(f => f.name), 'Uppercase region filter must match canonical');

    // Pick up to 3 distinct fine-grained cuisines whose value differs from their region
    const subCuisines = [];
    const seen = new Set();
    for (const f of full) {
        const c = (f.cuisine || '').trim();
        if (c && c.toLowerCase() !== (f.region || '').toLowerCase() && !seen.has(c.toLowerCase())) {
            seen.add(c.toLowerCase());
            subCuisines.push(c);
            if (subCuisines.length >= 3) break;
        }
    }
    assert.ok(subCuisines.length >= 1, 'Expected at least 1 fine-grained cuisine value differing from region');

    for (const sub of subCuisines) {
        const subLow = sub.toLowerCase();
        const expected = full.filter(f => (f.region || '').toLowerCase() === subLow || (f.cuisine || '').toLowerCase() === subLow);
        const hitsLower = searchStaplesByCuisine(app, '', subLow, 200);
        const hitsUpper = searchStaplesByCuisine(app, '', sub.toUpperCase(), 200);
        assert.equal(hitsLower.length, Math.min(expected.length, 200), `Sub-cuisine "${subLow}" count mismatch`);
        assert.deepEqual(hitsLower.map(f => f.name), hitsUpper.map(f => f.name), `Case-insensitivity mismatch for "${sub}"`);
        for (const h of hitsLower) {
            assert.ok(
                (h.region || '').toLowerCase() === subLow || (h.cuisine || '').toLowerCase() === subLow,
                `Item "${h.name}" did not match sub-cuisine "${sub}"`
            );
        }
    }
});

test('[T1-F04-06] Unrestricted "" and "all" / "ALL" wildcard behavior matches searchStaples', () => {
    const app = bootApp({ mode: 'wasm' });
    const base = searchStaples(app, 'chicken', 25);
    const emptyFilter = searchStaplesByCuisine(app, 'chicken', '', 25);
    const allLower = searchStaplesByCuisine(app, 'chicken', 'all', 25);
    const allUpper = searchStaplesByCuisine(app, 'chicken', 'ALL', 25);

    assert.ok(base.length >= 3, 'Expected >= 3 chicken staples');
    assert.deepEqual(emptyFilter.slice(0, 5).map(f => f.name), base.slice(0, 5).map(f => f.name));
    assert.deepEqual(allLower.slice(0, 5).map(f => f.name), base.slice(0, 5).map(f => f.name));
    assert.deepEqual(allUpper.slice(0, 5).map(f => f.name), base.slice(0, 5).map(f => f.name));
});
