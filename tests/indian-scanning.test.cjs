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

// Compute a valid unknown GS1 India EAN-13 guaranteed not to be in the 77 built-in SKUs
function makeValidIndianEan13(body12) {
    let sum = 0;
    for (let i = 0; i < 12; i++) {
        sum += Number(body12[i]) * (i % 2 === 0 ? 1 : 3);
    }
    const check = (10 - (sum % 10)) % 10;
    return body12 + String(check);
}

const UNKNOWN_INDIAN_EAN = makeValidIndianEan13('890999912345'); // 890999912345x

// ============================================================================
// 1. All 321 Verified Offline Indian, Kerala & Diaspora Barcodes (WASM + Strict-CSP)
// ============================================================================
test('Indian catalog: all 321 built-in Indian, Kerala & diaspora barcodes are GTIN-13 valid and resolve offline in 0ms', async () => {
    for (const { label, a } of createApps()) {
        // Hard-fail if any network fetch is attempted during offline resolution
        a.context.fetch = async url => {
            throw new Error(`[${label}] Unexpected network call during offline lookup: ${url}`);
        };

        const codes = plain(a.run('Array.from(getIndianBarcodeIndex().keys())'));
        assert.equal(codes.length, 321, `[${label}] Expected exactly 321 built-in barcodes, got ${codes.length}`);
        assert.equal(new Set(codes).size, 321, `[${label}] Duplicate barcode detected in Indian catalog`);

        const gs1IndiaCount = codes.filter(c => c.startsWith('890')).length;
        const diasporaCount = codes.filter(c => !c.startsWith('890')).length;
        assert.equal(gs1IndiaCount, 297, `[${label}] Expected 297 GS1 India 890 barcodes`);
        assert.equal(diasporaCount, 24, `[${label}] Expected 24 diaspora Indian/Kerala grocery barcodes`);

        for (const code of codes) {
            assert.equal(code.length, 13, `[${label}] Expected 13-digit EAN-13 for ${code}`);
            assert.equal(a.run(`isValidGtin(${json(code)})`), true, `[${label}] Invalid GTIN-13 check digit: ${code}`);
            assert.equal(
                a.run(`isIndianBarcode(${json(code)})`),
                code.startsWith('890'),
                `[${label}] isIndianBarcode mismatch for ${code}`
            );
            assert.equal(
                a.run(`isLikelyFssaiLicense(${json(code)})`),
                false,
                `[${label}] Valid barcode ${code} must not trip FSSAI guard`
            );

            const res = plain(await a.run(`lookupBarcode(${json(code)})`));
            assert.equal(res.status, 'found', `[${label}] Offline lookup failed for ${code}`);
            assert.equal(res.source, 'indian_catalog', `[${label}] Expected indian_catalog source for ${code}`);
            assert.equal(res.food.region, 'Indian', `[${label}] Missing region='Indian' for ${code}`);
            assert.equal(res.food.cuisine, 'Indian', `[${label}] Missing cuisine='Indian' for ${code}`);
            assert.equal(res.food.barcode, code, `[${label}] Barcode echo mismatch for ${code}`);
            assert.ok(res.food.calories > 0 && res.food.calories <= 920, `[${label}] Implausible kcal for ${code}: ${res.food.calories}`);
            assert.ok(res.food.servingQuantity > 0, `[${label}] Missing servingQuantity for ${code}`);
            assert.ok(res.food.servingLabel && res.food.servingLabel.length >= 3, `[${label}] Missing servingLabel for ${code}`);

            const opts = plain(a.run(`buildPortionOptions(${json(res.food)})`));
            assert.ok(opts.length >= 2, `[${label}] Expected >= 2 portion options for ${code}`);
        }

        // GTIN-14 0890 carton barcode resolves to Maggi offline
        const gtin14Res = plain(await a.run("lookupBarcode('08901058000290')"));
        assert.equal(gtin14Res.status, 'found', `[${label}] 14-digit 0890 GTIN-14 carton failed`);
        assert.match(gtin14Res.food.name, /Maggi/i);

        // 12-digit North American UPC-A resolves to Brar's Malai Paneer offline
        const upc12Res = plain(await a.run("lookupBarcode('182757000516')"));
        assert.equal(upc12Res.status, 'found', `[${label}] 12-digit UPC-A diaspora lookup failed`);
        assert.equal(upc12Res.source, 'indian_catalog');
        assert.match(upc12Res.food.name, /Brar's Malai Paneer/i);

        // User custom override always beats built-in Indian catalog
        a.run(`appState.customPacks = [{
            id: 'custom_maggi',
            name: 'My Special Maggi',
            brand: 'Custom',
            barcode: '8901058000290',
            calories: 400, protein: 10, carbs: 60, fats: 14,
            servingSize: 100, servingUnit: 'g'
        }]`);
        const overrideRes = plain(await a.run("lookupBarcode('8901058000290')"));
        assert.equal(overrideRes.status, 'found');
        assert.equal(overrideRes.source, 'custom', `[${label}] Custom pack must override built-in Indian catalog`);
        assert.equal(overrideRes.food.name, 'My Special Maggi');
    }
});

// ============================================================================
// 2. 14-Digit FSSAI License Number Guard (WASM + Strict-CSP Parity)
// ============================================================================
test('FSSAI license guard distinguishes 14-digit FSSAI Lic. No. from valid barcodes in scanner & search', async () => {
    for (const { label, a } of createApps()) {
        // Real FSSAI license patterns (Central 100..., Maharashtra 115..., UP reg 227...)
        for (const fssai of ['10012011000168', '11521011000452', '22723446000123', '10014022002916']) {
            assert.equal(
                a.run(`isLikelyFssaiLicense(${json(fssai)})`),
                true,
                `[${label}] Expected FSSAI detection for ${fssai}`
            );
            assert.equal(
                a.run(`isIndianBarcode(${json(fssai)})`),
                false,
                `[${label}] FSSAI number ${fssai} must not be classified as Indian barcode`
            );
        }
        // Valid 13-digit Indian EAN-13 & 14-digit GTIN-14 must NOT trigger FSSAI guard
        for (const validCode of ['8901058000290', '08901058000290', '0036000291452']) {
            assert.equal(
                a.run(`isLikelyFssaiLicense(${json(validCode)})`),
                false,
                `[${label}] Valid barcode ${validCode} must not trip FSSAI guard`
            );
        }

        // Manual barcode entry blocks FSSAI number with zero network calls
        let fetches = 0;
        a.context.fetch = async () => {
            fetches++;
            return response(200, {});
        };
        a.document.getElementById('manual-barcode-input').value = '10012011000168';
        await a.run('processManualBarcodeSearch()');
        assert.equal(fetches, 0, `[${label}] FSSAI number in manual barcode entry must not hit network`);
        assert.match(
            a.document.getElementById('scanner-status-text').innerText + ' ' + a.document.getElementById('scanner-hint').innerText,
            /FSSAI|13-digit|890/i,
            `[${label}] Expected FSSAI guidance in scanner status`
        );

        // Direct Food Search bar with 14-digit FSSAI number shows guidance & makes 0 fetches
        a.run('openFoodSearchModal("lunch")');
        a.document.getElementById('food-search-input').value = '10012011000168';
        await a.run('triggerMainSearch()');
        assert.equal(fetches, 0, `[${label}] FSSAI number in search bar must not hit network`);
        const dbg = a.document.getElementById('smart-search-debug');
        assert.equal(dbg.classList.contains('hidden'), false, `[${label}] Expected visible FSSAI hint in #smart-search-debug`);
        assert.match(dbg.innerHTML, /FSSAI/i);
    }
});

// ============================================================================
// 3. Empirically-Grounded Indian Open Food Facts Parser (WASM + Strict-CSP Parity)
// ============================================================================
test('OFF India parser handles missing kcal (Atwater), kJ-only, serving-only, string weights, shouting names & India auto-tagging', () => {
    const payloads = [
        // Real Pintola defect: full P/C/F macros but zero energy-kcal_100g
        {
            label: 'Pintola missing energy -> Atwater derivation',
            code: '8908010900087',
            product: {
                product_name: 'PINTOLA ORGANIC PEANUT BUTTER',
                brands: 'PINTOLA',
                serving_size: '2 tbsp (32g)',
                nutriments: { proteins_100g: 30, carbohydrates_100g: 18, fat_100g: 49, fiber_100g: 9 }
            },
            check(f, tag) {
                assert.equal(f.missingNutrition, false, `[${tag}] Pintola must NOT be missingNutrition`);
                assert.equal(f.calories, 633, `[${tag}] Expected Atwater 4*30+4*18+9*49=633 kcal`);
                assert.equal(f.name, 'Pintola Organic Peanut Butter', `[${tag}] Expected title-cased shouting name`);
                assert.equal(f.servingQuantity, 32, `[${tag}] Expected 32g parsed from serving_size`);
                assert.equal(f.region, 'Indian', `[${tag}] Expected auto-tagged Indian region`);
                assert.equal(f.cuisine, 'Indian');
                assert.match(f.sourceUrl, /^https:\/\/in\.openfoodfacts\.org\/product\/8908010900087$/);
            }
        },
        // kJ-only FSSAI label
        {
            label: 'kJ-only Indian snack',
            code: UNKNOWN_INDIAN_EAN,
            product: {
                product_name: 'Masala Khakhra',
                brands: 'Haldiram',
                quantity: '45gm',
                nutriments: { 'energy-kj_100g': 1883, proteins_100g: 11, carbohydrates_100g: 62, fat_100g: 17 }
            },
            check(f, tag) {
                assert.equal(f.missingNutrition, false, `[${tag}] kJ-only product must parse`);
                assert.equal(f.calories, 450, `[${tag}] Expected 1883/4.184 = 450 kcal`);
                assert.equal(f.servingQuantity, 45, `[${tag}] Expected single-serve quantity 45gm parsed`);
                assert.equal(f.region, 'Indian');
            }
        },
        // Serving-only Indian pack with ml serving_size
        {
            label: 'Serving-only Indian beverage',
            code: UNKNOWN_INDIAN_EAN,
            product: {
                product_name: 'Badam Flavoured Milk',
                brands: 'Amul',
                serving_size: '1 portion (180 ml)',
                nutriments: {
                    'energy-kcal_serving': 144,
                    proteins_serving: 5.4,
                    carbohydrates_serving: 18,
                    fat_serving: 5.4
                }
            },
            check(f, tag) {
                assert.equal(f.missingNutrition, false, `[${tag}] Serving-only product must scale to per-100ml`);
                assert.equal(f.calories, 80, `[${tag}] Expected 144/180*100 = 80 kcal/100ml`);
                assert.equal(f.protein, 3, `[${tag}] Expected 5.4/180*100 = 3g protein/100ml`);
                assert.equal(f.servingUnit, 'ml');
                assert.equal(f.servingQuantity, 180);
            }
        },
        // Hindi fallback name + countries_tags India without 890 prefix
        {
            label: 'Hindi name fallback + countries_tags',
            code: '012345678905',
            product: {
                product_name: '',
                product_name_hi: 'Besan Ladoo',
                countries_tags: ['en:india'],
                nutriments: { 'energy-kcal_100g': 480, proteins_100g: 10, carbohydrates_100g: 56, fat_100g: 24 }
            },
            check(f, tag) {
                assert.equal(f.name, 'Besan Ladoo', `[${tag}] Expected product_name_hi fallback`);
                assert.equal(f.region, 'Indian', `[${tag}] Expected Indian region from countries_tags`);
                assert.match(f.sourceUrl, /^https:\/\/in\.openfoodfacts\.org\/product\//);
            }
        }
    ];

    const [wasmEnv, cspEnv] = createApps();
    for (const tc of payloads) {
        const w = plain(wasmEnv.a.run(`foodFromOpenFoodFactsProduct(${json(tc.product)}, ${json(tc.code)})`));
        const c = plain(cspEnv.a.run(`foodFromOpenFoodFactsProduct(${json(tc.product)}, ${json(tc.code)})`));
        tc.check(w, `WASM:${tc.label}`);
        tc.check(c, `Strict-CSP:${tc.label}`);
        // Field-by-field parity between Rust WASM and Strict-CSP JS fallback
        for (const key of ['name', 'calories', 'protein', 'carbs', 'fats', 'servingUnit', 'servingQuantity', 'region', 'cuisine', 'sourceUrl', 'missingNutrition']) {
            assert.deepEqual(c[key], w[key], `WASM vs Strict-CSP mismatch on ${tc.label}.${key}`);
        }
    }
});

// ============================================================================
// 4. Indian-First lookupBarcode() Routing & Smart Miss Recovery
// ============================================================================
test('lookupBarcode routes unknown 890 codes to in.openfoodfacts.org first with world fallback, and renders Indian miss suggestions', async () => {
    for (const { label, a } of createApps()) {
        const urls = [];
        a.context.fetch = async url => {
            urls.push(url);
            if (url.includes('in.openfoodfacts.org')) {
                return response(503, {});
            }
            if (url.includes('world.openfoodfacts.org')) {
                return response(200, {
                    status: 1,
                    product: {
                        product_name: 'Ching Secret Schezwan Noodles',
                        brands: "Ching's Secret",
                        serving_size: '1 pack (60 g)',
                        nutriments: { 'energy-kcal_100g': 435, proteins_100g: 9, carbohydrates_100g: 64, fat_100g: 16 }
                    }
                });
            }
            return response(404, {});
        };

        const res = plain(await a.run(`lookupBarcode(${json(UNKNOWN_INDIAN_EAN)})`));
        assert.equal(res.status, 'found', `[${label}] Expected fallback find for unknown Indian barcode`);
        assert.match(urls[0], /^https:\/\/in\.openfoodfacts\.org\/api\/v2\/product\//, `[${label}] 890 barcode must try in.openfoodfacts.org first`);
        assert.match(urls[1], /^https:\/\/world\.openfoodfacts\.org\/api\/v2\/product\//, `[${label}] Must fallback to world.openfoodfacts.org on 503`);
        assert.equal(res.food.region, 'Indian');
        assert.equal(res.food.servingQuantity, 60);

        // Non-Indian UPC-A skips in.openfoodfacts.org entirely
        const usUrls = [];
        a.context.fetch = async url => {
            usUrls.push(url);
            return response(200, { status: 0 });
        };
        await a.run("lookupBarcode('036000291452')");
        assert.equal(
            usUrls.some(u => u.includes('in.openfoodfacts.org')),
            false,
            `[${label}] Non-Indian barcode must not hit in.openfoodfacts.org`
        );

        // Smart Miss Recovery: OFF no_nutrition on "Tata Sampann Unpolished Moong Dal"
        const missResult = {
            status: 'no_nutrition',
            code: UNKNOWN_INDIAN_EAN,
            food: {
                name: 'Tata Sampann Unpolished Moong Dal',
                brand: 'Tata Sampann',
                hasName: true,
                missingNutrition: true,
                region: 'Indian'
            }
        };
        // No Gemini key: Type it in is promoted to btn-primary, AI label scan is btn-soft
        a.run(`safeStorageRemove('macroflow_gemini_key'); showOverlay('modal-scanner'); scanner.lastMiss = { result: ${json(missResult)}, code: ${json(UNKNOWN_INDIAN_EAN)} }; renderMissPanel();`);
        const suggestions = plain(a.run('scannerMissSuggestions'));
        assert.ok(suggestions.length >= 1, `[${label}] Expected >= 1 Indian miss suggestion`);
        assert.match(suggestions[0].name, /Moong Dal/i, `[${label}] Expected Moong Dal as #1 stripped suggestion, got ${suggestions[0].name}`);
        const noKeyHtml = a.document.getElementById('scanner-result').innerHTML;
        assert.match(noKeyHtml, /scan-suggestions/, `[${label}] Expected .scan-suggestions panel in miss UI`);
        assert.match(noKeyHtml, /P 7\.\dg/, `[${label}] Miss suggestion must show portion-scaled protein (~7.2g for 30g), not per-100g protein`);
        assert.match(noKeyHtml, /Browse 866 Indian foods/i, `[${label}] Expected Indian browse CTA on Indian barcode miss`);
        assert.match(noKeyHtml, /btn-primary[^>]*onclick="createFoodFromScan\(\)"/i, `[${label}] Without Gemini key, Type it in should be primary CTA`);
        assert.match(noKeyHtml, /btn-soft[^>]*onclick="startLabelCapture\(\)"/i, `[${label}] Without Gemini key, AI label scan should be secondary btn-soft`);
        const prefill = plain(a.run('missPrefill()'));
        assert.equal(prefill.region, 'Indian', `[${label}] missPrefill must carry region='Indian' for Indian barcode miss`);
        assert.equal(prefill.cuisine, 'Indian');

        // With Gemini key: AI label scan is promoted to btn-primary
        a.run("localStorage.setItem('macroflow_gemini_key', 'test-key'); renderMissPanel();");
        const withKeyHtml = a.document.getElementById('scanner-result').innerHTML;
        assert.match(withKeyHtml, /btn-primary[^>]*onclick="startLabelCapture\(\)"/i, `[${label}] With Gemini key, AI label scan should be primary CTA`);

        // 1-tap suggestion pick opens Food Review
        a.run('pickScannerSuggestion(0)');
        assert.equal(a.run("isOverlayOpen('modal-food-review')"), true, `[${label}] pickScannerSuggestion(0) must open Food Review`);
        assert.match(a.document.getElementById('review-name').innerText, /Moong Dal/i);

        // openIndianBrowseFromScanner switches directly to Indian filter (866 foods)
        a.run("showOverlay('modal-scanner'); openIndianBrowseFromScanner();");
        assert.equal(a.run('activeSearchCuisineFilter'), 'Indian');
        assert.equal(a.run('lastSearchResults.length'), 866);

        // Direct label scan mode & meal photo handoff from scanner modal
        a.run("localStorage.setItem('macroflow_gemini_key', 'test-key'); showOverlay('modal-scanner'); startDirectLabelScan();");
        assert.match(a.document.getElementById('scanner-result').innerHTML, /label-read-btn/i);
    }
});

// ============================================================================
// 5. FSSAI Nutrition Label Checker (WASM + Strict-CSP Parity)
// ============================================================================
test('checkLabelReading supports FSSAI energyKj & British/Indian macro aliases with WASM/Strict-CSP parity', () => {
    const [wasmEnv, cspEnv] = createApps();
    const cases = [
        { energyKj: 1786, protein: 8, carbohydrates: 63.5, totalFat: 15.7, dietaryFibre: 3.6, totalSugars: 1.2 },
        // Deliberately mismatched energy vs macros (classic % RDA trap)
        { calories: 15, protein: 24, carbs: 60, fats: 10 },
        // Valid label with zero warnings
        { calories: 314, protein: 20, carbs: 4.5, fats: 25 }
    ];
    for (const input of cases) {
        const w = plain(wasmEnv.a.run(`checkLabelReading(${json(input)})`));
        const c = plain(cspEnv.a.run(`checkLabelReading(${json(input)})`));
        assert.deepEqual(c, w, `WASM vs Strict-CSP checkLabelReading mismatch for ${json(input)}`);
    }
    const rdaWarn = plain(wasmEnv.a.run(`checkLabelReading(${json(cases[1])})`));
    assert.ok(rdaWarn.warnings.length > 0, 'Expected warning on % RDA / mismatched calories');
    const cleanOk = plain(wasmEnv.a.run(`checkLabelReading(${json(cases[2])})`));
    assert.equal(cleanOk.warnings.length, 0, 'Expected zero warnings on valid Amul Paneer macros');
});

// ============================================================================
// 6. Indian Household Portions & Dynamic Countable 3x/4x Scale Pills
// ============================================================================
test('Indian household portion options (katori/bowl/tbsp/tsp/glass/cup) & countable 3x/4x review pills preserve Nutella contract', () => {
    for (const { label, a } of createApps()) {
        a.run('setupLocalStaples()');
        // Non-Indian Nutella stays exact 3 options
        const nutella = {
            name: 'Nutella',
            calories: 539, protein: 6.3, carbs: 57.5, fats: 30.9,
            servingSize: 100, servingUnit: 'g', servingQuantity: 15, servingLabel: '1 tbsp (15g)'
        };
        const nutellaOpts = plain(a.run(`buildPortionOptions(${json(nutella)})`));
        assert.deepEqual(nutellaOpts.map(o => o.id), ['serving', 'unit', 'oz'], `[${label}] Nutella portion contract broken`);

        // Butter Chicken defaults to 1 bowl -> adds katori (deduplicating bowl), never tbsp/tsp
        const butterChicken = plain(a.run("localFoodDatabase.find(f => /Butter Chicken/i.test(f.name))"));
        const bcOpts = plain(a.run(`buildPortionOptions(${json(butterChicken)})`));
        assert.ok(bcOpts.some(o => o.id === 'katori'), `[${label}] Butter Chicken missing katori option`);
        assert.equal(bcOpts.some(o => o.id === 'tbsp'), false, `[${label}] Butter Chicken must NOT get tbsp option`);

        // Dal Tadka & Paneer Butter Masala default to 1 katori -> add bowl (deduplicating katori), never tbsp/tsp
        const dalTadka = plain(a.run("localFoodDatabase.find(f => /Dal Tadka/i.test(f.name))"));
        const dtOpts = plain(a.run(`buildPortionOptions(${json(dalTadka)})`));
        assert.ok(dtOpts.some(o => o.id === 'bowl'), `[${label}] Dal Tadka missing bowl option`);
        const pbm = plain(a.run("localFoodDatabase.find(f => /Paneer Butter Masala/i.test(f.name))"));
        const pbmOpts = plain(a.run(`buildPortionOptions(${json(pbm)})`));
        assert.ok(pbmOpts.some(o => o.id === 'bowl'), `[${label}] Paneer Butter Masala missing bowl option`);
        assert.equal(pbmOpts.some(o => o.id === 'tbsp'), false, `[${label}] Paneer Butter Masala must NOT get tbsp option`);

        // Packaged Indian curry without katori/bowl in servingLabel gets BOTH katori & bowl
        const mtrCurry = {
            name: 'MTR Dal Makhani',
            region: 'Indian',
            cuisine: 'Indian',
            type: 'Curry',
            calories: 145, protein: 5.5, carbs: 16, fats: 6.5,
            servingSize: 100, servingUnit: 'g', servingQuantity: 150, servingLabel: '1/2 pack (150 g)'
        };
        const mtrOpts = plain(a.run(`buildPortionOptions(${json(mtrCurry)})`));
        assert.ok(mtrOpts.some(o => o.id === 'katori'), `[${label}] Packaged Indian curry missing katori option`);
        assert.ok(mtrOpts.some(o => o.id === 'bowl'), `[${label}] Packaged Indian curry missing bowl option`);

        // Indian spreads/fats: Amul Butter defaults to 1 tbsp -> adds tsp; Desi Ghee defaults to 1 tsp -> adds tbsp
        const amulButter = plain(a.run("lookupBuiltinIndianBarcode(['8901262010320'])"));
        const abOpts = plain(a.run(`buildPortionOptions(${json(amulButter)})`));
        assert.match(abOpts[0].label, /tbsp/i, `[${label}] Amul Butter default serving should be tbsp`);
        assert.ok(abOpts.some(o => o.id === 'tsp'), `[${label}] Amul Butter missing tsp option`);

        const desiGhee = plain(a.run("lookupBuiltinIndianBarcode(['8904132973718'])"));
        const gheeOpts = plain(a.run(`buildPortionOptions(${json(desiGhee)})`));
        assert.match(gheeOpts[0].label, /tsp/i, `[${label}] Desi Ghee default serving should be tsp`);
        assert.ok(gheeOpts.some(o => o.id === 'tbsp'), `[${label}] Desi Ghee missing tbsp option`);

        // Indian milk/drinks get glass (200 ml) & cup (150 ml)
        const amulMilk = plain(a.run("lookupBuiltinIndianBarcode(['8901262153577'])"));
        const milkOpts = plain(a.run(`buildPortionOptions(${json(amulMilk)})`));
        assert.ok(milkOpts.some(o => o.id === 'glass'), `[${label}] Amul Milk missing glass (200 ml) option`);
        assert.ok(milkOpts.some(o => o.id === 'cup'), `[${label}] Amul Milk missing cup (150 ml) option`);

        // Countable 3x / 4x pills in Food Review for Maggi (1 packet) & Dal Tadka (katori), 4 pills for metric grams
        const maggi = plain(a.run("lookupBuiltinIndianBarcode(['8901058000290'])"));
        a.run(`openFoodReview(${json(maggi)}, { meal: 'snacks' })`);
        const maggiPills = a.document.getElementById('review-scale-pills').children.map(b => b.textContent);
        assert.deepEqual(maggiPills, ['0.5×', '1×', '1.5×', '2×', '3×', '4×'], `[${label}] Maggi packet should offer 3×/4× pills`);

        // Switch Maggi to raw 'g' option -> returns to clean 4 pills
        a.document.getElementById('review-scale-pills').children.length = 0;
        a.document.getElementById('review-unit').value = 'unit';
        a.run('onReviewUnitChange()');
        const gramPills = a.document.getElementById('review-scale-pills').children.map(b => b.textContent);
        assert.deepEqual(gramPills, ['0.5×', '1×', '1.5×', '2×'], `[${label}] Raw gram mode should keep 4 scale pills`);

        // Switching Butter Chicken to katori offers 6 pills (0.5×..4×)
        a.document.getElementById('review-scale-pills').children.length = 0;
        a.run(`openFoodReview(${json(butterChicken)}, { meal: 'dinner' })`);
        a.document.getElementById('review-scale-pills').children.length = 0;
        a.document.getElementById('review-unit').value = 'katori';
        a.run('onReviewUnitChange()');
        const katoriPills = a.document.getElementById('review-scale-pills').children.map(b => b.textContent);
        assert.deepEqual(katoriPills, ['0.5×', '1×', '1.5×', '2×', '3×', '4×'], `[${label}] katori mode should offer 3×/4× pills`);
    }
});

// ============================================================================
// 7. Offline Indian Brand Search, Online India OFF Search & Direct Barcode Search
// ============================================================================
test('Food Search supports offline Indian packaged brands, direct barcode search, and online in.openfoodfacts.org India search', async () => {
    for (const { label, a } of createApps()) {
        a.run('openFoodSearchModal("lunch")');
        a.document.getElementById('source-toggle-off').checked = false;
        a.document.getElementById('source-toggle-usda').checked = false;
        a.document.getElementById('source-toggle-ai').checked = false;

        // Every major Indian & diaspora packaged brand matches offline in 0ms
        const brandProbes = [
            ['maggi', /Maggi/i],
            ['amul', /Amul/i],
            ['parle-g', /Parle-G/i],
            ['pintola', /Pintola/i],
            ['haldiram', /Haldiram/i],
            ['yogabar', /Yogabar/i],
            ['saffola', /Saffola/i],
            ['muscleblaze', /MuscleBlaze/i],
            ['id fresh', /iD Fresh/i],
            ['mtr', /MTR/i],
            ['bournvita', /Bournvita/i],
            ['horlicks', /Horlicks/i],
            ['kurkure', /Kurkure/i],
            ['aashirvaad', /Aashirvaad/i],
            ['tata sampann', /Tata Sampann/i],
            ['epigamia', /Epigamia/i],
            ['dabur', /Dabur/i],
            ['kissan', /Kissan/i],
            ['too yumm', /Too Yumm/i],
            ['nutrela', /Nutrela/i],
            ['ritebite', /RiteBite Max Protein Bar/i],
            ['alpino', /Alpino Natural Peanut Butter/i],
            ['my fitness', /MyFitness/i],
            ['yippee', /YiPPee/i],
            ['chings', /Ching's Secret/i],
            ['fortune basmati', /Fortune Everyday Basmati/i],
            ['bikaji', /Bikaji/i],
            ['mad angles', /Mad Angles/i],
            ['tedhe medhe', /Tedhe Medhe/i],
            ['frooti', /Frooti/i],
            ['paper boat', /Paper Boat/i],
            ['patanjali ghee', /Patanjali Cow Ghee/i],
            ['dark fantasy', /Dark Fantasy Choco Fills/i],
            ['brars', /Brar's Malai Paneer/i],
            ['brar paneer', /Brar's Malai Paneer/i],
            ['nanak', /Nanak Gulab Jamun/i],
            ['deep indian', /Deep Indian Kitchen/i],
            ['pataks', /Patak's Tikka Masala/i],
            ['swad naan', /Swad Naan Bread/i],
            ['182757000516', /Brar's Malai Paneer/i],
            ['8901058000290', /Maggi/i]
        ];
        for (const [q, re] of brandProbes) {
            a.document.getElementById('food-search-input').value = q;
            await a.run('triggerMainSearch()');
            const results = plain(a.run('lastSearchResults'));
            assert.ok(results.length >= 1, `[${label}] Zero offline results for Indian query "${q}"`);
            assert.ok(results.some(r => re.test(r.name)), `[${label}] Expected match ${re} for "${q}", got ${results.map(r => r.name).join(', ')}`);
        }

        // Online India OFF search when Indian cuisine chip is active
        a.document.getElementById('source-toggle-off').checked = true;
        const offUrls = [];
        a.context.fetch = async url => {
            offUrls.push(url);
            return response(200, {
                products: [
                    {
                        code: UNKNOWN_INDIAN_EAN,
                        product_name: 'Bikano Kaju Katli',
                        brands: 'Bikano',
                        serving_size: '2 pieces (30 g)',
                        nutriments: { 'energy-kcal_100g': 460, proteins_100g: 10, carbohydrates_100g: 58, fat_100g: 21 }
                    }
                ]
            });
        };
        a.run('setSearchCuisineFilter("Indian")');
        a.document.getElementById('food-search-input').value = 'bikano kaju';
        await a.run('triggerMainSearch()');
        assert.ok(offUrls.some(u => u.includes('in.openfoodfacts.org') && u.includes('tag_0=india')), `[${label}] Expected in.openfoodfacts.org India query`);
        const indianOnline = plain(a.run('lastSearchResults'));
        assert.ok(indianOnline.some(f => /Bikano Kaju Katli/i.test(f.name) && f.region === 'Indian'), `[${label}] Expected online Indian product merged & tagged`);

        // Diaspora fallback: when in.openfoodfacts.org returns 0 products under Indian chip, fallback to world.openfoodfacts.org
        const diasporaUrls = [];
        a.context.fetch = async url => {
            diasporaUrls.push(url);
            if (url.includes('in.openfoodfacts.org')) {
                return response(200, { products: [] });
            }
            return response(200, {
                products: [
                    {
                        code: '0051179123456',
                        product_name: 'Laxmi Paneer Paratha',
                        brands: 'Laxmi',
                        serving_size: '1 paratha (100 g)',
                        nutriments: { 'energy-kcal_100g': 290, proteins_100g: 9, carbohydrates_100g: 38, fat_100g: 11 }
                    }
                ]
            });
        };
        a.document.getElementById('food-search-input').value = 'laxmi paratha';
        await a.run('triggerMainSearch()');
        assert.ok(diasporaUrls.some(u => u.includes('in.openfoodfacts.org')), `[${label}] Should try in.openfoodfacts.org first`);
        assert.ok(diasporaUrls.some(u => u.includes('world.openfoodfacts.org')), `[${label}] Should fallback to world.openfoodfacts.org when India filter yields 0`);
        const diasporaRes = plain(a.run('lastSearchResults'));
        assert.ok(diasporaRes.some(f => /Laxmi Paneer Paratha/i.test(f.name)), `[${label}] Diaspora fallback product must appear`);

        // When offline Indian hits exist and in.openfoodfacts.org errors, fail silently without scary banner
        a.context.fetch = async () => response(503, {});
        a.document.getElementById('food-search-input').value = 'paneer';
        await a.run('triggerMainSearch()');
        const paneerResults = plain(a.run('lastSearchResults'));
        assert.ok(paneerResults.length >= 5, `[${label}] Expected offline Indian paneer results intact`);
        const hasErrorBanner = a.document
            .getElementById('search-results-container')
            .children.some(c => String(c.className || '').includes('note info'));
        assert.equal(hasErrorBanner, false, `[${label}] Should not show error note when offline Indian hits exist`);

        // Direct search bar online lookup for unknown valid 890 barcode
        a.context.fetch = async url =>
            response(200, {
                status: 1,
                product: {
                    product_name: 'Paper Boat Aamras',
                    brands: 'Paper Boat',
                    serving_size: '1 pack (200 ml)',
                    nutriments: { 'energy-kcal_100g': 64, proteins_100g: 0.3, carbohydrates_100g: 15.5, fat_100g: 0.1 }
                }
            });
        a.run('setSearchCuisineFilter("all")');
        a.document.getElementById('food-search-input').value = UNKNOWN_INDIAN_EAN;
        await a.run('triggerMainSearch()');
        const bcOnline = plain(a.run('lastSearchResults'));
        assert.ok(bcOnline.some(f => /Paper Boat Aamras/i.test(f.name)), `[${label}] Direct search bar barcode lookup must prepend online product`);
    }
});

// ============================================================================
// 8. Multi-Dish Indian Thali Vision AI & Indian Custom Food Auto-Tagging
// ============================================================================
test('Multi-dish Indian thali Vision AI splits into #modal-ai-results and custom Indian foods auto-tag region=Indian', async () => {
    for (const { label, a } of createApps()) {
        a.run("localStorage.setItem('macroflow_gemini_key', 'test-key'); currentSearchMealSlot = 'lunch';");

        // Multi-item Indian Thali photo -> opens #modal-ai-results with 3 selectable dishes
        a.context.fetch = async () =>
            response(200, {
                candidates: [
                    {
                        content: {
                            parts: [
                                {
                                    text: JSON.stringify({
                                        items: [
                                            { name: 'Dal Tadka', servingSize: 150, servingUnit: 'g', servingLabel: '1 katori (150 g)', calories: 195, protein: 9.5, carbs: 26, fats: 6.2 },
                                            { name: 'Whole Wheat Roti', servingSize: 70, servingUnit: 'g', servingLabel: '2 rotis (70 g)', calories: 210, protein: 6.8, carbs: 42, fats: 1.5 },
                                            { name: 'Palak Paneer', servingSize: 150, servingUnit: 'g', servingLabel: '1 katori (150 g)', calories: 270, protein: 14, carbs: 10, fats: 19 }
                                        ]
                                    })
                                }
                            ]
                        }
                    }
                ]
            });

        a.run("activeVisionImage = { dataUrl: 'data:image/jpeg;base64,AA==', base64: 'AA==', mimeType: 'image/jpeg' };");
        await a.run('executeVisionScan()');
        assert.equal(a.run("isOverlayOpen('modal-ai-results')"), true, `[${label}] Multi-item Indian thali must open #modal-ai-results`);
        assert.equal(a.run('aiResultsState.items.length'), 3, `[${label}] Expected 3 thali items in aiResultsState`);
        a.run('logAiResults()');
        const loggedLunch = plain(a.run('appState.dailyLogs[appState.currentDate].meals.lunch'));
        assert.equal(loggedLunch.length, 3, `[${label}] Expected all 3 thali items logged to lunch`);

        // Single-dish Vision photo -> opens #modal-food-review directly
        a.context.fetch = async () =>
            response(200, {
                candidates: [
                    {
                        content: {
                            parts: [
                                {
                                    text: JSON.stringify({
                                        items: [
                                            { name: 'Masala Dosa', servingSize: 180, servingUnit: 'g', servingLabel: '1 dosa (180 g)', calories: 335, protein: 7, carbs: 52, fats: 11 }
                                        ]
                                    })
                                }
                            ]
                        }
                    }
                ]
            });
        a.run("activeVisionImage = { dataUrl: 'data:image/jpeg;base64,AA==', base64: 'AA==', mimeType: 'image/jpeg' };");
        await a.run('executeVisionScan()');
        assert.equal(a.run("isOverlayOpen('modal-food-review')"), true, `[${label}] Single dish must open #modal-food-review directly`);
        assert.equal(a.document.getElementById('review-name').innerText, 'Masala Dosa');

        // Custom food with katori unit auto-tags region='Indian', cuisine='Indian'
        a.run('openCustomFoodModal()');
        a.document.getElementById('custom-food-name').value = 'Mom Home Rajma';
        a.document.getElementById('custom-food-size').value = '1';
        a.document.getElementById('custom-food-unit').value = 'katori';
        a.document.getElementById('custom-food-calories').value = '215';
        a.document.getElementById('custom-food-protein').value = '11';
        a.document.getElementById('custom-food-carbs').value = '34';
        a.document.getElementById('custom-food-fats').value = '4';
        a.run('saveCustomFood()');
        const savedKatori = plain(a.run("appState.customPacks.find(f => f.name === 'Mom Home Rajma')"));
        assert.ok(savedKatori, `[${label}] Expected custom katori food saved`);
        assert.equal(savedKatori.servingUnit, 'katori');
        assert.equal(savedKatori.region, 'Indian', `[${label}] Custom katori food must auto-tag region='Indian'`);

        // Custom food with 890 Indian barcode auto-tags region='Indian'
        a.run('openCustomFoodModal()');
        a.document.getElementById('custom-food-name').value = 'Local Namkeen Sev';
        a.document.getElementById('custom-food-barcode').value = UNKNOWN_INDIAN_EAN;
        a.document.getElementById('custom-food-size').value = '30';
        a.document.getElementById('custom-food-unit').value = 'g';
        a.document.getElementById('custom-food-calories').value = '165';
        a.run('saveCustomFood()');
        const saved890 = plain(a.run("appState.customPacks.find(f => f.name === 'Local Namkeen Sev')"));
        assert.equal(saved890.region, 'Indian', `[${label}] Custom 890 barcode food must auto-tag region='Indian'`);
    }
});

// ============================================================================
// 9. Hinglish/Regional Search, Offline Packaged Brand NLP & Live Glare Mode
// ============================================================================
test('Hinglish/regional search aliases, offline packaged brand NLP (packet/pack/bar), and live contrast scan mode achieve WASM/Strict-CSP parity', () => {
    for (const { label, a } of createApps()) {
        // Hinglish & South/North Indian regional aliases resolve as #1 hit
        const regionalChecks = [
            ['chaach', /Chaas \/ Masala Buttermilk/i],
            ['lady finger', /Bhindi Masala/i],
            ['thosai', /Plain Dosa/i],
            ['chikki', /Paper Boat Peanut Chikki/i],
            ['khichri', /Khichdi \/ Moong Dal Khichuri/i]
        ];
        for (const [q, re] of regionalChecks) {
            const res = plain(a.run(`searchLocalUnified(${json(q)}, { limit: 3 })`));
            assert.ok(res.foods.length > 0, `[${label}] Expected search hits for "${q}"`);
            assert.match(res.foods[0].name, re, `[${label}] Expected #1 hit ${re} for "${q}", got ${res.foods[0].name}`);
        }

        // Offline NLP parses Indian packaged brands + packet/pack/bar units + Hinglish dishes accurately
        const maggiEggs = plain(a.run(`parseNaturalMeal("1 packet maggi and 2 boiled eggs")`));
        assert.equal(maggiEggs.items.length, 2, `[${label}] Expected 2 clauses for Maggi + eggs`);
        assert.equal(maggiEggs.items[0].matched, true);
        assert.match(maggiEggs.items[0].food.name, /Maggi 2-Minute Masala Noodles/i);
        assert.ok(maggiEggs.items[0].food.calories >= 285 && maggiEggs.items[0].food.calories <= 315, `[${label}] 1 packet Maggi (70g) should be ~299 kcal, got ${maggiEggs.items[0].food.calories}`);
        assert.equal(maggiEggs.items[1].matched, true);
        assert.match(maggiEggs.items[1].food.name, /Egg/i);

        const chillaChaach = plain(a.run(`parseNaturalMeal("2 besan chilla, 1 glass chaach")`));
        assert.equal(chillaChaach.items.length, 2);
        assert.equal(chillaChaach.items[0].matched, true);
        assert.match(chillaChaach.items[0].food.name, /Besan Chilla/i);
        assert.equal(chillaChaach.items[1].matched, true);
        assert.match(chillaChaach.items[1].food.name, /Chaas \/ Masala Buttermilk/i);

        const ritebiteLassi = plain(a.run(`parseNaturalMeal("1 bar ritebite and 1 pack amul protein lassi")`));
        assert.equal(ritebiteLassi.items.length, 2);
        assert.equal(ritebiteLassi.items[0].matched, true);
        assert.match(ritebiteLassi.items[0].food.name, /RiteBite Max Protein Bar/i);
        assert.ok(ritebiteLassi.items[0].food.protein >= 9 && ritebiteLassi.items[0].food.protein <= 11);
        assert.equal(ritebiteLassi.items[1].matched, true);
        assert.match(ritebiteLassi.items[1].food.name, /Amul High Protein Plain Lassi/i);
        assert.ok(ritebiteLassi.items[1].food.protein >= 14 && ritebiteLassi.items[1].food.protein <= 16);

        // Non-brand clause ("1 bowl oats") stays unaffected when another clause has a packaged brand ("alpino peanut butter")
        const oatsAlpino = plain(a.run(`parseNaturalMeal("1 bowl oats and 2 tbsp alpino peanut butter")`));
        assert.equal(oatsAlpino.items.length, 2);
        assert.match(oatsAlpino.items[0].food.name, /Rolled Oats/i);
        assert.match(oatsAlpino.items[1].food.name, /Alpino Natural Peanut Butter/i);

        const nutrelaRice = plain(a.run(`parseNaturalMeal("1 serving nutrela soya chunks and 1 cup basmati rice")`));
        assert.equal(nutrelaRice.items.length, 2);
        assert.match(nutrelaRice.items[0].food.name, /Nutrela Soya Chunks/i);
        assert.ok(nutrelaRice.items[0].food.protein >= 25 && nutrelaRice.items[0].food.protein <= 27);
        assert.match(nutrelaRice.items[1].food.name, /Basmati Rice/i);

        // Zero interference on generic non-brand queries
        assert.deepEqual(plain(a.run(`getIndianPackagedFoodsForNlp("2 rotis and 1 katori dal tadka")`)), []);
        assert.deepEqual(plain(a.run(`getIndianPackagedFoodsForNlp("2 tbsp peanut butter")`)), []);

        // Foil glare contrast stretch expands narrow low-contrast luminance range cleanly
        const stretched = plain(a.run(`(() => {
            const buf = new Uint8ClampedArray([110, 110, 110, 255, 140, 140, 140, 255]);
            let putCalled = false;
            const ctx = {
                getImageData: () => ({ data: buf }),
                putImageData: () => { putCalled = true; }
            };
            enhanceCanvasBarcodeContrast(ctx, 2, 1);
            return { putCalled, dark: buf[0], light: buf[4] };
        })()`));
        assert.equal(stretched.putCalled, true, `[${label}] enhanceCanvasBarcodeContrast must write back enhanced pixels`);
        assert.ok(stretched.dark < 20 && stretched.light > 235, `[${label}] Expected stretched contrast near 0..255, got ${stretched.dark}..${stretched.light}`);
    }
});
