pub fn gtin_check_digit(body: &str) -> u32 {
    let bytes = body.as_bytes();
    let mut sum: u32 = 0;
    for i in 0..bytes.len() {
        let ch = bytes[bytes.len() - 1 - i];
        let digit = if ch.is_ascii_digit() {
            (ch - b'0') as u32
        } else {
            0
        };
        sum += if i % 2 == 0 { digit * 3 } else { digit };
    }
    (10 - (sum % 10)) % 10
}

pub fn is_valid_gtin(code: &str) -> bool {
    let len = code.len();
    if !(len == 8 || len == 12 || len == 13 || len == 14) {
        return false;
    }
    if !code.bytes().all(|b| b.is_ascii_digit()) {
        return false;
    }
    let body = &code[..len - 1];
    let check = (code.as_bytes()[len - 1] - b'0') as u32;
    gtin_check_digit(body) == check
}

pub fn expand_upc_e(code: &str) -> Option<String> {
    if code.len() != 8 || !code.bytes().all(|b| b.is_ascii_digit()) {
        return None;
    }
    let bytes = code.as_bytes();
    if bytes[0] != b'0' && bytes[0] != b'1' {
        return None;
    }
    let ns = bytes[0] as char;
    let d0 = bytes[1] as char;
    let d1 = bytes[2] as char;
    let d2 = bytes[3] as char;
    let d3 = bytes[4] as char;
    let d4 = bytes[5] as char;
    let d5 = bytes[6] as char;
    let check = bytes[7] as char;

    let body = match d5 {
        '0' | '1' | '2' => format!("{}{}{}0000{}{}{}", d0, d1, d5, d2, d3, d4),
        '3' => format!("{}{}{}00000{}{}", d0, d1, d2, d3, d4),
        '4' => format!("{}{}{}{}00000{}", d0, d1, d2, d3, d4),
        _ => format!("{}{}{}{}{}0000{}", d0, d1, d2, d3, d4, d5),
    };
    let upc_a = format!("{}{}{}", ns, body, check);
    if is_valid_gtin(&upc_a) {
        Some(upc_a)
    } else {
        None
    }
}

pub fn clean_barcode(raw: &str) -> String {
    raw.chars()
        .filter(|c| !c.is_whitespace() && *c != '-')
        .collect()
}

pub fn is_acceptable_barcode(raw: &str, format: &str) -> bool {
    let code = clean_barcode(raw);
    if code.is_empty() || !code.bytes().all(|b| b.is_ascii_digit()) {
        return false;
    }
    let fmt_lower = format.to_ascii_lowercase();
    if fmt_lower.contains("upc_e") && code.len() == 8 {
        return expand_upc_e(&code).is_some();
    }
    if is_valid_gtin(&code) {
        return true;
    }
    code.len() == 8 && expand_upc_e(&code).is_some()
}

fn push_unique(out: &mut Vec<String>, c: String) {
    if !c.is_empty() && !out.contains(&c) {
        out.push(c);
    }
}

pub fn barcode_candidates(raw: &str) -> Vec<String> {
    let code = clean_barcode(raw);
    let mut out: Vec<String> = Vec::new();
    match code.len() {
        8 => {
            if is_valid_gtin(&code) {
                push_unique(&mut out, code.clone());
            }
            if let Some(upc_a) = expand_upc_e(&code) {
                push_unique(&mut out, upc_a.clone());
                push_unique(&mut out, format!("0{}", upc_a));
            }
            if out.is_empty() {
                push_unique(&mut out, code);
            }
        }
        12 => {
            push_unique(&mut out, code.clone());
            push_unique(&mut out, format!("0{}", code));
        }
        13 => {
            push_unique(&mut out, code.clone());
            if let Some(stripped) = code.strip_prefix('0') {
                push_unique(&mut out, stripped.to_string());
            }
        }
        14 => {
            push_unique(&mut out, code.clone());
            if let Some(stripped) = code.strip_prefix('0') {
                push_unique(&mut out, stripped.to_string());
            }
            if let Some(stripped2) = code.strip_prefix("00") {
                push_unique(&mut out, stripped2.to_string());
            }
        }
        _ => {
            push_unique(&mut out, code);
        }
    }
    out
}

pub fn format_barcode(code: &str) -> String {
    let c = clean_barcode(code);
    if c.len() == 13 && c.is_ascii() {
        format!("{} {} {}", &c[0..1], &c[1..7], &c[7..13])
    } else if c.len() == 12 && c.is_ascii() {
        format!("{} {} {} {}", &c[0..1], &c[1..6], &c[6..11], &c[11..12])
    } else {
        c
    }
}

