use crate::barcode::barcode_candidates;
use crate::nutrition::js_round;
use crate::search::fold_diacritics;
use std::borrow::Cow;
use std::cell::RefCell;
use std::collections::HashMap;
use std::fmt::Write as _;
use std::hash::{BuildHasherDefault, Hasher};

#[derive(Default)]
struct FxHasher(u64);

impl Hasher for FxHasher {
    #[inline]
    fn finish(&self) -> u64 {
        self.0
    }

    #[inline]
    fn write(&mut self, bytes: &[u8]) {
        const K: u64 = 0x517cc1b727220a95;
        let mut h = self.0;
        let mut chunks = bytes.chunks_exact(8);
        for chunk in &mut chunks {
            let v = u64::from_le_bytes(chunk.try_into().unwrap());
            h = (h.rotate_left(5) ^ v).wrapping_mul(K);
        }
        let rem = chunks.remainder();
        if !rem.is_empty() {
            let mut tail = 0u64;
            for (i, &b) in rem.iter().enumerate() {
                tail |= (b as u64) << (i * 8);
            }
            h = (h.rotate_left(5) ^ tail).wrapping_mul(K);
        }
        self.0 = h;
    }

    #[inline]
    fn write_u64(&mut self, i: u64) {
        self.0 = (self.0.rotate_left(5) ^ i).wrapping_mul(0x517cc1b727220a95);
    }

    #[inline]
    fn write_usize(&mut self, i: usize) {
        self.write_u64(i as u64);
    }
}

type FastMap<K, V> = HashMap<K, V, BuildHasherDefault<FxHasher>>;

const FLAG_PLAIN_DESC: u8 = 1 << 0;
const FLAG_NOISY_COMPOUND: u8 = 1 << 1;
const FLAG_RAW_OR_DRY: u8 = 1 << 2;
const FLAG_COMPOSITE_TYPE: u8 = 1 << 3;
const FLAG_USDA_CHAIN: u8 = 1 << 4;

fn is_valid_micro_key(k: &str) -> bool {
    matches!(
        k,
        "vita"
            | "vitd"
            | "vite"
            | "vitk"
            | "vitc"
            | "thiamin"
            | "riboflavin"
            | "niacin"
            | "pantothenic"
            | "vitb6"
            | "biotin"
            | "folate"
            | "vitb12"
            | "calcium"
            | "iron"
            | "magnesium"
            | "phosphorus"
            | "zinc"
            | "copper"
            | "manganese"
            | "selenium"
            | "iodine"
            | "chromium"
            | "molybdenum"
            | "potassium"
            | "sodium"
    )
}

#[inline]
fn is_plain_word(w: &str) -> bool {
    matches!(
        w,
        "plain"
            | "white"
            | "brown"
            | "whole"
            | "black"
            | "green"
            | "cooked"
            | "boiled"
            | "brewed"
            | "regular"
            | "unsweetened"
            | "generic"
            | "fresh"
            | "cheddar"
            | "greek"
            | "rolled"
            | "basmati"
            | "jasmine"
            | "steamed"
            | "baked"
            | "grilled"
            | "leaf"
            | "tap"
            | "bottled"
    )
}

#[inline]
fn is_noisy_word(w: &str) -> bool {
    matches!(
        w,
        "cake"
            | "cakes"
            | "cookie"
            | "cookies"
            | "biscuit"
            | "biscuits"
            | "pie"
            | "pudding"
            | "mix"
            | "powder"
            | "instant"
            | "flavour"
            | "flavoured"
            | "flavor"
            | "flavored"
            | "sweetened"
            | "candied"
            | "milkshake"
            | "shake"
            | "nog"
            | "roll"
            | "rolls"
            | "stick"
            | "sticks"
            | "burrito"
            | "sandwich"
            | "pizza"
            | "soup"
            | "salad"
            | "dip"
            | "sauce"
            | "babyfood"
            | "infant"
            | "tundra"
            | "alaska"
            | "navajo"
            | "hopi"
            | "apache"
            | "shoshone"
            | "chips"
            | "crackers"
            | "pretzels"
            | "cereal"
            | "candy"
            | "chocolate"
            | "bar"
            | "bars"
            | "breaded"
            | "battered"
            | "casserole"
            | "lasagna"
            | "stew"
            | "gravy"
            | "curry"
            | "noodles"
            | "pasta"
            | "muffin"
            | "pancake"
            | "waffle"
            | "donut"
            | "doughnut"
            | "pastry"
            | "tart"
            | "scone"
            | "fritter"
            | "dumpling"
            | "kheer"
            | "payasam"
            | "halwa"
            | "ladoo"
            | "barfi"
            | "syrup"
            | "jam"
            | "jelly"
            | "gelato"
            | "sorbet"
            | "spanish"
            | "cheese"
            | "banana"
            | "cornbread"
            | "salvadoran"
            | "lemon"
            | "fruit"
            | "strawberry"
            | "blueberry"
            | "vanilla"
            | "cinnamon"
            | "coconut"
    )
}

#[inline]
fn is_raw_or_dry_word(w: &str) -> bool {
    matches!(
        w,
        "unprepared" | "refuse" | "raw" | "uncooked" | "dehydrated" | "dried" | "dry"
    )
}

#[inline]
fn is_user_raw_word(w: &str) -> bool {
    matches!(w, "raw" | "uncooked" | "dry" | "frozen" | "powder")
}

fn has_usda_chain(raw_lower: &str) -> bool {
    const CHAINS: [&str; 32] = [
        "mcdonald",
        "wendy",
        "burger king",
        "chick-fil-a",
        "taco bell",
        "subway",
        "domino",
        "pizza hut",
        "kfc",
        "popeyes",
        "olive garden",
        "cracker barrel",
        "applebee",
        "chili's",
        "denny",
        "ihop",
        "dunkin",
        "starbucks",
        "panera",
        "chipotle",
        "little caesars",
        "papa john",
        "arby",
        "hardee",
        "carl's jr",
        "jack in the box",
        "sonic",
        "dairy queen",
        "culver",
        "in-n-out",
        "five guys",
        "panda express",
    ];
    let bytes = raw_lower.as_bytes();
    for pat in CHAINS {
        let mut start = 0;
        while let Some(pos) = raw_lower[start..].find(pat) {
            let abs = start + pos;
            let before_ok = abs == 0 || !bytes[abs - 1].is_ascii_alphanumeric();
            let after = abs + pat.len();
            let after_ok = after >= bytes.len() || !bytes[after].is_ascii_alphanumeric();
            if before_ok && after_ok {
                return true;
            }
            start = abs + 1;
        }
    }
    false
}

pub(crate) fn fold_archive_text(s: &str) -> String {
    if s.is_ascii() {
        let mut out = String::with_capacity(s.len());
        let mut prev_space = true;
        for &b in s.as_bytes() {
            if b == b'\'' {
                continue;
            }
            if b.is_ascii_alphanumeric() {
                out.push(b.to_ascii_lowercase() as char);
                prev_space = false;
            } else if !prev_space {
                out.push(' ');
                prev_space = true;
            }
        }
        if out.ends_with(' ') {
            out.pop();
        }
        return out;
    }
    let folded = fold_diacritics(s);
    let mut out = String::with_capacity(folded.len());
    let mut prev_space = true;
    for ch in folded.chars() {
        if ch == '\'' || ch == '\u{2019}' {
            continue;
        }
        if ch.is_ascii_alphanumeric() {
            out.push(ch);
            prev_space = false;
        } else if !prev_space {
            out.push(' ');
            prev_space = true;
        }
    }
    if out.ends_with(' ') {
        out.pop();
    }
    out
}

#[inline]
fn singularize_token<'a>(tok: &'a str) -> Cow<'a, str> {
    let len = tok.len();
    if len <= 3 {
        return Cow::Borrowed(tok);
    }
    if len > 4 && tok.ends_with("ies") {
        let mut s = String::with_capacity(len - 2);
        s.push_str(&tok[..len - 3]);
        s.push('y');
        return Cow::Owned(s);
    }
    if tok.ends_with("ches")
        || tok.ends_with("shes")
        || tok.ends_with("sses")
        || tok.ends_with("xes")
        || tok.ends_with("zes")
        || tok.ends_with("oes")
    {
        return Cow::Borrowed(&tok[..len - 2]);
    }
    if tok.ends_with('s') && !tok.ends_with("ss") && !tok.ends_with("us") {
        return Cow::Borrowed(&tok[..len - 1]);
    }
    Cow::Borrowed(tok)
}

fn extract_head_segment(raw_name: &str) -> String {
    let mut cut = raw_name.len();
    if let Some(i) = raw_name.find(',') {
        if i < cut {
            cut = i;
        }
    }
    if let Some(i) = raw_name.find('(') {
        if i < cut {
            cut = i;
        }
    }
    fold_archive_text(&raw_name[..cut])
}

fn compute_row_flags(folded: &str, food_type: &str, raw_name: Option<&str>) -> u8 {
    let mut flags: u8 = 0;
    for w in folded.split(' ') {
        if is_plain_word(w) {
            flags |= FLAG_PLAIN_DESC;
        }
        if is_noisy_word(w) {
            flags |= FLAG_NOISY_COMPOUND;
        }
        if is_raw_or_dry_word(w) {
            flags |= FLAG_RAW_OR_DRY;
        }
    }
    if folded.contains("dry mix") {
        flags |= FLAG_RAW_OR_DRY;
    }
    if matches!(food_type, "Mixed Dish" | "Sweet" | "Snack") {
        flags |= FLAG_COMPOSITE_TYPE;
    }
    if let Some(rn) = raw_name {
        let low = rn.to_ascii_lowercase();
        if has_usda_chain(&low) {
            flags |= FLAG_USDA_CHAIN;
        }
    }
    flags
}

// ============================================================================
// Zero-DOM Streaming JSON Scanner for Compact Archive Files
// Parses 61,898 rows directly from raw UTF-8 bytes into typed Rust structs.
// ============================================================================

struct RawScanner<'a> {
    b: &'a [u8],
    i: usize,
}

impl<'a> RawScanner<'a> {
    #[inline]
    fn new(bytes: &'a [u8]) -> Self {
        let i = if bytes.len() >= 3 && bytes[0] == 0xEF && bytes[1] == 0xBB && bytes[2] == 0xBF {
            3
        } else {
            0
        };
        Self { b: bytes, i }
    }

    #[inline]
    fn skip_ws(&mut self) {
        while self.i < self.b.len() {
            match self.b[self.i] {
                b' ' | b'\n' | b'\r' | b'\t' => self.i += 1,
                _ => break,
            }
        }
    }

    #[inline]
    fn peek(&mut self) -> Option<u8> {
        self.skip_ws();
        self.b.get(self.i).copied()
    }

    #[inline]
    fn expect(&mut self, ch: u8) -> Result<(), ()> {
        self.skip_ws();
        if self.i < self.b.len() && self.b[self.i] == ch {
            self.i += 1;
            Ok(())
        } else {
            Err(())
        }
    }

    fn read_string(&mut self) -> Result<String, ()> {
        self.expect(b'"')?;
        let start = self.i;
        // Fast path: scan unescaped ASCII/UTF-8 bytes straight to closing quote
        while self.i < self.b.len() {
            let c = self.b[self.i];
            if c == b'"' {
                let s = std::str::from_utf8(&self.b[start..self.i]).map_err(|_| ())?;
                self.i += 1;
                return Ok(s.to_string());
            }
            if c == b'\\' {
                break;
            }
            self.i += 1;
        }
        // Slow path: string contains escape sequences
        let mut out = String::from(std::str::from_utf8(&self.b[start..self.i]).map_err(|_| ())?);
        while self.i < self.b.len() {
            let c = self.b[self.i];
            self.i += 1;
            if c == b'"' {
                return Ok(out);
            }
            if c == b'\\' {
                if self.i >= self.b.len() {
                    return Err(());
                }
                let esc = self.b[self.i];
                self.i += 1;
                match esc {
                    b'"' => out.push('"'),
                    b'\\' => out.push('\\'),
                    b'/' => out.push('/'),
                    b'b' => out.push('\u{0008}'),
                    b'f' => out.push('\u{000C}'),
                    b'n' => out.push('\n'),
                    b'r' => out.push('\r'),
                    b't' => out.push('\t'),
                    b'u' => {
                        let code = self.read_hex4()?;
                        if (0xD800..=0xDBFF).contains(&code)
                            && self.i + 6 <= self.b.len()
                            && self.b[self.i] == b'\\'
                            && self.b[self.i + 1] == b'u'
                        {
                            self.i += 2;
                            let low = self.read_hex4()?;
                            if (0xDC00..=0xDFFF).contains(&low) {
                                let cp = 0x10000 + (((code as u32 - 0xD800) << 10) | (low as u32 - 0xDC00));
                                if let Some(ch) = char::from_u32(cp) {
                                    out.push(ch);
                                }
                            }
                        } else if let Some(ch) = char::from_u32(code as u32) {
                            out.push(ch);
                        }
                    }
                    _ => return Err(()),
                }
            } else {
                // Multi-byte UTF-8 sequence
                let ch_start = self.i - 1;
                while self.i < self.b.len() && (self.b[self.i] & 0xC0) == 0x80 {
                    self.i += 1;
                }
                let seg = std::str::from_utf8(&self.b[ch_start..self.i]).map_err(|_| ())?;
                out.push_str(seg);
            }
        }
        Err(())
    }

