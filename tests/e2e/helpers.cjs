'use strict';

const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const { execFileSync } = require('node:child_process');

const ROOT_DIR = path.resolve(__dirname, '..', '..');

let cachedScriptKey = null;
let cachedScript = null;
let cachedHtmlKey = null;
let cachedHtml = null;

function readRepoFile(relPath) {
    return fs.readFileSync(path.join(ROOT_DIR, relPath), 'utf8');
}

function repoFileExists(relPath) {
    return fs.existsSync(path.join(ROOT_DIR, relPath));
}

function fileSizeBytes(relPath) {
    return fs.statSync(path.join(ROOT_DIR, relPath)).size;
}

function sha256File(relPath) {
    const buf = fs.readFileSync(path.join(ROOT_DIR, relPath));
    return crypto.createHash('sha256').update(buf).digest('hex');
}

function readIndexHtml() {
    const htmlPath = path.join(ROOT_DIR, 'index.html');
    const st = fs.statSync(htmlPath);
    const key = `${st.mtimeMs}:${st.size}`;
    if (cachedHtmlKey !== key) {
        cachedHtml = fs.readFileSync(htmlPath, 'utf8');
        cachedHtmlKey = key;
    }
    return cachedHtml;
}

function readStylesCss() {
    return readRepoFile('styles/app.css');
}

function readServiceWorker() {
    return readRepoFile('sw.js');
}

function getCompiledAppScript() {
    const html = readIndexHtml();
    const scripts = [...html.matchAll(/<script(?:\s([^>]*))?>([\s\S]*?)<\/script>/g)];
    const lastScript = scripts.length ? scripts[scripts.length - 1] : null;
    const srcMatch = lastScript && lastScript[1] && lastScript[1].match(/\bsrc=["']([^"']+)["']/);

    if (srcMatch) {
        const scriptPath = path.join(ROOT_DIR, srcMatch[1]);
        const st = fs.statSync(scriptPath);
        const key = `${scriptPath}:${st.mtimeMs}:${st.size}`;
        if (cachedScriptKey !== key) {
            const core = fs.readFileSync(scriptPath, 'utf8');
            cachedScript = new vm.Script(core, { filename: scriptPath });
            cachedScriptKey = key;
        }
        return cachedScript;
    }

    const inlineCode = lastScript ? lastScript[2] : '';
    const key = `inline:${cachedHtmlKey}:${inlineCode.length}`;
    if (cachedScriptKey !== key) {
        cachedScript = new vm.Script(inlineCode, { filename: 'index.html#inline-script' });
        cachedScriptKey = key;
    }
    return cachedScript;
}

