'use strict';

// v3.76.0 — Playful gamification: daily meal quest + collectible badges.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { app } = require('./harness.cjs');

const ROOT = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(ROOT, 'styles/app.css'), 'utf8');
const gxBlock = css.slice(css.indexOf('v3.76.0: PLAYFUL GAMIFICATION'));

const food = (name, extra = {}) =>
    JSON.stringify({ name, calories: 300, protein: 20, carbs: 30, fats: 10, fiber: 4, servingSize: 100, servingUnit: 'g', ...extra });

function freshApp() {
    const a = app();
    a.run('checkBadges();'); // first pass seeds silently (empty diary → nothing earned)
    return a;
}

test('shell: quest card, pop-up and badges sheet are pre-rendered with stable ids', () => {
    for (const id of ['daily-quest', 'quest-title', 'quest-msg', 'quest-progress', 'quest-progress-fill', 'quest-badges-btn', 'quest-badge-count', 'game-pop', 'game-pop-ok', 'game-pop-more', 'modal-badges', 'badges-grid', 'badge-detail']) {
        assert.match(html, new RegExp(`id="${id}"`), `missing #${id}`);
    }
    for (const k of ['breakfast', 'lunch', 'dinner', 'snacks']) {
        assert.match(html, new RegExp(`id="quest-pill-${k}"[^>]*onclick="openQuestMeal\\('${k}'\\)"`));
    }
    // quest sits in the Today primary column, before the search bar
    assert.ok(html.indexOf('id="daily-quest"') < html.indexOf('id="nlp-quick-form"'));
    // the celebration pop-up lives outside the workspace so overlay inertness never blocks it
    assert.ok(html.indexOf('id="game-pop"') > html.indexOf('id="toast-container"'));
    // streak flame opens the badges sheet
    assert.match(html, /id="topbar-streak"[^>]*onclick="openBadgesSheet\(\)"/);
});

test('badge catalogue: 21 unique badges matching the shell total, 4 categories', () => {
    const a = app();
    const defs = JSON.parse(a.run('JSON.stringify(BADGE_DEFS)'));
    assert.equal(defs.length, 21);
    assert.equal(a.run('BADGE_TOTAL_LABEL'), defs.length);
    assert.equal(new Set(defs.map(d => d.id)).size, defs.length);
    for (const d of defs) {
        assert.ok(d.name && d.how && d.quip && d.icon, `incomplete badge ${d.id}`);
        assert.ok(['streak', 'logging', 'goals', 'explorer'].includes(d.cat));
        assert.ok(d.goal >= 1);
    }
});

test('quest: any 3 of 4 meal slots wins the day; pills reflect logged slots', () => {
    const a = freshApp();
    a.run(`logFood(${food('Oats')}, 'breakfast');`);
    let st = JSON.parse(a.run('JSON.stringify(questStatusFor(localDateKey()))'));
    assert.deepEqual([st.count, st.complete], [1, false]);
    assert.equal(a.document.getElementById('quest-pill-breakfast').classes.has('is-done'), true);
    assert.equal(a.document.getElementById('quest-pill-lunch').classes.has('is-done'), false);
    assert.equal(a.document.getElementById('quest-progress').innerText, '1/3');

    a.run(`logFood(${food('Apple')}, 'snacks');`);
    assert.equal(a.run('gamePopQueue.length'), 0);
    a.run(`logFood(${food('Dal rice')}, 'dinner');`);
    st = JSON.parse(a.run('JSON.stringify(questStatusFor(localDateKey()))'));
    assert.deepEqual([st.count, st.complete], [3, true]);
    assert.equal(a.document.getElementById('quest-progress').innerText, '3/3');
    assert.equal(a.document.getElementById('quest-title').innerText, 'Day won!');
    assert.equal(a.document.getElementById('daily-quest').classes.has('is-complete'), true);
    // transition queues exactly one celebration and marks the day as celebrated
    assert.equal(a.run('gamePopQueue.filter(i => i.kind === "quest").length'), 1);
    assert.equal(a.run('appState.game.questCelebrated'), a.run('localDateKey()'));
    // a 4th meal or a re-render never celebrates twice
    a.run(`logFood(${food('Sandwich')}, 'lunch'); renderAll();`);
    assert.equal(a.run('gamePopQueue.filter(i => i.kind === "quest").length'), 1);
    assert.equal(a.document.getElementById('quest-progress').innerText, '3/3');
});