    fn read_hex4(&mut self) -> Result<u16, ()> {
        if self.i + 4 > self.b.len() {
            return Err(());
        }
        let mut val: u16 = 0;
        for _ in 0..4 {
            let b = self.b[self.i];
            self.i += 1;
            let d = match b {
                b'0'..=b'9' => (b - b'0') as u16,
                b'a'..=b'f' => (b - b'a' + 10) as u16,
                b'A'..=b'F' => (b - b'A' + 10) as u16,
                _ => return Err(()),
            };
            val = (val << 4) | d;
        }
        Ok(val)
    }

    #[inline]
    fn read_f64(&mut self) -> Result<f64, ()> {
        self.skip_ws();
        let start = self.i;
        let b = self.b;
        let len = b.len();
        let neg = self.i < len && b[self.i] == b'-';
        if neg {
            self.i += 1;
        }
        let int_start = self.i;
        let mut mant: u64 = 0;
        let mut digits: usize = 0;
        while self.i < len && b[self.i].is_ascii_digit() {
            if digits < 15 {
                mant = mant * 10 + (b[self.i] - b'0') as u64;
            }
            digits += 1;
            self.i += 1;
        }
        let mut frac_digits: usize = 0;
        let mut has_exp = false;
        if self.i < len && b[self.i] == b'.' {
            self.i += 1;
            while self.i < len && b[self.i].is_ascii_digit() {
                if digits < 15 {
                    mant = mant * 10 + (b[self.i] - b'0') as u64;
                }
                digits += 1;
                frac_digits += 1;
                self.i += 1;
            }
        }
        if self.i < len && (b[self.i] == b'e' || b[self.i] == b'E') {
            has_exp = true;
            self.i += 1;
            if self.i < len && (b[self.i] == b'+' || b[self.i] == b'-') {
                self.i += 1;
            }
            while self.i < len && b[self.i].is_ascii_digit() {
                self.i += 1;
            }
        }
        if self.i == int_start {
            return Err(());
        }
        if !has_exp && digits <= 15 && frac_digits <= 6 {
            const POW10: [f64; 7] = [1.0, 10.0, 100.0, 1000.0, 10000.0, 100000.0, 1000000.0];
            let v = if frac_digits == 0 {
                mant as f64
            } else {
                (mant as f64) / POW10[frac_digits]
            };
            return Ok(if neg { -v } else { v });
        }
        let s = std::str::from_utf8(&b[start..self.i]).map_err(|_| ())?;
        s.parse::<f64>().map_err(|_| ())
    }

    #[inline]
    fn read_u32(&mut self) -> Result<u32, ()> {
        self.skip_ws();
        let start = self.i;
        if self.i < self.b.len() && self.b[self.i] == b'-' {
            let v = self.read_f64()?;
            return Ok(if v > 0.0 { v as u32 } else { 0 });
        }
        let mut acc: u64 = 0;
        while self.i < self.b.len() && self.b[self.i].is_ascii_digit() {
            acc = acc.saturating_mul(10).saturating_add((self.b[self.i] - b'0') as u64);
            self.i += 1;
        }
        if self.i == start {
            return Err(());
        }
        if self.i < self.b.len() && (self.b[self.i] == b'.' || self.b[self.i] == b'e' || self.b[self.i] == b'E') {
            self.i = start;
            let v = self.read_f64()?;
            return Ok(if v > 0.0 { v as u32 } else { 0 });
        }
        Ok(acc.min(u32::MAX as u64) as u32)
    }

    fn read_string_or_u32_id(&mut self) -> Result<String, ()> {
        match self.peek() {
            Some(b'"') => self.read_string(),
            Some(_) => {
                let start = self.i;
                let _ = self.read_f64()?;
                let s = std::str::from_utf8(&self.b[start..self.i]).map_err(|_| ())?;
                Ok(s.to_string())
            }
            None => Err(()),
        }
    }

    fn read_string_array(&mut self) -> Result<Vec<String>, ()> {
        self.expect(b'[')?;
        let mut out = Vec::new();
        if self.peek() == Some(b']') {
            self.i += 1;
            return Ok(out);
        }
        loop {
            out.push(self.read_string()?);
            match self.peek() {
                Some(b',') => self.i += 1,
                Some(b']') => {
                    self.i += 1;
                    return Ok(out);
                }
                _ => return Err(()),
            }
        }
    }

    fn read_micro_pairs(&mut self) -> Result<Vec<(u16, f64)>, ()> {
        self.expect(b'[')?;
        let mut out = Vec::new();
        if self.peek() == Some(b']') {
            self.i += 1;
            return Ok(out);
        }
        loop {
            let idx = self.read_u32()? as u16;
            self.expect(b',')?;
            let val = self.read_f64()?;
            out.push((idx, val));
            match self.peek() {
                Some(b',') => self.i += 1,
                Some(b']') => {
                    self.i += 1;
                    return Ok(out);
                }
                _ => return Err(()),
            }
        }
    }

    fn skip_value(&mut self) -> Result<(), ()> {
        match self.peek() {
            Some(b'"') => {
                let _ = self.read_string()?;
                Ok(())
            }
            Some(b'[') => {
                self.i += 1;
                if self.peek() == Some(b']') {
                    self.i += 1;
                    return Ok(());
                }
                loop {
                    self.skip_value()?;
                    match self.peek() {
                        Some(b',') => self.i += 1,
                        Some(b']') => {
                            self.i += 1;
                            return Ok(());
                        }
                        _ => return Err(()),
                    }
                }
            }
            Some(b'{') => {
                self.i += 1;
                if self.peek() == Some(b'}') {
                    self.i += 1;
                    return Ok(());
                }
                loop {
                    let _ = self.read_string()?;
                    self.expect(b':')?;
                    self.skip_value()?;
                    match self.peek() {
                        Some(b',') => self.i += 1,
                        Some(b'}') => {
                            self.i += 1;
                            return Ok(());
                        }
                        _ => return Err(()),
                    }
                }
            }
            Some(b't') => {
                if self.b[self.i..].starts_with(b"true") {
                    self.i += 4;
                    Ok(())
                } else {
                    Err(())
                }
            }
            Some(b'f') => {
                if self.b[self.i..].starts_with(b"false") {
                    self.i += 5;
                    Ok(())
                } else {
                    Err(())
                }
            }
            Some(b'n') => {
                if self.b[self.i..].starts_with(b"null") {
                    self.i += 4;
                    Ok(())
                } else {
                    Err(())
                }
            }
            Some(_) => {
                let _ = self.read_f64()?;
                Ok(())
            }
            None => Err(()),
        }
    }
}

// ============================================================================
// Generation-Stamped Flat Scratchpad for Zero-HashMap Query Intersections
// ============================================================================

struct QueryScratch {
    stamp: Vec<u16>,
    hits: Vec<u8>,
    exact: Vec<u8>,
    exact_tok_stamp: Vec<u16>,
    tok_stamp: Vec<u16>,
    touched: Vec<u32>,
    gen: u16,
    tok_gen: u16,
}

impl QueryScratch {
    fn new() -> Self {
        Self {
            stamp: Vec::new(),
            hits: Vec::new(),
            exact: Vec::new(),
            exact_tok_stamp: Vec::new(),
            tok_stamp: Vec::new(),
            touched: Vec::with_capacity(512),
            gen: 0,
            tok_gen: 0,
        }
    }

    fn prepare(&mut self, num_rows: usize) {
        if self.stamp.len() < num_rows {
            self.stamp.resize(num_rows, 0);
            self.hits.resize(num_rows, 0);
            self.exact.resize(num_rows, 0);
            self.exact_tok_stamp.resize(num_rows, 0);
            self.tok_stamp.resize(num_rows, 0);
        }
        self.gen = self.gen.wrapping_add(1);
        if self.gen == 0 {
            self.stamp.fill(0);
            self.gen = 1;
        }
        self.touched.clear();
    }

    fn next_tok_gen(&mut self) -> u16 {
        self.tok_gen = self.tok_gen.wrapping_add(1);
        if self.tok_gen == 0 {
            self.tok_stamp.fill(0);
            self.exact_tok_stamp.fill(0);
            self.tok_gen = 1;
        }
        self.tok_gen
    }

    fn accumulate_token(
        &mut self,
        token_map: &FastMap<String, Vec<u32>>,
        unique_tokens: &[String],
        tok: &str,
        stem: &str,
    ) {
        let tg = self.next_tok_gen();
        let g = self.gen;
        let mut exact_count: usize = 0;

        if let Some(list) = token_map.get(tok) {
            for &row_idx in list {
                let r = row_idx as usize;
                if self.exact_tok_stamp[r] != tg {
                    self.exact_tok_stamp[r] = tg;
                    self.tok_stamp[r] = tg;
                    exact_count += 1;
                    if self.stamp[r] != g {
                        self.stamp[r] = g;
                        self.hits[r] = 1;
                        self.exact[r] = 1;
                        self.touched.push(row_idx);
                    } else {
                        self.hits[r] = self.hits[r].saturating_add(1);
                        self.exact[r] = self.exact[r].saturating_add(1);
                    }
                }
            }
        }
        if stem != tok {
            if let Some(list) = token_map.get(stem) {
                for &row_idx in list {
                    let r = row_idx as usize;
                    if self.exact_tok_stamp[r] != tg {
                        self.exact_tok_stamp[r] = tg;
                        self.tok_stamp[r] = tg;
                        exact_count += 1;
                        if self.stamp[r] != g {
                            self.stamp[r] = g;
                            self.hits[r] = 1;
                            self.exact[r] = 1;
                            self.touched.push(row_idx);
                        } else {
                            self.hits[r] = self.hits[r].saturating_add(1);
                            self.exact[r] = self.exact[r].saturating_add(1);
                        }
                    }
                }
            }
        }

        if exact_count < 8 && tok.len() >= 3 {
            let lo = unique_tokens.partition_point(|t| t.as_str() < tok);
            let mut matched_tokens = 0usize;
            for t in &unique_tokens[lo..] {
                if matched_tokens >= 48 || !t.starts_with(tok) {
                    break;
                }
                matched_tokens += 1;
                if let Some(list) = token_map.get(t) {
                    for &row_idx in list {
                        let r = row_idx as usize;
                        if self.tok_stamp[r] != tg {
                            self.tok_stamp[r] = tg;
                            if self.stamp[r] != g {
                                self.stamp[r] = g;
                                self.hits[r] = 1;
                                self.exact[r] = 0;
                                self.touched.push(row_idx);
                            } else {
                                self.hits[r] = self.hits[r].saturating_add(1);
                            }
                        }
                    }
                }
            }
        }
    }
}

// ============================================================================
// Direct Fast JSON Writers (Zero Intermediate Value Tree!)
// ============================================================================

fn write_json_str(out: &mut String, s: &str) {
    out.push('"');
    let bytes = s.as_bytes();
    let mut last = 0;
    for (i, &b) in bytes.iter().enumerate() {
        let esc = match b {
            b'"' => "\\\"",
            b'\\' => "\\\\",
            b'\n' => "\\n",
            b'\r' => "\\r",
            b'\t' => "\\t",
            0x00..=0x1F => {
                if i > last {
                    out.push_str(&s[last..i]);
                }
                let _ = write!(out, "\\u{:04x}", b);
                last = i + 1;
                continue;
            }
            _ => continue,
        };
        if i > last {
            out.push_str(&s[last..i]);
        }
        out.push_str(esc);
        last = i + 1;
    }
    if last < bytes.len() {
        out.push_str(&s[last..]);
    }
    out.push('"');
}

#[inline]
fn write_json_num(out: &mut String, n: f64) {
    if !n.is_finite() {
        out.push('0');
        return;
    }
    if n == 0.0 {
        out.push('0');
    } else if n.fract() == 0.0 && n.abs() < 1e15 {
        let _ = write!(out, "{}", n as i64);
    } else {
        let _ = write!(out, "{}", n);
    }
}

#[inline]
fn push_token_row(token_map: &mut FastMap<String, Vec<u32>>, tok: &str, row_idx: u32) {
    if let Some(bucket) = token_map.get_mut(tok) {
        if bucket.last().copied() != Some(row_idx) {
            bucket.push(row_idx);
        }
    } else {
        token_map.insert(tok.to_string(), vec![row_idx]);
    }
}

fn index_row_tokens(folded: &str, row_idx: u32, token_map: &mut FastMap<String, Vec<u32>>) {
    for w in folded.split(' ') {
        if w.len() < 2 {
            continue;
        }
        push_token_row(token_map, w, row_idx);
        let stem = singularize_token(w);
        if stem.as_ref() != w && stem.len() >= 2 {
            push_token_row(token_map, stem.as_ref(), row_idx);
        }
    }
}

#[inline]
fn sort_scored_top_k(scored: &mut Vec<(u32, f64)>, cap: usize) {
    let cmp = |a: &(u32, f64), b: &(u32, f64)| {
        b.1.partial_cmp(&a.1)
            .unwrap_or(std::cmp::Ordering::Equal)
            .then_with(|| a.0.cmp(&b.0))
    };
    if scored.len() > cap {
        scored.select_nth_unstable_by(cap, cmp);
        scored.truncate(cap);
    }
    scored.sort_unstable_by(cmp);
}

// ============================================================================
// 1. USDA FoodData Central Archive (12,299 official lab foods)
// ============================================================================

struct UsdaRow {
    fdc_id: String,
    name: String,
    folded_name: String,
    head_segment: String,
    type_idx: u16,
    src_idx: u8,
    calories: f64,
    protein: f64,
    carbs: f64,
    fats: f64,
    fiber: f64,
    sugar: f64,
    saturated_fat: f64,
    unit_idx: u8,
    serving_qty: f64,
    serving_label: String,
    micros: Vec<(u16, f64)>,
    flags: u8,
}

