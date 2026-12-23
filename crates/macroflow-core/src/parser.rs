use crate::json::Value;
use crate::nutrition::{format_amount, round1, scale_food_portion};
use crate::search::{
    dedup_query_words, fold_diacritics, has_at_least_two_chars, normalize_query_text,
    score_candidate_prepared, with_staple_index, CandidateFields, PreparedQuery,
};

#[derive(Debug, Clone, Copy, PartialEq)]
enum PieceSize {
    Default,
    Small,
    Medium,
    Large,
}

#[derive(Debug, Clone, Copy, PartialEq)]
enum ParsedUnit {
    MetricWeight(f64),
    MetricVolume(f64),
    Tbsp,
    Tsp,
    Cup,
    Scoop,
    Slice,
    Serving,
    Katori,
    Bowl,
    Plate,
    Glass,
    Ladle,
    Piece(PieceSize),
}

#[derive(Debug, Clone)]
struct ClauseParsed {
    qty: Option<f64>,
    unit: Option<ParsedUnit>,
    food_query: String,
    invalid_qty: bool,
}

fn canonical_meal_slot(word: &str) -> Option<&'static str> {
    match word.to_ascii_lowercase().as_str() {
        "breakfast" => Some("breakfast"),
        "lunch" => Some("lunch"),
        "dinner" => Some("dinner"),
        "snacks" | "snack" => Some("snacks"),
        _ => None,
    }
}

fn strip_leading_decor_symbols(s: &str) -> &str {
    let mut cur = s.trim_start();
    while !cur.is_empty() && !starts_with_negative_qty(cur) {
        let Some(ch) = cur.chars().next() else {
            break;
        };
        if ch.is_alphanumeric()
            || unicode_fraction_value(ch).is_some()
            || matches!(ch, '(' | '"' | '\'' | '[')
            || (ch == '.' && cur.as_bytes().get(1).is_some_and(|b| b.is_ascii_digit()))
        {
            break;
        }
        cur = cur[ch.len_utf8()..].trim_start();
    }
    cur
}

fn starts_with_qty_indicator(s: &str) -> bool {
    let t = strip_leading_decor_symbols(s);
    let Some(first) = t.chars().next() else {
        return false;
    };
    if first.is_ascii_digit()
        || matches!(
            first,
            '½' | '¼' | '¾' | '⅓' | '⅔' | '⅛' | '⅜' | '⅝' | '⅞' | '.'
        )
    {
        return true;
    }
    let first_word = t
        .split(|c: char| !c.is_alphabetic())
        .next()
        .unwrap_or("")
        .to_ascii_lowercase();
    matches!(
        first_word.as_str(),
        "a" | "an"
            | "one"
            | "two"
            | "three"
            | "four"
            | "five"
            | "six"
            | "seven"
            | "eight"
            | "nine"
            | "ten"
            | "eleven"
            | "twelve"
            | "dozen"
            | "couple"
            | "half"
            | "quarter"
    )
}

fn trim_meal_override_sep(rem: &str) -> &str {
    let mut cur = rem;
    loop {
        let next = cur.trim_start_matches(|c: char| c.is_whitespace() || matches!(c, ':' | ',' | '–' | '—'));
        if next.len() != cur.len() {
            cur = next;
            continue;
        }
        if let Some(rest) = cur.strip_prefix('-') {
            if !starts_with_negative_qty(cur) {
                cur = rest;
                continue;
            }
        }
        break;
    }
    cur.trim()
}

/// Extracts optional leading or trailing meal slot override (`breakfast`, `lunch`, `dinner`, `snacks`)
/// and returns `(meal_override, stripped_text)`.
pub fn extract_meal_override(raw: &str) -> (Option<&'static str>, String) {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return (None, String::new());
    }

    let lower = trimmed.to_ascii_lowercase();

    // 1. Check entire string is just a meal name (or "for dinner", "at lunch", etc.)
    for prep in ["for ", "at ", "in ", ""] {
        if let Some(rest_l) = lower.strip_prefix(prep) {
            let clean_end = rest_l.trim_end_matches(|c: char| matches!(c, '.' | '!' | ':' | '-')).trim();
            if let Some(slot) = canonical_meal_slot(clean_end) {
                return (Some(slot), String::new());
            }
        }
    }

    // 2. Leading meal phrase: "for dinner: ...", "for breakfast ...", "at lunch ...", "breakfast: ..."
    for prep in ["for ", "at ", "in "] {
        if lower.starts_with(prep) {
            let after_prep = &trimmed[prep.len()..];
            let after_prep_l = &lower[prep.len()..];
            for kw in ["breakfast", "snacks", "dinner", "lunch", "snack"] {
                if after_prep_l.starts_with(kw) {
                    let rem = &after_prep[kw.len()..];
                    if rem
                        .chars()
                        .next()
                        .is_some_and(|c| c.is_whitespace() || matches!(c, ':' | ',' | '-' | '–' | '—'))
                    {
                        let cleaned = trim_meal_override_sep(rem).to_string();
                        return (canonical_meal_slot(kw), cleaned);
                    }
                }
            }
        }
    }

    for kw in ["breakfast", "snacks", "dinner", "lunch", "snack"] {
        if lower.starts_with(kw) {
            let rem = &trimmed[kw.len()..];
            let first = rem.chars().next();
            let has_punct_sep = first.is_some_and(|c| matches!(c, ':' | '-' | '–' | '—'));
            let has_ws_then_qty = first.is_some_and(|c| c.is_whitespace())
                && (rem.trim_start().starts_with(':')
                    || rem.trim_start().starts_with('-')
                    || starts_with_qty_indicator(rem)
                    || starts_with_negative_qty(rem));
            if has_punct_sep || has_ws_then_qty {
                let cleaned = trim_meal_override_sep(rem).to_string();
                if !cleaned.is_empty() {
                    return (canonical_meal_slot(kw), cleaned);
                }
            }
        }
    }

    // 3. Trailing meal phrase: "... for dinner", "... at lunch", "... for snacks", "... breakfast"
    let base = trimmed.trim_end_matches(|c: char| matches!(c, '.' | '!' | '?' | ' '));
    let base_lower = base.to_ascii_lowercase();

    for prep in [" for ", " at ", " in "] {
        for kw in ["breakfast", "snacks", "dinner", "lunch", "snack"] {
            let suffix = format!("{}{}", prep, kw);
            if base_lower.ends_with(&suffix) {
                let cut = base.len() - suffix.len();
                let before = base[..cut]
                    .trim_end_matches(|c: char| c.is_whitespace() || matches!(c, ',' | ';' | '-' | '–' | '—'))
                    .trim();
                if !before.is_empty() {
                    return (canonical_meal_slot(kw), before.to_string());
                }
            }
        }
    }

    // Bare trailing meal slot word: e.g. "... and 250ml whole milk breakfast"
    for kw in ["breakfast", "snacks", "dinner", "lunch"] {
        if base_lower.ends_with(kw) && base.len() > kw.len() {
            let cut = base.len() - kw.len();
            if base.is_char_boundary(cut) {
                let prev_ch = base[..cut].chars().next_back();
                if prev_ch.is_some_and(|c| c.is_whitespace() || matches!(c, ',' | '-' | ':' | '–' | '—')) {
                    let before = base[..cut]
                        .trim_end_matches(|c: char| {
                            c.is_whitespace() || matches!(c, ',' | ';' | ':' | '-' | '–' | '—')
                        })
                        .trim();
                    if !before.is_empty() {
                        return (canonical_meal_slot(kw), before.to_string());
                    }
                }
            }
        }
    }

    (None, trimmed.to_string())
}

fn is_thousands_comma(s: &str, byte_idx: usize) -> bool {
    let bytes = s.as_bytes();
    if byte_idx == 0 || bytes.get(byte_idx) != Some(&b',') {
        return false;
    }
    if !bytes[byte_idx - 1].is_ascii_digit() {
        return false;
    }
    let after = &bytes[byte_idx + 1..];
    if after.len() < 3 || !after[0..3].iter().all(|b| b.is_ascii_digit()) {
        return false;
    }
    // Must not have a 4th consecutive digit right after
    !after.get(3).is_some_and(|b| b.is_ascii_digit())
}

#[inline]
fn is_hws(c: char) -> bool {
    c.is_whitespace() && c != '\n' && c != '\r'
}

#[inline]
fn starts_with_ascii_ci(s: &str, kw: &str) -> bool {
    s.len() >= kw.len() && s.as_bytes()[..kw.len()].eq_ignore_ascii_case(kw.as_bytes())
}

fn first_alpha_word_lower(s: &str) -> String {
    let mut end = 0usize;
    for ch in s.chars() {
        if !ch.is_alphabetic() {
            break;
        }
        end += ch.len_utf8();
        if end > 16 {
            return String::new();
        }
    }
    s[..end].to_ascii_lowercase()
}

fn last_alpha_word_lower(s: &str) -> String {
    let mut end = s.len();
    while end > 0 {
        let ch = s[..end].chars().next_back().unwrap();
        if ch.is_alphabetic() {
            break;
        }
        end -= ch.len_utf8();
    }
    let mut start = end;
    while start > 0 {
        let ch = s[..start].chars().next_back().unwrap();
        if !ch.is_alphabetic() {
            break;
        }
        start -= ch.len_utf8();
        if end - start > 16 {
            return String::new();
        }
    }
    s[start..end].to_ascii_lowercase()
}

fn match_word_connector(s: &str, clause_start: usize, byte_idx: usize) -> Option<usize> {
    let rest = &s[byte_idx..];
    let first = rest.chars().next()?;
    if !is_hws(first) {
        return None;
    }
    let ws_len: usize = rest.chars().take_while(|&c| is_hws(c)).map(|c| c.len_utf8()).sum();
    let after_ws = &rest[ws_len..];

    for kw in ["and", "with", "on", "w/"] {
        if starts_with_ascii_ci(after_ws, kw) {
            let after_kw = &after_ws[kw.len()..];
            let next_ch = after_kw.chars().next()?;
            if next_ch.is_whitespace() {
                let ws2_len: usize = after_kw
                    .chars()
                    .take_while(|c| c.is_whitespace())
                    .map(|c| c.len_utf8())
                    .sum();
                let rhs = &after_kw[ws2_len..];
                if kw == "and" {
                    // Don't split fixed single-dish compound names like "fish and chips" or "bangers and mash"
                    let rhs_first = first_alpha_word_lower(rhs);
                    if matches!(
                        rhs_first.as_str(),
                        "chips"
                            | "cheese"
                            | "sour"
                            | "peas"
                            | "mash"
                            | "broccoli"
                            | "ale"
                            | "pepper"
                            | "cream"
                            | "squeak"
                            | "tatties"
                            | "kidney"
                            | "mushroom"
                            | "leek"
                            | "bacon"
                            | "butter"
                            | "dumplings"
                            | "soldiers"
                            | "pineapple"
                            | "pickle"
                            | "onion"
                            | "vinegar"
                            | "burdock"
                            | "blackcurrant"
                            | "mango"
                    ) {
                        let lhs_last = last_alpha_word_lower(&s[clause_start..byte_idx]);
                        if matches!(
                            (lhs_last.as_str(), rhs_first.as_str()),
                            ("fish", "chips")
                                | ("mac", "cheese")
                                | ("macaroni", "cheese")
                                | ("sweet", "sour")
                                | ("hot", "sour")
                                | ("rice", "peas")
                                | ("bangers", "mash")
                                | ("sausages", "mash")
                                | ("beef", "broccoli")
                                | ("steak", "ale")
                                | ("salt", "pepper")
                                | ("cookies", "cream")
                                | ("bubble", "squeak")
                                | ("neeps", "tatties")
                                | ("steak", "kidney")
                                | ("chicken", "mushroom")
                                | ("chicken", "leek")
                                | ("liver", "bacon")
                                | ("lentil", "bacon")
                                | ("chicken", "bacon")
                                | ("bread", "butter")
                                | ("stew", "dumplings")
                                | ("egg", "soldiers")
                                | ("egg", "pineapple")
                                | ("cheese", "pickle")
                                | ("cheese", "onion")
                                | ("bacon", "cheese")
                                | ("salt", "vinegar")
                                | ("sage", "onion")
                                | ("dandelion", "burdock")
                                | ("apple", "blackcurrant")
                                | ("poppadom", "mango")
                        ) {
                            return None;
                        }
                    }
                } else if kw == "with" {
                    // Don't split modifier phrases like "apple with skin" or fixed compound dishes
                    let rhs_first = first_alpha_word_lower(rhs);
                    if matches!(rhs_first.as_str(), "skin" | "peel" | "bone" | "shell" | "fat") {
                        return None;
                    }
                    if rhs_first == "chicken" || starts_with_ascii_ci(rhs, "peanut sauce") {
                        let lhs_last = last_alpha_word_lower(&s[clause_start..byte_idx]);
                        if (lhs_last == "curry" && rhs_first == "chicken")
                            || (lhs_last == "satay" && starts_with_ascii_ci(rhs, "peanut sauce"))
                        {
                            return None;
                        }
                    }
                } else if kw == "on" {
                    if starts_with_ascii_ci(rhs, "top") || starts_with_ascii_ci(rhs, "the side") {
                        return None;
                    }
                    if first_alpha_word_lower(rhs) == "toast" {
                        let lhs_last = last_alpha_word_lower(&s[clause_start..byte_idx]);
                        if matches!(lhs_last.as_str(), "beans" | "cheese") {
                            return None;
                        }
                    }
                }
                return Some(ws_len + kw.len() + ws2_len);
            }
        }
    }
    None
}

pub fn split_meal_clauses(text: &str) -> Vec<String> {
    let mut clauses = Vec::new();
    let mut start = 0usize;
    let mut i = 0usize;
    let mut paren_depth = 0usize;

    while i < text.len() {
        let ch = text[i..].chars().next().unwrap();
        let clen = ch.len_utf8();

        if ch == '(' {
            paren_depth += 1;
            i += clen;
            continue;
        }
        if ch == ')' {
            paren_depth = paren_depth.saturating_sub(1);
            i += clen;
            continue;
        }

        if paren_depth == 0 {
            if matches!(ch, ';' | '\n' | '\r' | '+' | '&')
                || (ch == ',' && !is_thousands_comma(text, i))
            {
                let piece = clean_clause_edges(&text[start..i]);
                if !piece.is_empty() {
                    clauses.push(piece);
                }
                i += clen;
                start = i;
                continue;
            }

            if is_hws(ch) {
                if let Some(conn_len) = match_word_connector(text, start, i) {
                    let piece = clean_clause_edges(&text[start..i]);
                    if !piece.is_empty() {
                        clauses.push(piece);
                    }
                    i += conn_len;
                    start = i;
                    continue;
                }
                while i < text.len() {
                    let c = text[i..].chars().next().unwrap();
                    if !is_hws(c) {
                        break;
                    }
                    i += c.len_utf8();
                }
                continue;
            }
        }

        i += clen;
    }

    let tail = clean_clause_edges(&text[start..]);
    if !tail.is_empty() {
        clauses.push(tail);
    }
    clauses
}

fn clean_clause_edges(s: &str) -> String {
    let mut cur = s.trim();
    loop {
        if let Some(rest) = cur.strip_prefix('*').or_else(|| cur.strip_prefix('•')) {
            cur = rest.trim_start();
            continue;
        }
        // Only strip leading '-' as a bullet when followed by whitespace (never strip "-5 eggs" or "-100g rice")
        if let Some(rest) = cur.strip_prefix('-') {
            if rest.chars().next().is_some_and(|c| c.is_whitespace()) {
                cur = rest.trim_start();
                continue;
            }
        }
        break;
    }
    cur.trim().to_string()
}

fn starts_with_negative_qty(s: &str) -> bool {
    let t = s.trim_start();
    let rest = if let Some(r) = t.strip_prefix('-') {
        r
    } else if let Some(r) = t.strip_prefix('−') {
        r
    } else {
        return false;
    };
    let Some(first) = rest.chars().next() else {
        return false;
    };
    first.is_ascii_digit()
        || unicode_fraction_value(first).is_some()
        || (first == '.' && rest.as_bytes().get(1).is_some_and(|b| b.is_ascii_digit()))
}

fn unicode_fraction_value(ch: char) -> Option<f64> {
    match ch {
        '½' => Some(0.5),
        '¼' => Some(0.25),
        '¾' => Some(0.75),
        '⅓' => Some(1.0 / 3.0),
        '⅔' => Some(2.0 / 3.0),
        '⅛' => Some(0.125),
        '⅜' => Some(0.375),
        '⅝' => Some(0.625),
        '⅞' => Some(0.875),
        _ => None,
    }
}