test('quest: celebration pop-up renders day-won copy with the streak', () => {
    const a = freshApp();
    for (const m of ['breakfast', 'lunch', 'dinner']) a.run(`logFood(${food('Meal ' + m)}, '${m}');`);
    assert.equal(a.run('showNextGamePop()'), true);
    assert.equal(a.document.getElementById('game-pop').classes.has('hidden'), false);
    assert.equal(a.document.getElementById('game-pop-title').innerText, 'Day won!');
    assert.match(a.document.getElementById('game-pop-meta').innerHTML, /1-day streak/);
    a.run('dismissGamePop();');
    assert.equal(a.document.getElementById('game-pop').classes.has('hidden'), true);
});

test('quest: no celebration on load for a day that was already complete', () => {
    const a = app();
    a.run(`['breakfast','lunch','dinner'].forEach(m => ensureDayLog(localDateKey()).meals[m].push(normalizeNutritionObject(${food('Pre')})));`);
    a.run('questPrevState = null; renderAll();');
    assert.equal(a.run('gamePopQueue.length'), 0);
});

test('quest: tapping a pill opens the log sheet aimed at that meal', () => {
    const a = freshApp();
    a.run("openQuestMeal('dinner');");
    assert.equal(a.run('logSheetMeal'), 'dinner');
    assert.equal(a.document.getElementById('log-title').innerText, 'Add to Dinner');
    assert.equal(a.document.getElementById('modal-log').classes.has('hidden'), false);
});

test('quest: hidden when viewing another day; cheeky copy changes with progress', () => {
    const a = freshApp();
    a.run('renderAll();');
    const m0 = a.document.getElementById('quest-msg').innerText;
    assert.ok(m0.length > 10);
    a.run(`logFood(${food('Toast')}, 'breakfast');`);
    const m1 = a.document.getElementById('quest-msg').innerText;
    assert.notEqual(m1, m0);
    a.run('appState.currentDate = "2026-09-01"; renderAll();');
    assert.equal(a.document.getElementById('daily-quest').classes.has('hidden'), true);
});

test('badges: first pass seeds silently; later unlocks queue a pop-up', () => {
    const a = app();
    // existing user with history: seeding records badges without pop-ups
    a.run(`logFood(${food('Egg')}, 'breakfast');`);
    a.run('gamePopQueue.length = 0;');
    const seeded = JSON.parse(a.run('JSON.stringify(checkBadges())'));
    assert.ok(seeded.includes('first_bite'));
    assert.equal(a.run('appState.game.seeded'), true);
    assert.equal(a.run('gamePopQueue.length'), 0);

    // fresh install: first food after seeding → First Bite pop-up
    const b = freshApp();
    assert.equal(b.run('Object.keys(appState.game.badges).length'), 0);
    b.run(`logFood(${food('Banana')}, 'snacks');`);
    const got = JSON.parse(b.run('JSON.stringify(checkBadges())'));
    assert.deepEqual(got, ['first_bite']);
    assert.equal(b.run('gamePopQueue.length'), 1);
    assert.equal(b.run('showNextGamePop()'), true);
    assert.equal(b.document.getElementById('game-pop-title').innerText, 'First Bite');
    assert.equal(b.document.getElementById('game-pop-kicker').innerText, 'Badge unlocked!');
    assert.match(b.document.getElementById('game-pop-meta').innerHTML, /1 of 21 collected/);
    // badges are permanent and never re-announced
    assert.deepEqual(JSON.parse(b.run('JSON.stringify(checkBadges())')), []);
    assert.equal(b.document.getElementById('quest-badge-count').innerText, '1');
});

test('badges: bulk unlocks (sample week) collapse into one pop-up', () => {
    const a = freshApp();
    a.run('loadSampleWeekDemo();');
    const got = JSON.parse(a.run('JSON.stringify(checkBadges())'));
    assert.ok(got.length >= 3, `expected several unlocks, got ${got}`);
    assert.equal(a.run('gamePopQueue.filter(i => i.kind === "badge").length'), 1);
    a.run('for (let i = gamePopQueue.length - 1; i >= 0; i--) if (gamePopQueue[i].kind !== "badge") gamePopQueue.splice(i, 1);');
    assert.equal(a.run('showNextGamePop()'), true);
    assert.equal(a.document.getElementById('game-pop-kicker').innerText, 'Badges unlocked!');
    assert.match(a.document.getElementById('game-pop-title').innerText, /^\d+ new badges$/);
});

