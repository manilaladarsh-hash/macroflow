// ============================================================================
// v3.76.0 Playful gamification — Daily meal quest + collectible badges
// ----------------------------------------------------------------------------
// • Daily quest (Today): log any 3 of the 4 meal slots to "win the day".
//   Tapping a slot opens the log sheet pre-set to that meal.
// • 21 badges computed from the diary (retroactive). The first pass after an
//   update records already-earned badges silently; later unlocks celebrate.
// • Celebrations use a lightweight pop-up (#game-pop) that sits outside the
//   overlay stack so it never fights the focus trap of an open sheet.
// All side effects (pop-ups, toasts, badge checks) are deferred with
// setTimeout so rendering stays cheap and the test harness stays quiet.
// ============================================================================

type BadgeCategory = 'streak' | 'logging' | 'goals' | 'explorer';

interface GameStats {
    totalFoods: number;
    distinctFoods: number;
    bestStreak: number;
    currentStreak: number;
    questDays: number;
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
    /** Cheeky line shown once unlocked. */
    quip: string;
    icon: string;
    cat: BadgeCategory;
    stat: keyof GameStats;
    goal: number;
}

type GamePopItem = { kind: 'badge'; ids: string[] } | { kind: 'quest'; dateKey: string };

const QUEST_GOAL = 3;

const BADGE_CATEGORIES: ReadonlyArray<{ id: BadgeCategory; label: string }> = [
    { id: 'streak', label: 'Streaks' },
    { id: 'logging', label: 'Logging' },
    { id: 'goals', label: 'Goals' },
    { id: 'explorer', label: 'Explorer' }
];

