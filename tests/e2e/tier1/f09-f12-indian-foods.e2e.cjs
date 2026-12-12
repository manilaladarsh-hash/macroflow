'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
    bootApp,
    findTopMatch,
    searchStaples
} = require('../helpers.cjs');

function assertBand(val, min, max, label) {
    assert.ok(
        Number.isFinite(val) && val >= min && val <= max,
        `${label}: expected value in [${min}..${max}], got ${val}`
    );
}

// ============================================================================
// F9: North Indian, Punjabi & Mughlai Foods (6 Tier 1 tests)
// ============================================================================

test('[T1-F09-01] North Indian breads & flatbreads recall, kcal bands & piece weights', () => {
    const app = bootApp({ mode: 'wasm' });
    const specs = [
        ['roti', /roti|chapati/i, [220, 330], [25, 85], null],
        ['tandoori roti', /tandoori\s*roti|roti/i, [220, 330], [25, 95], null],
        ['plain paratha', /paratha/i, [250, 390], [45, 160], null],
        ['aloo paratha', /aloo\s*paratha/i, [185, 330], [50, 160], null],
        ['paneer paratha', /paneer\s*paratha/i, [185, 340], [50, 160], null],
        ['garlic naan', /garlic\s*naan|butter\s*naan|naan/i, [255, 385], [70, 130], null],
        ['kulcha', /kulcha/i, [240, 380], [65, 140], null],
        ['poori', /poori|puri/i, [300, 460], [20, 100], /pani\s*puri|bhel\s*puri|sev\s*puri|dahi\s*puri/i],
        ['bhatura', /bhatura/i, [290, 460], [45, 160], null],
        ['makki di roti', /makki/i, [200, 320], [35, 100], null]
    ];

    for (const [q, re, [kMin, kMax], [sMin, sMax], excludeRe] of specs) {
        const rawHits = searchStaples(app, q, excludeRe ? 10 : 5);
        const filtered = excludeRe ? rawHits.filter(f => !excludeRe.test(f.name)) : rawHits;
        const hit = findTopMatch(filtered.length ? filtered : rawHits, re, q);
        assert.equal(hit.region, 'Indian', `${q}: expected region="Indian", got "${hit.region}"`);
        assert.ok(['Grain', 'Mixed Dish'].includes(hit.type), `${q}: unexpected type "${hit.type}"`);
        assertBand(hit.calories, kMin, kMax, `${hit.name} calories`);
        assertBand(hit.servingQuantity, sMin, sMax, `${hit.name} servingQuantity`);
    }
});

test('[T1-F09-02] North Indian dals & legume curries recall, protein/fiber & katori portions', () => {
    const app = bootApp({ mode: 'wasm' });
    const specs = [
        ['dal tadka', /dal\s*tadka|yellow\s*dal|toor\s*dal/i, null],
        ['dal makhani', /dal\s*makhani/i, null],
        ['rajma', /rajma/i, null],
        ['chole', /chole|chana\s*masala/i, /bhature|bhatura/i],
        ['kala chana', /kala\s*chana/i, /\bdry\b|\braw\b|chaat/i]
    ];

    for (const [q, re, excludeRe] of specs) {
        const rawHits = searchStaples(app, q, 10);
        const filtered = excludeRe ? rawHits.filter(f => !excludeRe.test(f.name)) : rawHits;
        const hit = findTopMatch(filtered.length ? filtered : rawHits, re, q);
        assert.equal(hit.region, 'Indian', `${q}: expected Indian region`);
        assert.ok(['Legume', 'Mixed Dish'].includes(hit.type), `${q}: unexpected type "${hit.type}"`);
        assertBand(hit.calories, 90, 210, `${hit.name} calories`);
        assert.ok(hit.protein >= 4.5, `${hit.name}: expected protein >= 4.5g, got ${hit.protein}`);
        assert.ok(hit.fiber >= 2.5, `${hit.name}: expected fiber >= 2.5g, got ${hit.fiber}`);
        assertBand(hit.servingQuantity, 120, 220, `${hit.name} katori servingQuantity`);
    }
});

test('[T1-F09-03] Paneer curries, tandoori tikka & bhurji recall + spinach/dairy micros', () => {
    const app = bootApp({ mode: 'wasm' });
    const specs = [
        ['palak paneer', /palak\s*paneer|saag\s*paneer/i],
        ['paneer butter masala', /paneer\s*butter\s*masala|shahi\s*paneer|paneer\s*makhani/i],
        ['matar paneer', /matar\s*paneer|mutter\s*paneer/i],
        ['kadai paneer', /kadai\s*paneer|kadhai\s*paneer/i],
        ['paneer tikka', /paneer\s*tikka/i],
        ['paneer bhurji', /paneer\s*bhurji/i]
    ];

    const matched = {};
    for (const [q, re] of specs) {
        const hit = findTopMatch(searchStaples(app, q, 5), re, q);
        assert.equal(hit.region, 'Indian', `${q}: expected Indian region`);
        assert.ok(['Mixed Dish', 'Dairy/Eggs'].includes(hit.type), `${q}: unexpected type "${hit.type}"`);
        matched[q] = hit;
    }

    assert.ok(matched['paneer tikka'].protein >= 10, `Paneer Tikka protein=${matched['paneer tikka'].protein} < 10`);
    assert.ok(matched['paneer bhurji'].protein >= 10, `Paneer Bhurji protein=${matched['paneer bhurji'].protein} < 10`);

    const palak = matched['palak paneer'];
    assertBand(palak.calories, 110, 220, `${palak.name} calories`);
    assert.ok(
        (palak.micros.vita >= 80 || palak.micros.vitk >= 30) && palak.micros.calcium >= 70,
        `${palak.name} missing spinach/dairy micros (vita=${palak.micros.vita}, vitk=${palak.micros.vitk}, calcium=${palak.micros.calcium})`
    );
});

