// MacroFlow v3.2 — Voice Meal Logging, Caffeine & Bedtime Cutoff Tracker,
// Lift PR & Estimated 1RM Tracker, Interactive Goal Pace Simulator,
// Auto-Scale to Remaining Macros, and Feeling & Energy Pattern Insights.
// Compiled via `tsconfig.json` (`"outFile": "dist/app.js"`, shared global scope — no ES module syntax).

// ============================================================================
// 1. Voice Meal Logging (Web Speech API -> Offline Rust NLP Parser)
// ============================================================================

interface SpeechRecognitionAlternativeLike {
    transcript: string;
}
interface SpeechRecognitionResultLike {
    isFinal: boolean;
    0: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
    results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionErrorEventLike {
    error?: string;
}
interface SpeechRecognitionInstanceLike {
    lang: string;
    interimResults: boolean;
    continuous: boolean;
    maxAlternatives: number;
    onstart: (() => void) | null;
    onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
    onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
    onend: (() => void) | null;
    start(): void;
    stop(): void;
    abort(): void;
}
type SpeechRecognitionCtorLike = new () => SpeechRecognitionInstanceLike;

let activeSpeechRecognition: SpeechRecognitionInstanceLike | null = null;
let activeVoiceTarget: 'quick' | 'describe' | null = null;

function getSpeechRecognitionCtor(): SpeechRecognitionCtorLike | null {
    if (typeof window === 'undefined') return null;
    const win = window as unknown as {
        SpeechRecognition?: SpeechRecognitionCtorLike;
        webkitSpeechRecognition?: SpeechRecognitionCtorLike;
    };
    return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

function isVoiceLoggingSupported(): boolean {
    return getSpeechRecognitionCtor() !== null;
}

function updateVoiceButtonsState(listeningTarget: 'quick' | 'describe' | null): void {
    const pairs: Array<[string, 'quick' | 'describe']> = [
        ['nlp-voice-btn', 'quick'],
        ['describe-voice-btn', 'describe']
    ];
    pairs.forEach(([id, key]: [string, 'quick' | 'describe']): void => {
        const btn: any = domEl(id);
        if (!btn) return;
        const active: boolean = listeningTarget === key;
        btn.classList.toggle('is-listening', active);
        if (typeof btn.setAttribute === 'function') {
            btn.setAttribute('aria-pressed', String(active));
        }
        if (key === 'describe') {
            const labelSpan = btn.querySelector?.('span');
            if (labelSpan) labelSpan.innerText = active ? 'Listening…' : 'Speak';
        }
    });
}

function stopVoiceMealLogging(): void {
    if (activeSpeechRecognition) {
        try {
            activeSpeechRecognition.stop();
        } catch (_e) {}
    }
    activeSpeechRecognition = null;
    activeVoiceTarget = null;
    updateVoiceButtonsState(null);
}

function applyVoiceTranscript(target: 'quick' | 'describe', transcript: string): void {
    const clean: string = String(transcript || '').trim();
    if (!clean) return;
    if (target === 'describe') {
        const ta: any = domEl('describe-meal-textarea');
        if (ta) {
            ta.value = clean.slice(0, 500);
            if (typeof onDescribeMealInput === 'function') {
                onDescribeMealInput(ta);
            }
        }
    } else {
        const inp: any = domEl('nlp-quick-input');
        if (inp) {
            inp.value = clean;
            if (typeof previewNaturalQuickLog === 'function') {
                previewNaturalQuickLog(clean);
            }
        }
    }
}

function toggleVoiceMealLogging(target: 'quick' | 'describe' = 'quick'): void {
    if (activeVoiceTarget === target && activeSpeechRecognition) {
        stopVoiceMealLogging();
        return;
    }
    if (activeSpeechRecognition) {
        stopVoiceMealLogging();
    }

    const Ctor: SpeechRecognitionCtorLike | null = getSpeechRecognitionCtor();
    if (!Ctor) {
        const fallbackInput: any = domEl(target === 'describe' ? 'describe-meal-textarea' : 'nlp-quick-input');
        if (fallbackInput && typeof fallbackInput.focus === 'function') {
            fallbackInput.focus();
        }
        showToast('Tap your keyboard microphone to dictate meals directly into MacroFlow.');
        return;
    }

    try {
        const rec: SpeechRecognitionInstanceLike = new Ctor();
        rec.lang = (typeof navigator !== 'undefined' && navigator.language) || 'en-US';
        rec.interimResults = true;
        rec.continuous = false;
        rec.maxAlternatives = 1;

        rec.onstart = (): void => {
            activeVoiceTarget = target;
            updateVoiceButtonsState(target);
        };
        rec.onresult = (ev: SpeechRecognitionEventLike): void => {
            const parts: string[] = [];
            for (let i = 0; i < (ev.results?.length || 0); i++) {
                const seg = ev.results[i]?.[0]?.transcript;
                if (seg) parts.push(seg);
            }
            const combined: string = parts.join(' ').trim();
            if (combined) {
                applyVoiceTranscript(target, combined);
            }
        };
        rec.onerror = (ev: SpeechRecognitionErrorEventLike): void => {
            const code: string = String(ev?.error || 'unknown');
            stopVoiceMealLogging();
            if (code === 'not-allowed' || code === 'service-not-allowed') {
                showToast('Microphone permission denied — allow mic access or use keyboard dictation.', true);
            } else if (code === 'no-speech') {
                showToast('No speech detected — try speaking again closer to the mic.');
            } else if (code !== 'aborted') {
                showToast('Voice dictation stopped — you can type or use your keyboard mic.');
            }
        };
        rec.onend = (): void => {
            activeSpeechRecognition = null;
            activeVoiceTarget = null;
            updateVoiceButtonsState(null);
        };

        activeSpeechRecognition = rec;
        activeVoiceTarget = target;
        updateVoiceButtonsState(target);
        rec.start();
    } catch (_err) {
        stopVoiceMealLogging();
        showToast('Voice dictation unavailable on this browser — use keyboard dictation instead.');
    }
}

// ============================================================================
// 2. Caffeine & Bedtime Cutoff Tracker (5-Hour Half-Life Pharmacokinetics)
// ============================================================================

const CAFFEINE_HALF_LIFE_HOURS = 5.0;

function parseTimeToMinutes(hhmm: string | undefined, fallbackMin: number = 9 * 60): number {
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || '').trim());
    if (!m) return fallbackMin;
    const h = Math.max(0, Math.min(23, Number(m[1])));
    const min = Math.max(0, Math.min(59, Number(m[2])));
    return h * 60 + min;
}

