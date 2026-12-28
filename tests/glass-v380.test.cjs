'use strict';
// v3.80.0: Clear Liquid Glass on Black. Dark mode swaps the graphite greys for see-through glass.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const css = fs.readFileSync(path.resolve(__dirname, '..', 'styles/app.css'), 'utf8');
const idx = css.indexOf('v3.80.0: CLEAR LIQUID GLASS ON BLACK');
const v380 = idx > 0 ? css.slice(idx) : '';
const darkBlock = (v380.match(/:root\[data-theme="dark"\]\s*\{([\s\S]*?)\n\}/) || [])[1] || '';
const sysDarkBlock = (v380.match(/@media \(prefers-color-scheme: dark\)\s*\{\s*:root:not\(\[data-theme="light"\]\)\s*\{([\s\S]*?)\n    \}/) || [])[1] || '';
const tok = (name) => (darkBlock.match(new RegExp(name.replace(/-/g, '\\-') + ':([^;]+);')) || [])[1] || '';

test('v3.80 block exists and adds no new blur, fixed layers or dashed lines', () => {
    assert.ok(v380.length > 3000, 'v3.80 block present');
    assert.doesNotMatch(v380, /backdrop-filter|position:\s*fixed|dashed/);
});

test('dark and system-dark token lists match exactly', () => {
    const list = (b) => (b.match(/--[a-z0-9-]+:/g) || []).sort().join(',');
    assert.ok(list(darkBlock).length > 300);
    assert.equal(list(darkBlock), list(sysDarkBlock));
});

test('cards are clear glass: only faint white-alpha fills, no grey solids', () => {
    const fill = tok('--g-card-fill');
    assert.doesNotMatch(fill, /#[0-9a-fA-F]{6}/, 'no solid grey in the card fill');
    const alphas = [...fill.matchAll(/rgba\(255, 255, 255, ([\d.]+)\)/g)].map(m => +m[1]);
    assert.ok(alphas.length >= 3 && Math.max(...alphas) <= 0.1, 'fill stays see-through');
    assert.match(tok('--g-card-edge'), /transparent, transparent/);
    for (const name of ['--lg-btn-glass-bg', '--lg-log-tile-bg', '--lg-log-group-bg']) {
        assert.doesNotMatch(tok(name), /#[0-9a-fA-F]{6}/, `${name} is glass, not grey`);
    }
});

test('edges stay visible: bright top rim, bottom catch-light, 1px ring and inner glow', () => {
    const sh = tok('--g-card-shadow');
    assert.match(sh, /inset 0 1px 0 rgba\(255, 255, 255, 0\.2\d\)/);
    assert.match(sh, /inset 0 -1px 0 rgba\(255, 255, 255, 0\.0\d\)/);
    assert.match(sh, /inset 0 0 0 1px rgba\(255, 255, 255, 0\.1\d?\)/);
    assert.match(sh, /inset 0 0 2\dpx rgba\(255, 255, 255/);
    assert.match(tok('--lg-btn-glass-shadow'), /inset 0 1px 0 rgba\(255, 255, 255, 0\.3/);
});

test('base surfaces are near-black, not mid grey; ios-card-bg stays a solid colour', () => {
    for (const name of ['--surface', '--b-card', '--ios-card-bg']) {
        const hex = (tok(name).match(/#([0-9a-fA-F]{6})/) || [])[1];
        assert.ok(hex, `${name} solid`);
        assert.ok(parseInt(hex.slice(0, 2), 16) <= 0x10, `${name} near-black`);
    }
    assert.match(tok('--lg-sheet-bg'), /#0C0C0E 0%, #050506 100%/);
});

test('form fields in sheets are glass wells and reduce transparency gives solid fills', () => {
    assert.match(v380, /\.overlay input:not\(\[type="checkbox"\]\)[\s\S]*?background: rgba\(255, 255, 255, 0\.035\) !important/);
    assert.match(v380, /prefers-reduced-transparency: reduce[\s\S]*--g-card-fill: linear-gradient\(#0E0E10, #0E0E10\)/);
});
