const test = require('node:test');
const assert = require('node:assert/strict');
const { app } = require('./harness.cjs');

const plain = v => JSON.parse(JSON.stringify(v));
const json = v => JSON.stringify(v);
const response = (status, body) => ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    text: async () => (typeof body === 'string' ? body : JSON.stringify(body))
});

function createApps() {
    return [
        { label: 'WASM', a: app({ strictCsp: false }) },
        { label: 'Strict-CSP', a: app({ strictCsp: true }) }
    ];
}

function makeValidEan13(body12) {
    let sum = 0;
    for (let i = 0; i < 12; i++) {
        sum += Number(body12[i]) * (i % 2 === 0 ? 1 : 3);
    }
    const check = (10 - (sum % 10)) % 10;
    return body12 + String(check);
}

const UNKNOWN_JP_EAN = makeValidEan13('490999912345');
const UNKNOWN_FR_EAN = makeValidEan13('301999912345');
const UNKNOWN_MX_EAN = makeValidEan13('750999912345');
const UNKNOWN_ZA_EAN = makeValidEan13('600999912345');
const UNKNOWN_SA_EAN = makeValidEan13('628999912345');
const INSTORE_DELI_EAN = makeValidEan13('210012345678'); // 2100123456789

// ============================================================================
// 1. All 940 Verified Offline Global, UK & US/CA Barcodes + 321 Indian/Kerala = 1,261 Total (WASM + Strict-CSP)
// ============================================================================
test('Global catalog: all 940 built-in global, UK & US/CA barcodes (1,261 combined with 321 Indian/Kerala) are GTIN-valid and resolve offline in 0ms', async () => {
    for (const { label, a } of createApps()) {
        a.context.fetch = async url => {
            throw new Error(`[${label}] Unexpected network call during offline global lookup: ${url}`);
        };

        const globalCodes = plain(a.run('Array.from(getGlobalBarcodeIndex().keys())'));
        const indianCodes = plain(a.run('Array.from(getIndianBarcodeIndex().keys())'));
        assert.equal(globalCodes.length, 940, `[${label}] Expected 940 global/UK/US/CA barcodes, got ${globalCodes.length}`);
        assert.equal(indianCodes.length, 321, `[${label}] Expected 321 Indian/Kerala barcodes`);
        assert.equal(new Set(globalCodes).size, 940, `[${label}] Duplicate barcode in global catalog`);

        const regionCounts = {};
        const indianSet = new Set(indianCodes);
        for (const code of globalCodes) {
            assert.equal(indianSet.has(code), false, `[${label}] Overlap between Indian & Global catalogs: ${code}`);
            assert.equal(a.run(`isValidGtin(${json(code)})`), true, `[${label}] Invalid GTIN check digit: ${code}`);
            assert.equal(a.run(`isLikelyFssaiLicense(${json(code)})`), false, `[${label}] Valid barcode ${code} tripped FSSAI guard`);
            assert.equal(a.run(`isInstoreVariableBarcode(${json(code)})`), false, `[${label}] Valid barcode ${code} tripped in-store guard`);

            const res = plain(await a.run(`lookupBarcode(${json(code)})`));
            assert.equal(res.status, 'found', `[${label}] Offline lookup failed for ${code}`);
            assert.equal(res.source, 'global_catalog', `[${label}] Expected global_catalog source for ${code}`);
            assert.ok(res.food.region && res.food.region.length >= 4, `[${label}] Missing region for ${code}`);
            regionCounts[res.food.region] = (regionCounts[res.food.region] || 0) + 1;
            assert.equal(res.food.barcode, code, `[${label}] Barcode echo mismatch for ${code}`);
            assert.ok(res.food.calories >= 0 && res.food.calories <= 920, `[${label}] Implausible kcal for ${code}: ${res.food.calories}`);
            assert.ok(res.food.servingQuantity > 0, `[${label}] Missing servingQuantity for ${code}`);
            assert.ok(res.food.servingLabel && res.food.servingLabel.length >= 3, `[${label}] Missing servingLabel for ${code}`);

            const opts = plain(a.run(`buildPortionOptions(${json(res.food)})`));
            assert.ok(opts.length >= 2, `[${label}] Expected >= 2 portion options for ${code}`);
        }
        // Every non-Indian world region must have >= 17 verified offline barcodes
        for (const reg of [
            'North American & Oceanian', 'European', 'East Asian', 'Southeast Asian',
            'South Asian', 'Middle Eastern', 'Latin American & Caribbean', 'African'
        ]) {
            assert.ok((regionCounts[reg] || 0) >= 17, `[${label}] Region ${reg} under-represented: ${regionCounts[reg] || 0}`);
        }

        // EAN-8, UPC-A (12-digit), and GTIN-14 (zero-padded) all resolve offline
        const ean8RedBull = plain(await a.run("lookupBarcode('90453533')"));
        assert.equal(ean8RedBull.status, 'found');
        assert.equal(ean8RedBull.source, 'global_catalog');
        assert.match(ean8RedBull.food.name, /Red Bull/i);

        const ean8Marmite = plain(await a.run("lookupBarcode('50184453')"));
        assert.equal(ean8Marmite.status, 'found');
        assert.match(ean8Marmite.food.name, /Marmite/i);

        const pakRoohAfza = plain(await a.run("lookupBarcode('8964000122075')"));
        assert.equal(pakRoohAfza.status, 'found');
        assert.equal(pakRoohAfza.food.region, 'South Asian');
        assert.match(pakRoohAfza.food.name, /Rooh Afza/i);

        const upc12Fairlife = plain(await a.run("lookupBarcode('811620022194')"));
        assert.equal(upc12Fairlife.status, 'found');
        assert.match(upc12Fairlife.food.name, /Fairlife Core Power/i);

        const gtin14Shin = plain(await a.run("lookupBarcode('08801043061674')"));
        assert.equal(gtin14Shin.status, 'found');
        assert.match(gtin14Shin.food.name, /Nongshim Shin Ramyun/i);

        // User custom override always beats built-in global catalog
        a.run(`appState.customPacks = [{
            id: 'custom_shin',
            name: 'My Custom Shin Ramyun',
            brand: 'Custom',
            barcode: '8801043061674',
            calories: 410, protein: 9, carbs: 65, fats: 12,
            servingSize: 100, servingUnit: 'g'
        }]`);
        const overrideRes = plain(await a.run("lookupBarcode('8801043061674')"));
        assert.equal(overrideRes.status, 'found');
        assert.equal(overrideRes.source, 'custom', `[${label}] Custom pack must override global catalog`);
        assert.equal(overrideRes.food.name, 'My Custom Shin Ramyun');
    }
});