function formatMinutesTo12h(totalMin: number): string {
    const wrapped = ((Math.round(totalMin) % 1440) + 1440) % 1440;
    const h24 = Math.floor(wrapped / 60);
    const m = wrapped % 60;
    const suffix = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

function nowTimeHHMM(): string {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function normalizeTimeHHMM(hhmm: string | undefined): string | null {
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || '').trim());
    if (!m) return null;
    const h = Number(m[1]);
    const min = Number(m[2]);
    if (!Number.isInteger(h) || !Number.isInteger(min) || h < 0 || h > 23 || min < 0 || min > 59) {
        return null;
    }
    return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

function caffeineEntryEffectiveMinutes(timeStr: string | undefined, lateNightBed: boolean): number {
    const raw = parseTimeToMinutes(timeStr, 9 * 60);
    return lateNightBed && raw < 4 * 60 ? raw + 1440 : raw;
}

function caffeineRemainingAtMinutes(
    entries: CaffeineEntry[],
    targetMin: number,
    lateNightBed: boolean = targetMin >= 1440
): number {
    let total = 0;
    for (const e of entries || []) {
        const mg = Number(e?.mg) || 0;
        if (mg <= 0) continue;
        const tMin = caffeineEntryEffectiveMinutes(e.time, lateNightBed);
        if (targetMin < tMin) continue;
        const elapsedHours = (targetMin - tMin) / 60;
        total += mg * Math.pow(0.5, elapsedHours / CAFFEINE_HALF_LIFE_HOURS);
    }
    return Math.round(total * 10) / 10;
}

function dailyCaffeineEntries(dateKey: string = appState.currentDate): CaffeineEntry[] {
    const list = appState.dailyLogs?.[dateKey]?.caffeine;
    return Array.isArray(list) ? list : [];
}

function dailyCaffeineTotalMg(dateKey: string = appState.currentDate): number {
    return Math.round(
        dailyCaffeineEntries(dateKey).reduce((sum: number, c: CaffeineEntry): number => sum + (Number(c.mg) || 0), 0)
    );
}

function projectedBedtimeCaffeineMg(
    dateKey: string = appState.currentDate,
    bedtimeStr: string = appState.settings?.bedtime || '22:30'
): number {
    const entries = dailyCaffeineEntries(dateKey);
    if (!entries.length) return 0;
    const rawBed = parseTimeToMinutes(bedtimeStr, 22 * 60 + 30);
    const lateNightBed = rawBed < 6 * 60;
    const bedMin = lateNightBed ? rawBed + 1440 : rawBed;
    const maxEntryMin = Math.max(...entries.map(e => caffeineEntryEffectiveMinutes(e.time, lateNightBed)));
    const evalMin = Math.max(bedMin, maxEntryMin);
    return Math.round(caffeineRemainingAtMinutes(entries, evalMin, lateNightBed));
}

function recommendedCaffeineCutoffMinutes(bedtimeStr: string = appState.settings?.bedtime || '22:30'): number {
    // 100 mg coffee decays to ~33 mg (<50 mg sleep-safe threshold) after 8 hours (~1.6 half-lives)
    let bedMin = parseTimeToMinutes(bedtimeStr, 22 * 60 + 30);
    if (bedMin < 6 * 60) bedMin += 1440;
    return Math.max(6 * 60, bedMin - 8 * 60);
}

function quickAddCaffeine(name: string, mg: number, timeStr?: string): CaffeineEntry {
    const cleanMg = Math.max(5, Math.min(1000, Math.round(Number(mg) || 0)));
    const cleanName = String(name || 'Caffeine').trim().slice(0, 40) || 'Caffeine';
    const cleanTime = normalizeTimeHHMM(timeStr) || nowTimeHHMM();
    const log = ensureDayLog(appState.currentDate);
    if (!Array.isArray(log.caffeine)) log.caffeine = [];

    const entry: CaffeineEntry = {
        id: createDiaryEntryId(),
        name: cleanName,
        mg: cleanMg,
        time: cleanTime,
        timestamp: new Date().toISOString()
    };
    log.caffeine.push(entry);
    log.caffeine.sort((a: CaffeineEntry, b: CaffeineEntry): number => a.time.localeCompare(b.time));
    saveStateToLocalStorage();
    renderAll();

    showToast(`Logged ${cleanName} (${cleanMg} mg)`, false, {
        label: 'Undo',
        onClick: (): void => removeCaffeineEntry(entry.id, appState.currentDate)
    });
    return entry;
}

function removeCaffeineEntry(id: string, dateKey: string = appState.currentDate): void {
    const log = appState.dailyLogs?.[dateKey];
    if (!log || !Array.isArray(log.caffeine)) return;
    log.caffeine = log.caffeine.filter((c: CaffeineEntry): boolean => c.id !== id);
    saveStateToLocalStorage();
    renderAll();
}

function toggleCustomCaffeineForm(): void {
    const form: any = domEl('caffeine-custom-form');
    if (!form) return;
    const opening: boolean = form.classList.contains('hidden');
    form.classList.toggle('hidden', !opening);
    if (opening) {
        const timeInp: any = domEl('caf-custom-time');
        if (timeInp && !timeInp.value) timeInp.value = nowTimeHHMM();
        const mgInp: any = domEl('caf-custom-mg');
        if (mgInp && typeof mgInp.focus === 'function') mgInp.focus();
    }
}

function submitCustomCaffeine(): void {
    const nameEl: any = domEl('caf-custom-name');
    const mgEl: any = domEl('caf-custom-mg');
    const timeEl: any = domEl('caf-custom-time');
    const mg = Number(mgEl?.value);
    if (!Number.isFinite(mg) || mg < 5) {
        showToast('Enter caffeine amount in mg (at least 5 mg).', true);
        return;
    }
    const name = String(nameEl?.value || 'Coffee').trim() || 'Coffee';
    const time = String(timeEl?.value || nowTimeHHMM());
    quickAddCaffeine(name, mg, time);
    const form: any = domEl('caffeine-custom-form');
    if (form) form.classList.add('hidden');
}

function setCaffeineBedtime(hhmm: string): void {
    const val = normalizeTimeHHMM(hhmm);
    if (!val) return;
    appState.settings = {
        ...(appState.settings || {}),
        bedtime: val
    };
    saveStateToLocalStorage();
    renderCaffeineCard(appState.currentDate);
}

function buildCaffeineDecaySvg(entries: CaffeineEntry[], bedtimeStr: string): string {
    const width = 260;
    const height = 54;
    const padL = 6;
    const padR = 6;
    const padT = 8;
    const padB = 14;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    const rawBed = parseTimeToMinutes(bedtimeStr, 22 * 60 + 30);
    const lateNightBed = rawBed < 6 * 60;
    const bedMin = lateNightBed ? rawBed + 1440 : rawBed;
    const doseMins = entries.map(e => caffeineEntryEffectiveMinutes(e.time, lateNightBed));
    const firstMin = Math.min(...doseMins);
    const maxDoseMin = Math.max(...doseMins);
    const startMin = Math.max(0, Math.floor(firstMin / 60) * 60);
    const endMin = Math.max(bedMin + 60, maxDoseMin + 60, startMin + 120);

    // Combine uniform grid samples with exact dose timestamps (before & at bolus) and bedtime
    // so exponential spikes and bedtime markers are plotted with zero aliasing error.
    const gridSet = new Set<number>();
    const steps = 28;
    for (let i = 0; i <= steps; i++) {
        gridSet.add(startMin + ((endMin - startMin) * i) / steps);
    }
    for (const dm of doseMins) {
        if (dm > startMin + 0.5) gridSet.add(dm - 0.5);
        gridSet.add(dm);
    }
    gridSet.add(bedMin);
    const sortedMins = Array.from(gridSet).sort((a, b) => a - b);

    const samples: Array<{ min: number; mg: number }> = [];
    let peak = 100;
    for (const m of sortedMins) {
        const val = caffeineRemainingAtMinutes(entries, m, lateNightBed);
        if (val > peak) peak = val;
        samples.push({ min: m, mg: val });
    }
    const maxY = Math.max(100, peak * 1.12);
    const sx = (m: number): number => padL + ((m - startMin) / Math.max(1, endMin - startMin)) * plotW;
    const sy = (mg: number): number => padT + plotH - (mg / maxY) * plotH;

    const pathD = samples
        .map((pt, idx) => `${idx === 0 ? 'M' : 'L'}${sx(pt.min).toFixed(1)},${sy(pt.mg).toFixed(1)}`)
        .join(' ');
    const areaD = `${pathD} L${sx(endMin).toFixed(1)},${(padT + plotH).toFixed(1)} L${sx(startMin).toFixed(1)},${(padT + plotH).toFixed(1)} Z`;
    const safeY = sy(50);
    const evalBedMin = Math.max(bedMin, maxDoseMin);
    const bedX = sx(evalBedMin);
    const bedMg = caffeineRemainingAtMinutes(entries, evalBedMin, lateNightBed);
    const bedY = sy(bedMg);
    const bedColor = bedMg <= 50 ? 'var(--ink-kcal)' : bedMg <= 100 ? 'var(--warn)' : 'var(--danger)';

    return `<svg class="caf-curve-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Caffeine half-life decay curve">
        <line x1="${padL}" x2="${width - padR}" y1="${safeY.toFixed(1)}" y2="${safeY.toFixed(1)}" stroke="var(--muted)" stroke-opacity="0.35" stroke-dasharray="3 3" stroke-width="1"/>
        <text x="${width - padR - 2}" y="${Math.max(8, safeY - 3).toFixed(1)}" text-anchor="end" fill="var(--muted)" font-size="7.5">50mg sleep line</text>
        <path d="${areaD}" fill="var(--fat)" fill-opacity="0.14"/>
        <path d="${pathD}" fill="none" stroke="var(--fat)" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>
        <line x1="${bedX.toFixed(1)}" x2="${bedX.toFixed(1)}" y1="${padT}" y2="${(padT + plotH).toFixed(1)}" stroke="${bedColor}" stroke-dasharray="2 2" stroke-width="1"/>
        <circle cx="${bedX.toFixed(1)}" cy="${bedY.toFixed(1)}" r="3.2" fill="${bedColor}" stroke="var(--surface)" stroke-width="1.2"/>
        <text x="${padL}" y="${height - 2}" fill="var(--muted)" font-size="8">${escapeHTML(formatMinutesTo12h(startMin))}</text>
        <text x="${width - padR}" y="${height - 2}" text-anchor="end" fill="${bedColor}" font-size="8" font-weight="600">Bed ${escapeHTML(formatMinutesTo12h(bedMin))}</text>
    </svg>`;
}

function renderCaffeineCard(dateKey: string = appState.currentDate): void {
    const totalEl: any = domEl('caffeine-total-display');
    if (!totalEl) return;
    const entries = dailyCaffeineEntries(dateKey);
    const limitMg = Number(appState.settings?.caffeineLimitMg) || 400;
    const bedtimeStr = appState.settings?.bedtime || '22:30';
    const totalMg = dailyCaffeineTotalMg(dateKey);

    totalEl.innerText = String(totalMg);
    const limitEl: any = domEl('caffeine-limit-display');
    if (limitEl) limitEl.innerText = String(limitMg);
    const bedInp: any = domEl('caffeine-bedtime-input');
    if (bedInp && bedInp.value !== bedtimeStr) bedInp.value = bedtimeStr;

    const barEl: any = domEl('caffeine-bar');
    if (barEl) {
        const pct = Math.min(100, Math.round((totalMg / Math.max(1, limitMg)) * 100));
        barEl.style.width = `${pct}%`;
        barEl.classList.toggle('is-warn', totalMg >= limitMg * 0.8 && totalMg <= limitMg);
        barEl.classList.toggle('is-over', totalMg > limitMg);
    }

    const isToday = dateKey === localDateKey();
    const nowMin = isToday ? parseTimeToMinutes(nowTimeHHMM(), 12 * 60) : 23 * 60 + 59;
    const activeNow = Math.round(caffeineRemainingAtMinutes(entries, nowMin));
    const bedMg = projectedBedtimeCaffeineMg(dateKey, bedtimeStr);
    const bedLabel = formatMinutesTo12h(parseTimeToMinutes(bedtimeStr, 22 * 60 + 30));

    const activeEl: any = domEl('caffeine-active-readout');
    if (activeEl) {
        activeEl.innerHTML = isToday
            ? `Active now: <b>${activeNow} mg</b>`
            : `Total logged: <b>${totalMg} mg</b>`;
    }

    const pillEl: any = domEl('caffeine-bedtime-pill');
    if (pillEl) {
        const cls = bedMg <= 50 ? 'is-safe' : bedMg <= 100 ? 'is-warn' : 'is-alert';
        const suffix = bedMg <= 50 ? 'sleep-safe' : bedMg <= 100 ? 'borderline' : 'may disrupt sleep';
        pillEl.className = `caf-sleep-pill ${cls}`;
        pillEl.innerText = entries.length
            ? `~${bedMg} mg at ${bedLabel} · ${suffix}`
            : `Cutoff ${formatMinutesTo12h(recommendedCaffeineCutoffMinutes(bedtimeStr))}`;
    }

    const curveWrap: any = domEl('caffeine-curve-wrap');
    const curveSvgEl: any = domEl('caffeine-curve-svg');
    const cutoffEl: any = domEl('caffeine-cutoff-hint');
    if (curveWrap && curveSvgEl) {
        curveWrap.classList.toggle('hidden', entries.length === 0);
        if (entries.length > 0) {
            curveSvgEl.innerHTML = buildCaffeineDecaySvg(entries, bedtimeStr);
            if (cutoffEl) {
                cutoffEl.innerText = `5h half-life estimate · Last coffee cutoff: ${formatMinutesTo12h(
                    recommendedCaffeineCutoffMinutes(bedtimeStr)
                )} for <50 mg at bedtime.`;
            }
        }
    }

    const listEl: any = domEl('caffeine-entries-list');
    if (listEl) {
        if (!entries.length) {
            listEl.innerHTML = '';
        } else {
            listEl.innerHTML = entries
                .map(
                    (e: CaffeineEntry, idx: number): string =>
                        `<div class="caf-entry-row">
                            <span class="truncate"><b>${escapeHTML(e.name)}</b> · <span class="num">${e.mg} mg</span> <span class="muted">at ${escapeHTML(
                                formatMinutesTo12h(parseTimeToMinutes(e.time))
                            )}</span></span>
                            <button type="button" class="caf-entry-del" data-caf-idx="${idx}" aria-label="Remove ${escapeHTML(e.name)}">${svgIcon('xmark')}</button>
                        </div>`
                )
                .join('');
            if (typeof listEl.querySelectorAll === 'function') {
                listEl.querySelectorAll('.caf-entry-del').forEach((btn: any): void => {
                    const idx: number = Number(btn.getAttribute?.('data-caf-idx') ?? btn.dataset?.cafIdx);
                    const entry: CaffeineEntry | undefined = Number.isInteger(idx) ? entries[idx] : undefined;
                    if (entry) {
                        btn.onclick = (): void => removeCaffeineEntry(entry.id);
                    }
                });
            }
        }
    }
}

// ============================================================================
// 3. Lift PR & Estimated 1RM Tracker (Epley 1RM + Relative Strength)
// ============================================================================

let selectedLiftFilter: string = '';

function computeEpley1RM(weight: number, reps: number): number {
    const w = Number(weight);
    const r = Math.max(1, Math.min(30, Math.round(Number(reps) || 1)));
    if (!Number.isFinite(w) || w <= 0) return 0;
    if (rustWasm && typeof rustWasm.epley1rm === 'function') {
        return rustWasm.epley1rm(w, r);
    }
    if (r === 1) return Math.round(w * 10) / 10;
    return Math.round(w * (1 + r / 30) * 10) / 10;
}

function liftEntryWeightInUnit(entry: LiftEntry, targetUnit: WeightUnit): number {
    return Math.round(weightToUnit(entry.weight, entry.unit, targetUnit) * 10) / 10;
}

function liftEntry1RMInUnit(entry: LiftEntry, targetUnit: WeightUnit): number {
    return computeEpley1RM(weightToUnit(entry.weight, entry.unit, targetUnit), entry.reps);
}

interface LiftCategoryGroup {
    id: string;
    label: string;
    shortLabel: string;
    lifts: readonly string[];
}

const LIFT_CATALOG: readonly LiftCategoryGroup[] = [
    {
        id: 'chest',
        label: 'Chest',
        shortLabel: 'Chest',
        lifts: [
            'Bench Press',
            'Incline Bench Press',
            'Dumbbell Bench Press',
            'Incline Dumbbell Press',
            'Decline Bench Press',
            'Chest Dip',
            'Cable Chest Fly',
            'Machine Chest Press'
        ]
    },
    {
        id: 'legs',
        label: 'Legs & Glutes',
        shortLabel: 'Legs',
        lifts: [
            'Back Squat',
            'Front Squat',
            'Goblet Squat',
            'Deadlift',
            'Sumo Deadlift',
            'Romanian Deadlift',
            'Leg Press',
            'Bulgarian Split Squat',
            'Walking Lunge',
            'Hip Thrust',
            'Leg Extension',
            'Leg Curl',
            'Calf Raise'
        ]
    },
    {
        id: 'back',
        label: 'Back',
        shortLabel: 'Back',
        lifts: [
            'Barbell Row',
            'Dumbbell Row',
            'Pendlay Row',
            'Weighted Pull-Up',
            'Weighted Chin-Up',
            'Lat Pulldown',
            'Seated Cable Row',
            'T-Bar Row'
        ]
    },
    {
        id: 'shoulders',
        label: 'Shoulders',
        shortLabel: 'Shoulders',
        lifts: [
            'Overhead Press',
            'Dumbbell Shoulder Press',
            'Arnold Press',
            'Lateral Raise',
            'Rear Delt Fly',
            'Face Pull'
        ]
    },
    {
        id: 'arms',
        label: 'Arms',
        shortLabel: 'Arms',
        lifts: [
            'Barbell Curl',
            'Dumbbell Curl',
            'Hammer Curl',
            'Preacher Curl',
            'Tricep Pushdown',
            'Overhead Tricep Extension',
            'Skull Crusher'
        ]
    },
    {
        id: 'core',
        label: 'Core & Olympic',
        shortLabel: 'Core',
        lifts: [
            'Power Clean',
            'Clean & Jerk',
            'Snatch',
            'Cable Crunch',
            'Weighted Plank',
            "Farmer's Walk"
        ]
    }
];

let activeLiftCategory: string = 'all';

function renderLiftSelectOptions(catId: string = activeLiftCategory, preserveValue?: string): void {
    const select: any = domEl('lift-name-select');
    if (!select) return;
    const targetCat = String(catId || 'all');
    const prevVal = preserveValue !== undefined ? preserveValue : String(select.value || 'Bench Press');
    let html = '';
    let count = 0;
    let firstOption = 'Bench Press';
    const visibleValues: string[] = [];

    if (targetCat === 'all') {
        LIFT_CATALOG.forEach((group: LiftCategoryGroup): void => {
            html += `<optgroup label="${escapeHTML(group.label)}">`;
            group.lifts.forEach((lift: string): void => {
                if (count === 0) firstOption = lift;
                count++;
                visibleValues.push(lift);
                html += `<option value="${escapeHTML(lift)}">${escapeHTML(lift)}</option>`;
            });
            html += '</optgroup>';
        });
        html += '<optgroup label="Custom"><option value="__custom__">Custom lift…</option></optgroup>';
    } else {
        const group = LIFT_CATALOG.find((g: LiftCategoryGroup): boolean => g.id === targetCat);
        const lifts = group ? group.lifts : [];
        lifts.forEach((lift: string, idx: number): void => {
            if (idx === 0) firstOption = lift;
            count++;
            visibleValues.push(lift);
            html += `<option value="${escapeHTML(lift)}">${escapeHTML(lift)}</option>`;
        });
        html += '<option value="__custom__">Custom lift…</option>';
    }

    select.innerHTML = html;
    const nextVal = prevVal === '__custom__' || visibleValues.includes(prevVal) ? prevVal : firstOption;
    select.value = nextVal;

    const hintEl: any = domEl('lift-count-hint');
    if (hintEl) {
        const group = LIFT_CATALOG.find((g: LiftCategoryGroup): boolean => g.id === targetCat);
        hintEl.innerText = targetCat === 'all' ? `${count} exercises` : `${count} ${group ? group.shortLabel.toLowerCase() : ''} exercises`;
    }
    onLiftSelectChange(nextVal);
}

function filterLiftCategory(catId: string): void {
    activeLiftCategory = String(catId || 'all');
    const wrap: any = domEl('lift-cat-chips');
    if (wrap && typeof wrap.querySelectorAll === 'function') {
        Array.from(wrap.querySelectorAll('button[data-cat]')).forEach((b: any): void => {
            const c = b.getAttribute?.('data-cat') ?? b.dataset?.cat;
            b.classList?.toggle('is-active', c === activeLiftCategory);
        });
    }
    renderLiftSelectOptions(activeLiftCategory);
}

function onLiftSelectChange(val: string): void {
    const customInp: any = domEl('lift-custom-name');
    if (customInp) {
        customInp.classList.toggle('hidden', val !== '__custom__');
        if (val === '__custom__' && typeof customInp.focus === 'function') {
            customInp.focus();
        }
    }
    previewLift1RM();
}

function setQuickLiftReps(reps: number): void {
    const clean: number = Math.max(1, Math.min(30, Math.round(Number(reps) || 5)));
    const inp: any = domEl('lift-reps-input');
    if (inp) inp.value = String(clean);
    const wrap: any = domEl('lift-rep-chips');
    if (wrap && typeof wrap.querySelectorAll === 'function') {
        Array.from(wrap.querySelectorAll('button[data-reps]')).forEach((b: any): void => {
            b.classList?.toggle('is-active', Number(b.getAttribute?.('data-reps') ?? b.dataset?.reps) === clean);
        });
    }
    previewLift1RM();
}

function previewLift1RM(): void {
    const previewEl: any = domEl('lift-1rm-preview');
    if (!previewEl) return;
    const w = parseFloat(String(domEl('lift-weight-input')?.value || ''));
    const reps = parseInt(String(domEl('lift-reps-input')?.value || ''), 10);
    const unit: WeightUnit = activeWeightUnit();
    const wrap: any = domEl('lift-rep-chips');
    if (wrap && typeof wrap.querySelectorAll === 'function') {
        Array.from(wrap.querySelectorAll('button[data-reps]')).forEach((b: any): void => {
            b.classList?.toggle('is-active', Number(b.getAttribute?.('data-reps') ?? b.dataset?.reps) === reps);
        });
    }
    if (!Number.isFinite(w) || w <= 0 || !Number.isFinite(reps) || reps < 1) {
        previewEl.innerText = 'Enter weight & reps to see your estimated max';
        return;
    }
    const e1rm = computeEpley1RM(w, reps);
    const bwInUnit = weightToUnit(currentWeightKg(), 'kg', unit);
    const ratio = bwInUnit > 0 ? (e1rm / bwInUnit).toFixed(2) : null;
    previewEl.innerHTML = `Est. max: <b>${e1rm.toFixed(1)} ${unit}</b>${ratio ? ` · <span class="muted">${ratio}× BW</span>` : ''}`;
}

function logLiftEntry(): LiftEntry | null {
    const selectVal = String(domEl('lift-name-select')?.value || 'Bench Press');
    const customVal = String(domEl('lift-custom-name')?.value || '').trim();
    const liftName = selectVal === '__custom__' ? customVal : selectVal;
    const weight = parseFloat(String(domEl('lift-weight-input')?.value || ''));
    const reps = parseInt(String(domEl('lift-reps-input')?.value || ''), 10);

    if (!liftName) {
        showToast('Enter a name for your custom lift.', true);
        return null;
    }
    if (!Number.isFinite(weight) || weight <= 0) {
        showToast('Enter a valid lift weight.', true);
        return null;
    }
    const cleanReps = Number.isFinite(reps) ? Math.max(1, Math.min(30, reps)) : 1;
    const unit: WeightUnit = activeWeightUnit();
    const date = appState.currentDate || localDateKey();

    if (!Array.isArray(appState.liftHistory)) appState.liftHistory = [];
    const liftNorm = liftName.trim().toLowerCase();
    const prevBest1RM = appState.liftHistory
        .filter((l: LiftEntry): boolean => String(l.lift || '').trim().toLowerCase() === liftNorm)
        .reduce((mx: number, l: LiftEntry): number => Math.max(mx, liftEntry1RMInUnit(l, unit)), 0);

    const entry: LiftEntry = {
        id: createDiaryEntryId(),
        date,
        lift: liftName,
        weight: Math.round(weight * 10) / 10,
        unit,
        reps: cleanReps
    };
    const new1RM = liftEntry1RMInUnit(entry, unit);
    const isPR = new1RM > prevBest1RM && prevBest1RM > 0;

    appState.liftHistory.push(entry);
    appState.liftHistory.sort((a: LiftEntry, b: LiftEntry): number => a.date.localeCompare(b.date));
    selectedLiftFilter = liftName;

    const wInp: any = domEl('lift-weight-input');
    if (wInp) wInp.value = '';
    previewLift1RM();
    saveStateToLocalStorage();
    renderLiftTracker();
    if (typeof calculateStrengthStats === 'function') calculateStrengthStats();

    showToast(
        isPR
            ? `New ${liftName} PR! Est. max ${new1RM.toFixed(1)} ${unit}`
            : `Saved ${liftName}: ${entry.weight} ${unit} × ${entry.reps} (est. max ${new1RM.toFixed(1)} ${unit})`
    );
    return entry;
}

function removeLiftEntry(id: string): void {
    if (!Array.isArray(appState.liftHistory)) return;
    appState.liftHistory = appState.liftHistory.filter((l: LiftEntry): boolean => l.id !== id);
    saveStateToLocalStorage();
    renderLiftTracker();
    if (typeof calculateStrengthStats === 'function') calculateStrengthStats();
    showToast('Lift entry removed.');
}

function selectLiftChartFilter(liftName: string): void {
    selectedLiftFilter = liftName;
    renderLiftTracker();
}

function renderLiftTracker(): void {
    const unit: WeightUnit = activeWeightUnit();
    const unitLbl: any = domEl('lift-unit-label');
    if (unitLbl) unitLbl.innerText = unit;
    if (typeof syncUnitPill === 'function') syncUnitPill('lift-weight-unit-seg', unit);
    const weightInput: any = domEl('lift-weight-input');
    if (weightInput) weightInput.placeholder = unit === 'kg' ? '80' : '185';

    const allLifts: LiftEntry[] = Array.isArray(appState.liftHistory) ? appState.liftHistory : [];
    const prGrid: any = domEl('lift-pr-grid');
    const chartEl: any = domEl('lift-1rm-chart');
    const listEl: any = domEl('lift-history-list');
    const chartTitleEl: any = domEl('lift-chart-title');
    const bwRatioEl: any = domEl('lift-chart-bw-ratio');

    // Compute per-lift PR map & detect which historical entries beat a prior baseline PR
    const sorted = allLifts.slice().sort((a, b) => a.date.localeCompare(b.date));
    const prByLift: Record<string, { displayName: string; best1RM: number; entry: LiftEntry; count: number }> =
        Object.create(null);
    const prEntryIds = new Set<string>();
    const runningMax: Record<string, number> = Object.create(null);

    for (const item of sorted) {
        const displayName = String(item.lift || '').trim();
        const key = displayName.toLowerCase();
        if (!key) continue;
        const est = liftEntry1RMInUnit(item, unit);
        const prev = runningMax[key] || 0;
        if (est > prev) {
            if (prev > 0) {
                prEntryIds.add(item.id);
            }
            runningMax[key] = est;
        }
        if (!prByLift[key]) {
            prByLift[key] = { displayName, best1RM: est, entry: item, count: 1 };
        } else {
            prByLift[key].count++;
            if (est >= prByLift[key].best1RM) {
                prByLift[key].best1RM = est;
                prByLift[key].entry = item;
                prByLift[key].displayName = displayName;
            }
        }
    }

    const liftKeys = Object.keys(prByLift);
    let selectedKey = String(selectedLiftFilter || '').trim().toLowerCase();
    if (!selectedKey || !prByLift[selectedKey]) {
        selectedKey = liftKeys[0] || '';
    }
    selectedLiftFilter = selectedKey && prByLift[selectedKey] ? prByLift[selectedKey].displayName : '';

    const bwInUnit = weightToUnit(currentWeightKg(), 'kg', unit);

    if (prGrid) {
        if (liftKeys.length === 0) {
            prGrid.innerHTML =
                '<p class="tiny muted" style="grid-column:1/-1">Log a lift below to track your personal bests and strength progress.</p>';
        } else {
            prGrid.innerHTML = liftKeys
                .map((key: string, idx: number): string => {
                    const rec = prByLift[key];
                    const name = rec.displayName;
                    const ratio = bwInUnit > 0 ? (rec.best1RM / bwInUnit).toFixed(2) : '--';
                    const active = key === selectedKey ? ' is-active' : '';
                    const wDisp = liftEntryWeightInUnit(rec.entry, unit);
                    return `<button type="button" class="lift-pr-tile${active}" data-lift-idx="${idx}">
                        <div class="lift-pr-name">${escapeHTML(name)}</div>
                        <div class="lift-pr-val num">${rec.best1RM.toFixed(1)} <small class="muted">${unit}</small></div>
                        <div class="lift-pr-sub">${wDisp}×${rec.entry.reps} · <b>${ratio}× BW</b></div>
                    </button>`;
                })
                .join('');
            if (typeof prGrid.querySelectorAll === 'function') {
                prGrid.querySelectorAll('.lift-pr-tile').forEach((btn: any): void => {
                    const idx: number = Number(btn.getAttribute?.('data-lift-idx') ?? btn.dataset?.liftIdx);
                    const liftKey: string | undefined = Number.isInteger(idx) ? liftKeys[idx] : undefined;
                    if (liftKey !== undefined && prByLift[liftKey]) {
                        btn.onclick = (): void => selectLiftChartFilter(prByLift[liftKey].displayName);
                    }
                });
            }
        }
    }

    if (chartEl) {
        const chartWrap: any = domEl('lift-chart-wrap');
        const liftRows = sorted.filter(
            (l: LiftEntry): boolean => String(l.lift || '').trim().toLowerCase() === selectedKey
        );
        if (chartTitleEl) {
            chartTitleEl.innerText = selectedLiftFilter
                ? `${selectedLiftFilter} · Est. max`
                : 'Estimated max';
        }
        if (bwRatioEl) {
            const best = selectedKey && prByLift[selectedKey] ? prByLift[selectedKey].best1RM : 0;
            bwRatioEl.innerText =
                best > 0 && bwInUnit > 0 ? `${best.toFixed(1)} ${unit} · ${(best / bwInUnit).toFixed(2)}× BW` : '';
        }

        const isEmptyChart = liftRows.length < 2;
        chartWrap?.classList?.toggle('is-empty', isEmptyChart);
        if (isEmptyChart) {
            const hintMsg = selectedLiftFilter
                ? `Log one more ${selectedLiftFilter} session to see your progress curve.`
                : 'Log 2 sessions of any exercise below to see your strength curve.';
            chartEl.innerHTML = `<div class="lift-chart-hint">${svgIcon('chart-line')}<span>${escapeHTML(hintMsg)}</span></div>`;
        } else {
            const pts: DualLineChartPoint[] = liftRows.map((item: LiftEntry): DualLineChartPoint => {
                const d = parseLocalDate(item.date);
                const est = liftEntry1RMInUnit(item, unit);
                const wDisp = liftEntryWeightInUnit(item, unit);
                return {
                    key: item.id,
                    date: item.date,
                    label: `${d.getMonth() + 1}/${d.getDate()}`,
                    title: `${formatDateShort(item.date)} · ${wDisp} ${unit} × ${item.reps} (est. max ${est.toFixed(1)} ${unit})`,
                    raw: est,
                    value: est,
                    trend: est
                };
            });
            const cfg: DualLineChartConfig = {
                width: chartWidthOf(chartEl),
                height: 130,
                points: pts,
                rawColor: 'var(--fat)',
                dotColor: 'var(--fat)',
                trendColor: 'var(--ink-kcal)',
                color: 'var(--ink-kcal)',
                areaOpacity: 0.12,
                fill: true
            };
            chartEl.innerHTML = lineChartSvg(cfg as unknown as LineChartOptions);
        }
    }

    if (listEl) {
        if (sorted.length === 0) {
            listEl.innerHTML = '';
        } else {
            const recentLifts: LiftEntry[] = sorted.slice().reverse().slice(0, 15);
            listEl.innerHTML = recentLifts
                .map((item: LiftEntry, idx: number): string => {
                    const wDisp = liftEntryWeightInUnit(item, unit);
                    const est = liftEntry1RMInUnit(item, unit);
                    const isPr = prEntryIds.has(item.id);
                    return `<div class="log-item">
                        <div class="flex-1 min-w-0">
                            <div class="flex items-center gap-1.5 flex-wrap">
                                <b class="small">${escapeHTML(item.lift)}</b>
                                <span class="tiny muted">${escapeHTML(formatDateShort(item.date))}</span>
                                ${isPr ? '<span class="pr-badge">PR</span>' : ''}
                            </div>
                            <p class="tiny muted mt-0.5 num">${wDisp} ${unit} × ${item.reps} reps · Est. max <b>${est.toFixed(1)} ${unit}</b></p>
                        </div>
                        <button type="button" class="entry-del" data-lift-del-idx="${idx}" aria-label="Delete lift">${svgIcon('trash-can')}</button>
                    </div>`;
                })
                .join('');
            if (typeof listEl.querySelectorAll === 'function') {
                listEl.querySelectorAll('.entry-del').forEach((btn: any): void => {
                    const idx: number = Number(btn.getAttribute?.('data-lift-del-idx') ?? btn.dataset?.liftDelIdx);
                    const entry: LiftEntry | undefined = Number.isInteger(idx) ? recentLifts[idx] : undefined;
                    if (entry) {
                        btn.onclick = (): void => removeLiftEntry(entry.id);
                    }
                });
            }
        }
    }
}

// ============================================================================
// 4. Interactive Goal Pace & Target-Date Simulator
// ============================================================================

let goalSimMode: 'pace' | 'date' = 'pace';
let lastGoalSimulation: GoalSimulationOutput | null = null;

function activeMaintenanceTdee(): number {
    try {
        if (typeof getAdaptiveCoachingReport === 'function') {
            const exp = getAdaptiveCoachingReport();
            if (exp && exp.estimatedTdee >= 900 && exp.confidence !== 'calibrating' && exp.confidence !== 'insufficient') {
                return Math.round(exp.estimatedTdee);
            }
        }
    } catch (_e) {}
    const profile: BodyProfile = appState.bodyProfile || ({} as BodyProfile);
    const heightInVal =
        profile.heightIn !== undefined && profile.heightIn !== null && Number.isFinite(Number(profile.heightIn))
            ? Number(profile.heightIn)
            : 10;
    const heightCm =
        profile.heightCm && Number(profile.heightCm) > 0
            ? Number(profile.heightCm)
            : ftInToCm(profile.heightFt || 5, heightInVal);
    const currentLbs = currentWeightKg() * LB_PER_KG;
    const base = computeTargets({
        sex: profile.sex || 'male',
        age: Number(profile.age) || 25,
        heightCm,
        weightLbs: currentLbs,
        activity: profile.activityLevel || 'moderate',
        goal: 'maintenance',
        dietStyle: profile.dietStyle || 'balanced'
    });
    return Math.max(1200, Math.round(base.tdee || 2200));
}

function setGoalSimMode(mode: 'pace' | 'date'): void {
    goalSimMode = mode === 'date' ? 'date' : 'pace';
    byId('goal-sim-mode-pace')?.classList.toggle('is-active', goalSimMode === 'pace');
    byId('goal-sim-mode-date')?.classList.toggle('is-active', goalSimMode === 'date');
    byId('goal-sim-pace-wrap')?.classList.toggle('hidden', goalSimMode !== 'pace');
    byId('goal-sim-date-wrap')?.classList.toggle('hidden', goalSimMode !== 'date');
    if (goalSimMode === 'date') {
        const dInp: any = domEl('goal-sim-date-input');
        if (dInp && !dInp.value) {
            const defDate = localDayOffset(84, parseLocalDate(localDateKey()));
            dInp.value = localDateKey(defDate);
        }
    }
    renderGoalSimulator();
    if (typeof drawWeightChart === 'function') drawWeightChart();
}

function setGoalSimPacePreset(absPct: number): void {
    const clean = Math.max(0.15, Math.min(1.2, Number(absPct) || 0.5));
    const slider: any = domEl('goal-sim-pace-slider');
    if (slider) slider.value = clean.toFixed(2);
    onGoalSimPaceInput(clean);
}

function onGoalSimPaceInput(val: string | number): void {
    const absPct = Math.max(0.1, Math.min(1.25, Number(val) || 0.5));
    const slider: any = domEl('goal-sim-pace-slider');
    if (slider) slider.value = absPct.toFixed(2);
    appState.settings = {
        ...(appState.settings || {}),
        goalPacePct: absPct,
        goalTargetDate: null
    };
    saveStateToLocalStorage();
    renderGoalSimulator();
    if (typeof drawWeightChart === 'function') drawWeightChart();
}

function onGoalSimDateChange(ymd: string): void {
    const clean = /^\d{4}-\d{2}-\d{2}$/.test(String(ymd || '').trim()) ? String(ymd).trim() : null;
    appState.settings = {
        ...(appState.settings || {}),
        goalTargetDate: clean
    };
    saveStateToLocalStorage();
    renderGoalSimulator();
    if (typeof drawWeightChart === 'function') drawWeightChart();
}

function setGoalSimRefeedDays(days: number): void {
    const clean = Math.max(0, Math.min(2, Math.round(Number(days) || 0)));
    appState.settings = {
        ...(appState.settings || {}),
        goalRefeedDays: clean
    };
    saveStateToLocalStorage();
    renderGoalSimulator();
    if (typeof drawWeightChart === 'function') drawWeightChart();
}

function runGoalSimulationForInput(): GoalSimulationOutput | null {
    const unit: WeightUnit = activeWeightUnit();
    const rawGoal = parseFloat(String(domEl('goal-weight-input')?.value || appState.goalWeight || ''));
    if (!Number.isFinite(rawGoal) || rawGoal <= 0) {
        lastGoalSimulation = null;
        return null;
    }
    const curKg = currentWeightKg();
    const goalKg = weightToUnit(rawGoal, unit, 'kg');
    const isCutting = goalKg < curKg - 0.05;
    const storedPace = Number(appState.settings?.goalPacePct);
    const absPace =
        Number.isFinite(storedPace) && storedPace > 0
            ? Math.max(0.1, Math.min(1.25, Math.abs(storedPace)))
            : isCutting
              ? 0.5
              : 0.25;
    const slider: any = domEl('goal-sim-pace-slider');
    if (slider) slider.value = absPace.toFixed(2);
    const signedPace = isCutting ? -absPace : absPace;

    const targetDate =
        goalSimMode === 'date'
            ? String(domEl('goal-sim-date-input')?.value || appState.settings?.goalTargetDate || '').trim() || null
            : null;
    const profile: BodyProfile = appState.bodyProfile || ({} as BodyProfile);
    const heightInVal =
        profile.heightIn !== undefined && profile.heightIn !== null && Number.isFinite(Number(profile.heightIn))
            ? Number(profile.heightIn)
            : 10;
    const heightCm =
        profile.heightCm && Number(profile.heightCm) > 0
            ? Number(profile.heightCm)
            : ftInToCm(profile.heightFt || 5, heightInVal);

    const sim = computeGoalSimulation({
        currentWeightKg: curKg,
        goalWeightKg: goalKg,
        tdee: activeMaintenanceTdee(),
        heightCm,
        sex: profile.sex || 'male',
        dietStyle: profile.dietStyle || 'balanced',
        today: localDateKey(),
        weeklyRatePct: targetDate ? null : signedPace,
        targetDate,
        refeedDaysPerWeek: Number(appState.settings?.goalRefeedDays) || 0
    });
    lastGoalSimulation = sim;
    return sim;
}

function getActiveGoalProjectionPoints(unit: WeightUnit): { date: string; value: number }[] {
    if (!lastGoalSimulation || !Array.isArray(lastGoalSimulation.projectedCurve) || lastGoalSimulation.projectedCurve.length < 2) {
        return [];
    }
    return lastGoalSimulation.projectedCurve.map(pt => ({
        date: pt.date,
        value: Math.round(weightToUnit(pt.weightKg, 'kg', unit) * 100) / 100
    }));
}

function renderGoalSimulator(): void {
    const controlsEl: any = domEl('goal-sim-controls');
    const zoneEl: any = domEl('goal-sim-zone');
    const summaryEl: any = domEl('goal-planner-summary');
    const macrosEl: any = domEl('goal-sim-macros');
    const warnEl: any = domEl('goal-sim-warning');
    const refeedRowEl: any = domEl('goal-sim-refeed-row');
    const refeedNoteEl: any = domEl('goal-sim-refeed-note');
    const paceLblEl: any = domEl('goal-sim-pace-label');
    if (!controlsEl) return;

    const sim = runGoalSimulationForInput();
    if (!sim) {
        controlsEl.classList.add('hidden');
        if (zoneEl) zoneEl.classList.add('hidden');
        if (summaryEl) summaryEl.innerText = 'Set a target weight to plan your weekly pace';
        return;
    }

    const unit: WeightUnit = activeWeightUnit();
    const curVal = weightToUnit(currentWeightKg(), 'kg', unit);
    const goalVal = parseFloat(String(domEl('goal-weight-input')?.value || appState.goalWeight || curVal));
    const isCutting = goalVal < curVal - 0.05;
    const diffAbs = Math.abs(curVal - goalVal);
    controlsEl.classList.remove('hidden');

    if (zoneEl) {
        const niceZone = sim.paceZone
            ? sim.paceZone.charAt(0).toUpperCase() + sim.paceZone.slice(1)
            : 'Balanced';
        zoneEl.className = `pace-zone-badge is-${sim.paceZone}`;
        zoneEl.innerText = niceZone;
        zoneEl.classList.remove('hidden');
    }

    if (summaryEl) {
        summaryEl.innerText =
            diffAbs < 0.05
                ? `Goal ${goalVal.toFixed(1)} ${unit} reached`
                : `Goal ${goalVal.toFixed(1)} ${unit} · ${diffAbs.toFixed(1)} ${unit} to ${isCutting ? 'lose' : 'gain'}${sim.totalWeeks > 0 ? ` · ~${Math.round(sim.totalWeeks)} wks` : ''}`;
    }

    const rateInUnit = Math.abs(weightToUnit(Math.abs(sim.weeklyRateKg), 'kg', unit));
    const actionWord = sim.weeklyRateKg < -0.01 ? 'Lose' : sim.weeklyRateKg > 0.01 ? 'Gain' : 'Hold';
    if (paceLblEl) {
        paceLblEl.innerText =
            actionWord === 'Hold'
                ? 'Maintain weight'
                : `${actionWord} ${rateInUnit.toFixed(2)} ${unit}/wk (${Math.abs(sim.weeklyRatePct).toFixed(1)}%/wk)`;
    }

    const presetsWrap: any = domEl('goal-sim-pace-presets');
    if (presetsWrap && typeof presetsWrap.querySelectorAll === 'function') {
        const absPct = Math.abs(sim.weeklyRatePct);
        Array.from(presetsWrap.querySelectorAll('button[data-pace]')).forEach((b: any): void => {
            const p = Number(b.getAttribute?.('data-pace') ?? b.dataset?.pace);
            b.classList?.toggle('is-active', Math.abs(absPct - p) <= 0.12);
        });
    }

    if (refeedRowEl) {
        refeedRowEl.classList.toggle('hidden', !isCutting);
        const refSeg: any = domEl('goal-sim-refeed-seg');
        const activeRef = Number(appState.settings?.goalRefeedDays) || 0;
        if (refSeg && typeof refSeg.querySelectorAll === 'function') {
            Array.from(refSeg.querySelectorAll('button')).forEach((b: any) => {
                b.classList.toggle('is-active', Number(b.dataset?.refeed) === activeRef);
            });
        }
    }

    if (macrosEl) {
        macrosEl.innerHTML = `
            <div class="goal-sim-macro-box"><b class="num" style="color:var(--ink-kcal)">${sim.dietDayCalories.toLocaleString('en-US')}</b><span>${sim.refeedDaysPerWeek > 0 ? 'Regular day' : 'Daily kcal'}</span></div>
            <div class="goal-sim-macro-box"><b class="num" style="color:var(--protein)">${sim.protein}g</b><span>Protein</span></div>
            <div class="goal-sim-macro-box"><b class="num" style="color:var(--carbs)">${sim.carbs}g</b><span>Carbs</span></div>
            <div class="goal-sim-macro-box"><b class="num" style="color:var(--fat)">${sim.fats}g</b><span>Fat</span></div>
        `;
    }

    if (refeedNoteEl) {
        if (sim.refeedDaysPerWeek > 0 && isCutting) {
            refeedNoteEl.classList.remove('hidden');
            refeedNoteEl.innerText = `Includes ${sim.refeedDaysPerWeek} higher-calorie day${sim.refeedDaysPerWeek > 1 ? 's' : ''}/wk at ${sim.refeedCalories.toLocaleString('en-US')} kcal (weekly avg: ${sim.dailyCalories.toLocaleString('en-US')} kcal).`;
        } else {
            refeedNoteEl.classList.add('hidden');
        }
    }

    if (warnEl) {
        warnEl.classList.toggle('hidden', !sim.warning);
        warnEl.innerText = sim.warning || '';
    }

    // Also keep the Goal Result card synced live with ETA
    const resultEl: any = domEl('goal-weight-result');
    if (resultEl) {
        resultEl.classList.remove('hidden');
        const curEl: any = domEl('goal-current-weight');
        const tgtEl: any = domEl('goal-target-weight');
        const diffEl: any = domEl('goal-weight-diff');
        const etaEl: any = domEl('goal-eta');
        if (curEl) curEl.innerText = `${curVal.toFixed(1)} ${unit}`;
        if (tgtEl) tgtEl.innerText = `${goalVal.toFixed(1)} ${unit}`;
        if (diffEl) {
            diffEl.innerText =
                diffAbs < 0.05 ? 'Goal reached!' : `${diffAbs.toFixed(1)} ${unit} to ${curVal > goalVal ? 'lose' : 'gain'}`;
        }
        if (etaEl) {
            if (diffAbs < 0.05) {
                etaEl.innerText = 'Achieved';
            } else if (sim.totalWeeks > 0) {
                const etaNice = parseLocalDate(sim.etaDate).toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric'
                });
                etaEl.innerText = `${sim.totalWeeks.toFixed(1)} wks · ${etaNice}`;
            } else {
                etaEl.innerText = 'At maintenance';
            }
        }
    }
}

