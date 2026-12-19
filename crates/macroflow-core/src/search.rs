use crate::json::Value;
use crate::staples::{all_staple_specs, CANONICAL_REGIONS};
use crate::types::SmartSearchQuery;
use std::cell::OnceCell;
use std::collections::HashSet;

#[inline]
fn str_char_len(s: &str) -> usize {
    if s.is_ascii() {
        s.len()
    } else {
        s.chars().count()
    }
}

#[inline]
pub(crate) fn has_at_least_two_chars(s: &str) -> bool {
    let mut it = s.chars();
    it.next().is_some() && it.next().is_some()
}

pub(crate) fn fold_diacritics(s: &str) -> String {
    if s.is_ascii() {
        return s.to_ascii_lowercase();
    }
    if s.bytes().all(|b| {
        (b < 0x80 && !b.is_ascii_uppercase())
            || (0x80..=0xBF).contains(&b)
            || b == 0xE0
            || (0xE4..=0xE9).contains(&b)
            || b == 0xEB
            || b == 0xEC
    }) {
        return s.to_string();
    }
    let mut out = String::with_capacity(s.len());
    for ch in s.chars() {
        // Handle Turkish capital dotted I before to_lowercase() (which otherwise emits 'i' + '\u{0307}')
        if ch == 'İ' {
            out.push('i');
            continue;
        }
        // Skip NFD combining diacritical marks (macOS/iOS keyboards & decomposed Unicode)
        if matches!(ch, '\u{0300}'..='\u{036F}' | '\u{1DC0}'..='\u{1DFF}') {
            continue;
        }
        for low in ch.to_lowercase() {
            if matches!(low, '\u{0300}'..='\u{036F}' | '\u{1DC0}'..='\u{1DFF}') {
                continue;
            }
            match low {
                'ß' => {
                    out.push_str("ss");
                    continue;
                }
                'æ' => {
                    out.push_str("ae");
                    continue;
                }
                'œ' => {
                    out.push_str("oe");
                    continue;
                }
                _ => {}
            }
            let mapped = match low {
                // a: Latin-1, Vietnamese (plain/ă/â + 5 tones), Polish ą, Indic/Japanese macron ā, Pinyin ǎ
                'à' | 'á' | 'â' | 'ã' | 'ä' | 'å' | 'ā' | 'ă' | 'ą' | 'ǎ'
                | 'ạ' | 'ả' | 'ấ' | 'ầ' | 'ẩ' | 'ẫ' | 'ậ'
                | 'ắ' | 'ằ' | 'ẳ' | 'ẵ' | 'ặ' => 'a',
                // c: Latin-1 ç, Polish ć, Czech/Slavic č, Latin Ext-A ĉ/ċ
                'ç' | 'ć' | 'č' | 'ĉ' | 'ċ' => 'c',
                // d: Vietnamese đ, Icelandic ð, Czech ď, IAST ḍ
                'đ' | 'ð' | 'ď' | 'ḍ' => 'd',
                // e: Latin-1, Vietnamese (plain/ê + 5 tones), Polish ę, Czech ě, macron ē, Latin Ext-A ĕ/ė
                'è' | 'é' | 'ê' | 'ë' | 'ē' | 'ę' | 'ě' | 'ĕ' | 'ė'
                | 'ẹ' | 'ẻ' | 'ẽ' | 'ế' | 'ề' | 'ể' | 'ễ' | 'ệ' => 'e',
                // g: Turkish ğ, Latin Ext-A ĝ/ġ/ģ
                'ğ' | 'ĝ' | 'ġ' | 'ģ' => 'g',
                // h: IAST ḥ, Latin Ext-A ĥ
                'ḥ' | 'ĥ' => 'h',
                // i: Latin-1, Vietnamese (ỉ, ĩ, ị), Turkish dotless ı, macron ī, Pinyin ǐ, Latin Ext-A ĭ/į
                'ì' | 'í' | 'î' | 'ï' | 'ī' | 'ĩ' | 'ı' | 'ỉ' | 'ị' | 'ǐ' | 'ĭ' | 'į' => 'i',
                // j: Latin Ext-A ĵ
                'ĵ' => 'j',
                // k: Latin Ext-A ķ, dot-below ḳ
                'ķ' | 'ḳ' => 'k',
                // l: Polish ł, Slovak ĺ/ľ, IAST ḷ/ḹ, Latin Ext-A ļ
                'ł' | 'ĺ' | 'ľ' | 'ḷ' | 'ḹ' | 'ļ' => 'l',
                // m: IAST ṁ/ṃ
                'ṁ' | 'ṃ' => 'm',
                // n: Spanish/IAST ñ, Polish ń, Czech ň, IAST ṇ/ṅ, Latin Ext-A ņ
                'ñ' | 'ń' | 'ň' | 'ṇ' | 'ṅ' | 'ņ' => 'n',
                // o: Latin-1, Vietnamese (plain/ô/ơ + 5 tones), macron ō, Hungarian ő, Pinyin ǒ, Latin Ext-A ŏ
                'ò' | 'ó' | 'ô' | 'õ' | 'ö' | 'ø' | 'ō' | 'ő' | 'ơ' | 'ǒ' | 'ŏ'
                | 'ọ' | 'ỏ' | 'ố' | 'ồ' | 'ổ' | 'ỗ' | 'ộ'
                | 'ớ' | 'ờ' | 'ở' | 'ỡ' | 'ợ' => 'o',
                // r: Czech ř, Slovak ŕ, IAST ṛ/ṝ, Latin Ext-A ŗ
                'ř' | 'ŕ' | 'ṛ' | 'ṝ' | 'ŗ' => 'r',
                // s: Turkish ş, Polish/IAST ś, Czech š, Romanian ș, IAST ṣ, Latin Ext-A ŝ
                'ś' | 'ş' | 'š' | 'ș' | 'ṣ' | 'ŝ' => 's',
                // t: Czech ť, Romanian ț/ţ, IAST ṭ
                'ť' | 'ţ' | 'ț' | 'ṭ' => 't',
                // u: Latin-1, Vietnamese (plain/ư + 5 tones), Czech ů, macron ū, Hungarian ű, Pinyin ǔ/ǖ/ǘ/ǚ/ǜ, Latin Ext-A ŭ/ų
                'ù' | 'ú' | 'û' | 'ü' | 'ū' | 'ů' | 'ű' | 'ũ' | 'ư'
                | 'ǔ' | 'ǖ' | 'ǘ' | 'ǚ' | 'ǜ' | 'ŭ' | 'ų'
                | 'ụ' | 'ủ' | 'ứ' | 'ừ' | 'ử' | 'ữ' | 'ự' => 'u',
                // w: Latin Ext-A ŵ
                'ŵ' => 'w',
                // y: Latin-1, Vietnamese (ỳ, ỷ, ỹ, ỵ), Latin Ext-A ŷ
                'ý' | 'ÿ' | 'ỳ' | 'ỷ' | 'ỹ' | 'ỵ' | 'ŷ' => 'y',
                // z: Polish ź/ż, Czech/Slavic ž
                'ź' | 'ż' | 'ž' => 'z',
                other => other,
            };
            out.push(mapped);
        }
    }
    out
}

#[inline(never)]
fn replace_phrase_ci(input: &str, lower: &str, phrase_lower: &str, replacement: &str) -> String {
    let mut out = String::with_capacity(input.len());
    let plen = phrase_lower.len();
    let is_word_char = |c: char| c.is_alphanumeric() || c == '_';
    let is_pc_rule = phrase_lower == "pc";

    let mut i = 0;
    while i < input.len() {
        let end = i + plen;
        if end <= lower.len()
            && lower.is_char_boundary(end)
            && &lower[i..end] == phrase_lower
        {
            let left_ok = input[..i]
                .chars()
                .next_back()
                .map_or(true, |c| !is_word_char(c));
            let right_ok = input[end..]
                .chars()
                .next()
                .map_or(true, |c| !is_word_char(c));
            let preceded_by_number = is_pc_rule
                && input[..i]
                    .trim_end()
                    .as_bytes()
                    .last()
                    .is_some_and(|b| b.is_ascii_digit());

            if left_ok && right_ok && !preceded_by_number {
                out.push_str(replacement);
                i = end;
                continue;
            }
        }
        let ch = input[i..].chars().next().unwrap();
        out.push(ch);
        i += ch.len_utf8();
    }
    out
}

const SMART_REPLACEMENTS: &[(&str, &str)] = &[
    ("popcoen", "popcorn"),
    ("popcron", "popcorn"),
    ("pop corn", "popcorn"),
    ("microwav", "microwave"),
    ("presidents choice", "President's Choice"),
    ("pc", "President's Choice"),
    ("no name", "No Name"),
    ("noname", "No Name"),
    ("greatvalue", "Great Value"),
    ("kirkland", "Kirkland Signature"),
    ("compliment", "Compliments"),
    ("yoghurt", "yogurt"),
    ("protien", "protein"),
    ("choclate", "chocolate"),
];

const REP_LEAD_MASK: u32 = (1 << (b'p' - b'a'))
    | (1 << (b'm' - b'a'))
    | (1 << (b'n' - b'a'))
    | (1 << (b'g' - b'a'))
    | (1 << (b'k' - b'a'))
    | (1 << (b'c' - b'a'))
    | (1 << (b'y' - b'a'));

#[inline(never)]
pub(crate) fn normalize_query_text(q_init: &str) -> (String, u32) {
    let mut alpha_mask = 0u32;
    let mut has_upper = false;
    let mut needs_ws = false;
    let mut prev_space = false;
    for &b in q_init.as_bytes() {
        if b.is_ascii_lowercase() {
            alpha_mask |= 1u32 << (b - b'a');
            prev_space = false;
        } else if b.is_ascii_uppercase() {
            alpha_mask |= 1u32 << (b - b'A');
            has_upper = true;
            prev_space = false;
        } else if b == b' ' {
            if prev_space {
                needs_ws = true;
            }
            prev_space = true;
        } else {
            if b < 0x20 || matches!(b, 0xC2 | 0xE1 | 0xE2 | 0xE3) {
                needs_ws = true;
            }
            prev_space = false;
        }
    }

    if (alpha_mask & REP_LEAD_MASK) == 0 {
        let normalized = if !needs_ws {
            q_init.to_string()
        } else {
            q_init.split_whitespace().collect::<Vec<_>>().join(" ")
        };
        return (normalized, alpha_mask);
    }

    let mut q = q_init.to_string();
    let mut lower_buf: Option<String> = has_upper.then(|| q.to_ascii_lowercase());
    for &(pat, rep) in SMART_REPLACEMENTS {
        let lead_bit = 1u32 << (pat.as_bytes()[0] - b'a');
        if (alpha_mask & lead_bit) == 0 {
            continue;
        }
        let lower_ref = lower_buf.as_deref().unwrap_or(q.as_str());
        if lower_ref.contains(pat) {
            let next = replace_phrase_ci(&q, lower_ref, pat, rep);
            if next != q {
                q = next;
                alpha_mask = u32::MAX;
                lower_buf = Some(q.to_ascii_lowercase());
            }
        }
    }

    let normalized = if !needs_ws && !q.contains("  ") {
        q
    } else {
        q.split_whitespace().collect::<Vec<_>>().join(" ")
    };
    (normalized, alpha_mask)
}

