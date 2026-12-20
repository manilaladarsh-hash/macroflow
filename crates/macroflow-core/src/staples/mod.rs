// MacroFlow — Rust Nutrient Reference & Global Staple Food Database
// Zero-duplicate staple database with USDA/IFCT/FAO-verified micronutrients, fiber, sugar, saturated fat, and household servings.

use crate::json::{Map, Number, Value};

#[derive(Debug, Clone)]
pub struct MicronutrientDef {
    pub id: &'static str,
    pub name: &'static str,
    pub unit: &'static str,
    pub category: &'static str,
    pub target_key: &'static str,
    pub color: &'static str,
    pub is_limit: bool,
}

impl MicronutrientDef {
    pub fn to_value(&self) -> Value {
        let mut m = Map::new();
        m.insert("id".to_string(), Value::String(self.id.to_string()));
        m.insert("name".to_string(), Value::String(self.name.to_string()));
        m.insert("unit".to_string(), Value::String(self.unit.to_string()));
        m.insert("category".to_string(), Value::String(self.category.to_string()));
        m.insert("targetKey".to_string(), Value::String(self.target_key.to_string()));
        m.insert("color".to_string(), Value::String(self.color.to_string()));
        if self.is_limit {
            m.insert("isLimit".to_string(), Value::Bool(true));
        }
        Value::Object(m)
    }
}

pub const MICRONUTRIENT_DEFS: [MicronutrientDef; 26] = [
    MicronutrientDef {
        id: "vita",
        name: "Vitamin A",
        unit: "mcg",
        category: "Fat-Soluble Vitamins",
        target_key: "vita",
        color: "bg-emerald-500",
        is_limit: false,
    },
    MicronutrientDef {
        id: "vitd",
        name: "Vitamin D",
        unit: "mcg",
        category: "Fat-Soluble Vitamins",
        target_key: "vitd",
        color: "bg-yellow-400",
        is_limit: false,
    },
    MicronutrientDef {
        id: "vite",
        name: "Vitamin E",
        unit: "mg",
        category: "Fat-Soluble Vitamins",
        target_key: "vite",
        color: "bg-orange-400",
        is_limit: false,
    },
    MicronutrientDef {
        id: "vitk",
        name: "Vitamin K",
        unit: "mcg",
        category: "Fat-Soluble Vitamins",
        target_key: "vitk",
        color: "bg-teal-500",
        is_limit: false,
    },
    MicronutrientDef {
        id: "vitc",
        name: "Vitamin C",
        unit: "mg",
        category: "Water-Soluble Vitamins",
        target_key: "vitc",
        color: "bg-green-400",
        is_limit: false,
    },
    MicronutrientDef {
        id: "thiamin",
        name: "Thiamin (B1)",
        unit: "mg",
        category: "Water-Soluble Vitamins",
        target_key: "thiamin",
        color: "bg-sky-400",
        is_limit: false,
    },
    MicronutrientDef {
        id: "riboflavin",
        name: "Riboflavin (B2)",
        unit: "mg",
        category: "Water-Soluble Vitamins",
        target_key: "riboflavin",
        color: "bg-blue-400",
        is_limit: false,
    },
    MicronutrientDef {
        id: "niacin",
        name: "Niacin (B3)",
        unit: "mg",
        category: "Water-Soluble Vitamins",
        target_key: "niacin",
        color: "bg-purple-400",
        is_limit: false,
    },
    MicronutrientDef {
        id: "pantothenic",
        name: "Pantothenic Acid (B5)",
        unit: "mg",
        category: "Water-Soluble Vitamins",
        target_key: "pantothenic",
        color: "bg-pink-400",
        is_limit: false,
    },
    MicronutrientDef {
        id: "vitb6",
        name: "Vitamin B6",
        unit: "mg",
        category: "Water-Soluble Vitamins",
        target_key: "vitb6",
        color: "bg-red-400",
        is_limit: false,
    },
    MicronutrientDef {
        id: "biotin",
        name: "Biotin (B7)",
        unit: "mcg",
        category: "Water-Soluble Vitamins",
        target_key: "biotin",
        color: "bg-amber-400",
        is_limit: false,
    },
    MicronutrientDef {
        id: "folate",
        name: "Folate (B9)",
        unit: "mcg DFE",
        category: "Water-Soluble Vitamins",
        target_key: "folate",
        color: "bg-teal-400",
        is_limit: false,
    },
    MicronutrientDef {
        id: "vitb12",
        name: "Vitamin B12",
        unit: "mcg",
        category: "Water-Soluble Vitamins",
        target_key: "vitb12",
        color: "bg-cyan-400",
        is_limit: false,
    },
    MicronutrientDef {
        id: "calcium",
        name: "Calcium",
        unit: "mg",
        category: "Essential Macrominerals",
        target_key: "calcium",
        color: "bg-cyan-500",
        is_limit: false,
    },
    MicronutrientDef {
        id: "magnesium",
        name: "Magnesium",
        unit: "mg",
        category: "Essential Macrominerals",
        target_key: "magnesium",
        color: "bg-sky-500",
        is_limit: false,
    },
    MicronutrientDef {
        id: "phosphorus",
        name: "Phosphorus",
        unit: "mg",
        category: "Essential Macrominerals",
        target_key: "phosphorus",
        color: "bg-indigo-500",
        is_limit: false,
    },
    MicronutrientDef {
        id: "potassium",
        name: "Potassium",
        unit: "mg",
        category: "Essential Macrominerals",
        target_key: "potassium",
        color: "bg-fuchsia-500",
        is_limit: false,
    },
    MicronutrientDef {
        id: "sodium",
        name: "Sodium",
        unit: "mg",
        category: "Essential Macrominerals",
        target_key: "sodium",
        color: "bg-blue-500",
        is_limit: true,
    },
    MicronutrientDef {
        id: "iron",
        name: "Iron",
        unit: "mg",
        category: "Essential Trace Minerals",
        target_key: "iron",
        color: "bg-red-500",
        is_limit: false,
    },
    MicronutrientDef {
        id: "zinc",
        name: "Zinc",
        unit: "mg",
        category: "Essential Trace Minerals",
        target_key: "zinc",
        color: "bg-orange-600",
        is_limit: false,
    },
    MicronutrientDef {
        id: "copper",
        name: "Copper",
        unit: "mg",
        category: "Essential Trace Minerals",
        target_key: "copper",
        color: "bg-yellow-600",
        is_limit: false,
    },
    MicronutrientDef {
        id: "manganese",
        name: "Manganese",
        unit: "mg",
        category: "Essential Trace Minerals",
        target_key: "manganese",
        color: "bg-rose-400",
        is_limit: false,
    },
    MicronutrientDef {
        id: "selenium",
        name: "Selenium",
        unit: "mcg",
        category: "Essential Trace Minerals",
        target_key: "selenium",
        color: "bg-teal-600",
        is_limit: false,
    },
    MicronutrientDef {
        id: "iodine",
        name: "Iodine",
        unit: "mcg",
        category: "Essential Trace Minerals",
        target_key: "iodine",
        color: "bg-indigo-600",
        is_limit: false,
    },
    MicronutrientDef {
        id: "chromium",
        name: "Chromium",
        unit: "mcg",
        category: "Essential Trace Minerals",
        target_key: "chromium",
        color: "bg-violet-600",
        is_limit: false,
    },
    MicronutrientDef {
        id: "molybdenum",
        name: "Molybdenum",
        unit: "mcg",
        category: "Essential Trace Minerals",
        target_key: "molybdenum",
        color: "bg-purple-600",
        is_limit: false,
    },
];

