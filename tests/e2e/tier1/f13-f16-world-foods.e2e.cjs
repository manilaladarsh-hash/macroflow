'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
    bootApp,
    findTopMatch,
    searchStaples,
    searchStaplesByCuisine,
    listCuisines,
    fullStapleFoods,
    parseNaturalMeal
} = require('../helpers.cjs');
const {
    LEGACY_EAST_ASIAN_NAMES,
    LEGACY_MEDITERRANEAN_NAMES,
    LEGACY_EUROPEAN_NAMES,
    LEGACY_LATIN_CA_AU_NAMES
} = require('../lib/contracts.cjs');
const {
    assertAllFoodInvariants,
    assertTotalCarbs,
    assertDualAtwater
} = require('../lib/dq-validator.cjs');

function assertBand(val, min, max, label) {
    assert.ok(
        Number.isFinite(val) && val >= min && val <= max,
        `${label}: expected value in [${min}..${max}], got ${val}`
    );
}

function assertKOfNRecall(app, coreSpecs, extendedSpecs, minExtended, expectedRegion, label) {
    const matchedMap = new Map();
    for (const [q, re] of coreSpecs) {
        const hit = findTopMatch(searchStaples(app, q, 5), re, q);
        if (expectedRegion) {
            assert.equal(hit.region, expectedRegion, `${label}: core "${q}" matched "${hit.name}" with region="${hit.region}"`);
        }
        matchedMap.set(q, hit);
    }

    let extMatched = 0;
    const missed = [];
    for (const [q, re] of extendedSpecs) {
        const hits = searchStaples(app, q, 5);
        const hit = hits.find(f => re.test(`${f.name} ${(f.aliases || []).join(' ')}`));
        if (hit) {
            if (expectedRegion) {
                assert.equal(hit.region, expectedRegion, `${label}: extended "${q}" matched "${hit.name}" with region="${hit.region}"`);
            }
            matchedMap.set(q, hit);
            extMatched += 1;
        } else {
            missed.push(`${q} -> [${hits.map(h => h.name).join(', ')}]`);
        }
    }
    assert.ok(
        extMatched >= minExtended,
        `${label}: expected >= ${minExtended}/${extendedSpecs.length} extended matches, got ${extMatched}/${extendedSpecs.length}; missed: ${missed.join('; ')}`
    );
    return matchedMap;
}

// ============================================================================
// F13: East Asian & Southeast Asian World Foods (7 Tier 1 tests)
// ============================================================================

test('[T1-F13-01] East Asian regional catalog volume, sub-cuisine breadth & DQ invariants', () => {
    const app = bootApp({ mode: 'wasm' });
    const eastAsian = searchStaplesByCuisine(app, '', 'East Asian', 200);
    assert.ok(eastAsian.length >= 40, `Expected >= 40 East Asian items, got ${eastAsian.length}`);

    for (const f of eastAsian) {
        assert.equal(f.region, 'East Asian', `Item "${f.name}" had unexpected region "${f.region}"`);
        assert.ok(typeof f.cuisine === 'string' && f.cuisine.trim().length > 0, `Item "${f.name}" missing cuisine`);
    }
    const cuisines = new Set(eastAsian.map(f => f.cuisine.toLowerCase()));
    assert.ok(cuisines.size >= 3, `Expected >= 3 East Asian sub-cuisines (Chinese/Japanese/Korean/Taiwanese), got [${[...cuisines].join(', ')}]`);

    assertAllFoodInvariants(eastAsian, 'East Asian');

    const list = listCuisines(app);
    const eaEntry = list.find(c => c.id === 'East Asian');
    assert.ok(eaEntry && eaEntry.count >= 40, `listCuisines() East Asian entry invalid: ${JSON.stringify(eaEntry)}`);
});

test('[T1-F13-02] Southeast Asian regional catalog volume, sub-cuisine breadth & DQ invariants', () => {
    const app = bootApp({ mode: 'wasm' });
    const seAsian = searchStaplesByCuisine(app, '', 'Southeast Asian', 200);
    assert.ok(seAsian.length >= 25, `Expected >= 25 Southeast Asian items, got ${seAsian.length}`);

    for (const f of seAsian) {
        assert.equal(f.region, 'Southeast Asian', `Item "${f.name}" had unexpected region "${f.region}"`);
        assert.ok(typeof f.cuisine === 'string' && f.cuisine.trim().length > 0, `Item "${f.name}" missing cuisine`);
    }
    const cuisines = new Set(seAsian.map(f => f.cuisine.toLowerCase()));
    assert.ok(cuisines.size >= 4, `Expected >= 4 SE Asian sub-cuisines (Thai/Vietnamese/Indonesian/Malaysian/Filipino), got [${[...cuisines].join(', ')}]`);

    assertAllFoodInvariants(seAsian, 'Southeast Asian');
});

