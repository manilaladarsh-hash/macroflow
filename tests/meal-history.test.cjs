const test = require('node:test');
const assert = require('node:assert/strict');
const { app } = require('./harness.cjs');

const rice = {name:'Rice <b>', brand:'Field', servingSize:100, servingUnit:'g', calories:120, protein:3, carbs:25, fats:1, fiber:1, micros:{ iron:2 }};
const beans = {...rice, name:'Beans', calories:220, protein:15};
function setup() {
    const a = app();
    a.run(`appState.dailyLogs = {};
        const sourceKey = localDateKey(localDayOffset(-1));
        ensureDayLog(sourceKey).meals.lunch = [${JSON.stringify({...rice,id:'old',recurringId:'schedule',loggedAt:'yesterday'})}, ${JSON.stringify(beans)}];
        ensureDayLog(localDateKey()).meals.breakfast = [${JSON.stringify({...rice,brand:'Other'})}];`);
    return { run: code => a.run(code), el: id => a.document.getElementById(id) };
}

test('Past meals search supports multiple terms, escapes names and keeps the filter on Back', () => {
    const {run, el} = setup();
    run('openLogSheet(); openMealHistory()');
    el('history-query').value = 'field BEANS';
    run('filterMealHistory()');
    const html = el('history-results').innerHTML;
    assert.match(html, /Rice &lt;b&gt;/);
    assert.doesNotMatch(html, /Breakfast|Rice <b>/);
    assert.match(html, /340 kcal/);
    run('reviewHistoryMeal(1); backMealHistory()');
    assert.equal(el('history-query').value, 'field BEANS');
    assert.equal(el('history-results').classList.contains('hidden'), false);
    el('history-filter').value = 'dinner';
    run('filterMealHistory()');
    assert.match(el('history-results').innerHTML, /No matches/);
    run('backMealHistory()');
    assert.equal(run("isOverlayOpen('modal-log')"), true);
});

test('History portions use the original serving and preserve micros, batch undo targets the correct date', () => {
    const {run, el} = setup();
    const before = run('JSON.stringify(appState.dailyLogs)');
    run("openLogSheet(); setLogSheetMeal('dinner'); openMealHistory(); reviewHistoryMeal(1)");
    assert.equal(el('history-meal').value, 'dinner');
    run('adjustHistoryFood(0,0.5); adjustHistoryFood(0,0.5); adjustHistoryFood(0,-0.5); chooseHistoryFood(1,false)');
    assert.match(el('history-totals').innerHTML,/180 kcal/);
    run('chooseHistoryFood(0,false); addHistoryMeal()');
    assert.ok(el('history-add').disabled);
    assert.equal(run('JSON.stringify(appState.dailyLogs)'),before);
    run('chooseHistoryFood(0,true); chooseHistoryFood(1,true)');
    el('history-date').value = '2026-02-30';
    run('updateHistoryTotals(); addHistoryMeal()');
    assert.ok(el('history-add').disabled);
    assert.equal(run('JSON.stringify(appState.dailyLogs)'),before);
    el('history-date').value = run('localDateKey(localDayOffset(1))');
    run('const targetKey = localDateKey(localDayOffset(1)); updateHistoryTotals(); addHistoryMeal(); addHistoryMeal()');
    const copied = run('getDayLog(targetKey).meals.dinner');
    assert.equal(copied.length,2);
    assert.equal(copied[0].servingSize,150);
    assert.equal(copied[0].micros.iron,3);
    assert.equal(copied[0].calories,180);
    assert.equal(copied[0].recurringId,undefined);
    assert.equal(copied[0].loggedAt,undefined);
    assert.notEqual(copied[0].id,'old');
    assert.notEqual(copied[0].id,copied[1].id);
    assert.equal(run('getDayLog(sourceKey).meals.lunch[0].servingSize'),100);
    assert.equal(run('appState.currentDate === localDateKey()'),true);
    const undo = el('toast-container').children.at(-1).querySelector('.toast-action');
    run("selectDate(sourceKey)");
    undo.onclick();
    assert.equal(run('getDayLog(targetKey).meals.dinner.length'),0);
    assert.equal(run('getDayLog(sourceKey).meals.lunch.length'),2);
});

test('Food sources group by brand, keep a specific date range and select just the chosen food', () => {
    const {run, el} = setup();
    el('food-report-metric').value = 'protein';
    run('appState.insightsRange = 7; toggleFoodReport(); setFoodReport("foods")');
    assert.equal(run('foodReportScopes.length'),3);
    assert.match(el('food-report-body').innerHTML, /15 g · 71%/);
    run('openReportMeals(0)');
    assert.doesNotMatch(el('history-results').innerHTML,/Breakfast/);
    run('reviewHistoryMeal(1)');
    assert.equal(run('historyPortions[0].selected'),false);
    assert.equal(run('historyPortions[1].selected'),true);
    run('backMealHistory(); clearHistoryScope()');
    assert.match(el('history-results').innerHTML,/Breakfast/);
    run('closeMealHistory(); setFoodReport("meals")');
    assert.match(el('food-report-body').innerHTML,/18 g · 86%/);
});

test('Compare skips missing days, uses the immediately preceding period and handles daylight saving', () => {
    const {run, el} = setup();
    run(`appState.settings.insightsCustomMode = true;
        appState.settings.insightsCustomStart='2026-03-07';
        appState.settings.insightsCustomEnd='2026-03-09';
        ensureDayLog('2026-03-07').meals.dinner=[${JSON.stringify(rice)}];
        ensureDayLog('2026-03-09').meals.dinner=[${JSON.stringify(beans)}];
        ensureDayLog('2026-03-03').meals.dinner=[${JSON.stringify(beans)}];
        toggleFoodReport(); setFoodReport('compare')`);
    assert.match(el('food-report-body').innerHTML,/Log food in both periods/);
    run(`ensureDayLog('2026-03-04').meals.lunch=[${JSON.stringify(rice)}]; renderFoodBreakdown()`);
    const html = el('food-report-body').innerHTML;
    assert.match(html, /1 of 3 days logged/);
    assert.match(html, /2 of 3 days logged/);
    assert.match(html, /170 kcal/);
    assert.match(html, /\+50 kcal/);
});