pub fn micronutrient_definitions_value() -> Value {
    Value::Array(MICRONUTRIENT_DEFS.iter().map(|d| d.to_value()).collect())
}

pub fn upper_limits_value() -> Value {
    // NASEM / NIH DRI Tolerable Upper Intake Levels (ULs) applicable to total dietary intake.
    // Magnesium (350 mg), niacin (35 mg), and folate (1000 mcg) ULs apply strictly to
    // pharmacological/synthetic supplements, not naturally occurring food intake (in fact
    // male 31+ magnesium RDA is 420 mg/day), so they are intentionally excluded here.
    let mut m = Map::new();
    m.insert("vita".to_string(), Value::Number(Number(3000.0)));
    m.insert("vitc".to_string(), Value::Number(Number(2000.0)));
    m.insert("vitd".to_string(), Value::Number(Number(100.0)));
    m.insert("vite".to_string(), Value::Number(Number(1000.0)));
    m.insert("vitb6".to_string(), Value::Number(Number(100.0)));
    m.insert("calcium".to_string(), Value::Number(Number(2500.0)));
    m.insert("iron".to_string(), Value::Number(Number(45.0)));
    m.insert("phosphorus".to_string(), Value::Number(Number(4000.0)));
    m.insert("zinc".to_string(), Value::Number(Number(40.0)));
    m.insert("copper".to_string(), Value::Number(Number(10.0)));
    m.insert("manganese".to_string(), Value::Number(Number(11.0)));
    m.insert("selenium".to_string(), Value::Number(Number(400.0)));
    m.insert("iodine".to_string(), Value::Number(Number(1100.0)));
    m.insert("molybdenum".to_string(), Value::Number(Number(2000.0)));
    m.insert("sodium".to_string(), Value::Number(Number(2300.0)));
    Value::Object(m)
}

