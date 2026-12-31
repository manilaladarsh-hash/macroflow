const test = require('node:test');
const assert = require('node:assert/strict');
const { app } = require('./harness.cjs');

function setup(now='2026-10-05T15:00:00Z') {
    const a = app(now);
    a.run(`
        const today = localDateKey(), tomorrow = localDateKey(localDayOffset(1)), yesterday = localDateKey(localDayOffset(-1));
        const salmon = { name:'Salmon', servingSize:180, servingUnit:'g', calories:366, protein:42, carbs:0, fats:22 };
        const potatoes = { name:'Potatoes', servingSize:250, servingUnit:'g', calories:294, protein:6, carbs:54, fats:6, fiber:5, micros:{ iron:2 } };
        const greens = { name:'Broccoli', servingSize:200, servingUnit:'g', calories:68, protein:4, carbs:12, fats:0 };
        const dinner = [salmon,potatoes,greens];
        appState.targets.calories = 2562;
        appState.dailyLogs = {};
        ensureDayLog(yesterday).meals.dinner = dinner;
        ensureDayLog(today).meals.lunch = [{...greens, id:'lunch', calories:1119}];
        function reviewDinner(){
            openLogSheet(); setLogSheetMeal('dinner'); openMealHistory(); reviewHistoryMeal(1);
        }
        function readHealth(){
            return JSON.stringify([dayTotals(),buildTodayAppleHealthExportPayload(),buildNutritionCsv(),
                dailySeries(7),appState.foodFrequency,appState.dailyLogs]);
        }
    `);
    const el = id => a.document.getElementById(id);
    return {run:a.run, el, undo:()=>el('toast-container').children.at(-1).querySelector('.toast-action').onclick()};
}

test('Planning keeps eating history, reports and health exports unchanged, then logs the adjusted portion exactly once', () => {
    const {run, el, undo} = setup();
    const before = run('readHealth()');
    run('reviewDinner(); saveReviewedPlan()');
    assert.equal(run('readHealth()'),before);
    assert.match(el('planned-dinner').innerHTML,/715 kcal left/);
    assert.equal(run('mealPlan(today,"dinner").revision'),1);
    run('editMealPlan("dinner"); adjustHistoryFood(1,-0.5)');
    assert.match(el('history-totals').innerHTML,/862 kcal left/);
    assert.equal(run('mealEnergy(mealPlan(today,"dinner").foods)'),728);
    run('saveReviewedPlan()');
    assert.equal(run('mealPlan(today,"dinner").revision'),2);
    run('logMealPlan("dinner"); logMealPlan("dinner")');
    assert.equal(run('dayTotals().calories'),1700);
    assert.equal(run('getDayLog().meals.dinner[1].micros.iron'),1);
    assert.equal(run('buildTodayAppleHealthExportPayload().calories'),1700);
    assert.equal(run('mealPlan(today,"dinner")'),undefined);
    run('getDayLog().meals.dinner.push({...greens,id:"unrelated"});selectDate(tomorrow)');
    undo();
    assert.equal(run('dayTotals(today).calories'),1187);
    assert.equal(run('mealEnergy(mealPlan(today,"dinner").foods)'),581);
    assert.equal(run('getDayLog(today).meals.dinner[0].id'),'unrelated');
    assert.equal(run('dayTotals().calories'),0);
    assert.equal(run('Object.keys(appState.foodFrequency).length'),0);
});

test('Undo restores prior suggestions without discarding later food history',()=>{
    const {run,undo}=setup();
    run('updateFoodMemory(salmon,"lunch",yesterday);reviewDinner();saveReviewedPlan();logMealPlan("dinner")');
    assert.equal(run('appState.foodFrequency.salmon.count'),2);
    run('updateFoodMemory(greens,"snacks",today)');
    undo();
    assert.equal(run('appState.foodFrequency.salmon.count'),1);
    assert.equal(run('appState.foodFrequency.salmon.lastUsed === yesterday'),true);
    assert.equal(run('appState.foodFrequency.broccoli.meals.at(-1)'),'snacks');
    assert.equal(run('appState.foodFrequency.potatoes'),undefined);
});

