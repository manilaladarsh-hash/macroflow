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
const allHtml = el => (el ? (el.innerHTML || '') + (el.children || []).map(allHtml).join('') : '');

function decodeHtmlEntities(s) {
    return String(s || '')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'");
}

function camelToKebab(str) {
    return String(str).replace(/[A-Z]/g, m => `-${m.toLowerCase()}`);
}

class MiniElement {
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
            add(...xs) { for (const x of xs) if (x) self.classes.add(String(x)); },
            remove(...xs) { for (const x of xs) self.classes.delete(String(x)); },
            contains(x) { return self.classes.has(String(x)); },
            toggle(x, force) {
                const cls = String(x);
                if (force === undefined) {
                    if (self.classes.has(cls)) { self.classes.delete(cls); return false; }
                    self.classes.add(cls); return true;
                }
                if (force) { self.classes.add(cls); return true; }
                self.classes.delete(cls); return false;
            }
        };

        this.dataset = new Proxy({}, {
            get(_t, prop) {
                if (typeof prop !== 'string') return undefined;
                const key = `data-${camelToKebab(prop)}`;
                return self.attributes.has(key) ? self.attributes.get(key) : undefined;
            },
            set(_t, prop, val) {
                if (typeof prop === 'string') self.attributes.set(`data-${camelToKebab(prop)}`, String(val));
                return true;
            }
        });
    }

    get className() { return Array.from(this.classes).join(' '); }
    set className(val) {
        this.classes.clear();
        for (const token of String(val || '').split(/\s+/).filter(Boolean)) this.classes.add(token);
        this.attributes.set('class', this.className);
    }

    get innerHTML() { return this._innerHTML; }
    set innerHTML(val) {
        this._innerHTML = String(val ?? '');
        this.children = [];
        // Parse <button>, <input>, and <span> elements into children so querySelector/querySelectorAll + handlers work in tests
        const parseAttrs = (el, raw) => {
            const attrRe = /([A-Za-z0-9_:-]+)(?:=(?:"([^"]*)"|'([^']*)'))?/g;
            let am;
            while ((am = attrRe.exec(raw || '')) !== null) {
                const k = am[1];
                const v = am[2] !== undefined ? decodeHtmlEntities(am[2]) : am[3] !== undefined ? decodeHtmlEntities(am[3]) : '';
                el.setAttribute(k, v);
                if (k.toLowerCase() === 'value') el.value = v;
            }
        };
        const btnRe = /<button\b([^>]*)>([\s\S]*?)<\/button>/gi;
        let m;
        while ((m = btnRe.exec(this._innerHTML)) !== null) {
            const btn = new MiniElement('button');
            parseAttrs(btn, m[1]);
            btn.textContent = decodeHtmlEntities((m[2] || '').replace(/<[^>]+>/g, '').trim());
            this.appendChild(btn);
        }
        const inpRe = /<input\b([^>]*)\/?>/gi;
        while ((m = inpRe.exec(this._innerHTML)) !== null) {
            const inp = new MiniElement('input');
            parseAttrs(inp, m[1]);
            this.appendChild(inp);
        }
        const spanRe = /<span\b([^>]*)>([\s\S]*?)<\/span>/gi;
        while ((m = spanRe.exec(this._innerHTML)) !== null) {
            const sp = new MiniElement('span');
            parseAttrs(sp, m[1]);
            sp.textContent = decodeHtmlEntities((m[2] || '').replace(/<[^>]+>/g, '').trim());
            this.appendChild(sp);
        }
    }

    get textContent() { return this._textContent || this.innerText; }
    set textContent(val) { this._textContent = String(val ?? ''); this.innerText = this._textContent; }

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

    hasAttribute(k) { return this.attributes.has(String(k).toLowerCase()); }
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

    focus() { this.focused = true; }
    blur() { this.focused = false; }
    remove() {}
    addEventListener() {}
    removeEventListener() {}
    getBoundingClientRect() { return { width: 320, height: 180 }; }
    getContext() { return new Proxy({}, { get: () => () => {} }); }

    _matchesSimple(part) {
        let rest = part.trim();
        if (!rest) return false;
        const idM = rest.match(/#([A-Za-z0-9_-]+)/);
        if (idM) {
            if (this.id !== idM[1]) return false;
            rest = rest.replace(idM[0], '');
        }
        const attrMs = [...rest.matchAll(/\[([A-Za-z0-9_-]+)(?:=(?:"([^"]*)"|'([^']*)'|([^\]]*)))?\]/g)];
        for (const m of attrMs) {
            const attrName = m[1].toLowerCase();
            const expected = m[2] ?? m[3] ?? m[4];
            if (!this.hasAttribute(attrName)) return false;
            if (expected !== undefined && this.getAttribute(attrName) !== expected) return false;
            rest = rest.replace(m[0], '');
        }
        const clsMs = [...rest.matchAll(/\.([A-Za-z0-9_-]+)/g)];
        for (const m of clsMs) {
            if (!this.classes.has(m[1])) return false;
            rest = rest.replace(m[0], '');
        }
        const tag = rest.trim();
        if (tag && tag !== '*' && this.tagName !== tag.toUpperCase()) return false;
        return true;
    }

    matches(selector) {
        return String(selector || '')
            .split(',')
            .map(s => s.trim())
            .filter(Boolean)
            .some(sel => {
                const parts = sel.split(/\s+/).filter(Boolean);
                if (!parts.length || !this._matchesSimple(parts[parts.length - 1])) return false;
                let cur = this.parentElement;
                for (let i = parts.length - 2; i >= 0; i--) {
                    let ok = false;
                    while (cur) {
                        if (cur._matchesSimple(parts[i])) { ok = true; cur = cur.parentElement; break; }
                        cur = cur.parentElement;
                    }
                    if (!ok) return false;
                }
                return true;
            });
    }

    querySelectorAll(selector) {
        const out = [];
        const walk = node => {
            for (const child of node.children || []) {
                if (typeof child.matches === 'function' && child.matches(selector)) out.push(child);
                walk(child);
            }
        };
        walk(this);
        return out;
    }

    querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
}

function createEnv({ now = '2026-10-05T12:00:00Z', strictCsp = false, online = true, fetchImpl = null, noTextEncoder = false } = {}) {
    const elements = new Map();
    const storage = new Map();
    const rootNode = new MiniElement('body');

    const getEl = id => {
        if (!elements.has(id)) {
            const el = new MiniElement('div', id);
            elements.set(id, el);
            rootNode.appendChild(el);
        }
        return elements.get(id);
    };

    const document = {
        documentElement: new MiniElement('html'),
        body: rootNode,
        getElementById: getEl,
        createElement: tag => new MiniElement(tag),
        addEventListener() {},
        querySelector: sel => rootNode.querySelector(sel),
        querySelectorAll: sel => rootNode.querySelectorAll(sel)
    };

    for (const id of ['source-toggle-staples', 'source-toggle-custom', 'source-toggle-off', 'source-toggle-usda', 'source-toggle-ai']) {
        getEl(id).checked = true;
    }
    getEl('modal-food-search').classList.add('hidden');
    getEl('modal-describe-meal').classList.add('hidden');
    getEl('modal-omnibox').classList.add('hidden');
    getEl('modal-recurring').classList.add('hidden');
    getEl('modal-custom-food').classList.add('hidden');

    class Clock extends Date {
        constructor(...args) { super(...(args.length ? args : [now])); }
        static now() { return new Date(now).getTime(); }
    }

    const fetchCalls = [];
    const mockFetch = async (...args) => {
        fetchCalls.push(args);
        if (typeof fetchImpl === 'function') return fetchImpl(...args);
        return { ok: true, json: async () => ({ products: [], foods: [] }) };
    };

    const nav = { onLine: online };
    const ctxObj = {
        Date: Clock,
        document,
        console,
        navigator: nav,
        fetch: mockFetch,
        WebAssembly: strictCsp
            ? {
                  Module() { throw new Error('CSP blocked WebAssembly.Module'); },
                  Instance() { throw new Error('CSP blocked WebAssembly.Instance'); }
              }
            : WebAssembly,
        Uint8Array,
        ...(noTextEncoder ? {} : { TextEncoder, TextDecoder }),
        window: { crypto: { randomUUID: () => crypto.randomUUID() }, devicePixelRatio: 1, addEventListener() {} },
        localStorage: {
            setItem: (k, v) => storage.set(String(k), String(v)),
            getItem: k => (storage.has(String(k)) ? storage.get(String(k)) : null),
            removeItem: k => storage.delete(String(k))
        },
        setTimeout() { return 0; },
        clearTimeout() {},
        setInterval() { return 0; },
        clearInterval() {}
    };
    const context = vm.createContext(ctxObj);
    const core = fs.readFileSync(path.join(ROOT, 'dist', 'app.js'), 'utf8');
    vm.runInContext(core, context);
    vm.runInContext('triggerConfetti = () => {};', context);
    vm.runInContext('if (typeof setupLocalStaples === "function") setupLocalStaples();', context);
    return {
        run: code => vm.runInContext(code, context),
        document,
        storage,
        context,
        navigator: nav,
        fetchCalls
    };
}

// ============================================================================
// PART A: Rust Engine & Strict-CSP Fallback (C1-GAP-01 through C1-GAP-09)
// ============================================================================

test('T5-C1-GAP-01: Strict-CSP computeAdaptiveExpenditure (live intakeDays/weightsKg + legacy) & weeklyReportFromRows parity', () => {
    const wasmEnv = createEnv({ strictCsp: false });
    const cspEnv = createEnv({ strictCsp: true });
    assert.equal(cspEnv.run('rustWasm.raw === null'), true);

    const intakeDays = [];
    const weightsKg = [];
    for (let i = 1; i <= 20; i++) {
        const d = `2026-10-${String(i).padStart(2, '0')}`;
        intakeDays.push({ date: d, calories: 2000, logged: true });
        weightsKg.push({ date: d, value: Number((80 - 0.07 * (i - 1)).toFixed(3)) });
    }
    const adaptivePayload = {
        baselineTdee: 2200,
        heightCm: 178,
        goal: 'moderate_loss',
        dietStyle: 'high_protein',
        todayKey: '2026-10-21',
        lastCheckInDate: '',
        intakeDays,
        weightsKg
    };

    const wRes = plain(wasmEnv.run(`rustWasm.computeAdaptiveExpenditure(${json(adaptivePayload)})`));
    const fRes = plain(cspEnv.run(`rustWasm.computeAdaptiveExpenditure(${json(adaptivePayload)})`));
    assert.deepEqual(fRes, wRes, 'Fallback computeAdaptiveExpenditure must match WASM bit-for-bit on live schema');
    assert.equal(fRes.loggedDays, 20);
    assert.equal(fRes.weighInCount, 20);
    assert.equal(fRes.spanDays, 19);
    assert.equal(fRes.confidence, 'high');
    assert.equal(fRes.confidenceScore, 100);
    assert.equal(fRes.checkInReady, true);
    assert.ok(fRes.estimatedTdee > 2200);
    assert.equal(fRes.series.length, 20);

    // App-level computeAdaptiveExpenditure wrapper under Strict-CSP also works end-to-end
    const appRes = plain(cspEnv.run(`computeAdaptiveExpenditure(${json(adaptivePayload)})`));
    assert.equal(appRes.loggedDays, 20);
    assert.equal(appRes.confidence, 'high');

    // Legacy { intakes, weights } schema (overhaul.test.cjs:627 contract) still works cleanly
    const legRes = plain(cspEnv.run(`rustWasm.computeAdaptiveExpenditure({
        baselineTdee: 2450,
        goal: 'moderate_loss',
        weightKg: 80,
        weights: [
            { date: '2026-11-10', kg: 80.5 },
            { date: '2026-11-14', kg: 80.2 },
            { date: '2026-11-18', kg: 79.9 },
            { date: '2026-11-22', kg: 79.6 }
        ],
        intakes: [
            { date: '2026-11-10', calories: 2050 },
            { date: '2026-11-12', calories: 2000 },
            { date: '2026-11-14', calories: 1980 },
            { date: '2026-11-16', calories: 2020 },
            { date: '2026-11-18', calories: 2010 },
            { date: '2026-11-20', calories: 1990 },
            { date: '2026-11-22', calories: 2000 }
        ]
    })`));
    assert.equal(legRes.loggedDays, 7);
    assert.equal(legRes.weighInCount, 4);
    assert.ok(['low', 'medium', 'high'].includes(legRes.confidence));

    // weeklyReportFromRows live schema + todayKey exclusion on avgBalance + empty defaults
    const rows = [
        { key: '2026-10-01', calories: 2100, protein: 160, goal: 2200, steps: 9200, burned: 2450, exercise: 300 },
        { key: '2026-10-02', calories: 2250, protein: 170, goal: 2200, steps: 8400, burned: 2350, exercise: 0 },
        { key: '2026-10-03', calories: 1950, protein: 155, goal: 2200, steps: 10100, burned: 2500, exercise: 400 },
        { key: '2026-10-05', calories: 1200, protein: 90, goal: 2200, steps: 4000, burned: 2000, exercise: 0 }
    ];
    const wRep = plain(wasmEnv.run(`rustWasm.weeklyReportFromRows(${json(rows)}, '2026-10-05')`));
    const fRep = plain(cspEnv.run(`rustWasm.weeklyReportFromRows(${json(rows)}, '2026-10-05')`));
    assert.deepEqual(fRep, wRep, 'Fallback weeklyReportFromRows must match WASM identically');
    assert.equal(fRep.daysLogged, 4);
    assert.equal(fRep.avgBalance, -333, 'todayKey row 2026-10-05 must be excluded from avgBalance');

    const wEmpty = plain(wasmEnv.run(`rustWasm.weeklyReportFromRows([], '2026-10-05')`));
    const fEmpty = plain(cspEnv.run(`rustWasm.weeklyReportFromRows([], '2026-10-05')`));
    assert.deepEqual(fEmpty, wEmpty);
    assert.equal(fEmpty.avgCalories, 0);
    assert.equal(fEmpty.avgProtein, 0);
});

test('T5-C1-GAP-02: Zalgo combining-mark flood (<50ms) & repeat-token search/NLP amplification guard + NFC/NFD parity', () => {
    const wasmEnv = createEnv({ strictCsp: false });
    const cspEnv = createEnv({ strictCsp: true });

    // 50,000 alternating-CCC combining marks in Strict-CSP fallback
    const t0 = performance.now();
    const zalgoRes = plain(cspEnv.run(`rustWasm.searchStaples('a' + '\\u0300\\u0315'.repeat(25000), 5)`));
    const zalgoMs = performance.now() - t0;
    assert.deepEqual(zalgoRes, []);
    assert.ok(zalgoMs < 50, `Zalgo 50k search took ${zalgoMs.toFixed(2)}ms (expected <50ms)`);

    // NFC & NFD multi-script parity across WASM & Fallback
    for (const q of ['Phở Bò', 'Bánh Mì', 'Pão de Queijo', 'Crème Brûlée', 'İstanbul Döner', 'Dāl Rājmā', 'Gyōza', 'Rugbrød']) {
        for (const form of [q.normalize('NFC'), q.normalize('NFD')]) {
            const wNames = plain(wasmEnv.run(`rustWasm.searchStaples(${json(form)}, 5).map(f => f.name)`));
            const fNames = plain(cspEnv.run(`rustWasm.searchStaples(${json(form)}, 5).map(f => f.name)`));
            assert.ok(wNames.length > 0, `Expected non-empty diacritic match for ${JSON.stringify(form)}`);
            assert.deepEqual(fNames, wNames, `NFC/NFD parity mismatch for ${JSON.stringify(form)}`);
        }
    }

    // O(|q| + N) search, NLP, shortcut & banded-Levenshtein DoS guards (<50ms across BOTH WASM & Fallback)
    const manyDistinct40 = Array.from({ length: 40 }, (_, i) => `zqxj${String(i).padStart(2, '0')}kv`).join(' ');
    const repeatResults = {};
    for (const [label, env] of [['WASM', wasmEnv], ['Fallback', cspEnv]]) {
        const measure = (code) => {
            const t = performance.now();
            const val = plain(env.run(code));
            return { val, ms: performance.now() - t };
        };

        const r1 = measure(`rustWasm.searchStaples('chicken '.repeat(500), 5).map(f => f.name)`);
        assert.ok(r1.ms < 50, `${label} repeat-chicken(500) took ${r1.ms.toFixed(2)}ms`);
        assert.ok(r1.val.length > 0 && r1.val[0].toLowerCase().includes('chicken'));

        const r1b = measure(`rustWasm.searchStaples('chicken '.repeat(5000), 5).map(f => f.name)`);
        assert.ok(r1b.ms < 50, `${label} repeat-chicken(5000) took ${r1b.ms.toFixed(2)}ms`);
        assert.deepEqual(r1b.val, r1.val, `${label} repeat-chicken(5000) ranking diverged from repeat-chicken(500)`);
        repeatResults[label] = r1b.val;

        const r2 = measure(`rustWasm.searchStaples('chike '.repeat(500), 5)`);
        assert.ok(r2.ms < 50, `${label} repeat-typo(500) took ${r2.ms.toFixed(2)}ms`);

        const rLongAscii = measure(`rustWasm.searchStaples('a'.repeat(50000), 5)`);
        assert.ok(rLongAscii.ms < 50, `${label} 50k ASCII single-token search took ${rLongAscii.ms.toFixed(2)}ms`);
        assert.deepEqual(rLongAscii.val, []);

        const rLongDeva = measure(`rustWasm.searchStaples('अ'.repeat(50000), 5)`);
        assert.ok(rLongDeva.ms < 50, `${label} 50k Devanagari single-token search took ${rLongDeva.ms.toFixed(2)}ms`);
        assert.deepEqual(rLongDeva.val, []);

        const rCuisine = measure(`rustWasm.searchStaplesByCuisine('paneer '.repeat(400), 'Indian', 5).map(f => f.name)`);
        assert.ok(rCuisine.ms < 50, `${label} cuisine repeat-paneer(400) took ${rCuisine.ms.toFixed(2)}ms`);
        assert.equal(rCuisine.val[0], 'Paneer (Indian Cheese)');

        const rPc = measure(`rustWasm.searchStaples('pc '.repeat(5000), 5).map(f => f.name)`);
        assert.ok(rPc.ms < 50, `${label} repeat-pc(5000) search took ${rPc.ms.toFixed(2)}ms`);

        const rPc6 = measure(`rustWasm.searchStaples('pc '.repeat(6000), 5).map(f => f.name)`);
        assert.ok(rPc6.ms < 50, `${label} repeat-pc(6000) search took ${rPc6.ms.toFixed(2)}ms`);
        assert.deepEqual(rPc6.val, rPc.val, `${label} repeat-pc(6000) diverged from repeat-pc(5000)`);
        repeatResults[`${label}_pc6`] = rPc6.val;

        const r40 = measure(`rustWasm.searchStaples(${json(manyDistinct40)}, 5)`);
        assert.ok(r40.ms < 50, `${label} 40 distinct gibberish words took ${r40.ms.toFixed(2)}ms`);
        assert.deepEqual(r40.val, []);

        const rNlp200 = measure(`rustWasm.parseNaturalMeal('blorg '.repeat(200), [])`);
        assert.ok(rNlp200.ms < 50, `${label} repeat-gibberish(200) NLP took ${rNlp200.ms.toFixed(2)}ms`);
        assert.equal(rNlp200.val.items[0].matched, false);

        const rNlp2000 = measure(`rustWasm.parseNaturalMeal('blorg '.repeat(2000), [])`);
        assert.ok(rNlp2000.ms < 50, `${label} repeat-gibberish(2000) NLP took ${rNlp2000.ms.toFixed(2)}ms`);
        assert.equal(rNlp2000.val.items[0].matched, false);

        const rWs10k = measure(`rustWasm.parseNaturalMeal('a' + ' '.repeat(10000) + 'b', [])`);
        assert.ok(rWs10k.ms < 50, `${label} 10k-space NLP took ${rWs10k.ms.toFixed(2)}ms`);
        assert.equal(rWs10k.val.items.length, 1);

        const rEmoji = measure(`rustWasm.parseNaturalMeal('🥗'.repeat(5000) + ' 2 eggs', [])`);
        assert.ok(rEmoji.ms < 50, `${label} 5k-emoji NLP took ${rEmoji.ms.toFixed(2)}ms`);
        assert.equal(rEmoji.val.items[0].matched, true);

        const rLev1 = measure(`rustWasm.localFuzzyMatches('a'.repeat(3000), [{ name: 'a'.repeat(2999) + 'b' }])`);
        assert.ok(rLev1.ms < 50, `${label} banded 3k Levenshtein (1-edit) took ${rLev1.ms.toFixed(2)}ms`);
        assert.equal(rLev1.val.length, 1);

        const rDiceGuard = measure(`rustWasm.localFuzzyMatches('a'.repeat(3000), [{ name: 'a'.repeat(2997) + 'bcd' }])`);
        assert.ok(rDiceGuard.ms < 50, `${label} 3k Dice length-guard took ${rDiceGuard.ms.toFixed(2)}ms`);
        assert.equal(rDiceGuard.val.length, 0);

        const measureRaw = (code) => {
            const t = performance.now();
            const raw = env.run(code);
            return { raw, ms: performance.now() - t };
        };

        const rDosaAnd = measureRaw(`rustWasm.parseNaturalMeal('dosa and '.repeat(1500), [])`);
        assert.ok(rDosaAnd.ms < 50, `${label} dosa-and(1500) NLP took ${rDosaAnd.ms.toFixed(2)}ms`);
        assert.equal(rDosaAnd.raw.items.length, 1500);
        assert.equal(rDosaAnd.raw.totals.calories, 273000);
        assert.notEqual(rDosaAnd.raw.items[0].food, rDosaAnd.raw.items[1].food, `${label} dosa-and food objects must be distinct`);
        repeatResults[`${label}_dosaAnd`] = JSON.stringify(rDosaAnd.raw);

        const rDosaComma = measureRaw(`rustWasm.parseNaturalMeal('dosa, '.repeat(1500), [])`);
        assert.ok(rDosaComma.ms < 50, `${label} dosa-comma(1500) NLP took ${rDosaComma.ms.toFixed(2)}ms`);
        assert.equal(rDosaComma.raw.items.length, 1500);
        assert.equal(rDosaComma.raw.totals.calories, 273000);
        repeatResults[`${label}_dosaComma`] = JSON.stringify(rDosaComma.raw);

        const rRotis = measureRaw(`rustWasm.parseNaturalMeal('2 rotis, '.repeat(1500), [])`);
        assert.ok(rRotis.ms < 50, `${label} 2-rotis(1500) NLP took ${rRotis.ms.toFixed(2)}ms`);
        assert.equal(rRotis.raw.items.length, 1500);
        assert.equal(rRotis.raw.totals.calories, 285000);
        repeatResults[`${label}_rotis`] = JSON.stringify(rRotis.raw);

        const rEggs = measureRaw(`rustWasm.parseNaturalMeal('1 egg, 2 eggs, '.repeat(750), [])`);
        assert.ok(rEggs.ms < 50, `${label} 1-egg-2-eggs(750) NLP took ${rEggs.ms.toFixed(2)}ms`);
        assert.equal(rEggs.raw.items.length, 1500);
        assert.equal(rEggs.raw.items[0].amount, 50);
        assert.equal(rEggs.raw.items[1].amount, 100);
        assert.equal(rEggs.raw.totals.calories, 161250);
        assert.notEqual(rEggs.raw.items[0].food, rEggs.raw.items[2].food, `${label} repeated egg food objects must be distinct`);
        assert.notEqual(rEggs.raw.items[1].food, rEggs.raw.items[3].food, `${label} repeated 2-egg food objects must be distinct`);
        repeatResults[`${label}_eggs`] = JSON.stringify(rEggs.raw);

        const rBlorg = measureRaw(`rustWasm.parseNaturalMeal('blorg, '.repeat(1500), [])`);
        assert.ok(rBlorg.ms < 50, `${label} blorg-comma(1500) NLP took ${rBlorg.ms.toFixed(2)}ms`);
        assert.equal(rBlorg.raw.items.length, 1500);
        assert.equal(rBlorg.raw.totals.calories, 0);
        assert.equal(rBlorg.raw.items[0].matched, false);
        assert.equal(rBlorg.raw.items[1499].matched, false);
        repeatResults[`${label}_blorg`] = JSON.stringify(rBlorg.raw);

        const rOnTop = measureRaw(`rustWasm.parseNaturalMeal('a' + ' on top'.repeat(5000), [])`);
        assert.ok(rOnTop.ms < 50, `${label} on-top(5000) NLP took ${rOnTop.ms.toFixed(2)}ms`);
        assert.equal(rOnTop.raw.items.length, 1);
        repeatResults[`${label}_onTop`] = JSON.stringify(rOnTop.raw);

        // Per-call NLP memo cache must never leak across distinct extraFoods calls
        const extraA = [{ name: 'Dosa', calories: 333, protein: 9, carbs: 50, fats: 10, fiber: 3, servingSize: 100, servingUnit: 'g', servingQuantity: 100, servingLabel: '100g' }];
        const extraB = [{ name: 'Dosa', calories: 444, protein: 12, carbs: 60, fats: 14, fiber: 4, servingSize: 100, servingUnit: 'g', servingQuantity: 100, servingLabel: '100g' }];
        const rExA = env.run(`rustWasm.parseNaturalMeal('dosa, dosa', ${json(extraA)})`);
        const rExB = env.run(`rustWasm.parseNaturalMeal('dosa, dosa', ${json(extraB)})`);
        const rEx0 = env.run(`rustWasm.parseNaturalMeal('dosa, dosa', [])`);
        assert.equal(rExA.totals.calories, 666);
        assert.equal(rExB.totals.calories, 888);
        assert.equal(rEx0.totals.calories, 364);
        assert.notEqual(rExA.items[0].food, rExA.items[1].food);
        repeatResults[`${label}_extraLeak`] = JSON.stringify([rExA, rExB, rEx0]);
    }
    assert.deepEqual(repeatResults.Fallback, repeatResults.WASM, 'repeat-chicken(5000) WASM vs Fallback parity');
    assert.deepEqual(repeatResults.Fallback_pc6, repeatResults.WASM_pc6, 'repeat-pc(6000) WASM vs Fallback parity');
    for (const key of ['dosaAnd', 'dosaComma', 'rotis', 'eggs', 'blorg', 'onTop', 'extraLeak']) {
        assert.equal(repeatResults[`Fallback_${key}`], repeatResults[`WASM_${key}`], `NLP ${key} WASM vs Fallback parity`);
    }

    // Comma-split date loop cap in WASM parseShortcutLine (<50ms on 2000 commas)
    const tSc = performance.now();
    const scRes = plain(wasmEnv.run(`rustWasm.parseShortcutLine('steps,' + 'x,'.repeat(2000))`));
    const scMs = performance.now() - tSc;
    assert.ok(scMs < 50, `WASM parseShortcutLine 2000-comma DoS took ${scMs.toFixed(2)}ms`);
    assert.equal(scRes, null);
});

test('T5-C1-GAP-03: Strict-CSP null/undefined guards, scaleFoodPortion hostile coercion, suggestMacroFillers & RFC-4180 parseCsv', () => {
    const wasmEnv = createEnv({ strictCsp: false });
    const cspEnv = createEnv({ strictCsp: true });

    // 1. All 18+ null/undefined/array-element-null guards do not throw in Strict-CSP fallback
    const nullSweep = plain(cspEnv.run(`(() => {
        const calls = [
            () => rustWasm.suggestMacroFillers(null),
            () => rustWasm.micronutrientGapAdvice(null),
            () => rustWasm.computeTargets(null),
            () => rustWasm.computeAdaptiveExpenditure(null),
            () => rustWasm.computeBodyComposition(null),
            () => rustWasm.computeCycledTargets(null),
            () => rustWasm.computeCycledTargets({}),
            () => rustWasm.computeGoalSimulation(null),
            () => rustWasm.macroSegments(null),
            () => rustWasm.goalLineSvg(null),
            () => rustWasm.barChartSvg(null),
            () => rustWasm.pairBarChartSvg(null),
            () => rustWasm.lineChartSvg(null),
            () => rustWasm.normalizeUsdaNutrients(null, 'u1'),
            () => rustWasm.foodFromUsdaBranded(null, '123', 'u2'),
            () => rustWasm.dedupeFoods([null, { name: 'Egg', calories: 70 }]),
            () => rustWasm.weightTrend([null, { date: '2026-10-01', value: 80 }], 0.1),
            () => rustWasm.donutSvg([null]),
            () => rustWasm.weeklyReportFromRows([null], '2026-10-05'),
            () => rustWasm.mergeHealthResults([null])
        ];
        return calls.map(fn => { fn(); return 'ok'; });
    })()`));
    assert.equal(nullSweep.length, 20);
    assert.ok(nullSweep.every(x => x === 'ok'));
    assert.deepEqual(plain(cspEnv.run('rustWasm.defaultPortionFood(null)')), {});
    assert.deepEqual(plain(cspEnv.run('rustWasm.defaultPortionFood(undefined)')), {});

    // 2. scaleFoodPortion hostile coercion parity
    for (const badSize of [true, [100], '0x64']) {
        const food = { name: 'Hostile', servingSize: badSize, calories: 100, protein: 10, carbs: 10, fats: 2 };
        assert.throws(() => wasmEnv.run(`rustWasm.scaleFoodPortion(${json(food)}, 50)`), /at least 0\.01/);
        assert.throws(() => cspEnv.run(`rustWasm.scaleFoodPortion(${json(food)}, 50)`), /at least 0\.01/);
    }
    const hostileMacros = {
        name: 'HostileMacros',
        servingSize: 100,
        servingUnit: 'g',
        calories: '0x10',
        protein: true,
        carbs: [55],
        fats: '0b101',
        micros: { iron: '0x10', calcium: true, zinc: [5] }
    };
    const wScaled = plain(wasmEnv.run(`rustWasm.scaleFoodPortion(${json(hostileMacros)}, 50)`));
    const fScaled = plain(cspEnv.run(`rustWasm.scaleFoodPortion(${json(hostileMacros)}, 50)`));
    assert.equal(fScaled.calories, wScaled.calories);
    assert.equal(fScaled.protein, wScaled.protein);
    assert.equal(fScaled.carbs, wScaled.carbs);
    assert.equal(fScaled.fats, wScaled.fats);
    assert.deepEqual(fScaled.micros, wScaled.micros);
    assert.equal(fScaled.calories, 0);

    // 3. suggestMacroFillers: Infinity -> finite matchScore, Supplement extraFoods parity, 1.12x calorie cap
    const infRes = plain(cspEnv.run(`rustWasm.suggestMacroFillers({ remCalories: 300, remProtein: Infinity, remCarbs: 20, remFats: 10 })`));
    assert.ok(infRes.suggestions.length > 0);
    for (const s of infRes.suggestions) {
        assert.equal(typeof s.matchScore, 'number');
        assert.ok(Number.isFinite(s.matchScore), `matchScore must be finite, got ${s.matchScore}`);
    }

    const wheyRes = plain(cspEnv.run(`rustWasm.suggestMacroFillers({
        remCalories: 160, remProtein: 32, remCarbs: 2, remFats: 1,
        extraFoods: [{ name: 'My Custom Whey Iso', type: 'Supplement', calories: 380, protein: 85, carbs: 4, fats: 2, servingSize: 100, servingUnit: 'g', servingQuantity: 30, servingLabel: '1 scoop (30 g)' }]
    })`));
    assert.ok(wheyRes.suggestions.some(s => s.title === 'My Custom Whey Iso'), 'Custom Supplement must be eligible in fallback macro fillers');

    const tightRes = plain(cspEnv.run(`rustWasm.suggestMacroFillers({ remCalories: 80, remProtein: 10, remCarbs: 8, remFats: 1 })`));
    assert.ok(tightRes.suggestions.length > 0);
    for (const s of tightRes.suggestions) {
        assert.ok(s.calories <= 80 * 1.12 + 1, `Calorie cap exceeded: ${s.calories} > 89.6 (${s.title})`);
    }

    // 3b. dedupeFoods NaN/Infinity & Unicode NEL (\u0085) whitespace parity
    const ddExpr = `rustWasm.dedupeFoods([{ name: 'Apple', calories: NaN }, { name: 'Apple\\u0085', calories: Infinity }, { name: 'apple', calories: null }, { name: 'Apple', calories: 95 }])`;
    assert.deepEqual(plain(cspEnv.run(ddExpr)), plain(wasmEnv.run(ddExpr)));
    assert.equal(plain(cspEnv.run(ddExpr)).length, 2);

    // 4. RFC-4180 parseCsv exact parity across 5 adversarial CSV payloads
    const csvPayloads = [
        'Date,Food,Calories\n2026-10-05,"Chicken, Grilled",250\n',
        'Food,Notes\n"Chef""s Special","2"" slice"\n',
        'Food,Notes\n"Dal Tadka","Line 1\nLine 2"\n',
        '\uFEFFDate;Steps;Weight\n2026-10-05;8500;75.2\n',
        'Date\tSteps\n2026-10-05\t9000\n'
    ];
    for (const csv of csvPayloads) {
        const wRows = plain(wasmEnv.run(`rustWasm.parseCsv(${json(csv)})`));
        const fRows = plain(cspEnv.run(`rustWasm.parseCsv(${json(csv)})`));
        assert.deepEqual(fRows, wRows, `parseCsv parity failed for ${JSON.stringify(csv)}`);
    }
});

test('T5-C1-GAP-04: Compound global "and"/"with" dishes stay intact while quantified RHS splits identically in WASM & Fallback', () => {
    const wasmEnv = createEnv({ strictCsp: false });
    const cspEnv = createEnv({ strictCsp: true });

    const singleDishCases = [
        ['1 bowl hot and sour soup', 'Hot and Sour Soup'],
        ['1 chicken satay with peanut sauce', 'Chicken Satay with Peanut Sauce'],
        ['1 bangers and mash', 'Bangers and Mash'],
        ['1 british sausages and mash', 'Bangers and Mash'],
        ['1 beef and broccoli stir-fry', 'Beef and Broccoli Stir-Fry'],
        ['1 thai green curry with chicken', 'Thai Green Curry with Chicken'],
        ['1 jamaican rice and peas', 'Jamaican Rice and Peas'],
        ['1 steak and ale pie', 'Steak and Ale Pie']
    ];
    for (const [inp, expectedSub] of singleDishCases) {
        const w = plain(wasmEnv.run(`rustWasm.parseNaturalMeal(${json(inp)}, [])`));
        const f = plain(cspEnv.run(`rustWasm.parseNaturalMeal(${json(inp)}, [])`));
        assert.equal(w.items.length, 1, `WASM split single dish: ${inp}`);
        assert.equal(f.items.length, 1, `Fallback split single dish: ${inp}`);
        assert.equal(w.items[0].matched, true);
        assert.equal(f.items[0].matched, true);
        assert.ok(w.items[0].food.name.includes(expectedSub), `WASM wrong match for ${inp}: ${w.items[0].food.name}`);
        assert.equal(f.items[0].food.name, w.items[0].food.name);
    }

    // Quantified RHS & rhsFirst parity cases MUST split into 2 items in BOTH WASM and Fallback
    for (const inp of [
        '200g beef and 100g broccoli',
        '1 cup rice and 1 cup peas',
        '1 fish and 2 chips',
        '100g mac and 2 cheese',
        '1 apple with 2 skin',
        '1 banana with peanut butter on top',
        'Bangers and Mash and 1 apple'
    ]) {
        const w = plain(wasmEnv.run(`rustWasm.parseNaturalMeal(${json(inp)}, [])`));
        const f = plain(cspEnv.run(`rustWasm.parseNaturalMeal(${json(inp)}, [])`));
        assert.equal(w.items.length, 2, `WASM expected 2 items for ${inp}`);
        assert.equal(f.items.length, 2, `Fallback expected 2 items for ${inp}`);
        assert.deepEqual(
            f.items.map(i => ({ clause: i.clause, matched: i.matched, name: i.food?.name || null })),
            w.items.map(i => ({ clause: i.clause, matched: i.matched, name: i.food?.name || null })),
            `WASM vs Fallback connector parity mismatch on ${inp}`
        );
    }
});

test('T5-C1-GAP-05: Leading emoji/bullets before qty parse cleanly & reject negative/zero in both WASM & Fallback', () => {
    const wasmEnv = createEnv({ strictCsp: false });
    const cspEnv = createEnv({ strictCsp: true });

    const cases = [
        ['🍛 2 rotis', 1, 'Roti', 70],
        ['🍛2 rotis', 1, 'Roti', 70],
        ['🌮 3 tacos', 1, 'Taco', 315],
        ['🍳 2 eggs, 🍌 1 banana', 2, 'Whole Large Egg (Raw)', 100],
        ['🍜 1 bowl ramen', 1, 'Tonkotsu Ramen', 450],
        ['– 2 eggs', 1, 'Whole Large Egg (Raw)', 100],
        ['— 2 eggs', 1, 'Whole Large Egg (Raw)', 100],
        ['➤ 100g paneer', 1, 'Paneer (Indian Cheese)', 100]
    ];
    for (const [inp, count, firstSub, firstAmt] of cases) {
        const w = plain(wasmEnv.run(`rustWasm.parseNaturalMeal(${json(inp)}, [])`));
        const f = plain(cspEnv.run(`rustWasm.parseNaturalMeal(${json(inp)}, [])`));
        assert.equal(w.items.length, count, inp);
        assert.equal(f.items.length, count, inp);
        assert.ok(w.items[0].food.name.includes(firstSub), `WASM ${inp}: ${w.items[0].food?.name}`);
        assert.equal(f.items[0].food.name, w.items[0].food.name, `Fallback food mismatch: ${inp}`);
        assert.ok(Math.abs(w.items[0].amount - firstAmt) <= 0.5, `WASM amt ${inp}: ${w.items[0].amount}`);
        assert.equal(f.items[0].amount, w.items[0].amount, `Fallback amt mismatch: ${inp}`);
    }

    // Meal override with leading emoji + preserved "breakfast açaí bowl"
    for (const env of [wasmEnv, cspEnv]) {
        const bf = plain(env.run(`rustWasm.parseNaturalMeal('breakfast 🍛 2 rotis', [])`));
        assert.equal(bf.mealOverride, 'breakfast');
        assert.equal(bf.items[0].amount, 70);

        for (const bad of ['🍛 -5 eggs', '🍛 0g chicken', '-5 eggs', '0g chicken', '1 "a".']) {
            const res = plain(env.run(`rustWasm.parseNaturalMeal(${json(bad)}, [])`));
            assert.equal(res.items[0].matched, false, `Expected rejected/unmatched for ${bad}`);
        }
        const acai = plain(env.run(`rustWasm.parseNaturalMeal('breakfast açaí bowl', [])`));
        assert.equal(acai.mealOverride, null);
    }
});

test('T5-C1-GAP-06: Whole-word starts_at_word_boundary search precision parity ("curry", "pie", "roll", "cheese")', () => {
    const wasmEnv = createEnv({ strictCsp: false });
    const cspEnv = createEnv({ strictCsp: true });

    for (const q of ['curry', 'pie', 'roll', 'cheese']) {
        const wTop = plain(wasmEnv.run(`rustWasm.searchStaples(${json(q)}, 20).map(f => f.name)`));
        const fTop = plain(cspEnv.run(`rustWasm.searchStaples(${json(q)}, 20).map(f => f.name)`));
        assert.deepEqual(fTop, wTop, `WASM vs Fallback search ranking mismatch for '${q}'`);
    }

    const curryTop5 = plain(wasmEnv.run(`rustWasm.searchStaples('curry', 5).map(f => f.name)`));
    assert.ok(curryTop5.some(n => n.startsWith('Egg Curry')));
    assert.ok(!curryTop5.some(n => n.startsWith('Bratwurst')), `Bratwurst leaked into curry top-5: ${curryTop5}`);

    const assertRanksBefore = (list, predA, predB, msg) => {
        const iA = list.findIndex(predA);
        const iB = list.findIndex(predB);
        assert.ok(iA >= 0 && iB >= 0 && iA < iB, `${msg} (iA=${iA}, iB=${iB}, list=${JSON.stringify(list)})`);
    };

    const pieTop = plain(wasmEnv.run(`rustWasm.searchStaples('pie', 25).map(f => f.name)`));
    assertRanksBefore(pieTop, n => n.startsWith('Australian Meat Pie'), n => n.startsWith('Pierogi'), 'Australian Meat Pie must outrank Pierogi');
    assertRanksBefore(pieTop, n => n.startsWith("Shepherd's Pie"), n => n.startsWith('Pierogi'), "Shepherd's Pie must outrank Pierogi");

    const rollTop = plain(wasmEnv.run(`rustWasm.searchStaples('roll', 25).map(f => f.name)`));
    assertRanksBefore(rollTop, n => n.startsWith('California Sushi Roll'), n => n === 'Rolled Oats (Dry)', 'California Sushi Roll must outrank Rolled Oats (Dry)');
    assertRanksBefore(rollTop, n => n.startsWith('Chicken Kathi Roll'), n => n === 'Rolled Oats (Dry)', 'Chicken Kathi Roll must outrank Rolled Oats (Dry)');

    const cheeseTop = plain(wasmEnv.run(`rustWasm.searchStaples('cheese', 50).map(f => f.name)`));
    assertRanksBefore(cheeseTop, n => n.startsWith('Gouda Cheese'), n => n.startsWith('Classic Beef Cheeseburger'), 'Gouda Cheese must outrank Classic Beef Cheeseburger');
    assertRanksBefore(cheeseTop, n => n === 'Paneer (Indian Cheese)', n => n.startsWith('Classic Beef Cheeseburger'), 'Paneer (Indian Cheese) must outrank Classic Beef Cheeseburger');
});

test('T5-C1-GAP-07: Strict-CSP exact formula parity (computeBodyComposition, computeCycledTargets, computeTargets, computeGoalSimulation, parseYmdDays)', () => {
    const wasmEnv = createEnv({ strictCsp: false });
    const cspEnv = createEnv({ strictCsp: true });

    // 1. computeBodyComposition: female missing hip -> null, female cutoffs, weightLbs-only
    for (const inp of [
        { sex: 'female', heightCm: 165, waistCm: 74, neckCm: 33, weightKg: 62 },
        { sex: 'female', heightCm: 165, waistCm: 74, neckCm: 33, hipCm: 96, weightKg: 62 },
        { sex: 'male', heightCm: 178, waistCm: 84, neckCm: 39, weightLbs: 176 }
    ]) {
        const w = plain(wasmEnv.run(`rustWasm.computeBodyComposition(${json(inp)})`));
        const f = plain(cspEnv.run(`rustWasm.computeBodyComposition(${json(inp)})`));
        assert.deepEqual(f, w, `computeBodyComposition parity failed for ${json(inp)}`);
    }
    assert.equal(plain(cspEnv.run(`rustWasm.computeBodyComposition({ sex: 'female', heightCm: 165, waistCm: 74, neckCm: 33, weightKg: 62 }).bodyFatPct`)), null);

    // 2. computeCycledTargets: 3d/wk, 4d/wk, 0d/wk, 7d/wk, refeed, flat schema
    const baseTargets = { calories: 2200, protein: 165, carbs: 220, fats: 70, fiber: 30 };
    for (const inp of [
        { baseTargets, dayType: 'training', trainingDaysPerWeek: 3 },
        { baseTargets, dayType: 'rest', trainingDaysPerWeek: 3 },
        { baseTargets, dayType: 'training', trainingDaysPerWeek: 4 },
        { baseTargets, dayType: 'training', trainingDaysPerWeek: 0 },
        { baseTargets, dayType: 'training', trainingDaysPerWeek: 7 },
        { baseTargets, dayType: 'refeed', trainingDaysPerWeek: 4, maintenanceCalories: 2650 },
        { calories: 2200, protein: 165, carbs: 220, fats: 70, fiber: 30, dayType: 'training', trainingDaysPerWeek: 3 }
    ]) {
        const w = plain(wasmEnv.run(`rustWasm.computeCycledTargets(${json(inp)})`));
        const f = plain(cspEnv.run(`rustWasm.computeCycledTargets(${json(inp)})`));
        assert.deepEqual(f, w, `computeCycledTargets parity failed for ${json(inp)}`);
    }
    const cycT3 = plain(cspEnv.run(`rustWasm.computeCycledTargets({ baseTargets: ${json(baseTargets)}, dayType: 'training', trainingDaysPerWeek: 3 })`));
    const cycR3 = plain(cspEnv.run(`rustWasm.computeCycledTargets({ baseTargets: ${json(baseTargets)}, dayType: 'rest', trainingDaysPerWeek: 3 })`));
    assert.equal(3 * cycT3.calories + 4 * cycR3.calories, 7 * 2200, '3d/wk cycling must be weekly-neutral');

    // 3. computeTargets: standard + 320 lb heavy aggressive cut (4*P + 9*F <= calories)
    for (const inp of [
        { sex: 'female', age: 32, heightCm: 164, weightLbs: 138, activity: 'moderate', goal: 'moderate_loss', dietStyle: 'high_protein' },
        { sex: 'female', age: 55, heightCm: 158, weightLbs: 320, activity: 'sedentary', goal: 'aggressive', dietStyle: 'balanced' },
        { sex: 'male', age: 29, heightCm: 180, weightLbs: 190, activity: 'very', goal: 'lean_bulk', dietStyle: 'keto' }
    ]) {
        const w = plain(wasmEnv.run(`rustWasm.computeTargets(${json(inp)})`));
        const f = plain(cspEnv.run(`rustWasm.computeTargets(${json(inp)})`));
        assert.deepEqual(f, w, `computeTargets parity failed for ${json(inp)}`);
        assert.ok(4 * f.protein + 9 * f.fats <= f.calories, '4P+9F must never exceed calories');
    }

    // 4. computeGoalSimulation: high_protein + refeed + clamped extreme cut
    for (const inp of [
        { currentWeightKg: 82, goalWeightKg: 76, tdee: 2700, heightCm: 178, sex: 'male', dietStyle: 'high_protein', today: '2026-12-04', weeklyRatePct: -0.6, refeedDaysPerWeek: 1 },
        { currentWeightKg: 65, goalWeightKg: 55, tdee: 1850, sex: 'female', today: '2026-12-04', targetDate: '2026-12-25' }
    ]) {
        const w = plain(wasmEnv.run(`rustWasm.computeGoalSimulation(${json(inp)})`));
        const f = plain(cspEnv.run(`rustWasm.computeGoalSimulation(${json(inp)})`));
        assert.deepEqual(f, w, `computeGoalSimulation parity failed for ${json(inp)}`);
    }

    // 5. parseYmdDays strict calendar rejection ("2026-02-31" must not roll over to March 3)
    const pts = [{ date: '2026-02-31', value: 80 }, { date: '2026-03-01', value: 79 }];
    assert.deepEqual(plain(cspEnv.run(`rustWasm.weightTrend(${json(pts)}, 0.1)`)), plain(wasmEnv.run(`rustWasm.weightTrend(${json(pts)}, 0.1)`)));
    assert.deepEqual(plain(cspEnv.run(`rustWasm.weightTrend(${json(pts)}, 0.1)`)), [79]);
});

test('T5-C1-GAP-08: Advisor excludes 7 raw meats / dry staples while locking Dark Chocolate iron #2 / copper #3 across all 4 RDAs', () => {
    const excluded = new Set([
        'Kangaroo Steak (Raw)',
        'Lean Ground Beef (90/10, Raw)',
        'Ground Turkey (Lean 93/7, Raw)',
        'Chicken Thigh (Skinless, Raw)',
        'Lamb Mince (Raw, UK)',
        'Soya Chunks / Textured Soy Protein (Dry)',
        'Brown Rice (Dry)'
    ]);

    for (const [label, env] of [['WASM', createEnv({ strictCsp: false })], ['Fallback', createEnv({ strictCsp: true })]]) {
        const rda = plain(env.run('rustWasm.rdaProfiles()'));
        const defs = plain(env.run('rustWasm.micronutrientDefinitions()')).filter(d => !d.isLimit);

        // Dark Chocolate rank lock across all 4 RDA profiles
        for (const profile of ['male_19_50', 'female_19_50', 'male_51_plus', 'female_51_plus']) {
            const targets = rda[profile];
            const ironAdv = plain(env.run(`rustWasm.micronutrientGapAdvice({ avgIntakes: { ...${json(targets)}, iron: 0 }, targets: ${json(targets)} })`));
            const ironGap = ironAdv.gaps.find(g => g.id === 'iron');
            assert.equal(ironGap.topFoods[1].name, 'Dark Chocolate (70% Cacao)', `${label}/${profile} iron #2`);

            const cuAdv = plain(env.run(`rustWasm.micronutrientGapAdvice({ avgIntakes: { ...${json(targets)}, copper: 0 }, targets: ${json(targets)} })`));
            const cuGap = cuAdv.gaps.find(g => g.id === 'copper');
            assert.equal(cuGap.topFoods[2].name, 'Dark Chocolate (70% Cacao)', `${label}/${profile} copper #3`);
        }

        // Sweep all 25 essential nutrients -> none of the 7 excluded raw/dry foods appear
        assert.equal(defs.length, 25, `${label} expected 25 essential micronutrient definitions`);
        const targets = rda.male_19_50;
        for (const d of defs) {
            const adv = plain(env.run(`rustWasm.micronutrientGapAdvice({ avgIntakes: { ...${json(targets)}, ${json(d.id)}: 0 }, targets: ${json(targets)} })`));
            assert.ok(adv.gaps.length >= 1 && adv.gaps.every(g => g.topFoods.length > 0), `${label} nutrient ${d.id} must yield non-empty gap recommendations`);
            for (const g of adv.gaps) {
                for (const tf of g.topFoods) {
                    assert.ok(!excluded.has(tf.name), `${label} nutrient ${d.id} recommended excluded staple ${tf.name}`);
                }
            }
        }
    }
});

test('T5-C1-GAP-09: Strict-CSP barcode parity (all 8 barcode/GTIN APIs incl. barcodeCandidates, formatBarcode, usdaGtinSpellings)', () => {
    const wasmEnv = createEnv({ strictCsp: false });
    const cspEnv = createEnv({ strictCsp: true });

    const checks = [
        `rustWasm.cleanBarcode('abc012345678905')`,
        `rustWasm.cleanBarcode(' 042-52614 ')`,
        `rustWasm.isValidGtin('abc012345678905')`,
        `rustWasm.isValidGtin('036000291452')`,
        `rustWasm.expandUpcE('99999999')`,
        `rustWasm.expandUpcE('04252614')`,
        `rustWasm.expandUpcE('04182635')`,
        `rustWasm.isAcceptableBarcode('04252614', 'upc_e')`,
        `rustWasm.isAcceptableBarcode('04182635', '')`,
        `rustWasm.isAcceptableBarcode('abc012345678905', '')`
    ];
    for (const expr of checks) {
        assert.deepEqual(plain(cspEnv.run(expr)), plain(wasmEnv.run(expr)), `Barcode parity failed for ${expr}`);
    }
    assert.equal(cspEnv.run(`rustWasm.cleanBarcode('abc012345678905')`), 'abc012345678905');
    assert.equal(cspEnv.run(`rustWasm.isValidGtin('abc012345678905')`), false);
    assert.equal(cspEnv.run(`rustWasm.expandUpcE('99999999')`), null);
    assert.equal(cspEnv.run(`rustWasm.expandUpcE('04252614')`), '042100005264');
    assert.equal(cspEnv.run(`rustWasm.isAcceptableBarcode('04252614', 'upc_e')`), true);
    assert.equal(cspEnv.run(`rustWasm.isAcceptableBarcode('04182635', '')`), true);

    // Exhaustive WASM <-> Strict-CSP parity across 48-code corpus (38 ASCII + 10 non-ASCII UTF-8/NEL) x all 9 barcode/GTIN calls
    const strippedCspEnv = createEnv({ strictCsp: true, noTextEncoder: true });
    assert.equal(strippedCspEnv.run('typeof TextEncoder === "undefined" && rustWasm.raw === null'), true);
    const corpus = [
        '01234505', '01234514', '01234523', '01234531', '01234543',
        '01234558', '01234565', '01234572', '01234589', '01234596',
        '04252614', '04182635', '14252611', '01234107', '00000000',
        '96385074', '12345678', '99999999',
        '36000291452', '036000291452', '016000275287', '725272730706', '000000000000',
        '0036000291452', '3017620422003', '4006381333931', '5000112637922',
        '00036000291452', '04006381333931', '10036000291459',
        ' 042-52614 ', ' 000-36000-291452 ', ' 301-7620-422003 ',
        '123456789012345', '0012345678901234', 'abc012345678905', '', '   --- ',
        'é'.repeat(8), 'é'.repeat(12), 'é'.repeat(13), 'é'.repeat(14),
        'ébcdefghijkl', '🍛'.repeat(3), '0' + 'é'.repeat(6),
        '1é', '00' + 'अ'.repeat(4), '036000\u0085291452'
    ];
    for (const code of corpus) {
        for (const call of [
            `rustWasm.cleanBarcode(${json(code)})`,
            `rustWasm.gtinCheckDigit(${json(code)})`,
            `rustWasm.isValidGtin(${json(code)})`,
            `rustWasm.expandUpcE(${json(code)})`,
            `rustWasm.isAcceptableBarcode(${json(code)}, '')`,
            `rustWasm.isAcceptableBarcode(${json(code)}, 'upc_e')`,
            `rustWasm.barcodeCandidates(${json(code)})`,
            `rustWasm.formatBarcode(${json(code)})`,
            `rustWasm.usdaGtinSpellings(${json(code)})`
        ]) {
            const expected = plain(wasmEnv.run(call));
            assert.deepEqual(plain(cspEnv.run(call)), expected, `Strict-CSP parity mismatch for ${call}`);
            assert.deepEqual(plain(strippedCspEnv.run(call)), expected, `Stripped TextEncoder=undefined parity mismatch for ${call}`);
        }
    }

    // Explicit ground-truth assertions for Auditor Findings 2 & 3 + formatBarcode + edge invariants
    assert.deepEqual(plain(cspEnv.run(`rustWasm.barcodeCandidates('01234505')`)), ['012000003455', '0012000003455']);
    assert.deepEqual(plain(cspEnv.run(`rustWasm.barcodeCandidates('01234107')`)), ['01234107', '012000003417', '0012000003417']);
    assert.deepEqual(plain(cspEnv.run(`rustWasm.barcodeCandidates('96385074')`)), ['96385074']);
    assert.deepEqual(plain(cspEnv.run(`rustWasm.barcodeCandidates('00036000291452')`)), ['00036000291452', '0036000291452', '036000291452']);
    assert.deepEqual(plain(cspEnv.run(`rustWasm.barcodeCandidates('04006381333931')`)), ['04006381333931', '4006381333931']);
    assert.deepEqual(plain(cspEnv.run(`rustWasm.barcodeCandidates('10036000291459')`)), ['10036000291459']);
    assert.deepEqual(plain(cspEnv.run(`rustWasm.usdaGtinSpellings('036000291452')`)), ['36000291452', '036000291452', '0036000291452', '00036000291452']);
    assert.deepEqual(plain(cspEnv.run(`rustWasm.usdaGtinSpellings('000000000000')`)), ['00000000000', '000000000000', '0000000000000', '00000000000000']);
    assert.deepEqual(plain(cspEnv.run(`rustWasm.usdaGtinSpellings('123456789012345')`)), []);
    assert.deepEqual(plain(strippedCspEnv.run(`rustWasm.usdaGtinSpellings('🍛'.repeat(3))`)), ['000000000🍛🍛🍛', '0000000000🍛🍛🍛', '00000000000🍛🍛🍛']);
    assert.equal(strippedCspEnv.run(`rustWasm.gtinCheckDigit('1é')`), 7);
    assert.equal(strippedCspEnv.run(`rustWasm.cleanBarcode('036000\\u0085291452')`), '036000291452');
    assert.equal(cspEnv.run(`rustWasm.formatBarcode('3017620422003')`), '3 017620 422003');
    assert.equal(cspEnv.run(`rustWasm.formatBarcode('036000291452')`), '0 36000 29145 2');
});

// ============================================================================
// PART B: Frontend Security, Domain, Features & Smart Grocery (C2-GAP-01..15)
// ============================================================================

test('T5-C2-GAP-01: Zero inline onclick XSS in lift/caffeine/recurring renders; Farmer\'s Walk & literal &amp; preserved', () => {
    for (const strictCsp of [false, true]) {
        const env = createEnv({ strictCsp });
        const xssLift = "x');globalThis.__liftXss=1337;//";
        env.run(`
            appState.liftHistory = [
                { id: "lift_1", date: localDateKey(), lift: "Farmer's Walk", weight: 100, unit: "lbs", reps: 5 },
                { id: "lift_2');globalThis.__liftXss=2;//", date: localDateKey(), lift: ${json(xssLift)}, weight: 135, unit: "lbs", reps: 3 }
            ];
            renderLiftTracker();
            quickAddCaffeine('Espresso', 65, '09:00');
            appState.dailyLogs[appState.currentDate].caffeine[0].id = "caf_1');globalThis.__liftXss=3;//";
            renderCaffeineCard();
        `);

        const prGrid = env.document.getElementById('lift-pr-grid');
        const liftList = env.document.getElementById('lift-history-list');
        const cafList = env.document.getElementById('caffeine-entries-list');
        const prHtml = allHtml(prGrid);
        const liftHtml = allHtml(liftList);
        const cafHtml = allHtml(cafList);

        assert.ok(prHtml.includes("Farmer&#39;s Walk"), 'lift-pr-grid must render lift cards');
        assert.ok(liftHtml.includes("Farmer&#39;s Walk"), 'lift-history-list must render lift entries');
        assert.ok(cafHtml.includes('Espresso'), 'caffeine-entries-list must render caffeine entries');
        assert.equal(/onclick\s*=/i.test(prHtml), false, 'lift-pr-grid must have zero inline onclick attributes');
        assert.equal(/onclick\s*=/i.test(liftHtml), false, 'lift-history-list must have zero inline onclick attributes');
        assert.equal(/onclick\s*=/i.test(cafHtml), false, 'caffeine-entries-list must have zero inline onclick attributes');

        // Clicking Farmer's Walk tile selects it cleanly; clicking XSS tile sets filter safely without executing JS
        const tiles = prGrid.querySelectorAll('.lift-pr-tile');
        assert.equal(tiles.length, 2);
        tiles[1].onclick();
        assert.equal(env.run('selectedLiftFilter'), xssLift);
        assert.equal(env.run('globalThis.__liftXss'), undefined);
        tiles[0].onclick();
        assert.equal(env.run('selectedLiftFilter'), "Farmer's Walk");
        assert.equal(env.run('globalThis.__liftXss'), undefined);

        // Clicking caffeine & lift delete buttons deletes safely via closure
        const cafDel = cafList.querySelectorAll('.caf-entry-del')[0];
        cafDel.onclick();
        assert.equal(env.run('appState.dailyLogs[appState.currentDate].caffeine.length'), 0);
        assert.equal(env.run('globalThis.__liftXss'), undefined);

        const liftDel = liftList.querySelectorAll('.entry-del')[0];
        liftDel.onclick();
        assert.equal(env.run('appState.liftHistory.length'), 1);
        assert.equal(env.run('globalThis.__liftXss'), undefined);

        // Recurring empty search creates custom food button without inline onclick or double entity decoding
        env.run(`searchRecurringFood("o'reilly &amp; co")`);
        const recBox = env.document.getElementById('recurring-search-results');
        const recHtml = allHtml(recBox);
        assert.ok(recHtml.includes('Create custom food'), 'recurring-search-results must render empty-state create button');
        assert.equal(/onclick\s*=/i.test(recHtml), false, 'recurring-search-results must have zero inline onclick attributes');
        const createBtn = recBox.querySelector('.recurring-create-custom-btn');
        assert.ok(createBtn && typeof createBtn.onclick === 'function');
        createBtn.onclick();
        assert.equal(env.document.getElementById('custom-food-name').value, "o'reilly &amp; co");
    }
});

test('T5-C2-GAP-02: runCspSafeHandler blocks native/dangerous globals & assignment while preserving real app handlers', () => {
    const env = createEnv({ strictCsp: true });
    const attack = plain(env.run(`(() => {
        globalThis.__evilFlag = 0;
        globalThis.__assignedFlag = 0;
        const evt = { preventDefault() {}, stopPropagation() {} };
        runCspSafeHandler("eval('globalThis.__evilFlag = 42')", {}, evt);
        runCspSafeHandler("Function('globalThis.__evilFlag = 43')()", {}, evt);
        runCspSafeHandler("setTimeout('globalThis.__evilFlag = 44', 0)", {}, evt);
        runCspSafeHandler("fetch('https://evil.invalid')", {}, evt);
        runCspSafeHandler("Object()", {}, evt);
        runCspSafeHandler("constructor()", {}, evt);
        runCspSafeHandler("__assignedFlag = 999", {}, evt);
        runCspSafeHandler("if (typeof eval === 'function') __assignedFlag = 888", {}, evt);
        return { evil: globalThis.__evilFlag, assigned: globalThis.__assignedFlag };
    })()`));
    assert.equal(attack.evil, 0);
    assert.equal(attack.assigned, 0);
    assert.equal(env.fetchCalls.length, 0);

    // Every single inline handler function referenced in index.html resolves cleanly via resolveCspSafeCallable
    const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const handlerAttrs = [...indexHtml.matchAll(/\son(?:click|change|input|submit|keyup|keydown)="([^"]+)"/g)].map(m => decodeHtmlEntities(m[1]));
    assert.ok(handlerAttrs.length >= 100, `Expected >=100 inline handlers in index.html, found ${handlerAttrs.length}`);

    const fnNames = new Set();
    for (const expr of handlerAttrs) {
        for (const m of expr.matchAll(/\b([A-Za-z_$][A-Za-z0-9_$]*)\s*\(/g)) {
            const fn = m[1];
            if (!['if', 'preventDefault', 'stopPropagation', 'typeof'].includes(fn)) fnNames.add(fn);
        }
    }
    const unresolved = [];
    for (const fn of fnNames) {
        if (!env.run(`resolveCspSafeCallable(${json(fn)}) !== null`)) unresolved.push(fn);
    }
    assert.deepEqual(unresolved, [], `All index.html handlers must resolve via resolveCspSafeCallable: ${unresolved.join(', ')}`);

    // Verify dynamic chart handler + test spy dispatch still work
    const spyRes = plain(env.run(`(() => {
        const log = [];
        globalThis.__tier5Spy = (a, b) => log.push([a, b]);
        runCspSafeHandler("__tier5Spy('Indian', 1)", {}, { preventDefault() {} });
        delete globalThis.__tier5Spy;
        return log;
    })()`));
    assert.deepEqual(spyRes, [['Indian', 1]]);
});

test('T5-C2-GAP-03: Prototype-key food names ("constructor", "__proto__", "toString", "valueOf") never crash diary or groceries', () => {
    const env = createEnv({ strictCsp: false });
    const protoNames = ['constructor', '__proto__', 'toString', 'valueOf'];
    for (const name of protoNames) {
        env.run(`logFood({ name: ${json(name)}, calories: 100, protein: 10, carbs: 10, fats: 2, servingSize: 100, servingUnit: ${json(name)} }, 'lunch', { silent: true })`);
        assert.equal(env.run(`getFoodFrequencyCount({ name: ${json(name)} })`), 1);
    }
    assert.equal(env.run(`({}).polluted`), undefined);
    assert.equal(env.run(`Object.getPrototypeOf(appState.foodFrequency) === Object.prototype`), true);

    const usuals = plain(env.run(`getMostUsualFoods(20)`));
    for (const name of protoNames) {
        assert.ok(usuals.some(u => u.food.name === name), `Missing usual entry for ${name}`);
    }

    const groceries = plain(env.run(`aggregateFoodsToGroceries(${json(protoNames.map(n => ({ name: n, servingSize: 100, servingUnit: n })))})`));
    assert.equal(groceries.length, 4);
    assert.equal(env.run(`({}).polluted`), undefined);
});

test('T5-C2-GAP-04: Saved-recipe NLP virtual foods preserve addedSugar, netCarbs & all 26 micros + Math.max(1) guard', () => {
    for (const [label, env] of [['WASM', createEnv({ strictCsp: false })], ['Fallback', createEnv({ strictCsp: true })]]) {
        const res = plain(env.run(`(() => {
            const paneer = localFoodDatabase.find(f => f.name === 'Paneer (Indian Cheese)');
            const spinach = localFoodDatabase.find(f => f.name === 'Spinach (Raw)');
            appState.savedMeals = [
                {
                    id: 'sm_palak',
                    name: 'Palak Paneer Batch',
                    servings: 2,
                    cookedWeightG: 400,
                    items: [{ ...paneer, addedSugar: 4 }, spinach]
                },
                {
                    id: 'sm_tiny',
                    name: 'Tiny Herb Shot',
                    servings: 4,
                    cookedWeightG: 1,
                    items: [{ name: 'Herb', calories: 20, protein: 1, carbs: 4, fats: 0, servingSize: 1, servingUnit: 'g' }]
                }
            ];
            return {
                p1: parseNaturalMeal('1 serving Palak Paneer Batch'),
                p2: parseNaturalMeal('2 servings Palak Paneer Batch'),
                tiny: parseNaturalMeal('1 serving Tiny Herb Shot'),
                paneerCa: paneer.micros.calcium,
                spinachCa: spinach.micros.calcium,
                paneerFe: paneer.micros.iron,
                spinachFe: spinach.micros.iron
            };
        })()`));

        const f1 = res.p1.items[0].food;
        const f2 = res.p2.items[0].food;
        const expCa1 = Math.round(((res.paneerCa + res.spinachCa) / 2) * 100) / 100;
        const expFe1 = Math.round(((res.paneerFe + res.spinachFe) / 2) * 100) / 100;

        assert.equal(f1.addedSugar, 2, `${label} 1-srv addedSugar`);
        assert.equal(f2.addedSugar, 4, `${label} 2-srv addedSugar`);
        assert.ok(Math.abs(f1.micros.calcium - expCa1) < 0.05, `${label} 1-srv calcium: ${f1.micros.calcium} vs ${expCa1}`);
        assert.ok(Math.abs(f2.micros.calcium - expCa1 * 2) < 0.1, `${label} 2-srv calcium`);
        assert.ok(Math.abs(f1.micros.iron - expFe1) < 0.05, `${label} 1-srv iron`);
        assert.ok(f1.micros.vita > 0 && f1.micros.folate > 0, `${label} vita/folate preserved`);
        assert.equal(res.tiny.items[0].matched, true, `${label} tiny cookedWeightG must not yield servingSize 0`);
        assert.ok(res.tiny.items[0].food.servingSize >= 1);
    }
});

test('T5-C2-GAP-05: Smart Grocery FNV-1a IDs have 0 collisions across all 582 staples + non-ASCII custom foods', () => {
    const env = createEnv({ strictCsp: false });
    const res = plain(env.run(`(() => {
        const extra = [
            { name: 'दाल मखनी', servingSize: 200, servingUnit: 'g' },
            { name: 'पनीर टिक्का', servingSize: 150, servingUnit: 'g' },
            { name: 'ラーメン', servingSize: 400, servingUnit: 'g' },
            { name: '餃子', servingSize: 120, servingUnit: 'g' }
        ];
        const all = aggregateFoodsToGroceries([...localFoodDatabase, ...extra]);
        const ids = all.map(x => x.id);

        const sRaw = localFoodDatabase.find(f => f.name === 'Atlantic Salmon (Raw)');
        const sGrl = localFoodDatabase.find(f => f.name === 'Atlantic Salmon (Grilled, Cooked)');
        appState.groceryList = aggregateFoodsToGroceries([sRaw, sGrl]);
        const id0 = appState.groceryList[0].id;
        const id1 = appState.groceryList[1].id;
        toggleGroceryItem(id1);
        const afterToggle = appState.groceryList.map(g => ({ id: g.id, checked: g.checked }));
        removeGroceryItem(id1);
        const afterRemove = appState.groceryList.map(g => g.id);
        return { total: all.length, unique: new Set(ids).size, id0, id1, afterToggle, afterRemove };
    })()`));

    assert.equal(res.unique, res.total, `Expected 0 grocery ID collisions (${res.unique} / ${res.total})`);
    assert.notEqual(res.id0, res.id1);
    assert.equal(res.afterToggle[0].checked, false, 'Toggling item[1] must NOT toggle item[0]');
    assert.equal(res.afterToggle[1].checked, true, 'Toggling item[1] must toggle item[1]');
    assert.deepEqual(res.afterRemove, [res.id0], 'Removing item[1] must leave item[0] intact');
});

test('T5-C2-GAP-06: Multi-add deduplicates via food identity key across browse and text search', () => {
    const env = createEnv({ strictCsp: false });
    const res = plain(env.run(`(() => {
        openFoodSearchModal('lunch');
        toggleMultiAddMode(true);
        setSearchCuisineFilter('Indian');
        const dalBrowse = lastRenderedFoods.find(f => f.name.includes('Dal Tadka'));
        toggleSearchFoodSelection(dalBrowse, null);
        const countAfterBrowseSelect = selectedSearchFoods.length;

        document.getElementById('food-search-input').value = 'dal tadka';
        triggerMainSearch();
        const rows = document.getElementById('search-results-container').children.filter(c => c.classList.contains('result'));
        const dalRow = rows.find(r => r.innerHTML.includes('Dal Tadka'));
        const shownSelected = dalRow ? dalRow.classList.contains('is-selected') : false;
        const dalSearch = lastRenderedFoods.find(f => f.name.includes('Dal Tadka'));
        toggleSearchFoodSelection(dalSearch, dalRow);
        const countAfterDeselect = selectedSearchFoods.length;
        toggleSearchFoodSelection(dalSearch, dalRow);
        const countAfterReselect = selectedSearchFoods.length;
        return { countAfterBrowseSelect, shownSelected, countAfterDeselect, countAfterReselect };
    })()`));

    assert.equal(res.countAfterBrowseSelect, 1);
    assert.equal(res.shownSelected, true, 'Dal Tadka search row must highlight as selected after browse selection');
    assert.equal(res.countAfterDeselect, 0, 'Tapping Dal Tadka search row must deselect, not duplicate');
    assert.equal(res.countAfterReselect, 1);
});

test('T5-C2-GAP-07: foldGroceryText neutralizes 50k Zalgo DoS (<25ms) while preserving NFC & NFD categorization', () => {
    const env = createEnv({ strictCsp: false });
    const t0 = performance.now();
    const folded = env.run(`foldGroceryText('a' + '\\u0315\\u0300'.repeat(25000))`);
    const elapsed = performance.now() - t0;
    assert.equal(folded, 'a');
    assert.ok(elapsed < 25, `foldGroceryText took ${elapsed.toFixed(2)}ms (expected <25ms)`);

    for (const [name, expectedCat] of [
        ['Phở Bò', 'grains'],
        ['Bánh Mì', 'grains'],
        ['Pão de Queijo', 'grains'],
        ['Köttbullar', 'protein']
    ]) {
        const nfcCat = env.run(`categorizeGroceryFood({ name: ${json(name.normalize('NFC'))} })`);
        const nfdCat = env.run(`categorizeGroceryFood({ name: ${json(name.normalize('NFD'))} })`);
        assert.equal(nfcCat, expectedCat);
        assert.equal(nfdCat, expectedCat);
    }
});

test('T5-C2-GAP-08: toggleFavoriteFood respects submitted query state & preserves in-flight pending skeleton', () => {
    const env = createEnv({ strictCsp: false });

    // 1. Unsubmitted text while #often-logged-panel visible must NOT inject "No matches..."
    const p1 = plain(env.run(`(() => {
        openFoodSearchModal('lunch');
        document.getElementById('food-search-input').value = 'paneer';
        toggleFavoriteFood(localFoodDatabase[0]);
        return {
            resHtml: document.getElementById('search-results-container').innerHTML,
            oftenHidden: document.getElementById('often-logged-panel').classList.contains('hidden'),
            isFav: isFavoriteFood(localFoodDatabase[0])
        };
    })()`));
    assert.equal(p1.resHtml, '', 'Unsubmitted input must not inject "No matches..." on favorite toggle');
    assert.equal(p1.oftenHidden, false);
    assert.equal(p1.isFav, true);

    // 2. Empty-query Indian browse + unsubmitted text + toggleFavoriteFood updates star in browse results
    const p2 = plain(env.run(`(() => {
        openFoodSearchModal('lunch');
        setSearchCuisineFilter('Indian');
        const firstIndian = lastRenderedFoods[0];
        document.getElementById('food-search-input').value = 'unsubmitted';
        toggleFavoriteFood(firstIndian);
        const firstRow = document.getElementById('search-results-container').children.find(c => c.classList.contains('result'));
        return { hasActiveStar: Boolean(firstRow && firstRow.innerHTML.includes('result-fav is-active')) };
    })()`));
    assert.equal(p2.hasActiveStar, true);

    // 3. In-flight pending search preserves lastRenderedPending === true on toggleFavoriteFood
    const p3 = plain(env.run(`(() => {
        openFoodSearchModal('lunch');
        document.getElementById('food-search-input').value = 'chicken';
        lastSearchQueryText = 'chicken';
        lastSearchResults = rustWasm.searchStaples('chicken', 5);
        renderSearchResults(lastSearchResults, { pending: true, matchedMeals: [] });
        const before = lastRenderedPending;
        toggleFavoriteFood(lastSearchResults[0]);
        return { before, after: lastRenderedPending };
    })()`));
    assert.equal(p3.before, true);
    assert.equal(p3.after, true);
});

test('T5-C2-GAP-09: Omnibox ArrowDown/ArrowUp keyboard navigation preserves matched Saved Meals', () => {
    const env = createEnv({ strictCsp: false });
    const res = plain(env.run(`(() => {
        appState.savedMeals = [{
            id: 'sm_pb', name: 'Paneer Power Bowl', servings: 1,
            items: [{ name: 'Paneer', calories: 265, protein: 18, carbs: 3, fats: 21, servingSize: 100, servingUnit: 'g' }]
        }];
        openOmniboxModal();
        document.getElementById('omnibox-input').value = 'paneer';
        onOmniboxInput('paneer');
        const hasBefore = document.getElementById('omnibox-results').children.some(c => c.innerHTML.includes('Paneer Power Bowl'));
        onOmniboxKeydown({ key: 'ArrowDown', preventDefault() {} });
        const idxDown = omniboxSelectedIndex;
        const hasAfterDown = document.getElementById('omnibox-results').children.some(c => c.innerHTML.includes('Paneer Power Bowl'));
        onOmniboxKeydown({ key: 'ArrowUp', preventDefault() {} });
        const idxUp = omniboxSelectedIndex;
        const hasAfterUp = document.getElementById('omnibox-results').children.some(c => c.innerHTML.includes('Paneer Power Bowl'));
        return { hasBefore, hasAfterDown, hasAfterUp, idxDown, idxUp };
    })()`));

    assert.equal(res.hasBefore, true);
    assert.equal(res.hasAfterDown, true, 'Saved Meal vanished on ArrowDown');
    assert.equal(res.hasAfterUp, true, 'Saved Meal vanished on ArrowUp');
    assert.equal(res.idxDown, 1);
    assert.equal(res.idxUp, 0);
});

test('T5-C2-GAP-10: findCustomPackForFood prevents exact-name collision on built-in staples while keeping custom frequency copies editable', () => {
    const env = createEnv({ strictCsp: false });
    const res = plain(env.run(`(() => {
        const customPaneer = {
            id: 'custom_paneer_1',
            name: 'Paneer (Indian Cheese)',
            brand: 'Amul',
            calories: 320,
            protein: 20,
            carbs: 2,
            fats: 25,
            servingSize: 100,
            servingUnit: 'g',
            type: 'Custom Import'
        };
        appState.customPacks = [customPaneer];
        const builtIn = localFoodDatabase.find(f => f.name === 'Paneer (Indian Cheese)');
        const freshWasm = rustWasm.searchStaples('paneer', 5).find(f => f.name === 'Paneer (Indian Cheese)');
        const loggedCopy = { ...customPaneer, id: 'entry_999', type: 'Custom Import' };

        openFoodSearchModal('lunch');
        document.getElementById('food-search-input').value = 'paneer';
        triggerMainSearch();
        setSearchDensityFilter('custom');
        const customFilterNames = lastRenderedFoods.map(f => ({ id: f.id || null, cal: f.calories }));
        return {
            builtInMatch: findCustomPackForFood(builtIn)?.id || null,
            freshWasmMatch: findCustomPackForFood(freshWasm)?.id || null,
            loggedCopyMatch: findCustomPackForFood(loggedCopy)?.id || null,
            customFilterNames
        };
    })()`));

    assert.equal(res.builtInMatch, null);
    assert.equal(res.freshWasmMatch, null);
    assert.equal(res.loggedCopyMatch, 'custom_paneer_1');
    assert.deepEqual(res.customFilterNames, [{ id: 'custom_paneer_1', cal: 320 }]);
});

test('T5-C2-GAP-11: scanner.ts showBatchCard uses getDisplayBrand and suppresses raw NDB/internal stores', () => {
    const env = createEnv({ strictCsp: false });
    for (const store of ['IFCT 2017', 'USDA Branded', 'Generic Staple', 'CIQUAL (France)', 'Manual Entry']) {
        env.run(`showBatchCard({ name: 'Test Staple', calories: 120, protein: 5, carbs: 20, fats: 2, servingSize: 100, servingUnit: 'g', store: ${json(store)} }, '012345678905', false)`);
        const html = env.document.getElementById('scanner-result').innerHTML;
        assert.ok(html.includes('Test Staple') && html.includes('120 kcal'), `showBatchCard did not render food card for store "${store}"`);
        assert.equal(html.includes(store), false, `showBatchCard leaked internal store "${store}"`);
    }
    env.run(`showBatchCard({ name: 'Amul Paneer', brand: 'Amul', calories: 290, protein: 18, carbs: 3, fats: 23, servingSize: 100, servingUnit: 'g', store: 'Open Food Facts' }, '012345678905', false)`);
    assert.ok(env.document.getElementById('scanner-result').innerHTML.includes('Amul'));
});

test('T5-C2-GAP-12: Smart Grocery achieves 0/582 "other" tail & fixes all keyword precedence misclassifications', () => {
    const env = createEnv({ strictCsp: false });
    const otherStaples = plain(env.run(`localFoodDatabase.filter(f => categorizeGroceryFood(f) === 'other').map(f => f.name)`));
    assert.deepEqual(otherStaples, [], `Unexpected 'other' staples: ${otherStaples.join(', ')}`);

    const expected = [
        ['Khaman Dhokla', 'pantry'],
        ['Samosa', 'pantry'],
        ['Khandvi', 'pantry'],
        ['Onion / Vegetable Pakora', 'pantry'],
        ['Gatte ki Sabzi', 'produce'],
        ['Greek Salad', 'produce'],
        ['Caprese Salad', 'produce'],
        ['Cucumber Raita', 'dairy'],
        ['Miso Soup', 'pantry'],
        ['Stroopwafel', 'grains'],
        ['Dutch Pea Soup', 'pantry'],
        ['Hot and Sour Soup', 'pantry'],
        ['Poutine', 'produce']
    ];
    for (const [prefix, cat] of expected) {
        const actual = env.run(`(() => {
            const f = localFoodDatabase.find(x => x.name.startsWith(${json(prefix)}));
            if (!f) throw new Error('Missing staple ' + ${json(prefix)});
            return categorizeGroceryFood(f);
        })()`);
        assert.equal(actual, cat, `${prefix} expected '${cat}', got '${actual}'`);
    }
    assert.equal(env.run(`categorizeGroceryFood({ name: 'Mystery Fusion X99' })`), 'other');
});

test('T5-C2-GAP-13: shouldTreatAsNaturalMeal masks bare compound dishes while keeping quantified/multi-item triggers true', () => {
    const env = createEnv({ strictCsp: false });
    for (const bare of [
        'Hot and Sour Soup',
        'Jamaican Rice and Peas',
        'Bangers and Mash',
        'Beef and Broccoli Stir-Fry',
        'Thai Green Curry with Chicken',
        'Chicken Satay with Peanut Sauce',
        'Fish and Chips'
    ]) {
        assert.equal(env.run(`shouldTreatAsNaturalMeal(${json(bare)})`), false, `Bare compound dish should not trigger NLP: ${bare}`);
    }
    for (const phrase of [
        '1 bowl Hot and Sour Soup',
        'Bangers and Mash and 1 apple',
        'Bangers and Mash, 1 banana',
        '200g beef and 100g broccoli'
    ]) {
        assert.equal(env.run(`shouldTreatAsNaturalMeal(${json(phrase)})`), true, `Expected NLP trigger true: ${phrase}`);
    }
});

test('T5-C2-GAP-14: Offline search guard (0 fetches), in-flight pending preserve, source toggle reactivity & Describe mealOverride sync', () => {
    // 14a: Offline guard -> 0 fetches, pending === false
    const offEnv = createEnv({ online: false });
    offEnv.run(`
        openFoodSearchModal('lunch');
        document.getElementById('food-search-input').value = 'chicken';
        triggerMainSearch();
    `);
    assert.equal(offEnv.fetchCalls.length, 0, 'Offline search must make 0 network fetches');
    assert.equal(offEnv.run('lastRenderedPending'), false);
    assert.ok(offEnv.run('lastRenderedFoods.length') > 0, 'Offline search must still render local staple matches');

    // 14b: In-flight density switch preserves lastRenderedPending === true
    const pendEnv = createEnv({ online: true, fetchImpl: () => new Promise(() => {}) });
    pendEnv.run(`
        openFoodSearchModal('lunch');
        document.getElementById('food-search-input').value = 'chicken';
        triggerMainSearch();
    `);
    assert.equal(pendEnv.run('lastRenderedPending'), true);
    pendEnv.run(`setSearchDensityFilter('high_protein')`);
    assert.equal(pendEnv.run('lastRenderedPending'), true, 'Same-query density switch must preserve in-flight pending skeleton');

    // 14c: All 5 #source-toggle-* checkboxes have onchange="onSearchSourceToggleChange()" + invalidate setSearchDensityFilter cache
    const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    for (const id of ['source-toggle-staples', 'source-toggle-custom', 'source-toggle-off', 'source-toggle-usda', 'source-toggle-ai']) {
        assert.ok(
            new RegExp(`id="${id}"[^>]*onchange="onSearchSourceToggleChange\\(\\)"`, 'i').test(indexHtml),
            `Missing onchange="onSearchSourceToggleChange()" on #${id} in index.html`
        );
    }
    const srcEnv = createEnv({ online: false });
    const srcRes = plain(srcEnv.run(`(() => {
        openFoodSearchModal('lunch');
        document.getElementById('food-search-input').value = 'paneer';
        triggerMainSearch();
        const withStaples = lastRenderedFoods.length;
        document.getElementById('source-toggle-staples').checked = false;
        setSearchDensityFilter('high_protein');
        const afterUncheckDensity = lastRenderedFoods.length;
        document.getElementById('source-toggle-staples').checked = true;
        onSearchSourceToggleChange();
        const afterRecheckToggle = lastRenderedFoods.length;
        return { withStaples, afterUncheckDensity, afterRecheckToggle };
    })()`));
    assert.ok(srcRes.withStaples > 0);
    assert.equal(srcRes.afterUncheckDensity, 0, 'Unchecking staples + density switch must invalidate stale cache');
    assert.ok(srcRes.afterRecheckToggle > 0, 'onSearchSourceToggleChange must refresh active results');

    // 14d: Describe Meal syncs parsed.mealOverride while respecting manual setDescribeMeal
    const descEnv = createEnv({ online: false });
    const descRes = plain(descEnv.run(`(() => {
        openDescribeModal('breakfast');
        fillDescribeExample('2 rotis and 1 katori dal tadka for dinner');
        const slotAuto = currentSearchMealSlot;
        logDescribeOfflineMeal();
        const dinnerCount = appState.dailyLogs[appState.currentDate].meals.dinner.length;
        const breakfastCount = appState.dailyLogs[appState.currentDate].meals.breakfast.length;

        openDescribeModal('breakfast');
        fillDescribeExample('2 rotis and 1 katori dal tadka for dinner');
        setDescribeMeal('lunch');
        logDescribeOfflineMeal();
        const lunchCount = appState.dailyLogs[appState.currentDate].meals.lunch.length;
        return { slotAuto, dinnerCount, breakfastCount, lunchCount };
    })()`));
    assert.equal(descRes.slotAuto, 'dinner');
    assert.equal(descRes.dinnerCount, 2);
    assert.equal(descRes.breakfastCount, 0);
    assert.equal(descRes.lunchCount, 2, 'Manual setDescribeMeal("lunch") must override parsed mealOverride');
});

test('T5-C2-GAP-15: Empty-query searchLocalUnified skips redundant rustWasm.dedupeFoods roundtrip when no custom/mutated entries exist', () => {
    const env = createEnv({ strictCsp: false });
    const res = plain(env.run(`(() => {
        let dedupeCalls = 0;
        const orig = rustWasm.dedupeFoods;
        rustWasm.dedupeFoods = list => { dedupeCalls++; return orig(list); };
        const r1 = searchLocalUnified('', { cuisine: 'Indian', limit: 1000 });
        const callsNoCustom = dedupeCalls;
        appState.customPacks = [{
            id: 'c_ind_1', name: 'Homemade Paneer Bhurji', calories: 210, protein: 16, carbs: 6, fats: 14,
            servingSize: 100, servingUnit: 'g', cuisine: 'North Indian', region: 'Indian', type: 'Custom Import'
        }];
        const r2 = searchLocalUnified('', { cuisine: 'Indian', limit: 1000 });
        const callsWithCustom = dedupeCalls;
        rustWasm.dedupeFoods = orig;
        return {
            len1: r1.foods.length,
            callsNoCustom,
            len2: r2.foods.length,
            first2: r2.foods[0]?.name || null,
            callsWithCustom
        };
    })()`));
    assert.equal(res.callsNoCustom, 0, 'Empty-query browse without custom/mutated entries must make 0 dedupeFoods calls');
    assert.equal(res.len1, 866);
    assert.equal(res.callsWithCustom, 1, 'With Indian custom pack, dedupeFoods must run once');
    assert.equal(res.len2, 867);
    assert.equal(res.first2, 'Homemade Paneer Bhurji');
});

test('T5-C1-R4-01: scaleFoodPortion 1e12 ceiling & parseNaturalMeal overflow rejection (no i64 wraparound to -2) in WASM & Strict-CSP', () => {
    const envs = [createEnv({ strictCsp: false }), createEnv({ strictCsp: true })];
    const results = envs.map(env => plain(env.run(`(() => {
        const chicken = {
            name: 'Chicken Breast', calories: 165, protein: 31, carbs: 0, fats: 3.6,
            servingSize: 100, servingUnit: 'g', micros: { sodium: 74 }
        };
        const microHeavy = {
            name: 'Mineral Salt', calories: 0, protein: 0, carbs: 0, fats: 0,
            servingSize: 100, servingUnit: 'g', micros: { sodium: 38000 }
        };
        let macroErr = null;
        try { rustWasm.scaleFoodPortion(chicken, 1e19); } catch (e) { macroErr = e.message; }
        let microErr = null;
        try { rustWasm.scaleFoodPortion(microHeavy, 1e10); } catch (e) { microErr = e.message; }
        const okScaled = rustWasm.scaleFoodPortion(chicken, 1000);
        const huge1 = rustWasm.parseNaturalMeal('9999999999999999999g chicken, 9999999999999999999g chicken', []);
        const huge2 = rustWasm.parseNaturalMeal('chicken x1e20, chicken x1e20', []);
        const huge3 = rustWasm.parseNaturalMeal('1' + '0'.repeat(306) + ' g chicken', []);
        return {
            macroErr,
            microErr,
            okCal: okScaled.calories,
            huge1,
            huge2,
            huge3
        };
    })()`)));

    for (const r of results) {
        assert.match(r.macroErr || '', /Amount is too large/);
        assert.match(r.microErr || '', /Amount is too large/);
        assert.equal(r.okCal, 1650);
        for (const parsed of [r.huge1, r.huge2, r.huge3]) {
            assert.equal(parsed.totals.calories, 0, 'Overflowing NLP meal must yield totals.calories === 0 (never -2)');
            assert.ok(parsed.items.length >= 1);
            for (const it of parsed.items) {
                assert.equal(it.matched, false);
                assert.equal(it.food, null);
            }
        }
    }
    assert.deepStrictEqual(results[0], results[1], 'WASM and Strict-CSP Fallback must match identically on overflow inputs');
});

test('T5-C1-R4-02: Strict-CSP exact parity for estimateExerciseKcal (all 12 types), estimateBmr, ringStrokeMetrics & calculateStreakMetrics', () => {
    const envs = [createEnv({ strictCsp: false }), createEnv({ strictCsp: true })];
    const [w, fb] = envs.map(env => plain(env.run(`(() => {
        const types = [
            'Walking', 'Brisk walking', 'Running', 'Cycling', 'Strength training',
            'Swimming', 'HIIT', 'Yoga', 'Hiking', 'Sports', 'Dancing', 'Other', 'toString'
        ];
        const ex = {};
        for (const t of types) {
            ex[t] = [
                rustWasm.estimateExerciseKcal(t, 30, 75),
                rustWasm.estimateExerciseKcal(t, 45, 82.5),
                rustWasm.estimateExerciseKcal(t, NaN, 75)
            ];
        }
        const bmr = [
            rustWasm.estimateBmr('male', 25, 5, 10, 75.5),
            rustWasm.estimateBmr('female', 30, 5, 5, 62),
            rustWasm.estimateBmr('other', 28, 5, 8, 70),
            rustWasm.estimateBmr(undefined, 30, 5, 10, 75)
        ];
        const rings = [];
        for (const name of ['kcal', 'protein', 'carbs', 'fat', 'unknown', 'toString']) {
            for (const frac of [0, 0.002, 0.005, 0.006, 0.5, 1, 1.002, 1.5, -1, NaN, Infinity]) {
                rings.push(rustWasm.ringStrokeMetrics(name, frac));
            }
        }
        const streaks = {
            invalidSingle: rustWasm.calculateStreakMetrics(['not-a-date'], '2026-10-05'),
            invalidMulti: rustWasm.calculateStreakMetrics(['2026-02-31', 'garbage'], '2026-10-05'),
            unpadded: rustWasm.calculateStreakMetrics(['2026-10-5'], '2026-10-05'),
            paddedSpaces: rustWasm.calculateStreakMetrics([' 2026-10-05 '], '2026-10-05'),
            activeRun: rustWasm.calculateStreakMetrics(['2026-10-03', '2026-10-04', '2026-10-05', '2026-10-01'], '2026-10-05'),
            yesterdayRun: rustWasm.calculateStreakMetrics(['2026-10-01', '2026-10-02', '2026-10-03', '2026-10-04'], '2026-10-05')
        };
        return { ex, bmr, rings, streaks };
    })()`)));

    assert.deepStrictEqual(fb, w, 'Strict-CSP Fallback must match WASM bit-for-bit for exercise, BMR, rings & streaks');
    // ACSM Net Active kcal: (MET - 1.0) * 3.5 * weight_kg / 200 * minutes
    // 30 min @ 75 kg: Brisk walking (4.3 MET)=130, Yoga (2.5 MET)=59, Hiking (6.0 MET)=197, HIIT (8.0 MET)=276
    assert.equal(w.ex['Brisk walking'][0], 130);
    assert.equal(w.ex['Yoga'][0], 59);
    assert.equal(w.ex['Hiking'][0], 197);
    assert.equal(w.ex['HIIT'][0], 276);
    assert.equal(w.bmr[0], 1746.25);
    assert.equal(w.bmr[2], 1478.5);
    assert.equal(w.rings[1].dasharray, '546.64 546.64');
    assert.equal(w.rings[1].opacity, '0');
    assert.deepStrictEqual(w.streaks.invalidSingle, { current: 0, best: 0 });
    assert.deepStrictEqual(w.streaks.invalidMulti, { current: 0, best: 0 });
    assert.deepStrictEqual(w.streaks.unpadded, { current: 1, best: 1 });
    assert.deepStrictEqual(w.streaks.paddedSpaces, { current: 1, best: 1 });
    assert.deepStrictEqual(w.streaks.activeRun, { current: 3, best: 3 });
    assert.deepStrictEqual(w.streaks.yesterdayRun, { current: 4, best: 4 });
});

test('T5-C1-R4-03: WASM FFI hostile-input guards (goalLineSvg, mergeHealthResults, chart SVGs) & svgNum non-finite parity', () => {
    const envs = [createEnv({ strictCsp: false }), createEnv({ strictCsp: true })];
    const [w, fb] = envs.map(env => plain(env.run(`(() => {
        const nums = [NaN, Infinity, -Infinity, 1e308, -0, 12.34].map(v => rustWasm.svgNum(v));
        const glNull = rustWasm.goalLineSvg(null);
        const glUndef = rustWasm.goalLineSvg(undefined);
        const mergedHostile = rustWasm.mergeHealthResults([null, 123, undefined], 'lbs');
        const mergedNull = rustWasm.mergeHealthResults(null, 'lbs');
        const mergedEmpty = rustWasm.mergeHealthResults([], 'lbs');
        const barUndef = rustWasm.barChartSvg(undefined);
        const barObj = rustWasm.barChartSvg({});
        const pairUndef = rustWasm.pairBarChartSvg(undefined);
        const pairObj = rustWasm.pairBarChartSvg({});
        const lineUndef = rustWasm.lineChartSvg(undefined);
        const lineObj = rustWasm.lineChartSvg({});
        return { nums, glNull, glUndef, mergedHostile, mergedNull, mergedEmpty, barUndef, barObj, pairUndef, pairObj, lineUndef, lineObj };
    })()`)));

    for (const r of [w, fb]) {
        assert.deepStrictEqual(r.nums, [0, 0, 0, 0, 0, 12.3]);
        assert.equal(typeof r.glNull, 'string');
        assert.equal(typeof r.glUndef, 'string');
        assert.ok(r.glNull.includes('<line'), 'goalLineSvg(null) must render an SVG <line>');
        assert.equal(r.glUndef, r.glNull, 'goalLineSvg(undefined) must equal goalLineSvg(null)');
        assert.ok(!/NaN|inf/i.test(r.glNull), 'goalLineSvg(null) must not emit NaN/inf');
        assert.deepStrictEqual(r.mergedHostile, r.mergedEmpty);
        assert.deepStrictEqual(r.mergedNull, r.mergedEmpty);
        assert.deepStrictEqual(r.mergedHostile.days, {});
        assert.deepStrictEqual(r.mergedHostile.files, []);
        assert.equal(r.mergedHostile.counts.steps, 0);
        assert.equal(r.mergedHostile.counts.calories, 0);
        assert.equal(r.mergedHostile.counts.weight, 0);
        assert.equal(r.barUndef, r.barObj, 'barChartSvg(undefined) must equal barChartSvg({})');
        assert.equal(r.pairUndef, r.pairObj, 'pairBarChartSvg(undefined) must equal pairBarChartSvg({})');
        assert.equal(r.lineUndef, r.lineObj, 'lineChartSvg(undefined) must equal lineChartSvg({})');
        assert.ok(r.barUndef.includes('<svg'));
        assert.ok(r.pairUndef.includes('<svg'));
        assert.ok(r.lineUndef.includes('<svg'));
    }
});

test('T5-C1-R4-04: Strict-CSP radix coercion, NLP thousands-fractions, BOM/NEL whitespace & strict YYYY-MM-DD coaching parity', () => {
    const envs = [createEnv({ strictCsp: false }), createEnv({ strictCsp: true })];
    const [w, fb] = envs.map(env => plain(env.run(`(() => {
        const norm = rustWasm.normalizeNutritionObject(
            { name: 'Test', calories: '0x10', protein: '0b101', carbs: '0o10', fats: '12.5', micros: { iron: '0x10', zinc: '2.5' } },
            'fb_1'
        );
        const nlp = [
            rustWasm.parseNaturalMeal('1,000½ g chicken', []),
            rustWasm.parseNaturalMeal('1,000 1/2 g chicken', []),
            rustWasm.parseNaturalMeal('1.5½ cups oats', []),
            rustWasm.parseNaturalMeal('1½\\u2028eggs', [])
        ];
        const bc = {
            bomClean: rustWasm.cleanBarcode('\\uFEFF036000291452'),
            bomOk: rustWasm.isAcceptableBarcode('\\uFEFF036000291452'),
            nelClean: rustWasm.cleanBarcode('\\u0085036-000 291452'),
            nelOk: rustWasm.isAcceptableBarcode('\\u0085036-000 291452')
        };
        const sq = {
            nelPc: rustWasm.normalizeSmartSearchQuery('2\\u0085pc'),
            bomQ: rustWasm.normalizeSmartSearchQuery('\\uFEFFchicken'),
            nelTrim: rustWasm.normalizeSmartSearchQuery('\\u0085chicken\\u0085')
        };
        const adaptive = rustWasm.computeAdaptiveExpenditure({
            baselineTdee: 2200,
            todayKey: '2026-10-10',
            intakeDays: [
                { date: '2026-10-04', calories: 2000, logged: true },
                { date: '2026-10-5', calories: 2100, logged: true }
            ],
            weightsKg: [
                { date: '2026-10-04', value: 75 },
                { date: '2026-10-5', value: 74.8 }
            ]
        });
        const sim = rustWasm.computeGoalSimulation({
            currentWeightKg: 80,
            goalWeightKg: 75,
            tdee: 2400,
            today: '2026-10-05',
            targetDate: '2026-12-5'
        });
        return { norm, nlp, bc, sq, adaptive, sim };
    })()`)));

    assert.deepStrictEqual(fb, w, 'Strict-CSP Fallback must match WASM identically across C1-R4-04 cases');
    assert.equal(w.norm.calories, 0);
    assert.equal(w.norm.protein, 0);
    assert.equal(w.norm.carbs, 0);
    assert.equal(w.norm.fats, 12.5);
    assert.equal(w.norm.micros.iron, 0);
    assert.equal(w.norm.micros.zinc, 2.5);
    assert.equal(w.nlp[0].items[0].amount, 1000.5);
    assert.equal(w.nlp[0].totals.calories, 1651);
    assert.equal(w.nlp[1].items[0].amount, 1000.5);
    assert.equal(w.nlp[2].items[0].amount, 160);
    assert.equal(w.nlp[3].items[0].amount, 75);
    assert.equal(w.bc.bomClean, '\uFEFF036000291452');
    assert.equal(w.bc.bomOk, false);
    assert.equal(w.bc.nelClean, '036000291452');
    assert.equal(w.bc.nelOk, true);
    assert.deepStrictEqual(w.sq.nelPc, { original: '2\u0085pc', normalized: '2 pc', inferredStore: 'all' });
    assert.deepStrictEqual(w.sq.bomQ, { original: '\uFEFFchicken', normalized: '\uFEFFchicken', inferredStore: 'all' });
    assert.deepStrictEqual(w.sq.nelTrim, { original: 'chicken', normalized: 'chicken', inferredStore: 'all' });
    assert.equal(w.adaptive.loggedDays, 1);
    assert.equal(w.adaptive.weighInCount, 1);
});

test('T5-I4-C2-GAP-01: Non-finite (1e400/Infinity) form guards & renderReviewFitPills crash isolation in WASM & Strict-CSP', () => {
    for (const strictCsp of [false, true]) {
        const env = createEnv({ strictCsp });
        const out = plain(env.run(`(() => {
            // 1. saveCustomFood rejects 1e400 size/calories without mutating customPacks
            document.getElementById('custom-food-name').value = 'Evil Custom';
            document.getElementById('custom-food-size').value = '1e400';
            document.getElementById('custom-food-calories').value = '1e400';
            document.getElementById('custom-micro-iron').value = '1e400';
            saveCustomFood();
            const afterBadCustom = appState.customPacks.length;

            // 2. Valid size/calories with 1e400 micro clamps micro to 0 cleanly
            document.getElementById('custom-food-name').value = 'Safe Custom';
            document.getElementById('custom-food-size').value = '100';
            document.getElementById('custom-food-calories').value = '200';
            document.getElementById('custom-micro-iron').value = '1e400';
            saveCustomFood();
            const savedCustomIron = appState.customPacks[0]?.micros?.iron;

            // 3. openFoodReview on zero-size food does not throw in renderReviewFitPills
            openFoodReview({ name: 'Broken Zero', calories: 100, protein: 10, carbs: 10, fats: 2, servingSize: 0, servingUnit: 'g' });
            const reviewBtnDisabled = document.getElementById('review-add-btn').disabled;
            const fitPillsHidden = document.getElementById('review-fit-pills').classList.contains('hidden');

            // 4. saveRecipeBuilder clamps 1e400 servings & cookedWeightG cleanly
            recipeDraftItems = [{ name: 'Chicken Breast', calories: 165, protein: 31, carbs: 0, fats: 3.6, servingSize: 100, servingUnit: 'g' }];
            document.getElementById('recipe-edit-id').value = '';
            document.getElementById('recipe-name').value = 'Test Pot';
            document.getElementById('recipe-servings').value = '1e400';
            document.getElementById('recipe-cooked-weight').value = '1e400';
            saveRecipeBuilder();
            const rec = appState.savedMeals[appState.savedMeals.length - 1];

            // 5. logSavedMeal & logSavedMealByCookedGrams handle Infinity safely
            const loggedInf = logSavedMeal(rec.id, 'breakfast', Infinity);
            appState.savedMeals.push({
                id: 'sm_cooked', name: 'Cooked Dal', servings: 2, cookedWeightG: 400,
                items: [{ name: 'Dal Tadka', calories: 200, protein: 12, carbs: 30, fats: 4, servingSize: 200, servingUnit: 'g' }]
            });
            const lunchBefore = (appState.dailyLogs[appState.currentDate]?.meals?.lunch || []).length;
            logSavedMealByCookedGrams('sm_cooked', Infinity, 'lunch');
            const lunchAfterInf = (appState.dailyLogs[appState.currentDate]?.meals?.lunch || []).length;
            logSavedMealByCookedGrams('sm_cooked', 200, 'lunch');
            const lunchAfterValid = (appState.dailyLogs[appState.currentDate]?.meals?.lunch || []).length;

            // 6. saveExercise rejects 1e400 calories & nulls 1e400 minutes
            document.getElementById('exercise-type').value = 'Running';
            document.getElementById('exercise-minutes').value = '1e400';
            document.getElementById('exercise-calories').value = '1e400';
            saveExercise();
            const exAfterBad = (appState.dailyLogs[appState.currentDate]?.exercise || []).length;
            document.getElementById('exercise-calories').value = '250';
            saveExercise();
            const exGood = (appState.dailyLogs[appState.currentDate]?.exercise || [])[0];

            return {
                afterBadCustom,
                savedCustomIron,
                reviewBtnDisabled,
                fitPillsHidden,
                recServings: rec.servings,
                recCooked: rec.cookedWeightG === undefined ? null : rec.cookedWeightG,
                loggedInfCal: loggedInf[0]?.calories,
                lunchBefore,
                lunchAfterInf,
                lunchAfterValid,
                exAfterBad,
                exGood
            };
        })()`));

        assert.equal(out.afterBadCustom, 0, `strictCsp=${strictCsp}: 1e400 custom food must be rejected`);
        assert.equal(out.savedCustomIron, 0, `strictCsp=${strictCsp}: 1e400 micro must clamp to 0`);
        assert.equal(out.reviewBtnDisabled, true, `strictCsp=${strictCsp}: zero-size food review button must be disabled`);
        assert.equal(out.fitPillsHidden, true, `strictCsp=${strictCsp}: fit pills must hide on invalid portion`);
        assert.equal(out.recServings, 1);
        assert.equal(out.recCooked, null);
        assert.equal(Number.isFinite(out.loggedInfCal), true);
        assert.equal(out.lunchAfterInf, out.lunchBefore);
        assert.equal(out.lunchAfterValid, out.lunchBefore + 1);
        assert.equal(out.exAfterBad, 0);
        assert.equal(out.exGood.minutes, null);
        assert.equal(out.exGood.calories, 250);
    }
});

test('T5-I4-C2-GAP-02: migrateAndSanitizeState blocks __proto__/constructor hijacking & strips null/non-object items before renderAll', () => {
    for (const strictCsp of [false, true]) {
        const env = createEnv({ strictCsp });
        const out = plain(env.run(`(() => {
            const raw = JSON.parse(
                '{"targets":{"__proto__":999,"constructor":888,"prototype":777,"calories":2100},' +
                '"dailyLogs":{"__proto__":{"meals":{"breakfast":[{"name":"pwn","calories":10}]}},' +
                '"constructor":{"meals":{"lunch":[{"name":"ctor"}]}},' +
                '"not-a-date":{"meals":{"dinner":[]}},' +
                '"2026-10-05":{"meals":{"breakfast":[null,"bad",42,[],{"name":"Egg","calories":70,"protein":6,"carbs":0.5,"fats":5,"servingSize":50,"servingUnit":"g"}]},' +
                '"exercise":[null,{"id":"ex1","name":"Walking","minutes":20,"calories":90}]}},' +
                '"customPacks":[null,123,{"name":"Valid Custom","calories":100,"servingSize":100,"servingUnit":"g"}],' +
                '"savedMeals":[{"id":"s1","name":"Bad Recipe","items":[null,"x",{"name":"Egg","calories":70,"servingSize":50,"servingUnit":"g"}]}],' +
                '"dayTemplates":[{"id":"t1","name":"Bad Tpl","meals":{"breakfast":[null,{"name":"Egg","calories":70}]}}]}'
            );
            const m = migrateAndSanitizeState(raw);
            appState = m;
            appState.currentDate = '2026-10-05';
            renderAll();
            return {
                logsProtoOk: Object.getPrototypeOf(m.dailyLogs) === Object.prototype,
                logsMealsUndef: m.dailyLogs.meals === undefined,
                logKeys: Object.keys(m.dailyLogs),
                targetsProtoOk: Object.getPrototypeOf(m.targets) === Object.prototype,
                targetsHasOwnCtor: Object.prototype.hasOwnProperty.call(m.targets, 'constructor'),
                targetsCal: m.targets.calories,
                breakfastLen: m.dailyLogs['2026-10-05'].meals.breakfast.length,
                breakfastName: m.dailyLogs['2026-10-05'].meals.breakfast[0]?.name,
                exerciseLen: m.dailyLogs['2026-10-05'].exercise.length,
                customPacksLen: m.customPacks.length,
                savedMealItemsLen: m.savedMeals[0].items.length,
                tplBreakfastLen: m.dayTemplates[0].meals.breakfast.length,
                objProtoClean: ({}).meals === undefined && ({}).calories === undefined
            };
        })()`));

        assert.equal(out.logsProtoOk, true, `strictCsp=${strictCsp}: dailyLogs prototype must remain Object.prototype`);
        assert.equal(out.logsMealsUndef, true, `strictCsp=${strictCsp}: dailyLogs.meals must be undefined`);
        assert.deepStrictEqual(out.logKeys, ['2026-10-05']);
        assert.equal(out.targetsProtoOk, true);
        assert.equal(out.targetsHasOwnCtor, false);
        assert.equal(out.targetsCal, 2100);
        assert.equal(out.breakfastLen, 1);
        assert.equal(out.breakfastName, 'Egg');
        assert.equal(out.exerciseLen, 1);
        assert.equal(out.customPacksLen, 1);
        assert.equal(out.savedMealItemsLen, 1);
        assert.equal(out.tplBreakfastLen, 1);
        assert.equal(out.objProtoClean, true);
    }
});

test('T5-I5-C2-GAP-01: Sanitize imported food numeric fields & harden 4 innerHTML sinks against Stored DOM XSS (WASM & Strict-CSP)', () => {
    for (const strictCsp of [false, true]) {
        const env = createEnv({ strictCsp });
        const { sanitizedFields, rowBox } = env.run(`(() => {
            const payload = {
                currentDate: '2026-10-05',
                dailyLogs: {
                    '2026-10-05': {
                        meals: { breakfast: [], lunch: [], dinner: [], snacks: [] },
                        water: 0,
                        exercise: [
                            { id: 'ex_xss', name: 'Run', calories: '<img src=e onerror=alert(9)>', minutes: '<img src=m onerror=alert(5)>' }
                        ]
                    }
                },
                favoriteFoods: [{
                    name: 'Safe Fav',
                    calories: '<img src=x onerror=alert(1)>',
                    protein: '<img src=p>',
                    carbs: 10,
                    fats: 2,
                    servingSize: 0,
                    servingUnit: 'g',
                    micros: { iron: '<img src=m>', zinc: '2.5' }
                }],
                savedMeals: [{
                    id: 'sm_xss',
                    name: 'Safe Meal',
                    servings: 1,
                    items: [{
                        name: 'Item1',
                        calories: 100,
                        protein: 10,
                        carbs: 10,
                        fats: 2,
                        servingSize: '" onmouseover="alert(1)',
                        servingUnit: 'g'
                    }]
                }],
                customPacks: [{
                    id: 'cp_xss',
                    name: 'Evil Pack',
                    calories: '<img src=x onerror=alert(2)>',
                    protein: '<img src=y onerror=alert(3)>',
                    carbs: 10,
                    fats: 2,
                    servingSize: 0,
                    servingUnit: 'g'
                }],
                recurringItems: [{
                    id: 'rec_xss',
                    meal: 'breakfast',
                    schedule: 'daily',
                    enabled: true,
                    startDate: '2026-10-05',
                    food: {
                        name: 'Evil Rec',
                        calories: '<img src=r onerror=alert(4)>',
                        protein: 1,
                        carbs: 1,
                        fats: 1,
                        servingSize: 0,
                        servingUnit: 'g'
                    }
                }]
            };

            appState = migrateAndSanitizeState(payload);
            appState.currentDate = '2026-10-05';
            renderSmartSuggestionSlot('breakfast');
            openRecipeBuilderModal('sm_xss');
            const rowBox = document.createElement('div');
            renderFoodResultRow(appState.customPacks[0], rowBox);
            searchRecurringFood('Evil Pack');
            renderRecurringModal();
            renderExerciseSection();

            return {
                rowBox,
                sanitizedFields: {
                    favCal: appState.favoriteFoods[0].calories,
                    favPro: appState.favoriteFoods[0].protein,
                    favIron: appState.favoriteFoods[0].micros.iron,
                    favZinc: appState.favoriteFoods[0].micros.zinc,
                    savedSize: appState.savedMeals[0].items[0].servingSize,
                    packCal: appState.customPacks[0].calories,
                    packPro: appState.customPacks[0].protein,
                    recCal: appState.recurringItems[0].food.calories,
                    exCal: appState.dailyLogs['2026-10-05'].exercise[0].calories,
                    exMin: appState.dailyLogs['2026-10-05'].exercise[0].minutes
                }
            };
        })()`);

        const migratedHtmls = {
            suggestion: allHtml(env.document.getElementById('suggestion-slot-breakfast')),
            recipe: allHtml(env.document.getElementById('recipe-ing-list')),
            resultRow: allHtml(rowBox),
            recurringSearch: allHtml(env.document.getElementById('recurring-search-results')),
            recurringList: allHtml(env.document.getElementById('recurring-items-list')),
            exerciseList: allHtml(env.document.getElementById('exercise-list'))
        };

        // Defense-in-depth: bypass migrateAndSanitizeState and feed raw untrusted objects straight into all 5 hardened innerHTML sinks
        const directRowBox = env.run(`(() => {
            const rawHostile = {
                id: 'cp_direct',
                name: 'Direct Evil',
                calories: '<img src=x onerror=alert(10)>',
                protein: '<img src=y onerror=alert(11)>',
                carbs: 5,
                fats: 1,
                servingSize: '" onmouseover="alert(12)',
                servingUnit: 'g'
            };
            appState.favoriteFoods = [rawHostile];
            appState.customPacks = [rawHostile];
            recipeDraftItems = [rawHostile];
            appState.recurringItems = [{
                id: 'rec_direct',
                meal: 'breakfast',
                schedule: 'daily',
                enabled: true,
                startDate: '2026-10-05',
                food: rawHostile
            }];
            renderSmartSuggestionSlot('breakfast');
            renderRecipeBuilder();
            const directRowBox = document.createElement('div');
            renderFoodResultRow(rawHostile, directRowBox);
            searchRecurringFood('Direct Evil');
            renderRecurringModal();
            return directRowBox;
        })()`);

        const directHtmls = {
            suggestion: allHtml(env.document.getElementById('suggestion-slot-breakfast')),
            recipe: allHtml(env.document.getElementById('recipe-ing-list')),
            resultRow: allHtml(directRowBox),
            recurringSearch: allHtml(env.document.getElementById('recurring-search-results')),
            recurringList: allHtml(env.document.getElementById('recurring-items-list'))
        };

        const out = { sanitizedFields: plain(sanitizedFields), migratedHtmls, directHtmls };

        assert.deepStrictEqual(out.sanitizedFields, {
            favCal: 0,
            favPro: 0,
            favIron: 0,
            favZinc: 2.5,
            savedSize: 0,
            packCal: 0,
            packPro: 0,
            recCal: 0,
            exCal: 0,
            exMin: null
        });

        for (const [label, html] of [
            ...Object.entries(out.migratedHtmls).map(([k, v]) => [`migrated.${k}`, v]),
            ...Object.entries(out.directHtmls).map(([k, v]) => [`direct.${k}`, v])
        ]) {
            assert.ok(html.length > 0, `strictCsp=${strictCsp} rendered empty HTML in ${label}`);
            assert.equal(/<img|onerror\s*=|onmouseover\s*=/i.test(html), false, `strictCsp=${strictCsp} XSS leaked in ${label}: ${html}`);
        }
        assert.ok(out.migratedHtmls.suggestion.includes('Safe Fav') && out.migratedHtmls.suggestion.includes('+ 0 kcal'));
        assert.ok(out.migratedHtmls.recipe.includes('Item1') && out.migratedHtmls.recipe.includes('value="0"'));
        assert.ok(out.migratedHtmls.resultRow.includes('Evil Pack') && out.migratedHtmls.resultRow.includes('<b>0</b><span>kcal · 0g P</span>'));
        assert.ok(out.migratedHtmls.recurringSearch.includes('Evil Pack') && out.migratedHtmls.recurringSearch.includes('0 kcal'));
        assert.ok(out.migratedHtmls.recurringList.includes('Evil Rec') && out.migratedHtmls.recurringList.includes('0 kcal · 0 g'));
        assert.ok(out.migratedHtmls.exerciseList.includes('Run') && out.migratedHtmls.exerciseList.includes('\u22120') && !out.migratedHtmls.exerciseList.includes('min'));
        assert.ok(out.directHtmls.suggestion.includes('Direct Evil') && out.directHtmls.suggestion.includes('+ 0 kcal'));
        assert.ok(out.directHtmls.recipe.includes('Direct Evil') && out.directHtmls.recipe.includes('value="0"'));
        assert.ok(out.directHtmls.resultRow.includes('Direct Evil') && out.directHtmls.resultRow.includes('<b>0</b><span>kcal · 0g P</span>'));
        assert.ok(out.directHtmls.recurringSearch.includes('Direct Evil') && out.directHtmls.recurringSearch.includes('0 kcal'));
        assert.ok(out.directHtmls.recurringList.includes('Direct Evil') && out.directHtmls.recurringList.includes('0 kcal · 0 g'));
    }
});

test('T5-I5-C2-GAP-02: migrateAndSanitizeState eliminates all 6 hostile backup-import crash paths & preserves __proto__ foodFrequency (WASM & Strict-CSP)', () => {
    for (const strictCsp of [false, true]) {
        const env = createEnv({ strictCsp });
        const out = plain(env.run(`(() => {
            const bcParts = ['"__proto__":{"name":"Evil","calories":10}', '"000000000000":null'];
            for (let i = 1; i <= 151; i++) {
                const code = String(100000000000 + i);
                bcParts.push('"' + code + '":{"name":"Cached ' + i + '","calories":100,"protein":5,"carbs":10,"fats":2,"servingSize":100,"servingUnit":"g","barcode":"' + code + '","type":"Open Food Facts","cachedAt":' + (1700000000000 + i) + '}');
            }
            const rawJson = '{' +
                '"currentDate":"2026-10-05",' +
                '"settings":{"insightsCustomStart":"not-a-date","insightsCustomEnd":"2026-02-31","goalTargetDate":"2026-11-31"},' +
                '"dailyLogs":{' +
                    '"2026-10-05":{' +
                        '"meals":{"breakfast":[{"calories":100},{"name":"Egg","calories":70,"protein":6,"carbs":0.5,"fats":5,"servingSize":50,"servingUnit":"g"}]},' +
                        '"water":2,' +
                        '"notes":123,' +
                        '"caffeine":456,' +
                        '"exercise":"bad",' +
                        '"feelingTags":{},' +
                        '"skippedRecurringIds":123,' +
                        '"dayType":999' +
                    '},' +
                    '"2026-02-31":{"meals":{"breakfast":[{"name":"Ghost","calories":50}]},"water":0}' +
                '},' +
                '"recurringItems":[{"id":"r1","meal":"lunch","schedule":"daily","enabled":true,"startDate":"2026-10-01","food":{"name":"Vitamin D","calories":0,"protein":0,"carbs":0,"fats":0,"servingSize":1,"servingUnit":"capsule"}}],' +
                '"savedMeals":[{"id":"sm1","name":"Bad","items":[{"calories":100},{"name":"Oats","calories":150,"protein":5,"carbs":27,"fats":3,"servingSize":40,"servingUnit":"g"}]}],' +
                '"foodFrequency":{' +
                    '"bad":null,' +
                    '"egg":null,' +
                    '"__proto__":{"food":{"name":"__proto__","calories":100,"protein":10,"carbs":10,"fats":2,"servingSize":100,"servingUnit":"g"},"count":2,"meals":["lunch"],"lastUsedAt":1700000000000},' +
                    '"constructor":{"food":{"name":"constructor","calories":80,"protein":5,"carbs":10,"fats":1,"servingSize":50,"servingUnit":"g"},"count":1,"meals":["breakfast"],"lastUsedAt":1700000000001}' +
                '},' +
                '"weightHistory":[' +
                    '{"date":"2026-10-01","value":180,"unit":"lbs"},' +
                    '{"date":"2026-10-03","value":179.2,"unit":"lbs"},' +
                    '{"date":"not-a-date","value":179,"unit":"lbs"},' +
                    '{"date":"2026-02-31","value":178,"unit":"lbs"}' +
                '],' +
                '"strengthHistory":[{"date":"2026-10-01","rating":4},{"date":"bad-date","rating":5}],' +
                '"liftHistory":[{"id":"l1","date":"2026-10-01","lift":"Squat","weight":200,"unit":"lbs","reps":5},{"id":"l2","date":"2026-02-31","lift":"Squat","weight":205,"unit":"lbs","reps":5}],' +
                '"measurementHistory":[{"date":"2026-10-01","unit":"cm","waist":82},{"date":"not-a-date","unit":"cm","waist":81}],' +
                '"activity":{"2026-10-05":{"steps":9000,"caloriesOut":2300},"bad-date":{"steps":100},"2026-10-04":null},' +
                '"barcodeCache":{' + bcParts.join(',') + '}' +
            '}';

            appState = migrateAndSanitizeState(JSON.parse(rawJson));
            appState.currentDate = '2026-10-05';
            const breakfastAfterMigrate = appState.dailyLogs['2026-10-05'].meals.breakfast.map(x => x.name);

            // Exercise every previously crashing path
            renderAll();
            syncRecurringItemsForDate('2026-10-05');
            const lunchAfterSync = appState.dailyLogs['2026-10-05'].meals.lunch.map(x => x.name);
            const csv = buildNutritionCsv();
            copyDayLog();
            const recent = getRecentFoods(10);
            const suggestions = getSuggestionsForMeal('breakfast');
            renderMacroSolver();
            const egg = { name: 'Egg', calories: 70, protein: 6, carbs: 0.5, fats: 5, servingSize: 50, servingUnit: 'g' };
            logFood(egg, 'breakfast', { silent: true });
            openSaveMealModal('breakfast');
            const smBox = document.createElement('div');
            renderSavedMealRow(appState.savedMeals[0], smBox);
            renderProgressTab();
            renderDashboardTab();
            rememberBarcodeFood({
                name: 'Fresh Scan',
                barcode: '036000291452',
                type: 'Open Food Facts',
                calories: 140,
                protein: 4,
                carbs: 20,
                fats: 5,
                servingSize: 100,
                servingUnit: 'g'
            });

            // Defense-in-depth for updateFoodMemory when an in-memory null entry exists
            appState.foodFrequency['testnull'] = null;
            logFood({ name: 'TestNull', calories: 50, protein: 5, carbs: 5, fats: 1, servingSize: 50, servingUnit: 'g' }, 'lunch', { silent: true });

            const day = appState.dailyLogs['2026-10-05'];
            return {
                objProtoClean: ({}).polluted === undefined && ({}).food === undefined,
                freqProtoOk: Object.getPrototypeOf(appState.foodFrequency) === Object.prototype,
                hasProtoFood: Object.prototype.hasOwnProperty.call(appState.foodFrequency, '__proto__') && appState.foodFrequency['__proto__'].food.name === '__proto__',
                hasCtorFood: Object.prototype.hasOwnProperty.call(appState.foodFrequency, 'constructor') && appState.foodFrequency['constructor'].food.name === 'constructor',
                badDropped: !Object.prototype.hasOwnProperty.call(appState.foodFrequency, 'bad'),
                testNullCount: appState.foodFrequency['testnull']?.count,
                notesDeleted: !Object.prototype.hasOwnProperty.call(day, 'notes'),
                caffeineDeleted: !Object.prototype.hasOwnProperty.call(day, 'caffeine'),
                exerciseDeleted: !Object.prototype.hasOwnProperty.call(day, 'exercise'),
                feelingDeleted: !Object.prototype.hasOwnProperty.call(day, 'feelingTags'),
                skippedDeleted: !Object.prototype.hasOwnProperty.call(day, 'skippedRecurringIds'),
                dayTypeDeleted: !Object.prototype.hasOwnProperty.call(day, 'dayType'),
                invalidLogDropped: !Object.prototype.hasOwnProperty.call(appState.dailyLogs, '2026-02-31'),
                savedMealItemNames: appState.savedMeals[0].items.map(x => x.name),
                weightDates: appState.weightHistory.map(w => w.date),
                strengthDates: appState.strengthHistory.map(s => s.date),
                liftDates: appState.liftHistory.map(l => l.date),
                measDates: appState.measurementHistory.map(m => m.date),
                activityKeys: Object.keys(appState.activity),
                customDatesNull: appState.settings.insightsCustomStart === null && appState.settings.insightsCustomEnd === null && appState.settings.goalTargetDate === null,
                barcodeCount: Object.keys(appState.barcodeCache).length,
                barcodeHasNull: Object.prototype.hasOwnProperty.call(appState.barcodeCache, '000000000000'),
                barcodeHasNew: Object.prototype.hasOwnProperty.call(appState.barcodeCache, '036000291452'),
                breakfastAfterMigrate,
                lunchAfterSync,
                csvHasEgg: csv.includes('2026-10-05'),
                recentLen: recent.length,
                suggLen: suggestions.length,
                smHtmlHasOats: ((smBox.children || []).map(c => c.innerHTML).join('') + smBox.innerHTML).includes('Oats')
            };
        })()`));

        assert.equal(out.objProtoClean, true, `strictCsp=${strictCsp}`);
        assert.equal(out.freqProtoOk, true);
        assert.equal(out.hasProtoFood, true);
        assert.equal(out.hasCtorFood, true);
        assert.equal(out.badDropped, true);
        assert.equal(out.testNullCount, 1);
        assert.equal(out.notesDeleted, true);
        assert.equal(out.caffeineDeleted, true);
        assert.equal(out.exerciseDeleted, true);
        assert.equal(out.feelingDeleted, true);
        assert.equal(out.skippedDeleted, true);
        assert.equal(out.dayTypeDeleted, true);
        assert.equal(out.invalidLogDropped, true);
        assert.deepStrictEqual(out.savedMealItemNames, ['Oats']);
        assert.deepStrictEqual(out.weightDates, ['2026-10-01', '2026-10-03']);
        assert.deepStrictEqual(out.strengthDates, ['2026-10-01']);
        assert.deepStrictEqual(out.liftDates, ['2026-10-01']);
        assert.deepStrictEqual(out.measDates, ['2026-10-01']);
        assert.deepStrictEqual(out.activityKeys, ['2026-10-05']);
        assert.equal(out.customDatesNull, true);
        assert.equal(out.barcodeCount, 150);
        assert.equal(out.barcodeHasNull, false);
        assert.equal(out.barcodeHasNew, true);
        assert.deepStrictEqual(out.breakfastAfterMigrate, ['Egg']);
        assert.deepStrictEqual(out.lunchAfterSync, ['Vitamin D']);
        assert.equal(out.csvHasEgg, true);
        assert.ok(out.recentLen >= 2);
        assert.ok(out.suggLen >= 1);
        assert.equal(out.smHtmlHasOats, true);
    }
});

test('T5-I5-C2-GAP-03: saveQuickLog clamps negative/non-finite macros, recipe summary/weigh-bowl reject Infinity/NaN & autoScaleReviewPortion catches zero-size (WASM & Strict-CSP)', () => {
    for (const strictCsp of [false, true]) {
        const env = createEnv({ strictCsp });
        const out = plain(env.run(`(() => {
            // 1. saveQuickLog with negative macros -> clamped to 0
            currentSearchMealSlot = 'breakfast';
            document.getElementById('quick-log-name').value = 'Neg Test';
            document.getElementById('quick-log-calories').value = '100';
            document.getElementById('quick-log-protein').value = '-25';
            document.getElementById('quick-log-carbs').value = '-40';
            document.getElementById('quick-log-fats').value = '-15';
            document.getElementById('quick-log-fiber').value = '-5';
            saveQuickLog();

            // 2. saveQuickLog with 1e400/Infinity macros -> clamped to 0
            document.getElementById('quick-log-name').value = 'Inf Test';
            document.getElementById('quick-log-calories').value = '200';
            document.getElementById('quick-log-protein').value = '1e400';
            document.getElementById('quick-log-carbs').value = 'Infinity';
            document.getElementById('quick-log-fats').value = '-1e400';
            document.getElementById('quick-log-fiber').value = '1e400';
            saveQuickLog();

            // 3. saveQuickLog with valid decimals -> preserved accurately
            document.getElementById('quick-log-name').value = 'Good Test';
            document.getElementById('quick-log-calories').value = '300';
            document.getElementById('quick-log-protein').value = '25.4';
            document.getElementById('quick-log-carbs').value = '30';
            document.getElementById('quick-log-fats').value = '8.6';
            document.getElementById('quick-log-fiber').value = '5';
            saveQuickLog();

            const bMeals = appState.dailyLogs[appState.currentDate].meals.breakfast;

            // 4. updateRecipeMacroSummary with 1e400 servings & cookedWeight -> finite fallback, no Infinity/NaN
            recipeDraftItems = [{ name: 'Dal', calories: 200, protein: 12, carbs: 30, fats: 4, fiber: 6, servingSize: 200, servingUnit: 'g' }];
            document.getElementById('recipe-servings').value = '1e400';
            document.getElementById('recipe-cooked-weight').value = '1e400';
            updateRecipeMacroSummary();
            const summaryHtml = document.getElementById('recipe-macro-summary').innerHTML;

            // 5. renderSavedRecipesInStudio weigh-bowl with 1e400 -> 0 kcal & blocked Log g
            appState.savedMeals = [{
                id: 'sm_weigh',
                name: 'Pot of Dal',
                servings: 2,
                cookedWeightG: 400,
                items: [{ name: 'Dal', calories: 400, protein: 24, carbs: 60, fats: 8, servingSize: 400, servingUnit: 'g' }]
            }];
            openRecipeBuilderModal();
            const studioList = document.getElementById('recipe-saved-list');
            const gramsInput = studioList.querySelector('.recipe-weigh-input');
            const gramsKcal = studioList.querySelector('.recipe-weigh-kcal');
            const logGramsBtn = studioList.querySelector('.recipe-log-grams-btn');
            gramsInput.value = '1e400';
            gramsInput.oninput();
            const weighPreview = gramsKcal.innerText;
            const totalBefore = Object.values(appState.dailyLogs[appState.currentDate].meals).reduce((s, a) => s + a.length, 0);
            logGramsBtn.onclick();
            const totalAfter = Object.values(appState.dailyLogs[appState.currentDate].meals).reduce((s, a) => s + a.length, 0);
            const modalStillOpen = !document.getElementById('modal-recipe-builder').classList.contains('hidden');

            // 6. autoScaleReviewPortion on servingSize: 0 food throws 0 exceptions
            openFoodReview({ name: 'Zero', calories: 100, protein: 20, carbs: 0, fats: 0, servingSize: 0, servingUnit: 'g' });
            autoScaleReviewPortion('protein');
            autoScaleReviewPortion('calories');

            return {
                neg: { cal: bMeals[0].calories, p: bMeals[0].protein, c: bMeals[0].carbs, f: bMeals[0].fats, fib: bMeals[0].fiber, nc: bMeals[0].netCarbs },
                inf: { cal: bMeals[1].calories, p: bMeals[1].protein, c: bMeals[1].carbs, f: bMeals[1].fats, fib: bMeals[1].fiber, nc: bMeals[1].netCarbs },
                good: { cal: bMeals[2].calories, p: bMeals[2].protein, c: bMeals[2].carbs, f: bMeals[2].fats, fib: bMeals[2].fiber, nc: bMeals[2].netCarbs },
                summaryHtml,
                weighPreview,
                loggedOnInfWeigh: totalAfter - totalBefore,
                modalStillOpen
            };
        })()`));

        assert.deepStrictEqual(out.neg, { cal: 100, p: 0, c: 0, f: 0, fib: 0, nc: 0 }, `strictCsp=${strictCsp}`);
        assert.deepStrictEqual(out.inf, { cal: 200, p: 0, c: 0, f: 0, fib: 0, nc: 0 }, `strictCsp=${strictCsp}`);
        assert.deepStrictEqual(out.good, { cal: 300, p: 25.4, c: 30, f: 8.6, fib: 5, nc: 25 }, `strictCsp=${strictCsp}`);
        assert.equal(/Infinity|NaN/.test(out.summaryHtml), false, `Recipe summary leaked Infinity/NaN: ${out.summaryHtml}`);
        assert.ok(out.summaryHtml.includes('Per serving (1 / 1)'));
        assert.equal(out.weighPreview, '0 kcal');
        assert.equal(out.loggedOnInfWeigh, 0);
        assert.equal(out.modalStillOpen, true);
    }
});

test('T5-I7-C2-GAP-01: fasting.history strict numeric coercion & renderFastingHistoryList defense-in-depth + non-string food.barcode sanitization & searchLocalUnified defense-in-depth (WASM & Strict-CSP)', () => {
    for (const strictCsp of [false, true]) {
        const env = createEnv({ strictCsp });
        assert.equal(env.run('rustWasm.raw === null'), strictCsp, `engine mode mismatch strictCsp=${strictCsp}`);

        // 1. I7-C2-GAP-01: migrateAndSanitizeState coerces valid stringified fasting.history numerics and drops invalid entries
        const fastingOut = plain(env.run(`(() => {
            appState = migrateAndSanitizeState({
                currentDate: '2026-10-05',
                dailyLogs: {
                    '2026-10-05': { meals: { breakfast: [], lunch: [], dinner: [], snacks: [] }, water: 0 }
                },
                fasting: {
                    isFasting: false,
                    startDate: null,
                    targetHours: '16',
                    history: [
                        { startDate: '2026-10-01T00:00:00Z', endDate: '2026-10-01T16:30:00Z', targetHours: '16', completedHours: '16.5' },
                        { startDate: '2026-10-01T00:00:00Z', endDate: '2026-10-01T16:30:00Z', targetHours: 16, completedHours: null },
                        { startDate: '2026-10-01T00:00:00Z', endDate: '2026-10-01T16:30:00Z', targetHours: 16, completedHours: '' },
                        { startDate: '2026-10-01T00:00:00Z', endDate: '2026-10-01T16:30:00Z', targetHours: '   ', completedHours: 16 },
                        { startDate: '2026-10-01T00:00:00Z', endDate: '2026-10-01T16:30:00Z', targetHours: true, completedHours: false },
                        { startDate: '2026-10-01T00:00:00Z', endDate: '2026-10-01T16:30:00Z', targetHours: [16], completedHours: [] },
                        { startDate: '2026-10-01T00:00:00Z', endDate: '2026-10-01T16:30:00Z', targetHours: 0, completedHours: 12 },
                        { startDate: '2026-10-01T00:00:00Z', endDate: '2026-10-01T16:30:00Z', targetHours: 16, completedHours: -1 },
                        { startDate: '   ', endDate: '2026-10-01T16:30:00Z', targetHours: 16, completedHours: 16 }
                    ]
                }
            });
            appState.currentDate = '2026-10-05';
            renderAll();
            renderDashboardTab();
            const h0 = appState.fasting.history[0];
            return {
                targetHours: appState.fasting.targetHours,
                historyLen: appState.fasting.history.length,
                h0TargetType: typeof h0?.targetHours,
                h0CompType: typeof h0?.completedHours,
                h0Target: h0?.targetHours,
                h0Comp: h0?.completedHours
            };
        })()`));

        const fastingListHtml = allHtml(env.document.getElementById('fasting-history-list'));
        assert.equal(fastingOut.targetHours, 16, `strictCsp=${strictCsp}`);
        assert.equal(fastingOut.historyLen, 1, `strictCsp=${strictCsp}`);
        assert.equal(fastingOut.h0TargetType, 'number', `strictCsp=${strictCsp}`);
        assert.equal(fastingOut.h0CompType, 'number', `strictCsp=${strictCsp}`);
        assert.equal(fastingOut.h0Target, 16, `strictCsp=${strictCsp}`);
        assert.equal(fastingOut.h0Comp, 16.5, `strictCsp=${strictCsp}`);
        assert.ok(fastingListHtml.length > 0, `expected non-empty #fasting-history-list HTML strictCsp=${strictCsp}`);
        assert.ok(fastingListHtml.includes('16.5 h'), `missing 16.5 h in #fasting-history-list: ${fastingListHtml}`);
        assert.ok(fastingListHtml.includes('/ 16 h'), `missing / 16 h in #fasting-history-list: ${fastingListHtml}`);
        assert.equal(/NaN|Infinity|undefined|null/.test(fastingListHtml), false, `corrupt token in #fasting-history-list: ${fastingListHtml}`);

        // Defense-in-depth: direct in-memory uncoerced fasting.history records bypassing migrateAndSanitizeState
        env.run(`(() => {
            appState.fasting.history = [
                { startDate: '2026-10-02T00:00:00Z', endDate: '2026-10-02T12:30:00Z', targetHours: '18', completedHours: '12.5' },
                { startDate: '2026-10-03T00:00:00Z', endDate: '2026-10-03T10:00:00Z', targetHours: 'bad', completedHours: null }
            ];
            renderFastingHistoryList();
        })()`);
        const directFastingHtml = allHtml(env.document.getElementById('fasting-history-list'));
        assert.ok(directFastingHtml.length > 0, `expected non-empty direct #fasting-history-list HTML strictCsp=${strictCsp}`);
        assert.ok(directFastingHtml.includes('12.5 h'), `missing 12.5 h in direct fasting render: ${directFastingHtml}`);
        assert.ok(directFastingHtml.includes('/ 18 h'), `missing / 18 h in direct fasting render: ${directFastingHtml}`);
        assert.ok(directFastingHtml.includes('0.0 h'), `missing 0.0 h fallback in direct fasting render: ${directFastingHtml}`);
        assert.ok(directFastingHtml.includes('/ 16 h'), `missing / 16 h fallback in direct fasting render: ${directFastingHtml}`);
        assert.equal(/NaN|Infinity|undefined|null/.test(directFastingHtml), false, `corrupt token in direct fasting render: ${directFastingHtml}`);

        // 2. I7-C2-GAP-02: sanitizeFoodObj coerces numeric barcodes, trims string barcodes, strips malformed objects + searchLocalUnified defense-in-depth
        const barcodeOut = plain(env.run(`(() => {
            appState = migrateAndSanitizeState({
                currentDate: '2026-10-05',
                dailyLogs: {
                    '2026-10-05': { meals: { breakfast: [], lunch: [], dinner: [], snacks: [] }, water: 0 }
                },
                customPacks: [
                    { id: 'c1', name: 'Numeric Barcode Custom Bar', barcode: 123456789012, calories: 200, protein: 10, carbs: 20, fats: 8, servingSize: 50, servingUnit: 'g' },
                    { id: 'c2', name: 'Malformed Barcode Custom Bar', barcode: { bad: 1 }, calories: 180, protein: 8, carbs: 18, fats: 6, servingSize: 50, servingUnit: 'g' },
                    { id: 'c3', name: 'Trimmed Barcode Custom Bar', barcode: '  987654321098  ', calories: 150, protein: 6, carbs: 15, fats: 5, servingSize: 40, servingUnit: 'g' }
                ],
                barcodeCache: {
                    '123456789012': { name: 'Numeric Barcode Cached Bar', barcode: 123456789012, type: 'Open Food Facts', calories: 210, protein: 11, carbs: 21, fats: 7, servingSize: 50, servingUnit: 'g' },
                    '999999999999': { name: 'Malformed Barcode Cached Bar', barcode: { bad: 1 }, type: 'Open Food Facts', calories: 190, protein: 9, carbs: 19, fats: 6, servingSize: 50, servingUnit: 'g' }
                }
            });
            const migratedSearch = searchLocalUnified('123456789012');

            // Defense-in-depth: direct in-memory numeric barcode on customPacks & barcodeCache bypassing migrateAndSanitizeState
            appState.customPacks.push({ id: 'c_mem', name: 'Direct Mem Custom Bar', barcode: 555666777888, calories: 120, protein: 5, carbs: 15, fats: 4, servingSize: 30, servingUnit: 'g' });
            appState.barcodeCache['555666777888'] = { name: 'Direct Mem Cached Bar', barcode: 555666777888, type: 'Open Food Facts', calories: 130, protein: 6, carbs: 16, fats: 4, servingSize: 30, servingUnit: 'g' };
            const directSearch = searchLocalUnified('555666777888');

            return {
                c0BarcodeType: typeof appState.customPacks[0]?.barcode,
                c0Barcode: appState.customPacks[0]?.barcode,
                c1HasBarcode: Object.prototype.hasOwnProperty.call(appState.customPacks[1], 'barcode'),
                c2Barcode: appState.customPacks[2]?.barcode,
                cache0BarcodeType: typeof appState.barcodeCache['123456789012']?.barcode,
                cache0Barcode: appState.barcodeCache['123456789012']?.barcode,
                cache1HasBarcode: Object.prototype.hasOwnProperty.call(appState.barcodeCache['999999999999'], 'barcode'),
                migratedNames: migratedSearch.foods.map(f => f.name),
                directNames: directSearch.foods.map(f => f.name)
            };
        })()`));

        assert.equal(barcodeOut.c0BarcodeType, 'string', `strictCsp=${strictCsp}`);
        assert.equal(barcodeOut.c0Barcode, '123456789012', `strictCsp=${strictCsp}`);
        assert.equal(barcodeOut.c1HasBarcode, false, `malformed customPacks barcode must be stripped strictCsp=${strictCsp}`);
        assert.equal(barcodeOut.c2Barcode, '987654321098', `strictCsp=${strictCsp}`);
        assert.equal(barcodeOut.cache0BarcodeType, 'string', `strictCsp=${strictCsp}`);
        assert.equal(barcodeOut.cache0Barcode, '123456789012', `strictCsp=${strictCsp}`);
        assert.equal(barcodeOut.cache1HasBarcode, false, `malformed barcodeCache barcode must be stripped strictCsp=${strictCsp}`);
        assert.ok(barcodeOut.migratedNames.includes('Numeric Barcode Custom Bar'), `missing custom barcode hit: ${json(barcodeOut.migratedNames)}`);
        assert.ok(barcodeOut.migratedNames.includes('Numeric Barcode Cached Bar'), `missing cached barcode hit: ${json(barcodeOut.migratedNames)}`);
        assert.ok(barcodeOut.directNames.includes('Direct Mem Custom Bar'), `missing direct custom barcode hit: ${json(barcodeOut.directNames)}`);
        assert.ok(barcodeOut.directNames.includes('Direct Mem Cached Bar'), `missing direct cached barcode hit: ${json(barcodeOut.directNames)}`);
    }
});

test('T5-I8-C2-GAP-01: Strict-CSP Apple Health parseHealthDateStr bare-number rejection & ShortcutReport parity across sample/paste/clipboard/file flows (WASM & Strict-CSP)', async () => {
    for (const strictCsp of [false, true]) {
        const env = createEnv({ strictCsp });
        assert.equal(env.run('rustWasm.raw === null'), strictCsp, `engine mode mismatch strictCsp=${strictCsp}`);

        // 1. parseHealthDateStr rejects bare numbers & accepts ISO dates in both engines
        const dateRes = plain(env.run(`({
            bareSteps: rustWasm.parseHealthDateStr('8500'),
            bareCal: rustWasm.parseHealthDateStr('515'),
            commaSteps: rustWasm.parseHealthDateStr('8,432'),
            iso: rustWasm.parseHealthDateStr('2026-10-05')
        })`));
        assert.equal(dateRes.bareSteps, null, `strictCsp=${strictCsp}`);
        assert.equal(dateRes.bareCal, null, `strictCsp=${strictCsp}`);
        assert.equal(dateRes.commaSteps, null, `strictCsp=${strictCsp}`);
        assert.equal(dateRes.iso, '2026-10-05', `strictCsp=${strictCsp}`);

        // 2. loadSampleHealthData + previewPastedHealthData + inline paste + invalid syncPastedHealthData
        const pasteRes = plain(env.run(`(() => {
            loadSampleHealthData();
            const sampleHtml = document.getElementById('health-sync-preview').innerHTML;

            const pasteEl = document.getElementById('health-sync-paste');
            pasteEl.value = 'steps;2026-10-05;8432';
            previewPastedHealthData();
            const inlineHtml = document.getElementById('health-sync-preview').innerHTML;

            pasteEl.value = 'not valid health data';
            const invalidSync = syncPastedHealthData();
            const invalidRep = rustWasm.shortcutReport('not valid health data', { requireHeader: false });
            const reqHeaderRep = rustWasm.shortcutReport('steps;2026-10-05;8432', { requireHeader: true });
            const fileParsed = rustWasm.parseHealthFile('sample.txt', 'MacroFlow Health\\nsteps\\n2026-10-05\\n8,432\\nactive\\n2026-10-05\\n510');

            return {
                sampleHtml,
                inlineHtml,
                invalidSync,
                invalidRepShape: {
                    problemsIsArray: Array.isArray(invalidRep.problems),
                    headerType: typeof invalidRep.header,
                    linesFinite: Number.isFinite(invalidRep.lines),
                    parsedFinite: Number.isFinite(invalidRep.parsed),
                    problemCountFinite: Number.isFinite(invalidRep.problemCount),
                    summaryNull: invalidRep.summary === null
                },
                reqHeaderSummaryNull: reqHeaderRep.summary === null,
                reqHeaderFlag: reqHeaderRep.header,
                fileDay: fileParsed.days['2026-10-05']
            };
        })()`));

        assert.ok(pasteRes.sampleHtml.includes('Ready to sync:'), `missing Ready to sync strictCsp=${strictCsp}: ${pasteRes.sampleHtml}`);
        assert.ok(pasteRes.sampleHtml.includes('7 days of steps'), `missing 7 days of steps strictCsp=${strictCsp}: ${pasteRes.sampleHtml}`);
        assert.ok(pasteRes.sampleHtml.includes('7 days of calories'), `missing 7 days of calories strictCsp=${strictCsp}: ${pasteRes.sampleHtml}`);
        assert.ok(pasteRes.inlineHtml.includes('Ready to sync:'), `missing inline Ready to sync strictCsp=${strictCsp}: ${pasteRes.inlineHtml}`);
        assert.equal(pasteRes.invalidSync, null, `strictCsp=${strictCsp}`);
        assert.deepStrictEqual(pasteRes.invalidRepShape, {
            problemsIsArray: true,
            headerType: 'boolean',
            linesFinite: true,
            parsedFinite: true,
            problemCountFinite: true,
            summaryNull: true
        }, `strictCsp=${strictCsp}`);
        assert.equal(pasteRes.reqHeaderSummaryNull, true, `strictCsp=${strictCsp}`);
        assert.equal(pasteRes.reqHeaderFlag, false, `strictCsp=${strictCsp}`);
        assert.equal(pasteRes.fileDay.steps, 8432, `strictCsp=${strictCsp}`);
        assert.equal(pasteRes.fileDay.active, 510, `strictCsp=${strictCsp}`);

        // 3. syncFromAppleHealth clipboard flow works cleanly in both WASM and Strict-CSP
        const clipSynced = plain(await env.run(`(async () => {
            navigator.clipboard = {
                readText: async () => 'MacroFlow Health\\nsteps\\n2026-10-04\\n2026-10-05\\n8120\\n9450\\nactive\\n2026-10-05\\n515'
            };
            const synced = await syncFromAppleHealth();
            return {
                hasSynced: Boolean(synced),
                stepsCount: synced?.counts?.steps,
                caloriesCount: synced?.counts?.calories,
                d4Steps: synced?.days?.['2026-10-04']?.steps,
                d5Steps: synced?.days?.['2026-10-05']?.steps,
                d5Active: synced?.days?.['2026-10-05']?.active
            };
        })()`));
        assert.deepStrictEqual(clipSynced, {
            hasSynced: true,
            stepsCount: 2,
            caloriesCount: 1,
            d4Steps: 8120,
            d5Steps: 9450,
            d5Active: 515
        }, `strictCsp=${strictCsp}`);
    }
});

test('T5-I8-C2-GAP-02: imported numeric and malformed IDs on customPacks, savedMeals, and dailyLogs coerce to strings so edit/delete CRUD succeeds (WASM & Strict-CSP)', () => {
    for (const strictCsp of [false, true]) {
        const env = createEnv({ strictCsp });
        assert.equal(env.run('rustWasm.raw === null'), strictCsp, `engine mode mismatch strictCsp=${strictCsp}`);

        const out = plain(env.run(`(() => {
            appState = migrateAndSanitizeState({
                currentDate: '2026-10-05',
                customPacks: [
                    { id: 12345, name: 'NumID Bar', calories: 200, protein: 10, carbs: 20, fats: 8, servingSize: 50, servingUnit: 'g' },
                    { id: { bad: 1 }, name: 'ObjID Bar', calories: 150, protein: 8, carbs: 15, fats: 5, servingSize: 40, servingUnit: 'g' }
                ],
                savedMeals: [
                    { id: 555, name: 'Orig Recipe', servings: 1, items: [{ name: 'Egg', calories: 70, protein: 6, carbs: 1, fats: 5, servingSize: 50, servingUnit: 'g' }] },
                    { id: { bad: 2 }, name: 'ObjID Recipe', servings: 1, items: [{ name: 'Egg', calories: 70, protein: 6, carbs: 1, fats: 5, servingSize: 50, servingUnit: 'g' }] }
                ],
                dailyLogs: {
                    '2026-10-05': {
                        meals: {
                            breakfast: [
                                { id: 98765, name: 'NumID Diary', calories: 100, protein: 10, carbs: 10, fats: 2, servingSize: 100, servingUnit: 'g' },
                                { id: { bad: 3 }, name: 'ObjID Diary', calories: 120, protein: 12, carbs: 10, fats: 3, servingSize: 100, servingUnit: 'g' }
                            ],
                            lunch: [], dinner: [], snacks: []
                        },
                        water: 0
                    }
                }
            });

            const idSnapshot = {
                cp0Type: typeof appState.customPacks[0]?.id,
                cp0Id: appState.customPacks[0]?.id,
                cp1Type: typeof appState.customPacks[1]?.id,
                cp1NonEmpty: Boolean(appState.customPacks[1]?.id),
                sm0Type: typeof appState.savedMeals[0]?.id,
                sm0Id: appState.savedMeals[0]?.id,
                sm1Type: typeof appState.savedMeals[1]?.id,
                sm1NonEmpty: Boolean(appState.savedMeals[1]?.id),
                dl0Type: typeof appState.dailyLogs['2026-10-05'].meals.breakfast[0]?.id,
                dl0Id: appState.dailyLogs['2026-10-05'].meals.breakfast[0]?.id,
                dl1Type: typeof appState.dailyLogs['2026-10-05'].meals.breakfast[1]?.id,
                dl1NonEmpty: Boolean(appState.dailyLogs['2026-10-05'].meals.breakfast[1]?.id)
            };

            // Edit & delete numeric-ID custom pack
            editCustomFood('12345');
            document.getElementById('custom-food-name').value = 'Updated NumID Bar';
            saveCustomFood();
            const cpLenAfterEdit = appState.customPacks.length;
            const cpNameAfterEdit = appState.customPacks.find(f => f.id === '12345')?.name;

            editCustomFood('12345');
            deleteCustomFood();
            const cpLenAfterDel = appState.customPacks.length;
            const cpStillExists = appState.customPacks.some(f => f.id === '12345');

            // Edit & delete numeric-ID saved recipe
            openRecipeBuilderModal('555');
            document.getElementById('recipe-name').value = 'Updated Recipe';
            saveRecipeBuilder();
            const smLenAfterEdit = appState.savedMeals.length;
            const smNameAfterEdit = appState.savedMeals.find(m => m.id === '555')?.name;

            openRecipeBuilderModal('555');
            deleteRecipeBuilder();
            const smLenAfterDel = appState.savedMeals.length;
            const smStillExists = appState.savedMeals.some(m => m.id === '555');

            return {
                idSnapshot,
                cpLenAfterEdit,
                cpNameAfterEdit,
                cpLenAfterDel,
                cpStillExists,
                smLenAfterEdit,
                smNameAfterEdit,
                smLenAfterDel,
                smStillExists
            };
        })()`));

        assert.deepStrictEqual(out.idSnapshot, {
            cp0Type: 'string',
            cp0Id: '12345',
            cp1Type: 'string',
            cp1NonEmpty: true,
            sm0Type: 'string',
            sm0Id: '555',
            sm1Type: 'string',
            sm1NonEmpty: true,
            dl0Type: 'string',
            dl0Id: '98765',
            dl1Type: 'string',
            dl1NonEmpty: true
        }, `strictCsp=${strictCsp}`);
        assert.equal(out.cpLenAfterEdit, 2, `custom food edit must update in place strictCsp=${strictCsp}`);
        assert.equal(out.cpNameAfterEdit, 'Updated NumID Bar', `strictCsp=${strictCsp}`);
        assert.equal(out.cpLenAfterDel, 1, `custom food delete must remove entry strictCsp=${strictCsp}`);
        assert.equal(out.cpStillExists, false, `strictCsp=${strictCsp}`);
        assert.equal(out.smLenAfterEdit, 2, `recipe edit must update in place strictCsp=${strictCsp}`);
        assert.equal(out.smNameAfterEdit, 'Updated Recipe', `strictCsp=${strictCsp}`);
        assert.equal(out.smLenAfterDel, 1, `recipe delete must remove entry strictCsp=${strictCsp}`);
        assert.equal(out.smStillExists, false, `strictCsp=${strictCsp}`);
    }
});