// ============================================================================
// 2. Global GS1 Region Classification (All 10 Regions) & Variable-Weight Guard
// ============================================================================
test('GS1 global prefix classifier & in-store variable-weight deli/bakery guard have 100% WASM/Strict-CSP parity', async () => {
    const cases = [
        ['8901058000290', 'Indian', false],
        ['036000291452', 'North American & Oceanian', false],
        ['04252614', 'North American & Oceanian', false], // UPC-E
        ['9352042003831', 'North American & Oceanian', false], // Australia
        ['9414942001123', 'North American & Oceanian', false], // New Zealand
        ['3017620422003', 'European', false], // France
        ['5010029000092', 'European', false], // UK
        ['4001686011225', 'European', false], // Germany
        ['8076809097376', 'European', false], // Italy
        ['90453533', 'European', false], // Austria EAN-8
        ['4901005561106', 'East Asian', false], // Japan JAN-13
        ['04901005561106', 'East Asian', false], // GTIN-14 Japan
        ['8801043061674', 'East Asian', false], // Korea
        ['6921804700795', 'East Asian', false], // China
        ['8850987128547', 'Southeast Asian', false], // Thailand
        ['8994963003920', 'Southeast Asian', false], // Indonesia
        ['9556001317834', 'Southeast Asian', false], // Malaysia
        ['8888047851920', 'Southeast Asian', false], // Singapore
        ['6281007120906', 'Middle Eastern', false], // Saudi Arabia
        ['8683508143800', 'Middle Eastern', false], // Turkey
        ['7501000111466', 'Latin American & Caribbean', false], // Mexico
        ['7891991014861', 'Latin American & Caribbean', false], // Brazil
        ['7702084137902', 'Latin American & Caribbean', false], // Colombia
        ['6003770000953', 'African', false], // South Africa
        ['6151100038005', 'African', false], // Nigeria
        ['2000001234563', '', true], // In-store EAN-13 20..29
        [INSTORE_DELI_EAN, '', true], // In-store EAN-13 21..
        ['8901058000291', '', false] // Invalid check digit
    ];

    const [wasmEnv, cspEnv] = createApps();
    for (const [code, expectedRegion, expectedInstore] of cases) {
        const wReg = wasmEnv.a.run(`classifyBarcodeRegion(${json(code)})`);
        const cReg = cspEnv.a.run(`classifyBarcodeRegion(${json(code)})`);
        const wIns = wasmEnv.a.run(`isInstoreVariableBarcode(${json(code)})`);
        const cIns = cspEnv.a.run(`isInstoreVariableBarcode(${json(code)})`);
        assert.equal(wReg, expectedRegion, `WASM region mismatch for ${code}`);
        assert.equal(cReg, expectedRegion, `Strict-CSP region mismatch for ${code}`);
        assert.equal(wIns, expectedInstore, `WASM instore mismatch for ${code}`);
        assert.equal(cIns, expectedInstore, `Strict-CSP instore mismatch for ${code}`);
    }

    // In-store variable-weight deli/bakery barcode keeps lookupBarcode contract (not_found)
    // and shows tailored guidance + global browse CTA in renderMissPanel & Food Search
    for (const { label, a } of createApps()) {
        a.context.fetch = async () => response(404, { status: 0 });
        const miss = plain(await a.run(`lookupBarcode(${json(INSTORE_DELI_EAN)})`));
        assert.equal(miss.status, 'not_found', `[${label}] Variable-weight barcode must return not_found`);

        a.run(`scanner.lastMiss = { result: ${json(miss)}, code: ${json(INSTORE_DELI_EAN)} }; renderMissPanel();`);
        const statusTxt = a.document.getElementById('scanner-status-text').innerText;
        const hintTxt = a.document.getElementById('scanner-hint').innerText;
        const resultHtml = a.document.getElementById('scanner-result').innerHTML;
        assert.match(statusTxt, /Store-weighed|deli|bakery/i, `[${label}] Missing variable-weight title`);
        assert.match(hintTxt, /variable-weight|in-store/i, `[${label}] Missing variable-weight explanation`);
        assert.match(resultHtml, /Browse 2000 verified global foods/i, `[${label}] Missing global browse CTA on variable-weight miss`);

        // Direct barcode paste in Food Search shows variable-weight explanation note & banner
        a.run('openFoodSearchModal("lunch")');
        a.document.getElementById('food-search-input').value = INSTORE_DELI_EAN;
        await a.run('triggerMainSearch()');
        const container = a.document.getElementById('search-results-container');
        const childNotes = (container.children || []).map(c => c.innerHTML || c.textContent || '').join('\n');
        const debugBanner = a.document.getElementById('smart-search-debug').innerHTML || '';
        assert.match(childNotes, /deli|bakery|variable-weight/i, `[${label}] Expected variable-weight note in Food Search`);
        assert.match(debugBanner, /deli|bakery|variable-weight/i, `[${label}] Expected variable-weight banner in smart-search-debug`);
    }
});

