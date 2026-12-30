// MacroFlow v3.0 — Date Navigator, Responsive Tab Router, Settings, Onboarding, Backup & Bootstrap
// Compiled via `tsconfig.json` (`"outFile": "dist/app.js"`, shared global scope — no ES module syntax).

interface WelcomeProfileAnswers {
    sex: Sex;
    age: number;
    heightCm: number;
    heightFt: number;
    heightIn: number;
    weightLbs: number;
    activity: string;
    goal: string;
    dietStyle: DietStyle;
    unit: WeightUnit;
    heightUnit?: 'cm' | 'ft';
    goalWeight?: number | null;
}

const TAB_TITLES: Record<string, string> = {
    nutrition: 'Today',
    diary: 'Food Diary',
    dashboard: 'Nutrition',
    progress: 'Progress',
    settings: 'Profile & Settings'
};

// ============================================================================
// Date & Week Strip Navigator
// ============================================================================

function navigateDate(offset: number): void {
    const d: Date = parseLocalDate(appState.currentDate);
    d.setDate(d.getDate() + offset);
    selectDate(localDateKey(d));
}

function jumpToToday(): void {
    const todayKey: string = localDateKey();
    if (typeof document !== 'undefined' && typeof document.querySelector === 'function') {
        const ws = document.querySelector('.app-workspace') as HTMLElement | null;
        if (ws && ws.scrollTop > 10) {
            if (typeof ws.scrollTo === 'function') ws.scrollTo({ top: 0, behavior: 'smooth' });
            else ws.scrollTop = 0;
        }
    }
    if (appState.currentDate === todayKey) return;
    selectDate(todayKey);
}

function selectDate(dateKey: string): void {
    if (!isValidDateKey(dateKey)) {
        const picker = byId<HTMLInputElement>('diary-date-input');
        if (picker) picker.value = appState.currentDate;
        return;
    }
    if (dateKey === appState.currentDate) return;
    appState.currentDate = dateKey;
    if (typeof syncRecurringItemsForDate === 'function') {
        syncRecurringItemsForDate(dateKey);
    }

    const weightDateInput = domEl('weight-log-date');
    if (weightDateInput) {
        weightDateInput.value = dateKey;
    }

    const activeTab: string = appState.activeTab || 'nutrition';
    if (activeTab === 'dashboard') {
        renderDateNavigator();
        renderDashboardTab();
    } else if (activeTab === 'progress') {
        renderDateNavigator();
        renderProgressTab();
    } else {
        // renderAll() already invokes renderDateNavigator(), renderFastingUI(), and calculateStreak() once
        renderAll();
    }
    saveStateToLocalStorage();
}

function shiftWeek(direction: number): void {
    const d: Date = parseLocalDate(appState.currentDate);
    d.setDate(d.getDate() + direction * 7);
    selectDate(localDateKey(d));
}

const MF_DOW_LONG: readonly string[] = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MF_DOW_SHORT: readonly string[] = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MF_MONTH_LONG: readonly string[] = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
];
const MF_MONTH_SHORT: readonly string[] = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
];

function relativeDayLabel(dateStr: string): string {
    if (dateStr === localDateKey()) return 'Today';
    if (dateStr === localDateKey(localDayOffset(-1))) return 'Yesterday';
    if (dateStr === localDateKey(localDayOffset(1))) return 'Tomorrow';
    return MF_DOW_LONG[parseLocalDate(dateStr).getDay()] || 'Today';
}

function renderDateNavigator(): void {
    const dateStr: string = appState.currentDate;
    const todayKey: string = localDateKey();
    const d: Date = parseLocalDate(dateStr);
    const tab: string = appState.activeTab || 'nutrition';
    const resolvedPanel: string = tab === 'diary' ? 'nutrition' : tab;
    if (typeof document !== 'undefined' && document.body && document.body.dataset) {
        document.body.dataset.activeTab = resolvedPanel;
    }
    const titleEl = domEl('header-title');
    const titleButton = byId<HTMLButtonElement>('page-title-button');
    if (titleButton) {
        titleButton.disabled = tab === 'dashboard' || tab === 'progress';
        titleButton.setAttribute('aria-label', titleButton.disabled ? TAB_TITLES[tab] : 'Go to today');
    }
    const eyebrow = domEl('header-eyebrow');
    const picker = byId<HTMLInputElement>('diary-date-input');
    if (picker) picker.value = dateStr;
    if (eyebrow) {
        const year = d.getFullYear() !== new Date().getFullYear() ? `, ${d.getFullYear()}` : '';
        eyebrow.innerText = `${MF_MONTH_SHORT[d.getMonth()]} ${d.getDate()}${year}`;
    }
    const heading = tab === 'nutrition' ? relativeDayLabel(dateStr) : TAB_TITLES[tab] || 'Today';
    if (titleEl && titleEl.innerText !== heading) titleEl.innerText = heading;

    const todayBtn = domEl('topbar-today-btn');
    if (todayBtn) {
        todayBtn.classList.toggle('hidden', dateStr === todayKey);
    }
    const otherBanner = domEl('viewing-other-day-banner');
    if (otherBanner) {
        const isOther: boolean = dateStr !== todayKey;
        otherBanner.classList.toggle('hidden', !isOther);
        if (isOther) {
            const lbl = domEl('viewing-other-day-label');
            if (lbl) {
                const todayDate: Date = parseLocalDate(todayKey);
                const diffDays: number = Math.round((d.getTime() - todayDate.getTime()) / 86400000);
                const monDay: string = `${MF_MONTH_SHORT[d.getMonth()]} ${d.getDate()}`;
                const dayShort: string = `${MF_DOW_SHORT[d.getDay()]}, ${monDay}`;
                const relDesc: string =
                    diffDays === -1
                        ? `Yesterday · ${monDay}`
                        : diffDays === 1
                          ? `Tomorrow · ${monDay}`
                          : diffDays < 0
                            ? `${dayShort} (${Math.abs(diffDays)}d ago)`
                            : `${dayShort} (in ${diffDays}d)`;
                if (lbl.innerText !== relDesc) lbl.innerText = relDesc;
            }
        }
    }
    if (typeof renderDayTypeBar === 'function') {
        renderDayTypeBar();
    }

    renderWeekStrip();
}

function renderWeekStrip(): void {
    const container: any = domEl('week-days');
    if (!container) return;

    // Show the 7 days ending today; step back or forward a week at a time
    // so the strip never jumps while tapping between visible days.
    const todayKey: string = localDateKey();
    const selectedKey: string = appState.currentDate;
    const today: Date = parseLocalDate(todayKey);
    // Round local noon differences so daylight saving changes don't shift the selected week.
    const distance = Math.round((parseLocalDate(selectedKey).getTime() - today.getTime()) / 86400000);
    const start = localDayOffset(7 * Math.ceil(distance / 7) - 6, today);

    const daysData: {
        day: Date;
        key: string;
        kcal: number;
        protein: number;
        goal: number;
        proGoal: number;
        calPct: number;
        proPct: number;
        isSelected: boolean;
        isOver: boolean;
    }[] = [];
    let sig = `${todayKey}|${selectedKey}`;
    for (let i = 0; i < 7; i++) {
        const day: Date = new Date(start);
        day.setDate(start.getDate() + i);
        const key: string = localDateKey(day);
        const totals: DayTotalsSummary = dayTotals(key);
        const kcal: number = totals.calories;
        const protein: number = totals.protein;
        const activeTargets: MacroTargets =
            typeof activeTargetsForDate === 'function' ? activeTargetsForDate(key) : appState.targets;
        const goal: number = dayGoal(key) || 1;
        const proGoal: number = Math.max(1, Number(activeTargets?.protein) || Number(appState.targets?.protein) || 150);
        const calPct: number = kcal > 0 ? Math.max(4, Math.min(100, Math.round((kcal / goal) * 100))) : 0;
        const proPct: number = protein > 0 ? Math.max(4, Math.min(100, Math.round((protein / proGoal) * 100))) : 0;
        const isSelected: boolean = key === selectedKey;
        const isOver: boolean = kcal > goal * 1.05;
        sig += `|${key}:${kcal}:${Math.round(protein)}:${goal}:${proGoal}`;
        daysData.push({ day, key, kcal, protein, goal, proGoal, calPct, proPct, isSelected, isOver });
    }

    const curChildren: number = container.children ? container.children.length : -1;
    if (container._mfWeekSig === sig && curChildren === 7) {
        return;
    }
    container._mfWeekSig = sig;
    container.innerHTML = '';

    const frag: any =
        typeof document !== 'undefined' && typeof document.createDocumentFragment === 'function'
            ? document.createDocumentFragment()
            : null;
    const targetParent: any = frag || container;
    const outerCirc: number = 120.64; // 2 * pi * 19.2
    const innerCirc: number = 89.22;  // 2 * pi * 14.2

    for (let i = 0; i < 7; i++) {
        const item = daysData[i];
        const { day, key, kcal, protein, calPct, proPct, isSelected, isOver } = item;
        const btn: HTMLButtonElement = document.createElement('button');
        btn.type = 'button';
        btn.className = `day${isSelected ? ' is-selected' : ''}${key === todayKey ? ' is-today' : ''}${key > todayKey ? ' is-future' : ''}${kcal > 0 ? ' has-log' : ''}`;
        if (typeof btn.setAttribute === 'function') {
            const dowLong = MF_DOW_LONG[day.getDay()];
            const monLong = MF_MONTH_LONG[day.getMonth()];
            btn.setAttribute(
                'aria-label',
                `${dowLong}, ${monLong} ${day.getDate()}${kcal ? `, ${kcal} kcal, ${Math.round(protein)}g protein` : ''}`
            );
            if (isSelected) btn.setAttribute('aria-current', 'date');
        }
        const outerOff: number = outerCirc * (1 - calPct / 100);
        const innerOff: number = innerCirc * (1 - proPct / 100);
        btn.innerHTML = `<span class="dow">${MF_DOW_SHORT[day.getDay()]}</span><span class="dnum"><svg class="day-ring" viewBox="0 0 44 44" aria-hidden="true"><circle class="track track-outer" cx="22" cy="22" r="19.2"/><circle class="prog prog-cal${isOver ? ' over' : ''}" cx="22" cy="22" r="19.2" style="stroke-dasharray:${outerCirc} ${outerCirc};stroke-dashoffset:${kcal > 0 ? outerOff.toFixed(2) : outerCirc};opacity:${kcal > 0 ? 1 : 0}"/><circle class="track track-inner" cx="22" cy="22" r="14.2"/><circle class="prog prog-pro" cx="22" cy="22" r="14.2" style="stroke-dasharray:${innerCirc} ${innerCirc};stroke-dashoffset:${protein > 0 ? innerOff.toFixed(2) : innerCirc};opacity:${protein > 0 ? 1 : 0}"/></svg><span class="dnum-txt">${day.getDate()}</span></span><span class="day-meter" aria-hidden="true">${kcal > 0 ? `<i class="day-meter-fill${isOver ? ' over' : ''}" style="width:${calPct}%"></i>` : ''}</span>`;
        btn.onclick = (): void => selectDate(key);
        targetParent.appendChild(btn);
    }
    if (frag) container.appendChild(frag);
}

function formatDateShort(dateStr: string | null | undefined): string {
    if (!dateStr) return '';
    const d: Date = parseLocalDate(dateStr);
    const options: Intl.DateTimeFormatOptions = {
        weekday: 'short',
        month: 'short',
        day: 'numeric'
    };
    return d.toLocaleDateString('en-US', options);
}

// ============================================================================
// Responsive Desktop Sidebar + Mobile Bottom Tab Router (5 Primary Destinations)
// ============================================================================

const MOBILE_NAV_TAB_ORDER: readonly string[] = ['nutrition', 'dashboard', 'progress', 'settings'];
let navGlassActiveId = '';
let navGlassLastX = 0;
let navGlassLastW = 0;
let navGlassBurstTimer: ReturnType<typeof setTimeout> | null = null;
let navGlassSettleTimer: ReturnType<typeof setTimeout> | null = null;
let navGlassBound = false;
let navGlassSuppressClickUntil = 0;
let navGlassRectCache: Record<string, { x: number; w: number }> | null = null;
let navGlassRectCacheViewportW = 0;

function invalidateNavGlassRectCache(): void {
    navGlassRectCache = null;
    navGlassRectCacheViewportW = 0;
}

function resolveMobileGlassTabId(activeId: string): string {
    return activeId === 'diary' ? 'nutrition' : MOBILE_NAV_TAB_ORDER.includes(activeId) ? activeId : 'nutrition';
}