test('[T1-F13-03] East Asian dish search recall (Chinese, Japanese, Korean, Taiwanese)', () => {
    const app = bootApp({ mode: 'wasm' });
    const coreSpecs = [
        ['fried rice', /fried\s*rice/i],
        ['dim sum', /har\s*gow|siu\s*mai|xiaolongbao|dim\s*sum|bao/i],
        ['sushi', /sushi|nigiri|maki/i],
        ['ramen', /ramen/i],
        ['gyoza', /gyoza/i],
        ['natto', /natto/i]
    ];
    const extendedSpecs = [
        ['mapo tofu', /mapo\s*tofu/i],
        ['udon', /udon/i],
        ['bulgogi', /bulgogi/i],
        ['kimbap', /kimbap|gimbap/i],
        ['tteokbokki', /tteokbokki/i],
        ['boba', /boba|bubble\s*tea/i]
    ];
    assertKOfNRecall(app, coreSpecs, extendedSpecs, 4, 'East Asian', 'T1-F13-03');
});

test('[T1-F13-04] Southeast Asian dish search recall (Thai, Vietnamese, Indonesian, Malaysian, Singaporean, Filipino)', () => {
    const app = bootApp({ mode: 'wasm' });
    const coreSpecs = [
        ['pad thai', /pad\s*thai/i],
        ['pho', /\bpho\b|phở/i],
        ['banh mi', /banh\s*mi|bánh\s*mì/i],
        ['nasi goreng', /nasi\s*goreng/i],
        ['rendang', /rendang/i],
        ['satay', /satay/i],
        ['adobo', /adobo/i]
    ];
    const extendedSpecs = [
        ['green curry', /green\s*curry/i],
        ['tom yum', /tom\s*yum/i],
        ['nasi lemak', /nasi\s*lemak/i],
        ['laksa', /laksa/i],
        ['hainanese chicken rice', /hainanese|chicken\s*rice/i],
        ['sinigang', /sinigang/i],
        ['pancit', /pancit/i]
    ];
    assertKOfNRecall(app, coreSpecs, extendedSpecs, 5, 'Southeast Asian', 'T1-F13-04');
});

test('[T1-F13-05] Native & diacritic alias recall for Vietnamese and Japanese foods', () => {
    const app = bootApp({ mode: 'wasm' });
    const coreSpecs = [
        ['phở', /\bpho\b|phở/i],
        ['phở bò', /\bpho\b|phở/i],
        ['bánh mì', /banh\s*mi|bánh\s*mì/i],
        ['gyōza', /gyoza|gyōza/i],
        ['nattō', /natto|nattō/i]
    ];
    const extendedSpecs = [
        ['gỏi cuốn', /goi\s*cuon|gỏi\s*cuốn|summer\s*roll|spring\s*roll/i],
        ['bún chả', /bun\s*cha|bún\s*chả|vermicelli/i],
        ['cơm tấm', /com\s*tam|cơm\s*tấm|broken\s*rice/i],
        ['cà phê sữa đá', /ca\s*phe|vietnamese.*coffee/i]
    ];
    assertKOfNRecall(app, coreSpecs, extendedSpecs, 3, null, 'T1-F13-05');
});

test('[T1-F13-06] Signature East/SE Asian nutritional benchmarks: Natto Vitamin K, Salmon Nigiri protein, Total-Carb math', () => {
    const app = bootApp({ mode: 'wasm' });

    const natto = findTopMatch(searchStaples(app, 'natto', 5), /natto/i, 'natto');
    assert.ok(natto.micros.vitk >= 100, `Natto expected authentic fermented Vit K >= 100 mcg/100g, got ${natto.micros.vitk}`);
    assertBand(natto.protein, 14, 24, 'Natto protein');
    assert.ok(natto.fiber >= 3, `Natto fiber=${natto.fiber} < 3`);

    const nigiri = findTopMatch(searchStaples(app, 'salmon nigiri', 5), /nigiri|sushi/i, 'salmon nigiri');
    assertBand(nigiri.protein, 7, 22, `${nigiri.name} protein`);
    assertBand(nigiri.calories, 110, 230, `${nigiri.name} calories`);
    assertBand(nigiri.servingQuantity, 25, 250, `${nigiri.name} servingQuantity`);

    const ea = searchStaplesByCuisine(app, '', 'East Asian', 200);
    const sea = searchStaplesByCuisine(app, '', 'Southeast Asian', 200);
    for (const f of [...ea, ...sea]) {
        assertTotalCarbs(f, 'F13-total-carbs');
    }
});

