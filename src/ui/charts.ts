// Interactive report charts. Selection is local to the chart until the reader
// explicitly opens a diary date. All coordinates are SVG viewBox units.
interface PlotSample {
    date: string;
    value: number | null;
    detail: string;
    extra?: string;
    segments?: ChartSegment[];
    comparison?: number;
    dot?: number;
    average?: number | null;
    target?: number;
    projected?: boolean;
    faint?: boolean;
}

interface PlotOptions {
    name: string;
    kind: 'bars' | 'line' | 'strength';
    color: string;
    samples: PlotSample[];
    selected?: number;
    calendar?: boolean;
    inspector?: HTMLElement | null;
    diary?: boolean;
    dotColor?: string;
}

function plotNumber(n: number): string {
    return Math.round(n).toLocaleString('en-US');
}

function plotBounds(values: number[], kind: PlotOptions['kind']): [number, number, number] {
    if (kind === 'strength') return [-1, 1, 2];
    if (kind === 'bars') {
        const max = nutNiceScale(Math.max(...values)).yMax;
        const ticks = max % 3 === 0 ? 3 : max % 5 === 0 && max % 4 !== 0 ? 5 : 4;
        return [0, Math.ceil(max / ticks) * ticks, ticks];
    }
    const min = Math.min(...values);
    const max = Math.max(...values);
    const pad = Math.max(.25, (max - min) * .12);
    const raw = (max - min + pad * 2) / 4;
    const power = 10 ** Math.floor(Math.log10(raw));
    const step = ([1, 2, 2.5, 5, 10].find(n => n * power >= raw) || 10) * power;
    const low = Math.max(0, Math.floor((min - pad) / step) * step);
    const ticks = Math.max(2, Math.ceil((max + pad - low) / step));
    return [low, low + ticks * step, ticks];
}

