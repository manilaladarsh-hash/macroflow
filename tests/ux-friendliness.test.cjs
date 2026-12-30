const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { app } = require('./harness.cjs');

test('v3.21 UX: Micronutrient Completeness defaults to top 6 hairline rows, filters by status pill, and expands to all 25+', () => {
    const a = app();
    a.run('loadSampleWeekDemo(); switchTab("dashboard");');

    const barsEl = a.document.getElementById('micro-bars-grid');
    const toggleBtn = a.document.getElementById('micro-bars-toggle');
    assert.ok(barsEl, '#micro-bars-grid missing');
    assert.ok(toggleBtn, '#micro-bars-toggle missing');
    assert.equal(toggleBtn.classList.contains('hidden'), false, 'Expand button should be visible when >6 nutrients');

    const initialCount = (barsEl.innerHTML.match(/class="micro-bar-cell/g) || []).length;
    assert.equal(initialCount, 6, `Expected 6 collapsed micronutrient rows, got ${initialCount}`);

    // Filter to low (<70%) nutrients
    a.run('toggleMicroBarsFilter("low")');
    const lowCount = (barsEl.innerHTML.match(/class="micro-bar-cell/g) || []).length;
    assert.ok(lowCount >= 1 && lowCount < 25, `Expected filtered low rows, got ${lowCount}`);
    assert.equal(a.document.getElementById('micro-filter-low').classList.contains('is-selected'), true);

    // Toggle filter off and expand to all nutrients
    a.run('toggleMicroBarsFilter("low"); toggleMicroBarsExpanded();');
    const expandedCount = (barsEl.innerHTML.match(/class="micro-bar-cell/g) || []).length;
    assert.ok(expandedCount >= 20, `Expected >=20 expanded micronutrient rows, got ${expandedCount}`);
    assert.equal(toggleBtn.classList.contains('is-expanded'), true);

    // Collapse back to top 6
    a.run('toggleMicroBarsExpanded()');
    const collapsedAgain = (barsEl.innerHTML.match(/class="micro-bar-cell/g) || []).length;
    assert.equal(collapsedAgain, 6);
    assert.equal(toggleBtn.classList.contains('is-expanded'), false);
});

test('v3.21 UX: Gap Advisor starts at top 3 nutrient gaps with sleek 2-line food rows and expands cleanly', () => {
    const a = app();
    a.run('loadSampleWeekDemo(); switchTab("dashboard");');

    const gapsEl = a.document.getElementById('micro-gaps-list');
    assert.ok(gapsEl, '#micro-gaps-list missing');
    const initialRows = gapsEl.children.length;
    assert.ok(initialRows >= 1 && initialRows <= 3, `Expected 1..3 collapsed gap rows, got ${initialRows}`);
    const renderedMarkup = gapsEl.children.map(c => c.innerHTML || '').join('\n');
    assert.match(renderedMarkup, /gap-food-copy/);
    assert.match(renderedMarkup, /gap-food-cta/);

    // Expand if more than 3 gaps exist
    const toggleBtn = a.document.getElementById('micro-gaps-toggle');
    if (toggleBtn && !toggleBtn.classList.contains('hidden')) {
        gapsEl.children.length = 0;
        a.run('toggleMicroGapsExpanded()');
        assert.ok(gapsEl.children.length > 3, `Expanded gap advisor should show >3 gaps, got ${gapsEl.children.length}`);
        assert.equal(toggleBtn.classList.contains('is-expanded'), true);
        gapsEl.children.length = 0;
        a.run('toggleMicroGapsExpanded()');
        assert.equal(gapsEl.children.length, 3);
        assert.equal(toggleBtn.classList.contains('is-expanded'), false);
    }
});

test('v3.21 UX: Nutrition quick-jump strip has all 4 pills and scrolls smoothly to clicked section', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    const jumpBlock = html.match(/<div class="nutrition-jump-strip" id="nutrition-jump-strip"[\s\S]*?<\/div>/);
    assert.ok(jumpBlock, '#nutrition-jump-strip missing from index.html');
    const pillCount = (jumpBlock[0].match(/class="nutrition-jump-pill/g) || []).length;
    assert.equal(pillCount, 4, `Expected 4 nutrition quick-jump pills, got ${pillCount}`);

    const a = app();
    let scrolled = false;
    a.document.getElementById('ins-micro-advisor-card').scrollIntoView = () => { scrolled = true; };
    a.run('switchTab("dashboard"); scrollToNutritionSection("ins-micro-advisor-card");');
    assert.equal(scrolled, true, 'scrollToNutritionSection should scroll target card into view');
});

test('v3.21 UX: Add Food search clear button toggles on typing/clearing and saved recipe renders 2-row layout', () => {
    const a = app();
    a.run('loadSampleWeekDemo(); openFoodSearchModal("lunch");');

    const input = a.document.getElementById('food-search-input');
    const clearBtn = a.document.getElementById('food-search-clear-btn');
    assert.ok(clearBtn, '#food-search-clear-btn missing');
    assert.equal(clearBtn.classList.contains('hidden'), true);

    const savedBox = a.document.getElementById('saved-meals-list');
    const savedMarkup = savedBox.children.map(c => c.innerHTML || '').join('\n');
    assert.match(savedMarkup, /result-recipe-top/);
    assert.match(savedMarkup, /result-recipe-foot/);

    input.value = 'chicken';
    a.run('onFoodSearchInput(document.getElementById("food-search-input"))');
    assert.equal(clearBtn.classList.contains('hidden'), false);

    a.run('clearFoodSearchInput()');
    assert.equal(input.value, '');
    assert.equal(clearBtn.classList.contains('hidden'), true);
});

test('v3.21 UX: Progress tape form toggles cleanly, Key Lifts placeholder follows kg/lbs, and Settings header has unambiguous Back + Save', () => {
    const a = app();
    a.run('loadSampleWeekDemo(); switchTab("progress");');

    const formEl = a.document.getElementById('meas-form-fields');
    assert.equal(formEl.classList.contains('hidden'), true, 'Tape measurement inputs start collapsed while Navy summary stays visible');
    a.run('toggleMeasurementsForm()');
    assert.equal(formEl.classList.contains('hidden'), false);
    a.run('toggleMeasurementsForm(false)');
    assert.equal(formEl.classList.contains('hidden'), true);

    // Key Lifts placeholder follows kg vs lbs
    a.run('appState.bodyProfile.unit = "kg"; renderLiftTracker();');
    assert.equal(a.document.getElementById('lift-weight-input').placeholder, '80');
    a.run('appState.bodyProfile.unit = "lbs"; renderLiftTracker();');
    assert.equal(a.document.getElementById('lift-weight-input').placeholder, '185');

    // Settings header has clean single Back + Done (no duplicate Cancel). v3.75.0: Profile auto-saves, so the
    // primary header button reads "Done" instead of "Save".
    const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    const settingsHeadMatch = html.match(/<div id="modal-settings"[\s\S]*?<div class="screen-head">([\s\S]*?)<\/div>/);
    assert.ok(settingsHeadMatch, 'Settings screen-head not found');
    const btnCount = (settingsHeadMatch[1].match(/<button\b/g) || []).length;
    assert.equal(btnCount, 2, `Expected 2 header buttons in Profile & Settings (Back + Done), got ${btnCount}`);
    assert.match(settingsHeadMatch[1], />Done</);

    // Top non-blocking toast contract in CSS
    const css = fs.readFileSync(path.join(__dirname, '..', 'styles', 'app.css'), 'utf8');
    assert.match(css, /v3\.21\.0 USER-FRIENDLINESS OVERHAUL[\s\S]*#toast-container\s*\{[\s\S]*top:\s*calc\(12px[\s\S]*bottom:\s*auto\s*!important;/);
});

test('v3.24.0 UI polish: native typography, solid tab bar with active pill, friendly hero/meal/water styling in Light & Dark', () => {
    const css = fs.readFileSync(path.join(__dirname, '..', 'styles', 'app.css'), 'utf8');
    const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    const i = css.indexOf('v3.24.0 BEAUTIFUL & FRIENDLY UI POLISH');
    assert.ok(i > 0, 'v3.24.0 polish block must exist');
    const end = css.indexOf('v3.25.0 BUBBLY RINGS REDESIGN');
    const block = css.slice(i, end > i ? end : undefined);

    // Polish layer must be last so it wins, and must never re-position the pinned shell
    assert.ok(i > css.indexOf('v3.5 TRUE MOBILE PHONE VIEWPORT ON LARGER WEB SCREENS'), 'polish block must come after the viewport blocks');
    assert.doesNotMatch(block, /position:\s*(fixed|absolute|relative)/, 'polish block must not change positioning');
    assert.doesNotMatch(block, /\.nav-fab\s*\{[^}]*(transform|left|bottom)\s*:/, 'polish block must not move the FAB');

    // Native system font replaces monospace labels
    assert.match(block, /:root\s*\{[\s\S]*--mono:\s*-apple-system/);
    assert.match(block, /\.stat-tiles \.tile \.k\s*\{[\s\S]*font-size:\s*11\.5px/);

    // Solid frosted tab bar + active pill indicator, themed for both dark selectors
    assert.match(block, /\.bottom-nav\s*\{[\s\S]*background:\s*var\(--v24-nav-solid\)\s*!important/);
    assert.match(block, /\.bottom-nav \.nav-btn\.is-active svg\s*\{[\s\S]*background:\s*var\(--v24-tint-brand\)/);
    assert.match(block, /html\[data-theme="dark"\]\s*\{[\s\S]*--v24-nav-solid/);
    assert.match(block, /@media \(prefers-color-scheme: dark\)\s*\{\s*html:not\(\[data-theme="light"\]\)\s*\{[\s\S]*--v24-nav-solid/);

    // Friendly hero "Left" capsule, green meal "+ Add", consistent water buttons
    assert.match(block, /#tab-content-nutrition \.hero-eq #eq-left\s*\{[\s\S]*background:\s*var\(--v24-tint-brand\)/);
    assert.match(block, /#tab-content-nutrition \.meal-plus\s*\{[\s\S]*background:\s*var\(--v24-tint-brand\)/);
    assert.match(block, /#water-section \.water-btn,\s*#modal-log \.log-water-quick \.chip\s*\{/);

    // Both date controls have accessible names even when the toolbar is compact.
    assert.match(html, /<select id="insights-range-seg" aria-label="Nutrition date range"/);
    assert.match(html, /<select id="progress-range-seg" aria-label="Progress date range"/);
    assert.doesNotMatch(html, /NUTRITION ANALYTICS/);
});

test('v3.25.0 Bubbly Rings redesign: pastel tokens in Light & Dark, hero capsule, macro bubbles, streak badge, friendly log sheet', () => {
    const css = fs.readFileSync(path.join(__dirname, '..', 'styles', 'app.css'), 'utf8');
    const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    const i = css.indexOf('v3.25.0 BUBBLY RINGS REDESIGN');
    assert.ok(i > css.indexOf('v3.24.0 BEAUTIFUL & FRIENDLY UI POLISH'), 'v3.25 block must come after the v3.24 polish');
    // Scope ends before the v3.76 gamification overlays (full-screen pop-up/confetti
    // layers outside the shell legitimately use position: fixed).
    const gameIdx = css.indexOf('v3.76.0: PLAYFUL GAMIFICATION');
    const block = gameIdx > i ? css.slice(i, gameIdx) : css.slice(i);

    // Soft lavender canvas + pastel tints, overridden for both dark selectors
    assert.match(block, /--bg:\s*#F4F2FA/);
    assert.match(block, /:root\[data-theme="dark"\]\s*\{[\s\S]*--b-mint:/);
    assert.match(block, /prefers-color-scheme:\s*dark[\s\S]*:root:not\(\[data-theme="light"\]\)[\s\S]*--b-pink:/);

    // Floating pill tab bar keeps the full-width pinned nav and its flexible grid
    assert.match(block, /\.bottom-nav \.inner\s*\{[\s\S]*border-radius:\s*30px/);
    assert.match(css, /\.bottom-nav \.inner[^{]*\{[^}]*minmax\(0, 1fr\)/);
    assert.doesNotMatch(block, /position:\s*fixed/, 'redesign must not detach the pinned shell');

    // Shell markup: streak badge, hero capsule, macro icons (Protein, Carbs, Fat, Fiber), clearer log labels
    assert.match(html, /id="topbar-streak"/);
    assert.match(html, /id="hero-left-pill"/);
    assert.equal((html.match(/class="hm-ico"/g) || []).length, 4);
    assert.match(block, /\.macro-meters \.hm\.fiber\s*\{[\s\S]*display:\s*flex/);
    assert.match(html, /aria-label="Scan barcode"/);
    assert.match(html, /aria-label="Close"/);

    // Behaviour: capsule shows what is left, streak badge appears once a streak exists
    const a = app();
    a.run('loadSampleWeekDemo(); switchTab("diary");');
    const pill = a.document.getElementById('hero-left-pill').innerText;
    assert.match(String(pill), /^[\d,]+ (left|over)$/, `unexpected capsule text: ${pill}`);
    const streak = a.document.getElementById('topbar-streak');
    const count = Number(a.document.getElementById('topbar-streak-count').innerText);
    assert.equal(streak.classList.contains('hidden'), !(count > 0));

    // Chosen mockups: B's Today (rings hero, brand line, week pills) + C's 'Add to Dinner' log sheet
    assert.match(html, /class="page-brand"[^>]*>MacroFlow</);
    assert.match(html, /Search 63,000\+ foods/);
    for (const k of ['act-scan', 'act-photo', 'act-describe', 'act-quick', 'act-custom', 'act-move']) {
        assert.match(html, new RegExp(`class="action act-[a-z]+ ${k}\\b`), `missing ${k} tile`);
    }
    assert.match(html, /Snap a photo/);
    assert.match(html, /Weight \/ Exercise/);
    assert.doesNotMatch(html, /id="hero-gauge"|id="fit-rings"/);
    a.run('openLogSheet(); setLogSheetMeal("dinner");');
    assert.equal(a.document.getElementById('log-title').innerText, 'Add to Dinner');
    const moveBox = a.document.getElementById('log-move-choices');
    a.run('toggleLogMoveChoices();');
    assert.equal(moveBox.classList.contains('hidden'), false, 'Weight / Exercise tile reveals both choices');
    a.run('openLogSheet();');
    assert.equal(moveBox.classList.contains('hidden'), true, 'choices collapse again on reopen');

    // Today mockup: logged meals collapse to compact cards and expand on tap; quick-add strips parentheticals
    assert.match(html, /id="meal-toggle-breakfast"/);
    assert.match(html, /id="copy-day-summary"/);
    const bf = a.document.getElementById('meal-breakfast');
    assert.equal(bf.classList.contains('is-open'), false);
    a.run('toggleMealCard("breakfast");');
    assert.equal(bf.classList.contains('is-open'), true, 'tapping logged meal opens its items');
    a.run('toggleMealCard("breakfast");');
    assert.equal(bf.classList.contains('is-open'), false, 'tapping again collapses it');
    assert.equal(a.run('shortFoodName("Greek Yogurt (Plain, 0% Fat)")'), 'Greek Yogurt');
});

test('v3.29.0 compact topbars & above-the-fold priority: week strip hidden on sub-tabs, charts prioritized on Nutrition & Progress', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    const css = fs.readFileSync(path.join(__dirname, '..', 'styles', 'app.css'), 'utf8');

    // Week calendar strip sits outside sticky <header class="topbar"> so scrolling down stays ultra-compact
    const headerClose = html.indexOf('</header>');
    const stripPos = html.indexOf('id="topbar-strip"');
    assert.ok(headerClose > 0 && stripPos > headerClose, '#topbar-strip must sit outside sticky </header>');
    assert.match(css, /\.topbar\.is-scrolled[\s\S]*body\[data-active-tab="dashboard"\] \.topbar/);

    // Nutrition puts Daily calories & Macro distribution ahead of Insights & Micronutrients
    assert.ok(
        html.indexOf('id="ins-calories-card"') < html.indexOf('id="nutrition-insights-card"'),
        'Daily calories chart should appear above Nutrition Insights'
    );
    assert.ok(
        html.indexOf('id="ins-macro-split-card"') < html.indexOf('id="ins-micro-advisor-card"'),
        'Macro distribution should appear above Micronutrients'
    );

    // Weight opens with its trend. Strength opens with the form, with records available below it.
    assert.ok(
        html.indexOf('id="weight-trend-card"') < html.indexOf('id="log-weight-card"'),
        'Weight trend chart should appear above Log weight form'
    );
    assert.ok(
        html.indexOf('id="lift-name-select"') < html.indexOf('id="lift-pr-grid"'),
        'Lift entry should be accessible before personal records'
    );
    const liftCard = html.slice(html.indexOf('id="lift-tracker-card"'), html.indexOf('id="strength-checkin-card"'));
    assert.match(liftCard, /<details class="report-fold">\s*<summary>Personal bests &amp; history[\s\S]*?id="lift-pr-grid"[\s\S]*?<\/details>/);

    // Switching tabs hides the week strip on Nutrition and Progress, and shows it on Today
    const a = app();
    a.run('switchTab("nutrition");');
    assert.equal(a.document.getElementById('topbar-strip').classList.contains('hidden'), false);
    assert.equal(a.document.getElementById('date-bar').classList.contains('hidden'), false);
    a.run('switchTab("dashboard");');
    assert.equal(a.document.getElementById('topbar-strip').classList.contains('hidden'), true);
    assert.equal(a.document.getElementById('date-bar').classList.contains('hidden'), true);
    a.run('switchTab("progress");');
    assert.equal(a.document.getElementById('topbar-strip').classList.contains('hidden'), true);
    assert.equal(a.document.getElementById('date-bar').classList.contains('hidden'), true);
    a.run('switchTab("nutrition");');
    assert.equal(a.document.getElementById('topbar-strip').classList.contains('hidden'), false);
});

test('Week-strip day rings render dual concentric Calorie + Protein rings with pill highlight in Light & Dark', () => {
    const css = fs.readFileSync(path.join(__dirname, '..', 'styles', 'app.css'), 'utf8');
    assert.match(css, /--day-ring-cal:/);
    assert.match(css, /--day-ring-pro:/);
    assert.match(css, /--day-ring-track:/);
    assert.match(css, /:root\[data-theme="dark"\][\s\S]*--day-ring-pro:/);
    assert.match(css, /\.week \.day \.day-ring \.prog-cal[\s\S]*stroke:\s*var\(--day-ring-cal\)/);
    assert.match(css, /\.week \.day \.day-ring \.prog-pro[\s\S]*stroke:\s*var\(--day-ring-pro\)/);

    const a = app();
    a.run('loadSampleWeekDemo();');
    const weekEl = a.document.getElementById('week-days');
    weekEl.children.length = 0;
    a.run('renderWeekStrip();');
    const kids = weekEl.children || [];
    assert.equal(kids.length, 7, 'week strip must render 7 days');
    const weekHtml = kids.map(c => c.innerHTML).join('\n');
    assert.match(weekHtml, /viewBox="0 0 44 44"/);
    assert.match(weekHtml, /class="track track-outer"/);
    assert.match(weekHtml, /class="prog prog-cal[^"]*"[^>]*opacity:1/);
    assert.match(weekHtml, /class="track track-inner"/);
    assert.match(weekHtml, /class="prog prog-pro"[^>]*opacity:1/);
});

test('v3.33.0 unified green buttons: flat matte emerald CTAs & FAB, borderless soft-mint action buttons/pills in Light & Dark', () => {
    const css = fs.readFileSync(path.join(__dirname, '..', 'styles', 'app.css'), 'utf8');
    const i = css.indexOf('v3.33.0 UNIFIED GREEN BUTTON HARMONIZATION');
    assert.ok(i > 0, 'v3.33.0 green button harmonization block must exist');
    const end = css.indexOf('v3.35.0 RECIPES STUDIO & CREATE FOOD FULL UI OVERHAUL');
    const block = css.slice(i, end > i ? end : undefined);

    // Harmonized tokens across Light, explicit Dark, and system Dark
    assert.match(block, /--mf-cta-bg:\s*#1B8750/);
    assert.match(block, /--mf-fab-bg:\s*#229A5D/);
    assert.match(block, /:root\[data-theme="dark"\][\s\S]*--mf-cta-bg:/);
    assert.match(block, /prefers-color-scheme:\s*dark[\s\S]*:root:not\(\[data-theme="light"\]\)[\s\S]*--mf-fab-shadow:/);

    // Zero glossy gradients or shell-repositioning rules inside the v3.33.0 block
    assert.doesNotMatch(block, /linear-gradient\(/, 'harmonized green buttons must stay flat matte without glossy gradients');
    assert.doesNotMatch(block, /position:\s*(fixed|absolute|relative)/, 'harmonized block must not alter layout positioning');
    assert.doesNotMatch(block, /\.nav-fab[^{]*\{[^}]*(transform|left|bottom)\s*:/, 'harmonized FAB must not alter position');

    // Primary CTA, FAB, and soft-mint borderless button contracts
    assert.match(block, /\.btn-primary\s*\{[\s\S]*background:\s*var\(--mf-cta-bg\)\s*!important/);
    assert.match(block, /\.screen-head \.btn-primary\s*\{[\s\S]*border-radius:\s*999px\s*!important/);
    assert.match(block, /#modal-log #log-sheet-recent \.meal-plus\s*\{[\s\S]*background:\s*var\(--b-mint\)\s*!important/);
    assert.match(block, /\.result-add,[\s\S]*border:\s*0\s*!important/);
    assert.match(block, /\.gap-food-cta,[\s\S]*border:\s*0\s*!important/);
    assert.match(block, /#modal-log #log-meal-seg button\.is-active\s*\{[\s\S]*border:\s*0\s*!important/);
    assert.match(block, /\.coaching-banner,\s*\.micro-score-pill\s*\{[\s\S]*border:\s*0\s*!important/);
});

test('v3.35.0 Recipes Studio & Create Food UI overhaul: two-tab recipes studio, live nutrition hero cards & macro calorie helper', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    const css = fs.readFileSync(path.join(__dirname, '..', 'styles', 'app.css'), 'utf8');

    // Sticky flex sheets & grouped cards
    assert.match(html, /class="sheet sheet-flex custom-food-sheet"/);
    assert.match(html, /class="sheet sheet-flex sheet-wide recipe-studio-sheet"/);
    assert.match(html, /id="custom-food-live-card"/);
    assert.match(html, /id="recipe-studio-tabs"/);
    assert.match(html, /data-meal="breakfast"[^>]*>Breakfast<\/button>/);
    assert.match(css, /v3\.35\.0 RECIPES STUDIO & CREATE FOOD FULL UI OVERHAUL/);

    const a = app();
    a.run('loadSampleWeekDemo();');

    // Recipes Studio opens on Saved tab when saved recipes exist, and switches cleanly to Builder tab
    a.run('openRecipeBuilderModal();');
    assert.equal(a.run('recipeStudioTab'), 'saved');
    assert.ok(Number(a.document.getElementById('recipe-saved-count').innerText) >= 1);
    a.run('setRecipeStudioTab("builder");');
    assert.equal(a.run('recipeStudioTab'), 'builder');
    a.run('closeRecipeBuilderModal();');

    // Create a Food updates live nutrition hero card and computes macro calories cleanly
    a.run('openCustomFoodModal();');
    a.document.getElementById('custom-food-name').value = "Mom's Dal Tadka";
    a.document.getElementById('custom-food-size').value = '1';
    a.document.getElementById('custom-food-unit').value = 'katori';
    a.document.getElementById('custom-food-protein').value = '11';
    a.document.getElementById('custom-food-carbs').value = '28';
    a.document.getElementById('custom-food-fats').value = '5';
    a.document.getElementById('custom-food-fiber').value = '7';
    a.run('updateCustomFoodPreview();');
    assert.equal(a.document.getElementById('cf-live-name').innerText, "Mom's Dal Tadka");
    assert.equal(a.document.getElementById('cf-live-pro').innerText, '11g');
    assert.equal(a.document.getElementById('custom-food-calc-kcal-btn').classList.contains('hidden'), false);
    assert.match(a.document.getElementById('custom-food-calc-kcal-btn').innerText, /201 kcal/);
    a.run('applyCalculatedCustomCalories();');
    assert.equal(a.document.getElementById('custom-food-calories').value, '201');
    assert.equal(a.document.getElementById('cf-live-kcal').innerText, '201');
    a.run('closeCustomFoodModal();');
});

test('Today nutrient rings show empty, partial and full progress', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    const css = fs.readFileSync(path.join(__dirname, '..', 'styles', 'app.css'), 'utf8');

    // Each small ring shares its column with a keyboard-accessible search button.
    for (const id of ['hm-protein', 'hm-carbs', 'hm-fats', 'hm-fiber']) {
        assert.match(html, new RegExp(`id="${id}"`), `missing macro tile #${id}`);
    }
    assert.equal((html.match(/class="hm-liquid"/g) || []).length, 4);
    assert.equal((html.match(/<circle class="hm-liquid-level"[^>]+pathLength="100"/g) || []).length, 4);
    assert.equal((html.match(/<button type="button" class="hm-open"/g) || []).length, 4);
    assert.match(css, /\.hm-liquid-level\s*\{\s*stroke-dashoffset:.*var\(--hm-fill/);
    assert.match(css, /prefers-reduced-motion:\s*reduce[\s\S]*\.hm-liquid-level/);

    const a = app();
    // 1. Empty day -> all 4 tiles are in 'empty' state at 0%
    a.run('renderAll();');
    for (const id of ['hm-protein', 'hm-carbs', 'hm-fats', 'hm-fiber']) {
        const tile = a.document.getElementById(id);
        assert.equal(tile.style['--hm-fill'], '0.0%');
    }

    // 2. Partial fill -> demo day fills all 4 tiles proportionally
    a.run('loadSampleWeekDemo(); renderAll();');
    for (const id of ['hm-protein', 'hm-carbs', 'hm-fats', 'hm-fiber']) {
        const tile = a.document.getElementById(id);
        const pct = parseFloat(String(tile.style['--hm-fill'] || '0'));
        assert.ok(pct > 0 && pct <= 100, `expected positive fill on #${id}, got ${tile.style['--hm-fill']}`);
    }

    // 3. Full (100%+) -> caps cleanly at 100.0% with state="full"
    a.run('setMacroLiquidFill("hm-protein", 240, 185);');
    assert.equal(a.document.getElementById('hm-protein').style['--hm-fill'], '100.0%');
});

test('v3.40.0 centered Today hero card: larger concentric rings centered symmetrically without percentage legend clutter', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    const css = fs.readFileSync(path.join(__dirname, '..', 'styles', 'app.css'), 'utf8');

    assert.doesNotMatch(html, /id="hero-ring-key"/);
    assert.match(css, /v3\.40\.0 CENTERED HERO RINGS CARD/);
    assert.match(css, /#tab-content-nutrition \.hero-main\s*\{[\s\S]*justify-content:\s*center\s*!important/);
    assert.match(css, /#tab-content-nutrition \.hero \.rings\s*\{[\s\S]*width:\s*132px\s*!important/);
});

test('v3.41.0 Liquid Glass bottom tab bar: refractive sliding lens, chromatic rim, interactive scrub & reduced-motion support', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    const css = fs.readFileSync(path.join(__dirname, '..', 'styles', 'app.css'), 'utf8');

    assert.match(html, /id="bottom-nav-inner"/);
    assert.match(html, /id="nav-glass-pill"/);
    assert.match(html, /class="nav-glass-sheen"/);
    assert.match(css, /v3\.41\.0 LIQUID GLASS BOTTOM TAB BAR/);
    assert.match(css, /--lg-rim-prism:/);
    assert.match(css, /\.nav-glass-pill\.is-gliding,\s*\.nav-glass-pill\.is-scrubbing/);
    assert.match(css, /prefers-reduced-motion:\s*reduce[\s\S]*\.nav-glass-pill/);

    const a = app();
    a.run('switchTab("dashboard"); switchTab("progress"); switchTab("nutrition");');
    assert.equal(a.document.getElementById('mb-nutrition').classList.contains('is-active'), true);
});

test('v3.42.0 app-wide Liquid Glass buttons & segmented switchers: glass tokens, prismatic press rim, sliding seg pill & reduced motion', () => {
    const css = fs.readFileSync(path.join(__dirname, '..', 'styles', 'app.css'), 'utf8');
    const js = fs.readFileSync(path.join(__dirname, '..', 'dist', 'app.js'), 'utf8');

    assert.match(css, /v3\.42\.0 LIQUID GLASS BUTTONS & SEGMENTED SWITCHERS/);
    assert.match(css, /--lg-btn-primary-bg:/);
    assert.match(css, /--lg-btn-mint-bg:/);
    assert.match(css, /--lg-btn-glass-bg:/);
    assert.match(css, /\.lg-seg-pill\.is-gliding,\s*\.lg-seg-pill\.is-scrubbing/);
    assert.match(css, /\.is-lg-pressing::before/);
    assert.match(css, /prefers-reduced-motion:\s*reduce[\s\S]*\.lg-seg-pill/);
    assert.match(js, /initLiquidGlassControls/);
    assert.match(js, /syncAllLiquidGlassSegs/);
});

test('v3.43.0 coaching check-in banner disappears immediately after Accept update or Dismiss and CSS never overrides .hidden', () => {
    const css = fs.readFileSync(path.join(__dirname, '..', 'styles', 'app.css'), 'utf8');

    // Regression guard: .coaching-banner must never force display: flex !important onto .hidden elements
    assert.doesNotMatch(css, /\.coaching-banner\s*\{\s*display:\s*flex\s*!important/);
    assert.match(css, /\.coaching-banner:not\(\.hidden\)\s*\{\s*display:\s*flex\s*!important/);
    assert.match(css, /\.coaching-banner\.hidden,\s*#ins-checkin-banner\.hidden[\s\S]*display:\s*none\s*!important/);

    const a = app();
    a.run(`
        appState.bodyProfile = { sex: 'female', age: 30, heightFt: 5, heightIn: 5, heightCm: 165, weight: 132.3, unit: 'kg', activityLevel: 'sedentary', goal: 'maintenance', dietStyle: 'balanced' };
        appState.weightHistory = [];
        for (let i = 16; i >= 1; i--) {
            const d = localDateKey(localDayOffset(-i));
            appState.dailyLogs[d] = { meals: { breakfast: [{ id: 'f' + i, name: 'Meal', calories: 2500, protein: 140, carbs: 260, fats: 95, servingSize: 1, servingUnit: 'serving' }], lunch: [], dinner: [], snacks: [] }, water: 2 };
            if (i % 2 === 0) appState.weightHistory.push({ date: d, value: 60.0, unit: 'kg', source: 'manual' });
        }
        renderTodayCoachingCard();
        renderAdaptiveInsightsCard();
    `);

    const banner = a.document.getElementById('ins-checkin-banner');
    const todayActions = a.document.getElementById('today-checkin-actions');
    assert.equal(banner.classList.contains('hidden'), false, 'banner should be visible when check-in is ready');
    assert.equal(todayActions.classList.contains('hidden'), false, 'today check-in actions should be visible when check-in is ready');

    // Dismiss hides both banners immediately and keeps them hidden for the 7-day cycle
    a.run('dismissCoachingCheckIn();');
    assert.equal(banner.classList.contains('hidden'), true, 'banner must hide after Dismiss');
    assert.equal(todayActions.classList.contains('hidden'), true, 'today actions must hide after Dismiss');
    assert.equal(a.run('isCoachingCheckInDismissed(localDateKey(localDayOffset(3)))'), true);
    assert.equal(a.run('isCoachingCheckInDismissed(localDateKey(localDayOffset(7)))'), false);

    // Clearing dismissal brings the check-in back, then Accept hides both banners immediately
    a.run('appState.settings.coachingDismissedFor = null; renderTodayCoachingCard(); renderAdaptiveInsightsCard();');
    assert.equal(banner.classList.contains('hidden'), false, 'banner should return when dismissal cleared');

    a.run('acceptCoachingCheckIn();');
    assert.equal(banner.classList.contains('hidden'), true, 'banner must hide after Accept update');
    assert.equal(todayActions.classList.contains('hidden'), true, 'today actions must hide after Accept update');
});

test('v3.44.0 user-friendliness: plain-English Nutrition tab, collapsible secondary cards, inline Today steppers & 1-tap portion chips', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    const css = fs.readFileSync(path.join(__dirname, '..', 'styles', 'app.css'), 'utf8');

    // Plain-English headings instead of technical jargon
    assert.match(html, />Daily Calorie Burn</);
    assert.match(html, />Daily Burn</);
    assert.match(html, /id="macro-overview-title">Daily nutrients</);
    assert.match(html, />Meal tips</);
    assert.doesNotMatch(html, /Adaptive Expenditure \(TDEE\)/);
    assert.doesNotMatch(html, /empirical intake/);
    assert.doesNotMatch(html, /Mifflin–St Jeor equation/);

    // Inline mobile steppers, Quick Add meal pill & sticky Liquid Glass jump bar CSS
    assert.match(css, /v3\.44\.0 USER-FRIENDLINESS/);
    assert.match(css, /#tab-content-nutrition \.meal \.entry-steppers\s*\{\s*display:\s*inline-flex\s*!important/);
    assert.match(css, /#tab-content-dashboard \.nutrition-jump-strip\s*\{[\s\S]*position:\s*sticky/);

    // Collapsible secondary cards start collapsed in HTML, toggle open/closed cleanly, and fasting auto-expands when active
    assert.match(html, /class="card span-full nut-collapsible-card is-collapsed" id="ins-averages-card"/);
    assert.match(html, /class="card nut-collapsible-card is-collapsed" id="ins-summary-card"/);
    assert.match(html, /class="card nut-collapsible-card is-collapsed" id="ins-fasting-card"/);
    const a = app();
    a.run('loadSampleWeekDemo(); switchTab("dashboard");');
    const avgCard = a.document.getElementById('ins-averages-card');
    const avgBody = a.document.getElementById('ins-averages-body');
    a.run('toggleNutritionCard("ins-averages-card", true);');
    assert.equal(avgCard.classList.contains('is-expanded'), true);
    assert.equal(avgCard.classList.contains('is-collapsed'), false);
    assert.equal(avgBody.classList.contains('hidden'), false);
    a.run('toggleNutritionCard("ins-averages-card", false);');
    assert.equal(avgCard.classList.contains('is-collapsed'), true);
    assert.equal(avgBody.classList.contains('hidden'), true);

    // 4-section focused Nutrition switcher isolates Charts / Daily Burn / Vitamins
    assert.equal(a.document.getElementById('ins-tdee-card').classList.contains('nut-sec-hidden'), true);
    a.run('scrollToNutritionSection("ins-tdee-card");');
    assert.equal(a.document.getElementById('ins-tdee-card').classList.contains('nut-sec-hidden'), false);
    assert.equal(a.document.getElementById('ins-calories-card').classList.contains('nut-sec-hidden'), true);
    a.run('scrollToNutritionSection("ins-micro-advisor-card");');
    assert.equal(a.document.getElementById('ins-micro-advisor-card').classList.contains('nut-sec-hidden'), false);
    assert.equal(a.document.getElementById('ins-tdee-card').classList.contains('nut-sec-hidden'), true);

    // 1-tap portion multiplier chip scales logged food amount cleanly
    a.run(`
        const f = { id: 'pf1', name: 'Oats', calories: 150, protein: 5, carbs: 27, fats: 3, servingSize: 40, servingUnit: 'g' };
        appState.dailyLogs[appState.currentDate].meals.breakfast = [f];
        openNutritionLabel(f, { date: appState.currentDate, meal: 'breakfast', id: 'pf1' });
        applyDiaryPortionMultiplier(2);
    `);
    assert.equal(String(a.document.getElementById('label-portion-amount').value), '80');
});

test('v3.45.0 Progress tab user-friendliness: plain English, 1-tap weight nudges, quick reps, pace presets & collapsible cards', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    const css = fs.readFileSync(path.join(__dirname, '..', 'styles', 'app.css'), 'utf8');

    // Plain-English Progress titles & zero intimidating acronyms in headings
    assert.match(html, />Weight change</);
    assert.match(html, />Log weight</);
    assert.match(html, />Weight Goal Planner</);
    assert.match(html, />Log a lift</);
    assert.match(html, /<summary>Personal bests &amp; history</);
    assert.match(html, />How did your workout feel\?</);
    assert.match(html, />Last four weeks</);
    assert.doesNotMatch(html, />Raw scale change</);
    assert.doesNotMatch(html, /Auto Epley 1RM/);
    assert.doesNotMatch(html, />Goal pace simulator</);

    // Sticky 1-row Progress sub-tab bar & collapsible cards CSS
    assert.match(css, /v3\.45\.0 PROGRESS TAB USER-FRIENDLINESS/);
    assert.match(css, /#tab-content-progress > #progress-subtab-bar\s*\{[\s\S]*?position:\s*sticky/);
    assert.match(html, /class="card prog-collapsible-card is-collapsed" id="goal-simulator-card"/);
    assert.match(html, /class="card prog-collapsible-card is-collapsed" id="weight-history-card"/);
    assert.match(html, /class="card prog-collapsible-card is-collapsed" id="weekly-averages-card"/);

    // Interactive 1-tap helpers: weight nudge, quick reps, collapsible toggle & lift PR fallback
    const a = app();
    a.run('loadSampleWeekDemo(); switchTab("progress");');
    a.run('document.getElementById("weight-log-input").value = ""; nudgeWeightLogInput(0.1);');
    const nudged = parseFloat(String(a.document.getElementById('weight-log-input').value));
    assert.ok(Number.isFinite(nudged) && nudged > 40, `Expected valid nudged weight, got ${nudged}`);

    a.run('toggleProgressCard("weight-history-card", true);');
    assert.equal(a.document.getElementById('weight-history-card').classList.contains('is-expanded'), true);
    assert.equal(a.document.getElementById('weight-history-body').classList.contains('hidden'), false);
    a.run('toggleProgressCard("weight-history-card", false);');
    assert.equal(a.document.getElementById('weight-history-card').classList.contains('is-collapsed'), true);
    assert.equal(a.document.getElementById('weight-history-body').classList.contains('hidden'), true);

    a.run('setQuickLiftReps(10);');
    assert.equal(String(a.document.getElementById('lift-reps-input').value), '10');
});

test('v3.46.0 expanded exercise catalog: 48 strength lifts, 48 activities + Other, category filters, quick duration chips & exact WASM/Strict-CSP MET parity', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    assert.match(html, /id="lift-cat-chips"/);
    assert.match(html, /id="exercise-cat-chips"/);
    assert.match(html, /id="exercise-min-chips"/);
    assert.match(html, /Incline Bench Press/);
    assert.match(html, /Lat Pulldown/);
    assert.match(html, /Hip Thrust/);
    assert.match(html, /Bulgarian Split Squat/);
    assert.match(html, /Hammer Curl/);

    const wasmEnv = app();
    const cspEnv = app('2026-10-05T02:30:00Z', { strictCsp: true });

    // Strength lifts: 48 exercises across 6 groups + category filtering
    const liftStats = wasmEnv.run(`(() => {
        const total = LIFT_CATALOG.reduce((s, g) => s + g.lifts.length, 0);
        filterLiftCategory('legs');
        const legsVal = document.getElementById('lift-name-select').value;
        const legsHtml = document.getElementById('lift-name-select').innerHTML;
        filterLiftCategory('back');
        const backVal = document.getElementById('lift-name-select').value;
        filterLiftCategory('all');
        const allHtml = document.getElementById('lift-name-select').innerHTML;
        return { total, groups: LIFT_CATALOG.length, legsVal, legsHtml, backVal, allHtml };
    })()`);
    assert.equal(liftStats.total, 48);
    assert.equal(liftStats.groups, 6);
    assert.equal(liftStats.legsVal, 'Back Squat');
    assert.match(liftStats.legsHtml, /Hip Thrust/);
    assert.equal(liftStats.backVal, 'Barbell Row');
    assert.match(liftStats.allHtml, /<optgroup label="Shoulders">/);

    // Daily activities: 48 named activities + Other, category filtering & quick duration chips
    const exStats = wasmEnv.run(`(() => {
        openExerciseModal();
        const total = EXERCISE_TYPES.length;
        const allHtml = document.getElementById('exercise-type').innerHTML;
        filterExerciseCategory('sports');
        const sportsVal = document.getElementById('exercise-type').value;
        const sportsHtml = document.getElementById('exercise-type').innerHTML;
        setQuickExerciseMinutes(45);
        const mins = Number(document.getElementById('exercise-minutes').value);
        const kcal = Number(document.getElementById('exercise-calories').value);
        return { total, allHtml, sportsVal, sportsHtml, mins, kcal };
    })()`);
    assert.equal(exStats.total, 49);
    assert.match(exStats.allHtml, /Stair climber/);
    assert.match(exStats.allHtml, /Badminton/);
    assert.match(exStats.allHtml, /Pilates/);
    assert.equal(exStats.sportsVal, 'Sports');
    assert.match(exStats.sportsHtml, /Pickleball/);
    assert.equal(exStats.mins, 45);
    assert.ok(exStats.kcal > 200, `Expected positive calorie estimate, got ${exStats.kcal}`);

    // Exact WASM === Strict-CSP JS parity across ALL 49 activity types
    const allNames = wasmEnv.run('EXERCISE_TYPES.map(x => x[0])');
    for (const name of allNames) {
        const wKcal = wasmEnv.run(`rustWasm.estimateExerciseKcal(${JSON.stringify(name)}, 45, 75)`);
        const fKcal = cspEnv.run(`rustWasm.estimateExerciseKcal(${JSON.stringify(name)}, 45, 75)`);
        assert.equal(wKcal, fKcal, `WASM/Strict-CSP mismatch for ${name}: ${wKcal} vs ${fKcal}`);
        assert.ok(wKcal > 0, `Expected >0 kcal for ${name}`);
    }
});

test('v3.47.0 Progress UI visual overhaul: pastel icon medallions, Goal Journey bar, compact timeframe row, zero-orphan PR grid & weekday heatmap headers', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    const css = fs.readFileSync(path.join(__dirname, '..', 'styles', 'app.css'), 'utf8');

    assert.match(css, /v3\.47\.0 PROGRESS UI VISUAL OVERHAUL/);
    assert.match(html, /class="prog-icon is-mint"/);
    assert.match(html, /class="prog-icon is-amber"/);
    assert.match(html, /class="prog-icon is-coral"/);
    assert.match(html, /id="weight-goal-progress"/);
    assert.match(html, /id="cal-heatmap-weekdays"/);
    assert.match(html, /id="lift-chart-wrap"/);

    const a = app();
    a.run(`(() => {
        appState.bodyProfile = { ...(appState.bodyProfile || {}), unit: 'kg' };
        appState.goalWeight = 72;
        appState.weightHistory = [
            { date: localDateKey(localDayOffset(-14)), value: 77.0, unit: 'kg' },
            { date: localDateKey(localDayOffset(-7)), value: 76.0, unit: 'kg' },
            { date: localDateKey(localDayOffset(-1)), value: 75.0, unit: 'kg' },
        ];
        renderProgressTab();
        renderCalorieHeatmap();
    })()`);

    const gpHtml = a.document.getElementById('weight-goal-progress').innerHTML;
    assert.match(gpHtml, /40% there/, `Expected 40% progress bar from 77->75 toward 72, got: ${gpHtml}`);
    assert.match(gpHtml, /role="progressbar"/);

    const dowHtml = a.document.getElementById('cal-heatmap-weekdays').innerHTML;
    assert.equal((dowHtml.match(/<span>/g) || []).length, 7, 'Expected 7 aligned weekday header columns');

    // Empty strength lifts uses compact hint instead of blank empty state
    a.run('appState.liftHistory = []; renderLiftTracker();');
    assert.equal(a.document.getElementById('lift-chart-wrap').classList.contains('is-empty'), true);
    assert.match(a.document.getElementById('lift-1rm-chart').innerHTML, /lift-chart-hint/);
});

test('v3.48.0 Profile & Settings visual overhaul: Daily target summary, sticky 4-section switcher (Goals · App · Sync · Data), pastel medallions & iOS toggle rows', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    const css = fs.readFileSync(path.join(__dirname, '..', 'styles', 'app.css'), 'utf8');

    assert.match(css, /v3\.48\.0 PROFILE & SETTINGS VISUAL OVERHAUL/);
    assert.match(html, /id="settings-section-bar"/);
    assert.match(html, /id="settings-profile-macro-pills"/);
    assert.match(html, /class="prof-icon is-mint"/);
    assert.match(html, /class="settings-switch-row/);
    assert.match(html, /class="prof-db-stats"/);
    assert.match(html, /class="settings-section prof-danger-card/);

    const a = app();
    a.run(`(() => {
        appState.bodyProfile = { ...appState.bodyProfile, unit: 'kg', sex: 'male', age: 29, heightCm: 180, weight: 174.2, goal: 'bulk', dietStyle: 'high_protein' };
        appState.targets = { ...appState.targets, calories: 3100, protein: 195, carbs: 420, fats: 70, fiber: 40 };
        openSettingsModal();
    })()`);

    const pillsHtml = a.document.getElementById('settings-profile-macro-pills').innerHTML;
    assert.match(pillsHtml, /3,100/);
    assert.match(pillsHtml, /195g/);
    assert.match(pillsHtml, /420g/);
    assert.match(pillsHtml, /70g/);
    assert.match(pillsHtml, /40g/);

    const statsTxt = a.document.getElementById('settings-profile-stats').innerText;
    assert.match(statsTxt, /29y/);
    assert.match(statsTxt, /180 cm/);

    // Section switching updates activeSettingsSection cleanly
    assert.equal(a.run('setSettingsSection("sync"); activeSettingsSection'), 'sync');
    assert.equal(a.run('setSettingsSection("data"); activeSettingsSection'), 'data');
    assert.equal(a.run('setSettingsSection("app"); activeSettingsSection'), 'app');
    assert.equal(a.run('setSettingsSection("goals"); activeSettingsSection'), 'goals');
});

test('v3.49.0 Liquid Glass Hero pane & 4 translucent flat-fill Macro Vessels: optical bevel rims, overhead dome sheen, meniscus & reduced motion', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    const css = fs.readFileSync(path.join(__dirname, '..', 'styles', 'app.css'), 'utf8');

    assert.match(css, /v3\.49\.0 iOS 26 LIQUID GLASS HERO, MACRO VESSELS & FROSTED GLASS SURFACES/);
    assert.match(css, /--lg-ambient-canvas:/);
    assert.match(css, /--lg-hero-bg:/);
    assert.match(css, /--lg-hero-rim:/);
    assert.match(css, /--lg-vessel-dome:/);
    assert.match(css, /--lg-vessel-rim-pro:/);
    assert.match(css, /--lg-vessel-rim-carb:/);
    assert.match(css, /--lg-vessel-rim-fat:/);
    assert.match(css, /--lg-vessel-rim-fib:/);
    assert.match(css, /#tab-content-nutrition \.hero-main::before[\s\S]*mask-composite:\s*exclude/);
    assert.match(css, /#tab-content-nutrition \.macro-meters \.hm::before[\s\S]*mask-composite:\s*exclude/);
    assert.match(css, /#tab-content-nutrition \.macro-meters \.hm::after[\s\S]*var\(--lg-vessel-dome\)/);
    assert.match(css, /#tab-content-nutrition \.macro-meters \.hm-liquid-body[\s\S]*inset 0 1px 0 var\(--hm-liq-rim\)/);
    assert.match(css, /#tab-content-nutrition \.hero-left-pill[\s\S]*var\(--lg-left-pill-bg\)/);
    assert.match(css, /#tab-content-nutrition \.hero-left-pill::before[\s\S]*mask-composite:\s*exclude/);
    assert.match(css, /prefers-reduced-motion:\s*reduce[\s\S]*#tab-content-nutrition \.hero-main/);
    // Keep the rings free of wave overlays and percentage legends.
    assert.equal((html.match(/class="hm-wave/g) || []).length, 0);
    assert.doesNotMatch(html, /id="hero-ring-key"/);
});

test('v3.50.0 complete iOS 26 Liquid Glass UI & icon system: sculpted glass launcher & in-app icons, prismatic cards, floating glass sheets & crystal switches', () => {
    const css = fs.readFileSync(path.join(__dirname, '..', 'styles', 'app.css'), 'utf8');
    const iconSvg = fs.readFileSync(path.join(__dirname, '..', 'icons', 'icon.svg'), 'utf8');
    const fgVec = fs.readFileSync(
        path.join(__dirname, '..', 'android', 'app', 'src', 'main', 'res', 'drawable', 'ic_launcher_foreground_vec.xml'),
        'utf8'
    );
    const bgVec = fs.readFileSync(
        path.join(__dirname, '..', 'android', 'app', 'src', 'main', 'res', 'drawable', 'ic_launcher_background.xml'),
        'utf8'
    );

    assert.match(css, /v3\.50\.0 COMPLETE iOS 26 LIQUID GLASS EXPERIENCE/);
    assert.match(css, /--lg-card-pane:/);
    assert.match(css, /--lg-card-rim:/);
    assert.match(css, /--lg-sheet-bg:/);
    assert.match(css, /--lg-ico-dome:/);
    assert.match(css, /--lg-ico-mint-bg:/);
    assert.match(css, /--lg-ico-sky-bg:/);
    assert.match(css, /--lg-ico-amber-bg:/);
    assert.match(css, /--lg-ico-coral-bg:/);
    assert.match(css, /\.sheet(?:\.sheet-flex)?::before[\s\S]*mask-composite:\s*exclude/);
    assert.match(css, /#tab-content-dashboard \.card::before/);
    assert.match(css, /#tab-content-progress \.prog-icon::before/);
    assert.match(css, /#modal-settings \.prof-icon::before/);
    assert.match(css, /#toast-container \.toast::before/);
    assert.match(css, /prefers-reduced-motion:\s*reduce[\s\S]*#tab-content-progress \.prog-hero-tiles \.tile/);

    // Launcher icon retains MacroFlow M monogram + emerald crystal orb with Liquid Glass optics
    assert.match(iconSvg, /lg-rim/);
    assert.match(iconSvg, /lg-orb/);
    assert.match(iconSvg, /M136 390 V184 L256 296 L376 184 V390/);
    assert.match(fgVec, /M34,70 L34,40 L54,59 L74,40 L74,70/);
    assert.match(fgVec, /#FFC7FDE0/);
    assert.match(bgVec, /#6634D399/);
});

test('v3.51.0 translucent Liquid Glass center + orb & click bloom: backdrop refraction, Fresnel rim, elastic press/bloom & + icon twist', () => {
    const css = fs.readFileSync(path.join(__dirname, '..', 'styles', 'app.css'), 'utf8');
    const settingsTs = fs.readFileSync(path.join(__dirname, '..', 'src', 'features', 'settings-app.ts'), 'utf8');

    assert.match(css, /v3\.51\.0 TRANSLUCENT iOS 26 LIQUID GLASS CENTER \+ ORB/);
    assert.match(css, /--lg-fab-bg:/);
    assert.match(css, /--lg-fab-press-bg:/);
    assert.match(css, /--lg-fab-rim:/);
    assert.match(css, /backdrop-filter:\s*saturate\(240%\)\s*blur\(18px\)/);
    assert.match(css, /@keyframes mfFabLiquidBloom/);
    assert.match(css, /@keyframes mfFabIconBloom/);
    assert.match(css, /@keyframes mfPlusLiquidBloom/);
    assert.match(css, /html:not\(\.is-native-app\)\s*\.nav-fab\.is-lg-pressing/);
    assert.match(css, /\.nav-fab\.is-lg-bloom/);
    assert.match(css, /scale:\s*1\.18\s+1\.12/);
    assert.match(css, /outline-offset:\s*8px/);
    assert.match(css, /prefers-reduced-motion:\s*reduce[\s\S]*\.nav-fab\.is-lg-bloom/);

    assert.match(settingsTs, /LG_BLOOM_SELECTOR/);
    assert.match(settingsTs, /triggerLiquidBloom/);
    assert.match(settingsTs, /is-log-open/);
    assert.match(settingsTs, /is-lg-bloom/);
});

test('v3.52.0 complete #modal-log Liquid Glass Studio overhaul: sticky meal seg, live budget & water readouts, serene 2-tier glass deck & grouped Recent/Tools cards', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    const css = fs.readFileSync(path.join(__dirname, '..', 'styles', 'app.css'), 'utf8');

    const logStart = html.indexOf('id="modal-log"');
    const logEnd = html.indexOf('id="modal-food-search"');
    const logHtml = html.slice(logStart, logEnd);
    assert.match(logHtml, /class="sheet-sticky-top log-sticky-head"[\s\S]*id="log-meal-seg"[\s\S]*id="log-sheet-scroll-body"/);
    assert.match(logHtml, /id="log-sheet-budget"/);
    assert.match(logHtml, /id="log-water-live"/);
    assert.match(logHtml, /class="log-shortcuts-section"/);
    assert.match(logHtml, /class="action act-big act-scan log-scan-pill"/);
    assert.match(logHtml, /class="act-sub">AI meal scan</);

    assert.match(css, /v3\.52\.0 COMPLETE #modal-log/);
    assert.match(css, /--lg-log-sheet-bg:/);
    assert.match(css, /--lg-log-tile-bg:/);
    assert.match(css, /--lg-log-water-pill-bg:/);
    assert.match(css, /#modal-log \.log-recent-group,/);
    assert.match(css, /#modal-log \.log-grid-c \.act-move\.is-expanded \.act-chev/);

    const a = app();
    a.run('loadSampleWeekDemo(); openLogSheet(); setLogSheetMeal("breakfast");');
    const budgetText = a.document.getElementById('log-sheet-budget').innerText;
    assert.match(budgetText, /\d+ kcal (left|over)/);
    const waterText = a.document.getElementById('log-water-live').innerText;
    assert.match(waterText, /\/ [\d,]+ ml/);

    const recentBox = a.document.getElementById('log-sheet-recent');
    const recentGroup = recentBox.children.find((c) => c.className === 'log-recent-group');
    assert.ok(recentGroup && recentGroup.children.length > 0, 'Recent foods render in inset grouped Liquid Glass card');
    assert.match(recentGroup.children[0].innerHTML, /\dg P/, 'Recent food subtitles display protein grams');

    a.run('toggleLogMoveChoices(true);');
    assert.equal(a.document.getElementById('log-move-btn').classList.contains('is-expanded'), true);
    a.run('toggleLogMoveChoices(false);');
    assert.equal(a.document.getElementById('log-move-btn').classList.contains('is-expanded'), false);
});

test('Nutrition charts support keyboard inspection, linked dates, macro splits and step totals', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    const css = fs.readFileSync(path.join(__dirname, '..', 'styles', 'app.css'), 'utf8');

    assert.match(css, /v3\.54\.0:\s*Full Liquid Glass Nutrition Graphs Overhaul/);
    assert.match(css, /\.nut-graph-card/);
    assert.match(css, /\.nut-head-ico/);
    assert.match(css, /\.nut-range-pill/);
    assert.match(css, /\.nut-kpi-2x2/);
    assert.match(css, /\.nut-chart-callout/);
    assert.match(css, /\.nut-chart-stage/);
    assert.match(css, /\.nut-svg/);
    assert.match(css, /\.micro-score-gauge/);

    assert.match(html, /id="ins-cal-callout"/);
    assert.match(html, /id="ins-protein-callout"/);
    assert.match(html, /id="ins-tdee-callout"/);
    assert.match(html, /id="ins-tdee-legend"/);
    assert.match(html, /id="ins-bal-callout"/);
    assert.match(html, /id="ins-steps-kpis"/);
    assert.match(html, /id="ins-steps-callout"/);
    assert.match(html, /id="pie-protein-grams"/);
    assert.match(html, /id="pie-protein-delta"/);
    assert.match(html, /id="micro-score-ring-arc"/);

    const a = app();
    a.run('loadSampleWeekDemo(); switchTab("dashboard");');

    const chartIds = [
        'ins-cal-chart',
        'ins-split-donut',
        'ins-protein-chart',
        'ins-tdee-chart',
        'ins-bal-chart',
        'ins-steps-chart'
    ];
    for (const id of chartIds) {
        const svg = a.document.getElementById(id).innerHTML;
        assert.match(svg, /<svg[^>]*class="nut-svg"/, `${id} renders bespoke .nut-svg`);
        assert.match(svg, /<linearGradient/, `${id} uses luminous gradients`);
        assert.doesNotMatch(svg, /\bNaN\b/, `${id} has zero NaN coordinates`);
    }

    // One keyboard stop per chart, regardless of the number of days.
    for (const id of ['ins-cal-chart', 'ins-protein-chart', 'ins-tdee-chart', 'ins-bal-chart', 'ins-steps-chart']) {
        const chart = a.document.getElementById(id);
        assert.match(chart.innerHTML, /role="slider" tabindex="0"/);
        assert.equal(typeof chart.querySelector('.plot-frame').onkeydown, 'function');
    }
    for (const id of ['ins-cal-callout', 'ins-protein-callout', 'ins-tdee-callout', 'ins-bal-callout', 'ins-steps-callout']) {
        const htmlOut = a.document.getElementById(id).innerHTML;
        assert.ok(htmlOut.length > 20, `${id} populates selected-day inspector`);
        assert.match(htmlOut, /nut-callout-date/, `${id} renders date chip`);
    }

    // Adaptive TDEE spline uses monotone cubic Bezier C curves & 3-series legend
    assert.match(a.document.getElementById('ins-tdee-chart').innerHTML, /<path[^>]*d="M[^"]*C/);
    assert.match(html, /id="ins-tdee-legend">[^<]*(?:<[^>]+>[^<]*)*Daily Burn[\s\S]*?Daily Eaten[\s\S]*?Profile Est\./);

    // Inspecting a bar leaves the diary alone until the date is activated.
    const frame = a.document.getElementById('ins-cal-chart').querySelector('.plot-frame');
    const controls = a.document.getElementById('ins-cal-callout').querySelector('.plot-reader');
    const detail = controls.querySelector('.plot-detail');
    const original = a.run('appState.currentDate');
    const day = () => detail.querySelector('span').textContent;
    const today = day();
    frame.onkeydown({ key: 'ArrowLeft', preventDefault() {} });
    assert.notEqual(day(), today);
    assert.equal(a.run('appState.currentDate'), original);
    controls.querySelector('button:last-child').onclick();
    assert.equal(day(), today);
    frame.onkeydown({ key: 'Home', preventDefault() {} });
    const selected = day();
    detail.onclick();
    assert.notEqual(a.run('appState.currentDate'), original);
    assert.equal(a.run('formatDateShort(appState.currentDate)'), selected);
    assert.equal(a.run('appState.activeTab'), 'nutrition');

    // Macro Balance grams, deltas, kcal/day center readout & Liquid Glass pill bars
    assert.match(a.document.getElementById('ins-split-donut').innerHTML, /kcal \/ day/);
    assert.match(a.document.getElementById('pie-protein-grams').innerText, /\d+g\s*\/\s*\d+g/);
    assert.match(a.document.getElementById('pie-carbs-grams').innerText, /\d+g\s*\/\s*\d+g/);
    assert.match(a.document.getElementById('pie-fats-grams').innerText, /\d+g\s*\/\s*\d+g/);
    assert.ok(a.document.getElementById('pie-protein-delta').innerText.length > 0);
    const splitBars = a.document.getElementById('ins-split-bars').innerHTML;
    assert.match(splitBars, /is-seg-pro/);
    assert.match(splitBars, /is-seg-carb/);
    assert.match(splitBars, /is-seg-fat/);

    // Steps 3-KPI strip
    const stepsKpis = a.document.getElementById('ins-steps-kpis').innerHTML;
    assert.match(stepsKpis, /daily avg/i);
    assert.match(stepsKpis, /10k\+ days/i);
    assert.match(stepsKpis, /best day/i);

    // Vitamins radial score ring updates strokeDashoffset
    const arc = a.document.getElementById('micro-score-ring-arc');
    assert.ok(arc && arc.style && arc.style.strokeDashoffset !== '', 'Vitamins score ring updates strokeDashoffset');
    assert.ok(Number.isFinite(Number(arc.style.strokeDashoffset)), 'Vitamins strokeDashoffset is finite');

    // Unit-level helper verification: anti-collision goal pill & monotone cubic spline
    const pillX = a.run(
        `nutPickGoalPillX([{xCenter: 260, topY: 42}, {xCenter: 280, topY: 40}], 50, 34, 278, 60);`
    );
    assert.ok(pillX < 150, `Goal pill dodges colliding right-side tall bars (got x=${pillX})`);
    const spline = a.run(`nutMonotoneSplinePath([{x:0,y:100},{x:50,y:60},{x:100,y:80},{x:150,y:40}]);`);
    assert.match(spline, /^M0\.00,100\.00 C/, 'Monotone spline produces smooth cubic Bezier segments');
});

test('Minimized Daily Targets card in Profile: collapsed by default with labeled targets, 1-tap Edit expands core-4 macros & nested More targets disclosure', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    const css = fs.readFileSync(path.join(__dirname, '..', 'styles', 'app.css'), 'utf8');

    assert.match(html, /id="settings-daily-targets-card"/);
    assert.match(html, /id="settings-targets-toggle"/);
    assert.match(html, /id="settings-targets-chips"/);
    assert.match(html, /id="settings-targets-editor"/);
    assert.match(html, /id="settings-targets-more-toggle"/);
    assert.match(html, /id="settings-targets-more-body"/);
    assert.match(css, /\.prof-targets-card/);
    assert.match(css, /\.prof-targets-edit-pill/);

    const a = app();
    a.run('loadSampleWeekDemo(); openSettingsModal();');

    // Collapsed by default on open with labeled targets visible
    assert.equal(a.document.getElementById('settings-targets-editor').classList.contains('hidden'), true);
    assert.equal(a.document.getElementById('settings-targets-chips').classList.contains('hidden'), false);
    assert.equal(a.document.getElementById('settings-targets-btn-label').innerText, 'Edit');
    const summary = () => a.document.getElementById('settings-profile-macro-pills').innerHTML;
    assert.match(summary(), /<span>Calories<\/span><b>[\d,]+ kcal<\/b>/);
    assert.match(summary(), /<span>Water<\/span><b>[\d,]+ ml<\/b>/);
    assert.match(summary(), /<span>Fiber<\/span><b>\d+g<\/b>/);

    // 1-tap Edit expands core-4 while keeping More targets & units collapsed
    a.run('toggleSettingsDailyTargets();');
    assert.equal(a.document.getElementById('settings-targets-editor').classList.contains('hidden'), false);
    assert.equal(a.document.getElementById('settings-targets-chips').classList.contains('hidden'), true);
    assert.equal(a.document.getElementById('settings-targets-btn-label').innerText, 'Done');
    assert.equal(a.document.getElementById('settings-targets-more-body').classList.contains('hidden'), true);

    // Expanding More targets & units reveals secondary fields
    a.run('toggleSettingsMoreTargets();');
    assert.equal(a.document.getElementById('settings-targets-more-body').classList.contains('hidden'), false);

    // Live editing updates the target rows immediately
    a.run(`document.getElementById('settings-target-cal').value = '2450'; document.getElementById('settings-target-water').value = '3200'; refreshDailyTargetsPreview();`);
    assert.match(summary(), /<span>Calories<\/span><b>2,450 kcal<\/b>/);
    assert.match(summary(), /<span>Water<\/span><b>3,200 ml<\/b>/);

    // Collapsing again hides both editor and nested More targets cleanly
    a.run('toggleSettingsDailyTargets(false);');
    assert.equal(a.document.getElementById('settings-targets-editor').classList.contains('hidden'), true);
    assert.equal(a.document.getElementById('settings-targets-more-body').classList.contains('hidden'), true);
    assert.equal(a.document.getElementById('settings-targets-chips').classList.contains('hidden'), false);
});

test('v3.55.0 decluttered + Quick-Log Hub & global API-key-gated AI features: hidden everywhere until Gemini key is added in Profile', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    const css = fs.readFileSync(path.join(__dirname, '..', 'styles', 'app.css'), 'utf8');

    // Frame-0 boot & CSS global gating
    assert.match(html, /localStorage\.getItem\('macroflow_gemini_key'\)/);
    assert.match(css, /html:not\(\.has-ai-key\)\s+\.ai-key-only\s*\{\s*display:\s*none\s*!important;/);
    assert.match(css, /v3\.55\.0:\s*Decluttered \+ Quick-Log Hub & Global API-Key-Gated AI Features/);

    // All AI-key-only triggers carry .ai-key-only across Log Sheet, Search, Describe Meal, and Scanner
    assert.match(html, /class="action act-big act-photo ai-key-only log-ai-photo-bar"/);
    assert.match(html, /class="quick ai-key-only" onclick="triggerVisionUpload\(\)"/);
    assert.match(html, /class="check ai-key-only"><input type="checkbox" id="source-toggle-ai"/);
    assert.match(html, /class="btn btn-soft ai-key-only" id="describe-submit-btn"/);
    assert.match(html, /class="btn btn-soft ai-key-only" onclick="startDirectLabelScan\(\)"/);
    assert.match(html, /class="btn btn-soft ai-key-only" onclick="scanMealPhotoFromScanner\(\)"/);

    // Decluttered Log Sheet structure: Search+Scan hero row, 4-icon dock, collapsed More tools disclosure
    assert.match(html, /class="log-hero-row"/);
    assert.match(html, /class="log-grid log-grid-c log-dock-4"/);
    assert.match(html, /id="log-more-tools-toggle"/);
    assert.match(html, /id="log-more-tools-body" class="log-shortcuts-grid hidden"/);

    const a = app();
    a.document.documentElement = a.document.createElement();
    a.document.documentElement.classList.remove('hidden');
    a.context.localStorage.removeItem = (k) => a.storage.delete(k);
    a.run("safeStorageRemove('macroflow_gemini_key'); loadSampleWeekDemo(); openLogSheet();");

    // 1. No API key by default -> html.has-ai-key is OFF, More tools collapsed
    assert.equal(a.document.documentElement.classList.contains('has-ai-key'), false);
    assert.equal(a.document.getElementById('log-more-tools-body').classList.contains('hidden'), true);
    a.run('toggleLogMoreTools();');
    assert.equal(a.document.getElementById('log-more-tools-body').classList.contains('hidden'), false);
    a.run('openLogSheet();');
    assert.equal(a.document.getElementById('log-more-tools-body').classList.contains('hidden'), true, 'More tools resets collapsed on reopen');

    // Describe Meal offline mode omits Gemini AI hints when no key is set
    a.run('openDescribeModal("lunch"); renderDescribeOfflinePreview("zxqwy unknown dish");');
    assert.doesNotMatch(a.document.getElementById('describe-subtitle').innerText, /Gemini AI/);
    assert.doesNotMatch(a.document.getElementById('describe-offline-preview').innerHTML, /Gemini AI/);

    // Scanner photo decode omits AI digit reader button when no key is set
    a.run('offerAiDigits("photo");');
    assert.doesNotMatch(a.document.getElementById('scanner-result').innerHTML, /readDigitsWithAI/);

    // 2. Adding a Gemini API key in Profile immediately unlocks html.has-ai-key & AI options everywhere
    a.run(`document.getElementById('settings-gemini-key').value = 'AIzaTestKey12345'; saveGeminiKeyFromSettings();`);
    assert.equal(a.document.documentElement.classList.contains('has-ai-key'), true);
    assert.match(a.document.getElementById('describe-subtitle').innerText, /Gemini AI/);
    a.run('offerAiDigits("photo");');
    assert.match(a.document.getElementById('scanner-result').innerHTML, /readDigitsWithAI/);

    // 3. Removing the key hides all AI options immediately again
    a.run('removeGeminiKey();');
    assert.equal(a.document.documentElement.classList.contains('has-ai-key'), false);
    assert.doesNotMatch(a.document.getElementById('describe-subtitle').innerText, /Gemini AI/);
});

test('v3.65.0 user-friendliness: guided Gemini AI setup (Sync & AI tab, auto-clean paste, masked preview, Show/Hide), 1-tap collapsed meal +, live Food Search budget + Done bar & stay-in-sheet water logging', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    const css = fs.readFileSync(path.join(__dirname, '..', 'styles', 'app.css'), 'utf8');

    // 1. Static markup & CSS contracts
    assert.match(html, /data-sec="sync"[^>]*>Sync &amp; AI</);
    assert.match(html, /id="gemini-setup-guide"/);
    assert.match(html, /aistudio\.google\.com\/apikey/);
    assert.match(html, /id="gemini-active-card"/);
    assert.match(html, /id="gemini-active-model-pill"/);
    assert.match(html, /id="gemini-eye-btn"/);
    assert.match(html, /id="gemini-paste-btn"/);
    assert.match(html, /id="search-quick-done-bar"/);
    assert.match(html, /id="log-water-minus"/);

    // Stay-in-sheet water buttons do not call closeLogSheet()
    const waterBlockStart = html.indexOf('class="log-water-btns"');
    const waterBlock = html.slice(waterBlockStart, waterBlockStart + 500);
    assert.match(waterBlock, /onclick="addWater\(250\)"/);
    assert.match(waterBlock, /onclick="addWater\(500\)"/);
    assert.doesNotMatch(waterBlock, /closeLogSheet/);

    // Collapsed logged meals keep .meal-plus visible as a compact 32px circular icon button
    assert.doesNotMatch(
        css,
        /#tab-content-nutrition \.meal\.has-entries:not\(\.is-open\) \.meal-plus\s*,\s*[\s\S]{0,160}display:\s*none/
    );
    assert.match(
        css,
        /#tab-content-nutrition \.meal\.has-entries:not\(\.is-open\) \.meal-plus\s*\{[\s\S]*width:\s*32px/
    );
    assert.match(
        css,
        /#tab-content-nutrition \.meal\.has-entries:not\(\.is-open\) \.meal-plus \.meal-action-label\s*\{\s*display:\s*none/
    );

    const a = app();
    a.document.documentElement = a.document.createElement();
    a.document.documentElement.classList.remove('hidden');
    a.context.localStorage.removeItem = (k) => a.storage.delete(k);

    // 2. Guided Gemini AI Setup lifecycle
    a.run("safeStorageRemove('macroflow_gemini_key'); refreshGeminiStatus();");
    assert.equal(a.document.getElementById('gemini-setup-guide').classList.contains('hidden'), false);
    assert.equal(a.document.getElementById('gemini-key-form').classList.contains('hidden'), false);
    assert.equal(a.document.getElementById('gemini-active-card').classList.contains('hidden'), true);
    assert.equal(a.document.getElementById('gemini-key-actions').classList.contains('hidden'), true);

    // Eye toggle switches password <-> text
    a.run('toggleGeminiKeyVisibility();');
    assert.equal(a.document.getElementById('settings-gemini-key').type, 'text');
    a.run('toggleGeminiKeyVisibility();');
    assert.equal(a.document.getElementById('settings-gemini-key').type, 'password');

    // Auto-cleans pasted env var prefix & quotes, masks preview, shows active Flash-Lite model pill
    a.run(`document.getElementById('settings-gemini-key').value = '  export GEMINI_API_KEY="AIzaTestCleanedKey9876"  '; saveGeminiKeyFromSettings();`);
    assert.equal(a.storage.get('macroflow_gemini_key'), 'AIzaTestCleanedKey9876');
    assert.equal(a.document.getElementById('gemini-setup-guide').classList.contains('hidden'), true);
    assert.equal(a.document.getElementById('gemini-key-form').classList.contains('hidden'), true);
    assert.equal(a.document.getElementById('gemini-active-card').classList.contains('hidden'), false);
    assert.equal(a.document.getElementById('gemini-key-actions').classList.contains('hidden'), false);
    assert.equal(a.document.getElementById('gemini-key-masked').innerText, 'AIza••••9876');
    assert.match(a.document.getElementById('gemini-active-model-pill').innerText, /Auto · gemini-flash-lite-latest/);

    // Change button opens editor without deleting key
    a.run('toggleGeminiKeyEditor();');
    assert.equal(a.document.getElementById('gemini-key-form').classList.contains('hidden'), false);

    // Removing restores initial setup guide and hides actions
    a.run('removeGeminiKey();');
    assert.equal(a.document.getElementById('gemini-setup-guide').classList.contains('hidden'), false);
    assert.equal(a.document.getElementById('gemini-active-card').classList.contains('hidden'), true);
    assert.equal(a.document.getElementById('gemini-key-actions').classList.contains('hidden'), true);

    // 3. Stay-in-sheet water logging updates #log-water-live & #log-water-minus live without closing #modal-log
    a.run('openLogSheet();');
    assert.equal(a.document.getElementById('modal-log').classList.contains('hidden'), false);
    assert.equal(a.document.getElementById('log-water-minus').classList.contains('hidden'), true);
    a.run('addWater(250);');
    assert.equal(a.document.getElementById('modal-log').classList.contains('hidden'), false, 'Log sheet stays open after +250 water');
    assert.match(a.document.getElementById('log-water-live').innerText, /^250 \/ [\d,]+ ml$/);
    assert.equal(a.document.getElementById('log-water-minus').classList.contains('hidden'), false, 'Minus water chip appears once water > 0');
    a.run('addWater(-250);');
    assert.match(a.document.getElementById('log-water-live').innerText, /^0 \/ [\d,]+ ml$/);
    assert.equal(a.document.getElementById('log-water-minus').classList.contains('hidden'), true, 'Minus water chip hides again at 0 ml');

    // 4. Food Search quick-add refreshes budget pill live & shows Quick-Done summary bar
    a.run('openFoodSearchModal("lunch");');
    assert.equal(a.document.getElementById('search-quick-done-bar').classList.contains('hidden'), true);
    const beforePill = a.document.getElementById('search-budget-pill').innerText;
    const beforeRem = parseInt(beforePill.replace(/[^\d]/g, ''), 10);

    a.run(`
        const box = document.getElementById('search-results-container');
        box.innerHTML = '';
        renderFoodResultRow({ name: 'Plain Cooked White Rice', calories: 205, protein: 4.3, carbs: 44.5, fats: 0.4, servingSize: 1, unit: 'cup' }, box);
        renderFoodResultRow({ name: 'Grilled Chicken Breast', calories: 165, protein: 31, carbs: 0, fats: 3.6, servingSize: 100, unit: 'g' }, box);
        box.children[0].querySelector('.result-add').onclick({ stopPropagation() {} });
    `);
    const afterOnePill = a.document.getElementById('search-budget-pill').innerText;
    const afterOneRem = parseInt(afterOnePill.replace(/[^\d]/g, ''), 10);
    assert.ok(afterOneRem < beforeRem, `Expected search budget pill to decrement live (${beforePill} -> ${afterOnePill})`);
    assert.equal(a.document.getElementById('search-quick-done-bar').classList.contains('hidden'), false);
    assert.match(a.document.getElementById('search-quick-done-text').innerText, /1 added · \+205 kcal/);

    a.run(`document.getElementById('search-results-container').children[1].querySelector('.result-add').onclick({ stopPropagation() {} });`);
    assert.match(a.document.getElementById('search-quick-done-text').innerText, /2 added · \+370 kcal/);

    // Rapid toasts replace cleanly instead of piling up across the screen
    const tc = a.document.getElementById('toast-container');
    let removedCount = 0;
    const origAppend = tc.appendChild.bind(tc);
    tc.appendChild = (el) => {
        el.remove = () => {
            removedCount++;
            const idx = tc.children.indexOf(el);
            if (idx >= 0) tc.children.splice(idx, 1);
        };
        return origAppend(el);
    };
    tc.children = [];
    a.run(`showToast('First toast'); showToast('Second toast');`);
    assert.equal(tc.children.length, 1, 'Toast stack caps to 1 active toast');
    assert.equal(removedCount, 1, 'Prior toast was dismissed before appending the new toast');
    assert.match(css, /html body #toast-container \.toast \.toast-action[\s\S]*color:\s*var\(--text\)/);

    // Closing Food Search resets quick-done bar
    a.run('closeFoodSearchModal();');
    assert.equal(a.document.getElementById('search-quick-done-bar').classList.contains('hidden'), true);
});

test('v3.66.0 effortless entry removal: cart-style [trash/- | +] stepper doubles or removes in 1 tap, instant logFood Undo, labeled Remove buttons, swipe-left CSS cue & 1-tap exercise remove with Undo', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    const css = fs.readFileSync(path.join(__dirname, '..', 'styles', 'app.css'), 'utf8');

    // 1. Static markup & CSS contracts
    assert.match(html, /id="label-entry-remove-btn"[\s\S]*id="label-entry-remove-text">Remove</);
    assert.match(html, /id="exercise-remove-btn"[\s\S]*>Remove</);
    assert.match(css, /#tab-content-nutrition \.meal \.entry::after[\s\S]*content:\s*attr\(data-swipe-label\)/);
    assert.match(css, /#tab-content-nutrition \.meal \.entry-step-minus\.is-remove/);
    assert.match(css, /#exercise-list \.exercise-del-btn/);

    const a = app();
    const freshList = (meal) => {
        const el = a.document.getElementById(`logged-list-${meal}`);
        el.children.length = 0;
        a.run('renderAll();');
        return el;
    };

    // 2. Logging a food auto-expands that meal card & shows an instant Undo toast
    const oats = { name: 'Rolled Oats', calories: 150, protein: 5, carbs: 27, fats: 3, servingSize: 40, servingUnit: 'g' };
    const tc = a.document.getElementById('toast-container');
    tc.children = [];
    a.run(`logFood(${JSON.stringify(oats)}, 'breakfast');`);
    assert.equal(a.document.getElementById('meal-breakfast').classList.contains('is-open'), true, 'Logging food opens its meal card');
    assert.equal(a.run('appState.dailyLogs[appState.currentDate].meals.breakfast.length'), 1);

    // Undo right on the "Added ..." toast removes the entry immediately
    const logToast = tc.children[tc.children.length - 1];
    const logUndoBtn = logToast.querySelector('.toast-action');
    assert.equal(logUndoBtn.textContent, 'Undo');
    logUndoBtn.onclick();
    assert.equal(a.run('appState.dailyLogs[appState.currentDate].meals.breakfast.length'), 0, 'Toast Undo removes just-logged item');

    // 3. Cart-style [trash/- | +] on a single item:
    //    - single item shows trash icon (.is-remove) on left button
    //    - tapping + doubles it (x1 -> x2) and switches left button from trash to minus
    //    - tapping - decrements x2 -> x1 (switches back to trash)
    //    - tapping trash removes the item completely in 1 tap, and Undo restores it!
    a.run(`logFood(${JSON.stringify(oats)}, 'breakfast');`);
    let list = freshList('breakfast');
    assert.equal(list.children.length, 1);
    assert.match(list.children[0].innerHTML, /entry-step-minus is-remove/, 'Single item shows remove/trash state on left button');
    assert.doesNotMatch(list.children[0].innerHTML, /entry-qty-badge/);

    // Tap + -> doubles item to x2
    list.children[0].querySelector('.entry-step-plus').onclick({ stopPropagation() {} });
    assert.equal(a.run('appState.dailyLogs[appState.currentDate].meals.breakfast.length'), 2);
    list = freshList('breakfast');
    assert.equal(list.children.length, 1, 'Doubled identical item groups into 1 row with x2');
    assert.match(list.children[0].innerHTML, /entry-qty-badge[^>]*>×2</);
    assert.match(list.children[0].innerHTML, /300<small>kcal<\/small>/);
    assert.doesNotMatch(list.children[0].innerHTML, /entry-step-minus is-remove/, 'Grouped x2 item switches left button to minus');

    // Open edit sheet on x2 -> Remove button explicitly reads "Remove ×2"
    list.children[0].querySelector('.diary-details').onclick();
    assert.equal(a.document.getElementById('label-entry-remove-text').innerText, 'Remove ×2');
    a.run('stepActiveDiaryGroupCount(-1);');
    assert.equal(a.document.getElementById('label-entry-remove-text').innerText, 'Remove');
    a.run('closeNutritionFactsModal();');

    // Back on Today at x1 -> left button is trash (.is-remove); 1 tap removes it completely
    list = freshList('breakfast');
    assert.equal(list.children.length, 1);
    assert.match(list.children[0].innerHTML, /entry-step-minus is-remove/);
    list.children[0].querySelector('.entry-step-minus').onclick({ stopPropagation() {} });
    assert.equal(a.run('appState.dailyLogs[appState.currentDate].meals.breakfast.length'), 0, '1 tap on trash removes single entry completely');
    assert.equal(a.document.getElementById('meal-breakfast').classList.contains('is-open'), false, 'Empty meal collapses cleanly');

    // Undo restores the removed item and re-opens the meal
    a.run('undoRemoveFood();');
    assert.equal(a.run('appState.dailyLogs[appState.currentDate].meals.breakfast.length'), 1);
    assert.equal(a.document.getElementById('meal-breakfast').classList.contains('is-open'), true);

    // 4. Exercise rows have 1-tap inline delete button with working Undo
    a.run(`
        ensureDayLog().exercise = [{ id: 'ex_v366_1', name: 'Brisk Walk', minutes: 30, calories: 160, source: 'manual' }];
        renderExerciseSection();
    `);
    const exList = a.document.getElementById('exercise-list');
    assert.equal(exList.children.length, 1);
    assert.match(exList.children[0].innerHTML, /class="exercise-del-btn"/);
    exList.children[0].querySelector('.exercise-del-btn').onclick({ stopPropagation() {} });
    assert.equal(a.run('(ensureDayLog().exercise || []).length'), 0, 'Inline exercise trash removes workout in 1 tap');
    a.run('undoRemoveExercise();');
    assert.equal(a.run('(ensureDayLog().exercise || []).length'), 1, 'undoRemoveExercise restores deleted workout');
});

test('v3.67.0 direct inline weight, height & measurement unit switchers: independent mixing, live conversion & persistence', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    const css = fs.readFileSync(path.join(__dirname, '..', 'styles', 'app.css'), 'utf8');

    // 1. Static markup & CSS contracts (zero extra backdrop-filter)
    for (const id of [
        'welcome-height-unit-pill',
        'welcome-weight-unit-pill',
        'welcome-goal-weight-unit',
        'settings-height-unit-pill',
        'settings-weight-unit-pill',
        'settings-profile-weight-unit-suffix',
        'prog-weight-unit-seg',
        'weight-input-unit-label',
        'goal-weight-unit-label',
        'meas-unit-seg',
        'lift-weight-unit-seg',
        'lift-unit-label'
    ]) {
        assert.match(html, new RegExp(`id="${id}"`), `missing #${id} in index.html`);
    }
    assert.match(css, /\.unit-pill-switch button\.is-active/);
    assert.match(css, /\.input-unit button\.unit-inline-toggle/);

    const a = app();

    // 2. Welcome: independent height (ft·in) + weight (kg) mixing & live conversion
    a.run('bootstrapMacroFlow();');
    a.run(`setWelcomeHeightUnit('ft');`);
    assert.equal(a.document.getElementById('welcome-us-height').classList.contains('hidden'), false);
    assert.equal(a.document.getElementById('welcome-metric-height').classList.contains('hidden'), true);
    assert.equal(a.document.getElementById('welcome-weight-kg-wrap').classList.contains('hidden'), false, 'Switching height to ft·in keeps weight in kg');
    assert.match(a.document.getElementById('welcome-result').innerHTML, /30y · 5'9" · 75 kg/, 'Starter chip reflects mixed ft·in + kg units');

    a.document.getElementById('welcome-sex').value = 'male';
    a.document.getElementById('welcome-age').value = '29';
    a.document.getElementById('welcome-height-ft').value = '5';
    a.document.getElementById('welcome-height-in').value = '9';
    a.document.getElementById('welcome-weight-kg').value = '75';
    a.document.getElementById('welcome-goal-weight').value = '70';

    // Tap goal-weight inline toggle -> switches weight & goal weight to lb while keeping height in ft·in
    a.run('toggleWelcomeWeightUnit();');
    assert.equal(a.document.getElementById('welcome-goal-weight-unit').innerText, 'lb');
    assert.equal(Number(a.document.getElementById('welcome-weight-lb').value), 165.3);
    assert.equal(Number(a.document.getElementById('welcome-goal-weight').value), 154.3);
    assert.equal(a.document.getElementById('welcome-us-height').classList.contains('hidden'), false);

    // Toggle back to kg and apply -> persists mixed heightUnit='ft' + unit='kg'
    a.run('toggleWelcomeWeightUnit(); applyWelcome();');
    assert.equal(a.run('appState.bodyProfile.unit'), 'kg');
    assert.equal(a.run('appState.bodyProfile.heightUnit'), 'ft');
    assert.equal(a.run('appState.bodyProfile.heightFt'), 5);
    assert.equal(a.run('appState.bodyProfile.heightIn'), 9);

    // 3. Profile Goal Calculator: preserves mixed units on open & switches Height / Weight independently
    a.run('openSettingsModal();');
    assert.equal(a.document.getElementById('settings-height-us-wrap').classList.contains('hidden'), false);
    assert.equal(a.document.getElementById('settings-height-metric-wrap').classList.contains('hidden'), true);
    assert.equal(a.document.getElementById('settings-profile-weight-label').innerText, 'Weight kg');
    assert.equal(a.document.getElementById('settings-profile-weight-unit-suffix').innerText, 'kg');
    assert.equal(Number(a.document.getElementById('settings-profile-weight').value), 75);
    assert.match(a.document.getElementById('settings-profile-stats').innerText, /5'9" · 75\.0 kg/);

    // Switch Height to cm without changing weight
    a.run(`setSettingsHeightUnit('cm');`);
    assert.equal(a.document.getElementById('settings-height-metric-wrap').classList.contains('hidden'), false);
    assert.equal(Number(a.document.getElementById('settings-profile-height-cm').value), 175);
    assert.equal(Number(a.document.getElementById('settings-profile-weight').value), 75, 'Height toggle must not alter weight');

    // Switch Weight to lbs without changing height
    a.run(`setSettingsWeightUnit('lbs');`);
    assert.equal(a.document.getElementById('settings-profile-weight-label').innerText, 'Weight lbs');
    assert.equal(a.document.getElementById('settings-profile-weight-unit-suffix').innerText, 'lbs');
    assert.equal(Number(a.document.getElementById('settings-profile-weight').value), 165.3);
    assert.equal(a.document.getElementById('settings-height-metric-wrap').classList.contains('hidden'), false, 'Weight toggle must keep height in cm');

    a.run('calculateTDEETargets();');
    assert.equal(a.run('appState.bodyProfile.unit'), 'lbs');
    assert.equal(a.run('appState.bodyProfile.heightUnit'), 'cm');
    assert.match(a.document.getElementById('settings-profile-stats').innerText, /175 cm · 165\.3 lbs/);
    a.run('closeSettingsModal();');

    // 4. Progress: inline lbs/kg switch converts weight log, goal weight & lift inputs live
    a.run(`switchTab('progress');`);
    a.document.getElementById('weight-log-input').value = '165.3';
    a.document.getElementById('goal-weight-input').value = '154.3';
    a.document.getElementById('lift-weight-input').value = '185';
    a.run(`switchAppWeightUnit('kg');`);
    assert.equal(a.run('appState.bodyProfile.unit'), 'kg');
    assert.equal(a.document.getElementById('weight-input-unit-label').innerText, 'kg');
    assert.equal(a.document.getElementById('goal-weight-unit-label').innerText, 'kg');
    assert.equal(a.document.getElementById('lift-unit-label').innerText, 'kg');
    assert.equal(Number(a.document.getElementById('weight-log-input').value), 75);
    assert.equal(Number(a.document.getElementById('goal-weight-input').value), 70);
    assert.equal(Number(a.document.getElementById('lift-weight-input').value), 83.9);

    a.run('toggleAppWeightUnit();');
    assert.equal(a.run('appState.bodyProfile.unit'), 'lbs');
    assert.equal(a.document.getElementById('weight-input-unit-label').innerText, 'lbs');

    // 5. Body Measurements: inline cm/in switcher converts typed values & persists tapeUnit
    a.run(`switchTapeUnit('cm');`);
    a.document.getElementById('meas-waist').value = '81.3';
    a.run(`switchTapeUnit('in');`);
    assert.equal(a.run('appState.bodyProfile.tapeUnit'), 'in');
    assert.equal(Number(a.document.getElementById('meas-waist').value), 32);
    a.run(`switchTapeUnit('cm');`);
    assert.equal(a.run('appState.bodyProfile.tapeUnit'), 'cm');
    assert.equal(Number(a.document.getElementById('meas-waist').value), 81.3);
});

test('v3.68.0 everyday user-friendliness: non-Today banner, Clear meal + Undo, Copy previous day Undo, actionable empty search recovery, filter rescue & recent search chips', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    const css = fs.readFileSync(path.join(__dirname, '..', 'styles', 'app.css'), 'utf8');

    // 1. Static markup & CSS contracts
    for (const id of [
        'viewing-other-day-banner',
        'viewing-other-day-label',
        'meal-foot-breakfast',
        'meal-foot-lunch',
        'search-recent-chips'
    ]) {
        assert.match(html, new RegExp(`id="${id}"`), `missing #${id} in index.html`);
    }
    assert.match(css, /\.other-day-banner/);
    assert.match(css, /\.meal-foot-bar/);
    assert.match(css, /\.search-empty-recovery/);
    assert.match(css, /\.search-recent-chips/);

    const a = app();

    // 2. Non-Today banner: hidden on Today, clearly visible on Yesterday, dismissed on jumpToToday()
    a.run('applyInitialUI(); renderAll();');
    const banner = a.document.getElementById('viewing-other-day-banner');
    assert.equal(banner.classList.contains('hidden'), true, 'Banner hidden on Today');
    a.run('selectDate(localDateKey(localDayOffset(-1)));');
    assert.equal(banner.classList.contains('hidden'), false, 'Banner visible when viewing Yesterday');
    assert.match(a.document.getElementById('viewing-other-day-label').innerText, /Yesterday ·/);
    a.run('jumpToToday();');
    assert.equal(banner.classList.contains('hidden'), true, 'jumpToToday hides non-Today banner');

    // 3. Copy previous day has instant 1-tap Undo, and Clear meal removes all items with 1-tap Undo
    const egg = { name: 'Boiled Egg', calories: 78, protein: 6.3, carbs: 0.6, fats: 5.3, servingSize: 1, servingUnit: 'large' };
    const oats = { name: 'Rolled Oats', calories: 150, protein: 5, carbs: 27, fats: 3, servingSize: 40, servingUnit: 'g' };
    a.run(`
        const yest = localDateKey(localDayOffset(-1));
        appState.dailyLogs[yest] = { meals: { breakfast: [${JSON.stringify(egg)}, ${JSON.stringify(oats)}], lunch: [], dinner: [], snacks: [] }, water: 0 };
    `);
    const tc = a.document.getElementById('toast-container');
    tc.children = [];
    a.run('copyYesterdayMeals();');
    assert.equal(a.run('appState.dailyLogs[appState.currentDate].meals.breakfast.length'), 2);
    assert.equal(a.document.getElementById('meal-foot-breakfast').classList.contains('hidden'), false, 'Meal footer visible when meal has items');

    // Tap Undo on Copy previous day toast -> removes both copied entries
    const copyToast = tc.children[tc.children.length - 1];
    const copyUndo = copyToast.querySelector('.toast-action');
    assert.equal(copyUndo.textContent, 'Undo');
    copyUndo.onclick();
    assert.equal(a.run('appState.dailyLogs[appState.currentDate].meals.breakfast.length'), 0, 'Undo reverses copyYesterdayMeals');

    // Copy again, then test 1-tap Clear meal + Undo
    a.run('copyYesterdayMeals();');
    tc.children = [];
    a.run(`clearMealEntries('breakfast');`);
    assert.equal(a.run('appState.dailyLogs[appState.currentDate].meals.breakfast.length'), 0);
    assert.equal(a.document.getElementById('meal-foot-breakfast').classList.contains('hidden'), true, 'Meal footer hides when meal empty');
    const clearToast = tc.children[tc.children.length - 1];
    const clearUndo = clearToast.querySelector('.toast-action');
    assert.equal(clearUndo.textContent, 'Undo');
    clearUndo.onclick();
    assert.equal(a.run('appState.dailyLogs[appState.currentDate].meals.breakfast.length'), 2, 'Undo restores cleared meal entries');

    // 4. Actionable empty search recovery + pre-filled Create / Quick add + hidden-filter rescue
    a.run(`openFoodSearchModal('lunch');`);
    a.document.getElementById('food-search-input').value = 'Grandma Special Chutney';
    a.run(`renderSearchResults([], { pending: false, matchedMeals: [] });`);
    const resHtml = a.document.getElementById('search-results-container').innerHTML;
    assert.match(resHtml, /id="search-empty-recovery"/);
    assert.match(resHtml, /Grandma Special Chutney/);
    assert.match(resHtml, /id="search-empty-create-btn"/);
    assert.match(resHtml, /id="search-empty-quick-btn"/);
    assert.match(resHtml, /id="search-empty-scan-btn"/);
    assert.doesNotMatch(resHtml, /id="search-reset-filters-btn"/, 'Reset filters button hidden when no filter is active');

    // Pre-filled Create food & Quick add from unmatched query
    a.run('createFoodFromSearchQuery();');
    assert.equal(a.document.getElementById('custom-food-name').value, 'Grandma Special Chutney');
    a.run('closeCustomFoodModal(); quickAddFromSearchQuery();');
    assert.equal(a.document.getElementById('quick-log-name').value, 'Grandma Special Chutney');
    a.run('closeQuickLogModal();');

    // Active filter rescue: filter active + 0 results renders #search-reset-filters-btn and resetSearchFilters clears both filters
    a.run(`setSearchCuisineFilter('Indian');`);
    a.document.getElementById('food-search-input').value = 'Grandma Special Chutney';
    a.run(`renderSearchResults([], { pending: false, matchedMeals: [] });`);
    assert.match(a.document.getElementById('search-results-container').innerHTML, /id="search-reset-filters-btn"/);
    a.run('resetSearchFilters();');
    assert.equal(a.run('activeSearchCuisineFilter'), 'all');
    assert.equal(a.run('activeSearchDensityFilter'), 'all');

    // 5. Recent searches chips: save, render when empty, hide while typing, apply & clear
    const recentBox = a.document.getElementById('search-recent-chips');
    recentBox.children.length = 0;
    a.run(`clearRecentSearches(); saveRecentSearch('basmati rice'); saveRecentSearch('boiled egg'); clearFoodSearchInput();`);
    assert.equal(recentBox.classList.contains('hidden'), false, 'Recent search chips visible when input is empty');
    assert.equal(recentBox.children.length, 3, '2 recent terms + Clear chip');
    a.run(`applyRecentSearch('boiled egg');`);
    assert.equal(a.document.getElementById('food-search-input').value, 'boiled egg');
    assert.equal(recentBox.classList.contains('hidden'), true, 'Recent chips hide while query is active');
    a.run('clearFoodSearchInput(); clearRecentSearches();');
    assert.equal(recentBox.classList.contains('hidden'), true, 'Clearing recent searches hides chips bar');
});

test('v3.72.0 expanded 124 simple flat vector food icons: all 124 distinct categories, disambiguation locks, Today/Review/Details/Describe/Recipes/GapAdvisor badges & WASM/CSP parity', () => {
    const a = app();
    const csp = app({ disableWasm: true });

    const cases = [
        // Proteins, Meats & Seafood (19)
        [{ name: 'Boiled Egg', type: 'Protein' }, 'egg'],
        [{ name: 'Chicken Breast (Cooked)', type: 'Protein' }, 'chicken'],
        [{ name: 'Grilled Sirloin Steak', type: 'Protein' }, 'meat'],
        [{ name: 'Crispy Pork Bacon', type: 'Protein' }, 'bacon'],
        [{ name: 'Bratwurst Pork Sausage', type: 'Protein' }, 'sausage'],
        [{ name: 'Mini Cocktail Sausage Roll', type: 'Snack' }, 'sausage'],
        [{ name: 'Classic Beef Hot Dog', type: 'Mixed Dish' }, 'hotdog'],
        [{ name: 'Swedish Beef Meatballs', type: 'Mixed Dish' }, 'meatball'],
        [{ name: 'Paneer Tikka Skewer', type: 'Mixed Dish' }, 'kebab'],
        [{ name: 'Canned Tuna (In water, drained)', type: 'Seafood' }, 'fish'],
        [{ name: 'Fish and Chips (Battered Cod)', type: 'Mixed Dish' }, 'fish'],
        [{ name: 'Atlantic Salmon Fillet', type: 'Seafood' }, 'salmon'],
        [{ name: 'Garlic Butter Prawns', type: 'Seafood' }, 'shrimp'],
        [{ name: 'Njandu Pepper Crab Roast', type: 'Seafood' }, 'crab'],
        [{ name: 'Steamed Green-Lipped Mussels', type: 'Seafood' }, 'shellfish'],
        [{ name: 'Malai Paneer Cubes', type: 'Protein' }, 'tofu'],
        [{ name: 'Dal Tadka (Yellow Lentils)', type: 'Mixed Dish' }, 'beans'],
        [{ name: 'Heinz Beanz in Tomato Sauce', type: 'Mixed Dish' }, 'beans'],
        [{ name: 'Whey Protein Shake', type: 'Supplement' }, 'shake'],
        [{ name: 'Quest Protein Bar', type: 'Supplement' }, 'proteinbar'],
        [{ name: 'Alani Nu Fit Snacks Protein Bar', type: 'Supplement' }, 'proteinbar'],
        [{ name: 'Omega-3 Fish Oil (1000 mg)', type: 'Supplement' }, 'supplement'],
        [{ name: 'Whole Almonds (Raw)', type: 'Fat' }, 'nuts'],

        // Nut Butters, Seeds & Pantry (7)
        [{ name: 'American Peanut Butter', type: 'Fat' }, 'peanutbutter'],
        [{ name: 'Chia Seeds (Dry)', type: 'Fat' }, 'seeds'],
        [{ name: 'Extra Virgin Olive Oil', type: 'Fat' }, 'oil'],
        [{ name: 'Avocado Oil (100% Pure Cooking Oil)', type: 'Fat' }, 'oil'],
        [{ name: 'Soy Sauce (Tamari)', type: 'Condiment' }, 'sauce'],
        [{ name: 'Lee Kum Kee Oyster Flavored Sauce', type: 'Condiment' }, 'sauce'],
        [{ name: 'Wildflower Honey', type: 'Sweet' }, 'honey'],
        [{ name: 'Strawberry Jam Preserve', type: 'Sweet' }, 'jam'],
        [{ name: 'Eastern Kerala Chilli Powder', type: 'Condiment' }, 'spice'],
        [{ name: 'Brahmins Kerala Sambar Powder', type: 'Condiment' }, 'spice'],

        // Dairy & Cold Treats (6)
        [{ name: 'Whole Milk', type: 'Dairy' }, 'milk'],
        [{ name: 'Almond Milk (Unsweetened)', type: 'Dairy' }, 'milk'],
        [{ name: 'Greek Yogurt (Plain, 0% Fat)', type: 'Dairy' }, 'yogurt'],
        [{ name: 'Cheddar Cheese', type: 'Dairy' }, 'cheese'],
        [{ name: 'Salted Butter', type: 'Fat' }, 'butter'],
        [{ name: 'Amul Pure Ghee (Clarified Butter)', type: 'Fat' }, 'ghee'],
        [{ name: 'Vanilla Ice Cream', type: 'Sweet' }, 'icecream'],

        // Fruits (20)
        [{ name: 'Honeycrisp Apple', type: 'Fruit' }, 'apple'],
        [{ name: 'Bartlett Pear (Raw)', type: 'Fruit' }, 'pear'],
        [{ name: 'Ripe Banana', type: 'Fruit' }, 'banana'],
        [{ name: 'Fresh Strawberries', type: 'Fruit' }, 'berries'],
        [{ name: 'Fresh Blueberries', type: 'Fruit' }, 'blueberry'],
        [{ name: 'Sweet Red Cherries', type: 'Fruit' }, 'cherry'],
        [{ name: 'Red Seedless Grapes', type: 'Fruit' }, 'grapes'],
        [{ name: 'Navel Orange', type: 'Fruit' }, 'citrus'],
        [{ name: 'Fresh Yellow Lemon', type: 'Fruit' }, 'lemon'],
        [{ name: 'Fresh Green Lime', type: 'Fruit' }, 'lime'],
        [{ name: 'Alphonso Mango', type: 'Fruit' }, 'mango'],
        [{ name: 'Yellow Peach (Raw)', type: 'Fruit' }, 'peach'],
        [{ name: 'Fresh Watermelon', type: 'Fruit' }, 'watermelon'],
        [{ name: 'Cantaloupe Melon Cubes', type: 'Fruit' }, 'melon'],
        [{ name: 'Fresh Pineapple', type: 'Fruit' }, 'pineapple'],
        [{ name: 'Green Kiwi (Raw)', type: 'Fruit' }, 'kiwi'],
        [{ name: 'Pomegranate Arils', type: 'Fruit' }, 'pomegranate'],
        [{ name: 'Medjool Dates (Pitted)', type: 'Fruit' }, 'dates'],
        [{ name: 'Coconut Water (100% Pure)', type: 'Beverage' }, 'coconut'],
        [{ name: 'Hass Avocado', type: 'Fat' }, 'avocado'],
        [{ name: 'Fresh Guacamole', type: 'Fat' }, 'avocado'],

        // Vegetables (20)
        [{ name: 'Greek Salad (Horiatiki with Feta & Olives)', type: 'Vegetable' }, 'salad'],
        [{ name: 'Steamed Broccoli', type: 'Vegetable' }, 'broccoli'],
        [{ name: 'Raw Cauliflower Florets', type: 'Vegetable' }, 'cauliflower'],
        [{ name: 'Green Cabbage (Raw)', type: 'Vegetable' }, 'cabbage'],
        [{ name: 'Patta Gobi Matar (Cabbage & Pea Sabzi)', type: 'Vegetable' }, 'cabbage'],
        [{ name: 'Raw Baby Spinach', type: 'Vegetable' }, 'leafy'],
        [{ name: 'Baby Carrots', type: 'Vegetable' }, 'carrot'],
        [{ name: 'Roasted Beetroot', type: 'Vegetable' }, 'beetroot'],
        [{ name: 'Roasted Pumpkin Cubes', type: 'Vegetable' }, 'pumpkin'],
        [{ name: 'Roasted Sweet Potato', type: 'Vegetable' }, 'sweetpotato'],
        [{ name: 'Cherry Tomatoes', type: 'Vegetable' }, 'tomato'],
        [{ name: 'Jalapeno Chili Pepper', type: 'Vegetable' }, 'pepper'],
        [{ name: 'Red Bell Pepper', type: 'Vegetable' }, 'bellpepper'],
        [{ name: 'Sweet Corn (Canned, Drained)', type: 'Vegetable' }, 'corn'],
        [{ name: 'White Button Mushrooms', type: 'Vegetable' }, 'mushroom'],
        [{ name: 'Yellow Onion (Raw)', type: 'Vegetable' }, 'onion'],
        [{ name: 'Fresh Garlic Cloves', type: 'Vegetable' }, 'garlic'],
        [{ name: 'Baingan Bharta (Roasted Eggplant)', type: 'Vegetable' }, 'eggplant'],
        [{ name: 'Fresh Cucumber', type: 'Vegetable' }, 'cucumber'],
        [{ name: 'Bitter Gourd (Karela)', type: 'Vegetable' }, 'cucumber'],
        [{ name: 'Boiled Green Peas', type: 'Vegetable' }, 'peas'],
        [{ name: 'Steamed Asparagus Spears', type: 'Vegetable' }, 'asparagus'],

        // Grains, Breakfast & Breads (18)
        [{ name: 'Basmati Rice (Cooked)', type: 'Grain' }, 'rice'],
        [{ name: 'Hyderabadi Chicken Biryani', type: 'Mixed Dish' }, 'biryani'],
        [{ name: 'Whole Wheat Bread', type: 'Grain' }, 'bread'],
        [{ name: 'French Baguette', type: 'Grain' }, 'baguette'],
        [{ name: 'Butter Croissant', type: 'Grain' }, 'croissant'],
        [{ name: 'Montreal Sesame Bagel', type: 'Grain' }, 'bagel'],
        [{ name: 'Blueberry Muffin', type: 'Grain' }, 'muffin'],
        [{ name: 'Whole Wheat Roti / Chapati', type: 'Grain' }, 'flatbread'],
        [{ name: 'Tandoori Roti', type: 'Grain' }, 'flatbread'],
        [{ name: 'Ghee Roti / Butter Chapati', type: 'Grain' }, 'flatbread'],
        [{ name: 'Masala Dosa', type: 'Grain' }, 'dosa'],
        [{ name: 'Ghee Roast Dosa', type: 'Grain' }, 'dosa'],
        [{ name: 'Steamed Rice Idli', type: 'Grain' }, 'idli'],
        [{ name: 'Buttermilk Pancakes', type: 'Grain' }, 'pancake'],
        [{ name: 'Belgian Liege Waffle', type: 'Grain' }, 'waffle'],
        [{ name: 'Rolled Oats (Dry)', type: 'Grain' }, 'oats'],
        [{ name: 'Kellogg\'s Corn Flakes Cereal', type: 'Grain' }, 'cereal'],
        [{ name: 'Whole Wheat Atta (Chakki Flour)', type: 'Grain' }, 'flour'],
        [{ name: 'Maggi Masala Noodles', type: 'Mixed Dish' }, 'noodles'],
        [{ name: 'Bun Cha (Vietnamese Noodle Bowl)', type: 'Mixed Dish' }, 'noodles'],
        [{ name: 'Spaghetti Bolognese Pasta', type: 'Mixed Dish' }, 'pasta'],
        [{ name: 'Baked Russet Potato', type: 'Vegetable' }, 'potato'],

        // Global Dishes & Fast Food (12)
        [{ name: 'Chicken Tikka Masala Curry', type: 'Mixed Dish' }, 'curry'],
        [{ name: 'Miso Soup', type: 'Mixed Dish' }, 'soup'],
        [{ name: 'Classic Chickpea Hummus', type: 'Condiment' }, 'hummus'],
        [{ name: 'Indian Mango Pickle (Achaar)', type: 'Condiment' }, 'pickle'],
        [{ name: 'Classic Beef Cheeseburger', type: 'Mixed Dish' }, 'burger'],
        [{ name: 'Turkey Club Sandwich', type: 'Mixed Dish' }, 'sandwich'],
        [{ name: 'Peanut Butter and Jelly Sandwich', type: 'Mixed Dish' }, 'sandwich'],
        [{ name: 'Carne Asada Taco', type: 'Mixed Dish' }, 'taco'],
        [{ name: 'Chicken Burrito Wrap', type: 'Mixed Dish' }, 'burrito'],
        [{ name: 'Margherita Pizza', type: 'Mixed Dish' }, 'pizza'],
        [{ name: 'Salmon Maki Sushi', type: 'Mixed Dish' }, 'sushi'],
        [{ name: 'Steamed Chicken Momos (Dumplings)', type: 'Mixed Dish' }, 'dumpling'],
        [{ name: 'Potato & Pea Samosa', type: 'Snack' }, 'samosa'],

        // Drinks (10)
        [{ name: 'Café Latte (Whole Milk, Unsweetened)', type: 'Beverage' }, 'coffee'],
        [{ name: 'Masala Chai (Spiced Milk Tea)', type: 'Beverage' }, 'tea'],
        [{ name: 'Brown Sugar Boba Bubble Tea', type: 'Beverage' }, 'boba'],
        [{ name: 'Sparkling Water', type: 'Beverage' }, 'water'],
        [{ name: 'Fresh Orange Juice', type: 'Beverage' }, 'juice'],
        [{ name: 'Berry Protein Smoothie', type: 'Beverage' }, 'smoothie'],
        [{ name: 'Coca-Cola Soda', type: 'Beverage' }, 'soda'],
        [{ name: 'Spiced Lemonade / Shikanji', type: 'Beverage' }, 'drink'],
        [{ name: 'Craft IPA Beer', type: 'Beverage' }, 'beer'],
        [{ name: 'Red Wine', type: 'Beverage' }, 'alcohol'],

        // Snacks & Sweets (12)
        [{ name: 'Crispy French Fries', type: 'Snack' }, 'fries'],
        [{ name: 'Sea Salted Popcorn', type: 'Snack' }, 'popcorn'],
        [{ name: 'Smartfood Movie Theater Butter', type: 'Snack' }, 'popcorn'],
        [{ name: 'Bavarian Soft Pretzel', type: 'Snack' }, 'pretzel'],
        [{ name: 'Plain Brown Rice Cakes', type: 'Snack' }, 'cracker'],
        [{ name: 'Dark Chocolate (70% Cacao)', type: 'Sweet' }, 'chocolate'],
        [{ name: 'Victoria Sponge Cake (British Jam & Cream)', type: 'Sweet' }, 'cake'],
        [{ name: 'Melton Mowbray Pork Pie', type: 'Mixed Dish' }, 'pie'],
        [{ name: 'Chocolate Chip Cookie', type: 'Sweet' }, 'cookie'],
        [{ name: 'All-Butter Shortbread', type: 'Sweet' }, 'cookie'],
        [{ name: 'Sunfeast Dark Fantasy Bourbon', type: 'Sweet' }, 'cookie'],
        [{ name: 'Glazed Donut', type: 'Sweet' }, 'donut'],
        [{ name: 'Haribo Goldbears Gummy Candy', type: 'Sweet' }, 'candy'],
        [{ name: 'Gulab Jamun (Milk Solid Dumpling in Syrup)', type: 'Sweet' }, 'sweet'],
        [{ name: 'Salted Potato Chips', type: 'Snack' }, 'snack']
    ];

    const seenGlyphs = new Set();
    for (const [food, expectedGlyph] of cases) {
        seenGlyphs.add(expectedGlyph);
        const wHtml = a.run(`foodIconHtml(${JSON.stringify(food)}, 'sm')`);
        const cHtml = csp.run(`foodIconHtml(${JSON.stringify(food)}, 'sm')`);
        assert.equal(wHtml, cHtml, `WASM/CSP mismatch for ${food.name}`);
        assert.match(wHtml, /class="fi fi-[a-z0-9_-]+ sm mf-food-pic"/, `Missing fi tone + mf-food-pic for ${food.name}`);
        assert.match(wHtml, new RegExp(`data-food-glyph="${expectedGlyph}"`), `Expected glyph "${expectedGlyph}" for "${food.name}", got: ${wHtml}`);
        assert.match(wHtml, /<svg class="mf-svg-icon mf-food-svg"/);
    }
    const totalDefinedGlyphs = a.run(`Object.keys(MF_FOOD_GLYPHS).length`);
    assert.equal(totalDefinedGlyphs, 124, 'MF_FOOD_GLYPHS should define exactly 124 distinct simple food icons');
    assert.equal(seenGlyphs.size, 124, 'All 124 distinct food icons verified');

    // Today logged row displays compact simple food icon, and Food Review + Entry Details show lg badge
    const egg = { name: 'Boiled Egg', calories: 78, protein: 6.3, carbs: 0.6, fats: 5.3, servingSize: 1, servingUnit: 'large' };
    a.run(`logFood(${JSON.stringify(egg)}, 'breakfast');`);
    const list = a.document.getElementById('logged-list-breakfast');
    list.children.length = 0;
    a.run('renderAll();');
    assert.match(list.children[0].innerHTML, /data-food-glyph="egg"/, 'Today logged row shows egg icon');
    assert.match(list.children[0].innerHTML, /mf-food-pic/);

    a.run(`openFoodReview(${JSON.stringify(egg)});`);
    assert.match(a.document.getElementById('review-icon-badge').innerHTML, /data-food-glyph="egg"/, 'Food Review shows large egg badge');
    a.run(`closeFoodReview(); openNutritionLabel(${JSON.stringify(egg)});`);
    assert.match(a.document.getElementById('label-icon-badge').innerHTML, /data-food-glyph="egg"/, 'Entry Details shows large egg badge');

    // Describe Meal live preview, Recipe Builder & Gap Advisor render simple food icons too
    a.run(`renderDescribeOfflinePreview('2 eggs, 1 banana');`);
    assert.match(a.document.getElementById('describe-offline-preview').innerHTML, /data-food-glyph="egg"/, 'Describe Meal preview shows egg icon');
    assert.match(a.document.getElementById('describe-offline-preview').innerHTML, /data-food-glyph="banana"/, 'Describe Meal preview shows banana icon');
    a.run(`recipeDraftItems = []; addRecipeIngredient(${JSON.stringify(egg)});`);
    assert.match(a.document.getElementById('recipe-ing-list').children[0].innerHTML, /data-food-glyph="egg"/, 'Recipe Builder ingredient row shows egg icon');
});

test('v3.73.0: #modal-food-review/#modal-ai-results/#modal-describe-meal use sticky .sheet-flex, reset scrollTop on open, preserve .select chevrons & match beer icon', () => {
    const a = app();
    const repoRoot = path.resolve(__dirname, '..');
    const shellSrc = fs.readFileSync(path.join(repoRoot, 'src/ui/shell.ts'), 'utf8');
    const cssSrc = fs.readFileSync(path.join(repoRoot, 'styles/app.css'), 'utf8');

    // 1. Food Review, AI Results, and Describe Meal all use .sheet.sheet-flex with pinned top & bottom bars
    for (const id of ['modal-food-review', 'modal-ai-results', 'modal-describe-meal']) {
        const idx = shellSrc.indexOf(`id="${id}"`);
        assert.ok(idx > 0, `Missing #${id} in shell.ts`);
        const nextComment = shellSrc.indexOf('<!--', idx + 10);
        const slice = shellSrc.slice(idx, nextComment > idx ? nextComment : idx + 6500);
        assert.match(slice, /class="sheet sheet-flex/, `#${id} must use .sheet.sheet-flex so header and close button never clip`);
        assert.match(slice, /class="sheet-sticky-top/, `#${id} must have .sheet-sticky-top`);
        assert.match(slice, /class="sheet-scroll-body/, `#${id} must have .sheet-scroll-body`);
        assert.match(slice, /class="sheet-sticky-bottom sheet-actions/, `#${id} must have .sheet-sticky-bottom.sheet-actions`);
    }

    // 2. .sheet::before inset:0 rim must only apply to non-scrolling .sheet.sheet-flex
    assert.ok(!/^\.sheet::before\s*\{/m.test(cssSrc), 'Plain scrollable .sheet::before must not draw a border rim across scrolled content');
    assert.match(cssSrc, /\.sheet\.sheet-flex::before\s*\{/, '.sheet.sheet-flex::before keeps Liquid Glass rim on non-scrolling flex sheets');

    // 3. No CSS rule for .select may overwrite its dropdown chevron via `background:` shorthand
    const selectBlocks = cssSrc.match(/[^{}]*\.select[^{}]*\{[^}]*\}/g) || [];
    assert.ok(selectBlocks.length >= 4, 'Expected multiple .select CSS rules');
    for (const block of selectBlocks) {
        assert.ok(
            !/\bbackground\s*:/i.test(block),
            `CSS block targeting .select must use background-color (not background shorthand) to keep dropdown chevron:\n${block}`
        );
    }
    assert.match(cssSrc, /\.select\s*\{[^}]*background-image:\s*url\("data:image\/svg\+xml/i, 'Base .select must define chevron background-image');
    assert.match(cssSrc, /:root\[data-theme="dark"\]\s+\.select\s*\{[^}]*background-image:/i, 'Dark theme .select must define high-contrast chevron');

    // 4. showOverlay() resets scrollTop = 0 on .sheet and .sheet-scroll-body
    const modal = a.document.getElementById('modal-food-review');
    const fakeSheet = { scrollTop: 140 };
    const fakeBody = { scrollTop: 220 };
    modal.querySelector = sel => (sel === '.sheet' ? fakeSheet : sel === '.sheet-scroll-body' ? fakeBody : null);
    a.run(`showOverlay('modal-food-review')`);
    assert.equal(fakeSheet.scrollTop, 0, 'showOverlay must reset .sheet scrollTop to 0');
    assert.equal(fakeBody.scrollTop, 0, 'showOverlay must reset .sheet-scroll-body scrollTop to 0');

    // 5. Busch Ice beer renders beer glyph in #review-icon-badge
    const busch = {
        name: 'Busch Ice 6.0 Beer (473 ml Can)',
        brand: 'Busch',
        type: 'Beverage',
        calories: 48,
        protein: 0.3,
        carbs: 3.5,
        fats: 0,
        servingSize: 100,
        servingUnit: 'ml',
        servingQuantity: 473,
        servingLabel: '1 can (473 ml)'
    };
    a.run(`openFoodReview(${JSON.stringify(busch)});`);
    assert.match(a.document.getElementById('review-icon-badge').innerHTML, /data-food-glyph="beer"/, 'Busch Ice opens with crisp beer glyph');
});

test('v3.74.0: Crisp Apple iOS Liquid Glass de-slop layer flattens nested cards, kills rainbow macro badge piles, unifies empty meals, and preserves zero extra backdrop-filter', () => {
    const repoRoot = path.resolve(__dirname, '..');
    const cssSrc = fs.readFileSync(path.join(repoRoot, 'styles/app.css'), 'utf8');
    const marker = 'v3.74.0: CRISP APPLE iOS LIQUID GLASS DE-SLOP OVERHAUL';
    const idx = cssSrc.indexOf(marker);
    assert.ok(idx > 0, 'Missing v3.74.0 de-slop CSS section in styles/app.css');
    const v374 = cssSrc.slice(idx);

    // 1. Calm iOS grouped surface tokens & clean non-aurora canvas
    assert.match(v374, /--lg-ambient-canvas:\s*linear-gradient\(/, 'v3.74.0 replaces multi-color aurora blotches with calm linear canvas');
    assert.match(v374, /--ios-card-bg:\s*#FFFFFF/, 'v3.74.0 defines calm light iOS grouped card surface');
    assert.match(v374, /--ios-card-bg:\s*#131820/, 'v3.74.0 defines calm dark iOS grouped card surface');

    // 2. Zero extra backdrop-filter passes added in v3.74.0 (preserves 60/120fps GPU budget)
    assert.ok(!/\bbackdrop-filter\s*:/i.test(v374), 'v3.74.0 must not add new backdrop-filter passes');

    // 3. Flattened nested cards on Nutrition, Progress, Create Food, Recipes
    assert.match(v374, /#tab-content-dashboard \.nut-graph-card \.chart-kpis > div[\s\S]*?background:\s*transparent\s*!important/, 'Nutrition KPI cells flatten into hairline strip');
    assert.match(v374, /#tab-content-dashboard \.nut-chart-stage[\s\S]*?background:\s*transparent\s*!important/, 'Nutrition chart stage flattens directly onto card');
    assert.match(v374, /#ins-micro-advisor-card \.micro-bar-cell[\s\S]*?background:\s*transparent\s*!important/, 'Vitamins micro-bar-cell flattens into hairline rows');
    assert.match(v374, /#tab-content-progress #weight-kpis\.prog-kpi-strip > div[\s\S]*?background:\s*transparent\s*!important/, 'Progress weight KPIs flatten into hairline strip');
    assert.match(v374, /#tab-content-progress \.prog-goal-progress[\s\S]*?background:\s*transparent\s*!important/, 'Progress goal bar flattens inline');
    assert.match(v374, /#modal-custom-food \.cf-card[\s\S]*?background:\s*transparent\s*!important/, 'Create Food form cards flatten into hairline sections');
    assert.match(v374, /#modal-recipe-builder \.recipe-weigh-row[\s\S]*?background:\s*transparent\s*!important/, 'Recipe weigh row flattens into flush hairline row');

    // 4. Rainbow macro badge piles flattened across Profile, Create Food, Recipes, Describe Meal
    assert.match(v374, /#modal-settings \.prof-macro-pill[\s\S]*?background:\s*transparent\s*!important/, 'Profile macro pills flatten into unified stat strip');
    assert.match(v374, /#modal-settings \.prof-target-chip[\s\S]*?background:\s*transparent\s*!important/, 'Profile target chips flatten into inline caption strip');
    assert.match(v374, /#modal-custom-food \.cf-live-pills \.mf-macro-pill[\s\S]*?background:\s*transparent\s*!important/, 'Create Food live macro pills flatten into flush strip');
    assert.match(v374, /#modal-recipe-builder \.recipe-saved-pills \.mf-macro-pill[\s\S]*?background:\s*transparent\s*!important/, 'Recipe saved macro pills flatten into inline colored text');
    assert.match(v374, /#modal-describe-meal \.describe-preview-totals \.dp-m[\s\S]*?background:\s*transparent\s*!important/, 'Describe Meal totals flatten into inline colored text');

    // 5. Today empty meal cards use clean solid hairlines (zero dashed borders) & fade-masked slim Search chips
    assert.match(v374, /#tab-content-nutrition \.meal:not\(\.has-entries\)[\s\S]*?border-style:\s*solid\s*!important/, 'Empty meal cards use solid borders');
    assert.match(v374, /#modal-food-search #search-cuisine-chips \.filter-chip[\s\S]*?background:\s*transparent\s*!important[\s\S]*?border:\s*0\s*!important/, 'Search cuisine chips render as slim borderless text tabs');
    assert.match(v374, /#modal-log #log-sheet-close-footer[\s\S]*?background:\s*transparent\s*!important/, 'Log Sheet footer Back to Today renders as calm link');
});


test('v3.75.0: Profile auto-saves on back/dock with Undo, Today explains goal changes, empty-day tip, clearer review wording, bigger tap targets', () => {
    const a = app();
    a.run('loadSampleWeekDemo();');

    // 1. Profile auto-save: editing calories then leaving via the dock keeps the change
    a.run('openSettingsModal();');
    const done = a.document.getElementById('settings-done-btn');
    assert.ok(done, 'Profile header has a Done button');
    assert.match(fs.readFileSync(path.resolve(__dirname, '..', 'src/ui/shell.ts'), 'utf8'), /id="settings-done-btn"[^>]*>Done<\/button>/);
    const before = a.run('appState.targets.calories');
    const next = before + 111;
    const tc = a.document.getElementById('toast-container');
    tc.children = [];
    a.run(`document.getElementById('settings-target-cal').value = '${next}'; switchTab('progress');`);
    assert.equal(a.run('appState.targets.calories'), next, 'Leaving Profile via the dock keeps edits');
    // Undo restores the previous goal
    const saveToast = tc.children[tc.children.length - 1];
    const undoBtn = saveToast.querySelector('.toast-action');
    assert.equal(undoBtn.textContent, 'Undo');
    undoBtn.onclick();
    assert.equal(a.run('appState.targets.calories'), before, 'Undo restores the previous Profile values');

    // 2. Back arrow (cancelSettingsModal) also keeps edits now
    a.run(`openSettingsModal(); document.getElementById('settings-target-cal').value = '${before + 50}'; cancelSettingsModal();`);
    assert.equal(a.run('appState.targets.calories'), before + 50, 'Back arrow keeps Profile edits');
    // Unchanged form: back arrow is a plain close, nothing changes
    a.run('openSettingsModal(); cancelSettingsModal();');
    assert.equal(a.run('appState.targets.calories'), before + 50);

    // 3. Daily Targets chips are labelled
    a.run('openSettingsModal();');
    assert.match(a.document.getElementById('settings-chip-diet').innerText, /^Diet: /);
    assert.match(a.document.getElementById('settings-chip-unit').innerText, /^Units: (kg|lbs)$/);
    a.run('cancelSettingsModal();');

    // 4. Today hero explains exercise added to the goal
    a.run(`appState.settings.exerciseAddsToGoal = true; switchTab('nutrition'); renderAll();`);
    const note = a.document.getElementById('hero-goal-note');
    assert.ok(note, '#hero-goal-note exists');
    const exKcal = a.run('exerciseCaloriesFor(appState.currentDate)');
    if (exKcal > 0) {
        assert.match(note.innerText, /exercise/);
        assert.equal(note.classList.contains('hidden'), false);
    }

    // 5. Empty-day tip for newer users
    const b = app();
    b.run('renderAll();');
    const tip = b.document.getElementById('ledger-protein-summary');
    assert.match(tip.innerText, /tap \+ Add/i);
    assert.equal(tip.classList.contains('is-empty-hint'), true);

    // 6. Quick add target reads "Add to <meal>" and review sheet uses plain words
    const shellSrc = fs.readFileSync(path.resolve(__dirname, '..', 'src/ui/shell.ts'), 'utf8');
    assert.match(shellSrc, /class="ql-meal-arrow" aria-hidden="true">Add to<\/span>/);
    assert.match(shellSrc, /Add automatically on a schedule/);
    assert.match(shellSrc, /<span>Full label<\/span>/);

    // 7. v3.75.0 CSS: bigger tap targets, readable text, no new backdrop-filter
    const cssSrc = fs.readFileSync(path.resolve(__dirname, '..', 'styles/app.css'), 'utf8');
    const idx = cssSrc.indexOf('v3.75.0: FRIENDLIER EVERYDAY USE');
    assert.ok(idx > 0, 'Missing v3.75.0 CSS section');
    const v375 = cssSrc.slice(idx);
    assert.ok(!/\bbackdrop-filter\s*:/i.test(v375), 'v3.75.0 must not add backdrop-filter');
    assert.match(v375, /#meal-cards \.meal-plus \{[^}]*min-height:\s*40px/);
    assert.match(v375, /\.water-btn \{[^}]*min-height:\s*44px/);
    assert.match(v375, /\.ql-add \{[^}]*min-width:\s*32px/);
    assert.match(v375, /#meal-cards \.entry-name-text \{[^}]*-webkit-line-clamp:\s*2/);
});
