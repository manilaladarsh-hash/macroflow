// MacroFlow — Rust WebAssembly Bridge (`crates/macroflow-core` -> `pkg/macroflow_core.wasm`)
// Synchronously instantiates the compiled Rust Wasm module and exposes strictly-typed FFI wrappers.

interface MacroFlowWasmExports {
    memory: WebAssembly.Memory;
    wasm_alloc(len: number): number;
    wasm_dealloc(ptr: number, cap: number): void;
    wasm_result_ptr(): number;
    wasm_result_len(): number;

    // Barcode Engine
    wasm_gtin_check_digit(ptr: number, len: number): number;
    wasm_is_valid_gtin(ptr: number, len: number): number;
    wasm_expand_upc_e(ptr: number, len: number): number;
    wasm_clean_barcode(ptr: number, len: number): number;
    wasm_is_acceptable_barcode(rawPtr: number, rawLen: number, fmtPtr: number, fmtLen: number): number;
    wasm_barcode_candidates(ptr: number, len: number): number;
    wasm_format_barcode(ptr: number, len: number): number;
    wasm_is_indian_barcode(ptr: number, len: number): number;
    wasm_is_likely_fssai_license(ptr: number, len: number): number;
    wasm_is_instore_variable_barcode(ptr: number, len: number): number;
    wasm_classify_barcode_region(ptr: number, len: number): number;
    wasm_usda_gtin_spellings(ptr: number, len: number): number;
    wasm_title_case_if_shouting(ptr: number, len: number): number;
    wasm_pick_ios_close_up_camera_index(ptr: number, len: number): number;

    // Nutrition, Portions, OFF/USDA, Targets, Coaching & Label Reading
    wasm_escape_html(ptr: number, len: number): number;
    wasm_format_amount(value: number): number;
    wasm_scale_food_portion(foodPtr: number, foodLen: number, amount: number): number;
    wasm_build_portion_options(ptr: number, len: number): number;
    wasm_default_portion_food(ptr: number, len: number): number;
    wasm_portion_description(ptr: number, len: number): number;
    wasm_normalize_nutrition_object(srcPtr: number, srcLen: number, idPtr: number, idLen: number): number;
    wasm_normalize_usda_nutrients(fdcPtr: number, fdcLen: number, idPtr: number, idLen: number): number;
    wasm_food_from_usda_branded(itemPtr: number, itemLen: number, codePtr: number, codeLen: number, idPtr: number, idLen: number): number;
    wasm_off_number(nutPtr: number, nutLen: number, keyPtr: number, keyLen: number): number;
    wasm_off_micros_per_100(ptr: number, len: number): number;
    wasm_food_from_open_food_facts_product(prodPtr: number, prodLen: number, codePtr: number, codeLen: number): number;
    wasm_check_label_reading(ptr: number, len: number): number;
    wasm_compute_targets(ptr: number, len: number): number;
    wasm_compute_adaptive_expenditure(ptr: number, len: number): number;
    wasm_suggest_macro_fillers(ptr: number, len: number): number;
    wasm_compute_body_composition(ptr: number, len: number): number;
    wasm_compute_cycled_targets(ptr: number, len: number): number;
    wasm_compute_goal_simulation(ptr: number, len: number): number;
    wasm_micronutrient_gap_advice(ptr: number, len: number): number;
    wasm_parse_natural_meal(textPtr: number, textLen: number, extraPtr: number, extraLen: number): number;
    wasm_parse_natural_meal_packed(textPtr: number, textLen: number, extraPtr: number, extraLen: number): number;
    wasm_estimate_bmr(sexPtr: number, sexLen: number, age: number, heightFt: number, heightIn: number, weightKg: number): number;
    wasm_estimate_exercise_kcal(typePtr: number, typeLen: number, minutes: number, weightKg: number): bigint | number;
    wasm_is_ai_food(ptr: number, len: number): number;
    wasm_source_badge(ptr: number, len: number): number;
    wasm_food_icon(ptr: number, len: number): number;
    wasm_food_icon_html(foodPtr: number, foodLen: number, sizePtr: number, sizeLen: number): number;

    // Smart Search & Indexed Fuzzy Matching
    wasm_normalize_smart_search_query(ptr: number, len: number): number;
    wasm_local_fuzzy_matches(qPtr: number, qLen: number, dbPtr: number, dbLen: number): number;
    wasm_search_staples(qPtr: number, qLen: number, limit: number): number;
    wasm_search_staples_by_cuisine(
        qPtr: number,
        qLen: number,
        cuisinePtr: number,
        cuisineLen: number,
        limit: number
    ): number;
    wasm_list_cuisines(): number;
    wasm_dedupe_foods(ptr: number, len: number): number;

