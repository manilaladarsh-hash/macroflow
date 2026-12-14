const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { performance } = require('node:perf_hooks');
const { app } = require('./harness.cjs');

const plain = value => JSON.parse(JSON.stringify(value));
const json = value => JSON.stringify(value);

const VALID_CSS_TONES = new Set([
    'fruit', 'veg', 'dairy', 'egg', 'grain', 'meat', 'fish', 'nuts',
    'fat', 'sweet', 'drink', 'pack', 'quick', 'ai', 'mine', 'meal'
]);

const WORLD_REGIONS = [
    ['East Asian', 54, 40],
    ['Southeast Asian', 32, 30],
    ['South Asian', 16, 12],
    ['Middle Eastern', 30, 22],
    ['European', 255, 45],
    ['African', 30, 22],
    ['Latin American & Caribbean', 41, 35],
    ['North American & Oceanian', 67, 20]
];

const WORLD_ONLY_CUISINES = [
    'Chinese', 'Japanese', 'Korean', 'Taiwanese',
    'Thai', 'Vietnamese', 'Indonesian', 'Malaysian', 'Singaporean', 'Filipino',
    'Pakistani', 'Bangladeshi', 'Sri Lankan', 'Nepali',
    'Middle Eastern', 'Turkish', 'Persian',
    'Italian', 'French', 'Spanish', 'Portuguese', 'Greek', 'German', 'British', 'Eastern European', 'Nordic',
    'West African', 'East African', 'North African', 'South African',
    'Mexican', 'Central American', 'Brazilian', 'Peruvian', 'Latin American', 'Caribbean',
    'American', 'Australian'
];

const STRICTLY_VEGAN_WORLD_FOODS = [
    'Congee / Jook (Plain Chinese Rice Porridge)',
    'Vegetable Spring Roll (Fried Chinese)',
    'Scallion Pancake (Cong You Bing)',
    'Sesame Oil / Chili Crisp (Chinese Aromatic Oil)',
    'Natto (Fermented Soybeans)',
    'Gochujang (Korean Fermented Chili Paste)',
    'Mango Sticky Rice (Thai Khao Niao Mamuang)',
    'Sambal Oelek (Indonesian Chili Paste)',
    'Chana Pulao / Sindhi Biryani (Pakistani Rice)',
    'Aloo Bhorta / Begun Bhorta (Bangladeshi Mash)',
    'Pol Sambol (Sri Lankan Spiced Coconut Relish)',
    'Parippu (Sri Lankan Coconut Red Lentil Curry)',
    'Dal Bhat Tarkari (Nepali Lentil, Rice & Veg Meal)',
    'Gundruk & Aloo Tama Soup (Nepali Fermented Greens)',
    'Pita Bread (Levantine Pocket Flatbread)',
    'Tabbouleh (Parsley, Tomato & Bulgur Salad)',
    'Fattoush (Levantine Toasted Pita & Sumac Salad)',
    'Baba Ganoush (Roasted Eggplant & Tahini Dip)',
    'Tahini (Middle Eastern Sesame Seed Paste)',
    'Foul Mudammas (Spiced Fava Bean Stew)',
    'Mujadara (Lentils, Rice & Crispy Onions)',
    "Manakish Za'atar (Middle Eastern Thyme Flatbread)",
    'Mercimek Corbasi (Turkish Red Lentil Soup)',
    'Dolma / Sarma (Stuffed Grape Leaves with Rice)',
    'Simit (Turkish Sesame Bread Ring)',
    'Lavash / Sangak (Persian Flatbread)',
    'Halva (Middle Eastern Sesame Tahini Sweet)',
    'Potato Gnocchi (Cooked Italian Dumplings)',
    'Minestrone Soup (Italian Vegetable & Bean Soup)',
    'Focaccia / Ciabatta (Italian Olive Oil Bread)',
    'French Baguette (Crusty White Bread)',
    'Ratatouille (Provencal Stewed Vegetables)',
    'Gazpacho (Andalusian Chilled Tomato Soup)',
    'Patatas Bravas (Spanish Spiced Fried Potatoes)',
    'Churros (Spanish Fried Cinnamon Dough Pastry)',
    'Kalamata Olives (Cured Greek Olives)',
    'Bavarian Soft Pretzel (Laugenbrezel)',
    'Sauerkraut (German Fermented Cabbage)',
    'English Muffin / Crumpet (Toasted)',
    'Borscht (Ukrainian Beet & Cabbage Soup)',
    'Buckwheat Kasha (Cooked Groats)',
    'Nordic Dark Rye Bread (Rugbrod)',
    'Jollof Rice (West African Spiced Tomato Rice)',
    'Fufu / Pounded Yam (West African Swallow)',
    'Fried Sweet Plantain (Dodo / Kelewele)',
    'Moi Moi (Steamed Black-Eyed Pea Pudding)',
    'Waakye (Ghanaian Rice & Black-Eyed Peas)',
    'Boiled Cassava / Yam (West African Staple Tuber)',
    'Injera (Ethiopian Fermented Teff Flatbread)',
    'Misir Wat (Ethiopian Berbere Red Lentil Stew)',
    'Ugali / Posho / Nshima (East African Maize Porridge)',
    'Sukuma Wiki (Kenyan Braised Collard Greens)',
    'Githeri / Swahili Pilau (East African Maize & Beans)',
    'Mandazi / Sambusa (East African Spiced Pastry)',
    'Couscous (Cooked Semolina Grains)',
    'Harira (Moroccan Tomato, Lentil & Chickpea Soup)',
    'Koshari (Egyptian Lentils, Rice & Pasta Bowl)',
    'Taameya (Egyptian Fava Bean Falafel)',
    'Harissa Paste (North African Chili Spice Paste)',
    'Pap & Chakalaka (Maize Porridge & Spiced Relish)',
    'Pico de Gallo / Salsa Roja (Fresh Tomato Salsa)',
    'Mexican Rice (Arroz Rojo)',
    'Gallo Pinto (Costa Rican Rice & Beans)',
    'Yuca Frita / Tostones (Fried Cassava & Plantain)',
    'Acai Bowl (With Granola & Banana)',
    'Tapioca Crepe (Brazilian Cassava Flatbread)',
    'Arepa (Colombian / Venezuelan Grilled Corn Cake)',
    'Yerba Mate (Brewed Herbal Infusion)',
    'Chimichurri Sauce (Argentine Herb & Garlic Sauce)',
    'Jamaican Rice and Peas (Coconut Kidney Bean Rice)',
    'Trinidadian Doubles (Curried Chickpeas on Bara)',
    'Bagel (Plain, Toasted)',
    'Boiled Taro Root / Poi (Pacific Staple)'
];

