// MacroFlow v3.0 — Responsive App Shell, Accessible Dialogs & Focus Trap Controller
// Compiled with tsconfig outFile ("dist/app.js") — global scope, strict TypeScript types, zero runtime CDNs.

interface ShellMealSlot {
    readonly key: 'breakfast' | 'lunch' | 'dinner' | 'snacks';
    readonly label: string;
}

interface ShellMicroField {
    readonly id: string;
    readonly label: string;
}

interface ToastAction {
    label: string;
    onClick: () => void;
}

const SHELL_MEAL_SLOTS: readonly ShellMealSlot[] = [
    { key: 'breakfast', label: 'Breakfast' },
    { key: 'lunch', label: 'Lunch' },
    { key: 'dinner', label: 'Dinner' },
    { key: 'snacks', label: 'Snacks' }
];

const SHELL_CUSTOM_MICRO_FIELDS: readonly ShellMicroField[] = [
    { id: 'vita', label: 'Vitamin A (mcg)' },
    { id: 'vitd', label: 'Vitamin D (mcg)' },
    { id: 'vite', label: 'Vitamin E (mg)' },
    { id: 'vitk', label: 'Vitamin K (mcg)' },
    { id: 'vitc', label: 'Vitamin C (mg)' },
    { id: 'thiamin', label: 'Thiamin B1 (mg)' },
    { id: 'riboflavin', label: 'Riboflavin B2 (mg)' },
    { id: 'niacin', label: 'Niacin B3 (mg)' },
    { id: 'pantothenic', label: 'Pantothenic B5 (mg)' },
    { id: 'vitb6', label: 'Vitamin B6 (mg)' },
    { id: 'biotin', label: 'Biotin B7 (mcg)' },
    { id: 'folate', label: 'Folate B9 (mcg DFE)' },
    { id: 'vitb12', label: 'Vitamin B12 (mcg)' },
    { id: 'calcium', label: 'Calcium (mg)' },
    { id: 'magnesium', label: 'Magnesium (mg)' },
    { id: 'phosphorus', label: 'Phosphorus (mg)' },
    { id: 'potassium', label: 'Potassium (mg)' },
    { id: 'sodium', label: 'Sodium (mg)' },
    { id: 'iron', label: 'Iron (mg)' },
    { id: 'zinc', label: 'Zinc (mg)' },
    { id: 'copper', label: 'Copper (mg)' },
    { id: 'manganese', label: 'Manganese (mg)' },
    { id: 'selenium', label: 'Selenium (mcg)' },
    { id: 'iodine', label: 'Iodine (mcg)' },
    { id: 'chromium', label: 'Chromium (mcg)' },
    { id: 'molybdenum', label: 'Molybdenum (mcg)' }
];

const BADGE_TOTAL_LABEL = 21;

function renderMealCardHtml(slot: ShellMealSlot): string {
    const { key, label } = slot;
    return `
                        <section class="meal" id="meal-${key}">
                            <div class="meal-head">
                                <span class="meal-ico mi-${key}" aria-hidden="true" onclick="toggleMealCard('${key}')">${mealIllustration(key)}</span>
                                <div class="meal-title" onclick="toggleMealCard('${key}')">
                                    <h3>${label}</h3>
                                    <span class="meal-pro-dot hidden" id="meal-pro-hit-${key}" title="Meets ≥25g meal protein threshold"></span>
                                    <span class="meal-kcal" id="badge-${key}-cal"></span>
                                    <button type="button" class="meal-repeat hidden" id="meal-repeat-${key}" onclick="event.stopPropagation(); repeatLastMealQuick('${key}')">${svgIcon('clock-rotate-left')}<span class="meal-repeat-text" id="meal-repeat-text-${key}">Repeat yesterday</span><span class="meal-repeat-kcal" id="meal-repeat-kcal-${key}"></span></button>
                                </div>
                                <span id="badge-${key}-protein" class="hidden"></span>
                                <div class="meal-head-actions">
                                    <button type="button" class="meal-copy-today hidden" id="meal-copy-today-${key}" onclick="copyMealToToday('${key}')" title="Copy ${label} to today" aria-label="Copy ${label} to today">${svgIcon('copy')}<span class="meal-action-label">Copy</span></button>
                                    <button type="button" class="meal-save hidden" id="meal-save-${key}" onclick="openSaveMealModal('${key}')" title="Save as a meal or recipe" aria-label="Save ${label} as a meal">${svgIcon('bookmark')}</button>
                                    <button type="button" class="meal-plus" onclick="openFoodSearchModal('${key}')" aria-label="Add food to ${label}">${svgIcon('plus')}<span class="meal-action-label">Add</span></button>
                                    <button type="button" class="meal-toggle" id="meal-toggle-${key}" onclick="toggleMealCard('${key}')" aria-expanded="false" aria-controls="meal-content-${key}" aria-label="Show ${label} foods">${svgIcon('chevron-down')}</button>
                                </div>
                            </div>
                            <div id="planned-${key}" class="planned-meal hidden"></div>
                            <div class="meal-macros hidden" id="meal-macros-${key}" aria-hidden="true"></div>
                            <div id="meal-content-${key}" class="meal-content"><div id="logged-list-${key}"></div><div id="suggestion-slot-${key}"></div><div class="meal-foot-bar hidden" id="meal-foot-${key}"><button type="button" class="meal-foot-btn" onclick="openSaveMealModal('${key}')">${svgIcon('bookmark')}<span>Save meal</span></button><button type="button" class="meal-foot-btn is-clear" onclick="clearMealEntries('${key}')" title="Clear ${label}" aria-label="Clear all ${label} foods">${svgIcon('trash-can')}</button></div></div>
                        </section>`;
}

function renderMacroMeter(key: MacroHelperKind, label: string, target: number): string {
    const name = `<span id="${key}-label-text">${label}</span>`;
    const heading = key === 'carbs'
        ? `<button type="button" id="carb-mode-toggle" onclick="event.stopPropagation(); toggleCarbDisplayMode()" aria-label="Carbs, switch to net carbs">${name}</button>`
        : name;
    const action = key === 'protein' ? 'Browse high-protein foods' : key === 'fiber' ? 'Browse high-fiber foods' : 'Find foods';
    return `<div class="hm ${key === 'fats' ? 'fat' : key}" id="hm-${key}" data-fill-state="empty">
                                    <span class="hm-heading">
                                        <span class="hm-ico" aria-hidden="true">
                                            <svg class="hm-liquid" viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="15">
                                                <circle cx="50" cy="50" r="42" opacity=".22"/>
                                                <circle class="hm-liquid-level" cx="50" cy="50" r="42" pathLength="100" stroke-dasharray="100" stroke-linecap="round"/>
                                            </svg>
                                        </span>
                                        ${heading}
                                    </span>
                                    <button type="button" class="hm-open" onclick="openMacroHelperSearch('${key}')" aria-labelledby="${key}-label-text ${key}-logged ${key}-goal ${key}-action" aria-describedby="${key}-left">
                                        <span class="hm-value" id="${key}-logged">0</span><span class="hm-goal" id="${key}-goal"><span aria-hidden="true">/</span><span class="sr-only">of </span><span id="${key}-target-display">${target}</span>g</span>
                                        <span class="sr-only" id="${key}-action">${action}</span>
                                    </button>
                                    <span id="${key}-left" hidden>${target} g left</span>
                                </div>`;
}

function renderCustomMicroInputsHtml(): string {
    return SHELL_CUSTOM_MICRO_FIELDS.map(
        (m: ShellMicroField): string =>
            `<div class="field"><label for="custom-micro-${m.id}">${m.label}</label><input type="number" id="custom-micro-${m.id}" step="any" min="0" inputmode="decimal" placeholder="0" class="input"></div>`
    ).join('\n                ');
}

