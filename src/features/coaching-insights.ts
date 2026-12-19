// MacroFlow v3.0 — Adaptive TDEE Expenditure Coaching, Insights Dashboard, Streaks, Weekly Report & Fasting
// Compiled via `tsconfig.json` (`"outFile": "dist/app.js"`, shared global scope — no ES module syntax).

interface ChartThemeColors {
    readonly kcal: string;
    readonly protein: string;
    readonly carbs: string;
    readonly fat: string;
    readonly burn: string;
    readonly water: string;
    readonly ai: string;
    readonly muted: string;
    readonly text: string;
    readonly grid: string;
    readonly line: string;
    readonly brand: string;
    readonly danger: string;
    readonly warn: string;
}

type KpiItemInput =
    | { label: string; value: string | number; unit?: string; tone?: string }
    | [string, string, string?];

interface DailySeriesEntry {
    key: string;
    date: Date;
    label: string;
    title: string;
    kcal: number;
    protein: number;
    carbs: number;
    fats: number;
    goal: number;
    burned: number | null;
    steps: number | null;
    selected?: boolean;
}

interface CoachingIntakeDayPayload {
    date: string;
    calories: number;
    logged: boolean;
}

interface CoachingEngineRequest {
    baselineTdee: number;
    weightLbs: number;
    heightCm: number;
    bodyFatPct: number | null;
    goal: string;
    dietStyle: string;
    todayKey: string;
    lastCheckInDate: string | null;
    intakeDays: CoachingIntakeDayPayload[];
    weightsKg: { date: string; value: number }[];
}

interface DualLineChartPoint {
    key: string;
    date: string;
    label: string;
    title: string;
    raw: number | null;
    value: number;
    trend: number | null;
}

interface DualLineChartConfig {
    width: number;
    height: number;
    points: DualLineChartPoint[];
    rawColor: string;
    dotColor: string;
    trendColor: string;
    color: string;
    areaOpacity: number;
    fill: boolean;
    goal?: number | null;
    goalLabel?: string;
    yMin?: number;
    minY?: number;
    yMax?: number;
    maxY?: number;
    onTap?: string;
}

// ============================================================================
// Chart Helpers & Theme Color Readers
// ============================================================================

function themeColor(name: string, fallback: string): string {
    try {
        if (typeof document === 'undefined' || typeof getComputedStyle !== 'function') {
            return fallback;
        }
        return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
    } catch (_e) {
        return fallback;
    }
}

const CHART: ChartThemeColors = {
    get kcal(): string {
        return themeColor('--ink-kcal', '#2B7A4B');
    },
    get protein(): string {
        return themeColor('--protein', '#B84A39');
    },
    get carbs(): string {
        return themeColor('--carbs', '#356099');
    },
    get fat(): string {
        return themeColor('--fat', '#A67B2E');
    },
    get burn(): string {
        return themeColor('--burn', '#B8542A');
    },
    get water(): string {
        return themeColor('--water', '#2E7096');
    },
    get ai(): string {
        return themeColor('--ai', '#9A6324');
    },
    get muted(): string {
        return themeColor('--muted', '#6B6862');
    },
    get text(): string {
        return themeColor('--text', '#171614');
    },
    get grid(): string {
        return themeColor('--chart-grid', 'rgba(23,22,20,0.07)');
    },
    get line(): string {
        return themeColor('--carbs', '#356099');
    },
    get brand(): string {
        return themeColor('--ink-kcal', '#2B7A4B');
    },
    get danger(): string {
        return themeColor('--danger', '#B84A39');
    },
    get warn(): string {
        return themeColor('--warn', '#9A6324');
    }
};

function chartWidthOf(targetEl: HTMLElement | null, fallback: number = 330): number {
    const w: number = targetEl
        ? targetEl.clientWidth ||
          (typeof targetEl.getBoundingClientRect === 'function' ? targetEl.getBoundingClientRect().width : 0)
        : 0;
    return Math.max(240, Math.round(w > 0 ? w : fallback));
}

function chartEmpty(icon: string, message: string, action: string = ''): string {
    return `<div class="chart-empty">${svgIcon(icon)}<span>${escapeHTML(message)}</span>${action}</div>`;
}

function kpisHtml(items: KpiItemInput[]): string {
    return items
        .map((item: KpiItemInput): string => {
            if (Array.isArray(item)) {
                const [valHtml, lbl, color] = item;
                return `<div><b${color ? ` style="color:${color}"` : ''}>${valHtml}</b><span>${escapeHTML(lbl)}</span></div>`;
            }
            const rawTone: string = item.tone ? item.tone.trim() : '';
            const colorCss: string = rawTone
                ? rawTone.startsWith('var(') || rawTone.startsWith('#') || rawTone.startsWith('rgb')
                    ? rawTone
                    : `var(--${rawTone})`
                : '';
            const unitHtml: string = item.unit ? `<small>${escapeHTML(item.unit)}</small>` : '';
            return `<div><b${colorCss ? ` style="color:${colorCss}"` : ''}>${item.value}${unitHtml}</b><span>${escapeHTML(item.label)}</span></div>`;
        })
        .join('');
}

function insightsEndDateKey(): string {
    const today: string = localDateKey();
    return appState.currentDate && appState.currentDate <= today ? appState.currentDate : today;
}

function dailySeries(days: number, endKey: string = insightsEndDateKey()): DailySeriesEntry[] {
    const end: Date = new Date(endKey + 'T12:00:00');
    const out: DailySeriesEntry[] = [];
    for (let i: number = days - 1; i >= 0; i--) {
        const d: Date = new Date(end);
        d.setDate(end.getDate() - i);
        const key: string = localDateKey(d);
        const t = dayTotals(key);
        const act: ActivityRecord = appState.activity?.[key] || {};
        out.push({
            key,
            date: d,
            label:
                days <= 7
                    ? d.toLocaleDateString('en-US', { weekday: 'narrow' })
                    : days <= 14
                      ? String(d.getDate())
                      : `${d.getMonth() + 1}/${d.getDate()}`,
            title: d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
            kcal: t.calories,
            protein: t.protein,
            carbs: t.carbs,
            fats: t.fats,
            goal: dayGoal(key),
            burned: act.caloriesOut || null,
            steps: act.steps ?? null
        });
    }
    return out;
}

// ============================================================================
// Adaptive TDEE Coaching Engine & Weekly Check-Ins
// ============================================================================

function coachingConfidenceLabel(conf: CoachingConfidence): string {
    switch (conf) {
        case 'high':
            return 'High accuracy';
        case 'medium':
            return 'Good estimate';
        case 'low':
            return 'Early estimate';
        default:
            return 'Learning';
    }
}

function coachingConfidenceBadgeClass(conf: CoachingConfidence): string {
    switch (conf) {
        case 'high':
            return 'badge brand';
        case 'medium':
            return 'badge ai';
        case 'low':
            return 'badge warn';
        default:
            return 'badge';
    }
}

function getAdaptiveCoachingReport(): AdaptiveExpenditureOutput {
    const profile: BodyProfile = appState.bodyProfile || ({} as BodyProfile);
    const heightInVal: number = Number.isFinite(Number(profile.heightIn)) ? Number(profile.heightIn) : 9;
    const heightCm: number =
        profile.heightCm && Number(profile.heightCm) > 0
            ? Number(profile.heightCm)
            : ftInToCm(profile.heightFt || 5, heightInVal);

    const base: TargetCalculationOutput = computeTargets({
        sex: profile.sex || 'male',
        age: Number(profile.age) || 30,
        heightCm,
        weightLbs: Number(profile.weight) || 165,
        activity: profile.activityLevel || 'moderate',
        goal: profile.goal || 'recomp',
        dietStyle: profile.dietStyle || 'balanced'
    });

    const todayKey: string = localDateKey();
    const todayDate: Date = parseLocalDate(todayKey);
    const intakeDays: CoachingIntakeDayPayload[] = [];
    for (let i: number = 41; i >= 0; i--) {
        const d: Date = localDayOffset(-i, todayDate);
        const date: string = localDateKey(d);
        const log: DayLog | undefined = appState.dailyLogs?.[date];
        let itemCount: number = 0;
        let calories: number = 0;
        if (log && log.meals) {
            for (const items of Object.values(log.meals)) {
                if (!Array.isArray(items)) continue;
                for (const food of items) {
                    if (!food) continue;
                    itemCount++;
                    calories += Number(food.calories) || 0;
                }
            }
        }
        intakeDays.push({
            date,
            calories,
            logged: itemCount > 0
        });
    }

    const weightsKg: { date: string; value: number }[] = weightPointsInUnit(
        appState.weightHistory,
        'kg'
    ).map((p): { date: string; value: number } => ({
        date: p.date,
        value: p.value
    }));

    const weightLbs: number =
        weightsKg.length > 0
            ? weightsKg[weightsKg.length - 1].value * LB_PER_KG
            : Number(profile.weight) || 165;

    const payload: CoachingEngineRequest = {
        baselineTdee: base.tdee,
        weightLbs,
        heightCm,
        bodyFatPct: latestBodyFat()?.value ?? null,
        goal: profile.goal || 'recomp',
        dietStyle: profile.dietStyle || 'balanced',
        todayKey,
        lastCheckInDate: appState.settings?.lastCoachingCheckIn ?? null,
        intakeDays,
        weightsKg
    };

    return computeAdaptiveExpenditure(payload as unknown as AdaptiveExpenditureInput);
}