pub fn normalize_smart_search_query(raw_query: &str) -> SmartSearchQuery {
    let q_init = raw_query.trim();
    let original = q_init.to_string();
    let (normalized, alpha_mask) = normalize_query_text(q_init);

    let inferred_store = if alpha_mask == 0 {
        "all"
    } else {
        let ql = normalized.to_ascii_lowercase();
        if ql.contains("president") || ql.contains("loblaws") || ql.contains("superstore") {
            "loblaws"
        } else if ql.contains("no name") || ql.contains("nofrills") {
            "nofrills"
        } else if ql.contains("compliments") || ql.contains("sobeys") || ql.contains("freshco") {
            "sobeys"
        } else if ql.contains("great value") || ql.contains("walmart") {
            "walmart"
        } else if ql.contains("kirkland") || ql.contains("costco") {
            "costco"
        } else if ql.contains("selection") || ql.contains("metro") {
            "metro"
        } else {
            "all"
        }
    };

    SmartSearchQuery {
        original,
        normalized,
        inferred_store: inferred_store.to_string(),
    }
}

pub(crate) fn tokenize_words(s: &str) -> Vec<String> {
    s.split(|c: char| !c.is_alphanumeric())
        .filter(|w| !w.is_empty())
        .map(|w| w.to_string())
        .collect()
}

pub(crate) fn dedup_query_words(folded: &str) -> Vec<String> {
    let mut words: Vec<String> = Vec::new();
    let mut prev_c = '\0';
    let mut prev_sep = true;
    for w in folded
        .split(|c: char| {
            if c.is_ascii() {
                !c.is_ascii_alphanumeric()
            } else if c == prev_c {
                prev_sep
            } else {
                prev_c = c;
                prev_sep = !c.is_alphanumeric();
                prev_sep
            }
        })
        .filter(|w| !w.is_empty())
    {
        if has_at_least_two_chars(w) && !words.iter().any(|existing| existing == w) {
            words.push(w.to_string());
            if words.len() >= 24 {
                break;
            }
        }
    }
    words
}

pub fn dice_similarity(a: &str, b: &str) -> f64 {
    if a == b {
        return if a.is_empty() { 0.0 } else { 1.0 };
    }
    // Zero-alloc ASCII fast path (covers >99.9% of folded words)
    if a.is_ascii() && b.is_ascii() {
        let ab = a.as_bytes();
        let bb = b.as_bytes();
        if ab.len() < 2 || bb.len() < 2 {
            return 0.0;
        }
        let na = ab.len() - 1;
        let nb = bb.len() - 1;
        let mut inter = 0usize;
        if nb <= 64 {
            let mut used_mask: u64 = 0;
            for i in 0..na {
                let a0 = ab[i];
                let a1 = ab[i + 1];
                for j in 0..nb {
                    let bit = 1u64 << j;
                    if (used_mask & bit) == 0 && bb[j] == a0 && bb[j + 1] == a1 {
                        used_mask |= bit;
                        inter += 1;
                        break;
                    }
                }
            }
        } else {
            let mut used = vec![false; nb];
            for i in 0..na {
                let a0 = ab[i];
                let a1 = ab[i + 1];
                for j in 0..nb {
                    if !used[j] && bb[j] == a0 && bb[j + 1] == a1 {
                        used[j] = true;
                        inter += 1;
                        break;
                    }
                }
            }
        }
        return (2.0 * inter as f64) / ((na + nb) as f64);
    }

    // Unicode fallback (stack buffer when <= 64 bytes)
    let mut a_buf = ['\0'; 64];
    let mut b_buf = ['\0'; 64];
    if a.len() <= 64 && b.len() <= 64 {
        let mut alen = 0;
        for c in a.chars() {
            a_buf[alen] = c;
            alen += 1;
        }
        let mut blen = 0;
        for c in b.chars() {
            b_buf[blen] = c;
            blen += 1;
        }
        if alen < 2 || blen < 2 {
            return 0.0;
        }
        let na = alen - 1;
        let nb = blen - 1;
        let mut used_mask: u64 = 0;
        let mut inter = 0usize;
        for i in 0..na {
            let a0 = a_buf[i];
            let a1 = a_buf[i + 1];
            for j in 0..nb {
                let bit = 1u64 << j;
                if (used_mask & bit) == 0 && b_buf[j] == a0 && b_buf[j + 1] == a1 {
                    used_mask |= bit;
                    inter += 1;
                    break;
                }
            }
        }
        return (2.0 * inter as f64) / ((na + nb) as f64);
    }

    let ac: Vec<char> = a.chars().collect();
    let bc: Vec<char> = b.chars().collect();
    if ac.len() < 2 || bc.len() < 2 {
        return 0.0;
    }
    let na = ac.len() - 1;
    let nb = bc.len() - 1;
    let mut used = vec![false; nb];
    let mut inter = 0usize;
    for i in 0..na {
        for j in 0..nb {
            if !used[j] && bc[j] == ac[i] && bc[j + 1] == ac[i + 1] {
                used[j] = true;
                inter += 1;
                break;
            }
        }
    }
    (2.0 * inter as f64) / ((na + nb) as f64)
}

#[inline]
fn bounded_levenshtein_slices<T: PartialEq>(ac: &[T], bc: &[T], max_dist: usize) -> Option<usize> {
    let m = ac.len();
    let n = bc.len();
    if m.abs_diff(n) > max_dist {
        return None;
    }
    if m == 0 {
        return (n <= max_dist).then_some(n);
    }
    if n == 0 {
        return (m <= max_dist).then_some(m);
    }
    // Ultra-fast O(min(m, n)) exact path for max_dist == 1 (all 4..6 char queries)
    if max_dist == 1 {
        let min_len = m.min(n);
        let mut i = 0;
        while i < min_len && ac[i] == bc[i] {
            i += 1;
        }
        if i == min_len {
            return Some(m.abs_diff(n));
        }
        let ok = if m == n {
            ac[i + 1..] == bc[i + 1..]
        } else if m > n {
            ac[i + 1..] == bc[i..]
        } else {
            ac[i..] == bc[i + 1..]
        };
        return ok.then_some(1);
    }

    // Banded O(m * max_dist) DP: zero-alloc stack buffer when n < 64, heap slice when n >= 64
    let mut prev_stack = [0usize; 64];
    let mut curr_stack = [0usize; 64];
    let mut prev_heap = Vec::new();
    let mut curr_heap = Vec::new();
    let (mut prev, mut curr): (&mut [usize], &mut [usize]) = if n < 64 {
        (&mut prev_stack[..=n], &mut curr_stack[..=n])
    } else {
        prev_heap.resize(n + 1, 0);
        curr_heap.resize(n + 1, 0);
        (&mut prev_heap, &mut curr_heap)
    };
    for j in 0..=n {
        prev[j] = j;
    }
    let sentinel = max_dist + 1;
    for i in 1..=m {
        let lo = i.saturating_sub(max_dist).max(1);
        let hi = (i + max_dist).min(n);
        curr[lo - 1] = if lo == 1 { i } else { sentinel };
        if hi > (i - 1) + max_dist {
            prev[hi] = sentinel;
        }
        let mut row_min = curr[lo - 1];
        for j in lo..=hi {
            let cost = usize::from(ac[i - 1] != bc[j - 1]);
            let v = (prev[j] + 1).min(curr[j - 1] + 1).min(prev[j - 1] + cost);
            curr[j] = v;
            if v < row_min {
                row_min = v;
            }
        }
        if row_min > max_dist {
            return None;
        }
        std::mem::swap(&mut prev, &mut curr);
    }
    let dist = prev[n];
    (dist <= max_dist).then_some(dist)
}

pub fn bounded_levenshtein(a: &str, b: &str, max_dist: usize) -> Option<usize> {
    if a.is_ascii() && b.is_ascii() {
        return bounded_levenshtein_slices(a.as_bytes(), b.as_bytes(), max_dist);
    }
    if a.len() <= 64 && b.len() <= 64 {
        let mut a_buf = ['\0'; 64];
        let mut b_buf = ['\0'; 64];
        let mut alen = 0;
        for c in a.chars() {
            a_buf[alen] = c;
            alen += 1;
        }
        let mut blen = 0;
        for c in b.chars() {
            b_buf[blen] = c;
            blen += 1;
        }
        return bounded_levenshtein_slices(&a_buf[..alen], &b_buf[..blen], max_dist);
    }
    let ac: Vec<char> = a.chars().collect();
    let bc: Vec<char> = b.chars().collect();
    bounded_levenshtein_slices(&ac, &bc, max_dist)
}

const NON_ASCII_BIT: u32 = 1 << 27;
const LETTER_S_BIT: u32 = 1 << (b's' - b'a');

#[inline]
fn byte_ascii_bit(b: u8) -> u32 {
    if b.is_ascii_lowercase() {
        1u32 << (b - b'a')
    } else if b.is_ascii_digit() {
        1u32 << 26
    } else {
        NON_ASCII_BIT
    }
}

#[inline]
fn first_char_bit(s: &str) -> u32 {
    match s.as_bytes().first() {
        Some(&b) => byte_ascii_bit(b),
        None => 0,
    }
}

#[inline]
fn word_ascii_mask(s: &str) -> u32 {
    let mut mask = 0u32;
    for b in s.bytes() {
        if b.is_ascii_lowercase() {
            mask |= 1u32 << (b - b'a');
        } else if b.is_ascii_digit() {
            mask |= 1u32 << 26;
        } else {
            return NON_ASCII_BIT;
        }
    }
    mask
}

#[inline]
fn alnum_ascii_mask(s: &str) -> u32 {
    let mut mask = 0u32;
    for b in s.bytes() {
        if b.is_ascii_lowercase() {
            mask |= 1u32 << (b - b'a');
        } else if b.is_ascii_digit() {
            mask |= 1u32 << 26;
        } else if b >= 0x80 {
            return NON_ASCII_BIT;
        }
    }
    mask
}

#[inline]
fn word_bigram_mask(s: &str) -> u64 {
    let bytes = s.as_bytes();
    if bytes.len() < 2 {
        return 0;
    }
    let mut mask = 0u64;
    let mut i = 0;
    while i + 1 < bytes.len() {
        let a = bytes[i];
        let b = bytes[i + 1];
        if a >= 0x80 || b >= 0x80 {
            return 0;
        }
        let h = ((a as u32).wrapping_mul(31).wrapping_add(b as u32)) & 63;
        mask |= 1u64 << h;
        i += 1;
    }
    mask
}

#[inline]
fn word_len_bit(len: usize) -> u32 {
    1u32 << len.min(31)
}

#[inline]
fn word_len_range_mask(lo: usize, hi: usize) -> u32 {
    let a = lo.min(31);
    let b = hi.min(31);
    if a > b {
        return 0;
    }
    let width = b - a + 1;
    if width >= 32 {
        u32::MAX
    } else {
        (((1u64 << width) - 1) << a) as u32
    }
}

#[derive(Clone, Copy)]
pub(crate) struct WordMeta {
    mask: u32,
    bigram_mask: u64,
    char_len: u16,
    first_byte: u8, // ASCII byte (< 0x80), or 0xFF if non-ASCII
    is_stop: bool,
    in_base: bool,
}

impl WordMeta {
    fn from_word(w: &str, in_base: bool) -> Self {
        let first_byte = match w.as_bytes().first() {
            Some(&b) if b < 0x80 => b,
            _ => 0xFF,
        };
        let mask = word_ascii_mask(w);
        let bigram_mask = if (mask & NON_ASCII_BIT) == 0 {
            word_bigram_mask(w)
        } else {
            0
        };
        Self {
            mask,
            bigram_mask,
            char_len: str_char_len(w).min(u16::MAX as usize) as u16,
            first_byte,
            is_stop: is_fuzzy_stop_word(w),
            in_base,
        }
    }
}

const SIMP_PLAIN_WHOLE: u8 = 1 << 0;
const SIMP_COMPOSITE: u8 = 1 << 1;
const SIMP_GLOBAL_STAPLE: u8 = 1 << 2;
const SIMP_DRY_OR_RAW_COOKABLE: u8 = 1 << 3;
const SIMP_COOKED_OR_PLAIN: u8 = 1 << 4;
const SIMP_BASE_PLAIN: u8 = 1 << 5;

