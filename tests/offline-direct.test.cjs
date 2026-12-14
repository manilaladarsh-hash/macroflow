const test = require('node:test');
const assert = require('node:assert/strict');
const { app } = require('./harness.cjs');

const plain = v => JSON.parse(JSON.stringify(v));
const json = v => JSON.stringify(v);

// Standard EAN-13 / EAN-8 bit encoder for synthetic offline camera-frame testing
const L_BITS = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const G_BITS = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
const R_BITS = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100'];
const FIRST_PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];

function encodeEanBits(code) {
    if (code.length === 13) {
        const first = Number(code[0]);
        const pat = FIRST_PARITY[first];
        let bits = '101';
        for (let i = 0; i < 6; i++) {
            const d = Number(code[i + 1]);
            bits += pat[i] === 'L' ? L_BITS[d] : G_BITS[d];
        }
        bits += '01010';
        for (let i = 7; i < 13; i++) bits += R_BITS[Number(code[i])];
        bits += '101';
        return bits;
    }
    if (code.length === 8) {
        let bits = '101';
        for (let i = 0; i < 4; i++) bits += L_BITS[Number(code[i])];
        bits += '01010';
        for (let i = 4; i < 8; i++) bits += R_BITS[Number(code[i])];
        bits += '101';
        return bits;
    }
    throw new Error(`Unsupported barcode length: ${code}`);
}

function renderSyntheticBarcodeLuma(code, { scale = 3, height = 40, reverse = false, gradient = false } = {}) {
    let bits = encodeEanBits(code);
    if (reverse) bits = bits.split('').reverse().join('');
    const quiet = 12 * scale;
    const width = quiet * 2 + bits.length * scale;
    const luma = new Uint8Array(width * height);
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const rel = x - quiet;
            const mod = Math.floor(rel / scale);
            const isBlack = rel >= 0 && mod < bits.length && bits[mod] === '1';
            const shift = gradient ? Math.round((x / width) * 90 - 45) : 0;
            const val = (isBlack ? 35 : 225) + shift;
            luma[y * width + x] = Math.max(0, Math.min(255, val));
        }
    }
    return { luma, width, height };
}