function plain(value) {
    return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

function decodeHtmlEntities(str) {
    return String(str || '')
        .replace(/&quot;/g, '"')
        .replace(/&#0*39;|&#x0*27;|&apos;/gi, "'")
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&');
}

function camelToKebab(str) {
    return String(str).replace(/[A-Z]/g, m => '-' + m.toLowerCase());
}

function kebabToCamel(str) {
    return String(str).replace(/-([a-z0-9])/gi, (_, ch) => ch.toUpperCase());
}

function parseAttributes(attrStr) {
    const attrs = {};
    if (!attrStr) return attrs;
    const re = /([a-zA-Z_:][a-zA-Z0-9_.:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
    let m;
    while ((m = re.exec(attrStr)) !== null) {
        const name = m[1].toLowerCase();
        const rawVal = m[2] !== undefined ? m[2] : (m[3] !== undefined ? m[3] : (m[4] !== undefined ? m[4] : ''));
        attrs[name] = decodeHtmlEntities(rawVal);
    }
    return attrs;
}

function escapeRegExp(str) {
    return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extractHtmlElementTag(html, id) {
    const re = new RegExp(`<([a-zA-Z][a-zA-Z0-9-]*)\\b([^>]*?\\bid=["']${escapeRegExp(id)}["'][^>]*)>`, 'i');
    const m = html.match(re);
    if (!m) return null;
    const tagName = m[1].toLowerCase();
    const attrs = parseAttributes(m[2]);
    return {
        tagName,
        attrs,
        startIndex: m.index,
        openTagEnd: m.index + m[0].length,
        selfClosing: /\/\s*>$/.test(m[0]) || ['input', 'img', 'br', 'hr', 'meta', 'link'].includes(tagName)
    };
}

function extractElementInnerHtmlById(html, id) {
    const open = extractHtmlElementTag(html, id);
    if (!open || open.selfClosing) return null;
    const tagRe = new RegExp(`<(\\/)?${escapeRegExp(open.tagName)}\\b[^>]*>`, 'gi');
    tagRe.lastIndex = open.openTagEnd;
    let depth = 1;
    let m;
    while ((m = tagRe.exec(html)) !== null) {
        if (m[1]) {
            depth -= 1;
            if (depth === 0) {
                return html.slice(open.openTagEnd, m.index);
            }
        } else if (!/\/\s*>$/.test(m[0])) {
            depth += 1;
        }
    }
    return null;
}

function extractHtmlButtonsFromFragment(fragment) {
    if (!fragment) return [];
    const buttons = [];
    const re = /<button\b([^>]*)>([\s\S]*?)<\/button>/gi;
    let m;
    while ((m = re.exec(fragment)) !== null) {
        const attrs = parseAttributes(m[1]);
        const dataset = {};
        for (const [k, v] of Object.entries(attrs)) {
            if (k.startsWith('data-')) {
                dataset[kebabToCamel(k.slice(5))] = v;
            }
        }
        const text = decodeHtmlEntities(m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
        buttons.push({
            tagName: 'BUTTON',
            attrs,
            dataset,
            onclick: attrs.onclick || '',
            className: attrs.class || '',
            text,
            rawInnerHtml: m[2]
        });
    }
    return buttons;
}

function extractHtmlButtonsInContainer(html, containerId) {
    const inner = extractElementInnerHtmlById(html, containerId);
    return extractHtmlButtonsFromFragment(inner);
}

function extractDescribeExampleButtons(html) {
    const modalInner = extractElementInnerHtmlById(html, 'modal-describe-meal');
    if (!modalInner) return [];
    const divMatch = modalInner.match(/<div\b[^>]*\bclass=["'][^"']*\bdescribe-examples\b[^"']*["'][^>]*>([\s\S]*?)<\/div>/i);
    if (!divMatch) return [];
    return extractHtmlButtonsFromFragment(divMatch[1]);
}

const HYDRATED_BUTTON_CONTAINERS = new Set([
    'search-cuisine-chips',
    'search-filter-chips',
    'search-meal-seg',
    'review-meal-seg',
    'describe-meal-seg',
    'ql-meal-pills',
    'ql-filter-pills'
]);

function splitSelectorGroups(selector) {
    const str = String(selector || '');
    const groups = [];
    let start = 0;
    let bracketDepth = 0;
    let quote = '';

    for (let i = 0; i < str.length; i++) {
        const ch = str[i];
        if (quote) {
            if (ch === '\\' && i + 1 < str.length) {
                i += 1;
                continue;
            }
            if (ch === quote) quote = '';
            continue;
        }
        if (ch === '"' || ch === "'") {
            quote = ch;
            continue;
        }
        if (ch === '[') {
            bracketDepth += 1;
            continue;
        }
        if (ch === ']') {
            if (bracketDepth > 0) bracketDepth -= 1;
            continue;
        }
        if (ch === ',' && bracketDepth === 0) {
            const part = str.slice(start, i).trim();
            if (part) groups.push(part);
            start = i + 1;
        }
    }
    const tail = str.slice(start).trim();
    if (tail) groups.push(tail);
    return groups;
}

function tokenizeSelectorChain(group) {
    const steps = [];
    const len = group.length;
    let i = 0;
    let combinator = ' ';

    while (i < len) {
        while (i < len && /\s/.test(group[i])) i += 1;
        if (i >= len) break;
        if (group[i] === '>') {
            combinator = '>';
            i += 1;
            continue;
        }
        const start = i;
        let bracketDepth = 0;
        let quote = '';
        while (i < len) {
            const ch = group[i];
            if (quote) {
                if (ch === '\\' && i + 1 < len) {
                    i += 2;
                    continue;
                }
                if (ch === quote) quote = '';
                i += 1;
                continue;
            }
            if (ch === '"' || ch === "'") {
                quote = ch;
                i += 1;
                continue;
            }
            if (ch === '[') {
                bracketDepth += 1;
                i += 1;
                continue;
            }
            if (ch === ']') {
                if (bracketDepth > 0) bracketDepth -= 1;
                i += 1;
                continue;
            }
            if (bracketDepth === 0 && (/\s/.test(ch) || ch === '>')) {
                break;
            }
            i += 1;
        }
        const simple = group.slice(start, i).trim();
        if (simple) {
            steps.push({ combinator, simple });
            combinator = ' ';
        }
    }
    return steps;
}

function matchesSimpleSelector(el, sel) {
    const s = sel.trim();
    if (!s) return false;
    if (s === '*') return true;

    let rest = s;
    // Extract attribute selectors [...]
    const attrChecks = [];
    rest = rest.replace(/\[([^\]]+)\]/g, (_, inner) => {
        const m = inner.match(/^\s*([a-zA-Z0-9_.:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"']+)))?\s*$/);
        if (m) {
            const name = m[1].toLowerCase();
            const val = m[2] !== undefined ? m[2] : (m[3] !== undefined ? m[3] : m[4]);
            attrChecks.push({ name, val });
        }
        return '';
    });

    // Extract #id and .classes
    const idChecks = [];
    const classChecks = [];
    rest = rest.replace(/#([a-zA-Z0-9_-]+)/g, (_, id) => {
        idChecks.push(id);
        return '';
    });
    rest = rest.replace(/\.([a-zA-Z0-9_-]+)/g, (_, cls) => {
        classChecks.push(cls);
        return '';
    });

    const tagCheck = rest.trim().toLowerCase();
    if (tagCheck && String(el.tagName || '').toLowerCase() !== tagCheck) return false;
    for (const id of idChecks) {
        if (el.id !== id) return false;
    }
    for (const cls of classChecks) {
        if (!el.classes.has(cls)) return false;
    }
    for (const { name, val } of attrChecks) {
        const has = el.hasAttribute(name);
        if (!has) return false;
        if (val !== undefined && String(el.getAttribute(name)) !== val) return false;
    }
    return true;
}

function createDomEnvironment(html) {
    const elements = new Map();

    class Element {
        constructor(tagName = 'div', initialClasses = []) {
            this.tagName = String(tagName || 'div').toUpperCase();
            this.id = '';
            this.value = '';
            this.innerText = '';
            this.textContent = '';
            this._innerHTML = '';
            this.style = {};
            this.children = [];
            this.parentElement = null;
            this.disabled = false;
            this.checked = undefined;
            this.tabIndex = 0;
            this.focused = false;
            this.attributes = new Map();
            this.classes = new Set(initialClasses.filter(Boolean));
            this.selectors = new Map();
            this.listeners = new Map();

            const self = this;
            this.classList = {
                add(...xs) {
                    for (const x of xs) if (x) self.classes.add(String(x));
                    self._syncClassAttr();
                },
                remove(...xs) {
                    for (const x of xs) self.classes.delete(String(x));
                    self._syncClassAttr();
                },
                contains(x) {
                    return self.classes.has(String(x));
                },
                toggle(x, force) {
                    const key = String(x);
                    if (force === undefined) {
                        if (self.classes.has(key)) {
                            self.classes.delete(key);
                            self._syncClassAttr();
                            return false;
                        }
                        self.classes.add(key);
                        self._syncClassAttr();
                        return true;
                    }
                    if (force) {
                        self.classes.add(key);
                        self._syncClassAttr();
                        return true;
                    }
                    self.classes.delete(key);
                    self._syncClassAttr();
                    return false;
                }
            };

            this.dataset = new Proxy({}, {
                get(_, prop) {
                    if (typeof prop !== 'string') return undefined;
                    const attrName = 'data-' + camelToKebab(prop);
                    return self.attributes.has(attrName) ? self.attributes.get(attrName) : undefined;
                },
                set(_, prop, val) {
                    if (typeof prop === 'string') {
                        const attrName = 'data-' + camelToKebab(prop);
                        self.attributes.set(attrName, String(val));
                    }
                    return true;
                },
                deleteProperty(_, prop) {
                    if (typeof prop === 'string') {
                        self.attributes.delete('data-' + camelToKebab(prop));
                    }
                    return true;
                },
                ownKeys() {
                    const keys = [];
                    for (const k of self.attributes.keys()) {
                        if (k.startsWith('data-')) keys.push(kebabToCamel(k.slice(5)));
                    }
                    return keys;
                },
                getOwnPropertyDescriptor(_, prop) {
                    if (typeof prop !== 'string') return undefined;
                    const attrName = 'data-' + camelToKebab(prop);
                    if (!self.attributes.has(attrName)) return undefined;
                    return { enumerable: true, configurable: true, value: self.attributes.get(attrName) };
                }
            });
        }

        _syncClassAttr() {
            const cls = Array.from(this.classes).join(' ');
            if (cls) this.attributes.set('class', cls);
            else this.attributes.delete('class');
        }

        get className() {
            return Array.from(this.classes).join(' ');
        }

        set className(val) {
            this.classes = new Set(String(val || '').split(/\s+/).filter(Boolean));
            this._syncClassAttr();
        }

        get innerHTML() {
            return this._innerHTML;
        }

        set innerHTML(val) {
            this._innerHTML = String(val ?? '');
            this.children = [];
            this.selectors.clear();
            if (/<button\b/i.test(this._innerHTML)) {
                const btns = extractHtmlButtonsFromFragment(this._innerHTML);
                for (const b of btns) {
                    const btnEl = new Element('button', []);
                    for (const [ak, av] of Object.entries(b.attrs)) {
                        btnEl.setAttribute(ak, av);
                    }
                    btnEl.innerText = b.text;
                    btnEl.textContent = b.text;
                    btnEl._innerHTML = b.rawInnerHtml;
                    btnEl.parentElement = this;
                    this.children.push(btnEl);
                    if (btnEl.id) elements.set(btnEl.id, btnEl);
                }
            }
        }

        setAttribute(name, val) {
            const key = String(name).toLowerCase();
            const strVal = String(val ?? '');
            this.attributes.set(key, strVal);
            if (key === 'id') this.id = strVal;
            else if (key === 'class') {
                this.classes = new Set(strVal.split(/\s+/).filter(Boolean));
            } else if (key === 'value') {
                this.value = strVal;
            } else if (key === 'checked') {
                this.checked = true;
            } else if (key === 'disabled') {
                this.disabled = true;
            } else if (key === 'placeholder') {
                this.placeholder = strVal;
            } else if (key === 'type') {
                this.type = strVal;
            } else if (key === 'title') {
                this.title = strVal;
            }
        }

        getAttribute(name) {
            const key = String(name).toLowerCase();
            if (key === 'class') return this.className || null;
            return this.attributes.has(key) ? this.attributes.get(key) : null;
        }

        hasAttribute(name) {
            const key = String(name).toLowerCase();
            if (key === 'class') return this.classes.size > 0;
            return this.attributes.has(key);
        }

        removeAttribute(name) {
            const key = String(name).toLowerCase();
            this.attributes.delete(key);
            if (key === 'class') this.classes.clear();
            else if (key === 'checked') this.checked = false;
            else if (key === 'disabled') this.disabled = false;
        }

        appendChild(child) {
            if (child && typeof child === 'object') {
                child.parentElement = this;
                this.children.push(child);
                if (child.id) elements.set(child.id, child);
            }
            return child;
        }

        removeChild(child) {
            const idx = this.children.indexOf(child);
            if (idx >= 0) {
                this.children.splice(idx, 1);
                if (child) child.parentElement = null;
            }
            return child;
        }

        remove() {
            if (this.parentElement) {
                this.parentElement.removeChild(this);
            }
        }

        matches(selector) {
            const parts = splitSelectorGroups(selector);
            return parts.some(part => matchesSimpleSelector(this, part));
        }

        closest(selector) {
            let cur = this;
            while (cur) {
                if (cur.matches(selector)) return cur;
                cur = cur.parentElement;
            }
            return null;
        }

        _collectDescendants(out = []) {
            for (const ch of this.children) {
                out.push(ch);
                if (typeof ch._collectDescendants === 'function') {
                    ch._collectDescendants(out);
                }
            }
            return out;
        }

        _matchSteps(steps) {
            if (!steps || steps.length === 0) return [];
            let pool = [this];
            for (const step of steps) {
                const nextPool = [];
                const stepSeen = new Set();
                for (const node of pool) {
                    const candidates = step.combinator === '>'
                        ? (Array.isArray(node.children) ? node.children : [])
                        : node._collectDescendants();
                    for (const c of candidates) {
                        if (!stepSeen.has(c) && matchesSimpleSelector(c, step.simple)) {
                            stepSeen.add(c);
                            nextPool.push(c);
                        }
                    }
                }
                pool = nextPool;
            }
            return pool;
        }

        querySelectorAll(selector) {
            const groups = splitSelectorGroups(selector);
            const found = [];
            const seen = new Set();

            for (const group of groups) {
                const steps = tokenizeSelectorChain(group);
                for (const match of this._matchSteps(steps)) {
                    if (!seen.has(match)) {
                        seen.add(match);
                        found.push(match);
                    }
                }
            }
            return found;
        }

        querySelector(selector) {
            const real = this.querySelectorAll(selector);
            if (real.length > 0) return real[0];
            if (!this.selectors.has(selector)) {
                this.selectors.set(selector, new Element('div', []));
            }
            return this.selectors.get(selector);
        }

        contains(other) {
            let cur = other;
            while (cur) {
                if (cur === this) return true;
                cur = cur.parentElement;
            }
            return false;
        }

        focus() { this.focused = true; }
        blur() { this.focused = false; }
        scrollIntoView() {}
        addEventListener(type, fn) {
            if (!this.listeners.has(type)) this.listeners.set(type, []);
            this.listeners.get(type).push(fn);
        }
        removeEventListener(type, fn) {
            const arr = this.listeners.get(type);
            if (!arr) return;
            const idx = arr.indexOf(fn);
            if (idx >= 0) arr.splice(idx, 1);
        }
        click() {
            const evt = {
                target: this,
                currentTarget: this,
                preventDefault() {},
                stopPropagation() {}
            };
            if (typeof this.onclick === 'function') this.onclick(evt);
            for (const fn of (this.listeners.get('click') || [])) fn(evt);
        }
        getBoundingClientRect() { return { width: 160, height: 160, top: 0, left: 0, right: 160, bottom: 160 }; }
        getContext() { return new Proxy({}, { get: () => () => {} }); }
    }

    function hydrateElementById(id) {
        const tag = extractHtmlElementTag(html, id);
        if (!tag) {
            const stub = new Element('div', ['hidden']);
            stub.id = id;
            return stub;
        }
        const el = new Element(tag.tagName, []);
        el.id = id;
        for (const [k, v] of Object.entries(tag.attrs)) {
            el.setAttribute(k, v);
        }
        if (tag.tagName === 'input' && tag.attrs.type === 'checkbox') {
            el.checked = Object.prototype.hasOwnProperty.call(tag.attrs, 'checked');
        }
        if (HYDRATED_BUTTON_CONTAINERS.has(id)) {
            const btns = extractHtmlButtonsInContainer(html, id);
            for (const b of btns) {
                const btnEl = new Element('button', []);
                for (const [ak, av] of Object.entries(b.attrs)) {
                    btnEl.setAttribute(ak, av);
                }
                btnEl.innerText = b.text;
                btnEl.textContent = b.text;
                el.appendChild(btnEl);
            }
        }
        if (id === 'modal-describe-meal') {
            const exDiv = new Element('div', ['describe-examples']);
            const btns = extractDescribeExampleButtons(html);
            for (const b of btns) {
                const btnEl = new Element('button', []);
                for (const [ak, av] of Object.entries(b.attrs)) {
                    btnEl.setAttribute(ak, av);
                }
                btnEl.innerText = b.text;
                btnEl.textContent = b.text;
                exDiv.appendChild(btnEl);
            }
            el.appendChild(exDiv);
        }
        return el;
    }

    const body = new Element('body', []);
    const documentElement = new Element('html', []);

    const document = {
        body,
        documentElement,
        getElementById(id) {
            const key = String(id);
            if (!elements.has(key)) {
                elements.set(key, hydrateElementById(key));
            }
            return elements.get(key);
        },
        createElement(tag) {
            return new Element(tag || 'div', []);
        },
        createTextNode(text) {
            const node = new Element('#text', []);
            node.textContent = String(text ?? '');
            return node;
        },
        querySelectorAll(selector) {
            const groups = splitSelectorGroups(selector);
            const results = [];
            const seen = new Set();

            for (const group of groups) {
                const idPrefix = group.match(/^#([a-zA-Z0-9_-]+)(?:(\s*>\s*|\s+)([\s\S]+))?$/);
                if (idPrefix) {
                    const rootEl = document.getElementById(idPrefix[1]);
                    if (!idPrefix[3]) {
                        if (!seen.has(rootEl)) {
                            seen.add(rootEl);
                            results.push(rootEl);
                        }
                    } else {
                        const subSelector = idPrefix[2].includes('>')
                            ? `> ${idPrefix[3]}`
                            : idPrefix[3];
                        for (const m of rootEl.querySelectorAll(subSelector)) {
                            if (!seen.has(m)) {
                                seen.add(m);
                                results.push(m);
                            }
                        }
                    }
                    continue;
                }

                // Ensure well-known containers are hydrated if queried directly
                if (group.includes('describe-examples')) {
                    document.getElementById('modal-describe-meal');
                }
                if (group.includes('cuisine')) {
                    document.getElementById('search-cuisine-chips');
                }
                if (group.includes('filter-chip')) {
                    document.getElementById('search-filter-chips');
                }

                const steps = tokenizeSelectorChain(group);
                for (const el of elements.values()) {
                    if (steps.length === 1 && steps[0].combinator !== '>' && matchesSimpleSelector(el, steps[0].simple)) {
                        if (!seen.has(el)) {
                            seen.add(el);
                            results.push(el);
                        }
                    } else if (steps.length > 1 && steps[0].combinator !== '>' && matchesSimpleSelector(el, steps[0].simple)) {
                        for (const m of el._matchSteps(steps.slice(1))) {
                            if (!seen.has(m)) {
                                seen.add(m);
                                results.push(m);
                            }
                        }
                    }
                    for (const m of el._matchSteps(steps)) {
                        if (!seen.has(m)) {
                            seen.add(m);
                            results.push(m);
                        }
                    }
                }
            }
            return results;
        },
        querySelector(selector) {
            const all = document.querySelectorAll(selector);
            return all.length > 0 ? all[0] : null;
        },
        addEventListener() {},
        removeEventListener() {},
        execCommand() { return false; }
    };

    return { document, Element, elements };
}

function bootApp({
    mode = 'wasm',
    now = '2026-10-05T02:30:00Z',
    setupStaples = true,
    onlineSources = false,
    silentConsole = true,
    storageSeed = null,
    blockStorage = false
} = {}) {
    const html = readIndexHtml();
    const { document, Element } = createDomEnvironment(html);
    const storage = new Map();

    if (storageSeed && !blockStorage) {
        if (storageSeed instanceof Map) {
            for (const [k, v] of storageSeed.entries()) storage.set(String(k), String(v));
        } else {
            for (const [k, v] of Object.entries(storageSeed)) storage.set(String(k), String(v));
        }
    }

    const storageError = () => {
        const err = new Error('Storage access blocked by strict sandbox');
        err.name = 'SecurityError';
        return err;
    };

    const localStorage = blockStorage
        ? {
            getItem() { throw storageError(); },
            setItem() { throw storageError(); },
            removeItem() { throw storageError(); },
            clear() { throw storageError(); },
            key() { throw storageError(); },
            get length() { throw storageError(); }
        }
        : {
            getItem(k) { return storage.has(String(k)) ? storage.get(String(k)) : null; },
            setItem(k, v) { storage.set(String(k), String(v)); },
            removeItem(k) { storage.delete(String(k)); },
            clear() { storage.clear(); },
            key(i) { return Array.from(storage.keys())[i] ?? null; },
            get length() { return storage.size; }
        };

    const logs = [];
    const sandboxConsole = silentConsole
        ? {
            log: (...a) => logs.push({ level: 'log', args: a }),
            info: (...a) => logs.push({ level: 'info', args: a }),
            warn: (...a) => logs.push({ level: 'warn', args: a }),
            error: (...a) => logs.push({ level: 'error', args: a }),
            debug: (...a) => logs.push({ level: 'debug', args: a })
        }
        : console;

    class Clock extends Date {
        constructor(...args) {
            super(...(args.length ? args : [now]));
        }
        static now() {
            return new Date(now).getTime();
        }
    }

    const cspBlockedWasm = {
        CompileError: WebAssembly.CompileError,
        LinkError: WebAssembly.LinkError,
        RuntimeError: WebAssembly.RuntimeError,
        Module: function Module() {
            throw new WebAssembly.CompileError('Wasm code generation disallowed by CSP');
        },
        Instance: function Instance() {
            throw new WebAssembly.CompileError('Wasm code generation disallowed by CSP');
        },
        compile: function compile() {
            return Promise.reject(new WebAssembly.CompileError('Wasm code generation disallowed by CSP'));
        },
        instantiate: function instantiate() {
            return Promise.reject(new WebAssembly.CompileError('Wasm code generation disallowed by CSP'));
        },
        validate: function validate() {
            return false;
        }
    };

    const offlineFetch = () => Promise.reject(new Error('Offline E2E harness: network disabled'));
    const matchMedia = () => ({
        matches: false,
        addEventListener() {},
        removeEventListener() {}
    });

    const windowObj = {
        crypto: { randomUUID: () => crypto.randomUUID() },
        devicePixelRatio: 1,
        innerWidth: 390,
        innerHeight: 844,
        localStorage,
        matchMedia,
        location: { href: 'http://localhost/', protocol: 'http:', hostname: 'localhost', pathname: '/' },
        addEventListener() {},
        removeEventListener() {}
    };

    const context = vm.createContext({
        Date: Clock,
        document,
        console: sandboxConsole,
        WebAssembly: mode === 'fallback' ? cspBlockedWasm : WebAssembly,
        Uint8Array,
        Int32Array,
        Float64Array,
        ArrayBuffer,
        DataView,
        TextEncoder,
        TextDecoder,
        URL,
        Blob,
        AbortController,
        HTMLElement: Element,
        window: windowObj,
        self: windowObj,
        navigator: {
            userAgent: 'MacroFlow-E2E-Harness',
            clipboard: { writeText: () => Promise.resolve() }
        },
        localStorage,
        matchMedia,
        fetch: onlineSources ? globalThis.fetch : offlineFetch,
        setTimeout() { return 0; },
        clearTimeout() {},
        setInterval() { return 0; },
        clearInterval() {},
        requestAnimationFrame: cb => { if (typeof cb === 'function') cb(0); return 0; },
        cancelAnimationFrame() {}
    });

    const script = getCompiledAppScript();
    script.runInContext(context);
    vm.runInContext('if (typeof triggerConfetti === "function") triggerConfetti = () => {};', context);

    if (!onlineSources) {
        document.getElementById('source-toggle-staples').checked = true;
        document.getElementById('source-toggle-custom').checked = true;
        document.getElementById('source-toggle-off').checked = false;
        document.getElementById('source-toggle-usda').checked = false;
        document.getElementById('source-toggle-ai').checked = false;
    }

    if (setupStaples) {
        vm.runInContext('if (typeof setupLocalStaples === "function") setupLocalStaples();', context);
    }

    // If storageSeed was supplied, invoke MacroFlow's real localStorage boot hydration
    if (storageSeed && !blockStorage) {
        vm.runInContext(`
            if (typeof loadStateFromLocalStorage === 'function') {
                loadStateFromLocalStorage();
            }
        `, context);
    }

    const run = code => vm.runInContext(code, context);
    return {
        run,
        document,
        storage,
        context,
        mode,
        logs,
        isWasmActive() {
            return Boolean(run('Boolean(typeof rustWasm !== "undefined" && rustWasm && rustWasm.raw)'));
        }
    };
}

// Clean API/DOM guards — throw AssertionError ([ASSERTION]), never raw TypeError ([CRASH])
function assertGlobalFunction(app, fnName, contextMsg = '') {
    const t = app.run(`typeof ${fnName}`);
    assert.equal(
        t,
        'function',
        `${contextMsg ? contextMsg + ': ' : ''}Expected global function "${fnName}" to exist (got ${t})`
    );
}

function assertWasmMethod(app, methodName, contextMsg = '') {
    const t = app.run(`typeof (typeof rustWasm !== 'undefined' && rustWasm && rustWasm[${JSON.stringify(methodName)}])`);
    assert.equal(
        t,
        'function',
        `${contextMsg ? contextMsg + ': ' : ''}Expected rustWasm.${methodName}() to be exported (got ${t})`
    );
}

function assertFallbackMethod(app, methodName, contextMsg = '') {
    assertGlobalFunction(app, 'createMacroFlowJsFallback', contextMsg);
    const t = app.run(`(function(){ const fb = createMacroFlowJsFallback(); return typeof (fb && fb[${JSON.stringify(methodName)}]); })()`);
    assert.equal(
        t,
        'function',
        `${contextMsg ? contextMsg + ': ' : ''}Expected createMacroFlowJsFallback().${methodName}() to exist (got ${t})`
    );
}

function assertDomIdInHtml(html, id, contextMsg = '') {
    const found = new RegExp(`\\bid=["']${escapeRegExp(id)}["']`).test(html);
    assert.ok(
        found,
        `${contextMsg ? contextMsg + ': ' : ''}Expected element #${id} to be present in index.html`
    );
}

function clickCspElement(app, elementOrOnclick, eventStub = null) {
    assertGlobalFunction(app, 'runCspSafeHandler', 'CSP handler execution');
    const expr = typeof elementOrOnclick === 'string'
        ? elementOrOnclick
        : (elementOrOnclick && typeof elementOrOnclick.getAttribute === 'function'
            ? elementOrOnclick.getAttribute('onclick')
            : (elementOrOnclick && elementOrOnclick.onclick));
    assert.ok(
        typeof expr === 'string' && expr.trim().length > 0,
        'Expected non-empty CSP onclick expression'
    );
    app.context.__e2eCspExpr = expr;
    app.context.__e2eCspEl = typeof elementOrOnclick === 'object' ? elementOrOnclick : null;
    app.context.__e2eCspEvt = eventStub || {
        target: app.context.__e2eCspEl,
        currentTarget: app.context.__e2eCspEl,
        preventDefault() {},
        stopPropagation() {}
    };
    return app.run('runCspSafeHandler(__e2eCspExpr, __e2eCspEl, __e2eCspEvt)');
}

async function runOfflineSearch(app, { query = '', meal = 'lunch', cuisine = null, density = null, timeoutMs = 2000 } = {}) {
    assertGlobalFunction(app, 'openFoodSearchModal', 'runOfflineSearch');
    assertGlobalFunction(app, 'triggerMainSearch', 'runOfflineSearch');
    app.run(`openFoodSearchModal(${JSON.stringify(meal)})`);

    if (cuisine !== null) {
        assertGlobalFunction(app, 'setSearchCuisineFilter', 'runOfflineSearch(cuisine)');
        app.run(`setSearchCuisineFilter(${JSON.stringify(cuisine)})`);
    }
    if (density !== null) {
        assertGlobalFunction(app, 'setSearchDensityFilter', 'runOfflineSearch(density)');
        app.run(`setSearchDensityFilter(${JSON.stringify(density)})`);
    }

    app.document.getElementById('food-search-input').value = query;
    const p = Promise.resolve(app.run('triggerMainSearch()'));
    let timer = null;
    const guard = new Promise((_, reject) => {
        timer = setTimeout(() => {
            reject(new assert.AssertionError({
                message: `triggerMainSearch("${query}") timed out after ${timeoutMs}ms (offline sources may not be disabled)`
            }));
        }, timeoutMs);
    });
    try {
        await Promise.race([p, guard]);
    } finally {
        if (timer) clearTimeout(timer);
    }

    const container = app.document.getElementById('search-results-container');
    const rows = container.children.filter(c => c.classList && c.classList.contains('result'));
    return {
        results: plain(app.run('Array.isArray(lastSearchResults) ? lastSearchResults : []')),
        container,
        rows
    };
}

function extractRowNames(container) {
    if (!container || !Array.isArray(container.children)) return [];
    const rows = container.children.filter(c => c && c.classList && c.classList.contains('result'));
    return rows.map(r => {
        const m = String(r.innerHTML || '').match(
            /<([a-zA-Z0-9-]+)\b[^>]*class=["'][^"']*\bresult-name\b[^"']*["'][^>]*>([\s\S]*?)<\/\1>/i
        );
        if (m) {
            // Strip inner HTML tags BEFORE decoding entities so escaped &lt;...&gt; in names is preserved verbatim
            return decodeHtmlEntities(m[2].replace(/<[^>]+>/g, '').trim());
        }
        if (typeof r.querySelectorAll === 'function') {
            const nameEls = r.querySelectorAll('.result-name');
            if (nameEls.length > 0) {
                const plainText = String(nameEls[0].innerText || nameEls[0].textContent || '').trim();
                if (plainText) return plainText;
                const rawHtml = nameEls[0].innerHTML || '';
                return decodeHtmlEntities(String(rawHtml).replace(/<[^>]+>/g, '').trim());
            }
        }
        return '';
    });
}

function findShowMoreButtons(container) {
    if (!container) return [];
    const results = [];
    const seenEls = new Set();

    // 1. Live DOM nodes (covers document.createElement('button') AND <button> hydrated via innerHTML setter)
    if (typeof container.querySelectorAll === 'function') {
        for (const el of container.querySelectorAll('.show-more-btn')) {
            if (seenEls.has(el)) continue;
            seenEls.add(el);
            const combined = [el.innerText, el.textContent, el.innerHTML]
                .map(s => String(s || '').replace(/<[^>]+>/g, ' ').trim())
                .find(Boolean) || '';
            results.push({
                element: el,
                text: decodeHtmlEntities(combined).replace(/\s+/g, ' ').trim(),
                innerText: String(el.innerText || ''),
                textContent: String(el.textContent || ''),
                innerHTML: String(el.innerHTML || ''),
                onclick: (typeof el.getAttribute === 'function' ? el.getAttribute('onclick') : null) || (typeof el.onclick === 'string' ? el.onclick : '')
            });
        }
    }

    // 2. Fallback HTML scan for non-<button> .show-more-btn elements injected via innerHTML
    if (results.length === 0) {
        const nodes = [container];
        if (typeof container._collectDescendants === 'function') {
            nodes.push(...container._collectDescendants());
        }
        const re = /<([a-zA-Z][a-zA-Z0-9-]*)\b([^>]*\bclass=["'][^"']*\bshow-more-btn\b[^"']*["'][^>]*)>([\s\S]*?)<\/\1>/gi;
        for (const node of nodes) {
            const html = String((node && node.innerHTML) || '');
            if (!html.includes('show-more-btn')) continue;
            re.lastIndex = 0;
            let m;
            while ((m = re.exec(html)) !== null) {
                const attrs = parseAttributes(m[2]);
                const text = decodeHtmlEntities(m[3].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
                results.push({
                    element: null,
                    text,
                    innerText: text,
                    textContent: text,
                    innerHTML: m[3],
                    onclick: attrs.onclick || ''
                });
            }
        }
    }

    return results;
}

function measureSearchLatencyMs(app, queries, {
    method = 'searchStaples',
    cuisine = null,
    limit = 25,
    warmup = 20,
    iterations = 100
} = {}) {
    assertWasmMethod(app, method, 'measureSearchLatencyMs');
    const fn = cuisine !== null
        ? app.run(`(q, c, lim) => rustWasm[${JSON.stringify(method)}](q, c, lim)`)
        : app.run(`(q, lim) => rustWasm[${JSON.stringify(method)}](q, lim)`);

    for (let i = 0; i < warmup; i++) {
        const q = queries[i % queries.length];
        if (cuisine !== null) fn(q, cuisine, limit);
        else fn(q, limit);
    }

    const samples = [];
    const totalStart = performance.now();
    for (let i = 0; i < iterations; i++) {
        const q = queries[i % queries.length];
        const t0 = performance.now();
        if (cuisine !== null) fn(q, cuisine, limit);
        else fn(q, limit);
        samples.push(performance.now() - t0);
    }
    const totalMs = performance.now() - totalStart;
    samples.sort((a, b) => a - b);
    const pick = p => samples[Math.min(samples.length - 1, Math.floor(samples.length * p))];

    return {
        iterations,
        totalMs,
        meanMs: totalMs / iterations,
        medianMs: pick(0.5),
        p90Ms: pick(0.9),
        p95Ms: pick(0.95),
        maxMs: samples[samples.length - 1]
    };
}

async function withTimezone(tz, asyncFn) {
    const prev = process.env.TZ;
    process.env.TZ = tz;
    try {
        return await asyncFn();
    } finally {
        if (prev === undefined) delete process.env.TZ;
        else process.env.TZ = prev;
    }
}

function rethrowSubprocessError(tz, errorInfo) {
    const msg = `TZ=${tz} subprocess failed: ${errorInfo && errorInfo.message ? errorInfo.message : 'unknown error'}`;
    if (errorInfo && (errorInfo.code === 'ERR_ASSERTION' || errorInfo.name === 'AssertionError')) {
        assert.fail(msg);
    }
    const runtimeErr = new Error(msg);
    if (errorInfo && errorInfo.name) runtimeErr.name = String(errorInfo.name);
    if (errorInfo && errorInfo.code) runtimeErr.code = errorInfo.code;
    if (errorInfo && errorInfo.stack) runtimeErr.stack = `${runtimeErr.name}: ${msg}\n${errorInfo.stack}`;
    throw runtimeErr;
}

function runInTimezoneSubprocess(tz, now, scriptCode) {
    const bootstrap = `
        'use strict';
        const helpers = require(process.env.E2E_HELPERS_PATH);
        const now = process.env.E2E_TZ_NOW;
        Promise.resolve()
            .then(() => {
                const app = helpers.bootApp({ now, setupStaples: true });
                const fn = new Function('app', 'helpers', 'now', process.env.E2E_TZ_SCRIPT);
                return fn(app, helpers, now);
            })
            .then(res => {
                process.stdout.write(JSON.stringify({ ok: true, result: res }));
            })
            .catch(err => {
                process.stdout.write(JSON.stringify({
                    ok: false,
                    error: {
                        name: err && err.name,
                        message: err && err.message,
                        code: err && err.code,
                        stack: err && err.stack
                    }
                }));
                process.exitCode = 1;
            });
    `;
    let stdout = '';
    try {
        stdout = execFileSync(process.execPath, ['-e', bootstrap], {
            cwd: ROOT_DIR,
            env: {
                ...process.env,
                TZ: tz,
                E2E_TZ_NOW: now,
                E2E_TZ_SCRIPT: scriptCode,
                E2E_HELPERS_PATH: __filename
            },
            encoding: 'utf8',
            stdio: ['ignore', 'pipe', 'pipe'],
            timeout: 25000,
            maxBuffer: 10 * 1024 * 1024
        });
    } catch (err) {
        const rawOut = err && err.stdout ? String(err.stdout) : '';
        let parsed = null;
        if (rawOut.trim()) {
            try {
                parsed = JSON.parse(rawOut);
            } catch (_) {
                parsed = null;
            }
        }
        if (parsed && !parsed.ok && parsed.error) {
            rethrowSubprocessError(tz, parsed.error);
        }
        const execErr = new Error(`TZ=${tz} subprocess execution error: ${err && err.message ? err.message : String(err)}`);
        execErr.cause = err;
        throw execErr;
    }
    const parsed = JSON.parse(stdout);
    if (!parsed.ok) {
        rethrowSubprocessError(tz, parsed.error);
    }
    return parsed.result;
}

async function loadRawWasmInstance() {
    const wasmPath = path.join(ROOT_DIR, 'pkg', 'macroflow_core.wasm');
    assert.ok(fs.existsSync(wasmPath), 'Expected pkg/macroflow_core.wasm to exist on disk');
    const bytes = fs.readFileSync(wasmPath);
    const { instance } = await WebAssembly.instantiate(bytes, {});
    return instance;
}

// Helper: find top hit matching regex on name or aliases, with clean AssertionError diagnostic
function findTopMatch(hits, regex, queryLabel) {
    assert.ok(Array.isArray(hits), `Expected array of search results for "${queryLabel}"`);
    const match = hits.find(f => {
        if (!f || !f.name) return false;
        if (regex.test(f.name)) return true;
        if (Array.isArray(f.aliases) && f.aliases.some(a => regex.test(String(a)))) return true;
        return false;
    });
    assert.ok(
        match,
        `Expected top-${hits.length} results for "${queryLabel}" to match ${regex}, got: [${hits.map(h => h && h.name).join(', ')}]`
    );
    return match;
}

function searchStaples(app, query, limit = 5) {
    assertWasmMethod(app, 'searchStaples', `searchStaples("${query}")`);
    return plain(app.run(`rustWasm.searchStaples(${JSON.stringify(query)}, ${Number(limit)})`));
}

function searchStaplesByCuisine(app, query, cuisineOrRegion, limit = 100) {
    assertWasmMethod(app, 'searchStaplesByCuisine', `searchStaplesByCuisine("${query}", "${cuisineOrRegion}")`);
    return plain(app.run(`rustWasm.searchStaplesByCuisine(${JSON.stringify(query)}, ${JSON.stringify(cuisineOrRegion)}, ${Number(limit)})`));
}

function listCuisines(app) {
    assertWasmMethod(app, 'listCuisines', 'listCuisines()');
    return plain(app.run('rustWasm.listCuisines()'));
}

function fullStapleFoods(app) {
    assertWasmMethod(app, 'fullStapleFoods', 'fullStapleFoods()');
    return plain(app.run('rustWasm.fullStapleFoods()'));
}

function initialStapleFoods(app) {
    assertWasmMethod(app, 'initialStapleFoods', 'initialStapleFoods()');
    return plain(app.run('rustWasm.initialStapleFoods()'));
}

function parseNaturalMeal(app, text, extraFoods = []) {
    assertWasmMethod(app, 'parseNaturalMeal', `parseNaturalMeal("${text}")`);
    return plain(app.run(`rustWasm.parseNaturalMeal(${JSON.stringify(text)}, ${JSON.stringify(extraFoods)})`));
}

module.exports = {
    ROOT_DIR,
    readRepoFile,
    repoFileExists,
    fileSizeBytes,
    sha256File,
    readIndexHtml,
    readStylesCss,
    readServiceWorker,
    plain,
    decodeHtmlEntities,
    extractHtmlElementTag,
    extractElementInnerHtmlById,
    extractHtmlButtonsInContainer,
    extractDescribeExampleButtons,
    extractRowNames,
    findShowMoreButtons,
    bootApp,
    assertGlobalFunction,
    assertWasmMethod,
    assertFallbackMethod,
    assertDomIdInHtml,
    clickCspElement,
    runOfflineSearch,
    measureSearchLatencyMs,
    withTimezone,
    runInTimezoneSubprocess,
    loadRawWasmInstance,
    findTopMatch,
    searchStaples,
    searchStaplesByCuisine,
    listCuisines,
    fullStapleFoods,
    initialStapleFoods,
    parseNaturalMeal
};