#[inline]
fn is_basic_cut_word(w: &str) -> bool {
    matches!(
        w,
        "breast"
            | "thigh"
            | "wing"
            | "wings"
            | "drumstick"
            | "fillet"
            | "fillets"
            | "steak"
            | "tenderloin"
            | "loin"
            | "chop"
            | "chops"
            | "rib"
            | "ribs"
            | "shank"
            | "shoulder"
            | "belly"
            | "mince"
            | "whites"
            | "white"
            | "yolk"
            | "yolks"
            | "stalks"
            | "florets"
            | "leaves"
            | "arils"
            | "halves"
    )
}

#[inline]
fn is_raw_or_dry_query_word(w: &str) -> bool {
    matches!(w, "raw" | "dry" | "uncooked" | "unprepared" | "powder" | "flour")
}

#[inline]
fn strip_prep_clause(seg: &str) -> &str {
    let mut best_end = seg.len();
    for marker in [
        " with ", " in ", " on ", " without ", " over ", " under ", " de ", " a la ", " al ",
        " au ",
    ] {
        if let Some(pos) = seg.find(marker) {
            if pos < best_end {
                best_end = pos;
            }
        }
    }
    seg[..best_end].trim()
}

#[inline]
fn is_singular_plural_pair(a: &str, b: &str) -> bool {
    a.len() >= 3
        && b.len() >= 3
        && (b.strip_suffix('s') == Some(a) || a.strip_suffix('s') == Some(b))
}

fn push_unique(vec: &mut Vec<String>, s: String) {
    if !s.is_empty() && !vec.iter().any(|existing| existing == &s) {
        vec.push(s);
    }
}

pub(crate) struct CandidateFields {
    pub(crate) name_folded: String,
    pub(crate) base_name_folded: String,
    base_word_count: u8,
    primary_segments: Vec<String>,
    secondary_segments: Vec<String>,
    head_nouns: Vec<String>,
    cut_lead_word: Option<String>,
    simplicity_flags: u8,
    name_str_bigram_mask: u64,
    pub(crate) name_words: Vec<String>,
    name_word_meta: Vec<WordMeta>,
    name_first_mask: u32,
    name_all_mask: u32,
    name_bigram_mask: u64,
    name_len_mask: u32,
    pub(crate) aliases_folded: Vec<String>,
    max_alias_byte_len: usize,
    alias_str_mask: u32,
    alias_str_bigram_mask: u64,
    pub(crate) alias_words: Vec<String>,
    alias_word_meta: Vec<WordMeta>,
    alias_first_mask: u32,
    alias_all_mask: u32,
    alias_bigram_mask: u64,
    alias_len_mask: u32,
    pub(crate) meta_words: Vec<String>,
    meta_first_mask: u32,
    meta_all_mask: u32,
    meta_bigram_mask: u64,
    pub(crate) cuisine_folded: String,
    pub(crate) region_folded: String,
    pub(crate) name_char_len: usize,
}

impl CandidateFields {
    pub(crate) fn from_value(food: &Value) -> Self {
        let name = food.get("name").and_then(|v| v.as_str()).unwrap_or("");
        let brand = food.get("brand").and_then(|v| v.as_str()).unwrap_or("");
        let store = food.get("store").and_then(|v| v.as_str()).unwrap_or("");
        let food_type = food.get("type").and_then(|v| v.as_str()).unwrap_or("");
        let cuisine = food.get("cuisine").and_then(|v| v.as_str()).unwrap_or("");
        let region = food.get("region").and_then(|v| v.as_str()).unwrap_or("");

        let name_trimmed = name.trim();
        let name_folded = fold_diacritics(name_trimmed);
        let base_raw = name_trimmed.split('(').next().unwrap_or("").trim();
        let base_name_folded = {
            let b = fold_diacritics(base_raw);
            if b.is_empty() {
                name_folded.clone()
            } else {
                b
            }
        };

        let mut base_words = Vec::new();
        for w in tokenize_words(&base_name_folded) {
            push_unique(&mut base_words, w);
        }

        let is_plain_whole = matches!(
            food_type,
            "Grain"
                | "Dairy/Eggs"
                | "Meat"
                | "Seafood"
                | "Fruit"
                | "Vegetable"
                | "Legume"
                | "Nuts/Seeds"
                | "Fats/Oils"
                | "Beverage"
        );
        let is_composite = matches!(food_type, "Mixed Dish" | "Sweet" | "Snack");

        let mut name_words = Vec::new();
        for w in tokenize_words(&name_folded) {
            push_unique(&mut name_words, w);
        }
        let mut name_word_meta = Vec::with_capacity(name_words.len());
        let mut name_first_mask = 0u32;
        let mut name_all_mask = alnum_ascii_mask(&name_folded);
        let name_str_bigram_mask = if (name_all_mask & NON_ASCII_BIT) == 0 {
            word_bigram_mask(&name_folded)
        } else {
            0
        };
        let mut name_bigram_mask = 0u64;
        let mut name_len_mask = 0u32;
        for w in &name_words {
            let in_base = base_words.iter().any(|bw| bw == w);
            let wm = WordMeta::from_word(w, in_base);
            name_first_mask |= first_char_bit(w);
            name_all_mask |= wm.mask;
            name_bigram_mask |= wm.bigram_mask;
            name_len_mask |= word_len_bit(wm.char_len as usize);
            name_word_meta.push(wm);
        }

        let mut aliases_folded = Vec::new();
        let mut alias_words = Vec::new();
        // Exclude alias words already present in name_words: name_words always scores strictly
        // higher than alias_words across exact, prefix, Levenshtein, and Dice, avoiding redundant scans.
        match food.get("aliases") {
            Some(Value::Array(arr)) => {
                for item in arr {
                    if let Some(raw) = item.as_str() {
                        let folded = fold_diacritics(raw.trim());
                        if !folded.is_empty() {
                            for w in tokenize_words(&folded) {
                                if !name_words.iter().any(|nw| nw == &w) {
                                    push_unique(&mut alias_words, w);
                                }
                            }
                            push_unique(&mut aliases_folded, folded);
                        }
                    }
                }
            }
            Some(Value::String(raw_csv)) => {
                for part in raw_csv.split(',') {
                    let folded = fold_diacritics(part.trim());
                    if !folded.is_empty() {
                        for w in tokenize_words(&folded) {
                            if !name_words.iter().any(|nw| nw == &w) {
                                push_unique(&mut alias_words, w);
                            }
                        }
                        push_unique(&mut aliases_folded, folded);
                    }
                }
            }
            _ => {}
        }

        let mut primary_segments = Vec::new();
        let mut secondary_segments = Vec::new();
        let mut head_nouns = Vec::new();
        let mut cut_lead_word: Option<String> = None;
        let mut base_word_count: u8 = 0;

        let raw_segs: Vec<&str> = base_name_folded
            .split('/')
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .collect();
        // Detect shared-head-noun modifier slashes ("A / B C" -> "A C" & "B C"), e.g.
        // "Chicken / Beef Burrito", "Onion / Vegetable Pakora", "Cherry / Grape Tomatoes",
        // while preserving true synonym slashes like "Chole / Chana Masala" and "Khichdi / Moong Dal Khichuri".
        let mut shared_head_for_seg0: Option<String> = None;
        if raw_segs.len() >= 2 {
            let seg0_pre = raw_segs[0].split(',').next().unwrap_or("").trim();
            let seg0_words = tokenize_words(strip_prep_clause(if seg0_pre.is_empty() {
                raw_segs[0]
            } else {
                seg0_pre
            }));
            let seg1_pre = raw_segs[1].split(',').next().unwrap_or("").trim();
            let seg1_words = tokenize_words(strip_prep_clause(if seg1_pre.is_empty() {
                raw_segs[1]
            } else {
                seg1_pre
            }));
            if seg0_words.len() == 1 && seg1_words.len() >= 2 {
                let s0 = &seg0_words[0];
                if let Some(head1) = seg1_words
                    .iter()
                    .rev()
                    .find(|w| !w.bytes().all(|b| b.is_ascii_digit()))
                {
                    let exact_s0_alias = aliases_folded.iter().any(|a| a == s0);
                    if !exact_s0_alias {
                        let s0_space = format!("{} ", s0);
                        let starts_alias_as_mod =
                            aliases_folded.iter().any(|a| a.starts_with(&s0_space));
                        let head1_is_exact_alias = aliases_folded.iter().any(|a| a == head1);
                        let any_alias_has_s0_word = aliases_folded
                            .iter()
                            .any(|a| tokenize_words(a).iter().any(|w| w == s0));
                        if starts_alias_as_mod || (head1_is_exact_alias && !any_alias_has_s0_word) {
                            shared_head_for_seg0 = Some(head1.clone());
                        }
                    }
                }
            }
        }

        for (seg_idx, &seg) in raw_segs.iter().enumerate() {
            if seg_idx == 0 {
                if let Some(ref shared_head) = shared_head_for_seg0 {
                    push_unique(&mut primary_segments, format!("{} {}", seg, shared_head));
                    base_word_count = 2;
                    continue;
                }
            }
            let target_segs = if seg_idx == 0 {
                &mut primary_segments
            } else {
                &mut secondary_segments
            };
            push_unique(target_segs, seg.to_string());
            let pre_comma = seg.split(',').next().unwrap_or("").trim();
            if !pre_comma.is_empty() && pre_comma != seg {
                push_unique(target_segs, pre_comma.to_string());
            }
            let core = strip_prep_clause(if pre_comma.is_empty() { seg } else { pre_comma });
            let core_words = tokenize_words(core);
            if seg_idx == 0 {
                base_word_count = core_words.len().min(u8::MAX as usize) as u8;
            }
            if let Some(last_alpha) = core_words
                .iter()
                .rev()
                .find(|w| !w.bytes().all(|b| b.is_ascii_digit()))
            {
                push_unique(&mut head_nouns, last_alpha.clone());
            }
            if seg_idx == 0
                && is_plain_whole
                && core_words.len() >= 2
                && is_basic_cut_word(&core_words[1])
            {
                cut_lead_word = Some(core_words[0].clone());
            }
        }
        if base_word_count == 0 {
            base_word_count = base_words.len().min(u8::MAX as usize) as u8;
        }

        let cuisine_folded = fold_diacritics(cuisine.trim());
        let region_folded = fold_diacritics(region.trim());

        let mut simplicity_flags: u8 = 0;
        if is_plain_whole {
            simplicity_flags |= SIMP_PLAIN_WHOLE;
        }
        if is_composite {
            simplicity_flags |= SIMP_COMPOSITE;
        }
        if region_folded == "global staple" {
            simplicity_flags |= SIMP_GLOBAL_STAPLE;
        }
        let has_cooked_word = name_words.iter().any(|w| {
            matches!(
                w.as_str(),
                "cooked"
                    | "boiled"
                    | "steamed"
                    | "grilled"
                    | "baked"
                    | "roasted"
                    | "fried"
                    | "scrambled"
                    | "brewed"
            )
        });
        let has_raw_dry_word = name_words
            .iter()
            .any(|w| matches!(w.as_str(), "raw" | "dry" | "uncooked"));
        if has_cooked_word {
            simplicity_flags |= SIMP_COOKED_OR_PLAIN;
        }
        if base_words
            .iter()
            .any(|w| matches!(w.as_str(), "plain" | "white" | "whole"))
        {
            simplicity_flags |= SIMP_BASE_PLAIN;
        }
        if has_raw_dry_word
            && !has_cooked_word
            && matches!(food_type, "Grain" | "Meat" | "Seafood" | "Legume" | "Dairy/Eggs")
        {
            simplicity_flags |= SIMP_DRY_OR_RAW_COOKABLE;
        }
        let mut alias_word_meta = Vec::with_capacity(alias_words.len());
        let mut alias_first_mask = 0u32;
        let mut alias_all_mask = 0u32;
        let mut alias_bigram_mask = 0u64;
        let mut alias_len_mask = 0u32;
        for w in &alias_words {
            let wm = WordMeta::from_word(w, false);
            alias_first_mask |= first_char_bit(w);
            alias_all_mask |= wm.mask;
            alias_bigram_mask |= wm.bigram_mask;
            alias_len_mask |= word_len_bit(wm.char_len as usize);
            alias_word_meta.push(wm);
        }
        let mut alias_str_mask = 0u32;
        let mut alias_str_bigram_mask = 0u64;
        for a in &aliases_folded {
            let am = alnum_ascii_mask(a);
            alias_str_mask |= am;
            if (am & NON_ASCII_BIT) == 0 {
                alias_str_bigram_mask |= word_bigram_mask(a);
            }
        }

        let mut meta_words = Vec::new();
        let mut meta_first_mask = 0u32;
        let mut meta_all_mask = 0u32;
        let mut meta_bigram_mask = 0u64;
        for src in [brand, store, food_type, cuisine, region] {
            if !src.trim().is_empty() {
                let folded = fold_diacritics(src.trim());
                for w in tokenize_words(&folded) {
                    meta_first_mask |= first_char_bit(&w);
                    let wm = word_ascii_mask(&w);
                    meta_all_mask |= wm;
                    if (wm & NON_ASCII_BIT) == 0 {
                        meta_bigram_mask |= word_bigram_mask(&w);
                    }
                    push_unique(&mut meta_words, w);
                }
            }
        }

        let max_alias_byte_len = aliases_folded.iter().map(String::len).max().unwrap_or(0);
        let name_char_len = str_char_len(name);

        Self {
            name_folded,
            base_name_folded,
            base_word_count,
            primary_segments,
            secondary_segments,
            head_nouns,
            cut_lead_word,
            simplicity_flags,
            name_str_bigram_mask,
            name_words,
            name_word_meta,
            name_first_mask,
            name_all_mask,
            name_bigram_mask,
            name_len_mask,
            aliases_folded,
            max_alias_byte_len,
            alias_str_mask,
            alias_str_bigram_mask,
            alias_words,
            alias_word_meta,
            alias_first_mask,
            alias_all_mask,
            alias_bigram_mask,
            alias_len_mask,
            meta_words,
            meta_first_mask,
            meta_all_mask,
            meta_bigram_mask,
            cuisine_folded,
            region_folded,
            name_char_len,
        }
    }
}