test('M3 World catalog inventory, zero duplicates, all 10 canonical regions & sub-cuisine breadth (WASM + fallback parity)', () => {
    const a = app();
    a.run('var __fb = createMacroFlowJsFallback();');

    const wInit = plain(a.run('rustWasm.initialStapleFoods()'));
    const fInit = plain(a.run('__fb.initialStapleFoods()'));
    assert.equal(wInit.length, 44);
    assert.equal(fInit.length, 44);

    const wFull = plain(a.run('rustWasm.fullStapleFoods()'));
    const fFull = plain(a.run('__fb.fullStapleFoods()'));
    assert.equal(wFull.length, fFull.length);
    assert.ok(wFull.length >= 1000, `expected >= 1000 built-in staples, got ${wFull.length}`);
    assert.equal(wFull.length, 1574);

    // Zero case-insensitive duplicates across entire built-in catalog
    const lowerNames = wFull.map(f => f.name.toLowerCase());
    assert.equal(new Set(lowerNames).size, wFull.length, 'duplicate case-insensitive staple name detected');

    // listCuisines() WASM === fallback; ALL 10 canonical regions now populated
    const wCuisines = plain(a.run('rustWasm.listCuisines()'));
    const fCuisines = plain(a.run('__fb.listCuisines()'));
    assert.deepEqual(fCuisines, wCuisines);
    assert.equal(wCuisines.length, 10, `expected all 10 canonical regions populated, got ${wCuisines.length}`);
    assert.equal(wCuisines[0].id, 'Indian');
    assert.equal(wCuisines[0].count, 866);
    assert.equal(
        wCuisines.reduce((sum, c) => sum + c.count, 0),
        wFull.length
    );
    for (const c of wCuisines) {
        assert.ok(c.count > 0, `canonical region '${c.id}' has 0 items`);
    }

    // Verify all 8 world regions via searchStaplesByCuisine('', region, 300)
    for (const [region, exactCount, floor] of WORLD_REGIONS) {
        const wReg = plain(a.run(`rustWasm.searchStaplesByCuisine('', ${json(region)}, 300)`));
        const fReg = plain(a.run(`__fb.searchStaplesByCuisine('', ${json(region)}, 300)`));
        assert.deepEqual(fReg.map(f => f.name), wReg.map(f => f.name), `region '${region}' WASM != fallback`);
        assert.ok(wReg.length >= floor, `region '${region}' below floor ${floor}: got ${wReg.length}`);
        assert.equal(wReg.length, exactCount, `region '${region}' count mismatch`);
        assert.ok(wReg.every(f => f.region === region), `unexpected region field in '${region}' slice`);
        assert.ok(wReg.every(f => typeof f.cuisine === 'string' && f.cuisine.trim().length > 0));
    }

    // Fine-grained sub-cuisine filtering parity across all world sub-cuisines
    for (const cuisine of WORLD_ONLY_CUISINES) {
        const wSub = plain(a.run(`rustWasm.searchStaplesByCuisine('', ${json(cuisine)}, 100)`));
        const fSub = plain(a.run(`__fb.searchStaplesByCuisine('', ${json(cuisine)}, 100)`));
        assert.deepEqual(fSub.map(f => f.name), wSub.map(f => f.name), `sub-cuisine '${cuisine}' WASM != fallback`);
        assert.ok(wSub.length >= 1, `expected >= 1 item for sub-cuisine '${cuisine}'`);
        assert.ok(
            wSub.every(f => f.cuisine === cuisine || f.region === cuisine),
            `sub-cuisine '${cuisine}' returned mismatched entry`
        );
    }
});

