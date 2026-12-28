'use strict';
// v3.79.0: Pure Black Liquid Glass. True OLED black dark mode with liquid glass surfaces.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const css = read('styles/app.css');
const idx = css.indexOf('v3.79.0: PURE BLACK LIQUID GLASS');
const v379 = idx > 0 ? css.slice(idx) : '';
const darkBlock = (v379.match(/:root\[data-theme="dark"\]\s*\{([\s\S]*?)\n\}/) || [])[1] || '';
const sysDarkBlock = (v379.match(/@media \(prefers-color-scheme: dark\)\s*\{\s*:root:not\(\[data-theme="light"\]\)\s*\{([\s\S]*?)\n    \}/) || [])[1] || '';

test('v3.79 block exists and adds no new blur, fixed layers or dashed lines', () => {
    assert.ok(v379.length > 3000, 'v3.79 block present');
    assert.doesNotMatch(v379, /backdrop-filter|position:\s*fixed|dashed/);
});

test('dark canvas and base surfaces are pure black / neutral graphite', () => {
    for (const block of [darkBlock, sysDarkBlock]) {
        assert.match(block, /--bg:\s*#000000/);
        assert.match(block, /--lg-ambient-canvas:\s*linear-gradient\(180deg, #000000 0%, #000000 100%\)/);
        assert.match(block, /--ios-card-bg:\s*#121214/);
        assert.match(block, /--surface:\s*#121214/);
    }
});

test('dark and system-dark token lists match exactly', () => {
    const toks = (b) => (b.match(/--[a-z0-9-]+:/g) || []).sort().join(',');
    assert.ok(toks(darkBlock).length > 200);
    assert.equal(toks(darkBlock), toks(sysDarkBlock));
});

test('no navy tints left in dark tokens', () => {
    for (const m of darkBlock.matchAll(/#([0-9a-fA-F]{6})\b/g)) {
        const [r, g, b] = [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16));
        if (Math.max(r, g, b) < 70) assert.ok(b - r < 5, `navy hex ${m[0]}`);
    }
    for (const m of darkBlock.matchAll(/rgba?\((\d+),\s*(\d+),\s*(\d+)/g)) {
        const [r, g, b] = m.slice(1).map(Number);
        if (Math.max(r, g, b) < 70) assert.ok(b - r < 5, `navy rgba ${m[0]}`);
    }
    // Sheets drop the coloured glows
    assert.doesNotMatch(darkBlock.match(/--lg-log-sheet-bg:[^;]+;/)[0], /16, 185, 129|56, 189, 248/);
});

test('cards keep a specular rim: bright top and a bottom catch-light', () => {
    const edge = darkBlock.match(/--g-card-edge:([^;]+);/)[1];
    const alphas = [...edge.matchAll(/rgba\(255, 255, 255, ([\d.]+)\)/g)].map(m => +m[1]);
    assert.ok(alphas[0] > alphas[1] && alphas[alphas.length - 1] > alphas[alphas.length - 2]);
    assert.match(darkBlock, /--g-card-fill:\s*linear-gradient\(180deg, #161618 0%, #0E0E10 100%\)/, 'cards stay opaque');
});

test('active segmented pills use clear glass instead of navy', () => {
    assert.match(v379, /\.seg button\.is-active[\s\S]*?background: var\(--lg-btn-glass-bg\) !important/);
});

test('reduce transparency gives solid black chrome', () => {
    assert.match(v379, /prefers-reduced-transparency: reduce[\s\S]*--lg-topbar-bg: #000000/);
});

test('system bars, theme-color and splash are pure black in dark mode', () => {
    assert.match(read('src/state/store.ts'), /resolved === 'dark' \? '#000000'/);
    assert.match(read('src/features/android-native.ts'), /resolvedTheme === 'dark' \? '#000000'/);
    assert.match(read('index.html'), /theme-color" content="#000000" media="\(prefers-color-scheme: dark\)"/);
    assert.match(read('android/app/src/main/res/values-night/styles.xml'), /windowSplashScreenBackground">#000000</);
});
