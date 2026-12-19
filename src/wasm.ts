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

    // v3.56.0: Native Rust Barcode Vision, 61,898-Food Multi-Archive Engine, Liquid Glass Charts & Diary Batch Engine
    wasm_decode_barcode_grayscale(ptr: number, len: number, width: number, height: number): number;
    wasm_decode_barcode_rgba(ptr: number, len: number, width: number, height: number): number;
    wasm_load_usda_archive(ptr: number, len: number): number;
    wasm_usda_archive_count(): number;
    wasm_search_usda_archive(qPtr: number, qLen: number, limit: number, cuiPtr: number, cuiLen: number): number;
    wasm_load_world_archive(ptr: number, len: number): number;
    wasm_world_archive_count(): number;
    wasm_search_world_archive(qPtr: number, qLen: number, limit: number, cuiPtr: number, cuiLen: number): number;
    wasm_load_global_barcodes_archive(ptr: number, len: number): number;
    wasm_begin_archive_load(kind: number, ptr: number, len: number): number;
    wasm_step_archive_load(kind: number, maxRows: number): number;
    wasm_global_barcodes_count(): number;
    wasm_lookup_global_barcode(ptr: number, len: number): number;
    wasm_search_global_barcodes(qPtr: number, qLen: number, limit: number, cuiPtr: number, cuiLen: number): number;
    wasm_browse_global_barcodes(cuiPtr: number, cuiLen: number, limit: number): number;
    wasm_nut_stacked_calories_svg(ptr: number, len: number): number;
    wasm_nut_single_metric_bar_svg(ptr: number, len: number): number;
    wasm_nut_adaptive_burn_spline_svg(ptr: number, len: number): number;
    wasm_nut_paired_balance_svg(ptr: number, len: number): number;
    wasm_nut_macro_donut_svg(kcalP: number, kcalC: number, kcalF: number, avgDailyKcal: number): number;
    wasm_batch_today_ring_and_vessel_metrics(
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
    ): number;
    wasm_compute_caffeine_summary(ptr: number, len: number): number;
    wasm_epley_1rm(weight: number, reps: number): number;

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
    fast: Int32Array;
    counts: Int32Array;
    symbols: Uint16Array;
    maxBits: number;
}

const HUFF_FAST_BITS = 10;
const HUFF_FAST_MASK = (1 << HUFF_FAST_BITS) - 1;
const BIT_REV_10 = ((): Uint16Array => {
    const size = 1 << HUFF_FAST_BITS;
    const t = new Uint16Array(size);
    for (let i = 0; i < size; i++) {
        let r = 0;
        let v = i;
        for (let b = 0; b < HUFF_FAST_BITS; b++) {
            r = (r << 1) | (v & 1);
            v >>>= 1;
        }
        t[i] = r;
    }
    return t;
})();

function buildHuffmanTable(lengths: Int32Array | number[], count: number): HuffmanTable {
    const counts = new Int32Array(16);
    let maxBits = 0;
    for (let i = 0; i < count; i++) {
        const len = lengths[i] || 0;
        if (len > 0) {
            counts[len]++;
            if (len > maxBits) maxBits = len;
        }
    }
    const offsets = new Int32Array(16);
    const nextCode = new Int32Array(16);
    let total = 0;
    let code = 0;
    for (let bits = 1; bits <= 15; bits++) {
        offsets[bits] = total;
        total += counts[bits];
        code = (code + counts[bits - 1]) << 1;
        nextCode[bits] = code;
    }
    const symbols = new Uint16Array(total);
    const fastSize = 1 << HUFF_FAST_BITS;
    const fast = new Int32Array(fastSize);
    for (let sym = 0; sym < count; sym++) {
        const len = lengths[sym] || 0;
        if (len > 0) {
            symbols[offsets[len]++] = sym;
            const c = nextCode[len]++;
            if (len <= HUFF_FAST_BITS) {
                const rev = BIT_REV_10[c << (HUFF_FAST_BITS - len)];
                const step = 1 << len;
                const val = (sym << 5) | len;
                for (let idx = rev; idx < fastSize; idx += step) {
                    fast[idx] = val;
                }
            }
        }
    }
    return { fast, counts, symbols, maxBits };
}

