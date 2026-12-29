// MacroFlow v3.0 — Progress (Weight CRUD, Unit-Safe Stats, Strength SVG Chart, Calorie Trends)
// & Apple Health Shortcut / Multi-Format File Import (.zip, .csv, .json, .txt, .xml)
// Compiled via `tsconfig.json` (`"outFile": "dist/app.js"`, shared global scope — no ES module syntax).

interface WeeklyAverageRow {
    label: string;
    avg: number;
    diff: number | null;
}

interface HealthImportOptions {
    caloriesKind?: string | null;
    weightUnit?: string | null;
}

interface HealthBannerInfo {
    mode: 'setup' | 'sync';
    sub: string;
}

interface HealthStateSnapshot {
    activity: Record<string, ActivityRecord>;
    weightHistory: WeightRecord[];
    exercise: Record<string, ExerciseEntry[] | null>;
    water?: Record<string, number | undefined>;
    lastHealthImport: HealthSyncRecord | null;
    lastHealthSync: HealthSyncRecord | null;
}

type HealthImportableSummary = MergedHealthSummary | ShortcutPayloadSummary;

// ============================================================================
// Progress Sub-Tabs, Weight CRUD & Unit-Safe Calculations
// ============================================================================

function activeWeightUnit(): WeightUnit {
    return appState.bodyProfile?.unit === 'kg' ? 'kg' : 'lbs';
}

function syncUnitPill(containerId: string, activeVal: string): void {
    const box: any = domEl(containerId);
    if (!box || typeof box.querySelectorAll !== 'function') return;
    Array.from(box.querySelectorAll('button[data-unit]') || []).forEach((btn: any): void => {
        const on: boolean = btn.getAttribute?.('data-unit') === activeVal;
        btn.classList?.toggle('is-active', on);
        btn.setAttribute?.('aria-pressed', on ? 'true' : 'false');
    });
}

function switchAppWeightUnit(nextUnit: WeightUnit): void {
    const target: WeightUnit = nextUnit === 'kg' ? 'kg' : 'lbs';
    const prev: WeightUnit = activeWeightUnit();
    if (prev === target) {
        syncUnitPill('prog-weight-unit-seg', target);
        syncUnitPill('lift-weight-unit-seg', target);
        return;
    }
    const convertInput = (id: string): void => {
        const el = domEl(id) as HTMLInputElement | null;
        if (!el) return;
        const v: number = parseFloat(String(el.value || ''));
        if (Number.isFinite(v) && v > 0) {
            el.value = String(Math.round(weightToUnit(v, prev, target) * 10) / 10);
        }
        if (el.dataset) el.dataset.unit = target;
    };
    appState.bodyProfile.unit = target;
    if (typeof appState.goalWeight === 'number' && Number.isFinite(appState.goalWeight) && appState.goalWeight > 0) {
        appState.goalWeight = Math.round(weightToUnit(appState.goalWeight, prev, target) * 10) / 10;
    }
    convertInput('weight-log-input');
    convertInput('goal-weight-input');
    convertInput('lift-weight-input');

    const sel = domEl('settings-weight-unit') as HTMLSelectElement | null;
    if (sel) sel.value = target;

    saveStateToLocalStorage();
    renderProgressTab(true);
    if (typeof previewLift1RM === 'function') previewLift1RM();
    if (typeof renderAll === 'function') renderAll();
    showToast(`Switched weight units to ${target}.`);
}

function toggleAppWeightUnit(): void {
    switchAppWeightUnit(activeWeightUnit() === 'kg' ? 'lbs' : 'kg');
}

function toggleProgressCard(cardId: string, forceOpen?: boolean): void {
    const card: any = domEl(cardId);
    if (!card) return;
    const isCollapsed: boolean = card.classList?.contains('is-collapsed') ?? true;
    const nextOpen: boolean = typeof forceOpen === 'boolean' ? forceOpen : isCollapsed;
    card.classList?.toggle('is-collapsed', !nextOpen);
    card.classList?.toggle('is-expanded', nextOpen);
    const bodyMap: Record<string, string> = {
        'goal-simulator-card': 'goal-simulator-body',
        'weight-history-card': 'weight-history-body',
        'weekly-averages-card': 'weekly-averages-body',
        'strength-history-card': 'strength-history-body'
    };
    const toggleMap: Record<string, string> = {
        'goal-simulator-card': 'goal-simulator-toggle',
        'weight-history-card': 'weight-history-toggle',
        'weekly-averages-card': 'weekly-averages-toggle',
        'strength-history-card': 'strength-history-toggle'
    };
    const body: any = bodyMap[cardId] ? domEl(bodyMap[cardId]) : null;
    if (body) body.classList?.toggle('hidden', !nextOpen);
    const btn: any = toggleMap[cardId] ? domEl(toggleMap[cardId]) : null;
    if (btn && typeof btn.setAttribute === 'function') {
        btn.setAttribute('aria-expanded', String(nextOpen));
    }
    if (nextOpen && typeof syncAllLiquidGlassSegs === 'function') {
        syncAllLiquidGlassSegs(false);
    }
}

function nudgeWeightLogInput(delta: number): void {
    const input = domEl('weight-log-input') as HTMLInputElement | null;
    if (!input) return;
    const unit: WeightUnit = activeWeightUnit();
    const pts = weightPointsInUnit(appState.weightHistory, unit);
    const lastVal: number =
        pts.length > 0
            ? pts[pts.length - 1].value
            : weightToUnit(appState.bodyProfile?.weight || 165, 'lbs', unit);
    let base: number = delta === 0 ? lastVal : parseFloat(String(input.value || ''));
    if (!Number.isFinite(base) || base <= 0) {
        base = lastVal;
    }
    const next: number = Math.max(20, Math.round((base + delta) * 10) / 10);
    input.value = next.toFixed(1);
}

function setProgressSubTab(sub: string): void {
    const validSub: string = ['weight', 'strength', 'calories'].includes(sub) ? sub : 'weight';
    appState.progressSubTab = validSub;
    (['weight', 'strength', 'calories'] as const).forEach((key: string): void => {
        const isSelected: boolean = key === validSub;
        const btn: HTMLElement | null = byId(`sub-tab-${key}-btn`);
        if (btn) {
            btn.classList.toggle('is-active', isSelected);
            if (typeof btn.setAttribute === 'function') {
                btn.setAttribute('aria-selected', isSelected ? 'true' : 'false');
            }
        }
        byId(`sub-panel-${key}`)?.classList.toggle('hidden', !isSelected);
    });

    calculateWeightStats();
    calculateStrengthStats();
    if (validSub === 'weight') {
        renderProgressTab();
    } else if (validSub === 'strength') {
        renderStrengthSubTab();
    } else {
        renderCalorieTrends();
    }
    if (typeof syncAllLiquidGlassSegs === 'function') {
        syncAllLiquidGlassSegs(true);
    }
    if (typeof document !== 'undefined' && typeof document.querySelector === 'function') {
        const ws: any = document.querySelector('.app-workspace');
        if (ws && typeof ws.scrollTop === 'number') ws.scrollTop = 0;
    }
    saveStateToLocalStorage();
}

function chooseProgressRange(value: string): void {
    setProgressRange(Number(value));
}

function setProgressRange(val: number): void {
    appState.progressRange = val;
    const range = byId<HTMLSelectElement>('progress-range-seg');
    if (range) range.value = String(val);
    setProgressSubTab(appState.progressSubTab || 'weight');
}

function setWeighInFrequency(val: number | string): void {
    appState.weighInFrequency = parseInt(String(val), 10) || 7;
    renderProgressTab();
    saveStateToLocalStorage();
}

function logCurrentWeight(): void {
    const input = domEl('weight-log-input') as HTMLInputElement | null;
    if (!input) return;
    const val: number = parseFloat(String(input.value || ''));
    if (!Number.isFinite(val) || val <= 0) {
        showToast('Enter a valid weight.', true);
        return;
    }

    const dateInput = domEl('weight-log-date') as HTMLInputElement | null;
    const rawDate: string = String(dateInput?.value || '').trim();
    const date: string = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
        ? rawDate
        : appState.currentDate || localDateKey();

    const unit: WeightUnit = activeWeightUnit();
    const roundedVal: number = Math.round(val * 100) / 100;

    appState.weightHistory = (appState.weightHistory || []).filter(
        (x: WeightRecord): boolean => x.date !== date
    );
    appState.weightHistory.push({
        date,
        value: roundedVal,
        unit,
        source: 'manual'
    });
    appState.weightHistory.sort((a: WeightRecord, b: WeightRecord): number =>
        a.date.localeCompare(b.date)
    );

    if (date === localDateKey()) {
        const lbs: number = weightToUnit(roundedVal, unit, 'lbs');
        appState.bodyProfile.weight = Math.round(lbs * 10) / 10;
    }

    input.value = '';
    saveStateToLocalStorage();
    renderProgressTab();
    renderTodayCoachingCard();
    if (appState.activeTab === 'dashboard') {
        renderDashboardTab();
    }
    showToast(`Weight logged: ${roundedVal} ${unit}`);
}

