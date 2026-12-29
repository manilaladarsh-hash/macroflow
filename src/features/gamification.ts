// ============================================================================
// v3.76.0 Playful gamification — collectible badges
// (v3.76.1: the Daily Quest card on Today was removed; badges remain and are
//  opened from the streak button in the top bar.)
// ----------------------------------------------------------------------------
// • 21 badges computed from the diary (retroactive). The first pass after an
//   update records already-earned badges silently; later unlocks celebrate.
// • A small badge notice waits for any sheets to close. It never takes
//   focus or replaces the Undo action for the meal that earned the badge.
// All side effects (pop-ups, toasts, badge checks) are deferred with
// setTimeout so rendering stays cheap and the test harness stays quiet.
// ============================================================================

type BadgeCategory = 'streak' | 'logging' | 'goals' | 'explorer';

interface GameStats {
    totalFoods: number;
    distinctFoods: number;
    bestStreak: number;
    currentStreak: number;
    threeMealDays: number;
    fullHouseDays: number;
    earlyBirdDays: number;
    proteinDays: number;
    proteinRun: number;
    bullseyeDays: number;
    waterDays: number;
    fiberDays: number;
    scans: number;
    savedMeals: number;
    weighIns: number;
}

interface BadgeDef {
    id: string;
    name: string;
    /** What you have to do (shown while locked). */
    how: string;
    /** Short description of the milestone once earned. */
    quip: string;
    icon: string;
    cat: BadgeCategory;
    stat: keyof GameStats;
    goal: number;
}

type GamePopItem = { kind: 'badge'; ids: string[] };

/** Meal slots logged in a day that count as a "three-meal day". */
const THREE_MEAL_SLOTS = 3;

const BADGE_CATEGORIES: ReadonlyArray<{ id: BadgeCategory; label: string }> = [
    { id: 'streak', label: 'Streaks' },
    { id: 'logging', label: 'Logging' },
    { id: 'goals', label: 'Goals' },
    { id: 'explorer', label: 'Explorer' }
];