    // Analytics, Weight Trend EMA & SVG Chart Builders
    wasm_weight_trend(ptsPtr: number, ptsLen: number, alpha: number): number;
    wasm_macro_segments(ptr: number, len: number): number;
    wasm_svg_num(n: number): number;
    wasm_nice_ceil(v: number): number;
    wasm_short_num(n: number): number;
    wasm_goal_line_svg(width: number, padL: number, padR: number, y: number, lblPtr: number, lblLen: number): number;
    wasm_top_rounded_bar(x: number, y: number, w: number, h: number, r: number, fillPtr: number, fillLen: number): number;
    wasm_bar_chart_svg(ptr: number, len: number): number;
    wasm_pair_bar_chart_svg(ptr: number, len: number): number;
    wasm_line_chart_svg(ptr: number, len: number): number;
    wasm_donut_svg(partsPtr: number, partsLen: number, size: number, stroke: number): number;
    wasm_weekly_report_from_rows(rowsPtr: number, rowsLen: number, todayPtr: number, todayLen: number): number;

    // Health Sync, CSV, XML & Apple Health Shortcut Parser
    wasm_parse_csv(ptr: number, len: number): number;
    wasm_parse_health_date_str(ptr: number, len: number): number;
    wasm_health_number(ptr: number, len: number): number;
    wasm_classify_health_field(namePtr: number, nameLen: number, filePtr: number, fileLen: number): number;
    wasm_pick_date_field(ptr: number, len: number): number;
    wasm_parse_shortcut_value(rawPtr: number, rawLen: number, metricPtr: number, metricLen: number): number;
    wasm_parse_shortcut_line(ptr: number, len: number): number;
    wasm_parse_shortcut_payload(ptr: number, len: number, requireHeader: number): number;
    wasm_shortcut_report(textPtr: number, textLen: number, optsPtr: number, optsLen: number): number;
    wasm_parse_health_file(namePtr: number, nameLen: number, textPtr: number, textLen: number): number;
    wasm_merge_health_results(resPtr: number, resLen: number, unitPtr: number, unitLen: number): number;

    // Micronutrient Reference & Staple Food Database
    wasm_micronutrient_definitions(): number;
    wasm_upper_limits(): number;
    wasm_rda_profiles(): number;
    wasm_initial_staple_foods(): number;
    wasm_full_staple_foods(): number;
    wasm_ring_stroke_metrics(namePtr: number, nameLen: number, fraction: number): number;
    wasm_calculate_streak_metrics(datesPtr: number, datesLen: number, todayPtr: number, todayLen: number): number;

    // Rust Self-Test Suite
    wasm_run_self_tests(): number;
}

function decodeBase64ToBytes(b64: string): Uint8Array {
    if (typeof atob === 'function') {
        const bin = atob(b64);
        const len = bin.length;
        const out = new Uint8Array(len);
        for (let i = 0; i < len; i++) out[i] = bin.charCodeAt(i);
        return out;
    }
    const clean = b64.indexOf('\n') >= 0 || b64.indexOf(' ') >= 0 ? b64.replace(/[\r\n\s]/g, '') : b64;
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    const lookup = new Uint8Array(256);
    for (let i = 0; i < alphabet.length; i++) lookup[alphabet.charCodeAt(i)] = i;
    let pad = 0;
    if (clean.endsWith('==')) pad = 2;
    else if (clean.endsWith('=')) pad = 1;
    const outLen = ((clean.length * 3) >> 2) - pad;
    const bytes = new Uint8Array(outLen);
    let j = 0;
    for (let i = 0; i < clean.length; i += 4) {
        const a = lookup[clean.charCodeAt(i)];
        const b = lookup[clean.charCodeAt(i + 1)];
        const c = lookup[clean.charCodeAt(i + 2)];
        const d = lookup[clean.charCodeAt(i + 3)];
        const triple = (a << 18) | (b << 12) | (c << 6) | d;
        if (j < outLen) bytes[j++] = (triple >> 16) & 0xff;
        if (j < outLen) bytes[j++] = (triple >> 8) & 0xff;
        if (j < outLen) bytes[j++] = triple & 0xff;
    }
    return bytes;
}

interface HuffmanTable {
    counts: number[];
    symbols: number[];
    maxBits: number;
}

function buildHuffmanTable(lengths: number[], count: number): HuffmanTable {
    const counts: number[] = new Array(16).fill(0);
    let maxBits = 0;
    for (let i = 0; i < count; i++) {
        const len = lengths[i] || 0;
        if (len > 0) {
            counts[len]++;
            if (len > maxBits) maxBits = len;
        }
    }
    const offsets: number[] = new Array(16).fill(0);
    let total = 0;
    for (let bits = 1; bits <= 15; bits++) {
        offsets[bits] = total;
        total += counts[bits];
    }
    const symbols: number[] = new Array(total).fill(0);
    for (let sym = 0; sym < count; sym++) {
        const len = lengths[sym] || 0;
        if (len > 0) {
            symbols[offsets[len]++] = sym;
        }
    }
    return { counts, symbols, maxBits };
}