function setNavGlassStyle(pill: any, x: number, w: number, sx = 1, sy = 1): void {
    if (!pill || !pill.style) return;
    pill.__mfGlassX = x;
    const xStr = x.toFixed(1);
    const wStr = w.toFixed(1);
    pill.style.width = `${wStr}px`;
    pill.style.transform = `translate3d(${xStr}px, 0, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
}

function setNavGlassScale(pill: any, sx: number, sy: number): void {
    if (!pill || !pill.style) return;
    const x: number = typeof pill.__mfGlassX === 'number' ? pill.__mfGlassX : navGlassLastX;
    pill.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
}

function clearNavLensHover(): void {
    for (const id of MOBILE_NAV_TAB_ORDER) {
        const btn = domEl(`mb-${id}`);
        if (btn && btn.classList) btn.classList.remove('is-lens-over');
    }
}

function syncNavGlassPill(activeId: string, animate = true): void {
    const inner = domEl('bottom-nav-inner');
    const pill = domEl('nav-glass-pill');
    if (!inner || !pill) return;
    const resolvedId: string = resolveMobileGlassTabId(activeId);
    const targetBtn = domEl(`mb-${resolvedId}`);
    if (!targetBtn) {
        navGlassActiveId = resolvedId;
        return;
    }

    const vpW: number = typeof window !== 'undefined' && typeof window.innerWidth === 'number' ? window.innerWidth : 0;
    let btnX = 0;
    let btnW = 0;
    if (
        navGlassRectCache &&
        navGlassRectCache[resolvedId] &&
        (vpW === 0 || navGlassRectCacheViewportW === vpW)
    ) {
        btnX = navGlassRectCache[resolvedId].x;
        btnW = navGlassRectCache[resolvedId].w;
    } else {
        const innerW: number = typeof inner.clientWidth === 'number' ? inner.clientWidth : 0;
        if (innerW <= 0) {
            navGlassActiveId = resolvedId;
            return;
        }
        const nextCache: Record<string, { x: number; w: number }> = {};
        for (let i = 0; i < MOBILE_NAV_TAB_ORDER.length; i++) {
            const id = MOBILE_NAV_TAB_ORDER[i];
            const b = domEl(`mb-${id}`);
            if (b && typeof b.offsetWidth === 'number' && b.offsetWidth > 0) {
                nextCache[id] = {
                    x: typeof b.offsetLeft === 'number' ? b.offsetLeft : 0,
                    w: b.offsetWidth
                };
            }
        }
        if (nextCache[resolvedId]) {
            navGlassRectCache = nextCache;
            navGlassRectCacheViewportW = vpW;
            btnX = nextCache[resolvedId].x;
            btnW = nextCache[resolvedId].w;
        } else {
            btnW = typeof targetBtn.offsetWidth === 'number' ? targetBtn.offsetWidth : 0;
            btnX = typeof targetBtn.offsetLeft === 'number' ? targetBtn.offsetLeft : 0;
        }
    }
    if (btnW <= 0) {
        navGlassActiveId = resolvedId;
        return;
    }

    const x: number = btnX;
    const w: number = btnW;
    const wasReady: boolean = Boolean(pill.classList && pill.classList.contains('is-ready'));
    const changed: boolean = wasReady && navGlassActiveId !== '' && navGlassActiveId !== resolvedId;
    if (wasReady && !changed && navGlassLastX === x && navGlassLastW === w) {
        return;
    }
    const prefersReduced: boolean =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (inner.classList) inner.classList.add('has-glass-pill');

    if (navGlassBurstTimer !== null) {
        clearTimeout(navGlassBurstTimer);
        navGlassBurstTimer = null;
    }
    if (navGlassSettleTimer !== null) {
        clearTimeout(navGlassSettleTimer);
        navGlassSettleTimer = null;
    }

    if (!wasReady || !animate || prefersReduced) {
        if (pill.classList) {
            pill.classList.add('is-instant');
            pill.classList.remove('is-gliding', 'is-scrubbing');
        }
        clearNavLensHover();
        setNavGlassStyle(pill, x, w, 1, 1);
        if (pill.classList) pill.classList.add('is-ready');
        if (!wasReady && typeof requestAnimationFrame === 'function') {
            requestAnimationFrame((): void => {
                if (pill.classList) pill.classList.remove('is-instant');
            });
        } else {
            if (!wasReady) void pill.offsetWidth;
            if (pill.classList) pill.classList.remove('is-instant');
        }
    } else if (changed) {
        const dist: number = Math.abs(x - navGlassLastX);
        const stretchX: number = Math.min(1.14, 1.05 + dist / 1100);
        const swellY: number = 1.13;
        if (pill.classList) {
            pill.classList.remove('is-scrubbing');
            pill.classList.add('is-gliding');
        }
        clearNavLensHover();
        if (targetBtn.classList) targetBtn.classList.add('is-lens-over');
        setNavGlassStyle(pill, x, w, stretchX, swellY);

        navGlassBurstTimer = setTimeout((): void => {
            setNavGlassScale(pill, 1.01, 1.04);
            navGlassBurstTimer = null;
        }, 150);

        navGlassSettleTimer = setTimeout((): void => {
            setNavGlassScale(pill, 1, 1);
            if (pill.classList) pill.classList.remove('is-gliding');
            clearNavLensHover();
            navGlassSettleTimer = null;
        }, 390);
    } else {
        setNavGlassStyle(pill, x, w, 1, 1);
        if (pill.classList) pill.classList.remove('is-gliding', 'is-scrubbing');
        clearNavLensHover();
    }

    navGlassActiveId = resolvedId;
    navGlassLastX = x;
    navGlassLastW = w;
}

function initNavGlassBar(): void {
    if (navGlassBound || typeof window === 'undefined') return;
    const inner = domEl('bottom-nav-inner');
    const pill = domEl('nav-glass-pill');
    if (!inner || !pill || typeof inner.addEventListener !== 'function') return;
    navGlassBound = true;

    let pointerId: number | null = null;
    let startX = 0;
    let prevX = 0;
    let prevTime = 0;
    let isScrubbing = false;
    let hoverTabId = '';
    let pillW = 72;
    let minX = 4;
    let maxX = 240;
    let innerContentLeft = 0;
    let tabSlots: { id: string; x: number; w: number; cx: number; btn: any }[] = [];

    const measureSlots = (): void => {
        if (typeof inner.getBoundingClientRect !== 'function') return;
        const ir = inner.getBoundingClientRect();
        if (!ir || ir.width <= 0) return;
        innerContentLeft = ir.left + (Number(inner.clientLeft) || 0);
        tabSlots = [];
        for (const id of MOBILE_NAV_TAB_ORDER) {
            const btn = domEl(`mb-${id}`);
            if (!btn) continue;
            const bw: number = typeof btn.offsetWidth === 'number' ? btn.offsetWidth : 0;
            const bx: number = typeof btn.offsetLeft === 'number' ? btn.offsetLeft : 0;
            if (bw <= 0) continue;
            tabSlots.push({
                id,
                x: bx,
                w: bw,
                cx: bx + bw / 2,
                btn
            });
        }
        if (tabSlots.length > 0) {
            pillW = tabSlots[0].w;
            minX = tabSlots[0].x;
            maxX = tabSlots[tabSlots.length - 1].x;
        }
    };

    const nearestSlot = (centerX: number): { id: string; x: number; w: number; cx: number; btn: any } | null => {
        if (!tabSlots.length) return null;
        let best = tabSlots[0];
        let bestDist = Math.abs(centerX - best.cx);
        for (let i = 1; i < tabSlots.length; i++) {
            const d = Math.abs(centerX - tabSlots[i].cx);
            if (d < bestDist) {
                bestDist = d;
                best = tabSlots[i];
            }
        }
        return best;
    };

    // Suppress trailing click event immediately after a liquid-glass finger scrub
    inner.addEventListener(
        'click',
        (ev: any): void => {
            if (Date.now() < navGlassSuppressClickUntil) {
                ev.preventDefault();
                ev.stopPropagation();
            }
        },
        true
    );

    inner.addEventListener('pointerdown', (ev: any): void => {
        if (typeof ev.button === 'number' && ev.button > 0) return;
        const btnTarget = ev.target && typeof ev.target.closest === 'function' ? ev.target.closest('.nav-btn') : null;
        if (!btnTarget) return;
        measureSlots();
        if (!tabSlots.length) return;
        pointerId = ev.pointerId;
        startX = ev.clientX;
        prevX = ev.clientX;
        prevTime = Date.now();
        isScrubbing = false;
        hoverTabId = '';
    });

    inner.addEventListener('pointermove', (ev: any): void => {
        if (pointerId === null || ev.pointerId !== pointerId) return;
        const dx: number = ev.clientX - startX;
        if (!isScrubbing) {
            if (Math.abs(dx) < 6) return;
            isScrubbing = true;
            if (navGlassBurstTimer !== null) {
                clearTimeout(navGlassBurstTimer);
                navGlassBurstTimer = null;
            }
            if (navGlassSettleTimer !== null) {
                clearTimeout(navGlassSettleTimer);
                navGlassSettleTimer = null;
            }
            try {
                if (typeof inner.setPointerCapture === 'function') inner.setPointerCapture(pointerId);
            } catch {
                // Ignore pointer capture rejection
            }
            if (pill.classList) {
                pill.classList.remove('is-gliding');
                pill.classList.add('is-scrubbing', 'is-ready');
            }
            if (inner.classList) inner.classList.add('has-glass-pill');
        }

        const now: number = Date.now();
        const dt: number = Math.max(4, now - prevTime);
        const vx: number = (ev.clientX - prevX) / dt;
        prevX = ev.clientX;
        prevTime = now;

        const rawLeft: number = ev.clientX - innerContentLeft - pillW / 2;
        let clampedX: number = rawLeft;
        if (rawLeft < minX) clampedX = minX - Math.min(6, (minX - rawLeft) * 0.25);
        else if (rawLeft > maxX) clampedX = maxX + Math.min(6, (rawLeft - maxX) * 0.25);

        const speed: number = Math.abs(vx);
        const sx: number = 1.04 + Math.min(0.12, speed * 0.10);
        const sy: number = 1.07 - Math.min(0.04, speed * 0.03);

        const slot = nearestSlot(clampedX + pillW / 2);
        const activeW: number = slot ? slot.w : pillW;
        setNavGlassStyle(pill, clampedX, activeW, sx, sy);
        navGlassLastX = clampedX;

        if (slot && slot.id !== hoverTabId) {
            const firstHover = hoverTabId === '';
            hoverTabId = slot.id;
            clearNavLensHover();
            if (slot.btn && slot.btn.classList) slot.btn.classList.add('is-lens-over');
            if (!firstHover) {
                try {
                    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
                        navigator.vibrate(5);
                    }
                } catch {
                    // Ignore vibration rejection
                }
            }
        }
    });

    const finishScrub = (ev: any, canceled: boolean): void => {
        if (pointerId === null || ev.pointerId !== pointerId) return;
        const wasScrubbing = isScrubbing;
        const targetId = hoverTabId;
        pointerId = null;
        isScrubbing = false;
        if (!wasScrubbing) return;

        navGlassSuppressClickUntil = Date.now() + 360;
        try {
            if (typeof inner.releasePointerCapture === 'function') inner.releasePointerCapture(ev.pointerId);
        } catch {
            // Ignore
        }
        if (pill.classList) pill.classList.remove('is-scrubbing');
        clearNavLensHover();

        const currentId = resolveMobileGlassTabId(appState.activeTab || 'nutrition');
        if (!canceled && targetId && targetId !== currentId) {
            switchTab(targetId);
        } else {
            syncNavGlassPill(currentId, true);
        }
    };

    inner.addEventListener('pointerup', (ev: any): void => finishScrub(ev, false));
    inner.addEventListener('pointercancel', (ev: any): void => finishScrub(ev, true));

    if (typeof ResizeObserver !== 'undefined') {
        try {
            const ro = new ResizeObserver((): void => {
                invalidateNavGlassRectCache();
                syncNavGlassPill(navGlassActiveId || appState.activeTab || 'nutrition', false);
            });
            ro.observe(inner);
        } catch {
            // Fallback to window resize
        }
    }
    if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame((): void => {
            syncNavGlassPill(appState.activeTab || 'nutrition', false);
        });
    }
}

const LG_SEG_SELECTOR = '.seg, .underline-tabs, .recipe-meal-pills, #log-meal-seg, #nutrition-jump-strip, #settings-section-bar';
const LG_BTN_SELECTOR =
    'button.btn, button.nav-fab, button.meal-plus, button.copy-day, button.water-btn, button.icon-btn, button.filter-chip, button.nutrition-jump-pill, button.chip, button.action, button.result-add, button.gap-food-cta, button.cf-calc-pill, button.recipe-weigh-btn, button.recipe-cta-log, button.more-tools-btn, .more-tools-grid button, #quick-add-list button, button.caf-preset-btn, button.scan-btn, button.topbar-streak, .meal-save, .meal-copy-today, button.entry-step, button.nut-collapse-head, button.prog-collapse-head, .portion-quick-chips button, .weight-nudge-chips button, .pace-preset-chips button, .lift-rep-chips button, .lift-cat-chips button, .exercise-cat-chips button, .exercise-min-chips button, .rating-grid button, .prog-hero-tiles .tile, .routine-shortcut-row, .ql-item, .ql-add, .log-search-open, .log-search-mic, .repeat-row';
const LG_BLOOM_SELECTOR = 'button.nav-fab, button.meal-plus, button.result-add, .ql-add, .log-water-quick .chip';

let lgControlsBound = false;
const lgSegState = new WeakMap<
    Element,
    {
        pill: HTMLElement;
        activeBtn: HTMLElement | null;
        lastX: number;
        lastY: number;
        lastW: number;
        lastH: number;
        burstTimer: ReturnType<typeof setTimeout> | null;
        settleTimer: ReturnType<typeof setTimeout> | null;
        boundScrub: boolean;
        suppressClickUntil: number;
    }
>();

function setLgSegPillStyle(
    pill: HTMLElement,
    x: number,
    y: number,
    w: number,
    h: number,
    sx = 1,
    sy = 1
): void {
    const st: any = pill.style;
    if (!st) return;
    (pill as any).__mfSegX = x;
    (pill as any).__mfSegY = y;
    st.width = `${w.toFixed(1)}px`;
    st.height = `${h.toFixed(1)}px`;
    st.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
}

function setLgSegPillScale(pill: HTMLElement, sx: number, sy: number): void {
    const st: any = pill.style;
    if (!st) return;
    const x: number = typeof (pill as any).__mfSegX === 'number' ? (pill as any).__mfSegX : 3;
    const y: number = typeof (pill as any).__mfSegY === 'number' ? (pill as any).__mfSegY : 3;
    st.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
}

function getLgSegButtons(container: Element): HTMLElement[] {
    const out: HTMLElement[] = [];
    const kids = (container as HTMLElement).children;
    if (!kids) return out;
    for (let i = 0; i < kids.length; i++) {
        const el = kids[i] as HTMLElement;
        if (el && el.tagName === 'BUTTON' && !el.classList.contains('hidden')) {
            out.push(el);
        }
    }
    return out;
}

function ensureLgSegEntry(container: HTMLElement): ReturnType<typeof lgSegState.get> {
    let entry = lgSegState.get(container);
    if (entry) return entry;
    if (typeof document === 'undefined' || typeof document.createElement !== 'function') return undefined;
    let pill = container.querySelector(':scope > .lg-seg-pill') as HTMLElement | null;
    if (!pill) {
        pill = document.createElement('span');
        pill.className = 'lg-seg-pill';
        pill.setAttribute('aria-hidden', 'true');
        container.insertBefore(pill, container.firstChild);
    }
    entry = {
        pill,
        activeBtn: null,
        lastX: 0,
        lastY: 0,
        lastW: 0,
        lastH: 0,
        burstTimer: null,
        settleTimer: null,
        boundScrub: false,
        suppressClickUntil: 0
    };
    lgSegState.set(container, entry);
    bindLgSegScrub(container, entry);
    return entry;
}

function bindLgSegScrub(
    container: HTMLElement,
    entry: NonNullable<ReturnType<typeof lgSegState.get>>
): void {
    if (entry.boundScrub || typeof container.addEventListener !== 'function') return;
    entry.boundScrub = true;

    let pointerId: number | null = null;
    let startX = 0;
    let prevX = 0;
    let prevTime = 0;
    let scrubbing = false;
    let hoverBtn: HTMLElement | null = null;
    let contentLeft = 0;
    let slots: { btn: HTMLElement; x: number; y: number; w: number; h: number; cx: number }[] = [];

    const measure = (): void => {
        if (typeof container.getBoundingClientRect !== 'function') return;
        const cr = container.getBoundingClientRect();
        if (!cr || cr.width <= 0) return;
        contentLeft = cr.left + (Number(container.clientLeft) || 0);
        slots = getLgSegButtons(container)
            .filter((b: HTMLElement): boolean => b.offsetWidth > 0 && b.offsetHeight > 0)
            .map((btn: HTMLElement) => ({
                btn,
                x: btn.offsetLeft,
                y: btn.offsetTop,
                w: btn.offsetWidth,
                h: btn.offsetHeight,
                cx: btn.offsetLeft + btn.offsetWidth / 2
            }));
    };

    const clearHover = (): void => {
        for (const b of getLgSegButtons(container)) {
            b.classList.remove('is-lg-seg-over');
        }
    };

    container.addEventListener(
        'click',
        (ev: Event): void => {
            if (Date.now() < entry.suppressClickUntil) {
                ev.preventDefault();
                ev.stopPropagation();
            }
        },
        true
    );

    container.addEventListener('pointerdown', (ev: PointerEvent): void => {
        if (ev.button > 0) return;
        const target = ev.target as HTMLElement | null;
        if (!target || typeof target.closest !== 'function' || !target.closest('button')) return;
        measure();
        if (slots.length < 2) return;
        pointerId = ev.pointerId;
        startX = ev.clientX;
        prevX = ev.clientX;
        prevTime = Date.now();
        scrubbing = false;
        hoverBtn = null;
    });

    container.addEventListener('pointermove', (ev: PointerEvent): void => {
        if (pointerId === null || ev.pointerId !== pointerId) return;
        const dx = ev.clientX - startX;
        if (!scrubbing) {
            if (Math.abs(dx) < 6) return;
            scrubbing = true;
            if (entry.burstTimer !== null) {
                clearTimeout(entry.burstTimer);
                entry.burstTimer = null;
            }
            if (entry.settleTimer !== null) {
                clearTimeout(entry.settleTimer);
                entry.settleTimer = null;
            }
            try {
                container.setPointerCapture?.(pointerId);
            } catch {
                // Ignore
            }
            container.classList.add('has-lg-seg');
            entry.pill.classList.remove('is-gliding');
            entry.pill.classList.add('is-scrubbing', 'is-ready');
        }

        const now = Date.now();
        const dt = Math.max(8, now - prevTime);
        const vx = (ev.clientX - prevX) / dt;
        prevX = ev.clientX;
        prevTime = now;

        const minSlot = slots[0];
        const maxSlot = slots[slots.length - 1];
        const refW = hoverBtn ? hoverBtn.offsetWidth || minSlot.w : minSlot.w;
        const rawX = ev.clientX - contentLeft - refW / 2;
        let clampedX = rawX;
        if (rawX < minSlot.x) clampedX = minSlot.x - Math.min(5, (minSlot.x - rawX) * 0.25);
        else if (rawX > maxSlot.x) clampedX = maxSlot.x + Math.min(5, (rawX - maxSlot.x) * 0.25);

        let best = slots[0];
        let bestDist = Math.abs(clampedX + refW / 2 - best.cx);
        for (let i = 1; i < slots.length; i++) {
            const d = Math.abs(clampedX + refW / 2 - slots[i].cx);
            if (d < bestDist) {
                bestDist = d;
                best = slots[i];
            }
        }

        const speed = Math.abs(vx);
        const sx = 1.03 + Math.min(0.11, speed * 0.09);
        const sy = 1.08 - Math.min(0.04, speed * 0.03);
        setLgSegPillStyle(entry.pill, clampedX, best.y, best.w, best.h, sx, sy);
        entry.lastX = clampedX;
        entry.lastY = best.y;

        if (best.btn !== hoverBtn) {
            hoverBtn = best.btn;
            clearHover();
            best.btn.classList.add('is-lg-seg-over');
        }
    });

    const finish = (ev: PointerEvent, canceled: boolean): void => {
        if (pointerId === null || ev.pointerId !== pointerId) return;
        const wasScrubbing = scrubbing;
        const chosen = hoverBtn;
        pointerId = null;
        scrubbing = false;
        hoverBtn = null;
        if (!wasScrubbing) return;

        entry.suppressClickUntil = Date.now() + 340;
        try {
            container.releasePointerCapture?.(ev.pointerId);
        } catch {
            // Ignore
        }
        entry.pill.classList.remove('is-scrubbing');
        clearHover();

        if (!canceled && chosen && !chosen.classList.contains('is-active')) {
            entry.suppressClickUntil = 0;
            chosen.click();
        } else {
            syncLiquidGlassSeg(container, true);
        }
    };

    container.addEventListener('pointerup', (ev: PointerEvent): void => finish(ev, false));
    container.addEventListener('pointercancel', (ev: PointerEvent): void => finish(ev, true));
}

interface LgSegPendingUpdate {
    container: HTMLElement;
    entry: NonNullable<ReturnType<typeof ensureLgSegEntry>>;
    activeBtn: HTMLElement | null;
    x: number;
    y: number;
    w: number;
    h: number;
}

function applyLgSegUpdate(
    upd: LgSegPendingUpdate,
    animate: boolean,
    prefersReduced: boolean,
    instantPillsToRelease: HTMLElement[]
): void {
    const { container, entry, activeBtn, x, y, w, h } = upd;
    if (!activeBtn || w <= 0 || h <= 0) {
        entry.pill.classList.remove('is-ready');
        container.classList.remove('has-lg-seg');
        return;
    }

    const wasReady = entry.pill.classList.contains('is-ready');
    const changed = wasReady && entry.activeBtn !== null && entry.activeBtn !== activeBtn;
    if (
        wasReady &&
        !changed &&
        entry.activeBtn === activeBtn &&
        entry.lastX === x &&
        entry.lastY === y &&
        entry.lastW === w &&
        entry.lastH === h
    ) {
        return;
    }

    container.classList.add('has-lg-seg');

    if (entry.burstTimer !== null) {
        clearTimeout(entry.burstTimer);
        entry.burstTimer = null;
    }
    if (entry.settleTimer !== null) {
        clearTimeout(entry.settleTimer);
        entry.settleTimer = null;
    }

    if (!wasReady || !animate || prefersReduced) {
        entry.pill.classList.add('is-instant');
        entry.pill.classList.remove('is-gliding', 'is-scrubbing');
        setLgSegPillStyle(entry.pill, x, y, w, h, 1, 1);
        entry.pill.classList.add('is-ready');
        if (!wasReady) {
            instantPillsToRelease.push(entry.pill);
        } else {
            entry.pill.classList.remove('is-instant');
        }
    } else if (changed) {
        const dist = Math.abs(x - entry.lastX);
        const sx = Math.min(1.13, 1.04 + dist / 1100);
        entry.pill.classList.remove('is-scrubbing');
        entry.pill.classList.add('is-gliding');
        setLgSegPillStyle(entry.pill, x, y, w, h, sx, 1.07);

        entry.burstTimer = setTimeout((): void => {
            setLgSegPillScale(entry.pill, 1.01, 1.04);
            entry.burstTimer = null;
        }, 130);

        entry.settleTimer = setTimeout((): void => {
            setLgSegPillScale(entry.pill, 1, 1);
            entry.pill.classList.remove('is-gliding');
            entry.settleTimer = null;
        }, 340);
    } else {
        setLgSegPillStyle(entry.pill, x, y, w, h, 1, 1);
    }

    entry.activeBtn = activeBtn;
    entry.lastX = x;
    entry.lastY = y;
    entry.lastW = w;
    entry.lastH = h;
}

function syncSegListBatched(containers: HTMLElement[], animate = false): void {
    if (!containers.length) return;
    const prefersReduced =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Phase 1 (READ ONLY): measure all visible segmented containers in one single layout pass
    const updates: LgSegPendingUpdate[] = [];
    for (let i = 0; i < containers.length; i++) {
        const container = containers[i];
        if (!container || container.clientWidth <= 0) continue;
        const buttons = getLgSegButtons(container);
        if (buttons.length < 2) continue;
        const activeBtn = buttons.find((b: HTMLElement): boolean => b.classList.contains('is-active')) || null;
        const entry = ensureLgSegEntry(container);
        if (!entry) continue;
        updates.push({
            container,
            entry,
            activeBtn,
            x: activeBtn ? activeBtn.offsetLeft : 0,
            y: activeBtn ? activeBtn.offsetTop : 0,
            w: activeBtn ? activeBtn.offsetWidth : 0,
            h: activeBtn ? activeBtn.offsetHeight : 0
        });
    }

    // Phase 2 (WRITE ONLY): mutate CSS transforms & classes without interleaving layout reads
    const instantPillsToRelease: HTMLElement[] = [];
    for (let i = 0; i < updates.length; i++) {
        applyLgSegUpdate(updates[i], animate, prefersReduced, instantPillsToRelease);
    }
    if (instantPillsToRelease.length > 0) {
        if (typeof requestAnimationFrame === 'function') {
            requestAnimationFrame((): void => {
                for (let i = 0; i < instantPillsToRelease.length; i++) {
                    instantPillsToRelease[i].classList.remove('is-instant');
                }
            });
        } else {
            for (let i = 0; i < instantPillsToRelease.length; i++) {
                void instantPillsToRelease[i].offsetWidth;
                instantPillsToRelease[i].classList.remove('is-instant');
            }
        }
    }
}

function syncLiquidGlassSeg(container: HTMLElement, animate = true): void {
    if (!container) return;
    syncSegListBatched([container], animate);
}

function syncSegsInContainer(scope: Element | null, animate = false): void {
    if (!scope || typeof scope.querySelectorAll !== 'function') return;
    const list: HTMLElement[] = [];
    if (typeof (scope as HTMLElement).matches === 'function' && (scope as HTMLElement).matches(LG_SEG_SELECTOR)) {
        list.push(scope as HTMLElement);
    }
    const nodes = scope.querySelectorAll(LG_SEG_SELECTOR);
    for (let i = 0; i < nodes.length; i++) {
        list.push(nodes[i] as HTMLElement);
    }
    syncSegListBatched(list, animate);
}

function syncAllLiquidGlassSegs(animate = false): void {
    if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function') return;
    const nodes = document.querySelectorAll(LG_SEG_SELECTOR);
    const list: HTMLElement[] = [];
    for (let i = 0; i < nodes.length; i++) {
        list.push(nodes[i] as HTMLElement);
    }
    syncSegListBatched(list, animate);
}

function initLiquidGlassControls(): void {
    if (lgControlsBound || typeof document === 'undefined') return;
    const root = domEl('mf-root') || document.body;
    if (!root || typeof root.addEventListener !== 'function') return;
    lgControlsBound = true;

    // 1. Delegated pointer-tracking Liquid Glass specular illumination & elastic bloom on ALL buttons
    //    Zero forced synchronous layout: caches rect on pointerdown, cancels immediately on touch scroll,
    //    and coalesces pointermove/bloom via rAF.
    let pressedBtn: HTMLElement | null = null;
    let pressedRect: DOMRect | null = null;
    let pressStartX = 0;
    let pressStartY = 0;
    let pressIsTouch = false;
    let pendingMoveX = 0;
    let pendingMoveY = 0;
    let moveRafPending = false;
    const bloomTimers = new WeakMap<HTMLElement, ReturnType<typeof setTimeout>>();

    const triggerLiquidBloom = (el: HTMLElement): void => {
        if (!el || !el.classList) return;
        const prev = bloomTimers.get(el);
        if (prev) clearTimeout(prev);
        el.classList.remove('is-lg-bloom');
        const applyBloom = (): void => {
            el.classList.add('is-lg-bloom');
            const timer = setTimeout((): void => {
                el.classList.remove('is-lg-bloom');
                bloomTimers.delete(el);
            }, 480);
            bloomTimers.set(el, timer);
        };
        if (typeof requestAnimationFrame === 'function') {
            requestAnimationFrame(applyBloom);
        } else {
            applyBloom();
        }
    };

    const applyTouchOrigin = (btn: HTMLElement, rect: DOMRect | null, clientX: number, clientY: number): void => {
        if (!rect || rect.width <= 0 || rect.height <= 0) return;
        const px = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
        const py = Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100));
        btn.style.setProperty('--lg-px', `${px.toFixed(1)}%`);
        btn.style.setProperty('--lg-py', `${py.toFixed(1)}%`);
    };

    root.addEventListener(
        'pointerdown',
        (ev: Event): void => {
            const pe = ev as PointerEvent;
            if (typeof pe.button === 'number' && pe.button > 0) return;
            const target = pe.target as HTMLElement | null;
            const btn = target && typeof target.closest === 'function' ? (target.closest(LG_BTN_SELECTOR) as HTMLElement | null) : null;
            if (!btn || (btn as HTMLButtonElement).disabled) return;
            if (pressedBtn && pressedBtn !== btn) pressedBtn.classList.remove('is-lg-pressing');
            pressedBtn = btn;
            pressStartX = pe.clientX;
            pressStartY = pe.clientY;
            pressIsTouch = pe.pointerType === 'touch';
            pressedRect = typeof btn.getBoundingClientRect === 'function' ? btn.getBoundingClientRect() : null;
            applyTouchOrigin(btn, pressedRect, pe.clientX, pe.clientY);
            btn.classList.add('is-lg-pressing');
            if (btn.classList.contains('nav-fab') && typeof triggerHaptic === 'function') {
                triggerHaptic('light');
            }
        },
        { passive: true }
    );

    root.addEventListener(
        'pointermove',
        (ev: Event): void => {
            if (!pressedBtn || !pressedRect) return;
            const pe = ev as PointerEvent;
            if (
                pressIsTouch &&
                (Math.abs(pe.clientY - pressStartY) > 7 || Math.abs(pe.clientX - pressStartX) > 7)
            ) {
                pressedBtn.classList.remove('is-lg-pressing');
                pressedBtn = null;
                pressedRect = null;
                return;
            }
            pendingMoveX = pe.clientX;
            pendingMoveY = pe.clientY;
            if (moveRafPending) return;
            moveRafPending = true;
            const flushMove = (): void => {
                moveRafPending = false;
                if (pressedBtn && pressedRect) {
                    applyTouchOrigin(pressedBtn, pressedRect, pendingMoveX, pendingMoveY);
                }
            };
            if (typeof requestAnimationFrame === 'function') {
                requestAnimationFrame(flushMove);
            } else {
                flushMove();
            }
        },
        { passive: true }
    );

    const releasePressed = (): void => {
        if (!pressedBtn) return;
        const el = pressedBtn;
        pressedBtn = null;
        pressedRect = null;
        setTimeout((): void => {
            el.classList.remove('is-lg-pressing');
        }, 120);
    };
    root.addEventListener('pointerup', releasePressed, { passive: true });
    root.addEventListener('pointercancel', releasePressed, { passive: true });

    root.addEventListener(
        'click',
        (ev: Event): void => {
            const target = ev.target as HTMLElement | null;
            const bloomBtn =
                target && typeof target.closest === 'function' ? (target.closest(LG_BLOOM_SELECTOR) as HTMLElement | null) : null;
            if (!bloomBtn || (bloomBtn as HTMLButtonElement).disabled) return;
            triggerLiquidBloom(bloomBtn);
        },
        { passive: true }
    );

    // 2. Auto-sync sliding Liquid Glass pills across segmented switchers (tightly scoped to avoid scroll-time DOM churn)
    let rafPending = false;
    const dirtySegs = new Set<HTMLElement>();
    const dirtyScopes = new Set<Element>();
    let fullResyncNeeded = false;

    const flushSegSync = (): void => {
        rafPending = false;
        if (fullResyncNeeded) {
            fullResyncNeeded = false;
            dirtySegs.clear();
            dirtyScopes.clear();
            syncAllLiquidGlassSegs(false);
            return;
        }
        if (dirtyScopes.size > 0) {
            dirtyScopes.forEach((scope: Element): void => {
                syncSegsInContainer(scope, false);
            });
            dirtyScopes.clear();
        }
        dirtySegs.forEach((seg: HTMLElement): void => {
            syncLiquidGlassSeg(seg, true);
        });
        dirtySegs.clear();
    };

    const scheduleSegSync = (seg: HTMLElement | null, full = false, scope: Element | null = null): void => {
        if (full) fullResyncNeeded = true;
        else if (scope) dirtyScopes.add(scope);
        else if (seg) dirtySegs.add(seg);
        if (rafPending) return;
        rafPending = true;
        if (typeof requestAnimationFrame === 'function') {
            requestAnimationFrame(flushSegSync);
        } else {
            flushSegSync();
        }
    };

    if (typeof MutationObserver !== 'undefined') {
        try {
            let wasLogOpen = false;
            const mo = new MutationObserver((mutations: MutationRecord[]): void => {
                for (let i = 0; i < mutations.length; i++) {
                    const target = mutations[i].target as HTMLElement | null;
                    if (!target || !target.classList) continue;
                    const cl = target.classList;
                    // Fast-path skip high-frequency scroll/press/pill class flips
                    if (cl.contains('topbar') || cl.contains('nav-glass-pill') || cl.contains('lg-seg-pill')) {
                        continue;
                    }
                    if (target.id === 'modal-log') {
                        const isOpen = !cl.contains('hidden');
                        const navFab = document.getElementById('mb-log');
                        if (navFab) {
                            navFab.classList.toggle('is-log-open', isOpen);
                            if (wasLogOpen && !isOpen) {
                                triggerLiquidBloom(navFab);
                            }
                        }
                        wasLogOpen = isOpen;
                    }
                    if (
                        cl.contains('overlay') ||
                        cl.contains('screen') ||
                        cl.contains('tab-panel') ||
                        cl.contains('more-tools-panel')
                    ) {
                        if (!cl.contains('hidden')) {
                            scheduleSegSync(null, false, target);
                        }
                        continue;
                    }
                    if (target.tagName === 'BUTTON' && cl.contains('is-active')) {
                        const seg =
                            typeof target.closest === 'function'
                                ? (target.closest(LG_SEG_SELECTOR) as HTMLElement | null)
                                : null;
                        if (seg && target !== seg) {
                            scheduleSegSync(seg, false);
                        }
                    }
                }
            });
            mo.observe(root, { attributes: true, subtree: true, attributeFilter: ['class'] });
        } catch {
            // Ignore in constrained DOMs
        }
    }

    scheduleSegSync(null, true);
}

function syncNavButtons(activeId: string): void {
    const navIds: readonly string[] = ['nutrition', 'diary', 'dashboard', 'progress', 'settings'];
    for (const id of navIds) {
        const active: boolean = id === activeId;
        for (const prefix of ['mb-', 'rail-']) {
            const btn = domEl(`${prefix}${id}`);
            if (!btn) continue;
            btn.classList.toggle('is-active', active);
            if (active) {
                if (typeof btn.setAttribute === 'function') btn.setAttribute('aria-current', 'page');
            } else if (typeof btn.removeAttribute === 'function') {
                btn.removeAttribute('aria-current');
            }
        }
    }
    syncNavGlassPill(activeId, true);
}

function syncProgressSubTabControls(sub: string): void {
    const validSub: string = ['weight', 'strength', 'calories'].includes(sub) ? sub : 'weight';
    for (const key of ['weight', 'strength', 'calories']) {
        const active: boolean = key === validSub;
        const btn = domEl(`sub-tab-${key}-btn`);
        const panel = domEl(`sub-panel-${key}`);
        if (btn) {
            btn.classList.toggle('is-active', active);
            if (typeof btn.setAttribute === 'function') {
                btn.setAttribute('aria-selected', String(active));
            }
        }
        if (panel) panel.classList.toggle('hidden', !active);
    }
}

let pendingTabSaveTimer: ReturnType<typeof setTimeout> | null = null;
let tabSaveUnloadBound = false;

function scheduleTabStateSave(): void {
    if (typeof window === 'undefined' || typeof requestAnimationFrame !== 'function' || typeof setTimeout !== 'function') {
        saveStateToLocalStorage();
        return;
    }
    if (!tabSaveUnloadBound && typeof window.addEventListener === 'function') {
        tabSaveUnloadBound = true;
        const flushNow = (): void => {
            if (pendingTabSaveTimer !== null) {
                clearTimeout(pendingTabSaveTimer);
                pendingTabSaveTimer = null;
                saveStateToLocalStorage();
            }
        };
        window.addEventListener('pagehide', flushNow, { passive: true });
        if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
            document.addEventListener('visibilitychange', (): void => {
                if (document.hidden) flushNow();
            });
        }
    }
    if (pendingTabSaveTimer !== null) {
        clearTimeout(pendingTabSaveTimer);
    }
    pendingTabSaveTimer = setTimeout((): void => {
        pendingTabSaveTimer = null;
        saveStateToLocalStorage();
    }, 180);
}

function switchTab(tabId: string): void {
    if (typeof hideInteractiveChartTooltip === 'function') {
        hideInteractiveChartTooltip();
    }
    if (tabId === 'settings') {
        openSettingsModal();
        return;
    }

    const validTabs: readonly string[] = ['nutrition', 'diary', 'dashboard', 'progress'];
    const resolvedTab: string = validTabs.includes(tabId) ? tabId : 'nutrition';
    const visiblePanelId: string = resolvedTab === 'diary' ? 'nutrition' : resolvedTab;
    const isDiaryMode: boolean = resolvedTab === 'diary';

    // Reset workspace scroll position without forcing a synchronous layout inside switchTab
    const resetWorkspaceScroll = (): void => {
        if (typeof window !== 'undefined') (window as any).__mfWsScrollY = 0;
        if (typeof document !== 'undefined' && typeof document.querySelector === 'function') {
            const ws = document.querySelector('.app-workspace') as HTMLElement | null;
            if (ws) {
                if (ws.scrollTop > 0) ws.scrollTop = 0;
                if (ws.scrollLeft > 0) ws.scrollLeft = 0;
            }
        }
        if (typeof window !== 'undefined' && typeof window.scrollTo === 'function' && (window.scrollY || 0) > 0) {
            window.scrollTo(0, 0);
        }
    };
    if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(resetWorkspaceScroll);
    } else {
        resetWorkspaceScroll();
    }

    // If Settings was open as an overlay/panel and user clicks another destination, close it cleanly
    const settingsEl = domEl('modal-settings');
    if (
        isOverlayOpen('modal-settings') ||
        (settingsEl && !settingsEl.classList.contains('hidden'))
    ) {
        // v3.75.0: keep Profile edits when leaving through the dock (auto-save + Undo)
        commitSettingsOnLeave();
        hideOverlay('modal-settings');
    }

    appState.activeTab = resolvedTab;
    // Start 120Hz GPU-composited Liquid Glass bottom pill glide on Frame 0 before tab DOM writes
    syncNavButtons(resolvedTab);

    for (const id of ['nutrition', 'dashboard', 'progress']) {
        const panel = domEl(`tab-content-${id}`);
        if (panel) panel.classList.toggle('hidden', id !== visiblePanelId);
    }

    const nutritionPanel = domEl('tab-content-nutrition');
    if (nutritionPanel) nutritionPanel.classList.toggle('is-diary-mode', isDiaryMode);
    const diaryBanner = domEl('diary-mode-banner');
    if (diaryBanner) diaryBanner.classList.toggle('hidden', !isDiaryMode);

    const isTodayTab: boolean = resolvedTab === 'nutrition' || resolvedTab === 'diary';
    if (typeof document !== 'undefined' && document.body && document.body.dataset) {
        if (document.body.dataset.activeTab !== visiblePanelId) {
            document.body.dataset.activeTab = visiblePanelId;
        }
    }

    const dateBar = domEl('date-bar');
    if (dateBar) dateBar.classList.toggle('hidden', !isTodayTab);
    const topbarStrip = domEl('topbar-strip');
    if (topbarStrip) topbarStrip.classList.toggle('hidden', !isTodayTab);

    const topbarActions = domEl('topbar-actions');
    if (topbarActions) {
        topbarActions.classList.toggle('hidden', !isTodayTab);
    }
    if (typeof document !== 'undefined' && typeof document.querySelector === 'function') {
        document.querySelector('.topbar')?.classList?.remove('is-scrolled');
    }

    // Render only the active tab + renderDateNavigator() ONCE
    if (resolvedTab === 'nutrition' || resolvedTab === 'diary') {
        renderAll();
    } else if (resolvedTab === 'dashboard') {
        renderDateNavigator();
        renderDashboardTab();
    } else if (resolvedTab === 'progress') {
        renderDateNavigator();
        const sub: string = appState.progressSubTab || 'weight';
        syncProgressSubTabControls(sub);
        calculateStrengthStats();
        renderProgressTab();
        if (sub === 'strength' && typeof renderStrengthSubTab === 'function') {
            renderStrengthSubTab();
        } else if (sub === 'calories' && typeof renderCalorieTrends === 'function') {
            renderCalorieTrends();
        }
    }

    scheduleTabStateSave();
}

// ============================================================================
// Settings View / Modal (`#modal-settings`), API Keys & Height/Weight Units
// ============================================================================

let settingsLastHeightUnit: 'cm' | 'ft' | null = null;

function syncThemeOptionAttributes(): void {
    const chosen: ThemePreference = getThemePreference();
    const modes: readonly ThemePreference[] = ['system', 'light', 'dark'];
    for (const mode of modes) {
        const active: boolean = mode === chosen;
        for (const id of [`theme-btn-${mode}`, `theme-opt-${mode}`]) {
            const btn = domEl(id);
            if (!btn) continue;
            if (typeof btn.setAttribute === 'function') {
                btn.setAttribute('data-theme-option', mode);
                btn.setAttribute('aria-pressed', String(active));
            }
            btn.classList.toggle('is-active', active);
        }
    }
}

function syncAiFeatureVisibility(): boolean {
    const active: boolean = Boolean(typeof getGeminiKey === 'function' && getGeminiKey());
    if (typeof document !== 'undefined' && document.documentElement?.classList) {
        document.documentElement.classList.toggle('has-ai-key', active);
    }
    const descSub = domEl('describe-subtitle');
    if (descSub) {
        descSub.innerText = active
            ? 'Foods are matched on this device. Tap Gemini AI to send the description to Google for an estimate.'
            : 'Include the portion of each food. Separate foods with commas.';
    }
    return active;
}

function cleanPastedApiKey(raw: unknown): string {
    let val: string = String(raw || '').trim();
    val = val.replace(/^export\s+/i, '');
    val = val.replace(/^(?:GEMINI|GOOGLE|USDA)?_?API_?KEY\s*[:=]\s*/i, '');
    val = val.replace(/^["'`]+|["'`;,\s]+$/g, '');
    return val.trim();
}

function maskApiKey(key: string): string {
    const clean: string = String(key || '').trim();
    if (!clean) return '';
    if (clean.length >= 10) return `${clean.slice(0, 4)}••••${clean.slice(-4)}`;
    return `••••${clean.slice(-2)}`;
}

function toggleGeminiKeyVisibility(forceShow?: boolean): void {
    const input: any = domEl('settings-gemini-key');
    const btn: any = domEl('gemini-eye-btn');
    if (!input) return;
    const isCurrentlyText: boolean = String(input.type || input.getAttribute?.('type') || 'password') === 'text';
    const nextShow: boolean = typeof forceShow === 'boolean' ? forceShow : !isCurrentlyText;
    const nextType: string = nextShow ? 'text' : 'password';
    input.type = nextType;
    if (typeof input.setAttribute === 'function') input.setAttribute('type', nextType);
    if (btn) {
        btn.innerHTML = svgIcon(nextShow ? 'eye-slash' : 'eye');
        if (typeof btn.setAttribute === 'function') {
            btn.setAttribute('aria-label', nextShow ? 'Hide API key' : 'Show API key');
            btn.setAttribute('aria-pressed', nextShow ? 'true' : 'false');
        }
    }
}

async function pasteGeminiKeyFromClipboard(): Promise<void> {
    const input: any = domEl('settings-gemini-key');
    if (!input) return;
    try {
        if (typeof navigator === 'undefined' || !navigator.clipboard || typeof navigator.clipboard.readText !== 'function') {
            if (typeof input.focus === 'function') input.focus();
            showToast('Long-press the box to paste your key.');
            return;
        }
        const clip: string = await navigator.clipboard.readText();
        const cleaned: string = cleanPastedApiKey(clip);
        if (!cleaned) {
            if (typeof input.focus === 'function') input.focus();
            showToast('Clipboard is empty — copy your key from Google AI Studio first.', true);
            return;
        }
        input.value = cleaned;
        if (typeof input.focus === 'function') input.focus();
        showToast('Key pasted — tap Save key to enable AI.');
    } catch (_e) {
        if (typeof input.focus === 'function') input.focus();
        showToast('Long-press the box to paste your key.');
    }
}

function toggleGeminiKeyEditor(forceOpen?: boolean): void {
    const form: any = domEl('gemini-key-form');
    if (!form) return;
    const shouldOpen: boolean =
        typeof forceOpen === 'boolean' ? forceOpen : form.classList.contains('hidden');
    form.classList.toggle('hidden', !shouldOpen);
    const editBtn: any = domEl('gemini-edit-btn');
    if (editBtn && typeof editBtn.setAttribute === 'function') {
        editBtn.setAttribute('aria-expanded', shouldOpen ? 'true' : 'false');
    }
    if (shouldOpen) {
        toggleGeminiKeyVisibility(false);
        const input: any = domEl('settings-gemini-key');
        if (input && typeof input.focus === 'function') input.focus();
    }
}

function refreshGeminiStatus(): void {
    const badge = domEl('gemini-status-badge');
    const savedOnDevice: string = String(safeStorageGet(GEMINI_KEY_STORAGE) || '').trim();
    const fromDevice: boolean = Boolean(savedOnDevice);
    const active: boolean = syncAiFeatureVisibility();
    const effectiveKey: string = getGeminiKey();
    if (badge) {
        badge.innerText = active
            ? fromDevice
                ? 'Key saved'
                : 'Config key'
            : 'Not set up';
        badge.className = `status-pill ${active ? 'on' : 'off'} shrink-0`;
    }

    const guide = domEl('gemini-setup-guide');
    if (guide) guide.classList.toggle('hidden', active);

    const activeCard = domEl('gemini-active-card');
    if (activeCard) activeCard.classList.toggle('hidden', !active);

    const maskedEl = domEl('gemini-key-masked');
    if (maskedEl) maskedEl.innerText = active ? maskApiKey(effectiveKey) : '';

    const modelPill = domEl('gemini-active-model-pill');
    if (modelPill) {
        const modelName: string =
            typeof getActiveGeminiModel === 'function'
                ? getActiveGeminiModel()
                : 'gemini-flash-lite-latest';
        modelPill.innerText = `Auto · ${modelName}`;
    }

    const form = domEl('gemini-key-form');
    if (form) form.classList.toggle('hidden', active);

    const actions = domEl('gemini-key-actions');
    if (actions) actions.classList.toggle('hidden', !active);

    const removeGeminiBtn = domEl('gemini-remove-btn');
    if (removeGeminiBtn) removeGeminiBtn.classList.toggle('hidden', !fromDevice);

    const usda = domEl('usda-status-badge');
    const usdaKey: string = getUsdaKey();
    if (usda) {
        usda.innerText = usdaKey ? 'Built-in + key' : 'No key needed';
        usda.className = 'status-pill on';
    }

    const usdaOnDevice: boolean = Boolean(safeStorageGet(USDA_KEY_STORAGE));
    const removeBtn = domEl('usda-remove-btn');
    if (removeBtn) removeBtn.classList.toggle('hidden', !usdaOnDevice);
}

function saveGeminiKeyFromSettings(): void {
    const input = domEl('settings-gemini-key');
    const key: string = cleanPastedApiKey(input?.value || '');
    if (!key) {
        showToast('Paste your Gemini API key first.', true);
        return;
    }
    const res = safeStorageSet(GEMINI_KEY_STORAGE, key);
    if (!res.ok) {
        showToast('This browser blocked saving the key.', true);
        return;
    }
    if (input) input.value = '';
    toggleGeminiKeyVisibility(false);
    resetGeminiModelSelection();
    refreshGeminiStatus();
    showToast(
        res.sandboxed
            ? 'Gemini key saved for this preview session.'
            : 'Gemini key saved. Tap Test to check the connection.'
    );
}

function saveUsdaKeyFromSettings(): void {
    const input = domEl('settings-usda-key');
    const key: string = cleanPastedApiKey(input?.value || '');
    if (!key) {
        showToast('Paste your USDA API key first.', true);
        return;
    }
    const res = safeStorageSet(USDA_KEY_STORAGE, key);
    if (!res.ok) {
        showToast('This browser blocked saving the key.', true);
        return;
    }
    if (input) input.value = '';
    refreshGeminiStatus();
    showToast(res.sandboxed ? 'USDA key saved for this preview session.' : 'USDA key saved on this device.');
}

function removeUsdaKey(): void {
    safeStorageRemove(USDA_KEY_STORAGE);
    refreshGeminiStatus();
    showToast('USDA key removed from this device.');
}

function removeGeminiKey(): void {
    safeStorageRemove(GEMINI_KEY_STORAGE);
    toggleGeminiKeyVisibility(false);
    resetGeminiModelSelection();
    refreshGeminiStatus();
    showToast(
        CONFIG.geminiApiKey
            ? 'Device key removed (config.js key still applies).'
            : 'Gemini key removed. AI features are now hidden.'
    );
}

async function testGeminiKey(): Promise<void> {
    if (!requireGemini()) return;
    const btn = domEl('gemini-test-btn');
    const original: string = btn ? String(btn.innerHTML || '') : '';
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = `${svgIcon('circle-notch spin')}<span>Testing…</span>`;
    }
    try {
        await callGemini([{ text: 'Reply with the JSON object {"ok": true}.' }], {
            timeoutMs: 20000
        });
        refreshGeminiStatus();
        showToast(`Gemini is working (${getActiveGeminiModel()}).`);
    } catch (e: unknown) {
        const msg = e instanceof Error && e.message ? e.message : 'Gemini test failed.';
        showToast(msg, true);
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = original;
        }
    }
}

function readNumber(
    id: string,
    fallback: number,
    {
        min = -Infinity,
        max = Infinity,
        integer = false
    }: { min?: number; max?: number; integer?: boolean } = {}
): number {
    const node = domEl(id);
    const raw: number = node ? parseFloat(String(node.value)) : NaN;
    if (!Number.isFinite(raw)) return fallback;
    const clamped: number = Math.min(max, Math.max(min, raw));
    return integer ? Math.round(clamped) : clamped;
}

function settingsWeightUnit(): WeightUnit {
    return domEl('settings-weight-unit')?.value === 'kg' ? 'kg' : 'lbs';
}

function showProfileWeight(weightLbs: number, unit: WeightUnit = settingsWeightUnit()): void {
    const input = domEl('settings-profile-weight');
    const label = domEl('settings-profile-weight-label');
    if (label) label.innerText = `Weight ${unit}`;
    const suffix = domEl('settings-profile-weight-unit-suffix');
    if (suffix) suffix.innerText = unit;
    if (typeof syncUnitPill === 'function') syncUnitPill('settings-weight-unit-pill', unit);
    if (input) {
        input.value =
            unit === 'kg'
                ? Math.round((weightLbs / LB_PER_KG) * 10) / 10
                : Math.round(weightLbs * 10) / 10;
        input.min = unit === 'kg' ? 27 : 60;
        input.max = unit === 'kg' ? 320 : 700;
    }
}

function readProfileWeightLbs(fallbackLbs: number): number {
    const kg: boolean = settingsWeightUnit() === 'kg';
    const value: number = readNumber(
        'settings-profile-weight',
        NaN,
        kg ? { min: 27, max: 320 } : { min: 60, max: 700 }
    );
    if (!Number.isFinite(value)) return fallbackLbs;
    return kg ? Math.round(value * LB_PER_KG * 10) / 10 : value;
}

function activeSettingsHeightUnit(): 'cm' | 'ft' {
    return settingsLastHeightUnit === 'cm' || settingsLastHeightUnit === 'ft'
        ? settingsLastHeightUnit
        : settingsWeightUnit() === 'kg'
          ? 'cm'
          : 'ft';
}

function syncSettingsHeightUI(unitOrHeight: WeightUnit | 'cm' | 'ft'): void {
    const hUnit: 'cm' | 'ft' = unitOrHeight === 'kg' || unitOrHeight === 'cm' ? 'cm' : 'ft';
    const isMetric: boolean = hUnit === 'cm';
    const metricWrap = domEl('settings-height-metric-wrap');
    const usWrap = domEl('settings-height-us-wrap');
    const cmInput = domEl('settings-profile-height-cm');
    const ftInput = domEl('settings-profile-height-ft');
    const inInput = domEl('settings-profile-height-in');

    if (settingsLastHeightUnit !== null && settingsLastHeightUnit !== hUnit) {
        if (isMetric) {
            const ft: number = ftInput ? parseFloat(String(ftInput.value)) : NaN;
            const inches: number = inInput ? parseFloat(String(inInput.value)) || 0 : 0;
            if (Number.isFinite(ft) && ft > 0 && cmInput) {
                cmInput.value = Math.round(ftInToCm(ft, inches));
            }
        } else {
            const cm: number = cmInput ? parseFloat(String(cmInput.value)) : NaN;
            if (Number.isFinite(cm) && cm > 0) {
                const conv = cmToFtIn(cm);
                if (ftInput) ftInput.value = conv.ft;
                if (inInput) inInput.value = conv.inches;
            }
        }
    }
    settingsLastHeightUnit = hUnit;

    if (metricWrap) metricWrap.classList.toggle('hidden', !isMetric);
    if (usWrap) usWrap.classList.toggle('hidden', isMetric);
    if (typeof syncUnitPill === 'function') syncUnitPill('settings-height-unit-pill', hUnit);
}

function setSettingsHeightUnit(nextUnit: 'cm' | 'ft'): void {
    const hUnit: 'cm' | 'ft' = nextUnit === 'cm' ? 'cm' : 'ft';
    syncSettingsHeightUI(hUnit);
}

function setSettingsWeightUnit(nextUnit: WeightUnit): void {
    const unit: WeightUnit = nextUnit === 'kg' ? 'kg' : 'lbs';
    const sel = domEl('settings-weight-unit');
    if (sel) sel.value = unit;
    const input = domEl('settings-profile-weight');
    const labelText: string = String(domEl('settings-profile-weight-label')?.innerText || '');
    const wasKg: boolean = /kg/i.test(labelText);
    const value: number = input ? parseFloat(String(input.value)) : NaN;
    const lbs: number = Number.isFinite(value)
        ? wasKg
            ? value * LB_PER_KG
            : value
        : appState.bodyProfile.weight || 165;
    showProfileWeight(lbs, unit);
    refreshDailyTargetsPreview();
}

function onSettingsWeightUnitChange(): void {
    const unit: WeightUnit = settingsWeightUnit();
    setSettingsWeightUnit(unit);
    syncSettingsHeightUI(unit === 'kg' ? 'cm' : 'ft');
}

function toggleSettingsMicros(): void {
    const panel = domEl('form-micros-panel');
    const toggle = domEl('settings-micros-toggle');
    const chevron = domEl('settings-micros-chevron');
    if (!panel) return;
    const opening: boolean = panel.classList.contains('hidden');
    panel.classList.toggle('hidden', !opening);
    if (toggle && typeof toggle.setAttribute === 'function') {
        toggle.setAttribute('aria-expanded', String(opening));
    }
    if (chevron && chevron.style) {
        chevron.style.transform = opening ? 'rotate(180deg)' : '';
    }
    if (opening) buildSettingsMicrosGrid();
}

function buildSettingsMicrosGrid(): void {
    const grid = domEl('form-micros-grid');
    if (!grid) return;
    grid.innerHTML = '';
    const categories: string[] = [
        ...new Set(micronutrients.map((m: MicronutrientDefinition): string => m.category))
    ];
    categories.forEach((cat: string): void => {
        const sub: HTMLParagraphElement = document.createElement('p');
        sub.className = 'list-label';
        sub.style.gridColumn = '1 / -1';
        sub.innerText = cat;
        grid.appendChild(sub);

        micronutrients
            .filter((m: MicronutrientDefinition): boolean => m.category === cat)
            .forEach((m: MicronutrientDefinition): void => {
                const row: HTMLDivElement = document.createElement('div');
                row.className = 'field';
                row.innerHTML = `
                <label for="form-micro-${m.id}">${escapeHTML(m.name)} (${m.unit})</label>
                <input type="number" id="form-micro-${m.id}" min="0" value="${appState.targets[m.targetKey] ?? 0}" step="any" class="input">
            `;
                grid.appendChild(row);
            });
    });
}

function populateSettingsForm(): void {
    const t: MacroTargets = appState.targets;
    const p: BodyProfile = appState.bodyProfile;
    const unit: WeightUnit = p.unit === 'kg' ? 'kg' : 'lbs';
    const heightFt: number = p.heightFt || 5;
    const heightIn: number = p.heightIn ?? 10;
    const heightCm: number =
        p.heightCm !== undefined && Number.isFinite(p.heightCm) && p.heightCm > 0
            ? Math.round(p.heightCm * 10) / 10
            : Math.round(ftInToCm(heightFt, heightIn));

    const setVal = (id: string, val: string | number): void => {
        const node = domEl(id);
        if (node) node.value = val;
    };

    setVal('settings-target-cal', t.calories);
    setVal(
        'settings-target-water',
        typeof waterTargetMl === 'function' ? waterTargetMl() : Math.round((t.water || 2.5) * 1000)
    );
    setVal('settings-target-protein', t.protein);
    setVal('settings-target-carbs', t.carbs);
    setVal('settings-target-fats', t.fats);
    setVal('settings-target-fiber', t.fiber ?? 28);
    setVal('settings-target-sugar', t.sugarMax ?? 50);
    setVal('settings-target-satfat', t.saturatedFatMax ?? 22);
    setVal('settings-weight-unit', unit);
    setVal('settings-diet-style', p.dietStyle || 'balanced');
    setVal('settings-profile-sex', p.sex || 'male');
    setVal('settings-profile-age', p.age || 25);
    setVal('settings-profile-height-ft', heightFt);
    setVal('settings-profile-height-in', heightIn);
    setVal('settings-profile-height-cm', heightCm);
    setVal('settings-profile-activity', p.activityLevel || 'moderate');
    setVal('settings-profile-goal', p.goal || 'recomp');
    setVal('settings-gemini-key', '');
    setVal('settings-usda-key', '');

    const exCheck = domEl('settings-exercise-goal');
    if (exCheck) exCheck.checked = Boolean(appState.settings?.exerciseAddsToGoal);
    const waterCheck = domEl('settings-show-water');
    if (waterCheck) waterCheck.checked = appState.settings?.showWaterTracker !== false;

    updateSettingsProfileSummary();
    refreshDailyTargetsPreview(true);
    updateSettingsGoalHint(p.goal || 'recomp');

    showProfileWeight(p.weight || 165, unit);
    settingsLastHeightUnit = null;
    syncSettingsHeightUI(p.heightUnit === 'cm' || p.heightUnit === 'ft' ? p.heightUnit : unit === 'kg' ? 'cm' : 'ft');

    syncThemeOptionAttributes();
    applyTheme();
    refreshGeminiStatus();
    if (typeof renderHealthImportStatus === 'function') {
        renderHealthImportStatus();
    }
    buildSettingsMicrosGrid();
}

const SETTINGS_GOAL_LABELS: Record<string, string> = {
    aggressive: 'Fat Loss (Aggressive)',
    moderate_loss: 'Fat Loss (Steady)',
    recomp: 'Body Recomposition',
    mild_cut: 'Fat Loss (Gentle)',
    maintenance: 'Weight Maintenance',
    reverse_diet: 'Reverse Diet',
    slow_bulk: 'Slow Lean Bulk',
    lean_bulk: 'Lean Bulk',
    bulk: 'Bulking (Standard)',
    aggressive_bulk: 'Bulking (Aggressive)',
    cut: 'Fat Loss',
    maintain: 'Maintenance'
};

const SETTINGS_DIET_LABELS: Record<string, string> = {
    balanced: 'Balanced',
    high_protein: 'High Protein',
    low_carb: 'Low Carb',
    keto: 'Keto',
    plant_forward: 'Plant-Forward'
};

const SETTINGS_GOAL_HINTS: Record<string, string> = {
    aggressive: 'Fast fat loss (−25% below TDEE). Keep protein high to protect lean mass.',
    moderate_loss: 'Steady, sustainable fat loss (−20% below TDEE).',
    recomp: 'Mild −15% deficit to trim fat while maintaining or building muscle.',
    mild_cut: 'Gentle −10% deficit for gradual fat loss with strong training energy.',
    maintenance: 'Hold your current weight at estimated maintenance calories.',
    reverse_diet: 'Small +3% nudge to gradually rebuild intake after a fat-loss phase.',
    slow_bulk: 'Minimal +5% surplus to build muscle with very little fat gain.',
    lean_bulk: 'Controlled +10% surplus for steady lean muscle gain.',
    bulk: 'Classic +15% bulking surplus to fuel strength and muscle growth.',
    aggressive_bulk: 'High +20% surplus for faster weight and mass gain.'
};

let activeSettingsSection: string = 'goals';

function setSettingsSection(section: string, scrollTopReset: boolean = true): void {
    const valid = ['goals', 'app', 'sync', 'data'];
    const next = valid.includes(section) ? section : 'goals';
    activeSettingsSection = next;

    const modal: any = domEl('modal-settings');
    if (modal && typeof modal.querySelectorAll === 'function') {
        Array.from(modal.querySelectorAll('[data-settings-section]')).forEach((el: any): void => {
            const sec = el.getAttribute?.('data-settings-section') ?? el.dataset?.settingsSection;
            el.classList?.toggle('prof-sec-hidden', sec !== next);
        });
    }

    const bar: any = domEl('settings-section-bar');
    if (bar && typeof bar.querySelectorAll === 'function') {
        Array.from(bar.querySelectorAll('button[data-sec]')).forEach((btn: any): void => {
            const isSel = (btn.getAttribute?.('data-sec') ?? btn.dataset?.sec) === next;
            btn.classList?.toggle('is-active', isSel);
            if (typeof btn.setAttribute === 'function') {
                btn.setAttribute('aria-selected', isSel ? 'true' : 'false');
            }
        });
    }

    if (scrollTopReset) {
        const scroller: any = domEl('settings-scroll-body');
        if (scroller && typeof scroller.scrollTop === 'number') {
            scroller.scrollTop = 0;
        }
    }

    if (typeof syncAllLiquidGlassSegs === 'function') {
        syncAllLiquidGlassSegs(true);
    }
}

function readSettingsProfile(): BodyProfile {
    const p = { ...appState.bodyProfile, unit: settingsWeightUnit() };
    p.sex = domEl('settings-profile-sex')?.value === 'female' ? 'female' : 'male';
    p.age = readNumber('settings-profile-age', p.age || 25, { min: 13, max: 100, integer: true });

    const hUnit: 'cm' | 'ft' = activeSettingsHeightUnit();
    p.heightUnit = hUnit;
    const rawCmStr: string = String(domEl('settings-profile-height-cm')?.value ?? '').trim();
    if (hUnit === 'cm' && rawCmStr !== '') {
        const cmVal: number = readNumber(
            'settings-profile-height-cm',
            p.heightCm || ftInToCm(p.heightFt || 5, p.heightIn ?? 10),
            { min: 120, max: 230 }
        );
        const conv = cmToFtIn(cmVal);
        p.heightCm = cmVal;
        p.heightFt = conv.ft;
        p.heightIn = conv.inches;
    } else {
        p.heightFt = readNumber('settings-profile-height-ft', p.heightFt || 5, {
            min: 3,
            max: 8,
            integer: true
        });
        p.heightIn = readNumber('settings-profile-height-in', p.heightIn ?? 10, {
            min: 0,
            max: 11,
            integer: true
        });
        p.heightCm = ftInToCm(p.heightFt, p.heightIn);
    }

    p.weight = readProfileWeightLbs(p.weight || 165);
    const rawActivity: string = String(domEl('settings-profile-activity')?.value || '').trim();
    if (rawActivity) p.activityLevel = rawActivity;
    const rawGoal: string = String(domEl('settings-profile-goal')?.value || '').trim();
    if (rawGoal) p.goal = rawGoal;

    const rawDiet: unknown = domEl('settings-diet-style')?.value;
    p.dietStyle = isValidDietStyle(rawDiet) ? rawDiet : p.dietStyle || 'balanced';

    return p;
}

function updateSettingsProfileSummary(p: BodyProfile = appState.bodyProfile): void {
    const headEl = domEl('settings-profile-headline');
    const statsEl = domEl('settings-profile-stats');

    if (headEl) {
        headEl.innerText = `${SETTINGS_GOAL_LABELS[p.goal] || 'Daily Nutrition'} · ${SETTINGS_DIET_LABELS[p.dietStyle || 'balanced'] || 'Balanced'}`;
    }
    if (statsEl) {
        const parts: string[] = [];
        if (p.sex) parts.push(p.sex === 'female' ? 'Female' : 'Male');
        if (Number(p.age) > 0) parts.push(`${Math.round(Number(p.age))}y`);
        const unit: WeightUnit = p.unit === 'kg' ? 'kg' : 'lbs';
        const hUnit: 'cm' | 'ft' =
            p.heightUnit === 'cm' || p.heightUnit === 'ft'
                ? p.heightUnit
                : unit === 'kg'
                  ? 'cm'
                  : 'ft';
        if (hUnit === 'cm') {
            const heightInVal =
                p.heightIn !== undefined && p.heightIn !== null && Number.isFinite(Number(p.heightIn))
                    ? Number(p.heightIn)
                    : 10;
            const cm = Number(p.heightCm) || Math.round(ftInToCm(Number(p.heightFt) || 5, heightInVal));
            if (cm > 0) parts.push(`${Math.round(cm)} cm`);
        } else if (Number(p.heightFt) > 0) {
            parts.push(`${Number(p.heightFt)}'${Number(p.heightIn) || 0}"`);
        }
        if (Number(p.weight) > 0) {
            const wVal = unit === 'kg' ? weightToUnit(Number(p.weight), 'lbs', 'kg') : Number(p.weight);
            parts.push(`${wVal.toFixed(1)} ${unit}`);
        }
        statsEl.innerText = parts.length ? parts.join(' · ') : 'Personalize your daily goals, units & wearables';
    }
}

// Keep the collapsed summary in sync with the values Save will apply.
function dailyTargetValues(fromState: boolean = false) {
    const t = appState.targets;
    const value = (field: string, fallback: number, min: number, max: number): number =>
        fromState ? Math.round(fallback) : readNumber('settings-target-' + field, fallback, { min, max, integer: true });
    return {
        calories: value('cal', t.calories || 2000, 500, 10000),
        protein: value('protein', t.protein ?? 150, 0, 600),
        carbs: value('carbs', t.carbs ?? 200, 0, 1500),
        fats: value('fats', t.fats ?? 65, 0, 400),
        fiber: value('fiber', t.fiber ?? 28, 0, 150),
        waterMl: value('water', waterTargetMl(), 500, 10000)
    };
}

function refreshDailyTargetsPreview(fromState: boolean = false): void {
    const values = byId('settings-profile-macro-pills');
    if (!values) return;
    const t = dailyTargetValues(fromState);
    const profile = fromState ? appState.bodyProfile : readSettingsProfile();
    const dietLabel = byId('settings-chip-diet');
    const unitLabel = byId('settings-chip-unit');
    if (dietLabel) dietLabel.innerText = `Diet: ${SETTINGS_DIET_LABELS[profile.dietStyle || 'balanced'] || 'Balanced'}`;
    if (unitLabel) unitLabel.innerText = `Units: ${profile.unit === 'kg' ? 'kg' : 'lbs'}`;
    values.innerHTML = `
        <div><span>Calories</span><b>${t.calories.toLocaleString('en-US')} kcal</b></div>
        <div><span>Protein</span><b>${t.protein}g</b></div>
        <div><span>Carbs</span><b>${t.carbs}g</b></div>
        <div><span>Fat</span><b>${t.fats}g</b></div>
        <div><span>Fiber</span><b>${t.fiber}g</b></div>
        <div><span>Water</span><b>${t.waterMl.toLocaleString('en-US')} ml</b></div>`;
}

function setSettingsDailyTargetsExpanded(expanded: boolean): void {
    const card = domEl('settings-daily-targets-card');
    const editor = domEl('settings-targets-editor');
    const chips = domEl('settings-targets-chips');
    const toggle = domEl('settings-targets-toggle');
    const label = domEl('settings-targets-btn-label');
    if (card && card.classList) card.classList.toggle('is-expanded', expanded);
    if (editor && editor.classList) editor.classList.toggle('hidden', !expanded);
    if (chips && chips.classList) chips.classList.toggle('hidden', expanded);
    if (toggle && typeof toggle.setAttribute === 'function') {
        toggle.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    }
    if (label) label.innerText = expanded ? 'Done' : 'Edit';
    if (!expanded) {
        setSettingsMoreTargetsExpanded(false);
        refreshDailyTargetsPreview(false);
    }
}

function toggleSettingsDailyTargets(forceState?: boolean): void {
    const editor = domEl('settings-targets-editor');
    const currentlyExpanded = Boolean(editor && !editor.classList.contains('hidden'));
    const next = typeof forceState === 'boolean' ? forceState : !currentlyExpanded;
    setSettingsDailyTargetsExpanded(next);
    if (!next) updateSettingsProfileSummary(readSettingsProfile());
}

function setSettingsMoreTargetsExpanded(expanded: boolean): void {
    const body = domEl('settings-targets-more-body');
    const toggle = domEl('settings-targets-more-toggle');
    if (body && body.classList) body.classList.toggle('hidden', !expanded);
    if (toggle && toggle.classList) toggle.classList.toggle('is-open', expanded);
    if (toggle && typeof toggle.setAttribute === 'function') {
        toggle.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    }
}

function toggleSettingsMoreTargets(forceState?: boolean): void {
    const body = domEl('settings-targets-more-body');
    const currentlyExpanded = Boolean(body && !body.classList.contains('hidden'));
    const next = typeof forceState === 'boolean' ? forceState : !currentlyExpanded;
    setSettingsMoreTargetsExpanded(next);
}

function updateSettingsGoalHint(explicitGoal?: string): void {
    const hintEl = domEl('settings-profile-goal-hint');
    if (!hintEl) return;
    const goal = String(explicitGoal ?? domEl('settings-profile-goal')?.value ?? appState.bodyProfile?.goal ?? 'recomp')
        .trim()
        .toLowerCase();
    hintEl.innerText = SETTINGS_GOAL_HINTS[goal] || '';
}

function openSettingsModal(): void {
    populateSettingsForm();
    byId('modal-settings')?.querySelectorAll<HTMLDetailsElement>('details.settings-section').forEach(section => {
        section.open = false;
    });
    const personal = byId<HTMLDetailsElement>('settings-profile-summary');
    if (personal) personal.ontoggle = () => {
        if (!personal.open) updateSettingsProfileSummary(readSettingsProfile());
    };
    setSettingsDailyTargetsExpanded(false);
    if (typeof renderAndroidHealthConnectUI === 'function') {
        renderAndroidHealthConnectUI();
    }
    syncNavButtons('settings');
    showOverlay('modal-settings');
    setSettingsSection('goals', true);
    if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame((): void => {
            if (typeof syncSegsInContainer === 'function') {
                syncSegsInContainer(domEl('modal-settings'), false);
            }
        });
    }
    markSettingsFormClean();
}