pub fn rda_profiles_value() -> Value {
    let mut out = Map::new();
    {
        let mut p = Map::new();
        p.insert("vita".to_string(), Value::Number(Number(900.0)));
        p.insert("vitd".to_string(), Value::Number(Number(15.0)));
        p.insert("vite".to_string(), Value::Number(Number(15.0)));
        p.insert("vitk".to_string(), Value::Number(Number(120.0)));
        p.insert("vitc".to_string(), Value::Number(Number(90.0)));
        p.insert("thiamin".to_string(), Value::Number(Number(1.2)));
        p.insert("riboflavin".to_string(), Value::Number(Number(1.3)));
        p.insert("niacin".to_string(), Value::Number(Number(16.0)));
        p.insert("pantothenic".to_string(), Value::Number(Number(5.0)));
        p.insert("vitb6".to_string(), Value::Number(Number(1.3)));
        p.insert("biotin".to_string(), Value::Number(Number(30.0)));
        p.insert("folate".to_string(), Value::Number(Number(400.0)));
        p.insert("vitb12".to_string(), Value::Number(Number(2.4)));
        p.insert("calcium".to_string(), Value::Number(Number(1000.0)));
        p.insert("iron".to_string(), Value::Number(Number(8.0)));
        p.insert("magnesium".to_string(), Value::Number(Number(400.0)));
        p.insert("phosphorus".to_string(), Value::Number(Number(700.0)));
        p.insert("potassium".to_string(), Value::Number(Number(3400.0)));
        p.insert("sodium".to_string(), Value::Number(Number(2300.0)));
        p.insert("zinc".to_string(), Value::Number(Number(11.0)));
        p.insert("copper".to_string(), Value::Number(Number(0.9)));
        p.insert("manganese".to_string(), Value::Number(Number(2.3)));
        p.insert("selenium".to_string(), Value::Number(Number(55.0)));
        p.insert("iodine".to_string(), Value::Number(Number(150.0)));
        p.insert("chromium".to_string(), Value::Number(Number(35.0)));
        p.insert("molybdenum".to_string(), Value::Number(Number(45.0)));
        out.insert("male_19_50".to_string(), Value::Object(p));
    }
    {
        let mut p = Map::new();
        p.insert("vita".to_string(), Value::Number(Number(700.0)));
        p.insert("vitd".to_string(), Value::Number(Number(15.0)));
        p.insert("vite".to_string(), Value::Number(Number(15.0)));
        p.insert("vitk".to_string(), Value::Number(Number(90.0)));
        p.insert("vitc".to_string(), Value::Number(Number(75.0)));
        p.insert("thiamin".to_string(), Value::Number(Number(1.1)));
        p.insert("riboflavin".to_string(), Value::Number(Number(1.1)));
        p.insert("niacin".to_string(), Value::Number(Number(14.0)));
        p.insert("pantothenic".to_string(), Value::Number(Number(5.0)));
        p.insert("vitb6".to_string(), Value::Number(Number(1.3)));
        p.insert("biotin".to_string(), Value::Number(Number(30.0)));
        p.insert("folate".to_string(), Value::Number(Number(400.0)));
        p.insert("vitb12".to_string(), Value::Number(Number(2.4)));
        p.insert("calcium".to_string(), Value::Number(Number(1000.0)));
        p.insert("iron".to_string(), Value::Number(Number(18.0)));
        p.insert("magnesium".to_string(), Value::Number(Number(310.0)));
        p.insert("phosphorus".to_string(), Value::Number(Number(700.0)));
        p.insert("potassium".to_string(), Value::Number(Number(2600.0)));
        p.insert("sodium".to_string(), Value::Number(Number(2300.0)));
        p.insert("zinc".to_string(), Value::Number(Number(8.0)));
        p.insert("copper".to_string(), Value::Number(Number(0.9)));
        p.insert("manganese".to_string(), Value::Number(Number(1.8)));
        p.insert("selenium".to_string(), Value::Number(Number(55.0)));
        p.insert("iodine".to_string(), Value::Number(Number(150.0)));
        p.insert("chromium".to_string(), Value::Number(Number(25.0)));
        p.insert("molybdenum".to_string(), Value::Number(Number(45.0)));
        out.insert("female_19_50".to_string(), Value::Object(p));
    }
    {
        let mut p = Map::new();
        p.insert("vita".to_string(), Value::Number(Number(900.0)));
        p.insert("vitd".to_string(), Value::Number(Number(20.0)));
        p.insert("vite".to_string(), Value::Number(Number(15.0)));
        p.insert("vitk".to_string(), Value::Number(Number(120.0)));
        p.insert("vitc".to_string(), Value::Number(Number(90.0)));
        p.insert("thiamin".to_string(), Value::Number(Number(1.2)));
        p.insert("riboflavin".to_string(), Value::Number(Number(1.3)));
        p.insert("niacin".to_string(), Value::Number(Number(16.0)));
        p.insert("pantothenic".to_string(), Value::Number(Number(5.0)));
        p.insert("vitb6".to_string(), Value::Number(Number(1.7)));
        p.insert("biotin".to_string(), Value::Number(Number(30.0)));
        p.insert("folate".to_string(), Value::Number(Number(400.0)));
        p.insert("vitb12".to_string(), Value::Number(Number(2.4)));
        p.insert("calcium".to_string(), Value::Number(Number(1200.0)));
        p.insert("iron".to_string(), Value::Number(Number(8.0)));
        p.insert("magnesium".to_string(), Value::Number(Number(420.0)));
        p.insert("phosphorus".to_string(), Value::Number(Number(700.0)));
        p.insert("potassium".to_string(), Value::Number(Number(3400.0)));
        p.insert("sodium".to_string(), Value::Number(Number(2300.0)));
        p.insert("zinc".to_string(), Value::Number(Number(11.0)));
        p.insert("copper".to_string(), Value::Number(Number(0.9)));
        p.insert("manganese".to_string(), Value::Number(Number(2.3)));
        p.insert("selenium".to_string(), Value::Number(Number(55.0)));
        p.insert("iodine".to_string(), Value::Number(Number(150.0)));
        p.insert("chromium".to_string(), Value::Number(Number(30.0)));
        p.insert("molybdenum".to_string(), Value::Number(Number(45.0)));
        out.insert("male_51_plus".to_string(), Value::Object(p));
    }
    {
        let mut p = Map::new();
        p.insert("vita".to_string(), Value::Number(Number(700.0)));
        p.insert("vitd".to_string(), Value::Number(Number(20.0)));
        p.insert("vite".to_string(), Value::Number(Number(15.0)));
        p.insert("vitk".to_string(), Value::Number(Number(90.0)));
        p.insert("vitc".to_string(), Value::Number(Number(75.0)));
        p.insert("thiamin".to_string(), Value::Number(Number(1.1)));
        p.insert("riboflavin".to_string(), Value::Number(Number(1.1)));
        p.insert("niacin".to_string(), Value::Number(Number(14.0)));
        p.insert("pantothenic".to_string(), Value::Number(Number(5.0)));
        p.insert("vitb6".to_string(), Value::Number(Number(1.5)));
        p.insert("biotin".to_string(), Value::Number(Number(30.0)));
        p.insert("folate".to_string(), Value::Number(Number(400.0)));
        p.insert("vitb12".to_string(), Value::Number(Number(2.4)));
        p.insert("calcium".to_string(), Value::Number(Number(1200.0)));
        p.insert("iron".to_string(), Value::Number(Number(8.0)));
        p.insert("magnesium".to_string(), Value::Number(Number(320.0)));
        p.insert("phosphorus".to_string(), Value::Number(Number(700.0)));
        p.insert("potassium".to_string(), Value::Number(Number(2600.0)));
        p.insert("sodium".to_string(), Value::Number(Number(2300.0)));
        p.insert("zinc".to_string(), Value::Number(Number(8.0)));
        p.insert("copper".to_string(), Value::Number(Number(0.9)));
        p.insert("manganese".to_string(), Value::Number(Number(1.8)));
        p.insert("selenium".to_string(), Value::Number(Number(55.0)));
        p.insert("iodine".to_string(), Value::Number(Number(150.0)));
        p.insert("chromium".to_string(), Value::Number(Number(20.0)));
        p.insert("molybdenum".to_string(), Value::Number(Number(45.0)));
        out.insert("female_51_plus".to_string(), Value::Object(p));
    }
    Value::Object(out)
}