function hasAnyCoachingSourceData(): boolean {
    if (appState.onboarded) return true;
    if (Array.isArray(appState.weightHistory) && appState.weightHistory.length > 0) return true;
    for (const log of Object.values(appState.dailyLogs || {})) {
        if (!log || !log.meals) continue;
        for (const items of Object.values(log.meals)) {
            if (Array.isArray(items) && items.length > 0) return true;
        }
    }
    return false;
}

function formatCoachingWeeklyRate(report: AdaptiveExpenditureOutput): string {
    const unit: WeightUnit = appState.bodyProfile?.unit === 'kg' ? 'kg' : 'lbs';
    if (report.weighInCount < 2 || report.spanDays < 1) {
        return '';
    }
    const rateInUnit: number = unit === 'kg' ? report.weeklyRateKg : report.weeklyRateKg * LB_PER_KG;
    const sign: string = rateInUnit > 0.005 ? '+' : rateInUnit < -0.005 ? '−' : '';
    return `${sign}${Math.abs(rateInUnit).toFixed(2)} ${unit}/wk`;
}

function isCoachingCheckInDismissed(todayKey: string): boolean {
    const dismissed: string | null | undefined = appState.settings?.coachingDismissedFor;
    if (!dismissed || typeof dismissed !== 'string') return false;
    if (dismissed === todayKey) return true;
    const dismissedDate: Date = parseLocalDate(dismissed);
    const todayDate: Date = parseLocalDate(todayKey);
    if (Number.isNaN(dismissedDate.getTime()) || Number.isNaN(todayDate.getTime())) {
        return false;
    }
    const diffDays: number = Math.round((todayDate.getTime() - dismissedDate.getTime()) / 86400000);
    return diffDays >= 0 && diffDays < 7;
}

function renderTodayCoachingCard(): void {
    const cardEl: HTMLElement | null = byId('today-coaching-card');
    if (!cardEl) return;

    if (!hasAnyCoachingSourceData()) {
        cardEl.classList.add('hidden');
        byId('today-checkin-actions')?.classList.add('hidden');
        return;
    }

    cardEl.classList.remove('hidden');
    const report: AdaptiveExpenditureOutput = getAdaptiveCoachingReport();
    const valEl: HTMLElement | null = byId('today-tdee-val');
    const subEl: HTMLElement | null = byId('today-tdee-sub');
    const actionsEl: HTMLElement | null = byId('today-checkin-actions');
    const acceptBtn: HTMLElement | null = byId('today-checkin-accept');

    const fmt = (n: number): string => Math.round(n).toLocaleString('en-US');
    if (valEl) {
        valEl.innerText = `${fmt(report.estimatedTdee)} kcal`;
    }

    const todayKey: string = localDateKey();
    const showCheckIn: boolean = Boolean(
        report.checkInReady && !isCoachingCheckInDismissed(todayKey)
    );

    if (subEl) {
        if (report.confidence === 'calibrating') {
            if (report.loggedDays === 0 && report.weighInCount === 0) {
                subEl.innerText = 'Log meals & weight to learn your daily burn';
            } else {
                subEl.innerText = `Learning your burn · ${Math.min(report.loggedDays, 4)}/4 food days, ${Math.min(report.weighInCount, 2)}/2 weigh-ins`;
            }
        } else {
            const confLabel: string = coachingConfidenceLabel(report.confidence);
            const rateStr: string = formatCoachingWeeklyRate(report);
            if (showCheckIn) {
                subEl.innerText = `Check-in ready · suggest ${fmt(report.recommended.calories)} kcal`;
            } else {
                subEl.innerText = `${confLabel}${rateStr ? ` · ${rateStr}` : ''}`;
            }
        }
    }

    if (acceptBtn && showCheckIn) {
        acceptBtn.innerText = `Use ${fmt(report.recommended.calories)} kcal`;
    }
    if (actionsEl) {
        actionsEl.classList.toggle('hidden', !showCheckIn);
    }
}

function renderAdaptiveInsightsCard(): void {
    const cardEl: HTMLElement | null = byId('ins-tdee-card');
    if (!cardEl) return;

    const report: AdaptiveExpenditureOutput = getAdaptiveCoachingReport();
    const fmt = (n: number): string => Math.round(n).toLocaleString('en-US');
    const unit: WeightUnit = appState.bodyProfile?.unit === 'kg' ? 'kg' : 'lbs';

    const confEl: HTMLElement | null = byId('ins-tdee-confidence');
    if (confEl) {
        confEl.innerText = coachingConfidenceLabel(report.confidence);
        confEl.className = coachingConfidenceBadgeClass(report.confidence);
    }

    const bannerEl: HTMLElement | null = byId('ins-checkin-banner');
    const showCheckIn: boolean = Boolean(
        report.checkInReady && !isCoachingCheckInDismissed(localDateKey())
    );
    if (bannerEl) {
        bannerEl.classList.toggle('hidden', !showCheckIn);
    }
    const burnPill: any =
        typeof document !== 'undefined' && typeof document.querySelector === 'function'
            ? document.querySelector('#nutrition-jump-strip [data-jump="ins-tdee-card"]')
            : null;
    if (burnPill && burnPill.classList) {
        burnPill.classList.toggle('has-checkin-dot', showCheckIn);
    }

    const kpisEl: HTMLElement | null = byId('ins-tdee-kpis');
    if (kpisEl) {
        const hasRate: boolean = report.weighInCount >= 2 && report.spanDays >= 1;
        const rateVal: number = unit === 'kg' ? report.weeklyRateKg : report.weeklyRateKg * LB_PER_KG;
        const rateSign: string = rateVal > 0.005 ? '+' : rateVal < -0.005 ? '−' : '';
        kpisEl.innerHTML = kpisHtml([
            {
                value: fmt(report.estimatedTdee),
                unit: 'kcal',
                label: 'daily burn',
                tone: 'var(--ai)'
            },
            {
                value: fmt(report.baselineTdee),
                unit: 'kcal',
                label: 'profile estimate'
            },
            {
                value: hasRate ? `${rateSign}${Math.abs(rateVal).toFixed(2)}` : '—',
                unit: hasRate ? `${unit}/wk` : undefined,
                label: 'weight change'
            },
            {
                value: fmt(report.recommended.calories),
                unit: 'kcal',
                label: 'suggested goal',
                tone: 'var(--ink-kcal)'
            }
        ]);
    }

    const chartEl: HTMLElement | null = byId('ins-tdee-chart');
    if (chartEl) {
        if (report.loggedDays < 4 || report.weighInCount < 2 || report.series.length < 2) {
            const msg: string = `Still learning (${Math.min(report.loggedDays, 4)}/4 food days, ${Math.min(report.weighInCount, 2)}/2 weigh-ins). Keep logging meals and weight to unlock your personal burn chart.`;
            chartEl.innerHTML = chartEmpty('activity', msg);
        } else {
            const windowDays: number = Math.max(7, appState.insightsRange || 7);
            const visible: AdaptiveSeriesPoint[] = report.series.slice(-windowDays);
            const points: DualLineChartPoint[] = visible.map((pt: AdaptiveSeriesPoint): DualLineChartPoint => {
                const d: Date = parseLocalDate(pt.date);
                const hasIntake: boolean =
                    typeof pt.intake === 'number' && Number.isFinite(pt.intake) && pt.intake > 0;
                return {
                    key: pt.date,
                    date: pt.date,
                    label: `${d.getMonth() + 1}/${d.getDate()}`,
                    title: `${formatDateShort(pt.date)} · Daily burn ${fmt(pt.tdee)} kcal${hasIntake ? ` · Eaten ${fmt(pt.intake)} kcal` : ''}`,
                    raw: hasIntake ? pt.intake : null,
                    value: hasIntake ? pt.intake : NaN,
                    trend: pt.tdee
                };
            });
            const cfg: DualLineChartConfig = {
                width: chartWidthOf(chartEl),
                height: 132,
                points,
                rawColor: 'var(--ink-kcal)',
                dotColor: 'var(--ink-kcal)',
                trendColor: 'var(--ai)',
                color: 'var(--ai)',
                areaOpacity: 0.11,
                fill: true,
                goal: report.baselineTdee,
                goalLabel: 'Estimate',
                onTap: 'selectInsightsDay'
            };
            chartEl.innerHTML = lineChartSvg(cfg as unknown as LineChartOptions);
        }
    }

    const noteEl: HTMLElement | null = byId('ins-tdee-note');
    if (noteEl) {
        const skippedNote: string =
            report.partialDaysSkipped > 0
                ? ` Skipped ${report.partialDaysSkipped} light day${report.partialDaysSkipped === 1 ? '' : 's'} (< 500 kcal) so incomplete logs don't skew your estimate.`
                : '';
        if (report.confidence === 'calibrating') {
            noteEl.innerText = `Using your profile estimate (${fmt(report.baselineTdee)} kcal/day) while MacroFlow learns your real burn — log 4 food days and 2 weigh-ins to personalize it.${skippedNote}`;
        } else {
            const diff: number = report.deltaFromBaseline;
            const diffText: string =
                diff === 0
                    ? 'matches your profile estimate'
                    : `${diff > 0 ? '+' : '−'}${fmt(Math.abs(diff))} kcal vs profile estimate`;
            const rec: AdaptiveRecommendedTargets = report.recommended;
            noteEl.innerText = `Learned from ${report.loggedDays} food days and ${report.weighInCount} weigh-ins (${diffText}). Suggested daily split: ${rec.protein}g protein · ${rec.carbs}g carbs · ${rec.fats}g fat.${skippedNote}`;
        }
    }
}

