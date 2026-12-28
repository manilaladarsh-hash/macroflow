'use strict';

// v3.77.0 — Friendlier meal cards + faster logging:
// one add button per card, quiet Clear, "Repeat yesterday" chip on empty meals,
// smarter log-sheet recents, press-and-hold portion steppers, no truncation at 320px.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { app } = require('./harness.cjs');

const ROOT = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(ROOT, 'styles/app.css'), 'utf8');
const diarySrc = fs.readFileSync(path.join(ROOT, 'src/features/diary.ts'), 'utf8');
const bootSrc = fs.readFileSync(path.join(ROOT, 'src/features/settings-app.ts'), 'utf8');
const v377 = css.slice(css.indexOf('v3.77.0: FRIENDLIER MEAL CARDS'));

const json = value => JSON.stringify(value);
const plain = value => JSON.parse(JSON.stringify(value));
const curry = { name: 'Chicken curry & rice', calories: 640, protein: 38, carbs: 70, fats: 20, servingSize: 350, servingUnit: 'g' };
const chai = { name: 'Masala chai', calories: 90, protein: 3, carbs: 12, fats: 3, servingSize: 1, servingUnit: 'cup' };
const oats = { name: 'Masala oats', calories: 320, protein: 12, carbs: 30, fats: 10, servingSize: 100, servingUnit: 'g' };

function seedDaysAgo(a, n, meals) {
    a.run(`{ const k = localDateKey(localDayOffset(-${n}, new Date(appState.currentDate + 'T12:00:00')));
        appState.dailyLogs[k] = { meals: Object.assign({ breakfast: [], lunch: [], dinner: [], snacks: [] }, ${json(meals)}), water: 0 };
        renderAll(); }`);
}

test('meal card: one add button (header), quiet icon-only Clear, repeat chip pre-rendered', () => {
    for (const key of ['breakfast', 'lunch', 'dinner', 'snacks']) {
        const start = html.indexOf(`id="meal-${key}"`);
        assert.ok(start > 0, `missing #meal-${key}`);
        const card = html.slice(start, html.indexOf('</section>', start));
        assert.match(card, /class="meal-plus"/, 'header + Add stays');
        assert.doesNotMatch(card, /Add more|meal-foot-btn is-add/, 'duplicate footer add removed');
        assert.match(card, /class="meal-foot-bar hidden"/);
        assert.match(card, /class="meal-foot-btn is-clear"[^>]*aria-label="Clear all [A-Z][a-z]+ foods"/);
        assert.doesNotMatch(card, /<span>Clear<\/span>/, 'Clear is icon-only now');
        assert.match(card, new RegExp(`id="meal-repeat-${key}"[^>]*onclick="event\\.stopPropagation\\(\\); repeatLastMealQuick\\('${key}'\\)"`));
    }
});

test('empty meal shows a one-tap "Repeat yesterday" chip that logs it again', () => {
    const a = app();
    seedDaysAgo(a, 1, { dinner: [{ ...curry, id: 'c1' }], breakfast: [{ ...oats, id: 'o1' }, { ...chai, id: 't1' }] });
    const chip = a.document.getElementById('meal-repeat-dinner');
    assert.equal(chip.classList.contains('hidden'), false);
    assert.equal(a.document.getElementById('meal-repeat-text-dinner').innerText, 'Repeat yesterday');
    assert.equal(a.document.getElementById('meal-repeat-kcal-dinner').innerText, '640 kcal');
    assert.equal(a.document.getElementById('meal-dinner').classList.contains('has-repeat'), true);
    assert.equal(a.document.getElementById('meal-repeat-lunch').classList.contains('hidden'), true, 'nothing to repeat for lunch');

    const added = plain(a.run(`repeatLastMealQuick('breakfast')`));
    assert.deepEqual(added.map(f => f.name), ['Masala oats', 'Masala chai']);
    assert.equal(a.run('appState.dailyLogs[appState.currentDate].meals.breakfast.length'), 2);
    // Once the meal has food the chip goes away (the card shows its kcal instead)
    assert.equal(a.document.getElementById('meal-repeat-breakfast').classList.contains('hidden'), true);
    assert.equal(a.document.getElementById('meal-breakfast').classList.contains('has-repeat'), false);
});