/// Canonical `(id, label)` macro-regions (single source of truth for `DQ-8` & `search::list_cuisines`).
pub const CANONICAL_REGIONS: [(&str, &str); 10] = [
    ("Indian", "Indian"),
    ("East Asian", "East Asian"),
    ("Southeast Asian", "Southeast Asian"),
    ("South Asian", "South Asian"),
    ("Middle Eastern", "Middle Eastern"),
    ("European", "European"),
    ("African", "African"),
    ("Latin American & Caribbean", "Latin & Caribbean"),
    ("North American & Oceanian", "N. America & Oceania"),
    ("Global Staple", "Basics"),
];

pub const ALLOWED_FOOD_TYPES: [&str; 15] = [
    "Fruit",
    "Vegetable",
    "Meat",
    "Seafood",
    "Dairy/Eggs",
    "Grain",
    "Nuts/Seeds",
    "Legume",
    "Fats/Oils",
    "Condiment",
    "Snack",
    "Mixed Dish",
    "Beverage",
    "Sweet",
    "Supplement",
];

/// Compile-time micronutrient key -> compact `u8` index into `MICRONUTRIENT_DEFS`.
/// Panics at compile time if an unknown micronutrient key is referenced in any `staple!` macro.
pub const fn micro_key_id(key: &str) -> u8 {
    let b = key.as_bytes();
    let mut i = 0;
    while i < MICRONUTRIENT_DEFS.len() {
        let kb = MICRONUTRIENT_DEFS[i].id.as_bytes();
        if kb.len() == b.len() {
            let mut j = 0;
            let mut eq = true;
            while j < b.len() {
                if kb[j] != b[j] {
                    eq = false;
                    break;
                }
                j += 1;
            }
            if eq {
                return i as u8;
            }
        }
        i += 1;
    }
    panic!("unknown micronutrient key in staple! macro")
}

#[inline]
pub fn micro_id_key(id: u8) -> &'static str {
    MICRONUTRIENT_DEFS[id as usize].id
}

#[inline]
pub fn clean_micro_f32(v: f32) -> f64 {
    let x = v as f64;
    if x == 0.0 {
        0.0
    } else {
        (x * 10000.0).round() / 10000.0
    }
}

#[derive(Debug, Clone)]
pub struct StapleFoodSpec {
    pub name: &'static str,
    pub calories: i64,
    pub protein: f64,
    pub carbs: f64,
    pub fats: f64,
    pub fiber: f64,
    pub sugar: f64,
    pub added_sugar: f64,
    pub saturated_fat: f64,
    pub serving_size: f64,
    pub serving_unit: &'static str,
    pub serving_quantity: f64,
    pub serving_label: &'static str,
    pub food_type: &'static str,
    pub store: &'static str,
    pub cuisine: &'static str,
    pub region: &'static str,
    pub aliases: &'static str,
    pub micros: &'static [(u8, f32)],
}

impl StapleFoodSpec {
    pub fn alias_iter(&self) -> impl Iterator<Item = &'static str> {
        self.aliases
            .split(',')
            .map(str::trim)
            .filter(|s| !s.is_empty())
    }

    pub fn micro_value(&self, key: &str) -> f64 {
        for &(id, v) in self.micros {
            if micro_id_key(id) == key {
                return clean_micro_f32(v);
            }
        }
        0.0
    }

    pub fn micros_iter(&self) -> impl Iterator<Item = (&'static str, f64)> + '_ {
        self.micros
            .iter()
            .map(|&(id, v)| (micro_id_key(id), clean_micro_f32(v)))
    }

    pub fn to_enriched_value(&self) -> Value {
        let mut micros_map = Map::new();
        for def in MICRONUTRIENT_DEFS.iter() {
            micros_map.insert(def.id.to_string(), Value::Number(Number(0.0)));
        }
        for &(id, v) in self.micros {
            micros_map.insert(
                micro_id_key(id).to_string(),
                Value::Number(Number(clean_micro_f32(v))),
            );
        }
        let net_carbs = (((self.carbs - self.fiber).max(0.0) * 10.0 + 0.5).floor()) / 10.0;
        let mut f = Map::new();
        f.insert("name".to_string(), Value::String(self.name.to_string()));
        f.insert("calories".to_string(), Value::Number(Number(self.calories as f64)));
        f.insert("protein".to_string(), Value::Number(Number(self.protein)));
        f.insert("carbs".to_string(), Value::Number(Number(self.carbs)));
        f.insert("fats".to_string(), Value::Number(Number(self.fats)));
        f.insert("fiber".to_string(), Value::Number(Number(self.fiber)));
        f.insert("sugar".to_string(), Value::Number(Number(self.sugar)));
        f.insert("addedSugar".to_string(), Value::Number(Number(self.added_sugar)));
        f.insert("saturatedFat".to_string(), Value::Number(Number(self.saturated_fat)));
        f.insert("netCarbs".to_string(), Value::Number(Number(net_carbs)));
        f.insert("servingSize".to_string(), Value::Number(Number(self.serving_size)));
        f.insert("servingUnit".to_string(), Value::String(self.serving_unit.to_string()));
        if self.serving_quantity > 0.0 {
            f.insert(
                "servingQuantity".to_string(),
                Value::Number(Number(self.serving_quantity)),
            );
            if !self.serving_label.is_empty() {
                f.insert(
                    "servingLabel".to_string(),
                    Value::String(self.serving_label.to_string()),
                );
            }
        }
        f.insert("type".to_string(), Value::String(self.food_type.to_string()));
        f.insert("store".to_string(), Value::String(self.store.to_string()));
        if !self.cuisine.is_empty() {
            f.insert("cuisine".to_string(), Value::String(self.cuisine.to_string()));
        }
        if !self.region.is_empty() {
            f.insert("region".to_string(), Value::String(self.region.to_string()));
        }
        let alias_vals: Vec<Value> = self
            .alias_iter()
            .map(|a| Value::String(a.to_string()))
            .collect();
        if !alias_vals.is_empty() {
            f.insert("aliases".to_string(), Value::Array(alias_vals));
        }
        f.insert("micros".to_string(), Value::Object(micros_map));
        Value::Object(f)
    }
}