function applyGoalSimulationTargets(): void {
    const sim = runGoalSimulationForInput();
    if (!sim) {
        showToast('Enter a goal weight first.', true);
        return;
    }
    const prevTargets = { ...appState.targets };
    const rawGoal = parseFloat(String(domEl('goal-weight-input')?.value || ''));
    if (Number.isFinite(rawGoal) && rawGoal > 0) {
        appState.goalWeight = rawGoal;
    }
    appState.targets = {
        ...appState.targets,
        calories: sim.dietDayCalories,
        protein: sim.protein,
        carbs: sim.carbs,
        fats: sim.fats,
        fiber: sim.fiber,
        ...(sim.sugarMax !== undefined ? { sugarMax: sim.sugarMax } : {}),
        ...(sim.saturatedFatMax !== undefined ? { saturatedFatMax: sim.saturatedFatMax } : {})
    };
    saveStateToLocalStorage();
    renderAll();
    if (typeof drawWeightChart === 'function') drawWeightChart();

    showToast(`Applied ${sim.dietDayCalories.toLocaleString('en-US')} kcal target (${sim.protein}P · ${sim.carbs}C · ${sim.fats}F).`, false, {
        label: 'Undo',
        onClick: (): void => {
            appState.targets = prevTargets;
            saveStateToLocalStorage();
            renderAll();
        }
    });
}