struct UsdaArchiveIndex {
    sources: Vec<String>,
    types: Vec<String>,
    micros: Vec<String>,
    units: Vec<String>,
    rows: Vec<UsdaRow>,
    token_map: FastMap<String, Vec<u32>>,
    unique_tokens: Vec<String>,
}

impl UsdaArchiveIndex {
    fn from_json_bytes(bytes: &[u8]) -> Option<Self> {
        let mut sc = RawScanner::new(bytes);
        sc.expect(b'{').ok()?;
        let mut sources = Vec::new();
        let mut types = Vec::new();
        let mut micros = Vec::new();
        let mut units = Vec::new();
        let mut raw_rows: Vec<UsdaRow> = Vec::new();

        if sc.peek() != Some(b'}') {
            loop {
                let key = sc.read_string().ok()?;
                sc.expect(b':').ok()?;
                match key.as_str() {
                    "s" => sources = sc.read_string_array().ok()?,
                    "t" => types = sc.read_string_array().ok()?,
                    "m" => micros = sc.read_string_array().ok()?,
                    "u" => units = sc.read_string_array().ok()?,
                    "d" => {
                        sc.expect(b'[').ok()?;
                        if sc.peek() != Some(b']') {
                            raw_rows.reserve(12400);
                            loop {
                                sc.expect(b'[').ok()?;
                                let fdc_id = sc.read_string_or_u32_id().ok()?;
                                sc.expect(b',').ok()?;
                                let name = sc.read_string().ok()?;
                                sc.expect(b',').ok()?;
                                let type_idx = sc.read_u32().ok()? as u16;
                                sc.expect(b',').ok()?;
                                let src_idx = sc.read_u32().ok()? as u8;
                                sc.expect(b',').ok()?;
                                let calories = sc.read_f64().ok()?;
                                sc.expect(b',').ok()?;
                                let protein = sc.read_f64().ok()?;
                                sc.expect(b',').ok()?;
                                let carbs = sc.read_f64().ok()?;
                                sc.expect(b',').ok()?;
                                let fats = sc.read_f64().ok()?;
                                sc.expect(b',').ok()?;
                                let fiber = sc.read_f64().ok()?;
                                sc.expect(b',').ok()?;
                                let sugar = sc.read_f64().ok()?;
                                sc.expect(b',').ok()?;
                                let saturated_fat = sc.read_f64().ok()?;
                                sc.expect(b',').ok()?;
                                let unit_idx = sc.read_u32().ok()? as u8;
                                sc.expect(b',').ok()?;
                                let serving_qty = sc.read_f64().ok()?;
                                sc.expect(b',').ok()?;
                                let serving_label = sc.read_string().ok()?;
                                sc.expect(b',').ok()?;
                                let row_micros = sc.read_micro_pairs().ok()?;
                                sc.expect(b']').ok()?;

                                let folded_name = fold_archive_text(&name);
                                let head_raw = extract_head_segment(&name);
                                let head_segment = if head_raw.is_empty() {
                                    folded_name.clone()
                                } else {
                                    head_raw
                                };
                                raw_rows.push(UsdaRow {
                                    fdc_id,
                                    name,
                                    folded_name,
                                    head_segment,
                                    type_idx,
                                    src_idx,
                                    calories,
                                    protein,
                                    carbs,
                                    fats,
                                    fiber,
                                    sugar,
                                    saturated_fat,
                                    unit_idx,
                                    serving_qty,
                                    serving_label,
                                    micros: row_micros,
                                    flags: 0,
                                });

                                match sc.peek() {
                                    Some(b',') => sc.i += 1,
                                    Some(b']') => {
                                        sc.i += 1;
                                        break;
                                    }
                                    _ => return None,
                                }
                            }
                        } else {
                            sc.i += 1;
                        }
                    }
                    _ => sc.skip_value().ok()?,
                }
                match sc.peek() {
                    Some(b',') => sc.i += 1,
                    Some(b'}') => break,
                    _ => return None,
                }
            }
        }

        if raw_rows.is_empty() || sources.is_empty() || types.is_empty() || micros.is_empty() {
            return None;
        }

        let mut token_map: FastMap<String, Vec<u32>> =
            FastMap::with_capacity_and_hasher(14000, Default::default());
        for (i, row) in raw_rows.iter_mut().enumerate() {
            let ftype = types.get(row.type_idx as usize).map(String::as_str).unwrap_or("");
            row.flags = compute_row_flags(&row.folded_name, ftype, Some(&row.name));
            if !row.folded_name.is_empty() {
                index_row_tokens(&row.folded_name, i as u32, &mut token_map);
            }
        }
        let mut unique_tokens: Vec<String> = token_map.keys().cloned().collect();
        unique_tokens.sort_unstable();

        Some(Self {
            sources,
            types,
            micros,
            units,
            rows: raw_rows,
            token_map,
            unique_tokens,
        })
    }

    fn row_is_prepared_or_chain(&self, row: &UsdaRow) -> bool {
        (row.flags & (FLAG_COMPOSITE_TYPE | FLAG_USDA_CHAIN)) != 0
    }

    fn write_food_json(&self, row: &UsdaRow, out: &mut String) {
        let food_type = self
            .types
            .get(row.type_idx as usize)
            .map(String::as_str)
            .unwrap_or("Mixed Dish");
        let src_label = self
            .sources
            .get(row.src_idx as usize)
            .map(String::as_str)
            .unwrap_or("USDA FoodData Central");
        let serving_unit = if !self.units.is_empty() {
            if self.units.get(row.unit_idx as usize).map(String::as_str) == Some("ml") {
                "ml"
            } else {
                "g"
            }
        } else if row.unit_idx == 1 {
            "ml"
        } else {
            "g"
        };
        let serving_qty = if row.serving_qty != 0.0 {
            row.serving_qty
        } else {
            100.0
        };
        let is_prep = self.row_is_prepared_or_chain(row);
        let region = if is_prep {
            "North American & Oceanian"
        } else {
            "Global Staple"
        };
        let cuisine = if is_prep { "American" } else { "Global Staple" };
        let net_carbs = js_round((row.carbs - row.fiber).max(0.0) * 10.0) / 10.0;

        out.push_str("{\"id\":\"usda_fdc_");
        out.push_str(&row.fdc_id);
        out.push_str("\",\"name\":");
        write_json_str(out, &row.name);
        out.push_str(",\"type\":");
        write_json_str(out, food_type);
        out.push_str(",\"cuisine\":");
        write_json_str(out, cuisine);
        out.push_str(",\"region\":");
        write_json_str(out, region);
        out.push_str(",\"calories\":");
        write_json_num(out, row.calories);
        out.push_str(",\"protein\":");
        write_json_num(out, row.protein);
        out.push_str(",\"carbs\":");
        write_json_num(out, row.carbs);
        out.push_str(",\"fats\":");
        write_json_num(out, row.fats);
        out.push_str(",\"fiber\":");
        write_json_num(out, row.fiber);
        out.push_str(",\"sugar\":");
        write_json_num(out, row.sugar);
        out.push_str(",\"saturatedFat\":");
        write_json_num(out, row.saturated_fat);
        out.push_str(",\"netCarbs\":");
        write_json_num(out, net_carbs);
        out.push_str(",\"servingSize\":100,\"servingUnit\":\"");
        out.push_str(serving_unit);
        out.push_str("\",\"servingQuantity\":");
        write_json_num(out, serving_qty);
        out.push_str(",\"servingLabel\":");
        if row.serving_label.is_empty() {
            out.push_str("\"100 ");
            out.push_str(serving_unit);
            out.push('"');
        } else {
            write_json_str(out, &row.serving_label);
        }
        out.push_str(",\"source\":");
        write_json_str(out, src_label);
        out.push_str(",\"store\":");
        write_json_str(out, src_label);
        out.push_str(",\"micros\":{");
        let mut first_m = true;
        for &(m_idx, m_val) in &row.micros {
            if m_val > 0.0 {
                if let Some(mk) = self.micros.get(m_idx as usize) {
                    if is_valid_micro_key(mk) {
                        if !first_m {
                            out.push(',');
                        }
                        first_m = false;
                        write_json_str(out, mk);
                        out.push(':');
                        write_json_num(out, m_val);
                    }
                }
            }
        }
        out.push_str("},\"hasName\":true,\"missingNutrition\":false}");
    }

    fn search(&self, query: &str, limit: usize, cuisine_filter: &str, scratch: &mut QueryScratch) -> String {
        let filter_lower = cuisine_filter.trim().to_ascii_lowercase();
        if !filter_lower.is_empty()
            && !matches!(
                filter_lower.as_str(),
                "all" | "global staple" | "north american & oceanian" | "american"
            )
        {
            return "[]".to_string();
        }
        let norm_q = fold_archive_text(query);
        if norm_q.len() < 2 {
            return "[]".to_string();
        }
        let raw_tokens: Vec<&str> = norm_q.split(' ').filter(|w| w.len() >= 2).collect();
        if raw_tokens.is_empty() {
            return "[]".to_string();
        }

        scratch.prepare(self.rows.len());
        let stems: Vec<Cow<'_, str>> = raw_tokens.iter().map(|t| singularize_token(t)).collect();
        for (tok, stem) in raw_tokens.iter().zip(stems.iter()) {
            scratch.accumulate_token(&self.token_map, &self.unique_tokens, tok, stem.as_ref());
        }

        let min_hits: u8 = if raw_tokens.len() <= 2 {
            raw_tokens.len() as u8
        } else {
            (raw_tokens.len() - 1) as u8
        };
        let user_asked_raw = raw_tokens.iter().any(|w| is_user_raw_word(w));
        let user_asked_noisy = raw_tokens.iter().any(|w| is_noisy_word(w));
        let is_single = raw_tokens.len() == 1;
        let single_stem = if is_single { stems[0].as_ref() } else { "" };
        let want_na = filter_lower == "north american & oceanian" || filter_lower == "american";
        let want_global = filter_lower == "global staple";

        let mut scored: Vec<(u32, f64)> = Vec::with_capacity(scratch.touched.len().min(512));
        let norm_q_sp = format!("{} ", norm_q);
        let sp_norm_q = format!(" {}", norm_q);
        let sp_norm_q_sp = format!(" {} ", norm_q);
        let sp_single_stem = if is_single && !single_stem.is_empty() {
            format!(" {}", single_stem)
        } else {
            String::new()
        };

        for &row_idx in &scratch.touched {
            let r = row_idx as usize;
            let hits = scratch.hits[r];
            if hits < min_hits {
                continue;
            }
            let row = &self.rows[r];
            if want_na && !self.row_is_prepared_or_chain(row) {
                continue;
            }
            if want_global && self.row_is_prepared_or_chain(row) {
                continue;
            }
            let folded_name = &row.folded_name;
            let head = &row.head_segment;
            let flags = row.flags;
            let exact_hits = scratch.exact[r];
            let mut score: f64 = (hits as f64) * 110.0 + (exact_hits as f64) * 45.0;
            if hits as usize == raw_tokens.len() {
                score += 90.0;
            }

            if folded_name == &norm_q {
                score += 320.0;
            } else if head == &norm_q
                || (is_single && (head == single_stem || singularize_token(head).as_ref() == single_stem))
            {
                score += 250.0;
            } else if is_single
                && (head.ends_with(&sp_norm_q)
                    || (!sp_single_stem.is_empty() && head.ends_with(&sp_single_stem)))
                && head.bytes().filter(|&b| b == b' ').count() <= 1
            {
                score += 215.0;
            } else if !is_single && (head == &norm_q || head.starts_with(&norm_q)) {
                score += 215.0;
            } else if folded_name.starts_with(&norm_q_sp) || folded_name.starts_with(&norm_q) {
                score += if is_single { 125.0 } else { 185.0 };
            } else if folded_name.contains(&sp_norm_q_sp) || folded_name.ends_with(&sp_norm_q) {
                score += if is_single { 105.0 } else { 120.0 };
            } else if folded_name.contains(&norm_q) {
                score += 75.0;
            }

            score += match row.src_idx {
                0 => 45.0,
                1 => 22.0,
                _ => 14.0,
            };
            if (flags & FLAG_PLAIN_DESC) != 0 {
                score += 22.0;
            }
            if is_single
                && !user_asked_noisy
                && (flags & (FLAG_NOISY_COMPOUND | FLAG_COMPOSITE_TYPE)) != 0
            {
                score -= 48.0;
            }
            score -= (folded_name.len() as f64 * 0.45).min(55.0);
            if !user_asked_raw && (flags & FLAG_RAW_OR_DRY) != 0 {
                score -= 18.0;
            }

            scored.push((row_idx, score));
        }

        if scored.is_empty() {
            return "[]".to_string();
        }
        let cap = limit.max(1);
        sort_scored_top_k(&mut scored, cap);

        let mut out = String::with_capacity(cap * 420);
        out.push('[');
        for (count, (row_idx, _)) in scored.into_iter().take(cap).enumerate() {
            if count > 0 {
                out.push(',');
            }
            self.write_food_json(&self.rows[row_idx as usize], &mut out);
        }
        out.push(']');
        out
    }
}

// ============================================================================
// 2. Official World Nutrients Archive (17,784 official lab foods across 8 NDBs)
// ============================================================================