/// Parses a leading numeric quantity (integer, decimal, thousands-comma, fraction `1/2`,
/// mixed fraction `1 1/2`, Unicode fraction `½` / `1½`, or word number) and returns `(value, remaining_slice)`.
fn parse_leading_number(input: &str) -> Option<(f64, &str)> {
    let s = input.trim_start();
    if s.is_empty() {
        return None;
    }

    let first = s.chars().next()?;

    // 1. Standalone Unicode fraction (e.g. "½ avocado")
    if let Some(uf) = unicode_fraction_value(first) {
        let rest = &s[first.len_utf8()..];
        return Some((uf, rest));
    }

    // 2. Digit-led numbers: mixed fraction "1 1/2", simple fraction "1/2", attached Unicode "1½", decimal "1.5", thousands "1,000"
    if first.is_ascii_digit() || (first == '.' && s.as_bytes().get(1).is_some_and(|b| b.is_ascii_digit())) {
        let mut idx = 0usize;
        let bytes = s.as_bytes();
        while idx < bytes.len() {
            if bytes[idx].is_ascii_digit() {
                idx += 1;
            } else if bytes[idx] == b',' && is_thousands_comma(s, idx) {
                idx += 1;
            } else {
                break;
            }
        }
        let int_str: String = s[..idx].chars().filter(|&c| c != ',').collect();

        // Check fraction immediately after integer: "1/2", "3/4" (and div-by-zero "0/0", "1/0")
        if idx > 0 && bytes.get(idx) == Some(&b'/') {
            let den_start = idx + 1;
            let mut den_end = den_start;
            while den_end < bytes.len() && bytes[den_end].is_ascii_digit() {
                den_end += 1;
            }
            if den_end > den_start && bytes.get(den_end) != Some(&b'/') {
                if let (Ok(num), Ok(den)) = (int_str.parse::<f64>(), s[den_start..den_end].parse::<f64>()) {
                    if den > 0.0 {
                        return Some((num / den, &s[den_end..]));
                    } else {
                        // Division by zero ("0/0g", "1/0g") -> report 0.0 so parse_clause rejects it cleanly
                        return Some((0.0, &s[den_end..]));
                    }
                }
            }
        }

        // Check decimal part ".5"
        let mut num_end = idx;
        let mut val_opt: Option<f64> = if !int_str.is_empty() {
            int_str.parse::<f64>().ok()
        } else {
            None
        };

        if bytes.get(idx) == Some(&b'.') && bytes.get(idx + 1).is_some_and(|b| b.is_ascii_digit()) {
            let mut dec_end = idx + 1;
            while dec_end < bytes.len() && bytes[dec_end].is_ascii_digit() {
                dec_end += 1;
            }
            let raw_num: String = s[..dec_end].chars().filter(|&c| c != ',').collect();
            if let Ok(v) = raw_num.parse::<f64>() {
                val_opt = Some(v);
                num_end = dec_end;
            }
        }

        if let Some(mut base_val) = val_opt {
            let after_num = &s[num_end..];
            // Percentage modifier like "0% greek yogurt" or "2% milk" is NOT a leading quantity
            if after_num.starts_with('%') {
                return None;
            }
            // Attached Unicode fraction: "1½"
            if let Some(ch) = after_num.chars().next() {
                if let Some(uf) = unicode_fraction_value(ch) {
                    return Some((base_val + uf, &after_num[ch.len_utf8()..]));
                }
            }
            // Spaced/tabbed mixed fraction: "1 1/2", "1\t1/2", "1 ½", "1\t½"
            if after_num.chars().next().is_some_and(|c| c.is_whitespace()) && !s[..num_end].contains('.') {
                let after_ws = after_num.trim_start();
                if let Some(ch) = after_ws.chars().next() {
                    if let Some(uf) = unicode_fraction_value(ch) {
                        return Some((base_val + uf, &after_ws[ch.len_utf8()..]));
                    }
                }
                let ab = after_ws.as_bytes();
                let mut f_num_end = 0usize;
                while f_num_end < ab.len() && ab[f_num_end].is_ascii_digit() {
                    f_num_end += 1;
                }
                if f_num_end > 0 && ab.get(f_num_end) == Some(&b'/') {
                    let f_den_start = f_num_end + 1;
                    let mut f_den_end = f_den_start;
                    while f_den_end < ab.len() && ab[f_den_end].is_ascii_digit() {
                        f_den_end += 1;
                    }
                    if f_den_end > f_den_start {
                        if let (Ok(n), Ok(d)) = (
                            after_ws[..f_num_end].parse::<f64>(),
                            after_ws[f_den_start..f_den_end].parse::<f64>(),
                        ) {
                            if d > 0.0 {
                                base_val += n / d;
                                return Some((base_val, &after_ws[f_den_end..]));
                            } else {
                                return Some((0.0, &after_ws[f_den_end..]));
                            }
                        }
                    }
                }
            }

            return Some((base_val, after_num));
        }
    }

    // 3. Word numbers ("a", "an", "one", "two", "three", "four", "half", etc.)
    let multi_word_nums: &[(&str, f64)] = &[
        ("a half", 0.5),
        ("one half", 0.5),
        ("a quarter", 0.25),
        ("a couple", 2.0),
        ("a dozen", 12.0),
    ];
    for &(phrase, val) in multi_word_nums {
        if starts_with_ascii_ci(s, phrase) {
            let rem = &s[phrase.len()..];
            if rem.chars().next().is_some_and(|c| !c.is_alphanumeric()) {
                return Some((val, rem));
            }
        }
    }

    let word_end: usize = s
        .chars()
        .take_while(|c| c.is_alphabetic())
        .map(|c| c.len_utf8())
        .sum();
    if word_end > 0 {
        let word = s[..word_end].to_ascii_lowercase();
        let rem = &s[word_end..];
        if rem.chars().next().is_some_and(|c| c.is_whitespace()) {
            let val = match word.as_str() {
                "a" | "an" | "one" => Some(1.0),
                "two" | "couple" => Some(2.0),
                "three" => Some(3.0),
                "four" => Some(4.0),
                "five" => Some(5.0),
                "six" => Some(6.0),
                "seven" => Some(7.0),
                "eight" => Some(8.0),
                "nine" => Some(9.0),
                "ten" => Some(10.0),
                "eleven" => Some(11.0),
                "twelve" | "dozen" => Some(12.0),
                "half" => Some(0.5),
                "quarter" => Some(0.25),
                _ => None,
            };
            if let Some(v) = val {
                return Some((v, rem));
            }
        }
    }

    None
}

fn classify_unit_word(u: &str) -> Option<ParsedUnit> {
    match u {
        "g" | "gm" | "gms" | "gram" | "grams" => Some(ParsedUnit::MetricWeight(1.0)),
        "kg" | "kgs" | "kilogram" | "kilograms" => Some(ParsedUnit::MetricWeight(1000.0)),
        "oz" | "ounce" | "ounces" => Some(ParsedUnit::MetricWeight(28.349523125)),
        "lb" | "lbs" | "pound" | "pounds" => Some(ParsedUnit::MetricWeight(453.59237)),
        "ml" | "mls" | "milliliter" | "milliliters" | "millilitre" | "millilitres" => {
            Some(ParsedUnit::MetricVolume(1.0))
        }
        "cl" => Some(ParsedUnit::MetricVolume(10.0)),
        "dl" | "deciliter" | "deciliters" | "decilitre" | "decilitres" => {
            Some(ParsedUnit::MetricVolume(100.0))
        }
        "l" | "liter" | "liters" | "litre" | "litres" => Some(ParsedUnit::MetricVolume(1000.0)),
        "floz" => Some(ParsedUnit::MetricVolume(29.5735295625)),
        "tbsp" | "tbsps" | "tbs" | "tablespoon" | "tablespoons" => Some(ParsedUnit::Tbsp),
        "tsp" | "tsps" | "teaspoon" | "teaspoons" => Some(ParsedUnit::Tsp),
        "cup" | "cups" => Some(ParsedUnit::Cup),
        "scoop" | "scoops" => Some(ParsedUnit::Scoop),
        "slice" | "slices" => Some(ParsedUnit::Slice),
        "serving" | "servings" | "packet" | "packets" | "pack" | "packs" | "pkt" | "pkts"
        | "sachet" | "sachets" | "pouch" | "pouches" | "bar" | "bars" | "bottle" | "bottles"
        | "box" | "boxes" | "tub" | "tubs" | "jar" | "jars" | "carton" | "cartons" | "tray"
        | "trays" => Some(ParsedUnit::Serving),
        "katori" | "katoris" | "vati" | "vatis" => Some(ParsedUnit::Katori),
        "bowl" | "bowls" | "bowlful" => Some(ParsedUnit::Bowl),
        "plate" | "plates" | "thali" | "thalis" => Some(ParsedUnit::Plate),
        "glass" | "glasses" | "mug" | "mugs" => Some(ParsedUnit::Glass),
        "ladle" | "ladles" | "karchhi" => Some(ParsedUnit::Ladle),
        "piece" | "pieces" | "pc" | "pcs" | "can" | "cans" | "tin" | "tins" | "clove"
        | "cloves" | "skewer" | "skewers" | "roll" | "rolls" | "dumpling" | "dumplings"
        | "stick" | "sticks" | "square" | "squares" | "cube" | "cubes" => {
            Some(ParsedUnit::Piece(PieceSize::Default))
        }
        "small" | "sm" => Some(ParsedUnit::Piece(PieceSize::Small)),
        "medium" | "med" => Some(ParsedUnit::Piece(PieceSize::Medium)),
        "large" | "lg" => Some(ParsedUnit::Piece(PieceSize::Large)),
        _ => None,
    }
}

fn strip_ascii_prefix_ci<'a>(s: &'a str, prefix: &str) -> Option<&'a str> {
    if s.len() >= prefix.len()
        && s.as_bytes()[..prefix.len()].eq_ignore_ascii_case(prefix.as_bytes())
    {
        Some(&s[prefix.len()..])
    } else {
        None
    }
}

fn match_fl_oz_prefix(s: &str) -> Option<&str> {
    if let Some(after_fluid) = strip_ascii_prefix_ci(s, "fluid") {
        let ws_len: usize = after_fluid
            .chars()
            .take_while(|c| c.is_whitespace())
            .map(|c| c.len_utf8())
            .sum();
        if ws_len > 0 {
            let after_ws = &after_fluid[ws_len..];
            for unit in ["ounces", "ounce", "oz"] {
                if let Some(rem) = strip_ascii_prefix_ci(after_ws, unit) {
                    if rem.is_empty() || rem.chars().next().is_some_and(|c| !c.is_alphabetic()) {
                        return Some(rem.trim_start_matches('.'));
                    }
                }
            }
        }
    }
    if let Some(after_fl) = strip_ascii_prefix_ci(s, "fl") {
        let after_dot = after_fl.strip_prefix('.').unwrap_or(after_fl);
        let after_ws = after_dot.trim_start();
        if let Some(rem) = strip_ascii_prefix_ci(after_ws, "oz") {
            if rem.is_empty() || rem.chars().next().is_some_and(|c| !c.is_alphabetic()) {
                return Some(rem.trim_start_matches('.'));
            }
        }
    }
    None
}

fn parse_leading_unit(input: &str) -> Option<(ParsedUnit, &str)> {
    let s = input.trim_start();
    if s.is_empty() {
        return None;
    }

    // Multi-word / flexible fluid ounce units first ("fl oz", "fl.oz", "fl  oz", "fluid oz", "fluid ounces")
    if let Some(rem) = match_fl_oz_prefix(s) {
        return Some((ParsedUnit::MetricVolume(29.5735295625), rem));
    }

    let word_len: usize = s
        .chars()
        .take_while(|c| c.is_alphabetic())
        .map(|c| c.len_utf8())
        .sum();
    if word_len == 0 {
        return None;
    }
    let unit_word = s[..word_len].to_ascii_lowercase();
    let unit = classify_unit_word(&unit_word)?;
    let rem = s[word_len..].trim_start_matches('.');
    Some((unit, rem))
}

fn strip_leading_articles(s: &str) -> &str {
    let mut cur = s.trim_start();
    for word in ["of", "an", "a"] {
        if let Some(after) = strip_ascii_prefix_ci(cur, word) {
            if after.chars().next().is_some_and(|c| c.is_whitespace()) {
                let next = after.trim_start();
                if !next.is_empty() {
                    cur = next;
                }
            }
        }
    }
    cur
}

fn parse_trailing_qty_unit(clause: &str) -> Option<ClauseParsed> {
    let trimmed = clause.trim();

    // Case A: parenthesized trailing quantity "(220g)" or "(2 tbsp)" (rejects "(0g)" / "(-100g)")
    if trimmed.ends_with(')') {
        if let Some(open_idx) = trimmed.rfind('(') {
            let food_part = trimmed[..open_idx].trim();
            let inside = trimmed[open_idx + 1..trimmed.len() - 1].trim();
            if !food_part.is_empty() {
                if starts_with_negative_qty(inside) {
                    let after_sign = inside.strip_prefix('-').or_else(|| inside.strip_prefix('−')).unwrap_or("");
                    if let Some((_, after_qty)) = parse_leading_number(after_sign) {
                        let aqt = after_qty.trim();
                        let valid_tail = aqt.is_empty()
                            || parse_leading_unit(aqt).is_some_and(|(_, rem)| rem.trim().is_empty());
                        if valid_tail {
                            return Some(ClauseParsed {
                                qty: None,
                                unit: None,
                                food_query: String::new(),
                                invalid_qty: true,
                            });
                        }
                    }
                }
                if let Some((qty, after_qty)) = parse_leading_number(inside) {
                    let after_qty_trimmed = after_qty.trim();
                    if after_qty_trimmed.is_empty() {
                        if qty <= 0.0 || !qty.is_finite() {
                            return Some(ClauseParsed {
                                qty: None,
                                unit: None,
                                food_query: String::new(),
                                invalid_qty: true,
                            });
                        }
                        return Some(ClauseParsed {
                            qty: Some(qty),
                            unit: None,
                            food_query: food_part.to_string(),
                            invalid_qty: false,
                        });
                    }
                    if let Some((unit, rem)) = parse_leading_unit(after_qty_trimmed) {
                        if rem.trim().is_empty() {
                            if qty <= 0.0 || !qty.is_finite() {
                                return Some(ClauseParsed {
                                    qty: None,
                                    unit: None,
                                    food_query: String::new(),
                                    invalid_qty: true,
                                });
                            }
                            return Some(ClauseParsed {
                                qty: Some(qty),
                                unit: Some(unit),
                                food_query: food_part.to_string(),
                                invalid_qty: false,
                            });
                        }
                    }
                }
            }
        }
    }

    // Case B: trailing "x2" / "x 3" / "220g" / "220 g" / "2 tbsp" / "6 fl oz"
    // Scan candidate split points at whitespace/dash boundaries from right to left.
    // Do NOT treat '-' directly preceding a digit after whitespace (e.g. "chicken -100g") as a separator.
    let mut split_indices: Vec<usize> = Vec::new();
    let mut prev_was_ws = false;
    for (idx, ch) in trimmed.char_indices() {
        if ch.is_whitespace() {
            if !prev_was_ws {
                split_indices.push(idx);
            }
            prev_was_ws = true;
        } else {
            if ch == '-' {
                let next_is_num = starts_with_negative_qty(&trimmed[idx..]);
                if !(prev_was_ws && next_is_num) {
                    split_indices.push(idx);
                }
            }
            prev_was_ws = false;
        }
    }
    split_indices.reverse();

    for idx in split_indices.into_iter().take(4) {
        let left = trimmed[..idx].trim_end_matches(|c: char| c.is_whitespace() || c == '-').trim();
        let right = trimmed[idx..].trim_start_matches(|c: char| c.is_whitespace()).trim();
        if left.is_empty() || right.is_empty() {
            continue;
        }
        let right_no_sep = if right.starts_with('-') && !starts_with_negative_qty(right) {
            right.trim_start_matches(|c: char| c == '-' || c.is_whitespace()).trim()
        } else {
            right
        };
        if right_no_sep.is_empty() {
            continue;
        }
        if let Some(x_num) = right_no_sep
            .strip_prefix('x')
            .or_else(|| right_no_sep.strip_prefix('X'))
            .or_else(|| right_no_sep.strip_prefix('×'))
        {
            if let Ok(q) = x_num.trim().parse::<f64>() {
                if q > 0.0 && q.is_finite() {
                    return Some(ClauseParsed {
                        qty: Some(q),
                        unit: None,
                        food_query: left.to_string(),
                        invalid_qty: false,
                    });
                } else {
                    return Some(ClauseParsed {
                        qty: None,
                        unit: None,
                        food_query: String::new(),
                        invalid_qty: true,
                    });
                }
            }
        }
        // Only accept numeric-led trailing tokens (avoid treating "2%" in "cottage cheese 2%" as qty)
        if right_no_sep.ends_with('%') {
            continue;
        }
        if starts_with_negative_qty(right_no_sep) {
            let after_sign = right_no_sep
                .strip_prefix('-')
                .or_else(|| right_no_sep.strip_prefix('−'))
                .unwrap_or("");
            if let Some((qty, after_qty)) = parse_leading_number(after_sign) {
                let aq = after_qty.trim();
                let valid_tail = (aq.is_empty() && qty <= 24.0)
                    || parse_leading_unit(aq).is_some_and(|(_, rem)| rem.trim().is_empty());
                if valid_tail {
                    return Some(ClauseParsed {
                        qty: None,
                        unit: None,
                        food_query: String::new(),
                        invalid_qty: true,
                    });
                }
            }
            continue;
        }
        if right_no_sep
            .chars()
            .next()
            .is_some_and(|c| c.is_ascii_digit() || unicode_fraction_value(c).is_some())
        {
            if let Some((qty, after_qty)) = parse_leading_number(right_no_sep) {
                let aq = after_qty.trim();
                if aq.is_empty() {
                    if qty <= 0.0 || !qty.is_finite() {
                        return Some(ClauseParsed {
                            qty: None,
                            unit: None,
                            food_query: String::new(),
                            invalid_qty: true,
                        });
                    }
                    if qty <= 24.0 {
                        return Some(ClauseParsed {
                            qty: Some(qty),
                            unit: None,
                            food_query: left.to_string(),
                            invalid_qty: false,
                        });
                    }
                }
                if let Some((unit, rem)) = parse_leading_unit(aq) {
                    if rem.trim().is_empty() {
                        if qty <= 0.0 || !qty.is_finite() {
                            return Some(ClauseParsed {
                                qty: None,
                                unit: None,
                                food_query: String::new(),
                                invalid_qty: true,
                            });
                        }
                        return Some(ClauseParsed {
                            qty: Some(qty),
                            unit: Some(unit),
                            food_query: left.to_string(),
                            invalid_qty: false,
                        });
                    }
                }
            }
        }
    }

    None
}

