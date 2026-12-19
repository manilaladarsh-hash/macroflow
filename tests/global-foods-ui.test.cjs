'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');

const ROOT = path.join(__dirname, '..');
const plain = v => JSON.parse(JSON.stringify(v));
const json = v => JSON.stringify(v);

function decodeHtmlEntities(s) {
    return String(s || '')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'");
}

function sha256File(filePath) {
    return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function camelToKebab(str) {
    return String(str).replace(/[A-Z]/g, m => `-${m.toLowerCase()}`);
}

class StubElement {
    constructor(tagName = 'div', id = '') {
        this.nodeType = 1;
        this.tagName = String(tagName || 'div').toUpperCase();
        this.id = id;
        this.value = '';
        this.checked = false;
        this.disabled = false;
        this.tabIndex = 0;
        this.type = '';
        this.placeholder = '';
        this.src = '';
        this.style = {};
        this.children = [];
        this.parentNode = null;
        this.parentElement = null;
        this._innerHTML = '';
        this._textContent = '';
        this.innerText = '';
        this.attributes = new Map();
        if (id) this.attributes.set('id', id);
        this.classes = new Set();

        const self = this;
        this.classList = {
            add(...xs) {
                for (const x of xs) {
                    if (x) self.classes.add(String(x));
                }
            },
            remove(...xs) {
                for (const x of xs) {
                    self.classes.delete(String(x));
                }
            },
            contains(x) {
                return self.classes.has(String(x));
            },
            toggle(x, force) {
                const cls = String(x);
                if (force === undefined) {
                    if (self.classes.has(cls)) {
                        self.classes.delete(cls);
                        return false;
                    }
                    self.classes.add(cls);
                    return true;
                }
                if (force) {
                    self.classes.add(cls);
                    return true;
                }
                self.classes.delete(cls);
                return false;
            }
        };

        this.dataset = new Proxy(
            {},
            {
                get(_target, prop) {
                    if (typeof prop !== 'string') return undefined;
                    const key = `data-${camelToKebab(prop)}`;
                    return self.attributes.has(key) ? self.attributes.get(key) : undefined;
                },
                set(_target, prop, val) {
                    if (typeof prop === 'string') {
                        self.attributes.set(`data-${camelToKebab(prop)}`, String(val));
                    }
                    return true;
                }
            }
        );
    }

    get className() {
        return Array.from(this.classes).join(' ');
    }

    set className(val) {
        this.classes.clear();
        for (const token of String(val || '').split(/\s+/).filter(Boolean)) {
            this.classes.add(token);
        }
        this.attributes.set('class', this.className);
    }

    get innerHTML() {
        return this._innerHTML;
    }

    set innerHTML(val) {
        this._innerHTML = String(val ?? '');
        this.children = [];
    }

    get textContent() {
        return this._textContent || this.innerText;
    }

    set textContent(val) {
        this._textContent = String(val ?? '');
        this.innerText = this._textContent;
    }

    setAttribute(k, v) {
        const key = String(k).toLowerCase();
        const str = String(v);
        this.attributes.set(key, str);
        if (key === 'class') this.className = str;
        if (key === 'id') this.id = str;
        if (key === 'type') this.type = str;
        if (key === 'placeholder') this.placeholder = str;
    }

    getAttribute(k) {
        const key = String(k).toLowerCase();
        if (key === 'class') return this.className;
        return this.attributes.has(key) ? this.attributes.get(key) : null;
    }

    hasAttribute(k) {
        return this.attributes.has(String(k).toLowerCase());
    }

    removeAttribute(k) {
        const key = String(k).toLowerCase();
        this.attributes.delete(key);
        if (/^on[a-z]+$/.test(key)) this[key] = null;
    }

    appendChild(child) {
        if (!child) return child;
        child.parentNode = this;
        child.parentElement = this;
        this.children.push(child);
        return child;
    }

    removeChild(child) {
        const idx = this.children.indexOf(child);
        if (idx >= 0) {
            this.children.splice(idx, 1);
            child.parentNode = null;
            child.parentElement = null;
        }
        return child;
    }

    focus() {}
    blur() {}
    select() {}
    addEventListener() {}
    removeEventListener() {}

    _matchesSimple(part) {
        let rest = part.trim();
        if (!rest) return false;

        const idMatch = rest.match(/#([A-Za-z0-9_-]+)/);
        if (idMatch) {
            if (this.id !== idMatch[1]) return false;
            rest = rest.replace(idMatch[0], '');
        }

        const attrMatches = [...rest.matchAll(/\[([A-Za-z0-9_-]+)(?:=(?:"([^"]*)"|'([^']*)'|([^\]]*)))?\]/g)];
        for (const m of attrMatches) {
            const attrName = m[1].toLowerCase();
            const expected = m[2] ?? m[3] ?? m[4];
            if (!this.hasAttribute(attrName)) return false;
            if (expected !== undefined && this.getAttribute(attrName) !== expected) return false;
            rest = rest.replace(m[0], '');
        }

        const classMatches = [...rest.matchAll(/\.([A-Za-z0-9_-]+)/g)];
        for (const m of classMatches) {
            if (!this.classes.has(m[1])) return false;
            rest = rest.replace(m[0], '');
        }

        const tag = rest.trim();
        if (tag && tag !== '*' && this.tagName !== tag.toUpperCase()) return false;
        return true;
    }

    matches(selector) {
        const groups = String(selector || '').split(',').map(s => s.trim()).filter(Boolean);
        return groups.some(sel => {
            const parts = sel.split(/\s+/).filter(Boolean);
            if (!parts.length) return false;
            if (!this._matchesSimple(parts[parts.length - 1])) return false;
            let cursor = this.parentElement;
            for (let i = parts.length - 2; i >= 0; i--) {
                let matched = false;
                while (cursor) {
                    if (cursor._matchesSimple(parts[i])) {
                        matched = true;
                        cursor = cursor.parentElement;
                        break;
                    }
                    cursor = cursor.parentElement;
                }
                if (!matched) return false;
            }
            return true;
        });
    }

    closest(selector) {
        let node = this;
        while (node) {
            if (typeof node.matches === 'function' && node.matches(selector)) return node;
            node = node.parentElement;
        }
        return null;
    }

    querySelectorAll(selector) {
        const out = [];
        const walk = node => {
            for (const child of node.children || []) {
                if (typeof child.matches === 'function' && child.matches(selector)) {
                    out.push(child);
                }
                walk(child);
            }
        };
        walk(this);
        return out;
    }

    querySelector(selector) {
        return this.querySelectorAll(selector)[0] || null;
    }
}

function parseButtonMarkup(htmlFragment) {
    const buttons = [];
    const re = /<button\b([^>]*)>([\s\S]*?)<\/button>/gi;
    let m;
    while ((m = re.exec(htmlFragment)) !== null) {
        const attrStr = m[1] || '';
        const text = decodeHtmlEntities((m[2] || '').replace(/<[^>]+>/g, '').trim());
        const btn = new StubElement('button');
        const attrRe = /([A-Za-z0-9_:-]+)(?:=(?:"([^"]*)"|'([^']*)'))?/g;
        let am;
        while ((am = attrRe.exec(attrStr)) !== null) {
            const k = am[1];
            const v = am[2] !== undefined ? decodeHtmlEntities(am[2]) : am[3] !== undefined ? decodeHtmlEntities(am[3]) : '';
            btn.setAttribute(k, v);
        }
        btn.textContent = text;
        buttons.push(btn);
    }
    return buttons;
}

function hydrateShellDomFromHtml(document, html) {
    const cuisineBlock = html.match(/<div\b[^>]*id="search-cuisine-chips"[^>]*>([\s\S]*?)<\/div>/i);
    if (cuisineBlock) {
        const wrap = document.getElementById('search-cuisine-chips');
        wrap.className = 'filter-chips cuisine-chips';
        wrap.children = [];
        for (const btn of parseButtonMarkup(cuisineBlock[1])) {
            wrap.appendChild(btn);
        }
    }

    const filterBlock = html.match(/<div\b[^>]*id="search-filter-chips"[^>]*>([\s\S]*?)<\/div>/i);
    if (filterBlock) {
        const wrap = document.getElementById('search-filter-chips');
        wrap.className = 'filter-chips';
        wrap.children = [];
        for (const btn of parseButtonMarkup(filterBlock[1])) {
            wrap.appendChild(btn);
        }
    }

    const describeBlock = html.match(/<div\b[^>]*class="describe-examples"[^>]*>([\s\S]*?)<\/div>/i);
    if (describeBlock) {
        const modal = document.getElementById('modal-describe-meal');
        const exWrap = new StubElement('div');
        exWrap.className = 'describe-examples';
        for (const btn of parseButtonMarkup(describeBlock[1])) {
            exWrap.appendChild(btn);
        }
        modal.appendChild(exWrap);
    }

    const searchInputMatch = html.match(/<input\b[^>]*id="food-search-input"[^>]*>/i);
    if (searchInputMatch) {
        const phMatch = searchInputMatch[0].match(/placeholder="([^"]*)"/i);
        if (phMatch) {
            const input = document.getElementById('food-search-input');
            input.setAttribute('placeholder', decodeHtmlEntities(phMatch[1]));
        }
    }

    for (const id of ['source-toggle-staples', 'source-toggle-custom', 'source-toggle-off', 'source-toggle-usda', 'source-toggle-ai']) {
        document.getElementById(id).checked = true;
    }
}

function createApp({ now = '2026-10-05T02:30:00Z', wasmMode = 'wasm', bootstrapStaples = true } = {}) {
    const storage = new Map();
    const elements = new Map();
    const rootNode = new StubElement('body');

    const getEl = id => {
        if (!elements.has(id)) {
            const el = new StubElement('div', id);
            elements.set(id, el);
            rootNode.appendChild(el);
        }
        return elements.get(id);
    };

    const document = {
        documentElement: new StubElement('html'),
        body: rootNode,
        head: new StubElement('head'),
        getElementById: getEl,
        createElement: tag => new StubElement(tag),
        querySelector: sel => rootNode.querySelector(sel),
        querySelectorAll: sel => rootNode.querySelectorAll(sel),
        addEventListener() {},
        removeEventListener() {}
    };

    let fixedNow = new Date(now).getTime();
    class Clock extends Date {
        constructor(...args) {
            super(...(args.length ? args : [fixedNow]));
        }
        static now() {
            return fixedNow;
        }
    }

    const wasmBinding =
        wasmMode === 'undefined'
            ? undefined
            : wasmMode === 'compile-error'
              ? {
                    Module() {
                        throw new Error('WebAssembly.CompileError: Wasm disallowed by CSP');
                    },
                    Instance() {
                        throw new Error('WebAssembly.CompileError: Wasm disallowed by CSP');
                    }
                }
              : WebAssembly;

    const context = {
        Date: Clock,
        Math,
        JSON,
        URL,
        Uint8Array,
        TextEncoder,
        TextDecoder,
        WebAssembly: wasmBinding,
        console,
        document,
        window: {
            crypto: { randomUUID: () => '00000000-0000-4000-8000-000000000001' },
            devicePixelRatio: 1,
            addEventListener() {},
            removeEventListener() {},
            matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} })
        },
        navigator: { userAgent: 'NodeTest', onLine: true },
        localStorage: {
            getItem: k => (storage.has(k) ? storage.get(k) : null),
            setItem: (k, v) => storage.set(k, String(v)),
            removeItem: k => storage.delete(k)
        },
        setTimeout: () => 0,
        clearTimeout() {},
        setInterval: () => 0,
        clearInterval() {},
        alert() {},
        confirm: () => true
    };
    context.globalThis = context;
    context.self = context;
    vm.createContext(context);

    const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const scripts = [...indexHtml.matchAll(/<script\b[^>]*src="([^"]+)"[^>]*><\/script>/gi)];
    assert.ok(scripts.length >= 1, 'index.html must reference compiled bundle');
    const bundleRel = scripts[scripts.length - 1][1];
    const bundlePath = path.join(ROOT, bundleRel);
    vm.runInContext(fs.readFileSync(bundlePath, 'utf8'), context, { filename: bundleRel });

    hydrateShellDomFromHtml(document, indexHtml);

    if (bootstrapStaples) {
        vm.runInContext('setupLocalStaples()', context);
    }

    const run = code => vm.runInContext(code, context);

    const clickCsp = el => {
        const expr = el.getAttribute('data-mf-onclick') || el.getAttribute('onclick');
        assert.ok(expr, 'Expected element to have a CSP-safe onclick handler');
        context.__testClickEl = el;
        try {
            run(`runCspSafeHandler(${json(expr)}, __testClickEl, { preventDefault() {}, stopPropagation() {} })`);
        } finally {
            delete context.__testClickEl;
        }
    };

    return {
        run,
        context,
        document,
        storage,
        clickCsp,
        indexHtml,
        setNow(iso) {
            fixedNow = new Date(iso).getTime();
        }
    };
}

// ============================================================================
// 1. #search-cuisine-chips markup, live DOM hydration & CSP click dispatch
// ============================================================================
test('F17: all 11 #search-cuisine-chips render in index.html and dispatch cleanly via runCspSafeHandler', () => {
    const a = createApp();
    const html = a.indexHtml;

    const filterIdx = html.indexOf('id="search-filter-chips"');
    const cuisineIdx = html.indexOf('id="search-cuisine-chips"');
    const actionIdx = html.indexOf('class="action-grid"');
    assert.ok(filterIdx > 0 && cuisineIdx > filterIdx && actionIdx > cuisineIdx,
        '#search-cuisine-chips must sit directly below #search-filter-chips and before .action-grid');

    const expectedChips = [
        ['all', 'All cuisines'],
        ['Indian', 'Indian'],
        ['East Asian', 'East Asian'],
        ['Southeast Asian', 'Southeast Asian'],
        ['South Asian', 'South Asian'],
        ['Middle Eastern', 'Middle Eastern'],
        ['European', 'European'],
        ['African', 'African'],
        ['Latin American & Caribbean', 'Latin & Caribbean'],
        ['North American & Oceanian', 'N. America & Oceania'],
        ['Global Staple', 'Basics']
    ];

    const wrap = a.document.getElementById('search-cuisine-chips');
    const chips = wrap.querySelectorAll('button[data-cuisine]');
    assert.equal(chips.length, 11, 'Expected exactly 11 cuisine filter chips');
    assert.deepEqual(
        chips.map(c => [c.dataset.cuisine, c.textContent]),
        expectedChips
    );

    a.run('openFoodSearchModal("lunch")');
    assert.equal(a.run('activeSearchCuisineFilter'), 'all');

    // Click every single one of the 11 chips via CSP-safe handler
    for (const chip of chips) {
        a.clickCsp(chip);
        const region = chip.dataset.cuisine;
        assert.equal(a.run('activeSearchCuisineFilter'), region);

        const activeChips = chips.filter(c => c.classList.contains('is-active'));
        assert.equal(activeChips.length, 1, `Expected exactly 1 active chip for ${region}`);
        assert.equal(activeChips[0].dataset.cuisine, region);
        for (const c of chips) {
            assert.equal(c.getAttribute('aria-pressed'), String(c === chip));
        }
    }

    // Raw HTML-encoded &amp; inside runCspSafeHandler MUST also resolve cleanly
    a.run(`runCspSafeHandler("setSearchCuisineFilter('Latin American &amp; Caribbean')", {}, { preventDefault() {}, stopPropagation() {} })`);
    assert.equal(a.run('activeSearchCuisineFilter'), 'Latin American & Caribbean');
    assert.equal(a.run('lastSearchResults.length'), 97);

    a.run(`runCspSafeHandler("setSearchCuisineFilter('North American &amp; Oceanian')", {}, { preventDefault() {}, stopPropagation() {} })`);
    assert.equal(a.run('activeSearchCuisineFilter'), 'North American & Oceanian');
    assert.equal(a.run('lastSearchResults.length'), 102);

    // Invalid / empty / null / null-prototype cuisine normalizes back to 'all' and restores #often-logged-panel
    for (const bad of ["'Martian'", "''", 'null', 'undefined', 'Object.create(null)']) {
        a.run(`setSearchCuisineFilter(${bad})`);
        assert.equal(a.run('activeSearchCuisineFilter'), 'all');
        assert.equal(a.document.getElementById('often-logged-panel').classList.contains('hidden'), false);
    }

    // Re-opening search modal resets cuisine, density, and page limit
    a.run('setSearchCuisineFilter("Indian"); loadMoreSearchResults(); setSearchDensityFilter("high_protein");');
    a.run('openFoodSearchModal("dinner")');
    assert.equal(a.run('activeSearchCuisineFilter'), 'all');
    assert.equal(a.run('activeSearchDensityFilter'), 'all');
    assert.equal(a.run('visibleSearchResultLimit'), 30);
});

// ============================================================================
// 2. Composable filtering: cuisine x density x query + fast empty-query path
// ============================================================================
test('F17: composable cuisine + density + query filtering works in every order without calling rustWasm.dedupeFoods on empty query', async () => {
    const a = createApp();
    a.run('openFoodSearchModal("lunch")');
    a.document.getElementById('source-toggle-off').checked = false;
    a.document.getElementById('source-toggle-usda').checked = false;
    a.document.getElementById('source-toggle-ai').checked = false;

    // Spy on rustWasm.dedupeFoods to prove empty-query filter skips expensive 582-item WASM roundtrip
    a.run(`
        globalThis.__dedupeCallCount = 0;
        const __origDedupe = rustWasm.dedupeFoods.bind(rustWasm);
        rustWasm.dedupeFoods = function(foods) {
            globalThis.__dedupeCallCount++;
            return __origDedupe(foods);
        };
    `);

    // (a) Cuisine 'Indian' -> Density 'high_protein'
    a.run('setSearchCuisineFilter("Indian"); setSearchDensityFilter("high_protein");');
    const indianPro = plain(a.run('lastSearchResults'));
    assert.equal(indianPro.length, 493, 'Expected 493 high-protein Indian foods');
    assert.ok(indianPro.every(f => f.region === 'Indian' && (f.protein || 0) >= 5));
    const ratioFirst = indianPro[0].protein / Math.max(1, indianPro[0].calories);
    const ratioLast = indianPro[indianPro.length - 1].protein / Math.max(1, indianPro[indianPro.length - 1].calories);
    assert.ok(ratioFirst >= ratioLast, 'high_protein should sort descending by protein/kcal');

    // (b) Density 'high_fiber' -> Cuisine 'Indian' vs reverse order (identical result set)
    a.run('setSearchCuisineFilter("all"); setSearchDensityFilter("high_fiber"); setSearchCuisineFilter("Indian");');
    const fibThenIndian = plain(a.run('lastSearchResults')).map(f => f.name);
    a.run('setSearchDensityFilter("all"); setSearchCuisineFilter("Indian"); setSearchDensityFilter("high_fiber");');
    const indianThenFib = plain(a.run('lastSearchResults')).map(f => f.name);
    assert.equal(fibThenIndian.length, 401, 'Expected 401 high-fiber Indian foods');
    assert.deepEqual(fibThenIndian, indianThenFib, 'Filter order must not change result set');
    assert.ok(plain(a.run('lastSearchResults')).every(f => f.region === 'Indian' && (f.fiber || 0) >= 2.5));

    // (c) Cuisine 'European' + Density 'low_carb'
    a.run('setSearchCuisineFilter("European"); setSearchDensityFilter("low_carb");');
    const euroLowCarb = plain(a.run('lastSearchResults'));
    assert.equal(euroLowCarb.length, 143, 'Expected 143 low-carb European foods');
    assert.ok(euroLowCarb.every(f => f.region === 'European' && Math.max(0, (f.carbs || 0) - (f.fiber || 0)) <= 12));

    // Assert zero WASM dedupeFoods calls across all empty-query cuisine & density transitions
    assert.equal(a.run('globalThis.__dedupeCallCount'), 0,
        'Empty-query cuisine and density browsing must NOT call rustWasm.dedupeFoods()');

    // (d) 'usuals' + cuisine 'Indian'
    const paneerTikka = plain(a.run('localFoodDatabase.find(f => /Paneer Tikka/i.test(f.name))'));
    const oats = plain(a.run('localFoodDatabase.find(f => f.name === "Rolled Oats (Dry)")'));
    assert.ok(paneerTikka && oats);
    a.run(`logFood(${json(paneerTikka)}, 'lunch', { silent: true }); logFood(${json(oats)}, 'breakfast', { silent: true });`);
    a.run('setSearchCuisineFilter("Indian"); setSearchDensityFilter("usuals");');
    const indianUsuals = plain(a.run('lastSearchResults'));
    assert.equal(indianUsuals.length, 1);
    assert.equal(indianUsuals[0].name, paneerTikka.name);

    // (e) 'custom' + cuisine 'Indian'
    a.run(`
        appState.customPacks = [
            { id: 'c1', name: 'Mom Homemade Paneer', region: 'Indian', cuisine: 'North Indian', calories: 250, protein: 18, carbs: 4, fats: 18, servingSize: 100, servingUnit: 'g' },
            { id: 'c2', name: 'Protein Brownie', region: 'North American & Oceanian', cuisine: 'American', calories: 220, protein: 20, carbs: 22, fats: 7, servingSize: 100, servingUnit: 'g' }
        ];
    `);
    a.run('setSearchCuisineFilter("Indian"); setSearchDensityFilter("custom");');
    const indianCustom = plain(a.run('lastSearchResults'));
    assert.equal(indianCustom.length, 1);
    assert.equal(indianCustom[0].name, 'Mom Homemade Paneer');

    // (f) 3-way composition: query 'paneer' + cuisine 'Indian' + density 'high_protein'
    a.document.getElementById('food-search-input').value = 'paneer';
    a.run('setSearchCuisineFilter("Indian"); setSearchDensityFilter("high_protein");');
    await a.run('triggerMainSearch()');
    const paneerRendered = plain(a.run('lastRenderedFoods'));
    assert.ok(paneerRendered.length >= 4, `Expected >=4 high-protein Indian paneer matches, got ${paneerRendered.length}`);
    assert.ok(paneerRendered.every(f => f.region === 'Indian' && (f.protein || 0) >= 5));

    // (g) Clearing query + returning to 'all' + 'all' restores #often-logged-panel
    a.document.getElementById('food-search-input').value = '';
    a.run('setSearchCuisineFilter("all"); setSearchDensityFilter("all");');
    assert.equal(a.document.getElementById('often-logged-panel').classList.contains('hidden'), false);
    assert.equal(a.document.getElementById('search-results-container').children.length, 0);

    // (h) Unhydrated VM safety (localFoodDatabase.length === 44 before setupLocalStaples)
    const unhydrated = createApp({ bootstrapStaples: false });
    assert.equal(unhydrated.run('localFoodDatabase.length'), 44);
    unhydrated.run('openFoodSearchModal("lunch"); setSearchCuisineFilter("Indian");');
    assert.equal(unhydrated.run('lastSearchResults.length'), 866,
        'Unhydrated VM must still return all 866 Indian foods via searchStaplesByCuisine fallback');

    // (i) Async stale-fetch race: switching to empty-query cuisine browse or reopening modal invalidates in-flight online fetch
    a.run('appState.customPacks = []; openFoodSearchModal("lunch");');
    a.document.getElementById('source-toggle-off').checked = true;
    a.document.getElementById('source-toggle-usda').checked = false;
    a.document.getElementById('source-toggle-ai').checked = false;
    let resolveStaleFetch;
    a.context.fetch = () =>
        new Promise(resolve => {
            resolveStaleFetch = resolve;
        });
    a.document.getElementById('food-search-input').value = 'chicken';
    const pendingSearch = a.run('triggerMainSearch()');
    a.document.getElementById('food-search-input').value = '';
    a.run('setSearchCuisineFilter("Indian")');
    assert.equal(a.run('lastSearchResults.length'), 866);
    resolveStaleFetch({
        ok: true,
        status: 200,
        async json() {
            return {
                products: [
                    {
                        product_name: 'ONLINE STALE CHICKEN NUGGETS',
                        nutriments: {
                            'energy-kcal_100g': 280,
                            proteins_100g: 14,
                            carbohydrates_100g: 18,
                            fat_100g: 16
                        }
                    }
                ]
            };
        }
    });
    await pendingSearch;
    const afterStale = plain(a.run('lastSearchResults'));
    assert.equal(afterStale.length, 866, 'Stale online fetch must NOT clobber empty-query Indian browse');
    assert.ok(afterStale.every(f => f.region === 'Indian'));
    assert.equal(
        a.document.getElementById('search-results-container').children.some(c =>
            String(c.innerHTML || '').includes('ONLINE STALE CHICKEN NUGGETS')
        ),
        false
    );

    // Also verify openFoodSearchModal() invalidates any in-flight search request
    a.run('setSearchCuisineFilter("all")');
    let resolveReopenFetch;
    a.context.fetch = () =>
        new Promise(resolve => {
            resolveReopenFetch = resolve;
        });
    a.document.getElementById('food-search-input').value = 'chicken';
    const pendingReopen = a.run('triggerMainSearch()');
    assert.equal(typeof resolveReopenFetch, 'function', 'Expected online fetch to be in flight');
    a.run('openFoodSearchModal("dinner")');
    resolveReopenFetch({
        ok: true,
        status: 200,
        async json() {
            return {
                products: [
                    {
                        product_name: 'ONLINE STALE REOPEN ITEM',
                        nutriments: {
                            'energy-kcal_100g': 210,
                            proteins_100g: 12,
                            carbohydrates_100g: 15,
                            fat_100g: 10
                        }
                    }
                ]
            };
        }
    });
    await pendingReopen;
    assert.equal(a.run('lastSearchResults.length'), 0, 'openFoodSearchModal must invalidate prior in-flight fetches');
    assert.equal(a.document.getElementById('often-logged-panel').classList.contains('hidden'), false);
    delete a.context.fetch;
});

// ============================================================================
// 3. 30-item pagination, .show-more-btn remaining count & CSP click dispatch
// ============================================================================
test('F17: empty-query cuisine pagination steps by 30, updates remaining count, respects exact boundaries, and prevents strict-CSP double-fire', () => {
    const a = createApp();
    a.run('openFoodSearchModal("lunch")');
    a.run('setSearchCuisineFilter("Indian")');

    const container = a.document.getElementById('search-results-container');
    assert.equal(a.run('lastSearchResults.length'), 866);

    const expectedSteps = [];
    for (let shown = 30; shown < 866; shown += 30) {
        expectedSteps.push([shown, 866 - shown]);
    }

    for (const [rowsExpected, remExpected] of expectedSteps) {
        const rows = container.querySelectorAll('.result');
        const moreBtns = container.querySelectorAll('.show-more-btn');
        assert.equal(rows.length, rowsExpected, `Expected ${rowsExpected} visible rows`);
        assert.equal(moreBtns.length, 1, `Expected 1 Show more button at ${rowsExpected} rows`);
        assert.match(moreBtns[0].textContent, new RegExp(`Show more \\(${remExpected} remaining\\)`));
        assert.equal(moreBtns[0].getAttribute('onclick'), null,
            '.show-more-btn must NOT set inline onclick attribute (strict-CSP compliant)');
        assert.equal(moreBtns[0].getAttribute('data-mf-onclick'), null);
        assert.equal(typeof moreBtns[0].onclick, 'function', '.show-more-btn must bind direct JS .onclick');

        // Advance via direct JS .onclick handler
        moreBtns[0].onclick();
    }

    // Final page: all 866 rows visible and Show more button gone
    assert.equal(container.querySelectorAll('.result').length, 866);
    assert.equal(container.querySelectorAll('.show-more-btn').length, 0);

    // Extra call when already exhausted is a safe no-op
    a.run('loadMoreSearchResults()');
    assert.equal(container.querySelectorAll('.result').length, 866);

    // Multi-step pagination: Southeast Asian (88 items -> 30 -> 60 -> 88)
    a.run('setSearchCuisineFilter("Southeast Asian")');
    assert.equal(a.run('visibleSearchResultLimit'), 30, 'Switching cuisine must reset page limit to 30');
    assert.equal(container.querySelectorAll('.result').length, 30);
    const seaBtn1 = container.querySelector('.show-more-btn');
    assert.ok(seaBtn1);
    assert.match(seaBtn1.textContent, /Show more \(58 remaining\)/);
    seaBtn1.onclick();
    assert.equal(container.querySelectorAll('.result').length, 60);
    const seaBtn2 = container.querySelector('.show-more-btn');
    assert.ok(seaBtn2);
    assert.match(seaBtn2.textContent, /Show more \(28 remaining\)/);
    seaBtn2.onclick();
    assert.equal(container.querySelectorAll('.result').length, 88);
    assert.equal(container.querySelectorAll('.show-more-btn').length, 0);

    // Multi-step pagination: Middle Eastern (76) & African (76) -> 2 Show more steps (30 -> 60 -> 76)
    for (const [reg, total] of [['Middle Eastern', 76], ['African', 76]]) {
        a.run(`setSearchCuisineFilter(${json(reg)})`);
        assert.equal(container.querySelectorAll('.result').length, 30);
        const btn1 = container.querySelector('.show-more-btn');
        assert.ok(btn1, `${reg} (${total} items) must show Show more button`);
        assert.match(btn1.textContent, new RegExp(`Show more \\(${total - 30} remaining\\)`));
        btn1.onclick();
        assert.equal(container.querySelectorAll('.result').length, 60);
        const btn2 = container.querySelector('.show-more-btn');
        assert.ok(btn2, `${reg} (${total} items) must show second Show more button`);
        assert.match(btn2.textContent, new RegExp(`Show more \\(${total - 60} remaining\\)`));
        btn2.onclick();
        assert.equal(container.querySelectorAll('.result').length, total);
        assert.equal(container.querySelectorAll('.show-more-btn').length, 0);
    }

    // 1-step pagination: South Asian (46 items -> 30 -> 46)
    a.run('setSearchCuisineFilter("South Asian")');
    assert.equal(container.querySelectorAll('.result').length, 30);
    const saBtn = container.querySelector('.show-more-btn');
    assert.ok(saBtn, 'South Asian (46 items) must show Show more button');
    assert.match(saBtn.textContent, /Show more \(16 remaining\)/);
    saBtn.onclick();
    assert.equal(container.querySelectorAll('.result').length, 46);
    assert.equal(container.querySelectorAll('.show-more-btn').length, 0);

    // Below 30 boundary: South Asian + high_fiber -> NO Show more button
    a.run('setSearchDensityFilter("high_fiber")');
    const saFiberCount = container.querySelectorAll('.result').length;
    assert.ok(saFiberCount > 0 && saFiberCount <= 30, `Expected 1..30 South Asian high-fiber items, got ${saFiberCount}`);
    assert.equal(container.querySelectorAll('.show-more-btn').length, 0);
    a.run('setSearchDensityFilter("all")');

    // Verify StubElement models HTML §8.1.7.2: removeAttribute('onclick') clears .onclick = null
    const specProbe = a.document.createElement('button');
    specProbe.setAttribute('onclick', 'noop()');
    specProbe.onclick = () => {};
    specProbe.removeAttribute('onclick');
    assert.equal(specProbe.onclick, null, 'StubElement.removeAttribute("onclick") must clear .onclick per HTML §8.1.7.2');

    // Verify strict-CSP migration does NOT touch .show-more-btn's direct .onclick handler, and runCspSafeHandler also works
    a.run('setSearchCuisineFilter("Indian")');
    const indianMoreBtn = container.querySelector('.show-more-btn');
    assert.equal(indianMoreBtn.getAttribute('onclick'), null);
    assert.equal(typeof indianMoreBtn.onclick, 'function');
    a.context.__testBtn = indianMoreBtn;
    a.run('migrateInlineHandlersOnElement(__testBtn)');
    delete a.context.__testBtn;
    assert.equal(indianMoreBtn.getAttribute('onclick'), null);
    assert.equal(indianMoreBtn.getAttribute('data-mf-onclick'), null);
    assert.equal(typeof indianMoreBtn.onclick, 'function',
        'Strict-CSP migration must leave direct JS .onclick intact on .show-more-btn');
    indianMoreBtn.onclick();
    assert.equal(container.querySelectorAll('.result').length, 60, 'Direct .onclick fires cleanly once (30 -> 60)');

    // Pinning/unpinning via #modal-food-review toggleReviewFavorite() on page 2 (60 rows) must sync search row star & preserve 60 rows
    const food36 = plain(a.run('lastRenderedFoods[35]'));
    assert.ok(food36 && food36.name);
    assert.equal(container.querySelectorAll('.result')[35].innerHTML.includes('result-fav is-active'), false);
    a.run(`openFoodReview(${json(food36)}, { meal: 'lunch', closeSearchOnAdd: true }); toggleReviewFavorite();`);
    assert.equal(a.run(`isFavoriteFood(${json(food36)})`), true);
    assert.equal(container.querySelectorAll('.result').length, 60,
        'toggleReviewFavorite() must preserve visibleSearchResultLimit (60 rows)');
    assert.equal(container.querySelectorAll('.result')[35].innerHTML.includes('result-fav is-active'), true,
        'Row #36 star button must become active after toggleReviewFavorite() pin');
    assert.equal(container.querySelectorAll('.result')[35].innerHTML.includes('aria-pressed="true"'), true);
    a.run('toggleReviewFavorite()');
    assert.equal(a.run(`isFavoriteFood(${json(food36)})`), false);
    assert.equal(container.querySelectorAll('.result').length, 60);
    assert.equal(container.querySelectorAll('.result')[35].innerHTML.includes('result-fav is-active'), false,
        'Row #36 star button must clear active state after toggleReviewFavorite() unpin');
    a.run('closeFoodReview()');

    // Globally exposed loadMoreSearchResults() also works cleanly via runCspSafeHandler (60 -> 90)
    a.context.__testBtn = container.querySelector('.show-more-btn');
    a.run(`runCspSafeHandler('loadMoreSearchResults()', __testBtn, { preventDefault() {}, stopPropagation() {} })`);
    delete a.context.__testBtn;
    assert.equal(container.querySelectorAll('.result').length, 90);
});

// ============================================================================
// 4. Cuisine-scoped text queries not crowded out by global 25-item cap
// ============================================================================
test('F17: cuisine-scoped text queries bypass global 25-item cap and re-query when switching cuisines', async () => {
    const a = createApp();
    a.run('openFoodSearchModal("dinner")');
    a.document.getElementById('source-toggle-off').checked = false;
    a.document.getElementById('source-toggle-usda').checked = false;
    a.document.getElementById('source-toggle-ai').checked = false;

    // 'chicken' in Indian -> 83 matches (global top-25 only contains a subset)
    a.document.getElementById('food-search-input').value = 'chicken';
    a.run('setSearchCuisineFilter("Indian")');
    await a.run('triggerMainSearch()');
    const indianChicken = plain(a.run('lastSearchResults'));
    assert.equal(indianChicken.length, 83, `Expected 83 Indian chicken dishes, got ${indianChicken.length}`);
    assert.ok(indianChicken.every(f => f.region === 'Indian'));

    // Switching cuisine while query stays non-empty re-queries full 2,000-food index
    a.run('setSearchCuisineFilter("East Asian")');
    const eaChicken = plain(a.run('lastSearchResults'));
    assert.ok(eaChicken.length >= 3, `Expected >=3 East Asian chicken dishes, got ${eaChicken.length}`);
    assert.ok(eaChicken.every(f => f.region === 'East Asian'));

    // Switching back to 'all' brings back multi-region matches
    a.run('setSearchCuisineFilter("all")');
    const allChicken = plain(a.run('lastSearchResults'));
    assert.ok(allChicken.length > indianChicken.length, 'Switching back to all must surface global chicken dishes');

    // 'rice' in East Asian -> 20 matches
    a.document.getElementById('food-search-input').value = 'rice';
    a.run('setSearchCuisineFilter("East Asian")');
    await a.run('triggerMainSearch()');
    const eaRice = plain(a.run('lastSearchResults'));
    assert.equal(eaRice.length, 20, `Expected 20 East Asian rice dishes, got ${eaRice.length}`);
    assert.ok(eaRice.every(f => f.region === 'East Asian'));

    // 'curry' in Indian -> 135 matches
    a.document.getElementById('food-search-input').value = 'curry';
    a.run('setSearchCuisineFilter("Indian")');
    await a.run('triggerMainSearch()');
    const indianCurry = plain(a.run('lastSearchResults'));
    assert.equal(indianCurry.length, 135, `Expected 135 Indian curries, got ${indianCurry.length}`);
    assert.ok(indianCurry.every(f => f.region === 'Indian'));
});

// ============================================================================
// 5. Cuisine badges in search rows & #review-badges + XSS escaping
// ============================================================================
test('F17: <span class="badge cuisine"> renders on regional foods, omits Global Staples, and HTML-escapes XSS payloads', () => {
    const a = createApp();
    const container = a.document.getElementById('search-results-container');

    // Indian foods show authentic regional cuisine badges
    a.run('openFoodSearchModal("lunch"); setSearchCuisineFilter("Indian");');
    const indianRows = container.querySelectorAll('.result');
    assert.equal(indianRows.length, 30);
    assert.ok(indianRows.every(r => /<span class="badge cuisine">[^<]+<\/span>/.test(r.innerHTML)),
        'Every Indian food row must render a cuisine badge');

    // Global Staple rows must NOT render a noisy cuisine badge
    a.run('setSearchCuisineFilter("Global Staple");');
    const stapleRows = container.querySelectorAll('.result');
    assert.equal(stapleRows.length, 30);
    assert.ok(stapleRows.every(r => !r.innerHTML.includes('badge cuisine')),
        'Global Staple rows must NOT render <span class="badge cuisine">');

    // #review-badges for Butter Chicken (North Indian) vs Rolled Oats (Global Staple)
    const butterChicken = plain(a.run('localFoodDatabase.find(f => /Butter Chicken/i.test(f.name))'));
    assert.ok(butterChicken);
    a.run(`openFoodReview(${json(butterChicken)})`);
    assert.match(a.document.getElementById('review-badges').innerHTML, /<span class="badge cuisine">North Indian<\/span>/);

    const rolledOats = plain(a.run('localFoodDatabase.find(f => f.name === "Rolled Oats (Dry)")'));
    assert.ok(rolledOats);
    a.run(`openFoodReview(${json(rolledOats)})`);
    assert.equal(a.document.getElementById('review-badges').innerHTML.includes('badge cuisine'), false);

    // XSS / ampersand escaping in both search row and #review-badges
    const xssFood = {
        id: 'xss-1',
        name: 'Adversarial Dish',
        cuisine: 'A & B <script>alert(1)</script>',
        region: 'Latin American & Caribbean',
        calories: 200,
        protein: 12,
        carbs: 20,
        fats: 8,
        servingSize: 100,
        servingUnit: 'g'
    };
    a.run(`renderSearchResults([${json(xssFood)}]); openFoodReview(${json(xssFood)});`);
    const rowHtml = container.querySelector('.result').innerHTML;
    const reviewBadgesHtml = a.document.getElementById('review-badges').innerHTML;
    for (const html of [rowHtml, reviewBadgesHtml]) {
        assert.ok(html.includes('<span class="badge cuisine">A &amp; B &lt;script&gt;alert(1)&lt;/script&gt;</span>'),
            `Expected escaped cuisine badge in: ${html}`);
        assert.equal(html.includes('<script>'), false, 'Unescaped <script> tag must never appear');
    }
});

// ============================================================================
// 6. Clean subtitles across Review, Diary & Nutrition Label (all 52 NDB stores)
// ============================================================================
test('F17: zero NDB/generic store strings leak across #review-brand, Diary rows, or #label-food-brand while commercial brands stay intact', () => {
    const a = createApp();
    const allFoods = plain(a.run('localFoodDatabase'));
    assert.equal(allFoods.length, 2000);

    // Collect 1 representative food for every distinct built-in store
    const byStore = new Map();
    for (const f of allFoods) {
        if (!byStore.has(f.store)) byStore.set(f.store, f);
    }
    assert.ok(byStore.size >= 53, `Expected >= 53 distinct built-in store strings, got ${byStore.size}`);

    let suppressedChecked = 0;
    for (const [store, food] of byStore.entries()) {
        if (store === 'Costco / Kirkland') continue;
        suppressedChecked++;

        // 1. Food Review modal (#review-brand)
        a.run(`openFoodReview(${json(food)})`);
        assert.equal(a.document.getElementById('review-brand').innerText, '',
            `NDB/generic store "${store}" leaked into #review-brand`);

        // 2. Nutrition Facts modal (#label-food-brand)
        a.run(`renderNutritionLabel(${json(food)})`);
        assert.equal(a.document.getElementById('label-food-brand').innerText, '',
            `NDB/generic store "${store}" leaked into #label-food-brand`);

        // 3. Diary meal entry row (.entry)
        a.run(`appState.dailyLogs = {}; logFood(${json(food)}, 'lunch', { silent: true });`);
        const lunchList = a.document.getElementById('logged-list-lunch');
        assert.equal(lunchList.children.length, 1);
        assert.equal(lunchList.children[0].innerHTML.includes(store), false,
            `NDB/generic store "${store}" leaked into Diary entry HTML`);
    }
    assert.equal(suppressedChecked, byStore.size - 1, 'Must verify every distinct built-in NDB/generic store value');

    // Internal AI estimate & year-suffixed NDB strings must remain suppressed
    for (const hiddenStore of ['AI', 'AI estimate', 'AI photo estimate', 'AI label', 'IFCT 2017']) {
        assert.equal(a.run(`isHiddenGenericOrNdbStore(${json(hiddenStore)})`), true,
            `Expected internal store "${hiddenStore}" to be suppressed`);
    }

    // Commercial & user brands (including "AI ..." brands!) MUST be preserved verbatim across all 3 surfaces
    const kirkland = allFoods.find(f => f.store === 'Costco / Kirkland');
    assert.ok(kirkland);

    const preservedCases = [
        [kirkland, 'Costco / Kirkland'],
        [{ name: 'PC Blue Menu Oats', store: "President's Choice", calories: 150, protein: 5, carbs: 27, fats: 3, servingSize: 40, servingUnit: 'g' }, "President's Choice"],
        [{ name: 'Greek Yogurt Plain', store: 'Open Food Facts', brand: 'Chobani', calories: 90, protein: 16, carbs: 6, fats: 0, servingSize: 150, servingUnit: 'g' }, 'Chobani'],
        [{ name: 'Aloo Bhujia', store: "Haldiram's", calories: 180, protein: 4, carbs: 14, fats: 12, servingSize: 30, servingUnit: 'g' }, "Haldiram's"],
        [{ name: 'Fruit Bar', store: 'Airheads', calories: 60, protein: 0, carbs: 14, fats: 0, servingSize: 16, servingUnit: 'g' }, 'Airheads'],
        [{ name: 'Crunchy Taco', store: 'Taco Bell', calories: 170, protein: 8, carbs: 13, fats: 9, servingSize: 78, servingUnit: 'g' }, 'Taco Bell'],
        [{ name: 'Whey Isolate', store: 'Open Food Facts', brand: 'AI Fitness', calories: 120, protein: 25, carbs: 2, fats: 1, servingSize: 30, servingUnit: 'g' }, 'AI Fitness'],
        [{ name: 'Plant Bar', store: 'AI Foods', calories: 200, protein: 15, carbs: 20, fats: 7, servingSize: 50, servingUnit: 'g' }, 'AI Foods'],
        [{ name: 'Recover Pro', store: 'Open Food Facts', brand: 'AI Sports Nutrition', calories: 40, protein: 10, carbs: 0, fats: 0, servingSize: 12, servingUnit: 'g' }, 'AI Sports Nutrition']
    ];

    for (const [food, expectedBrand] of preservedCases) {
        a.run(`openFoodReview(${json(food)})`);
        assert.equal(a.document.getElementById('review-brand').innerText, expectedBrand);

        a.run(`renderNutritionLabel(${json(food)})`);
        assert.equal(a.document.getElementById('label-food-brand').innerText, expectedBrand);

        a.run(`appState.dailyLogs = {}; logFood(${json(food)}, 'dinner', { silent: true });`);
        const dinnerHtml = a.document.getElementById('logged-list-dinner').children[0].innerHTML;
        const escapedBrand = expectedBrand.replace(/&/g, '&amp;').replace(/'/g, '&#39;');
        assert.ok(dinnerHtml.includes(expectedBrand) || dinnerHtml.includes(escapedBrand),
            `Commercial brand "${expectedBrand}" missing from Diary entry HTML: ${dinnerHtml}`);
    }

    // Whitespace-only food.brand must NOT attach an empty brand: "" property on the logged diary entry
    const wsFood = {
        name: 'Plain Boiled Egg',
        store: 'Generic Staple',
        brand: '   ',
        calories: 78,
        protein: 6.3,
        carbs: 0.6,
        fats: 5.3,
        servingSize: 50,
        servingUnit: 'g'
    };
    a.run(`appState.dailyLogs = {}; logFood(${json(wsFood)}, 'breakfast', { silent: true });`);
    const loggedWs = plain(a.run('appState.dailyLogs[appState.currentDate].meals.breakfast[0]'));
    assert.equal(Object.prototype.hasOwnProperty.call(loggedWs, 'brand'), false,
        'Whitespace-only food.brand must not leave an empty brand property on logged entry');
});

// ============================================================================
// 7. Describe Meal Indian example chip (CSP click + NLP parse) & placeholder
// ============================================================================
test('F18: Describe Meal Indian example chip parses & logs offline via CSP handler and search placeholder highlights global foods', () => {
    const a = createApp();

    // Updated #food-search-input placeholder
    const placeholder = a.document.getElementById('food-search-input').getAttribute('placeholder') || '';
    assert.match(placeholder, /(?:63,000|1,[0-9]00)\+.*Indian/i);
    assert.match(placeholder, /world foods/i);

    // Verify all 4 example chips inside #modal-describe-meal (3 legacy + 1 Indian thali)
    const modal = a.document.getElementById('modal-describe-meal');
    const chips = modal.querySelectorAll('.describe-examples button');
    assert.equal(chips.length, 4, 'Expected 4 example chips in #modal-describe-meal');
    const indianChip = chips.find(b => /indian/i.test(b.textContent));
    assert.ok(indianChip, 'Expected Indian thali example chip in #modal-describe-meal');

    // Open modal and dispatch Indian chip via CSP-safe handler
    a.run('openDescribeModal("lunch")');
    a.clickCsp(indianChip);

    const textareaVal = a.document.getElementById('describe-meal-textarea').value;
    assert.equal(textareaVal, '2 rotis, 1 katori dal tadka, 100g paneer');
    assert.equal(a.document.getElementById('describe-offline-preview').classList.contains('hidden'), false,
        'Offline preview tray must be visible after clicking Indian thali chip');

    const parsed = plain(a.run(`parseNaturalMeal(${json(textareaVal)})`));
    const matched = parsed.items.filter(i => i.matched);
    assert.equal(matched.length, 3, 'Expected all 3 Indian items parsed offline');
    assert.match(matched[0].food.name, /Roti|Chapati/i);
    assert.match(matched[1].food.name, /Dal Tadka/i);
    assert.match(matched[2].food.name, /Paneer/i);
    assert.ok(parsed.totals.calories >= 500 && parsed.totals.calories <= 800);
    assert.ok(parsed.totals.protein >= 25);

    // Log the parsed offline meal into lunch
    a.run('logDescribeOfflineMeal()');
    const lunchEntries = plain(a.run('appState.dailyLogs[appState.currentDate].meals.lunch'));
    assert.equal(lunchEntries.length, 3);
});

// ============================================================================
// 8. shouldTreatAsNaturalMeal precision matrix (Indian & global units)
// ============================================================================
test('F18: shouldTreatAsNaturalMeal accurately detects Indian/global meal phrases without false positives on plain queries', () => {
    const a = createApp();

    const mustBeTrue = [
        '1 katori dal tadka',
        '2 katoris rajma',
        'dal 1 katori',
        '1katori dal',
        'dal 1.5 katoris',
        'dal ½ katori',
        'katori of dal',
        '1 bowl ramen',
        '2 bowls pho bo',
        'bowl of ramen',
        '1 plate biryani',
        '1 thali',
        '1 glass lassi',
        '2 mugs masala chai',
        '2 ladles sambar',
        '1 karchhi dal',
        '3 skewers yakitori',
        '2 rolls sushi',
        '6 dumplings',
        '2 rotis',
        'had 2 rotis',
        '2 ROTIS',
        '3 chapatis',
        '2 parathas',
        '1 naan',
        '3 idlis',
        '2 dosas',
        '2 samosas',
        '6 momos',
        '2 tacos',
        '2 empanadas',
        '2 arepas',
        '1 croissant',
        '4 falafels',
        '100g paneer',
        'paneer 100g',
        'dal and rice',
        'idli with sambar',
        'dosa for breakfast'
    ];

    const mustBeFalse = [
        '',
        '   ',
        ',',
        '+',
        '123',
        '2 3',
        'and',
        'with',
        'chick',
        'chicken 65',
        'dal tadka',
        'masala dosa',
        'paneer tikka',
        'butter chicken',
        'chicken biryani',
        'pho bo',
        'pad thai',
        'jollof rice',
        'ramen',
        'tiramisu',
        'katori',
        'bowl',
        'plate',
        'thali',
        'roti',
        'rotis',
        'samosa',
        'taco',
        'greek yogurt',
        '2% milk',
        '0% greek yogurt',
        '70% dark chocolate',
        'vitamin b12'
    ];

    for (const phrase of mustBeTrue) {
        assert.equal(a.run(`shouldTreatAsNaturalMeal(${json(phrase)})`), true,
            `Expected shouldTreatAsNaturalMeal(${json(phrase)}) === true`);
    }
    for (const query of mustBeFalse) {
        assert.equal(a.run(`shouldTreatAsNaturalMeal(${json(query)})`), false,
            `Expected shouldTreatAsNaturalMeal(${json(query)}) === false`);
    }

    // ReDoS latency regression guard: adversarial 10k-20k char inputs must run in O(N) (< 15 ms, zero quadratic backtracking)
    const shouldTreatFn = a.run('shouldTreatAsNaturalMeal');
    const redosPayloads = [
        'x'.repeat(10000),
        '('.repeat(10000),
        '1'.repeat(5000) + '/' + '1'.repeat(4998) + 'a',
        'a'.repeat(5000) + ' ' + 'b'.repeat(4999),
        'x'.repeat(20000)
    ];
    for (const payload of redosPayloads) {
        const t0 = process.hrtime.bigint();
        const res = shouldTreatFn(payload);
        const elapsedMs = Number(process.hrtime.bigint() - t0) / 1e6;
        assert.equal(res, false);
        assert.ok(elapsedMs < 15,
            `shouldTreatAsNaturalMeal ReDoS latency regression: ${elapsedMs.toFixed(2)} ms on ${payload.length}-char payload`);
    }
});

// ============================================================================
// 9. categorizeGroceryFood Indian & global coverage + collision & legacy safety
// ============================================================================
test('F18: categorizeGroceryFood categorizes Indian & global foods (typed and untyped) cleanly without collisions', () => {
    const a = createApp();
    const cat = food => a.run(`categorizeGroceryFood(${json(food)})`);

    const untypedMatrix = {
        dairy: [
            'Paneer',
            'Dahi',
            'Curd',
            'Labneh',
            'Brie',
            'Palak Paneer',
            'Raita',
            'Halloumi',
            'Queso Fresco',
            'Greek Yogurt',
            'Gulab Jamun',
            'Gulab Jamun (Milk Solid Dumpling in Syrup)',
            'Rasgulla',
            'Rasgulla (Spongy Chhena Ball in Syrup)',
            'Rasmalai',
            'Dahi Vada',
            'Dahi Vada / Dahi Bhalla (Lentil Dumplings in Curd)'
        ],
        protein: [
            'Soya Chunks',
            'Macher Jhol',
            'Butter Chicken',
            'Chicken Biryani',
            'Biltong',
            'Peruvian Ceviche',
            'Jamaican Jerk Chicken',
            'Mutton Rogan Josh',
            'Keema Matar',
            'Seekh Kebab',
            'Shawarma',
            'Bulgogi',
            'Tofu',
            'Chicken Breast'
        ],
        grains: [
            'Poha',
            'Kanda Poha',
            'Basmati Rice',
            'Roti',
            'Ghee Roti / Butter Chapati',
            'Chapati',
            'Naan',
            'Butter Naan',
            'Garlic Naan',
            'Paratha',
            'Aloo Paratha',
            'Idli',
            'Dosa',
            'Masala Dosa',
            'Rava Upma',
            'Whole Wheat Atta',
            'Sooji',
            'Ragi',
            'Jowar',
            'Bajra',
            'Injera',
            'Couscous',
            'Udon',
            'Ramen',
            'Soba',
            'Arepa',
            'Corn Tortilla',
            'Bánh Mì',
            'Pão de Queijo',
            'Rolled Oats'
        ],
        produce: [
            'Plantain',
            'Bhindi',
            'Bhindi Masala',
            'Palak',
            'Aloo Gobi',
            'Baingan Bharta',
            'Avial',
            'Methi',
            'Taro',
            'Cassava',
            'Yam',
            'Kimchi',
            'Sauerkraut',
            'Bok Choy',
            'Blueberries',
            'Peach',
            'Peach, Yellow (Raw)',
            'Radishes',
            'Brussels Sprouts (Baked)'
        ],
        pantry: [
            'Ghee',
            'Clarified Butter',
            'Mango Lassi',
            'Chaas',
            'Dal Tadka',
            'Toor Dal',
            'Moong Dal',
            'Rajma',
            'Chole',
            'Besan',
            'Sattu',
            'Miso Paste',
            'Tahini',
            'Gochujang',
            'Sambal Oelek',
            'Tomato Chutney',
            'Mango Pickle (Achaar)',
            'Tamarind',
            'Garam Masala',
            'Jaggery',
            'Masala Chai',
            'Filter Coffee',
            'Extra Virgin Olive Oil',
            'Peanut Butter',
            'Omega-3 Fish Oil (1000 mg)',
            'Fish Oil Capsule',
            'Cod Liver Oil'
        ]
    };

    for (const [expectedAisle, names] of Object.entries(untypedMatrix)) {
        for (const name of names) {
            assert.equal(cat({ name }), expectedAisle, `Untyped "${name}" expected "${expectedAisle}"`);
        }
    }

    // Typed DB items must match identical aisles (including Soya Chunks type: 'Legume' -> 'protein' and Indian dairy sweets -> 'dairy'!)
    const dbChecks = [
        [/Soya Chunks \/ Textured Soy Protein \(Dry\)/i, 'protein'],
        [/Soya Chunks \(Boiled \/ Rehydrated\)/i, 'protein'],
        [/Ghee \(Clarified Butter\)/i, 'pantry'],
        [/Omega-3 Fish Oil/i, 'pantry'],
        [/Paneer \(Indian Cheese\)/i, 'dairy'],
        [/Dahi \(Plain Indian Curd\)/i, 'dairy'],
        [/Palak Paneer/i, 'dairy'],
        [/Gulab Jamun/i, 'dairy'],
        [/Rasgulla/i, 'dairy'],
        [/Rasmalai/i, 'dairy'],
        [/Dahi Vada/i, 'dairy'],
        [/Macher Jhol/i, 'protein'],
        [/Butter Chicken/i, 'protein'],
        [/Butter Naan/i, 'grains'],
        [/Garlic Naan/i, 'grains'],
        [/Aloo Paratha/i, 'grains'],
        [/Masala Dosa/i, 'grains'],
        [/Aloo Gobi/i, 'produce'],
        [/Bhindi Masala/i, 'produce'],
        [/Peach, Yellow/i, 'produce'],
        [/Brussels Sprouts/i, 'produce'],
        [/Toor Dal/i, 'pantry'],
        [/Besan/i, 'pantry'],
        [/Masala Chai/i, 'pantry']
    ];
    const allDb = plain(a.run('localFoodDatabase'));
    for (const [rx, expectedAisle] of dbChecks) {
        const match = allDb.find(f => rx.test(f.name));
        assert.ok(match, `Expected DB food matching ${rx}`);
        assert.equal(cat(match), expectedAisle, `Typed DB food "${match.name}" (type=${match.type}) expected "${expectedAisle}"`);
    }

    // Null / malformed / unknown inputs safely fall back to 'other'
    assert.equal(a.run('categorizeGroceryFood(null)'), 'other');
    assert.equal(a.run('categorizeGroceryFood(undefined)'), 'other');
    assert.equal(cat({}), 'other');
    assert.equal(cat({ name: '' }), 'other');
    assert.equal(cat({ name: 'Unrecognized Mystery Dish' }), 'other');

    // End-to-end Smart Grocery generation on an Indian meal day
    const roti = allDb.find(f => /Roti \/ Chapati/i.test(f.name));
    const paneer = allDb.find(f => /Paneer \(Indian Cheese\)/i.test(f.name));
    const dal = allDb.find(f => /Dal Tadka/i.test(f.name));
    const bhindi = allDb.find(f => /Bhindi Masala/i.test(f.name));
    a.run(`
        logFood(${json(roti)}, 'lunch', { silent: true });
        logFood(${json(paneer)}, 'lunch', { silent: true });
        logFood(${json(dal)}, 'dinner', { silent: true });
        logFood(${json(bhindi)}, 'dinner', { silent: true });
        generateGroceryList('today');
    `);
    const list = plain(a.run('appState.groceryList'));
    const byName = Object.fromEntries(list.map(i => [i.name, i.category]));
    assert.equal(byName[roti.name], 'grains');
    assert.equal(byName[paneer.name], 'dairy');
    assert.equal(byName[dal.name], 'pantry');
    assert.equal(byName[bhindi.name], 'produce');
});

// ============================================================================
// 10. Genuine strict-CSP fallback (WebAssembly = undefined & CompileError) parity
// ============================================================================
test('F17-F19: strict-CSP JS fallback (WebAssembly undefined & CompileError) maintains 100% UI parity with WASM', async () => {
    const wasmApp = createApp({ wasmMode: 'wasm' });
    assert.equal(wasmApp.run('typeof rustWasm.raw?.wasm_alloc'), 'function', 'WASM VM should use real Rust WASM');

    // Collect WASM baselines
    wasmApp.run('openFoodSearchModal("lunch"); setSearchCuisineFilter("Indian"); setSearchDensityFilter("high_protein");');
    const wasmIndianPro = plain(wasmApp.run('lastSearchResults')).map(f => f.name);
    wasmApp.document.getElementById('source-toggle-off').checked = false;
    wasmApp.document.getElementById('source-toggle-usda').checked = false;
    wasmApp.document.getElementById('source-toggle-ai').checked = false;
    wasmApp.document.getElementById('food-search-input').value = 'chicken';
    wasmApp.run('setSearchDensityFilter("all"); setSearchCuisineFilter("Indian");');
    await wasmApp.run('triggerMainSearch()');
    const wasmIndianChicken = plain(wasmApp.run('lastSearchResults')).map(f => f.name);
    const wasmDescribe = plain(wasmApp.run(`parseNaturalMeal('2 rotis, 1 katori dal tadka, 100g paneer')`));

    for (const mode of ['undefined', 'compile-error']) {
        const fb = createApp({ wasmMode: mode });
        assert.notEqual(fb.run('typeof rustWasm.raw?.wasm_alloc'), 'function',
            `Expected pure-TS fallback engine in wasmMode=${mode}`);
        assert.equal(fb.run('localFoodDatabase.length'), 2000);

        fb.run('openFoodSearchModal("lunch")');
        const chips = fb.document.getElementById('search-cuisine-chips').querySelectorAll('button[data-cuisine]');
        assert.equal(chips.length, 11);
        for (const chip of chips) {
            fb.clickCsp(chip);
            assert.equal(fb.run('activeSearchCuisineFilter'), chip.dataset.cuisine);
        }

        // Pagination parity (direct JS .onclick survives strict-CSP migration cleanly)
        fb.run('setSearchCuisineFilter("Indian")');
        const container = fb.document.getElementById('search-results-container');
        assert.equal(container.querySelectorAll('.result').length, 30);
        const fbMoreBtn = container.querySelector('.show-more-btn');
        assert.match(fbMoreBtn.textContent, /836 remaining/);
        assert.equal(fbMoreBtn.getAttribute('onclick'), null);
        assert.equal(typeof fbMoreBtn.onclick, 'function');
        fb.context.__testBtn = fbMoreBtn;
        fb.run('migrateInlineHandlersOnElement(__testBtn)');
        delete fb.context.__testBtn;
        assert.equal(typeof fbMoreBtn.onclick, 'function');
        fbMoreBtn.onclick();
        assert.equal(container.querySelectorAll('.result').length, 60);
        assert.match(container.querySelector('.show-more-btn').textContent, /806 remaining/);

        // Composable Indian + high_protein exact name-list parity
        fb.run('setSearchDensityFilter("high_protein")');
        assert.deepEqual(plain(fb.run('lastSearchResults')).map(f => f.name), wasmIndianPro);

        // Cuisine-scoped text query 'chicken' in Indian exact parity
        fb.document.getElementById('source-toggle-off').checked = false;
        fb.document.getElementById('source-toggle-usda').checked = false;
        fb.document.getElementById('source-toggle-ai').checked = false;
        fb.document.getElementById('food-search-input').value = 'chicken';
        fb.run('setSearchDensityFilter("all"); setSearchCuisineFilter("Indian");');
        await fb.run('triggerMainSearch()');
        assert.deepEqual(plain(fb.run('lastSearchResults')).map(f => f.name), wasmIndianChicken);

        // Badge + clean subtitle parity
        const butterChicken = plain(fb.run('localFoodDatabase.find(f => /Butter Chicken/i.test(f.name))'));
        fb.run(`openFoodReview(${json(butterChicken)})`);
        assert.match(fb.document.getElementById('review-badges').innerHTML, /<span class="badge cuisine">North Indian<\/span>/);
        assert.equal(fb.document.getElementById('review-brand').innerText, '');

        // Describe Meal Indian chip parity
        const indianChip = fb.document
            .getElementById('modal-describe-meal')
            .querySelectorAll('.describe-examples button')
            .find(b => /indian/i.test(b.textContent));
        fb.run('openDescribeModal("dinner")');
        fb.clickCsp(indianChip);
        const fbDescribe = plain(fb.run(`parseNaturalMeal(${json(fb.document.getElementById('describe-meal-textarea').value)})`));
        assert.equal(fbDescribe.items.filter(i => i.matched).length, 3);
        assert.equal(
            fbDescribe.items.filter(i => i.matched).length,
            wasmDescribe.items.filter(i => i.matched).length
        );
        assert.deepEqual(
            fbDescribe.items.map(i => i.food.name),
            wasmDescribe.items.map(i => i.food.name)
        );
        assert.equal(fbDescribe.totals.calories, wasmDescribe.totals.calories);
        assert.equal(fbDescribe.totals.protein, wasmDescribe.totals.protein);

        // NLP trigger & grocery categorizer parity
        assert.equal(fb.run('shouldTreatAsNaturalMeal("2 rotis, 1 katori dal tadka")'), true);
        assert.equal(fb.run('categorizeGroceryFood({ name: "Soya Chunks (Dry, TVP)", type: "Legume" })'), 'protein');
        assert.equal(fb.run('categorizeGroceryFood({ name: "Butter Naan" })'), 'grains');
    }
});

// ============================================================================
// 11. CSS & Zero-CDN Design System Guardrails
// ============================================================================
test('F17/F19: styles/app.css and index.html satisfy mobile-first CSS, zero-CDN, zero-FA, and zero-purple M4 guardrails', () => {
    const css = fs.readFileSync(path.join(ROOT, 'styles', 'app.css'), 'utf8');
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

    // Required M4 selectors & mobile touch target / scrollbar hiding
    assert.match(css, /\.badge\.cuisine\s*\{/);
    assert.match(css, /\.cuisine-chips\s*\{[\s\S]*?scrollbar-width:\s*none;/);
    assert.match(css, /\.cuisine-chips::-webkit-scrollbar\s*\{\s*display:\s*none;\s*\}/);
    assert.match(css, /\.show-more-btn\s*\{[\s\S]*?min-height:\s*44px;/);

    // Core theme invariants preserved
    assert.match(css, /--kcal:\s*#34c759/i);
    assert.match(css, /--ai:\s*#(9a6324|d49b4b|d97706|f59e0b)/i);
    assert.doesNotMatch(css, /#af52de|#bf5af2/i);

    // M4 CSS rules placed BEFORE v3.3 SIMPLE MOBILE MODE and contain ZERO purple/violet
    const simpleModeIdx = css.indexOf('v3.3 SIMPLE MOBILE MODE');
    assert.ok(simpleModeIdx > 0);
    assert.ok(css.indexOf('.badge.cuisine') < simpleModeIdx);
    assert.ok(css.indexOf('.cuisine-chips') < simpleModeIdx);
    assert.ok(css.indexOf('.show-more-btn') < simpleModeIdx);

    const m4Blocks = [
        ...(css.match(/\.badge\.cuisine[\s\S]*?\}/g) || []),
        ...(css.match(/\.cuisine-chips[^{]*\{[\s\S]*?\}/g) || []),
        ...(css.match(/\.show-more-btn[^{]*\{[\s\S]*?\}/g) || [])
    ].join('\n');
    assert.ok(m4Blocks.length > 200, 'Expected non-empty M4 CSS blocks');
    assert.doesNotMatch(
        m4Blocks,
        /purple|violet|#a352dc|#b65ef0|#8b5cf6|#7c3aed|#9333ea|#a855f7|#c084fc/i,
        'M4 CSS additions must contain zero purple/violet accents'
    );

    // Zero external CDNs & zero FontAwesome tags
    const cdnRe = /cdn\.tailwindcss\.com|cdnjs\.cloudflare\.com|fonts\.googleapis\.com|unpkg\.com|kit\.fontawesome\.com/i;
    assert.doesNotMatch(html, cdnRe);
    assert.doesNotMatch(css, cdnRe);
    assert.doesNotMatch(html, /<i\s+class="fa-/i);

    const a = createApp();
    assert.doesNotMatch(a.run('APP_SHELL_HTML'), /<i\s+class="fa-/i);
});

// ============================================================================
// 12. Service Worker v3.6, bundle budget (<= 2.9 MB) & www/ 9-file SHA-256 parity
// ============================================================================
test('F19: SW cache bumped to macroflow-v3.6 (no .wasm), dist/app.js <= 2.9 MB, and Android www/ matches root bit-for-bit', () => {
    const swTs = fs.readFileSync(path.join(ROOT, 'src', 'sw.ts'), 'utf8');
    const swJs = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');

    assert.match(swTs, /const\s+CACHE\s*=\s*'macroflow-v3\.6'/);
    assert.match(swJs, /const\s+CACHE\s*=\s*'macroflow-v3\.6'/);
    assert.match(swJs, /styles\/app\.css/);
    assert.match(swJs, /dist\/app\.js/);

    const shellBlock = swJs.match(/const\s+SHELL\s*=\s*\[([\s\S]*?)\]/);
    assert.ok(shellBlock, 'Expected SHELL array in sw.js');
    assert.doesNotMatch(shellBlock[1], /\.wasm/i, 'SHELL must NEVER list .wasm files');
    assert.doesNotMatch(swJs, /pkg\/macroflow_core\.wasm/i);

    const appJsBytes = fs.statSync(path.join(ROOT, 'dist', 'app.js')).size;
    assert.ok(appJsBytes <= 2_900_000, `dist/app.js exceeded 2,900,000 B budget: ${appJsBytes} B`);
    assert.ok(appJsBytes < 3_000_000, `dist/app.js exceeded 3,000,000 B hard ceiling: ${appJsBytes} B`);

    const stagedRelFiles = [
        'index.html',
        'privacy.html',
        'config.js',
        'manifest.webmanifest',
        path.join('dist', 'app.js'),
        path.join('styles', 'app.css'),
        path.join('icons', 'icon.svg'),
        path.join('icons', 'icon-192.png'),
        path.join('icons', 'icon-512.png')
    ];

    const stageScript = fs.readFileSync(path.join(ROOT, 'scripts', 'stage-android-web.mjs'), 'utf8');
    for (const rel of stagedRelFiles) {
        const base = path.basename(rel);
        assert.ok(stageScript.includes(base), `stage-android-web.mjs must include ${base}`);
    }

    const wwwDir = path.join(ROOT, 'www');
    assert.ok(fs.existsSync(wwwDir), 'www/ staging directory must exist after npm run android:web');
    for (const rel of stagedRelFiles) {
        const rootFile = path.join(ROOT, rel);
        const wwwFile = path.join(wwwDir, rel);
        assert.ok(fs.existsSync(wwwFile), `Missing Android staged file: www/${rel}`);
        assert.equal(
            sha256File(wwwFile),
            sha256File(rootFile),
            `SHA-256 mismatch between www/${rel} and root ${rel}`
        );
    }
});

// ============================================================================
// 13. Multi-timezone determinism across midnight-crossing boundaries
// ============================================================================
test('F17-F19: cuisine browsing, Indian Describe Meal logging, Diary subtitles & Smart Grocery stay deterministic across timezone boundaries', () => {
    const timestamps = [
        '2026-10-05T00:15:00Z', // Previous evening in America/Toronto, morning in Asia/Kolkata
        '2026-10-05T12:00:00Z', // Midday across UTC / Toronto / Kolkata
        '2026-10-05T23:45:00Z'  // Next morning in Asia/Kolkata
    ];

    for (const ts of timestamps) {
        const a = createApp({ now: ts });
        const dateKey = a.run('localDateKey()');
        assert.match(dateKey, /^\d{4}-\d{2}-\d{2}$/);
        a.run(`appState.currentDate = ${json(dateKey)};`);

        // Cuisine browse
        a.run('openFoodSearchModal("lunch"); setSearchCuisineFilter("Indian");');
        assert.equal(a.run('lastSearchResults.length'), 866);

        // Log Indian thali via Describe Meal
        a.run('openDescribeModal("lunch"); fillDescribeExample("2 rotis, 1 katori dal tadka, 100g paneer"); logDescribeOfflineMeal();');
        const logged = plain(a.run(`appState.dailyLogs[${json(dateKey)}].meals.lunch`));
        assert.equal(logged.length, 3);
        for (const entry of logged) {
            assert.ok(Number.isFinite(entry.calories) && entry.calories > 0);
        }

        // Diary subtitle clean (no IFCT / USDA leak)
        const lunchHtml = a.document.getElementById('logged-list-lunch').children.map(c => c.innerHTML).join('\n');
        assert.doesNotMatch(lunchHtml, /IFCT|USDA|Generic Staple/i);

        // Smart Grocery list deterministic aisles
        a.run('generateGroceryList("today")');
        const aisles = plain(a.run('appState.groceryList')).map(i => i.category).sort();
        assert.deepEqual(aisles, ['dairy', 'grains', 'pantry']);
    }
});