function inflateRawBytes(src: Uint8Array, expectedLen: number = 0): Uint8Array {
    let bitPos = 0;
    const readBits = (n: number): number => {
        let val = 0;
        for (let i = 0; i < n; i++) {
            val |= ((src[bitPos >> 3] >> (bitPos & 7)) & 1) << i;
            bitPos++;
        }
        return val;
    };
    const decodeSym = (tbl: HuffmanTable): number => {
        let code = 0;
        let first = 0;
        let idx = 0;
        const counts = tbl.counts;
        const syms = tbl.symbols;
        for (let len = 1; len <= tbl.maxBits; len++) {
            code |= (src[bitPos >> 3] >> (bitPos & 7)) & 1;
            bitPos++;
            const c = counts[len];
            if (code - c < first) {
                return syms[idx + (code - first)];
            }
            idx += c;
            first = (first + c) << 1;
            code <<= 1;
        }
        throw new Error('Invalid deflate Huffman code');
    };

    const lenBase = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
    const lenExtra = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
    const distBase = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
    const distExtra = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
    const clOrder = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

    let fixedLitTbl: HuffmanTable | null = null;
    let fixedDistTbl: HuffmanTable | null = null;

    let out = new Uint8Array(expectedLen > 0 ? expectedLen : Math.max(256, src.length * 3));
    let outPos = 0;
    const ensureCap = (need: number): void => {
        if (outPos + need <= out.length) return;
        let nextLen = out.length * 2;
        while (nextLen < outPos + need) nextLen *= 2;
        const grown = new Uint8Array(nextLen);
        grown.set(out.subarray(0, outPos));
        out = grown;
    };

    let bfinal = 0;
    while (!bfinal) {
        bfinal = readBits(1);
        const btype = readBits(2);
        if (btype === 0) {
            if (bitPos & 7) bitPos = (bitPos + 7) & ~7;
            const byteIdx = bitPos >> 3;
            const len = src[byteIdx] | (src[byteIdx + 1] << 8);
            const nlen = src[byteIdx + 2] | (src[byteIdx + 3] << 8);
            if ((len ^ 0xffff) !== nlen) throw new Error('Corrupt stored deflate block');
            bitPos += 32;
            const start = bitPos >> 3;
            ensureCap(len);
            out.set(src.subarray(start, start + len), outPos);
            outPos += len;
            bitPos += len << 3;
        } else if (btype === 1 || btype === 2) {
            let litTbl: HuffmanTable;
            let distTbl: HuffmanTable;
            if (btype === 1) {
                if (!fixedLitTbl) {
                    const ll: number[] = new Array(288);
                    for (let i = 0; i <= 143; i++) ll[i] = 8;
                    for (let i = 144; i <= 255; i++) ll[i] = 9;
                    for (let i = 256; i <= 279; i++) ll[i] = 7;
                    for (let i = 280; i <= 287; i++) ll[i] = 8;
                    fixedLitTbl = buildHuffmanTable(ll, 288);
                    fixedDistTbl = buildHuffmanTable(new Array(32).fill(5), 32);
                }
                litTbl = fixedLitTbl;
                distTbl = fixedDistTbl as HuffmanTable;
            } else {
                const hlit = readBits(5) + 257;
                const hdist = readBits(5) + 1;
                const hclen = readBits(4) + 4;
                const clLens: number[] = new Array(19).fill(0);
                for (let i = 0; i < hclen; i++) clLens[clOrder[i]] = readBits(3);
                const clTbl = buildHuffmanTable(clLens, 19);
                const totalCodes = hlit + hdist;
                const lens: number[] = new Array(totalCodes).fill(0);
                let i = 0;
                while (i < totalCodes) {
                    const sym = decodeSym(clTbl);
                    if (sym < 16) {
                        lens[i++] = sym;
                    } else if (sym === 16) {
                        const rep = readBits(2) + 3;
                        const prev = i > 0 ? lens[i - 1] : 0;
                        for (let r = 0; r < rep; r++) lens[i++] = prev;
                    } else if (sym === 17) {
                        const rep = readBits(3) + 3;
                        for (let r = 0; r < rep; r++) lens[i++] = 0;
                    } else {
                        const rep = readBits(7) + 11;
                        for (let r = 0; r < rep; r++) lens[i++] = 0;
                    }
                }
                litTbl = buildHuffmanTable(lens.slice(0, hlit), hlit);
                distTbl = buildHuffmanTable(lens.slice(hlit), hdist);
            }

            while (true) {
                const sym = decodeSym(litTbl);
                if (sym < 256) {
                    ensureCap(1);
                    out[outPos++] = sym;
                } else if (sym === 256) {
                    break;
                } else {
                    const li = sym - 257;
                    const matchLen = lenBase[li] + readBits(lenExtra[li]);
                    const di = decodeSym(distTbl);
                    const dist = distBase[di] + readBits(distExtra[di]);
                    ensureCap(matchLen);
                    let srcIdx = outPos - dist;
                    for (let k = 0; k < matchLen; k++) {
                        out[outPos++] = out[srcIdx++];
                    }
                }
            }
        } else {
            throw new Error('Invalid deflate block type');
        }
    }
    return outPos === out.length ? out : out.subarray(0, outPos);
}

const utf8Encoder = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;
const utf8Decoder = typeof TextDecoder !== 'undefined' ? new TextDecoder('utf-8', { ignoreBOM: true }) : null;