function applySettingsFormToState(): void {
    const t: MacroTargets = appState.targets;
    const { waterMl, ...dailyTargets } = dailyTargetValues();
    Object.assign(t, dailyTargets, { water: waterMl / 1000 });
    t.sugarMax = readNumber('settings-target-sugar', t.sugarMax ?? 50, {
        min: 0,
        max: 300,
        integer: true
    });
    t.saturatedFatMax = readNumber('settings-target-satfat', t.saturatedFatMax ?? 22, {
        min: 0,
        max: 150,
        integer: true
    });

    const p: BodyProfile = appState.bodyProfile;
    const prevUnit: WeightUnit = p.unit === 'kg' ? 'kg' : 'lbs';
    const unit: WeightUnit = settingsWeightUnit();
    if (
        unit !== prevUnit &&
        typeof appState.goalWeight === 'number' &&
        Number.isFinite(appState.goalWeight) &&
        appState.goalWeight > 0
    ) {
        appState.goalWeight = Math.round(weightToUnit(appState.goalWeight, prevUnit, unit) * 10) / 10;
    }
    Object.assign(p, readSettingsProfile());

    const waterToggleEl = domEl('settings-show-water');
    appState.settings = {
        ...(appState.settings || {}),
        exerciseAddsToGoal: Boolean(domEl('settings-exercise-goal')?.checked),
        showWaterTracker: waterToggleEl ? Boolean(waterToggleEl.checked) : true
    };

    const microsPanel = domEl('form-micros-panel');
    if (microsPanel && !microsPanel.classList.contains('hidden')) {
        micronutrients.forEach((m: MicronutrientDefinition): void => {
            const input = domEl(`form-micro-${m.id}`);
            if (input) {
                const parsed: number = parseFloat(String(input.value));
                appState.targets[m.targetKey] =
                    Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
            }
        });
    }
}

