const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { app } = require('./harness.cjs');

const ROOT = path.join(__dirname, '..');

test('v3.62.0 Android native 120/144/165Hz+ refresh-rate unlock & hardware acceleration contract', () => {
    const manifest = fs.readFileSync(
        path.join(ROOT, 'android', 'app', 'src', 'main', 'AndroidManifest.xml'),
        'utf8'
    );
    const mainActivity = fs.readFileSync(
        path.join(ROOT, 'android', 'app', 'src', 'main', 'java', 'com', 'macroflow', 'nutrition', 'MainActivity.java'),
        'utf8'
    );

    const hwMatches = manifest.match(/android:hardwareAccelerated="true"/g) || [];
    assert.ok(hwMatches.length >= 2, 'AndroidManifest.xml must declare hardwareAccelerated="true" on application and MainActivity');

    assert.match(mainActivity, /void unlockPeakRefreshRate\(/, 'MainActivity must unlock peak display refresh rate');
    assert.match(mainActivity, /preferredDisplayModeId/, 'MainActivity must select the highest-Hz Display.Mode at native resolution');
    assert.match(mainActivity, /preferredRefreshRate/, 'MainActivity must set preferredRefreshRate for vendor LTPO displays');
    assert.match(mainActivity, /setFrameRateBoostOnTouchEnabled\(true\)/, 'MainActivity must enable Android 14+ touch frame-rate boost');
    assert.match(mainActivity, /DisplayManager\.DisplayListener/, 'MainActivity must observe display/refresh-rate changes');
    assert.match(mainActivity, /unregisterDisplayListener/, 'MainActivity must unregister DisplayListener in onDestroy');
    assert.match(mainActivity, /OVER_SCROLL_NEVER/, 'WebView must disable redundant glow overscroll compositing');
    assert.match(mainActivity, /LAYER_TYPE_HARDWARE/, 'WebView must retain hardware layer acceleration');
    assert.match(mainActivity, /RENDERER_PRIORITY_IMPORTANT/, 'WebView must retain important renderer priority');
});

test('v3.62.0 Rust WASM incremental time-sliced archive loader achieves 100% bit-identical parity across USDA, World & Global Barcodes', () => {
    const a = app();
    const res = a.run(`
        const enc = (str) => {
            const out = new Uint8Array(str.length);
            for (let i = 0; i < str.length; i++) out[i] = str.charCodeAt(i);
            return out;
        };

        const usdaBytes = enc(JSON.stringify({
            v: 1,
            t: ['Vegetable', 'Grain', 'Mixed Dish'],
            m: ['vitc', 'iron'],
            s: ['USDA Foundation', 'USDA SR Legacy'],
            d: [
                [321360, 'Tomatoes, grape, raw', 0, 0, 27, 0.8, 5.5, 0.6, 2.1, 0, 0, 0, 152, '1 cup (152 g)', [0, 27.2, 1, 0.3]],
                [168878, 'Rice, white, long-grain, regular, cooked', 1, 1, 130, 2.7, 28.2, 0.3, 0.4, 0.1, 0.1, 0, 158, '1 cup (158 g)', [1, 1.2]],
                [999001, "McDonald's Big Mac", 2, 1, 257, 12.2, 21.5, 13.6, 1.6, 4.1, 4.8, 0, 215, '1 burger (215 g)', []]
            ]
        }));
        const worldBytes = enc(JSON.stringify({
            v: 1,
            s: ['CoFID (UK)'],
            t: ['Grain', 'Dairy/Eggs'],
            r: ['European'],
            c: ['British'],
            m: ['calcium', 'iodine'],
            d: [
                ['cofid_1', 'Oats, rolled, raw', 0, 0, 375, 11.2, 60.4, 8.2, 9.0, 1.1, 1.5, 0, 40, '40 g', [0, 52, 1, 4.2], 0, 0],
                ['cofid_2', 'Milk, whole, pasteurised', 1, 0, 63, 3.4, 4.6, 3.6, 0, 4.6, 2.3, 1, 200, '200 ml', [0, 120, 1, 31], 0, 0]
            ]
        }));
        const gbBytes = enc(JSON.stringify({
            v: 1,
            t: ['Beverage', 'Dairy/Eggs'],
            r: ['European'],
            c: ['French'],
            b: ['', 'Nutella', 'Evian'],
            d: [
                ['03017620422003', 'Nutella Hazelnut Spread', 1, 1, 539, 6.3, 57.5, 30.9, 3.4, 56.3, 10.6, 42, 0, 15, '1 tbsp (15 g)', 0, 0],
                ['3068320115160', 'Evian Natural Spring Water', 2, 0, 0, 0, 0, 0, 0, 0, 0, 0.7, 1, 500, '500 ml', 0, 0]
            ]
        }));

        // Baseline synchronous loads
        const syncUsdaN = rustWasm.loadUsdaArchiveBytes(usdaBytes);
        const syncUsdaRes = JSON.stringify(rustWasm.searchUsdaArchive('rice', 5, ''));
        const syncWorldN = rustWasm.loadWorldArchiveBytes(worldBytes);
        const syncWorldRes = JSON.stringify(rustWasm.searchWorldArchive('oats', 5, 'British'));
        const syncGbN = rustWasm.loadGlobalBarcodesBytes(gbBytes);
        const syncGbHit = JSON.stringify(rustWasm.lookupGlobalBarcode(['3017620422003']));
        const syncGbSearch = JSON.stringify(rustWasm.searchGlobalBarcodes('nutella', 5, 'French'));

        // Incremental 1-row-per-step loads
        const runInc = (kind, bytes) => {
            const started = rustWasm.beginArchiveLoad(kind, bytes);
            let steps = 0;
            let status = 0;
            while (status === 0 && steps < 50) {
                status = rustWasm.stepArchiveLoad(kind, 1);
                steps++;
            }
            return { started, steps, status };
        };

        const inc0 = runInc(0, usdaBytes);
        const incUsdaRes = JSON.stringify(rustWasm.searchUsdaArchive('rice', 5, ''));
        const inc1 = runInc(1, worldBytes);
        const incWorldRes = JSON.stringify(rustWasm.searchWorldArchive('oats', 5, 'British'));
        const inc2 = runInc(2, gbBytes);
        const incGbHit = JSON.stringify(rustWasm.lookupGlobalBarcode(['3017620422003']));
        const incGbSearch = JSON.stringify(rustWasm.searchGlobalBarcodes('nutella', 5, 'French'));

        ({
            syncUsdaN, syncWorldN, syncGbN,
            inc0, inc1, inc2,
            usdaMatch: syncUsdaRes === incUsdaRes,
            worldMatch: syncWorldRes === incWorldRes,
            gbHitMatch: syncGbHit === incGbHit,
            gbSearchMatch: syncGbSearch === incGbSearch
        });
    `);

    assert.equal(res.syncUsdaN, 3);
    assert.equal(res.syncWorldN, 2);
    assert.equal(res.syncGbN, 2);
    assert.equal(res.inc0.started, 1);
    assert.equal(res.inc0.status, 3);
    assert.ok(res.inc0.steps >= 3, 'USDA 1-row chunking must yield intermediate slices');
    assert.equal(res.inc1.started, 1);
    assert.equal(res.inc1.status, 2);
    assert.ok(res.inc1.steps >= 2, 'World 1-row chunking must yield intermediate slices');
    assert.equal(res.inc2.started, 1);
    assert.equal(res.inc2.status, 2);
    assert.ok(res.inc2.steps >= 2, 'Global Barcodes 1-row chunking must yield intermediate slices');
    assert.equal(res.usdaMatch, true, 'Incremental USDA search output must be bit-identical to sync load');
    assert.equal(res.worldMatch, true, 'Incremental World search output must be bit-identical to sync load');
    assert.equal(res.gbHitMatch, true, 'Incremental Barcode lookup must be bit-identical to sync load');
    assert.equal(res.gbSearchMatch, true, 'Incremental Barcode search must be bit-identical to sync load');
});

test('v3.62.0 JS zero-FFI dedupeFoods fast-path matches Rust WASM dedupeFoods 100% identically', () => {
    const a = app();
    const res = a.run(`
        const sample = [
            { id: 'f1', name: 'White Rice (Cooked)', brand: '', calories: 130 },
            { id: 'f1', name: 'White Rice Duplicate ID', brand: '', calories: 130 },
            { id: 'f2', name: 'white   rice  (cooked) ', brand: '', calories: 130 },
            { id: 'f3', name: 'Greek Yogurt', brand: 'Fage', calories: 97 },
            { id: 'f4', name: 'Greek Yogurt', brand: 'Chobani', calories: 95 },
            { id: 'f5', name: 'greek yogurt', brand: 'FAGE', calories: 97 },
            { id: '', name: 'Plain Banana', brand: '', calories: 89 },
            { id: '', name: 'Plain   Banana', brand: '', calories: 89 },
            { id: 'f6', name: '', brand: '', calories: 0 }
        ];
        const jsOut = JSON.stringify(dedupeFoods(sample));
        // Compare against raw Rust wasm_dedupe_foods export directly
        const rawWasm = rustWasm.raw;
        const enc = new TextEncoder().encode(JSON.stringify(sample));
        const ptr = rawWasm.wasm_alloc(enc.length);
        new Uint8Array(rawWasm.memory.buffer, ptr, enc.length).set(enc);
        const rLen = rawWasm.wasm_dedupe_foods(ptr, enc.length);
        rawWasm.wasm_dealloc(ptr, enc.length);
        const rPtr = rawWasm.wasm_result_ptr();
        const wasmOut = new TextDecoder().decode(new Uint8Array(rawWasm.memory.buffer, rPtr, rLen));
        ({ jsOut, wasmOut, equal: jsOut === wasmOut, len: dedupeFoods(sample).length });
    `);
    assert.equal(res.equal, true, 'JS zero-FFI dedupeFoods() must match Rust wasm_dedupe_foods() identically');
    assert.equal(res.len, 6);
});

test('v3.62.0 CSS 120Hz GPU compositor invariants: zero :has(.entry), zero local scroll bg, GPU-only pill transitions', () => {
    const css = fs.readFileSync(path.join(ROOT, 'styles', 'app.css'), 'utf8');

    assert.equal(css.includes(':has(.entry)'), false, 'styles/app.css must use .has-entries class instead of :has(.entry) ancestor selectors');
    assert.equal(/background-attachment:\s*local/.test(css), false, 'styles/app.css must not use background-attachment: local on scroll containers');

    // Verify .nav-glass-pill uses GPU-only transform/opacity transition and no unregistered var(--glass-x) in transform
    const navPillMatch = css.match(/\.nav-glass-pill\s*\{[\s\S]*?\n\}/);
    assert.ok(navPillMatch, 'Must find .nav-glass-pill rule');
    assert.doesNotMatch(navPillMatch[0], /var\(--glass-/, '.nav-glass-pill transform must not depend on unregistered CSS variables');
    assert.doesNotMatch(navPillMatch[0], /transition:[^;]*(width|height|top|bottom|padding|box-shadow|background)/, '.nav-glass-pill must transition only GPU transform and opacity');

    // Verify .lg-seg-pill uses GPU-only transform/opacity transition and no unregistered var(--lgs-x) in transform
    const segPillMatch = css.match(/\.lg-seg-pill\s*\{[\s\S]*?\n\}/);
    assert.ok(segPillMatch, 'Must find .lg-seg-pill rule');
    assert.doesNotMatch(segPillMatch[0], /var\(--lgs-/, '.lg-seg-pill transform must not depend on unregistered CSS variables');
    assert.doesNotMatch(segPillMatch[0], /transition:[^;]*(width|height|top|bottom|padding|box-shadow|background)/, '.lg-seg-pill must transition only GPU transform and opacity');

    // Verify .nut-chart-card avoids mid-scroll content-visibility DisplayLock thrash
    assert.match(css, /\.nut-chart-card\s*\{[^}]*contain:\s*layout style paint/);
    // Verify .hidden animation pause rule does not use universal * wildcard
    assert.doesNotMatch(css, /\.hidden\s*\*\s*\{[^}]*animation-play-state:\s*paused/);
});

test('v3.62.0 runtime 120Hz contracts: time-sliced archive loader, fasting scroll-pause, .has-entries toggle, and tab memoization', () => {
    const usdaSrc = fs.readFileSync(path.join(ROOT, 'src', 'features', 'usda-offline.ts'), 'utf8');
    const worldSrc = fs.readFileSync(path.join(ROOT, 'src', 'features', 'world-offline.ts'), 'utf8');
    const settingsSrc = fs.readFileSync(path.join(ROOT, 'src', 'features', 'settings-app.ts'), 'utf8');
    const diarySrc = fs.readFileSync(path.join(ROOT, 'src', 'features', 'diary.ts'), 'utf8');
    const insightsSrc = fs.readFileSync(path.join(ROOT, 'src', 'features', 'coaching-insights.ts'), 'utf8');
    const progressSrc = fs.readFileSync(path.join(ROOT, 'src', 'features', 'progress-health.ts'), 'utf8');

    assert.match(usdaSrc, /function runChunkedArchiveBytesLoad\(/, 'usda-offline.ts must implement time-sliced Rust archive ingestion');
    assert.match(usdaSrc, /rustWasm\.stepArchiveLoad\(/, 'usda-offline.ts must step Rust archive ingestion in <= 4ms frames');
    assert.match(worldSrc, /runChunkedArchiveBytesLoad\(1,/, 'world-offline.ts must ingest World Nutrients via incremental Rust slicer');
    assert.match(worldSrc, /runChunkedArchiveBytesLoad\(2,/, 'world-offline.ts must ingest Global Barcodes via incremental Rust slicer');
    assert.match(settingsSrc, /const probeDisplayRefreshRate\s*=/, 'settings-app.ts must probe live display refresh rate (60/90/120/144Hz+)');
    assert.match(settingsSrc, /__mfWsScrollY/, 'switchTab must read passively tracked scrollY to avoid forced sync layout');
    assert.match(diarySrc, /classList\.toggle\('has-entries',\s*foods\.length > 0\)/, 'renderMealSlot must toggle .has-entries alongside .is-empty');
    assert.match(insightsSrc, /__mfLastScrollAt/, 'updateFastingTime must pause DOM writes during active scrolling');
    assert.match(insightsSrc, /lastDashboardTabSig/, 'renderDashboardTab must memoize on state signature');
    assert.match(progressSrc, /lastProgressTabSig/, 'renderProgressTab must memoize on state signature');

    // Runtime verification: tab memoization skips redundant renders and invalidates on state mutation
    const a = app();
    const memo = a.run(`
        appState.onboarded = true;
        appState.activeTab = 'dashboard';
        renderDashboardTab();
        const sig1 = lastDashboardTabSig;
        renderDashboardTab();
        const sig2 = lastDashboardTabSig;
        appState.targets.calories = (appState.targets.calories || 2000) + 150;
        renderDashboardTab();
        const sig3 = lastDashboardTabSig;

        appState.activeTab = 'progress';
        renderProgressTab();
        const psig1 = lastProgressTabSig;
        appState.weightHistory.push({ date: '2026-12-19', value: 74.2, unit: 'kg' });
        renderProgressTab();
        const psig2 = lastProgressTabSig;

        ({
            dashSame: sig1.length > 0 && sig1 === sig2,
            dashChanged: sig2 !== sig3,
            progChanged: psig1.length > 0 && psig1 !== psig2
        });
    `);
    assert.equal(memo.dashSame, true, 'Dashboard memo signature must remain stable when state is unchanged');
    assert.equal(memo.dashChanged, true, 'Dashboard memo signature must invalidate when target calories change');
    assert.equal(memo.progChanged, true, 'Progress memo signature must invalidate when weight history changes');
});