test('[T1-F13-07] All 10 legacy East Asian staples preserved verbatim with East Asian region metadata', () => {
    const app = bootApp({ mode: 'wasm' });
    const full = fullStapleFoods(app);
    const byName = new Map(full.map(f => [f.name, f]));

    for (const name of LEGACY_EAST_ASIAN_NAMES) {
        const matches = full.filter(f => f.name === name);
        assert.equal(matches.length, 1, `Expected exact 1 legacy East Asian item "${name}", found ${matches.length}`);
        const item = byName.get(name);
        assert.equal(item.region, 'East Asian', `Legacy "${name}" must have region="East Asian", got "${item.region}"`);
    }
    const miso = byName.get('Miso Paste (Red)');
    assert.ok(miso.micros.sodium > 3000, `Miso Paste (Red) sodium expected > 3000, got ${miso.micros.sodium}`);
});

// ============================================================================
// F14: South Asian Neighbors & Middle Eastern/Turkish/Persian (7 Tier 1 tests)
// ============================================================================

test('[T1-F14-01] South Asian Neighbors catalog volume, distinct region contract & DQ invariants', () => {
    const app = bootApp({ mode: 'wasm' });
    const southAsian = searchStaplesByCuisine(app, '', 'South Asian', 200);
    assert.ok(southAsian.length >= 14, `Expected >= 14 South Asian neighbor items, got ${southAsian.length}`);
    for (const f of southAsian) {
        assert.equal(f.region, 'South Asian', `"${f.name}" had region "${f.region}" instead of "South Asian"`);
    }
    const cuisines = new Set(southAsian.map(f => (f.cuisine || '').toLowerCase()).filter(Boolean));
    assert.ok(cuisines.size >= 3, `Expected >= 3 South Asian sub-cuisines (Pakistani/Bangladeshi/Sri Lankan/Nepali), got [${[...cuisines].join(', ')}]`);
    assertAllFoodInvariants(southAsian, 'South Asian');
});

test('[T1-F14-02] Middle Eastern/Turkish/Persian catalog volume, region contract & DQ invariants', () => {
    const app = bootApp({ mode: 'wasm' });
    const midEast = searchStaplesByCuisine(app, '', 'Middle Eastern', 200);
    assert.ok(midEast.length >= 25, `Expected >= 25 Middle Eastern items, got ${midEast.length}`);
    for (const f of midEast) {
        assert.equal(f.region, 'Middle Eastern', `"${f.name}" had region "${f.region}" instead of "Middle Eastern"`);
    }
    const cuisines = new Set(midEast.map(f => (f.cuisine || '').toLowerCase()).filter(Boolean));
    assert.ok(cuisines.size >= 3, `Expected >= 3 Middle Eastern sub-cuisines (Levantine/Arab/Turkish/Persian), got [${[...cuisines].join(', ')}]`);
    assertAllFoodInvariants(midEast, 'Middle Eastern');
});

test('[T1-F14-03] South Asian Neighbors recall (Pakistani, Bangladeshi, Sri Lankan, Nepali)', () => {
    const app = bootApp({ mode: 'wasm' });
    const coreSpecs = [
        ['nihari', /nihari/i],
        ['haleem', /haleem/i],
        ['kottu roti', /kottu|kothu/i],
        ['dal bhat', /dal\s*bhat/i]
    ];
    const extendedSpecs = [
        ['seekh kebab', /seekh\s*kebab/i],
        ['chicken karahi', /karahi|kadai/i],
        ['kacchi biryani', /kacchi\s*biryani/i],
        ['shorshe ilish', /shorshe\s*ilish|hilsa/i],
        ['kala bhuna', /kala\s*bhuna/i],
        ['pol sambol', /pol\s*sambol/i],
        ['parippu', /parippu/i],
        ['egg hopper', /hopper|appa/i],
        ['sel roti', /sel\s*roti/i]
    ];
    const matched = assertKOfNRecall(app, coreSpecs, extendedSpecs, 7, 'South Asian', 'T1-F14-03');
    const bangladeshiCount = ['kacchi biryani', 'shorshe ilish', 'kala bhuna'].filter(q => matched.has(q)).length;
    assert.ok(bangladeshiCount >= 1, 'T1-F14-03: expected >= 1 Bangladeshi dish (kacchi biryani / shorshe ilish / kala bhuna)');
});