// ============================================================================
// 3. Global Open Food Facts Parser: Multilingual, Decimal Commas, cl/l/oz/fl oz, Region Tagging
// ============================================================================
test('Global OFF parser handles EU decimal commas, cl/l/oz/fl oz servings, multilingual names & global region tagging (WASM + Strict-CSP parity)', () => {
    const payloads = [
        {
            label: 'French European product with decimal commas & cl quantity',
            code: UNKNOWN_FR_EAN,
            product: {
                product_name: '',
                product_name_fr: 'Boisson Gazeuse Citron',
                brands: 'PERRIER',
                quantity: '33 cl',
                nutriments: {
                    'energy-kcal_100g': '37,5',
                    proteins_100g: '0,4',
                    carbohydrates_100g: '8,8',
                    fat_100g: '0,1',
                    salt_100g: '0,05'
                }
            },
            check(f, tag) {
                assert.equal(f.name, 'Boisson Gazeuse Citron', `[${tag}] French fallback name failed`);
                assert.equal(f.calories, 38, `[${tag}] Decimal comma kcal failed`);
                assert.equal(f.carbs, 8.8, `[${tag}] Decimal comma carbs failed`);
                assert.equal(f.servingUnit, 'ml', `[${tag}] cl must resolve to ml`);
                assert.equal(f.servingQuantity, 330, `[${tag}] 33 cl must resolve to 330 ml`);
                assert.equal(f.region, 'European', `[${tag}] Expected European region`);
                assert.equal(f.micros.sodium, 20, `[${tag}] Decimal comma salt 0,05 g -> 20 mg sodium`);
            }
        },
        {
            label: 'German 0,5 l drink bottle with decimal comma',
            code: makeValidEan13('400999912345'),
            product: {
                product_name: '',
                product_name_de: 'Apfelschorle Naturtrüb',
                quantity: '0,5 l',
                nutriments: { 'energy-kj_100g': '105,4', proteins_100g: 0.1, carbohydrates_100g: 5.8, fat_100g: 0 }
            },
            check(f, tag) {
                assert.equal(f.name, 'Apfelschorle Naturtrüb');
                assert.equal(f.calories, 25);
                assert.equal(f.servingUnit, 'ml');
                assert.equal(f.servingQuantity, 500, `[${tag}] 0,5 l must resolve to 500 ml`);
                assert.equal(f.region, 'European');
            }
        },
        {
            label: 'Korean non-Latin name paired with English product_name_en',
            code: makeValidEan13('880999912345'),
            product: {
                product_name: '신라면 블랙',
                product_name_en: 'SHIN RAMYUN BLACK',
                brands: 'NONGSHIM',
                serving_size: '1 pack (130 g)',
                nutriments: { 'energy-kcal_100g': 435, proteins_100g: 9.2, carbohydrates_100g: 64.6, fat_100g: 15.4 }
            },
            check(f, tag) {
                assert.equal(f.name, 'Shin Ramyun Black (신라면 블랙)', `[${tag}] Should combine English + native script cleanly`);
                assert.equal(f.region, 'East Asian', `[${tag}] Expected East Asian region from 880 prefix`);
                assert.equal(f.servingQuantity, 130);
            }
        },
        {
            label: 'US fl oz beverage without metric parenthetical',
            code: makeValidEan13('007999912345'),
            product: {
                product_name: 'Craft Root Beer',
                serving_size: '12 fl oz',
                nutriments: { 'energy-kcal_100g': 45, proteins_100g: 0, carbohydrates_100g: 11.5, fat_100g: 0 }
            },
            check(f, tag) {
                assert.equal(f.servingUnit, 'ml');
                assert.equal(f.servingQuantity, 354.9, `[${tag}] 12 fl oz must convert to 354.9 ml`);
                assert.equal(f.region, 'North American & Oceanian');
            }
        },
        {
            label: 'US oz snack weight (1.5 oz -> 42.5 g) and parenthesized metric precedence',
            code: makeValidEan13('004999912345'),
            product: {
                product_name: 'Kettle Chips',
                serving_size: '1.5 oz',
                nutriments: { 'energy-kcal_100g': 520, proteins_100g: 6, carbohydrates_100g: 54, fat_100g: 30 }
            },
            check(f, tag) {
                assert.equal(f.servingUnit, 'g');
                assert.equal(f.servingQuantity, 42.5, `[${tag}] 1.5 oz must convert to 42.5 g`);
            }
        },
        {
            label: 'Brazilian countries_tags fallback without GS1 prefix',
            code: '999999',
            product: {
                product_name: '',
                product_name_pt: 'Pão de Queijo Congelado',
                countries_tags: ['en:brazil'],
                serving_size: '37,5 g',
                nutriments: { 'energy-kcal_100g': 310, proteins_100g: 6.5, carbohydrates_100g: 40, fat_100g: 13.5 }
            },
            check(f, tag) {
                assert.equal(f.name, 'Pão de Queijo Congelado');
                assert.equal(f.servingQuantity, 37.5);
                assert.equal(f.region, 'Latin American & Caribbean');
            }
        }
    ];

    const [wasmEnv, cspEnv] = createApps();
    for (const tc of payloads) {
        const w = plain(wasmEnv.a.run(`foodFromOpenFoodFactsProduct(${json(tc.product)}, ${json(tc.code)})`));
        const c = plain(cspEnv.a.run(`foodFromOpenFoodFactsProduct(${json(tc.product)}, ${json(tc.code)})`));
        tc.check(w, `WASM:${tc.label}`);
        tc.check(c, `Strict-CSP:${tc.label}`);
        for (const k of ['name', 'calories', 'protein', 'carbs', 'fats', 'servingUnit', 'servingQuantity', 'region', 'cuisine', 'missingNutrition']) {
            assert.deepEqual(w[k], c[k], `WASM vs Strict-CSP mismatch on ${tc.label}.${k}`);
        }
        assert.deepEqual(w.micros.sodium, c.micros.sodium, `Sodium parity mismatch on ${tc.label}`);
    }
});

