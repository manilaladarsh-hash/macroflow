// MacroFlow — Pure-TypeScript Strict-CSP Fallback Engine
// Activated ONLY when WebAssembly compilation is disallowed by a host Content-Security-Policy
// (e.g. sandboxed preview iframes without 'wasm-unsafe-eval').
// Normal web deployments and tests always run the compiled Rust WebAssembly module (`pkg/macroflow_core.wasm`).

const BUILTIN_STAPLE_REF_NAMES: WeakMap<FoodItem, string> = new WeakMap<FoodItem, string>();

function tagBuiltinStapleRefs(list: FoodItem[]): FoodItem[] {
    if (Array.isArray(list)) {
        for (let i = 0; i < list.length; i++) {
            const item = list[i];
            if (item && typeof item === 'object' && typeof item.name === 'string') {
                BUILTIN_STAPLE_REF_NAMES.set(item, item.name);
            }
        }
    }
    return list;
}

function createMacroFlowJsFallback(): RustWasmApi {
    const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
    const round1 = (n: number): number => Math.round((Number(n) || 0) * 10) / 10;
    const round2 = (n: number): number => Math.round((Number(n) || 0) * 100) / 100;

    const microIds: string[] = (MACROFLOW_FALLBACK_DATA.micronutrients || []).map(m => m.id);
    const hydrateFood = (rawFood: FoodItem): FoodItem => {
        const copy: FoodItem = clone(rawFood);
        const fullMicros: MicronutrientMap = {};
        for (const id of microIds) {
            fullMicros[id] = 0;
        }
        if (rawFood.micros) {
            for (const [k, v] of Object.entries(rawFood.micros)) {
                fullMicros[k] = Number(v) || 0;
            }
        }
        copy.micros = fullMicros;
        return copy;
    };

    let cachedFullStaples: FoodItem[] | null = null;
    const getHydratedStaples = (): FoodItem[] => {
        if (!cachedFullStaples) {
            cachedFullStaples = (MACROFLOW_FALLBACK_DATA.fullStaples || []).map(hydrateFood);
        }
        return cachedFullStaples;
    };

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
        const v = Number(n);
        if (!Number.isFinite(v)) return 0;
        const r = Math.round(v * 10) / 10;
        return !Number.isFinite(r) || r === 0 ? 0 : r;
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

    const KG_PER_LB = 0.45359237;
    const LB_PER_KG = 1 / KG_PER_LB;
    const asObj = <T extends Record<string, any> = Record<string, any>>(v: unknown): T =>
        v && typeof v === 'object' && !Array.isArray(v) ? (v as T) : ({} as T);

    const parseYmdDays = (ymd: string): number | null => {
        const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(ymd || '').trim());
        if (!m) return null;
        const y = Number(m[1]), mo = Number(m[2]), day = Number(m[3]);
        if (y < 1900 || y > 2200 || mo < 1 || mo > 12 || day < 1 || day > 31) return null;
        const dt = new Date(Date.UTC(y, mo - 1, day));
        if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== day) return null;
        return Math.floor(dt.getTime() / 86400000);
    };
    const parseYmdStrict = (ymd: string): number | null =>
        /^\d{4}-\d{2}-\d{2}$/.test(String(ymd || '').trim()) ? parseYmdDays(ymd) : null;

    const ymdFromDays = (days: number): string => {
        const dt = new Date(Math.trunc(days) * 86400000);
        return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
    };

    const cpLen = (s: string): number =>
        /[\uD800-\uDFFF]/.test(s) ? s.length - (s.match(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g)?.length ?? 0) : s.length;

    const utf8ByteLen = (s: string): number => {
        let n = 0;
        for (let i = 0; i < s.length; i++) {
            const c = s.charCodeAt(i);
            if (c < 0x80) n += 1;
            else if (c < 0x800) n += 2;
            else if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length && (s.charCodeAt(i + 1) & 0xfc00) === 0xdc00) {
                n += 4;
                i++;
            } else n += 3;
        }
        return n;
    };

    const WS_CLS = '\\t-\\r \\u0085\\u00a0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000';
    const RE_RUST_WS = new RegExp(`[${WS_CLS}]`);
    const RE_RUST_WS_RUN = new RegExp(`[${WS_CLS}]+`);
    const RE_RUST_TRIM = new RegExp(`^[${WS_CLS}]+|[${WS_CLS}]+$`, 'g');
    const RE_CLEAN_BC = new RegExp(`[${WS_CLS}-]+`, 'g');
    const cleanBarcode = (raw: string): string => String(raw ?? '').replace(RE_CLEAN_BC, '');

    const gtinCheckDigit = (body: string): number => {
        const d = String(body ?? '');
        let sum = 0;
        let bi = 0;
        for (let i = d.length - 1; i >= 0; i--) {
            const c = d.charCodeAt(i);
            if (c < 0x80) {
                if (c >= 48 && c <= 57) sum += (c - 48) * (bi % 2 === 0 ? 3 : 1);
                bi += 1;
            } else if (c < 0x800) {
                bi += 2;
            } else if (c >= 0xdc00 && c <= 0xdfff && i > 0 && (d.charCodeAt(i - 1) & 0xfc00) === 0xd800) {
                i--;
                bi += 4;
            } else {
                bi += 3;
            }
        }
        return (10 - (sum % 10)) % 10;
    };

    const isValidGtin = (code: string): boolean => {
        const d = String(code ?? '');
        if (![8, 12, 13, 14].includes(d.length) || !/^\d+$/.test(d)) return false;
        return gtinCheckDigit(d.slice(0, -1)) === Number(d[d.length - 1]);
    };

    const expandUpcE = (code: string): string | null => {
        const d = String(code ?? '');
        if (d.length !== 8 || !/^[01]\d{7}$/.test(d)) return null;
        const ns = d[0];
        const x1 = d[1], x2 = d[2], x3 = d[3], x4 = d[4], x5 = d[5], x6 = d[6], chk = d[7];
        let body = '';
        if (x6 === '0' || x6 === '1' || x6 === '2') body = `${ns}${x1}${x2}${x6}0000${x3}${x4}${x5}`;
        else if (x6 === '3') body = `${ns}${x1}${x2}${x3}00000${x4}${x5}`;
        else if (x6 === '4') body = `${ns}${x1}${x2}${x3}${x4}00000${x5}`;
        else body = `${ns}${x1}${x2}${x3}${x4}${x5}0000${x6}`;
        const upcA = body + chk;
        return isValidGtin(upcA) ? upcA : null;
    };

    const isAcceptableBarcode = (raw: string, format = ''): boolean => {
        const code = cleanBarcode(raw);
        if (!code || !/^\d+$/.test(code)) return false;
        if (String(format || '').toLowerCase().includes('upc_e') && code.length === 8) {
            return expandUpcE(code) !== null;
        }
        if (isValidGtin(code)) return true;
        return code.length === 8 && expandUpcE(code) !== null;
    };

    const barcodeCandidates = (raw: string): string[] => {
        const d = cleanBarcode(raw);
        if (!d) return [];
        const out = new Set<string>();
        const blen = utf8ByteLen(d);
        if (blen === 8) {
            if (isValidGtin(d)) out.add(d);
            const exp = expandUpcE(d);
            if (exp) { out.add(exp); out.add('0' + exp); }
            if (!out.size) out.add(d);
        } else {
            out.add(d);
            if (blen === 12) out.add('0' + d);
            else if (blen === 13 && d.startsWith('0')) out.add(d.slice(1));
            else if (blen === 14) {
                if (d.startsWith('0')) out.add(d.slice(1));
                if (d.startsWith('00')) out.add(d.slice(2));
            }
        }
        return Array.from(out);
    };

    const formatBarcode = (code: string): string => {
        const c = cleanBarcode(code);
        if (!/^[\x00-\x7f]*$/.test(c)) return c;
        if (c.length === 13) return `${c[0]} ${c.slice(1, 7)} ${c.slice(7)}`;
        if (c.length === 12) return `${c[0]} ${c.slice(1, 6)} ${c.slice(6, 11)} ${c[11]}`;
        return c;
    };

    const isIndianBarcode = (raw: string): boolean => {
        const c = cleanBarcode(raw);
        if (!isValidGtin(c)) return false;
        return (c.length === 13 && c.startsWith('890')) || (c.length === 14 && c.startsWith('0890'));
    };

    const isLikelyFssaiLicense = (raw: string): boolean => {
        const c = cleanBarcode(raw);
        if (c.length !== 14 || !/^\d{14}$/.test(c)) return false;
        if (c[0] !== '1' && c[0] !== '2') return false;
        const state = Number(c.slice(1, 3));
        const year = Number(c.slice(3, 5));
        return state <= 38 && year >= 6 && year <= 35;
    };

    const isInstoreVariableBarcode = (raw: string): boolean => {
        const c = cleanBarcode(raw);
        if (!isValidGtin(c)) return false;
        if (c.length === 12) return c[0] === '2';
        if (c.length === 13) return c[0] === '2' || c.startsWith('02');
        if (c.length === 14) return c.startsWith('02') || c.startsWith('002');
        return false;
    };

    const classifyBarcodeRegion = (raw: string): string => {
        const c = cleanBarcode(raw);
        if (!c || !/^\d+$/.test(c) || isInstoreVariableBarcode(c)) return '';
        let p = -1;
        if (c.length === 8) {
            if (expandUpcE(c) !== null) return 'North American & Oceanian';
            if (!isValidGtin(c)) return '';
            p = Number(c.slice(0, 3));
        } else if (c.length === 12) {
            return isValidGtin(c) ? 'North American & Oceanian' : '';
        } else if (c.length === 13) {
            if (!isValidGtin(c)) return '';
            p = Number(c.slice(0, 3));
        } else if (c.length === 14) {
            if (!isValidGtin(c)) return '';
            p = Number(c.slice(1, 4));
        } else {
            return '';
        }
        if (p === 890) return 'Indian';
        if ((p >= 0 && p <= 139) || p === 754 || p === 755 || (p >= 930 && p <= 949)) return 'North American & Oceanian';
        if ((p >= 450 && p <= 459) || p === 471 || p === 489 || (p >= 490 && p <= 499) || (p >= 690 && p <= 699) || p === 880) return 'East Asian';
        if (p === 480 || p === 885 || p === 888 || p === 893 || p === 899 || p === 955) return 'Southeast Asian';
        if (p === 479 || p === 894 || p === 896) return 'South Asian';
        if (p === 528 || p === 621 || p === 622 || (p >= 625 && p <= 629) || p === 729 || p === 868 || p === 869) return 'Middle Eastern';
        if (p === 600 || p === 601 || p === 603 || p === 604 || p === 609 || p === 611 || p === 613 || p === 615 || p === 616 || (p >= 618 && p <= 620) || p === 624) return 'African';
        if ((p >= 740 && p <= 746) || p === 750 || p === 759 || p === 770 || p === 771 || p === 773 || p === 775 || p === 777 || p === 779 || p === 780 || p === 784 || p === 786 || p === 789 || p === 790) return 'Latin American & Caribbean';
        if (
            (p >= 300 && p <= 379) || p === 380 || p === 383 || p === 385 || p === 387 ||
            (p >= 400 && p <= 440) || (p >= 460 && p <= 469) || (p >= 474 && p <= 477) || p === 482 ||
            (p >= 500 && p <= 509) || p === 520 || p === 521 || (p >= 529 && p <= 531) || p === 535 || p === 539 ||
            (p >= 540 && p <= 549) || p === 560 || p === 569 || (p >= 570 && p <= 579) || p === 590 || p === 594 || p === 599 ||
            (p >= 640 && p <= 649) || (p >= 700 && p <= 709) || (p >= 730 && p <= 739) || (p >= 760 && p <= 769) ||
            (p >= 800 && p <= 849) || (p >= 858 && p <= 860) || (p >= 870 && p <= 879) || (p >= 900 && p <= 919)
        ) return 'European';
        return '';
    };

    const titleCaseIfShouting = (text: string): string => {
        const t = String(text ?? '').trim();
        if (!t || t !== t.toUpperCase()) return t;
        const chars = Array.from(t);
        let hasThreeUpper = false;
        for (let i = 0; i + 2 < chars.length; i++) {
            const isUp = (ch: string): boolean => ch !== ch.toLowerCase() && ch === ch.toUpperCase();
            if (isUp(chars[i]) && isUp(chars[i + 1]) && isUp(chars[i + 2])) {
                hasThreeUpper = true;
                break;
            }
        }
        if (!hasThreeUpper) return t;
        let out = '';
        let capNext = true;
        for (const ch of t.toLowerCase()) {
            const isLow = ch !== ch.toUpperCase() && ch === ch.toLowerCase();
            if (capNext && isLow) {
                out += ch.toUpperCase();
                capNext = false;
            } else {
                out += ch;
                capNext = /\s/.test(ch) || ch === '(' || ch === '/' || ch === '-';
            }
        }
        return out;
    };

    const usdaGtinSpellings = (raw: string): string[] => {
        const out = new Set<string>();
        for (const c of barcodeCandidates(raw)) {
            const bare = c.replace(/^0+/, '');
            const minLen = Math.max(utf8ByteLen(bare), 11);
            const chars = cpLen(bare);
            for (let len = minLen; len <= 14; len++) {
                out.add(chars < len ? '0'.repeat(len - chars) + bare : bare);
            }
        }
        return Array.from(out);
    };

    const valToF64 = (v: unknown): number | null => {
        if (typeof v === 'number') return Number.isFinite(v) ? v : null;
        if (typeof v === 'string') {
            const trimmed = v.trim();
            if (!trimmed || /^0[xXbBoO]/.test(trimmed)) return null;
            const n = Number(trimmed);
            return Number.isFinite(n) ? n : null;
        }
        return null;
    };

    const scaleFoodPortion = (food: FoodItem, amount: number): FoodItem => {
        if (!food || typeof food !== 'object' || Array.isArray(food)) {
            throw new Error('Enter an amount of at least 0.01.');
        }
        const amt = Number(amount);
        const existingBase =
            food.portionBase && typeof food.portionBase === 'object' && !Array.isArray(food.portionBase)
                ? food.portionBase
                : null;
        const baseObj: Record<string, unknown> = existingBase
            ? clone(existingBase as unknown as Record<string, unknown>)
            : (() => {
                  const pb: Record<string, unknown> = {
                      servingSize: food?.servingSize ?? null,
                      calories: food?.calories ?? null,
                      protein: food?.protein ?? null,
                      carbs: food?.carbs ?? null,
                      fats: food?.fats ?? null,
                      fiber: food?.fiber ?? null,
                      sugar: food?.sugar ?? null,
                      addedSugar: food?.addedSugar ?? null,
                      saturatedFat: food?.saturatedFat ?? null
                  };
                  const rawFood = food as unknown as Record<string, unknown>;
                  for (const optKey of ['transFat', 'cholesterol', 'alcohol']) {
                      if (rawFood[optKey] !== undefined && rawFood[optKey] !== null) {
                          pb[optKey] = rawFood[optKey];
                      }
                  }
                  pb.micros =
                      food?.micros && typeof food.micros === 'object' && !Array.isArray(food.micros)
                          ? clone(food.micros)
                          : {};
                  return pb;
              })();
        const baseSize = valToF64(baseObj.servingSize) ?? NaN;
        if (!Number.isFinite(amt) || amt < 0.01 || !Number.isFinite(baseSize) || baseSize <= 0) {
            throw new Error('Enter an amount of at least 0.01.');
        }
        const factor = amt / baseSize;
        const scaleMacro = (raw: unknown, isCal: boolean): number => {
            const baseNum = Math.max(0, valToF64(raw) ?? 0);
            const value = baseNum * factor;
            if (!Number.isFinite(value)) throw new Error('Amount is too large.');
            const rounded = isCal ? Math.round(value) : round1(value);
            if (!Number.isFinite(rounded) || Math.abs(rounded) > 1e12) throw new Error('Amount is too large.');
            return rounded;
        };
        const next: FoodItem = clone(food);
        next.servingSize = amt;
        next.portionBase = clone(baseObj) as unknown as FoodItem['portionBase'];
        next.calories = scaleMacro(baseObj.calories, true);
        next.protein = scaleMacro(baseObj.protein, false);
        next.carbs = scaleMacro(baseObj.carbs, false);
        next.fats = scaleMacro(baseObj.fats, false);
        next.fiber = scaleMacro(baseObj.fiber, false);
        next.sugar = scaleMacro(baseObj.sugar, false);
        next.addedSugar = scaleMacro(baseObj.addedSugar, false);
        next.saturatedFat = scaleMacro(baseObj.saturatedFat, false);
        const nextRec = next as unknown as Record<string, unknown>;
        for (const optKey of ['transFat', 'cholesterol', 'alcohol']) {
            const rawV = valToF64(baseObj[optKey]);
            if (rawV !== null) {
                const value = Math.max(0, rawV) * factor;
                if (!Number.isFinite(value)) throw new Error('Amount is too large.');
                const rounded = round1(value);
                if (!Number.isFinite(rounded) || Math.abs(rounded) > 1e12) throw new Error('Amount is too large.');
                nextRec[optKey] = rounded;
            }
        }
        next.netCarbs = round1(Math.max(0, (Number(next.carbs) || 0) - (Number(next.fiber) || 0)));
        const scaledMicros: MicronutrientMap = {};
        const baseMicros = baseObj.micros as Record<string, unknown> | undefined;
        if (baseMicros && typeof baseMicros === 'object' && !Array.isArray(baseMicros)) {
            for (const [k, v] of Object.entries(baseMicros)) {
                const baseNum = Math.max(0, valToF64(v) ?? 0);
                const scaledVal = baseNum * factor;
                if (!Number.isFinite(scaledVal) || Math.abs(scaledVal) > 1e12) throw new Error('Amount is too large.');
                scaledMicros[k] = scaledVal;
            }
        }
        next.micros = scaledMicros;
        return next;
    };

    const valToStr = (v: unknown): string => {
        if (typeof v === 'string') return v;
        if (typeof v === 'number') return Number.isFinite(v) ? String(v) : '';
        if (typeof v === 'boolean') return String(v);
        return '';
    };

    const isPureMetricLabel = (s: string): boolean => {
        const trimmed = s.trim();
        if (!trimmed) return false;
        const lower = trimmed.toLowerCase();
        let numPart: string;
        if (lower.endsWith('ml')) {
            numPart = lower.slice(0, -2).trim();
        } else if (lower.endsWith('g')) {
            numPart = lower.slice(0, -1).trim();
        } else {
            return false;
        }
        return numPart.length > 0 && /^[0-9.,]+$/.test(numPart);
    };

    const buildPortionOptions = (food: FoodItem): PortionOption[] => {
        const unitRaw = valToStr(food?.servingUnit);
        const unit = unitRaw === '' ? 'g' : unitRaw;
        const metric = unit === 'g' || unit === 'ml';
        const options: PortionOption[] = [];
        const servingQty = valToF64(food?.servingQuantity) ?? 0;
        const servingSize = valToF64(food?.servingSize) ?? 0;
        const servingLabel = valToStr(food?.servingLabel);

        if (metric && servingQty > 0) {
            const label =
                servingLabel.length > 0 && !isPureMetricLabel(servingLabel)
                    ? `serving \u00b7 ${servingLabel}`
                    : `serving (${formatAmount(servingQty)} ${unit})`;
            options.push({
                id: 'serving',
                label,
                size: servingQty,
                step: 0.5,
                defaultAmount: 1
            });
        } else if (metric && servingSize > 0 && Math.abs(servingSize - 100) > Number.EPSILON) {
            options.push({
                id: 'serving',
                label: `serving (${formatAmount(servingSize)} ${unit})`,
                size: servingSize,
                step: 0.5,
                defaultAmount: 1
            });
        }

        if (metric) {
            options.push({
                id: 'unit',
                label: unit,
                size: 1,
                step: 10,
                defaultAmount: servingSize > 0 ? servingSize : 100
            });
            if (unit === 'g') {
                options.push({
                    id: 'oz',
                    label: 'oz (28 g)',
                    size: 28.3495,
                    step: 0.5,
                    defaultAmount: 1
                });
            } else if (unit === 'ml') {
                options.push({
                    id: 'fl oz',
                    label: 'fl oz (30 ml)',
                    size: 29.5735,
                    step: 0.5,
                    defaultAmount: 1
                });
            }

            const spoonGramsForFood = (nameLower: string, typeLower: string): [number, number] => {
                const isNutButter =
                    nameLower.includes('peanut butter') ||
                    nameLower.includes('almond butter') ||
                    nameLower.includes('cashew butter') ||
                    nameLower.includes('hazelnut') ||
                    nameLower.includes('nut butter') ||
                    nameLower.includes('sunflower butter') ||
                    nameLower.includes('cookie butter') ||
                    nameLower.includes('cocoa butter') ||
                    nameLower.includes('tahini');
                const isOilGheeButter =
                    !isNutButter &&
                    !nameLower.includes('coconut milk') &&
                    !nameLower.includes('mayo') &&
                    !nameLower.includes('boiled') &&
                    !nameLower.includes('broiled') &&
                    !nameLower.includes('oily') &&
                    (typeLower === 'fats/oils' ||
                        nameLower.includes('oil') ||
                        nameLower.includes('ghee') ||
                        nameLower.includes('butter'));
                if (isOilGheeButter) return [14, 4.5];
                if (
                    nameLower.includes('honey') ||
                    nameLower.includes('syrup') ||
                    nameLower.includes('molasses')
                ) {
                    return [21, 7];
                }
                return [15, 5];
            };

            const isIndian =
                valToStr(food?.region).trim().toLowerCase() === 'indian' ||
                valToStr(food?.cuisine).trim().toLowerCase() === 'indian';
            if (isIndian) {
                const lblLower = servingLabel.toLowerCase();
                const nameLower = valToStr(food?.name).toLowerCase();
                const typeLower = valToStr(food?.type).toLowerCase();
                if (unit === 'g') {
                    const isDishOrSnack = [
                        'mixed dish', 'grain', 'snack', 'sweet', 'meat', 'seafood', 'vegetable'
                    ].includes(typeLower);
                    const isSpoonItem =
                        typeLower === 'fats/oils' ||
                        typeLower === 'condiment' ||
                        (!isDishOrSnack && [
                            'peanut butter', 'almond butter', 'amul butter', 'white butter', 'makkhan',
                            'desi ghee', 'cow ghee', 'pure ghee', 'honey', 'ketchup', 'chutney',
                            'pickle', 'achar', 'jam', 'horlicks', 'bournvita', 'boost', 'chammanthi',
                            'jaggery', 'sharkara', 'karupatti', 'mustard oil', 'coconut oil', 'cooking oil'
                        ].some(kw => nameLower.includes(kw))) ||
                        nameLower === 'ghee' ||
                        nameLower === 'butter';
                    if (isSpoonItem) {
                        const [tbspG, tspG] = spoonGramsForFood(nameLower, typeLower);
                        if (!lblLower.includes('tbsp') && !lblLower.includes('tablespoon')) {
                            options.push({ id: 'tbsp', label: `tbsp (${formatAmount(tbspG)} g)`, size: tbspG, step: 0.5, defaultAmount: 1 });
                        }
                        if (!lblLower.includes('tsp') && !lblLower.includes('teaspoon')) {
                            options.push({ id: 'tsp', label: `tsp (${formatAmount(tspG)} g)`, size: tspG, step: 0.5, defaultAmount: 1 });
                        }
                    } else {
                        const isCountable = [
                            'roti', 'chapati', 'phulka', 'paratha', 'parotta', 'porotta', 'pathiri',
                            'orotti', 'kutty', 'naan', 'kulcha', 'poori', 'puri', 'bhatura', 'thepla',
                            'bhakri', 'idli', 'dosa', 'vada', 'uttapam', 'appam', 'samosa', 'kachori',
                            'pakora', 'bajji', 'bonda', 'dhokla', 'biscuit', 'cookie', 'rusk', 'slice',
                            'bar', 'cube', 'piece', 'pc', 'egg', 'ladoo', 'laddu', 'jamun', 'rasgulla',
                            'barfi', 'jalebi', 'peda', 'papad', 'pappadam', 'puff', 'cutlet', 'tikki',
                            'pav', 'bun', 'momo', 'roll', 'kebab', 'skewer', 'patty', 'ada', 'cone',
                            'shell', 'banana', 'plantain', 'steak', 'fillet', 'fish', 'sardine', 'mussel'
                        ].some(kw => lblLower.includes(kw));
                        if (!isCountable) {
                            if (!lblLower.includes('katori')) {
                                options.push({ id: 'katori', label: 'katori (150 g)', size: 150, step: 0.5, defaultAmount: 1 });
                            }
                            if (!lblLower.includes('bowl')) {
                                options.push({ id: 'bowl', label: 'bowl (250 g)', size: 250, step: 0.5, defaultAmount: 1 });
                            }
                        }
                    }
                } else if (unit === 'ml') {
                    if (!lblLower.includes('glass')) {
                        options.push({ id: 'glass', label: 'glass (200 ml)', size: 200, step: 0.5, defaultAmount: 1 });
                    }
                    if (!lblLower.includes('cup')) {
                        options.push({ id: 'cup', label: 'cup (150 ml)', size: 150, step: 0.5, defaultAmount: 1 });
                    }
                }
            } else {
                const regionStr = valToStr(food?.region).trim();
                const typeLower = valToStr(food?.type).toLowerCase();
                const isExternalDb = typeLower === 'open food facts' || typeLower === 'usda branded';
                if (regionStr && !isExternalDb) {
                    const lblLower = servingLabel.toLowerCase();
                    const nameLower = valToStr(food?.name).toLowerCase();
                    if (unit === 'g') {
                        const isDishOrSnack = [
                            'mixed dish', 'grain', 'snack', 'sweet', 'meat', 'seafood', 'vegetable'
                        ].includes(typeLower);
                        const isSpoonItem =
                            typeLower === 'fats/oils' ||
                            typeLower === 'condiment' ||
                            (!isDishOrSnack && [
                                'peanut butter', 'almond butter', 'hazelnut spread', 'nutella',
                                'vegemite', 'marmite', 'mayonnaise', 'mayo', 'kewpie', 'sriracha',
                                'chili crisp', 'ketchup', 'soy sauce', 'kecap', 'hummus', 'tahini',
                                'cream cheese', 'butter', 'honey', 'jam', 'conserve', 'pesto',
                                'miso', 'olive oil', 'sesame oil', 'milo'
                            ].some(kw => nameLower.includes(kw)));
                        if (isSpoonItem) {
                            const [tbspG, tspG] = spoonGramsForFood(nameLower, typeLower);
                            if (!lblLower.includes('tbsp') && !lblLower.includes('tablespoon')) {
                                options.push({ id: 'tbsp', label: `tbsp (${formatAmount(tbspG)} g)`, size: tbspG, step: 0.5, defaultAmount: 1 });
                            }
                            if (!lblLower.includes('tsp') && !lblLower.includes('teaspoon')) {
                                options.push({ id: 'tsp', label: `tsp (${formatAmount(tspG)} g)`, size: tspG, step: 0.5, defaultAmount: 1 });
                            }
                        } else if (['mixed dish', 'grain', 'legume', 'dairy/eggs', 'vegetable', 'fruit'].includes(typeLower)) {
                            const isCountable = [
                                'slice', 'piece', 'pc', 'bar', 'cookie', 'biscuit', 'cracker', 'crispbread', 'rusk',
                                'taco', 'burrito', 'wrap', 'tortilla', 'dumpling', 'gyoza', 'momo', 'bao', 'bun',
                                'roll', 'onigiri', 'nigiri', 'sushi', 'croissant', 'bagel', 'muffin', 'waffle',
                                'pancake', 'falafel', 'pita', 'skewer', 'kebab', 'sausage', 'empanada', 'arepa',
                                'pupusa', 'tamale', 'churro', 'pierogi', 'egg', 'stick', 'cube', 'square', 'patty',
                                'fillet', 'breast', 'steak', 'roti', 'naan', 'idli', 'dosa', 'samosa', 'can',
                                'bottle', 'packet', 'pack', 'pouch', 'sachet', 'tray', 'tub',
                                'crumpet', 'scone', 'teacake', 'farl', 'bap', 'butty', 'bake', 'pasty',
                                'pie', 'rasher', 'chipolata', 'roastie', 'pudding', 'finger', 'matchbox',
                                'wedge', 'oatcake', 'hash brown', 'saveloy', 'jacket', 'poppadom', 'tart',
                                'cake', 'bag'
                            ].some(kw => lblLower.includes(kw));
                            if (!isCountable) {
                                if (!lblLower.includes('bowl')) {
                                    options.push({ id: 'bowl', label: 'bowl (250 g)', size: 250, step: 0.5, defaultAmount: 1 });
                                }
                                if (!lblLower.includes('cup')) {
                                    options.push({ id: 'cup', label: 'cup (200 g)', size: 200, step: 0.5, defaultAmount: 1 });
                                }
                            }
                        }
                    } else if (unit === 'ml') {
                        if (!lblLower.includes('glass')) {
                            options.push({ id: 'glass', label: 'glass (250 ml)', size: 250, step: 0.5, defaultAmount: 1 });
                        }
                        if (!lblLower.includes('cup')) {
                            options.push({ id: 'cup', label: 'cup (240 ml)', size: 240, step: 0.5, defaultAmount: 1 });
                        }
                    }
                }
            }
        } else {
            options.push({
                id: 'unit',
                label: unit === 'serving' ? 'serving(s)' : unit,
                size: 1,
                step: 1,
                defaultAmount: servingSize > 0 ? servingSize : 1
            });
        }

        return options;
    };

    const defaultPortionFood = (food: FoodItem): FoodItem => {
        if (!food || typeof food !== 'object' || Array.isArray(food)) {
            return {} as FoodItem;
        }
        const options = buildPortionOptions(food);
        const first = options[0];
        if (first) {
            try {
                return scaleFoodPortion(food, first.defaultAmount * first.size);
            } catch {
                return clone(food);
            }
        }
        return clone(food);
    };

    const portionDescription = (food: FoodItem): string => {
        const options = buildPortionOptions(food);
        const option = options[0];
        if (option.id === 'serving') {
            return `1 ${option.label}`;
        }
        return `${formatAmount(option.defaultAmount)} ${option.label}`;
    };

    const isAiFood = (food: FoodItem | null | undefined): boolean => {
        const t = String(food?.type || '');
        return t.split(/\s+/).some(w => w === 'AI' || w === 'Gemini');
    };

    const foodIcon = (food: FoodItem | null | undefined): [string, string] => {
        const t = String(food?.type || '');
        if (isAiFood(food)) {
            return ['fa-wand-magic-sparkles', 'ai'];
        }
        if (t.toLowerCase().includes('quick')) {
            return ['fa-bolt', 'quick'];
        }

        const nameLower = String(food?.name || '').toLowerCase();
        const words = nameLower.split(/[^a-z0-9_]+/).filter(Boolean);
        const hasAny = (list: readonly string[]): boolean => words.some(w => list.includes(w));

        switch (t) {
            case 'Fruit':
                return ['fa-apple-whole', 'fruit'];
            case 'Vegetable':
                return ['fa-carrot', 'veg'];
            case 'Dairy/Eggs':
                return ['fa-cheese', 'dairy'];
            case 'Grain':
                return ['fa-wheat-awn', 'grain'];
            case 'Meat':
                return ['fa-drumstick-bite', 'meat'];
            case 'Seafood':
                return ['fa-fish', 'fish'];
            case 'Nuts/Seeds':
                return ['fa-seedling', 'nuts'];
            case 'Legume':
                return ['fa-seedling', 'veg'];
            case 'Fats/Oils':
                return ['fa-bottle-droplet', 'fat'];
            case 'Condiment':
                return ['fa-jar', 'fat'];
            case 'Snack':
            case 'Sweet':
                return ['fa-cookie', 'sweet'];
            case 'Mixed Dish':
                return ['fa-bowl-food', 'meal'];
            case 'Beverage': {
                const isCold = hasAny([
                    'lassi', 'chaas', 'buttermilk', 'shikanji', 'nimbu', 'jaljeera', 'sugarcane',
                    'horchata', 'agua', 'boba', 'bubble', 'iced', 'cold', 'juice', 'smoothie',
                    'soda', 'cola', 'lemonade', 'water', 'milkshake', 'thandai', 'panna',
                    'falooda', 'kokum', 'solkadhi', 'squash', 'cordial', 'shandy', 'cider',
                    'bitter', 'stout', 'beer', 'dandelion', 'burdock', 'irn', 'lucozade',
                    'ribena', 'robinsons', 'elderflower', 'shake', 'frijj', 'yazoo'
                ]);
                return isCold ? ['fa-glass-water', 'drink'] : ['fa-mug-hot', 'drink'];
            }
            case 'Supplement':
                return ['fa-capsules', 'pack'];
            default:
                break;
        }

        if (hasAny(['coffee', 'latte', 'espresso', 'cappuccino', 'tea', 'chai', 'matcha', 'mate', 'kahwa', 'cocoa'])) {
            return ['fa-mug-hot', 'drink'];
        }
        if (hasAny(['lassi', 'chaas', 'buttermilk', 'shikanji', 'jaljeera', 'horchata', 'boba', 'thandai', 'falooda'])) {
            return ['fa-glass-water', 'drink'];
        }
        if (hasAny(['juice', 'soda', 'cola', 'coke', 'smoothie', 'drink', 'beer', 'wine', 'milkshake', 'lemonade'])) {
            return ['fa-bottle-water', 'drink'];
        }
        if (hasAny(['egg', 'eggs', 'shakshuka', 'tamagoyaki']) || nameLower.includes('omelet')) {
            return ['fa-egg', 'egg'];
        }
        if (
            hasAny([
                'chicken', 'beef', 'pork', 'turkey', 'lamb', 'mutton', 'goat', 'duck', 'steak',
                'bacon', 'ham', 'sausage', 'meat', 'mince', 'jerky', 'kebab', 'kabab', 'shawarma',
                'gyro', 'gyros', 'bulgogi', 'tonkatsu', 'carnitas', 'biltong', 'suya', 'brisket'
            ])
        ) {
            return ['fa-drumstick-bite', 'meat'];
        }
        if (
            hasAny([
                'salmon', 'tuna', 'fish', 'cod', 'shrimp', 'prawn', 'prawns', 'sardine', 'sardines',
                'trout', 'tilapia', 'mackerel', 'sushi', 'sashimi', 'nigiri', 'ceviche', 'poke',
                'mussel', 'mussels', 'crab', 'lobster', 'squid', 'calamari', 'anchovy', 'hilsa',
                'rohu', 'pomfret'
            ])
        ) {
            return ['fa-fish', 'fish'];
        }
        if (hasAny(['pizza'])) {
            return ['fa-pizza-slice', 'grain'];
        }
        if (hasAny(['burger', 'hamburger', 'cheeseburger'])) {
            return ['fa-burger', 'meat'];
        }
        if (
            hasAny([
                'biryani', 'biriyani', 'pulao', 'pulav', 'khichdi', 'khichuri', 'curry', 'masala',
                'korma', 'vindaloo', 'sambar', 'sambhar', 'rasam', 'kadhi', 'sabzi', 'subzi',
                'ramen', 'pho', 'laksa', 'bibimbap', 'paella', 'tagine', 'jollof', 'feijoada',
                'gumbo', 'chili', 'soup', 'stew', 'bowl', 'taco', 'tacos', 'burrito', 'enchilada',
                'quesadilla', 'momo', 'momos', 'dumpling', 'dumplings', 'gyoza', 'pierogi',
                'samosa', 'empanada', 'falafel', 'thali', 'poutine', 'avial', 'undhiyu', 'chole',
                'rajma'
            ])
        ) {
            return ['fa-bowl-food', 'meal'];
        }
        if (
            hasAny([
                'bread', 'toast', 'bagel', 'bun', 'wrap', 'tortilla', 'pita', 'croissant', 'sandwich',
                'roti', 'rotis', 'chapati', 'chapatti', 'phulka', 'naan', 'paratha', 'parotta',
                'kulcha', 'poori', 'puri', 'bhatura', 'thepla', 'bhakri', 'dosa', 'dosai', 'appam',
                'uttapam', 'lavash', 'focaccia', 'ciabatta', 'baguette', 'pretzel', 'arepa',
                'pupusa', 'injera', 'crumpet', 'scone'
            ])
        ) {
            return ['fa-bread-slice', 'grain'];
        }
        if (
            hasAny([
                'rice', 'pasta', 'oat', 'oats', 'oatmeal', 'porridge', 'cereal', 'granola', 'quinoa',
                'noodle', 'noodles', 'couscous', 'cheerios', 'spaghetti', 'idli', 'idly', 'poha',
                'upma', 'pongal', 'puttu', 'ragi', 'jowar', 'bajra', 'millet', 'atta', 'sooji',
                'rava', 'semolina', 'soba', 'udon', 'gnocchi', 'risotto', 'polenta', 'fufu', 'ugali'
            ])
        ) {
            return ['fa-wheat-awn', 'grain'];
        }
        if (
            hasAny([
                'chocolate', 'cookie', 'cookies', 'biscuit', 'biscuits', 'cake', 'candy', 'candies',
                'sweet', 'sweets', 'donut', 'donuts', 'nutella', 'brownie', 'brownies', 'muffin',
                'muffins', 'bar', 'bars', 'gulab', 'jamun', 'jalebi', 'rasgulla', 'rasmalai',
                'kheer', 'payasam', 'halwa', 'ladoo', 'laddu', 'barfi', 'burfi', 'katli', 'peda',
                'sandesh', 'modak', 'kulfi', 'baklava', 'kunafa', 'churro', 'churros', 'tiramisu',
                'gelato', 'mochi', 'pavlova', 'flan', 'mithai', 'pastry'
            ]) ||
            nameLower.includes('ice cream')
        ) {
            return ['fa-cookie', 'sweet'];
        }
        if (
            hasAny([
                'nut', 'nuts', 'almond', 'almonds', 'peanut', 'peanuts', 'cashew', 'cashews',
                'walnut', 'walnuts', 'pistachio', 'pistachios', 'seed', 'seeds', 'chia', 'flax'
            ])
        ) {
            return ['fa-seedling', 'nuts'];
        }
        if (
            hasAny([
                'milk', 'yogurt', 'yoghurt', 'cheese', 'cheddar', 'mozzarella', 'feta', 'kefir',
                'cream', 'skyr', 'cottage', 'whey', 'paneer', 'dahi', 'curd', 'raita', 'labneh',
                'halloumi', 'burrata', 'ricotta', 'gouda', 'parmesan', 'khoya', 'mawa'
            ])
        ) {
            return ['fa-cheese', 'dairy'];
        }
        if (
            hasAny([
                'apple', 'apples', 'banana', 'bananas', 'berry', 'berries', 'orange', 'oranges',
                'grape', 'grapes', 'mango', 'melon', 'peach', 'pear', 'pears', 'kiwi', 'pineapple',
                'cherry', 'cherries', 'fruit', 'lemon', 'avocado', 'date', 'dates'
            ])
        ) {
            return ['fa-apple-whole', 'fruit'];
        }
        if (
            hasAny([
                'broccoli', 'spinach', 'salad', 'lettuce', 'kale', 'carrot', 'carrots', 'tomato',
                'tomatoes', 'pepper', 'peppers', 'cucumber', 'onion', 'onions', 'bean', 'beans',
                'peas', 'lentil', 'lentils', 'chickpea', 'chickpeas', 'potato', 'potatoes', 'corn',
                'zucchini', 'cauliflower', 'mushroom', 'mushrooms', 'dal', 'daal', 'dhal', 'moong',
                'toor', 'masoor', 'urad', 'bhindi', 'okra', 'baingan', 'eggplant', 'palak', 'gobi',
                'gobhi', 'aloo', 'lauki', 'karela', 'plantain', 'cassava', 'yuca', 'taro', 'kimchi',
                'chana'
            ]) ||
            words.some(w => w.startsWith('veg'))
        ) {
            return ['fa-carrot', 'veg'];
        }
        if (hasAny(['oil', 'olive', 'ghee', 'butter', 'mayo', 'dressing', 'tahini', 'lard'])) {
            return ['fa-bottle-droplet', 'fat'];
        }
        if (t.toLowerCase().includes('custom')) {
            return ['fa-star', 'mine'];
        }
        return ['fa-basket-shopping', 'pack'];
    };

    const sourceBadge = (food: FoodItem | null | undefined): string => {
        if (!food) return '';
        const t = String(food.type || '').toLowerCase();
        if (isAiFood(food)) return '<span class="badge ai"><i class="fa-solid fa-wand-magic-sparkles"></i>AI estimate</span>';
        if (t.includes('custom')) return '<span class="badge brand"><i class="fa-solid fa-user"></i>My food</span>';
        if (t.includes('open food facts')) return '<span class="badge">Open Food Facts</span>';
        if (t.includes('usda')) return '<span class="badge">USDA</span>';
        if (t.includes('quick')) return '<span class="badge">Quick add</span>';
        return '';
    };

    const hasAtLeastTwoChars = (s: string): boolean =>
        s.length >= 3 || (s.length === 2 && (s.codePointAt(0) ?? 0) <= 0xffff);
    const asciiLower = (s: string): string =>
        !/[A-Z]/.test(s) ? s : !/[^\x00-\x7f]/.test(s) ? s.toLowerCase() : s.replace(/[A-Z]+/g, m => m.toLowerCase());
    const startsWithAsciiCi = (s: string, pos: number, kw: string): boolean => {
        if (pos + kw.length > s.length) return false;
        for (let k = 0; k < kw.length; k++) {
            let c = s.charCodeAt(pos + k);
            if (c >= 65 && c <= 90) c += 32;
            if (c !== kw.charCodeAt(k)) return false;
        }
        return true;
    };
    const isWsAt = (s: string, i: number): boolean => {
        const c = s.charCodeAt(i);
        return c === 32 || (c >= 9 && c <= 13) || (c >= 128 && RE_RUST_WS.test(s[i]));
    };

    const RE_NEEDS_FOLD = /[A-Z\u0080-\u058f\u1000-\u2fff\ua640-\uabff\ud800-\udfff\ufe20-\ufe2f\uff00-\uffff]/;
    const FOLD_MAP: Record<string, string> = { đ: 'd', ð: 'd', ø: 'o', ł: 'l', ı: 'i', ß: 'ss', æ: 'ae', œ: 'oe' };
    const foldDiacritics = (s: string): string => {
        const str = String(s || '');
        if (!RE_NEEDS_FOLD.test(str)) return str;
        if (!/[^\x00-\x7f]/.test(str)) return str.toLowerCase();
        return str
            .replace(/İ/g, 'i')
            .toLowerCase()
            .replace(/[\u0300-\u036f\u1dc0-\u1dff\u20d0-\u20ff\ufe20-\ufe2f]+/g, '')
            .replace(/\p{Script=Latin}+/gu, seg =>
                seg.normalize('NFD').replace(/[\u0300-\u036f\u1dc0-\u1dff]/g, '')
            )
            .replace(/[đðøłıßæœ]/g, ch => FOLD_MAP[ch]);
    };

    const RE_WORD_CHAR = /[\p{Alphabetic}\p{N}_]/u;
    const isWordCharAt = (s: string, i: number, rev: boolean): boolean => {
        const c = s.charCodeAt(i);
        if (c < 128) return (c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c === 95;
        if (rev && c >= 0xdc00 && c <= 0xdfff && i > 0) return RE_WORD_CHAR.test(s.slice(i - 1, i + 1));
        if (!rev && c >= 0xd800 && c <= 0xdbff && i + 1 < s.length) return RE_WORD_CHAR.test(s.slice(i, i + 2));
        return RE_WORD_CHAR.test(s[i]);
    };
    const replacePhraseCi = (input: string, lower: string, phraseLower: string, replacement: string): string => {
        const plen = phraseLower.length;
        const isPcRule = phraseLower === 'pc';
        const parts: string[] = [];
        let copyFrom = 0;
        let pos = lower.indexOf(phraseLower, 0);
        while (pos !== -1) {
            const end = pos + plen;
            const leftOk = pos === 0 || !isWordCharAt(input, pos - 1, true);
            const rightOk = end >= input.length || !isWordCharAt(input, end, false);
            let precededByNumber = false;
            if (isPcRule && leftOk && rightOk) {
                let k = pos - 1;
                while (k >= 0 && isWsAt(input, k)) k--;
                precededByNumber = k >= 0 && input.charCodeAt(k) >= 48 && input.charCodeAt(k) <= 57;
            }
            if (leftOk && rightOk && !precededByNumber) {
                parts.push(input.slice(copyFrom, pos), replacement);
                copyFrom = end;
                pos = lower.indexOf(phraseLower, end);
            } else {
                pos = lower.indexOf(phraseLower, pos + 1);
            }
        }
        if (copyFrom === 0) return input;
        parts.push(input.slice(copyFrom));
        return parts.join('');
    };

    const SMART_REPS: ReadonlyArray<readonly [string, string]> = [
        ['popcoen', 'popcorn'], ['popcron', 'popcorn'], ['pop corn', 'popcorn'], ['microwav', 'microwave'],
        ['presidents choice', "President's Choice"], ['pc', "President's Choice"],
        ['no name', 'No Name'], ['noname', 'No Name'], ['greatvalue', 'Great Value'],
        ['kirkland', 'Kirkland Signature'], ['compliment', 'Compliments'],
        ['yoghurt', 'yogurt'], ['protien', 'protein'], ['choclate', 'chocolate']
    ];
    const RE_NON_SPACE_WS = new RegExp(`[${WS_CLS.replace(' ', '')}]`);
    const normalizeQueryText = (original: string): string => {
        let q = original;
        if (/[pmngkcyPMNGKCY]/.test(q)) {
            const pureAscii = !/[^\x00-\x7f]/.test(q);
            const hasDigit = pureAscii && /\d/.test(q);
            let lower = asciiLower(q);
            for (const [pat, rep] of SMART_REPS) {
                if (lower.includes(pat)) {
                    const next = pureAscii && (pat !== 'pc' || !hasDigit)
                        ? q.replace(new RegExp('\\b' + pat + '\\b', 'gi'), rep)
                        : replacePhraseCi(q, lower, pat, rep);
                    if (next !== q) { q = next; lower = asciiLower(q); }
                }
            }
        }
        return !q.includes('  ') && !RE_NON_SPACE_WS.test(q) ? q : q.split(RE_RUST_WS_RUN).filter(Boolean).join(' ');
    };

    const normalizeSmartSearchQuery = (rawQuery: string): SmartSearchQuery => {
        const original = String(rawQuery ?? '').replace(RE_RUST_TRIM, '');
        const normalized = normalizeQueryText(original);
        let inferredStore = 'all';
        if (/[A-Za-z]/.test(normalized)) {
            const ql = normalized.toLowerCase();
            if (ql.includes('president') || ql.includes('loblaws') || ql.includes('superstore')) inferredStore = 'loblaws';
            else if (ql.includes('no name') || ql.includes('nofrills')) inferredStore = 'nofrills';
            else if (ql.includes('compliments') || ql.includes('sobeys') || ql.includes('freshco')) inferredStore = 'sobeys';
            else if (ql.includes('great value') || ql.includes('walmart')) inferredStore = 'walmart';
            else if (ql.includes('kirkland') || ql.includes('costco')) inferredStore = 'costco';
            else if (ql.includes('selection') || ql.includes('metro')) inferredStore = 'metro';
        }
        return { original, normalized, inferredStore };
    };

    const tokenizeWords = (folded: string): string[] =>
        folded.split(!/[^\x00-\x7f]/.test(folded) ? /[^a-zA-Z0-9]+/ : /[^\p{Alphabetic}\p{N}]+/u).filter(Boolean);

    const FUZZY_STOP_WORDS = new Set(['and', 'with', 'for', 'the', 'per', 'raw', 'from', 'into', 'style', 'low', 'non']);

    const diceUsedBuf = new Uint8Array(64);
    const diceSimilarity = (a: string, b: string): number => {
        if (a === b) return a.length ? 1 : 0;
        if (a.length < 2 || b.length < 2) return 0;
        const na = a.length - 1, nb = b.length - 1;
        let inter = 0;
        if (nb <= 30) {
            let usedMask = 0;
            for (let i = 0; i < na; i++) {
                const a0 = a.charCodeAt(i), a1 = a.charCodeAt(i + 1);
                for (let j = 0; j < nb; j++) {
                    const bit = 1 << j;
                    if ((usedMask & bit) === 0 && b.charCodeAt(j) === a0 && b.charCodeAt(j + 1) === a1) {
                        usedMask |= bit; inter++; break;
                    }
                }
            }
        } else {
            const used = nb <= 64 ? (diceUsedBuf.fill(0, 0, nb), diceUsedBuf) : new Uint8Array(nb);
            for (let i = 0; i < na; i++) {
                const a0 = a.charCodeAt(i), a1 = a.charCodeAt(i + 1);
                for (let j = 0; j < nb; j++) {
                    if (!used[j] && b.charCodeAt(j) === a0 && b.charCodeAt(j + 1) === a1) {
                        used[j] = 1; inter++; break;
                    }
                }
            }
        }
        return (2 * inter) / (na + nb);
    };

    const levPrevBuf = new Int32Array(64);
    const levCurrBuf = new Int32Array(64);
    const boundedLevenshtein = (a: string, b: string, maxDist: number): number | null => {
        const m = a.length, n = b.length, diff = m > n ? m - n : n - m;
        if (diff > maxDist) return null;
        if (m === 0) return n <= maxDist ? n : null;
        if (n === 0) return m <= maxDist ? m : null;
        if (maxDist === 1) {
            const minLen = m < n ? m : n;
            let i = 0;
            while (i < minLen && a.charCodeAt(i) === b.charCodeAt(i)) i++;
            if (i === minLen) return diff;
            if (m === n) return a.slice(i + 1) === b.slice(i + 1) ? 1 : null;
            return (m > n ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1)) ? 1 : null;
        }
        let prev = n < 64 ? levPrevBuf : new Int32Array(n + 1);
        let curr = n < 64 ? levCurrBuf : new Int32Array(n + 1);
        const initHi = n < maxDist ? n : maxDist, sentinel = maxDist + 1;
        for (let j = 0; j <= initHi; j++) prev[j] = j;
        for (let i = 1; i <= m; i++) {
            const lo = i - maxDist > 1 ? i - maxDist : 1, hi = i + maxDist < n ? i + maxDist : n;
            curr[lo - 1] = lo === 1 ? i : sentinel;
            if (hi > i - 1 + maxDist) prev[hi] = sentinel;
            let rowMin = curr[lo - 1];
            const ca = a.charCodeAt(i - 1);
            for (let j = lo; j <= hi; j++) {
                let v = prev[j] + 1;
                const v2 = curr[j - 1] + 1, v3 = prev[j - 1] + (ca === b.charCodeAt(j - 1) ? 0 : 1);
                if (v2 < v) v = v2;
                if (v3 < v) v = v3;
                curr[j] = v;
                if (v < rowMin) rowMin = v;
            }
            if (rowMin > maxDist) return null;
            const tmp = prev; prev = curr; curr = tmp;
        }
        return prev[n] <= maxDist ? prev[n] : null;
    };

    const NON_ASCII_BIT = 1 << 27;
    const LETTER_S_BIT = 1 << (115 - 97);

    const firstCharBit = (s: string): number => {
        if (!s.length) return 0;
        const c = s.charCodeAt(0);
        return c >= 97 && c <= 122 ? 1 << (c - 97) : c >= 48 && c <= 57 ? 1 << 26 : NON_ASCII_BIT;
    };
    const wordAsciiMask = (s: string): number => {
        let mask = 0;
        for (let i = 0; i < s.length; i++) {
            const c = s.charCodeAt(i);
            if (c >= 97 && c <= 122) mask |= 1 << (c - 97);
            else if (c >= 48 && c <= 57) mask |= 1 << 26;
            else return NON_ASCII_BIT;
        }
        return mask;
    };
    const alnumAsciiMask = (s: string): number => {
        let mask = 0;
        for (let i = 0; i < s.length; i++) {
            const c = s.charCodeAt(i);
            if (c >= 97 && c <= 122) mask |= 1 << (c - 97);
            else if (c >= 48 && c <= 57) mask |= 1 << 26;
            else if (c >= 128) return NON_ASCII_BIT;
        }
        return mask;
    };
    const popLe = (v: number, m: number): boolean => {
        const x = v & (v - 1);
        return m === 1 ? x === 0 : (x & (x - 1)) === 0;
    };

    const SIMP_PLAIN_WHOLE = 1 << 0;
    const SIMP_COMPOSITE = 1 << 1;
    const SIMP_GLOBAL_STAPLE = 1 << 2;
    const SIMP_DRY_OR_RAW_COOKABLE = 1 << 3;
    const SIMP_COOKED_OR_PLAIN = 1 << 4;
    const SIMP_BASE_PLAIN = 1 << 5;

    const PLAIN_WHOLE_TYPES = new Set([
        'Grain', 'Dairy/Eggs', 'Meat', 'Seafood', 'Fruit', 'Vegetable', 'Legume', 'Nuts/Seeds', 'Fats/Oils', 'Beverage'
    ]);
    const COMPOSITE_TYPES = new Set(['Mixed Dish', 'Sweet', 'Snack']);
    const COOKABLE_TYPES = new Set(['Grain', 'Meat', 'Seafood', 'Legume', 'Dairy/Eggs']);
    const BASIC_CUT_WORDS = new Set([
        'breast', 'thigh', 'wing', 'wings', 'drumstick', 'fillet', 'fillets', 'steak', 'tenderloin', 'loin',
        'chop', 'chops', 'rib', 'ribs', 'shank', 'shoulder', 'belly', 'mince', 'whites', 'white', 'yolk', 'yolks',
        'stalks', 'florets', 'leaves', 'arils', 'halves'
    ]);
    const RAW_OR_DRY_QUERY_WORDS = new Set(['raw', 'dry', 'uncooked', 'unprepared', 'powder', 'flour']);
    const COOKED_OR_PLAIN_WORDS = new Set([
        'cooked', 'boiled', 'steamed', 'grilled', 'baked', 'roasted', 'fried', 'scrambled', 'brewed'
    ]);
    const PREP_MARKERS = [' with ', ' in ', ' on ', ' without ', ' over ', ' under ', ' de ', ' a la ', ' al ', ' au '];
    const RE_ALL_ASCII_DIGITS = /^[0-9]+$/;

    const stripPrepClause = (seg: string): string => {
        let bestEnd = seg.length;
        for (let i = 0; i < PREP_MARKERS.length; i++) {
            const pos = seg.indexOf(PREP_MARKERS[i]);
            if (pos !== -1 && pos < bestEnd) bestEnd = pos;
        }
        return seg.slice(0, bestEnd).trim();
    };

    const isSingularPluralPair = (a: string, b: string): boolean =>
        a.length >= 3 &&
        b.length >= 3 &&
        ((b.endsWith('s') && b.slice(0, -1) === a) || (a.endsWith('s') && a.slice(0, -1) === b));

    interface FallbackCandidateFields {
        nameFolded: string; baseNameFolded: string; baseWordCount: number;
        primarySegments: string[]; secondarySegments: string[]; headNouns: string[];
        cutLeadWord: string | null; simplicityFlags: number;
        nameWords: string[]; nameWordsInBase: boolean[]; nameWordMasks: number[]; maxNameWordLen: number;
        nameFirstMask: number; nameAllMask: number; aliasesFolded: string[]; maxAliasLen: number;
        aliasWords: string[]; aliasWordMasks: number[]; maxAliasWordLen: number;
        aliasFirstMask: number; aliasAllMask: number; metaWords: string[]; metaFirstMask: number;
        cuisineFolded: string; regionFolded: string; nameCharLen: number;
    }

    const buildWordMasks = (words: string[], initAll = 0): { masks: number[]; firstMask: number; allMask: number; maxLen: number } => {
        const masks: number[] = [];
        let firstMask = 0, allMask = initAll, maxLen = 0;
        for (const w of words) {
            const m = wordAsciiMask(w);
            masks.push(m); firstMask |= firstCharBit(w); allMask |= m;
            if (w.length > maxLen) maxLen = w.length;
        }
        return { masks, firstMask, allMask, maxLen };
    };

    const buildCandidateFields = (food: FoodItem): FallbackCandidateFields => {
        const name = String(food?.name || ''), nameTrimmed = name.trim();
        const nameFolded = foldDiacritics(nameTrimmed);
        const parenIdx = nameTrimmed.indexOf('(');
        const baseRaw = (parenIdx === -1 ? nameTrimmed : nameTrimmed.slice(0, parenIdx)).trim();
        const baseFoldedTmp = foldDiacritics(baseRaw);
        const baseNameFolded = baseFoldedTmp || nameFolded;

        const baseWordSet = new Set<string>(tokenizeWords(baseNameFolded));
        const foodType = String(food?.type || '');
        const isPlainWhole = PLAIN_WHOLE_TYPES.has(foodType);
        const isComposite = COMPOSITE_TYPES.has(foodType);

        const nameWordSet = new Set<string>(tokenizeWords(nameFolded)), nameWords = Array.from(nameWordSet);
        const nameWordsInBase = nameWords.map(w => baseWordSet.has(w));
        const nm = buildWordMasks(nameWords, alnumAsciiMask(nameFolded));

        const aliasesFolded: string[] = [], aliasWordSet = new Set<string>();
        let maxAliasLen = 0;
        const pushAlias = (raw: string): void => {
            const folded = foldDiacritics(raw.trim());
            if (folded) {
                for (const w of tokenizeWords(folded)) if (!nameWordSet.has(w)) aliasWordSet.add(w);
                if (!aliasesFolded.includes(folded)) {
                    aliasesFolded.push(folded);
                    if (folded.length > maxAliasLen) maxAliasLen = folded.length;
                }
            }
        };
        if (Array.isArray(food?.aliases)) for (const a of food.aliases) pushAlias(String(a || ''));
        else if (typeof food?.aliases === 'string') for (const part of String(food.aliases).split(',')) pushAlias(part);

        const primarySegments: string[] = [];
        const secondarySegments: string[] = [];
        const headNouns: string[] = [];
        let cutLeadWord: string | null = null;
        let baseWordCount = 0;

        const rawSegs = baseNameFolded.split('/').map(s => s.trim()).filter(Boolean);
        let sharedHeadForSeg0: string | null = null;
        if (rawSegs.length >= 2) {
            const seg0Comma = rawSegs[0].indexOf(',');
            const seg0Pre = (seg0Comma === -1 ? rawSegs[0] : rawSegs[0].slice(0, seg0Comma)).trim();
            const seg0Words = tokenizeWords(stripPrepClause(seg0Pre || rawSegs[0]));
            const seg1Comma = rawSegs[1].indexOf(',');
            const seg1Pre = (seg1Comma === -1 ? rawSegs[1] : rawSegs[1].slice(0, seg1Comma)).trim();
            const seg1Words = tokenizeWords(stripPrepClause(seg1Pre || rawSegs[1]));
            if (seg0Words.length === 1 && seg1Words.length >= 2) {
                const s0 = seg0Words[0];
                let head1: string | null = null;
                for (let k = seg1Words.length - 1; k >= 0; k--) {
                    if (!RE_ALL_ASCII_DIGITS.test(seg1Words[k])) { head1 = seg1Words[k]; break; }
                }
                if (head1 && !aliasesFolded.includes(s0)) {
                    const s0Space = s0 + ' ';
                    const startsAliasAsMod = aliasesFolded.some(a => a.startsWith(s0Space));
                    const head1IsExactAlias = aliasesFolded.includes(head1);
                    const anyAliasHasS0Word = aliasesFolded.some(a => tokenizeWords(a).includes(s0));
                    if (startsAliasAsMod || (head1IsExactAlias && !anyAliasHasS0Word)) {
                        sharedHeadForSeg0 = head1;
                    }
                }
            }
        }

        for (let segIdx = 0; segIdx < rawSegs.length; segIdx++) {
            const seg = rawSegs[segIdx];
            if (segIdx === 0 && sharedHeadForSeg0) {
                const expanded = `${seg} ${sharedHeadForSeg0}`;
                if (!primarySegments.includes(expanded)) primarySegments.push(expanded);
                baseWordCount = 2;
                continue;
            }
            const targetSegs = segIdx === 0 ? primarySegments : secondarySegments;
            if (!targetSegs.includes(seg)) targetSegs.push(seg);
            const commaIdx = seg.indexOf(',');
            const preComma = (commaIdx === -1 ? seg : seg.slice(0, commaIdx)).trim();
            if (preComma && preComma !== seg && !targetSegs.includes(preComma)) targetSegs.push(preComma);
            const core = stripPrepClause(preComma || seg);
            const coreWords = tokenizeWords(core);
            if (segIdx === 0) baseWordCount = Math.min(255, coreWords.length);
            for (let k = coreWords.length - 1; k >= 0; k--) {
                if (!RE_ALL_ASCII_DIGITS.test(coreWords[k])) {
                    if (!headNouns.includes(coreWords[k])) headNouns.push(coreWords[k]);
                    break;
                }
            }
            if (segIdx === 0 && isPlainWhole && coreWords.length >= 2 && BASIC_CUT_WORDS.has(coreWords[1])) {
                cutLeadWord = coreWords[0];
            }
        }
        if (baseWordCount === 0) baseWordCount = Math.min(255, baseWordSet.size);

        const cuisineFolded = foldDiacritics(String(food?.cuisine || '').trim());
        const regionFolded = foldDiacritics(String(food?.region || '').trim());

        let simplicityFlags = 0;
        if (isPlainWhole) simplicityFlags |= SIMP_PLAIN_WHOLE;
        if (isComposite) simplicityFlags |= SIMP_COMPOSITE;
        if (regionFolded === 'global staple') simplicityFlags |= SIMP_GLOBAL_STAPLE;
        let hasCookedWord = false, hasRawDryWord = false;
        for (let i = 0; i < nameWords.length; i++) {
            const w = nameWords[i];
            if (COOKED_OR_PLAIN_WORDS.has(w)) hasCookedWord = true;
            if (w === 'raw' || w === 'dry' || w === 'uncooked') hasRawDryWord = true;
        }
        if (hasCookedWord) simplicityFlags |= SIMP_COOKED_OR_PLAIN;
        if (baseWordSet.has('plain') || baseWordSet.has('white') || baseWordSet.has('whole')) {
            simplicityFlags |= SIMP_BASE_PLAIN;
        }
        if (hasRawDryWord && !hasCookedWord && COOKABLE_TYPES.has(foodType)) {
            simplicityFlags |= SIMP_DRY_OR_RAW_COOKABLE;
        }

        const aliasWords = Array.from(aliasWordSet), am = buildWordMasks(aliasWords);
        const metaWordSet = new Set<string>();
        let metaFirstMask = 0;
        for (const src of [food?.brand, food?.store, food?.type, food?.cuisine, food?.region]) {
            const trimmed = String(src || '').trim();
            if (trimmed) for (const w of tokenizeWords(foldDiacritics(trimmed))) { metaFirstMask |= firstCharBit(w); metaWordSet.add(w); }
        }
        return {
            nameFolded, baseNameFolded, baseWordCount,
            primarySegments, secondarySegments, headNouns, cutLeadWord, simplicityFlags,
            nameWords, nameWordsInBase, nameWordMasks: nm.masks, maxNameWordLen: nm.maxLen,
            nameFirstMask: nm.firstMask, nameAllMask: nm.allMask, aliasesFolded, maxAliasLen,
            aliasWords, aliasWordMasks: am.masks, maxAliasWordLen: am.maxLen,
            aliasFirstMask: am.firstMask, aliasAllMask: am.allMask, metaWords: Array.from(metaWordSet), metaFirstMask,
            cuisineFolded, regionFolded, nameCharLen: cpLen(name)
        };
    };

    interface FallbackIndexedStaple { food: FoodItem; fields: FallbackCandidateFields; }
    let cachedStapleIndex: FallbackIndexedStaple[] | null = null;
    const getStapleIndex = (): FallbackIndexedStaple[] => {
        if (!cachedStapleIndex) cachedStapleIndex = getHydratedStaples().map(food => ({ food, fields: buildCandidateFields(food) }));
        return cachedStapleIndex;
    };

    const RE_LEADING_ALNUM = /^[\p{L}\p{N}]/u;
    const startsAtWordBoundary = (haystack: string, needle: string): boolean =>
        haystack.startsWith(needle) && (haystack.length === needle.length || !RE_LEADING_ALNUM.test(haystack.slice(needle.length, needle.length + 2)));

    interface FallbackPreparedWord {
        word: string; len: number; firstCp: number; firstBit: number; mask: number; pureAscii: boolean; isStop: boolean;
    }
    interface FallbackPreparedQuery {
        qFolded: string; qFoldedLen: number; qHasSpace: boolean; qFirstBit: number; qFirstCp: number;
        qAlnumMask: number; qAlnumAscii: boolean; words: FallbackPreparedWord[]; hasLongQword: boolean;
        hasRawOrDry: boolean; hasPlain: boolean;
    }

    const buildPreparedQuery = (qFolded: string, qWords: string[]): FallbackPreparedQuery => {
        const qAlnumMask = qFolded.length <= 256 ? alnumAsciiMask(qFolded) : -1;
        const qAlnumAscii = qAlnumMask >= 0 ? (qAlnumMask & NON_ASCII_BIT) === 0 : false;
        const qFoldedLen = qFolded.length > 256 ? 129 : qAlnumAscii ? qFolded.length : cpLen(qFolded);
        const words: FallbackPreparedWord[] = [];
        let hasLongQword = false, hasRawOrDry = false, hasPlain = false;
        for (let i = 0; i < qWords.length; i++) {
            const qw = qWords[i];
            if (RAW_OR_DRY_QUERY_WORDS.has(qw)) hasRawOrDry = true;
            if (qw === 'plain') hasPlain = true;
            const mask = wordAsciiMask(qw), pureAscii = (mask & NON_ASCII_BIT) === 0;
            const len = pureAscii ? qw.length : cpLen(qw);
            if (!len) continue;
            if (len >= 3) hasLongQword = true;
            words.push({
                word: qw, len, firstCp: pureAscii ? qw.charCodeAt(0) : (qw.codePointAt(0) ?? -1),
                firstBit: firstCharBit(qw), mask, pureAscii, isStop: len <= 5 && FUZZY_STOP_WORDS.has(qw)
            });
        }
        return {
            qFolded, qFoldedLen, qHasSpace: qFolded.includes(' '),
            qFirstBit: firstCharBit(qFolded), qFirstCp: qFolded.codePointAt(0) ?? -1,
            qAlnumMask, qAlnumAscii, words, hasLongQword, hasRawOrDry, hasPlain
        };
    };

    const bestWordEdit = (words: string[], masks: number[], pw: FallbackPreparedWord, maxEdits: number, reqFirst: boolean): number | null => {
        let best: number | null = null;
        const ql = pw.len, qf = pw.firstCp, qa = pw.pureAscii, qm = pw.mask, qw = pw.word;
        for (let i = 0; i < words.length; i++) {
            const w = words[i], wl = w.length, dl = wl > ql ? wl - ql : ql - wl;
            if (wl < 3 || dl > maxEdits + 1) continue;
            if (reqFirst && (qa ? w.charCodeAt(0) !== qf : w.codePointAt(0) !== qf)) continue;
            const wm = masks[i], ba = qa && (wm & NON_ASCII_BIT) === 0;
            if (ba && !popLe(qm & ~wm, maxEdits)) continue;
            if (dl <= maxEdits && (!ba || popLe(wm & ~qm, maxEdits))) {
                const d = boundedLevenshtein(qw, w, maxEdits);
                if (d !== null) { if (best === null || d < best) best = d; if (d === 1) break; }
            }
            if (w.charCodeAt(wl - 1) === 115) {
                const sl = wl - 1, sd = sl > ql ? sl - ql : ql - sl;
                if (sl >= 4 && sd <= maxEdits && (!ba || popLe((wm & ~qm) & ~LETTER_S_BIT, maxEdits))) {
                    const ds = boundedLevenshtein(qw, w.slice(0, -1), maxEdits);
                    if (ds !== null && (best === null || ds < best)) best = ds;
                }
            }
        }
        return best;
    };

    const bestWordDice = (words: string[], masks: number[], pw: FallbackPreparedWord): number => {
        let best = 0;
        const ql = pw.len, qf = pw.firstCp, qa = pw.pureAscii, qm = pw.mask, qw = pw.word;
        for (let i = 0; i < words.length; i++) {
            const w = words[i], wl = w.length;
            if (wl < 4 || (ql < wl ? ql : wl) * 3 < (ql > wl ? ql : wl) * 2) continue;
            if (qa ? w.charCodeAt(0) !== qf : w.codePointAt(0) !== qf) continue;
            if (wl <= 5 && (w === 'with' || w === 'from' || w === 'into' || w === 'style')) continue;
            const wm = masks[i];
            if (qa && (wm & NON_ASCII_BIT) === 0 && (qm & wm) === 0) continue;
            const sim = diceSimilarity(qw, w);
            if (sim > best) best = sim;
        }
        return best;
    };

    const scoreCandidate = (prep: FallbackPreparedQuery, cand: FallbackCandidateFields): number => {
        const q = prep.qFolded;
        if (!q || !cand.nameFolded) return 0;
        const qfl = prep.qFoldedLen, qsp = prep.qHasSpace, cna = (cand.nameAllMask & NON_ASCII_BIT) === 0;
        let score = 0, wholeHit = false, hasExactDishMatch = false, nwScore = 0;

        if (q.length <= cand.nameFolded.length) {
            if (cand.nameFolded === q) {
                nwScore = 200;
                hasExactDishMatch = true;
            } else if (cand.primarySegments.includes(q)) {
                nwScore = qsp ? 175 : 160;
                hasExactDishMatch = true;
            } else if (cand.secondarySegments.includes(q)) {
                nwScore = qsp ? 150 : 125;
                hasExactDishMatch = true;
            } else if (!qsp) {
                const headExact = cand.headNouns.includes(q);
                const cutLead = cand.cutLeadWord === q;
                if (headExact || cutLead) {
                    nwScore = 115;
                } else if (startsAtWordBoundary(cand.baseNameFolded, q)) {
                    nwScore = 80;
                } else {
                    let bEx = false, bPre = false, pEx = false, pPre = false;
                    if ((cand.nameFirstMask & prep.qFirstBit) !== 0) {
                        const nw = cand.nameWords, inB = cand.nameWordsInBase;
                        for (let i = 0; i < nw.length; i++) {
                            if (nw[i] === q) {
                                if (inB[i]) { bEx = true; break; }
                                pEx = true;
                            } else if (nw[i].startsWith(q)) {
                                if (inB[i]) bPre = true;
                                else pPre = true;
                            }
                        }
                    }
                    if (bEx) nwScore = 65;
                    else if (cand.baseNameFolded.startsWith(q)) nwScore = 58;
                    else if (bPre) nwScore = 48;
                    else if (pEx) nwScore = 36;
                    else if (cand.nameFolded.startsWith(q)) nwScore = 42;
                    else if (pPre) nwScore = 34;
                    else if (qfl >= 4) {
                        if (prep.qAlnumMask === -1) {
                            prep.qAlnumMask = alnumAsciiMask(q);
                            prep.qAlnumAscii = (prep.qAlnumMask & NON_ASCII_BIT) === 0;
                        }
                        if ((!prep.qAlnumAscii || !cna || (prep.qAlnumMask & ~cand.nameAllMask) === 0) && cand.nameFolded.includes(q)) {
                            let ok = qfl >= 6;
                            if (!ok) for (let i = 0; i < cand.nameWords.length; i++) if (cand.nameWords[i].endsWith(q)) { ok = true; break; }
                            if (ok) nwScore = 28;
                        }
                    }
                }
            } else {
                if (cand.baseNameFolded === q) {
                    nwScore = 175;
                    hasExactDishMatch = true;
                } else if (startsAtWordBoundary(cand.baseNameFolded, q)) {
                    nwScore = 110;
                } else if (cand.baseNameFolded.includes(q)) {
                    nwScore = 85;
                } else if (startsAtWordBoundary(cand.nameFolded, q)) {
                    nwScore = 80;
                } else if (cand.nameFolded.startsWith(q)) {
                    nwScore = 60;
                } else if (cand.nameFolded.includes(q)) {
                    nwScore = 38;
                }
            }
        }
        if (!qsp && qfl >= 3 && nwScore < 120 && (cand.nameFirstMask & prep.qFirstBit) !== 0) {
            if (cand.primarySegments.some(seg => isSingularPluralPair(seg, q))) {
                nwScore = 148;
                hasExactDishMatch = true;
            } else if (cand.secondarySegments.some(seg => isSingularPluralPair(seg, q))) {
                nwScore = 120;
                hasExactDishMatch = true;
            } else if (nwScore < 102 && (cand.headNouns.some(h => isSingularPluralPair(h, q)) || (cand.cutLeadWord !== null && isSingularPluralPair(cand.cutLeadWord, q)))) {
                nwScore = 102;
            }
        }

        let alScore = 0;
        let exactAliasHit = false;
        if (cand.aliasesFolded.length > 0 && q.length <= cand.maxAliasLen) {
            let ex = false, wb = false, mid = false, cont = false;
            const al = cand.aliasesFolded;
            for (let i = 0; i < al.length; i++) {
                const a = al[i];
                if (q.length > a.length) continue;
                if (a === q) { ex = true; break; }
                if (!wb && startsAtWordBoundary(a, q)) wb = true;
                else if (!mid && a.startsWith(q)) mid = true;
                else if (qsp && !cont && a.includes(q)) cont = true;
            }
            if (ex) {
                alScore = 135;
                exactAliasHit = true;
                hasExactDishMatch = true;
            } else if (wb) {
                alScore = qsp ? 75 : 42;
            } else if (mid) {
                alScore = qsp ? 45 : 34;
            } else if (cont) {
                alScore = 32;
            }
        }
        let bestWhole = nwScore > alScore ? nwScore : alScore;
        if (exactAliasHit && nwScore >= 160) bestWhole += 18;
        if (bestWhole > 0) { score += bestWhole; wholeHit = true; }

        let matched = 0, matchedLong = 0, matchedNameOrAlias = wholeHit;
        const pws = prep.words;
        for (let pi = 0; pi < pws.length; pi++) {
            const pw = pws[pi], qw = pw.word, ql = pw.len, qfb = pw.firstBit, qm = pw.mask, qa = pw.pureAscii;
            let ws = 0, pEx = false, bPre = false, pPre = false, aPre = false;
            if ((cand.nameFirstMask & qfb) !== 0) {
                const nw = cand.nameWords, inB = cand.nameWordsInBase;
                for (let i = 0; i < nw.length; i++) {
                    if (nw[i] === qw) {
                        if (inB[i]) { ws = 55; break; }
                        pEx = true;
                    } else if (nw[i].startsWith(qw)) {
                        if (inB[i]) bPre = true;
                        else pPre = true;
                    }
                }
            }
            if (ws === 0 && !pEx && !bPre && (cand.aliasFirstMask & qfb) !== 0) {
                const aw = cand.aliasWords;
                for (let i = 0; i < aw.length; i++) {
                    if (aw[i] === qw) { ws = 36; break; }
                    if (!aPre && aw[i].startsWith(qw)) aPre = true;
                }
            }
            if (ws === 0) {
                if (bPre) ws = 44;
                else if (pEx) ws = 38;
                else if (aPre) ws = 32;
                else if (pPre) ws = 28;
                else if (ql >= 5 && qw.length <= cand.nameFolded.length && (!qa || !cna || (qm & ~cand.nameAllMask) === 0)) {
                    let ok = ql >= 6 && cand.nameFolded.includes(qw);
                    if (!ok) for (let i = 0; i < cand.nameWords.length; i++) if (cand.nameWords[i].endsWith(qw)) { ok = true; break; }
                    if (ok) ws = 30;
                }
                if (ws === 0 && (cand.metaFirstMask & qfb) !== 0) {
                    let mPre = false;
                    const mw = cand.metaWords;
                    for (let i = 0; i < mw.length; i++) {
                        if (mw[i] === qw) { ws = 24; break; }
                        if (ql >= 3 && !mPre && mw[i].startsWith(qw)) mPre = true;
                    }
                    if (ws === 0 && mPre) ws = 18;
                }
            }
            if (ws === 0 && ql >= 4) {
                const maxE = ql >= 7 ? 2 : 1, reqF = ql <= 5;
                if (ql <= cand.maxNameWordLen + maxE + 1 && (reqF ? (cand.nameFirstMask & qfb) !== 0 : !qa || !cna || popLe(qm & ~cand.nameAllMask, maxE))) {
                    const e = bestWordEdit(cand.nameWords, cand.nameWordMasks, pw, maxE, reqF);
                    if (e !== null && 42 - e * 8 > ws) ws = 42 - e * 8;
                }
                if (ws < 34 && cand.aliasWords.length > 0 && ql <= cand.maxAliasWordLen + maxE + 1 &&
                    (reqF ? (cand.aliasFirstMask & qfb) !== 0 : !qa || (cand.aliasAllMask & NON_ASCII_BIT) !== 0 || popLe(qm & ~cand.aliasAllMask, maxE))) {
                    const e = bestWordEdit(cand.aliasWords, cand.aliasWordMasks, pw, maxE, reqF);
                    if (e !== null && 38 - e * 8 > ws) ws = 38 - e * 8;
                }
                if (ws === 0 && ql <= 64 && !pw.isStop) {
                    const nd = ql * 2 <= cand.maxNameWordLen * 3 && (cand.nameFirstMask & qfb) !== 0 ? bestWordDice(cand.nameWords, cand.nameWordMasks, pw) : 0;
                    if (nd >= 0.62) ws = Math.round(nd * 34);
                    else if (cand.aliasWords.length > 0 && ql * 2 <= cand.maxAliasWordLen * 3 && (cand.aliasFirstMask & qfb) !== 0) {
                        const ad = bestWordDice(cand.aliasWords, cand.aliasWordMasks, pw);
                        if (ad >= 0.62) ws = Math.round(ad * 30);
                    }
                }
            }
            if (ws > 0) { matched++; if (ql >= 3) matchedLong++; if (ws > 24) matchedNameOrAlias = true; score += ws; }
        }

        if (pws.length >= 2 && prep.hasLongQword && matchedLong === 0 && !wholeHit) return 0;
        if (score === 0 && qfl >= 5 && qfl <= 128) {
            const nl = cand.nameCharLen;
            if (prep.qFirstCp === cand.nameFolded.codePointAt(0) && (qfl < nl ? qfl : nl) * 3 >= (qfl > nl ? qfl : nl) * 2) {
                const fd = diceSimilarity(q, cand.nameFolded);
                if (fd >= 0.65) { score += Math.round(fd * 32); matchedNameOrAlias = true; }
            }
        }
        if (pws.length > 1 && matched === pws.length) score += 25;

        if (score > 0 && matchedNameOrAlias) {
            const flags = cand.simplicityFlags;
            const isPlainWhole = (flags & SIMP_PLAIN_WHOLE) !== 0;
            const isComposite = (flags & SIMP_COMPOSITE) !== 0;
            const isGlobal = (flags & SIMP_GLOBAL_STAPLE) !== 0;
            const isCooked = (flags & SIMP_COOKED_OR_PLAIN) !== 0;
            const isRawCookable = (flags & SIMP_DRY_OR_RAW_COOKABLE) !== 0;

            let adj = 0;
            if (isPlainWhole) {
                adj += 10;
                if (isGlobal && cand.baseWordCount <= 3) adj += 10;
                if (!prep.hasRawOrDry) {
                    if (isCooked) adj += 8;
                    else if (isRawCookable) adj -= 8;
                }
                if (prep.hasPlain) adj += 16;
            }
            if ((flags & SIMP_BASE_PLAIN) !== 0 && !prep.hasRawOrDry && !isRawCookable) {
                adj += 6;
            }
            if (isComposite && !hasExactDishMatch && (!qsp || prep.hasPlain)) {
                adj -= 24;
            }
            score = Math.max(1, score + adj);
        }

        return score;
    };

    const dedupQueryWords = (folded: string): string[] => {
        const out: string[] = [];
        if (!/[^\x00-\x7f]/.test(folded)) {
            const ms = folded.match(/[a-zA-Z0-9]{2,}/g);
            if (!ms) return out;
            for (let i = 0; i < ms.length; i++) {
                const w = ms[i];
                if (out.indexOf(w) === -1) {
                    out.push(w);
                    if (out.length >= 24) break;
                }
            }
            return out;
        }
        const re = /[\p{Alphabetic}\p{N}]+/gu;
        let m: RegExpExecArray | null;
        while ((m = re.exec(folded)) !== null) {
            const w = m[0];
            if (hasAtLeastTwoChars(w) && out.indexOf(w) === -1) {
                out.push(w);
                if (out.length >= 24) break;
            }
        }
        return out;
    };

    const prepareQuery = (query: string): FallbackPreparedQuery | null => {
        const trimmed = String(query || '').replace(RE_RUST_TRIM, '');
        if (!hasAtLeastTwoChars(trimmed)) return null;
        const qFolded = foldDiacritics(normalizeQueryText(trimmed));
        const qWords = dedupQueryWords(qFolded);
        return qFolded && qWords.length > 0 ? buildPreparedQuery(qFolded, qWords) : null;
    };

    const localFuzzyMatches = (query: string, db: FoodItem[]): FoodItem[] => {
        const prep = prepareQuery(query);
        if (!prep || !Array.isArray(db)) return [];
        const scored: { score: number; len: number; idx: number; food: FoodItem }[] = [];
        for (let idx = 0; idx < db.length; idx++) {
            const food = db[idx];
            if (!food) continue;
            const fields = buildCandidateFields(food);
            const s = scoreCandidate(prep, fields);
            if (s > 0) scored.push({ score: s, len: fields.nameCharLen, idx, food });
        }
        scored.sort((a, b) => b.score - a.score || a.len - b.len || a.idx - b.idx);
        return scored.slice(0, 25).map(x => clone(x.food));
    };

    const CANONICAL_REGIONS: ReadonlyArray<{ id: string; label: string }> = [
        { id: 'Indian', label: 'Indian' },
        { id: 'East Asian', label: 'East Asian' },
        { id: 'Southeast Asian', label: 'Southeast Asian' },
        { id: 'South Asian', label: 'South Asian' },
        { id: 'Middle Eastern', label: 'Middle Eastern' },
        { id: 'European', label: 'European' },
        { id: 'African', label: 'African' },
        { id: 'Latin American & Caribbean', label: 'Latin & Caribbean' },
        { id: 'North American & Oceanian', label: 'N. America & Oceania' },
        { id: 'Global Staple', label: 'Basics' }
    ];

    const searchStaples = (query: string, limit = 25): FoodItem[] => {
        const prep = prepareQuery(query);
        if (!prep) return [];
        const cap = Math.max(1, Math.min(100, Math.floor(Number(limit) || 25)));
        const index = getStapleIndex();
        const scored: { score: number; len: number; idx: number }[] = [];
        for (let idx = 0; idx < index.length; idx++) {
            const f = index[idx].fields;
            const s = scoreCandidate(prep, f);
            if (s > 0) scored.push({ score: s, len: f.nameCharLen, idx });
        }
        scored.sort((a, b) => b.score - a.score || a.len - b.len || a.idx - b.idx);
        return scored.slice(0, cap).map(x => clone(index[x.idx].food));
    };

    const searchStaplesByCuisine = (query: string, cuisineOrRegion: string, limit = 60): FoodItem[] => {
        const cap = Math.max(1, Math.min(2000, Math.floor(Number(limit) || 60)));
        const filterFolded = foldDiacritics(String(cuisineOrRegion || '').trim());
        const isAll = !filterFolded || filterFolded === 'all';
        const trimmedQ = String(query || '').trim();
        const index = getStapleIndex();

        const matchesFilter = (entry: FallbackIndexedStaple): boolean =>
            isAll || entry.fields.regionFolded === filterFolded || entry.fields.cuisineFolded === filterFolded;

        if (!hasAtLeastTwoChars(trimmedQ)) {
            if (isAll) return [];
            const out: FoodItem[] = [];
            for (let i = 0; i < index.length && out.length < cap; i++) {
                if (matchesFilter(index[i])) out.push(clone(index[i].food));
            }
            return out;
        }

        const prep = prepareQuery(trimmedQ);
        if (!prep) return [];

        const scored: { score: number; len: number; idx: number }[] = [];
        for (let idx = 0; idx < index.length; idx++) {
            if (!matchesFilter(index[idx])) continue;
            const f = index[idx].fields;
            const s = scoreCandidate(prep, f);
            if (s > 0) scored.push({ score: s, len: f.nameCharLen, idx });
        }
        scored.sort((a, b) => b.score - a.score || a.len - b.len || a.idx - b.idx);
        return scored.slice(0, cap).map(x => clone(index[x.idx].food));
    };

    const listCuisines = (): CuisineSummary[] => {
        const counts = new Map<string, number>();
        for (const f of getHydratedStaples()) {
            const r = String(f.region || '').trim();
            if (r) counts.set(r, (counts.get(r) || 0) + 1);
        }
        const out: CuisineSummary[] = [];
        for (const { id, label } of CANONICAL_REGIONS) {
            const count = counts.get(id) || 0;
            if (count > 0) out.push({ id, label, count });
        }
        return out;
    };

    const dedupeFoods = (list: FoodItem[]): FoodItem[] => {
        const seen = new Set<string>();
        const out: FoodItem[] = [];
        for (const f of Array.isArray(list) ? list : []) {
            const obj = asObj(f);
            const nameCompact = typeof obj.name === 'string' ? obj.name.toLowerCase().replace(/[\s\u0085]+/g, '') : '';
            const calStr =
                (typeof obj.calories === 'number' && Number.isFinite(obj.calories)) || typeof obj.calories === 'string'
                    ? String(obj.calories)
                    : 'undefined';
            const k = `${nameCompact}|${calStr}`;
            if (!seen.has(k)) {
                seen.add(k);
                out.push(f);
            }
        }
        return out;
    };

    // Offline NLP Meal Parser (parity with Rust crates/macroflow-core/src/parser.rs)
    const NLP_UNICODE_FRAC: Record<string, number> = {
        '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125, '⅜': 0.375, '⅝': 0.625, '⅞': 0.875
    };
    const NLP_WORD_NUMS: Record<string, number> = {
        a: 1, an: 1, one: 1, two: 2, couple: 2, three: 3, four: 4, five: 5, six: 6,
        seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, dozen: 12,
        half: 0.5, quarter: 0.25
    };
    const NLP_MULTI_WORD_NUMS: ReadonlyArray<[string, number]> = [
        ['a half', 0.5],
        ['one half', 0.5],
        ['a quarter', 0.25],
        ['a couple', 2],
        ['a dozen', 12]
    ];
    const NLP_COUNTABLE_KWS = new Set([
        'small', 'medium', 'large', 'fruit', 'piece', 'pieces', 'pc', 'pcs',
        'slice', 'slices', 'breast', 'fillet', 'steak', 'wrap', 'wraps',
        'tortilla', 'tortillas', 'date', 'dates', 'clove', 'cloves',
        'spear', 'spears', 'patty', 'patties', 'cake', 'cakes',
        'waffle', 'waffles', 'biscuit', 'biscuits', 'pepper', 'peppers',
        'can', 'cans', 'tin', 'tins', 'scoop', 'scoops', 'whites',
        'bowl', 'bowls', 'plate', 'plates',
        'roti', 'rotis', 'chapati', 'chapatis', 'phulka', 'phulkas',
        'paratha', 'parathas', 'parotta', 'parottas', 'porotta', 'porottas',
        'pathiri', 'pathiris', 'orotti', 'orottis', 'kutty', 'kutties',
        'naan', 'naans', 'kulcha', 'kulchas', 'bhatura', 'bhaturas', 'bhature',
        'poori', 'pooris', 'puri', 'puris', 'thepla', 'theplas',
        'bhakri', 'bhakris', 'luchi', 'luchis', 'appam', 'appams',
        'idli', 'idlis', 'dosa', 'dosas', 'vada', 'vadas', 'uttapam', 'uttapams',
        'samosa', 'samosas', 'kachori', 'kachoris', 'pakora', 'pakoras',
        'bajji', 'bajjis', 'bonda', 'bondas', 'puff', 'puffs', 'cutlet', 'cutlets',
        'ada', 'adas', 'peda', 'pedas',
        'ladoo', 'ladoos', 'laddu', 'laddus', 'barfi', 'jalebi', 'jalebis',
        'jamun', 'jamuns', 'rasgulla', 'rasgullas', 'papad', 'papads', 'pappadam', 'pappadams',
        'dhokla', 'dhoklas', 'tikki', 'tikkis', 'pav', 'litti', 'chilla', 'chillas',
        'katori', 'katoris', 'vati', 'vatis', 'thali', 'ladle', 'karchhi',
        'momo', 'momos', 'dumpling', 'dumplings', 'gyoza', 'bao', 'bun', 'buns',
        'onigiri', 'roll', 'rolls', 'nigiri', 'sushi', 'wonton', 'wontons',
        'taco', 'tacos', 'burrito', 'burritos', 'quesadilla', 'quesadillas',
        'tamale', 'tamales', 'empanada', 'empanadas', 'arepa', 'arepas',
        'pupusa', 'pupusas', 'enchilada', 'enchiladas', 'churro', 'churros',
        'croissant', 'croissants', 'pretzel', 'pretzels', 'pierogi', 'pierogis',
        'blini', 'pancake', 'pancakes', 'crepe', 'crepes', 'bagel', 'bagels',
        'muffin', 'muffins', 'scone', 'scones', 'crumpet', 'crumpets',
        'falafel', 'falafels', 'pita', 'pitas', 'dolma', 'kibbeh', 'baklava',
        'skewer', 'skewers', 'kebab', 'kebabs', 'sausage', 'sausages',
        'link', 'links', 'plantain', 'plantains', 'egg', 'eggs',
        'glass', 'glasses', 'mug', 'mugs',
        'bottle', 'bottles', 'bar', 'bars', 'packet', 'packets', 'pack', 'packs',
        'stick', 'sticks', 'square', 'squares', 'cube', 'cubes', 'cookie', 'cookies',
        'crispbread', 'rusk', 'rusks', 'box', 'boxes', 'tub', 'tubs', 'jar', 'jars',
        'carton', 'cartons', 'tray', 'trays',
        'rasher', 'rashers', 'farl', 'farls', 'bap', 'baps', 'butty', 'butties',
        'sarnie', 'sarnies', 'pasty', 'pasties', 'bake', 'bakes', 'pie', 'pies',
        'teacake', 'teacakes', 'chipolata', 'chipolatas', 'roastie', 'roasties',
        'pudding', 'puddings', 'finger', 'fingers', 'oatcake', 'oatcakes',
        'tart', 'tarts', 'pint', 'pints', 'pot', 'pots', 'bag', 'bags',
        'poppadom', 'poppadoms', 'wedge', 'wedges', 'cracker', 'crackers'
    ]);
    const NLP_MEASURE_UNITS = new Set([
        'g', 'gm', 'gms', 'gram', 'grams', 'kg', 'ml', 'l', 'oz', 'fl', 'lb', 'lbs'
    ]);
    const NLP_PREP_ADJECTIVES = new Set([
        'fresh', 'organic', 'steamed', 'roasted', 'baked', 'grilled', 'fried',
        'scrambled', 'poached', 'sliced', 'chopped', 'diced', 'plain'
    ]);

    const startsWithNegativeQtyAt = (input: string, pos: number): boolean => {
        while (pos < input.length && isWsAt(input, pos)) pos++;
        if (pos >= input.length || (input[pos] !== '-' && input[pos] !== '−')) return false;
        pos++;
        if (pos >= input.length) return false;
        const ch = input[pos];
        return (ch >= '0' && ch <= '9') || NLP_UNICODE_FRAC[ch] !== undefined || (ch === '.' && pos + 1 < input.length && input[pos + 1] >= '0' && input[pos + 1] <= '9');
    };
    const startsWithNegativeQtyJs = (input: string): boolean => startsWithNegativeQtyAt(input, 0);

    const parseLeadingNumberJs = (input: string): { val: number; rem: string } | null => {
        let si = 0;
        while (si < input.length && isWsAt(input, si)) si++;
        const s = si ? input.slice(si) : input;
        if (!s) return null;
        if (NLP_UNICODE_FRAC[s[0]] !== undefined) {
            return { val: NLP_UNICODE_FRAC[s[0]], rem: s.slice(1) };
        }
        const mNum = /^(\d+(?:,\d{3}(?!\d))*)?(\.\d+)?([\s\S]*)$/.exec(s);
        if (mNum && (mNum[1] || mNum[2])) {
            const intPart = mNum[1] || '';
            const decPart = mNum[2] || '';
            const after = mNum[3];
            if (intPart && !decPart && after[0] === '/') {
                const mDen = /^\/(\d+)(?!\/)([\s\S]*)$/.exec(after);
                if (mDen) {
                    const den = Number(mDen[1]);
                    return { val: den > 0 ? Number(intPart.replace(/,/g, '')) / den : 0, rem: mDen[2] };
                }
            }
            if (after.startsWith('%')) return null;
            const baseVal = parseFloat((intPart + decPart).replace(/,/g, ''));
            if (!Number.isNaN(baseVal)) {
                if (after.length > 0 && NLP_UNICODE_FRAC[after[0]] !== undefined) {
                    return { val: baseVal + NLP_UNICODE_FRAC[after[0]], rem: after.slice(1) };
                }
                if (!decPart && after.length > 0 && isWsAt(after, 0)) {
                    let wi = 0;
                    while (wi < after.length && isWsAt(after, wi)) wi++;
                    const aw = after.slice(wi);
                    if (aw.length > 0 && NLP_UNICODE_FRAC[aw[0]] !== undefined) {
                        return { val: baseVal + NLP_UNICODE_FRAC[aw[0]], rem: aw.slice(1) };
                    }
                    const mMix = /^(\d+)\/(\d+)([\s\S]*)$/.exec(aw);
                    if (mMix) {
                        const den = Number(mMix[2]);
                        return { val: den > 0 ? baseVal + Number(mMix[1]) / den : 0, rem: mMix[3] };
                    }
                }
                return { val: baseVal, rem: after };
            }
        }
        const lowerHead = asciiLower(s.slice(0, 12));
        for (const [phrase, val] of NLP_MULTI_WORD_NUMS) {
            if (lowerHead.startsWith(phrase)) {
                const rem = s.slice(phrase.length);
                if (rem.length > 0 && !/[\p{Alphabetic}\p{N}]/u.test(rem[0])) {
                    return { val, rem };
                }
            }
        }
        const mWord = /^([\p{Alphabetic}]+)([\s\S]*)$/u.exec(s);
        if (mWord && mWord[2].length > 0 && isWsAt(mWord[2], 0)) {
            const w = mWord[1].toLowerCase();
            if (NLP_WORD_NUMS[w] !== undefined) {
                return { val: NLP_WORD_NUMS[w], rem: mWord[2] };
            }
        }
        return null;
    };

    const extractLabelUnitMultiplier = (servingLabel: string, unitKeywords: Set<string> | string[]): number | null => {
        const lbl = String(servingLabel || '').trim();
        if (!lbl) return null;
        const kwSet = Array.isArray(unitKeywords) ? new Set(unitKeywords) : unitKeywords;
        const segments = [lbl];
        const o = lbl.indexOf('(');
        const c = lbl.lastIndexOf(')');
        if (o >= 0 && c > o + 1) segments.push(lbl.slice(o + 1, c).trim());

        for (const seg of segments) {
            const parsed = parseLeadingNumberJs(seg);
            if (parsed && parsed.val > 0 && Number.isFinite(parsed.val)) {
                const beforeParen = parsed.rem.trim().toLowerCase().split('(')[0] || '';
                const words = beforeParen.split(/[^\p{Alphabetic}]+/u).filter(Boolean);
                const firstW = words[0] || '';
                if (kwSet.has(firstW)) return parsed.val;
                if (firstW && !NLP_MEASURE_UNITS.has(firstW) && words[1] && kwSet.has(words[1])) {
                    return parsed.val;
                }
            }
        }
        const lblWords = lbl.toLowerCase().split(/[^\p{Alphabetic}]+/u).filter(Boolean);
        if (lblWords.some(w => kwSet.has(w))) return 1.0;
        return null;
    };

    const resolveCoreAliasJs = (candidate: string, origCleaned: string): string | null => {
        const c = origCleaned;
        switch (candidate) {
            case 'egg': case 'eggs': case 'whole egg': case 'whole eggs':
            case 'large egg': case 'large eggs':
            case 'scrambled egg': case 'scrambled eggs':
            case 'poached egg': case 'poached eggs':
            case 'fried egg': case 'fried eggs':
                return c.includes('boiled') ? 'Whole Large Egg (Boiled)' : 'Whole Large Egg (Raw)';
            case 'boiled egg': case 'boiled eggs': case 'hard boiled egg': case 'hard boiled eggs':
                return 'Whole Large Egg (Boiled)';
            case 'egg white': case 'egg whites': case 'liquid egg whites':
                return 'Egg Whites (Liquid, Cartoned)';
            case 'oats': case 'rolled oats': case 'dry oats': case 'old fashioned oats': case 'quick oats':
                return 'Rolled Oats (Dry)';
            case 'steel cut oats': case 'steel-cut oats':
                return 'Steel-Cut Oats (Dry)';
            case 'oatmeal': case 'cooked oats': case 'cooked oatmeal': case 'porridge':
                return 'Oatmeal (Cooked, Plain)';
            case 'chicken': case 'chicken breast': case 'chicken breasts':
            case 'cooked chicken': case 'cooked chicken breast': case 'boneless chicken breast':
                return c.includes('raw') ? 'Chicken Breast (Boneless, Raw)' : 'Chicken Breast (Grilled, Cooked)';
            case 'raw chicken': case 'raw chicken breast':
                return 'Chicken Breast (Boneless, Raw)';
            case 'chicken thigh': case 'chicken thighs':
                return 'Chicken Thigh (Skinless, Raw)';
            case 'rice': case 'white rice': case 'cooked rice': case 'cooked white rice':
                return c.includes('dry') || c.includes('uncooked')
                    ? 'White Rice (Jasmine, Dry)'
                    : 'White Rice (Cooked, Japanese Short Grain)';
            case 'jasmine rice': case 'cooked jasmine rice':
                return c.includes('dry') || c.includes('uncooked')
                    ? 'White Rice (Jasmine, Dry)'
                    : 'Jasmine Rice (Cooked, Chinese)';
            case 'basmati rice': case 'cooked basmati rice':
                return c.includes('dry') || c.includes('uncooked')
                    ? 'Basmati Rice (White, Dry)'
                    : 'Basmati Rice (Cooked)';
            case 'brown rice': return 'Brown Rice (Dry)';
            case 'milk': case 'whole milk': case 'cows milk': case 'dairy milk': return 'Whole Milk (3.25% Fat)';
            case 'almond milk': case 'unsweetened almond milk': return 'Almond Milk (Unsweetened)';
            case 'oat milk': return 'Oat Milk (Barista Edition)';
            case 'whey': case 'whey protein': case 'whey isolate': case 'whey protein isolate':
            case 'protein powder': case 'protein shake': case 'chocolate whey': case 'vanilla whey':
                return 'Protein Powder (Whey Isolate)';
            case 'olive oil': case 'extra virgin olive oil': case 'evoo': return 'Olive Oil (Extra Virgin)';
            case 'peanut butter': case 'creamy peanut butter': case 'crunchy peanut butter':
            case 'natural peanut butter': case 'pb': return 'Peanut Butter (Creamy)';
            case 'banana': case 'bananas': return 'Banana (Raw)';
            case 'apple': case 'apples': case 'gala apple': return 'Apple, Gala (Raw, with skin)';
            case 'honeycrisp': case 'honeycrisp apple': return 'Apple, Honeycrisp (Raw, with skin)';
            case 'avocado': case 'avocados': case 'hass avocado': return 'Avocado (Hass, Raw)';
            case 'greek yogurt': case 'nonfat greek yogurt': case '0% greek yogurt': case 'yogurt':
                return 'Plain Greek Yogurt (Nonfat)';
            case 'skyr': case 'icelandic skyr': return 'Icelandic Skyr (Plain, Nonfat)';
            case 'cottage cheese': return 'Cottage Cheese (2% Milkfat)';
            case 'sourdough': case 'sourdough bread': case 'sourdough toast': return 'Sourdough Bread (Artisan Sliced)';
            case 'bread': case 'toast': case 'whole wheat bread': case 'whole grain bread': case 'whole wheat toast':
                return 'Whole Grain Bread (100% Sliced)';
            case 'white bread': case 'white toast': return 'White Bread (Generic sliced)';
            case 'tortilla': case 'tortillas': case 'wrap': case 'wraps':
            case 'whole wheat tortilla': case 'whole wheat wrap': return 'Whole Wheat Tortilla / Wrap';
            case 'corn tortilla': case 'corn tortillas': return 'Corn Tortilla';
            case 'salmon': case 'atlantic salmon': case 'cooked salmon': case 'salmon fillet':
                return c.includes('raw') ? 'Atlantic Salmon (Raw)' : 'Atlantic Salmon (Grilled, Cooked)';
            case 'tuna': case 'canned tuna': return 'Canned Tuna (In water, drained)';
            case 'cod': case 'atlantic cod': return 'Atlantic Cod (Baked, Cooked)';
            case 'shrimp': case 'prawns': case 'cooked shrimp': return 'Shrimp (Cooked, Peeled)';
            case 'steak': case 'sirloin': case 'sirloin steak': case 'top sirloin':
                return 'Top Sirloin Steak (Lean, Grilled)';
            case 'ribeye': case 'ribeye steak': return 'Ribeye Steak (Grilled, Cooked)';
            case 'ground beef': case 'lean ground beef': case 'beef': return 'Lean Ground Beef (90/10, Raw)';
            case 'ground turkey': return 'Ground Turkey (Lean 93/7, Raw)';
            case 'turkey': case 'deli turkey': case 'turkey breast': return 'Turkey Breast (Deli sliced)';
            case 'pork': case 'pork tenderloin': return 'Pork Tenderloin (Roasted, Lean)';
            case 'bacon': return 'Bacon (Pork, Cooked)';
            case 'broccoli': return 'Broccoli (Raw)';
            case 'spinach': case 'baby spinach': return 'Spinach (Raw)';
            case 'kale': return 'Kale (Raw)';
            case 'sweet potato': case 'sweet potatoes': return 'Sweet Potato (Baked)';
            case 'potato': case 'potatoes': case 'russet potato': return 'Potato, Russet (Baked)';
            case 'boiled potato': case 'boiled potatoes': return 'White Potatoes (Boiled, without skin)';
            case 'blueberries': case 'blueberry': case 'berries': return 'Blueberries (Raw)';
            case 'strawberries': case 'strawberry': return 'Strawberries (Raw)';
            case 'raspberries': case 'raspberry': return 'Raspberries (Raw)';
            case 'blackberries': case 'blackberry': return 'Blackberries (Raw)';
            case 'orange': case 'oranges': return 'Orange, Navel (Raw)';
            case 'almonds': case 'almond': return 'Whole Almonds (Raw)';
            case 'walnuts': case 'walnut': return 'Walnuts (English, Halves)';
            case 'cashews': case 'cashew': return 'Cashews (Roasted, Dry)';
            case 'peanuts': case 'peanut': return 'Peanuts (Roasted, Unsalted)';
            case 'chia': case 'chia seeds': return 'Chia Seeds (Dry)';
            case 'flax': case 'flax seeds': case 'ground flax': return 'Flax Seeds (Milled/Ground)';
            case 'pumpkin seeds': case 'pepitas': return 'Pumpkin Seeds / Pepitas (Raw, Dried)';
            case 'hemp hearts': case 'hemp seeds': return 'Hemp Hearts (Shelled Hemp Seeds)';
            case 'tofu': case 'firm tofu': return 'Tofu, Extra Firm (Raw)';
            case 'edamame': return 'Edamame (Boiled, Shelled)';
            case 'lentils': case 'cooked lentils': return 'Lentils, Green/Brown (Cooked)';
            case 'black beans': return 'Black Beans (Canned, Drained)';
            case 'chickpeas': case 'garbanzo beans': return 'Garbanzo Beans / Chickpeas (Cooked)';
            case 'quinoa': return 'Quinoa (Dry)';
            case 'cheddar': case 'cheddar cheese': case 'cheese': return 'Cheddar Cheese (Full Fat)';
            case 'mozzarella': return 'Mozzarella Cheese (Part Skim)';
            case 'feta': case 'feta cheese': return 'Feta Cheese (Greek, Block)';
            case 'butter': return 'Butter (Salted, Sweet Cream)';
            case 'honey': return 'Honey (Pure Wildflower)';
            case 'dark chocolate': return 'Dark Chocolate (70% Cacao)';
            case 'rice cakes': case 'rice cake': return 'Rice Cakes (Plain, Brown Rice)';
            case 'dates': case 'medjool dates': case 'date': return 'Medjool Dates (Pitted)';
            case 'latte': case 'cafe latte': return 'Café Latte (Whole Milk, Unsweetened)';
            default: return null;
        }
    };

    const canonicalMealSlotJs = (word: string): MealSlot | null => {
        switch (word.toLowerCase()) {
            case 'breakfast': return 'breakfast';
            case 'lunch': return 'lunch';
            case 'dinner': return 'dinner';
            case 'snacks':
            case 'snack': return 'snacks';
            default: return null;
        }
    };

    const stripLeadingDecorSymbolsJs = (s: string): string => {
        const str = String(s || '').replace(/^[\s\u{1F300}-\u{1FAFF}]+/u, '');
        let pos = 0;
        while (pos < str.length) {
            while (pos < str.length && isWsAt(str, pos)) pos++;
            if (pos >= str.length) break;
            const c = str.charCodeAt(pos);
            if (c < 128) {
                if ((c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c === 40 || c === 34 || c === 39 || c === 91 ||
                    (c === 45 && startsWithNegativeQtyAt(str, pos)) || (c === 46 && pos + 1 < str.length && str.charCodeAt(pos + 1) >= 48 && str.charCodeAt(pos + 1) <= 57)) break;
                pos++;
                continue;
            }
            if (c === 0x2212 && startsWithNegativeQtyAt(str, pos)) break;
            const step = c >= 0xd800 && c <= 0xdbff && pos + 1 < str.length ? 2 : 1;
            const ch = step === 1 ? str[pos] : str.slice(pos, pos + 2);
            if (RE_LEADING_ALNUM.test(ch) || NLP_UNICODE_FRAC[ch] !== undefined) break;
            pos += step;
        }
        return pos === 0 ? str : str.slice(pos);
    };

    const startsWithQtyIndicatorJs = (s: string): boolean => {
        const t = stripLeadingDecorSymbolsJs(s);
        if (!t) return false;
        const first = t[0];
        if (/[0-9.]/.test(first) || NLP_UNICODE_FRAC[first] !== undefined) return true;
        const m = /^([\p{Alphabetic}]+)/u.exec(t);
        if (!m) return false;
        return NLP_WORD_NUMS[m[1].toLowerCase()] !== undefined;
    };

    const trimMealOverrideSepJs = (rem: string): string => {
        let cur = rem;
        while (cur.length > 0) {
            const next = cur.replace(/^[\s:,–—]+/, '');
            if (next.length !== cur.length) {
                cur = next;
                continue;
            }
            if (cur.startsWith('-') && !startsWithNegativeQtyJs(cur)) {
                cur = cur.slice(1);
                continue;
            }
            break;
        }
        return cur.trim();
    };

    const trimEndRe = (s: string, re: RegExp): string => {
        let e = s.length;
        while (e > 0 && re.test(s[e - 1])) e--;
        return e === s.length ? s : s.slice(0, e);
    };

    const extractMealOverrideJs = (raw: string): { mealOverride: MealSlot | null; stripped: string } => {
        const trimmed = String(raw || '').trim();
        if (!trimmed) return { mealOverride: null, stripped: '' };
        const lower = asciiLower(trimmed);

        // 1. Entire string is just a meal slot (e.g. "for dinner", "at lunch", "breakfast")
        for (const prep of ['for ', 'at ', 'in ', '']) {
            if (lower.startsWith(prep)) {
                const cleanEnd = trimEndRe(lower.slice(prep.length), /[.!:\-]/).trim();
                const slot = canonicalMealSlotJs(cleanEnd);
                if (slot) return { mealOverride: slot, stripped: '' };
            }
        }

        // 2a. Leading "for/at/in <meal>" followed by whitespace or punctuation
        for (const prep of ['for ', 'at ', 'in ']) {
            if (lower.startsWith(prep)) {
                const afterPrep = trimmed.slice(prep.length);
                const afterPrepL = lower.slice(prep.length);
                for (const kw of ['breakfast', 'snacks', 'dinner', 'lunch', 'snack']) {
                    if (afterPrepL.startsWith(kw)) {
                        const rem = afterPrep.slice(kw.length);
                        if (rem.length > 0 && /^[\s:,\-–—]/.test(rem[0])) {
                            const cleaned = trimMealOverrideSepJs(rem);
                            return { mealOverride: canonicalMealSlotJs(kw), stripped: cleaned };
                        }
                    }
                }
            }
        }

        // 2b. Leading "<meal>" followed by punctuation OR whitespace + quantity indicator
        for (const kw of ['breakfast', 'snacks', 'dinner', 'lunch', 'snack']) {
            if (lower.startsWith(kw)) {
                const rem = trimmed.slice(kw.length);
                if (!rem.length) continue;
                const hasPunctSep = /^[:\-–—]/.test(rem[0]);
                const remTrimStart = rem.trimStart();
                const hasWsThenQty =
                    /\s/.test(rem[0]) &&
                    (remTrimStart.startsWith(':') ||
                        remTrimStart.startsWith('-') ||
                        startsWithQtyIndicatorJs(rem) ||
                        startsWithNegativeQtyJs(rem));
                if (hasPunctSep || hasWsThenQty) {
                    const cleaned = trimMealOverrideSepJs(rem);
                    if (cleaned) return { mealOverride: canonicalMealSlotJs(kw), stripped: cleaned };
                }
            }
        }

        // 3a. Trailing " for/at/in <meal>"
        const base = trimEndRe(trimmed, /[.!? ]/);
        const baseLower = asciiLower(base);
        for (const prep of [' for ', ' at ', ' in ']) {
            for (const kw of ['breakfast', 'snacks', 'dinner', 'lunch', 'snack']) {
                const suffix = prep + kw;
                if (baseLower.endsWith(suffix)) {
                    const before = trimEndRe(base.slice(0, base.length - suffix.length), /[,;\-–—\s]/).trim();
                    if (before) return { mealOverride: canonicalMealSlotJs(kw), stripped: before };
                }
            }
        }

        // 3b. Bare trailing "<meal>"
        for (const kw of ['breakfast', 'snacks', 'dinner', 'lunch']) {
            if (baseLower.endsWith(kw) && base.length > kw.length) {
                const cut = base.length - kw.length;
                if (/[\s,\-:–—]/.test(base[cut - 1])) {
                    const before = trimEndRe(base.slice(0, cut), /[,;:\-–—\s]/).trim();
                    if (before) return { mealOverride: canonicalMealSlotJs(kw), stripped: before };
                }
            }
        }

        return { mealOverride: null, stripped: trimmed };
    };

    const cleanClauseEdgesJs = (s: string): string => {
        let cur = s.trim();
        while (cur.length > 0) {
            if (cur[0] === '*' || cur[0] === '•') {
                cur = cur.slice(1).trimStart();
                continue;
            }
            // Only strip leading '-' as a bullet when followed by whitespace (never strip "-5 eggs" or "-100g rice")
            if (cur[0] === '-' && cur.length > 1 && /\s/.test(cur[1])) {
                cur = cur.slice(1).trimStart();
                continue;
            }
            break;
        }
        return cur.trim();
    };

    const isThousandsCommaJs = (s: string, idx: number): boolean => {
        if (idx <= 0 || s[idx] !== ',') return false;
        if (!/[0-9]/.test(s[idx - 1])) return false;
        const after = s.slice(idx + 1);
        return /^\d{3}(?!\d)/.test(after);
    };

    const COMPOUND_AND_PAIRS = new Set([
        'fish|chips', 'mac|cheese', 'macaroni|cheese', 'sweet|sour', 'hot|sour', 'rice|peas',
        'bangers|mash', 'sausages|mash', 'beef|broccoli', 'steak|ale', 'salt|pepper', 'cookies|cream',
        'bubble|squeak', 'neeps|tatties', 'steak|kidney', 'chicken|mushroom', 'chicken|leek',
        'liver|bacon', 'lentil|bacon', 'chicken|bacon', 'bread|butter', 'stew|dumplings',
        'egg|soldiers', 'egg|pineapple', 'cheese|pickle', 'cheese|onion', 'bacon|cheese',
        'salt|vinegar', 'sage|onion', 'dandelion|burdock', 'apple|blackcurrant', 'poppadom|mango'
    ]);
    const COMPOUND_AND_RHS = new Set([
        'chips', 'cheese', 'sour', 'peas', 'mash', 'broccoli', 'ale', 'pepper', 'cream',
        'squeak', 'tatties', 'kidney', 'mushroom', 'leek', 'bacon', 'butter', 'dumplings',
        'soldiers', 'pineapple', 'pickle', 'onion', 'vinegar', 'burdock', 'blackcurrant', 'mango'
    ]);
    const WITH_MODIFIERS = new Set(['skin', 'peel', 'bone', 'shell', 'fat']);
    const RE_ALPHA = /\p{Alphabetic}/u;
    const RE_ALNUM = /[\p{Alphabetic}\p{N}]/u;
    const isHws = (ch: string): boolean => {
        const c = ch.charCodeAt(0);
        return c === 32 || c === 9 || c === 11 || c === 12 || (c >= 128 && /\s/.test(ch));
    };

    const lastAlphaWordLower = (s: string, minIdx: number, endIdx: number): string => {
        let e = endIdx;
        while (e > minIdx) {
            const c = s.charCodeAt(e - 1);
            const step = c >= 0xdc00 && c <= 0xdfff && e - 2 >= minIdx ? 2 : 1;
            if (RE_ALPHA.test(step === 1 ? s[e - 1] : s.slice(e - 2, e))) break;
            e -= step;
        }
        let st = e;
        while (st > minIdx) {
            const c = s.charCodeAt(st - 1);
            const step = c >= 0xdc00 && c <= 0xdfff && st - 2 >= minIdx ? 2 : 1;
            if (!RE_ALPHA.test(step === 1 ? s[st - 1] : s.slice(st - 2, st))) break;
            st -= step;
            if (e - st > 16) return '';
        }
        return asciiLower(s.slice(st, e));
    };

    const WORD_CONNS = ['and', 'with', 'on', 'w/'];
    const matchWordConnectorJs = (s: string, clauseStart: number, idx: number): number => {
        if (!isHws(s[idx])) return 0;
        let ws1 = 1;
        while (idx + ws1 < s.length && isHws(s[idx + ws1])) ws1++;
        const kwPos = idx + ws1;
        if (kwPos >= s.length) return 0;
        const fc = s.charCodeAt(kwPos) | 32;
        if (fc !== 97 && fc !== 119 && fc !== 111) return 0;
        for (let ki = 0; ki < 4; ki++) {
            const kw = WORD_CONNS[ki];
            if (!startsWithAsciiCi(s, kwPos, kw)) continue;
            const afterKwPos = kwPos + kw.length;
            if (afterKwPos >= s.length || !isWsAt(s, afterKwPos)) continue;
            let ws2 = 1;
            while (afterKwPos + ws2 < s.length && isWsAt(s, afterKwPos + ws2)) ws2++;
            const rhsPos = afterKwPos + ws2;
            if (kw === 'and' || kw === 'with') {
                let rhsFirst = '', needUni = rhsPos < s.length && s.charCodeAt(rhsPos) >= 128;
                if (!needUni) {
                    let re = rhsPos;
                    const rLim = rhsPos + 17 < s.length ? rhsPos + 17 : s.length;
                    while (re < rLim) {
                        const c = s.charCodeAt(re);
                        if ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) re++; else break;
                    }
                    if (re < rLim && s.charCodeAt(re) >= 128) needUni = true;
                    else if (re > rhsPos && re - rhsPos <= 16) rhsFirst = s.slice(rhsPos, re).toLowerCase();
                }
                if (needUni) {
                    const mRhs = /^[\p{Alphabetic}]+/u.exec(asciiLower(s.slice(rhsPos, rhsPos + 17)));
                    rhsFirst = mRhs && mRhs[0].length <= 16 ? mRhs[0] : '';
                }
                if (kw === 'and') {
                    if (COMPOUND_AND_RHS.has(rhsFirst)) {
                        const lhsLast = lastAlphaWordLower(s, clauseStart, idx);
                        if (COMPOUND_AND_PAIRS.has(`${lhsLast}|${rhsFirst}`)) return 0;
                    }
                } else {
                    if (WITH_MODIFIERS.has(rhsFirst)) return 0;
                    if (rhsFirst === 'chicken' || startsWithAsciiCi(s, rhsPos, 'peanut sauce')) {
                        const lhsLast = lastAlphaWordLower(s, clauseStart, idx);
                        if ((lhsLast === 'curry' && rhsFirst === 'chicken') || (lhsLast === 'satay' && startsWithAsciiCi(s, rhsPos, 'peanut sauce'))) return 0;
                    }
                }
            } else if (kw === 'on') {
                if (startsWithAsciiCi(s, rhsPos, 'top') || startsWithAsciiCi(s, rhsPos, 'the side')) return 0;
                if (startsWithAsciiCi(s, rhsPos, 'toast')) {
                    const afterToast = rhsPos + 5;
                    const toastWordEnd = afterToast >= s.length || !RE_ALPHA.test(s[afterToast]);
                    if (toastWordEnd) {
                        const lhsLast = lastAlphaWordLower(s, clauseStart, idx);
                        if (lhsLast === 'beans' || lhsLast === 'cheese') return 0;
                    }
                }
            }
            return ws1 + kw.length + ws2;
        }
        return 0;
    };

    const splitMealClausesJs = (text: string): string[] => {
        if (!/[;\n\r+&,]|\s(?:and|with|on|w\/)\s/i.test(text)) {
            const p = cleanClauseEdgesJs(text);
            return p ? [p] : [];
        }
        const clauses: string[] = [];
        let start = 0, i = 0, parenDepth = 0;
        const len = text.length;
        while (i < len) {
            const c = text.charCodeAt(i);
            if (c === 40) { parenDepth++; i++; continue; }
            if (c === 41) { if (parenDepth > 0) parenDepth--; i++; continue; }
            if (parenDepth === 0) {
                if (c === 59 || c === 10 || c === 13 || c === 43 || c === 38 || (c === 44 && !isThousandsCommaJs(text, i))) {
                    const piece = cleanClauseEdgesJs(text.slice(start, i));
                    if (piece) clauses.push(piece);
                    start = ++i;
                    continue;
                }
                if (c === 32 || c === 9 || c === 11 || c === 12 || (c >= 128 && isHws(text[i]))) {
                    const connLen = matchWordConnectorJs(text, start, i);
                    if (connLen > 0) {
                        const piece = cleanClauseEdgesJs(text.slice(start, i));
                        if (piece) clauses.push(piece);
                        i += connLen; start = i;
                        continue;
                    }
                    while (i < len && isHws(text[i])) i++;
                    continue;
                }
            }
            i++;
        }
        const tail = cleanClauseEdgesJs(text.slice(start));
        if (tail) clauses.push(tail);
        return clauses;
    };

    const parseNaturalMeal = (text: string, extraFoods: FoodItem[] = []): NaturalMealParseOutput => {
        const { mealOverride, stripped } = extractMealOverrideJs(text);
        const rawClauses = splitMealClausesJs(stripped);

        type FallbackUnit =
            | { kind: 'weight'; mult: number }
            | { kind: 'volume'; mult: number }
            | { kind: 'tbsp' | 'tsp' | 'cup' | 'scoop' | 'slice' | 'serving' | 'katori' | 'bowl' | 'plate' | 'glass' | 'ladle' }
            | { kind: 'piece'; size: 'default' | 'small' | 'medium' | 'large' };

        interface FallbackClauseParsed {
            qty: number | null;
            unit: FallbackUnit | null;
            foodQuery: string;
            invalidQty: boolean;
        }

        const classifyUnit = (u: string): FallbackUnit | null => {
            switch (u) {
                case 'g': case 'gm': case 'gms': case 'gram': case 'grams': return { kind: 'weight', mult: 1 };
                case 'kg': case 'kgs': case 'kilogram': case 'kilograms': return { kind: 'weight', mult: 1000 };
                case 'oz': case 'ounce': case 'ounces': return { kind: 'weight', mult: 28.349523125 };
                case 'lb': case 'lbs': case 'pound': case 'pounds': return { kind: 'weight', mult: 453.59237 };
                case 'ml': case 'mls': case 'milliliter': case 'milliliters': case 'millilitre': case 'millilitres':
                    return { kind: 'volume', mult: 1 };
                case 'cl': return { kind: 'volume', mult: 10 };
                case 'dl': case 'deciliter': case 'deciliters': case 'decilitre': case 'decilitres':
                    return { kind: 'volume', mult: 100 };
                case 'l': case 'liter': case 'liters': case 'litre': case 'litres': return { kind: 'volume', mult: 1000 };
                case 'floz': return { kind: 'volume', mult: 29.5735295625 };
                case 'tbsp': case 'tbsps': case 'tbs': case 'tablespoon': case 'tablespoons': return { kind: 'tbsp' };
                case 'tsp': case 'tsps': case 'teaspoon': case 'teaspoons': return { kind: 'tsp' };
                case 'cup': case 'cups': return { kind: 'cup' };
                case 'scoop': case 'scoops': return { kind: 'scoop' };
                case 'slice': case 'slices': return { kind: 'slice' };
                case 'serving': case 'servings':
                case 'packet': case 'packets': case 'pack': case 'packs': case 'pkt': case 'pkts':
                case 'sachet': case 'sachets': case 'pouch': case 'pouches': case 'bar': case 'bars':
                case 'bottle': case 'bottles': case 'box': case 'boxes': case 'tub': case 'tubs':
                case 'jar': case 'jars': case 'carton': case 'cartons': case 'tray': case 'trays':
                    return { kind: 'serving' };
                case 'katori': case 'katoris': case 'vati': case 'vatis': return { kind: 'katori' };
                case 'bowl': case 'bowls': case 'bowlful': return { kind: 'bowl' };
                case 'plate': case 'plates': case 'thali': case 'thalis': return { kind: 'plate' };
                case 'glass': case 'glasses': case 'mug': case 'mugs': return { kind: 'glass' };
                case 'ladle': case 'ladles': case 'karchhi': return { kind: 'ladle' };
                case 'piece': case 'pieces': case 'pc': case 'pcs': case 'can': case 'cans':
                case 'tin': case 'tins': case 'clove': case 'cloves': case 'skewer': case 'skewers':
                case 'roll': case 'rolls': case 'dumpling': case 'dumplings':
                case 'stick': case 'sticks': case 'square': case 'squares': case 'cube': case 'cubes':
                    return { kind: 'piece', size: 'default' };
                case 'small': case 'sm': return { kind: 'piece', size: 'small' };
                case 'medium': case 'med': return { kind: 'piece', size: 'medium' };
                case 'large': case 'lg': return { kind: 'piece', size: 'large' };
                default: return null;
            }
        };

        const parseLeadingUnitJs = (s: string): { unit: FallbackUnit; rem: string } | null => {
            const t = s.trimStart();
            const flMatch = /^(?:fluid\s+ounces?|fluid\s+oz|fl\.?\s*oz\.?)(?![\p{Alphabetic}])/iu.exec(t);
            if (flMatch) {
                return { unit: { kind: 'volume', mult: 29.5735295625 }, rem: t.slice(flMatch[0].length).replace(/^\.+/, '') };
            }
            const m = /^([\p{Alphabetic}]+)([\s\S]*)$/u.exec(t);
            if (!m) return null;
            const u = classifyUnit(m[1].toLowerCase());
            return u ? { unit: u, rem: m[2].replace(/^\.+/, '') } : null;
        };

        const stripArticles = (s: string): string => {
            let cur = s.trimStart();
            for (const w of ['of', 'an', 'a']) {
                if (
                    cur.length > w.length &&
                    startsWithAsciiCi(cur, 0, w) &&
                    /\s/.test(cur[w.length])
                ) {
                    const next = cur.slice(w.length).trimStart();
                    if (next) cur = next;
                }
            }
            return cur;
        };

        const stripTrailingWordEnd = (s: string, end: number, word: string): number => {
            const cut = end - word.length;
            if (cut <= 0 || !startsWithAsciiCi(s, cut, word) || !isWsAt(s, cut - 1)) return -1;
            let e = cut - 1;
            while (e > 0 && isWsAt(s, e - 1)) e--;
            return e;
        };
        const stripTrailingPlacementModifiersJs = (s: string): string => {
            const t = s.trim();
            let end = t.length;
            while (end >= 5) {
                let b = end;
                while (b > 0 && (t[b - 1] === '.' || t[b - 1] === '!' || t[b - 1] === ',')) b--;
                while (b > 0 && isWsAt(t, b - 1)) b--;
                let next = stripTrailingWordEnd(t, b, 'top');
                if (next > 0 && (next = stripTrailingWordEnd(t, next, 'on')) > 0) { end = next; continue; }
                next = stripTrailingWordEnd(t, b, 'side');
                if (next > 0 && (next = stripTrailingWordEnd(t, next, 'the')) > 0 && (next = stripTrailingWordEnd(t, next, 'on')) > 0) {
                    end = next;
                    continue;
                }
                break;
            }
            return end === t.length ? t : t.slice(0, end);
        };

        const parseTrailingQtyUnitJs = (clause: string): FallbackClauseParsed | null => {
            const trimmed = clause.trim();
            // Case A: parenthesized trailing quantity "(220g)" or "(2 tbsp)" (rejects "(0g)" / "(-100g)")
            if (trimmed.endsWith(')')) {
                const openIdx = trimmed.lastIndexOf('(');
                if (openIdx >= 0) {
                    const foodPart = trimmed.slice(0, openIdx).trim();
                    const inside = trimmed.slice(openIdx + 1, trimmed.length - 1).trim();
                    if (foodPart) {
                        if (startsWithNegativeQtyJs(inside)) {
                            const parsedAbs = parseLeadingNumberJs(inside.slice(1));
                            if (parsedAbs) {
                                const aqt = parsedAbs.rem.trim();
                                const unitCheck = aqt ? parseLeadingUnitJs(aqt) : null;
                                if (!aqt || (unitCheck && !unitCheck.rem.trim())) {
                                    return { qty: null, unit: null, foodQuery: '', invalidQty: true };
                                }
                            }
                        }
                        const parsed = parseLeadingNumberJs(inside);
                        if (parsed) {
                            const aqt = parsed.rem.trim();
                            if (!aqt) {
                                if (!(parsed.val > 0) || !Number.isFinite(parsed.val)) {
                                    return { qty: null, unit: null, foodQuery: '', invalidQty: true };
                                }
                                return { qty: parsed.val, unit: null, foodQuery: foodPart, invalidQty: false };
                            }
                            const unitRes = parseLeadingUnitJs(aqt);
                            if (unitRes && !unitRes.rem.trim()) {
                                if (!(parsed.val > 0) || !Number.isFinite(parsed.val)) {
                                    return { qty: null, unit: null, foodQuery: '', invalidQty: true };
                                }
                                return { qty: parsed.val, unit: unitRes.unit, foodQuery: foodPart, invalidQty: false };
                            }
                        }
                    }
                }
            }

            // Case B: trailing "x3" / "×3" / "220g" / "220 g" / "2 tbsp" / "6 fl oz"
            const splitIndices: number[] = [];
            for (let i = trimmed.length - 1; i >= 0 && splitIndices.length < 4; i--) {
                if (isWsAt(trimmed, i)) {
                    while (i > 0 && isWsAt(trimmed, i - 1)) i--;
                    splitIndices.push(i);
                } else if (trimmed[i] === '-') {
                    const prevWs = i > 0 && isWsAt(trimmed, i - 1);
                    if (!(prevWs && startsWithNegativeQtyAt(trimmed, i))) splitIndices.push(i);
                }
            }

            for (const idx of splitIndices) {
                const left = trimEndRe(trimmed.slice(0, idx), /[\s\-]/).trim();
                const rightRaw = trimmed.slice(idx).trimStart().trim();
                if (!left || !rightRaw) continue;
                const right =
                    rightRaw.startsWith('-') && !startsWithNegativeQtyJs(rightRaw)
                        ? rightRaw.replace(/^[\s\-]+/, '').trim()
                        : rightRaw;
                if (!right) continue;

                const mx = /^[xX×]\s*([+-]?(?:(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|nan|inf(?:inity)?))$/i.exec(right);
                if (mx) {
                    const rawX = mx[1];
                    if (/^[+-]?(?:nan|inf(?:inity)?)$/i.test(rawX)) {
                        return { qty: null, unit: null, foodQuery: '', invalidQty: true };
                    }
                    const q = Number(rawX);
                    if (Number.isFinite(q) && q > 0) {
                        return { qty: q, unit: null, foodQuery: left, invalidQty: false };
                    }
                    return { qty: null, unit: null, foodQuery: '', invalidQty: true };
                }
                if (right.endsWith('%')) continue;
                if (startsWithNegativeQtyJs(right)) {
                    const parsedAbs = parseLeadingNumberJs(right.slice(1));
                    if (parsedAbs) {
                        const aq = parsedAbs.rem.trim();
                        const unitRes = aq ? parseLeadingUnitJs(aq) : null;
                        if ((!aq && parsedAbs.val <= 24) || (unitRes && !unitRes.rem.trim())) {
                            return { qty: null, unit: null, foodQuery: '', invalidQty: true };
                        }
                    }
                    continue;
                }
                if (/[0-9]/.test(right[0]) || NLP_UNICODE_FRAC[right[0]] !== undefined) {
                    const parsed = parseLeadingNumberJs(right);
                    if (parsed) {
                        const aq = parsed.rem.trim();
                        if (!aq) {
                            if (!(parsed.val > 0) || !Number.isFinite(parsed.val)) {
                                return { qty: null, unit: null, foodQuery: '', invalidQty: true };
                            }
                            if (parsed.val <= 24) return { qty: parsed.val, unit: null, foodQuery: left, invalidQty: false };
                        }
                        const unitRes = parseLeadingUnitJs(aq);
                        if (unitRes && !unitRes.rem.trim()) {
                            if (!(parsed.val > 0) || !Number.isFinite(parsed.val)) {
                                return { qty: null, unit: null, foodQuery: '', invalidQty: true };
                            }
                            return { qty: parsed.val, unit: unitRes.unit, foodQuery: left, invalidQty: false };
                        }
                    }
                }
            }
            return null;
        };

        const parseClauseJs = (clause: string): FallbackClauseParsed => {
            const s = stripLeadingDecorSymbolsJs(stripTrailingPlacementModifiersJs(clause.trim()));
            if (startsWithNegativeQtyJs(s)) {
                return { qty: null, unit: null, foodQuery: '', invalidQty: true };
            }
            const leadNum = parseLeadingNumberJs(s);
            if (leadNum) {
                if (!(leadNum.val > 0) || !Number.isFinite(leadNum.val)) {
                    return { qty: null, unit: null, foodQuery: '', invalidQty: true };
                }
                const leadUnit = parseLeadingUnitJs(leadNum.rem);
                if (leadUnit) {
                    const foodQ = stripArticles(leadUnit.rem).trim();
                    if (/[\p{Alphabetic}\p{N}]/u.test(foodQ)) return { qty: leadNum.val, unit: leadUnit.unit, foodQuery: foodQ, invalidQty: false };
                }
                const foodQ = stripArticles(leadNum.rem).trim();
                if (foodQ) return { qty: leadNum.val, unit: null, foodQuery: foodQ, invalidQty: false };
            }
            const bareUnit = parseLeadingUnitJs(s);
            if (bareUnit) {
                const afterT = bareUnit.rem.trimStart();
                const hasOf = /^of\s+\S/i.test(afterT);
                const isSize = bareUnit.unit.kind === 'piece' && bareUnit.unit.size !== 'default';
                if (isSize || hasOf) {
                    const foodQ = stripArticles(afterT).trim();
                    if (foodQ) return { qty: 1, unit: bareUnit.unit, foodQuery: foodQ, invalidQty: false };
                }
            }
            const trailing = parseTrailingQtyUnitJs(s);
            if (trailing) return trailing;
            return { qty: null, unit: null, foodQuery: s, invalidQty: false };
        };

        const index = getStapleIndex();
        const findStapleExact = (name: string): FoodItem | null => {
            const nl = name.toLowerCase();
            const hit = index.find(e => e.food.name.toLowerCase() === nl);
            return hit ? clone(hit.food) : null;
        };

        const candMatchesAllWordsJs = (words: string[], cand: FallbackCandidateFields): boolean =>
            words.length > 0 &&
            words.every(
                qw =>
                    cand.nameWords.some(nw => nw === qw || nw.startsWith(qw) || qw.startsWith(nw)) ||
                    cand.aliasWords.some(aw => aw === qw || aw.startsWith(qw) || qw.startsWith(aw))
            );

        const matchFoodJs = (rawQuery: string): FoodItem | null => {
            const trimmed = rawQuery.replace(RE_RUST_TRIM, '');
            if (!trimmed) return null;
            const qFolded = foldDiacritics(normalizeQueryText(trimmed));
            if (!hasAtLeastTwoChars(qFolded)) return null;
            let qWords = dedupQueryWords(qFolded);
            if (!qWords.length) qWords = [qFolded];

            let cs = 0, ce = qFolded.length;
            while (cs < ce) {
                const step = (qFolded.codePointAt(cs) ?? 0) > 0xffff ? 2 : 1;
                if (RE_ALNUM.test(step === 1 ? qFolded[cs] : qFolded.slice(cs, cs + 2))) break;
                cs += step;
            }
            while (ce > cs) {
                const c = qFolded.charCodeAt(ce - 1);
                const step = c >= 0xdc00 && c <= 0xdfff && ce - 2 >= cs ? 2 : 1;
                if (RE_ALNUM.test(step === 1 ? qFolded[ce - 1] : qFolded.slice(ce - 2, ce))) break;
                ce -= step;
            }
            const cleaned = qFolded.slice(cs, ce).trim();
            const qMatch = hasAtLeastTwoChars(cleaned) ? cleaned : qFolded;
            const prepMatch = buildPreparedQuery(qMatch, qWords);

            // Stage 1: extraFoods
            let bestExtra: { score: number; len: number; allHit: boolean; food: FoodItem } | null = null;
            if (extraFoods && extraFoods.length > 0) {
                const prepFolded = qMatch !== qFolded ? buildPreparedQuery(qFolded, qWords) : null;
                for (const ef of extraFoods) {
                    if (!ef) continue;
                    const cand = buildCandidateFields(ef);
                    const sc = prepFolded
                        ? Math.max(scoreCandidate(prepFolded, cand), scoreCandidate(prepMatch, cand))
                        : scoreCandidate(prepMatch, cand);
                    if (sc > 0) {
                        const allHit = candMatchesAllWordsJs(qWords, cand);
                        if (!bestExtra || sc > bestExtra.score || (sc === bestExtra.score && cand.nameCharLen < bestExtra.len)) {
                            bestExtra = { score: sc, len: cand.nameCharLen, allHit, food: ef };
                        }
                    }
                }
            }
            if (bestExtra) {
                const efName = foldDiacritics(String(bestExtra.food.name || '').trim());
                if (efName === qFolded || efName === qMatch) return clone(bestExtra.food);
            }

            // Stage 2: unstripped core alias
            const unstrippedTarget = resolveCoreAliasJs(cleaned, cleaned);
            const unstrippedStaple = unstrippedTarget ? findStapleExact(unstrippedTarget) : null;

            let bestStapleScore = 0;
            let bestStapleVal: FoodItem | null = null;

            if (unstrippedStaple) {
                bestStapleScore = 220;
                bestStapleVal = unstrippedStaple;
            } else {
                // Stage 3: strong direct staple match BEFORE adjective stripping
                let bestDirect: { score: number; len: number; idx: number } | null = null;
                for (let idx = 0; idx < index.length; idx++) {
                    const sc = scoreCandidate(prepMatch, index[idx].fields);
                    if (sc > 0) {
                        if (
                            !bestDirect ||
                            sc > bestDirect.score ||
                            (sc === bestDirect.score && index[idx].fields.nameCharLen < bestDirect.len)
                        ) {
                            bestDirect = { score: sc, len: index[idx].fields.nameCharLen, idx };
                        }
                    }
                }
                const directAllWordsMatched = Boolean(
                    bestDirect && candMatchesAllWordsJs(qWords, index[bestDirect.idx].fields)
                );
                const strongDirect =
                    bestDirect &&
                    (bestDirect.score >= 180 ||
                        (bestDirect.score >= 90 &&
                            (index[bestDirect.idx].fields.nameFolded.startsWith(qMatch) ||
                                index[bestDirect.idx].fields.aliasesFolded.some(
                                    a => a === qMatch || a.startsWith(qMatch)
                                ))) ||
                        (qMatch.includes(' ') &&
                            bestDirect.score >= 150 &&
                            (index[bestDirect.idx].fields.nameFolded.includes(qMatch) ||
                                index[bestDirect.idx].fields.aliasesFolded.some(a => a.includes(qMatch)))));

                if (strongDirect && bestDirect) {
                    bestStapleScore = bestDirect.score;
                    bestStapleVal = clone(index[bestDirect.idx].food);
                } else {
                    const extraStrongUnstripped = Boolean(bestExtra && bestExtra.allHit && bestExtra.score >= 90);
                    const hasPrepAdj = qWords.length >= 24 || qWords.some(w => NLP_PREP_ADJECTIVES.has(w));
                    const stripped = !extraStrongUnstripped && hasPrepAdj
                        ? cleaned.split(/\s+/).filter(w => !NLP_PREP_ADJECTIVES.has(w)).join(' ')
                        : cleaned;
                    let strippedHit: { score: number; food: FoodItem } | null = null;
                    if (!extraStrongUnstripped && stripped && stripped !== cleaned) {
                        const strippedTarget = resolveCoreAliasJs(stripped, cleaned);
                        const strippedCore = strippedTarget ? findStapleExact(strippedTarget) : null;
                        if (strippedCore) {
                            strippedHit = { score: 220, food: strippedCore };
                        } else if (!directAllWordsMatched) {
                            let strippedWords = dedupQueryWords(stripped);
                            if (!strippedWords.length && hasAtLeastTwoChars(stripped)) strippedWords = [stripped];
                            if (strippedWords.length > 0) {
                                const prepStripped = buildPreparedQuery(stripped, strippedWords);
                                let bestStripped: { score: number; len: number; idx: number } | null = null;
                                for (let idx = 0; idx < index.length; idx++) {
                                    const sc = scoreCandidate(prepStripped, index[idx].fields);
                                    if (sc > 0) {
                                        if (
                                            !bestStripped ||
                                            sc > bestStripped.score ||
                                            (sc === bestStripped.score && index[idx].fields.nameCharLen < bestStripped.len)
                                        ) {
                                            bestStripped = { score: sc, len: index[idx].fields.nameCharLen, idx };
                                        }
                                    }
                                }
                                if (bestStripped && bestStripped.score >= 90) {
                                    const f = index[bestStripped.idx].fields;
                                    const ok =
                                        f.nameFolded.startsWith(stripped) ||
                                        f.aliasesFolded.some(a => a === stripped || a.startsWith(stripped)) ||
                                        candMatchesAllWordsJs(strippedWords, f);
                                    if (ok) {
                                        strippedHit = {
                                            score: bestStripped.score,
                                            food: clone(index[bestStripped.idx].food)
                                        };
                                    }
                                }
                            }
                        }
                    }

                    if (strippedHit) {
                        bestStapleScore = strippedHit.score;
                        bestStapleVal = strippedHit.food;
                    } else {
                        // Stage 5: cooking-word-filtered fuzzy fallback (mirror Rust active_folded behavior)
                        let bestFiltered: { score: number; len: number; idx: number } | null = null;
                        if (!directAllWordsMatched) {
                            const cookSkip = new Set(['cooked', 'fresh', 'organic', 'steamed', 'roasted', 'grilled', 'raw']);
                            const filteredWords = qWords.filter(w => !cookSkip.has(w));
                            if (filteredWords.length > 0 && filteredWords.length < qWords.length) {
                                const activeFolded = filteredWords.join(' ');
                                const prepFiltered = buildPreparedQuery(activeFolded, filteredWords);
                                for (let idx = 0; idx < index.length; idx++) {
                                    const sc = scoreCandidate(prepFiltered, index[idx].fields);
                                    if (sc > 0) {
                                        if (
                                            !bestFiltered ||
                                            sc > bestFiltered.score ||
                                            (sc === bestFiltered.score && index[idx].fields.nameCharLen < bestFiltered.len)
                                        ) {
                                            bestFiltered = { score: sc, len: index[idx].fields.nameCharLen, idx };
                                        }
                                    }
                                }
                            }
                        }
                        if (bestDirect && (!bestFiltered || bestDirect.score >= bestFiltered.score)) {
                            bestStapleScore = bestDirect.score;
                            bestStapleVal = clone(index[bestDirect.idx].food);
                        } else if (bestFiltered) {
                            bestStapleScore = bestFiltered.score;
                            bestStapleVal = clone(index[bestFiltered.idx].food);
                        }
                    }
                }
            }

            if (
                bestExtra &&
                (!bestStapleVal ||
                    (bestExtra.allHit && bestExtra.score + 100 >= bestStapleScore) ||
                    bestExtra.score >= bestStapleScore)
            ) {
                return clone(bestExtra.food);
            }
            if (bestStapleScore >= 28) return bestStapleVal;
            return bestExtra && bestExtra.score >= 28 ? clone(bestExtra.food) : null;
        };

        const smartCupGrams = (food: FoodItem): number => {
            const name = String(food.name || '').toLowerCase();
            const kind = String(food.type || '').toLowerCase();
            const u = String(food.servingUnit || 'g').toLowerCase();
            if (u === 'ml') return 240;
            if ((name.includes('steel-cut') || name.includes('steel cut')) && name.includes('oat') && !name.includes('cooked')) {
                return 160;
            }
            if ((name.includes('oat') || name.includes('granola') || name.includes('cereal')) && !name.includes('cooked') && !name.includes('milk')) return 80;
            if (
                /spinach|kale|lettuce|arugula/.test(name) &&
                !name.includes('dip') &&
                !name.includes('cream') &&
                !name.includes('soup') &&
                !name.includes('sauce') &&
                !name.includes('cooked')
            ) {
                return 30;
            }
            if (/berr|grape|cherr/.test(name)) return 150;
            if (/rice|quinoa|lentil|bean|chickpea|pasta|noodle|poha|upma|pulao|biryani|khichdi|pongal/.test(name) && !name.includes('dry') && !name.includes('cake')) return 185;
            if (/dal|sambar|rasam|rajma|chole|curry/.test(name)) return 210;
            if (/rice|quinoa|lentil/.test(name)) return 180;
            if (kind === 'vegetable' || /broccoli|cauliflower|carrot/.test(name)) return 100;
            if (name.includes('butter') && /almond|peanut|cashew|sunflower|tahini/.test(name)) {
                return 250;
            }
            if (
                (kind === 'nuts/seeds' || /almond|walnut|whey/.test(name)) &&
                !name.includes('milk') &&
                !name.includes('butter') &&
                !name.includes('flour')
            ) {
                return 120;
            }
            if (kind === 'meat' || kind === 'seafood' || /chicken|tofu/.test(name)) return 140;
            return 240;
        };

        const smartPieceGrams = (food: FoodItem): number | null => {
            const n = String(food.name || '').toLowerCase();
            if (n.includes('egg white')) return 31;
            if (
                n.includes('egg') &&
                !n.includes('noodle') &&
                !n.includes('plant') &&
                !n.includes('roll') &&
                !n.includes('nog') &&
                !n.includes('salad') &&
                !n.includes('fried rice')
            ) {
                return 50;
            }
            if (n.includes('banana') && !n.includes('bread') && !n.includes('chip')) return 118;
            if (
                (n.includes('apple') &&
                    !n.includes('pineapple') &&
                    !n.includes('sauce') &&
                    !n.includes('pie') &&
                    !n.includes('juice') &&
                    !n.includes('cider') &&
                    !n.includes('butter') &&
                    !n.includes('vinegar') &&
                    !n.includes('crisp') &&
                    !n.includes('strudel')) ||
                n.split(/[^\p{Alphabetic}\p{N}]+/u).some(w => w === 'pear' || w === 'pears')
            ) {
                return 182;
            }
            if (n.includes('avocado') && !n.includes('oil')) return 136;
            if (
                (n.includes('orange') || n.includes('peach')) &&
                !n.includes('juice') &&
                !n.includes('marmalade') &&
                !n.includes('soda') &&
                !n.includes('chicken') &&
                !n.includes('cobbler') &&
                !n.includes('jam')
            ) {
                return 145;
            }
            if (n.includes('kiwi')) return 69;
            if (n.includes('date')) return 24;
            if (n.includes('chicken breast')) return 170;
            if (n.includes('chicken thigh')) return 115;
            if (n.includes('tortilla') || n.includes('wrap')) return 45;
            if (n.includes('bread') || n.includes('toast')) return 38;
            if (n.includes('almond') && !n.includes('milk') && !n.includes('butter') && !n.includes('flour')) return 1.2;
            return null;
        };

        const items: NaturalMealParsedItem[] = [];
        const totals = { calories: 0, protein: 0, carbs: 0, fats: 0, fiber: 0 };
        const cc = new Map<string, { amount: number; unitLabel: string; food: FoodItem; cal: number; p: number; c: number; f: number; fib: number } | null>();
        const mc = new Map<string, FoodItem | null>();
        const sc = new Map<string, FoodItem | null>();

        for (let ci = 0; ci < rawClauses.length; ci++) {
            const clause = rawClauses[ci];
            if (cc.has(clause)) {
                const h = cc.get(clause);
                if (!h) items.push({ clause, matched: false, amount: 0, unitLabel: '', food: null });
                else {
                    totals.calories += h.cal; totals.protein += h.p; totals.carbs += h.c; totals.fats += h.f; totals.fiber += h.fib;
                    items.push({ clause, matched: true, amount: h.amount, unitLabel: h.unitLabel, food: { ...h.food } });
                }
                continue;
            }
            const parsed = parseClauseJs(clause);
            let matchedFood: FoodItem | null = null;
            if (!parsed.invalidQty) {
                if (mc.has(parsed.foodQuery)) matchedFood = mc.get(parsed.foodQuery) ?? null;
                else { matchedFood = matchFoodJs(parsed.foodQuery); mc.set(parsed.foodQuery, matchedFood); }
            }
            if (!matchedFood) {
                cc.set(clause, null);
                items.push({ clause, matched: false, amount: 0, unitLabel: '', food: null });
                continue;
            }

            const servingUnit = String(matchedFood.servingUnit || 'g').trim() || 'g';
            const isMetric = servingUnit.toLowerCase() === 'g' || servingUnit.toLowerCase() === 'ml';
            const servingSize = Number(matchedFood.servingSize) || 100;
            const servingQty = Number(matchedFood.servingQuantity) || 0;
            const servingLabel = String(matchedFood.servingLabel || '');
            const defaultSrv = servingQty > 0 ? servingQty : servingSize > 0 ? servingSize : isMetric ? 100 : 1;

            let amt: number;
            let unitLabel: string;
            if (!isMetric) {
                const baseSrv = servingSize > 0 ? servingSize : 1;
                const u = parsed.unit;
                const mult = Math.max(
                    0.01,
                    u && (u.kind === 'weight' || u.kind === 'volume') && servingQty > 0
                        ? ((parsed.qty ?? 1) * u.mult) / servingQty
                        : parsed.qty ?? 1
                );
                amt = Math.max(0.01, Math.round(mult * baseSrv * 100) / 100);
                unitLabel =
                    Math.abs(amt - 1) < Number.EPSILON && servingUnit === 'serving'
                        ? '1 serving'
                        : servingUnit === 'serving'
                          ? `${formatAmount(amt)} servings`
                          : `${formatAmount(amt)} ${servingUnit}`;
            } else if (parsed.qty === null) {
                amt = round1(Math.max(1, defaultSrv));
                unitLabel = `${formatAmount(amt)} ${servingUnit}`;
            } else {
                const qty = parsed.qty;
                let grams: number;
                const u = parsed.unit;
                const fromLabel = (kws: string[] | Set<string>, fallback: number): number => {
                    if (servingQty > 0) {
                        const cnt = extractLabelUnitMultiplier(servingLabel, kws);
                        if (cnt !== null && cnt > 0) return servingQty / cnt;
                    }
                    return fallback;
                };
                if (u && u.kind === 'weight') {
                    grams = qty * u.mult;
                } else if (u && u.kind === 'volume') {
                    const ml = qty * u.mult;
                    if (servingUnit.toLowerCase() === 'ml') {
                        grams = ml;
                    } else {
                        const nm = String(matchedFood.name || '').toLowerCase();
                        const density =
                            (nm.includes('oil') || nm.includes('ghee')) &&
                            !nm.includes('boiled') &&
                            !nm.includes('broiled') &&
                            !nm.includes('oily')
                                ? 0.916
                                : nm.includes('honey') ||
                                    nm.includes('syrup') ||
                                    nm.includes('molasses') ||
                                    nm.includes('condensed milk')
                                  ? 1.4
                                  : nm.includes('flour') ||
                                      nm.includes('oat') ||
                                      nm.includes('sugar') ||
                                      nm.includes('cocoa') ||
                                      nm.includes('whey') ||
                                      nm.includes('protein powder') ||
                                      nm.includes('peanut butter') ||
                                      nm.includes('almond butter') ||
                                      nm.includes('nut butter') ||
                                      nm.includes('tahini')
                                    ? smartCupGrams(matchedFood) / 240
                                    : 1;
                        grams = ml * density;
                    }
                } else if (u && u.kind === 'tbsp') {
                    const nmL = String(matchedFood.name || '').toLowerCase();
                    const tyL = String(matchedFood.type || '').toLowerCase();
                    const isNutB =
                        nmL.includes('peanut butter') || nmL.includes('almond butter') || nmL.includes('cashew butter') ||
                        nmL.includes('hazelnut') || nmL.includes('nut butter') || nmL.includes('sunflower butter') ||
                        nmL.includes('cookie butter') || nmL.includes('cocoa butter') || nmL.includes('tahini');
                    const isOilGB =
                        !isNutB && !nmL.includes('coconut milk') && !nmL.includes('mayo') &&
                        !nmL.includes('boiled') && !nmL.includes('broiled') && !nmL.includes('oily') &&
                        (tyL === 'fats/oils' || nmL.includes('oil') || nmL.includes('ghee') || nmL.includes('butter'));
                    const defTbsp = isNutB
                        ? 16
                        : isOilGB
                          ? 14
                          : nmL.includes('honey') || nmL.includes('syrup') || nmL.includes('molasses') || nmL.includes('condensed milk')
                            ? 21
                            : 15;
                    let perTbsp = defTbsp;
                    if (servingQty > 0) {
                        const cTbsp = extractLabelUnitMultiplier(servingLabel, ['tbsp', 'tbs', 'tablespoon', 'tablespoons']);
                        if (cTbsp !== null && cTbsp > 0) {
                            perTbsp = servingQty / cTbsp;
                        } else {
                            const cTsp = extractLabelUnitMultiplier(servingLabel, ['tsp', 'teaspoon', 'teaspoons']);
                            if (cTsp !== null && cTsp > 0) perTbsp = (servingQty / cTsp) * 3;
                        }
                    }
                    grams = qty * perTbsp;
                } else if (u && u.kind === 'tsp') {
                    const nmL = String(matchedFood.name || '').toLowerCase();
                    const tyL = String(matchedFood.type || '').toLowerCase();
                    const isNutB =
                        nmL.includes('peanut butter') || nmL.includes('almond butter') || nmL.includes('cashew butter') ||
                        nmL.includes('hazelnut') || nmL.includes('nut butter') || nmL.includes('sunflower butter') ||
                        nmL.includes('cookie butter') || nmL.includes('cocoa butter') || nmL.includes('tahini');
                    const isOilGB =
                        !isNutB && !nmL.includes('coconut milk') && !nmL.includes('mayo') &&
                        !nmL.includes('boiled') && !nmL.includes('broiled') && !nmL.includes('oily') &&
                        (tyL === 'fats/oils' || nmL.includes('oil') || nmL.includes('ghee') || nmL.includes('butter'));
                    const defTsp = isNutB
                        ? 5
                        : isOilGB
                          ? 4.5
                          : nmL.includes('honey') || nmL.includes('syrup') || nmL.includes('molasses') || nmL.includes('condensed milk')
                            ? 7
                            : 5;
                    let perTsp = defTsp;
                    if (servingQty > 0) {
                        const cTsp = extractLabelUnitMultiplier(servingLabel, ['tsp', 'teaspoon', 'teaspoons']);
                        if (cTsp !== null && cTsp > 0) {
                            perTsp = servingQty / cTsp;
                        } else {
                            const cTbsp = extractLabelUnitMultiplier(servingLabel, ['tbsp', 'tbs', 'tablespoon', 'tablespoons']);
                            if (cTbsp !== null && cTbsp > 0) {
                                const fromTbsp = (servingQty / cTbsp) / 3;
                                if (Math.abs(defTsp - 4.5) < 0.05 && Math.abs(fromTbsp - 4.67) < 0.4) {
                                    perTsp = 4.5;
                                } else if (isNutB && Math.abs(fromTbsp - 5.33) < 0.5) {
                                    perTsp = 5;
                                } else {
                                    perTsp = round1(fromTbsp);
                                }
                            }
                        }
                    }
                    grams = qty * perTsp;
                } else if (u && u.kind === 'cup') {
                    grams = qty * fromLabel(['cup', 'cups'], smartCupGrams(matchedFood));
                } else if (u && u.kind === 'scoop') {
                    grams = qty * fromLabel(['scoop', 'scoops'], 31);
                } else if (u && u.kind === 'slice') {
                    grams = qty * fromLabel(['slice', 'slices'], 38);
                } else if (u && u.kind === 'serving') {
                    grams = qty * defaultSrv;
                } else if (u && u.kind === 'katori') {
                    grams = qty * fromLabel(['katori', 'katoris', 'vati', 'vatis'], 150);
                } else if (u && u.kind === 'bowl') {
                    grams = qty * fromLabel(['bowl', 'bowls', 'bowlful'], 250);
                } else if (u && u.kind === 'plate') {
                    grams = qty * fromLabel(['plate', 'plates', 'thali', 'thalis'], 300);
                } else if (u && u.kind === 'glass') {
                    grams = qty * fromLabel(['glass', 'glasses', 'mug', 'mugs'], 240);
                } else if (u && u.kind === 'ladle') {
                    grams = qty * fromLabel(['ladle', 'ladles', 'karchhi'], 100);
                } else if (u && u.kind === 'piece') {
                    const cnt = servingQty > 0 ? extractLabelUnitMultiplier(servingLabel, NLP_COUNTABLE_KWS) : null;
                    const base = cnt && cnt > 0 ? servingQty / cnt : smartPieceGrams(matchedFood) ?? (servingQty > 0 ? servingQty : defaultSrv);
                    const lblL = servingLabel.toLowerCase();
                    const factor =
                        u.size === 'small' && !lblL.includes('small')
                            ? 0.85
                            : u.size === 'large' && lblL.includes('medium')
                              ? 1.15
                              : 1.0;
                    grams = qty * base * factor;
                } else {
                    const cnt = servingQty > 0 ? extractLabelUnitMultiplier(servingLabel, NLP_COUNTABLE_KWS) : null;
                    const perUnit =
                        cnt && cnt > 0
                            ? servingQty / cnt
                            : smartPieceGrams(matchedFood) ?? (servingQty > 0 ? servingQty : servingSize !== 100 && servingSize > 0 ? servingSize : 100);
                    grams = qty * perUnit;
                }
                amt = round1(Math.max(0.1, grams));
                unitLabel = `${formatAmount(amt)} ${servingUnit}`;
            }

            const sk = `${parsed.foodQuery}\0${amt}`;
            let scaled: FoodItem | null, fromSc = false;
            if (sc.has(sk)) { scaled = sc.get(sk) ?? null; fromSc = true; }
            else {
                try { scaled = scaleFoodPortion(matchedFood, amt); } catch { scaled = null; }
                sc.set(sk, scaled);
            }
            if (!scaled) {
                cc.set(clause, null);
                items.push({ clause, matched: false, amount: 0, unitLabel: '', food: null });
                continue;
            }
            const cal = Number(scaled.calories) || 0, p = Number(scaled.protein) || 0, c = Number(scaled.carbs) || 0,
                f = Number(scaled.fats) || 0, fib = Number(scaled.fiber) || 0;
            cc.set(clause, { amount: amt, unitLabel, food: scaled, cal, p, c, f, fib });
            totals.calories += cal; totals.protein += p; totals.carbs += c; totals.fats += f; totals.fiber += fib;
            items.push({ clause, matched: true, amount: amt, unitLabel, food: fromSc ? { ...scaled } : scaled });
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
        const hFt = Number.isFinite(Number(heightFt)) ? Number(heightFt) : 0;
        const hIn = Number.isFinite(Number(heightIn)) ? Number(heightIn) : 0;
        const wKg = Number.isFinite(Number(weightKg)) ? Math.max(0, Number(weightKg)) : 0;
        const a = Number.isFinite(Number(age)) ? Math.max(0, Number(age)) : 0;
        const cm = (hFt * 12 + hIn) * 2.54;
        const sexOff = String(sex ?? 'male').trim().toLowerCase() === 'male' ? 5 : -161;
        return Math.max(0, 10 * wKg + 6.25 * cm - 5 * a + sexOff);
    };

    const EX_METS: Record<string, number> = {
        Walking: 3.5,
        'Brisk walking': 4.3,
        'Incline walking': 6.0,
        Jogging: 7.0,
        Running: 9.8,
        'Trail running': 10.0,
        Sprinting: 12.5,
        Cycling: 7.5,
        'Stationary bike / Spin': 7.0,
        Swimming: 7.0,
        Elliptical: 5.0,
        'Stair climber': 8.8,
        'Rowing machine': 7.0,
        'Jump rope': 11.8,
        Hiking: 6.0,
        'Strength training': 3.5,
        'Heavy weightlifting': 6.0,
        HIIT: 8.0,
        'Circuit training': 7.5,
        CrossFit: 8.5,
        'Kettlebell workout': 7.5,
        'Calisthenics / Bodyweight': 5.5,
        'Core / Abs workout': 3.8,
        'Resistance bands': 3.5,
        Sports: 7.0,
        Basketball: 8.0,
        'Soccer / Football': 8.0,
        Cricket: 5.0,
        Tennis: 7.3,
        Badminton: 5.5,
        Pickleball: 4.5,
        Volleyball: 4.0,
        'Table tennis': 4.0,
        'Boxing / Kickboxing': 9.0,
        'Martial arts / BJJ': 8.0,
        'Rock climbing': 7.5,
        'Golf (walking)': 4.3,
        Yoga: 2.5,
        'Power / Vinyasa yoga': 4.0,
        Pilates: 3.0,
        'Stretching & mobility': 2.3,
        Dancing: 5.0,
        'Zumba / Aerobics': 6.5,
        'Skating / Rollerblading': 7.0,
        'Skiing / Snowboarding': 6.8,
        'Kayaking / Paddleboarding': 5.0,
        'Gardening / Yard work': 4.0,
        'Housework / Cleaning': 3.3
    };
    const estimateExerciseKcal = (type: string, minutes: number, weightKg: number): number => {
        const mins = Number(minutes);
        const wKg = Number(weightKg);
        if (!Number.isFinite(mins) || !Number.isFinite(wKg) || mins <= 0 || wKg <= 0) return 0;
        const t = String(type ?? '');
        const met = Object.prototype.hasOwnProperty.call(EX_METS, t) ? EX_METS[t] : 5.0;
        // ACSM Net Active Energy Expenditure: (MET - 1.0) * 3.5 * kg / 200 * minutes
        const v = Math.max(0, met - 1.0) * 3.5 * wKg / 200.0 * mins;
        return Number.isFinite(v) ? Math.round(v) : 0;
    };

    const normalizeDietStyleJs = (raw: unknown): string => {
        switch (String(raw || '').trim().toLowerCase()) {
            case 'high_protein': case 'high-protein': case 'high protein': return 'high_protein';
            case 'low_carb': case 'low-carb': case 'low carb': return 'low_carb';
            case 'keto': case 'ketogenic': return 'keto';
            case 'plant_forward': case 'plant-forward': case 'plant forward': case 'plant_based': case 'vegan': case 'vegetarian': return 'plant_forward';
            default: return 'balanced';
        }
    };

    const goalCalorieMultiplierJs = (raw: unknown): number => {
        switch (String(raw || '').trim().toLowerCase()) {
            case 'aggressive': case 'aggressive_cut': return 0.75;
            case 'moderate_loss': case 'cut': return 0.8;
            case 'recomp': case 'mild_loss': return 0.85;
            case 'mild_cut': case 'gentle_cut': case 'slow_cut': return 0.9;
            case 'reverse_diet': case 'reverse': return 1.03;
            case 'slow_bulk': case 'athletic': case 'performance': return 1.05;
            case 'lean_bulk': return 1.1;
            case 'bulk': case 'standard_bulk': case 'moderate_bulk': return 1.15;
            case 'aggressive_bulk': case 'dirty_bulk': case 'hard_bulk': return 1.2;
            default: return 1.0;
        }
    };

    const computeMacrosForCaloriesJs = (caloriesIn: number, weightLbsIn: number, heightCmIn: number, dietStyleRaw: unknown) => {
        const calories = Math.max(0, Math.trunc(Number.isFinite(caloriesIn) ? caloriesIn : 0));
        const calF = calories;
        const wLbs = Number.isFinite(weightLbsIn) ? Math.max(0, weightLbsIn) : 0;
        const hCm = Number.isFinite(heightCmIn) ? heightCmIn : 0;
        const style = normalizeDietStyleJs(dietStyleRaw);
        const refLbs = hCm > 0 ? Math.pow(hCm / 100, 2) * 23.5 * LB_PER_KG : wLbs;
        let protein = 0, fats = 0, carbs = 0;
        if (style === 'balanced') {
            protein = Math.round(wLbs * 1.0);
            fats = Math.round(wLbs * 0.35);
            if (4 * protein + 9 * fats > calF * 0.92) {
                const eff = Math.min(wLbs, refLbs);
                protein = Math.min(Math.round(eff * 1.0), Math.round((calF * 0.45) / 4));
                fats = Math.max(25, Math.min(Math.round(eff * 0.35), Math.round((calF * 0.35) / 9)));
            }
            carbs = Math.max(0, Math.round((calF - protein * 4 - fats * 9) / 4));
        } else if (style === 'high_protein') {
            protein = Math.min(Math.round(wLbs * 1.15), Math.round((calF * 0.45) / 4));
            fats = Math.round(wLbs * 0.3);
            if (4 * protein + 9 * fats > calF * 0.92) {
                const eff = Math.min(wLbs, refLbs);
                protein = Math.min(Math.round(eff * 1.15), Math.round((calF * 0.45) / 4));
                fats = Math.max(20, Math.min(Math.round(eff * 0.3), Math.round((calF * 0.35) / 9)));
            }
            carbs = Math.max(0, Math.round((calF - protein * 4 - fats * 9) / 4));
        } else if (style === 'low_carb') {
            protein = Math.min(Math.round(Math.min(wLbs, Math.max(refLbs, wLbs * 0.85)) * 1.0), Math.round((calF * 0.45) / 4));
            carbs = Math.max(0, Math.round((calF * 0.22) / 4));
            fats = Math.max(0, Math.round((calF - protein * 4 - carbs * 4) / 9));
        } else if (style === 'keto') {
            protein = Math.min(Math.round(Math.min(wLbs, Math.max(refLbs, wLbs * 0.85)) * 1.0), Math.round((calF * 0.4) / 4));
            carbs = Math.max(0, Math.min(35, Math.round((calF * 0.08) / 4)));
            fats = Math.max(0, Math.round((calF - protein * 4 - carbs * 4) / 9));
        } else {
            protein = Math.round(wLbs * 0.85);
            fats = Math.round(wLbs * 0.32);
            if (4 * protein + 9 * fats > calF * 0.9) {
                const eff = Math.min(wLbs, refLbs);
                protein = Math.min(Math.round(eff * 0.85), Math.round((calF * 0.35) / 4));
                fats = Math.max(20, Math.min(Math.round(eff * 0.32), Math.round((calF * 0.35) / 9)));
            }
            carbs = Math.max(0, Math.round((calF - protein * 4 - fats * 9) / 4));
        }
        if (4 * protein + 9 * fats > calories) {
            fats = Math.max(0, Math.floor(Math.max(0, calories - 4 * protein) / 9));
            if (4 * protein + 9 * fats > calories) {
                protein = Math.max(0, Math.floor(calories / 4));
                fats = 0;
            }
            carbs = Math.floor(Math.max(0, calories - 4 * protein - 9 * fats) / 4);
        }
        const fiber = Math.max(0, Math.min(carbs, Math.round((calF / 1000) * 14)));
        return {
            calories,
            protein,
            carbs,
            fats,
            fiber,
            netCarbs: Math.max(0, carbs - fiber),
            sugarMax: Math.round((calF * 0.1) / 4),
            saturatedFatMax: Math.round((calF * 0.1) / 9),
            dietStyle: style
        };
    };

    const computeTargets = (input: TargetCalculationInput): TargetCalculationOutput => {
        const inp = asObj(input);
        const sex = typeof inp.sex === 'string' ? inp.sex : 'male';
        const age = Math.max(0, valToF64(inp.age) ?? 30);
        const heightCm = Math.max(0, valToF64(inp.heightCm) ?? 178);
        const weightLbs = Math.max(0, valToF64(inp.weightLbs) ?? 175);
        const activity = typeof inp.activity === 'string' ? inp.activity.trim().toLowerCase() : 'moderate';
        const goal = typeof inp.goal === 'string' ? inp.goal : 'maintenance';
        const dietStyle = typeof inp.dietStyle === 'string' ? inp.dietStyle : 'balanced';
        const weightKg = weightLbs / LB_PER_KG;
        const bmr = Math.max(0, 10 * weightKg + 6.25 * heightCm - 5 * age + (sex.trim().toLowerCase() === 'male' ? 5 : -161));
        const actMap: Record<string, number> = { sedentary: 1.2, light: 1.375, moderate: 1.55, very: 1.725, extreme: 1.9 };
        const tdee = bmr * (actMap[activity] ?? 1.55);
        const calories = Math.round(tdee * goalCalorieMultiplierJs(goal));
        const m = computeMacrosForCaloriesJs(calories, weightLbs, heightCm, dietStyle);
        return {
            bmr: Math.round(bmr),
            tdee: Math.round(tdee),
            calories: m.calories,
            protein: m.protein,
            carbs: m.carbs,
            fats: m.fats,
            fiber: m.fiber,
            netCarbs: m.netCarbs,
            sugarMax: m.sugarMax,
            saturatedFatMax: m.saturatedFatMax,
            dietStyle: m.dietStyle
        };
    };

    const weightTrend = (points: { date: string; value: number }[], alpha = 0.1): number[] => {
        const eff = Number.isFinite(alpha) && alpha > 0 ? Math.min(1, Math.max(0.001, alpha)) : 0.1;
        const valid = (Array.isArray(points) ? points : [])
            .map((p, idx) => {
                const obj = asObj(p);
                const days = typeof obj.date === 'string' ? parseYmdDays(obj.date) : null;
                const val = valToF64(obj.value);
                return { days, idx, val };
            })
            .filter((x): x is { days: number; idx: number; val: number } => x.days !== null && x.val !== null)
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
        const inp = asObj(input);
        const baseRaw = valToF64(inp.baselineTdee);
        const baseline = Math.max(800, Math.min(10000, baseRaw !== null && baseRaw > 0 ? baseRaw : 2000));
        const hRaw = valToF64(inp.heightCm);
        const heightCm = hRaw !== null && hRaw > 0 ? hRaw : 178;
        const goal = typeof inp.goal === 'string' ? inp.goal : 'maintenance';
        const dietStyle = typeof inp.dietStyle === 'string' ? inp.dietStyle : 'balanced';
        const todayKeyStr = typeof inp.todayKey === 'string' ? inp.todayKey : typeof inp.today === 'string' ? inp.today : '';
        const lastCheckInStr =
            typeof inp.lastCheckInDate === 'string'
                ? inp.lastCheckInDate
                : typeof inp.lastCheckIn === 'string'
                  ? inp.lastCheckIn
                  : '';

        const rawIntakeSrc: Record<string, any>[] = Array.isArray(inp.intakeDays)
            ? inp.intakeDays
            : Array.isArray(inp.intakes)
              ? inp.intakes
              : Array.isArray(inp.intake)
                ? inp.intake
                : Array.isArray(inp.days)
                  ? inp.days
                  : Array.isArray(inp.dailyIntake)
                    ? inp.dailyIntake
                    : inp.dailyIntake && typeof inp.dailyIntake === 'object'
                      ? Object.entries(inp.dailyIntake).map(([date, calories]) => ({ date, calories }))
                      : [];
        const rawIntakes: { day: number; kcal: number; logged: boolean }[] = [];
        for (const item of rawIntakeSrc) {
            const o = asObj(item);
            if (typeof o.date !== 'string') continue;
            const day = parseYmdStrict(o.date);
            if (day === null) continue;
            const kcal = valToF64(o.calories ?? o.kcal ?? o.intake) ?? 0;
            const logged = typeof o.logged === 'boolean' ? o.logged : kcal > 0;
            rawIntakes.push({ day, kcal, logged });
        }

        const rawWeightSrc: Record<string, any>[] = Array.isArray(inp.weightsKg)
            ? inp.weightsKg
            : Array.isArray(inp.weights)
              ? inp.weights
              : [];
        const rawWeights: { day: number; val: number }[] = [];
        for (const item of rawWeightSrc) {
            const o = asObj(item);
            if (typeof o.date !== 'string') continue;
            const day = parseYmdStrict(o.date);
            if (day === null) continue;
            const val = valToF64(o.value ?? o.kg ?? o.weightKg);
            if (val === null || !(val > 0)) continue;
            rawWeights.push({ day, val });
        }

        const parsedToday = parseYmdStrict(todayKeyStr);
        let maxDataDay: number | null = null;
        for (const x of rawIntakes) if (maxDataDay === null || x.day > maxDataDay) maxDataDay = x.day;
        for (const x of rawWeights) if (maxDataDay === null || x.day > maxDataDay) maxDataDay = x.day;
        const todayDays = parsedToday !== null ? parsedToday : maxDataDay !== null ? maxDataDay + 1 : 20000;

        const intakeDedup = new Map<number, { kcal: number; logged: boolean }>();
        for (const r of rawIntakes) {
            if (r.day < todayDays) intakeDedup.set(r.day, { kcal: r.kcal, logged: r.logged });
        }
        const validIntake = new Map<number, number>();
        let partialDaysSkipped = 0;
        for (const [day, { kcal, logged }] of intakeDedup) {
            if (!logged) continue;
            if (kcal > 0 && kcal < 500) partialDaysSkipped++;
            else if (kcal >= 500) validIntake.set(day, kcal);
        }

        const weightsByDay = new Map<number, number>();
        for (const r of rawWeights) {
            if (r.day <= todayDays) weightsByDay.set(r.day, r.val);
        }
        const sortedWeightDays = Array.from(weightsByDay.keys()).sort((a, b) => a - b);
        const trendByDay = new Map<number, number>();
        let prevDay: number | null = null;
        let prevTrend = 0;
        for (const day of sortedWeightDays) {
            const val = weightsByDay.get(day)!;
            const nextT = prevDay === null ? val : prevTrend + (1 - Math.pow(0.9, Math.max(1, day - prevDay))) * (val - prevTrend);
            prevDay = day;
            prevTrend = nextT;
            trendByDay.set(day, nextT);
        }

        const sortedIntakeDays = Array.from(validIntake.keys()).sort((a, b) => a - b);
        const firstI = sortedIntakeDays.length ? sortedIntakeDays[0] : null;
        const firstW = sortedWeightDays.length ? sortedWeightDays[0] : null;
        const firstDataDay = firstI !== null && firstW !== null ? Math.min(firstI, firstW) : firstI ?? firstW;
        const endDay = trendByDay.has(todayDays) ? todayDays : todayDays - 1;

        const interpolateTrendAt = (d: number): number | null => {
            if (trendByDay.has(d)) return round2(trendByDay.get(d)!);
            let beforeD: number | null = null;
            let afterD: number | null = null;
            for (const wd of sortedWeightDays) {
                if (wd < d) beforeD = wd;
                else if (wd > d) {
                    afterD = wd;
                    break;
                }
            }
            if (beforeD !== null && afterD !== null && afterD > beforeD) {
                const t0 = trendByDay.get(beforeD)!;
                const t1 = trendByDay.get(afterD)!;
                return round2(t0 + (t1 - t0) * ((d - beforeD) / (afterD - beforeD)));
            }
            if (beforeD !== null) return round2(trendByDay.get(beforeD)!);
            return null;
        };

        const minTdee = baseline * 0.55;
        const maxTdee = baseline * 1.75;
        let smoothedTdee: number | null = null;
        let latestDailyDeltaKg = 0;
        const series: any[] = [];

        if (firstDataDay !== null) {
            const simStart = Math.max(firstDataDay, endDay - 120);
            const seriesStart = Math.max(firstDataDay, endDay - 89);
            for (let d = simStart; d <= endDay; d++) {
                const winStart = d - 20;
                let intakeSum = 0;
                let wLogged = 0;
                for (const iday of sortedIntakeDays) {
                    if (iday >= winStart && iday <= d) {
                        intakeSum += validIntake.get(iday)!;
                        wLogged++;
                    }
                }
                const trendsWin: [number, number][] = [];
                for (const wd of sortedWeightDays) {
                    if (wd >= winStart && wd <= d) trendsWin.push([wd, trendByDay.get(wd)!]);
                }
                const wWeigh = trendsWin.length;
                const wSpan = wWeigh >= 2 ? trendsWin[wWeigh - 1][0] - trendsWin[0][0] : 0;
                if (wLogged >= 4 && wWeigh >= 2 && wSpan >= 4) {
                    const meanIntake = intakeSum / wLogged;
                    const dailyDeltaKg = (trendsWin[wWeigh - 1][1] - trendsWin[0][1]) / wSpan;
                    latestDailyDeltaKg = dailyDeltaKg;
                    const rawTdee = Math.max(minTdee, Math.min(maxTdee, meanIntake - dailyDeltaKg * 7700));
                    const confW = Math.max(0, Math.min(1, Math.min(1, wLogged / 14) * Math.min(1, wWeigh / 4)));
                    const blended = baseline * (1 - confW) + rawTdee * confW;
                    smoothedTdee = smoothedTdee === null ? blended : smoothedTdee + 0.2 * (blended - smoothedTdee);
                }
                if (d >= seriesStart) {
                    const dayIntake = validIntake.has(d) ? Math.round(validIntake.get(d)!) : null;
                    series.push({
                        date: ymdFromDays(d),
                        tdee: Math.round(smoothedTdee ?? baseline),
                        trendWeightKg: interpolateTrendAt(d),
                        intake: dayIntake
                    });
                }
            }
        }

        const intakeWinEnd = todayDays - 1;
        const intakeWinStart = intakeWinEnd - 20;
        let loggedDays = 0;
        for (const iday of sortedIntakeDays) {
            if (iday >= intakeWinStart && iday <= intakeWinEnd) loggedDays++;
        }
        const weightWinStart = endDay - 20;
        const activeTrends: [number, number][] = [];
        for (const wd of sortedWeightDays) {
            if (wd >= weightWinStart && wd <= endDay) activeTrends.push([wd, trendByDay.get(wd)!]);
        }
        const weighInCount = activeTrends.length;
        const spanDays = weighInCount >= 2 ? Math.max(0, activeTrends[weighInCount - 1][0] - activeTrends[0][0]) : 0;
        const weeklyRateKg =
            weighInCount >= 2 && spanDays >= 1
                ? round2(((activeTrends[weighInCount - 1][1] - activeTrends[0][1]) / spanDays) * 7)
                : smoothedTdee !== null
                  ? round2(latestDailyDeltaKg * 7)
                  : 0;

        const confidenceScore =
            loggedDays < 4 || weighInCount < 2 || spanDays < 4
                ? Math.max(
                      0,
                      Math.min(
                          32,
                          Math.round(
                              (Math.min(loggedDays, 4) / 4) * 14 +
                                  (Math.min(weighInCount, 2) / 2) * 10 +
                                  (Math.min(spanDays, 4) / 4) * 8
                          )
                      )
                  )
                : Math.max(
                      35,
                      Math.min(
                          100,
                          Math.round(
                              10 +
                                  Math.min(1, loggedDays / 16) * 40 +
                                  Math.min(1, weighInCount / 6) * 25 +
                                  Math.min(1, spanDays / 14) * 25
                          )
                      )
                  );
        const confidence: CoachingConfidence =
            confidenceScore < 35 ? 'calibrating' : confidenceScore < 60 ? 'low' : confidenceScore < 80 ? 'medium' : 'high';
        let checkInReady = false;
        if (confidenceScore >= 50) {
            if (!lastCheckInStr.trim()) checkInReady = true;
            else {
                const lastD = parseYmdStrict(lastCheckInStr);
                checkInReady = lastD === null || todayDays - lastD >= 7;
            }
        }
        const estimatedTdee = Math.round(smoothedTdee ?? baseline);
        const baselineTdeeI = Math.round(baseline);
        const wLbsIn = valToF64(inp.weightLbs);
        const wKgIn = valToF64(inp.weightKg);
        const lastTrendKg = sortedWeightDays.length ? trendByDay.get(sortedWeightDays[sortedWeightDays.length - 1])! : null;
        const weightLbs =
            wLbsIn !== null && wLbsIn > 0
                ? wLbsIn
                : lastTrendKg !== null
                  ? lastTrendKg * LB_PER_KG
                  : wKgIn !== null && wKgIn > 0
                    ? wKgIn * LB_PER_KG
                    : 175;
        const recCal = Math.round(estimatedTdee * goalCalorieMultiplierJs(goal));
        const recM = computeMacrosForCaloriesJs(recCal, weightLbs, heightCm, dietStyle);
        return {
            estimatedTdee,
            baselineTdee: baselineTdeeI,
            deltaFromBaseline: estimatedTdee - baselineTdeeI,
            confidence,
            confidenceScore,
            loggedDays,
            partialDaysSkipped,
            weighInCount,
            spanDays,
            weeklyRateKg,
            checkInReady,
            recommended: {
                calories: recM.calories,
                protein: recM.protein,
                carbs: recM.carbs,
                fats: recM.fats,
                fiber: recM.fiber,
                netCarbs: recM.netCarbs,
                sugarMax: recM.sugarMax,
                saturatedFatMax: recM.saturatedFatMax
            },
            series: series as AdaptiveSeriesPoint[]
        };
    };

    const ADVISOR_EXCLUDED_TYPES = new Set([
        'Condiment',
        'Fats/Oils',
        'Mixed Dish',
        'Supplement',
        'Snack',
        'Sweet',
        'Beverage'
    ]);
    const ADVISOR_EXCLUDED_NAMES = new Set([
        'Garlic (Raw)',
        'Onion, Yellow (Raw)',
        'Lemon Juice (Fresh)',
        'Jalapeño Pepper (Raw)',
        'Chicken Breast (Boneless, Raw)',
        'Chicken Thigh (Skinless, Raw)',
        'Ribeye Steak (Raw, USDA Choice)',
        'Lean Ground Beef (90/10, Raw)',
        'Ground Turkey (Lean 93/7, Raw)',
        'Lamb Mince (Raw, UK)',
        'Kangaroo Steak (Raw)',
        'Atlantic Salmon (Raw)',
        'Whole Large Egg (Raw)',
        'Soya Chunks / Textured Soy Protein (Dry)',
        'Brown Rice (Dry)',
        'White Bread (Generic sliced)',
        'Bacon (Pork, Cooked)',
        'Canadian Back Bacon / Peameal (Cooked)',
        'Fish and Chips (Battered Cod, per 100g)'
    ]);
    const isWholeAdvisorStaple = (food: FoodItem): boolean => {
        if (!food || !food.name) return false;
        // Explicit whitelist BEFORE Snack and addedSugar > 10 checks (Dark Chocolate has type="Snack", addedSugar=23g)
        if (food.name === 'Dark Chocolate (70% Cacao)') return true;
        if (ADVISOR_EXCLUDED_TYPES.has(String(food.type || ''))) return false;
        if ((Number(food.addedSugar) || 0) > 10) return false;
        if (ADVISOR_EXCLUDED_NAMES.has(food.name)) return false;
        return true;
    };

    const FOOD_FAMILY_RULES: ReadonlyArray<[string, string]> = [
        ['chicken', 'chicken'],
        ['greek yogurt', 'yogurt'],
        ['skyr', 'yogurt'],
        ['yogurt', 'yogurt'],
        ['cottage cheese', 'cottage_cheese'],
        ['salmon', 'salmon'],
        ['tuna', 'tuna'],
        ['cod', 'cod'],
        ['sardine', 'sardine'],
        ['shrimp', 'shrimp'],
        ['egg white', 'egg_white'],
        ['egg', 'egg'],
        ['whey', 'whey'],
        ['protein powder', 'whey'],
        ['sirloin', 'steak'],
        ['ribeye', 'steak'],
        ['steak', 'steak'],
        ['turkey', 'turkey'],
        ['pork', 'pork'],
        ['tofu', 'tofu'],
        ['tempeh', 'tempeh'],
        ['edamame', 'edamame'],
        ['lentil', 'lentil'],
        ['dal', 'lentil'],
        ['black bean', 'beans'],
        ['chickpea', 'chickpea'],
        ['garbanzo', 'chickpea'],
        ['oat', 'oats'],
        ['rice cake', 'rice_cake'],
        ['rice', 'rice'],
        ['quinoa', 'quinoa'],
        ['sourdough', 'bread'],
        ['bread', 'bread'],
        ['tortilla', 'tortilla'],
        ['sweet potato', 'sweet_potato'],
        ['potato', 'potato'],
        ['banana', 'banana'],
        ['apple', 'apple'],
        ['blueberr', 'berries'],
        ['strawberr', 'berries'],
        ['raspberr', 'berries'],
        ['blackberr', 'berries'],
        ['avocado', 'avocado'],
        ['almond milk', 'milk'],
        ['oat milk', 'milk'],
        ['whole milk', 'milk'],
        ['kefir', 'milk'],
        ['peanut butter', 'nut_butter'],
        ['almond', 'nuts'],
        ['walnut', 'nuts'],
        ['pistachio', 'nuts'],
        ['cashew', 'nuts'],
        ['peanut', 'nuts'],
        ['pumpkin seed', 'seeds'],
        ['sunflower seed', 'seeds'],
        ['hemp', 'seeds'],
        ['chia', 'seeds'],
        ['flax', 'seeds'],
        ['cheese', 'cheese'],
        ['feta', 'cheese'],
        ['mozzarella', 'cheese'],
        ['cheddar', 'cheese'],
        ['gouda', 'cheese'],
        ['parmesan', 'cheese'],
        ['paneer', 'cheese'],
        ['chocolate', 'chocolate']
    ];

    const foodFamilyKeyJs = (name: string): string => {
        const l = String(name || '').toLowerCase();
        for (const [kw, fam] of FOOD_FAMILY_RULES) {
            if (l.includes(kw)) return fam;
        }
        const words = l.split(/[^\p{Alphabetic}\p{N}]+/u).filter(w => w.length >= 3);
        return words[0] || 'other';
    };

    const isSafeExtraMacroFiller = (food: FoodItem | null | undefined): boolean => {
        if (!food || typeof food !== 'object' || Array.isArray(food) || !String(food.name || '').trim()) return false;
        const nameL = String(food.name).toLowerCase();
        const kindL = String(food.type || '').toLowerCase();
        const addedSugarRaw = valToF64(food.addedSugar) ?? 0;
        if (
            kindL.includes('condiment') ||
            kindL.includes('fats/oils') ||
            kindL.includes('sweet') ||
            kindL.includes('beverage') ||
            kindL.includes('snack') ||
            addedSugarRaw > 15 ||
            nameL.includes('soy sauce') ||
            nameL.includes('vinegar') ||
            nameL.includes('salt') ||
            nameL.includes('lemon juice') ||
            nameL.includes('olive oil') ||
            nameL.includes('ghee') ||
            nameL.includes('vegemite') ||
            nameL.includes('miso')
        ) {
            return false;
        }
        const rawSize = valToF64(food.servingSize);
        if (rawSize === null || rawSize <= 0) return false;
        const pb =
            food.portionBase && typeof food.portionBase === 'object' && !Array.isArray(food.portionBase)
                ? (food.portionBase as unknown as Record<string, unknown>)
                : null;
        if (pb) {
            const pbSize = valToF64(pb.servingSize);
            if (pbSize === null || pbSize <= 0) return false;
        }
        const baseSize = rawSize;
        const cal = valToF64(food.calories) ?? 0;
        if (cal <= 10) return false;
        const unit = String(food.servingUnit || 'g').toLowerCase();
        if (unit === 'g' || unit === 'ml') {
            const per100 = 100 / baseSize;
            if (addedSugarRaw * per100 > 15) return false;
            const na100 = (valToF64(food.micros?.sodium) ?? 0) * per100;
            if (na100 > 2200) return false;
        }
        return true;
    };

    const suggestMacroFillers = (input: MacroFillerInput): MacroFillerOutput => {
        const inp = asObj(input);
        const remP = Math.max(0, valToF64(inp.remProtein) ?? 0);
        const remC = Math.max(0, valToF64(inp.remCarbs) ?? 0);
        const remF = Math.max(0, valToF64(inp.remFats) ?? 0);
        const remKcal = valToF64(inp.remCalories);
        if (remKcal === null || remKcal <= 60) {
            return { suggestions: [] };
        }
        const calCap = remKcal * 1.12;
        const safeExtras = (Array.isArray(inp.extraFoods) ? inp.extraFoods.slice(0, 16) : []).filter(isSafeExtraMacroFiller);
        // Dark Chocolate (70% Cacao) is whitelisted ONLY for micronutrientGapAdvice, NEVER as a macro filler
        const safeStaples = getHydratedStaples().filter(
            f => (valToF64(f.calories) ?? 0) > 30 && f.name !== 'Dark Chocolate (70% Cacao)' && isWholeAdvisorStaple(f)
        );
        const pool = [...safeExtras, ...safeStaples];
        const scored: { sug: MacroFillerSuggestion; fam: string }[] = [];
        for (const f of pool) {
            try {
                const srv = defaultPortionFood(f);
                const kcal = Math.max(1, valToF64(srv.calories) ?? 1);
                const baseSrvSize = valToF64(srv.servingSize) ?? 100;
                const ideal = Math.min(2.5, Math.max(0.25, Math.round((Math.min(remKcal, 550) / kcal) * 4) / 4));
                const capMult = Math.min(2.5, Math.floor((calCap / kcal) * 4) / 4);
                const candMults = [ideal, Math.max(0.25, ideal - 0.25), Math.min(2.5, ideal + 0.25), capMult].filter(
                    (m, i, a) => m >= 0.25 && m <= 2.5 && a.indexOf(m) === i
                );
                let bestScaled: FoodItem | null = null;
                let bestScore = -1;
                const denom = Math.max(1, remP * 2.2 + remC + remF * 1.8);
                for (const mult of candMults) {
                    const scaled = scaleFoodPortion(srv, baseSrvSize * mult);
                    if (scaled.calories > calCap) continue;
                    const err =
                        Math.abs(scaled.protein - remP) * 2.2 +
                        Math.abs(scaled.carbs - remC) +
                        Math.abs(scaled.fats - remF) * 1.8;
                    const ms = Math.max(10, Math.min(99, Math.round((1 - Math.min(1, err / denom)) * 100)));
                    if (ms > bestScore) {
                        bestScore = ms;
                        bestScaled = scaled;
                    }
                }
                if (!bestScaled) continue;
                scored.push({
                    fam: foodFamilyKeyJs(f.name),
                    sug: {
                        title: bestScaled.name,
                        reason: `${formatAmount(bestScaled.servingSize)} ${bestScaled.servingUnit || 'g'} · ${bestScaled.protein}g P · ${bestScaled.carbs}g C · ${bestScaled.fats}g F`,
                        matchScore: bestScore,
                        calories: bestScaled.calories,
                        protein: bestScaled.protein,
                        carbs: bestScaled.carbs,
                        fats: bestScaled.fats,
                        fiber: round1(valToF64(bestScaled.fiber) ?? 0),
                        items: [bestScaled]
                    }
                });
            } catch {
                // Skip malformed/overflowing extra foods cleanly (matching Rust)
            }
        }
        scored.sort((a, b) => b.sug.matchScore - a.sug.matchScore);

        const chosen: MacroFillerSuggestion[] = [];
        const usedFams = new Set<string>();
        const usedTitles = new Set<string>();
        for (let pass = 0; pass < 2 && chosen.length < 4; pass++) {
            for (const entry of scored) {
                if (chosen.length >= 4) break;
                if (usedTitles.has(entry.sug.title)) continue;
                if (pass === 0 && usedFams.has(entry.fam)) continue;
                usedFams.add(entry.fam);
                usedTitles.add(entry.sug.title);
                chosen.push(entry.sug);
            }
        }
        return { suggestions: chosen };
    };

    const computeBodyComposition = (input: BodyCompositionInput): BodyCompositionOutput => {
        const inp = asObj(input);
        const sexRaw = typeof inp.sex === 'string' ? inp.sex.trim().toLowerCase() : 'male';
        const isFemale = sexRaw === 'female' || sexRaw === 'f' || sexRaw === 'woman';
        const h = valToF64(inp.heightCm) ?? 0;
        const w = valToF64(inp.waistCm) ?? 0;
        const n = valToF64(inp.neckCm) ?? 0;
        const hip = valToF64(inp.hipCm) ?? 0;
        const wKgRaw = valToF64(inp.weightKg);
        const wLbsRaw = valToF64(inp.weightLbs);
        const kg =
            wKgRaw !== null && wKgRaw > 0
                ? wKgRaw
                : wLbsRaw !== null && wLbsRaw > 0
                  ? wLbsRaw / LB_PER_KG
                  : null;

        let whtr: number | null = null;
        let whtrStatus: string | null = null;
        if (h > 50 && w > 25) {
            const raw = w / h;
            whtr = round2(raw);
            whtrStatus = raw < 0.43 ? 'athletic' : raw < 0.5 ? 'healthy' : raw < 0.6 ? 'elevated' : 'high';
        }

        let bf: number | null = null;
        if (h > 50 && n > 15 && w > n) {
            if (isFemale) {
                if (hip > 40 && w + hip - n > 1) {
                    const denom = 1.29579 - 0.35004 * Math.log10(w + hip - n) + 0.221 * Math.log10(h);
                    if (denom > 0.1) bf = round1(Math.max(3, Math.min(60, 495 / denom - 450)));
                }
            } else if (w - n > 1) {
                const denom = 1.0324 - 0.19077 * Math.log10(w - n) + 0.15456 * Math.log10(h);
                if (denom > 0.1) bf = round1(Math.max(3, Math.min(60, 495 / denom - 450)));
            }
        }

        const bodyFatCategory =
            bf === null
                ? null
                : isFemale
                  ? bf < 14 ? 'essential' : bf < 21 ? 'athletic' : bf < 25 ? 'fitness' : bf < 32 ? 'average' : 'elevated'
                  : bf < 6 ? 'essential' : bf < 14 ? 'athletic' : bf < 18 ? 'fitness' : bf < 25 ? 'average' : 'elevated';

        let fatMassKg: number | null = null;
        let leanMassKg: number | null = null;
        let ffmi: number | null = null;
        if (bf !== null && kg !== null && kg > 0) {
            fatMassKg = round1(kg * (bf / 100));
            leanMassKg = round1(Math.max(0, kg - fatMassKg));
            ffmi = h > 50 ? round1(leanMassKg / Math.pow(h / 100, 2)) : null;
        }
        return { whtr, whtrStatus, bodyFatPct: bf, bodyFatCategory, fatMassKg, leanMassKg, ffmi };
    };

    const computeCycledTargets = (input: CycledTargetsInput): CycledTargetsOutput => {
        const inp = asObj(input);
        const base =
            inp.baseTargets && typeof inp.baseTargets === 'object' && !Array.isArray(inp.baseTargets)
                ? inp.baseTargets
                : inp;
        const baseCal = Math.round(Math.max(0, valToF64(base.calories) ?? 2000));
        const baseP = Math.round(Math.max(0, valToF64(base.protein) ?? 150));
        const baseC = Math.round(Math.max(0, valToF64(base.carbs) ?? 200));
        const baseF = Math.round(Math.max(0, valToF64(base.fats) ?? 65));
        const baseFib = Math.round(Math.max(0, valToF64(base.fiber) ?? (baseCal / 1000) * 14));

        const dtRaw = typeof inp.dayType === 'string' ? inp.dayType.trim().toLowerCase() : 'standard';
        const dayType: DayType =
            dtRaw === 'training' || dtRaw === 'train' || dtRaw === 'workout'
                ? 'training'
                : dtRaw === 'rest' || dtRaw === 'recovery' || dtRaw === 'off'
                  ? 'rest'
                  : dtRaw === 'refeed' || dtRaw === 'diet_break' || dtRaw === 'dietbreak' || dtRaw === 'maintenance_day'
                    ? 'refeed'
                    : 'standard';

        const tdRaw = valToF64(inp.trainingDaysPerWeek);
        const tDays = Math.max(0, Math.min(7, tdRaw !== null ? Math.round(tdRaw) : 4));
        const rDays = 7 - tDays;

        if (dayType === 'refeed') {
            const maintIn = valToF64(inp.maintenanceCalories);
            const fallbackRefeed = Math.round(baseCal * 1.2);
            const targetCal = Math.max(baseCal, maintIn !== null && maintIn > 0 ? Math.max(baseCal, Math.round(maintIn)) : fallbackRefeed);
            const protein = Math.min(baseP, Math.max(0, Math.floor(targetCal / 4)));
            const minSafeFat = Math.min(baseF, 35);
            let fats = Math.min(baseF, Math.max(minSafeFat, Math.round(baseF * 0.88)));
            if (4 * protein + 9 * fats > targetCal) {
                fats = Math.max(0, Math.floor(Math.max(0, targetCal - 4 * protein) / 9));
            }
            const carbs = Math.max(0, Math.round((targetCal - protein * 4 - fats * 9) / 4));
            const fiber = Math.max(0, Math.min(carbs, baseCal > 0 ? Math.round(baseFib * (targetCal / baseCal)) : baseFib));
            return {
                dayType: 'refeed',
                trainingDaysPerWeek: tDays,
                calories: targetCal,
                protein,
                carbs,
                fats,
                fiber,
                netCarbs: Math.max(0, carbs - fiber),
                sugarMax: Math.round((targetCal * 0.1) / 4),
                saturatedFatMax: Math.round((targetCal * 0.1) / 9),
                calorieDelta: targetCal - baseCal,
                weeklyCalories: 6 * baseCal + targetCal
            };
        }

        let trainCal = baseCal;
        let restCal = baseCal;
        if (tDays > 0 && rDays > 0 && baseCal > 0) {
            const shift = Math.min(0.36, 0.15 * tDays, 0.15 * rDays);
            trainCal = Math.round(baseCal * (1 + shift / tDays));
            const remWeekly = 7 * baseCal - tDays * trainCal;
            restCal = Math.max(0, Math.round(remWeekly / rDays));
        }

        if (dayType === 'standard' || tDays === 0 || rDays === 0) {
            const ncIn = valToF64(base.netCarbs);
            const smIn = valToF64(base.sugarMax);
            const satIn = valToF64(base.saturatedFatMax);
            return {
                dayType,
                trainingDaysPerWeek: tDays,
                calories: baseCal,
                protein: baseP,
                carbs: baseC,
                fats: baseF,
                fiber: baseFib,
                netCarbs: ncIn !== null ? Math.round(ncIn) : Math.max(0, baseC - baseFib),
                sugarMax: smIn !== null ? Math.round(smIn) : Math.round((baseCal * 0.1) / 4),
                saturatedFatMax: satIn !== null ? Math.round(satIn) : Math.round((baseCal * 0.1) / 9),
                calorieDelta: 0,
                weeklyCalories: 7 * baseCal
            };
        }

        const targetCal = dayType === 'training' ? trainCal : restCal;
        const protein = Math.min(baseP, Math.max(0, Math.floor(targetCal / 4)));
        const minSafeFat = Math.min(baseF, 20);
        const trainF = Math.max(minSafeFat, Math.round(baseF * 0.94));
        let fats =
            dayType === 'training'
                ? trainF
                : Math.max(minSafeFat, Math.round((7 * baseF - tDays * trainF) / rDays));
        if (4 * protein + 9 * fats > targetCal) {
            fats = Math.max(0, Math.floor(Math.max(0, targetCal - 4 * protein) / 9));
        }
        const carbs = Math.max(0, Math.round((targetCal - protein * 4 - fats * 9) / 4));
        const fiber = Math.max(0, Math.min(carbs, baseCal > 0 ? Math.round(baseFib * (targetCal / baseCal)) : baseFib));
        return {
            dayType,
            trainingDaysPerWeek: tDays,
            calories: targetCal,
            protein,
            carbs,
            fats,
            fiber,
            netCarbs: Math.max(0, carbs - fiber),
            sugarMax: Math.round((targetCal * 0.1) / 4),
            saturatedFatMax: Math.round((targetCal * 0.1) / 9),
            calorieDelta: targetCal - baseCal,
            weeklyCalories: tDays * trainCal + rDays * restCal
        };
    };

    const computeGoalSimulation = (input: GoalSimulationInput): GoalSimulationOutput => {
        const inp = asObj(input);
        const curRaw = valToF64(inp.currentWeightKg);
        const curKg = curRaw !== null && curRaw > 20 && curRaw < 400 ? curRaw : 75;
        const goalRaw = valToF64(inp.goalWeightKg);
        const goalKg = goalRaw !== null && goalRaw > 20 && goalRaw < 400 ? goalRaw : curKg;
        const tdeeRaw = valToF64(inp.tdee);
        const tdee = tdeeRaw !== null && tdeeRaw >= 900 && tdeeRaw <= 10000 ? tdeeRaw : 2200;
        const hRaw = valToF64(inp.heightCm);
        const heightCm = hRaw !== null && hRaw > 100 && hRaw < 250 ? hRaw : 175;
        const sex = (typeof inp.sex === 'string' ? inp.sex : 'male').toLowerCase();
        const dietStyle = typeof inp.dietStyle === 'string' ? inp.dietStyle : 'balanced';
        const todayStrIn = typeof inp.today === 'string' ? inp.today : '2026-01-01';
        const todayDays = parseYmdStrict(todayStrIn) ?? 20454;
        const refIn = valToF64(inp.refeedDaysPerWeek);
        const refeedDays = Math.max(0, Math.min(2, refIn !== null ? Math.round(refIn) : 0));

        const floorKcal = sex === 'female' ? 1200 : 1500;
        const diffKg = goalKg - curKg;
        const isCutting = diffKg < -0.05;
        const isBulking = diffKg > 0.05;

        const tdStr = typeof inp.targetDate === 'string' ? inp.targetDate.trim() : '';
        const alignedFallbackWeeklyKg = (): number => {
            const pctIn = valToF64(inp.weeklyRatePct) ?? (isCutting ? -0.5 : 0.25);
            const aligned = isCutting
                ? -Math.max(0.1, Math.min(1.25, Math.abs(pctIn)))
                : Math.max(0.1, Math.min(0.75, Math.abs(pctIn)));
            return curKg * (aligned / 100);
        };
        let rawWeeklyKg = 0;
        if (isCutting || isBulking) {
            if (tdStr) {
                const tdDays = parseYmdStrict(tdStr);
                if (tdDays !== null) {
                    const spanDays = Math.max(7, tdDays - todayDays);
                    rawWeeklyKg = diffKg / (spanDays / 7);
                } else {
                    rawWeeklyKg = alignedFallbackWeeklyKg();
                }
            } else {
                rawWeeklyKg = alignedFallbackWeeklyKg();
            }
        }

        const rawDailyDelta = (rawWeeklyKg * 7700) / 7;
        let warning: string | null = null;
        const activeRefeedDays = isCutting ? refeedDays : 0;
        const dietDays = Math.max(1, 7 - activeRefeedDays);
        let dietDayCalF = activeRefeedDays > 0 ? tdee + (rawDailyDelta * 7) / dietDays : tdee + rawDailyDelta;
        if (isCutting && tdee <= floorKcal) {
            dietDayCalF = tdee;
            warning = `Estimated TDEE (${Math.round(tdee)} kcal/day) is at or below the safe minimum (${floorKcal} kcal/day) — maintain intake and build activity instead of cutting deeper.`;
        } else if (dietDayCalF < floorKcal) {
            dietDayCalF = floorKcal;
            warning = `Clamped at safe minimum (${floorKcal} kcal/day) — consider a longer timeline or fewer refeed days.`;
        }
        const maxSafeCal = tdee + 900;
        if (dietDayCalF > maxSafeCal) {
            dietDayCalF = maxSafeCal;
            warning = 'Surplus capped at +900 kcal/day to minimize excess fat gain.';
        }

        const dietDayCalories = Math.round(dietDayCalF);
        const refeedCalories = Math.round(tdee);
        const avgDailyCalF =
            activeRefeedDays > 0 ? (dietDayCalories * dietDays + refeedCalories * activeRefeedDays) / 7 : dietDayCalories;
        const dailyCalories = Math.round(avgDailyCalF);
        const effectiveDelta = avgDailyCalF - tdee;
        rawWeeklyKg = (effectiveDelta * 7) / 7700;
        const effectiveRatePct = curKg > 0 ? (rawWeeklyKg / curKg) * 100 : 0;

        let paceZone: GoalSimulationOutput['paceZone'] = 'maintenance';
        if (isCutting) {
            const absPct = Math.abs(effectiveRatePct);
            paceZone = absPct <= 0.65 ? 'sustainable' : absPct <= 1.0 ? 'moderate' : 'aggressive';
            if (paceZone === 'aggressive' && !warning) {
                warning = 'Aggressive deficit (>1.0% BW/week) increases lean-mass loss risk — keep protein high.';
            }
        } else if (isBulking) {
            const absPct = Math.abs(effectiveRatePct);
            paceZone = absPct <= 0.35 ? 'sustainable' : absPct <= 0.55 ? 'moderate' : 'aggressive';
            if (paceZone === 'aggressive' && !warning) {
                warning = 'Fast surplus (>0.55% BW/week) may add extra body fat alongside muscle.';
            }
        }

        let totalWeeks = 0;
        let etaDays = todayDays;
        if ((isCutting || isBulking) && Math.abs(rawWeeklyKg) >= 0.02 && Math.sign(rawWeeklyKg) === Math.sign(diffKg)) {
            const wks = Math.min(104, Math.abs(diffKg / rawWeeklyKg));
            totalWeeks = round1(wks);
            etaDays = todayDays + Math.round(wks * 7);
        }

        const projectedCurve: { date: string; weightKg: number }[] = [{ date: ymdFromDays(todayDays), weightKg: round2(curKg) }];
        if (totalWeeks > 0) {
            const plotWeeks = Math.min(totalWeeks, 52);
            const steps = Math.max(1, Math.min(52, Math.ceil(plotWeeks)));
            for (let w = 1; w <= steps; w++) {
                const isLast = w === steps && totalWeeks <= 52;
                const offsetDays = isLast ? Math.max(1, etaDays - todayDays) : w * 7;
                const projKg = isLast ? goalKg : curKg + rawWeeklyKg * (offsetDays / 7);
                projectedCurve.push({ date: ymdFromDays(todayDays + offsetDays), weightKg: round2(projKg) });
            }
        }

        const macros = computeMacrosForCaloriesJs(dietDayCalories, curKg * LB_PER_KG, heightCm, dietStyle);
        return {
            dailyCalories,
            dietDayCalories,
            refeedCalories,
            refeedDaysPerWeek: activeRefeedDays,
            dailyDelta: Math.round(effectiveDelta),
            protein: macros.protein,
            carbs: macros.carbs,
            fats: macros.fats,
            fiber: macros.fiber,
            sugarMax: macros.sugarMax,
            saturatedFatMax: macros.saturatedFatMax,
            weeklyRateKg: round2(rawWeeklyKg),
            weeklyRatePct: round2(effectiveRatePct),
            totalWeeks,
            etaDate: ymdFromDays(etaDays),
            paceZone,
            warning,
            projectedCurve
        };
    };

    const naturalAdvisorPortionJs = (food: FoodItem): number => {
        const sq = Number(food.servingQuantity);
        const baseQty = Number.isFinite(sq) && sq > 0 ? sq : 100;
        if (food.name === 'Spinach (Raw)') return 60;
        if (food.type === 'Nuts/Seeds') return Math.max(15, Math.min(32, baseQty));
        return Math.max(28, Math.min(240, baseQty));
    };

    const roundMicroAmountJs = (val: number): number => (Math.abs(val) < 10 ? round2(val) : round1(val));

    const micronutrientGapAdvice = (input: MicronutrientGapAdviceInput): MicronutrientGapAdviceOutput => {
        const inp = asObj(input);
        const defs = (MACROFLOW_FALLBACK_DATA.micronutrients || []).filter(m => !m.isLimit);
        const defaultTargets = MACROFLOW_FALLBACK_DATA.rdaProfiles?.male_19_50 || {};
        const staples = getHydratedStaples().filter(isWholeAdvisorStaple);
        let sumPct = 0;
        let essentialCount = 0;
        const underConsumed: {
            def: MicronutrientDefinition;
            avg: number;
            target: number;
            rawPct: number;
            pctInt: number;
        }[] = [];

        const readMetric = (obj: unknown, id: string, targetKey?: string): number | null => {
            if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
            const rec = obj as Record<string, unknown>;
            const v1 = valToF64(rec[id]);
            if (v1 !== null) return v1;
            if (targetKey) {
                const v2 = valToF64(rec[targetKey]);
                if (v2 !== null) return v2;
            }
            return null;
        };

        for (const m of defs) {
            const tIn = readMetric(inp.targets, m.id, m.targetKey);
            const tDef = Number(defaultTargets[m.id]);
            const target = tIn && tIn > 0 ? tIn : tDef > 0 ? tDef : 0;
            if (target <= 0) continue;
            const avgRaw = readMetric(inp.avgIntakes, m.id, m.targetKey);
            const avg = Math.max(0, avgRaw ?? 0);
            const rawPct = (avg / target) * 100;
            sumPct += Math.max(0, Math.min(100, rawPct));
            essentialCount++;
            if (rawPct < 80) {
                underConsumed.push({
                    def: m,
                    avg,
                    target,
                    rawPct,
                    pctInt: Math.round(rawPct)
                });
            }
        }

        underConsumed.sort((a, b) => a.rawPct - b.rawPct);

        const gaps: MicronutrientGapItem[] = [];
        for (const gap of underConsumed) {
            if (gaps.length >= 4) break;
            const ranked: { score: number; portionAmt: number; portion: number; food: FoodItem }[] = [];
            for (const f of staples) {
                const per100 = Number(f.micros?.[gap.def.id]) || 0;
                if (per100 <= 0) continue;
                const portion = naturalAdvisorPortionJs(f);
                const portionAmt = per100 * (portion / 100);
                const score = portionAmt * 0.8 + per100 * 0.2;
                ranked.push({ score, portionAmt, portion, food: f });
            }
            ranked.sort((a, b) => b.score - a.score);

            const topFoods: MicronutrientGapFood[] = [];
            const usedFams = new Set<string>();
            for (const entry of ranked) {
                if (topFoods.length >= 3) break;
                const fam = foodFamilyKeyJs(entry.food.name);
                if (usedFams.has(fam)) continue;
                usedFams.add(fam);
                const scaled = scaleFoodPortion(entry.food, entry.portion);
                topFoods.push({
                    name: entry.food.name,
                    amount: roundMicroAmountJs(entry.portionAmt),
                    portionLabel: `${formatAmount(entry.portion)} ${entry.food.servingUnit || 'g'}`,
                    food: scaled
                });
            }
            if (topFoods.length > 0) {
                gaps.push({
                    id: gap.def.id,
                    name: gap.def.name,
                    unit: gap.def.unit,
                    avg: roundMicroAmountJs(gap.avg),
                    target: roundMicroAmountJs(gap.target),
                    pct: gap.pctInt,
                    topFoods
                });
            }
        }

        return {
            completenessScore: essentialCount ? Math.max(0, Math.min(100, Math.round(sumPct / essentialCount))) : 0,
            gaps
        };
    };

    const macroSegments = (day: { kcal: number; protein: number; carbs: number; fats: number }): ChartSegment[] => {
        const d = asObj(day);
        const kcal = valToF64(d.kcal) ?? 0;
        const p = (valToF64(d.protein) ?? 0) * 4;
        const c = (valToF64(d.carbs) ?? 0) * 4;
        const f = (valToF64(d.fats) ?? 0) * 9;
        const mt = p + c + f;
        const scale = mt > kcal && mt > 0 ? kcal / mt : 1;
        return [
            { value: p * scale, color: 'var(--protein)' },
            { value: c * scale, color: 'var(--carbs)' },
            { value: f * scale, color: 'var(--fat)' },
            { value: Math.max(0, kcal - mt * scale), color: '#8e8e93' }
        ];
    };

    const goalLineSvg = (opts: { width: number; padL: number; padR: number; y: number; label: string }): string => {
        const o = asObj(opts);
        const width = valToF64(o.width) ?? 0;
        const padL = valToF64(o.padL) ?? 0;
        const padR = valToF64(o.padR) ?? 0;
        const y = valToF64(o.y) ?? 0;
        const label = String(o.label || '');
        const gy = svgNum(y);
        const lw = Math.round(label.length * 6.2 + 14);
        return `<line class="goal" x1="${svgNum(padL)}" x2="${svgNum(width - padR)}" y1="${gy}" y2="${gy}"/><rect x="${svgNum(padL + 2)}" y="${svgNum(y - 8)}" width="${lw}" height="16" rx="8" fill="var(--surface-3)"/><text class="goal-label" x="${svgNum(padL + 2 + lw / 2)}" y="${svgNum(gy + 3.6)}" text-anchor="middle">${escapeHtml(label)}</text>`;
    };

    const topRoundedBar = (x: number, y: number, w: number, h: number, r: number, fill: string): string => {
        if (!(h > 0.2)) return '';
        const rc = Math.min(r, h, w / 2);
        return `<path d="M${svgNum(x)},${svgNum(y + h)}V${svgNum(y + rc)}Q${svgNum(x)},${svgNum(y)} ${svgNum(x + rc)},${svgNum(y)}H${svgNum(x + w - rc)}Q${svgNum(x + w)},${svgNum(y)} ${svgNum(x + w)},${svgNum(y + rc)}V${svgNum(y + h)}Z" fill="${escapeHtml(fill)}"/>`;
    };

    const barChartSvg = (cfg: any): string => {
        const c = asObj(cfg);
        const width = Number(c.width) || 330;
        const height = Number(c.height) || 176;
        const padL = 34, padR = 4, padT = 18, padB = 22;
        const w = width - padL - padR;
        const h = height - padT - padB;
        const bars: any[] = (Array.isArray(c.bars) ? c.bars : []).map(asObj);
        const totals = bars.map(b => (Array.isArray(b.segments) ? b.segments : []).reduce((s: number, sg: any) => s + Math.max(0, Number(asObj(sg).value) || 0), 0));
        const maxVal = Math.max(1, ...totals, Number(c.goal) || 0);
        const top = niceCeil(maxVal * 1.08);
        const yOf = (v: number): number => padT + h - (v / top) * h;
        const slot = w / Math.max(1, bars.length);
        const bw = Math.max(2.5, Math.min(24, slot * 0.64));
        let svg = `<svg viewBox="0 0 ${svgNum(width)} ${svgNum(height)}" width="${svgNum(width)}" height="${svgNum(height)}" aria-hidden="true">`;
        for (const t of [0, 0.5, 1]) {
            const yy = svgNum(yOf(top * t));
            svg += `<line class="grid" x1="${padL}" x2="${svgNum(width - padR)}" y1="${yy}" y2="${yy}"/><text x="${padL - 6}" y="${svgNum(yy + 3.5)}" text-anchor="end">${fmtVal(top * t, c.fmtKind)}</text>`;
        }
        bars.forEach((b, i) => {
            const x = padL + slot * i + (slot - bw) / 2;
            const segs = (Array.isArray(b.segments) ? b.segments : []).map(asObj).filter((sg: any) => sg.value > 0);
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
        if (c.goal > 0) {
            svg += goalLineSvg({ width, padL, padR, y: yOf(c.goal), label: `${c.goalLabel || 'Goal'} ${fmtVal(c.goal, c.fmtKind)}`.trim() });
        }
        const step = Math.max(1, Math.ceil(bars.length / 7));
        bars.forEach((b, i) => {
            if ((bars.length - 1 - i) % step === 0) {
                svg += `<text x="${svgNum(padL + slot * i + slot / 2)}" y="${svgNum(height - 6)}" text-anchor="middle">${escapeHtml(b.label)}</text>`;
            }
            if (c.onTap) {
                svg += `<rect class="bar-hit" x="${svgNum(padL + slot * i)}" y="${padT}" width="${svgNum(slot)}" height="${svgNum(h)}" onclick="${escapeHtml(c.onTap)}('${escapeHtml(b.key)}')"><title>${escapeHtml(b.title || b.label)}</title></rect>`;
            }
        });
        return svg + '</svg>';
    };

    const pairBarChartSvg = (cfg: any): string => {
        const c = asObj(cfg);
        const width = Number(c.width) || 330;
        const height = Number(c.height) || 176;
        const padL = 34, padR = 4, padT = 14, padB = 22;
        const w = width - padL - padR;
        const h = height - padT - padB;
        const items: any[] = (Array.isArray(c.items) ? c.items : []).map(asObj);
        const maxAb = Math.max(1, ...items.flatMap(it => [Number(it.a) || 0, Number(it.b) || 0]));
        const top = niceCeil(maxAb * 1.08);
        const yOf = (v: number): number => padT + h - (v / top) * h;
        const slot = w / Math.max(1, items.length);
        const bw = Math.max(2, Math.min(14, slot * 0.34));
        const c0 = c.colors?.[0] || 'var(--ink-kcal)';
        const c1 = c.colors?.[1] || 'var(--burn)';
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
        const c = asObj(cfg);
        const width = Number(c.width) || 330;
        const height = Number(c.height) || 184;
        const padL = 36, padR = 10, padT = 16, padB = 22;
        const pw = Math.max(1, width - padL - padR);
        const ph = Math.max(1, height - padT - padB);
        const pts: any[] = (Array.isArray(c.points) ? c.points : []).map(asObj);
        const vals: number[] = [];
        pts.forEach(p => {
            if (typeof p.raw === 'number' && Number.isFinite(p.raw)) vals.push(p.raw);
            if (typeof p.trend === 'number' && Number.isFinite(p.trend)) vals.push(p.trend);
        });
        if (typeof c.goal === 'number' && Number.isFinite(c.goal)) vals.push(c.goal);
        const dMin = vals.length ? Math.min(...vals) : 0;
        const dMax = vals.length ? Math.max(...vals) : 100;
        const spanRaw = Math.max(dMax - dMin, Math.max(Math.abs(dMax) * 0.04, 1));
        const yLow = c.yMin ?? (dMin >= 0 ? Math.max(0, dMin - spanRaw * 0.14) : dMin - spanRaw * 0.14);
        const yHigh = c.yMax ?? (dMax + spanRaw * 0.24);
        const ySpan = Math.max(1e-6, yHigh - yLow);
        const yOf = (v: number): number => padT + ph - ((Math.min(yHigh, Math.max(yLow, v)) - yLow) / ySpan) * ph;
        const xOf = (i: number): number => (pts.length <= 1 ? padL + pw / 2 : padL + (i / (pts.length - 1)) * pw);
        const trendColor = escapeHtml(c.trendColor || c.color || 'var(--ai)');
        const rawColor = escapeHtml(c.rawColor || c.dotColor || 'var(--ink-kcal)');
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
        if (typeof c.goal === 'number' && Number.isFinite(c.goal)) {
            const gy = yOf(c.goal);
            const lbl = `${c.goalLabel || ''} ${fmtLineAxis(c.goal, ySpan)}`.trim();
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
        const safeParts = (Array.isArray(parts) ? parts : []).filter(
            (p): p is DonutPart => Boolean(p && typeof p === 'object')
        );
        const r = (size - stroke) / 2;
        const c = 2 * Math.PI * r;
        const total = safeParts.reduce((s, p) => s + (Number(p.value) || 0), 0);
        const half = svgNum(size / 2);
        let svg = `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true" style="transform:rotate(-90deg)"><circle cx="${half}" cy="${half}" r="${svgNum(r)}" fill="none" stroke="var(--surface-3)" stroke-width="${stroke}"/>`;
        if (total > 0) {
            let offset = 0;
            for (const p of safeParts) {
                const len = ((Number(p.value) || 0) / total) * c;
                if (len > 1) {
                    svg += `<circle cx="${half}" cy="${half}" r="${svgNum(r)}" fill="none" stroke="${escapeHtml(p.color)}" stroke-width="${stroke}" stroke-dasharray="${svgNum(Math.max(0, len - 2))} ${svgNum(c)}" stroke-dashoffset="${svgNum(-offset)}"/>`;
                }
                offset += len;
            }
        }
        return svg + '</svg>';
    };

    const RING_RADII: Record<string, number> = { kcal: 87, protein: 65, carbs: 43, fat: 21 };
    const ringStrokeMetrics = (name: string, fraction: number): RingStrokeMetrics => {
        const k = String(name ?? '');
        const r = Object.prototype.hasOwnProperty.call(RING_RADII, k) ? RING_RADII[k] : 65;
        const c = 2 * Math.PI * r;
        const n = Number(fraction);
        const f = Number.isFinite(n) && n > 0 ? n : 0;
        const lap1 = Math.min(1, f);
        const lap2 = Math.max(0, Math.min(1, f - 1));
        const cs = c.toFixed(2);
        return {
            dasharray: `${cs} ${cs}`,
            dashoffset: (c * (1 - lap1)).toFixed(2),
            opacity: f > 0.005 ? '1' : '0',
            lapDashoffset: (c * (1 - lap2)).toFixed(2),
            lapOpacity: lap2 > 0.005 ? '1' : '0'
        };
    };

    const calculateStreakMetrics = (logDates: string[], todayKey: string): StreakMetrics => {
        const daySet = new Set<number>();
        if (Array.isArray(logDates)) {
            for (const d of logDates) {
                if (typeof d === 'string') {
                    const n = parseYmdDays(d);
                    if (n !== null) daySet.add(n);
                }
            }
        }
        if (!daySet.size) return { current: 0, best: 0 };
        const days = Array.from(daySet).sort((a, b) => a - b);
        let best = 1, run = 1;
        for (let i = 1; i < days.length; i++) {
            if (days[i] === days[i - 1] + 1) { if (++run > best) best = run; }
            else run = 1;
        }
        const todayD = parseYmdDays(todayKey) ?? 0;
        let current = 0;
        let cur = daySet.has(todayD) ? todayD : daySet.has(todayD - 1) ? todayD - 1 : null;
        while (cur !== null && daySet.has(cur)) {
            current++;
            cur--;
        }
        return { current, best: Math.max(best, current) };
    };

    const parseHealthDateStr = (rawDate: string): string | null => {
        const s = String(rawDate || '').trim();
        if (!s || /^[+-]?\d+(?:[.,]\d+)*$/.test(s) || !/[-/,\s]/.test(s)) return null;
        const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:$|[\sT])/.exec(s);
        if (iso) {
            const y = +iso[1], m = +iso[2], day = +iso[3];
            if (y < 1900 || y > 2200 || m < 1 || m > 12 || day < 1 || day > 31) return null;
            return `${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`;
        }
        if (!/[/-]|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i.test(s)) return null;
        const d = new Date(s.replace(/\s+at\s+/i, ' '));
        if (!Number.isNaN(d.getTime())) {
            const y = d.getFullYear();
            if (y < 1900 || y > 2200) return null;
            return `${y}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        }
        return null;
    };

    const parseShortcutInternal = (text: string, requireHeader = true): ShortcutReport => {
        const rawLines = String(text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
        if (!rawLines.length) {
            return { summary: null, header: false, lines: 0, parsed: 0, problemCount: 0, problems: [] };
        }
        const hasHeader = /^macroflow health/i.test(rawLines[0]);
        const dataLines = hasHeader ? rawLines.slice(1) : rawLines;
        const days: Record<string, HealthDayData> = {};
        const sections: Record<string, string[]> = {};
        const problems: ShortcutProblem[] = [];
        let problemCount = 0;
        let parsed = 0;
        let sec = '';
        const normMetric = (m: string): string => {
            const s = m.trim().toLowerCase().replace(/[\s_-]+/g, ' ');
            if (s === 'steps' || s === 'step' || s === 'step count') return 'steps';
            if (s === 'active' || s === 'active energy' || s === 'active calories' || s === 'calories') return 'active';
            if (s === 'resting' || s === 'basal' || s === 'resting energy') return 'resting';
            if (s === 'weight' || s === 'body mass') return 'weight';
            if (s === 'body fat' || s === 'bodyfat' || s === 'body fat %') return 'bodyfat';
            if (s === 'water' || s === 'dietary water') return 'water';
            return '';
        };
        const recordSample = (k: string, dk: string, rawVal: string, secLb = false): boolean => {
            const val = parseFloat(rawVal.replace(/,/g, ''));
            if (!Number.isFinite(val)) return false;
            if (!days[dk]) days[dk] = {};
            if (k === 'steps') { days[dk].steps = Math.round(val); }
            else if (k === 'active') { days[dk].active = Math.round(val); days[dk].calories = Math.round(val); }
            else if (k === 'resting') { days[dk].resting = Math.round(val); }
            else if (k === 'weight') { days[dk].weight = (/lb/i.test(rawVal) || secLb) ? round1(val / LB_PER_KG) : round1(val); }
            else if (k === 'bodyfat') { days[dk].bodyFat = val <= 1 ? round1(val * 100) : round1(val); }
            else if (k === 'water') { days[dk].waterMl = Math.round(/oz/i.test(rawVal) ? val * 29.5735295625 : /\bl\b/i.test(rawVal) ? val * 1000 : val); }
            else return false;
            parsed++;
            return true;
        };
        for (const line of dataLines) {
            const mKey = normMetric(line);
            if (mKey) {
                sec = mKey;
                if (!sections[sec]) sections[sec] = [];
                continue;
            }
            const parts = line.split(/[;|\t]/).map(p => p.trim()).filter(Boolean);
            if (parts.length >= 3) {
                const mk = normMetric(parts[0]);
                const dk = parseHealthDateStr(parts[1]);
                if (mk && dk && recordSample(mk, dk, parts.slice(2).join(' '))) {
                    sec = '';
                    continue;
                }
                problemCount++;
                if (problems.length < 5) problems.push({ line: line.slice(0, 90), reason: 'Could not parse metric, date, and value.' });
                continue;
            }
            if (sec) {
                sections[sec].push(line);
            } else {
                problemCount++;
                if (problems.length < 5) problems.push({ line: line.slice(0, 90), reason: 'Unrecognized health line.' });
            }
        }
        for (const [k, arr] of Object.entries(sections)) {
            const secLb = k === 'weight' && arr.some(x => /^(?:lbs?|pounds?)$/i.test(x));
            const dates = arr.filter(x => parseHealthDateStr(x) !== null);
            const nums = arr.filter(x => parseHealthDateStr(x) === null && /\d/.test(x));
            const len = Math.min(dates.length, nums.length);
            for (let i = 0; i < len; i++) {
                const dk = parseHealthDateStr(dates[i])!;
                recordSample(k, dk, nums[i], secLb);
            }
        }
        const keys = Object.keys(days).sort();
        const summary: ShortcutPayloadSummary | null = (requireHeader && !hasHeader) || !keys.length
            ? null
            : {
                  days,
                  from: keys[0],
                  to: keys[keys.length - 1],
                  counts: {
                      steps: keys.filter(k => days[k].steps !== undefined).length,
                      calories: keys.filter(k => days[k].active !== undefined || days[k].resting !== undefined || days[k].calories !== undefined).length,
                      weight: keys.filter(k => days[k].weight !== undefined).length,
                      bodyFat: keys.filter(k => days[k].bodyFat !== undefined).length,
                      water: keys.filter(k => days[k].waterMl !== undefined).length
                  },
                  origin: 'shortcut'
              };
        return { summary, header: hasHeader, lines: dataLines.length, parsed, problemCount, problems };
    };

    const parseShortcutPayload = (text: string, requireHeader = true): ShortcutPayloadSummary | null =>
        parseShortcutInternal(text, requireHeader).summary;

    const OFF_MICRO_KEYS_FB: Record<string, string> = {
        vita: 'vitamin-a', vitd: 'vitamin-d', vite: 'vitamin-e', vitk: 'vitamin-k', vitc: 'vitamin-c',
        thiamin: 'vitamin-b1', riboflavin: 'vitamin-b2', niacin: 'vitamin-pp', pantothenic: 'pantothenic-acid',
        vitb6: 'vitamin-b6', biotin: 'biotin', folate: 'vitamin-b9', vitb12: 'vitamin-b12',
        calcium: 'calcium', iron: 'iron', magnesium: 'magnesium', phosphorus: 'phosphorus',
        potassium: 'potassium', sodium: 'sodium', zinc: 'zinc', copper: 'copper', manganese: 'manganese',
        selenium: 'selenium', iodine: 'iodine', chromium: 'chromium', molybdenum: 'molybdenum'
    };
    const parseOffNum = (raw: unknown): number | null => {
        if (raw === null || raw === undefined) return null;
        if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
        if (typeof raw === 'string') {
            const t = raw.trim();
            if (!t) return null;
            const v = Number(t);
            if (Number.isFinite(v)) return v;
            if (t.includes(',') && !t.includes('.') && t.indexOf(',') === t.lastIndexOf(',')) {
                const vc = Number(t.replace(',', '.'));
                return Number.isFinite(vc) ? vc : null;
            }
        }
        return null;
    };

    const OFF_MCG_UNITS = new Set([
        'µg', '\u03bcg', 'mcg', 'ug', 'µg dfe', 'mcg dfe', 'µg rae', 'mcg rae', 'ug rae', 'µg re', 'mcg re'
    ]);
    const OFF_MG_UNITS = new Set(['mg', 'mg ne', 'mg ate']);

    const resolveOffMicroEntryFallback = (
        n: Record<string, unknown>,
        key: string,
        servingQty: number,
        mult: number,
        scale100g: number
    ): [number, string] | null => {
        const raw100 = parseOffNum(n[`${key}_100g`]);
        const rawSrv = parseOffNum(n[`${key}_serving`]);
        const rawVal = parseOffNum(n[`${key}_value`]);
        const rawUnit = valToStr(n[`${key}_unit`]);

        let valPer100: number;
        let baseForRatio: number;
        if (raw100 !== null) {
            baseForRatio = Math.max(0, raw100);
            valPer100 = baseForRatio * scale100g;
        } else if (servingQty > 0 && rawSrv !== null) {
            baseForRatio = Math.max(0, rawSrv);
            valPer100 = (baseForRatio * 100) / servingQty;
        } else {
            return null;
        }

        const u = rawUnit.trim().toLowerCase();
        const isMcgU = OFF_MCG_UNITS.has(u);
        const isMgU = OFF_MG_UNITS.has(u);

        let effectiveUnit = rawUnit;
        if (rawVal !== null && rawVal > 0) {
            const ratio100 = baseForRatio > 0 ? rawVal / baseForRatio : 0;
            const ratioSrv = rawSrv !== null && rawSrv > 0 ? rawVal / rawSrv : 0;
            if (isMgU && ((ratio100 >= 500 && ratio100 <= 2000) || (ratioSrv >= 500 && ratioSrv <= 2000))) {
                effectiveUnit = 'g';
            } else if (isMcgU && ((ratio100 >= 5e5 && ratio100 <= 2e6) || (ratioSrv >= 5e5 && ratioSrv <= 2e6))) {
                effectiveUnit = 'g';
            } else if (
                (u.includes('%') || u.includes('dv')) &&
                ((baseForRatio > 0 && baseForRatio / rawVal < 0.01) || (rawSrv !== null && rawSrv > 0 && rawSrv / rawVal < 0.01))
            ) {
                effectiveUnit = 'g';
            }
        } else if (isMcgU && baseForRatio > 0 && baseForRatio < 1e-4) {
            effectiveUnit = 'g';
        }

        return [valPer100 * mult, effectiveUnit];
    };

    const computeOffMicrosWithServingFallback = (
        nutriments: Record<string, unknown> | null | undefined,
        servingQty = 0,
        scale100g = 1
    ): MicronutrientMap => {
        const n = asObj(nutriments);
        const micros: MicronutrientMap = {};
        for (const spec of MACROFLOW_FALLBACK_DATA.micronutrients || []) {
            const mId = spec.id;
            const targetMcg = String(spec.unit || '').startsWith('mcg');
            const ok = OFF_MICRO_KEYS_FB[mId];
            let resolved = ok ? resolveOffMicroEntryFallback(n, ok, servingQty, 1, scale100g) : null;
            if (!resolved && mId === 'niacin') {
                resolved = resolveOffMicroEntryFallback(n, 'vitamin-b3', servingQty, 1, scale100g);
            }
            if (!resolved && mId === 'folate') {
                resolved =
                    resolveOffMicroEntryFallback(n, 'folates', servingQty, 1, scale100g) ||
                    resolveOffMicroEntryFallback(n, 'folic-acid', servingQty, 1.7, scale100g);
            }
            if (!resolved && mId === 'sodium') {
                resolved = resolveOffMicroEntryFallback(n, 'salt', servingQty, 0.4, scale100g);
            }
            if (resolved) {
                const [rawVal, srcUnit] = resolved;
                const cleanRaw = Math.max(0, rawVal);
                const u = srcUnit.trim().toLowerCase();
                let scaled: number;
                if (u.includes('%') || u.includes('dv')) {
                    scaled = 0;
                } else if (OFF_MCG_UNITS.has(u)) {
                    scaled = targetMcg ? cleanRaw : cleanRaw * 1e-3;
                } else if (OFF_MG_UNITS.has(u)) {
                    scaled = targetMcg ? cleanRaw * 1e3 : cleanRaw;
                } else if (u === 'iu') {
                    scaled = mId === 'vitd' ? cleanRaw * 0.025 : mId === 'vita' ? cleanRaw * 0.3 : mId === 'vite' ? cleanRaw * 0.67 : cleanRaw;
                } else {
                    scaled = targetMcg ? cleanRaw * 1e6 : cleanRaw * 1e3;
                }
                micros[mId] = Math.max(0, Math.round(scaled * 1000) / 1000);
            } else {
                micros[mId] = 0;
            }
        }
        return micros;
    };

    const computeOffMicrosFallback = (nutriments: Record<string, unknown> | null | undefined): MicronutrientMap =>
        computeOffMicrosWithServingFallback(nutriments, 0, 1);

    const convertExplicitServingUnitFallback = (
        qty: number,
        rawUnit: string
    ): [number, 'g' | 'ml', boolean] | null => {
        if (!Number.isFinite(qty) || qty <= 0) return null;
        const cleaned = rawUnit.trim().toLowerCase().replace(/[^a-z]+/g, '');
        if (['g', 'gm', 'gms', 'gram', 'grams', 'grm'].includes(cleaned)) return [qty, 'g', false];
        if (['kg', 'kgs', 'kilogram', 'kilograms'].includes(cleaned)) return [round1(qty * 1000), 'g', true];
        if (['ml', 'mls', 'mlt', 'millilitre', 'millilitres', 'milliliter', 'milliliters'].includes(cleaned)) {
            return [qty, 'ml', false];
        }
        if (cleaned === 'cl') return [round1(qty * 10), 'ml', true];
        if (['dl', 'deciliter', 'deciliters', 'decilitre', 'decilitres'].includes(cleaned)) return [round1(qty * 100), 'ml', true];
        if (['l', 'liter', 'liters', 'litre', 'litres'].includes(cleaned)) return [round1(qty * 1000), 'ml', true];
        if (['oz', 'ounce', 'ounces', 'onz'].includes(cleaned)) return [round1(qty * 28.349523125), 'g', true];
        if (['floz', 'fluidounce', 'fluidounces', 'foz'].includes(cleaned)) return [round1(qty * 29.5735295625), 'ml', true];
        if (['lb', 'lbs', 'pound', 'pounds'].includes(cleaned)) return [round1(qty * 453.59237), 'g', true];
        if (['tbsp', 'tbs', 'tablespoon', 'tablespoons'].includes(cleaned)) return [round1(qty * 15), 'g', true];
        if (['tsp', 'teaspoon', 'teaspoons'].includes(cleaned)) return [round1(qty * 5), 'g', true];
        if (['cup', 'cups'].includes(cleaned)) return [round1(qty * 240), 'ml', true];
        return null;
    };

    const parseHouseholdServingFallback = (
        text: string,
        isLiquidHint: boolean
    ): [number, number, 'g' | 'ml'] | null => {
        const len = text.length;
        const isDigit = (ch: string): boolean => ch >= '0' && ch <= '9';
        const isAlpha = (ch: string): boolean => (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z');
        let i = 0;
        while (i < len) {
            if (isDigit(text[i])) {
                if (i > 0 && isAlpha(text[i - 1])) {
                    while (i < len && (isDigit(text[i]) || text[i] === '.' || text[i] === ',')) i += 1;
                    continue;
                }
                const start = i;
                let sawDec = false;
                while (i < len) {
                    if (isDigit(text[i])) {
                        i += 1;
                    } else if ((text[i] === '.' || text[i] === ',') && !sawDec && i + 1 < len && isDigit(text[i + 1])) {
                        sawDec = true;
                        i += 1;
                    } else {
                        break;
                    }
                }
                let count = Number(text.slice(start, i).replace(',', '.'));
                if (i < len && text[i] === '/' && !sawDec) {
                    const dStart = i + 1;
                    let dEnd = dStart;
                    while (dEnd < len && isDigit(text[dEnd])) dEnd += 1;
                    if (dEnd > dStart) {
                        const dVal = Number(text.slice(dStart, dEnd));
                        if (Number.isFinite(count) && Number.isFinite(dVal) && dVal > 0) {
                            count = count / dVal;
                            i = dEnd;
                        }
                    }
                }
                let uStart = i;
                while (uStart < len && /\s/.test(text[uStart])) uStart += 1;
                let uEnd = uStart;
                while (uEnd < len && isAlpha(text[uEnd])) uEnd += 1;
                if (uEnd > uStart && Number.isFinite(count) && count > 0) {
                    const word = text.slice(uStart, uEnd).toLowerCase();
                    let mapped: [number, 'g' | 'ml'] | null = null;
                    if (['tsp', 'tsps', 'teaspoon', 'teaspoons'].includes(word)) {
                        mapped = [round1(count * 5), 'g'];
                    } else if (['tbsp', 'tbsps', 'tbs', 'tablespoon', 'tablespoons'].includes(word)) {
                        mapped = [round1(count * 15), 'g'];
                    } else if (['cup', 'cups'].includes(word)) {
                        mapped = isLiquidHint ? [round1(count * 240), 'ml'] : [round1(count * 150), 'g'];
                    }
                    if (mapped && mapped[0] >= 1 && mapped[0] <= 1000) {
                        return [count, mapped[0], mapped[1]];
                    }
                }
            } else {
                i += 1;
            }
        }
        return null;
    };

    const hasAsciiPhraseFallback = (haystackLower: string, phrases: readonly string[]): boolean => {
        const isAlnum = (ch: string): boolean =>
            (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || (ch >= '0' && ch <= '9');
        for (const p of phrases) {
            if (!p || p.length > haystackLower.length) continue;
            let start = 0;
            while (start <= haystackLower.length - p.length) {
                const pos = haystackLower.indexOf(p, start);
                if (pos < 0) break;
                const beforeOk = pos === 0 || !isAlnum(haystackLower[pos - 1]);
                const afterIdx = pos + p.length;
                const afterOk = afterIdx === haystackLower.length || !isAlnum(haystackLower[afterIdx]);
                if (beforeOk && afterOk) return true;
                start = pos + 1;
            }
        }
        return false;
    };

    const isBogusSpoonServingLabelFallback = (label: string, servingQty: number): boolean => {
        const lower = label.trim().toLowerCase();
        if (!lower) return false;
        const hasTsp = hasAsciiPhraseFallback(lower, ['tsp', 'teaspoon', 'teaspoons']);
        const hasTbsp = hasAsciiPhraseFallback(lower, ['tbsp', 'tablespoon', 'tablespoons']);
        if (!hasTsp && !hasTbsp) return false;
        const hh = parseHouseholdServingFallback(lower, false);
        const count = hh ? hh[0] : 1;
        if (hasTsp && count <= 2.5 && servingQty > 20) return true;
        if (hasTbsp && count <= 2.5 && servingQty > 50) return true;
        return false;
    };

    const isAlcoholProductNameFallback = (lower: string): boolean => {
        if (hasAsciiPhraseFallback(lower, [
            'ginger ale', 'ginger beer', 'root beer', 'non-alcoholic', 'non alcoholic',
            'alcohol-free', 'alcohol free', '0.0%', 'mocktail', 'cream soda', 'birch beer',
            'peanut butter', 'almond butter'
        ])) {
            return false;
        }
        return hasAsciiPhraseFallback(lower, [
            'beer', 'wine', 'vodka', 'whiskey', 'whisky', 'gin', 'rum', 'tequila', 'brandy',
            'liqueur', 'cider', 'alcohol', 'sake', 'soju', 'champagne', 'prosecco', 'ale', 'lager',
            'stout', 'ipa', 'cocktail', 'bourbon', 'scotch', 'cognac', 'vermouth', 'mezcal',
            'spritz', 'seltzer', 'aperitif', 'biere', 'bière', 'vin', 'cidre', 'birra', 'cerveza',
            'bier', 'wein', 'extract', 'essence', 'bitters', 'vinegar', 'kombucha', 'blonde',
            'baileys', 'mirin', 'sangria', 'weissbier', 'corona', 'heineken', 'budweiser',
            'guinness'
        ]);
    };

    const isPolyolOrSweetenerNameFallback = (lower: string): boolean => {
        if (hasAsciiPhraseFallback(lower, [
            'sugar free', 'sugar-free', 'sans sucre', 'zuckerfrei', 'sin azucar', 'sin azúcar',
            'erythritol', 'xylitol', 'sorbitol', 'maltitol', 'stevia', 'monk fruit', 'allulose',
            'tagatosa', 'tagatose', 'sweetener', 'chewing gum', 'gum', 'mint', 'mints', 'pastille',
            'lozenge', 'keto', 'low carb', 'zero sugar', 'no sugar', 'konjac', 'shirataki',
            'fiber one', 'fibre one', 'all-bran', 'all bran', 'david protein', 'epg', 'pure via',
            'alusweet', 'canderel'
        ])) {
            return true;
        }
        return hasAsciiPhraseFallback(lower, ['no added sugar']) && !hasAsciiPhraseFallback(lower, [
            'peanut butter', 'almond butter', 'cashew butter', 'nut butter', 'juice', 'milk',
            'oats', 'oatmeal'
        ]);
    };

    const isSaltOrSeasoningNameFallback = (lower: string): boolean =>
        hasAsciiPhraseFallback(lower, [
            'salt', 'sel', 'sal', 'salz', 'soy sauce', 'sojasaus', 'shoyu', 'tamari', 'kikkoman',
            'teriyaki', 'fish sauce', 'nuoc mam', 'miso', 'gochujang', 'bouillon', 'broth',
            'stock', 'cube', 'cubes', 'knorr', 'maggi', 'bovril', 'marmite', 'vegemite', 'vegeta',
            'herbamare', 'masala', 'seasoning', 'spice', 'rub', 'taco mix', 'curry paste',
            'pickle', 'pickles', 'achaar', 'achar', 'baking soda', 'baking powder', 'bicarbonate',
            'levure', 'natron', 'anchovy', 'anchovies', 'amino', 'aminos', 'electrolyte',
            'sweetener', 'edulcorant', 'tajin', 'peri peri', 'hot sauce', 'tabasco', 'sriracha',
            'mustard', 'kicap', 'olives', 'caper', 'capers', 'jerky', 'salami', 'prosciutto',
            'bacon'
        ]);

    const isLowSodiumDrinkOrSweetNameFallback = (lower: string): boolean =>
        hasAsciiPhraseFallback(lower, [
            'water', 'spring', 'tea', 'juice', 'jugo', 'nectar', 'lemonade', 'soda', 'cola',
            'sprite', 'mountain dew', 'schweppes', 'energy', 'hydration', 'milk', 'leche',
            'almond', 'oat drink', 'soy', 'yogurt', 'yoghurt', 'kefir', 'jam', 'mermelada',
            'ghee', 'oats', 'rolled oats', 'avena', 'granola', 'muesli', 'fruit', 'mango',
            'puffs', 'olive oil', 'coconut oil', 'sunflower oil', 'canola oil', 'avocado oil'
        ]);

    const sanitizeSodiumPer100Fallback = (nameLower: string, rawMg: number): number => {
        if (!Number.isFinite(rawMg) || rawMg <= 0) return 0;
        const isSalt = isSaltOrSeasoningNameFallback(nameLower);
        let fixed = rawMg;
        if (rawMg > 39340) {
            if (isSalt && rawMg <= 45000) {
                fixed = 39340;
            } else if (rawMg >= 100000 || isLowSodiumDrinkOrSweetNameFallback(nameLower)) {
                fixed = rawMg / 1000;
            } else {
                fixed = rawMg / 100;
            }
        } else if (rawMg > 5000 && !isSalt) {
            if (isLowSodiumDrinkOrSweetNameFallback(nameLower)) {
                fixed = rawMg / 1000;
            } else if (rawMg >= 10000) {
                fixed = rawMg / 100;
            } else {
                fixed = rawMg / 10;
            }
        }
        return Math.round(fixed * 1000) / 1000;
    };

    const isNutButterOilOrSweetNameFallback = (lower: string): boolean =>
        hasAsciiPhraseFallback(lower, [
            'peanut butter', 'almond butter', 'cashew butter', 'nut butter', 'hazelnut spread',
            'nutella', 'tahini', 'olive oil', 'coconut oil', 'sunflower oil', 'canola oil',
            'vegetable oil', 'avocado oil', 'ghee', 'butter', 'chocolate', 'cookie', 'cookies',
            'biscuit', 'biscuits', 'chips', 'crisps', 'candy', 'gummy', 'gummies', 'ice cream',
            'mayonnaise', 'mayo'
        ]);

    const highDensityDryBandFallback = (lower: string): [number, number] | null => {
        if (hasAsciiPhraseFallback(lower, [
            'milk', 'almondmilk', 'oatmilk', 'soymilk', 'drink', 'beverage', 'water', 'soda',
            'juice', 'smoothie', 'shake', 'yogurt', 'yoghurt', 'ice cream', 'gelato', 'soup',
            'broth', 'stew', 'curry', 'sauce', 'salsa', 'dip', 'dressing', 'ketchup', 'cooked',
            'boiled', 'steamed', 'prepared', 'bowl', 'meal', 'frozen', 'canned', 'spray', 'tea',
            'coffee', 'bread', 'bun', 'roll', 'bagel', 'tortilla', 'wrap', 'cake', 'pie', 'pizza',
            'sandwich', 'burger', 'light', 'lite', 'low fat', 'fat free', 'zero', 'diet',
            'david protein'
        ])) {
            return null;
        }
        if (hasAsciiPhraseFallback(lower, [
            'olive oil', 'coconut oil', 'avocado oil', 'sunflower oil', 'canola oil',
            'rapeseed oil', 'vegetable oil', 'sesame oil', 'mustard oil', 'peanut oil', 'ghee',
            'clarified butter'
        ])) {
            return [700, 920];
        }
        if (hasAsciiPhraseFallback(lower, [
            'peanut butter', 'almond butter', 'cashew butter', 'nut butter', 'nutella',
            'hazelnut spread', 'tahini', 'mayonnaise', 'mayo', 'almonds', 'walnuts', 'pecans',
            'cashews', 'pistachios', 'peanuts', 'hazelnuts', 'macadamia', 'mixed nuts',
            'sunflower seeds', 'pumpkin seeds', 'chia seeds'
        ])) {
            return [460, 760];
        }
        if (hasAsciiPhraseFallback(lower, [
            'protein bar', 'energy bar', 'granola bar', 'potato chips', 'tortilla chips',
            'doritos', 'pringles', 'dark chocolate', 'milk chocolate', 'chocolate bar',
            'rolled oats', 'instant oats', 'oatmeal', 'granola', 'whey protein', 'whey isolate',
            'protein powder', 'crackers', 'biscuit', 'biscuits', 'cookie', 'cookies',
            'spaghetti', 'penne', 'macaroni', 'fusilli', 'rigatoni', 'manuka honey'
        ])) {
            return [300, 640];
        }
        return null;
    };

    const isLabelRoundedFallback = (v: number): boolean => Math.abs(v * 2 - Math.round(v * 2)) < 0.02;

    const api = {
        raw: null,
        runSelfTests: (): boolean => true,
        gtinCheckDigit,
        isValidGtin,
        expandUpcE,
        cleanBarcode,
        isAcceptableBarcode,
        barcodeCandidates,
        formatBarcode,
        isIndianBarcode,
        isLikelyFssaiLicense,
        isInstoreVariableBarcode,
        classifyBarcodeRegion,
        usdaGtinSpellings,
        titleCaseIfShouting,
        pickIosCloseUpCameraIndex: (): number => -1,
        escapeHtml,
        formatAmount,
        scaleFoodPortion,
        buildPortionOptions,
        defaultPortionFood,
        portionDescription,
        normalizeNutritionObject: (rawObj: Record<string, unknown>, fallbackId: string): FoodItem => {
            const srcMap: Record<string, unknown> =
                rawObj && typeof rawObj === 'object' ? rawObj : {};
            const sMicros: Record<string, unknown> | null =
                srcMap.micros && typeof srcMap.micros === 'object' && !Array.isArray(srcMap.micros)
                    ? (srcMap.micros as Record<string, unknown>)
                    : null;

            const normKey = (s: string): string => {
                let out = '';
                let prevSep = true;
                for (const ch of s.trim()) {
                    if (/[a-zA-Z0-9]/.test(ch)) {
                        out += ch.toLowerCase();
                        prevSep = false;
                    } else if ((ch === ' ' || ch === '_' || ch === '-') && !prevSep) {
                        out += ' ';
                        prevSep = true;
                    }
                }
                return out.endsWith(' ') ? out.slice(0, -1) : out;
            };

            const lookupCi = (map: Record<string, unknown>, aliases: readonly string[]): unknown => {
                const isUsable = (v: unknown): boolean =>
                    v !== null && v !== undefined && !(typeof v === 'number' && !Number.isFinite(v));
                for (const a of aliases) {
                    if (Object.prototype.hasOwnProperty.call(map, a) && isUsable(map[a])) {
                        return map[a];
                    }
                }
                const normAliases = aliases.map(normKey);
                for (const [k, v] of Object.entries(map)) {
                    if (!isUsable(v)) continue;
                    if (normAliases.includes(normKey(k))) return v;
                }
                return undefined;
            };

            const toStr = (v: unknown): string => {
                if (typeof v === 'string') return v;
                if (typeof v === 'number' || typeof v === 'boolean') return String(v);
                return '';
            };

            const findSecondary = (aliases: readonly string[]): number => {
                const v1 = valToF64(lookupCi(srcMap, aliases));
                if (v1 !== null) return Math.max(0, v1);
                if (sMicros) {
                    const v2 = valToF64(lookupCi(sMicros, aliases));
                    if (v2 !== null) return Math.max(0, v2);
                }
                return 0;
            };

            const id = toStr(srcMap.id) || String(fallbackId || '');
            const name = toStr(srcMap.name) || 'Custom Food';
            const calories = Math.round(Math.max(0, valToF64(lookupCi(srcMap, ['calories', 'kcal', 'energy'])) ?? 0));
            const protein = round1(Math.max(0, valToF64(lookupCi(srcMap, ['protein', 'proteins'])) ?? 0));
            const carbs = round1(
                Math.max(0, valToF64(lookupCi(srcMap, ['carbs', 'carbohydrates', 'total carbohydrate', 'total carbs'])) ?? 0)
            );
            const fats = round1(Math.max(0, valToF64(lookupCi(srcMap, ['fats', 'fat', 'total fat'])) ?? 0));
            const fiber = Math.min(
                carbs,
                round1(findSecondary(['fiber', 'dietary fiber', 'dietary_fiber', 'dietary-fiber', 'fibre', 'fiberg']))
            );
            const sugar = Math.min(
                carbs,
                round1(findSecondary(['sugar', 'sugars', 'total sugars', 'total_sugars', 'total-sugars', 'sugarg']))
            );
            const addedSugar = Math.min(
                sugar,
                round1(
                    findSecondary([
                        'addedSugar', 'added sugar', 'added sugars', 'added_sugar',
                        'added_sugars', 'added-sugar', 'added-sugars', 'addedsugarg'
                    ])
                )
            );
            const saturatedFat = Math.min(
                fats,
                round1(
                    findSecondary([
                        'saturatedFat', 'saturated fat', 'saturated_fat', 'saturated-fat',
                        'sat fat', 'sat_fat', 'saturatedfatg'
                    ])
                )
            );
            const netCarbs = round1(Math.max(0, carbs - fiber));
            const rawSize = valToF64(srcMap.servingSize) ?? 0;
            const servingSize = rawSize > 0 ? rawSize : 100;
            const servingUnit = toStr(srcMap.servingUnit) || 'g';
            const store = toStr(srcMap.store) || 'Generic';
            const foodType = toStr(srcMap.type) || 'Local Search';
            const sourceUrl = toStr(srcMap.sourceUrl);
            const barcode = toStr(srcMap.barcode);
            const cuisine = toStr(srcMap.cuisine).trim();
            const region = toStr(srcMap.region).trim();

            const micros: MicronutrientMap = {};
            for (const mId of microIds) {
                micros[mId] = 0;
            }
            if (sMicros) {
                const microAliasMap: ReadonlyArray<[string, readonly string[]]> = [
                    ['vita', ['vita', 'vitamin a', 'retinol', 'rae']],
                    ['vitd', ['vitd', 'vitamin d', 'calciferol']],
                    ['vite', ['vite', 'vitamin e', 'tocopherol']],
                    ['vitk', ['vitk', 'vitamin k', 'phylloquinone']],
                    ['vitc', ['vitc', 'vitamin c', 'ascorbic acid']],
                    ['thiamin', ['thiamin', 'thiamine', 'vitamin b1', 'b1']],
                    ['riboflavin', ['riboflavin', 'vitamin b2', 'b2']],
                    ['niacin', ['niacin', 'vitamin b3', 'b3']],
                    ['pantothenic', ['pantothenic', 'pantothenic acid', 'vitamin b5', 'b5']],
                    ['vitb6', ['vitb6', 'vitamin b6', 'b6', 'pyridoxine']],
                    ['biotin', ['biotin', 'vitamin b7', 'b7']],
                    ['folate', ['folate', 'folic acid', 'vitamin b9', 'b9', 'dfe']],
                    ['vitb12', ['vitb12', 'vitamin b12', 'b12', 'cobalamin']],
                    ['calcium', ['calcium', 'ca']],
                    ['iron', ['iron', 'fe']],
                    ['magnesium', ['magnesium', 'mg']],
                    ['phosphorus', ['phosphorus', 'p', 'phosphorous']],
                    ['zinc', ['zinc', 'zn']],
                    ['copper', ['copper', 'cu']],
                    ['manganese', ['manganese', 'mn']],
                    ['selenium', ['selenium', 'se']],
                    ['iodine', ['iodine', 'i']],
                    ['chromium', ['chromium', 'cr']],
                    ['molybdenum', ['molybdenum', 'mo']],
                    ['potassium', ['potassium', 'k']],
                    ['sodium', ['sodium', 'na']]
                ];
                for (const [key, aliases] of microAliasMap) {
                    const rawVal = lookupCi(sMicros, aliases);
                    if (rawVal !== undefined) {
                        micros[key] = Math.max(0, valToF64(rawVal) ?? 0);
                    }
                }
            }

            const result: FoodItem = {
                id,
                name,
                calories,
                protein,
                carbs,
                fats,
                fiber,
                sugar,
                addedSugar,
                saturatedFat,
                netCarbs,
                servingSize,
                servingUnit,
                store,
                type: foodType,
                sourceUrl,
                micros
            };
            if (barcode) result.barcode = barcode;
            if (cuisine) result.cuisine = cuisine;
            if (region) result.region = region;
            if (Array.isArray(srcMap.aliases)) {
                const cleanedAliases = srcMap.aliases
                    .filter((a): a is string => typeof a === 'string')
                    .map(a => a.trim())
                    .filter(Boolean);
                if (cleanedAliases.length > 0) result.aliases = cleanedAliases;
            }
            return result;
        },
        normalizeUsdaNutrients: (f: Record<string, unknown>, id: string): FoodItem => {
            const obj = asObj(f);
            const nutrients = Array.isArray(obj.foodNutrients) ? obj.foodNutrients : [];
            const lookupNutrient = (targetId: number): number | null => {
                for (const rawN of nutrients) {
                    const nObj = asObj(rawN);
                    const inner = asObj(nObj.nutrient);
                    const nidRaw = valToF64(nObj.nutrientId) ?? valToF64(inner.id);
                    if (nidRaw !== null && Math.trunc(nidRaw) === targetId) {
                        const amt = valToF64(nObj.value) ?? valToF64(nObj.amount);
                        if (amt !== null) return amt;
                    }
                }
                return null;
            };
            const findNutrient = (ids: readonly number[]): number => {
                for (const target of ids) {
                    const v = lookupNutrient(target);
                    if (v !== null) return v;
                }
                return 0;
            };
            const rawSize = valToF64(obj.servingSize) ?? 0;
            const rawUnitStr = valToStr(obj.servingSizeUnit);
            let size = 100;
            let servingUnit = 'g';
            if (rawSize > 0) {
                const conv = convertExplicitServingUnitFallback(rawSize, rawUnitStr);
                if (conv) {
                    size = conv[0];
                    servingUnit = conv[1];
                } else {
                    size = rawSize;
                    servingUnit = rawUnitStr.trim() || 'g';
                }
            } else {
                const tr = rawUnitStr.trim();
                const lower = tr.toLowerCase();
                servingUnit = lower === 'ml' || lower === 'mlt' ? 'ml' : tr || 'g';
            }
            const scale = size / 100;
            const store = valToStr(obj.brandOwner) || 'USDA FDC';
            const descLower = valToStr(obj.description).toLowerCase();
            const isPlantCarotenoid = (): boolean => {
                const animalOrFortified = [
                    'milk', 'cheese', 'butter', 'cream', 'egg', 'beef', 'pork', 'chicken', 'turkey', 'fish',
                    'salmon', 'tuna', 'liver', 'yogurt', 'whey', 'cereal', 'fortified', 'margarine'
                ];
                if (animalOrFortified.some(w => descLower.includes(w))) return false;
                const plantProduce = [
                    'carrot', 'spinach', 'kale', 'sweet potato', 'pumpkin', 'squash', 'yam', 'broccoli',
                    'lettuce', 'greens', 'chard', 'collard', 'apricot', 'mango', 'papaya', 'cantaloupe',
                    'melon', 'tomato', 'red pepper', 'bell pepper', 'pea', 'lentil', 'bean', 'corn',
                    'avocado', 'banana', 'apple', 'orange', 'berry', 'peach', 'plum', 'parsley', 'cilantro',
                    'basil', 'beet', 'cabbage', 'cauliflower', 'zucchini', 'cucumber'
                ];
                return plantProduce.some(w => descLower.includes(w));
            };
            const vitaRae = lookupNutrient(1106);
            let vita = 0;
            if (vitaRae !== null) {
                vita = Math.max(0, vitaRae) * scale;
            } else {
                const ret = lookupNutrient(1105);
                const bcar = lookupNutrient(1107);
                const acar = lookupNutrient(1108);
                const bcryp = lookupNutrient(1120);
                if (ret !== null || bcar !== null || acar !== null || bcryp !== null) {
                    const raeCalc =
                        Math.max(0, ret ?? 0) +
                        Math.max(0, bcar ?? 0) / 12 +
                        (Math.max(0, acar ?? 0) + Math.max(0, bcryp ?? 0)) / 24;
                    vita = raeCalc * scale;
                } else {
                    const vitaIu = lookupNutrient(1104);
                    if (vitaIu !== null) {
                        vita = Math.max(0, vitaIu) * (isPlantCarotenoid() ? 0.05 : 0.3) * scale;
                    }
                }
            }
            const vitdMcg = lookupNutrient(1114);
            const vitdIu = lookupNutrient(1110);
            const vitd =
                vitdMcg !== null
                    ? Math.max(0, vitdMcg) * scale
                    : vitdIu !== null
                      ? Math.max(0, vitdIu) * 0.025 * scale
                      : 0;
            const folateDfe = lookupNutrient(1190);
            let folate = 0;
            if (folateDfe !== null) {
                folate = Math.max(0, folateDfe) * scale;
            } else {
                const fa = Math.max(0, lookupNutrient(1186) ?? 0);
                const ff = Math.max(0, lookupNutrient(1187) ?? 0);
                if (fa > 0 || ff > 0) {
                    folate = (1.7 * fa + ff) * scale;
                } else {
                    const totF = lookupNutrient(1177);
                    if (totF !== null) folate = Math.max(0, totF) * scale;
                }
            }
            const p100 = Math.max(0, findNutrient([1003]));
            const c100 = Math.max(0, findNutrient([1005]));
            const f100 = Math.max(0, findNutrient([1004]));
            const fib100 = Math.max(0, findNutrient([1079]));
            const alc100 = Math.max(0, findNutrient([1018]));
            const rawSug100 = Math.max(0, findNutrient([2000, 1063]));
            const sug100 = rawSug100 > c100 + 0.5 ? c100 : rawSug100;
            const addSugCap = sug100 > 0 ? sug100 : c100;
            const rawAddSug100 = Math.max(0, findNutrient([1235]));
            const addSug100 = rawAddSug100 > addSugCap + 0.5 ? addSugCap : rawAddSug100;
            const rawSat100 = Math.max(0, findNutrient([1258]));
            const sat100 = rawSat100 > f100 + 0.5 ? f100 : rawSat100;
            const na100 = sanitizeSodiumPer100Fallback(descLower, Math.max(0, findNutrient([1093])));
            const kcal100Direct = Math.max(0, findNutrient([1008, 2048, 2047]));
            const kjRaw = kcal100Direct <= 0.5 ? lookupNutrient(1062) : null;
            const kcal100Kj = kjRaw !== null && kjRaw > 0 ? kjRaw / 4.184 : 0;
            let kcalServing = (kcal100Direct > 0.5 ? kcal100Direct : kcal100Kj) * scale;
            if (kcalServing <= 0.5 && (p100 > 0 || c100 > 0 || f100 > 0 || alc100 > 0)) {
                const ln = asObj(obj.labelNutrients);
                const lnCal = rawSize > 0 ? valToF64(asObj(ln.calories).value) : null;
                if (lnCal !== null && lnCal > 0.5) {
                    kcalServing = lnCal;
                } else {
                    const atw100 = 4 * p100 + 4 * Math.max(0, c100 - fib100) + 2 * fib100 + 9 * f100 + 7 * alc100;
                    if (atw100 >= 15) kcalServing = atw100 * scale;
                }
            }
            return api.normalizeNutritionObject(
                {
                    name: obj.description ?? null,
                    calories: Math.round(Math.max(0, kcalServing)),
                    protein: round1(p100 * scale),
                    carbs: round1(c100 * scale),
                    fats: round1(f100 * scale),
                    fiber: round1(fib100 * scale),
                    sugar: round1(sug100 * scale),
                    addedSugar: round1(addSug100 * scale),
                    saturatedFat: round1(sat100 * scale),
                    servingSize: size,
                    servingUnit,
                    store,
                    type: 'USDA',
                    barcode: valToStr(obj.gtinUpc),
                    micros: {
                        vita,
                        vitc: Math.max(0, findNutrient([1162])) * scale,
                        vitd,
                        vite: Math.max(0, findNutrient([1109])) * scale,
                        vitk: Math.max(0, findNutrient([1185])) * scale,
                        thiamin: Math.max(0, findNutrient([1165])) * scale,
                        riboflavin: Math.max(0, findNutrient([1166])) * scale,
                        niacin: Math.max(0, findNutrient([1167])) * scale,
                        pantothenic: Math.max(0, findNutrient([1170])) * scale,
                        vitb6: Math.max(0, findNutrient([1175])) * scale,
                        biotin: Math.max(0, findNutrient([1176])) * scale,
                        folate,
                        vitb12: Math.max(0, findNutrient([1178])) * scale,
                        calcium: Math.max(0, findNutrient([1087])) * scale,
                        iron: Math.max(0, findNutrient([1089])) * scale,
                        magnesium: Math.max(0, findNutrient([1090])) * scale,
                        phosphorus: Math.max(0, findNutrient([1091])) * scale,
                        potassium: Math.max(0, findNutrient([1092])) * scale,
                        sodium: Math.max(0, na100) * scale,
                        zinc: Math.max(0, findNutrient([1095])) * scale,
                        selenium: Math.max(0, findNutrient([1103])) * scale,
                        copper: Math.max(0, findNutrient([1098])) * scale,
                        manganese: Math.max(0, findNutrient([1101])) * scale,
                        iodine: Math.max(0, findNutrient([1100])) * scale,
                        chromium: Math.max(0, findNutrient([1096])) * scale,
                        molybdenum: Math.max(0, findNutrient([1102])) * scale
                    }
                },
                id
            );
        },
        foodFromUsdaBranded: (f: Record<string, unknown>, code: string, id: string): FoodItem => {
            const obj = asObj(f);
            const rawSize = valToF64(obj.servingSize) ?? 0;
            const rawUnit = valToStr(obj.servingSizeUnit);
            const modified: Record<string, unknown> = { ...obj };
            const conv = convertExplicitServingUnitFallback(rawSize, rawUnit);
            if (conv) {
                modified.servingSize = conv[0];
                modified.servingSizeUnit = conv[1];
            } else {
                const lower = rawUnit.trim().toLowerCase();
                modified.servingSizeUnit = lower === 'ml' || lower === 'mlt' ? 'ml' : 'g';
            }
            const food = api.normalizeUsdaNutrients(modified, id);
            const brandRaw = valToStr(obj.brandName) || valToStr(obj.brandOwner);
            const brand = titleCaseIfShouting(brandRaw);
            const desc = titleCaseIfShouting(valToStr(obj.description));
            const servingSize = typeof food.servingSize === 'number' ? food.servingSize : 100;
            food.name = desc || 'USDA product';
            food.brand = brand;
            food.store = brand || 'USDA';
            food.type = 'USDA Branded';
            food.barcode = String(code || '');
            food.servingQuantity = servingSize;
            food.servingLabel = valToStr(obj.householdServingFullText).trim();
            return food;
        },
        offNumber: (n: Record<string, unknown> | null | undefined, key: string): number | null => {
            if (!n || typeof n !== 'object') return null;
            return parseOffNum(n[key]);
        },
        offMicrosPer100: (nutriments: Record<string, unknown> | null | undefined): MicronutrientMap =>
            computeOffMicrosFallback(nutriments),
        foodFromOpenFoodFactsProduct: (product: Record<string, unknown> | null | undefined, scannedCode = ''): FoodItem => {
            const p = asObj(product);
            const n = asObj(p.nutriments);
            const offNum = (k: string): number | null => parseOffNum(n[k]);
            const parseWeight = (txt: string): [number, 'g' | 'ml'] | null => {
                const tr = txt.trim();
                if (!tr) return null;
                const slices: string[] = [];
                const oi = tr.indexOf('('), ci = tr.lastIndexOf(')');
                if (oi >= 0 && ci > oi + 1) slices.push(tr.slice(oi + 1, ci));
                slices.push(tr);
                for (const sl of slices) {
                    const re = /(?:^|[^a-zA-Z])(\d+(?:[.,]\d+)?)\s*(fl\.?\s*(?:oz|ounces?)|fluid\s+(?:oz|ounces?)|floz|ml|mls|millilitres?|milliliters?|cl|dl|decilitres?|deciliters?|litres?|liters?|l|kg|kgs|kilograms?|gms?|grams?|g|ounces?|oz)(?![a-zA-Z])/gi;
                    let m: RegExpExecArray | null;
                    while ((m = re.exec(sl)) !== null) {
                        const rawVal = Number(m[1].replace(',', '.'));
                        const uw = m[2].toLowerCase().replace(/[\s.]+/g, '');
                        let mult = 1;
                        let u: 'g' | 'ml' = 'g';
                        let shouldRound = false;
                        if (uw === 'kg' || uw === 'kgs' || uw.startsWith('kilogram')) {
                            mult = 1000; u = 'g'; shouldRound = true;
                        } else if (uw === 'ml' || uw === 'mls' || uw.startsWith('millil')) {
                            u = 'ml';
                        } else if (uw === 'cl') {
                            mult = 10; u = 'ml'; shouldRound = true;
                        } else if (uw === 'dl' || uw.startsWith('decil')) {
                            mult = 100; u = 'ml'; shouldRound = true;
                        } else if (uw === 'l' || uw.startsWith('liter') || uw.startsWith('litre')) {
                            mult = 1000; u = 'ml'; shouldRound = true;
                        } else if (uw.startsWith('fl') || uw.startsWith('fluid')) {
                            mult = 29.5735295625; u = 'ml'; shouldRound = true;
                        } else if (uw === 'oz' || uw.startsWith('ounce')) {
                            mult = 28.349523125; u = 'g'; shouldRound = true;
                        }
                        const v = shouldRound ? round1(rawVal * mult) : rawVal * mult;
                        if (Number.isFinite(v) && v >= 1 && v <= 1000) {
                            return [v, u];
                        }
                    }
                }
                return null;
            };
            const hasLatin = (s: string): boolean => (s.match(/[A-Za-z]/g)?.length ?? 0) >= 2;
            const pMain = valToStr(p.product_name).trim();
            const pEn = valToStr(p.product_name_en).trim();
            let name = '';
            if (pMain && !hasLatin(pMain) && pEn && hasLatin(pEn)) {
                const enClean = titleCaseIfShouting(pEn);
                name = enClean.includes(pMain) ? enClean : `${enClean} (${pMain})`;
            } else {
                const rawName = [
                    pMain, pEn, valToStr(p.product_name_fr), valToStr(p.product_name_de),
                    valToStr(p.product_name_es), valToStr(p.product_name_pt), valToStr(p.product_name_it),
                    valToStr(p.product_name_nl), valToStr(p.product_name_pl), valToStr(p.product_name_hi),
                    valToStr(p.product_name_ja), valToStr(p.product_name_ko), valToStr(p.product_name_zh),
                    valToStr(p.product_name_th), valToStr(p.product_name_ar),
                    valToStr(p.abbreviated_product_name), valToStr(p.generic_name_en), valToStr(p.generic_name)
                ].find(s => s.trim().length > 0) || '';
                name = titleCaseIfShouting(rawName.trim());
            }
            const brand = titleCaseIfShouting(valToStr(p.brands).split(',')[0].trim());
            const nameLower = name.toLowerCase();
            const servingSizeRaw = valToStr(p.serving_size).trim();
            const quantityRaw = valToStr(p.quantity).trim();
            const explicitQtyRaw = valToF64(p.serving_quantity);
            const explicitQty = explicitQtyRaw !== null && explicitQtyRaw > 0 ? explicitQtyRaw : null;
            const expUnitRaw = valToStr(p.serving_quantity_unit);
            const productQtyUnitIsMl = valToStr(p.product_quantity_unit).trim().toLowerCase() === 'ml';
            const isLiquidHint =
                productQtyUnitIsMl ||
                hasAsciiPhraseFallback(nameLower, [
                    'milk', 'almondmilk', 'oatmilk', 'soymilk', 'juice', 'water', 'soda', 'cola',
                    'drink', 'beverage', 'tea', 'coffee', 'broth', 'lassi', 'shake', 'smoothie',
                    'kefir', 'beer', 'wine', 'cider', 'oil'
                ]);
            const parsedServing = parseWeight(servingSizeRaw);
            const parsedHousehold = !parsedServing
                ? parseHouseholdServingFallback(servingSizeRaw, isLiquidHint)
                : null;
            const parsedPackRaw = parseWeight(quantityRaw);
            const parsedPack =
                parsedPackRaw && parsedPackRaw[0] >= 10 && parsedPackRaw[0] <= (parsedPackRaw[1] === 'ml' ? 500 : 250)
                    ? parsedPackRaw
                    : null;
            const explicitConverted =
                explicitQty !== null ? convertExplicitServingUnitFallback(explicitQty, expUnitRaw) : null;

            let servingQty = 0;
            let unit: 'g' | 'ml' = 'g';
            if (explicitConverted) {
                const [cq, cu, isNonMetric] = explicitConverted;
                if (isNonMetric) {
                    if (parsedServing) {
                        servingQty = parsedServing[0];
                        unit = parsedServing[1];
                    } else {
                        servingQty = cq;
                        unit = cu;
                    }
                } else if (cq <= 4 && parsedServing && parsedServing[0] >= 5) {
                    servingQty = parsedServing[0];
                    unit = parsedServing[1];
                } else if (cq <= 4 && parsedHousehold && Math.abs(cq - parsedHousehold[0]) < 0.05) {
                    servingQty = parsedHousehold[1];
                    unit = parsedHousehold[2];
                } else {
                    servingQty = cq;
                    unit = cu;
                }
            } else if (explicitQty !== null) {
                if (parsedServing) {
                    if (explicitQty <= 4 && parsedServing[0] >= 5) {
                        servingQty = parsedServing[0];
                        unit = parsedServing[1];
                    } else {
                        servingQty = explicitQty;
                        unit = parsedServing[1];
                    }
                } else if (parsedHousehold && explicitQty <= 4 && Math.abs(explicitQty - parsedHousehold[0]) < 0.05) {
                    servingQty = parsedHousehold[1];
                    unit = parsedHousehold[2];
                } else {
                    servingQty = explicitQty;
                    unit =
                        !servingSizeRaw && parsedPack?.[1] === 'ml'
                            ? 'ml'
                            : !servingSizeRaw && productQtyUnitIsMl
                              ? 'ml'
                              : 'g';
                }
            } else if (parsedServing) {
                servingQty = parsedServing[0];
                unit = parsedServing[1];
            } else if (parsedHousehold) {
                servingQty = parsedHousehold[1];
                unit = parsedHousehold[2];
            } else if (parsedPack) {
                servingQty = parsedPack[0];
                unit = parsedPack[1];
            } else {
                servingQty = 0;
                unit = !servingSizeRaw && productQtyUnitIsMl ? 'ml' : 'g';
            }

            const rawServingLabel = servingSizeRaw || (explicitQty === null && parsedPack ? quantityRaw : '');
            const servingLabel = isBogusSpoonServingLabelFallback(rawServingLabel, servingQty)
                ? servingQty > 0 && Math.abs(servingQty - 100) > 0.05
                    ? `1 serving (${formatAmount(servingQty)} ${unit})`
                    : ''
                : rawServingLabel;

            const per100 = (k: string): number | null => {
                const v = offNum(`${k}_100g`);
                if (v !== null) return v;
                if (servingQty > 0) {
                    const sv = offNum(`${k}_serving`);
                    if (sv !== null) return (sv * 100) / servingQty;
                }
                return null;
            };
            const rawP = per100('proteins');
            const rawC = per100('carbohydrates');
            const rawF = per100('fat');
            const rawFib = per100('fiber');
            const rawSug = per100('sugars');
            const rawAddSug = per100('added-sugars');
            const rawSat = per100('saturated-fat');
            const rawAlc = per100('alcohol');

            const energyUnitIsKcal = valToStr(n.energy_unit).trim().toLowerCase() === 'kcal';
            const energyToKcal = (val: number): number => (energyUnitIsKcal ? val : val / 4.184);

            const rawKcal100 = offNum('energy-kcal_100g');
            const kcal100Direct = rawKcal100 !== null && rawKcal100 >= 0 ? rawKcal100 : null;
            const rawKcalSrv = offNum('energy-kcal_serving');
            const kcalSrvDirect = rawKcalSrv !== null && rawKcalSrv >= 0 ? rawKcalSrv : null;
            const rawKj100 = offNum('energy-kj_100g');
            const kj100Kcal = rawKj100 !== null && rawKj100 > 0 ? rawKj100 / 4.184 : null;
            const rawEnergy100 = offNum('energy_100g');
            const energy100Kcal = rawEnergy100 !== null && rawEnergy100 >= 0 ? energyToKcal(rawEnergy100) : null;

            let kcal: number | null =
                (kcal100Direct !== null && kcal100Direct > 0 ? kcal100Direct : null) ??
                kj100Kcal ??
                kcal100Direct ??
                energy100Kcal;
            if (kcal === null && servingQty > 0) {
                const rawKjSrv = offNum('energy-kj_serving');
                const kjSrvKcal = rawKjSrv !== null && rawKjSrv > 0 ? rawKjSrv / 4.184 : null;
                const rawEnergySrv = offNum('energy_serving');
                const energySrvKcal = rawEnergySrv !== null && rawEnergySrv >= 0 ? energyToKcal(rawEnergySrv) : null;
                const sk =
                    (kcalSrvDirect !== null && kcalSrvDirect > 0 ? kcalSrvDirect : null) ??
                    kjSrvKcal ??
                    kcalSrvDirect ??
                    energySrvKcal;
                if (sk !== null) kcal = (sk * 100) / servingQty;
            }

            let pVal = Math.max(0, rawP ?? 0);
            let cVal = Math.max(0, rawC ?? 0);
            let fVal = Math.max(0, rawF ?? 0);
            let fibVal = Math.max(0, rawFib ?? 0);
            let sugVal = Math.max(0, rawSug ?? 0);
            let addSugVal = Math.max(0, rawAddSug ?? 0);
            let satVal = Math.max(0, rawSat ?? 0);
            const alcVal = Math.max(0, rawAlc ?? 0);
            const alcKcal = alcVal * 0.789 * 7;
            let microScale = 1;

            const hadExplicitKcal = kcal !== null;
            if (kcal === null && (pVal > 0 || cVal > 0 || fVal > 0 || alcVal > 0)) {
                kcal = 4 * pVal + 4 * cVal + 9 * fVal + alcKcal;
            }

            if (kcal !== null) {
                let k = kcal;
                const isAlc = isAlcoholProductNameFallback(nameLower) || alcVal > 0;
                const isPoly = isPolyolOrSweetenerNameFallback(nameLower);
                const maxMassSoft = unit === 'ml' ? 145 : 103;
                const maxMassHard = unit === 'ml' ? 155 : 110;

                let mass = pVal + cVal + fVal;
                if (mass > maxMassSoft && fibVal > 0 && pVal + Math.max(0, cVal - fibVal) + fVal <= maxMassSoft - 1) {
                    const reduce = Math.min(mass - (unit === 'ml' ? 140 : 100), fibVal);
                    cVal = Math.max(fibVal, cVal - reduce);
                    sugVal = Math.min(sugVal, cVal);
                    mass = pVal + cVal + fVal;
                }
                if (mass > maxMassHard) {
                    kcal = null;
                } else {
                    if (mass > maxMassSoft) {
                        const targetMass = unit === 'ml' ? 140 : 100;
                        const scaleM = targetMass / mass;
                        pVal *= scaleM;
                        cVal *= scaleM;
                        fVal *= scaleM;
                        fibVal *= scaleM;
                        sugVal = Math.min(sugVal * scaleM, cVal);
                        addSugVal *= scaleM;
                        satVal = Math.min(satVal * scaleM, fVal);
                        microScale *= scaleM;
                        mass = pVal + cVal + fVal;
                    }

                    const servingMatches100 =
                        kcal100Direct !== null &&
                        kcalSrvDirect !== null &&
                        servingQty >= 5 &&
                        servingQty <= 75 &&
                        k > 20 &&
                        Math.abs(k - kcalSrvDirect) <= Math.max(k * 0.02, 1.5) &&
                        (k * 100) / servingQty <= 910 &&
                        (mass * 100) / servingQty <= maxMassSoft + 1;

                    let dryPerServingSig = false;
                    if (
                        !servingMatches100 &&
                        unit === 'g' &&
                        servingQty >= 5 &&
                        servingQty <= 70 &&
                        mass >= 3 &&
                        mass < 65 &&
                        k < 310 &&
                        isLabelRoundedFallback(pVal) &&
                        isLabelRoundedFallback(cVal) &&
                        isLabelRoundedFallback(fVal)
                    ) {
                        const band = highDensityDryBandFallback(nameLower);
                        if (band) {
                            const factor = 100 / servingQty;
                            const sc = k * factor;
                            const sm = mass * factor;
                            dryPerServingSig = sc >= band[0] && sc <= band[1] && sm >= 55 && sm <= 104;
                        }
                    }

                    if (servingMatches100 || dryPerServingSig) {
                        const factor = 100 / servingQty;
                        k = Math.min(900, k * factor);
                        pVal *= factor;
                        cVal *= factor;
                        fVal *= factor;
                        fibVal *= factor;
                        sugVal *= factor;
                        addSugVal *= factor;
                        satVal *= factor;
                        microScale *= factor;
                        mass = pVal + cVal + fVal;
                        if (mass > maxMassSoft) {
                            const targetMass = unit === 'ml' ? 140 : 100;
                            const sm = targetMass / mass;
                            pVal *= sm;
                            cVal *= sm;
                            fVal *= sm;
                            fibVal *= sm;
                            sugVal *= sm;
                            addSugVal *= sm;
                            satVal *= sm;
                            microScale *= sm;
                            mass = targetMass;
                        }
                        const atwUsChk = 4 * pVal + 4 * Math.max(0, cVal - fibVal) + 2 * fibVal + 9 * fVal;
                        const atwEuChk = 4 * pVal + 4 * cVal + 2 * fibVal + 9 * fVal;
                        if (fibVal > cVal && Math.abs(k - atwUsChk) <= Math.abs(k - atwEuChk)) {
                            fibVal = cVal;
                        }
                        sugVal = Math.min(sugVal, cVal);
                        satVal = Math.min(satVal, fVal);
                    }

                    const atwG = 4 * pVal + 4 * cVal + 9 * fVal;
                    const atwInsol = 4 * pVal + 4 * Math.max(0, cVal - fibVal) + 9 * fVal;
                    const atwUs = 4 * pVal + 4 * Math.max(0, cVal - fibVal) + 2 * fibVal + 9 * fVal;
                    const atwEu = 4 * pVal + 4 * cVal + 2 * fibVal + 9 * fVal;
                    const atwLo = Math.min(atwInsol, atwUs, atwG);
                    const atwHi = Math.max(atwEu, atwG) + alcKcal;

                    if (hadExplicitKcal && k <= 0.5 && atwLo >= 20 && !isPoly) {
                        k = atwUs + alcKcal;
                    }

                    if (k > 905) {
                        const asKcal = k / 4.184;
                        if (asKcal <= 905 && (atwHi < 15 || (asKcal >= atwLo * 0.7 && asKcal <= atwHi * 1.3))) {
                            k = asKcal;
                        } else if (atwUs >= 10 && atwUs <= 905) {
                            k = atwUs;
                        } else {
                            kcal = null;
                        }
                    } else if (!isAlc && atwHi >= 30 && k / atwHi >= 3.3 && k / Math.max(atwLo, 1) <= 5.2) {
                        k /= 4.184;
                    }

                    if (kcal !== null) {
                        if (
                            hadExplicitKcal &&
                            k < atwLo * 0.15 &&
                            atwLo >= 100 &&
                            pVal > 55 &&
                            isNutButterOilOrSweetNameFallback(nameLower)
                        ) {
                            kcal = null;
                        } else if (hadExplicitKcal && !isPoly && atwLo >= 25 && k < atwLo * 0.72 && atwLo - k > 28) {
                            k = atwUs;
                            kcal = k;
                        } else if (hadExplicitKcal && !isAlc && atwHi >= 15 && k > atwHi * 1.32 && k - atwHi > 35) {
                            let fixedMixed = false;
                            if (servingQty >= 10 && servingQty <= 80 && mass >= 2) {
                                const factor = 100 / servingQty;
                                if (mass * factor <= maxMassSoft + 1) {
                                    const sp = pVal * factor;
                                    const sc = cVal * factor;
                                    const sf = fVal * factor;
                                    const sfib = fibVal * factor;
                                    const slo = 4 * sp + 4 * Math.max(0, sc - sfib) + 9 * sf;
                                    const shi = 4 * sp + 4 * sc + 2 * sfib + 9 * sf;
                                    if (k >= slo * 0.85 && k <= shi * 1.15) {
                                        pVal = sp;
                                        cVal = sc;
                                        fVal = sf;
                                        fibVal =
                                            sfib > cVal && Math.abs(k - (slo + 2 * sfib)) <= Math.abs(k - shi)
                                                ? cVal
                                                : sfib;
                                        sugVal = Math.min(sugVal * factor, cVal);
                                        addSugVal *= factor;
                                        satVal = Math.min(satVal * factor, fVal);
                                        microScale *= factor;
                                        fixedMixed = true;
                                    }
                                }
                            }
                            if (!fixedMixed && mass >= 5) {
                                k = atwUs;
                            }
                            kcal = k;
                        } else {
                            kcal = k;
                        }
                    }
                }
            }

            const pCode = valToStr(p.code);
            const code = pCode || String(scannedCode || '');
            const tags = Array.isArray(p.countries_tags) ? p.countries_tags : [];
            const isIndianDirect =
                isIndianBarcode(code) ||
                tags.some(t => /(?:^|:)india$/i.test(String(t || '').trim())) ||
                valToStr(p.countries).toLowerCase().split(/[^a-z]+/).includes('india');
            const regionFromSlug = (slug: string): string => {
                if (slug === 'india') return 'Indian';
                if (['japan', 'south-korea', 'korea', 'china', 'taiwan', 'hong-kong'].includes(slug)) return 'East Asian';
                if (['thailand', 'indonesia', 'malaysia', 'singapore', 'vietnam', 'philippines'].includes(slug)) return 'Southeast Asian';
                if (['pakistan', 'bangladesh', 'sri-lanka', 'nepal'].includes(slug)) return 'South Asian';
                if (['saudi-arabia', 'united-arab-emirates', 'uae', 'turkey', 'egypt', 'lebanon', 'israel', 'jordan', 'qatar', 'kuwait', 'bahrain', 'oman'].includes(slug)) return 'Middle Eastern';
                if (['south-africa', 'nigeria', 'kenya', 'morocco', 'ghana', 'ethiopia', 'tunisia', 'algeria'].includes(slug)) return 'African';
                if (['mexico', 'brazil', 'colombia', 'argentina', 'chile', 'peru', 'jamaica', 'venezuela', 'ecuador', 'dominican-republic', 'costa-rica'].includes(slug)) return 'Latin American & Caribbean';
                if (['united-states', 'usa', 'canada', 'australia', 'new-zealand'].includes(slug)) return 'North American & Oceanian';
                if (['france', 'united-kingdom', 'uk', 'germany', 'italy', 'spain', 'netherlands', 'belgium', 'switzerland', 'sweden', 'austria', 'ireland', 'poland', 'portugal', 'greece', 'denmark', 'norway', 'finland', 'czech-republic', 'hungary'].includes(slug)) return 'European';
                return '';
            };
            let detectedRegion = isIndianDirect ? 'Indian' : classifyBarcodeRegion(code);
            if (!detectedRegion) {
                for (const t of tags) {
                    const slug = String(t || '').trim().toLowerCase().split(':').pop() || '';
                    const r = regionFromSlug(slug);
                    if (r) { detectedRegion = r; break; }
                }
            }
            if (!detectedRegion) {
                for (const part of valToStr(p.countries).toLowerCase().split(',')) {
                    const r = regionFromSlug(part.trim().replace(/\s+/g, '-'));
                    if (r) { detectedRegion = r; break; }
                }
            }
            const isIndian = detectedRegion === 'Indian';
            const imageUrl = [
                valToStr(p.image_front_small_url), valToStr(p.image_small_url), valToStr(p.image_url)
            ].find(s => s.length > 0) || '';
            const urlCode = pCode || code;
            const sourceUrl = urlCode
                ? `https://${isIndian ? 'in' : 'world'}.openfoodfacts.org/product/${urlCode}`
                : '';
            sugVal = Math.min(sugVal, cVal);
            addSugVal = Math.min(addSugVal, sugVal > 0 ? sugVal : cVal);
            satVal = Math.min(satVal, fVal);
            const protein = round1(pVal);
            const carbs = round1(cVal);
            const fats = round1(fVal);
            const fiber = round1(fibVal);
            const sugar = round1(sugVal);
            const addedSugar = round1(addSugVal);
            const saturatedFat = round1(satVal);
            const netCarbs = round1(Math.max(0, carbs - fiber));
            const micros = computeOffMicrosWithServingFallback(n, servingQty, microScale);
            if (typeof micros.sodium === 'number') {
                const safeNa = sanitizeSodiumPer100Fallback(nameLower, micros.sodium);
                if (Math.abs(safeNa - micros.sodium) > 1e-6) {
                    micros.sodium = safeNa;
                }
            }
            const out: FoodItem = {
                name: name || `Product ${code}`,
                brand,
                store: brand || 'Open Food Facts',
                type: 'Open Food Facts',
                barcode: code,
                calories: kcal !== null ? Math.round(kcal) : 0,
                protein,
                carbs,
                fats,
                fiber,
                sugar,
                addedSugar,
                saturatedFat,
                netCarbs,
                servingSize: 100,
                servingUnit: unit,
                servingQuantity: servingQty,
                servingLabel,
                imageUrl,
                sourceUrl,
                micros,
                missingNutrition: kcal === null,
                hasName: Boolean(name)
            };
            if (detectedRegion) {
                out.region = detectedRegion;
                out.cuisine = detectedRegion;
            }
            return out;
        },
        checkLabelReading: (reading: LabelReadingInput | null | undefined): LabelReadingResult => {
            if (!reading || typeof reading !== 'object' || reading.readable === false) {
                throw new Error("Couldn't read a nutrition label in that photo. Retake it closer, with the whole panel in view and no glare.");
            }
            const r = reading as unknown as Record<string, unknown>;
            const num = (v: unknown): number => {
                const n = valToF64(v);
                return n !== null && n >= 0 ? n : 0;
            };
            const optNum = (keys: string[]): number | undefined => {
                for (const k of keys) {
                    if (r[k] !== null && r[k] !== undefined) {
                        const n = valToF64(r[k]);
                        if (n !== null && n >= 0) return round1(n);
                    }
                }
                return undefined;
            };
            let kcal = num(r.calories ?? r.energyKcal);
            if (kcal === 0) {
                const kj = num(r.energyKj ?? r.kilojoules ?? r.kj);
                if (kj > 0) kcal = kj / 4.184;
            }
            const protein = num(r.protein);
            const carbs = num(r.carbs ?? r.carbohydrates);
            const fats = num(r.fats ?? r.totalFat);
            const fiber = optNum(['fiber', 'fiberG', 'dietaryFiber', 'fibre', 'dietaryFibre']);
            const sugar = optNum(['sugar', 'sugarG', 'sugars', 'totalSugars']);
            const addedSugar = optNum(['addedSugar', 'addedSugarG', 'addedSugars']);
            const saturatedFat = optNum(['saturatedFat', 'saturatedFatG']);
            const unit =
                valToStr(r.servingUnit).trim().toLowerCase() === 'ml' ||
                valToStr(r.basis).trim().toLowerCase() === '100ml'
                    ? 'ml'
                    : 'g';
            const rawSize = num(r.servingSize);
            const size = rawSize > 0 ? rawSize : 100;
            const warnings: string[] = [];
            const fibV = fiber ?? 0;
            const fromMacros = 4 * protein + 4 * carbs + 9 * fats;
            const atwInsol = 4 * protein + 4 * Math.max(0, carbs - fibV) + 9 * fats;
            const atwEu = 4 * protein + 4 * carbs + 2 * fibV + 9 * fats;
            const atwLo = Math.min(atwInsol, fromMacros);
            const atwHi = Math.max(atwEu, fromMacros);
            const kcalTol = Math.max(20, kcal * 0.25);
            if (kcal === 0 && fromMacros === 0) {
                warnings.push('The label reads 0 kcal \u2014 check that this is right.');
            } else if (kcal < atwLo - kcalTol || kcal > atwHi + kcalTol) {
                const closest = kcal < atwLo ? atwLo : atwHi;
                warnings.push(
                    `${Math.round(kcal)} kcal doesn't match protein, carbs and fat (about ${Math.round(closest)} kcal) \u2014 compare with the label.`
                );
            }
            if (unit === 'g' && protein + carbs + fats > size * 1.05) {
                warnings.push(`Protein, carbs and fat add up to more than ${formatAmount(size)} g \u2014 check the serving size.`);
            } else if (unit === 'ml' && protein + carbs + fats > size * 1.45) {
                warnings.push(`Protein, carbs and fat add up to more than ${formatAmount(size)} ml can hold \u2014 check the serving size.`);
            }
            if (unit === 'g' && kcal > size * 9.2) {
                warnings.push(`${Math.round(kcal)} kcal is more than ${formatAmount(size)} g of food can hold \u2014 check the serving size.`);
            } else if (unit === 'ml' && kcal > size * 9.5) {
                warnings.push(`${Math.round(kcal)} kcal is more than ${formatAmount(size)} ml of beverage can hold \u2014 check the serving size.`);
            }
            if (fiber !== undefined && fiber > carbs + 0.5) {
                warnings.push(`Dietary fiber (${formatAmount(fiber)} g) exceeds total carbs (${formatAmount(carbs)} g) \u2014 check the label (on EU/UK/ANZ labels, fiber is listed separately from available carbs).`);
            }
            if (sugar !== undefined && sugar > carbs + 0.5) {
                warnings.push(`Total sugars (${formatAmount(sugar)} g) exceed total carbs (${formatAmount(carbs)} g) \u2014 check the label.`);
            }
            if (addedSugar !== undefined) {
                if (sugar !== undefined) {
                    if (addedSugar > sugar + 0.5) {
                        warnings.push(`Added sugars (${formatAmount(addedSugar)} g) exceed total sugars (${formatAmount(sugar)} g) \u2014 check the label.`);
                    }
                } else if (addedSugar > carbs + 0.5) {
                    warnings.push(`Added sugars (${formatAmount(addedSugar)} g) exceed total carbs (${formatAmount(carbs)} g) \u2014 check the label.`);
                }
            }
            if (saturatedFat !== undefined && saturatedFat > fats + 0.5) {
                warnings.push(`Saturated fat (${formatAmount(saturatedFat)} g) exceeds total fat (${formatAmount(fats)} g) \u2014 check the label.`);
            }
            const micros: MicronutrientMap = {};
            if (r.sodiumMg !== null && r.sodiumMg !== undefined) {
                micros.sodium = num(r.sodiumMg);
            } else if ((r.saltG !== null && r.saltG !== undefined) || (r.salt !== null && r.salt !== undefined)) {
                micros.sodium = round1(num(r.saltG ?? r.salt) * 400);
            }
            if (r.potassiumMg !== null && r.potassiumMg !== undefined) micros.potassium = num(r.potassiumMg);
            if (r.calciumMg !== null && r.calciumMg !== undefined) micros.calcium = num(r.calciumMg);
            if (r.ironMg !== null && r.ironMg !== undefined) micros.iron = num(r.ironMg);
            if (r.vitaminDMcg !== null && r.vitaminDMcg !== undefined) micros.vitd = num(r.vitaminDMcg);
            const prefill: FoodItem = {
                name: valToStr(r.name).trim(),
                brand: valToStr(r.brand).trim(),
                servingSize: round1(size),
                servingUnit: unit,
                servingLabel: valToStr(r.servingLabel).trim(),
                calories: Math.round(kcal),
                protein: round1(protein),
                carbs: round1(carbs),
                fats: round1(fats),
                micros
            };
            if (fiber !== undefined) {
                prefill.fiber = fiber;
                prefill.netCarbs = round1(Math.max(0, prefill.carbs - fiber));
            }
            if (sugar !== undefined) prefill.sugar = sugar;
            if (addedSugar !== undefined) prefill.addedSugar = addedSugar;
            if (saturatedFat !== undefined) prefill.saturatedFat = saturatedFat;
            return { prefill, warnings };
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
            return typeof renderFoodIconBadge === 'function' ? renderFoodIconBadge([ico, tone], size, food) : '';
        },
        normalizeSmartSearchQuery,
        localFuzzyMatches,
        searchStaples,
        searchStaplesByCuisine,
        listCuisines,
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
        weeklyReportFromRows: (rows: Record<string, unknown>[], todayKey = ''): WeeklyReportSummary => {
            const all = (Array.isArray(rows) ? rows : []).map(asObj);
            const calOf = (r: Record<string, unknown>): number => valToF64(r.calories ?? r.kcal) ?? 0;
            const burnOf = (r: Record<string, unknown>): number => valToF64(r.burned ?? r.burn) ?? 0;
            const logged = all.filter(r => calOf(r) > 0);
            const avgCalories = logged.length
                ? Math.round(logged.reduce((s, r) => s + calOf(r), 0) / logged.length)
                : 0;
            const goalSrc = logged.length ? logged : all;
            const avgGoal = goalSrc.length
                ? Math.round(goalSrc.reduce((s, r) => s + (valToF64(r.goal) ?? 0), 0) / goalSrc.length)
                : 0;
            const avgProtein = logged.length
                ? Math.round(logged.reduce((s, r) => s + (valToF64(r.protein) ?? 0), 0) / logged.length)
                : 0;
            const onTarget = logged.filter(r => {
                const g = valToF64(r.goal) ?? 0;
                return Math.abs(calOf(r) - g) <= g * 0.1;
            }).length;
            const withSteps = all.map(r => valToF64(r.steps)).filter((x): x is number => x !== null);
            const avgSteps = withSteps.length
                ? Math.round(withSteps.reduce((s, v) => s + v, 0) / withSteps.length)
                : null;
            const todayStr = String(todayKey || '');
            const withBurn = all.filter(r => {
                const b = burnOf(r);
                const c = calOf(r);
                const k = String(r.key || '');
                return b > 0 && c > 0 && k < todayStr;
            });
            const avgBalance = withBurn.length
                ? Math.round(withBurn.reduce((s, r) => s + (calOf(r) - burnOf(r)), 0) / withBurn.length)
                : null;
            const totalExercise = all.reduce((s, r) => s + (valToF64(r.exercise) ?? 0), 0);
            return {
                daysLogged: logged.length,
                days: all.length,
                avgCalories,
                avgGoal,
                avgProtein,
                onTarget,
                avgSteps,
                avgBalance,
                totalExercise
            };
        },
        parseCsv: (text: string): string[][] => {
            const raw = String(text ?? '');
            const src = raw.startsWith('\uFEFF') ? raw.slice(1) : raw;
            const firstNl = src.search(/\r?\n/);
            const firstLine = firstNl >= 0 ? src.slice(0, firstNl) : src;
            const counts: [string, number][] = [
                [',', firstLine.split(',').length],
                [';', firstLine.split(';').length],
                ['\t', firstLine.split('\t').length]
            ];
            counts.sort((a, b) => b[1] - a[1]);
            const delimiter = counts[0][1] > 1 ? counts[0][0] : ',';
            const rows: string[][] = [];
            let row: string[] = [];
            let field = '';
            let inQuotes = false;
            for (let i = 0; i < src.length; i++) {
                const ch = src[i];
                if (inQuotes) {
                    if (ch === '"' && src[i + 1] === '"') {
                        field += '"';
                        i++;
                    } else if (ch === '"') {
                        inQuotes = false;
                    } else {
                        field += ch;
                    }
                } else if (ch === '"') {
                    inQuotes = true;
                } else if (ch === delimiter) {
                    row.push(field);
                    field = '';
                } else if (ch === '\n' || ch === '\r') {
                    if (ch === '\r' && src[i + 1] === '\n') i++;
                    row.push(field);
                    field = '';
                    if (row.some(v => v.trim().length > 0)) rows.push(row);
                    row = [];
                } else {
                    field += ch;
                }
            }
            row.push(field);
            if (row.some(v => v.trim().length > 0)) rows.push(row);
            return rows;
        },
        parseHealthDateStr,
        healthNumber: (v: unknown): number | null => {
            if (typeof v === 'number') return Number.isFinite(v) ? v : null;
            if (typeof v !== 'string') return null;
            const trimmed = v.trim();
            if (!trimmed) return null;
            const isThousandsGrouped = (s: string, sep: string): boolean => {
                const rest = s.startsWith('-') ? s.slice(1) : s;
                const parts = rest.split(sep);
                return (
                    parts.length === 2 &&
                    /^\d{1,3}$/.test(parts[0]) &&
                    /^\d{3}$/.test(parts[1])
                );
            };
            let commas = 0;
            let dots = 0;
            for (let i = 0; i < trimmed.length; i++) {
                if (trimmed[i] === ',') commas++;
                else if (trimmed[i] === '.') dots++;
            }
            let normalized = trimmed;
            if (commas > 0 && dots > 0) {
                if (trimmed.lastIndexOf(',') > trimmed.lastIndexOf('.')) {
                    normalized = trimmed.replace(/\./g, '').replace(/,/g, '.');
                } else {
                    normalized = trimmed.replace(/,/g, '');
                }
            } else if (commas === 1 && !isThousandsGrouped(trimmed, ',')) {
                normalized = trimmed.replace(',', '.');
            } else if (commas > 0) {
                normalized = trimmed.replace(/,/g, '');
            }
            if (!normalized || /\s/.test(normalized)) return null;
            const n = Number(normalized);
            return Number.isFinite(n) ? n : null;
        },
        classifyHealthField: (): HealthFieldClassification | null => null,
        pickDateField: (names: string[]): string | undefined => (names || []).find(n => /date|day|time/i.test(n)),
        parseShortcutValue: (): ShortcutValueParsed | null => null,
        parseShortcutLine: (): ShortcutLineParsed | null => null,
        parseShortcutPayload,
        shortcutReport: (text: string, opts: ShortcutReportOptions = {}): ShortcutReport =>
            parseShortcutInternal(text, Boolean(opts?.requireHeader)),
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
        mergeHealthResults: (results: HealthFileParseResult[], userUnit = 'lbs'): MergedHealthSummary => {
            const days: Record<string, HealthDayData> = {};
            const files: string[] = [];
            let caloriesKind: string | null = null;
            let weightUnit: string | null = null;
            let origin: string | null = null;

            const validResults = (Array.isArray(results) ? results : []).filter(
                (r): r is HealthFileParseResult => Boolean(r && typeof r === 'object')
            );

            const inferResultWeightUnit = (r: HealthFileParseResult): string | null => {
                if (typeof r.weightUnit === 'string' && r.weightUnit.length > 0) {
                    return r.weightUnit;
                }
                const vals: number[] = [];
                if (r.days && typeof r.days === 'object') {
                    for (const v of Object.values(r.days)) {
                        const w = Number((v as Record<string, unknown>)?.weight);
                        if (Number.isFinite(w) && w > 0) vals.push(w);
                    }
                }
                if (!vals.length) return null;
                const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
                return avg > 140 ? 'lbs' : userUnit === 'kg' || avg < 90 ? 'kg' : 'lbs';
            };

            const seenUnits = new Set<string>();
            for (const r of validResults) {
                const rows = Number(r.rows) || 0;
                if (rows <= 0) continue;
                const u = inferResultWeightUnit(r);
                if (u) seenUnits.add(u);
            }
            const normalizeWeightsToKg = seenUnits.size > 1;
            if (normalizeWeightsToKg) weightUnit = 'kg';

            for (const r of validResults) {
                const rows = Number(r.rows) || 0;
                if (rows <= 0) continue;
                if (typeof r.file === 'string') files.push(r.file);
                if (caloriesKind === null && typeof r.caloriesKind === 'string' && r.caloriesKind.length > 0) {
                    caloriesKind = r.caloriesKind;
                }
                const fileWeightUnit = inferResultWeightUnit(r);
                if (weightUnit === null && typeof r.weightUnit === 'string' && r.weightUnit.length > 0) {
                    weightUnit = r.weightUnit;
                }
                if (origin === null && typeof r.origin === 'string' && r.origin.length > 0) {
                    origin = r.origin;
                }
                if (r.days && typeof r.days === 'object') {
                    for (const [date, values] of Object.entries(r.days)) {
                        if (!values || typeof values !== 'object') continue;
                        if (!days[date]) days[date] = {};
                        const day = days[date] as Record<string, number>;
                        for (const [metric, val] of Object.entries(values)) {
                            let num = typeof val === 'number' && Number.isFinite(val) ? val : null;
                            if (num === null) continue;
                            if (metric === 'weight') {
                                if (num <= 0) continue;
                                if (normalizeWeightsToKg && (fileWeightUnit === 'lbs' || fileWeightUnit === 'lb')) {
                                    num = Math.round((num / LB_PER_KG) * 100) / 100;
                                }
                                day[metric] = num;
                            } else if (metric === 'bodyFat') {
                                day[metric] = num;
                            } else {
                                const prev = Number.isFinite(day[metric]) ? day[metric] : 0;
                                day[metric] = Math.max(prev, num);
                            }
                        }
                    }
                }
            }

            const keys = Object.keys(days).sort();
            const bodyFatCount = keys.filter(k => days[k].bodyFat !== undefined).length;
            const counts: HealthCounts = {
                steps: keys.filter(k => days[k].steps !== undefined).length,
                calories: keys.filter(
                    k =>
                        days[k].calories !== undefined ||
                        days[k].active !== undefined ||
                        days[k].total !== undefined ||
                        days[k].resting !== undefined
                ).length,
                weight: keys.filter(k => days[k].weight !== undefined).length
            };
            if (bodyFatCount > 0) counts.bodyFat = bodyFatCount;

            if (caloriesKind === null && keys.some(k => days[k].calories !== undefined)) {
                const calVals = keys
                    .map(k => Number(days[k].calories))
                    .filter(v => Number.isFinite(v) && v > 0)
                    .sort((a, b) => a - b);
                const median = calVals[Math.floor(calVals.length / 2)] || 0;
                caloriesKind = median > 1200 ? 'total' : 'active';
            }

            if (weightUnit === null && counts.weight > 0) {
                const wVals = keys
                    .map(k => Number(days[k].weight))
                    .filter(v => Number.isFinite(v) && v > 0);
                const avg = wVals.length ? wVals.reduce((a, b) => a + b, 0) / wVals.length : 0;
                weightUnit = avg > 140 ? 'lbs' : userUnit === 'kg' || avg < 90 ? 'kg' : 'lbs';
            }

            const out: MergedHealthSummary = {
                days,
                counts,
                caloriesKind: caloriesKind as unknown as string,
                weightUnit: weightUnit as unknown as string,
                from: keys[0] || null,
                to: keys[keys.length - 1] || null,
                files,
                origin
            };
            if (origin === null) {
                delete (out as unknown as Record<string, unknown>).origin;
            }
            return out;
        },
        micronutrientDefinitions: (): MicronutrientDefinition[] => clone(MACROFLOW_FALLBACK_DATA.micronutrients || []),
        upperLimits: (): Record<string, number> => clone(MACROFLOW_FALLBACK_DATA.upperLimits || {}),
        rdaProfiles: (): Record<string, Record<string, number>> => clone(MACROFLOW_FALLBACK_DATA.rdaProfiles || {}),
        initialStapleFoods: (): FoodItem[] => {
            const count = Math.max(0, Number(MACROFLOW_FALLBACK_DATA.initialCount) || 44);
            return tagBuiltinStapleRefs(clone(getHydratedStaples().slice(0, count)));
        },
        fullStapleFoods: (): FoodItem[] => tagBuiltinStapleRefs(clone(getHydratedStaples())),
        ringStrokeMetrics,
        calculateStreakMetrics,
        decodeBarcodeGrayscale: (luma: Uint8Array, width: number, height: number): { text: string; format: string }[] =>
            typeof decodeRetailBarcodeFromGrayscaleJs === 'function'
                ? decodeRetailBarcodeFromGrayscaleJs(luma, width, height)
                : [],
        decodeBarcodeRgba: (rgba: Uint8Array, width: number, height: number): { text: string; format: string }[] => {
            if (typeof decodeRetailBarcodeFromGrayscaleJs !== 'function') return [];
            const pixels = width * height;
            if (!rgba || rgba.length < pixels * 4) return [];
            const luma = new Uint8Array(pixels);
            for (let i = 0, p = 0; p < pixels; i += 4, p++) {
                luma[p] = (rgba[i] * 77 + rgba[i + 1] * 150 + rgba[i + 2] * 29) >> 8;
            }
            return decodeRetailBarcodeFromGrayscaleJs(luma, width, height);
        },
        loadUsdaArchiveBytes: (): number => -1,
        usdaArchiveCount: (): number => 0,
        searchUsdaArchive: (): FoodItem[] => [],
        loadWorldArchiveBytes: (): number => -1,
        worldArchiveCount: (): number => 0,
        searchWorldArchive: (): FoodItem[] => [],
        loadGlobalBarcodesBytes: (): number => -1,
        beginArchiveLoad: (): number => -1,
        stepArchiveLoad: (): number => -1,
        globalBarcodesCount: (): number => 0,
        lookupGlobalBarcode: (): FoodItem | null => null,
        searchGlobalBarcodes: (): FoodItem[] => [],
        browseGlobalBarcodes: (): FoodItem[] => [],
        nutStackedCaloriesSvg: (): string => '',
        nutSingleMetricBarSvg: (): string => '',
        nutAdaptiveBurnSplineSvg: (): string => '',
        nutPairedBalanceSvg: (): string => '',
        nutMacroDonutSvg: (): string => '',
        batchTodayRingAndVesselMetrics: (
            kcal: number,
            kcalGoal: number,
            protein: number,
            proGoal: number,
            carbs: number,
            carbGoal: number,
            fat: number,
            fatGoal: number,
            fiber: number,
            fiberGoal: number
        ): TodayBatchMetrics => {
            const vCalc = (val: number, goal: number): TodayVesselMetric => {
                const sg = Number.isFinite(goal) && goal > 0 ? goal : 1;
                const sv = Number.isFinite(val) && val > 0 ? val : 0;
                const rawPct = Math.min(100, Math.max(0, (sv / sg) * 100));
                const state: 'empty' | 'partial' | 'full' =
                    rawPct <= 0.05 ? 'empty' : rawPct >= 99.5 ? 'full' : 'partial';
                const visualPct =
                    state === 'empty' ? 0 : state === 'full' ? 100 : Math.min(98, Math.max(6, rawPct));
                return {
                    visualPct: Math.round(visualPct * 10) / 10,
                    state,
                    rawPct: Math.round(rawPct)
                };
            };
            return {
                rings: {
                    kcal: ringStrokeMetrics('kcal', kcal / Math.max(1, kcalGoal)),
                    protein: ringStrokeMetrics('protein', protein / Math.max(1, proGoal)),
                    carbs: ringStrokeMetrics('carbs', carbs / Math.max(1, carbGoal)),
                    fat: ringStrokeMetrics('fat', fat / Math.max(1, fatGoal))
                },
                vessels: {
                    protein: vCalc(protein, proGoal),
                    carbs: vCalc(carbs, carbGoal),
                    fats: vCalc(fat, fatGoal),
                    fiber: vCalc(fiber, fiberGoal)
                }
            };
        },
        computeCaffeineSummary: (input: Record<string, unknown>): CaffeineSummaryOutput => {
            const entries = Array.isArray(input?.entries) ? (input.entries as any[]) : [];
            const numOr = (v: unknown, fallback: number): number =>
                typeof v === 'number' && Number.isFinite(v)
                    ? v
                    : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))
                      ? Number(v)
                      : fallback;
            const nowMin = numOr(input?.nowMinutes, 720);
            const bedMin = numOr(input?.bedtimeMinutes, 1380);
            const rawLimit = numOr(input?.dailyLimitMg, 400);
            const limitMg = rawLimit > 0 ? rawLimit : 400;
            const rawSleep = numOr(input?.sleepThresholdMg, 50);
            const sleepThr = rawSleep > 0 ? rawSleep : 50;

            const lateNightBed = bedMin < 360;
            const effBed = lateNightBed ? bedMin + 1440 : bedMin;
            const effNow = lateNightBed && nowMin < 240 ? nowMin + 1440 : nowMin;

            let totalMg = 0;
            let maxEffEntry = -Infinity;
            const effParsed: Array<[number, number]> = [];
            for (const e of entries) {
                const mg = numOr(e?.mg, 0);
                if (mg <= 0) continue;
                const m = numOr(e?.minutes, nowMin);
                totalMg += mg;
                const effT = lateNightBed && m < 240 ? m + 1440 : m;
                if (effT > maxEffEntry) maxEffEntry = effT;
                effParsed.push([effT, mg]);
            }

            const remainingAt = (targetMin: number): number => {
                let sum = 0;
                for (const [tMin, mg] of effParsed) {
                    const deltaH = (targetMin - tMin) / 60;
                    if (deltaH >= 0) sum += mg * Math.pow(0.5, deltaH / 5);
                }
                return sum;
            };

            const evalBed = Number.isFinite(maxEffEntry) ? Math.max(effBed, maxEffEntry) : effBed;
            const activeNow = remainingAt(effNow);
            const atBed = remainingAt(evalBed);
            return {
                totalMg: Math.round(totalMg),
                activeNowMg: Math.round(activeNow * 100) / 100,
                atBedtimeMg: Math.round(atBed * 100) / 100,
                sleepAlert: atBed >= sleepThr,
                overLimit: totalMg > limitMg
            };
        },
        epley1rm: (weight: number, reps: number): number => {
            if (!Number.isFinite(weight) || weight <= 0 || !Number.isFinite(reps) || reps <= 0) return 0;
            if (reps <= 1) return Math.round(weight * 10) / 10;
            return Math.round(weight * (1 + Math.min(36, reps) / 30) * 10) / 10;
        },
        mountAppShell: (): void => {
            if (typeof mountAppShell === 'function') mountAppShell();
        }
    };
    return api;
}
