const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { app } = require('./harness.cjs');

const root = path.join(__dirname, '..');
const shellSrc = fs.readFileSync(path.join(root, 'src/ui/shell.ts'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles/app.css'), 'utf8');

test('v3.3 Simple mobile mode: More tools disclosure markup keeps advanced feature IDs reachable', () => {
    for (const id of ['more-tools', 'more-tools-btn', 'more-tools-panel', 'more-tools-daytype-slot',
        'more-voice-btn', 'more-recipes-btn', 'more-routine-btn', 'more-plan-btn', 'more-groceries-btn', 'more-health-btn']) {
        assert.ok(shellSrc.includes(`id="${id}"`), `missing #${id}`);
    }
    // Advanced v3.2 features still exist in the DOM (only hidden on phones until More tools is opened)
    for (const id of ['day-type-refeed', 'caffeine-section', 'nlp-voice-btn', 'weekly-bank-section', 'today-coaching-card']) {
        assert.ok(shellSrc.includes(`id="${id}"`), `advanced #${id} must stay in the shell`);
    }
});

test('v3.3 Simple mobile mode: phone CSS hides advanced cards until body.mf-more-open and frames 390x844 on wider screens', () => {
    const block = css.slice(css.indexOf('v3.3 SIMPLE MOBILE MODE'));
    assert.ok(block.length > 0, 'simple mobile CSS block present');
    assert.match(block, /width:\s*390px/);
    assert.match(block, /844px/);
    for (const sel of ['#caffeine-section', '#weekly-bank-section', '#today-coaching-card', '#micros-section']) {
        assert.ok(block.includes(`body:not(.mf-more-open) #tab-content-nutrition ${sel}`), `${sel} hidden by default on phones`);
    }
    assert.ok(block.includes('#mb-diary { display: none !important; }'), 'bottom nav trimmed to 4 tabs + centre plus');
});

test('v3.3 Simple mobile mode: toggleMoreTools persists the open state', () => {
    const a = app('2026-12-04T12:00:00Z');
    assert.equal(typeof a.run('typeof toggleMoreTools'), 'string');
    assert.equal(a.run('typeof toggleMoreTools'), 'function');
    a.run('toggleMoreTools()');
    assert.equal(a.run("localStorage.getItem('mf_more_tools_open')"), '1');
    a.run('toggleMoreTools()');
    assert.equal(a.run("localStorage.getItem('mf_more_tools_open')"), '0');
});