test('Multiple plans use the active day goal and each food once, with a signed overage',()=>{
    const {run,el}=setup();
    run(`persistMealPlan(today,'dinner',dinner); persistMealPlan(today,'snacks',[greens]); renderAll()`);
    assert.match(el('planned-snacks').innerHTML,/After all plans.*647 kcal left/);
    run('openFoodReview(potatoes)');
    assert.match(el('review-day-impact').innerHTML,/After all plans/);
    run('appState.targets.calories = 1650;renderAll()');
    assert.match(el('planned-dinner').innerHTML,/265 kcal over/);
    run('editMealPlan("dinner");chooseHistoryFood(1,false)');
    assert.match(el('history-totals').innerHTML,/29 kcal left/);
    run('backMealHistory()');
    assert.equal(run('mealEnergy(mealPlan(today,"dinner").foods)'),728);
});

test('Future plans persist separately, cannot log early and never turn into diary entries at midnight',()=>{
    const {run,el}=setup();
    run(`const fromDiary = {...salmon,id:'old',timestamp:'12:00',loggedAt:'old',recurringId:'automatic'};
        ensureDayLog(tomorrow).meals.breakfast = [greens];
        persistMealPlan(tomorrow,'dinner',[fromDiary]); loadStateFromLocalStorage(); selectDate(tomorrow); logMealPlan('dinner')`);
    assert.equal(run('dayTotals().calories'),68);
    assert.doesNotMatch(el('planned-dinner').innerHTML,/Log dinner/);
    const food=run('mealPlan(tomorrow,"dinner").foods[0]');
    for(const field of ['id','timestamp','loggedAt','recurringId']) assert.equal(food[field],undefined);
    run('editMealPlan("dinner");addHistoryMeal(); closeMealHistory();const originalClock=localDateKey;localDateKey=(date)=>date?originalClock(date):tomorrow;renderAll()');
    assert.equal(run('dayTotals().calories'),68);
    assert.match(el('planned-dinner').innerHTML,/Log dinner/);
    run('logMealPlan("dinner")');
    assert.equal(run('dayTotals().calories'),434);
});

test('Existing plans require explicit replacement, reject stale edits and preserve later plans on Undo',()=>{
    const {run,el,undo}=setup();
    run(`persistMealPlan(today,'dinner',[salmon]);reviewDinner();saveReviewedPlan()`);
    assert.ok(run("isOverlayOpen('modal-confirm')"));
    run('closeConfirmDialog()');
    assert.equal(run('mealEnergy(mealPlan(today,"dinner").foods)'),366);
    run('saveReviewedPlan();resolveConfirmDialog()');
    assert.equal(run('mealEnergy(mealPlan(today,"dinner").foods)'),728);
    run(`editMealPlan('dinner');persistMealPlan(today,'dinner',[greens],mealPlan(today,'dinner'));saveReviewedPlan()`);
    assert.equal(run('mealEnergy(mealPlan(today,"dinner").foods)'),68);
    assert.equal(el('modal-meal-history').classList.contains('hidden'),false);
    run("closeMealHistory();logMealPlan('dinner');persistMealPlan(today,'dinner',[salmon])");
    undo();
    assert.equal(run('mealEnergy(mealPlan(today,"dinner").foods)'),366);
    assert.equal(run('dayTotals().calories'),1187);
});

test('Matching entries are unchecked, skipping them never duplicates an existing food',()=>{
    const {run,el,undo}=setup();
    run(`getDayLog().meals.dinner = [{...salmon,id:'prior'}];persistMealPlan(today,'dinner',dinner);logMealPlan('dinner')`);
    assert.match(el('history-review').innerHTML,/already logged/);
    assert.equal(run('historyPortions[0].selected'),false);
    run('chooseHistoryFood(0,true);addHistoryMeal()');
    assert.ok(run("isOverlayOpen('modal-confirm')"));
    run('closeConfirmDialog();chooseHistoryFood(0,false);addHistoryMeal()');
    assert.equal(run('getDayLog().meals.dinner.length'),3);
    undo();
    assert.equal(run('getDayLog().meals.dinner.length'),1);
    run('editMealPlan("dinner"); removeMealPlan()');
    assert.equal(run('mealPlan(today,"dinner")'),undefined);
    undo();
    assert.equal(run('mealPlan(today,"dinner").foods.length'),3);
});

