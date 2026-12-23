use crate::barcode::{classify_barcode_region, is_indian_barcode, title_case_if_shouting};
use crate::json::{Map, Value};
use crate::types::{LabelCheckOutput, LabelPrefill, PortionOption, TargetInput, TargetOutput};
use std::collections::BTreeMap;

/// Exact 1959 International Yard and Pound Agreement (NIST SP 811): 1 lb = 0.45359237 kg.
pub const KG_PER_LB: f64 = 0.45359237;
pub const LB_PER_KG: f64 = 1.0 / KG_PER_LB;

pub const MICRO_SPECS: &[(&str, &str)] = &[
    ("vita", "mcg"),
    ("vitd", "mcg"),
    ("vite", "mg"),
    ("vitk", "mcg"),
    ("vitc", "mg"),
    ("thiamin", "mg"),
    ("riboflavin", "mg"),
    ("niacin", "mg"),
    ("pantothenic", "mg"),
    ("vitb6", "mg"),
    ("biotin", "mcg"),
    ("folate", "mcg DFE"),
    ("vitb12", "mcg"),
    ("calcium", "mg"),
    ("magnesium", "mg"),
    ("phosphorus", "mg"),
    ("potassium", "mg"),
    ("sodium", "mg"),
    ("iron", "mg"),
    ("zinc", "mg"),
    ("copper", "mg"),
    ("manganese", "mg"),
    ("selenium", "mcg"),
    ("iodine", "mcg"),
    ("chromium", "mcg"),
    ("molybdenum", "mcg"),
];

#[inline]
pub fn js_round(x: f64) -> f64 {
    if !x.is_finite() || x == 0.0 || x.abs() >= 4503599627370496.0 {
        return x;
    }
    if x > 0.0 {
        let f = x.floor();
        if x - f >= 0.5 { f + 1.0 } else { f }
    } else {
        let c = x.ceil();
        if c - x > 0.5 { c - 1.0 } else { c }
    }
}

pub fn escape_html(value: &str) -> String {
    let mut out = String::with_capacity(value.len());
    for ch in value.chars() {
        match ch {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            '"' => out.push_str("&quot;"),
            '\'' => out.push_str("&#39;"),
            _ => out.push(ch),
        }
    }
    out
}

pub fn format_amount(value: f64) -> String {
    if !value.is_finite() {
        return "0".to_string();
    }
    let rounded = js_round(value * 100.0) / 100.0;
    if rounded == 0.0 {
        return "0".to_string();
    }
    format!("{}", rounded)
}

fn val_to_f64(v: Option<&Value>) -> Option<f64> {
    match v {
        Some(Value::Number(n)) => n.as_f64().filter(|x| x.is_finite()),
        Some(Value::String(s)) => {
            let trimmed = s.trim();
            if trimmed.is_empty() {
                None
            } else {
                trimmed.parse::<f64>().ok().filter(|x| x.is_finite())
            }
        }
        _ => None,
    }
}

fn val_to_str(v: Option<&Value>) -> String {
    match v {
        Some(Value::String(s)) => s.clone(),
        Some(Value::Number(n)) => n.to_string(),
        Some(Value::Bool(b)) => b.to_string(),
        _ => String::new(),
    }
}

#[inline]
pub fn round1(x: f64) -> f64 {
    js_round(x * 10.0) / 10.0
}

fn norm_alias_key(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    let mut prev_sep = true;
    for ch in s.trim().chars() {
        if ch.is_ascii_alphanumeric() {
            out.push(ch.to_ascii_lowercase());
            prev_sep = false;
        } else if (ch == ' ' || ch == '_' || ch == '-') && !prev_sep {
            out.push(' ');
            prev_sep = true;
        }
    }
    if out.ends_with(' ') {
        out.pop();
    }
    out
}

fn lookup_ci<'a>(map: &'a Map, aliases: &[&str]) -> Option<&'a Value> {
    for &alias in aliases {
        if let Some(v) = map.get(alias) {
            if !v.is_null() {
                return Some(v);
            }
        }
    }
    let normalized_aliases: Vec<String> = aliases.iter().map(|a| norm_alias_key(a)).collect();
    for (k, v) in map {
        if v.is_null() {
            continue;
        }
        let nk = norm_alias_key(k);
        if normalized_aliases.iter().any(|na| na == &nk) {
            return Some(v);
        }
    }
    None
}

pub fn scale_food_portion(food: &Value, amount: f64) -> Result<Value, String> {
    let obj = food
        .as_object()
        .ok_or_else(|| "Enter an amount of at least 0.01.".to_string())?;

    let base_val = if let Some(pb) = obj.get("portionBase").filter(|v| v.is_object()) {
        pb.clone()
    } else {
        let mut micros_clone = Map::new();
        if let Some(Value::Object(m)) = obj.get("micros") {
            for (k, v) in m {
                micros_clone.insert(k.clone(), v.clone());
            }
        }
        let mut pb = Map::new();
        for key in [
            "servingSize",
            "calories",
            "protein",
            "carbs",
            "fats",
            "fiber",
            "sugar",
            "addedSugar",
            "saturatedFat",
        ] {
            pb.insert(key.to_string(), obj.get(key).cloned().unwrap_or(Value::Null));
        }
        for opt_key in ["transFat", "cholesterol", "alcohol"] {
            if let Some(v) = obj.get(opt_key).filter(|v| !v.is_null()) {
                pb.insert(opt_key.to_string(), v.clone());
            }
        }
        pb.insert("micros".to_string(), Value::Object(micros_clone));
        Value::Object(pb)
    };

    let base_size = val_to_f64(base_val.get("servingSize")).unwrap_or(0.0);
    if !amount.is_finite() || amount < 0.01 || !base_size.is_finite() || base_size <= 0.0 {
        return Err("Enter an amount of at least 0.01.".to_string());
    }

    const MAX_SCALED_VAL: f64 = 1e12;
    let factor = amount / base_size;
    let mut scaled = obj.clone();
    scaled.insert("servingSize".to_string(), json!(amount));
    scaled.insert("portionBase".to_string(), base_val.clone());

    for key in [
        "calories",
        "protein",
        "carbs",
        "fats",
        "fiber",
        "sugar",
        "addedSugar",
        "saturatedFat",
    ] {
        let base_num = val_to_f64(base_val.get(key)).unwrap_or(0.0).max(0.0);
        let value = base_num * factor;
        if !value.is_finite() {
            return Err("Amount is too large.".to_string());
        }
        let rounded = if key == "calories" {
            js_round(value)
        } else {
            round1(value)
        };
        if !rounded.is_finite() || rounded.abs() > MAX_SCALED_VAL {
            return Err("Amount is too large.".to_string());
        }
        if key == "calories" {
            scaled.insert(key.to_string(), json!(rounded as i64));
        } else {
            scaled.insert(key.to_string(), json!(rounded));
        }
    }

    for opt_key in ["transFat", "cholesterol", "alcohol"] {
        if let Some(raw_v) = base_val.get(opt_key).and_then(|v| val_to_f64(Some(v))) {
            let value = raw_v.max(0.0) * factor;
            if !value.is_finite() {
                return Err("Amount is too large.".to_string());
            }
            let rounded = round1(value);
            if !rounded.is_finite() || rounded.abs() > MAX_SCALED_VAL {
                return Err("Amount is too large.".to_string());
            }
            scaled.insert(opt_key.to_string(), json!(rounded));
        }
    }

    let scaled_carbs = val_to_f64(scaled.get("carbs")).unwrap_or(0.0);
    let scaled_fiber = val_to_f64(scaled.get("fiber")).unwrap_or(0.0);
    scaled.insert(
        "netCarbs".to_string(),
        json!(round1((scaled_carbs - scaled_fiber).max(0.0))),
    );

    let mut scaled_micros = Map::new();
    if let Some(Value::Object(base_micros)) = base_val.get("micros") {
        for (k, v) in base_micros {
            let num = val_to_f64(Some(v)).unwrap_or(0.0).max(0.0) * factor;
            if !num.is_finite() || num.abs() > MAX_SCALED_VAL {
                return Err("Amount is too large.".to_string());
            }
            scaled_micros.insert(k.clone(), json!(num));
        }
    }
    scaled.insert("micros".to_string(), Value::Object(scaled_micros));
    Ok(Value::Object(scaled))
}

fn is_pure_metric_label(s: &str) -> bool {
    let trimmed = s.trim();
    if trimmed.is_empty() {
        return false;
    }
    let lower = trimmed.to_ascii_lowercase();
    let num_part = if let Some(rest) = lower.strip_suffix("ml") {
        rest.trim()
    } else if let Some(rest) = lower.strip_suffix('g') {
        rest.trim()
    } else {
        return false;
    };
    !num_part.is_empty()
        && num_part
            .chars()
            .all(|c| c.is_ascii_digit() || c == '.' || c == ',')
}

fn spoon_grams_for_food(name_lower: &str, type_lower: &str) -> (f64, f64) {
    let is_nut_butter = name_lower.contains("peanut butter")
        || name_lower.contains("almond butter")
        || name_lower.contains("cashew butter")
        || name_lower.contains("hazelnut")
        || name_lower.contains("nut butter")
        || name_lower.contains("sunflower butter")
        || name_lower.contains("cookie butter")
        || name_lower.contains("cocoa butter")
        || name_lower.contains("tahini");
    let is_oil_ghee_butter = !is_nut_butter
        && !name_lower.contains("coconut milk")
        && !name_lower.contains("mayo")
        && !name_lower.contains("boiled")
        && !name_lower.contains("broiled")
        && !name_lower.contains("oily")
        && (type_lower == "fats/oils"
            || name_lower.contains("oil")
            || name_lower.contains("ghee")
            || name_lower.contains("butter"));
    if is_oil_ghee_butter {
        return (14.0, 4.5);
    }
    if name_lower.contains("honey")
        || name_lower.contains("syrup")
        || name_lower.contains("molasses")
    {
        return (21.0, 7.0);
    }
    (15.0, 5.0)
}

pub fn build_portion_options(food: &Value) -> Vec<PortionOption> {
    let unit_raw = val_to_str(food.get("servingUnit"));
    let unit = if unit_raw.is_empty() {
        "g".to_string()
    } else {
        unit_raw
    };
    let metric = unit == "g" || unit == "ml";
    let mut options = Vec::new();
    let serving_qty = val_to_f64(food.get("servingQuantity")).unwrap_or(0.0);
    let serving_size = val_to_f64(food.get("servingSize")).unwrap_or(0.0);
    let serving_label = val_to_str(food.get("servingLabel"));

    if metric && serving_qty > 0.0 {
        let label = if !serving_label.is_empty() && !is_pure_metric_label(&serving_label) {
            format!("serving \u{00b7} {}", serving_label)
        } else {
            format!("serving ({} {})", format_amount(serving_qty), unit)
        };
        options.push(PortionOption {
            id: "serving".to_string(),
            label,
            size: serving_qty,
            step: 0.5,
            default_amount: 1.0,
        });
    } else if metric && serving_size > 0.0 && (serving_size - 100.0).abs() > f64::EPSILON {
        options.push(PortionOption {
            id: "serving".to_string(),
            label: format!("serving ({} {})", format_amount(serving_size), unit),
            size: serving_size,
            step: 0.5,
            default_amount: 1.0,
        });
    }

    if metric {
        options.push(PortionOption {
            id: "unit".to_string(),
            label: unit.clone(),
            size: 1.0,
            step: 10.0,
            default_amount: if serving_size > 0.0 {
                serving_size
            } else {
                100.0
            },
        });
        if unit == "g" {
            options.push(PortionOption {
                id: "oz".to_string(),
                label: "oz (28 g)".to_string(),
                size: 28.3495,
                step: 0.5,
                default_amount: 1.0,
            });
        } else if unit == "ml" {
            options.push(PortionOption {
                id: "fl oz".to_string(),
                label: "fl oz (30 ml)".to_string(),
                size: 29.5735,
                step: 0.5,
                default_amount: 1.0,
            });
        }

        let is_indian = val_to_str(food.get("region"))
            .trim()
            .eq_ignore_ascii_case("indian")
            || val_to_str(food.get("cuisine"))
                .trim()
                .eq_ignore_ascii_case("indian");
        if is_indian {
            let lbl_lower = serving_label.to_ascii_lowercase();
            let name_lower = val_to_str(food.get("name")).to_ascii_lowercase();
            let type_lower = val_to_str(food.get("type")).to_ascii_lowercase();
            if unit == "g" {
                let is_dish_or_snack = matches!(
                    type_lower.as_str(),
                    "mixed dish" | "grain" | "snack" | "sweet" | "meat" | "seafood" | "vegetable"
                );
                let is_spoon_item = type_lower == "fats/oils"
                    || type_lower == "condiment"
                    || (!is_dish_or_snack
                        && [
                            "peanut butter",
                            "almond butter",
                            "amul butter",
                            "white butter",
                            "makkhan",
                            "desi ghee",
                            "cow ghee",
                            "pure ghee",
                            "honey",
                            "ketchup",
                            "chutney",
                            "pickle",
                            "achar",
                            "jam",
                            "horlicks",
                            "bournvita",
                            "boost",
                            "chammanthi",
                            "jaggery",
                            "sharkara",
                            "karupatti",
                            "mustard oil",
                            "coconut oil",
                            "cooking oil",
                        ]
                        .iter()
                        .any(|kw| name_lower.contains(kw)))
                    || name_lower == "ghee"
                    || name_lower == "butter";
                if is_spoon_item {
                    let (tbsp_g, tsp_g) = spoon_grams_for_food(&name_lower, &type_lower);
                    if !lbl_lower.contains("tbsp") && !lbl_lower.contains("tablespoon") {
                        options.push(PortionOption {
                            id: "tbsp".to_string(),
                            label: format!("tbsp ({} g)", format_amount(tbsp_g)),
                            size: tbsp_g,
                            step: 0.5,
                            default_amount: 1.0,
                        });
                    }
                    if !lbl_lower.contains("tsp") && !lbl_lower.contains("teaspoon") {
                        options.push(PortionOption {
                            id: "tsp".to_string(),
                            label: format!("tsp ({} g)", format_amount(tsp_g)),
                            size: tsp_g,
                            step: 0.5,
                            default_amount: 1.0,
                        });
                    }
                } else {
                    let is_countable_piece = [
                        "roti",
                        "chapati",
                        "phulka",
                        "paratha",
                        "parotta",
                        "porotta",
                        "pathiri",
                        "orotti",
                        "kutty",
                        "naan",
                        "kulcha",
                        "poori",
                        "puri",
                        "bhatura",
                        "thepla",
                        "bhakri",
                        "idli",
                        "dosa",
                        "vada",
                        "uttapam",
                        "appam",
                        "samosa",
                        "kachori",
                        "pakora",
                        "bajji",
                        "bonda",
                        "dhokla",
                        "biscuit",
                        "cookie",
                        "rusk",
                        "slice",
                        "bar",
                        "cube",
                        "piece",
                        "pc",
                        "egg",
                        "ladoo",
                        "laddu",
                        "jamun",
                        "rasgulla",
                        "barfi",
                        "jalebi",
                        "peda",
                        "papad",
                        "pappadam",
                        "puff",
                        "cutlet",
                        "tikki",
                        "pav",
                        "bun",
                        "momo",
                        "roll",
                        "kebab",
                        "skewer",
                        "patty",
                        "ada",
                        "cone",
                        "shell",
                        "banana",
                        "plantain",
                        "steak",
                        "fillet",
                        "fish",
                        "sardine",
                        "mussel",
                    ]
                    .iter()
                    .any(|kw| lbl_lower.contains(kw));
                    if !is_countable_piece {
                        if !lbl_lower.contains("katori") {
                            options.push(PortionOption {
                                id: "katori".to_string(),
                                label: "katori (150 g)".to_string(),
                                size: 150.0,
                                step: 0.5,
                                default_amount: 1.0,
                            });
                        }
                        if !lbl_lower.contains("bowl") {
                            options.push(PortionOption {
                                id: "bowl".to_string(),
                                label: "bowl (250 g)".to_string(),
                                size: 250.0,
                                step: 0.5,
                                default_amount: 1.0,
                            });
                        }
                    }
                }
            } else if unit == "ml" {
                if !lbl_lower.contains("glass") {
                    options.push(PortionOption {
                        id: "glass".to_string(),
                        label: "glass (200 ml)".to_string(),
                        size: 200.0,
                        step: 0.5,
                        default_amount: 1.0,
                    });
                }
                if !lbl_lower.contains("cup") {
                    options.push(PortionOption {
                        id: "cup".to_string(),
                        label: "cup (150 ml)".to_string(),
                        size: 150.0,
                        step: 0.5,
                        default_amount: 1.0,
                    });
                }
            }
        } else {
            let region_str = val_to_str(food.get("region"));
            let type_lower = val_to_str(food.get("type")).to_ascii_lowercase();
            let is_external_db =
                type_lower == "open food facts" || type_lower == "usda branded";
            if !region_str.trim().is_empty() && !is_external_db {
                let lbl_lower = serving_label.to_ascii_lowercase();
                let name_lower = val_to_str(food.get("name")).to_ascii_lowercase();
                if unit == "g" {
                    let is_dish_or_snack = matches!(
                        type_lower.as_str(),
                        "mixed dish" | "grain" | "snack" | "sweet" | "meat" | "seafood" | "vegetable"
                    );
                    let is_spoon_item = type_lower == "fats/oils"
                        || type_lower == "condiment"
                        || (!is_dish_or_snack
                            && [
                                "peanut butter",
                                "almond butter",
                                "hazelnut spread",
                                "nutella",
                                "vegemite",
                                "marmite",
                                "mayonnaise",
                                "mayo",
                                "kewpie",
                                "sriracha",
                                "chili crisp",
                                "ketchup",
                                "soy sauce",
                                "kecap",
                                "hummus",
                                "tahini",
                                "cream cheese",
                                "butter",
                                "honey",
                                "jam",
                                "conserve",
                                "pesto",
                                "miso",
                                "olive oil",
                                "sesame oil",
                                "milo",
                            ]
                            .iter()
                            .any(|kw| name_lower.contains(kw)));
                    if is_spoon_item {
                        let (tbsp_g, tsp_g) = spoon_grams_for_food(&name_lower, &type_lower);
                        if !lbl_lower.contains("tbsp") && !lbl_lower.contains("tablespoon") {
                            options.push(PortionOption {
                                id: "tbsp".to_string(),
                                label: format!("tbsp ({} g)", format_amount(tbsp_g)),
                                size: tbsp_g,
                                step: 0.5,
                                default_amount: 1.0,
                            });
                        }
                        if !lbl_lower.contains("tsp") && !lbl_lower.contains("teaspoon") {
                            options.push(PortionOption {
                                id: "tsp".to_string(),
                                label: format!("tsp ({} g)", format_amount(tsp_g)),
                                size: tsp_g,
                                step: 0.5,
                                default_amount: 1.0,
                            });
                        }
                    } else if matches!(
                        type_lower.as_str(),
                        "mixed dish" | "grain" | "legume" | "dairy/eggs" | "vegetable" | "fruit"
                    ) {
                        let is_countable = [
                            "slice",
                            "piece",
                            "pc",
                            "bar",
                            "cookie",
                            "biscuit",
                            "cracker",
                            "crispbread",
                            "rusk",
                            "taco",
                            "burrito",
                            "wrap",
                            "tortilla",
                            "dumpling",
                            "gyoza",
                            "momo",
                            "bao",
                            "bun",
                            "roll",
                            "onigiri",
                            "nigiri",
                            "sushi",
                            "croissant",
                            "bagel",
                            "muffin",
                            "waffle",
                            "pancake",
                            "falafel",
                            "pita",
                            "skewer",
                            "kebab",
                            "sausage",
                            "empanada",
                            "arepa",
                            "pupusa",
                            "tamale",
                            "churro",
                            "pierogi",
                            "egg",
                            "stick",
                            "cube",
                            "square",
                            "patty",
                            "fillet",
                            "breast",
                            "steak",
                            "roti",
                            "naan",
                            "idli",
                            "dosa",
                            "samosa",
                            "can",
                            "bottle",
                            "packet",
                            "pack",
                            "pouch",
                            "sachet",
                            "tray",
                            "tub",
                            "crumpet",
                            "scone",
                            "teacake",
                            "farl",
                            "bap",
                            "butty",
                            "bake",
                            "pasty",
                            "pie",
                            "rasher",
                            "chipolata",
                            "roastie",
                            "pudding",
                            "finger",
                            "matchbox",
                            "wedge",
                            "oatcake",
                            "hash brown",
                            "saveloy",
                            "jacket",
                            "poppadom",
                            "tart",
                            "cake",
                            "bag",
                        ]
                        .iter()
                        .any(|kw| lbl_lower.contains(kw));
                        if !is_countable {
                            if !lbl_lower.contains("bowl") {
                                options.push(PortionOption {
                                    id: "bowl".to_string(),
                                    label: "bowl (250 g)".to_string(),
                                    size: 250.0,
                                    step: 0.5,
                                    default_amount: 1.0,
                                });
                            }
                            if !lbl_lower.contains("cup") {
                                options.push(PortionOption {
                                    id: "cup".to_string(),
                                    label: "cup (200 g)".to_string(),
                                    size: 200.0,
                                    step: 0.5,
                                    default_amount: 1.0,
                                });
                            }
                        }
                    }
                } else if unit == "ml" {
                    if !lbl_lower.contains("glass") {
                        options.push(PortionOption {
                            id: "glass".to_string(),
                            label: "glass (250 ml)".to_string(),
                            size: 250.0,
                            step: 0.5,
                            default_amount: 1.0,
                        });
                    }
                    if !lbl_lower.contains("cup") {
                        options.push(PortionOption {
                            id: "cup".to_string(),
                            label: "cup (240 ml)".to_string(),
                            size: 240.0,
                            step: 0.5,
                            default_amount: 1.0,
                        });
                    }
                }
            }
        }
    } else {
        options.push(PortionOption {
            id: "unit".to_string(),
            label: if unit == "serving" {
                "serving(s)".to_string()
            } else {
                unit
            },
            size: 1.0,
            step: 1.0,
            default_amount: if serving_size > 0.0 {
                serving_size
            } else {
                1.0
            },
        });
    }
    options
}

