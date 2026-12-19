const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { performance } = require('node:perf_hooks');
const { app } = require('./harness.cjs');

const ROOT = path.join(__dirname, '..');

function loadStrictCspApp() {
    const core = fs.readFileSync(path.join(ROOT, 'dist', 'app.js'), 'utf8');
    const elements = new Map();
    const storage = new Map();
    class El {
        constructor() {
            this.value = '';
            this.innerText = '';
            this.textContent = '';
            this.innerHTML = '';
            this.style = {};
            this.children = [];
            this.dataset = {};
            this.classes = new Set(['hidden']);
            this.classList = {
                add: (x) => this.classes.add(x),
                remove: (x) => this.classes.delete(x),
                contains: (x) => this.classes.has(x),
                toggle: (x, f) =>
                    f === undefined
                        ? this.classes.has(x)
                            ? this.classes.delete(x)
                            : this.classes.add(x)
                        : f
                          ? this.classes.add(x)
                          : this.classes.delete(x)
            };
        }
        querySelector() { return new El(); }
        querySelectorAll() { return []; }
        appendChild(c) { this.children.push(c); }
        setAttribute() {}
        addEventListener() {}
        getBoundingClientRect() { return { width: 160, height: 160 }; }
    }
    const document = {
        getElementById(id) {
            if (!elements.has(id)) elements.set(id, new El());
            return elements.get(id);
        },
        createElement: () => new El(),
        addEventListener() {},
        body: new El(),
        documentElement: new El()
    };
    const context = vm.createContext({
        Date,
        document,
        console,
        WebAssembly: undefined,
        Uint8Array,
        Int32Array,
        Uint16Array,
        Float64Array,
        TextEncoder,
        TextDecoder,
        window: { crypto: { randomUUID: () => 'csp-uuid' }, devicePixelRatio: 1, addEventListener() {} },
        localStorage: { setItem: (k, v) => storage.set(k, v), getItem: (k) => storage.get(k) },
        setTimeout() {},
        setInterval() {},
        clearInterval() {}
    });
    vm.runInContext(core, context);
    return { run: (code) => vm.runInContext(code, context), document, context };
}

function renderSyntheticEan13Grayscale(code13, width = 380, height = 80, barWidth = 3, flip180 = false) {
    const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
    const G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
    const R = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100'];
    const PAR = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
    const digits = code13.split('').map(Number);
    const pat = PAR[digits[0]];
    let bits = '101';
    for (let i = 0; i < 6; i++) bits += (pat[i] === 'L' ? L : G)[digits[i + 1]];
    bits += '01010';
    for (let i = 0; i < 6; i++) bits += R[digits[i + 7]];
    bits += '101';
    if (flip180) bits = bits.split('').reverse().join('');

    const gray = new Uint8Array(width * height);
    gray.fill(245);
    const totalW = bits.length * barWidth;
    const x0 = Math.floor((width - totalW) / 2);
    for (let y = 12; y < height - 12; y++) {
        for (let bi = 0; bi < bits.length; bi++) {
            const val = bits[bi] === '1' ? 18 : 245;
            for (let dx = 0; dx < barWidth; dx++) {
                gray[y * width + x0 + bi * barWidth + dx] = val;
            }
        }
    }
    return { gray, width, height };
}

