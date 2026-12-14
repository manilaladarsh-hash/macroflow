const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { app } = require('./harness.cjs');

test('log sheet (+ button) provides dynamic Back label, scroll reset, and reliable close paths', () => {
    const a = app();
    const scrollBody = a.document.getElementById('log-sheet-scroll-body');
    scrollBody.scrollTop = 240;

    // 1. From Today tab -> Back to Today
    a.run(`appState.activeTab = 'nutrition'; openLogSheet();`);
    assert.equal(a.run(`isOverlayOpen('modal-log')`), true);
    assert.equal(a.document.getElementById('log-sheet-back-label').innerText, 'Back to Today');
    assert.equal(scrollBody.scrollTop, 0, 'openLogSheet must reset scroll position to top');

    // Close via closeTopOverlay()
    assert.equal(a.run('closeTopOverlay()'), true);
    assert.equal(a.run(`isOverlayOpen('modal-log')`), false);
    assert.equal(a.run('overlayStack.length'), 0);

    // 2. From Progress tab -> Back to Progress; close via Android hardware Back
    a.run(`appState.activeTab = 'progress'; openLogSheet();`);
    assert.equal(a.document.getElementById('log-sheet-back-label').innerText, 'Back to Progress');
    assert.equal(a.run('handleAndroidBackNavigation()'), 'closed-overlay');
    assert.equal(a.run(`isOverlayOpen('modal-log')`), false);

    // 3. From Nutrition tab -> Back to Nutrition; close via Strict-CSP handler dispatch
    a.run(`appState.activeTab = 'dashboard'; openLogSheet();`);
    assert.equal(a.document.getElementById('log-sheet-back-label').innerText, 'Back to Nutrition');
    a.run(`runCspSafeHandler('closeLogSheet()', {}, document.getElementById('log-sheet-close-footer'))`);
    assert.equal(a.run(`isOverlayOpen('modal-log')`), false);

    // 4. Stacked action (Log -> Search) leaves Search cleanly closeable via closeTopOverlay()
    a.run(`openLogSheet(); logSheetAction('search');`);
    assert.equal(a.run(`isOverlayOpen('modal-log')`), false);
    assert.equal(a.run(`isOverlayOpen('modal-food-search')`), true);
    assert.equal(a.run('closeTopOverlay()'), true);
    assert.equal(a.run(`isOverlayOpen('modal-food-search')`), false);
});

test('index.html & CSS ship pinned top Back/Close pills, pinned bottom Back bar, and grabber target on #modal-log', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    const css = fs.readFileSync(path.join(__dirname, '..', 'styles', 'app.css'), 'utf8');

    const logStart = html.indexOf('id="modal-log"');
    const logEnd = html.indexOf('id="modal-food-search"');
    assert.ok(logStart > 0 && logEnd > logStart);
    const logHtml = html.slice(logStart, logEnd);

    assert.match(logHtml, /class="sheet sheet-flex log-sheet"/);
    assert.match(logHtml, /class="grabber-hit"[^>]*onclick="closeLogSheet\(\)"/);
    assert.match(logHtml, /id="log-sheet-back-btn"[^>]*onclick="closeLogSheet\(\)"/);
    assert.match(logHtml, /id="log-sheet-close-btn"[^>]*onclick="closeLogSheet\(\)"/);
    assert.match(logHtml, /id="log-sheet-scroll-body"/);
    assert.match(logHtml, /id="log-sheet-close-footer"[^>]*onclick="closeLogSheet\(\)"/);

    assert.match(css, /\.sheet\.log-sheet\s*\{[\s\S]*max-height:/);
    assert.match(css, /\.sheet-head \.icon-btn\[aria-label="Close"\]/);
    assert.match(css, /html:not\(\.is-native-app\)\s+#modal-log \.sheet\.log-sheet\s*\{[\s\S]*max-height:\s*calc\(100%\s*-\s*68px\)\s*!important;/);
});