function editWeightEntry(dateKey: string): void {
    const rec: WeightRecord | undefined = (appState.weightHistory || []).find(
        (x: WeightRecord): boolean => x.date === dateKey
    );
    if (!rec) return;

    const unit: WeightUnit = activeWeightUnit();
    const converted: number = Math.round(weightRecordInUnit(rec, unit) * 10) / 10;

    const dateInput = domEl('weight-log-date') as HTMLInputElement | null;
    if (dateInput) dateInput.value = rec.date;

    const weightInput = domEl('weight-log-input') as HTMLInputElement | null;
    if (weightInput) {
        weightInput.value = String(converted);
        if (typeof weightInput.focus === 'function') {
            weightInput.focus();
        }
    }
    const card: any = domEl('log-weight-card');
    if (card && typeof card.scrollIntoView === 'function') {
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
}

function deleteWeightEntry(dateKey: string): void {
    const existing: WeightRecord | undefined = (appState.weightHistory || []).find(
        (x: WeightRecord): boolean => x.date === dateKey
    );
    if (!existing) return;

    const backup: WeightRecord = { ...existing };
    appState.weightHistory = (appState.weightHistory || []).filter(
        (x: WeightRecord): boolean => x.date !== dateKey
    );
    saveStateToLocalStorage();
    renderProgressTab();
    renderTodayCoachingCard();
    if (appState.activeTab === 'dashboard') {
        renderDashboardTab();
    }

    showToast('Weigh-in removed.', false, {
        label: 'Undo',
        onClick: (): void => {
            appState.weightHistory = (appState.weightHistory || []).filter(
                (x: WeightRecord): boolean => x.date !== backup.date
            );
            appState.weightHistory.push(backup);
            appState.weightHistory.sort((a: WeightRecord, b: WeightRecord): number =>
                a.date.localeCompare(b.date)
            );
            saveStateToLocalStorage();
            renderProgressTab();
            renderTodayCoachingCard();
            if (appState.activeTab === 'dashboard') {
                renderDashboardTab();
            }
            showToast('Weigh-in restored.');
        }
    });
}

function renderWeightHistoryList(): void {
    const listEl: HTMLElement | null = byId('weight-history-list');
    const summaryEl: HTMLElement | null = byId('weight-history-summary');
    if (!listEl) return;
    listEl.innerHTML = '';

    const unit: WeightUnit = activeWeightUnit();
    const sortedDesc: WeightRecord[] = (appState.weightHistory || [])
        .filter((r: WeightRecord): boolean =>
            Boolean(r && typeof r.date === 'string' && Number.isFinite(Number(r.value)) && Number(r.value) > 0)
        )
        .slice()
        .sort((a: WeightRecord, b: WeightRecord): number => b.date.localeCompare(a.date));

    if (sortedDesc.length === 0) {
        if (summaryEl) summaryEl.innerText = 'No weigh-ins logged yet';
        listEl.innerHTML = '<p class="state-msg">No weigh-ins logged yet.</p>';
        return;
    }

    const latestVal: number = Math.round(weightRecordInUnit(sortedDesc[0], unit) * 10) / 10;
    if (summaryEl) {
        summaryEl.innerText = `${sortedDesc.length} weigh-in${sortedDesc.length === 1 ? '' : 's'} · Latest ${latestVal.toFixed(1)} ${unit}`;
    }

    const isAppleOrigin: boolean = Boolean(
        appState.lastHealthSync || appState.lastHealthImport?.origin === 'apple-health'
    );

    sortedDesc.forEach((rec: WeightRecord): void => {
        const valInUnit: number = Math.round(weightRecordInUnit(rec, unit) * 10) / 10;
        const badgeHtml: string =
            rec.source === 'import'
                ? `<span class="badge">${isAppleOrigin ? 'Apple Health' : 'Import'}</span>`
                : '';

        const row: HTMLElement = document.createElement('div');
        row.className = 'log-item';
        row.innerHTML = `
            <div class="flex-1 min-w-0">
                <div class="flex items-center gap-2">
                    <b class="small num">${valInUnit.toFixed(1)} ${unit}</b>
                    ${badgeHtml}
                </div>
                <p class="tiny muted mt-0.5">${escapeHTML(formatDateShort(rec.date))}</p>
            </div>
            <div class="flex items-center gap-1">
                <button type="button" class="icon-btn weight-edit-btn" aria-label="Edit weigh-in on ${escapeHTML(rec.date)}" title="Edit weigh-in">${svgIcon('pen')}</button>
                <button type="button" class="entry-del weight-del-btn" aria-label="Delete weigh-in on ${escapeHTML(rec.date)}" title="Delete weigh-in">${svgIcon('trash-can')}</button>
            </div>
        `;
        const editBtn = row.querySelector('.weight-edit-btn') as HTMLElement | null;
        if (editBtn) {
            editBtn.onclick = (): void => editWeightEntry(rec.date);
        }
        const delBtn = row.querySelector('.weight-del-btn') as HTMLElement | null;
        if (delBtn) {
            delBtn.onclick = (): void => deleteWeightEntry(rec.date);
        }
        listEl.appendChild(row);
    });
}

function rangeCutoffKey(): string {
    return localDateKey(localDayOffset(-(appState.progressRange || 30)));
}

function getFilteredWeightHistory(): WeightRecord[] {
    const cutoff: string = rangeCutoffKey();
    const unit: WeightUnit = activeWeightUnit();
    return (appState.weightHistory || [])
        .filter((x: WeightRecord): boolean =>
            Boolean(x && x.date >= cutoff && Number.isFinite(Number(x.value)) && Number(x.value) > 0)
        )
        .slice()
        .sort((a: WeightRecord, b: WeightRecord): number => a.date.localeCompare(b.date))
        .map((item: WeightRecord): WeightRecord => ({
            ...item,
            value: Math.round(weightRecordInUnit(item, unit) * 100) / 100,
            unit
        }));
}

function drawWeightChart(): void {
    const chartEl: HTMLElement | null = byId('weight-chart');
    if (!chartEl) return;

    const unit: WeightUnit = activeWeightUnit();
    const all: { date: string; value: number; source?: string }[] = weightPointsInUnit(
        appState.weightHistory,
        unit
    );
    const trendAll: number[] = weightTrend(all);
    const cutoff: string = rangeCutoffKey();
    const indices: number[] = all
        .map((_p, i: number): number => i)
        .filter((i: number): boolean => all[i].date >= cutoff);
    const pts: { date: string; value: number; trend: number }[] = indices.map(
        (i: number): { date: string; value: number; trend: number } => ({
            date: all[i].date,
            value: all[i].value,
            trend: trendAll[i]
        })
    );

    const kpisEl: HTMLElement | null = byId('weight-kpis');
    const goal: number | null = Number(appState.goalWeight) || null;
    byId('weight-goal-legend')?.classList.toggle('hidden', !goal);
    byId('weight-trend-card')?.classList.toggle('needs-data', pts.length < 2);

    if (pts.length < 2) {
        if (kpisEl) kpisEl.innerHTML = '';
        const rateEl: HTMLElement | null = byId('weight-trend-rate');
        if (rateEl) {
            rateEl.innerText = '';
            rateEl.classList.add('hidden');
        }
        const gpEmpty: HTMLElement | null = byId('weight-goal-progress');
        if (gpEmpty) gpEmpty.classList.add('hidden');
        renderBodyFatLine();
        chartEl.innerHTML = chartEmpty('weight-scale', pts.length === 1
            ? 'Add a weigh-in on another day to see your trend.'
            : 'Log your weight on two days in this period to see your trend.');
        return;
    }

    const first = pts[0];
    const last = pts[pts.length - 1];
    const spanDays: number = Math.max(
        1,
        Math.round(
            (new Date(last.date + 'T12:00:00').getTime() - new Date(first.date + 'T12:00:00').getTime()) /
                86400000
        )
    );
    const rate: number = ((last.trend - first.trend) / spanDays) * 7;
    const sign = (v: number): string => (v > 0 ? '+' : v < 0 ? '−' : '');

    const rateEl: HTMLElement | null = byId('weight-trend-rate');
    if (rateEl) {
        const rateText = spanDays >= 7 ? `${sign(rate)}${Math.abs(rate).toFixed(1)} ${unit}/wk` : '';
        rateEl.innerText = rateText;
        rateEl.classList.toggle('hidden', !rateText);
    }

    if (kpisEl) {
        const kpiList: KpiItemInput[] = [
            {
                value: last.trend.toFixed(1),
                unit,
                label: 'Trend weight',
                tone: 'var(--ink-kcal)'
            },
            {
                value: `${sign(last.trend - first.trend)}${Math.abs(last.trend - first.trend).toFixed(1)}`,
                unit,
                label: 'Change'
            }
        ];
        if (goal) {
            kpiList.push({
                value: Math.abs(last.trend - goal).toFixed(1),
                unit,
                label: 'To goal'
            });
        }
        kpisEl.innerHTML = kpisHtml(kpiList);
    }

    const gpEl: HTMLElement | null = byId('weight-goal-progress');
    if (gpEl) {
        const allWeightPts = weightPointsInUnit(appState.weightHistory, unit);
        const startW: number = allWeightPts.length > 0 ? allWeightPts[0].value : first.value;
        const curW: number = last.value;
        if (goal !== null && Math.abs(startW - goal) >= 0.2) {
            const rawPct: number = ((startW - curW) / (startW - goal)) * 100;
            const pct: number = Math.max(0, Math.min(100, Math.round(rawPct)));
            gpEl.innerHTML = `
                <div class="prog-goal-meta tiny">
                    <span class="muted">Start <b class="num">${startW.toFixed(1)}</b></span>
                    <span class="prog-goal-pct num">${pct >= 100 ? 'Goal reached!' : `${pct}% there`}</span>
                    <span class="muted">Goal <b class="num">${goal.toFixed(1)} ${unit}</b></span>
                </div>
                <div class="prog-goal-track" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Progress toward goal weight">
                    <div class="prog-goal-fill" style="width:${Math.max(4, pct)}%"></div>
                </div>
            `;
            gpEl.classList.remove('hidden');
        } else {
            gpEl.classList.add('hidden');
        }
    }
    renderBodyFatLine();

    const width: number = chartWidthOf(chartEl);
    const height: number = 150;
    const padL: number = 38;
    const padR: number = 10;
    const padT: number = 16;
    const padB: number = 22;
    const w: number = width - padL - padR;
    const h: number = height - padT - padB;

    const projPts: { date: string; value: number }[] =
        typeof getActiveGoalProjectionPoints === 'function' ? getActiveGoalProjectionPoints(unit) : [];
    const projLegend: HTMLElement | null = byId('weight-proj-legend');
    const hasProj: boolean = projPts.length >= 2 && Boolean(goal);
    if (projLegend) projLegend.classList.toggle('hidden', !hasProj);

    const values: number[] = pts.flatMap((p): number[] => [p.value, p.trend]);
    const showGoal: boolean = Boolean(
        goal !== null && (hasProj || Math.abs(goal - last.trend) <= Math.max(5, last.trend * 0.08))
    );
    if (showGoal && goal !== null) values.push(goal);
    if (hasProj) {
        // Plot up to the next 8 weeks of forecast cleanly alongside history
        projPts.slice(0, 9).forEach(pp => values.push(pp.value));
    }

    let lo: number = Math.min(...values);
    let hi: number = Math.max(...values);
    const padY: number = Math.max(0.5, (hi - lo) * 0.15);
    lo -= padY;
    hi += padY;

    const projSlice: { date: string; value: number }[] = hasProj ? projPts.slice(0, 9) : [];
    const endDateForAxis: string =
        projSlice.length >= 2 && projSlice[projSlice.length - 1].date > last.date
            ? projSlice[projSlice.length - 1].date
            : last.date;

    const t0: number = new Date(first.date + 'T12:00:00').getTime();
    const t1: number = new Date(endDateForAxis + 'T12:00:00').getTime();
    const x = (d: string): number =>
        padL + ((new Date(d + 'T12:00:00').getTime() - t0) / Math.max(1, t1 - t0)) * w;
    const y = (v: number): number => padT + h - ((v - lo) / (hi - lo)) * h;

    let svg: string = `<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" aria-hidden="true">
        <defs><linearGradient id="weight-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--ink-kcal)" stop-opacity=".18"/><stop offset="1" style="stop-color:var(--ink-kcal)" stop-opacity="0"/></linearGradient></defs>`;
    [0, 0.5, 1].forEach((t: number): void => {
        const v: number = lo + (hi - lo) * t;
        const yy: number = svgNum(y(v));
        svg += `<line class="grid" x1="${padL}" x2="${width - padR}" y1="${yy}" y2="${yy}"/><text x="${padL - 6}" y="${yy + 3.5}" text-anchor="end">${v.toFixed(1)}</text>`;
    });

    const line: string = pts
        .map((p, i: number): string => `${i ? 'L' : 'M'}${svgNum(x(p.date))},${svgNum(y(p.trend))}`)
        .join('');
    svg += `<path d="${line}L${svgNum(x(last.date))},${svgNum(padT + h)}L${svgNum(x(first.date))},${svgNum(padT + h)}Z" fill="url(#weight-fill)"/>`;
    if (showGoal && goal !== null) {
        svg += rustWasm.goalLineSvg({ width, padL, padR, y: y(goal), label: `Goal ${goal}` });
    }
    if (projSlice.length >= 2) {
        const projPath: string = [
            `M${svgNum(x(last.date))},${svgNum(y(last.trend))}`,
            ...projSlice
                .slice(1)
                .map(pp => `L${svgNum(x(pp.date))},${svgNum(y(pp.value))}`)
        ].join('');
        svg += `<path d="${projPath}" fill="none" stroke="var(--fat)" stroke-width="2" stroke-dasharray="5 4" stroke-linecap="round"/>`;
    }
    pts.forEach((p): void => {
        svg += `<circle cx="${svgNum(x(p.date))}" cy="${svgNum(y(p.value))}" r="2.75" fill="var(--carbs)" fill-opacity=".8"/>`;
    });
    svg += `<path d="${line}" fill="none" stroke="var(--ink-kcal)" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>`;
    svg += `<circle cx="${svgNum(x(last.date))}" cy="${svgNum(y(last.trend))}" r="4.5" fill="var(--ink-kcal)" stroke="var(--surface)" stroke-width="2"/>`;
    svg += `<text x="${padL}" y="${height - 6}">${escapeHTML(formatDateShort(first.date))}</text><text x="${width - padR}" y="${height - 6}" text-anchor="end">${escapeHTML(formatDateShort(endDateForAxis))}</text>`;
    chartEl.innerHTML = svg + '</svg>';
}

function calculateWeightStats(): void {
    const data: WeightRecord[] = getFilteredWeightHistory();
    const summaryEl: HTMLElement | null = byId('weight-change-summary');
    const subEl: HTMLElement | null = byId('weight-change-sub');
    if (!summaryEl) return;
    if (data.length < 2) {
        summaryEl.innerText = '--';
        summaryEl.style.color = '';
        if (subEl) subEl.innerText = 'Log 2+ weigh-ins to see trend';
        return;
    }
    const diff: number = data[data.length - 1].value - data[0].value;
    const unit: WeightUnit = activeWeightUnit();
    summaryEl.innerHTML = `${diff > 0 ? '+' : diff < 0 ? '−' : ''}${Math.abs(diff).toFixed(1)} <small>${unit}</small>`;
    summaryEl.style.color = diff < 0 ? 'var(--ink-kcal)' : diff > 0 ? 'var(--protein)' : '';

    if (subEl) {
        const allPts = weightPointsInUnit(appState.weightHistory, unit);
        const trendAll = weightTrend(allPts);
        const cutoff = rangeCutoffKey();
        const idxs = allPts.map((_, i) => i).filter(i => allPts[i].date >= cutoff);
        if (idxs.length >= 2) {
            const tFirst = trendAll[idxs[0]];
            const tLast = trendAll[idxs[idxs.length - 1]];
            const tDiff = tLast - tFirst;
            const spanDays = Math.max(
                1,
                Math.round(
                    (new Date(allPts[idxs[idxs.length - 1]].date + 'T12:00:00').getTime() -
                        new Date(allPts[idxs[0]].date + 'T12:00:00').getTime()) /
                        86400000
                )
            );
            const rate = (tDiff / spanDays) * 7;
            const sgn = (v: number): string => (v > 0.01 ? '+' : v < -0.01 ? '−' : '');
            const rateStr = spanDays >= 7 ? ` · ${sgn(rate)}${Math.abs(rate).toFixed(1)} ${unit}/wk` : '';
            subEl.innerText = `Trend: ${sgn(tDiff)}${Math.abs(tDiff).toFixed(1)} ${unit}${rateStr}`;
        } else {
            subEl.innerText = `${data.length} weigh-ins in range`;
        }
    }
}

function renderWeeklyAveragesTable(): void {
    const table: HTMLElement | null = byId('weekly-averages-table-body');
    const summaryEl: HTMLElement | null = byId('weekly-averages-summary');
    if (!table) return;
    table.innerHTML = '';

    const data: WeightRecord[] = getFilteredWeightHistory();
    if (data.length === 0) {
        if (summaryEl) summaryEl.innerText = 'Week-by-week weight averages';
        table.innerHTML =
            '<tr><td colspan="3" class="text-center muted" style="padding:20px">No weigh-ins in this period.</td></tr>';
        return;
    }

    const grouped: Record<string, { label: string; values: number[] }> = {};
    const order: string[] = [];

    data.forEach((item: WeightRecord): void => {
        const date: Date = new Date(item.date + 'T12:00:00');
        const sun: Date = new Date(date);
        sun.setDate(date.getDate() - date.getDay());
        const sat: Date = new Date(sun);
        sat.setDate(sun.getDate() + 6);
        const key: string = localDateKey(sun);
        if (!grouped[key]) {
            grouped[key] = {
                label: `${sun.getMonth() + 1}/${sun.getDate()} – ${sat.getMonth() + 1}/${sat.getDate()}`,
                values: []
            };
            order.push(key);
        }
        grouped[key].values.push(item.value);
    });

    const rows: WeeklyAverageRow[] = order
        .sort()
        .map((key: string): WeeklyAverageRow => {
            const vals: number[] = grouped[key].values;
            const avgVal: number = vals.reduce((a: number, b: number): number => a + b, 0) / vals.length;
            return { label: grouped[key].label, avg: avgVal, diff: null };
        });

    rows.forEach((row: WeeklyAverageRow, i: number): void => {
        row.diff = i > 0 ? row.avg - rows[i - 1].avg : null;
    });

    const unit: WeightUnit = activeWeightUnit();
    if (summaryEl && rows.length > 0) {
        const latest: WeeklyAverageRow = rows[rows.length - 1];
        const diffStr: string =
            latest.diff !== null
                ? ` (${latest.diff > 0 ? '+' : latest.diff < 0 ? '−' : ''}${Math.abs(latest.diff).toFixed(1)} ${unit})`
                : '';
        summaryEl.innerText = `Latest week ${latest.avg.toFixed(1)} ${unit}${diffStr}`;
    }
    rows
        .slice()
        .reverse()
        .forEach((row: WeeklyAverageRow): void => {
            const tr: HTMLElement = document.createElement('tr');
            const color: string =
                row.diff === null
                    ? 'var(--faint)'
                    : row.diff < 0
                      ? 'var(--brand)'
                      : row.diff > 0
                        ? 'var(--protein)'
                        : 'var(--muted)';
            tr.innerHTML = `
                <td class="muted">${escapeHTML(row.label)}</td>
                <td class="text-center"><b>${row.avg.toFixed(1)}</b> <span class="faint tiny">${unit}</span></td>
                <td class="text-right" style="color:${color};font-weight:700">${row.diff === null ? '—' : `${row.diff > 0 ? '+' : ''}${row.diff.toFixed(1)}`}</td>
            `;
            table.appendChild(tr);
        });
}

// ============================================================================
// Strength Check-In & Responsive SVG Line Chart
// ============================================================================

let activeStrengthRating: number = 0;

function setStrengthCheckRating(val: number): void {
    activeStrengthRating = val;
    byId('strength-btn-up')?.classList.toggle('is-active', val === 1);
    byId('strength-btn-same')?.classList.toggle('is-active', val === 0);
    byId('strength-btn-down')?.classList.toggle('is-active', val === -1);
}

function saveStrengthCheckIn(): void {
    const notesInput = domEl('strength-check-notes') as HTMLTextAreaElement | null;
    const notes: string = String(notesInput?.value || '').trim();
    const date: string = appState.currentDate || localDateKey();

    if (!appState.strengthHistory) appState.strengthHistory = [];
    appState.strengthHistory = appState.strengthHistory.filter(
        (x: StrengthRecord): boolean => x.date !== date
    );
    appState.strengthHistory.push({ date, rating: activeStrengthRating, notes });
    appState.strengthHistory.sort((a: StrengthRecord, b: StrengthRecord): number =>
        a.date.localeCompare(b.date)
    );

    if (notesInput) notesInput.value = '';
    setStrengthCheckRating(0);
    showToast('Strength check-in saved.');
    renderStrengthSubTab();
    saveStateToLocalStorage();
}

function getFilteredStrengthHistory(): StrengthRecord[] {
    const cutoff: string = rangeCutoffKey();
    return (appState.strengthHistory || [])
        .filter((x: StrengthRecord): boolean => Boolean(x && x.date >= cutoff))
        .slice()
        .sort((a: StrengthRecord, b: StrengthRecord): number => a.date.localeCompare(b.date));
}

function renderStrengthSubTab(): void {
    if (typeof renderLiftTracker === 'function') {
        renderLiftTracker();
    }
    const list: HTMLElement | null = byId('strength-inputs-list');
    const summaryEl: HTMLElement | null = byId('strength-history-summary');
    if (!list) return;
    list.innerHTML = '';

    const data: StrengthRecord[] = getFilteredStrengthHistory();
    byId('strength-trend-card')?.classList.toggle('hidden', data.length < 2);
    calculateStrengthStats();
    drawStrengthChart();

    if (data.length === 0) {
        if (summaryEl) summaryEl.innerText = 'No check-ins in this period yet';
        list.innerHTML = '<p class="state-msg">No check-ins in this period yet.</p>';
        return;
    }

    if (summaryEl) {
        const ups: number = data.filter((x: StrengthRecord): boolean => x.rating === 1).length;
        summaryEl.innerText = `${data.length} check-in${data.length === 1 ? '' : 's'} · ${Math.round((ups / data.length) * 100)}% stronger`;
    }

    data
        .slice()
        .reverse()
        .forEach((item: StrengthRecord): void => {
            const div: HTMLElement = document.createElement('div');
            div.className = 'log-item';
            const label: [string, string] =
                item.rating === 1
                    ? ['Stronger', 'brand']
                    : item.rating === -1
                      ? ['Weaker', 'warn']
                      : ['Same', ''];
            div.innerHTML = `
                <div class="flex-1 min-w-0">
                    <div class="flex items-center gap-2"><b class="small">${escapeHTML(formatDateShort(item.date))}</b><span class="badge ${label[1]}">${label[0]}</span></div>
                    <p class="small muted mt-1">${escapeHTML(item.notes || 'No notes')}</p>
                </div>
                <button type="button" class="entry-del strength-del" aria-label="Delete check-in">${svgIcon('trash-can')}</button>
            `;
            const delBtn = div.querySelector('.strength-del') as HTMLElement | null;
            if (delBtn) {
                delBtn.onclick = (): void => removeStrengthCheck(item.date);
            }
            list.appendChild(div);
        });
}

function removeStrengthCheck(date: string): void {
    appState.strengthHistory = (appState.strengthHistory || []).filter(
        (x: StrengthRecord): boolean => x.date !== date
    );
    showToast('Check-in removed.');
    renderStrengthSubTab();
    saveStateToLocalStorage();
}

function calculateStrengthStats(): void {
    const data: StrengthRecord[] = getFilteredStrengthHistory();
    const summaryEl: HTMLElement | null = byId('strength-change-summary');
    const subEl: HTMLElement | null = byId('strength-change-sub');
    if (!summaryEl) return;
    if (data.length === 0) {
        const lifts: LiftEntry[] = Array.isArray(appState.liftHistory) ? appState.liftHistory : [];
        if (lifts.length > 0) {
            const unit: WeightUnit = activeWeightUnit();
            let bestLift: LiftEntry = lifts[0];
            let best1RM: number = 0;
            lifts.forEach((entry: LiftEntry): void => {
                const wInUnit: number = weightToUnit(entry.weight, entry.unit || unit, unit);
                const reps: number = Math.max(1, entry.reps || 1);
                const est: number =
                    typeof liftEntry1RMInUnit === 'function'
                        ? liftEntry1RMInUnit(entry, unit)
                        : reps <= 1
                          ? Math.round(wInUnit * 10) / 10
                          : Math.round(wInUnit * (1 + Math.min(36, reps) / 30) * 10) / 10;
                if (est > best1RM) {
                    best1RM = est;
                    bestLift = entry;
                }
            });
            summaryEl.innerHTML = `${lifts.length} <small>lift${lifts.length === 1 ? '' : 's'}</small>`;
            if (subEl) {
                subEl.innerText = `Best ${bestLift.lift}: ${best1RM.toFixed(1)} ${unit} est. max`;
            }
            return;
        }
        summaryEl.innerText = '--';
        if (subEl) subEl.innerText = 'Log a lift or workout feel';
        return;
    }
    const ups: number = data.filter((x: StrengthRecord): boolean => x.rating === 1).length;
    summaryEl.innerHTML = `${Math.round((ups / data.length) * 100)}% <small>stronger</small>`;
    if (subEl) {
        subEl.innerText = `${ups} of ${data.length} check-in${data.length === 1 ? '' : 's'} stronger`;
    }
}

function drawStrengthChart(): void {
    const chartEl: HTMLElement | null = byId('strength-chart');
    if (!chartEl) return;

    const data: StrengthRecord[] = getFilteredStrengthHistory();
    if (data.length < 2) {
        chartEl.innerHTML = chartEmpty('dumbbell', 'Add two or more check-ins to see a trend.');
        return;
    }

    const ratingName = (r: number): string =>
        r > 0 ? 'Stronger (+1)' : r < 0 ? 'Weaker (−1)' : 'Same (0)';
    const points: DualLineChartPoint[] = data.map((item: StrengthRecord): DualLineChartPoint => {
        const d: Date = parseLocalDate(item.date);
        const clampedRating: number = Math.max(-1, Math.min(1, Number(item.rating) || 0));
        return {
            key: item.date,
            date: item.date,
            label: `${d.getMonth() + 1}/${d.getDate()}`,
            title: `${formatDateShort(item.date)} · ${ratingName(clampedRating)}${item.notes ? ` — ${item.notes}` : ''}`,
            raw: clampedRating,
            value: clampedRating,
            trend: clampedRating
        };
    });

    const cfg: DualLineChartConfig = {
        width: chartWidthOf(chartEl),
        height: 130,
        points,
        rawColor: 'var(--brand)',
        dotColor: 'var(--brand)',
        trendColor: 'var(--brand)',
        color: 'var(--brand)',
        areaOpacity: 0.12,
        fill: true,
        goal: 0,
        goalLabel: 'Same',
        yMin: -1,
        minY: -1,
        yMax: 1,
        maxY: 1
    };

    chartEl.innerHTML = lineChartSvg(cfg as unknown as LineChartOptions);
}

let lastProgressTabSig = '';

function computeProgressTabRenderSig(): string {
    const unit: WeightUnit = activeWeightUnit();
    const wh = Array.isArray(appState.weightHistory) ? appState.weightHistory : [];
    const lastW = wh.length > 0 ? wh[wh.length - 1] : null;
    const prevW = wh.length > 1 ? wh[wh.length - 2] : null;
    const sh = Array.isArray(appState.strengthHistory) ? appState.strengthHistory : [];
    const lastS = sh.length > 0 ? sh[sh.length - 1] : null;
    const lifts = Array.isArray(appState.liftHistory) ? appState.liftHistory : [];
    const lastLift = lifts.length > 0 ? lifts[lifts.length - 1] : null;
    const meas = Array.isArray(appState.measurementHistory) ? appState.measurementHistory : [];
    const lastMeas = meas.length > 0 ? meas[meas.length - 1] : null;
    const theme =
        typeof document !== 'undefined' && document.documentElement?.dataset
            ? String(document.documentElement.dataset.theme || '')
            : '';
    const t = appState.targets || ({} as any);
    return [
        appState.currentDate || '',
        appState.progressSubTab || 'weight',
        unit,
        theme,
        `${appState.goalWeight || ''}:${appState.weighInFrequency || 7}:${appState.bodyProfile?.weight || ''}:${appState.bodyProfile?.tapeUnit || ''}`,
        `${t.calories || 0}:${t.protein || 0}`,
        `${wh.length}:${lastW?.date || ''}:${lastW?.value ?? ''}:${lastW?.unit || ''}:${prevW?.value ?? ''}`,
        `${sh.length}:${lastS?.date || ''}:${lastS?.rating ?? ''}`,
        `${lifts.length}:${lastLift?.date || ''}:${lastLift?.lift || ''}:${lastLift?.weight || ''}:${lastLift?.reps || ''}`,
        `${meas.length}:${lastMeas?.date || ''}:${lastMeas?.waist || ''}:${lastMeas?.bodyFatPct ?? ''}`
    ].join('|');
}

function renderProgressTab(force = false): void {
    const sig: string = computeProgressTabRenderSig();
    if (!force && sig === lastProgressTabSig) {
        return;
    }
    lastProgressTabSig = sig;

    calculateWeightStats();
    calculateStrengthStats();
    renderWeightHistoryList();
    renderWeeklyAveragesTable();

    const unit: WeightUnit = activeWeightUnit();
    const wUnitLbl: HTMLElement | null = byId('weight-input-unit-label');
    if (wUnitLbl) wUnitLbl.innerText = unit;
    const gUnitLbl: HTMLElement | null = byId('goal-weight-unit-label');
    if (gUnitLbl) gUnitLbl.innerText = unit;
    syncUnitPill('prog-weight-unit-seg', unit);
    syncUnitPill('lift-weight-unit-seg', unit);

    const allWeightPts = weightPointsInUnit(appState.weightHistory, unit);
    const lastPt = allWeightPts.length > 0 ? allWeightPts[allWeightPts.length - 1] : null;
    byId('weight-nudge-chips')?.classList.toggle('hidden', !lastPt);
    const lastHintEl: HTMLElement | null = byId('weight-last-hint');
    if (lastHintEl) {
        lastHintEl.innerText = lastPt ? `Last weigh-in · ${lastPt.value.toFixed(1)} ${unit}` : '';
    }
    const weightInput = domEl('weight-log-input') as HTMLInputElement | null;
    if (weightInput) {
        weightInput.placeholder = lastPt ? lastPt.value.toFixed(1) : 'Weight';
    }

    const dateInput = domEl('weight-log-date') as HTMLInputElement | null;
    if (dateInput && !dateInput.value) {
        dateInput.value = appState.currentDate || localDateKey();
    }

    const freqSelect = domEl('weigh-in-freq-select') as HTMLSelectElement | null;
    if (freqSelect) {
        freqSelect.value = String(appState.weighInFrequency || 7);
    }

    const goalInput = domEl('goal-weight-input') as HTMLInputElement | null;
    if (goalInput) {
        const prevInputUnit = goalInput.dataset?.unit || '';
        if (appState.goalWeight && (!goalInput.value || (prevInputUnit && prevInputUnit !== unit))) {
            goalInput.value = String(appState.goalWeight);
        }
        if (goalInput.dataset) goalInput.dataset.unit = unit;
    }

    if (typeof renderGoalSimulator === 'function') {
        renderGoalSimulator();
    }
    drawWeightChart();
    if (typeof renderBodyMeasurementsCard === 'function') {
        renderBodyMeasurementsCard();
    }
    if (typeof renderLiftTracker === 'function') {
        renderLiftTracker();
    }
}

// ============================================================================
// Goal Weight Estimator (100% Unit-Safe)
// ============================================================================

function calculateGoalEstimate(): void {
    const input = domEl('goal-weight-input') as HTMLInputElement | null;
    if (!input) return;
    const targetVal: number = parseFloat(String(input.value || ''));
    if (!Number.isFinite(targetVal) || targetVal <= 0) {
        showToast('Enter a valid goal weight.', true);
        return;
    }

    const unit: WeightUnit = activeWeightUnit();
    const points: { date: string; value: number; source?: string }[] = weightPointsInUnit(
        appState.weightHistory,
        unit
    );
    const fallbackInUnit: number = weightToUnit(appState.bodyProfile?.weight || 165, 'lbs', unit);
    const currentWeight: number = points.length > 0 ? points[points.length - 1].value : fallbackInUnit;
    const diff: number = currentWeight - targetVal;
    const diffAbs: number = Math.abs(diff);
    const diffAbsKg: number = weightToUnit(diffAbs, unit, 'kg');

    appState.goalWeight = targetVal;
    if (input.dataset) input.dataset.unit = unit;
    saveStateToLocalStorage();
    if (typeof renderGoalSimulator === 'function') {
        renderGoalSimulator();
    }
    drawWeightChart();

    const curEl: HTMLElement | null = byId('goal-current-weight');
    if (curEl) curEl.innerText = `${currentWeight.toFixed(1)} ${unit}`;
    const tgtEl: HTMLElement | null = byId('goal-target-weight');
    if (tgtEl) tgtEl.innerText = `${targetVal.toFixed(1)} ${unit}`;
    const diffEl: HTMLElement | null = byId('goal-weight-diff');
    if (diffEl) {
        diffEl.innerText =
            diffAbsKg < 0.05
                ? 'Goal reached!'
                : `${diffAbs.toFixed(1)} ${unit} to ${diff > 0 ? 'lose' : 'gain'}`;
    }

    const profile: BodyProfile = appState.bodyProfile || ({} as BodyProfile);
    const heightInVal: number = Number.isFinite(Number(profile.heightIn)) ? Number(profile.heightIn) : 10;
    const heightCm: number =
        profile.heightCm && Number(profile.heightCm) > 0
            ? Number(profile.heightCm)
            : ftInToCm(profile.heightFt || 5, heightInVal);
    const currentLbs: number = weightToUnit(currentWeight, unit, 'lbs');

    const baseTargets: TargetCalculationOutput = computeTargets({
        sex: profile.sex || 'male',
        age: Number(profile.age) || 25,
        heightCm,
        weightLbs: currentLbs,
        activity: profile.activityLevel || 'moderate',
        goal: profile.goal || 'recomp',
        dietStyle: profile.dietStyle || 'balanced'
    });
    const dailyDelta: number = baseTargets.tdee - (appState.targets.calories || 2000);

    let ratePerWeekKg: number = 0;
    if (points.length >= 2) {
        const recent = points.slice(-14);
        const daysSpan: number = Math.round(
            (new Date(recent[recent.length - 1].date + 'T12:00:00').getTime() -
                new Date(recent[0].date + 'T12:00:00').getTime()) /
                86400000
        );
        const change: number = recent[recent.length - 1].value - recent[0].value;
        // Only use observed rate when it moves toward the goal.
        if (daysSpan >= 7 && Math.sign(change) === -Math.sign(diff)) {
            ratePerWeekKg = weightToUnit(Math.abs(change), unit, 'kg') / (daysSpan / 7);
        }
    }
    if (ratePerWeekKg <= 0.025 && Math.sign(dailyDelta) === Math.sign(diff)) {
        ratePerWeekKg = (Math.abs(dailyDelta) * 7) / 7700;
    }

    let etaText: string;
    if (diffAbsKg < 0.05) {
        etaText = 'Achieved';
    } else if (ratePerWeekKg <= 0.025) {
        etaText =
            diff > 0
                ? 'Not on track — your target is at or above maintenance'
                : 'Not on track — your target is at or below maintenance';
    } else {
        const totalDays: number = Math.round((diffAbsKg / ratePerWeekKg) * 7);
        const targetDate: Date = new Date();
        targetDate.setDate(targetDate.getDate() + totalDays);
        const formatted: string = targetDate.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
        etaText =
            totalDays > 365
                ? `~${(totalDays / 365).toFixed(1)} years (${formatted})`
                : totalDays > 60
                  ? `~${Math.round(totalDays / 30)} months (${formatted})`
                  : `~${totalDays} days (${formatted})`;
    }

    const etaEl: HTMLElement | null = byId('goal-eta');
    if (etaEl && !(typeof lastGoalSimulation !== 'undefined' && lastGoalSimulation && lastGoalSimulation.totalWeeks > 0)) {
        etaEl.innerText = etaText;
    }
    byId('goal-weight-result')?.classList.remove('hidden');
}

// ============================================================================
// Calorie Trends & Exercise-Aware 4-Week Heatmap
// ============================================================================

function renderCalorieTrends(): void {
    calculateCalorieTrendStats();
    drawCalorieTrendChart();
    renderCalorieHeatmap();
}

function calculateCalorieTrendStats(): void {
    const days: number = appState.progressRange || 30;
    let totalLogged: number = 0;
    let loggedDaysCount: number = 0;
    for (let i: number = 0; i < days; i++) {
        const dayCal: number = dayTotals(localDateKey(localDayOffset(-i))).calories;
        if (dayCal > 0) {
            totalLogged += dayCal;
            loggedDaysCount++;
        }
    }
    const avg: number = loggedDaysCount > 0 ? Math.round(totalLogged / loggedDaysCount) : 0;
    const avgEl: HTMLElement | null = byId('cal-trend-avg');
    if (avgEl) avgEl.innerText = `Avg: ${avg} kcal / day`;
}

function drawCalorieTrendChart(): void {
    const chartEl: HTMLElement | null = byId('calorie-trend-chart');
    if (!chartEl) return;

    const days: number = appState.progressRange || 30;
    const todayKey: string = localDateKey();
    const series: DailySeriesEntry[] = dailySeries(days, todayKey);
    if (!series.some((d: DailySeriesEntry): boolean => d.kcal > 0)) {
        chartEl.innerHTML = chartEmpty('chart-column', 'No food logged in this period yet.');
        return;
    }

    // Rolling 7-day average over logged days once there are at least 3 in window.
    const rolling: (number | null)[] = series.map((_d: DailySeriesEntry, i: number): number | null => {
        const win: DailySeriesEntry[] = series
            .slice(Math.max(0, i - 6), i + 1)
            .filter((x: DailySeriesEntry): boolean => x.kcal > 0);
        return win.length >= 3
            ? win.reduce((sum: number, x: DailySeriesEntry): number => sum + x.kcal, 0) / win.length
            : null;
    });

    const avgGoal: number = Math.round(
        series.reduce((sum: number, d: DailySeriesEntry): number => sum + (dayGoal(d.key) || 2000), 0) /
            Math.max(1, series.length)
    );

    chartEl.innerHTML = barChartSvg({
        width: chartWidthOf(chartEl),
        height: 138,
        bars: series.map((d: DailySeriesEntry): BarChartBar => ({
            key: d.key,
            label: d.label,
            title:
                d.kcal > 0
                    ? `${d.title} | ${Math.round(d.kcal).toLocaleString('en-US')} / ${Math.round(d.goal).toLocaleString('en-US')} kcal | ${Math.round(d.protein)}g P · ${Math.round(d.carbs)}g C · ${Math.round(d.fats)}g F`
                    : `${d.title} | No meals logged`,
            segments: macroSegments(d),
            selected: d.key === todayKey
        })),
        goal: avgGoal || 2000,
        lines: [{ values: rolling, color: 'var(--text)', width: 2 }],
        onTap: 'selectInsightsDay'
    });
}

function renderCalorieHeatmap(): void {
    const grid: HTMLElement | null = byId('weekly-cal-heatmap');
    const weekdaysEl: HTMLElement | null = byId('cal-heatmap-weekdays');
    const summaryEl: HTMLElement | null = byId('cal-heatmap-summary');
    if (!grid) return;
    grid.innerHTML = '';

    if (weekdaysEl) {
        const dowLetters = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
        const firstDow = localDayOffset(-27).getDay();
        weekdaysEl.innerHTML = Array.from(
            { length: 7 },
            (_, col: number): string => `<span>${dowLetters[(firstDow + col) % 7]}</span>`
        ).join('');
    }

    let loggedDays: number = 0;
    for (let i: number = 27; i >= 0; i--) {
        const date: Date = localDayOffset(-i);
        const dateKey: string = localDateKey(date);
        const kcal: number = dayTotals(dateKey).calories;
        const target: number = dayGoal(dateKey) || 2000;
        const pct: number = target > 0 ? kcal / target : 0;
        const box: HTMLElement = document.createElement('div');
        const classes: string[] = [];
        if (kcal > 0) {
            loggedDays++;
            classes.push(pct < 0.5 ? 'h1' : pct < 0.9 ? 'h2' : pct <= 1.05 ? 'h3' : 'h4');
        }
        if (i === 0) classes.push('is-today');
        if (classes.length) box.className = classes.join(' ');
        const dateLabel: string = date.toLocaleDateString();
        box.title = `${dateLabel}: ${kcal} kcal (${Math.round(pct * 100)}%) — tap to view log`;
        box.innerText = String(date.getDate());
        box.setAttribute('role', 'button');
        box.tabIndex = 0;
        box.setAttribute('aria-label', `View ${dateLabel} food log: ${kcal} calories`);
        const openDay = (): void => {
            if (typeof selectDate === 'function') selectDate(dateKey);
            if (typeof switchTab === 'function') switchTab('nutrition');
        };
        box.onclick = openDay;
        box.onkeydown = (ev: KeyboardEvent): void => {
            if (ev.key === 'Enter' || ev.key === ' ') {
                ev.preventDefault();
                openDay();
            }
        };
        grid.appendChild(box);
    }

    if (summaryEl) {
        summaryEl.innerText = loggedDays > 0 ? `${loggedDays} / 28 days` : '0 / 28 days';
    }
}

// ============================================================================
// Health Data Import (.zip, .csv, .json, .txt, .xml) & Apple Health Sync
// ============================================================================

const FFLATE_URL = 'https://cdn.jsdelivr.net/npm/fflate@0.8.3/umd/index.js';
const HEALTH_FILE_HINT: RegExp =
    /(step|calor|energy|weight|body|activity|daily|metrics|summary|export\.xml|samsung|shealth|pedometer|water_intake|hydration)/i;
const HEALTH_FILE_SKIP: RegExp =
    /(heart|sleep|spo2|oxygen|temperature|ecg|hrv|respirat|location|stress|menstr|mindful|exercise-\d|sedentary|altitude|swim|zone|export_cda)/i;
const MAX_IMPORT_BYTES = 400 * 1024 * 1024;
const MAX_XML_IMPORT_BYTES = 160 * 1024 * 1024;
const MAX_TEXT_ENTRY_BYTES = 60 * 1024 * 1024;

function applyHealthImport(
    summary: HealthImportableSummary,
    { caloriesKind = summary.caloriesKind, weightUnit = summary.weightUnit }: HealthImportOptions = {}
): void {
    if (!appState.activity) appState.activity = {};
    const userUnit: WeightUnit = activeWeightUnit();
    const srcWeightUnit: WeightUnit = weightUnit === 'kg' ? 'kg' : 'lbs';
    const origin: string = summary.origin || 'import';
    const activityName: string =
        origin === 'health-connect'
            ? 'Activity from Health Connect'
            : origin === 'samsung-health'
              ? 'Activity from Samsung Health'
              : origin === 'apple-health'
                ? 'Activity from Apple Health'
                : 'Activity from your tracker';
    const daysMap: Record<string, HealthDayData> = summary.days || {};

    // 1. Apply weight entries FIRST (never overwriting manual weigh-ins) so BMR/resting kcal estimates use newly synced weight!
    let weightCount: number = 0;
    for (const [date, v] of Object.entries(daysMap)) {
        if (!v) continue;
        const history: WeightRecord[] = appState.weightHistory || [];
        if (
            v.weight !== undefined &&
            v.weight > 0 &&
            !history.some((x: WeightRecord): boolean => x.date === date && x.source !== 'import')
        ) {
            const converted: number = weightToUnit(v.weight, srcWeightUnit, userUnit);
            const value: number = Math.round(converted * 10) / 10;
            appState.weightHistory = history.filter((x: WeightRecord): boolean => x.date !== date);
            appState.weightHistory.push({ date, value, unit: userUnit, source: 'import' });
            weightCount++;
        }
    }
    if (weightCount > 0) {
        appState.weightHistory.sort((a: WeightRecord, b: WeightRecord): number =>
            a.date.localeCompare(b.date)
        );
    }

    // 2. Process steps, bodyFat, active exercise entries, and total / estimated resting calories.
    for (const [date, v] of Object.entries(daysMap)) {
        if (!v) continue;
        const active: number | undefined =
            v.active !== undefined ? v.active : caloriesKind === 'active' ? v.calories : undefined;
        let total: number | undefined =
            v.total !== undefined ? v.total : caloriesKind === 'total' ? v.calories : undefined;

        const estimated: boolean =
            total === undefined &&
            v.active !== undefined &&
            (origin === 'apple-health' || origin === 'health-connect');
        if (estimated && v.active !== undefined) {
            total = restingKcalFor(date) + v.active;
        }

        const existingAct: ActivityRecord = appState.activity[date] || {};
        const activity: ActivityRecord = { ...existingAct };
        let hasActivityField: boolean = Object.keys(activity).length > 0;

        if (v.steps !== undefined) {
            activity.steps = Math.round(v.steps);
            hasActivityField = true;
        }
        if (v.bodyFat !== undefined && v.bodyFat > 0) {
            activity.bodyFat = Math.round(v.bodyFat * 10) / 10;
            hasActivityField = true;
        }
        if (total !== undefined) {
            activity.caloriesOut = Math.round(total);
            if (estimated) {
                activity.caloriesOutEstimated = true;
            } else {
                delete activity.caloriesOutEstimated;
            }
            hasActivityField = true;
        }
        if (hasActivityField) {
            appState.activity[date] = { ...activity, source: origin };
        }

        if (active !== undefined) {
            const log: DayLog = ensureDayLog(date);
            if (!Array.isArray(log.exercise)) log.exercise = [];
            log.exercise = log.exercise.filter((e: ExerciseEntry): boolean => e.source !== 'import');
            if (active > 0) {
                log.exercise.push({
                    id: `import-${date}`,
                    name: activityName,
                    calories: Math.round(active),
                    minutes: null,
                    source: 'import'
                });
            }
        }

        if (v.waterMl !== undefined && v.waterMl > 0) {
            const log: DayLog = ensureDayLog(date);
            const liters: number = Math.round((v.waterMl / 1000) * 1000) / 1000;
            if (origin === 'apple-health' || origin === 'health-connect' || !(Number(log.water) > 0)) {
                log.water = liters;
            }
        }
    }

    const fileCount: number = Array.isArray(summary.files)
        ? summary.files.length
        : typeof summary.files === 'number'
          ? summary.files
          : 0;

    appState.lastHealthImport = {
        at: new Date().toISOString(),
        files: fileCount,
        from: summary.from,
        to: summary.to,
        counts: summary.counts,
        caloriesKind: caloriesKind ?? null,
        origin
    };
    saveStateToLocalStorage();
}

function removeImportedHealthData(): void {
    openConfirmDialog({
        title: 'Remove imported health data?',
        message: 'This clears all imported and synced steps, calories burned, and weights. Your food diary and manual entries stay untouched.',
        confirmLabel: 'Remove imported',
        danger: true,
        onConfirm: (): void => {
            appState.activity = {};
            Object.values(appState.dailyLogs || {}).forEach((log: DayLog): void => {
                if (Array.isArray(log.exercise)) {
                    log.exercise = log.exercise.filter((e: ExerciseEntry): boolean => e.source !== 'import');
                }
            });
            appState.weightHistory = (appState.weightHistory || []).filter(
                (x: WeightRecord): boolean => x.source !== 'import'
            );
            appState.lastHealthImport = null;
            appState.lastHealthSync = null;
            saveStateToLocalStorage();
            renderAll();
            renderTodayCoachingCard();
            renderHealthImportStatus();
            showToast('Imported health data removed.');
        }
    });
}

// ============================================================================
// Health Auto Export JSON Parser & Zero-Paste URL Deep-Link Auto-Sync
// ============================================================================

function finalizeHealthDaysSummary(
    days: Record<string, HealthDayData>,
    origin: string = 'apple-health',
    weightUnit: string = 'kg'
): ShortcutPayloadSummary | null {
    const cleanedDays: Record<string, HealthDayData> = {};
    let stepsCount = 0;
    let caloriesCount = 0;
    let weightCount = 0;
    let bodyFatCount = 0;
    let waterCount = 0;

    for (const date of Object.keys(days).sort()) {
        const d: HealthDayData = days[date];
        if (!d) continue;
        const out: HealthDayData = {};
        if (typeof d.steps === 'number' && Number.isFinite(d.steps) && d.steps >= 0) {
            out.steps = Math.round(d.steps);
            stepsCount++;
        }
        if (typeof d.active === 'number' && Number.isFinite(d.active) && d.active >= 0) {
            out.active = Math.round(d.active);
        }
        if (typeof d.resting === 'number' && Number.isFinite(d.resting) && d.resting >= 0) {
            out.resting = Math.round(d.resting);
        }
        if (typeof d.total === 'number' && Number.isFinite(d.total) && d.total > 0) {
            out.total = Math.round(d.total);
        } else if (out.active !== undefined && out.resting !== undefined) {
            out.total = Math.round(out.active + out.resting);
        }
        if (out.total !== undefined || out.active !== undefined) {
            caloriesCount++;
        }
        if (typeof d.weight === 'number' && Number.isFinite(d.weight) && d.weight > 15 && d.weight < 400) {
            out.weight = Math.round(d.weight * 100) / 100;
            weightCount++;
        }
        if (typeof d.bodyFat === 'number' && Number.isFinite(d.bodyFat) && d.bodyFat >= 2 && d.bodyFat <= 70) {
            out.bodyFat = Math.round(d.bodyFat * 10) / 10;
            bodyFatCount++;
        }
        if (typeof d.waterMl === 'number' && Number.isFinite(d.waterMl) && d.waterMl > 0 && d.waterMl <= 20000) {
            out.waterMl = Math.round(d.waterMl);
            waterCount++;
        }
        if (Object.keys(out).length > 0) {
            cleanedDays[date] = out;
        }
    }

    const dates: string[] = Object.keys(cleanedDays).sort();
    if (!dates.length) return null;

    const counts: HealthCounts = {
        steps: stepsCount,
        calories: caloriesCount,
        weight: weightCount
    };
    if (bodyFatCount > 0) counts.bodyFat = bodyFatCount;
    if (waterCount > 0) counts.water = waterCount;

    return {
        days: cleanedDays,
        counts,
        from: dates[0],
        to: dates[dates.length - 1],
        origin,
        weightUnit
    };
}

function parseHealthAutoExportJson(text: string): ShortcutPayloadSummary | null {
    const trimmed: string = String(text || '').trim();
    if (!trimmed || (trimmed[0] !== '{' && trimmed[0] !== '[')) return null;
    let parsed: any;
    try {
        parsed = JSON.parse(trimmed);
    } catch (_e) {
        return null;
    }

    const days: Record<string, HealthDayData> = {};
    const ensure = (d: string): HealthDayData => {
        if (!days[d]) days[d] = {};
        return days[d];
    };

    const toKcal = (qty: number, unit: string): number =>
        /kj/i.test(unit) ? qty / 4.184 : qty;
    const toKg = (qty: number, unit: string): number =>
        /lb|pound/i.test(unit) ? qty / LB_PER_KG : qty;
    const toMl = (qty: number, unit: string): number => {
        const u = unit.toLowerCase();
        if (u.includes('fl') || u.includes('oz')) return qty * 29.5735295625;
        if (u === 'l' || u === 'liter' || u === 'liters' || u === 'litre' || u === 'litres') return qty * 1000;
        if (u === 'cup' || u === 'cups') return qty * 236.5882365;
        return qty < 25 && !u.includes('ml') ? qty * 1000 : qty;
    };

    // Format 1: Health Auto Export app JSON (`{ data: { metrics: [ { name, units, data: [{ date, qty }] } ] } }`)
    const metrics: any[] | null = Array.isArray(parsed?.data?.metrics)
        ? parsed.data.metrics
        : Array.isArray(parsed?.metrics)
          ? parsed.metrics
          : null;

    if (metrics) {
        for (const metric of metrics) {
            if (!metric || typeof metric !== 'object') continue;
            const rawName: string = String(metric.name || '').toLowerCase().trim();
            const units: string = String(metric.units || metric.unit || '').trim();
            const samples: any[] = Array.isArray(metric.data) ? metric.data : [];

            for (const s of samples) {
                if (!s || typeof s !== 'object') continue;
                const dateKey: string | null = parseHealthDate(s.date || s.startDate || s.timestamp);
                const qty: number = Number(s.qty ?? s.value ?? s.Avg ?? s.sum);
                if (!dateKey || !Number.isFinite(qty) || qty < 0) continue;
                const day = ensure(dateKey);

                if (/step/.test(rawName)) {
                    day.steps = (day.steps || 0) + qty;
                } else if (/active_energy|active.*cal|active_burn/.test(rawName)) {
                    day.active = (day.active || 0) + toKcal(qty, units);
                } else if (/basal|resting_energy|resting.*cal/.test(rawName)) {
                    day.resting = (day.resting || 0) + toKcal(qty, units);
                } else if (/weight|body_mass/.test(rawName)) {
                    day.weight = toKg(qty, units || (appState.bodyProfile?.unit === 'kg' ? 'kg' : 'lb'));
                } else if (/body_fat|bodyfat/.test(rawName)) {
                    const pct: number = qty > 0 && qty <= 1 ? qty * 100 : qty;
                    if (pct >= 2 && pct <= 70) day.bodyFat = pct;
                } else if (/water|hydration/.test(rawName)) {
                    day.waterMl = (day.waterMl || 0) + toMl(qty, units);
                }
            }
        }
        return finalizeHealthDaysSummary(days, 'apple-health', 'kg');
    }

    // Format 2: Flat JSON object or array (`{ date, steps, active, resting, weight, unit, bodyFat, waterMl }`)
    const rows: any[] = Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === 'object'
          ? [parsed]
          : [];
    for (const row of rows) {
        if (!row || typeof row !== 'object') continue;
        const dateKey: string = parseHealthDate(row.date || row.day) || localDateKey();
        const unitStr: string = String(row.unit || row.weightUnit || (appState.bodyProfile?.unit === 'kg' ? 'kg' : 'lb'));
        const day = ensure(dateKey);
        const steps = Number(row.steps);
        const active = Number(row.active ?? row.activeCalories ?? row.activeEnergy);
        const resting = Number(row.resting ?? row.basal ?? row.restingEnergy);
        const total = Number(row.total ?? row.caloriesOut ?? row.burned);
        const weight = Number(row.weight);
        const bf = Number(row.bodyFat ?? row.bf);
        const hasExplicitWaterMl = row.waterMl !== undefined && row.waterMl !== null && String(row.waterMl) !== '';
        const water = Number(hasExplicitWaterMl ? row.waterMl : row.water);

        if (Number.isFinite(steps) && steps > 0) day.steps = steps;
        if (Number.isFinite(active) && active > 0) day.active = active;
        if (Number.isFinite(resting) && resting > 0) day.resting = resting;
        if (Number.isFinite(total) && total > 0) day.total = total;
        if (Number.isFinite(weight) && weight > 0) day.weight = toKg(weight, unitStr);
        if (Number.isFinite(bf) && bf > 0) day.bodyFat = bf <= 1 ? bf * 100 : bf;
        if (Number.isFinite(water) && water > 0) {
            day.waterMl = !hasExplicitWaterMl && water < 25 ? water * 1000 : water;
        }
    }

    return finalizeHealthDaysSummary(days, 'apple-health', 'kg');
}

function summaryToHealthFileResult(summary: ShortcutPayloadSummary, fileName: string): HealthFileParseResult {
    const metrics: string[] = [];
    if (summary.counts.steps) metrics.push('steps');
    if (summary.counts.calories) metrics.push('calories');
    if (summary.counts.weight) metrics.push('weight');
    if (summary.counts.bodyFat) metrics.push('bodyFat');
    if (summary.counts.water) metrics.push('water');
    return {
        days: summary.days,
        metrics,
        caloriesKind: 'total',
        weightUnit: summary.weightUnit || 'kg',
        rows: Object.keys(summary.days).length,
        file: fileName,
        origin: summary.origin || 'apple-health'
    };
}

function decodeBase64Safe(b64: string): string {
    const clean: string = String(b64 || '').replace(/[^A-Za-z0-9+/=]/g, '');
    if (!clean) return '';
    if (typeof atob === 'function') {
        return atob(clean);
    }
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    let out = '';
    for (let i = 0; i < clean.length; i += 4) {
        const a = chars.indexOf(clean[i]);
        const b = chars.indexOf(clean[i + 1]);
        const c = clean[i + 2] === '=' ? -1 : chars.indexOf(clean[i + 2]);
        const d = clean[i + 3] === '=' ? -1 : chars.indexOf(clean[i + 3]);
        if (a < 0 || b < 0) break;
        const triple = (a << 18) | (b << 12) | ((c < 0 ? 0 : c) << 6) | (d < 0 ? 0 : d);
        out += String.fromCharCode((triple >> 16) & 255);
        if (c >= 0) out += String.fromCharCode((triple >> 8) & 255);
        if (d >= 0) out += String.fromCharCode(triple & 255);
    }
    return out;
}

function parseHealthSyncUrlPayload(rawHashOrQuery: string): ShortcutPayloadSummary | null {
    const raw: string = String(rawHashOrQuery || '').trim();
    if (!raw) return null;

    let body: string = raw;
    if (body.startsWith('#')) body = body.slice(1);
    if (body.startsWith('?')) body = body.slice(1);

    // Match `#health-sync?steps=...` or `#health-sync=...` or `?health_sync=1&...`
    if (/^health[-_]?sync\?/i.test(body)) {
        const queryPart: string = body.replace(/^health[-_]?sync\?/i, '');
        return parseHealthSyncQueryString(queryPart);
    }
    if (/^health[-_]?sync=/i.test(body)) {
        const encoded: string = body.replace(/^health[-_]?sync=/i, '');
        if (!encoded) return null;
        let decoded: string = '';
        if (encoded.startsWith('b64:')) {
            try {
                decoded = decodeBase64Safe(decodeURIComponent(encoded.slice(4)));
            } catch (_e) {
                return null;
            }
        } else {
            try {
                decoded = decodeURIComponent(encoded.replace(/\+/g, '%20'));
            } catch (_e) {
                decoded = encoded;
            }
        }
        const fromJson: ShortcutPayloadSummary | null = parseHealthAutoExportJson(decoded);
        if (fromJson) return fromJson;
        if (/^(steps|active|resting|weight|bf|water|date)=/i.test(decoded)) {
            return parseHealthSyncQueryString(decoded);
        }
        const rep: ShortcutReport = shortcutReport(decoded, { requireHeader: false });
        return rep.summary || null;
    }
    if (/(?:^|&)health[-_]?sync=/i.test(body)) {
        return parseHealthSyncQueryString(body);
    }
    return null;
}

function parseHealthSyncQueryString(query: string): ShortcutPayloadSummary | null {
    const map: Record<string, string> = {};
    for (const pair of String(query || '').split('&')) {
        if (!pair) continue;
        const eqIdx: number = pair.indexOf('=');
        const rawKey: string = eqIdx >= 0 ? pair.slice(0, eqIdx) : pair;
        const rawVal: string = eqIdx >= 0 ? pair.slice(eqIdx + 1) : '';
        let k: string = rawKey;
        let v: string = rawVal;
        try {
            k = decodeURIComponent(rawKey.replace(/\+/g, '%20')).trim().toLowerCase();
            v = decodeURIComponent(rawVal.replace(/\+/g, '%20')).trim();
        } catch (_e) {
            k = rawKey.trim().toLowerCase();
            v = rawVal.trim();
        }
        if (k) map[k] = v;
    }

    const rawDate: string = map.date || '';
    const dateKey: string = (rawDate ? parseHealthDate(rawDate) : null) || localDateKey();
    const unitRaw: string = (map.unit || (appState.bodyProfile?.unit === 'kg' ? 'kg' : 'lb')).toLowerCase();
    const day: HealthDayData = {};

    const numParam = (...keys: string[]): number | null => {
        for (const k of keys) {
            const v: string | undefined = map[k];
            if (v !== undefined && v !== '') {
                const n = Number(v.replace(/,/g, ''));
                if (Number.isFinite(n) && n >= 0) return n;
            }
        }
        return null;
    };

    const steps = numParam('steps', 'step');
    const active = numParam('active', 'active_kcal', 'active_energy');
    const resting = numParam('resting', 'basal', 'resting_kcal');
    const total = numParam('total', 'burned');
    const weight = numParam('weight', 'wt');
    const bf = numParam('bf', 'bodyfat', 'body_fat');
    const waterExplicitMl = numParam('waterml', 'water_ml');
    const waterAmbiguous = waterExplicitMl === null ? numParam('water') : null;

    if (steps !== null) day.steps = Math.round(steps);
    if (active !== null) day.active = Math.round(active);
    if (resting !== null) day.resting = Math.round(resting);
    if (total !== null) day.total = Math.round(total);
    if (weight !== null && weight > 0) {
        day.weight = /lb|pound/.test(unitRaw) ? weight / LB_PER_KG : weight;
    }
    if (bf !== null && bf > 0) {
        day.bodyFat = bf <= 1 ? bf * 100 : bf;
    }
    if (waterExplicitMl !== null && waterExplicitMl > 0) {
        day.waterMl = waterExplicitMl;
    } else if (waterAmbiguous !== null && waterAmbiguous > 0) {
        day.waterMl = waterAmbiguous < 25 ? waterAmbiguous * 1000 : waterAmbiguous;
    }

    return finalizeHealthDaysSummary({ [dateKey]: day }, 'apple-health', 'kg');
}

function consumeHealthSyncUrlIfPresent(): ShortcutPayloadSummary | null {
    if (typeof window === 'undefined' || !window.location) return null;
    let hashStr = '';
    let searchStr = '';
    try {
        hashStr = String(window.location.hash || '');
        searchStr = String(window.location.search || '');
    } catch (_e) {
        return null;
    }

    const summary: ShortcutPayloadSummary | null =
        parseHealthSyncUrlPayload(hashStr) || parseHealthSyncUrlPayload(searchStr);
    if (!summary) return null;

    // Strip the sync hash/query cleanly so refreshing the page doesn't re-apply it.
    try {
        if (window.history && typeof window.history.replaceState === 'function') {
            const cleanUrl: string = window.location.pathname || '/';
            window.history.replaceState(null, '', cleanUrl);
        }
    } catch (_e) {
        // Sandboxed opaque origins disallow replaceState — safe to ignore.
    }

    return applyShortcutSync(summary);
}

let pendingHealthImport: MergedHealthSummary | null = null;

function triggerHealthImport(): void {
    const input = domEl('health-file-input') as HTMLInputElement | null;
    if (!input) return;
    input.value = '';
    if (typeof input.click === 'function') input.click();
}

// ============================================================================
// Samsung Health CSV Parser (`com.samsung.shealth.*` / `com.samsung.health.*`)
// ============================================================================

function splitCsvLineSimple(line: string): string[] {
    const out: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
            if (inQuotes && line[i + 1] === '"') {
                cur += '"';
                i++;
            } else {
                inQuotes = !inQuotes;
            }
        } else if (ch === ',' && !inQuotes) {
            out.push(cur.trim());
            cur = '';
        } else {
            cur += ch;
        }
    }
    out.push(cur.trim());
    return out;
}