test('M3 DQ-10 top-5 global search recall (>= 50 queries, multi-script diacritics, NBSP & zero false positives)', () => {
    const a = app();
    a.run('var __fb = createMacroFlowJsFallback();');

    // Top-5 recall across all 8 regions + 23 multi-script diacritic queries
    const globalQueries = [
        // Multi-script diacritic queries (23)
        ['phở', 'Pho Bo (Vietnamese Beef Noodle Soup)', true],
        ['phở bò', 'Pho Bo (Vietnamese Beef Noodle Soup)', true],
        ['bánh mì', 'Banh Mi (Vietnamese Baguette Sandwich)', true],
        ['gyōza', 'Gyoza (Pan-Fried Japanese Dumplings)', true],
        ['döner', 'Doner Kebab (Turkish Spiced Spit-Roasted Meat)', true],
        ['pão de queijo', 'Pao de Queijo (Brazilian Cheese Bread)', true],
        ['açaí', 'Acai Bowl (With Granola & Banana)', true],
        ['köttbullar', 'Swedish Meatballs (Kottbullar)', true],
        ['rugbrød', 'Nordic Dark Rye Bread (Rugbrod)', true],
        ['crêpe', 'French Crepe (Plain Thin Pancake)', true],
        ['tortilla española', 'Tortilla Espanola (Spanish Potato Omelette)', true],
        ['mercimek çorbası', 'Mercimek Corbasi (Turkish Red Lentil Soup)', true],
        ['gỏi cuốn', 'Goi Cuon (Vietnamese Fresh Shrimp Summer Rolls)', true],
        ['cơm tấm', 'Com Tam (Vietnamese Broken Rice & Grilled Pork)', true],
        ['salteña', 'Beef Empanada (Baked Savory Pastry)', true],
        ['nattō', 'Natto (Fermented Soybeans)', true],
        ['choripán', 'Milanesa / Choripan (Argentine Crispy Cutlet)', true],
        ['bún chả', 'Bun Cha (Vietnamese Grilled Pork Vermicelli Bowl)', true],
        ['cà phê sữa đá', 'Ca Phe Sua Da (Vietnamese Iced Coffee)', true],
        ['pabellón', 'Pabellon Criollo (Venezuelan Beef, Beans & Rice)', true],
        ['gulyás', 'Hungarian Goulash (Beef & Paprika Stew)', true],
        ['börek', 'Lahmacun / Pide (Turkish Minced Meat Flatbread)', true],
        ['knäckebröd', 'Nordic Dark Rye Bread (Rugbrod)', true],
        ['jamón serrano', 'Jamon Serrano (Spanish Dry-Cured Ham)', true],
        ['jamón', 'Jamon Serrano (Spanish Dry-Cured Ham)', true],
        // Global regional & alias recall queries (35)
        ['ramen', 'Tonkotsu Ramen (Pork & Egg Noodle Soup)', true],
        ['sushi', 'Salmon Nigiri Sushi', true],
        ['california roll', 'California Sushi Roll (Maki)', true],
        ['dim sum', 'Shrimp Har Gow & Siu Mai (Dim Sum)', true],
        ['udon', 'Udon Noodle Soup (Kake Udon)', true],
        ['sesame oil', 'Sesame Oil / Chili Crisp (Chinese Aromatic Oil)', true],
        ['chili crisp', 'Sesame Oil / Chili Crisp (Chinese Aromatic Oil)', true],
        ['matcha latte', 'Matcha Latte (With Milk, Lightly Sweetened)', true],
        ['pad thai', 'Pad Thai (Thai Stir-Fried Rice Noodles)', true],
        ['green curry', 'Thai Green Curry with Chicken (Kaeng Khiao Wan)', true],
        ['laksa', 'Laksa (Spicy Coconut Curry Noodle Soup)', true],
        ['nasi goreng', 'Nasi Goreng (Indonesian Spiced Fried Rice)', true],
        ['sambal', 'Sambal Oelek (Indonesian Chili Paste)', true],
        ['adobo', 'Chicken Adobo (Filipino Vinegar-Soy Braise)', true],
        ['nihari', 'Beef Nihari (Pakistani Slow-Cooked Shank Stew)', true],
        ['kacchi biryani', 'Kacchi Biryani (Bangladeshi Mutton & Potato Biryani)', true],
        ['shorshe ilish', 'Shorshe Ilish (Bangladeshi Hilsa in Mustard Sauce)', true],
        ['kottu roti', 'Kottu Roti (Sri Lankan Chopped Flatbread Stir-Fry)', true],
        ['dal bhat', 'Dal Bhat Tarkari (Nepali Lentil, Rice & Veg Meal)', true],
        ['shawarma', 'Chicken Shawarma (Levantine Spit-Roasted Chicken)', true],
        ['tabbouleh', 'Tabbouleh (Parsley, Tomato & Bulgur Salad)', true],
        ['manakish', "Manakish Za'atar (Middle Eastern Thyme Flatbread)", true],
        ['zaatar', "Manakish Za'atar (Middle Eastern Thyme Flatbread)", true],
        ['baklava', 'Baklava (Pistachio & Walnut Phyllo Pastry)', true],
        ['risotto', 'Mushroom Risotto (Arborio Rice & Parmesan)', true],
        ['croissant', 'Butter Croissant (French Flaky Pastry)', true],
        ['paella', 'Seafood Paella (Spanish Saffron Rice)', true],
        ['pastel de nata', 'Pastel de Nata (Portuguese Egg Custard Tart)', true],
        ['greek salad', 'Greek Salad (Horiatiki with Feta & Olives)', true],
        ['kalamata olives', 'Kalamata Olives (Cured Greek Olives)', true],
        ['bratwurst', 'Bratwurst (German Grilled Pork Sausage)', true],
        ['schnitzel', 'Wiener Schnitzel (Austrian Crispy Pork Cutlet)', true],
        ['cornish pasty', 'Cornish Pasty (British Beef & Potato Pastry)', true],
        ['shepherds pie', "Shepherd's Pie (British Lamb & Potato Bake)", true],
        ['pierogi', 'Pierogi (Polish Potato & Cheese Dumplings)', true],
        ['jollof rice', 'Jollof Rice (West African Spiced Tomato Rice)', true],
        ['fufu', 'Fufu / Pounded Yam (West African Swallow)', true],
        ['injera', 'Injera (Ethiopian Fermented Teff Flatbread)', true],
        ['doro wat', 'Doro Wat (Ethiopian Spiced Chicken & Egg Stew)', true],
        ['taameya', 'Taameya (Egyptian Fava Bean Falafel)', true],
        ['harissa', 'Harissa Paste (North African Chili Spice Paste)', true],
        ['cassava', 'Boiled Cassava / Yam (West African Staple Tuber)', true],
        ['biltong', 'Biltong (South African Air-Dried Spiced Beef)', true],
        ['tacos', 'Carne Asada / Al Pastor Taco (Corn Tortilla)', true],
        ['feijoada', 'Feijoada (Brazilian Black Bean & Pork Stew)', true],
        ['tapioca crepe', 'Tapioca Crepe (Brazilian Cassava Flatbread)', true],
        ['ceviche', 'Peruvian Ceviche (Citrus-Cured White Fish)', true],
        ['chimichurri', 'Chimichurri Sauce (Argentine Herb & Garlic Sauce)', true],
        ['milanesa', 'Milanesa / Choripan (Argentine Crispy Cutlet)', true],
        ['flat white', 'Flat White Coffee (Espresso & Whole Milk)', true],
        ['barramundi', 'Barramundi Fillet (Grilled, Australian)', true],
        ['gado gado', 'Gado-Gado (Indonesian Vegetable & Tofu Peanut Salad)', true]
    ];

    assert.ok(globalQueries.length >= 50);
    for (const [query, expected, requireTop1] of globalQueries) {
        const wNames = plain(a.run(`rustWasm.searchStaples(${json(query)}, 5)`)).map(f => f.name);
        const fNames = plain(a.run(`__fb.searchStaples(${json(query)}, 5)`)).map(f => f.name);
        assert.deepEqual(fNames, wNames, `top-5 parity mismatch for '${query}'`);
        assert.ok(wNames.includes(expected), `expected '${expected}' in top-5 for '${query}', got ${json(wNames)}`);
        if (requireTop1) {
            assert.equal(wNames[0], expected, `expected '${expected}' #1 for '${query}', got '${wNames[0]}'`);
        }
    }

    // NBSP / NNBSP whitespace normalization parity
    for (const [nbspQ, asciiQ] of [
        ['pad\u00A0thai', 'pad thai'],
        ['jollof\u00A0rice', 'jollof rice'],
        ['banh\u202Fmi', 'banh mi'],
        ['kacchi\u00A0biryani', 'kacchi biryani'],
        ['pao\u00A0de\u00A0queijo', 'pao de queijo']
    ]) {
        const wNbsp = plain(a.run(`rustWasm.searchStaples(${json(nbspQ)}, 5)`)).map(f => f.name);
        const fNbsp = plain(a.run(`__fb.searchStaples(${json(nbspQ)}, 5)`)).map(f => f.name);
        const wAscii = plain(a.run(`rustWasm.searchStaples(${json(asciiQ)}, 5)`)).map(f => f.name);
        assert.deepEqual(wNbsp, wAscii, `NBSP search diverged for ${json(nbspQ)}`);
        assert.deepEqual(fNbsp, wNbsp, `NBSP WASM != fallback for ${json(nbspQ)}`);
    }

    // Zero false-positive regression checks
    const fpChecks = [
        ['dim sum', f => f.type === 'Condiment', 'Condiment'],
        ['ramen', f => f.name.includes('Multivitamin'), 'Multivitamin'],
        ['taco', f => f.name.includes('Bacon'), 'Bacon'],
        ['pita', f => f.name.includes('Pepitas'), 'Pepitas'],
        ['pho bo', f => f.name.includes('Bok Choy') || f.name.includes('Boiled'), 'Bok Choy / Boiled'],
        ['banh mi', f => f.name.includes('Miso') || f.name.includes('Coconut Milk') || f.name.includes('Lamb Mince'), 'Miso / Coconut Milk / Lamb Mince'],
        ['indian', f => f.name.includes('Fish and Chips'), 'Fish and Chips']
    ];
    for (const [q, badPred, label] of fpChecks) {
        const wHits = plain(a.run(`rustWasm.searchStaples(${json(q)}, 10)`));
        const fHits = plain(a.run(`__fb.searchStaples(${json(q)}, 10)`));
        assert.deepEqual(fHits.map(f => f.name), wHits.map(f => f.name), `FP parity mismatch on '${q}'`);
        assert.ok(!wHits.some(badPred), `false positive '${label}' returned for '${q}'`);
    }

    // Blocking Fix 1 regression: searchStaples("taco", 25) must return ZERO Brazilian dishes (TBCA, never TACO)
    const wTaco25 = plain(a.run(`rustWasm.searchStaples('taco', 25)`));
    const fTaco25 = plain(a.run(`__fb.searchStaples('taco', 25)`));
    assert.deepEqual(fTaco25.map(f => f.name), wTaco25.map(f => f.name), 'taco top-25 WASM != fallback');
    assert.ok(
        !wTaco25.some(f => f.cuisine === 'Brazilian'),
        `Brazilian non-taco leaked into searchStaples('taco', 25): ${json(wTaco25.filter(f => f.cuisine === 'Brazilian').map(f => f.name))}`
    );

    // Culinary alias hygiene: removed discordant cross-category search aliases must not appear in aliases or hijack search
    const fullByName = new Map(plain(a.run('rustWasm.fullStapleFoods()')).map(f => [f.name, f]));
    const removedAliasMetaChecks = [
        ['Nordic Dark Rye Bread (Rugbrod)', ['gravlax']],
        ['Basil Pesto Sauce (Genovese)', ['marinara sauce']],
        ['Coxinha (Brazilian Crispy Chicken Croquette)', ['brigadeiro', 'moqueca', 'farofa']],
        ['Classic Beef Cheeseburger (With Bun)', ['grilled cheese']],
        ['New England Clam Chowder (Creamy Soup)', ['lobster roll']],
        ['Pico de Gallo / Salsa Roja (Fresh Tomato Salsa)', ['mole']],
        ['Mandazi / Sambusa (East African Spiced Pastry)', ['suqaar']],
        ['Taameya (Egyptian Fava Bean Falafel)', ['hawawshi']],
        ['Beef Stroganoff (Creamy Mushroom Beef)', ['ćevapi', 'plov', 'blini', 'khachapuri']],
        ['Bavarian Soft Pretzel (Laugenbrezel)', ['spätzle']]
    ];
    for (const [dishName, removedList] of removedAliasMetaChecks) {
        const entry = fullByName.get(dishName);
        assert.ok(entry, `missing dish '${dishName}'`);
        const lowerAliases = (entry.aliases || []).map(s => s.toLowerCase());
        for (const bad of removedList) {
            assert.ok(!lowerAliases.includes(bad.toLowerCase()), `discordant alias '${bad}' still present on '${dishName}'`);
        }
    }
    const discordantAliasChecks = [
        ['gravlax', 'Nordic Dark Rye Bread (Rugbrod)'],
        ['marinara', 'Basil Pesto Sauce (Genovese)'],
        ['brigadeiro', 'Coxinha (Brazilian Crispy Chicken Croquette)'],
        ['grilled cheese', 'Classic Beef Cheeseburger (With Bun)'],
        ['lobster roll', 'New England Clam Chowder (Creamy Soup)'],
        ['mole', 'Pico de Gallo / Salsa Roja (Fresh Tomato Salsa)'],
        ['suqaar', 'Mandazi / Sambusa (East African Spiced Pastry)'],
        ['hawawshi', 'Taameya (Egyptian Fava Bean Falafel)'],
        ['ćevapi', 'Beef Stroganoff (Creamy Mushroom Beef)'],
        ['spätzle', 'Bavarian Soft Pretzel (Laugenbrezel)']
    ];
    for (const [q, forbiddenDish] of discordantAliasChecks) {
        const wHits = plain(a.run(`rustWasm.searchStaples(${json(q)}, 10)`)).map(f => f.name);
        const fHits = plain(a.run(`__fb.searchStaples(${json(q)}, 10)`)).map(f => f.name);
        assert.deepEqual(fHits, wHits, `discordant alias parity mismatch on '${q}'`);
        assert.ok(!wHits.includes(forbiddenDish), `discordant alias '${q}' still returned '${forbiddenDish}'`);
    }
});