test('[T1-F14-04] Middle Eastern, Turkish & Persian recall', () => {
    const app = bootApp({ mode: 'wasm' });
    const coreSpecs = [
        ['shawarma', /shawarma/i],
        ['pita', /pita/i],
        ['tahini', /tahini/i],
        ['shakshuka', /shakshuka|shakshouka/i],
        ['baklava', /baklava/i],
        ['ghormeh sabzi', /ghormeh\s*sabzi/i]
    ];
    const extendedSpecs = [
        ['tabbouleh', /tabbouleh|tabouli/i],
        ['baba ganoush', /baba\s*ganoush|baba\s*ghanoush/i],
        ['labneh', /labneh/i],
        ['ayran', /ayran/i],
        ['koobideh', /koobideh|kubideh/i],
        ['fesenjan', /fesenjan|fesenjoon/i],
        ['tahdig', /tahdig/i],
        ['ash reshteh', /ash\s*reshteh/i],
        ['kabsa', /kabsa/i],
        ['mujadara', /mujadara|mujaddara/i]
    ];
    assertKOfNRecall(app, coreSpecs, extendedSpecs, 7, 'Middle Eastern', 'T1-F14-04');
});

test('[T1-F14-05] Turkish & Middle Eastern diacritic and spelling-variant alias recall', () => {
    const app = bootApp({ mode: 'wasm' });
    const coreSpecs = [
        ['döner', /doner|döner/i],
        ['shakshouka', /shakshuka|shakshouka/i]
    ];
    const extendedSpecs = [
        ['mercimek çorbası', /mercimek|lentil\s*soup/i],
        ['börek', /borek|börek/i],
        ['kothu parotta', /kottu|kothu/i],
        ['ful medames', /ful|foul\s*mudammas|fava/i],
        ['qormeh sabzi', /ghormeh\s*sabzi/i]
    ];
    assertKOfNRecall(app, coreSpecs, extendedSpecs, 4, null, 'T1-F14-05');
});

test('[T1-F14-06] Signature macro & portion realism for F14 foods (Tahini, Shawarma, Baklava, Haleem, Ayran)', () => {
    const app = bootApp({ mode: 'wasm' });

    const tahini = findTopMatch(searchStaples(app, 'tahini', 5), /tahini/i, 'tahini');
    assert.ok(tahini.fats >= 45, `Tahini fats=${tahini.fats} < 45`);
    assertBand(tahini.servingQuantity, 10, 35, 'Tahini servingQuantity');

    const shawarma = findTopMatch(searchStaples(app, 'chicken shawarma', 5), /shawarma/i, 'chicken shawarma');
    assert.ok(shawarma.protein >= 10, `${shawarma.name} protein=${shawarma.protein} < 10`);

    const baklava = findTopMatch(searchStaples(app, 'baklava', 5), /baklava/i, 'baklava');
    assert.equal(baklava.type, 'Sweet', `Baklava must be type="Sweet", got "${baklava.type}"`);
    assert.ok(baklava.calories >= 320, `Baklava calories=${baklava.calories} < 320`);
    assert.ok(baklava.sugar >= 15, `Baklava sugar=${baklava.sugar} < 15`);

    const haleem = findTopMatch(searchStaples(app, 'haleem', 5), /haleem/i, 'haleem');
    assert.ok(haleem.protein >= 6, `Haleem protein=${haleem.protein} < 6`);

    const ayran = findTopMatch(searchStaples(app, 'ayran', 5), /ayran/i, 'ayran');
    assert.equal(ayran.type, 'Beverage', `Ayran must be type="Beverage", got "${ayran.type}"`);
    assert.ok(ayran.calories <= 70, `Ayran calories=${ayran.calories} > 70`);
    assert.ok(ayran.servingQuantity >= 180, `Ayran servingQuantity=${ayran.servingQuantity} < 180`);
});