// v3.75.0: Profile auto-save. Leaving Profile (Done, back arrow, Escape/Android back or
// any dock tab) keeps edits instead of silently discarding them, with a 1-tap Undo.
let settingsFormSnapshot: string = '';

const SETTINGS_AUTOSAVE_FIELDS: readonly string[] = [
    'settings-target-cal', 'settings-target-water', 'settings-target-protein', 'settings-target-carbs',
    'settings-target-fats', 'settings-target-fiber', 'settings-target-sugar', 'settings-target-satfat',
    'settings-profile-sex', 'settings-profile-age', 'settings-profile-height-cm', 'settings-profile-height-ft',
    'settings-profile-height-in', 'settings-profile-weight', 'settings-profile-activity', 'settings-profile-goal',
    'settings-diet-style', 'settings-weight-unit', 'settings-exercise-goal', 'settings-show-water'
];

function serializeSettingsForm(): string {
    const parts: string[] = [];
    SETTINGS_AUTOSAVE_FIELDS.forEach((id: string): void => {
        const el: any = domEl(id);
        if (!el) return;
        const v: string =
            el.type === 'checkbox' || el.type === 'radio' ? (el.checked ? '1' : '0') : String(el.value ?? '');
        parts.push(`${id}=${v}`);
    });
    try {
        parts.push(`hu=${activeSettingsHeightUnit()}`);
        parts.push(`wu=${settingsWeightUnit()}`);
    } catch (_e: unknown) {
        /* unit toggles unavailable */
    }
    return parts.join('&');
}