function acceptCoachingCheckIn(): void {
    const prevTargets: MacroTargets = JSON.parse(JSON.stringify(appState.targets)) as MacroTargets;
    const prevLastCheckIn: string | null = appState.settings?.lastCoachingCheckIn ?? null;
    const prevDismissed: string | null = appState.settings?.coachingDismissedFor ?? null;

    const report: AdaptiveExpenditureOutput = getAdaptiveCoachingReport();
    const rec: AdaptiveRecommendedTargets = report.recommended;

    appState.targets = {
        ...appState.targets,
        calories: rec.calories,
        protein: rec.protein,
        carbs: rec.carbs,
        fats: rec.fats,
        fiber: rec.fiber ?? appState.targets.fiber,
        sugarMax: rec.sugarMax ?? appState.targets.sugarMax,
        saturatedFatMax: rec.saturatedFatMax ?? appState.targets.saturatedFatMax
    };
    appState.settings = {
        ...(appState.settings || {}),
        lastCoachingCheckIn: localDateKey(),
        coachingDismissedFor: null
    };

    saveStateToLocalStorage();
    renderAll();
    renderTodayCoachingCard();
    renderDashboardTab();
    renderAdaptiveInsightsCard();

    showToast('Targets updated to match your expenditure', false, {
        label: 'Undo',
        onClick: (): void => {
            appState.targets = prevTargets;
            appState.settings = {
                ...(appState.settings || {}),
                lastCoachingCheckIn: prevLastCheckIn,
                coachingDismissedFor: prevDismissed
            };
            saveStateToLocalStorage();
            renderAll();
            renderTodayCoachingCard();
            renderDashboardTab();
            renderAdaptiveInsightsCard();
            showToast('Target update undone.');
        }
    });
}

function dismissCoachingCheckIn(): void {
    const prevDismissed: string | null = appState.settings?.coachingDismissedFor ?? null;
    appState.settings = {
        ...(appState.settings || {}),
        coachingDismissedFor: localDateKey()
    };
    saveStateToLocalStorage();
    renderTodayCoachingCard();
    renderAdaptiveInsightsCard();

    showToast('Weekly check-in dismissed', false, {
        label: 'Undo',
        onClick: (): void => {
            appState.settings = {
                ...(appState.settings || {}),
                coachingDismissedFor: prevDismissed
            };
            saveStateToLocalStorage();
            renderTodayCoachingCard();
            renderAdaptiveInsightsCard();
            showToast('Weekly check-in restored.');
        }
    });
}

// ============================================================================
// Insights Dashboard, Charts, Streaks & Weekly Report
// ============================================================================

function renderDashboardTab(): void {
    const totals = dayTotals();
    const isToday: boolean = appState.currentDate === localDateKey();
    const dayLabelEl = domEl('dash-day-label');
    if (dayLabelEl) {
        dayLabelEl.innerText = isToday ? 'Eaten today' : `Eaten ${formatDateShort(appState.currentDate)}`;
    }
    const calEl = domEl('dash-cal');
    if (calEl) calEl.innerText = Number(totals.calories).toLocaleString('en-US');
    const protEl = domEl('dash-protein');
    if (protEl) protEl.innerText = Math.round(totals.protein);
    const remEl = domEl('dash-remaining');
    if (remEl) remEl.innerText = Math.max(0, dayGoal() - totals.calories).toLocaleString('en-US');

    calculateStreak();
    renderWeeklyReport();
    renderInsightsCharts();
    renderFastingUI();
    applyNutritionSectionFilter(false);
}

interface InsightsWindowInfo {
    readonly days: number;
    readonly startKey: string;
    readonly endKey: string;
    readonly isCustom: boolean;
    readonly rangeLabel: string;
}

function activeInsightsWindow(): InsightsWindowInfo {
    const today: string = localDateKey();
    const defaultEnd: string = insightsEndDateKey();
    const s: AppSettings = appState.settings || {};
    if (s.insightsCustomMode && s.insightsCustomStart && s.insightsCustomEnd) {
        let startKey: string = String(s.insightsCustomStart);
        let endKey: string = String(s.insightsCustomEnd);
        if (startKey > endKey) {
            const tmp = startKey;
            startKey = endKey;
            endKey = tmp;
        }
        const dStart: Date = parseLocalDate(startKey);
        const dEnd: Date = parseLocalDate(endKey);
        const diffDays: number = Math.round((dEnd.getTime() - dStart.getTime()) / 86400000) + 1;
        const clampedDays: number = Math.max(1, Math.min(90, diffDays));
        return {
            days: clampedDays,
            startKey,
            endKey,
            isCustom: true,
            rangeLabel: `${formatDateShort(startKey)} – ${formatDateShort(endKey)}`
        };
    }

    const days: number = [1, 7, 14, 30].includes(Number(appState.insightsRange))
        ? Number(appState.insightsRange)
        : 7;
    const startKey: string = localDateKey(localDayOffset(-(days - 1), parseLocalDate(defaultEnd)));
    const rangeLabel: string =
        days === 1
            ? defaultEnd === today
                ? 'today'
                : formatDateShort(defaultEnd)
            : defaultEnd === today
              ? `last ${days} days`
              : `${days}d ending ${formatDateShort(defaultEnd)}`;
    return { days, startKey, endKey: defaultEnd, isCustom: false, rangeLabel };
}

function setInsightsRange(days: number): void {
    appState.insightsRange = [1, 7, 14, 30].includes(days) ? days : 7;
    appState.settings = {
        ...(appState.settings || {}),
        insightsCustomMode: false
    };
    byId('insights-custom-bar')?.classList.add('hidden');
    renderInsightsCharts();
    renderWeeklyReport();
    saveStateToLocalStorage();
}

function openCustomInsightsRange(): void {
    const bar = byId('insights-custom-bar');
    const startEl = domEl('insights-custom-start');
    const endEl = domEl('insights-custom-end');
    const win = activeInsightsWindow();
    if (startEl && !startEl.value) startEl.value = win.startKey;
    if (endEl && !endEl.value) endEl.value = win.endKey;
    if (bar) {
        const opening: boolean = bar.classList.contains('hidden');
        bar.classList.toggle('hidden', !opening);
    }
    [1, 7, 14, 30].forEach((d: number): void => {
        byId(`insights-range-${d}`)?.classList.remove('is-active');
    });
    byId('insights-range-custom')?.classList.add('is-active');
}

function applyCustomInsightsRange(): void {
    const startVal: string = String(domEl('insights-custom-start')?.value || '').trim();
    const endVal: string = String(domEl('insights-custom-end')?.value || '').trim();
    if (!startVal || !endVal) {
        showToast('Choose both a start date and an end date.', true);
        return;
    }
    appState.settings = {
        ...(appState.settings || {}),
        insightsCustomMode: true,
        insightsCustomStart: startVal <= endVal ? startVal : endVal,
        insightsCustomEnd: startVal <= endVal ? endVal : startVal
    };
    saveStateToLocalStorage();
    renderInsightsCharts();
    renderWeeklyReport();
}

function selectInsightsDay(key: string): void {
    selectDate(key);
}

function renderNutritionPageInsights(): void {
    if (typeof buildNutritionInsights !== 'function' || typeof renderInsightsListInto !== 'function') return;
    const dateKey: string = appState.currentDate;
    const baseItems = buildNutritionInsights(
        dayTotals(dateKey),
        activeTargetsForDate(dateKey),
        computeMicrosForDay(dateKey),
        4
    );
    const patternItems =
        typeof buildFeelingPatternInsights === 'function' ? buildFeelingPatternInsights(30) : [];
    renderInsightsListInto('nutrition-insights-list', [...baseItems, ...patternItems].slice(0, 6));
}