test('[T1-F09-04] Mughlai & Punjabi meat, poultry & egg dishes recall + protein accuracy', () => {
    const app = bootApp({ mode: 'wasm' });
    const specs = [
        ['butter chicken', /butter\s*chicken|murgh\s*makhani/i],
        ['chicken tikka masala', /chicken\s*tikka\s*masala|tikka\s*masala/i],
        ['tandoori chicken', /tandoori\s*chicken/i],
        ['chicken curry', /chicken\s*curry/i],
        ['rogan josh', /rogan\s*josh|mutton\s*curry/i],
        ['egg curry', /egg\s*curry|anda\s*curry/i]
    ];

    const matched = {};
    for (const [q, re] of specs) {
        const hit = findTopMatch(searchStaples(app, q, 5), re, q);
        assert.equal(hit.region, 'Indian', `${q}: expected Indian region`);
        assert.ok(['Mixed Dish', 'Meat', 'Dairy/Eggs'].includes(hit.type), `${q}: unexpected type "${hit.type}"`);
        matched[q] = hit;
    }

    const tandoori = matched['tandoori chicken'];
    assert.ok(tandoori.protein >= 18, `Tandoori Chicken protein=${tandoori.protein} < 18`);
    assert.ok(tandoori.fats <= 12, `Tandoori Chicken fats=${tandoori.fats} > 12`);
    assertBand(tandoori.calories, 120, 225, `${tandoori.name} calories`);

    for (const q of ['butter chicken', 'chicken tikka masala', 'chicken curry', 'rogan josh', 'egg curry']) {
        const h = matched[q];
        assertBand(h.calories, 110, 240, `${h.name} calories`);
        assert.ok(h.protein >= 7.5, `${h.name}: protein=${h.protein} < 7.5`);
        assertBand(h.servingQuantity, 120, 260, `${h.name} servingQuantity`);
    }
});

test('[T1-F09-05] North Indian rice, biryani & pulao recall + plate/bowl portions', () => {
    const app = bootApp({ mode: 'wasm' });
    const biryani = findTopMatch(searchStaples(app, 'chicken biryani', 5), /chicken\s*biryani|biryani/i, 'chicken biryani');
    assert.equal(biryani.region, 'Indian');
    assertBand(biryani.calories, 130, 235, `${biryani.name} calories`);
    assert.ok(biryani.protein >= 6.5, `${biryani.name} protein=${biryani.protein} < 6.5`);
    assertBand(biryani.servingQuantity, 220, 420, `${biryani.name} plate servingQuantity`);

    for (const [q, re] of [['veg pulao', /pulao|pilaf/i], ['jeera rice', /jeera\s*rice|zeera\s*rice/i]]) {
        const hit = findTopMatch(searchStaples(app, q, 5), re, q);
        assert.equal(hit.region, 'Indian');
        assertBand(hit.calories, 105, 205, `${hit.name} calories`);
        assertBand(hit.servingQuantity, 130, 280, `${hit.name} servingQuantity`);
    }
});

test('[T1-F09-06] North Indian sabzis, kadhi pakora, sarson ka saag & raita recall', () => {
    const app = bootApp({ mode: 'wasm' });
    const raita = findTopMatch(searchStaples(app, 'raita', 5), /raita/i, 'raita');
    assert.equal(raita.region, 'Indian');
    assert.ok(['Dairy/Eggs', 'Condiment'].includes(raita.type), `Expected Raita type in [Dairy/Eggs, Condiment], got "${raita.type}"`);
    assertBand(raita.calories, 45, 130, `${raita.name} calories`);
    assertBand(raita.servingQuantity, 80, 200, `${raita.name} servingQuantity`);

    const vegDishes = [
        ['kadhi pakora', /kadhi/i],
        ['sarson ka saag', /sarson.*saag|saag/i],
        ['aloo gobi', /aloo\s*gobi|aloo\s*gobhi/i],
        ['bhindi masala', /bhindi/i],
        ['baingan bharta', /baingan\s*bharta|brinjal\s*bharta/i],
        ['aloo matar', /aloo\s*matar/i],
        ['mix veg sabzi', /mix.*veg|sabzi/i]
    ];
    for (const [q, re] of vegDishes) {
        const hit = findTopMatch(searchStaples(app, q, 5), re, q);
        assert.equal(hit.region, 'Indian', `${q}: expected Indian region`);
        assertBand(hit.calories, 65, 175, `${hit.name} calories`);
        assert.ok(hit.fiber >= 1.5, `${hit.name} fiber=${hit.fiber} < 1.5`);
        assertBand(hit.servingQuantity, 100, 220, `${hit.name} servingQuantity`);
    }
});

// ============================================================================
// F10: South Indian Foods (6 Tier 1 tests)
// ============================================================================

