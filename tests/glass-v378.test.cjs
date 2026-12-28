'use strict';
// v3.78.0: Unified Liquid Glass. One glass language across cards, pills and floating chrome.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const css = fs.readFileSync(path.resolve(__dirname, '..', 'styles/app.css'), 'utf8');
const idx = css.indexOf('v3.78.0: UNIFIED LIQUID GLASS');
const end = css.indexOf('v3.79.0: PURE BLACK LIQUID GLASS');
const v378 = idx > 0 ? css.slice(idx, end > idx ? end : undefined) : '';

test('v3.78 block exists and adds no new blur, fixed layers or dashed lines', () => {
    assert.ok(v378.length > 2000, 'v3.78 glass block present');
    assert.doesNotMatch(v378, /backdrop-filter|position:\s*fixed|dashed/);
});

test('v3.78 defines glass tokens for light, dark and system dark', () => {
    for (const tok of ['--g-card-fill', '--g-card-edge', '--g-card-shadow', '--g-card-quiet-fill', '--g-tile-rim']) {
        const n = (v378.match(new RegExp(tok.replace(/-/g, '\\-') + ':', 'g')) || []).length;
        assert.equal(n, 3, `${tok} defined for light, dark and prefers-color-scheme dark`);
    }
    assert.match(v378, /@media \(prefers-color-scheme: dark\)\s*\{\s*:root:not\(\[data-theme="light"\]\)/);
    // Retunes the shared legacy tokens instead of deleting them
    for (const tok of ['--lg-dock-bg', '--lg-dock-border', '--lg-dock-shadow', '--lg-topbar-bg', '--lg-toast-bg', '--lg-btn-glass-bg', '--lg-btn-glass-border', '--lg-btn-glass-shadow', '--lg-btn-mint-bg']) {
        assert.match(v378, new RegExp(tok.replace(/-/g, '\\-') + ':'), `${tok} retuned`);
    }
    // Light glass pill is neutral (no lavender cast from the older token)
    assert.doesNotMatch(v378, /244, 242, 250/);
});

test('v3.78 cards use a gradient glass edge and stay opaque', () => {
    assert.match(v378, /#tab-content-nutrition \.meal\.has-entries,[\s\S]*?background: var\(--g-card-fill\) padding-box, var\(--g-card-edge\) border-box !important;\s*border: 1px solid transparent !important;/);
    assert.match(v378, /#tab-content-nutrition \.hero-main \{[\s\S]*?var\(--g-hero-shadow\)/);
    // Card fills are solid gradients (readability + opaque scroll surfaces)
    const fills = v378.match(/--g-card-fill: linear-gradient\(180deg, (#[0-9A-F]{6}) 0%, (#[0-9A-F]{6}) 100%\)/g) || [];
    assert.equal(fills.length, 3);
    // Empty meals stay quiet and keep solid hairlines
    assert.match(v378, /\.meal\.is-empty \{[\s\S]*?border-style: solid !important;[\s\S]*?box-shadow: none !important;/);
});

test('v3.78 shares one glass pill, one mint pill and one chrome style', () => {
    assert.match(v378, /\.today-search \.log-scan,[\s\S]*?\.topbar-streak \{[\s\S]*?background: var\(--lg-btn-glass-bg\) !important;/);
    assert.match(v378, /\.ql-meal,[\s\S]*?#hero-left-pill \{[\s\S]*?background: var\(--lg-btn-mint-bg\) !important;/);
    assert.match(v378, /#bottom-nav-inner \{[\s\S]*?border: 1px solid var\(--lg-dock-border\) !important;/);
    assert.match(v378, /#progress-subtab-bar,[\s\S]*?#settings-section-bar \{[\s\S]*?background: var\(--lg-dock-bg\) !important;/);
    assert.match(v378, /#toast-container \.toast \{[\s\S]*?var\(--lg-toast-shadow\)/);
});

test('v3.78 keeps floating chrome readable and honours Reduce transparency', () => {
    const alpha = (re) => parseFloat((v378.match(re) || [])[1]);
    assert.ok(alpha(/--lg-dock-bg: rgba\(255, 255, 255, ([\d.]+)\)/) >= 0.7, 'light dock stays readable');
    assert.ok(alpha(/--lg-dock-bg: rgba\(30, 34, 43, ([\d.]+)\)/) >= 0.65, 'dark dock stays readable');
    assert.ok(alpha(/--lg-topbar-bg: rgba\(242, 244, 247, ([\d.]+)\)/) >= 0.78, 'light top bar stays readable');
    assert.match(v378, /@media \(prefers-reduced-transparency: reduce\)[\s\S]*?--lg-dock-bg: #FFFFFF;[\s\S]*?--lg-dock-bg: #1A1E27;/);
});

test('v3.78 leaves the FAB crystal refraction and earlier contracts intact', () => {
    assert.match(css, /backdrop-filter:\s*saturate\(240%\)\s*blur\(18px\)/);
    assert.match(css, /--ios-card-bg:\s*#FFFFFF/);
    assert.match(css, /--ios-card-bg:\s*#131820/);
});