#[inline]
fn is_fuzzy_stop_word(w: &str) -> bool {
    matches!(
        w,
        "and" | "with" | "for" | "the" | "per" | "raw" | "from" | "into" | "style" | "low" | "non"
    )
}

#[inline]
fn starts_at_word_boundary(haystack: &str, needle: &str) -> bool {
    match haystack.strip_prefix(needle) {
        Some(rest) => match rest.chars().next() {
            None => true,
            Some(c) => !c.is_alphanumeric(),
        },
        None => false,
    }
}

pub(crate) struct PreparedWord<'a> {
    text: &'a str,
    char_len: usize,
    first_bit: u32,
    mask: u32,
    bigram_mask: u64,
    prefix_len_mask: u32,
    edit_len_mask: u32,
    dice_len_mask: u32,
    unique_bigrams: bool,
    dice_min_shared: u32,
    pure_ascii: bool,
    first_byte: u8,
    first_char: Option<char>,
    is_stop: bool,
}

pub(crate) struct PreparedQuery<'a> {
    q_folded: &'a str,
    q_folded_len: usize,
    q_folded_has_space: bool,
    q_folded_first_bit: u32,
    q_folded_alnum_mask: u32,
    q_folded_bigram_mask: u64,
    q_folded_alnum_ascii: bool,
    q_folded_first_byte: Option<u8>,
    q_folded_first_char: Option<char>,
    words: Vec<PreparedWord<'a>>,
    has_long_qword: bool,
    has_raw_or_dry: bool,
    has_plain: bool,
}

impl<'a> PreparedQuery<'a> {
    pub(crate) fn new(q_folded: &'a str, q_words: &'a [String]) -> Self {
        let q_folded_has_space = q_folded.as_bytes().contains(&b' ');
        let q_folded_alnum_mask = alnum_ascii_mask(q_folded);
        let q_folded_alnum_ascii = (q_folded_alnum_mask & NON_ASCII_BIT) == 0;
        let q_folded_bigram_mask = if q_folded_alnum_ascii {
            word_bigram_mask(q_folded)
        } else {
            0
        };
        let q_folded_len = if q_folded_alnum_ascii {
            q_folded.len()
        } else if q_folded.len() > 512 {
            129
        } else {
            q_folded.chars().count()
        };
        let q_folded_first_byte = q_folded.as_bytes().first().copied();
        let q_folded_first_bit = q_folded_first_byte.map_or(0, byte_ascii_bit);
        let q_folded_first_char = q_folded.chars().next();

        let mut words = Vec::with_capacity(q_words.len());
        let mut has_long_qword = false;
        let mut has_raw_or_dry = false;
        let mut has_plain = false;
        for qw in q_words {
            let text = qw.as_str();
            if is_raw_or_dry_query_word(text) {
                has_raw_or_dry = true;
            }
            if text == "plain" {
                has_plain = true;
            }
            let mask = word_ascii_mask(text);
            let pure_ascii = (mask & NON_ASCII_BIT) == 0;
            let char_len = if pure_ascii {
                text.len()
            } else {
                text.as_bytes().iter().filter(|&&b| (b & 0xC0) != 0x80).count()
            };
            if char_len == 0 {
                continue;
            }
            if char_len >= 3 {
                has_long_qword = true;
            }
            let first_byte = match text.as_bytes().first() {
                Some(&b) if b < 0x80 => b,
                _ => 0xFF,
            };
            let first_bit = first_char_bit(text);
            let first_char = if first_byte < 0x80 {
                None
            } else {
                text.chars().next()
            };
            let bigram_mask = if pure_ascii { word_bigram_mask(text) } else { 0 };
            let prefix_len_mask = word_len_range_mask(char_len.min(31), 31);
            let max_ed = if char_len >= 7 { 2 } else { 1 };
            let edit_len_mask = word_len_range_mask(
                char_len.saturating_sub(max_ed + 1).max(3).min(31),
                (char_len + max_ed + 1).min(31),
            );
            let dice_min_len = ((2 * char_len + 2) / 3).max(4);
            let dice_max_len = (3 * char_len) / 2;
            let dice_len_mask = if char_len >= 4 {
                word_len_range_mask(dice_min_len.min(31), dice_max_len.min(31))
            } else {
                0
            };
            let unique_bigrams = pure_ascii
                && char_len >= 2
                && (bigram_mask.count_ones() as usize) == (char_len - 1);
            let dice_min_shared = if unique_bigrams && char_len >= 4 {
                let na = char_len - 1;
                let min_nb = dice_min_len - 1;
                ((619 * (na + min_nb)) / 2000) as u32
            } else {
                0
            };
            words.push(PreparedWord {
                text,
                char_len,
                first_bit,
                mask,
                bigram_mask,
                prefix_len_mask,
                edit_len_mask,
                dice_len_mask,
                unique_bigrams,
                dice_min_shared,
                pure_ascii,
                first_byte,
                first_char,
                is_stop: is_fuzzy_stop_word(text),
            });
        }

        Self {
            q_folded,
            q_folded_len,
            q_folded_has_space,
            q_folded_first_bit,
            q_folded_alnum_mask,
            q_folded_bigram_mask,
            q_folded_alnum_ascii,
            q_folded_first_byte,
            q_folded_first_char,
            words,
            has_long_qword,
            has_raw_or_dry,
            has_plain,
        }
    }
}