struct WorldRow {
    id_str: String,
    name: String,
    folded_name: String,
    head_segment: String,
    type_idx: u16,
    src_idx: u16,
    calories: f64,
    protein: f64,
    carbs: f64,
    fats: f64,
    fiber: f64,
    sugar: f64,
    saturated_fat: f64,
    unit_idx: u8,
    serving_qty: f64,
    serving_label: String,
    micros: Vec<(u16, f64)>,
    region_idx: u16,
    cuisine_idx: u16,
    flags: u8,
}

struct WorldArchiveIndex {
    sources: Vec<String>,
    types: Vec<String>,
    regions: Vec<String>,
    regions_lower: Vec<String>,
    cuisines: Vec<String>,
    cuisines_lower: Vec<String>,
    micros: Vec<String>,
    rows: Vec<WorldRow>,
    token_map: FastMap<String, Vec<u32>>,
    unique_tokens: Vec<String>,
}

impl WorldArchiveIndex {
    fn from_json_bytes(bytes: &[u8]) -> Option<Self> {
        let mut sc = RawScanner::new(bytes);
        sc.expect(b'{').ok()?;
        let mut sources = Vec::new();
        let mut types = Vec::new();
        let mut regions = Vec::new();
        let mut cuisines = Vec::new();
        let mut micros = Vec::new();
        let mut raw_rows: Vec<WorldRow> = Vec::new();

        if sc.peek() != Some(b'}') {
            loop {
                let key = sc.read_string().ok()?;
                sc.expect(b':').ok()?;
                match key.as_str() {
                    "s" => sources = sc.read_string_array().ok()?,
                    "t" => types = sc.read_string_array().ok()?,
                    "r" => regions = sc.read_string_array().ok()?,
                    "c" => cuisines = sc.read_string_array().ok()?,
                    "m" => micros = sc.read_string_array().ok()?,
                    "d" => {
                        sc.expect(b'[').ok()?;
                        if sc.peek() != Some(b']') {
                            raw_rows.reserve(18000);
                            loop {
                                sc.expect(b'[').ok()?;
                                let id_str = sc.read_string_or_u32_id().ok()?;
                                sc.expect(b',').ok()?;
                                let name = sc.read_string().ok()?;
                                sc.expect(b',').ok()?;
                                let type_idx = sc.read_u32().ok()? as u16;
                                sc.expect(b',').ok()?;
                                let src_idx = sc.read_u32().ok()? as u16;
                                sc.expect(b',').ok()?;
                                let calories = sc.read_f64().ok()?;
                                sc.expect(b',').ok()?;
                                let protein = sc.read_f64().ok()?;
                                sc.expect(b',').ok()?;
                                let carbs = sc.read_f64().ok()?;
                                sc.expect(b',').ok()?;
                                let fats = sc.read_f64().ok()?;
                                sc.expect(b',').ok()?;
                                let fiber = sc.read_f64().ok()?;
                                sc.expect(b',').ok()?;
                                let sugar = sc.read_f64().ok()?;
                                sc.expect(b',').ok()?;
                                let saturated_fat = sc.read_f64().ok()?;
                                sc.expect(b',').ok()?;
                                let unit_idx = sc.read_u32().ok()? as u8;
                                sc.expect(b',').ok()?;
                                let serving_qty = sc.read_f64().ok()?;
                                sc.expect(b',').ok()?;
                                let serving_label = sc.read_string().ok()?;
                                sc.expect(b',').ok()?;
                                let row_micros = sc.read_micro_pairs().ok()?;
                                sc.expect(b',').ok()?;
                                let region_idx = sc.read_u32().ok()? as u16;
                                sc.expect(b',').ok()?;
                                let cuisine_idx = sc.read_u32().ok()? as u16;
                                sc.expect(b']').ok()?;

                                let folded_name = fold_archive_text(&name);
                                let head_raw = extract_head_segment(&name);
                                let head_segment = if head_raw.is_empty() {
                                    folded_name.clone()
                                } else {
                                    head_raw
                                };
                                raw_rows.push(WorldRow {
                                    id_str,
                                    name,
                                    folded_name,
                                    head_segment,
                                    type_idx,
                                    src_idx,
                                    calories,
                                    protein,
                                    carbs,
                                    fats,
                                    fiber,
                                    sugar,
                                    saturated_fat,
                                    unit_idx,
                                    serving_qty,
                                    serving_label,
                                    micros: row_micros,
                                    region_idx,
                                    cuisine_idx,
                                    flags: 0,
                                });

                                match sc.peek() {
                                    Some(b',') => sc.i += 1,
                                    Some(b']') => {
                                        sc.i += 1;
                                        break;
                                    }
                                    _ => return None,
                                }
                            }
                        } else {
                            sc.i += 1;
                        }
                    }
                    _ => sc.skip_value().ok()?,
                }
                match sc.peek() {
                    Some(b',') => sc.i += 1,
                    Some(b'}') => break,
                    _ => return None,
                }
            }
        }

        if raw_rows.is_empty()
            || sources.is_empty()
            || types.is_empty()
            || regions.is_empty()
            || cuisines.is_empty()
            || micros.is_empty()
        {
            return None;
        }

        let regions_lower: Vec<String> = regions.iter().map(|s| s.to_ascii_lowercase()).collect();
        let cuisines_lower: Vec<String> = cuisines.iter().map(|s| s.to_ascii_lowercase()).collect();

        let mut token_map: FastMap<String, Vec<u32>> =
            FastMap::with_capacity_and_hasher(20000, Default::default());
        for (i, row) in raw_rows.iter_mut().enumerate() {
            let ftype = types.get(row.type_idx as usize).map(String::as_str).unwrap_or("");
            row.flags = compute_row_flags(&row.folded_name, ftype, None);
            if !row.folded_name.is_empty() {
                index_row_tokens(&row.folded_name, i as u32, &mut token_map);
            }
        }
        let mut unique_tokens: Vec<String> = token_map.keys().cloned().collect();
        unique_tokens.sort_unstable();

        Some(Self {
            sources,
            types,
            regions,
            regions_lower,
            cuisines,
            cuisines_lower,
            micros,
            rows: raw_rows,
            token_map,
            unique_tokens,
        })
    }

    fn write_food_json(&self, row: &WorldRow, out: &mut String) {
        let food_type = self
            .types
            .get(row.type_idx as usize)
            .map(String::as_str)
            .unwrap_or("Mixed Dish");
        let src_label = self
            .sources
            .get(row.src_idx as usize)
            .map(String::as_str)
            .unwrap_or("Official NDB");
        let serving_unit = if row.unit_idx == 1 { "ml" } else { "g" };
        let serving_qty = if row.serving_qty != 0.0 {
            row.serving_qty
        } else {
            100.0
        };
        let region = self
            .regions
            .get(row.region_idx as usize)
            .map(String::as_str)
            .unwrap_or("Global Staple");
        let cuisine = self
            .cuisines
            .get(row.cuisine_idx as usize)
            .map(String::as_str)
            .unwrap_or(region);
        let net_carbs = js_round((row.carbs - row.fiber).max(0.0) * 10.0) / 10.0;

        out.push_str("{\"id\":");
        let full_id = format!("world_ndb_{}", row.id_str);
        write_json_str(out, &full_id);
        out.push_str(",\"name\":");
        write_json_str(out, &row.name);
        out.push_str(",\"type\":");
        write_json_str(out, food_type);
        out.push_str(",\"cuisine\":");
        write_json_str(out, cuisine);
        out.push_str(",\"region\":");
        write_json_str(out, region);
        out.push_str(",\"calories\":");
        write_json_num(out, row.calories);
        out.push_str(",\"protein\":");
        write_json_num(out, row.protein);
        out.push_str(",\"carbs\":");
        write_json_num(out, row.carbs);
        out.push_str(",\"fats\":");
        write_json_num(out, row.fats);
        out.push_str(",\"fiber\":");
        write_json_num(out, row.fiber);
        out.push_str(",\"sugar\":");
        write_json_num(out, row.sugar);
        out.push_str(",\"saturatedFat\":");
        write_json_num(out, row.saturated_fat);
        out.push_str(",\"netCarbs\":");
        write_json_num(out, net_carbs);
        out.push_str(",\"servingSize\":100,\"servingUnit\":\"");
        out.push_str(serving_unit);
        out.push_str("\",\"servingQuantity\":");
        write_json_num(out, serving_qty);
        out.push_str(",\"servingLabel\":");
        if row.serving_label.is_empty() {
            out.push_str("\"100 ");
            out.push_str(serving_unit);
            out.push('"');
        } else {
            write_json_str(out, &row.serving_label);
        }
        out.push_str(",\"source\":");
        write_json_str(out, src_label);
        out.push_str(",\"store\":");
        write_json_str(out, src_label);
        out.push_str(",\"micros\":{");
        let mut first_m = true;
        for &(m_idx, m_val) in &row.micros {
            if m_val > 0.0 {
                if let Some(mk) = self.micros.get(m_idx as usize) {
                    if is_valid_micro_key(mk) {
                        if !first_m {
                            out.push(',');
                        }
                        first_m = false;
                        write_json_str(out, mk);
                        out.push(':');
                        write_json_num(out, m_val);
                    }
                }
            }
        }
        out.push_str("},\"hasName\":true,\"missingNutrition\":false}");
    }

    fn search(&self, query: &str, limit: usize, cuisine_filter: &str, scratch: &mut QueryScratch) -> String {
        let norm_q = fold_archive_text(query);
        if norm_q.len() < 2 {
            return "[]".to_string();
        }
        let raw_tokens: Vec<&str> = norm_q.split(' ').filter(|w| w.len() >= 2).collect();
        if raw_tokens.is_empty() {
            return "[]".to_string();
        }
        let filter_lower = cuisine_filter.trim().to_ascii_lowercase();
        let has_filter = !filter_lower.is_empty() && filter_lower != "all";

        scratch.prepare(self.rows.len());
        let stems: Vec<Cow<'_, str>> = raw_tokens.iter().map(|t| singularize_token(t)).collect();
        for (tok, stem) in raw_tokens.iter().zip(stems.iter()) {
            scratch.accumulate_token(&self.token_map, &self.unique_tokens, tok, stem.as_ref());
        }

        let min_hits: u8 = if raw_tokens.len() <= 2 {
            raw_tokens.len() as u8
        } else {
            (raw_tokens.len() - 1) as u8
        };
        let user_asked_raw = raw_tokens.iter().any(|w| is_user_raw_word(w));
        let user_asked_noisy = raw_tokens.iter().any(|w| is_noisy_word(w));
        let is_single = raw_tokens.len() == 1;
        let single_stem = if is_single { stems[0].as_ref() } else { "" };

        let mut scored: Vec<(u32, f64)> = Vec::with_capacity(scratch.touched.len().min(512));
        let norm_q_sp = format!("{} ", norm_q);
        let sp_norm_q = format!(" {}", norm_q);
        let sp_norm_q_sp = format!(" {} ", norm_q);
        let sp_single_stem = if is_single && !single_stem.is_empty() {
            format!(" {}", single_stem)
        } else {
            String::new()
        };

        for &row_idx in &scratch.touched {
            let r = row_idx as usize;
            let hits = scratch.hits[r];
            if hits < min_hits {
                continue;
            }
            let row = &self.rows[r];
            if has_filter {
                let reg = self
                    .regions_lower
                    .get(row.region_idx as usize)
                    .map(String::as_str)
                    .unwrap_or("");
                let cui = self
                    .cuisines_lower
                    .get(row.cuisine_idx as usize)
                    .map(String::as_str)
                    .unwrap_or("");
                if reg != filter_lower && cui != filter_lower {
                    continue;
                }
            }

            let folded_name = &row.folded_name;
            let head = &row.head_segment;
            let flags = row.flags;
            let exact_hits = scratch.exact[r];
            let mut score: f64 = (hits as f64) * 110.0 + (exact_hits as f64) * 45.0;
            if hits as usize == raw_tokens.len() {
                score += 90.0;
            }

            if folded_name == &norm_q {
                score += 320.0;
            } else if head == &norm_q
                || (is_single && (head == single_stem || singularize_token(head).as_ref() == single_stem))
            {
                score += 250.0;
            } else if is_single
                && (head.ends_with(&sp_norm_q)
                    || (!sp_single_stem.is_empty() && head.ends_with(&sp_single_stem)))
                && head.bytes().filter(|&b| b == b' ').count() <= 1
            {
                score += 215.0;
            } else if !is_single && (head == &norm_q || head.starts_with(&norm_q)) {
                score += 215.0;
            } else if folded_name.starts_with(&norm_q_sp) || folded_name.starts_with(&norm_q) {
                score += if is_single { 125.0 } else { 185.0 };
            } else if folded_name.contains(&sp_norm_q_sp) || folded_name.ends_with(&sp_norm_q) {
                score += if is_single { 105.0 } else { 120.0 };
            } else if folded_name.contains(&norm_q) {
                score += 75.0;
            }

            // r[14].length in JS = row.micros.len() * 2
            score += ((row.micros.len() * 2) as f64 * 0.65).min(28.0);
            if (flags & FLAG_PLAIN_DESC) != 0 {
                score += 22.0;
            }
            if is_single
                && !user_asked_noisy
                && (flags & (FLAG_NOISY_COMPOUND | FLAG_COMPOSITE_TYPE)) != 0
            {
                score -= 48.0;
            }
            score -= (folded_name.len() as f64 * 0.45).min(55.0);
            if !user_asked_raw && (flags & FLAG_RAW_OR_DRY) != 0 {
                score -= 18.0;
            }

            scored.push((row_idx, score));
        }

        if scored.is_empty() {
            return "[]".to_string();
        }
        let cap = limit.max(1);
        sort_scored_top_k(&mut scored, cap);

        let mut out = String::with_capacity(cap * 440);
        out.push('[');
        for (idx, (row_idx, _)) in scored.into_iter().take(cap).enumerate() {
            if idx > 0 {
                out.push(',');
            }
            self.write_food_json(&self.rows[row_idx as usize], &mut out);
        }
        out.push(']');
        out
    }
}

