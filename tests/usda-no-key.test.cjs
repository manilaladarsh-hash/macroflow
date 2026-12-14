'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { performance } = require('node:perf_hooks');
const { app } = require('./harness.cjs');

const REPO = path.resolve(__dirname, '..');
const USDA_JSON_PATH = path.join(REPO, 'data', 'usda-fdc.json');
const ANDROID_USDA_PATH = path.join(REPO, 'android', 'app', 'src', 'main', 'assets', 'public', 'data', 'usda-fdc.json');
const SW_PATH = path.join(REPO, 'sw.js');
const APP_JS_PATH = path.join(REPO, 'dist', 'app.js');

const plain = value => JSON.parse(JSON.stringify(value));
const json = value => JSON.stringify(value);

// ============================================================================
// 1. Official USDA Core Staples (111 new: 1463..1574 = 1,574 total)
//    100% WASM === Strict-CSP parity, DQ, cosine < 0.992, Advisor Lock,
//    Smart Grocery 0-"other", dist/app.js <= 2.90 MB
// ============================================================================
test('USDA Core Staples: 111 official USDA staples (1,574 total) with 100% WASM === Strict-CSP parity, DQ, cosine < 0.992, Advisor Lock & Smart Grocery 0-"other"', () => {
    const a = app();
    a.run('var __fb = createMacroFlowJsFallback();');

    const wFull = plain(a.run('rustWasm.fullStapleFoods()'));
    const fFull = plain(a.run('__fb.fullStapleFoods()'));
    assert.equal(wFull.length, 1574);
    assert.equal(fFull.length, 1574);

    const usdaNew = wFull.slice(1463);
    assert.equal(usdaNew.length, 111);
    for (let i = 1463; i < wFull.length; i++) {
        assert.equal(
            JSON.stringify(fFull[i]),
            JSON.stringify(wFull[i]),
            `WASM vs Strict-CSP JSON mismatch at index ${i} (${wFull[i].name})`
        );
        assert.match(wFull[i].store, /^USDA (?:Foundation|SR Legacy|FNDDS)$/, `Unexpected USDA store on ${wFull[i].name}: ${wFull[i].store}`);
        assert.equal(a.run(`getDisplayBrand(${json(wFull[i])})`), '', `USDA store leaked into brand subtitle on ${wFull[i].name}`);
    }

    // 1-decimal macros, Dual-Atwater, defaultPortionFood, buildPortionOptions, foodIcon parity
    const macroFields = ['protein', 'carbs', 'fats', 'fiber', 'sugar', 'addedSugar', 'saturatedFat'];
    for (const uf of usdaNew) {
        for (const k of macroFields) {
            assert.ok(
                Math.abs(Math.round(uf[k] * 10) / 10 - uf[k]) < 1e-9,
                `USDA food '${uf.name}' has >1 decimal on ${k}=${uf[k]}`
            );
        }
        assert.ok(uf.protein + uf.carbs + uf.fats <= 101.0, `Mass > 101g on '${uf.name}'`);
        assert.ok(uf.fiber <= uf.carbs + 0.1, `Fiber > carbs on '${uf.name}'`);
        assert.ok(uf.sugar <= uf.carbs + 0.1, `Sugar > carbs on '${uf.name}'`);
        assert.ok(uf.saturatedFat <= uf.fats + 0.2, `SatFat > fats on '${uf.name}'`);

        assert.deepEqual(
            plain(a.run(`__fb.defaultPortionFood(${json(uf)})`)),
            plain(a.run(`rustWasm.defaultPortionFood(${json(uf)})`)),
            `defaultPortionFood diverged on '${uf.name}'`
        );
        assert.deepEqual(
            plain(a.run(`__fb.buildPortionOptions(${json(uf)})`)),
            plain(a.run(`rustWasm.buildPortionOptions(${json(uf)})`)),
            `buildPortionOptions diverged on '${uf.name}'`
        );
        assert.deepEqual(
            plain(a.run(`__fb.foodIcon(${json(uf)})`)),
            plain(a.run(`rustWasm.foodIcon(${json(uf)})`)),
            `foodIcon diverged on '${uf.name}'`
        );
    }

    // Smart Grocery 0 / 1,574 staples AND 0 / 675 packaged products in "other"
    const otherStaples = wFull.filter(f => a.run(`categorizeGroceryFood(${json(f)})`) === 'other').map(f => f.name);
    assert.deepEqual(otherStaples, [], `Smart Grocery staple "other" tail must be empty: ${otherStaples.join(', ')}`);
    const allPackaged = plain(a.run('getAllBuiltinPackagedFoods()'));
    assert.equal(allPackaged.length, 675);
    const otherPackaged = allPackaged.filter(f => a.run(`categorizeGroceryFood(${json(f)})`) === 'other').map(f => f.name);
    assert.deepEqual(otherPackaged, [], `Smart Grocery packaged "other" tail must be empty: ${otherPackaged.join(', ')}`);

    // Anti-constant-ratio cosine uniqueness (< 0.992 across ALL 111 new USDA foods x ALL 1,574 foods)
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
        if (vecs[i].idx < 1463) continue;
        for (let j = 0; j < vecs.length; j++) {
            if (i === j) continue;
            if (vecs[j].idx >= 1463 && j < i) continue;
            let dot = 0;
            for (let k = 0; k < microKeys.length; k++) dot += vecs[i].v[k] * vecs[j].v[k];
            const cos = dot / (vecs[i].n * vecs[j].n);
            if (cos > maxCos) maxCos = cos;
            assert.ok(cos < 0.992, `Cosine ${cos.toFixed(5)} >= 0.992 between '${vecs[i].name}' and '${vecs[j].name}'`);
        }
    }
    assert.ok(maxCos < 0.992, `Max cosine ${maxCos.toFixed(5)} >= 0.992`);

    // Dark Chocolate Iron #2 / Copper #3 Advisor Lock preserved
    for (const profile of ['male_19_50', 'female_19_50']) {
        const targets = plain(a.run(`rustWasm.rdaProfiles()[${json(profile)}]`));
        const ironIn = { ...targets, iron: 0 };
        const ironAdv = plain(a.run(`rustWasm.micronutrientGapAdvice({ avgIntakes: ${json(ironIn)}, targets: ${json(targets)} })`));
        const ironGap = ironAdv.gaps.find(g => g.id === 'iron');
        assert.equal(ironGap.topFoods[1].food.name, 'Dark Chocolate (70% Cacao)', `${profile} Iron #2 drifted`);

        const copIn = { ...targets, copper: 0 };
        const copAdv = plain(a.run(`rustWasm.micronutrientGapAdvice({ avgIntakes: ${json(copIn)}, targets: ${json(targets)} })`));
        const copGap = copAdv.gaps.find(g => g.id === 'copper');
        assert.equal(copGap.topFoods[2].food.name, 'Dark Chocolate (70% Cacao)', `${profile} Copper #3 drifted`);
    }

    // dist/app.js size lock <= 2.90 MB
    const bundleBytes = fs.statSync(APP_JS_PATH).size;
    assert.ok(bundleBytes <= 2_900_000, `dist/app.js ${bundleBytes} B exceeds 2,900,000 B lock`);
});

