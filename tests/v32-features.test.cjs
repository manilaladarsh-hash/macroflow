const test = require('node:test');
const assert = require('node:assert/strict');
const { app } = require('./harness.cjs');

const plain = value => JSON.parse(JSON.stringify(value));

test('v3.2 Voice meal logging: graceful fallback and mock SpeechRecognition -> offline NLP parse', () => {
    const a = app('2026-12-04T12:00:00Z');

    // 1. Unsupported browser fallback focuses quick input safely without throwing
    assert.equal(a.run('isVoiceLoggingSupported()'), false);
    a.run("toggleVoiceMealLogging('quick')");
    assert.equal(a.document.getElementById('nlp-quick-input').focused, true);

    // 2. Mock browser SpeechRecognition drives live offline NLP parsing and logging
    a.run(`
        window.SpeechRecognition = class MockSpeech {
            constructor() { this.lang = ''; this.interimResults = false; this.continuous = false; this.maxAlternatives = 1; }
            start() {
                if (this.onstart) this.onstart();
                if (this.onresult) {
                    this.onresult({
                        results: [{ isFinal: true, 0: { transcript: '3 eggs, 80g oats, 1 banana' } }]
                    });
                }
            }
            stop() { this._stopped = true; if (this.onend) this.onend(); }
            abort() { this._aborted = true; }
        };
    `);
    assert.equal(a.run('isVoiceLoggingSupported()'), true);
    a.run("toggleVoiceMealLogging('quick')");
    assert.equal(a.document.getElementById('nlp-quick-input').value, '3 eggs, 80g oats, 1 banana');
    assert.ok(a.document.getElementById('nlp-preview-tray').innerHTML.length > 0);

    a.run('submitNaturalQuickLog()');
    assert.equal(a.run('dayTotals().itemCount'), 3);
    assert.ok(a.run('dayTotals().calories') > 450);

    // 3. Describe modal dictation + clean stop on closeDescribeModal()
    a.run("toggleVoiceMealLogging('describe')");
    assert.equal(a.document.getElementById('describe-meal-textarea').value, '3 eggs, 80g oats, 1 banana');
    a.run('closeDescribeModal()');
    assert.equal(a.run('activeSpeechRecognition === null'), true);
});

test('v3.2 Caffeine & bedtime cutoff: 5h half-life decay, sleep alert, CSV export & removal', () => {
    const a = app('2026-12-04T15:00:00Z');
    a.run("setCaffeineBedtime('22:30')");

    const e1 = plain(a.run("quickAddCaffeine('Coffee', 95, '08:00')"));
    assert.equal(a.run('dailyCaffeineTotalMg()'), 95);
    // 95 mg at 08:00 -> 14.5h until 22:30 -> 95 * 0.5^(14.5/5) = ~12.7 mg (sleep-safe!)
    const bedMorning = a.run('projectedBedtimeCaffeineMg()');
    assert.ok(bedMorning >= 11 && bedMorning <= 15, `expected ~13mg, got ${bedMorning}`);
    assert.ok(a.document.getElementById('caffeine-bedtime-pill').className.includes('is-safe'));

    // Late pre-workout at 18:00 pushes bedtime caffeine > 100 mg -> alert + insight warning!
    a.run("quickAddCaffeine('Pre-workout', 200, '18:00')");
    assert.equal(a.run('dailyCaffeineTotalMg()'), 295);
    const bedLate = a.run('projectedBedtimeCaffeineMg()');
    assert.ok(bedLate >= 115 && bedLate <= 128, `expected ~120mg, got ${bedLate}`);
    assert.ok(a.document.getElementById('caffeine-bedtime-pill').className.includes('is-alert'));
    assert.ok(a.document.getElementById('caffeine-curve-svg').innerHTML.includes('<svg'));

    const insights = plain(a.run('buildNutritionInsights()'));
    assert.ok(insights.some(x => x.badge === 'Sleep' && x.html.includes('bedtime caffeine')));

    // CSV export includes Caffeine (mg) column with 295
    const csv = a.run('buildNutritionCsv()');
    assert.ok(csv.includes('Caffeine (mg)'));
    assert.ok(csv.includes(',295,'));

    // Removal works cleanly
    a.run(`removeCaffeineEntry(${JSON.stringify(e1.id)})`);
    assert.equal(a.run('dailyCaffeineTotalMg()'), 200);
});