// ============================================================================
// 5. Auto-Scale to Remaining Macros + Feeling & Energy Pattern Insights
// ============================================================================

function computeRemainingMacrosForDate(dateKey: string = appState.currentDate): {
    calories: number;
    protein: number;
    carbs: number;
    fats: number;
} {
    const totals = dayTotals(dateKey);
    const targets = activeTargetsForDate(dateKey);
    const goalCal = typeof dayGoal === 'function' ? dayGoal(dateKey) : Number(targets.calories) || 2000;
    return {
        calories: Math.max(0, Math.round(goalCal - totals.calories)),
        protein: Math.max(0, Math.round((Number(targets.protein) || 150) - totals.protein)),
        carbs: Math.max(0, Math.round((Number(targets.carbs) || 200) - totals.carbs)),
        fats: Math.max(0, Math.round((Number(targets.fats) || 65) - totals.fats))
    };
}

function roundToFriendlyAmount(val: number, unitLabel: string): number {
    const u = String(unitLabel || '').toLowerCase();
    if (u === 'g' || u === 'ml') {
        if (val >= 50) return Math.round(val / 5) * 5;
        return Math.max(5, Math.round(val));
    }
    return Math.max(0.25, Math.round(val * 4) / 4);
}

function renderReviewFitPills(): void {
    const box: any = domEl('review-fit-pills');
    if (!box || !reviewState) return;
    const rem = computeRemainingMacrosForDate(appState.currentDate);
    const option = currentReviewOption();
    let unitPortion: FoodItem;
    try {
        unitPortion = scaleFoodPortion(reviewState.food, option.defaultAmount * option.size);
    } catch {
        box.innerHTML = '';
        box.classList.add('hidden');
        return;
    }

    const pills: string[] = [];
    if (rem.protein >= 5 && Number(unitPortion.protein) >= 3) {
        pills.push(
            `<button type="button" class="fit-pill-btn is-protein" onclick="autoScaleReviewPortion('protein')">${svgIcon('bullseye')}<span>Fit remaining ${rem.protein}g protein</span></button>`
        );
    }
    if (rem.calories >= 40 && Number(unitPortion.calories) >= 20) {
        pills.push(
            `<button type="button" class="fit-pill-btn" onclick="autoScaleReviewPortion('calories')">${svgIcon('fire')}<span>Fit remaining ${Number(rem.calories).toLocaleString('en-US')} kcal</span></button>`
        );
    }
    box.innerHTML = pills.join('');
    box.classList.toggle('hidden', pills.length === 0);
}