const APP_SHELL_HTML: string = `<div class="app-workspace" id="app-workspace">

    <!-- ARCHITECTURAL LEFT SIDEBAR (DESKTOP & TABLET) -->
    <aside class="side-rail" id="desktop-rail" aria-label="Primary navigation">
        <div class="rail-top">
            <button type="button" class="rail-brand" onclick="switchTab('nutrition'); jumpToToday()" aria-label="MacroFlow Today">
                ${macroflowBrandMarkSvg()}
                <span class="rail-brand-text">
                    <span class="rail-brand-name">MacroFlow</span>
                    <span class="rail-brand-sub">Nutrition Studio</span>
                </span>
            </button>

            <div class="rail-quick-actions">
                <button type="button" id="rail-log-btn" aria-haspopup="dialog" aria-controls="modal-log" class="btn btn-primary btn-sm rail-cta" onclick="openLogSheet()">
                    ${svgIcon('plus')}<span>Add entry</span>
                </button>
                <button type="button" id="rail-omnibox-btn" class="rail-omnibox-btn" onclick="openOmniboxModal()" aria-label="Quick log or search (Command K)">
                    ${svgIcon('magnifying-glass')}
                    <span class="rail-omnibox-placeholder">Search…</span>
                    <kbd class="rail-kbd">⌘K</kbd>
                </button>
            </div>

            <nav class="rail-nav" aria-label="Primary destinations">
                <span class="rail-section-lbl">WORKSPACE</span>
                <button type="button" onclick="switchTab('nutrition')" id="rail-nutrition" class="rail-nav-btn is-active" title="Today">
                    ${svgIcon('house')}<span>Today</span>
                </button>
                <button type="button" onclick="switchTab('diary')" id="rail-diary" class="rail-nav-btn" title="Food Diary">
                    ${svgIcon('book-open')}<span class="lbl-full">Food Diary</span><span class="lbl-short">Diary</span>
                </button>
                <button type="button" onclick="switchTab('dashboard')" id="rail-dashboard" class="rail-nav-btn" title="Nutrition">
                    ${svgIcon('chart-simple')}<span>Nutrition</span>
                </button>
                <button type="button" onclick="switchTab('progress')" id="rail-progress" class="rail-nav-btn" title="Progress">
                    ${svgIcon('arrow-trend-up')}<span>Progress</span>
                </button>
                <button type="button" onclick="switchTab('settings')" id="rail-settings" class="rail-nav-btn" title="Profile &amp; Settings">
                    ${svgIcon('user-circle')}<span class="lbl-full">Profile &amp; Settings</span><span class="lbl-short">Profile</span>
                </button>
            </nav>

            <div class="rail-tools" aria-label="Nutrition tools">
                <span class="rail-section-lbl">TOOLS</span>
                <button type="button" onclick="openRecipeBuilderModal()" id="rail-recipes" class="rail-nav-btn rail-tool-btn" title="Recipes &amp; Meal Prep">
                    ${svgIcon('pot-food')}<span>Recipes</span>
                </button>
                <button type="button" onclick="openRecurringModal()" id="rail-routine" class="rail-nav-btn rail-tool-btn" title="Daily Routine">
                    ${svgIcon('repeat')}<span class="lbl-full">Daily Routine</span><span class="lbl-short">Routine</span>
                </button>
                <button type="button" onclick="openMealPlannerModal()" id="rail-planner" class="rail-nav-btn rail-tool-btn" title="Meal Plan &amp; Day Templates">
                    ${svgIcon('calendar-check')}<span class="lbl-full">Meal Plan</span><span class="lbl-short">Plan</span>
                </button>
                <button type="button" onclick="openGroceryListModal()" id="rail-groceries" class="rail-nav-btn rail-tool-btn" title="Grocery list">
                    ${svgIcon('cart-shopping')}<span class="lbl-full">Groceries</span><span class="lbl-short">List</span>
                </button>
                <button type="button" onclick="openHealthSync('guide')" id="rail-health" class="rail-nav-btn rail-tool-btn" title="Health Integration Hub">
                    ${svgIcon('heart-pulse')}<span class="lbl-full" id="rail-health-label">Apple Health</span><span class="lbl-short">Health</span><span id="rail-health-dot" class="rail-health-dot" aria-hidden="true"></span>
                </button>
            </div>
        </div>

        <div class="rail-bottom">
            <div class="rail-streak" id="rail-streak-chip" aria-label="Logging streak" title="Current logging streak">
                <span class="streak-dot" aria-hidden="true"></span>
                <span class="rail-streak-text"><b id="rail-streak-count">0</b><span>d streak</span></span>
            </div>

            <div class="rail-theme-seg" role="group" aria-label="Color theme">
                <button type="button" id="theme-btn-system" data-theme-opt="system" class="is-active" onclick="setThemePreference('system')" title="Match system theme" aria-label="Auto theme">
                    ${svgIcon('laptop')}<span class="sr-only">Auto</span>
                </button>
                <button type="button" id="theme-btn-light" data-theme-opt="light" onclick="setThemePreference('light')" title="Light theme" aria-label="Light theme">
                    ${svgIcon('sun')}<span class="sr-only">Light</span>
                </button>
                <button type="button" id="theme-btn-dark" data-theme-opt="dark" onclick="setThemePreference('dark')" title="Dark theme" aria-label="Dark theme">
                    ${svgIcon('moon')}<span class="sr-only">Dark</span>
                </button>
            </div>
        </div>
    </aside>

    <!-- FLUID MAIN WORKSPACE -->
    <div class="app-shell">

        <!-- CONTEXTUAL DATE & DAY-TYPE HEADER -->
        <header class="topbar">
            <div class="topbar-composite">
                <div class="topbar-row">
                    <button type="button" class="title-btn" id="page-title-button" onclick="jumpToToday()" aria-label="Go to today">
                        <span class="page-brand" aria-hidden="true">MacroFlow</span>
                        <h1 class="page-title" id="header-title">Today</h1>
                    </button>
                    <label class="diary-date">
                        ${svgIcon('calendar-range')}
                        <span id="header-eyebrow"></span>
                        <input type="date" id="diary-date-input" min="1900-01-01" max="2200-12-31" required aria-label="Choose diary date" onchange="selectDate(this.value)">
                    </label>
                    <label class="report-period" id="nutrition-period">
                        ${svgIcon('calendar-range')}
                        <select id="insights-range-seg" aria-label="Nutrition date range" onchange="chooseNutritionRange(this.value)">
                            <option value="today" hidden>Back to today</option>
                            <option value="1">Today</option>
                            <option value="7" selected>Last 7 days</option>
                            <option value="14">Last 14 days</option>
                            <option value="30">Last 30 days</option>
                            <option value="custom">Custom dates</option>
                        </select>
                        ${svgIcon('chevron-down')}
                    </label>
                    <label class="report-period" id="progress-period">
                        ${svgIcon('calendar-range')}
                        <select id="progress-range-seg" aria-label="Progress date range" onchange="chooseProgressRange(this.value)">
                            <option value="14">Last 14 days</option>
                            <option value="30" selected>Last 30 days</option>
                            <option value="90">Last 90 days</option>
                        </select>
                        ${svgIcon('chevron-down')}
                    </label>
                    <div class="topbar-actions" id="topbar-actions">
                        <button type="button" id="topbar-today-btn" class="chip hidden" onclick="jumpToToday()" aria-label="Jump to today">Today</button>
                        <button type="button" id="topbar-streak" class="topbar-streak hidden" onclick="openBadgesSheet()" aria-label="Logging streak" title="Streak &amp; badges">${svgIcon('fire')}<span id="topbar-streak-count" class="num">0</span></button>
                        <button type="button" class="icon-btn mobile-routine-btn" onclick="openRecurringModal()" aria-label="Daily routine" title="Daily routine">${svgIcon('repeat')}</button>
                        <button type="button" class="icon-btn mobile-omnibox-btn" onclick="openOmniboxModal()" aria-label="Quick log or search" title="Quick log or search (⌘K)">${svgIcon('terminal')}</button>
                        <button type="button" class="icon-btn topbar-copy-btn" onclick="copyDayLog()" aria-label="Copy day summary" title="Copy day summary">${svgIcon('copy')}<span class="topbar-copy-label">Copy</span></button>
                    </div>
                </div>
            </div>
        </header>
        <div class="topbar-strip" id="topbar-strip">
            <div class="week" id="date-bar" role="group" aria-label="Choose day">
                <button type="button" class="week-nav" onclick="shiftWeek(-1)" aria-label="Previous week">${svgIcon('chevron-left')}</button>
                <div id="week-days" class="contents"></div>
                <button type="button" class="week-nav" onclick="shiftWeek(1)" aria-label="Next week">${svgIcon('chevron-right')}</button>
            </div>
            <div class="day-type-bar" id="day-type-bar" aria-label="Day-type macro cycling">
                <div class="seg day-type-seg" id="day-type-seg" role="group" aria-label="Day type">
                    <button type="button" id="day-type-standard" data-day-type="standard" class="is-active" onclick="setDayType('standard')">Standard</button>
                    <button type="button" id="day-type-training" data-day-type="training" onclick="setDayType('training')">Training</button>
                    <button type="button" id="day-type-rest" data-day-type="rest" onclick="setDayType('rest')">Rest</button>
                    <button type="button" id="day-type-refeed" data-day-type="refeed" onclick="setDayType('refeed')">Refeed</button>
                </div>
                <span id="day-type-badge" class="tiny muted day-type-badge"></span>
            </div>
        </div>

        <main class="workspace-main">

            <!-- ===================== TODAY & FOOD DIARY ===================== -->
            <section id="tab-content-nutrition" class="tab-panel">

                <!-- STICKY MACRO RIBBON (FOOD DIARY MODE) -->
                <div class="diary-mode-banner hidden" id="diary-mode-banner" aria-label="Daily remaining nutrition summary">
                    <div class="diary-ribbon-stats">
                        <div class="diary-ribbon-item"><span>Calories</span><b class="num" id="diary-ribbon-kcal">0 / 2,000</b></div>
                        <div class="diary-ribbon-item"><span style="color:var(--protein)">Protein</span><b class="num" id="diary-ribbon-pro">0 / 150g</b></div>
                        <div class="diary-ribbon-item"><span style="color:var(--carbs)">Carbs</span><b class="num" id="diary-ribbon-carb">0 / 200g</b></div>
                        <div class="diary-ribbon-item"><span style="color:var(--fat)">Fat</span><b class="num" id="diary-ribbon-fat">0 / 65g</b></div>
                        <div class="diary-ribbon-item"><span style="color:var(--fiber)">Fiber</span><b class="num" id="diary-ribbon-fib">0 / 28g</b></div>
                    </div>
                    <div class="diary-ribbon-actions">
                        <button type="button" class="btn btn-soft btn-sm" onclick="openMealPlannerModal()">${svgIcon('calendar-check')}<span>Plan</span></button>
                        <button type="button" class="btn btn-soft btn-sm" onclick="openRecipeBuilderModal()">${svgIcon('pot-food')}<span>Recipes</span></button>
                        <button type="button" class="btn btn-soft btn-sm" onclick="openRecurringModal()">${svgIcon('repeat')}<span>Routine</span></button>
                    </div>
                </div>

                <div id="viewing-other-day-banner" class="other-day-banner hidden" role="status" aria-live="polite">
                    <span class="other-day-info">${svgIcon('calendar-check')}<span id="viewing-other-day-label" class="truncate">Viewing another day</span></span>
                    <button type="button" class="btn btn-primary btn-sm" onclick="jumpToToday()">Back to Today</button>
                </div>

                <div class="today-grid">

                    <!-- PRIMARY FOOD LOGGING & MEALS COLUMN -->
                    <div class="today-primary">
                        <section class="setup-card hidden" id="setup-card" aria-label="Set up your targets">
                            <div class="flex items-start justify-between gap-3">
                                <div class="flex-1 min-w-0">
                                    <p class="mono-kicker">GET STARTED</p>
                                    <h3 class="mt-1">Set your daily targets</h3>
                                    <p class="small muted mt-1">Estimate your calorie and nutrient goals in two steps. You can update them later in Profile.</p>
                                </div>
                                <button type="button" class="icon-btn" onclick="dismissSetupCard()" aria-label="Dismiss">${svgIcon('xmark')}</button>
                            </div>
                            <div class="flex flex-wrap items-center gap-2 mt-3">
                                <button type="button" class="btn btn-primary btn-sm" onclick="openWelcome()">Set up targets</button>
                                <button type="button" class="btn btn-ghost btn-sm" id="load-demo-week-btn" onclick="loadSampleWeekDemo()">Load sample week</button>
                            </div>
                        </section>

                        <div class="today-search">
                            <form id="nlp-quick-form" class="nlp-quick-form" onsubmit="event.preventDefault(); submitNaturalQuickLog()">
                                <span class="nlp-lead-ico" aria-hidden="true">${svgIcon('magnifying-glass')}</span>
                                <input type="search" id="nlp-quick-input" class="nlp-quick-input" placeholder="Search or type a meal (e.g. &quot;2 eggs, toast&quot;)" oninput="previewNaturalQuickLog(this.value)" autocomplete="off" aria-label="Search foods or type a meal">
                                <div class="nlp-quick-actions">
                                    <button type="button" id="nlp-voice-btn" class="voice-btn icon-btn" onclick="toggleVoiceMealLogging('quick')" title="Voice meal logging" aria-label="Speak meal to log" aria-pressed="false">${svgIcon('microphone')}</button>
                                    <button type="button" class="log-search icon-btn" onclick="openFoodSearchModal(guessMealForNow())" title="Full food database (/)" aria-label="Search food database">${svgIcon('sliders')}</button>
                                    <button type="button" class="log-scan icon-btn" onclick="openScannerModal(guessMealForNow())" title="Scan barcode" aria-label="Scan a barcode">${svgIcon('barcode')}</button>
                                </div>
                            </form>
                            <div id="nlp-preview-tray" class="nlp-tray hidden" aria-live="polite"></div>
                        </div>

                        <section id="quick-log-section" class="hidden" aria-label="Quick log foods">
                            <div class="ql-head">
                                <div class="ql-title-group">
                                    <h2>Quick add</h2>
                                    <label class="ql-meal">
                                        <span class="ql-meal-arrow" aria-hidden="true">Add to</span>
                                        <span id="quick-log-meal">Lunch</span>${svgIcon('chevron-down')}
                                        <select id="quick-log-target" aria-label="Quick add to meal" onchange="setQuickLogMeal(this.value)">
                                            ${SHELL_MEAL_SLOTS.map(({ key, label }) => `<option value="${key}">${label}</option>`).join('')}
                                        </select>
                                    </label>
                                </div>
                                <div class="ql-head-right">
                                    <div class="ql-meal-pills" id="ql-meal-pills" role="group" aria-label="Choose target meal">
                                        <button type="button" data-meal="breakfast" onclick="setQuickLogMeal('breakfast')" title="Add usuals to Breakfast" aria-label="Add to Breakfast">B</button>
                                        <button type="button" data-meal="lunch" onclick="setQuickLogMeal('lunch')" title="Add usuals to Lunch" aria-label="Add to Lunch">L</button>
                                        <button type="button" data-meal="dinner" onclick="setQuickLogMeal('dinner')" title="Add usuals to Dinner" aria-label="Add to Dinner">D</button>
                                        <button type="button" data-meal="snacks" onclick="setQuickLogMeal('snacks')" title="Add usuals to Snacks" aria-label="Add to Snacks">S</button>
                                    </div>
                                    <button type="button" id="ql-manage-btn" class="ql-manage-btn" onclick="openUsualsManager()" title="Browse and pin your usual foods">Manage</button>
                                </div>
                            </div>
                            <div class="ql-filter-row" id="ql-filter-pills" role="group" aria-label="Filter quick add foods">
                                <button type="button" data-ql-filter="all" class="is-active" onclick="setQuickLogFilter('all')">All</button>
                                <button type="button" data-ql-filter="frequent" onclick="setQuickLogFilter('frequent')">Frequent</button>
                                <button type="button" data-ql-filter="recent" onclick="setQuickLogFilter('recent')">Recent</button>
                                <button type="button" data-ql-filter="favorites" onclick="setQuickLogFilter('favorites')">Favorites</button>
                                <button type="button" data-ql-filter="saved" onclick="setQuickLogFilter('saved')">Recipes</button>
                            </div>
                            <div class="ql-list" id="quick-log-list" role="group" aria-label="Recent foods and saved meals"></div>
                        </section>

                        <div class="ledger-col-head">
                            <h2>Meals</h2>
                            <div class="ledger-col-labels">
                                <span>Pro</span><span>Carb</span><span>Fat</span><span class="col-kcal">Kcal</span>
                            </div>
                        </div>

                        <div id="meal-cards" class="meal-ledger">${SHELL_MEAL_SLOTS.map(renderMealCardHtml).join('\n')}
                        </div>

                        <div class="ledger-foot">
                            <p id="ledger-protein-summary" class="tiny muted"></p>
                            <div class="ledger-foot-actions">
                                <button type="button" id="copy-prev-day" class="copy-day hidden" onclick="copyYesterdayMeals()">${svgIcon('clone')}<span>Copy previous day</span></button>
                                <button type="button" id="copy-next-day" class="copy-day hidden" onclick="copyDayToTomorrow()">${svgIcon('arrow-right')}<span>Copy to tomorrow</span></button>
                                <button type="button" id="open-planner-inline" class="copy-day" onclick="openMealPlannerModal()">${svgIcon('calendar-check')}<span>Templates</span></button>
                                <button type="button" id="copy-day-summary" class="copy-day" onclick="copyDayLog()">${svgIcon('copy')}<span>Copy summary</span></button>
                            </div>
                        </div>

                        <!-- SIMPLE MOBILE MODE: everything advanced lives behind one tap -->
                        <section class="more-tools" id="more-tools" aria-label="More tools">
                            <button type="button" id="more-tools-btn" class="more-tools-btn" onclick="toggleMoreTools()" aria-expanded="false" aria-controls="more-tools-panel">
                                <span class="more-tools-ico" aria-hidden="true">${svgIcon('sliders')}</span>
                                <span class="more-tools-text"><b id="more-tools-label">More tools</b><small>Training days, caffeine and fasting</small></span>
                                <span class="more-tools-chev" aria-hidden="true">${svgIcon('chevron-down')}</span>
                            </button>
                            <div id="more-tools-panel" class="more-tools-panel hidden">
                                <div id="more-tools-daytype-slot" class="more-tools-daytype-slot"></div>
                                <div class="more-tools-grid">
                                    <button type="button" id="more-voice-btn" onclick="toggleVoiceMealLogging('quick')">${svgIcon('microphone')}<span>Voice log</span></button>
                                    <button type="button" id="more-recipes-btn" onclick="openRecipeBuilderModal()">${svgIcon('pot-food')}<span>Recipes</span></button>
                                    <button type="button" id="more-routine-btn" onclick="openRecurringModal()">${svgIcon('repeat')}<span>Routine</span></button>
                                    <button type="button" id="more-plan-btn" onclick="openMealPlannerModal()">${svgIcon('calendar-check')}<span>Meal plan</span></button>
                                    <button type="button" id="more-groceries-btn" onclick="openGroceryListModal()">${svgIcon('cart-shopping')}<span>Groceries</span></button>
                                    <button type="button" id="more-health-btn" onclick="openHealthSync('guide')">${svgIcon('heart-pulse')}<span>Health</span></button>
                                </div>
                            </div>
                        </section>
                    </div>

                    <!-- Daily nutrition summary -->
                    <div class="today-rail" aria-label="Daily nutrition summary">
                        <section class="hero inspector-band" aria-label="Calories and macros">
                            <div class="hero-main">
                                <div class="hero-stats">
                                    <div class="hero-cal-head">
                                        <div class="hero-kicker-row">
                                            <button type="button" class="kcal-label" onclick="toggleCalorieDisplayMode()" aria-label="Switch between calories eaten and remaining">
                                                <span id="calorie-state-subtitle">Calories eaten</span>${svgIcon('arrow-right-arrow-left')}
                                            </button>
                                            <span class="hero-pct-pill num" id="hero-goal-pct">0%</span>
                                        </div>
                                        <p class="hero-kcal" id="calorie-big-number" onclick="toggleCalorieDisplayMode()">0</p>
                                        <p class="hero-of" id="calorie-big-unit" onclick="toggleCalorieDisplayMode()">of 2,000 kcal</p>
                                        <p class="hero-goal-note hidden" id="hero-goal-note"></p>
                                        <span class="hero-left-pill num" id="hero-left-pill">2,000 left</span>
                                    </div>
                                </div>
                                <div class="rings" id="hero-rings" role="img" aria-label="Calories and macros">
                                    <svg viewBox="0 0 200 200" aria-hidden="true">
                                        <defs>
                                            <linearGradient id="grad-kcal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--kcal-g1, var(--ink-kcal))"/><stop offset="1" style="stop-color:var(--kcal-g2, var(--kcal))"/></linearGradient>
                                            <linearGradient id="grad-protein" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--protein)"/><stop offset="1" style="stop-color:var(--protein-2)"/></linearGradient>
                                            <linearGradient id="grad-carbs" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--carbs)"/><stop offset="1" style="stop-color:var(--carbs-2)"/></linearGradient>
                                            <linearGradient id="grad-fat" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--fat)"/><stop offset="1" style="stop-color:var(--fat-2)"/></linearGradient>
                                        </defs>
                                        <circle class="ring-track ring-track-kcal" cx="100" cy="100" r="87" stroke-width="10"/>
                                        <circle class="ring-arc" id="ring-kcal" cx="100" cy="100" r="87" stroke="url(#grad-kcal)" stroke-width="10" style="stroke-dasharray:546.64 546.64;stroke-dashoffset:546.64;opacity:0"/>
                                        <circle class="ring-lap" id="ring-kcal-lap" style="stroke-dasharray:546.64 546.64;stroke-dashoffset:546.64;opacity:0" cx="100" cy="100" r="87" stroke="var(--ink-kcal)" stroke-width="10"/>
                                        <circle class="ring-track ring-track-protein" cx="100" cy="100" r="65" stroke-width="10"/>
                                        <circle class="ring-arc" id="ring-protein" cx="100" cy="100" r="65" stroke="url(#grad-protein)" stroke-width="10" style="stroke-dasharray:408.41 408.41;stroke-dashoffset:408.41;opacity:0"/>
                                        <circle class="ring-lap" id="ring-protein-lap" style="stroke-dasharray:408.41 408.41;stroke-dashoffset:408.41;opacity:0" cx="100" cy="100" r="65" stroke="var(--protein)" stroke-width="10"/>
                                        <circle class="ring-track ring-track-carbs" cx="100" cy="100" r="43" stroke-width="10"/>
                                        <circle class="ring-arc" id="ring-carbs" cx="100" cy="100" r="43" stroke="url(#grad-carbs)" stroke-width="10" style="stroke-dasharray:270.18 270.18;stroke-dashoffset:270.18;opacity:0"/>
                                        <circle class="ring-lap" id="ring-carbs-lap" style="stroke-dasharray:270.18 270.18;stroke-dashoffset:270.18;opacity:0" cx="100" cy="100" r="43" stroke="var(--carbs)" stroke-width="10"/>
                                        <circle class="ring-track ring-track-fat" cx="100" cy="100" r="21" stroke-width="10"/>
                                        <circle class="ring-arc" id="ring-fat" cx="100" cy="100" r="21" stroke="url(#grad-fat)" stroke-width="10" style="stroke-dasharray:131.95 131.95;stroke-dashoffset:131.95;opacity:0"/>
                                        <circle class="ring-lap" id="ring-fat-lap" style="stroke-dasharray:131.95 131.95;stroke-dashoffset:131.95;opacity:0" cx="100" cy="100" r="21" stroke="var(--fat)" stroke-width="10"/>
                                    </svg>
                                </div>
                            </div>

                            <div class="macro-meters">
                                ${renderMacroMeter('protein', 'Protein', 150)}
                                ${renderMacroMeter('carbs', 'Carbs', 200)}
                                ${renderMacroMeter('fats', 'Fat', 65)}
                                ${renderMacroMeter('fiber', 'Fiber', 28)}
                            </div>

                            <div class="hero-eq">
                                <div><span>Goal</span><b id="calorie-target-display">2,000</b></div>
                                <span class="op" aria-hidden="true">−</span>
                                <div id="eq-eaten"><span>Food</span><b id="calorie-eaten-display">0</b></div>
                                <span class="op hidden" id="eq-exercise-op" aria-hidden="true">+</span>
                                <div id="eq-exercise" class="hidden"><span>Exercise</span><b id="calorie-exercise-display">0</b></div>
                                <span class="op" aria-hidden="true">=</span>
                                <div id="eq-left"><span id="calorie-left-label">Left</span><b id="calorie-left-display">2,000</b></div>
                            </div>

                            <div class="sub-macros sub-macros-3" id="secondary-macros-strip" aria-label="Secondary nutrients">
                                <div class="sub-macro">
                                    <div class="sub-macro-top"><span class="sub-macro-lbl">Net Carbs</span><span class="sub-macro-val"><b id="netcarbs-logged">0</b>/<span id="netcarbs-target-display">170</span>g</span></div>
                                    <div class="bar"><div id="netcarbs-bar" style="width:0%"></div></div>
                                </div>
                                <div class="sub-macro">
                                    <div class="sub-macro-top"><span class="sub-macro-lbl">Sugar</span><span class="sub-macro-val"><b id="sugar-logged">0</b>/<span id="sugar-max-display">50</span>g</span></div>
                                    <div class="bar"><div id="sugar-bar" style="width:0%"></div></div>
                                </div>
                                <div class="sub-macro">
                                    <div class="sub-macro-top"><span class="sub-macro-lbl">Sat Fat</span><span class="sub-macro-val"><b id="satfat-logged">0</b>/<span id="satfat-max-display">22</span>g</span></div>
                                    <div class="bar"><div id="satfat-bar" style="width:0%"></div></div>
                                </div>
                            </div>
                        </section>

                        <div class="rail-group">
                            <section class="inspector-band insights-band" id="daily-insights-card" aria-label="Daily nutrition insights">
                                <div class="insights-band-head">
                                    <span class="mono-kicker">${svgIcon('lightbulb')}<span>Daily summary</span></span>
                                    <button type="button" class="link-btn tiny" onclick="switchTab('dashboard')">Full nutrition →</button>
                                </div>
                                <div id="daily-insights-list" class="daily-insights-list"></div>
                            </section>

                            <section class="inspector-band water-band" id="water-section" aria-label="Daily water intake">
                                <div class="water-head">
                                    <div class="water-title-wrap">
                                        <span class="water-ico" aria-hidden="true">${svgIcon('droplet')}</span>
                                        <div>
                                            <span class="mono-kicker">Water</span>
                                            <div class="water-readout num"><b id="water-display">0</b> <span class="muted">/ <span id="water-target-display">2,500</span> ml</span> <span class="water-pct" id="water-pct">0%</span></div>
                                        </div>
                                    </div>
                                    <div class="water-btns">
                                        <button type="button" class="water-btn water-btn-minus" onclick="addWater(-250)" aria-label="Remove 250 ml water" title="Remove 250 ml">−</button>
                                        <button type="button" class="water-btn" id="water-add-250" onclick="addWater(250)">+250 ml</button>
                                        <button type="button" class="water-btn water-btn-primary" id="water-add-500" onclick="addWater(500)">+500 ml</button>
                                    </div>
                                </div>
                                <p id="water-source" class="small muted hidden"></p>
                                <div class="water-track" aria-hidden="true"><div class="water-fill" id="water-bar" style="width:0%"></div></div>
                            </section>

                            <section class="inspector-band caffeine-band" id="caffeine-section" aria-label="Caffeine and sleep cutoff tracker">
                                <div class="caf-head">
                                    <div class="caf-title-wrap">
                                        <span class="caf-ico" aria-hidden="true">${svgIcon('mug-hot')}</span>
                                        <div class="min-w-0">
                                            <span class="mono-kicker">Caffeine</span>
                                            <div class="water-readout num"><b id="caffeine-total-display">0</b> <span class="muted">/ <span id="caffeine-limit-display">400</span> mg</span></div>
                                        </div>
                                    </div>
                                    <label class="caf-bed-wrap tiny muted" title="Target bedtime for caffeine decay estimate">
                                        <span>Bed</span>
                                        <input type="time" id="caffeine-bedtime-input" class="caf-bed-input" value="22:30" onchange="setCaffeineBedtime(this.value)" aria-label="Bedtime">
                                    </label>
                                </div>
                                <div class="caf-track" aria-hidden="true"><div class="caf-fill" id="caffeine-bar" style="width:0%"></div></div>
                                <div class="caf-metrics-row">
                                    <span class="muted" id="caffeine-active-readout">Active now: <b>0 mg</b></span>
                                    <span class="caf-sleep-pill is-safe" id="caffeine-bedtime-pill">0 mg at 10:30 PM</span>
                                </div>
                                <div class="caf-curve-wrap hidden" id="caffeine-curve-wrap">
                                    <div id="caffeine-curve-svg"></div>
                                    <p class="tiny faint mt-0.5" id="caffeine-cutoff-hint"></p>
                                </div>
                                <div class="caf-presets" role="group" aria-label="Quick caffeine presets">
                                    <button type="button" class="caf-preset-btn" onclick="quickAddCaffeine('Espresso', 65)">+65 Espresso</button>
                                    <button type="button" class="caf-preset-btn" onclick="quickAddCaffeine('Coffee', 95)">+95 Coffee</button>
                                    <button type="button" class="caf-preset-btn" onclick="quickAddCaffeine('Matcha', 70)">+70 Matcha</button>
                                    <button type="button" class="caf-preset-btn" onclick="quickAddCaffeine('Pre-workout', 200)">+200 Pre</button>
                                    <button type="button" class="caf-preset-btn" id="caf-custom-toggle" onclick="toggleCustomCaffeineForm()">Custom</button>
                                </div>
                                <form id="caffeine-custom-form" class="caf-custom-row hidden" onsubmit="event.preventDefault(); submitCustomCaffeine()">
                                    <input type="text" id="caf-custom-name" class="input" placeholder="Drink" value="Coffee" style="flex:1;min-height:32px;padding:4px 8px;font-size:12.5px">
                                    <input type="number" id="caf-custom-mg" class="input" min="5" max="600" step="5" placeholder="mg" value="100" aria-label="Caffeine mg">
                                    <input type="time" id="caf-custom-time" class="input" aria-label="Time consumed">
                                    <button type="submit" class="btn btn-primary btn-sm">Add</button>
                                </form>
                                <div id="caffeine-entries-list" class="caf-entries"></div>
                            </section>
                        </div>

                        <div class="rail-group">
                            <section class="inspector-band weekly-bank-band" id="weekly-bank-section" aria-label="Weekly calorie bank">
                                <div class="bank-head">
                                    <span class="mono-kicker">WEEKLY BUDGET</span>
                                    <span class="tiny num muted" id="weekly-bank-summary">—</span>
                                </div>
                                <div class="bank-days" id="weekly-bank-days"></div>
                                <p class="tiny muted mt-1.5" id="weekly-bank-sub"></p>
                            </section>

                            <section class="inspector-band coaching-card" id="today-coaching-card" aria-label="Daily calorie burn coaching">
                                <div class="coaching-row">
                                    <div class="min-w-0 flex-1">
                                        <div class="flex items-center gap-2">
                                            <span class="mono-kicker">DAILY BURN</span>
                                            <b class="small num" id="today-tdee-val">— kcal</b>
                                        </div>
                                        <p class="tiny muted truncate mt-0.5" id="today-tdee-sub">Log meals &amp; weight to learn your daily burn</p>
                                    </div>
                                    <button type="button" class="btn btn-ghost btn-sm" onclick="switchTab('dashboard')" aria-label="Open nutrition insights">View</button>
                                </div>
                                <div class="coaching-actions hidden" id="today-checkin-actions">
                                    <button type="button" id="today-checkin-accept" class="btn btn-primary btn-sm flex-1" onclick="acceptCoachingCheckIn()">Update goals</button>
                                    <button type="button" id="today-checkin-dismiss" class="btn btn-ghost btn-sm" onclick="dismissCoachingCheckIn()">Later</button>
                                </div>
                            </section>

                            <section class="inspector-band solver-card" id="macro-solver-card" aria-label="Macro gap solver">
                                <div class="solver-head">
                                    <div class="min-w-0 flex-1">
                                        <h3 class="solver-title"><span class="mono-kicker">FINISH YOUR MACROS</span></h3>
                                        <p class="tiny muted mt-0.5">Simple foods to hit your remaining goals</p>
                                    </div>
                                    <button type="button" class="btn btn-ghost btn-sm shrink-0" onclick="toggleMacroSolver()" id="macro-solver-toggle" aria-expanded="false" aria-controls="macro-solver-body">Suggest</button>
                                </div>
                                <div id="macro-solver-body" class="solver-body hidden">
                                    <div id="macro-solver-summary" class="solver-summary tiny muted"></div>
                                    <div id="macro-solver-list" class="solver-list"></div>
                                </div>
                            </section>
                        </div>

                        <div class="rail-group">
                            <section class="inspector-band routine-band" id="daily-routine-card" aria-label="Daily recurring routine">
                                <div class="habit-row">
                                    <div class="min-w-0 flex-1">
                                        <span class="mono-kicker">DAILY ROUTINE</span>
                                        <p class="tiny muted mt-0.5" id="daily-routine-summary">Auto-log daily vitamins &amp; staples</p>
                                    </div>
                                    <button type="button" id="daily-routine-manage-btn" class="btn btn-ghost btn-sm shrink-0" onclick="openRecurringModal()">Manage</button>
                                </div>
                                <div id="daily-routine-preview" class="routine-preview-list mt-2"></div>
                            </section>

                            <div class="hs-banner hidden" id="health-sync-banner" role="group" aria-label="Apple Health">
                                <button type="button" class="hs-banner-main" id="health-sync-banner-btn" onclick="onHealthBannerTap()">
                                    <span class="hs-banner-text"><b id="health-sync-banner-title">Sync Apple Health</b><span id="health-sync-banner-sub" class="small muted"></span></span>
                                    <span class="faint">${svgIcon('chevron-right')}</span>
                                </button>
                                <button type="button" class="hs-banner-x hidden" id="health-sync-banner-x" onclick="dismissHealthBanner()" aria-label="Hide">${svgIcon('xmark')}</button>
                            </div>

                            <section class="inspector-band habit-band" id="today-fasting-card" aria-label="Fasting timer">
                                <div class="habit-row">
                                    <div class="min-w-0 flex-1">
                                        <div class="flex items-center gap-2">
                                            <span class="mono-kicker">Fasting</span>
                                            <span class="badge" id="today-fasting-badge">Eating window</span>
                                        </div>
                                        <span class="habit-val num" id="today-fasting-time">00h 00m</span>
                                    </div>
                                    <div class="flex items-center gap-1.5 shrink-0">
                                        <button type="button" id="today-fasting-edit" class="icon-btn hidden" onclick="editFastingStartTime()" aria-label="Edit fast start time" title="Edit start time">${svgIcon('pen')}</button>
                                        <button type="button" id="today-fasting-btn" class="chip" onclick="toggleFastingState()">Start fast</button>
                                    </div>
                                </div>
                            </section>

                            <section class="inspector-band habit-band" id="exercise-section">
                                <div class="habit-row">
                                    <div class="flex items-center gap-2">
                                        <span class="mono-kicker">Exercise</span>
                                        <span class="tiny num muted" id="exercise-kcal"></span>
                                    </div>
                                    <button type="button" class="meal-plus" onclick="openExerciseModal()" aria-label="Log exercise">${svgIcon('plus')}<span class="meal-action-label">Add</span></button>
                                </div>
                                <div id="exercise-list"></div>
                                <p id="steps-line" class="tiny faint hidden mt-1"></p>
                                <div id="health-sync-row" class="sync-row">
                                    <button type="button" class="chip" onclick="syncFromAppleHealth()"><span id="exercise-health-sync-icon" aria-hidden="true">${svgIcon('apple')}</span><span id="exercise-health-sync-label">Sync Health</span></button>
                                    <button type="button" class="chip" onclick="openHealthSync('guide')"><span id="exercise-health-chip-label">Apple Health Hub</span></button>
                                    <span class="tiny faint" id="health-sync-status"></span>
                                </div>
                                <p id="exercise-goal-note" class="tiny faint hidden mt-1">Not added to daily goal — change in Settings.</p>
                            </section>

                            <section class="inspector-band day-notes-card" id="day-notes-card" aria-label="Daily check-in journal">
                                <div class="day-notes-head">
                                    <span class="mono-kicker">${svgIcon('note-sticky')}<span>Daily notes</span></span>
                                    <span class="tiny faint" id="day-notes-status"></span>
                                </div>
                                <div id="day-feeling-tags" class="feeling-tags-row" role="group" aria-label="Daily feeling tags"></div>
                                <input type="text" id="day-notes-input" class="input day-notes-input" maxlength="280" placeholder="Quick note (sleep, energy, workout, digestion)…" oninput="onDayNotesInput(this.value)" aria-label="Daily journal note">
                            </section>

                            <section class="inspector-band micros-card" id="micros-section">
                                <button type="button" id="micros-toggle" class="disclosure" onclick="toggleMicrosPanel()" aria-expanded="false" aria-controls="micros-panel-content">
                                    <span class="micros-toggle-left"><span>Vitamins &amp; minerals</span><span id="micros-summary-pill" class="micros-summary-pill num hidden"></span></span>
                                    <span id="micros-panel-chevron" class="chevron-wrap">${svgIcon('chevron-down')}</span>
                                </button>
                                <div id="micros-panel-content" class="hidden"></div>
                                <p class="hidden" id="meals-summary"></p>
                            </section>
                        </div>
                    </div>
                </div>
            </section>

            <!-- ===================== NUTRITION & INSIGHTS ===================== -->
            <section id="tab-content-dashboard" class="tab-panel hidden">
                <div class="nutrition-jump-strip" id="nutrition-jump-strip" role="navigation" aria-label="Nutrition view">
                    <button type="button" class="nutrition-jump-pill is-active" data-jump="ins-calories-card" onclick="scrollToNutritionSection('ins-calories-card')">Overview</button>
                    <button type="button" class="nutrition-jump-pill" data-jump="nutrition-insights-card" onclick="scrollToNutritionSection('nutrition-insights-card')">Tips</button>
                    <button type="button" class="nutrition-jump-pill" data-jump="ins-tdee-card" onclick="scrollToNutritionSection('ins-tdee-card')">Burn</button>
                    <button type="button" class="nutrition-jump-pill" data-jump="ins-micro-advisor-card" onclick="scrollToNutritionSection('ins-micro-advisor-card')">Vitamins</button>
                </div>

                <form id="insights-custom-bar" class="custom-range-bar hidden" onsubmit="event.preventDefault(); applyCustomInsightsRange()">
                    <label>From<input type="date" id="insights-custom-start" class="input" aria-label="Start date" required></label>
                    <label>To<input type="date" id="insights-custom-end" class="input" aria-label="End date" required></label>
                    <button type="submit" class="btn btn-primary btn-sm">Apply dates</button>
                </form>

                <div class="insights-grid">
                    <div class="card nut-graph-card" id="ins-calories-card">
                        <div class="card-head">
                            <div class="nut-head-left">
                                <span class="nut-head-ico is-emerald" aria-hidden="true">${svgIcon('fire')}</span>
                                <h3 class="card-title" id="calorie-summary-title">Daily calories</h3>
                            </div>
                            <span class="nut-range-pill" id="ins-cal-range"></span>
                        </div>
                        <div class="chart-kpis nut-kpi-3" id="ins-cal-kpis"></div>
                        <div id="nutrition-start" class="hidden">
                            <p id="nutrition-start-copy"></p>
                            <button type="button" class="btn btn-primary" onclick="openFoodSearchModal()">${svgIcon('plus')}<span id="nutrition-start-label">Add food</span></button>
                        </div>
                        <div class="chart nut-chart-stage" id="ins-cal-chart"></div>
                        <div class="chart-legend nut-legend"><span><i style="background:var(--protein)"></i>Protein</span><span><i style="background:var(--carbs)"></i>Carbs</span><span><i style="background:var(--fat)"></i>Fat</span><span><i class="is-dash"></i>Goal</span></div>
                        <div class="nut-chart-callout hidden" id="ins-cal-callout" aria-live="polite"></div>
                    </div>

                    <div class="card nut-graph-card" id="ins-macro-split-card">
                        <div class="macro-overview-head">
                            <h3 class="card-title" id="macro-overview-title">Daily nutrients</h3>
                            <span>Intake / goal</span>
                        </div>
                        <div id="macro-overview"></div>
                        <details class="report-fold">
                            <summary>Calorie breakdown${svgIcon('chevron-down')}</summary>
                            <p class="small muted">How much of your calorie intake comes from protein, carbs and fat?</p>
                            <div class="macro-split-hero">
                                <div class="shrink-0 macro-donut-wrap" id="ins-split-donut" style="width:118px;height:118px"></div>
                                <div class="legend macro-split-legend flex-1 min-w-0">
                                    <div class="legend-row">
                                        <span class="sw is-pro" style="background:var(--protein)"></span>
                                        <span class="macro-leg-name"><b>Protein</b><small id="pie-protein-grams" class="num muted">0g / 150g</small></span>
                                        <span class="macro-leg-vals"><b class="num"><span id="pie-protein-pct">0</span>%</b><em id="pie-protein-delta" class="macro-delta-pill"></em></span>
                                    </div>
                                    <div class="legend-row">
                                        <span class="sw is-carb" style="background:var(--carbs)"></span>
                                        <span class="macro-leg-name"><b>Carbs</b><small id="pie-carbs-grams" class="num muted">0g / 200g</small></span>
                                        <span class="macro-leg-vals"><b class="num"><span id="pie-carbs-pct">0</span>%</b><em id="pie-carbs-delta" class="macro-delta-pill"></em></span>
                                    </div>
                                    <div class="legend-row">
                                        <span class="sw is-fat" style="background:var(--fat)"></span>
                                        <span class="macro-leg-name"><b>Fat</b><small id="pie-fats-grams" class="num muted">0g / 65g</small></span>
                                        <span class="macro-leg-vals"><b class="num"><span id="pie-fats-pct">0</span>%</b><em id="pie-fats-delta" class="macro-delta-pill"></em></span>
                                    </div>
                                </div>
                            </div>
                            <div class="mt-3" id="ins-split-bars"></div>
                        </details>
                        <button type="button" id="food-report-toggle" aria-controls="food-report" aria-expanded="false" onclick="toggleFoodReport()">
                            Meals, foods &amp; trends ${svgIcon('chevron-down')}
                        </button>
                        <div id="food-report" class="hidden">
                            <div class="seg" role="group" aria-label="Breakdown view">
                                <button type="button" id="report-meals" onclick="setFoodReport('meals')">Meals</button>
                                <button type="button" id="report-foods" onclick="setFoodReport('foods')">Foods</button>
                                <button type="button" id="report-compare" onclick="setFoodReport('compare')">Compare</button>
                            </div>
                            <div id="food-report-options">
                                <select class="history-field" id="food-report-metric" aria-label="Nutrient" onchange="renderFoodBreakdown()">
                                    <option value="calories">Calories</option>
                                    <option value="protein">Protein</option>
                                    <option value="carbs">Total carbs</option>
                                    <option value="fats">Fat</option>
                                    <option value="fiber">Fiber</option>
                                    <option value="sugar">Sugar</option>
                                </select>
                                <span id="food-report-days"></span>
                            </div>
                            <div id="food-report-body" aria-live="polite"></div>
                        </div>
                    </div>

                    <details class="card report-fold nut-graph-card" id="ins-protein-card">
                        <summary><span class="prog-icon is-mint" aria-hidden="true">${svgIcon('chart-column')}</span>Protein by day${svgIcon('chevron-down')}</summary>
                        <div class="card-head">
                            <span class="nut-range-pill" id="ins-protein-target">goal 150 g</span>
                        </div>
                        <div class="chart-kpis nut-kpi-2" id="ins-protein-kpis"></div>
                        <div class="chart nut-chart-stage" id="ins-protein-chart"></div>
                        <div class="chart-legend nut-legend"><span><i style="background:var(--protein)"></i>90% or more</span><span><i class="is-soft-pro"></i>Below 90%</span><span><i class="is-dash"></i>Target</span></div>
                        <div class="nut-chart-callout hidden" id="ins-protein-callout" aria-live="polite"></div>
                    </details>

                    <div class="stat-tiles" id="tip-day-summary">
                        <div class="tile streak">
                            <div class="k">Logging streak</div>
                            <div class="v"><span id="streak-count">0</span> <small id="streak-unit">days</small></div>
                            <div class="s">Best: <span id="streak-best">0</span><span id="streak-best-unit"> days</span></div>
                        </div>
                        <div class="tile today">
                            <div class="k"><span id="dash-day-label">Eaten today</span></div>
                            <div class="v"><span id="dash-cal">0</span> <small>kcal</small></div>
                            <div class="s"><span id="dash-protein">0</span>g protein · <span id="dash-remaining">0</span> kcal left</div>
                        </div>
                    </div>

                    <div class="card span-full insights-card" id="nutrition-insights-card">
                        <div class="card-head insights-card-head">
                            <div class="min-w-0">
                                <h3 class="card-title"><span>Meal tips</span></h3>
                                <p class="tiny muted mt-0.5">Based on your food log</p>
                            </div>
                            <span class="insights-count-pill num hidden" id="nutrition-insights-count"></span>
                        </div>
                        <div id="nutrition-insights-list" class="daily-insights-list"></div>
                        <button type="button" id="nutrition-insights-toggle" class="btn btn-soft btn-sm btn-block insights-expand-btn hidden" onclick="toggleNutritionInsightsExpanded()" aria-expanded="false" aria-controls="nutrition-insights-list">
                            <span id="nutrition-insights-toggle-text">Show more tips</span>
                            <span class="chevron-wrap">${svgIcon('chevron-down')}</span>
                        </button>
                    </div>

                    <div class="card span-full nut-graph-card" id="ins-tdee-card">
                        <div class="card-head nut-tdee-head">
                            <div class="nut-head-left min-w-0 flex-1">
                                <span class="nut-head-ico is-amber" aria-hidden="true">${svgIcon('activity')}</span>
                                <div class="min-w-0 flex-1">
                                    <div class="nut-head-title-row">
                                        <h3 class="card-title"><span>Daily Calorie Burn</span></h3>
                                        <span class="badge shrink-0" id="ins-tdee-confidence">Learning</span>
                                    </div>
                                    <p class="tiny muted mt-0.5">Estimated from your meals and weigh-ins</p>
                                </div>
                            </div>
                        </div>
                        <div class="chart-kpis nut-kpi-2x2" id="ins-tdee-kpis"></div>
                        <div id="ins-checkin-banner" class="coaching-banner hidden">
                            <div class="min-w-0 flex-1">
                                <b class="small block">Review your weekly targets</b>
                                <span class="tiny muted">Use your recent meals and weight trend to adjust your calorie and nutrient goals.</span>
                            </div>
                            <div class="coaching-banner-actions">
                                <button type="button" class="btn btn-primary btn-sm" onclick="acceptCoachingCheckIn()">Update goals</button>
                                <button type="button" class="btn btn-soft btn-sm" onclick="dismissCoachingCheckIn()">Dismiss</button>
                            </div>
                        </div>
                        <details class="report-fold">
                            <summary>Burn chart &amp; estimate details${svgIcon('chevron-down')}</summary>
                            <div class="chart nut-chart-stage" id="ins-tdee-chart"></div>
                            <div class="chart-legend nut-legend" id="ins-tdee-legend"><span><i class="is-line-amber"></i>Daily Burn</span><span><i class="is-ring-emerald"></i>Daily Eaten</span><span><i class="is-dash"></i>Profile Est.</span></div>
                            <div class="nut-chart-callout hidden" id="ins-tdee-callout" aria-live="polite"></div>
                            <p class="small muted mt-2" id="ins-tdee-note">Learned from your logged meals and weight trend.</p>
                        </details>
                    </div>

                    <div class="card span-full micro-advisor-card nut-graph-card" id="ins-micro-advisor-card">
                        <div class="card-head micro-advisor-head">
                            <div class="nut-head-left min-w-0 flex-1">
                                <span class="nut-head-ico is-mint" aria-hidden="true">${svgIcon('shield-check')}</span>
                                <div class="min-w-0">
                                    <h3 class="card-title"><span id="ins-micro-advisor-title">Vitamins &amp; minerals</span></h3>
                                    <p class="tiny muted mt-0.5" id="micro-score-sub">How well your meals cover 25 essential nutrients</p>
                                </div>
                            </div>
                            <div class="micro-score-pill micro-score-gauge shrink-0" aria-label="Micronutrient completeness score">
                                <svg class="micro-score-svg" viewBox="0 0 56 56" aria-hidden="true">
                                    <circle class="micro-score-track" cx="28" cy="28" r="23" fill="none" stroke-width="5"></circle>
                                    <circle id="micro-score-ring-arc" class="micro-score-arc is-ok" cx="28" cy="28" r="23" fill="none" stroke-width="5" stroke-linecap="round" stroke-dasharray="144.51" stroke-dashoffset="144.51" transform="rotate(-90 28 28)"></circle>
                                </svg>
                                <div class="micro-score-center">
                                    <b class="num" id="micro-score-value">0%</b>
                                    <span>Score</span>
                                </div>
                            </div>
                        </div>
                        <div class="micro-status-strip" id="micro-status-strip" role="group" aria-label="Filter vitamins and minerals by status">
                            <button type="button" class="micro-stat-pill is-ok" id="micro-filter-ok" onclick="toggleMicroBarsFilter('ok')" aria-pressed="false"><b id="micro-met-count">0</b> on track</button>
                            <button type="button" class="micro-stat-pill is-low" id="micro-filter-low" onclick="toggleMicroBarsFilter('low')" aria-pressed="false"><b id="micro-low-count">0</b> low</button>
                            <button type="button" class="micro-stat-pill is-ul" id="micro-filter-ul" onclick="toggleMicroBarsFilter('ul')" aria-pressed="false"><b id="micro-ul-count">0</b> too high</button>
                        </div>
                        <div id="micro-bars-grid" class="micro-bars-grid"></div>
                        <button type="button" id="micro-bars-toggle" class="btn btn-soft btn-sm btn-block insights-expand-btn hidden" onclick="toggleMicroBarsExpanded()" aria-expanded="false" aria-controls="micro-bars-grid">
                            <span id="micro-bars-toggle-text">Show all vitamins &amp; minerals</span>
                            <span class="chevron-wrap">${svgIcon('chevron-down')}</span>
                        </button>
                        <details class="report-fold" id="micro-gaps-section">
                            <summary>Food suggestions${svgIcon('chevron-down')}</summary>
                            <p class="small muted" id="micro-gaps-head">Tap Add to log a food.</p>
                            <div id="micro-gaps-list" class="micro-gaps-list"></div>
                            <button type="button" id="micro-gaps-toggle" class="btn btn-soft btn-sm btn-block insights-expand-btn hidden" onclick="toggleMicroGapsExpanded()" aria-expanded="false" aria-controls="micro-gaps-list">
                                <span id="micro-gaps-toggle-text">Show more nutrient gaps</span>
                                <span class="chevron-wrap">${svgIcon('chevron-down')}</span>
                            </button>
                        </details>
                    </div>

                    <div class="card span-full nut-collapsible-card is-collapsed" id="ins-averages-card">
                        <button type="button" class="nut-collapse-head" id="ins-averages-toggle" onclick="toggleNutritionCard('ins-averages-card')" aria-expanded="false" aria-controls="ins-averages-body">
                            <div class="nut-collapse-title-wrap">
                                <h3 class="card-title">${svgIcon('calendar-range')}<span>Nutrient averages</span></h3>
                                <span class="tiny muted nut-collapse-sub" id="ins-averages-sub">7D &amp; 30D averages vs goals</span>
                            </div>
                            <span class="nut-collapse-chev" aria-hidden="true">${svgIcon('chevron-down')}</span>
                        </button>
                        <div id="ins-averages-body" class="nut-collapse-body hidden">
                            <div class="overflow-x-auto">
                                <table class="table averages-table">
                                    <thead>
                                        <tr>
                                            <th>Nutrient</th>
                                            <th class="text-right">Range</th>
                                            <th class="text-right">7D</th>
                                            <th class="text-right">30D</th>
                                            <th class="text-right">Goal</th>
                                        </tr>
                                    </thead>
                                    <tbody id="ins-averages-tbody"></tbody>
                                </table>
                            </div>
                        </div>
                    </div>

                    <div class="card nut-graph-card" id="ins-bal-card">
                        <div class="card-head">
                            <div class="nut-head-left">
                                <span class="nut-head-ico is-burn" aria-hidden="true">${svgIcon('scale-balanced')}</span>
                                <h3 class="card-title"><span>Eaten vs Burned</span></h3>
                            </div>
                            <span class="nut-range-pill" id="ins-bal-sub">completed days</span>
                        </div>
                        <div class="chart-kpis nut-kpi-3" id="ins-bal-kpis"></div>
                        <div class="chart nut-chart-stage" id="ins-bal-chart"></div>
                        <div class="chart-legend nut-legend" id="ins-bal-legend"><span><i style="background:var(--ink-kcal)"></i>Eaten</span><span><i style="background:var(--burn)"></i>Burned</span><span><i class="is-ghost-pill"></i>No comparison</span></div>
                        <div class="nut-chart-callout hidden" id="ins-bal-callout" aria-live="polite"></div>
                    </div>

                    <div class="card nut-graph-card hidden" id="ins-steps-card">
                        <div class="card-head">
                            <div class="nut-head-left">
                                <span class="nut-head-ico is-cyan" aria-hidden="true">${svgIcon('shoe-prints')}</span>
                                <h3 class="card-title"><span>Steps</span></h3>
                            </div>
                            <span class="nut-range-pill" id="ins-steps-avg"></span>
                        </div>
                        <div class="chart-kpis nut-kpi-3" id="ins-steps-kpis"></div>
                        <div class="chart nut-chart-stage" id="ins-steps-chart"></div>
                        <div class="chart-legend nut-legend"><span><i style="background:var(--water)"></i>10k+</span><span><i class="is-soft-steps"></i>Under 10k</span><span><i class="is-dash"></i>10k goal</span></div>
                        <div class="nut-chart-callout hidden" id="ins-steps-callout" aria-live="polite"></div>
                    </div>

                    <div class="card nut-collapsible-card is-collapsed" id="ins-summary-card">
                        <button type="button" class="nut-collapse-head" id="ins-summary-toggle" onclick="toggleNutritionCard('ins-summary-card')" aria-expanded="false" aria-controls="weekly-report">
                            <div class="nut-collapse-title-wrap">
                                <h3 class="card-title"><span id="weekly-report-title">Last 7 days</span></h3>
                                <span class="tiny muted nut-collapse-sub" id="weekly-report-preview">Period summary</span>
                            </div>
                            <span class="nut-collapse-chev" aria-hidden="true">${svgIcon('chevron-down')}</span>
                        </button>
                        <div class="detail-list nut-collapse-body hidden" id="weekly-report"></div>
                    </div>

                    <div class="card nut-collapsible-card is-collapsed" id="ins-fasting-card">
                        <div class="nut-fast-compact-head">
                            <button type="button" class="nut-collapse-head flex-1" id="ins-fasting-toggle" onclick="toggleNutritionCard('ins-fasting-card')" aria-expanded="false" aria-controls="ins-fasting-body">
                                <div class="nut-collapse-title-wrap">
                                    <h3 class="card-title"><span>Fasting Timer</span></h3>
                                    <span class="tiny muted nut-collapse-sub" id="fasting-compact-summary">16:8 · Ready to start</span>
                                </div>
                                <span class="nut-collapse-chev" aria-hidden="true">${svgIcon('chevron-down')}</span>
                            </button>
                            <button type="button" id="fasting-quick-btn" class="btn btn-primary btn-sm shrink-0" onclick="toggleFastingState()">Start fast</button>
                        </div>
                        <div id="ins-fasting-body" class="nut-collapse-body hidden">
                            <div class="flex items-center justify-end gap-2 mb-3">
                                <button type="button" id="fasting-edit-start-btn" class="icon-btn hidden" onclick="editFastingStartTime()" aria-label="Edit fast start time" title="Edit start time">${svgIcon('pen')}</button>
                                <select id="fasting-target-select" onchange="changeFastingProtocol(this.value)" class="select" style="width:auto;min-height:36px;font-size:13.5px" aria-label="Fasting protocol">
                                    <option value="14">14:10</option>
                                    <option value="16">16:8</option>
                                    <option value="18">18:6</option>
                                    <option value="20">20:4</option>
                                    <option value="24">24 h</option>
                                </select>
                            </div>
                            <div class="fast-wrap">
                                <div class="fast-ring">
                                    <svg viewBox="0 0 80 80" aria-hidden="true">
                                        <defs><linearGradient id="grad-fast" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--fiber)"/><stop offset="1" style="stop-color:var(--ink-kcal)"/></linearGradient></defs>
                                        <circle cx="40" cy="40" r="34" stroke="var(--surface-3)"/>
                                        <circle id="fasting-progress-ring" cx="40" cy="40" r="34" stroke="url(#grad-fast)" stroke-dasharray="213.6" stroke-dashoffset="213.6" stroke-linecap="round" style="transition:stroke-dashoffset .5s"/>
                                    </svg>
                                    <div class="center"><span id="fasting-percent-display">0%</span></div>
                                </div>
                                <div class="flex-1 min-w-0 space-y-2">
                                    <div><p class="small muted">Status</p><p id="fasting-status-text" class="font-outfit text-lg font-bold">Eating window</p></div>
                                    <div><p class="small muted">Elapsed</p><p id="fasting-time-display" class="font-outfit text-lg font-bold num">00h 00m 00s</p></div>
                                </div>
                            </div>
                            <button type="button" id="fasting-toggle-btn" onclick="toggleFastingState()" class="btn btn-primary btn-block mt-4">Start fast</button>
                            <div id="fasting-history-list" class="detail-list mt-3"></div>
                        </div>
                    </div>
                </div>
            </section>

            <!-- ===================== PROGRESS ===================== -->
            <section id="tab-content-progress" class="tab-panel hidden">
                <div class="underline-tabs" id="progress-subtab-bar" role="tablist" aria-label="Progress view">
                    <button type="button" role="tab" aria-selected="true" aria-controls="sub-panel-weight" onclick="setProgressSubTab('weight')" id="sub-tab-weight-btn" class="is-active">Weight</button>
                    <button type="button" role="tab" aria-selected="false" aria-controls="sub-panel-strength" onclick="setProgressSubTab('strength')" id="sub-tab-strength-btn">Strength</button>
                    <button type="button" role="tab" aria-selected="false" aria-controls="sub-panel-calories" onclick="setProgressSubTab('calories')" id="sub-tab-calories-btn">Calories</button>
                </div>
                <!-- Weight Sub-Panel -->
                <div id="sub-panel-weight" role="tabpanel" aria-labelledby="sub-tab-weight-btn" class="progress-grid">
                    <div class="card span-full prog-hero-card" id="weight-trend-card">
                        <div class="card-head">
                            <div class="prog-card-title-row">
                                <span class="prog-icon is-mint" aria-hidden="true">${svgIcon('chart-line')}</span>
                                <h3 class="card-title"><span>Weight trend</span></h3>
                            </div>
                            <span class="prog-rate-pill hidden" id="weight-trend-rate"></span>
                        </div>
                        <div class="chart-kpis prog-kpi-strip" id="weight-kpis"></div>
                        <div class="chart" id="weight-chart"></div>
                        <div class="chart-legend"><span><i style="background:var(--carbs);border-radius:50%"></i>Weigh-ins</span><span><i style="background:var(--ink-kcal);height:2.5px;width:14px"></i>Trend</span><span id="weight-goal-legend" class="hidden"><i style="background:transparent;border:1.5px dashed var(--muted);width:12px;height:0;border-radius:0"></i>Goal</span><button type="button" id="weight-proj-legend" class="hidden" aria-controls="weight-chart" aria-pressed="false" onclick="toggleWeightForecast()"><i></i>Forecast</button></div>
                        <p class="small muted hidden" id="weight-bodyfat" style="margin:8px 0"></p>
                        <details class="report-fold" id="weight-explanation">
                            <summary>Trend &amp; goal details${svgIcon('chevron-down')}</summary>
                            <p class="small muted">The green line smooths out daily changes. The dots show the weights you logged.</p>
                            <div class="prog-goal-progress hidden" id="weight-goal-progress"></div>
                        </details>
                    </div>

                    <div class="card prog-scale-card" id="log-weight-card">
                        <div class="card-head">
                            <div class="prog-card-title-row">
                                <span class="prog-icon is-mint" aria-hidden="true">${svgIcon('weight-scale')}</span>
                                <div>
                                    <h3 class="card-title"><span>Log weight</span></h3>
                                    <span class="log-previous" id="weight-last-hint"></span>
                                </div>
                            </div>
                            <div class="prog-weight-head-right">
                                <span class="unit-pill-switch" id="prog-weight-unit-seg" role="group" aria-label="Weight unit">
                                    <button type="button" data-unit="lbs" class="is-active" onclick="switchAppWeightUnit('lbs')">lbs</button>
                                    <button type="button" data-unit="kg" onclick="switchAppWeightUnit('kg')">kg</button>
                                </span>
                            </div>
                        </div>
                        <form class="weight-log-form" onsubmit="event.preventDefault(); logCurrentWeight()">
                            <div class="weight-log-row">
                                <label>Date<input type="date" id="weight-log-date" class="input" aria-label="Weigh-in date" required></label>
                                <div><label for="weight-log-input">Weight</label><div class="input-unit prog-weight-field">
                                    <input type="number" id="weight-log-input" step="0.1" inputmode="decimal" required placeholder="Weight" class="input" aria-label="Weight">
                                    <button type="button" id="weight-input-unit-label" class="unit-inline-toggle" onclick="toggleAppWeightUnit()" title="Tap to switch lbs / kg" aria-label="Switch weight unit">lbs</button>
                                </div></div>
                            </div>
                            <div class="weight-nudge-chips" id="weight-nudge-chips" role="group" aria-label="Quick adjust weight from last weigh-in">
                                <button type="button" class="chip" onclick="nudgeWeightLogInput(-0.5)">−0.5</button>
                                <button type="button" class="chip" onclick="nudgeWeightLogInput(-0.1)">−0.1</button>
                                <button type="button" class="chip is-same" onclick="nudgeWeightLogInput(0)">Same</button>
                                <button type="button" class="chip" onclick="nudgeWeightLogInput(0.1)">+0.1</button>
                                <button type="button" class="chip" onclick="nudgeWeightLogInput(0.5)">+0.5</button>
                            </div>
                            <button type="submit" class="btn btn-primary btn-block">Save weigh-in</button>
                        </form>
                    </div>

                    <div class="card prog-collapsible-card is-collapsed" id="goal-simulator-card">
                        <button type="button" class="prog-collapse-head" id="goal-simulator-toggle" onclick="toggleProgressCard('goal-simulator-card')" aria-expanded="false" aria-controls="goal-simulator-body">
                            <span class="prog-icon is-mint" aria-hidden="true">${svgIcon('bullseye')}</span>
                            <div class="prog-collapse-title-wrap">
                                <div class="flex items-center gap-2 flex-wrap">
                                    <h3 class="card-title"><span>Weight Goal Planner</span></h3>
                                    <span id="goal-sim-zone" class="pace-zone-badge is-maintenance hidden">Maintenance</span>
                                </div>
                                <span class="tiny muted prog-collapse-sub" id="goal-planner-summary">Set a target weight to plan your weekly pace</span>
                            </div>
                            <span class="prog-collapse-chev" aria-hidden="true">${svgIcon('chevron-down')}</span>
                        </button>
                        <div id="goal-simulator-body" class="prog-collapse-body hidden">
                            <form class="flex gap-2" onsubmit="event.preventDefault(); calculateGoalEstimate()">
                                <div class="input-unit flex-1">
                                    <input type="number" id="goal-weight-input" step="0.1" inputmode="decimal" placeholder="Goal weight" class="input" oninput="if (typeof renderGoalSimulator === 'function') renderGoalSimulator()" aria-label="Goal weight">
                                    <button type="button" id="goal-weight-unit-label" class="unit-inline-toggle" onclick="toggleAppWeightUnit()" title="Tap to switch lbs / kg" aria-label="Switch goal weight unit">lbs</button>
                                </div>
                                <button type="submit" class="btn btn-soft">Update</button>
                            </form>
                            <div id="goal-sim-controls" class="goal-sim-controls hidden">
                                <div class="seg seg-compact" id="goal-sim-mode-seg" role="group" aria-label="Planning mode">
                                    <button type="button" id="goal-sim-mode-pace" class="is-active" onclick="setGoalSimMode('pace')">By pace</button>
                                    <button type="button" id="goal-sim-mode-date" onclick="setGoalSimMode('date')">By target date</button>
                                </div>
                                <div id="goal-sim-pace-wrap">
                                    <div class="pace-preset-chips" id="goal-sim-pace-presets" role="group" aria-label="Quick weekly pace presets">
                                        <button type="button" class="chip" data-pace="0.30" onclick="setGoalSimPacePreset(0.30)">Gentle</button>
                                        <button type="button" class="chip is-active" data-pace="0.50" onclick="setGoalSimPacePreset(0.50)">Balanced</button>
                                        <button type="button" class="chip" data-pace="0.80" onclick="setGoalSimPacePreset(0.80)">Faster</button>
                                    </div>
                                    <div class="goal-sim-slider-row tiny muted">
                                        <span>Weekly pace</span>
                                        <b id="goal-sim-pace-label" class="num">0.5%/wk</b>
                                    </div>
                                    <input type="range" id="goal-sim-pace-slider" class="goal-sim-range" min="0.15" max="1.20" step="0.05" value="0.50" oninput="onGoalSimPaceInput(this.value)" aria-label="Weekly pace percentage of bodyweight">
                                </div>
                                <div id="goal-sim-date-wrap" class="hidden">
                                    <div class="field">
                                        <label for="goal-sim-date-input">Target date</label>
                                        <input type="date" id="goal-sim-date-input" class="input" onchange="onGoalSimDateChange(this.value)">
                                    </div>
                                </div>
                                <div id="goal-sim-refeed-row" class="flex items-center justify-between gap-2 hidden">
                                    <span class="tiny muted">Higher-calorie days / wk</span>
                                    <div class="seg seg-compact" id="goal-sim-refeed-seg" role="group" aria-label="Higher-calorie days per week">
                                        <button type="button" data-refeed="0" class="is-active" onclick="setGoalSimRefeedDays(0)">0</button>
                                        <button type="button" data-refeed="1" onclick="setGoalSimRefeedDays(1)">1</button>
                                        <button type="button" data-refeed="2" onclick="setGoalSimRefeedDays(2)">2</button>
                                    </div>
                                </div>
                                <div id="goal-sim-macros" class="goal-sim-macros"></div>
                                <p id="goal-sim-refeed-note" class="tiny muted hidden"></p>
                                <p id="goal-sim-warning" class="tiny hidden" style="color:var(--danger)"></p>
                                <button type="button" id="goal-sim-apply-btn" class="btn btn-primary btn-sm btn-block" onclick="applyGoalSimulationTargets()">Use these daily goals</button>
                            </div>
                            <div id="goal-weight-result" class="hidden mt-3 space-y-2 small">
                                <div class="flex justify-between"><span class="muted">Current</span><b id="goal-current-weight">--</b></div>
                                <div class="flex justify-between"><span class="muted">Goal</span><b id="goal-target-weight" style="color:var(--ink-kcal)">--</b></div>
                                <div class="flex justify-between"><span class="muted">Difference</span><b id="goal-weight-diff">--</b></div>
                                <div class="flex justify-between pt-2" style="border-top:1px solid var(--line)"><span class="muted">Estimated time</span><b id="goal-eta" class="text-right">--</b></div>
                                <p class="tiny faint">Based on your chosen pace, recent trend, or calorie goal.</p>
                            </div>
                        </div>
                    </div>

                    <details class="card report-fold span-full" id="measurements-card">
                        <summary><span class="prog-icon is-mint" aria-hidden="true">${svgIcon('ruler')}</span>Body measurements${svgIcon('chevron-down')}</summary>
                        <div class="card-head">
                            <span class="small muted">Body fat, lean mass &amp; waist</span>
                            <span class="unit-pill-switch" id="meas-unit-seg" role="group" aria-label="Measurement unit">
                                <button type="button" data-unit="cm" class="is-active" onclick="switchTapeUnit('cm')">cm</button>
                                <button type="button" data-unit="in" onclick="switchTapeUnit('in')">in</button>
                            </span>
                        </div>
                        <div id="meas-navy-result" class="meas-navy-result" aria-live="polite"></div>
                        <button type="button" id="meas-form-toggle" class="btn btn-soft btn-sm btn-block insights-expand-btn" onclick="toggleMeasurementsForm()" aria-expanded="false" aria-controls="meas-form-fields">
                            <span id="meas-form-toggle-text">Add measurements</span>
                            <span class="chevron-wrap">${svgIcon('chevron-down')}</span>
                        </button>
                        <form class="meas-form hidden" id="meas-form-fields" onsubmit="event.preventDefault(); saveBodyMeasurement()">
                            <div class="meas-grid">
                                <div class="field">
                                    <label for="meas-date">Date</label>
                                    <input type="date" id="meas-date" class="input" aria-label="Measurement date">
                                </div>
                                <div class="field">
                                    <label for="meas-waist">Waist</label>
                                    <div class="input-unit">
                                        <input type="number" id="meas-waist" step="0.1" min="0" inputmode="decimal" placeholder="80" class="input" oninput="if (typeof previewNavyBodyFat === 'function') previewNavyBodyFat()">
                                        <span class="meas-unit-lbl">cm</span>
                                    </div>
                                </div>
                                <div class="field">
                                    <label for="meas-neck">Neck</label>
                                    <div class="input-unit">
                                        <input type="number" id="meas-neck" step="0.1" min="0" inputmode="decimal" placeholder="38" class="input" oninput="if (typeof previewNavyBodyFat === 'function') previewNavyBodyFat()">
                                        <span class="meas-unit-lbl">cm</span>
                                    </div>
                                </div>
                                <div class="field">
                                    <label for="meas-hip">Hip</label>
                                    <div class="input-unit">
                                        <input type="number" id="meas-hip" step="0.1" min="0" inputmode="decimal" placeholder="96" class="input" oninput="if (typeof previewNavyBodyFat === 'function') previewNavyBodyFat()">
                                        <span class="meas-unit-lbl">cm</span>
                                    </div>
                                </div>
                                <div class="field">
                                    <label for="meas-chest">Chest</label>
                                    <div class="input-unit">
                                        <input type="number" id="meas-chest" step="0.1" min="0" inputmode="decimal" placeholder="100" class="input">
                                        <span class="meas-unit-lbl">cm</span>
                                    </div>
                                </div>
                                <div class="field">
                                    <label for="meas-arm">Arm</label>
                                    <div class="input-unit">
                                        <input type="number" id="meas-arm" step="0.1" min="0" inputmode="decimal" placeholder="35" class="input">
                                        <span class="meas-unit-lbl">cm</span>
                                    </div>
                                </div>
                            </div>
                            <button type="submit" class="btn btn-primary btn-block">Save measurements</button>
                        </form>
                        <div id="meas-history-list" class="meas-history-list mt-3"></div>
                    </details>

                    <div class="card prog-collapsible-card is-collapsed" id="weight-history-card">
                        <button type="button" class="prog-collapse-head" id="weight-history-toggle" onclick="toggleProgressCard('weight-history-card')" aria-expanded="false" aria-controls="weight-history-body">
                            <span class="prog-icon is-sky" aria-hidden="true">${svgIcon('clock-rotate-left')}</span>
                            <div class="prog-collapse-title-wrap">
                                <h3 class="card-title"><span>Weigh-in history</span></h3>
                                <span class="tiny muted prog-collapse-sub" id="weight-history-summary">No weigh-ins logged yet</span>
                            </div>
                            <span class="prog-collapse-chev" aria-hidden="true">${svgIcon('chevron-down')}</span>
                        </button>
                        <div id="weight-history-body" class="prog-collapse-body hidden">
                            <div class="history-summary prog-tile-weight">
                                <div class="prog-tile-head">
                                    <span class="prog-tile-ico is-mint" aria-hidden="true">${svgIcon('weight-scale')}</span>
                                    <div class="k">Weight change</div>
                                </div>
                                <div class="v" id="weight-change-summary">--</div>
                                <div class="s" id="weight-change-sub">Log 2+ weigh-ins to see trend</div>
                            </div>
                            <div id="weight-history-list" class="max-h-[320px] overflow-y-auto"></div>
                        </div>
                    </div>

                    <div class="card prog-collapsible-card is-collapsed" id="weekly-averages-card">
                        <button type="button" class="prog-collapse-head" id="weekly-averages-toggle" onclick="toggleProgressCard('weekly-averages-card')" aria-expanded="false" aria-controls="weekly-averages-body">
                            <span class="prog-icon is-sky" aria-hidden="true">${svgIcon('calendar-week')}</span>
                            <div class="prog-collapse-title-wrap">
                                <h3 class="card-title"><span>Weekly averages</span></h3>
                                <span class="tiny muted prog-collapse-sub" id="weekly-averages-summary">Week-by-week weight averages</span>
                            </div>
                            <span class="prog-collapse-chev" aria-hidden="true">${svgIcon('chevron-down')}</span>
                        </button>
                        <div id="weekly-averages-body" class="prog-collapse-body hidden">
                            <div class="overflow-x-auto">
                                <table class="table">
                                    <thead><tr><th>Week</th><th class="text-center">Average</th><th class="text-right">Change</th></tr></thead>
                                    <tbody id="weekly-averages-table-body"></tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Strength Sub-Panel -->
                <div id="sub-panel-strength" role="tabpanel" aria-labelledby="sub-tab-strength-btn" class="hidden progress-grid">
                    <div class="card span-full space-y-3" id="lift-tracker-card">
                        <div class="card-head">
                            <div class="prog-card-title-row min-w-0">
                                <span class="prog-icon is-amber" aria-hidden="true">${svgIcon('trophy')}</span>
                                <h3 class="card-title"><span>Log a lift</span></h3>
                            </div>
                            <span class="unit-pill-switch" id="lift-weight-unit-seg" role="group" aria-label="Lift weight unit">
                                <button type="button" data-unit="lbs" class="is-active" onclick="switchAppWeightUnit('lbs')">lbs</button>
                                <button type="button" data-unit="kg" onclick="switchAppWeightUnit('kg')">kg</button>
                            </span>
                        </div>
                        <form class="space-y-2" onsubmit="event.preventDefault(); logLiftEntry()">
                            <div class="lift-form-grid">
                                <div class="field lift-name-field">
                                    <div class="lift-label-row">
                                        <label for="lift-name-select">Exercise</label>
                                        <span class="tiny muted" id="lift-count-hint">48 exercises</span>
                                    </div>
                                    <details class="lift-filters">
                                        <summary>Filter by muscle group${svgIcon('chevron-down')}</summary>
                                        <div class="lift-cat-chips" id="lift-cat-chips" role="group" aria-label="Filter lifts by muscle group">
                                            <button type="button" class="chip is-active" data-cat="all" onclick="filterLiftCategory('all')">All</button>
                                            <button type="button" class="chip" data-cat="chest" onclick="filterLiftCategory('chest')">Chest</button>
                                            <button type="button" class="chip" data-cat="legs" onclick="filterLiftCategory('legs')">Legs</button>
                                            <button type="button" class="chip" data-cat="back" onclick="filterLiftCategory('back')">Back</button>
                                            <button type="button" class="chip" data-cat="shoulders" onclick="filterLiftCategory('shoulders')">Shoulders</button>
                                            <button type="button" class="chip" data-cat="arms" onclick="filterLiftCategory('arms')">Arms</button>
                                            <button type="button" class="chip" data-cat="core" onclick="filterLiftCategory('core')">Core</button>
                                        </div>
                                    </details>
                                    <select id="lift-name-select" class="select" onchange="onLiftSelectChange(this.value)">
                                        <optgroup label="Chest">
                                            <option value="Bench Press">Bench Press</option>
                                            <option value="Incline Bench Press">Incline Bench Press</option>
                                            <option value="Dumbbell Bench Press">Dumbbell Bench Press</option>
                                            <option value="Incline Dumbbell Press">Incline Dumbbell Press</option>
                                            <option value="Decline Bench Press">Decline Bench Press</option>
                                            <option value="Chest Dip">Chest Dip</option>
                                            <option value="Cable Chest Fly">Cable Chest Fly</option>
                                            <option value="Machine Chest Press">Machine Chest Press</option>
                                        </optgroup>
                                        <optgroup label="Legs &amp; Glutes">
                                            <option value="Back Squat">Back Squat</option>
                                            <option value="Front Squat">Front Squat</option>
                                            <option value="Goblet Squat">Goblet Squat</option>
                                            <option value="Deadlift">Deadlift</option>
                                            <option value="Sumo Deadlift">Sumo Deadlift</option>
                                            <option value="Romanian Deadlift">Romanian Deadlift</option>
                                            <option value="Leg Press">Leg Press</option>
                                            <option value="Bulgarian Split Squat">Bulgarian Split Squat</option>
                                            <option value="Walking Lunge">Walking Lunge</option>
                                            <option value="Hip Thrust">Hip Thrust</option>
                                            <option value="Leg Extension">Leg Extension</option>
                                            <option value="Leg Curl">Leg Curl</option>
                                            <option value="Calf Raise">Calf Raise</option>
                                        </optgroup>
                                        <optgroup label="Back">
                                            <option value="Barbell Row">Barbell Row</option>
                                            <option value="Dumbbell Row">Dumbbell Row</option>
                                            <option value="Pendlay Row">Pendlay Row</option>
                                            <option value="Weighted Pull-Up">Weighted Pull-Up</option>
                                            <option value="Weighted Chin-Up">Weighted Chin-Up</option>
                                            <option value="Lat Pulldown">Lat Pulldown</option>
                                            <option value="Seated Cable Row">Seated Cable Row</option>
                                            <option value="T-Bar Row">T-Bar Row</option>
                                        </optgroup>
                                        <optgroup label="Shoulders">
                                            <option value="Overhead Press">Overhead Press</option>
                                            <option value="Dumbbell Shoulder Press">Dumbbell Shoulder Press</option>
                                            <option value="Arnold Press">Arnold Press</option>
                                            <option value="Lateral Raise">Lateral Raise</option>
                                            <option value="Rear Delt Fly">Rear Delt Fly</option>
                                            <option value="Face Pull">Face Pull</option>
                                        </optgroup>
                                        <optgroup label="Arms">
                                            <option value="Barbell Curl">Barbell Curl</option>
                                            <option value="Dumbbell Curl">Dumbbell Curl</option>
                                            <option value="Hammer Curl">Hammer Curl</option>
                                            <option value="Preacher Curl">Preacher Curl</option>
                                            <option value="Tricep Pushdown">Tricep Pushdown</option>
                                            <option value="Overhead Tricep Extension">Overhead Tricep Extension</option>
                                            <option value="Skull Crusher">Skull Crusher</option>
                                        </optgroup>
                                        <optgroup label="Core &amp; Olympic">
                                            <option value="Power Clean">Power Clean</option>
                                            <option value="Clean &amp; Jerk">Clean &amp; Jerk</option>
                                            <option value="Snatch">Snatch</option>
                                            <option value="Cable Crunch">Cable Crunch</option>
                                            <option value="Weighted Plank">Weighted Plank</option>
                                            <option value="Farmer's Walk">Farmer's Walk</option>
                                        </optgroup>
                                        <optgroup label="Custom">
                                            <option value="__custom__">Custom lift…</option>
                                        </optgroup>
                                    </select>
                                    <input type="text" id="lift-custom-name" class="input hidden mt-1.5" placeholder="Enter lift name" maxlength="40" aria-label="Custom lift name">
                                </div>
                                <div class="field">
                                    <label for="lift-weight-input">Weight</label>
                                    <div class="input-unit">
                                        <input type="number" id="lift-weight-input" class="input" step="0.5" min="1" inputmode="decimal" placeholder="185" oninput="previewLift1RM()">
                                        <button type="button" id="lift-unit-label" class="unit-inline-toggle" onclick="toggleAppWeightUnit()" title="Tap to switch lbs / kg" aria-label="Switch lift weight unit">lbs</button>
                                    </div>
                                </div>
                                <div class="field">
                                    <label for="lift-reps-input">Reps</label>
                                    <input type="number" id="lift-reps-input" class="input" min="1" max="30" step="1" value="5" inputmode="numeric" oninput="previewLift1RM()">
                                </div>
                            </div>
                            <div class="lift-rep-chips" id="lift-rep-chips" role="group" aria-label="Quick reps presets">
                                <span class="tiny muted shrink-0">Quick reps</span>
                                <button type="button" class="chip" data-reps="3" onclick="setQuickLiftReps(3)">3</button>
                                <button type="button" class="chip is-active" data-reps="5" onclick="setQuickLiftReps(5)">5</button>
                                <button type="button" class="chip" data-reps="8" onclick="setQuickLiftReps(8)">8</button>
                                <button type="button" class="chip" data-reps="10" onclick="setQuickLiftReps(10)">10</button>
                                <button type="button" class="chip" data-reps="12" onclick="setQuickLiftReps(12)">12</button>
                            </div>
                            <div class="lift-submit-row">
                                <span id="lift-1rm-preview" class="tiny muted num">Enter weight &amp; reps to see your estimated max</span>
                                <button type="submit" class="btn btn-primary btn-block">${svgIcon('plus')}<span>Save lift</span></button>
                            </div>
                        </form>
                        <details class="report-fold">
                            <summary>Personal bests &amp; history${svgIcon('chevron-down')}</summary>
                            <div id="lift-pr-grid" class="lift-pr-grid"></div>
                            <div id="lift-chart-wrap" class="lift-chart-wrap pt-1">
                                <div class="flex items-center justify-between gap-2 mb-1">
                                    <span class="tiny muted" id="lift-chart-title">Estimated max</span>
                                    <span class="tiny num muted" id="lift-chart-bw-ratio"></span>
                                </div>
                                <div class="chart" id="lift-1rm-chart"></div>
                            </div>
                            <div id="lift-history-list" class="max-h-[220px] overflow-y-auto"></div>
                        </details>
                    </div>

                    <div class="card space-y-3" id="strength-checkin-card">
                        <div class="prog-card-title-row">
                            <span class="prog-icon is-coral" aria-hidden="true">${svgIcon('heart-pulse')}</span>
                            <div>
                                <h3 class="card-title"><span>How did your workout feel?</span></h3>
                                <p class="tiny muted mt-0.5">Compare with your last workout.</p>
                            </div>
                        </div>
                        <div class="rating-grid prog-feel-grid">
                            <button type="button" onclick="setStrengthCheckRating(1)" id="strength-btn-up" class="rating up"><span class="feel-ico is-mint">${svgIcon('arrow-trend-up')}</span><span>Stronger</span></button>
                            <button type="button" onclick="setStrengthCheckRating(0)" id="strength-btn-same" class="rating same is-active"><span class="feel-ico is-amber">${svgIcon('arrow-right')}</span><span>Same</span></button>
                            <button type="button" onclick="setStrengthCheckRating(-1)" id="strength-btn-down" class="rating down"><span class="feel-ico is-coral">${svgIcon('arrow-trend-down')}</span><span>Weaker</span></button>
                        </div>
                        <div class="field">
                            <label for="strength-check-notes">Notes (optional)</label>
                            <textarea id="strength-check-notes" rows="2" placeholder="e.g. Bench felt strong, deadlift up 5 lbs" class="textarea" style="min-height:60px"></textarea>
                        </div>
                        <button type="button" onclick="saveStrengthCheckIn()" class="btn btn-primary btn-block">Save check-in</button>
                    </div>
                    <div class="card" id="strength-trend-card">
                        <div class="card-head">
                            <div class="prog-card-title-row">
                                <span class="prog-icon is-coral" aria-hidden="true">${svgIcon('heart-pulse')}</span>
                                <h3 class="card-title"><span>Workout ratings</span></h3>
                            </div>
                        </div>
                        <div class="chart" id="strength-chart"></div>
                        <canvas id="strength-chart-canvas" class="hidden"></canvas>
                    </div>
                    <div class="card span-full prog-collapsible-card is-collapsed" id="strength-history-card">
                        <button type="button" class="prog-collapse-head" id="strength-history-toggle" onclick="toggleProgressCard('strength-history-card')" aria-expanded="false" aria-controls="strength-history-body">
                            <span class="prog-icon is-sky" aria-hidden="true">${svgIcon('clock-rotate-left')}</span>
                            <div class="prog-collapse-title-wrap">
                                <h3 class="card-title"><span>Check-in history</span></h3>
                                <span class="tiny muted prog-collapse-sub" id="strength-history-summary">No check-ins in this period yet</span>
                            </div>
                            <span class="prog-collapse-chev" aria-hidden="true">${svgIcon('chevron-down')}</span>
                        </button>
                        <div id="strength-history-body" class="prog-collapse-body hidden">
                            <div class="history-summary prog-tile-strength">
                                <div class="prog-tile-head">
                                    <span class="prog-tile-ico is-amber" aria-hidden="true">${svgIcon('dumbbell')}</span>
                                    <div class="k">Workout strength</div>
                                </div>
                                <div class="v" id="strength-change-summary">--</div>
                                <div class="s" id="strength-change-sub">Log a lift or workout feel</div>
                            </div>
                            <div id="strength-inputs-list" class="max-h-[320px] overflow-y-auto"></div>
                        </div>
                    </div>
                </div>

                <!-- Calories Sub-Panel -->
                <div id="sub-panel-calories" role="tabpanel" aria-labelledby="sub-tab-calories-btn" class="hidden progress-grid">
                    <div class="card span-full prog-hero-card" id="cal-trend-card">
                        <div class="card-head">
                            <div class="prog-card-title-row min-w-0">
                                <span class="prog-icon is-coral" aria-hidden="true">${svgIcon('fire')}</span>
                                <div class="min-w-0">
                                    <h3 class="card-title"><span>Daily calories</span></h3>
                                    <p class="tiny muted mt-0.5">Daily intake vs 7-day average</p>
                                </div>
                            </div>
                            <span class="prog-meta-pill shrink-0" id="cal-trend-avg">Avg: --</span>
                        </div>
                        <div class="chart" id="calorie-trend-chart"></div>
                        <div class="chart-legend"><span><i style="background:var(--protein)"></i>Protein</span><span><i style="background:var(--carbs)"></i>Carbs</span><span><i style="background:var(--fat)"></i>Fat</span><span><i style="background:var(--text);height:2px;width:14px"></i>7-day average</span></div>
                    </div>
                    <div class="card span-full" id="cal-heatmap-card">
                        <div class="card-head">
                            <div class="prog-card-title-row min-w-0">
                                <span class="prog-icon is-amber" aria-hidden="true">${svgIcon('calendar-days')}</span>
                                <div class="min-w-0">
                                    <h3 class="card-title"><span>Last four weeks</span></h3>
                                    <p class="tiny muted mt-0.5">Tap any day to jump to its food log</p>
                                </div>
                            </div>
                            <span class="prog-rate-pill shrink-0" id="cal-heatmap-summary"></span>
                        </div>
                        <div class="heat-weekdays" id="cal-heatmap-weekdays" aria-hidden="true"></div>
                        <div class="heat" id="weekly-cal-heatmap"></div>
                        <div class="prog-heat-legend tiny muted">
                            <span><i style="background:rgba(43,122,75,.34)"></i>Under goal</span>
                            <span><i style="background:var(--ink-kcal)"></i>On target</span>
                            <span><i style="background:rgba(196,142,46,.62)"></i>Over goal</span>
                        </div>
                    </div>
                </div>
            </section>
        </main>
    </div>
</div>

<!-- MOBILE ONE-HANDED FLOATING LOG BUTTON & 5-DESTINATION BOTTOM NAV -->
<button type="button" onclick="openLogSheet()" id="mb-log" class="nav-fab" aria-haspopup="dialog" aria-controls="modal-log" aria-label="Log food, water, exercise or weight">${svgIcon('plus')}</button>

<nav class="bottom-nav" id="bottom-nav" aria-label="Main">
    <div class="inner" id="bottom-nav-inner">
        <div class="nav-glass-pill" id="nav-glass-pill" aria-hidden="true"><span class="nav-glass-sheen"></span></div>
        <button type="button" onclick="switchTab('nutrition')" id="mb-nutrition" class="nav-btn is-active">${svgIcon('house')}<span>Today</span></button>
        <button type="button" onclick="switchTab('diary')" id="mb-diary" class="nav-btn">${svgIcon('book-open')}<span>Diary</span></button>
        <button type="button" onclick="switchTab('dashboard')" id="mb-dashboard" class="nav-btn">${svgIcon('chart-simple')}<span>Nutrition</span></button>
        <button type="button" onclick="switchTab('progress')" id="mb-progress" class="nav-btn">${svgIcon('arrow-trend-up')}<span>Progress</span></button>
        <button type="button" onclick="switchTab('settings')" id="mb-settings" class="nav-btn">${svgIcon('user-circle')}<span>Profile</span></button>
    </div>
</nav>

<div id="mf-chart-tooltip" class="mf-chart-tooltip hidden" role="tooltip" aria-hidden="true"></div>
<div id="toast-container" aria-live="polite"></div>
<div id="game-pop" class="game-pop hidden">
    <div id="game-pop-medal" aria-hidden="true"></div>
    <div class="game-pop-copy" role="status" aria-atomic="true">
        <span id="game-pop-kicker"></span>
        <strong id="game-pop-title"></strong>
        <span id="game-pop-desc" class="sr-only"></span>
        <span id="game-pop-meta" class="sr-only"></span>
    </div>
    <button type="button" id="game-pop-more" onclick="dismissGamePop(true)" aria-label="View badges">View</button>
    <button type="button" id="game-pop-ok" onclick="dismissGamePop()" aria-label="Dismiss badge">${svgIcon('xmark')}</button>
</div>

<!-- ==================== OVERLAYS ==================== -->

<!-- 1. FIRST-RUN SETUP -->
<div id="modal-welcome" class="overlay hidden" role="dialog" aria-modal="true" aria-labelledby="welcome-title" aria-describedby="welcome-intro">
    <div class="welcome-panel">
        <div class="welcome-art">
            <div class="welcome-brand"><img src="icons/icon.svg" alt="" width="32" height="32">MacroFlow</div>
            ${welcomeBowlSvg()}
            <p class="welcome-privacy">${svgIcon('shield-check')}Your profile stays on this device</p>
        </div>
        <form class="welcome-form" novalidate onsubmit="event.preventDefault(); submitWelcomeStep()" oninput="renderWelcomePreview()">
            <div class="welcome-scroll" id="welcome-scroll">
                <div class="welcome-progress">
                    <ol aria-label="Setup progress">
                        <li id="welcome-step-details" aria-current="step"><span>1</span>Details</li>
                        <li id="welcome-step-goals"><span>2</span>Goals</li>
                    </ol>
                    <button type="button" class="welcome-close" onclick="closeWelcome()" aria-label="Close setup">${svgIcon('xmark')}</button>
                </div>
                <h2 id="welcome-title" tabindex="-1">Your details</h2>
                <p id="welcome-intro">MacroFlow uses these details to estimate your daily calorie and nutrient targets.</p>
                <div id="welcome-details" class="welcome-fields">
                    <div class="grid-2">
                        <div class="field">
                            <label for="welcome-age">Age</label>
                            <div class="input-unit"><input type="number" id="welcome-age" min="13" max="100" required inputmode="numeric" class="input" placeholder="30" aria-describedby="welcome-age-error"><span>years</span></div>
                            <p class="welcome-error" id="welcome-age-error"></p>
                        </div>
                        <div class="field"><label for="welcome-sex">Sex</label><select id="welcome-sex" class="select"><option value="female">Female</option><option value="male">Male</option></select></div>
                    </div>
                    <div class="field">
                        <label for="welcome-height-cm" id="welcome-height-label">Height</label>
                        <div class="welcome-measure">
                            <div id="welcome-metric-height">
                                <input type="number" id="welcome-height-cm" min="120" max="230" required inputmode="numeric" class="input" placeholder="175" aria-label="Height in centimeters" aria-describedby="welcome-height-error">
                            </div>
                            <div class="grid-2 hidden" id="welcome-us-height">
                                <div class="input-unit"><input type="number" id="welcome-height-ft" min="3" max="7" required inputmode="numeric" class="input" placeholder="5" aria-label="Height in feet" aria-describedby="welcome-height-error"><span>ft</span></div>
                                <div class="input-unit"><input type="number" id="welcome-height-in" min="0" max="11" inputmode="numeric" class="input" placeholder="0" aria-label="Additional inches" aria-describedby="welcome-height-error"><span>in</span></div>
                            </div>
                            <div class="welcome-units" id="welcome-height-unit-pill" role="group" aria-label="Height unit">
                                <button type="button" data-unit="cm" onclick="setWelcomeHeightUnit('cm')">cm</button>
                                <button type="button" data-unit="ft" onclick="setWelcomeHeightUnit('ft')">ft / in</button>
                            </div>
                        </div>
                        <p class="welcome-error" id="welcome-height-error"></p>
                    </div>
                    <div class="field">
                        <label for="welcome-weight-kg" id="welcome-weight-label">Weight</label>
                        <div class="welcome-measure">
                            <div id="welcome-weight-kg-wrap">
                                <input type="number" id="welcome-weight-kg" min="27" max="320" step="0.1" required inputmode="decimal" class="input" placeholder="75" aria-label="Weight in kilograms" aria-describedby="welcome-weight-error">
                            </div>
                            <div class="hidden" id="welcome-weight-lb-wrap">
                                <input type="number" id="welcome-weight-lb" min="60" max="700" step="0.1" required inputmode="decimal" class="input" placeholder="165" aria-label="Weight in pounds" aria-describedby="welcome-weight-error">
                            </div>
                            <div class="welcome-units" id="welcome-weight-unit-pill" role="group" aria-label="Weight unit">
                                <button type="button" data-unit="kg" onclick="setWelcomeWeightUnit('kg')">kg</button>
                                <button type="button" data-unit="lbs" onclick="setWelcomeWeightUnit('lbs')">lb</button>
                            </div>
                        </div>
                        <p class="welcome-error" id="welcome-weight-error"></p>
                    </div>
                </div>
                <div id="welcome-goals" class="welcome-fields hidden">
                    <div class="field"><label for="welcome-goal">Goal</label><select id="welcome-goal" class="select">
                        <optgroup label="Fat Loss">
                            <option value="aggressive">Faster weight loss (−25%)</option>
                            <option value="moderate_loss">Moderate weight loss (−20%)</option>
                            <option value="recomp">Lose fat, keep muscle (−15%)</option>
                            <option value="mild_cut">Gradual weight loss (−10%)</option>
                        </optgroup>
                        <optgroup label="Maintain &amp; Rebuild">
                            <option value="maintenance">Maintain weight (0%)</option>
                            <option value="reverse_diet">Reverse diet (+3%)</option>
                        </optgroup>
                        <optgroup label="Muscle Gain &amp; Bulking">
                            <option value="slow_bulk">Gradual muscle gain (+5%)</option>
                            <option value="lean_bulk">Lean muscle gain (+10%)</option>
                            <option value="bulk">Bulking (+15%)</option>
                            <option value="aggressive_bulk">Aggressive bulk (+20%)</option>
                        </optgroup>
                    </select></div>
                    <div class="grid-2">
                        <div class="field"><label for="welcome-activity">Activity level</label><select id="welcome-activity" class="select">
                            <option value="sedentary">Sedentary</option>
                            <option value="light">1–3 days/week</option>
                            <option value="moderate">3–5 days/week</option>
                            <option value="very">Very active</option>
                            <option value="extreme">Athlete</option>
                        </select></div>
                        <div class="field"><label for="welcome-diet-style">Diet style</label><select id="welcome-diet-style" class="select">
                            <option value="balanced" selected>Balanced</option>
                            <option value="high_protein">High protein</option>
                            <option value="low_carb">Low carb</option>
                            <option value="keto">Keto</option>
                            <option value="plant_forward">Plant-forward</option>
                        </select></div>
                    </div>
                    <div class="field">
                        <label for="welcome-goal-weight">Goal weight <span>(optional)</span></label>
                        <div class="input-unit"><input type="number" id="welcome-goal-weight" step="0.1" inputmode="decimal" class="input" placeholder="Leave blank to skip" aria-describedby="welcome-goal-error"><button type="button" id="welcome-goal-weight-unit" class="unit-inline-toggle" onclick="toggleWelcomeWeightUnit()" title="Switch weight units" aria-label="Switch weight units">kg</button></div>
                        <p class="welcome-error" id="welcome-goal-error" aria-live="polite"></p>
                    </div>
                </div>
                <div id="welcome-result" aria-live="polite"></div>
            </div>
            <div class="welcome-actions">
                <button type="button" class="welcome-secondary" id="welcome-skip" onclick="skipWelcome()">Skip for now</button>
                <button type="button" class="welcome-secondary hidden" id="welcome-back" onclick="showWelcomeStep('details')">${svgIcon('arrow-left')}Back</button>
                <button type="submit" class="welcome-primary" id="welcome-next">Continue${svgIcon('arrow-right')}</button>
                <button type="submit" class="welcome-primary hidden" id="welcome-apply" disabled>Save &amp; start${svgIcon('check')}</button>
            </div>
        </form>
    </div>
</div>

<!-- 2. LOG SHEET (+ button) -->
<div id="modal-log" class="overlay hidden" role="dialog" aria-modal="true" aria-labelledby="log-title">
    <div class="overlay-backdrop" onclick="closeLogSheet()"></div>
    <div class="sheet sheet-flex log-sheet">
        <div class="sheet-sticky-top log-sticky-head">
            <button type="button" class="grabber-hit" tabindex="-1" onclick="closeLogSheet()" aria-label="Dismiss log menu"><span class="grabber"></span></button>
            <div class="sheet-head log-sheet-head">
                <button type="button" id="log-sheet-back-btn" class="icon-btn sheet-nav-pill" onclick="closeLogSheet()" aria-label="Back">${svgIcon('arrow-left')}</button>
                <div class="log-head-center min-w-0 flex-1">
                    <div class="log-title-row">
                        <h3 id="log-title">Log</h3>
                    </div>
                    <div class="log-context"><p id="log-sheet-date">Today</p><span id="log-sheet-budget" class="log-budget-pill hidden"></span></div>
                </div>
                <button type="button" id="log-sheet-close-btn" class="icon-btn sheet-close-pill" onclick="closeLogSheet()" aria-label="Close">${svgIcon('xmark')}</button>
            </div>
            <div class="seg" id="log-meal-seg" role="group" aria-label="Meal">
                <button type="button" data-meal="breakfast" onclick="setLogSheetMeal('breakfast')">Breakfast</button>
                <button type="button" data-meal="lunch" onclick="setLogSheetMeal('lunch')">Lunch</button>
                <button type="button" data-meal="dinner" onclick="setLogSheetMeal('dinner')">Dinner</button>
                <button type="button" data-meal="snacks" onclick="setLogSheetMeal('snacks')">Snacks</button>
            </div>
        </div>
        <div class="sheet-scroll-body" id="log-sheet-scroll-body">
            <div class="log-hero-row">
                <div class="log-search-field">
                    <button type="button" class="log-search-open" aria-label="Search 63,000+ foods" onclick="logSheetAction('search')">${svgIcon('magnifying-glass')}<span>Search foods</span></button>
                    <button type="button" class="log-search-mic" onclick="logSheetAction('voice')" aria-label="Speak your meal" title="Speak your meal">${svgIcon('microphone')}</button>
                </div>
                <button type="button" class="action act-big act-scan log-scan-pill" onclick="logSheetAction('scan')" aria-label="Scan barcode">
                    <span class="act-art" aria-hidden="true">${svgIcon('barcode')}</span>
                    <span class="act-lbl">Scan</span>
                </button>
            </div>
            <button type="button" class="action act-big act-photo ai-key-only log-ai-photo-bar" onclick="logSheetAction('photo')">
                <span class="act-art" aria-hidden="true">${svgIcon('camera')}</span>
                <span class="act-txt"><span class="act-lbl">Snap a photo</span><span class="act-sub">AI meal scan</span></span>
                <span class="faint" aria-hidden="true">${svgIcon('chevron-right')}</span>
            </button>
            <div class="log-grid log-grid-c log-dock-4">
                <button type="button" class="action act-small act-describe" onclick="logSheetAction('describe')"><span class="act-ico">${svgIcon('keyboard')}</span><span class="act-lbl">Describe</span></button>
                <button type="button" class="action act-small act-quick" onclick="logSheetAction('quick')"><span class="act-ico">${svgIcon('bolt')}</span><span class="act-lbl">Quick add</span></button>
                <button type="button" class="action act-small act-custom" onclick="logSheetAction('custom')"><span class="act-ico">${svgIcon('pen')}</span><span class="act-lbl">New food</span></button>
                <button type="button" class="action act-small act-move" id="log-move-btn" onclick="toggleLogMoveChoices()" aria-expanded="false" aria-controls="log-move-choices" aria-label="Weight / Exercise"><span class="act-ico">${svgIcon('dumbbell')}</span><span class="act-lbl">Activity</span><span class="act-chev" aria-hidden="true">${svgIcon('chevron-down')}</span></button>
            </div>
            <div class="log-move-choices hidden" id="log-move-choices">
                <button type="button" class="chip log-move-ex" onclick="logSheetAction('exercise')"><span class="lm-ico" aria-hidden="true">${svgIcon('person-running')}</span><span>Log exercise</span></button>
                <button type="button" class="chip log-move-wt" onclick="logSheetAction('weight')"><span class="lm-ico" aria-hidden="true">${svgIcon('weight-scale')}</span><span>Log weight</span></button>
            </div>
            <div class="log-water-quick">
                <span class="log-water-lbl">
                    <span class="log-water-ico" aria-hidden="true">${svgIcon('droplet')}</span>
                    <span class="log-water-meta">
                        <span class="log-water-title">Water</span>
                        <span id="log-water-live" class="log-water-sub">0 / 3,000 ml</span>
                    </span>
                </span>
                <div class="log-water-btns">
                    <button type="button" id="log-water-minus" class="chip log-water-minus hidden" onclick="addWater(-250)" aria-label="Remove 250 ml water" title="Remove 250 ml">−</button>
                    <button type="button" class="chip" onclick="addWater(250)" aria-label="Add 250 ml of water">+250</button>
                    <button type="button" class="chip" onclick="addWater(500)" aria-label="Add 500 ml of water">+500</button>
                </div>
            </div>
            <div id="log-sheet-recent"></div>
            <div class="log-shortcuts-section" id="log-shortcuts-section">
                <button type="button" class="log-more-tools-toggle" id="log-more-tools-toggle" onclick="toggleLogMoreTools()" aria-expanded="false" aria-controls="log-more-tools-body">
                    <span class="min-w-0 text-left">
                        <b>More tools</b>
                        <span class="tiny muted block">Recipes · Daily routine · Meal plan · Health</span>
                    </span>
                    <span class="log-more-chev" aria-hidden="true">${svgIcon('chevron-down')}</span>
                </button>
                <div id="log-more-tools-body" class="log-shortcuts-grid hidden">
                    <button type="button" class="routine-shortcut-row" onclick="logSheetAction('routine')">
                        <span class="fi sm" aria-hidden="true">${svgIcon('repeat')}</span>
                        <span class="min-w-0 flex-1 text-left"><b>Daily routine</b><span class="tiny muted block">Auto-log vitamins &amp; staples</span></span>
                        <span class="faint">${svgIcon('chevron-right')}</span>
                    </button>
                    <button type="button" class="routine-shortcut-row" onclick="logSheetAction('recipes')">
                        <span class="fi sm" aria-hidden="true">${svgIcon('pot-food')}</span>
                        <span class="min-w-0 flex-1 text-left"><b>Recipes &amp; meal prep</b><span class="tiny muted block">Log servings or weighed grams</span></span>
                        <span class="faint">${svgIcon('chevron-right')}</span>
                    </button>
                    <button type="button" class="routine-shortcut-row" onclick="logSheetAction('planner')">
                        <span class="fi sm" aria-hidden="true">${svgIcon('calendar-check')}</span>
                        <span class="min-w-0 flex-1 text-left"><b>Meal plan &amp; templates</b><span class="tiny muted block">Apply a full day in 1 tap</span></span>
                        <span class="faint">${svgIcon('chevron-right')}</span>
                    </button>
                    <button type="button" class="routine-shortcut-row" onclick="logSheetAction('health')">
                        <span class="fi sm" id="log-sheet-health-icon" aria-hidden="true">${svgIcon('apple')}</span>
                        <span class="min-w-0 flex-1 text-left"><b id="log-sheet-health-label">Apple Health Hub</b><span id="log-sheet-health-sub" class="tiny muted block">Auto-sync, import &amp; write-back</span></span>
                        <span class="faint">${svgIcon('chevron-right')}</span>
                    </button>
                </div>
            </div>
        </div>
        <div class="sheet-sticky-bottom log-sheet-footer">
            <button type="button" id="log-sheet-close-footer" class="btn btn-soft log-sheet-back-btn" onclick="closeLogSheet()">
                ${svgIcon('arrow-left')}<span id="log-sheet-back-label">Back to Today</span>
            </button>
        </div>
    </div>
</div>

<div id="modal-meal-history" class="overlay hidden" role="dialog" aria-modal="true" aria-labelledby="history-title">
    <div class="overlay-backdrop" onclick="closeMealHistory()"></div>
    <div class="sheet sheet-flex">
        <div class="sheet-sticky-top">
            <div class="sheet-head">
                <button type="button" class="icon-btn" onclick="backMealHistory()" aria-label="Back">${svgIcon('arrow-left')}</button>
                <h3 id="history-title">Past meals</h3>
                <button type="button" class="icon-btn" onclick="closeMealHistory()" aria-label="Close">${svgIcon('xmark')}</button>
            </div>
            <div id="history-filters" class="history-fields">
                <input id="history-query" class="history-field" type="search" placeholder="Search foods" aria-label="Search past meals" oninput="filterMealHistory()">
                <select id="history-filter" class="history-field" aria-label="Filter by meal" onchange="filterMealHistory()">
                    <option value="">All meals</option>
                    <option value="breakfast">Breakfast</option><option value="lunch">Lunch</option>
                    <option value="dinner">Dinner</option><option value="snacks">Snacks</option>
                </select>
            </div>
            <button type="button" id="history-scope" class="history-link hidden" onclick="clearHistoryScope()"></button>
            <div id="history-destination" class="history-fields hidden">
                <label>Add to<select class="history-field" id="history-meal" onchange="updateHistoryTotals()">
                    <option value="breakfast">Breakfast</option><option value="lunch">Lunch</option>
                    <option value="dinner">Dinner</option><option value="snacks">Snacks</option>
                </select></label>
                <label>Date<input id="history-date" type="date" class="history-field" onchange="updateHistoryTotals()"></label>
            </div>
        </div>
        <div class="sheet-scroll-body" id="history-results"></div>
        <div class="sheet-scroll-body hidden" id="history-review"></div>
        <div class="sheet-sticky-bottom hidden" id="history-footer">
            <div id="history-totals" aria-live="polite"></div>
            <div class="history-actions">
                <button type="button" class="btn btn-soft" id="history-plan" onclick="saveReviewedPlan()">Plan for later</button>
                <button type="button" class="btn btn-primary" id="history-add" onclick="addHistoryMeal()">Add to diary</button>
            </div>
        </div>
    </div>
</div>

<!-- 3. ADD FOOD (full screen / desktop modal) -->
<div id="modal-food-search" class="screen hidden" role="dialog" aria-modal="true" aria-labelledby="food-search-title">
    <div class="screen-head">
        <button type="button" class="icon-btn" onclick="backFromFoodSearch()" aria-label="Back">${svgIcon('arrow-left')}</button>
        <h2 id="food-search-title">Add food</h2>
        <span id="search-budget-pill" class="log-budget-pill search-budget-pill hidden"></span>
    </div>
    <div class="screen-body" id="search-scroll">
        <div class="screen-inner">
            <div class="seg" id="search-meal-seg" role="group" aria-label="Meal">
                <button type="button" data-meal="breakfast" onclick="setSearchMeal('breakfast')">Breakfast</button>
                <button type="button" data-meal="lunch" onclick="setSearchMeal('lunch')">Lunch</button>
                <button type="button" data-meal="dinner" onclick="setSearchMeal('dinner')">Dinner</button>
                <button type="button" data-meal="snacks" onclick="setSearchMeal('snacks')">Snacks</button>
            </div>
            <div id="search-macro-hint" class="search-macro-hint hidden" aria-live="polite"></div>

            <form class="search-box" onsubmit="event.preventDefault(); triggerMainSearch()" role="search">
                ${svgIcon('magnifying-glass')}
                <input type="search" id="food-search-input" oninput="onFoodSearchInput(this)" enterkeyhint="search" autocomplete="off" placeholder="Search 63,000+ Indian &amp; world foods" aria-label="Search foods or enter a barcode" aria-describedby="search-help">
                <button type="button" id="food-search-clear-btn" class="search-clear-btn hidden" onclick="clearFoodSearchInput()" aria-label="Clear search">${svgIcon('xmark')}</button>
                <button class="btn btn-primary btn-sm search-submit-btn" type="submit" aria-label="Search">${svgIcon('arrow-right')}</button>
            </form>
            <div id="search-recent-chips" class="search-recent-chips hidden" role="group" aria-label="Recent searches"></div>

            <div class="search-toolbar">
                <button type="button" id="search-filter-toggle" aria-expanded="false" aria-controls="search-options-panel" onclick="toggleSearchOptions()">
                    ${svgIcon('sliders')}<span id="search-filter-label">Filters</span>${svgIcon('chevron-down')}
                </button>
                <label class="check"><input type="checkbox" id="enable-multi-add" onchange="toggleMultiAddMode(this.checked)">Select several</label>
            </div>
            <div id="search-active-filters" class="hidden">
                <span id="search-filter-summary" aria-live="polite"></span>
                <button type="button" onclick="resetSearchFilters()" aria-label="Clear food and cuisine filters">Clear ${svgIcon('xmark')}</button>
            </div>
            <div id="search-options-panel" class="hidden">
                <p class="list-label">Food type &amp; nutrition</p>
                <div class="filter-chips" id="search-filter-chips" role="group" aria-label="Filter or sort foods">
                    <button type="button" class="filter-chip is-active" data-filter="all" onclick="setSearchDensityFilter('all')">All</button>
                    <button type="button" class="filter-chip" data-filter="usuals" onclick="setSearchDensityFilter('usuals')">Usuals</button>
                    <button type="button" class="filter-chip" data-filter="packaged" onclick="setSearchDensityFilter('packaged')">Packaged</button>
                    <button type="button" class="filter-chip" data-filter="high_protein" onclick="setSearchDensityFilter('high_protein')">High protein / kcal</button>
                    <button type="button" class="filter-chip" data-filter="high_fiber" onclick="setSearchDensityFilter('high_fiber')">High fiber</button>
                    <button type="button" class="filter-chip" data-filter="low_carb" onclick="setSearchDensityFilter('low_carb')">Low carb</button>
                    <button type="button" class="filter-chip" data-filter="custom" onclick="setSearchDensityFilter('custom')">My foods</button>
                </div>

                <p class="list-label">Cuisine</p>
                <div class="filter-chips cuisine-chips" id="search-cuisine-chips" role="group" aria-label="Filter by cuisine">
                    <button type="button" class="filter-chip cuisine-chip is-active" data-cuisine="all" aria-pressed="true" onclick="setSearchCuisineFilter('all')">All cuisines</button>
                    <button type="button" class="filter-chip cuisine-chip" data-cuisine="Indian" aria-pressed="false" onclick="setSearchCuisineFilter('Indian')">Indian</button>
                    <button type="button" class="filter-chip cuisine-chip" data-cuisine="East Asian" aria-pressed="false" onclick="setSearchCuisineFilter('East Asian')">East Asian</button>
                    <button type="button" class="filter-chip cuisine-chip" data-cuisine="Southeast Asian" aria-pressed="false" onclick="setSearchCuisineFilter('Southeast Asian')">Southeast Asian</button>
                    <button type="button" class="filter-chip cuisine-chip" data-cuisine="South Asian" aria-pressed="false" onclick="setSearchCuisineFilter('South Asian')">South Asian</button>
                    <button type="button" class="filter-chip cuisine-chip" data-cuisine="Middle Eastern" aria-pressed="false" onclick="setSearchCuisineFilter('Middle Eastern')">Middle Eastern</button>
                    <button type="button" class="filter-chip cuisine-chip" data-cuisine="European" aria-pressed="false" onclick="setSearchCuisineFilter('European')">European</button>
                    <button type="button" class="filter-chip cuisine-chip" data-cuisine="African" aria-pressed="false" onclick="setSearchCuisineFilter('African')">African</button>
                    <button type="button" class="filter-chip cuisine-chip" data-cuisine="Latin American &amp; Caribbean" aria-pressed="false" onclick="setSearchCuisineFilter('Latin American &amp; Caribbean')">Latin &amp; Caribbean</button>
                    <button type="button" class="filter-chip cuisine-chip" data-cuisine="North American &amp; Oceanian" aria-pressed="false" onclick="setSearchCuisineFilter('North American &amp; Oceanian')">N. America &amp; Oceania</button>
                    <button type="button" class="filter-chip cuisine-chip" data-cuisine="Global Staple" aria-pressed="false" onclick="setSearchCuisineFilter('Global Staple')">Basics</button>
                </div>

                <details class="options">
                    <summary><span>${svgIcon('filter', 'mr-2')}Food sources</span><span class="chevron-wrap">${svgIcon('chevron-down')}</span></summary>
                    <div class="opts">
                        <label class="check"><input type="checkbox" id="source-toggle-staples" onchange="onSearchSourceToggleChange()" checked>Built-in foods</label>
                        <label class="check"><input type="checkbox" id="source-toggle-custom" onchange="onSearchSourceToggleChange()" checked>My foods</label>
                        <label class="check"><input type="checkbox" id="source-toggle-off" onchange="onSearchSourceToggleChange()" checked>Open Food Facts</label>
                        <label class="check"><input type="checkbox" id="source-toggle-usda" onchange="onSearchSourceToggleChange()" checked>USDA FoodData Central</label>
                        <label class="check ai-key-only"><input type="checkbox" id="source-toggle-ai" onchange="onSearchSourceToggleChange()" checked>AI suggestions</label>
                    </div>
                </details>

                <button type="button" id="search-show-results" onclick="toggleSearchOptions(false)">Show results</button>
            </div>

            <div class="action-grid">
                <button type="button" class="quick" onclick="openScannerModal()"><span class="qi green">${svgIcon('barcode')}</span>Scan</button>
                <button type="button" class="quick ai-key-only" onclick="triggerVisionUpload()"><span class="qi amber">${svgIcon('camera')}</span>Photo</button>
                <button type="button" class="quick" onclick="openDescribeModal()"><span class="qi teal">${svgIcon('wand-magic-sparkles')}</span>Describe</button>
                <button type="button" class="quick" onclick="openQuickLogModal()"><span class="qi rose">${svgIcon('bolt')}</span>Quick add</button>
                <button type="button" class="quick" onclick="openCustomFoodModal()"><span class="qi blue">${svgIcon('pen')}</span>Create</button>
                <button type="button" class="quick" id="food-search-new-recipe-btn" onclick="openRecipeBuilderModal()"><span class="qi">${svgIcon('pot-food')}</span>Recipes</button>
            </div>

            <p id="search-help"></p>
            <div id="smart-search-debug" class="hidden small muted px-1"></div>

            <div id="often-logged-panel">
                <div id="saved-meals-list"></div>
                <p class="list-label mb-2" id="often-logged-header">Your usuals</p>
                <div id="often-logged-list"></div>
            </div>
            <div id="search-results-container"></div>
            <div id="search-ai-results"></div>

            <div id="multi-add-floating-bar" class="multi-bar hidden">
                <span>${svgIcon('list-check', 'mr-2')}<span id="multi-add-count-badge">0</span> selected</span>
                <button type="button" id="multi-review" onclick="reviewSelectedFoods()" class="btn btn-sm">Review foods</button>
            </div>
            <div id="search-quick-done-bar" class="search-done-bar hidden" role="status" aria-live="polite">
                <span class="search-done-info">${svgIcon('circle-check')}<span id="search-quick-done-text">1 added</span></span>
                <button type="button" class="btn btn-sm search-done-btn" onclick="closeFoodSearchModal()">Done</button>
            </div>
        </div>
    </div>
</div>

<!-- 4. FOOD REVIEW -->
<div id="modal-food-review" class="overlay hidden" role="dialog" aria-modal="true" aria-labelledby="review-name">
    <div class="overlay-backdrop" onclick="closeFoodReview()"></div>
    <div class="sheet sheet-flex review-sheet">
        <div class="sheet-sticky-top review-sticky-top">
            <button type="button" class="grabber-hit" aria-label="Drag down to close"><span class="grabber"></span></button>
            <div class="review-head">
                <img id="review-image" class="review-img hidden" alt="">
                <span id="review-icon-badge" class="review-icon-badge shrink-0" aria-hidden="true"></span>
                <div class="flex-1 min-w-0">
                    <div class="flex flex-wrap gap-1.5 mb-1" id="review-badges"></div>
                    <h3 id="review-name" class="review-name">Food</h3>
                    <p id="review-brand" class="small muted mt-0.5"></p>
                </div>
                <div class="flex items-center gap-1 shrink-0">
                    <button type="button" id="review-fav-btn" class="icon-btn result-fav" onclick="toggleReviewFavorite()" aria-label="Pin to Usuals" title="Pin to Usuals">${svgIcon('star')}</button>
                    <button type="button" class="icon-btn sheet-close-pill" onclick="closeFoodReview()" aria-label="Close">${svgIcon('xmark')}</button>
                </div>
            </div>
        </div>
        <div class="sheet-scroll-body review-scroll-body">
            <div class="sheet-body">
                <div class="field">
                    <label for="review-amount">How much?</label>
                    <div class="amount-row">
                        <button type="button" class="stepper" onclick="stepReviewAmount(-1)" aria-label="Less">−</button>
                        <input id="review-amount" class="input" type="number" inputmode="decimal" min="0" step="any" oninput="renderFoodReview()">
                        <select id="review-unit" class="select" onchange="onReviewUnitChange()" aria-label="Unit"></select>
                        <button type="button" class="stepper" onclick="stepReviewAmount(1)" aria-label="More">+</button>
                    </div>
                    <div id="review-scale-pills" class="recipe-scale-pills hidden"></div>
                    <div id="review-fit-pills" class="fit-macro-pills hidden"></div>
                    <p id="review-amount-hint" class="tiny faint"></p>
                    <div id="personal-portion" class="hidden">
                        <button type="button" id="bowl-open" class="history-link" onclick="openBowlEditor()" aria-expanded="false" aria-controls="bowl-editor">${svgIcon('bowl-food')}<span id="bowl-link">Save my portion</span></button>
                        <div class="hidden" id="bowl-editor">
                            <label for="bowl-grams">Weight in grams without the bowl</label>
                            <div class="bowl-measure">
                                <input class="input" id="bowl-grams" type="number" inputmode="decimal" min="0.01" max="2000" step="any" oninput="previewBowlWeight()">
                                <button type="button" id="bowl-save" class="btn btn-soft" onclick="saveBowlWeight()">Save</button>
                            </div>
                            <small id="bowl-impact" aria-live="polite"></small>
                            <div class="bowl-choices">
                                <button type="button" onclick="closeBowlEditor()">Cancel</button>
                                <button type="button" class="hidden" id="bowl-forget" onclick="forgetBowl()">Forget my bowl</button>
                            </div>
                        </div>
                    </div>
                </div>
                <div>
                    <div class="nutri-summary">
                        <div class="nutri kcal"><b id="review-kcal">0</b><span>kcal</span></div>
                        <div class="nutri"><b id="review-protein">0</b><small>g</small><span>Protein</span></div>
                        <div class="nutri"><b id="review-carbs">0</b><small>g</small><span>Carbs</span></div>
                        <div class="nutri"><b id="review-fats">0</b><small>g</small><span>Fat</span></div>
                    </div>
                    <div class="nutri-sub-row">
                        <span>Fiber <b id="review-fiber">0</b>g</span>
                        <span>Sugar <b id="review-sugar">0</b>g</span>
                        <span>Sat fat <b id="review-satfat">0</b>g</span>
                    </div>
                </div>
                <div id="review-day-impact" class="review-day-impact hidden" aria-live="polite"></div>
                <div id="review-note" class="note hidden"></div>
                <div class="seg" id="review-meal-seg" role="group" aria-label="Meal">
                    <button type="button" data-meal="breakfast" onclick="setReviewMeal('breakfast')">Breakfast</button>
                    <button type="button" data-meal="lunch" onclick="setReviewMeal('lunch')">Lunch</button>
                    <button type="button" data-meal="dinner" onclick="setReviewMeal('dinner')">Dinner</button>
                    <button type="button" data-meal="snacks" onclick="setReviewMeal('snacks')">Snacks</button>
                </div>
                <div class="review-repeat-row">
                    <label class="check" style="min-height:32px;flex:1">
                        <input type="checkbox" id="review-repeat-daily" onchange="onReviewRepeatToggle(this.checked)">
                        <span>Add automatically on a schedule</span>
                    </label>
                    <select id="review-repeat-schedule" class="select recurring-select hidden" aria-label="Repeat schedule">
                        <option value="daily">Every day</option>
                        <option value="weekdays">Weekdays</option>
                        <option value="weekends">Weekends</option>
                        <option value="training">Training days</option>
                        <option value="rest">Rest days</option>
                    </select>
                </div>
            </div>
        </div>
        <div class="sheet-sticky-bottom sheet-actions review-sticky-bottom">
            <button type="button" class="btn btn-ghost" onclick="showReviewLabel()" style="flex:0 0 auto" aria-label="Show full nutrition label">${svgIcon('list')}<span>Full label</span></button>
            <button type="button" id="review-add-btn" class="btn btn-primary" onclick="confirmFoodReview()">${svgIcon('plus')}<span id="review-add-label">Add</span></button>
        </div>
    </div>
</div>

<!-- 5. AI RESULTS -->
<div id="modal-ai-results" class="overlay hidden" role="dialog" aria-modal="true" aria-labelledby="ai-results-title">
    <div class="overlay-backdrop" onclick="closeAiResults()"></div>
    <div class="sheet sheet-flex">
        <div class="sheet-sticky-top">
            <button type="button" class="grabber-hit" aria-label="Drag down to close"><span class="grabber"></span></button>
            <div class="sheet-head">
                <div><h3 id="ai-results-title">Review AI estimate</h3><p>Uncheck foods to leave them out. Tap a food to edit it.</p></div>
                <button type="button" class="icon-btn sheet-close-pill" onclick="closeAiResults()" aria-label="Close">${svgIcon('xmark')}</button>
            </div>
        </div>
        <div class="sheet-scroll-body">
            <div class="note ai">${svgIcon('circle-info')}<span>AI estimates can be inaccurate. Check the portions before logging.</span></div>
            <div id="ai-results-list" class="mt-3"></div>
            <p class="small muted mt-3 text-right" id="ai-results-total"></p>
        </div>
        <div class="sheet-sticky-bottom sheet-actions">
            <button type="button" class="btn btn-ghost" onclick="closeAiResults()">Cancel</button>
            <button type="button" class="btn btn-primary" id="ai-results-log-btn" onclick="logAiResults()">Log selected</button>
        </div>
    </div>
</div>

<!-- 6. DESCRIBE MEAL (OFFLINE NLP + OPTIONAL GEMINI AI) -->
<div id="modal-describe-meal" class="overlay hidden" role="dialog" aria-modal="true" aria-labelledby="describe-title">
    <div class="overlay-backdrop" onclick="closeDescribeModal()"></div>
    <div class="sheet sheet-flex">
        <div class="sheet-sticky-top">
            <button type="button" class="grabber-hit" aria-label="Drag down to close"><span class="grabber"></span></button>
            <div class="sheet-head">
                <div><h3 id="describe-title">Describe your meal</h3><p id="describe-subtitle">Include the portion of each food. Separate foods with commas.</p></div>
                <button type="button" class="icon-btn sheet-close-pill" onclick="closeDescribeModal()" aria-label="Close">${svgIcon('xmark')}</button>
            </div>
        </div>
        <div class="sheet-scroll-body">
            <div class="sheet-body">
                <div class="seg" id="describe-meal-seg" role="group" aria-label="Meal">
                    <button type="button" data-meal="breakfast" onclick="setDescribeMeal('breakfast')">Breakfast</button>
                    <button type="button" data-meal="lunch" onclick="setDescribeMeal('lunch')">Lunch</button>
                    <button type="button" data-meal="dinner" onclick="setDescribeMeal('dinner')">Dinner</button>
                    <button type="button" data-meal="snacks" onclick="setDescribeMeal('snacks')">Snacks</button>
                </div>
                <div class="field">
                    <div class="flex justify-between items-center">
                        <label for="describe-meal-textarea">What did you eat?</label>
                        <div class="flex items-center gap-2">
                            <button type="button" id="describe-voice-btn" class="voice-btn chip" onclick="toggleVoiceMealLogging('describe')" aria-pressed="false">${svgIcon('microphone')}<span>Speak</span></button>
                            <span class="tiny faint" id="describe-char-count">0/500</span>
                        </div>
                    </div>
                    <textarea id="describe-meal-textarea" oninput="onDescribeMealInput(this)" maxlength="500" placeholder="2 rotis, 1 bowl of dal, 100 g paneer" class="textarea"></textarea>
                    <div class="describe-examples" aria-label="Example meals">
                        <button type="button" class="chip" onclick="fillDescribeExample('3 eggs, 2 slices sourdough toast, 1 banana')">Breakfast plate</button>
                        <button type="button" class="chip" onclick="fillDescribeExample('200g chicken breast, 150g white rice, 100g broccoli')">Lunch bowl</button>
                        <button type="button" class="chip" onclick="fillDescribeExample('180g salmon, 200g sweet potato, 100g avocado')">Salmon dinner</button>
                        <button type="button" class="chip" onclick="fillDescribeExample('2 rotis, 1 katori dal tadka, 100g paneer')">Indian thali</button>
                    </div>
                </div>
                <div id="describe-offline-preview" class="describe-preview hidden" aria-live="polite"></div>
            </div>
        </div>
        <div class="sheet-sticky-bottom sheet-actions">
            <button type="button" class="btn btn-soft ai-key-only" id="describe-submit-btn" onclick="processDescribeMealAI()" style="flex:0 0 auto">${svgIcon('wand-magic-sparkles')}<span>Gemini AI</span></button>
            <button type="button" class="btn btn-primary" id="describe-offline-btn" onclick="logDescribeOfflineMeal()">${svgIcon('plus')}<span id="describe-offline-label">Log meal</span></button>
        </div>
    </div>
</div>

<!-- 7. PHOTO (AI) CONFIRM -->
<div id="modal-vision-confirm" class="overlay hidden" role="dialog" aria-modal="true" aria-labelledby="vision-title">
    <div class="overlay-backdrop" onclick="closeVisionConfirmModal()"></div>
    <div class="sheet">
        <div class="grabber"></div>
        <div class="sheet-head">
            <div><h3 id="vision-title">Analyze meal photo</h3><p>Gemini estimates each dish in the photo. You can edit the portions before logging.</p></div>
            <button type="button" class="icon-btn" onclick="closeVisionConfirmModal()" aria-label="Close">${svgIcon('xmark')}</button>
        </div>
        <div class="rounded-2xl overflow-hidden bg-black aspect-video flex items-center justify-center"><img id="vision-preview-img" src="" alt="Selected meal photo" class="w-full h-full object-cover"></div>
        <div class="field mt-4">
            <label for="vision-confirm-description">Add details (optional)</label>
            <textarea id="vision-confirm-description" rows="2" placeholder="2 phulkas, 1 bowl of dal, cooked with less oil" class="textarea" style="min-height:70px"></textarea>
        </div>
        <div class="sheet-actions">
            <button type="button" id="vision-confirm-btn" onclick="executeVisionScan()" class="btn btn-ai">${svgIcon('wand-magic-sparkles')}<span>Estimate nutrition</span></button>
        </div>
    </div>
</div>

<!-- 8. QUICK ADD -->
<div id="modal-quick-log" class="overlay hidden" role="dialog" aria-modal="true" aria-labelledby="quick-title">
    <div class="overlay-backdrop" onclick="closeQuickLogModal()"></div>
    <div class="sheet">
        <div class="grabber"></div>
        <div class="sheet-head">
            <div><h3 id="quick-title">Quick add</h3><p>Enter calories or use the nutrient amounts below.</p></div>
            <button type="button" class="icon-btn" onclick="closeQuickLogModal()" aria-label="Close">${svgIcon('xmark')}</button>
        </div>
        <form class="sheet-body" onsubmit="event.preventDefault(); saveQuickLog()">
            <div class="seg" id="quick-log-meal-seg" role="group" aria-label="Meal">
                <button type="button" data-meal="breakfast" onclick="setQuickAddMeal('breakfast')">Breakfast</button>
                <button type="button" data-meal="lunch" onclick="setQuickAddMeal('lunch')">Lunch</button>
                <button type="button" data-meal="dinner" onclick="setQuickAddMeal('dinner')">Dinner</button>
                <button type="button" data-meal="snacks" onclick="setQuickAddMeal('snacks')">Snacks</button>
            </div>
            <div class="field"><label for="quick-log-name">Name</label><input type="text" id="quick-log-name" value="Quick add" class="input"></div>
            <div class="quick-log-presets" id="quick-log-presets" role="group" aria-label="Quick calorie presets">
                <button type="button" class="chip" onclick="addQuickLogCalories(100)">+100 kcal</button>
                <button type="button" class="chip" onclick="addQuickLogCalories(200)">+200 kcal</button>
                <button type="button" class="chip" onclick="addQuickLogCalories(300)">+300 kcal</button>
                <button type="button" class="chip" onclick="addQuickLogCalories(500)">+500 kcal</button>
            </div>
            <div class="grid-2">
                <div class="field"><label for="quick-log-calories">Calories</label><div class="input-unit"><input type="number" id="quick-log-calories" inputmode="decimal" placeholder="350" class="input" required min="0" oninput="onQuickLogMacroInput()"><span>kcal</span></div></div>
                <div class="field"><label for="quick-log-protein">Protein</label><div class="input-unit"><input type="number" id="quick-log-protein" inputmode="decimal" step="any" placeholder="0" class="input" oninput="onQuickLogMacroInput()"><span>g</span></div></div>
                <div class="field"><label for="quick-log-carbs">Carbs</label><div class="input-unit"><input type="number" id="quick-log-carbs" inputmode="decimal" step="any" placeholder="0" class="input" oninput="onQuickLogMacroInput()"><span>g</span></div></div>
                <div class="field"><label for="quick-log-fats">Fat</label><div class="input-unit"><input type="number" id="quick-log-fats" inputmode="decimal" step="any" placeholder="0" class="input" oninput="onQuickLogMacroInput()"><span>g</span></div></div>
                <div class="field"><label for="quick-log-fiber">Fiber (optional)</label><div class="input-unit"><input type="number" id="quick-log-fiber" inputmode="decimal" step="any" min="0" placeholder="0" class="input"><span>g</span></div></div>
            </div>
            <div id="quick-log-auto-hint" class="quick-log-auto-hint hidden" aria-live="polite"></div>
            <button class="btn btn-primary btn-block" type="submit">${svgIcon('plus')}<span id="quick-log-btn-label">Log</span></button>
        </form>
    </div>
</div>

<!-- 9. CREATE / EDIT CUSTOM FOOD -->
<div id="modal-custom-food" class="overlay hidden" role="dialog" aria-modal="true" aria-labelledby="custom-title">
    <div class="overlay-backdrop" onclick="closeCustomFoodModal()"></div>
    <div class="sheet sheet-flex custom-food-sheet">
        <div class="sheet-sticky-top">
            <div class="grabber"></div>
            <div class="sheet-head">
                <div><h3 id="custom-title">Create a food</h3><p>Saved to My foods on this device.</p></div>
                <button type="button" class="icon-btn" onclick="closeCustomFoodModal()" aria-label="Close">${svgIcon('xmark')}</button>
            </div>
        </div>
        <form id="custom-food-form" class="sheet-flex-form" onsubmit="event.preventDefault(); saveCustomFood()" oninput="if (typeof updateCustomFoodPreview === 'function') updateCustomFoodPreview()" onchange="if (typeof updateCustomFoodPreview === 'function') updateCustomFoodPreview()">
            <div class="sheet-scroll-body cf-scroll-body">
                <input type="hidden" id="custom-food-edit-id" value="">
                <div id="custom-food-note" class="note ai hidden"></div>

                <div class="cf-live-card" id="custom-food-live-card" aria-live="polite">
                    <div class="cf-live-top">
                        <div class="min-w-0 flex-1">
                            <p class="cf-live-name" id="cf-live-name">Untitled food</p>
                            <p class="cf-live-sub" id="cf-live-serving">Per 100 g</p>
                        </div>
                        <div class="cf-live-kcal-wrap">
                            <span class="cf-live-kcal num" id="cf-live-kcal">0</span>
                            <span class="cf-live-unit">kcal</span>
                        </div>
                    </div>
                    <div class="cf-live-pills num">
                        <span class="mf-macro-pill is-pro"><b id="cf-live-pro">0g</b><span>Protein</span></span>
                        <span class="mf-macro-pill is-carb"><b id="cf-live-carb">0g</b><span>Carbs</span></span>
                        <span class="mf-macro-pill is-fat"><b id="cf-live-fat">0g</b><span>Fat</span></span>
                        <span class="mf-macro-pill is-fib"><b id="cf-live-fib">0g</b><span>Fiber</span></span>
                    </div>
                </div>

                <section class="cf-card" aria-label="Basics and serving">
                    <div class="cf-card-head">
                        <span class="cf-card-title">Basics &amp; serving</span>
                    </div>
                    <div class="field">
                        <label for="custom-food-name">Food name *</label>
                        <input type="text" id="custom-food-name" placeholder="e.g. Dal tadka" class="input" required>
                    </div>
                    <div class="grid-2 cf-row-gap">
                        <div class="field">
                            <label for="custom-food-size">Serving size *</label>
                            <input type="number" id="custom-food-size" value="100" step="any" min="0" inputmode="decimal" class="input">
                        </div>
                        <div class="field">
                            <label for="custom-food-unit">Unit</label>
                            <select id="custom-food-unit" class="select">
                                <option value="g">grams (g)</option>
                                <option value="ml">millilitres (ml)</option>
                                <option value="oz">ounces (oz)</option>
                                <option value="katori">katori</option>
                                <option value="bowl">bowl</option>
                                <option value="cup">cup</option>
                                <option value="packet">packet</option>
                                <option value="can">can</option>
                                <option value="bottle">bottle</option>
                                <option value="tablet">tablet(s)</option>
                                <option value="pcs">pieces</option>
                                <option value="serving">serving</option>
                            </select>
                        </div>
                    </div>
                    <p class="cf-helper-text">Enter nutrition below for one serving of the size above.</p>
                    <div class="grid-2 cf-row-gap">
                        <div class="field">
                            <label for="custom-food-brand">Brand</label>
                            <input type="text" id="custom-food-brand" placeholder="Optional" class="input">
                        </div>
                        <div class="field">
                            <label for="custom-food-barcode">Barcode</label>
                            <input type="text" id="custom-food-barcode" inputmode="numeric" placeholder="EAN / UPC" class="input mono">
                        </div>
                    </div>
                </section>

                <section class="cf-card" aria-label="Nutrition per serving">
                    <div class="cf-card-head">
                        <span class="cf-card-title">Nutrition per serving</span>
                        <button type="button" id="custom-food-calc-kcal-btn" class="cf-calc-pill hidden" onclick="applyCalculatedCustomCalories()"></button>
                    </div>
                    <div class="field cf-kcal-field">
                        <label for="custom-food-calories">Calories *</label>
                        <div class="input-unit">
                            <input type="number" id="custom-food-calories" step="any" min="0" inputmode="decimal" placeholder="0" class="input num" required>
                            <span>kcal</span>
                        </div>
                    </div>
                    <div class="grid-2 cf-macro-grid">
                        <div class="field">
                            <label for="custom-food-protein"><span class="cf-dot is-pro" aria-hidden="true"></span>Protein</label>
                            <div class="input-unit"><input type="number" id="custom-food-protein" step="any" min="0" inputmode="decimal" placeholder="0" class="input num"><span>g</span></div>
                        </div>
                        <div class="field">
                            <label for="custom-food-carbs"><span class="cf-dot is-carb" aria-hidden="true"></span>Carbs</label>
                            <div class="input-unit"><input type="number" id="custom-food-carbs" step="any" min="0" inputmode="decimal" placeholder="0" class="input num"><span>g</span></div>
                        </div>
                        <div class="field">
                            <label for="custom-food-fats"><span class="cf-dot is-fat" aria-hidden="true"></span>Fat</label>
                            <div class="input-unit"><input type="number" id="custom-food-fats" step="any" min="0" inputmode="decimal" placeholder="0" class="input num"><span>g</span></div>
                        </div>
                        <div class="field">
                            <label for="custom-food-fiber"><span class="cf-dot is-fib" aria-hidden="true"></span>Fiber</label>
                            <div class="input-unit"><input type="number" id="custom-food-fiber" step="any" min="0" inputmode="decimal" placeholder="0" class="input num"><span>g</span></div>
                        </div>
                    </div>
                    <div class="cf-sub-divider"><span>Optional label details</span></div>
                    <div class="grid-3 cf-extra-grid">
                        <div class="field">
                            <label for="custom-food-sugar">Total sugar</label>
                            <div class="input-unit"><input type="number" id="custom-food-sugar" step="any" min="0" inputmode="decimal" placeholder="0" class="input num"><span>g</span></div>
                        </div>
                        <div class="field">
                            <label for="custom-food-added-sugar">Added sugar</label>
                            <div class="input-unit"><input type="number" id="custom-food-added-sugar" step="any" min="0" inputmode="decimal" placeholder="0" class="input num"><span>g</span></div>
                        </div>
                        <div class="field">
                            <label for="custom-food-satfat">Sat. fat</label>
                            <div class="input-unit"><input type="number" id="custom-food-satfat" step="any" min="0" inputmode="decimal" placeholder="0" class="input num"><span>g</span></div>
                        </div>
                    </div>
                </section>

                <section class="cf-card cf-card-extras" aria-label="Micronutrients and schedule">
                    <button type="button" class="disclosure cf-micros-disclosure" onclick="toggleCustomMicrosSection()" aria-expanded="false" id="custom-micros-toggle">
                        <span class="cf-micros-title">All 26 vitamins &amp; minerals <span class="cf-micros-badge hidden" id="cf-micros-count"></span></span>
                        <span id="custom-micros-chevron" class="chevron-wrap">${svgIcon('chevron-down')}</span>
                    </button>
                    <div id="custom-micros-content" class="hidden grid-2 cf-micros-grid">
                        ${renderCustomMicroInputsHtml()}
                    </div>
                    <label class="check cf-repeat-check">
                        <input type="checkbox" id="custom-repeat-daily">
                        <span><b>Auto-log every day</b><small>Great for daily vitamins, supplements, or morning staples</small></span>
                    </label>
                </section>
            </div>
            <div class="sheet-sticky-bottom sheet-actions">
                <button type="button" id="custom-food-delete-btn" class="btn btn-danger hidden" style="flex:0 0 auto" onclick="deleteCustomFood()" aria-label="Delete custom food">${svgIcon('trash-can')}<span>Delete</span></button>
                <button type="submit" class="btn btn-primary">${svgIcon('floppy-disk')}<span id="custom-food-save-label">Save food</span></button>
            </div>
        </form>
    </div>
</div>

<!-- 10. PROFILE & SETTINGS (full screen / desktop destination panel) -->
<div id="modal-settings" class="screen hidden" role="dialog" aria-modal="true" aria-labelledby="settings-title">
    <div class="screen-head">
        <button type="button" class="icon-btn" onclick="cancelSettingsModal()" aria-label="Back (changes save automatically)">${svgIcon('arrow-left')}</button>
        <h2 id="settings-title">Profile</h2>
        <button type="button" class="btn btn-primary btn-sm" id="settings-done-btn" onclick="closeSettingsModal()" aria-label="Done — save profile">Done</button>
    </div>
    <div class="screen-body" id="settings-scroll-body">
        <div class="screen-inner">
            <nav class="prof-section-bar" id="settings-section-bar" role="tablist" aria-label="Profile sections">
                <button type="button" role="tab" aria-selected="true" class="is-active" data-sec="goals" onclick="setSettingsSection('goals')">Goals</button>
                <button type="button" role="tab" aria-selected="false" data-sec="app" onclick="setSettingsSection('app')">App</button>
                <button type="button" role="tab" aria-selected="false" data-sec="sync" onclick="setSettingsSection('sync')">Sync &amp; AI</button>
                <button type="button" role="tab" aria-selected="false" data-sec="data" onclick="setSettingsSection('data')">Data</button>
            </nav>

            <!-- ===== SECTION 1: GOALS ===== -->
            <details class="settings-section profile-fold" id="settings-profile-summary" data-settings-section="goals">
                <summary class="prof-sec-head">
                    <span class="profile-avatar" aria-hidden="true">${svgIcon('user-circle')}</span>
                    <div class="min-w-0">
                        <h3>Personal details &amp; goal</h3>
                        <p id="settings-profile-stats"></p>
                        <p id="settings-profile-headline"></p>
                    </div>
                    ${svgIcon('chevron-down')}
                </summary>
                <p class="small muted">You can update your details without changing your targets. Use the calculator to set new ones.</p>
                <div class="grid-2">
                    <div class="field"><label for="settings-profile-sex">Sex</label><select id="settings-profile-sex" class="select"><option value="male">Male</option><option value="female">Female</option></select></div>
                    <div class="field"><label for="settings-profile-age">Age</label><input type="number" id="settings-profile-age" min="13" max="100" inputmode="numeric" class="input"></div>
                </div>
                <div class="field">
                    <div class="unit-field-head">
                        <label for="settings-profile-height-cm">Height</label>
                        <span class="unit-pill-switch" id="settings-height-unit-pill" role="group" aria-label="Height unit">
                            <button type="button" data-unit="cm" onclick="setSettingsHeightUnit('cm')">cm</button>
                            <button type="button" data-unit="ft" class="is-active" onclick="setSettingsHeightUnit('ft')">ft·in</button>
                        </span>
                    </div>
                    <div class="grid-2" id="settings-height-us-wrap">
                        <div class="input-unit"><input type="number" id="settings-profile-height-ft" min="3" max="8" inputmode="numeric" class="input" placeholder="5" aria-label="Height feet"><span>ft</span></div>
                        <div class="input-unit"><input type="number" id="settings-profile-height-in" min="0" max="11" inputmode="numeric" class="input" placeholder="10" aria-label="Height inches"><span>in</span></div>
                    </div>
                    <div class="hidden" id="settings-height-metric-wrap">
                        <div class="input-unit"><input type="number" id="settings-profile-height-cm" min="120" max="230" inputmode="numeric" class="input" placeholder="175" aria-label="Height centimeters"><span>cm</span></div>
                    </div>
                </div>
                <div class="field">
                    <div class="unit-field-head">
                        <label for="settings-profile-weight" id="settings-profile-weight-label">Weight lbs</label>
                        <span class="unit-pill-switch" id="settings-weight-unit-pill" role="group" aria-label="Weight unit">
                            <button type="button" data-unit="kg" onclick="setSettingsWeightUnit('kg')">kg</button>
                            <button type="button" data-unit="lbs" class="is-active" onclick="setSettingsWeightUnit('lbs')">lbs</button>
                        </span>
                    </div>
                    <div class="input-unit">
                        <input type="number" id="settings-profile-weight" min="60" max="700" step="0.1" inputmode="decimal" class="input">
                        <button type="button" id="settings-profile-weight-unit-suffix" class="unit-inline-toggle" onclick="setSettingsWeightUnit(settingsWeightUnit()==='kg'?'lbs':'kg')" title="Tap to switch kg / lbs" aria-label="Switch weight unit">lbs</button>
                    </div>
                </div>
                <div class="field"><label for="settings-profile-activity">Activity level</label>
                    <select id="settings-profile-activity" class="select">
                        <option value="sedentary">Sedentary (desk job, little exercise)</option>
                        <option value="light">Light (exercise 1–3 days/week)</option>
                        <option value="moderate">Moderate (exercise 3–5 days/week)</option>
                        <option value="very">Very active (hard exercise 6–7 days/week)</option>
                        <option value="extreme">Extreme (physical job + training)</option>
                    </select>
                </div>
                <div class="field"><label for="settings-profile-goal">Goal</label>
                    <select id="settings-profile-goal" class="select" onchange="updateSettingsGoalHint()">
                        <optgroup label="Fat Loss">
                            <option value="aggressive">Fat loss — aggressive (−25%)</option>
                            <option value="moderate_loss">Fat loss — moderate (−20%)</option>
                            <option value="recomp">Body recomposition (−15%)</option>
                            <option value="mild_cut">Fat loss — gentle (−10%)</option>
                        </optgroup>
                        <optgroup label="Maintain &amp; Rebuild">
                            <option value="maintenance">Maintenance (0%)</option>
                            <option value="reverse_diet">Reverse diet (+3%)</option>
                        </optgroup>
                        <optgroup label="Muscle Gain &amp; Bulking">
                            <option value="slow_bulk">Slow lean bulk (+5%)</option>
                            <option value="lean_bulk">Lean bulk (+10%)</option>
                            <option value="bulk">Bulking — standard (+15%)</option>
                            <option value="aggressive_bulk">Bulking — aggressive (+20%)</option>
                        </optgroup>
                    </select>
                    <p class="tiny muted mt-1" id="settings-profile-goal-hint"></p>
                </div>
                <button type="button" onclick="calculateTDEETargets()" class="btn btn-primary btn-block">${svgIcon('bolt')}<span>Calculate &amp; apply goals</span></button>
            </details>

            <section class="settings-section prof-targets-card" id="settings-daily-targets-card" data-settings-section="goals">
                <button type="button" class="prof-targets-toggle" id="settings-targets-toggle" onclick="toggleSettingsDailyTargets()" aria-expanded="false" aria-controls="settings-targets-editor">
                    <span class="prof-icon is-mint" aria-hidden="true">${svgIcon('bullseye')}</span>
                    <div class="min-w-0 flex-1 text-left">
                        <h3><span>Daily targets</span></h3>
                    </div>
                    <span class="prof-targets-edit-pill" id="settings-targets-edit-pill">
                        <span id="settings-targets-btn-label">Edit</span>
                        <span class="prof-targets-chev" aria-hidden="true">${svgIcon('chevron-down')}</span>
                    </span>
                </button>
                <div id="settings-targets-chips">
                    <div id="settings-profile-macro-pills" class="target-values"></div>
                </div>
                <div id="settings-targets-editor" class="prof-targets-editor hidden">
                    <p class="target-context small muted"><span id="settings-chip-diet"></span><span id="settings-chip-unit"></span></p>
                    <div class="grid-2 prof-targets-core-grid">
                        <div class="field"><label for="settings-target-cal"><i class="macro-dot is-kcal"></i>Calories</label><div class="input-unit"><input type="number" id="settings-target-cal" min="500" max="10000" inputmode="numeric" class="input" oninput="refreshDailyTargetsPreview()"><span>kcal</span></div></div>
                        <div class="field"><label for="settings-target-protein"><i class="macro-dot is-pro"></i>Protein</label><div class="input-unit"><input type="number" id="settings-target-protein" min="0" max="600" inputmode="numeric" class="input" oninput="refreshDailyTargetsPreview()"><span>g</span></div></div>
                        <div class="field"><label for="settings-target-carbs"><i class="macro-dot is-carb"></i>Carbs</label><div class="input-unit"><input type="number" id="settings-target-carbs" min="0" max="1500" inputmode="numeric" class="input" oninput="refreshDailyTargetsPreview()"><span>g</span></div></div>
                        <div class="field"><label for="settings-target-fats"><i class="macro-dot is-fat"></i>Fat</label><div class="input-unit"><input type="number" id="settings-target-fats" min="0" max="400" inputmode="numeric" class="input" oninput="refreshDailyTargetsPreview()"><span>g</span></div></div>
                    </div>
                    <button type="button" class="prof-targets-more-btn" id="settings-targets-more-toggle" onclick="toggleSettingsMoreTargets()" aria-expanded="false" aria-controls="settings-targets-more-body">
                        <span class="min-w-0 text-left">
                            <b>More targets &amp; units</b>
                            <small class="tiny muted block">Water, fiber, sugar, sat fat, unit &amp; diet style</small>
                        </span>
                        <span class="prof-targets-chev" aria-hidden="true">${svgIcon('chevron-down')}</span>
                    </button>
                    <div id="settings-targets-more-body" class="prof-targets-more-body hidden">
                        <div class="grid-2">
                            <div class="field"><label for="settings-target-water"><i class="macro-dot is-water"></i>Water goal</label><div class="input-unit"><input type="number" id="settings-target-water" min="500" max="10000" step="100" inputmode="numeric" class="input" placeholder="2500" oninput="refreshDailyTargetsPreview()"><span>ml</span></div></div>
                            <div class="field"><label for="settings-target-fiber"><i class="macro-dot is-fib"></i>Fiber target</label><div class="input-unit"><input type="number" id="settings-target-fiber" min="0" max="150" inputmode="numeric" class="input" placeholder="30" oninput="refreshDailyTargetsPreview()"><span>g</span></div></div>
                            <div class="field"><label for="settings-target-sugar">Sugar limit</label><div class="input-unit"><input type="number" id="settings-target-sugar" min="0" max="300" inputmode="numeric" class="input" placeholder="50"><span>g</span></div></div>
                            <div class="field"><label for="settings-target-satfat">Sat fat limit</label><div class="input-unit"><input type="number" id="settings-target-satfat" min="0" max="150" inputmode="numeric" class="input" placeholder="22"><span>g</span></div></div>
                            <div class="field"><label for="settings-weight-unit">Weight unit</label>
                                <select id="settings-weight-unit" class="select" onchange="onSettingsWeightUnitChange(); refreshDailyTargetsPreview();"><option value="lbs">Pounds (lbs)</option><option value="kg">Kilograms (kg)</option></select>
                            </div>
                            <div class="field"><label for="settings-diet-style">Diet style</label>
                                <select id="settings-diet-style" class="select" onchange="refreshDailyTargetsPreview()">
                                    <option value="balanced" selected>Balanced (standard)</option>
                                    <option value="high_protein">High protein</option>
                                    <option value="low_carb">Low carb</option>
                                    <option value="keto">Keto</option>
                                    <option value="plant_forward">Plant-forward</option>
                                </select>
                            </div>
                        </div>
                        <label class="settings-switch-row mt-2">
                            <span>Show water tracker on Today</span>
                            <input type="checkbox" id="settings-show-water" checked>
                        </label>
                    </div>
                </div>
            </section>

            <details class="settings-section" name="profile-tools" data-settings-section="goals">
                <summary class="prof-sec-head">
                    <span class="prof-icon is-amber" aria-hidden="true">${svgIcon('person-running')}</span>
                    <div class="min-w-0">
                        <h3><span>Exercise calories</span></h3>
                        <p class="tiny muted">Adjust your food target after workouts</p>
                    </div>
                    ${svgIcon('chevron-down')}
                </summary>
                <label class="settings-switch-row">
                    <span>Add exercise calories to my daily goal</span>
                    <input type="checkbox" id="settings-exercise-goal">
                </label>
                <p class="tiny muted">Leave off if your daily target already accounts for your activity level.</p>
            </details>

            <!-- ===== SECTION 2: APP ===== -->
            <section class="settings-section prof-sec-hidden" data-settings-section="app">
                <div class="prof-sec-head">
                    <span class="prof-icon is-amber" aria-hidden="true">${svgIcon('sun')}</span>
                    <div class="min-w-0">
                        <h3><span>Appearance</span></h3>
                        <p class="tiny muted">Match your device or choose a theme</p>
                    </div>
                </div>
                <div class="seg" id="settings-theme-seg" role="group" aria-label="Theme preference">
                    <button type="button" id="theme-opt-system" data-theme-opt="system" class="is-active" onclick="setThemePreference('system')">${svgIcon('laptop')}<span>System</span></button>
                    <button type="button" id="theme-opt-light" data-theme-opt="light" onclick="setThemePreference('light')">${svgIcon('sun')}<span>Light</span></button>
                    <button type="button" id="theme-opt-dark" data-theme-opt="dark" onclick="setThemePreference('dark')">${svgIcon('moon')}<span>Dark</span></button>
                </div>
            </section>

            <details class="settings-section prof-sec-hidden" name="profile-tools" data-settings-section="app">
                <summary class="prof-sec-head">
                    <span class="prof-icon is-mint" aria-hidden="true">${svgIcon('repeat')}</span>
                    <div class="min-w-0">
                        <h3><span>Daily routine</span></h3>
                        <p class="tiny muted">Log regular foods and supplements</p>
                    </div>
                    ${svgIcon('chevron-down')}
                </summary>
                <button type="button" onclick="openRecurringModal()" class="btn btn-soft btn-block">${svgIcon('repeat')}<span>Manage daily routine</span></button>
            </details>

            <details class="settings-section prof-sec-hidden" id="settings-reminders-section" name="profile-tools" data-settings-section="app">
                <summary class="prof-sec-head">
                    <span class="prof-icon is-coral" aria-hidden="true">${svgIcon('clock')}</span>
                    <div class="min-w-0 flex-1">
                        <div class="prof-sec-title-line">
                            <h3><span>Meal and water reminders</span></h3>
                            <span id="rem-status-badge" class="status-pill off shrink-0">Off</span>
                        </div>
                        <p class="tiny muted">Choose which reminders to receive</p>
                    </div>
                    ${svgIcon('chevron-down')}
                </summary>
                <label class="settings-switch-row">
                    <span>Enable daily reminders</span>
                    <input type="checkbox" id="rem-master-toggle" onchange="updateReminderPreference('enabled', this.checked)">
                </label>
                <div id="rem-options-grid" class="rem-options-grid hidden">
                    <label class="settings-switch-row is-compact"><span>Breakfast · 8:30 AM</span><input type="checkbox" id="rem-breakfast" checked onchange="updateReminderPreference('breakfast', this.checked)"></label>
                    <label class="settings-switch-row is-compact"><span>Lunch · 12:30 PM</span><input type="checkbox" id="rem-lunch" checked onchange="updateReminderPreference('lunch', this.checked)"></label>
                    <label class="settings-switch-row is-compact"><span>Dinner · 6:30 PM</span><input type="checkbox" id="rem-dinner" checked onchange="updateReminderPreference('dinner', this.checked)"></label>
                    <label class="settings-switch-row is-compact"><span>Hydration · 3:00 PM</span><input type="checkbox" id="rem-water" onchange="updateReminderPreference('water', this.checked)"></label>
                </div>
            </details>

            <details class="settings-section prof-sec-hidden" name="profile-tools" data-settings-section="app">
                <summary class="prof-sec-head">
                    <span class="prof-icon is-sky" aria-hidden="true">${svgIcon('capsules')}</span>
                    <div class="min-w-0">
                        <h3><span>Vitamins &amp; minerals</span></h3>
                        <p class="tiny muted">Set recommended or custom targets</p>
                    </div>
                    ${svgIcon('chevron-down')}
                </summary>
                <div class="flex gap-2">
                    <select id="rda-profile-selector" class="select flex-1" aria-label="RDA profile">
                        <option value="male_19_50">Adult male (19–50)</option>
                        <option value="female_19_50">Adult female (19–50)</option>
                        <option value="male_51_plus">Male (51+)</option>
                        <option value="female_51_plus">Female (51+)</option>
                    </select>
                    <button type="button" onclick="applyRDAProfilePreset()" class="btn btn-soft">Apply RDA</button>
                </div>
                <button type="button" class="disclosure" onclick="toggleSettingsMicros()" aria-expanded="false" id="settings-micros-toggle" style="margin-top:6px"><span>Edit individual targets</span><span id="settings-micros-chevron" class="chevron-wrap">${svgIcon('chevron-down')}</span></button>
                <div id="form-micros-panel" class="hidden"><div class="grid-2" id="form-micros-grid"></div></div>
            </details>

            <!-- ===== SECTION 3: SYNC ===== -->
            <details class="settings-section prof-sec-hidden" name="profile-tools" data-settings-section="sync">
                <summary class="prof-sec-head">
                    <span class="prof-icon is-coral" aria-hidden="true">${svgIcon('heart-pulse')}</span>
                    <div class="min-w-0">
                        <h3><span id="settings-health-heading">Apple Health & wearables</span></h3>
                        <p class="tiny muted" id="settings-health-sub">Steps, activity, weight and nutrition</p>
                    </div>
                    ${svgIcon('chevron-down')}
                </summary>
                <p class="small muted" id="settings-health-desc">Use an iPhone shortcut to sync Apple Health, or import a health file. You can also send your nutrition log to Apple Health.</p>
                <div class="settings-health-actions">
                    <button type="button" class="btn btn-primary btn-block" onclick="openHealthSync('guide')">${svgIcon('heart-pulse')}<span id="settings-health-open-label">Apple Health Hub</span></button>
                    <button type="button" class="btn btn-soft btn-block" onclick="syncFromAppleHealth()">${svgIcon('rotate')}<span>Quick sync</span></button>
                </div>
                <p class="small faint" id="health-sync-status-settings">Not synced yet.</p>
                <button type="button" class="btn btn-soft btn-block" onclick="triggerHealthImport()">${svgIcon('file-arrow-up')}<span>Import health files</span></button>
                <div class="flex items-center justify-between gap-3">
                    <span class="small faint" id="health-import-status">No files imported yet.</span>
                    <button type="button" class="btn btn-ghost btn-sm hidden" id="health-remove-btn" onclick="removeImportedHealthData()">Remove imported</button>
                </div>
                <input type="file" id="health-file-input" accept=".zip,.csv,.json,.xml,.txt,application/zip,text/csv,application/json,application/xml,text/xml" multiple class="hidden" onchange="onHealthFilesChosen(event)">
            </details>

            <details class="settings-section prof-sec-hidden" name="profile-tools" data-settings-section="sync">
                <summary class="prof-sec-head">
                    <span class="prof-icon is-mint" aria-hidden="true">${svgIcon('barcode')}</span>
                    <div class="min-w-0 flex-1">
                        <div class="prof-sec-title-line">
                            <h3><span>Food databases</span></h3>
                            <span id="usda-status-badge" class="status-pill on shrink-0" style="white-space:nowrap">No key needed</span>
                        </div>
                        <p class="tiny muted">Offline foods and online search</p>
                    </div>
                    ${svgIcon('chevron-down')}
                </summary>
                <div class="prof-db-stats" aria-label="Built-in offline food catalog counts">
                    <div><b class="num">63,000+</b><span>Offline foods</span></div>
                    <div><b class="num">30,083</b><span>Lab records</span></div>
                    <div><b class="num">32,987</b><span>Barcodes</span></div>
                </div>
                <p class="tiny muted">Includes USDA, Canada CNF, UK CoFID, EU CIQUAL, Australia FSANZ, India IFCT/INDB, FAO Africa &amp; Brazil TACO, plus free Open Food Facts online search.</p>
                <details class="options">
                    <summary><span>${svgIcon('sliders', 'mr-2')}USDA API key (optional)</span><span class="chevron-wrap">${svgIcon('chevron-down')}</span></summary>
                    <div class="mt-2 flex flex-col gap-2">
                        <p class="small muted">You can get a key for online searches of USDA branded foods from <a href="https://fdc.nal.usda.gov/api-key-signup" target="_blank" rel="noopener">api.data.gov</a>. Offline search works without one.</p>
                        <form class="flex gap-2" onsubmit="event.preventDefault(); saveUsdaKeyFromSettings()">
                            <input type="password" id="settings-usda-key" class="input flex-1 mono" placeholder="Optional USDA API key" autocomplete="off" aria-label="USDA API key">
                            <button class="btn btn-soft" type="submit">Save</button>
                        </form>
                        <button type="button" class="btn btn-ghost btn-sm" onclick="removeUsdaKey()" id="usda-remove-btn">${svgIcon('trash-can')}<span>Remove USDA key</span></button>
                    </div>
                </details>
            </details>

            <details class="settings-section prof-sec-hidden" id="settings-ai-section" name="profile-tools" data-settings-section="sync">
                <summary class="prof-sec-head">
                    <span class="prof-icon is-sky" aria-hidden="true">${svgIcon('wand-magic-sparkles')}</span>
                    <div class="min-w-0 flex-1">
                        <div class="prof-sec-title-line">
                            <h3><span>AI meal scanning</span></h3>
                            <span id="gemini-status-badge" class="status-pill off shrink-0">Not set up</span>
                        </div>
                        <p class="tiny muted">Optional photo and label recognition</p>
                    </div>
                    ${svgIcon('chevron-down')}
                </summary>
                <div id="gemini-setup-guide" class="gemini-guide">
                    <ol class="gemini-steps">
                        <li><span class="gemini-step-num">1</span><span>Choose <b>Create API key</b> in Google AI Studio.</span></li>
                        <li><span class="gemini-step-num">2</span><span>Copy the key, paste it here and tap <b>Save key</b>.</span></li>
                    </ol>
                    <a class="btn btn-soft btn-sm gemini-get-key-btn" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">
                        <span>Open Google AI Studio</span>${svgIcon('arrow-up-right')}
                    </a>
                    <p class="tiny muted">Your key is saved on this device. When you use an AI estimate, Google Gemini receives the photo or meal description.</p>
                </div>
                <div id="gemini-active-card" class="gemini-active-card hidden">
                    <div class="gemini-active-row">
                        <span id="gemini-key-masked" class="gemini-key-masked mono"></span>
                        <span id="gemini-active-model-pill" class="gemini-model-pill mono">Auto · gemini-flash-lite-latest</span>
                    </div>
                    <p class="tiny muted">You can now scan meals and labels from <b>+</b>. Google Gemini receives photos and descriptions you submit for AI estimates.</p>
                </div>
                <form id="gemini-key-form" class="gemini-key-form" onsubmit="event.preventDefault(); saveGeminiKeyFromSettings()">
                    <div class="gemini-input-wrap">
                        <input type="password" id="settings-gemini-key" class="input mono" placeholder="Paste Gemini key (AIza…)" autocomplete="off" spellcheck="false" aria-label="Gemini API key">
                        <button type="button" id="gemini-eye-btn" class="gemini-ico-btn" onclick="toggleGeminiKeyVisibility()" aria-label="Show API key" aria-pressed="false">${svgIcon('eye')}</button>
                        <button type="button" id="gemini-paste-btn" class="gemini-paste-btn" onclick="pasteGeminiKeyFromClipboard()" aria-label="Paste API key from clipboard">${svgIcon('clipboard')}<span>Paste</span></button>
                    </div>
                    <button class="btn btn-primary btn-sm btn-block gemini-save-btn" type="submit">Save key</button>
                </form>
                <div id="gemini-key-actions" class="gemini-key-actions hidden">
                    <button type="button" class="btn btn-soft btn-sm" onclick="testGeminiKey()" id="gemini-test-btn">${svgIcon('plug')}<span>Test</span></button>
                    <button type="button" class="btn btn-ghost btn-sm" onclick="toggleGeminiKeyEditor()" id="gemini-edit-btn" aria-expanded="false">${svgIcon('pen')}<span>Change</span></button>
                    <button type="button" class="btn btn-ghost btn-sm" onclick="removeGeminiKey()" id="gemini-remove-btn">${svgIcon('trash-can')}<span>Remove</span></button>
                </div>
            </details>

            <!-- ===== SECTION 4: DATA ===== -->
            <section class="settings-section prof-sec-hidden" data-settings-section="data">
                <div class="prof-sec-head">
                    <span class="prof-icon is-sky" aria-hidden="true">${svgIcon('database')}</span>
                    <div class="min-w-0">
                        <h3><span>Backup &amp; export</span></h3>
                        <p class="tiny muted">Save a copy before switching phones or browsers.</p>
                    </div>
                </div>
                <div class="grid-2 backup-actions">
                    <button type="button" onclick="exportData()" class="btn btn-soft">${svgIcon('file-export')}<span>Back up (JSON)</span></button>
                    <button type="button" onclick="triggerImport()" class="btn btn-soft">${svgIcon('file-import')}<span>Restore (JSON)</span></button>
                </div>
                <div class="grid-2">
                    <button type="button" onclick="exportNutritionCsv()" class="btn btn-soft">${svgIcon('file-csv')}<span>Export CSV</span></button>
                    <button type="button" onclick="printReport()" class="btn btn-ghost">${svgIcon('print')}<span>Print / PDF</span></button>
                </div>
                <input type="file" id="import-file-input" accept="application/json,.json" onchange="importData(event)" class="hidden">
            </section>

            <details class="settings-section prof-sec-hidden" name="profile-tools" data-settings-section="data">
                <summary class="prof-sec-head">
                    <span class="prof-icon is-mint" aria-hidden="true">${svgIcon('circle-info')}</span>
                    <div class="min-w-0">
                        <h3><span>Privacy</span></h3>
                        <p class="tiny muted">How MacroFlow stores and shares your data</p>
                    </div>
                    ${svgIcon('chevron-down')}
                </summary>
                <button type="button" onclick="openPrivacyPolicy()" class="btn btn-soft btn-block">${svgIcon('circle-info')}<span>Privacy &amp; Health Connect Policy</span></button>
            </details>

            <details class="settings-section prof-danger-card prof-sec-hidden" name="profile-tools" data-settings-section="data">
                <summary class="prof-sec-head">
                    <span class="prof-icon is-coral" aria-hidden="true">${svgIcon('trash-can')}</span>
                    <div class="min-w-0">
                        <h3><span>Erase app data</span></h3>
                        <p class="tiny muted">Delete logs, recipes and goals on this device</p>
                    </div>
                    ${svgIcon('chevron-down')}
                </summary>
                <button type="button" onclick="clearStateData()" class="btn btn-danger btn-block">${svgIcon('trash-can')}<span>Erase all data</span></button>
            </details>

            <p class="tiny faint text-center mt-1">Food data from Open Food Facts &amp; USDA</p>
        </div>
    </div>
</div>

<!-- 11. FOOD DETAILS / DIARY ENTRY EDITOR -->
<div id="modal-nutrition-facts" class="overlay hidden" role="dialog" aria-modal="true" aria-labelledby="label-food-name">
    <div class="overlay-backdrop" onclick="closeNutritionFactsModal()"></div>
    <div class="sheet sheet-flex">
        <div class="sheet-sticky-top">
            <div class="grabber"></div>
            <div class="sheet-head">
                <div class="label-head-row">
                    <span id="label-icon-badge" class="label-icon-badge shrink-0" aria-hidden="true"></span>
                    <div class="min-w-0 flex-1">
                        <h3 id="label-food-name">Food</h3>
                        <p id="label-food-brand"></p>
                    </div>
                </div>
                <button type="button" class="icon-btn shrink-0" onclick="closeNutritionFactsModal()" aria-label="Close">${svgIcon('xmark')}</button>
            </div>
        </div>

        <div class="sheet-scroll-body" id="label-scroll-body">
            <div id="label-group-bar" class="label-group-bar hidden mb-3">
                <div class="min-w-0 flex-1">
                    <span class="label-group-title">Logged <b id="label-group-count">×2</b></span>
                    <span class="label-group-sub" id="label-group-total">0 kcal total</span>
                </div>
                <div class="label-group-steppers" role="group" aria-label="Adjust times logged">
                    <button type="button" class="stepper" onclick="stepActiveDiaryGroupCount(-1)" aria-label="Remove one">−</button>
                    <button type="button" class="stepper" onclick="stepActiveDiaryGroupCount(1)" aria-label="Add one more">+</button>
                </div>
            </div>
            <form id="label-portion-controls" class="hidden field mb-3" onsubmit="event.preventDefault(); saveDiaryPortion()">
                <label for="label-portion-amount">Amount eaten (<span id="label-portion-unit"></span>)</label>
                <div class="amount-row">
                    <button type="button" class="stepper" onclick="stepDiaryPortion(-1)" aria-label="Decrease portion">−</button>
                    <input id="label-portion-amount" type="number" inputmode="decimal" min="0.01" step="any" required oninput="previewDiaryPortion()" class="input">
                    <select id="label-portion-unit-select" class="select" onchange="onDiaryUnitChange()" aria-label="Portion unit"></select>
                    <button type="button" class="stepper" onclick="stepDiaryPortion(1)" aria-label="Increase portion">+</button>
                </div>
                <div class="portion-quick-chips" id="label-portion-presets" role="group" aria-label="Quick portion presets">
                    <button type="button" class="chip" onclick="applyDiaryPortionMultiplier(0.5)">½×</button>
                    <button type="button" class="chip" onclick="applyDiaryPortionMultiplier(1)">1×</button>
                    <button type="button" class="chip" onclick="applyDiaryPortionMultiplier(1.5)">1.5×</button>
                    <button type="button" class="chip" onclick="applyDiaryPortionMultiplier(2)">2×</button>
                </div>
                <p id="label-portion-error" role="status" class="small" style="color:var(--danger)"></p>
            </form>

            <div class="nutri-summary">
                <div class="nutri kcal"><b id="label-calories">0</b><span>kcal</span></div>
                <div class="nutri"><b id="label-protein">0</b><span>Protein</span></div>
                <div class="nutri"><b id="label-carbs">0</b><span>Carbs</span></div>
                <div class="nutri"><b id="label-fat">0</b><span>Fat</span></div>
            </div>
            <div class="nutri-sub-row">
                <span>Fiber <b id="label-fiber">0</b>g</span>
                <span>Sugar <b id="label-sugar">0</b>g</span>
                <span>Sat fat <b id="label-satfat">0</b>g</span>
            </div>
            <p class="tiny faint mt-2"><span id="label-serving-display">100 g</span> · <span id="label-protein-pct">0</span>% of protein target · <span id="label-carbs-pct">0</span>% carbs · <span id="label-fat-pct">0</span>% fat</p>

            <div id="label-meal-field" class="field mt-4 hidden">
                <label>Meal</label>
                <div class="seg" id="label-meal-seg" role="group" aria-label="Move to meal">
                    <button type="button" data-meal="breakfast" onclick="setEntryMeal('breakfast')">Breakfast</button>
                    <button type="button" data-meal="lunch" onclick="setEntryMeal('lunch')">Lunch</button>
                    <button type="button" data-meal="dinner" onclick="setEntryMeal('dinner')">Dinner</button>
                    <button type="button" data-meal="snacks" onclick="setEntryMeal('snacks')">Snacks</button>
                </div>
            </div>
            <div id="label-routine-bar" class="label-routine-bar hidden mt-3">
                <button type="button" id="label-fav-btn" class="chip" onclick="toggleLabelFavorite()">${svgIcon('star')}<span>Pin usual</span></button>
                <button type="button" id="label-recurring-btn" class="chip" onclick="toggleLabelRecurring()">${svgIcon('repeat')}<span>Repeat daily</span></button>
            </div>

            <div id="label-micros-section" class="label-micros-section mt-4">
                <div class="label-micros-head">
                    <p class="list-label" id="label-micros-heading">Key nutrients</p>
                    <span class="tiny faint num" id="label-micros-count"></span>
                </div>
                <div class="detail-list label-micros-list" id="label-micros-panel"></div>
                <button type="button" id="label-micros-toggle" class="btn btn-soft btn-sm btn-block label-micros-toggle hidden" onclick="toggleLabelMicros()" aria-expanded="false" aria-controls="label-micros-panel">
                    <span id="label-micros-toggle-text">Show all vitamins &amp; minerals</span>
                    <span class="chevron-wrap" id="label-micros-chevron">${svgIcon('chevron-down')}</span>
                </button>
            </div>
        </div>

        <div id="label-entry-actions" class="sheet-actions sheet-sticky-bottom hidden">
            <button type="button" id="label-entry-remove-btn" class="btn btn-danger" style="flex:0 0 auto" onclick="removeActiveDiaryEntry()" aria-label="Remove entry">${svgIcon('trash-can')}<span id="label-entry-remove-text">Remove</span></button>
            <button type="button" class="btn btn-soft" style="flex:0 0 auto" onclick="duplicateActiveDiaryEntry()">${svgIcon('clone')}<span>Log again</span></button>
            <button type="button" id="label-portion-save" class="btn btn-primary" onclick="saveDiaryPortion()">Save</button>
        </div>
    </div>
</div>

<!-- 12. EXERCISE -->
<div id="modal-exercise" class="overlay hidden" role="dialog" aria-modal="true" aria-labelledby="exercise-title">
    <div class="overlay-backdrop" onclick="closeExerciseModal()"></div>
    <div class="sheet">
        <div class="grabber"></div>
        <div class="sheet-head">
            <div><h3 id="exercise-title">Log exercise</h3><p>Calories are estimated from your weight. Use your watch's number if you have one.</p></div>
            <button type="button" class="icon-btn" onclick="closeExerciseModal()" aria-label="Close">${svgIcon('xmark')}</button>
        </div>
        <form class="sheet-body" onsubmit="event.preventDefault(); saveExercise()">
            <div class="field">
                <div class="exercise-label-row">
                    <label for="exercise-type">Activity</label>
                    <span class="tiny muted" id="exercise-count-hint">48 activities</span>
                </div>
                <div class="exercise-cat-chips" id="exercise-cat-chips" role="group" aria-label="Filter activities by category">
                    <button type="button" class="chip is-active" data-cat="all" onclick="filterExerciseCategory('all')">All</button>
                    <button type="button" class="chip" data-cat="cardio" onclick="filterExerciseCategory('cardio')">Cardio</button>
                    <button type="button" class="chip" data-cat="strength" onclick="filterExerciseCategory('strength')">Strength</button>
                    <button type="button" class="chip" data-cat="sports" onclick="filterExerciseCategory('sports')">Sports</button>
                    <button type="button" class="chip" data-cat="mind" onclick="filterExerciseCategory('mind')">Mind</button>
                    <button type="button" class="chip" data-cat="daily" onclick="filterExerciseCategory('daily')">Outdoor</button>
                </div>
                <select id="exercise-type" class="select" onchange="onExerciseTypeChange()"></select>
            </div>
            <div class="field hidden" id="exercise-name-field"><label for="exercise-name">Name</label><input id="exercise-name" class="input" placeholder="e.g. Rowing"></div>
            <div class="grid-2">
                <div class="field"><label for="exercise-minutes">Duration</label><div class="input-unit"><input id="exercise-minutes" type="number" min="1" step="1" inputmode="numeric" class="input" oninput="estimateExerciseCalories()"><span>min</span></div></div>
                <div class="field"><label for="exercise-calories">Calories burned</label><div class="input-unit"><input id="exercise-calories" type="number" min="0" step="1" inputmode="numeric" class="input" oninput="markExerciseCaloriesTouched()"><span>kcal</span></div></div>
            </div>
            <div class="exercise-min-chips" id="exercise-min-chips" role="group" aria-label="Quick duration presets">
                <span class="tiny muted shrink-0">Quick time:</span>
                <button type="button" class="chip" data-min="15" onclick="setQuickExerciseMinutes(15)">15m</button>
                <button type="button" class="chip is-active" data-min="30" onclick="setQuickExerciseMinutes(30)">30m</button>
                <button type="button" class="chip" data-min="45" onclick="setQuickExerciseMinutes(45)">45m</button>
                <button type="button" class="chip" data-min="60" onclick="setQuickExerciseMinutes(60)">60m</button>
            </div>
            <div class="sheet-actions">
                <button type="button" id="exercise-remove-btn" class="btn btn-danger hidden" style="flex:0 0 auto" onclick="removeExercise()" aria-label="Remove exercise">${svgIcon('trash-can')}<span>Remove</span></button>
                <button type="submit" class="btn btn-primary">Save</button>
            </div>
        </form>
    </div>
</div>

<!-- 13. SAVE MEAL / RECIPE -->
<div id="modal-save-meal" class="overlay hidden" role="dialog" aria-modal="true" aria-labelledby="save-meal-title">
    <div class="overlay-backdrop" onclick="closeSaveMealModal()"></div>
    <div class="sheet">
        <div class="grabber"></div>
        <div class="sheet-head">
            <div><h3 id="save-meal-title">Save meal or recipe</h3><p id="save-meal-summary"></p></div>
            <button type="button" class="icon-btn" onclick="closeSaveMealModal()" aria-label="Close">${svgIcon('xmark')}</button>
        </div>
        <form class="sheet-body" onsubmit="event.preventDefault(); confirmSaveMeal()">
            <input type="hidden" id="save-meal-id" value="">
            <div class="field"><label for="save-meal-name">Name</label><input id="save-meal-name" class="input" maxlength="60" required></div>
            <div class="field">
                <label for="save-meal-servings">Recipe yield (total servings)</label>
                <div class="input-unit">
                    <input type="number" id="save-meal-servings" class="input" min="1" max="50" step="0.5" value="1" inputmode="decimal">
                    <span>servings</span>
                </div>
                <p class="tiny faint">Leave at 1 for a single meal, or enter total servings for batch recipes so you can log 1 serving, ½×, or any scaled portion later.</p>
            </div>
            <button type="submit" class="btn btn-primary btn-block">Save meal</button>
        </form>
    </div>
</div>

<!-- 14. HEALTH IMPORT PREVIEW -->
<div id="modal-health-import" class="overlay hidden" role="dialog" aria-modal="true" aria-labelledby="health-title">
    <div class="overlay-backdrop" onclick="closeHealthImport()"></div>
    <div class="sheet">
        <div class="grabber"></div>
        <div class="sheet-head">
            <div><h3 id="health-title">Import health data</h3><p id="health-preview-range"></p></div>
            <button type="button" class="icon-btn" onclick="closeHealthImport()" aria-label="Close">${svgIcon('xmark')}</button>
        </div>
        <div class="detail-list" id="health-preview-list"></div>
        <p class="list-label mt-5 mb-1">Latest readings</p>
        <div class="detail-list" id="health-preview-sample"></div>
        <div class="sheet-body mt-5">
            <div class="field" id="health-calories-field"><label for="health-calories-kind">Calories burned</label>
                <select id="health-calories-kind" class="select">
                    <option value="total">Total burned, incl. resting</option>
                    <option value="active">Active / exercise only</option>
                </select>
            </div>
            <div class="field" id="health-weight-field"><label for="health-weight-unit">Weight unit</label>
                <select id="health-weight-unit" class="select"><option value="kg">Kilograms (kg)</option><option value="lbs">Pounds (lbs)</option></select>
            </div>
            <p class="small faint" id="health-import-note">This updates readings for the dates shown. Your meals and manual weigh-ins stay the same.</p>
            <p class="small faint hidden" id="health-sample-note">These are example readings. Importing them will add them to your diary and may replace synced readings.</p>
        </div>
        <div class="sheet-actions">
            <button type="button" class="btn btn-ghost" onclick="closeHealthImport()">Cancel</button>
            <button type="button" class="btn btn-primary" id="health-import-confirm" onclick="confirmHealthImport()">Import</button>
        </div>
    </div>
</div>

<!-- 15. HEALTH INTEGRATION HUB (APPLE HEALTH ON WEB/iOS · HEALTH CONNECT ON ANDROID) -->
<div id="modal-health-sync" class="overlay hidden" role="dialog" aria-modal="true" aria-labelledby="health-sync-title">
    <div class="overlay-backdrop" onclick="closeHealthSync()"></div>
    <div class="sheet sheet-wide">
        <div class="grabber"></div>
        <div class="sheet-head">
            <div class="min-w-0 flex-1">
                <div class="flex items-center gap-2 flex-wrap">
                    <h3 id="health-sync-title" class="flex items-center gap-1.5">${svgIcon('heart-pulse')}<span id="health-sync-title-text">Apple Health Hub</span></h3>
                    <span id="health-hub-status-pill" class="status-pill off">Ready to connect</span>
                </div>
                <p id="health-sync-message" class="mt-1">Sync activity, weight and nutrition with Apple Health.</p>
            </div>
            <button type="button" class="icon-btn" onclick="closeHealthSync()" aria-label="Close">${svgIcon('xmark')}</button>
        </div>

        <div class="seg health-hub-tabs" role="tablist" aria-label="Health integration methods">
            <button type="button" role="tab" id="health-hub-tab-sync" aria-selected="true" class="is-active" onclick="setHealthHubTab('sync')">${svgIcon('link')}<span id="health-hub-tab-sync-label">iPhone Auto-Sync</span></button>
            <button type="button" role="tab" id="health-hub-tab-file" aria-selected="false" onclick="setHealthHubTab('file')">${svgIcon('upload')}<span>Import File</span></button>
            <button type="button" role="tab" id="health-hub-tab-export" aria-selected="false" onclick="setHealthHubTab('export')">${svgIcon('share')}<span>Send to Health</span></button>
        </div>

        <!-- TAB 1: ANDROID HEALTH CONNECT (NATIVE) OR IPHONE ZERO-PASTE AUTO-SYNC (WEB/iOS) -->
        <div id="health-hub-panel-sync" class="sheet-body health-hub-panel mt-3">
            <div id="health-connect-native-box" class="health-feature-box hc-native-card hidden">
                <div class="flex items-center justify-between gap-2 flex-wrap">
                    <span class="mono-kicker">${svgIcon('heart-pulse')}<span>Import data</span></span>
                    <span id="hc-sdk-status-badge" class="status-pill off">Ready to connect</span>
                </div>
                <p id="hc-status-hint" class="small muted mt-2" aria-live="polite"></p>
                <div id="hc-read-choices" class="hc-choices" role="group" aria-label="Choose what to read from Health Connect">
                    <label><input type="checkbox" id="hc-READ_STEPS" onchange="updateHealthReadButtons()"><span>Steps<small>Compare daily steps with your meals and exercise.</small></span></label>
                    <label><input type="checkbox" id="hc-READ_BODY_FAT" onchange="updateHealthReadButtons()"><span>Body fat<small>See your latest percentage beside your weight trend.</small></span></label>
                    <label><input type="checkbox" id="hc-READ_HYDRATION" onchange="updateHealthReadButtons()"><span>Hydration<small>Count water from other apps toward your daily goal.</small></span></label>
                    <label><input type="checkbox" id="hc-READ_WEIGHT" onchange="updateHealthReadButtons()"><span>Weight<small>Plot weigh-ins from your scale in Progress.</small></span></label>
                    <label><input type="checkbox" id="hc-READ_ACTIVE_CALORIES_BURNED" onchange="updateHealthReadButtons()"><span>Active calories<small>Add recorded activity to your exercise log.</small></span></label>
                    <label><input type="checkbox" id="hc-READ_BASAL_METABOLIC_RATE" onchange="updateHealthReadButtons()"><span>Basal metabolic rate<small>See resting energy and estimate total burn with active calories.</small></span></label>
                </div>
                <div class="flex flex-wrap gap-2 mt-3">
                    <button type="button" id="hc-connect-btn" class="btn btn-primary" onclick="connectAndroidHealthConnect()">${svgIcon('heart-pulse')}<span id="hc-connect-label">Connect Health Connect</span></button>
                    <button type="button" id="hc-sync-now-btn" class="btn btn-primary hidden" onclick="syncAndroidHealthConnect(14, false)">${svgIcon('rotate')}<span>Sync Last 14 Days</span></button>
                    <button type="button" id="hc-install-btn" class="btn btn-primary hidden" onclick="openHealthConnectPlayStore()">${svgIcon('arrow-right')}<span>Update Health Connect</span></button>
                    <button type="button" class="btn btn-soft" onclick="openAndroidHealthConnectSettings()">${svgIcon('gear')}<span>Manage Permissions</span></button>
                </div>
                <label class="toggle-row mt-3">
                    <span>Auto-sync last 7 days when opening app</span>
                    <input type="checkbox" id="hc-auto-sync-toggle" onchange="toggleHealthConnectAutoSync(this.checked)">
                </label>
                <button type="button" class="disclosure mt-2" id="hc-ecosystem-guide-toggle" onclick="toggleHealthConnectEcoGuide()" aria-expanded="false" aria-controls="hc-ecosystem-guide"><span>Link Samsung Health, Fitbit &amp; Google Fit</span><span class="chevron-wrap">${svgIcon('chevron-down')}</span></button>
                <div id="hc-ecosystem-guide" class="hc-eco-guide hidden">
                    <p class="tiny muted mb-2">Google Health Connect links your tracker to MacroFlow. You choose which data to import, including steps, calories burned, weight, body fat &amp; water automatically:</p>
                    <ol class="steps-list">
                        <li><b>Samsung Health (Galaxy Watch &amp; phones):</b> Open <b>Samsung Health</b> → Settings → <b>Health Connect</b> → allow Steps, Activity, Weight &amp; Body Fat.</li>
                        <li><b>Fitbit &amp; Pixel Watch / Wear OS:</b> Open <b>Fitbit</b> → <b>You</b> → <b>Health Connect</b> → turn on <b>Sync with Health Connect</b>.</li>
                        <li><b>Google Fit, Garmin &amp; Wear OS:</b> Open <b>Google Fit</b> (or <b>Garmin Connect</b> / <b>Oura</b>) → Settings → <b>Sync with Health Connect</b>, then tap <b>Sync Last 14 Days</b> above.</li>
                    </ol>
                </div>
                <div class="flex items-center justify-between gap-2 flex-wrap mt-2 pt-2 hc-native-foot">
                    <span class="tiny faint">Processed on this Android device</span>
                    <button type="button" class="btn btn-ghost btn-sm" onclick="openPrivacyPolicy()">${svgIcon('circle-info')}<span>Privacy disclosure</span></button>
                </div>
            </div>

            <div id="health-apple-autosync-box" class="health-feature-box">
                <h4>Choose what to sync</h4>
                <p class="small muted mt-1">Select the Apple Health data to include in your iPhone shortcut.</p>
                <div class="health-metric-grid mt-2" id="health-metric-checks" role="group" aria-label="Metrics to include">
                    <label class="check"><input type="checkbox" id="hs-opt-steps" checked onchange="updateHealthShortcutBuilder()">Steps</label>
                    <label class="check"><input type="checkbox" id="hs-opt-active" checked onchange="updateHealthShortcutBuilder()">Active kcal</label>
                    <label class="check"><input type="checkbox" id="hs-opt-resting" onchange="updateHealthShortcutBuilder()">Resting kcal (Watch)</label>
                    <label class="check"><input type="checkbox" id="hs-opt-weight" checked onchange="updateHealthShortcutBuilder()">Weight</label>
                    <label class="check"><input type="checkbox" id="hs-opt-bf" checked onchange="updateHealthShortcutBuilder()">Body fat %</label>
                    <label class="check"><input type="checkbox" id="hs-opt-water" onchange="updateHealthShortcutBuilder()">Water (ml)</label>
                </div>
                <button type="button" class="btn btn-primary btn-block mt-2" onclick="copyHealthAutoSyncUrl()">${svgIcon('copy')}<span>Copy Auto-Sync URL</span></button>
                <details class="health-links">
                    <summary>View URL and single-day template</summary>
                    <p class="small muted">In Shortcuts, append URL Encoded Text to this prefix.</p>
                    <code id="health-autosync-url" class="health-url-code mono"></code>
                    <p class="small muted mt-2">For a single day, replace the values in this template.</p>
                    <code id="health-autosync-query-hint" class="health-url-code mono"></code>
                    <div class="flex flex-wrap gap-2 mt-2">
                        <button type="button" class="btn btn-soft btn-sm" onclick="copyHealthQueryUrlTemplate()">${svgIcon('link')}<span>Copy template</span></button>
                        <button type="button" class="btn btn-ghost btn-sm" id="health-test-autosync-btn" onclick="testHealthAutoSyncDemo()">${svgIcon('flask')}<span>Preview sample</span></button>
                    </div>
                </details>
            </div>

            <details id="health-apple-paste-wrap">
                <summary>Paste health data</summary>
                <div class="field">
                    <div class="flex items-center justify-between gap-2">
                        <label for="health-sync-paste">Shortcut text, JSON or URL</label>
                        <button type="button" class="btn btn-ghost btn-sm shrink-0" style="white-space:nowrap" onclick="loadSampleHealthData()">${svgIcon('flask')}<span>Load sample</span></button>
                    </div>
                    <textarea id="health-sync-paste" rows="3" class="textarea mono" style="min-height:84px;font-size:12.5px" placeholder="MacroFlow Health&#10;steps&#10;Nov 8, 2026 at 12:00 AM&#10;8,432" autocomplete="off" autocapitalize="off" spellcheck="false" oninput="previewPastedHealthData()"></textarea>
                    <div id="health-sync-preview" class="small muted hidden" style="margin-top:6px;padding:8px 10px;border-radius:8px;background:var(--surface-2);border:1px solid var(--border)"></div>
                </div>
                <div class="grid-2 mt-2">
                    <button type="button" class="btn btn-soft" onclick="syncFromAppleHealth()">${svgIcon('clipboard')}<span>Read clipboard</span></button>
                    <button type="button" class="btn btn-primary" onclick="syncPastedHealthData()">${svgIcon('rotate')}<span>Sync data</span></button>
                </div>
            </details>

            <button type="button" class="disclosure" id="health-sync-guide-toggle" onclick="toggleHealthSyncGuide()" aria-expanded="false" aria-controls="health-sync-guide"><span>Set up an iPhone shortcut</span><span class="chevron-wrap">${svgIcon('chevron-down')}</span></button>
            <div id="health-sync-guide" class="hidden">
                <p class="small muted mb-3">First, check that the readings you want appear in the Health app on your iPhone.</p>
                <ol class="steps-list">
                    <li>Open <b>Shortcuts</b>, tap <b>+</b> and name the shortcut <b>MacroFlow Health</b>.</li>
                    <li>Add <b>Find Health Samples</b> for each metric you chose. Select the last 7 days and use <b>Group by Day</b> for steps and energy.
                        <div class="hs-types">
                            <span>${svgIcon('shoe-prints')}Steps <em>Group by Day</em></span>
                            <span>${svgIcon('fire')}Active Energy <em>Group by Day</em></span>
                            <span>${svgIcon('weight-scale')}Weight</span>
                            <span>${svgIcon('percent')}Body Fat %</span>
                        </div>
                    </li>
                    <li>Add a <b>Text</b> action and paste the template for your selected metrics.
                        <div class="hs-text" id="health-shortcut-text-preview" aria-label="Text action layout">
                            <div class="hs-word">MacroFlow Health</div>
                            <div class="hs-word">steps</div><div><span class="hs-chip c1">Health Samples · Start Date</span></div><div><span class="hs-chip c1">Health Samples · Value</span></div>
                            <div class="hs-word">active</div><div><span class="hs-chip c2">Health Samples 2 · Start Date</span></div><div><span class="hs-chip c2">Health Samples 2 · Value</span></div>
                            <div class="hs-word">weight</div><div><span class="hs-chip c3">Health Samples 3 · Start Date</span></div><div><span class="hs-chip c3">Health Samples 3 · Value</span></div><div><span class="hs-chip c3">Health Samples 3 · Unit</span></div>
                            <div class="hs-word">body fat</div><div><span class="hs-chip c4">Health Samples 4 · Start Date</span></div><div><span class="hs-chip c4">Health Samples 4 · Value</span></div>
                        </div>
                        <button type="button" class="btn btn-soft btn-sm mt-2" onclick="copyShortcutTemplate()">${svgIcon('copy')}<span>Copy Text template</span></button>
                    </li>
                    <li>To sync by URL, add <b>URL Encode</b> with Text as the input. In <b>Open URLs</b>, paste your Auto-Sync URL prefix and append <em>URL Encoded Text</em>. For manual imports, end with <b>Copy to Clipboard</b> instead.</li>
                    <li>For daily sync, open <b>Automation</b> in Shortcuts. Tap <b>+</b>, choose <b>Time of Day</b>, then select <b>Run Immediately</b> and <b>MacroFlow Health</b>.</li>
                </ol>
            </div>
        </div>

        <!-- TAB 2: DIRECT FILE IMPORT (SAMSUNG HEALTH / FITBIT / GOOGLE FIT ON ANDROID · FULL SUITE ON WEB) -->
        <div id="health-hub-panel-file" class="sheet-body health-hub-panel hidden mt-3">
            <button type="button" id="health-file-dropzone" class="health-dropzone" onclick="triggerHealthImport()">
                <span class="health-drop-ico" aria-hidden="true">${svgIcon('upload')}</span>
                <b class="small">Drop Health files here or tap to browse</b>
                <p class="tiny muted mt-1">Files are read on this device. You can review each entry before importing.</p>
                <div id="health-file-pills-apple" class="health-format-pills mt-2">
                    <span class="badge">Health Auto Export .json</span>
                    <span class="badge">Apple Health export.zip / .xml</span>
                    <span class="badge">Samsung Health / Fitbit / Google Fit CSV</span>
                    <span class="badge">Shortcut .txt</span>
                </div>
                <div id="health-file-pills-android" class="health-format-pills mt-2 hidden">
                    <span class="badge">Samsung Health CSV</span>
                    <span class="badge">Fitbit Export CSV / JSON</span>
                    <span class="badge">Google Fit Takeout ZIP / CSV</span>
                    <span class="badge">Health JSON / CSV</span>
                </div>
            </button>
            <div class="grid-2">
                <button type="button" class="btn btn-primary" onclick="triggerHealthImport()">${svgIcon('file-arrow-up')}<span>Choose health files</span></button>
                <button type="button" class="btn btn-soft" id="health-sample-json-btn" onclick="loadSampleHealthAutoExportJson()">${svgIcon('flask')}<span id="health-sample-json-label">Try Health Auto Export JSON</span></button>
            </div>
            <div id="health-file-guide-apple" class="health-tip-box">
                <b class="tiny uppercase" style="letter-spacing:.05em">How to export health history</b>
                <ol class="steps-list mt-1">
                    <li><b>iPhone / Apple Health:</b> Open iPhone <b>Health</b> app → tap your profile photo → <b>Export All Health Data</b> → select <span class="mono">export.zip</span> or <span class="mono">export.xml</span>.</li>
                    <li><b>Samsung Health / Google Takeout / Fitbit / Health Auto Export:</b> Drop daily JSON or CSV exports directly above to migrate historical weight, steps, and activity in seconds.</li>
                </ol>
            </div>
            <div id="health-file-guide-android" class="health-tip-box hidden">
                <b class="tiny uppercase" style="letter-spacing:.05em">How to import Android tracker history</b>
                <ol class="steps-list mt-1">
                    <li><b>Samsung Health:</b> Open <b>Samsung Health</b> → Settings → <b>Download personal data</b> → choose your <span class="mono">.csv</span> files (<span class="mono">step_daily_trend</span>, <span class="mono">weight</span>, <span class="mono">calories_burned</span>) or <span class="mono">.zip</span> archive above.</li>
                    <li><b>Google Fit &amp; Fitbit:</b> Download your <b>Google Takeout</b> (Google Fit) or <b>Fitbit</b> CSV/JSON export to import historical steps, calories burned, weight &amp; body fat in seconds.</li>
                </ol>
            </div>
            <div class="flex items-center justify-between gap-3 pt-1">
                <span class="tiny faint" id="health-hub-file-status">No health files imported yet.</span>
                <button type="button" class="btn btn-ghost btn-sm hidden" id="health-hub-remove-btn" onclick="removeImportedHealthData()">Remove imported</button>
            </div>
        </div>

        <!-- TAB 3: 2-WAY WRITE-BACK TO HEALTH CONNECT / APPLE HEALTH -->
        <div id="health-hub-panel-export" class="sheet-body health-hub-panel hidden mt-3">
            <div class="flex items-center justify-between gap-2">
                <span class="mono-kicker">${svgIcon('share')}<span id="health-writeback-kicker-text">NUTRITION READY FOR APPLE HEALTH</span></span>
                <span class="badge" id="health-writeback-date">Today</span>
            </div>
            <div id="health-writeback-grid" class="health-wb-grid"></div>
            <div id="health-connect-writeback-guide" class="hidden">
                <p class="small muted">Select what to send for this date. Apps you allow in Health Connect can read these totals.</p>
                <div class="hc-choices" role="group" aria-label="Choose what to write to Health Connect">
                    <label><input type="checkbox" id="hc-WRITE_NUTRITION" onchange="updateHealthWriteButton()"><span>Nutrition<small id="hc-send-food"></small></span></label>
                    <label><input type="checkbox" id="hc-WRITE_HYDRATION" onchange="updateHealthWriteButton()"><span>Hydration<small id="hc-send-water"></small></span></label>
                </div>
                <p class="small muted">Sending again updates the same daily record. Imported water is excluded.</p>
            </div>
            <div class="grid-2">
                <button type="button" class="btn btn-primary" id="health-write-shortcut-btn" onclick="launchAppleHealthWriteShortcut()">${svgIcon('heart-pulse')}<span id="health-write-shortcut-label">Open in Apple Shortcuts</span></button>
                <button type="button" class="btn btn-soft" onclick="copyTodayForAppleHealth()">${svgIcon('copy')}<span>Copy Nutrition JSON</span></button>
            </div>
            <button type="button" class="btn btn-ghost btn-block" onclick="exportNutritionCsv()">${svgIcon('file-csv')}<span>Download Full Nutrition History (CSV)</span></button>
            <div id="health-apple-writeback-guide" class="health-tip-box">
                <b class="tiny uppercase" style="letter-spacing:.05em">2-Way Write-Back Shortcut (3 actions)</b>
                <ol class="steps-list mt-1">
                    <li>Create an iPhone Shortcut named <b>MacroFlow Log Nutrition</b>.</li>
                    <li>Add <b>Get Dictionary from Input</b> (using <em>Shortcut Input</em>).</li>
                    <li>Add <b>Log Health Sample</b> actions for <b>Dietary Energy</b> (<span class="mono">calories</span>), <b>Protein</b> (<span class="mono">protein</span>), <b>Carbohydrates</b> (<span class="mono">carbs</span>), <b>Total Fat</b> (<span class="mono">fat</span>), <b>Fiber</b> (<span class="mono">fiber</span>), and <b>Water</b> (<span class="mono">waterMl</span>).</li>
                </ol>
            </div>
            <details class="options">
                <summary><span>Preview JSON payload</span><span class="chevron-wrap">${svgIcon('chevron-down')}</span></summary>
                <pre id="health-writeback-json" class="health-json-pre mono"></pre>
            </details>
        </div>
    </div>
</div>

<!-- 16. BARCODE SCANNER -->
<div id="modal-scanner" class="scanner hidden" role="dialog" aria-modal="true" aria-labelledby="scanner-title">
    <video id="scanner-video" playsinline muted autoplay aria-hidden="true"></video>
    <div class="scan-mask"><div class="scan-window" id="scanner-window"><span class="corner tl"></span><span class="corner tr"></span><span class="corner bl"></span><span class="corner br"></span><div class="scan-laser"></div></div></div>
    <div class="scan-top">
        <button type="button" class="scan-btn" onclick="closeScannerModal()" aria-label="Close scanner">${svgIcon('xmark')}</button>
        <h2 id="scanner-title">Scan barcode</h2>
        <div class="scan-tools">
            <button type="button" class="scan-btn hidden" id="scanner-zoom" onclick="cycleZoom()" aria-label="Zoom">1×</button>
            <button type="button" class="scan-btn hidden" id="scanner-switch" onclick="switchCamera()" aria-label="Switch camera">${svgIcon('camera-rotate')}</button>
            <button type="button" class="scan-btn hidden" id="scanner-torch" onclick="toggleTorch()" aria-label="Toggle flashlight" aria-pressed="false">${svgIcon('bolt')}</button>
        </div>
    </div>
    <div class="scan-panel">
        <div class="inner">
            <p id="scanner-status" class="scan-status" role="status" aria-live="polite"><span class="dot"></span><span id="scanner-status-text">Starting camera…</span></p>
            <p id="scanner-hint" class="scan-hint">Line the barcode up inside the frame and hold steady.</p>
            <div id="scanner-result" class="hidden mt-3"></div>
            <div class="scan-actions" id="scanner-actions">
                <button type="button" class="btn btn-soft" onclick="scanBarcodeFromPhoto()">${svgIcon('image')}<span>From photo</span></button>
                <button type="button" class="btn btn-soft" onclick="toggleManualBarcode()">${svgIcon('keyboard')}<span>Type number</span></button>
                <button type="button" class="btn btn-soft ai-key-only" onclick="startDirectLabelScan()">${svgIcon('table-list')}<span>Nutrition label</span></button>
                <button type="button" class="btn btn-soft ai-key-only" onclick="scanMealPhotoFromScanner()">${svgIcon('camera')}<span>Meal plate</span></button>
            </div>
            <form id="manual-barcode-form" class="hidden flex gap-2 mt-3" onsubmit="event.preventDefault(); processManualBarcodeSearch()">
                <input type="text" id="manual-barcode-input" inputmode="numeric" autocomplete="off" placeholder="EAN / UPC / JAN (8–14)" class="input mono flex-1" aria-label="Barcode number">
                <button class="btn btn-primary" type="submit">Look up</button>
            </form>
            <label class="check batch-toggle"><input type="checkbox" id="scanner-batch" onchange="toggleBatchMode(this.checked)">Scan several products in a row</label>
        </div>
    </div>
    <input type="file" id="barcode-photo-input" accept="image/*" class="hidden" onchange="decodeBarcodePhoto(event)">
    <input type="file" id="label-photo-input" accept="image/*" capture="environment" class="hidden" onchange="onLabelPhotoChosen(event)">
</div>

<!-- 17. GLOBAL COMMAND & OMNIBOX PALETTE (⌘K) -->
<div id="modal-omnibox" class="overlay omnibox-overlay hidden" role="dialog" aria-modal="true" aria-label="Command palette and quick food log">
    <div class="overlay-backdrop" onclick="if (typeof closeOmniboxModal === 'function') closeOmniboxModal(); else hideOverlay('modal-omnibox')"></div>
    <div class="omnibox-palette">
        <div class="omnibox-bar">
            <span class="omnibox-lead" aria-hidden="true">${svgIcon('magnifying-glass')}</span>
            <input type="text" id="omnibox-input" class="omnibox-input" autocomplete="off" spellcheck="false" placeholder="Type &quot;3 eggs, 80g oats&quot; to log, or search foods, recipes &amp; commands…" oninput="onOmniboxInput(this.value)" onkeydown="onOmniboxKeydown(event)" aria-label="Omnibox command and food search">
            <button type="button" class="omnibox-esc" onclick="if (typeof closeOmniboxModal === 'function') closeOmniboxModal(); else hideOverlay('modal-omnibox')" aria-label="Close omnibox"><kbd>Esc</kbd></button>
        </div>
        <div id="omnibox-nlp-preview" class="omnibox-nlp" aria-live="polite"></div>
        <div id="omnibox-results" class="omnibox-results" role="listbox" aria-label="Omnibox results"></div>
        <div class="omnibox-foot">
            <span><kbd>Enter</kbd> to log parsed meal</span>
            <span><kbd>↑↓</kbd> navigate</span>
            <span><kbd>Esc</kbd> close</span>
        </div>
    </div>
</div>

<!-- 18. RECIPES & MEAL-PREP STUDIO -->
<div id="modal-recipe-builder" class="overlay hidden" data-active-recipe-tab="saved" role="dialog" aria-modal="true" aria-labelledby="recipe-builder-title">
    <div class="overlay-backdrop" onclick="if (typeof closeRecipeBuilderModal === 'function') closeRecipeBuilderModal(); else hideOverlay('modal-recipe-builder')"></div>
    <div class="sheet sheet-flex sheet-wide recipe-studio-sheet">
        <div class="sheet-sticky-top">
            <div class="grabber"></div>
            <div class="sheet-head">
                <div>
                    <h3 id="recipe-builder-title">Recipes &amp; meal prep</h3>
                    <p>Log a serving or weigh your portion.</p>
                </div>
                <button type="button" class="icon-btn" onclick="if (typeof closeRecipeBuilderModal === 'function') closeRecipeBuilderModal(); else hideOverlay('modal-recipe-builder')" aria-label="Close">${svgIcon('xmark')}</button>
            </div>
            <div class="seg recipe-studio-tabs" id="recipe-studio-tabs" role="tablist" aria-label="Recipes view">
                <button type="button" role="tab" id="recipe-tab-btn-saved" data-recipe-tab="saved" class="is-active" aria-selected="true" onclick="if (typeof setRecipeStudioTab === 'function') setRecipeStudioTab('saved')">Saved <span class="recipe-tab-count" id="recipe-saved-count">0</span></button>
                <button type="button" role="tab" id="recipe-tab-btn-builder" data-recipe-tab="builder" aria-selected="false" onclick="if (typeof setRecipeStudioTab === 'function') setRecipeStudioTab('builder')"><span id="recipe-builder-tab-label">New recipe</span></button>
            </div>
        </div>

        <div class="sheet-scroll-body recipe-studio-scroll">
            <section id="recipe-saved-section" class="recipe-saved-section recipe-tab-saved hidden" aria-label="Saved recipes">
                <div class="recipe-meal-picker-wrap">
                    <span class="recipe-meal-picker-label">Log to</span>
                    <div class="recipe-meal-pills" id="recipe-saved-meal-pills" role="group" aria-label="Log recipe to meal">
                        <button type="button" data-meal="breakfast" onclick="setRecipeLogMeal('breakfast')" aria-label="Log to Breakfast">Breakfast</button>
                        <button type="button" data-meal="lunch" onclick="setRecipeLogMeal('lunch')" aria-label="Log to Lunch">Lunch</button>
                        <button type="button" data-meal="dinner" onclick="setRecipeLogMeal('dinner')" aria-label="Log to Dinner">Dinner</button>
                        <button type="button" data-meal="snacks" onclick="setRecipeLogMeal('snacks')" aria-label="Log to Snacks">Snacks</button>
                    </div>
                </div>
                <div id="recipe-saved-list" class="recipe-saved-list"></div>
            </section>

            <div id="recipe-saved-empty" class="recipe-empty-card recipe-tab-saved hidden">
                <div class="recipe-empty-ico" aria-hidden="true">${svgIcon('utensils')}</div>
                <p class="recipe-empty-title">No saved recipes yet</p>
                <p class="recipe-empty-sub">Combine ingredients once to log servings or exact weighed bowls in one tap.</p>
                <button type="button" class="btn btn-primary btn-sm" onclick="if (typeof setRecipeStudioTab === 'function') setRecipeStudioTab('builder')">${svgIcon('plus')}<span>Create your first recipe</span></button>
            </div>

            <form class="recipe-builder-form recipe-tab-builder" id="recipe-builder-form" onsubmit="event.preventDefault(); saveRecipeBuilder()">
                <input type="hidden" id="recipe-edit-id" value="">
                <div class="recipe-builder-divider" id="recipe-builder-divider">
                    <span class="cf-card-title" id="recipe-form-heading">New batch recipe</span>
                    <button type="button" id="recipe-reset-btn" class="btn btn-soft btn-sm hidden" onclick="resetRecipeBuilderForm()">Start fresh</button>
                </div>

                <div id="recipe-macro-summary" class="recipe-macro-summary" aria-live="polite"></div>

                <section class="cf-card" aria-label="Recipe details">
                    <div class="cf-card-head">
                        <span class="cf-card-title">Recipe details</span>
                    </div>
                    <div class="field">
                        <label for="recipe-name">Recipe name *</label>
                        <input type="text" id="recipe-name" class="input" placeholder="e.g. Turkey Chili Meal-Prep Batch" maxlength="80" required>
                    </div>
                    <div class="grid-2 cf-row-gap">
                        <div class="field">
                            <label for="recipe-servings">Total servings</label>
                            <div class="input-unit">
                                <input type="number" id="recipe-servings" class="input num" min="0.5" max="100" step="0.5" value="4" inputmode="decimal" oninput="if (typeof updateRecipeMacroSummary === 'function') updateRecipeMacroSummary(); else if (typeof renderRecipeBuilder === 'function') renderRecipeBuilder()">
                            </div>
                        </div>
                        <div class="field">
                            <label for="recipe-cooked-weight">Cooked pot weight</label>
                            <div class="input-unit">
                                <input type="number" id="recipe-cooked-weight" class="input num" placeholder="Optional" min="0" step="1" inputmode="numeric" oninput="if (typeof updateRecipeMacroSummary === 'function') updateRecipeMacroSummary(); else if (typeof renderRecipeBuilder === 'function') renderRecipeBuilder()">
                                <span>g</span>
                            </div>
                        </div>
                    </div>
                    <p class="cf-helper-text">Add cooked pot weight to weigh exact bowls on a kitchen scale later.</p>
                </section>

                <section class="cf-card" aria-label="Recipe ingredients">
                    <div class="cf-card-head">
                        <span class="cf-card-title">Ingredients</span>
                        <span class="cf-micros-badge hidden" id="recipe-ing-count">0</span>
                    </div>
                    <div class="field recipe-ing-adder">
                        <div class="recipe-search-wrap">
                            ${svgIcon('magnifying-glass')}
                            <input type="search" id="recipe-ing-query" class="input" autocomplete="off" placeholder='Search foods or "500g chicken"…' oninput="searchRecipeIngredients(this.value)">
                        </div>
                        <div id="recipe-ing-results" class="recipe-ing-results hidden"></div>
                    </div>
                    <div id="recipe-ing-list" class="recipe-ing-list"></div>
                </section>
            </form>
        </div>

        <div class="sheet-sticky-bottom sheet-actions recipe-footer-saved recipe-tab-saved">
            <button type="button" class="btn btn-primary" onclick="if (typeof startNewRecipeInStudio === 'function') startNewRecipeInStudio(); else if (typeof setRecipeStudioTab === 'function') setRecipeStudioTab('builder')">${svgIcon('plus')}<span>Build new recipe</span></button>
        </div>
        <div class="sheet-sticky-bottom sheet-actions recipe-footer-builder recipe-tab-builder">
            <button type="button" id="recipe-delete-btn" class="btn btn-danger hidden" style="flex:0 0 auto" onclick="deleteRecipeBuilder()" aria-label="Delete recipe">${svgIcon('trash-can')}<span>Delete</span></button>
            <button type="button" class="btn btn-soft" style="flex:0 0 auto" onclick="if (typeof closeRecipeBuilderModal === 'function') closeRecipeBuilderModal(); else hideOverlay('modal-recipe-builder')">Cancel</button>
            <button type="button" id="recipe-save-btn" class="btn btn-primary" onclick="saveRecipeBuilder()">${svgIcon('floppy-disk')}<span>Save recipe</span></button>
        </div>
    </div>
</div>

<!-- 19. DAILY ROUTINE & RECURRING ITEMS -->
<div id="modal-recurring" class="overlay hidden" role="dialog" aria-modal="true" aria-labelledby="recurring-title">
    <div class="overlay-backdrop" onclick="if (typeof closeRecurringModal === 'function') closeRecurringModal(); else hideOverlay('modal-recurring')"></div>
    <div class="sheet sheet-wide">
        <div class="grabber"></div>
        <div class="sheet-head">
            <div>
                <h3 id="recurring-title">Daily routine</h3>
                <p>Choose which foods and supplements to log each day.</p>
            </div>
            <button type="button" class="icon-btn" onclick="if (typeof closeRecurringModal === 'function') closeRecurringModal(); else hideOverlay('modal-recurring')" aria-label="Close">${svgIcon('xmark')}</button>
        </div>
        <div class="sheet-body">
            <div>
                <p class="list-label mb-2">Your routine</p>
                <div id="recurring-items-list" class="recurring-items-list"></div>
            </div>

            <div class="field">
                <label for="recurring-search-input">Add a food or supplement</label>
                <div class="recurring-adder-row">
                    <div class="recipe-search-wrap">
                        ${svgIcon('magnifying-glass')}
                        <input type="search" id="recurring-search-input" class="input" autocomplete="off" placeholder="Search foods or supplements" oninput="searchRecurringFood(this.value)">
                    </div>
                    <select id="recurring-add-meal" class="select recurring-select" aria-label="Default meal slot">
                        <option value="breakfast">Breakfast</option>
                        <option value="lunch">Lunch</option>
                        <option value="dinner">Dinner</option>
                        <option value="snacks">Snacks</option>
                    </select>
                </div>
                <div id="recurring-search-results" class="recurring-search-results"></div>
            </div>

            <div>
                <p class="list-label mb-2">One-tap presets</p>
                <div id="recurring-presets-list" class="recurring-presets-grid"></div>
            </div>
        </div>
        <div class="sheet-actions">
            <button type="button" class="btn btn-soft" style="flex:0 0 auto" onclick="closeRecurringModal(); openCustomFoodModal()">${svgIcon('pen')}<span>Create custom</span></button>
            <button type="button" class="btn btn-primary" onclick="closeRecurringModal()">Done</button>
        </div>
    </div>
</div>

<!-- 20. FASTING START-TIME & PROTOCOL EDITOR -->
<div id="modal-fasting-edit" class="overlay center hidden" role="dialog" aria-modal="true" aria-labelledby="fasting-edit-title">
    <div class="overlay-backdrop" onclick="closeFastingEditModal()"></div>
    <div class="sheet">
        <div class="grabber"></div>
        <div class="sheet-head">
            <div>
                <h3 id="fasting-edit-title">Adjust fast</h3>
                <p id="fasting-edit-current">Backdate your start time or switch target window.</p>
            </div>
            <button type="button" class="icon-btn" onclick="closeFastingEditModal()" aria-label="Close">${svgIcon('xmark')}</button>
        </div>
        <form class="sheet-body" onsubmit="event.preventDefault(); applyFastingEditModal()">
            <div>
                <p class="list-label mb-2">Quick backdate</p>
                <div class="fasting-quick-chips" role="group" aria-label="Quick backdate presets">
                    <button type="button" class="chip" onclick="presetFastingEditInput('0.5')">30m ago</button>
                    <button type="button" class="chip" onclick="presetFastingEditInput('1')">1h ago</button>
                    <button type="button" class="chip" onclick="presetFastingEditInput('2')">2h ago</button>
                    <button type="button" class="chip" onclick="presetFastingEditInput('4')">4h ago</button>
                    <button type="button" class="chip" onclick="presetFastingEditInput('8')">8h ago</button>
                    <button type="button" class="chip" onclick="presetFastingEditInput('20:00')">8:00 PM</button>
                </div>
            </div>
            <div class="grid-2">
                <div class="field">
                    <label for="fasting-edit-input">Hours ago or 24h time</label>
                    <input type="text" id="fasting-edit-input" class="input mono" placeholder="e.g. 2.5 or 20:30" autocomplete="off" oninput="previewFastingEditModal()">
                </div>
                <div class="field">
                    <label for="fasting-edit-protocol">Target window</label>
                    <select id="fasting-edit-protocol" class="select" onchange="previewFastingEditModal()">
                        <option value="14">14:10 (14h)</option>
                        <option value="16">16:8 (16h)</option>
                        <option value="18">18:6 (18h)</option>
                        <option value="20">20:4 (20h)</option>
                        <option value="24">OMAD (24h)</option>
                    </select>
                </div>
            </div>
            <p id="fasting-edit-preview" class="tiny muted num" aria-live="polite"></p>
            <div class="sheet-actions">
                <button type="button" class="btn btn-ghost" onclick="closeFastingEditModal()">Cancel</button>
                <button type="submit" class="btn btn-primary" id="fasting-edit-save-btn">Update fast</button>
            </div>
        </form>
    </div>
</div>

<!-- 20B. MEAL PLANNER & DAY TEMPLATES -->
<div id="modal-meal-planner" class="overlay hidden" role="dialog" aria-modal="true" aria-labelledby="meal-planner-title">
    <div class="overlay-backdrop" onclick="closeMealPlannerModal()"></div>
    <div class="sheet sheet-wide">
        <div class="grabber"></div>
        <div class="sheet-head">
            <div>
                <h3 id="meal-planner-title" class="flex items-center gap-1.5">${svgIcon('calendar-check')}<span>Meal templates</span></h3>
                <p>Save a day of meals to use again on another date.</p>
            </div>
            <button type="button" class="icon-btn" onclick="closeMealPlannerModal()" aria-label="Close">${svgIcon('xmark')}</button>
        </div>
        <div class="sheet-body">
            <form class="planner-save-box" onsubmit="event.preventDefault(); saveCurrentDayAsTemplate()">
                <div class="flex items-center justify-between gap-2">
                    <span class="mono-kicker">Save this day</span>
                    <button type="button" class="link-btn tiny" onclick="closeMealPlannerModal(); openGroceryListModal()">Grocery list</button>
                </div>
                <p id="planner-current-summary" class="tiny muted mt-1"></p>
                <div class="planner-save-row mt-2">
                    <input type="text" id="planner-template-name" class="input flex-1" maxlength="60" placeholder="Name, e.g. Training day" aria-label="Day template name">
                    <button type="submit" class="btn btn-primary btn-sm" id="planner-save-btn">${svgIcon('floppy-disk')}<span>Save day</span></button>
                </div>
            </form>

            <div class="planner-target-bar">
                <div class="flex items-center justify-between gap-2 flex-wrap">
                    <span class="mono-kicker">Use a template</span>
                    <div class="flex items-center gap-1.5">
                        <button type="button" class="chip" onclick="setPlannerTargetPreset(0)">Today</button>
                        <button type="button" class="chip" onclick="setPlannerTargetPreset(1)">Tomorrow</button>
                        <button type="button" class="chip" onclick="setPlannerTargetPreset(2)">+2 days</button>
                    </div>
                </div>
                <div class="grid-2 mt-2">
                    <div class="field"><label for="planner-target-date">Date</label><input type="date" id="planner-target-date" class="input" onchange="renderMealPlannerModal()"></div>
                    <div class="field"><label for="planner-apply-mode">Meals on this date</label>
                        <select id="planner-apply-mode" class="select" onchange="renderMealPlannerModal()">
                            <option value="append">Add to existing meals</option>
                            <option value="replace">Replace existing meals</option>
                        </select>
                    </div>
                </div>
            </div>

            <div>
                <p class="list-label mb-2">Saved day templates</p>
                <div id="planner-templates-list" class="planner-templates-list"></div>
            </div>
        </div>
    </div>
</div>

<!-- 20C. SMART CATEGORIZED GROCERY LIST -->
<div id="modal-grocery-list" class="overlay hidden" role="dialog" aria-modal="true" aria-labelledby="grocery-list-title">
    <div class="overlay-backdrop" onclick="closeGroceryListModal()"></div>
    <div class="sheet sheet-wide">
        <div class="grabber"></div>
        <div class="sheet-head">
            <div>
                <h3 id="grocery-list-title" class="flex items-center gap-1.5">${svgIcon('cart-shopping')}<span>Grocery list</span></h3>
                <p id="grocery-list-summary">Choose which meals or recipes to shop for.</p>
            </div>
            <button type="button" class="icon-btn" onclick="closeGroceryListModal()" aria-label="Close">${svgIcon('xmark')}</button>
        </div>
        <div class="sheet-body">
            <div>
                <span class="mono-kicker">Include ingredients from</span>
                <div class="grocery-source-row mt-2" role="group" aria-label="Generate grocery list source">
                    <button type="button" class="chip" id="grocery-gen-plans" aria-expanded="false" aria-controls="grocery-upcoming" onclick="togglePlanGroceries()">${svgIcon('calendar-days')} Upcoming plans</button>
                    <button type="button" class="chip" id="grocery-gen-today" onclick="generateGroceryList('today')">Today’s meals</button>
                    <button type="button" class="chip" id="grocery-gen-week" onclick="generateGroceryList('week')">Last 7 days</button>
                    <button type="button" class="chip" id="grocery-gen-recipes" onclick="generateGroceryList('recipes')">Saved recipes</button>
                    <button type="button" class="chip" id="grocery-gen-templates" onclick="generateGroceryList('templates')">Day templates</button>
                </div>
            </div>

            <section id="grocery-upcoming" class="hidden" aria-label="Upcoming plans">
                <h4>Next 7 days</h4>
                <div id="grocery-pick"></div>
                <div id="grocery-preview" aria-live="polite"></div>
                <button type="button" class="btn btn-primary" id="grocery-make" onclick="applyPlanGroceries()">Update shopping list</button>
            </section>
            <form class="grocery-add-row" onsubmit="event.preventDefault(); addCustomGroceryItem()">
                <input type="text" id="grocery-custom-name" class="input flex-1" placeholder="Add an item" aria-label="Custom grocery item name">
                <input type="text" id="grocery-custom-amount" class="input" style="width:96px" placeholder="Quantity" aria-label="Custom item quantity">
                <button type="submit" class="btn btn-soft btn-sm">${svgIcon('plus')}<span>Add</span></button>
            </form>

            <div id="grocery-list-container" class="grocery-list-container"></div>
        </div>
        <div class="sheet-actions">
            <button type="button" class="btn btn-ghost" style="flex:0 0 auto" onclick="clearCheckedGroceries()">Clear checked</button>
            <button type="button" class="btn btn-primary" onclick="copyGroceryListForReminders()">${svgIcon('copy')}<span id="grocery-copy-reminders-label">Copy for Reminders</span></button>
        </div>
    </div>
</div>

<!-- 21. ACCESSIBLE IN-APP CONFIRMATION DIALOG -->
<div id="modal-confirm" class="overlay center hidden" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-message">
    <div class="overlay-backdrop" onclick="closeConfirmDialog()"></div>
    <div class="sheet">
        <div class="grabber"></div>
        <div class="sheet-head">
            <div>
                <h3 id="confirm-title">Confirm action</h3>
                <p id="confirm-message" class="mt-1"></p>
            </div>
            <button type="button" class="icon-btn" onclick="closeConfirmDialog()" aria-label="Close">${svgIcon('xmark')}</button>
        </div>
        <div class="sheet-actions">
            <button type="button" class="btn btn-ghost" id="confirm-cancel-btn" onclick="closeConfirmDialog()">Cancel</button>
            <button type="button" class="btn btn-primary" id="confirm-ok-btn" onclick="resolveConfirmDialog()">Confirm</button>
        </div>
    </div>
</div>

<!-- Badges -->
<div id="modal-badges" class="overlay hidden" role="dialog" aria-modal="true" aria-labelledby="badges-title">
    <div class="overlay-backdrop" onclick="closeBadgesSheet()"></div>
    <div class="sheet">
        <div class="grabber"></div>
        <div class="sheet-head">
            <div>
                <h3 id="badges-title">Badges</h3>
                <p id="badges-summary">0 of ${BADGE_TOTAL_LABEL} unlocked</p>
            </div>
            <button type="button" class="icon-btn" onclick="closeBadgesSheet()" aria-label="Close">${svgIcon('xmark')}</button>
        </div>
        <div class="sheet-body gx-sheet-body">
            <div class="gx-hero">
                <div class="gx-streak"><span class="gx-streak-ico" aria-hidden="true">${svgIcon('fire')}</span><div><b id="badges-streak" class="num">0</b><span>day streak</span></div></div>
                <div class="gx-streak gx-best"><span class="gx-streak-ico" aria-hidden="true">${svgIcon('trophy')}</span><div><b id="badges-best" class="num">0</b><span>best streak</span></div></div>
            </div>
            <span class="gx-bar gx-summary-bar" aria-hidden="true"><i id="badges-summary-fill"></i></span>
            <div id="badge-detail" class="gx-detail" aria-live="polite"></div>
            <div id="badges-grid" class="gx-cats"></div>
        </div>
    </div>
</div>

<div id="modal-text-copy" class="overlay center hidden" role="dialog" aria-modal="true" aria-labelledby="text-copy-title">
    <div class="overlay-backdrop" onclick="closeTextCopyModal()"></div>
    <div class="sheet">
        <div class="grabber"></div>
        <div class="sheet-head">
            <div>
                <h3 id="text-copy-title">Copy text</h3>
                <p>Clipboard access was restricted here. Press ⌘C / Ctrl+C to copy the selected text.</p>
            </div>
            <button type="button" class="icon-btn" onclick="closeTextCopyModal()" aria-label="Close">${svgIcon('xmark')}</button>
        </div>
        <div class="sheet-body">
            <textarea id="text-copy-area" class="textarea mono" rows="8" readonly style="font-size:12.5px;min-height:160px"></textarea>
        </div>
        <div class="sheet-actions">
            <button type="button" class="btn btn-soft" onclick="selectTextCopyArea()">Select all</button>
            <button type="button" class="btn btn-primary" onclick="closeTextCopyModal()">Done</button>
        </div>
    </div>
</div>

<input type="file" id="vision-file-input" accept="image/*" class="hidden" onchange="processVisionUpload(event)">`;