test('[T1-F10-01] Core South Indian tiffin items (Idli, Dosas, Pesarattu, Uttapam, Medu Vada)', () => {
    const app = bootApp({ mode: 'wasm' });
    const idliHits = searchStaples(app, 'idli', 10);
    const plainIdliHits = idliHits.filter(f => !/rava/i.test(f.name));
    const idli = findTopMatch(plainIdliHits.length ? plainIdliHits : idliHits, /\bidli\b/i, 'idli');
    assert.equal(idli.region, 'Indian');
    assertBand(idli.calories, 110, 190, `${idli.name} calories`);
    assert.ok(idli.fats <= 2.5, `${idli.name} should be low-fat (<=2.5g), got ${idli.fats}`);
    assertBand(idli.servingQuantity, 35, 120, `${idli.name} servingQuantity`);

    for (const [q, re] of [['plain dosa', /plain\s*dosa|\bdosa\b/i], ['masala dosa', /masala\s*dosa/i], ['rava dosa', /rava\s*dosa/i]]) {
        const hit = findTopMatch(searchStaples(app, q, 5), re, q);
        assert.equal(hit.region, 'Indian');
        assertBand(hit.calories, 140, 260, `${hit.name} calories`);
        if (q === 'masala dosa') assertBand(hit.servingQuantity, 130, 240, `${hit.name} servingQuantity`);
    }

    const pesarattu = findTopMatch(searchStaples(app, 'pesarattu', 5), /pesarattu/i, 'pesarattu');
    assert.equal(pesarattu.region, 'Indian');
    assert.ok(pesarattu.protein >= 6.0, `${pesarattu.name} protein=${pesarattu.protein} < 6.0`);

    const uttapam = findTopMatch(searchStaples(app, 'uttapam', 5), /uttapam|uthappam/i, 'uttapam');
    assert.equal(uttapam.region, 'Indian');

    const vada = findTopMatch(searchStaples(app, 'medu vada', 5), /medu\s*vada|vada/i, 'medu vada');
    assert.equal(vada.region, 'Indian');
    assertBand(vada.calories, 220, 360, `${vada.name} calories`);
    assert.ok(vada.fats >= 8, `${vada.name} fats=${vada.fats} < 8`);
    assertBand(vada.servingQuantity, 40, 140, `${vada.name} servingQuantity`);
});

test('[T1-F10-02] Sambar, Rasam, Upma & Ven Pongal recall & calorie/portion bands', () => {
    const app = bootApp({ mode: 'wasm' });
    const sambar = findTopMatch(searchStaples(app, 'sambar', 5), /sambar|sambhar/i, 'sambar');
    assert.equal(sambar.region, 'Indian');
    assertBand(sambar.calories, 45, 115, `${sambar.name} calories`);
    assert.ok(sambar.fiber >= 1.5, `${sambar.name} fiber=${sambar.fiber} < 1.5`);

    const rasam = findTopMatch(searchStaples(app, 'rasam', 5), /rasam/i, 'rasam');
    assert.equal(rasam.region, 'Indian');
    assertBand(rasam.calories, 15, 65, `${rasam.name} calories`);

    for (const [q, re] of [['upma', /upma/i], ['ven pongal', /pongal/i]]) {
        const hit = findTopMatch(searchStaples(app, q, 5), re, q);
        assert.equal(hit.region, 'Indian');
        assertBand(hit.calories, 115, 205, `${hit.name} calories`);
        assertBand(hit.servingQuantity, 120, 260, `${hit.name} servingQuantity`);
    }
});

test('[T1-F10-03] Kerala & Malabar cuisine recall & nutritional bands', () => {
    const app = bootApp({ mode: 'wasm' });
    const specs = [
        ['appam', /appam/i],
        ['puttu', /puttu/i],
        ['idiyappam', /idiyappam|string\s*hopper/i],
        ['malabar parotta', /parotta|porotta/i],
        ['avial', /avial|aviyal/i],
        ['kadala curry', /kadala/i],
        ['kerala fish curry', /fish\s*curry|meen\s*curry/i]
    ];
    const matched = {};
    for (const [q, re] of specs) {
        const hit = findTopMatch(searchStaples(app, q, 5), re, q);
        assert.equal(hit.region, 'Indian', `${q}: expected Indian region`);
        matched[q] = hit;
    }

    assertBand(matched['malabar parotta'].calories, 270, 395, `${matched['malabar parotta'].name} calories`);
    assert.ok(['Seafood', 'Mixed Dish'].includes(matched['kerala fish curry'].type), 'Kerala fish curry type');
    assert.ok(matched['kerala fish curry'].protein >= 10, `Kerala fish curry protein=${matched['kerala fish curry'].protein} < 10`);
    assert.ok(matched['kadala curry'].fiber >= 3.0, `Kadala curry fiber=${matched['kadala curry'].fiber} < 3.0`);
    assertBand(matched['avial'].calories, 75, 165, `${matched['avial'].name} calories`);
});

test('[T1-F10-04] Karnataka, Andhra & Hyderabadi specialties recall & portions', () => {
    const app = bootApp({ mode: 'wasm' });
    const curdRice = findTopMatch(searchStaples(app, 'curd rice', 5), /curd\s*rice|thayir\s*sadam/i, 'curd rice');
    assert.equal(curdRice.region, 'Indian');
    assertBand(curdRice.calories, 85, 160, `${curdRice.name} calories`);

    const lemonRice = findTopMatch(searchStaples(app, 'lemon rice', 5), /lemon\s*rice|chitranna/i, 'lemon rice');
    assert.equal(lemonRice.region, 'Indian');
    assertBand(lemonRice.calories, 130, 225, `${lemonRice.name} calories`);

    const bisi = findTopMatch(searchStaples(app, 'bisi bele bath', 5), /bisi\s*bele/i, 'bisi bele bath');
    assert.equal(bisi.region, 'Indian');
    assertBand(bisi.calories, 105, 190, `${bisi.name} calories`);

    const hyd = findTopMatch(searchStaples(app, 'hyderabadi biryani', 5), /hyderabadi|biryani/i, 'hyderabadi biryani');
    assert.equal(hyd.region, 'Indian');
    assertBand(hyd.calories, 135, 240, `${hyd.name} calories`);
    assert.ok(hyd.protein >= 7.0, `${hyd.name} protein=${hyd.protein} < 7.0`);
    assertBand(hyd.servingQuantity, 240, 420, `${hyd.name} servingQuantity`);

    const chettinad = findTopMatch(searchStaples(app, 'chettinad chicken', 5), /chettinad/i, 'chettinad chicken');
    assert.equal(chettinad.region, 'Indian');
    assert.ok(chettinad.protein >= 10, `${chettinad.name} protein=${chettinad.protein} < 10`);

    const paniyaram = findTopMatch(searchStaples(app, 'paniyaram', 5), /paniyaram|paddu/i, 'paniyaram');
    assert.equal(paniyaram.region, 'Indian');
});