/// Returns true for GS1 India retail barcodes (EAN-13 starting with `890` or GTIN-14 `0890`).
pub fn is_indian_barcode(raw: &str) -> bool {
    let c = clean_barcode(raw);
    if !is_valid_gtin(&c) {
        return false;
    }
    (c.len() == 13 && c.starts_with("890")) || (c.len() == 14 && c.starts_with("0890"))
}

/// Detects India's mandatory 14-digit FSSAI License / Registration Number printed on packaged foods
/// (digit 1 = `1` license or `2` registration, digits 2-3 = state/central code `00..=38`,
/// digits 4-5 = registration year `06..=35`) so users aren't confused when typing or scanning it
/// instead of the 13-digit `890...` barcode.
pub fn is_likely_fssai_license(raw: &str) -> bool {
    let c = clean_barcode(raw);
    if c.len() != 14 || !c.bytes().all(|b| b.is_ascii_digit()) {
        return false;
    }
    let bytes = c.as_bytes();
    if bytes[0] != b'1' && bytes[0] != b'2' {
        return false;
    }
    let state = ((bytes[1] - b'0') as u32) * 10 + ((bytes[2] - b'0') as u32);
    let year = ((bytes[3] - b'0') as u32) * 10 + ((bytes[4] - b'0') as u32);
    state <= 38 && (6..=35).contains(&year)
}

/// Detects GS1 Restricted Circulation / in-store variable-weight barcodes used on supermarket
/// deli, bakery, butcher, fish counter, and weighed produce stickers (EAN-13 `20–29`,
/// UPC-A `2…`, zero-padded `02…`, or GTIN-14 `020–029` / `002…`).
pub fn is_instore_variable_barcode(raw: &str) -> bool {
    let c = clean_barcode(raw);
    if !is_valid_gtin(&c) {
        return false;
    }
    let bytes = c.as_bytes();
    match bytes.len() {
        12 => bytes[0] == b'2',
        13 => bytes[0] == b'2' || (bytes[0] == b'0' && bytes[1] == b'2'),
        14 => {
            (bytes[0] == b'0' && bytes[1] == b'2')
                || (bytes[0] == b'0' && bytes[1] == b'0' && bytes[2] == b'2')
        }
        _ => false,
    }
}

/// Maps a valid GS1 retail barcode (EAN-13, EAN-8, UPC-A, UPC-E, JAN, GTIN-14) to MacroFlow's
/// canonical cuisine region name, or `""` when the code is invalid, non-regional, or an in-store
/// variable-weight sticker.
pub fn classify_barcode_region(raw: &str) -> &'static str {
    let c = clean_barcode(raw);
    if c.is_empty() || !c.bytes().all(|b| b.is_ascii_digit()) {
        return "";
    }
    if is_instore_variable_barcode(&c) {
        return "";
    }
    let prefix3: Option<u16> = match c.len() {
        8 => {
            if expand_upc_e(&c).is_some() {
                return "North American & Oceanian";
            }
            if !is_valid_gtin(&c) {
                return "";
            }
            c[0..3].parse::<u16>().ok()
        }
        12 => {
            if !is_valid_gtin(&c) {
                return "";
            }
            return "North American & Oceanian";
        }
        13 => {
            if !is_valid_gtin(&c) {
                return "";
            }
            c[0..3].parse::<u16>().ok()
        }
        14 => {
            if !is_valid_gtin(&c) {
                return "";
            }
            c[1..4].parse::<u16>().ok()
        }
        _ => None,
    };

    let Some(p) = prefix3 else {
        return "";
    };
    match p {
        890 => "Indian",
        0..=139 | 754..=755 | 930..=939 | 940..=949 => "North American & Oceanian",
        450..=459 | 471 | 489 | 490..=499 | 690..=699 | 880 => "East Asian",
        480 | 885 | 888 | 893 | 899 | 955 => "Southeast Asian",
        479 | 894 | 896 => "South Asian",
        528 | 621..=622 | 625..=629 | 729 | 868..=869 => "Middle Eastern",
        600..=601 | 603..=604 | 609 | 611 | 613 | 615..=616 | 618..=620 | 624 => "African",
        740..=746
        | 750
        | 759
        | 770..=771
        | 773
        | 775
        | 777
        | 779..=780
        | 784
        | 786
        | 789..=790 => "Latin American & Caribbean",
        300..=379
        | 380
        | 383
        | 385
        | 387
        | 400..=440
        | 460..=469
        | 474..=477
        | 482
        | 500..=509
        | 520..=521
        | 529..=531
        | 535
        | 539
        | 540..=549
        | 560
        | 569
        | 570..=579
        | 590
        | 594
        | 599
        | 640..=649
        | 700..=709
        | 730..=739
        | 760..=769
        | 800..=849
        | 858..=860
        | 870..=879
        | 900..=919 => "European",
        _ => "",
    }
}

