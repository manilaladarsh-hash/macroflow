const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { app } = require('./harness.cjs');

const DENSE_SALMON = {
    id: 'test_dense_salmon',
    name: 'Wild Alaskan Salmon Fillet (Baked)',
    brand: 'USDA Foundation',
    servingSize: 170,
    servingUnit: 'g',
    calories: 354,
    protein: 43,
    carbs: 0,
    fats: 19,
    fiber: 0,
    sugar: 0,
    saturatedFat: 3.4,
    micros: {
        vita: 680,
        vitd: 8.5,
        vite: 5.8,
        vitk: 92,
        vitc: 55,
        thiamin: 0.45,
        riboflavin: 0.55,
        niacin: 13.0,
        pantothenic: 2.1,
        vitb6: 1.1,
        biotin: 8.5,
        folate: 185,
        vitb12: 4.2,
        calcium: 110,
        magnesium: 95,
        phosphorus: 440,
        potassium: 1280,
        sodium: 580,
        iron: 3.4,
        zinc: 3.1,
        copper: 0.42,
        manganese: 0.9,
        selenium: 52,
        iodine: 52,
        chromium: 16,
        molybdenum: 12
    }
};

function attachDomTracking(a) {
    const panel = a.document.getElementById('label-micros-panel');
    let htmlBuf = '';
    Object.defineProperty(panel, 'innerHTML', {
        get() {
            return htmlBuf;
        },
        set(v) {
            htmlBuf = String(v);
            if (htmlBuf === '') panel.children.length = 0;
        },
        configurable: true
    });
    const toggle = a.document.getElementById('label-micros-toggle');
    const attrs = new Map();
    toggle.setAttribute = (k, v) => attrs.set(k, String(v));
    toggle.getAttribute = (k) => (attrs.has(k) ? attrs.get(k) : null);
    return { panel, toggle };
}

test('logged food sheet defaults to top-4 key nutrients with 1-tap expand and collapse', () => {
    const a = app();
    const { panel, toggle } = attachDomTracking(a);
    a.run(`logFood(${JSON.stringify(DENSE_SALMON)}, 'dinner');`);
    const entry = JSON.parse(JSON.stringify(a.run('appState.dailyLogs[appState.currentDate].meals.dinner[0]')));

    a.run(`openNutritionLabel(${JSON.stringify(entry)}, { date: appState.currentDate, meal: 'dinner', id: ${JSON.stringify(entry.id)} });`);

    const heading = a.document.getElementById('label-micros-heading');
    const count = a.document.getElementById('label-micros-count');
    const toggleText = a.document.getElementById('label-micros-toggle-text');

    assert.equal(panel.children.length, 4, 'Collapsed sheet should show exactly 4 key nutrients');
    assert.equal(heading.innerText, 'Key nutrients');
    assert.equal(count.innerText, '26 tracked');
    assert.equal(toggle.classList.contains('hidden'), false);
    assert.equal(toggle.getAttribute('aria-expanded'), 'false');
    assert.equal(toggle.classList.contains('is-expanded'), false);
    assert.equal(toggleText.innerText, 'Show all 26 vitamins & minerals');

    // Sodium is 580mg (~25% of 2300mg target, >= 15% threshold) -> must be surfaced in Key nutrients!
    const collapsedNames = panel.children.map((c) => c.innerHTML);
    assert.ok(collapsedNames.some((html) => html.includes('Sodium')), 'Notable sodium (>=15% DV) should be surfaced in top 4 key nutrients');

    // Expand via 1-tap toggle
    a.run('toggleLabelMicros()');
    assert.equal(panel.children.length, 26, 'Expanded sheet should show all 26 tracked nutrients');
    assert.equal(heading.innerText, 'Vitamins & minerals');
    assert.equal(toggle.getAttribute('aria-expanded'), 'true');
    assert.equal(toggle.classList.contains('is-expanded'), true);
    assert.equal(toggleText.innerText, 'Show key nutrients only');
    assert.ok(panel.children[0].innerHTML.includes('Vitamin A'), 'Expanded list preserves canonical nutrient order');

    // Live portion edit while expanded preserves expanded state & rescales values
    a.document.getElementById('label-portion-amount').value = '340';
    a.run('previewDiaryPortion()');
    assert.equal(panel.children.length, 26, 'Portion preview must preserve expanded state');
    assert.equal(a.document.getElementById('label-calories').innerText, 708);
    assert.ok(panel.children[0].innerHTML.includes('1360.0'), 'Expanded micronutrients rescale live with portion');

    // Collapse back to 4 key nutrients
    a.run('toggleLabelMicros()');
    assert.equal(panel.children.length, 4);
    assert.equal(heading.innerText, 'Key nutrients');
    assert.equal(toggle.getAttribute('aria-expanded'), 'false');
    assert.equal(toggleText.innerText, 'Show all 26 vitamins & minerals');

    // Expand, close, and re-open -> resets to collapsed cleanly
    a.run('toggleLabelMicros()');
    assert.equal(panel.children.length, 26);
    a.run('closeNutritionFactsModal()');
    a.run(`openNutritionLabel(${JSON.stringify(entry)}, { date: appState.currentDate, meal: 'dinner', id: ${JSON.stringify(entry.id)} });`);
    assert.equal(panel.children.length, 4, 'Re-opening modal must reset to collapsed key nutrients');
    assert.equal(toggle.getAttribute('aria-expanded'), 'false');
});

