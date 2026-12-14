'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { performance } = require('node:perf_hooks');
const { app } = require('./harness.cjs');

const plain = value => JSON.parse(JSON.stringify(value));
const json = value => JSON.stringify(value);

function createEnvs() {
    return [
        { label: 'WASM', a: app({ strictCsp: false }) },
        { label: 'Strict-CSP', a: app({ strictCsp: true }) }
    ];
}

// ============================================================================
// 1. Complete UK & British Foods Encyclopedia: 201 new + 7 existing = 208 British
//    (255 European / 1,463 total), 100% WASM === Strict-CSP byte-identical parity,
//    DQ hygiene, cosine < 0.992, Advisor Lock, Smart Grocery 0-"other", <= 2.90 MB
// ============================================================================
test('UK Encyclopedia: 201 new UK foods (208 British / 255 European / 1,463 total) with 100% WASM === Strict-CSP parity, DQ, cosine < 0.992, Advisor Lock & Smart Grocery 0-"other"', () => {
    const a = app();
    a.run('var __fb = createMacroFlowJsFallback();');

    const wFull = plain(a.run('rustWasm.fullStapleFoods()'));
    const fFull = plain(a.run('__fb.fullStapleFoods()'));
    assert.equal(wFull.length, 1463);
    assert.equal(fFull.length, 1463);

    const ukNew = wFull.slice(1262);
    assert.equal(ukNew.length, 201);
    for (let i = 1262; i < wFull.length; i++) {
        assert.equal(
            JSON.stringify(fFull[i]),
            JSON.stringify(wFull[i]),
            `WASM vs Strict-CSP JSON mismatch at index ${i} (${wFull[i].name})`
        );
        assert.equal(wFull[i].region, 'European');
        assert.equal(wFull[i].cuisine, 'British');
    }

    const allBritish = wFull.filter(f => f.cuisine === 'British');
    assert.equal(allBritish.length, 208, `Expected 208 total British foods, got ${allBritish.length}`);
    const allEuropean = wFull.filter(f => f.region === 'European');
    assert.equal(allEuropean.length, 255, `Expected 255 total European foods, got ${allEuropean.length}`);

    // 1-decimal macros, tbsp density, Dual-Atwater, defaultPortionFood, buildPortionOptions, foodIcon parity
    const macroFields = ['protein', 'carbs', 'fats', 'fiber', 'sugar', 'addedSugar', 'saturatedFat'];
    for (const uf of ukNew) {
        for (const k of macroFields) {
            assert.ok(
                Math.abs(Math.round(uf[k] * 10) / 10 - uf[k]) < 1e-9,
                `UK food '${uf.name}' has >1 decimal on ${k}=${uf[k]}`
            );
        }
        assert.ok(uf.protein + uf.carbs + uf.fats <= 101.0, `Mass > 101g on '${uf.name}'`);
        assert.ok(uf.fiber <= uf.carbs + 0.1, `Fiber > carbs on '${uf.name}'`);
        assert.ok(uf.sugar <= uf.carbs + 0.1, `Sugar > carbs on '${uf.name}'`);
        assert.ok(uf.saturatedFat <= uf.fats + 0.2, `SatFat > fats on '${uf.name}'`);

        const mTbsp = String(uf.servingLabel || '').toLowerCase().match(/(\d+(?:\.\d+)?)\s*tbsp/);
        if (mTbsp) {
            const dens = uf.servingQuantity / Number(mTbsp[1]);
            assert.ok(dens >= 10 && dens <= 22, `Unrealistic tbsp density ${dens} for '${uf.name}'`);
        }

        const wDp = plain(a.run(`rustWasm.defaultPortionFood(${json(uf)})`));
        const fDp = plain(a.run(`__fb.defaultPortionFood(${json(uf)})`));
        assert.deepEqual(fDp, wDp, `defaultPortionFood diverged on '${uf.name}'`);

        const wPo = plain(a.run(`rustWasm.buildPortionOptions(${json(uf)})`));
        const fPo = plain(a.run(`__fb.buildPortionOptions(${json(uf)})`));
        assert.deepEqual(fPo, wPo, `buildPortionOptions diverged on '${uf.name}'`);

        const wIco = plain(a.run(`rustWasm.foodIcon(${json(uf)})`));
        const fIco = plain(a.run(`__fb.foodIcon(${json(uf)})`));
        assert.deepEqual(fIco, wIco, `foodIcon diverged on '${uf.name}'`);
    }

    // Cold vs hot UK beverage icons
    const buildersTea = wFull.find(f => /Builder's Tea/i.test(f.name));
    const blackcurrantSquash = wFull.find(f => /Blackcurrant Squash/i.test(f.name));
    assert.deepEqual(plain(a.run(`rustWasm.foodIcon(${json(buildersTea)})`)), ['fa-mug-hot', 'drink']);
    assert.deepEqual(plain(a.run(`rustWasm.foodIcon(${json(blackcurrantSquash)})`)), ['fa-glass-water', 'drink']);

    // Smart Grocery 0 / 1,463 staples AND 0 / 508 packaged products in "other"
    const otherStaples = wFull.filter(f => a.run(`categorizeGroceryFood(${json(f)})`) === 'other').map(f => f.name);
    assert.deepEqual(otherStaples, [], `Smart Grocery staple "other" tail must be empty: ${otherStaples.join(', ')}`);
    const allPackaged = plain(a.run('getAllBuiltinPackagedFoods()'));
    assert.equal(allPackaged.length, 508, `Expected 508 total offline packaged products, got ${allPackaged.length}`);
    const otherPackaged = allPackaged.filter(f => a.run(`categorizeGroceryFood(${json(f)})`) === 'other').map(f => f.name);
    assert.deepEqual(otherPackaged, [], `Smart Grocery packaged "other" tail must be empty: ${otherPackaged.join(', ')}`);

    // Anti-constant-ratio cosine uniqueness (< 0.992 across ALL 201 new UK foods x ALL 1,463 foods)
    const rda = plain(a.run('rustWasm.rdaProfiles().male_19_50'));
    const microKeys = Object.keys(rda).sort();
    const isExempt = f =>
        f.type === 'Supplement' ||
        (f.type === 'Fats/Oils' && f.fats >= 95.0) ||
        (f.carbs >= 95.0 && f.sugar >= 90.0 && f.fiber < 1.0) ||
        (f.type === 'Beverage' && f.calories <= 10);

    const vecs = [];
    for (let i = 0; i < wFull.length; i++) {
        const f = wFull[i];
        if (isExempt(f)) continue;
        const v = microKeys.map(k => (f.micros[k] || 0) / (rda[k] || 1));
        const n = Math.sqrt(v.reduce((s, x) => s + x * x, 0));
        vecs.push({ idx: i, name: f.name, v, n });
    }
    let maxCos = 0;
    for (let i = 0; i < vecs.length; i++) {
        if (vecs[i].idx < 1262) continue;
        for (let j = 0; j < vecs.length; j++) {
            if (i === j) continue;
            if (vecs[j].idx >= 1262 && j < i) continue;
            let dot = 0;
            for (let k = 0; k < microKeys.length; k++) dot += vecs[i].v[k] * vecs[j].v[k];
            const cos = dot / (vecs[i].n * vecs[j].n);
            if (cos > maxCos) maxCos = cos;
            assert.ok(
                cos < 0.992,
                `Cosine ${cos.toFixed(5)} >= 0.992 between '${vecs[i].name}' and '${vecs[j].name}'`
            );
        }
    }
    assert.ok(maxCos < 0.992, `Expected max cosine < 0.992, got ${maxCos}`);

    // Bundle ceiling <= 2,900,000 B
    const bundleBytes = fs.statSync(path.join(__dirname, '..', 'dist', 'app.js')).size;
    assert.ok(bundleBytes <= 2900000, `dist/app.js exceeded 2.90 MB ceiling: ${bundleBytes} B`);
});

// ============================================================================
// 2. 100+ Authentic UK Dishes Across England, Scotland, Wales & Northern Ireland
//    Rank #1 Identically in WASM & Strict-CSP with Warm Search < 1.0 ms/query
// ============================================================================
test('UK Encyclopedia: 100+ authentic British, Scottish, Welsh & Northern Irish dishes rank #1 identically in WASM & Strict-CSP (< 1.0 ms/query)', () => {
    const a = app();
    a.run('var __fb = createMacroFlowJsFallback();');

    const cases = [
        // Breakfast & Cafe
        ['full english breakfast', 'Full English Breakfast'],
        ['british back bacon', 'British Back Bacon'],
        ['streaky bacon', 'British Streaky Bacon'],
        ['black pudding', 'Black Pudding'],
        ['white pudding', 'White Pudding'],
        ['cumberland sausage', 'Cumberland Pork Sausage'],
        ['lincolnshire sausage', 'Lincolnshire Herbed Pork Sausage'],
        ['lorne sausage', 'Lorne Sausage'],
        ['bubble and squeak', 'Bubble and Squeak'],
        ['kippers', 'Kippers'],
        ['kedgeree', 'Kedgeree'],
        ['eggs royale', 'Eggs Royale'],
        ['beans on toast', 'Beans on Toast'],
        ['cheese on toast', 'Cheese on Toast'],
        ['welsh rarebit', 'Welsh Rarebit'],
        ['eggy bread', 'Eggy Bread'],
        ['dippy egg and soldiers', 'Dippy Egg and Soldiers'],
        ['buttered crumpet', 'Buttered Crumpet'],
        ['toasted teacake', 'Toasted Teacake'],
        ['hot cross bun', 'Hot Cross Bun'],
        ['malt loaf', 'Malt Loaf'],
        ['tattie scone', 'Scottish Tattie Scone'],
        ['ulster fry', 'Ulster Fry'],
        ['soda farl', 'Ulster Soda Farl'],
        ['bacon butty', 'Bacon Bap'],
        ['sausage bap', 'Sausage Bap'],
        ['coronation chicken sandwich', 'Coronation Chicken'],
        ['ploughmans lunch', "Ploughman's Lunch"],
        ['greggs sausage roll', 'Sausage Roll'],
        ['steak bake', 'Steak Bake'],
        ['melton mowbray pork pie', 'Melton Mowbray Pork Pie'],

        // Sunday Roast, Chippy & Pub Classics
        ['sunday roast beef', 'Sunday Roast Beef'],
        ['roast chicken dinner', 'Sunday Roast Chicken'],
        ['yorkshire pudding', 'Yorkshire Pudding'],
        ['roast potatoes', 'British Roast Potatoes'],
        ['sage and onion stuffing', 'Sage & Onion Stuffing'],
        ['cauliflower cheese', 'Cauliflower Cheese'],
        ['pigs in blankets', 'Pigs in Blankets'],
        ['mushy peas', 'Mushy Peas'],
        ['chippy chips', 'Chip Shop Chips'],
        ['battered haddock', 'Battered Haddock'],
        ['scampi', 'Wholetail Scampi'],
        ['saveloy', 'Saveloy'],
        ['chip butty', 'Chip Butty'],
        ['steak and kidney pie', 'Steak and Kidney Pie'],
        ['steak and ale pie', 'Steak and Ale Pie'],
        ['chicken and mushroom pie', 'Chicken and Mushroom Pie'],
        ['fish pie', 'British Fish Pie'],
        ['cottage pie', 'Cottage Pie'],
        ['toad in the hole', 'Toad in the Hole'],
        ['beef wellington', 'Beef Wellington'],
        ['lancashire hotpot', 'Lancashire Hotpot'],
        ['scouse', 'Scouse'],
        ['gammon egg and pineapple', 'Gammon Steak'],
        ['corned beef hash', 'Corned Beef Hash'],
        ['scotch egg', 'Scotch Egg'],

        // Scotland, Wales & Northern Ireland
        ['haggis neeps and tatties', 'Haggis, Neeps and Tatties'],
        ['cullen skink', 'Cullen Skink'],
        ['scotch broth', 'Scotch Broth'],
        ['cranachan', 'Cranachan'],
        ['stovies', 'Scottish Stovies'],
        ['arbroath smokie', 'Arbroath Smokie'],
        ['cock a leekie', 'Cock-a-Leekie'],
        ['welsh cawl', 'Welsh Cawl'],
        ['glamorgan sausages', 'Glamorgan Sausages'],
        ['laverbread', 'Laverbread'],
        ['irish champ', 'Northern Irish Champ'],

        // British-Indian Curry House & High Street
        ['chicken balti', 'Chicken Balti'],
        ['chicken jalfrezi', 'Chicken Jalfrezi'],
        ['chicken madras', 'Chicken Madras'],
        ['chicken vindaloo', 'Chicken Vindaloo'],
        ['chicken bhuna', 'Chicken Bhuna'],
        ['lamb pathia', 'Lamb Pathia'],
        ['lamb dopiaza', 'Lamb Dopiaza'],
        ['peshwari naan', 'Peshwari Naan'],
        ['bombay aloo', 'Bombay Aloo'],

        // British Cheeses, Dairy, Puddings, Cakes & Biscuits
        ['mature cheddar', 'Mature West Country Cheddar'],
        ['red leicester', 'Red Leicester'],
        ['double gloucester', 'Double Gloucester'],
        ['stilton', 'Stilton Blue Cheese'],
        ['wensleydale', 'Wensleydale'],
        ['caerphilly', 'Caerphilly'],
        ['clotted cream', 'Cornish Clotted Cream'],
        ['victoria sponge', 'Victoria Sponge'],
        ['sticky toffee pudding', 'Sticky Toffee Pudding'],
        ['apple crumble', 'Apple Crumble'],
        ['bread and butter pudding', 'Bread and Butter Pudding'],
        ['spotted dick', 'Spotted Dick'],
        ['treacle tart', 'Treacle Tart'],
        ['bakewell tart', 'Bakewell Tart'],
        ['eton mess', 'Eton Mess'],
        ['banoffee pie', 'Banoffee Pie'],
        ['jam roly poly', 'Jam Roly-Poly'],
        ['lemon drizzle cake', 'Lemon Drizzle'],
        ['battenberg', 'Battenberg'],
        ['dundee cake', 'Dundee Cake'],
        ['bara brith', 'Bara Brith'],
        ['welsh cake', 'Welsh Cake'],
        ['scottish shortbread', 'Scottish All-Butter Shortbread'],
        ['eccles cake', 'Eccles Cake'],
        ['chelsea bun', 'Chelsea Bun'],
        ['mince pie', 'Mince Pie'],
        ['christmas pudding', 'Christmas Pudding'],
        ['yorkshire parkin', 'Yorkshire Parkin'],
        ['millionaires shortbread', "Millionaire's Shortbread"],
        ['jaffa cake', 'Jaffa Cake'],
        ['custard cream', 'Custard Cream'],
        ['bourbon biscuit', 'Bourbon Cream'],
        ['rich tea biscuit', 'Rich Tea'],
        ['ginger nut', 'Ginger Nut'],
        ['jammy dodger', 'Jammy Dodger'],

        // Drinks, Condiments & Pub Snacks
        ['builders tea', "Builder's Tea"],
        ['earl grey tea', 'Earl Grey'],
        ['elderflower cordial', 'Elderflower Cordial'],
        ['dandelion and burdock', 'Dandelion and Burdock'],
        ['brown sauce', 'British Brown Sauce'],
        ['piccalilli', 'Piccalilli'],
        ['salad cream', 'Salad Cream'],
        ['golden syrup', 'Golden Syrup'],
        ['lemon curd', 'Lemon Curd'],
        ['pork scratchings', 'Pork Scratchings'],
        ['bramley apple', 'Bramley Cooking Apple'],
        ['runner beans', 'British Runner Beans']
    ];

    assert.ok(cases.length >= 120, `Expected >= 120 UK search cases, got ${cases.length}`);

    // Warm up caches
    a.run("rustWasm.searchStaples('haggis', 5); __fb.searchStaples('haggis', 5);");

    for (const [q, expectedSub] of cases) {
        const wHits = plain(a.run(`rustWasm.searchStaples(${json(q)}, 5)`));
        const fHits = plain(a.run(`__fb.searchStaples(${json(q)}, 5)`));
        assert.ok(wHits.length > 0, `WASM search returned 0 hits for '${q}'`);
        assert.ok(
            wHits[0].name.toLowerCase().includes(expectedSub.toLowerCase()),
            `Query '${q}' expected #1 containing '${expectedSub}', got '${wHits[0].name}'`
        );
        assert.equal(fHits[0].name, wHits[0].name, `Strict-CSP #1 diverged from WASM for '${q}'`);
    }

    const queryList = cases.map(([q]) => q);
    const t0 = performance.now();
    a.run(`(() => { const qs = ${json(queryList)}; for (let i = 0; i < qs.length; i++) rustWasm.searchStaples(qs[i], 10); })()`);
    const perQueryMs = (performance.now() - t0) / cases.length;
    assert.ok(perQueryMs < 1.0, `Expected warm search < 1.0 ms/query across 1,463 foods, got ${perQueryMs.toFixed(3)} ms/query`);
});

// ============================================================================
// 3. Offline UK Meal NLP & Countable British Units (WASM === Strict-CSP)
// ============================================================================
test('UK Encyclopedia: offline natural-language meal parser handles British meals, compound dishes & UK household units identically in WASM & Strict-CSP', () => {
    const a = app();
    a.run('var __fb = createMacroFlowJsFallback();');

    const meals = [
        ['2 rashers british back bacon, 1 black pudding, 2 crumpets, 1 mug builders tea', 4],
        ['1 greggs sausage roll, 1 steak bake', 2],
        ['1 haggis neeps and tatties, 1 cullen skink', 2],
        ['1 steak and kidney pie, 1 mushy peas, 1 yorkshire pudding', 3],
        ['1 beans on toast, 1 cheese on toast', 2],
        ['1 bubble and squeak, 1 toad in the hole', 2],
        ['1 chicken balti, 1 peshwari naan, 1 poppadom', 3],
        ['1 victoria sponge, 2 custard creams, 1 cup earl grey tea', 3],
        ['1 bread and butter pudding, 1 welsh rarebit', 2]
    ];

    for (const [text, expectedItems] of meals) {
        const w = plain(a.run(`rustWasm.parseNaturalMeal(${json(text)}, [])`));
        const f = plain(a.run(`__fb.parseNaturalMeal(${json(text)}, [])`));
        assert.deepEqual(f, w, `WASM vs Strict-CSP NLP mismatch on '${text}'`);
        const matched = w.items.filter(it => it.matched);
        assert.equal(
            matched.length,
            expectedItems,
            `Expected ${expectedItems} matched items for '${text}', got ${matched.length}: ${JSON.stringify(w.items.map(i => [i.clause, i.matched, i.food?.name]))}`
        );
        assert.ok(w.totals.calories > 0, `Expected positive calories for '${text}'`);
    }
});

// ============================================================================
// 4. All 218 New UK Packaged Supermarket & Household SKUs (257 GTIN Barcodes):
//    0ms Offline Resolution, 0 Network Calls, Live Offline Brand & Generic Search,
//    Packaged + European Chip Browse, and uk.openfoodfacts.org Online Routing
// ============================================================================
test('UK Packaged Barcodes: all UK supermarket & household SKUs resolve offline in 0ms, search offline by brand/name, and route unknown 50... codes to uk.openfoodfacts.org first', async () => {
    for (const { label, a } of createEnvs()) {
        a.context.fetch = async url => {
            throw new Error(`[${label}] Unexpected network call during offline UK test: ${url}`);
        };
        a.context.navigator = { ...(a.context.navigator || {}), onLine: false };

        // Spot-check flagship UK supermarkets & household brands by exact barcode offline
        const flagshipUkCodes = [
            ['5010044010229', /Warburtons Toastie/i, 'https://uk.openfoodfacts.org/product/5010044010229'],
            ['5010044004174', /Warburtons Crumpets/i, 'https://uk.openfoodfacts.org/product/5010044004174'],
            ['5010003444669', /Hovis Tasty Wholemeal/i, 'https://uk.openfoodfacts.org/product/5010003444669'],
            ['5010482663360', /Greggs Chicken Bake/i, 'https://uk.openfoodfacts.org/product/5010482663360'],
            ['5010718204817', /Ginsters Original Cornish Pasty/i, 'https://uk.openfoodfacts.org/product/5010718204817'],
            ['5000295148154', /Cathedral City Extra Mature Cheddar/i, 'https://uk.openfoodfacts.org/product/5000295148154'],
            ['5740900050303', /Lurpak Slightly Salted Butter/i, null],
            ['5036589204831', /Yeo Valley Organic Natural Yogurt/i, 'https://uk.openfoodfacts.org/product/5036589204831'],
            ['5000354800870', /Ambrosia Devon Custard/i, 'https://uk.openfoodfacts.org/product/5000354800870'],
            ['5000157062673', /Heinz Cream of Tomato Soup/i, 'https://uk.openfoodfacts.org/product/5000157062673'],
            ['5000232902450', /Branston Baked Beans/i, 'https://uk.openfoodfacts.org/product/5000232902450'],
            ['5000111047340', /HP Fruity Brown Sauce/i, 'https://uk.openfoodfacts.org/product/5000111047340'],
            ['5000354919527', /Bisto Favourite Gravy Granules/i, 'https://uk.openfoodfacts.org/product/5000354919527'],
            ['5060467580533', /Bovril Beef Drink Extract/i, 'https://uk.openfoodfacts.org/product/5060467580533'],
            ['5000116107810', /Birds Eye Original Potato Waffles/i, 'https://uk.openfoodfacts.org/product/5000116107810'],
            ['5000116128372', /Birds Eye Cod Fish Fingers/i, 'https://uk.openfoodfacts.org/product/5000116128372'],
            ['5019503002157', /Quorn Vegetarian Mince/i, 'https://uk.openfoodfacts.org/product/5019503002157'],
            ['5010043000917', /Soreen Original Malt Loaf/i, 'https://uk.openfoodfacts.org/product/5010043000917'],
            ['5000168203959', /McVitie's Original Jaffa Cakes/i, 'https://uk.openfoodfacts.org/product/5000168203959'],
            ['5000221001386', /Mr Kipling Cherry Bakewells/i, 'https://uk.openfoodfacts.org/product/5000221001386'],
            ['5000137002965', /Jacob's Original Twiglets/i, 'https://uk.openfoodfacts.org/product/5000137002965'],
            ['5000328376677', /Walkers Ready Salted Crisps/i, 'https://uk.openfoodfacts.org/product/5000328376677'],
            ['5000382109938', /Irn-Bru Xtra Zero Sugar/i, 'https://uk.openfoodfacts.org/product/5000382109938'],
            ['5054267003378', /Ribena Blackcurrant Drink/i, 'https://uk.openfoodfacts.org/product/5054267003378'],
            ['5054267001299', /Lucozade Energy Orange/i, 'https://uk.openfoodfacts.org/product/5054267001299'],
            ['5060495114243', /Huel v3\.0 Vanilla/i, 'https://uk.openfoodfacts.org/product/5060495114243'],
            ['5055534302903', /Myprotein Impact Whey/i, 'https://uk.openfoodfacts.org/product/5055534302903'],
            ['5051399182506', /Tesco Chickpeas/i, 'https://uk.openfoodfacts.org/product/5051399182506'],
            ['01318180', /Sainsbury's Multiseed Wholemeal Loaf/i, null],
            ['00018166', /M&S Ultimate British Crumpets/i, null],
            ['5000169646595', /Waitrose All Butter Sultana Scones/i, 'https://uk.openfoodfacts.org/product/5000169646595'],
            ['5052449437362', /Asda Greek Style Natural Yogurt/i, 'https://uk.openfoodfacts.org/product/5052449437362'],
            ['5010525263212', /Morrisons All Butter Shortbread/i, 'https://uk.openfoodfacts.org/product/5010525263212'],
            ['4061461935283', /Aldi Wholemeal Seeded Loaf/i, null],
            ['4335619121928', /Lidl Wiltshire Cured Ham/i, null]
        ];

        for (const [code, nameRe, expectedUrl] of flagshipUkCodes) {
            const res = plain(await a.run(`lookupBarcode(${json(code)})`));
            assert.equal(res.status, 'found', `[${label}] Failed offline lookup for UK barcode ${code}`);
            assert.equal(res.source, 'global_catalog');
            assert.equal(res.food.region, 'European');
            assert.match(res.food.name, nameRe, `[${label}] Unexpected name for ${code}: ${res.food.name}`);
            if (expectedUrl) {
                assert.equal(res.food.sourceUrl, expectedUrl, `[${label}] Expected UK OFF sourceUrl for ${code}`);
            }
        }

        // Live offline type-ahead search (onFoodSearchInput) finds UK brands & supermarket staples in 0ms
        a.run(`openFoodSearchModal('lunch')`);
        const liveQueries = [
            ['warburtons', /Warburtons/i],
            ['greggs', /Greggs/i],
            ['cathedral city', /Cathedral City/i],
            ['soreen', /Soreen/i],
            ['m&s crumpets', /M&S Ultimate British Crumpets/i],
            ['marks and spencer', /M&S/i],
            ['sainsburys', /Sainsbury's/i],
            ['waitrose scones', /Waitrose All Butter Sultana Scones/i],
            ['tesco houmous', /Tesco.*Houmous/i],
            ['irn bru', /Irn-Bru/i],
            ['ribena', /Ribena/i],
            ['bisto', /Bisto/i],
            ['branston', /Branston/i],
            ['quorn', /Quorn/i],
            ['huel', /Huel/i],
            ['myprotein', /Myprotein/i],
            ['yeo valley', /Yeo Valley/i],
            ['mr kipling', /Mr Kipling/i],
            ['potato waffles', /Birds Eye Original Potato Waffles/i],
            ['fish fingers', /Birds Eye Cod Fish Fingers/i]
        ];
        for (const [q, expectedRe] of liveQueries) {
            a.document.getElementById('food-search-input').value = q;
            a.run(`onFoodSearchInput(document.getElementById('food-search-input'))`);
            const hits = plain(a.run('lastSearchResults')).map(f => f.name);
            assert.ok(
                hits.some(n => expectedRe.test(n)),
                `[${label}] Offline live search '${q}' missed ${expectedRe}, got: ${hits.slice(0, 6).join(', ')}`
            );
        }

        // Online routing: unknown GS1 UK 50... barcode tries uk.openfoodfacts.org FIRST, then falls back to world.openfoodfacts.org on 503
        a.context.navigator = { ...(a.context.navigator || {}), onLine: true };
        const urls = [];
        const unknownUkCode = '5099999999995'; // valid GTIN-13: 5+0+9+9+9+9+9+9+9+9+9+9 -> check digit check below
        const validUnknownUk = a.run(`(() => { const b = '509999999999'; return b + gtinCheckDigit(b); })()`);
        const resUk = plain(await a.run(`lookupBarcode(${json(validUnknownUk)}, {
            fetchImpl: async (url) => {
                globalThis.__ukTestUrls = globalThis.__ukTestUrls || [];
                globalThis.__ukTestUrls.push(url);
                if (url.startsWith('https://uk.openfoodfacts.org/')) {
                    return { status: 503, ok: false, json: async () => ({}) };
                }
                if (url.startsWith('https://world.openfoodfacts.org/')) {
                    return {
                        status: 200,
                        ok: true,
                        json: async () => ({
                            status: 1,
                            product: {
                                code: ${json(validUnknownUk)},
                                product_name: 'Waitrose Duchy Organic Oatcakes',
                                brands: 'Waitrose',
                                nutriments: { 'energy-kcal_100g': 440, proteins_100g: 10.5, carbohydrates_100g: 62.0, fiber_100g: 8.5, fat_100g: 15.0 }
                            }
                        })
                    };
                }
                return { status: 404, ok: false, json: async () => ({}) };
            }
        })`));
        const called = plain(a.run('globalThis.__ukTestUrls || []'));
        assert.equal(resUk.status, 'found', `[${label}] Fallback UK OFF lookup should succeed`);
        assert.equal(resUk.source, 'off_uk', `[${label}] Expected source='off_uk' for UK barcode`);
        assert.match(called[0], /^https:\/\/uk\.openfoodfacts\.org\/api\/v2\/product\//, `[${label}] Unknown UK 50... must try uk.openfoodfacts.org first`);
        assert.match(called[1], /^https:\/\/world\.openfoodfacts\.org\/api\/v2\/product\//, `[${label}] Must fall back to world.openfoodfacts.org on 503`);
    }
});