let activeNutritionSection: 'charts' | 'tips' | 'burn' | 'vitamins' = 'charts';

const NUTRITION_SECTION_CARDS: Record<'charts' | 'tips' | 'burn' | 'vitamins', readonly string[]> = {
    charts: ['ins-calories-card', 'ins-macro-split-card', 'ins-protein-card', 'ins-averages-card', 'ins-fasting-card'],
    tips: ['nutrition-insights-card', 'ins-summary-card'],
    burn: ['ins-tdee-card', 'ins-bal-card', 'ins-steps-card'],
    vitamins: ['ins-micro-advisor-card']
};

const NUTRITION_TARGET_TO_SECTION: Record<string, 'charts' | 'tips' | 'burn' | 'vitamins'> = {
    'ins-calories-card': 'charts',
    'ins-macro-split-card': 'charts',
    'ins-protein-card': 'charts',
    'ins-averages-card': 'charts',
    'ins-fasting-card': 'charts',
    'nutrition-insights-card': 'tips',
    'ins-summary-card': 'tips',
    'ins-tdee-card': 'burn',
    'ins-bal-card': 'burn',
    'ins-steps-card': 'burn',
    'ins-micro-advisor-card': 'vitamins'
};

const NUTRITION_SECTION_JUMP_TARGET: Record<'charts' | 'tips' | 'burn' | 'vitamins', string> = {
    charts: 'ins-calories-card',
    tips: 'nutrition-insights-card',
    burn: 'ins-tdee-card',
    vitamins: 'ins-micro-advisor-card'
};

function applyNutritionSectionFilter(animatePill: boolean = false): void {
    const visibleSet = new Set<string>(NUTRITION_SECTION_CARDS[activeNutritionSection] || NUTRITION_SECTION_CARDS.charts);
    Object.values(NUTRITION_SECTION_CARDS).forEach((ids: readonly string[]): void => {
        ids.forEach((id: string): void => {
            const el: any = domEl(id);
            if (!el || !el.classList) return;
            el.classList.toggle('nut-sec-hidden', !visibleSet.has(id));
        });
    });

    const activeJump: string = NUTRITION_SECTION_JUMP_TARGET[activeNutritionSection];
    const strip: any = domEl('nutrition-jump-strip');
    if (strip && typeof strip.querySelectorAll === 'function') {
        Array.from(strip.querySelectorAll('.nutrition-jump-pill')).forEach((btn: any): void => {
            const match: boolean = btn.getAttribute?.('data-jump') === activeJump;
            btn.classList?.toggle('is-active', match);
            btn.setAttribute?.('aria-pressed', String(match));
        });
        if (typeof syncLiquidGlassSeg === 'function') {
            syncLiquidGlassSeg(strip, animatePill);
        }
    }
}

function toggleNutritionCard(cardId: string, forceOpen?: boolean): void {
    const card: any = domEl(cardId);
    if (!card) return;
    const isCollapsed: boolean = card.classList?.contains('is-collapsed') ?? true;
    const nextOpen: boolean = typeof forceOpen === 'boolean' ? forceOpen : isCollapsed;
    card.classList?.toggle('is-collapsed', !nextOpen);
    card.classList?.toggle('is-expanded', nextOpen);
    const bodyMap: Record<string, string> = {
        'ins-averages-card': 'ins-averages-body',
        'ins-summary-card': 'weekly-report',
        'ins-fasting-card': 'ins-fasting-body'
    };
    const toggleMap: Record<string, string> = {
        'ins-averages-card': 'ins-averages-toggle',
        'ins-summary-card': 'ins-summary-toggle',
        'ins-fasting-card': 'ins-fasting-toggle'
    };
    const body: any = bodyMap[cardId] ? domEl(bodyMap[cardId]) : null;
    if (body) body.classList?.toggle('hidden', !nextOpen);
    const btn: any = toggleMap[cardId] ? domEl(toggleMap[cardId]) : null;
    if (btn && typeof btn.setAttribute === 'function') {
        btn.setAttribute('aria-expanded', String(nextOpen));
    }
}