test('M3 DQ-11 offline NLP global meal parsing, alias fallback parity, voice punctuation & M1/M2 locks', () => {
    const a = app();
    a.run('var __fb = createMacroFlowJsFallback();');

    // Multi-clause & household-unit global meal parsing (WASM === fallback)
    const mealCases = [
        ['1 bowl fried rice', [['Chinese Fried Rice (Egg & Chicken)', 220]]],
        ['2 tacos and 2 tbsp guacamole', [['Carne Asada / Al Pastor Taco (Corn Tortilla)', 210], ['Guacamole (Fresh)', 30]]],
        ['1 bowl pho', [['Pho Bo (Vietnamese Beef Noodle Soup)', 480]]],
        ['1 croissant and 1 flat white', [['Butter Croissant (French Flaky Pastry)', 60], ['Flat White Coffee (Espresso & Whole Milk)', 180]]],
        ['1 plate jollof rice', [['Jollof Rice (West African Spiced Tomato Rice)', 300]]],
        ['1 beef empanada', [['Beef Empanada (Baked Savory Pastry)', 115]]],
        ['6 dumplings, 1 bowl miso soup', [['Pork & Chive Dumplings (Jiaozi / Potstickers)', 180], ['Miso Soup (Japanese Tofu & Wakame Broth)', 240]]],
        ['1 plate pad thai', [['Pad Thai (Thai Stir-Fried Rice Noodles)', 300]]],
        ['2 pierogi, 1 bowl borscht', [['Pierogi (Polish Potato & Cheese Dumplings)', 72], ['Borscht (Ukrainian Beet & Cabbage Soup)', 280]]],
        ['1 doner kebab', [['Doner Kebab (Turkish Spiced Spit-Roasted Meat)', 160]]],
        // smart_piece_grams hijack guards (egg / tortilla / bread / pearl)
        ['1 egg hopper, 1 pastel de nata, 1 tortilla espanola', [
            ['Egg Hopper (Sri Lankan Bowl-Shaped Rice Crepe)', 100],
            ['Pastel de Nata (Portuguese Egg Custard Tart)', 60],
            ['Tortilla Espanola (Spanish Potato Omelette)', 150]
        ]],
        ['1 tbsp sesame oil, 1 tbsp harissa, 1 tbsp chimichurri, 1 tbsp sambal', [
            ['Sesame Oil / Chili Crisp (Chinese Aromatic Oil)', 15],
            ['Harissa Paste (North African Chili Spice Paste)', 15],
            ['Chimichurri Sauce (Argentine Herb & Garlic Sauce)', 15],
            ['Sambal Oelek (Indonesian Chili Paste)', 15]
        ]],
        ['1 pearl milk tea', [['Bubble Tea / Boba Milk Tea (With Tapioca Pearls)', 450]]],
        // Blocking Fix 2 regression: Baba Ganoush & Labneh exact 15 g/tbsp density (4 tbsp = 60 g)
        ['1 tbsp baba ganoush', [['Baba Ganoush (Roasted Eggplant & Tahini Dip)', 15]]],
        ['2 tbsp baba ganoush', [['Baba Ganoush (Roasted Eggplant & Tahini Dip)', 30]]],
        ['1 tbsp labneh', [['Labneh (Strained Levantine Yogurt Cheese)', 15]]],
        ['2 tbsp labneh', [['Labneh (Strained Levantine Yogurt Cheese)', 30]]],
        // Blocking Fix 6 regression: voice-dictation trailing ! / ? on unit-named world foods
        ['1 dumpling!', [['Pork & Chive Dumplings (Jiaozi / Potstickers)', 30]]],
        ['1 dumpling?', [['Pork & Chive Dumplings (Jiaozi / Potstickers)', 30]]],
        ['2 dumplings!', [['Pork & Chive Dumplings (Jiaozi / Potstickers)', 60]]],
        ['2 dumplings?', [['Pork & Chive Dumplings (Jiaozi / Potstickers)', 60]]]
    ];

    for (const [phrase, expectedItems] of mealCases) {
        const wRes = plain(a.run(`rustWasm.parseNaturalMeal(${json(phrase)})`));
        const fRes = plain(a.run(`__fb.parseNaturalMeal(${json(phrase)})`));
        assert.deepEqual(fRes, wRes, `NLP WASM != fallback for ${json(phrase)}`);
        assert.equal(wRes.items.length, expectedItems.length, `item count mismatch for ${json(phrase)}`);
        for (let i = 0; i < expectedItems.length; i++) {
            const [expName, expAmt] = expectedItems[i];
            assert.equal(wRes.items[i].matched, true, `item ${i} unmatched in ${json(phrase)}`);
            assert.equal(wRes.items[i].food.name, expName, `wrong food for ${json(phrase)}[${i}]`);
            assert.ok(
                Math.abs(wRes.items[i].amount - expAmt) <= 0.5,
                `wrong amount for ${json(phrase)}[${i}]: expected ${expAmt}, got ${wRes.items[i].amount}`
            );
            assert.equal(Object.keys(wRes.items[i].food.micros).length, 26);
        }
    }

    // Broad strict-CSP fallback parity sweep across world_aliases.rs keys
    const aliasSweep = [
        'hummus', 'falafel', 'guacamole', 'fish and chips',
        'fried rice', 'egg fried rice', 'chow mein', 'lo mein', 'dumplings', 'jiaozi',
        'xiaolongbao', 'soup dumplings', 'dim sum', 'spring rolls', 'sesame oil', 'chili crisp',
        'sushi', 'california roll', 'ramen', 'udon', 'miso soup', 'chicken teriyaki',
        'tonkatsu', 'gyoza', 'natto', 'matcha latte', 'bulgogi', 'kimbap', 'korean fried chicken', 'boba',
        'pad thai', 'green curry', 'tom yum', 'pho', 'pho bo', 'banh mi',
        'nasi goreng', 'rendang', 'satay', 'sambal', 'nasi lemak', 'laksa', 'adobo',
        'nihari', 'seekh kebab', 'kacchi biryani', 'kottu roti', 'dal bhat',
        'shawarma', 'pita', 'tabbouleh', 'baba ganoush', 'tahini', 'manakish', 'zaatar',
        'doner', 'shakshuka', 'baklava', 'ghormeh sabzi',
        'pizza', 'spaghetti bolognese', 'carbonara', 'lasagna', 'risotto',
        'croissant', 'baguette', 'crepe', 'paella', 'churros', 'pastel de nata',
        'greek salad', 'kalamata olives', 'souvlaki', 'gyro', 'bratwurst', 'schnitzel',
        'pretzel', 'goulash', 'cornish pasty', 'pierogi', 'borscht',
        'jollof rice', 'fufu', 'egusi', 'cassava', 'injera', 'doro wat', 'couscous',
        'koshari', 'taameya', 'harissa', 'biltong',
        'taco', 'burrito', 'quesadilla', 'enchiladas', 'tamale', 'salsa',
        'pupusa', 'feijoada', 'pao de queijo', 'acai bowl', 'tapioca crepe',
        'ceviche', 'empanada', 'arepa', 'chimichurri', 'milanesa', 'choripan', 'jerk chicken', 'doubles',
        'chili', 'mac and cheese', 'gumbo', 'poke bowl', 'bagel', 'pancakes', 'cheeseburger', 'flat white'
    ];
    for (const key of aliasSweep) {
        const phrase = `1 ${key}`;
        const wRes = plain(a.run(`rustWasm.parseNaturalMeal(${json(phrase)})`));
        const fRes = plain(a.run(`__fb.parseNaturalMeal(${json(phrase)})`));
        assert.deepEqual(fRes, wRes, `strict-CSP NLP parity mismatch on ${json(phrase)}`);
        assert.equal(wRes.items.length, 1, `unexpected split on ${json(phrase)}`);
        assert.equal(wRes.items[0].matched, true, `unmatched world alias ${json(phrase)}`);
    }

    // Voice-dictation trailing punctuation & diacritic parity
    for (const phrase of [
        '1 bowl phở bò.',
        '2 bánh mì!',
        '1 pão de queijo?',
        '2 döner kebab.',
        '1 "crêpe", 1 flat white.',
        '1 roll!',
        '2 skewers?'
    ]) {
        const wRes = plain(a.run(`rustWasm.parseNaturalMeal(${json(phrase)})`));
        const fRes = plain(a.run(`__fb.parseNaturalMeal(${json(phrase)})`));
        assert.deepEqual(fRes, wRes, `voice-punct WASM != fallback on ${json(phrase)}`);
        assert.ok(wRes.items.every(it => it.matched), `unmatched clause in ${json(phrase)}`);
    }

    // Blocking Fix 1 NLP regression: taco phrases must NEVER resolve to Brazilian non-taco dishes
    const forbiddenBrazilianOnTaco = new Set([
        'Feijoada (Brazilian Black Bean & Pork Stew)',
        'Coxinha (Brazilian Crispy Chicken Croquette)',
        'Pao de Queijo (Brazilian Cheese Bread)',
        'Acai Bowl (With Granola & Banana)',
        'Picanha / Churrasco (Brazilian Grilled Sirloin)',
        'Tapioca Crepe (Brazilian Cassava Flatbread)'
    ]);
    for (const phrase of ['2 pork taco', '2 chicken taco', '2 cheese taco', '2 banana taco']) {
        const wRes = plain(a.run(`rustWasm.parseNaturalMeal(${json(phrase)}, [])`));
        const fRes = plain(a.run(`__fb.parseNaturalMeal(${json(phrase)}, [])`));
        assert.deepEqual(fRes, wRes, `taco NLP WASM != fallback on ${json(phrase)}`);
        for (const it of wRes.items) {
            assert.ok(
                !forbiddenBrazilianOnTaco.has(it.food && it.food.name),
                `Brazilian dish hijacked ${json(phrase)}: got '${it.food && it.food.name}'`
            );
        }
    }

    // Explicit M1/M2 extraFoods & disambiguation regression locks
    const mkCustom = (name, unit, qty, lbl) => ({
        name, calories: 180, protein: 12, carbs: 20, fats: 6,
        fiber: 2, sugar: 2, addedSugar: 0, saturatedFat: 1.5, netCarbs: 18,
        servingSize: 100, servingUnit: unit, servingQuantity: qty, servingLabel: lbl,
        type: 'Mixed Dish', store: 'Custom', micros: {}
    });

    const wFr = plain(a.run(`rustWasm.parseNaturalMeal('1 bowl fried rice', ${json([mkCustom('Egg Fried Rice', 'g', 250, '1 bowl (250 g)')])})`));
    const fFr = plain(a.run(`__fb.parseNaturalMeal('1 bowl fried rice', ${json([mkCustom('Egg Fried Rice', 'g', 250, '1 bowl (250 g)')])})`));
    assert.deepEqual(fFr, wFr);
    assert.equal(wFr.items[0].food.name, 'Egg Fried Rice');

    const wCt = plain(a.run(`rustWasm.parseNaturalMeal('2 chicken tacos and 2 tbsp guacamole', ${json([mkCustom('Chicken Taco', 'g', 85, '1 taco (85 g)')])})`));
    const fCt = plain(a.run(`__fb.parseNaturalMeal('2 chicken tacos and 2 tbsp guacamole', ${json([mkCustom('Chicken Taco', 'g', 85, '1 taco (85 g)')])})`));
    assert.deepEqual(fCt, wCt);
    assert.equal(wCt.items[0].food.name, 'Chicken Taco');
    assert.equal(wCt.items[0].amount, 170);

    const wFish = plain(a.run(`rustWasm.parseNaturalMeal('1 plate fish and cheese')`));
    const fFish = plain(a.run(`__fb.parseNaturalMeal('1 plate fish and cheese')`));
    assert.deepEqual(fFish, wFish);
    assert.equal(wFish.items[0].food.name, 'Fish and Chips (Battered Cod, per 100g)');
    assert.equal(wFish.items[0].amount, 300);

    const wTea = plain(a.run(`rustWasm.parseNaturalMeal('1 cup tea, 1 g.')`));
    const fTea = plain(a.run(`__fb.parseNaturalMeal('1 cup tea, 1 g.')`));
    assert.deepEqual(fTea, wTea);
    assert.equal(wTea.items[0].food.name, 'Masala Chai (Spiced Milk Tea, Sweetened)');
    assert.equal(wTea.items[1].matched, false);

    const wGohan = plain(a.run(`rustWasm.parseNaturalMeal('1 gōhan')`));
    const fGohan = plain(a.run(`__fb.parseNaturalMeal('1 gōhan')`));
    assert.deepEqual(fGohan, wGohan);
    assert.equal(wGohan.items[0].food.name, 'White Rice (Cooked, Japanese Short Grain)');
});