test('[T1-F10-05] Ragi Mudde high-calcium finger millet nutritional accuracy', () => {
    const app = bootApp({ mode: 'wasm' });
    const ragi = findTopMatch(searchStaples(app, 'ragi mudde', 5), /ragi/i, 'ragi mudde');
    assert.equal(ragi.region, 'Indian');
    assert.ok(['Grain', 'Mixed Dish'].includes(ragi.type), `Unexpected Ragi Mudde type "${ragi.type}"`);
    assertBand(ragi.calories, 85, 170, `${ragi.name} calories`);
    assert.ok(ragi.fiber >= 2.0, `${ragi.name} fiber=${ragi.fiber} < 2.0`);
    assertBand(ragi.servingQuantity, 100, 220, `${ragi.name} servingQuantity`);
    assert.ok(
        ragi.micros.calcium >= 60,
        `${ragi.name}: expected authentic finger-millet calcium >= 60mg/100g, got ${ragi.micros.calcium}`
    );
});

test('[T1-F10-06] South Indian chutneys (Condiment) & Filter Coffee (Beverage)', () => {
    const app = bootApp({ mode: 'wasm' });
    const coco = findTopMatch(searchStaples(app, 'coconut chutney', 5), /coconut\s*chutney/i, 'coconut chutney');
    assert.equal(coco.region, 'Indian');
    assert.equal(coco.type, 'Condiment');
    assertBand(coco.servingQuantity, 15, 60, `${coco.name} servingQuantity`);
    assert.ok(coco.fats >= 9, `${coco.name} coconut fat=${coco.fats} < 9`);

    const altChutneyHits = searchStaples(app, 'tomato chutney', 5);
    const altChutney = altChutneyHits.find(f => /tomato\s*chutney|peanut\s*chutney/i.test(f.name))
        || findTopMatch(searchStaples(app, 'peanut chutney', 5), /peanut\s*chutney|chutney/i, 'tomato/peanut chutney');
    assert.equal(altChutney.region, 'Indian');
    assert.equal(altChutney.type, 'Condiment');
    assertBand(altChutney.servingQuantity, 15, 60, `${altChutney.name} servingQuantity`);

    const coffee = findTopMatch(searchStaples(app, 'filter coffee', 5), /filter\s*coffee|kaapi/i, 'filter coffee');
    assert.equal(coffee.region, 'Indian');
    assert.equal(coffee.type, 'Beverage');
    assert.equal(coffee.servingUnit, 'ml', `Filter Coffee expected servingUnit="ml", got "${coffee.servingUnit}"`);
    assertBand(coffee.servingQuantity, 100, 220, `${coffee.name} servingQuantity`);
    assertBand(coffee.calories, 40, 110, `${coffee.name} calories`);
});

// ============================================================================
// F11: West, East & Northeast Indian Foods (6 Tier 1 tests)
// ============================================================================

test('[T1-F11-01] Maharashtrian classics recall & nutritional bands', () => {
    const app = bootApp({ mode: 'wasm' });
    const poha = findTopMatch(searchStaples(app, 'kanda poha', 5), /poha/i, 'kanda poha');
    assert.equal(poha.region, 'Indian');
    assertBand(poha.calories, 115, 205, `${poha.name} calories`);

    const vadaPav = findTopMatch(searchStaples(app, 'vada pav', 5), /vada\s*pav|wada\s*pav/i, 'vada pav');
    assert.equal(vadaPav.region, 'Indian');
    assertBand(vadaPav.calories, 190, 315, `${vadaPav.name} calories`);
    assertBand(vadaPav.servingQuantity, 100, 180, `${vadaPav.name} servingQuantity`);

    const pavBhaji = findTopMatch(searchStaples(app, 'pav bhaji', 5), /pav\s*bhaji|pao\s*bhaji/i, 'pav bhaji');
    assert.equal(pavBhaji.region, 'Indian');
    assertBand(pavBhaji.calories, 130, 235, `${pavBhaji.name} calories`);
    assertBand(pavBhaji.servingQuantity, 200, 360, `${pavBhaji.name} servingQuantity`);

    const misal = findTopMatch(searchStaples(app, 'misal pav', 5), /misal/i, 'misal pav');
    assert.equal(misal.region, 'Indian');

    const sabudana = findTopMatch(searchStaples(app, 'sabudana khichdi', 5), /sabudana/i, 'sabudana khichdi');
    assert.equal(sabudana.region, 'Indian');

    const puran = findTopMatch(searchStaples(app, 'puran poli', 5), /puran\s*poli/i, 'puran poli');
    assert.equal(puran.region, 'Indian');
    assertBand(puran.calories, 220, 350, `${puran.name} calories`);
    assert.ok(puran.sugar >= 10, `${puran.name} sugar=${puran.sugar} < 10`);

    const bhakri = findTopMatch(searchStaples(app, 'bhakri', 5), /bhakri/i, 'bhakri');
    assert.equal(bhakri.region, 'Indian');
    assertBand(bhakri.calories, 190, 305, `${bhakri.name} calories`);
    assert.ok(bhakri.fiber >= 4.0, `${bhakri.name} fiber=${bhakri.fiber} < 4.0`);
    assertBand(bhakri.servingQuantity, 45, 100, `${bhakri.name} servingQuantity`);

    const thalipeeth = findTopMatch(searchStaples(app, 'thalipeeth', 5), /thalipeeth/i, 'thalipeeth');
    assert.equal(thalipeeth.region, 'Indian');
});

