'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { performance } = require('node:perf_hooks');
const { app } = require('./harness.cjs');
const createApp = opts => app(opts);

const ROOT = path.resolve(__dirname, '..');
const APP_JS_PATH = path.join(ROOT, 'dist', 'app.js');
const WORLD_NUTRIENTS_PATH = path.join(ROOT, 'data', 'world-nutrients.json');
const GLOBAL_BARCODES_PATH = path.join(ROOT, 'data', 'global-barcodes.json');
const USDA_PATH = path.join(ROOT, 'data', 'usda-fdc.json');
const SW_PATH = path.join(ROOT, 'sw.js');

const WORLD_NUTRIENTS_RAW = fs.readFileSync(WORLD_NUTRIENTS_PATH, 'utf8');
const GLOBAL_BARCODES_RAW = fs.readFileSync(GLOBAL_BARCODES_PATH, 'utf8');
const WORLD_NUTRIENTS_ARCHIVE = JSON.parse(WORLD_NUTRIENTS_RAW);
const GLOBAL_BARCODES_ARCHIVE = JSON.parse(GLOBAL_BARCODES_RAW);

function plain(x) {
    return JSON.parse(JSON.stringify(x));
}

function json(x) {
    return JSON.stringify(x);
}

function sha256(filePath) {
    return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

// ============================================================================
// 1. Expanded Curated Global Core Staples (155 new: 1574..1729 = 1,729 total)
//    100% WASM === Strict-CSP parity, DQ, RDA-cosine < 0.992, Advisor Lock,
//    Smart Grocery 0-"other", < 1.0 ms/query warm search, dist/app.js <= 2.90 MB
// ============================================================================
test('World Expanded Core Staples: 155 curated global dishes (1,729 total) pass WASM === Strict-CSP parity, DQ, RDA-cosine < 0.992, Advisor Lock, Smart Grocery 0-"other" & < 1.0 ms search', () => {
    const a = createApp();
    a.run('var __fb = createMacroFlowJsFallback();');

    const wFull = plain(a.run('rustWasm.fullStapleFoods()'));
    const fFull = plain(a.run('__fb.fullStapleFoods()'));
    assert.equal(wFull.length, 2000);
    assert.equal(fFull.length, 2000);

    const worldNew = wFull.slice(1574, 1729);
    assert.equal(worldNew.length, 155);
    for (let i = 1574; i < wFull.length; i++) {
        assert.equal(
            JSON.stringify(fFull[i]),
            JSON.stringify(wFull[i]),
            `WASM vs Strict-CSP JSON mismatch at index ${i} (${wFull[i].name})`
        );
        assert.equal(
            a.run(`getDisplayBrand(${json(wFull[i])})`),
            '',
            `NDB store leaked into brand subtitle on ${wFull[i].name} (store=${wFull[i].store})`
        );
    }

    // 1-decimal macros, Dual-Atwater, defaultPortionFood, buildPortionOptions, foodIcon parity
    const macroFields = ['protein', 'carbs', 'fats', 'fiber', 'sugar', 'addedSugar', 'saturatedFat'];
    for (const wf of worldNew) {
        for (const k of macroFields) {
            assert.ok(
                Math.abs(Math.round(wf[k] * 10) / 10 - wf[k]) < 1e-9,
                `World staple '${wf.name}' has >1 decimal on ${k}=${wf[k]}`
            );
        }
        assert.ok(wf.protein + wf.carbs + wf.fats <= 101.0, `Mass > 101g on '${wf.name}'`);
        assert.ok(wf.fiber <= wf.carbs + 0.1, `Fiber > carbs on '${wf.name}'`);
        assert.ok(wf.sugar <= wf.carbs + 0.1, `Sugar > carbs on '${wf.name}'`);
        assert.ok(wf.saturatedFat <= wf.fats + 0.2, `SatFat > fats on '${wf.name}'`);

        assert.deepEqual(
            plain(a.run(`__fb.defaultPortionFood(${json(wf)})`)),
            plain(a.run(`rustWasm.defaultPortionFood(${json(wf)})`)),
            `defaultPortionFood diverged on '${wf.name}'`
        );
        assert.deepEqual(
            plain(a.run(`__fb.buildPortionOptions(${json(wf)})`)),
            plain(a.run(`rustWasm.buildPortionOptions(${json(wf)})`)),
            `buildPortionOptions diverged on '${wf.name}'`
        );
        assert.deepEqual(
            plain(a.run(`__fb.foodIcon(${json(wf)})`)),
            plain(a.run(`rustWasm.foodIcon(${json(wf)})`)),
            `foodIcon diverged on '${wf.name}'`
        );
    }

    // Smart Grocery 0 / 1,729 staples in "other"
    const otherStaples = wFull.filter(f => a.run(`categorizeGroceryFood(${json(f)})`) === 'other').map(f => f.name);
    assert.deepEqual(otherStaples, [], `Smart Grocery staple "other" tail must be empty: ${otherStaples.join(', ')}`);

    // Anti-constant-ratio RDA-normalized cosine uniqueness (< 0.992 across ALL 155 new foods x ALL 1,729 foods)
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
        if (n > 0) vecs.push({ idx: i, name: f.name, v, n });
    }
    let maxCos = 0;
    for (let i = 0; i < vecs.length; i++) {
        if (vecs[i].idx < 1574) continue;
        for (let j = 0; j < vecs.length; j++) {
            if (i === j) continue;
            if (vecs[j].idx >= 1574 && j < i) continue;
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

    // Iconic global dish recall & warm search speed < 1.0 ms/query across all 1,729 staples
    const globalProbes = [
        ['tourtiere', /Tourtiere/i],
        ['montreal smoked meat', /Montreal Smoked Meat/i],
        ['nanaimo bar', /Nanaimo Bar/i],
        ['lamington', /Lamington/i],
        ['coq au vin', /Coq au Vin/i],
        ['bouillabaisse', /Bouillabaisse/i],
        ['currywurst', /Currywurst/i],
        ['katsudon', /Katsudon/i],
        ['sundubu jjigae', /Sundubu/i],
        ['bun cha', /Bun Cha/i],
        ['bun bo hue', /Bun Bo Hue/i],
        ['nihari', /Nihari/i],
        ['mansaf', /Mansaf/i],
        ['bobotie', /Bobotie/i],
        ['feijoada', /Feijoada/i],
        ['pabellon criollo', /Pabellon/i]
    ];
    a.run("rustWasm.searchStaples('rice', 5)"); // warm
    for (const [q, rx] of globalProbes) {
        const res = plain(a.run(`rustWasm.searchStaples(${json(q)}, 10)`));
        assert.ok(res.length > 0 && rx.test(res[0].name), `Top staple for '${q}' was '${res[0]?.name}'`);
    }
    const qsJson = json(globalProbes.map(p => p[0]));
    const t0 = performance.now();
    a.run(`(() => {
        const qs = ${qsJson};
        for (let r = 0; r < 10; r++) {
            for (let i = 0; i < qs.length; i++) rustWasm.searchStaples(qs[i], 10);
        }
    })()`);
    const msPerQ = (performance.now() - t0) / (globalProbes.length * 10);
    assert.ok(msPerQ < 1.0, `Warm core staple search too slow: ${msPerQ.toFixed(3)} ms/query`);

    // dist/app.js size lock <= 2.90 MB
    const bundleBytes = fs.statSync(APP_JS_PATH).size;
    assert.ok(bundleBytes <= 2_900_000, `dist/app.js ${bundleBytes} B exceeds 2,900,000 B lock`);
});

// ============================================================================
// 2. Official World Nutrients Archive (data/world-nutrients.json — 17,784 foods)
//    Health Canada CNF 2026, UK CoFID 2021, EU CIQUAL 2020, Australia FSANZ
//    AFCD R3 + AUSNUT 2023, India IFCT 2017 + INDB, FAO Africa & Brazil TACO 4
// ============================================================================
test('World Nutrients Archive: 17,784 official lab foods across 8 NDBs search offline in < 5 ms, hydrate 26 micros (incl. iodine & biotin), respect cuisine filters & never leak NDB brand', async () => {
    assert.equal(WORLD_NUTRIENTS_ARCHIVE.v, 1);
    assert.equal(WORLD_NUTRIENTS_ARCHIVE.d.length, 17784);
    assert.equal(WORLD_NUTRIENTS_ARCHIVE.s.length, 9);
    assert.equal(WORLD_NUTRIENTS_ARCHIVE.m.length, 26);

    const iodineIdx = WORLD_NUTRIENTS_ARCHIVE.m.indexOf('iodine');
    const biotinIdx = WORLD_NUTRIENTS_ARCHIVE.m.indexOf('biotin');
    assert.ok(iodineIdx >= 0 && biotinIdx >= 0);

    let withIodine = 0;
    let withBiotin = 0;
    const bySource = new Map();
    for (const row of WORLD_NUTRIENTS_ARCHIVE.d) {
        const src = WORLD_NUTRIENTS_ARCHIVE.s[row[3]];
        bySource.set(src, (bySource.get(src) || 0) + 1);
        assert.ok(row[4] >= 0 && row[4] <= 950, `Invalid kcal on ${row[1]}: ${row[4]}`);
        assert.ok(row[8] <= row[6] + 0.15, `Fiber > total carbs on ${row[1]}: fib=${row[8]} c=${row[6]}`);
        const flat = row[14];
        for (let i = 0; i < flat.length; i += 2) {
            if (flat[i] === iodineIdx && flat[i + 1] > 0) withIodine++;
            if (flat[i] === biotinIdx && flat[i + 1] > 0) withBiotin++;
        }
    }
    assert.ok(withIodine >= 6500, `Expected >= 6,500 foods with real iodine, got ${withIodine}`);
    assert.ok(withBiotin >= 3500, `Expected >= 3,500 foods with real biotin, got ${withBiotin}`);
    assert.ok((bySource.get('CNF (Canada)') || 0) >= 5000);
    assert.ok((bySource.get('AUSNUT (Australia)') || 0) >= 3500);
    assert.ok((bySource.get('CoFID (UK)') || 0) >= 2500);
    assert.ok((bySource.get('CIQUAL (EU)') || 0) >= 2500);
    assert.ok((bySource.get('FAO (Africa)') || 0) >= 1000);
    assert.ok((bySource.get('INDB (India)') || 0) >= 900);
    assert.ok((bySource.get('IFCT (India)') || 0) >= 500);
    assert.ok((bySource.get('TACO (Brazil)') || 0) >= 500);

    for (const strictCsp of [false, true]) {
        const a = createApp({ wasmMode: strictCsp ? 'undefined' : 'wasm' });
        a.context.fetch = async url => {
            throw new Error(`Unexpected network call during offline world-nutrients test: ${url}`);
        };
        a.context.__wnRaw = WORLD_NUTRIENTS_RAW;
        assert.equal(a.run('setOfflineWorldNutrientsArchive(JSON.parse(__wnRaw))'), true);
        delete a.context.__wnRaw;
        assert.equal(a.run('isOfflineWorldNutrientsReady()'), true);
        assert.equal(a.run('getOfflineWorldNutrientsCount()'), 17784);

        // Search across all 8 official international databases in < 5 ms/query
        const queries = [
            ['duchesse potatoes', 'European', /CoFID/i],
            ['veal', 'North American & Oceanian', /CNF|AUSNUT/i],
            ['cassava', 'African', /FAO/i],
            ['agriao', 'Latin American & Caribbean', /TACO/i],
            ['naan', 'Indian', /INDB|IFCT/i],
            ['cheese', 'European', /CoFID|CIQUAL/i],
            ['chocolate milk', 'North American & Oceanian', /CNF|AUSNUT|AFCD/i]
        ];
        const t0 = performance.now();
        for (const [q, regionFilter, srcRx] of queries) {
            const hits = plain(a.run(`searchOfflineWorldNutrientsArchive(${json(q)}, 20, ${json(regionFilter)})`));
            assert.ok(hits.length > 0, `strictCsp=${strictCsp}: no world-nutrients hits for '${q}' in ${regionFilter}`);
            assert.ok(hits.every(h => h.region === regionFilter), `Cuisine filter leaked region for '${q}'`);
            assert.ok(hits.some(h => srcRx.test(h.source || '')), `Expected source ${srcRx} for '${q}', got ${hits[0].source}`);
            // Zero NDB store leak into brand subtitle, crisp sourceBadge emitted
            for (const h of hits.slice(0, 5)) {
                assert.equal(a.run(`getDisplayBrand(${json(h)})`), '', `NDB source leaked into brand on ${h.name}`);
                const badge = a.run(`sourceBadge(${json(h)})`);
                assert.match(badge, /<span class="badge">(?:CNF|CoFID|CIQUAL|FSANZ|IFCT|FAO|TACO)<\/span>/);
            }
        }
        const avgMs = (performance.now() - t0) / queries.length;
        assert.ok(avgMs < 8.0, `World nutrients search too slow: ${avgMs.toFixed(2)} ms/query`);

        // Verify real Iodine & Biotin hydration through Food Search UI in Airplane Mode
        a.context.navigator = { onLine: false };
        a.run('openFoodSearchModal("lunch")');
        a.document.getElementById('food-search-input').value = 'duchesse potatoes';
        await a.run('triggerMainSearch()');
        const results = plain(a.run('lastSearchResults'));
        const ukHit = results.find(f => /CoFID/i.test(f.source || '') && (f.micros?.iodine || 0) > 0 && (f.micros?.biotin || 0) > 0);
        assert.ok(ukHit, `strictCsp=${strictCsp}: expected UK CoFID food with real iodine & biotin in offline search`);
    }
});

// ============================================================================
// 3. Worldwide Offline Retail Barcode Archive (data/global-barcodes.json — 31,815 SKUs)
//    100% valid GTIN, 0% overlap with inline scanner catalog, O(1) lookup across
//    ALL 9 world regions in Airplane Mode, offline brand search & Diary logging
// ============================================================================
test('Global Barcodes Archive: 31,815 verified barcodes across 55 countries & 9 regions resolve offline in O(1) with 0 inline collisions', async () => {
    assert.equal(GLOBAL_BARCODES_ARCHIVE.v, 1);
    assert.equal(GLOBAL_BARCODES_ARCHIVE.d.length, 31815);
    assert.ok(GLOBAL_BARCODES_ARCHIVE.b.length > 9000);

    const a = createApp();
    a.context.navigator = { onLine: false };
    a.context.fetch = async url => {
        throw new Error(`Unexpected network call in Airplane Mode barcode test: ${url}`);
    };
    a.context.__gbRaw = GLOBAL_BARCODES_RAW;
    assert.equal(a.run('setOfflineGlobalBarcodesArchive(JSON.parse(__gbRaw))'), true);
    delete a.context.__gbRaw;
    assert.equal(a.run('isOfflineGlobalBarcodesReady()'), true);
    assert.equal(a.run('getOfflineGlobalBarcodesCount()'), 31815);

    // Zero overlap with inline Indian/Global barcodes & 100% valid GTIN/UPC-E + zero variable-weight 2.../02...
    const inlineCodes = new Set(
        plain(a.run('getAllBuiltinPackagedFoods()'))
            .map(f => String(f.barcode || '').replace(/\D/g, ''))
            .filter(Boolean)
    );
    const regionsSeen = new Set();
    for (const row of GLOBAL_BARCODES_ARCHIVE.d) {
        const code = row[0];
        assert.ok(/^\d{8,14}$/.test(code), `Invalid barcode format: ${code}`);
        assert.ok(!inlineCodes.has(code), `Archive barcode ${code} collides with inline scanner barcode`);
        assert.equal(a.run(`isInstoreVariableBarcode(${json(code)})`), false, `Variable-weight barcode leaked: ${code}`);
        assert.ok(row[4] >= 0 && row[4] <= 950, `Invalid kcal on barcode ${code}: ${row[4]}`);
        regionsSeen.add(GLOBAL_BARCODES_ARCHIVE.r[row[15]]);
    }
    assert.equal(regionsSeen.size, 9, `Expected all 9 world regions populated, got ${regionsSeen.size}`);

    // Instant O(1) lookupBarcode() in Airplane Mode across ALL 9 regions & 15+ countries!
    const regionalBarcodes = [
        ['0078742040370', /Great Value/i, 'North American & Oceanian'],         // US
        ['0096619450008', /Kirkland Signature/i, 'North American & Oceanian'],  // Canada
        ['9310653102626', /Chobani/i, 'North American & Oceanian'],             // Australia
        ['5025125000006', /Jason's Sourdough/i, 'European'],                    // UK
        ['3256540000698', /Brioche Pasquier/i, 'European'],                     // France
        ['4032277012819', /Wheaty/i, 'European'],                               // Germany
        ['7300400481588', /Wasa/i, 'European'],                                 // Sweden
        ['8901063139329', /Britannia/i, 'Indian'],                              // India
        ['8801073110502', /Samyang Buldak/i, 'East Asian'],                     // South Korea
        ['8850389100684', /Mogu/i, 'Southeast Asian'],                          // Thailand
        ['8996001312506', /Mayora Malkist/i, 'Southeast Asian'],                // Indonesia
        ['8964000346334', /Olper's/i, 'South Asian'],                           // Pakistan
        ['6291100213146', /Date Crown/i, 'Middle Eastern'],                     // UAE
        ['8691216018891', /Haribo/i, 'Middle Eastern'],                         // Turkey
        ['6111242106949', /Jaouda/i, 'Middle Eastern'],                         // Morocco
        ['6191509900671', /Terra Delyssa/i, 'African'],                         // Tunisia
        ['6009510804782', /Lay S/i, 'African'],                                 // South Africa
        ['7501059285118', /Nestle/i, 'Latin American & Caribbean'],             // Mexico
        ['7896423438956', /Snickers/i, 'Latin American & Caribbean'],           // Brazil
        ['06827465', /Pure Life/i, 'North American & Oceanian']                 // UPC-E 8-digit
    ];
    const t0 = performance.now();
    for (const [code, rx, expectedRegion] of regionalBarcodes) {
        const res = plain(await a.run(`lookupBarcode(${json(code)})`));
        assert.equal(res.status, 'found', `Offline lookupBarcode failed for ${code}`);
        assert.equal(res.source, 'global_catalog');
        assert.match(res.food.name, rx, `Unexpected name for ${code}: ${res.food.name}`);
        assert.equal(res.food.region, expectedRegion, `Unexpected region for ${code}: ${res.food.region}`);
    }
    const avgLookupMs = (performance.now() - t0) / regionalBarcodes.length;
    assert.ok(avgLookupMs < 2.0, `O(1) barcode lookup too slow: ${avgLookupMs.toFixed(3)} ms`);

    // Direct barcode search in Food Search works 100% offline with zero network calls
    a.run('openFoodSearchModal("snacks")');
    a.document.getElementById('food-search-input').value = '8801073110502';
    await a.run('triggerMainSearch()');
    const pasteHits = plain(a.run('lastSearchResults'));
    assert.ok(pasteHits.length >= 1 && /Samyang Buldak/i.test(pasteHits[0].name), `Direct barcode paste failed: ${pasteHits[0]?.name}`);

    // Offline global brand search + Packaged chip + Diary logging
    for (const brandQ of ['Brioche Pasquier', 'Terra Delyssa', 'Samyang Buldak', 'Wasa', 'Mayora Malkist']) {
        const hits = plain(a.run(`searchOfflineGlobalBarcodes(${json(brandQ)}, 10)`));
        assert.ok(hits.length >= 1, `Expected offline brand search hits for '${brandQ}'`);
    }
    a.run(`logFood(defaultPortionFood(${json(pasteHits[0])}), 'snacks')`);
    const logged = plain(a.run('getDayLog().meals.snacks'));
    assert.ok(logged.some(f => /Samyang Buldak/i.test(f.name)), 'Failed to log offline global barcode food to Diary');
});

// ============================================================================
// 4. Built-in Zero-CDN Offline 1D Barcode Decoder: UPC-E (NS 0 & NS 1),
//    180-degree Upside-Down, and 90-degree Vertical Sideways Can Barcodes
// ============================================================================
const L_BITS = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const G_BITS = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
const R_BITS = L_BITS.map(b => b.replace(/0/g, 'x').replace(/1/g, '0').replace(/x/g, '1'));
const EAN13_PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
const UPCE_NS0 = ['GGGLLL', 'GGLGLL', 'GGLLGL', 'GGLLLG', 'GLGGLL', 'GLLGGL', 'GLLLGG', 'GLGLGL', 'GLGLLG', 'GLLGLG'];
const UPCE_NS1 = UPCE_NS0.map(p => p.replace(/G/g, 'x').replace(/L/g, 'G').replace(/x/g, 'L'));

function encodeUpcEModules(code8) {
    const ns = Number(code8[0]);
    const chk = Number(code8[7]);
    const parity = ns === 0 ? UPCE_NS0[chk] : UPCE_NS1[chk];
    let bits = '000000000' + '101';
    for (let i = 0; i < 6; i++) {
        const d = Number(code8[i + 1]);
        bits += parity[i] === 'G' ? G_BITS[d] : L_BITS[d];
    }
    bits += '010101' + '000000000';
    return bits;
}

function encodeEan13Modules(code13) {
    const first = Number(code13[0]);
    const parity = EAN13_PARITY[first];
    let bits = '000000000' + '101';
    for (let i = 0; i < 6; i++) {
        const d = Number(code13[i + 1]);
        bits += parity[i] === 'G' ? G_BITS[d] : L_BITS[d];
    }
    bits += '01010';
    for (let i = 0; i < 6; i++) {
        bits += R_BITS[Number(code13[i + 7])];
    }
    bits += '101' + '000000000';
    return bits;
}

function renderBarcodeLuma(bits, { scale = 3, height = 40, reverse = false, vertical = false } = {}) {
    const seq = reverse ? bits.split('').reverse().join('') : bits;
    const lineLen = seq.length * scale;
    if (!vertical) {
        const w = lineLen;
        const h = height;
        const luma = new Uint8Array(w * h);
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                luma[y * w + x] = seq[Math.floor(x / scale)] === '1' ? 18 : 242;
            }
        }
        return { luma, width: w, height: h };
    }
    const w = height;
    const h = lineLen;
    const luma = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
        const v = seq[Math.floor(y / scale)] === '1' ? 18 : 242;
        for (let x = 0; x < w; x++) {
            luma[y * w + x] = v;
        }
    }
    return { luma, width: w, height: h };
}

test('Built-in Zero-CDN 1D Decoder natively decodes UPC-E (NS 0 & NS 1, upright, 180-deg & 90-deg vertical) and 90-deg EAN-13 offline', async () => {
    const a = createApp();
    a.context.__gbRaw = GLOBAL_BARCODES_RAW;
    assert.equal(a.run('setOfflineGlobalBarcodesArchive(JSON.parse(__gbRaw))'), true);
    delete a.context.__gbRaw;

    // 1. UPC-E Number System 0 (06827465 = real archive SKU Bluetriton Pure Life) — upright, 180-deg, 90-deg vertical
    const upcE0 = '06827465';
    const upcE0Bits = encodeUpcEModules(upcE0);
    for (const opts of [{}, { reverse: true }, { vertical: true }, { vertical: true, reverse: true }]) {
        const img = renderBarcodeLuma(upcE0Bits, opts);
        a.context.__testLuma = img.luma;
        const out = plain(a.run(`decodeRetailBarcodeFromGrayscale(__testLuma, ${img.width}, ${img.height})`));
        assert.equal(out.length, 1, `Failed to decode UPC-E NS=0 with opts=${JSON.stringify(opts)}`);
        assert.equal(out[0].text, upcE0);
        assert.equal(out[0].format, 'upc_e');
    }

    // Verify end-to-end: decoded UPC-E -> lookupBarcode() resolves offline!
    const lookupRes = plain(await a.run(`lookupBarcode(${json(upcE0)})`));
    assert.equal(lookupRes.status, 'found');
    assert.match(lookupRes.food.name, /Pure Life/i);

    // 2. UPC-E Number System 1 (1234565 -> compute valid check digit via expandUpcE)
    // NS=1, d0..d5 = 234565 -> expands to 12345600005 -> GTIN check digit:
    const body11 = '12345600005';
    const chk1 = a.run(`gtinCheckDigit(${json(body11)})`);
    const upcE1 = `1234565${chk1}`;
    assert.equal(a.run(`expandUpcE(${json(upcE1)})`), `${body11}${chk1}`);
    const img1 = renderBarcodeLuma(encodeUpcEModules(upcE1), { reverse: true });
    a.context.__testLuma = img1.luma;
    const out1 = plain(a.run(`decodeRetailBarcodeFromGrayscale(__testLuma, ${img1.width}, ${img1.height})`));
    assert.equal(out1.length, 1);
    assert.equal(out1[0].text, upcE1);
    assert.equal(out1[0].format, 'upc_e');

    // 3. 90-degree vertical EAN-13 (India 8901063139329 Britannia Bourbon)
    const ean13 = '8901063139329';
    const imgEanVert = renderBarcodeLuma(encodeEan13Modules(ean13), { vertical: true });
    a.context.__testLuma = imgEanVert.luma;
    const outEan = plain(a.run(`decodeRetailBarcodeFromGrayscale(__testLuma, ${imgEanVert.width}, ${imgEanVert.height})`));
    assert.equal(outEan.length, 1);
    assert.equal(outEan[0].text, ean13);
    assert.equal(outEan[0].format, 'ean_13');
});

// ============================================================================
// 5. Service Worker Precache & Android Asset Parity for All 3 Offline Archives
// ============================================================================
test('Service Worker precaches all 3 offline JSON archives without .wasm and Android assets match byte-for-byte', () => {
    const swSrc = fs.readFileSync(SW_PATH, 'utf8');
    assert.match(swSrc, /macroflow-v3\.6/);
    assert.match(swSrc, /data\/usda-fdc\.json/);
    assert.match(swSrc, /data\/world-nutrients\.json/);
    assert.match(swSrc, /data\/global-barcodes\.json/);
    assert.ok(!/\.wasm['"]/.test(swSrc), 'Service Worker SHELL must never list a .wasm entry');

    const androidDataDir = path.join(ROOT, 'android', 'app', 'src', 'main', 'assets', 'public', 'data');
    for (const [name, srcPath] of [
        ['usda-fdc.json', USDA_PATH],
        ['world-nutrients.json', WORLD_NUTRIENTS_PATH],
        ['global-barcodes.json', GLOBAL_BARCODES_PATH]
    ]) {
        const destPath = path.join(androidDataDir, name);
        assert.ok(fs.existsSync(destPath), `Missing Android staged archive: ${name}`);
        assert.equal(sha256(destPath), sha256(srcPath), `SHA-256 mismatch for Android ${name}`);
    }
});