// ============================================================================
// App Shell Mounter (Idempotent for Pre-rendered HTML & Test Harness)
// ============================================================================

function mountAppShell(): void {
    if (typeof document === 'undefined') return;
    const root: HTMLElement | null = document.getElementById('mf-root');
    if (!root) return;
    if (
        !root.innerHTML ||
        !root.innerHTML.includes('id="tab-content-nutrition"') ||
        !root.innerHTML.includes('id="modal-omnibox"') ||
        !root.innerHTML.includes('id="modal-recurring"') ||
        !root.innerHTML.includes('id="modal-confirm"') ||
        !root.innerHTML.includes('id="modal-fasting-edit"')
    ) {
        root.innerHTML = APP_SHELL_HTML;
    }
}

// ============================================================================
// Accessible Overlay Stack, Dynamic Z-Index & WCAG Focus Trap Controller
// ============================================================================

const overlayStack: string[] = [];
const overlayReturnFocusMap: Map<string, HTMLElement> = new Map<string, HTMLElement>();
let focusTrapInitialized: boolean = false;

const OVERLAY_FOCUSABLE_SELECTOR: string = [
    'a[href]',
    'button:not([disabled])',
    'input:not([disabled]):not([type="hidden"])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])'
].join(', ');

function syncOverlayZIndices(): void {
    if (typeof document === 'undefined') return;
    overlayStack.forEach((oid: string, idx: number): void => {
        const node: HTMLElement | null = document.getElementById(oid);
        if (node && node.style) {
            node.style.zIndex = String(120 + idx * 4);
        }
    });
}