pub fn default_portion_food(food: &Value) -> Value {
    let options = build_portion_options(food);
    if let Some(first) = options.first() {
        scale_food_portion(food, first.default_amount * first.size).unwrap_or_else(|_| food.clone())
    } else {
        food.clone()
    }
}

pub fn portion_description(food: &Value) -> String {
    let options = build_portion_options(food);
    let option = &options[0];
    if option.id == "serving" {
        format!("1 {}", option.label)
    } else {
        format!("{} {}", format_amount(option.default_amount), option.label)
    }
}

pub fn normalize_nutrition_object(source: &Value, fallback_id: &str) -> Value {
    let empty_map = Map::new();
    let src_map = source.as_object().unwrap_or(&empty_map);
    let s_micros_opt = source.get("micros").and_then(|v| v.as_object());

    let id = {
        let s = val_to_str(source.get("id"));
        if s.is_empty() {
            fallback_id.to_string()
        } else {
            s
        }
    };
    let name = {
        let s = val_to_str(source.get("name"));
        if s.is_empty() {
            "Custom Food".to_string()
        } else {
            s
        }
    };

    let find_secondary = |aliases: &[&str]| -> f64 {
        if let Some(v) = lookup_ci(src_map, aliases).and_then(|x| val_to_f64(Some(x))) {
            return v.max(0.0);
        }
        if let Some(sm) = s_micros_opt {
            if let Some(v) = lookup_ci(sm, aliases).and_then(|x| val_to_f64(Some(x))) {
                return v.max(0.0);
            }
        }
        0.0
    };

    let calories = js_round(val_to_f64(lookup_ci(src_map, &["calories", "kcal", "energy"])).unwrap_or(0.0).max(0.0)) as i64;
    let protein = round1(val_to_f64(lookup_ci(src_map, &["protein", "proteins"])).unwrap_or(0.0).max(0.0));
    let carbs = round1(val_to_f64(lookup_ci(src_map, &["carbs", "carbohydrates", "total carbohydrate", "total carbs"])).unwrap_or(0.0).max(0.0));
    let fats = round1(val_to_f64(lookup_ci(src_map, &["fats", "fat", "total fat"])).unwrap_or(0.0).max(0.0));

    let fiber = round1(find_secondary(&[
        "fiber",
        "dietary fiber",
        "dietary_fiber",
        "dietary-fiber",
        "fibre",
        "fiberg",
    ]))
    .min(carbs);
    let sugar = round1(find_secondary(&[
        "sugar",
        "sugars",
        "total sugars",
        "total_sugars",
        "total-sugars",
        "sugarg",
    ]))
    .min(carbs);
    let added_sugar = round1(find_secondary(&[
        "addedSugar",
        "added sugar",
        "added sugars",
        "added_sugar",
        "added_sugars",
        "added-sugar",
        "added-sugars",
        "addedsugarg",
    ]))
    .min(sugar);
    let saturated_fat = round1(find_secondary(&[
        "saturatedFat",
        "saturated fat",
        "saturated_fat",
        "saturated-fat",
        "sat fat",
        "sat_fat",
        "saturatedfatg",
    ]))
    .min(fats);
    let net_carbs = round1((carbs - fiber).max(0.0));

    let raw_size = val_to_f64(source.get("servingSize")).unwrap_or(0.0);
    let serving_size = if raw_size > 0.0 { raw_size } else { 100.0 };
    let serving_unit = {
        let s = val_to_str(source.get("servingUnit"));
        if s.is_empty() {
            "g".to_string()
        } else {
            s
        }
    };
    let store = {
        let s = val_to_str(source.get("store"));
        if s.is_empty() {
            "Generic".to_string()
        } else {
            s
        }
    };
    let food_type = {
        let s = val_to_str(source.get("type"));
        if s.is_empty() {
            "Local Search".to_string()
        } else {
            s
        }
    };
    let source_url = val_to_str(source.get("sourceUrl"));

    let mut micros = Map::new();
    for &(m_id, _) in MICRO_SPECS {
        micros.insert(m_id.to_string(), json!(0));
    }

    if let Some(s_micros) = s_micros_opt {
        let alias_map: &[(&str, &[&str])] = &[
            ("vita", &["vita", "vitamin a", "retinol", "rae"]),
            ("vitd", &["vitd", "vitamin d", "calciferol"]),
            ("vite", &["vite", "vitamin e", "tocopherol"]),
            ("vitk", &["vitk", "vitamin k", "phylloquinone"]),
            ("vitc", &["vitc", "vitamin c", "ascorbic acid"]),
            ("thiamin", &["thiamin", "thiamine", "vitamin b1", "b1"]),
            ("riboflavin", &["riboflavin", "vitamin b2", "b2"]),
            ("niacin", &["niacin", "vitamin b3", "b3"]),
            ("pantothenic", &["pantothenic", "pantothenic acid", "vitamin b5", "b5"]),
            ("vitb6", &["vitb6", "vitamin b6", "b6", "pyridoxine"]),
            ("biotin", &["biotin", "vitamin b7", "b7"]),
            ("folate", &["folate", "folic acid", "vitamin b9", "b9", "dfe"]),
            ("vitb12", &["vitb12", "vitamin b12", "b12", "cobalamin"]),
            ("calcium", &["calcium", "ca"]),
            ("iron", &["iron", "fe"]),
            ("magnesium", &["magnesium", "mg"]),
            ("phosphorus", &["phosphorus", "p", "phosphorous"]),
            ("zinc", &["zinc", "zn"]),
            ("copper", &["copper", "cu"]),
            ("manganese", &["manganese", "mn"]),
            ("selenium", &["selenium", "se"]),
            ("iodine", &["iodine", "i"]),
            ("chromium", &["chromium", "cr"]),
            ("molybdenum", &["molybdenum", "mo"]),
            ("potassium", &["potassium", "k"]),
            ("sodium", &["sodium", "na"]),
        ];

        for &(key, aliases) in alias_map {
            if let Some(v) = lookup_ci(s_micros, aliases) {
                let parsed = val_to_f64(Some(v)).unwrap_or(0.0).max(0.0);
                micros.insert(key.to_string(), json!(parsed));
            }
        }
    }

    let mut result = Map::new();
    result.insert("id".to_string(), json!(id));
    result.insert("name".to_string(), json!(name));
    result.insert("calories".to_string(), json!(calories));
    result.insert("protein".to_string(), json!(protein));
    result.insert("carbs".to_string(), json!(carbs));
    result.insert("fats".to_string(), json!(fats));
    result.insert("fiber".to_string(), json!(fiber));
    result.insert("sugar".to_string(), json!(sugar));
    result.insert("addedSugar".to_string(), json!(added_sugar));
    result.insert("saturatedFat".to_string(), json!(saturated_fat));
    result.insert("netCarbs".to_string(), json!(net_carbs));
    result.insert("servingSize".to_string(), json!(serving_size));
    result.insert("servingUnit".to_string(), json!(serving_unit));
    result.insert("store".to_string(), json!(store));
    result.insert("type".to_string(), json!(food_type));
    result.insert("sourceUrl".to_string(), json!(source_url));
    let barcode = val_to_str(source.get("barcode"));
    if !barcode.is_empty() {
        result.insert("barcode".to_string(), json!(barcode));
    }
    let cuisine = val_to_str(source.get("cuisine")).trim().to_string();
    if !cuisine.is_empty() {
        result.insert("cuisine".to_string(), json!(cuisine));
    }
    let region = val_to_str(source.get("region")).trim().to_string();
    if !region.is_empty() {
        result.insert("region".to_string(), json!(region));
    }
    if let Some(Value::Array(arr)) = source.get("aliases") {
        let cleaned: Vec<Value> = arr
            .iter()
            .filter_map(|v| v.as_str().map(|s| s.trim()).filter(|s| !s.is_empty()))
            .map(|s| Value::String(s.to_string()))
            .collect();
        if !cleaned.is_empty() {
            result.insert("aliases".to_string(), Value::Array(cleaned));
        }
    }
    result.insert("micros".to_string(), Value::Object(micros));
    Value::Object(result)
}

fn convert_explicit_serving_unit(qty: f64, raw_unit: &str) -> Option<(f64, &'static str, bool)> {
    if !qty.is_finite() || qty <= 0.0 {
        return None;
    }
    let cleaned: String = raw_unit
        .trim()
        .to_ascii_lowercase()
        .chars()
        .filter(|c| c.is_ascii_alphabetic())
        .collect();
    match cleaned.as_str() {
        "g" | "gm" | "gms" | "gram" | "grams" | "grm" => Some((qty, "g", false)),
        "kg" | "kgs" | "kilogram" | "kilograms" => Some((round1(qty * 1000.0), "g", true)),
        "ml" | "mls" | "mlt" | "millilitre" | "millilitres" | "milliliter" | "milliliters" => {
            Some((qty, "ml", false))
        }
        "cl" => Some((round1(qty * 10.0), "ml", true)),
        "dl" | "deciliter" | "deciliters" | "decilitre" | "decilitres" => {
            Some((round1(qty * 100.0), "ml", true))
        }
        "l" | "liter" | "liters" | "litre" | "litres" => Some((round1(qty * 1000.0), "ml", true)),
        "oz" | "ounce" | "ounces" | "onz" => Some((round1(qty * 28.349523125), "g", true)),
        "floz" | "fluidounce" | "fluidounces" | "foz" => {
            Some((round1(qty * 29.5735295625), "ml", true))
        }
        "lb" | "lbs" | "pound" | "pounds" => Some((round1(qty * 453.59237), "g", true)),
        "tbsp" | "tbs" | "tablespoon" | "tablespoons" => Some((round1(qty * 15.0), "g", true)),
        "tsp" | "teaspoon" | "teaspoons" => Some((round1(qty * 5.0), "g", true)),
        "cup" | "cups" => Some((round1(qty * 240.0), "ml", true)),
        _ => None,
    }
}

fn is_plant_carotenoid_food(desc_lower: &str) -> bool {
    const ANIMAL_OR_FORTIFIED: &[&str] = &[
        "milk", "cheese", "butter", "cream", "egg", "beef", "pork", "chicken", "turkey", "fish",
        "salmon", "tuna", "liver", "yogurt", "whey", "cereal", "fortified", "margarine",
    ];
    if ANIMAL_OR_FORTIFIED.iter().any(|w| desc_lower.contains(w)) {
        return false;
    }
    const PLANT_PRODUCE: &[&str] = &[
        "carrot", "spinach", "kale", "sweet potato", "pumpkin", "squash", "yam", "broccoli",
        "lettuce", "greens", "chard", "collard", "apricot", "mango", "papaya", "cantaloupe",
        "melon", "tomato", "red pepper", "bell pepper", "pea", "lentil", "bean", "corn",
        "avocado", "banana", "apple", "orange", "berry", "peach", "plum", "parsley", "cilantro",
        "basil", "beet", "cabbage", "cauliflower", "zucchini", "cucumber",
    ];
    PLANT_PRODUCE.iter().any(|w| desc_lower.contains(w))
}

pub fn normalize_usda_nutrients(fdc_food: &Value, fallback_id: &str) -> Value {
    let nutrients = fdc_food
        .get("foodNutrients")
        .and_then(|v| v.as_array())
        .cloned()
        .unwrap_or_default();

    let nutrient_id = |n: &Value| -> Option<i64> {
        val_to_f64(n.get("nutrientId"))
            .or_else(|| n.get("nutrient").and_then(|inner| val_to_f64(inner.get("id"))))
            .map(|x| x as i64)
    };

    let nutrient_amount = |n: &Value| -> Option<f64> {
        val_to_f64(n.get("value")).or_else(|| val_to_f64(n.get("amount")))
    };

    let lookup_nutrient = |target_id: i64| -> Option<f64> {
        for n in &nutrients {
            if nutrient_id(n) == Some(target_id) {
                if let Some(v) = nutrient_amount(n) {
                    return Some(v);
                }
            }
        }
        None
    };

    let find_nutrient = |ids: &[i64]| -> f64 {
        for &id in ids {
            if let Some(v) = lookup_nutrient(id) {
                return v;
            }
        }
        0.0
    };

    let raw_size = val_to_f64(fdc_food.get("servingSize")).unwrap_or(0.0);
    let raw_unit_str = val_to_str(fdc_food.get("servingSizeUnit"));
    let (size, serving_unit) = if raw_size > 0.0 {
        if let Some((conv_qty, conv_unit, _)) = convert_explicit_serving_unit(raw_size, &raw_unit_str)
        {
            (conv_qty, conv_unit.to_string())
        } else {
            let u = if raw_unit_str.trim().is_empty() {
                "g".to_string()
            } else {
                raw_unit_str.trim().to_string()
            };
            (raw_size, u)
        }
    } else {
        let u = if raw_unit_str.trim().eq_ignore_ascii_case("ml")
            || raw_unit_str.trim().eq_ignore_ascii_case("mlt")
        {
            "ml".to_string()
        } else if raw_unit_str.trim().is_empty() {
            "g".to_string()
        } else {
            raw_unit_str.trim().to_string()
        };
        (100.0, u)
    };
    let scale = size / 100.0;

    let store = {
        let s = val_to_str(fdc_food.get("brandOwner"));
        if s.is_empty() {
            "USDA FDC".to_string()
        } else {
            s
        }
    };

    let desc_lower = val_to_str(fdc_food.get("description")).to_ascii_lowercase();

    // Vitamin A (NASEM RAE µg): prefer 1106 (RAE µg); else compute from retinol (1105) +
    // provitamin-A carotenoids (β-carotene 1107 / 12 + (α-carotene 1108 + β-cryptoxanthin 1120) / 24);
    // else convert 1104 (IU) using 0.05 for plant-only produce or 0.3 for preformed retinol/mixed.
    let vita = if let Some(rae) = lookup_nutrient(1106) {
        rae.max(0.0) * scale
    } else {
        let ret = lookup_nutrient(1105);
        let bcar = lookup_nutrient(1107);
        let acar = lookup_nutrient(1108);
        let bcryp = lookup_nutrient(1120);
        if ret.is_some() || bcar.is_some() || acar.is_some() || bcryp.is_some() {
            let rae_calc = ret.unwrap_or(0.0).max(0.0)
                + bcar.unwrap_or(0.0).max(0.0) / 12.0
                + (acar.unwrap_or(0.0).max(0.0) + bcryp.unwrap_or(0.0).max(0.0)) / 24.0;
            rae_calc * scale
        } else if let Some(iu) = lookup_nutrient(1104) {
            let factor = if is_plant_carotenoid_food(&desc_lower) { 0.05 } else { 0.3 };
            iu.max(0.0) * factor * scale
        } else {
            0.0
        }
    };

    // Vitamin D: prefer 1114 (µg) directly; ONLY multiply by 0.025 when falling back to 1110 (IU).
    let vitd = if let Some(mcg) = lookup_nutrient(1114) {
        mcg.max(0.0) * scale
    } else if let Some(iu) = lookup_nutrient(1110) {
        iu.max(0.0) * 0.025 * scale
    } else {
        0.0
    };

    // Folate (NIH µg DFE): prefer 1190 (Folate, DFE); else compute 1.7 * folic_acid(1186) +
    // food_folate(1187) when non-zero; else fall back to 1177 (Folate, total).
    let folate = if let Some(dfe) = lookup_nutrient(1190) {
        dfe.max(0.0) * scale
    } else {
        let fa = lookup_nutrient(1186).unwrap_or(0.0).max(0.0);
        let ff = lookup_nutrient(1187).unwrap_or(0.0).max(0.0);
        if fa > 0.0 || ff > 0.0 {
            (1.7 * fa + ff) * scale
        } else if let Some(tot) = lookup_nutrient(1177) {
            tot.max(0.0) * scale
        } else {
            0.0
        }
    };

    let p_100 = find_nutrient(&[1003]).max(0.0);
    let c_100 = find_nutrient(&[1005]).max(0.0);
    let f_100 = find_nutrient(&[1004]).max(0.0);
    let fib_100 = find_nutrient(&[1079]).max(0.0);
    let alc_100 = find_nutrient(&[1018]).max(0.0);
    let raw_sug_100 = find_nutrient(&[2000, 1063]).max(0.0);
    let sug_100 = if raw_sug_100 > c_100 + 0.5 { c_100 } else { raw_sug_100 };
    let add_sug_cap = if sug_100 > 0.0 { sug_100 } else { c_100 };
    let raw_add_sug_100 = find_nutrient(&[1235]).max(0.0);
    let add_sug_100 = if raw_add_sug_100 > add_sug_cap + 0.5 { add_sug_cap } else { raw_add_sug_100 };
    let raw_sat_100 = find_nutrient(&[1258]).max(0.0);
    let sat_100 = if raw_sat_100 > f_100 + 0.5 { f_100 } else { raw_sat_100 };
    let na_100 = sanitize_sodium_per_100(&desc_lower, find_nutrient(&[1093]).max(0.0));
    // Energy: prefer 1008 (kcal), then 2048 (Atwater Specific), then 2047 (Atwater General), then 1062 (kJ / 4.184).
    let kcal_100_direct = find_nutrient(&[1008, 2048, 2047]).max(0.0);
    let kcal_100_kj = if kcal_100_direct <= 0.5 {
        lookup_nutrient(1062).filter(|&v| v > 0.0).map(|kj| kj / 4.184).unwrap_or(0.0)
    } else {
        0.0
    };
    let mut kcal_serving = (if kcal_100_direct > 0.5 { kcal_100_direct } else { kcal_100_kj }) * scale;
    if kcal_serving <= 0.5 && (p_100 > 0.0 || c_100 > 0.0 || f_100 > 0.0 || alc_100 > 0.0) {
        let label_cal = if raw_size > 0.0 {
            fdc_food
                .get("labelNutrients")
                .and_then(|ln| ln.get("calories"))
                .and_then(|c| val_to_f64(c.get("value")))
                .filter(|&v| v > 0.5)
        } else {
            None
        };
        if let Some(lc) = label_cal {
            kcal_serving = lc;
        } else {
            let atw_100 = 4.0 * p_100
                + 4.0 * (c_100 - fib_100).max(0.0)
                + 2.0 * fib_100
                + 9.0 * f_100
                + 7.0 * alc_100;
            if atw_100 >= 15.0 {
                kcal_serving = atw_100 * scale;
            }
        }
    }

    let item = json!({
        "name": fdc_food.get("description").cloned().unwrap_or(Value::Null),
        "calories": js_round(kcal_serving.max(0.0)) as i64,
        "protein": round1(p_100 * scale),
        "carbs": round1(c_100 * scale),
        "fats": round1(f_100 * scale),
        "fiber": round1(fib_100 * scale),
        "sugar": round1(sug_100 * scale),
        "addedSugar": round1(add_sug_100 * scale),
        "saturatedFat": round1(sat_100 * scale),
        "servingSize": size,
        "servingUnit": serving_unit,
        "store": store,
        "type": "USDA",
        "barcode": val_to_str(fdc_food.get("gtinUpc")),
        "micros": {
            "vita": vita,
            "vitc": find_nutrient(&[1162]).max(0.0) * scale,
            "vitd": vitd,
            "vite": find_nutrient(&[1109]).max(0.0) * scale,
            "vitk": find_nutrient(&[1185]).max(0.0) * scale,
            "thiamin": find_nutrient(&[1165]).max(0.0) * scale,
            "riboflavin": find_nutrient(&[1166]).max(0.0) * scale,
            "niacin": find_nutrient(&[1167]).max(0.0) * scale,
            "pantothenic": find_nutrient(&[1170]).max(0.0) * scale,
            "vitb6": find_nutrient(&[1175]).max(0.0) * scale,
            "biotin": find_nutrient(&[1176]).max(0.0) * scale,
            "folate": folate,
            "vitb12": find_nutrient(&[1178]).max(0.0) * scale,
            "calcium": find_nutrient(&[1087]).max(0.0) * scale,
            "iron": find_nutrient(&[1089]).max(0.0) * scale,
            "magnesium": find_nutrient(&[1090]).max(0.0) * scale,
            "phosphorus": find_nutrient(&[1091]).max(0.0) * scale,
            "potassium": find_nutrient(&[1092]).max(0.0) * scale,
            "sodium": na_100.max(0.0) * scale,
            "zinc": find_nutrient(&[1095]).max(0.0) * scale,
            "selenium": find_nutrient(&[1103]).max(0.0) * scale,
            "copper": find_nutrient(&[1098]).max(0.0) * scale,
            "manganese": find_nutrient(&[1101]).max(0.0) * scale,
            "iodine": find_nutrient(&[1100]).max(0.0) * scale,
            "chromium": find_nutrient(&[1096]).max(0.0) * scale,
            "molybdenum": find_nutrient(&[1102]).max(0.0) * scale
        }
    });
    normalize_nutrition_object(&item, fallback_id)
}

