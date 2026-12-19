const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { app } = require('./harness.cjs');

const ROOT = path.resolve(__dirname, '..');

test('v3.57.0 UX: Welcome modal gives Goal full width & 1-tap starter quick-fill unlocks Save & start', () => {
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    // Welcome Goal select sits in its own top-level .field (not inside a 2-col grid)
    const welcomeStart = html.indexOf('id="modal-welcome"');
    const welcomeEnd = html.indexOf('id="modal-log"');
    const welcomeSlice = html.slice(welcomeStart, welcomeEnd);
    assert.match(welcomeSlice, /<div class="field"><label for="welcome-goal">Goal<\/label>/);

    const a = app();
    a.run('applyInitialUI(); openWelcome(); renderWelcomePreview();');
    assert.equal(a.document.getElementById('welcome-apply').disabled, true);
    assert.ok(
        a.document.getElementById('welcome-result').innerHTML.includes('welcome-starter-btn'),
        'Empty Welcome state should render 1-tap starter quick-fill button'
    );

    // Clicking starter quick-fill populates metric defaults and unlocks Save & start
    a.run('fillWelcomeDefaults();');
    assert.equal(a.document.getElementById('welcome-age').value, '30');
    assert.equal(a.document.getElementById('welcome-height-cm').value, '175');
    assert.equal(a.document.getElementById('welcome-weight-kg').value, '75');
    assert.equal(a.document.getElementById('welcome-apply').disabled, false);
    assert.match(a.document.getElementById('welcome-result').innerHTML, /kcal/);

    // US units mode starter fill
    const b = app();
    b.run('applyInitialUI(); openWelcome(); setWelcomeUnits("us"); renderWelcomePreview(); fillWelcomeDefaults();');
    assert.equal(b.document.getElementById('welcome-height-ft').value, '5');
    assert.equal(b.document.getElementById('welcome-height-in').value, '9');
    assert.equal(b.document.getElementById('welcome-weight-lb').value, '165');
    assert.equal(b.document.getElementById('welcome-apply').disabled, false);
});

