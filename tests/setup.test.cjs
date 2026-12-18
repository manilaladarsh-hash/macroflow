const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { app } = require('./harness.cjs');

const plain = value => JSON.parse(JSON.stringify(value));

test('the app makes no sound', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    assert.doesNotMatch(html, /AudioContext|audioEngine|playNotification/);
});

test('targets: Mifflin-St Jeor maintenance, goal adjustment, protein 1 g/lb, fat 0.35 g/lb', () => {
    const a = app();
    // 30-year-old woman, 165 cm, 60 kg, moderately active, recomp (−15%)
    const r = plain(a.run(`computeTargets({ sex: 'female', age: 30, heightCm: 165, weightLbs: 60 * LB_PER_KG, activity: 'moderate', goal: 'recomp' })`));
    assert.equal(r.bmr, 1320);               // 600 + 1031.25 − 150 − 161
    assert.equal(r.tdee, 2046);              // × 1.55
    assert.equal(r.calories, 1739);          // × 0.85
    assert.equal(r.protein, 132);
    assert.equal(r.fats, 46);
    assert.equal(r.carbs, Math.round((1739 - 132 * 4 - 46 * 9) / 4));
});

test('Settings shows and saves the profile weight in kilograms for kg users', () => {
    const a = app();
    a.run(`appState.bodyProfile = { ...appState.bodyProfile, unit: 'kg', weight: 165.3 }; openSettingsModal();`);
    const field = a.document.getElementById('settings-profile-weight');
    assert.equal(a.document.getElementById('settings-profile-weight-label').innerText, 'Weight kg');
    assert.equal(field.value, 75);           // 165.3 lb
    field.value = '80';
    a.run('closeSettingsModal()');
    assert.equal(a.run('appState.bodyProfile.weight'), 176.4); // stored in lb
    // Switching the unit converts the number already typed.
    a.run(`openSettingsModal(); document.getElementById('settings-weight-unit').value = 'lbs'; onSettingsWeightUnitChange();`);
    assert.equal(a.document.getElementById('settings-profile-weight-label').innerText, 'Weight lbs');
    assert.equal(field.value, 176.4);
});

test('first-run card: shown to new users, hidden for people who already logged food, and sets targets', () => {
    const fresh = app();
    fresh.run('applyInitialUI(); renderAll();');
    assert.equal(fresh.document.getElementById('setup-card').classes.has('hidden'), false);

    const existing = app();
    existing.run(`appState.dailyLogs[appState.currentDate] = { meals: { breakfast: [{ id: 'x', name: 'Toast', calories: 80 }], lunch: [], dinner: [], snacks: [] }, water: 0 };
        delete appState.onboarded; applyInitialUI(); renderAll();`);
    assert.equal(existing.document.getElementById('setup-card').classes.has('hidden'), true);

    const a = app();
    a.run('applyInitialUI(); openWelcome();');
    const set = (id, v) => { a.document.getElementById(id).value = v; };
    a.run('renderWelcomePreview()');
    assert.equal(a.document.getElementById('welcome-apply').disabled, true); // nothing entered yet
    set('welcome-sex', 'female'); set('welcome-age', '30'); set('welcome-height-cm', '165'); set('welcome-weight-kg', '60');
    set('welcome-activity', 'moderate'); set('welcome-goal', 'recomp');
    a.run('renderWelcomePreview()');
    assert.equal(a.document.getElementById('welcome-apply').disabled, false);
    assert.match(a.document.getElementById('welcome-result').innerHTML, /1,740 kcal/); // from the weight rounded to 132.3 lb
    a.run('applyWelcome()');
    assert.equal(a.run('appState.targets.calories'), 1740);
    assert.deepEqual(plain(a.run('[appState.bodyProfile.unit, appState.bodyProfile.weight, appState.bodyProfile.heightFt, appState.bodyProfile.heightIn]')), ['kg', 132.3, 5, 5]);
    assert.equal(a.run('appState.onboarded'), true);
    assert.equal(a.document.getElementById('setup-card').classes.has('hidden'), true);
});

test('"Skip for now" hides the card for good', () => {
    const a = app();
    a.run('applyInitialUI(); renderAll(); openWelcome(); skipWelcome();');
    assert.equal(a.run('appState.onboarded'), true);
    assert.equal(a.document.getElementById('setup-card').classes.has('hidden'), true);
});

test('first-run bootstrap opens height/weight/goal setup immediately on brand-new install', () => {
    const fresh = app();
    fresh.run('bootstrapMacroFlow();');
    assert.equal(fresh.document.getElementById('modal-welcome').classes.has('hidden'), false);
    assert.equal(fresh.document.getElementById('welcome-apply').disabled, true);
    assert.equal(fresh.document.getElementById('welcome-goal-weight-unit').innerText, 'kg');
});