function getFocusableElementsInOverlay(container: HTMLElement): HTMLElement[] {
    if (!container || typeof container.querySelectorAll !== 'function') return [];
    const nodes: NodeListOf<HTMLElement> | HTMLElement[] = container.querySelectorAll(OVERLAY_FOCUSABLE_SELECTOR);
    const list: HTMLElement[] = Array.from(nodes);
    return list.filter((el: HTMLElement): boolean => {
        if (!el || (el as HTMLElement & { disabled?: boolean }).disabled) return false;
        if (el.classList && el.classList.contains('hidden')) return false;
        let cur: HTMLElement | null = el.parentElement || null;
        while (cur && cur !== container) {
            if (cur.classList && cur.classList.contains('hidden')) return false;
            cur = cur.parentElement || null;
        }
        return true;
    });
}

function setBackgroundInert(inertState: boolean): void {
    if (typeof document === 'undefined') return;
    const targets: (HTMLElement | null)[] = [
        document.getElementById('app-workspace'),
        document.getElementById('bottom-nav')
    ];
    for (const target of targets) {
        if (!target) continue;
        (target as HTMLElement & { inert?: boolean }).inert = inertState;
        if (inertState) {
            if (typeof target.setAttribute === 'function') target.setAttribute('aria-hidden', 'true');
        } else if (typeof target.removeAttribute === 'function') {
            target.removeAttribute('aria-hidden');
        }
    }
}

function handleOverlayFocusTrapKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Tab' || overlayStack.length === 0) return;
    const topId: string = overlayStack[overlayStack.length - 1];
    const topEl: HTMLElement | null = document.getElementById(topId);
    if (!topEl) return;

    const focusables: HTMLElement[] = getFocusableElementsInOverlay(topEl);
    if (focusables.length === 0) {
        event.preventDefault();
        return;
    }

    const first: HTMLElement = focusables[0];
    const last: HTMLElement = focusables[focusables.length - 1];
    const docWithActive = document as Document & { activeElement?: Element | null };
    const active: HTMLElement | null = (docWithActive.activeElement as HTMLElement | null) || null;
    const isInside: boolean = Boolean(
        active && typeof topEl.contains === 'function' && topEl.contains(active)
    );

    if (event.shiftKey) {
        if (!isInside || active === first) {
            event.preventDefault();
            if (typeof last.focus === 'function') last.focus();
        }
    } else {
        if (!isInside || active === last) {
            event.preventDefault();
            if (typeof first.focus === 'function') first.focus();
        }
    }
}

function ensureOverlayFocusTrapInstalled(): void {
    if (focusTrapInitialized || typeof document === 'undefined') return;
    if (typeof document.addEventListener === 'function') {
        document.addEventListener('keydown', handleOverlayFocusTrapKeydown);
        focusTrapInitialized = true;
    }
}

