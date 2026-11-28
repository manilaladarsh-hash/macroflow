use crate::json::Value;
use crate::nutrition::{format_amount, round1, scale_food_portion};
use crate::search::{
    fold_diacritics, normalize_smart_search_query, score_candidate, tokenize_words,
    with_staple_index, CandidateFields,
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
    Piece(PieceSize),
}

#[derive(Debug, Clone)]
struct ClauseParsed {
    qty: Option<f64>,
    unit: Option<ParsedUnit>,
    food_query: String,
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

fn starts_with_qty_indicator(s: &str) -> bool {
    let t = s.trim_start();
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
            | "twelve"
            | "dozen"
            | "half"
            | "quarter"
    )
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
                        let cleaned = rem
                            .trim_start_matches(|c: char| {
                                c.is_whitespace() || matches!(c, ':' | ',' | '-' | '–' | '—')
                            })
                            .trim()
                            .to_string();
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
                    || starts_with_qty_indicator(rem));
            if has_punct_sep || has_ws_then_qty {
                let cleaned = rem
                    .trim_start_matches(|c: char| {
                        c.is_whitespace() || matches!(c, ':' | ',' | '-' | '–' | '—')
                    })
                    .trim()
                    .to_string();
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

fn match_word_connector(s: &str, byte_idx: usize) -> Option<usize> {
    let rest = &s[byte_idx..];
    let first = rest.chars().next()?;
    if !first.is_whitespace() {
        return None;
    }
    let ws_len: usize = rest.chars().take_while(|c| c.is_whitespace()).map(|c| c.len_utf8()).sum();
    let after_ws = &rest[ws_len..];
    let after_ws_lower = after_ws.to_ascii_lowercase();

    for kw in ["and", "with", "on", "w/"] {
        if after_ws_lower.starts_with(kw) {
            let after_kw = &after_ws[kw.len()..];
            let next_ch = after_kw.chars().next()?;
            if next_ch.is_whitespace() {
                let ws2_len: usize = after_kw
                    .chars()
                    .take_while(|c| c.is_whitespace())
                    .map(|c| c.len_utf8())
                    .sum();
                let rhs = after_kw[ws2_len..].trim_start();
                let rhs_lower = rhs.to_ascii_lowercase();
                if kw == "with" {
                    // Don't split modifier phrases like "apple with skin" or "cucumber with peel"
                    let rhs_first = rhs_lower
                        .split(|c: char| !c.is_alphabetic())
                        .next()
                        .unwrap_or("");
                    if matches!(rhs_first, "skin" | "peel" | "bone" | "shell" | "fat") {
                        return None;
                    }
                } else if kw == "on" {
                    if rhs_lower.starts_with("top") || rhs_lower.starts_with("the side") {
                        return None;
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

            if let Some(conn_len) = match_word_connector(text, i) {
                let piece = clean_clause_edges(&text[start..i]);
                if !piece.is_empty() {
                    clauses.push(piece);
                }
                i += conn_len;
                start = i;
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
    s.trim()
        .trim_start_matches(|c: char| matches!(c, '-' | '*' | '•'))
        .trim()
        .to_string()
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

        // Check fraction immediately after integer: "1/2", "3/4"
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
            // Attached Unicode fraction: "1½"
            if let Some(ch) = after_num.chars().next() {
                if let Some(uf) = unicode_fraction_value(ch) {
                    return Some((base_val + uf, &after_num[ch.len_utf8()..]));
                }
            }
            // Spaced mixed fraction: "1 1/2" or "1 ½"
            if after_num.starts_with(' ') && !s[..num_end].contains('.') {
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
                            }
                        }
                    }
                }
            }

            return Some((base_val, after_num));
        }
    }

    // 3. Word numbers ("a", "an", "one", "two", "three", "four", "half", etc.)
    let lower = s.to_ascii_lowercase();
    let multi_word_nums: &[(&str, f64)] = &[
        ("a half", 0.5),
        ("one half", 0.5),
        ("a quarter", 0.25),
        ("a couple", 2.0),
        ("a dozen", 12.0),
    ];
    for &(phrase, val) in multi_word_nums {
        if lower.starts_with(phrase) {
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
        "oz" | "ounce" | "ounces" => Some(ParsedUnit::MetricWeight(28.3495)),
        "lb" | "lbs" | "pound" | "pounds" => Some(ParsedUnit::MetricWeight(453.592)),
        "ml" | "mls" | "milliliter" | "milliliters" | "millilitre" | "millilitres" => {
            Some(ParsedUnit::MetricVolume(1.0))
        }
        "l" | "liter" | "liters" | "litre" | "litres" => Some(ParsedUnit::MetricVolume(1000.0)),
        "floz" => Some(ParsedUnit::MetricVolume(29.5735)),
        "tbsp" | "tbsps" | "tbs" | "tablespoon" | "tablespoons" => Some(ParsedUnit::Tbsp),
        "tsp" | "tsps" | "teaspoon" | "teaspoons" => Some(ParsedUnit::Tsp),
        "cup" | "cups" => Some(ParsedUnit::Cup),
        "scoop" | "scoops" => Some(ParsedUnit::Scoop),
        "slice" | "slices" => Some(ParsedUnit::Slice),
        "serving" | "servings" => Some(ParsedUnit::Serving),
        "piece" | "pieces" | "pc" | "pcs" | "can" | "cans" | "tin" | "tins" | "clove"
        | "cloves" => Some(ParsedUnit::Piece(PieceSize::Default)),
        "small" | "sm" => Some(ParsedUnit::Piece(PieceSize::Small)),
        "medium" | "med" => Some(ParsedUnit::Piece(PieceSize::Medium)),
        "large" | "lg" => Some(ParsedUnit::Piece(PieceSize::Large)),
        _ => None,
    }
}

fn parse_leading_unit(input: &str) -> Option<(ParsedUnit, &str)> {
    let s = input.trim_start();
    if s.is_empty() {
        return None;
    }
    let lower = s.to_ascii_lowercase();

    // Multi-word fluid ounce units first ("fl oz", "fluid oz", "fluid ounce", "fluid ounces")
    for fl in ["fluid ounces", "fluid ounce", "fluid oz", "fl. oz.", "fl. oz", "fl oz"] {
        if lower.starts_with(fl) {
            let rem = &s[fl.len()..];
            if rem.is_empty() || rem.chars().next().is_some_and(|c| !c.is_alphabetic()) {
                return Some((ParsedUnit::MetricVolume(29.5735), rem.trim_start_matches('.')));
            }
        }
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
    for prefix in ["of ", "an ", "a "] {
        if cur.len() > prefix.len() && cur[..prefix.len()].eq_ignore_ascii_case(prefix) {
            cur = cur[prefix.len()..].trim_start();
        }
    }
    cur
}

fn parse_trailing_qty_unit(clause: &str) -> Option<ClauseParsed> {
    let trimmed = clause.trim();

    // Case A: parenthesized trailing quantity "(220g)" or "(2 tbsp)"
    if trimmed.ends_with(')') {
        if let Some(open_idx) = trimmed.rfind('(') {
            let food_part = trimmed[..open_idx].trim();
            let inside = trimmed[open_idx + 1..trimmed.len() - 1].trim();
            if !food_part.is_empty() {
                if let Some((qty, after_qty)) = parse_leading_number(inside) {
                    let after_qty_trimmed = after_qty.trim();
                    if after_qty_trimmed.is_empty() {
                        return Some(ClauseParsed {
                            qty: Some(qty),
                            unit: None,
                            food_query: food_part.to_string(),
                        });
                    }
                    if let Some((unit, rem)) = parse_leading_unit(after_qty_trimmed) {
                        if rem.trim().is_empty() {
                            return Some(ClauseParsed {
                                qty: Some(qty),
                                unit: Some(unit),
                                food_query: food_part.to_string(),
                            });
                        }
                    }
                }
            }
        }
    }

    // Case B: trailing "x2" / "x 3" / "220g" / "220 g" / "2 tbsp"
    // Scan candidate split points at whitespace/dash boundaries from right to left.
    let mut split_indices: Vec<usize> = trimmed
        .char_indices()
        .filter_map(|(idx, ch)| (ch.is_whitespace() || ch == '-').then_some(idx))
        .collect();
    split_indices.reverse();

    for idx in split_indices.into_iter().take(4) {
        let left = trimmed[..idx].trim_end_matches(|c: char| c.is_whitespace() || c == '-').trim();
        let right = trimmed[idx..].trim_start_matches(|c: char| c.is_whitespace() || c == '-').trim();
        if left.is_empty() || right.is_empty() {
            continue;
        }
        if let Some(x_num) = right.strip_prefix('x').or_else(|| right.strip_prefix('×')) {
            if let Ok(q) = x_num.trim().parse::<f64>() {
                if q > 0.0 {
                    return Some(ClauseParsed {
                        qty: Some(q),
                        unit: None,
                        food_query: left.to_string(),
                    });
                }
            }
        }
        // Only accept numeric-led trailing tokens (avoid treating "2%" in "cottage cheese 2%" as qty)
        if right.ends_with('%') {
            continue;
        }
        if right.chars().next().is_some_and(|c| c.is_ascii_digit() || unicode_fraction_value(c).is_some()) {
            if let Some((qty, after_qty)) = parse_leading_number(right) {
                let aq = after_qty.trim();
                if aq.is_empty() {
                    return Some(ClauseParsed {
                        qty: Some(qty),
                        unit: None,
                        food_query: left.to_string(),
                    });
                }
                if let Some((unit, rem)) = parse_leading_unit(aq) {
                    if rem.trim().is_empty() {
                        return Some(ClauseParsed {
                            qty: Some(qty),
                            unit: Some(unit),
                            food_query: left.to_string(),
                        });
                    }
                }
            }
        }
    }

    None
}

fn parse_clause(clause: &str) -> ClauseParsed {
    let s = clause.trim();

    if let Some((qty, after_qty)) = parse_leading_number(s) {
        // Try parsing a unit right after the number, ONLY if food words remain after the unit!
        if let Some((unit, after_unit)) = parse_leading_unit(after_qty) {
            let cleaned_food = strip_leading_articles(after_unit).trim();
            if !cleaned_food.is_empty() {
                return ClauseParsed {
                    qty: Some(qty),
                    unit: Some(unit),
                    food_query: cleaned_food.to_string(),
                };
            }
        }

        let cleaned_food = strip_leading_articles(after_qty).trim();
        if !cleaned_food.is_empty() {
            return ClauseParsed {
                qty: Some(qty),
                unit: None,
                food_query: cleaned_food.to_string(),
            };
        }
    }

    // Check size/unit without explicit number at start: e.g. "medium banana", "large egg", "cup of oats"
    if let Some((unit, after_unit)) = parse_leading_unit(s) {
        let after_trimmed = after_unit.trim_start();
        let has_of = after_trimmed.len() > 3 && after_trimmed[..3].eq_ignore_ascii_case("of ");
        let is_size = matches!(unit, ParsedUnit::Piece(PieceSize::Small | PieceSize::Medium | PieceSize::Large));
        if is_size || has_of {
            let cleaned_food = strip_leading_articles(after_trimmed).trim();
            if !cleaned_food.is_empty() {
                return ClauseParsed {
                    qty: Some(1.0),
                    unit: Some(unit),
                    food_query: cleaned_food.to_string(),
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
    }
}

/// Resolves everyday natural-language food shorthands to exact staple names in `staples.rs`.
fn resolve_staple_alias(norm_lower: &str) -> Option<&'static str> {
    let cleaned = norm_lower
        .trim()
        .trim_matches(|c: char| !c.is_alphanumeric())
        .trim();

    // Strip non-distinguishing preparation adjectives for alias lookup
    let words: Vec<&str> = cleaned
        .split_whitespace()
        .filter(|&w| {
            !matches!(
                w,
                "fresh" | "organic" | "steamed" | "roasted" | "baked" | "grilled" | "fried"
                    | "scrambled" | "poached" | "sliced" | "chopped" | "diced" | "plain"
            )
        })
        .collect();
    let stripped = words.join(" ");

    for candidate in [cleaned, stripped.as_str()] {
        let target = match candidate {
            "egg" | "eggs" | "whole egg" | "whole eggs" | "large egg" | "large eggs" => {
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
            "pumpkin seeds" | "pepitas" => Some("Pumpkin Seeds (Pepitas)"),
            "hemp hearts" | "hemp seeds" => Some("Hemp Hearts (Shelled Hemp Seeds)"),
            "tofu" | "firm tofu" => Some("Tofu, Extra Firm (Raw)"),
            "edamame" => Some("Edamame (Boiled, Shelled)"),
            "lentils" | "cooked lentils" => Some("Lentils, Green/Brown (Cooked)"),
            "black beans" => Some("Black Beans (Canned, Drained)"),
            "chickpeas" | "garbanzo beans" => Some("Garbanzo Beans / Chickpeas"),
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
        };
        if target.is_some() {
            return target;
        }
    }
    None
}

fn match_food_item(raw_query: &str, extra_foods: &[Value]) -> Option<Value> {
    let trimmed = raw_query.trim();
    if trimmed.is_empty() {
        return None;
    }

    let smart = normalize_smart_search_query(trimmed);
    let q_folded = fold_diacritics(&smart.normalized);
    let mut q_words: Vec<String> = tokenize_words(&q_folded)
        .into_iter()
        .filter(|w| w.chars().count() >= 2)
        .collect();
    if q_words.is_empty() && q_folded.chars().count() >= 2 {
        q_words.push(q_folded.clone());
    }
    if q_folded.chars().count() < 2 {
        return None;
    }

    // 1. Score `extra_foods` (custom packs + saved meals) first!
    let mut best_extra: Option<(i32, usize, bool, &Value)> = None;
    for food in extra_foods {
        let cand = CandidateFields::from_value(food);
        let sc = score_candidate(&q_folded, &q_words, &cand);
        if sc > 0 {
            let all_words_hit = !q_words.is_empty()
                && q_words.iter().all(|qw| {
                    cand.name_words
                        .iter()
                        .any(|nw| nw == qw || nw.starts_with(qw.as_str()) || qw.starts_with(nw.as_str()))
                });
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

    // If `extra_foods` has an exact match, return it immediately!
    if let Some((_, _, _, ef)) = best_extra {
        let ef_name = fold_diacritics(ef.get("name").and_then(|v| v.as_str()).unwrap_or("").trim());
        if ef_name == q_folded {
            return Some(ef.clone());
        }
    }

    // 2. Check curated staple alias table
    let alias_staple: Option<Value> = resolve_staple_alias(&q_folded).and_then(|exact_name| {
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
    });

    // 3. Fuzzy search staples index (also stripping non-essential cooking words if needed)
    let (best_staple_score, best_staple_val) = if let Some(st) = alias_staple {
        (220, Some(st))
    } else {
        with_staple_index(|index| {
            let mut best: Option<(i32, usize, usize)> = None;
            let filtered_words: Vec<String> = q_words
                .iter()
                .filter(|w| {
                    !matches!(
                        w.as_str(),
                        "cooked" | "fresh" | "organic" | "steamed" | "roasted" | "grilled" | "raw"
                    )
                })
                .cloned()
                .collect();
            let active_words = if filtered_words.is_empty() {
                &q_words
            } else {
                &filtered_words
            };

            for (idx, entry) in index.iter().enumerate() {
                let sc = score_candidate(&q_folded, active_words, &entry.fields);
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
            match best {
                Some((sc, _, idx)) => (sc, Some(index[idx].value.clone())),
                None => (0, None),
            }
        })
    };

    // Prefer `extra_foods` when it matches all query words or beats staple score
    if let Some((extra_sc, _, all_words_hit, ef)) = best_extra {
        if best_staple_val.is_none()
            || (all_words_hit && extra_sc + 20 >= best_staple_score)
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
/// `"3/4 cup (170 g)"`, `"1/2 medium"`, `"2 slices"`, `"2 oz (4 slices)"`.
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
                let first_w = rem_l
                    .split(|ch: char| !ch.is_alphabetic())
                    .find(|w| !w.is_empty())
                    .unwrap_or("");
                if unit_keywords.iter().any(|&kw| first_w == kw) {
                    return Some(count);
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
    if (name.contains("oat") || name.contains("granola") || name.contains("cereal"))
        && !name.contains("cooked")
        && !name.contains("milk")
    {
        return 80.0;
    }
    if name.contains("spinach") || name.contains("kale") || name.contains("lettuce") || name.contains("arugula") {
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
        || name.contains("noodle"))
        && !name.contains("dry")
        && !name.contains("cake")
    {
        return 185.0;
    }
    if name.contains("rice") || name.contains("quinoa") || name.contains("lentil") {
        return 180.0;
    }
    if kind == "vegetable" || name.contains("broccoli") || name.contains("cauliflower") || name.contains("carrot") {
        return 100.0;
    }
    if kind == "nuts/seeds" || name.contains("almond") || name.contains("walnut") || name.contains("whey") {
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
    } else if name.contains("egg") && !name.contains("noodle") && !name.contains("plant") {
        Some(50.0)
    } else if name.contains("banana") {
        Some(118.0)
    } else if name.contains("apple") || name.contains("pear") {
        Some(182.0)
    } else if name.contains("avocado") {
        Some(136.0)
    } else if name.contains("orange") || name.contains("peach") {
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
    } else if name.contains("almond") && !name.contains("milk") && !name.contains("butter") {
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
        let mult = parsed.qty.unwrap_or(1.0).max(0.01);
        let amt = round1(mult * (if serving_size > 0.0 { serving_size } else { 1.0 }));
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
        Some(ParsedUnit::MetricWeight(mult)) | Some(ParsedUnit::MetricVolume(mult)) => qty * mult,
        Some(ParsedUnit::Tbsp) => {
            let per_tbsp = if serving_qty > 0.0 {
                extract_label_unit_multiplier(serving_label, &["tbsp", "tbs", "tablespoon", "tablespoons"])
                    .map(|cnt| serving_qty / cnt)
                    .unwrap_or(15.0)
            } else {
                15.0
            };
            qty * per_tbsp
        }
        Some(ParsedUnit::Tsp) => {
            let per_tsp = if serving_qty > 0.0 {
                extract_label_unit_multiplier(serving_label, &["tsp", "teaspoon", "teaspoons"])
                    .map(|cnt| serving_qty / cnt)
                    .unwrap_or(5.0)
            } else {
                5.0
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
        Some(ParsedUnit::Piece(sz)) => {
            let countable_kws = &[
                "small", "medium", "large", "fruit", "piece", "pc", "slice", "slices", "breast",
                "fillet", "steak", "wrap", "tortilla", "date", "dates", "clove", "cloves",
                "spear", "spears", "patty", "patties", "cake", "cakes", "waffle", "biscuit",
                "pepper", "can", "tin", "scoop", "whites", "bowl", "plate",
            ];
            let base_piece = if serving_qty > 0.0 {
                extract_label_unit_multiplier(serving_label, countable_kws)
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
            // Bare count like "3 eggs", "1/2 avocado", "2 tortillas"
            let countable_kws = &[
                "small", "medium", "large", "fruit", "piece", "pc", "slice", "slices", "breast",
                "fillet", "steak", "wrap", "tortilla", "date", "dates", "clove", "cloves",
                "spear", "spears", "patty", "patties", "cake", "cakes", "waffle", "biscuit",
                "pepper", "can", "tin", "scoop", "whites", "bowl", "plate",
            ];
            let per_unit = if serving_qty > 0.0 {
                extract_label_unit_multiplier(serving_label, countable_kws)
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

pub fn parse_natural_meal(text: &str, extra_foods: &[Value]) -> Value {
    let (meal_override, stripped) = extract_meal_override(text);
    let clauses = split_meal_clauses(&stripped);

    let mut items = Vec::with_capacity(clauses.len());
    let mut total_cal: i64 = 0;
    let mut total_p: f64 = 0.0;
    let mut total_c: f64 = 0.0;
    let mut total_f: f64 = 0.0;
    let mut total_fib: f64 = 0.0;

    for clause in clauses {
        let parsed = parse_clause(&clause);
        if let Some(matched_food) = match_food_item(&parsed.food_query, extra_foods) {
            let (amount, unit_label) = resolve_portion_amount(&parsed, &matched_food);
            if let Ok(scaled) = scale_food_portion(&matched_food, amount) {
                total_cal += scaled.get("calories").and_then(|v| v.as_i64()).unwrap_or(0);
                total_p += f64_field(&scaled, "protein");
                total_c += f64_field(&scaled, "carbs");
                total_f += f64_field(&scaled, "fats");
                total_fib += f64_field(&scaled, "fiber");

                items.push(json!({
                    "clause": clause,
                    "matched": true,
                    "amount": amount,
                    "unitLabel": unit_label,
                    "food": scaled
                }));
                continue;
            }
        }

        items.push(json!({
            "clause": clause,
            "matched": false,
            "amount": 0,
            "unitLabel": "",
            "food": null
        }));
    }

    json!({
        "mealOverride": meal_override,
        "items": items,
        "totals": {
            "calories": total_cal,
            "protein": round1(total_p),
            "carbs": round1(total_c),
            "fats": round1(total_f),
            "fiber": round1(total_fib)
        }
    })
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
}