function mountPlot(host: HTMLElement, options: PlotOptions): void {
    const { samples, kind, color, inspector, name } = options;
    const n = samples.length;
    if (!n) return;
    const bars = kind === 'bars';
    const width = Math.min(700, Math.max(240, host.clientWidth || chartWidthOf(host)));
    const height = width > 460 ? 224 : 182;
    const top = 13, base = height - 30;
    const left = kind === 'strength' ? 56 : 39;
    const right = width - (bars ? 4 : 10);
    const slot = (right - left) / n;
    const values = samples.flatMap(p => [p.value, p.dot, p.target, p.comparison, p.average])
        .filter((v): v is number => v != null && Number.isFinite(v));
    const [low, high, ticks] = plotBounds(values.length ? values : [0], kind);
    const y = (v: number): number => svgNum(base - (v - low) * (base - top) / (high - low));
    const start = Date.parse(samples[0].date), end = Date.parse(samples[n - 1].date);
    const xs = samples.map((p, i) => {
        const fraction = options.calendar && end > start ? (Date.parse(p.date) - start) / (end - start) : i / Math.max(1, n - 1);
        return svgNum(bars ? left + slot * (i + .5) : left + fraction * (right - left));
    });
    const id = host.id + '-wash';
    const defs = `<defs><linearGradient id="${id}" x2="0" y2="1">
        <stop stop-color="${color}" stop-opacity=".30"/><stop offset="1" stop-color="${color}" stop-opacity=".015"/>
        </linearGradient></defs>`;
    let grid = '';
    for (let i = 0; i <= ticks; i++) {
        const v = low + (high - low) * i / ticks;
        const label = kind === 'strength' ? ['Weaker','Same','Stronger'][i] :
            high >= 10000 ? nutFmtCompact(v) : Number(v.toFixed(2)).toLocaleString('en-US');
        grid += `<path class="plot-grid" d="M${left} ${y(v)}H${right}"/><text text-anchor="end" x="${left - 7}" y="${y(v) + 4}">${label}</text>`;
    }
    const weekdays = n <= 7 && bars;
    const tickFormat = new Intl.DateTimeFormat('en-US', weekdays ? {weekday:'short'} : {month:'short',day:'numeric'});
    let previousX = -100, previousLabel = '';
    samples.forEach((sample, i) => {
        const day = parseLocalDate(sample.date);
        const label = Number.isFinite(day.getTime()) ? tickFormat.format(day) : '';
        const px = weekdays ? xs[i] : Math.max(left, Math.min(right - 17, xs[i]));
        const spacing = weekdays ? 27 : 49;
        if (!weekdays && i !== n - 1 && right - 17 - px < spacing) return;
        if (px - previousX < spacing || previousLabel === label) return;
        grid += `<text x="${px}" y="${height - 8}" text-anchor="middle">${escapeHTML(label)}</text>`;
        previousX = px;
        previousLabel = label;
    });

    let marks = '', overlay = '';
    const reference = samples[0].target;
    if (reference != null) {
        // Day-specific goals can change on training and rest days.
        const path = samples.every(p => p.target === reference)
            ? `M${left} ${y(reference)}H${right}`
            : samples.map((p, i) => `${i ? 'V' : 'M' + left + ' '}${y(p.target ?? reference)}H${svgNum(left + (i + 1) * slot)}`).join('');
        overlay += `<path d="${path}" class="plot-target" stroke-dasharray="5 4"/>`;
    }
    if (bars) {
        let average = '', drawing = false;
        const grouped = samples.some(p => p.comparison != null);
        const barWidth = Math.min(grouped ? 36 : 30, slot * (n <= 7 && !grouped ? .63 : .77));
        const gap = Math.min(2, barWidth * .12);
        const bw = grouped ? (barWidth - gap) / 2 : barWidth;
        samples.forEach((p, i) => {
            const x = xs[i] - barWidth / 2;
            if (p.value == null) {
                marks += `<circle cx="${xs[i]}" cy="${base - 2}" r="${Math.min(1.6,slot/3)}" fill="var(--guide-muted)" opacity=".5"/>`;
            } else {
                let sum = 0;
                const parts = (p.segments || [{value:p.value,color}]).filter(s => s.value > 0);
                parts.forEach((s, j) => {
                    const bottom = y(sum);
                    sum += s.value;
                    const h = bottom - y(sum);
                    if (h <= 0) return;
                    const r = Math.min(bw / 2, h / 2, 7);
                    const path = nutRoundedBarPath(x, y(sum), bw, h, j === parts.length - 1 ? r : 0, j === 0 ? Math.min(3,r) : 0);
                    marks += `<path d="${path}" fill="${s.color}" opacity="${p.faint ? .48 : 1}"/>`;
                });
                if (p.comparison != null) {
                    marks += `<path d="${nutRoundedBarPath(xs[i]+gap/2,y(p.comparison),bw,base-y(p.comparison),6,2)}" fill="var(--burn)"/>`;
                }
            }
            if (p.average != null) average += `${drawing ? 'L' : 'M'}${xs[i]},${y(p.average)}`;
            drawing = p.average != null;
        });
        if (average) overlay += `<path class="plot-average" d="${average}"/>`;
    } else {
        const points = samples.map((p,i) => ({x:xs[i], y:y(p.value!) }));
        const split = samples.findIndex(p => p.projected);
        const observed = split < 0 ? points : points.slice(0, split);
        const curve = kind === 'strength'
            ? observed.map((p,i) => `${i?'L':'M'}${p.x},${p.y}`).join('')
            : nutMonotoneSplinePath(observed);
        const last = observed[observed.length - 1];
        if (kind !== 'strength') marks += `<path d="${curve}L${last.x},${base}H${left}Z" fill="url(#${id})"/>`;
        marks += `<path class="plot-curve" d="${curve}" stroke="${color}"/>`;
        if (split > 0) marks += `<path class="plot-curve" d="${nutMonotoneSplinePath(points.slice(split - 1))}" stroke="var(--fat)" stroke-dasharray="5 4"/>`;
        samples.forEach((p,i) => {
            if (p.dot == null) return;
            marks += `<circle class="plot-dot" cx="${xs[i]}" cy="${y(p.dot)}" r="${n > 45 ? 2 : 3.6}" fill="${options.dotColor || color}"/>`;
        });
    }

    let index = Math.max(0, Math.min(n - 1, options.selected ?? n - 1));
    const bandWidth = svgNum(Math.min(54, slot));
    const cursor = bars
        ? `<rect class="plot-band" fill="url(#${id})" x="${-bandWidth/2}" y="3" width="${bandWidth}" height="${base}" rx="${Math.min(9, bandWidth/3)}"/>`
        : `<path d="M0,${top}V${base}" class="plot-rule"/>`;
    const focus = bars ? `<circle cy="${base + 5}" r="2.5" fill="var(--guide-accent)"/>` :
        `<circle class="plot-pin" r="5" fill="${color}" cy="${y(samples[index].value!)}"/>`;
    const controls = `<div class="plot-reader"${inspector ? '' : ' aria-live="polite"'}>
        <button type="button" aria-label="Previous point">${svgIcon('chevron-left')}</button>
        <${options.diary ? 'button type="button"' : 'div'} class="plot-detail"><span class="nut-callout-date"></span><b></b><small></small></${options.diary ? 'button' : 'div'}>
        <button type="button" aria-label="Next point">${svgIcon('chevron-right')}</button></div>`;
    host.innerHTML = `<div class="plot-frame" role="slider" tabindex="0" aria-label="${escapeHTML(name)}" aria-valuemin="1" aria-valuemax="${n}">
        <svg class="nut-svg" viewBox="0 0 ${width} ${height}" aria-hidden="true">${defs}${grid}
        <g class="plot-cursor">${cursor}</g>${marks}${overlay}<g class="plot-cursor">${focus}</g></svg></div>${inspector ? '' : controls}`;
    if (inspector) {
        inspector.innerHTML = controls;
        inspector.classList.remove('hidden');
    }
    const frame = host.querySelector<HTMLElement>('.plot-frame');
    const reader = (inspector || host).querySelector<HTMLElement>('.plot-reader');
    if (!frame || !reader) return;
    const detail = reader.querySelector<HTMLElement>('.plot-detail')!;
    const prev = reader.querySelector<HTMLButtonElement>('button:first-child')!;
    const next = reader.querySelector<HTMLButtonElement>('button:last-child')!;
    const cursors = frame.querySelectorAll('.plot-cursor');
    const pin = bars ? null : frame.querySelector('.plot-pin');
    const select = (i: number): void => {
        index = Math.max(0, Math.min(n - 1, i));
        const p = samples[index];
        const day = formatDateShort(p.date);
        const text = [day, p.detail, p.extra].filter(Boolean).join(', ');
        frame.setAttribute('aria-valuenow', String(index + 1));
        frame.setAttribute('aria-valuetext', text);
        cursors.forEach(g => g.setAttribute('transform', `translate(${xs[index]} 0)`));
        if (pin) {
            pin.setAttribute('cy', String(y(p.value!)));
            pin.setAttribute('fill', p.projected ? 'var(--fat)' : color);
        }
        detail.querySelector('span')!.textContent = day;
        detail.querySelector('b')!.textContent = p.detail;
        detail.querySelector('small')!.textContent = p.extra || '';
        if (options.diary) detail.setAttribute('aria-label', `Open food log for ${text}`);
        prev.disabled = index === 0;
        next.disabled = index === n - 1;
    };
    select(index);
    prev.onclick = () => select(index - 1);
    next.onclick = () => select(index + 1);
    if (options.diary) detail.onclick = () => {
        selectInsightsDay(samples[index].date);
        switchTab('nutrition');
    };
    frame.onkeydown = event => {
        const keys: Record<string, number> = {
            ArrowLeft: index - 1, ArrowDown: index - 1, ArrowRight: index + 1,
            ArrowUp: index + 1, Home: 0, End: n - 1
        };
        if (Object.hasOwn(keys, event.key)) {
            event.preventDefault();
            select(keys[event.key]);
        }
    };
    const inspect = (event: PointerEvent): void => {
        const rect = frame.getBoundingClientRect();
        const px = (event.clientX - rect.left) * width / rect.width;
        const i = xs.reduce((best,x,k) => Math.abs(x - px) < Math.abs(xs[best] - px) ? k : best, 0);
        if (i !== index) select(i);
    };
    // Wait for horizontal intent before changing the selection during a scroll.
    let origin: { x: number; y: number } | null = null;
    frame.onpointerdown = e => {
        if (e.isPrimary && e.button === 0) {
            frame.setPointerCapture(e.pointerId);
            origin = {x:e.clientX, y:e.clientY};
        }
    };
    frame.onpointermove = e => {
        if (!frame.hasPointerCapture(e.pointerId)) return;
        if (origin) {
            const dx = Math.abs(e.clientX - origin.x);
            if (dx < 5 || dx < Math.abs(e.clientY - origin.y)) return;
            origin = null;
        }
        inspect(e);
    };
    frame.onpointerup = e => {
        if (frame.hasPointerCapture(e.pointerId)) inspect(e);
        origin = null;
    };
    frame.onpointercancel = () => { origin = null; };
}