// ============================================================================
// 3. Worldwide Retail Barcode Archive (31,815 verified SKUs across 55 countries)
// ============================================================================

struct BarcodeRow {
    code: String,
    name: String,
    folded_name: String,
    brand_idx: u32,
    type_idx: u16,
    calories: f64,
    protein: f64,
    carbs: f64,
    fats: f64,
    fiber: f64,
    sugar: f64,
    saturated_fat: f64,
    sodium_mg: f64,
    unit_idx: u8,
    serving_qty: f64,
    serving_label: String,
    region_idx: u16,
    cuisine_idx: u16,
}

struct GlobalBarcodesIndex {
    types: Vec<String>,
    regions: Vec<String>,
    regions_lower: Vec<String>,
    cuisines: Vec<String>,
    cuisines_lower: Vec<String>,
    brands: Vec<String>,
    brands_folded: Vec<String>,
    rows: Vec<BarcodeRow>,
    code_map: FastMap<String, u32>,
    token_map: FastMap<String, Vec<u32>>,
    unique_tokens: Vec<String>,
}

impl GlobalBarcodesIndex {
    fn from_json_bytes(bytes: &[u8]) -> Option<Self> {
        let mut sc = RawScanner::new(bytes);
        sc.expect(b'{').ok()?;
        let mut types = Vec::new();
        let mut regions = Vec::new();
        let mut cuisines = Vec::new();
        let mut brands = Vec::new();
        let mut raw_rows: Vec<BarcodeRow> = Vec::new();

        if sc.peek() != Some(b'}') {
            loop {
                let key = sc.read_string().ok()?;
                sc.expect(b':').ok()?;
                match key.as_str() {
                    "t" => types = sc.read_string_array().ok()?,
                    "r" => regions = sc.read_string_array().ok()?,
                    "c" => cuisines = sc.read_string_array().ok()?,
                    "b" => brands = sc.read_string_array().ok()?,
                    "d" => {
                        sc.expect(b'[').ok()?;
                        if sc.peek() != Some(b']') {
                            raw_rows.reserve(32000);
                            loop {
                                sc.expect(b'[').ok()?;
                                let code = sc.read_string_or_u32_id().ok()?;
                                sc.expect(b',').ok()?;
                                let name = sc.read_string().ok()?;
                                sc.expect(b',').ok()?;
                                let brand_idx = sc.read_u32().ok()?;
                                sc.expect(b',').ok()?;
                                let type_idx = sc.read_u32().ok()? as u16;
                                sc.expect(b',').ok()?;
                                let calories = sc.read_f64().ok()?;
                                sc.expect(b',').ok()?;
                                let protein = sc.read_f64().ok()?;
                                sc.expect(b',').ok()?;
                                let carbs = sc.read_f64().ok()?;
                                sc.expect(b',').ok()?;
                                let fats = sc.read_f64().ok()?;
                                sc.expect(b',').ok()?;
                                let fiber = sc.read_f64().ok()?;
                                sc.expect(b',').ok()?;
                                let sugar = sc.read_f64().ok()?;
                                sc.expect(b',').ok()?;
                                let saturated_fat = sc.read_f64().ok()?;
                                sc.expect(b',').ok()?;
                                let sodium_mg = sc.read_f64().ok()?;
                                sc.expect(b',').ok()?;
                                let unit_idx = sc.read_u32().ok()? as u8;
                                sc.expect(b',').ok()?;
                                let serving_qty = sc.read_f64().ok()?;
                                sc.expect(b',').ok()?;
                                let serving_label = sc.read_string().ok()?;
                                sc.expect(b',').ok()?;
                                let region_idx = sc.read_u32().ok()? as u16;
                                sc.expect(b',').ok()?;
                                let cuisine_idx = sc.read_u32().ok()? as u16;
                                sc.expect(b']').ok()?;

                                let folded_name = fold_archive_text(&name);
                                raw_rows.push(BarcodeRow {
                                    code,
                                    name,
                                    folded_name,
                                    brand_idx,
                                    type_idx,
                                    calories,
                                    protein,
                                    carbs,
                                    fats,
                                    fiber,
                                    sugar,
                                    saturated_fat,
                                    sodium_mg,
                                    unit_idx,
                                    serving_qty,
                                    serving_label,
                                    region_idx,
                                    cuisine_idx,
                                });

                                match sc.peek() {
                                    Some(b',') => sc.i += 1,
                                    Some(b']') => {
                                        sc.i += 1;
                                        break;
                                    }
                                    _ => return None,
                                }
                            }
                        } else {
                            sc.i += 1;
                        }
                    }
                    _ => sc.skip_value().ok()?,
                }
                match sc.peek() {
                    Some(b',') => sc.i += 1,
                    Some(b'}') => break,
                    _ => return None,
                }
            }
        }

        if raw_rows.is_empty()
            || types.is_empty()
            || regions.is_empty()
            || cuisines.is_empty()
            || brands.is_empty()
        {
            return None;
        }

        let regions_lower: Vec<String> = regions.iter().map(|s| s.to_ascii_lowercase()).collect();
        let cuisines_lower: Vec<String> = cuisines.iter().map(|s| s.to_ascii_lowercase()).collect();
        let brands_folded: Vec<String> = brands.iter().map(|s| fold_archive_text(s)).collect();

        let mut code_map: FastMap<String, u32> =
            FastMap::with_capacity_and_hasher(raw_rows.len() * 2, Default::default());
        let mut token_map: FastMap<String, Vec<u32>> =
            FastMap::with_capacity_and_hasher(32000, Default::default());

        for (i, row) in raw_rows.iter().enumerate() {
            let row_idx = i as u32;
            let code = row.code.as_str();
            if !code.is_empty() {
                code_map.entry(code.to_string()).or_insert(row_idx);
                let stripped = code.trim_start_matches('0');
                if !stripped.is_empty() && stripped != code {
                    code_map.entry(stripped.to_string()).or_insert(row_idx);
                }
                if code.len() == 12 {
                    let padded = format!("0{}", code);
                    code_map.entry(padded).or_insert(row_idx);
                } else if code.len() == 13 && code.starts_with('0') {
                    code_map.entry(code[1..].to_string()).or_insert(row_idx);
                }
            }

            if !row.folded_name.is_empty() {
                index_row_tokens(&row.folded_name, row_idx, &mut token_map);
            }
            if let Some(fb) = brands_folded.get(row.brand_idx as usize) {
                if !fb.is_empty() {
                    index_row_tokens(fb, row_idx, &mut token_map);
                }
            }
        }

        let mut unique_tokens: Vec<String> = token_map.keys().cloned().collect();
        unique_tokens.sort_unstable();

        Some(Self {
            types,
            regions,
            regions_lower,
            cuisines,
            cuisines_lower,
            brands,
            brands_folded,
            rows: raw_rows,
            code_map,
            token_map,
            unique_tokens,
        })
    }

    fn write_food_json(&self, row: &BarcodeRow, out: &mut String) {
        let brand = self
            .brands
            .get(row.brand_idx as usize)
            .map(String::as_str)
            .unwrap_or("");
        let food_type = self
            .types
            .get(row.type_idx as usize)
            .map(String::as_str)
            .unwrap_or("Mixed Dish");
        let serving_unit = if row.unit_idx == 1 { "ml" } else { "g" };
        let serving_qty = if row.serving_qty != 0.0 {
            row.serving_qty
        } else {
            100.0
        };
        let region = self
            .regions
            .get(row.region_idx as usize)
            .map(String::as_str)
            .unwrap_or("Global Staple");
        let cuisine = self
            .cuisines
            .get(row.cuisine_idx as usize)
            .map(String::as_str)
            .unwrap_or(region);
        let net_carbs = js_round((row.carbs - row.fiber).max(0.0) * 10.0) / 10.0;
        let store = if brand.is_empty() {
            "Verified Global Barcode Catalog"
        } else {
            brand
        };

        out.push_str("{\"id\":");
        let full_id = format!("gb_{}", row.code);
        write_json_str(out, &full_id);
        out.push_str(",\"barcode\":");
        write_json_str(out, &row.code);
        out.push_str(",\"name\":");
        write_json_str(out, &row.name);
        out.push_str(",\"brand\":");
        write_json_str(out, brand);
        out.push_str(",\"type\":");
        write_json_str(out, food_type);
        out.push_str(",\"cuisine\":");
        write_json_str(out, cuisine);
        out.push_str(",\"region\":");
        write_json_str(out, region);
        out.push_str(",\"calories\":");
        write_json_num(out, row.calories);
        out.push_str(",\"protein\":");
        write_json_num(out, row.protein);
        out.push_str(",\"carbs\":");
        write_json_num(out, row.carbs);
        out.push_str(",\"fats\":");
        write_json_num(out, row.fats);
        out.push_str(",\"fiber\":");
        write_json_num(out, row.fiber);
        out.push_str(",\"sugar\":");
        write_json_num(out, row.sugar);
        out.push_str(",\"saturatedFat\":");
        write_json_num(out, row.saturated_fat);
        out.push_str(",\"netCarbs\":");
        write_json_num(out, net_carbs);
        out.push_str(",\"servingSize\":100,\"servingUnit\":\"");
        out.push_str(serving_unit);
        out.push_str("\",\"servingQuantity\":");
        write_json_num(out, serving_qty);
        out.push_str(",\"servingLabel\":");
        if row.serving_label.is_empty() {
            let fallback_lbl = format!("1 serving ({} {})", serving_qty, serving_unit);
            write_json_str(out, &fallback_lbl);
        } else {
            write_json_str(out, &row.serving_label);
        }
        out.push_str(",\"source\":\"Verified Global Barcode Catalog\",\"store\":");
        write_json_str(out, store);
        out.push_str(",\"micros\":{");
        if row.sodium_mg > 0.0 {
            out.push_str("\"sodium\":");
            write_json_num(out, row.sodium_mg);
        }
        out.push_str("},\"hasName\":true,\"missingNutrition\":false}");
    }

    fn lookup_row_index(&self, candidates: &[String]) -> Option<usize> {
        for cand in candidates {
            let digits: String = cand.chars().filter(|c| c.is_ascii_digit()).collect();
            if digits.is_empty() {
                continue;
            }
            if let Some(&idx) = self.code_map.get(&digits) {
                return Some(idx as usize);
            }
            let stripped = digits.trim_start_matches('0');
            if !stripped.is_empty() {
                if let Some(&idx) = self.code_map.get(stripped) {
                    return Some(idx as usize);
                }
            }
            if digits.len() == 12 {
                let padded = format!("0{}", digits);
                if let Some(&idx) = self.code_map.get(&padded) {
                    return Some(idx as usize);
                }
            }
            if digits.len() == 13 && digits.starts_with('0') {
                if let Some(&idx) = self.code_map.get(&digits[1..]) {
                    return Some(idx as usize);
                }
            }
        }
        None
    }

    fn lookup_json(&self, candidates: &[String]) -> Option<String> {
        let idx = self.lookup_row_index(candidates)?;
        let mut out = String::with_capacity(380);
        self.write_food_json(&self.rows[idx], &mut out);
        Some(out)
    }