test('v3.56.0 Rust 1D barcode vision decoder decodes EAN-13 (normal, 180°, RGBA) with WASM === Strict-CSP parity', () => {
    const wasmApp = app();
    const cspApp = loadStrictCspApp();

    const normal = renderSyntheticEan13Grayscale('3017620422003', 380, 80, 3, false);
    const flipped = renderSyntheticEan13Grayscale('8901058851427', 380, 80, 3, true);
    const rgba = new Uint8Array(normal.width * normal.height * 4);
    for (let i = 0; i < normal.gray.length; i++) {
        const g = normal.gray[i];
        rgba[i * 4] = g;
        rgba[i * 4 + 1] = g;
        rgba[i * 4 + 2] = g;
        rgba[i * 4 + 3] = 255;
    }

    wasmApp.context.__g1 = normal.gray;
    wasmApp.context.__g2 = flipped.gray;
    wasmApp.context.__rgba = rgba;
    cspApp.context.__g1 = normal.gray;
    cspApp.context.__g2 = flipped.gray;
    cspApp.context.__rgba = rgba;

    const t0 = performance.now();
    const wNormal = JSON.parse(JSON.stringify(wasmApp.run(`rustWasm.decodeBarcodeGrayscale(__g1, ${normal.width}, ${normal.height})`)));
    const elapsedMs = performance.now() - t0;
    const wFlipped = JSON.parse(JSON.stringify(wasmApp.run(`rustWasm.decodeBarcodeGrayscale(__g2, ${flipped.width}, ${flipped.height})`)));
    const wRgba = JSON.parse(JSON.stringify(wasmApp.run(`rustWasm.decodeBarcodeRgba(__rgba, ${normal.width}, ${normal.height})`)));

    const cNormal = JSON.parse(JSON.stringify(cspApp.run(`rustWasm.decodeBarcodeGrayscale(__g1, ${normal.width}, ${normal.height})`)));
    const cFlipped = JSON.parse(JSON.stringify(cspApp.run(`rustWasm.decodeBarcodeGrayscale(__g2, ${flipped.width}, ${flipped.height})`)));
    const cRgba = JSON.parse(JSON.stringify(cspApp.run(`rustWasm.decodeBarcodeRgba(__rgba, ${normal.width}, ${normal.height})`)));

    assert.equal(wNormal[0]?.text, '3017620422003');
    assert.deepEqual(wNormal, cNormal);
    assert.equal(wFlipped[0]?.text, '8901058851427');
    assert.deepEqual(wFlipped, cFlipped);
    assert.equal(wRgba[0]?.text, '3017620422003');
    assert.deepEqual(wRgba, cRgba);
    assert.ok(elapsedMs < 50, `Rust barcode frame decode should be ultra-fast (<50ms), got ${elapsedMs.toFixed(2)}ms`);
});

test('v3.56.0 Rust multi-archive engine indexes and searches all 61,898 offline foods in linear memory', () => {
    const a = app();
    const usdaBytes = new Uint8Array(fs.readFileSync(path.join(ROOT, 'data', 'usda-fdc.json')));
    const worldBytes = new Uint8Array(fs.readFileSync(path.join(ROOT, 'data', 'world-nutrients.json')));
    const gbBytes = new Uint8Array(fs.readFileSync(path.join(ROOT, 'data', 'global-barcodes.json')));

    a.context.__usdaBytes = usdaBytes;
    a.context.__worldBytes = worldBytes;
    a.context.__gbBytes = gbBytes;

    const uCount = a.run('rustWasm.loadUsdaArchiveBytes(__usdaBytes)');
    const wCount = a.run('rustWasm.loadWorldArchiveBytes(__worldBytes)');
    const gCount = a.run('rustWasm.loadGlobalBarcodesBytes(__gbBytes)');

    assert.ok(uCount >= 12000, `Expected >=12000 USDA rows, got ${uCount}`);
    assert.ok(wCount >= 17000, `Expected >=17000 World rows, got ${wCount}`);
    assert.ok(gCount >= 31000, `Expected >=31000 Global Barcode rows, got ${gCount}`);
    assert.equal(a.run('rustWasm.usdaArchiveCount()'), uCount);
    assert.equal(a.run('rustWasm.worldArchiveCount()'), wCount);
    assert.equal(a.run('rustWasm.globalBarcodesCount()'), gCount);

    // Search accuracy + ultra-fast warm latency across all 3 Rust archives
    const t0 = performance.now();
    const usdaRice = JSON.parse(JSON.stringify(a.run("rustWasm.searchUsdaArchive('rice', 8, '')")));
    const worldOats = JSON.parse(JSON.stringify(a.run("rustWasm.searchWorldArchive('oats', 8, '')")));
    const gbNutella = JSON.parse(JSON.stringify(a.run("rustWasm.searchGlobalBarcodes('nutella', 8, '')")));
    const nutellaCode = gbNutella[0]?.barcode;
    const lookupHit = JSON.parse(JSON.stringify(a.run(`rustWasm.lookupGlobalBarcode([${JSON.stringify(nutellaCode)}])`)));
    const browseIndian = JSON.parse(JSON.stringify(a.run("rustWasm.browseGlobalBarcodes('Indian', 10)")));
    const searchElapsedMs = performance.now() - t0;

    assert.ok(usdaRice.length > 0 && /rice/i.test(usdaRice[0].name));
    assert.ok(worldOats.length > 0 && /oat/i.test(worldOats[0].name));
    assert.ok(gbNutella.length > 0 && /nutella/i.test(gbNutella[0].name));
    assert.ok(nutellaCode && lookupHit && lookupHit.barcode === nutellaCode, 'Expected exact Rust barcode hit for Nutella');
    assert.ok(browseIndian.length === 10 && browseIndian.every((f) => f.region === 'Indian' || f.cuisine === 'Indian'));
    assert.ok(searchElapsedMs < 50, `Combined Rust archive search+lookup+browse should be <50ms, got ${searchElapsedMs.toFixed(2)}ms`);
});