pub(crate) fn score_candidate_prepared(pq: &PreparedQuery<'_>, cand: &CandidateFields) -> i32 {
    let q_folded = pq.q_folded;
    if q_folded.is_empty() || cand.name_folded.is_empty() {
        return 0;
    }

    let q_folded_len = pq.q_folded_len;
    let q_folded_has_space = pq.q_folded_has_space;
    let q_folded_first_bit = pq.q_folded_first_bit;
    let q_folded_alnum_mask = pq.q_folded_alnum_mask;
    let q_folded_bigram_mask = pq.q_folded_bigram_mask;
    let q_folded_alnum_ascii = pq.q_folded_alnum_ascii;
    let cand_name_alnum_ascii = (cand.name_all_mask & NON_ASCII_BIT) == 0;
    let cand_alias_alnum_ascii = (cand.alias_all_mask & NON_ASCII_BIT) == 0;
    let cand_meta_alnum_ascii = (cand.meta_all_mask & NON_ASCII_BIT) == 0;

    let mut score: i32 = 0;
    let mut whole_query_hit = false;
    let mut has_exact_dish_match = false;

    // 1. Whole-query boosts: primary base-name & head-noun aware
    let mut name_whole = 0i32;
    let name_first_matches_q =
        pq.q_folded_first_byte == cand.name_folded.as_bytes().first().copied();
    let cand_can_contain_q = q_folded.len() <= cand.name_folded.len()
        && (!q_folded_alnum_ascii
            || !cand_name_alnum_ascii
            || ((q_folded_alnum_mask & !cand.name_all_mask) == 0
                && (q_folded_bigram_mask & !cand.name_str_bigram_mask) == 0));

    if cand_can_contain_q {
        if name_first_matches_q && cand.name_folded == q_folded {
            name_whole = 200;
            has_exact_dish_match = true;
        } else if cand.primary_segments.iter().any(|seg| seg == q_folded) {
            name_whole = if q_folded_has_space { 175 } else { 160 };
            has_exact_dish_match = true;
        } else if cand.secondary_segments.iter().any(|seg| seg == q_folded) {
            name_whole = if q_folded_has_space { 150 } else { 125 };
            has_exact_dish_match = true;
        } else if !q_folded_has_space {
            let head_exact = cand.head_nouns.iter().any(|h| h == q_folded);
            let cut_lead = cand.cut_lead_word.as_deref() == Some(q_folded);
            if head_exact || cut_lead {
                name_whole = 115;
            } else if name_first_matches_q && starts_at_word_boundary(&cand.base_name_folded, q_folded)
            {
                name_whole = 80;
            } else {
                let mut base_exact = false;
                let mut base_prefix = false;
                let mut paren_exact = false;
                let mut paren_prefix = false;
                if (cand.name_first_mask & q_folded_first_bit) != 0
                    && (!q_folded_alnum_ascii
                        || !cand_name_alnum_ascii
                        || (q_folded_bigram_mask & !cand.name_bigram_mask) == 0)
                {
                    for (w, wm) in cand.name_words.iter().zip(cand.name_word_meta.iter()) {
                        if w == q_folded {
                            if wm.in_base {
                                base_exact = true;
                                break;
                            } else {
                                paren_exact = true;
                            }
                        } else if w.starts_with(q_folded) {
                            if wm.in_base {
                                base_prefix = true;
                            } else {
                                paren_prefix = true;
                            }
                        }
                    }
                }
                if base_exact {
                    name_whole = 65;
                } else if name_first_matches_q && cand.base_name_folded.starts_with(q_folded) {
                    name_whole = 58;
                } else if base_prefix {
                    name_whole = 48;
                } else if paren_exact {
                    name_whole = 36;
                } else if name_first_matches_q && cand.name_folded.starts_with(q_folded) {
                    name_whole = 42;
                } else if paren_prefix {
                    name_whole = 34;
                } else if q_folded_len >= 4
                    && cand.name_folded.contains(q_folded)
                    && (q_folded_len >= 6
                        || cand.name_words.iter().any(|w| w.ends_with(q_folded)))
                {
                    name_whole = 28;
                }
            }
        } else {
            // Multi-word phrase query
            if cand.base_name_folded == q_folded {
                name_whole = 175;
                has_exact_dish_match = true;
            } else if name_first_matches_q && starts_at_word_boundary(&cand.base_name_folded, q_folded)
            {
                name_whole = 110;
            } else if cand.base_name_folded.contains(q_folded) {
                name_whole = 85;
            } else if name_first_matches_q && starts_at_word_boundary(&cand.name_folded, q_folded) {
                name_whole = 80;
            } else if name_first_matches_q && cand.name_folded.starts_with(q_folded) {
                name_whole = 60;
            } else if cand.name_folded.contains(q_folded) {
                name_whole = 38;
            }
        }
    }
    if !q_folded_has_space
        && q_folded_len >= 3
        && name_whole < 120
        && (cand.name_first_mask & q_folded_first_bit) != 0
        && (cand.name_len_mask & (word_len_bit(q_folded_len - 1) | word_len_bit(q_folded_len + 1))) != 0
    {
        // Singular/plural single-word query matching exact segment, head noun, or cut lead
        // (e.g., "eggs" -> "Whole Large Egg", "crumpets" -> "Crumpet", "oat" -> "Rolled Oats")
        if cand
            .primary_segments
            .iter()
            .any(|seg| is_singular_plural_pair(seg, q_folded))
        {
            name_whole = 148;
            has_exact_dish_match = true;
        } else if cand
            .secondary_segments
            .iter()
            .any(|seg| is_singular_plural_pair(seg, q_folded))
        {
            name_whole = 120;
            has_exact_dish_match = true;
        } else if name_whole < 102
            && (cand
                .head_nouns
                .iter()
                .any(|h| is_singular_plural_pair(h, q_folded))
                || cand
                    .cut_lead_word
                    .as_deref()
                    .is_some_and(|w| is_singular_plural_pair(w, q_folded)))
        {
            name_whole = 102;
        }
    }

    let mut alias_whole = 0i32;
    let mut exact_alias_hit = false;
    if !cand.aliases_folded.is_empty()
        && q_folded.len() <= cand.max_alias_byte_len
        && (!q_folded_alnum_ascii
            || (cand.alias_str_mask & NON_ASCII_BIT) != 0
            || ((q_folded_alnum_mask & !cand.alias_str_mask) == 0
                && (q_folded_bigram_mask & !cand.alias_str_bigram_mask) == 0))
    {
        let mut exact_a = false;
        let mut wb_prefix_a = false;
        let mut mid_prefix_a = false;
        let mut contains_a = false;
        for a in &cand.aliases_folded {
            if q_folded.len() > a.len() {
                continue;
            }
            if a == q_folded {
                exact_a = true;
                break;
            }
            if !wb_prefix_a && starts_at_word_boundary(a, q_folded) {
                wb_prefix_a = true;
            } else if !mid_prefix_a && a.starts_with(q_folded) {
                mid_prefix_a = true;
            } else if q_folded_has_space && !contains_a && a.contains(q_folded) {
                contains_a = true;
            }
        }
        if exact_a {
            alias_whole = 135;
            exact_alias_hit = true;
            has_exact_dish_match = true;
        } else if wb_prefix_a {
            alias_whole = if q_folded_has_space { 75 } else { 42 };
        } else if mid_prefix_a {
            alias_whole = if q_folded_has_space { 45 } else { 34 };
        } else if contains_a {
            alias_whole = 32;
        }
    }

    let mut best_whole = name_whole.max(alias_whole);
    if exact_alias_hit && name_whole >= 160 {
        best_whole += 18;
    }
    if best_whole > 0 {
        score += best_whole;
        whole_query_hit = true;
    }

    // 2. Per-word scoring cascade (primary base words > parenthetical displayed words > hidden alias words)
    let mut matched_words = 0usize;
    let mut matched_long_words = 0usize;
    let mut matched_name_or_alias = whole_query_hit;

    for pw in &pq.words {
        let qw = pw.text;
        let qlen = pw.char_len;
        let qw_first_bit = pw.first_bit;
        let qw_mask = pw.mask;
        let qw_bigram_mask = pw.bigram_mask;
        let qw_edit_len_mask = pw.edit_len_mask;
        let qw_pure_ascii = pw.pure_ascii;
        let qw_first_byte = pw.first_byte;

        let mut word_score = 0i32;
        let mut paren_exact = false;
        let mut base_prefix = false;
        let mut paren_prefix = false;
        let mut alias_prefix = false;

        if (cand.name_first_mask & qw_first_bit) != 0
            && (cand.name_len_mask & pw.prefix_len_mask) != 0
            && (!qw_pure_ascii
                || !cand_name_alnum_ascii
                || ((qw_mask & !cand.name_all_mask) == 0
                    && (qw_bigram_mask & !cand.name_bigram_mask) == 0))
        {
            for (nw, wm) in cand.name_words.iter().zip(cand.name_word_meta.iter()) {
                if qw_first_byte < 0x80 && wm.first_byte != qw_first_byte {
                    continue;
                }
                let nlen = wm.char_len as usize;
                if nlen < qlen {
                    continue;
                }
                if nlen == qlen {
                    if nw == qw {
                        if wm.in_base {
                            word_score = 55;
                            break;
                        } else {
                            paren_exact = true;
                        }
                    }
                } else if nw.starts_with(qw) {
                    if wm.in_base {
                        base_prefix = true;
                    } else {
                        paren_prefix = true;
                    }
                }
            }
        }
        if word_score == 0 && !paren_exact && !base_prefix
            && (cand.alias_first_mask & qw_first_bit) != 0
            && (cand.alias_len_mask & pw.prefix_len_mask) != 0
            && (!qw_pure_ascii
                || !cand_alias_alnum_ascii
                || ((qw_mask & !cand.alias_all_mask) == 0
                    && (qw_bigram_mask & !cand.alias_bigram_mask) == 0))
        {
            for (aw, wm) in cand.alias_words.iter().zip(cand.alias_word_meta.iter()) {
                if qw_first_byte < 0x80 && wm.first_byte != qw_first_byte {
                    continue;
                }
                let alen = wm.char_len as usize;
                if alen < qlen {
                    continue;
                }
                if alen == qlen {
                    if aw == qw {
                        word_score = 36;
                        break;
                    }
                } else if !alias_prefix && aw.starts_with(qw) {
                    alias_prefix = true;
                }
            }
        }
        if word_score == 0 {
            if base_prefix {
                word_score = 44;
            } else if paren_exact {
                word_score = 38;
            } else if alias_prefix {
                word_score = 32;
            } else if paren_prefix {
                word_score = 28;
            } else if qlen >= 5
                && qw.len() <= cand.name_folded.len()
                && (!qw_pure_ascii
                    || !cand_name_alnum_ascii
                    || ((qw_mask & !cand.name_all_mask) == 0
                        && (qw_bigram_mask & !cand.name_str_bigram_mask) == 0))
                && ((qlen >= 6 && cand.name_folded.contains(qw))
                    || cand.name_words.iter().any(|nw| nw.ends_with(qw)))
            {
                word_score = 30;
            } else if (cand.meta_first_mask & qw_first_bit) != 0
                && (!qw_pure_ascii
                    || !cand_meta_alnum_ascii
                    || ((qw_mask & !cand.meta_all_mask) == 0
                        && (qw_bigram_mask & !cand.meta_bigram_mask) == 0))
            {
                let mut meta_prefix = false;
                for mw in &cand.meta_words {
                    if mw == qw {
                        word_score = 24;
                        break;
                    }
                    if qlen >= 3 && !meta_prefix && mw.starts_with(qw) {
                        meta_prefix = true;
                    }
                }
                if word_score == 0 && meta_prefix {
                    word_score = 18;
                }
            }
        }

        if word_score == 0 && qlen >= 4 {
            // Typo fallback: bounded Levenshtein + guarded Dice with lossless length & 64-bit bigram bitmask prefilters
            let max_edits = if qlen >= 7 { 2 } else { 1 };
            let max_lost_bigrams = (2 * max_edits) as u32;
            let require_same_first = qlen <= 5;
            let qw_first_char = pw.first_char;

            let name_cand_can_match = (cand.name_len_mask & qw_edit_len_mask) != 0
                && (!require_same_first || (cand.name_first_mask & qw_first_bit) != 0)
                && (!qw_pure_ascii
                    || !cand_name_alnum_ascii
                    || ((qw_mask & !cand.name_all_mask).count_ones() <= max_edits as u32
                        && (qw_bigram_mask & !cand.name_bigram_mask).count_ones()
                            <= max_lost_bigrams));

            if name_cand_can_match {
                let mut best_name_edit: Option<usize> = None;
                for (nw, wm) in cand.name_words.iter().zip(cand.name_word_meta.iter()) {
                    let nlen = wm.char_len as usize;
                    if nlen < 3 || nlen.abs_diff(qlen) > max_edits + 1 {
                        continue;
                    }
                    if require_same_first {
                        if qw_first_byte < 0x80 {
                            if wm.first_byte != qw_first_byte {
                                continue;
                            }
                        } else if nw.chars().next() != qw_first_char {
                            continue;
                        }
                    }
                    let w_mask = wm.mask;
                    let both_pure_ascii = qw_pure_ascii && (w_mask & NON_ASCII_BIT) == 0;
                    if both_pure_ascii
                        && ((qw_mask & !w_mask).count_ones() > max_edits as u32
                            || (qw_bigram_mask & !wm.bigram_mask).count_ones() > max_lost_bigrams)
                    {
                        continue;
                    }
                    if nlen.abs_diff(qlen) <= max_edits
                        && (!both_pure_ascii
                            || (w_mask & !qw_mask).count_ones() <= max_edits as u32)
                    {
                        if let Some(d) = bounded_levenshtein(qw, nw, max_edits) {
                            best_name_edit = Some(best_name_edit.map_or(d, |cur| cur.min(d)));
                            if d == 1 {
                                break;
                            }
                        }
                    }
                    if let Some(stem) = nw.strip_suffix('s') {
                        let slen = nlen - 1;
                        if slen >= 4
                            && slen.abs_diff(qlen) <= max_edits
                            && (!both_pure_ascii
                                || ((w_mask & !qw_mask) & !LETTER_S_BIT).count_ones()
                                    <= max_edits as u32)
                        {
                            if let Some(d) = bounded_levenshtein(qw, stem, max_edits) {
                                best_name_edit = Some(best_name_edit.map_or(d, |cur| cur.min(d)));
                            }
                        }
                    }
                }
                if let Some(d) = best_name_edit {
                    word_score = word_score.max(42 - (d as i32 * 8));
                }
            }

            if word_score < 34 && !cand.alias_words.is_empty() {
                let alias_cand_can_match = (cand.alias_len_mask & qw_edit_len_mask) != 0
                    && (!require_same_first || (cand.alias_first_mask & qw_first_bit) != 0)
                    && (!qw_pure_ascii
                        || !cand_alias_alnum_ascii
                        || ((qw_mask & !cand.alias_all_mask).count_ones() <= max_edits as u32
                            && (qw_bigram_mask & !cand.alias_bigram_mask).count_ones()
                                <= max_lost_bigrams));

                if alias_cand_can_match {
                    let mut best_alias_edit: Option<usize> = None;
                    for (aw, wm) in cand.alias_words.iter().zip(cand.alias_word_meta.iter()) {
                        let alen = wm.char_len as usize;
                        if alen < 3 || alen.abs_diff(qlen) > max_edits + 1 {
                            continue;
                        }
                        if require_same_first {
                            if qw_first_byte < 0x80 {
                                if wm.first_byte != qw_first_byte {
                                    continue;
                                }
                            } else if aw.chars().next() != qw_first_char {
                                continue;
                            }
                        }
                        let w_mask = wm.mask;
                        let both_pure_ascii = qw_pure_ascii && (w_mask & NON_ASCII_BIT) == 0;
                        if both_pure_ascii
                            && ((qw_mask & !w_mask).count_ones() > max_edits as u32
                                || (qw_bigram_mask & !wm.bigram_mask).count_ones()
                                    > max_lost_bigrams)
                        {
                            continue;
                        }
                        if alen.abs_diff(qlen) <= max_edits
                            && (!both_pure_ascii
                                || (w_mask & !qw_mask).count_ones() <= max_edits as u32)
                        {
                            if let Some(d) = bounded_levenshtein(qw, aw, max_edits) {
                                best_alias_edit =
                                    Some(best_alias_edit.map_or(d, |cur| cur.min(d)));
                                if d == 1 {
                                    break;
                                }
                            }
                        }
                        if let Some(stem) = aw.strip_suffix('s') {
                            let slen = alen - 1;
                            if slen >= 4
                                && slen.abs_diff(qlen) <= max_edits
                                && (!both_pure_ascii
                                    || ((w_mask & !qw_mask) & !LETTER_S_BIT).count_ones()
                                        <= max_edits as u32)
                            {
                                if let Some(d) = bounded_levenshtein(qw, stem, max_edits) {
                                    best_alias_edit =
                                        Some(best_alias_edit.map_or(d, |cur| cur.min(d)));
                                }
                            }
                        }
                    }
                    if let Some(d) = best_alias_edit {
                        word_score = word_score.max(38 - (d as i32 * 8));
                    }
                }
            }

            if word_score == 0 && qlen <= 64 && !pw.is_stop {
                let mut best_name_dice = 0.0_f64;
                if (cand.name_first_mask & qw_first_bit) != 0
                    && (cand.name_len_mask & pw.dice_len_mask) != 0
                    && (!pw.unique_bigrams
                        || !cand_name_alnum_ascii
                        || (qw_bigram_mask & cand.name_bigram_mask).count_ones()
                            >= pw.dice_min_shared)
                {
                    for (nw, wm) in cand.name_words.iter().zip(cand.name_word_meta.iter()) {
                        let nlen = wm.char_len as usize;
                        if nlen < 4
                            || wm.is_stop
                            || qlen.min(nlen) * 3 < qlen.max(nlen) * 2
                        {
                            continue;
                        }
                        if qw_first_byte < 0x80 {
                            if wm.first_byte != qw_first_byte {
                                continue;
                            }
                        } else if nw.chars().next() != qw_first_char {
                            continue;
                        }
                        let w_mask = wm.mask;
                        if qw_pure_ascii && (w_mask & NON_ASCII_BIT) == 0 {
                            if pw.unique_bigrams
                                && (qw_bigram_mask & wm.bigram_mask).count_ones()
                                    < ((619 * (qlen + nlen - 2)) / 2000) as u32
                            {
                                continue;
                            }
                            let ka = (qw_mask & !w_mask).count_ones() as usize;
                            let kb = (w_mask & !qw_mask).count_ones() as usize;
                            let max_inter = (qlen - 1)
                                .saturating_sub(ka)
                                .min((nlen - 1).saturating_sub(kb));
                            if max_inter * 200 < (qlen + nlen - 2) * 62 {
                                continue;
                            }
                        }
                        let sim = dice_similarity(qw, nw);
                        if sim > best_name_dice {
                            best_name_dice = sim;
                        }
                    }
                }
                if best_name_dice >= 0.62 {
                    word_score = (best_name_dice * 34.0).round() as i32;
                } else if !cand.alias_words.is_empty()
                    && (cand.alias_first_mask & qw_first_bit) != 0
                    && (cand.alias_len_mask & pw.dice_len_mask) != 0
                    && (!pw.unique_bigrams
                        || !cand_alias_alnum_ascii
                        || (qw_bigram_mask & cand.alias_bigram_mask).count_ones()
                            >= pw.dice_min_shared)
                {
                    let mut best_alias_dice = 0.0_f64;
                    for (aw, wm) in cand.alias_words.iter().zip(cand.alias_word_meta.iter()) {
                        let alen = wm.char_len as usize;
                        if alen < 4
                            || wm.is_stop
                            || qlen.min(alen) * 3 < qlen.max(alen) * 2
                        {
                            continue;
                        }
                        if qw_first_byte < 0x80 {
                            if wm.first_byte != qw_first_byte {
                                continue;
                            }
                        } else if aw.chars().next() != qw_first_char {
                            continue;
                        }
                        let w_mask = wm.mask;
                        if qw_pure_ascii && (w_mask & NON_ASCII_BIT) == 0 {
                            if pw.unique_bigrams
                                && (qw_bigram_mask & wm.bigram_mask).count_ones()
                                    < ((619 * (qlen + alen - 2)) / 2000) as u32
                            {
                                continue;
                            }
                            let ka = (qw_mask & !w_mask).count_ones() as usize;
                            let kb = (w_mask & !qw_mask).count_ones() as usize;
                            let max_inter = (qlen - 1)
                                .saturating_sub(ka)
                                .min((alen - 1).saturating_sub(kb));
                            if max_inter * 200 < (qlen + alen - 2) * 62 {
                                continue;
                            }
                        }
                        let sim = dice_similarity(qw, aw);
                        if sim > best_alias_dice {
                            best_alias_dice = sim;
                        }
                    }
                    if best_alias_dice >= 0.62 {
                        word_score = (best_alias_dice * 30.0).round() as i32;
                    }
                }
            }
        }

        if word_score > 0 {
            matched_words += 1;
            if qlen >= 3 {
                matched_long_words += 1;
            }
            if word_score > 24 {
                matched_name_or_alias = true;
            }
            score += word_score;
        }
    }

    // 3. Multi-word short-token guard ("pho bo" ↛ "Bok Choy", "banh mi" ↛ "Miso"/"Milk")
    if pq.words.len() >= 2 && pq.has_long_qword && matched_long_words == 0 && !whole_query_hit {
        return 0;
    }

    // 4. Whole-string Dice fallback (e.g. "naanbread" -> "naan bread"), length-ratio & first-char guarded
    if score == 0 && q_folded_len >= 5 && q_folded_len <= 128 && name_first_matches_q {
        let nlen = cand.name_char_len;
        if q_folded_len.min(nlen) * 3 >= q_folded_len.max(nlen) * 2
            && pq.q_folded_first_char == cand.name_folded.chars().next()
        {
            let full_dice = dice_similarity(q_folded, &cand.name_folded);
            if full_dice >= 0.65 {
                score += (full_dice * 32.0).round() as i32;
                matched_name_or_alias = true;
            }
        }
    }

    if pq.words.len() > 1 && matched_words == pq.words.len() {
        score += 25;
    }

    // 5. Plain whole-food vs composite-dish simplicity adjustment (only when name or alias matched)
    if score > 0 && matched_name_or_alias {
        let flags = cand.simplicity_flags;
        let is_plain_whole = (flags & SIMP_PLAIN_WHOLE) != 0;
        let is_composite = (flags & SIMP_COMPOSITE) != 0;
        let is_global = (flags & SIMP_GLOBAL_STAPLE) != 0;
        let is_cooked = (flags & SIMP_COOKED_OR_PLAIN) != 0;
        let is_raw_cookable = (flags & SIMP_DRY_OR_RAW_COOKABLE) != 0;

        let mut adj: i32 = 0;
        if is_plain_whole {
            adj += 10;
            if is_global && cand.base_word_count <= 3 {
                adj += 10;
            }
            if !pq.has_raw_or_dry {
                if is_cooked {
                    adj += 8;
                } else if is_raw_cookable {
                    adj -= 8;
                }
            }
            if pq.has_plain {
                adj += 16;
            }
        }
        if (flags & SIMP_BASE_PLAIN) != 0 && !pq.has_raw_or_dry && !is_raw_cookable {
            adj += 6;
        }
        if is_composite && !has_exact_dish_match && (!q_folded_has_space || pq.has_plain) {
            adj -= 24;
        }
        score = (score + adj).max(1);
    }

    score
}