pub fn usda_gtin_spellings(raw_code: &str) -> Vec<String> {
    let mut out: Vec<String> = Vec::new();
    for c in barcode_candidates(raw_code) {
        let bare = c.trim_start_matches('0');
        let min_len = bare.len().max(11);
        for len in min_len..=14 {
            let padded = format!("{:0>width$}", bare, width = len);
            if !out.contains(&padded) {
                out.push(padded);
            }
        }
    }
    out
}

pub fn title_case_if_shouting(text: &str) -> String {
    let t = text.trim();
    if t.is_empty() || t != t.to_uppercase() {
        return t.to_string();
    }
    let chars: Vec<char> = t.chars().collect();
    let has_three_upper = chars
        .windows(3)
        .any(|w| w.iter().all(|c| c.is_uppercase()));
    if !has_three_upper {
        return t.to_string();
    }
    let lower = t.to_lowercase();
    let mut out = String::with_capacity(lower.len());
    let mut cap_next = true;
    for ch in lower.chars() {
        if cap_next && ch.is_lowercase() {
            for up in ch.to_uppercase() {
                out.push(up);
            }
            cap_next = false;
        } else {
            out.push(ch);
            cap_next = ch.is_whitespace() || ch == '(' || ch == '/' || ch == '-';
        }
    }
    out
}