const BADGE_DEFS: readonly BadgeDef[] = [
    // Streaks
    { id: 'streak_3', name: 'Three days', how: 'Log food 3 days in a row.', quip: 'You logged food three days in a row.', icon: 'fire', cat: 'streak', stat: 'bestStreak', goal: 3 },
    { id: 'streak_7', name: 'Week Warrior', how: 'Keep a 7-day logging streak.', quip: 'You logged food every day for a week.', icon: 'fire-flame-curved', cat: 'streak', stat: 'bestStreak', goal: 7 },
    { id: 'streak_14', name: 'Two weeks', how: 'Keep a 14-day logging streak.', quip: 'You logged food every day for two weeks.', icon: 'bolt', cat: 'streak', stat: 'bestStreak', goal: 14 },
    { id: 'streak_30', name: '30 days', how: 'Keep a 30-day logging streak.', quip: 'You logged food for 30 days in a row.', icon: 'calendar-check', cat: 'streak', stat: 'bestStreak', goal: 30 },
    { id: 'streak_100', name: '100 days', how: 'Keep a 100-day logging streak.', quip: 'You logged food for 100 days in a row.', icon: 'trophy', cat: 'streak', stat: 'bestStreak', goal: 100 },
    // Logging
    { id: 'first_bite', name: 'First Bite', how: 'Log your very first food.', quip: 'Your first food is in your diary.', icon: 'utensils', cat: 'logging', stat: 'totalFoods', goal: 1 },
    { id: 'full_house', name: 'Three meals', how: 'Log breakfast, lunch and dinner on the same day.', quip: 'You logged breakfast, lunch and dinner on the same day.', icon: 'bowl-food', cat: 'logging', stat: 'fullHouseDays', goal: 1 },
    { id: 'quest_5', name: 'Square Meals', how: 'Log 3 or more meals on 5 days.', quip: 'You logged at least three meals on five days.', icon: 'flag-checkered', cat: 'logging', stat: 'threeMealDays', goal: 5 },
    { id: 'early_bird', name: 'Early breakfast', how: 'Log breakfast before 9 AM.', quip: 'You logged breakfast before 9 AM.', icon: 'sun', cat: 'logging', stat: 'earlyBirdDays', goal: 1 },
    { id: 'foods_50', name: '50 entries', how: 'Log 50 foods.', quip: 'You added 50 foods to your diary.', icon: 'list-check', cat: 'logging', stat: 'totalFoods', goal: 50 },
    { id: 'foods_250', name: '250 entries', how: 'Log 250 foods.', quip: 'You added 250 foods to your diary.', icon: 'book-open', cat: 'logging', stat: 'totalFoods', goal: 250 },
    // Goals
    { id: 'protein_1', name: 'Protein goal', how: 'Hit your protein goal for a day.', quip: 'You reached your daily protein goal.', icon: 'drumstick-bite', cat: 'goals', stat: 'proteinDays', goal: 1 },
    { id: 'protein_5', name: 'Protein streak', how: 'Hit your protein goal 5 days in a row.', quip: 'You met your protein goal five days in a row.', icon: 'dumbbell', cat: 'goals', stat: 'proteinRun', goal: 5 },
    { id: 'bullseye_1', name: 'On target', how: 'Finish a day within 10% of your calorie goal.', quip: 'You finished a day within 10% of your calorie goal.', icon: 'bullseye', cat: 'goals', stat: 'bullseyeDays', goal: 1 },
    { id: 'bullseye_7', name: 'Seven days on target', how: 'Finish 7 days within 10% of your calorie goal.', quip: 'You finished seven days within 10% of your calorie goal.', icon: 'crosshairs', cat: 'goals', stat: 'bullseyeDays', goal: 7 },
    { id: 'fiber_3', name: 'Fiber goal', how: 'Hit your fiber goal on 3 days.', quip: 'You met your fiber goal on three days.', icon: 'leaf', cat: 'goals', stat: 'fiberDays', goal: 3 },
    { id: 'hydrated_7', name: 'Water goal', how: 'Hit your water goal on 7 days.', quip: 'You met your water goal on seven days.', icon: 'droplet', cat: 'goals', stat: 'waterDays', goal: 7 },
    // Explorer
    { id: 'variety_25', name: 'Variety', how: 'Log 25 different foods.', quip: 'You logged 25 different foods.', icon: 'apple-whole', cat: 'explorer', stat: 'distinctFoods', goal: 25 },
    { id: 'scanner', name: 'First scan', how: 'Scan a barcode and log it.', quip: 'You logged a food by scanning its barcode.', icon: 'barcode', cat: 'explorer', stat: 'scans', goal: 1 },
    { id: 'chef', name: 'First save', how: 'Save a meal or recipe.', quip: 'You saved a meal or recipe to use again.', icon: 'pot-food', cat: 'explorer', stat: 'savedMeals', goal: 1 },
    { id: 'weigh_in', name: 'Five weigh-ins', how: 'Log 5 weigh-ins.', quip: 'You recorded your weight five times.', icon: 'weight-scale', cat: 'explorer', stat: 'weighIns', goal: 5 }
];

const GAME_LOCK_SVG =
    '<svg class="mf-svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2.2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';

let lastGameStats: GameStats | null = null;
let badgeCheckTimer: ReturnType<typeof setTimeout> | null = null;
const gamePopQueue: GamePopItem[] = [];
let gamePopShowing: GamePopItem | null = null;
let selectedBadgeId: string = '';

function scheduleGameTask(fn: () => void, ms: number): void {
    if (typeof setTimeout !== 'function') return;
    setTimeout(fn, ms);
}

function ensureGameState(): GameState {
    if (!appState.game || typeof appState.game !== 'object') {
        appState.game = { badges: {}, seeded: false };
    }
    if (!appState.game.badges || typeof appState.game.badges !== 'object') appState.game.badges = {};
    return appState.game;
}

