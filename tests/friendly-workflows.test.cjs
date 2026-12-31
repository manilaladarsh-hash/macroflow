const test = require('node:test');
const assert = require('node:assert/strict');
const { app } = require('./harness.cjs');

test('Setup focuses the first error, preserves mixed units on Back, and saves only on the final step', () => {
    const a = app();
    const field = name => a.document.getElementById('welcome-' + name);
    a.run('applyInitialUI(); openWelcome(); submitWelcomeStep()');
    assert.equal(field('age').focused, true);
    assert.match(field('age-error').textContent, /13–100/);
    assert.match(field('height-error').textContent, /120 to 230 cm/);
    assert.match(field('weight-error').textContent, /27 to 320 kg/);
    assert.equal(field('goals').classList.contains('hidden'), true);

    a.run('setWelcomeHeightUnit("ft")');
    field('age').value = '35';
    field('height-ft').value = '6';
    a.run('fillWelcomeDefaults(); submitWelcomeStep()');
    assert.equal(field('height-in').value, '', 'Blank inches on a user-entered height mean zero');
    assert.equal(field('age-error').textContent, '');
    assert.equal(field('goals').classList.contains('hidden'), false);
    assert.equal(field('apply').disabled, false);
    const estimate = field('result').innerHTML;
    assert.match(estimate, /Protein/);
    field('goal').value = 'maintenance';
    a.run('renderWelcomePreview()');
    assert.notEqual(field('result').innerHTML, estimate);
    field('goal-weight').value = '999';
    a.run('renderWelcomePreview(); submitWelcomeStep()');
    assert.equal(field('apply').disabled, true);
    assert.match(field('goal-error').textContent, /27 to 320 kg or leave this blank/);
    assert.equal(a.run('Boolean(appState.onboarded)'), false);

    a.run('showWelcomeStep("details")');
    assert.equal(field('age').value, '35');
    assert.equal(field('height-ft').value, '6');
    assert.equal(field('weight-kg').value, '75');
    assert.equal(field('goal-error').textContent, '');
    assert.match(field('result').innerHTML, /kcal/);
    a.run('submitWelcomeStep()');
    assert.equal(field('goal-weight').value, '999');
    assert.equal(field('apply').disabled, true);
    field('goal-weight').value = '';
    a.run('renderWelcomePreview(); submitWelcomeStep()');
    assert.equal(a.run('appState.onboarded'), true);
    assert.equal(a.run('appState.bodyProfile.heightUnit'), 'ft');
    assert.equal(a.run('appState.bodyProfile.unit'), 'kg');
    assert.equal(a.run('appState.bodyProfile.goal'), 'maintenance');
    assert.equal(a.run('appState.weightHistory.length'), 1);
});

test('Food filters retain a visible summary when closed and can be cleared together', () => {
    const a = app();
    const el = id => a.document.getElementById(id);
    a.run('openFoodSearchModal("lunch")');
    assert.equal(el('search-options-panel').classList.contains('hidden'), true);
    a.run('toggleSearchOptions()');
    assert.equal(el('search-options-panel').classList.contains('hidden'), false);
    a.run('setSearchDensityFilter("high_fiber"); setSearchCuisineFilter("Indian"); closeTopOverlay()');
    assert.equal(el('search-options-panel').classList.contains('hidden'), true);
    assert.equal(el('modal-food-search').classList.contains('hidden'), false);
    assert.equal(el('search-filter-summary').innerText, 'High fiber · Indian');
    assert.equal(el('search-active-filters').classList.contains('hidden'), false);
    a.run('resetSearchFilters()');
    assert.equal(el('search-active-filters').classList.contains('hidden'), true);
    assert.equal(a.run('activeSearchDensityFilter'), 'all');
    assert.equal(a.run('activeSearchCuisineFilter'), 'all');
});

test('Shortening a food search invalidates earlier results and the selection instructions follow the mode', () => {
    const a = app();
    const el = id => a.document.getElementById(id);
    a.run('openFoodSearchModal("breakfast"); toggleMultiAddMode(true)');
    assert.match(el('search-help').innerText, /review their portions/);
    a.run('toggleMultiAddMode(false)');
    assert.match(el('search-help').innerText, /portion/);
    const input = el('food-search-input');
    input.value = 'eggs';
    const request = a.run('onFoodSearchInput(document.getElementById("food-search-input")); searchRequestId');
    assert.ok(a.run('lastRenderedFoods.length') > 0);
    input.value = 'e';
    a.run('onFoodSearchInput(document.getElementById("food-search-input"))');
    assert.ok(a.run('searchRequestId') > request);
    assert.equal(a.run('lastRenderedFoods.length'), 0);
    assert.equal(a.run('lastSearchResults.length'), 0);
    assert.match(el('search-results-container').innerHTML, /one more character/);
});