fn strip_trailing_ascii_word<'a>(s: &'a str, word: &str) -> Option<&'a str> {
    if s.len() < word.len() {
        return None;
    }
    let cut = s.len() - word.len();
    if !s.is_char_boundary(cut) || !s.as_bytes()[cut..].eq_ignore_ascii_case(word.as_bytes()) {
        return None;
    }
    let before = &s[..cut];
    if before.chars().next_back().is_some_and(|c| c.is_whitespace()) {
        Some(before.trim_end())
    } else {
        None
    }
}

fn strip_trailing_placement_modifiers(s: &str) -> &str {
    let mut cur = s.trim();
    loop {
        let base = cur
            .trim_end_matches(|c: char| matches!(c, '.' | '!' | ','))
            .trim_end();
        if let Some(before_top) = strip_trailing_ascii_word(base, "top") {
            if let Some(before_on) = strip_trailing_ascii_word(before_top, "on") {
                if !before_on.is_empty() {
                    cur = before_on;
                    continue;
                }
            }
        }
        if let Some(before_side) = strip_trailing_ascii_word(base, "side") {
            if let Some(before_the) = strip_trailing_ascii_word(before_side, "the") {
                if let Some(before_on) = strip_trailing_ascii_word(before_the, "on") {
                    if !before_on.is_empty() {
                        cur = before_on;
                        continue;
                    }
                }
            }
        }
        break;
    }
    cur
}

fn parse_clause(clause: &str) -> ClauseParsed {
    let s = strip_leading_decor_symbols(strip_trailing_placement_modifiers(clause.trim()));

    // Reject negative leading quantities (e.g. "-5 eggs", "-100g rice", "-½ avocado") cleanly as unmatched
    if starts_with_negative_qty(s) {
        return ClauseParsed {
            qty: None,
            unit: None,
            food_query: String::new(),
            invalid_qty: true,
        };
    }

    if let Some((qty, after_qty)) = parse_leading_number(s) {
        // Reject zero / non-finite / div-by-zero quantities ("0g chicken", "0 eggs", "0/0g chicken")
        if qty <= 0.0 || !qty.is_finite() {
            return ClauseParsed {
                qty: None,
                unit: None,
                food_query: String::new(),
                invalid_qty: true,
            };
        }
        // Try parsing a unit right after the number, ONLY if food words remain after the unit!
        if let Some((unit, after_unit)) = parse_leading_unit(after_qty) {
            let cleaned_food = strip_leading_articles(after_unit).trim();
            if cleaned_food.chars().any(|c| c.is_alphanumeric()) {
                return ClauseParsed {
                    qty: Some(qty),
                    unit: Some(unit),
                    food_query: cleaned_food.to_string(),
                    invalid_qty: false,
                };
            }
        }

        let cleaned_food = strip_leading_articles(after_qty).trim();
        if !cleaned_food.is_empty() {
            return ClauseParsed {
                qty: Some(qty),
                unit: None,
                food_query: cleaned_food.to_string(),
                invalid_qty: false,
            };
        }
    }

    // Check size/unit without explicit number at start: e.g. "medium banana", "large egg", "cup of oats"
    if let Some((unit, after_unit)) = parse_leading_unit(s) {
        let after_trimmed = after_unit.trim_start();
        let has_of = strip_ascii_prefix_ci(after_trimmed, "of").is_some_and(|after| {
            after.chars().next().is_some_and(|c| c.is_whitespace()) && !after.trim_start().is_empty()
        });
        let is_size = matches!(unit, ParsedUnit::Piece(PieceSize::Small | PieceSize::Medium | PieceSize::Large));
        if is_size || has_of {
            let cleaned_food = strip_leading_articles(after_trimmed).trim();
            if !cleaned_food.is_empty() {
                return ClauseParsed {
                    qty: Some(1.0),
                    unit: Some(unit),
                    food_query: cleaned_food.to_string(),
                    invalid_qty: false,
                };
            }
        }
    }

    // Fallback: trailing quantity + unit (e.g. "chicken breast 220g")
    if let Some(trailing) = parse_trailing_qty_unit(s) {
        return trailing;
    }

    ClauseParsed {
        qty: None,
        unit: None,
        food_query: s.to_string(),
        invalid_qty: false,
    }
}

/// Resolves everyday natural-language food shorthands to exact staple names.
fn resolve_core_alias(candidate: &str, orig_cleaned: &str) -> Option<&'static str> {
    let cleaned = orig_cleaned;
    match candidate {
        "egg" | "eggs" | "whole egg" | "whole eggs" | "large egg" | "large eggs"
        | "scrambled egg" | "scrambled eggs" | "poached egg" | "poached eggs"
        | "fried egg" | "fried eggs" => {
            if cleaned.contains("boiled") {
                Some("Whole Large Egg (Boiled)")
            } else {
                Some("Whole Large Egg (Raw)")
            }
        }
            "boiled egg" | "boiled eggs" | "hard boiled egg" | "hard boiled eggs" => {
                Some("Whole Large Egg (Boiled)")
            }
            "egg white" | "egg whites" | "liquid egg whites" => {
                Some("Egg Whites (Liquid, Cartoned)")
            }
            "oats" | "rolled oats" | "dry oats" | "old fashioned oats" | "quick oats" => {
                Some("Rolled Oats (Dry)")
            }
            "steel cut oats" | "steel-cut oats" => Some("Steel-Cut Oats (Dry)"),
            "oatmeal" | "cooked oats" | "cooked oatmeal" | "porridge" => {
                Some("Oatmeal (Cooked, Plain)")
            }
            "chicken" | "chicken breast" | "chicken breasts" | "cooked chicken"
            | "cooked chicken breast" | "boneless chicken breast" => {
                if cleaned.contains("raw") {
                    Some("Chicken Breast (Boneless, Raw)")
                } else {
                    Some("Chicken Breast (Grilled, Cooked)")
                }
            }
            "raw chicken" | "raw chicken breast" => Some("Chicken Breast (Boneless, Raw)"),
            "chicken thigh" | "chicken thighs" => Some("Chicken Thigh (Skinless, Raw)"),
            "rice" | "white rice" | "cooked rice" | "cooked white rice" => {
                if cleaned.contains("dry") || cleaned.contains("uncooked") {
                    Some("White Rice (Jasmine, Dry)")
                } else {
                    Some("White Rice (Cooked, Japanese Short Grain)")
                }
            }
            "jasmine rice" | "cooked jasmine rice" => {
                if cleaned.contains("dry") || cleaned.contains("uncooked") {
                    Some("White Rice (Jasmine, Dry)")
                } else {
                    Some("Jasmine Rice (Cooked, Chinese)")
                }
            }
            "basmati rice" | "cooked basmati rice" => {
                if cleaned.contains("dry") || cleaned.contains("uncooked") {
                    Some("Basmati Rice (White, Dry)")
                } else {
                    Some("Basmati Rice (Cooked)")
                }
            }
            "brown rice" => Some("Brown Rice (Dry)"),
            "milk" | "whole milk" | "cows milk" | "dairy milk" => Some("Whole Milk (3.25% Fat)"),
            "almond milk" | "unsweetened almond milk" => Some("Almond Milk (Unsweetened)"),
            "oat milk" => Some("Oat Milk (Barista Edition)"),
            "whey" | "whey protein" | "whey isolate" | "whey protein isolate"
            | "protein powder" | "protein shake" | "chocolate whey" | "vanilla whey" => {
                Some("Protein Powder (Whey Isolate)")
            }
            "olive oil" | "extra virgin olive oil" | "evoo" => Some("Olive Oil (Extra Virgin)"),
            "peanut butter" | "creamy peanut butter" | "crunchy peanut butter"
            | "natural peanut butter" | "pb" => Some("Peanut Butter (Creamy)"),
            "banana" | "bananas" => Some("Banana (Raw)"),
            "apple" | "apples" | "gala apple" => Some("Apple, Gala (Raw, with skin)"),
            "honeycrisp" | "honeycrisp apple" => Some("Apple, Honeycrisp (Raw, with skin)"),
            "avocado" | "avocados" | "hass avocado" => Some("Avocado (Hass, Raw)"),
            "greek yogurt" | "nonfat greek yogurt" | "0% greek yogurt" | "yogurt" => {
                Some("Plain Greek Yogurt (Nonfat)")
            }
            "skyr" | "icelandic skyr" => Some("Icelandic Skyr (Plain, Nonfat)"),
            "cottage cheese" => Some("Cottage Cheese (2% Milkfat)"),
            "sourdough" | "sourdough bread" | "sourdough toast" => {
                Some("Sourdough Bread (Artisan Sliced)")
            }
            "bread" | "toast" | "whole wheat bread" | "whole grain bread" | "whole wheat toast" => {
                Some("Whole Grain Bread (100% Sliced)")
            }
            "white bread" | "white toast" => Some("White Bread (Generic sliced)"),
            "tortilla" | "tortillas" | "wrap" | "wraps" | "whole wheat tortilla"
            | "whole wheat wrap" => Some("Whole Wheat Tortilla / Wrap"),
            "corn tortilla" | "corn tortillas" => Some("Corn Tortilla"),
            "salmon" | "atlantic salmon" | "cooked salmon" | "salmon fillet" => {
                if cleaned.contains("raw") {
                    Some("Atlantic Salmon (Raw)")
                } else {
                    Some("Atlantic Salmon (Grilled, Cooked)")
                }
            }
            "tuna" | "canned tuna" => Some("Canned Tuna (In water, drained)"),
            "cod" | "atlantic cod" => Some("Atlantic Cod (Baked, Cooked)"),
            "shrimp" | "prawns" | "cooked shrimp" => Some("Shrimp (Cooked, Peeled)"),
            "steak" | "sirloin" | "sirloin steak" | "top sirloin" => {
                Some("Top Sirloin Steak (Lean, Grilled)")
            }
            "ribeye" | "ribeye steak" => Some("Ribeye Steak (Grilled, Cooked)"),
            "ground beef" | "lean ground beef" | "beef" => Some("Lean Ground Beef (90/10, Raw)"),
            "ground turkey" => Some("Ground Turkey (Lean 93/7, Raw)"),
            "turkey" | "deli turkey" | "turkey breast" => Some("Turkey Breast (Deli sliced)"),
            "pork" | "pork tenderloin" => Some("Pork Tenderloin (Roasted, Lean)"),
            "bacon" => Some("Bacon (Pork, Cooked)"),
            "broccoli" => Some("Broccoli (Raw)"),
            "spinach" | "baby spinach" => Some("Spinach (Raw)"),
            "kale" => Some("Kale (Raw)"),
            "sweet potato" | "sweet potatoes" => Some("Sweet Potato (Baked)"),
            "potato" | "potatoes" | "russet potato" => Some("Potato, Russet (Baked)"),
            "boiled potato" | "boiled potatoes" => Some("White Potatoes (Boiled, without skin)"),
            "blueberries" | "blueberry" | "berries" => Some("Blueberries (Raw)"),
            "strawberries" | "strawberry" => Some("Strawberries (Raw)"),
            "raspberries" | "raspberry" => Some("Raspberries (Raw)"),
            "blackberries" | "blackberry" => Some("Blackberries (Raw)"),
            "orange" | "oranges" => Some("Orange, Navel (Raw)"),
            "almonds" | "almond" => Some("Whole Almonds (Raw)"),
            "walnuts" | "walnut" => Some("Walnuts (English, Halves)"),
            "cashews" | "cashew" => Some("Cashews (Roasted, Dry)"),
            "peanuts" | "peanut" => Some("Peanuts (Roasted, Unsalted)"),
            "chia" | "chia seeds" => Some("Chia Seeds (Dry)"),
            "flax" | "flax seeds" | "ground flax" => Some("Flax Seeds (Milled/Ground)"),
            "pumpkin seeds" | "pepitas" => Some("Pumpkin Seeds / Pepitas (Raw, Dried)"),
            "hemp hearts" | "hemp seeds" => Some("Hemp Hearts (Shelled Hemp Seeds)"),
            "tofu" | "firm tofu" => Some("Tofu, Extra Firm (Raw)"),
            "edamame" => Some("Edamame (Boiled, Shelled)"),
            "lentils" | "cooked lentils" => Some("Lentils, Green/Brown (Cooked)"),
            "black beans" => Some("Black Beans (Canned, Drained)"),
            "chickpeas" | "garbanzo beans" => Some("Garbanzo Beans / Chickpeas (Cooked)"),
            "quinoa" => Some("Quinoa (Dry)"),
            "cheddar" | "cheddar cheese" | "cheese" => Some("Cheddar Cheese (Full Fat)"),
            "mozzarella" => Some("Mozzarella Cheese (Part Skim)"),
            "feta" | "feta cheese" => Some("Feta Cheese (Greek, Block)"),
            "butter" => Some("Butter (Salted, Sweet Cream)"),
            "honey" => Some("Honey (Pure Wildflower)"),
            "dark chocolate" => Some("Dark Chocolate (70% Cacao)"),
            "rice cakes" | "rice cake" => Some("Rice Cakes (Plain, Brown Rice)"),
            "dates" | "medjool dates" | "date" => Some("Medjool Dates (Pitted)"),
        "latte" | "cafe latte" => Some("Café Latte (Whole Milk, Unsweetened)"),
        _ => None,
    }
}

fn resolve_regional_alias(candidate: &str) -> Option<&'static str> {
    crate::staples::resolve_indian_alias(candidate)
        .or_else(|| crate::staples::resolve_world_alias(candidate))
}

fn strip_prep_adjectives(cleaned: &str) -> String {
    cleaned
        .split_whitespace()
        .filter(|&w| {
            !matches!(
                w,
                "fresh"
                    | "organic"
                    | "steamed"
                    | "roasted"
                    | "baked"
                    | "grilled"
                    | "fried"
                    | "scrambled"
                    | "poached"
                    | "sliced"
                    | "chopped"
                    | "diced"
                    | "plain"
            )
        })
        .collect::<Vec<_>>()
        .join(" ")
}