test('[T1-F14-07] Legacy Levantine/Mediterranean staples preserved verbatim with zero duplicates', () => {
    const app = bootApp({ mode: 'wasm' });
    const full = fullStapleFoods(app);
    for (const name of LEGACY_MEDITERRANEAN_NAMES) {
        const matches = full.filter(f => f.name === name);
        assert.equal(matches.length, 1, `Expected exact 1 legacy Mediterranean item "${name}", found ${matches.length}`);
        assert.ok(
            ['Middle Eastern', 'European'].includes(matches[0].region),
            `"${name}" had unexpected region "${matches[0].region}"`
        );
    }
});

// ============================================================================
// F15: European & Mediterranean World Foods (7 Tier 1 tests)
// ============================================================================

test('[T1-F15-01] European region catalog volume, sub-cuisine breadth & DQ invariants', () => {
    const app = bootApp({ mode: 'wasm' });
    const euro = searchStaplesByCuisine(app, '', 'European', 200);
    assert.ok(euro.length >= 45, `Expected >= 45 European items, got ${euro.length}`);
    for (const f of euro) {
        assert.equal(f.region, 'European', `"${f.name}" had region "${f.region}" instead of "European"`);
    }
    const cuisines = new Set(euro.map(f => (f.cuisine || '').toLowerCase()).filter(Boolean));
    assert.ok(cuisines.size >= 5, `Expected >= 5 European sub-cuisines, got [${[...cuisines].join(', ')}]`);
    assertAllFoodInvariants(euro, 'European');
});

test('[T1-F15-02] Western & Southern European recall (Italian, French, Spanish/Portuguese, Greek)', () => {
    const app = bootApp({ mode: 'wasm' });
    const coreSpecs = [
        ['pizza margherita', /pizza\s*margherita|margherita/i],
        ['lasagna', /lasagna|lasagne/i],
        ['croissant', /croissant/i],
        ['paella', /paella/i],
        ['greek salad', /greek\s*salad/i],
        ['moussaka', /moussaka/i]
    ];
    const extendedSpecs = [
        ['bolognese', /bolognese/i],
        ['carbonara', /carbonara/i],
        ['risotto', /risotto/i],
        ['gnocchi', /gnocchi/i],
        ['pesto', /pesto/i],
        ['baguette', /baguette/i],
        ['ratatouille', /ratatouille/i],
        ['quiche lorraine', /quiche/i],
        ['gazpacho', /gazpacho/i],
        ['spanakopita', /spanakopita/i]
    ];
    assertKOfNRecall(app, coreSpecs, extendedSpecs, 7, 'European', 'T1-F15-02');
});

test('[T1-F15-03] Central, British/Irish, Eastern European & Nordic recall', () => {
    const app = bootApp({ mode: 'wasm' });
    const coreSpecs = [
        ['bratwurst', /bratwurst/i],
        ['goulash', /goulash|gulyas/i],
        ["shepherd's pie", /shepherd/i],
        ['pierogi', /pierogi/i],
        ['borscht', /borscht|borsch/i],
        ['swedish meatballs', /meatball|kottbullar/i]
    ];
    const extendedSpecs = [
        ['schnitzel', /schnitzel/i],
        ['pretzel', /pretzel|brezel/i],
        ['sauerkraut', /sauerkraut/i],
        ['bangers and mash', /bangers/i],
        ['cornish pasty', /pasty/i],
        ['kielbasa', /kielbasa/i],
        ['buckwheat kasha', /buckwheat|kasha/i],
        ['rye bread', /rye\s*bread|rugbrod/i]
    ];
    assertKOfNRecall(app, coreSpecs, extendedSpecs, 6, 'European', 'T1-F15-03');
});

test('[T1-F15-04] Pan-European diacritic search recall', () => {
    const app = bootApp({ mode: 'wasm' });
    const coreSpecs = [
        ['tortilla española', /tortilla\s*espa[nñ]ola|spanish.*omelette/i],
        ['crêpe', /crepe|crêpe/i],
        ['gulyás', /goulash|gulyas|gulyás/i],
        ['köttbullar', /meatball|kottbullar|köttbullar/i]
    ];
    const extendedSpecs = [
        ['spätzle', /spatzle|spätzle/i],
        ['rugbrød', /rugbrod|rugbrød|rye\s*bread/i],
        ['ćevapi', /cevapi|ćevapi/i],
        ['jamón', /jamon|jamón|serrano|prosciutto/i]
    ];
    assertKOfNRecall(app, coreSpecs, extendedSpecs, 2, 'European', 'T1-F15-04');
});