    fn search(&self, query: &str, limit: usize, cuisine_filter: &str, scratch: &mut QueryScratch) -> String {
        let raw_trim = query.trim();
        if raw_trim.is_empty() {
            return "[]".to_string();
        }
        let filter_lower = cuisine_filter.trim().to_ascii_lowercase();
        let has_filter = !filter_lower.is_empty() && filter_lower != "all";

        // Direct barcode paste shortcut
        let digits: String = raw_trim
            .chars()
            .filter(|c| !c.is_whitespace() && *c != '-')
            .collect();
        if (8..=14).contains(&digits.len()) && digits.bytes().all(|b| b.is_ascii_digit()) {
            let cands = barcode_candidates(&digits);
            if let Some(idx) = self.lookup_row_index(&cands) {
                let row = &self.rows[idx];
                if !has_filter
                    || self
                        .regions_lower
                        .get(row.region_idx as usize)
                        .map(String::as_str)
                        == Some(filter_lower.as_str())
                    || self
                        .cuisines_lower
                        .get(row.cuisine_idx as usize)
                        .map(String::as_str)
                        == Some(filter_lower.as_str())
                {
                    let mut out = String::with_capacity(400);
                    out.push('[');
                    self.write_food_json(row, &mut out);
                    out.push(']');
                    return out;
                }
            }
            return "[]".to_string();
        }

        let norm_q = fold_archive_text(raw_trim);
        if norm_q.len() < 2 {
            return "[]".to_string();
        }
        let raw_tokens: Vec<&str> = norm_q.split(' ').filter(|w| w.len() >= 2).collect();
        if raw_tokens.is_empty() {
            return "[]".to_string();
        }

        scratch.prepare(self.rows.len());
        let stems: Vec<Cow<'_, str>> = raw_tokens.iter().map(|t| singularize_token(t)).collect();
        for (tok, stem) in raw_tokens.iter().zip(stems.iter()) {
            scratch.accumulate_token(&self.token_map, &self.unique_tokens, tok, stem.as_ref());
        }

        let min_hits = raw_tokens.len() as u8;
        let norm_q_sp = format!("{} ", norm_q);
        let sp_norm_q = format!(" {}", norm_q);
        let sp_norm_q_sp = format!(" {} ", norm_q);
        let mut scored: Vec<(u32, f64)> = Vec::with_capacity(scratch.touched.len().min(512));

        for &row_idx in &scratch.touched {
            let r = row_idx as usize;
            let hits = scratch.hits[r];
            if hits < min_hits {
                continue;
            }
            let row = &self.rows[r];
            if has_filter {
                let reg = self
                    .regions_lower
                    .get(row.region_idx as usize)
                    .map(String::as_str)
                    .unwrap_or("");
                let cui = self
                    .cuisines_lower
                    .get(row.cuisine_idx as usize)
                    .map(String::as_str)
                    .unwrap_or("");
                if reg != filter_lower && cui != filter_lower {
                    continue;
                }
            }
            let folded_name = &row.folded_name;
            let exact_hits = scratch.exact[r];
            let mut score: f64 = (hits as f64) * 110.0 + (exact_hits as f64) * 45.0;
            if folded_name == &norm_q {
                score += 280.0;
            } else if folded_name.starts_with(&norm_q_sp) || folded_name.starts_with(&norm_q) {
                score += 160.0;
            } else if folded_name.contains(&sp_norm_q_sp) || folded_name.ends_with(&sp_norm_q) {
                score += 100.0;
            } else if folded_name.contains(&norm_q) {
                score += 65.0;
            }

            if let Some(fb) = self.brands_folded.get(row.brand_idx as usize) {
                if !fb.is_empty()
                    && (fb == &norm_q || (raw_tokens.len() == 1 && fb == raw_tokens[0]))
                {
                    score += 90.0;
                }
            }
            score -= (folded_name.len() as f64 * 0.4).min(48.0);
            scored.push((row_idx, score));
        }

        if scored.is_empty() {
            return "[]".to_string();
        }
        let cap = limit.max(1);
        sort_scored_top_k(&mut scored, cap);

        let mut out = String::with_capacity(cap * 400);
        out.push('[');
        for (idx, (row_idx, _)) in scored.into_iter().take(cap).enumerate() {
            if idx > 0 {
                out.push(',');
            }
            self.write_food_json(&self.rows[row_idx as usize], &mut out);
        }
        out.push(']');
        out
    }

    fn browse_by_region(&self, cuisine_filter: &str, limit: usize) -> String {
        let filter_lower = cuisine_filter.trim().to_ascii_lowercase();
        let has_filter = !filter_lower.is_empty() && filter_lower != "all";
        let cap = limit.max(1);
        let mut out = String::with_capacity(cap * 400);
        out.push('[');
        let mut count = 0usize;
        for row in &self.rows {
            if count >= cap {
                break;
            }
            if has_filter {
                let reg = self
                    .regions_lower
                    .get(row.region_idx as usize)
                    .map(String::as_str)
                    .unwrap_or("");
                let cui = self
                    .cuisines_lower
                    .get(row.cuisine_idx as usize)
                    .map(String::as_str)
                    .unwrap_or("");
                if reg != filter_lower && cui != filter_lower {
                    continue;
                }
            }
            if count > 0 {
                out.push(',');
            }
            self.write_food_json(row, &mut out);
            count += 1;
        }
        out.push(']');
        out
    }
}

// ============================================================================
// Thread-Local Singleton Archive State inside WASM Linear Memory
// ============================================================================

thread_local! {
    static USDA_INDEX: RefCell<Option<UsdaArchiveIndex>> = const { RefCell::new(None) };
    static WORLD_INDEX: RefCell<Option<WorldArchiveIndex>> = const { RefCell::new(None) };
    static BARCODES_INDEX: RefCell<Option<GlobalBarcodesIndex>> = const { RefCell::new(None) };
    static QUERY_SCRATCH: RefCell<QueryScratch> = RefCell::new(QueryScratch::new());
}

pub fn load_usda_archive_bytes(bytes: &[u8]) -> Option<usize> {
    let idx = UsdaArchiveIndex::from_json_bytes(bytes)?;
    let n = idx.rows.len();
    USDA_INDEX.with(|slot| *slot.borrow_mut() = Some(idx));
    Some(n)
}

pub fn usda_archive_count() -> usize {
    USDA_INDEX.with(|slot| slot.borrow().as_ref().map(|x| x.rows.len()).unwrap_or(0))
}

pub fn search_usda_archive(query: &str, limit: usize, cuisine_filter: &str) -> String {
    USDA_INDEX.with(|slot| {
        let guard = slot.borrow();
        let Some(idx) = guard.as_ref() else {
            return "[]".to_string();
        };
        QUERY_SCRATCH.with(|sc| idx.search(query, limit, cuisine_filter, &mut sc.borrow_mut()))
    })
}

pub fn load_world_archive_bytes(bytes: &[u8]) -> Option<usize> {
    let idx = WorldArchiveIndex::from_json_bytes(bytes)?;
    let n = idx.rows.len();
    WORLD_INDEX.with(|slot| *slot.borrow_mut() = Some(idx));
    Some(n)
}

pub fn world_archive_count() -> usize {
    WORLD_INDEX.with(|slot| slot.borrow().as_ref().map(|x| x.rows.len()).unwrap_or(0))
}

pub fn search_world_archive(query: &str, limit: usize, cuisine_filter: &str) -> String {
    WORLD_INDEX.with(|slot| {
        let guard = slot.borrow();
        let Some(idx) = guard.as_ref() else {
            return "[]".to_string();
        };
        QUERY_SCRATCH.with(|sc| idx.search(query, limit, cuisine_filter, &mut sc.borrow_mut()))
    })
}

pub fn load_global_barcodes_bytes(bytes: &[u8]) -> Option<usize> {
    let idx = GlobalBarcodesIndex::from_json_bytes(bytes)?;
    let n = idx.rows.len();
    BARCODES_INDEX.with(|slot| *slot.borrow_mut() = Some(idx));
    Some(n)
}

pub fn global_barcodes_count() -> usize {
    BARCODES_INDEX.with(|slot| slot.borrow().as_ref().map(|x| x.rows.len()).unwrap_or(0))
}

pub fn lookup_global_barcode(candidates: &[String]) -> Option<String> {
    BARCODES_INDEX.with(|slot| {
        let guard = slot.borrow();
        guard.as_ref()?.lookup_json(candidates)
    })
}

pub fn search_global_barcodes(query: &str, limit: usize, cuisine_filter: &str) -> String {
    BARCODES_INDEX.with(|slot| {
        let guard = slot.borrow();
        let Some(idx) = guard.as_ref() else {
            return "[]".to_string();
        };
        QUERY_SCRATCH.with(|sc| idx.search(query, limit, cuisine_filter, &mut sc.borrow_mut()))
    })
}

pub fn browse_global_barcodes(cuisine_filter: &str, limit: usize) -> String {
    BARCODES_INDEX.with(|slot| {
        let guard = slot.borrow();
        let Some(idx) = guard.as_ref() else {
            return "[]".to_string();
        };
        idx.browse_by_region(cuisine_filter, limit)
    })
}

// ============================================================================
// v3.62.0: Incremental Time-Sliced Archive Ingestion (<= 4.5 ms/frame @ 120Hz)
// ============================================================================

struct UsdaIncrementalLoader {
    bytes: Vec<u8>,
    pos: usize,
    in_d: bool,
    done_parsing: bool,
    sources: Vec<String>,
    types: Vec<String>,
    micros: Vec<String>,
    units: Vec<String>,
    rows: Vec<UsdaRow>,
    token_map: FastMap<String, Vec<u32>>,
    indexed_count: usize,
}

struct WorldIncrementalLoader {
    bytes: Vec<u8>,
    pos: usize,
    in_d: bool,
    done_parsing: bool,
    sources: Vec<String>,
    types: Vec<String>,
    regions: Vec<String>,
    cuisines: Vec<String>,
    micros: Vec<String>,
    rows: Vec<WorldRow>,
    token_map: FastMap<String, Vec<u32>>,
    indexed_count: usize,
}

struct BarcodesIncrementalLoader {
    bytes: Vec<u8>,
    pos: usize,
    in_d: bool,
    done_parsing: bool,
    types: Vec<String>,
    regions: Vec<String>,
    cuisines: Vec<String>,
    brands: Vec<String>,
    brands_folded: Vec<String>,
    rows: Vec<BarcodeRow>,
    code_map: FastMap<String, u32>,
    token_map: FastMap<String, Vec<u32>>,
    indexed_count: usize,
}

enum PendingArchiveLoader {
    Usda(UsdaIncrementalLoader),
    World(WorldIncrementalLoader),
    Barcodes(BarcodesIncrementalLoader),
}

thread_local! {
    static PENDING_ARCHIVE_LOADERS: RefCell<[Option<PendingArchiveLoader>; 3]> =
        const { RefCell::new([None, None, None]) };
}

fn parse_one_usda_row(sc: &mut RawScanner<'_>) -> Option<UsdaRow> {
    sc.expect(b'[').ok()?;
    let fdc_id = sc.read_string_or_u32_id().ok()?;
    sc.expect(b',').ok()?;
    let name = sc.read_string().ok()?;
    sc.expect(b',').ok()?;
    let type_idx = sc.read_u32().ok()? as u16;
    sc.expect(b',').ok()?;
    let src_idx = sc.read_u32().ok()? as u8;
    sc.expect(b',').ok()?;
    let calories = sc.read_f64().ok()?;
    sc.expect(b',').ok()?;
    let protein = sc.read_f64().ok()?;
    sc.expect(b',').ok()?;
    let carbs = sc.read_f64().ok()?;
    sc.expect(b',').ok()?;
    let fats = sc.read_f64().ok()?;
    sc.expect(b',').ok()?;
    let fiber = sc.read_f64().ok()?;
    sc.expect(b',').ok()?;
    let sugar = sc.read_f64().ok()?;
    sc.expect(b',').ok()?;
    let saturated_fat = sc.read_f64().ok()?;
    sc.expect(b',').ok()?;
    let unit_idx = sc.read_u32().ok()? as u8;
    sc.expect(b',').ok()?;
    let serving_qty = sc.read_f64().ok()?;
    sc.expect(b',').ok()?;
    let serving_label = sc.read_string().ok()?;
    sc.expect(b',').ok()?;
    let row_micros = sc.read_micro_pairs().ok()?;
    sc.expect(b']').ok()?;

    let folded_name = fold_archive_text(&name);
    let head_raw = extract_head_segment(&name);
    let head_segment = if head_raw.is_empty() {
        folded_name.clone()
    } else {
        head_raw
    };
    Some(UsdaRow {
        fdc_id,
        name,
        folded_name,
        head_segment,
        type_idx,
        src_idx,
        calories,
        protein,
        carbs,
        fats,
        fiber,
        sugar,
        saturated_fat,
        unit_idx,
        serving_qty,
        serving_label,
        micros: row_micros,
        flags: 0,
    })
}

fn parse_one_world_row(sc: &mut RawScanner<'_>) -> Option<WorldRow> {
    sc.expect(b'[').ok()?;
    let id_str = sc.read_string_or_u32_id().ok()?;
    sc.expect(b',').ok()?;
    let name = sc.read_string().ok()?;
    sc.expect(b',').ok()?;
    let type_idx = sc.read_u32().ok()? as u16;
    sc.expect(b',').ok()?;
    let src_idx = sc.read_u32().ok()? as u16;
    sc.expect(b',').ok()?;
    let calories = sc.read_f64().ok()?;
    sc.expect(b',').ok()?;
    let protein = sc.read_f64().ok()?;
    sc.expect(b',').ok()?;
    let carbs = sc.read_f64().ok()?;
    sc.expect(b',').ok()?;
    let fats = sc.read_f64().ok()?;
    sc.expect(b',').ok()?;
    let fiber = sc.read_f64().ok()?;
    sc.expect(b',').ok()?;
    let sugar = sc.read_f64().ok()?;
    sc.expect(b',').ok()?;
    let saturated_fat = sc.read_f64().ok()?;
    sc.expect(b',').ok()?;
    let unit_idx = sc.read_u32().ok()? as u8;
    sc.expect(b',').ok()?;
    let serving_qty = sc.read_f64().ok()?;
    sc.expect(b',').ok()?;
    let serving_label = sc.read_string().ok()?;
    sc.expect(b',').ok()?;
    let row_micros = sc.read_micro_pairs().ok()?;
    sc.expect(b',').ok()?;
    let region_idx = sc.read_u32().ok()? as u16;
    sc.expect(b',').ok()?;
    let cuisine_idx = sc.read_u32().ok()? as u16;
    sc.expect(b']').ok()?;

    let folded_name = fold_archive_text(&name);
    let head_raw = extract_head_segment(&name);
    let head_segment = if head_raw.is_empty() {
        folded_name.clone()
    } else {
        head_raw
    };
    Some(WorldRow {
        id_str,
        name,
        folded_name,
        head_segment,
        type_idx,
        src_idx,
        calories,
        protein,
        carbs,
        fats,
        fiber,
        sugar,
        saturated_fat,
        unit_idx,
        serving_qty,
        serving_label,
        micros: row_micros,
        region_idx,
        cuisine_idx,
        flags: 0,
    })
}