function parseSamsungHealthCsv(fileName: string, text: string): HealthFileParseResult | null {
    const cleanText: string = String(text || '').replace(/^\uFEFF/, '');
    const rawLines: string[] = cleanText
        .split(/\r?\n/)
        .map((l: string): string => l.trim())
        .filter(Boolean);
    if (rawLines.length < 2) return null;

    const firstLine: string = rawLines[0];
    const hasSamsungMetaLine: boolean = /^com\.samsung\.(?:s?health)\./i.test(firstLine);
    const isSamsungFileName: boolean = /com\.samsung\.(?:s?health)/i.test(fileName || '');
    if (!hasSamsungMetaLine && !isSamsungFileName) return null;

    const metaTag: string = (hasSamsungMetaLine ? firstLine.split(',')[0] : fileName || '').toLowerCase();
    const headerIdx: number = hasSamsungMetaLine ? 1 : 0;
    if (rawLines.length <= headerIdx + 1) return null;

    const headers: string[] = splitCsvLineSimple(rawLines[headerIdx]).map((h: string): string =>
        h.toLowerCase().replace(/^com\.samsung\.(?:s?health)\.[a-z0-9_]+\./i, '').trim()
    );
    const findCol = (candidates: string[]): number => {
        for (const c of candidates) {
            const idx: number = headers.indexOf(c);
            if (idx >= 0) return idx;
        }
        return -1;
    };

    const dateCol: number = findCol(['day_time', 'start_time', 'create_time', 'update_time', 'date', 'time']);
    if (dateCol < 0) return null;

    const stepsCol: number = findCol(['count', 'step_count', 'steps']);
    const activeCalCol: number = findCol(['active_calorie', 'active_calories']);
    const restCalCol: number = findCol(['rest_calorie', 'basal_calorie', 'resting_calorie']);
    const calCol: number = findCol(['calorie', 'calories', 'burned_calorie']);
    const weightCol: number = findCol(['weight', 'body_weight']);
    const bfCol: number = findCol(['body_fat', 'body_fat_percentage', 'fat_percentage']);
    const sourceTypeCol: number = findCol(['source_type']);
    const isWaterFile: boolean = /water_intake|hydration/i.test(metaTag);
    const waterCol: number = isWaterFile ? findCol(['amount', 'water_intake', 'intake']) : -1;

    if (
        stepsCol < 0 &&
        activeCalCol < 0 &&
        restCalCol < 0 &&
        calCol < 0 &&
        weightCol < 0 &&
        bfCol < 0 &&
        waterCol < 0
    ) {
        return null;
    }

    const days: Record<string, HealthDayData> = {};
    const mergedSourceDays: Set<string> = new Set();
    let parsedRows = 0;

    const parseEpochOrDate = (raw: string): string | null => {
        const s: string = String(raw || '').trim();
        if (!s) return null;
        if (/^\d{10,13}$/.test(s)) {
            const n: number = Number(s);
            const ms: number = n < 1e12 ? n * 1000 : n;
            const d: Date = new Date(ms);
            if (Number.isNaN(d.getTime())) return null;
            // Samsung Health day_time is UTC midnight for that calendar day
            const y: number = d.getUTCFullYear();
            const m: string = String(d.getUTCMonth() + 1).padStart(2, '0');
            const day: string = String(d.getUTCDate()).padStart(2, '0');
            return `${y}-${m}-${day}`;
        }
        return parseHealthDate(s);
    };

    const numVal = (cols: string[], idx: number): number | null => {
        if (idx < 0 || idx >= cols.length) return null;
        const raw: string = cols[idx];
        if (!raw) return null;
        const n: number = Number(raw.replace(/,/g, ''));
        return Number.isFinite(n) ? n : null;
    };

    for (let i = headerIdx + 1; i < rawLines.length; i++) {
        const cols: string[] = splitCsvLineSimple(rawLines[i]);
        const dateKey: string | null = parseEpochOrDate(cols[dateCol]);
        if (!dateKey) continue;

        const isMergedAllDevices: boolean =
            sourceTypeCol >= 0 && String(cols[sourceTypeCol] || '').trim() === '-2';
        if (sourceTypeCol >= 0 && mergedSourceDays.has(dateKey) && !isMergedAllDevices) {
            continue;
        }

        const day: HealthDayData = days[dateKey] || (days[dateKey] = {});
        let touched = false;

        const steps = numVal(cols, stepsCol);
        if (steps !== null && steps > 0) {
            if (isMergedAllDevices) {
                day.steps = Math.round(steps);
                mergedSourceDays.add(dateKey);
            } else {
                day.steps = Math.max(day.steps || 0, Math.round(steps));
            }
            touched = true;
        }

        const activeCal = numVal(cols, activeCalCol);
        const restCal = numVal(cols, restCalCol);
        const genCal = numVal(cols, calCol);
        if (activeCal !== null && activeCal > 0) {
            day.active = isMergedAllDevices ? Math.round(activeCal) : Math.max(day.active || 0, Math.round(activeCal));
            touched = true;
        }
        if (restCal !== null && restCal > 0) {
            day.resting = isMergedAllDevices ? Math.round(restCal) : Math.max(day.resting || 0, Math.round(restCal));
            touched = true;
        }
        if (activeCal !== null && activeCal > 0 && restCal !== null && restCal > 0) {
            day.total = Math.round((day.active || activeCal) + (day.resting || restCal));
        } else if (genCal !== null && genCal > 0) {
            if (isMergedAllDevices) {
                day.active = Math.round(genCal);
            } else {
                day.active = Math.max(day.active || 0, Math.round(genCal));
            }
            touched = true;
        }

        const weight = numVal(cols, weightCol);
        if (weight !== null && weight > 15 && weight < 400) {
            day.weight = Math.round(weight * 100) / 100;
            touched = true;
        }

        const bf = numVal(cols, bfCol);
        if (bf !== null && bf >= 2 && bf <= 70) {
            day.bodyFat = Math.round(bf * 10) / 10;
            touched = true;
        }

        const water = numVal(cols, waterCol);
        if (water !== null && water > 0) {
            day.waterMl = Math.round((day.waterMl || 0) + water);
            touched = true;
        }

        if (touched) parsedRows++;
    }

    const keys: string[] = Object.keys(days);
    if (!keys.length) return null;

    const metrics: string[] = [];
    if (keys.some((k: string): boolean => days[k].steps !== undefined)) metrics.push('steps');
    if (keys.some((k: string): boolean => days[k].active !== undefined || days[k].total !== undefined)) {
        metrics.push('calories');
    }
    if (keys.some((k: string): boolean => days[k].weight !== undefined)) metrics.push('weight');
    if (keys.some((k: string): boolean => days[k].bodyFat !== undefined)) metrics.push('bodyFat');
    if (keys.some((k: string): boolean => days[k].waterMl !== undefined)) metrics.push('water');

    const hasTotal: boolean = keys.some((k: string): boolean => days[k].total !== undefined);
    return {
        days,
        metrics,
        caloriesKind: hasTotal ? 'total' : 'active',
        weightUnit: 'kg',
        rows: parsedRows,
        file: fileName || 'samsung-health.csv',
        origin: 'samsung-health'
    };
}