// ============================================================================
// 4. International Nutrition Label Verification (CN kJ, EU/JP saltG, EU/UK/ANZ fiber note)
// ============================================================================
test('International nutrition label checker handles China kJ-only, EU/JP saltG -> sodiumMg & EU/UK/ANZ available-carb fiber note (WASM + Strict-CSP parity)', () => {
    const [wasmEnv, cspEnv] = createApps();

    // China GB 28050 kJ-only label
    const cnLabel = {
        readable: true,
        name: 'Oolong Milk Tea',
        brand: 'Suntory',
        basis: '100ml',
        servingSize: 100,
        servingUnit: 'ml',
        calories: 0,
        kilojoules: 180,
        protein: 0.8,
        carbs: 7.5,
        fats: 1.0,
        sodiumMg: 42
    };
    const wCn = plain(wasmEnv.a.run(`checkLabelReading(${json(cnLabel)})`));
    const cCn = plain(cspEnv.a.run(`checkLabelReading(${json(cnLabel)})`));
    assert.deepEqual(wCn, cCn, 'CN kJ label parity mismatch');
    assert.equal(wCn.prefill.calories, 43);
    assert.equal(wCn.prefill.servingUnit, 'ml');
    assert.deepEqual(wCn.warnings, []);

    // EU / Japan saltG -> sodiumMg (1.5 g salt * 400 = 600 mg sodium)
    const euLabel = {
        readable: true,
        name: 'Rye Sourdough Loaf',
        basis: '100g',
        servingSize: 100,
        servingUnit: 'g',
        calories: 235,
        protein: 8.2,
        carbs: 46.5,
        fats: 1.5,
        fibre: 7.2,
        saltG: 1.5
    };
    const wEu = plain(wasmEnv.a.run(`checkLabelReading(${json(euLabel)})`));
    const cEu = plain(cspEnv.a.run(`checkLabelReading(${json(euLabel)})`));
    assert.deepEqual(wEu, cEu, 'EU saltG label parity mismatch');
    assert.equal(wEu.prefill.fiber, 7.2);
    assert.equal(wEu.prefill.micros.sodium, 600);
    assert.deepEqual(wEu.warnings, []);

    // EU/UK/ANZ high-fiber available-carb edge case emits actionable explanation
    const euHiFib = {
        readable: true,
        name: 'Flax Crispbread',
        basis: '100g',
        servingSize: 100,
        servingUnit: 'g',
        calories: 380,
        protein: 20,
        carbs: 10,
        fats: 28,
        fiber: 25
    };
    const wHi = plain(wasmEnv.a.run(`checkLabelReading(${json(euHiFib)})`));
    const cHi = plain(cspEnv.a.run(`checkLabelReading(${json(euHiFib)})`));
    assert.deepEqual(wHi, cHi, 'EU high-fiber warning parity mismatch');
    assert.ok(wHi.warnings.some(w => /EU\/UK\/ANZ/i.test(w)), 'Expected EU/UK/ANZ available-carb guidance in fiber warning');
});