// ============================================================================
// 2. Complete Public-Domain Official USDA FoodData Central Offline Archive
//    (data/usda-fdc.json — 12,299 foods, SW precached, Android asset synced)
// ============================================================================
test('Offline USDA Archive: data/usda-fdc.json has 12,299 clean official foods, SW precache, Android parity & raw-deflate B64 decode', () => {
    assert.ok(fs.existsSync(USDA_JSON_PATH), 'Missing data/usda-fdc.json');
    const rawBuf = fs.readFileSync(USDA_JSON_PATH);
    const archive = JSON.parse(rawBuf.toString('utf-8'));

    assert.equal(archive.v, 1);
    assert.deepEqual(archive.s, ['USDA Foundation', 'USDA SR Legacy', 'USDA FNDDS']);
    assert.equal(archive.d.length, 12299, `Expected 12,299 USDA foods, got ${archive.d.length}`);
    assert.ok(archive.m.includes('pantothenic'), 'USDA archive must use canonical pantothenic key');
    assert.ok(!archive.m.includes('vitb5'), 'USDA archive must not use non-canonical vitb5 key');

    const srcCounts = [0, 0, 0];
    const seenIds = new Set();
    for (const row of archive.d) {
        assert.equal(row.length, 15, `Malformed USDA archive row: ${row[0]}`);
        assert.ok(Number.isInteger(row[0]) && row[0] > 0 && !seenIds.has(row[0]), `Invalid/dup fdcId ${row[0]}`);
        seenIds.add(row[0]);
        assert.ok(typeof row[1] === 'string' && row[1].trim().length >= 2, `Bad name on fdcId ${row[0]}`);
        assert.ok(row[2] >= 0 && row[2] < archive.t.length);
        assert.ok(row[3] >= 0 && row[3] < 3);
        srcCounts[row[3]]++;
        assert.ok(row[4] >= 0 && row[4] <= 950, `Bad kcal ${row[4]} on ${row[1]}`);
        assert.ok(row[5] >= 0 && row[6] >= 0 && row[7] >= 0, `Negative macro on ${row[1]}`);
        assert.ok(row[12] > 0 && row[12] <= 2000, `Bad serving qty ${row[12]} on ${row[1]}`);
        assert.ok(typeof row[13] === 'string' && row[13].length > 0 && !/not specified/i.test(row[13]), `Bad portion label '${row[13]}' on ${row[1]}`);
    }
    assert.equal(srcCounts[0], 356, 'Expected 356 Foundation Foods');
    assert.equal(srcCounts[1], 7259, 'Expected 7,259 SR Legacy Foods');
    assert.equal(srcCounts[2], 4684, 'Expected 4,684 FNDDS Survey Foods');

    // Service Worker precache + zero .wasm + CACHE version intact
    const swSrc = fs.readFileSync(SW_PATH, 'utf-8');
    assert.match(swSrc, /data\/usda-fdc\.json/, 'sw.js must precache data/usda-fdc.json');
    assert.match(swSrc, /macroflow-v3\.6/, 'sw.js CACHE must stay macroflow-v3.6');
    assert.doesNotMatch(swSrc, /\.wasm['"]/, 'sw.js SHELL must never precache .wasm');

    // Android asset exact byte parity
    assert.ok(fs.existsSync(ANDROID_USDA_PATH), 'Missing Android asset android/app/src/main/assets/public/data/usda-fdc.json');
    assert.ok(rawBuf.equals(fs.readFileSync(ANDROID_USDA_PATH)), 'Android data/usda-fdc.json must be byte-identical to root data/usda-fdc.json');

    // Verify raw-deflate base64 embedded hydration (exact mode used in standalone macroflow_mobile.html)
    const deflatedB64 = zlib.deflateRawSync(rawBuf, { level: 9 }).toString('base64');
    const a = app();
    a.context.window.MACROFLOW_USDA_ARCHIVE_B64 = deflatedB64;
    assert.equal(a.run('isOfflineUsdaArchiveReady()'), true, 'Raw-deflate B64 hydration must succeed synchronously');
    assert.equal(a.run('getOfflineUsdaArchiveCount()'), 12299);
    const hits = plain(a.run("searchOfflineUsdaArchive('kohlrabi', 10)"));
    assert.ok(hits.length >= 1 && /kohlrabi/i.test(hits[0].name), `Expected Kohlrabi from B64 archive, got ${JSON.stringify(hits[0])}`);
    assert.ok(hits[0].micros.vitc > 40, `Expected authentic Vitamin C on Kohlrabi, got ${hits[0].micros.vitc}`);
});

// ============================================================================
// 3. Zero-API-Key Search, Live UI, Settings & Speed (< 5 ms/query across 12,299 foods)
// ============================================================================
test('Zero-API-Key UX & Search: no API key wall in Settings/Search, instant <5ms offline USDA search across 12,299 foods & Diary logging', async () => {
    const archive = JSON.parse(fs.readFileSync(USDA_JSON_PATH, 'utf-8'));

    for (const strictCsp of [false, true]) {
        const a = app(strictCsp ? { wasmMode: 'csp-blocked' } : {});
        a.context.window.MACROFLOW_USDA_ARCHIVE = archive;
        a.context.navigator = { ...(a.context.navigator || {}), onLine: false };
        a.context.fetch = async url => {
            throw new Error(`Unexpected network fetch with zero-key offline USDA: ${url}`);
        };

        // 1. Settings shows green "No key needed", zero "Shared demo key", collapsed optional <details>
        a.run('refreshGeminiStatus()');
        const badge = a.document.getElementById('usda-status-badge');
        assert.equal(badge.innerText, 'No key needed');
        assert.equal(badge.className, 'status-pill on');
        assert.equal(a.run('getUsdaKey()'), '');
        const shellHtml = a.run('APP_SHELL_HTML');
        assert.doesNotMatch(shellHtml, /USDA \(needs key\)/i, 'Search options must not say "USDA (needs key)"');
        assert.doesNotMatch(shellHtml, /Shared demo key/i, 'Settings must not say "Shared demo key"');
        assert.match(shellHtml, /USDA FoodData Central/, 'Search options must show USDA FoodData Central');
        assert.match(shellHtml, /No key needed/, 'Settings must show No key needed');

        // Optional personal key still works cleanly if a power user enters one
        const backingStore = new Map();
        a.context.localStorage = {
            getItem: k => (backingStore.has(k) ? backingStore.get(k) : null),
            setItem: (k, v) => { backingStore.set(k, String(v)); },
            removeItem: k => { backingStore.delete(k); }
        };
        a.document.getElementById('settings-usda-key').value = 'TEST_OPTIONAL_KEY_123';
        a.run('saveUsdaKeyFromSettings()');
        assert.equal(badge.innerText, 'Built-in + key');
        assert.equal(badge.className, 'status-pill on');
        a.run('removeUsdaKey()');
        assert.equal(badge.innerText, 'No key needed');
        assert.equal(badge.className, 'status-pill on');

        // 2. Deep USDA archive recall + < 5ms warm search latency across 12,299 official USDA foods
        a.run('isOfflineUsdaArchiveReady()'); // build index once
        const probes = [
            ['kohlrabi', /kohlrabi/i],
            ['persimmon', /persimmon/i],
            ['mcdonalds big mac', /big mac/i],
            ['chick-fil-a', /chick-fil-a/i],
            ['wendys', /wendy/i],
            ['taco bell', /taco bell/i],
            ['beef brisket', /brisket/i],
            ['ground beef 93', /93%|ground beef/i],
            ['bison', /bison/i],
            ['pork tenderloin', /tenderloin/i],
            ['rutabaga', /rutabaga/i],
            ['starfruit', /carambola|starfruit/i],
            ['clam chowder', /clam chowder/i],
            ['monterey jack', /monterey jack/i],
            ['king crab', /king|crab/i],
            ['kumquat', /kumquat/i],
            ['chayote', /chayote/i],
            ['spelt', /spelt/i],
            ['amaranth', /amaranth/i],
            ['oysters', /oyster/i]
        ];
        for (const [q, rx] of probes) {
            const hits = plain(a.run(`searchOfflineUsdaArchive(${json(q)}, 15)`));
            assert.ok(hits.length >= 1, `strictCsp=${strictCsp}: zero offline USDA hits for '${q}'`);
            assert.match(hits[0].name, rx, `strictCsp=${strictCsp}: top USDA hit for '${q}' was '${hits[0].name}'`);
            assert.match(hits[0].source, /^USDA (?:Foundation|SR Legacy|FNDDS)$/);
            assert.equal(a.run(`sourceBadge(${json(hits[0])})`), '<span class="badge">USDA</span>');
            assert.equal(a.run(`getDisplayBrand(${json(hits[0])})`), '', `NDB store leaked into brand on '${hits[0].name}'`);
        }
        const probeListJson = json(probes.map(p => p[0]));
        const tStart = performance.now();
        a.run(`(() => {
            const qs = ${probeListJson};
            for (let r = 0; r < 5; r++) {
                for (let i = 0; i < qs.length; i++) searchOfflineUsdaArchive(qs[i], 15);
            }
        })()`);
        const perQueryMs = (performance.now() - tStart) / (probes.length * 5);
        assert.ok(perQueryMs < 5.0, `strictCsp=${strictCsp}: offline USDA archive search too slow (${perQueryMs.toFixed(2)} ms/query)`);

        // 3. Cuisine filter isolation (Indian chip does NOT get flooded by US archive items)
        assert.deepEqual(plain(a.run("searchOfflineUsdaArchive('chicken', 20, 'Indian')")), []);
        assert.deepEqual(plain(a.run("searchOfflineUsdaArchive('rice', 20, 'East Asian')")), []);
        assert.ok(plain(a.run("searchOfflineUsdaArchive('big mac', 10, 'North American & Oceanian')")).length >= 1);

        // 4. Live UI search (onFoodSearchInput + triggerMainSearch) works offline with 0 API key & respects toggle
        a.run("openFoodSearchModal('lunch')");
        assert.match(shellHtml, /id="source-toggle-usda"[^>]*\bchecked\b/, '#source-toggle-usda must be checked by default in shell HTML');
        assert.equal(Boolean(a.document.getElementById('source-toggle-usda').checked ?? true), true);

        // Word-boundary exact USDA archive merge ranks Chick-fil-A and Big Mac #1 ahead of partial-word staples
        a.document.getElementById('food-search-input').value = 'chick-fil-a';
        a.run("onFoodSearchInput(document.getElementById('food-search-input'))");
        const cfaLive = plain(a.run('lastSearchResults'));
        assert.match(cfaLive[0]?.name || '', /chick-fil-a/i, `Expected Chick-fil-A #1 in live search, got ${cfaLive[0]?.name}`);

        a.document.getElementById('food-search-input').value = 'kohlrabi';
        a.run("onFoodSearchInput(document.getElementById('food-search-input'))");
        const liveResults = plain(a.run('lastSearchResults'));
        assert.ok(liveResults.some(f => /kohlrabi/i.test(f.name) && /^USDA\b/.test(f.source || '')), 'Live search must surface offline USDA Kohlrabi with 0 API key');

        await a.run('triggerMainSearch()');
        const mainResults = plain(a.run('lastSearchResults'));
        assert.ok(mainResults.some(f => /kohlrabi/i.test(f.name) && /^USDA\b/.test(f.source || '')), 'Main search must surface offline USDA Kohlrabi in Airplane Mode');

        // Log offline USDA item to Diary and verify micronutrients flow into Diary totals
        a.run('logFood(defaultPortionFood(lastSearchResults[0]), "lunch")');
        const lunchItems = plain(a.run('getDayLog().meals.lunch'));
        assert.ok(lunchItems.some(f => /kohlrabi/i.test(f.name)), 'Offline USDA Kohlrabi must log cleanly to Diary');
        assert.ok(lunchItems[0].micros.vitc > 20, 'Logged USDA Kohlrabi must preserve Vitamin C');

        // Unchecking #source-toggle-usda cleanly hides offline USDA archive results
        a.document.getElementById('source-toggle-usda').checked = false;
        a.document.getElementById('food-search-input').value = 'kohlrabi';
        a.run("onFoodSearchInput(document.getElementById('food-search-input'))");
        const toggledOff = plain(a.run('lastSearchResults'));
        assert.ok(!toggledOff.some(f => /^USDA\b/.test(f.source || '')), 'Unchecking #source-toggle-usda must hide USDA archive results');
    }
});

// ============================================================================
// 4. Everyday USDA Core Recall (< 1.0 ms/query), Offline US Meal NLP &
//    167 New US & Canadian Supermarket Branded Barcodes (0 ms offline)
// ============================================================================
test('USDA Core Search, Offline US Meal NLP & 167 US/Canadian Supermarket Barcodes work 100% offline', async () => {
    const a = app();
    a.context.fetch = async url => {
        throw new Error(`Unexpected network call during offline US/CA check: ${url}`);
    };

    // Core USDA staple recall & warm search speed (< 1.0 ms/query across 1,574 foods)
    const coreProbes = [
        ['cooked white rice', /White Rice \(Cooked/i],
        ['2% milk', /Reduced-Fat Milk \(2%/i],
        ['scrambled eggs', /Scrambled Eggs/i],
        ['ricotta cheese', /Ricotta Cheese/i],
        ['85/15 ground beef', /Ground Beef 85\/15/i],
        ['swordfish', /Swordfish Steak/i],
        ['mahi mahi', /Mahi Mahi Fillet/i],
        ['grilled cheese', /Grilled Cheese Sandwich/i],
        ['marinara', /Marinara Tomato Pasta Sauce/i],
        ['bison steak', /Bison Top Sirloin Steak/i],
        ['key lime pie', /Key Lime Pie/i],
        ['ranch dressing', /Ranch Salad Dressing/i],
        ['corn grits', /Corn Grits/i],
        ['philly cheesesteak', /Philly Cheesesteak/i],
        ['reuben sandwich', /Reuben Sandwich/i],
        ['chicken parmesan', /Chicken Parmesan/i]
    ];
    a.run("rustWasm.searchStaples('rice', 5)"); // warm
    for (const [q, rx] of coreProbes) {
        const res = plain(a.run(`rustWasm.searchStaples(${json(q)}, 10)`));
        assert.ok(res.length > 0 && rx.test(res[0].name), `Top staple for '${q}' was '${res[0]?.name}'`);
    }
    const coreQs = json(coreProbes.map(p => p[0]));
    const tCore0 = performance.now();
    a.run(`(() => {
        const qs = ${coreQs};
        for (let r = 0; r < 10; r++) {
            for (let i = 0; i < qs.length; i++) rustWasm.searchStaples(qs[i], 10);
        }
    })()`);
    const msPerQ = (performance.now() - tCore0) / (coreProbes.length * 10);
    assert.ok(msPerQ < 1.0, `Warm core staple search too slow: ${msPerQ.toFixed(3)} ms/query`);

    // Offline US meal NLP
    const meal1 = plain(a.run("parseNaturalMeal('1 grilled cheese sandwich and 1 bowl tomato soup')"));
    const mealNames = meal1.items.map(it => (it.food ? it.food.name : it.name) || '');
    assert.ok(mealNames.some(n => /Grilled Cheese/i.test(n)), `NLP missed Grilled Cheese: ${JSON.stringify(mealNames)}`);
    assert.ok(mealNames.some(n => /Tomato Soup/i.test(n)), `NLP missed Tomato Soup: ${JSON.stringify(mealNames)}`);

    // Sample of newly added real US & Canadian supermarket barcodes resolve offline in 0 ms
    const usCaBarcodes = [
        ['0099482439040', /365 Whole Foods/i, '365 Whole Foods'],
        ['0889392000900', /Celsius/i, 'Celsius'],
        ['0038000405006', /Eggo/i, 'Eggo'],
        ['0857183005694', /Banza/i, 'Banza'],
        ['0041570110706', /Blue Diamond/i, 'Blue Diamond'],
        ['0072830400091', /Tillamook/i, 'Tillamook'],
        ['0046100354841', /Sargento/i, 'Sargento'],
        ['0037600106245', /Skippy/i, 'Skippy'],
        ['0048001354500', /Hellmann's/i, "Hellmann's"],
        ['0071100211894', /Hidden Valley/i, 'Hidden Valley'],
        ['0816925021224', /SkinnyPop/i, 'SkinnyPop'],
        ['0028400518000', /Tostitos/i, 'Tostitos'],
        ['0060383069186', /President's Choice/i, "President's Choice"],
        ['0064420010223', /Natrel/i, 'Natrel'],
        ['0068721210153', /Dempster's/i, "Dempster's"],
        ['00759182', /Trader Joe's/i, "Trader Joe's"]
    ];
    for (const [code, nameRx, brand] of usCaBarcodes) {
        const res = plain(await a.run(`lookupBarcode(${json(code)})`));
        assert.equal(res.status, 'found', `Offline lookup failed for US/CA barcode ${code}`);
        assert.equal(res.source, 'global_catalog');
        assert.match(res.food.name, nameRx);
        assert.equal(res.food.brand, brand);
        assert.equal(res.food.region, 'North American & Oceanian');
    }

    // Brand search works offline for iconic US/CA brands
    for (const q of ["Trader Joe's", 'Tillamook', 'Kodiak Cakes', 'SkinnyPop', 'Natrel', 'Banza', 'Celsius', 'Poppi']) {
        const hits = plain(a.run(`searchBuiltinGlobalPackaged(${json(q)}, 10)`));
        assert.ok(hits.length >= 1, `Expected offline brand hits for '${q}'`);
    }
});