async function readHealthFiles(
    fileList: File[] | FileList
): Promise<{ results: HealthFileParseResult[]; skipped: string[] }> {
    const results: HealthFileParseResult[] = [];
    const skipped: string[] = [];
    const files: File[] = Array.from(fileList);
    const nativeAndroid: boolean = typeof isNativeAndroid === 'function' && isNativeAndroid();

    for (const file of files) {
        if (file.size > MAX_IMPORT_BYTES) {
            skipped.push(
                nativeAndroid
                    ? `${file.name} (too large — unzip it and choose the Samsung Health, Fitbit, or Google Fit CSV/JSON files)`
                    : `${file.name} (too large — unzip it and choose the steps/weight/export.xml files)`
            );
            continue;
        }
        if (/\.zip$/i.test(file.name)) {
            const fflate: FflateGlobal = await loadScriptGlobal(FFLATE_URL, 'fflate');
            const buffer: Uint8Array = new Uint8Array(await file.arrayBuffer());
            const entries: Record<string, Uint8Array> = fflate.unzipSync(buffer, {
                filter: (f: FflateFilterFile): boolean => {
                    if (HEALTH_FILE_SKIP.test(f.name) || !HEALTH_FILE_HINT.test(f.name)) {
                        return false;
                    }
                    if (/\.xml$/i.test(f.name)) {
                        return f.originalSize <= MAX_XML_IMPORT_BYTES;
                    }
                    if (/\.(csv|json|txt)$/i.test(f.name)) {
                        return f.originalSize < MAX_TEXT_ENTRY_BYTES;
                    }
                    return false;
                }
            });
            const decoder: TextDecoder = new TextDecoder();
            for (const [name, data] of Object.entries(entries)) {
                const baseName: string = name.split('/').pop() || name;
                const decoded: string = decoder.decode(data);
                if (/\.json$/i.test(baseName)) {
                    const hae: ShortcutPayloadSummary | null = parseHealthAutoExportJson(decoded);
                    if (hae) {
                        results.push(summaryToHealthFileResult(hae, baseName));
                        continue;
                    }
                }
                if (/\.csv$/i.test(baseName)) {
                    const samsung: HealthFileParseResult | null = parseSamsungHealthCsv(baseName, decoded);
                    if (samsung) {
                        results.push(samsung);
                        continue;
                    }
                }
                results.push(parseHealthFile(baseName, decoded));
            }
        } else if (/\.xml$/i.test(file.name)) {
            if (file.size > MAX_XML_IMPORT_BYTES) {
                skipped.push(
                    nativeAndroid
                        ? `${file.name} (XML over 160 MB — use Google Health Connect sync for recent days)`
                        : `${file.name} (XML over 160 MB — use the Apple Health Shortcut for recent days)`
                );
                continue;
            }
            results.push(parseHealthFile(file.name, await file.text()));
        } else if (/\.json$/i.test(file.name)) {
            const text: string = await file.text();
            const hae: ShortcutPayloadSummary | null = parseHealthAutoExportJson(text);
            if (hae) {
                results.push(summaryToHealthFileResult(hae, file.name));
            } else {
                results.push(parseHealthFile(file.name, text));
            }
        } else if (/\.(csv|txt)$/i.test(file.name)) {
            const text: string = await file.text();
            const samsung: HealthFileParseResult | null = /\.csv$/i.test(file.name)
                ? parseSamsungHealthCsv(file.name, text)
                : null;
            if (samsung) {
                results.push(samsung);
            } else {
                results.push(parseHealthFile(file.name, text));
            }
        } else {
            skipped.push(`${file.name} (not a CSV, JSON, XML or ZIP file)`);
        }
    }
    return { results, skipped };
}

