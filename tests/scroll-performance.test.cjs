const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { app } = require('./harness.cjs');

const ROOT = path.join(__dirname, '..');

test('v3.59.0 shell touch-scroll contract: zero permanent non-passive touchmove listeners, rAF scroll sync, touch tooltip guard', () => {
    const shellSrc = fs.readFileSync(path.join(ROOT, 'src', 'ui', 'shell.ts'), 'utf8');

    // Non-passive touchmove MUST only be attached dynamically inside attachTouchMove during active sheet drag
    const nonPassiveMatches = shellSrc.match(/addEventListener\(\s*'touchmove'[\s\S]{0,140}passive:\s*false/g) || [];
    assert.equal(nonPassiveMatches.length, 1, 'Only dynamic onSheetTouchMove should register non-passive touchmove');
    assert.match(shellSrc, /const attachTouchMove = \(\): void => \{[\s\S]*document\.addEventListener\('touchmove', onSheetTouchMove, \{ passive: false \}\)/);
    assert.match(shellSrc, /const detachTouchMove = \(\): void => \{[\s\S]*document\.removeEventListener\('touchmove', onSheetTouchMove\)/);

    // Chart tooltips must not walk DOM .closest() on touch pointermove
    assert.match(shellSrc, /if \(e && e\.pointerType === 'touch'\) return;/);

    // Topbar scroll listener must coalesce via requestAnimationFrame
    assert.match(shellSrc, /function installCompactTopbarOnScroll\(\): void \{[\s\S]*requestAnimationFrame\(sync\)/);
});

test('v3.59.0 fullscreen overlay suspension toggles body.has-fullscreen-overlay cleanly on open & close', () => {
    const a = app();
    a.run(`
        const modal = document.getElementById('modal-settings');
        modal.classList.add('screen', 'hidden');
        const logModal = document.getElementById('modal-log');
        logModal.classList.add('overlay', 'hidden');
    `);

    // Bottom sheet overlay should NOT suspend background workspace
    a.run(`showOverlay('modal-log', { focus: false });`);
    assert.equal(a.run(`document.body.classList.contains('has-overlay')`), true);
    assert.equal(a.run(`document.body.classList.contains('has-fullscreen-overlay')`), false);

    // Fullscreen .screen modal MUST suspend background workspace
    a.run(`showOverlay('modal-settings', { focus: false });`);
    assert.equal(a.run(`document.body.classList.contains('has-fullscreen-overlay')`), true);

    // Closing fullscreen modal restores background cleanly
    a.run(`hideOverlay('modal-settings');`);
    assert.equal(a.run(`document.body.classList.contains('has-fullscreen-overlay')`), false);
    assert.equal(a.run(`document.body.classList.contains('has-overlay')`), true);

    a.run(`hideOverlay('modal-log');`);
    assert.equal(a.run(`document.body.classList.contains('has-overlay')`), false);
});

test('v3.59.0 openLogSheet renders recent items exactly once (no duplicate DOM rebuild)', () => {
    const a = app();
    const calls = a.run(`
        appState.onboarded = true;
        let count = 0;
        const orig = renderLogSheetRecent;
        renderLogSheetRecent = function () {
            count++;
            return orig.apply(this, arguments);
        };
        try {
            openLogSheet();
        } finally {
            renderLogSheetRecent = orig;
        }
        count;
    `);
    assert.equal(calls, 1, 'openLogSheet() must invoke renderLogSheetRecent() exactly once');
});

test('v3.59.0 Food Search uses DocumentFragment batching and staggered scroll-aware archive preloading', () => {
    const searchSrc = fs.readFileSync(path.join(ROOT, 'src', 'features', 'search-ai.ts'), 'utf8');
    const usdaSrc = fs.readFileSync(path.join(ROOT, 'src', 'features', 'usda-offline.ts'), 'utf8');
    const worldSrc = fs.readFileSync(path.join(ROOT, 'src', 'features', 'world-offline.ts'), 'utf8');

    assert.match(searchSrc, /createDocumentFragment\(\)/, 'Search list rendering must batch appends via DocumentFragment');
    assert.match(searchSrc, /function scheduleFoodSearchArchivePreload\(\)/, 'Food Search open must stagger background archive preloads');
    assert.match(searchSrc, /function cancelFoodSearchArchivePreload\(\)/, 'Closing Food Search must cancel pending preload timers');
    assert.match(usdaSrc, /function runSerializedArchiveParse<T>/, 'USDA archive hydration must serialize with browser frame yields');
    assert.match(worldSrc, /runSerializedArchiveParse/, 'World/Barcode archives must serialize with browser frame yields');
});

test('v3.59.0 Liquid Glass controls dirty-check layout, cancel touch spotlight on scroll, and scope MutationObserver', () => {
    const settingsSrc = fs.readFileSync(path.join(ROOT, 'src', 'features', 'settings-app.ts'), 'utf8');

    assert.match(settingsSrc, /function setNavGlassScale\(/, 'Nav glass pill burst/settle timers must only mutate transform scale');
    assert.match(settingsSrc, /function setLgSegPillScale\(/, 'Seg glass pill burst/settle timers must only mutate transform scale');
    assert.match(settingsSrc, /function syncSegsInContainer\(/, 'Revealed containers must sync only their own segmented controls');
    assert.match(settingsSrc, /pressIsTouch[\s\S]*Math\.abs\(pe\.clientY - pressStartY\) > 7/, 'Touch press spotlight must cancel immediately on vertical scroll');
    assert.match(settingsSrc, /cl\.contains\('topbar'\) \|\| cl\.contains\('nav-glass-pill'\) \|\| cl\.contains\('lg-seg-pill'\)/, 'MutationObserver must fast-skip scroll/pill class churn');
});

test('v3.59.0 CSS GPU compositor budget locks: zero leaking chip blurs, zero nested resting blurs, zero repeating alpha masks/SVG filters, reflow-free topbar, content-visibility', () => {
    const css = fs.readFileSync(path.join(ROOT, 'styles', 'app.css'), 'utf8');

    assert.match(css, /v3\.59\.0: Ultra-Smooth 60\/120FPS Scroll & GPU Compositor Engine/);
    assert.match(css, /html body #modal-food-search \.filter-chip[\s\S]*backdrop-filter:\s*none\s*!important/);
    assert.match(css, /html body #tab-content-nutrition \.meal \.entry-steppers[\s\S]*backdrop-filter:\s*none\s*!important/);
    assert.match(css, /html body #nav-glass-pill:not\(\.is-gliding\):not\(\.is-scrubbing\)[\s\S]*backdrop-filter:\s*none\s*!important/);
    assert.match(css, /body\.has-fullscreen-overlay \.app-workspace[\s\S]*visibility:\s*hidden\s*!important/);
    assert.match(css, /html\.is-native-app body #bottom-nav-inner[\s\S]*blur\(10px\)/);
    assert.match(css, /\.filter-chip::before[\s\S]*mask:\s*none\s*!important/);
    assert.match(css, /#tab-content-progress \.prog-icon svg[\s\S]*filter:\s*none\s*!important/);
    assert.match(css, /html body \.topbar \{[\s\S]*contain:\s*layout style/);
    assert.match(css, /#tab-content-dashboard \.card \{[\s\S]*contain:\s*layout style paint/);
    assert.match(css, /#tab-content-progress \.card \{[\s\S]*contain:\s*layout style paint/);
    assert.match(css, /#modal-settings \.settings-section \{[\s\S]*contain:\s*layout style/);
    assert.match(css, /#search-results-container \.result,[\s\S]*contain:\s*layout style/);
});