function scrollToNutritionSection(targetId: string): void {
    const mapped: 'charts' | 'tips' | 'burn' | 'vitamins' | undefined = NUTRITION_TARGET_TO_SECTION[targetId];
    const isSectionSwitch: boolean = Boolean(mapped && NUTRITION_SECTION_JUMP_TARGET[mapped] === targetId);
    if (mapped) {
        const changed: boolean = mapped !== activeNutritionSection;
        activeNutritionSection = mapped;
        applyNutritionSectionFilter(true);
        if (changed && mapped === 'burn') {
            renderAdaptiveInsightsCard();
            renderInsightsCharts();
            applyNutritionSectionFilter(false);
        } else if (changed && mapped === 'charts') {
            renderInsightsCharts();
            applyNutritionSectionFilter(false);
        }
    }
    const target: any = domEl(targetId);
    if (target && target.classList?.contains('is-collapsed')) {
        toggleNutritionCard(targetId, true);
    }
    if (target && typeof target.scrollIntoView === 'function') {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    if (isSectionSwitch && typeof document !== 'undefined' && typeof document.querySelector === 'function') {
        const ws: any = document.querySelector('.app-workspace');
        if (ws && typeof ws.scrollTop === 'number') {
            ws.scrollTop = 0;
        }
    }
}

function computeAverageStatsForDays(
    days: number,
    endKey: string
): { loggedDays: number; kcal: number; protein: number; carbs: number; fats: number; fiber: number; waterMl: number } {
    const end: Date = parseLocalDate(endKey);
    let loggedDays = 0;
    let waterDays = 0;
    let kcal = 0;
    let protein = 0;
    let carbs = 0;
    let fats = 0;
    let fiber = 0;
    let waterMl = 0;
    for (let i = 0; i < days; i++) {
        const key: string = localDateKey(localDayOffset(-i, end));
        const t = dayTotals(key);
        if (t.itemCount > 0) {
            loggedDays++;
            kcal += t.calories;
            protein += t.protein;
            carbs += t.carbs;
            fats += t.fats;
            fiber += t.fiber;
        }
        const w: number = typeof dayWaterMl === 'function' ? dayWaterMl(key) : 0;
        if (w > 0) {
            waterDays++;
            waterMl += w;
        }
    }
    return {
        loggedDays,
        kcal: loggedDays ? Math.round(kcal / loggedDays) : 0,
        protein: loggedDays ? Math.round(protein / loggedDays) : 0,
        carbs: loggedDays ? Math.round(carbs / loggedDays) : 0,
        fats: loggedDays ? Math.round(fats / loggedDays) : 0,
        fiber: loggedDays ? Math.round(fiber / loggedDays) : 0,
        waterMl: waterDays ? Math.round(waterMl / waterDays) : 0
    };
}

function renderNutritionalAveragesCard(win: InsightsWindowInfo): void {
    const tbody: HTMLElement | null = byId('ins-averages-tbody');
    if (!tbody) return;
    const sel = computeAverageStatsForDays(win.days, win.endKey);
    const w7 = computeAverageStatsForDays(7, win.endKey);
    const m30 = computeAverageStatsForDays(30, win.endKey);
    const t: MacroTargets = appState.targets;
    const waterGoal: number = typeof waterTargetMl === 'function' ? waterTargetMl() : 2500;
    const fmt = (v: number, unit: string, hasData: boolean): string =>
        hasData ? `${v.toLocaleString('en-US')} <span class="faint">${unit}</span>` : '—';

    const subEl = byId('ins-averages-sub');
    if (subEl) {
        subEl.innerText =
            sel.loggedDays > 0
                ? `Avg ${sel.kcal.toLocaleString('en-US')} kcal · ${sel.protein}g protein (${sel.loggedDays}d)`
                : `7D & 30D averages vs goals`;
    }

    const rows: [string, string, string, string, string, string][] = [
        [
            'Calories',
            'var(--ink-kcal)',
            fmt(sel.kcal, 'kcal', sel.loggedDays > 0),
            fmt(w7.kcal, 'kcal', w7.loggedDays > 0),
            fmt(m30.kcal, 'kcal', m30.loggedDays > 0),
            `${Math.round(t.calories || 2000).toLocaleString('en-US')} kcal`
        ],
        [
            'Protein',
            'var(--protein)',
            fmt(sel.protein, 'g', sel.loggedDays > 0),
            fmt(w7.protein, 'g', w7.loggedDays > 0),
            fmt(m30.protein, 'g', m30.loggedDays > 0),
            `${Math.round(t.protein || 150)} g`
        ],
        [
            'Carbs',
            'var(--carbs)',
            fmt(sel.carbs, 'g', sel.loggedDays > 0),
            fmt(w7.carbs, 'g', w7.loggedDays > 0),
            fmt(m30.carbs, 'g', m30.loggedDays > 0),
            `${Math.round(t.carbs || 200)} g`
        ],
        [
            'Fat',
            'var(--fat)',
            fmt(sel.fats, 'g', sel.loggedDays > 0),
            fmt(w7.fats, 'g', w7.loggedDays > 0),
            fmt(m30.fats, 'g', m30.loggedDays > 0),
            `${Math.round(t.fats || 65)} g`
        ],
        [
            'Dietary Fiber',
            'var(--fiber)',
            fmt(sel.fiber, 'g', sel.loggedDays > 0),
            fmt(w7.fiber, 'g', w7.loggedDays > 0),
            fmt(m30.fiber, 'g', m30.loggedDays > 0),
            `${Math.round(t.fiber || 28)} g`
        ],
        [
            'Water',
            'var(--water)',
            fmt(sel.waterMl, 'ml', sel.waterMl > 0),
            fmt(w7.waterMl, 'ml', w7.waterMl > 0),
            fmt(m30.waterMl, 'ml', m30.waterMl > 0),
            `${waterGoal.toLocaleString('en-US')} ml`
        ]
    ];

    tbody.innerHTML = rows
        .map(
            ([name, dotColor, cSel, c7, c30, cTgt]): string =>
                `<tr>
                    <td><span class="avg-label"><span class="avg-dot" style="background:${dotColor}"></span><b>${escapeHTML(name)}</b></span></td>
                    <td class="text-right num">${cSel}</td>
                    <td class="text-right num">${c7}</td>
                    <td class="text-right num">${c30}</td>
                    <td class="text-right num muted">${cTgt}</td>
                </tr>`
        )
        .join('');
}

function renderInsightsCharts(): void {
    const win: InsightsWindowInfo = activeInsightsWindow();
    const days: number = win.days;
    const endKey: string = win.endKey;

    [1, 7, 14, 30].forEach((d: number): void => {
        byId(`insights-range-${d}`)?.classList.toggle('is-active', !win.isCustom && d === days);
    });
    byId('insights-range-custom')?.classList.toggle('is-active', win.isCustom);
    byId('insights-custom-bar')?.classList.toggle('hidden', !win.isCustom);
    if (win.isCustom) {
        const startEl = domEl('insights-custom-start');
        const endEl = domEl('insights-custom-end');
        if (startEl) startEl.value = win.startKey;
        if (endEl) endEl.value = win.endKey;
    }

    renderNutritionPageInsights();
    renderAdaptiveInsightsCard();
    if (typeof renderMicronutrientAdvisor === 'function') {
        renderMicronutrientAdvisor();
    }
    renderNutritionalAveragesCard(win);

    const today: string = localDateKey();
    const reportTitleEl: HTMLElement | null = byId('weekly-report-title');
    if (reportTitleEl) {
        reportTitleEl.innerText = win.isCustom
            ? win.rangeLabel
            : days === 1
              ? endKey === today
                  ? 'Today summary'
                  : formatDateShort(endKey)
              : endKey === today
                ? `Last ${days} days`
                : `${days} days ending ${formatDateShort(endKey)}`;
    }

    const series: DailySeriesEntry[] = dailySeries(days, endKey).map(
        (d: DailySeriesEntry): DailySeriesEntry => ({
            ...d,
            selected: d.key === appState.currentDate
        })
    );
    const logged: DailySeriesEntry[] = series.filter((d: DailySeriesEntry): boolean => d.kcal > 0);
    const fmt = (n: number): string => Math.round(n).toLocaleString('en-US');
    const avg = (
        list: DailySeriesEntry[],
        field: 'kcal' | 'protein' | 'carbs' | 'fats' | 'burned' | 'steps'
    ): number =>
        list.length > 0
            ? list.reduce((sum: number, d: DailySeriesEntry): number => sum + (Number(d[field]) || 0), 0) /
              list.length
            : 0;

    const rangeText: string = win.rangeLabel;
    const calRangeEl: HTMLElement | null = byId('ins-cal-range');
    if (calRangeEl) calRangeEl.innerText = rangeText;
    const splitRangeEl: HTMLElement | null = byId('ins-split-range');
    if (splitRangeEl) splitRangeEl.innerText = `average, ${rangeText}`;

    // 1. Calories
    const calEl: HTMLElement | null = byId('ins-cal-chart');
    const onTarget: number = logged.filter(
        (d: DailySeriesEntry): boolean => Math.abs(d.kcal - d.goal) <= d.goal * 0.1
    ).length;
    const calKpisEl: HTMLElement | null = byId('ins-cal-kpis');
    if (calKpisEl) {
        calKpisEl.innerHTML = kpisHtml([
            {
                value: logged.length ? fmt(avg(logged, 'kcal')) : '—',
                unit: logged.length ? 'kcal' : undefined,
                label: 'daily avg',
                tone: 'var(--ink-kcal)'
            },
            {
                value: onTarget,
                unit: `/ ${logged.length}`,
                label: 'days on target'
            },
            {
                value: logged.length,
                unit: `/ ${days}`,
                label: 'days logged'
            }
        ]);
    }
    if (calEl) {
        calEl.innerHTML = logged.length
            ? barChartSvg({
                  width: chartWidthOf(calEl),
                  height: 136,
                  bars: series.map((d: DailySeriesEntry): BarChartBar => ({
                      key: d.key,
                      label: d.label,
                      title:
                          d.kcal > 0
                              ? `${d.title} | ${fmt(d.kcal)} / ${fmt(d.goal)} kcal (${Math.round((d.kcal / Math.max(1, d.goal)) * 100)}%) | ${Math.round(d.protein)}g P · ${Math.round(d.carbs)}g C · ${Math.round(d.fats)}g F`
                              : `${d.title} | No meals logged`,
                      selected: d.selected,
                      segments: macroSegments(d)
                  })),
                  goal: appState.targets.calories || 2000,
                  onTap: 'selectInsightsDay'
              })
            : chartEmpty('chart-column', 'Log food to see your daily calories here.');
    }

    // 2. Eaten vs burned (finished days with burn data)
    const balance: DailySeriesEntry[] = series.filter((d: DailySeriesEntry): boolean =>
        Boolean(d.burned && d.kcal > 0 && d.key < today)
    );
    const balCardEl: HTMLElement | null = byId('ins-bal-card');
    const balEl: HTMLElement | null = byId('ins-bal-chart');
    const balKpisEl: HTMLElement | null = byId('ins-bal-kpis');
    byId('ins-bal-legend')?.classList.toggle('hidden', !balance.length);
    if (balCardEl) balCardEl.classList.toggle('is-bal-empty', !balance.length);

    if (balance.length) {
        const net: number = avg(balance, 'kcal') - avg(balance, 'burned');
        if (balKpisEl) {
            balKpisEl.innerHTML = kpisHtml([
                {
                    value: fmt(avg(balance, 'kcal')),
                    unit: 'kcal',
                    label: 'avg eaten',
                    tone: 'var(--ink-kcal)'
                },
                {
                    value: fmt(avg(balance, 'burned')),
                    unit: 'kcal',
                    label: 'avg burned',
                    tone: 'var(--burn)'
                },
                {
                    value: `${net > 0 ? '+' : '−'}${fmt(Math.abs(net))}`,
                    label: net > 0 ? 'surplus / day' : 'deficit / day',
                    tone: net > 0 ? 'var(--fat)' : 'var(--carbs)'
                }
            ]);
        }
        if (balEl) {
            balEl.innerHTML = pairBarChartSvg({
                width: chartWidthOf(balEl),
                height: 132,
                items: series.map((d: DailySeriesEntry): PairBarChartItem => {
                    const eatenVal = d.key < today && d.burned ? d.kcal : 0;
                    const burnedVal = d.key < today ? d.burned || 0 : 0;
                    const diffVal = eatenVal - burnedVal;
                    return {
                        key: d.key,
                        label: d.label,
                        title:
                            burnedVal > 0 && eatenVal > 0
                                ? `${d.title} | Eaten ${fmt(eatenVal)} kcal · Burned ${fmt(burnedVal)} kcal | Net ${diffVal >= 0 ? '+' : '−'}${fmt(Math.abs(diffVal))} kcal`
                                : `${d.title} | No burn data`,
                        selected: d.selected,
                        a: eatenVal,
                        b: burnedVal
                    };
                }),
                colors: ['var(--ink-kcal)', 'var(--burn)'],
                onTap: 'selectInsightsDay'
            });
        }
    } else {
        if (balKpisEl) balKpisEl.innerHTML = '';
        if (balEl) {
            const isAndroid: boolean = typeof isNativeAndroid === 'function' && isNativeAndroid();
            const balPrompt: string = isAndroid
                ? 'Connect Google Health Connect (Samsung Health, Fitbit &amp; Wear OS) to compare calories eaten vs burned.'
                : 'Connect Health / Fitbit to compare calories eaten vs burned.';
            balEl.innerHTML = `<div class="bal-compact-prompt">
                <span class="tiny muted flex-1 min-w-0">${balPrompt}</span>
                <button type="button" class="btn btn-soft btn-sm shrink-0" onclick="syncFromAppleHealth()">${svgIcon('heart-pulse')}<span>Sync</span></button>
            </div>`;
        }
    }

    // 3. Protein
    const proteinTarget: number = appState.targets.protein || 150;
    const proteinTargetEl: HTMLElement | null = byId('ins-protein-target');
    if (proteinTargetEl) proteinTargetEl.innerText = `goal ${proteinTarget} g`;
    const proteinEl: HTMLElement | null = byId('ins-protein-chart');
    const hit: number = logged.filter(
        (d: DailySeriesEntry): boolean => d.protein >= proteinTarget * 0.9
    ).length;
    const proteinKpisEl: HTMLElement | null = byId('ins-protein-kpis');
    if (proteinKpisEl) {
        proteinKpisEl.innerHTML = kpisHtml([
            {
                value: logged.length ? fmt(avg(logged, 'protein')) : '—',
                unit: logged.length ? 'g' : undefined,
                label: 'daily avg',
                tone: 'var(--protein)'
            },
            {
                value: hit,
                unit: `/ ${logged.length}`,
                label: 'days hit goal'
            }
        ]);
    }
    if (proteinEl) {
        proteinEl.innerHTML = logged.length
            ? barChartSvg({
                  width: chartWidthOf(proteinEl),
                  height: 126,
                  bars: series.map((d: DailySeriesEntry): BarChartBar => ({
                      key: d.key,
                      label: d.label,
                      title:
                          d.protein > 0
                              ? `${d.title} | ${Math.round(d.protein)} / ${proteinTarget} g protein (${Math.round((d.protein / Math.max(1, proteinTarget)) * 100)}%)`
                              : `${d.title} | 0 g protein logged`,
                      selected: d.selected,
                      segments: [
                          {
                              value: d.protein,
                              color:
                                  d.protein >= proteinTarget * 0.9
                                      ? 'var(--protein)'
                                      : 'rgba(217, 78, 59, 0.36)'
                          }
                      ]
                  })),
                  goal: proteinTarget,
                  goalLabel: 'Target',
                  fmt: (n: number): string => `${Math.round(n)}`,
                  onTap: 'selectInsightsDay'
              })
            : chartEmpty('dumbbell', 'Log food to see protein by day.');
    }

    // 4. Macro split (average of logged days) vs targets
    const avgP: number = avg(logged, 'protein');
    const avgC: number = avg(logged, 'carbs');
    const avgF: number = avg(logged, 'fats');
    renderMacroPieChart(avgP, avgC, avgF);

    const t: MacroTargets = appState.targets;
    const targetKcal: number = (t.protein || 0) * 4 + (t.carbs || 0) * 4 + (t.fats || 0) * 9;
    const pct = (p: number, c: number, f: number): number[] => {
        const total: number = p * 4 + c * 4 + f * 9;
        return total
            ? [(p * 4) / total, (c * 4) / total, (f * 9) / total].map((x: number): number =>
                  Math.round(x * 100)
              )
            : [0, 0, 0];
    };
    const bar = (vals: number[]): string =>
        `<div class="split-bar">${vals
            .map((v: number, i: number): string =>
                v
                    ? `<div style="width:${v}%;background:${['var(--protein)', 'var(--carbs)', 'var(--fat)'][i]}">${v >= 12 ? `${v}%` : ''}</div>`
                    : ''
            )
            .join('')}</div>`;
    const splitBarsEl: HTMLElement | null = byId('ins-split-bars');
    if (splitBarsEl) {
        splitBarsEl.innerHTML =
            logged.length && targetKcal
                ? `<div class="split-row"><span>You</span>${bar(pct(avgP, avgC, avgF))}</div><div class="split-row"><span>Target</span>${bar(pct(t.protein, t.carbs, t.fats))}</div>`
                : '';
    }

    // 5. Steps
    const withSteps: DailySeriesEntry[] = series.filter(
        (d: DailySeriesEntry): boolean => d.steps !== null && d.steps !== undefined
    );
    byId('ins-steps-card')?.classList.toggle('hidden', !withSteps.length);
    if (withSteps.length) {
        const stepsAvgEl: HTMLElement | null = byId('ins-steps-avg');
        if (stepsAvgEl) stepsAvgEl.innerText = `avg ${fmt(avg(withSteps, 'steps'))} / day`;
        const stepsEl: HTMLElement | null = byId('ins-steps-chart');
        if (stepsEl) {
            stepsEl.innerHTML = barChartSvg({
                width: chartWidthOf(stepsEl),
                height: 120,
                bars: series.map((d: DailySeriesEntry): BarChartBar => ({
                    key: d.key,
                    label: d.label,
                    title: `${d.title} | ${fmt(d.steps || 0)} steps`,
                    selected: d.selected,
                    segments: [{ value: d.steps || 0, color: 'var(--water)' }]
                })),
                goal: 10000,
                goalLabel: '',
                onTap: 'selectInsightsDay'
            });
        }
    }
}

function renderMacroPieChart(pGrams: number, cGrams: number, fGrams: number): void {
    const kcalP: number = pGrams * 4;
    const kcalC: number = cGrams * 4;
    const kcalF: number = fGrams * 9;
    const total: number = kcalP + kcalC + kcalF;
    const pctP: number = total > 0 ? Math.round((kcalP / total) * 100) : 0;
    const pctC: number = total > 0 ? Math.round((kcalC / total) * 100) : 0;
    const pctF: number = total > 0 ? Math.max(0, 100 - pctP - pctC) : 0;

    const pEl = domEl('pie-protein-pct');
    if (pEl) pEl.innerText = pctP;
    const cEl = domEl('pie-carbs-pct');
    if (cEl) cEl.innerText = pctC;
    const fEl = domEl('pie-fats-pct');
    if (fEl) fEl.innerText = pctF;

    const donutEl: HTMLElement | null = byId('ins-split-donut');
    if (donutEl) {
        donutEl.innerHTML = donutSvg(
            [
                { value: kcalP, color: 'var(--protein)' },
                { value: kcalC, color: 'var(--carbs)' },
                { value: kcalF, color: 'var(--fat)' }
            ],
            86,
            13
        );
    }
}

function weeklyReport(endKey: string = localDateKey(), days: number = 7): WeeklyReportSummary {
    const end: Date = new Date(endKey + 'T12:00:00');
    const rows: Record<string, unknown>[] = [];
    for (let i: number = days - 1; i >= 0; i--) {
        const d: Date = new Date(end);
        d.setDate(end.getDate() - i);
        const key: string = localDateKey(d);
        const totals = dayTotals(key);
        rows.push({
            key,
            ...totals,
            goal: dayGoal(key),
            steps: appState.activity?.[key]?.steps,
            burned: appState.activity?.[key]?.caloriesOut,
            exercise: exerciseCaloriesFor(key)
        });
    }
    return rustWasm.weeklyReportFromRows(rows, localDateKey());
}

function renderWeeklyReport(): void {
    const containerEl: HTMLElement | null = byId('weekly-report');
    if (!containerEl) return;

    const win: InsightsWindowInfo = activeInsightsWindow();
    const days: number = win.days;
    const endKey: string = win.endKey;
    const today: string = localDateKey();

    const titleEl: HTMLElement | null = byId('weekly-report-title');
    if (titleEl) {
        titleEl.innerText = win.isCustom
            ? win.rangeLabel
            : days === 1
              ? endKey === today
                  ? 'Today summary'
                  : formatDateShort(endKey)
              : endKey === today
                ? `Last ${days} days`
                : `${days} days ending ${formatDateShort(endKey)}`;
    }

    const r: WeeklyReportSummary = weeklyReport(endKey, days);
    const fmt = (n: number | null | undefined): string => Number(n || 0).toLocaleString('en-US');
    const previewEl: HTMLElement | null = byId('weekly-report-preview');
    if (previewEl) {
        previewEl.innerText =
            r.daysLogged > 0
                ? `${r.daysLogged}/${r.days} days logged · ${fmt(r.avgCalories)} avg kcal`
                : 'No days logged yet';
    }
    const rows: [string, string][] = [
        ['Days logged', `${r.daysLogged} of ${r.days}`],
        [
            'Average intake',
            r.daysLogged ? `${fmt(r.avgCalories)} kcal <span class="faint">/ ${fmt(r.avgGoal)} goal</span>` : '—'
        ],
        ['Days on target', r.daysLogged ? `${r.onTarget}` : '—'],
        [
            'Average protein',
            r.daysLogged ? `${r.avgProtein} g <span class="faint">/ ${appState.targets.protein} g</span>` : '—'
        ]
    ];
    if (r.totalExercise) rows.push(['Exercise', `${fmt(r.totalExercise)} kcal`]);
    if (r.avgSteps !== null && r.avgSteps !== undefined) rows.push(['Average steps', fmt(r.avgSteps)]);
    if (r.avgBalance !== null && r.avgBalance !== undefined) {
        rows.push([
            'Average energy balance',
            `${r.avgBalance > 0 ? '+' : '−'}${fmt(Math.abs(r.avgBalance))} kcal/day <span class="faint">${r.avgBalance > 0 ? 'surplus' : 'deficit'}</span>`
        ]);
    }
    const healthIcon: string =
        typeof isNativeAndroid === 'function' && isNativeAndroid() ? 'heart-pulse' : 'apple';
    containerEl.innerHTML =
        rows.map(([k, v]: [string, string]): string => `<div class="row"><span>${k}</span><span>${v}</span></div>`).join('') +
        (appState.lastHealthSync
            ? `<p class="small faint pt-3 flex items-center gap-1.5">${svgIcon(healthIcon)}<span>${escapeHTML(healthSyncStatusText())}</span></p>`
            : '');
}

function setStreakText(current: number, best: number): void {
    const countEl = domEl('streak-count');
    if (countEl) countEl.innerText = current;
    const bestEl = domEl('streak-best');
    if (bestEl) bestEl.innerText = best;
    const unitEl: HTMLElement | null = byId('streak-unit');
    if (unitEl) unitEl.innerText = current === 1 ? 'day' : 'days';
    const bestUnitEl: HTMLElement | null = byId('streak-best-unit');
    if (bestUnitEl) bestUnitEl.innerText = best === 1 ? ' day' : ' days';
    const railEl = domEl('rail-streak-count');
    if (railEl) railEl.innerText = current;
    const topStreakEl = domEl('topbar-streak-count');
    if (topStreakEl) topStreakEl.innerText = current;
    const topStreakBtn: HTMLElement | null = byId('topbar-streak');
    if (topStreakBtn) {
        topStreakBtn.classList.toggle('hidden', !(current > 0));
        topStreakBtn.setAttribute?.('aria-label', `Logging streak: ${current} ${current === 1 ? 'day' : 'days'}`);
    }
}

function calculateStreak(): void {
    const logDates: string[] = Object.keys(appState.dailyLogs || {})
        .filter((d: string): boolean => {
            const log: DayLog | undefined = appState.dailyLogs[d];
            if (!log) return false;
            return Object.values(log.meals || {}).some((m): boolean => Boolean(m && m.length > 0));
        })
        .sort();

    if (logDates.length === 0) {
        setStreakText(0, appState.bestStreak || 0);
        return;
    }

    const { current: currentStreak, best: maxContig } = rustWasm.calculateStreakMetrics(
        logDates,
        localDateKey()
    );
    const bestStreak: number = Math.max(appState.bestStreak || 0, currentStreak, maxContig);
    appState.bestStreak = bestStreak;
    setStreakText(currentStreak, bestStreak);
}

// ============================================================================
// Upgraded Intermittent Fasting (Insights Ring + Today Card + History & Edit)
// ============================================================================

let fastingTimerInterval: ReturnType<typeof setInterval> | null = null;
let fastingVisibilityBound: boolean = false;

function stopFastingInterval(): void {
    if (fastingTimerInterval !== null) {
        clearInterval(fastingTimerInterval);
        fastingTimerInterval = null;
    }
}

function ensureFastingVisibilityListener(): void {
    if (fastingVisibilityBound || typeof document === 'undefined' || typeof document.addEventListener !== 'function') {
        return;
    }
    fastingVisibilityBound = true;
    document.addEventListener('visibilitychange', (): void => {
        if (document.hidden) {
            stopFastingInterval();
        } else if (appState?.fasting?.isFasting) {
            updateFastingTime();
            if (fastingTimerInterval === null) {
                fastingTimerInterval = setInterval(updateFastingTime, 1000);
            }
        }
    });
}

function renderFastingHistoryList(): void {
    const listEl: HTMLElement | null = byId('fasting-history-list');
    if (!listEl) return;
    const history: FastRecord[] = Array.isArray(appState.fasting?.history)
        ? appState.fasting.history
              .slice()
              .sort((a: FastRecord, b: FastRecord): number =>
                  String(b?.endDate || '').localeCompare(String(a?.endDate || ''))
              )
        : [];
    if (history.length === 0) {
        listEl.innerHTML = '';
        return;
    }
    listEl.innerHTML = history
        .slice(0, 5)
        .map((rec: FastRecord): string => {
            const endKey: string = localDateKey(new Date(rec.endDate));
            const rawComp: number = Number(rec.completedHours);
            const rawTgt: number = Number(rec.targetHours);
            const compH: number = Number.isFinite(rawComp) && rawComp >= 0 ? rawComp : 0;
            const tgtH: number = Number.isFinite(rawTgt) && rawTgt > 0 ? rawTgt : 16;
            const reached: boolean = compH >= tgtH;
            return `<div class="row"><span>${escapeHTML(formatDateShort(endKey))}</span><span><b style="color:${reached ? 'var(--brand)' : 'var(--text)'}">${compH.toFixed(1)} h</b> <span class="faint">/ ${tgtH} h</span></span></div>`;
        })
        .join('');
}

function renderFastingUI(): void {
    ensureFastingVisibilityListener();
    if (!appState.fasting) {
        appState.fasting = { isFasting: false, startDate: null, targetHours: 16, history: [] };
    }
    if (!Array.isArray(appState.fasting.history)) {
        appState.fasting.history = [];
    }

    const targetHours: number = Number(appState.fasting.targetHours) || 16;
    const selectEl = domEl('fasting-target-select') as HTMLSelectElement | null;
    if (selectEl) selectEl.value = String(targetHours);

    const pRing = domEl('fasting-progress-ring');
    const pPct = byId('fasting-percent-display');
    const pStatus = byId('fasting-status-text');
    const pTime = byId('fasting-time-display');
    const toggleBtn = byId('fasting-toggle-btn');
    const insEditBtn = byId('fasting-edit-start-btn');
    const compactSub = byId('fasting-compact-summary');
    const quickBtn = byId('fasting-quick-btn');
    const protoLabel = targetHours === 24 ? '24h' : `${targetHours}:${24 - targetHours}`;

    const todayBadge = byId('today-fasting-badge');
    const todayTime = byId('today-fasting-time');
    const todayBtn = byId('today-fasting-btn');
    const todayEditBtn = byId('today-fasting-edit');

    if (!appState.fasting.isFasting) {
        stopFastingInterval();
        if (pRing && pRing.style) pRing.style.strokeDashoffset = 213.6;
        if (pPct) pPct.innerText = '0%';
        if (pStatus) {
            pStatus.innerText = 'Eating window';
            pStatus.style.color = 'var(--brand)';
        }
        if (pTime) pTime.innerText = '00h 00m 00s';
        if (toggleBtn) {
            toggleBtn.innerText = 'Start fast';
            toggleBtn.className = 'btn btn-primary btn-block mt-4';
        }
        if (insEditBtn) insEditBtn.classList.add('hidden');
        if (compactSub) compactSub.innerText = `${protoLabel} · Ready to start`;
        if (quickBtn) {
            quickBtn.innerText = 'Start fast';
            quickBtn.className = 'btn btn-primary btn-sm shrink-0';
        }

        if (todayBadge) {
            todayBadge.innerText = 'Eating window';
            todayBadge.className = 'badge';
        }
        if (todayTime) todayTime.innerText = `00h 00m · ${targetHours}h goal`;
        if (todayBtn) todayBtn.innerText = 'Start fast';
        if (todayEditBtn) todayEditBtn.classList.add('hidden');
    } else {
        if (pStatus) {
            pStatus.innerText = 'Fasting';
            pStatus.style.color = 'var(--ai)';
        }
        if (toggleBtn) {
            toggleBtn.innerText = 'End fast';
            toggleBtn.className = 'btn btn-soft btn-block mt-4';
        }
        if (insEditBtn) insEditBtn.classList.remove('hidden');
        if (compactSub) compactSub.innerText = `${protoLabel} · Fasting now`;
        if (quickBtn) {
            quickBtn.innerText = 'End fast';
            quickBtn.className = 'btn btn-soft btn-sm shrink-0';
        }
        toggleNutritionCard('ins-fasting-card', true);

        if (todayBtn) todayBtn.innerText = 'End fast';
        if (todayEditBtn) todayEditBtn.classList.remove('hidden');

        updateFastingTime();
        const isDocHidden: boolean = typeof document !== 'undefined' && Boolean(document.hidden);
        if (fastingTimerInterval === null && !isDocHidden) {
            fastingTimerInterval = setInterval(updateFastingTime, 1000);
        }
    }

    renderFastingHistoryList();
}

function toggleFastingState(): void {
    if (!appState.fasting) {
        appState.fasting = { isFasting: false, startDate: null, targetHours: 16, history: [] };
    }
    if (!appState.fasting.isFasting) {
        appState.fasting.isFasting = true;
        appState.fasting.startDate = new Date().toISOString();
        showToast('Fast started. Stay hydrated!');
    } else {
        const endIso: string = new Date().toISOString();
        if (appState.fasting.startDate) {
            const elapsedMs: number =
                new Date(endIso).getTime() - new Date(appState.fasting.startDate).getTime();
            const completedHours: number = elapsedMs / 3600000;
            if (Number.isFinite(completedHours) && completedHours >= 0.5) {
                const rec: FastRecord = {
                    startDate: appState.fasting.startDate,
                    endDate: endIso,
                    targetHours: Number(appState.fasting.targetHours) || 16,
                    completedHours: Math.round(completedHours * 10) / 10
                };
                const existing: FastRecord[] = Array.isArray(appState.fasting.history)
                    ? appState.fasting.history.slice()
                    : [];
                existing.unshift(rec);
                existing.sort((a: FastRecord, b: FastRecord): number => b.endDate.localeCompare(a.endDate));
                appState.fasting.history = existing.slice(0, 20);
            }
        }
        appState.fasting.isFasting = false;
        appState.fasting.startDate = null;
        stopFastingInterval();
        showToast('Fast ended. Nice work.');
    }
    renderFastingUI();
    saveStateToLocalStorage();
}

function changeFastingProtocol(val: string | number): void {
    if (!appState.fasting) {
        appState.fasting = { isFasting: false, startDate: null, targetHours: 16, history: [] };
    }
    appState.fasting.targetHours = parseInt(String(val), 10) || 16;
    renderFastingUI();
    saveStateToLocalStorage();
}

function updateFastingTime(): void {
    if (!appState.fasting?.isFasting || !appState.fasting.startDate) return;
    const targetHours: number = Number(appState.fasting.targetHours) || 16;
    const totalSec: number = Math.max(
        0,
        Math.floor((new Date().getTime() - new Date(appState.fasting.startDate).getTime()) / 1000)
    );
    const pad2 = (n: number): string => String(n).padStart(2, '0');
    const hh: string = pad2(Math.floor(totalSec / 3600));
    const mm: string = pad2(Math.floor((totalSec % 3600) / 60));
    const ss: string = pad2(totalSec % 60);

    const timeEl: HTMLElement | null = byId('fasting-time-display');
    if (timeEl) timeEl.innerText = `${hh}h ${mm}m ${ss}s`;

    const pct: number = Math.min(100, (totalSec / (targetHours * 3600)) * 100);
    const pctRounded: number = Math.round(pct);
    const pctEl: HTMLElement | null = byId('fasting-percent-display');
    if (pctEl) pctEl.innerText = `${pctRounded}%`;

    const ringEl = domEl('fasting-progress-ring');
    if (ringEl && ringEl.style) {
        ringEl.style.strokeDashoffset = 213.6 - (pct / 100) * 213.6;
    }

    const todayTimeEl: HTMLElement | null = byId('today-fasting-time');
    if (todayTimeEl) {
        todayTimeEl.innerText = `${hh}h ${mm}m / ${targetHours}h`;
    }
    const todayBadgeEl: HTMLElement | null = byId('today-fasting-badge');
    if (todayBadgeEl) {
        todayBadgeEl.innerText = pct >= 100 ? 'Goal reached' : `Active · ${pctRounded}%`;
        todayBadgeEl.className = pct >= 100 ? 'badge brand' : 'badge ai';
    }
}

function parseFastingStartInput(rawAnswer: string, nowMs: number = Date.now()): number | null {
    const trimmed: string = String(rawAnswer || '').trim();
    if (!trimmed) return null;

    const clockMatch: RegExpExecArray | null = /^(\d{1,2}):(\d{2})$/.exec(trimmed);
    if (clockMatch) {
        const hh: number = Number(clockMatch[1]);
        const mm: number = Number(clockMatch[2]);
        if (hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59) {
            const candidate: Date = new Date(nowMs);
            candidate.setHours(hh, mm, 0, 0);
            if (candidate.getTime() > nowMs) {
                candidate.setDate(candidate.getDate() - 1);
            }
            return candidate.getTime();
        }
        return null;
    }

    if (/^\d+(\.\d+)?$/.test(trimmed)) {
        const hoursAgo: number = parseFloat(trimmed);
        if (Number.isFinite(hoursAgo) && hoursAgo >= 0 && hoursAgo <= 168) {
            return nowMs - Math.round(hoursAgo * 3600000);
        }
        return null;
    }

    const parsed: Date = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime()) && parsed.getTime() <= nowMs) {
        return parsed.getTime();
    }
    return null;
}