async function processHealthFileList(files: File[]): Promise<void> {
    if (!files.length) return;
    showToast('Reading your health files…');
    try {
        const { results, skipped } = await readHealthFiles(files);
        const summary: MergedHealthSummary = mergeHealthResults(results);
        if (!summary.files.length) {
            const nativeAndroid: boolean = typeof isNativeAndroid === 'function' && isNativeAndroid();
            showToast(
                nativeAndroid
                    ? `No steps, calories, weight or body fat found${skipped.length ? `. Skipped: ${skipped.join(', ')}` : ''}. Choose a Samsung Health CSV, Fitbit export, Google Fit Takeout, or JSON/CSV file.`
                    : `No steps, calories, weight or body fat found${skipped.length ? `. Skipped: ${skipped.join(', ')}` : ''}. Choose Health Auto Export JSON, Apple Health export.xml, or CSV.`,
                true
            );
            return;
        }
        pendingHealthImport = summary;
        if (overlayStack.includes('modal-health-sync')) {
            closeHealthSync();
        }
        openHealthImportPreview(summary, skipped);
    } catch (err: unknown) {
        console.error('Health import failed:', err);
        const msg: string = err instanceof Error && err.message ? err.message : 'Could not read those files.';
        showToast(msg, true);
    }
}

async function onHealthFilesChosen(event: Event): Promise<void> {
    const target = event.target as HTMLInputElement | null;
    const files: File[] = Array.from(target?.files || []);
    await processHealthFileList(files);
}