pub fn food_from_usda_branded(item: &Value, code: &str, fallback_id: &str) -> Value {
    let raw_size = val_to_f64(item.get("servingSize")).unwrap_or(0.0);
    let raw_unit = val_to_str(item.get("servingSizeUnit"));
    let mut modified = item.as_object().cloned().unwrap_or_default();
    if let Some((conv_qty, conv_unit, _)) = convert_explicit_serving_unit(raw_size, &raw_unit) {
        modified.insert("servingSize".to_string(), json!(conv_qty));
        modified.insert("servingSizeUnit".to_string(), json!(conv_unit));
    } else {
        let lower = raw_unit.trim().to_ascii_lowercase();
        let unit = if lower == "ml" || lower == "mlt" {
            "ml"
        } else {
            "g"
        };
        modified.insert("servingSizeUnit".to_string(), json!(unit));
    }
    let mut food = normalize_usda_nutrients(&Value::Object(modified), fallback_id);
    if let Some(obj) = food.as_object_mut() {
        let brand_raw = {
            let bn = val_to_str(item.get("brandName"));
            if !bn.is_empty() {
                bn
            } else {
                val_to_str(item.get("brandOwner"))
            }
        };
        let brand = title_case_if_shouting(&brand_raw);
        let desc = title_case_if_shouting(&val_to_str(item.get("description")));
        let name = if desc.is_empty() {
            "USDA product".to_string()
        } else {
            desc
        };
        let serving_size = val_to_f64(obj.get("servingSize")).unwrap_or(100.0);
        let serving_label = val_to_str(item.get("householdServingFullText"))
            .trim()
            .to_string();

        obj.insert("name".to_string(), json!(name));
        obj.insert("brand".to_string(), json!(brand.clone()));
        obj.insert(
            "store".to_string(),
            json!(if brand.is_empty() {
                "USDA".to_string()
            } else {
                brand
            }),
        );
        obj.insert("type".to_string(), json!("USDA Branded"));
        obj.insert("barcode".to_string(), json!(code));
        obj.insert("servingQuantity".to_string(), json!(serving_size));
        obj.insert("servingLabel".to_string(), json!(serving_label));
    }
    food
}

const OFF_MICRO_KEYS: &[(&str, &str)] = &[
    ("vita", "vitamin-a"),
    ("vitd", "vitamin-d"),
    ("vite", "vitamin-e"),
    ("vitk", "vitamin-k"),
    ("vitc", "vitamin-c"),
    ("thiamin", "vitamin-b1"),
    ("riboflavin", "vitamin-b2"),
    ("niacin", "vitamin-pp"),
    ("pantothenic", "pantothenic-acid"),
    ("vitb6", "vitamin-b6"),
    ("biotin", "biotin"),
    ("folate", "vitamin-b9"),
    ("vitb12", "vitamin-b12"),
    ("calcium", "calcium"),
    ("iron", "iron"),
    ("magnesium", "magnesium"),
    ("phosphorus", "phosphorus"),
    ("potassium", "potassium"),
    ("sodium", "sodium"),
    ("zinc", "zinc"),
    ("copper", "copper"),
    ("manganese", "manganese"),
    ("selenium", "selenium"),
    ("iodine", "iodine"),
    ("chromium", "chromium"),
    ("molybdenum", "molybdenum"),
];

pub fn off_number(nutriments: &Value, key: &str) -> Option<f64> {
    let v = nutriments.get(key)?;
    if v.is_null() {
        return None;
    }
    match v {
        Value::Number(n) => n.as_f64().filter(|x| x.is_finite()),
        Value::String(s) => {
            let t = s.trim();
            if t.is_empty() {
                None
            } else if let Ok(n) = t.parse::<f64>() {
                n.is_finite().then_some(n)
            } else if t.contains(',') && !t.contains('.') && t.matches(',').count() == 1 {
                t.replace(',', ".").parse::<f64>().ok().filter(|x| x.is_finite())
            } else {
                None
            }
        }
        _ => None,
    }
}

fn convert_off_micro_unit(raw: f64, off_unit: &str, target_is_mcg: bool, m_id: &str) -> f64 {
    let raw = raw.max(0.0);
    let u = off_unit.trim().to_lowercase();
    if u.contains('%') || u.contains("dv") {
        // Never multiply raw % DV by 1e6/1e3!
        return 0.0;
    }
    let is_mcg_src = matches!(
        u.as_str(),
        "µg" | "\u{03bc}g" | "mcg" | "ug" | "µg dfe" | "mcg dfe" | "µg rae" | "mcg rae" | "ug rae" | "µg re" | "mcg re"
    );
    let is_mg_src = matches!(u.as_str(), "mg" | "mg ne" | "mg ate");
    if is_mcg_src {
        if target_is_mcg {
            raw
        } else {
            raw * 1e-3
        }
    } else if is_mg_src {
        if target_is_mcg {
            raw * 1e3
        } else {
            raw
        }
    } else if u == "iu" {
        match m_id {
            "vitd" => raw * 0.025,
            "vita" => raw * 0.3,
            "vite" => raw * 0.67,
            _ => raw,
        }
    } else {
        // Default Open Food Facts `_100g` unit is grams ("g" or unspecified).
        if target_is_mcg {
            raw * 1e6
        } else {
            raw * 1e3
        }
    }
}

fn resolve_off_micro_entry(
    nutriments: &Value,
    key: &str,
    serving_qty: f64,
    mult: f64,
    scale_100g: f64,
) -> Option<(f64, String)> {
    let raw_100 = off_number(nutriments, &format!("{}_100g", key));
    let raw_srv = off_number(nutriments, &format!("{}_serving", key));
    let raw_val = off_number(nutriments, &format!("{}_value", key));
    let raw_unit = val_to_str(nutriments.get(&format!("{}_unit", key)));

    let (val_per_100, base_for_ratio) = if let Some(v100) = raw_100 {
        let base = v100.max(0.0);
        (base * scale_100g, base)
    } else if serving_qty > 0.0 {
        let vs = raw_srv?.max(0.0);
        (vs * 100.0 / serving_qty, vs)
    } else {
        return None;
    };

    // Real Open Food Facts v2 API stores `*_100g` and `*_serving` normalized to GRAMS even when
    // `*_unit` is `"mg"` / `"µg"` / `"%"` (which describes `*_value`). Disambiguate against
    // `*_value` so both real OFF gram-normalized payloads and unit-labeled payloads convert accurately.
    let u = raw_unit.trim().to_lowercase();
    let is_mcg_u = matches!(
        u.as_str(),
        "µg" | "\u{03bc}g" | "mcg" | "ug" | "µg dfe" | "mcg dfe" | "µg rae" | "mcg rae" | "ug rae" | "µg re" | "mcg re"
    );
    let is_mg_u = matches!(u.as_str(), "mg" | "mg ne" | "mg ate");

    let mut effective_unit = raw_unit;
    if let Some(rv) = raw_val.filter(|&v| v > 0.0) {
        let ratio_100 = if base_for_ratio > 0.0 { rv / base_for_ratio } else { 0.0 };
        let ratio_srv = raw_srv
            .filter(|&v| v > 0.0)
            .map(|vs| rv / vs)
            .unwrap_or(0.0);
        if is_mg_u
            && ((500.0..=2000.0).contains(&ratio_100) || (500.0..=2000.0).contains(&ratio_srv))
        {
            effective_unit = "g".to_string();
        } else if is_mcg_u
            && ((5e5..=2e6).contains(&ratio_100) || (5e5..=2e6).contains(&ratio_srv))
        {
            effective_unit = "g".to_string();
        } else if (u.contains('%') || u.contains("dv"))
            && ((base_for_ratio > 0.0 && base_for_ratio / rv < 0.01)
                || raw_srv.map(|vs| vs > 0.0 && vs / rv < 0.01).unwrap_or(false))
        {
            // OFF backend already converted % DV into grams in `*_100g`.
            effective_unit = "g".to_string();
        }
    } else if is_mcg_u && base_for_ratio > 0.0 && base_for_ratio < 1e-4 {
        // Real OFF `*_100g` in grams (e.g. 2.5e-6 g = 2.5 µg) with `*_value` omitted.
        effective_unit = "g".to_string();
    }

    Some((val_per_100 * mult, effective_unit))
}

pub fn off_micros_per_100_with_serving(nutriments: &Value, serving_qty: f64, scale_100g: f64) -> Value {
    let mut micros = Map::new();
    for &(m_id, unit) in MICRO_SPECS {
        let target_is_mcg = unit.starts_with("mcg");
        let off_key = OFF_MICRO_KEYS
            .iter()
            .find(|&&(id, _)| id == m_id)
            .map(|&(_, k)| k);

        let mut resolved =
            off_key.and_then(|k| resolve_off_micro_entry(nutriments, k, serving_qty, 1.0, scale_100g));

        if resolved.is_none() && m_id == "niacin" {
            resolved = resolve_off_micro_entry(nutriments, "vitamin-b3", serving_qty, 1.0, scale_100g);
        }

        if resolved.is_none() && m_id == "folate" {
            resolved = resolve_off_micro_entry(nutriments, "folates", serving_qty, 1.0, scale_100g)
                .or_else(|| resolve_off_micro_entry(nutriments, "folic-acid", serving_qty, 1.7, scale_100g));
        }

        if resolved.is_none() && m_id == "sodium" {
            resolved = resolve_off_micro_entry(nutriments, "salt", serving_qty, 0.4, scale_100g);
        }

        if let Some((raw_val, src_unit)) = resolved {
            let scaled = convert_off_micro_unit(raw_val, &src_unit, target_is_mcg, m_id);
            let converted = js_round(scaled * 1000.0) / 1000.0;
            micros.insert(m_id.to_string(), json!(converted.max(0.0)));
        } else {
            micros.insert(m_id.to_string(), json!(0));
        }
    }
    Value::Object(micros)
}

pub fn off_micros_per_100(nutriments: &Value) -> Value {
    off_micros_per_100_with_serving(nutriments, 0.0, 1.0)
}

fn parse_metric_weight_in_slice(slice: &str) -> Option<(f64, &'static str)> {
    let bytes = slice.as_bytes();
    let len = bytes.len();
    let mut i = 0;
    while i < len {
        if bytes[i].is_ascii_digit() {
            // Skip digits glued to letters before them (e.g., "B12g")
            if i > 0 && bytes[i - 1].is_ascii_alphabetic() {
                while i < len && (bytes[i].is_ascii_digit() || bytes[i] == b'.' || bytes[i] == b',') {
                    i += 1;
                }
                continue;
            }
            let start = i;
            let mut saw_dec = false;
            while i < len {
                if bytes[i].is_ascii_digit() {
                    i += 1;
                } else if (bytes[i] == b'.' || bytes[i] == b',')
                    && !saw_dec
                    && i + 1 < len
                    && bytes[i + 1].is_ascii_digit()
                {
                    saw_dec = true;
                    i += 1;
                } else {
                    break;
                }
            }
            let num_slice = &slice[start..i];
            let mut u_start = i;
            while u_start < len && bytes[u_start].is_ascii_whitespace() {
                u_start += 1;
            }
            let mut u_end = u_start;
            while u_end < len && bytes[u_end].is_ascii_alphabetic() {
                u_end += 1;
            }
            if u_end > u_start {
                let unit_word = slice[u_start..u_end].to_ascii_lowercase();
                let mut conv: Option<(f64, &'static str, bool)> = match unit_word.as_str() {
                    "g" | "gm" | "gms" | "gram" | "grams" => Some((1.0, "g", false)),
                    "kg" | "kgs" | "kilogram" | "kilograms" => Some((1000.0, "g", true)),
                    "ml" | "mls" | "millilitre" | "millilitres" | "milliliter" | "milliliters" => {
                        Some((1.0, "ml", false))
                    }
                    "cl" => Some((10.0, "ml", true)),
                    "dl" | "deciliter" | "deciliters" | "decilitre" | "decilitres" => {
                        Some((100.0, "ml", true))
                    }
                    "l" | "liter" | "liters" | "litre" | "litres" => Some((1000.0, "ml", true)),
                    "oz" | "ounce" | "ounces" => Some((28.349523125, "g", true)),
                    "floz" => Some((29.5735295625, "ml", true)),
                    _ => None,
                };
                if conv.is_none() && (unit_word == "fl" || unit_word == "fluid") {
                    let mut p = u_end;
                    if p < len && bytes[p] == b'.' {
                        p += 1;
                    }
                    while p < len && bytes[p].is_ascii_whitespace() {
                        p += 1;
                    }
                    let w2_start = p;
                    while p < len && bytes[p].is_ascii_alphabetic() {
                        p += 1;
                    }
                    if p > w2_start {
                        let w2 = slice[w2_start..p].to_ascii_lowercase();
                        if matches!(w2.as_str(), "oz" | "ounce" | "ounces") {
                            conv = Some((29.5735295625, "ml", true));
                        }
                    }
                }
                if let Some((mult, u, should_round)) = conv {
                    let parsed = if num_slice.contains(',') {
                        num_slice.replace(',', ".").parse::<f64>()
                    } else {
                        num_slice.parse::<f64>()
                    };
                    if let Ok(raw_val) = parsed {
                        let val = if should_round {
                            round1(raw_val * mult)
                        } else {
                            raw_val * mult
                        };
                        if val.is_finite() && (1.0..=1000.0).contains(&val) {
                            return Some((val, u));
                        }
                    }
                }
            }
        } else {
            i += 1;
        }
    }
    None
}

fn parse_metric_weight_from_text(text: &str) -> Option<(f64, &'static str)> {
    let trimmed = text.trim();
    if trimmed.is_empty() {
        return None;
    }
    if let (Some(open), Some(close)) = (trimmed.find('('), trimmed.rfind(')')) {
        if close > open + 1 {
            if let Some(found) = parse_metric_weight_in_slice(&trimmed[open + 1..close]) {
                return Some(found);
            }
        }
    }
    parse_metric_weight_in_slice(trimmed)
}

fn has_latin_letters(s: &str) -> bool {
    s.bytes().filter(|b| b.is_ascii_alphabetic()).count() >= 2
}

fn is_indian_off_product(p: &Value, code: &str) -> bool {
    if is_indian_barcode(code) {
        return true;
    }
    if let Some(tags) = p.get("countries_tags").and_then(|v| v.as_array()) {
        if tags.iter().any(|t| {
            let s = t.as_str().unwrap_or("").trim().to_ascii_lowercase();
            s == "en:india" || s == "in:india" || s == "india" || s.ends_with(":india")
        }) {
            return true;
        }
    }
    let countries = val_to_str(p.get("countries")).to_ascii_lowercase();
    countries
        .split(|c: char| !c.is_ascii_alphabetic())
        .any(|w| w == "india")
}

fn region_from_country_slug(slug: &str) -> Option<&'static str> {
    match slug {
        "india" => Some("Indian"),
        "japan" | "south-korea" | "korea" | "china" | "taiwan" | "hong-kong" => Some("East Asian"),
        "thailand" | "indonesia" | "malaysia" | "singapore" | "vietnam" | "philippines" => {
            Some("Southeast Asian")
        }
        "pakistan" | "bangladesh" | "sri-lanka" | "nepal" => Some("South Asian"),
        "saudi-arabia"
        | "united-arab-emirates"
        | "uae"
        | "turkey"
        | "egypt"
        | "lebanon"
        | "israel"
        | "jordan"
        | "qatar"
        | "kuwait"
        | "bahrain"
        | "oman" => Some("Middle Eastern"),
        "south-africa" | "nigeria" | "kenya" | "morocco" | "ghana" | "ethiopia" | "tunisia"
        | "algeria" => Some("African"),
        "mexico"
        | "brazil"
        | "colombia"
        | "argentina"
        | "chile"
        | "peru"
        | "jamaica"
        | "venezuela"
        | "ecuador"
        | "dominican-republic"
        | "costa-rica" => Some("Latin American & Caribbean"),
        "united-states" | "usa" | "canada" | "australia" | "new-zealand" => {
            Some("North American & Oceanian")
        }
        "france" | "united-kingdom" | "uk" | "germany" | "italy" | "spain" | "netherlands"
        | "belgium" | "switzerland" | "sweden" | "austria" | "ireland" | "poland" | "portugal"
        | "greece" | "denmark" | "norway" | "finland" | "czech-republic" | "hungary" => {
            Some("European")
        }
        _ => None,
    }
}

fn detect_off_product_region(p: &Value, code: &str) -> &'static str {
    if is_indian_off_product(p, code) {
        return "Indian";
    }
    let from_gs1 = classify_barcode_region(code);
    if !from_gs1.is_empty() {
        return from_gs1;
    }
    if let Some(tags) = p.get("countries_tags").and_then(|v| v.as_array()) {
        for t in tags {
            let raw = t.as_str().unwrap_or("").trim().to_ascii_lowercase();
            let slug = raw.rsplit(':').next().unwrap_or(raw.as_str());
            if let Some(reg) = region_from_country_slug(slug) {
                return reg;
            }
        }
    }
    let countries = val_to_str(p.get("countries")).to_ascii_lowercase();
    for part in countries.split(',') {
        let slug = part.trim().replace(' ', "-");
        if let Some(reg) = region_from_country_slug(&slug) {
            return reg;
        }
    }
    ""
}