function markSettingsFormClean(): void {
    settingsFormSnapshot = serializeSettingsForm();
}

function isSettingsFormDirty(): boolean {
    return settingsFormSnapshot !== '' && serializeSettingsForm() !== settingsFormSnapshot;
}

function snapshotProfileState(): string {
    return JSON.stringify({
        targets: appState.targets,
        bodyProfile: appState.bodyProfile,
        settings: appState.settings,
        goalWeight: appState.goalWeight ?? null
    });
}

function restoreProfileState(json: string): void {
    let snap: any;
    try {
        snap = JSON.parse(json);
    } catch (_e: unknown) {
        return;
    }
    const replaceInto = (dest: any, src: any): void => {
        if (!dest || !src) return;
        Object.keys(dest).forEach((k: string): void => {
            if (!(k in src)) delete dest[k];
        });
        Object.assign(dest, src);
    };
    replaceInto(appState.targets, snap.targets);
    replaceInto(appState.bodyProfile, snap.bodyProfile);
    appState.settings = { ...(snap.settings || {}) };
    (appState as any).goalWeight = snap.goalWeight === null ? undefined : snap.goalWeight;
    populateSettingsForm();
    if (isOverlayOpen('modal-settings')) markSettingsFormClean();
    renderAll();
    if (appState.activeTab === 'progress' && typeof renderProgressTab === 'function') renderProgressTab();
    saveStateToLocalStorage();
    showToast('Profile changes undone.');
}