test('first-run setup converts typed height, weight, and goal weight cleanly when toggling kg·cm and lb·ft', () => {
    const a = app();
    a.run('bootstrapMacroFlow();');
    const set = (id, v) => { a.document.getElementById(id).value = v; };
    set('welcome-sex', 'male');
    set('welcome-age', '29');
    set('welcome-height-cm', '175');
    set('welcome-weight-kg', '75');
    set('welcome-goal-weight', '70');

    a.run(`setWelcomeUnits('us');`);
    assert.equal(a.document.getElementById('welcome-goal-weight-unit').innerText, 'lb');
    assert.equal(Number(a.document.getElementById('welcome-height-ft').value), 5);
    assert.equal(Number(a.document.getElementById('welcome-height-in').value), 9);
    assert.equal(Number(a.document.getElementById('welcome-weight-lb').value), 165.3);
    assert.equal(Number(a.document.getElementById('welcome-goal-weight').value), 154.3);

    a.run(`setWelcomeUnits('metric');`);
    assert.equal(a.document.getElementById('welcome-goal-weight-unit').innerText, 'kg');
    assert.equal(Number(a.document.getElementById('welcome-height-cm').value), 175);
    assert.equal(Number(a.document.getElementById('welcome-weight-kg').value), 75);
    assert.equal(Number(a.document.getElementById('welcome-goal-weight').value), 70);
});

test('applyWelcome persists goalWeight, initial weigh-in, and age/sex-matched RDA micronutrients', () => {
    // 30yo female -> female_19_50 (iron 18, calcium 1000)
    const f = app();
    f.run('bootstrapMacroFlow();');
    const setF = (id, v) => { f.document.getElementById(id).value = v; };
    setF('welcome-sex', 'female');
    setF('welcome-age', '30');
    setF('welcome-height-cm', '165');
    setF('welcome-weight-kg', '60');
    setF('welcome-goal-weight', '56');
    setF('welcome-activity', 'moderate');
    setF('welcome-goal', 'recomp');
    f.run('applyWelcome();');
    assert.equal(f.document.getElementById('modal-welcome').classes.has('hidden'), true);
    assert.equal(f.document.getElementById('setup-card').classes.has('hidden'), true);
    assert.equal(f.run('appState.onboarded'), true);
    assert.equal(f.run('appState.goalWeight'), 56);
    assert.equal(f.run('appState.targets.iron'), 18);
    assert.equal(f.run('appState.targets.calcium'), 1000);
    assert.equal(f.run('appState.weightHistory.length'), 1);

    // 30yo male -> male_19_50 (iron 8, zinc 11)
    const m = app();
    m.run('bootstrapMacroFlow();');
    const setM = (id, v) => { m.document.getElementById(id).value = v; };
    setM('welcome-sex', 'male');
    setM('welcome-age', '30');
    setM('welcome-height-cm', '180');
    setM('welcome-weight-kg', '80');
    setM('welcome-goal-weight', '75');
    m.run('applyWelcome();');
    assert.equal(m.run('appState.goalWeight'), 75);
    assert.equal(m.run('appState.targets.iron'), 8);
    assert.equal(m.run('appState.targets.zinc'), 11);

    // 55yo female -> female_51_plus (iron 8, calcium 1200)
    const f55 = app();
    f55.run('bootstrapMacroFlow();');
    const setF55 = (id, v) => { f55.document.getElementById(id).value = v; };
    setF55('welcome-sex', 'female');
    setF55('welcome-age', '55');
    setF55('welcome-height-cm', '162');
    setF55('welcome-weight-kg', '64');
    f55.run('applyWelcome();');
    assert.equal(f55.run('appState.targets.iron'), 8);
    assert.equal(f55.run('appState.targets.calcium'), 1200);
});

test('returning users (saved profile, skipped setup, or logged food) do NOT auto-open setup sheet', () => {
    // 1. Saved onboarded profile in localStorage
    const returning = app();
    returning.run(`localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify({ onboarded: true, targets: { calories: 2100 } })); bootstrapMacroFlow();`);
    assert.equal(returning.document.getElementById('modal-welcome').classes.has('hidden'), true);

    // 2. Skipped setup persisted in localStorage
    const skipped = app();
    skipped.run('bootstrapMacroFlow(); skipWelcome();');
    const savedAfterSkip = skipped.run('localStorage.getItem(LOCAL_STORAGE_KEY)');
    const nextSession = app();
    nextSession.run(`localStorage.setItem(LOCAL_STORAGE_KEY, ${JSON.stringify(savedAfterSkip)}); bootstrapMacroFlow();`);
    assert.equal(nextSession.document.getElementById('modal-welcome').classes.has('hidden'), true);

    // 3. Returning user with logged food but no explicit onboarded flag
    const logged = app();
    logged.run(`localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify({ dailyLogs: { '2026-12-14': { meals: { breakfast: [{ id: 'a1', name: 'Oats', calories: 150 }], lunch: [], dinner: [], snacks: [] }, water: 0 } } })); bootstrapMacroFlow();`);
    assert.equal(logged.document.getElementById('modal-welcome').classes.has('hidden'), true);
});