test('[T1-F11-02] Gujarati specialties recall & nutritional bands', () => {
    const app = bootApp({ mode: 'wasm' });
    const dhokla = findTopMatch(searchStaples(app, 'khaman dhokla', 5), /dhokla|khaman/i, 'khaman dhokla');
    assert.equal(dhokla.region, 'Indian');
    assertBand(dhokla.calories, 110, 215, `${dhokla.name} calories`);
    assert.ok(dhokla.protein >= 4.5, `${dhokla.name} protein=${dhokla.protein} < 4.5`);

    const thepla = findTopMatch(searchStaples(app, 'methi thepla', 5), /thepla/i, 'methi thepla');
    assert.equal(thepla.region, 'Indian');
    assertBand(thepla.calories, 225, 345, `${thepla.name} calories`);
    assertBand(thepla.servingQuantity, 30, 110, `${thepla.name} servingQuantity`);

    const khandvi = findTopMatch(searchStaples(app, 'khandvi', 5), /khandvi/i, 'khandvi');
    assert.equal(khandvi.region, 'Indian');
    assertBand(khandvi.calories, 110, 215, `${khandvi.name} calories`);
    assert.ok(khandvi.protein >= 4.5, `${khandvi.name} protein=${khandvi.protein} < 4.5`);

    const undhiyu = findTopMatch(searchStaples(app, 'undhiyu', 5), /undhiyu/i, 'undhiyu');
    assert.equal(undhiyu.region, 'Indian');
    assertBand(undhiyu.calories, 105, 210, `${undhiyu.name} calories`);
    assert.ok(undhiyu.fiber >= 3.0, `${undhiyu.name} fiber=${undhiyu.fiber} < 3.0`);

    const handvo = findTopMatch(searchStaples(app, 'handvo', 5), /handvo/i, 'handvo');
    assert.equal(handvo.region, 'Indian');
});

test('[T1-F11-03] Goan & Rajasthani specialties recall & nutritional bands', () => {
    const app = bootApp({ mode: 'wasm' });
    for (const [q, re] of [
        ['goan fish curry', /goan\s*fish|fish\s*curry|xitt\s*kodi/i],
        ['vindaloo', /vindaloo/i],
        ['xacuti', /xacuti/i]
    ]) {
        const hit = findTopMatch(searchStaples(app, q, 5), re, q);
        assert.equal(hit.region, 'Indian', `${q}: expected Indian region`);
        assert.ok(hit.protein >= 10, `${hit.name} protein=${hit.protein} < 10`);
    }

    const dalBaati = findTopMatch(searchStaples(app, 'dal baati', 5), /dal\s*baati|baati/i, 'dal baati');
    assert.equal(dalBaati.region, 'Indian');
    assertBand(dalBaati.calories, 180, 315, `${dalBaati.name} calories`);

    const gatte = findTopMatch(searchStaples(app, 'gatte ki sabzi', 5), /gatte/i, 'gatte ki sabzi');
    assert.equal(gatte.region, 'Indian');
    assertBand(gatte.calories, 115, 220, `${gatte.name} calories`);
});

test('[T1-F11-04] Bengali cuisine recall & nutritional bands', () => {
    const app = bootApp({ mode: 'wasm' });
    const jhol = findTopMatch(searchStaples(app, 'macher jhol', 5), /macher\s*jhol|fish\s*curry/i, 'macher jhol');
    assert.equal(jhol.region, 'Indian');
    assert.ok(jhol.protein >= 10, `${jhol.name} protein=${jhol.protein} < 10`);

    const kosha = findTopMatch(searchStaples(app, 'kosha mangsho', 5), /kosha\s*mangsho|mutton/i, 'kosha mangsho');
    assert.equal(kosha.region, 'Indian');
    assert.ok(kosha.protein >= 10, `${kosha.name} protein=${kosha.protein} < 10`);

    const shukto = findTopMatch(searchStaples(app, 'shukto', 5), /shukto/i, 'shukto');
    assert.equal(shukto.region, 'Indian');
    assertBand(shukto.calories, 60, 145, `${shukto.name} calories`);

    const luchi = findTopMatch(searchStaples(app, 'luchi', 5), /luchi/i, 'luchi');
    assert.equal(luchi.region, 'Indian');
    assertBand(luchi.calories, 310, 465, `${luchi.name} calories`);
    assertBand(luchi.servingQuantity, 20, 90, `${luchi.name} servingQuantity`);

    const cholar = findTopMatch(searchStaples(app, 'cholar dal', 5), /cholar\s*dal/i, 'cholar dal');
    assert.equal(cholar.region, 'Indian');

    const posto = findTopMatch(searchStaples(app, 'aloo posto', 5), /aloo\s*posto|posto/i, 'aloo posto');
    assert.equal(posto.region, 'Indian');

    const khichdi = findTopMatch(searchStaples(app, 'khichdi', 5), /khichdi|khichuri/i, 'khichdi');
    assert.equal(khichdi.region, 'Indian');
    assertBand(khichdi.calories, 90, 170, `${khichdi.name} calories`);
    assertBand(khichdi.servingQuantity, 160, 280, `${khichdi.name} servingQuantity`);
});