fn cand_matches_all_words(q_words: &[String], cand: &CandidateFields) -> bool {
    !q_words.is_empty()
        && q_words.iter().all(|qw| {
            cand.name_words
                .iter()
                .any(|nw| nw == qw || nw.starts_with(qw.as_str()) || qw.starts_with(nw.as_str()))
                || cand
                    .alias_words
                    .iter()
                    .any(|aw| aw == qw || aw.starts_with(qw.as_str()) || qw.starts_with(aw.as_str()))
        })
}

fn find_staple_by_exact_name(exact_name: &str) -> Option<Value> {
    with_staple_index(|index| {
        index
            .iter()
            .find(|entry| {
                entry
                    .value
                    .get("name")
                    .and_then(|v| v.as_str())
                    .is_some_and(|n| n.eq_ignore_ascii_case(exact_name))
            })
            .map(|e| e.value.clone())
    })
}

fn find_staple_scored_by_exact_name(
    exact_name: &str,
    pq: &PreparedQuery<'_>,
) -> Option<(i32, Value)> {
    with_staple_index(|index| {
        index
            .iter()
            .find(|entry| {
                entry
                    .value
                    .get("name")
                    .and_then(|v| v.as_str())
                    .is_some_and(|n| n.eq_ignore_ascii_case(exact_name))
            })
            .map(|e| {
                let sc = score_candidate_prepared(pq, &e.fields).max(28);
                (sc, e.value.clone())
            })
    })
}

fn find_strong_stripped_staple(
    stripped: &str,
    stripped_words: &[String],
    pq: &PreparedQuery<'_>,
) -> Option<(i32, Value)> {
    with_staple_index(|index| {
        let mut best: Option<(i32, usize, usize)> = None;
        for (idx, entry) in index.iter().enumerate() {
            let sc = score_candidate_prepared(pq, &entry.fields);
            if sc > 0 {
                let replace = match best {
                    None => true,
                    Some((bsc, blen, _)) => {
                        sc > bsc || (sc == bsc && entry.fields.name_char_len < blen)
                    }
                };
                if replace {
                    best = Some((sc, entry.fields.name_char_len, idx));
                }
            }
        }
        best.and_then(|(sc, _, idx)| {
            let f = &index[idx].fields;
            let ok = sc >= 90
                && (f.name_folded.starts_with(stripped)
                    || f.aliases_folded
                        .iter()
                        .any(|a| a == stripped || a.starts_with(stripped))
                    || cand_matches_all_words(stripped_words, f));
            ok.then(|| (sc, index[idx].value.clone()))
        })
    })
}

fn match_food_item(raw_query: &str, extra_foods: &[Value]) -> Option<Value> {
    let trimmed = raw_query.trim();
    if trimmed.is_empty() {
        return None;
    }

    let (normalized, _) = normalize_query_text(trimmed);
    let q_folded = fold_diacritics(&normalized);
    if !has_at_least_two_chars(&q_folded) {
        return None;
    }
    let mut q_words: Vec<String> = dedup_query_words(&q_folded);
    if q_words.is_empty() {
        q_words.push(q_folded.clone());
    }

    let cleaned = q_folded
        .trim()
        .trim_matches(|c: char| !c.is_alphanumeric())
        .trim();
    let q_match = if has_at_least_two_chars(cleaned) {
        cleaned
    } else {
        q_folded.as_str()
    };
    let prep_match = PreparedQuery::new(q_match, &q_words);

    // Stage 1: Score `extra_foods` (custom packs + saved meals) first!
    let mut best_extra: Option<(i32, usize, bool, &Value)> = None;
    if !extra_foods.is_empty() {
        let prep_folded_opt = (q_match != q_folded.as_str())
            .then(|| PreparedQuery::new(&q_folded, &q_words));
        for food in extra_foods {
            let cand = CandidateFields::from_value(food);
            let sc = match &prep_folded_opt {
                Some(pf) => score_candidate_prepared(pf, &cand)
                    .max(score_candidate_prepared(&prep_match, &cand)),
                None => score_candidate_prepared(&prep_match, &cand),
            };
            if sc > 0 {
                let all_words_hit = cand_matches_all_words(&q_words, &cand);
                let replace = match best_extra {
                    None => true,
                    Some((best_sc, best_len, _, _)) => {
                        sc > best_sc || (sc == best_sc && cand.name_char_len < best_len)
                    }
                };
                if replace {
                    best_extra = Some((sc, cand.name_char_len, all_words_hit, food));
                }
            }
        }
    }

    // If `extra_foods` has an exact match, return it immediately!
    if let Some((_, _, _, ef)) = best_extra {
        let ef_name = fold_diacritics(ef.get("name").and_then(|v| v.as_str()).unwrap_or("").trim());
        if ef_name == q_folded || ef_name == q_match {
            return Some(ef.clone());
        }
    }

    // Stage 2: Unstripped exact alias lookup
    // Core aliases keep priority 220 (mirrored in JS fallback); Indian/World aliases use
    // exact score_candidate scoring so custom extraFoods collisions resolve identically in fallback.
    let stage2_hit: Option<(i32, Value)> = if let Some(st) =
        resolve_core_alias(cleaned, cleaned).and_then(find_staple_by_exact_name)
    {
        Some((220, st))
    } else if let Some(target) = resolve_regional_alias(cleaned) {
        find_staple_scored_by_exact_name(target, &prep_match)
    } else {
        None
    };

    let (best_staple_score, best_staple_val) = if let Some((sc, st)) = stage2_hit {
        (sc, Some(st))
    } else {
        // Stage 3: Strong direct staple match in STAPLE_INDEX BEFORE adjective stripping
        // (protects "fried rice", "roasted chana", "steamed momos", "baked beans", etc.)
        let (strong_direct, best_direct, direct_all_words_matched) = with_staple_index(|index| {
            let mut best: Option<(i32, usize, usize)> = None;
            for (idx, entry) in index.iter().enumerate() {
                let sc = score_candidate_prepared(&prep_match, &entry.fields);
                if sc > 0 {
                    let replace = match best {
                        None => true,
                        Some((bsc, blen, _)) => {
                            sc > bsc || (sc == bsc && entry.fields.name_char_len < blen)
                        }
                    };
                    if replace {
                        best = Some((sc, entry.fields.name_char_len, idx));
                    }
                }
            }
            let all_matched = best
                .is_some_and(|(_, _, idx)| cand_matches_all_words(&q_words, &index[idx].fields));
            let strong = best.and_then(|(sc, _, idx)| {
                let f = &index[idx].fields;
                let is_strong = sc >= 180
                    || (sc >= 90
                        && (f.name_folded.starts_with(q_match)
                            || f.aliases_folded
                                .iter()
                                .any(|a| a == q_match || a.starts_with(q_match))))
                    || (q_match.contains(' ')
                        && sc >= 150
                        && (f.name_folded.contains(q_match)
                            || f.aliases_folded.iter().any(|a| a.contains(q_match))));
                is_strong.then(|| (sc, index[idx].value.clone()))
            });
            let direct_val = best.map(|(sc, _, idx)| (sc, index[idx].value.clone()));
            (strong, direct_val, all_matched)
        });

        if let Some((sc, st)) = strong_direct {
            (sc, Some(st))
        } else {
            // Stage 4: Adjective-stripped lookup (only when extra_foods didn't match all unstripped words)
            let extra_has_strong_unstripped = best_extra
                .is_some_and(|(extra_sc, _, all_words_hit, _)| all_words_hit && extra_sc >= 90);
            let stripped = strip_prep_adjectives(cleaned);
            let stripped_hit: Option<(i32, Value)> =
                if !extra_has_strong_unstripped && !stripped.is_empty() && stripped != cleaned {
                    if let Some(st) =
                        resolve_core_alias(&stripped, cleaned).and_then(find_staple_by_exact_name)
                    {
                        Some((220, st))
                    } else if !direct_all_words_matched {
                        let mut stripped_words: Vec<String> = dedup_query_words(&stripped);
                        if stripped_words.is_empty() && has_at_least_two_chars(&stripped) {
                            stripped_words.push(stripped.clone());
                        }
                        if stripped_words.is_empty() {
                            None
                        } else {
                            let prep_stripped = PreparedQuery::new(&stripped, &stripped_words);
                            if let Some(target) = resolve_regional_alias(&stripped) {
                                find_staple_scored_by_exact_name(target, &prep_stripped)
                            } else {
                                find_strong_stripped_staple(&stripped, &stripped_words, &prep_stripped)
                            }
                        }
                    } else {
                        None
                    }
                } else {
                    None
                };

            if let Some((sc, st)) = stripped_hit {
                (sc, Some(st))
            } else {
                // Stage 5: Cooking-word-filtered fuzzy fallback (uses filtered folded query when direct didn't match all words)
                let best_filtered = if direct_all_words_matched {
                    None
                } else {
                    let filtered_words: Vec<String> = q_words
                        .iter()
                        .filter(|w| {
                            !matches!(
                                w.as_str(),
                                "cooked"
                                    | "fresh"
                                    | "organic"
                                    | "steamed"
                                    | "roasted"
                                    | "grilled"
                                    | "raw"
                            )
                        })
                        .cloned()
                        .collect();
                    if filtered_words.is_empty() || filtered_words.len() == q_words.len() {
                        None
                    } else {
                        let active_folded = filtered_words.join(" ");
                        let prep_filtered = PreparedQuery::new(&active_folded, &filtered_words);
                        with_staple_index(|index| {
                            let mut best: Option<(i32, usize, usize)> = None;
                            for (idx, entry) in index.iter().enumerate() {
                                let sc = score_candidate_prepared(&prep_filtered, &entry.fields);
                                if sc > 0 {
                                    let replace = match best {
                                        None => true,
                                        Some((bsc, blen, _)) => {
                                            sc > bsc
                                                || (sc == bsc && entry.fields.name_char_len < blen)
                                        }
                                    };
                                    if replace {
                                        best = Some((sc, entry.fields.name_char_len, idx));
                                    }
                                }
                            }
                            best.map(|(sc, _, idx)| (sc, index[idx].value.clone()))
                        })
                    }
                };

                match (best_direct, best_filtered) {
                    (Some((ds, dv)), Some((fs, fv))) => {
                        if ds >= fs {
                            (ds, Some(dv))
                        } else {
                            (fs, Some(fv))
                        }
                    }
                    (Some((ds, dv)), None) => (ds, Some(dv)),
                    (None, Some((fs, fv))) => (fs, Some(fv)),
                    (None, None) => (0, None),
                }
            }
        }
    };

    // Prefer `extra_foods` when it matches all query words or beats staple score
    if let Some((extra_sc, _, all_words_hit, ef)) = best_extra {
        if best_staple_val.is_none()
            || (all_words_hit && extra_sc + 100 >= best_staple_score)
            || extra_sc >= best_staple_score
        {
            return Some(ef.clone());
        }
    }

    // Require minimum meaningful fuzzy score so total gibberish returns None (`matched: false`)
    if best_staple_score >= 28 {
        best_staple_val
    } else {
        best_extra.and_then(|(sc, _, _, ef)| (sc >= 28).then(|| ef.clone()))
    }
}

/// Extracts `(count, rest_lower)` from a food's `servingLabel` like `"2 tbsp"`, `"1/2 cup dry"`,
/// `"3/4 cup (170 g)"`, `"1/2 medium"`, `"2 slices"`, `"2 steamed idlis (80 g)"`.
fn extract_label_unit_multiplier(serving_label: &str, unit_keywords: &[&str]) -> Option<f64> {
    let lbl = serving_label.trim();
    if lbl.is_empty() {
        return None;
    }
    let lbl_lower = lbl.to_ascii_lowercase();

    // Check parenthesized secondary label too, e.g. "2 oz (4 slices)" or "6 tbsp (3 whites)"
    let mut segments = vec![lbl];
    if let (Some(o), Some(c)) = (lbl.find('('), lbl.rfind(')')) {
        if c > o + 1 {
            segments.push(lbl[o + 1..c].trim());
        }
    }

    for seg in segments {
        if let Some((count, rem)) = parse_leading_number(seg) {
            if count > 0.0 {
                let rem_l = rem.trim().to_ascii_lowercase();
                let before_paren = rem_l.split('(').next().unwrap_or(&rem_l);
                let mut words = before_paren
                    .split(|ch: char| !ch.is_alphabetic())
                    .filter(|w| !w.is_empty());
                let first_w = words.next().unwrap_or("");
                if unit_keywords.iter().any(|&kw| first_w == kw) {
                    return Some(count);
                }
                // Allow 1 modifier word (e.g. "2 steamed idlis", "2 chicken tacos"),
                // while NEVER skipping past weight/volume units (preserves "12 fl oz cup" -> 1.0).
                let is_measure_unit = matches!(
                    first_w,
                    "g" | "gm" | "gms" | "gram" | "grams" | "kg" | "ml" | "l" | "oz" | "fl" | "lb" | "lbs"
                );
                if !is_measure_unit {
                    if let Some(second_w) = words.next() {
                        if unit_keywords.iter().any(|&kw| second_w == kw) {
                            return Some(count);
                        }
                    }
                }
            }
        }
    }

    // Fallback: keyword present without leading count means 1
    if unit_keywords.iter().any(|&kw| {
        lbl_lower
            .split(|ch: char| !ch.is_alphabetic())
            .any(|w| w == kw)
    }) {
        return Some(1.0);
    }
    None
}

fn smart_cup_density_grams(food: &Value) -> f64 {
    let name = food
        .get("name")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    let kind = food
        .get("type")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    let unit = food
        .get("servingUnit")
        .and_then(|v| v.as_str())
        .unwrap_or("g")
        .to_ascii_lowercase();

    if unit == "ml" {
        return 240.0;
    }
    if (name.contains("steel-cut") || name.contains("steel cut"))
        && name.contains("oat")
        && !name.contains("cooked")
    {
        return 160.0;
    }
    if (name.contains("oat") || name.contains("granola") || name.contains("cereal"))
        && !name.contains("cooked")
        && !name.contains("milk")
    {
        return 80.0;
    }
    if (name.contains("spinach") || name.contains("kale") || name.contains("lettuce") || name.contains("arugula"))
        && !name.contains("dip")
        && !name.contains("cream")
        && !name.contains("soup")
        && !name.contains("sauce")
        && !name.contains("cooked")
    {
        return 30.0;
    }
    if name.contains("berry")
        || name.contains("berries")
        || name.contains("blueberr")
        || name.contains("strawberr")
        || name.contains("raspberr")
        || name.contains("blackberr")
        || name.contains("grape")
        || name.contains("cherry")
        || name.contains("cherries")
    {
        return 150.0;
    }
    if (name.contains("rice")
        || name.contains("quinoa")
        || name.contains("lentil")
        || name.contains("bean")
        || name.contains("chickpea")
        || name.contains("pasta")
        || name.contains("noodle")
        || name.contains("poha")
        || name.contains("upma")
        || name.contains("pulao")
        || name.contains("biryani")
        || name.contains("khichdi")
        || name.contains("pongal"))
        && !name.contains("dry")
        && !name.contains("cake")
    {
        return 185.0;
    }
    if name.contains("dal")
        || name.contains("sambar")
        || name.contains("rasam")
        || name.contains("rajma")
        || name.contains("chole")
        || name.contains("curry")
    {
        return 210.0;
    }
    if name.contains("rice") || name.contains("quinoa") || name.contains("lentil") {
        return 180.0;
    }
    if kind == "vegetable" || name.contains("broccoli") || name.contains("cauliflower") || name.contains("carrot") {
        return 100.0;
    }
    if name.contains("butter") && (name.contains("almond") || name.contains("peanut") || name.contains("cashew") || name.contains("sunflower") || name.contains("tahini")) {
        return 250.0;
    }
    if (kind == "nuts/seeds" || name.contains("almond") || name.contains("walnut") || name.contains("whey"))
        && !name.contains("milk")
        && !name.contains("butter")
        && !name.contains("flour")
    {
        return 120.0;
    }
    if kind == "meat" || kind == "seafood" || name.contains("chicken") || name.contains("tofu") {
        return 140.0;
    }
    240.0
}