function unlockedBadgeCount(): number {
    const game: GameState = ensureGameState();
    return BADGE_DEFS.filter((d: BadgeDef): boolean => Boolean(game.badges[d.id])).length;
}

function gameDayNumber(dateKey: string): number {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
    if (!m) return NaN;
    return Math.round(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86400000);
}

/** Parse "7:45 AM" / "19:05" style timestamps into an hour (0–23), or -1. */
function gameTimestampHour(ts: unknown): number {
    const m = /^(\d{1,2}):(\d{2})\s*([AaPp][Mm])?/.exec(String(ts || '').trim());
    if (!m) return -1;
    let h: number = Number(m[1]) % 24;
    const ap: string = (m[3] || '').toUpperCase();
    if (ap === 'PM' && h < 12) h += 12;
    if (ap === 'AM' && h === 12) h = 0;
    return h;
}

function computeGameStats(): GameStats {
    const todayKey: string = localDateKey();
    const names = new Set<string>();
    const proteinHitDays: number[] = [];
    const stats: GameStats = {
        totalFoods: 0,
        distinctFoods: 0,
        bestStreak: 0,
        currentStreak: 0,
        threeMealDays: 0,
        fullHouseDays: 0,
        earlyBirdDays: 0,
        proteinDays: 0,
        proteinRun: 0,
        bullseyeDays: 0,
        waterDays: 0,
        fiberDays: 0,
        scans: 0,
        savedMeals: Array.isArray(appState.savedMeals) ? appState.savedMeals.length : 0,
        weighIns: Array.isArray(appState.weightHistory) ? appState.weightHistory.length : 0
    };

    Object.keys(appState.dailyLogs || {}).forEach((dateKey: string): void => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || dateKey > todayKey) return; // ignore planned future days
        const log: DayLog | undefined = appState.dailyLogs[dateKey];
        if (!log || !log.meals) return;
        let entries = 0;
        let slots = 0;
        let kcal = 0;
        let protein = 0;
        let fiber = 0;
        let early = false;
        MEAL_KEYS.forEach((k: MealSlot): void => {
            const list: FoodItem[] = Array.isArray(log.meals[k]) ? (log.meals[k] as FoodItem[]) : [];
            if (list.length > 0) slots++;
            list.forEach((f: FoodItem): void => {
                if (!f) return;
                entries++;
                kcal += Number(f.calories) || 0;
                protein += Number(f.protein) || 0;
                fiber += Number(f.fiber) || 0;
                const nm: string = String(f.name || '').trim().toLowerCase();
                if (nm) names.add(nm);
                if (f.barcode && String(f.barcode).trim()) stats.scans++;
                if (k === 'breakfast' && !early) {
                    const h: number = gameTimestampHour(f.timestamp);
                    if (h >= 0 && h < 9) early = true;
                }
            });
        });
        if (entries === 0) return;
        stats.totalFoods += entries;
        if (early) stats.earlyBirdDays++;
        if (slots >= THREE_MEAL_SLOTS) stats.threeMealDays++;
        const m = log.meals;
        if ((m.breakfast || []).length && (m.lunch || []).length && (m.dinner || []).length) stats.fullHouseDays++;

        const targets: MacroTargets =
            typeof activeTargetsForDate === 'function' ? activeTargetsForDate(dateKey) : appState.targets;
        const pT: number = Number(targets.protein) || 0;
        const fT: number = Number(targets.fiber) || 0;
        const wT: number = Number(targets.water) || 0;
        if (pT > 0 && protein >= pT * 0.95) {
            stats.proteinDays++;
            proteinHitDays.push(gameDayNumber(dateKey));
        }
        if (fT > 0 && fiber >= fT * 0.95) stats.fiberDays++;
        if (wT > 0 && (Number(log.water) || 0) >= wT) stats.waterDays++;
        const goal: number = typeof dayGoal === 'function' ? Number(dayGoal(dateKey)) || 0 : Number(targets.calories) || 0;
        const dayDone: boolean = dateKey < todayKey || slots >= THREE_MEAL_SLOTS;
        if (goal > 0 && entries >= 2 && dayDone && Math.abs(kcal - goal) <= goal * 0.1) stats.bullseyeDays++;
    });

    stats.distinctFoods = names.size;
    proteinHitDays.sort((a: number, b: number): number => a - b);
    let run = 0;
    let prev = NaN;
    proteinHitDays.forEach((n: number): void => {
        run = n === prev + 1 ? run + 1 : 1;
        prev = n;
        if (run > stats.proteinRun) stats.proteinRun = run;
    });
    const cur: number = typeof lastStreakCurrent === 'number' ? lastStreakCurrent : 0;
    stats.currentStreak = cur;
    stats.bestStreak = Math.max(Number(appState.bestStreak) || 0, cur);
    return stats;
}