function encodeUtf8(str: string): Uint8Array {
    if (utf8Encoder) return utf8Encoder.encode(str);
    const out: number[] = [];
    for (let i = 0; i < str.length; i++) {
        const c = str.charCodeAt(i);
        if (c < 0x80) {
            out.push(c);
        } else if (c < 0x800) {
            out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
        } else if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
            const c2 = str.charCodeAt(++i);
            const cp = 0x10000 + (((c & 0x3ff) << 10) | (c2 & 0x3ff));
            out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
        } else {
            out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
        }
    }
    return new Uint8Array(out);
}

function decodeUtf8(bytes: Uint8Array): string {
    if (utf8Decoder) return utf8Decoder.decode(bytes);
    let out = '';
    let i = 0;
    while (i < bytes.length) {
        const b0 = bytes[i++];
        if (b0 < 0x80) {
            out += String.fromCharCode(b0);
        } else if ((b0 & 0xe0) === 0xc0) {
            const b1 = bytes[i++] & 0x3f;
            out += String.fromCharCode(((b0 & 0x1f) << 6) | b1);
        } else if ((b0 & 0xf0) === 0xe0) {
            const b1 = bytes[i++] & 0x3f;
            const b2 = bytes[i++] & 0x3f;
            out += String.fromCharCode(((b0 & 0x0f) << 12) | (b1 << 6) | b2);
        } else {
            const b1 = bytes[i++] & 0x3f;
            const b2 = bytes[i++] & 0x3f;
            const b3 = bytes[i++] & 0x3f;
            const cp = (((b0 & 0x07) << 18) | (b1 << 12) | (b2 << 6) | b3) - 0x10000;
            out += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff));
        }
    }
    return out;
}

