const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { app } = require('./harness.cjs');

const plain = value => JSON.parse(JSON.stringify(value));
const json = value => JSON.stringify(value);

test('zero-CDN static architecture: pre-rendered shell, desktop rail, and trimmed service worker', () => {
    const root = path.join(__dirname, '..');
    const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
    const css = fs.readFileSync(path.join(root, 'styles', 'app.css'), 'utf8');

    assert.doesNotMatch(html, /cdn\.tailwindcss\.com|cdnjs\.cloudflare\.com/);
    assert.match(html, /id="desktop-rail"/);
    assert.match(html, /id="tab-content-nutrition"/);
    assert.match(html, /id="secondary-macros-strip"/);
    assert.doesNotMatch(html, /<i class="fa-/);

    assert.match(sw, /styles\/app\.css/);
    assert.doesNotMatch(sw, /pkg\/macroflow_core\.wasm/);
    assert.doesNotMatch(sw, /cdn\.tailwindcss\.com/);

    // No purple-on-dark cliché tokens; --ai uses warm ochre/amber, and chart SVG scaling stays strictly scoped
    assert.match(css, /--ai:\s*#(9a6324|d49b4b|d97706|f59e0b)/i);
    assert.doesNotMatch(css, /#af52de|#bf5af2/i);
    assert.match(css, /\.chart\s*>\s*svg\s*\{/);
});

test('UTF-8 safety: accented queries, numeric pc counts, and Unicode shortcut units never panic Wasm', () => {
    const a = app();
    for (const q of ['café latte', 'jalapeño cheddar', 'açaí bowl', 'crème fraîche', '🥑 toast']) {
        const norm = plain(a.run(`normalizeSmartSearchQuery(${json(q)})`));
        assert.equal(typeof norm.normalized, 'string');
        const hits = plain(a.run(`localFuzzyMatches(${json(q)})`));
        assert.equal(Array.isArray(hits), true);
    }

    // "2 pc chicken" must NOT expand "pc" into "President's Choice"
    const countQuery = plain(a.run("normalizeSmartSearchQuery('2 pc chicken')"));
    assert.doesNotMatch(countQuery.normalized, /President's Choice/);
    const brandQuery = plain(a.run("normalizeSmartSearchQuery('pc greek yogurt')"));
    assert.match(brandQuery.normalized, /President's Choice/);

    // Unicode characters in Shortcut values & ISO-like strings never panic
    assert.doesNotThrow(() => a.run(`parseShortcutValue('75.4 kg —', 'weight')`));
    assert.doesNotThrow(() => a.run(`parseShortcutValue('100 µg', 'weight')`));
    assert.doesNotThrow(() => a.run(`parseHealthDate('2026-10-0µ')`));
});

test('fresh state has zero fake seed weigh-ins and onboarding records initial real weight', () => {
    const a = app();
    assert.deepEqual(plain(a.run('appState.weightHistory')), []);
    assert.deepEqual(plain(a.run('appState.strengthHistory')), []);

    a.run('applyInitialUI(); openWelcome();');
    const set = (id, v) => { a.document.getElementById(id).value = v; };
    set('welcome-sex', 'female');
    set('welcome-age', '28');
    set('welcome-height-cm', '168');
    set('welcome-weight-kg', '62.5');
    set('welcome-activity', 'moderate');
    set('welcome-goal', 'maintenance');
    set('welcome-diet-style', 'high_protein');
    a.run('applyWelcome()');

    const weights = plain(a.run('appState.weightHistory'));
    assert.equal(weights.length, 1);
    assert.equal(weights[0].value, 62.5);
    assert.equal(weights[0].unit, 'kg');
    assert.equal(Math.round(a.run('currentWeightKg()') * 10) / 10, 62.5);

    // Past 7 days of Apple Health weights are no longer blocked by fake seed entries
    const y = a.run('localDateKey(localDayOffset(-2))');
    a.run(`applyShortcutSync(parseShortcutPayload('MacroFlow Health v1\\nweight;' + ${json(y)} + ';62.8 kg'))`);
    assert.equal(a.run('appState.weightHistory.length'), 2);
});

test('expanded nutrients: Fiber, Sugar, Saturated Fat, Net Carbs, USDA Vit A/D fixes, and verified staples', () => {
    const a = app();

    // Staples DB has 145+ unique items, 0 duplicates, and real micronutrients on Soy Sauce & Bell Pepper
    const staples = plain(a.run('rustWasm.fullStapleFoods()'));
    assert.equal(staples.length >= 130, true);
    const names = staples.map(s => s.name.toLowerCase());
    assert.equal(new Set(names).size, names.length, 'staple foods should contain zero duplicates');

    const soySauce = staples.find(s => /soy sauce/i.test(s.name));
    assert.ok(soySauce && soySauce.micros.sodium > 4000, 'Soy sauce should have realistic sodium (>4000 mg)');
    const redPepper = staples.find(s => /bell pepper.*red|red bell pepper/i.test(s.name));
    assert.ok(redPepper && redPepper.micros.vitc > 100, 'Red bell pepper should have realistic Vitamin C (>100 mg)');
    const avocado = staples.find(s => /avocado/i.test(s.name));
    assert.ok(avocado && avocado.fiber >= 6, 'Avocado should include dietary fiber');

    // Lossless secondary macro scaling
    const chia = { name: 'Chia Seeds', calories: 486, protein: 16.5, carbs: 42.1, fats: 30.7, fiber: 34.4, sugar: 0, saturatedFat: 3.3, servingSize: 100, servingUnit: 'g' };
    const tbsp = plain(a.run(`scaleFoodPortion(${json(chia)}, 15)`));
    assert.equal(tbsp.fiber, 5.2);
    assert.equal(tbsp.saturatedFat, 0.5);
    assert.equal(tbsp.netCarbs, 1.1);
    const back = plain(a.run(`scaleFoodPortion(${json(tbsp)}, 100)`));
    assert.equal(back.fiber, 34.4);
    assert.equal(back.saturatedFat, 3.3);

    // USDA Vitamin D (1114 mcg + 1110 IU present together must NOT divide 1114 by 40) & Vitamin A RAE (1106)
    const usdaSalmon = plain(a.run(`normalizeUSDANutrients({
        description: 'SALMON, ATLANTIC',
        foodNutrients: [
            { nutrientId: 1008, value: 208 },
            { nutrientId: 1003, value: 20.4 },
            { nutrientId: 1005, value: 0 },
            { nutrientId: 1004, value: 13.4 },
            { nutrientId: 1258, value: 3.1 },
            { nutrientId: 1114, value: 11.0 },
            { nutrientId: 1110, value: 440 },
            { nutrientId: 1106, value: 50 },
            { nutrientId: 1104, value: 167 }
        ]
    })`));
    assert.equal(usdaSalmon.micros.vitd, 11);
    assert.equal(usdaSalmon.micros.vita, 50);
    assert.equal(usdaSalmon.saturatedFat, 3.1);

    // Open Food Facts salt_100g fallback when sodium_100g is absent
    const offBread = plain(a.run(`foodFromOpenFoodFactsProduct({
        code: '12345678',
        product_name: 'Sourdough Loaf',
        nutriments: { 'energy-kcal_100g': 250, proteins_100g: 9, carbohydrates_100g: 48, fat_100g: 1.5, fiber_100g: 4.2, sugars_100g: 1.8, 'saturated-fat_100g': 0.3, salt_100g: 1.25 }
    })`));
    assert.equal(offBread.fiber, 4.2);
    assert.equal(offBread.sugar, 1.8);
    assert.equal(offBread.saturatedFat, 0.3);
    assert.equal(offBread.netCarbs, 43.8);
    assert.equal(offBread.micros.sodium, 500); // 1.25 g salt * 0.4 = 500 mg sodium
});

test('diet styles, macro-overflow clamping on aggressive cuts, and Adaptive TDEE coaching check-in', () => {
    const a = app();

    // High-weight aggressive cut must NEVER prescribe protein+fat exceeding total calories
    const clamped = plain(a.run(`computeTargets({ sex: 'female', age: 40, heightCm: 160, weightLbs: 280, activity: 'sedentary', goal: 'aggressive', dietStyle: 'balanced' })`));
    const macroKcal = clamped.protein * 4 + clamped.carbs * 4 + clamped.fats * 9;
    assert.ok(clamped.protein * 4 + clamped.fats * 9 <= clamped.calories, `P+F kcal (${clamped.protein * 4 + clamped.fats * 9}) must not exceed ${clamped.calories}`);
    assert.ok(Math.abs(macroKcal - clamped.calories) <= 15);
    assert.ok(clamped.fiber >= 20);

    // Keto preset keeps net/total carbs low and shifts energy to fats
    const keto = plain(a.run(`computeTargets({ sex: 'male', age: 30, heightCm: 180, weightLbs: 180, activity: 'moderate', goal: 'maintenance', dietStyle: 'keto' })`));
    assert.ok(keto.carbs <= 35, `Keto carbs (${keto.carbs}) should be <= 35 g`);
    assert.ok(keto.fats > 120);

    // Adaptive TDEE converges when eating 2500 kcal/day with stable weight (true TDEE ~2500 vs baseline ~2000)
    a.run(`
        appState.bodyProfile = { sex: 'female', age: 30, heightFt: 5, heightIn: 5, heightCm: 165, weight: 132.3, unit: 'kg', activityLevel: 'sedentary', goal: 'maintenance', dietStyle: 'balanced' };
        appState.weightHistory = [];
        for (let i = 16; i >= 1; i--) {
            const d = localDateKey(localDayOffset(-i));
            appState.dailyLogs[d] = { meals: { breakfast: [{ id: 'f' + i, name: 'Meal', calories: 2500, protein: 140, carbs: 260, fats: 95, servingSize: 1, servingUnit: 'serving' }], lunch: [], dinner: [], snacks: [] }, water: 2 };
            if (i % 2 === 0) appState.weightHistory.push({ date: d, value: 60.0, unit: 'kg', source: 'manual' });
        }
        // Partial day (<500 kcal) should be skipped as an incomplete log outlier
        const outlierDay = localDateKey(localDayOffset(-17));
        appState.dailyLogs[outlierDay] = { meals: { breakfast: [{ id: 'tiny', name: 'Coffee', calories: 45, protein: 1, carbs: 2, fats: 2, servingSize: 1, servingUnit: 'serving' }], lunch: [], dinner: [], snacks: [] }, water: 0 };
    `);

    const report = plain(a.run('getAdaptiveCoachingReport()'));
    assert.ok(report.estimatedTdee > report.baselineTdee + 250, `Expected adaptive TDEE (${report.estimatedTdee}) to rise toward 2500 above baseline (${report.baselineTdee})`);
    assert.equal(report.partialDaysSkipped, 1);
    assert.equal(report.checkInReady, true);

    a.run('acceptCoachingCheckIn()');
    assert.equal(a.run('appState.targets.calories'), report.recommended.calories);
    assert.equal(a.run('appState.settings.lastCoachingCheckIn'), a.run('localDateKey()'));
});

test('Upper Limit (UL) micronutrient warnings and Carb display mode toggle', () => {
    const a = app();
    a.run(`
        initializeMicronutrientsUI();
        logFood({ name: 'Beef Liver + Fiber Bowl', calories: 450, protein: 40, carbs: 50, fats: 10, fiber: 18, sugar: 6, saturatedFat: 3, servingSize: 100, servingUnit: 'g', micros: { vita: 4200, iron: 52 } }, 'lunch', { silent: true });
        renderAll();
    `);
    assert.equal(String(a.document.getElementById('fiber-logged').innerText), '18');
    assert.equal(String(a.document.getElementById('netcarbs-logged').innerText), '32');
    assert.equal(String(a.document.getElementById('carbs-logged').innerText), '50');

    // Toggle to Net Carbs mode
    a.run('toggleCarbDisplayMode()');
    assert.equal(String(a.document.getElementById('carbs-logged').innerText), '32');
    a.run('toggleCarbDisplayMode()');
    assert.equal(String(a.document.getElementById('carbs-logged').innerText), '50');

    // Vitamin A (4200 mcg > 3000 mcg UL) renders Over UL warning badge and danger bar
    assert.match(a.document.getElementById('ul-vita').innerHTML, /Over UL \(3000 mcg\)/);
    assert.equal(a.document.getElementById('bar-vita').style.background, 'var(--danger)');
});

test('scalable recipes, custom food CRUD, and unified typo-tolerant offline search', () => {
    const a = app();

    // Create a custom food, then edit it in place, then search it with a typo
    a.run(`
        openCustomFoodModal();
        document.getElementById('custom-food-name').value = 'Protein Pancakes';
        document.getElementById('custom-food-size').value = '120';
        document.getElementById('custom-food-unit').value = 'g';
        document.getElementById('custom-food-calories').value = '320';
        document.getElementById('custom-food-protein').value = '28';
        document.getElementById('custom-food-carbs').value = '34';
        document.getElementById('custom-food-fats').value = '7';
        document.getElementById('custom-food-fiber').value = '5';
        saveCustomFood();
    `);
    assert.equal(a.run('appState.customPacks.length'), 1);
    const customId = a.run('appState.customPacks[0].id');

    a.run(`
        editCustomFood(${json(customId)});
        document.getElementById('custom-food-calories').value = '340';
        saveCustomFood();
    `);
    assert.equal(a.run('appState.customPacks.length'), 1);
    assert.equal(a.run('appState.customPacks[0].calories'), 340);
    assert.equal(a.run('appState.customPacks[0].fiber'), 5);

    // Logging a custom food creates an entry_* copy in foodFrequency; findCustomPackForFood still resolves its custom ID
    a.run('logFood(appState.customPacks[0], "breakfast", { silent: true }); renderOftenLoggedSection("breakfast");');
    assert.equal(a.run('findCustomPackForFood(appState.foodFrequency["protein pancakes"].food).id'), customId);

    // Batch-cooked 4-serving recipe logged as 0.5 servings scales by 1/8 of batch total
    a.run(`
        logFood({ name: 'Ground Beef Chili Batch', calories: 1600, protein: 140, carbs: 100, fats: 64, fiber: 24, servingSize: 800, servingUnit: 'g' }, 'dinner', { silent: true });
        openSaveMealModal('dinner');
        document.getElementById('save-meal-name').value = 'Batch Chili';
        document.getElementById('save-meal-servings').value = '4';
        confirmSaveMeal();
    `);
    const recipeId = a.run('appState.savedMeals[0].id');
    assert.equal(a.run('appState.savedMeals[0].servings'), 4);

    // Log 1 serving (should be 400 kcal = 1/4 of 1600 kcal batch) and 0.5 servings (200 kcal)
    a.run(`logSavedMeal(${json(recipeId)}, 'lunch', 1)`);
    assert.equal(a.run('appState.dailyLogs[appState.currentDate].meals.lunch[0].calories'), 400);
    assert.equal(a.run('appState.dailyLogs[appState.currentDate].meals.lunch[0].fiber'), 6);
    a.run(`logSavedMeal(${json(recipeId)}, 'snacks', 0.5)`);
    assert.equal(a.run('appState.dailyLogs[appState.currentDate].meals.snacks[0].calories'), 200);

    // Unified local search finds Saved Recipes, Custom Foods, and typo-tolerant staples ("chiken", "avacado")
    const chiliSearch = plain(a.run("searchLocalUnified('Batch Chili')"));
    assert.equal(chiliSearch.meals.length, 1);
    const typoChicken = plain(a.run("searchLocalUnified('chiken breast')"));
    assert.ok(typoChicken.foods.some(f => /chicken/i.test(f.name)), 'Typo "chiken" should match Chicken staples');
    const typoAvocado = plain(a.run("searchLocalUnified('avacado')"));
    assert.ok(typoAvocado.foods.some(f => /avocado/i.test(f.name)), 'Typo "avacado" should match Avocado');

    // Delete custom food
    a.run(`editCustomFood(${json(customId)}); deleteCustomFood();`);
    assert.equal(a.run('appState.customPacks.length'), 0);
});

test('unit-safe kg/lbs weight stats, weigh-in CRUD, Apple Health export.xml, themes, and safe backup import', async () => {
    const a = app();

    // Mixed lbs + kg entries in weightHistory convert accurately to kg without raw subtraction bugs
    a.run(`
        appState.bodyProfile.unit = 'kg';
        appState.weightHistory = [
            { date: localDateKey(localDayOffset(-7)), value: 176.37, unit: 'lbs', source: 'import' }, // 80.0 kg
            { date: localDateKey(), value: 79.0, unit: 'kg', source: 'manual' }
        ];
        renderProgressTab();
    `);
    assert.match(a.document.getElementById('weight-change-summary').innerHTML, /[−-]1(\.0)?\s*(<small>)?kg/);
    assert.doesNotMatch(a.document.getElementById('weekly-averages-table-body').innerHTML, /176/);

    // Log weigh-in on a specific past date and delete it
    const pastDate = a.run('localDateKey(localDayOffset(-3))');
    a.document.getElementById('weight-log-date').value = pastDate;
    a.document.getElementById('weight-log-input').value = '79.4';
    a.run('logCurrentWeight()');
    assert.equal(a.run(`appState.weightHistory.some(w => w.date === ${json(pastDate)} && w.value === 79.4)`), true);
    a.run(`deleteWeightEntry(${json(pastDate)})`);
    assert.equal(a.run(`appState.weightHistory.some(w => w.date === ${json(pastDate)})`), false);

    // Apple Health export.xml streaming parser
    const xml = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<HealthData locale="en_US">',
        ' <Record type="HKQuantityTypeIdentifierStepCount" unit="count" startDate="2026-10-02 09:00:00 -0400" value="6200"/>',
        ' <Record type="HKQuantityTypeIdentifierStepCount" unit="count" startDate="2026-10-02 15:00:00 -0400" value="3100"/>',
        ' <Record type="HKQuantityTypeIdentifierActiveEnergyBurned" unit="kcal" startDate="2026-10-02 18:00:00 -0400" value="540"/>',
        ' <Record type="HKQuantityTypeIdentifierBasalEnergyBurned" unit="kcal" startDate="2026-10-02 18:00:00 -0400" value="1560"/>',
        ' <Record type="HKQuantityTypeIdentifierBodyMass" unit="kg" startDate="2026-10-02 07:30:00 -0400" value="78.6"/>',
        ' <Record type="HKQuantityTypeIdentifierBodyFatPercentage" unit="%" startDate="2026-10-02 07:30:00 -0400" value="0.164"/>',
        '</HealthData>'
    ].join('\n');
    const parsedXml = plain(a.run(`mergeHealthResults([parseHealthFile('export.xml', ${json(xml)})])`));
    assert.equal(parsedXml.origin, 'apple-health');
    assert.equal(parsedXml.days['2026-10-02'].steps, 9300);
    assert.equal(parsedXml.days['2026-10-02'].total, 2100);
    assert.equal(parsedXml.days['2026-10-02'].weight, 78.6);
    assert.equal(parsedXml.days['2026-10-02'].bodyFat, 16.4);

    // Theme switching persists in appState.settings.theme
    a.run("setThemePreference('dark')");
    assert.equal(a.run('appState.settings.theme'), 'dark');

    // Importing a backup while Settings is open must NOT be overwritten when closing Settings!
    a.run(`
        appState.targets.calories = 1800;
        appState.savedMeals = [{ id: 'stale', name: 'Old Meal', items: [] }];
        openSettingsModal();
    `);
    const backup = {
        targets: { ...plain(a.run('appState.targets')), calories: 2650, protein: 190, fiber: 36 },
        bodyProfile: { sex: 'male', age: 34, heightFt: 6, heightIn: 0, weight: 185, unit: 'lbs', activityLevel: 'very', goal: 'lean_bulk', dietStyle: 'high_protein' },
        dailyLogs: {}
    };
    a.run(`
        replaceStateFromImport(${json(backup)});
        populateSettingsForm();
        closeSettingsModal();
    `);
    assert.equal(a.run('appState.targets.calories'), 2650);
    assert.equal(a.run('appState.targets.protein'), 190);
    assert.equal(a.run('appState.bodyProfile.age'), 34);
    assert.equal(a.run('(appState.savedMeals || []).length'), 0, 'stale optional keys omitted from backup should not leak');
});

test('studio power features: offline NLP meal parser, macro gap solver, cooked-weight batch recipes, macro cycling, micro advisor, and Navy BF%', () => {
    const a = app();

    // 1. Offline Natural-Language Meal Parser (fractions, household units, meal slot override)
    const parsed = plain(a.run(`parseNaturalMeal('3 eggs, 80g rolled oats, 1/2 avocado for dinner')`));
    assert.equal(parsed.mealOverride, 'dinner');
    assert.equal(parsed.items.length, 3);
    assert.ok(parsed.items.every(i => i.matched && i.food), 'All 3 natural clauses should match staples offline');
    assert.ok(parsed.totals.calories > 550 && parsed.totals.protein > 25);

    a.document.getElementById('nlp-quick-input').value = '200g chicken breast + 150g cooked white rice for lunch';
    a.run('submitNaturalQuickLog()');
    assert.equal(a.run('appState.dailyLogs[appState.currentDate].meals.lunch.length'), 2);

    // 2. Inline ledger portion stepper (+25g on 200g chicken breast -> 225g)
    const firstLunchId = a.run('appState.dailyLogs[appState.currentDate].meals.lunch[0].id');
    const sizeBefore = a.run('appState.dailyLogs[appState.currentDate].meals.lunch[0].servingSize');
    a.run(`stepLoggedEntryPortion(appState.currentDate, 'lunch', ${json(firstLunchId)}, 1)`);
    assert.ok(a.run('appState.dailyLogs[appState.currentDate].meals.lunch[0].servingSize') > sizeBefore);

    // 3. Training vs Rest Day Macro Cycling (7-day calorie neutral: 4 * training + 3 * rest == 7 * base)
    a.run('appState.targets.calories = 2200; appState.targets.protein = 165; appState.targets.carbs = 220; appState.targets.fats = 73;');
    a.run("setDayType('training')");
    const trainCal = a.run('dayGoal()');
    a.run("setDayType('rest')");
    const restCal = a.run('dayGoal()');
    assert.ok(trainCal > 2200 && restCal < 2200, `Training (${trainCal}) > 2200 > Rest (${restCal})`);
    assert.ok(Math.abs(4 * trainCal + 3 * restCal - 7 * 2200) <= 10, 'Weekly calorie sum stays neutral');
    a.run("setDayType('standard')");
    assert.equal(a.run('dayGoal()'), 2200);

    // 4. Macro Gap Solver suggests practical whole-food pairings within remaining calories
    const fillers = plain(a.run(`suggestMacroFillers({ remCalories: 550, remProtein: 48, remCarbs: 50, remFats: 14, remFiber: 8 })`));
    assert.ok(fillers.suggestions.length >= 3);
    assert.ok(fillers.suggestions[0].calories <= 620);
    assert.ok(!/soy sauce|salt/i.test(fillers.suggestions[0].title));

    // 5. Scratch Batch Recipe Builder with Cooked Pot Weight (1,200g pot, 4 servings -> 300g = 1 serving)
    a.run(`
        openRecipeBuilderModal();
        document.getElementById('recipe-name').value = 'Meal-Prep Turkey Bolognese';
        document.getElementById('recipe-servings').value = '4';
        document.getElementById('recipe-cooked-weight').value = '1200';
        addRecipeIngredient({ name: 'Lean Ground Turkey', calories: 1200, protein: 180, carbs: 0, fats: 52, fiber: 0, servingSize: 800, servingUnit: 'g' });
        addRecipeIngredient({ name: 'Crushed Tomatoes & Pasta', calories: 800, protein: 24, carbs: 160, fats: 6, fiber: 16, servingSize: 600, servingUnit: 'g' });
        saveRecipeBuilder();
    `);
    const bolognese = plain(a.run('appState.savedMeals.find(m => /Bolognese/.test(m.name))'));
    assert.equal(bolognese.cookedWeightG, 1200);
    // Log 300g cooked weight from food scale (= 1/4 of 2,000 kcal pot = 500 kcal!)
    a.run(`logSavedMealByCookedGrams(${json(bolognese.id)}, 300, 'dinner')`);
    const dinnerCals = a.run('appState.dailyLogs[appState.currentDate].meals.dinner.reduce((s, f) => s + f.calories, 0)');
    assert.equal(dinnerCals, 500);

    // 6. Micronutrient Completeness Advisor & U.S. Navy Body-Fat / WHtR Calculator
    const fullIntakes = Object.fromEntries(Object.entries(plain(a.run('appState.targets'))).map(([k, v]) => [k, v * 0.9]));
    fullIntakes.magnesium = 140;
    fullIntakes.vitd = 2;
    const advice = plain(a.run(`micronutrientGapAdvice({ avgIntakes: ${json(fullIntakes)}, targets: appState.targets, daysCount: 7 })`));
    assert.equal(typeof advice.completenessScore, 'number');
    assert.ok(advice.gaps.some(g => g.id === 'vitd' && g.topFoods.length > 0));
    assert.ok(advice.gaps.some(g => g.id === 'magnesium' && g.topFoods.length > 0));

    a.run(`
        appState.bodyProfile = { sex: 'male', age: 30, heightFt: 5, heightIn: 11, heightCm: 180, weight: 176.4, unit: 'kg', activityLevel: 'moderate', goal: 'recomp' };
        document.getElementById('meas-waist').value = '82';
        document.getElementById('meas-neck').value = '39';
        saveBodyMeasurement();
    `);
    const meas = plain(a.run('appState.measurementHistory[0]'));
    assert.ok(meas.bodyFatPct > 10 && meas.bodyFatPct < 22, `Expected realistic Navy BF%, got ${meas.bodyFatPct}`);
    assert.equal(meas.whtr, 0.46);
});

test('v4 workflows: weekly calorie bank, copyMealToToday, search density filters, and sample week loader', () => {
    const a = app();

    // 1. Sample week loader populates 16-day dataset + activates Training macro cycling + Adaptive TDEE check-in
    a.run('loadSampleWeekDemo()');
    assert.equal(a.run('getDayType()'), 'training');
    assert.equal(a.run('appState.weightHistory.length >= 8'), true);
    const tdee = plain(a.run('getAdaptiveCoachingReport()'));
    assert.equal(tdee.checkInReady, true);
    assert.equal(tdee.confidence, 'high');

    // 2. Weekly Calorie Bank renders 7 Mon-Sun clickable bars and remaining kcal/day summary
    const bankSummary = String(a.document.getElementById('weekly-bank-summary').innerText);
    assert.match(bankSummary, /\d[\d,]*\s*\/\s*\d[\d,]*\s*kcal/);
    assert.equal(a.document.getElementById('weekly-bank-days').children.length, 7);
    assert.match(String(a.document.getElementById('weekly-bank-sub').innerText), /kcal/);

    // 3. Protein synthesis timing summary (breakfast >= 25g P, lunch >= 25g P)
    assert.match(String(a.document.getElementById('ledger-protein-summary').innerText), /2 of 4 meals ≥ 25g P/);

    // 4. copyMealToToday copies a past day's meal directly to today with fresh IDs
    const todayCountBefore = a.run('appState.dailyLogs[localDateKey()].meals.breakfast.length');
    const yKey = a.run('localDateKey(localDayOffset(-1))');
    a.run(`selectDate(${json(yKey)}); copyMealToToday('breakfast');`);
    const todayCountAfter = a.run('appState.dailyLogs[localDateKey()].meals.breakfast.length');
    assert.ok(todayCountAfter > todayCountBefore, 'copyMealToToday should append yesterday breakfast items to today');

    // 5. Macro-density search filter chips rank high-protein/kcal, high-fiber, and low-carb foods accurately
    a.run('openFoodSearchModal("dinner"); setSearchDensityFilter("high_protein");');
    const highPro = plain(a.run('lastSearchResults'));
    assert.ok(highPro.length >= 5);
    const ratio0 = highPro[0].protein / Math.max(1, highPro[0].calories);
    const ratioLast = highPro[highPro.length - 1].protein / Math.max(1, highPro[highPro.length - 1].calories);
    assert.ok(ratio0 >= ratioLast, 'high_protein filter should sort descending by protein-per-calorie density');

    a.run('setSearchDensityFilter("high_fiber");');
    const highFib = plain(a.run('lastSearchResults'));
    assert.ok(highFib.length >= 3 && highFib.every(f => (f.fiber || 0) >= 2.5));

    a.run('setSearchDensityFilter("low_carb");');
    const lowCarb = plain(a.run('lastSearchResults'));
    assert.ok(lowCarb.length >= 3 && lowCarb.every(f => Math.max(0, (f.carbs || 0) - (f.fiber || 0)) <= 12));
});

test('recurring daily routine: Costco multivitamin preset, auto-logging, pause/resume, skip-today + undo, day-type sync, and backup safety', () => {
    const a = app();

    // 1. Kirkland Signature Men's (Hommes) Multivitamin (Costco) exists in offline Rust staples & NLP search
    const hits = plain(a.run('searchLocalUnified("costco mens hommes multivitamin").foods'));
    assert.ok(hits.length >= 1, 'Offline search should match "costco mens hommes multivitamin"');
    assert.match(hits[0].name, /Kirkland.*Men's.*Hommes.*Multivitamin/i);
    assert.ok((hits[0].micros?.vitd || 0) >= 20, 'Multivitamin should provide realistic Vitamin D');
    assert.ok((hits[0].micros?.zinc || 0) >= 10, 'Multivitamin should provide realistic Zinc');

    // 2. Adding the Costco multivitamin preset auto-logs it onto Today's Breakfast with recurringId + Daily tag
    a.run('addRecurringPreset("preset_costco_mens_multi")');
    const todayB = plain(a.run('appState.dailyLogs[appState.currentDate].meals.breakfast'));
    assert.equal(todayB.length, 1);
    assert.match(todayB[0].name, /Kirkland.*Multivitamin/i);
    assert.ok(todayB[0].recurringId, 'Auto-logged entry should link to recurringId');
    const recId = todayB[0].recurringId;
    assert.match(a.document.getElementById('logged-list-breakfast').children[0].innerHTML, /entry-auto-tag[^>]*>Daily</);

    // 3. Re-syncing Today never creates duplicates
    assert.equal(a.run('syncRecurringItemsForDate(appState.currentDate)'), 0);
    assert.equal(a.run('appState.dailyLogs[appState.currentDate].meals.breakfast.length'), 1);

    // 4. Navigating to a date BEFORE startDate never retroactively backfills it
    const yesterday = a.run('localDateKey(localDayOffset(-1))');
    a.run(`selectDate(${json(yesterday)})`);
    assert.equal(a.run(`(appState.dailyLogs[${json(yesterday)}]?.meals?.breakfast || []).length`), 0);
    a.run('selectDate(localDateKey())');

    // 5. Deleting an auto-logged item skips it ONLY for today (stays removed on sync), and Undo restores it
    const entryId = todayB[0].id;
    a.run(`removeFood(${json(entryId)}, 'breakfast')`);
    assert.equal(a.run('appState.dailyLogs[appState.currentDate].meals.breakfast.length'), 0);
    assert.equal(a.run(`appState.dailyLogs[appState.currentDate].skippedRecurringIds.includes(${json(recId)})`), true);
    assert.equal(a.run('syncRecurringItemsForDate(appState.currentDate)'), 0);
    assert.equal(a.run('appState.dailyLogs[appState.currentDate].meals.breakfast.length'), 0);
    a.run('undoRemoveFood()');
    assert.equal(a.run('appState.dailyLogs[appState.currentDate].meals.breakfast.length'), 1);
    assert.equal(a.run(`appState.dailyLogs[appState.currentDate].skippedRecurringIds.includes(${json(recId)})`), false);

    // 6. Pausing removes today's auto-logged instance without deleting the routine; Resuming puts it right back
    a.run(`toggleRecurringItem(${json(recId)})`);
    assert.equal(a.run(`appState.recurringItems[0].enabled`), false);
    assert.equal(a.run('appState.dailyLogs[appState.currentDate].meals.breakfast.length'), 0);
    a.run(`toggleRecurringItem(${json(recId)})`);
    assert.equal(a.run(`appState.recurringItems[0].enabled`), true);
    assert.equal(a.run('appState.dailyLogs[appState.currentDate].meals.breakfast.length'), 1);

    // 7. Training-day schedule auto-logs when switching to Training and clears on Rest
    a.run('addRecurringPreset("preset_whey_shake")');
    assert.equal(a.run('appState.dailyLogs[appState.currentDate].meals.snacks.length'), 0);
    a.run('setDayType("training")');
    assert.equal(a.run('appState.dailyLogs[appState.currentDate].meals.snacks.length'), 1);
    a.run('setDayType("rest")');
    assert.equal(a.run('appState.dailyLogs[appState.currentDate].meals.snacks.length'), 0);

    // 8. Backup import/sanitization preserves recurringItems & skippedRecurringIds
    const backup = plain(a.run('appState'));
    const migrated = plain(a.run(`migrateAndSanitizeState(${json(backup)})`));
    assert.equal(migrated.recurringItems.length, 2);
    assert.equal(migrated.recurringItems[0].id, recId);
});

test('usuals & pinned favorites: frequency ranking, meal boosting, star pinning, Usuals filter, and meal pill switching', () => {
    const a = app();
    const oats = { name: 'Rolled Oats (Dry)', calories: 227, protein: 8, carbs: 41, fats: 4, servingSize: 60, servingUnit: 'g' };
    const chicken = { name: 'Chicken Breast (Cooked)', calories: 330, protein: 62, carbs: 0, fats: 7, servingSize: 200, servingUnit: 'g' };
    const rareSnack = { name: 'Random Pretzel', calories: 110, protein: 2, carbs: 23, fats: 1, servingSize: 30, servingUnit: 'g' };

    // Log Oats 5x in breakfast, Chicken 3x in dinner, Random Pretzel 1x last (most recent!)
    a.run(`
        for (let i = 0; i < 5; i++) logFood(${json(oats)}, 'breakfast', { silent: true });
        for (let i = 0; i < 3; i++) logFood(${json(chicken)}, 'dinner', { silent: true });
        logFood(${json(rareSnack)}, 'snacks', { silent: true });
    `);

    // Most frequent items rank ahead of a one-off recent snack
    a.run('setQuickLogMeal("breakfast")');
    const bUsuals = plain(a.run('getMostUsualFoods(5, "breakfast")'));
    assert.equal(bUsuals[0].food.name, 'Rolled Oats (Dry)');
    assert.equal(bUsuals[0].count, 5);
    assert.equal(a.document.getElementById('quick-log-meal').innerText, 'Breakfast');

    // Pinning a favorite puts it permanently first regardless of frequency
    a.run(`toggleFavoriteFood(${json(chicken)})`);
    assert.equal(a.run(`isFavoriteFood(${json(chicken)})`), true);
    const afterPin = plain(a.run('getMostUsualFoods(5, "breakfast")'));
    assert.equal(afterPin[0].food.name, 'Chicken Breast (Cooked)');
    assert.equal(afterPin[0].pinned, true);

    // Search modal "Usuals" density filter surfaces pinned + frequent items
    a.run('openFoodSearchModal("dinner"); setSearchDensityFilter("usuals");');
    const filtered = plain(a.run('lastSearchResults'));
    assert.equal(filtered[0].name, 'Chicken Breast (Cooked)');
    assert.ok(filtered.some(f => f.name === 'Rolled Oats (Dry)'));

    // Backup preserves favoriteFoods
    const snap = plain(a.run('appState'));
    const restored = plain(a.run(`migrateAndSanitizeState(${json(snap)})`));
    assert.equal(restored.favoriteFoods.length, 1);
    assert.equal(restored.favoriteFoods[0].name, 'Chicken Breast (Cooked)');
});

test('v5 studio controls: dynamic overlay stacking, in-app confirm & fasting modals, offline describe meal, Recipes Studio, and copy fallback', async () => {
    const a = app();
    a.run('loadSampleWeekDemo()');

    // 1. Dynamic z-index stacking: later overlays always outrank earlier ones regardless of DOM order
    a.run('openSettingsModal(); openRecurringModal(); openCustomFoodModal();');
    const zSettings = Number(a.document.getElementById('modal-settings').style.zIndex);
    const zRecurring = Number(a.document.getElementById('modal-recurring').style.zIndex);
    const zCustom = Number(a.document.getElementById('modal-custom-food').style.zIndex);
    assert.ok(zCustom > zRecurring && zRecurring > zSettings, `Expected escalating zIndex: ${zSettings} < ${zRecurring} < ${zCustom}`);
    a.run('closeCustomFoodModal(); closeRecurringModal(); cancelSettingsModal();');
    assert.equal(a.document.getElementById('modal-custom-food').style.zIndex, '');

    // 2. Offline-first Describe Meal works with zero Gemini API key
    a.run('openDescribeModal("dinner")');
    assert.equal(a.document.getElementById('modal-describe-meal').classList.contains('hidden'), false);
    const beforeDinner = a.run('(appState.dailyLogs[appState.currentDate].meals.dinner || []).length');
    a.run('fillDescribeExample("200g chicken breast, 150g white rice")');
    assert.equal(a.document.getElementById('describe-offline-preview').classList.contains('hidden'), false);
    a.run('logDescribeOfflineMeal()');
    const afterDinner = a.run('(appState.dailyLogs[appState.currentDate].meals.dinner || []).length');
    assert.equal(afterDinner, beforeDinner + 2);
    assert.equal(a.document.getElementById('modal-describe-meal').classList.contains('hidden'), true);

    // 3. In-app Fasting Editor Sheet adjusts start time and protocol without window.prompt()
    a.run('if (!appState.fasting.isFasting) toggleFastingState(); editFastingStartTime();');
    assert.equal(a.document.getElementById('modal-fasting-edit').classList.contains('hidden'), false);
    a.run('presetFastingEditInput("4"); document.getElementById("fasting-edit-protocol").value = "18"; applyFastingEditModal();');
    assert.equal(a.document.getElementById('modal-fasting-edit').classList.contains('hidden'), true);
    assert.equal(a.run('appState.fasting.targetHours'), 18);
    const elapsedHrs = a.run('(Date.now() - new Date(appState.fasting.startDate).getTime()) / 3600000');
    assert.ok(elapsedHrs >= 3.9 && elapsedHrs <= 4.1, `Expected ~4h elapsed, got ${elapsedHrs}`);

    // 4. Recipes Studio shows existing saved recipes with cooked-gram logger
    a.run('openRecipeBuilderModal()');
    assert.equal(a.document.getElementById('recipe-saved-section').classList.contains('hidden'), false);
    assert.ok(a.document.getElementById('recipe-saved-list').children.length >= 1);
    const firstCardHtml = a.document.getElementById('recipe-saved-list').children[0].innerHTML;
    assert.ok(firstCardHtml.includes('Turkey Chili'), 'Expected demo saved recipe visible in studio');
    assert.ok(firstCardHtml.includes('Log g'), 'Expected cooked-gram logger button for recipes with cookedWeightG');
    a.run('closeRecipeBuilderModal()');

    // 5. In-app Confirmation Dialog cancels safely and confirms cleanly
    const mealsBeforeErase = a.run('Object.keys(appState.dailyLogs).length');
    assert.ok(mealsBeforeErase > 0);
    a.run('clearStateData()');
    assert.equal(a.document.getElementById('modal-confirm').classList.contains('hidden'), false);
    a.run('closeConfirmDialog()');
    assert.equal(a.run('Object.keys(appState.dailyLogs).length'), mealsBeforeErase);
    a.run('clearStateData(); resolveConfirmDialog();');
    assert.equal(a.run('Object.keys(appState.dailyLogs).length'), 0);

    // 6. Copy fallback opens #modal-text-copy when clipboard APIs are unavailable
    await a.run('copyTextWithFallback("MacroFlow test summary", "Copied.", "Copy summary")');
    assert.equal(a.document.getElementById('modal-text-copy').classList.contains('hidden'), false);
    assert.equal(a.document.getElementById('text-copy-area').value, 'MacroFlow test summary');
    a.run('closeTextCopyModal()');

    // 7. openUsualsManager jumps directly into Add Food on the Usuals filter
    a.run('openUsualsManager()');
    assert.equal(a.document.getElementById('modal-food-search').classList.contains('hidden'), false);
    assert.equal(a.run('activeSearchDensityFilter'), 'usuals');
    a.run('closeFoodSearchModal()');
});

test('strict-CSP preview resilience: pure-JS Wasm fallback engine, sandboxed storage fallback, and zero-eval delegated handlers', () => {
    const a = app();

    // 1. Pure-JS fallback engine covers staples, micros, NLP, Adaptive TDEE, Solver, Navy BF%, Day-Type cycling, charts, rings & streaks
    const fbCheck = plain(a.run(`(() => {
        const fb = createMacroFlowJsFallback();
        const staples = fb.fullStapleFoods();
        const micros = fb.micronutrientDefinitions();
        const nlp = fb.parseNaturalMeal('200g chicken breast, 150g white rice', []);
        const tdee = fb.computeAdaptiveExpenditure({
            baselineTdee: 2450,
            goal: 'moderate_loss',
            weightKg: 80,
            currentCalories: 1900,
            weights: [
                { date: '2026-11-10', kg: 80.5 },
                { date: '2026-11-14', kg: 80.2 },
                { date: '2026-11-18', kg: 79.9 },
                { date: '2026-11-22', kg: 79.6 }
            ],
            intakes: [
                { date: '2026-11-10', calories: 2050 },
                { date: '2026-11-12', calories: 2000 },
                { date: '2026-11-14', calories: 1980 },
                { date: '2026-11-16', calories: 2020 },
                { date: '2026-11-18', calories: 2010 },
                { date: '2026-11-20', calories: 1990 },
                { date: '2026-11-22', calories: 2000 }
            ]
        });
        const fillers = fb.suggestMacroFillers({ remCalories: 450, remProtein: 42, remCarbs: 35, remFats: 10 });
        const comp = fb.computeBodyComposition({ sex: 'male', heightCm: 178, waistCm: 84, neckCm: 39, weightKg: 80 });
        const cyc = fb.computeCycledTargets({
            baseTargets: { calories: 2200, protein: 165, carbs: 220, fats: 70, fiber: 30 },
            dayType: 'training',
            trainingDaysPerWeek: 4
        });
        const gaps = fb.micronutrientGapAdvice({ avgIntakes: { vitd: 4, potassium: 1400 }, targets: { vitd: 15, potassium: 3400 } });
        const barSvg = fb.barChartSvg({
            bars: [{ key: '2026-11-22', label: 'Sun', segments: [{ value: 1800, color: 'var(--protein)' }] }],
            goal: 2000,
            onTap: 'selectInsightsDay'
        });
        const ring = fb.ringStrokeMetrics('kcal', 0.75);
        const streak = fb.calculateStreakMetrics(['2026-11-20', '2026-11-21', '2026-11-22'], '2026-11-22');
        return {
            stapleCount: staples.length,
            microCount: micros.length,
            nlpCount: nlp.items.length,
            tdeeVal: tdee.estimatedTdee,
            tdeeConf: tdee.confidence,
            fillerCount: fillers.suggestions.length,
            bf: comp.bodyFatPct,
            cycCal: cyc.calories,
            gapCount: gaps.gaps.length,
            hasBarHit: barSvg.includes("onclick=\\"selectInsightsDay('2026-11-22')\\""),
            ringOpacity: ring.opacity,
            streakCur: streak.current,
            validUpc: fb.isValidGtin('036000291452')
        };
    })()`));
    assert.ok(fbCheck.stapleCount >= 140, `Expected >=140 fallback staples, got ${fbCheck.stapleCount}`);
    assert.ok(fbCheck.microCount >= 26, `Expected >=26 fallback micros, got ${fbCheck.microCount}`);
    assert.equal(fbCheck.nlpCount, 2);
    assert.ok(fbCheck.tdeeVal >= 1500 && fbCheck.tdeeVal <= 4000);
    assert.ok(['low', 'medium', 'high'].includes(fbCheck.tdeeConf));
    assert.ok(fbCheck.fillerCount >= 1);
    assert.ok(fbCheck.bf > 5 && fbCheck.bf < 40);
    assert.ok(fbCheck.cycCal > 2200);
    assert.ok(fbCheck.gapCount >= 1);
    assert.equal(fbCheck.hasBarHit, true);
    assert.equal(fbCheck.ringOpacity, '1');
    assert.equal(fbCheck.streakCur, 3);
    assert.equal(fbCheck.validUpc, true);

    // 2. Zero-eval CSP delegated handler executes multi-statement, conditionals, object literals, and nested calls
    const cspRes = plain(a.run(`(() => {
        let called = [];
        globalThis.__cspTestA = (x, y) => called.push(['A', x, y]);
        globalThis.__cspTestB = (obj) => called.push(['B', obj]);
        globalThis.__cspTestMeal = () => 'dinner';
        let prevented = false;
        const fakeEvt = { preventDefault: () => { prevented = true; } };
        runCspSafeHandler("event.preventDefault(); __cspTestA(__cspTestMeal(), -1); if (typeof __cspTestB === 'function') __cspTestB({ name: 'Costco Multi' })", { value: 'hi' }, fakeEvt);
        delete globalThis.__cspTestA;
        delete globalThis.__cspTestB;
        delete globalThis.__cspTestMeal;
        return { prevented, called };
    })()`));
    assert.equal(cspRes.prevented, true);
    assert.deepEqual(cspRes.called, [
        ['A', 'dinner', -1],
        ['B', { name: 'Costco Multi' }]
    ]);

    // 3. safeStorageSet/Get/Remove handles SecurityError without throwing or failing
    const storageRes = plain(a.run(`(() => {
        const origLS = globalThis.localStorage;
        const secErr = Object.assign(new Error("Failed to read 'localStorage' property from 'Window': The document is sandboxed and lacks the 'allow-same-origin' flag."), { name: 'SecurityError' });
        Object.defineProperty(globalThis, 'localStorage', {
            configurable: true,
            get() { throw secErr; }
        });
        try {
            const setRes = safeStorageSet('mf_sandbox_test_key', 'ok_value');
            const got = safeStorageGet('mf_sandbox_test_key');
            safeStorageRemove('mf_sandbox_test_key');
            const after = safeStorageGet('mf_sandbox_test_key');
            return { setRes, got, after };
        } finally {
            Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: origLS });
        }
    })()`));
    assert.equal(storageRes.setRes.ok, true);
    assert.equal(storageRes.setRes.sandboxed, true);
    assert.equal(storageRes.got, 'ok_value');
    assert.equal(storageRes.after, null);
});

test('v7 precision nutrition: 5-destination nav, 4-macro fiber hero, water, actionable insights, instant autocomplete, custom ranges & averages', () => {
    const a = app();

    // 1. 5-destination router: Today -> Food Diary -> Nutrition -> Progress -> Profile & Settings
    a.run("switchTab('diary');");
    assert.equal(a.run('appState.activeTab'), 'diary');
    assert.equal(a.document.getElementById('tab-content-nutrition').classes.has('is-diary-mode'), true);
    assert.equal(a.document.getElementById('diary-mode-banner').classes.has('hidden'), false);
    assert.equal(a.document.getElementById('header-title').innerText, 'Food Diary');
    a.run("switchTab('nutrition');");
    assert.equal(a.document.getElementById('tab-content-nutrition').classes.has('is-diary-mode'), false);
    assert.equal(a.document.getElementById('diary-mode-banner').classes.has('hidden'), true);

    // 2. 4 core macros on Hero including Fiber consumed/target/remaining + Water intake + Settings toggle
    a.run(`appState.targets = { ...appState.targets, calories: 2200, protein: 160, carbs: 220, fats: 70, fiber: 30, water: 2.5 };
        logFood({ name: 'Lentil Bowl', calories: 420, protein: 24, carbs: 64, fats: 6, fiber: 14, servingSize: 1, servingUnit: 'bowl', micros: { vita: 3500, vitc: 20 } }, 'lunch', { silent: true });
        addWater(500);
        renderAll();`);
    assert.equal(a.document.getElementById('fiber-logged').innerText, 14);
    assert.equal(a.document.getElementById('fiber-left').innerText, '16 g left');
    assert.equal(a.document.getElementById('water-display').innerText, '500');
    assert.equal(a.document.getElementById('water-pct').innerText, '20%');

    // 3. Actionable Daily Insights distinguish Target, Estimate, and Upper Limit (UL)
    const insights = plain(a.run('buildNutritionInsights()'));
    assert.ok(insights.some(i => i.kind === 'ul' && /Upper Limit/i.test(i.badge) && /Vitamin A/i.test(i.html)));
    assert.ok(insights.some(i => i.kind === 'target' && /136 g of protein/i.test(i.html)));

    // 4. Instant food autocomplete logs in 1 click without needing full modal
    a.run(`setupLocalStaples(); previewNaturalQuickLog('chick');`);
    const acCount = a.run('inlineAutocompleteFoods.length');
    assert.ok(acCount >= 1, 'Expected instant autocomplete matches for "chick"');
    assert.equal(a.document.getElementById('nlp-preview-tray').classes.has('hidden'), false);
    a.run('quickLogInlineAutocomplete(0);');
    assert.ok(a.run('dayTotals().itemCount') >= 2);

    // 5. Quick Log filter modes (frequent, recent, favorites, saved)
    a.run("setQuickLogFilter('recent'); setQuickLogFilter('frequent'); setQuickLogFilter('all');");
    assert.equal(a.run('quickLogFilter'), 'all');

    // 6. Nutrition custom date range, Vitamin/Mineral matrix & Weekly/Monthly Averages table
    const today = a.run('localDateKey()');
    const weekAgo = a.run('localDateKey(localDayOffset(-6))');
    a.run(`switchTab('dashboard');
        setInsightsRange(1);`);
    assert.equal(a.run('appState.insightsRange'), 1);
    assert.match(a.document.getElementById('ins-averages-tbody').innerHTML, /Dietary Fiber/);
    assert.match(a.document.getElementById('micro-bars-grid').innerHTML, /micro-bar-cell/);
    a.run(`document.getElementById('insights-custom-start').value = ${json(weekAgo)};
        document.getElementById('insights-custom-end').value = ${json(today)};
        applyCustomInsightsRange();`);
    assert.equal(a.run('appState.settings.insightsCustomMode'), true);
    assert.equal(a.run('activeInsightsWindow().days'), 7);
});

test('v7.1 power features: Day Templates & Meal Planner, Copy to Tomorrow, Smart Categorized Grocery List, Daily Check-In Journal, and CSV Export', () => {
    const a = app();
    const today = a.run('localDateKey()');
    const tomorrow = a.run('localDateKey(localDayOffset(1))');

    // 1. Log meals + feeling tags + daily note on Today
    a.run(`
        setDayType('training');
        logFood({ name: 'Chicken Breast (Cooked)', calories: 330, protein: 62, carbs: 0, fats: 7, fiber: 0, servingSize: 200, servingUnit: 'g', type: 'Meat' }, 'lunch', { silent: true });
        logFood({ name: 'Chicken Breast (Cooked)', calories: 330, protein: 62, carbs: 0, fats: 7, fiber: 0, servingSize: 200, servingUnit: 'g', type: 'Meat' }, 'dinner', { silent: true });
        logFood({ name: 'Blueberries (Raw)', calories: 57, protein: 1, carbs: 14, fats: 0, fiber: 2, servingSize: 100, servingUnit: 'g', type: 'Fruit' }, 'breakfast', { silent: true });
        logFood({ name: 'Greek Yogurt', calories: 120, protein: 20, carbs: 7, fats: 1, fiber: 0, servingSize: 200, servingUnit: 'g', type: 'Dairy' }, 'breakfast', { silent: true });
        logFood({ name: 'Rolled Oats', calories: 227, protein: 8, carbs: 40, fats: 4, fiber: 6, servingSize: 60, servingUnit: 'g', type: 'Grain' }, 'breakfast', { silent: true });
        addWater(1500);
        toggleDayFeelingTag('High energy');
        toggleDayFeelingTag('Great workout');
        onDayNotesInput('Felt strong, easy digestion');
        renderAll();
    `);
    assert.deepEqual(plain(a.run(`appState.dailyLogs[${json(today)}].feelingTags`)), ['High energy', 'Great workout']);
    assert.equal(a.run(`appState.dailyLogs[${json(today)}].notes`), 'Felt strong, easy digestion');
    assert.equal(a.document.getElementById('copy-next-day').classes.has('hidden'), false);

    // 2. Save current day as a Day Template and apply to tomorrow (replace mode)
    const tpl = plain(a.run(`saveCurrentDayAsTemplate('Training Refuel')`));
    assert.equal(tpl.name, 'Training Refuel');
    assert.equal(tpl.dayType, 'training');
    assert.equal(a.run('appState.dayTemplates.length'), 1);

    const applied = a.run(`applyDayTemplate(${json(tpl.id)}, ${json(tomorrow)}, 'replace')`);
    assert.equal(applied, 5);
    assert.equal(a.run(`appState.dailyLogs[${json(tomorrow)}].dayType`), 'training');
    assert.equal(a.run(`dayTotals(${json(tomorrow)}).itemCount`), 5);

    // 3. Copy to tomorrow works on an empty +2 day
    const dayAfter = a.run('localDateKey(localDayOffset(2))');
    a.run(`selectDate(${json(tomorrow)}); copyDayToTomorrow();`);
    assert.equal(a.run(`dayTotals(${json(dayAfter)}).itemCount`), 5);
    a.run(`selectDate(${json(today)});`);

    // 4. Smart Categorized Grocery List aggregates quantities & categorizes by aisle
    const groceries = plain(a.run(`generateGroceryList('today')`));
    const chicken = groceries.find(g => /chicken/i.test(g.name));
    const berries = groceries.find(g => /blueberr/i.test(g.name));
    const yogurt = groceries.find(g => /yogurt/i.test(g.name));
    const oats = groceries.find(g => /oats/i.test(g.name));
    assert.equal(chicken.category, 'protein');
    assert.equal(chicken.amountText, '400 g');
    assert.equal(berries.category, 'produce');
    assert.equal(yogurt.category, 'dairy');
    assert.equal(oats.category, 'grains');

    // Toggle check, add custom item, clear checked, format for Apple Reminders
    a.run(`
        toggleGroceryItem(${json(berries.id)});
        document.getElementById('grocery-custom-name').value = 'Extra Virgin Olive Oil';
        document.getElementById('grocery-custom-amount').value = '1 bottle';
        addCustomGroceryItem();
        clearCheckedGroceries();
    `);
    const remText = a.run('formatGroceryListText()');
    assert.match(remText, /MEAT & SEAFOOD/);
    assert.match(remText, /Chicken Breast \(Cooked\) — 400 g/);
    assert.match(remText, /Extra Virgin Olive Oil — 1 bottle/);
    assert.ok(!/Blueberries/.test(remText), 'Checked & cleared items should be removed from Reminders text');

    // 5. RFC-4180 CSV Nutrition Export includes macros, water, feeling tags, and properly quoted notes
    const csv = a.run('buildNutritionCsv()');
    const csvLines = csv.split('\n');
    assert.match(csvLines[0], /^Date,Day Type,Calories \(kcal\),Goal \(kcal\),Protein \(g\)/);
    const todayCsvRow = csvLines.find(l => l.startsWith(today + ','));
    assert.ok(todayCsvRow, 'CSV should contain today row');
    assert.match(todayCsvRow, /,training,1064,/);
    assert.match(todayCsvRow, /,1500,/);
    assert.match(todayCsvRow, /High energy; Great workout/);
    assert.match(todayCsvRow, /"Felt strong, easy digestion"/);
});