const INF_LEN_BASE = new Uint16Array([3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258]);
const INF_LEN_EXTRA = new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0]);
const INF_DIST_BASE = new Uint16Array([1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577]);
const INF_DIST_EXTRA = new Uint8Array([0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13]);
const INF_CL_ORDER = new Uint8Array([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]);
let cachedFixedLitTbl: HuffmanTable | null = null;
let cachedFixedDistTbl: HuffmanTable | null = null;

function growInflateBuffer(out: Uint8Array, outPos: number, need: number): Uint8Array {
    let nextLen = out.length * 2;
    while (nextLen < outPos + need) nextLen *= 2;
    const grown = new Uint8Array(nextLen);
    grown.set(out.subarray(0, outPos));
    return grown;
}

function inflateRawBytes(src: Uint8Array, expectedLen: number = 0): Uint8Array {
    const srcLen = src.length;
    let srcPos = 0;
    let bitBuf = 0;
    let bitCnt = 0;
    let out: Uint8Array = new Uint8Array(expectedLen > 0 ? expectedLen : Math.max(256, srcLen * 3));
    let outPos = 0;

    let bfinal = 0;
    while (!bfinal) {
        while (bitCnt < 3 && srcPos < srcLen) {
            bitBuf |= src[srcPos++] << bitCnt;
            bitCnt += 8;
        }
        bfinal = bitBuf & 1;
        const btype = (bitBuf >>> 1) & 3;
        bitBuf >>>= 3;
        bitCnt -= 3;

        if (btype === 0) {
            const skip = bitCnt & 7;
            bitBuf >>>= skip;
            bitCnt -= skip;
            srcPos -= bitCnt >>> 3;
            bitBuf = 0;
            bitCnt = 0;
            const len = src[srcPos] | (src[srcPos + 1] << 8);
            const nlen = src[srcPos + 2] | (src[srcPos + 3] << 8);
            if ((len ^ 0xffff) !== nlen) throw new Error('Corrupt stored deflate block');
            srcPos += 4;
            if (outPos + len > out.length) out = growInflateBuffer(out, outPos, len);
            out.set(src.subarray(srcPos, srcPos + len), outPos);
            outPos += len;
            srcPos += len;
        } else if (btype === 1 || btype === 2) {
            let litTbl: HuffmanTable;
            let distTbl: HuffmanTable;
            if (btype === 1) {
                if (!cachedFixedLitTbl) {
                    const ll = new Int32Array(288);
                    ll.fill(8, 0, 144);
                    ll.fill(9, 144, 256);
                    ll.fill(7, 256, 280);
                    ll.fill(8, 280, 288);
                    cachedFixedLitTbl = buildHuffmanTable(ll, 288);
                    const dl = new Int32Array(32);
                    dl.fill(5);
                    cachedFixedDistTbl = buildHuffmanTable(dl, 32);
                }
                litTbl = cachedFixedLitTbl;
                distTbl = cachedFixedDistTbl as HuffmanTable;
            } else {
                while (bitCnt < 14 && srcPos < srcLen) {
                    bitBuf |= src[srcPos++] << bitCnt;
                    bitCnt += 8;
                }
                const hlit = (bitBuf & 31) + 257;
                const hdist = ((bitBuf >>> 5) & 31) + 1;
                const hclen = ((bitBuf >>> 10) & 15) + 4;
                bitBuf >>>= 14;
                bitCnt -= 14;

                const clLens = new Int32Array(19);
                for (let i = 0; i < hclen; i++) {
                    if (bitCnt < 3 && srcPos < srcLen) {
                        bitBuf |= src[srcPos++] << bitCnt;
                        bitCnt += 8;
                    }
                    clLens[INF_CL_ORDER[i]] = bitBuf & 7;
                    bitBuf >>>= 3;
                    bitCnt -= 3;
                }
                const clTbl = buildHuffmanTable(clLens, 19);
                const clFast = clTbl.fast;
                const totalCodes = hlit + hdist;
                const lens = new Int32Array(totalCodes);
                let i = 0;
                while (i < totalCodes) {
                    while (bitCnt <= 24 && srcPos < srcLen) {
                        bitBuf |= src[srcPos++] << bitCnt;
                        bitCnt += 8;
                    }
                    const ce = clFast[bitBuf & HUFF_FAST_MASK];
                    const sym = ce >>> 5;
                    const cb = ce & 31;
                    if (cb === 0 || cb > bitCnt) throw new Error('Invalid deflate code-length Huffman code');
                    bitBuf >>>= cb;
                    bitCnt -= cb;
                    if (sym < 16) {
                        lens[i++] = sym;
                    } else if (sym === 16) {
                        if (bitCnt < 2 && srcPos < srcLen) {
                            bitBuf |= src[srcPos++] << bitCnt;
                            bitCnt += 8;
                        }
                        const rep = (bitBuf & 3) + 3;
                        bitBuf >>>= 2;
                        bitCnt -= 2;
                        const prev = i > 0 ? lens[i - 1] : 0;
                        lens.fill(prev, i, i + rep);
                        i += rep;
                    } else if (sym === 17) {
                        if (bitCnt < 3 && srcPos < srcLen) {
                            bitBuf |= src[srcPos++] << bitCnt;
                            bitCnt += 8;
                        }
                        const rep = (bitBuf & 7) + 3;
                        bitBuf >>>= 3;
                        bitCnt -= 3;
                        i += rep;
                    } else {
                        if (bitCnt < 7 && srcPos < srcLen) {
                            bitBuf |= src[srcPos++] << bitCnt;
                            bitCnt += 8;
                        }
                        const rep = (bitBuf & 127) + 11;
                        bitBuf >>>= 7;
                        bitCnt -= 7;
                        i += rep;
                    }
                }
                litTbl = buildHuffmanTable(lens.subarray(0, hlit), hlit);
                distTbl = buildHuffmanTable(lens.subarray(hlit), hdist);
            }

            const litFast = litTbl.fast;
            const litCounts = litTbl.counts;
            const litSyms = litTbl.symbols;
            const litMaxBits = litTbl.maxBits;
            const distFast = distTbl.fast;
            const distCounts = distTbl.counts;
            const distSyms = distTbl.symbols;
            const distMaxBits = distTbl.maxBits;
            let outLen = out.length;

            while (true) {
                if (bitCnt < 15) {
                    while (bitCnt <= 24 && srcPos < srcLen) {
                        bitBuf |= src[srcPos++] << bitCnt;
                        bitCnt += 8;
                    }
                }
                let sym = -1;
                const le = litFast[bitBuf & HUFF_FAST_MASK];
                const lb = le & 31;
                if (lb !== 0 && lb <= bitCnt) {
                    bitBuf >>>= lb;
                    bitCnt -= lb;
                    sym = le >>> 5;
                } else {
                    let code = 0;
                    let first = 0;
                    let idx = 0;
                    for (let len = 1; len <= litMaxBits; len++) {
                        if (bitCnt === 0 && srcPos < srcLen) {
                            bitBuf |= src[srcPos++];
                            bitCnt = 8;
                        }
                        code |= bitBuf & 1;
                        bitBuf >>>= 1;
                        bitCnt--;
                        const c = litCounts[len];
                        if (code - c < first) {
                            sym = litSyms[idx + (code - first)];
                            break;
                        }
                        idx += c;
                        first = (first + c) << 1;
                        code <<= 1;
                    }
                    if (sym < 0) throw new Error('Invalid deflate literal Huffman code');
                }

                if (sym < 256) {
                    if (outPos >= outLen) {
                        out = growInflateBuffer(out, outPos, 1);
                        outLen = out.length;
                    }
                    out[outPos++] = sym;
                } else if (sym === 256) {
                    break;
                } else {
                    const li = sym - 257;
                    const lex = INF_LEN_EXTRA[li];
                    let matchLen = INF_LEN_BASE[li];
                    if (lex > 0) {
                        if (bitCnt < lex) {
                            while (bitCnt <= 24 && srcPos < srcLen) {
                                bitBuf |= src[srcPos++] << bitCnt;
                                bitCnt += 8;
                            }
                        }
                        matchLen += bitBuf & ((1 << lex) - 1);
                        bitBuf >>>= lex;
                        bitCnt -= lex;
                    }
                    if (bitCnt < 15) {
                        while (bitCnt <= 24 && srcPos < srcLen) {
                            bitBuf |= src[srcPos++] << bitCnt;
                            bitCnt += 8;
                        }
                    }
                    let di = -1;
                    const de = distFast[bitBuf & HUFF_FAST_MASK];
                    const db = de & 31;
                    if (db !== 0 && db <= bitCnt) {
                        bitBuf >>>= db;
                        bitCnt -= db;
                        di = de >>> 5;
                    } else {
                        let code = 0;
                        let first = 0;
                        let idx = 0;
                        for (let len = 1; len <= distMaxBits; len++) {
                            if (bitCnt === 0 && srcPos < srcLen) {
                                bitBuf |= src[srcPos++];
                                bitCnt = 8;
                            }
                            code |= bitBuf & 1;
                            bitBuf >>>= 1;
                            bitCnt--;
                            const c = distCounts[len];
                            if (code - c < first) {
                                di = distSyms[idx + (code - first)];
                                break;
                            }
                            idx += c;
                            first = (first + c) << 1;
                            code <<= 1;
                        }
                        if (di < 0) throw new Error('Invalid deflate distance Huffman code');
                    }
                    const dex = INF_DIST_EXTRA[di];
                    let dist = INF_DIST_BASE[di];
                    if (dex > 0) {
                        if (bitCnt < dex) {
                            while (bitCnt <= 24 && srcPos < srcLen) {
                                bitBuf |= src[srcPos++] << bitCnt;
                                bitCnt += 8;
                            }
                        }
                        dist += bitBuf & ((1 << dex) - 1);
                        bitBuf >>>= dex;
                        bitCnt -= dex;
                    }
                    if (outPos + matchLen > outLen) {
                        out = growInflateBuffer(out, outPos, matchLen);
                        outLen = out.length;
                    }
                    let srcIdx = outPos - dist;
                    if (dist >= matchLen && matchLen >= 8) {
                        out.copyWithin(outPos, srcIdx, srcIdx + matchLen);
                        outPos += matchLen;
                    } else if (dist === 1) {
                        out.fill(out[srcIdx], outPos, outPos + matchLen);
                        outPos += matchLen;
                    } else {
                        const endPos = outPos + matchLen;
                        while (outPos < endPos) {
                            out[outPos++] = out[srcIdx++];
                        }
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

    // Persistent 64KB linear-memory scratch buffer eliminates wasm_alloc/wasm_dealloc & Uint8Array GC churn on 99% of FFI calls
    const SCRATCH_CAP = 65536;
    const scratchPtr = raw.wasm_alloc(SCRATCH_CAP);
    let scratchOff = 0;
    let cachedBuf: ArrayBuffer | null = null;
    let cachedU8: Uint8Array | null = null;

    function memU8(): Uint8Array {
        const buf = raw.memory.buffer;
        if (cachedBuf !== buf || !cachedU8) {
            cachedBuf = buf;
            cachedU8 = new Uint8Array(buf);
        }
        return cachedU8;
    }

    function withStr<T>(s: string, fn: (ptr: number, len: number) => T): T {
        const str = String(s ?? '');
        const strLen = str.length;
        if (!strLen) return fn(0, 0);
        const maxUtf8 = strLen * 3;
        if (
            utf8Encoder &&
            typeof utf8Encoder.encodeInto === 'function' &&
            scratchOff + maxUtf8 <= SCRATCH_CAP
        ) {
            const start = scratchPtr + scratchOff;
            const view = memU8().subarray(start, start + maxUtf8);
            const written = utf8Encoder.encodeInto(str, view).written || 0;
            const prevOff = scratchOff;
            scratchOff += (written + 7) & ~7;
            try {
                return fn(start, written);
            } finally {
                scratchOff = prevOff;
            }
        }
        const bytes = encodeUtf8(str);
        if (scratchOff + bytes.length <= SCRATCH_CAP) {
            const start = scratchPtr + scratchOff;
            memU8().set(bytes, start);
            const prevOff = scratchOff;
            scratchOff += (bytes.length + 7) & ~7;
            try {
                return fn(start, bytes.length);
            } finally {
                scratchOff = prevOff;
            }
        }
        const ptr = raw.wasm_alloc(bytes.length);
        try {
            memU8().set(bytes, ptr);
            return fn(ptr, bytes.length);
        } finally {
            raw.wasm_dealloc(ptr, bytes.length);
        }
    }

    function withBytes<T>(bytes: Uint8Array, fn: (ptr: number, len: number) => T): T {
        if (!bytes || !bytes.length) return fn(0, 0);
        const len = bytes.length;
        if (scratchOff + len <= SCRATCH_CAP) {
            const start = scratchPtr + scratchOff;
            memU8().set(bytes, start);
            const prevOff = scratchOff;
            scratchOff += (len + 7) & ~7;
            try {
                return fn(start, len);
            } finally {
                scratchOff = prevOff;
            }
        }
        const ptr = raw.wasm_alloc(len);
        try {
            memU8().set(bytes, ptr);
            return fn(ptr, len);
        } finally {
            raw.wasm_dealloc(ptr, len);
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
        const view = memU8().subarray(ptr, ptr + len);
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
            if (!Array.isArray(list) || list.length <= 1) {
                return Array.isArray(list) ? list.slice() : [];
            }
            const seen = new Set<string>();
            const out: FoodItem[] = [];
            for (let i = 0; i < list.length; i++) {
                const f = list[i];
                const obj = f && typeof f === 'object' ? f : ({} as Partial<FoodItem>);
                const nameCompact =
                    typeof obj.name === 'string' ? obj.name.toLowerCase().replace(/[\s\u0085]+/g, '') : '';
                const cal = (obj as any).calories;
                const calStr =
                    (typeof cal === 'number' && Number.isFinite(cal)) || typeof cal === 'string'
                        ? String(cal)
                        : 'undefined';
                const k = `${nameCompact}|${calStr}`;
                if (!seen.has(k)) {
                    seen.add(k);
                    out.push(f);
                }
            }
            return out;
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

        // v3.56.0: Native Rust Barcode Vision, 61,898-Food Multi-Archive Engine, Liquid Glass Charts & Diary Batch Engine
        decodeBarcodeGrayscale(luma: Uint8Array, width: number, height: number): { text: string; format: string }[] {
            if (!luma || !luma.length || width < 2 || height < 2) return [];
            withBytes(luma, (p, l) => raw.wasm_decode_barcode_grayscale(p, l, width >>> 0, height >>> 0));
            return readResultJson<{ text: string; format: string }[]>() || [];
        },
        decodeBarcodeRgba(rgba: Uint8Array, width: number, height: number): { text: string; format: string }[] {
            if (!rgba || !rgba.length || width < 2 || height < 2) return [];
            withBytes(rgba, (p, l) => raw.wasm_decode_barcode_rgba(p, l, width >>> 0, height >>> 0));
            return readResultJson<{ text: string; format: string }[]>() || [];
        },
        loadUsdaArchiveBytes(bytes: Uint8Array): number {
            if (!bytes || !bytes.length) return -1;
            return withBytes(bytes, (p, l) => raw.wasm_load_usda_archive(p, l));
        },
        usdaArchiveCount(): number {
            return raw.wasm_usda_archive_count() >>> 0;
        },
        searchUsdaArchive(query: string, limit = 30, cuisineFilter = ''): FoodItem[] {
            const cap = Math.max(1, Math.min(200, Math.floor(Number(limit) || 30))) >>> 0;
            withTwoStrs(String(query ?? ''), String(cuisineFilter ?? ''), (p1, l1, p2, l2) =>
                raw.wasm_search_usda_archive(p1, l1, cap, p2, l2)
            );
            return readResultJson<FoodItem[]>() || [];
        },
        loadWorldArchiveBytes(bytes: Uint8Array): number {
            if (!bytes || !bytes.length) return -1;
            return withBytes(bytes, (p, l) => raw.wasm_load_world_archive(p, l));
        },
        worldArchiveCount(): number {
            return raw.wasm_world_archive_count() >>> 0;
        },
        searchWorldArchive(query: string, limit = 30, cuisineFilter = ''): FoodItem[] {
            const cap = Math.max(1, Math.min(200, Math.floor(Number(limit) || 30))) >>> 0;
            withTwoStrs(String(query ?? ''), String(cuisineFilter ?? ''), (p1, l1, p2, l2) =>
                raw.wasm_search_world_archive(p1, l1, cap, p2, l2)
            );
            return readResultJson<FoodItem[]>() || [];
        },
        loadGlobalBarcodesBytes(bytes: Uint8Array): number {
            if (!bytes || !bytes.length) return -1;
            return withBytes(bytes, (p, l) => raw.wasm_load_global_barcodes_archive(p, l));
        },
        beginArchiveLoad(kind: number, bytes: Uint8Array): number {
            if (!bytes || !bytes.length) return -1;
            return withBytes(bytes, (p, l) => raw.wasm_begin_archive_load(kind >>> 0, p, l));
        },
        stepArchiveLoad(kind: number, maxRows: number): number {
            const cap = Math.max(1, Math.min(50000, Math.floor(Number(maxRows) || 500))) >>> 0;
            return raw.wasm_step_archive_load(kind >>> 0, cap);
        },
        globalBarcodesCount(): number {
            return raw.wasm_global_barcodes_count() >>> 0;
        },
        lookupGlobalBarcode(candidates: readonly string[]): FoodItem | null {
            if (!Array.isArray(candidates) || !candidates.length) return null;
            const ok = withStr(JSON.stringify(candidates), (p, l) => raw.wasm_lookup_global_barcode(p, l));
            return ok === 1 ? readResultJson<FoodItem>() : null;
        },
        searchGlobalBarcodes(query: string, limit = 25, cuisineFilter = ''): FoodItem[] {
            const cap = Math.max(1, Math.min(200, Math.floor(Number(limit) || 25))) >>> 0;
            withTwoStrs(String(query ?? ''), String(cuisineFilter ?? ''), (p1, l1, p2, l2) =>
                raw.wasm_search_global_barcodes(p1, l1, cap, p2, l2)
            );
            return readResultJson<FoodItem[]>() || [];
        },
        browseGlobalBarcodes(cuisineFilter = '', limit = 60): FoodItem[] {
            const cap = Math.max(1, Math.min(200, Math.floor(Number(limit) || 60))) >>> 0;
            withStr(String(cuisineFilter ?? ''), (p, l) => raw.wasm_browse_global_barcodes(p, l, cap));
            return readResultJson<FoodItem[]>() || [];
        },
        nutStackedCaloriesSvg(cfg: Record<string, unknown>): string {
            withStr(JSON.stringify(cfg || {}), (p, l) => raw.wasm_nut_stacked_calories_svg(p, l));
            return readResultString();
        },
        nutSingleMetricBarSvg(cfg: Record<string, unknown>): string {
            withStr(JSON.stringify(cfg || {}), (p, l) => raw.wasm_nut_single_metric_bar_svg(p, l));
            return readResultString();
        },
        nutAdaptiveBurnSplineSvg(cfg: Record<string, unknown>): string {
            withStr(JSON.stringify(cfg || {}), (p, l) => raw.wasm_nut_adaptive_burn_spline_svg(p, l));
            return readResultString();
        },
        nutPairedBalanceSvg(cfg: Record<string, unknown>): string {
            withStr(JSON.stringify(cfg || {}), (p, l) => raw.wasm_nut_paired_balance_svg(p, l));
            return readResultString();
        },
        nutMacroDonutSvg(kcalP: number, kcalC: number, kcalF: number, avgDailyKcal: number): string {
            raw.wasm_nut_macro_donut_svg(Number(kcalP), Number(kcalC), Number(kcalF), Number(avgDailyKcal));
            return readResultString();
        },
        batchTodayRingAndVesselMetrics(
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
        ): TodayBatchMetrics {
            raw.wasm_batch_today_ring_and_vessel_metrics(
                Number(kcal),
                Number(kcalGoal),
                Number(protein),
                Number(proGoal),
                Number(carbs),
                Number(carbGoal),
                Number(fat),
                Number(fatGoal),
                Number(fiber),
                Number(fiberGoal)
            );
            return readResultJson<TodayBatchMetrics>();
        },
        computeCaffeineSummary(input: Record<string, unknown>): CaffeineSummaryOutput {
            withStr(JSON.stringify(input || {}), (p, l) => raw.wasm_compute_caffeine_summary(p, l));
            return readResultJson<CaffeineSummaryOutput>();
        },
        epley1rm(weight: number, reps: number): number {
            return raw.wasm_epley_1rm(Number(weight), Number(reps));
        },
        mountAppShell(): void {
            if (typeof mountAppShell === 'function') {
                mountAppShell();
            }
        }
    };
})();