test('[T1-F11-05] Bihari, Odia & Assamese cuisine recall & nutritional bands', () => {
    const app = bootApp({ mode: 'wasm' });
    const litti = findTopMatch(searchStaples(app, 'litti chokha', 5), /litti/i, 'litti chokha');
    assert.equal(litti.region, 'Indian');

    const sattuHits = searchStaples(app, 'sattu', 10);
    const sattu = sattuHits.find(f => /sattu/i.test(f.name) && !/litti/i.test(f.name) && f.type !== 'Beverage' && f.calories >= 250)
        || findTopMatch(sattuHits, /sattu/i, 'sattu');
    assert.equal(sattu.region, 'Indian');
    assert.ok(sattu.protein >= 16, `${sattu.name} protein=${sattu.protein} < 16`);
    assert.ok(sattu.fiber >= 8, `${sattu.name} fiber=${sattu.fiber} < 8`);

    const pakhala = findTopMatch(searchStaples(app, 'pakhala bhata', 5), /pakhala/i, 'pakhala bhata');
    assert.equal(pakhala.region, 'Indian');
    assertBand(pakhala.calories, 50, 115, `${pakhala.name} calories`);

    const dalma = findTopMatch(searchStaples(app, 'dalma', 5), /dalma/i, 'dalma');
    assert.equal(dalma.region, 'Indian');
    assertBand(dalma.calories, 70, 140, `${dalma.name} calories`);
    assert.ok(dalma.fiber >= 2.0, `${dalma.name} fiber=${dalma.fiber} < 2.0`);

    const tenga = findTopMatch(searchStaples(app, 'fish tenga', 5), /tenga/i, 'fish tenga');
    assert.equal(tenga.region, 'Indian');
    assert.ok(tenga.protein >= 10, `${tenga.name} protein=${tenga.protein} < 10`);
});

test('[T1-F11-06] Himalayan & Northeast Indian dishes (Veg Momos, Chicken Momos, Thukpa)', () => {
    const app = bootApp({ mode: 'wasm' });
    const vegMomo = findTopMatch(searchStaples(app, 'veg momos', 5), /veg.*momo|momo/i, 'veg momos');
    const chkMomo = findTopMatch(searchStaples(app, 'chicken momos', 5), /chicken.*momo/i, 'chicken momos');
    const thukpa = findTopMatch(searchStaples(app, 'thukpa', 5), /thukpa/i, 'thukpa');

    for (const h of [vegMomo, chkMomo, thukpa]) {
        assert.equal(h.region, 'Indian', `${h.name} expected region="Indian"`);
    }
    assert.ok(chkMomo.protein >= 8.5, `Chicken Momos protein=${chkMomo.protein} < 8.5`);
    assert.ok(chkMomo.protein > vegMomo.protein, `Chicken Momos protein (${chkMomo.protein}) must exceed Veg Momos (${vegMomo.protein})`);
    assertBand(vegMomo.servingQuantity, 100, 220, `${vegMomo.name} servingQuantity`);
    assertBand(chkMomo.servingQuantity, 100, 220, `${chkMomo.name} servingQuantity`);
    assertBand(thukpa.calories, 55, 135, `${thukpa.name} calories`);
    assertBand(thukpa.servingQuantity, 250, 450, `${thukpa.name} servingQuantity`);
});

// ============================================================================
// F12: Indian Staples, Millets, Chaat, Mithai, Beverages, Dairy, Condiments (6 Tier 1 tests)
// ============================================================================

test('[T1-F12-01] Indian flours, rice & millets (IFCT Total-Carb & high-calcium Ragi)', () => {
    const app = bootApp({ mode: 'wasm' });
    const queries = [
        ['atta', /atta|whole\s*wheat\s*flour/i],
        ['maida', /maida/i],
        ['besan', /besan/i],
        ['besan chilla', /chilla|cheela/i],
        ['sooji', /sooji|suji|rava|semolina/i],
        ['dalia', /dalia|daliya|broken\s*wheat/i],
        ['sona masoori', /sona\s*masoori/i],
        ['jowar', /jowar|sorghum/i],
        ['bajra', /bajra|pearl\s*millet/i],
        ['ragi', /ragi|finger\s*millet/i],
        ['foxtail millet', /foxtail|kangni|thinai/i]
    ];

    const matched = {};
    for (const [q, re] of queries) {
        const hit = findTopMatch(searchStaples(app, q, 5), re, q);
        assert.equal(hit.region, 'Indian', `${q}: expected Indian region`);
        matched[q] = hit;
    }

    const dryGrainChecks = [
        ['atta', /atta|whole\s*wheat\s*flour/i],
        ['jowar', /jowar|sorghum/i],
        ['bajra', /bajra|pearl\s*millet/i],
        ['ragi', /ragi|finger\s*millet/i]
    ];
    let ragiDry = null;
    for (const [q, re] of dryGrainChecks) {
        const hits = searchStaples(app, q, 10);
        const h = hits.find(f => re.test(`${f.name} ${(f.aliases || []).join(' ')}`) && !/bhakri|mudde|roti|dosa|ladoo|laddu|halwa|porridge|cooked/i.test(f.name) && f.calories >= 280)
            || hits.find(f => re.test(`${f.name} ${(f.aliases || []).join(' ')}`) && f.calories >= 280);
        assert.ok(h, `Expected a dry grain/flour entry (>= 280 kcal) for "${q}", got: [${hits.map(x => `${x.name}(${x.calories})`).join(', ')}]`);
        assert.equal(h.region, 'Indian', `${h.name}: expected Indian region`);
        assert.ok(h.carbs >= 65, `${h.name}: dry grain/millet carbs=${h.carbs} < 65`);
        assert.ok(h.fiber >= 8.0, `${h.name}: dry grain/millet fiber=${h.fiber} < 8.0`);
        assert.ok(h.carbs >= h.fiber, `${h.name}: carbs < fiber`);
        if (q === 'ragi') ragiDry = h;
    }

    assert.ok(
        ragiDry.micros.calcium >= 250,
        `${ragiDry.name}: expected authentic IFCT dry ragi calcium >= 250mg/100g, got ${ragiDry.micros.calcium}`
    );
});

