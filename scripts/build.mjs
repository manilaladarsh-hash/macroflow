#!/usr/bin/env node
// MacroFlow v3.0 Static Build Pipeline:
// 1. Compiles `crates/macroflow-core` (Rust) -> `pkg/macroflow_core.wasm`
// 2. Embeds the Wasm binary into `src/wasm-bytes.ts` for synchronous offline instantiation
// 3. Type-checks and compiles `src/**/*.ts` -> `dist/app.js` and `src/sw.ts` -> `sw.js`
// 4. Evaluates `APP_SHELL_HTML` from `dist/app.js` and pre-renders it into `index.html`

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { randomUUID } from 'node:crypto';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ts = require('typescript');

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = new Set(process.argv.slice(2));
const wasmOnly = args.has('--wasm-only');
const tsOnly = args.has('--ts-only');

const cargoHomeBin = path.join(process.env.USERPROFILE || process.env.HOME || '', '.cargo', 'bin');
const env = {
    ...process.env,
    PATH: cargoHomeBin ? `${cargoHomeBin}${path.delimiter}${process.env.PATH || ''}` : process.env.PATH
};

function evaluateAppShellHtml(appJsPath) {
    const code = fs.readFileSync(appJsPath, 'utf8');
    class StubElement {
        constructor() {
            this.value = '';
            this.innerText = '';
            this.textContent = '';
            this.innerHTML = '';
            this.style = {};
            this.children = [];
            this.disabled = false;
            this.classes = new Set(['hidden']);
            this.classList = {
                add: (...xs) => xs.forEach(x => this.classes.add(x)),
                remove: (...xs) => xs.forEach(x => this.classes.delete(x)),
                contains: x => this.classes.has(x),
                toggle: (x, force) => {
                    const next = force !== undefined ? Boolean(force) : !this.classes.has(x);
                    if (next) this.classes.add(x);
                    else this.classes.delete(x);
                    return next;
                }
            };
        }
        querySelector() { return new StubElement(); }
        querySelectorAll() { return []; }
        appendChild(child) { this.children.push(child); return child; }
        focus() {}
        remove() {}
        addEventListener() {}
        setAttribute() {}
        removeAttribute() {}
        getAttribute() { return null; }
        getBoundingClientRect() { return { width: 160, height: 160, left: 0, top: 0 }; }
        getContext() { return new Proxy({}, { get: () => () => {} }); }
    }

    const elements = new Map();
    const storage = new Map();
    const stubDoc = {
        documentElement: new StubElement(),
        body: new StubElement(),
        head: new StubElement(),
        getElementById(id) {
            if (!elements.has(id)) elements.set(id, new StubElement());
            return elements.get(id);
        },
        createElement: () => new StubElement(),
        querySelector: () => null,
        querySelectorAll: () => [],
        addEventListener() {}
    };

    const ctx = vm.createContext({
        Date,
        Math,
        JSON,
        Number,
        String,
        Boolean,
        Array,
        Object,
        Set,
        Map,
        RegExp,
        Error,
        TypeError,
        Promise,
        URL,
        WebAssembly,
        Uint8Array,
        TextEncoder,
        TextDecoder,
        console,
        document: stubDoc,
        window: {
            crypto: { randomUUID },
            devicePixelRatio: 1,
            addEventListener() {},
            matchMedia: () => ({ matches: false, addEventListener() {} })
        },
        navigator: { userAgent: 'NodeBuild', onLine: true },
        localStorage: {
            setItem: (k, v) => storage.set(k, String(v)),
            getItem: k => storage.get(k) ?? null,
            removeItem: k => storage.delete(k)
        },
        setTimeout() { return 0; },
        clearTimeout() {},
        setInterval() { return 0; },
        clearInterval() {}
    });

    vm.runInContext(code, ctx);
    const shellHtml = vm.runInContext('APP_SHELL_HTML', ctx);
    if (typeof shellHtml !== 'string' || !shellHtml.includes('id="tab-content-nutrition"')) {
        throw new Error('Failed to extract valid APP_SHELL_HTML from dist/app.js');
    }
    return shellHtml;
}