test('M3 nutritional invariants, Total-Carb compliance, biological micronutrient authenticity & global vector uniqueness', () => {
    const a = app();
    a.run('var __fb = createMacroFlowJsFallback();');

    const wFull = plain(a.run('rustWasm.fullStapleFoods()'));
    const fFull = plain(a.run('__fb.fullStapleFoods()'));
    assert.equal(wFull.length, fFull.length);

    const rda = plain(a.run('rustWasm.rdaProfiles().male_19_50'));
    const microVecSeen = new Map();
    const worldRdaVecs = [];
    const worldRegionSet = new Set(WORLD_REGIONS.map(([r]) => r));

    const isExemptMinMicros = f =>
        f.type === 'Supplement' ||
        (f.type === 'Fats/Oils' && f.fats >= 95.0) ||
        (f.carbs >= 95.0 && f.sugar >= 90.0 && f.fiber < 1.0) ||
        (f.type === 'Beverage' && f.calories <= 10);

    for (let i = 0; i < wFull.length; i++) {
        const wf = wFull[i];
        const ff = fFull[i];
        assert.equal(ff.name, wf.name);
        assert.deepEqual(ff.micros, wf.micros, `micros diverged for '${wf.name}'`);
        assert.equal(Object.keys(wf.micros).length, 26);

        // Total Carbohydrate & netCarbs invariants across entire catalog
        assert.ok(wf.carbs >= wf.fiber - 0.01, `carbs < fiber for ${wf.name}`);
        const sugarTol = wf.name === 'Whole Milk (3.25% Fat)' ? 0.30 : 0.01;
        assert.ok(wf.carbs >= wf.sugar - sugarTol, `carbs < sugar for ${wf.name}`);
        assert.ok(wf.sugar >= wf.addedSugar - 0.01, `sugar < addedSugar for ${wf.name}`);
        const expectedNet = Math.floor(Math.max(0, wf.carbs - wf.fiber) * 10 + 0.5) / 10;
        assert.equal(wf.netCarbs, expectedNet, `netCarbs mismatch for ${wf.name}`);

        const nonzero = Object.entries(wf.micros)
            .filter(([, v]) => v > 0)
            .sort((x, y) => x[0].localeCompare(y[0]));
        if (!isExemptMinMicros(wf)) {
            assert.ok(nonzero.length >= 5, `expected >= 5 non-zero micros for ${wf.name}, got ${nonzero.length}`);
            const sig = nonzero.map(([k, v]) => `${k}:${v.toFixed(4)}`).join('|');
            assert.ok(
                !microVecSeen.has(sig),
                `duplicate micronutrient vector shared by '${microVecSeen.get(sig)}' and '${wf.name}'`
            );
            microVecSeen.set(sig, wf.name);
            if (!isExemptMinMicros(wf)) {
                const vec = Object.keys(wf.micros).map(k => (wf.micros[k] || 0) / (rda[k] || 1));
                const norm = Math.sqrt(vec.reduce((s, x) => s + x * x, 0));
                worldRdaVecs.push({ idx: i, isWorld: worldRegionSet.has(wf.region) && i >= 332, name: wf.name, vec, norm });
            }
        }
    }

    // Anti-constant-ratio scaling check across ALL 582 non-exempt staples (M3 x ALL < 0.995)
    for (let i = 0; i < worldRdaVecs.length; i++) {
        if (!worldRdaVecs[i].isWorld) continue;
        for (let j = 0; j < worldRdaVecs.length; j++) {
            if (i === j) continue;
            const aVec = worldRdaVecs[i];
            const bVec = worldRdaVecs[j];
            let dot = 0;
            for (let k = 0; k < aVec.vec.length; k++) dot += aVec.vec[k] * bVec.vec[k];
            const cos = dot / (aVec.norm * bVec.norm);
            assert.ok(
                cos < 0.995,
                `suspicious near-identical/scaled micronutrient vectors (cos=${cos.toFixed(6)}) for '${aVec.name}' vs '${bVec.name}'`
            );
        }
    }

    // Blocking Fix 5 & Fix 2 regressions across ALL 250 M3 world foods:
    // 1) 0/250 >1-decimal macro fields; 2) 0/250 defaultPortionFood() WASM<->fallback nutritional parity diffs;
    // 3) 0/250 scaleFoodPortion() 100->33.3->17.7->100 round-trip macro drift; 4) realistic tbsp density (10-20 g/tbsp)
    const macroFields = ['protein', 'carbs', 'fats', 'fiber', 'sugar', 'addedSugar', 'saturatedFat'];
    const dpCompareFields = ['name', 'calories', ...macroFields, 'netCarbs', 'servingSize', 'servingUnit', 'servingQuantity', 'servingLabel', 'micros'];
    const worldOnly = wFull.slice(332, 582);
    assert.equal(worldOnly.length, 250);
    for (const wf of worldOnly) {
        for (const k of macroFields) {
            assert.ok(
                Math.abs(Math.round(wf[k] * 10) / 10 - wf[k]) < 1e-9,
                `M3 world food '${wf.name}' has >1 decimal place on ${k}=${wf[k]}`
            );
        }

        const wDp = plain(a.run(`rustWasm.defaultPortionFood(${json(wf)})`));
        const fDp = plain(a.run(`__fb.defaultPortionFood(${json(wf)})`));
        for (const k of dpCompareFields) {
            assert.deepEqual(fDp[k], wDp[k], `defaultPortionFood() WASM != fallback on '${wf.name}'.${k}`);
        }

        const wRt = plain(a.run(`(() => { let x = ${json(wf)}; x = rustWasm.scaleFoodPortion(x, 33.3); x = rustWasm.scaleFoodPortion(x, 17.7); return rustWasm.scaleFoodPortion(x, 100); })()`));
        const fRt = plain(a.run(`(() => { let x = ${json(wf)}; x = __fb.scaleFoodPortion(x, 33.3); x = __fb.scaleFoodPortion(x, 17.7); return __fb.scaleFoodPortion(x, 100); })()`));
        assert.deepEqual(fRt, wRt, `scaleFoodPortion() round-trip WASM != fallback on '${wf.name}'`);
        for (const k of macroFields) {
            assert.equal(wRt[k], wf[k], `scaleFoodPortion() round-trip drift on '${wf.name}'.${k}: ${wf[k]} -> ${wRt[k]}`);
        }

        const tbspMatch = wf.servingLabel.match(/([0-9.]+)\s*tbsp\b/i);
        if (tbspMatch) {
            const perTbsp = wf.servingQuantity / Number(tbspMatch[1]);
            assert.ok(
                perTbsp >= 10 && perTbsp <= 20,
                `unrealistic tbsp density ${perTbsp.toFixed(1)} g/tbsp on '${wf.name}' (${wf.servingLabel})`
            );
        }
    }

    // Hallmark biological micronutrient authenticity assertions
    const byName = new Map(wFull.map(f => [f.name, f]));
    const get = name => {
        const item = byName.get(name);
        assert.ok(item, `missing expected world food '${name}'`);
        return item;
    };

    const natto = get('Natto (Fermented Soybeans)');
    assert.ok(natto.micros.vitk >= 550 && natto.micros.iron <= 3.5 && natto.micros.vitb12 === 0 && natto.micros.vitd === 0);

    const biltong = get('Biltong (South African Air-Dried Spiced Beef)');
    assert.ok(biltong.protein >= 50 && biltong.micros.iron >= 5.5 && biltong.micros.zinc >= 8.0 && biltong.micros.vitb12 >= 3.5);

    const tahini = get('Tahini (Middle Eastern Sesame Seed Paste)');
    assert.ok(tahini.micros.calcium >= 400 && tahini.micros.iron >= 8.0 && tahini.micros.copper >= 1.4 && tahini.micros.vitb12 === 0);

    const injera = get('Injera (Ethiopian Fermented Teff Flatbread)');
    assert.ok(injera.micros.iron <= 3.2 && injera.micros.manganese >= 2.0 && injera.micros.calcium >= 50 && injera.micros.vitb12 === 0);

    const ilish = get('Shorshe Ilish (Bangladeshi Hilsa in Mustard Sauce)');
    assert.ok(ilish.micros.vitb12 >= 3.5 && ilish.micros.vitd >= 6.0 && ilish.micros.selenium >= 28);

    const tabbouleh = get('Tabbouleh (Parsley, Tomato & Bulgur Salad)');
    assert.ok(tabbouleh.micros.vitk >= 350 && tabbouleh.micros.vitc >= 30 && tabbouleh.micros.potassium >= 250 && tabbouleh.micros.vitb12 === 0);

    const sauerkraut = get('Sauerkraut (German Fermented Cabbage)');
    assert.equal(sauerkraut.fats, 0.2);
    assert.equal(sauerkraut.saturatedFat, 0);
    assert.ok(sauerkraut.micros.vitc >= 12 && sauerkraut.micros.sodium >= 500 && sauerkraut.micros.vitb12 === 0);

    const olives = get('Kalamata Olives (Cured Greek Olives)');
    assert.ok(olives.micros.vite >= 3.0 && olives.micros.sodium >= 1200 && olives.micros.vitb12 === 0);

    const barramundi = get('Barramundi Fillet (Grilled, Australian)');
    assert.ok(barramundi.micros.vitd >= 2.5 && barramundi.micros.vitb12 >= 1.5 && barramundi.micros.selenium >= 30);

    const salmonSushi = get('Salmon Nigiri Sushi');
    assert.ok(salmonSushi.micros.vitd >= 4.5 && salmonSushi.micros.vitb12 >= 1.5);

    const chowder = get('New England Clam Chowder (Creamy Soup)');
    assert.ok(chowder.micros.vitb12 >= 4.0);

    // Blocking Fix 4 & polish biological micronutrient completeness checks
    assert.ok(get('Quiche Lorraine (Egg, Cream & Bacon Tart)').micros.thiamin >= 0.15);
    assert.ok(get('Beef Stroganoff (Creamy Mushroom Beef)').micros.calcium >= 40);
    assert.ok(get('Beef Stroganoff (Creamy Mushroom Beef)').micros.iron >= 1.5);
    assert.ok(get('Picanha / Churrasco (Brazilian Grilled Sirloin)').micros.iron >= 2.0);
    assert.ok(get('Doner Kebab (Turkish Spiced Spit-Roasted Meat)').micros.iron >= 2.0);
    assert.ok(get('Swedish Meatballs (Kottbullar)').micros.iron >= 1.5);
    assert.ok(get('Boerewors (South African Coiled Spiced Sausage)').micros.iron >= 1.5);
    assert.ok(get('Chicken Shawarma (Levantine Spit-Roasted Chicken)').micros.iron >= 1.0);
    assert.ok(get('Jamaican Jerk Chicken (Spiced Grilled Chicken)').micros.iron >= 1.0);
    assert.ok(get('Kaya Toast (Singaporean Coconut Jam Toast)').micros.vitd >= 0.3);
    assert.ok(get('Jamaican Rice and Peas (Coconut Kidney Bean Rice)').micros.potassium >= 200);
    assert.ok(get('Baklava (Pistachio & Walnut Phyllo Pastry)').micros.vitb12 <= 0.06);
    assert.ok(get('Acai Bowl (With Granola & Banana)').micros.sodium >= 10);
    assert.ok(get('Butter Croissant (French Flaky Pastry)').micros.calcium >= 30);
    assert.ok(get('Carne Asada / Al Pastor Taco (Corn Tortilla)').micros.thiamin >= 0.15);

    // Systematic biological completeness sweep across all 250 M3 world foods
    for (const wf of worldOnly) {
        const nl = wf.name.toLowerCase();
        if (/(pork|bacon|ham|guanciale|char siu|tonkatsu|bratwurst|schnitzel|sisig|choripan|carnitas|tamale|feijoada|boerewors|meatball|kielbasa|al pastor|griot|pozole|lu rou|samgyeopsal|jiaozi|xiaolongbao|gyoza|tonkotsu|banh mi|bun cha|com tam|lumpia|gumbo)/.test(nl)) {
            assert.ok(wf.micros.thiamin > 0, `pork/bacon world dish missing thiamin: '${wf.name}'`);
        }
        if (/(cheese|cream|milk|yogurt|labneh|ayran|ricotta|parmesan|mascarpone|mozzarella|feta|halloumi|brie|butter|queso|quesadilla|macaroni|carbonara|lasagna|quiche|stroganoff|fondue|poutine|tiramisu|tres leches|flan|croissant|latte|flat white|chowder|pierogi|pao de queijo|condensed milk|pastel de nata|buttermilk)/.test(nl)) {
            assert.ok(wf.micros.calcium > 0, `dairy/cheese/cream world dish missing calcium: '${wf.name}'`);
        }
        if (
            wf.type === 'Meat' ||
            /(beef|lamb|mutton|steak|sirloin|brisket|meatball|kebab|doner|bulgogi|galbi|rendang|nihari|haleem|biltong|boerewors|burger|cheeseburger|chili|stroganoff|goulash|picanha|churrasco|milanesa|suya|bolognese|lasagna|pasty|shepherd|pho bo|carne|birria|gyudon|tapsilog|nyama|koobideh|ghormeh|tajine|tagine|lomo|pabellon)/.test(nl)
        ) {
            assert.ok(wf.micros.iron > 0, `red-meat/Meat world dish missing iron: '${wf.name}'`);
        }
    }

    // Exhaustive strictly plant-based / vegan zero vitb12 & zero vitd verification
    assert.equal(STRICTLY_VEGAN_WORLD_FOODS.length, 73);
    for (const name of STRICTLY_VEGAN_WORLD_FOODS) {
        const f = get(name);
        assert.equal(f.micros.vitb12, 0, `vegan world food '${name}' has non-zero vitb12=${f.micros.vitb12}`);
        assert.equal(f.micros.vitd, 0, `vegan world food '${name}' has non-zero vitd=${f.micros.vitd}`);
    }
});