function openFastingEditModal(): void {
    if (!appState.fasting?.isFasting || !appState.fasting.startDate) {
        showToast('Start a fast first to adjust its start time.', true);
        return;
    }
    const nowMs: number = Date.now();
    const curStartMs: number = new Date(appState.fasting.startDate).getTime();
    const curHoursAgo: number = Math.max(0, Math.round(((nowMs - curStartMs) / 3600000) * 10) / 10);

    const curEl = byId('fasting-edit-current');
    if (curEl) {
        const startLabel: string = new Date(curStartMs).toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit'
        });
        curEl.innerText = `Currently started at ${startLabel} (${curHoursAgo}h ago).`;
    }

    const inputEl = domEl('fasting-edit-input');
    if (inputEl) inputEl.value = String(curHoursAgo || 1);

    const protoEl = domEl('fasting-edit-protocol');
    if (protoEl) protoEl.value = String(appState.fasting.targetHours || 16);

    previewFastingEditModal();
    showOverlay('modal-fasting-edit');
    if (prefersPointer()) inputEl?.focus?.();
}

function closeFastingEditModal(): void {
    hideOverlay('modal-fasting-edit');
}

function presetFastingEditInput(val: string): void {
    const inputEl = domEl('fasting-edit-input');
    if (inputEl) inputEl.value = val;
    previewFastingEditModal();
}