pub fn pick_ios_close_up_camera_index(labels: &[String]) -> Option<usize> {
    let lower_labels: Vec<String> = labels.iter().map(|l| l.to_lowercase()).collect();
    let is_front = |s: &str| {
        [
            "front",
            "facetime",
            "avant",
            "frontal",
            "vorder",
            "anteriore",
            "전면",
            "सामने",
            "フロント",
            "前置",
        ]
        .iter()
        .any(|kw| s.contains(kw))
    };

    let triple_patterns = [
        "back triple camera",
        "triple",
        "dreifach",
        "tripla",
        "caméra arrière triple",
        "triple cámara",
        "트리플",
        "ट्रिपल",
        "트िपल",
        "トリプル",
        "三摄",
        "三鏡頭",
    ];
    if let Some(idx) = lower_labels
        .iter()
        .position(|l| !is_front(l) && triple_patterns.iter().any(|p| l.contains(p)))
    {
        return Some(idx);
    }

    let dual_wide_patterns = [
        "back dual wide camera",
        "dual wide",
        "double grand",
        "dual gran",
        "zwei-objektiv-weitwinkel",
        "doppia",
        "듀얼 와이드",
        "ड्यूअल वाइड",
        "डुअल वाइड",
        "デュアル広角",
        "双广角",
    ];
    if let Some(idx) = lower_labels
        .iter()
        .position(|l| !is_front(l) && dual_wide_patterns.iter().any(|p| l.contains(p)))
    {
        return Some(idx);
    }

    let ultra_patterns = [
        "ultra",
        "ultraweitwinkel",
        "ultragrandangolo",
        "울트라",
        "अल्ट्रा",
        "超広角",
        "超广角",
        "कैमरा",
    ];
    lower_labels
        .iter()
        .position(|l| !is_front(l) && ultra_patterns.iter().any(|p| l.contains(p)))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn title_cases_unicode_shouting_strings() {
        assert_eq!(
            title_case_if_shouting("ORGANIC GREEK YOGURT"),
            "Organic Greek Yogurt"
        );
        assert_eq!(
            title_case_if_shouting("ÉCLAIR AU CAFÉ"),
            "Éclair Au Café"
        );
        assert_eq!(
            title_case_if_shouting("JALAPEÑO CHIPS (EXTRA-HOT)"),
            "Jalapeño Chips (Extra-Hot)"
        );
        assert_eq!(title_case_if_shouting("Greek Yogurt"), "Greek Yogurt");
        assert_eq!(title_case_if_shouting("UK"), "UK");
    }

    #[test]
    fn picks_localized_ios_close_up_cameras() {
        let en = vec![
            "Front Camera".to_string(),
            "Back Camera".to_string(),
            "Back Dual Wide Camera".to_string(),
            "Back Triple Camera".to_string(),
            "Back Ultra Wide Camera".to_string(),
        ];
        assert_eq!(pick_ios_close_up_camera_index(&en), Some(3));

        let fr = vec![
            "Caméra avant".to_string(),
            "Caméra arrière".to_string(),
            "Caméra arrière triple".to_string(),
        ];
        assert_eq!(pick_ios_close_up_camera_index(&fr), Some(2));

        let es = vec![
            "Cámara frontal".to_string(),
            "Triple cámara trasera".to_string(),
        ];
        assert_eq!(pick_ios_close_up_camera_index(&es), Some(1));

        let de = vec![
            "Vorderkamera".to_string(),
            "Dreifach-Rückkamera".to_string(),
        ];
        assert_eq!(pick_ios_close_up_camera_index(&de), Some(1));

        let it = vec![
            "Fotocamera anteriore".to_string(),
            "Fotocamera posteriore tripla".to_string(),
        ];
        assert_eq!(pick_ios_close_up_camera_index(&it), Some(1));

        let hi = vec![
            "सामने का कैमरा".to_string(),
            "पीछे का कैमरा".to_string(),
        ];
        assert_eq!(pick_ios_close_up_camera_index(&hi), Some(1));

        let plain = vec!["Front Camera".to_string(), "Back Camera".to_string()];
        assert_eq!(pick_ios_close_up_camera_index(&plain), None);
    }

    #[test]
    fn detects_indian_gs1_barcodes_and_fssai_licenses() {
        assert!(is_indian_barcode("8901058000290")); // Maggi 2-Minute Masala Noodles
        assert!(is_indian_barcode("890 126201 0320")); // Amul Butter with spaces
        assert!(is_indian_barcode("08901058000290")); // GTIN-14 zero-padded Indian EAN-13
        assert!(!is_indian_barcode("8901058000291")); // invalid check digit
        assert!(!is_indian_barcode("3017620422003")); // Nutella (France)
        assert!(!is_indian_barcode("036000291452")); // US UPC-A

        assert!(is_likely_fssai_license("10012011000168")); // Central FSSAI license (year 12)
        assert!(is_likely_fssai_license("11521001000452")); // Maharashtra state license (year 21)
        assert!(is_likely_fssai_license("21523012000999")); // State registration (year 23)
        assert!(!is_likely_fssai_license("08901058000290")); // GTIN-14 starting with 0
        assert!(!is_likely_fssai_license("8901058000290")); // 13 digits
        assert!(!is_likely_fssai_license("19912011000168")); // invalid state code 99
        assert!(!is_likely_fssai_license("10099011000168")); // invalid year 99
    }

    #[test]
    fn classifies_global_gs1_regions_and_instore_variable_barcodes() {
        assert_eq!(classify_barcode_region("8901058000290"), "Indian");
        assert_eq!(classify_barcode_region("036000291452"), "North American & Oceanian");
        assert_eq!(classify_barcode_region("04252614"), "North American & Oceanian"); // UPC-E
        assert_eq!(classify_barcode_region("9352042003831"), "North American & Oceanian"); // Vegemite AU
        assert_eq!(classify_barcode_region("3017620422003"), "European"); // Nutella FR
        assert_eq!(classify_barcode_region("5010029000092"), "European"); // Weetabix UK
        assert_eq!(classify_barcode_region("90453533"), "European"); // Red Bull AT EAN-8
        assert_eq!(classify_barcode_region("4901005561106"), "East Asian"); // Pocky JP
        assert_eq!(classify_barcode_region("8801043061674"), "East Asian"); // Shin Ramyun KR
        assert_eq!(classify_barcode_region("6921804700795"), "East Asian"); // Lao Gan Ma CN
        assert_eq!(classify_barcode_region("8850987128547"), "Southeast Asian"); // MAMA TH
        assert_eq!(classify_barcode_region("8994963003920"), "Southeast Asian"); // Indomie ID
        assert_eq!(classify_barcode_region("9556001317834"), "Southeast Asian"); // Milo MY
        assert_eq!(classify_barcode_region("6281007120906"), "Middle Eastern"); // Almarai SA
        assert_eq!(classify_barcode_region("8683508143800"), "Middle Eastern"); // Ulker TR
        assert_eq!(classify_barcode_region("7501000111466"), "Latin American & Caribbean"); // Bimbo MX
        assert_eq!(classify_barcode_region("7891991014861"), "Latin American & Caribbean"); // Guarana BR
        assert_eq!(classify_barcode_region("6003770000953"), "African"); // Nando's ZA
        assert_eq!(classify_barcode_region("6151100038005"), "African"); // Milo NG
        assert_eq!(classify_barcode_region("8901058000291"), ""); // invalid check digit

        assert!(is_instore_variable_barcode("2000001234563"));
        assert!(is_instore_variable_barcode("2100123456789"));
        assert_eq!(classify_barcode_region("2000001234563"), "");
        assert!(!is_instore_variable_barcode("3017620422003"));
        assert!(!is_instore_variable_barcode("2000001234564")); // invalid check digit
    }
}