test('[T1-F15-05] Legacy UK & Netherlands staples preserved verbatim without duplication', () => {
    const app = bootApp({ mode: 'wasm' });
    const full = fullStapleFoods(app);
    for (const name of LEGACY_EUROPEAN_NAMES) {
        const matches = full.filter(f => f.name === name);
        assert.equal(matches.length, 1, `Expected exact 1 legacy European item "${name}", found ${matches.length}`);
        assert.equal(matches[0].region, 'European', `"${name}" must have region="European", got "${matches[0].region}"`);
    }
});

test('[T1-F15-06] European carbohydrate conversion (CoFID/CIQUAL/NEVO/BLS -> Total Carbs + Dual Atwater)', () => {
    const app = bootApp({ mode: 'wasm' });
    const euro = searchStaplesByCuisine(app, '', 'European', 200);
    assert.ok(euro.length >= 45, `Expected >= 45 European items for Total-Carb/Atwater audit, got ${euro.length}`);
    for (const f of euro) {
        assertTotalCarbs(f, 'F15-all');
        assertDualAtwater(f, 'F15-all');
    }

    const targets = [
        ['rye bread', /rye\s*bread|rugbrod/i],
        ['buckwheat kasha', /buckwheat|kasha/i],
        ['minestrone', /minestrone/i],
        ['sauerkraut', /sauerkraut/i],
        ['ratatouille', /ratatouille/i],
        ['borscht', /borscht/i]
    ];
    let matched = 0;
    for (const [q, re] of targets) {
        const hit = searchStaples(app, q, 5).find(f => re.test(`${f.name} ${(f.aliases || []).join(' ')}`));
        if (!hit) continue;
        assertTotalCarbs(hit, `F15:${q}`);
        assertDualAtwater(hit, `F15:${q}`);
        matched += 1;
    }
    assert.ok(matched >= 4, `Expected >= 4/6 European high-fiber benchmark dishes present & valid, got ${matched}/6`);
});

test('[T1-F15-07] Signature European macro & portion realism (Croissant, Kalamata Olives, Brie, Paella, Borscht)', () => {
    const app = bootApp({ mode: 'wasm' });

    const croissant = findTopMatch(searchStaples(app, 'croissant', 5), /croissant/i, 'croissant');
    assert.ok(croissant.fats >= 14, `Croissant fats=${croissant.fats} < 14`);
    assert.ok(croissant.calories >= 320, `Croissant calories=${croissant.calories} < 320`);
    assertBand(croissant.servingQuantity, 40, 85, 'Croissant servingQuantity');

    const olives = findTopMatch(searchStaples(app, 'kalamata olives', 5), /olive/i, 'kalamata olives');
    assert.ok(olives.fats >= 10, `Olives fats=${olives.fats} < 10`);

    const brie = findTopMatch(searchStaples(app, 'brie', 5), /\bbrie\b/i, 'brie');
    assert.equal(brie.type, 'Dairy/Eggs');
    assert.ok(brie.fats >= 20, `Brie fats=${brie.fats} < 20`);
    assert.ok(brie.carbs <= 3, `Brie carbs=${brie.carbs} > 3`);
    assertBand(brie.servingQuantity, 20, 45, 'Brie servingQuantity');

    const paella = findTopMatch(searchStaples(app, 'paella', 5), /paella/i, 'paella');
    assert.ok(['Mixed Dish', 'Seafood'].includes(paella.type), `Expected Paella type in [Mixed Dish, Seafood], got "${paella.type}"`);
    assert.ok(paella.servingQuantity >= 200, `Paella servingQuantity=${paella.servingQuantity} < 200`);

    const borscht = findTopMatch(searchStaples(app, 'borscht', 5), /borscht/i, 'borscht');
    assert.ok(borscht.calories <= 90, `Borscht calories=${borscht.calories} > 90`);
    assert.ok(borscht.servingQuantity >= 200, `Borscht servingQuantity=${borscht.servingQuantity} < 200`);
});

// ============================================================================
// F16: African, Latin American, Caribbean & North American/Oceanian + Global NLP (8 Tier 1 tests)
// ============================================================================