fn parse_one_barcode_row(sc: &mut RawScanner<'_>) -> Option<BarcodeRow> {
    sc.expect(b'[').ok()?;
    let code = sc.read_string_or_u32_id().ok()?;
    sc.expect(b',').ok()?;
    let name = sc.read_string().ok()?;
    sc.expect(b',').ok()?;
    let brand_idx = sc.read_u32().ok()?;
    sc.expect(b',').ok()?;
    let type_idx = sc.read_u32().ok()? as u16;
    sc.expect(b',').ok()?;
    let calories = sc.read_f64().ok()?;
    sc.expect(b',').ok()?;
    let protein = sc.read_f64().ok()?;
    sc.expect(b',').ok()?;
    let carbs = sc.read_f64().ok()?;
    sc.expect(b',').ok()?;
    let fats = sc.read_f64().ok()?;
    sc.expect(b',').ok()?;
    let fiber = sc.read_f64().ok()?;
    sc.expect(b',').ok()?;
    let sugar = sc.read_f64().ok()?;
    sc.expect(b',').ok()?;
    let saturated_fat = sc.read_f64().ok()?;
    sc.expect(b',').ok()?;
    let sodium_mg = sc.read_f64().ok()?;
    sc.expect(b',').ok()?;
    let unit_idx = sc.read_u32().ok()? as u8;
    sc.expect(b',').ok()?;
    let serving_qty = sc.read_f64().ok()?;
    sc.expect(b',').ok()?;
    let serving_label = sc.read_string().ok()?;
    sc.expect(b',').ok()?;
    let region_idx = sc.read_u32().ok()? as u16;
    sc.expect(b',').ok()?;
    let cuisine_idx = sc.read_u32().ok()? as u16;
    sc.expect(b']').ok()?;

    let folded_name = fold_archive_text(&name);
    Some(BarcodeRow {
        code,
        name,
        folded_name,
        brand_idx,
        type_idx,
        calories,
        protein,
        carbs,
        fats,
        fiber,
        sugar,
        saturated_fat,
        sodium_mg,
        unit_idx,
        serving_qty,
        serving_label,
        region_idx,
        cuisine_idx,
    })
}

pub fn begin_archive_load(kind: u32, bytes: Vec<u8>) -> i32 {
    let slot_idx = match kind {
        0 => 0usize,
        1 => 1usize,
        2 => 2usize,
        _ => return -1,
    };
    if bytes.is_empty() {
        return -1;
    }

    let loader = match kind {
        0 => {
            let mut l = UsdaIncrementalLoader {
                bytes,
                pos: 0,
                in_d: false,
                done_parsing: false,
                sources: Vec::new(),
                types: Vec::new(),
                micros: Vec::new(),
                units: Vec::new(),
                rows: Vec::with_capacity(12400),
                token_map: FastMap::with_capacity_and_hasher(14000, Default::default()),
                indexed_count: 0,
            };
            let ok = {
                let mut sc = RawScanner::new(&l.bytes);
                if sc.expect(b'{').is_err() {
                    false
                } else {
                    let mut valid = true;
                    if sc.peek() == Some(b'}') {
                        l.done_parsing = true;
                    } else {
                        loop {
                            let Ok(key) = sc.read_string() else {
                                valid = false;
                                break;
                            };
                            if sc.expect(b':').is_err() {
                                valid = false;
                                break;
                            }
                            match key.as_str() {
                                "s" => match sc.read_string_array() {
                                    Ok(v) => l.sources = v,
                                    Err(_) => { valid = false; break; }
                                },
                                "t" => match sc.read_string_array() {
                                    Ok(v) => l.types = v,
                                    Err(_) => { valid = false; break; }
                                },
                                "m" => match sc.read_string_array() {
                                    Ok(v) => l.micros = v,
                                    Err(_) => { valid = false; break; }
                                },
                                "u" => match sc.read_string_array() {
                                    Ok(v) => l.units = v,
                                    Err(_) => { valid = false; break; }
                                },
                                "d" => {
                                    if sc.expect(b'[').is_err() {
                                        valid = false;
                                        break;
                                    }
                                    if sc.peek() == Some(b']') {
                                        sc.i += 1;
                                    } else {
                                        l.in_d = true;
                                        l.pos = sc.i;
                                        break;
                                    }
                                }
                                _ => {
                                    if sc.skip_value().is_err() {
                                        valid = false;
                                        break;
                                    }
                                }
                            }
                            match sc.peek() {
                                Some(b',') => sc.i += 1,
                                Some(b'}') => {
                                    l.done_parsing = true;
                                    l.pos = sc.i;
                                    break;
                                }
                                _ => {
                                    valid = false;
                                    break;
                                }
                            }
                        }
                    }
                    valid
                }
            };
            if !ok {
                return -1;
            }
            PendingArchiveLoader::Usda(l)
        }
        1 => {
            let mut l = WorldIncrementalLoader {
                bytes,
                pos: 0,
                in_d: false,
                done_parsing: false,
                sources: Vec::new(),
                types: Vec::new(),
                regions: Vec::new(),
                cuisines: Vec::new(),
                micros: Vec::new(),
                rows: Vec::with_capacity(18000),
                token_map: FastMap::with_capacity_and_hasher(20000, Default::default()),
                indexed_count: 0,
            };
            let ok = {
                let mut sc = RawScanner::new(&l.bytes);
                if sc.expect(b'{').is_err() {
                    false
                } else {
                    let mut valid = true;
                    if sc.peek() == Some(b'}') {
                        l.done_parsing = true;
                    } else {
                        loop {
                            let Ok(key) = sc.read_string() else {
                                valid = false;
                                break;
                            };
                            if sc.expect(b':').is_err() {
                                valid = false;
                                break;
                            }
                            match key.as_str() {
                                "s" => match sc.read_string_array() {
                                    Ok(v) => l.sources = v,
                                    Err(_) => { valid = false; break; }
                                },
                                "t" => match sc.read_string_array() {
                                    Ok(v) => l.types = v,
                                    Err(_) => { valid = false; break; }
                                },
                                "r" => match sc.read_string_array() {
                                    Ok(v) => l.regions = v,
                                    Err(_) => { valid = false; break; }
                                },
                                "c" => match sc.read_string_array() {
                                    Ok(v) => l.cuisines = v,
                                    Err(_) => { valid = false; break; }
                                },
                                "m" => match sc.read_string_array() {
                                    Ok(v) => l.micros = v,
                                    Err(_) => { valid = false; break; }
                                },
                                "d" => {
                                    if sc.expect(b'[').is_err() {
                                        valid = false;
                                        break;
                                    }
                                    if sc.peek() == Some(b']') {
                                        sc.i += 1;
                                    } else {
                                        l.in_d = true;
                                        l.pos = sc.i;
                                        break;
                                    }
                                }
                                _ => {
                                    if sc.skip_value().is_err() {
                                        valid = false;
                                        break;
                                    }
                                }
                            }
                            match sc.peek() {
                                Some(b',') => sc.i += 1,
                                Some(b'}') => {
                                    l.done_parsing = true;
                                    l.pos = sc.i;
                                    break;
                                }
                                _ => {
                                    valid = false;
                                    break;
                                }
                            }
                        }
                    }
                    valid
                }
            };
            if !ok {
                return -1;
            }
            PendingArchiveLoader::World(l)
        }
        2 => {
            let mut l = BarcodesIncrementalLoader {
                bytes,
                pos: 0,
                in_d: false,
                done_parsing: false,
                types: Vec::new(),
                regions: Vec::new(),
                cuisines: Vec::new(),
                brands: Vec::new(),
                brands_folded: Vec::new(),
                rows: Vec::with_capacity(32000),
                code_map: FastMap::with_capacity_and_hasher(64000, Default::default()),
                token_map: FastMap::with_capacity_and_hasher(32000, Default::default()),
                indexed_count: 0,
            };
            let ok = {
                let mut sc = RawScanner::new(&l.bytes);
                if sc.expect(b'{').is_err() {
                    false
                } else {
                    let mut valid = true;
                    if sc.peek() == Some(b'}') {
                        l.done_parsing = true;
                    } else {
                        loop {
                            let Ok(key) = sc.read_string() else {
                                valid = false;
                                break;
                            };
                            if sc.expect(b':').is_err() {
                                valid = false;
                                break;
                            }
                            match key.as_str() {
                                "t" => match sc.read_string_array() {
                                    Ok(v) => l.types = v,
                                    Err(_) => { valid = false; break; }
                                },
                                "r" => match sc.read_string_array() {
                                    Ok(v) => l.regions = v,
                                    Err(_) => { valid = false; break; }
                                },
                                "c" => match sc.read_string_array() {
                                    Ok(v) => l.cuisines = v,
                                    Err(_) => { valid = false; break; }
                                },
                                "b" => match sc.read_string_array() {
                                    Ok(v) => l.brands = v,
                                    Err(_) => { valid = false; break; }
                                },
                                "d" => {
                                    if sc.expect(b'[').is_err() {
                                        valid = false;
                                        break;
                                    }
                                    if sc.peek() == Some(b']') {
                                        sc.i += 1;
                                    } else {
                                        l.in_d = true;
                                        l.pos = sc.i;
                                        break;
                                    }
                                }
                                _ => {
                                    if sc.skip_value().is_err() {
                                        valid = false;
                                        break;
                                    }
                                }
                            }
                            match sc.peek() {
                                Some(b',') => sc.i += 1,
                                Some(b'}') => {
                                    l.done_parsing = true;
                                    l.pos = sc.i;
                                    break;
                                }
                                _ => {
                                    valid = false;
                                    break;
                                }
                            }
                        }
                    }
                    valid
                }
            };
            if !ok {
                return -1;
            }
            if !l.brands.is_empty() {
                l.brands_folded = l.brands.iter().map(|s| fold_archive_text(s)).collect();
            }
            PendingArchiveLoader::Barcodes(l)
        }
        _ => return -1,
    };

    PENDING_ARCHIVE_LOADERS.with(|slots| {
        slots.borrow_mut()[slot_idx] = Some(loader);
    });
    1
}