fn prepare_query(query: &str) -> Option<(String, Vec<String>)> {
    let trimmed = query.trim();
    if !has_at_least_two_chars(trimmed) {
        return None;
    }
    let (normalized, _) = normalize_query_text(trimmed);
    let q_folded = fold_diacritics(&normalized);
    let words = dedup_query_words(&q_folded);
    if q_folded.is_empty() || words.is_empty() {
        None
    } else {
        Some((q_folded, words))
    }
}

pub fn local_fuzzy_matches(query: &str, database: &[Value]) -> Vec<Value> {
    let Some((q_folded, q_words)) = prepare_query(query) else {
        return Vec::new();
    };
    let pq = PreparedQuery::new(&q_folded, &q_words);

    let mut scored: Vec<(i32, usize, usize, &Value)> = Vec::new();
    for (idx, food) in database.iter().enumerate() {
        let cand = CandidateFields::from_value(food);
        let sc = score_candidate_prepared(&pq, &cand);
        if sc > 0 {
            scored.push((sc, cand.name_char_len, idx, food));
        }
    }

    scored.sort_by(|a, b| {
        b.0.cmp(&a.0)
            .then_with(|| a.1.cmp(&b.1))
            .then_with(|| a.2.cmp(&b.2))
    });

    scored
        .into_iter()
        .take(25)
        .map(|(_, _, _, f)| f.clone())
        .collect()
}

pub(crate) struct IndexedStaple {
    pub(crate) value: Value,
    json_str: OnceCell<String>,
    pub(crate) fields: CandidateFields,
    pub(crate) region: &'static str,
}

impl IndexedStaple {
    #[inline]
    fn json_str(&self) -> &str {
        self.json_str
            .get_or_init(|| crate::json::to_string_value(&self.value))
            .as_str()
    }
}

thread_local! {
    static STAPLE_INDEX: OnceCell<Vec<IndexedStaple>> = const { OnceCell::new() };
}

pub(crate) fn with_staple_index<R>(f: impl FnOnce(&[IndexedStaple]) -> R) -> R {
    STAPLE_INDEX.with(|cell| {
        let index = cell.get_or_init(|| {
            all_staple_specs()
                .map(|spec| {
                    let value = spec.to_enriched_value();
                    let fields = CandidateFields::from_value(&value);
                    IndexedStaple {
                        value,
                        json_str: OnceCell::new(),
                        fields,
                        region: spec.region,
                    }
                })
                .collect()
        });
        f(index)
    })
}

#[inline]
fn sort_staple_top_k(scored: &mut Vec<(i32, usize, usize)>, cap: usize) {
    let cmp = |a: &(i32, usize, usize), b: &(i32, usize, usize)| {
        b.0.cmp(&a.0)
            .then_with(|| a.1.cmp(&b.1))
            .then_with(|| a.2.cmp(&b.2))
    };
    if scored.len() > cap {
        scored.select_nth_unstable_by(cap, cmp);
        scored.truncate(cap);
    }
    scored.sort_unstable_by(cmp);
}

fn rank_staple_indices(
    index: &[IndexedStaple],
    q_folded: &str,
    q_words: &[String],
    cap: usize,
) -> Vec<usize> {
    let pq = PreparedQuery::new(q_folded, q_words);
    let mut scored: Vec<(i32, usize, usize)> = Vec::with_capacity(64);
    for (idx, entry) in index.iter().enumerate() {
        let sc = score_candidate_prepared(&pq, &entry.fields);
        if sc > 0 {
            scored.push((sc, entry.fields.name_char_len, idx));
        }
    }
    sort_staple_top_k(&mut scored, cap);
    scored.into_iter().take(cap).map(|(_, _, idx)| idx).collect()
}