test('Nutrition guides an empty diary, then shows daily averages and keeps the streak under Tips', () => {
    const a = app();
    const el = id => a.document.getElementById(id);
    a.run('applyInitialUI(); switchTab("dashboard")');
    assert.equal(el('nutrition-start').classList.contains('hidden'), false);
    assert.equal(el('tip-day-summary').classList.contains('hidden'), true);
    a.run('loadSampleWeekDemo(); switchTab("dashboard"); appState.targets.protein = 0; chooseNutritionRange("14")');
    assert.equal(el('nutrition-start').classList.contains('hidden'), true);
    assert.equal(el('insights-range-seg').value, '14');
    assert.equal(el('macro-overview-title').innerText, 'Daily averages');
    assert.equal(el('macro-overview').innerHTML.match(/class="nutrient-row"/g).length, 3);
    assert.doesNotMatch(el('macro-overview').innerHTML, /NaN|Infinity/);
    a.run('chooseNutritionRange("1")');
    assert.equal(el('calorie-summary-title').innerText, 'Calories eaten');
    assert.equal(el('tab-content-dashboard').classList.contains('single-day'), true);
    a.run('scrollToNutritionSection("nutrition-insights-card")');
    assert.equal(el('tip-day-summary').classList.contains('hidden'), false);
    assert.equal(el('ins-calories-card').classList.contains('nut-sec-hidden'), true);
});

test('Progress only suggests weight adjustments after a weigh-in and preserves the range on other views', () => {
    const a = app();
    const el = id => a.document.getElementById(id);
    a.run('applyInitialUI(); switchTab("progress"); setProgressSubTab("weight")');
    assert.equal(el('weight-nudge-chips').classList.contains('hidden'), true);
    assert.equal(el('weight-trend-card').classList.contains('needs-data'), true);
    el('weight-log-input').value = '160';
    a.run('logCurrentWeight()');
    assert.equal(el('weight-nudge-chips').classList.contains('hidden'), false);
    assert.match(el('weight-chart').innerHTML, /another day/);
    a.run('chooseProgressRange("90"); setProgressSubTab("strength")');
    assert.equal(el('progress-range-seg').value, '90');
    assert.equal(el('sub-panel-weight').classList.contains('hidden'), true);
    assert.equal(el('sub-panel-strength').classList.contains('hidden'), false);
});

test('Daily targets show the same values before and after Save, including zero and a blank field', () => {
    const a = app();
    const el = id => a.document.getElementById(id);
    a.run('loadSampleWeekDemo(); openSettingsModal(); toggleSettingsDailyTargets()');
    el('settings-target-fiber').value = '0';
    el('settings-target-protein').value = '0';
    el('settings-target-cal').value = '';
    const calories = a.run('appState.targets.calories');
    a.run('toggleSettingsDailyTargets(false); setSettingsSection("app")');
    const preview = el('settings-profile-macro-pills').innerHTML;
    assert.match(preview, /<span>Fiber<\/span><b>0g/);
    assert.match(preview, /<span>Protein<\/span><b>0g/);
    a.run('closeSettingsModal(); openSettingsModal()');
    assert.equal(a.run('appState.targets.calories'), calories);
    assert.equal(el('settings-profile-macro-pills').innerHTML, preview);
});

test('Nutrition keeps a single-day view on reload and can return to the current date', () => {
    const a = app();
    a.run('loadSampleWeekDemo(); switchTab("dashboard"); chooseNutritionRange("1")');
    assert.equal(a.run('migrateAndSanitizeState(appState).insightsRange'), 1);
    a.run('selectInsightsDay(localDateKey(localDayOffset(-2))); chooseNutritionRange("today")');
    assert.equal(a.run('appState.currentDate'), a.run('localDateKey()'));
    assert.equal(a.run('activeInsightsWindow().days'), 1);
    a.run('chooseNutritionRange("custom")');
    a.document.getElementById('insights-custom-start').value = a.run('localDateKey(localDayOffset(-90))');
    a.document.getElementById('insights-custom-end').value = a.run('localDateKey()');
    a.run('applyCustomInsightsRange()');
    assert.equal(a.run('activeInsightsWindow().isCustom'), false);
    a.document.getElementById('insights-custom-start').value = a.run('localDateKey(localDayOffset(-89))');
    a.run('applyCustomInsightsRange()');
    assert.equal(a.run('activeInsightsWindow().days'), 90);
});