test('v3.2 Lift PR & Estimated 1RM tracker: Epley math, PR badges, kg/lbs conversion & chart', () => {
    const a = app('2026-12-04T12:00:00Z');
    a.run("appState.bodyProfile.unit = 'lbs'; appState.bodyProfile.weight = 180; appState.weightHistory = [{ date: '2026-12-04', value: 180, unit: 'lbs' }];");

    assert.equal(a.run('computeEpley1RM(225, 1)'), 225);
    assert.equal(a.run('computeEpley1RM(200, 5)'), 233.3);

    a.run("appState.currentDate = '2026-11-20'; document.getElementById('lift-name-select').value = 'Bench Press'; document.getElementById('lift-weight-input').value = '185'; document.getElementById('lift-reps-input').value = '5'; logLiftEntry();");
    a.run("appState.currentDate = '2026-12-04'; document.getElementById('lift-name-select').value = 'Bench Press'; document.getElementById('lift-weight-input').value = '195'; document.getElementById('lift-reps-input').value = '5'; logLiftEntry();");

    assert.equal(a.run('appState.liftHistory.length'), 2);
    assert.ok(a.document.getElementById('lift-pr-grid').innerHTML.includes('227.5'));
    assert.ok(a.document.getElementById('lift-pr-grid').innerHTML.includes('1.26× BW'));
    assert.ok(a.document.getElementById('lift-1rm-chart').innerHTML.includes('<svg'));
    assert.ok(a.document.getElementById('lift-history-list').innerHTML.includes('PR'));

    // Switching profile unit to kg converts displayed 1RM seamlessly
    a.run("appState.bodyProfile.unit = 'kg'; renderLiftTracker();");
    assert.ok(a.document.getElementById('lift-pr-grid').innerHTML.includes('kg'));
});

test('v3.2 Goal Pace Simulator + Refeed Day Type: pace slider, target date, chart forecast & refeed cycling', () => {
    const a = app('2026-12-04T12:00:00Z');
    a.run(`
        appState.bodyProfile = { sex: 'male', age: 28, heightFt: 5, heightIn: 10, heightCm: 178, weight: 180, unit: 'lbs', activityLevel: 'moderate', goal: 'moderate_loss', dietStyle: 'high_protein' };
        appState.targets = { ...appState.targets, calories: 2100, protein: 175, carbs: 195, fats: 65, fiber: 30 };
        appState.weightHistory = [
            { date: '2026-11-20', value: 182, unit: 'lbs' },
            { date: '2026-12-04', value: 180, unit: 'lbs' }
        ];
    `);

    // 1. Refeed day type raises calories to maintenance while protecting protein
    a.run("setDayType('refeed')");
    assert.equal(a.run('getDayType()'), 'refeed');
    const refTargets = plain(a.run('activeTargetsForDate()'));
    assert.ok(refTargets.calories > 2100, `expected refeed > 2100, got ${refTargets.calories}`);
    assert.equal(refTargets.protein, 175);
    assert.ok(refTargets.carbs > 250);
    assert.ok(a.document.getElementById('day-type-badge').innerText.includes('Maintenance refeed'));

    // 2. Interactive Goal Pace Simulator with 1 refeed day/wk + dashed chart forecast
    a.run("document.getElementById('goal-weight-input').value = '168'; setGoalSimRefeedDays(1); onGoalSimPaceInput(0.6); calculateGoalEstimate();");
    const sim = plain(a.run('lastGoalSimulation'));
    assert.equal(sim.refeedDaysPerWeek, 1);
    assert.equal(sim.paceZone, 'sustainable');
    assert.ok(sim.dietDayCalories < sim.dailyCalories && sim.dailyCalories < sim.refeedCalories);
    assert.ok(sim.projectedCurve.length >= 6);
    assert.ok(a.document.getElementById('weight-chart').innerHTML.includes('stroke-dasharray="5 4"'));

    // 3. Apply simulated targets updates appState.targets cleanly
    a.run('applyGoalSimulationTargets()');
    assert.equal(a.run('appState.targets.calories'), sim.dietDayCalories);
    assert.equal(a.run('appState.targets.protein'), sim.protein);
});