pub fn step_archive_load(kind: u32, max_rows: usize) -> i32 {
    let slot_idx = match kind {
        0 => 0usize,
        1 => 1usize,
        2 => 2usize,
        _ => return -1,
    };
    let budget = max_rows.max(1);

    let taken = PENDING_ARCHIVE_LOADERS.with(|slots| slots.borrow_mut()[slot_idx].take());
    let Some(mut pending) = taken else {
        return -1;
    };

    match &mut pending {
        PendingArchiveLoader::Usda(l) => {
            if l.in_d {
                let mut parsed = 0usize;
                let mut sc = RawScanner::new(&l.bytes);
                sc.i = l.pos;
                while parsed < budget {
                    let Some(mut row) = parse_one_usda_row(&mut sc) else {
                        return -1;
                    };
                    let idx_u32 = l.rows.len() as u32;
                    if !l.types.is_empty() {
                        let ftype = l.types.get(row.type_idx as usize).map(String::as_str).unwrap_or("");
                        row.flags = compute_row_flags(&row.folded_name, ftype, Some(&row.name));
                        if !row.folded_name.is_empty() {
                            index_row_tokens(&row.folded_name, idx_u32, &mut l.token_map);
                        }
                        l.indexed_count = l.rows.len() + 1;
                    }
                    l.rows.push(row);
                    parsed += 1;
                    match sc.peek() {
                        Some(b',') => sc.i += 1,
                        Some(b']') => {
                            sc.i += 1;
                            l.in_d = false;
                            // Drain any trailing object keys after "d"
                            loop {
                                match sc.peek() {
                                    Some(b',') => {
                                        sc.i += 1;
                                        let Ok(key) = sc.read_string() else { return -1; };
                                        if sc.expect(b':').is_err() { return -1; }
                                        match key.as_str() {
                                            "s" => { let Ok(v) = sc.read_string_array() else { return -1; }; l.sources = v; }
                                            "t" => { let Ok(v) = sc.read_string_array() else { return -1; }; l.types = v; }
                                            "m" => { let Ok(v) = sc.read_string_array() else { return -1; }; l.micros = v; }
                                            "u" => { let Ok(v) = sc.read_string_array() else { return -1; }; l.units = v; }
                                            _ => { if sc.skip_value().is_err() { return -1; } }
                                        }
                                    }
                                    Some(b'}') => {
                                        l.done_parsing = true;
                                        break;
                                    }
                                    _ => return -1,
                                }
                            }
                            break;
                        }
                        _ => return -1,
                    }
                }
                l.pos = sc.i;
                if l.in_d || !l.done_parsing {
                    PENDING_ARCHIVE_LOADERS.with(|slots| slots.borrow_mut()[slot_idx] = Some(pending));
                    return 0;
                }
                // Yield one frame before sorting unique_tokens
                PENDING_ARCHIVE_LOADERS.with(|slots| slots.borrow_mut()[slot_idx] = Some(pending));
                return 0;
            }
            if let PendingArchiveLoader::Usda(mut l) = pending {
                if l.rows.is_empty() || l.sources.is_empty() || l.types.is_empty() || l.micros.is_empty() {
                    return -1;
                }
                if l.indexed_count < l.rows.len() {
                    l.token_map.clear();
                    for (i, row) in l.rows.iter_mut().enumerate() {
                        let ftype = l.types.get(row.type_idx as usize).map(String::as_str).unwrap_or("");
                        row.flags = compute_row_flags(&row.folded_name, ftype, Some(&row.name));
                        if !row.folded_name.is_empty() {
                            index_row_tokens(&row.folded_name, i as u32, &mut l.token_map);
                        }
                    }
                }
                let mut unique_tokens: Vec<String> = l.token_map.keys().cloned().collect();
                unique_tokens.sort_unstable();
                let count = l.rows.len();
                let idx = UsdaArchiveIndex {
                    sources: l.sources,
                    types: l.types,
                    micros: l.micros,
                    units: l.units,
                    rows: l.rows,
                    token_map: l.token_map,
                    unique_tokens,
                };
                USDA_INDEX.with(|slot| *slot.borrow_mut() = Some(idx));
                return count as i32;
            }
            -1
        }
        PendingArchiveLoader::World(l) => {
            if l.in_d {
                let mut parsed = 0usize;
                let mut sc = RawScanner::new(&l.bytes);
                sc.i = l.pos;
                while parsed < budget {
                    let Some(mut row) = parse_one_world_row(&mut sc) else {
                        return -1;
                    };
                    let idx_u32 = l.rows.len() as u32;
                    if !l.types.is_empty() {
                        let ftype = l.types.get(row.type_idx as usize).map(String::as_str).unwrap_or("");
                        row.flags = compute_row_flags(&row.folded_name, ftype, None);
                        if !row.folded_name.is_empty() {
                            index_row_tokens(&row.folded_name, idx_u32, &mut l.token_map);
                        }
                        l.indexed_count = l.rows.len() + 1;
                    }
                    l.rows.push(row);
                    parsed += 1;
                    match sc.peek() {
                        Some(b',') => sc.i += 1,
                        Some(b']') => {
                            sc.i += 1;
                            l.in_d = false;
                            loop {
                                match sc.peek() {
                                    Some(b',') => {
                                        sc.i += 1;
                                        let Ok(key) = sc.read_string() else { return -1; };
                                        if sc.expect(b':').is_err() { return -1; }
                                        match key.as_str() {
                                            "s" => { let Ok(v) = sc.read_string_array() else { return -1; }; l.sources = v; }
                                            "t" => { let Ok(v) = sc.read_string_array() else { return -1; }; l.types = v; }
                                            "r" => { let Ok(v) = sc.read_string_array() else { return -1; }; l.regions = v; }
                                            "c" => { let Ok(v) = sc.read_string_array() else { return -1; }; l.cuisines = v; }
                                            "m" => { let Ok(v) = sc.read_string_array() else { return -1; }; l.micros = v; }
                                            _ => { if sc.skip_value().is_err() { return -1; } }
                                        }
                                    }
                                    Some(b'}') => {
                                        l.done_parsing = true;
                                        break;
                                    }
                                    _ => return -1,
                                }
                            }
                            break;
                        }
                        _ => return -1,
                    }
                }
                l.pos = sc.i;
                PENDING_ARCHIVE_LOADERS.with(|slots| slots.borrow_mut()[slot_idx] = Some(pending));
                return 0;
            }
            if let PendingArchiveLoader::World(mut l) = pending {
                if l.rows.is_empty()
                    || l.sources.is_empty()
                    || l.types.is_empty()
                    || l.regions.is_empty()
                    || l.cuisines.is_empty()
                    || l.micros.is_empty()
                {
                    return -1;
                }
                if l.indexed_count < l.rows.len() {
                    l.token_map.clear();
                    for (i, row) in l.rows.iter_mut().enumerate() {
                        let ftype = l.types.get(row.type_idx as usize).map(String::as_str).unwrap_or("");
                        row.flags = compute_row_flags(&row.folded_name, ftype, None);
                        if !row.folded_name.is_empty() {
                            index_row_tokens(&row.folded_name, i as u32, &mut l.token_map);
                        }
                    }
                }
                let regions_lower: Vec<String> = l.regions.iter().map(|s| s.to_ascii_lowercase()).collect();
                let cuisines_lower: Vec<String> = l.cuisines.iter().map(|s| s.to_ascii_lowercase()).collect();
                let mut unique_tokens: Vec<String> = l.token_map.keys().cloned().collect();
                unique_tokens.sort_unstable();
                let count = l.rows.len();
                let idx = WorldArchiveIndex {
                    sources: l.sources,
                    types: l.types,
                    regions: l.regions,
                    regions_lower,
                    cuisines: l.cuisines,
                    cuisines_lower,
                    micros: l.micros,
                    rows: l.rows,
                    token_map: l.token_map,
                    unique_tokens,
                };
                WORLD_INDEX.with(|slot| *slot.borrow_mut() = Some(idx));
                return count as i32;
            }
            -1
        }
        PendingArchiveLoader::Barcodes(l) => {
            if l.in_d {
                let mut parsed = 0usize;
                let mut sc = RawScanner::new(&l.bytes);
                sc.i = l.pos;
                while parsed < budget {
                    let Some(row) = parse_one_barcode_row(&mut sc) else {
                        return -1;
                    };
                    let row_idx = l.rows.len() as u32;
                    if !l.brands_folded.is_empty() {
                        let code = row.code.as_str();
                        if !code.is_empty() {
                            l.code_map.entry(code.to_string()).or_insert(row_idx);
                            let stripped = code.trim_start_matches('0');
                            if !stripped.is_empty() && stripped != code {
                                l.code_map.entry(stripped.to_string()).or_insert(row_idx);
                            }
                            if code.len() == 12 {
                                l.code_map.entry(format!("0{}", code)).or_insert(row_idx);
                            } else if code.len() == 13 && code.starts_with('0') {
                                l.code_map.entry(code[1..].to_string()).or_insert(row_idx);
                            }
                        }
                        if !row.folded_name.is_empty() {
                            index_row_tokens(&row.folded_name, row_idx, &mut l.token_map);
                        }
                        if let Some(fb) = l.brands_folded.get(row.brand_idx as usize) {
                            if !fb.is_empty() {
                                index_row_tokens(fb, row_idx, &mut l.token_map);
                            }
                        }
                        l.indexed_count = l.rows.len() + 1;
                    }
                    l.rows.push(row);
                    parsed += 1;
                    match sc.peek() {
                        Some(b',') => sc.i += 1,
                        Some(b']') => {
                            sc.i += 1;
                            l.in_d = false;
                            loop {
                                match sc.peek() {
                                    Some(b',') => {
                                        sc.i += 1;
                                        let Ok(key) = sc.read_string() else { return -1; };
                                        if sc.expect(b':').is_err() { return -1; }
                                        match key.as_str() {
                                            "t" => { let Ok(v) = sc.read_string_array() else { return -1; }; l.types = v; }
                                            "r" => { let Ok(v) = sc.read_string_array() else { return -1; }; l.regions = v; }
                                            "c" => { let Ok(v) = sc.read_string_array() else { return -1; }; l.cuisines = v; }
                                            "b" => { let Ok(v) = sc.read_string_array() else { return -1; }; l.brands = v; }
                                            _ => { if sc.skip_value().is_err() { return -1; } }
                                        }
                                    }
                                    Some(b'}') => {
                                        l.done_parsing = true;
                                        break;
                                    }
                                    _ => return -1,
                                }
                            }
                            break;
                        }
                        _ => return -1,
                    }
                }
                l.pos = sc.i;
                PENDING_ARCHIVE_LOADERS.with(|slots| slots.borrow_mut()[slot_idx] = Some(pending));
                return 0;
            }
            if let PendingArchiveLoader::Barcodes(mut l) = pending {
                if l.rows.is_empty()
                    || l.types.is_empty()
                    || l.regions.is_empty()
                    || l.cuisines.is_empty()
                    || l.brands.is_empty()
                {
                    return -1;
                }
                if l.brands_folded.is_empty() {
                    l.brands_folded = l.brands.iter().map(|s| fold_archive_text(s)).collect();
                }
                if l.indexed_count < l.rows.len() {
                    l.code_map.clear();
                    l.token_map.clear();
                    for (i, row) in l.rows.iter().enumerate() {
                        let row_idx = i as u32;
                        let code = row.code.as_str();
                        if !code.is_empty() {
                            l.code_map.entry(code.to_string()).or_insert(row_idx);
                            let stripped = code.trim_start_matches('0');
                            if !stripped.is_empty() && stripped != code {
                                l.code_map.entry(stripped.to_string()).or_insert(row_idx);
                            }
                            if code.len() == 12 {
                                l.code_map.entry(format!("0{}", code)).or_insert(row_idx);
                            } else if code.len() == 13 && code.starts_with('0') {
                                l.code_map.entry(code[1..].to_string()).or_insert(row_idx);
                            }
                        }
                        if !row.folded_name.is_empty() {
                            index_row_tokens(&row.folded_name, row_idx, &mut l.token_map);
                        }
                        if let Some(fb) = l.brands_folded.get(row.brand_idx as usize) {
                            if !fb.is_empty() {
                                index_row_tokens(fb, row_idx, &mut l.token_map);
                            }
                        }
                    }
                }
                let regions_lower: Vec<String> = l.regions.iter().map(|s| s.to_ascii_lowercase()).collect();
                let cuisines_lower: Vec<String> = l.cuisines.iter().map(|s| s.to_ascii_lowercase()).collect();
                let mut unique_tokens: Vec<String> = l.token_map.keys().cloned().collect();
                unique_tokens.sort_unstable();
                let count = l.rows.len();
                let idx = GlobalBarcodesIndex {
                    types: l.types,
                    regions: l.regions,
                    regions_lower,
                    cuisines: l.cuisines,
                    cuisines_lower,
                    brands: l.brands,
                    brands_folded: l.brands_folded,
                    rows: l.rows,
                    code_map: l.code_map,
                    token_map: l.token_map,
                    unique_tokens,
                };
                BARCODES_INDEX.with(|slot| *slot.borrow_mut() = Some(idx));
                return count as i32;
            }
            -1
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_indexes_and_searches_compact_archives_in_native_rust() {
        let usda_json = br#"{"v":1,"t":["Vegetable","Grain","Mixed Dish"],"m":["vitc","iron"],"s":["USDA Foundation","USDA SR Legacy"],"d":[[321360,"Tomatoes, grape, raw",0,0,27,0.8,5.5,0.6,2.1,0,0,0,152,"1 cup (152 g)",[0,27.2,1,0.3]],[168878,"Rice, white, long-grain, regular, cooked",1,1,130,2.7,28.2,0.3,0.4,0.1,0.1,0,158,"1 cup (158 g)",[1,1.2]],[999001,"McDonald's Big Mac",2,1,257,12.2,21.5,13.6,1.6,4.1,4.8,0,215,"1 burger (215 g)",[]]]}"#;
        assert_eq!(load_usda_archive_bytes(usda_json), Some(3));
        assert_eq!(usda_archive_count(), 3);
        let rice = search_usda_archive("rice", 5, "");
        assert!(rice.contains("\"id\":\"usda_fdc_168878\""));
        assert!(rice.contains("\"region\":\"Global Staple\""));
        let mac = search_usda_archive("big mac", 5, "North American & Oceanian");
        assert!(mac.contains("\"id\":\"usda_fdc_999001\""));
        assert!(mac.contains("\"cuisine\":\"American\""));

        let world_json = br#"{"v":1,"s":["CoFID (UK)"],"t":["Grain","Dairy/Eggs"],"r":["European"],"c":["British"],"m":["calcium","iodine"],"d":[["cofid_1","Oats, rolled, raw",0,0,375,11.2,60.4,8.2,9.0,1.1,1.5,0,40,"40 g",[0,52,1,4.2],0,0]]}"#;
        assert_eq!(load_world_archive_bytes(world_json), Some(1));
        let oats = search_world_archive("oats", 5, "British");
        assert!(oats.contains("\"id\":\"world_ndb_cofid_1\""));
        assert!(oats.contains("\"iodine\":4.2"));

        let gb_json = br#"{"v":1,"t":["Beverage","Dairy/Eggs"],"r":["European"],"c":["French"],"b":["","Nutella"],"d":[["03017620422003","Nutella Hazelnut Spread",1,1,539,6.3,57.5,30.9,3.4,56.3,10.6,42,0,15,"1 tbsp (15 g)",0,0]]}"#;
        assert_eq!(load_global_barcodes_bytes(gb_json), Some(1));
        let hit = lookup_global_barcode(&["3017620422003".to_string()]).expect("barcode hit");
        assert!(hit.contains("\"barcode\":\"03017620422003\""));
        assert!(hit.contains("\"sodium\":42"));
        let searched = search_global_barcodes("nutella", 5, "French");
        assert!(searched.contains("Nutella Hazelnut Spread"));

        // Incremental 1-row-per-step ingestion must be 100% bit-identical to synchronous ingestion
        assert_eq!(begin_archive_load(0, usda_json.to_vec()), 1);
        let mut r0 = 0;
        while r0 == 0 {
            r0 = step_archive_load(0, 1);
        }
        assert_eq!(r0, 3);
        assert_eq!(search_usda_archive("rice", 5, ""), rice);

        assert_eq!(begin_archive_load(1, world_json.to_vec()), 1);
        let mut r1 = 0;
        while r1 == 0 {
            r1 = step_archive_load(1, 1);
        }
        assert_eq!(r1, 1);
        assert_eq!(search_world_archive("oats", 5, "British"), oats);

        assert_eq!(begin_archive_load(2, gb_json.to_vec()), 1);
        let mut r2 = 0;
        while r2 == 0 {
            r2 = step_archive_load(2, 1);
        }
        assert_eq!(r2, 1);
        assert_eq!(lookup_global_barcode(&["3017620422003".to_string()]).as_deref(), Some(hit.as_str()));
        assert_eq!(search_global_barcodes("nutella", 5, "French"), searched);
    }
}