test('Profile shows draft details when collapsed and supports Undo after leaving', () => {
    const a = app();
    const el = id => a.document.getElementById(id);
    a.run('loadSampleWeekDemo(); openSettingsModal()');
    const previous = el('settings-profile-stats').innerText;
    el('settings-profile-age').value = '42';
    el('settings-profile-summary').open = false;
    el('settings-profile-summary').ontoggle();
    assert.match(el('settings-profile-stats').innerText, /42y/);
    assert.notEqual(a.run('appState.bodyProfile.age'), 42);
    a.run('cancelSettingsModal()');
    assert.equal(a.run('appState.bodyProfile.age'), 42);
    const toasts = el('toast-container').children;
    toasts[toasts.length - 1].querySelector('.toast-action').onclick();
    a.run('openSettingsModal()');
    assert.equal(el('settings-profile-stats').innerText, previous);
});

test('The diary date picker follows week navigation and restores the selected day after an invalid edit', () => {
    const a = app();
    const picker = a.document.getElementById('diary-date-input');
    a.run('selectDate("2024-03-10")');
    assert.equal(picker.value, '2024-03-10');
    a.run('shiftWeek(-1)');
    assert.equal(picker.value, '2024-03-03');
    for (const date of ['', '2024-02-31', '10000-02-01', '1875-01-01']) {
        picker.value = date;
        a.run('selectDate(document.getElementById("diary-date-input").value)');
        assert.equal(picker.value, '2024-03-03');
        assert.equal(a.run('appState.currentDate'), '2024-03-03');
    }
    a.run('jumpToToday()');
    assert.equal(picker.value, a.run('localDateKey()'));
});

test('Quick add uses the selected meal and displays it after a refresh', () => {
    const a = app();
    a.run('loadSampleWeekDemo(); switchTab("nutrition"); setQuickLogMeal("dinner"); renderQuickLog()');
    assert.equal(a.document.getElementById('quick-log-target').value, 'dinner');
    assert.equal(a.document.getElementById('quick-log-meal').innerText, 'Dinner');
    assert.equal(a.run('quickLogTargetMeal()'), 'dinner');
});

test('Enter on a partial food name opens results for the chosen meal without logging the first match', () => {
    const a = app();
    const el = id => a.document.getElementById(id);
    a.run('setupLocalStaples()');
    el('nlp-quick-input').value = 'chick';
    a.run('previewNaturalQuickLog("chick"); setNlpTargetMeal("dinner")');
    assert.ok(a.run('inlineAutocompleteFoods.length') > 0);
    assert.match(el('nlp-preview-tray').innerHTML, /<button[^>]+onclick="reviewInlineAutocomplete\(0\)"/);
    assert.match(el('nlp-preview-tray').innerHTML, /aria-pressed="true"[^>]*>Dinner/);
    a.run('submitNaturalQuickLog()');
    assert.equal(a.run('dayTotals().itemCount'), 0);
    assert.equal(a.run('currentSearchMealSlot'), 'dinner');
    assert.equal(el('food-search-input').value, 'chick');
    assert.equal(el('food-search-clear-btn').classList.contains('hidden'), false);
    assert.ok(a.run('lastRenderedFoods.length') > 0);
    assert.equal(el('nlp-preview-tray').classList.contains('hidden'), true);
    assert.equal(a.run('inlineAutocompleteFoods.length'), 0);
});

test('Shortening an inline query clears matches, and an explicit meal still logs the previewed items', () => {
    const a = app();
    const el = id => a.document.getElementById(id);
    a.run('setupLocalStaples(); previewNaturalQuickLog("chick"); previewNaturalQuickLog("c")');
    assert.equal(a.run('inlineAutocompleteFoods.length'), 0);
    assert.equal(el('nlp-preview-tray').innerHTML, '');
    assert.equal(el('nlp-preview-tray').classList.contains('hidden'), true);
    el('nlp-quick-input').value = '2 eggs, toast';
    a.run('setNlpTargetMeal("breakfast")');
    assert.match(el('nlp-preview-tray').innerHTML, /Log 2 items to Breakfast/);
    assert.match(el('nlp-preview-tray').innerHTML, /<summary>Total · \d+ kcal/);
    a.run('submitNaturalQuickLog()');
    assert.equal(a.run('getDayLog().meals.breakfast.length'), 2);
    assert.equal(el('nlp-quick-input').value, '');
    assert.equal(el('nlp-preview-tray').classList.contains('hidden'), true);
});

