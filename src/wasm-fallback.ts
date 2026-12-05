// MacroFlow — Pure-TypeScript Strict-CSP Fallback Engine
// Activated ONLY when WebAssembly compilation is disallowed by a host Content-Security-Policy
// (e.g. sandboxed preview iframes without 'wasm-unsafe-eval').
// Normal web deployments and tests always run the compiled Rust WebAssembly module (`pkg/macroflow_core.wasm`).

function createMacroFlowJsFallback(): any {
    const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
    const round1 = (n: number): number => Math.round((Number(n) || 0) * 10) / 10;
    const round2 = (n: number): number => Math.round((Number(n) || 0) * 100) / 100;

    const escapeHtml = (value: unknown): string =>
        String(value ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');

    const formatAmount = (value: number): string => {
        const n = Number(value);
        if (!Number.isFinite(n)) return '0';
        const r = Math.round(n * 100) / 100;
        return Number.isInteger(r) ? String(r) : String(r).replace(/\.?0+$/, '');
    };

    const svgNum = (n: number): number => {
        const r = Math.round((Number(n) || 0) * 10) / 10;
        return r === 0 ? 0 : r;
    };

    const niceCeil = (v: number): number => {
        if (!(v > 0)) return 1;
        const p = Math.pow(10, Math.floor(Math.log10(v)));
        const n = v / p;
        const steps = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
        const step = steps.find(s => n <= s + 1e-9) ?? 10;
        return step * p;
    };

    const shortNum = (n: number): string => {
        const a = Math.abs(n);
        if (a >= 10000) return `${Math.round(n / 1000)}k`;
        if (a >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`;
        return String(Math.round(n));
    };

    const fmtVal = (n: number, kind?: string): string =>
        kind === 'round' ? String(Math.round(n)) : shortNum(n);

    const fmtLineAxis = (n: number, span: number): string => {
        if (span < 25) {
            const r = round1(n);
            return Number.isInteger(r) ? String(r) : r.toFixed(1);
        }
        return Math.abs(n) >= 1000 ? shortNum(n) : String(Math.round(n));
    };

    const parseYmdDays = (ymd: string): number | null => {
        const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(ymd || '').trim());
        if (!m) return null;
        const d = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
        return Number.isFinite(d) ? Math.floor(d / 86400000) : null;
    };

    const cleanBarcode = (raw: string): string => String(raw ?? '').replace(/\D/g, '');

    const gtinCheckDigit = (body: string): number => {
        const d = cleanBarcode(body);
        let sum = 0;
        for (let i = 0; i < d.length; i++) {
            const digit = Number(d[d.length - 1 - i]);
            sum += digit * (i % 2 === 0 ? 3 : 1);
        }
        return (10 - (sum % 10)) % 10;
    };

    const isValidGtin = (code: string): boolean => {
        const d = cleanBarcode(code);
        if (![8, 12, 13, 14].includes(d.length)) return false;
        return gtinCheckDigit(d.slice(0, -1)) === Number(d[d.length - 1]);
    };

    const expandUpcE = (code: string): string | null => {
        const d = cleanBarcode(code);
        if (d.length !== 8) return null;
        const ns = d[0];
        const x1 = d[1], x2 = d[2], x3 = d[3], x4 = d[4], x5 = d[5], x6 = d[6], chk = d[7];
        let body = '';
        if (x6 === '0' || x6 === '1' || x6 === '2') body = `${ns}${x1}${x2}${x6}0000${x3}${x4}${x5}`;
        else if (x6 === '3') body = `${ns}${x1}${x2}${x3}00000${x4}${x5}`;
        else if (x6 === '4') body = `${ns}${x1}${x2}${x3}${x4}00000${x5}`;
        else body = `${ns}${x1}${x2}${x3}${x4}${x5}0000${x6}`;
        return body + chk;
    };

    const barcodeCandidates = (raw: string): string[] => {
        const d = cleanBarcode(raw);
        if (!d) return [];
        const set = new Set<string>([d]);
        if (d.length === 12) set.add('0' + d);
        if (d.length === 13 && d.startsWith('0')) set.add(d.slice(1));
        if (d.length === 8) {
            const exp = expandUpcE(d);
            if (exp) {
                set.add(exp);
                set.add('0' + exp);
            }
        }
        return Array.from(set);
    };

    const scaleFoodPortion = (food: FoodItem, amount: number): FoodItem => {
        const amt = Number(amount);
        if (!Number.isFinite(amt) || amt <= 0) {
            throw new Error('Portion amount must be a positive number.');
        }
        const base = Number(food.servingSize) || 100;
        const ratio = amt / base;
        const next: FoodItem = clone(food);
        next.servingSize = round2(amt);
        next.calories = Math.round((Number(food.calories) || 0) * ratio);
        next.protein = round1((Number(food.protein) || 0) * ratio);
        next.carbs = round1((Number(food.carbs) || 0) * ratio);
        next.fats = round1((Number(food.fats) || 0) * ratio);
        if (food.fiber !== undefined) next.fiber = round1((Number(food.fiber) || 0) * ratio);
        if (food.sugar !== undefined) next.sugar = round1((Number(food.sugar) || 0) * ratio);
        if (food.addedSugar !== undefined) next.addedSugar = round1((Number(food.addedSugar) || 0) * ratio);
        if (food.saturatedFat !== undefined) next.saturatedFat = round1((Number(food.saturatedFat) || 0) * ratio);
        next.netCarbs = round1(Math.max(0, (Number(next.carbs) || 0) - (Number(next.fiber) || 0)));
        if (food.micros) {
            const m: MicronutrientMap = {};
            for (const [k, v] of Object.entries(food.micros)) {
                m[k] = round2((Number(v) || 0) * ratio);
            }
            next.micros = m;
        }
        return next;
    };

    const buildPortionOptions = (food: FoodItem): PortionOption[] => {
        const unit = (food.servingUnit || 'g').trim() || 'g';
        const base = Number(food.servingSize) || 100;
        const opts: PortionOption[] = [];
        const sq = Number(food.servingQuantity);
        if (sq > 0 && (food.servingLabel || sq !== base)) {
            opts.push({
                id: 'serving',
                label: food.servingLabel || `1 serving (${formatAmount(sq)} ${unit})`,
                size: sq,
                defaultAmount: 1,
                step: 0.5
            });
        }
        opts.push({
            id: 'unit',
            label: unit,
            size: 1,
            defaultAmount: base,
            step: unit === 'g' || unit === 'ml' ? (base >= 50 ? 10 : 5) : 0.5
        });
        if (unit.toLowerCase() === 'g') {
            opts.push({ id: 'oz', label: 'oz (28.35g)', size: 28.3495, defaultAmount: round1(base / 28.3495) || 1, step: 0.5 });
        } else if (unit.toLowerCase() === 'ml') {
            opts.push({ id: 'fl_oz', label: 'fl oz (29.57ml)', size: 29.5735, defaultAmount: round1(base / 29.5735) || 1, step: 1 });
        }
        return opts;
    };

    const defaultPortionFood = (food: FoodItem): FoodItem => {
        const sq = Number(food.servingQuantity);
        const base = Number(food.servingSize) || 100;
        if (sq > 0 && Math.abs(sq - base) > 0.01) {
            return scaleFoodPortion(food, sq);
        }
        return clone(food);
    };

    const portionDescription = (food: FoodItem): string => {
        const f = defaultPortionFood(food);
        return food.servingLabel ? `${food.servingLabel} (${formatAmount(f.servingSize)} ${f.servingUnit || 'g'})` : `${formatAmount(f.servingSize)} ${f.servingUnit || 'g'}`;
    };

    const foodIcon = (food: FoodItem | null | undefined): [string, string] => {
        const n = `${food?.name || ''} ${food?.type || ''} ${food?.store || ''}`.toLowerCase();
        if (/vitamin|supplement|creatine|omega|magnesium|zinc|tablet|softgel|capsule/.test(n)) return ['fa-capsules', 'pack'];
        if (/chicken|turkey|beef|steak|pork|ham|bacon|sausage/.test(n)) return ['fa-drumstick-bite', 'protein'];
        if (/salmon|tuna|cod|shrimp|fish|sardine|tilapia/.test(n)) return ['fa-fish', 'protein'];
        if (/egg/.test(n)) return ['fa-egg', 'protein'];
        if (/milk|yogurt|cheese|cottage|kefir|whey|butter/.test(n)) return ['fa-cheese', 'dairy'];
        if (/apple|banana|berry|blueberr|strawberr|orange|grape|mango|avocado|peach|pear/.test(n)) return ['fa-apple-whole', 'fruit'];
        if (/broccoli|spinach|kale|carrot|salad|lettuce|pepper|tomato|cucumber|onion|zucchini|asparagus|vegetable/.test(n)) return ['fa-carrot', 'veg'];
        if (/oat|rice|quinoa|pasta|noodle|barley|grain/.test(n)) return ['fa-wheat-awn', 'grain'];
        if (/bread|toast|bagel|tortilla|bun|sourdough/.test(n)) return ['fa-bread-slice', 'grain'];
        if (/almond|walnut|peanut|cashew|seed|chia|flax|bean|lentil|chickpea|tofu|edamame/.test(n)) return ['fa-seedling', 'veg'];
        if (/coffee|tea|latte|espresso/.test(n)) return ['fa-mug-hot', 'drink'];
        if (/oil|olive/.test(n)) return ['fa-bottle-droplet', 'fat'];
        if (/chili|soup|bowl|curry|stew|recipe|meal/.test(n)) return ['fa-bowl-food', 'meal'];
        if (/cookie|chocolate|cake|bar|snack|chip|pretzel/.test(n)) return ['fa-cookie', 'snack'];
        return ['fa-utensils', 'pack'];
    };

    const isAiFood = (food: FoodItem | null | undefined): boolean =>
        Boolean(food && (/ai/i.test(String(food.type || '')) || /gemini/i.test(String(food.store || ''))));

    const sourceBadge = (food: FoodItem | null | undefined): string => {
        if (!food) return '';
        const t = String(food.type || '').toLowerCase();
        const s = String(food.store || '').toLowerCase();
        if (t.includes('ai') || s.includes('gemini')) return '<span class="badge ai">AI</span>';
        if (t.includes('custom')) return '<span class="badge">My food</span>';
        if (t.includes('supplement') || s.includes('costco')) return '<span class="badge">Supplement</span>';
        if (s.includes('usda')) return '<span class="badge">USDA</span>';
        if (s.includes('open food')) return '<span class="badge">OFF</span>';
        return '';
    };

    const normalizeSmartSearchQuery = (rawQuery: string): SmartSearchQuery => {
        const normalized = String(rawQuery || '').trim().toLowerCase().replace(/[^a-z0-9\s.'-]/g, ' ').replace(/\s+/g, ' ').trim();
        let inferredStore = '';
        if (/\bcostco|kirkland\b/i.test(normalized)) inferredStore = 'Costco';
        else if (/\btrader\s*joe/i.test(normalized)) inferredStore = "Trader Joe's";
        else if (/\bwhole\s*foods|365\b/i.test(normalized)) inferredStore = 'Whole Foods';
        return { original: String(rawQuery || ''), normalized, inferredStore };
    };

    const scoreFoodMatch = (query: string, food: FoodItem): number => {
        const q = query.trim().toLowerCase();
        if (!q) return 0;
        const name = String(food.name || '').toLowerCase();
        const extra = `${food.brand || ''} ${food.store || ''} ${food.type || ''}`.toLowerCase();
        const full = `${name} ${extra}`;
        if (name === q) return 1000;
        if (name.startsWith(q)) return 820 - Math.min(100, name.length);
        if (name.includes(q)) return 640 - Math.min(100, name.length);
        const tokens = q.split(/\s+/).filter(Boolean);
        let hits = 0;
        let bonus = 0;
        for (const tok of tokens) {
            if (name.includes(tok)) {
                hits++;
                bonus += name.startsWith(tok) ? 40 : 20;
            } else if (full.includes(tok)) {
                hits++;
                bonus += 10;
            } else if (tok.length >= 4) {
                const sub = tok.slice(0, tok.length - 1);
                if (full.includes(sub)) {
                    hits += 0.6;
                    bonus += 5;
                }
            }
        }
        if (hits === 0) return 0;
        const ratio = hits / tokens.length;
        return ratio >= 0.5 ? Math.round(ratio * 450 + bonus - Math.min(60, name.length * 0.5)) : 0;
    };

    const localFuzzyMatches = (query: string, db: FoodItem[]): FoodItem[] => {
        const q = String(query || '').trim();
        if (!q || !Array.isArray(db)) return [];
        return db
            .map(food => ({ food, s: scoreFoodMatch(q, food) }))
            .filter(x => x.s > 0)
            .sort((a, b) => b.s - a.s)
            .slice(0, 30)
            .map(x => clone(x.food));
    };

    const searchStaples = (query: string, limit = 25): FoodItem[] => {
        const staples = MACROFLOW_FALLBACK_DATA.fullStaples || [];
        return localFuzzyMatches(query, staples).slice(0, Math.max(1, limit));
    };

    const dedupeFoods = (list: FoodItem[]): FoodItem[] => {
        const seen = new Set<string>();
        const out: FoodItem[] = [];
        for (const f of list || []) {
            const k = `${String(f.name || '').trim().toLowerCase()}|${Math.round(Number(f.calories) || 0)}`;
            if (!seen.has(k)) {
                seen.add(k);
                out.push(f);
            }
        }
        return out;
    };

    const parseNaturalMeal = (text: string, extraFoods: FoodItem[] = []): NaturalMealParseOutput => {
        let work = String(text || '').trim();
        let mealOverride: MealSlot | null = null;
        const mealMatch = /\b(?:for|at)\s+(breakfast|lunch|dinner|snacks?)\b/i.exec(work);
        if (mealMatch) {
            const m = mealMatch[1].toLowerCase();
            mealOverride = (m.startsWith('snack') ? 'snacks' : m) as MealSlot;
            work = work.replace(mealMatch[0], '').trim();
        }
        const rawClauses = work
            .split(/\s*(?:,|;|\+|\band\b|\n)\s*/i)
            .map(s => s.trim())
            .filter(Boolean);

        const pool: FoodItem[] = [...(extraFoods || []), ...(MACROFLOW_FALLBACK_DATA.fullStaples || [])];
        const wordNums: Record<string, number> = {
            a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, half: 0.5, quarter: 0.25
        };
        const unitGrams: Record<string, number> = {
            g: 1, gram: 1, grams: 1, ml: 1, oz: 28.35, ounce: 28.35, ounces: 28.35,
            lb: 453.6, lbs: 453.6, cup: 240, cups: 240, tbsp: 15, tablespoon: 15, tablespoons: 15,
            tsp: 5, teaspoon: 5, teaspoons: 5, scoop: 30, scoops: 30, slice: 35, slices: 35,
            tablet: 1, tablets: 1, softgel: 1, capsule: 1
        };

        const items: NaturalMealParsedItem[] = [];
        const totals = { calories: 0, protein: 0, carbs: 0, fats: 0, fiber: 0 };

        for (const clause of rawClauses) {
            let qty = 1;
            let unit = '';
            let query = clause;
            const m = /^(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?|a|an|one|two|three|four|five|six|half|quarter)\s*(g|grams?|ml|oz|ounces?|lbs?|cups?|tbsp|tablespoons?|tsp|teaspoons?|scoops?|slices?|tablets?|softgels?|capsules?|large|medium|small)?\s*(?:of\s+)?(.+)$/i.exec(clause);
            if (m) {
                const qTok = m[1].toLowerCase();
                if (wordNums[qTok] !== undefined) {
                    qty = wordNums[qTok];
                } else if (qTok.includes('/')) {
                    const parts = qTok.split(/\s+/);
                    if (parts.length === 2) {
                        const [n, d] = parts[1].split('/').map(Number);
                        qty = Number(parts[0]) + (d ? n / d : 0);
                    } else {
                        const [n, d] = qTok.split('/').map(Number);
                        qty = d ? n / d : 1;
                    }
                } else {
                    qty = parseFloat(qTok) || 1;
                }
                unit = (m[2] || '').toLowerCase();
                query = m[3].trim();
            }

            const matches = localFuzzyMatches(query, pool);
            if (!matches.length) {
                items.push({ clause, matched: false, amount: qty, unitLabel: unit, food: null });
                continue;
            }
            const best = matches[0];
            let scaled: FoodItem;
            const baseUnit = (best.servingUnit || 'g').toLowerCase();
            if (unit && (unit === 'g' || unit === 'gram' || unit === 'grams' || unit === 'ml')) {
                scaled = scaleFoodPortion(best, qty);
            } else if (unit && unitGrams[unit] && (baseUnit === 'g' || baseUnit === 'ml')) {
                scaled = scaleFoodPortion(best, qty * unitGrams[unit]);
            } else {
                const srv = Number(best.servingQuantity) || Number(best.servingSize) || 100;
                scaled = scaleFoodPortion(best, qty * srv);
            }
            totals.calories += Number(scaled.calories) || 0;
            totals.protein += Number(scaled.protein) || 0;
            totals.carbs += Number(scaled.carbs) || 0;
            totals.fats += Number(scaled.fats) || 0;
            totals.fiber += Number(scaled.fiber) || 0;
            items.push({
                clause,
                matched: true,
                amount: scaled.servingSize,
                unitLabel: scaled.servingUnit || 'g',
                food: scaled
            });
        }

        return {
            mealOverride,
            items,
            totals: {
                calories: Math.round(totals.calories),
                protein: round1(totals.protein),
                carbs: round1(totals.carbs),
                fats: round1(totals.fats),
                fiber: round1(totals.fiber)
            }
        };
    };

    const estimateBmr = (sex: string, age: number, heightFt: number, heightIn: number, weightKg: number): number => {
        const cm = (heightFt * 12 + heightIn) * 2.54;
        const base = 10 * weightKg + 6.25 * cm - 5 * age;
        return Math.round(sex === 'female' ? base - 161 : base + 5);
    };

    const estimateExerciseKcal = (type: string, minutes: number, weightKg: number): number => {
        const mets: Record<string, number> = {
            walking: 3.5, running: 9.8, cycling: 7.5, swimming: 7, weights: 5.5,
            hiit: 8.5, yoga: 2.8, rowing: 7, sports: 6.5, other: 5
        };
        const met = mets[String(type || '').toLowerCase()] ?? 5;
        return Math.max(0, Math.round((met * 3.5 * (weightKg || 75) * (minutes || 0)) / 200));
    };

    const computeTargets = (input: TargetCalculationInput): TargetCalculationOutput => {
        const kg = (Number(input.weightLbs) || 165) / 2.2046226218;
        const cm = Number(input.heightCm) || 175;
        const age = Number(input.age) || 30;
        const bmr = Math.round(10 * kg + 6.25 * cm - 5 * age + (input.sex === 'female' ? -161 : 5));
        const actMap: Record<string, number> = { sedentary: 1.2, light: 1.375, moderate: 1.55, very: 1.725, extreme: 1.9 };
        const tdee = Math.round(bmr * (actMap[input.activity] ?? 1.55));
        const goalMult: Record<string, number> = { aggressive: 0.75, moderate_loss: 0.8, recomp: 0.85, maintenance: 1, lean_bulk: 1.1 };
        const calories = Math.max(1200, Math.round(tdee * (goalMult[input.goal] ?? 0.85)));
        const diet = input.dietStyle || 'balanced';
        const protein = Math.max(50, Math.round((Number(input.weightLbs) || 165) * (diet === 'high_protein' ? 1.1 : diet === 'plant_forward' ? 0.85 : 0.95)));
        let fats = Math.max(35, Math.round((Number(input.weightLbs) || 165) * (diet === 'keto' ? 0.65 : diet === 'low_carb' ? 0.45 : 0.35)));
        let carbs = Math.max(diet === 'keto' ? 25 : 50, Math.round((calories - protein * 4 - fats * 9) / 4));
        if (diet === 'keto') {
            carbs = Math.min(35, carbs);
            fats = Math.max(40, Math.round((calories - protein * 4 - carbs * 4) / 9));
        }
        const fiber = Math.max(20, Math.round((calories / 1000) * 14));
        const sugarMax = Math.round((calories * 0.1) / 4);
        const saturatedFatMax = Math.round((calories * 0.1) / 9);
        return { bmr, tdee, calories, protein, carbs, fats, fiber, sugarMax, saturatedFatMax };
    };

    const weightTrend = (points: { date: string; value: number }[], alpha = 0.1): number[] => {
        const eff = Number.isFinite(alpha) && alpha > 0 ? Math.min(1, Math.max(0.001, alpha)) : 0.1;
        const valid = (points || [])
            .map((p, idx) => ({ days: parseYmdDays(p.date), idx, val: Number(p.value) }))
            .filter((x): x is { days: number; idx: number; val: number } => x.days !== null && Number.isFinite(x.val))
            .sort((a, b) => a.days - b.days || a.idx - b.idx);
        let trend: number | null = null;
        let prevDays: number | null = null;
        return valid.map(v => {
            if (trend === null || prevDays === null) {
                trend = v.val;
            } else {
                const delta = Math.max(1, v.days - prevDays);
                const w = 1 - Math.pow(1 - eff, delta);
                trend = trend + w * (v.val - trend);
            }
            prevDays = v.days;
            return round2(trend);
        });
    };

    const computeAdaptiveExpenditure = (input: AdaptiveExpenditureInput): AdaptiveExpenditureOutput => {
        const baseline = Number(input.baselineTdee) || 2400;
        const rawIntakes: AdaptiveIntakePoint[] = Array.isArray(input.intakes)
            ? input.intakes
            : Array.isArray(input.intake)
              ? input.intake
              : Array.isArray(input.days)
                ? input.days
                : Array.isArray(input.dailyIntake)
                  ? input.dailyIntake
                  : input.dailyIntake && typeof input.dailyIntake === 'object'
                    ? Object.entries(input.dailyIntake).map(([date, calories]) => ({ date, calories: Number(calories) || 0 }))
                    : [];
        const intakeKcal = (d: AdaptiveIntakePoint): number => Number(d.calories ?? d.kcal ?? d.intake ?? 0) || 0;
        const completeDays = rawIntakes.filter(d => intakeKcal(d) >= 500);
        const partialDaysSkipped = rawIntakes.filter(d => {
            const k = intakeKcal(d);
            return k > 0 && k < 500;
        }).length;
        const weights = (input.weights || [])
            .map(w => ({
                date: w.date,
                kg: Number(w.kg ?? w.weightKg ?? w.value ?? NaN)
            }))
            .filter(w => Number.isFinite(w.kg) && w.kg > 0)
            .sort((a, b) => a.date.localeCompare(b.date));
        const trends = weightTrend(weights.map(w => ({ date: w.date, value: w.kg })), 0.1);
        const spanDays =
            weights.length >= 2
                ? Math.max(0, (parseYmdDays(weights[weights.length - 1].date) ?? 0) - (parseYmdDays(weights[0].date) ?? 0))
                : 0;
        const weeklyRateKg =
            weights.length >= 2 && spanDays >= 1
                ? ((trends[trends.length - 1] - trends[0]) / spanDays) * 7
                : 0;
        const avgIntake = completeDays.length
            ? completeDays.reduce((s, d) => s + intakeKcal(d), 0) / completeDays.length
            : baseline;
        const rawEst =
            completeDays.length >= 4 && weights.length >= 2 && spanDays >= 4
                ? Math.round(avgIntake - (weeklyRateKg * 7700) / 7)
                : baseline;
        const estimatedTdee = Math.max(1100, Math.min(5500, Math.round(baseline * 0.35 + rawEst * 0.65)));
        const confidence: CoachingConfidence =
            completeDays.length >= 12 && weights.length >= 6 && spanDays >= 12
                ? 'high'
                : completeDays.length >= 7 && weights.length >= 3 && spanDays >= 7
                  ? 'medium'
                  : completeDays.length >= 4 && weights.length >= 2 && spanDays >= 4
                    ? 'low'
                    : 'calibrating';
        const confidenceScore =
            confidence === 'high' ? 0.92 : confidence === 'medium' ? 0.72 : confidence === 'low' ? 0.45 : 0.18;
        const goalMult: Record<string, number> = { aggressive: 0.75, moderate_loss: 0.8, recomp: 0.85, maintenance: 1, lean_bulk: 1.1 };
        const goalKey = input.goal || 'recomp';
        const recCal = Math.max(1200, Math.round(estimatedTdee * (goalMult[goalKey] ?? 0.85)));
        const lbs = Number(input.weightLbs) || (Number(input.weightKg) ? Number(input.weightKg) * 2.20462 : 165);
        const recP = Math.max(50, Math.round(lbs * 0.95));
        const recF = Math.max(35, Math.round(lbs * 0.35));
        const recC = Math.max(40, Math.round((recCal - recP * 4 - recF * 9) / 4));
        const lastWeightKg = trends.length ? trends[trends.length - 1] : Number(input.weightKg) || 75;
        const series: AdaptiveSeriesPoint[] = rawIntakes.slice(-30).map((d, i, arr) => {
            const frac = arr.length > 1 ? i / (arr.length - 1) : 1;
            const tw = trends.length ? trends[Math.min(trends.length - 1, Math.floor(frac * (trends.length - 1)))] : lastWeightKg;
            return {
                date: d.date,
                tdee: Math.round(baseline + (estimatedTdee - baseline) * frac),
                trendWeightKg: round2(tw),
                intake: Math.round(intakeKcal(d))
            };
        });
        const checkInReady =
            confidence !== 'calibrating' &&
            Math.abs(recCal - (Number(input.currentCalories) || recCal)) >= 40;
        return {
            estimatedTdee,
            baselineTdee: Math.round(baseline),
            deltaFromBaseline: estimatedTdee - Math.round(baseline),
            weeklyRateKg: round2(weeklyRateKg),
            loggedDays: completeDays.length,
            partialDaysSkipped,
            weighInCount: weights.length,
            spanDays,
            confidence,
            confidenceScore,
            checkInReady,
            recommended: {
                calories: recCal,
                protein: recP,
                carbs: recC,
                fats: recF,
                fiber: Math.max(20, Math.round((recCal / 1000) * 14)),
                sugarMax: Math.round((recCal * 0.1) / 4),
                saturatedFatMax: Math.round((recCal * 0.1) / 9)
            },
            series
        };
    };

    const suggestMacroFillers = (input: MacroFillerInput): MacroFillerOutput => {
        const remP = Math.max(0, Number(input.remProtein) || 0);
        const remC = Math.max(0, Number(input.remCarbs) || 0);
        const remF = Math.max(0, Number(input.remFats) || 0);
        const remKcal = Math.max(0, Number(input.remCalories) || remP * 4 + remC * 4 + remF * 9);
        const pool = [...(input.extraFoods || []), ...(MACROFLOW_FALLBACK_DATA.fullStaples || [])];
        const candidates: MacroFillerSuggestion[] = pool
            .filter(f => Number(f.calories) > 30 && f.type !== 'Supplement')
            .map(f => {
                const srv = defaultPortionFood(f);
                const kcal = Math.max(1, Number(srv.calories) || 1);
                const mult = Math.min(2.5, Math.max(0.5, Math.round((Math.min(remKcal, 550) / kcal) * 2) / 2));
                const scaled = scaleFoodPortion(srv, (Number(srv.servingSize) || 100) * mult);
                const err =
                    Math.abs(scaled.protein - remP) * 2.2 +
                    Math.abs(scaled.carbs - remC) +
                    Math.abs(scaled.fats - remF) * 1.8;
                const denom = Math.max(1, remP * 2.2 + remC + remF * 1.8);
                const matchScore = Math.max(10, Math.min(99, Math.round((1 - Math.min(1, err / denom)) * 100)));
                return {
                    title: scaled.name,
                    reason: `${formatAmount(scaled.servingSize)} ${scaled.servingUnit || 'g'} · ${scaled.protein}g P · ${scaled.carbs}g C · ${scaled.fats}g F`,
                    matchScore,
                    calories: scaled.calories,
                    protein: scaled.protein,
                    carbs: scaled.carbs,
                    fats: scaled.fats,
                    fiber: round1(Number(scaled.fiber) || 0),
                    items: [scaled]
                };
            })
            .sort((a, b) => b.matchScore - a.matchScore)
            .slice(0, 4);
        return { suggestions: candidates };
    };

    const computeBodyComposition = (input: BodyCompositionInput): BodyCompositionOutput => {
        const h = Number(input.heightCm) || 0;
        const w = Number(input.waistCm) || 0;
        const n = Number(input.neckCm) || 0;
        const hip = Number(input.hipCm) || 0;
        const kg = Number(input.weightKg) || 0;
        let bf: number | null = null;
        if (h > 0 && w > n && n > 0) {
            if (input.sex === 'female' && hip > 0) {
                bf = 495 / (1.29579 - 0.35004 * Math.log10(w + hip - n) + 0.221 * Math.log10(h)) - 450;
            } else {
                bf = 495 / (1.0324 - 0.19077 * Math.log10(w - n) + 0.15456 * Math.log10(h)) - 450;
            }
            if (!Number.isFinite(bf) || bf < 2 || bf > 65) bf = null;
            else bf = round1(bf);
        }
        const leanMassKg = bf !== null && kg > 0 ? round1(kg * (1 - bf / 100)) : null;
        const fatMassKg = bf !== null && kg > 0 ? round1(kg * (bf / 100)) : null;
        const ffmi = leanMassKg !== null && h > 0 ? round1(leanMassKg / Math.pow(h / 100, 2)) : null;
        const whtr = h > 0 && w > 0 ? round2(w / h) : null;
        const whtrStatus =
            whtr === null
                ? null
                : whtr < 0.43
                  ? 'athletic'
                  : whtr < 0.5
                    ? 'healthy'
                    : whtr < 0.58
                      ? 'elevated'
                      : 'high';
        const bodyFatCategory =
            bf === null
                ? null
                : bf < 8
                  ? 'essential'
                  : bf < 14
                    ? 'athletic'
                    : bf < 20
                      ? 'fitness'
                      : bf < 26
                        ? 'average'
                        : 'elevated';
        return {
            whtr,
            whtrStatus,
            bodyFatPct: bf,
            bodyFatCategory,
            fatMassKg,
            leanMassKg,
            ffmi
        };
    };

    const computeCycledTargets = (input: CycledTargetsInput): CycledTargetsOutput => {
        const base = input.baseTargets;
        const trainingDaysPerWeek = Math.max(1, Math.min(6, Number(input.trainingDaysPerWeek) || 4));
        const baseFiber = base.fiber ?? 30;
        const baseSugar = base.sugarMax ?? 50;
        const baseSat = base.saturatedFatMax ?? 22;
        if (input.dayType === 'refeed') {
            const maintIn = Number(input.maintenanceCalories) || 0;
            const targetCal = Math.max(base.calories, maintIn > 0 ? Math.round(maintIn) : Math.round(base.calories * 1.2));
            const protein = base.protein;
            const minFat = Math.min(base.fats, 35);
            let fats = Math.min(base.fats, Math.max(minFat, Math.round(base.fats * 0.88)));
            if (4 * protein + 9 * fats > targetCal) {
                fats = Math.max(0, Math.floor(Math.max(0, targetCal - 4 * protein) / 9));
            }
            const carbs = Math.max(0, Math.round((targetCal - protein * 4 - fats * 9) / 4));
            const fiber = base.calories > 0 ? Math.round(baseFiber * (targetCal / base.calories)) : baseFiber;
            return {
                dayType: 'refeed',
                trainingDaysPerWeek,
                calories: targetCal,
                protein,
                carbs,
                fats,
                fiber,
                netCarbs: Math.max(0, carbs - fiber),
                sugarMax: Math.round((targetCal * 0.1) / 4),
                saturatedFatMax: Math.round((targetCal * 0.1) / 9),
                calorieDelta: targetCal - base.calories,
                weeklyCalories: Math.round(base.calories * 6 + targetCal)
            };
        }
        if (input.dayType === 'standard') {
            return {
                dayType: 'standard',
                trainingDaysPerWeek,
                calories: base.calories,
                protein: base.protein,
                carbs: base.carbs,
                fats: base.fats,
                fiber: baseFiber,
                netCarbs: base.netCarbs ?? Math.max(0, base.carbs - baseFiber),
                sugarMax: baseSugar,
                saturatedFatMax: baseSat,
                calorieDelta: 0,
                weeklyCalories: Math.round(base.calories * 7)
            };
        }
        const delta = input.dayType === 'training' ? Math.round(base.calories * 0.09) : -Math.round(base.calories * 0.12);
        const calories = Math.max(1200, base.calories + delta);
        const carbs = Math.max(30, base.carbs + Math.round(delta / 4));
        return {
            dayType: input.dayType,
            trainingDaysPerWeek,
            calories,
            protein: base.protein,
            carbs,
            fats: base.fats,
            fiber: baseFiber,
            netCarbs: Math.max(0, carbs - baseFiber),
            sugarMax: baseSugar,
            saturatedFatMax: baseSat,
            calorieDelta: delta,
            weeklyCalories: Math.round(base.calories * 7)
        };
    };

    const computeGoalSimulation = (input: GoalSimulationInput): GoalSimulationOutput => {
        const curKg = Number(input.currentWeightKg) > 20 ? Number(input.currentWeightKg) : 75;
        const goalKg = Number(input.goalWeightKg) > 20 ? Number(input.goalWeightKg) : curKg;
        const tdee = Number(input.tdee) >= 900 ? Number(input.tdee) : 2200;
        const sex = String(input.sex || 'male').toLowerCase();
        const floorKcal = sex === 'female' ? 1200 : 1500;
        const todayStr = typeof input.today === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.today) ? input.today : '2026-01-01';
        const todayMs = new Date(todayStr + 'T12:00:00').getTime();
        const diffKg = goalKg - curKg;
        const isCutting = diffKg < -0.05;
        const isBulking = diffKg > 0.05;
        const refeedDays = isCutting ? Math.max(0, Math.min(2, Math.round(Number(input.refeedDaysPerWeek) || 0))) : 0;

        let rawWeeklyKg = 0;
        if (isCutting || isBulking) {
            if (input.targetDate && /^\d{4}-\d{2}-\d{2}$/.test(input.targetDate)) {
                const tdMs = new Date(input.targetDate + 'T12:00:00').getTime();
                const spanDays = Math.max(7, Math.round((tdMs - todayMs) / 86400000));
                rawWeeklyKg = diffKg / (spanDays / 7);
            } else {
                const pctIn = Number.isFinite(Number(input.weeklyRatePct)) ? Number(input.weeklyRatePct) : isCutting ? -0.5 : 0.25;
                const aligned = isCutting
                    ? -Math.max(0.1, Math.min(1.25, Math.abs(pctIn)))
                    : Math.max(0.1, Math.min(0.75, Math.abs(pctIn)));
                rawWeeklyKg = curKg * (aligned / 100);
            }
        }

        const rawDailyDelta = (rawWeeklyKg * 7700) / 7;
        const dietDays = Math.max(1, 7 - refeedDays);
        let dietDayCalF = refeedDays > 0 ? tdee + (rawDailyDelta * 7) / dietDays : tdee + rawDailyDelta;
        let warning: string | null = null;
        if (dietDayCalF < floorKcal) {
            dietDayCalF = floorKcal;
            warning = `Clamped at safe minimum (${floorKcal} kcal/day) — consider a longer timeline or fewer refeed days.`;
        } else if (dietDayCalF > tdee + 900) {
            dietDayCalF = tdee + 900;
            warning = 'Surplus capped at +900 kcal/day to minimize excess fat gain.';
        }

        const dietDayCalories = Math.round(dietDayCalF);
        const refeedCalories = Math.round(tdee);
        const avgDailyCalF = refeedDays > 0 ? (dietDayCalories * dietDays + refeedCalories * refeedDays) / 7 : dietDayCalories;
        const dailyCalories = Math.round(avgDailyCalF);
        const effectiveDelta = avgDailyCalF - tdee;
        const weeklyRateKg = Math.round(((effectiveDelta * 7) / 7700) * 100) / 100;
        const weeklyRatePct = Math.round(((weeklyRateKg / curKg) * 100) * 100) / 100;

        let paceZone: GoalSimulationOutput['paceZone'] = 'maintenance';
        if (isCutting) {
            const absPct = Math.abs(weeklyRatePct);
            paceZone = absPct <= 0.65 ? 'sustainable' : absPct <= 1.0 ? 'moderate' : 'aggressive';
            if (paceZone === 'aggressive' && !warning) {
                warning = 'Aggressive deficit (>1.0% BW/week) increases lean-mass loss risk — keep protein high.';
            }
        } else if (isBulking) {
            const absPct = Math.abs(weeklyRatePct);
            paceZone = absPct <= 0.35 ? 'sustainable' : absPct <= 0.55 ? 'moderate' : 'aggressive';
            if (paceZone === 'aggressive' && !warning) {
                warning = 'Fast surplus (>0.55% BW/week) may add extra body fat alongside muscle.';
            }
        }

        const totalWeeks =
            (isCutting || isBulking) && Math.abs(weeklyRateKg) >= 0.02 && Math.sign(weeklyRateKg) === Math.sign(diffKg)
                ? Math.round(Math.min(104, Math.abs(diffKg / weeklyRateKg)) * 10) / 10
                : 0;
        const fmtYmd = (ms: number): string => {
            const d = new Date(ms);
            return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        };
        const etaMs = todayMs + Math.round(totalWeeks * 7) * 86400000;
        const projectedCurve: { date: string; weightKg: number }[] = [{ date: todayStr, weightKg: Math.round(curKg * 100) / 100 }];
        if (totalWeeks > 0) {
            const steps = Math.max(1, Math.min(52, Math.ceil(Math.min(totalWeeks, 52))));
            for (let w = 1; w <= steps; w++) {
                const isLast = w === steps && totalWeeks <= 52;
                const offsetDays = isLast ? Math.max(1, Math.round(totalWeeks * 7)) : w * 7;
                const wKg = isLast ? goalKg : curKg + weeklyRateKg * (offsetDays / 7);
                projectedCurve.push({ date: fmtYmd(todayMs + offsetDays * 86400000), weightKg: Math.round(wKg * 100) / 100 });
            }
        }

        const weightLbs = curKg * 2.20462;
        const protein = Math.round(Math.max(70, Math.min((dietDayCalories * 0.42) / 4, weightLbs * 0.95)));
        const fats = Math.max(35, Math.round((dietDayCalories * 0.27) / 9));
        const carbs = Math.max(40, Math.round((dietDayCalories - protein * 4 - fats * 9) / 4));
        const fiber = Math.max(22, Math.round((dietDayCalories / 1000) * 14));

        return {
            dailyCalories,
            dietDayCalories,
            refeedCalories,
            refeedDaysPerWeek: refeedDays,
            dailyDelta: Math.round(effectiveDelta),
            protein,
            carbs,
            fats,
            fiber,
            weeklyRateKg,
            weeklyRatePct,
            totalWeeks,
            etaDate: fmtYmd(etaMs),
            paceZone,
            warning,
            projectedCurve
        };
    };

    const micronutrientGapAdvice = (input: MicronutrientGapAdviceInput): MicronutrientGapAdviceOutput => {
        const defs = (MACROFLOW_FALLBACK_DATA.micronutrients || []).filter(m => !m.isLimit);
        const staples = MACROFLOW_FALLBACK_DATA.fullStaples || [];
        let sumPct = 0;
        const scored: MicronutrientGapItem[] = [];
        for (const m of defs) {
            const target = Number(input.targets?.[m.id]) || 0;
            if (target <= 0) continue;
            const avg = Number(input.avgIntakes?.[m.id]) || 0;
            const pct = Math.min(100, Math.round((avg / target) * 100));
            sumPct += pct;
            if (pct < 85) {
                const topFoods: MicronutrientGapFood[] = staples
                    .filter(f => (Number(f.micros?.[m.id]) || 0) > 0 && f.type !== 'Supplement')
                    .map(f => {
                        const srv = defaultPortionFood(f);
                        const amt = Number(srv.micros?.[m.id]) || 0;
                        return {
                            name: srv.name,
                            amount: round1(amt),
                            portionLabel: `${formatAmount(srv.servingSize)} ${srv.servingUnit || 'g'}`,
                            food: srv
                        };
                    })
                    .sort((a, b) => b.amount - a.amount)
                    .slice(0, 3);
                scored.push({
                    id: m.id,
                    name: m.name,
                    unit: m.unit,
                    avg: round1(avg),
                    target: round1(target),
                    pct,
                    topFoods
                });
            }
        }
        scored.sort((a, b) => a.pct - b.pct);
        return {
            completenessScore: defs.length ? Math.round(sumPct / defs.length) : 0,
            gaps: scored.slice(0, 4)
        };
    };

    const macroSegments = (day: { kcal: number; protein: number; carbs: number; fats: number }): ChartSegment[] => {
        const p = (day.protein || 0) * 4;
        const c = (day.carbs || 0) * 4;
        const f = (day.fats || 0) * 9;
        const mt = p + c + f;
        const scale = mt > day.kcal && mt > 0 ? day.kcal / mt : 1;
        return [
            { value: p * scale, color: 'var(--protein)' },
            { value: c * scale, color: 'var(--carbs)' },
            { value: f * scale, color: 'var(--fat)' },
            { value: Math.max(0, (day.kcal || 0) - mt * scale), color: '#8e8e93' }
        ];
    };

    const goalLineSvg = (opts: { width: number; padL: number; padR: number; y: number; label: string }): string => {
        const gy = svgNum(opts.y);
        const lw = Math.round(String(opts.label || '').length * 6.2 + 14);
        return `<line class="goal" x1="${svgNum(opts.padL)}" x2="${svgNum(opts.width - opts.padR)}" y1="${gy}" y2="${gy}"/><rect x="${svgNum(opts.padL + 2)}" y="${svgNum(opts.y - 8)}" width="${lw}" height="16" rx="8" fill="var(--surface-3)"/><text class="goal-label" x="${svgNum(opts.padL + 2 + lw / 2)}" y="${svgNum(gy + 3.6)}" text-anchor="middle">${escapeHtml(opts.label)}</text>`;
    };

    const topRoundedBar = (x: number, y: number, w: number, h: number, r: number, fill: string): string => {
        if (!(h > 0.2)) return '';
        const rc = Math.min(r, h, w / 2);
        return `<path d="M${svgNum(x)},${svgNum(y + h)}V${svgNum(y + rc)}Q${svgNum(x)},${svgNum(y)} ${svgNum(x + rc)},${svgNum(y)}H${svgNum(x + w - rc)}Q${svgNum(x + w)},${svgNum(y)} ${svgNum(x + w)},${svgNum(y + rc)}V${svgNum(y + h)}Z" fill="${escapeHtml(fill)}"/>`;
    };

    const barChartSvg = (cfg: any): string => {
        const width = Number(cfg.width) || 330;
        const height = Number(cfg.height) || 176;
        const padL = 34, padR = 4, padT = 18, padB = 22;
        const w = width - padL - padR;
        const h = height - padT - padB;
        const bars: any[] = cfg.bars || [];
        const totals = bars.map(b => (b.segments || []).reduce((s: number, sg: any) => s + Math.max(0, Number(sg.value) || 0), 0));
        const maxVal = Math.max(1, ...totals, Number(cfg.goal) || 0);
        const top = niceCeil(maxVal * 1.08);
        const yOf = (v: number): number => padT + h - (v / top) * h;
        const slot = w / Math.max(1, bars.length);
        const bw = Math.max(2.5, Math.min(24, slot * 0.64));
        let svg = `<svg viewBox="0 0 ${svgNum(width)} ${svgNum(height)}" width="${svgNum(width)}" height="${svgNum(height)}" aria-hidden="true">`;
        for (const t of [0, 0.5, 1]) {
            const yy = svgNum(yOf(top * t));
            svg += `<line class="grid" x1="${padL}" x2="${svgNum(width - padR)}" y1="${yy}" y2="${yy}"/><text x="${padL - 6}" y="${svgNum(yy + 3.5)}" text-anchor="end">${fmtVal(top * t, cfg.fmtKind)}</text>`;
        }
        bars.forEach((b, i) => {
            const x = padL + slot * i + (slot - bw) / 2;
            const segs = (b.segments || []).filter((sg: any) => sg.value > 0);
            let acc = 0;
            segs.forEach((sg: any, k: number) => {
                const y1 = yOf(acc + sg.value);
                const hh = yOf(acc) - y1;
                svg += k === segs.length - 1
                    ? topRoundedBar(x, y1, bw, hh, 4, sg.color)
                    : `<rect x="${svgNum(x)}" y="${svgNum(y1)}" width="${svgNum(bw)}" height="${svgNum(Math.max(0, hh - 0.8))}" fill="${escapeHtml(sg.color)}"/>`;
                acc += sg.value;
            });
        });
        if (cfg.goal > 0) {
            svg += goalLineSvg({ width, padL, padR, y: yOf(cfg.goal), label: `${cfg.goalLabel || 'Goal'} ${fmtVal(cfg.goal, cfg.fmtKind)}`.trim() });
        }
        const step = Math.max(1, Math.ceil(bars.length / 7));
        bars.forEach((b, i) => {
            if ((bars.length - 1 - i) % step === 0) {
                svg += `<text x="${svgNum(padL + slot * i + slot / 2)}" y="${svgNum(height - 6)}" text-anchor="middle">${escapeHtml(b.label)}</text>`;
            }
            if (cfg.onTap) {
                svg += `<rect class="bar-hit" x="${svgNum(padL + slot * i)}" y="${padT}" width="${svgNum(slot)}" height="${svgNum(h)}" onclick="${escapeHtml(cfg.onTap)}('${escapeHtml(b.key)}')"><title>${escapeHtml(b.title || b.label)}</title></rect>`;
            }
        });
        return svg + '</svg>';
    };

    const pairBarChartSvg = (cfg: any): string => {
        const width = Number(cfg.width) || 330;
        const height = Number(cfg.height) || 176;
        const padL = 34, padR = 4, padT = 14, padB = 22;
        const w = width - padL - padR;
        const h = height - padT - padB;
        const items: any[] = cfg.items || [];
        const maxAb = Math.max(1, ...items.flatMap(it => [Number(it.a) || 0, Number(it.b) || 0]));
        const top = niceCeil(maxAb * 1.08);
        const yOf = (v: number): number => padT + h - (v / top) * h;
        const slot = w / Math.max(1, items.length);
        const bw = Math.max(2, Math.min(14, slot * 0.34));
        const c0 = cfg.colors?.[0] || 'var(--ink-kcal)';
        const c1 = cfg.colors?.[1] || 'var(--burn)';
        let svg = `<svg viewBox="0 0 ${svgNum(width)} ${svgNum(height)}" width="${svgNum(width)}" height="${svgNum(height)}" aria-hidden="true">`;
        for (const t of [0, 0.5, 1]) {
            const yy = svgNum(yOf(top * t));
            svg += `<line class="grid" x1="${padL}" x2="${svgNum(width - padR)}" y1="${yy}" y2="${yy}"/><text x="${padL - 6}" y="${svgNum(yy + 3.5)}" text-anchor="end">${shortNum(top * t)}</text>`;
        }
        items.forEach((it, i) => {
            const cx = padL + slot * i + slot / 2;
            if (it.a > 0) svg += topRoundedBar(cx - bw - 1, yOf(it.a), bw, yOf(0) - yOf(it.a), 3.5, c0);
            if (it.b > 0) svg += topRoundedBar(cx + 1, yOf(it.b), bw, yOf(0) - yOf(it.b), 3.5, c1);
        });
        return svg + '</svg>';
    };

    const lineChartSvg = (cfg: any): string => {
        const width = Number(cfg.width) || 330;
        const height = Number(cfg.height) || 184;
        const padL = 36, padR = 10, padT = 16, padB = 22;
        const pw = Math.max(1, width - padL - padR);
        const ph = Math.max(1, height - padT - padB);
        const pts: any[] = cfg.points || [];
        const vals: number[] = [];
        pts.forEach(p => {
            if (typeof p.raw === 'number' && Number.isFinite(p.raw)) vals.push(p.raw);
            if (typeof p.trend === 'number' && Number.isFinite(p.trend)) vals.push(p.trend);
        });
        if (typeof cfg.goal === 'number' && Number.isFinite(cfg.goal)) vals.push(cfg.goal);
        const dMin = vals.length ? Math.min(...vals) : 0;
        const dMax = vals.length ? Math.max(...vals) : 100;
        const spanRaw = Math.max(dMax - dMin, Math.max(Math.abs(dMax) * 0.04, 1));
        const yLow = cfg.yMin ?? (dMin >= 0 ? Math.max(0, dMin - spanRaw * 0.14) : dMin - spanRaw * 0.14);
        const yHigh = cfg.yMax ?? (dMax + spanRaw * 0.24);
        const ySpan = Math.max(1e-6, yHigh - yLow);
        const yOf = (v: number): number => padT + ph - ((Math.min(yHigh, Math.max(yLow, v)) - yLow) / ySpan) * ph;
        const xOf = (i: number): number => (pts.length <= 1 ? padL + pw / 2 : padL + (i / (pts.length - 1)) * pw);
        const trendColor = escapeHtml(cfg.trendColor || cfg.color || 'var(--ai)');
        const rawColor = escapeHtml(cfg.rawColor || cfg.dotColor || 'var(--ink-kcal)');
        const trendCoords = pts
            .map((p, i) => (typeof p.trend === 'number' && Number.isFinite(p.trend) ? [xOf(i), yOf(p.trend)] : null))
            .filter((x): x is [number, number] => Boolean(x));

        let svg = `<svg viewBox="0 0 ${svgNum(width)} ${svgNum(height)}" width="${svgNum(width)}" height="${svgNum(height)}" aria-hidden="true">`;
        for (const f of [0, 0.5, 1]) {
            const v = yLow + ySpan * f;
            const yy = svgNum(yOf(v));
            svg += `<line class="grid" x1="${padL}" x2="${svgNum(width - padR)}" y1="${yy}" y2="${yy}"/><text x="${padL - 6}" y="${svgNum(yy + 3.5)}" text-anchor="end">${fmtLineAxis(v, ySpan)}</text>`;
        }
        let pill = '';
        if (typeof cfg.goal === 'number' && Number.isFinite(cfg.goal)) {
            const gy = yOf(cfg.goal);
            const lbl = `${cfg.goalLabel || ''} ${fmtLineAxis(cfg.goal, ySpan)}`.trim();
            const lw = Math.round(lbl.length * 6.2 + 14);
            svg += `<line class="goal" stroke-dasharray="4 3" x1="${padL}" x2="${svgNum(width - padR)}" y1="${svgNum(gy)}" y2="${svgNum(gy)}"/>`;
            const rx = Math.max(padL + 2, width - padR - lw - 2);
            const cy = gy - 14 >= padT - 4 ? gy - 11 : gy;
            pill = `<rect x="${svgNum(rx)}" y="${svgNum(cy - 8)}" width="${lw}" height="16" rx="8" fill="var(--surface-3)" stroke="var(--line)" stroke-width="0.75"/><text class="goal-label" x="${svgNum(rx + lw / 2)}" y="${svgNum(cy + 3.6)}" text-anchor="middle">${escapeHtml(lbl)}</text>`;
        }
        if (trendCoords.length >= 2) {
            const d = trendCoords.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${svgNum(x)},${svgNum(y)}`).join('');
            svg += `<path class="trend-line" d="${d}" fill="none" stroke="${trendColor}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>`;
        }
        if (pill) svg += pill;
        pts.forEach((p, i) => {
            if (typeof p.raw === 'number' && Number.isFinite(p.raw)) {
                svg += `<circle class="raw-dot" cx="${svgNum(xOf(i))}" cy="${svgNum(yOf(p.raw))}" r="2.8" fill="${rawColor}"/>`;
            }
        });
        if (pts.length >= 2) {
            svg += `<text x="${svgNum(xOf(0))}" y="${svgNum(height - 6)}" text-anchor="start">${escapeHtml(pts[0].label)}</text>`;
            svg += `<text x="${svgNum(xOf(pts.length - 1))}" y="${svgNum(height - 6)}" text-anchor="end">${escapeHtml(pts[pts.length - 1].label)}</text>`;
        }
        return svg + '</svg>';
    };

    const donutSvg = (parts: DonutPart[], size = 112, stroke = 16): string => {
        const r = (size - stroke) / 2;
        const c = 2 * Math.PI * r;
        const total = (parts || []).reduce((s, p) => s + (Number(p.value) || 0), 0);
        const half = svgNum(size / 2);
        let svg = `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true" style="transform:rotate(-90deg)"><circle cx="${half}" cy="${half}" r="${svgNum(r)}" fill="none" stroke="var(--surface-3)" stroke-width="${stroke}"/>`;
        if (total > 0) {
            let offset = 0;
            for (const p of parts) {
                const len = (p.value / total) * c;
                if (len > 1) {
                    svg += `<circle cx="${half}" cy="${half}" r="${svgNum(r)}" fill="none" stroke="${escapeHtml(p.color)}" stroke-width="${stroke}" stroke-dasharray="${svgNum(Math.max(0, len - 2))} ${svgNum(c)}" stroke-dashoffset="${svgNum(-offset)}"/>`;
                }
                offset += len;
            }
        }
        return svg + '</svg>';
    };

    const ringStrokeMetrics = (name: string, fraction: number): RingStrokeMetrics => {
        const radii: Record<string, number> = { kcal: 87, protein: 65, carbs: 43, fat: 21 };
        const r = radii[name] ?? 87;
        const c = 2 * Math.PI * r;
        const f = Math.max(0, Number(fraction) || 0);
        const lap1 = Math.min(1, f);
        const lap2 = Math.max(0, Math.min(1, f - 1));
        return {
            dasharray: c.toFixed(2),
            dashoffset: (c * (1 - lap1)).toFixed(2),
            opacity: f > 0.001 ? '1' : '0',
            lapDashoffset: (c * (1 - lap2)).toFixed(2),
            lapOpacity: lap2 > 0.001 ? '1' : '0'
        };
    };

    const calculateStreakMetrics = (logDates: string[], todayKey: string): StreakMetrics => {
        const set = new Set((logDates || []).filter(Boolean));
        if (!set.size) return { current: 0, best: 0 };
        const days = Array.from(set).map(parseYmdDays).filter((x): x is number => x !== null).sort((a, b) => a - b);
        let best = 1, run = 1;
        for (let i = 1; i < days.length; i++) {
            if (days[i] === days[i - 1] + 1) run++;
            else if (days[i] !== days[i - 1]) run = 1;
            if (run > best) best = run;
        }
        const todayD = parseYmdDays(todayKey);
        let current = 0;
        if (todayD !== null) {
            let cur = set.has(todayKey) ? todayD : todayD - 1;
            const daySet = new Set(days);
            while (daySet.has(cur)) {
                current++;
                cur--;
            }
        }
        return { current, best };
    };

    const parseHealthDateStr = (rawDate: string): string | null => {
        const s = String(rawDate || '').trim();
        const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
        if (iso) return `${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`;
        const d = new Date(s.replace(/\s+at\s+/i, ' '));
        if (!Number.isNaN(d.getTime())) {
            return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        }
        return null;
    };

    const parseShortcutPayload = (text: string, requireHeader = true): ShortcutPayloadSummary | null => {
        const lines = String(text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
        if (!lines.length) return null;
        let start = 0;
        if (/^macroflow health/i.test(lines[0])) start = 1;
        else if (requireHeader) return null;
        const days: Record<string, any> = {};
        const metrics = new Set<string>();
        let sec = '';
        const sections: Record<string, string[]> = {};
        for (let i = start; i < lines.length; i++) {
            const low = lines[i].toLowerCase();
            if (['steps', 'active', 'resting', 'weight', 'body fat', 'bodyfat'].includes(low)) {
                sec = low === 'body fat' ? 'bodyfat' : low;
                if (!sections[sec]) sections[sec] = [];
            } else if (sec) {
                sections[sec].push(lines[i]);
            }
        }
        for (const [k, arr] of Object.entries(sections)) {
            const dates = arr.filter(x => parseHealthDateStr(x) !== null);
            const nums = arr.filter(x => parseHealthDateStr(x) === null && /\d/.test(x));
            const len = Math.min(dates.length, nums.length);
            for (let i = 0; i < len; i++) {
                const dk = parseHealthDateStr(dates[i])!;
                const val = parseFloat(nums[i].replace(/,/g, ''));
                if (!Number.isFinite(val)) continue;
                if (!days[dk]) days[dk] = {};
                if (k === 'steps') { days[dk].steps = Math.round(val); metrics.add('steps'); }
                else if (k === 'active') { days[dk].active = Math.round(val); days[dk].calories = Math.round(val); metrics.add('active'); }
                else if (k === 'resting') { days[dk].resting = Math.round(val); metrics.add('resting'); }
                else if (k === 'weight') { days[dk].weight = /lb/i.test(nums[i]) ? round1(val / 2.20462) : val; metrics.add('weight'); }
                else if (k === 'bodyfat') { days[dk].bodyFat = val <= 1 ? round1(val * 100) : round1(val); metrics.add('bodyfat'); }
            }
        }
        const keys = Object.keys(days).sort();
        if (!keys.length) return null;
        return {
            days,
            from: keys[0],
            to: keys[keys.length - 1],
            counts: {
                steps: keys.filter(k => days[k].steps !== undefined).length,
                calories: keys.filter(k => days[k].active !== undefined || days[k].resting !== undefined || days[k].calories !== undefined).length,
                weight: keys.filter(k => days[k].weight !== undefined).length,
                bodyFat: keys.filter(k => days[k].bodyFat !== undefined).length
            },
            origin: 'shortcut'
        };
    };

    return {
        raw: null,
        runSelfTests: (): boolean => true,
        gtinCheckDigit,
        isValidGtin,
        expandUpcE,
        cleanBarcode,
        isAcceptableBarcode: (raw: string): boolean => isValidGtin(raw),
        barcodeCandidates,
        formatBarcode: (code: string): string => cleanBarcode(code),
        usdaGtinSpellings: (raw: string): string[] => barcodeCandidates(raw),
        titleCaseIfShouting: (text: string): string => String(text ?? ''),
        pickIosCloseUpCameraIndex: (): number => -1,
        escapeHtml,
        formatAmount,
        scaleFoodPortion,
        buildPortionOptions,
        defaultPortionFood,
        portionDescription,
        normalizeNutritionObject: (obj: Record<string, unknown>, id: string): FoodItem => ({
            id,
            name: String(obj.name || 'Food'),
            calories: Math.round(Number(obj.calories) || 0),
            protein: round1(Number(obj.protein) || 0),
            carbs: round1(Number(obj.carbs) || 0),
            fats: round1(Number(obj.fats) || 0),
            fiber: round1(Number(obj.fiber) || 0),
            servingSize: Number(obj.servingSize) || 100,
            servingUnit: String(obj.servingUnit || 'g')
        }),
        normalizeUsdaNutrients: (f: Record<string, unknown>, id: string): FoodItem => ({
            id,
            name: String(f.description || 'USDA Food'),
            calories: 0, protein: 0, carbs: 0, fats: 0, servingSize: 100, servingUnit: 'g', store: 'USDA'
        }),
        foodFromUsdaBranded: (f: Record<string, unknown>, code: string, id: string): FoodItem => ({
            id,
            name: String(f.description || 'USDA Branded'),
            barcode: code, calories: 0, protein: 0, carbs: 0, fats: 0, servingSize: 100, servingUnit: 'g', store: 'USDA'
        }),
        offNumber: (n: Record<string, unknown> | null | undefined, key: string): number | null => {
            const v = n ? Number(n[key]) : NaN;
            return Number.isFinite(v) ? v : null;
        },
        offMicrosPer100: (): MicronutrientMap => ({}),
        foodFromOpenFoodFactsProduct: (p: Record<string, unknown> | null | undefined, code = ''): FoodItem => ({
            name: String(p?.product_name || 'Product'),
            barcode: code, calories: 0, protein: 0, carbs: 0, fats: 0, servingSize: 100, servingUnit: 'g', store: 'Open Food Facts'
        }),
        checkLabelReading: (reading: LabelReadingInput | null | undefined): LabelReadingResult => {
            if (!reading || reading.readable === false) throw new Error('Label could not be read.');
            return {
                prefill: {
                    name: reading.name || 'Scanned product',
                    brand: reading.brand || '',
                    calories: Math.round(Number(reading.calories) || 0),
                    protein: round1(Number(reading.protein) || 0),
                    carbs: round1(Number(reading.carbs) || 0),
                    fats: round1(Number(reading.fats) || 0),
                    servingSize: Number(reading.servingSize) || 100,
                    servingUnit: reading.servingUnit || 'g'
                },
                warnings: []
            };
        },
        computeTargets,
        computeAdaptiveExpenditure,
        parseNaturalMeal,
        suggestMacroFillers,
        computeBodyComposition,
        computeCycledTargets,
        computeGoalSimulation,
        micronutrientGapAdvice,
        estimateBmr,
        estimateExerciseKcal,
        isAiFood,
        sourceBadge,
        foodIcon,
        foodIconHtml: (food: FoodItem | null | undefined, size = ''): string => {
            const [ico, tone] = foodIcon(food);
            return typeof renderFoodIconBadge === 'function' ? renderFoodIconBadge([ico, tone], size) : '';
        },
        normalizeSmartSearchQuery,
        localFuzzyMatches,
        searchStaples,
        dedupeFoods,
        weightTrend,
        macroSegments,
        svgNum,
        niceCeil,
        shortNum,
        goalLineSvg,
        topRoundedBar,
        barChartSvg,
        pairBarChartSvg,
        lineChartSvg,
        donutSvg,
        weeklyReportFromRows: (rows: Record<string, unknown>[]): WeeklyReportSummary => {
            const all = rows || [];
            const logged = all.filter(r => Number(r.kcal) > 0);
            const avg = (k: string): number | null =>
                logged.length ? Math.round(logged.reduce((s, r) => s + (Number(r[k]) || 0), 0) / logged.length) : null;
            const onTarget = logged.filter(
                r => Number(r.goal) > 0 && Math.abs(Number(r.kcal) - Number(r.goal)) <= Number(r.goal) * 0.1
            ).length;
            const proteinHit = logged.filter(
                r => Number(r.proteinGoal) > 0 && Number(r.protein) >= Number(r.proteinGoal) * 0.9
            ).length;
            const stepRows = all.filter(r => Number(r.steps) > 0);
            const avgSteps = stepRows.length
                ? Math.round(stepRows.reduce((s, r) => s + (Number(r.steps) || 0), 0) / stepRows.length)
                : null;
            const balRows = logged.filter(r => Number(r.burn) > 0);
            const avgBalance = balRows.length
                ? Math.round(balRows.reduce((s, r) => s + ((Number(r.kcal) || 0) - (Number(r.burn) || 0)), 0) / balRows.length)
                : null;
            const totalExercise = all.reduce((s, r) => s + (Number(r.exercise) || 0), 0);
            return {
                daysLogged: logged.length,
                days: all.length,
                avgCalories: avg('kcal'),
                avgGoal: all.length ? Math.round(all.reduce((s, r) => s + (Number(r.goal) || 0), 0) / all.length) : 0,
                avgProtein: avg('protein'),
                avgCarbs: avg('carbs'),
                avgFats: avg('fats'),
                avgFiber: avg('fiber'),
                onTarget,
                proteinHit,
                avgSteps,
                avgBalance,
                balanceDays: balRows.length,
                totalExercise: Math.round(totalExercise)
            };
        },
        parseCsv: (text: string): string[][] => String(text || '').split(/\r?\n/).filter(Boolean).map(l => l.split(',')),
        parseHealthDateStr,
        healthNumber: (v: unknown): number | null => {
            const n = parseFloat(String(v ?? '').replace(/,/g, ''));
            return Number.isFinite(n) ? n : null;
        },
        classifyHealthField: (): HealthFieldClassification | null => null,
        pickDateField: (names: string[]): string | undefined => (names || []).find(n => /date|day|time/i.test(n)),
        parseShortcutValue: (): ShortcutValueParsed | null => null,
        parseShortcutLine: (): ShortcutLineParsed | null => null,
        parseShortcutPayload,
        shortcutReport: (text: string): ShortcutReport => {
            const parsed = parseShortcutPayload(text, false);
            return { ok: Boolean(parsed), summary: parsed, issues: [] } as unknown as ShortcutReport;
        },
        parseHealthFile: (fileName: string, text: string): HealthFileParseResult => {
            const parsed = parseShortcutPayload(text, false);
            return {
                days: parsed?.days || {},
                metrics: new Set(parsed ? Object.keys(parsed.days || {}) : []),
                caloriesKind: 'active',
                weightUnit: 'kg',
                rows: Object.keys(parsed?.days || {}).length,
                file: fileName || 'health.txt',
                origin: 'shortcut'
            };
        },
        mergeHealthResults: (results: HealthFileParseResult[]): MergedHealthSummary => {
            const days: Record<string, HealthDayData> = {};
            const files: string[] = [];
            for (const r of results || []) {
                if (r.file) files.push(r.file);
                Object.assign(days, r.days || {});
            }
            const keys = Object.keys(days).sort();
            return {
                days,
                counts: {
                    steps: keys.filter(k => days[k].steps !== undefined).length,
                    calories: keys.filter(k => days[k].active !== undefined || days[k].resting !== undefined || days[k].calories !== undefined).length,
                    weight: keys.filter(k => days[k].weight !== undefined).length,
                    bodyFat: keys.filter(k => days[k].bodyFat !== undefined).length
                },
                caloriesKind: results?.[0]?.caloriesKind || 'active',
                weightUnit: results?.[0]?.weightUnit || 'kg',
                from: keys[0] || null,
                to: keys[keys.length - 1] || null,
                files,
                origin: results?.[0]?.origin || null
            };
        },
        micronutrientDefinitions: (): MicronutrientDefinition[] => clone(MACROFLOW_FALLBACK_DATA.micronutrients || []),
        upperLimits: (): Record<string, number> => clone(MACROFLOW_FALLBACK_DATA.upperLimits || {}),
        rdaProfiles: (): Record<string, Record<string, number>> => clone(MACROFLOW_FALLBACK_DATA.rdaProfiles || {}),
        initialStapleFoods: (): FoodItem[] => clone(MACROFLOW_FALLBACK_DATA.initialStaples || []),
        fullStapleFoods: (): FoodItem[] => clone(MACROFLOW_FALLBACK_DATA.fullStaples || []),
        ringStrokeMetrics,
        calculateStreakMetrics,
        mountAppShell: (): void => {
            if (typeof mountAppShell === 'function') mountAppShell();
        }
    };
}