macro_rules! staple {
    // Legacy / global default: cuisine = "", region = "Global Staple", aliases = ""
    (
        $name:expr, cal: $cal:expr, p: $p:expr, c: $c:expr, f: $f:expr,
        fib: $fib:expr, sug: $sug:expr, add_sug: $asug:expr, sat: $sat:expr,
        unit: $unit:expr, qty: $qty:expr, lbl: $lbl:expr,
        kind: $kind:expr, store: $store:expr, micros: &[ $(($mk:expr, $mv:expr)),* $(,)? ] $(,)?
    ) => {
        staple!(
            $name, cal: $cal, p: $p, c: $c, f: $f,
            fib: $fib, sug: $sug, add_sug: $asug, sat: $sat,
            unit: $unit, qty: $qty, lbl: $lbl,
            kind: $kind, store: $store,
            cuisine: "", region: "Global Staple", aliases: "",
            micros: &[ $(($mk, $mv)),* ]
        )
    };
    // With cuisine + region (no aliases)
    (
        $name:expr, cal: $cal:expr, p: $p:expr, c: $c:expr, f: $f:expr,
        fib: $fib:expr, sug: $sug:expr, add_sug: $asug:expr, sat: $sat:expr,
        unit: $unit:expr, qty: $qty:expr, lbl: $lbl:expr,
        kind: $kind:expr, store: $store:expr,
        cuisine: $cuisine:expr, region: $region:expr,
        micros: &[ $(($mk:expr, $mv:expr)),* $(,)? ] $(,)?
    ) => {
        staple!(
            $name, cal: $cal, p: $p, c: $c, f: $f,
            fib: $fib, sug: $sug, add_sug: $asug, sat: $sat,
            unit: $unit, qty: $qty, lbl: $lbl,
            kind: $kind, store: $store,
            cuisine: $cuisine, region: $region, aliases: "",
            micros: &[ $(($mk, $mv)),* ]
        )
    };
    // With aliases only (global default cuisine/region)
    (
        $name:expr, cal: $cal:expr, p: $p:expr, c: $c:expr, f: $f:expr,
        fib: $fib:expr, sug: $sug:expr, add_sug: $asug:expr, sat: $sat:expr,
        unit: $unit:expr, qty: $qty:expr, lbl: $lbl:expr,
        kind: $kind:expr, store: $store:expr,
        aliases: $aliases:expr,
        micros: &[ $(($mk:expr, $mv:expr)),* $(,)? ] $(,)?
    ) => {
        staple!(
            $name, cal: $cal, p: $p, c: $c, f: $f,
            fib: $fib, sug: $sug, add_sug: $asug, sat: $sat,
            unit: $unit, qty: $qty, lbl: $lbl,
            kind: $kind, store: $store,
            cuisine: "", region: "Global Staple", aliases: $aliases,
            micros: &[ $(($mk, $mv)),* ]
        )
    };
    // Full canonical form (used by regional core.rs entries and M2/M3 indian.rs & world.rs)
    (
        $name:expr, cal: $cal:expr, p: $p:expr, c: $c:expr, f: $f:expr,
        fib: $fib:expr, sug: $sug:expr, add_sug: $asug:expr, sat: $sat:expr,
        unit: $unit:expr, qty: $qty:expr, lbl: $lbl:expr,
        kind: $kind:expr, store: $store:expr,
        cuisine: $cuisine:expr, region: $region:expr, aliases: $aliases:expr,
        micros: &[ $(($mk:expr, $mv:expr)),* $(,)? ] $(,)?
    ) => {
        $crate::staples::StapleFoodSpec {
            name: $name,
            calories: $cal,
            protein: $p,
            carbs: $c,
            fats: $f,
            fiber: $fib,
            sugar: $sug,
            added_sugar: $asug,
            saturated_fat: $sat,
            serving_size: 100.0,
            serving_unit: $unit,
            serving_quantity: $qty,
            serving_label: $lbl,
            food_type: $kind,
            store: $store,
            cuisine: $cuisine,
            region: $region,
            aliases: $aliases,
            micros: &[ $(($crate::staples::micro_key_id($mk), $mv as f32)),* ],
        }
    };
}

macro_rules! staple_unit {
    (
        $name:expr, cal: $cal:expr, p: $p:expr, c: $c:expr, f: $f:expr,
        fib: $fib:expr, sug: $sug:expr, add_sug: $asug:expr, sat: $sat:expr,
        size: $size:expr, unit: $unit:expr, qty: $qty:expr, lbl: $lbl:expr,
        kind: $kind:expr, store: $store:expr, micros: &[ $(($mk:expr, $mv:expr)),* $(,)? ] $(,)?
    ) => {
        staple_unit!(
            $name, cal: $cal, p: $p, c: $c, f: $f,
            fib: $fib, sug: $sug, add_sug: $asug, sat: $sat,
            size: $size, unit: $unit, qty: $qty, lbl: $lbl,
            kind: $kind, store: $store,
            cuisine: "", region: "Global Staple", aliases: "",
            micros: &[ $(($mk, $mv)),* ]
        )
    };
    (
        $name:expr, cal: $cal:expr, p: $p:expr, c: $c:expr, f: $f:expr,
        fib: $fib:expr, sug: $sug:expr, add_sug: $asug:expr, sat: $sat:expr,
        size: $size:expr, unit: $unit:expr, qty: $qty:expr, lbl: $lbl:expr,
        kind: $kind:expr, store: $store:expr,
        cuisine: $cuisine:expr, region: $region:expr, aliases: $aliases:expr,
        micros: &[ $(($mk:expr, $mv:expr)),* $(,)? ] $(,)?
    ) => {
        $crate::staples::StapleFoodSpec {
            name: $name,
            calories: $cal,
            protein: $p,
            carbs: $c,
            fats: $f,
            fiber: $fib,
            sugar: $sug,
            added_sugar: $asug,
            saturated_fat: $sat,
            serving_size: $size,
            serving_unit: $unit,
            serving_quantity: $qty,
            serving_label: $lbl,
            food_type: $kind,
            store: $store,
            cuisine: $cuisine,
            region: $region,
            aliases: $aliases,
            micros: &[ $(($crate::staples::micro_key_id($mk), $mv as f32)),* ],
        }
    };
}

