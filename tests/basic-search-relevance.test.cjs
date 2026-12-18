const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { app } = require('./harness.cjs');

const plain = value => JSON.parse(JSON.stringify(value));
const json = value => JSON.stringify(value);

test('Basic everyday food search ranks plain whole staples first with 100% WASM === Strict-CSP parity', () => {
    const a = app();
    a.run('var __fb = createMacroFlowJsFallback();');

    const parityQueries = [
        'rice', 'plain rice', 'basmati rice', 'jasmine rice', 'brown rice',
        'tea', 'black tea', 'green tea', 'milk tea', 'chai', 'chaya',
        'egg', 'eggs', 'milk', 'oats', 'bread', 'yogurt', 'cheese',
        'salmon', 'chicken', 'beef', 'pork', 'fish', 'sugar', 'water',
        'coffee', 'butter', 'banana', 'apple', 'potato', 'pasta'
    ];

    for (const q of parityQueries) {
        const wNames = plain(a.run(`rustWasm.searchStaples(${json(q)}, 10)`)).map(f => f.name);
        const fNames = plain(a.run(`__fb.searchStaples(${json(q)}, 10)`)).map(f => f.name);
        assert.deepEqual(fNames, wNames, `WASM vs Strict-CSP top-10 diverged for '${q}'`);
        assert.ok(wNames.length > 0, `expected results for '${q}'`);
    }

    const topNames = (q, n = 10) => plain(a.run(`rustWasm.searchStaples(${json(q)}, ${n})`)).map(f => f.name);

    // 1. "rice" — plain cooked white/brown/basmati/jasmine rice first, never payasam/akki roti/chila/cakes
    const rice = topNames('rice', 10);
    assert.match(rice[0], /^White Rice \(Cooked/i, `rice #1 was '${rice[0]}'`);
    assert.ok(rice.slice(0, 5).some(n => /^Basmati Rice \(Cooked\)/i.test(n)), `Basmati Rice missing from rice top-5: ${json(rice.slice(0, 5))}`);
    assert.ok(rice.slice(0, 5).some(n => /^Jasmine Rice \(Cooked/i.test(n)), `Jasmine Rice missing from rice top-5: ${json(rice.slice(0, 5))}`);
    assert.ok(rice.slice(0, 5).some(n => /^Brown Rice \(Cooked/i.test(n)), `Brown Rice missing from rice top-5: ${json(rice.slice(0, 5))}`);
    for (const bad of [/Payasam|Kheer/i, /Akki Roti/i, /Chila/i, /Rice Cakes/i, /Onigiri/i]) {
        assert.ok(!rice.slice(0, 5).some(n => bad.test(n)), `unwanted dish matched ${bad} in rice top-5: ${json(rice.slice(0, 5))}`);
    }

    assert.match(topNames('plain rice', 5)[0], /^White Rice \(Cooked/i);
    assert.match(topNames('basmati rice', 5)[0], /^Basmati Rice \(Cooked\)/i);
    assert.match(topNames('jasmine rice', 5)[0], /^Jasmine Rice \(Cooked/i);

    // 2. "tea" — plain black/green/milk tea first, never fruit loaf or biscuits
    const tea = topNames('tea', 10);
    assert.ok(tea.slice(0, 3).some(n => /^Black Tea \(Plain/i.test(n)), `Black Tea missing from tea top-3: ${json(tea.slice(0, 5))}`);
    assert.ok(tea.slice(0, 3).some(n => /^Green Tea \(Plain/i.test(n)), `Green Tea missing from tea top-3: ${json(tea.slice(0, 5))}`);
    assert.ok(tea.slice(0, 3).some(n => /^Milk Tea \(Plain/i.test(n)), `Milk Tea missing from tea top-3: ${json(tea.slice(0, 5))}`);
    for (const bad of [/Bara Brith/i, /Rich Tea Biscuit/i, /Cream Tea Scone/i]) {
        assert.ok(!tea.slice(0, 8).some(n => bad.test(n)), `unwanted pastry matched ${bad} in tea top-8: ${json(tea.slice(0, 8))}`);
    }
    assert.match(topNames('black tea', 5)[0], /^Black Tea \(Plain/i);
    assert.match(topNames('green tea', 5)[0], /^Green Tea \(Plain/i);
    assert.match(topNames('milk tea', 5)[0], /^Milk Tea \(Plain/i);

    // 3. Systemic everyday basics — milk, oats, bread, egg, yogurt, salmon, chicken, cheese, sugar, water, coffee, butter
    const milk = topNames('milk', 6);
    assert.match(milk[0], /^Whole Milk/i, `milk #1 was '${milk[0]}'`);
    assert.ok(!milk.slice(0, 5).some(n => /Biscuit|Chocolate/i.test(n)), `milk top-5 polluted: ${json(milk.slice(0, 5))}`);

    const oats = topNames('oats', 6);
    assert.ok(oats.slice(0, 2).some(n => /^Rolled Oats/i.test(n)), `Rolled Oats missing from oats top-2: ${json(oats.slice(0, 3))}`);
    assert.ok(oats.slice(0, 2).some(n => /^Steel-Cut Oats/i.test(n)), `Steel-Cut Oats missing from oats top-2: ${json(oats.slice(0, 3))}`);

    const bread = topNames('bread', 6);
    assert.match(bread[0], /^White Bread/i, `bread #1 was '${bread[0]}'`);
    assert.ok(!bread.slice(0, 3).some(n => /Pakora|Pudding|Sauce/i.test(n)), `bread top-3 polluted: ${json(bread.slice(0, 3))}`);

    const egg = topNames('egg', 6);
    assert.ok(egg.slice(0, 3).every(n => /Egg/i.test(n) && !/Curry|Bhurji|Hopper|Noodles/i.test(n)), `egg top-3 polluted: ${json(egg.slice(0, 4))}`);
    assert.ok(egg.slice(0, 3).some(n => /Whole Large Egg \(Boiled\)/i.test(n)), `Boiled egg missing from egg top-3: ${json(egg.slice(0, 4))}`);

    const yogurt = topNames('yogurt', 5);
    assert.match(yogurt[0], /^Plain Greek Yogurt/i, `yogurt #1 was '${yogurt[0]}'`);
    assert.ok(!yogurt.slice(0, 4).some(n => /Manti|Raita/i.test(n)), `yogurt top-4 polluted: ${json(yogurt.slice(0, 4))}`);

    const salmon = topNames('salmon', 5);
    assert.match(salmon[0], /^Atlantic Salmon \(Grilled/i, `salmon #1 was '${salmon[0]}'`);
    assert.ok(!salmon.slice(0, 3).some(n => /Teriyaki|Nigiri|Onigiri/i.test(n)), `salmon top-3 polluted: ${json(salmon.slice(0, 3))}`);

    const chicken = topNames('chicken', 5);
    assert.ok(chicken.slice(0, 2).some(n => /^Chicken Breast \(Grilled/i.test(n)), `Chicken Breast missing from chicken top-2: ${json(chicken.slice(0, 3))}`);
    assert.ok(!chicken.slice(0, 3).some(n => /Curry|Biryani|Tikka/i.test(n)), `chicken top-3 polluted: ${json(chicken.slice(0, 3))}`);

    assert.match(topNames('sugar', 5)[0], /^White Sugar/i);
    assert.match(topNames('water', 5)[0], /^Water \(Plain/i);
    assert.match(topNames('coffee', 5)[0], /^Black Coffee/i);
    assert.match(topNames('butter', 5)[0], /^Butter \(Salted/i);

    // 4. Specific regional dishes & aliases still rank #1 when searched explicitly
    for (const [q, rx] of [
        ['payasam', /Rice Kheer \/ Payasam/i],
        ['akki roti', /Karnataka Akki Roti/i],
        ['masala chai', /^Masala Chai/i],
        ['kattan', /^Kattan Chaya/i],
        ['bara brith', /^Bara Brith/i],
        ['oats dosa', /^Oats Dosa/i],
        ['bread pakora', /^Bread Pakora/i],
        ['egg curry', /^Egg Curry/i]
    ]) {
        const hit0 = topNames(q, 5)[0];
        assert.match(hit0, rx, `explicit dish query '${q}' returned '${hit0}'`);
    }
});

test('Live unified search with USDA + World archives ranks plain staples first, guards frequency hoisting & collapses action grid', () => {
    const a = app();
    const usdaRaw = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'usda-fdc.json'), 'utf8'));
    const worldRaw = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'world-nutrients.json'), 'utf8'));
    a.context.__testUsda = usdaRaw;
    a.context.__testWorld = worldRaw;
    a.run('setOfflineUsdaArchive(__testUsda); setOfflineWorldNutrientsArchive(__testWorld);');

    a.run('openFoodSearchModal("lunch")');
    const modal = a.document.getElementById('modal-food-search');
    assert.equal(modal.classList.contains('is-searching'), false, 'is-searching must start false');

    // Typing "rice" activates is-searching and puts plain rices on top
    const inp = a.document.getElementById('food-search-input');
    inp.value = 'rice';
    a.run('onFoodSearchInput(document.getElementById("food-search-input"))');
    assert.equal(modal.classList.contains('is-searching'), true, 'is-searching must activate while typing');
    const liveRice = plain(a.run('lastSearchResults')).slice(0, 8).map(f => f.name);
    assert.match(liveRice[0], /^White Rice \(Cooked/i, `live rice #1 was '${liveRice[0]}'`);
    assert.ok(!liveRice.slice(0, 5).some(n => /Payasam|Kheer|Akki Roti|Chila|Rice cake/i.test(n)), `live rice top-5 polluted: ${json(liveRice.slice(0, 5))}`);

    // Single-word "fish" pulls plain USDA/World fish above Fish and Chips & Fish Oil
    inp.value = 'fish';
    a.run('onFoodSearchInput(document.getElementById("food-search-input"))');
    const liveFish = plain(a.run('lastSearchResults')).slice(0, 6).map(f => f.name);
    assert.match(liveFish[0], /^Fish,/i, `live fish #1 should be plain lab fish, got '${liveFish[0]}'`);

    // Logging a parenthetical food (Bara Brith) must NOT hijack "tea"
    const baraBrith = plain(a.run('rustWasm.searchStaples("bara brith", 1)'))[0];
    assert.ok(baraBrith && /Bara Brith/i.test(baraBrith.name));
    a.context.__baraBrith = baraBrith;
    a.run('logFood(defaultPortionFood(__baraBrith), "snacks")');

    inp.value = 'tea';
    a.run('onFoodSearchInput(document.getElementById("food-search-input"))');
    const liveTea = plain(a.run('lastSearchResults')).slice(0, 6).map(f => f.name);
    assert.ok(!liveTea.slice(0, 5).some(n => /Bara Brith/i.test(n)), `logged Bara Brith hijacked 'tea': ${json(liveTea)}`);
    assert.ok(liveTea.slice(0, 3).some(n => /Black Tea|Green Tea|Milk Tea/i.test(n)), `plain tea missing from live top-3: ${json(liveTea)}`);

    // Clearing input restores .action-grid (removes is-searching)
    a.run('clearFoodSearchInput()');
    assert.equal(modal.classList.contains('is-searching'), false, 'clearing search must remove is-searching');
});