test('A failed local write retains the draft, diary, plan and existing food memory',()=>{
    const {run}=setup();
    run(`persistMealPlan(today,'dinner',dinner); updateFoodMemory(salmon,'lunch');
        editMealPlan('dinner');adjustHistoryFood(0,-0.5);
        const setter=localStorage.setItem; localStorage.setItem=()=>{ throw new Error("Out of space") };console={...console,error:()=>{}};`);
    const before=run('readHealth()');
    run('addHistoryMeal();saveReviewedPlan()');
    assert.equal(run('readHealth()'),before);
    assert.equal(run('mealEnergy(mealPlan(today,"dinner").foods)'),728);
    assert.equal(run('historyPortions[0].factor'),0.5);
    assert.equal(run("isOverlayOpen('modal-meal-history')"),true);
    run('localStorage.setItem=setter;saveReviewedPlan()');
    assert.equal(run('mealEnergy(mealPlan(today,"dinner").foods)'),545);
});

test('Legacy and malformed backups keep only valid plans and serving measures',()=>{
    const {run}=setup();
    run(`const valid = {id:'abc',revision:1,foods:[salmon]};
        const restored = migrateAndSanitizeState({mealPlans:{
            '2026-02-30':{lunch:valid},[today]:{dinner:valid, tea:valid,
              breakfast:{...valid,foods:[{...greens,calories:Infinity}]},
              snacks:{...valid,foods:[{...greens,servingSize:0}]},
              lunch:{...valid,foods:[{...greens,micros:{iron:NaN}}]}}},
            myBowls:{'bowl:good':180,'bowl:bad':-20,other:100}})`);
    assert.equal(run('Object.keys(restored.mealPlans).length'),1);
    assert.equal(run('Object.keys(restored.mealPlans[today]).join()'),'dinner');
    assert.equal(run('Object.keys(restored.myBowls).join()'),'bowl:good');
    assert.equal(run('Object.keys(migrateAndSanitizeState({dailyLogs:appState.dailyLogs}).mealPlans).length'),0);
});

test('Multi-select keeps the draft on Android Back. Exclude and halve before committing once, then undo as one batch',()=>{
    const {run,el,undo}=setup();
    run(`openFoodSearchModal('dinner'); toggleMultiAddMode(true);
        dinner.forEach(f=>toggleSearchFoodSelection(f,null));reviewSelectedFoods();
        chooseHistoryFood(0,false);adjustHistoryFood(1,-0.5);`);
    const preview = run('historyPortions.filter(p=>p.selected).reduce((s,p)=>s+p.food.calories,0)');
    el('food-search-input').value='greens';
    el('history-meal').value='snacks';
    assert.equal(run('handleAndroidBackNavigation()'),'closed-overlay');
    assert.equal(run('dayTotals().calories'),1119);
    run('reviewSelectedFoods()');
    assert.equal(el('food-search-input').value,'greens');
    assert.equal(el('history-meal').value,'snacks');
    assert.equal(run('historyPortions[0].selected'),false);
    assert.equal(run('historyPortions[1].factor'),0.5);
    run('addHistoryMeal();addHistoryMeal()');
    assert.equal(run('dayTotals().calories'),1119+preview);
    assert.equal(run('getDayLog().meals.snacks.length'),2);
    undo();
    assert.equal(run('dayTotals().calories'),1119);
    assert.equal(run('Object.keys(appState.foodFrequency).length'),0);
});