test('badge stats: streaks, protein runs, early bird, scans, variety and future-day exclusion', () => {
    const a = freshApp();
    a.run(`
        appState.targets.protein = 100; appState.targets.fiber = 25; appState.targets.calories = 2000;
        const today = localDateKey();
        for (let i = 0; i < 6; i++) {
            const d = localDateKey(localDayOffset(-i));
            const log = ensureDayLog(d);
            log.meals.breakfast.push({ ...normalizeNutritionObject(${food('Eggs')}), protein: 40, timestamp: '7:30 AM' });
            log.meals.lunch.push({ ...normalizeNutritionObject(${food('Chicken ' + 'x')}), name: 'Chicken ' + i, protein: 60, fiber: 26, calories: 1700 });
        }
        ensureDayLog(localDateKey(localDayOffset(3))).meals.dinner.push(normalizeNutritionObject(${food('Planned')}));
        ensureDayLog(today).meals.snacks.push({ ...normalizeNutritionObject(${food('Bar')}), barcode: '0012345678905' });
        calculateStreak();
    `);
    const s = JSON.parse(a.run('JSON.stringify(computeGameStats())'));
    assert.equal(s.totalFoods, 13, 'future planned day must not count');
    assert.equal(s.bestStreak, 6);
    assert.equal(s.proteinRun, 6);
    assert.equal(s.proteinDays, 6);
    assert.equal(s.fiberDays, 6);
    assert.equal(s.earlyBirdDays, 6);
    assert.equal(s.scans, 1);
    assert.equal(s.distinctFoods, 8); // eggs + 6 chicken variants + bar
    // the 5 past days of 2,000 kcal are bullseyes; today (2,300 kcal, +15%) is not
    assert.equal(s.bullseyeDays, 5);
    const got = JSON.parse(a.run('JSON.stringify(checkBadges())'));
    for (const id of ['first_bite', 'streak_3', 'protein_1', 'protein_5', 'early_bird', 'scanner', 'fiber_3', 'bullseye_1']) {
        assert.ok(got.includes(id), `expected ${id} in ${got}`);
    }
    assert.ok(!got.includes('streak_7'));
});

test('badges sheet: renders earned + locked tiles with progress and detail', () => {
    const a = freshApp();
    a.run(`logFood(${food('Rice')}, 'lunch'); checkBadges(); gamePopQueue.length = 0;`);
    a.run('openBadgesSheet();');
    assert.equal(a.document.getElementById('modal-badges').classes.has('hidden'), false);
    const grid = a.document.getElementById('badges-grid').innerHTML;
    assert.equal((grid.match(/class="gx-tile /g) || []).length, 21);
    assert.equal((grid.match(/gx-tile is-earned/g) || []).length, 1);
    assert.match(grid, /data-badge="first_bite"/);
    assert.equal(a.document.getElementById('badges-summary').innerText, '1 of 21 unlocked');
    assert.match(a.document.getElementById('badge-detail').innerHTML, /Next up/);
    a.run("selectBadge('streak_7');");
    const detail = a.document.getElementById('badge-detail').innerHTML;
    assert.match(detail, /Week Warrior/);
    assert.match(detail, /1\/7/);
    a.run('closeBadgesSheet();');
    assert.equal(a.document.getElementById('modal-badges').classes.has('hidden'), true);
    assert.match(a.run('Object.keys(OVERLAY_CLOSERS).join(",")'), /modal-badges/);
});

test('store: game state persists and is sanitized on load', () => {
    const a = freshApp();
    a.run(`logFood(${food('Kiwi')}, 'snacks'); checkBadges(); saveStateToLocalStorage();`);
    const saved = [...a.storage.values()].find(v => typeof v === 'string' && v.includes('"game"'));
    assert.ok(saved, 'game state should be saved');
    const clean = JSON.parse(a.run(`JSON.stringify(sanitizeGameState({ badges: { first_bite: '2026-10-04', 'bad id!': '2026-10-04', streak_3: 5 }, seeded: true, questCelebrated: 'nope' }))`));
    assert.deepEqual(clean, { badges: { first_bite: '2026-10-04' }, seeded: true });
    assert.deepEqual(JSON.parse(a.run('JSON.stringify(sanitizeGameState(null))')), { badges: {}, seeded: false });
});

test('css: playful block is solid (no blur), handles 320px and reduced motion', () => {
    assert.ok(gxBlock.length > 1000);
    assert.doesNotMatch(gxBlock, /backdrop-filter/);
    assert.match(gxBlock, /@media \(max-width: 350px\)[\s\S]*#daily-quest \.dq-pill-lbl/);
    assert.match(gxBlock, /@media \(prefers-reduced-motion: reduce\)/);
    assert.match(gxBlock, /#daily-quest \.dq-pill\.is-done/);
    assert.match(gxBlock, /\.gx-medal\.is-locked/);
});