function previewFastingEditModal(): void {
    const previewEl = byId('fasting-edit-preview');
    const saveBtn = domEl('fasting-edit-save-btn');
    const raw: string = String(domEl('fasting-edit-input')?.value || '').trim();
    const targetH: number = parseInt(String(domEl('fasting-edit-protocol')?.value || '16'), 10) || 16;
    const nowMs: number = Date.now();
    const startMs: number | null = parseFastingStartInput(raw, nowMs);

    if (!previewEl) return;
    if (startMs === null || startMs > nowMs) {
        previewEl.innerText = 'Enter hours ago (like 2.5) or 24-hour clock time (like 20:30).';
        previewEl.style.color = 'var(--danger)';
        if (saveBtn) saveBtn.disabled = true;
        return;
    }

    const elapsedH: number = Math.max(0, (nowMs - startMs) / 3600000);
    const startDate = new Date(startMs);
    const goalDate = new Date(startMs + targetH * 3600000);
    const fmtClock = (d: Date): string =>
        d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    previewEl.style.color = '';
    previewEl.innerText = `Start ${fmtClock(startDate)} (${elapsedH.toFixed(1)}h elapsed) · Goal ${targetH}h ends ${fmtClock(goalDate)}`;
    if (saveBtn) saveBtn.disabled = false;
}