test('M3 Micronutrient Advisor lock (Dark Chocolate Iron #2 & Copper #3 across all 4 RDA profiles) & fallback filler safety', () => {
    const a = app();
    a.run('var __fb = createMacroFlowJsFallback();');

    const excludedTypes = new Set(['Sweet', 'Snack', 'Beverage', 'Condiment', 'Fats/Oils', 'Mixed Dish', 'Supplement']);
    const rdaProfiles = plain(a.run('rustWasm.rdaProfiles()'));
    const essentialNutrients = plain(a.run('rustWasm.micronutrientDefinitions()'))
        .filter(d => !d.isLimit)
        .map(d => d.id);
    assert.equal(essentialNutrients.length, 25);

    // Dark Chocolate (70% Cacao) rank lock across ALL 4 RDA profiles (WASM + fallback)
    for (const profileKey of ['male_19_50', 'female_19_50', 'male_51_plus', 'female_51_plus']) {
        const targets = rdaProfiles[profileKey];
        assert.ok(targets, `missing RDA profile '${profileKey}'`);

        for (const [nutrient, expectedIdx] of [['iron', 1], ['copper', 2]]) {
            const intakes = { ...targets, [nutrient]: 0 };
            const wAdv = plain(a.run(`rustWasm.micronutrientGapAdvice(${json({ avgIntakes: intakes, targets })})`));
            const fAdv = plain(a.run(`__fb.micronutrientGapAdvice(${json({ avgIntakes: intakes, targets })})`));
            assert.deepEqual(
                fAdv.gaps[0].topFoods.map(x => `${x.name}|${x.portionLabel}|${x.amount}`),
                wAdv.gaps[0].topFoods.map(x => `${x.name}|${x.portionLabel}|${x.amount}`),
                `advisor parity diverged on ${profileKey}/${nutrient}`
            );
            assert.equal(
                wAdv.gaps[0].topFoods[expectedIdx].name,
                'Dark Chocolate (70% Cacao)',
                `Dark Chocolate displaced on ${profileKey}/${nutrient}: got ${json(wAdv.gaps[0].topFoods.map(x => x.name))}`
            );
        }
    }

    // All 25 essential nutrients safety + WASM === fallback parity
    const maleTargets = rdaProfiles.male_19_50;
    for (const nutrient of essentialNutrients) {
        const intakes = { ...maleTargets, [nutrient]: 0 };
        const wAdv = plain(a.run(`rustWasm.micronutrientGapAdvice(${json({ avgIntakes: intakes, targets: maleTargets })})`));
        const fAdv = plain(a.run(`__fb.micronutrientGapAdvice(${json({ avgIntakes: intakes, targets: maleTargets })})`));
        assert.deepEqual(
            fAdv.gaps[0].topFoods.map(x => `${x.name}|${x.portionLabel}|${x.amount}`),
            wAdv.gaps[0].topFoods.map(x => `${x.name}|${x.portionLabel}|${x.amount}`),
            `advisor topFoods diverged on '${nutrient}'`
        );
        for (const tf of wAdv.gaps[0].topFoods) {
            const f = tf.food;
            if (f.name === 'Dark Chocolate (70% Cacao)') continue;
            assert.ok(!excludedTypes.has(f.type), `excluded type ${f.type} leaked into ${nutrient} advisor: ${f.name}`);
            assert.ok((Number(f.addedSugar) || 0) <= 10, `high addedSugar food leaked into ${nutrient} advisor: ${f.name}`);
        }
    }

    // Blocking Fix 3 regression: reclassified composite/high-fat/marinated dishes MUST be Mixed Dish
    const allByName = new Map(plain(a.run('rustWasm.fullStapleFoods()')).map(f => [f.name, f]));
    for (const name of [
        'Som Tum (Thai Green Papaya Salad)',
        'Kabab Koobideh (Persian Grilled Minced Lamb Skewers)',
        'Seekh Kebab / Chapli Kebab (Spiced Grilled Meat)',
        'Bulgogi (Korean Marinated Grilled Beef)'
    ]) {
        assert.equal(allByName.get(name)?.type, 'Mixed Dish', `expected '${name}' to be classified as Mixed Dish`);
    }

    // Strict-CSP fallback suggestMacroFillers & extraFoods safety against rich/fried/pastry/cured/composite world foods
    const blockedWorldFoods = new Set([
        'Som Tum (Thai Green Papaya Salad)',
        'Kabab Koobideh (Persian Grilled Minced Lamb Skewers)',
        'Seekh Kebab / Chapli Kebab (Spiced Grilled Meat)',
        'Bulgogi (Korean Marinated Grilled Beef)',
        'Butter Croissant (French Flaky Pastry)',
        'Roti Canai (Malaysian Flaky Griddle Flatbread)',
        'Bavarian Soft Pretzel (Laugenbrezel)',
        'Tonkatsu (Japanese Crispy Pork Cutlet)',
        'Korean Fried Chicken (Yangnyeom / Soy Garlic)',
        'Samgyeopsal (Korean Grilled Pork Belly)',
        'Bratwurst (German Grilled Pork Sausage)',
        'Biltong (South African Air-Dried Spiced Beef)',
        'Jamon Serrano (Spanish Dry-Cured Ham)',
        'Churros (Spanish Fried Cinnamon Dough Pastry)',
        'Baklava (Pistachio & Walnut Phyllo Pastry)',
        'Patatas Bravas (Spanish Spiced Fried Potatoes)',
        'Yuca Frita / Tostones (Fried Cassava & Plantain)',
        'Kalamata Olives (Cured Greek Olives)',
        'Tahini (Middle Eastern Sesame Seed Paste)',
        'Sesame Oil / Chili Crisp (Chinese Aromatic Oil)'
    ]);
    for (const nutrient of essentialNutrients) {
        const intakes = { ...maleTargets, [nutrient]: 0 };
        const wAdv = plain(a.run(`rustWasm.micronutrientGapAdvice(${json({ avgIntakes: intakes, targets: maleTargets })})`));
        for (const tf of wAdv.gaps[0].topFoods) {
            assert.ok(!blockedWorldFoods.has(tf.name), `blocked world food leaked into ${nutrient} advisor: ${tf.name}`);
        }
    }
    for (const profile of [
        { remCalories: 680, remProtein: 42, remCarbs: 85, remFats: 18, remFiber: 8 },
        { remCalories: 420, remProtein: 10, remCarbs: 48, remFats: 20, remFiber: 3 },
        { remCalories: 540, remProtein: 18, remCarbs: 55, remFats: 26, remFiber: 4 },
        { remCalories: 360, remProtein: 35, remCarbs: 12, remFats: 18, remFiber: 2 }
    ]) {
        const fbFillers = plain(a.run(`__fb.suggestMacroFillers(${json(profile)})`));
        for (const sug of fbFillers.suggestions) {
            for (const item of sug.items || []) {
                assert.ok(
                    !blockedWorldFoods.has(item.name),
                    `blocked rich/fried/cured world food leaked into fallback suggestMacroFillers: ${item.name}`
                );
                assert.ok(!excludedTypes.has(item.type), `excluded type ${item.type} leaked into fallback fillers: ${item.name}`);
            }
        }
    }
});