function closeSettingsModal(): void {
    const dirty: boolean = isSettingsFormDirty();
    const before: string = snapshotProfileState();
    applySettingsFormToState();
    settingsFormSnapshot = '';
    syncNavButtons(appState.activeTab || 'nutrition');
    hideOverlay('modal-settings');
    renderAll();
    if (appState.activeTab === 'progress') {
        renderProgressTab();
    }
    saveStateToLocalStorage();
    showToast(
        'Settings saved.',
        false,
        dirty ? { label: 'Undo', onClick: (): void => restoreProfileState(before) } : null
    );
}

// Called when the user leaves Profile through the dock: keep edits, never discard them.
function commitSettingsOnLeave(): boolean {
    if (!isSettingsFormDirty()) {
        populateSettingsForm();
        settingsFormSnapshot = '';
        return false;
    }
    const before: string = snapshotProfileState();
    applySettingsFormToState();
    settingsFormSnapshot = '';
    saveStateToLocalStorage();
    renderAll();
    showToast('Profile changes saved.', false, {
        label: 'Undo',
        onClick: (): void => restoreProfileState(before)
    });
    return true;
}

function cancelSettingsModal(): void {
    // v3.75.0: back arrow / Escape / Android back now keep edits (auto-save) instead of discarding.
    if (isSettingsFormDirty()) {
        closeSettingsModal();
        return;
    }
    settingsFormSnapshot = '';
    populateSettingsForm();
    syncNavButtons(appState.activeTab || 'nutrition');
    hideOverlay('modal-settings');
}

function applyRDAProfilePreset(): void {
    const profileKey: string = String(domEl('rda-profile-selector')?.value || '');
    const values: Record<string, number> | undefined = rdaProfiles[profileKey];
    if (!values) return;
    micronutrients.forEach((m: MicronutrientDefinition): void => {
        appState.targets[m.targetKey] = values[m.targetKey] || 0;
    });
    buildSettingsMicrosGrid();
    saveStateToLocalStorage();
    showToast('Vitamin and mineral targets updated.');
}

function calculateTDEETargets(): void {
    const prevUnit: WeightUnit = appState.bodyProfile?.unit === 'kg' ? 'kg' : 'lbs';
    const unit: WeightUnit = settingsWeightUnit();
    const sex: Sex = domEl('settings-profile-sex')?.value === 'female' ? 'female' : 'male';
    const age: number = readNumber('settings-profile-age', 25, {
        min: 13,
        max: 100,
        integer: true
    });

    let heightFt: number;
    let heightIn: number;
    let heightCm: number;
    const hUnit: 'cm' | 'ft' = activeSettingsHeightUnit();
    const rawCmStr: string = String(domEl('settings-profile-height-cm')?.value ?? '').trim();
    if (hUnit === 'cm' && rawCmStr !== '') {
        heightCm = readNumber(
            'settings-profile-height-cm',
            appState.bodyProfile.heightCm || 175,
            { min: 120, max: 230 }
        );
        const conv = cmToFtIn(heightCm);
        heightFt = conv.ft;
        heightIn = conv.inches;
        const ftNode = domEl('settings-profile-height-ft');
        const inNode = domEl('settings-profile-height-in');
        if (ftNode) ftNode.value = heightFt;
        if (inNode) inNode.value = heightIn;
    } else {
        heightFt = readNumber('settings-profile-height-ft', 5, { min: 3, max: 8, integer: true });
        heightIn = readNumber('settings-profile-height-in', 0, { min: 0, max: 11, integer: true });
        heightCm = ftInToCm(heightFt, heightIn);
        const cmNode = domEl('settings-profile-height-cm');
        if (cmNode) cmNode.value = Math.round(heightCm);
    }

    const weightLbs: number = readProfileWeightLbs(appState.bodyProfile.weight || 165);
    const activity: string = String(domEl('settings-profile-activity')?.value || 'moderate');
    const goal: string = String(domEl('settings-profile-goal')?.value || 'recomp');
    const rawDiet: unknown = domEl('settings-diet-style')?.value;
    const dietStyle: DietStyle = isValidDietStyle(rawDiet)
        ? rawDiet
        : appState.bodyProfile.dietStyle || 'balanced';

    const r: TargetCalculationOutput = computeTargets({
        sex,
        age,
        heightCm,
        weightLbs,
        activity,
        goal,
        dietStyle
    });

    appState.targets.calories = r.calories;
    appState.targets.protein = r.protein;
    appState.targets.carbs = r.carbs;
    appState.targets.fats = r.fats;
    if (r.fiber !== undefined) appState.targets.fiber = r.fiber;
    if (r.sugarMax !== undefined) appState.targets.sugarMax = r.sugarMax;
    if (r.saturatedFatMax !== undefined) appState.targets.saturatedFatMax = r.saturatedFatMax;

    if (
        unit !== prevUnit &&
        typeof appState.goalWeight === 'number' &&
        Number.isFinite(appState.goalWeight) &&
        appState.goalWeight > 0
    ) {
        appState.goalWeight = Math.round(weightToUnit(appState.goalWeight, prevUnit, unit) * 10) / 10;
    }

    Object.assign(appState.bodyProfile, {
        sex,
        age,
        heightFt,
        heightIn,
        heightCm,
        heightUnit: hUnit,
        weight: weightLbs,
        unit,
        activityLevel: activity,
        goal,
        dietStyle
    });
    appState.onboarded = true;

    const setField = (id: string, v: number | undefined): void => {
        const node = domEl(id);
        if (node && v !== undefined) node.value = v;
    };
    setField('settings-target-cal', r.calories);
    setField('settings-target-protein', r.protein);
    setField('settings-target-carbs', r.carbs);
    setField('settings-target-fats', r.fats);
    setField('settings-target-fiber', appState.targets.fiber);
    setField('settings-target-sugar', appState.targets.sugarMax);
    setField('settings-target-satfat', appState.targets.saturatedFatMax);
    updateSettingsProfileSummary();
    refreshDailyTargetsPreview(true);
    updateSettingsGoalHint(goal);

    const delta: number = r.calories - r.tdee;
    showToast(
        `Maintenance ≈ ${r.tdee} kcal (BMR ${r.bmr}).\nNew target: ${r.calories} kcal${delta ? ` (${delta > 0 ? '+' : ''}${delta})` : ''} · P ${r.protein}g · C ${r.carbs}g · F ${r.fats}g`,
        false,
        null,
        7000
    );
    renderAll();
    saveStateToLocalStorage();
}

// ============================================================================
// First-Run Setup Onboarding (`#modal-welcome`)
// ============================================================================

let welcomeStep: 'details' | 'goals' = 'details';
let welcomeCheckDetails = false;
let welcomeHeightUnit: 'cm' | 'ft' = 'cm';
let welcomeWeightUnit: WeightUnit = 'kg';

function renderSetupCard(): void {
    const card = domEl('setup-card');
    if (card) card.classList.toggle('hidden', Boolean(appState.onboarded));
}

function dismissSetupCard(): void {
    appState.onboarded = true;
    saveStateToLocalStorage();
    renderSetupCard();
}

function readWelcomeNum(id: string): number | null {
    const v: number = parseFloat(String(domEl(id)?.value ?? ''));
    return Number.isFinite(v) && v > 0 ? v : null;
}

function setWelcomeFieldVal(id: string, val: string | number): void {
    const node = domEl(id);
    if (node) node.value = val;
}

function setWelcomeHeightUnit(
    nextUnit: string,
    { convertExisting = true, skipRender = false }: { convertExisting?: boolean; skipRender?: boolean } = {}
): void {
    const nextH: 'cm' | 'ft' = nextUnit === 'ft' ? 'ft' : 'cm';
    if (convertExisting && nextH !== welcomeHeightUnit) {
        if (nextH === 'ft') {
            const cm = readWelcomeNum('welcome-height-cm');
            if (cm === null) {
                setWelcomeFieldVal('welcome-height-ft', '');
                setWelcomeFieldVal('welcome-height-in', '');
            } else {
                const totalIn = Math.round(cm / 2.54);
                setWelcomeFieldVal('welcome-height-ft', Math.floor(totalIn / 12));
                setWelcomeFieldVal('welcome-height-in', totalIn % 12);
            }
        } else {
            const ft = readWelcomeNum('welcome-height-ft');
            if (ft === null) {
                setWelcomeFieldVal('welcome-height-cm', '');
            } else {
                const inches = parseFloat(String(domEl('welcome-height-in')?.value ?? '0')) || 0;
                setWelcomeFieldVal('welcome-height-cm', Math.round((ft * 12 + inches) * 2.54));
            }
        }
    }
    welcomeHeightUnit = nextH;
    const metricEl = domEl('welcome-metric-height');
    const usEl = domEl('welcome-us-height');
    if (metricEl) metricEl.classList.toggle('hidden', nextH !== 'cm');
    if (usEl) usEl.classList.toggle('hidden', nextH !== 'ft');
    if (typeof syncUnitPill === 'function') syncUnitPill('welcome-height-unit-pill', nextH);
    domEl('welcome-height-label').htmlFor = nextH === 'ft' ? 'welcome-height-ft' : 'welcome-height-cm';
    if (!skipRender) renderWelcomePreview();
}

function setWelcomeWeightUnit(
    nextUnit: string,
    { convertExisting = true, skipRender = false }: { convertExisting?: boolean; skipRender?: boolean } = {}
): void {
    const nextW: WeightUnit = nextUnit === 'lbs' || nextUnit === 'lb' ? 'lbs' : 'kg';
    if (convertExisting && nextW !== welcomeWeightUnit) {
        if (nextW === 'lbs') {
            const kg = readWelcomeNum('welcome-weight-kg');
            setWelcomeFieldVal('welcome-weight-lb', kg === null ? '' : Math.round(kg * LB_PER_KG * 10) / 10);
            const gw = readWelcomeNum('welcome-goal-weight');
            if (gw !== null) setWelcomeFieldVal('welcome-goal-weight', Math.round(gw * LB_PER_KG * 10) / 10);
        } else {
            const lb = readWelcomeNum('welcome-weight-lb');
            setWelcomeFieldVal('welcome-weight-kg', lb === null ? '' : Math.round((lb / LB_PER_KG) * 10) / 10);
            const gw = readWelcomeNum('welcome-goal-weight');
            if (gw !== null) setWelcomeFieldVal('welcome-goal-weight', Math.round((gw / LB_PER_KG) * 10) / 10);
        }
    }
    welcomeWeightUnit = nextW;
    const kgWrap = domEl('welcome-weight-kg-wrap');
    const lbWrap = domEl('welcome-weight-lb-wrap');
    const gwUnitEl = domEl('welcome-goal-weight-unit');
    if (kgWrap) kgWrap.classList.toggle('hidden', nextW !== 'kg');
    if (lbWrap) lbWrap.classList.toggle('hidden', nextW !== 'lbs');
    if (gwUnitEl) {
        gwUnitEl.innerText = nextW === 'kg' ? 'kg' : 'lb';
        gwUnitEl.setAttribute('aria-label', nextW === 'kg' ? 'Kilograms, switch to pounds' : 'Pounds, switch to kilograms');
    }
    if (typeof syncUnitPill === 'function') syncUnitPill('welcome-weight-unit-pill', nextW);
    domEl('welcome-weight-label').htmlFor = nextW === 'lbs' ? 'welcome-weight-lb' : 'welcome-weight-kg';
    if (!skipRender) renderWelcomePreview();
}

function toggleWelcomeWeightUnit(): void {
    setWelcomeWeightUnit(welcomeWeightUnit === 'kg' ? 'lbs' : 'kg');
}

function setWelcomeUnits(
    units: string,
    { convertExisting = true }: { convertExisting?: boolean } = {}
): void {
    const nextUnits: 'metric' | 'us' = units === 'us' ? 'us' : 'metric';
    setWelcomeHeightUnit(nextUnits === 'us' ? 'ft' : 'cm', { convertExisting, skipRender: true });
    setWelcomeWeightUnit(nextUnits === 'us' ? 'lbs' : 'kg', { convertExisting, skipRender: true });
    renderWelcomePreview();
}

function openWelcome({ autoFocus = true }: { autoFocus?: boolean } = {}): void {
    const p: Partial<BodyProfile> = appState.bodyProfile || {};
    const known: boolean = Boolean(appState.onboarded);
    const totalIn: number = (p.heightFt || 5) * 12 + (p.heightIn ?? 10);

    setWelcomeFieldVal('welcome-sex', p.sex || 'female');
    setWelcomeFieldVal('welcome-age', known ? p.age || '' : '');
    setWelcomeFieldVal(
        'welcome-height-cm',
        known ? (p.heightCm ? Math.round(p.heightCm) : Math.round(totalIn * 2.54)) : ''
    );
    setWelcomeFieldVal(
        'welcome-weight-kg',
        known && p.weight ? Math.round((p.weight / LB_PER_KG) * 10) / 10 : ''
    );
    setWelcomeFieldVal('welcome-height-ft', known ? p.heightFt || '' : '');
    setWelcomeFieldVal('welcome-height-in', known ? (p.heightIn ?? '') : '');
    setWelcomeFieldVal('welcome-weight-lb', known ? p.weight || '' : '');
    setWelcomeFieldVal('welcome-goal-weight', known && appState.goalWeight ? appState.goalWeight : '');
    setWelcomeFieldVal('welcome-activity', p.activityLevel || 'moderate');
    setWelcomeFieldVal('welcome-goal', p.goal || 'recomp');
    setWelcomeFieldVal('welcome-diet-style', p.dietStyle || 'balanced');

    const initWeightUnit: WeightUnit = p.unit === 'lbs' && known ? 'lbs' : 'kg';
    const initHeightUnit: 'cm' | 'ft' =
        known && (p.heightUnit === 'cm' || p.heightUnit === 'ft')
            ? p.heightUnit
            : initWeightUnit === 'lbs'
              ? 'ft'
              : 'cm';
    setWelcomeHeightUnit(initHeightUnit, { convertExisting: false, skipRender: true });
    setWelcomeWeightUnit(initWeightUnit, { convertExisting: false, skipRender: true });
    welcomeCheckDetails = false;
    showWelcomeStep('details', false);
    showOverlay('modal-welcome', { focus: autoFocus });
}

function closeWelcome(): void {
    hideOverlay('modal-welcome');
}

function showWelcomeStep(step: 'details' | 'goals', focus = true): void {
    welcomeStep = step;
    const goals = step === 'goals';
    for (const id of ['details', 'skip', 'next']) domEl('welcome-' + id).classList.toggle('hidden', goals);
    for (const id of ['goals', 'back', 'apply']) domEl('welcome-' + id).classList.toggle('hidden', !goals);
    domEl('welcome-step-details').setAttribute('aria-current', goals ? 'false' : 'step');
    domEl('welcome-step-goals').setAttribute('aria-current', goals ? 'step' : 'false');
    domEl('modal-welcome').classList.toggle('is-goals', goals);
    const heading = domEl('welcome-title');
    heading.innerText = goals ? 'Your daily targets' : 'Your details';
    domEl('welcome-intro').innerText = goals
        ? '0% means maintaining your weight.'
        : 'MacroFlow uses these details to estimate your daily calorie and nutrient targets.';
    renderWelcomePreview();
    domEl('welcome-scroll').scrollTop = 0;
    if (focus) heading.focus({ preventScroll: true });
}