const BADGE_DEFS: readonly BadgeDef[] = [
    // Streaks
    { id: 'streak_3', name: 'On a Roll', how: 'Log food 3 days in a row.', quip: 'Three days straight. Habits are forming. Science!', icon: 'fire', cat: 'streak', stat: 'bestStreak', goal: 3 },
    { id: 'streak_7', name: 'Week Warrior', how: 'Keep a 7-day logging streak.', quip: 'A full week. Your diary is starting to trust you.', icon: 'fire-flame-curved', cat: 'streak', stat: 'bestStreak', goal: 7 },
    { id: 'streak_14', name: 'Fortnight Fury', how: 'Keep a 14-day logging streak.', quip: 'Two weeks of logging. Absolutely unstoppable.', icon: 'bolt', cat: 'streak', stat: 'bestStreak', goal: 14 },
    { id: 'streak_30', name: 'Monthly Machine', how: 'Keep a 30-day logging streak.', quip: 'Thirty days. This is officially a lifestyle now.', icon: 'calendar-check', cat: 'streak', stat: 'bestStreak', goal: 30 },
    { id: 'streak_100', name: 'Centurion', how: 'Keep a 100-day logging streak.', quip: 'One hundred days. Legends are made of this.', icon: 'trophy', cat: 'streak', stat: 'bestStreak', goal: 100 },
    // Logging
    { id: 'first_bite', name: 'First Bite', how: 'Log your very first food.', quip: 'Everybody starts somewhere. You started with food. Good choice.', icon: 'utensils', cat: 'logging', stat: 'totalFoods', goal: 1 },
    { id: 'full_house', name: 'Full House', how: 'Log breakfast, lunch and dinner on the same day.', quip: 'Breakfast, lunch and dinner. The holy trinity.', icon: 'bowl-food', cat: 'logging', stat: 'fullHouseDays', goal: 1 },
    { id: 'quest_5', name: 'Quest Crusher', how: 'Win the daily quest on 5 days.', quip: 'Five days won. Quests fear you now.', icon: 'flag-checkered', cat: 'logging', stat: 'questDays', goal: 5 },
    { id: 'early_bird', name: 'Early Bird', how: 'Log breakfast before 9 AM.', quip: 'Logged before 9 AM. The worm never stood a chance.', icon: 'sun', cat: 'logging', stat: 'earlyBirdDays', goal: 1 },
    { id: 'foods_50', name: 'Half Century', how: 'Log 50 foods.', quip: 'Fifty foods logged. Your thumbs deserve a protein shake.', icon: 'list-check', cat: 'logging', stat: 'totalFoods', goal: 50 },
    { id: 'foods_250', name: 'Snack Historian', how: 'Log 250 foods.', quip: '250 foods. Future historians will study this diary.', icon: 'book-open', cat: 'logging', stat: 'totalFoods', goal: 250 },
    // Goals
    { id: 'protein_1', name: 'Protein Pro', how: 'Hit your protein goal for a day.', quip: 'Protein goal smashed. Your muscles say thanks.', icon: 'drumstick-bite', cat: 'goals', stat: 'proteinDays', goal: 1 },
    { id: 'protein_5', name: 'Gains Train', how: 'Hit your protein goal 5 days in a row.', quip: 'Five protein days in a row. Choo choo!', icon: 'dumbbell', cat: 'goals', stat: 'proteinRun', goal: 5 },
    { id: 'bullseye_1', name: 'Bullseye', how: 'Finish a day within 10% of your calorie goal.', quip: 'Right on target. Robin Hood would be proud.', icon: 'bullseye', cat: 'goals', stat: 'bullseyeDays', goal: 1 },
    { id: 'bullseye_7', name: 'Sharpshooter', how: 'Finish 7 days within 10% of your calorie goal.', quip: 'Seven bullseyes. Precision is your middle name.', icon: 'crosshairs', cat: 'goals', stat: 'bullseyeDays', goal: 7 },
    { id: 'fiber_3', name: 'Fiber Fan', how: 'Hit your fiber goal on 3 days.', quip: 'Fiber goal, three times. Your gut is throwing a party.', icon: 'leaf', cat: 'goals', stat: 'fiberDays', goal: 3 },
    { id: 'hydrated_7', name: 'Hydro Homie', how: 'Hit your water goal on 7 days.', quip: 'Seven hydrated days. Basically a houseplant that thrives.', icon: 'droplet', cat: 'goals', stat: 'waterDays', goal: 7 },
    // Explorer
    { id: 'variety_25', name: 'Taste Explorer', how: 'Log 25 different foods.', quip: '25 different foods. Variety is the spice of life.', icon: 'apple-whole', cat: 'explorer', stat: 'distinctFoods', goal: 25 },
    { id: 'scanner', name: 'Barcode Bandit', how: 'Scan a barcode and log it.', quip: 'Beep! Scanning is the fastest way to log. Sneaky.', icon: 'barcode', cat: 'explorer', stat: 'scans', goal: 1 },
    { id: 'chef', name: "Chef's Kiss", how: 'Save a meal or recipe.', quip: 'Saved meal unlocked. One tap logging, chef.', icon: 'pot-food', cat: 'explorer', stat: 'savedMeals', goal: 1 },
    { id: 'weigh_in', name: 'Scale Brave', how: 'Log 5 weigh-ins.', quip: 'Five weigh-ins. Data over drama.', icon: 'weight-scale', cat: 'explorer', stat: 'weighIns', goal: 5 }
];

const GAME_LOCK_SVG =
    '<svg class="mf-svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2.2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';

let lastGameStats: GameStats | null = null;
let questPrevState: { date: string; done: Record<string, boolean>; count: number } | null = null;
let badgeCheckTimer: ReturnType<typeof setTimeout> | null = null;
const gamePopQueue: GamePopItem[] = [];
let gamePopShowing: GamePopItem | null = null;
let gamePopReturnFocus: HTMLElement | null = null;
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