test('[T1-F12-02] Indian dals, pulses & ultra-high-protein Soya Chunks', () => {
    const app = bootApp({ mode: 'wasm' });
    const dryDals = [
        ['toor dal', /toor\s*dal|arhar/i],
        ['moong dal', /moong\s*dal/i],
        ['chana dal', /chana\s*dal/i],
        ['urad dal', /urad\s*dal/i]
    ];

    for (const [q, re] of dryDals) {
        const hits = searchStaples(app, q, 10);
        const dryHit = hits.find(f => re.test(f.name) && f.calories >= 280)
            || findTopMatch(hits, re, q);
        assert.equal(dryHit.region, 'Indian', `${dryHit.name}: expected Indian region`);
        assert.equal(dryHit.type, 'Legume', `${dryHit.name} expected type="Legume", got "${dryHit.type}"`);
        assert.ok(dryHit.calories >= 280, `${dryHit.name}: expected dry dal >= 280 kcal/100g, got ${dryHit.calories}`);
        assert.ok(dryHit.protein >= 18, `${dryHit.name}: expected dry dal protein >= 18g, got ${dryHit.protein}`);
        assert.ok(dryHit.fiber >= 7.0, `${dryHit.name}: expected dry dal fiber >= 7g, got ${dryHit.fiber}`);
    }

    const sprouted = searchStaples(app, 'sprouted moong', 5).find(f => /moong|mung/i.test(f.name))
        || findTopMatch(searchStaples(app, 'green moong', 5), /moong|mung/i, 'sprouted/green moong');
    assert.equal(sprouted.region, 'Indian');

    const chana = findTopMatch(searchStaples(app, 'roasted chana', 5), /roasted\s*chana|bhuna\s*chana/i, 'roasted chana');
    assert.equal(chana.region, 'Indian');

    const soyaHits = searchStaples(app, 'soya chunks', 10);
    const drySoya = soyaHits.find(f => /soya\s*chunk|soy\s*chunk|nutrela/i.test(f.name) && f.protein >= 42);
    assert.ok(
        drySoya,
        `Expected a dry Soya Chunks entry with protein >= 42g/100g, got: [${soyaHits.map(s => `${s.name}(P=${s.protein})`).join(', ')}]`
    );
    assert.equal(drySoya.region, 'Indian');
});

test('[T1-F12-03] Indian street food & chaat breadth', () => {
    const app = bootApp({ mode: 'wasm' });
    const queries = [
        ['samosa', /samosa/i],
        ['pani puri', /pani\s*puri|golgappa/i],
        ['bhel puri', /bhel/i],
        ['sev puri', /sev\s*puri|dahi\s*puri|papdi\s*chaat/i],
        ['aloo tikki', /aloo\s*tikki|tikki/i],
        ['kachori', /kachori/i],
        ['dabeli', /dabeli/i],
        ['pakora', /pakora|bhajiya/i],
        ['kathi roll', /kathi\s*roll|frankie/i],
        ['chole bhature', /chole\s*bhature/i],
        ['dahi vada', /dahi\s*vada|dahi\s*bhalla/i],
        ['chana chaat', /chana\s*chaat/i],
        ['makhana', /makhana|fox\s*nut/i]
    ];

    const matched = {};
    for (const [q, re] of queries) {
        const hit = findTopMatch(searchStaples(app, q, 5), re, q);
        assert.equal(hit.region, 'Indian', `${q}: expected Indian region`);
        matched[q] = hit;
    }

    assertBand(matched['samosa'].calories, 230, 365, `${matched['samosa'].name} calories`);
    assertBand(matched['samosa'].servingQuantity, 60, 120, `${matched['samosa'].name} servingQuantity`);
    assertBand(matched['pani puri'].calories, 120, 235, `${matched['pani puri'].name} calories`);
    assertBand(matched['chole bhature'].calories, 190, 310, `${matched['chole bhature'].name} calories`);
    assertBand(matched['chole bhature'].servingQuantity, 220, 380, `${matched['chole bhature'].name} servingQuantity`);
    assert.ok(matched['chana chaat'].fiber >= 3.5, `${matched['chana chaat'].name} fiber=${matched['chana chaat'].fiber} < 3.5`);
});

test('[T1-F12-04] Indian sweets / mithai strictly classified as Sweet with authentic sugar & serving sizes', () => {
    const app = bootApp({ mode: 'wasm' });
    const highSugarMithai = new Set(['gulab jamun', 'jalebi', 'rasgulla', 'ladoo', 'kaju katli', 'mysore pak']);
    const specs = [
        ['gulab jamun', /gulab\s*jamun/i],
        ['jalebi', /jalebi/i],
        ['rasgulla', /rasgulla|roshogolla/i],
        ['rasmalai', /rasmalai/i],
        ['kheer', /kheer|payasam/i],
        ['gajar halwa', /gajar.*halwa|carrot\s*halwa/i],
        ['ladoo', /ladoo|laddu/i],
        ['kaju katli', /kaju\s*katli|barfi/i],
        ['mysore pak', /mysore\s*pak/i],
        ['kulfi', /kulfi/i]
    ];

    for (const [q, re] of specs) {
        const hit = findTopMatch(searchStaples(app, q, 5), re, q);
        assert.equal(hit.region, 'Indian', `${q}: expected Indian region`);
        assert.equal(hit.type, 'Sweet', `${hit.name}: mithai MUST have type="Sweet", got "${hit.type}"`);
        assert.ok(hit.sugar >= 10, `${hit.name}: expected sugar >= 10g/100g, got ${hit.sugar}`);
        if (highSugarMithai.has(q)) {
            assert.ok(hit.sugar >= 25, `${hit.name}: expected syrup/fudge mithai sugar >= 25g/100g, got ${hit.sugar}`);
        }
        assertBand(hit.servingQuantity, 20, 180, `${hit.name} servingQuantity`);
    }
});