fn parse_household_serving_in_text(text: &str, is_liquid_hint: bool) -> Option<(f64, f64, &'static str)> {
    let bytes = text.as_bytes();
    let len = bytes.len();
    let mut i = 0;
    while i < len {
        if bytes[i].is_ascii_digit() {
            if i > 0 && bytes[i - 1].is_ascii_alphabetic() {
                while i < len && (bytes[i].is_ascii_digit() || bytes[i] == b'.' || bytes[i] == b',') {
                    i += 1;
                }
                continue;
            }
            let start = i;
            let mut saw_dec = false;
            while i < len {
                if bytes[i].is_ascii_digit() {
                    i += 1;
                } else if (bytes[i] == b'.' || bytes[i] == b',')
                    && !saw_dec
                    && i + 1 < len
                    && bytes[i + 1].is_ascii_digit()
                {
                    saw_dec = true;
                    i += 1;
                } else {
                    break;
                }
            }
            let num_slice = &text[start..i];
            let mut count = if num_slice.contains(',') {
                num_slice.replace(',', ".").parse::<f64>().ok()
            } else {
                num_slice.parse::<f64>().ok()
            };
            // Support simple fractions like "1/2 cup" or "1/4 tsp"
            if i < len && bytes[i] == b'/' && !saw_dec {
                let d_start = i + 1;
                let mut d_end = d_start;
                while d_end < len && bytes[d_end].is_ascii_digit() {
                    d_end += 1;
                }
                if d_end > d_start {
                    if let (Some(n_val), Ok(d_val)) = (count, text[d_start..d_end].parse::<f64>()) {
                        if d_val > 0.0 {
                            count = Some(n_val / d_val);
                            i = d_end;
                        }
                    }
                }
            }
            let mut u_start = i;
            while u_start < len && bytes[u_start].is_ascii_whitespace() {
                u_start += 1;
            }
            let mut u_end = u_start;
            while u_end < len && bytes[u_end].is_ascii_alphabetic() {
                u_end += 1;
            }
            if u_end > u_start {
                if let Some(c_val) = count.filter(|x| x.is_finite() && *x > 0.0) {
                    let word = text[u_start..u_end].to_ascii_lowercase();
                    let mapped: Option<(f64, &'static str)> = match word.as_str() {
                        "tsp" | "tsps" | "teaspoon" | "teaspoons" => Some((round1(c_val * 5.0), "g")),
                        "tbsp" | "tbsps" | "tbs" | "tablespoon" | "tablespoons" => {
                            Some((round1(c_val * 15.0), "g"))
                        }
                        "cup" | "cups" => {
                            if is_liquid_hint {
                                Some((round1(c_val * 240.0), "ml"))
                            } else {
                                Some((round1(c_val * 150.0), "g"))
                            }
                        }
                        _ => None,
                    };
                    if let Some((metric_val, unit)) = mapped {
                        if (1.0..=1000.0).contains(&metric_val) {
                            return Some((c_val, metric_val, unit));
                        }
                    }
                }
            }
        } else {
            i += 1;
        }
    }
    None
}

fn has_ascii_phrase(haystack_lower: &str, phrases: &[&str]) -> bool {
    let hb = haystack_lower.as_bytes();
    for &p in phrases {
        let pb = p.as_bytes();
        if pb.is_empty() || pb.len() > hb.len() {
            continue;
        }
        let mut start = 0;
        while let Some(pos) = haystack_lower[start..].find(p) {
            let abs = start + pos;
            let before_ok = abs == 0 || !hb[abs - 1].is_ascii_alphanumeric();
            let after_idx = abs + pb.len();
            let after_ok = after_idx == hb.len() || !hb[after_idx].is_ascii_alphanumeric();
            if before_ok && after_ok {
                return true;
            }
            start = abs + 1;
            if start >= hb.len() {
                break;
            }
        }
    }
    false
}

fn is_bogus_spoon_serving_label(label: &str, serving_qty: f64) -> bool {
    let lower = label.trim().to_ascii_lowercase();
    if lower.is_empty() {
        return false;
    }
    let has_tsp = has_ascii_phrase(&lower, &["tsp", "teaspoon", "teaspoons"]);
    let has_tbsp = has_ascii_phrase(&lower, &["tbsp", "tablespoon", "tablespoons"]);
    if !has_tsp && !has_tbsp {
        return false;
    }
    let parsed_hh = parse_household_serving_in_text(&lower, false);
    let count = parsed_hh.map(|(c, _, _)| c).unwrap_or(1.0);
    if has_tsp && count <= 2.5 && serving_qty > 20.0 {
        return true;
    }
    if has_tbsp && count <= 2.5 && serving_qty > 50.0 {
        return true;
    }
    false
}

fn is_alcohol_product_name(lower: &str) -> bool {
    if has_ascii_phrase(
        lower,
        &[
            "ginger ale", "ginger beer", "root beer", "non-alcoholic", "non alcoholic",
            "alcohol-free", "alcohol free", "0.0%", "mocktail", "cream soda", "birch beer",
            "peanut butter", "almond butter",
        ],
    ) {
        return false;
    }
    has_ascii_phrase(
        lower,
        &[
            "beer", "wine", "vodka", "whiskey", "whisky", "gin", "rum", "tequila", "brandy",
            "liqueur", "cider", "alcohol", "sake", "soju", "champagne", "prosecco", "ale", "lager",
            "stout", "ipa", "cocktail", "bourbon", "scotch", "cognac", "vermouth", "mezcal",
            "spritz", "seltzer", "aperitif", "biere", "bière", "vin", "cidre", "birra", "cerveza",
            "bier", "wein", "extract", "essence", "bitters", "vinegar", "kombucha", "blonde",
            "baileys", "mirin", "sangria", "weissbier", "corona", "heineken", "budweiser",
            "guinness",
        ],
    )
}

fn is_polyol_or_sweetener_name(lower: &str) -> bool {
    if has_ascii_phrase(
        lower,
        &[
            "sugar free", "sugar-free", "sans sucre", "zuckerfrei", "sin azucar", "sin azúcar",
            "erythritol", "xylitol", "sorbitol", "maltitol", "stevia", "monk fruit", "allulose",
            "tagatosa", "tagatose", "sweetener", "chewing gum", "gum", "mint", "mints", "pastille",
            "lozenge", "keto", "low carb", "zero sugar", "no sugar", "konjac", "shirataki",
            "fiber one", "fibre one", "all-bran", "all bran", "david protein", "epg", "pure via",
            "alusweet", "canderel",
        ],
    ) {
        return true;
    }
    has_ascii_phrase(lower, &["no added sugar"])
        && !has_ascii_phrase(
            lower,
            &[
                "peanut butter", "almond butter", "cashew butter", "nut butter", "juice", "milk",
                "oats", "oatmeal",
            ],
        )
}

fn is_salt_or_seasoning_name(lower: &str) -> bool {
    has_ascii_phrase(
        lower,
        &[
            "salt", "sel", "sal", "salz", "soy sauce", "sojasaus", "shoyu", "tamari", "kikkoman",
            "teriyaki", "fish sauce", "nuoc mam", "miso", "gochujang", "bouillon", "broth",
            "stock", "cube", "cubes", "knorr", "maggi", "bovril", "marmite", "vegemite", "vegeta",
            "herbamare", "masala", "seasoning", "spice", "rub", "taco mix", "curry paste",
            "pickle", "pickles", "achaar", "achar", "baking soda", "baking powder", "bicarbonate",
            "levure", "natron", "anchovy", "anchovies", "amino", "aminos", "electrolyte",
            "sweetener", "edulcorant", "tajin", "peri peri", "hot sauce", "tabasco", "sriracha",
            "mustard", "kicap", "olives", "caper", "capers", "jerky", "salami", "prosciutto",
            "bacon",
        ],
    )
}

fn is_low_sodium_drink_or_sweet_name(lower: &str) -> bool {
    has_ascii_phrase(
        lower,
        &[
            "water", "spring", "tea", "juice", "jugo", "nectar", "lemonade", "soda", "cola",
            "sprite", "mountain dew", "schweppes", "energy", "hydration", "milk", "leche",
            "almond", "oat drink", "soy", "yogurt", "yoghurt", "kefir", "jam", "mermelada",
            "ghee", "oats", "rolled oats", "avena", "granola", "muesli", "fruit", "mango",
            "puffs", "olive oil", "coconut oil", "sunflower oil", "canola oil", "avocado oil",
        ],
    )
}

fn sanitize_sodium_per_100(name_lower: &str, raw_mg: f64) -> f64 {
    if !raw_mg.is_finite() || raw_mg <= 0.0 {
        return 0.0;
    }
    let is_salt = is_salt_or_seasoning_name(name_lower);
    let fixed = if raw_mg > 39_340.0 {
        if is_salt && raw_mg <= 45_000.0 {
            39_340.0
        } else if raw_mg >= 100_000.0 || is_low_sodium_drink_or_sweet_name(name_lower) {
            raw_mg / 1000.0
        } else {
            raw_mg / 100.0
        }
    } else if raw_mg > 5_000.0 && !is_salt {
        if is_low_sodium_drink_or_sweet_name(name_lower) {
            raw_mg / 1000.0
        } else if raw_mg >= 10_000.0 {
            raw_mg / 100.0
        } else {
            raw_mg / 10.0
        }
    } else {
        raw_mg
    };
    js_round(fixed * 1000.0) / 1000.0
}

fn is_nut_butter_oil_or_sweet_name(lower: &str) -> bool {
    has_ascii_phrase(
        lower,
        &[
            "peanut butter", "almond butter", "cashew butter", "nut butter", "hazelnut spread",
            "nutella", "tahini", "olive oil", "coconut oil", "sunflower oil", "canola oil",
            "vegetable oil", "avocado oil", "ghee", "butter", "chocolate", "cookie", "cookies",
            "biscuit", "biscuits", "chips", "crisps", "candy", "gummy", "gummies", "ice cream",
            "mayonnaise", "mayo",
        ],
    )
}

fn high_density_dry_band(lower: &str) -> Option<(f64, f64)> {
    if has_ascii_phrase(
        lower,
        &[
            "milk", "almondmilk", "oatmilk", "soymilk", "drink", "beverage", "water", "soda",
            "juice", "smoothie", "shake", "yogurt", "yoghurt", "ice cream", "gelato", "soup",
            "broth", "stew", "curry", "sauce", "salsa", "dip", "dressing", "ketchup", "cooked",
            "boiled", "steamed", "prepared", "bowl", "meal", "frozen", "canned", "spray", "tea",
            "coffee", "bread", "bun", "roll", "bagel", "tortilla", "wrap", "cake", "pie", "pizza",
            "sandwich", "burger", "light", "lite", "low fat", "fat free", "zero", "diet",
            "david protein",
        ],
    ) {
        return None;
    }
    if has_ascii_phrase(
        lower,
        &[
            "olive oil", "coconut oil", "avocado oil", "sunflower oil", "canola oil",
            "rapeseed oil", "vegetable oil", "sesame oil", "mustard oil", "peanut oil", "ghee",
            "clarified butter",
        ],
    ) {
        return Some((700.0, 920.0));
    }
    if has_ascii_phrase(
        lower,
        &[
            "peanut butter", "almond butter", "cashew butter", "nut butter", "nutella",
            "hazelnut spread", "tahini", "mayonnaise", "mayo", "almonds", "walnuts", "pecans",
            "cashews", "pistachios", "peanuts", "hazelnuts", "macadamia", "mixed nuts",
            "sunflower seeds", "pumpkin seeds", "chia seeds",
        ],
    ) {
        return Some((460.0, 760.0));
    }
    if has_ascii_phrase(
        lower,
        &[
            "protein bar", "energy bar", "granola bar", "potato chips", "tortilla chips",
            "doritos", "pringles", "dark chocolate", "milk chocolate", "chocolate bar",
            "rolled oats", "instant oats", "oatmeal", "granola", "whey protein", "whey isolate",
            "protein powder", "crackers", "biscuit", "biscuits", "cookie", "cookies",
            "spaghetti", "penne", "macaroni", "fusilli", "rigatoni", "manuka honey",
        ],
    ) {
        return Some((300.0, 640.0));
    }
    None
}

fn is_label_rounded_val(v: f64) -> bool {
    ((v * 2.0) - (v * 2.0).round()).abs() < 0.02
}