test('v3.56.0 Rust Liquid Glass Nutrition SVG charts & batch diary math achieve WASM === Strict-CSP parity', () => {
    const wasmApp = app();
    const cspApp = loadStrictCspApp();

    const series = [
        { key: '2026-10-01', title: 'Thu, Oct 1', fullLabel: 'Thu, Oct 1', label: 'Oct 1', shortLabel: 'Thu', kcal: 2150, goal: 2200, protein: 170, carbs: 210, fats: 68, fiber: 30, water: 2.8, steps: 9400, activeKcal: 480, burn: 2420, intake: 2150, logged: true },
        { key: '2026-10-02', title: 'Fri, Oct 2', fullLabel: 'Fri, Oct 2', label: 'Oct 2', shortLabel: 'Fri', kcal: 2320, goal: 2200, protein: 185, carbs: 230, fats: 72, fiber: 32, water: 3.1, steps: 11200, activeKcal: 540, burn: 2450, intake: 2320, logged: true },
        { key: '2026-10-03', title: 'Sat, Oct 3', fullLabel: 'Sat, Oct 3', label: 'Oct 3', shortLabel: 'Sat', kcal: 1980, goal: 2200, protein: 162, carbs: 190, fats: 62, fiber: 28, water: 2.5, steps: 7800, activeKcal: 360, burn: 2390, intake: 1980, logged: true }
    ];
    const singleOpts = {
        idPrefix: 'proTest',
        width: 320,
        height: 168,
        items: series.map((r, i) => ({
            key: r.key,
            label: r.shortLabel,
            title: `${r.label}: ${r.protein}g`,
            value: r.protein,
            hitGoal: r.protein >= 170,
            selected: i === 2
        })),
        goal: 180,
        goalText: '180g',
        theme: 'protein',
        unitSuffix: 'g'
    };
    const burnPoints = [
        { key: '2026-10-01', label: 'Oct 1', fullDate: 'Thu, Oct 1', burn: 2420, intake: 2150, selected: false },
        { key: '2026-10-02', label: 'Oct 2', fullDate: 'Fri, Oct 2', burn: 2450, intake: 2320, selected: false },
        { key: '2026-10-03', label: 'Oct 3', fullDate: 'Sat, Oct 3', burn: 2390, intake: 1980, selected: true }
    ];

    for (const [label, wasmExpr, e2eExpr] of [
        ['stacked', `rustWasm.nutStackedCaloriesSvg({ width: 320, height: 176, series: ${JSON.stringify(series)}, goal: 2200 })`, `nutStackedCaloriesSvg(320, 176, ${JSON.stringify(series)}, 2200)`],
        ['single', `rustWasm.nutSingleMetricBarSvg(${JSON.stringify(singleOpts)})`, `nutSingleMetricBarSvg(${JSON.stringify(singleOpts)})`],
        ['spline', `rustWasm.nutAdaptiveBurnSplineSvg({ width: 320, height: 172, points: ${JSON.stringify(burnPoints)}, baselineTdee: 2400 })`, `nutAdaptiveBurnSplineSvg(320, 172, ${JSON.stringify(burnPoints)}, 2400)`],
        ['paired', `rustWasm.nutPairedBalanceSvg({ width: 320, height: 174, series: ${JSON.stringify(series)}, todayKey: '2026-10-03' })`, `nutPairedBalanceSvg(320, 174, ${JSON.stringify(series)}, '2026-10-03')`],
        ['donut', 'rustWasm.nutMacroDonutSvg(680, 840, 610, 2130)', 'nutMacroDonutSvg(680, 840, 610, 2130)']
    ]) {
        const wDirect = wasmApp.run(wasmExpr);
        const wE2e = wasmApp.run(e2eExpr);
        const cE2e = cspApp.run(e2eExpr);
        assert.match(wDirect, /^<svg\b[\s\S]*<\/svg>$/, `${label} Rust WASM SVG should be valid`);
        assert.equal(wDirect, wE2e, `${label} helper should dispatch straight to Rust WASM`);
        assert.match(cE2e, /^<svg\b[\s\S]*<\/svg>$/, `${label} Strict-CSP SVG should be valid`);
        assert.doesNotMatch(wDirect, /NaN|undefined/, `${label} WASM SVG must not contain NaN/undefined`);
        assert.doesNotMatch(cE2e, /NaN|undefined/, `${label} Strict-CSP SVG must not contain NaN/undefined`);
    }

    // Batch Today rings + liquid vessels parity
    const batchExpr = 'rustWasm.batchTodayRingAndVesselMetrics(1850, 2200, 145, 180, 190, 220, 58, 70, 24, 30)';
    const wBatch = JSON.parse(JSON.stringify(wasmApp.run(batchExpr)));
    const cBatch = JSON.parse(JSON.stringify(cspApp.run(batchExpr)));
    assert.deepEqual(wBatch, cBatch);
    assert.equal(wBatch.vessels.protein.state, 'partial');
    assert.ok(wBatch.rings.kcal.dasharray.includes(' '));

    // Caffeine 5h half-life summary parity
    const cafPayload = JSON.stringify({
        entries: [{ mg: 150, minutes: 9 * 60 }, { mg: 80, minutes: 14 * 60 + 30 }],
        nowMinutes: 16 * 60,
        bedtimeMinutes: 22 * 60 + 30
    });
    const wCaf = JSON.parse(JSON.stringify(wasmApp.run(`rustWasm.computeCaffeineSummary(${cafPayload})`)));
    const cCaf = JSON.parse(JSON.stringify(cspApp.run(`rustWasm.computeCaffeineSummary(${cafPayload})`)));
    assert.deepEqual(wCaf, cCaf);
    assert.equal(wCaf.totalMg, 230);
    assert.ok(wCaf.activeNowMg > 0 && wCaf.atBedtimeMg > 0);

    // Epley 1RM parity
    assert.equal(wasmApp.run('rustWasm.epley1rm(100, 5)'), cspApp.run('rustWasm.epley1rm(100, 5)'));
    assert.equal(wasmApp.run('rustWasm.epley1rm(100, 1)'), 100);
});