let overlayHistorySentinelActive: boolean = false;
let overlayHistoryIgnoringPop: boolean = false;
let overlayHistoryCleanupTimer: ReturnType<typeof setTimeout> | null = null;
let overlayDismissInteractionsInstalled: boolean = false;

function closeTopOverlay(): boolean {
    if (overlayStack.length === 0) return false;
    const topId: string = overlayStack[overlayStack.length - 1];
    const closerMap: Record<string, () => void> | undefined =
        typeof OVERLAY_CLOSERS !== 'undefined' ? (OVERLAY_CLOSERS as Record<string, () => void>) : undefined;
    const closer: (() => void) | undefined = closerMap ? closerMap[topId] : undefined;
    if (typeof closer === 'function') {
        closer();
    } else {
        hideOverlay(topId);
    }
    return true;
}

function canUseOverlayBrowserHistory(): boolean {
    if (typeof window === 'undefined' || !window.history || typeof window.history.pushState !== 'function') {
        return false;
    }
    if (typeof isNativeAndroid === 'function' && isNativeAndroid()) {
        return false;
    }
    const proto: string = String(window.location?.protocol || '');
    return proto === 'http:' || proto === 'https:';
}

function pushOverlayHistorySentinel(): void {
    if (overlayHistoryCleanupTimer !== null) {
        clearTimeout(overlayHistoryCleanupTimer);
        overlayHistoryCleanupTimer = null;
    }
    if (overlayHistorySentinelActive || !canUseOverlayBrowserHistory()) return;
    try {
        window.history.pushState({ mfOverlaySentinel: true }, '');
        overlayHistorySentinelActive = true;
    } catch (_err) {
        // Ignore in sandboxed/opaque-origin iframes
    }
}