function autoScaleReviewPortion(mode: 'protein' | 'calories'): void {
    if (!reviewState) return;
    const rem = computeRemainingMacrosForDate(appState.currentDate);
    const option = currentReviewOption();
    let defaultPortion: FoodItem;
    try {
        defaultPortion = scaleFoodPortion(reviewState.food, option.defaultAmount * option.size);
    } catch {
        return;
    }
    const perDefault = mode === 'protein' ? Number(defaultPortion.protein) : Number(defaultPortion.calories);
    const targetRem = mode === 'protein' ? rem.protein : rem.calories;

    if (!(perDefault > 0) || !(targetRem > 0)) {
        showToast(
            mode === 'protein'
                ? 'Protein target is already met or this food has 0g protein.'
                : 'Calorie target is already met or this food has 0 kcal.'
        );
        return;
    }

    const rawMultiplier = targetRem / perDefault;
    const clampedMult = Math.max(0.25, Math.min(6.0, rawMultiplier));
    const rawAmount = option.defaultAmount * clampedMult;
    const friendlyUnit = option.id === 'unit' ? reviewState.food.servingUnit || option.label : option.id;
    const friendlyAmount = roundToFriendlyAmount(rawAmount, friendlyUnit);

    const input: any = domEl('review-amount');
    if (input) {
        input.value = formatAmount(friendlyAmount);
    }
    renderFoodReview();
    const hint: any = domEl('review-amount-hint');
    if (hint) {
        const clampedNote = rawMultiplier > 6.0 ? ' (capped at 6×)' : rawMultiplier < 0.25 ? ' (min 0.25×)' : '';
        hint.innerText =
            mode === 'protein'
                ? `Auto-scaled to fit remaining ${rem.protein} g protein${clampedNote}`
                : `Auto-scaled to fit remaining ${rem.calories} kcal${clampedNote}`;
    }
}