function openHealthImportPreview(summary: MergedHealthSummary, skipped: string[] = [], isSample = false): void {
    const fmt = (d: string | null): string => (d ? formatDateShort(d) : '');
    const lines: [string, string][] = [];
    if (summary.counts.steps) lines.push(['Steps', `${summary.counts.steps} ${summary.counts.steps === 1 ? 'day' : 'days'}`]);
    if (summary.counts.calories) lines.push(['Calories burned', `${summary.counts.calories} ${summary.counts.calories === 1 ? 'day' : 'days'}`]);
    if (summary.counts.weight) lines.push(['Weight', `${summary.counts.weight} ${summary.counts.weight === 1 ? 'entry' : 'entries'}`]);
    // Older importers include water readings without a separate day count.
    const waterDays = Object.values(summary.days || {}).filter(day => day.waterMl !== undefined).length;
    if (waterDays) lines.push(['Water', `${waterDays} ${waterDays === 1 ? 'day' : 'days'}`]);
    if (summary.counts.bodyFat) {
        lines.push([
            'Body fat',
            `${summary.counts.bodyFat} reading${summary.counts.bodyFat === 1 ? '' : 's'}`
        ]);
    }

    const title = byId('health-title');
    if (title) title.textContent = isSample ? 'Sample health data' : 'Import health data';
    const confirm = byId('health-import-confirm');
    if (confirm) confirm.textContent = isSample ? 'Import sample' : 'Import';
    byId('health-sample-note')?.classList.toggle('hidden', !isSample);
    byId('health-import-note')?.classList.toggle('hidden', isSample);
    const rangeEl: HTMLElement | null = byId('health-preview-range');
    if (rangeEl) {
        const range = summary.from === summary.to ? fmt(summary.from) : `${fmt(summary.from)} – ${fmt(summary.to)}`;
        rangeEl.innerText = isSample ? range : `${range} · ${summary.files.length} file${summary.files.length === 1 ? '' : 's'}`;
    }

    const listEl: HTMLElement | null = byId('health-preview-list');
    if (listEl) {
        listEl.innerHTML =
            lines
                .map(([k, v]: [string, string]): string => `<div class="row"><span>${k}</span><span>${v}</span></div>`)
                .join('') +
            (skipped.length ? `<p class="small faint mt-2">Skipped: ${escapeHTML(skipped.join('; '))}</p>` : '');
    }

    const hasGenericCalories: boolean = Object.values(summary.days || {}).some(
        (d: HealthDayData): boolean => d.calories !== undefined
    );
    byId('health-calories-field')?.classList.toggle('hidden', !hasGenericCalories);
    const calKindSelect = domEl('health-calories-kind') as HTMLSelectElement | null;
    if (calKindSelect) calKindSelect.value = summary.caloriesKind || 'total';

    byId('health-weight-field')?.classList.toggle('hidden', !summary.counts.weight);
    const weightUnitSelect = domEl('health-weight-unit') as HTMLSelectElement | null;
    if (weightUnitSelect) weightUnitSelect.value = summary.weightUnit || 'kg';

    const latestHtml: string = Object.keys(summary.days || {})
        .sort()
        .reverse()
        .slice(0, 3)
        .map((date: string): string => {
            const v: HealthDayData = summary.days[date];
            const calVal: number | undefined = v.calories ?? v.total ?? v.active;
            const parts: string[] = [
                v.steps !== undefined ? `${Math.round(v.steps).toLocaleString('en-US')} steps` : '',
                calVal !== undefined ? `${Math.round(calVal).toLocaleString('en-US')} kcal` : '',
                v.weight !== undefined ? `${v.weight} ${summary.weightUnit || 'kg'}` : '',
                v.waterMl !== undefined ? `${v.waterMl.toLocaleString('en-US')} ml water` : '',
                v.bodyFat !== undefined ? `${v.bodyFat}% body fat` : ''
            ].filter(Boolean);
            return `<div class="row"><span>${escapeHTML(fmt(date))}</span><span>${escapeHTML(parts.join(' · '))}</span></div>`;
        })
        .join('');

    const sampleEl: HTMLElement | null = byId('health-preview-sample');
    if (sampleEl) sampleEl.innerHTML = latestHtml;

    showOverlay('modal-health-import');
}

function closeHealthImport(): void {
    hideOverlay('modal-health-import');
    pendingHealthImport = null;
}

function confirmHealthImport(): void {
    if (!pendingHealthImport) return;
    const calKindSelect = domEl('health-calories-kind') as HTMLSelectElement | null;
    const weightUnitSelect = domEl('health-weight-unit') as HTMLSelectElement | null;
    const options: HealthImportOptions = {
        caloriesKind: calKindSelect?.value || pendingHealthImport.caloriesKind || 'total',
        weightUnit: weightUnitSelect?.value || pendingHealthImport.weightUnit || 'kg'
    };
    const days = Object.keys(pendingHealthImport.days).length;
    applyHealthImport(pendingHealthImport, options);
    closeHealthImport();
    renderAll();
    renderTodayCoachingCard();
    renderHealthImportStatus();
    if (appState.activeTab === 'progress') {
        setProgressSubTab(appState.progressSubTab || 'weight');
    }
    if (appState.activeTab === 'dashboard') {
        renderDashboardTab();
    }
    showToast(`Imported health data for ${days} ${days === 1 ? 'day' : 'days'}.`);
}

function renderHealthImportStatus(): void {
    const statusEl: HTMLElement | null = byId('health-import-status');
    if (!statusEl) return;
    const last: HealthSyncRecord | null | undefined = appState.lastHealthImport;
    const fileImport: boolean = Boolean(
        last && last.origin !== 'apple-health' && last.origin !== 'health-connect'
    );
    statusEl.innerText =
        fileImport && last
            ? `Last file import ${new Date(last.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}: ${last.from ? formatDateShort(last.from) : ''} – ${last.to ? formatDateShort(last.to) : ''}`
            : 'No files imported yet.';
    byId('health-remove-btn')?.classList.toggle('hidden', !last && !appState.lastHealthSync);
    renderHealthSyncStatus();
}

// ============================================================================
// Apple Health Shortcut Sync
// ============================================================================

function isAppleMobile(): boolean {
    if (typeof navigator === 'undefined') return false;
    return (
        /iPhone|iPad|iPod/.test(navigator.userAgent || '') ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    );
}

function timeAgo(iso: string): string {
    const ms: number = Date.now() - new Date(iso).getTime();
    if (!Number.isFinite(ms)) return '';
    const min: number = Math.round(ms / 60000);
    if (min < 1) return 'just now';
    if (min < 60) return `${min} min ago`;
    const h: number = Math.round(min / 60);
    if (h < 24) return `${h} h ago`;
    const d: number = Math.round(h / 24);
    return d === 1 ? 'yesterday' : `${d} days ago`;
}

function healthSyncStatusText(): string {
    const sync: HealthSyncRecord | null | undefined = appState.lastHealthSync;
    if (!sync) return '';
    const today: ActivityRecord | undefined = appState.activity?.[localDateKey()];
    const parts: string[] = [`Synced ${timeAgo(sync.at)}`];
    if (today?.caloriesOut) {
        parts.push(`today ${Number(today.caloriesOut).toLocaleString('en-US')} kcal burned so far`);
    } else if (today?.steps !== undefined) {
        parts.push(`today ${Number(today.steps).toLocaleString('en-US')} steps`);
    }
    return parts.join(' · ');
}

const SHORTCUT_TEXT_TEMPLATE: string = [
    'MacroFlow Health',
    'steps',
    '',
    '',
    'active',
    '',
    '',
    'weight',
    '',
    '',
    '',
    'body fat',
    '',
    ''
].join('\n');

function getSelectedHealthMetrics(): {
    steps: boolean;
    active: boolean;
    resting: boolean;
    weight: boolean;
    bodyFat: boolean;
    water: boolean;
} {
    const checked = (id: string, fallback: boolean): boolean => {
        const elNode = domEl(id) as HTMLInputElement | null;
        return elNode ? Boolean(elNode.checked) : fallback;
    };
    return {
        steps: checked('hs-opt-steps', true),
        active: checked('hs-opt-active', true),
        resting: checked('hs-opt-resting', false),
        weight: checked('hs-opt-weight', true),
        bodyFat: checked('hs-opt-bf', true),
        water: checked('hs-opt-water', false)
    };
}

function getActiveShortcutTemplate(): string {
    const m = getSelectedHealthMetrics();
    const lines: string[] = ['MacroFlow Health'];
    if (m.steps) lines.push('steps', '', '');
    if (m.active) lines.push('active', '', '');
    if (m.resting) lines.push('resting', '', '');
    if (m.weight) lines.push('weight', '', '', '');
    if (m.bodyFat) lines.push('body fat', '', '');
    return lines.length > 1 ? lines.join('\n') : SHORTCUT_TEXT_TEMPLATE;
}

function buildHealthAutoSyncUrlPrefix(): string {
    try {
        if (typeof window !== 'undefined' && window.location) {
            const proto: string = String(window.location.protocol || '');
            const href: string = String(window.location.href || '');
            if ((proto === 'https:' || proto === 'http:') && !/^about:/i.test(href)) {
                const base: string = href.split('#')[0].split('?')[0];
                return `${base}#health-sync=`;
            }
        }
    } catch (_e) {}
    return 'https://manilaladarsh-hash.github.io/macroflow/#health-sync=';
}