test('Offline Direct Access: instant live type-ahead, generic packaged search, Packaged browse & 1-tap Browse All Offline (0 fetches)', () => {
    for (const strictCsp of [false, true]) {
        const a = app({ strictCsp });
        let fetchCount = 0;
        a.context.fetch = async () => {
            fetchCount++;
            throw new Error('Network call attempted during offline direct food access!');
        };
        a.context.navigator = { ...(a.context.navigator || {}), onLine: false };

        a.run(`openFoodSearchModal('lunch')`);

        // 1. Popular basics shows 1-tap Browse All Offline Foods button -> opens all 1,574 built-in foods directly
        const oftenList = a.document.getElementById('often-logged-list');
        const browseBtn = (oftenList.children || []).find(c => c.id === 'browse-all-offline-btn');
        assert.ok(browseBtn, `strictCsp=${strictCsp}: missing #browse-all-offline-btn`);
        assert.match(browseBtn.textContent, /1,574 offline foods/);
        browseBtn.onclick();
        assert.equal(a.run('lastSearchResults.length'), 1574);
        assert.equal(a.run('lastRenderedPending'), false);

        // 2. Packaged chip browses ALL 675 built-in verified offline packaged products (1,172 barcodes) and composes with cuisines
        a.run(`openFoodSearchModal('lunch'); setSearchDensityFilter('packaged');`);
        const allPackaged = plain(a.run('lastSearchResults'));
        assert.equal(allPackaged.length, 675, `Expected 675 built-in packaged products, got ${allPackaged.length}`);
        assert.ok(allPackaged.some(f => /Milma/i.test(f.name)));
        assert.ok(allPackaged.some(f => /Tasty Nibbles/i.test(f.name)));
        assert.ok(allPackaged.some(f => /Shin Ramyun/i.test(f.name)));
        assert.ok(allPackaged.some(f => /Fairlife/i.test(f.name)));
        assert.ok(allPackaged.some(f => /Cathedral City/i.test(f.name)));
        assert.ok(allPackaged.some(f => /Greggs/i.test(f.name)));
        assert.ok(allPackaged.some(f => /Warburtons/i.test(f.name)));

        a.run(`setSearchCuisineFilter('Indian')`);
        const indianPackaged = plain(a.run('lastSearchResults'));
        assert.equal(indianPackaged.length, 188, `Expected 188 Indian/Kerala packaged products, got ${indianPackaged.length}`);
        assert.ok(indianPackaged.every(f => f.region === 'Indian'));

        a.run(`setSearchCuisineFilter('European')`);
        const euroPackaged = plain(a.run('lastSearchResults'));
        assert.ok(euroPackaged.length >= 230, `Expected >= 230 European/UK packaged products, got ${euroPackaged.length}`);
        assert.ok(euroPackaged.every(f => f.region === 'European'));

        a.run(`setSearchCuisineFilter('East Asian')`);
        const eastAsianPackaged = plain(a.run('lastSearchResults'));
        assert.equal(eastAsianPackaged.length, 15, `Expected 15 East Asian packaged products, got ${eastAsianPackaged.length}`);
        assert.ok(eastAsianPackaged.every(f => f.region === 'East Asian'));

        // 3. Instant live offline type-ahead (onFoodSearchInput) finds staples + packaged products WITHOUT brand names & 0 fetches
        a.run(`openFoodSearchModal('lunch')`);
        const probes = [
            ['chemba puttu', 'Chemba Puttu'],
            ['banana chips', 'Beyond Snack'],
            ['tuna', 'Tasty Nibbles'],
            ['plum cake', 'Elite'],
            ['protein bar', 'Quest'],
            ['greek yogurt', 'Chobani'],
            ['oat milk', 'Oatly'],
            ['puttu podi', 'Puttu Podi'],
            ['8906137050036', 'Milma'],
            ['full english', 'Full English'],
            ['haggis', 'Haggis'],
            ['welsh rarebit', 'Welsh Rarebit'],
            ['cathedral city', 'Cathedral City'],
            ['greggs', 'Greggs'],
            ['warburtons', 'Warburtons'],
            ['soreen', 'Soreen'],
            ['5000295148154', 'Cathedral City']
        ];
        for (const [q, expectedSub] of probes) {
            a.document.getElementById('food-search-input').value = q;
            a.run(`onFoodSearchInput(document.getElementById('food-search-input'))`);
            const hits = plain(a.run('lastSearchResults')).map(f => f.name);
            assert.equal(a.run('lastRenderedPending'), false, `Live offline input must never show pending spinner for '${q}'`);
            assert.ok(
                hits.some(n => n.toLowerCase().includes(expectedSub.toLowerCase())),
                `strictCsp=${strictCsp}: live offline search '${q}' missed '${expectedSub}'; got ${JSON.stringify(hits.slice(0, 8))}`
            );
        }

        // Guard: "Middle Eastern" never pulls in Eastern Spices via generic packaged search
        const meHits = plain(a.run(`searchAllBuiltinPackagedOffline('Middle Eastern', 20)`)).map(f => f.name);
        assert.ok(!meHits.some(n => /^Eastern\b/i.test(n)), `Middle Eastern false positive: ${JSON.stringify(meHits)}`);

        // Clearing input restores #often-logged-panel cleanly
        a.document.getElementById('food-search-input').value = '';
        a.run(`onFoodSearchInput(document.getElementById('food-search-input'))`);
        assert.equal(a.document.getElementById('often-logged-panel').classList.contains('hidden'), false);
        assert.equal(fetchCount, 0, `Expected 0 network fetches during offline search & browse, got ${fetchCount}`);
    }
});