fn smart_piece_grams(food: &Value) -> Option<f64> {
    let name = food
        .get("name")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_ascii_lowercase();

    if name.contains("egg white") {
        Some(31.0)
    } else if name.contains("egg")
        && !name.contains("noodle")
        && !name.contains("plant")
        && !name.contains("roll")
        && !name.contains("nog")
        && !name.contains("salad")
        && !name.contains("fried rice")
    {
        Some(50.0)
    } else if name.contains("banana") && !name.contains("bread") && !name.contains("chip") {
        Some(118.0)
    } else if (name.contains("apple")
        && !name.contains("pineapple")
        && !name.contains("sauce")
        && !name.contains("pie")
        && !name.contains("juice")
        && !name.contains("cider")
        && !name.contains("butter")
        && !name.contains("vinegar")
        && !name.contains("crisp")
        && !name.contains("strudel"))
        || name
            .split(|c: char| !c.is_alphanumeric())
            .any(|w| w == "pear" || w == "pears")
    {
        Some(182.0)
    } else if name.contains("avocado") && !name.contains("oil") {
        Some(136.0)
    } else if (name.contains("orange") || name.contains("peach"))
        && !name.contains("juice")
        && !name.contains("marmalade")
        && !name.contains("soda")
        && !name.contains("chicken")
        && !name.contains("cobbler")
        && !name.contains("jam")
    {
        Some(145.0)
    } else if name.contains("kiwi") {
        Some(69.0)
    } else if name.contains("date") {
        Some(24.0)
    } else if name.contains("chicken breast") {
        Some(170.0)
    } else if name.contains("chicken thigh") {
        Some(115.0)
    } else if name.contains("tortilla") || name.contains("wrap") {
        Some(45.0)
    } else if name.contains("bread") || name.contains("toast") {
        Some(38.0)
    } else if name.contains("almond") && !name.contains("milk") && !name.contains("butter") && !name.contains("flour") {
        Some(1.2)
    } else {
        None
    }
}

fn f64_field(food: &Value, key: &str) -> f64 {
    match food.get(key) {
        Some(Value::Number(n)) => n.as_f64().unwrap_or(0.0),
        Some(Value::String(s)) => s.trim().parse::<f64>().unwrap_or(0.0),
        _ => 0.0,
    }
}

// Deduplicated countable keywords (intentionally excludes "cup"/"cups"/"tbsp"/"tsp"
// so fractional-cup staples like Cottage Cheese "1/2 cup" are never divided on bare counts).
const COUNTABLE_KWS: &[&str] = &[
    // Core
    "small", "medium", "large", "fruit", "piece", "pieces", "pc", "pcs",
    "slice", "slices", "breast", "fillet", "steak", "wrap", "wraps",
    "tortilla", "tortillas", "date", "dates", "clove", "cloves",
    "spear", "spears", "patty", "patties", "cake", "cakes",
    "waffle", "waffles", "biscuit", "biscuits", "pepper", "peppers",
    "can", "cans", "tin", "tins", "scoop", "scoops", "whites",
    "bowl", "bowls", "plate", "plates",
    // Indian & South Asian
    "roti", "rotis", "chapati", "chapatis", "phulka", "phulkas",
    "paratha", "parathas", "parotta", "parottas", "porotta", "porottas",
    "pathiri", "pathiris", "orotti", "orottis", "kutty", "kutties",
    "naan", "naans", "kulcha", "kulchas", "bhatura", "bhaturas", "bhature",
    "poori", "pooris", "puri", "puris", "thepla", "theplas",
    "bhakri", "bhakris", "luchi", "luchis", "appam", "appams",
    "idli", "idlis", "dosa", "dosas", "vada", "vadas", "uttapam", "uttapams",
    "samosa", "samosas", "kachori", "kachoris", "pakora", "pakoras",
    "bajji", "bajjis", "bonda", "bondas", "puff", "puffs", "cutlet", "cutlets",
    "ada", "adas", "peda", "pedas",
    "ladoo", "ladoos", "laddu", "laddus", "barfi", "jalebi", "jalebis",
    "jamun", "jamuns", "rasgulla", "rasgullas", "papad", "papads", "pappadam", "pappadams",
    "dhokla", "dhoklas", "tikki", "tikkis", "pav", "litti", "chilla", "chillas",
    "katori", "katoris", "vati", "vatis", "thali", "ladle", "karchhi",
    // Global
    "momo", "momos", "dumpling", "dumplings", "gyoza", "bao", "bun", "buns",
    "onigiri", "roll", "rolls", "nigiri", "sushi", "wonton", "wontons",
    "taco", "tacos", "burrito", "burritos", "quesadilla", "quesadillas",
    "tamale", "tamales", "empanada", "empanadas", "arepa", "arepas",
    "pupusa", "pupusas", "enchilada", "enchiladas", "churro", "churros",
    "croissant", "croissants", "pretzel", "pretzels", "pierogi", "pierogis",
    "blini", "pancake", "pancakes", "crepe", "crepes", "bagel", "bagels",
    "muffin", "muffins", "scone", "scones", "crumpet", "crumpets",
    "falafel", "falafels", "pita", "pitas", "dolma", "kibbeh", "baklava",
    "skewer", "skewers", "kebab", "kebabs", "sausage", "sausages",
    "link", "links", "plantain", "plantains", "egg", "eggs",
    "glass", "glasses", "mug", "mugs",
    "bottle", "bottles", "bar", "bars", "packet", "packets", "pack", "packs",
    "stick", "sticks", "square", "squares", "cube", "cubes", "cookie", "cookies",
    "crispbread", "rusk", "rusks", "box", "boxes", "tub", "tubs", "jar", "jars",
    "carton", "cartons", "tray", "trays",
    // UK / British
    "rasher", "rashers", "farl", "farls", "bap", "baps", "butty", "butties",
    "sarnie", "sarnies", "pasty", "pasties", "bake", "bakes", "pie", "pies",
    "teacake", "teacakes", "chipolata", "chipolatas", "roastie", "roasties",
    "pudding", "puddings", "finger", "fingers", "oatcake", "oatcakes",
    "tart", "tarts", "pint", "pints", "pot", "pots", "bag", "bags",
    "poppadom", "poppadoms", "wedge", "wedges", "cracker", "crackers",
];

fn is_nut_butter_food(food: &Value) -> bool {
    let nm = food
        .get("name")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    nm.contains("peanut butter")
        || nm.contains("almond butter")
        || nm.contains("cashew butter")
        || nm.contains("hazelnut")
        || nm.contains("nut butter")
        || nm.contains("sunflower butter")
        || nm.contains("cookie butter")
        || nm.contains("cocoa butter")
        || nm.contains("tahini")
}

fn default_spoon_grams(food: &Value) -> (f64, f64) {
    let nm = food
        .get("name")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    let ty = food
        .get("type")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    if is_nut_butter_food(food) {
        return (16.0, 5.0);
    }
    let is_oil_ghee_butter = !nm.contains("coconut milk")
        && !nm.contains("mayo")
        && !nm.contains("boiled")
        && !nm.contains("broiled")
        && !nm.contains("oily")
        && (ty == "fats/oils" || nm.contains("oil") || nm.contains("ghee") || nm.contains("butter"));
    if is_oil_ghee_butter {
        return (14.0, 4.5);
    }
    if nm.contains("honey")
        || nm.contains("syrup")
        || nm.contains("molasses")
        || nm.contains("condensed milk")
    {
        return (21.0, 7.0);
    }
    (15.0, 5.0)
}

fn resolve_portion_amount(parsed: &ClauseParsed, food: &Value) -> (f64, String) {
    let serving_unit = food
        .get("servingUnit")
        .and_then(|v| v.as_str())
        .filter(|s| !s.is_empty())
        .unwrap_or("g");
    let is_metric = serving_unit.eq_ignore_ascii_case("g") || serving_unit.eq_ignore_ascii_case("ml");
    let serving_size = f64_field(food, "servingSize");
    let serving_qty = f64_field(food, "servingQuantity");
    let serving_label = food
        .get("servingLabel")
        .and_then(|v| v.as_str())
        .unwrap_or("");

    let default_one_serving = if serving_qty > 0.0 {
        serving_qty
    } else if serving_size > 0.0 {
        serving_size
    } else if is_metric {
        100.0
    } else {
        1.0
    };

    // If food uses non-metric serving unit (e.g. savedMeal with servingUnit="serving", servingSize=1)
    if !is_metric {
        let base_srv = if serving_size > 0.0 { serving_size } else { 1.0 };
        let mult = match parsed.unit {
            Some(ParsedUnit::MetricWeight(m)) | Some(ParsedUnit::MetricVolume(m)) if serving_qty > 0.0 => {
                (parsed.qty.unwrap_or(1.0) * m) / serving_qty
            }
            _ => parsed.qty.unwrap_or(1.0),
        }
        .max(0.01);
        let amt = (crate::nutrition::js_round(mult * base_srv * 100.0) / 100.0).max(0.01);
        let u_lbl = if (amt - 1.0).abs() < f64::EPSILON && serving_unit == "serving" {
            "1 serving".to_string()
        } else if serving_unit == "serving" {
            format!("{} servings", format_amount(amt))
        } else {
            format!("{} {}", format_amount(amt), serving_unit)
        };
        return (amt, u_lbl);
    }

    // No quantity and no unit specified (e.g., "banana", "peanut butter") -> 1 natural serving
    let Some(qty) = parsed.qty else {
        let amt = round1(default_one_serving.max(1.0));
        return (amt, format!("{} {}", format_amount(amt), serving_unit));
    };

    let computed_grams = match parsed.unit {
        Some(ParsedUnit::MetricWeight(mult)) => qty * mult,
        Some(ParsedUnit::MetricVolume(mult)) => {
            let ml = qty * mult;
            if serving_unit.eq_ignore_ascii_case("ml") {
                ml
            } else {
                let nm = food
                    .get("name")
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .to_ascii_lowercase();
                let density = if (nm.contains("oil") || nm.contains("ghee"))
                    && !nm.contains("boiled")
                    && !nm.contains("broiled")
                    && !nm.contains("oily")
                {
                    0.916
                } else if nm.contains("honey")
                    || nm.contains("syrup")
                    || nm.contains("molasses")
                    || nm.contains("condensed milk")
                {
                    1.40
                } else if nm.contains("flour")
                    || nm.contains("oat")
                    || nm.contains("sugar")
                    || nm.contains("cocoa")
                    || nm.contains("whey")
                    || nm.contains("protein powder")
                    || nm.contains("peanut butter")
                    || nm.contains("almond butter")
                    || nm.contains("nut butter")
                    || nm.contains("tahini")
                {
                    smart_cup_density_grams(food) / 240.0
                } else {
                    1.0
                };
                ml * density
            }
        }
        Some(ParsedUnit::Tbsp) => {
            let (def_tbsp, _) = default_spoon_grams(food);
            let per_tbsp = if serving_qty > 0.0 {
                extract_label_unit_multiplier(serving_label, &["tbsp", "tbs", "tablespoon", "tablespoons"])
                    .map(|cnt| serving_qty / cnt)
                    .or_else(|| {
                        extract_label_unit_multiplier(serving_label, &["tsp", "teaspoon", "teaspoons"])
                            .map(|cnt| (serving_qty / cnt) * 3.0)
                    })
                    .unwrap_or(def_tbsp)
            } else {
                def_tbsp
            };
            qty * per_tbsp
        }
        Some(ParsedUnit::Tsp) => {
            let (_, def_tsp) = default_spoon_grams(food);
            let per_tsp = if serving_qty > 0.0 {
                extract_label_unit_multiplier(serving_label, &["tsp", "teaspoon", "teaspoons"])
                    .map(|cnt| serving_qty / cnt)
                    .or_else(|| {
                        extract_label_unit_multiplier(serving_label, &["tbsp", "tbs", "tablespoon", "tablespoons"])
                            .map(|cnt| {
                                let from_tbsp = (serving_qty / cnt) / 3.0;
                                // For oils/butter (14g tbsp -> 4.5g USDA tsp) and nut butters (16g -> 5g),
                                // align to standard culinary USDA 1 tsp density rather than 4.67/5.33 drift.
                                if (def_tsp - 4.5).abs() < 0.05 && (from_tbsp - 4.67).abs() < 0.4 {
                                    4.5
                                } else if is_nut_butter_food(food) && (from_tbsp - 5.33).abs() < 0.5 {
                                    5.0
                                } else {
                                    round1(from_tbsp)
                                }
                            })
                    })
                    .unwrap_or(def_tsp)
            } else {
                def_tsp
            };
            qty * per_tsp
        }
        Some(ParsedUnit::Cup) => {
            let per_cup = if serving_qty > 0.0 {
                extract_label_unit_multiplier(serving_label, &["cup", "cups"])
                    .map(|cnt| serving_qty / cnt)
                    .unwrap_or_else(|| smart_cup_density_grams(food))
            } else {
                smart_cup_density_grams(food)
            };
            qty * per_cup
        }
        Some(ParsedUnit::Scoop) => {
            let per_scoop = if serving_qty > 0.0 {
                extract_label_unit_multiplier(serving_label, &["scoop", "scoops"])
                    .map(|cnt| serving_qty / cnt)
                    .unwrap_or(31.0)
            } else {
                31.0
            };
            qty * per_scoop
        }
        Some(ParsedUnit::Slice) => {
            let per_slice = if serving_qty > 0.0 {
                extract_label_unit_multiplier(serving_label, &["slice", "slices"])
                    .map(|cnt| serving_qty / cnt)
                    .unwrap_or(38.0)
            } else {
                38.0
            };
            qty * per_slice
        }
        Some(ParsedUnit::Serving) => qty * default_one_serving,
        Some(ParsedUnit::Katori) => {
            let per_katori = if serving_qty > 0.0 {
                extract_label_unit_multiplier(serving_label, &["katori", "katoris", "vati", "vatis"])
                    .map(|cnt| serving_qty / cnt)
                    .unwrap_or(150.0)
            } else {
                150.0
            };
            qty * per_katori
        }
        Some(ParsedUnit::Bowl) => {
            let per_bowl = if serving_qty > 0.0 {
                extract_label_unit_multiplier(serving_label, &["bowl", "bowls", "bowlful"])
                    .map(|cnt| serving_qty / cnt)
                    .unwrap_or(250.0)
            } else {
                250.0
            };
            qty * per_bowl
        }
        Some(ParsedUnit::Plate) => {
            let per_plate = if serving_qty > 0.0 {
                extract_label_unit_multiplier(serving_label, &["plate", "plates", "thali", "thalis"])
                    .map(|cnt| serving_qty / cnt)
                    .unwrap_or(300.0)
            } else {
                300.0
            };
            qty * per_plate
        }
        Some(ParsedUnit::Glass) => {
            let per_glass = if serving_qty > 0.0 {
                extract_label_unit_multiplier(serving_label, &["glass", "glasses", "mug", "mugs"])
                    .map(|cnt| serving_qty / cnt)
                    .unwrap_or(240.0)
            } else {
                240.0
            };
            qty * per_glass
        }
        Some(ParsedUnit::Ladle) => {
            let per_ladle = if serving_qty > 0.0 {
                extract_label_unit_multiplier(serving_label, &["ladle", "ladles", "karchhi"])
                    .map(|cnt| serving_qty / cnt)
                    .unwrap_or(100.0)
            } else {
                100.0
            };
            qty * per_ladle
        }
        Some(ParsedUnit::Piece(sz)) => {
            let base_piece = if serving_qty > 0.0 {
                extract_label_unit_multiplier(serving_label, COUNTABLE_KWS)
                    .map(|cnt| serving_qty / cnt)
                    .or_else(|| smart_piece_grams(food))
                    .unwrap_or(serving_qty)
            } else {
                smart_piece_grams(food).unwrap_or(default_one_serving)
            };
            let size_factor = match sz {
                PieceSize::Small if !serving_label.to_ascii_lowercase().contains("small") => 0.85,
                PieceSize::Large if serving_label.to_ascii_lowercase().contains("medium") => 1.15,
                _ => 1.0,
            };
            qty * base_piece * size_factor
        }
        None => {
            // Bare count like "3 eggs", "1/2 avocado", "2 tortillas", "2 idlis", "3 rotis"
            let per_unit = if serving_qty > 0.0 {
                extract_label_unit_multiplier(serving_label, COUNTABLE_KWS)
                    .map(|cnt| serving_qty / cnt)
                    .or_else(|| smart_piece_grams(food))
                    .unwrap_or(serving_qty)
            } else {
                smart_piece_grams(food).unwrap_or(if (serving_size - 100.0).abs() > f64::EPSILON && serving_size > 0.0 {
                    serving_size
                } else {
                    100.0
                })
            };
            qty * per_unit
        }
    };

    let amt = round1(computed_grams.max(0.1));
    let unit_label = format!("{} {}", format_amount(amt), serving_unit);
    (amt, unit_label)
}