pub mod basic_everyday;
pub mod core;
pub mod indian;
pub mod indian_aliases;
pub mod indian_extended;
pub mod kerala;
pub mod uk;
pub mod usda;
pub mod world;
pub mod world_aliases;
pub mod world_expanded;
pub mod world_global_v361;

pub use basic_everyday::BASIC_EVERYDAY_STAPLE_FOODS;
pub use core::{EXTENDED_STAPLE_FOODS, INITIAL_STAPLE_FOODS};
pub use indian::INDIAN_STAPLE_FOODS;
pub use indian_aliases::resolve_indian_alias;
pub use indian_extended::INDIAN_EXTENDED_STAPLE_FOODS;
pub use kerala::KERALA_STAPLE_FOODS;
pub use uk::UK_STAPLE_FOODS;
pub use usda::USDA_STAPLE_FOODS;
pub use world::WORLD_STAPLE_FOODS;
pub use world_aliases::resolve_world_alias;
pub use world_expanded::WORLD_EXPANDED_STAPLE_FOODS;
pub use world_global_v361::WORLD_GLOBAL_V361_STAPLE_FOODS;

pub fn all_staple_specs() -> impl Iterator<Item = &'static StapleFoodSpec> {
    INITIAL_STAPLE_FOODS
        .iter()
        .chain(EXTENDED_STAPLE_FOODS.iter())
        .chain(INDIAN_STAPLE_FOODS.iter())
        .chain(WORLD_STAPLE_FOODS.iter())
        .chain(INDIAN_EXTENDED_STAPLE_FOODS.iter())
        .chain(KERALA_STAPLE_FOODS.iter())
        .chain(UK_STAPLE_FOODS.iter())
        .chain(USDA_STAPLE_FOODS.iter())
        .chain(WORLD_EXPANDED_STAPLE_FOODS.iter())
        .chain(BASIC_EVERYDAY_STAPLE_FOODS.iter())
        .chain(WORLD_GLOBAL_V361_STAPLE_FOODS.iter())
}

pub fn full_staple_foods_count() -> usize {
    INITIAL_STAPLE_FOODS.len()
        + EXTENDED_STAPLE_FOODS.len()
        + INDIAN_STAPLE_FOODS.len()
        + WORLD_STAPLE_FOODS.len()
        + INDIAN_EXTENDED_STAPLE_FOODS.len()
        + KERALA_STAPLE_FOODS.len()
        + UK_STAPLE_FOODS.len()
        + USDA_STAPLE_FOODS.len()
        + WORLD_EXPANDED_STAPLE_FOODS.len()
        + BASIC_EVERYDAY_STAPLE_FOODS.len()
        + WORLD_GLOBAL_V361_STAPLE_FOODS.len()
}

pub fn initial_staple_foods_value() -> Value {
    Value::Array(
        INITIAL_STAPLE_FOODS
            .iter()
            .map(|s| s.to_enriched_value())
            .collect(),
    )
}

