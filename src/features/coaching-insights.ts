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

let cachedChartWidth = 0;
let cachedChartWidthKey = '';
let chartWidthResizeBound = false;

function chartWidthOf(targetEl: HTMLElement | null, fallback: number = 330): number {
    if (
        !chartWidthResizeBound &&
        typeof window !== 'undefined' &&
        typeof window.addEventListener === 'function'
    ) {
        chartWidthResizeBound = true;
        window.addEventListener(
            'resize',
            (): void => {
                cachedChartWidth = 0;
                cachedChartWidthKey = '';
            },
            { passive: true }
        );
    }
    const vpW: number =
        typeof window !== 'undefined' && typeof window.innerWidth === 'number' ? window.innerWidth : 0;
    const key: string = vpW > 0 ? `${vpW}|${appState?.activeTab || ''}` : '';
    if (key && cachedChartWidth > 0 && cachedChartWidthKey === key) {
        return cachedChartWidth;
    }
    if (vpW > 0 && vpW <= 680) {
        const mobileResolved: number = Math.max(240, Math.round(vpW - 60));
        cachedChartWidth = mobileResolved;
        cachedChartWidthKey = key;
        return mobileResolved;
    }
    const w: number = targetEl
        ? targetEl.clientWidth ||
          (typeof targetEl.getBoundingClientRect === 'function' ? targetEl.getBoundingClientRect().width : 0)
        : 0;
    const resolved: number = Math.max(240, Math.round(w > 0 ? w : fallback));
    if (key && w > 0) {
        cachedChartWidth = resolved;
        cachedChartWidthKey = key;
    }
    return resolved;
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
// v3.54.0: Liquid Glass Nutrition SVG Visualization Engine
// Zero-collision goal pills, vertical frosted spotlight columns, smooth cubic
// splines, luminous glass gradients, and 1-tap CSP-safe day inspection.
// ============================================================================

interface NutBurnPoint {
    readonly key: string;
    readonly label: string;
    readonly fullDate: string;
    readonly burn: number;
    readonly intake: number | null;
    readonly selected: boolean;
}

function nutFmtCompact(n: number): string {
    const v: number = Math.round(Number(n) || 0);
    if (Math.abs(v) >= 10000) return `${(v / 1000).toFixed(1).replace(/\.0$/, '')}k`;
    if (Math.abs(v) >= 1000) return `${(v / 1000).toFixed(1).replace(/\.0$/, '')}k`;
    return String(v);
}

function nutNiceScale(maxData: number, goalVal?: number | null): { yMax: number; mid: number } {
    const rawMax: number = Math.max(1, Number(maxData) || 0, Number(goalVal) || 0);
    const padded: number = rawMax * 1.16;
    const exp: number = Math.pow(10, Math.floor(Math.log10(padded)));
    const frac: number = padded / exp;
    const niceFrac: number = frac <= 1.2 ? 1.2 : frac <= 1.5 ? 1.5 : frac <= 2 ? 2 : frac <= 2.5 ? 2.5 : frac <= 3 ? 3 : frac <= 4 ? 4 : frac <= 5 ? 5 : frac <= 6 ? 6 : frac <= 8 ? 8 : 10;
    const rawYMax: number = Math.max(2, Math.round(niceFrac * exp));
    const yMax: number = rawYMax < 100 && rawYMax % 2 !== 0 ? rawYMax + 1 : rawYMax;
    return { yMax, mid: yMax / 2 };
}

function nutPickLabelIndices(count: number, selectedIdx: number = -1): Set<number> {
    const out = new Set<number>();
    if (count <= 0) return out;
    if (count <= 9) {
        for (let i = 0; i < count; i++) out.add(i);
        return out;
    }
    const step: number = count <= 16 ? 3 : count <= 31 ? 6 : Math.ceil(count / 5);
    const minGap: number = count <= 16 ? 2 : Math.max(6, Math.ceil(count / 5));
    for (let i = 0; i < count; i += step) {
        if (count - 1 - i < Math.floor(step * 0.75)) continue;
        out.add(i);
    }
    out.add(count - 1);
    if (selectedIdx >= 0 && selectedIdx < count) {
        for (const idx of [...out]) {
            if (idx !== selectedIdx && Math.abs(idx - selectedIdx) < minGap) {
                out.delete(idx);
            }
        }
        out.add(selectedIdx);
    }
    return out;
}

function nutDayLabelSvg(
    cx: number,
    baseY: number,
    label: string,
    selected: boolean,
    padL: number,
    w: number,
    padR: number
): string {
    const safeLabel = escapeHTML(label);
    const halfW = Math.max(10, label.length * 3.7 + 5.5);
    const pillW = halfW * 2;
    const minX = Math.max(2, padL - 6);
    const maxX = w - Math.max(2, padR - 2);
    if (selected) {
        const pillX = Math.max(minX, Math.min(maxX - pillW, cx - halfW));
        const textX = pillX + halfW;
        return (
            `<rect class="nc-day-pill" x="${pillX.toFixed(1)}" y="${(baseY + 6).toFixed(1)}" width="${pillW.toFixed(1)}" height="16" rx="8"/>` +
            `<text class="nc-day-txt is-sel" x="${textX.toFixed(1)}" y="${(baseY + 17.5).toFixed(1)}" text-anchor="middle">${safeLabel}</text>`
        );
    }
    const textHalf = Math.max(5, label.length * 3.1);
    const clampedX = Math.max(minX + textHalf, Math.min(maxX - textHalf, cx));
    return `<text class="nc-day-txt" x="${clampedX.toFixed(1)}" y="${(baseY + 17.5).toFixed(1)}" text-anchor="middle">${safeLabel}</text>`;
}

function nutPickGoalPillX(
    barTopYs: { xCenter: number; topY: number }[],
    goalY: number,
    padL: number,
    plotW: number,
    pillW: number
): number {
    const candidates: number[] = [
        padL + plotW - pillW,
        padL + 2,
        padL + Math.round((plotW - pillW) / 2)
    ];
    let bestX: number = candidates[0];
    let bestScore = -1e9;
    for (const cx of candidates) {
        const left = cx - 4;
        const right = cx + pillW + 4;
        let minClearance = 999;
        for (const b of barTopYs) {
            if (b.xCenter >= left && b.xCenter <= right) {
                const clearance = b.topY - goalY;
                if (clearance < minClearance) minClearance = clearance;
            }
        }
        // Prefer candidates with clear vertical room above bars; gently prefer right-anchored when tied
        const tieBonus = cx === candidates[0] ? 1.5 : 0;
        const score = minClearance + tieBonus;
        if (score > bestScore) {
            bestScore = score;
            bestX = cx;
        }
    }
    return bestX;
}

function nutRoundedBarPath(
    x: number,
    y: number,
    w: number,
    h: number,
    rTop: number,
    rBot: number
): string {
    const cw: number = Math.max(0.5, w);
    const ch: number = Math.max(0.5, h);
    const rt: number = Math.min(rTop, cw / 2, ch / 2);
    const rb: number = Math.min(rBot, cw / 2, ch / 2);
    const x2 = x + cw;
    const y2 = y + ch;
    return [
        `M${(x + rt).toFixed(2)},${y.toFixed(2)}`,
        `H${(x2 - rt).toFixed(2)}`,
        rt > 0 ? `A${rt.toFixed(2)},${rt.toFixed(2)} 0 0 1 ${x2.toFixed(2)},${(y + rt).toFixed(2)}` : '',
        `V${(y2 - rb).toFixed(2)}`,
        rb > 0 ? `A${rb.toFixed(2)},${rb.toFixed(2)} 0 0 1 ${(x2 - rb).toFixed(2)},${y2.toFixed(2)}` : '',
        `H${(x + rb).toFixed(2)}`,
        rb > 0 ? `A${rb.toFixed(2)},${rb.toFixed(2)} 0 0 1 ${x.toFixed(2)},${(y2 - rb).toFixed(2)}` : '',
        `V${(y + rt).toFixed(2)}`,
        rt > 0 ? `A${rt.toFixed(2)},${rt.toFixed(2)} 0 0 1 ${(x + rt).toFixed(2)},${y.toFixed(2)}` : '',
        'Z'
    ]
        .filter(Boolean)
        .join(' ');
}

function nutMonotoneSplinePath(pts: { x: number; y: number }[]): string {
    if (!pts.length) return '';
    if (pts.length === 1) return `M${pts[0].x.toFixed(2)},${pts[0].y.toFixed(2)}`;
    if (pts.length === 2) {
        return `M${pts[0].x.toFixed(2)},${pts[0].y.toFixed(2)} L${pts[1].x.toFixed(2)},${pts[1].y.toFixed(2)}`;
    }
    const n = pts.length;
    const dx: number[] = [];
    const dy: number[] = [];
    const slope: number[] = [];
    for (let i = 0; i < n - 1; i++) {
        const ddx = Math.max(0.001, pts[i + 1].x - pts[i].x);
        const ddy = pts[i + 1].y - pts[i].y;
        dx.push(ddx);
        dy.push(ddy);
        slope.push(ddy / ddx);
    }
    const tangents: number[] = new Array(n).fill(0);
    tangents[0] = slope[0];
    tangents[n - 1] = slope[n - 2];
    for (let i = 1; i < n - 1; i++) {
        if (slope[i - 1] * slope[i] <= 0) {
            tangents[i] = 0;
        } else {
            const w1 = 2 * dx[i] + dx[i - 1];
            const w2 = dx[i] + 2 * dx[i - 1];
            tangents[i] = (w1 + w2) / (w1 / slope[i - 1] + w2 / slope[i]);
        }
    }
    const cmds: string[] = [`M${pts[0].x.toFixed(2)},${pts[0].y.toFixed(2)}`];
    for (let i = 0; i < n - 1; i++) {
        const h = dx[i] / 3;
        const c1x = pts[i].x + h;
        const c1y = pts[i].y + tangents[i] * h;
        const c2x = pts[i + 1].x - h;
        const c2y = pts[i + 1].y - tangents[i + 1] * h;
        cmds.push(
            `C${c1x.toFixed(2)},${c1y.toFixed(2)} ${c2x.toFixed(2)},${c2y.toFixed(2)} ${pts[i + 1].x.toFixed(2)},${pts[i + 1].y.toFixed(2)}`
        );
    }
    return cmds.join(' ');
}

function nutStackedCaloriesSvg(
    width: number,
    height: number,
    series: DailySeriesEntry[],
    goal: number
): string {
    if (rustWasm && rustWasm.raw && typeof rustWasm.nutStackedCaloriesSvg === 'function') {
        return rustWasm.nutStackedCaloriesSvg({ width, height, series, goal });
    }
    const w = Math.max(250, Math.round(width || 320));
    const h = Math.max(148, Math.round(height || 176));
    const padL = 34;
    const padR = 8;
    const padT = 22;
    const padB = 26;
    const plotW = Math.max(120, w - padL - padR);
    const plotH = Math.max(70, h - padT - padB);
    const baseY = padT + plotH;

    const maxKcal = series.reduce((m, d) => Math.max(m, Number(d.kcal) || 0), 0);
    const { yMax, mid } = nutNiceScale(maxKcal, goal);
    const yOf = (val: number): number => baseY - (Math.max(0, val) / yMax) * plotH;

    const n = Math.max(1, series.length);
    const slotW = plotW / n;
    const barW = Math.max(5, Math.min(28, slotW * (n <= 7 ? 0.54 : n <= 14 ? 0.62 : 0.72)));
    const selIdx = series.findIndex((d) => Boolean(d.selected));
    const labelIdx = nutPickLabelIndices(n, selIdx);
    const segGap = n <= 14 ? 1.5 : 0.8;
    const barR = Math.min(6, barW / 2.2);

    const defs = `<defs>
        <linearGradient id="nc-cal-pro" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fb7185"/><stop offset="100%" stop-color="#e11d48"/></linearGradient>
        <linearGradient id="nc-cal-carb" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#60a5fa"/><stop offset="100%" stop-color="#2563eb"/></linearGradient>
        <linearGradient id="nc-cal-fat" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fcd34d"/><stop offset="100%" stop-color="#d97706"/></linearGradient>
        <linearGradient id="nc-cal-other" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#94a3b8"/><stop offset="100%" stop-color="#475569"/></linearGradient>
        <linearGradient id="nc-cal-spot" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="rgba(52,211,153,0.16)"/><stop offset="100%" stop-color="rgba(52,211,153,0.02)"/></linearGradient>
    </defs>`;

    // Horizontal grid lines & Y ticks
    const gridParts: string[] = [];
    for (const tick of [0, mid, yMax]) {
        const y = yOf(tick);
        gridParts.push(
            `<line class="${tick === 0 ? 'nc-baseline' : 'nc-grid-line'}" x1="${padL}" y1="${y.toFixed(1)}" x2="${w - padR}" y2="${y.toFixed(1)}"/>`,
            `<text class="nc-axis-txt" x="${padL - 6}" y="${(y + 3).toFixed(1)}" text-anchor="end">${tick === 0 ? '0' : nutFmtCompact(tick)}</text>`
        );
    }

    const barTops: { xCenter: number; topY: number }[] = [];
    const barParts: string[] = [];
    let selectedTopInfo: { x: number; y: number; text: string } | null = null;

    series.forEach((d: DailySeriesEntry, i: number): void => {
        const cx = padL + slotW * (i + 0.5);
        const bx = cx - barW / 2;
        const safeKey = escapeHTML(d.key);
        const rowTitle = d.title || d.label || d.key || '';
        const rowGoal = Number.isFinite(Number(d.goal)) && Number(d.goal) > 0 ? Number(d.goal) : Math.max(0, Number(goal) || 0);
        const title =
            d.kcal > 0
                ? `${rowTitle} · ${Math.round(d.kcal).toLocaleString('en-US')} / ${Math.round(rowGoal).toLocaleString('en-US')} kcal · ${Math.round(Number(d.protein) || 0)}g P · ${Math.round(Number(d.carbs) || 0)}g C · ${Math.round(Number(d.fats) || 0)}g F`
                : `${rowTitle} · No meals logged`;

        const spotlight = d.selected
            ? `<rect x="${(cx - Math.min(slotW * 0.44, barW * 0.85)).toFixed(1)}" y="${padT}" width="${(Math.min(slotW * 0.44, barW * 0.85) * 2).toFixed(1)}" height="${plotH.toFixed(1)}" rx="9" fill="url(#nc-cal-spot)"/>`
            : '';

        // Macro kcal proportions scaled cleanly to total kcal
        const rawP = Math.max(0, d.protein * 4);
        const rawC = Math.max(0, d.carbs * 4);
        const rawF = Math.max(0, d.fats * 9);
        const rawSum = rawP + rawC + rawF;
        const totalKcal = Math.max(0, Number(d.kcal) || 0);
        const segVals: { val: number; fill: string }[] =
            totalKcal > 0
                ? rawSum > 0
                    ? [
                          { val: (rawP / rawSum) * totalKcal, fill: 'url(#nc-cal-pro)' },
                          { val: (rawC / rawSum) * totalKcal, fill: 'url(#nc-cal-carb)' },
                          { val: (rawF / rawSum) * totalKcal, fill: 'url(#nc-cal-fat)' }
                      ].filter((s) => s.val > 0.5)
                    : [{ val: totalKcal, fill: 'url(#nc-cal-other)' }]
                : [];

        const segPaths: string[] = [];
        let topY = baseY;
        if (segVals.length > 0) {
            const totalH = Math.max(4, baseY - yOf(totalKcal));
            const effGap =
                segVals.length > 1 ? Math.min(segGap, Math.max(0, (totalH / segVals.length) * 0.25)) : 0;
            const usableH = Math.max(2, totalH - effGap * Math.max(0, segVals.length - 1));
            const minSegH = Math.min(1.5, usableH / segVals.length);
            const segHeights = segVals.map((seg) => Math.max(minSegH, (seg.val / totalKcal) * usableH));
            const sumH = segHeights.reduce((acc, v) => acc + v, 0);
            if (sumH > usableH && sumH > 0) {
                const scaleH = usableH / sumH;
                for (let sIdx = 0; sIdx < segHeights.length; sIdx++) segHeights[sIdx] *= scaleH;
            }
            let curBottom = baseY;
            segVals.forEach((seg, sIdx) => {
                const segH = segHeights[sIdx];
                const segTop = curBottom - segH;
                const isBot = sIdx === 0;
                const isTop = sIdx === segVals.length - 1;
                const pathD = nutRoundedBarPath(
                    bx,
                    segTop,
                    barW,
                    segH,
                    isTop ? barR : 1.5,
                    isBot ? Math.min(3, barR) : 1.5
                );
                segPaths.push(`<path d="${pathD}" fill="${seg.fill}"/>`);
                if (isTop) {
                    // Subtle glass specular rim across top cap
                    segPaths.push(
                        `<line x1="${(bx + 2).toFixed(1)}" y1="${(segTop + 1.1).toFixed(1)}" x2="${(bx + barW - 2).toFixed(1)}" y2="${(segTop + 1.1).toFixed(1)}" stroke="rgba(255,255,255,0.42)" stroke-width="1" stroke-linecap="round"/>`
                    );
                    topY = segTop;
                }
                curBottom = segTop - effGap;
            });
            barTops.push({ xCenter: cx, topY });
            if (d.selected && n <= 14) {
                selectedTopInfo = { x: cx, y: topY, text: nutFmtCompact(totalKcal) };
            }
        } else {
            // Subtle empty-day floor notch
            segPaths.push(
                `<rect x="${bx.toFixed(1)}" y="${(baseY - 3).toFixed(1)}" width="${barW.toFixed(1)}" height="3" rx="1.5" class="nc-ghost-bar"/>`
            );
        }

        const showLbl = d.selected || labelIdx.has(i);
        const dayLblSvg = showLbl
            ? nutDayLabelSvg(cx, baseY, d.label, Boolean(d.selected), padL, w, padR)
            : '';

        barParts.push(
            `<g class="nc-hit" role="button" tabindex="0" aria-label="${escapeHTML(title)}" onclick="selectInsightsDay('${safeKey}')">` +
                `<title>${escapeHTML(title)}</title>` +
                spotlight +
                segPaths.join('') +
                dayLblSvg +
                `<rect x="${(padL + slotW * i).toFixed(1)}" y="${padT}" width="${slotW.toFixed(1)}" height="${(plotH + padB).toFixed(1)}" fill="transparent"/>` +
                `</g>`
        );
    });

    // Goal line + smart non-colliding pill
    let goalSvg = '';
    let goalPillBox: { x1: number; x2: number; y1: number; y2: number } | null = null;
    if (goal > 0) {
        const gy = yOf(goal);
        const pillText = `Goal ${nutFmtCompact(goal)}`;
        const pillW = Math.max(54, pillText.length * 5.8 + 14);
        const pillH = 16;
        const pillX = nutPickGoalPillX(barTops, gy, padL, plotW, pillW);
        const pillY = Math.max(2, gy - pillH - 3);
        goalPillBox = { x1: pillX - 3, x2: pillX + pillW + 3, y1: pillY - 2, y2: pillY + pillH + 2 };
        goalSvg =
            `<line class="nc-goal-line" x1="${padL}" y1="${gy.toFixed(1)}" x2="${w - padR}" y2="${gy.toFixed(1)}"/>` +
            `<rect class="nc-goal-pill-bg" x="${pillX.toFixed(1)}" y="${pillY.toFixed(1)}" width="${pillW.toFixed(1)}" height="${pillH}" rx="8"/>` +
            `<text class="nc-goal-pill-txt" x="${(pillX + pillW / 2).toFixed(1)}" y="${(pillY + 11.2).toFixed(1)}" text-anchor="middle">${escapeHTML(pillText)}</text>`;
    }

    // Selected-day top value label (only render if it doesn't collide with goal pill)
    let selValSvg = '';
    if (selectedTopInfo) {
        const info = selectedTopInfo as { x: number; y: number; text: string };
        const ty = Math.max(12, info.y - 6);
        const collidesGoal =
            goalPillBox !== null &&
            info.x >= goalPillBox.x1 - 14 &&
            info.x <= goalPillBox.x2 + 14 &&
            ty >= goalPillBox.y1 - 4 &&
            ty <= goalPillBox.y2 + 10;
        if (!collidesGoal) {
            selValSvg = `<text class="nc-val-txt" x="${info.x.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="middle">${escapeHTML(info.text)}</text>`;
        }
    }

    return `<svg class="nut-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="Daily calories stacked bar chart">${defs}${gridParts.join('')}${barParts.join('')}${goalSvg}${selValSvg}</svg>`;
}

function nutSingleMetricBarSvg(opts: {
    idPrefix: string;
    width: number;
    height: number;
    items: {
        key: string;
        label: string;
        title: string;
        value: number;
        hitGoal: boolean;
        selected: boolean;
    }[];
    goal: number;
    goalText: string;
    theme: 'protein' | 'steps';
    unitSuffix?: string;
}): string {
    if (rustWasm && rustWasm.raw && typeof rustWasm.nutSingleMetricBarSvg === 'function') {
        return rustWasm.nutSingleMetricBarSvg(opts as unknown as Record<string, unknown>);
    }
    const w = Math.max(250, Math.round(opts.width || 320));
    const h = Math.max(142, Math.round(opts.height || 168));
    const padL = 34;
    const padR = 8;
    const padT = 22;
    const padB = 26;
    const plotW = Math.max(120, w - padL - padR);
    const plotH = Math.max(68, h - padT - padB);
    const baseY = padT + plotH;

    const maxVal = opts.items.reduce((m, d) => Math.max(m, Number(d.value) || 0), 0);
    const { yMax, mid } = nutNiceScale(maxVal, opts.goal);
    const yOf = (val: number): number => baseY - (Math.max(0, val) / yMax) * plotH;

    const n = Math.max(1, opts.items.length);
    const slotW = plotW / n;
    const barW = Math.max(5, Math.min(28, slotW * (n <= 7 ? 0.54 : n <= 14 ? 0.62 : 0.72)));
    const barR = Math.min(7, barW / 2.1);
    const selIdx = opts.items.findIndex((d) => Boolean(d.selected));
    const labelIdx = nutPickLabelIndices(n, selIdx);
    const px = opts.idPrefix;

    const isPro = opts.theme === 'protein';
    const defs = isPro
        ? `<defs>
            <linearGradient id="${px}-hit" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fb7185"/><stop offset="100%" stop-color="#e11d48"/></linearGradient>
            <linearGradient id="${px}-low" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="rgba(251,113,133,0.44)"/><stop offset="100%" stop-color="rgba(225,29,72,0.18)"/></linearGradient>
            <linearGradient id="${px}-spot" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="rgba(251,113,133,0.16)"/><stop offset="100%" stop-color="rgba(251,113,133,0.02)"/></linearGradient>
          </defs>`
        : `<defs>
            <linearGradient id="${px}-hit" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#34d399"/><stop offset="55%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#0284c7"/></linearGradient>
            <linearGradient id="${px}-low" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="rgba(56,189,248,0.52)"/><stop offset="100%" stop-color="rgba(2,132,199,0.22)"/></linearGradient>
            <linearGradient id="${px}-spot" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="rgba(56,189,248,0.16)"/><stop offset="100%" stop-color="rgba(56,189,248,0.02)"/></linearGradient>
          </defs>`;

    const gridParts: string[] = [];
    for (const tick of [0, mid, yMax]) {
        const y = yOf(tick);
        gridParts.push(
            `<line class="${tick === 0 ? 'nc-baseline' : 'nc-grid-line'}" x1="${padL}" y1="${y.toFixed(1)}" x2="${w - padR}" y2="${y.toFixed(1)}"/>`,
            `<text class="nc-axis-txt" x="${padL - 6}" y="${(y + 3).toFixed(1)}" text-anchor="end">${tick === 0 ? '0' : nutFmtCompact(tick)}</text>`
        );
    }

    const barTops: { xCenter: number; topY: number }[] = [];
    const barParts: string[] = [];
    let selectedTopInfo: { x: number; y: number; text: string } | null = null;
    const dotColor = isPro ? '#fda4af' : '#6ee7b7';
    const lowRim = isPro ? 'rgba(251,113,133,0.58)' : 'rgba(56,189,248,0.58)';

    opts.items.forEach((item, i) => {
        const cx = padL + slotW * (i + 0.5);
        const bx = cx - barW / 2;
        const safeKey = escapeHTML(item.key);
        const spotlight = item.selected
            ? `<rect x="${(cx - Math.min(slotW * 0.44, barW * 0.85)).toFixed(1)}" y="${padT}" width="${(Math.min(slotW * 0.44, barW * 0.85) * 2).toFixed(1)}" height="${plotH.toFixed(1)}" rx="9" fill="url(#${px}-spot)"/>`
            : '';

        let barEl = '';
        if (item.value > 0) {
            const bh = Math.max(4, baseY - yOf(item.value));
            const topY = baseY - bh;
            const pathD = nutRoundedBarPath(bx, topY, barW, bh, barR, Math.min(3, barR));
            const fillRef = item.hitGoal ? `url(#${px}-hit)` : `url(#${px}-low)`;
            const rimStroke = item.hitGoal ? 'rgba(255,255,255,0.42)' : lowRim;
            const hitDot =
                item.hitGoal && n <= 14 && !item.selected
                    ? `<circle cx="${cx.toFixed(1)}" cy="${Math.max(padT - 5, topY - 6).toFixed(1)}" r="2.2" fill="${dotColor}"/>`
                    : '';
            barEl =
                `<path d="${pathD}" fill="${fillRef}"${item.hitGoal ? '' : ` stroke="${lowRim}" stroke-width="0.9"`}/>` +
                `<line x1="${(bx + 2.2).toFixed(1)}" y1="${(topY + 1.2).toFixed(1)}" x2="${(bx + barW - 2.2).toFixed(1)}" y2="${(topY + 1.2).toFixed(1)}" stroke="${rimStroke}" stroke-width="1" stroke-linecap="round"/>` +
                hitDot;
            barTops.push({ xCenter: cx, topY });
            if (item.selected && n <= 14) {
                const vText =
                    opts.theme === 'steps'
                        ? nutFmtCompact(item.value)
                        : `${Math.round(item.value)}${opts.unitSuffix || ''}`;
                selectedTopInfo = { x: cx, y: topY, text: vText };
            }
        } else {
            barEl = `<rect x="${bx.toFixed(1)}" y="${(baseY - 3).toFixed(1)}" width="${barW.toFixed(1)}" height="3" rx="1.5" class="nc-ghost-bar"/>`;
        }

        const showLbl = item.selected || labelIdx.has(i);
        const dayLblSvg = showLbl
            ? nutDayLabelSvg(cx, baseY, item.label, Boolean(item.selected), padL, w, padR)
            : '';

        barParts.push(
            `<g class="nc-hit" role="button" tabindex="0" aria-label="${escapeHTML(item.title)}" onclick="selectInsightsDay('${safeKey}')">` +
                `<title>${escapeHTML(item.title)}</title>` +
                spotlight +
                barEl +
                dayLblSvg +
                `<rect x="${(padL + slotW * i).toFixed(1)}" y="${padT}" width="${slotW.toFixed(1)}" height="${(plotH + padB).toFixed(1)}" fill="transparent"/>` +
                `</g>`
        );
    });

    let goalSvg = '';
    let goalPillBox: { x1: number; x2: number; y1: number; y2: number } | null = null;
    if (opts.goal > 0) {
        const gy = yOf(opts.goal);
        const pillW = Math.max(54, opts.goalText.length * 5.8 + 14);
        const pillH = 16;
        const pillX = nutPickGoalPillX(barTops, gy, padL, plotW, pillW);
        const pillY = Math.max(2, gy - pillH - 3);
        goalPillBox = { x1: pillX - 3, x2: pillX + pillW + 3, y1: pillY - 2, y2: pillY + pillH + 2 };
        goalSvg =
            `<line class="nc-goal-line" x1="${padL}" y1="${gy.toFixed(1)}" x2="${w - padR}" y2="${gy.toFixed(1)}"/>` +
            `<rect class="nc-goal-pill-bg" x="${pillX.toFixed(1)}" y="${pillY.toFixed(1)}" width="${pillW.toFixed(1)}" height="${pillH}" rx="8"/>` +
            `<text class="nc-goal-pill-txt" x="${(pillX + pillW / 2).toFixed(1)}" y="${(pillY + 11.2).toFixed(1)}" text-anchor="middle">${escapeHTML(opts.goalText)}</text>`;
    }

    let selValSvg = '';
    if (selectedTopInfo) {
        const info = selectedTopInfo as { x: number; y: number; text: string };
        const ty = Math.max(12, info.y - 6);
        const collidesGoal =
            goalPillBox !== null &&
            info.x >= goalPillBox.x1 - 14 &&
            info.x <= goalPillBox.x2 + 14 &&
            ty >= goalPillBox.y1 - 4 &&
            ty <= goalPillBox.y2 + 10;
        if (!collidesGoal) {
            selValSvg = `<text class="nc-val-txt" x="${info.x.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="middle">${escapeHTML(info.text)}</text>`;
        }
    }

    return `<svg class="nut-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${escapeHTML(opts.theme)} daily bar chart">${defs}${gridParts.join('')}${barParts.join('')}${goalSvg}${selValSvg}</svg>`;
}

function nutAdaptiveBurnSplineSvg(
    width: number,
    height: number,
    points: NutBurnPoint[],
    baselineTdee: number
): string {
    if (rustWasm && rustWasm.raw && typeof rustWasm.nutAdaptiveBurnSplineSvg === 'function') {
        return rustWasm.nutAdaptiveBurnSplineSvg({ width, height, points, baselineTdee });
    }
    const w = Math.max(250, Math.round(width || 320));
    const h = Math.max(150, Math.round(height || 172));
    const padL = 36;
    const padR = 12;
    const padT = 22;
    const padB = 26;
    const plotW = Math.max(120, w - padL - padR);
    const plotH = Math.max(70, h - padT - padB);
    const baseY = padT + plotH;

    const allVals: number[] = [];
    points.forEach((p) => {
        if (p.burn > 0) allVals.push(p.burn);
        if (p.intake !== null && p.intake > 0) allVals.push(p.intake);
    });
    if (baselineTdee > 0) allVals.push(baselineTdee);
    const rawMin = allVals.length ? Math.min(...allVals) : 1500;
    const rawMax = allVals.length ? Math.max(...allVals) : 2800;
    const span = Math.max(300, rawMax - rawMin);
    const yMin = Math.max(0, Math.floor((rawMin - span * 0.18) / 100) * 100);
    const yMax = Math.ceil((rawMax + span * 0.22) / 100) * 100;
    const yMid = Math.round((yMin + yMax) / 2);
    const yOf = (val: number): number =>
        baseY - ((Math.max(yMin, Math.min(yMax, val)) - yMin) / Math.max(1, yMax - yMin)) * plotH;

    const n = Math.max(1, points.length);
    const xOf = (i: number): number =>
        n === 1 ? padL + plotW / 2 : padL + (i / (n - 1)) * plotW;
    const selIdx = points.findIndex((p) => Boolean(p.selected));
    const labelIdx = nutPickLabelIndices(n, selIdx);

    const defs = `<defs>
        <linearGradient id="nc-tdee-stroke" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#fcd34d"/><stop offset="55%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#fb923c"/></linearGradient>
        <linearGradient id="nc-tdee-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="rgba(251,191,36,0.28)"/><stop offset="65%" stop-color="rgba(245,158,11,0.07)"/><stop offset="100%" stop-color="rgba(245,158,11,0)"/></linearGradient>
        <linearGradient id="nc-tdee-spot" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="rgba(251,191,36,0.18)"/><stop offset="100%" stop-color="rgba(251,191,36,0.01)"/></linearGradient>
    </defs>`;

    const gridParts: string[] = [];
    for (const tick of [yMin, yMid, yMax]) {
        const y = yOf(tick);
        gridParts.push(
            `<line class="${tick === yMin ? 'nc-baseline' : 'nc-grid-line'}" x1="${padL}" y1="${y.toFixed(1)}" x2="${w - padR}" y2="${y.toFixed(1)}"/>`,
            `<text class="nc-axis-txt" x="${padL - 6}" y="${(y + 3).toFixed(1)}" text-anchor="end">${nutFmtCompact(tick)}</text>`
        );
    }

    const burnCoords = points
        .map((p, i) => (p.burn > 0 ? { x: xOf(i), y: yOf(p.burn) } : null))
        .filter((v): v is { x: number; y: number } => v !== null);
    const intakeCoords = points
        .map((p, i) => (p.intake !== null && p.intake > 0 ? { x: xOf(i), y: yOf(p.intake), i } : null))
        .filter((v): v is { x: number; y: number; i: number } => v !== null);

    const burnCurveD = nutMonotoneSplinePath(burnCoords);
    const areaD =
        burnCoords.length >= 2
            ? `${burnCurveD} L${burnCoords[burnCoords.length - 1].x.toFixed(2)},${baseY.toFixed(2)} L${burnCoords[0].x.toFixed(2)},${baseY.toFixed(2)} Z`
            : '';
    const intakeCurveD =
        intakeCoords.length >= 2 ? nutMonotoneSplinePath(intakeCoords) : '';

    // Deficit/surplus vertical guide stems connecting Eaten dot to Burn spline
    const stemParts: string[] = [];
    const dotParts: string[] = [];
    const hitParts: string[] = [];
    const slotW = plotW / n;

    points.forEach((p, i) => {
        const cx = xOf(i);
        const by = yOf(p.burn);
        const validIntake = p.intake !== null && Number.isFinite(p.intake) && p.intake > 0 ? p.intake : null;
        const iy = validIntake !== null ? yOf(validIntake) : null;
        const safeKey = escapeHTML(p.key);
        const title = `${p.fullDate} · Burn ${p.burn.toLocaleString('en-US')} kcal${validIntake !== null ? ` · Eaten ${validIntake.toLocaleString('en-US')} kcal` : ''}`;

        if (p.selected) {
            stemParts.push(
                `<rect x="${(cx - 10).toFixed(1)}" y="${padT}" width="20" height="${plotH.toFixed(1)}" rx="10" fill="url(#nc-tdee-spot)"/>`,
                `<line x1="${cx.toFixed(1)}" y1="${padT}" x2="${cx.toFixed(1)}" y2="${baseY.toFixed(1)}" stroke="rgba(251,191,36,0.34)" stroke-width="1" stroke-dasharray="2 3"/>`
            );
        }

        if (iy !== null && validIntake !== null) {
            const isDef = validIntake <= p.burn;
            if (p.burn > 0) {
                stemParts.push(
                    `<line x1="${cx.toFixed(1)}" y1="${by.toFixed(1)}" x2="${cx.toFixed(1)}" y2="${iy.toFixed(1)}" stroke="${isDef ? 'rgba(52,211,153,0.34)' : 'rgba(251,113,133,0.38)'}" stroke-width="${p.selected ? '2' : '1.25'}" stroke-linecap="round"/>`
                );
            }
            dotParts.push(
                `<circle cx="${cx.toFixed(1)}" cy="${iy.toFixed(1)}" r="${p.selected ? '4.8' : '3.6'}" class="nc-dot-core" stroke="#34d399" stroke-width="${p.selected ? '2.4' : '1.9'}"/>`
            );
        }

        if (p.burn > 0 && (p.selected || n <= 10)) {
            dotParts.push(
                `<circle cx="${cx.toFixed(1)}" cy="${by.toFixed(1)}" r="${p.selected ? '4.5' : '2.6'}" fill="#fbbf24" stroke="${p.selected ? '#ffffff' : 'rgba(15,23,42,0.7)'}" stroke-width="${p.selected ? '1.8' : '1'}"/>`
            );
        }

        const showLbl = p.selected || labelIdx.has(i);
        const dayLblSvg = showLbl
            ? nutDayLabelSvg(cx, baseY, p.label, Boolean(p.selected), padL, w, padR)
            : '';

        const hitX = n === 1 ? padL : Math.max(padL, cx - slotW / 2);
        const hitW = n === 1 ? plotW : Math.min(w - padR - hitX, slotW);
        hitParts.push(
            `<g class="nc-hit" role="button" tabindex="0" aria-label="${escapeHTML(title)}" onclick="selectInsightsDay('${safeKey}')">` +
                `<title>${escapeHTML(title)}</title>` +
                dayLblSvg +
                `<rect x="${hitX.toFixed(1)}" y="${padT}" width="${Math.max(12, hitW).toFixed(1)}" height="${(plotH + padB).toFixed(1)}" fill="transparent"/>` +
                `</g>`
        );
    });

    // Profile Estimate dashed reference line + smart non-colliding pill
    let refSvg = '';
    if (baselineTdee > 0) {
        const gy = yOf(baselineTdee);
        const pillText = `Profile ${nutFmtCompact(baselineTdee)}`;
        const pillW = Math.max(66, pillText.length * 5.6 + 14);
        const pillH = 16;
        const curveBarTops = burnCoords.map((pt) => ({ xCenter: pt.x, topY: pt.y }));
        const pillX = nutPickGoalPillX(curveBarTops, gy, padL, plotW, pillW);
        const pillY = Math.max(2, gy - pillH - 3);
        refSvg =
            `<line class="nc-goal-line" x1="${padL}" y1="${gy.toFixed(1)}" x2="${w - padR}" y2="${gy.toFixed(1)}"/>` +
            `<rect class="nc-goal-pill-bg" x="${pillX.toFixed(1)}" y="${pillY.toFixed(1)}" width="${pillW.toFixed(1)}" height="${pillH}" rx="8"/>` +
            `<text class="nc-goal-pill-txt" x="${(pillX + pillW / 2).toFixed(1)}" y="${(pillY + 11.2).toFixed(1)}" text-anchor="middle">${escapeHTML(pillText)}</text>`;
    }

    return (
        `<svg class="nut-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="Daily calorie burn trend chart">` +
        defs +
        gridParts.join('') +
        (areaD ? `<path d="${areaD}" fill="url(#nc-tdee-area)"/>` : '') +
        refSvg +
        stemParts.join('') +
        (intakeCurveD
            ? `<path d="${intakeCurveD}" fill="none" stroke="rgba(52,211,153,0.52)" stroke-width="1.6" stroke-dasharray="3 3" stroke-linecap="round"/>`
            : '') +
        `<path d="${burnCurveD}" fill="none" stroke="url(#nc-tdee-stroke)" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>` +
        dotParts.join('') +
        hitParts.join('') +
        `</svg>`
    );
}

function nutPairedBalanceSvg(
    width: number,
    height: number,
    series: DailySeriesEntry[],
    todayKey: string
): string {
    if (rustWasm && rustWasm.raw && typeof rustWasm.nutPairedBalanceSvg === 'function') {
        return rustWasm.nutPairedBalanceSvg({ width, height, series, todayKey });
    }
    const w = Math.max(250, Math.round(width || 320));
    const h = Math.max(150, Math.round(height || 174));
    const padL = 34;
    const padR = 8;
    const padT = 22;
    const padB = 26;
    const plotW = Math.max(120, w - padL - padR);
    const plotH = Math.max(70, h - padT - padB);
    const baseY = padT + plotH;

    let maxVal = 0;
    const rows = series.map((d) => {
        const isTodayPending = Boolean(todayKey) && d.key >= todayKey;
        const eaten = !isTodayPending && d.burned ? Math.round(Math.max(0, Number(d.kcal) || 0)) : 0;
        const burned = !isTodayPending && d.burned ? Math.round(Math.max(0, Number(d.burned) || 0)) : 0;
        if (eaten > 0 && burned > 0) {
            maxVal = Math.max(maxVal, eaten, burned);
        }
        return { d, eaten, burned, isTodayPending };
    });

    const { yMax, mid } = nutNiceScale(maxVal, null);
    const yOf = (val: number): number => baseY - (Math.max(0, val) / yMax) * plotH;

    const n = Math.max(1, rows.length);
    const slotW = plotW / n;
    const pairGap = n <= 10 ? 2.5 : 1.2;
    const singleW = Math.max(3, Math.min(14, (slotW * (n <= 7 ? 0.68 : 0.74) - pairGap) / 2));
    const barR = Math.min(5, singleW / 2);
    const selIdx = rows.findIndex((r) => Boolean(r.d.selected));
    const labelIdx = nutPickLabelIndices(n, selIdx);

    const defs = `<defs>
        <linearGradient id="nc-bal-eat" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#34d399"/><stop offset="100%" stop-color="#059669"/></linearGradient>
        <linearGradient id="nc-bal-burn" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fb923c"/><stop offset="100%" stop-color="#ea580c"/></linearGradient>
        <linearGradient id="nc-bal-spot" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="rgba(255,255,255,0.11)"/><stop offset="100%" stop-color="rgba(255,255,255,0.01)"/></linearGradient>
    </defs>`;

    const gridParts: string[] = [];
    for (const tick of [0, mid, yMax]) {
        const y = yOf(tick);
        gridParts.push(
            `<line class="${tick === 0 ? 'nc-baseline' : 'nc-grid-line'}" x1="${padL}" y1="${y.toFixed(1)}" x2="${w - padR}" y2="${y.toFixed(1)}"/>`,
            `<text class="nc-axis-txt" x="${padL - 6}" y="${(y + 3).toFixed(1)}" text-anchor="end">${tick === 0 ? '0' : nutFmtCompact(tick)}</text>`
        );
    }

    const barParts: string[] = [];
    rows.forEach(({ d, eaten, burned, isTodayPending }, i) => {
        const cx = padL + slotW * (i + 0.5);
        const totalPairW = singleW * 2 + pairGap;
        const x1 = cx - totalPairW / 2;
        const x2 = x1 + singleW + pairGap;
        const safeKey = escapeHTML(d.key);
        const diff = eaten - burned;
        const netStr = diff === 0 ? '0' : `${diff > 0 ? '+' : '−'}${Math.abs(diff).toLocaleString('en-US')}`;
        const title =
            eaten > 0 && burned > 0
                ? `${d.title} · Eaten ${eaten.toLocaleString('en-US')} kcal · Burned ${burned.toLocaleString('en-US')} kcal · Net ${netStr} kcal`
                : isTodayPending
                  ? `${d.title} · Today in progress`
                  : burned > 0 && eaten === 0
                    ? `${d.title} · No meals logged`
                    : `${d.title} · No burn data`;

        const spotlight = d.selected
            ? `<rect x="${(cx - Math.min(slotW * 0.46, totalPairW * 0.66)).toFixed(1)}" y="${padT}" width="${(Math.min(slotW * 0.46, totalPairW * 0.66) * 2).toFixed(1)}" height="${plotH.toFixed(1)}" rx="9" fill="url(#nc-bal-spot)"/>`
            : '';

        let innerBars = '';
        if (eaten > 0 && burned > 0) {
            const h1 = Math.max(4, baseY - yOf(eaten));
            const y1 = baseY - h1;
            const h2 = Math.max(4, baseY - yOf(burned));
            const y2 = baseY - h2;
            innerBars =
                `<path d="${nutRoundedBarPath(x1, y1, singleW, h1, barR, 2)}" fill="url(#nc-bal-eat)"/>` +
                `<line x1="${(x1 + 1.5).toFixed(1)}" y1="${(y1 + 1).toFixed(1)}" x2="${(x1 + singleW - 1.5).toFixed(1)}" y2="${(y1 + 1).toFixed(1)}" stroke="rgba(255,255,255,0.4)" stroke-width="0.9" stroke-linecap="round"/>` +
                `<path d="${nutRoundedBarPath(x2, y2, singleW, h2, barR, 2)}" fill="url(#nc-bal-burn)"/>` +
                `<line x1="${(x2 + 1.5).toFixed(1)}" y1="${(y2 + 1).toFixed(1)}" x2="${(x2 + singleW - 1.5).toFixed(1)}" y2="${(y2 + 1).toFixed(1)}" stroke="rgba(255,255,255,0.4)" stroke-width="0.9" stroke-linecap="round"/>`;

            if (n <= 8) {
                const topY = Math.min(y1, y2);
                const deltaStr =
                    diff === 0
                        ? '0'
                        : `${diff > 0 ? '+' : '−'}${Math.abs(diff) >= 1000 ? nutFmtCompact(Math.abs(diff)) : Math.abs(diff)}`;
                innerBars += `<text class="nc-delta-txt ${diff <= 0 ? 'is-def' : 'is-sur'}" x="${cx.toFixed(1)}" y="${Math.max(12, topY - 6).toFixed(1)}" text-anchor="middle">${deltaStr}</text>`;
            }
        } else if (isTodayPending) {
            const ghostH = Math.round(plotH * 0.42);
            const gy = baseY - ghostH;
            innerBars =
                `<rect x="${x1.toFixed(1)}" y="${gy.toFixed(1)}" width="${totalPairW.toFixed(1)}" height="${ghostH}" rx="5" class="nc-ghost-bar"/>` +
                (n <= 8
                    ? `<text class="nc-axis-txt" x="${cx.toFixed(1)}" y="${(gy - 5).toFixed(1)}" text-anchor="middle">live</text>`
                    : '');
        } else {
            innerBars = `<rect x="${x1.toFixed(1)}" y="${(baseY - 3).toFixed(1)}" width="${totalPairW.toFixed(1)}" height="3" rx="1.5" class="nc-ghost-bar"/>`;
        }

        const showLbl = d.selected || labelIdx.has(i);
        const dayLblSvg = showLbl
            ? nutDayLabelSvg(cx, baseY, d.label, Boolean(d.selected), padL, w, padR)
            : '';

        barParts.push(
            `<g class="nc-hit" role="button" tabindex="0" aria-label="${escapeHTML(title)}" onclick="selectInsightsDay('${safeKey}')">` +
                `<title>${escapeHTML(title)}</title>` +
                spotlight +
                innerBars +
                dayLblSvg +
                `<rect x="${(padL + slotW * i).toFixed(1)}" y="${padT}" width="${slotW.toFixed(1)}" height="${(plotH + padB).toFixed(1)}" fill="transparent"/>` +
                `</g>`
        );
    });

    return `<svg class="nut-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="Calories eaten versus burned chart">${defs}${gridParts.join('')}${barParts.join('')}</svg>`;
}

function nutMacroDonutSvg(kcalP: number, kcalC: number, kcalF: number, avgDailyKcal: number): string {
    if (rustWasm && rustWasm.raw && typeof rustWasm.nutMacroDonutSvg === 'function') {
        return rustWasm.nutMacroDonutSvg(kcalP, kcalC, kcalF, avgDailyKcal);
    }
    const size = 118;
    const cx = size / 2;
    const cy = size / 2;
    const r = 45;
    const sw = 12.5;
    const circ = 2 * Math.PI * r;
    const total = Math.max(0, kcalP + kcalC + kcalF);

    const defs = `<defs>
        <linearGradient id="nc-dn-pro" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fb7185"/><stop offset="100%" stop-color="#e11d48"/></linearGradient>
        <linearGradient id="nc-dn-carb" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#60a5fa"/><stop offset="100%" stop-color="#2563eb"/></linearGradient>
        <linearGradient id="nc-dn-fat" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fcd34d"/><stop offset="100%" stop-color="#d97706"/></linearGradient>
    </defs>`;

    const arcs: string[] = [];
    if (total > 0) {
        const parts = [
            { val: kcalP, stroke: 'url(#nc-dn-pro)' },
            { val: kcalC, stroke: 'url(#nc-dn-carb)' },
            { val: kcalF, stroke: 'url(#nc-dn-fat)' }
        ].filter((p) => p.val > 0);
        const minArc = parts.reduce((m, p) => Math.min(m, (p.val / total) * circ), Infinity);
        const gapPx = parts.length > 1 ? Math.min(15, Math.max(0, minArc * 0.65)) : 0;
        let offsetPx = 0;
        parts.forEach((part) => {
            const rawArc = (part.val / total) * circ;
            const segLen = Math.min(Math.max(1, rawArc - 0.5), Math.max(1.5, rawArc - gapPx));
            arcs.push(
                `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${part.stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-dasharray="${segLen.toFixed(2)} ${Math.max(0, circ - segLen).toFixed(2)}" stroke-dashoffset="${(-offsetPx).toFixed(2)}" transform="rotate(-90 ${cx} ${cy})"/>`
            );
            offsetPx += rawArc;
        });
    }

    const kcalDisplay =
        avgDailyKcal > 0 ? Math.round(avgDailyKcal).toLocaleString('en-US') : '—';

    return (
        `<svg class="nut-svg" viewBox="0 0 ${size} ${size}" role="img" aria-label="Macro split donut chart">` +
        defs +
        `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="rgba(148,163,184,0.14)" stroke-width="${sw}"/>` +
        `<circle cx="${cx}" cy="${cy}" r="${r - sw / 2 - 4}" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="1"/>` +
        arcs.join('') +
        `<text x="${cx}" y="${cy - 1}" text-anchor="middle" style="font-size:17px;font-weight:800;fill:var(--text);font-variant-numeric:tabular-nums;letter-spacing:-0.03em">${escapeHTML(kcalDisplay)}</text>` +
        `<text x="${cx}" y="${cy + 13}" text-anchor="middle" style="font-size:9px;font-weight:700;fill:var(--muted);text-transform:uppercase;letter-spacing:0.06em">kcal / day</text>` +
        `</svg>`
    );
}

// ============================================================================
// Adaptive TDEE Coaching Engine & Weekly Check-Ins
// ============================================================================

function coachingConfidenceLabel(conf: CoachingConfidence): string {
    switch (conf) {
        case 'high':
            return 'High confidence';
        case 'medium':
            return 'Moderate confidence';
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

let _adaptiveCoachingCacheKey = '';
let _adaptiveCoachingCacheVal: AdaptiveExpenditureOutput | null = null;

function getAdaptiveCoachingReport(): AdaptiveExpenditureOutput {
    const profile: BodyProfile = appState.bodyProfile || ({} as BodyProfile);
    const heightInVal: number = Number.isFinite(Number(profile.heightIn)) ? Number(profile.heightIn) : 9;
    const heightCm: number =
        profile.heightCm && Number(profile.heightCm) > 0
            ? Number(profile.heightCm)
            : ftInToCm(profile.heightFt || 5, heightInVal);
    const todayKey: string = localDateKey();
    const lastCheckIn: string | null = appState.settings?.lastCoachingCheckIn ?? null;
    const bfVal: number | null = latestBodyFat()?.value ?? null;

    const todayDate: Date = parseLocalDate(todayKey);
    const intakeDays: CoachingIntakeDayPayload[] = [];
    let intakeSig = '';
    for (let i: number = 59; i >= 0; i--) {
        const d: Date = localDayOffset(-i, todayDate);
        const date: string = localDateKey(d);
        const log: DayLog | undefined = appState.dailyLogs?.[date];
        let itemCount: number = 0;
        let calories: number = 0;
        if (log && log.meals) {
            const m = log.meals;
            for (let mi = 0; mi < MEAL_KEYS.length; mi++) {
                const items = m[MEAL_KEYS[mi]];
                if (!Array.isArray(items)) continue;
                for (let fi = 0; fi < items.length; fi++) {
                    const food = items[fi];
                    if (!food) continue;
                    itemCount++;
                    calories += Number(food.calories) || 0;
                }
            }
        }
        if (itemCount > 0) {
            intakeSig += `${i}:${itemCount}:${Math.round(calories)},`;
        }
        intakeDays.push({
            date,
            calories,
            logged: itemCount > 0
        });
    }

    const wh = Array.isArray(appState.weightHistory) ? appState.weightHistory : [];
    let whSig = `${wh.length}`;
    for (let i = 0; i < wh.length; i++) {
        const w = wh[i];
        if (w) whSig += `,${w.date}:${w.value}:${w.unit || ''}`;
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

    const cacheKey = `${profile.sex || 'male'}|${Number(profile.age) || 30}|${heightCm}|${Math.round(weightLbs * 10)}|${profile.activityLevel || 'moderate'}|${profile.goal || 'recomp'}|${profile.dietStyle || 'balanced'}|${todayKey}|${lastCheckIn || ''}|${bfVal ?? ''}|${whSig}|${intakeSig}`;
    if (cacheKey === _adaptiveCoachingCacheKey && _adaptiveCoachingCacheVal) {
        return _adaptiveCoachingCacheVal;
    }

    const base: TargetCalculationOutput = computeTargets({
        sex: profile.sex || 'male',
        age: Number(profile.age) || 30,
        heightCm,
        weightLbs,
        activity: profile.activityLevel || 'moderate',
        goal: profile.goal || 'recomp',
        dietStyle: profile.dietStyle || 'balanced'
    });

    const payload: CoachingEngineRequest = {
        baselineTdee: base.tdee,
        weightLbs,
        heightCm,
        bodyFatPct: bfVal,
        goal: profile.goal || 'recomp',
        dietStyle: profile.dietStyle || 'balanced',
        todayKey,
        lastCheckInDate: lastCheckIn,
        intakeDays,
        weightsKg
    };

    const result = computeAdaptiveExpenditure(payload as unknown as AdaptiveExpenditureInput);
    _adaptiveCoachingCacheKey = cacheKey;
    _adaptiveCoachingCacheVal = result;
    return result;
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
                tone: 'var(--nut-burn-ink)'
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
    const calloutEl: HTMLElement | null = byId('ins-tdee-callout');
    const legendEl: HTMLElement | null = byId('ins-tdee-legend');
    if (chartEl) {
        if (report.loggedDays < 4 || report.weighInCount < 2 || report.spanDays < 4 || report.series.length < 2) {
            const msg: string = `The chart needs at least 4 days of meals and 2 weigh-ins across 4 days. You have ${report.loggedDays} days of meals and ${report.weighInCount} weigh-ins.`;
            chartEl.innerHTML = chartEmpty('activity', msg);
            calloutEl?.classList.add('hidden');
            legendEl?.classList.add('hidden');
        } else {
            const win = activeInsightsWindow();
            const visible = report.series.filter(pt => pt.date >= win.startKey && pt.date <= win.endKey);
            const selectedKey: string = appState.currentDate || localDateKey();
            const points: NutBurnPoint[] = visible.map((pt: AdaptiveSeriesPoint): NutBurnPoint => {
                const d: Date = parseLocalDate(pt.date);
                const hasIntake: boolean =
                    typeof pt.intake === 'number' && Number.isFinite(pt.intake) && pt.intake > 0;
                return {
                    key: pt.date,
                    label:
                        visible.length <= 7
                            ? d.toLocaleDateString('en-US', { weekday: 'narrow' })
                            : `${d.getMonth() + 1}/${d.getDate()}`,
                    fullDate: formatDateShort(pt.date),
                    burn: Math.round(pt.tdee),
                    intake: hasIntake ? Math.round(pt.intake) : null,
                    selected: pt.date === selectedKey
                };
            });
            const activePt: NutBurnPoint =
                points.find((p: NutBurnPoint): boolean => p.selected) || points[points.length - 1];
            if (calloutEl && activePt) {
                const netVal: number | null =
                    activePt.intake !== null ? activePt.intake - activePt.burn : null;
                const netPill: string =
                    netVal !== null
                        ? `<span class="nut-callout-badge ${netVal <= 0 ? 'is-deficit' : 'is-surplus'}">${netVal > 0 ? '+' : '−'}${fmt(Math.abs(netVal))} net</span>`
                        : '<span class="nut-callout-badge">Burn only</span>';
                calloutEl.innerHTML = `<span class="nut-callout-date">${escapeHTML(activePt.fullDate)}</span><span class="nut-callout-metrics num"><b style="color:var(--nut-burn-ink)">${fmt(activePt.burn)}</b> burn${activePt.intake !== null ? ` · <b style="color:var(--ink-kcal)">${fmt(activePt.intake)}</b> eaten` : ''}</span>${netPill}`;
                calloutEl.classList.remove('hidden');
            }
            if (!activePt) calloutEl?.classList.add('hidden');
            legendEl?.classList.toggle('hidden', points.length < 2);
            chartEl.innerHTML = points.length > 1
                ? nutAdaptiveBurnSplineSvg(chartWidthOf(chartEl), 172, points, report.baselineTdee)
                : chartEmpty('activity', activePt
                    ? 'Choose a longer period to see the trend.'
                    : 'No burn estimates for these dates. Choose a more recent period.');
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

let lastDashboardTabSig = '';

function computeDashboardTabRenderSig(): string {
    const win: InsightsWindowInfo = activeInsightsWindow();
    const todayKey: string = localDateKey();
    const t = appState.targets || ({} as any);
    const s = appState.settings || ({} as any);
    const f = appState.fasting || ({} as any);
    const theme =
        typeof document !== 'undefined' && document.documentElement?.dataset
            ? String(document.documentElement.dataset.theme || '')
            : '';
    const logs = appState.dailyLogs || {};
    const parts: string[] = [
        appState.currentDate || '',
        todayKey,
        theme,
        `${win.days}:${win.startKey}:${win.endKey}:${win.isCustom ? 1 : 0}`,
        `${t.calories || 0}:${t.protein || 0}:${t.carbs || 0}:${t.fats || 0}:${t.fiber || 0}`,
        `${s.nutritionSection || ''}:${s.nutritionExpanded || ''}:${s.rdaProfile || ''}:${appState.bodyProfile?.sex || ''}`,
        `${f.isFasting ? 1 : 0}:${f.startDate || ''}:${f.targetHours || 16}:${Array.isArray(f.history) ? f.history.length : 0}`,
        `${appState.bestStreak || 0}:${Array.isArray(appState.weightHistory) ? appState.weightHistory.length : 0}`
    ];
    const activityMap = appState.activity || {};
    const endDate = parseLocalDate(win.endKey);
    const span = Math.min(35, Math.max(1, win.days));
    for (let i = 0; i < span; i++) {
        const k = localDateKey(localDayOffset(-i, endDate));
        const dl = logs[k];
        const act = activityMap[k];
        if (!dl && !act) continue;
        let cnt = 0;
        let cal = 0;
        let pro = 0;
        if (dl && dl.meals) {
            const m = dl.meals as unknown as Record<string, FoodItem[] | undefined>;
            for (const slot of ['breakfast', 'lunch', 'dinner', 'snacks']) {
                const arr = m[slot];
                if (!Array.isArray(arr)) continue;
                cnt += arr.length;
                for (let j = 0; j < arr.length; j++) {
                    const it = arr[j];
                    if (!it) continue;
                    cal += Number(it.calories) || 0;
                    pro += Number(it.protein) || 0;
                }
            }
        }
        const exLen = dl && Array.isArray(dl.exercise) ? dl.exercise.length : 0;
        const cafLen = dl && Array.isArray(dl.caffeine) ? dl.caffeine.length : 0;
        const feelLen = dl && Array.isArray(dl.feelingTags) ? dl.feelingTags.length : 0;
        parts.push(
            `${k}=${cnt}:${Math.round(cal)}:${Math.round(pro)}:${dl?.water || 0}:${act?.steps || 0}:${act?.caloriesOut || 0}:${dl?.dayType || ''}:${feelLen}:${exLen}:${cafLen}`
        );
    }
    return parts.join('|');
}

function renderDashboardTab(force = false): void {
    const sig: string = computeDashboardTabRenderSig();
    if (!force && sig === lastDashboardTabSig) {
        if (appState.fasting?.isFasting) updateFastingTime();
        applyNutritionSectionFilter(false);
        return;
    }
    lastDashboardTabSig = sig;
    resetFastingDomCache();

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

function chooseNutritionRange(value: string): void {
    if (value === 'custom') {
        openCustomInsightsRange();
    } else if (value === 'today') {
        jumpToToday();
        setInsightsRange(appState.insightsRange || 7);
    } else {
        setInsightsRange(Number(value));
    }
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
    bar?.classList.remove('hidden');
    startEl?.focus();
}

function applyCustomInsightsRange(): void {
    const startVal: string = String(domEl('insights-custom-start')?.value || '').trim();
    const endVal: string = String(domEl('insights-custom-end')?.value || '').trim();
    if (!startVal || !endVal) {
        showToast('Choose both a start date and an end date.', true);
        return;
    }
    const span = Math.abs(parseLocalDate(endVal).getTime() - parseLocalDate(startVal).getTime());
    if (Math.round(span / 86400000) >= 90) {
        showToast('Choose a date range of up to 90 days.', true);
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
    byId('tip-day-summary')?.classList.toggle('hidden', activeNutritionSection !== 'tips');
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
            if (typeof requestAnimationFrame === 'function') {
                requestAnimationFrame((): void => {
                    syncLiquidGlassSeg(strip, animatePill);
                });
            } else {
                syncLiquidGlassSeg(strip, animatePill);
            }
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

    const range = byId<HTMLSelectElement>('insights-range-seg');
    if (range) {
        range.value = win.isCustom ? 'custom' : String(days);
        const anchor = insightsEndDateKey();
        const isToday = anchor === localDateKey();
        const back = range.querySelector<HTMLOptionElement>('option[value="today"]');
        if (back) back.hidden = isToday;
        const singleDay = range.querySelector<HTMLOptionElement>('option[value="1"]');
        if (singleDay) singleDay.textContent = isToday ? 'Today' : formatDateShort(anchor);
        for (const n of [7, 14, 30]) {
            const item = range.querySelector<HTMLOptionElement>(`option[value="${n}"]`);
            if (item) item.textContent = isToday ? `Last ${n} days` : `${n} days`;
        }
    }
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

    const overview = byId('tab-content-dashboard');
    overview?.classList.toggle('no-food', !logged.length);
    overview?.classList.toggle('single-day', days === 1);
    byId('nutrition-start')?.classList.toggle('hidden', logged.length > 0);
    const startCopy = byId('nutrition-start-copy');
    if (startCopy) {
        startCopy.innerText = win.isCustom || endKey !== today
            ? 'No meals in this period. Choose another date range or add food to your diary.'
            : 'Add your first food to see how your calories and nutrients compare with your goals.';
    }
    const addLabel = byId('nutrition-start-label');
    if (addLabel) {
        const day = appState.currentDate;
        addLabel.innerText = day !== today ? `Add food for ${formatDateShort(day)}` : win.isCustom ? 'Add food for today' : 'Add food';
    }
    const heading = byId('calorie-summary-title');
    if (heading) heading.innerText = days === 1 ? 'Calories eaten' : 'Daily calories';
    const calRangeEl = byId('ins-cal-range');
    if (calRangeEl) {
        const date = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
        calRangeEl.innerText = date.formatRange(series[0].date, series[series.length - 1].date);
    }

    const selectedDay: DailySeriesEntry | undefined =
        series.find((d: DailySeriesEntry): boolean => Boolean(d.selected)) || series[series.length - 1];

    // 1. Calories
    const calEl: HTMLElement | null = byId('ins-cal-chart');
    const calCalloutEl: HTMLElement | null = byId('ins-cal-callout');
    const onTarget: number = logged.filter(
        (d: DailySeriesEntry): boolean => Math.abs(d.kcal - d.goal) <= d.goal * 0.1
    ).length;
    const calKpisEl: HTMLElement | null = byId('ins-cal-kpis');
    if (calKpisEl) {
        const dayCount = logged.length === 1 ? 'day' : 'days';
        const label = days === 1
            ? `${Math.round(100 * series[0].kcal / Math.max(1, series[0].goal))}% of your goal`
            : `Average over ${logged.length} logged ${dayCount}`;
        calKpisEl.innerHTML = logged.length
            ? kpisHtml([{ value: fmt(avg(logged, 'kcal')), unit: 'kcal', label }])
            : '';
        if (days > 1 && logged.length) {
            const hits = onTarget === 1 ? 'day' : 'days';
            calKpisEl.innerHTML += `<p>${onTarget} ${hits} within 10%<br>of your goal</p>`;
        }
    }
    if (calCalloutEl) {
        if (logged.length && selectedDay) {
            const pctGoal = Math.round((selectedDay.kcal / Math.max(1, selectedDay.goal)) * 100);
            const isHit = selectedDay.kcal > 0 && Math.abs(selectedDay.kcal - selectedDay.goal) <= selectedDay.goal * 0.1;
            calCalloutEl.innerHTML =
                selectedDay.kcal > 0
                    ? `<span class="nut-callout-date">${escapeHTML(selectedDay.title)}</span>` +
                      `<span class="nut-callout-metrics num"><b>${fmt(selectedDay.kcal)}</b> kcal</span>` +
                      `<span class="nut-callout-badge${isHit ? ' is-hit' : ''}">${isHit ? 'On target' : `${pctGoal}% of goal`}</span>`
                    : `<span class="nut-callout-date">${escapeHTML(selectedDay.title)}</span><span class="nut-callout-metrics">No meals · tap any bar</span>`;
            calCalloutEl.classList.remove('hidden');
        } else {
            calCalloutEl.classList.add('hidden');
        }
    }
    if (calEl) {
        calEl.innerHTML = logged.length
            ? nutStackedCaloriesSvg(
                  chartWidthOf(calEl),
                  174,
                  series,
                  appState.targets.calories || 2000
              )
            : chartEmpty('chart-column', 'Log food to see your daily calories here.');
    }

    // 2. Eaten vs burned (finished days with burn data)
    const balance: DailySeriesEntry[] = series.filter((d: DailySeriesEntry): boolean =>
        Boolean(d.burned && d.kcal > 0 && d.key < today)
    );
    const balCardEl: HTMLElement | null = byId('ins-bal-card');
    const balEl: HTMLElement | null = byId('ins-bal-chart');
    const balKpisEl: HTMLElement | null = byId('ins-bal-kpis');
    const balCalloutEl: HTMLElement | null = byId('ins-bal-callout');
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
        if (balCalloutEl) {
            const activeBal: DailySeriesEntry =
                selectedDay && selectedDay.key < today && selectedDay.burned && selectedDay.kcal > 0
                    ? selectedDay
                    : balance[balance.length - 1];
            if (activeBal && activeBal.burned) {
                const diff = Math.round(activeBal.kcal - activeBal.burned);
                balCalloutEl.innerHTML =
                    `<span class="nut-callout-date">${escapeHTML(activeBal.title)}</span>` +
                    `<span class="nut-callout-metrics num"><b style="color:var(--ink-kcal)">${fmt(activeBal.kcal)}</b> in · <b style="color:var(--burn)">${fmt(activeBal.burned)}</b> out</span>` +
                    `<span class="nut-callout-badge ${diff <= 0 ? 'is-deficit' : 'is-surplus'}">${diff > 0 ? '+' : '−'}${fmt(Math.abs(diff))} ${diff <= 0 ? 'deficit' : 'surplus'}</span>`;
                balCalloutEl.classList.remove('hidden');
            } else {
                balCalloutEl.classList.add('hidden');
            }
        }
        if (balEl) {
            balEl.innerHTML = nutPairedBalanceSvg(chartWidthOf(balEl), 174, series, today);
        }
    } else {
        if (balKpisEl) balKpisEl.innerHTML = '';
        balCalloutEl?.classList.add('hidden');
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
    const proteinCalloutEl: HTMLElement | null = byId('ins-protein-callout');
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
    if (proteinCalloutEl) {
        if (logged.length && selectedDay) {
            const proPct = Math.round((selectedDay.protein / Math.max(1, proteinTarget)) * 100);
            const proHit = selectedDay.protein >= proteinTarget * 0.9;
            proteinCalloutEl.innerHTML =
                selectedDay.protein > 0
                    ? `<span class="nut-callout-date">${escapeHTML(selectedDay.title)}</span>` +
                      `<span class="nut-callout-metrics num"><b style="color:var(--protein)">${Math.round(selectedDay.protein)}g</b> / ${proteinTarget}g protein</span>` +
                      `<span class="nut-callout-badge${proHit ? ' is-hit' : ''}">${proHit ? 'Goal hit' : `${proPct}%`}</span>`
                    : `<span class="nut-callout-date">${escapeHTML(selectedDay.title)}</span><span class="nut-callout-metrics">0g protein logged · tap any bar</span>`;
            proteinCalloutEl.classList.remove('hidden');
        } else {
            proteinCalloutEl.classList.add('hidden');
        }
    }
    if (proteinEl) {
        proteinEl.innerHTML = logged.length
            ? nutSingleMetricBarSvg({
                  idPrefix: 'nc-pro',
                  width: chartWidthOf(proteinEl),
                  height: 164,
                  items: series.map((d: DailySeriesEntry) => ({
                      key: d.key,
                      label: d.label,
                      title:
                          d.protein > 0
                              ? `${d.title} · ${Math.round(d.protein)} / ${proteinTarget} g protein (${Math.round((d.protein / Math.max(1, proteinTarget)) * 100)}%)`
                              : `${d.title} · 0 g protein logged`,
                      value: d.protein,
                      hitGoal: d.protein >= proteinTarget * 0.9,
                      selected: Boolean(d.selected)
                  })),
                  goal: proteinTarget,
                  goalText: `Target ${proteinTarget}g`,
                  theme: 'protein',
                  unitSuffix: 'g'
              })
            : chartEmpty('dumbbell', 'Log food to see protein by day.');
    }

    // 4. Macro split (average of logged days) vs targets
    const avgP: number = avg(logged, 'protein');
    const avgC: number = avg(logged, 'carbs');
    const avgF: number = avg(logged, 'fats');
    const avgDailyKcal: number = logged.length ? avg(logged, 'kcal') : 0;
    renderMacroPieChart(avgP, avgC, avgF, avgDailyKcal);
    const macroTitle = byId('macro-overview-title');
    if (macroTitle) macroTitle.innerText = days === 1 ? 'Nutrients' : 'Daily averages';
    const overviewBars = byId('macro-overview');
    if (overviewBars) {
        const nutrients: [string, number, number, string][] = [
            ['Protein', avgP, appState.targets.protein, 'protein'],
            ['Carbs', avgC, appState.targets.carbs, 'carbs'],
            ['Fat', avgF, appState.targets.fats, 'fat']
        ];
        overviewBars.innerHTML = nutrients.map(([label, intake, target, colour]) => {
            const width = target > 0 ? Math.min(100, Math.max(0, intake / target * 100)) : 0;
            const goal = target > 0 ? ` / ${fmt(target)} g` : '';
            return `<div class="nutrient-row">
                <span>${label}</span>
                <span class="nutrient-track" aria-hidden="true"><i style="width:${width}%;background:var(--${colour})"></i></span>
                <span><b>${fmt(intake)} g</b>${goal}</span>
            </div>`;
        }).join('');
    }

    const t: MacroTargets = appState.targets;
    const targetKcal: number = (t.protein || 0) * 4 + (t.carbs || 0) * 4 + (t.fats || 0) * 9;
    const pct = (p: number, c: number, f: number): number[] => splitMacroPercentages(p, c, f);
    const barClasses = ['is-seg-pro', 'is-seg-carb', 'is-seg-fat'];
    const bar = (vals: number[]): string =>
        `<div class="split-bar">${vals
            .map((v: number, i: number): string =>
                v
                    ? `<div class="${barClasses[i]}" style="width:${v}%">${v >= 12 ? `${v}%` : ''}</div>`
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
        const avgStepsVal = avg(withSteps, 'steps');
        const hit10k = withSteps.filter((d: DailySeriesEntry): boolean => (d.steps || 0) >= 10000).length;
        const bestSteps = withSteps.reduce((m: number, d: DailySeriesEntry): number => Math.max(m, d.steps || 0), 0);
        const stepsAvgEl: HTMLElement | null = byId('ins-steps-avg');
        if (stepsAvgEl) stepsAvgEl.innerText = `avg ${fmt(avgStepsVal)} / day`;
        const stepsKpisEl: HTMLElement | null = byId('ins-steps-kpis');
        if (stepsKpisEl) {
            stepsKpisEl.innerHTML = kpisHtml([
                {
                    value: fmt(avgStepsVal),
                    label: 'daily avg',
                    tone: 'var(--water)'
                },
                {
                    value: hit10k,
                    unit: `/ ${withSteps.length}`,
                    label: '10k+ days'
                },
                {
                    value: fmt(bestSteps),
                    label: 'best day'
                }
            ]);
        }
        const stepsCalloutEl: HTMLElement | null = byId('ins-steps-callout');
        if (stepsCalloutEl) {
            const activeStepDay: DailySeriesEntry =
                selectedDay && selectedDay.steps !== null && selectedDay.steps !== undefined
                    ? selectedDay
                    : withSteps[withSteps.length - 1];
            if (activeStepDay && activeStepDay.steps !== null && activeStepDay.steps !== undefined) {
                const stVal = Math.round(activeStepDay.steps);
                const stPct = Math.round((stVal / 10000) * 100);
                const stHit = stVal >= 10000;
                stepsCalloutEl.innerHTML =
                    `<span class="nut-callout-date">${escapeHTML(activeStepDay.title)}</span>` +
                    `<span class="nut-callout-metrics num"><b style="color:var(--water)">${fmt(stVal)}</b> steps</span>` +
                    `<span class="nut-callout-badge${stHit ? ' is-hit' : ''}">${stHit ? '10k+ hit' : `${stPct}% of 10k`}</span>`;
                stepsCalloutEl.classList.remove('hidden');
            } else {
                stepsCalloutEl.classList.add('hidden');
            }
        }
        const stepsEl: HTMLElement | null = byId('ins-steps-chart');
        if (stepsEl) {
            stepsEl.innerHTML = nutSingleMetricBarSvg({
                idPrefix: 'nc-stp',
                width: chartWidthOf(stepsEl),
                height: 162,
                items: series.map((d: DailySeriesEntry) => ({
                    key: d.key,
                    label: d.label,
                    title: `${d.title} · ${fmt(d.steps || 0)} steps`,
                    value: d.steps || 0,
                    hitGoal: (d.steps || 0) >= 10000,
                    selected: Boolean(d.selected)
                })),
                goal: 10000,
                goalText: '10k goal',
                theme: 'steps'
            });
        }
    }
}

function splitMacroPercentages(pGrams: number, cGrams: number, fGrams: number): [number, number, number] {
    const kcals: [number, number, number] = [
        Math.max(0, Number(pGrams) || 0) * 4,
        Math.max(0, Number(cGrams) || 0) * 4,
        Math.max(0, Number(fGrams) || 0) * 9
    ];
    const total: number = kcals[0] + kcals[1] + kcals[2];
    if (!(total > 0)) return [0, 0, 0];
    const exact: number[] = kcals.map((k: number): number => (k / total) * 100);
    const floors: number[] = exact.map((e: number): number => Math.floor(e));
    let remainder: number = 100 - (floors[0] + floors[1] + floors[2]);
    const order: number[] = [0, 1, 2].sort((a: number, b: number): number => {
        const diff: number = (exact[b] - floors[b]) - (exact[a] - floors[a]);
        return Math.abs(diff) > 1e-12 ? diff : a - b;
    });
    for (let i = 0; i < remainder && i < order.length; i++) {
        floors[order[i]] += 1;
    }
    return [floors[0], floors[1], floors[2]];
}

function renderMacroPieChart(
    pGrams: number,
    cGrams: number,
    fGrams: number,
    avgDailyKcal?: number
): void {
    const kcalP: number = Math.max(0, pGrams) * 4;
    const kcalC: number = Math.max(0, cGrams) * 4;
    const kcalF: number = Math.max(0, fGrams) * 9;
    const total: number = kcalP + kcalC + kcalF;
    const [pctP, pctC, pctF] = splitMacroPercentages(pGrams, cGrams, fGrams);

    const pEl = domEl('pie-protein-pct');
    if (pEl) pEl.innerText = pctP;
    const cEl = domEl('pie-carbs-pct');
    if (cEl) cEl.innerText = pctC;
    const fEl = domEl('pie-fats-pct');
    if (fEl) fEl.innerText = pctF;

    const t: MacroTargets = appState.targets || ({ protein: 150, carbs: 200, fats: 65 } as MacroTargets);
    const tTotal = (t.protein || 0) * 4 + (t.carbs || 0) * 4 + (t.fats || 0) * 9;
    const [tPctP, tPctC, tPctF] = splitMacroPercentages(t.protein, t.carbs, t.fats);

    const setGrams = (id: string, cur: number, tgt: number): void => {
        const el = byId(id);
        if (el) el.innerText = `${Math.round(cur)}g / ${Math.round(tgt || 0)}g`;
    };
    setGrams('pie-protein-grams', pGrams, t.protein || 150);
    setGrams('pie-carbs-grams', cGrams, t.carbs || 200);
    setGrams('pie-fats-grams', fGrams, t.fats || 65);

    const setDelta = (id: string, curPct: number, tgtPct: number): void => {
        const el = byId(id);
        if (!el) return;
        if (total <= 0 || tTotal <= 0) {
            el.innerText = '';
            el.classList.remove('is-close');
            return;
        }
        const d = curPct - tgtPct;
        const close = Math.abs(d) <= 2;
        el.innerText = d === 0 ? 'Exact' : `${d > 0 ? '+' : '−'}${Math.abs(d)}%`;
        el.classList.toggle('is-close', close);
    };
    setDelta('pie-protein-delta', pctP, tPctP);
    setDelta('pie-carbs-delta', pctC, tPctC);
    setDelta('pie-fats-delta', pctF, tPctF);

    const donutEl: HTMLElement | null = byId('ins-split-donut');
    if (donutEl) {
        const displayKcal =
            typeof avgDailyKcal === 'number' && avgDailyKcal > 0 ? avgDailyKcal : total;
        donutEl.innerHTML = nutMacroDonutSvg(kcalP, kcalC, kcalF, displayKcal);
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

let lastStreakSig = '';
let lastStreakCurrent = 0;
let lastStreakBest = 0;

function calculateStreak(): void {
    const todayKey: string = localDateKey();
    const logDates: string[] = Object.keys(appState.dailyLogs || {})
        .filter((d: string): boolean => {
            const log: DayLog | undefined = appState.dailyLogs[d];
            if (!log) return false;
            return Object.values(log.meals || {}).some((m): boolean => Boolean(m && m.length > 0));
        })
        .sort();

    if (logDates.length === 0) {
        lastStreakSig = '';
        setStreakText(0, appState.bestStreak || 0);
        return;
    }

    const sig = `${todayKey}|${appState.bestStreak || 0}|${logDates.length}|${logDates[0]}|${logDates[logDates.length - 1]}|${logDates.join(',')}`;
    if (sig === lastStreakSig) {
        setStreakText(lastStreakCurrent, lastStreakBest);
        return;
    }

    const { current: currentStreak, best: maxContig } = rustWasm.calculateStreakMetrics(
        logDates,
        todayKey
    );
    const bestStreak: number = Math.max(appState.bestStreak || 0, currentStreak, maxContig);
    appState.bestStreak = bestStreak;
    lastStreakSig = sig;
    lastStreakCurrent = currentStreak;
    lastStreakBest = bestStreak;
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
            const reached: boolean = typeof rec.goalReached === 'boolean' ? rec.goalReached : compH >= tgtH;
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
    const protoLabel = targetHours >= 24 ? `${targetHours}h` : `${targetHours}:${24 - targetHours}`;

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
        showToast('Fast started.');
    } else {
        const endIso: string = new Date().toISOString();
        if (appState.fasting.startDate) {
            const elapsedMs: number =
                new Date(endIso).getTime() - new Date(appState.fasting.startDate).getTime();
            const completedHours: number = elapsedMs / 3600000;
            if (Number.isFinite(completedHours) && completedHours >= 0.5) {
                const targetHrs: number = Number(appState.fasting.targetHours) || 16;
                const rec: FastRecord = {
                    startDate: appState.fasting.startDate,
                    endDate: endIso,
                    targetHours: targetHrs,
                    completedHours: Math.round(completedHours * 10) / 10,
                    goalReached: completedHours >= targetHrs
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
        showToast('Fast ended.');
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

let lastFastingDomTime = '';
let lastFastingDomPct = '';
let lastFastingDomOffset = '';
let lastFastingTodayTime = '';
let lastFastingTodayBadge = '';
let lastFastingTodayBadgeCls = '';

function resetFastingDomCache(): void {
    lastFastingDomTime = '';
    lastFastingDomPct = '';
    lastFastingDomOffset = '';
    lastFastingTodayTime = '';
    lastFastingTodayBadge = '';
    lastFastingTodayBadgeCls = '';
}

function updateFastingTime(): void {
    if (!appState.fasting?.isFasting || !appState.fasting.startDate) return;
    // Never mutate DOM / SVG inline styles mid-fling during active touch scroll
    if (typeof window !== 'undefined' && typeof requestAnimationFrame === 'function') {
        const g: any = window as any;
        const lastScrollAt: number = typeof g.__mfLastScrollAt === 'number' ? g.__mfLastScrollAt : 0;
        if (lastScrollAt > 0 && Date.now() - lastScrollAt < 240) return;
    }

    const targetHours: number = Number(appState.fasting.targetHours) || 16;
    const totalSec: number = Math.max(
        0,
        Math.floor((new Date().getTime() - new Date(appState.fasting.startDate).getTime()) / 1000)
    );
    const pad2 = (n: number): string => String(n).padStart(2, '0');
    const hh: string = pad2(Math.floor(totalSec / 3600));
    const mm: string = pad2(Math.floor((totalSec % 3600) / 60));
    const ss: string = pad2(totalSec % 60);

    const pct: number = Math.min(100, (totalSec / (targetHours * 3600)) * 100);
    const pctRounded: number = pct >= 100 ? 100 : Math.min(99, Math.round(pct));
    const activeTab: string = String(appState.activeTab || 'nutrition');
    const isBrowser: boolean = typeof window !== 'undefined' && typeof requestAnimationFrame === 'function';

    if (!isBrowser || activeTab === 'dashboard') {
        const timeStr = `${hh}h ${mm}m ${ss}s`;
        if (timeStr !== lastFastingDomTime) {
            const timeEl: HTMLElement | null = byId('fasting-time-display');
            if (timeEl) timeEl.innerText = timeStr;
            lastFastingDomTime = timeStr;
        }

        const pctStr = `${pctRounded}%`;
        if (pctStr !== lastFastingDomPct) {
            const pctEl: HTMLElement | null = byId('fasting-percent-display');
            if (pctEl) pctEl.innerText = pctStr;
            lastFastingDomPct = pctStr;
        }

        const offsetVal: number = Math.round((213.6 - (pct / 100) * 213.6) * 10) / 10;
        const offsetStr = String(offsetVal);
        if (offsetStr !== lastFastingDomOffset) {
            const ringEl = domEl('fasting-progress-ring');
            if (ringEl && ringEl.style) {
                ringEl.style.strokeDashoffset = offsetVal;
            }
            lastFastingDomOffset = offsetStr;
        }
    }

    if (!isBrowser || activeTab === 'nutrition' || activeTab === 'diary') {
        const todayTimeStr = `${hh}h ${mm}m / ${targetHours}h`;
        if (todayTimeStr !== lastFastingTodayTime) {
            const todayTimeEl: HTMLElement | null = byId('today-fasting-time');
            if (todayTimeEl) todayTimeEl.innerText = todayTimeStr;
            lastFastingTodayTime = todayTimeStr;
        }
        const badgeText = pct >= 100 ? 'Goal reached' : `Active · ${pctRounded}%`;
        const badgeCls = pct >= 100 ? 'badge brand' : 'badge ai';
        if (badgeText !== lastFastingTodayBadge || badgeCls !== lastFastingTodayBadgeCls) {
            const todayBadgeEl: HTMLElement | null = byId('today-fasting-badge');
            if (todayBadgeEl) {
                todayBadgeEl.innerText = badgeText;
                todayBadgeEl.className = badgeCls;
            }
            lastFastingTodayBadge = badgeText;
            lastFastingTodayBadgeCls = badgeCls;
        }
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
    if (
        !Number.isNaN(parsed.getTime()) &&
        parsed.getTime() <= nowMs &&
        nowMs - parsed.getTime() <= 168 * 3600000
    ) {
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