// ============================================================================
// 5. Global Household Portions & Countable 0.5x–4x Review Scale Pills
// ============================================================================
test('Global household portions (bowl/cup/tbsp/tsp/glass) & countable 3x/4x review pills preserve Nutella & Indian contracts', () => {
    for (const { label, a } of createApps()) {
        // Nutella OFF stays exact 3 options
        const nutella = plain(a.run(`foodFromOpenFoodFactsProduct({
            code: '3017620422003', product_name: 'Nutella', brands: 'Ferrero', serving_size: '15 g', serving_quantity: 15,
            nutriments: { 'energy-kcal_100g': 539, proteins_100g: 6.3, carbohydrates_100g: 57.5, fat_100g: 30.9 }
        })`));
        assert.equal(nutella.region, 'European');
        const nutellaOpts = plain(a.run(`buildPortionOptions(${json(nutella)})`));
        assert.deepEqual(nutellaOpts.map(o => o.id), ['serving', 'unit', 'oz'], `[${label}] Nutella portion contract broken`);

        // Global non-Indian mixed dish without "bowl" in servingLabel gets bowl (250 g) & cup (200 g)
        const paella = plain(a.run(`searchStaplesByCuisine('paella', 'European', 5)`))[0];
        assert.ok(paella, `[${label}] Expected Paella staple`);
        const paellaOpts = plain(a.run(`buildPortionOptions(${json(paella)})`));
        assert.ok(paellaOpts.some(o => o.id === 'bowl' && o.size === 250), `[${label}] Paella missing bowl (250 g)`);
        assert.ok(paellaOpts.some(o => o.id === 'cup' && o.size === 200), `[${label}] Paella missing cup (200 g)`);

        // Global condiment/spread (Kewpie Mayo from global catalog) gets tsp (5 g) (tbsp deduped since label already has 1 tbsp!)
        const kewpie = plain(a.run(`getGlobalBarcodeIndex().get('4901577000058')`));
        const kewpieOpts = plain(a.run(`buildPortionOptions(${json(kewpie)})`));
        assert.equal(kewpieOpts.some(o => o.id === 'tbsp'), false, `[${label}] Kewpie should deduplicate tbsp against '1 tbsp (14 g)'`);
        assert.ok(kewpieOpts.some(o => o.id === 'tsp' && o.size === 5), `[${label}] Kewpie should offer tsp (5 g)`);

        // Global ml drink (Pocari Sweat) gets glass (250 ml) & cup (240 ml)
        const pocari = plain(a.run(`getGlobalBarcodeIndex().get('8801097250031')`));
        const pocariOpts = plain(a.run(`buildPortionOptions(${json(pocari)})`));
        assert.ok(pocariOpts.some(o => o.id === 'glass' && o.size === 250), `[${label}] Pocari Sweat missing glass (250 ml)`);
        assert.ok(pocariOpts.some(o => o.id === 'cup' && o.size === 240), `[${label}] Pocari Sweat missing cup (240 ml)`);

        // Global countable items (Bibigo Dumplings, Quest Bar, Coca-Cola Can, Mini Babybel Wheel) get 3× and 4× scale pills
        for (const bc of ['0807176540633', '0888849010912', '0049000060898', '3073781137071']) {
            const food = plain(a.run(`getGlobalBarcodeIndex().get(${json(bc)})`));
            a.document.getElementById('review-scale-pills').children = [];
            a.run(`openFoodReview(${json(food)}, { meal: 'lunch' })`);
            const pills = a.document.getElementById('review-scale-pills').children.map(b => b.textContent);
            assert.deepEqual(pills, ['0.5×', '1×', '1.5×', '2×', '3×', '4×'], `[${label}] Expected countable 0.5x–4x pills for ${food.name}`);
        }
    }
});

// ============================================================================
// 6. Global Miss Recovery, Region Browse CTA & Auto-Region Prefill
// ============================================================================
test('Global scanner miss recovery strips international supermarket noise, offers regional browse CTA & prefills region', async () => {
    for (const { label, a } of createApps()) {
        // Japanese product in OFF without macros -> matches East Asian staple + shows East Asian browse CTA
        a.context.fetch = async url => {
            if (url.includes('openfoodfacts')) {
                return response(200, {
                    status: 1,
                    product: {
                        code: UNKNOWN_JP_EAN,
                        product_name: 'Organic Instant Miso Soup Pack',
                        brands: 'Marukome',
                        nutriments: {}
                    }
                });
            }
            return response(200, { foods: [] });
        };

        const jpRes = plain(await a.run(`lookupBarcode(${json(UNKNOWN_JP_EAN)})`));
        assert.equal(jpRes.status, 'no_nutrition');
        assert.equal(jpRes.food.region, 'East Asian');

        a.run(`scanner.lastMiss = { result: ${json(jpRes)}, code: ${json(UNKNOWN_JP_EAN)} }; renderMissPanel();`);
        const html = a.document.getElementById('scanner-result').innerHTML;
        assert.match(html, /Closest verified matches/i, `[${label}] Missing closest verified matches for Japanese miss`);
        assert.match(html, /Miso Soup/i, `[${label}] Expected Miso Soup suggestion`);
        assert.match(html, /Browse 112 East Asian foods/i, `[${label}] Expected East Asian regional browse CTA`);

        // Clicking regional browse opens Food Search filtered to East Asian
        a.run(`openRegionBrowseFromScanner('East Asian')`);
        assert.equal(a.run('activeSearchCuisineFilter'), 'East Asian', `[${label}] Region browse should activate East Asian filter`);

        // missPrefill propagates East Asian region/cuisine into Create Custom Food & persists after save
        a.run(`scanner.lastMiss = { result: ${json(jpRes)}, code: ${json(UNKNOWN_JP_EAN)} };`);
        const pf = plain(a.run('missPrefill()'));
        assert.equal(pf.region, 'East Asian');
        assert.equal(pf.cuisine, 'East Asian');
        assert.equal(pf.barcode, UNKNOWN_JP_EAN);

        // Verify browse CTAs for other regions (European, Latin American, Middle Eastern, African)
        for (const [code, expectedBtn] of [
            [UNKNOWN_FR_EAN, /Browse 348 European foods/i],
            [UNKNOWN_MX_EAN, /Browse 97 Latin &(?:amp;)? Caribbean foods/i],
            [UNKNOWN_SA_EAN, /Browse 76 Middle Eastern foods/i],
            [UNKNOWN_ZA_EAN, /Browse 76 African foods/i]
        ]) {
            a.run(`scanner.lastMiss = { result: { status: 'not_found', code: ${json(code)} }, code: ${json(code)} }; renderMissPanel();`);
            const h = a.document.getElementById('scanner-result').innerHTML;
            assert.match(h, expectedBtn, `[${label}] Expected regional browse CTA ${expectedBtn} for ${code}`);
        }
    }
});