test('[T1-F12-05] Indian beverages strictly classified as Beverage with ml units', () => {
    const app = bootApp({ mode: 'wasm' });
    const chai = findTopMatch(searchStaples(app, 'masala chai', 5), /masala\s*chai|chai/i, 'masala chai');
    const lassi = findTopMatch(searchStaples(app, 'lassi', 5), /lassi/i, 'lassi');
    const chaas = findTopMatch(searchStaples(app, 'chaas', 5), /chaas|buttermilk/i, 'chaas');
    const shikanji = searchStaples(app, 'shikanji', 5).find(f => /shikanji|nimbu\s*pani/i.test(f.name))
        || findTopMatch(searchStaples(app, 'nimbu pani', 5), /shikanji|nimbu\s*pani/i, 'shikanji/nimbu pani');

    for (const drink of [chai, lassi, chaas, shikanji]) {
        assert.equal(drink.region, 'Indian', `${drink.name}: expected Indian region`);
        assert.equal(drink.type, 'Beverage', `${drink.name}: expected type="Beverage", got "${drink.type}"`);
        assert.equal(drink.servingUnit, 'ml', `${drink.name}: expected servingUnit="ml", got "${drink.servingUnit}"`);
        assertBand(drink.servingQuantity, 120, 300, `${drink.name} servingQuantity`);
    }

    assertBand(chaas.calories, 15, 50, `${chaas.name} calories`);
    assert.ok((chaas.addedSugar || 0) <= 1, `${chaas.name} should have <= 1g addedSugar, got ${chaas.addedSugar}`);
    assertBand(chai.calories, 18, 95, `${chai.name} calories`);
    assertBand(lassi.calories, 25, 135, `${lassi.name} calories`);
});

test('[T1-F12-06] Indian dairy, fats, condiments & namkeen accuracy', () => {
    const app = bootApp({ mode: 'wasm' });

    const ghee = findTopMatch(searchStaples(app, 'ghee', 5), /\bghee\b/i, 'ghee');
    assert.equal(ghee.region, 'Indian');
    assert.equal(ghee.type, 'Fats/Oils');
    assert.ok(ghee.fats >= 95, `Ghee fats=${ghee.fats} < 95`);
    assert.ok(ghee.calories >= 850, `Ghee calories=${ghee.calories} < 850`);
    assert.ok(ghee.micros.vita >= 400, `Ghee vita=${ghee.micros.vita} < 400`);
    assertBand(ghee.servingQuantity, 4, 15, `${ghee.name} servingQuantity`);

    const dahiHits = searchStaples(app, 'dahi', 10).filter(f => !/vada|bhalla|puri|rice|kadhi|raita/i.test(f.name));
    const dahi = findTopMatch(dahiHits, /dahi|curd/i, 'dahi');
    assert.equal(dahi.region, 'Indian');
    assert.equal(dahi.type, 'Dairy/Eggs');
    assertBand(dahi.calories, 45, 95, `${dahi.name} calories`);
    assert.ok(dahi.micros.calcium >= 85, `Dahi calcium=${dahi.micros.calcium} < 85`);

    const buffMilk = findTopMatch(searchStaples(app, 'buffalo milk', 5), /buffalo\s*milk/i, 'buffalo milk');
    assert.equal(buffMilk.region, 'Indian');
    assert.equal(buffMilk.type, 'Dairy/Eggs');
    assert.ok(buffMilk.fats >= 5.5, `Buffalo milk fats=${buffMilk.fats} < 5.5`);
    assert.ok(buffMilk.calories >= 85, `Buffalo milk calories=${buffMilk.calories} < 85`);

    const mintChutney = findTopMatch(searchStaples(app, 'mint chutney', 5), /mint.*chutney|green\s*chutney|coriander.*chutney/i, 'mint chutney');
    assert.equal(mintChutney.region, 'Indian');
    assert.equal(mintChutney.type, 'Condiment');

    const achaar = findTopMatch(searchStaples(app, 'mango pickle', 5), /pickle|achaar|achar/i, 'mango pickle');
    assert.equal(achaar.region, 'Indian');
    assert.equal(achaar.type, 'Condiment');
    assert.ok(achaar.micros.sodium >= 1000, `Achaar sodium=${achaar.micros.sodium} < 1000`);

    const papad = findTopMatch(searchStaples(app, 'papad', 5), /papad|papadum/i, 'papad');
    assert.equal(papad.region, 'Indian');

    const jaggery = findTopMatch(searchStaples(app, 'jaggery', 5), /jaggery|\bgur\b/i, 'jaggery');
    assert.equal(jaggery.region, 'Indian');
    assert.ok(jaggery.carbs >= 85, `Jaggery carbs=${jaggery.carbs} < 85`);
    assert.ok(jaggery.micros.iron >= 2.0, `Jaggery iron=${jaggery.micros.iron} < 2.0`);

    const bhujia = findTopMatch(searchStaples(app, 'bhujia', 5), /bhujia|namkeen|sev/i, 'bhujia');
    assert.equal(bhujia.region, 'Indian');
    assert.equal(bhujia.type, 'Snack');
    assert.ok(bhujia.calories >= 450, `Bhujia calories=${bhujia.calories} < 450`);
});