function plotCalories(host: HTMLElement, series: DailySeriesEntry[], inspector?: HTMLElement | null, rolling?: (number | null)[]): void {
    const selected = series.findIndex(d => d.selected);
    mountPlot(host, {
        name: 'Daily calories', kind: 'bars', color: 'var(--guide-accent)', inspector, diary: true,
        selected: selected >= 0 ? selected : series.length - 1,
        samples: series.map((d, i) => {
            const avg = rolling?.[i];
            const grams = [d.protein, d.carbs, d.fats].map(Math.round);
            return {
                date: d.key, value: d.kcal > 0 ? d.kcal : null,
                segments: macroSegments(d), average: avg, target: rolling ? undefined : d.goal,
                detail: d.kcal > 0 ? `${plotNumber(d.kcal)} / ${plotNumber(d.goal)} kcal` : 'No meals logged',
                extra: avg != null ? `7-day average ${plotNumber(avg)} kcal` : d.kcal > 0
                    ? `${grams[0]}g protein · ${grams[1]}g carbs · ${grams[2]}g fat` : 'Open food log'
            };
        })
    });
}

function plotMetric(host: HTMLElement, series: DailySeriesEntry[], inspector: HTMLElement | null, metric: 'protein' | 'steps', target: number): void {
    const protein = metric === 'protein';
    const hasValue = (d: DailySeriesEntry): boolean => protein ? d.kcal > 0 : d.steps != null;
    const current = series.findIndex(d => d.selected && hasValue(d));
    mountPlot(host, {
        name: protein ? 'Daily protein' : 'Daily steps', kind: 'bars', color: protein ? 'var(--protein)' : 'var(--water)',
        inspector, diary: protein, selected: current >= 0 ? current : series.map(hasValue).lastIndexOf(true),
        samples: series.map(d => {
            const value = d[metric] ?? 0;
            return {
                date:d.key, value:hasValue(d) ? value : null, target,
                faint:value < target * (protein ? .9 : 1),
                detail:hasValue(d) ? `${plotNumber(value)} / ${plotNumber(target)} ${protein ? 'g' : 'steps'}` : protein ? 'No meals logged' : 'No step data'
            };
        })
    });
}