// ============================================================================
// 7. Global Brand Offline Search, Regional Online OFF Search & Direct Global Barcode Search
// ============================================================================
test('Food Search supports offline global packaged brands, direct global barcode paste, and regional online OFF search without polluting generic counts', async () => {
    for (const { label, a } of createApps()) {
        a.document.getElementById('source-toggle-off').checked = false;
        a.document.getElementById('source-toggle-usda').checked = false;
        a.document.getElementById('source-toggle-ai').checked = false;

        const brandQueries = [
            ['shin ramyun', /Nongshim Shin Ramyun/i],
            ['buldak', /Samyang Buldak/i],
            ['pocky', /Glico Pocky/i],
            ['yakult', /Yakult/i],
            ['indomie', /Indomie Mi Goreng/i],
            ['fairlife', /Fairlife Core Power/i],
            ['quest bar', /Quest Protein Bar/i],
            ['oatly', /Oatly Oat Drink/i],
            ['kerrygold', /Kerrygold/i],
            ['weetabix', /Weetabix/i],
            ['tim tam', /Tim Tam/i],
            ['peri peri', /Nando's PERi-PERi/i],
            ['almarai', /Almarai/i],
            ['bimbo', /Bimbo Pan Blanco/i],
            ['takis', /Takis Fuego/i],
            ['ouma', /Ouma Buttermilk Rusks/i],
            ['biscoff', /Lotus Biscoff/i],
            ['coke zero', /Coca-Cola Zero Sugar/i]
        ];
        for (const [q, re] of brandQueries) {
            const res = plain(a.run(`searchLocalUnified(${json(q)})`));
            assert.ok(res.foods.length > 0, `[${label}] Expected offline hit for global brand "${q}"`);
            assert.match(res.foods[0].name, re, `[${label}] Expected "${q}" top hit to match ${re}, got "${res.foods[0].name}"`);
        }

        // Direct global barcode paste resolves offline in 0ms
        const bcRes = plain(a.run(`searchLocalUnified('4901005561106')`));
        assert.match(bcRes.foods[0].name, /Glico Pocky/i);

        // Frozen generic cuisine counts remain 100% unpolluted!
        assert.equal(plain(a.run(`searchLocalUnified('chicken', { cuisine: 'Indian', limit: 500 })`)).foods.length, 83);
        assert.equal(plain(a.run(`searchLocalUnified('rice', { cuisine: 'East Asian', limit: 500 })`)).foods.length, 20);
        assert.equal(plain(a.run(`searchLocalUnified('curry', { cuisine: 'Indian', limit: 500 })`)).foods.length, 135);

        // Regional online OFF search works under non-Indian regional cuisine chips (e.g., East Asian, European)
        a.document.getElementById('source-toggle-off').checked = true;
        const offUrls = [];
        a.context.fetch = async url => {
            offUrls.push(url);
            return response(200, {
                products: [
                    {
                        code: UNKNOWN_JP_EAN,
                        product_name: 'Calbee Jagabee Potato Sticks',
                        brands: 'Calbee',
                        serving_size: '40 g',
                        nutriments: { 'energy-kcal_100g': 560, proteins_100g: 5.5, carbohydrates_100g: 55, fat_100g: 35 }
                    }
                ]
            });
        };
        a.run(`openFoodSearchModal('snacks'); setSearchCuisineFilter('East Asian');`);
        a.document.getElementById('food-search-input').value = 'jagabee';
        await a.run('triggerMainSearch()');
        assert.ok(offUrls.some(u => u.includes('world.openfoodfacts.org/cgi/search.pl')), `[${label}] Expected online OFF search under East Asian chip`);
        const eastAsianRes = plain(a.run('lastSearchResults'));
        assert.ok(eastAsianRes.some(f => /Jagabee/i.test(f.name)), `[${label}] Expected online Japanese packaged hit under East Asian chip`);
    }
});

// ============================================================================
// 8. Global Offline Packaged & Multi-Cuisine Meal NLP (WASM + Strict-CSP Parity)
// ============================================================================
test('Offline natural-language meal parser handles global packaged brands & bottle/can/box/pack units (WASM + Strict-CSP parity)', () => {
    const meals = [
        {
            text: '1 bottle fairlife shake and 1 quest bar',
            expect: [
                { re: /Fairlife Core Power/i, size: 414 },
                { re: /Quest Protein Bar/i, size: 60 }
            ]
        },
        {
            text: '1 pack shin ramyun, 2 boiled eggs',
            expect: [
                { re: /Nongshim Shin Ramyun/i, size: 120 },
                { re: /Whole Large Egg/i, size: 100 }
            ]
        },
        {
            text: '1 packet indomie mi goreng and 1 can coke zero',
            expect: [
                { re: /Indomie Mi Goreng/i, size: 80 },
                { re: /Coca-Cola Zero Sugar/i, size: 330 }
            ]
        },
        {
            text: '1 bottle yakult, 1 box pocky',
            expect: [
                { re: /Yakult/i, size: 80 },
                { re: /Glico Pocky/i, size: 40 }
            ]
        },
        {
            text: '1 can canada dry ginger ale, 2 beef tacos',
            expect: [
                { re: /Canada Dry Ginger Ale/i, size: 355 },
                { re: /Taco/i, minSize: 100 }
            ]
        },
        {
            text: '2 tbsp nutella and 2 pancakes',
            expect: [
                { re: /Nutella/i, minSize: 25 },
                { re: /Pancakes/i, minSize: 80 }
            ]
        },
        {
            text: '1 pack wai wai noodles and 1 bottle jarritos',
            expect: [
                { re: /Wai Wai/i, size: 75 },
                { re: /Jarritos/i, size: 370 }
            ]
        },
        {
            text: '1 tbsp lee kum kee oyster sauce, 1 pack takis fuego',
            expect: [
                { re: /Lee Kum Kee/i, minSize: 15 },
                { re: /Takis/i, size: 28 }
            ]
        },
        {
            text: '2 slices ezekiel bread and 1 cup silk unsweetened almond milk',
            expect: [
                { re: /Ezekiel/i, size: 68 },
                { re: /Silk Unsweetened Almond Milk/i, size: 240 }
            ]
        }
    ];

    const [wasmEnv, cspEnv] = createApps();
    for (const m of meals) {
        const w = plain(wasmEnv.a.run(`parseNaturalMeal(${json(m.text)})`));
        const c = plain(cspEnv.a.run(`parseNaturalMeal(${json(m.text)})`));
        assert.equal(w.items.length, m.expect.length, `WASM item count mismatch for "${m.text}"`);
        assert.equal(c.items.length, m.expect.length, `Strict-CSP item count mismatch for "${m.text}"`);
        for (let i = 0; i < m.expect.length; i++) {
            const wi = w.items[i];
            const ci = c.items[i];
            assert.equal(wi.matched, true, `WASM failed to match clause ${i} of "${m.text}"`);
            assert.equal(ci.matched, true, `Strict-CSP failed to match clause ${i} of "${m.text}"`);
            assert.match(wi.food.name, m.expect[i].re, `WASM matched wrong food "${wi.food.name}" for "${m.text}"`);
            assert.equal(wi.food.name, ci.food.name, `WASM vs Strict-CSP food name mismatch for "${m.text}"`);
            if (m.expect[i].size !== undefined) {
                assert.equal(wi.food.servingSize, m.expect[i].size, `WASM portion size mismatch for ${wi.food.name}`);
                assert.equal(ci.food.servingSize, m.expect[i].size, `Strict-CSP portion size mismatch for ${ci.food.name}`);
            }
            if (m.expect[i].minSize !== undefined) {
                assert.ok(wi.food.servingSize >= m.expect[i].minSize, `Portion too small for ${wi.food.name}: ${wi.food.servingSize}`);
            }
        }
    }

    // Diacritic folding (Ülker, Tajín), Ceres, Grace, Marmite, Rooh Afza & Omnibox container unit triggers
    for (const q of ['Ülker', 'Tajín', 'Ceres', 'Grace 100% Pure Coconut Water', 'Marmite', 'Rooh Afza', 'Munchee']) {
        const hits = plain(wasmEnv.a.run(`searchBuiltinGlobalPackaged(${json(q)}, 5)`));
        assert.ok(hits.length >= 1, `Expected global packaged hit for "${q}"`);
    }
    for (const phrase of ['fairlife 1 bottle', 'pack of shin ramyun', 'bottle of yakult', '2 boxes pocky', 'can of jarritos']) {
        assert.equal(wasmEnv.a.run(`shouldTreatAsNaturalMeal(${json(phrase)})`), true, `Omnibox should treat "${phrase}" as natural meal`);
    }
});

// ============================================================================
// 9. Global Multi-Dish Photo AI & International Label Prompt Standards
// ============================================================================
test('Gemini global prompts enforce EU/UK/ANZ available carbs, CN kJ, JP salt & multi-dish global meal splitting', async () => {
    for (const { label, a } of createApps()) {
        a.run("localStorage.setItem(GEMINI_KEY_STORAGE, 'test-global-key')");
        const capturedPrompts = [];
        a.context.fetch = async (_url, opts) => {
            const body = JSON.parse(opts.body);
            capturedPrompts.push(body.contents[0].parts[0].text);
            if (capturedPrompts.length === 1) {
                return response(200, {
                    candidates: [{
                        content: {
                            parts: [{
                                text: JSON.stringify({
                                    readable: true, name: 'Weetabix', brand: 'Weetabix',
                                    basis: 'serving', servingSize: 38, servingUnit: 'g', servingLabel: '2 biscuits (38 g)',
                                    calories: 136, protein: 4.5, carbs: 29.8, fats: 0.8, fiber: 3.8, sodiumMg: 100
                                })
                            }]
                        }
                    }]
                });
            }
            return response(200, {
                candidates: [{
                    content: {
                        parts: [{
                            text: JSON.stringify([
                                { name: 'Salmon Nigiri, 4 pcs', calories: 195, protein: 11.3, carbs: 28.6, fats: 3.7, servingSize: 120, servingUnit: 'g' },
                                { name: 'Miso Soup, 1 bowl', calories: 62, protein: 4.6, carbs: 6.2, fats: 2.2, servingSize: 240, servingUnit: 'ml' },
                                { name: 'Edamame, 1 cup', calories: 122, protein: 11.9, carbs: 8.9, fats: 5.2, servingSize: 100, servingUnit: 'g' }
                            ])
                        }]
                    }
                }]
            });
        };

        await a.run(`queryGeminiNutritionLabel([{ base64: 'AA==', mimeType: 'image/jpeg' }])`);
        assert.match(capturedPrompts[0], /EU.*UK.*AUSTRALIA/i, `[${label}] Label prompt must cover EU/UK/ANZ available carbs`);
        assert.match(capturedPrompts[0], /GB 28050|kJ/i, `[${label}] Label prompt must cover China GB 28050 kJ`);
        assert.match(capturedPrompts[0], /食塩相当量|400/i, `[${label}] Label prompt must cover Japan/EU salt-to-sodium`);
        assert.match(capturedPrompts[0], /% DV|% VQ|NRV%|% RDA/i, `[${label}] Label prompt must warn against % columns`);

        const items = plain(await a.run(`queryGeminiVisionItems('AA==', 'image/jpeg', 'Japanese bento lunch')`));
        assert.equal(items.length, 3, `[${label}] Expected 3 separate Japanese bento items`);
        assert.match(capturedPrompts[1], /bento|banchan|mezze|taco|thali/i, `[${label}] Vision prompt must cover global multi-dish plates`);
        assert.match(capturedPrompts[1], /473 ml|740 ml|net volume/i, `[${label}] Vision prompt must read exact printed can/bottle volumes`);
    }
});

// ============================================================================
// 10. v3.73.0: Busch & Canadian/US Beer Offline Barcodes, Search & Miss Recovery
// ============================================================================
test('v3.73.0: Busch Ice, Busch Lager, Busch Light & major Canadian/US beer barcodes resolve offline in 0ms with verified macros and beer icon', async () => {
    const beerProbes = [
        { code: '062067376191', nameRe: /Busch Ice 6\.0 Beer \(473 ml Can\)/i, qty: 473, minKcal: 220, maxKcal: 235 },
        { code: '062067377631', nameRe: /Busch Ice 6\.0 Beer \(740 ml Can\)/i, qty: 740, minKcal: 345, maxKcal: 365 },
        { code: '018200005732', nameRe: /Busch Ice 6\.0 Beer \(355 ml Can\)/i, qty: 355, minKcal: 165, maxKcal: 175 },
        { code: '062067317354', nameRe: /Busch Ice 5\.5 Beer \(473 ml Can\)/i, qty: 473, minKcal: 200, maxKcal: 215 },
        { code: '062067318351', nameRe: /Busch Lager Beer \(473 ml Can\)/i, qty: 473, minKcal: 170, maxKcal: 185 },
        { code: '062067508356', nameRe: /Busch Light Beer \(473 ml Can\)/i, qty: 473, minKcal: 120, maxKcal: 135 },
        { code: '062067335358', nameRe: /Budweiser Lager Beer \(473 ml Can\)/i, qty: 473, minKcal: 185, maxKcal: 205 },
        { code: '062067381621', nameRe: /Budweiser Zero/i, qty: 355, minKcal: 45, maxKcal: 55 },
        { code: '062067567353', nameRe: /Bud Light Beer \(473 ml Can\)/i, qty: 473, minKcal: 140, maxKcal: 155 },
        { code: '062067351358', nameRe: /Labatt Blue Lager Beer \(473 ml Can\)/i, qty: 473, minKcal: 190, maxKcal: 210 },
        { code: '062067547355', nameRe: /Michelob Ultra Light Beer \(473 ml Can\)/i, qty: 473, minKcal: 112, maxKcal: 125 },
        { code: '062067382338', nameRe: /Corona Extra Lager Beer \(473 ml Can\)/i, qty: 473, minKcal: 190, maxKcal: 210 },
        { code: '062067382178', nameRe: /Stella Artois Lager Beer \(473 ml Can\)/i, qty: 473, minKcal: 195, maxKcal: 215 },
        { code: '056327183414', nameRe: /Coors Light Beer \(473 ml Can\)/i, qty: 473, minKcal: 130, maxKcal: 145 },
        { code: '056327072558', nameRe: /Molson Canadian Lager Beer/i, qty: 355, minKcal: 140, maxKcal: 155 }
    ];

    for (const { label, a } of createApps()) {
        a.context.fetch = async url => {
            throw new Error(`[${label}] Unexpected network call for offline beer lookup: ${url}`);
        };

        for (const p of beerProbes) {
            const res = plain(await a.run(`lookupBarcode(${json(p.code)})`));
            assert.equal(res.status, 'found', `[${label}] Barcode ${p.code} should resolve offline`);
            assert.equal(res.source, 'global_catalog', `[${label}] Barcode ${p.code} source should be global_catalog`);
            assert.match(res.food.name, p.nameRe, `[${label}] Barcode ${p.code} unexpected name: ${res.food.name}`);
            assert.equal(res.food.servingUnit, 'ml', `[${label}] Beer ${p.code} must use ml unit`);
            assert.equal(res.food.servingQuantity, p.qty, `[${label}] Beer ${p.code} servingQuantity mismatch`);
            const def = plain(a.run(`defaultPortionFood(${json(res.food)})`));
            assert.ok(
                def.calories >= p.minKcal && def.calories <= p.maxKcal,
                `[${label}] ${res.food.name} default serving kcal=${def.calories} out of [${p.minKcal}..${p.maxKcal}]`
            );
            const ico = a.run(`foodIconHtml(${json(res.food)}, 'sm')`);
            assert.match(ico, /data-food-glyph="beer"/, `[${label}] ${res.food.name} must show beer icon`);
        }

        // Offline search works for exact "busch ice", "busch light", and common phonetic typo "bush beer"
        for (const q of ['busch', 'busch ice', 'busch light', 'bush beer', 'bush ice', 'coors light', 'molson canadian']) {
            const hits = plain(a.run(`searchBuiltinGlobalPackaged(${json(q)}, 10)`));
            assert.ok(hits.length >= 1, `[${label}] Offline search for "${q}" must return verified beer hits`);
        }

        // Unlisted Busch barcode returning no_nutrition from OFF surfaces verified Busch matches in miss panel
        const missHits = plain(
            a.run(`findClosestMatchesForMiss({
                status: 'no_nutrition',
                code: '0062067999999',
                food: { name: 'Busch Ice Special Edition', brand: 'Busch', hasName: true, region: 'North American & Oceanian' }
            }, '0062067999999')`)
        );
        assert.ok(missHits.length >= 1 && /Busch Ice/i.test(missHits[0].name), `[${label}] Miss fallback must recover Busch Ice when OFF lacks nutrition`);
    }
});