test('v3.2 Auto-Scale to Remaining Macros + Feeling & Energy Pattern Insights + Backup Round-Trip', () => {
    const a = app('2026-12-04T12:00:00Z');
    a.run("appState.targets = { ...appState.targets, calories: 2000, protein: 160, carbs: 200, fats: 65, fiber: 28 };");
    // Log 100g protein & 1200 kcal -> 60g protein & 800 kcal remaining
    a.run("logFood({ name: 'Morning Bowl', calories: 1200, protein: 100, carbs: 130, fats: 30, fiber: 12, servingSize: 1, servingUnit: 'bowl' }, 'breakfast');");

    // 1. Open Food Review for Chicken Breast (31g protein / 165 kcal per 100g)
    const chicken = { name: 'Chicken Breast (Cooked)', calories: 165, protein: 31, carbs: 0, fats: 3.6, fiber: 0, servingSize: 100, servingUnit: 'g' };
    a.run(`openFoodReview(${JSON.stringify(chicken)}, { meal: 'dinner' })`);
    assert.ok(a.document.getElementById('review-fit-pills').innerHTML.includes('Fit remaining 60g protein'));

    a.run("autoScaleReviewPortion('protein')");
    const scaledAmt = Number(a.document.getElementById('review-amount').value);
    // ~195 g gives ~60.5 g protein
    assert.ok(scaledAmt >= 185 && scaledAmt <= 205, `expected ~195g, got ${scaledAmt}`);
    const scaledPro = Number(a.document.getElementById('review-protein').innerText);
    assert.ok(scaledPro >= 57 && scaledPro <= 64, `expected ~60g protein, got ${scaledPro}`);

    // 2. Auto-scale saved recipe to fit remaining protein
    a.run(`appState.savedMeals = [{ id: 'rec_test', name: 'Turkey Chili', servings: 2, items: [{ name: 'Turkey', calories: 600, protein: 80, carbs: 40, fats: 12, fiber: 10, servingSize: 1, servingUnit: 'pot' }] }];`);
    a.run("autoScaleRecipePortion('rec_test', 'protein', 'dinner')");
    // Remaining 60g protein / (40g per serving) = 1.5 servings logged!
    assert.ok(a.run('dayTotals().protein') >= 158 && a.run('dayTotals().protein') <= 162);

    // 3. Feeling & Energy Pattern Insights across tagged history
    a.run(`
        const makeMeal = (cal, pro, carb) => ({ breakfast: [{ id: 'm', name: 'Day Food', calories: cal, protein: pro, carbs: carb, fats: 55, fiber: 25, servingSize: 1, servingUnit: 'day' }], lunch: [], dinner: [], snacks: [] });
        appState.dailyLogs['2026-12-01'] = { meals: makeMeal(2200, 175, 240), water: 2.5, feelingTags: ['High energy', 'Great workout'], caffeine: [{ id: 'c1', name: 'Coffee', mg: 95, time: '08:00' }] };
        appState.dailyLogs['2026-12-02'] = { meals: makeMeal(2180, 170, 235), water: 2.5, feelingTags: ['Well rested', 'High energy'], caffeine: [{ id: 'c2', name: 'Coffee', mg: 95, time: '08:30' }] };
        appState.dailyLogs['2026-11-29'] = { meals: makeMeal(1750, 125, 140), water: 1.5, feelingTags: ['Low energy', 'Poor sleep'], caffeine: [{ id: 'c3', name: 'Pre', mg: 220, time: '18:30' }] };
        appState.dailyLogs['2026-11-30'] = { meals: makeMeal(1700, 120, 130), water: 1.5, feelingTags: ['Hungry', 'Poor sleep'], caffeine: [{ id: 'c4', name: 'Pre', mg: 200, time: '19:00' }] };
    `);
    const patterns = plain(a.run('buildFeelingPatternInsights(30)'));
    assert.equal(patterns.length, 2);
    assert.ok(patterns.some(p => p.badge === 'Pattern' && p.html.includes('protein') && p.html.includes('carbs')));
    assert.ok(patterns.some(p => p.badge === 'Sleep' && p.html.includes('bedtime caffeine')));

    // 4. migrateAndSanitizeState preserves all new v3.2 fields cleanly on JSON backup round-trip
    a.run("setDayType('refeed'); quickAddCaffeine('Espresso', 65, '09:00'); appState.liftHistory = [{ id: 'l1', date: '2026-12-04', lift: 'Squat', weight: 225, unit: 'lbs', reps: 5 }];");
    const restored = plain(a.run('migrateAndSanitizeState(JSON.parse(JSON.stringify(appState)))'));
    assert.equal(restored.dailyLogs[restored.currentDate].dayType, 'refeed');
    assert.equal(restored.dailyLogs[restored.currentDate].caffeine.length, 1);
    assert.equal(restored.liftHistory.length, 1);
    assert.equal(restored.settings.bedtime, '22:30');
    assert.equal(restored.settings.caffeineLimitMg, 400);
});