#[inline(never)]
fn parse_natural_meal_impl(text: &str, extra_foods: &[Value], packed: bool) -> Value {
    use crate::json::{Map, Number};
    use std::collections::BTreeMap;

    let (meal_override, stripped) = extract_meal_override(text);
    let clauses = split_meal_clauses(&stripped);

    let mut items: Vec<Value> = Vec::with_capacity(clauses.len());
    let mut matched_pool: Vec<Value> = Vec::new();
    let mut scaled_foods: Vec<Value> = Vec::new();
    let mut match_cache: BTreeMap<String, f64> = BTreeMap::new();
    let mut scaled_cache: BTreeMap<String, f64> = BTreeMap::new();
    let mut total_cal: i64 = 0;
    let mut total_p: f64 = 0.0;
    let mut total_c: f64 = 0.0;
    let mut total_f: f64 = 0.0;
    let mut total_fib: f64 = 0.0;

    for clause in clauses {
        let parsed = parse_clause(&clause);
        let mut s_idx: i64 = -1;
        let mut amount: f64 = 0.0;
        let mut unit_label = String::new();
        if !parsed.invalid_qty {
            let m_idx = match match_cache.get(&parsed.food_query) {
                Some(&v) => v as i64,
                None => {
                    let v = match match_food_item(&parsed.food_query, extra_foods) {
                        Some(val) => {
                            let idx = matched_pool.len() as i64;
                            matched_pool.push(val);
                            idx
                        }
                        None => -1,
                    };
                    match_cache.insert(parsed.food_query.clone(), v as f64);
                    v
                }
            };
            if m_idx >= 0 {
                let mf = &matched_pool[m_idx as usize];
                let (amt, ul) = resolve_portion_amount(&parsed, mf);
                let mut sk = Number(m_idx as f64).to_string();
                sk.push(':');
                sk.push_str(&Number(amt).to_string());
                s_idx = match scaled_cache.get(&sk) {
                    Some(&v) => v as i64,
                    None => {
                        let v = match scale_food_portion(mf, amt) {
                            Ok(scaled) => {
                                let idx = scaled_foods.len() as i64;
                                scaled_foods.push(scaled);
                                idx
                            }
                            Err(_) => -1,
                        };
                        scaled_cache.insert(sk, v as f64);
                        v
                    }
                };
                if s_idx >= 0 {
                    let sf = &scaled_foods[s_idx as usize];
                    total_cal = total_cal
                        .saturating_add(sf.get("calories").and_then(|v| v.as_i64()).unwrap_or(0));
                    total_p += f64_field(sf, "protein");
                    total_c += f64_field(sf, "carbs");
                    total_f += f64_field(sf, "fats");
                    total_fib += f64_field(sf, "fiber");
                    amount = amt;
                    unit_label = ul;
                }
            }
        }

        if packed {
            items.push(Value::Array(vec![
                Value::String(clause),
                json!(amount),
                Value::String(unit_label),
                json!(s_idx),
            ]));
        } else {
            let food_val = if s_idx >= 0 {
                scaled_foods[s_idx as usize].clone()
            } else {
                Value::Null
            };
            items.push(json!({
                "clause": clause,
                "matched": s_idx >= 0,
                "amount": amount,
                "unitLabel": unit_label,
                "food": food_val
            }));
        }
    }

    let mut out = Map::new();
    out.insert("mealOverride".to_string(), json!(meal_override));
    if packed {
        out.insert("foods".to_string(), Value::Array(scaled_foods));
    }
    out.insert("items".to_string(), Value::Array(items));
    out.insert(
        "totals".to_string(),
        json!({
            "calories": total_cal,
            "protein": round1(total_p),
            "carbs": round1(total_c),
            "fats": round1(total_f),
            "fiber": round1(total_fib)
        }),
    );
    Value::Object(out)
}

pub fn parse_natural_meal_packed(text: &str, extra_foods: &[Value]) -> Value {
    parse_natural_meal_impl(text, extra_foods, true)
}