function applyFastingEditModal(): void {
    const raw: string = String(domEl('fasting-edit-input')?.value || '').trim();
    const targetH: number = parseInt(String(domEl('fasting-edit-protocol')?.value || '16'), 10) || 16;
    if (appState.fasting) {
        appState.fasting.targetHours = targetH;
    }
    const ok: boolean = applyFastingStartInput(raw);
    if (ok) {
        closeFastingEditModal();
    }
}

function applyFastingStartInput(rawAnswer: string): boolean {
    if (!appState.fasting?.isFasting || !appState.fasting.startDate) {
        showToast('Start a fast first to adjust its start time.', true);
        return false;
    }
    const nowMs: number = Date.now();
    const newStartMs: number | null = parseFastingStartInput(rawAnswer, nowMs);
    if (newStartMs === null || newStartMs > nowMs) {
        showToast('Enter hours ago (like 2.5) or a 24-hour time (like 20:30).', true);
        return false;
    }
    appState.fasting.startDate = new Date(newStartMs).toISOString();
    renderFastingUI();
    saveStateToLocalStorage();
    showToast('Fast updated.');
    return true;
}

function editFastingStartTime(customInput?: string | number): void {
    if (!appState.fasting?.isFasting || !appState.fasting.startDate) {
        showToast('Start a fast first to adjust its start time.', true);
        return;
    }

    if (customInput !== undefined && customInput !== null) {
        applyFastingStartInput(String(customInput).trim());
        return;
    }

    if (typeof document !== 'undefined' && document.getElementById('modal-fasting-edit')) {
        openFastingEditModal();
        return;
    }

    // Non-DOM test harness fallback: backdate start by 1 hour.
    const nowMs: number = Date.now();
    const curStartMs: number = new Date(appState.fasting.startDate).getTime();
    const curHoursAgo: number = Math.max(0, Math.round(((nowMs - curStartMs) / 3600000) * 10) / 10);
    applyFastingStartInput(String(curHoursAgo + 1));
}