function buildHealthQuerySyncTemplate(): string {
    const m = getSelectedHealthMetrics();
    const base: string = buildHealthAutoSyncUrlPrefix().replace(/#health-sync=$/, '#health-sync?');
    const parts: string[] = [];
    if (m.steps) parts.push('steps=STEPS');
    if (m.active) parts.push('active=ACTIVE_KCAL');
    if (m.resting) parts.push('resting=RESTING_KCAL');
    if (m.weight) parts.push(`weight=WEIGHT&unit=${appState.bodyProfile?.unit === 'kg' ? 'kg' : 'lb'}`);
    if (m.bodyFat) parts.push('bf=BODY_FAT');
    if (m.water) parts.push('water=WATER_ML');
    return `${base}${parts.join('&') || 'steps=STEPS&active=ACTIVE_KCAL'}`;
}

function updateHealthShortcutBuilder(): void {
    const m = getSelectedHealthMetrics();
    const urlEl: HTMLElement | null = byId('health-autosync-url');
    if (urlEl) {
        urlEl.innerText = buildHealthAutoSyncUrlPrefix();
    }
    const queryHintEl: HTMLElement | null = byId('health-autosync-query-hint');
    if (queryHintEl) {
        queryHintEl.innerText = buildHealthQuerySyncTemplate();
    }

    const previewEl: HTMLElement | null = byId('health-shortcut-text-preview');
    if (!previewEl) return;

    const rows: string[] = ['<div class="hs-word">MacroFlow Health</div>'];
    let sampleIdx = 1;
    const sampleName = (idx: number): string => (idx === 1 ? 'Health Samples' : `Health Samples ${idx}`);

    if (m.steps) {
        const name = sampleName(sampleIdx++);
        rows.push(
            `<div class="hs-word">steps</div><div><span class="hs-chip c1">${name} · Start Date</span></div><div><span class="hs-chip c1">${name} · Value</span></div>`
        );
    }
    if (m.active) {
        const name = sampleName(sampleIdx++);
        rows.push(
            `<div class="hs-word">active</div><div><span class="hs-chip c2">${name} · Start Date</span></div><div><span class="hs-chip c2">${name} · Value</span></div>`
        );
    }
    if (m.resting) {
        const name = sampleName(sampleIdx++);
        rows.push(
            `<div class="hs-word">resting</div><div><span class="hs-chip c2">${name} · Start Date</span></div><div><span class="hs-chip c2">${name} · Value</span></div>`
        );
    }
    if (m.weight) {
        const name = sampleName(sampleIdx++);
        rows.push(
            `<div class="hs-word">weight</div><div><span class="hs-chip c3">${name} · Start Date</span></div><div><span class="hs-chip c3">${name} · Value</span></div><div><span class="hs-chip c3">${name} · Unit</span></div>`
        );
    }
    if (m.bodyFat) {
        const name = sampleName(sampleIdx++);
        rows.push(
            `<div class="hs-word">body fat</div><div><span class="hs-chip c4">${name} · Start Date</span></div><div><span class="hs-chip c4">${name} · Value</span></div>`
        );
    }
    if (m.water) {
        rows.push(
            `<div class="tiny muted mt-1">Water (ml) syncs automatically via the <b>Auto-Sync URL</b> (<span class="mono">&amp;water=2250</span>) or <b>Health Auto Export JSON</b>.</div>`
        );
    }

    previewEl.innerHTML = rows.join('');
}

async function copyHealthAutoSyncUrl(): Promise<void> {
    await copyTextWithFallback(
        buildHealthAutoSyncUrlPrefix(),
        'URL copied. Append URL Encoded Text in Shortcuts.',
        'Copy Auto-Sync URL'
    );
}

async function copyHealthQueryUrlTemplate(): Promise<void> {
    await copyTextWithFallback(
        buildHealthQuerySyncTemplate(),
        'Template copied. Replace the placeholders with your Health samples.',
        'Copy Quick URL Template'
    );
}

function testHealthAutoSyncDemo(): ShortcutPayloadSummary | null {
    const unit: string = appState.bodyProfile?.unit === 'kg' ? 'kg' : 'lb';
    const wt: string = unit === 'kg' ? '75.2' : '165.8';
    const demoHash: string = `#health-sync?steps=8940&active=545&resting=1710&weight=${wt}&unit=${unit}&bf=16.4&water=2250&date=${localDateKey()}`;
    const summary: ShortcutPayloadSummary | null = parseHealthSyncUrlPayload(demoHash);
    if (!summary) return null;
    previewSampleHealthImport(summary, 'Sample shortcut');
    return summary;
}

async function copyShortcutTemplate(): Promise<void> {
    await copyTextWithFallback(
        getActiveShortcutTemplate(),
        'Copied. In Shortcuts, paste into the Text action and fill the empty lines.',
        'Copy Shortcuts template'
    );
}

const HEALTH_SYNC_STALE_MS = 3 * 60 * 60 * 1000;

function healthBannerState(): HealthBannerInfo | null {
    if (appState.currentDate !== localDateKey()) return null;
    const nativeAndroid: boolean = typeof isNativeAndroid === 'function' && isNativeAndroid();
    const last: HealthSyncRecord | null | undefined = appState.lastHealthSync;
    if (last) {
        const age: number = Date.now() - new Date(last.at).getTime();
        return age >= HEALTH_SYNC_STALE_MS
            ? {
                  mode: 'sync',
                  sub: nativeAndroid
                      ? `Last synced ${timeAgo(last.at)}. Tap to sync Google Health Connect.`
                      : `Last synced ${timeAgo(last.at)}. Tap, then Paste.`
              }
            : null;
    }
    if ((!isAppleMobile() && !nativeAndroid) || appState.healthBannerDismissed || !appState.onboarded) {
        return null;
    }
    return {
        mode: 'setup',
        sub: nativeAndroid
            ? 'Google Health Connect · Samsung Health, Fitbit & Wear OS'
            : 'Steps, calories burned, weight and body fat'
    };
}

function renderHealthSyncBanner(): void {
    const bannerEl: HTMLElement | null = byId('health-sync-banner');
    if (!bannerEl) return;
    const state: HealthBannerInfo | null = healthBannerState();
    bannerEl.classList.toggle('hidden', !state);
    if (!state) return;
    const nativeAndroid: boolean = typeof isNativeAndroid === 'function' && isNativeAndroid();
    const titleEl: HTMLElement | null = byId('health-sync-banner-title');
    if (titleEl) {
        titleEl.innerText = nativeAndroid
            ? state.mode === 'setup'
                ? 'Connect Health Connect'
                : 'Sync Health Connect'
            : state.mode === 'setup'
              ? 'Link Apple Health'
              : 'Sync Apple Health';
    }
    const subEl: HTMLElement | null = byId('health-sync-banner-sub');
    if (subEl) subEl.innerText = state.sub;
    byId('health-sync-banner-x')?.classList.toggle('hidden', state.mode !== 'setup');
}

function onHealthBannerTap(): Promise<ShortcutPayloadSummary | null> | void {
    const state: HealthBannerInfo | null = healthBannerState();
    if (state?.mode === 'setup') {
        openHealthSync('guide');
        return;
    }
    if (typeof isNativeAndroid === 'function' && isNativeAndroid() && typeof syncAndroidHealthConnect === 'function') {
        return syncAndroidHealthConnect(14, false);
    }
    return syncFromAppleHealth();
}

function dismissHealthBanner(): void {
    appState.healthBannerDismissed = true;
    saveStateToLocalStorage();
    renderHealthSyncBanner();
}

function latestBodyFat(): { date: string; value: number } | null {
    const actMap: Record<string, ActivityRecord> = appState.activity || {};
    const days: string[] = Object.keys(actMap)
        .filter((d: string): boolean => {
            const bf: number | undefined = actMap[d]?.bodyFat;
            return typeof bf === 'number' && bf > 0;
        })
        .sort();
    const date: string | undefined = days[days.length - 1];
    if (!date) return null;
    const val: number | undefined = actMap[date]?.bodyFat;
    return typeof val === 'number' ? { date, value: val } : null;
}

function renderBodyFatLine(): void {
    const bfEl: HTMLElement | null = byId('weight-bodyfat');
    if (!bfEl) return;
    const fat: { date: string; value: number } | null = latestBodyFat();
    bfEl.classList.toggle('hidden', !fat);
    if (!fat) {
        bfEl.innerText = '';
        return;
    }
    const sourceVal = appState.activity?.[fat.date]?.source;
    const src: string =
        sourceVal === 'health-connect'
            ? 'from Health Connect'
            : sourceVal === 'samsung-health'
              ? 'from Samsung Health'
              : sourceVal === 'apple-health'
                ? 'from Apple Health'
                : 'imported';
    bfEl.innerText = `Body fat ${fat.value.toFixed(1)}% · ${formatDateShort(fat.date)}, ${src}`;
}

function renderHealthSyncStatus(): void {
    const text: string = healthSyncStatusText();
    const settingsEl: HTMLElement | null = byId('health-sync-status-settings');
    if (settingsEl) settingsEl.innerText = text || 'Not synced yet.';
    const row: HTMLElement | null = byId('health-sync-row');
    if (row) {
        row.classList.remove('hidden');
        const statusEl: HTMLElement | null = byId('health-sync-status');
        if (statusEl) {
            statusEl.innerText = appState.lastHealthSync
                ? `Synced ${timeAgo(appState.lastHealthSync.at)}`
                : '';
        }
    }
    const hcConnected: boolean =
        typeof isNativeAndroid === 'function' &&
        isNativeAndroid() &&
        typeof androidHealthConnectStatus !== 'undefined' &&
        Boolean(androidHealthConnectStatus?.available && androidHealthConnectStatus?.hasReadAccess);
    const hasHealthData: boolean = Boolean(appState.lastHealthSync || appState.lastHealthImport);
    const connected: boolean = hasHealthData || hcConnected;
    const railDot: HTMLElement | null = byId('rail-health-dot');
    if (railDot) {
        railDot.classList.toggle('is-connected', connected);
    }
    const hubPill: HTMLElement | null = byId('health-hub-status-pill');
    if (hubPill) {
        hubPill.classList.toggle('on', connected);
        hubPill.classList.toggle('off', !connected);
        hubPill.innerText = appState.lastHealthSync
            ? `Synced ${timeAgo(appState.lastHealthSync.at)}`
            : hcConnected
              ? androidHealthConnectStatus.hasWriteAccess
                  ? '2-Way Connected'
                  : 'Connected'
              : appState.lastHealthImport
                ? 'File imported'
                : 'Ready to connect';
    }
    const hubFileStatus: HTMLElement | null = byId('health-hub-file-status');
    if (hubFileStatus) {
        const last = appState.lastHealthImport;
        hubFileStatus.innerText = last
            ? `Last import ${timeAgo(last.at)} (${last.from ? formatDateShort(last.from) : ''} – ${last.to ? formatDateShort(last.to) : ''})`
            : 'No health files imported yet.';
    }
    byId('health-hub-remove-btn')?.classList.toggle('hidden', !hasHealthData);
    renderHealthSyncBanner();
}

function snapshotHealthState(dates: string[]): HealthStateSnapshot {
    return JSON.parse(
        JSON.stringify({
            activity: appState.activity || {},
            weightHistory: appState.weightHistory || [],
            exercise: Object.fromEntries(
                dates.map((d: string): [string, ExerciseEntry[] | null] => [
                    d,
                    appState.dailyLogs[d]?.exercise || null
                ])
            ),
            water: Object.fromEntries(
                dates.map((d: string): [string, number | undefined] => [
                    d,
                    appState.dailyLogs[d]?.water
                ])
            ),
            lastHealthImport: appState.lastHealthImport || null,
            lastHealthSync: appState.lastHealthSync || null
        })
    ) as HealthStateSnapshot;
}

function restoreHealthState(snap: HealthStateSnapshot): void {
    appState.activity = snap.activity;
    appState.weightHistory = snap.weightHistory;
    appState.lastHealthImport = snap.lastHealthImport;
    appState.lastHealthSync = snap.lastHealthSync;
    for (const [date, exercise] of Object.entries(snap.exercise)) {
        const log: DayLog | undefined = appState.dailyLogs[date];
        if (!log) continue;
        if (exercise) log.exercise = exercise;
        else delete log.exercise;
    }
    if (snap.water) {
        for (const [date, water] of Object.entries(snap.water)) {
            const log: DayLog | undefined = appState.dailyLogs[date];
            if (!log) continue;
            if (typeof water === 'number') log.water = water;
        }
    }
    saveStateToLocalStorage();
}

function applyShortcutSync(summary: ShortcutPayloadSummary): ShortcutPayloadSummary {
    const nativeAndroid: boolean = typeof isNativeAndroid === 'function' && isNativeAndroid();
    const resolvedOrigin: string = summary.origin || (nativeAndroid ? 'health-connect' : 'apple-health');
    const normalizedSummary: ShortcutPayloadSummary = { ...summary, origin: resolvedOrigin };
    const snapshot: HealthStateSnapshot = snapshotHealthState(Object.keys(normalizedSummary.days || {}));
    applyHealthImport(normalizedSummary);
    appState.lastHealthSync = {
        at: new Date().toISOString(),
        from: normalizedSummary.from,
        to: normalizedSummary.to,
        counts: normalizedSummary.counts,
        origin: resolvedOrigin
    };
    saveStateToLocalStorage();
    renderAll();
    renderTodayCoachingCard();
    renderHealthImportStatus();
    if (appState.activeTab === 'progress') {
        setProgressSubTab(appState.progressSubTab || 'weight');
    }
    if (appState.activeTab === 'dashboard') {
        renderDashboardTab();
    }

    const todayKey: string = localDateKey();
    const today: ActivityRecord = appState.activity?.[todayKey] || {};
    const details: string[] = normalizedSummary.days?.[todayKey]
        ? [
              today.caloriesOut
                  ? `${today.caloriesOut.toLocaleString('en-US')} kcal burned${today.caloriesOutEstimated ? ' (est.)' : ''}`
                  : '',
              today.steps !== undefined ? `${today.steps.toLocaleString('en-US')} steps` : '',
              normalizedSummary.days[todayKey].waterMl
                  ? `${Math.round(normalizedSummary.days[todayKey].waterMl!).toLocaleString('en-US')} ml water`
                  : ''
          ].filter(Boolean)
        : [];

    const fromStr: string = normalizedSummary.from ? formatDateShort(normalizedSummary.from) : '';
    const toStr: string = normalizedSummary.to ? formatDateShort(normalizedSummary.to) : '';
    const span: string = normalizedSummary.from === normalizedSummary.to ? fromStr : `${fromStr} – ${toStr}`;
    const providerName: string =
        resolvedOrigin === 'health-connect'
            ? 'Health Connect'
            : resolvedOrigin === 'samsung-health'
              ? 'Samsung Health'
              : 'Apple Health';

    showToast(
        `Synced ${providerName} (${span})${details.length ? `\nToday: ${details.join(', ')}` : ''}`,
        false,
        {
            label: 'Undo',
            onClick: (): void => {
                restoreHealthState(snapshot);
                renderAll();
                renderTodayCoachingCard();
                renderHealthImportStatus();
                showToast('Sync undone.');
            }
        },
        7000
    );
    return normalizedSummary;
}

async function syncFromAppleHealth(): Promise<ShortcutPayloadSummary | null> {
    if (typeof isNativeAndroid === 'function' && isNativeAndroid() && typeof syncAndroidHealthConnect === 'function') {
        return syncAndroidHealthConnect(14, false);
    }
    let text: string = '';
    let readable: boolean = false;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.readText) {
        try {
            text = await navigator.clipboard.readText();
            readable = true;
        } catch (_e) {
            // Clipboard blocked or dismissed: fall back to manual paste sheet.
        }
    }
    const fromUrlOrJson: ShortcutPayloadSummary | null =
        parseHealthSyncUrlPayload(text) || parseHealthAutoExportJson(text);
    if (fromUrlOrJson) {
        if (overlayStack.includes('modal-health-sync')) closeHealthSync();
        return applyShortcutSync(fromUrlOrJson);
    }
    const report: ShortcutReport = shortcutReport(text, { requireHeader: false });
    if (report.summary && (report.header || report.problemCount === 0)) {
        if (overlayStack.includes('modal-health-sync')) closeHealthSync();
        return applyShortcutSync(report.summary);
    }
    if (readable && text.trim() && (report.header || report.parsed > 0)) {
        openHealthSync('diagnose', text);
        return null;
    }
    openHealthSync(readable ? 'no-data' : 'paste');
    return null;
}

let activeHealthHubTab: 'sync' | 'file' | 'export' = 'sync';
let healthDropzoneBound = false;