pub fn parse_natural_meal(text: &str, extra_foods: &[Value]) -> Value {
    parse_natural_meal_impl(text, extra_foods, false)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_multi_food_clauses_units_fractions_and_meal_overrides() {
        // 1. Standard comma-separated breakfast staples + household units
        let r1 = parse_natural_meal(
            "3 eggs, 80g rolled oats, 1 medium banana, 2 tbsp peanut butter",
            &[],
        );
        assert!(r1.get("mealOverride").unwrap().is_null());
        let items1 = r1.get("items").and_then(|v| v.as_array()).unwrap();
        assert_eq!(items1.len(), 4);
        assert_eq!(items1[0].get("amount").and_then(|v| v.as_f64()), Some(150.0));
        assert_eq!(items1[1].get("amount").and_then(|v| v.as_f64()), Some(80.0));
        assert_eq!(items1[2].get("amount").and_then(|v| v.as_f64()), Some(118.0));
        assert_eq!(items1[3].get("amount").and_then(|v| v.as_f64()), Some(32.0));
        assert!(r1.pointer("/totals/calories").and_then(|v| v.as_i64()).unwrap() > 750);

        // 2. '+' connectors + "for dinner" override + cooked chicken & cooked white rice
        let r2 = parse_natural_meal(
            "220g chicken breast + 180g cooked white rice + 100g broccoli for dinner",
            &[],
        );
        assert_eq!(r2.get("mealOverride").and_then(|v| v.as_str()), Some("dinner"));
        let items2 = r2.get("items").and_then(|v| v.as_array()).unwrap();
        assert_eq!(items2.len(), 3);
        assert!(items2.iter().all(|it| it.get("matched").and_then(|v| v.as_bool()) == Some(true)));
        assert_eq!(
            items2[0].pointer("/food/name").and_then(|v| v.as_str()),
            Some("Chicken Breast (Grilled, Cooked)")
        );
        assert_eq!(items2[0].get("unitLabel").and_then(|v| v.as_str()), Some("220 g"));

        // 3. Decimals + scoops + ml + "and" + bare trailing "breakfast"
        let r3 = parse_natural_meal(
            "1.5 scoops whey protein and 250ml whole milk breakfast",
            &[],
        );
        assert_eq!(r3.get("mealOverride").and_then(|v| v.as_str()), Some("breakfast"));
        let items3 = r3.get("items").and_then(|v| v.as_array()).unwrap();
        assert_eq!(items3.len(), 2);
        assert_eq!(items3[0].get("amount").and_then(|v| v.as_f64()), Some(46.5));
        assert_eq!(items3[1].get("amount").and_then(|v| v.as_f64()), Some(250.0));
        assert_eq!(items3[1].get("unitLabel").and_then(|v| v.as_str()), Some("250 ml"));

        // 4. Fractions ("1/2") + "on" connector + slices ("2 slices sourdough bread")
        let r4 = parse_natural_meal("1/2 avocado on 2 slices sourdough bread", &[]);
        let items4 = r4.get("items").and_then(|v| v.as_array()).unwrap();
        assert_eq!(items4.len(), 2);
        // Whole avocado = 136g (since servingLabel "1/2 medium" = 68g), so 1/2 avocado = 68g
        assert_eq!(items4[0].get("amount").and_then(|v| v.as_f64()), Some(68.0));
        assert_eq!(items4[1].get("amount").and_then(|v| v.as_f64()), Some(100.0));
    }

    #[test]
    fn handles_unicode_fractions_thousands_commas_and_extra_foods_priority() {
        let extra = vec![
            json!({
                "id": "custom-1",
                "name": "House Protein Pancakes",
                "calories": 340,
                "protein": 32.0,
                "carbs": 38.0,
                "fats": 6.0,
                "fiber": 5.0,
                "servingSize": 1,
                "servingUnit": "serving"
            }),
        ];

        let res = parse_natural_meal(
            "at lunch: 1½ house protein pancakes, 1,000ml coconut water & ½ cup dry oats",
            &extra,
        );
        assert_eq!(res.get("mealOverride").and_then(|v| v.as_str()), Some("lunch"));
        let items = res.get("items").and_then(|v| v.as_array()).unwrap();
        assert_eq!(items.len(), 3);
        assert_eq!(
            items[0].pointer("/food/name").and_then(|v| v.as_str()),
            Some("House Protein Pancakes")
        );
        assert_eq!(items[0].get("amount").and_then(|v| v.as_f64()), Some(1.5));
        assert_eq!(items[0].pointer("/food/calories").and_then(|v| v.as_i64()), Some(510));
        assert_eq!(items[1].get("amount").and_then(|v| v.as_f64()), Some(1000.0));
        // 1/2 cup dry oats = 40g
        assert_eq!(items[2].get("amount").and_then(|v| v.as_f64()), Some(40.0));
    }

    #[test]
    fn handles_word_numbers_mixed_fractions_imperial_trailing_qty_and_unmatched() {
        let res = parse_natural_meal(
            "half an avocado, 1 1/2 cups blueberries, 6 oz salmon, 8 fl oz milk, greek yogurt 170g, two jalapeños, 1 blorgsnax for snacks",
            &[],
        );
        assert_eq!(res.get("mealOverride").and_then(|v| v.as_str()), Some("snacks"));
        let items = res.get("items").and_then(|v| v.as_array()).unwrap();
        assert_eq!(items.len(), 7);

        // half an avocado -> 68g
        assert_eq!(items[0].get("amount").and_then(|v| v.as_f64()), Some(68.0));
        // 1 1/2 cups blueberries -> 1.5 * 148g = 222g
        assert_eq!(items[1].get("amount").and_then(|v| v.as_f64()), Some(222.0));
        // 6 oz salmon -> round1(6 * 28.3495) = 170.1g
        assert_eq!(items[2].get("amount").and_then(|v| v.as_f64()), Some(170.1));
        // 8 fl oz milk -> round1(8 * 29.5735) = 236.6ml
        assert_eq!(items[3].get("amount").and_then(|v| v.as_f64()), Some(236.6));
        // trailing quantity: greek yogurt 170g -> 170g
        assert_eq!(items[4].get("amount").and_then(|v| v.as_f64()), Some(170.0));
        // two jalapeños -> 2 * 14g = 28g
        assert_eq!(items[5].get("amount").and_then(|v| v.as_f64()), Some(28.0));
        // unmatched gibberish -> matched: false, food: null
        assert_eq!(items[6].get("matched").and_then(|v| v.as_bool()), Some(false));
        assert!(items[6].get("food").unwrap().is_null());
    }

    #[test]
    fn parses_global_household_units_and_indian_meals() {
        let r1 = parse_natural_meal("1 katori dal, 2 naans, 100g paneer", &[]);
        let items1 = r1.get("items").and_then(|v| v.as_array()).unwrap();
        assert_eq!(items1.len(), 3);
        assert_eq!(items1[0].pointer("/food/name").and_then(|v| v.as_str()), Some("Dal (Cooked Yellow Lentils)"));
        assert_eq!(items1[0].get("amount").and_then(|v| v.as_f64()), Some(150.0));
        assert_eq!(items1[1].pointer("/food/name").and_then(|v| v.as_str()), Some("Naan Bread"));
        assert_eq!(items1[1].get("amount").and_then(|v| v.as_f64()), Some(180.0));
        assert_eq!(items1[2].pointer("/food/name").and_then(|v| v.as_str()), Some("Paneer (Indian Cheese)"));
        assert_eq!(items1[2].get("amount").and_then(|v| v.as_f64()), Some(100.0));

        let r2 = parse_natural_meal(
            "1 bowl bibimbap, 1 plate fish and chips, 1 glass whole milk, 2 ladles dal, 1 bowl dal",
            &[],
        );
        let items2 = r2.get("items").and_then(|v| v.as_array()).unwrap();
        assert_eq!(items2.len(), 5);
        assert_eq!(items2[0].get("amount").and_then(|v| v.as_f64()), Some(350.0));
        assert_eq!(items2[1].get("amount").and_then(|v| v.as_f64()), Some(300.0));
        assert_eq!(items2[2].get("amount").and_then(|v| v.as_f64()), Some(240.0));
        assert_eq!(items2[3].get("amount").and_then(|v| v.as_f64()), Some(200.0));
        assert_eq!(items2[4].get("amount").and_then(|v| v.as_f64()), Some(250.0));
    }

    #[test]
    fn preserves_dish_adjectives_countable_labels_and_legacy_stripped_aliases() {
        let r1 = parse_natural_meal("2 scrambled eggs, 1 baked potato, 150g grilled chicken breast, 100g baked beans", &[]);
        let items1 = r1.get("items").and_then(|v| v.as_array()).unwrap();
        assert_eq!(items1.len(), 4);
        assert_eq!(items1[0].pointer("/food/name").and_then(|v| v.as_str()), Some("Whole Large Egg (Raw)"));
        assert_eq!(items1[0].get("amount").and_then(|v| v.as_f64()), Some(100.0));
        assert_eq!(items1[1].pointer("/food/name").and_then(|v| v.as_str()), Some("Potato, Russet (Baked)"));
        assert_eq!(items1[1].get("amount").and_then(|v| v.as_f64()), Some(173.0));
        assert_eq!(items1[2].pointer("/food/name").and_then(|v| v.as_str()), Some("Chicken Breast (Grilled, Cooked)"));
        assert_eq!(items1[2].get("amount").and_then(|v| v.as_f64()), Some(150.0));
        assert_eq!(items1[3].pointer("/food/name").and_then(|v| v.as_str()), Some("Baked Beans in Tomato Sauce (Heinz UK)"));
        assert_eq!(items1[3].get("amount").and_then(|v| v.as_f64()), Some(100.0));

        // Café Latte "12 fl oz cup" must NOT divide by 12
        let r_latte = parse_natural_meal("1 cup cafe latte", &[]);
        assert_eq!(
            r_latte.get("items").and_then(|v| v.as_array()).unwrap()[0].get("amount").and_then(|v| v.as_f64()),
            Some(355.0)
        );

        // Synthetic dishes: fried rice (adjective-strip guard), multi-piece steamed idlis, chicken 65 trailing-digit guard
        let extra = vec![
            json!({
                "name": "Fried Rice (Egg)",
                "calories": 165, "protein": 5.5, "carbs": 24.0, "fats": 5.0, "fiber": 1.2,
                "servingSize": 100, "servingUnit": "g", "servingQuantity": 200, "servingLabel": "1 cup (200 g)"
            }),
            json!({
                "name": "Idli (Steamed Rice Cake)",
                "calories": 146, "protein": 4.2, "carbs": 30.2, "fats": 0.6, "fiber": 1.5,
                "servingSize": 100, "servingUnit": "g", "servingQuantity": 80, "servingLabel": "2 steamed idlis (80 g)"
            }),
            json!({
                "name": "Chicken 65",
                "calories": 260, "protein": 22.0, "carbs": 8.0, "fats": 15.0, "fiber": 0.5,
                "servingSize": 100, "servingUnit": "g", "servingQuantity": 150, "servingLabel": "1 serving (150 g)"
            }),
        ];
        let r2 = parse_natural_meal("1 bowl fried rice, 2 idlis, chicken 65", &extra);
        let items2 = r2.get("items").and_then(|v| v.as_array()).unwrap();
        assert_eq!(items2.len(), 3);
        assert_eq!(items2[0].pointer("/food/name").and_then(|v| v.as_str()), Some("Fried Rice (Egg)"));
        assert_eq!(items2[0].get("amount").and_then(|v| v.as_f64()), Some(250.0));
        assert_eq!(items2[1].pointer("/food/name").and_then(|v| v.as_str()), Some("Idli (Steamed Rice Cake)"));
        assert_eq!(items2[1].get("amount").and_then(|v| v.as_f64()), Some(80.0));
        assert_eq!(items2[2].pointer("/food/name").and_then(|v| v.as_str()), Some("Chicken 65"));
        assert_eq!(items2[2].get("amount").and_then(|v| v.as_f64()), Some(150.0));
    }

    #[test]
    fn never_panics_on_multibyte_utf8_diacritics_scripts_and_emojis() {
        let global_inputs = [
            "breakfast: 1 katori dāl",
            "1 katori dāl",
            "1 bánh mì",
            "1 phở bò",
            "2 döner",
            "2 pączki",
            "1 pão de queijo",
            "2 rājmā",
            "100g ṭīkkā",
            "100g रोटी",
            "100g حمص",
            "2 spätzle",
            "1 crème brûlée",
            "1 gyōza",
            "1 smørrebrød",
            "medium crème brûlée",
            "large phở",
            "small रोटी",
            "small dāl",
            "medium pão",
            "1 🍛 dal",
        ];
        for inp in global_inputs {
            let res = parse_natural_meal(inp, &[]);
            assert!(res.get("items").and_then(|v| v.as_array()).is_some(), "failed on '{}'", inp);
        }
        // Verify "1 katori dāl" actually matches Dal (Cooked Yellow Lentils) at 150g!
        let r_dal = parse_natural_meal("1 katori dāl", &[]);
        let items_dal = r_dal.get("items").and_then(|v| v.as_array()).unwrap();
        assert_eq!(items_dal.len(), 1);
        assert_eq!(items_dal[0].get("matched").and_then(|v| v.as_bool()), Some(true));
        assert_eq!(items_dal[0].pointer("/food/name").and_then(|v| v.as_str()), Some("Dal (Cooked Yellow Lentils)"));
        assert_eq!(items_dal[0].get("amount").and_then(|v| v.as_f64()), Some(150.0));
    }

    #[test]
    fn rejects_negative_and_zero_quantities_while_preserving_bullets_percentages_and_eleven() {
        for invalid in [
            "-5 eggs",
            "-100g rice",
            "-0.5 banana",
            "0g chicken",
            "0.0g oats",
            "0 eggs",
            "0/0g chicken",
            "chicken breast (0g)",
            "chicken breast (-100g)",
            "chicken breast -100g",
            "eggs x0",
        ] {
            let r = parse_natural_meal(invalid, &[]);
            let items = r.get("items").and_then(|v| v.as_array()).unwrap();
            assert_eq!(items.len(), 1, "expected 1 item for '{}'", invalid);
            assert_eq!(
                items[0].get("matched").and_then(|v| v.as_bool()),
                Some(false),
                "expected '{}' to be unmatched",
                invalid
            );
            assert!(items[0].get("food").unwrap().is_null());
        }

        // Bullets WITH whitespace still parse properly
        let bullets = parse_natural_meal("- 2 eggs\n- 1 banana", &[]);
        let b_items = bullets.get("items").and_then(|v| v.as_array()).unwrap();
        assert_eq!(b_items.len(), 2);
        assert_eq!(b_items[0].get("amount").and_then(|v| v.as_f64()), Some(100.0));
        assert_eq!(b_items[1].get("amount").and_then(|v| v.as_f64()), Some(118.0));

        // Leading "0% greek yogurt" must NOT be rejected as zero quantity
        let pct = parse_natural_meal("0% greek yogurt", &[]);
        let pct_items = pct.get("items").and_then(|v| v.as_array()).unwrap();
        assert_eq!(pct_items[0].get("matched").and_then(|v| v.as_bool()), Some(true));
        assert_eq!(pct_items[0].pointer("/food/name").and_then(|v| v.as_str()), Some("Plain Greek Yogurt (Nonfat)"));

        // "eleven almonds" word number parity
        let eleven = parse_natural_meal("eleven almonds", &[]);
        let e_items = eleven.get("items").and_then(|v| v.as_array()).unwrap();
        assert_eq!(e_items[0].pointer("/food/name").and_then(|v| v.as_str()), Some("Whole Almonds (Raw)"));
        assert_eq!(e_items[0].get("amount").and_then(|v| v.as_f64()), Some(13.2));
    }

    #[test]
    fn iteration3_strips_placement_modifiers_guards_meal_override_negatives_and_unicode_whitespace() {
        // 1. Trailing "on top" / "on the side" modifiers NEVER match Top Sirloin Steak or wrong foods
        let r_bb = parse_natural_meal("1 bowl oatmeal with 1 blueberry on top", &[]);
        let bb_items = r_bb.get("items").and_then(|v| v.as_array()).unwrap();
        assert_eq!(bb_items.len(), 2);
        assert_eq!(bb_items[0].pointer("/food/name").and_then(|v| v.as_str()), Some("Oatmeal (Cooked, Plain)"));
        assert_eq!(bb_items[1].pointer("/food/name").and_then(|v| v.as_str()), Some("Blueberries (Raw)"));

        let r_butter = parse_natural_meal("1 bowl dal with 1 tbsp butter on top", &[]);
        let bt_items = r_butter.get("items").and_then(|v| v.as_array()).unwrap();
        assert_eq!(bt_items.len(), 2);
        assert_eq!(bt_items[0].pointer("/food/name").and_then(|v| v.as_str()), Some("Dal (Cooked Yellow Lentils)"));
        assert_eq!(bt_items[1].pointer("/food/name").and_then(|v| v.as_str()), Some("Butter (Salted, Sweet Cream)"));

        let r_alm = parse_natural_meal("1 bowl oatmeal with 1 almond on top", &[]);
        let alm_items = r_alm.get("items").and_then(|v| v.as_array()).unwrap();
        assert_eq!(alm_items[1].pointer("/food/name").and_then(|v| v.as_str()), Some("Whole Almonds (Raw)"));

        let r_side = parse_natural_meal("1 egg with 1 blueberry on the side", &[]);
        let side_items = r_side.get("items").and_then(|v| v.as_array()).unwrap();
        assert_eq!(side_items[0].pointer("/food/name").and_then(|v| v.as_str()), Some("Whole Large Egg (Raw)"));
        assert_eq!(side_items[1].pointer("/food/name").and_then(|v| v.as_str()), Some("Blueberries (Raw)"));

        let r_pb = parse_natural_meal("1 banana with peanut butter on top", &[]);
        let pb_items = r_pb.get("items").and_then(|v| v.as_array()).unwrap();
        assert_eq!(pb_items[0].pointer("/food/name").and_then(|v| v.as_str()), Some("Banana (Raw)"));
        assert_eq!(pb_items[1].pointer("/food/name").and_then(|v| v.as_str()), Some("Peanut Butter (Creamy)"));

        // 2. Meal overrides preserve negative quantities for rejection, while keeping dash-space separators working
        for (inp, expected_slot) in [
            ("breakfast: -5 eggs", "breakfast"),
            ("for dinner -5 eggs", "dinner"),
            ("for dinner: -100g rice", "dinner"),
            ("breakfast -2 eggs", "breakfast"),
            ("at lunch -1 banana", "lunch"),
            ("breakfast −2 eggs", "breakfast"),
        ] {
            let r = parse_natural_meal(inp, &[]);
            assert_eq!(r.get("mealOverride").and_then(|v| v.as_str()), Some(expected_slot), "slot for '{}'", inp);
            let items = r.get("items").and_then(|v| v.as_array()).unwrap();
            assert_eq!(items.len(), 1, "len for '{}'", inp);
            assert_eq!(items[0].get("matched").and_then(|v| v.as_bool()), Some(false), "must reject '{}'", inp);
            assert!(items[0].get("food").unwrap().is_null(), "food null for '{}'", inp);
        }
        for (inp, expected_slot) in [("dinner - 2 eggs", "dinner"), ("breakfast: - 2 eggs", "breakfast")] {
            let r = parse_natural_meal(inp, &[]);
            assert_eq!(r.get("mealOverride").and_then(|v| v.as_str()), Some(expected_slot), "slot for '{}'", inp);
            let items = r.get("items").and_then(|v| v.as_array()).unwrap();
            assert_eq!(items[0].get("matched").and_then(|v| v.as_bool()), Some(true), "must match '{}'", inp);
            assert_eq!(items[0].pointer("/food/name").and_then(|v| v.as_str()), Some("Whole Large Egg (Raw)"));
            assert_eq!(items[0].get("amount").and_then(|v| v.as_f64()), Some(100.0));
        }

        // 3. Built-in diacritic staple "1 gōhan" + accented extraFoods + overflow / zero-size safety
        let r_gohan = parse_natural_meal("1 gōhan", &[]);
        let g_items = r_gohan.get("items").and_then(|v| v.as_array()).unwrap();
        assert_eq!(g_items[0].pointer("/food/name").and_then(|v| v.as_str()), Some("White Rice (Cooked, Japanese Short Grain)"));
        assert_eq!(g_items[0].get("amount").and_then(|v| v.as_f64()), Some(158.0));

        let accented_extra = vec![
            json!({ "name": "Lādoo (Besan)", "calories": 470, "protein": 10.0, "carbs": 52.0, "fats": 24.0, "servingSize": 100, "servingUnit": "g", "servingQuantity": 40, "servingLabel": "1 ladoo (40 g)" }),
            json!({ "name": "Lāssi (Sweet)", "calories": 85, "protein": 3.0, "carbs": 13.0, "fats": 2.2, "servingSize": 100, "servingUnit": "ml", "servingQuantity": 250, "servingLabel": "1 glass (250 ml)" }),
            json!({ "name": "Gājar Halwa", "calories": 230, "protein": 4.0, "carbs": 30.0, "fats": 10.5, "servingSize": 100, "servingUnit": "g", "servingQuantity": 100, "servingLabel": "1 serving (100 g)" }),
            json!({ "name": "Smørrebrød", "calories": 215, "protein": 11.0, "carbs": 22.0, "fats": 9.0, "servingSize": 100, "servingUnit": "g", "servingQuantity": 120, "servingLabel": "1 slice (120 g)" }),
            json!({ "name": "Malformed Zero Size Food", "calories": 100, "protein": 5.0, "carbs": 10.0, "fats": 2.0, "servingSize": 0, "servingUnit": "g", "servingQuantity": 100 }),
        ];
        assert_eq!(parse_natural_meal("2 lādoo", &accented_extra).pointer("/items/0/amount").and_then(|v| v.as_f64()), Some(80.0));
        assert_eq!(parse_natural_meal("1 lāssi", &accented_extra).pointer("/items/0/amount").and_then(|v| v.as_f64()), Some(250.0));
        assert_eq!(parse_natural_meal("1 gājar halwa", &accented_extra).pointer("/items/0/amount").and_then(|v| v.as_f64()), Some(100.0));
        assert_eq!(parse_natural_meal("1 smørrebrød", &accented_extra).pointer("/items/0/amount").and_then(|v| v.as_f64()), Some(120.0));
        assert!(parse_natural_meal("breakfast açaí bowl", &[]).get("mealOverride").unwrap().is_null());

        // Zero servingSize & huge overflow return matched: false cleanly
        assert_eq!(parse_natural_meal("100g malformed zero size food", &accented_extra).pointer("/items/0/matched").and_then(|v| v.as_bool()), Some(false));
        let huge_kg = format!("1{} kg chicken", "0".repeat(307));
        assert_eq!(parse_natural_meal(&huge_kg, &[]).pointer("/items/0/matched").and_then(|v| v.as_bool()), Some(false));
        let huge_g = format!("{}g chicken", "9".repeat(320));
        assert_eq!(parse_natural_meal(&huge_g, &[]).pointer("/items/0/matched").and_then(|v| v.as_bool()), Some(false));

        // 4. Trailing x.5 / xNaN / xinf, flexible fl.oz / fl  oz, and tab mixed fractions / of\t
        let r_xhalf = parse_natural_meal("eggs x.5", &[]);
        assert_eq!(r_xhalf.pointer("/items/0/food/name").and_then(|v| v.as_str()), Some("Whole Large Egg (Raw)"));
        assert_eq!(r_xhalf.pointer("/items/0/amount").and_then(|v| v.as_f64()), Some(25.0));
        assert_eq!(parse_natural_meal("eggs xNaN", &[]).pointer("/items/0/matched").and_then(|v| v.as_bool()), Some(false));
        assert_eq!(parse_natural_meal("eggs xinf", &[]).pointer("/items/0/matched").and_then(|v| v.as_bool()), Some(false));

        for fl_inp in ["milk 8 fl.oz", "milk 8 fl  oz", "milk 8 fl   oz"] {
            let r = parse_natural_meal(fl_inp, &[]);
            assert_eq!(r.pointer("/items/0/food/name").and_then(|v| v.as_str()), Some("Whole Milk (3.25% Fat)"), "failed '{}'", fl_inp);
            assert_eq!(r.pointer("/items/0/amount").and_then(|v| v.as_f64()), Some(236.6), "amount '{}'", fl_inp);
        }
        assert_eq!(parse_natural_meal("1\t½ cups oats", &[]).pointer("/items/0/amount").and_then(|v| v.as_f64()), Some(120.0));
        assert_eq!(parse_natural_meal("1\t1/2 cups oats", &[]).pointer("/items/0/amount").and_then(|v| v.as_f64()), Some(120.0));
        assert_eq!(parse_natural_meal("cup of\toats", &[]).pointer("/items/0/amount").and_then(|v| v.as_f64()), Some(80.0));
    }

    #[test]
    fn guards_whole_word_pear_and_prep_adjectives_without_hijacking() {
        // Bajra (Pearl Millet, Dry) must NOT match "pear" -> 182g
        let bajra = parse_natural_meal("1 bajra, 1 pearl millet", &[]);
        let b_items = bajra.get("items").and_then(|v| v.as_array()).unwrap();
        assert_eq!(b_items[0].pointer("/food/name").and_then(|v| v.as_str()), Some("Bajra (Pearl Millet, Dry)"));
        assert_eq!(b_items[0].get("amount").and_then(|v| v.as_f64()), Some(40.0));
        assert_eq!(b_items[1].pointer("/food/name").and_then(|v| v.as_str()), Some("Bajra (Pearl Millet, Dry)"));
        assert_eq!(b_items[1].get("amount").and_then(|v| v.as_f64()), Some(40.0));

        // Actual pear / pears still trigger smart_piece_grams (182g), while Pearl Millet does NOT
        assert_eq!(smart_piece_grams(&json!({ "name": "Anjou Pear" })), Some(182.0));
        assert_eq!(smart_piece_grams(&json!({ "name": "Fresh Pears" })), Some(182.0));
        assert_eq!(smart_piece_grams(&json!({ "name": "Bajra (Pearl Millet, Dry)" })), None);

        let pear_extra = vec![json!({
            "name": "Anjou Pear",
            "calories": 57, "protein": 0.4, "carbs": 15.2, "fats": 0.1, "fiber": 3.1,
            "servingSize": 100, "servingUnit": "g"
        })];
        let p_res = parse_natural_meal("1 anjou pear, 2 anjou pears", &pear_extra);
        let p_items = p_res.get("items").and_then(|v| v.as_array()).unwrap();
        assert_eq!(p_items[0].get("amount").and_then(|v| v.as_f64()), Some(182.0));
        assert_eq!(p_items[1].get("amount").and_then(|v| v.as_f64()), Some(364.0));

        // Built-in Pear, Bartlett (1 medium = 178g) also remains intact
        let builtin_pear = parse_natural_meal("1 pear, 2 pear", &[]);
        let bp_items = builtin_pear.get("items").and_then(|v| v.as_array()).unwrap();
        assert_eq!(bp_items[0].get("amount").and_then(|v| v.as_f64()), Some(178.0));
        assert_eq!(bp_items[1].get("amount").and_then(|v| v.as_f64()), Some(356.0));

        // Prep adjectives resolve cleanly without hijacking Guacamole (Fresh) / Oatmeal (Cooked, Plain) / Falafel (Baked)
        for (inp, expected_name) in [
            ("100g fresh paneer", "Paneer (Indian Cheese)"),
            ("1 plain roti", "Roti / Chapati (Whole Wheat)"),
            ("1 katori plain dal", "Dal (Cooked Yellow Lentils)"),
            ("1 baked samosa", "Samosa (Potato & Pea Fried Pastry)"),
            ("1 fried pakora", "Onion / Vegetable Pakora (Gram Flour Fritter)"),
            ("1 fresh guacamole", "Guacamole (Fresh)"),
            ("1 plain oatmeal", "Oatmeal (Cooked, Plain)"),
            ("1 baked falafel", "Falafel (Baked)"),
        ] {
            let r = parse_natural_meal(inp, &[]);
            assert_eq!(
                r.pointer("/items/0/food/name").and_then(|v| v.as_str()),
                Some(expected_name),
                "unexpected match for '{}'",
                inp
            );
        }
    }

    #[test]
    fn parses_voice_dictation_trailing_punctuation_quotes_and_unicode_pear_boundaries() {
        for (inp, expected_name, expected_amt) in [
            ("1 bowl poha.", "Kanda Poha (Flattened Rice with Onion & Peanuts)", 160.0),
            ("4 pakora.", "Onion / Vegetable Pakora (Gram Flour Fritter)", 80.0),
            ("2 bhature.", "Bhatura (Leavened Deep-Fried Bread)", 150.0),
            ("1 \"bhature\"", "Bhatura (Leavened Deep-Fried Bread)", 75.0),
            ("6 momos.", "Steamed Veg Momos (Himalayan Vegetable Dumplings)", 150.0),
            ("1 plate biryani.", "Chicken Biryani (North Indian / Lucknowi)", 300.0),
            ("100g soya chunks.", "Soya Chunks / Textured Soy Protein (Dry)", 100.0),
            ("1 chicken tikka.", "Tandoori Chicken (Roasted Spiced, Edible)", 75.0),
            ("1 glass doodh.", "Buffalo Milk (Whole, Full Cream)", 200.0),
            ("1 bowl khichdi.", "Khichdi / Moong Dal Khichuri (Rice & Lentils)", 220.0),
            ("2 dosai!", "Plain Dosa (Fermented Rice-Lentil Crepe)", 190.0),
        ] {
            let r = parse_natural_meal(inp, &[]);
            assert_eq!(
                r.pointer("/items/0/food/name").and_then(|v| v.as_str()),
                Some(expected_name),
                "wrong food for '{}'",
                inp
            );
            assert_eq!(
                r.pointer("/items/0/amount").and_then(|v| v.as_f64()),
                Some(expected_amt),
                "wrong amount for '{}'",
                inp
            );
        }

        let meal = parse_natural_meal("2 idlis, 1 cup sambar, 1 dosa.", &[]);
        let items = meal.get("items").and_then(|v| v.as_array()).unwrap();
        assert_eq!(items.len(), 3);
        assert_eq!(items[2].pointer("/food/name").and_then(|v| v.as_str()), Some("Plain Dosa (Fermented Rice-Lentil Crepe)"));
        assert_eq!(items[2].get("amount").and_then(|v| v.as_f64()), Some(95.0));

        // Unicode/underscore word boundaries in smart_piece_grams
        assert_eq!(smart_piece_grams(&json!({ "name": "anjou_pear" })), Some(182.0));
        assert_eq!(smart_piece_grams(&json!({ "name": "pearé" })), None);
    }

    #[test]
    fn preserves_custom_extra_foods_priority_under_voice_punctuation_and_quotes() {
        let custom = |name: &str, unit: &str, qty: f64, label: &str| {
            json!({
                "name": name,
                "calories": 150, "protein": 6.0, "carbs": 18.0, "fats": 5.0, "fiber": 2.0,
                "servingSize": 100, "servingUnit": unit, "servingQuantity": qty, "servingLabel": label
            })
        };

        let cases = [
            ("2 tbsp hummus.", vec![custom("Hummus", "g", 30.0, "2 tbsp (30 g)")], "Hummus"),
            ("2 tbsp hummus.", vec![custom("Hummus Homemade", "g", 30.0, "2 tbsp (30 g)")], "Hummus Homemade"),
            ("2 tbsp \"hummus\"", vec![custom("Hummus", "g", 30.0, "2 tbsp (30 g)")], "Hummus"),
            ("1 katori chole.", vec![custom("Chole Masala Homemade", "g", 150.0, "1 katori (150 g)")], "Chole Masala Homemade"),
            ("2 ladoo.", vec![custom("Besan Ladoo Grandma", "g", 40.0, "1 ladoo (40 g)")], "Besan Ladoo Grandma"),
            ("1 lassi.", vec![custom("Lassi Sweet Custom", "ml", 250.0, "1 glass (250 ml)")], "Lassi Sweet Custom"),
            ("1 cup milk (2%)", vec![custom("Milk (2%)", "ml", 240.0, "1 cup (240 ml)")], "Milk (2%)"),
            ("1 cup milk (2%).", vec![custom("Milk (2%)", "ml", 240.0, "1 cup (240 ml)")], "Milk (2%)"),
        ];

        for (inp, extra, expected_name) in cases {
            let r = parse_natural_meal(inp, &extra);
            assert_eq!(
                r.pointer("/items/0/matched").and_then(|v| v.as_bool()),
                Some(true),
                "expected match for '{}'",
                inp
            );
            assert_eq!(
                r.pointer("/items/0/food/name").and_then(|v| v.as_str()),
                Some(expected_name),
                "custom food lost to staple for '{}'",
                inp
            );
        }
    }

    #[test]
    fn guards_single_char_punctuation_tokens_and_quoted_ampersand_custom_foods() {
        // All 26 single-letter + period and 10 single-digit + period tokens must remain unmatched
        for ch in ('a'..='z').chain('0'..='9') {
            let inp = format!("{}.", ch);
            let r = parse_natural_meal(&inp, &[]);
            assert_eq!(
                r.pointer("/items/0/matched").and_then(|v| v.as_bool()),
                Some(false),
                "expected '{}' to remain unmatched, got {:?}",
                inp,
                r.pointer("/items/0/food/name")
            );
        }

        // Single-char tokens wrapped in punctuation / quotes / parens / diacritics must remain unmatched
        for inp in [
            "1 a.", "1 a!", "1 b?", "1 (c)", "1 \"d\"", "1 'e'", "1 [f]", "1 \"a\".", "1 2%.",
            "1 5.", "1 ā.",
        ] {
            let r = parse_natural_meal(inp, &[]);
            assert_eq!(
                r.pointer("/items/0/matched").and_then(|v| v.as_bool()),
                Some(false),
                "expected '{}' to remain unmatched, got {:?}",
                inp,
                r.pointer("/items/0/food/name")
            );
        }

        // Abbreviated units after a real food must NOT inject phantom foods
        for (inp, first_expected) in [
            ("2 eggs, 1 c.", "Whole Large Egg (Raw)"),
            ("1 cup tea, 1 g.", "Black Tea (Plain, Unsweetened)"),
            ("1 tbsp olive oil, 1 t.", "Olive Oil (Extra Virgin)"),
            ("1 egg and a.", "Whole Large Egg (Raw)"),
        ] {
            let r = parse_natural_meal(inp, &[]);
            let items = r.get("items").and_then(|v| v.as_array()).unwrap();
            assert_eq!(items.len(), 2, "expected 2 items for '{}'", inp);
            assert_eq!(items[0].get("matched").and_then(|v| v.as_bool()), Some(true));
            assert_eq!(
                items[0].pointer("/food/name").and_then(|v| v.as_str()),
                Some(first_expected),
                "wrong item 0 for '{}'",
                inp
            );
            assert_eq!(
                items[1].get("matched").and_then(|v| v.as_bool()),
                Some(false),
                "phantom match injected for item 1 of '{}': {:?}",
                inp,
                items[1].pointer("/food/name")
            );
        }

        // Quoted ampersand custom brand must NOT double-log on split clause `1 can "a`
        let aw_extra = vec![json!({
            "name": "A&W Root Beer",
            "calories": 48, "protein": 0.0, "carbs": 12.6, "fats": 0.0, "fiber": 0.0,
            "servingSize": 100, "servingUnit": "ml", "servingQuantity": 355, "servingLabel": "1 can (355 ml)"
        })];
        let aw = parse_natural_meal("1 can \"a&w root beer\"", &aw_extra);
        let aw_items = aw.get("items").and_then(|v| v.as_array()).unwrap();
        assert_eq!(aw_items.len(), 2);
        assert_eq!(aw_items[0].get("matched").and_then(|v| v.as_bool()), Some(false));
        assert_eq!(aw_items[1].get("matched").and_then(|v| v.as_bool()), Some(true));
        assert_eq!(
            aw_items[1].pointer("/food/name").and_then(|v| v.as_str()),
            Some("A&W Root Beer")
        );

        // Literal custom food named "A." still matches exact via q_folded
        let literal_a = vec![json!({
            "name": "A.",
            "calories": 100, "protein": 5.0, "carbs": 10.0, "fats": 4.0, "fiber": 1.0,
            "servingSize": 100, "servingUnit": "g", "servingQuantity": 100, "servingLabel": "1 serving (100 g)"
        })];
        let lit = parse_natural_meal("1 a.", &literal_a);
        assert_eq!(lit.pointer("/items/0/matched").and_then(|v| v.as_bool()), Some(true));
        assert_eq!(lit.pointer("/items/0/food/name").and_then(|v| v.as_str()), Some("A."));
    }

    #[test]
    fn handles_voice_punctuation_on_unit_named_world_foods() {
        for (inp, expected_grams) in [
            ("1 dumpling!", 30.0),
            ("1 dumpling?", 30.0),
            ("2 dumplings!", 60.0),
            ("2 dumplings?", 60.0),
        ] {
            let r = parse_natural_meal(inp, &[]);
            assert_eq!(
                r.pointer("/items/0/matched").and_then(|v| v.as_bool()),
                Some(true),
                "expected match for '{}'",
                inp
            );
            assert_eq!(
                r.pointer("/items/0/food/name").and_then(|v| v.as_str()),
                Some("Pork & Chive Dumplings (Jiaozi / Potstickers)"),
                "wrong food for '{}'",
                inp
            );
            let amt = r
                .pointer("/items/0/amount")
                .and_then(|v| v.as_f64())
                .unwrap_or(0.0);
            assert!(
                (amt - expected_grams).abs() <= 0.5,
                "wrong amount for '{}': expected {}, got {}",
                inp,
                expected_grams,
                amt
            );
        }
    }

    #[test]
    fn protects_compound_global_dishes_while_preserving_quantified_splits() {
        for (inp, expected_substr) in [
            ("1 bowl hot and sour soup", "Hot and Sour Soup"),
            ("1 chicken satay with peanut sauce", "Chicken Satay with Peanut Sauce"),
            ("1 bangers and mash", "Bangers and Mash"),
            ("1 british sausages and mash", "Bangers and Mash"),
            ("1 beef and broccoli stir-fry", "Beef and Broccoli Stir-Fry"),
            ("1 thai green curry with chicken", "Thai Green Curry with Chicken"),
            ("1 jamaican rice and peas", "Jamaican Rice and Peas"),
            ("1 steak and ale pie", "Steak and Ale Pie"),
        ] {
            let r = parse_natural_meal(inp, &[]);
            let items = r.get("items").and_then(|v| v.as_array()).unwrap();
            assert_eq!(items.len(), 1, "expected 1 item for '{}', got {:?}", inp, items);
            assert_eq!(items[0].get("matched").and_then(|v| v.as_bool()), Some(true));
            let name = items[0].pointer("/food/name").and_then(|v| v.as_str()).unwrap_or("");
            assert!(
                name.contains(expected_substr),
                "wrong match for '{}': expected '{}' in '{}'",
                inp,
                expected_substr,
                name
            );
        }

        // Quantified RHS & multi-item phrases MUST still split into 2 clauses
        for inp in [
            "200g beef and 100g broccoli",
            "1 cup rice and 1 cup peas",
            "1 fish and 2 chips",
            "100g mac and 2 cheese",
            "1 banana with peanut butter on top",
            "Bangers and Mash and 1 apple",
        ] {
            let clauses = split_meal_clauses(inp);
            assert_eq!(clauses.len(), 2, "expected 2 clauses for '{}', got {:?}", inp, clauses);
        }
    }

    #[test]
    fn strips_leading_emoji_and_unicode_bullets_without_breaking_negative_or_zero_rejection() {
        for (inp, expected_name_sub, expected_amt) in [
            ("🍛 2 rotis", "Roti", 70.0),
            ("🍛2 rotis", "Roti", 70.0),
            ("🌮 3 tacos", "Taco", 315.0),
            ("🍳 2 eggs", "Whole Large Egg (Raw)", 100.0),
            ("🍜 1 bowl ramen", "Tonkotsu Ramen", 450.0),
            ("– 2 eggs", "Whole Large Egg (Raw)", 100.0),
            ("— 2 eggs", "Whole Large Egg (Raw)", 100.0),
            ("➤ 100g paneer", "Paneer (Indian Cheese)", 100.0),
        ] {
            let r = parse_natural_meal(inp, &[]);
            let items = r.get("items").and_then(|v| v.as_array()).unwrap();
            assert_eq!(items.len(), 1, "expected 1 item for '{}'", inp);
            assert_eq!(items[0].get("matched").and_then(|v| v.as_bool()), Some(true));
            let name = items[0].pointer("/food/name").and_then(|v| v.as_str()).unwrap_or("");
            let amt = items[0].get("amount").and_then(|v| v.as_f64()).unwrap_or(0.0);
            assert!(
                name.contains(expected_name_sub),
                "expected '{}' in '{}' for '{}'",
                expected_name_sub,
                name,
                inp
            );
            assert!(
                (amt - expected_amt).abs() <= 0.5,
                "expected {}g, got {}g for '{}'",
                expected_amt,
                amt,
                inp
            );
        }

        // Meal override with leading emoji
        let bf = parse_natural_meal("breakfast 🍛 2 rotis", &[]);
        assert_eq!(bf.get("mealOverride").and_then(|v| v.as_str()), Some("breakfast"));
        assert_eq!(bf.pointer("/items/0/amount").and_then(|v| v.as_f64()), Some(70.0));

        // Negative & zero after emoji MUST still reject cleanly
        for bad in ["🍛 -5 eggs", "🍛 0g chicken", "-5 eggs", "0g chicken"] {
            let r = parse_natural_meal(bad, &[]);
            assert_eq!(
                r.pointer("/items/0/matched").and_then(|v| v.as_bool()),
                Some(false),
                "expected '{}' to be rejected",
                bad
            );
        }

        // Preserve breakfast açaí bowl (not a meal override)
        let acai = parse_natural_meal("breakfast açaí bowl", &[]);
        assert!(acai.get("mealOverride").unwrap().is_null());
    }

    #[test]
    fn rejects_overflowing_quantities_without_i64_wraparound_or_panic() {
        for inp in [
            "9999999999999999999g chicken, 9999999999999999999g chicken",
            "chicken x1e20, chicken x1e20",
        ] {
            let res = parse_natural_meal(inp, &[]);
            assert_eq!(
                res.pointer("/totals/calories").and_then(|v| v.as_i64()),
                Some(0),
                "overflow input '{}' must yield totals.calories == 0",
                inp
            );
            let items = res.get("items").and_then(|v| v.as_array()).unwrap();
            assert_eq!(items.len(), 2);
            for item in items {
                assert_eq!(item.get("matched").and_then(|v| v.as_bool()), Some(false));
                assert!(item.get("food").unwrap().is_null());
            }
        }

        let chicken = json!({
            "name": "Chicken Breast",
            "calories": 165,
            "protein": 31.0,
            "carbs": 0.0,
            "fats": 3.6,
            "servingSize": 100.0,
            "servingUnit": "g",
            "micros": { "sodium": 74.0 }
        });
        assert_eq!(
            scale_food_portion(&chicken, 1e19).unwrap_err(),
            "Amount is too large."
        );

        let micro_heavy = json!({
            "name": "Mineral Salt",
            "calories": 0,
            "protein": 0.0,
            "carbs": 0.0,
            "fats": 0.0,
            "servingSize": 100.0,
            "servingUnit": "g",
            "micros": { "sodium": 38000.0 }
        });
        assert_eq!(
            scale_food_portion(&micro_heavy, 1e10).unwrap_err(),
            "Amount is too large."
        );
    }

    #[test]
    fn parses_indian_packaged_units_and_hinglish_aliases() {
        let maggi = json!({
            "name": "Maggi 2-Minute Masala Noodles",
            "brand": "Maggi",
            "calories": 427,
            "protein": 8.0,
            "carbs": 63.5,
            "fats": 15.7,
            "servingSize": 100.0,
            "servingUnit": "g",
            "servingQuantity": 70.0,
            "servingLabel": "1 packet (70 g)"
        });
        let res = parse_natural_meal("1 packet maggi and 2 boiled eggs", &[maggi]);
        let items = res.get("items").and_then(|v| v.as_array()).unwrap();
        assert_eq!(items.len(), 2);
        assert_eq!(
            items[0].pointer("/food/name").and_then(|v| v.as_str()),
            Some("Maggi 2-Minute Masala Noodles")
        );
        assert_eq!(
            items[0].pointer("/food/calories").and_then(|v| v.as_i64()),
            Some(299)
        );
        assert_eq!(
            items[1].pointer("/food/name").and_then(|v| v.as_str()),
            Some("Whole Large Egg (Boiled)")
        );

        let regional = parse_natural_meal(
            "1 glass chaach, 1 katori lady finger, 2 thosai, 1 bowl khichri",
            &[],
        );
        let ritems = regional.get("items").and_then(|v| v.as_array()).unwrap();
        assert_eq!(ritems.len(), 4);
        assert!(ritems[0]
            .pointer("/food/name")
            .and_then(|v| v.as_str())
            .unwrap()
            .contains("Chaas"));
        assert!(ritems[1]
            .pointer("/food/name")
            .and_then(|v| v.as_str())
            .unwrap()
            .contains("Bhindi Masala"));
        assert!(ritems[2]
            .pointer("/food/name")
            .and_then(|v| v.as_str())
            .unwrap()
            .contains("Plain Dosa"));
        assert!(ritems[3]
            .pointer("/food/name")
            .and_then(|v| v.as_str())
            .unwrap()
            .contains("Khichdi"));
    }
}