test('[T1-F16-01] African catalog volume, sub-region breadth & Biltong high-protein benchmark', () => {
    const app = bootApp({ mode: 'wasm' });
    const african = searchStaplesByCuisine(app, '', 'African', 200);
    assert.ok(african.length >= 25, `Expected >= 25 African items, got ${african.length}`);
    for (const f of african) {
        assert.equal(f.region, 'African');
    }
    assertAllFoodInvariants(african, 'African');

    const coreSpecs = [
        ['jollof', /jollof/i],
        ['fufu', /fufu/i],
        ['injera', /injera/i],
        ['couscous', /couscous/i],
        ['tagine', /tagine/i],
        ['biltong', /biltong/i]
    ];
    const extendedSpecs = [
        ['egusi', /egusi/i],
        ['suya', /suya/i],
        ['doro wat', /doro\s*wat/i],
        ['misir wat', /misir\s*wat/i],
        ['ugali', /ugali/i],
        ['koshari', /koshari|kushari/i],
        ['bobotie', /bobotie/i],
        ['bunny chow', /bunny\s*chow/i]
    ];
    const matched = assertKOfNRecall(app, coreSpecs, extendedSpecs, 6, 'African', 'T1-F16-01');
    const biltong = matched.get('biltong');

    assertBand(biltong.protein, 40, 70, 'Biltong protein');
    assertBand(biltong.servingQuantity, 20, 60, 'Biltong servingQuantity');
});

test('[T1-F16-02] Latin American & Caribbean catalog volume & full regional recall', () => {
    const app = bootApp({ mode: 'wasm' });
    const latam = searchStaplesByCuisine(app, '', 'Latin American & Caribbean', 200);
    assert.ok(latam.length >= 35, `Expected >= 35 Latin American & Caribbean items, got ${latam.length}`);
    for (const f of latam) {
        assert.equal(f.region, 'Latin American & Caribbean');
    }
    assertAllFoodInvariants(latam, 'Latin American & Caribbean');

    const coreSpecs = [
        ['tacos', /taco/i],
        ['burrito', /burrito/i],
        ['feijoada', /feijoada/i],
        ['pao de queijo', /p[aã]o\s*de\s*queijo/i],
        ['ceviche', /ceviche/i],
        ['empanada', /empanada/i],
        ['arepa', /arepa/i],
        ['jerk chicken', /jerk\s*chicken/i]
    ];
    const extendedSpecs = [
        ['enchiladas', /enchilada/i],
        ['tamale', /tamale/i],
        ['pozole', /pozole/i],
        ['pupusa', /pupusa/i],
        ['gallo pinto', /gallo\s*pinto/i],
        ['lomo saltado', /lomo\s*saltado/i],
        ['ropa vieja', /ropa\s*vieja/i],
        ['mofongo', /mofongo/i],
        ['doubles', /doubles/i]
    ];
    assertKOfNRecall(app, coreSpecs, extendedSpecs, 6, 'Latin American & Caribbean', 'T1-F16-02');
});

test('[T1-F16-03] North American & Oceanian catalog volume & recall', () => {
    const app = bootApp({ mode: 'wasm' });
    const naOc = searchStaplesByCuisine(app, '', 'North American & Oceanian', 200);
    assert.ok(naOc.length >= 18, `Expected >= 18 North American & Oceanian items, got ${naOc.length}`);
    for (const f of naOc) {
        assert.equal(f.region, 'North American & Oceanian');
    }
    assertAllFoodInvariants(naOc, 'North American & Oceanian');

    const coreSpecs = [
        ['chili', /chili/i],
        ['mac and cheese', /mac.*cheese/i],
        ['gumbo', /gumbo/i],
        ['poke', /\bpoke\b/i],
        ['meat pie', /meat\s*pie/i]
    ];
    const extendedSpecs = [
        ['clam chowder', /clam\s*chowder|chowder/i],
        ['pulled pork', /pulled\s*pork/i],
        ['cornbread', /cornbread/i],
        ['flat white', /flat\s*white/i],
        ['pavlova', /pavlova|lamington/i],
        ['taro', /taro/i]
    ];
    assertKOfNRecall(app, coreSpecs, extendedSpecs, 4, 'North American & Oceanian', 'T1-F16-03');
});

test('[T1-F16-04] Latin/Portuguese/Spanish diacritic recall (pão de queijo, açaí, salteña, choripán, pabellón)', () => {
    const app = bootApp({ mode: 'wasm' });
    const coreSpecs = [
        ['pão de queijo', /p[aã]o\s*de\s*queijo/i],
        ['açaí', /a[cç]a[ií]/i]
    ];
    const extendedSpecs = [
        ['salteña', /salte[nñ]a/i],
        ['choripán', /chorip[aá]n/i],
        ['pabellón', /pabell[oó]n/i]
    ];
    assertKOfNRecall(app, coreSpecs, extendedSpecs, 2, 'Latin American & Caribbean', 'T1-F16-04');
});