test('loadSampleWeekDemo dismisses the auto-opened first-run setup sheet cleanly', () => {
    const a = app();
    a.run('bootstrapMacroFlow();');
    assert.equal(a.document.getElementById('modal-welcome').classes.has('hidden'), false);
    a.run('loadSampleWeekDemo();');
    assert.equal(a.document.getElementById('modal-welcome').classes.has('hidden'), true);
    assert.equal(a.run('appState.onboarded'), true);
});

test('expanded goal presets (cutting, maintenance, reverse diet, slow/lean/standard/aggressive bulking) match across WASM, Strict-CSP, Welcome & Settings', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    const goals = [
        ['aggressive', 0.75],
        ['moderate_loss', 0.80],
        ['recomp', 0.85],
        ['mild_cut', 0.90],
        ['maintenance', 1.00],
        ['reverse_diet', 1.03],
        ['slow_bulk', 1.05],
        ['lean_bulk', 1.10],
        ['bulk', 1.15],
        ['aggressive_bulk', 1.20],
    ];

    // Both Welcome and Settings dropdowns expose all 10 grouped options
    for (const selId of ['welcome-goal', 'settings-profile-goal']) {
        const m = html.match(new RegExp(`<select id="${selId}"[\\s\\S]*?<\\/select>`));
        assert.ok(m, `missing select#${selId}`);
        for (const [val] of goals) {
            assert.match(m[0], new RegExp(`value="${val}"`), `select#${selId} missing option ${val}`);
        }
        assert.match(m[0], /Muscle Gain &amp; Bulking/);
    }

    // Exact WASM === Strict-CSP JS fallback parity and strict monotonic calorie progression
    const wasmApp = app();
    const cspApp = app({ disableWasm: true });
    let prevCal = 0;
    for (const [goal, mult] of goals) {
        const expr = `computeTargets({ sex: 'male', age: 28, heightCm: 178, weightLbs: 170, activity: 'moderate', goal: '${goal}', dietStyle: 'balanced' })`;
        const w = plain(wasmApp.run(expr));
        const j = plain(cspApp.run(expr));
        assert.deepEqual(w, j, `WASM/CSP mismatch for goal=${goal}`);
        assert.ok(Math.abs(w.calories - Math.round(w.tdee * mult)) <= 1, `unexpected calories ${w.calories} vs ${Math.round(w.tdee * mult)} for goal=${goal}`);
        assert.ok(w.calories > prevCal, `calories must strictly increase at goal=${goal}`);
        assert.ok(4 * w.protein + 9 * w.fats <= w.calories);
        prevCal = w.calories;
    }

    // Applying Bulking (+15%) in Settings updates targets, profile summary headline, and live goal hint immediately
    wasmApp.run(`openSettingsModal();`);
    wasmApp.document.getElementById('settings-weight-unit').value = 'kg';
    wasmApp.run(`onSettingsWeightUnitChange();`);
    wasmApp.document.getElementById('settings-profile-sex').value = 'male';
    wasmApp.document.getElementById('settings-profile-age').value = '28';
    wasmApp.document.getElementById('settings-profile-height-cm').value = '178';
    wasmApp.document.getElementById('settings-profile-weight').value = '77';
    wasmApp.document.getElementById('settings-profile-activity').value = 'moderate';
    wasmApp.document.getElementById('settings-profile-goal').value = 'bulk';
    wasmApp.document.getElementById('settings-diet-style').value = 'high_protein';
    wasmApp.run(`calculateTDEETargets();`);

    assert.equal(wasmApp.run('appState.bodyProfile.goal'), 'bulk');
    assert.match(wasmApp.document.getElementById('settings-profile-headline').innerText, /Bulking \(Standard\) · High Protein/);
    assert.match(wasmApp.document.getElementById('settings-profile-goal-hint').innerText, /\+15% bulking surplus/);
    const bulkCal = wasmApp.run('appState.targets.calories');

    wasmApp.document.getElementById('settings-profile-goal').value = 'aggressive_bulk';
    wasmApp.run(`calculateTDEETargets();`);
    assert.equal(wasmApp.run('appState.bodyProfile.goal'), 'aggressive_bulk');
    assert.match(wasmApp.document.getElementById('settings-profile-headline').innerText, /Bulking \(Aggressive\)/);
    assert.ok(wasmApp.run('appState.targets.calories') > bulkCal, 'aggressive_bulk must exceed standard bulk calories');
});