test('repeat chip names older days and ignores meals more than a week old', () => {
    const a = app();
    seedDaysAgo(a, 3, { lunch: [{ ...curry, id: 'c3' }] });
    seedDaysAgo(a, 9, { snacks: [{ ...chai, id: 't9' }] });
    assert.match(a.document.getElementById('meal-repeat-text-lunch').innerText, /^Repeat [A-Z][a-z]+day$/);
    assert.equal(a.document.getElementById('meal-repeat-snacks').classList.contains('hidden'), true);
    assert.deepEqual(plain(a.run(`repeatLastMealQuick('snacks')`)), []);
});

test('Clear still empties the meal from the quiet icon button', () => {
    const a = app();
    a.run(`logFood(${json(oats)}, 'breakfast', { silent: true }); logFood(${json(chai)}, 'breakfast', { silent: true });`);
    assert.equal(a.run('appState.dailyLogs[appState.currentDate].meals.breakfast.length'), 2);
    a.run(`clearMealEntries('breakfast')`);
    assert.equal(a.run('appState.dailyLogs[appState.currentDate].meals.breakfast.length'), 0);
});

test('smarter recents: already-eaten and repeat-offered foods sink, pinned stay, duplicates drop', () => {
    const a = app();
    a.run(`logFood(${json(oats)}, 'breakfast', { silent: true });`);
    const names = foods => plain(a.run(`rankLogSheetRecents(${json(foods)}, ${json([curry])})`)).map(f => f.name);
    const apple = { name: 'Apple', calories: 95 };
    assert.deepEqual(names([oats, curry, apple, { ...apple }, chai]), ['Apple', 'Masala chai', 'Masala oats', 'Chicken curry & rice']);
    a.run(`appState.favoriteFoods = [${json(oats)}];`);
    assert.deepEqual(names([oats, curry, apple]), ['Masala oats', 'Apple', 'Chicken curry & rice']);
});

test('meal header keeps "kcal · P · C · F" but the separator can drop on narrow phones', () => {
    const a = app();
    a.run(`logFood(${json(oats)}, 'breakfast', { silent: true });`);
    const h = a.document.getElementById('badge-breakfast-cal').innerHTML;
    assert.match(h, /<span class="meal-kcal-total">320 kcal<\/span>/);
    assert.match(h, /<span class="meal-kcal-macros"><span class="mk-sep" aria-hidden="true"> · <\/span>12P · 30C · 10F<\/span>/);
});

test('portion steppers: press-and-hold repeats, wired at boot, tap still steps once', () => {
    assert.match(diarySrc, /function initStepperHoldRepeat\(\): void/);
    assert.match(diarySrc, /closest\?\.\('\.amount-row \.stepper'\)/);
    assert.match(bootSrc, /initStepperHoldRepeat\(\)/);
    // Both sheets expose − / + steppers inside .amount-row
    assert.match(html, /<div class="amount-row">\s*<button type="button" class="stepper" onclick="stepReviewAmount\(-1\)"/);
    assert.match(html, /<div class="amount-row">\s*<button type="button" class="stepper" onclick="stepDiaryPortion\(-1\)"/);
    // A single tap on the edit-sheet stepper moves by the unit's step (10 g) and rescales macros
    const a = app();
    a.run(`logFood(${json(oats)}, 'breakfast', { silent: true });
        const e = appState.dailyLogs[appState.currentDate].meals.breakfast[0];
        openNutritionLabel(e, { date: appState.currentDate, meal: 'breakfast', id: e.id });
        stepDiaryPortion(1);`);
    assert.equal(String(a.document.getElementById('label-portion-amount').value), '110');
    assert.equal(Math.round(plain(a.run('getActiveDiaryScaledFood()')).calories), 352);
});

test('v3.77 CSS: narrow-phone fixes, quiet Clear, and no new fixed/blur layers', () => {
    assert.ok(v377.length > 0, 'v3.77 block present');
    assert.match(v377, /@media \(max-width: 380px\)/);
    assert.match(v377, /grid-template-areas: "ico main kcal" "ico main step"/);
    assert.match(v377, /\.meal-kcal-macros \.mk-sep \{ display: none; \}/);
    assert.match(v377, /\.meal-foot-btn\.is-clear \{[\s\S]*?color: var\(--faint\) !important/);
    assert.match(v377, /\.amount-row \.stepper \{[\s\S]*?touch-action: manipulation/);
    assert.doesNotMatch(v377, /backdrop-filter|position:\s*fixed|dashed/);
});