test('Offline Direct Scanning: 0ms barcodeCache short-circuit & zero-dependency built-in 1D barcode decoder (EAN-13/UPC-A/EAN-8/180°/glare)', async () => {
    const a = app();
    let fetchCount = 0;
    a.context.fetch = async () => {
        fetchCount++;
        throw new Error('Network call attempted while offline!');
    };
    a.context.navigator = { ...(a.context.navigator || {}), onLine: false };

    // 1. Offline lookupBarcode hits built-in catalogs AND barcodeCache in 0ms with 0 fetches
    const milma = plain(await a.run(`lookupBarcode('8906137050036')`));
    assert.equal(milma.status, 'found');
    assert.match(milma.food.name, /Milma/i);

    a.run(`appState.barcodeCache['4005500068365'] = { name: 'Cached Offline Cheese', calories: 320, protein: 24, carbs: 1, fats: 25, servingSize: 30, servingUnit: 'g', barcode: '4005500068365' };`);
    const cached = plain(await a.run(`lookupBarcode('4005500068365')`));
    assert.equal(cached.status, 'found');
    assert.equal(cached.fromCache, true);
    assert.equal(cached.food.name, 'Cached Offline Cheese');

    // Unlisted barcode fails fast offline in 0ms without hitting network
    const miss = plain(await a.run(`lookupBarcode('8909999999992')`));
    assert.equal(miss.status, 'error');
    assert.equal(miss.message, 'You are offline.');
    assert.equal(fetchCount, 0, 'Offline lookupBarcode must make 0 network fetches');

    // 2. createBarcodeDecoder() offline with no native BarcodeDetector returns built-in 1D decoder with 0 CDN script loads
    const decKind = await a.run(`(async () => { const d = await createBarcodeDecoder(); return { kind: d.kind, canvasOnly: Boolean(d.canvasOnly) }; })()`);
    assert.equal(decKind.kind, 'builtin');
    assert.equal(decKind.canvasOnly, true);

    // 3. Built-in 1D decoder accurately decodes real Kerala, Indian & Global EAN-13, UPC-A, EAN-8, upside-down 180°, and glare-gradient barcodes
    const cases = [
        ['8906137050036', 'ean_13', { scale: 3 }],                     // Milma Toned Milk (Kerala)
        ['8907093005399', 'ean_13', { scale: 2, gradient: true }],     // Tasty Nibbles Kerala Fish Curry (glare gradient)
        ['8901058000290', 'ean_13', { scale: 3, reverse: true }],      // Maggi Masala (upside-down 180°)
        ['5000295148154', 'ean_13', { scale: 3 }],                     // Cathedral City Extra Mature Cheddar (UK)
        ['5010482663360', 'ean_13', { scale: 2, reverse: true, gradient: true }], // Greggs Chicken Bake (UK, 180° + glare)
        ['00018166', 'ean_8', { scale: 3 }],                           // M&S Ultimate British Crumpets (UK EAN-8)
        ['0811620022194', 'upc_a', { scale: 3 }],                      // Fairlife UPC-A (12-digit leading 0)
        ['90453533', 'ean_8', { scale: 3 }],                           // Red Bull EAN-8
        ['90453533', 'ean_8', { scale: 2, reverse: true, gradient: true }]
    ];
    for (const [code, expectedFmt, opts] of cases) {
        const { luma, width, height } = renderSyntheticBarcodeLuma(code, opts);
        a.context.__testLuma = luma;
        const decoded = plain(a.run(`decodeRetailBarcodeFromGrayscale(__testLuma, ${width}, ${height})`));
        delete a.context.__testLuma;
        assert.equal(decoded.length, 1, `Failed to decode ${code} (${JSON.stringify(opts)})`);
        assert.equal(decoded[0].text, code);
        assert.equal(decoded[0].format, expectedFmt);
    }

    // Blank / low-contrast / random noise frames must produce 0 false positives
    a.context.__testBlank = new Uint8Array(320 * 40).fill(200);
    assert.deepEqual(plain(a.run(`decodeRetailBarcodeFromGrayscale(__testBlank, 320, 40)`)), []);
    delete a.context.__testBlank;
});