function questStatusFor(dateKey: string): { done: Record<string, boolean>; count: number; complete: boolean } {
    const meals: Partial<Record<string, FoodItem[]>> = (getDayLog(dateKey).meals || {}) as Partial<Record<string, FoodItem[]>>;
    const done: Record<string, boolean> = {};
    let count = 0;
    MEAL_KEYS.forEach((k: MealSlot): void => {
        const has: boolean = Array.isArray(meals[k]) && (meals[k] as FoodItem[]).length > 0;
        done[k] = has;
        if (has) count++;
    });
    return { done, count, complete: count >= QUEST_GOAL };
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
        questDays: 0,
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
        if (slots >= QUEST_GOAL) stats.questDays++;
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
        const dayDone: boolean = dateKey < todayKey || slots >= QUEST_GOAL;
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
        renderQuestBadgeCount();
        if (fresh.length > 0) {
            const n: number = fresh.length;
            scheduleGameTask((): void => {
                showToast(`You've already earned ${n} ${n === 1 ? 'badge' : 'badges'}!`, false, {
                    label: 'See',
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
    renderQuestBadgeCount();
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
// Daily quest card
// ---------------------------------------------------------------------------

function gamePick(pool: readonly string[], seed: string): string {
    let h = 0;
    for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
    return pool[h % pool.length];
}

function questMessage(st: { done: Record<string, boolean>; count: number }, dateKey: string, hour: number, streak: number): string {
    const seed = `${dateKey}|${st.count}`;
    if (st.count >= 4) {
        return gamePick(['All four logged. Overachiever!', 'Every meal logged. Chef’s kiss.', 'Clean sweep! Nothing gets past you.'], seed);
    }
    if (st.count >= QUEST_GOAL) {
        return gamePick(['Day won! Extra logs are bonus points.', 'Quest complete. Look at you go!', 'Victory! See you tomorrow.'], seed);
    }
    if (st.count === 2) {
        const missing: MealSlot | undefined = (['breakfast', 'lunch', 'dinner', 'snacks'] as MealSlot[]).find(
            (k: MealSlot): boolean => !st.done[k] && (k !== 'breakfast' || hour < 11)
        );
        const label: string = missing ? MEAL_LABELS[missing] : 'One more meal';
        return gamePick(['One more to win the day!', `${label} is the final boss. Log it!`, 'So close! One more meal to go.'], seed);
    }
    if (st.count === 1) {
        return gamePick(['Nice start! Two more to win.', 'One down, two to go. You got this.', 'Off the mark! Keep logging.'], seed);
    }
    if (streak > 0 && hour >= 18) {
        return `Your ${streak}-day streak ends at midnight!`;
    }
    if (hour < 11) {
        return gamePick(['Breakfast is quest #1. Go get it.', 'Your diary is hungry. Feed it!', 'New day, new quest. Log 3 meals.'], seed);
    }
    if (hour < 17) {
        return gamePick(['Breakfast ghosted you? It still counts.', 'Lunch time! Tap a meal to start.', 'Log 3 meals today to win the day.'], seed);
    }
    return gamePick(['Still time! 3 quick logs wins it.', 'Dinner time. Log it to score!', 'Tap a meal below. It takes seconds.'], seed);
}

function renderQuestBadgeCount(): void {
    const n: number = unlockedBadgeCount();
    const countEl = domEl('quest-badge-count');
    if (countEl) countEl.innerText = String(n);
    const btn: HTMLElement | null = byId('quest-badges-btn');
    if (btn && typeof btn.setAttribute === 'function') {
        btn.setAttribute('aria-label', `Badges: ${n} of ${BADGE_DEFS.length} unlocked`);
    }
}

function renderDailyQuest(): void {
    const card: HTMLElement | null = byId('daily-quest');
    if (!card) return;
    const todayKey: string = localDateKey();
    const viewingToday: boolean = appState.currentDate === todayKey;
    card.classList.toggle('hidden', !viewingToday);
    renderQuestBadgeCount();
    if (!viewingToday) return;

    const st = questStatusFor(todayKey);
    const prev = questPrevState && questPrevState.date === todayKey ? questPrevState : null;

    MEAL_KEYS.forEach((k: MealSlot): void => {
        const pill: HTMLElement | null = byId(`quest-pill-${k}`);
        if (!pill) return;
        const isDone: boolean = Boolean(st.done[k]);
        pill.classList.toggle('is-done', isDone);
        if (typeof pill.setAttribute === 'function') {
            pill.setAttribute('aria-label', isDone ? `${MEAL_LABELS[k]} logged. Add more` : `Log ${MEAL_LABELS[k].toLowerCase()}`);
        }
        if (prev && isDone && !prev.done[k]) {
            pill.classList.add('is-pop');
            scheduleGameTask((): void => pill.classList.remove('is-pop'), 900);
        }
    });

    const shown: number = Math.min(st.count, QUEST_GOAL);
    const fill = domEl('quest-progress-fill');
    if (fill && fill.style) fill.style.width = `${Math.round((shown / QUEST_GOAL) * 100)}%`;
    const countEl = domEl('quest-progress');
    if (countEl) countEl.innerText = `${shown}/${QUEST_GOAL}`;
    const titleEl = domEl('quest-title');
    if (titleEl) titleEl.innerText = st.complete ? 'Day won!' : 'Daily quest';
    const hour: number = new Date().getHours();
    const streak: number = typeof lastStreakCurrent === 'number' ? lastStreakCurrent : 0;
    const msgEl = domEl('quest-msg');
    if (msgEl) msgEl.innerText = questMessage(st, todayKey, hour, streak);
    card.classList.toggle('is-complete', st.complete);

    if (prev && prev.count < QUEST_GOAL && st.complete) {
        const game: GameState = ensureGameState();
        if (game.questCelebrated !== todayKey) {
            game.questCelebrated = todayKey;
            saveStateToLocalStorage();
            enqueueGamePop({ kind: 'quest', dateKey: todayKey });
        }
    }
    questPrevState = { date: todayKey, done: { ...st.done }, count: st.count };
}

function openQuestMeal(meal: MealSlot): void {
    if (typeof triggerHaptic === 'function') triggerHaptic('light');
    openLogSheet();
    setLogSheetMeal(MEAL_KEYS.includes(meal) ? meal : guessMealForNow());
}

// ---------------------------------------------------------------------------
// Celebrations
// ---------------------------------------------------------------------------

function gamePrefersReducedMotion(): boolean {
    return (
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        Boolean(window.matchMedia('(prefers-reduced-motion: reduce)')?.matches)
    );
}

function gameConfetti(count: number = 110): void {
    if (typeof document === 'undefined' || !document.body || gamePrefersReducedMotion()) return;
    const box: HTMLDivElement = document.createElement('div');
    box.className = 'game-confetti';
    document.body.appendChild(box);
    const colors: readonly string[] = ['#58CC02', '#1CB0F6', '#FFC800', '#FF9600', '#FF4B4B', '#CE82FF'];
    for (let i = 0; i < count; i++) {
        const p: HTMLDivElement = document.createElement('div');
        p.className = 'confetti-particle';
        const w: number = Math.random() * 7 + 6;
        p.style.left = `${Math.random() * 100}vw`;
        p.style.top = '-6vh';
        p.style.width = `${w}px`;
        p.style.height = `${Math.random() > 0.5 ? w : w * 0.45}px`;
        p.style.backgroundColor = colors[i % colors.length];
        p.style.borderRadius = Math.random() > 0.6 ? '50%' : '2px';
        p.style.animation = `confetti-fall ${Math.random() * 1.4 + 1.8}s cubic-bezier(.2,.6,.4,1) ${Math.random() * 0.7}s forwards`;
        box.appendChild(p);
    }
    scheduleGameTask((): void => {
        if (typeof box.remove === 'function') box.remove();
    }, 4200);
}

function gameMedalHtml(def: BadgeDef, size: 'sm' | 'md' | 'lg', locked: boolean = false): string {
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
    if (!gamePopShowing) scheduleGameTask((): void => void showNextGamePop(), 650);
}

function showNextGamePop(): boolean {
    if (gamePopShowing || typeof document === 'undefined') return false;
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
    const okEl = domEl('game-pop-ok');
    const moreEl: HTMLElement | null = byId('game-pop-more');
    const total: number = BADGE_DEFS.length;
    const have: number = unlockedBadgeCount();

    if (item.kind === 'quest') {
        const streak: number = Math.max(1, typeof lastStreakCurrent === 'number' ? lastStreakCurrent : 1);
        if (pop.dataset) pop.dataset.kind = 'quest';
        if (medalEl) medalEl.innerHTML = `<span class="gx-medal gx-lg gx-cat-quest" aria-hidden="true">${svgIcon('flag-checkered')}</span>`;
        if (kickerEl) kickerEl.innerText = 'Daily quest complete';
        if (titleEl) titleEl.innerText = 'Day won!';
        if (descEl) {
            descEl.innerText = gamePick(
                ['Three meals logged. You absolute legend.', 'Consistency looks good on you.', 'That is how champions log. See you tomorrow!', 'Your future self just high-fived you.'],
                item.dateKey
            );
        }
        if (metaEl) metaEl.innerHTML = `${svgIcon('fire')}<span>${streak}-day streak</span>`;
        if (okEl) okEl.innerText = 'Keep it up';
        if (moreEl) moreEl.classList.add('hidden');
    } else {
        const defs: BadgeDef[] = item.ids.map(badgeById).filter((d): d is BadgeDef => Boolean(d));
        if (pop.dataset) pop.dataset.kind = 'badge';
        if (defs.length === 1) {
            const d: BadgeDef = defs[0];
            if (medalEl) medalEl.innerHTML = gameMedalHtml(d, 'lg');
            if (kickerEl) kickerEl.innerText = 'Badge unlocked!';
            if (titleEl) titleEl.innerText = d.name;
            if (descEl) descEl.innerText = d.quip;
        } else {
            if (medalEl) {
                medalEl.innerHTML = `<span class="gx-medal-row">${defs
                    .slice(0, 4)
                    .map((d: BadgeDef): string => gameMedalHtml(d, 'md'))
                    .join('')}</span>`;
            }
            if (kickerEl) kickerEl.innerText = 'Badges unlocked!';
            if (titleEl) titleEl.innerText = `${defs.length} new badges`;
            if (descEl) {
                const names: string[] = defs.map((d: BadgeDef): string => d.name);
                descEl.innerText =
                    names.length > 4 ? `${names.slice(0, 3).join(', ')} and ${names.length - 3} more.` : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}.`;
            }
        }
        if (metaEl) metaEl.innerHTML = `${svgIcon('trophy')}<span>${have} of ${total} collected</span>`;
        if (okEl) okEl.innerText = 'Nice!';
        if (moreEl) moreEl.classList.remove('hidden');
    }

    const docWithActive = document as Document & { activeElement?: Element | null };
    gamePopReturnFocus = (docWithActive.activeElement as HTMLElement | null) || null;
    pop.classList.remove('hidden');
    pop.classList.remove('is-in');
    scheduleGameTask((): void => pop.classList.add('is-in'), 16);
    gameConfetti(item.kind === 'quest' ? 130 : 100);
    if (typeof triggerHaptic === 'function') triggerHaptic('medium');
    // Focus the card (not the button) so screen readers announce it without a focus ring flash
    const cardEl: HTMLElement | null = typeof pop.querySelector === 'function' ? (pop.querySelector('.game-pop-card') as HTMLElement | null) : null;
    if (cardEl && typeof cardEl.focus === 'function') {
        try {
            cardEl.focus({ preventScroll: true });
        } catch (_e) {
            cardEl.focus();
        }
    }
    return true;
}

function dismissGamePop(openBadges: boolean = false): void {
    const pop: HTMLElement | null = byId('game-pop');
    if (pop) {
        pop.classList.add('hidden');
        pop.classList.remove('is-in');
    }
    gamePopShowing = null;
    const back: HTMLElement | null = gamePopReturnFocus;
    gamePopReturnFocus = null;
    if (openBadges) {
        gamePopQueue.length = 0; // everything new is visible in the sheet
        openBadgesSheet();
        return;
    }
    if (back && typeof back.focus === 'function') {
        try {
            back.focus({ preventScroll: true });
        } catch (_e) {
            // ignore
        }
    }
    if (gamePopQueue.length > 0) scheduleGameTask((): void => void showNextGamePop(), 320);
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
        if (!gamePopShowing) return;
        if (event.key === 'Escape') {
            event.preventDefault();
            if (typeof event.stopImmediatePropagation === 'function') event.stopImmediatePropagation();
            dismissGamePop();
        } else if (event.key === 'Tab') {
            const ok: HTMLElement | null = byId('game-pop-ok');
            const more: HTMLElement | null = byId('game-pop-more');
            const order: HTMLElement[] = [ok, more].filter(
                (el): el is HTMLElement => Boolean(el) && !(el as HTMLElement).classList.contains('hidden')
            );
            if (order.length === 0) return;
            event.preventDefault();
            if (typeof event.stopImmediatePropagation === 'function') event.stopImmediatePropagation();
            const docWithActive = document as Document & { activeElement?: Element | null };
            const idx: number = order.indexOf(docWithActive.activeElement as HTMLElement);
            const next: HTMLElement = order[(idx + (event.shiftKey ? order.length - 1 : 1)) % order.length] || order[0];
            next.focus();
        }
    });
}