function badgeProgress(def: BadgeDef, stats: GameStats): [number, number] {
    return [Math.min(def.goal, Math.max(0, Number(stats[def.stat]) || 0)), def.goal];
}

function badgeById(id: string): BadgeDef | undefined {
    return BADGE_DEFS.find((d: BadgeDef): boolean => d.id === id);
}

/**
 * Evaluate every badge. Returns the ids unlocked by this call.
 * First run after install/update records already-earned badges silently.
 */
function checkBadges(): string[] {
    const game: GameState = ensureGameState();
    const stats: GameStats = computeGameStats();
    lastGameStats = stats;
    const todayKey: string = localDateKey();
    const fresh: string[] = BADGE_DEFS.filter(
        (d: BadgeDef): boolean => !game.badges[d.id] && (Number(stats[d.stat]) || 0) >= d.goal
    ).map((d: BadgeDef): string => d.id);

    if (!game.seeded) {
        game.seeded = true;
        fresh.forEach((id: string): void => {
            game.badges[id] = todayKey;
        });
        saveStateToLocalStorage();
        if (fresh.length > 0) {
            const n: number = fresh.length;
            scheduleGameTask((): void => {
                if (overlayStack.length || byId('toast-container')?.children.length) return;
                showToast(`You’ve earned ${n} ${n === 1 ? 'badge' : 'badges'}`, false, {
                    label: 'View',
                    onClick: (): void => openBadgesSheet()
                });
            }, 1400);
        }
        return fresh;
    }

    if (fresh.length === 0) return fresh;
    fresh.forEach((id: string): void => {
        game.badges[id] = todayKey;
    });
    saveStateToLocalStorage();
    enqueueGamePop({ kind: 'badge', ids: fresh });
    if (typeof isOverlayOpen === 'function' && isOverlayOpen('modal-badges')) renderBadgesSheet();
    return fresh;
}

function scheduleBadgeCheck(): void {
    if (typeof setTimeout !== 'function') return;
    if (badgeCheckTimer !== null && typeof clearTimeout === 'function') clearTimeout(badgeCheckTimer);
    badgeCheckTimer = setTimeout((): void => {
        badgeCheckTimer = null;
        checkBadges();
    }, 450);
}

// ---------------------------------------------------------------------------
// Celebrations
// ---------------------------------------------------------------------------

function gameMedalHtml(def: BadgeDef, size: 'sm' | 'md', locked: boolean = false): string {
    return `<span class="gx-medal gx-${size} gx-cat-${def.cat}${locked ? ' is-locked' : ''}" aria-hidden="true">${svgIcon(def.icon)}${locked ? `<span class="gx-lock">${GAME_LOCK_SVG}</span>` : ''}</span>`;
}

function enqueueGamePop(item: GamePopItem): void {
    const last: GamePopItem | undefined = gamePopQueue[gamePopQueue.length - 1];
    if (item.kind === 'badge' && last && last.kind === 'badge') {
        item.ids.forEach((id: string): void => {
            if (!last.ids.includes(id)) last.ids.push(id);
        });
    } else {
        gamePopQueue.push(item);
    }
    scheduleBadgeNotice();
}