function scheduleOverlayHistoryCleanup(): void {
    if (!overlayHistorySentinelActive || !canUseOverlayBrowserHistory()) return;
    if (overlayHistoryCleanupTimer !== null) {
        clearTimeout(overlayHistoryCleanupTimer);
    }
    overlayHistoryCleanupTimer = setTimeout((): void => {
        overlayHistoryCleanupTimer = null;
        if (overlayStack.length > 0 || !overlayHistorySentinelActive) return;
        overlayHistorySentinelActive = false;
        overlayHistoryIgnoringPop = true;
        try {
            window.history.back();
        } catch (_err) {
            overlayHistoryIgnoringPop = false;
        }
    }, 60);
}

function resetSheetDragTransform(overlayEl: HTMLElement | null): void {
    if (!overlayEl || typeof overlayEl.querySelector !== 'function') return;
    const sheet: HTMLElement | null = overlayEl.querySelector('.sheet') as HTMLElement | null;
    if (sheet && sheet.style) {
        sheet.style.transform = '';
        sheet.style.transition = '';
    }
}

function ensureOverlayDismissInteractionsInstalled(): void {
    if (overlayDismissInteractionsInstalled || typeof document === 'undefined') return;
    overlayDismissInteractionsInstalled = true;

    // 1. Mobile Web / Browser Back button (popstate) closes top overlay cleanly without leaving the app
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
        window.addEventListener('popstate', (): void => {
            if (overlayHistoryIgnoringPop) {
                overlayHistoryIgnoringPop = false;
                return;
            }
            if (overlayStack.length > 0) {
                overlayHistorySentinelActive = false;
                closeTopOverlay();
                if (overlayStack.length > 0) {
                    pushOverlayHistorySentinel();
                }
            } else {
                overlayHistorySentinelActive = false;
            }
        });
    }

    if (typeof document.addEventListener !== 'function') return;

    // 2. Tap on plain .grabber handle closes the top bottom sheet
    document.addEventListener('click', (event: MouseEvent): void => {
        if (overlayStack.length === 0) return;
        const target = event.target as HTMLElement | null;
        if (!target || typeof target.closest !== 'function') return;
        if (target.closest('button')) return;
        const grabber = target.closest('.grabber');
        if (!grabber) return;
        const topEl: HTMLElement | null = document.getElementById(overlayStack[overlayStack.length - 1]);
        if (topEl && topEl.contains(grabber)) {
            closeTopOverlay();
        }
    });

    // 3. Touch & Pointer Swipe-Down-to-Dismiss across all bottom sheets
    interface SheetDragState {
        sheet: HTMLElement;
        overlayEl: HTMLElement;
        startX: number;
        startY: number;
        startTime: number;
        lastY: number;
        dragging: boolean;
        fromHandle: boolean;
    }
    let drag: SheetDragState | null = null;

    const findScrollTop = (sheet: HTMLElement, target: HTMLElement): number => {
        const scrollBody = typeof sheet.querySelector === 'function'
            ? (sheet.querySelector('.sheet-scroll-body') as HTMLElement | null)
            : null;
        if (scrollBody && scrollBody.contains(target)) {
            return scrollBody.scrollTop || 0;
        }
        return sheet.scrollTop || 0;
    };

    let touchMoveAttached = false;
    const detachTouchMove = (): void => {
        if (!touchMoveAttached) return;
        touchMoveAttached = false;
        document.removeEventListener('touchmove', onSheetTouchMove);
    };
    const onSheetTouchMove = (event: TouchEvent): void => {
        if (!drag || event.touches.length !== 1) {
            detachTouchMove();
            return;
        }
        const t = event.touches[0];
        moveDrag(t.clientX, t.clientY, (): void => {
            if (event.cancelable) event.preventDefault();
        });
        if (!drag) detachTouchMove();
    };
    const attachTouchMove = (): void => {
        if (touchMoveAttached) return;
        touchMoveAttached = true;
        document.addEventListener('touchmove', onSheetTouchMove, { passive: false });
    };

    const startDrag = (target: HTMLElement | null, clientX: number, clientY: number, isTouch: boolean): void => {
        drag = null;
        detachTouchMove();
        if (!target || overlayStack.length === 0 || typeof target.closest !== 'function') return;
        const topId: string = overlayStack[overlayStack.length - 1];
        const overlayEl: HTMLElement | null = document.getElementById(topId);
        if (!overlayEl || overlayEl.classList.contains('center')) return;
        const sheet = target.closest('.sheet') as HTMLElement | null;
        if (!sheet || !overlayEl.contains(sheet)) return;

        const onGrabber: boolean = Boolean(target.closest('.grabber, .grabber-hit'));
        const onHeader: boolean = Boolean(target.closest('.sheet-sticky-top, .sheet-head'));
        const onInteractive: boolean = Boolean(target.closest('input, select, textarea, a[href], button:not(.grabber-hit)'));
        if (onInteractive) return;
        if (!isTouch && !onGrabber && !onHeader) return;
        if (!onGrabber && !onHeader && findScrollTop(sheet, target) > 2) return;

        drag = {
            sheet,
            overlayEl,
            startX: clientX,
            startY: clientY,
            startTime: Date.now(),
            lastY: clientY,
            dragging: false,
            fromHandle: onGrabber || onHeader
        };
        if (isTouch) attachTouchMove();
    };

    const moveDrag = (clientX: number, clientY: number, preventDefault?: () => void): void => {
        if (!drag) return;
        const dx: number = clientX - drag.startX;
        const dy: number = clientY - drag.startY;
        if (!drag.dragging) {
            if (dy < -8) {
                drag = null;
                detachTouchMove();
                return;
            }
            const threshold: number = drag.fromHandle ? 8 : 14;
            if (dy > threshold && dy > Math.abs(dx) * 1.25) {
                drag.dragging = true;
                drag.sheet.style.transition = 'none';
            } else {
                return;
            }
        }
        drag.lastY = clientY;
        const offset: number = Math.max(0, dy);
        drag.sheet.style.transform = `translateY(${Math.round(offset)}px)`;
        if (preventDefault) preventDefault();
    };

    const endDrag = (): void => {
        detachTouchMove();
        if (!drag) return;
        const current: SheetDragState = drag;
        drag = null;
        if (!current.dragging) return;
        const dy: number = Math.max(0, current.lastY - current.startY);
        const dt: number = Math.max(1, Date.now() - current.startTime);
        const velocity: number = dy / dt;
        if (dy >= 64 || (dy >= 24 && velocity >= 0.42)) {
            current.sheet.style.transition = '';
            current.sheet.style.transform = '';
            closeTopOverlay();
        } else {
            current.sheet.style.transition = 'transform 0.18s cubic-bezier(0.22, 1, 0.36, 1)';
            current.sheet.style.transform = 'translateY(0px)';
            setTimeout((): void => {
                if (current.sheet && current.sheet.style) {
                    current.sheet.style.transition = '';
                    current.sheet.style.transform = '';
                }
            }, 200);
        }
    };

    document.addEventListener(
        'touchstart',
        (event: TouchEvent): void => {
            if (event.touches.length !== 1) return;
            if (overlayStack.length === 0) return;
            const t = event.touches[0];
            startDrag(event.target as HTMLElement | null, t.clientX, t.clientY, true);
        },
        { passive: true }
    );
    document.addEventListener('touchend', endDrag, { passive: true });
    document.addEventListener('touchcancel', endDrag, { passive: true });

    document.addEventListener('pointerdown', (event: PointerEvent): void => {
        if (event.pointerType === 'touch' || event.button !== 0) return;
        if (overlayStack.length === 0) return;
        startDrag(event.target as HTMLElement | null, event.clientX, event.clientY, false);
    });
    document.addEventListener('pointermove', (event: PointerEvent): void => {
        if (!drag || event.pointerType === 'touch') return;
        moveDrag(event.clientX, event.clientY);
    });
    document.addEventListener('pointerup', (event: PointerEvent): void => {
        if (event.pointerType === 'touch') return;
        endDrag();
    });
    document.addEventListener('pointercancel', (event: PointerEvent): void => {
        if (event.pointerType === 'touch') return;
        endDrag();
    });
}