pub fn food_from_open_food_facts_product(product: &Value, scanned_code: &str) -> Value {
    let empty_obj = json!({});
    let p = if product.is_object() {
        product
    } else {
        &empty_obj
    };
    let n = p.get("nutriments").unwrap_or(&empty_obj);

    let p_main = val_to_str(p.get("product_name")).trim().to_string();
    let p_en = val_to_str(p.get("product_name_en")).trim().to_string();
    let name = if !p_main.is_empty()
        && !has_latin_letters(&p_main)
        && !p_en.is_empty()
        && has_latin_letters(&p_en)
    {
        let en_clean = title_case_if_shouting(&p_en);
        if en_clean.contains(&p_main) {
            en_clean
        } else {
            format!("{} ({})", en_clean, p_main)
        }
    } else {
        let raw_name = [
            p_main,
            p_en,
            val_to_str(p.get("product_name_fr")),
            val_to_str(p.get("product_name_de")),
            val_to_str(p.get("product_name_es")),
            val_to_str(p.get("product_name_pt")),
            val_to_str(p.get("product_name_it")),
            val_to_str(p.get("product_name_nl")),
            val_to_str(p.get("product_name_pl")),
            val_to_str(p.get("product_name_hi")),
            val_to_str(p.get("product_name_ja")),
            val_to_str(p.get("product_name_ko")),
            val_to_str(p.get("product_name_zh")),
            val_to_str(p.get("product_name_th")),
            val_to_str(p.get("product_name_ar")),
            val_to_str(p.get("abbreviated_product_name")),
            val_to_str(p.get("generic_name_en")),
            val_to_str(p.get("generic_name")),
        ]
        .into_iter()
        .find(|s| !s.trim().is_empty())
        .unwrap_or_default();
        title_case_if_shouting(raw_name.trim())
    };

    let brands = val_to_str(p.get("brands"));
    let brand_first = brands.split(',').next().unwrap_or("").trim();
    let brand = title_case_if_shouting(brand_first);

    let name_lower = name.to_ascii_lowercase();
    let serving_size_raw = val_to_str(p.get("serving_size")).trim().to_string();
    let quantity_raw = val_to_str(p.get("quantity")).trim().to_string();
    let explicit_serving_qty = val_to_f64(p.get("serving_quantity")).filter(|&x| x > 0.0);
    let explicit_unit = val_to_str(p.get("serving_quantity_unit"));
    let product_qty_unit_is_ml = val_to_str(p.get("product_quantity_unit"))
        .trim()
        .eq_ignore_ascii_case("ml");
    let is_liquid_hint = product_qty_unit_is_ml
        || has_ascii_phrase(
            &name_lower,
            &[
                "milk", "almondmilk", "oatmilk", "soymilk", "juice", "water", "soda", "cola",
                "drink", "beverage", "tea", "coffee", "broth", "lassi", "shake", "smoothie",
                "kefir", "beer", "wine", "cider", "oil",
            ],
        );

    let parsed_serving = parse_metric_weight_from_text(&serving_size_raw);
    let parsed_household = if parsed_serving.is_none() {
        parse_household_serving_in_text(&serving_size_raw, is_liquid_hint)
    } else {
        None
    };
    let parsed_pack = parse_metric_weight_from_text(&quantity_raw).filter(|&(q, u)| {
        if u == "ml" {
            (10.0..=500.0).contains(&q)
        } else {
            (10.0..=250.0).contains(&q)
        }
    });

    let explicit_converted = explicit_serving_qty
        .and_then(|q| convert_explicit_serving_unit(q, &explicit_unit));

    let (serving_qty, unit): (f64, &'static str) = if let Some((cq, cu, is_non_metric)) =
        explicit_converted
    {
        if is_non_metric {
            // Non-metric explicit unit (tsp/tbsp/oz/fl oz/cup/lb): prefer parenthesized metric in serving_size if present (e.g. "2 tbsp (32 g)")
            if let Some((pq, pu)) = parsed_serving {
                (pq, pu)
            } else {
                (cq, cu)
            }
        } else if cq <= 4.0 && parsed_serving.map(|(pq, _)| pq >= 5.0).unwrap_or(false) {
            // Fix OFF bug where serving_quantity holds spoon count (e.g. 2) while serving_size is "2 tbsp (32 g)"
            parsed_serving.unwrap()
        } else if cq <= 4.0 {
            if let Some((hh_count, hh_qty, hh_u)) = parsed_household {
                if (cq - hh_count).abs() < 0.05 {
                    (hh_qty, hh_u)
                } else {
                    (cq, cu)
                }
            } else {
                (cq, cu)
            }
        } else {
            (cq, cu)
        }
    } else if let Some(eq) = explicit_serving_qty {
        if let Some((pq, pu)) = parsed_serving {
            if eq <= 4.0 && pq >= 5.0 {
                (pq, pu)
            } else {
                (eq, pu)
            }
        } else if let Some((hh_count, hh_qty, hh_u)) = parsed_household {
            if eq <= 4.0 && (eq - hh_count).abs() < 0.05 {
                // e.g. serving_size: "1 tsp", serving_quantity: 1, serving_quantity_unit: ""
                (hh_qty, hh_u)
            } else {
                let u = if serving_size_raw.is_empty() && product_qty_unit_is_ml {
                    "ml"
                } else {
                    "g"
                };
                (eq, u)
            }
        } else {
            let u = if serving_size_raw.is_empty() && parsed_pack.map(|(_, u)| u) == Some("ml") {
                "ml"
            } else if serving_size_raw.is_empty() && product_qty_unit_is_ml {
                "ml"
            } else {
                "g"
            };
            (eq, u)
        }
    } else if let Some((pq, pu)) = parsed_serving {
        (pq, pu)
    } else if let Some((_, hh_qty, hh_u)) = parsed_household {
        (hh_qty, hh_u)
    } else if let Some((pkq, pku)) = parsed_pack {
        (pkq, pku)
    } else {
        let u = if serving_size_raw.is_empty() && product_qty_unit_is_ml {
            "ml"
        } else {
            "g"
        };
        (0.0, u)
    };

    let raw_serving_label = if !serving_size_raw.is_empty() {
        serving_size_raw
    } else if explicit_serving_qty.is_none() && parsed_pack.is_some() {
        quantity_raw
    } else {
        String::new()
    };
    let serving_label = if is_bogus_spoon_serving_label(&raw_serving_label, serving_qty) {
        if serving_qty > 0.0 && (serving_qty - 100.0).abs() > 0.05 {
            format!("1 serving ({} {})", format_amount(serving_qty), unit)
        } else {
            String::new()
        }
    } else {
        raw_serving_label
    };

    let per_100 = |key: &str| -> Option<f64> {
        if let Some(v) = off_number(n, &format!("{}_100g", key)) {
            return Some(v);
        }
        if serving_qty > 0.0 {
            if let Some(sv) = off_number(n, &format!("{}_serving", key)) {
                return Some(sv * 100.0 / serving_qty);
            }
        }
        None
    };

    let raw_protein = per_100("proteins");
    let raw_carbs = per_100("carbohydrates");
    let raw_fats = per_100("fat");
    let raw_fiber = per_100("fiber");
    let raw_sugar = per_100("sugars");
    let raw_added_sugar = per_100("added-sugars");
    let raw_sat_fat = per_100("saturated-fat");
    let raw_alcohol = per_100("alcohol");

    let energy_unit_is_kcal = val_to_str(n.get("energy_unit"))
        .trim()
        .eq_ignore_ascii_case("kcal");
    let energy_to_kcal = |val: f64| -> f64 {
        if energy_unit_is_kcal { val } else { val / 4.184 }
    };

    let kcal_100_direct = off_number(n, "energy-kcal_100g").filter(|&v| v >= 0.0);
    let kcal_srv_direct = off_number(n, "energy-kcal_serving").filter(|&v| v >= 0.0);
    let kj_100_kcal = off_number(n, "energy-kj_100g")
        .filter(|&v| v > 0.0)
        .map(|kj| kj / 4.184);
    let energy_100_kcal = off_number(n, "energy_100g")
        .filter(|&v| v >= 0.0)
        .map(energy_to_kcal);

    let mut kcal = kcal_100_direct
        .filter(|&v| v > 0.0)
        .or(kj_100_kcal)
        .or(kcal_100_direct)
        .or(energy_100_kcal);
    if kcal.is_none() && serving_qty > 0.0 {
        let kj_srv_kcal = off_number(n, "energy-kj_serving")
            .filter(|&v| v > 0.0)
            .map(|kj| kj / 4.184);
        let energy_srv_kcal = off_number(n, "energy_serving")
            .filter(|&v| v >= 0.0)
            .map(energy_to_kcal);
        kcal = kcal_srv_direct
            .filter(|&v| v > 0.0)
            .or(kj_srv_kcal)
            .or(kcal_srv_direct)
            .or(energy_srv_kcal)
            .map(|k| k * 100.0 / serving_qty);
    }

    let mut p_val = raw_protein.unwrap_or(0.0).max(0.0);
    let mut c_val = raw_carbs.unwrap_or(0.0).max(0.0);
    let mut f_val = raw_fats.unwrap_or(0.0).max(0.0);
    let mut fib_val = raw_fiber.unwrap_or(0.0).max(0.0);
    let mut sug_val = raw_sugar.unwrap_or(0.0).max(0.0);
    let mut add_sug_val = raw_added_sugar.unwrap_or(0.0).max(0.0);
    let mut sat_val = raw_sat_fat.unwrap_or(0.0).max(0.0);
    let alc_val = raw_alcohol.unwrap_or(0.0).max(0.0);
    // In OFF, alcohol_100g is % vol (mL ethanol / 100 mL); ethanol density = 0.789 g/mL @ 7 kcal/g.
    let alc_kcal = alc_val * 0.789 * 7.0;
    let mut micro_scale = 1.0_f64;

    // Missing energy -> compute Atwater directly from macros (preserving Pintola 4P+4C+9F contract)
    let had_explicit_kcal = kcal.is_some();
    if kcal.is_none() && (p_val > 0.0 || c_val > 0.0 || f_val > 0.0 || alc_val > 0.0) {
        kcal = Some(4.0 * p_val + 4.0 * c_val + 9.0 * f_val + alc_kcal);
    }

    // Runtime nutrition-integrity guards (prevent crowdsourced OFF garbage from reaching the diary)
    if let Some(mut k) = kcal {
        let is_alc = is_alcohol_product_name(&name_lower) || alc_val > 0.0;
        let is_poly = is_polyol_or_sweetener_name(&name_lower);
        let max_mass_soft = if unit == "ml" { 145.0 } else { 103.0 };
        let max_mass_hard = if unit == "ml" { 155.0 } else { 110.0 };

        // Guard A: Impossible macro mass (> 103 g / 100 g, or > 145 g / 100 ml for syrups/honey)
        let mut mass = p_val + c_val + f_val;
        if mass > max_mass_soft && fib_val > 0.0 && (p_val + (c_val - fib_val).max(0.0) + f_val) <= (max_mass_soft - 1.0) {
            let reduce = (mass - if unit == "ml" { 140.0 } else { 100.0 }).min(fib_val);
            c_val = (c_val - reduce).max(fib_val);
            sug_val = sug_val.min(c_val);
            mass = p_val + c_val + f_val;
        }
        if mass > max_mass_hard {
            kcal = None;
        } else {
            if mass > max_mass_soft {
                let target_mass = if unit == "ml" { 140.0 } else { 100.0 };
                let scale_m = target_mass / mass;
                p_val *= scale_m;
                c_val *= scale_m;
                f_val *= scale_m;
                fib_val *= scale_m;
                sug_val = (sug_val * scale_m).min(c_val);
                add_sug_val *= scale_m;
                sat_val = (sat_val * scale_m).min(f_val);
                micro_scale *= scale_m;
                mass = p_val + c_val + f_val;
            }

            // Guard B: Per-serving nutrition typed into _100g fields
            let serving_matches_100 = kcal_100_direct.is_some()
                && kcal_srv_direct.is_some()
                && (5.0..=75.0).contains(&serving_qty)
                && k > 20.0
                && ((k - kcal_srv_direct.unwrap()).abs() <= (k * 0.02).max(1.5))
                && (k * 100.0 / serving_qty) <= 910.0
                && (mass * 100.0 / serving_qty) <= (max_mass_soft + 1.0);
            let dry_per_serving_sig = if !serving_matches_100
                && unit == "g"
                && (5.0..=70.0).contains(&serving_qty)
                && mass >= 3.0
                && mass < 65.0
                && k < 310.0
                && is_label_rounded_val(p_val)
                && is_label_rounded_val(c_val)
                && is_label_rounded_val(f_val)
            {
                if let Some((min_c, max_c)) = high_density_dry_band(&name_lower) {
                    let factor = 100.0 / serving_qty;
                    let sc = k * factor;
                    let sm = mass * factor;
                    sc >= min_c && sc <= max_c && sm >= 55.0 && sm <= 104.0
                } else {
                    false
                }
            } else {
                false
            };

            if serving_matches_100 || dry_per_serving_sig {
                let factor = 100.0 / serving_qty;
                k = (k * factor).min(900.0);
                p_val *= factor;
                c_val *= factor;
                f_val *= factor;
                fib_val *= factor;
                sug_val *= factor;
                add_sug_val *= factor;
                sat_val *= factor;
                micro_scale *= factor;
                mass = p_val + c_val + f_val;
                if mass > max_mass_soft {
                    let target_mass = if unit == "ml" { 140.0 } else { 100.0 };
                    let sm = target_mass / mass;
                    p_val *= sm;
                    c_val *= sm;
                    f_val *= sm;
                    fib_val *= sm;
                    sug_val *= sm;
                    add_sug_val *= sm;
                    sat_val *= sm;
                    micro_scale *= sm;
                    mass = target_mass;
                }
                // Preserve EU/UK available-carb fiber when fiber > carbs fits EU Atwater better
                let atw_us_chk = 4.0 * p_val + 4.0 * (c_val - fib_val).max(0.0) + 2.0 * fib_val + 9.0 * f_val;
                let atw_eu_chk = 4.0 * p_val + 4.0 * c_val + 2.0 * fib_val + 9.0 * f_val;
                if fib_val > c_val && (k - atw_us_chk).abs() <= (k - atw_eu_chk).abs() {
                    fib_val = c_val;
                }
                sug_val = sug_val.min(c_val);
                sat_val = sat_val.min(f_val);
            }

            let atw_g = 4.0 * p_val + 4.0 * c_val + 9.0 * f_val;
            let atw_insol = 4.0 * p_val + 4.0 * (c_val - fib_val).max(0.0) + 9.0 * f_val;
            let atw_us = 4.0 * p_val + 4.0 * (c_val - fib_val).max(0.0) + 2.0 * fib_val + 9.0 * f_val;
            let atw_eu = 4.0 * p_val + 4.0 * c_val + 2.0 * fib_val + 9.0 * f_val;
            let atw_lo = atw_insol.min(atw_us).min(atw_g);
            let atw_hi = atw_eu.max(atw_g) + alc_kcal;

            // Guard C: energy-kcal_100g == 0 despite substantial macros
            if had_explicit_kcal && k <= 0.5 && atw_lo >= 20.0 && !is_poly {
                k = atw_us + alc_kcal;
            }

            // Guard D: kJ accidentally stored in energy-kcal_100g
            if k > 905.0 {
                let as_kcal = k / 4.184;
                if as_kcal <= 905.0
                    && (atw_hi < 15.0 || (as_kcal >= atw_lo * 0.70 && as_kcal <= atw_hi * 1.30))
                {
                    k = as_kcal;
                } else if (10.0..=905.0).contains(&atw_us) {
                    k = atw_us;
                } else {
                    kcal = None;
                }
            } else if !is_alc && atw_hi >= 30.0 && k / atw_hi >= 3.3 && k / atw_lo.max(1.0) <= 5.2 {
                k /= 4.184;
            }

            // Guard E: Corrupt macro+calorie profile vs Atwater-low / Atwater-high repair
            if kcal.is_some() {
                if had_explicit_kcal
                    && k < atw_lo * 0.15
                    && atw_lo >= 100.0
                    && p_val > 55.0
                    && is_nut_butter_oil_or_sweet_name(&name_lower)
                {
                    // e.g. American Garden Peanut Butter with cal=9 and P=79 -> reject garbage
                    kcal = None;
                } else if had_explicit_kcal
                    && !is_poly
                    && atw_lo >= 25.0
                    && k < atw_lo * 0.72
                    && (atw_lo - k) > 28.0
                {
                    k = atw_us;
                    kcal = Some(k);
                } else if had_explicit_kcal
                    && !is_alc
                    && atw_hi >= 15.0
                    && k > atw_hi * 1.32
                    && (k - atw_hi) > 35.0
                {
                    // Check if kcal is per-100g while macros were entered per-serving
                    let mut fixed_mixed = false;
                    if (10.0..=80.0).contains(&serving_qty) && mass >= 2.0 {
                        let factor = 100.0 / serving_qty;
                        if mass * factor <= (max_mass_soft + 1.0) {
                            let sp = p_val * factor;
                            let sc = c_val * factor;
                            let sf = f_val * factor;
                            let sfib = fib_val * factor;
                            let slo = 4.0 * sp + 4.0 * (sc - sfib).max(0.0) + 9.0 * sf;
                            let shi = 4.0 * sp + 4.0 * sc + 2.0 * sfib + 9.0 * sf;
                            if k >= slo * 0.85 && k <= shi * 1.15 {
                                p_val = sp;
                                c_val = sc;
                                f_val = sf;
                                fib_val = if sfib > c_val && (k - (slo + 2.0 * sfib)).abs() <= (k - shi).abs() {
                                    c_val
                                } else {
                                    sfib
                                };
                                sug_val = (sug_val * factor).min(c_val);
                                add_sug_val *= factor;
                                sat_val = (sat_val * factor).min(f_val);
                                micro_scale *= factor;
                                fixed_mixed = true;
                            }
                        }
                    }
                    if !fixed_mixed && mass >= 5.0 {
                        k = atw_us;
                    }
                    kcal = Some(k);
                } else {
                    kcal = Some(k);
                }
            }
        }
    }

    let code = {
        let c = val_to_str(p.get("code"));
        if !c.is_empty() {
            c
        } else {
            scanned_code.to_string()
        }
    };
    let detected_region = detect_off_product_region(p, &code);
    let is_indian = detected_region == "Indian";

    let image_url = [
        val_to_str(p.get("image_front_small_url")),
        val_to_str(p.get("image_small_url")),
        val_to_str(p.get("image_url")),
    ]
    .into_iter()
    .find(|s| !s.is_empty())
    .unwrap_or_default();

    let p_code = val_to_str(p.get("code"));
    let url_code = if !p_code.is_empty() { p_code } else { code.clone() };
    let source_url = if !url_code.is_empty() {
        if is_indian {
            format!("https://in.openfoodfacts.org/product/{}", url_code)
        } else {
            format!("https://world.openfoodfacts.org/product/{}", url_code)
        }
    } else {
        String::new()
    };

    // Guard F: Unconditional sub-macro physical bounds (sugar <= carbs, addedSugar <= sugar/carbs, satFat <= fats)
    sug_val = sug_val.min(c_val);
    add_sug_val = add_sug_val.min(if sug_val > 0.0 { sug_val } else { c_val });
    sat_val = sat_val.min(f_val);

    let protein = round1(p_val);
    let carbs = round1(c_val);
    let fats = round1(f_val);
    let fiber = round1(fib_val);
    let sugar = round1(sug_val);
    let added_sugar = round1(add_sug_val);
    let saturated_fat = round1(sat_val);
    let net_carbs = round1((carbs - fiber).max(0.0));

    // Guard G: Sanitize impossible mg-entered-as-g sodium in live OFF payloads
    let mut micros = off_micros_per_100_with_serving(n, serving_qty, micro_scale);
    if let Some(m_obj) = micros.as_object_mut() {
        if let Some(raw_na) = m_obj.get("sodium").and_then(|v| v.as_f64()) {
            let safe_na = sanitize_sodium_per_100(&name_lower, raw_na);
            if (safe_na - raw_na).abs() > 1e-6 {
                m_obj.insert("sodium".to_string(), json!(safe_na));
            }
        }
    }

    let mut out = json!({
        "name": if !name.is_empty() { name.clone() } else { format!("Product {}", code) },
        "brand": brand.clone(),
        "store": if !brand.is_empty() { brand } else { "Open Food Facts".to_string() },
        "type": "Open Food Facts",
        "barcode": code,
        "calories": kcal.map(|k| js_round(k) as i64).unwrap_or(0),
        "protein": protein,
        "carbs": carbs,
        "fats": fats,
        "fiber": fiber,
        "sugar": sugar,
        "addedSugar": added_sugar,
        "saturatedFat": saturated_fat,
        "netCarbs": net_carbs,
        "servingSize": 100,
        "servingUnit": unit,
        "servingQuantity": serving_qty,
        "servingLabel": serving_label,
        "imageUrl": image_url,
        "sourceUrl": source_url,
        "micros": micros,
        "missingNutrition": kcal.is_none(),
        "hasName": !name.is_empty()
    });
    if !detected_region.is_empty() {
        if let Some(obj) = out.as_object_mut() {
            obj.insert("region".to_string(), json!(detected_region));
            obj.insert("cuisine".to_string(), json!(detected_region));
        }
    }
    out
}

pub fn check_label_reading(r: &Value) -> Result<LabelCheckOutput, String> {
    if !r.is_object() || r.get("readable") == Some(&Value::Bool(false)) {
        return Err("Couldn't read a nutrition label in that photo. Retake it closer, with the whole panel in view and no glare.".to_string());
    }
    let num = |v: Option<&Value>| -> f64 {
        val_to_f64(v).filter(|&x| x >= 0.0).unwrap_or(0.0)
    };
    let opt_num = |keys: &[&str]| -> Option<f64> {
        for &k in keys {
            if let Some(v) = r.get(k) {
                if !v.is_null() {
                    if let Some(n) = val_to_f64(Some(v)).filter(|&x| x >= 0.0) {
                        return Some(round1(n));
                    }
                }
            }
        }
        None
    };

    let mut kcal = num(r.get("calories").or_else(|| r.get("energyKcal")));
    if kcal == 0.0 {
        let kj = num(r
            .get("energyKj")
            .or_else(|| r.get("kilojoules"))
            .or_else(|| r.get("kj")));
        if kj > 0.0 {
            kcal = kj / 4.184;
        }
    }
    let protein = num(r.get("protein"));
    let carbs = num(r.get("carbs").or_else(|| r.get("carbohydrates")));
    let fats = num(r.get("fats").or_else(|| r.get("totalFat")));
    let fiber = opt_num(&["fiber", "fiberG", "dietaryFiber", "fibre", "dietaryFibre"]);
    let sugar = opt_num(&["sugar", "sugarG", "sugars", "totalSugars"]);
    let added_sugar = opt_num(&["addedSugar", "addedSugarG", "addedSugars"]);
    let saturated_fat = opt_num(&["saturatedFat", "saturatedFatG"]);

    let unit = if val_to_str(r.get("servingUnit")).trim().eq_ignore_ascii_case("ml")
        || val_to_str(r.get("basis")).trim().eq_ignore_ascii_case("100ml")
    {
        "ml".to_string()
    } else {
        "g".to_string()
    };
    let raw_size = num(r.get("servingSize"));
    let size = if raw_size > 0.0 { raw_size } else { 100.0 };

    let mut warnings = Vec::new();
    let fib_v = fiber.unwrap_or(0.0);
    let from_macros = 4.0 * protein + 4.0 * carbs + 9.0 * fats;
    let atw_insol = 4.0 * protein + 4.0 * (carbs - fib_v).max(0.0) + 9.0 * fats;
    let atw_eu = 4.0 * protein + 4.0 * carbs + 2.0 * fib_v + 9.0 * fats;
    let atw_lo = atw_insol.min(from_macros);
    let atw_hi = atw_eu.max(from_macros);
    let kcal_tol = (20.0_f64).max(kcal * 0.25);
    if kcal == 0.0 && from_macros == 0.0 {
        warnings.push("The label reads 0 kcal \u{2014} check that this is right.".to_string());
    } else if kcal < atw_lo - kcal_tol || kcal > atw_hi + kcal_tol {
        let closest = if kcal < atw_lo { atw_lo } else { atw_hi };
        warnings.push(format!(
            "{} kcal doesn't match protein, carbs and fat (about {} kcal) \u{2014} compare with the label.",
            js_round(kcal) as i64,
            js_round(closest) as i64
        ));
    }
    if unit == "g" && protein + carbs + fats > size * 1.05 {
        warnings.push(format!(
            "Protein, carbs and fat add up to more than {} g \u{2014} check the serving size.",
            format_amount(size)
        ));
    } else if unit == "ml" && protein + carbs + fats > size * 1.45 {
        warnings.push(format!(
            "Protein, carbs and fat add up to more than {} ml can hold \u{2014} check the serving size.",
            format_amount(size)
        ));
    }
    if unit == "g" && kcal > size * 9.2 {
        warnings.push(format!(
            "{} kcal is more than {} g of food can hold \u{2014} check the serving size.",
            js_round(kcal) as i64,
            format_amount(size)
        ));
    } else if unit == "ml" && kcal > size * 9.5 {
        warnings.push(format!(
            "{} kcal is more than {} ml of beverage can hold \u{2014} check the serving size.",
            js_round(kcal) as i64,
            format_amount(size)
        ));
    }
    if let Some(fib) = fiber {
        if fib > carbs + 0.5 {
            warnings.push(format!(
                "Dietary fiber ({} g) exceeds total carbs ({} g) \u{2014} check the label (on EU/UK/ANZ labels, fiber is listed separately from available carbs).",
                format_amount(fib),
                format_amount(carbs)
            ));
        }
    }
    if let Some(sug) = sugar {
        if sug > carbs + 0.5 {
            warnings.push(format!(
                "Total sugars ({} g) exceed total carbs ({} g) \u{2014} check the label.",
                format_amount(sug),
                format_amount(carbs)
            ));
        }
    }
    if let Some(asug) = added_sugar {
        if let Some(sug) = sugar {
            if asug > sug + 0.5 {
                warnings.push(format!(
                    "Added sugars ({} g) exceed total sugars ({} g) \u{2014} check the label.",
                    format_amount(asug),
                    format_amount(sug)
                ));
            }
        } else if asug > carbs + 0.5 {
            warnings.push(format!(
                "Added sugars ({} g) exceed total carbs ({} g) \u{2014} check the label.",
                format_amount(asug),
                format_amount(carbs)
            ));
        }
    }
    if let Some(sf) = saturated_fat {
        if sf > fats + 0.5 {
            warnings.push(format!(
                "Saturated fat ({} g) exceeds total fat ({} g) \u{2014} check the label.",
                format_amount(sf),
                format_amount(fats)
            ));
        }
    }

    let mut micros = BTreeMap::new();
    if let Some(v) = r.get("sodiumMg").filter(|v| !v.is_null()) {
        micros.insert("sodium".to_string(), num(Some(v)));
    } else if let Some(v) = r
        .get("saltG")
        .or_else(|| r.get("salt"))
        .filter(|v| !v.is_null())
    {
        micros.insert("sodium".to_string(), round1(num(Some(v)) * 400.0));
    }
    if let Some(v) = r.get("potassiumMg").filter(|v| !v.is_null()) {
        micros.insert("potassium".to_string(), num(Some(v)));
    }
    if let Some(v) = r.get("calciumMg").filter(|v| !v.is_null()) {
        micros.insert("calcium".to_string(), num(Some(v)));
    }
    if let Some(v) = r.get("ironMg").filter(|v| !v.is_null()) {
        micros.insert("iron".to_string(), num(Some(v)));
    }
    if let Some(v) = r.get("vitaminDMcg").filter(|v| !v.is_null()) {
        micros.insert("vitd".to_string(), num(Some(v)));
    }

    Ok(LabelCheckOutput {
        prefill: LabelPrefill {
            name: val_to_str(r.get("name")).trim().to_string(),
            brand: val_to_str(r.get("brand")).trim().to_string(),
            serving_size: round1(size),
            serving_unit: unit,
            serving_label: val_to_str(r.get("servingLabel")).trim().to_string(),
            calories: js_round(kcal) as i64,
            protein: round1(protein),
            carbs: round1(carbs),
            fats: round1(fats),
            fiber,
            sugar,
            added_sugar,
            saturated_fat,
            micros,
        },
        warnings,
    })
}

pub fn normalize_diet_style(raw: &str) -> &'static str {
    match raw.trim().to_ascii_lowercase().as_str() {
        "high_protein" | "high-protein" | "high protein" => "high_protein",
        "low_carb" | "low-carb" | "low carb" => "low_carb",
        "keto" | "ketogenic" => "keto",
        "plant_forward" | "plant-forward" | "plant forward" | "plant_based" | "vegan"
        | "vegetarian" => "plant_forward",
        _ => "balanced",
    }
}