test('A badge waits for food search to close and leaves the meal Undo action in place', () => {
    const a = app();
    const el = id => a.document.getElementById(id);
    a.run('checkBadges(); openFoodSearchModal("snacks"); logFood({name:"Apple", calories:95}, "snacks"); checkBadges()');
    assert.equal(a.run('showNextGamePop()'), false);
    assert.equal(a.run('gamePopQueue.length'), 1);
    a.run('closeFoodSearchModal()');
    const undo = el('toast-container').children.at(-1).querySelector('.toast-action');
    assert.equal(undo.textContent, 'Undo');
    assert.equal(a.run('showNextGamePop()'), true);
    assert.equal(a.run('overlayStack.length'), 0);
    assert.equal(el('game-pop').classList.contains('hidden'), false);
    assert.equal(el('toast-container').children.at(-1).querySelector('.toast-action'), undo);
    undo.onclick();
    assert.equal(a.run('dayTotals().itemCount'), 0);
    a.run('openFoodSearchModal("breakfast")');
    assert.equal(el('game-pop').classList.contains('hidden'), true);
});

test('Undo removes one typed meal as a batch, even after a date change, and keeps earlier entries', () => {
    const a = app();
    const el = id => a.document.getElementById(id);
    a.run('setupLocalStaples(); logFood({name:"Apple", calories:95},"breakfast",{silent:true})');
    const original = a.run('appState.currentDate');
    el('nlp-quick-input').value = '2 eggs, toast';
    a.run('setNlpTargetMeal("breakfast"); submitNaturalQuickLog()');
    assert.equal(a.run('getDayLog().meals.breakfast.length'), 3);
    const undo = el('toast-container').children.at(-1).querySelector('.toast-action');
    a.run('selectDate(localDateKey(localDayOffset(-2)))');
    undo.onclick();
    assert.equal(a.run('getDayLog().meals.breakfast.length'), 0);
    assert.equal(a.run(`getDayLog("${original}").meals.breakfast.length`), 1);
    assert.equal(a.run(`getDayLog("${original}").meals.breakfast[0].name`), 'Apple');
    const notice = el('toast-container').children.at(-1);
    assert.match(notice.querySelector('.toast-message').textContent, /2 items from breakfast/);
    assert.notEqual(notice.querySelector('.toast-action').textContent, 'Undo');
});

test('Health samples open a preview, and pasted shortcut data opens its own section without changing the diary', () => {
    const a = app();
    const el = id => a.document.getElementById(id);
    const readings = () => a.run('JSON.stringify([appState.activity,appState.weightHistory,appState.dailyLogs,appState.lastHealthSync])');
    const before = readings();
    a.run('openHealthSync("guide")');
    assert.equal(el('health-apple-paste-wrap').open, false);
    a.run('testHealthAutoSyncDemo()');
    assert.equal(el('modal-health-import').classList.contains('hidden'), false);
    assert.equal(el('health-title').textContent, 'Sample health data');
    assert.equal(el('health-import-confirm').textContent, 'Import sample');
    assert.equal(el('health-sample-note').classList.contains('hidden'), false);
    assert.match(el('health-preview-list').innerHTML, /Water<\/span><span>1 day/);
    assert.match(el('health-preview-sample').innerHTML, /2,250 ml water/);
    assert.doesNotMatch(el('health-preview-range').innerText, /file|–/);
    assert.equal(a.run('pendingHealthImport.counts.steps'), 1);
    assert.equal(readings(), before);
    a.run('openHealthImportPreview(pendingHealthImport)');
    assert.equal(el('health-title').textContent, 'Import health data');
    assert.equal(el('health-import-confirm').textContent, 'Import');
    assert.equal(el('health-sample-note').classList.contains('hidden'), true);
    assert.match(el('health-preview-range').innerText, /1 file/);
    a.run('closeHealthImport(); openHealthSync("paste", "MacroFlow Health\\nsteps\\n2026-10-01\\n4312")');
    assert.equal(el('health-apple-paste-wrap').open, true);
    assert.match(el('health-sync-preview').innerHTML, /Ready to sync/);
    assert.equal(readings(), before);
});