fn rank_staple_indices_by_cuisine(
    index: &[IndexedStaple],
    query: &str,
    cuisine_or_region: &str,
    limit: usize,
) -> Vec<usize> {
    let cap = if limit == 0 { 60 } else { limit.min(2000) };
    let filter_folded = fold_diacritics(cuisine_or_region.trim());
    let filter_all = filter_folded.is_empty() || filter_folded == "all";
    let trimmed_q = query.trim();

    let matches_filter = |entry: &IndexedStaple| -> bool {
        filter_all
            || entry.fields.region_folded == filter_folded
            || entry.fields.cuisine_folded == filter_folded
    };

    // Short/empty query (< 2 chars): catalog order when cuisine/region filter active, else empty
    if !has_at_least_two_chars(trimmed_q) {
        if filter_all {
            return Vec::new();
        }
        return index
            .iter()
            .enumerate()
            .filter(|(_, entry)| matches_filter(entry))
            .take(cap)
            .map(|(idx, _)| idx)
            .collect();
    }

    let Some((q_folded, q_words)) = prepare_query(trimmed_q) else {
        return Vec::new();
    };
    let pq = PreparedQuery::new(&q_folded, &q_words);

    let mut scored: Vec<(i32, usize, usize)> = Vec::with_capacity(64);
    for (idx, entry) in index.iter().enumerate() {
        if !matches_filter(entry) {
            continue;
        }
        let sc = score_candidate_prepared(&pq, &entry.fields);
        if sc > 0 {
            scored.push((sc, entry.fields.name_char_len, idx));
        }
    }
    sort_staple_top_k(&mut scored, cap);
    scored.into_iter().take(cap).map(|(_, _, idx)| idx).collect()
}

fn join_indexed_json(index: &[IndexedStaple], indices: &[usize]) -> String {
    if indices.is_empty() {
        return "[]".to_string();
    }
    let total_len: usize = 2
        + indices.len().saturating_sub(1)
        + indices.iter().map(|&idx| index[idx].json_str().len()).sum::<usize>();
    let mut out = String::with_capacity(total_len);
    out.push('[');
    for (i, &idx) in indices.iter().enumerate() {
        if i > 0 {
            out.push(',');
        }
        out.push_str(index[idx].json_str());
    }
    out.push(']');
    out
}

thread_local! {
    static FULL_STAPLES_JSON_CACHE: OnceCell<String> = const { OnceCell::new() };
}

pub fn full_staple_foods_json() -> String {
    FULL_STAPLES_JSON_CACHE.with(|cell| {
        cell.get_or_init(|| {
            with_staple_index(|index| {
                let total_len: usize = 2
                    + index.len().saturating_sub(1)
                    + index.iter().map(|e| e.json_str().len()).sum::<usize>();
                let mut out = String::with_capacity(total_len);
                out.push('[');
                for (i, e) in index.iter().enumerate() {
                    if i > 0 {
                        out.push(',');
                    }
                    out.push_str(e.json_str());
                }
                out.push(']');
                out
            })
        })
        .clone()
    })
}

pub fn search_staples(query: &str, limit: usize) -> Vec<Value> {
    let Some((q_folded, q_words)) = prepare_query(query) else {
        return Vec::new();
    };
    let cap = if limit == 0 { 25 } else { limit.min(100) };

    with_staple_index(|index| {
        rank_staple_indices(index, &q_folded, &q_words, cap)
            .into_iter()
            .map(|idx| index[idx].value.clone())
            .collect()
    })
}

pub fn search_staples_json(query: &str, limit: usize) -> String {
    let Some((q_folded, q_words)) = prepare_query(query) else {
        return "[]".to_string();
    };
    let cap = if limit == 0 { 25 } else { limit.min(100) };

    with_staple_index(|index| {
        let indices = rank_staple_indices(index, &q_folded, &q_words, cap);
        join_indexed_json(index, &indices)
    })
}

pub fn search_staples_by_cuisine(query: &str, cuisine_or_region: &str, limit: usize) -> Value {
    with_staple_index(|index| {
        let indices = rank_staple_indices_by_cuisine(index, query, cuisine_or_region, limit);
        Value::Array(
            indices
                .into_iter()
                .map(|idx| index[idx].value.clone())
                .collect(),
        )
    })
}

pub fn search_staples_by_cuisine_json(
    query: &str,
    cuisine_or_region: &str,
    limit: usize,
) -> String {
    with_staple_index(|index| {
        let indices = rank_staple_indices_by_cuisine(index, query, cuisine_or_region, limit);
        join_indexed_json(index, &indices)
    })
}

pub fn list_cuisines() -> Value {
    with_staple_index(|index| {
        let mut counts = [0usize; CANONICAL_REGIONS.len()];
        for entry in index {
            if let Some(pos) = CANONICAL_REGIONS
                .iter()
                .position(|(id, _)| id.eq_ignore_ascii_case(entry.region))
            {
                counts[pos] += 1;
            }
        }
        let mut out = Vec::with_capacity(CANONICAL_REGIONS.len());
        for (i, &(id, label)) in CANONICAL_REGIONS.iter().enumerate() {
            if counts[i] > 0 {
                out.push(json!({
                    "id": id,
                    "label": label,
                    "count": counts[i]
                }));
            }
        }
        Value::Array(out)
    })
}