test('M3 foodIcon() parity & semantic icon/tone validation for all 250 new world foods', () => {
    const a = app();
    a.run('var __fb = createMacroFlowJsFallback();');

    const iconKeys = new Set(plain(a.run('Object.keys(MF_ICON_PATHS)')));
    const allFoods = plain(a.run('rustWasm.fullStapleFoods()'));
    const worldFoods = allFoods.slice(332, 582);
    assert.equal(worldFoods.length, 250);
    const byName = new Map(worldFoods.map(f => [f.name, f]));

    for (const food of worldFoods) {
        const wIco = plain(a.run(`rustWasm.foodIcon(${json(food)})`));
        const fIco = plain(a.run(`__fb.foodIcon(${json(food)})`));
        assert.deepEqual(fIco, wIco, `foodIcon diverged for '${food.name}'`);
        assert.ok(VALID_CSS_TONES.has(wIco[1]), `invalid CSS tone '${wIco[1]}' for '${food.name}'`);
        assert.ok(iconKeys.has(wIco[0].replace(/^fa-/, '')), `missing MF_ICON_PATHS key '${wIco[0]}' for '${food.name}'`);
    }

    // Cold beverages -> fa-glass-water / drink
    for (const name of [
        'Ayran (Cold Salted Turkish Yogurt Drink)',
        'Thai Iced Tea (Cha Yen, With Condensed Milk)',
        'Bubble Tea / Boba Milk Tea (With Tapioca Pearls)',
        'Ca Phe Sua Da (Vietnamese Iced Coffee)',
        'Horchata (Mexican Cinnamon Rice Drink)'
    ]) {
        assert.deepEqual(plain(a.run(`rustWasm.foodIcon(${json(byName.get(name))})`)), ['fa-glass-water', 'drink']);
    }

    // Hot beverages -> fa-mug-hot / drink
    for (const name of [
        'Matcha Latte (With Milk, Lightly Sweetened)',
        'Yerba Mate (Brewed Herbal Infusion)',
        'Flat White Coffee (Espresso & Whole Milk)'
    ]) {
        assert.deepEqual(plain(a.run(`rustWasm.foodIcon(${json(byName.get(name))})`)), ['fa-mug-hot', 'drink']);
    }

    // Sweets & snacks -> fa-cookie / sweet
    for (const name of [
        'Churros (Spanish Fried Cinnamon Dough Pastry)',
        'Pastel de Nata (Portuguese Egg Custard Tart)',
        'Tiramisu (Italian Espresso Mascarpone Dessert)',
        'Baklava (Pistachio & Walnut Phyllo Pastry)',
        'Butter Croissant (French Flaky Pastry)',
        'Biltong (South African Air-Dried Spiced Beef)',
        'Jamon Serrano (Spanish Dry-Cured Ham)'
    ]) {
        assert.deepEqual(plain(a.run(`rustWasm.foodIcon(${json(byName.get(name))})`)), ['fa-cookie', 'sweet']);
    }

    // Condiments -> fa-jar / fat; Fats/Oils -> fa-bottle-droplet / fat; Seafood -> fa-fish / fish
    for (const name of [
        'Tahini (Middle Eastern Sesame Seed Paste)',
        'Kalamata Olives (Cured Greek Olives)',
        'Gochujang (Korean Fermented Chili Paste)',
        'Sambal Oelek (Indonesian Chili Paste)',
        'Harissa Paste (North African Chili Spice Paste)',
        'Chimichurri Sauce (Argentine Herb & Garlic Sauce)'
    ]) {
        assert.deepEqual(plain(a.run(`rustWasm.foodIcon(${json(byName.get(name))})`)), ['fa-jar', 'fat']);
    }
    assert.deepEqual(
        plain(a.run(`rustWasm.foodIcon(${json(byName.get('Sesame Oil / Chili Crisp (Chinese Aromatic Oil)'))})`)),
        ['fa-bottle-droplet', 'fat']
    );
    assert.deepEqual(
        plain(a.run(`rustWasm.foodIcon(${json(byName.get('Barramundi Fillet (Grilled, Australian)'))})`)),
        ['fa-fish', 'fish']
    );
    for (const name of [
        'Pho Bo (Vietnamese Beef Noodle Soup)',
        'Pad Thai (Thai Stir-Fried Rice Noodles)',
        'Jollof Rice (West African Spiced Tomato Rice)',
        'Beef Nihari (Pakistani Slow-Cooked Shank Stew)',
        'Pizza Margherita (Neapolitan Thin Crust)',
        'Carne Asada / Al Pastor Taco (Corn Tortilla)'
    ]) {
        assert.deepEqual(plain(a.run(`rustWasm.foodIcon(${json(byName.get(name))})`)), ['fa-bowl-food', 'meal']);
    }
});