test('Today rings follow logged grams, net carbs and meal removal', () => {
    const a = app();
    const el = id => a.document.getElementById(id);
    const fills = () => ['protein', 'carbs', 'fats', 'fiber'].map(key => el('hm-' + key).style['--hm-fill']);
    a.run(`
        Object.assign(appState.targets, { protein: 150, carbs: 200, fats: 65, fiber: 28 });
        ensureDayLog().meals.breakfast = [{ id: 'food', name: 'Meal', calories: 1420,
            protein: 75, carbs: 100, fats: 80, fiber: 7, servingSize: 1, servingUnit: 'serving' }];
        renderAll();
    `);
    assert.deepEqual(fills(), ['50.0%', '50.0%', '100.0%', '25.0%']);
    assert.equal(el('fats-left').innerText, '15 g over');
    a.run('toggleCarbDisplayMode()');
    assert.equal(el('carbs-label-text').innerText, 'Net carbs');
    assert.equal(Number(el('carbs-logged').innerText), 93);
    assert.equal(Number(el('carbs-target-display').innerText), 172);
    assert.deepEqual(fills(), ['50.0%', '54.1%', '100.0%', '25.0%']);
    a.run('getDayLog().meals.breakfast = []; renderAll()');
    assert.deepEqual(fills(), Array(4).fill('0.0%'));
});

test('Weight forecast is optional and keeps the latest measurement selected', () => {
    const a = app();
    a.run('loadSampleWeekDemo(); switchTab("progress"); drawWeightChart()');
    const chart = a.document.getElementById('weight-chart');
    const detail = chart.querySelector('.plot-reader').querySelector('.plot-detail');
    const actual = detail.querySelector('b').textContent;
    assert.match(actual, /kg|lbs?/);
    assert.doesNotMatch(chart.innerHTML, /stroke="var\(--fat\)" stroke-dasharray/);
    a.run('toggleWeightForecast()');
    assert.match(chart.innerHTML, /stroke="var\(--fat\)" stroke-dasharray/);
    assert.equal(detail.querySelector('b').textContent, actual);
    chart.querySelector('.plot-frame').onkeydown({ key:'End', preventDefault() {} });
    assert.equal(detail.querySelector('small').textContent, 'Forecast');
    a.run('toggleWeightForecast()');
    assert.equal(detail.querySelector('b').textContent, actual);
    assert.doesNotMatch(chart.innerHTML, /stroke="var\(--fat\)" stroke-dasharray/);
});

test('Step charts distinguish missing data from a recorded zero and keep long ranges finite', () => {
    const a = app();
    a.run(`
        byId('ins-steps-chart').id = 'ins-steps-chart';
        const entries = Array.from({length:90}, (_,idx)=>({
            key: localDateKey(localDayOffset(idx-89)), steps:idx===0 ? null : 0
        }));
        plotMetric(byId('ins-steps-chart'), entries, byId('ins-steps-callout'), 'steps', 10000);
    `);
    const chart = a.document.getElementById('ins-steps-chart');
    const text = a.document.getElementById('ins-steps-callout').querySelector('.plot-reader').querySelector('.plot-detail').querySelector('b');
    assert.doesNotMatch(chart.innerHTML, /NaN|Infinity|undefined/);
    assert.match(chart.innerHTML, /aria-valuemax="90"/);
    assert.match(text.textContent, /^0 \/ 10,000 steps/);
    chart.querySelector('.plot-frame').onkeydown({key:'Home', preventDefault() {}});
    assert.equal(text.textContent, 'No step data');
});

test('Changing the weight chart range redraws the requested number of calendar days', () => {
    const a = app();
    a.run(`
        appState.weightHistory = [15,14,13,1,0].map(i => ({
            date:localDateKey(localDayOffset(-i)), value:77 + i / 10, unit:'kg'
        }));
        switchTab('progress');
        setProgressRange(30);
    `);
    const chart = a.document.getElementById('weight-chart');
    assert.match(chart.innerHTML, /aria-valuemax="5"/);
    a.run('setProgressRange(14)');
    assert.match(chart.innerHTML, /aria-valuemax="3"/);
    a.run('setProgressRange(90)');
    assert.match(chart.innerHTML, /aria-valuemax="5"/);
});