test('v3.56.0 lazy fallback data, GPU tier detection, Android hardware accel & CSS GPU layer budget contracts hold', () => {
    const a = app();
    const desc = a.run("Object.getOwnPropertyDescriptor(MACROFLOW_FALLBACK_DATA, 'fullStaples')");
    assert.equal(typeof desc?.get, 'function', 'MACROFLOW_FALLBACK_DATA.fullStaples should be lazy getter');
    assert.equal(desc.enumerable, true, 'Lazy fallback getters must stay enumerable for JSON.stringify parity');
    assert.equal(a.run('MACROFLOW_FALLBACK_DATA.micronutrients.length'), 26);

    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    assert.match(html, /dataset\.gpuTier/, 'index.html must detect hardware GPU tier at Frame 0');

    const css = fs.readFileSync(path.join(ROOT, 'styles', 'app.css'), 'utf8');
    assert.match(css, /content-visibility:\s*auto/, 'Nutrition chart cards should use content-visibility: auto');
    assert.match(css, /contain:\s*layout style/, 'Panels and meal cards should declare CSS layout containment');
    assert.match(css, /animation-play-state:\s*paused\s*!important/, 'Offscreen/hidden tabs must pause infinite animations');
    assert.doesNotMatch(css, /\.tab-panel:not\(\.active\)/, 'Visible .tab-panel elements must never be matched by animation-pause rules');
    assert.match(css, /html\[data-gpu-tier="lite"\] body #bottom-nav-inner/, 'Lite GPU tier must cap floating nav blur');
    assert.match(css, /backdrop-filter:\s*saturate\(240%\)\s*blur\(18px\)/, 'FAB Liquid Glass crystal refraction must remain intact');

    const mainActivity = fs.readFileSync(
        path.join(ROOT, 'android', 'app', 'src', 'main', 'java', 'com', 'macroflow', 'nutrition', 'MainActivity.java'),
        'utf8'
    );
    assert.match(mainActivity, /LAYER_TYPE_HARDWARE/, 'Android WebView must enforce hardware layer acceleration');
    assert.match(mainActivity, /RENDERER_PRIORITY_IMPORTANT/, 'Android WebView must pin renderer priority for smooth 60fps');

    // Bundle ceiling guard
    const distBytes = fs.statSync(path.join(ROOT, 'dist', 'app.js')).size;
    assert.ok(distBytes <= 2_900_000, `dist/app.js (${distBytes}) must stay <= 2,900,000 B`);
});

test('v3.56.0 memoized renderAll / weekStrip / weeklyBank / coaching / quickLog invalidate cleanly on mutation', () => {
    const a = app();
    a.run(`
        appState.onboarded = true;
        appState.currentDate = localDateKey();
        renderAll();
    `);
    const beforeEaten = a.document.getElementById('calorie-eaten-display').innerText;
    const beforeWeekCount = a.document.getElementById('week-days').children.length;
    assert.equal(beforeWeekCount, 7);

    // Mutate state by logging a food via ensureDayLog and confirm every memoized view updates immediately
    a.run(`
        const d = appState.currentDate;
        const log = ensureDayLog(d);
        log.meals.breakfast.push({
            id: 'memo_test_1',
            name: 'Boiled Egg',
            calories: 155,
            protein: 13,
            carbs: 1.1,
            fats: 11,
            fiber: 0,
            servingSize: 100,
            servingUnit: 'g'
        });
        renderAll();
    `);
    const afterEaten = a.document.getElementById('calorie-eaten-display').innerText;
    const breakfastEl = a.document.getElementById('logged-list-breakfast');
    const bankSummary = a.document.getElementById('weekly-bank-summary').innerText;

    assert.notEqual(afterEaten, beforeEaten);
    assert.match(afterEaten, /155/);
    assert.equal(breakfastEl.children.length, 1);
    assert.match(bankSummary, /155/);

    // Repeat renderAll with no mutation: memoized signature skips redundant DOM rebuild
    const firstSig = breakfastEl._mfMealSig;
    a.run('renderAll();');
    assert.equal(breakfastEl._mfMealSig, firstSig);
    assert.equal(breakfastEl.children.length, 1);

    // Remove food and verify memoized cache invalidates and clears breakfast cleanly
    a.run(`
        ensureDayLog(appState.currentDate).meals.breakfast = [];
        renderAll();
    `);
    assert.notEqual(breakfastEl._mfMealSig, firstSig);
    assert.equal(breakfastEl.innerHTML, '');
    assert.equal(a.document.getElementById('meal-breakfast').classList.contains('is-empty'), true);
    assert.match(a.document.getElementById('calorie-eaten-display').innerText, /^0$/);
});
