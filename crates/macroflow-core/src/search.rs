use crate::json::Value;
use crate::staples::{EXTENDED_STAPLE_FOODS, INITIAL_STAPLE_FOODS};
use crate::types::SmartSearchQuery;
use std::cell::OnceCell;
use std::collections::HashSet;

pub(crate) fn fold_diacritics(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    for ch in s.chars() {
        for low in ch.to_lowercase() {
            let mapped = match low {
                'à' | 'á' | 'â' | 'ã' | 'ä' | 'å' => 'a',
                'ç' => 'c',
                'è' | 'é' | 'ê' | 'ë' => 'e',
                'ì' | 'í' | 'î' | 'ï' => 'i',
                'ñ' => 'n',
                'ò' | 'ó' | 'ô' | 'õ' | 'ö' | 'ø' => 'o',
                'ù' | 'ú' | 'û' | 'ü' => 'u',
                'ý' | 'ÿ' => 'y',
                other => other,
            };
            out.push(mapped);
        }
    }
    out
}

fn replace_phrase_ci(input: &str, phrase: &str, replacement: &str) -> String {
    let mut out = String::with_capacity(input.len());
    let lower = input.to_ascii_lowercase();
    let phrase_lower = phrase.to_ascii_lowercase();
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

pub fn normalize_smart_search_query(raw_query: &str) -> SmartSearchQuery {
    let q_init = raw_query.trim();
    let original = q_init.to_string();
    let mut q = q_init.to_string();

    let replacements: &[(&str, &str)] = &[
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

    for &(pat, rep) in replacements {
        q = replace_phrase_ci(&q, pat, rep);
    }

    let normalized = q.split_whitespace().collect::<Vec<_>>().join(" ");
    let ql = normalized.to_ascii_lowercase();

    let inferred_store = if ql.contains("president")
        || ql.contains("loblaws")
        || ql.contains("superstore")
    {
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

fn char_bigrams(s: &str) -> Vec<(char, char)> {
    let chars: Vec<char> = s.chars().collect();
    if chars.len() < 2 {
        return Vec::new();
    }
    chars.windows(2).map(|w| (w[0], w[1])).collect()
}

pub fn dice_similarity(a: &str, b: &str) -> f64 {
    if a == b {
        return if a.is_empty() { 0.0 } else { 1.0 };
    }
    let bg_a = char_bigrams(a);
    let bg_b = char_bigrams(b);
    if bg_a.is_empty() || bg_b.is_empty() {
        return 0.0;
    }
    let mut used = vec![false; bg_b.len()];
    let mut inter = 0usize;
    for pair in &bg_a {
        if let Some(pos) = bg_b
            .iter()
            .enumerate()
            .position(|(j, p)| !used[j] && p == pair)
        {
            used[pos] = true;
            inter += 1;
        }
    }
    (2.0 * inter as f64) / ((bg_a.len() + bg_b.len()) as f64)
}

pub fn bounded_levenshtein(a: &str, b: &str, max_dist: usize) -> Option<usize> {
    let ac: Vec<char> = a.chars().collect();
    let bc: Vec<char> = b.chars().collect();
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

    let mut prev: Vec<usize> = (0..=n).collect();
    let mut curr: Vec<usize> = vec![0; n + 1];

    for i in 1..=m {
        curr[0] = i;
        let mut row_min = curr[0];
        for j in 1..=n {
            let cost = usize::from(ac[i - 1] != bc[j - 1]);
            curr[j] = (prev[j] + 1).min(curr[j - 1] + 1).min(prev[j - 1] + cost);
            if curr[j] < row_min {
                row_min = curr[j];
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

pub(crate) struct CandidateFields {
    pub(crate) name_folded: String,
    pub(crate) name_words: Vec<String>,
    pub(crate) meta_folded: String,
    pub(crate) name_char_len: usize,
}

impl CandidateFields {
    pub(crate) fn from_value(food: &Value) -> Self {
        let name = food.get("name").and_then(|v| v.as_str()).unwrap_or("");
        let brand = food.get("brand").and_then(|v| v.as_str()).unwrap_or("");
        let store = food.get("store").and_then(|v| v.as_str()).unwrap_or("");
        let food_type = food.get("type").and_then(|v| v.as_str()).unwrap_or("");

        let name_folded = fold_diacritics(name.trim());
        let name_words = tokenize_words(&name_folded);
        let meta_folded = fold_diacritics(&format!("{} {} {}", brand, store, food_type));
        let name_char_len = name.chars().count();

        Self {
            name_folded,
            name_words,
            meta_folded,
            name_char_len,
        }
    }
}

pub(crate) fn score_candidate(q_folded: &str, q_words: &[String], cand: &CandidateFields) -> i32 {
    if q_folded.is_empty() || cand.name_folded.is_empty() {
        return 0;
    }

    let mut score: i32 = 0;

    // Whole-query relevance boosts
    if cand.name_folded == q_folded {
        score += 120;
    }
    if cand.name_folded.starts_with(q_folded) {
        score += 80;
    } else if cand.name_words.iter().any(|w| w.starts_with(q_folded)) {
        score += 50;
    } else if cand.name_folded.contains(q_folded) {
        score += 30;
    }

    let mut matched_words = 0usize;
    for qw in q_words {
        let qlen = qw.chars().count();
        if qlen == 0 {
            continue;
        }
        let mut word_score = 0;

        if cand.name_words.iter().any(|nw| nw == qw) {
            word_score = 55;
        } else if cand.name_words.iter().any(|nw| nw.starts_with(qw.as_str())) {
            word_score = 50;
        } else if qlen >= 2 && cand.name_folded.contains(qw.as_str()) {
            word_score = 30;
        } else if qlen >= 2 && cand.meta_folded.contains(qw.as_str()) {
            word_score = 20;
        } else {
            // Typo-tolerant matching: bounded Levenshtein + character-bigram Dice
            let max_edits = if qlen >= 7 {
                2
            } else if qlen >= 4 {
                1
            } else {
                0
            };

            if max_edits > 0 {
                let mut best_edit: Option<usize> = None;
                for nw in &cand.name_words {
                    if nw.chars().count() < 3 {
                        continue;
                    }
                    if let Some(d) = bounded_levenshtein(qw, nw, max_edits) {
                        best_edit = Some(best_edit.map_or(d, |cur| cur.min(d)));
                        if d == 1 {
                            break;
                        }
                    }
                    // Singular/plural stem tolerance (e.g. "oatmel" vs "oatmeals")
                    if let Some(stem) = nw.strip_suffix('s') {
                        if stem.chars().count() >= 4 {
                            if let Some(d) = bounded_levenshtein(qw, stem, max_edits) {
                                best_edit = Some(best_edit.map_or(d, |cur| cur.min(d)));
                            }
                        }
                    }
                }
                if let Some(d) = best_edit {
                    word_score = word_score.max(42 - (d as i32 * 8));
                }
            }

            if word_score == 0 && qlen >= 3 {
                let mut best_dice = 0.0_f64;
                for nw in &cand.name_words {
                    if nw.chars().count() < 3 {
                        continue;
                    }
                    let sim = dice_similarity(qw, nw);
                    if sim > best_dice {
                        best_dice = sim;
                    }
                }
                if best_dice >= 0.55 {
                    word_score = (best_dice * 34.0).round() as i32;
                }
            }
        }

        if word_score > 0 {
            matched_words += 1;
            score += word_score;
        }
    }

    if score == 0 && q_folded.chars().count() >= 4 {
        let full_dice = dice_similarity(q_folded, &cand.name_folded);
        if full_dice >= 0.55 {
            score += (full_dice * 32.0).round() as i32;
        }
    }

    if q_words.len() > 1 && matched_words == q_words.len() {
        score += 25;
    }

    score
}

fn prepare_query(query: &str) -> Option<(String, Vec<String>)> {
    let trimmed = query.trim();
    if trimmed.chars().count() < 2 {
        return None;
    }
    let smart = normalize_smart_search_query(trimmed);
    let q_folded = fold_diacritics(&smart.normalized);
    let words: Vec<String> = tokenize_words(&q_folded)
        .into_iter()
        .filter(|w| w.chars().count() >= 2)
        .collect();
    if q_folded.is_empty() {
        None
    } else {
        Some((q_folded, words))
    }
}

pub fn local_fuzzy_matches(query: &str, database: &[Value]) -> Vec<Value> {
    let Some((q_folded, q_words)) = prepare_query(query) else {
        return Vec::new();
    };
    if q_words.is_empty() && q_folded.chars().count() < 2 {
        return Vec::new();
    }

    let mut scored: Vec<(i32, usize, usize, &Value)> = Vec::new();
    for (idx, food) in database.iter().enumerate() {
        let cand = CandidateFields::from_value(food);
        let sc = score_candidate(&q_folded, &q_words, &cand);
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
    pub(crate) fields: CandidateFields,
}

thread_local! {
    static STAPLE_INDEX: OnceCell<Vec<IndexedStaple>> = const { OnceCell::new() };
}

pub(crate) fn with_staple_index<R>(f: impl FnOnce(&[IndexedStaple]) -> R) -> R {
    STAPLE_INDEX.with(|cell| {
        let index = cell.get_or_init(|| {
            INITIAL_STAPLE_FOODS
                .iter()
                .chain(EXTENDED_STAPLE_FOODS.iter())
                .map(|spec| {
                    let value = spec.to_enriched_value();
                    let fields = CandidateFields::from_value(&value);
                    IndexedStaple { value, fields }
                })
                .collect()
        });
        f(index)
    })
}

pub fn search_staples(query: &str, limit: usize) -> Vec<Value> {
    let Some((q_folded, q_words)) = prepare_query(query) else {
        return Vec::new();
    };
    let cap = if limit == 0 { 25 } else { limit.min(100) };

    with_staple_index(|index| {
        let mut scored: Vec<(i32, usize, usize)> = Vec::new();
        for (idx, entry) in index.iter().enumerate() {
            let sc = score_candidate(&q_folded, &q_words, &entry.fields);
            if sc > 0 {
                scored.push((sc, entry.fields.name_char_len, idx));
            }
        }
        scored.sort_by(|a, b| {
            b.0.cmp(&a.0)
                .then_with(|| a.1.cmp(&b.1))
                .then_with(|| a.2.cmp(&b.2))
        });
        scored
            .into_iter()
            .take(cap)
            .map(|(_, _, idx)| index[idx].value.clone())
            .collect()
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
}