pub fn goal_calorie_multiplier(goal: &str) -> f64 {
    match goal.trim().to_ascii_lowercase().as_str() {
        "aggressive" | "aggressive_cut" => 0.75,
        "moderate_loss" | "cut" => 0.80,
        "recomp" | "mild_loss" => 0.85,
        "mild_cut" | "gentle_cut" | "slow_cut" => 0.90,
        "maintenance" | "maintain" | "" => 1.00,
        "reverse_diet" | "reverse" => 1.03,
        "slow_bulk" | "athletic" | "performance" => 1.05,
        "lean_bulk" => 1.10,
        "bulk" | "standard_bulk" | "moderate_bulk" => 1.15,
        "aggressive_bulk" | "dirty_bulk" | "hard_bulk" => 1.20,
        _ => 1.00,
    }
}

#[derive(Debug, Clone, PartialEq)]
pub struct MacroTargets {
    pub calories: i64,
    pub protein: i64,
    pub carbs: i64,
    pub fats: i64,
    pub fiber: i64,
    pub net_carbs: i64,
    pub sugar_max: i64,
    pub saturated_fat_max: i64,
    pub diet_style: String,
}

pub fn compute_macros_for_calories(
    calories: i64,
    weight_lbs: f64,
    height_cm: f64,
    diet_style: &str,
) -> MacroTargets {
    let calories = calories.max(0);
    let cal_f = calories as f64;
    let w_lbs = if weight_lbs.is_finite() {
        weight_lbs.max(0.0)
    } else {
        0.0
    };
    let h_cm = if height_cm.is_finite() { height_cm } else { 0.0 };
    let style = normalize_diet_style(diet_style);

    let ref_lbs = if h_cm > 0.0 {
        ((h_cm / 100.0).powi(2) * 23.5) * LB_PER_KG
    } else {
        w_lbs
    };

    let (mut protein, mut fats, mut carbs) = match style {
        "balanced" => {
            let mut p = js_round(w_lbs * 1.0) as i64;
            let mut f = js_round(w_lbs * 0.35) as i64;
            if (4 * p + 9 * f) as f64 > cal_f * 0.92 {
                let eff_lbs = w_lbs.min(ref_lbs);
                p = js_round(eff_lbs * 1.0).min(js_round(cal_f * 0.45 / 4.0)) as i64;
                f = (js_round(eff_lbs * 0.35).min(js_round(cal_f * 0.35 / 9.0)) as i64).max(25);
            }
            let c = (js_round((cal_f - p as f64 * 4.0 - f as f64 * 9.0) / 4.0) as i64).max(0);
            (p, f, c)
        }
        "high_protein" => {
            let mut p = js_round(w_lbs * 1.15).min(js_round(cal_f * 0.45 / 4.0)) as i64;
            let mut f = js_round(w_lbs * 0.30) as i64;
            if (4 * p + 9 * f) as f64 > cal_f * 0.92 {
                let eff_lbs = w_lbs.min(ref_lbs);
                p = js_round(eff_lbs * 1.15).min(js_round(cal_f * 0.45 / 4.0)) as i64;
                f = (js_round(eff_lbs * 0.30).min(js_round(cal_f * 0.35 / 9.0)) as i64).max(20);
            }
            let c = (js_round((cal_f - p as f64 * 4.0 - f as f64 * 9.0) / 4.0) as i64).max(0);
            (p, f, c)
        }
        "low_carb" => {
            let p = js_round(w_lbs.min(ref_lbs.max(w_lbs * 0.85)) * 1.0)
                .min(js_round(cal_f * 0.45 / 4.0)) as i64;
            let c = (js_round(cal_f * 0.22 / 4.0) as i64).max(0);
            let f = (js_round((cal_f - p as f64 * 4.0 - c as f64 * 4.0) / 9.0) as i64).max(0);
            (p, f, c)
        }
        "keto" => {
            let p = js_round(w_lbs.min(ref_lbs.max(w_lbs * 0.85)) * 1.0)
                .min(js_round(cal_f * 0.40 / 4.0)) as i64;
            let c = (js_round(cal_f * 0.08 / 4.0) as i64).min(35).max(0);
            let f = (js_round((cal_f - p as f64 * 4.0 - c as f64 * 4.0) / 9.0) as i64).max(0);
            (p, f, c)
        }
        "plant_forward" => {
            let mut p = js_round(w_lbs * 0.85) as i64;
            let mut f = js_round(w_lbs * 0.32) as i64;
            if (4 * p + 9 * f) as f64 > cal_f * 0.90 {
                let eff_lbs = w_lbs.min(ref_lbs);
                p = js_round(eff_lbs * 0.85).min(js_round(cal_f * 0.35 / 4.0)) as i64;
                f = (js_round(eff_lbs * 0.32).min(js_round(cal_f * 0.35 / 9.0)) as i64).max(20);
            }
            let c = (js_round((cal_f - p as f64 * 4.0 - f as f64 * 9.0) / 4.0) as i64).max(0);
            (p, f, c)
        }
        _ => unreachable!(),
    };

    // Strict physiological invariant: 4*P + 9*F <= calories always holds.
    if 4 * protein + 9 * fats > calories {
        fats = ((calories - 4 * protein).max(0) / 9).max(0);
        if 4 * protein + 9 * fats > calories {
            protein = (calories / 4).max(0);
            fats = 0;
        }
        carbs = ((calories - 4 * protein - 9 * fats).max(0)) / 4;
    }

    // Physical invariant: dietary fiber is a subset of total carbs (cannot exceed carb target).
    let fiber = (js_round((cal_f / 1000.0) * 14.0) as i64).min(carbs).max(0);
    let net_carbs = (carbs - fiber).max(0);
    let sugar_max = js_round((cal_f * 0.10) / 4.0) as i64;
    let saturated_fat_max = js_round((cal_f * 0.10) / 9.0) as i64;

    MacroTargets {
        calories,
        protein,
        carbs,
        fats,
        fiber,
        net_carbs,
        sugar_max,
        saturated_fat_max,
        diet_style: style.to_string(),
    }
}

pub fn compute_targets(input: &TargetInput) -> TargetOutput {
    let w_lbs = if input.weight_lbs.is_finite() { input.weight_lbs.max(0.0) } else { 0.0 };
    let h_cm = if input.height_cm.is_finite() { input.height_cm.max(0.0) } else { 0.0 };
    let age = if input.age.is_finite() { input.age.max(0.0) } else { 0.0 };
    let weight_kg = w_lbs / LB_PER_KG;
    let sex_offset = if input.sex.trim().eq_ignore_ascii_case("male") {
        5.0
    } else {
        -161.0
    };
    let bmr = (10.0 * weight_kg + 6.25 * h_cm - 5.0 * age + sex_offset).max(0.0);
    let activity_factor = match input.activity.trim().to_ascii_lowercase().as_str() {
        "sedentary" => 1.2,
        "light" => 1.375,
        "moderate" => 1.55,
        "very" => 1.725,
        "extreme" => 1.9,
        _ => 1.55,
    };
    let tdee = bmr * activity_factor;
    let goal_modifier = goal_calorie_multiplier(&input.goal);
    let calories = js_round(tdee * goal_modifier) as i64;
    let m = compute_macros_for_calories(calories, w_lbs, h_cm, &input.diet_style);

    TargetOutput {
        bmr: js_round(bmr) as i64,
        tdee: js_round(tdee) as i64,
        calories: m.calories,
        protein: m.protein,
        carbs: m.carbs,
        fats: m.fats,
        fiber: m.fiber,
        net_carbs: m.net_carbs,
        sugar_max: m.sugar_max,
        saturated_fat_max: m.saturated_fat_max,
        diet_style: m.diet_style,
    }
}

pub fn estimate_bmr(sex: &str, age: f64, height_ft: f64, height_in: f64, weight_kg: f64) -> f64 {
    let h_ft = if height_ft.is_finite() { height_ft } else { 0.0 };
    let h_in = if height_in.is_finite() { height_in } else { 0.0 };
    let w_kg = if weight_kg.is_finite() { weight_kg.max(0.0) } else { 0.0 };
    let a = if age.is_finite() { age.max(0.0) } else { 0.0 };
    let height_cm = (h_ft * 12.0 + h_in) * 2.54;
    let sex_offset = if sex.trim().eq_ignore_ascii_case("male") {
        5.0
    } else {
        -161.0
    };
    (10.0 * w_kg + 6.25 * height_cm - 5.0 * a + sex_offset).max(0.0)
}

pub fn estimate_exercise_kcal(exercise_type: &str, minutes: f64, weight_kg: f64) -> i64 {
    if !minutes.is_finite() || !weight_kg.is_finite() || minutes <= 0.0 || weight_kg <= 0.0 {
        return 0;
    }
    // 2024 Adult Compendium of Physical Activities (Herrmann et al., JSHS 2024)
    let met: f64 = match exercise_type {
        // Walking & Running / Cardio & Machines
        "Walking" => 3.5,
        "Brisk walking" => 4.3,
        "Incline walking" => 6.0,
        "Jogging" => 7.0,
        "Running" => 9.8,
        "Trail running" => 10.0,
        "Sprinting" => 12.5,
        "Cycling" => 7.5,
        "Stationary bike / Spin" => 7.0,
        "Swimming" => 7.0,
        "Elliptical" => 5.0,
        "Stair climber" => 8.8,
        "Rowing machine" => 7.0,
        "Jump rope" => 11.8,
        "Hiking" => 6.0,
        // Strength & Conditioning
        "Strength training" => 3.5,
        "Heavy weightlifting" => 6.0,
        "HIIT" => 8.0,
        "Circuit training" => 7.5,
        "CrossFit" => 8.5,
        "Kettlebell workout" => 7.5,
        "Calisthenics / Bodyweight" => 5.5,
        "Core / Abs workout" => 3.8,
        "Resistance bands" => 3.5,
        // Sports & Martial Arts
        "Sports" => 7.0,
        "Basketball" => 8.0,
        "Soccer / Football" => 8.0,
        "Cricket" => 5.0,
        "Tennis" => 7.3,
        "Badminton" => 5.5,
        "Pickleball" => 4.5,
        "Volleyball" => 4.0,
        "Table tennis" => 4.0,
        "Boxing / Kickboxing" => 9.0,
        "Martial arts / BJJ" => 8.0,
        "Rock climbing" => 7.5,
        "Golf (walking)" => 4.3,
        // Mind, Mobility & Dance
        "Yoga" => 2.5,
        "Power / Vinyasa yoga" => 4.0,
        "Pilates" => 3.0,
        "Stretching & mobility" => 2.3,
        "Dancing" => 5.0,
        "Zumba / Aerobics" => 6.5,
        // Outdoor & Daily
        "Skating / Rollerblading" => 7.0,
        "Skiing / Snowboarding" => 6.8,
        "Kayaking / Paddleboarding" => 5.0,
        "Gardening / Yard work" => 4.0,
        "Housework / Cleaning" => 3.3,
        _ => 5.0,
    };
    // ACSM Net Active Energy Expenditure: (MET - 1.0) * 3.5 * kg / 200 * minutes
    // Subtracts resting 1.0 MET (already accounted for in TDEE) so adding workout burn
    // to the daily calorie budget never double-counts BMR and matches Apple Health / Health Connect.
    js_round((met - 1.0).max(0.0) * 3.5 * weight_kg / 200.0 * minutes) as i64
}

pub fn is_ai_food(food: &Value) -> bool {
    let t = val_to_str(food.get("type"));
    t.split_whitespace().any(|w| w == "AI" || w == "Gemini")
}

pub fn source_badge(food: &Value) -> String {
    let t = val_to_str(food.get("type"));
    let tl = t.to_ascii_lowercase();
    if is_ai_food(food) {
        "<span class=\"badge ai\"><i class=\"fa-solid fa-wand-magic-sparkles\"></i>AI estimate</span>"
            .to_string()
    } else if tl.contains("custom") {
        "<span class=\"badge brand\"><i class=\"fa-solid fa-user\"></i>My food</span>".to_string()
    } else if tl.contains("open food facts") {
        "<span class=\"badge\">Open Food Facts</span>".to_string()
    } else if tl.contains("usda") {
        "<span class=\"badge\">USDA</span>".to_string()
    } else if tl.contains("quick") {
        "<span class=\"badge\">Quick add</span>".to_string()
    } else {
        String::new()
    }
}

fn words_in_text(text: &str) -> Vec<&str> {
    text.split(|c: char| !c.is_ascii_alphanumeric() && c != '_')
        .filter(|s| !s.is_empty())
        .collect()
}

pub fn food_icon(food: &Value) -> [String; 2] {
    let t = val_to_str(food.get("type"));
    if is_ai_food(food) {
        return ["fa-wand-magic-sparkles".to_string(), "ai".to_string()];
    }
    if t.to_ascii_lowercase().contains("quick") {
        return ["fa-bolt".to_string(), "quick".to_string()];
    }

    let name_lower = val_to_str(food.get("name")).to_ascii_lowercase();
    let words = words_in_text(&name_lower);
    let has_any = |list: &[&str]| words.iter().any(|w| list.contains(w));

    let type_hit = match t.as_str() {
        "Fruit" => Some(("fa-apple-whole", "fruit")),
        "Vegetable" => Some(("fa-carrot", "veg")),
        "Dairy/Eggs" => Some(("fa-cheese", "dairy")),
        "Grain" => Some(("fa-wheat-awn", "grain")),
        "Meat" => Some(("fa-drumstick-bite", "meat")),
        "Seafood" => Some(("fa-fish", "fish")),
        "Nuts/Seeds" => Some(("fa-seedling", "nuts")),
        "Legume" => Some(("fa-seedling", "veg")),
        "Fats/Oils" => Some(("fa-bottle-droplet", "fat")),
        "Condiment" => Some(("fa-jar", "fat")),
        "Snack" => Some(("fa-cookie", "sweet")),
        "Sweet" => Some(("fa-cookie", "sweet")),
        "Mixed Dish" => Some(("fa-bowl-food", "meal")),
        "Beverage" => {
            let is_cold = has_any(&[
                "lassi",
                "chaas",
                "buttermilk",
                "shikanji",
                "nimbu",
                "jaljeera",
                "sugarcane",
                "horchata",
                "agua",
                "boba",
                "bubble",
                "iced",
                "cold",
                "juice",
                "smoothie",
                "soda",
                "cola",
                "lemonade",
                "water",
                "milkshake",
                "thandai",
                "panna",
                "falooda",
                "kokum",
                "solkadhi",
                "squash",
                "cordial",
                "shandy",
                "cider",
                "bitter",
                "stout",
                "beer",
                "dandelion",
                "burdock",
                "irn",
                "lucozade",
                "ribena",
                "robinsons",
                "elderflower",
                "shake",
                "frijj",
                "yazoo",
            ]);
            if is_cold {
                Some(("fa-glass-water", "drink"))
            } else {
                Some(("fa-mug-hot", "drink"))
            }
        }
        "Supplement" => Some(("fa-capsules", "pack")),
        _ => None,
    };
    if let Some((icon, tone)) = type_hit {
        return [icon.to_string(), tone.to_string()];
    }

    if has_any(&[
        "coffee",
        "latte",
        "espresso",
        "cappuccino",
        "tea",
        "chai",
        "matcha",
        "mate",
        "kahwa",
        "cocoa",
    ]) {
        return ["fa-mug-hot".to_string(), "drink".to_string()];
    }
    if has_any(&[
        "lassi",
        "chaas",
        "buttermilk",
        "shikanji",
        "jaljeera",
        "horchata",
        "boba",
        "thandai",
        "falooda",
    ]) {
        return ["fa-glass-water".to_string(), "drink".to_string()];
    }
    if has_any(&[
        "juice",
        "soda",
        "cola",
        "coke",
        "smoothie",
        "drink",
        "beer",
        "wine",
        "milkshake",
        "lemonade",
    ]) {
        return ["fa-bottle-water".to_string(), "drink".to_string()];
    }
    if has_any(&["egg", "eggs", "shakshuka", "tamagoyaki"]) || name_lower.contains("omelet") {
        return ["fa-egg".to_string(), "egg".to_string()];
    }
    if has_any(&[
        "chicken", "beef", "pork", "turkey", "lamb", "mutton", "goat", "duck", "steak", "bacon",
        "ham", "sausage", "meat", "mince", "jerky", "kebab", "kabab", "shawarma", "gyro", "gyros",
        "bulgogi", "tonkatsu", "carnitas", "biltong", "suya", "brisket",
    ]) {
        return ["fa-drumstick-bite".to_string(), "meat".to_string()];
    }
    if has_any(&[
        "salmon", "tuna", "fish", "cod", "shrimp", "prawn", "prawns", "sardine", "sardines",
        "trout", "tilapia", "mackerel", "sushi", "sashimi", "nigiri", "ceviche", "poke", "mussel",
        "mussels", "crab", "lobster", "squid", "calamari", "anchovy", "hilsa", "rohu", "pomfret",
    ]) {
        return ["fa-fish".to_string(), "fish".to_string()];
    }
    if has_any(&["pizza"]) {
        return ["fa-pizza-slice".to_string(), "grain".to_string()];
    }
    if has_any(&["burger", "hamburger", "cheeseburger"]) {
        return ["fa-burger".to_string(), "meat".to_string()];
    }
    if has_any(&[
        "biryani",
        "biriyani",
        "pulao",
        "pulav",
        "khichdi",
        "khichuri",
        "curry",
        "masala",
        "korma",
        "vindaloo",
        "sambar",
        "sambhar",
        "rasam",
        "kadhi",
        "sabzi",
        "subzi",
        "ramen",
        "pho",
        "laksa",
        "bibimbap",
        "paella",
        "tagine",
        "jollof",
        "feijoada",
        "gumbo",
        "chili",
        "soup",
        "stew",
        "bowl",
        "taco",
        "tacos",
        "burrito",
        "enchilada",
        "quesadilla",
        "momo",
        "momos",
        "dumpling",
        "dumplings",
        "gyoza",
        "pierogi",
        "samosa",
        "empanada",
        "falafel",
        "thali",
        "poutine",
        "avial",
        "undhiyu",
        "chole",
        "rajma",
    ]) {
        return ["fa-bowl-food".to_string(), "meal".to_string()];
    }
    if has_any(&[
        "bread",
        "toast",
        "bagel",
        "bun",
        "wrap",
        "tortilla",
        "pita",
        "croissant",
        "sandwich",
        "roti",
        "rotis",
        "chapati",
        "chapatti",
        "phulka",
        "naan",
        "paratha",
        "parotta",
        "kulcha",
        "poori",
        "puri",
        "bhatura",
        "thepla",
        "bhakri",
        "dosa",
        "dosai",
        "appam",
        "uttapam",
        "lavash",
        "focaccia",
        "ciabatta",
        "baguette",
        "pretzel",
        "arepa",
        "pupusa",
        "injera",
        "crumpet",
        "scone",
    ]) {
        return ["fa-bread-slice".to_string(), "grain".to_string()];
    }
    if has_any(&[
        "rice",
        "pasta",
        "oat",
        "oats",
        "oatmeal",
        "porridge",
        "cereal",
        "granola",
        "quinoa",
        "noodle",
        "noodles",
        "couscous",
        "cheerios",
        "spaghetti",
        "idli",
        "idly",
        "poha",
        "upma",
        "pongal",
        "puttu",
        "ragi",
        "jowar",
        "bajra",
        "millet",
        "atta",
        "sooji",
        "rava",
        "semolina",
        "soba",
        "udon",
        "gnocchi",
        "risotto",
        "polenta",
        "fufu",
        "ugali",
    ]) {
        return ["fa-wheat-awn".to_string(), "grain".to_string()];
    }
    if has_any(&[
        "chocolate",
        "cookie",
        "cookies",
        "biscuit",
        "biscuits",
        "cake",
        "candy",
        "candies",
        "sweet",
        "sweets",
        "donut",
        "donuts",
        "nutella",
        "brownie",
        "brownies",
        "muffin",
        "muffins",
        "bar",
        "bars",
        "gulab",
        "jamun",
        "jalebi",
        "rasgulla",
        "rasmalai",
        "kheer",
        "payasam",
        "halwa",
        "ladoo",
        "laddu",
        "barfi",
        "burfi",
        "katli",
        "peda",
        "sandesh",
        "modak",
        "kulfi",
        "baklava",
        "kunafa",
        "churro",
        "churros",
        "tiramisu",
        "gelato",
        "mochi",
        "pavlova",
        "flan",
        "mithai",
        "pastry",
    ]) || name_lower.contains("ice cream")
    {
        return ["fa-cookie".to_string(), "sweet".to_string()];
    }
    if has_any(&[
        "nut",
        "nuts",
        "almond",
        "almonds",
        "peanut",
        "peanuts",
        "cashew",
        "cashews",
        "walnut",
        "walnuts",
        "pistachio",
        "pistachios",
        "seed",
        "seeds",
        "chia",
        "flax",
    ]) {
        return ["fa-seedling".to_string(), "nuts".to_string()];
    }
    if has_any(&[
        "milk",
        "yogurt",
        "yoghurt",
        "cheese",
        "cheddar",
        "mozzarella",
        "feta",
        "kefir",
        "cream",
        "skyr",
        "cottage",
        "whey",
        "paneer",
        "dahi",
        "curd",
        "raita",
        "labneh",
        "halloumi",
        "burrata",
        "ricotta",
        "gouda",
        "parmesan",
        "khoya",
        "mawa",
    ]) {
        return ["fa-cheese".to_string(), "dairy".to_string()];
    }
    if has_any(&[
        "apple",
        "apples",
        "banana",
        "bananas",
        "berry",
        "berries",
        "orange",
        "oranges",
        "grape",
        "grapes",
        "mango",
        "melon",
        "peach",
        "pear",
        "pears",
        "kiwi",
        "pineapple",
        "cherry",
        "cherries",
        "fruit",
        "lemon",
        "avocado",
        "date",
        "dates",
    ]) {
        return ["fa-apple-whole".to_string(), "fruit".to_string()];
    }
    if has_any(&[
        "broccoli",
        "spinach",
        "salad",
        "lettuce",
        "kale",
        "carrot",
        "carrots",
        "tomato",
        "tomatoes",
        "pepper",
        "peppers",
        "cucumber",
        "onion",
        "onions",
        "bean",
        "beans",
        "peas",
        "lentil",
        "lentils",
        "chickpea",
        "chickpeas",
        "potato",
        "potatoes",
        "corn",
        "zucchini",
        "cauliflower",
        "mushroom",
        "mushrooms",
        "dal",
        "daal",
        "dhal",
        "moong",
        "toor",
        "masoor",
        "urad",
        "bhindi",
        "okra",
        "baingan",
        "eggplant",
        "palak",
        "gobi",
        "gobhi",
        "aloo",
        "lauki",
        "karela",
        "plantain",
        "cassava",
        "yuca",
        "taro",
        "kimchi",
        "chana",
    ]) || words.iter().any(|w| w.starts_with("veg"))
    {
        return ["fa-carrot".to_string(), "veg".to_string()];
    }
    if has_any(&[
        "oil", "olive", "ghee", "butter", "mayo", "dressing", "tahini", "lard",
    ]) {
        return ["fa-bottle-droplet".to_string(), "fat".to_string()];
    }

    if t.to_ascii_lowercase().contains("custom") {
        return ["fa-star".to_string(), "mine".to_string()];
    }
    ["fa-basket-shopping".to_string(), "pack".to_string()]
}