test('v3.57.0 UX: Interactive Today macro vessels jump to targeted Food Search with live budget pill & macro hint', () => {
    const a = app();
    a.run(`
        appState.targets.calories = 2200;
        appState.targets.protein = 180;
        appState.targets.carbs = 220;
        appState.targets.fats = 70;
        appState.targets.fiber = 32;
        appState.dailyLogs[appState.currentDate] = {
            meals: {
                breakfast: [{ id: 'f1', name: 'Oats', calories: 400, protein: 20, carbs: 60, fats: 8, fiber: 8, servingSize: 100, servingUnit: 'g' }],
                lunch: [], dinner: [], snacks: []
            },
            water: 0
        };
        renderAll();
    `);

    // Meal card shows calories + compact inline P/C/F breakdown
    const bCal = a.document.getElementById('badge-breakfast-cal');
    assert.match(bCal.innerHTML, /400 kcal/);
    assert.match(bCal.innerHTML, /20P · 60C · 8F/);

    // Tap Protein vessel -> opens Food Search with high_protein filter, live budget pill, and macro hint banner
    a.run('openMacroHelperSearch("protein");');
    assert.equal(a.document.getElementById('modal-food-search').classList.contains('hidden'), false);
    assert.equal(a.run('activeSearchDensityFilter'), 'high_protein');
    assert.match(a.document.getElementById('search-budget-pill').innerText, /1,800 left/);
    assert.equal(a.document.getElementById('search-macro-hint').classList.contains('hidden'), false);
    assert.match(a.document.getElementById('search-macro-hint').innerHTML, /160g left/);

    // Clear macro hint resets filter back to all & hides banner
    a.run('clearSearchMacroHint();');
    assert.equal(a.document.getElementById('search-macro-hint').classList.contains('hidden'), true);
    assert.equal(a.run('activeSearchDensityFilter'), 'all');

    // Tap Fiber vessel -> opens Food Search with high_fiber filter
    a.run('openMacroHelperSearch("fiber");');
    assert.equal(a.run('activeSearchDensityFilter'), 'high_fiber');
    assert.match(a.document.getElementById('search-macro-hint').innerHTML, /24g left/);

    // Carbs toggle onclick stops propagation so it toggles Total/Net without triggering openMacroHelperSearch
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    assert.match(html, /id="carb-mode-toggle"[^>]*onclick="event\.stopPropagation\(\); toggleCarbDisplayMode\(\)"/);
    assert.match(html, /placeholder="Search 63,000\+ Indian &amp; world foods/);
});

test('v3.57.0 UX: Food Review renders live Day Impact bar with remaining calories & protein projection', () => {
    const a = app();
    a.run(`
        appState.targets.calories = 2000;
        appState.targets.protein = 150;
        appState.dailyLogs[appState.currentDate] = {
            meals: {
                breakfast: [{ id: 'b1', name: 'Eggs', calories: 500, protein: 35, carbs: 10, fats: 30, servingSize: 3, servingUnit: 'egg' }],
                lunch: [], dinner: [], snacks: []
            },
            water: 0
        };
        renderAll();
        openFoodReview({
            id: 'chicken',
            name: 'Chicken Breast',
            calories: 330,
            protein: 62,
            carbs: 0,
            fats: 7,
            fiber: 0,
            servingSize: 200,
            servingUnit: 'g'
        }, { meal: 'lunch' });
    `);

    const impactEl = a.document.getElementById('review-day-impact');
    assert.equal(impactEl.classList.contains('hidden'), false);
    assert.match(impactEl.innerHTML, /830/);
    assert.match(impactEl.innerHTML, /2,000 kcal/);
    assert.match(impactEl.innerHTML, /1,170 left/);
    assert.match(impactEl.innerHTML, /P 97\/150g/);
});

test('v3.57.0 UX: Quick Add supports meal switching, 1-tap calorie presets & 4P+4C+9F auto-calc assist', () => {
    const a = app();
    a.run(`
        appState.targets.calories = 2200;
        appState.dailyLogs[appState.currentDate] = { meals: { breakfast: [], lunch: [], dinner: [], snacks: [] }, water: 0 };
        renderAll();
        openQuickLogModal('breakfast');
    `);
    assert.equal(a.document.getElementById('quick-log-btn-label').innerText, 'Log to Breakfast');

    // Switch meal to dinner
    a.run('setQuickAddMeal("dinner");');
    assert.equal(a.document.getElementById('quick-log-btn-label').innerText, 'Log to Dinner');

    // Tap +200 then +100 preset -> 300 kcal
    a.run('addQuickLogCalories(200); addQuickLogCalories(100);');
    assert.equal(a.document.getElementById('quick-log-calories').value, '300');

    // Enter P=30, C=40, F=10 -> 4*30 + 4*40 + 9*10 = 370 kcal auto-calc offer
    a.document.getElementById('quick-log-protein').value = '30';
    a.document.getElementById('quick-log-carbs').value = '40';
    a.document.getElementById('quick-log-fats').value = '10';
    a.run('onQuickLogMacroInput();');
    const hintHtml = a.document.getElementById('quick-log-auto-hint').innerHTML;
    assert.match(hintHtml, /370 kcal/);
    assert.match(hintHtml, /quick-log-use-macro-kcal/);

    // Apply auto-calc kcal -> updates calories input to 370 and logs to Dinner
    a.run('applyQuickLogAutoKcal();');
    assert.equal(a.document.getElementById('quick-log-calories').value, '370');
    a.run('saveQuickLog();');
    assert.equal(a.run('appState.dailyLogs[appState.currentDate].meals.dinner.length'), 1);
    assert.equal(a.run('appState.dailyLogs[appState.currentDate].meals.dinner[0].calories'), 370);
});

test('v3.57.0 UX: Describe Meal updates primary CTA dynamically with item count, kcal & target meal', () => {
    const a = app();
    a.run('openDescribeModal("lunch");');
    a.run('fillDescribeExample("200g chicken breast, 150g white rice, 100g broccoli");');
    const label = a.document.getElementById('describe-offline-label').innerText;
    assert.match(label, /^Log \d+ items? \(\d[\d,]* kcal\) to Lunch$/);

    a.run('setDescribeMeal("dinner");');
    const updatedLabel = a.document.getElementById('describe-offline-label').innerText;
    assert.match(updatedLabel, /to Dinner$/);
});

test('v3.57.0 UX: Empty day promotes Copy previous day & preserves zero extra GPU blur passes', () => {
    const a = app();
    a.run(`
        const d = appState.currentDate;
        const prev = parseLocalDate(d);
        prev.setDate(prev.getDate() - 1);
        appState.dailyLogs[localDateKey(prev)] = {
            meals: { breakfast: [{ id: 'y1', name: 'Eggs', calories: 210, protein: 18, carbs: 2, fats: 15, servingSize: 3, servingUnit: 'egg' }], lunch: [], dinner: [], snacks: [] },
            water: 0
        };
        appState.dailyLogs[d] = { meals: { breakfast: [], lunch: [], dinner: [], snacks: [] }, water: 0 };
        renderAll();
    `);
    const copyPrev = a.document.getElementById('copy-prev-day');
    assert.equal(copyPrev.classList.contains('hidden'), false);
    assert.equal(copyPrev.classList.contains('is-primary-hint'), true);
    assert.equal(a.document.getElementById('copy-day-summary').classList.contains('is-empty-day'), true);

    // Ensure v3.57.0 CSS block adds zero backdrop-filter passes and zero purple hex codes
    const css = fs.readFileSync(path.join(ROOT, 'styles/app.css'), 'utf8');
    const v357Start = css.indexOf('v3.57.0: Everyday Usability');
    assert.ok(v357Start > 0, 'v3.57.0 CSS block missing');
    const v357Css = css.slice(v357Start);
    assert.doesNotMatch(v357Css, /backdrop-filter\s*:/i, 'v3.57.0 CSS must not add new backdrop-filter passes');
    assert.doesNotMatch(v357Css, /#af52de|#bf5af2|#8b5cf6|#a855f7/i, 'v3.57.0 CSS must not use purple accents');
});