test('M3 warm global search latency (< 1.0 ms/query) & bundle size budget (<= 2.90 MB)', () => {
    const a = app();
    const queries = [
        'ramen', 'phở bò', 'bánh mì', 'pad thai', 'laksa',
        'nihari', 'kacchi biryani', 'shawarma', 'döner', 'baklava',
        'croissant', 'paella', 'pierogi', 'jollof rice', 'injera',
        'tacos', 'feijoada', 'pão de queijo', 'ceviche', 'flat white'
    ];
    // Warm STAPLE_INDEX OnceCell & V8 JIT inside VM before timing
    a.run(`(() => { const qs = ${json(queries.slice(0, 6))}; for (const q of qs) rustWasm.searchStaples(q, 25); })()`);

    const iterations = 20; // 400 warm queries inside a single VM run
    const t0 = performance.now();
    a.run(`(() => {
        const qs = ${json(queries)};
        for (let i = 0; i < ${iterations}; i++) {
            for (const q of qs) rustWasm.searchStaples(q, 25);
        }
    })()`);
    const elapsedMs = performance.now() - t0;
    const avgMs = elapsedMs / (iterations * queries.length);
    assert.ok(
        avgMs < 1.0,
        `expected average warm global search latency < 1.0 ms/query, measured ${avgMs.toFixed(3)} ms/query (${elapsedMs.toFixed(1)} ms / 400 queries)`
    );

    const appJsBytes = fs.statSync(path.join(__dirname, '..', 'dist', 'app.js')).size;
    assert.ok(
        appJsBytes <= 2_900_000,
        `dist/app.js exceeded M3 headroom budget (<= 2,900,000 B): ${appJsBytes} B`
    );
});