function submitWelcomeStep(): void {
    if (welcomeStep === 'goals') {
        applyWelcome();
        return;
    }
    welcomeCheckDetails = true;
    const issues: WelcomeIssue[] = [];
    renderWelcomePreview(issues);
    const invalid = issues[0];
    if (invalid) {
        domEl('welcome-' + invalid.input).focus();
        return;
    }
    showWelcomeStep('goals');
}

interface WelcomeIssue {
    field: 'age' | 'height' | 'weight' | 'goal';
    input: string;
    message: string;
}

function readWelcome(issues: WelcomeIssue[] = [], includeGoal = true): WelcomeProfileAnswers | null {
    const num = (id: string): number | null => {
        const v = parseFloat(String(domEl(id)?.value ?? ''));
        return Number.isFinite(v) ? v : null;
    };
    const age = num('welcome-age');
    if (age === null || !Number.isInteger(age) || age < 13 || age > 100) {
        issues.push({ field: 'age', input: 'age', message: 'Use 13–100 years.' });
    }

    let heightCm: number | null;
    if (welcomeHeightUnit === 'cm') {
        heightCm = num('welcome-height-cm');
        if (heightCm === null || heightCm < 120 || heightCm > 230) {
            issues.push({ field: 'height', input: 'height-cm', message: 'Enter a height from 120 to 230 cm.' });
        }
    } else {
        const ft = num('welcome-height-ft');
        const inches = num('welcome-height-in') ?? 0;
        heightCm = ft === null ? null : (ft * 12 + inches) * 2.54;
        if (inches < 0 || inches >= 12 || domEl('welcome-height-in')?.validity?.badInput) {
            issues.push({ field: 'height', input: 'height-in', message: 'Enter inches from 0 to 11.' });
        } else if (heightCm === null || !Number.isInteger(ft) || heightCm < 120 || heightCm > 230) {
            issues.push({ field: 'height', input: 'height-ft', message: 'Enter a height from 4 ft to 7 ft 6 in.' });
        }
    }

    const metric = welcomeWeightUnit === 'kg';
    const weightInput = metric ? 'weight-kg' : 'weight-lb';
    const weight = num('welcome-' + weightInput);
    const goal = includeGoal ? num('welcome-goal-weight') : null;
    const min = metric ? 27 : 60;
    const max = metric ? 320 : 700;
    const range = `${min} to ${max} ${metric ? 'kg' : 'lb'}`;
    if (weight === null || weight < min || weight > max) {
        issues.push({ field: 'weight', input: weightInput, message: `Enter a weight from ${range}.` });
    }
    if (includeGoal && (domEl('welcome-goal-weight')?.validity?.badInput || (goal !== null && (goal < min || goal > max)))) {
        issues.push({ field: 'goal', input: 'goal-weight', message: `Enter ${range} or leave this blank.` });
    }
    if (issues.length || age === null || heightCm === null || weight === null) return null;

    const weightLbs = metric ? weight * LB_PER_KG : weight;
    const goalWeight = goal === null ? null : Math.round(goal * 10) / 10;
    const totalIn: number = Math.round(heightCm / 2.54);
    const sex: Sex = domEl('welcome-sex')?.value === 'male' ? 'male' : 'female';
    const rawDiet: unknown = domEl('welcome-diet-style')?.value;
    const dietStyle: DietStyle = isValidDietStyle(rawDiet) ? rawDiet : 'balanced';

    return {
        sex,
        age: Math.round(age),
        heightCm: Math.round(heightCm * 100) / 100,
        heightFt: Math.floor(totalIn / 12),
        heightIn: totalIn % 12,
        heightUnit: welcomeHeightUnit,
        weightLbs: Math.round(weightLbs * 10) / 10,
        activity: String(domEl('welcome-activity')?.value || 'moderate'),
        goal: String(domEl('welcome-goal')?.value || 'recomp'),
        dietStyle,
        unit: welcomeWeightUnit,
        goalWeight
    };
}

function fillWelcomeDefaults(): void {
    const ageEl: any = domEl('welcome-age');
    if (ageEl && !String(ageEl.value || '').trim()) ageEl.value = '30';
    if (welcomeHeightUnit === 'ft') {
        const ftEl: any = domEl('welcome-height-ft');
        const inEl: any = domEl('welcome-height-in');
        if (ftEl && !String(ftEl.value || '').trim()) {
            ftEl.value = '5';
            if (inEl && !String(inEl.value || '').trim()) inEl.value = '9';
        }
    } else {
        const cmEl: any = domEl('welcome-height-cm');
        if (cmEl && !String(cmEl.value || '').trim()) cmEl.value = '175';
    }
    if (welcomeWeightUnit === 'lbs') {
        const lbEl: any = domEl('welcome-weight-lb');
        if (lbEl && !String(lbEl.value || '').trim()) lbEl.value = '165';
    } else {
        const kgEl: any = domEl('welcome-weight-kg');
        if (kgEl && !String(kgEl.value || '').trim()) kgEl.value = '75';
    }
    renderWelcomePreview();
}

function renderWelcomePreview(issues: WelcomeIssue[] = []): TargetCalculationOutput | null {
    const box = domEl('welcome-result');
    const goals = welcomeStep === 'goals';
    const answers = readWelcome(issues, goals);
    domEl('welcome-apply').disabled = !answers;
    const visible = issues.filter(issue => issue.field === 'goal' ? goals : welcomeCheckDetails);
    for (const field of ['age', 'height', 'weight', 'goal']) {
        const error = domEl(`welcome-${field}-error`);
        const message = visible.find(issue => issue.field === field)?.message || '';
        if (error.textContent !== message) error.textContent = message;
    }
    for (const id of ['age', 'height-cm', 'height-ft', 'height-in', 'weight-kg', 'weight-lb', 'goal-weight']) {
        domEl('welcome-' + id).setAttribute('aria-invalid', String(visible.some(issue => issue.input === id)));
    }
    if (!answers) {
        if (goals) {
            box.innerHTML = issues.some(issue => issue.field !== 'goal')
                ? '<p class="welcome-error">Go back to check your measurements.</p>' : '';
        } else {
            const height = welcomeHeightUnit === 'ft' ? "5'9\"" : '175 cm';
            const weight = welcomeWeightUnit === 'lbs' ? '165 lb' : '75 kg';
            box.innerHTML = `<button type="button" id="welcome-starter-btn" onclick="fillWelcomeDefaults()">${svgIcon('bolt')}Fill blanks with example values<span class="sr-only"> (30y · ${height} · ${weight})</span></button>`;
        }
        return null;
    }
    const r = computeTargets(answers);
    const kcal = r.calories.toLocaleString('en-US');
    box.innerHTML = goals
        ? `<div class="welcome-estimate">
            <div><b>${kcal} kcal</b><span>Maintenance ≈ ${r.tdee.toLocaleString('en-US')} kcal</span></div>
            <dl><div><dt>Protein</dt><dd>${r.protein} g</dd></div><div><dt>Carbs</dt><dd>${r.carbs} g</dd></div><div><dt>Fat</dt><dd>${r.fats} g</dd></div>${r.fiber ? `<div><dt>Fiber</dt><dd>${r.fiber} g</dd></div>` : ''}</dl>
        </div>`
        : `<p class="welcome-baseline">${svgIcon('circle-check')}Initial estimate · ${kcal} kcal/day</p>`;
    return r;
}

function applyWelcome(): void {
    const answers: WelcomeProfileAnswers | null = readWelcome();
    if (!answers) {
        renderWelcomePreview();
        return;
    }
    const r: TargetCalculationOutput = computeTargets(answers);

    appState.targets.calories = r.calories;
    appState.targets.protein = r.protein;
    appState.targets.carbs = r.carbs;
    appState.targets.fats = r.fats;
    if (r.fiber !== undefined) appState.targets.fiber = r.fiber;
    if (r.sugarMax !== undefined) appState.targets.sugarMax = r.sugarMax;
    if (r.saturatedFatMax !== undefined) appState.targets.saturatedFatMax = r.saturatedFatMax;

    // Auto-match vitamin & mineral RDA targets to sex and age on first setup
    const rdaKey: string = `${answers.sex}_${answers.age >= 51 ? '51_plus' : '19_50'}`;
    const rdaVals: Record<string, number> | undefined = rdaProfiles[rdaKey];
    if (rdaVals) {
        micronutrients.forEach((m: MicronutrientDefinition): void => {
            appState.targets[m.targetKey] = rdaVals[m.targetKey] || 0;
        });
    }

    Object.assign(appState.bodyProfile, {
        sex: answers.sex,
        age: answers.age,
        heightFt: answers.heightFt,
        heightIn: answers.heightIn,
        heightCm: answers.heightCm,
        heightUnit: answers.heightUnit || welcomeHeightUnit,
        weight: answers.weightLbs,
        activityLevel: answers.activity,
        goal: answers.goal,
        dietStyle: answers.dietStyle,
        unit: answers.unit
    });

    if (answers.goalWeight !== null && answers.goalWeight !== undefined) {
        appState.goalWeight = answers.goalWeight;
    }

    if (!Array.isArray(appState.weightHistory)) {
        appState.weightHistory = [];
    }
    if (appState.weightHistory.length === 0) {
        const initialWeightVal: number =
            answers.unit === 'kg'
                ? Math.round((answers.weightLbs / LB_PER_KG) * 10) / 10
                : answers.weightLbs;
        appState.weightHistory.push({
            date: localDateKey(),
            value: initialWeightVal,
            unit: answers.unit
        });
    }

    appState.onboarded = true;
    saveStateToLocalStorage();
    closeWelcome();
    renderAll();
    showToast('Daily targets saved. Add a food to start your diary.');
}

function skipWelcome(): void {
    closeWelcome();
    dismissSetupCard();
}

// ============================================================================
// Safe Backup Export / Import, Erase & Print
// ============================================================================

function downloadFile(filename: string, text: string, type: string = 'application/json'): boolean {
    try {
        const blob: Blob = new Blob([text], { type });
        const url: string = URL.createObjectURL(blob);
        const a: HTMLAnchorElement = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        if (typeof a.remove === 'function') a.remove();
        setTimeout((): void => URL.revokeObjectURL(url), 1000);
        return true;
    } catch (_e) {
        return false;
    }
}

function exportData(): void {
    const jsonText: string = JSON.stringify(appState, null, 1);
    const filename: string = `macroflow_backup_${localDateKey()}.json`;
    if (typeof isNativeAndroid === 'function' && isNativeAndroid() && typeof shareOrDownloadFileNative === 'function') {
        void shareOrDownloadFileNative(filename, jsonText, 'application/json', 'MacroFlow JSON Backup').then(
            (ok: boolean): void => {
                if (ok) showToast('Backup ready to save or share.');
                else void copyTextWithFallback(jsonText, 'Backup JSON copied.', 'Copy MacroFlow Backup JSON');
            }
        );
        return;
    }
    const ok: boolean = downloadFile(filename, jsonText);
    if (ok) {
        showToast('Backup downloaded.');
    } else {
        void copyTextWithFallback(jsonText, 'Backup JSON copied.', 'Copy MacroFlow Backup JSON');
    }
}

function csvEscapeCell(val: unknown): string {
    const str: string = String(val ?? '');
    if (/[",\r\n]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
}

function buildNutritionCsvRows(): string[] {
    const dateSet = new Set<string>([
        ...Object.keys(appState.dailyLogs || {}),
        ...Object.keys(appState.activity || {}),
        ...(appState.weightHistory || []).map((w: WeightRecord): string => w.date),
        ...(appState.measurementHistory || []).map((m: BodyMeasurementRecord): string => m.date)
    ]);
    const dates: string[] = Array.from(dateSet)
        .filter((d: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(d))
        .sort();

    const weightByDate: Record<string, WeightRecord> = {};
    (appState.weightHistory || []).forEach((w: WeightRecord): void => {
        weightByDate[w.date] = w;
    });
    const measByDate: Record<string, BodyMeasurementRecord> = {};
    (appState.measurementHistory || []).forEach((m: BodyMeasurementRecord): void => {
        if (m && m.date) measByDate[m.date] = m;
    });

    const header: string[] = [
        'Date',
        'Day Type',
        'Calories (kcal)',
        'Goal (kcal)',
        'Protein (g)',
        'Carbs (g)',
        'Fat (g)',
        'Fiber (g)',
        'Sugar (g)',
        'Sat Fat (g)',
        'Water (ml)',
        'Caffeine (mg)',
        'Steps',
        'Burned (kcal)',
        'Weight',
        'Weight Unit',
        'Body Fat (%)',
        'Feeling Tags',
        'Notes'
    ];
    const rows: string[] = [header.map(csvEscapeCell).join(',')];

    for (const date of dates) {
        const log: DayLog | undefined = appState.dailyLogs?.[date];
        const totals: DayTotalsSummary = dayTotals(date);
        const act: ActivityRecord | undefined = appState.activity?.[date];
        const wt: WeightRecord | undefined = weightByDate[date];
        const meas: BodyMeasurementRecord | undefined = measByDate[date];
        const bodyFatVal: number | '' =
            typeof act?.bodyFat === 'number' && Number.isFinite(act.bodyFat)
                ? act.bodyFat
                : typeof meas?.bodyFatPct === 'number' && Number.isFinite(meas.bodyFatPct)
                  ? meas.bodyFatPct
                  : '';
        const waterMl: number =
            typeof dayWaterMl === 'function'
                ? dayWaterMl(date)
                : Math.round((Number(log?.water) || 0) * 1000);
        const cafMg: number =
            typeof dailyCaffeineTotalMg === 'function' ? dailyCaffeineTotalMg(date) : 0;
        const hasAnyData: boolean =
            totals.itemCount > 0 ||
            waterMl > 0 ||
            cafMg > 0 ||
            Boolean(act) ||
            Boolean(wt) ||
            bodyFatVal !== '' ||
            Boolean(log?.notes && log.notes.trim()) ||
            Boolean(log?.feelingTags && log.feelingTags.length);
        if (!hasAnyData) continue;

        const goal: number = dayGoal(date) || Number(appState.targets?.calories) || 2000;
        const row: (string | number)[] = [
            date,
            log?.dayType || 'standard',
            Math.round(totals.calories),
            Math.round(goal),
            Math.round(totals.protein * 10) / 10,
            Math.round(totals.carbs * 10) / 10,
            Math.round(totals.fats * 10) / 10,
            Math.round(totals.fiber * 10) / 10,
            Math.round(totals.sugar * 10) / 10,
            Math.round(totals.saturatedFat * 10) / 10,
            Math.round(waterMl),
            cafMg > 0 ? cafMg : '',
            act?.steps !== undefined ? Math.round(act.steps) : '',
            act?.caloriesOut !== undefined ? Math.round(act.caloriesOut) : '',
            wt ? wt.value : '',
            wt ? wt.unit : '',
            bodyFatVal,
            Array.isArray(log?.feelingTags) ? log.feelingTags.join('; ') : '',
            log?.notes ? log.notes.trim() : ''
        ];
        rows.push(row.map(csvEscapeCell).join(','));
    }

    return rows;
}

function buildNutritionCsv(): string {
    return buildNutritionCsvRows().join('\n');
}

function exportNutritionCsv(): void {
    const rows: string[] = buildNutritionCsvRows();
    const csv: string = rows.join('\n');
    const rowCount: number = Math.max(0, rows.length - 1);
    if (rowCount === 0) {
        showToast('Log at least one meal, weight, or activity day before exporting CSV.', true);
        return;
    }
    const filename: string = `macroflow_nutrition_${localDateKey()}.csv`;
    if (typeof isNativeAndroid === 'function' && isNativeAndroid() && typeof shareOrDownloadFileNative === 'function') {
        void shareOrDownloadFileNative(
            filename,
            csv,
            'text/csv;charset=utf-8',
            `MacroFlow Nutrition Log (${rowCount} days)`
        ).then((ok: boolean): void => {
            if (ok) showToast(`Exported ${rowCount} day${rowCount === 1 ? '' : 's'} to CSV.`);
            else void copyTextWithFallback(csv, 'CSV copied to clipboard.', 'Copy Nutrition CSV');
        });
        return;
    }
    const ok: boolean = downloadFile(filename, csv, 'text/csv;charset=utf-8');
    if (ok) {
        showToast(`Exported ${rowCount} day${rowCount === 1 ? '' : 's'} to CSV.`);
    } else {
        void copyTextWithFallback(csv, 'CSV copied to clipboard.', 'Copy Nutrition CSV');
    }
}

function triggerImport(): void {
    const input = byId<HTMLInputElement>('import-file-input');
    if (!input) return;
    input.value = '';
    input.click();
}

function importData(event: Event): void {
    const target = event.target as HTMLInputElement | null;
    const file: File | undefined = target?.files?.[0];
    if (!file) return;
    const reader: FileReader = new FileReader();
    reader.onload = (e: ProgressEvent<FileReader>): void => {
        let importedState: Partial<AppState> | null = null;
        try {
            importedState = JSON.parse(String(e.target?.result ?? '')) as Partial<AppState>;
        } catch (_err: unknown) {
            showToast('That file is not valid JSON.', true);
            return;
        }
        if (
            !importedState ||
            typeof importedState !== 'object' ||
            (!importedState.dailyLogs && !importedState.targets)
        ) {
            showToast("That file doesn't look like a MacroFlow backup.", true);
            return;
        }
        const days: number = Object.keys(importedState.dailyLogs || {}).length;
        const importedPayload: Partial<AppState> = importedState;
        const doImport = (): void => {
            replaceStateFromImport(importedPayload);
            appState.currentDate = localDateKey();
            applyTheme();
            // Immediately sync Settings inputs so closing Settings never clobbers imported targets/profile
            populateSettingsForm();
            applyInitialUI();
            if (appState.activeTab === 'dashboard') {
                renderDashboardTab();
            } else if (appState.activeTab === 'progress') {
                renderProgressTab();
            }
            showToast('Backup imported.');
        };
        openConfirmDialog({
            title: 'Import backup?',
            message: `Import ${days} logged day${days === 1 ? '' : 's'}? Matching days and settings on this device will be replaced.`,
            confirmLabel: 'Import backup',
            onConfirm: doImport
        });
    };
    reader.readAsText(file);
}

function clearStateData(): void {
    openConfirmDialog({
        title: 'Erase all local data?',
        message: 'This removes every logged food, weigh-in, recipe, and routine in this browser. Export a backup first — this cannot be undone.',
        confirmLabel: 'Erase all data',
        danger: true,
        onConfirm: (): void => {
            safeStorageRemove(LOCAL_STORAGE_KEY);
            void idbClearMirror();
            appState = createDefaultState();
            applyTheme();
            populateSettingsForm();
            applyInitialUI();
            if (isOverlayOpen('modal-settings')) {
                hideOverlay('modal-settings');
            }
            switchTab('nutrition');
            showToast('All local data erased.');
        }
    });
}

function printReport(): void {
    if (isOverlayOpen('modal-settings')) {
        populateSettingsForm();
        hideOverlay('modal-settings');
    }
    switchTab('nutrition');
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
        window.print();
    }
}

// ============================================================================
// Swipe Navigation, Keyboard Escape, Lifecycle Listeners & App Bootstrap
// ============================================================================

let swipeStartX: number = 0;
let swipeStartY: number = 0;
let swipeTracking: boolean = false;
let swipeBound: boolean = false;

function initSwipeNavigation(): void {
    if (
        swipeBound ||
        typeof document === 'undefined' ||
        !document.body ||
        typeof document.body.addEventListener !== 'function'
    ) {
        return;
    }
    swipeBound = true;
    const body: HTMLElement = document.body;
    body.addEventListener(
        'touchstart',
        (e: TouchEvent): void => {
            const t = e.target as any;
            const onBottomNav: boolean = Boolean(t && typeof t.closest === 'function' && t.closest('#bottom-nav'));
            swipeTracking =
                !onBottomNav &&
                overlayStack.length === 0 &&
                appState.activeTab === 'nutrition' &&
                e.touches.length === 1;
            if (e.touches[0]) {
                swipeStartX = e.touches[0].clientX;
                swipeStartY = e.touches[0].clientY;
            }
        },
        { passive: true }
    );
    body.addEventListener(
        'touchend',
        (e: TouchEvent): void => {
            if (!swipeTracking) return;
            swipeTracking = false;
            const touch: Touch | undefined = e.changedTouches[0];
            if (!touch) return;
            const diffX: number = touch.clientX - swipeStartX;
            const diffY: number = touch.clientY - swipeStartY;
            if (Math.abs(diffX) > 90 && Math.abs(diffY) < 50) {
                navigateDate(diffX > 0 ? -1 : 1);
            }
        },
        { passive: true }
    );
}

const OVERLAY_CLOSERS: Readonly<Record<string, () => void>> = {
    'modal-meal-history': () => backMealHistory(),
    'modal-food-search': () => backFromFoodSearch(),
    'modal-food-review': () => closeFoodReview(),
    'modal-ai-results': () => closeAiResults(),
    'modal-describe-meal': () => closeDescribeModal(),
    'modal-vision-confirm': () => closeVisionConfirmModal(),
    'modal-quick-log': () => closeQuickLogModal(),
    'modal-custom-food': () => closeCustomFoodModal(),
    'modal-settings': () => cancelSettingsModal(),
    'modal-nutrition-facts': () => closeNutritionFactsModal(),
    'modal-scanner': () => closeScannerModal(),
    'modal-exercise': () => closeExerciseModal(),
    'modal-save-meal': () => closeSaveMealModal(),
    'modal-health-import': () => closeHealthImport(),
    'modal-health-sync': () => closeHealthSync(),
    'modal-log': () => closeLogSheet(),
    'modal-welcome': () => welcomeStep === 'goals' ? showWelcomeStep('details') : closeWelcome(),
    'modal-omnibox': () => closeOmniboxModal(),
    'modal-recipe-builder': () => closeRecipeBuilderModal(),
    'modal-recurring': () => closeRecurringModal(),
    'modal-meal-planner': () => closeMealPlannerModal(),
    'modal-grocery-list': () => closeGroceryListModal(),
    'modal-fasting-edit': () => closeFastingEditModal(),
    'modal-confirm': () => closeConfirmDialog(),
    'modal-text-copy': () => closeTextCopyModal(),
    'modal-badges': () => closeBadgesSheet()
};

if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('keydown', (event: KeyboardEvent): void => {
        if (event.key !== 'Escape' || overlayStack.length === 0) return;
        const top: string = overlayStack[overlayStack.length - 1];
        const closer: (() => void) | undefined = OVERLAY_CLOSERS[top];
        if (closer) {
            event.preventDefault();
            closer();
        }
    });

    document.addEventListener('visibilitychange', (): void => {
        if (!document.hidden && typeof renderHealthSyncBanner === 'function') {
            renderHealthSyncBanner();
        }
    });

    document.addEventListener('visibilitychange', (): void => {
        if (!isOverlayOpen('modal-scanner')) return;
        if (document.hidden) {
            if (scanner.running) {
                stopScannerCamera();
                scanner.resumeOnShow = true;
            } else if (scanner.stream) {
                scanner.stream.getTracks().forEach((t: MediaStreamTrack): void => t.stop());
                scanner.stream = null;
                scanner.track = null;
            }
        } else if (scanner.resumeOnShow) {
            scanner.resumeOnShow = false;
            void startScannerCamera();
        }
    });
}

if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('offline', (): void =>
        showToast(
            "You're offline — all 14,500+ built-in USDA & global foods, 1,261 barcodes, search & logging still work offline.",
            false
        )
    );
    window.addEventListener('online', (): void => showToast('Back online.'));
}