function scheduleBadgeNotice(): void {
    if (!gamePopQueue.length || gamePopShowing || overlayStack.length) return;
    scheduleGameTask((): void => void showNextGamePop(), 650);
}

function showNextGamePop(): boolean {
    if (gamePopShowing || overlayStack.length || typeof document === 'undefined') return false;
    const item: GamePopItem | undefined = gamePopQueue.shift();
    if (!item) return false;
    const pop: HTMLElement | null = byId('game-pop');
    if (!pop) return false;
    gamePopShowing = item;

    const medalEl = domEl('game-pop-medal');
    const kickerEl = domEl('game-pop-kicker');
    const titleEl = domEl('game-pop-title');
    const descEl = domEl('game-pop-desc');
    const metaEl = domEl('game-pop-meta');
    const total: number = BADGE_DEFS.length;
    const have: number = unlockedBadgeCount();

    const defs: BadgeDef[] = item.ids.map(badgeById).filter((d): d is BadgeDef => Boolean(d));
    if (pop.dataset) pop.dataset.kind = 'badge';
    if (defs.length === 1) {
        const d: BadgeDef = defs[0];
        if (medalEl) medalEl.innerHTML = gameMedalHtml(d, 'sm');
        if (kickerEl) kickerEl.innerText = 'Badge unlocked!';
        if (titleEl) titleEl.innerText = d.name;
        if (descEl) descEl.innerText = d.quip;
    } else {
        if (medalEl) medalEl.innerHTML = svgIcon('trophy');
        if (kickerEl) kickerEl.innerText = 'Badges unlocked!';
        if (titleEl) titleEl.innerText = `${defs.length} new badges`;
        if (descEl) {
            const names: string[] = defs.map((d: BadgeDef): string => d.name);
            descEl.innerText =
                names.length > 4 ? `${names.slice(0, 3).join(', ')} and ${names.length - 3} more.` : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}.`;
        }
    }
    if (metaEl) metaEl.innerHTML = `${svgIcon('trophy')}<span>${have} of ${total} collected</span>`;
    pop.classList.remove('hidden');
    if (typeof triggerHaptic === 'function') triggerHaptic('light');
    // Keep the notice in place while someone is using its keyboard controls.
    const expire = (): void => {
        if (gamePopShowing !== item) return;
        if (pop.contains?.(document.activeElement)) {
            pop.addEventListener('focusout', () => scheduleGameTask(expire, 0), { once: true });
            return;
        }
        dismissGamePop();
    };
    scheduleGameTask(expire, 5000);
    return true;
}

function dismissGamePop(openBadges: boolean = false): void {
    byId('game-pop')?.classList.add('hidden');
    gamePopShowing = null;
    if (openBadges) openBadgesSheet();
    else scheduleBadgeNotice();
}

// ---------------------------------------------------------------------------
// Badges sheet
// ---------------------------------------------------------------------------

function formatBadgeDate(dateKey: string): string {
    const d: Date = parseLocalDate(dateKey);
    return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function nextUpBadge(stats: GameStats): BadgeDef | undefined {
    const game: GameState = ensureGameState();
    let best: BadgeDef | undefined;
    let bestRatio = -1;
    BADGE_DEFS.forEach((d: BadgeDef): void => {
        if (game.badges[d.id]) return;
        const [cur, goal] = badgeProgress(d, stats);
        const ratio: number = goal > 0 ? cur / goal : 0;
        if (ratio > bestRatio) {
            bestRatio = ratio;
            best = d;
        }
    });
    return best;
}

function renderBadgeDetail(stats: GameStats): void {
    const box: HTMLElement | null = byId('badge-detail');
    if (!box) return;
    const game: GameState = ensureGameState();
    const def: BadgeDef | undefined = badgeById(selectedBadgeId) || nextUpBadge(stats) || BADGE_DEFS[0];
    const when: string | undefined = game.badges[def.id];
    const [cur, goal] = badgeProgress(def, stats);
    const pct: number = Math.round((cur / Math.max(1, goal)) * 100);
    const kicker: string = when ? `Unlocked ${formatBadgeDate(when)}` : badgeById(selectedBadgeId) ? 'Locked' : 'Next up';
    box.innerHTML = `
        ${gameMedalHtml(def, 'md', !when)}
        <div class="gx-detail-copy">
            <p class="gx-detail-kicker">${escapeHTML(kicker)}</p>
            <p class="gx-detail-name">${escapeHTML(def.name)}</p>
            <p class="gx-detail-desc">${escapeHTML(when ? def.quip : def.how)}</p>
            ${when ? '' : `<div class="gx-detail-bar"><span class="gx-bar"><i style="width:${pct}%"></i></span><b>${cur}/${goal}</b></div>`}
        </div>`;
}

function renderBadgesSheet(): void {
    const stats: GameStats = lastGameStats || computeGameStats();
    lastGameStats = stats;
    const game: GameState = ensureGameState();
    const have: number = unlockedBadgeCount();
    const total: number = BADGE_DEFS.length;
    const sumEl = domEl('badges-summary');
    if (sumEl) sumEl.innerText = `${have} of ${total} unlocked`;
    const fill = domEl('badges-summary-fill');
    if (fill && fill.style) fill.style.width = `${Math.round((have / total) * 100)}%`;
    const streakEl = domEl('badges-streak');
    if (streakEl) streakEl.innerText = String(stats.currentStreak);
    const bestEl = domEl('badges-best');
    if (bestEl) bestEl.innerText = String(stats.bestStreak);

    const grid: HTMLElement | null = byId('badges-grid');
    if (grid) {
        grid.innerHTML = BADGE_CATEGORIES.map((cat): string => {
            const defs: BadgeDef[] = BADGE_DEFS.filter((d: BadgeDef): boolean => d.cat === cat.id);
            const got: number = defs.filter((d: BadgeDef): boolean => Boolean(game.badges[d.id])).length;
            const tiles: string = defs
                .map((d: BadgeDef): string => {
                    const when: string | undefined = game.badges[d.id];
                    const [cur, goal] = badgeProgress(d, stats);
                    const pct: number = Math.round((cur / Math.max(1, goal)) * 100);
                    const sub: string = when
                        ? `<span class="gx-tile-sub">${escapeHTML(formatBadgeDate(when))}</span>`
                        : goal > 1
                          ? `<span class="gx-mini-bar"><i style="width:${pct}%"></i></span>`
                          : `<span class="gx-tile-sub">Locked</span>`;
                    const label: string = when ? `${d.name}, unlocked` : `${d.name}, ${cur} of ${goal}`;
                    return `<button type="button" class="gx-tile ${when ? 'is-earned' : 'is-locked'}${selectedBadgeId === d.id ? ' is-selected' : ''}" data-badge="${d.id}" onclick="selectBadge('${d.id}')" aria-label="${escapeHTML(label)}">${gameMedalHtml(d, 'sm', !when)}<span class="gx-tile-name">${escapeHTML(d.name)}</span>${sub}</button>`;
                })
                .join('');
            return `<section class="gx-cat" aria-label="${cat.label}"><p class="gx-cat-head"><span>${cat.label}</span><b>${got}/${defs.length}</b></p><div class="gx-grid">${tiles}</div></section>`;
        }).join('');
    }
    renderBadgeDetail(stats);
}

function selectBadge(id: string): void {
    selectedBadgeId = badgeById(id) ? id : '';
    renderBadgesSheet();
}

function openBadgesSheet(): void {
    gamePopQueue.length = 0; // Every unlocked badge is visible here.
    lastGameStats = computeGameStats();
    selectedBadgeId = '';
    renderBadgesSheet();
    showOverlay('modal-badges');
}

function closeBadgesSheet(): void {
    hideOverlay('modal-badges');
}

if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('keydown', (event: KeyboardEvent): void => {
        if (gamePopShowing && event.key === 'Escape' && !event.defaultPrevented) {
            event.preventDefault();
            dismissGamePop();
        }
    });
}