function injectPrerenderedShell(indexHtmlPath, shellHtml) {
    const html = fs.readFileSync(indexHtmlPath, 'utf8');
    const rootPattern = /<div id="mf-root" class="contents">[\s\S]*<\/div>(?=\s*<script src="dist\/app\.js"><\/script>)/;
    if (!rootPattern.test(html)) {
        throw new Error('Could not locate <div id="mf-root" class="contents">...</div> before <script src="dist/app.js"></script> in index.html');
    }
    const updated = html.replace(
        rootPattern,
        () => `<div id="mf-root" class="contents">${shellHtml}</div>`
    );

    const scripts = [...updated.matchAll(/<script(?:\s([^>]*))?>([\s\S]*?)<\/script>/g)];
    const lastAttr = scripts.at(-1)?.[1] || '';
    if (!/\bsrc=["']dist\/app\.js["']/.test(lastAttr)) {
        throw new Error('Build invariant violated: <script src="dist/app.js"></script> must be the final <script> tag in index.html');
    }

    fs.writeFileSync(indexHtmlPath, updated, 'utf8');
}

if (!tsOnly) {
    console.log('[1/4] Compiling Rust core engine (crates/macroflow-core -> wasm32-unknown-unknown)...');
    execSync(
        'cargo build --manifest-path crates/macroflow-core/Cargo.toml --target wasm32-unknown-unknown --release',
        { cwd: rootDir, env, stdio: 'inherit' }
    );

    const builtWasm = path.join(
        rootDir,
        'crates',
        'macroflow-core',
        'target',
        'wasm32-unknown-unknown',
        'release',
        'macroflow_core.wasm'
    );
    const pkgDir = path.join(rootDir, 'pkg');
    fs.mkdirSync(pkgDir, { recursive: true });
    const destWasm = path.join(pkgDir, 'macroflow_core.wasm');
    fs.copyFileSync(builtWasm, destWasm);
    console.log(`      Copied ${destWasm} (${fs.statSync(destWasm).size} bytes)`);
}

const wasmPath = path.join(rootDir, 'pkg', 'macroflow_core.wasm');
if (!fs.existsSync(wasmPath)) {
    throw new Error(`Missing ${wasmPath}. Run without --ts-only first.`);
}

console.log('[2/4] Generating src/wasm-bytes.ts from pkg/macroflow_core.wasm...');
const wasmBuf = fs.readFileSync(wasmPath);
const wasmBase64 = wasmBuf.toString('base64');

function compactFallbackFood(food) {
    if (!food || typeof food !== 'object') return food;
    const copy = { ...food };
    if (copy.micros && typeof copy.micros === 'object') {
        const sparse = {};
        for (const [k, v] of Object.entries(copy.micros)) {
            if (typeof v === 'number' && Number.isFinite(v) && v !== 0) {
                sparse[k] = v;
            }
        }
        copy.micros = sparse;
    }
    return copy;
}

function extractStaticTablesFromWasm(buffer) {
    const mod = new WebAssembly.Module(buffer);
    const inst = new WebAssembly.Instance(mod, {});
    const exp = inst.exports;
    const dec = new TextDecoder('utf-8');
    const readJson = (fn) => {
        fn();
        const ptr = exp.wasm_result_ptr();
        const len = exp.wasm_result_len();
        if (!ptr || !len) return null;
        return JSON.parse(dec.decode(new Uint8Array(exp.memory.buffer, ptr, len)));
    };
    const initialStaples = readJson(() => exp.wasm_initial_staple_foods()) || [];
    const fullStaplesRaw = readJson(() => exp.wasm_full_staple_foods()) || [];
    const initialCount = Array.isArray(initialStaples) ? initialStaples.length : 0;

    // Build-time invariant lock: initialStaples MUST be exact prefix of fullStaples (length 44)
    if (initialCount !== 44) {
        throw new Error(`Build invariant violated: expected 44 initial staples, got ${initialCount}`);
    }
    for (let i = 0; i < initialCount; i++) {
        if (fullStaplesRaw[i]?.name !== initialStaples[i]?.name) {
            throw new Error(
                `Build invariant violated: fullStaples[${i}] (${fullStaplesRaw[i]?.name}) !== initialStaples[${i}] (${initialStaples[i]?.name})`
            );
        }
    }

    return {
        micronutrients: readJson(() => exp.wasm_micronutrient_definitions()),
        upperLimits: readJson(() => exp.wasm_upper_limits()),
        rdaProfiles: readJson(() => exp.wasm_rda_profiles()),
        initialCount,
        fullStaples: fullStaplesRaw.map(compactFallbackFood)
    };
}

const fallbackTables = extractStaticTablesFromWasm(wasmBuf);
const fallbackJsonLiteral = JSON.stringify(fallbackTables)
    .replace(/\\/g, '\\\\')
    .replace(/`/g, '\\`')
    .replace(/\$\{/g, '\\${');
const wasmBytesTs = `// AUTO-GENERATED BY scripts/build.mjs — DO NOT EDIT MANUALLY
// Contains the compiled Rust WebAssembly module (pkg/macroflow_core.wasm) and static fallback tables for strict-CSP preview sandboxes.
const MACROFLOW_WASM_BASE64: string = "${wasmBase64}";
const MACROFLOW_FALLBACK_DATA: {
    micronutrients: MicronutrientDefinition[];
    upperLimits: Record<string, number>;
    rdaProfiles: Record<string, Record<string, number>>;
    initialCount: number;
    fullStaples: FoodItem[];
} = JSON.parse(\`${fallbackJsonLiteral}\`);
`;
fs.mkdirSync(path.join(rootDir, 'src'), { recursive: true });
fs.writeFileSync(path.join(rootDir, 'src', 'wasm-bytes.ts'), wasmBytesTs, 'utf8');

function compactBuiltJs(code) {
    const sf = ts.createSourceFile('app.js', code, ts.ScriptTarget.ES2022, false, ts.ScriptKind.JS);
    const literals = [];
    function visit(node) {
        if (
            ts.isStringLiteral(node) ||
            ts.isNoSubstitutionTemplateLiteral(node) ||
            ts.isTemplateHead(node) ||
            ts.isTemplateMiddle(node) ||
            ts.isTemplateTail(node) ||
            ts.isRegularExpressionLiteral(node)
        ) {
            literals.push([node.getStart(sf), node.getEnd()]);
        }
        ts.forEachChild(node, visit);
    }
    visit(sf);
    literals.sort((a, b) => a[0] - b[0]);

    const compactChunk = (chunk, isStart) => {
        let out = chunk
            .replace(/\/\*[\s\S]*?\*\//g, m => (m.includes('\n') ? '\n' : ' '))
            .replace(/\/\/[^\n]*/g, '')
            .replace(/[ \t]+\n/g, '\n')
            .replace(/\n[ \t]+/g, '\n')
            .replace(/\n{2,}/g, '\n')
            .replace(/[ \t]{2,}/g, ' ');
        if (isStart) out = out.replace(/^[ \t]+/, '');
        return out;
    };

    const parts = [];
    let pos = 0;
    for (const [start, end] of literals) {
        if (start > pos) {
            parts.push(compactChunk(code.slice(pos, start), pos === 0));
        }
        if (end > pos) {
            const litStart = Math.max(start, pos);
            parts.push(code.slice(litStart, end));
            pos = end;
        }
    }
    if (pos < code.length) {
        parts.push(compactChunk(code.slice(pos), pos === 0));
    }
    const compacted = parts.join('').trim() + '\n';
    const check = ts.createSourceFile('app.min.js', compacted, ts.ScriptTarget.ES2022, false, ts.ScriptKind.JS);
    if (Array.isArray(check.parseDiagnostics) && check.parseDiagnostics.length > 0) {
        throw new Error(`Compacted dist/app.js failed JS syntax check (${check.parseDiagnostics.length} diagnostics)`);
    }
    return compacted;
}

if (!wasmOnly) {
    console.log('[3/4] Compiling TypeScript (src/**/*.ts -> dist/app.js, src/sw.ts -> sw.js)...');
    const tscBin = path.join(rootDir, 'node_modules', 'typescript', 'bin', 'tsc');
    execSync(`node "${tscBin}" -p tsconfig.json`, { cwd: rootDir, env, stdio: 'inherit' });
    execSync(`node "${tscBin}" -p tsconfig.sw.json`, { cwd: rootDir, env, stdio: 'inherit' });

    const appJsPath = path.join(rootDir, 'dist', 'app.js');
    const rawJs = fs.readFileSync(appJsPath, 'utf8');
    const compactedJs = compactBuiltJs(rawJs);
    fs.writeFileSync(appJsPath, compactedJs, 'utf8');
    console.log(
        `      Compacted dist/app.js (${Buffer.byteLength(rawJs, 'utf8')} -> ${Buffer.byteLength(compactedJs, 'utf8')} bytes)`
    );

    console.log('[4/4] Pre-rendering APP_SHELL_HTML into index.html (#mf-root)...');
    const indexHtmlPath = path.join(rootDir, 'index.html');
    const shellHtml = evaluateAppShellHtml(appJsPath);
    injectPrerenderedShell(indexHtmlPath, shellHtml);
    console.log(`      Injected ${Buffer.byteLength(shellHtml, 'utf8')} bytes into index.html`);
    console.log('Build complete!');
}