function applyInitialUI(): void {
    if (!appState.expandedMeals) {
        appState.expandedMeals = { breakfast: true, lunch: true, dinner: true, snacks: true };
    }
    if (!appState.settings) {
        appState.settings = { exerciseAddsToGoal: false, theme: 'system', carbMode: 'total' };
    }
    if (!appState.activity) appState.activity = {};
    if (!Array.isArray(appState.savedMeals)) appState.savedMeals = [];
    if (!Array.isArray(appState.dayTemplates)) appState.dayTemplates = [];
    if (!Array.isArray(appState.groceryList)) appState.groceryList = [];
    if (!Array.isArray(appState.recurringItems)) appState.recurringItems = [];
    if (!Array.isArray(appState.favoriteFoods)) appState.favoriteFoods = [];

    if (typeof syncRecurringItemsForDate === 'function') {
        syncRecurringItemsForDate(appState.currentDate);
    }

    if (appState.onboarded === undefined) {
        appState.onboarded = Object.values(appState.dailyLogs || {}).some((log: DayLog): boolean =>
            Object.values(log?.meals || {}).some(
                (m: FoodItem[] | undefined): boolean => Boolean(m && m.length > 0)
            )
        );
    }

    syncThemeOptionAttributes();
    applyTheme();

    const weightDateInput = domEl('weight-log-date');
    if (weightDateInput) {
        weightDateInput.value = appState.currentDate;
    }

    const progressRange = byId<HTMLSelectElement>('progress-range-seg');
    if (progressRange) progressRange.value = String(appState.progressRange || 30);

    const multiAddInput = domEl('enable-multi-add');
    if (multiAddInput) multiAddInput.checked = Boolean(appState.multiAddEnabled);

    if (typeof setStrengthCheckRating === 'function') {
        setStrengthCheckRating(0);
    }

    syncNavButtons(appState.activeTab || 'nutrition');
    renderAll();
    renderFastingUI();
    calculateStreak();
    if (typeof renderReminderSettingsUI === 'function') {
        renderReminderSettingsUI();
    }
    if (typeof renderAndroidHealthConnectUI === 'function') {
        renderAndroidHealthConnectUI();
    }
    syncAiFeatureVisibility();
}

function registerServiceWorker(): void {
    try {
        if (typeof isNativeCapacitor === 'function' && isNativeCapacitor()) return;
        if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
        const sw = navigator.serviceWorker;
        if (!sw || typeof sw.register !== 'function') return;
        if (typeof location === 'undefined') return;
        const local: boolean = ['localhost', '127.0.0.1'].includes(location.hostname);
        if (location.protocol !== 'https:' && !local) return;
        sw.register('sw.js').catch((err: unknown): void => console.warn('Offline support unavailable:', err));
        sw.ready
            .then((reg: ServiceWorkerRegistration): void => {
                const entries: PerformanceEntry[] =
                    typeof performance !== 'undefined' && typeof performance.getEntriesByType === 'function'
                        ? performance.getEntriesByType('resource')
                        : [];
                const urls: string[] = entries
                    .map((e: PerformanceEntry): string => e.name)
                    .filter((u: string): boolean => /^https:\/\//.test(u));
                if (typeof BARCODE_WASM_URL === 'string') urls.push(BARCODE_WASM_URL);
                if (typeof ZXING_URL === 'string') urls.push(ZXING_URL);
                reg.active?.postMessage({ type: 'precache', urls: [...new Set(urls)] });
            })
            .catch((): void => {});
    } catch (_e: unknown) {
        // Sandboxed iframes without allow-same-origin disallow reading navigator.serviceWorker
    }
}

let onloadWindowListenersBound: boolean = false;
let macroFlowBootstrapped: boolean = false;

function bootstrapMacroFlow(): void {
    if (macroFlowBootstrapped) return;
    macroFlowBootstrapped = true;

    setupLocalStaples();
    const hadSavedState: boolean = loadStateFromLocalStorage();

    // Each new session opens today; historical logs keep their original keys.
    appState.currentDate = localDateKey();

    applyInitialUI();
    if (appState.activeTab && appState.activeTab !== 'nutrition') {
        switchTab(appState.activeTab);
    }

    if (typeof consumeHealthSyncUrlIfPresent === 'function') {
        consumeHealthSyncUrlIfPresent();
    }

    // Open first-run height/weight/goal setup immediately on a brand-new install
    if (!hadSavedState && !appState.onboarded && !isOverlayOpen('modal-welcome')) {
        openWelcome({ autoFocus: false });
    }

    initSwipeNavigation();
    initNavGlassBar();
    initLiquidGlassControls();
    if (typeof initStepperHoldRepeat === 'function') initStepperHoldRepeat();
    registerServiceWorker();
    if (typeof initAndroidNativeRuntime === 'function') {
        initAndroidNativeRuntime();
    }

    // User-idle-aware staggered preload of the 3 offline food archives (61,898 foods) into Rust WASM memory,
    // plus passive scroll/activity timestamps and 60/90/120/144/240Hz display refresh-rate detection.
    if (
        typeof window !== 'undefined' &&
        typeof HTMLElement === 'function' &&
        typeof setTimeout === 'function'
    ) {
        const g: any = window as any;
        let lastInteractionAt = Date.now();
        g.__mfLastUserActivityAt = lastInteractionAt;
        g.__mfLastScrollAt = 0;

        const markInteraction = (): void => {
            const now = Date.now();
            lastInteractionAt = now;
            g.__mfLastUserActivityAt = now;
        };
        const markScroll = (): void => {
            const now = Date.now();
            lastInteractionAt = now;
            g.__mfLastUserActivityAt = now;
            g.__mfLastScrollAt = now;
        };
        if (typeof window.addEventListener === 'function') {
            window.addEventListener('pointerdown', markInteraction, { passive: true, capture: true });
            window.addEventListener('touchstart', markInteraction, { passive: true, capture: true });
            window.addEventListener('input', markInteraction, { passive: true, capture: true });
            window.addEventListener('scroll', markScroll, { passive: true, capture: true });
        }

        // Silent 12-frame refresh-rate probe (60 / 90 / 120 / 144 / 165 / 240Hz) during post-boot idle
        const probeDisplayRefreshRate = (): void => {
            if (typeof requestAnimationFrame !== 'function' || typeof performance === 'undefined') return;
            const deltas: number[] = [];
            let prev = 0;
            const step = (ts: number): void => {
                if (prev > 0) {
                    const dt = ts - prev;
                    if (dt > 2 && dt < 40) deltas.push(dt);
                }
                prev = ts;
                if (deltas.length < 10) {
                    requestAnimationFrame(step);
                } else {
                    deltas.sort((a: number, b: number): number => a - b);
                    const medianMs = deltas[Math.floor(deltas.length / 2)] || 16.67;
                    const rawHz = 1000 / medianMs;
                    const snappedHz =
                        rawHz >= 210 ? 240 : rawHz >= 155 ? 165 : rawHz >= 134 ? 144 : rawHz >= 105 ? 120 : rawHz >= 80 ? 90 : 60;
                    g.__mfRefreshRateHz = snappedHz;
                    if (typeof document !== 'undefined' && document.documentElement?.dataset) {
                        document.documentElement.dataset.refreshTier = snappedHz >= 85 ? 'high' : 'standard';
                    }
                }
            };
            requestAnimationFrame(step);
        };
        setTimeout(probeDisplayRefreshRate, 450);

        const scheduleWhenCalm = (initialDelayMs: number, task: () => void): void => {
            const attempt = (): void => {
                if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
                    setTimeout(attempt, 3000);
                    return;
                }
                const sinceInput = Date.now() - lastInteractionAt;
                if (sinceInput < 2500) {
                    setTimeout(attempt, 2500 - sinceInput + 250);
                    return;
                }
                const ric = (window as any).requestIdleCallback;
                if (typeof ric === 'function') {
                    ric(
                        (): void => {
                            if (Date.now() - lastInteractionAt < 1800) {
                                setTimeout(attempt, 2000);
                                return;
                            }
                            task();
                        },
                        { timeout: 2500 }
                    );
                } else {
                    task();
                }
            };
            setTimeout(attempt, initialDelayMs);
        };
        // Pre-warm the 1,172 built-in packaged SKU index during calm idle so first keystroke pays 0ms build cost
        scheduleWhenCalm(2200, (): void => {
            if (typeof searchAllBuiltinPackagedOffline === 'function') {
                searchAllBuiltinPackagedOffline('milk', 1);
            }
        });
        scheduleWhenCalm(6000, (): void => {
            if (typeof preloadOfflineUsdaArchive === 'function') preloadOfflineUsdaArchive();
        });
        scheduleWhenCalm(9000, (): void => {
            if (typeof loadOfflineWorldNutrientsArchive === 'function' && canLoadOfflineWorldNutrients()) {
                void loadOfflineWorldNutrientsArchive();
            }
        });
        scheduleWhenCalm(12000, (): void => {
            if (typeof loadOfflineGlobalBarcodesArchive === 'function' && canLoadOfflineGlobalBarcodes()) {
                void loadOfflineGlobalBarcodesArchive();
            }
        });
    }

    if (!hadSavedState) {
        void recoverStateFromIndexedDBIfNeeded().then((recovered: boolean): void => {
            if (recovered) {
                appState.currentDate = localDateKey();
                applyInitialUI();
                if (appState.onboarded && isOverlayOpen('modal-welcome')) {
                    closeWelcome();
                }
                if (appState.activeTab && appState.activeTab !== 'nutrition') {
                    switchTab(appState.activeTab);
                }
            }
        });
    }

    if (!onloadWindowListenersBound && typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
        onloadWindowListenersBound = true;

        window.addEventListener('hashchange', (): void => {
            if (typeof consumeHealthSyncUrlIfPresent === 'function') {
                consumeHealthSyncUrlIfPresent();
            }
        });

        if (typeof window.matchMedia === 'function') {
            const scheme: MediaQueryList = window.matchMedia('(prefers-color-scheme: dark)');
            const onSchemeChange = (): void => {
                if (getThemePreference() === 'system') {
                    applyTheme('system');
                }
                renderAll();
                if (appState.activeTab === 'progress') {
                    renderProgressTab();
                } else if (appState.activeTab === 'dashboard') {
                    renderDashboardTab();
                }
            };
            if (typeof scheme.addEventListener === 'function') {
                scheme.addEventListener('change', onSchemeChange);
            }
        }

        let resizeTimer: ReturnType<typeof setTimeout> | null = null;
        window.addEventListener('resize', (): void => {
            syncNavGlassPill(navGlassActiveId || appState.activeTab || 'nutrition', false);
            syncAllLiquidGlassSegs(false);
            if (resizeTimer !== null) clearTimeout(resizeTimer);
            resizeTimer = setTimeout((): void => {
                syncNavGlassPill(navGlassActiveId || appState.activeTab || 'nutrition', false);
                syncAllLiquidGlassSegs(false);
                if (appState.activeTab === 'progress') {
                    if (appState.progressSubTab === 'weight') drawWeightChart();
                    else if (appState.progressSubTab === 'strength') drawStrengthChart();
                    else drawCalorieTrendChart();
                } else if (appState.activeTab === 'dashboard') {
                    renderDashboardTab();
                }
            }, 150);
        });
    }
}

if (typeof window !== 'undefined') {
    window.onload = (): void => {
        bootstrapMacroFlow();
    };
    if (typeof document !== 'undefined' && document.readyState === 'complete') {
        bootstrapMacroFlow();
    } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
        document.addEventListener('DOMContentLoaded', (): void => {
            bootstrapMacroFlow();
        });
    }
}