function autoScaleRecipePortion(recipeId: string, mode: 'protein' | 'calories', targetMeal?: MealSlot): void {
    const recipe = (appState.savedMeals || []).find((m: SavedMeal): boolean => m.id === recipeId);
    if (!recipe) return;
    const yieldServings = Number(recipe.servings) > 0 ? Number(recipe.servings) : 1;
    const totalCal = (recipe.items || []).reduce((s: number, f: FoodItem): number => s + (Number(f.calories) || 0), 0);
    const totalPro = (recipe.items || []).reduce((s: number, f: FoodItem): number => s + (Number(f.protein) || 0), 0);
    const perServing = mode === 'protein' ? totalPro / yieldServings : totalCal / yieldServings;
    const rem = computeRemainingMacrosForDate(appState.currentDate);
    const targetRem = mode === 'protein' ? rem.protein : rem.calories;
    if (!(perServing > 0) || !(targetRem > 0)) {
        showToast('Remaining target already met for today.');
        return;
    }
    const mult = Math.max(0.25, Math.min(4.0, targetRem / perServing));
    const friendlyServings = Math.max(0.25, Math.round(mult * 4) / 4);
    const meal: MealSlot = targetMeal || (typeof guessMealForNow === 'function' ? guessMealForNow() : 'lunch');
    if (typeof logSavedMeal === 'function') {
        logSavedMeal(recipeId, meal, friendlyServings);
    }
    if (typeof closeRecipeBuilderModal === 'function') {
        closeRecipeBuilderModal();
    }
}