pub fn full_staple_foods_value() -> Value {
    let mut list: Vec<Value> = Vec::with_capacity(full_staple_foods_count());
    for s in all_staple_specs() {
        list.push(s.to_enriched_value());
    }
    Value::Array(list)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::{HashMap, HashSet};

    fn is_exempt_from_min_micros(spec: &StapleFoodSpec) -> bool {
        if spec.food_type == "Supplement" {
            return true;
        }
        // Pure oils / clarified fats (>= 95% lipid, e.g., ghee, mustard oil, coconut oil)
        if spec.food_type == "Fats/Oils" && spec.fats >= 95.0 {
            return true;
        }
        // Pure refined sugars (>= 95% carb, >= 90% sugar, < 1g fiber)
        if spec.carbs >= 95.0 && spec.sugar >= 90.0 && spec.fiber < 1.0 {
            return true;
        }
        // Plain water / unsweetened brewed infusions (<= 10 kcal/100ml, e.g., yerba mate, black tea)
        if spec.food_type == "Beverage" && spec.calories <= 10 {
            return true;
        }
        false
    }

    #[test]
    fn dq1_to_dq9_all_staples_satisfy_nutritional_data_quality_gate() {
        // DQ-3: Initial Staples Lock
        assert_eq!(INITIAL_STAPLE_FOODS.len(), 44);
        assert_eq!(initial_staple_foods_value().as_array().unwrap().len(), 44);

        let full = full_staple_foods_value();
        let arr = full.as_array().unwrap();
        assert_eq!(arr.len(), full_staple_foods_count());
        assert!(arr.len() >= 150, "expected >= 150 staples, got {}", arr.len());

        // DQ-1: Zero dedupe loss on serialized staples
        assert_eq!(
            crate::search::dedupe_foods(arr).len(),
            arr.len(),
            "DQ-1: dedupe_foods dropped at least one staple"
        );

        let valid_micro_keys: HashSet<&str> = MICRONUTRIENT_DEFS.iter().map(|d| d.id).collect();
        let mut seen_names: HashSet<String> = HashSet::with_capacity(arr.len());
        let mut seen_micro_vecs: HashMap<String, &'static str> = HashMap::with_capacity(arr.len());

        for (spec, item) in all_staple_specs().zip(arr.iter()) {
            let name = spec.name;

            // DQ-1: Trimmed, non-empty, globally unique case-insensitive name
            assert!(
                !name.is_empty() && name.trim() == name,
                "DQ-1: empty or untrimmed staple name: {:?}",
                name
            );
            assert!(
                seen_names.insert(name.to_lowercase()),
                "DQ-1: duplicate staple name: {}",
                name
            );

            // DQ-8: Valid taxonomy, provenance, canonical region & cuisine hygiene
            assert!(
                ALLOWED_FOOD_TYPES.contains(&spec.food_type),
                "DQ-8: invalid food_type '{}' for {}",
                spec.food_type,
                name
            );
            assert!(
                !spec.store.is_empty() && spec.store.trim() == spec.store,
                "DQ-8: invalid store {:?} for {}",
                spec.store,
                name
            );
            assert!(
                CANONICAL_REGIONS.iter().any(|(id, _)| *id == spec.region),
                "DQ-8: invalid region '{}' for {}",
                spec.region,
                name
            );
            assert_eq!(
                spec.cuisine.trim(),
                spec.cuisine,
                "DQ-8: untrimmed cuisine {:?} for {}",
                spec.cuisine,
                name
            );
            if spec.region != "Global Staple" {
                assert!(
                    !spec.cuisine.is_empty(),
                    "DQ-8: non-Global Staple '{}' (region '{}') must set non-empty cuisine",
                    name,
                    spec.region
                );
            }
            if !spec.aliases.is_empty() {
                let mut seen_aliases: HashSet<String> = HashSet::new();
                for raw_tok in spec.aliases.split(',') {
                    let tok = raw_tok.trim();
                    assert!(
                        !tok.is_empty(),
                        "DQ-8: empty comma-separated alias token in {:?} for {}",
                        spec.aliases,
                        name
                    );
                    assert!(
                        seen_aliases.insert(tok.to_lowercase()),
                        "DQ-8: duplicate alias '{}' in {:?} for {}",
                        tok,
                        spec.aliases,
                        name
                    );
                }
            }

            // DQ-2: Canonical serving basis
            let is_supp = spec.food_type == "Supplement";
            if is_supp {
                assert!(
                    spec.serving_size == 1.0 || spec.serving_size == 100.0,
                    "DQ-2: unexpected supplement servingSize {} for {}",
                    spec.serving_size,
                    name
                );
                assert!(
                    !spec.serving_unit.is_empty() && spec.serving_unit.trim() == spec.serving_unit,
                    "DQ-2: invalid supplement servingUnit {:?} for {}",
                    spec.serving_unit,
                    name
                );
            } else {
                assert_eq!(
                    spec.serving_size, 100.0,
                    "DQ-2: non-supplement servingSize must be 100.0 for {}",
                    name
                );
                assert!(
                    matches!(spec.serving_unit, "g" | "ml"),
                    "DQ-2: non-supplement servingUnit '{}' must be 'g' or 'ml' for {}",
                    spec.serving_unit,
                    name
                );
            }

            // DQ-4: Total Carbohydrate & Net Carb invariants.
            // Strictly enforce carbs >= sugar - 0.01 for all foods; scope the 0.30 g USDA analytical
            // HPLC lactose vs carb-by-difference tolerance exclusively to legacy "Whole Milk (3.25% Fat)".
            assert!(
                spec.carbs >= spec.fiber - 0.01,
                "DQ-4: carbs ({}) < fiber ({}) for {}",
                spec.carbs,
                spec.fiber,
                name
            );
            let sugar_tol = if spec.name == "Whole Milk (3.25% Fat)" {
                0.30
            } else {
                0.01
            };
            assert!(
                spec.carbs >= spec.sugar - sugar_tol,
                "DQ-4: carbs ({}) < sugar ({}) - {} for {}",
                spec.carbs,
                spec.sugar,
                sugar_tol,
                name
            );
            assert!(
                spec.sugar >= spec.added_sugar - 0.01,
                "DQ-4: sugar ({}) < added_sugar ({}) for {}",
                spec.sugar,
                spec.added_sugar,
                name
            );
            let expected_net = (((spec.carbs - spec.fiber).max(0.0) * 10.0 + 0.5).floor()) / 10.0;
            let val_net = item.get("netCarbs").and_then(|v| v.as_f64()).unwrap();
            assert!(
                (val_net - expected_net).abs() < 1e-6,
                "DQ-4: netCarbs mismatch for {}: got {}, expected {}",
                name,
                val_net,
                expected_net
            );
            assert!(item.get("fiber").and_then(|v| v.as_f64()).is_some());
            assert!(item.get("sugar").and_then(|v| v.as_f64()).is_some());
            assert!(item.get("saturatedFat").and_then(|v| v.as_f64()).is_some());

            // DQ-5: Non-negativity & physical mass/energy ceiling
            assert!(spec.calories >= 0, "DQ-5: negative calories for {}", name);
            for (lbl, v) in [
                ("protein", spec.protein),
                ("carbs", spec.carbs),
                ("fats", spec.fats),
                ("fiber", spec.fiber),
                ("sugar", spec.sugar),
                ("added_sugar", spec.added_sugar),
                ("saturated_fat", spec.saturated_fat),
            ] {
                assert!(
                    v.is_finite() && v >= 0.0,
                    "DQ-5: invalid {} ({}) for {}",
                    lbl,
                    v,
                    name
                );
            }
            assert!(
                spec.saturated_fat <= spec.fats + 0.05,
                "DQ-5: saturated_fat ({}) > fats ({}) for {}",
                spec.saturated_fat,
                spec.fats,
                name
            );
            if spec.serving_unit == "g" && (spec.serving_size - 100.0).abs() < 1e-6 {
                let mass = spec.protein + spec.carbs + spec.fats;
                assert!(
                    mass <= 101.0,
                    "DQ-5: P+C+F ({:.1}g) > 101.0g per 100g for {}",
                    mass,
                    name
                );
                assert!(
                    spec.calories <= 905,
                    "DQ-5: calories ({}) > 905 kcal/100g for {}",
                    spec.calories,
                    name
                );
            } else if spec.serving_unit == "ml" && (spec.serving_size - 100.0).abs() < 1e-6 {
                let mass = spec.protein + spec.carbs + spec.fats;
                assert!(
                    mass <= 145.0,
                    "DQ-5: P+C+F ({:.1}g) > 145.0g per 100ml for {}",
                    mass,
                    name
                );
                assert!(
                    spec.calories <= 905,
                    "DQ-5: calories ({}) > 905 kcal/100ml for {}",
                    spec.calories,
                    name
                );
            }

            // DQ-6: Dual Atwater energy balance (USDA standard OR FAO/IFCT fiber-adjusted)
            if !is_supp {
                let kcal = spec.calories as f64;
                let e_std = 4.0 * spec.protein + 4.0 * spec.carbs + 9.0 * spec.fats;
                let e_fib = 4.0 * spec.protein
                    + 4.0 * (spec.carbs - spec.fiber)
                    + 2.0 * spec.fiber
                    + 9.0 * spec.fats;
                let pass_std = (kcal - e_std).abs() <= 22.0_f64.max(0.18 * kcal);
                let pass_fib = (kcal - e_fib).abs() <= 18.0_f64.max(0.14 * kcal);
                assert!(
                    pass_std || pass_fib,
                    "DQ-6: Atwater energy mismatch for {} (cal={}, E_std={:.1}, E_fib={:.1})",
                    name,
                    spec.calories,
                    e_std,
                    e_fib
                );
            }

            // DQ-7: Realistic household serving
            if is_supp {
                assert!(
                    spec.serving_quantity > 0.0,
                    "DQ-7: supplement serving_quantity <= 0 for {}",
                    name
                );
            } else {
                assert!(
                    (3.0..=600.0).contains(&spec.serving_quantity),
                    "DQ-7: serving_quantity ({}) outside [3.0, 600.0] for {}",
                    spec.serving_quantity,
                    name
                );
            }
            assert!(
                !spec.serving_label.is_empty() && spec.serving_label.trim() == spec.serving_label,
                "DQ-7: empty or untrimmed serving_label {:?} for {}",
                spec.serving_label,
                name
            );

            // DQ-9: Valid, bounded, real non-duplicate micronutrients
            let mut seen_keys_in_food: HashSet<&str> = HashSet::new();
            let mut nonzero_entries: Vec<(&str, f64)> = Vec::new();
            for (mk, mv) in spec.micros_iter() {
                assert!(
                    valid_micro_keys.contains(mk),
                    "DQ-9: unknown micro key '{}' for {}",
                    mk,
                    name
                );
                assert!(
                    seen_keys_in_food.insert(mk),
                    "DQ-9: duplicate micro key '{}' inside {}",
                    mk,
                    name
                );
                assert!(
                    mv.is_finite() && mv >= 0.0,
                    "DQ-9: invalid micro value {}={} for {}",
                    mk,
                    mv,
                    name
                );
                let max_bound = match mk {
                    "sodium" => Some(40_000.0),
                    "iron" => Some(100.0),
                    "calcium" => Some(3_000.0),
                    "vita" => Some(15_000.0),
                    "vitc" => Some(3_000.0),
                    _ => None,
                };
                if let Some(limit) = max_bound {
                    assert!(
                        mv <= limit,
                        "DQ-9: micro {}={} exceeds biological bound {} for {}",
                        mk,
                        mv,
                        limit,
                        name
                    );
                }
                if mv > 0.0 {
                    nonzero_entries.push((mk, mv));
                }
            }

            if !is_exempt_from_min_micros(spec) {
                assert!(
                    nonzero_entries.len() >= 5,
                    "DQ-9: expected >= 5 non-zero verified micros for {} (got {})",
                    name,
                    nonzero_entries.len()
                );
                nonzero_entries.sort_by(|a, b| a.0.cmp(b.0));
                let sig: String = nonzero_entries
                    .iter()
                    .map(|(k, v)| format!("{}:{:.4}", k, v))
                    .collect::<Vec<_>>()
                    .join("|");
                if let Some(prev) = seen_micro_vecs.insert(sig, name) {
                    panic!(
                        "DQ-9: identical copy-pasted micronutrient vector shared by '{}' and '{}'",
                        prev, name
                    );
                }
            }

            // Schema serialization check for aliases (omitted when empty, array of trimmed non-empty strings otherwise)
            let expected_aliases: Vec<&str> = spec.alias_iter().collect();
            if expected_aliases.is_empty() {
                assert!(
                    item.get("aliases").is_none(),
                    "aliases should be omitted from JSON when empty for {}",
                    name
                );
            } else {
                let got_arr = item
                    .get("aliases")
                    .and_then(|v| v.as_array())
                    .expect("non-empty aliases must serialize as JSON array");
                assert_eq!(got_arr.len(), expected_aliases.len(), "alias len mismatch for {}", name);
            }
        }

        // Preserve existing spot-checks
        let find_food = |prefix: &str| {
            arr.iter()
                .find(|f| {
                    f.get("name")
                        .and_then(|v| v.as_str())
                        .unwrap_or("")
                        .starts_with(prefix)
                })
                .unwrap()
        };
        assert!(find_food("Soy Sauce").pointer("/micros/sodium").and_then(|v| v.as_f64()).unwrap() > 5000.0);
        assert!(find_food("Bacon (Pork").pointer("/micros/sodium").and_then(|v| v.as_f64()).unwrap() > 1500.0);
        assert!(find_food("Feta Cheese").pointer("/micros/sodium").and_then(|v| v.as_f64()).unwrap() > 1000.0);
        assert!(find_food("Bell Pepper, Red").pointer("/micros/vitc").and_then(|v| v.as_f64()).unwrap() > 120.0);
        assert!(find_food("Dark Chocolate").pointer("/micros/magnesium").and_then(|v| v.as_f64()).unwrap() > 200.0);
    }
}