test('logged food sheet handles Strict-CSP handler dispatch and sparse/empty micronutrient foods', () => {
    const a = app();
    const { panel, toggle } = attachDomTracking(a);

    // 1. Strict-CSP dispatch for toggleLabelMicros()
    a.run(`openNutritionLabel(${JSON.stringify(DENSE_SALMON)}, null);`);
    assert.equal(a.document.getElementById('label-portion-controls').classList.contains('hidden'), true);
    assert.equal(a.document.getElementById('label-entry-actions').classList.contains('hidden'), true);
    assert.equal(panel.children.length, 4);

    a.run(`runCspSafeHandler('toggleLabelMicros()', {}, document.getElementById('label-micros-toggle'))`);
    assert.equal(panel.children.length, 26, 'Strict-CSP toggleLabelMicros() must expand');
    assert.equal(toggle.getAttribute('aria-expanded'), 'true');

    a.run(`runCspSafeHandler('toggleLabelMicros()', {}, document.getElementById('label-micros-toggle'))`);
    assert.equal(panel.children.length, 4, 'Strict-CSP toggleLabelMicros() must collapse');
    assert.equal(toggle.getAttribute('aria-expanded'), 'false');

    // 2. Sparse food (<= 4 micros) shows all directly and hides expand toggle
    const sparse = {
        id: 'sparse_1',
        name: 'Salted Almonds',
        servingSize: 30,
        servingUnit: 'g',
        calories: 175,
        protein: 6,
        carbs: 6,
        fats: 15,
        micros: { sodium: 120, iron: 1.1 }
    };
    a.run(`openNutritionLabel(${JSON.stringify(sparse)}, null);`);
    assert.equal(panel.children.length, 2);
    assert.equal(a.document.getElementById('label-micros-heading').innerText, 'Vitamins & minerals');
    assert.equal(toggle.classList.contains('hidden'), true);

    // 3. Zero-micro food shows clean empty state and hides expand toggle
    const quick = {
        id: 'quick_1',
        name: 'Quick Calories',
        servingSize: 1,
        servingUnit: 'serving',
        calories: 300,
        protein: 25,
        carbs: 30,
        fats: 8
    };
    a.run(`openNutritionLabel(${JSON.stringify(quick)}, null);`);
    assert.equal(toggle.classList.contains('hidden'), true);
    assert.equal(a.document.getElementById('label-micros-count').innerText, '');
    assert.match(panel.children[0].innerText, /No vitamin or mineral data/i);
});

test('CSS enforces viewport-safe sheet containment, sticky 3-zone flex layout, and zero horizontal mobile blowout', () => {
    const css = fs.readFileSync(path.join(__dirname, '..', 'styles', 'app.css'), 'utf8');
    assert.match(css, /max-height:\s*min\(90%,\s*90dvh\);/);
    assert.match(css, /\.sheet\.sheet-flex\s*\{[\s\S]*display:\s*flex;[\s\S]*flex-direction:\s*column;[\s\S]*overflow:\s*hidden;/);
    assert.match(css, /\.sheet-scroll-body\s*\{[\s\S]*min-height:\s*0;[\s\S]*overflow-y:\s*auto;/);
    assert.match(css, /\.sheet-sticky-top\s*\{[\s\S]*flex-shrink:\s*0;/);
    assert.match(css, /\.sheet-sticky-bottom\s*\{[\s\S]*flex-shrink:\s*0;/);
    assert.match(css, /html:not\(\.is-native-app\)\s+\.overlay\s+\.sheet[\s\S]*max-height:\s*calc\(100%\s*-\s*28px\)\s*!important;/);
    assert.match(css, /html\s*\{[\s\S]*overflow-x:\s*clip;/);
    assert.match(css, /body\s*\{[\s\S]*overflow-x:\s*clip;/);
    assert.match(css, /\.chip\.gap-food-btn\s*\{[\s\S]*max-width:\s*100%;[\s\S]*white-space:\s*normal;/);
});

test('v3.23.0: Mobile shell locks viewport scale, pins bottom nav inside fixed #mf-root, and eliminates Nutrition horizontal blowout', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    const css = fs.readFileSync(path.join(__dirname, '..', 'styles', 'app.css'), 'utf8');
    const mainActivity = fs.readFileSync(
        path.join(__dirname, '..', 'android', 'app', 'src', 'main', 'java', 'com', 'macroflow', 'nutrition', 'MainActivity.java'),
        'utf8'
    );

    assert.match(html, /name="viewport"[^>]*maximum-scale=1\.0[^>]*user-scalable=no/);
    assert.match(html, /id="insights-range-seg"/);

    assert.match(css, /-webkit-text-size-adjust:\s*100%/);
    assert.match(css, /html\.is-native-app #mf-root\s*\{[\s\S]*position:\s*fixed\s*!important;[\s\S]*overflow:\s*hidden\s*!important;/);
    assert.match(css, /@media \(max-width:\s*459\.98px\)\s*\{[\s\S]*#mf-root\s*\{[\s\S]*position:\s*fixed\s*!important;/);
    assert.match(css, /#ins-averages-card \.averages-table\s*\{[\s\S]*table-layout:\s*fixed\s*!important;/);
    assert.match(css, /\.bottom-nav \.inner\s*\{[\s\S]*minmax\(0,\s*1fr\)/);

    assert.match(mainActivity, /setSupportZoom\(false\)/);
    assert.match(mainActivity, /setTextZoom\(100\)/);

    const a = app();
    const wsStub = { scrollTop: 360, scrollLeft: 42 };
    a.document.querySelector = sel => (sel === '.app-workspace' ? wsStub : null);
    a.run("switchTab('dashboard');");
    assert.equal(wsStub.scrollTop, 0, 'switchTab(dashboard) must reset .app-workspace scrollTop to 0');
    assert.equal(wsStub.scrollLeft, 0, 'switchTab(dashboard) must reset .app-workspace scrollLeft to 0');
});