// Feeling & Energy Pattern Insights (correlates DayLog.feelingTags with nutrition & caffeine)
function buildFeelingPatternInsights(daysWindow: number = 30): ActionableInsightItem[] {
    const out: ActionableInsightItem[] = [];
    const endDate = parseLocalDate(appState.currentDate || localDateKey());
    const bedtimeStr = appState.settings?.bedtime || '22:30';

    const POSITIVE_TAGS = new Set([
        'high energy',
        'great workout',
        'well rested',
        'focused',
        'strong',
        'energized',
        'satisfied',
        'low hunger',
        'recovered'
    ]);
    const STRAIN_TAGS = new Set([
        'low energy',
        'fatigued',
        'hungry',
        'high hunger',
        'poor sleep',
        'bloated',
        'sluggish',
        'tired',
        'sore'
    ]);

    interface TaggedDayMetrics {
        date: string;
        tags: string[];
        calories: number;
        protein: number;
        carbs: number;
        fiber: number;
        waterMl: number;
        bedCaffeine: number;
    }

    const posDays: TaggedDayMetrics[] = [];
    const strainDays: TaggedDayMetrics[] = [];
    const poorSleepDays: TaggedDayMetrics[] = [];
    const goodSleepDays: TaggedDayMetrics[] = [];

    for (let i = 0; i < daysWindow; i++) {
        const dk = localDateKey(localDayOffset(-i, endDate));
        const log = appState.dailyLogs?.[dk];
        if (!log || !Array.isArray(log.feelingTags) || log.feelingTags.length === 0) continue;
        const totals = dayTotals(dk);
        if (totals.itemCount === 0 && dailyCaffeineTotalMg(dk) === 0) continue;

        const normTags = log.feelingTags.map((t: string): string => t.trim().toLowerCase());
        const metric: TaggedDayMetrics = {
            date: dk,
            tags: normTags,
            calories: totals.calories,
            protein: totals.protein,
            carbs: totals.carbs,
            fiber: totals.fiber,
            waterMl: Math.round((Number(log.water) || 0) * 1000),
            bedCaffeine: projectedBedtimeCaffeineMg(dk, bedtimeStr)
        };

        const hasPos = normTags.some((t: string): boolean => POSITIVE_TAGS.has(t));
        const hasStrain = normTags.some((t: string): boolean => STRAIN_TAGS.has(t));
        if (hasPos && !hasStrain && totals.itemCount > 0) posDays.push(metric);
        if (hasStrain && !hasPos && totals.itemCount > 0) strainDays.push(metric);
        const hasPoorSleep = normTags.includes('poor sleep');
        if (hasPoorSleep) poorSleepDays.push(metric);
        if (
            !hasPoorSleep &&
            (normTags.includes('well rested') || normTags.includes('high energy') || normTags.includes('recovered'))
        ) {
            goodSleepDays.push(metric);
        }
    }

    const avgOf = (arr: TaggedDayMetrics[], fn: (m: TaggedDayMetrics) => number): number =>
        arr.length ? arr.reduce((s, x) => s + fn(x), 0) / arr.length : 0;

    if (posDays.length >= 2 && strainDays.length >= 2) {
        const proDelta = Math.round(avgOf(posDays, m => m.protein) - avgOf(strainDays, m => m.protein));
        const carbDelta = Math.round(avgOf(posDays, m => m.carbs) - avgOf(strainDays, m => m.carbs));
        const calDelta = Math.round(avgOf(posDays, m => m.calories) - avgOf(strainDays, m => m.calories));
        const signals: string[] = [];
        if (Math.abs(proDelta) >= 12) signals.push(`<b>${proDelta > 0 ? '+' : '−'}${Math.abs(proDelta)} g protein</b>`);
        if (Math.abs(carbDelta) >= 20) signals.push(`<b>${carbDelta > 0 ? '+' : '−'}${Math.abs(carbDelta)} g carbs</b>`);
        if (!signals.length && Math.abs(calDelta) >= 150) {
            signals.push(`<b>${calDelta > 0 ? '+' : '−'}${Math.abs(calDelta)} kcal</b>`);
        }
        if (signals.length) {
            out.push({
                html: `Pattern (${posDays.length + strainDays.length} check-ins): On <b>High energy / Great workout</b> days you averaged ${signals.join(' and ')} vs low-energy/hungry days.`,
                badge: 'Pattern',
                kind: 'estimate',
                tone: 'ok'
            });
        }
    }

    if (poorSleepDays.length >= 2 && goodSleepDays.length >= 1) {
        const poorCaf = Math.round(avgOf(poorSleepDays, m => m.bedCaffeine));
        const goodCaf = Math.round(avgOf(goodSleepDays, m => m.bedCaffeine));
        if (poorCaf >= 60 && poorCaf - goodCaf >= 25) {
            out.push({
                html: `Sleep pattern: On <b>Poor sleep</b> days your estimated bedtime caffeine averaged <b>${poorCaf} mg</b> vs <b>${goodCaf} mg</b> on rested days.`,
                badge: 'Sleep',
                kind: 'ul',
                tone: 'warn'
            });
        }
    }

    return out;
}