function syncFullscreenOverlayClass(): void {
    if (typeof document === 'undefined' || !document.body || !document.body.classList) return;
    let hasFullscreen = false;
    for (let i = 0; i < overlayStack.length; i++) {
        const ov: HTMLElement | null = document.getElementById(overlayStack[i]);
        if (
            ov &&
            ov.classList &&
            !ov.classList.contains('hidden') &&
            (ov.classList.contains('screen') || ov.classList.contains('scanner'))
        ) {
            hasFullscreen = true;
            break;
        }
    }
    document.body.classList.toggle('has-fullscreen-overlay', hasFullscreen);
}

function showOverlay(id: string, options?: { focus?: boolean }): void {
    hideInteractiveChartTooltip();
    ensureOverlayFocusTrapInstalled();
    ensureOverlayDismissInteractionsInstalled();
    const el: HTMLElement | null = document.getElementById(id);
    if (!el) return;
    resetSheetDragTransform(el);
    if (gamePopShowing) dismissGamePop();

    if (!overlayStack.includes(id) && typeof document !== 'undefined') {
        const docWithActive = document as Document & { activeElement?: Element | null };
        const prevActive: HTMLElement | null = (docWithActive.activeElement as HTMLElement | null) || null;
        if (prevActive && prevActive !== document.body && typeof prevActive.focus === 'function') {
            overlayReturnFocusMap.set(id, prevActive);
        }
    }

    el.classList.remove('hidden');
    if (typeof el.querySelector === 'function') {
        const sheetEl = el.querySelector('.sheet') as HTMLElement | null;
        if (sheetEl && typeof sheetEl.scrollTop === 'number') sheetEl.scrollTop = 0;
        const scrollBodyEl = el.querySelector('.sheet-scroll-body') as HTMLElement | null;
        if (scrollBodyEl && typeof scrollBodyEl.scrollTop === 'number') scrollBodyEl.scrollTop = 0;
    }
    if (id !== 'modal-scanner' && overlayStack.includes('modal-scanner')) {
        el.classList.add('over-scanner');
    }

    const wasEmpty: boolean = overlayStack.length === 0;
    const existing: number = overlayStack.indexOf(id);
    if (existing >= 0) overlayStack.splice(existing, 1);
    overlayStack.push(id);
    syncOverlayZIndices();
    if (wasEmpty) {
        pushOverlayHistorySentinel();
    } else if (overlayHistoryCleanupTimer !== null) {
        clearTimeout(overlayHistoryCleanupTimer);
        overlayHistoryCleanupTimer = null;
    }

    if (typeof document !== 'undefined' && document.body) {
        document.body.classList.add('has-overlay');
        if (document.body.style) document.body.style.overflow = 'hidden';
    }
    syncFullscreenOverlayClass();
    setBackgroundInert(true);

    const shouldFocus: boolean = options?.focus !== false;
    if (shouldFocus && typeof el.focus === 'function') {
        if (typeof el.setAttribute === 'function') el.setAttribute('tabindex', '-1');
        const applyFocus = (): void => {
            if (el.classList && el.classList.contains('hidden')) return;
            try {
                el.focus({ preventScroll: true });
            } catch (_err) {
                el.focus();
            }
        };
        if (typeof requestAnimationFrame === 'function') {
            requestAnimationFrame(applyFocus);
        } else {
            applyFocus();
        }
    }
}

function hideOverlay(id: string): void {
    const el: HTMLElement | null = document.getElementById(id);
    if (el) {
        resetSheetDragTransform(el);
        el.classList.add('hidden');
        el.classList.remove('over-scanner');
        if (el.style) el.style.zIndex = '';
    }

    const existing: number = overlayStack.indexOf(id);
    if (existing >= 0) overlayStack.splice(existing, 1);
    syncOverlayZIndices();
    syncFullscreenOverlayClass();

    const returnTarget: HTMLElement | undefined = overlayReturnFocusMap.get(id);
    overlayReturnFocusMap.delete(id);

    if (overlayStack.length === 0) {
        scheduleOverlayHistoryCleanup();
        scheduleBadgeNotice();
        if (typeof document !== 'undefined' && document.body) {
            document.body.classList.remove('has-overlay');
            if (document.body.style) document.body.style.overflow = '';
        }
        setBackgroundInert(false);
        if (returnTarget && typeof returnTarget.focus === 'function') {
            const restoreFocus = (): void => {
                try {
                    returnTarget.focus({ preventScroll: true });
                } catch (_err) {
                    returnTarget.focus();
                }
            };
            if (typeof requestAnimationFrame === 'function') {
                requestAnimationFrame(restoreFocus);
            } else {
                restoreFocus();
            }
        }
    } else {
        const nextTopId: string = overlayStack[overlayStack.length - 1];
        const nextTopEl: HTMLElement | null = document.getElementById(nextTopId);
        if (
            returnTarget &&
            nextTopEl &&
            typeof nextTopEl.contains === 'function' &&
            nextTopEl.contains(returnTarget) &&
            typeof returnTarget.focus === 'function'
        ) {
            try {
                returnTarget.focus({ preventScroll: true });
            } catch (_err) {
                returnTarget.focus();
            }
        } else if (nextTopEl) {
            const focusables: HTMLElement[] = getFocusableElementsInOverlay(nextTopEl);
            if (focusables.length > 0 && typeof focusables[0].focus === 'function') {
                try {
                    focusables[0].focus({ preventScroll: true });
                } catch (_err) {
                    focusables[0].focus();
                }
            }
        }
    }
}

// ============================================================================
// In-App Confirmation Dialog & Sandboxed-Safe Clipboard Copy Helper
// ============================================================================

interface ConfirmDialogOptions {
    title: string;
    message: string;
    confirmLabel?: string;
    cancelLabel?: string;
    danger?: boolean;
    onConfirm: () => void;
}

let pendingConfirmAction: (() => void) | null = null;

function openConfirmDialog(opts: ConfirmDialogOptions): void {
    const modal: HTMLElement | null =
        typeof document !== 'undefined' ? document.getElementById('modal-confirm') : null;
    if (!modal) {
        // Non-DOM headless harness fallback
        opts.onConfirm();
        return;
    }
    pendingConfirmAction = opts.onConfirm;
    const titleEl = document.getElementById('confirm-title');
    const msgEl = document.getElementById('confirm-message');
    const okBtn = document.getElementById('confirm-ok-btn');
    const cancelBtn = document.getElementById('confirm-cancel-btn');
    if (titleEl) titleEl.textContent = opts.title || 'Confirm action';
    if (msgEl) msgEl.textContent = opts.message || '';
    if (cancelBtn) cancelBtn.textContent = opts.cancelLabel || 'Cancel';
    if (okBtn) {
        okBtn.textContent = opts.confirmLabel || 'Confirm';
        okBtn.className = opts.danger ? 'btn btn-danger' : 'btn btn-primary';
    }
    showOverlay('modal-confirm');
}

function closeConfirmDialog(): void {
    pendingConfirmAction = null;
    hideOverlay('modal-confirm');
}

function resolveConfirmDialog(): void {
    const fn: (() => void) | null = pendingConfirmAction;
    pendingConfirmAction = null;
    hideOverlay('modal-confirm');
    if (typeof fn === 'function') fn();
}

function openTextCopyModal(title: string, text: string): void {
    const titleEl = document.getElementById('text-copy-title');
    const area = document.getElementById('text-copy-area') as HTMLTextAreaElement | null;
    if (titleEl) titleEl.textContent = title || 'Copy text';
    if (area) area.value = text;
    showOverlay('modal-text-copy');
    selectTextCopyArea();
}

function selectTextCopyArea(): void {
    const area = document.getElementById('text-copy-area') as HTMLTextAreaElement | null;
    if (!area) return;
    if (typeof area.focus === 'function') area.focus();
    if (typeof area.select === 'function') area.select();
}

function closeTextCopyModal(): void {
    hideOverlay('modal-text-copy');
}

function copyTextViaExecCommand(text: string): boolean {
    if (typeof document === 'undefined' || !document.body || typeof document.execCommand !== 'function') {
        return false;
    }
    try {
        const ta: HTMLTextAreaElement = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '-9999px';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        const ok: boolean = Boolean(document.execCommand('copy'));
        if (typeof ta.remove === 'function') ta.remove();
        return ok;
    } catch (_e: unknown) {
        return false;
    }
}

async function copyTextWithFallback(
    text: string,
    successMessage: string,
    modalTitle: string = 'Copy text'
): Promise<boolean> {
    const isSandboxedOpaqueFrame: boolean =
        typeof window !== 'undefined' &&
        window.self !== window.top &&
        String((window as unknown as { origin?: string }).origin || '') === 'null';
    if (!isSandboxedOpaqueFrame && typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        try {
            await navigator.clipboard.writeText(text);
            showToast(successMessage);
            return true;
        } catch (_err: unknown) {
            // Fall through to execCommand / modal sheet
        }
    }
    if (!isSandboxedOpaqueFrame && copyTextViaExecCommand(text)) {
        showToast(successMessage);
        return true;
    }
    if (typeof document !== 'undefined' && document.getElementById('modal-text-copy')) {
        openTextCopyModal(modalTitle, text);
        return false;
    }
    showToast("Copying isn't supported in this browser.", true);
    return false;
}

// ============================================================================
// Accessible Toast Notification Presenter
// ============================================================================

function showToast(
    message: string,
    _type?: string | boolean | number,
    action?: ToastAction | null,
    durationMs: number = 0
): void {
    if (typeof document === 'undefined') return;
    let resolvedDuration: number = durationMs;
    let isError: boolean = false;
    let isWarn: boolean = false;

    if (typeof _type === 'number') {
        resolvedDuration = _type;
    } else if (_type === true || _type === 'error' || _type === 'danger') {
        isError = true;
    } else if (_type === 'warn' || _type === 'warning') {
        isWarn = true;
    }

    const container: HTMLElement | null = document.getElementById('toast-container');
    if (!container) return;

    const toast: HTMLElement = document.createElement('div');
    toast.className = `toast${isError ? ' error' : isWarn ? ' warn' : ''}`;
    if (typeof toast.setAttribute === 'function') {
        toast.setAttribute('role', isError ? 'alert' : 'status');
    }

    const iconName: string = isError
        ? 'circle-exclamation'
        : isWarn
          ? 'triangle-exclamation'
          : 'circle-check';

    toast.innerHTML = `
        <span class="toast-icon">${svgIcon(iconName)}</span>
        <span class="toast-message"></span>
        <button type="button" class="toast-action hidden btn btn-sm btn-soft" style="width:auto;height:30px;min-height:30px;padding:0 10px"></button>
        <button type="button" class="toast-close" aria-label="Dismiss">${svgIcon('xmark')}</button>
    `;

    const msgEl: HTMLElement | null = toast.querySelector('.toast-message') as HTMLElement | null;
    if (msgEl) msgEl.textContent = message;

    const closeBtn: HTMLElement | null = toast.querySelector('.toast-close') as HTMLElement | null;
    if (closeBtn) closeBtn.onclick = (): void => { toast.remove(); };

    if (action) {
        const actionBtn: HTMLElement | null = toast.querySelector('.toast-action') as HTMLElement | null;
        if (actionBtn) {
            actionBtn.textContent = action.label;
            actionBtn.classList.remove('hidden');
            actionBtn.onclick = (): void => {
                toast.remove();
                action.onClick();
            };
        }
    }

    while (container.children && container.children.length > 0) {
        const prev = container.children[0] as HTMLElement;
        if (typeof prev.remove === 'function') {
            prev.remove();
        } else if (typeof container.removeChild === 'function') {
            container.removeChild(prev);
        } else {
            container.innerHTML = '';
            break;
        }
        if (container.children[0] === prev) {
            container.innerHTML = '';
            break;
        }
    }
    container.appendChild(toast);

    const ttl: number = resolvedDuration || (action ? 6000 : isError ? 5000 : 3200);
    setTimeout((): void => {
        if (typeof toast.remove === 'function') toast.remove();
    }, ttl);
}

// ============================================================================
// Zero-eval CSP Delegated Event Fallback (for nonce-only preview iframes)
// ============================================================================

let cspDelegatedFallbackInstalled: boolean = false;

function splitTopLevelByChar(src: string, sep: string): string[] {
    const out: string[] = [];
    let cur = '';
    let quote = '';
    let depthParen = 0;
    let depthBrace = 0;
    let depthBracket = 0;
    for (let i = 0; i < src.length; i++) {
        const ch = src[i];
        if (quote) {
            cur += ch;
            if (ch === '\\' && i + 1 < src.length) {
                cur += src[++i];
            } else if (ch === quote) {
                quote = '';
            }
            continue;
        }
        if (ch === "'" || ch === '"') {
            quote = ch;
            cur += ch;
        } else if (ch === '(') {
            depthParen++;
            cur += ch;
        } else if (ch === ')') {
            depthParen = Math.max(0, depthParen - 1);
            cur += ch;
        } else if (ch === '{') {
            depthBrace++;
            cur += ch;
        } else if (ch === '}') {
            depthBrace = Math.max(0, depthBrace - 1);
            cur += ch;
        } else if (ch === '[') {
            depthBracket++;
            cur += ch;
        } else if (ch === ']') {
            depthBracket = Math.max(0, depthBracket - 1);
            cur += ch;
        } else if (ch === sep && depthParen === 0 && depthBrace === 0 && depthBracket === 0) {
            if (cur.trim()) out.push(cur.trim());
            cur = '';
        } else {
            cur += ch;
        }
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
}

const CSP_DELEGATED_EVENTS: readonly ('click' | 'input' | 'change' | 'submit' | 'keydown')[] = [
    'click',
    'input',
    'change',
    'submit',
    'keydown'
];

function parseCspObjectLiteral(raw: string, el: any, event: Event): Record<string, unknown> {
    const inner = raw.slice(1, -1).trim();
    const out: Record<string, unknown> = {};
    if (!inner) return out;
    for (const pair of splitTopLevelByChar(inner, ',')) {
        const colonIdx = pair.indexOf(':');
        if (colonIdx <= 0) continue;
        const kRaw = pair.slice(0, colonIdx).trim();
        const vRaw = pair.slice(colonIdx + 1).trim();
        const key =
            (kRaw.startsWith('"') && kRaw.endsWith('"')) || (kRaw.startsWith("'") && kRaw.endsWith("'"))
                ? kRaw.slice(1, -1)
                : kRaw;
        if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
        out[key] = evalCspArg(vRaw, el, event);
    }
    return out;
}

const CSP_BLOCKED_GLOBALS: ReadonlySet<string> = new Set([
    'eval', 'Function', 'AsyncFunction', 'GeneratorFunction', 'AsyncGeneratorFunction',
    'setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'queueMicrotask',
    'fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'Worker', 'SharedWorker',
    'open', 'close', 'alert', 'confirm', 'prompt', 'print', 'postMessage', 'importScripts',
    'atob', 'btoa', 'WebAssembly', 'Reflect', 'Proxy', 'Object', 'Array', 'String', 'Number',
    'Boolean', 'Symbol', 'BigInt', 'Error', 'RegExp', 'Date', 'Map', 'Set', 'WeakMap', 'WeakSet',
    'Promise', 'JSON', 'Math', 'Intl', 'constructor', '__proto__', 'prototype'
]);

function resolveCspSafeCallable(name: string): ((...xs: unknown[]) => unknown) | null {
    if (!name || CSP_BLOCKED_GLOBALS.has(name)) return null;
    if (!Object.prototype.hasOwnProperty.call(globalThis, name)) return null;
    const fn = (globalThis as Record<string, unknown>)[name];
    if (typeof fn !== 'function') return null;
    try {
        if (Function.prototype.toString.call(fn).includes('[native code]')) return null;
    } catch {
        return null;
    }
    return fn as (...xs: unknown[]) => unknown;
}

function evalCspArg(raw: string, el: any, event: Event): unknown {
    const s = raw.trim();
    if (!s) return undefined;
    if (s === 'this') return el;
    if (s === 'this.value') return el?.value;
    if (s === 'this.checked') return Boolean(el?.checked);
    if (s === 'event') return event;
    if (s === 'true') return true;
    if (s === 'false') return false;
    if (s === 'null') return null;
    if (s === 'undefined') return undefined;
    if (/^-?\d+(?:\.\d+)?$/.test(s)) return Number(s);
    if ((s.startsWith("'") && s.endsWith("'")) || (s.startsWith('"') && s.endsWith('"'))) {
        return s.slice(1, -1).replace(/\\(['"\\])/g, '$1').replace(/&amp;/gi, '&');
    }
    if (s.startsWith('{') && s.endsWith('}')) {
        return parseCspObjectLiteral(s, el, event);
    }
    const callMatch = /^([A-Za-z_$][A-Za-z0-9_$]*)\s*\(([\s\S]*)\)$/.exec(s);
    if (callMatch) {
        const fn = resolveCspSafeCallable(callMatch[1]);
        if (fn) {
            const args = splitTopLevelByChar(callMatch[2], ',').map(a => evalCspArg(a, el, event));
            return fn.apply(el, args);
        }
    }
    return undefined;
}

function runCspSafeHandler(expr: string, el: any, event: Event): void {
    const stmts = splitTopLevelByChar(expr, ';');
    let lastIfMatched = false;
    for (let rawStmt of stmts) {
        let stmt = rawStmt.trim();
        if (!stmt) continue;
        if (stmt.startsWith('else if')) {
            if (lastIfMatched) continue;
            stmt = stmt.slice(4).trim();
        } else if (stmt.startsWith('else')) {
            if (lastIfMatched) continue;
            stmt = stmt.slice(4).trim();
        }
        const ifMatch = /^if\s*\(\s*typeof\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*===\s*['"]function['"]\s*\)\s*([\s\S]+)$/.exec(stmt);
        if (ifMatch) {
            const exists = resolveCspSafeCallable(ifMatch[1]) !== null;
            lastIfMatched = exists;
            if (!exists) continue;
            stmt = ifMatch[2].trim();
        }
        if (stmt === 'event.preventDefault()') {
            if (typeof event.preventDefault === 'function') event.preventDefault();
            continue;
        }
        if (stmt === 'event.stopPropagation()') {
            if (typeof event.stopPropagation === 'function') event.stopPropagation();
            continue;
        }
        const callMatch = /^([A-Za-z_$][A-Za-z0-9_$]*)\s*\(([\s\S]*)\)$/.exec(stmt);
        if (callMatch) {
            const fn = resolveCspSafeCallable(callMatch[1]);
            if (fn) {
                const args = splitTopLevelByChar(callMatch[2], ',').map(a => evalCspArg(a, el, event));
                fn.apply(el, args);
            }
        }
    }
}

function migrateInlineHandlersOnElement(el: Element): void {
    if (!el || typeof el.getAttribute !== 'function') return;
    for (const evtName of CSP_DELEGATED_EVENTS) {
        const attr = `on${evtName}`;
        const val = el.getAttribute(attr);
        if (val) {
            el.setAttribute(`data-mf-${attr}`, val);
            el.removeAttribute(attr);
        }
    }
}

function migrateInlineHandlersInSubtree(root: Node | null): void {
    if (!root) return;
    if ((root as Element).nodeType === 1) {
        migrateInlineHandlersOnElement(root as Element);
    }
    const container = root as ParentNode;
    if (typeof container.querySelectorAll !== 'function') return;
    const selector = CSP_DELEGATED_EVENTS.map(e => `[on${e}]`).join(',');
    const list = container.querySelectorAll(selector);
    for (let i = 0; i < list.length; i++) {
        migrateInlineHandlersOnElement(list[i]);
    }
}

function installCspEventFallbackIfNeeded(): void {
    if (cspDelegatedFallbackInstalled || typeof document === 'undefined' || typeof document.addEventListener !== 'function') {
        return;
    }
    const forced = Boolean((globalThis as Record<string, unknown>).__MF_CSP_DELEGATED);
    let inlineAllowed = !forced;

    if (!forced) {
        // Probe whether inline HTML event attributes execute in this browser/CSP context
        try {
            const probe = document.createElement('button');
            if (probe && typeof probe.setAttribute === 'function' && typeof probe.click === 'function') {
                (globalThis as Record<string, unknown>).__mfInlineProbeOk = 0;
                probe.setAttribute('onclick', 'window.__mfInlineProbeOk = 1');
                probe.click();
                inlineAllowed = (globalThis as Record<string, unknown>).__mfInlineProbeOk === 1;
                delete (globalThis as Record<string, unknown>).__mfInlineProbeOk;
            }
        } catch (_e) {
            inlineAllowed = false;
        }
    }
    if (inlineAllowed) return;

    cspDelegatedFallbackInstalled = true;
    migrateInlineHandlersInSubtree(document.body || document.documentElement);

    if (typeof Element !== 'undefined' && Element.prototype) {
        try {
            const desc = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
            if (desc && typeof desc.set === 'function') {
                const origSet = desc.set;
                Object.defineProperty(Element.prototype, 'innerHTML', {
                    configurable: true,
                    enumerable: Boolean(desc.enumerable),
                    get: desc.get,
                    set(val: unknown): void {
                        const nextVal =
                            typeof val === 'string' && /\son(?:click|input|change|submit|keydown)=["']/i.test(val)
                                ? val.replace(/(\s)on(click|input|change|submit|keydown)=(["'])/gi, '$1data-mf-on$2=$3')
                                : val;
                        origSet.call(this, nextVal);
                    }
                });
            }
        } catch (_e) {}
    }

    if (typeof MutationObserver === 'function' && document.documentElement) {
        const obs = new MutationObserver((mutations: MutationRecord[]): void => {
            for (const m of mutations) {
                if (m.type === 'attributes' && m.target && (m.target as Element).nodeType === 1) {
                    migrateInlineHandlersOnElement(m.target as Element);
                } else if (m.type === 'childList' && m.addedNodes) {
                    for (let i = 0; i < m.addedNodes.length; i++) {
                        migrateInlineHandlersInSubtree(m.addedNodes[i]);
                    }
                }
            }
        });
        obs.observe(document.documentElement, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: CSP_DELEGATED_EVENTS.map(e => `on${e}`)
        });
    }

    function triggerDelegatedFormSubmit(form: any, event: Event): boolean {
        if (!form || typeof form.getAttribute !== 'function') return false;
        let submitExpr = form.getAttribute('data-mf-onsubmit');
        if (!submitExpr) {
            const rawInline = form.getAttribute('onsubmit');
            if (rawInline) {
                submitExpr = rawInline;
                migrateInlineHandlersOnElement(form as Element);
            }
        }
        if (!submitExpr) return false;
        if (typeof event.preventDefault === 'function') event.preventDefault();
        if (!form.noValidate && typeof form.checkValidity === 'function' && !form.checkValidity()) {
            if (typeof form.reportValidity === 'function') form.reportValidity();
            return true;
        }
        runCspSafeHandler(submitExpr, form, event);
        return true;
    }

    for (const evtName of CSP_DELEGATED_EVENTS) {
        const attr = `on${evtName}`;
        const dataAttr = `data-mf-${attr}`;
        document.addEventListener(evtName, (event: Event): void => {
            let node: any = event.target;
            let handled = false;
            let submitControl: any = null;
            while (node && node !== document) {
                if (typeof node.getAttribute === 'function') {
                    if (evtName === 'click' && node.disabled) break;
                    if (evtName === 'click' && !submitControl) {
                        const tag = String(node.tagName || '').toUpperCase();
                        if (tag === 'BUTTON') {
                            const t = String(node.getAttribute('type') || '').toLowerCase();
                            if (!t || t === 'submit') submitControl = node;
                        } else if (tag === 'INPUT' && String(node.getAttribute('type') || '').toLowerCase() === 'submit') {
                            submitControl = node;
                        }
                    }
                    let expr = node.getAttribute(dataAttr);
                    if (!expr) {
                        const rawInline = node.getAttribute(attr);
                        if (rawInline) {
                            expr = rawInline;
                            migrateInlineHandlersOnElement(node as Element);
                        }
                    }
                    if (expr) {
                        runCspSafeHandler(expr, node, event);
                        handled = true;
                        if (evtName === 'click' || evtName === 'submit') break;
                    }
                }
                node = node.parentNode;
            }
            if (!handled && evtName === 'click' && submitControl) {
                const form = submitControl.form || (typeof submitControl.closest === 'function' ? submitControl.closest('form') : null);
                if (form) {
                    triggerDelegatedFormSubmit(form, event);
                }
            } else if (!handled && evtName === 'keydown' && (event as KeyboardEvent).key === 'Enter') {
                const t: any = event.target;
                const tag = String(t?.tagName || '').toUpperCase();
                if (tag === 'INPUT' && typeof t?.closest === 'function') {
                    const form = t.form || t.closest('form');
                    if (form) {
                        triggerDelegatedFormSubmit(form, event);
                    }
                }
            }
        });
    }
}

let activeChartTooltipTarget: any = null;

function hideInteractiveChartTooltip(): void {
    activeChartTooltipTarget = null;
    if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return;
    const tip = document.getElementById('mf-chart-tooltip');
    if (tip) {
        tip.classList.add('hidden');
        tip.setAttribute('aria-hidden', 'true');
    }
}

function installInteractiveChartTooltips(): void {
    if (typeof document === 'undefined' || typeof document.addEventListener !== 'function') return;

    const getTipEl = (): HTMLElement | null => document.getElementById('mf-chart-tooltip');
    const hideTip = hideInteractiveChartTooltip;

    const readTipText = (node: any): string => {
        if (!node || typeof node.getAttribute !== 'function') return '';
        let txt = String(node.getAttribute('data-tip') || '').trim();
        if (!txt && typeof node.querySelector === 'function') {
            const titleNode = node.querySelector('title');
            if (titleNode && titleNode.textContent) {
                txt = String(titleNode.textContent).trim();
                node.setAttribute('data-tip', txt);
                titleNode.remove();
            }
        }
        return txt;
    };

    const positionTip = (tip: HTMLElement, clientX: number, clientY: number): void => {
        const root = document.getElementById('mf-root');
        const rootRect =
            root &&
            typeof window !== 'undefined' &&
            typeof window.getComputedStyle === 'function' &&
            window.getComputedStyle(root).transform !== 'none' &&
            typeof root.getBoundingClientRect === 'function'
                ? root.getBoundingClientRect()
                : null;
        const vw = rootRect ? rootRect.width : typeof window !== 'undefined' ? window.innerWidth : 1200;
        const relX = rootRect ? clientX - rootRect.left : clientX;
        const relY = rootRect ? clientY - rootRect.top : clientY;
        const rect = tip.getBoundingClientRect ? tip.getBoundingClientRect() : { width: 180, height: 48 };
        const w = Math.max(120, rect.width || 180);
        const h = Math.max(36, rect.height || 48);
        let left = relX - w / 2;
        left = Math.max(10, Math.min(vw - w - 10, left));
        let top = relY - h - 14;
        if (top < 10) top = relY + 18;
        tip.style.left = `${Math.round(left)}px`;
        tip.style.top = `${Math.round(top)}px`;
    };

    const showTipFor = (node: any, clientX: number, clientY: number): void => {
        const text = readTipText(node);
        const tip = getTipEl();
        if (!text || !tip) {
            hideTip();
            return;
        }
        if (activeChartTooltipTarget !== node) {
            activeChartTooltipTarget = node;
            const parts = text.split(/\s*\|\s*|\n/).filter(Boolean);
            if (parts.length > 1) {
                const head = parts[0];
                const body = parts.slice(1).map((p: string): string => `<div class="mf-tip-sub">${escapeHTML(p)}</div>`).join('');
                tip.innerHTML = `<div class="mf-tip-head">${escapeHTML(head)}</div>${body}`;
            } else {
                const segs = text.split(/\s*·\s*/);
                if (segs.length >= 2) {
                    tip.innerHTML = `<div class="mf-tip-head">${escapeHTML(segs[0])}</div><div class="mf-tip-sub">${escapeHTML(segs.slice(1).join(' · '))}</div>`;
                } else {
                    tip.innerHTML = `<div class="mf-tip-head">${escapeHTML(text)}</div>`;
                }
            }
            tip.classList.remove('hidden');
            tip.setAttribute('aria-hidden', 'false');
        }
        positionTip(tip, clientX, clientY);
    };

    document.addEventListener(
        'pointermove',
        (e: any): void => {
            if (e && e.pointerType === 'touch') return;
            const target = e?.target;
            const hit =
                target && typeof target.closest === 'function'
                    ? target.closest('.chart .bar-hit, [data-tip]')
                    : null;
            if (!hit) {
                if (activeChartTooltipTarget) hideTip();
                return;
            }
            showTipFor(hit, Number(e.clientX) || 0, Number(e.clientY) || 0);
        },
        { passive: true }
    );

    document.addEventListener(
        'pointerdown',
        (e: any): void => {
            const target = e?.target;
            const hit =
                target && typeof target.closest === 'function'
                    ? target.closest('.chart .bar-hit, [data-tip]')
                    : null;
            if (!hit && activeChartTooltipTarget) hideTip();
        },
        { passive: true }
    );

    document.addEventListener('pointerleave', hideTip, { passive: true });

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
        window.addEventListener('scroll', hideTip, { passive: true });
        window.addEventListener('resize', hideTip, { passive: true });
    }
}

// ============================================================================
// Simple Mobile Mode — clean phone Today screen, advanced tools behind "More tools"
// ============================================================================

const MORE_TOOLS_STORAGE_KEY: string = 'mf_more_tools_open';
const SIMPLE_SEARCH_PLACEHOLDER: string = 'Search or type a meal';

function isCompactPhoneViewport(): boolean {
    return true;
}

function applyMoreToolsState(open: boolean): void {
    if (typeof document === 'undefined') return;
    const body: HTMLElement | null = document.body || null;
    if (body && body.classList) body.classList.toggle('mf-more-open', open);
    const panel: HTMLElement | null = document.getElementById('more-tools-panel');
    if (panel && panel.classList) panel.classList.toggle('hidden', !open);
    const btn: HTMLElement | null = document.getElementById('more-tools-btn');
    if (btn && typeof btn.setAttribute === 'function') btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    const label: HTMLElement | null = document.getElementById('more-tools-label');
    if (label) label.textContent = open ? 'Fewer tools' : 'More tools';
}

function placeDayTypeBarForViewport(): void {
    if (typeof document === 'undefined' || typeof document.querySelector !== 'function') return;
    const bar: HTMLElement | null = document.getElementById('day-type-bar');
    const slot: HTMLElement | null = document.getElementById('more-tools-daytype-slot');
    const home: Element | null = document.querySelector('.topbar-strip');
    if (!bar || !slot || !home) return;
    const target: Element = isCompactPhoneViewport() ? slot : home;
    if (bar.parentElement !== target && typeof target.appendChild === 'function') target.appendChild(bar);
}

function syncSimpleSearchPlaceholder(): void {
    if (typeof document === 'undefined') return;
    const input = document.getElementById('nlp-quick-input') as HTMLInputElement | null;
    if (!input || typeof input.getAttribute !== 'function') return;
    const ds = (input as HTMLElement).dataset;
    if (ds && !ds.fullPlaceholder) ds.fullPlaceholder = input.getAttribute('placeholder') || '';
    const full: string = (ds && ds.fullPlaceholder) || input.getAttribute('placeholder') || '';
    input.setAttribute('placeholder', isCompactPhoneViewport() ? SIMPLE_SEARCH_PLACEHOLDER : full);
}

function toggleMoreTools(): void {
    if (typeof document === 'undefined') return;
    const body: HTMLElement | null = document.body || null;
    const open: boolean = !(body && body.classList && body.classList.contains('mf-more-open'));
    try {
        localStorage.setItem(MORE_TOOLS_STORAGE_KEY, open ? '1' : '0');
    } catch {
        /* storage unavailable — keep in-memory state only */
    }
    applyMoreToolsState(open);
    placeDayTypeBarForViewport();
}

function initSimpleMobileMode(): void {
    if (typeof document === 'undefined') return;
    let open: boolean = false;
    try {
        open = localStorage.getItem(MORE_TOOLS_STORAGE_KEY) === '1';
    } catch {
        open = false;
    }
    applyMoreToolsState(open);
    placeDayTypeBarForViewport();
    syncSimpleSearchPlaceholder();
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
        try {
            const mq: MediaQueryList = window.matchMedia('(max-width: 767px)');
            const onChange = (): void => {
                placeDayTypeBarForViewport();
                syncSimpleSearchPlaceholder();
            };
            if (typeof mq.addEventListener === 'function') mq.addEventListener('change', onChange);
            else if (typeof (mq as any).addListener === 'function') (mq as any).addListener(onChange);
        } catch {
            /* matchMedia unsupported */
        }
    }
}

function installCompactTopbarOnScroll(): void {
    if (typeof document === 'undefined' || typeof document.querySelector !== 'function') return;
    const ws = document.querySelector('.app-workspace') as HTMLElement | null;
    const topbar = document.querySelector('.topbar') as HTMLElement | null;
    if (!topbar || !topbar.classList) return;
    let scrolled: boolean = false;
    let rafPending: boolean = false;
    const sync = (): void => {
        rafPending = false;
        const y: number = (ws ? ws.scrollTop : 0) || (typeof window !== 'undefined' ? window.scrollY || 0 : 0);
        if (typeof window !== 'undefined') {
            (window as any).__mfWsScrollY = y;
        }
        if (!scrolled && y > 44) {
            scrolled = true;
            topbar.classList.add('is-scrolled');
        } else if (scrolled && y < 10) {
            scrolled = false;
            topbar.classList.remove('is-scrolled');
        }
    };
    const onScroll = (): void => {
        if (rafPending) return;
        rafPending = true;
        if (typeof requestAnimationFrame === 'function') {
            requestAnimationFrame(sync);
        } else {
            sync();
        }
    };
    if (ws && typeof ws.addEventListener === 'function') {
        ws.addEventListener('scroll', onScroll, { passive: true });
    }
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
        window.addEventListener('scroll', onScroll, { passive: true });
    }
    sync();
}

mountAppShell();
initSimpleMobileMode();
installCompactTopbarOnScroll();
ensureOverlayFocusTrapInstalled();
installCspEventFallbackIfNeeded();
installInteractiveChartTooltips();