test('[T1-F16-05] Legacy Latin, Canadian & Australian staples preserved verbatim', () => {
    const app = bootApp({ mode: 'wasm' });
    const full = fullStapleFoods(app);
    const latinNames = new Set(['Black Bean (Refried)', 'Corn Tortilla', 'Guacamole (Fresh)']);

    for (const name of LEGACY_LATIN_CA_AU_NAMES) {
        const matches = full.filter(f => f.name === name);
        assert.equal(matches.length, 1, `Expected exact 1 legacy item "${name}", found ${matches.length}`);
        const expectedRegion = latinNames.has(name) ? 'Latin American & Caribbean' : 'North American & Oceanian';
        assert.equal(matches[0].region, expectedRegion, `"${name}" expected region="${expectedRegion}", got "${matches[0].region}"`);
    }
});

test('[T1-F16-06] Global NLP meal parsing — Mexican & Latin ("2 tacos and 2 tbsp guacamole for dinner")', () => {
    const app = bootApp({ mode: 'wasm' });
    const parsed = parseNaturalMeal(app, '2 tacos and 2 tbsp guacamole for dinner', []);
    assert.equal(parsed.mealOverride, 'dinner');
    assert.equal(parsed.items.length, 2);
    assert.equal(parsed.items[0].matched, true);
    assert.equal(parsed.items[1].matched, true);
    assert.match(parsed.items[0].food.name, /taco/i);
    assertBand(parsed.items[0].amount, 110, 260, '2 tacos amount');
    assert.match(parsed.items[1].food.name, /guacamole/i);
    assertBand(parsed.items[1].amount, 24, 40, '2 tbsp guacamole amount');
    assert.ok(parsed.totals.calories > 250, `Expected totals > 250 kcal, got ${parsed.totals.calories}`);
});

test('[T1-F16-07] Global NLP meal parsing — Asian & Adjective-Strip Guard (fried rice, pho, pad thai, ramen)', () => {
    const app = bootApp({ mode: 'wasm' });
    const cases = [
        ['1 bowl fried rice', /fried\s*rice/i, /white\s*rice|bibimbap/i],
        ['1 bowl pho', /\bpho\b|phở/i, null],
        ['1 plate pad thai', /pad\s*thai/i, null],
        ['1 bowl ramen', /ramen/i, null]
    ];
    for (const [clause, matchRe, forbidRe] of cases) {
        const parsed = parseNaturalMeal(app, clause, []);
        assert.equal(parsed.items.length, 1);
        assert.equal(parsed.items[0].matched, true, `"${clause}" failed to match`);
        assert.match(parsed.items[0].food.name, matchRe, `"${clause}" matched "${parsed.items[0].food.name}"`);
        if (forbidRe) assert.doesNotMatch(parsed.items[0].food.name, forbidRe);
        assert.ok(parsed.items[0].amount >= 180, `"${clause}" bowl/plate weight=${parsed.items[0].amount} < 180g`);
    }
});

test('[T1-F16-08] Global NLP meal parsing — African, Latin & European multi-item meals', () => {
    const app = bootApp({ mode: 'wasm' });

    const m1 = parseNaturalMeal(app, '1 serving jollof rice, 2 skewers suya', []);
    assert.equal(m1.items.length, 2);
    assert.ok(m1.items.every(i => i.matched && i.food), 'African NLP meal failed to match');
    assert.match(m1.items[0].food.name, /jollof/i);
    assert.match(m1.items[1].food.name, /suya/i);
    assert.ok(m1.totals.calories > 250);

    const m2 = parseNaturalMeal(app, '2 empanadas and 1 bowl feijoada', []);
    assert.equal(m2.items.length, 2);
    assert.ok(m2.items.every(i => i.matched && i.food), 'Latin NLP meal failed to match');
    assert.match(m2.items[0].food.name, /empanada/i);
    assert.match(m2.items[1].food.name, /feijoada/i);
    assert.ok(m2.totals.calories > 350);

    const m3 = parseNaturalMeal(app, '1 croissant and 1 cafe latte for breakfast', []);
    assert.equal(m3.mealOverride, 'breakfast');
    assert.equal(m3.items.length, 2);
    assert.ok(m3.items.every(i => i.matched && i.food), 'Breakfast NLP meal failed to match');
    assert.match(m3.items[0].food.name, /croissant/i);
    assert.match(m3.items[1].food.name, /latte/i);
});