const rustWasm: RustWasmApi = ((): RustWasmApi => {
    let raw: MacroFlowWasmExports;
    try {
        const decoded = decodeBase64ToBytes(MACROFLOW_WASM_BASE64);
        const isRawWasm =
            decoded.length >= 4 &&
            decoded[0] === 0x00 &&
            decoded[1] === 0x61 &&
            decoded[2] === 0x73 &&
            decoded[3] === 0x6d;
        const wasmBytes = isRawWasm
            ? decoded
            : inflateRawBytes(
                  decoded,
                  typeof MACROFLOW_WASM_RAW_LEN === 'number' ? MACROFLOW_WASM_RAW_LEN : 0
              );
        const wasmModule = new WebAssembly.Module(wasmBytes as BufferSource);
        const wasmInstance = new WebAssembly.Instance(wasmModule, {});
        raw = wasmInstance.exports as unknown as MacroFlowWasmExports;
    } catch (_wasmBlockedErr) {
        if (typeof createMacroFlowJsFallback === 'function') {
            return createMacroFlowJsFallback();
        }
        throw _wasmBlockedErr;
    }

    function withStr<T>(s: string, fn: (ptr: number, len: number) => T): T {
        const str = String(s ?? '');
        if (!str.length) return fn(0, 0);
        const bytes = encodeUtf8(str);
        const ptr = raw.wasm_alloc(bytes.length);
        try {
            new Uint8Array(raw.memory.buffer, ptr, bytes.length).set(bytes);
            return fn(ptr, bytes.length);
        } finally {
            raw.wasm_dealloc(ptr, bytes.length);
        }
    }

    function withTwoStrs<T>(a: string, b: string, fn: (p1: number, l1: number, p2: number, l2: number) => T): T {
        return withStr(a, (p1, l1) => withStr(b, (p2, l2) => fn(p1, l1, p2, l2)));
    }

    function withThreeStrs<T>(a: string, b: string, c: string, fn: (p1: number, l1: number, p2: number, l2: number, p3: number, l3: number) => T): T {
        return withStr(a, (p1, l1) => withStr(b, (p2, l2) => withStr(c, (p3, l3) => fn(p1, l1, p2, l2, p3, l3))));
    }

    function readResultString(): string {
        const ptr = raw.wasm_result_ptr();
        const len = raw.wasm_result_len();
        if (!len || !ptr) return '';
        const view = new Uint8Array(raw.memory.buffer, ptr, len);
        return decodeUtf8(view);
    }

    function readResultJson<T>(): T {
        const s = readResultString();
        return s ? (JSON.parse(s) as T) : (null as unknown as T);
    }

    return {
        raw,
        runSelfTests(): boolean {
            return raw.wasm_run_self_tests() === 1;
        },

        // Barcode functions
        gtinCheckDigit(body: string): number {
            return withStr(body, (p, l) => raw.wasm_gtin_check_digit(p, l) >>> 0);
        },
        isValidGtin(code: string): boolean {
            return withStr(code, (p, l) => raw.wasm_is_valid_gtin(p, l) === 1);
        },
        expandUpcE(code: string): string | null {
            const ok = withStr(code, (p, l) => raw.wasm_expand_upc_e(p, l));
            return ok === 1 ? readResultString() : null;
        },
        cleanBarcode(rawCode: string): string {
            withStr(rawCode, (p, l) => raw.wasm_clean_barcode(p, l));
            return readResultString();
        },
        isAcceptableBarcode(rawCode: string, format = ''): boolean {
            return withTwoStrs(rawCode, format, (p1, l1, p2, l2) => raw.wasm_is_acceptable_barcode(p1, l1, p2, l2) === 1);
        },
        barcodeCandidates(rawCode: string): string[] {
            withStr(rawCode, (p, l) => raw.wasm_barcode_candidates(p, l));
            return readResultJson<string[]>();
        },
        formatBarcode(code: string): string {
            withStr(code, (p, l) => raw.wasm_format_barcode(p, l));
            return readResultString();
        },
        isIndianBarcode(rawCode: string): boolean {
            return withStr(rawCode, (p, l) => raw.wasm_is_indian_barcode(p, l) === 1);
        },
        isLikelyFssaiLicense(rawCode: string): boolean {
            return withStr(rawCode, (p, l) => raw.wasm_is_likely_fssai_license(p, l) === 1);
        },
        isInstoreVariableBarcode(rawCode: string): boolean {
            return withStr(rawCode, (p, l) => raw.wasm_is_instore_variable_barcode(p, l) === 1);
        },
        classifyBarcodeRegion(rawCode: string): string {
            withStr(rawCode, (p, l) => raw.wasm_classify_barcode_region(p, l));
            return readResultString();
        },
        usdaGtinSpellings(rawCode: string): string[] {
            withStr(rawCode, (p, l) => raw.wasm_usda_gtin_spellings(p, l));
            return readResultJson<string[]>();
        },
        titleCaseIfShouting(text: string): string {
            withStr(text, (p, l) => raw.wasm_title_case_if_shouting(p, l));
            return readResultString();
        },
        pickIosCloseUpCameraIndex(labels: string[]): number {
            return withStr(JSON.stringify(labels), (p, l) => raw.wasm_pick_ios_close_up_camera_index(p, l));
        },

        // Nutrition, Portions & Adaptive Expenditure
        escapeHtml(value: unknown): string {
            withStr(String(value ?? ''), (p, l) => raw.wasm_escape_html(p, l));
            return readResultString();
        },
        formatAmount(value: number): string {
            raw.wasm_format_amount(Number(value));
            return readResultString();
        },
        scaleFoodPortion(food: FoodItem, amount: number): FoodItem {
            const numAmount = Number(amount);
            const ok = withStr(JSON.stringify(food || {}), (p, l) => raw.wasm_scale_food_portion(p, l, numAmount));
            if (ok !== 1) throw new Error(readResultString() || 'Portion amount must be a positive number.');
            return readResultJson<FoodItem>();
        },
        buildPortionOptions(food: FoodItem): PortionOption[] {
            withStr(JSON.stringify(food || {}), (p, l) => raw.wasm_build_portion_options(p, l));
            return readResultJson<PortionOption[]>();
        },
        defaultPortionFood(food: FoodItem): FoodItem {
            withStr(JSON.stringify(food || {}), (p, l) => raw.wasm_default_portion_food(p, l));
            return readResultJson<FoodItem>();
        },
        portionDescription(food: FoodItem): string {
            withStr(JSON.stringify(food || {}), (p, l) => raw.wasm_portion_description(p, l));
            return readResultString();
        },
        normalizeNutritionObject(sourceObj: Record<string, unknown>, fallbackId: string): FoodItem {
            withTwoStrs(JSON.stringify(sourceObj || {}), fallbackId, (p1, l1, p2, l2) =>
                raw.wasm_normalize_nutrition_object(p1, l1, p2, l2)
            );
            return readResultJson<FoodItem>();
        },
        normalizeUsdaNutrients(fdcFood: Record<string, unknown>, fallbackId: string): FoodItem {
            withTwoStrs(JSON.stringify(fdcFood || {}), fallbackId, (p1, l1, p2, l2) =>
                raw.wasm_normalize_usda_nutrients(p1, l1, p2, l2)
            );
            return readResultJson<FoodItem>();
        },
        foodFromUsdaBranded(item: Record<string, unknown>, code: string, fallbackId: string): FoodItem {
            withThreeStrs(JSON.stringify(item || {}), String(code ?? ''), fallbackId, (p1, l1, p2, l2, p3, l3) =>
                raw.wasm_food_from_usda_branded(p1, l1, p2, l2, p3, l3)
            );
            return readResultJson<FoodItem>();
        },
        offNumber(nutriments: Record<string, unknown> | null | undefined, key: string): number | null {
            withTwoStrs(JSON.stringify(nutriments || {}), String(key ?? ''), (p1, l1, p2, l2) =>
                raw.wasm_off_number(p1, l1, p2, l2)
            );
            return readResultJson<number | null>();
        },
        offMicrosPer100(nutriments: Record<string, unknown> | null | undefined): MicronutrientMap {
            withStr(JSON.stringify(nutriments || {}), (p, l) => raw.wasm_off_micros_per_100(p, l));
            return readResultJson<MicronutrientMap>();
        },
        foodFromOpenFoodFactsProduct(product: Record<string, unknown> | null | undefined, scannedCode = ''): FoodItem {
            withTwoStrs(JSON.stringify(product || {}), String(scannedCode ?? ''), (p1, l1, p2, l2) =>
                raw.wasm_food_from_open_food_facts_product(p1, l1, p2, l2)
            );
            return readResultJson<FoodItem>();
        },
        checkLabelReading(reading: LabelReadingInput | null | undefined): LabelReadingResult {
            const ok = withStr(JSON.stringify(reading ?? null), (p, l) => raw.wasm_check_label_reading(p, l));
            if (ok !== 1) throw new Error(readResultString());
            return readResultJson<LabelReadingResult>();
        },
        computeTargets(input: TargetCalculationInput): TargetCalculationOutput {
            withStr(JSON.stringify(input || {}), (p, l) => raw.wasm_compute_targets(p, l));
            return readResultJson<TargetCalculationOutput>();
        },
        computeAdaptiveExpenditure(input: AdaptiveExpenditureInput): AdaptiveExpenditureOutput {
            withStr(JSON.stringify(input || {}), (p, l) => raw.wasm_compute_adaptive_expenditure(p, l));
            return readResultJson<AdaptiveExpenditureOutput>();
        },
        parseNaturalMeal(text: string, extraFoods: FoodItem[] = []): NaturalMealParseOutput {
            withTwoStrs(String(text ?? ''), JSON.stringify(extraFoods || []), (p1, l1, p2, l2) =>
                raw.wasm_parse_natural_meal_packed(p1, l1, p2, l2)
            );
            const pk = readResultJson<{ mealOverride: MealSlot | null; foods: FoodItem[]; items: [string, number, string, number][]; totals: NaturalMealParseOutput['totals'] }>();
            const foods = pk.foods || [], ri = pk.items || [], used = new Uint8Array(foods.length), items: NaturalMealParsedItem[] = new Array(ri.length);
            for (let i = 0; i < ri.length; i++) {
                const [clause, amount, unitLabel, fi] = ri[i];
                items[i] = fi >= 0
                    ? { clause, matched: true, amount, unitLabel, food: used[fi] ? { ...foods[fi] } : ((used[fi] = 1), foods[fi]) }
                    : { clause, matched: false, amount: 0, unitLabel: '', food: null };
            }
            return { mealOverride: pk.mealOverride, items, totals: pk.totals };
        },
        suggestMacroFillers(input: MacroFillerInput): MacroFillerOutput {
            withStr(JSON.stringify(input || {}), (p, l) => raw.wasm_suggest_macro_fillers(p, l));
            return readResultJson<MacroFillerOutput>();
        },
        computeBodyComposition(input: BodyCompositionInput): BodyCompositionOutput {
            withStr(JSON.stringify(input || {}), (p, l) => raw.wasm_compute_body_composition(p, l));
            return readResultJson<BodyCompositionOutput>();
        },
        computeCycledTargets(input: CycledTargetsInput): CycledTargetsOutput {
            withStr(JSON.stringify(input || {}), (p, l) => raw.wasm_compute_cycled_targets(p, l));
            return readResultJson<CycledTargetsOutput>();
        },
        computeGoalSimulation(input: GoalSimulationInput): GoalSimulationOutput {
            withStr(JSON.stringify(input || {}), (p, l) => raw.wasm_compute_goal_simulation(p, l));
            return readResultJson<GoalSimulationOutput>();
        },
        micronutrientGapAdvice(input: MicronutrientGapAdviceInput): MicronutrientGapAdviceOutput {
            withStr(JSON.stringify(input || {}), (p, l) => raw.wasm_micronutrient_gap_advice(p, l));
            return readResultJson<MicronutrientGapAdviceOutput>();
        },
        estimateBmr(sex: string, age: number, heightFt: number, heightIn: number, weightKg: number): number {
            return withStr(String(sex ?? 'male'), (p, l) =>
                raw.wasm_estimate_bmr(p, l, Number(age), Number(heightFt), Number(heightIn), Number(weightKg))
            );
        },
        estimateExerciseKcal(type: string, minutes: number, weightKg: number): number {
            const res = withStr(String(type ?? ''), (p, l) =>
                raw.wasm_estimate_exercise_kcal(p, l, Number(minutes), Number(weightKg))
            );
            return Number(res);
        },
        isAiFood(food: FoodItem | null | undefined): boolean {
            return withStr(JSON.stringify(food || {}), (p, l) => raw.wasm_is_ai_food(p, l) === 1);
        },
        sourceBadge(food: FoodItem | null | undefined): string {
            withStr(JSON.stringify(food || {}), (p, l) => raw.wasm_source_badge(p, l));
            return readResultString();
        },
        foodIcon(food: FoodItem | null | undefined): [string, string] {
            withStr(JSON.stringify(food || {}), (p, l) => raw.wasm_food_icon(p, l));
            return readResultJson<[string, string]>();
        },
        foodIconHtml(food: FoodItem | null | undefined, size = ''): string {
            withTwoStrs(JSON.stringify(food || {}), String(size ?? ''), (p1, l1, p2, l2) =>
                raw.wasm_food_icon_html(p1, l1, p2, l2)
            );
            return readResultString();
        },

        // Smart Search & Indexed Staples
        normalizeSmartSearchQuery(rawQuery: string): SmartSearchQuery {
            withStr(String(rawQuery ?? ''), (p, l) => raw.wasm_normalize_smart_search_query(p, l));
            return readResultJson<SmartSearchQuery>();
        },
        localFuzzyMatches(query: string, db: FoodItem[]): FoodItem[] {
            withTwoStrs(String(query ?? ''), JSON.stringify(db || []), (p1, l1, p2, l2) =>
                raw.wasm_local_fuzzy_matches(p1, l1, p2, l2)
            );
            return readResultJson<FoodItem[]>();
        },
        searchStaples(query: string, limit = 25): FoodItem[] {
            const cap = Math.max(1, Math.min(100, Math.floor(Number(limit) || 25))) >>> 0;
            withStr(String(query ?? ''), (p, l) => raw.wasm_search_staples(p, l, cap));
            return readResultJson<FoodItem[]>() || [];
        },
        searchStaplesByCuisine(query: string, cuisineOrRegion: string, limit = 60): FoodItem[] {
            const cap = Math.max(1, Math.min(2000, Math.floor(Number(limit) || 60))) >>> 0;
            withTwoStrs(String(query ?? ''), String(cuisineOrRegion ?? ''), (p1, l1, p2, l2) =>
                raw.wasm_search_staples_by_cuisine(p1, l1, p2, l2, cap)
            );
            return readResultJson<FoodItem[]>() || [];
        },
        listCuisines(): CuisineSummary[] {
            raw.wasm_list_cuisines();
            return readResultJson<CuisineSummary[]>() || [];
        },
        dedupeFoods(list: FoodItem[]): FoodItem[] {
            withStr(JSON.stringify(list || []), (p, l) => raw.wasm_dedupe_foods(p, l));
            return readResultJson<FoodItem[]>();
        },

        // Analytics & SVG Charts
        weightTrend(points: { date: string; value: number }[], alpha = 0.1): number[] {
            withStr(JSON.stringify(points || []), (p, l) => raw.wasm_weight_trend(p, l, Number(alpha)));
            return readResultJson<number[]>();
        },
        macroSegments(day: { kcal: number; protein: number; carbs: number; fats: number }): ChartSegment[] {
            withStr(JSON.stringify(day || {}), (p, l) => raw.wasm_macro_segments(p, l));
            return readResultJson<ChartSegment[]>();
        },
        svgNum(n: number): number {
            raw.wasm_svg_num(Number(n));
            return Number(readResultString());
        },
        niceCeil(v: number): number {
            return raw.wasm_nice_ceil(Number(v));
        },
        shortNum(n: number): string {
            raw.wasm_short_num(Number(n));
            return readResultString();
        },
        goalLineSvg(opts: { width: number; padL: number; padR: number; y: number; label: string }): string {
            const o = opts && typeof opts === 'object' ? opts : ({} as any);
            withStr(String(o.label ?? ''), (p, l) =>
                raw.wasm_goal_line_svg(Number(o.width), Number(o.padL), Number(o.padR), Number(o.y), p, l)
            );
            return readResultString();
        },
        topRoundedBar(x: number, y: number, w: number, h: number, r: number, fill: string): string {
            withStr(String(fill ?? ''), (p, l) =>
                raw.wasm_top_rounded_bar(Number(x), Number(y), Number(w), Number(h), Number(r), p, l)
            );
            return readResultString();
        },
        barChartSvg(cfg: Record<string, unknown>): string {
            withStr(JSON.stringify(cfg ?? {}), (p, l) => raw.wasm_bar_chart_svg(p, l));
            return readResultString();
        },
        pairBarChartSvg(cfg: Record<string, unknown>): string {
            withStr(JSON.stringify(cfg ?? {}), (p, l) => raw.wasm_pair_bar_chart_svg(p, l));
            return readResultString();
        },
        lineChartSvg(cfg: LineChartOptions): string {
            withStr(JSON.stringify(cfg ?? {}), (p, l) => raw.wasm_line_chart_svg(p, l));
            return readResultString();
        },
        donutSvg(parts: DonutPart[], size = 112, stroke = 16): string {
            withStr(JSON.stringify(parts || []), (p, l) => raw.wasm_donut_svg(p, l, Number(size), Number(stroke)));
            return readResultString();
        },
        weeklyReportFromRows(rows: Record<string, unknown>[], todayKey: string): WeeklyReportSummary {
            withTwoStrs(JSON.stringify(rows || []), String(todayKey ?? ''), (p1, l1, p2, l2) =>
                raw.wasm_weekly_report_from_rows(p1, l1, p2, l2)
            );
            return readResultJson<WeeklyReportSummary>();
        },

        // Health Sync, CSV & Apple Health XML/Shortcut
        parseCsv(text: string): string[][] {
            withStr(String(text ?? ''), (p, l) => raw.wasm_parse_csv(p, l));
            return readResultJson<string[][]>();
        },
        parseHealthDateStr(rawDate: string): string | null {
            withStr(String(rawDate ?? ''), (p, l) => raw.wasm_parse_health_date_str(p, l));
            return readResultJson<string | null>();
        },
        healthNumber(value: unknown): number | null {
            if (value === null || value === undefined || (typeof value === 'number' && !Number.isFinite(value))) return null;
            withStr(JSON.stringify(value), (p, l) => raw.wasm_health_number(p, l));
            return readResultJson<number | null>();
        },
        classifyHealthField(name: string, fileName = ''): HealthFieldClassification | null {
            withTwoStrs(String(name ?? ''), String(fileName ?? ''), (p1, l1, p2, l2) =>
                raw.wasm_classify_health_field(p1, l1, p2, l2)
            );
            return readResultJson<HealthFieldClassification | null>();
        },
        pickDateField(names: string[]): string | undefined {
            withStr(JSON.stringify(names || []), (p, l) => raw.wasm_pick_date_field(p, l));
            const res = readResultJson<string | null>();
            return res === null ? undefined : res;
        },
        parseShortcutValue(rawVal: string, metric: string): ShortcutValueParsed | null {
            withTwoStrs(String(rawVal ?? ''), String(metric ?? ''), (p1, l1, p2, l2) =>
                raw.wasm_parse_shortcut_value(p1, l1, p2, l2)
            );
            return readResultJson<ShortcutValueParsed | null>();
        },
        parseShortcutLine(line: string): ShortcutLineParsed | null {
            withStr(String(line ?? ''), (p, l) => raw.wasm_parse_shortcut_line(p, l));
            return readResultJson<ShortcutLineParsed | null>();
        },
        parseShortcutPayload(text: string, requireHeader = true): ShortcutPayloadSummary | null {
            withStr(String(text ?? ''), (p, l) => raw.wasm_parse_shortcut_payload(p, l, requireHeader ? 1 : 0));
            return readResultJson<ShortcutPayloadSummary | null>();
        },
        shortcutReport(text: string, opts: ShortcutReportOptions = {}): ShortcutReport {
            withTwoStrs(String(text ?? ''), JSON.stringify(opts || {}), (p1, l1, p2, l2) =>
                raw.wasm_shortcut_report(p1, l1, p2, l2)
            );
            return readResultJson<ShortcutReport>();
        },
        parseHealthFile(fileName: string, text: string): HealthFileParseResult {
            withTwoStrs(String(fileName ?? ''), String(text ?? ''), (p1, l1, p2, l2) =>
                raw.wasm_parse_health_file(p1, l1, p2, l2)
            );
            const parsed = readResultJson<HealthFileParseResult>();
            parsed.metrics = new Set(Array.isArray(parsed.metrics) ? parsed.metrics : []);
            return parsed;
        },
        mergeHealthResults(results: HealthFileParseResult[], fallbackUnit = 'lbs'): MergedHealthSummary {
            const serializable = (Array.isArray(results) ? results : [])
                .filter((r): r is HealthFileParseResult => Boolean(r && typeof r === 'object'))
                .map(r => ({
                    ...r,
                    metrics: r.metrics instanceof Set ? [...r.metrics] : (r.metrics || [])
                }));
            withTwoStrs(JSON.stringify(serializable), String(fallbackUnit || 'lbs'), (p1, l1, p2, l2) =>
                raw.wasm_merge_health_results(p1, l1, p2, l2)
            );
            return readResultJson<MergedHealthSummary>();
        },

        // Reference Tables, Staples, Rings & Streaks
        micronutrientDefinitions(): MicronutrientDefinition[] {
            raw.wasm_micronutrient_definitions();
            return readResultJson<MicronutrientDefinition[]>();
        },
        upperLimits(): Record<string, number> {
            raw.wasm_upper_limits();
            return readResultJson<Record<string, number>>();
        },
        rdaProfiles(): Record<string, Record<string, number>> {
            raw.wasm_rda_profiles();
            return readResultJson<Record<string, Record<string, number>>>();
        },
        initialStapleFoods(): FoodItem[] {
            raw.wasm_initial_staple_foods();
            return tagBuiltinStapleRefs(readResultJson<FoodItem[]>());
        },
        fullStapleFoods(): FoodItem[] {
            raw.wasm_full_staple_foods();
            return tagBuiltinStapleRefs(readResultJson<FoodItem[]>());
        },
        ringStrokeMetrics(name: string, fraction: number): RingStrokeMetrics {
            withStr(String(name ?? ''), (p, l) => raw.wasm_ring_stroke_metrics(p, l, Number(fraction)));
            return readResultJson<RingStrokeMetrics>();
        },
        calculateStreakMetrics(logDates: string[], todayKey: string): StreakMetrics {
            withTwoStrs(JSON.stringify(logDates || []), String(todayKey ?? ''), (p1, l1, p2, l2) =>
                raw.wasm_calculate_streak_metrics(p1, l1, p2, l2)
            );
            return readResultJson<StreakMetrics>();
        },
        mountAppShell(): void {
            if (typeof mountAppShell === 'function') {
                mountAppShell();
            }
        }
    };
})();