test('My bowl supports built-in staples and stores the measured grams only for one preparation',()=>{
    const {run,el}=setup();
    run(`setupLocalStaples(); const rice = localFoodDatabase.find(f=>f.name==='White Rice (Cooked, Steamed Long-Grain)');
        openFoodReview(rice);openBowlEditor()`);
    el('bowl-grams').value='180';
    run('saveBowlWeight();scaleReviewPortion(0.5)');
    assert.equal(run('getReviewPortion().calories'),117);
    assert.equal(run('getReviewPortion().servingSize'),90);
    run('setReviewMeal("lunch");confirmFoodReview();loadStateFromLocalStorage();openFoodReview(rice);');
    assert.match(el('review-unit').innerHTML,/My bowl · 180 g/);
    el('review-unit').value='my-bowl';
    run('onReviewUnitChange()');
    assert.equal(run('getReviewPortion().calories'),234);
    run('openBowlEditor()');
    el('bowl-grams').value='200';
    run('saveBowlWeight()');
    assert.equal(run('getReviewPortion().calories'),260);
    assert.equal(run('getDayLog().meals.lunch.at(-1).servingSize'),90);
    run('openFoodReview({...rice,name:"Raw white rice"})');
    assert.doesNotMatch(el('review-unit').innerHTML,/My bowl/);
    run('openFoodReview({...rice,brand:"Another brand"})');
    assert.doesNotMatch(el('review-unit').innerHTML,/My bowl/);
    run('openFoodReview(rice);openBowlEditor();forgetBowl()');
    assert.doesNotMatch(el('review-unit').innerHTML,/My bowl/);
    assert.equal(run('Object.keys(appState.myBowls).length'),0);
});

test('Portion shortcuts exclude temporary IDs, incompatible units and nonpositive measures',()=>{
    const {run,el}=setup();
    run(`openFoodReview({...potatoes,id:'entry_a'})`);
    assert.ok(el('personal-portion').classList.contains('hidden'));
    run(`openFoodReview({...potatoes,barcode:'0035001234',servingUnit:'ml'})`);
    assert.ok(el('personal-portion').classList.contains('hidden'));
    run(`openFoodReview({...potatoes,barcode:'0035001234'});openBowlEditor()`);
    for (const input of ['0','-1','Infinity','2001','abc']) {
        el('bowl-grams').value=input;
        run('saveBowlWeight()');
        assert.ok(el('bowl-save').disabled);
    }
    assert.equal(run('Object.keys(appState.myBowls).length'),0);
});

test('Upcoming groceries cover seven local dates across DST and preserve manual items and checkmarks',()=>{
    const {run,el}=setup('2026-03-06T18:00:00Z');
    run(`const oats={...potatoes,name:'Oats'};
        [50,60,40,90].forEach((size,i)=>persistMealPlan(localDateKey(localDayOffset([0,2,6,7][i])),
            'breakfast',[{...oats,servingSize:size}]));
        appState.groceryList = [{id:'manual',name:'Tea',custom:true,checked:true,amountText:'2',category:'pantry'}];
        selectDate(yesterday);openGroceryListModal();togglePlanGroceries();`);
    assert.equal(run('groceryPlanChoices.length'),3);
    assert.match(el('grocery-preview').innerHTML,/150 g/);
    assert.equal(run('appState.groceryList.length'),1);
    run('applyPlanGroceries();toggleGroceryItem(appState.groceryList[0].id);loadStateFromLocalStorage();togglePlanGroceries();chooseGroceryPlan(1,false)');
    assert.match(el('grocery-preview').innerHTML,/90 g/);
    run('applyPlanGroceries()');
    assert.equal(run('appState.groceryList[0].checked'),true);
    assert.equal(run('appState.groceryList[1].checked'),true);
    run('togglePlanGroceries();applyPlanGroceries();togglePlanGroceries();applyPlanGroceries()');
    assert.equal(run('appState.groceryList.length'),2);
    assert.equal(run('appState.groceryList[0].checked'),false);
    assert.equal(run('appState.groceryList[0].plannedQuantity'),150);
});

test('Groceries keep brands, prepared foods and incompatible units separate and escape the preview',()=>{
    const {run,el}=setup();
    run(`openGroceryListModal();togglePlanGroceries()`);
    assert.match(el('grocery-pick').innerHTML,/No meals planned/);
    run(`const food={...potatoes,brand:'A',name:'Cooked <potatoes>'};
        persistMealPlan(today,'lunch',[food,{...food,servingSize:0.25,servingUnit:'kg'},
            {...food,brand:'B'},{...food,servingUnit:'ml'},{...food,name:'Raw potatoes'}]);
        closePlanGroceries();togglePlanGroceries();`);
    assert.match(el('grocery-preview').innerHTML,/500 g/);
    assert.doesNotMatch(el('grocery-preview').innerHTML,/<potatoes>/);
    run('applyPlanGroceries()');
    assert.equal(run('appState.groceryList.length'),4);
    assert.match(run('formatGroceryListText()'),/250 ml/);
});