pub fn dedupe_foods(list: &[Value]) -> Vec<Value> {
    let mut seen = HashSet::new();
    let mut out = Vec::with_capacity(list.len());
    for f in list {
        let name_compact: String = f
            .get("name")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_lowercase()
            .chars()
            .filter(|c| !c.is_whitespace())
            .collect();
        let cal_str = match f.get("calories") {
            Some(Value::Number(n)) => n.to_string(),
            Some(Value::String(s)) => s.clone(),
            _ => "undefined".to_string(),
        };
        let key = format!("{}|{}", name_compact, cal_str);
        if seen.insert(key) {
            out.push(f.clone());
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn utf8_accents_and_numeric_pc_do_not_panic_or_misfire() {
        let cafe = normalize_smart_search_query("café au lait");
        assert_eq!(cafe.normalized, "café au lait");

        let jal = normalize_smart_search_query("jalapeño popcoen");
        assert_eq!(jal.normalized, "jalapeño popcorn");

        let two_pc = normalize_smart_search_query("2 pc chicken");
        assert_eq!(two_pc.normalized, "2 pc chicken");
        assert_eq!(two_pc.inferred_store, "all");

        let six_pc = normalize_smart_search_query("6 pc nuggets");
        assert_eq!(six_pc.normalized, "6 pc nuggets");
        assert_eq!(six_pc.inferred_store, "all");

        let pc_brand = normalize_smart_search_query("pc popcoen");
        assert_eq!(pc_brand.normalized, "President's Choice popcorn");
        assert_eq!(pc_brand.inferred_store, "loblaws");
    }

    #[test]
    fn normalizes_unicode_and_control_whitespace_identically() {
        let nbsp_store = normalize_smart_search_query("no\u{00A0}name");
        assert_eq!(nbsp_store.normalized, "no name");
        assert_eq!(nbsp_store.inferred_store, "nofrills");

        for (raw, expected) in [
            ("chicken\u{00A0}tikka", "chicken tikka"),
            ("chicken\u{202F}tikka", "chicken tikka"),
            ("chicken\u{2003}tikka", "chicken tikka"),
            ("chicken\u{3000}tikka", "chicken tikka"),
            ("dal\x0btadka", "dal tadka"),
            ("dal\x0ctadka", "dal tadka"),
            ("  dal\u{00A0}\u{00A0}tadka  ", "dal tadka"),
        ] {
            let norm = normalize_smart_search_query(raw);
            assert_eq!(norm.normalized, expected, "whitespace normalization failed for {:?}", raw);
        }

        assert_eq!(
            search_staples("chicken\u{00A0}tikka", 5)
                .first()
                .and_then(|v| v.get("name"))
                .and_then(|v| v.as_str()),
            search_staples("chicken tikka", 5)
                .first()
                .and_then(|v| v.get("name"))
                .and_then(|v| v.as_str())
        );
    }

    #[test]
    fn fuzzy_search_handles_typos_and_ranks_exact_shorter_matches_first() {
        for (typo, expected_substr) in [
            ("chiken", "chicken"),
            ("avacado", "avocado"),
            ("brocoli", "broccoli"),
            ("oatmel", "oatmeal"),
            ("jalapeno", "jalapeño"),
            ("café", "café"),
        ] {
            let hits = search_staples(typo, 10);
            assert!(!hits.is_empty(), "expected hits for typo '{}'", typo);
            let top_names: Vec<String> = hits
                .iter()
                .filter_map(|v| v.get("name").and_then(|s| s.as_str()).map(|s| s.to_lowercase()))
                .collect();
            assert!(
                top_names.iter().any(|n| n.contains(expected_substr)),
                "query '{}' did not match '{}'; got {:?}",
                typo,
                expected_substr,
                top_names
            );
        }

        let db = vec![
            json!({ "name": "Pineapple", "calories": 50 }),
            json!({ "name": "Apple Juice", "calories": 46 }),
            json!({ "name": "Apple", "calories": 52 }),
        ];
        let ranked = local_fuzzy_matches("apple", &db);
        assert_eq!(
            ranked[0].get("name").and_then(|v| v.as_str()),
            Some("Apple")
        );
        assert_eq!(
            ranked[1].get("name").and_then(|v| v.as_str()),
            Some("Apple Juice")
        );
        assert_eq!(
            ranked[2].get("name").and_then(|v| v.as_str()),
            Some("Pineapple")
        );
    }

    #[test]
    fn folds_multi_script_diacritics_including_vietnamese_turkish_slavic_indic_and_nfd() {
        assert_eq!(fold_diacritics("Phở Bò"), "pho bo");
        assert_eq!(fold_diacritics("Bánh Mì"), "banh mi");
        assert_eq!(fold_diacritics("İstanbul Döner Şiş Ğı"), "istanbul doner sis gi");
        assert_eq!(fold_diacritics("Pączki Łóźćńę Čšžřěůďťň"), "paczki lozcne cszreudtn");
        assert_eq!(fold_diacritics("Dāl Rājmā Ṭīkkā Ḍosā Śāhi Ṣāg Ṁ Ḥ"), "dal rajma tikka dosa sahi sag m h");
        assert_eq!(fold_diacritics("Gyōza Rāmen Matchā"), "gyoza ramen matcha");
        assert_eq!(fold_diacritics("Smørrebrød Weißwurst Crème Fraîche"), "smorrebrod weisswurst creme fraiche");
        assert_eq!(fold_diacritics("cafe\u{0301}"), "cafe");
        assert_eq!(fold_diacritics("pho\u{031b}\u{0309}"), "pho");
        // Chinese Pinyin vowels & Latin Extended-A coverage
        assert_eq!(fold_diacritics("Jiǎozi Mǐfàn Chǎofàn Gōngbǎo Lǜdòu Nǚ Ǖ Ǘ Ǚ Ǜ"), "jiaozi mifan chaofan gongbao ludou nu u u u u");
        assert_eq!(fold_diacritics("ĉċĕėĝġģĥĭįĵķḳļņŏŗŝŭųŵŷ"), "cceeggghiijkklnorsuuwy");
    }

    #[test]
    fn eliminates_false_positives_while_preserving_typo_and_alias_recall() {
        let names_for = |q: &str| -> Vec<String> {
            search_staples(q, 25)
                .into_iter()
                .filter_map(|v| v.get("name").and_then(|s| s.as_str()).map(|s| s.to_string()))
                .collect()
        };

        let indian_hits = names_for("indian");
        assert!(indian_hits.len() >= 4, "expected Indian staples, got {:?}", indian_hits);
        assert!(!indian_hits.iter().any(|n| n.contains("Fish and Chips")));

        let ramen_hits = names_for("ramen");
        assert!(!ramen_hits.iter().any(|n| n.contains("Multivitamin")));

        let taco_hits = names_for("taco");
        assert!(!taco_hits.iter().any(|n| n.contains("Bacon")));

        let dimsum_hits = search_staples("dim sum", 25);
        assert!(
            !dimsum_hits.iter().any(|v| v.get("type").and_then(|s| s.as_str()) == Some("Condiment")),
            "dim sum should not match Condiment: {:?}",
            dimsum_hits
        );

        let phobo_hits = names_for("pho bo");
        assert!(!phobo_hits.iter().any(|n| n.contains("Bok Choy") || n.contains("Boiled")));

        let banhmi_hits = names_for("banh mi");
        assert!(!banhmi_hits.iter().any(|n| n.contains("Miso") || n.contains("Milk") || n.contains("Mince")));

        let chole_hits = names_for("chole");
        assert!(!chole_hits.iter().any(|n| n.contains("Whole Almonds") || n.contains("Whole Large Egg")));

        let lassi_hits = names_for("lassi");
        assert!(!lassi_hits.iter().any(|n| n.contains("Hummus") || n.contains("Avocado")));

        let pita_hits = names_for("pita");
        assert!(!pita_hits.iter().any(|n| n.contains("Pepitas")));

        assert!(search_staples(", ", 10).is_empty());

        // Positive typo & alias recall
        assert!(names_for("yogart").iter().any(|n| n.contains("Yogurt")));
        assert!(names_for("chiken breast").iter().any(|n| n.contains("Chicken Breast")));
        assert_eq!(names_for("daal").first().map(String::as_str), Some("Dal (Cooked Yellow Lentils)"));
        assert_eq!(names_for("dhal").first().map(String::as_str), Some("Dal (Cooked Yellow Lentils)"));
        assert!(names_for("costco mens hommes multivitamin").iter().any(|n| n.contains("Men's (Hommes) Multivitamin")));
    }

    #[test]
    fn search_staples_by_cuisine_and_list_cuisines_enforce_contract() {
        let cuisines = list_cuisines();
        let arr = cuisines.as_array().unwrap();
        assert!(!arr.is_empty());
        assert_eq!(arr[0].get("id").and_then(|v| v.as_str()), Some("Indian"));
        assert!(arr[0].get("count").and_then(|v| v.as_i64()).unwrap() >= 4);
        for c in arr {
            assert!(c.get("count").and_then(|v| v.as_i64()).unwrap() > 0);
        }

        let indian_all = search_staples_by_cuisine("", "Indian", 60);
        let indian_arr = indian_all.as_array().unwrap();
        assert!(indian_arr.len() >= 4);
        assert!(indian_arr.iter().all(|v| v.get("region").and_then(|s| s.as_str()) == Some("Indian")));

        let paneer = search_staples_by_cuisine("paneer", "indian", 10);
        assert_eq!(
            paneer.as_array().unwrap()[0].get("name").and_then(|v| v.as_str()),
            Some("Paneer (Indian Cheese)")
        );

        assert!(search_staples_by_cuisine("", "all", 60).as_array().unwrap().is_empty());
        assert!(!search_staples_by_cuisine("chiken", "all", 10).as_array().unwrap().is_empty());

        let japanese = search_staples_by_cuisine("", "Japanese", 60);
        let jp_arr = japanese.as_array().unwrap();
        assert!(!jp_arr.is_empty());
        assert!(jp_arr.iter().all(|v| v.get("cuisine").and_then(|s| s.as_str()) == Some("Japanese")));
    }

    #[test]
    fn cached_json_search_is_byte_identical_to_value_serialization() {
        for (q, lim) in [
            ("chiken breast", 25),
            ("avacado", 10),
            ("indian", 25),
            ("paneer", 10),
            ("daal", 25),
            ("ramen", 10),
            ("", 10),
            ("a", 10),
        ] {
            let expected = crate::json::to_string_value(&Value::Array(search_staples(q, lim)));
            let actual = search_staples_json(q, lim);
            assert_eq!(actual, expected, "search_staples_json mismatch for '{}'", q);
        }

        for (q, c, lim) in [
            ("", "Indian", 60),
            ("paneer", "Indian", 10),
            ("", "all", 60),
            ("chiken", "all", 10),
            ("", "North Indian", 60),
            ("nonexistentxyz", "Indian", 10),
        ] {
            let expected = crate::json::to_string_value(&search_staples_by_cuisine(q, c, lim));
            let actual = search_staples_by_cuisine_json(q, c, lim);
            assert_eq!(
                actual, expected,
                "search_staples_by_cuisine_json mismatch for ('{}', '{}')",
                q, c
            );
        }
    }

    #[test]
    fn whole_word_ranking_prefers_exact_words_over_midword_prefixes_and_dedups_tokens() {
        let names_for = |q: &str, lim: usize| -> Vec<String> {
            search_staples(q, lim)
                .into_iter()
                .filter_map(|v| v.get("name").and_then(|s| s.as_str()).map(|s| s.to_string()))
                .collect()
        };

        // "curry" ranks Egg Curry in top 5 and above Bratwurst (currywurst alias)
        let curry_top5 = names_for("curry", 5);
        assert!(
            curry_top5.iter().any(|n| n.starts_with("Egg Curry")),
            "expected Egg Curry in top-5 for 'curry', got {:?}",
            curry_top5
        );
        assert!(
            !curry_top5.iter().any(|n| n.starts_with("Bratwurst")),
            "Bratwurst should not be in top-5 for 'curry', got {:?}",
            curry_top5
        );

        // "pie" ranks Australian Meat Pie & Shepherd's Pie above Pierogi
        let pie_hits = names_for("pie", 25);
        let pos_aus = pie_hits
            .iter()
            .position(|n| n.starts_with("Australian Meat Pie"))
            .unwrap_or_else(|| panic!("Australian Meat Pie missing: {:?}", pie_hits));
        let pos_shep = pie_hits
            .iter()
            .position(|n| n.starts_with("Shepherd's Pie"))
            .unwrap_or_else(|| panic!("Shepherd's Pie missing: {:?}", pie_hits));
        let pos_pierogi = pie_hits
            .iter()
            .position(|n| n.starts_with("Pierogi"))
            .unwrap_or_else(|| panic!("Pierogi missing: {:?}", pie_hits));
        assert!(pos_aus < pos_pierogi && pos_shep < pos_pierogi, "pie ranking: {:?}", pie_hits);

        // "roll" ranks sushi/kathi/spring rolls above Rolled Oats (Dry)
        let roll_hits = names_for("roll", 25);
        let pos_sushi = roll_hits
            .iter()
            .position(|n| n.starts_with("California Sushi Roll"))
            .unwrap_or_else(|| panic!("California Sushi Roll missing: {:?}", roll_hits));
        let pos_kathi = roll_hits
            .iter()
            .position(|n| n.starts_with("Chicken Kathi Roll"))
            .unwrap_or_else(|| panic!("Chicken Kathi Roll missing: {:?}", roll_hits));
        let pos_oats = roll_hits
            .iter()
            .position(|n| n == "Rolled Oats (Dry)")
            .unwrap_or_else(|| panic!("Rolled Oats missing: {:?}", roll_hits));
        assert!(pos_sushi < pos_oats && pos_kathi < pos_oats, "roll ranking: {:?}", roll_hits);

        // "cheese" ranks Gouda Cheese & Paneer (Indian Cheese) above Classic Beef Cheeseburger
        let cheese_hits = names_for("cheese", 50);
        let pos_gouda = cheese_hits
            .iter()
            .position(|n| n.starts_with("Gouda Cheese"))
            .unwrap_or_else(|| panic!("Gouda Cheese missing: {:?}", cheese_hits));
        let pos_paneer = cheese_hits
            .iter()
            .position(|n| n == "Paneer (Indian Cheese)")
            .unwrap_or_else(|| panic!("Paneer missing: {:?}", cheese_hits));
        let pos_burger = cheese_hits
            .iter()
            .position(|n| n.starts_with("Classic Beef Cheeseburger"))
            .unwrap_or_else(|| panic!("Cheeseburger missing: {:?}", cheese_hits));
        assert!(pos_gouda < pos_burger && pos_paneer < pos_burger, "cheese ranking: {:?}", cheese_hits);

        // Repeat-token deduplication & 24-token cap
        let (_, dedup_words) = prepare_query(&"chicken ".repeat(200)).unwrap();
        assert_eq!(dedup_words, vec!["chicken".to_string()]);
        let many_distinct = (0..40).map(|i| format!("tok{:02}", i)).collect::<Vec<_>>().join(" ");
        let (_, capped_words) = prepare_query(&many_distinct).unwrap();
        assert_eq!(capped_words.len(), 24);
        assert_eq!(capped_words[0], "tok00");
        assert_eq!(capped_words[23], "tok23");
    }

    #[test]
    fn basic_everyday_staples_outrank_composite_dishes_and_parentheticals() {
        let names_for = |q: &str, lim: usize| -> Vec<String> {
            search_staples(q, lim)
                .into_iter()
                .filter_map(|v| v.get("name").and_then(|s| s.as_str()).map(|s| s.to_string()))
                .collect()
        };

        let rice = names_for("rice", 6);
        assert!(rice[0].starts_with("White Rice (Cooked"), "rice[0]={:?}", rice);
        assert!(rice.iter().take(5).any(|n| n.starts_with("Basmati Rice (Cooked)")), "rice={:?}", rice);
        assert!(rice.iter().take(5).any(|n| n.starts_with("Jasmine Rice (Cooked")), "rice={:?}", rice);
        assert!(!rice.iter().take(5).any(|n| n.contains("Payasam") || n.contains("Akki Roti") || n.contains("Rice Cakes")), "rice={:?}", rice);

        let tea = names_for("tea", 8);
        assert!(tea.iter().take(3).any(|n| n.starts_with("Black Tea (Plain")), "tea={:?}", tea);
        assert!(tea.iter().take(3).any(|n| n.starts_with("Green Tea (Plain")), "tea={:?}", tea);
        assert!(tea.iter().take(3).any(|n| n.starts_with("Milk Tea (Plain")), "tea={:?}", tea);
        assert!(!tea.iter().any(|n| n.contains("Bara Brith") || n.contains("Rich Tea Biscuit")), "tea={:?}", tea);

        assert!(names_for("plain rice", 3)[0].starts_with("White Rice (Cooked"));
        assert!(names_for("milk", 3)[0].starts_with("Whole Milk"));
        let oats = names_for("oats", 3);
        assert!(oats.iter().take(2).any(|n| n.starts_with("Rolled Oats")), "oats={:?}", oats);
        assert!(oats.iter().take(2).any(|n| n.starts_with("Steel-Cut Oats")), "oats={:?}", oats);
        assert!(names_for("bread", 3)[0].starts_with("White Bread"));
        assert!(names_for("egg", 3)[0].starts_with("Whole Large Egg (Boiled)"));
        assert!(names_for("yogurt", 3)[0].starts_with("Plain Greek Yogurt"));
        assert!(names_for("salmon", 3)[0].starts_with("Atlantic Salmon (Grilled"));
        let chicken = names_for("chicken", 3);
        assert!(chicken.iter().take(2).any(|n| n.starts_with("Chicken Breast (Grilled")), "chicken={:?}", chicken);
        assert!(chicken.iter().all(|n| !n.contains("Curry") && !n.contains("Biryani") && !n.contains("Tikka")), "chicken={:?}", chicken);
        assert!(names_for("sugar", 3)[0].starts_with("White Sugar"));
        assert!(names_for("water", 3)[0].starts_with("Water (Plain"));
        assert!(names_for("jamón", 3)[0].starts_with("Jamon Serrano"));
    }
}