function initHealthDropzone(): void {
    if (healthDropzoneBound) return;
    const zone: HTMLElement | null = byId('health-file-dropzone');
    if (!zone || typeof zone.addEventListener !== 'function') return;
    healthDropzoneBound = true;
    zone.addEventListener('dragover', (e: DragEvent): void => {
        e.preventDefault();
        zone.classList.add('is-dragover');
    });
    zone.addEventListener('dragleave', (): void => {
        zone.classList.remove('is-dragover');
    });
    zone.addEventListener('drop', (e: DragEvent): void => {
        e.preventDefault();
        zone.classList.remove('is-dragover');
        const files: File[] = Array.from(e.dataTransfer?.files || []);
        if (files.length) void processHealthFileList(files);
    });
}

function setHealthHubTab(tab: 'sync' | 'file' | 'export'): void {
    const valid: 'sync' | 'file' | 'export' = tab === 'file' || tab === 'export' ? tab : 'sync';
    activeHealthHubTab = valid;
    (['sync', 'file', 'export'] as const).forEach((t): void => {
        const panel: HTMLElement | null = byId(`health-hub-panel-${t}`);
        if (panel) {
            panel.classList.toggle('hidden', t !== valid);
            if (t === valid) panel.scrollTop = 0;
        }
        const btn: HTMLElement | null = byId(`health-hub-tab-${t}`);
        if (btn) {
            btn.classList.toggle('is-active', t === valid);
            if (typeof btn.setAttribute === 'function') {
                btn.setAttribute('aria-selected', String(t === valid));
            }
        }
    });
    if (valid === 'export') {
        renderAppleHealthWriteBackPreview();
    } else if (valid === 'file') {
        initHealthDropzone();
        renderHealthSyncStatus();
    } else {
        updateHealthShortcutBuilder();
        if (typeof refreshAndroidHealthConnectStatus === 'function') {
            void refreshAndroidHealthConnectStatus();
        }
    }
}

function loadSampleHealthAutoExportJson(): void {
    const d0: string = localDateKey();
    const d1: string = localDateKey(localDayOffset(-1));
    const d2: string = localDateKey(localDayOffset(-2));
    const sample = {
        data: {
            metrics: [
                {
                    name: 'step_count',
                    units: 'count',
                    data: [
                        { date: `${d2} 00:00:00`, qty: 8420 },
                        { date: `${d1} 00:00:00`, qty: 10150 },
                        { date: `${d0} 00:00:00`, qty: 9240 }
                    ]
                },
                {
                    name: 'active_energy',
                    units: 'kcal',
                    data: [
                        { date: `${d2} 00:00:00`, qty: 480 },
                        { date: `${d1} 00:00:00`, qty: 625 },
                        { date: `${d0} 00:00:00`, qty: 530 }
                    ]
                },
                {
                    name: 'basal_energy_burned',
                    units: 'kcal',
                    data: [
                        { date: `${d2} 00:00:00`, qty: 1710 },
                        { date: `${d1} 00:00:00`, qty: 1720 },
                        { date: `${d0} 00:00:00`, qty: 1715 }
                    ]
                },
                {
                    name: 'weight_body_mass',
                    units: appState.bodyProfile?.unit === 'kg' ? 'kg' : 'lb',
                    data: [
                        { date: `${d0} 07:30:00`, qty: appState.bodyProfile?.unit === 'kg' ? 75.4 : 166.2 }
                    ]
                },
                {
                    name: 'body_fat_percentage',
                    units: '%',
                    data: [{ date: `${d0} 07:30:00`, qty: 16.2 }]
                },
                {
                    name: 'dietary_water',
                    units: 'mL',
                    data: [{ date: `${d0} 18:00:00`, qty: 2400 }]
                }
            ]
        }
    };
    const parsed: ShortcutPayloadSummary | null = parseHealthAutoExportJson(JSON.stringify(sample));
    if (!parsed) return;
    const nativeAndroid: boolean = typeof isNativeAndroid === 'function' && isNativeAndroid();
    if (nativeAndroid) {
        parsed.origin = 'health-connect';
    }
    const sampleFileName: string = nativeAndroid
        ? 'SamsungHealth-Fitbit-Sample.json'
        : 'HealthAutoExport-Sample.json';
    previewSampleHealthImport(parsed, sampleFileName);
}

// A sample should only update the diary if the user confirms the preview.
function previewSampleHealthImport(parsed: ShortcutPayloadSummary, sampleFileName: string): void {
    const summary: MergedHealthSummary = mergeHealthResults([
        summaryToHealthFileResult(parsed, sampleFileName)
    ]);
    pendingHealthImport = summary;
    if (overlayStack.includes('modal-health-sync')) {
        closeHealthSync();
    }
    openHealthImportPreview(summary, [], true);
}

function buildTodayAppleHealthExportPayload(
    dateKey: string = appState.currentDate || localDateKey()
): AppleHealthWritePayload {
    const totals: DayTotalsSummary = dayTotals(dateKey);
    const micros: MicronutrientMap = computeMicrosForDay(dateKey);
    const waterMl: number = typeof dayWaterMl === 'function' ? dayWaterMl(dateKey) : Math.round((Number(getDayLog(dateKey).water) || 0) * 1000);
    return {
        app: 'MacroFlow',
        version: 1,
        date: dateKey,
        calories: Math.round(totals.calories),
        protein: Math.round(totals.protein * 10) / 10,
        carbs: Math.round(totals.carbs * 10) / 10,
        fat: Math.round(totals.fats * 10) / 10,
        fiber: Math.round(totals.fiber * 10) / 10,
        sugar: Math.round(totals.sugar * 10) / 10,
        saturatedFat: Math.round(totals.saturatedFat * 10) / 10,
        sodiumMg: Math.round(Number(micros.sodium) || 0),
        waterMl: Math.round(waterMl),
        itemCount: totals.itemCount
    };
}

function renderAppleHealthWriteBackPreview(): void {
    const payload: AppleHealthWritePayload = buildTodayAppleHealthExportPayload();
    const dateEl: HTMLElement | null = byId('health-writeback-date');
    if (dateEl) dateEl.innerText = formatDateShort(payload.date);

    const gridEl: HTMLElement | null = byId('health-writeback-grid');
    if (gridEl) {
        const items: [string, string][] = [
            ['Calories', `${payload.calories.toLocaleString('en-US')} kcal`],
            ['Protein', `${payload.protein} g`],
            ['Carbs', `${payload.carbs} g`],
            ['Fat', `${payload.fat} g`],
            ['Fiber', `${payload.fiber} g`],
            ['Sugar', `${payload.sugar} g`],
            ['Sodium', `${payload.sodiumMg.toLocaleString('en-US')} mg`],
            ['Water', `${payload.waterMl.toLocaleString('en-US')} ml`]
        ];
        gridEl.innerHTML = items
            .map(
                ([k, v]: [string, string]): string =>
                    `<div class="health-wb-cell"><span>${k}</span><b class="num">${v}</b></div>`
            )
            .join('');
    }
    const jsonEl: HTMLElement | null = byId('health-writeback-json');
    if (jsonEl) {
        jsonEl.innerText = JSON.stringify(payload, null, 2);
    }
}

async function copyTodayForAppleHealth(): Promise<void> {
    const payload: AppleHealthWritePayload = buildTodayAppleHealthExportPayload();
    const nativeAndroid: boolean = typeof isNativeAndroid === 'function' && isNativeAndroid();
    const targetName: string = nativeAndroid ? 'Health Connect' : 'Apple Health';
    await copyTextWithFallback(
        JSON.stringify(payload, null, 2),
        `Copied ${formatDateShort(payload.date)} nutrition JSON for ${targetName}.`,
        `Copy ${targetName} Nutrition JSON`
    );
}

async function launchAppleHealthWriteShortcut(): Promise<void> {
    if (typeof isNativeAndroid === 'function' && isNativeAndroid() && typeof writeTodayToAndroidHealthConnect === 'function') {
        await writeTodayToAndroidHealthConnect();
        return;
    }
    const payload: AppleHealthWritePayload = buildTodayAppleHealthExportPayload();
    const encoded: string = encodeURIComponent(JSON.stringify(payload));
    const shortcutUrl: string = `shortcuts://run-shortcut?name=MacroFlow%20Log%20Nutrition&input=text&text=${encoded}`;

    if (isAppleMobile() && typeof window !== 'undefined') {
        try {
            window.location.href = shortcutUrl;
            showToast('Opening Apple Shortcuts to write today’s nutrition to Apple Health…');
            return;
        } catch (_e) {
            // Fall back to clipboard copy below
        }
    }
    await copyTextWithFallback(
        JSON.stringify(payload, null, 2),
        'Nutrition JSON copied! On iPhone, tap "Open in Apple Shortcuts" to write directly into Apple Health.',
        'Apple Health Nutrition JSON'
    );
}

function openHealthSync(reason: string = 'guide', prefillText: string = ''): void {
    const nativeAndroid: boolean = typeof isNativeAndroid === 'function' && isNativeAndroid();
    const androidMsg: string =
        'Use Google Health Connect to share data with Samsung Health, Fitbit, Google Fit and Wear OS on this device.';
    const messages: Record<string, string> = nativeAndroid
        ? {
              'no-data': androidMsg,
              paste: androidMsg,
              diagnose: androidMsg,
              guide: androidMsg
          }
        : {
              'no-data':
                  'Your clipboard doesn\'t have Apple Health lines yet. Run your shortcut, paste its output below or tap Load sample.',
              paste:
                  'Run your "MacroFlow Health" Shortcut on iPhone (Auto-Sync URL or Clipboard), or paste lines below.',
              diagnose: 'Found Apple Health text on your clipboard, but some lines need attention:',
              guide: 'Sync activity, weight and nutrition with Apple Health.'
          };
    const msgEl: HTMLElement | null = byId('health-sync-message');
    if (msgEl) msgEl.innerText = messages[reason] || messages.guide;

    const pasteEl = domEl('health-sync-paste') as HTMLTextAreaElement | null;
    if (pasteEl) pasteEl.value = prefillText;
    const pasteSection = byId<HTMLDetailsElement>('health-apple-paste-wrap');
    if (pasteSection) {
        pasteSection.open = !nativeAndroid && (Boolean(prefillText) || ['paste', 'no-data', 'diagnose'].includes(reason));
    }
    previewPastedHealthData();

    const guide: HTMLElement | null = byId('health-sync-guide');
    const showGuide: boolean = !nativeAndroid && reason === 'guide' && !appState.lastHealthSync;
    if (guide) guide.classList.toggle('hidden', !showGuide);
    const toggleBtn: HTMLElement | null = byId('health-sync-guide-toggle');
    if (toggleBtn && typeof toggleBtn.setAttribute === 'function') {
        toggleBtn.setAttribute('aria-expanded', String(showGuide));
    }

    setHealthHubTab(reason === 'file' ? 'file' : reason === 'export' ? 'export' : 'sync');
    renderHealthSyncStatus();
    if (typeof renderAndroidHealthConnectUI === 'function') {
        renderAndroidHealthConnectUI();
    }
    updateHealthShortcutBuilder();
    showOverlay('modal-health-sync');
}

function previewPastedHealthData(): void {
    const previewEl: HTMLElement | null = byId('health-sync-preview');
    const pasteEl = domEl('health-sync-paste') as HTMLTextAreaElement | null;
    if (!previewEl || !pasteEl) return;
    const text: string = String(pasteEl.value || '').trim();
    if (!text) {
        previewEl.classList.add('hidden');
        previewEl.innerHTML = '';
        return;
    }

    const fromUrlOrJson: ShortcutPayloadSummary | null =
        parseHealthSyncUrlPayload(text) || parseHealthAutoExportJson(text);
    const report: ShortcutReport = fromUrlOrJson
        ? { summary: fromUrlOrJson, header: true, lines: 1, parsed: 1, problemCount: 0, problems: [] }
        : shortcutReport(text, { requireHeader: false });

    previewEl.classList.remove('hidden');
    const parts: string[] = [];
    if (report.summary) {
        const c: HealthCounts = report.summary.counts;
        const summaryParts: string[] = [
            c.steps ? `${c.steps} ${c.steps === 1 ? 'day' : 'days'} of steps` : '',
            c.calories ? `${c.calories} ${c.calories === 1 ? 'day' : 'days'} of calories` : '',
            c.weight ? `${c.weight} ${c.weight === 1 ? 'weight' : 'weights'}` : '',
            c.bodyFat ? `${c.bodyFat} body fat ${c.bodyFat === 1 ? 'reading' : 'readings'}` : '',
            c.water ? `${c.water} water ${c.water === 1 ? 'entry' : 'entries'}` : ''
        ].filter(Boolean);
        parts.push(
            `<div style="color:var(--ok);font-weight:600">\u2713 Ready to sync: ${escapeHTML(summaryParts.join(', '))}</div>`
        );
    } else {
        parts.push(
            '<div style="color:var(--warn);font-weight:600">No valid health lines recognized yet.</div>'
        );
    }
    if (Array.isArray(report.problems) && report.problems.length) {
        const items: string = report.problems
            .slice(0, 3)
            .map(
                (p: ShortcutProblem): string =>
                    `<div class="mt-1"><span class="mono">${escapeHTML(p.line)}</span> \u2014 ${escapeHTML(p.reason)}</div>`
            )
            .join('');
        parts.push(items);
    }
    previewEl.innerHTML = parts.join('');
}

function loadSampleHealthData(): void {
    const unit: string = appState.bodyProfile?.unit === 'kg' ? 'kg' : 'lb';
    const baseWeight: number = unit === 'kg' ? 75.2 : 165.8;
    const sampleSteps: number[] = [7420, 8910, 6540, 10230, 8120, 9450, 8640];
    const sampleActive: number[] = [410, 525, 380, 640, 470, 560, 515];
    const dates: string[] = [6, 5, 4, 3, 2, 1, 0].map((i: number): string =>
        localDateKey(localDayOffset(-i))
    );
    const today: string = localDateKey();
    const lines: string[] = [
        'MacroFlow Health',
        'steps',
        ...dates,
        ...sampleSteps.map((n: number): string => n.toLocaleString('en-US')),
        'active',
        ...dates,
        ...sampleActive.map(String),
        'weight',
        today,
        String(baseWeight),
        unit,
        'body fat',
        today,
        '0.214'
    ];
    const pasteEl = domEl('health-sync-paste') as HTMLTextAreaElement | null;
    if (pasteEl) {
        pasteEl.value = lines.join('\n');
        previewPastedHealthData();
    }
}

function toggleHealthSyncGuide(): void {
    const guide: HTMLElement | null = byId('health-sync-guide');
    if (!guide) return;
    const open: boolean = guide.classList.contains('hidden');
    guide.classList.toggle('hidden', !open);
    const toggleBtn: HTMLElement | null = byId('health-sync-guide-toggle');
    if (toggleBtn && typeof toggleBtn.setAttribute === 'function') {
        toggleBtn.setAttribute('aria-expanded', String(open));
    }
}

function closeHealthSync(): void {
    hideOverlay('modal-health-sync');
}

function syncPastedHealthData(): ShortcutPayloadSummary | null {
    const pasteEl = domEl('health-sync-paste') as HTMLTextAreaElement | null;
    const text: string = String(pasteEl?.value || '');
    const fromUrlOrJson: ShortcutPayloadSummary | null =
        parseHealthSyncUrlPayload(text) || parseHealthAutoExportJson(text);
    if (fromUrlOrJson) {
        closeHealthSync();
        return applyShortcutSync(fromUrlOrJson);
    }
    const report: ShortcutReport = shortcutReport(text, { requireHeader: false });
    if (!report.summary) {
        previewPastedHealthData();
        const hint: string =
            (Array.isArray(report.problems) ? report.problems[0]?.reason : undefined) ||
            'Paste lines like steps;2026-11-08;8432, Health Auto Export JSON, or tap Load sample.';
        showToast(`No steps, calories or weight found. ${hint}`, true);
        return null;
    }
    closeHealthSync();
    return applyShortcutSync(report.summary);
}