pub fn food_icon_html(food: &Value, size: &str) -> String {
    let [icon, tone] = food_icon(food);
    format!(
        "<span class=\"food-ico {} fi-{}\" aria-hidden=\"true\"><i class=\"fa-solid {}\"></i></span>",
        size, tone, icon
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn scales_secondary_macros_without_cumulative_drift() {
        let base = json!({
            "name": "Raspberries",
            "servingSize": 100,
            "servingUnit": "g",
            "calories": 52,
            "protein": 1.2,
            "carbs": 11.9,
            "fats": 0.7,
            "fiber": 6.5,
            "sugar": 4.4,
            "addedSugar": 0.0,
            "saturatedFat": 0.1,
            "micros": { "vitc": 26.2 }
        });
        let third = scale_food_portion(&base, 33.3).unwrap();
        let seventh = scale_food_portion(&third, 14.2).unwrap();
        let restored = scale_food_portion(&seventh, 100.0).unwrap();
        assert_eq!(restored.get("fiber").and_then(|v| v.as_f64()), Some(6.5));
        assert_eq!(restored.get("sugar").and_then(|v| v.as_f64()), Some(4.4));
        assert_eq!(restored.get("netCarbs").and_then(|v| v.as_f64()), Some(5.4));
        assert_eq!(
            restored.get("saturatedFat").and_then(|v| v.as_f64()),
            Some(0.1)
        );
    }

    #[test]
    fn normalizes_case_insensitive_micro_and_macro_aliases() {
        let raw = json!({
            "name": "Bar",
            "calories": 210,
            "protein": 12,
            "carbs": 24,
            "fats": 8,
            "Dietary Fiber": 7.2,
            "Sugars": 5.1,
            "Added Sugars": 3.0,
            "Saturated Fat": 2.4,
            "micros": {
                "Sodium": 195,
                "Vitamin D": 4.5,
                "VITAMIN_B12": 1.8
            }
        });
        let norm = normalize_nutrition_object(&raw, "f1");
        assert_eq!(norm.get("fiber").and_then(|v| v.as_f64()), Some(7.2));
        assert_eq!(norm.get("sugar").and_then(|v| v.as_f64()), Some(5.1));
        assert_eq!(norm.get("addedSugar").and_then(|v| v.as_f64()), Some(3.0));
        assert_eq!(norm.get("saturatedFat").and_then(|v| v.as_f64()), Some(2.4));
        assert_eq!(norm.get("netCarbs").and_then(|v| v.as_f64()), Some(16.8));
        assert_eq!(
            norm.pointer("/micros/sodium").and_then(|v| v.as_f64()),
            Some(195.0)
        );
        assert_eq!(
            norm.pointer("/micros/vitd").and_then(|v| v.as_f64()),
            Some(4.5)
        );
        assert_eq!(
            norm.pointer("/micros/vitb12").and_then(|v| v.as_f64()),
            Some(1.8)
        );
    }

    #[test]
    fn usda_handles_detail_schema_vit_a_vit_d_and_expanded_ids() {
        let detail = json!({
            "description": "FORTIFIED MILK",
            "servingSize": 100,
            "servingSizeUnit": "ml",
            "foodNutrients": [
                { "nutrient": { "id": 1008 }, "amount": 61 },
                { "nutrient": { "id": 1003 }, "amount": 3.2 },
                { "nutrient": { "id": 1005 }, "amount": 5.0 },
                { "nutrient": { "id": 1004 }, "amount": 3.3 },
                { "nutrient": { "id": 1079 }, "amount": 0.0 },
                { "nutrient": { "id": 2000 }, "amount": 5.0 },
                { "nutrient": { "id": 1235 }, "amount": 0.0 },
                { "nutrient": { "id": 1258 }, "amount": 1.9 },
                { "nutrient": { "id": 1104 }, "amount": 200.0 },
                { "nutrient": { "id": 1106 }, "amount": 46.0 },
                { "nutrient": { "id": 1110 }, "amount": 52.0 },
                { "nutrient": { "id": 1114 }, "amount": 1.3 },
                { "nutrient": { "id": 1176 }, "amount": 2.1 },
                { "nutrient": { "id": 1100 }, "amount": 34.0 },
                { "nutrient": { "id": 1096 }, "amount": 0.5 },
                { "nutrient": { "id": 1102 }, "amount": 4.8 }
            ]
        });
        let f = normalize_usda_nutrients(&detail, "usda1");
        assert_eq!(f.pointer("/micros/vita").and_then(|v| v.as_f64()), Some(46.0));
        assert_eq!(f.pointer("/micros/vitd").and_then(|v| v.as_f64()), Some(1.3));
        assert_eq!(f.pointer("/micros/biotin").and_then(|v| v.as_f64()), Some(2.1));
        assert_eq!(f.pointer("/micros/iodine").and_then(|v| v.as_f64()), Some(34.0));
        assert_eq!(f.pointer("/micros/chromium").and_then(|v| v.as_f64()), Some(0.5));
        assert_eq!(f.pointer("/micros/molybdenum").and_then(|v| v.as_f64()), Some(4.8));
        assert_eq!(f.get("sugar").and_then(|v| v.as_f64()), Some(5.0));
        assert_eq!(f.get("saturatedFat").and_then(|v| v.as_f64()), Some(1.9));

        // Fallback when only IU (1104 / 1110) are present:
        let iu_only = json!({
            "description": "EGG",
            "foodNutrients": [
                { "nutrientId": 1104, "value": 500.0 },
                { "nutrientId": 1110, "value": 80.0 }
            ]
        });
        let f2 = normalize_usda_nutrients(&iu_only, "usda2");
        assert_eq!(f2.pointer("/micros/vita").and_then(|v| v.as_f64()), Some(150.0));
        assert_eq!(f2.pointer("/micros/vitd").and_then(|v| v.as_f64()), Some(2.0));
    }

    #[test]
    fn off_extracts_secondary_macros_salt_fallback_and_explicit_units() {
        let prod = json!({
            "code": "1234567890123",
            "product_name": "Oat Crisps",
            "nutriments": {
                "energy-kcal_100g": 420,
                "proteins_100g": 11.2,
                "carbohydrates_100g": 64.0,
                "fat_100g": 12.5,
                "fiber_100g": 9.4,
                "sugars_100g": 8.2,
                "added-sugars_100g": 6.0,
                "saturated-fat_100g": 1.8,
                "salt_100g": 1.25,
                "calcium_100g": 120,
                "calcium_unit": "mg",
                "vitamin-d_100g": 2.5,
                "vitamin-d_unit": "µg"
            }
        });
        let f = food_from_open_food_facts_product(&prod, "1234567890123");
        assert_eq!(f.get("fiber").and_then(|v| v.as_f64()), Some(9.4));
        assert_eq!(f.get("sugar").and_then(|v| v.as_f64()), Some(8.2));
        assert_eq!(f.get("addedSugar").and_then(|v| v.as_f64()), Some(6.0));
        assert_eq!(f.get("saturatedFat").and_then(|v| v.as_f64()), Some(1.8));
        assert_eq!(f.get("netCarbs").and_then(|v| v.as_f64()), Some(54.6));
        // 1.25 g salt * 0.4 = 0.5 g sodium = 500 mg
        assert_eq!(f.pointer("/micros/sodium").and_then(|v| v.as_f64()), Some(500.0));
        assert_eq!(f.pointer("/micros/calcium").and_then(|v| v.as_f64()), Some(120.0));
        assert_eq!(f.pointer("/micros/vitd").and_then(|v| v.as_f64()), Some(2.5));
    }

    #[test]
    fn portion_options_include_oz_and_fl_oz() {
        let g_opts = build_portion_options(&json!({ "servingSize": 100, "servingUnit": "g" }));
        assert!(g_opts.iter().any(|o| o.id == "oz" && (o.size - 28.3495).abs() < 1e-4));

        let ml_opts = build_portion_options(&json!({ "servingSize": 100, "servingUnit": "ml" }));
        assert!(ml_opts.iter().any(|o| o.id == "fl oz" && (o.size - 29.5735).abs() < 1e-4));
    }

    #[test]
    fn label_reading_warns_on_impossible_fiber_and_sat_fat() {
        let bad = check_label_reading(&json!({
            "readable": true,
            "servingSize": 50,
            "servingUnit": "g",
            "calories": 200,
            "protein": 10,
            "carbs": 12,
            "fats": 12,
            "fiber": 15,
            "saturatedFat": 14
        }))
        .unwrap();
        assert!(bad.warnings.iter().any(|w| w.contains("fiber")));
        assert!(bad.warnings.iter().any(|w| w.contains("Saturated fat")));
        assert_eq!(bad.prefill.fiber, Some(15.0));
        assert_eq!(bad.prefill.saturated_fat, Some(14.0));
    }

    #[test]
    fn compute_targets_preserves_baseline_clamps_overflow_and_supports_diet_styles() {
        // Exact setup.test.cjs baseline
        let base = compute_targets(&TargetInput {
            sex: "female".to_string(),
            age: 30.0,
            height_cm: 165.0,
            weight_lbs: 60.0 * LB_PER_KG,
            activity: "moderate".to_string(),
            goal: "recomp".to_string(),
            diet_style: "balanced".to_string(),
        });
        assert_eq!(base.bmr, 1320);
        assert_eq!(base.tdee, 2046);
        assert_eq!(base.calories, 1739);
        assert_eq!(base.protein, 132);
        assert_eq!(base.fats, 46);
        assert_eq!(base.carbs, 199);

        // Aggressive cut on high body weight: must NEVER overflow calories
        let heavy = compute_targets(&TargetInput {
            sex: "female".to_string(),
            age: 55.0,
            height_cm: 158.0,
            weight_lbs: 320.0,
            activity: "sedentary".to_string(),
            goal: "aggressive".to_string(),
            diet_style: "balanced".to_string(),
        });
        assert!(4 * heavy.protein + 9 * heavy.fats <= heavy.calories);
        assert!(heavy.carbs >= 0);

        // Keto keeps carbs <= 35g
        let keto = compute_targets(&TargetInput {
            sex: "male".to_string(),
            age: 30.0,
            height_cm: 180.0,
            weight_lbs: 180.0,
            activity: "moderate".to_string(),
            goal: "maintenance".to_string(),
            diet_style: "keto".to_string(),
        });
        assert!(keto.carbs <= 35);
        assert_eq!(keto.diet_style, "keto");
        assert!(4 * keto.protein + 9 * keto.fats <= keto.calories);
    }

    #[test]
    fn goal_calorie_multiplier_covers_all_cutting_maintenance_and_bulking_presets() {
        let ordered = [
            ("aggressive", 0.75),
            ("moderate_loss", 0.80),
            ("recomp", 0.85),
            ("mild_cut", 0.90),
            ("maintenance", 1.00),
            ("reverse_diet", 1.03),
            ("slow_bulk", 1.05),
            ("lean_bulk", 1.10),
            ("bulk", 1.15),
            ("aggressive_bulk", 1.20),
        ];
        let mut prev_cal = 0;
        for (goal, expected) in ordered {
            assert!((goal_calorie_multiplier(goal) - expected).abs() < 1e-9, "mismatch for {goal}");
            let out = compute_targets(&TargetInput {
                sex: "male".to_string(),
                age: 28.0,
                height_cm: 178.0,
                weight_lbs: 170.0,
                activity: "moderate".to_string(),
                goal: goal.to_string(),
                diet_style: "balanced".to_string(),
            });
            assert!(out.calories > prev_cal, "calories must strictly increase for {goal}");
            assert!(4 * out.protein + 9 * out.fats <= out.calories);
            prev_cal = out.calories;
        }
    }

    #[test]
    fn food_icon_preserves_legacy_tuples_and_maps_global_categories_and_dishes() {
        // Exact 8 tuples from tests/redesign.test.cjs
        assert_eq!(food_icon(&json!({ "name": "Rolled Oats (Dry)", "type": "Grain" })), ["fa-wheat-awn", "grain"]);
        assert_eq!(food_icon(&json!({ "name": "Greek yogurt, plain" })), ["fa-cheese", "dairy"]);
        assert_eq!(food_icon(&json!({ "name": "Peanut butter, creamy" })), ["fa-seedling", "nuts"]);
        assert_eq!(food_icon(&json!({ "name": "Nutella", "type": "Open Food Facts" })), ["fa-cookie", "sweet"]);
        assert_eq!(food_icon(&json!({ "name": "Chicken salad" })), ["fa-drumstick-bite", "meat"]);
        assert_eq!(food_icon(&json!({ "name": "Grilled salmon 150 g, rice", "type": "AI estimate" })), ["fa-wand-magic-sparkles", "ai"]);
        assert_eq!(food_icon(&json!({ "name": "Quick add", "type": "Quick Add" })), ["fa-bolt", "quick"]);
        assert_eq!(food_icon(&json!({ "name": "Mystery product", "type": "Open Food Facts" })), ["fa-basket-shopping", "pack"]);

        // New types & hot/cold beverages
        assert_eq!(food_icon(&json!({ "name": "Chicken Biryani", "type": "Mixed Dish" })), ["fa-bowl-food", "meal"]);
        assert_eq!(food_icon(&json!({ "name": "Gulab Jamun", "type": "Sweet" })), ["fa-cookie", "sweet"]);
        assert_eq!(food_icon(&json!({ "name": "Masala Chai", "type": "Beverage" })), ["fa-mug-hot", "drink"]);
        assert_eq!(food_icon(&json!({ "name": "Mango Lassi", "type": "Beverage" })), ["fa-glass-water", "drink"]);

        // Untyped Indian/world dish keywords + paneer collision safety
        assert_eq!(food_icon(&json!({ "name": "Roti" })), ["fa-bread-slice", "grain"]);
        assert_eq!(food_icon(&json!({ "name": "Paneer Tikka" })), ["fa-cheese", "dairy"]);
        assert_eq!(food_icon(&json!({ "name": "Paneer Bhurji" })), ["fa-cheese", "dairy"]);
        assert_eq!(food_icon(&json!({ "name": "Dal Tadka" })), ["fa-carrot", "veg"]);
        assert_eq!(food_icon(&json!({ "name": "Gulab Jamun" })), ["fa-cookie", "sweet"]);
        assert_eq!(food_icon(&json!({ "name": "Pho Bo" })), ["fa-bowl-food", "meal"]);
    }

    #[test]
    fn indian_off_parser_handles_missing_kcal_serving_strings_and_auto_tags_india() {
        // Real Pintola Organic Peanut Butter (8908010900087): OFF India has P/C/F but missing energy
        let pintola = food_from_open_food_facts_product(
            &json!({
                "code": "8908010900087",
                "product_name": "PINTOLA ORGANIC PEANUT BUTTER",
                "brands": "PINTOLA",
                "serving_size": "2 tbsp (32g)",
                "nutriments": {
                    "proteins_100g": 30.0,
                    "carbohydrates_100g": 18.0,
                    "fat_100g": 49.0,
                    "fiber_100g": 9.0,
                    "sugars_100g": 3.0,
                    "saturated-fat_100g": 7.0
                }
            }),
            "8908010900087",
        );
        assert_eq!(pintola.get("missingNutrition"), Some(&json!(false)));
        assert_eq!(pintola.get("calories"), Some(&json!(633))); // 4*30 + 4*18 + 9*49
        assert_eq!(pintola.get("name"), Some(&json!("Pintola Organic Peanut Butter")));
        assert_eq!(pintola.get("brand"), Some(&json!("Pintola")));
        assert_eq!(pintola.get("servingQuantity"), Some(&json!(32.0)));
        assert_eq!(pintola.get("region"), Some(&json!("Indian")));
        assert_eq!(pintola.get("cuisine"), Some(&json!("Indian")));
        assert_eq!(
            pintola.get("sourceUrl"),
            Some(&json!("https://in.openfoodfacts.org/product/8908010900087"))
        );

        // Serving-only Indian product (only _serving nutriments + ml serving_size string)
        let lassi = food_from_open_food_facts_product(
            &json!({
                "code": "8901262153607",
                "product_name": "Amul High Protein Plain Lassi",
                "brands": "Amul",
                "serving_size": "1 pack (200 ml)",
                "nutriments": {
                    "energy-kcal_serving": 108.0,
                    "proteins_serving": 15.0,
                    "carbohydrates_serving": 9.0,
                    "fat_serving": 1.2
                }
            }),
            "8901262153607",
        );
        assert_eq!(lassi.get("missingNutrition"), Some(&json!(false)));
        assert_eq!(lassi.get("calories"), Some(&json!(54))); // 108 / 2
        assert_eq!(lassi.get("protein"), Some(&json!(7.5)));
        assert_eq!(lassi.get("servingUnit"), Some(&json!("ml")));
        assert_eq!(lassi.get("servingQuantity"), Some(&json!(200.0)));

        // Single-serve pack fallback from `quantity` ("45gm") when `serving_size` is empty
        let parle = food_from_open_food_facts_product(
            &json!({
                "code": "8901719134845",
                "product_name": "Parle-G Biscuit",
                "brands": "Parle",
                "quantity": "45gm",
                "nutriments": {
                    "energy-kj_100g": 1882.8,
                    "proteins_100g": 7.0,
                    "carbohydrates_100g": 78.4,
                    "fat_100g": 11.8
                }
            }),
            "8901719134845",
        );
        assert_eq!(parle.get("calories"), Some(&json!(450)));
        assert_eq!(parle.get("servingQuantity"), Some(&json!(45.0)));
        assert_eq!(parle.get("servingLabel"), Some(&json!("45gm")));

        // Empty nutriments still reports missingNutrition: true
        let empty = food_from_open_food_facts_product(
            &json!({
                "code": "8904043926315",
                "product_name": "Unpolished Moong Dal",
                "brands": "Tata Sampann",
                "nutriments": {}
            }),
            "8904043926315",
        );
        assert_eq!(empty.get("missingNutrition"), Some(&json!(true)));
        assert_eq!(empty.get("region"), Some(&json!("Indian")));
    }

    #[test]
    fn indian_household_portions_apply_to_indian_foods_without_affecting_non_indian_foods() {
        // Non-Indian Nutella keeps exact 3 options
        let nutella_opts = build_portion_options(&json!({
            "name": "Nutella",
            "servingSize": 100,
            "servingUnit": "g",
            "servingQuantity": 15,
            "servingLabel": "15 g"
        }));
        assert_eq!(
            nutella_opts.iter().map(|o| o.id.as_str()).collect::<Vec<_>>(),
            vec!["serving", "unit", "oz"]
        );

        // Indian curry ("Butter Chicken") gets katori & bowl, NOT tbsp/tsp!
        let butter_chicken_opts = build_portion_options(&json!({
            "name": "Butter Chicken (Murgh Makhani)",
            "type": "Mixed Dish",
            "region": "Indian",
            "cuisine": "Indian",
            "servingSize": 100,
            "servingUnit": "g"
        }));
        let bc_ids: Vec<&str> = butter_chicken_opts.iter().map(|o| o.id.as_str()).collect();
        assert!(bc_ids.contains(&"katori"));
        assert!(bc_ids.contains(&"bowl"));
        assert!(!bc_ids.contains(&"tbsp"));

        // Indian flatbread with servingLabel "1 roti (35 g)" stays piece-focused (no katori)
        let roti_opts = build_portion_options(&json!({
            "name": "Roti / Chapati",
            "type": "Grain",
            "region": "Indian",
            "cuisine": "Indian",
            "servingSize": 100,
            "servingUnit": "g",
            "servingQuantity": 35,
            "servingLabel": "1 roti (35 g)"
        }));
        let roti_ids: Vec<&str> = roti_opts.iter().map(|o| o.id.as_str()).collect();
        assert!(!roti_ids.contains(&"katori"));

        // Indian fat/condiment (Ghee) gets tbsp & tsp
        let ghee_opts = build_portion_options(&json!({
            "name": "Desi Ghee",
            "type": "Fats/Oils",
            "region": "Indian",
            "cuisine": "Indian",
            "servingSize": 100,
            "servingUnit": "g"
        }));
        let ghee_ids: Vec<&str> = ghee_opts.iter().map(|o| o.id.as_str()).collect();
        assert!(ghee_ids.contains(&"tbsp"));
        assert!(ghee_ids.contains(&"tsp"));

        // Indian beverage (ml) gets glass & cup
        let milk_opts = build_portion_options(&json!({
            "name": "Amul Taaza Toned Milk",
            "type": "Dairy/Eggs",
            "region": "Indian",
            "cuisine": "Indian",
            "servingSize": 100,
            "servingUnit": "ml",
            "servingQuantity": 180,
            "servingLabel": "1 pack (180 ml)"
        }));
        let milk_ids: Vec<&str> = milk_opts.iter().map(|o| o.id.as_str()).collect();
        assert!(milk_ids.contains(&"glass"));
        assert!(milk_ids.contains(&"cup"));
    }

    #[test]
    fn fssai_label_reading_supports_kj_and_british_fibre_spelling() {
        let reading = check_label_reading(&json!({
            "readable": true,
            "name": "Aashirvaad Shudh Chakki Atta",
            "brand": "ITC",
            "basis": "100g",
            "servingSize": 100,
            "servingUnit": "g",
            "energyKj": 1544.0,
            "protein": 10.8,
            "carbohydrates": 77.4,
            "totalFat": 1.8,
            "dietaryFibre": 11.1,
            "totalSugars": 5.6
        }))
        .unwrap();
        assert_eq!(reading.prefill.calories, 369);
        assert_eq!(reading.prefill.fiber, Some(11.1));
        assert_eq!(reading.prefill.sugar, Some(5.6));
        assert!(reading.warnings.is_empty());
    }

    #[test]
    fn off_and_usda_convert_non_metric_serving_units_and_strip_bogus_spoon_labels() {
        // 1 tsp with serving_quantity: 1 and serving_quantity_unit: "tsp" MUST map to 5 g (NOT 1 g!)
        let pb_tsp = food_from_open_food_facts_product(
            &json!({
                "code": "0717273501560",
                "product_name": "American Garden Peanut Butter Creamy",
                "brands": "American Garden",
                "serving_size": "1 tsp",
                "serving_quantity": 1,
                "serving_quantity_unit": "tsp",
                "nutriments": {
                    "energy-kcal_100g": 594,
                    "proteins_100g": 21.9,
                    "carbohydrates_100g": 25.0,
                    "fat_100g": 46.9,
                    "fiber_100g": 6.2
                }
            }),
            "0717273501560",
        );
        assert_eq!(pb_tsp.get("servingQuantity"), Some(&json!(5.0)));
        assert_eq!(pb_tsp.get("servingUnit"), Some(&json!("g")));
        let default_pb = default_portion_food(&pb_tsp);
        assert_eq!(default_pb.get("calories"), Some(&json!(30))); // 594 * 5 / 100 = 29.7 -> 30 kcal (NEVER 2 kcal!)

        // Same case with empty serving_quantity_unit and serving_quantity: 1 for "1 tsp"
        let pb_tsp_empty_unit = food_from_open_food_facts_product(
            &json!({
                "code": "0717273501560",
                "product_name": "Peanut Butter Creamy",
                "serving_size": "1 tsp",
                "serving_quantity": 1,
                "nutriments": {
                    "energy-kcal_100g": 594,
                    "proteins_100g": 22.0,
                    "carbohydrates_100g": 25.0,
                    "fat_100g": 47.0
                }
            }),
            "0717273501560",
        );
        assert_eq!(pb_tsp_empty_unit.get("servingQuantity"), Some(&json!(5.0)));

        // Bogus "1 tsp (100 g)" serving label gets stripped
        let bogus_lbl = food_from_open_food_facts_product(
            &json!({
                "code": "0012345678905",
                "product_name": "Chocolate Spread",
                "serving_size": "1 tsp (100 g)",
                "serving_quantity": 100,
                "nutriments": {
                    "energy-kcal_100g": 540,
                    "proteins_100g": 6.0,
                    "carbohydrates_100g": 58.0,
                    "fat_100g": 31.0
                }
            }),
            "0012345678905",
        );
        assert_eq!(bogus_lbl.get("servingLabel"), Some(&json!("")));

        // USDA Branded with non-metric servingSizeUnit: "tbsp" or "oz" converts accurately
        let usda_oz = food_from_usda_branded(
            &json!({
                "description": "CREAMY PEANUT BUTTER",
                "brandName": "AMERICAN GARDEN",
                "servingSize": 1,
                "servingSizeUnit": "tbsp",
                "householdServingFullText": "1 tbsp",
                "foodNutrients": [
                    { "nutrientId": 1008, "value": 594.0 },
                    { "nutrientId": 1003, "value": 21.9 },
                    { "nutrientId": 1005, "value": 25.0 },
                    { "nutrientId": 1004, "value": 46.9 }
                ]
            }),
            "0717273501560",
            "usda_pb",
        );
        assert_eq!(usda_oz.get("servingSize"), Some(&json!(15.0)));
        assert_eq!(usda_oz.get("servingUnit"), Some(&json!("g")));
        assert_eq!(usda_oz.get("calories"), Some(&json!(89))); // 594 * 15 / 100 = 89.1 -> 89 kcal

        // USDA with 0 kcal nutrient 1008 falls back to Atwater/labelNutrients
        let usda_zero_cal = normalize_usda_nutrients(
            &json!({
                "description": "Roasted Peanuts",
                "servingSize": 100,
                "servingSizeUnit": "g",
                "foodNutrients": [
                    { "nutrientId": 1008, "value": 0.0 },
                    { "nutrientId": 1003, "value": 25.0 },
                    { "nutrientId": 1005, "value": 16.0 },
                    { "nutrientId": 1004, "value": 50.0 },
                    { "nutrientId": 1079, "value": 8.0 }
                ]
            }),
            "usda_zero",
        );
        assert_eq!(usda_zero_cal.get("calories"), Some(&json!(598)));
    }

    #[test]
    fn off_runtime_guards_repair_or_reject_corrupt_calories_and_macros() {
        // 1. Corrupt crowdsourced peanut butter (cal=9, P=79, C=8, F=15) -> rejected via missingNutrition: true
        let corrupt_pb = food_from_open_food_facts_product(
            &json!({
                "code": "0717273501560",
                "product_name": "American Garden Peanut Butter Creamy",
                "serving_size": "30 g",
                "nutriments": {
                    "energy-kcal_100g": 9,
                    "proteins_100g": 79,
                    "carbohydrates_100g": 8,
                    "fat_100g": 15
                }
            }),
            "0717273501560",
        );
        assert_eq!(corrupt_pb.get("missingNutrition"), Some(&json!(true)));

        // 2. Per-serving typed into _100g (190 kcal, 7P, 8C, 16F for 2 tbsp 32 g) -> auto-scaled to per-100g
        let per_srv_pb = food_from_open_food_facts_product(
            &json!({
                "code": "0037600106245",
                "product_name": "Creamy Peanut Butter",
                "serving_size": "2 tbsp (32 g)",
                "nutriments": {
                    "energy-kcal_100g": 190,
                    "energy-kcal_serving": 190,
                    "proteins_100g": 7,
                    "carbohydrates_100g": 8,
                    "fat_100g": 16,
                    "fiber_100g": 2
                }
            }),
            "0037600106245",
        );
        assert_eq!(per_srv_pb.get("missingNutrition"), Some(&json!(false)));
        assert_eq!(per_srv_pb.get("calories"), Some(&json!(594)));
        assert_eq!(per_srv_pb.get("protein"), Some(&json!(21.9)));
        assert_eq!(per_srv_pb.get("fats"), Some(&json!(50.0)));

        // 3. kJ accidentally typed into energy-kcal_100g (2485 -> 594 kcal)
        let kj_in_kcal = food_from_open_food_facts_product(
            &json!({
                "code": "0011111111116",
                "product_name": "Roasted Almond Butter",
                "nutriments": {
                    "energy-kcal_100g": 2485,
                    "proteins_100g": 21.0,
                    "carbohydrates_100g": 19.0,
                    "fat_100g": 50.0,
                    "fiber_100g": 10.0
                }
            }),
            "0011111111116",
        );
        assert_eq!(kj_in_kcal.get("calories"), Some(&json!(594)));

        // 4. Double-divided kJ / severe Atwater-low calorie typo (25 kcal vs 105 kcal macros)
        let double_div = food_from_open_food_facts_product(
            &json!({
                "code": "9310000000001",
                "product_name": "Greek Style Yoghurt",
                "nutriments": {
                    "energy-kcal_100g": 25.2,
                    "proteins_100g": 5.5,
                    "carbohydrates_100g": 5.0,
                    "fat_100g": 7.0
                }
            }),
            "9310000000001",
        );
        assert_eq!(double_div.get("calories"), Some(&json!(105)));

        // 5. energy-kcal_100g == 0 despite real macros -> Atwater repair
        let zero_kcal_bug = food_from_open_food_facts_product(
            &json!({
                "code": "0022222222222",
                "product_name": "Whole Wheat Pasta",
                "nutriments": {
                    "energy-kcal_100g": 0,
                    "proteins_100g": 13.0,
                    "carbohydrates_100g": 72.0,
                    "fat_100g": 2.0,
                    "fiber_100g": 8.0
                }
            }),
            "0022222222222",
        );
        assert_eq!(zero_kcal_bug.get("calories"), Some(&json!(342)));

        // 6. Legitimate Stevia / Erythritol zero-cal sweetener & Belgian Beer alcohol remain untouched
        let stevia = food_from_open_food_facts_product(
            &json!({
                "code": "3329757002998",
                "product_name": "Pure Via Stevia Sweetener",
                "nutriments": {
                    "energy-kcal_100g": 2,
                    "proteins_100g": 0,
                    "carbohydrates_100g": 99,
                    "fat_100g": 0
                }
            }),
            "3329757002998",
        );
        assert_eq!(stevia.get("calories"), Some(&json!(2)));

        let beer = food_from_open_food_facts_product(
            &json!({
                "code": "3080216049632",
                "product_name": "Grimbergen Blonde Beer",
                "nutriments": {
                    "energy-kcal_100g": 54,
                    "proteins_100g": 0.6,
                    "carbohydrates_100g": 3.7,
                    "fat_100g": 0.1
                }
            }),
            "3080216049632",
        );
        assert_eq!(beer.get("calories"), Some(&json!(54)));
    }

    #[test]
    fn v360_live_submacro_sodium_and_false_exemption_guards() {
        // 1. Sub-macro clamping: per-bottle sugars (44g) > per-100ml carbs (12.9g) & satFat (5g) > fat (3.4g)
        let clamped = food_from_open_food_facts_product(
            &json!({
                "code": "6281007034067",
                "product_name": "Almarai Laban",
                "nutriments": {
                    "energy-kcal_100g": 62,
                    "proteins_100g": 3.2,
                    "carbohydrates_100g": 4.6,
                    "sugars_100g": 12.0,
                    "added-sugars_100g": 8.0,
                    "fat_100g": 3.4,
                    "saturated-fat_100g": 5.0
                }
            }),
            "6281007034067",
        );
        assert_eq!(clamped.get("sugar"), Some(&json!(4.6)));
        assert_eq!(clamped.get("addedSugar"), Some(&json!(4.6)));
        assert_eq!(clamped.get("saturatedFat"), Some(&json!(3.4)));

        // 2. Live sodium sanity: Horlicks 29.6g sodium_100g (29,600mg) -> 296mg; Yogurt 21g -> 21mg; Sea Salt 40g -> 39,340mg; Soy Sauce 6.4g -> 6,400mg preserved
        let horlicks = food_from_open_food_facts_product(
            &json!({
                "code": "8901571000036",
                "product_name": "Horlicks Chocolate Delight",
                "nutriments": {
                    "energy-kcal_100g": 370,
                    "proteins_100g": 10,
                    "carbohydrates_100g": 78,
                    "fat_100g": 2,
                    "sodium_100g": 29.6
                }
            }),
            "8901571000036",
        );
        assert_eq!(
            horlicks.get("micros").and_then(|m| m.get("sodium")),
            Some(&json!(296.0))
        );

        let yogurt = food_from_open_food_facts_product(
            &json!({
                "code": "8904083302063",
                "product_name": "Milky Mist Yogurt",
                "nutriments": {
                    "energy-kcal_100g": 104,
                    "proteins_100g": 3.6,
                    "carbohydrates_100g": 15.3,
                    "fat_100g": 3.1,
                    "sodium_100g": 21.0
                }
            }),
            "8904083302063",
        );
        assert_eq!(
            yogurt.get("micros").and_then(|m| m.get("sodium")),
            Some(&json!(21.0))
        );

        let sea_salt = food_from_open_food_facts_product(
            &json!({
                "code": "3245390028594",
                "product_name": "Pure Sea Salt",
                "nutriments": { "energy-kcal_100g": 0, "salt_100g": 100.0 }
            }),
            "3245390028594",
        );
        assert_eq!(
            sea_salt.get("micros").and_then(|m| m.get("sodium")),
            Some(&json!(39340.0))
        );

        let soy = food_from_open_food_facts_product(
            &json!({
                "code": "4901515003783",
                "product_name": "Kikkoman Soy Sauce",
                "nutriments": {
                    "energy-kcal_100g": 77,
                    "proteins_100g": 10,
                    "carbohydrates_100g": 3.2,
                    "fat_100g": 0,
                    "sodium_100g": 6.4
                }
            }),
            "4901515003783",
        );
        assert_eq!(
            soy.get("micros").and_then(|m| m.get("sodium")),
            Some(&json!(6400.0))
        );

        // 3. Ginger Ale must NOT be falsely treated as alcohol; No Added Sugar PB must NOT be falsely treated as polyol
        let ginger_ale = food_from_open_food_facts_product(
            &json!({
                "code": "07811801",
                "product_name": "Canada Dry Ginger Ale",
                "nutriments": {
                    "energy-kcal_100g": 100,
                    "proteins_100g": 0,
                    "carbohydrates_100g": 10,
                    "fat_100g": 0
                }
            }),
            "07811801",
        );
        assert_eq!(ginger_ale.get("calories"), Some(&json!(40)));

        let no_sug_pb = food_from_open_food_facts_product(
            &json!({
                "code": "6001069033569",
                "product_name": "Yum Yum No Added Sugar Peanut Butter",
                "nutriments": {
                    "energy-kcal_100g": 300,
                    "proteins_100g": 28,
                    "carbohydrates_100g": 14,
                    "fat_100g": 50,
                    "fiber_100g": 9
                }
            }),
            "6001069033569",
        );
        assert_eq!(no_sug_pb.get("calories"), Some(&json!(600)));

        // 4. USDA sub-macro & sodium bounds
        let usda_bad = normalize_usda_nutrients(
            &json!({
                "description": "Rolled Oats Plain",
                "servingSize": 100,
                "servingSizeUnit": "g",
                "foodNutrients": [
                    { "nutrientId": 1008, "value": 380 },
                    { "nutrientId": 1003, "value": 13 },
                    { "nutrientId": 1005, "value": 66 },
                    { "nutrientId": 1004, "value": 7 },
                    { "nutrientId": 2000, "value": 90 },
                    { "nutrientId": 1258, "value": 15 },
                    { "nutrientId": 1093, "value": 9500 }
                ]
            }),
            "u_oats",
        );
        assert_eq!(usda_bad.get("sugar"), Some(&json!(66.0)));
        assert_eq!(usda_bad.get("saturatedFat"), Some(&json!(7.0)));
        assert_eq!(
            usda_bad.get("micros").and_then(|m| m.get("sodium")),
            Some(&json!(9.5))
        );
    }
}

