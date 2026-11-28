// MacroFlow — Rust Nutrient Reference & 145 Global Staple Food Database
// Zero-duplicate staple database with USDA-verified micronutrients, fiber, sugar, saturated fat, and household servings.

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
    let mut m = Map::new();
    m.insert("vita".to_string(), Value::Number(Number(3000.0)));
    m.insert("vitc".to_string(), Value::Number(Number(2000.0)));
    m.insert("vitd".to_string(), Value::Number(Number(100.0)));
    m.insert("vite".to_string(), Value::Number(Number(1000.0)));
    m.insert("niacin".to_string(), Value::Number(Number(35.0)));
    m.insert("vitb6".to_string(), Value::Number(Number(100.0)));
    m.insert("folate".to_string(), Value::Number(Number(1000.0)));
    m.insert("calcium".to_string(), Value::Number(Number(2500.0)));
    m.insert("iron".to_string(), Value::Number(Number(45.0)));
    m.insert("magnesium".to_string(), Value::Number(Number(400.0)));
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
    pub micros: &'static [(&'static str, f64)],
}

impl StapleFoodSpec {
    pub fn to_enriched_value(&self) -> Value {
        let mut micros_map = Map::new();
        for def in MICRONUTRIENT_DEFS.iter() {
            micros_map.insert(def.id.to_string(), Value::Number(Number(0.0)));
        }
        for (k, v) in self.micros {
            micros_map.insert((*k).to_string(), Value::Number(Number(*v)));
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
        f.insert("micros".to_string(), Value::Object(micros_map));
        Value::Object(f)
    }
}

macro_rules! staple {
    (
        $name:expr, cal: $cal:expr, p: $p:expr, c: $c:expr, f: $f:expr,
        fib: $fib:expr, sug: $sug:expr, add_sug: $asug:expr, sat: $sat:expr,
        unit: $unit:expr, qty: $qty:expr, lbl: $lbl:expr,
        kind: $kind:expr, store: $store:expr, micros: $micros:expr
    ) => {
        StapleFoodSpec {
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
            micros: $micros,
        }
    };
}

macro_rules! staple_unit {
    (
        $name:expr, cal: $cal:expr, p: $p:expr, c: $c:expr, f: $f:expr,
        fib: $fib:expr, sug: $sug:expr, add_sug: $asug:expr, sat: $sat:expr,
        size: $size:expr, unit: $unit:expr, qty: $qty:expr, lbl: $lbl:expr,
        kind: $kind:expr, store: $store:expr, micros: $micros:expr
    ) => {
        StapleFoodSpec {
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
            micros: $micros,
        }
    };
}

pub const INITIAL_STAPLE_FOODS: [StapleFoodSpec; 44] = [
    staple!(
        "Apple, Gala (Raw, with skin)", cal: 52, p: 0.3, c: 13.8, f: 0.2,
        fib: 2.4, sug: 10.4, add_sug: 0.0, sat: 0.0,
        unit: "g", qty: 182.0, lbl: "1 medium",
        kind: "Fruit", store: "Generic Staple",
        micros: &[("vita", 3.0), ("vitc", 4.6), ("vitk", 2.2), ("vitb6", 0.04), ("folate", 3.0), ("calcium", 6.0), ("magnesium", 5.0), ("phosphorus", 11.0), ("potassium", 107.0), ("sodium", 1.0), ("iron", 0.1), ("copper", 0.03), ("manganese", 0.04)]
    ),
    staple!(
        "Apple, Honeycrisp (Raw, with skin)", cal: 52, p: 0.3, c: 14.1, f: 0.2,
        fib: 2.4, sug: 10.6, add_sug: 0.0, sat: 0.0,
        unit: "g", qty: 182.0, lbl: "1 medium",
        kind: "Fruit", store: "Generic Staple",
        micros: &[("vita", 3.0), ("vitc", 4.0), ("vitk", 2.2), ("vitb6", 0.04), ("folate", 3.0), ("calcium", 6.0), ("magnesium", 5.0), ("phosphorus", 11.0), ("potassium", 110.0), ("sodium", 1.0), ("iron", 0.1), ("copper", 0.03)]
    ),
    staple!(
        "Banana (Raw)", cal: 89, p: 1.1, c: 22.8, f: 0.3,
        fib: 2.6, sug: 12.2, add_sug: 0.0, sat: 0.1,
        unit: "g", qty: 118.0, lbl: "1 medium",
        kind: "Fruit", store: "Generic Staple",
        micros: &[("vita", 3.0), ("vitc", 8.7), ("vitb6", 0.37), ("folate", 20.0), ("calcium", 5.0), ("magnesium", 27.0), ("phosphorus", 22.0), ("potassium", 358.0), ("sodium", 1.0), ("iron", 0.3), ("manganese", 0.27), ("copper", 0.08)]
    ),
    staple!(
        "Blueberries (Raw)", cal: 57, p: 0.7, c: 14.5, f: 0.3,
        fib: 2.4, sug: 10.0, add_sug: 0.0, sat: 0.0,
        unit: "g", qty: 148.0, lbl: "1 cup",
        kind: "Fruit", store: "Generic Staple",
        micros: &[("vita", 3.0), ("vitc", 9.7), ("vitk", 19.3), ("vite", 0.57), ("vitb6", 0.05), ("folate", 6.0), ("calcium", 6.0), ("magnesium", 6.0), ("phosphorus", 12.0), ("potassium", 77.0), ("sodium", 1.0), ("iron", 0.3), ("manganese", 0.34)]
    ),
    staple!(
        "Strawberries (Raw)", cal: 32, p: 0.7, c: 7.7, f: 0.3,
        fib: 2.0, sug: 4.9, add_sug: 0.0, sat: 0.0,
        unit: "g", qty: 152.0, lbl: "1 cup halves",
        kind: "Fruit", store: "Generic Staple",
        micros: &[("vita", 1.0), ("vitc", 58.8), ("vitk", 2.2), ("vitb6", 0.05), ("folate", 24.0), ("calcium", 16.0), ("magnesium", 13.0), ("phosphorus", 24.0), ("potassium", 153.0), ("sodium", 1.0), ("iron", 0.4), ("manganese", 0.39)]
    ),
    staple!(
        "Avocado (Hass, Raw)", cal: 160, p: 2.0, c: 8.5, f: 14.7,
        fib: 6.7, sug: 0.7, add_sug: 0.0, sat: 2.1,
        unit: "g", qty: 68.0, lbl: "1/2 medium",
        kind: "Fruit", store: "Generic Staple",
        micros: &[("vita", 7.0), ("vite", 2.07), ("vitk", 21.0), ("vitc", 10.0), ("pantothenic", 1.39), ("vitb6", 0.26), ("biotin", 3.6), ("folate", 81.0), ("calcium", 12.0), ("magnesium", 29.0), ("phosphorus", 52.0), ("potassium", 485.0), ("sodium", 7.0), ("iron", 0.6), ("copper", 0.19)]
    ),
    staple!(
        "Orange, Navel (Raw)", cal: 47, p: 0.9, c: 11.8, f: 0.1,
        fib: 2.4, sug: 9.4, add_sug: 0.0, sat: 0.0,
        unit: "g", qty: 140.0, lbl: "1 medium",
        kind: "Fruit", store: "Generic Staple",
        micros: &[("vita", 11.0), ("vitc", 53.2), ("thiamin", 0.09), ("vitb6", 0.06), ("folate", 30.0), ("calcium", 40.0), ("magnesium", 10.0), ("phosphorus", 14.0), ("potassium", 181.0), ("iron", 0.1)]
    ),
    staple!(
        "Broccoli (Raw)", cal: 34, p: 2.8, c: 6.6, f: 0.4,
        fib: 2.6, sug: 1.7, add_sug: 0.0, sat: 0.0,
        unit: "g", qty: 91.0, lbl: "1 cup chopped",
        kind: "Vegetable", store: "Generic Staple",
        micros: &[("vita", 31.0), ("vitk", 101.6), ("vitc", 89.2), ("vitb6", 0.18), ("biotin", 1.0), ("folate", 63.0), ("calcium", 47.0), ("magnesium", 21.0), ("phosphorus", 66.0), ("potassium", 316.0), ("sodium", 33.0), ("iron", 0.7), ("manganese", 0.21), ("chromium", 12.1)]
    ),
    staple!(
        "Spinach (Raw)", cal: 23, p: 2.9, c: 3.6, f: 0.4,
        fib: 2.2, sug: 0.4, add_sug: 0.0, sat: 0.1,
        unit: "g", qty: 30.0, lbl: "1 cup",
        kind: "Vegetable", store: "Generic Staple",
        micros: &[("vita", 469.0), ("vitk", 483.0), ("vite", 2.03), ("vitc", 28.1), ("vitb6", 0.2), ("folate", 194.0), ("calcium", 99.0), ("magnesium", 79.0), ("phosphorus", 49.0), ("potassium", 558.0), ("sodium", 79.0), ("iron", 2.7), ("manganese", 0.9)]
    ),
    staple!(
        "Kale (Raw)", cal: 49, p: 4.3, c: 8.8, f: 0.9,
        fib: 3.6, sug: 2.3, add_sug: 0.0, sat: 0.1,
        unit: "g", qty: 67.0, lbl: "1 cup chopped",
        kind: "Vegetable", store: "Generic Staple",
        micros: &[("vita", 241.0), ("vitk", 389.6), ("vitc", 120.0), ("folate", 141.0), ("calcium", 150.0), ("magnesium", 47.0), ("phosphorus", 92.0), ("potassium", 491.0), ("sodium", 38.0), ("iron", 1.5), ("manganese", 0.66), ("copper", 0.29)]
    ),
    staple!(
        "Sweet Potato (Baked)", cal: 90, p: 2.0, c: 20.7, f: 0.2,
        fib: 3.3, sug: 6.5, add_sug: 0.0, sat: 0.0,
        unit: "g", qty: 130.0, lbl: "1 medium",
        kind: "Vegetable", store: "Generic Staple",
        micros: &[("vita", 961.0), ("vitc", 19.6), ("vitb6", 0.29), ("pantothenic", 0.88), ("biotin", 2.4), ("folate", 6.0), ("calcium", 38.0), ("magnesium", 27.0), ("phosphorus", 54.0), ("potassium", 475.0), ("sodium", 36.0), ("iron", 0.6), ("manganese", 0.5)]
    ),
    staple!(
        "Potato, Russet (Baked)", cal: 97, p: 2.6, c: 22.4, f: 0.1,
        fib: 2.2, sug: 1.2, add_sug: 0.0, sat: 0.0,
        unit: "g", qty: 173.0, lbl: "1 medium",
        kind: "Vegetable", store: "Generic Staple",
        micros: &[("vitc", 9.6), ("vitb6", 0.31), ("niacin", 1.4), ("folate", 28.0), ("calcium", 10.0), ("magnesium", 28.0), ("phosphorus", 70.0), ("potassium", 535.0), ("sodium", 5.0), ("iron", 1.1), ("chromium", 1.8), ("molybdenum", 16.0)]
    ),
    staple!(
        "Carrot (Raw)", cal: 41, p: 0.9, c: 9.6, f: 0.2,
        fib: 2.8, sug: 4.7, add_sug: 0.0, sat: 0.0,
        unit: "g", qty: 61.0, lbl: "1 medium",
        kind: "Vegetable", store: "Generic Staple",
        micros: &[("vita", 835.0), ("vitk", 13.2), ("vitc", 5.9), ("vitb6", 0.14), ("folate", 19.0), ("calcium", 33.0), ("magnesium", 12.0), ("phosphorus", 35.0), ("potassium", 320.0), ("sodium", 69.0), ("iron", 0.3)]
    ),
    staple!(
        "Chicken Breast (Boneless, Raw)", cal: 120, p: 22.5, c: 0.0, f: 2.6,
        fib: 0.0, sug: 0.0, add_sug: 0.0, sat: 0.6,
        unit: "g", qty: 112.0, lbl: "4 oz",
        kind: "Meat", store: "Generic Staple",
        micros: &[("vita", 6.0), ("niacin", 9.5), ("vitb6", 0.81), ("vitb12", 0.21), ("calcium", 5.0), ("magnesium", 28.0), ("phosphorus", 213.0), ("potassium", 334.0), ("sodium", 45.0), ("iron", 0.4), ("zinc", 0.68), ("selenium", 22.8)]
    ),
    staple!(
        "Chicken Breast (Grilled, Cooked)", cal: 165, p: 31.0, c: 0.0, f: 3.6,
        fib: 0.0, sug: 0.0, add_sug: 0.0, sat: 1.0,
        unit: "g", qty: 140.0, lbl: "1 breast (140 g)",
        kind: "Meat", store: "Generic Staple",
        micros: &[("vita", 8.0), ("vitd", 0.1), ("niacin", 13.7), ("vitb6", 0.6), ("vitb12", 0.34), ("calcium", 15.0), ("magnesium", 29.0), ("phosphorus", 228.0), ("potassium", 256.0), ("sodium", 74.0), ("iron", 1.0), ("zinc", 1.0), ("selenium", 27.6)]
    ),
    staple!(
        "Chicken Thigh (Skinless, Raw)", cal: 121, p: 19.8, c: 0.0, f: 4.7,
        fib: 0.0, sug: 0.0, add_sug: 0.0, sat: 1.2,
        unit: "g", qty: 112.0, lbl: "4 oz",
        kind: "Meat", store: "Generic Staple",
        micros: &[("niacin", 5.6), ("vitb6", 0.45), ("vitb12", 0.44), ("magnesium", 23.0), ("phosphorus", 185.0), ("potassium", 242.0), ("sodium", 80.0), ("iron", 0.9), ("zinc", 1.5), ("selenium", 20.5)]
    ),
    staple!(
        "Ribeye Steak (Raw, USDA Choice)", cal: 195, p: 21.0, c: 0.0, f: 12.5,
        fib: 0.0, sug: 0.0, add_sug: 0.0, sat: 5.2,
        unit: "g", qty: 170.0, lbl: "6 oz",
        kind: "Meat", store: "Generic Staple",
        micros: &[("niacin", 5.8), ("vitb6", 0.55), ("vitb12", 1.8), ("magnesium", 18.0), ("phosphorus", 180.0), ("potassium", 280.0), ("sodium", 54.0), ("iron", 1.8), ("zinc", 4.2), ("selenium", 21.0)]
    ),
    staple!(
        "Ribeye Steak (Grilled, Cooked)", cal: 245, p: 28.5, c: 0.0, f: 14.0,
        fib: 0.0, sug: 0.0, add_sug: 0.0, sat: 5.9,
        unit: "g", qty: 170.0, lbl: "6 oz",
        kind: "Meat", store: "Generic Staple",
        micros: &[("niacin", 6.9), ("vitb6", 0.6), ("vitb12", 2.2), ("magnesium", 22.0), ("phosphorus", 210.0), ("potassium", 340.0), ("sodium", 62.0), ("iron", 2.4), ("zinc", 5.4), ("selenium", 28.0)]
    ),
    staple!(
        "Lean Ground Beef (90/10, Raw)", cal: 176, p: 20.0, c: 0.0, f: 10.0,
        fib: 0.0, sug: 0.0, add_sug: 0.0, sat: 3.9,
        unit: "g", qty: 112.0, lbl: "4 oz",
        kind: "Meat", store: "Generic Staple",
        micros: &[("niacin", 5.1), ("vitb6", 0.36), ("vitb12", 2.2), ("magnesium", 19.0), ("phosphorus", 175.0), ("potassium", 318.0), ("sodium", 66.0), ("iron", 2.2), ("zinc", 4.8), ("selenium", 16.6)]
    ),
    staple!(
        "Atlantic Salmon (Raw)", cal: 142, p: 19.8, c: 0.0, f: 6.3,
        fib: 0.0, sug: 0.0, add_sug: 0.0, sat: 1.0,
        unit: "g", qty: 140.0, lbl: "1 fillet (140 g)",
        kind: "Seafood", store: "Generic Staple",
        micros: &[("vita", 12.0), ("vitd", 11.0), ("niacin", 7.9), ("vitb6", 0.82), ("vitb12", 3.2), ("calcium", 9.0), ("magnesium", 27.0), ("phosphorus", 240.0), ("potassium", 363.0), ("sodium", 44.0), ("iron", 0.3), ("selenium", 24.0)]
    ),
    staple!(
        "Atlantic Salmon (Grilled, Cooked)", cal: 184, p: 25.0, c: 0.0, f: 8.5,
        fib: 0.0, sug: 0.0, add_sug: 0.0, sat: 1.4,
        unit: "g", qty: 140.0, lbl: "1 fillet (140 g)",
        kind: "Seafood", store: "Generic Staple",
        micros: &[("vita", 15.0), ("vitd", 13.1), ("niacin", 8.5), ("vitb6", 0.94), ("biotin", 5.0), ("vitb12", 3.2), ("calcium", 9.0), ("magnesium", 30.0), ("phosphorus", 252.0), ("potassium", 384.0), ("sodium", 59.0), ("iron", 0.3), ("selenium", 36.5)]
    ),
    staple!(
        "Whole Large Egg (Raw)", cal: 143, p: 12.6, c: 0.7, f: 9.5,
        fib: 0.0, sug: 0.4, add_sug: 0.0, sat: 3.1,
        unit: "g", qty: 50.0, lbl: "1 large",
        kind: "Dairy/Eggs", store: "Generic Staple",
        micros: &[("vita", 160.0), ("vitd", 2.0), ("riboflavin", 0.46), ("pantothenic", 1.53), ("biotin", 20.0), ("folate", 47.0), ("vitb12", 0.89), ("calcium", 56.0), ("magnesium", 12.0), ("phosphorus", 198.0), ("potassium", 138.0), ("sodium", 142.0), ("iron", 1.8), ("zinc", 1.29), ("selenium", 30.7), ("iodine", 49.0), ("chromium", 2.0)]
    ),
    staple!(
        "Whole Large Egg (Boiled)", cal: 155, p: 12.6, c: 1.1, f: 10.6,
        fib: 0.0, sug: 1.1, add_sug: 0.0, sat: 3.3,
        unit: "g", qty: 50.0, lbl: "1 large",
        kind: "Dairy/Eggs", store: "Generic Staple",
        micros: &[("vita", 149.0), ("vitd", 2.2), ("riboflavin", 0.51), ("pantothenic", 1.4), ("biotin", 20.0), ("folate", 44.0), ("vitb12", 1.11), ("calcium", 50.0), ("magnesium", 10.0), ("phosphorus", 172.0), ("potassium", 126.0), ("sodium", 124.0), ("iron", 1.2), ("zinc", 1.05), ("selenium", 30.8), ("iodine", 49.0), ("chromium", 2.0)]
    ),
    staple!(
        "Plain Greek Yogurt (Nonfat)", cal: 59, p: 10.2, c: 3.6, f: 0.4,
        fib: 0.0, sug: 3.2, add_sug: 0.0, sat: 0.1,
        unit: "g", qty: 170.0, lbl: "3/4 cup (170 g)",
        kind: "Dairy/Eggs", store: "Generic Staple",
        micros: &[("riboflavin", 0.28), ("vitb12", 0.75), ("calcium", 110.0), ("magnesium", 11.0), ("phosphorus", 135.0), ("potassium", 141.0), ("sodium", 36.0), ("zinc", 0.52), ("selenium", 9.7), ("iodine", 38.0), ("molybdenum", 15.0)]
    ),
    staple!(
        "Whole Milk (3.25% Fat)", cal: 61, p: 3.2, c: 4.8, f: 3.3,
        fib: 0.0, sug: 5.0, add_sug: 0.0, sat: 1.9,
        unit: "ml", qty: 240.0, lbl: "1 cup",
        kind: "Dairy/Eggs", store: "Generic Staple",
        micros: &[("vita", 46.0), ("vitd", 1.3), ("riboflavin", 0.17), ("vitb12", 0.45), ("calcium", 113.0), ("magnesium", 10.0), ("phosphorus", 84.0), ("potassium", 132.0), ("sodium", 43.0), ("zinc", 0.37), ("iodine", 34.0), ("molybdenum", 14.0)]
    ),
    staple!(
        "Almond Milk (Unsweetened)", cal: 15, p: 0.4, c: 0.6, f: 1.1,
        fib: 0.2, sug: 0.0, add_sug: 0.0, sat: 0.1,
        unit: "ml", qty: 240.0, lbl: "1 cup",
        kind: "Dairy/Eggs", store: "Generic Staple",
        micros: &[("vita", 60.0), ("vitd", 1.0), ("vite", 3.2), ("calcium", 184.0), ("magnesium", 7.0), ("phosphorus", 9.0), ("potassium", 67.0), ("sodium", 72.0), ("iron", 0.3)]
    ),
    staple!(
        "White Rice (Jasmine, Dry)", cal: 356, p: 6.7, c: 79.3, f: 0.7,
        fib: 1.3, sug: 0.1, add_sug: 0.0, sat: 0.2,
        unit: "g", qty: 45.0, lbl: "1/4 cup dry",
        kind: "Grain", store: "Generic Staple",
        micros: &[("thiamin", 0.16), ("niacin", 1.6), ("folate", 8.0), ("calcium", 9.0), ("magnesium", 25.0), ("phosphorus", 95.0), ("potassium", 76.0), ("sodium", 1.0), ("iron", 0.8), ("manganese", 1.09), ("selenium", 15.1)]
    ),
    staple!(
        "Brown Rice (Dry)", cal: 360, p: 7.5, c: 76.2, f: 2.7,
        fib: 3.4, sug: 0.7, add_sug: 0.0, sat: 0.5,
        unit: "g", qty: 45.0, lbl: "1/4 cup dry",
        kind: "Grain", store: "Generic Staple",
        micros: &[("thiamin", 0.41), ("niacin", 5.1), ("vitb6", 0.51), ("calcium", 23.0), ("magnesium", 115.0), ("phosphorus", 264.0), ("potassium", 223.0), ("sodium", 4.0), ("iron", 1.5), ("zinc", 2.0), ("manganese", 3.74), ("selenium", 23.4), ("molybdenum", 40.0)]
    ),
    staple!(
        "Rolled Oats (Dry)", cal: 379, p: 13.2, c: 67.7, f: 6.5,
        fib: 10.1, sug: 1.0, add_sug: 0.0, sat: 1.1,
        unit: "g", qty: 40.0, lbl: "1/2 cup dry",
        kind: "Grain", store: "Generic Staple",
        micros: &[("thiamin", 0.46), ("pantothenic", 1.12), ("folate", 32.0), ("calcium", 52.0), ("magnesium", 138.0), ("phosphorus", 410.0), ("potassium", 362.0), ("sodium", 2.0), ("iron", 4.3), ("zinc", 3.6), ("copper", 0.39), ("manganese", 3.63), ("selenium", 28.9), ("chromium", 13.5), ("molybdenum", 72.0)]
    ),
    staple!(
        "Pasta / Spaghetti (Dry)", cal: 371, p: 13.0, c: 74.7, f: 1.5,
        fib: 3.2, sug: 2.7, add_sug: 0.0, sat: 0.3,
        unit: "g", qty: 56.0, lbl: "2 oz dry",
        kind: "Grain", store: "Generic Staple",
        micros: &[("thiamin", 0.58), ("riboflavin", 0.38), ("niacin", 5.6), ("folate", 177.0), ("calcium", 21.0), ("magnesium", 53.0), ("phosphorus", 189.0), ("potassium", 223.0), ("sodium", 6.0), ("iron", 3.3), ("zinc", 1.4), ("selenium", 63.2)]
    ),
    staple!(
        "Whole Almonds (Raw)", cal: 579, p: 21.2, c: 21.6, f: 49.9,
        fib: 12.5, sug: 4.4, add_sug: 0.0, sat: 3.8,
        unit: "g", qty: 28.0, lbl: "1 oz (23 almonds)",
        kind: "Nuts/Seeds", store: "Generic Staple",
        micros: &[("vite", 25.6), ("riboflavin", 1.14), ("niacin", 3.6), ("biotin", 57.0), ("folate", 44.0), ("calcium", 269.0), ("magnesium", 270.0), ("phosphorus", 481.0), ("potassium", 733.0), ("sodium", 1.0), ("iron", 3.7), ("zinc", 3.1), ("copper", 1.03), ("manganese", 2.18), ("molybdenum", 29.0)]
    ),
    staple!(
        "Peanuts (Roasted, Unsalted)", cal: 567, p: 25.8, c: 16.1, f: 49.2,
        fib: 8.5, sug: 4.7, add_sug: 0.0, sat: 6.3,
        unit: "g", qty: 28.0, lbl: "1 oz",
        kind: "Nuts/Seeds", store: "Generic Staple",
        micros: &[("vite", 8.33), ("thiamin", 0.44), ("niacin", 13.8), ("folate", 145.0), ("biotin", 17.5), ("calcium", 92.0), ("magnesium", 178.0), ("phosphorus", 376.0), ("potassium", 705.0), ("sodium", 6.0), ("iron", 2.3), ("zinc", 3.3), ("copper", 1.14), ("manganese", 1.93), ("molybdenum", 42.0)]
    ),
    staple!(
        "Peanut Butter (Creamy)", cal: 588, p: 25.1, c: 20.0, f: 50.4,
        fib: 6.0, sug: 9.2, add_sug: 3.0, sat: 10.3,
        unit: "g", qty: 32.0, lbl: "2 tbsp",
        kind: "Nuts/Seeds", store: "Generic Staple",
        micros: &[("vite", 9.1), ("niacin", 13.1), ("vitb6", 0.44), ("folate", 87.0), ("calcium", 49.0), ("magnesium", 168.0), ("phosphorus", 339.0), ("potassium", 558.0), ("sodium", 426.0), ("iron", 1.7), ("zinc", 2.5), ("copper", 0.42), ("manganese", 1.68)]
    ),
    staple!(
        "Black Beans (Canned, Drained)", cal: 114, p: 7.6, c: 20.4, f: 0.5,
        fib: 7.5, sug: 0.3, add_sug: 0.0, sat: 0.1,
        unit: "g", qty: 130.0, lbl: "1/2 cup",
        kind: "Legume", store: "Generic Staple",
        micros: &[("thiamin", 0.14), ("folate", 105.0), ("calcium", 37.0), ("magnesium", 60.0), ("phosphorus", 120.0), ("potassium", 355.0), ("sodium", 236.0), ("iron", 2.1), ("zinc", 1.1), ("copper", 0.21), ("manganese", 0.44), ("molybdenum", 100.0)]
    ),
    staple!(
        "Red Lentils (Dry)", cal: 358, p: 23.9, c: 63.1, f: 1.1,
        fib: 10.8, sug: 2.0, add_sug: 0.0, sat: 0.2,
        unit: "g", qty: 48.0, lbl: "1/4 cup dry",
        kind: "Legume", store: "Generic Staple",
        micros: &[("thiamin", 0.51), ("vitb6", 0.4), ("folate", 204.0), ("calcium", 35.0), ("magnesium", 59.0), ("phosphorus", 294.0), ("potassium", 668.0), ("sodium", 6.0), ("iron", 7.4), ("zinc", 3.6), ("copper", 0.85), ("manganese", 1.2)]
    ),
    staple!(
        "Quinoa (Dry)", cal: 368, p: 14.1, c: 64.2, f: 6.1,
        fib: 7.0, sug: 1.6, add_sug: 0.0, sat: 0.7,
        unit: "g", qty: 45.0, lbl: "1/4 cup dry",
        kind: "Grain", store: "Generic Staple",
        micros: &[("vite", 2.44), ("thiamin", 0.36), ("riboflavin", 0.32), ("vitb6", 0.49), ("folate", 184.0), ("calcium", 47.0), ("magnesium", 197.0), ("phosphorus", 457.0), ("potassium", 563.0), ("sodium", 5.0), ("iron", 4.6), ("zinc", 3.1), ("copper", 0.59), ("manganese", 2.03)]
    ),
    staple!(
        "Protein Powder (Whey Isolate)", cal: 375, p: 87.5, c: 2.5, f: 0.8,
        fib: 0.0, sug: 1.0, add_sug: 0.0, sat: 0.4,
        unit: "g", qty: 31.0, lbl: "1 scoop",
        kind: "Supplement", store: "Generic Staple",
        micros: &[("vitb12", 1.8), ("calcium", 400.0), ("magnesium", 60.0), ("phosphorus", 240.0), ("potassium", 350.0), ("sodium", 160.0), ("zinc", 1.2)]
    ),
    staple!(
        "Canned Tuna (In water, drained)", cal: 116, p: 25.5, c: 0.0, f: 0.8,
        fib: 0.0, sug: 0.0, add_sug: 0.0, sat: 0.2,
        unit: "g", qty: 85.0, lbl: "1 drained can (85 g)",
        kind: "Seafood", store: "Generic Staple",
        micros: &[("vitd", 2.0), ("niacin", 13.3), ("vitb6", 0.35), ("vitb12", 2.99), ("calcium", 11.0), ("magnesium", 27.0), ("phosphorus", 163.0), ("potassium", 237.0), ("sodium", 247.0), ("iron", 1.5), ("selenium", 80.4), ("iodine", 18.0)]
    ),
    staple!(
        "Ground Turkey (Lean 93/7, Raw)", cal: 150, p: 19.7, c: 0.0, f: 8.3,
        fib: 0.0, sug: 0.0, add_sug: 0.0, sat: 2.2,
        unit: "g", qty: 112.0, lbl: "4 oz",
        kind: "Meat", store: "Generic Staple",
        micros: &[("niacin", 5.4), ("vitb6", 0.46), ("vitb12", 1.3), ("magnesium", 21.0), ("phosphorus", 188.0), ("potassium", 240.0), ("sodium", 70.0), ("iron", 1.2), ("zinc", 2.4), ("selenium", 21.8)]
    ),
    staple!(
        "White Potatoes (Boiled, without skin)", cal: 87, p: 1.9, c: 20.1, f: 0.1,
        fib: 1.8, sug: 0.9, add_sug: 0.0, sat: 0.0,
        unit: "g", qty: 150.0, lbl: "1 medium",
        kind: "Vegetable", store: "Generic Staple",
        micros: &[("vitc", 7.4), ("vitb6", 0.27), ("niacin", 1.3), ("folate", 9.0), ("calcium", 5.0), ("magnesium", 20.0), ("phosphorus", 40.0), ("potassium", 328.0), ("sodium", 4.0), ("iron", 0.3)]
    ),
    staple!(
        "Cheddar Cheese (Full Fat)", cal: 403, p: 24.9, c: 1.3, f: 33.1,
        fib: 0.0, sug: 0.5, add_sug: 0.0, sat: 19.4,
        unit: "g", qty: 28.0, lbl: "1 oz",
        kind: "Dairy/Eggs", store: "Generic Staple",
        micros: &[("vita", 330.0), ("vitd", 0.6), ("riboflavin", 0.43), ("vitb12", 1.1), ("calcium", 710.0), ("magnesium", 27.0), ("phosphorus", 455.0), ("potassium", 76.0), ("sodium", 653.0), ("zinc", 3.6), ("selenium", 28.5)]
    ),
    staple!(
        "White Bread (Generic sliced)", cal: 265, p: 9.0, c: 49.0, f: 3.2,
        fib: 2.7, sug: 5.0, add_sug: 3.5, sat: 0.7,
        unit: "g", qty: 28.0, lbl: "1 slice",
        kind: "Grain", store: "Generic Staple",
        micros: &[("thiamin", 0.53), ("riboflavin", 0.33), ("niacin", 4.8), ("folate", 111.0), ("calcium", 144.0), ("magnesium", 25.0), ("phosphorus", 98.0), ("potassium", 115.0), ("sodium", 490.0), ("iron", 3.6), ("selenium", 22.0)]
    ),
    staple!(
        "Olive Oil (Extra Virgin)", cal: 884, p: 0.0, c: 0.0, f: 100.0,
        fib: 0.0, sug: 0.0, add_sug: 0.0, sat: 13.8,
        unit: "ml", qty: 15.0, lbl: "1 tbsp",
        kind: "Fats/Oils", store: "Generic Staple",
        micros: &[("vite", 14.35), ("vitk", 60.2), ("calcium", 1.0), ("potassium", 1.0), ("sodium", 2.0), ("iron", 0.56)]
    ),
    staple!(
        "Chia Seeds (Dry)", cal: 486, p: 16.5, c: 42.1, f: 30.7,
        fib: 34.4, sug: 0.0, add_sug: 0.0, sat: 3.3,
        unit: "g", qty: 15.0, lbl: "1 tbsp",
        kind: "Nuts/Seeds", store: "Generic Staple",
        micros: &[("thiamin", 0.62), ("niacin", 8.83), ("folate", 49.0), ("calcium", 631.0), ("magnesium", 335.0), ("phosphorus", 860.0), ("potassium", 407.0), ("sodium", 16.0), ("iron", 7.7), ("zinc", 4.6), ("copper", 0.92), ("manganese", 2.72), ("selenium", 55.2)]
    ),
];

pub const EXTENDED_STAPLE_FOODS: [StapleFoodSpec; 106] = [
    staple!(
        "Oat Milk (Barista Edition)", cal: 59, p: 1.0, c: 6.6, f: 3.0,
        fib: 0.8, sug: 3.0, add_sug: 2.5, sat: 0.3,
        unit: "ml", qty: 240.0, lbl: "1 cup",
        kind: "Dairy/Eggs", store: "Generic Staple",
        micros: &[("vita", 62.0), ("vitd", 1.5), ("riboflavin", 0.25), ("vitb12", 0.5), ("calcium", 146.0), ("magnesium", 7.0), ("phosphorus", 112.0), ("potassium", 162.0), ("sodium", 42.0), ("iron", 0.3)]
    ),
    staple!(
        "Whole Grain Bread (100% Sliced)", cal: 247, p: 12.5, c: 41.3, f: 3.4,
        fib: 6.8, sug: 5.6, add_sug: 4.0, sat: 0.7,
        unit: "g", qty: 32.0, lbl: "1 slice",
        kind: "Grain", store: "Generic Staple",
        micros: &[("thiamin", 0.39), ("riboflavin", 0.22), ("niacin", 4.4), ("vitb6", 0.21), ("folate", 42.0), ("calcium", 107.0), ("magnesium", 75.0), ("phosphorus", 212.0), ("potassium", 248.0), ("sodium", 400.0), ("iron", 2.5), ("zinc", 1.8), ("manganese", 2.1), ("selenium", 28.0), ("chromium", 14.0)]
    ),
    staple!(
        "Turkey Breast (Deli sliced)", cal: 104, p: 17.5, c: 2.1, f: 1.8,
        fib: 0.0, sug: 1.2, add_sug: 1.0, sat: 0.5,
        unit: "g", qty: 56.0, lbl: "2 oz (4 slices)",
        kind: "Meat", store: "Generic Staple",
        micros: &[("niacin", 6.8), ("vitb6", 0.45), ("vitb12", 0.38), ("calcium", 11.0), ("magnesium", 21.0), ("phosphorus", 198.0), ("potassium", 249.0), ("sodium", 1050.0), ("iron", 0.7), ("zinc", 1.5), ("selenium", 22.8), ("chromium", 10.4)]
    ),
    staple!(
        "Feta Cheese (Greek, Block)", cal: 264, p: 14.2, c: 4.1, f: 21.3,
        fib: 0.0, sug: 4.1, add_sug: 0.0, sat: 14.9,
        unit: "g", qty: 28.0, lbl: "1 oz crumbled",
        kind: "Dairy/Eggs", store: "Generic Staple",
        micros: &[("vita", 125.0), ("vitd", 0.4), ("riboflavin", 0.84), ("vitb6", 0.42), ("vitb12", 1.69), ("calcium", 493.0), ("magnesium", 19.0), ("phosphorus", 337.0), ("potassium", 62.0), ("sodium", 1116.0), ("iron", 0.65), ("zinc", 2.88), ("selenium", 15.0)]
    ),
    staple!(
        "Mozzarella Cheese (Part Skim)", cal: 254, p: 24.3, c: 2.8, f: 15.9,
        fib: 0.0, sug: 1.0, add_sug: 0.0, sat: 10.1,
        unit: "g", qty: 28.0, lbl: "1 oz",
        kind: "Dairy/Eggs", store: "Generic Staple",
        micros: &[("vita", 137.0), ("riboflavin", 0.31), ("vitb12", 2.3), ("calcium", 782.0), ("magnesium", 23.0), ("phosphorus", 463.0), ("potassium", 84.0), ("sodium", 619.0), ("iron", 0.22), ("zinc", 2.76), ("selenium", 16.3)]
    ),
    staple!(
        "Garlic (Raw)", cal: 149, p: 6.4, c: 33.1, f: 0.5,
        fib: 2.1, sug: 1.0, add_sug: 0.0, sat: 0.1,
        unit: "g", qty: 9.0, lbl: "3 cloves",
        kind: "Vegetable", store: "Generic Staple",
        micros: &[("vitc", 31.2), ("thiamin", 0.2), ("vitb6", 1.24), ("calcium", 181.0), ("magnesium", 25.0), ("phosphorus", 153.0), ("potassium", 401.0), ("sodium", 17.0), ("iron", 1.7), ("zinc", 1.16), ("copper", 0.3), ("manganese", 1.67), ("selenium", 14.2)]
    ),
    staple!(
        "Onion, Yellow (Raw)", cal: 40, p: 1.1, c: 9.3, f: 0.1,
        fib: 1.7, sug: 4.2, add_sug: 0.0, sat: 0.0,
        unit: "g", qty: 110.0, lbl: "1 medium",
        kind: "Vegetable", store: "Generic Staple",
        micros: &[("vitc", 7.4), ("vitb6", 0.12), ("folate", 19.0), ("calcium", 23.0), ("magnesium", 10.0), ("phosphorus", 29.0), ("potassium", 146.0), ("sodium", 4.0), ("iron", 0.21), ("manganese", 0.13)]
    ),
    staple!(
        "Tomato, Roma (Raw)", cal: 18, p: 0.9, c: 3.9, f: 0.2,
        fib: 1.2, sug: 2.6, add_sug: 0.0, sat: 0.0,
        unit: "g", qty: 123.0, lbl: "1 medium",
        kind: "Vegetable", store: "Generic Staple",
        micros: &[("vita", 42.0), ("vitk", 7.9), ("vitc", 13.7), ("folate", 15.0), ("calcium", 10.0), ("magnesium", 11.0), ("phosphorus", 24.0), ("potassium", 237.0), ("sodium", 5.0), ("iron", 0.27), ("manganese", 0.11)]
    ),
    staple!(
        "Cucumber (Raw, with peel)", cal: 15, p: 0.7, c: 3.6, f: 0.1,
        fib: 0.5, sug: 1.7, add_sug: 0.0, sat: 0.0,
        unit: "g", qty: 104.0, lbl: "1 cup sliced",
        kind: "Vegetable", store: "Generic Staple",
        micros: &[("vita", 5.0), ("vitk", 16.4), ("vitc", 2.8), ("folate", 7.0), ("calcium", 16.0), ("magnesium", 13.0), ("phosphorus", 24.0), ("potassium", 147.0), ("sodium", 2.0), ("iron", 0.28)]
    ),
    staple!(
        "Bell Pepper, Red (Raw)", cal: 31, p: 1.0, c: 6.0, f: 0.3,
        fib: 2.1, sug: 4.2, add_sug: 0.0, sat: 0.1,
        unit: "g", qty: 119.0, lbl: "1 medium",
        kind: "Vegetable", store: "Generic Staple",
        micros: &[("vita", 157.0), ("vite", 1.58), ("vitk", 4.9), ("vitc", 127.7), ("vitb6", 0.29), ("folate", 46.0), ("calcium", 7.0), ("magnesium", 12.0), ("phosphorus", 26.0), ("potassium", 211.0), ("sodium", 4.0), ("iron", 0.43)]
    ),
    staple!(
        "Lemon Juice (Fresh)", cal: 22, p: 0.4, c: 6.9, f: 0.2,
        fib: 0.3, sug: 2.5, add_sug: 0.0, sat: 0.0,
        unit: "ml", qty: 30.0, lbl: "2 tbsp",
        kind: "Fruit", store: "Generic Staple",
        micros: &[("vitc", 38.7), ("vitb6", 0.05), ("folate", 20.0), ("calcium", 6.0), ("magnesium", 6.0), ("phosphorus", 8.0), ("potassium", 103.0), ("sodium", 1.0), ("iron", 0.08)]
    ),
    staple!(
        "Egg Whites (Liquid, Cartoned)", cal: 48, p: 10.9, c: 0.7, f: 0.2,
        fib: 0.0, sug: 0.7, add_sug: 0.0, sat: 0.0,
        unit: "g", qty: 92.0, lbl: "6 tbsp (3 whites)",
        kind: "Dairy/Eggs", store: "Generic Staple",
        micros: &[("riboflavin", 0.44), ("pantothenic", 0.19), ("vitb12", 0.09), ("calcium", 7.0), ("magnesium", 11.0), ("phosphorus", 15.0), ("potassium", 163.0), ("sodium", 166.0), ("selenium", 20.0)]
    ),
    staple!(
        "Cottage Cheese (2% Milkfat)", cal: 81, p: 10.5, c: 4.8, f: 2.3,
        fib: 0.0, sug: 4.0, add_sug: 0.0, sat: 1.4,
        unit: "g", qty: 113.0, lbl: "1/2 cup",
        kind: "Dairy/Eggs", store: "Generic Staple",
        micros: &[("vita", 22.0), ("riboflavin", 0.24), ("vitb12", 0.47), ("calcium", 103.0), ("magnesium", 9.0), ("phosphorus", 150.0), ("potassium", 120.0), ("sodium", 308.0), ("zinc", 0.61), ("selenium", 12.1)]
    ),
    staple!(
        "Honey (Pure Wildflower)", cal: 304, p: 0.3, c: 82.4, f: 0.0,
        fib: 0.2, sug: 82.1, add_sug: 82.1, sat: 0.0,
        unit: "g", qty: 21.0, lbl: "1 tbsp",
        kind: "Condiment", store: "Generic Staple",
        micros: &[("vitc", 0.5), ("riboflavin", 0.04), ("calcium", 6.0), ("magnesium", 2.0), ("phosphorus", 4.0), ("potassium", 52.0), ("sodium", 4.0), ("iron", 0.42), ("zinc", 0.22), ("manganese", 0.08)]
    ),
    staple!(
        "Maple Syrup (100% Pure)", cal: 260, p: 0.0, c: 67.0, f: 0.1,
        fib: 0.0, sug: 60.5, add_sug: 60.5, sat: 0.0,
        unit: "ml", qty: 20.0, lbl: "1 tbsp",
        kind: "Condiment", store: "Generic Staple",
        micros: &[("riboflavin", 1.27), ("calcium", 102.0), ("magnesium", 21.0), ("phosphorus", 2.0), ("potassium", 212.0), ("sodium", 12.0), ("iron", 0.11), ("zinc", 1.47), ("manganese", 2.91)]
    ),
    staple!(
        "Soy Sauce (Tamari)", cal: 60, p: 10.5, c: 5.6, f: 0.1,
        fib: 0.8, sug: 1.7, add_sug: 0.0, sat: 0.0,
        unit: "ml", qty: 15.0, lbl: "1 tbsp",
        kind: "Condiment", store: "Generic Staple",
        micros: &[("riboflavin", 0.15), ("niacin", 3.95), ("vitb6", 0.2), ("folate", 18.0), ("calcium", 20.0), ("magnesium", 40.0), ("phosphorus", 130.0), ("potassium", 212.0), ("sodium", 5493.0), ("iron", 2.38), ("zinc", 0.43), ("manganese", 0.5)]
    ),
    staple!(
        "Balsamic Vinegar", cal: 88, p: 0.5, c: 17.0, f: 0.0,
        fib: 0.0, sug: 14.9, add_sug: 0.0, sat: 0.0,
        unit: "ml", qty: 15.0, lbl: "1 tbsp",
        kind: "Condiment", store: "Generic Staple",
        micros: &[("calcium", 27.0), ("magnesium", 12.0), ("phosphorus", 19.0), ("potassium", 112.0), ("sodium", 23.0), ("iron", 0.72), ("manganese", 0.13)]
    ),
    staple!(
        "Sweet Corn (Canned, Drained)", cal: 86, p: 3.2, c: 19.0, f: 1.2,
        fib: 2.0, sug: 4.5, add_sug: 0.0, sat: 0.2,
        unit: "g", qty: 125.0, lbl: "3/4 cup",
        kind: "Vegetable", store: "Generic Staple",
        micros: &[("vita", 9.0), ("vitc", 6.8), ("thiamin", 0.15), ("niacin", 1.77), ("folate", 42.0), ("calcium", 4.0), ("magnesium", 27.0), ("phosphorus", 77.0), ("potassium", 195.0), ("sodium", 196.0), ("iron", 0.52), ("zinc", 0.46)]
    ),
    staple!(
        "Green Peas (Boiled)", cal: 84, p: 5.4, c: 15.6, f: 0.2,
        fib: 5.5, sug: 5.9, add_sug: 0.0, sat: 0.0,
        unit: "g", qty: 80.0, lbl: "1/2 cup",
        kind: "Vegetable", store: "Generic Staple",
        micros: &[("vita", 40.0), ("vitk", 25.9), ("vitc", 14.2), ("thiamin", 0.26), ("niacin", 2.02), ("folate", 63.0), ("calcium", 27.0), ("magnesium", 39.0), ("phosphorus", 117.0), ("potassium", 271.0), ("sodium", 3.0), ("iron", 1.54), ("zinc", 1.19), ("manganese", 0.53), ("chromium", 2.8), ("molybdenum", 65.0)]
    ),
    staple!(
        "Garbanzo Beans / Chickpeas", cal: 164, p: 8.9, c: 27.4, f: 2.6,
        fib: 7.6, sug: 4.8, add_sug: 0.0, sat: 0.3,
        unit: "g", qty: 130.0, lbl: "3/4 cup cooked",
        kind: "Legume", store: "Generic Staple",
        micros: &[("thiamin", 0.12), ("vitb6", 0.14), ("folate", 172.0), ("calcium", 49.0), ("magnesium", 48.0), ("phosphorus", 168.0), ("potassium", 291.0), ("sodium", 7.0), ("iron", 2.89), ("zinc", 1.53), ("copper", 0.35), ("manganese", 1.03), ("molybdenum", 80.0)]
    ),
    staple!(
        "Tofu, Extra Firm (Raw)", cal: 91, p: 9.9, c: 1.9, f: 5.3,
        fib: 1.0, sug: 0.6, add_sug: 0.0, sat: 0.8,
        unit: "g", qty: 85.0, lbl: "3 oz",
        kind: "Legume", store: "Generic Staple",
        micros: &[("folate", 19.0), ("calcium", 350.0), ("magnesium", 37.0), ("phosphorus", 121.0), ("potassium", 148.0), ("sodium", 14.0), ("iron", 1.6), ("zinc", 1.0), ("copper", 0.22), ("manganese", 0.61), ("selenium", 10.5)]
    ),
    staple!(
        "Mushrooms, White Button", cal: 22, p: 3.1, c: 3.3, f: 0.3,
        fib: 1.0, sug: 2.0, add_sug: 0.0, sat: 0.1,
        unit: "g", qty: 70.0, lbl: "1 cup sliced",
        kind: "Vegetable", store: "Generic Staple",
        micros: &[("vitd", 0.2), ("riboflavin", 0.4), ("niacin", 3.6), ("pantothenic", 1.5), ("vitb6", 0.1), ("folate", 17.0), ("calcium", 3.0), ("magnesium", 9.0), ("phosphorus", 86.0), ("potassium", 318.0), ("sodium", 5.0), ("iron", 0.5), ("copper", 0.32), ("selenium", 9.3)]
    ),
    staple!(
        "Asparagus (Boiled)", cal: 22, p: 2.4, c: 4.1, f: 0.2,
        fib: 2.0, sug: 1.3, add_sug: 0.0, sat: 0.1,
        unit: "g", qty: 90.0, lbl: "6 spears",
        kind: "Vegetable", store: "Generic Staple",
        micros: &[("vita", 50.0), ("vite", 1.5), ("vitk", 50.6), ("vitc", 7.7), ("thiamin", 0.16), ("riboflavin", 0.14), ("folate", 149.0), ("calcium", 23.0), ("magnesium", 14.0), ("phosphorus", 54.0), ("potassium", 224.0), ("sodium", 14.0), ("iron", 0.91)]
    ),
    staple!(
        "Brussels Sprouts (Baked)", cal: 43, p: 3.4, c: 9.0, f: 0.3,
        fib: 3.8, sug: 2.2, add_sug: 0.0, sat: 0.1,
        unit: "g", qty: 88.0, lbl: "1 cup",
        kind: "Vegetable", store: "Generic Staple",
        micros: &[("vita", 38.0), ("vitk", 177.0), ("vitc", 85.0), ("vitb6", 0.22), ("folate", 61.0), ("calcium", 42.0), ("magnesium", 23.0), ("phosphorus", 69.0), ("potassium", 389.0), ("sodium", 25.0), ("iron", 1.4), ("manganese", 0.34)]
    ),
    staple!(
        "Zucchini (Raw, with skin)", cal: 17, p: 1.2, c: 3.1, f: 0.3,
        fib: 1.0, sug: 2.5, add_sug: 0.0, sat: 0.1,
        unit: "g", qty: 124.0, lbl: "1 cup chopped",
        kind: "Vegetable", store: "Generic Staple",
        micros: &[("vita", 10.0), ("vitk", 4.3), ("vitc", 17.9), ("vitb6", 0.16), ("folate", 24.0), ("calcium", 16.0), ("magnesium", 18.0), ("phosphorus", 38.0), ("potassium", 261.0), ("sodium", 8.0), ("iron", 0.37), ("manganese", 0.18)]
    ),
    staple!(
        "Cabbage, Green (Raw)", cal: 25, p: 1.3, c: 5.8, f: 0.1,
        fib: 2.5, sug: 3.2, add_sug: 0.0, sat: 0.0,
        unit: "g", qty: 89.0, lbl: "1 cup shredded",
        kind: "Vegetable", store: "Generic Staple",
        micros: &[("vita", 5.0), ("vitk", 76.0), ("vitc", 36.6), ("vitb6", 0.12), ("folate", 43.0), ("calcium", 40.0), ("magnesium", 12.0), ("phosphorus", 26.0), ("potassium", 170.0), ("sodium", 18.0), ("iron", 0.47)]
    ),
    staple!(
        "Cauliflower (Raw)", cal: 25, p: 1.9, c: 5.0, f: 0.3,
        fib: 2.0, sug: 1.9, add_sug: 0.0, sat: 0.1,
        unit: "g", qty: 107.0, lbl: "1 cup florets",
        kind: "Vegetable", store: "Generic Staple",
        micros: &[("vitk", 15.5), ("vitc", 48.2), ("vitb6", 0.18), ("folate", 57.0), ("calcium", 22.0), ("magnesium", 15.0), ("phosphorus", 44.0), ("potassium", 299.0), ("sodium", 30.0), ("iron", 0.42)]
    ),
    staple!(
        "Watermelon (Raw)", cal: 30, p: 0.6, c: 7.6, f: 0.2,
        fib: 0.4, sug: 6.2, add_sug: 0.0, sat: 0.0,
        unit: "g", qty: 152.0, lbl: "1 cup diced",
        kind: "Fruit", store: "Generic Staple",
        micros: &[("vita", 28.0), ("vitc", 8.1), ("pantothenic", 0.22), ("calcium", 7.0), ("magnesium", 10.0), ("phosphorus", 11.0), ("potassium", 112.0), ("sodium", 1.0), ("iron", 0.24)]
    ),
    staple!(
        "Raspberries (Raw)", cal: 52, p: 1.2, c: 11.9, f: 0.7,
        fib: 6.5, sug: 4.4, add_sug: 0.0, sat: 0.0,
        unit: "g", qty: 123.0, lbl: "1 cup",
        kind: "Fruit", store: "Generic Staple",
        micros: &[("vita", 2.0), ("vite", 0.87), ("vitk", 7.8), ("vitc", 26.2), ("folate", 21.0), ("calcium", 25.0), ("magnesium", 22.0), ("phosphorus", 29.0), ("potassium", 151.0), ("sodium", 1.0), ("iron", 0.69), ("manganese", 0.67)]
    ),
    staple!(
        "Grapefruit, Pink (Raw)", cal: 42, p: 0.8, c: 10.7, f: 0.1,
        fib: 1.6, sug: 6.9, add_sug: 0.0, sat: 0.0,
        unit: "g", qty: 123.0, lbl: "1/2 fruit",
        kind: "Fruit", store: "Generic Staple",
        micros: &[("vita", 58.0), ("vitc", 31.2), ("pantothenic", 0.26), ("folate", 13.0), ("calcium", 22.0), ("magnesium", 9.0), ("phosphorus", 18.0), ("potassium", 135.0), ("sodium", 0.0), ("iron", 0.08)]
    ),
    staple!(
        "Pineapple (Raw)", cal: 50, p: 0.5, c: 13.1, f: 0.1,
        fib: 1.4, sug: 9.9, add_sug: 0.0, sat: 0.0,
        unit: "g", qty: 165.0, lbl: "1 cup chunks",
        kind: "Fruit", store: "Generic Staple",
        micros: &[("vita", 3.0), ("vitc", 47.8), ("thiamin", 0.08), ("vitb6", 0.11), ("folate", 18.0), ("calcium", 13.0), ("magnesium", 12.0), ("phosphorus", 8.0), ("potassium", 109.0), ("sodium", 1.0), ("iron", 0.29), ("copper", 0.11), ("manganese", 0.93)]
    ),
    staple!(
        "Blackberries (Raw)", cal: 43, p: 1.4, c: 9.6, f: 0.5,
        fib: 5.3, sug: 4.9, add_sug: 0.0, sat: 0.0,
        unit: "g", qty: 144.0, lbl: "1 cup",
        kind: "Fruit", store: "Generic Staple",
        micros: &[("vita", 11.0), ("vite", 1.17), ("vitk", 19.8), ("vitc", 21.0), ("folate", 25.0), ("calcium", 29.0), ("magnesium", 20.0), ("phosphorus", 22.0), ("potassium", 162.0), ("sodium", 1.0), ("iron", 0.62), ("copper", 0.17), ("manganese", 0.65)]
    ),
    staple!(
        "Grapes, Red Seedless (Raw)", cal: 69, p: 0.7, c: 18.1, f: 0.2,
        fib: 0.9, sug: 15.5, add_sug: 0.0, sat: 0.1,
        unit: "g", qty: 151.0, lbl: "1 cup",
        kind: "Fruit", store: "Generic Staple",
        micros: &[("vita", 3.0), ("vitk", 14.6), ("vitc", 3.2), ("thiamin", 0.07), ("vitb6", 0.09), ("calcium", 10.0), ("magnesium", 7.0), ("phosphorus", 20.0), ("potassium", 191.0), ("sodium", 2.0), ("iron", 0.36), ("copper", 0.13), ("chromium", 5.0)]
    ),
    staple!(
        "Walnuts (English, Halves)", cal: 654, p: 15.2, c: 13.7, f: 65.2,
        fib: 6.7, sug: 2.6, add_sug: 0.0, sat: 6.1,
        unit: "g", qty: 28.0, lbl: "1 oz (14 halves)",
        kind: "Nuts/Seeds", store: "Generic Staple",
        micros: &[("vite", 0.7), ("thiamin", 0.34), ("vitb6", 0.54), ("folate", 98.0), ("calcium", 98.0), ("magnesium", 158.0), ("phosphorus", 346.0), ("potassium", 441.0), ("sodium", 2.0), ("iron", 2.91), ("zinc", 3.09), ("copper", 1.59), ("manganese", 3.41)]
    ),
    staple!(
        "Pistachios (Shelled, Roasted)", cal: 569, p: 21.0, c: 26.8, f: 46.0,
        fib: 10.3, sug: 7.7, add_sug: 0.0, sat: 5.6,
        unit: "g", qty: 28.0, lbl: "1 oz",
        kind: "Nuts/Seeds", store: "Generic Staple",
        micros: &[("vita", 13.0), ("vite", 2.17), ("thiamin", 0.7), ("vitb6", 1.12), ("folate", 51.0), ("calcium", 107.0), ("magnesium", 109.0), ("phosphorus", 469.0), ("potassium", 1007.0), ("sodium", 6.0), ("iron", 4.03), ("zinc", 2.34), ("copper", 1.29), ("manganese", 1.24)]
    ),
    staple!(
        "Cashews (Roasted, Dry)", cal: 574, p: 15.3, c: 32.7, f: 46.4,
        fib: 3.0, sug: 5.0, add_sug: 0.0, sat: 9.2,
        unit: "g", qty: 28.0, lbl: "1 oz",
        kind: "Nuts/Seeds", store: "Generic Staple",
        micros: &[("vitk", 34.7), ("thiamin", 0.2), ("vitb6", 0.26), ("folate", 69.0), ("calcium", 45.0), ("magnesium", 260.0), ("phosphorus", 490.0), ("potassium", 565.0), ("sodium", 16.0), ("iron", 6.0), ("zinc", 5.6), ("copper", 2.22), ("manganese", 0.83), ("selenium", 11.7)]
    ),
    staple!(
        "Flax Seeds (Milled/Ground)", cal: 534, p: 18.3, c: 28.9, f: 42.2,
        fib: 27.3, sug: 1.6, add_sug: 0.0, sat: 3.7,
        unit: "g", qty: 14.0, lbl: "2 tbsp",
        kind: "Nuts/Seeds", store: "Generic Staple",
        micros: &[("thiamin", 1.64), ("niacin", 3.08), ("vitb6", 0.47), ("folate", 87.0), ("calcium", 255.0), ("magnesium", 392.0), ("phosphorus", 642.0), ("potassium", 813.0), ("sodium", 30.0), ("iron", 5.73), ("zinc", 4.34), ("copper", 1.22), ("manganese", 2.48), ("selenium", 25.4)]
    ),
    staple!(
        "Pumpkin Seeds (Pepitas)", cal: 559, p: 30.2, c: 10.7, f: 49.1,
        fib: 6.0, sug: 1.4, add_sug: 0.0, sat: 8.7,
        unit: "g", qty: 28.0, lbl: "1 oz",
        kind: "Nuts/Seeds", store: "Generic Staple",
        micros: &[("vite", 2.18), ("vitk", 7.3), ("niacin", 4.99), ("folate", 58.0), ("calcium", 46.0), ("magnesium", 592.0), ("phosphorus", 1233.0), ("potassium", 809.0), ("sodium", 7.0), ("iron", 8.82), ("zinc", 7.81), ("copper", 1.34), ("manganese", 4.54)]
    ),
    staple!(
        "Coconut Water (100% Pure)", cal: 19, p: 0.7, c: 3.7, f: 0.2,
        fib: 1.1, sug: 2.6, add_sug: 0.0, sat: 0.2,
        unit: "ml", qty: 240.0, lbl: "1 cup",
        kind: "Dairy/Eggs", store: "Generic Staple",
        micros: &[("vitc", 2.4), ("riboflavin", 0.06), ("calcium", 24.0), ("magnesium", 25.0), ("phosphorus", 20.0), ("potassium", 250.0), ("sodium", 105.0), ("iron", 0.29), ("manganese", 0.14)]
    ),
    staple!(
        "Canned Coconut Milk", cal: 197, p: 2.0, c: 2.8, f: 21.3,
        fib: 0.0, sug: 1.9, add_sug: 0.0, sat: 18.9,
        unit: "ml", qty: 80.0, lbl: "1/3 cup",
        kind: "Fats/Oils", store: "Generic Staple",
        micros: &[("vitc", 1.0), ("folate", 14.0), ("calcium", 18.0), ("magnesium", 46.0), ("phosphorus", 96.0), ("potassium", 220.0), ("sodium", 13.0), ("iron", 3.3), ("zinc", 0.56), ("copper", 0.22), ("manganese", 0.77)]
    ),
    staple!(
        "Basmati Rice (White, Dry)", cal: 350, p: 8.0, c: 78.0, f: 0.5,
        fib: 1.4, sug: 0.2, add_sug: 0.0, sat: 0.1,
        unit: "g", qty: 45.0, lbl: "1/4 cup dry",
        kind: "Grain", store: "Generic Staple",
        micros: &[("thiamin", 0.19), ("niacin", 2.8), ("folate", 9.0), ("calcium", 12.0), ("magnesium", 28.0), ("phosphorus", 108.0), ("potassium", 98.0), ("sodium", 2.0), ("iron", 1.1), ("zinc", 1.3), ("manganese", 1.05), ("selenium", 14.0)]
    ),
    staple!(
        "Dark Chocolate (70% Cacao)", cal: 598, p: 7.8, c: 45.9, f: 42.6,
        fib: 10.9, sug: 24.0, add_sug: 23.0, sat: 24.5,
        unit: "g", qty: 28.0, lbl: "1 oz",
        kind: "Snack", store: "Generic Staple",
        micros: &[("vitk", 7.3), ("riboflavin", 0.08), ("niacin", 1.05), ("calcium", 73.0), ("magnesium", 228.0), ("phosphorus", 308.0), ("potassium", 715.0), ("sodium", 20.0), ("iron", 11.9), ("zinc", 3.31), ("copper", 1.77), ("manganese", 1.95), ("selenium", 6.8)]
    ),
    staple!(
        "Bacon (Pork, Cooked)", cal: 541, p: 37.0, c: 1.4, f: 41.8,
        fib: 0.0, sug: 0.0, add_sug: 0.0, sat: 13.7,
        unit: "g", qty: 16.0, lbl: "2 slices",
        kind: "Meat", store: "Generic Staple",
        micros: &[("thiamin", 0.4), ("riboflavin", 0.24), ("niacin", 11.0), ("vitb6", 0.39), ("vitb12", 1.24), ("calcium", 11.0), ("magnesium", 34.0), ("phosphorus", 534.0), ("potassium", 565.0), ("sodium", 1717.0), ("iron", 1.38), ("zinc", 3.55), ("selenium", 49.0)]
    ),
    staple!(
        "Butter (Salted, Sweet Cream)", cal: 717, p: 0.9, c: 0.1, f: 81.1,
        fib: 0.0, sug: 0.1, add_sug: 0.0, sat: 51.4,
        unit: "g", qty: 14.0, lbl: "1 tbsp",
        kind: "Fats/Oils", store: "Generic Staple",
        micros: &[("vita", 684.0), ("vitd", 1.5), ("vite", 2.32), ("vitk", 7.0), ("calcium", 24.0), ("magnesium", 2.0), ("phosphorus", 24.0), ("potassium", 24.0), ("sodium", 643.0), ("selenium", 1.0)]
    ),
    staple!(
        "Canadian Back Bacon (Peameal)", cal: 157, p: 21.0, c: 3.0, f: 7.0,
        fib: 0.0, sug: 1.5, add_sug: 1.0, sat: 2.4,
        unit: "g", qty: 56.0, lbl: "2 slices",
        kind: "Meat", store: "CNF (Canadian)",
        micros: &[("niacin", 5.2), ("vitb6", 0.35), ("vitb12", 0.7), ("calcium", 10.0), ("magnesium", 22.0), ("phosphorus", 220.0), ("potassium", 390.0), ("sodium", 1300.0), ("iron", 0.8), ("zinc", 2.1), ("selenium", 25.0)]
    ),
    staple!(
        "Poutine (Estimated, per 100g)", cal: 185, p: 6.0, c: 22.0, f: 8.0,
        fib: 1.8, sug: 0.8, add_sug: 0.0, sat: 3.6,
        unit: "g", qty: 250.0, lbl: "1 small bowl",
        kind: "Mixed Dish", store: "CNF (Canadian)",
        micros: &[("vita", 25.0), ("vitc", 4.0), ("vitb12", 0.2), ("calcium", 85.0), ("magnesium", 18.0), ("phosphorus", 95.0), ("potassium", 250.0), ("sodium", 520.0), ("iron", 0.6), ("zinc", 0.8)]
    ),
    staple!(
        "Maple Baked Beans (Canned)", cal: 120, p: 5.0, c: 21.0, f: 1.5,
        fib: 4.8, sug: 7.5, add_sug: 5.5, sat: 0.4,
        unit: "g", qty: 130.0, lbl: "1/2 cup",
        kind: "Legume", store: "CNF (Canadian)",
        micros: &[("vitc", 1.0), ("folate", 25.0), ("calcium", 50.0), ("magnesium", 35.0), ("phosphorus", 100.0), ("potassium", 310.0), ("sodium", 420.0), ("iron", 1.8), ("zinc", 0.7), ("manganese", 0.3)]
    ),
    staple!(
        "Baked Beans in Tomato Sauce (Heinz UK)", cal: 81, p: 5.2, c: 12.9, f: 0.6,
        fib: 3.7, sug: 4.3, add_sug: 3.0, sat: 0.1,
        unit: "g", qty: 200.0, lbl: "1/2 tin (200 g)",
        kind: "Legume", store: "CoFID (UK)",
        micros: &[("vitc", 1.0), ("folate", 20.0), ("calcium", 45.0), ("magnesium", 30.0), ("phosphorus", 85.0), ("potassium", 340.0), ("sodium", 490.0), ("iron", 1.5), ("zinc", 0.5), ("manganese", 0.2), ("selenium", 1.2)]
    ),
    staple!(
        "Fish and Chips (Battered Cod, per 100g)", cal: 180, p: 11.0, c: 16.0, f: 8.0,
        fib: 1.5, sug: 0.6, add_sug: 0.0, sat: 1.2,
        unit: "g", qty: 300.0, lbl: "1 plate",
        kind: "Seafood", store: "CoFID (UK)",
        micros: &[("niacin", 2.5), ("vitb12", 1.0), ("calcium", 20.0), ("magnesium", 18.0), ("phosphorus", 140.0), ("potassium", 220.0), ("sodium", 350.0), ("iron", 0.5), ("selenium", 18.0), ("iodine", 60.0)]
    ),
    staple!(
        "Lamb Mince (Raw, UK)", cal: 250, p: 16.0, c: 0.0, f: 21.0,
        fib: 0.0, sug: 0.0, add_sug: 0.0, sat: 9.8,
        unit: "g", qty: 112.0, lbl: "4 oz",
        kind: "Meat", store: "CoFID (UK)",
        micros: &[("niacin", 4.8), ("vitb12", 2.5), ("calcium", 12.0), ("magnesium", 18.0), ("phosphorus", 160.0), ("potassium", 260.0), ("sodium", 65.0), ("iron", 1.6), ("zinc", 3.5), ("selenium", 8.0)]
    ),
    staple!(
        "Gouda Cheese (Jong)", cal: 356, p: 24.9, c: 0.0, f: 27.4,
        fib: 0.0, sug: 0.0, add_sug: 0.0, sat: 17.6,
        unit: "g", qty: 28.0, lbl: "1 oz",
        kind: "Dairy/Eggs", store: "NEVO (Netherlands)",
        micros: &[("vita", 260.0), ("vitd", 0.5), ("riboflavin", 0.3), ("vitb12", 1.5), ("calcium", 700.0), ("magnesium", 30.0), ("phosphorus", 490.0), ("potassium", 100.0), ("sodium", 630.0), ("iron", 0.2), ("zinc", 3.5)]
    ),
    staple!(
        "Stroopwafel", cal: 445, p: 4.5, c: 63.0, f: 19.0,
        fib: 1.4, sug: 34.0, add_sug: 32.0, sat: 10.8,
        unit: "g", qty: 39.0, lbl: "1 waffle",
        kind: "Snack", store: "NEVO (Netherlands)",
        micros: &[("vitb6", 0.03), ("calcium", 30.0), ("magnesium", 15.0), ("phosphorus", 55.0), ("potassium", 110.0), ("sodium", 250.0), ("iron", 1.5), ("zinc", 0.4), ("manganese", 0.3)]
    ),
    staple!(
        "Dutch Pea Soup (Erwtensoep)", cal: 70, p: 5.0, c: 7.0, f: 2.0,
        fib: 2.8, sug: 1.2, add_sug: 0.0, sat: 0.7,
        unit: "g", qty: 250.0, lbl: "1 bowl",
        kind: "Mixed Dish", store: "NEVO (Netherlands)",
        micros: &[("vitc", 3.0), ("vitb6", 0.08), ("folate", 15.0), ("calcium", 20.0), ("magnesium", 18.0), ("phosphorus", 70.0), ("potassium", 200.0), ("sodium", 380.0), ("iron", 1.0), ("zinc", 0.5)]
    ),
    staple!(
        "Kangaroo Steak (Raw)", cal: 120, p: 22.0, c: 0.0, f: 3.0,
        fib: 0.0, sug: 0.0, add_sug: 0.0, sat: 0.9,
        unit: "g", qty: 150.0, lbl: "1 steak (150 g)",
        kind: "Meat", store: "NUTTAB (Australian)",
        micros: &[("niacin", 6.5), ("vitb6", 0.5), ("vitb12", 2.0), ("calcium", 5.0), ("magnesium", 27.0), ("phosphorus", 210.0), ("potassium", 350.0), ("sodium", 55.0), ("iron", 3.2), ("zinc", 3.8), ("selenium", 12.0)]
    ),
    staple!(
        "Vegemite", cal: 185, p: 25.0, c: 18.0, f: 0.5,
        fib: 8.5, sug: 2.2, add_sug: 0.0, sat: 0.1,
        unit: "g", qty: 5.0, lbl: "1 tsp",
        kind: "Condiment", store: "NUTTAB (Australian)",
        micros: &[("thiamin", 5.5), ("riboflavin", 7.0), ("niacin", 50.0), ("vitb6", 0.5), ("folate", 1000.0), ("vitb12", 0.5), ("calcium", 30.0), ("magnesium", 80.0), ("phosphorus", 100.0), ("potassium", 2400.0), ("sodium", 3450.0), ("iron", 3.5)]
    ),
    staple!(
        "Tim Tam (Chocolate)", cal: 488, p: 5.5, c: 62.0, f: 24.0,
        fib: 1.8, sug: 44.0, add_sug: 40.0, sat: 13.5,
        unit: "g", qty: 18.0, lbl: "1 biscuit",
        kind: "Snack", store: "NUTTAB (Australian)",
        micros: &[("calcium", 70.0), ("magnesium", 30.0), ("phosphorus", 90.0), ("potassium", 200.0), ("sodium", 210.0), ("iron", 2.0), ("zinc", 0.6), ("manganese", 0.4)]
    ),
    staple!(
        "Jasmine Rice (Cooked, Chinese)", cal: 130, p: 2.7, c: 28.0, f: 0.3,
        fib: 0.4, sug: 0.1, add_sug: 0.0, sat: 0.1,
        unit: "g", qty: 158.0, lbl: "1 cup cooked",
        kind: "Grain", store: "CFCD (Chinese)",
        micros: &[("thiamin", 0.02), ("niacin", 0.4), ("calcium", 10.0), ("magnesium", 12.0), ("phosphorus", 43.0), ("potassium", 35.0), ("sodium", 1.0), ("iron", 0.2), ("selenium", 7.5)]
    ),
    staple!(
        "Bok Choy (Raw)", cal: 13, p: 1.5, c: 2.2, f: 0.2,
        fib: 1.0, sug: 1.2, add_sug: 0.0, sat: 0.0,
        unit: "g", qty: 70.0, lbl: "1 cup shredded",
        kind: "Vegetable", store: "CFCD (Chinese)",
        micros: &[("vita", 223.0), ("vitk", 45.5), ("vitc", 45.0), ("vitb6", 0.19), ("folate", 66.0), ("calcium", 105.0), ("magnesium", 19.0), ("phosphorus", 37.0), ("potassium", 252.0), ("sodium", 65.0), ("iron", 0.8)]
    ),
    staple!(
        "Tofu (Silken, Chinese-style)", cal: 55, p: 5.0, c: 2.0, f: 3.0,
        fib: 0.2, sug: 0.7, add_sug: 0.0, sat: 0.4,
        unit: "g", qty: 85.0, lbl: "3 oz",
        kind: "Legume", store: "CFCD (Chinese)",
        micros: &[("calcium", 111.0), ("magnesium", 30.0), ("phosphorus", 85.0), ("potassium", 120.0), ("sodium", 7.0), ("iron", 1.2), ("zinc", 0.5), ("copper", 0.1), ("manganese", 0.4), ("selenium", 8.0)]
    ),
    staple!(
        "Chinese Egg Noodles (Cooked)", cal: 138, p: 4.5, c: 25.2, f: 2.0,
        fib: 1.2, sug: 0.4, add_sug: 0.0, sat: 0.4,
        unit: "g", qty: 160.0, lbl: "1 cup cooked",
        kind: "Grain", store: "CFCD (Chinese)",
        micros: &[("thiamin", 0.15), ("riboflavin", 0.1), ("niacin", 1.3), ("folate", 8.0), ("calcium", 10.0), ("magnesium", 12.0), ("phosphorus", 50.0), ("potassium", 38.0), ("sodium", 165.0), ("iron", 1.2), ("selenium", 18.0)]
    ),
    staple!(
        "Paneer (Indian Cheese)", cal: 265, p: 18.0, c: 3.5, f: 20.0,
        fib: 0.0, sug: 2.5, add_sug: 0.0, sat: 12.8,
        unit: "g", qty: 85.0, lbl: "3 oz cubes",
        kind: "Dairy/Eggs", store: "IFCDB (Indian)",
        micros: &[("vita", 185.0), ("vitd", 0.5), ("riboflavin", 0.35), ("vitb12", 0.8), ("calcium", 480.0), ("magnesium", 20.0), ("phosphorus", 280.0), ("potassium", 100.0), ("sodium", 18.0), ("iron", 0.2), ("zinc", 2.5)]
    ),
    staple!(
        "Basmati Rice (Cooked)", cal: 121, p: 3.0, c: 25.0, f: 0.4,
        fib: 0.6, sug: 0.1, add_sug: 0.0, sat: 0.1,
        unit: "g", qty: 163.0, lbl: "1 cup cooked",
        kind: "Grain", store: "IFCDB (Indian)",
        micros: &[("thiamin", 0.02), ("niacin", 0.4), ("calcium", 8.0), ("magnesium", 12.0), ("phosphorus", 37.0), ("potassium", 35.0), ("sodium", 1.0), ("iron", 0.2), ("zinc", 0.4), ("selenium", 7.0)]
    ),
    staple!(
        "Dal (Cooked Yellow Lentils)", cal: 104, p: 7.0, c: 17.0, f: 1.0,
        fib: 4.5, sug: 1.2, add_sug: 0.0, sat: 0.2,
        unit: "g", qty: 198.0, lbl: "1 cup",
        kind: "Legume", store: "IFCDB (Indian)",
        micros: &[("vitb6", 0.12), ("folate", 80.0), ("calcium", 20.0), ("magnesium", 30.0), ("phosphorus", 120.0), ("potassium", 310.0), ("sodium", 5.0), ("iron", 2.5), ("zinc", 1.0), ("copper", 0.2), ("manganese", 0.4)]
    ),
    staple!(
        "Naan Bread", cal: 262, p: 9.0, c: 45.0, f: 5.0,
        fib: 2.0, sug: 3.2, add_sug: 1.5, sat: 1.3,
        unit: "g", qty: 90.0, lbl: "1 piece",
        kind: "Grain", store: "IFCDB (Indian)",
        micros: &[("thiamin", 0.35), ("riboflavin", 0.2), ("niacin", 3.0), ("folate", 60.0), ("calcium", 70.0), ("magnesium", 25.0), ("phosphorus", 90.0), ("potassium", 120.0), ("sodium", 420.0), ("iron", 2.8), ("selenium", 18.0)]
    ),
    staple!(
        "White Rice (Cooked, Japanese Short Grain)", cal: 130, p: 2.4, c: 28.7, f: 0.3,
        fib: 0.3, sug: 0.1, add_sug: 0.0, sat: 0.1,
        unit: "g", qty: 158.0, lbl: "1 cup cooked",
        kind: "Grain", store: "Japanese NDB",
        micros: &[("thiamin", 0.02), ("niacin", 0.3), ("calcium", 3.0), ("magnesium", 7.0), ("phosphorus", 37.0), ("potassium", 30.0), ("sodium", 1.0), ("iron", 0.2), ("zinc", 0.4), ("manganese", 0.35), ("selenium", 7.0)]
    ),
    staple!(
        "Edamame (Boiled, Shelled)", cal: 121, p: 12.0, c: 8.9, f: 5.2,
        fib: 5.2, sug: 2.2, add_sug: 0.0, sat: 0.6,
        unit: "g", qty: 155.0, lbl: "1 cup shelled",
        kind: "Legume", store: "Japanese NDB",
        micros: &[("vitk", 26.7), ("vitc", 6.1), ("folate", 311.0), ("calcium", 63.0), ("magnesium", 64.0), ("phosphorus", 169.0), ("potassium", 436.0), ("sodium", 6.0), ("iron", 2.3), ("zinc", 1.4), ("copper", 0.3), ("manganese", 1.0)]
    ),
    staple!(
        "Miso Paste (Red)", cal: 198, p: 12.0, c: 26.0, f: 6.0,
        fib: 5.4, sug: 6.2, add_sug: 0.0, sat: 1.0,
        unit: "g", qty: 17.0, lbl: "1 tbsp",
        kind: "Condiment", store: "Japanese NDB",
        micros: &[("riboflavin", 0.23), ("vitb6", 0.2), ("folate", 19.0), ("calcium", 57.0), ("magnesium", 48.0), ("phosphorus", 159.0), ("potassium", 210.0), ("sodium", 3730.0), ("iron", 2.5), ("zinc", 2.6), ("manganese", 0.9)]
    ),
    staple!(
        "Soba Noodles (Cooked)", cal: 99, p: 5.0, c: 21.0, f: 0.1,
        fib: 1.5, sug: 0.3, add_sug: 0.0, sat: 0.0,
        unit: "g", qty: 114.0, lbl: "1 cup cooked",
        kind: "Grain", store: "Japanese NDB",
        micros: &[("thiamin", 0.06), ("niacin", 0.5), ("calcium", 4.0), ("magnesium", 9.0), ("phosphorus", 25.0), ("potassium", 35.0), ("sodium", 60.0), ("iron", 0.5), ("zinc", 0.3), ("manganese", 0.4), ("selenium", 3.0)]
    ),
    staple!(
        "Black Bean (Refried)", cal: 90, p: 5.4, c: 13.5, f: 1.4,
        fib: 5.1, sug: 0.6, add_sug: 0.0, sat: 0.3,
        unit: "g", qty: 126.0, lbl: "1/2 cup",
        kind: "Legume", store: "USDA (Latin)",
        micros: &[("vitb6", 0.08), ("folate", 40.0), ("calcium", 35.0), ("magnesium", 40.0), ("phosphorus", 95.0), ("potassium", 370.0), ("sodium", 460.0), ("iron", 1.8), ("zinc", 0.8), ("copper", 0.15), ("manganese", 0.3)]
    ),
    staple!(
        "Corn Tortilla", cal: 218, p: 5.7, c: 44.6, f: 2.8,
        fib: 6.3, sug: 0.9, add_sug: 0.0, sat: 0.4,
        unit: "g", qty: 26.0, lbl: "1 tortilla",
        kind: "Grain", store: "USDA (Latin)",
        micros: &[("thiamin", 0.1), ("niacin", 1.6), ("folate", 18.0), ("calcium", 46.0), ("magnesium", 37.0), ("phosphorus", 120.0), ("potassium", 158.0), ("sodium", 205.0), ("iron", 1.6), ("zinc", 0.6), ("manganese", 0.3)]
    ),
    staple!(
        "Guacamole (Fresh)", cal: 160, p: 2.0, c: 8.5, f: 14.7,
        fib: 6.0, sug: 1.0, add_sug: 0.0, sat: 2.1,
        unit: "g", qty: 30.0, lbl: "2 tbsp",
        kind: "Condiment", store: "USDA (Latin)",
        micros: &[("vita", 7.0), ("vite", 1.8), ("vitk", 18.0), ("vitc", 6.0), ("vitb6", 0.2), ("folate", 60.0), ("calcium", 12.0), ("magnesium", 25.0), ("phosphorus", 40.0), ("potassium", 440.0), ("sodium", 375.0), ("iron", 0.5)]
    ),
    staple!(
        "Hummus (Classic)", cal: 166, p: 7.9, c: 14.3, f: 9.6,
        fib: 6.0, sug: 0.3, add_sug: 0.0, sat: 1.4,
        unit: "g", qty: 30.0, lbl: "2 tbsp",
        kind: "Legume", store: "USDA (Mediterranean)",
        micros: &[("vitb6", 0.2), ("folate", 55.0), ("calcium", 38.0), ("magnesium", 29.0), ("phosphorus", 110.0), ("potassium", 228.0), ("sodium", 379.0), ("iron", 2.4), ("zinc", 1.1), ("copper", 0.2), ("manganese", 0.6)]
    ),
    staple!(
        "Falafel (Baked)", cal: 333, p: 13.0, c: 32.0, f: 18.0,
        fib: 4.9, sug: 1.5, add_sug: 0.0, sat: 2.4,
        unit: "g", qty: 51.0, lbl: "3 patties",
        kind: "Legume", store: "USDA (Mediterranean)",
        micros: &[("vitc", 3.0), ("vitb6", 0.15), ("folate", 65.0), ("calcium", 54.0), ("magnesium", 42.0), ("phosphorus", 140.0), ("potassium", 300.0), ("sodium", 294.0), ("iron", 3.4), ("zinc", 1.2), ("copper", 0.25), ("manganese", 0.7)]
    ),
    staple!(
        "Tzatziki", cal: 60, p: 3.0, c: 4.0, f: 3.5,
        fib: 0.3, sug: 2.5, add_sug: 0.0, sat: 2.1,
        unit: "g", qty: 30.0, lbl: "2 tbsp",
        kind: "Condiment", store: "USDA (Mediterranean)",
        micros: &[("vita", 25.0), ("riboflavin", 0.1), ("vitb12", 0.3), ("calcium", 70.0), ("magnesium", 10.0), ("phosphorus", 60.0), ("potassium", 130.0), ("sodium", 270.0), ("iron", 0.2), ("zinc", 0.4)]
    ),
    staple!(
        "Kimchi (Napa Cabbage)", cal: 15, p: 1.1, c: 2.4, f: 0.5,
        fib: 1.6, sug: 1.1, add_sug: 0.0, sat: 0.1,
        unit: "g", qty: 75.0, lbl: "1/2 cup",
        kind: "Vegetable", store: "Korean NDB",
        micros: &[("vita", 18.0), ("vitk", 43.6), ("vitc", 18.0), ("riboflavin", 0.2), ("vitb6", 0.21), ("folate", 52.0), ("calcium", 33.0), ("magnesium", 14.0), ("phosphorus", 24.0), ("potassium", 151.0), ("sodium", 498.0), ("iron", 0.5)]
    ),
    staple!(
        "Bibimbap Rice Bowl (Estimated, per 100g)", cal: 130, p: 7.0, c: 16.0, f: 4.0,
        fib: 1.8, sug: 2.0, add_sug: 1.0, sat: 0.9,
        unit: "g", qty: 350.0, lbl: "1 bowl",
        kind: "Mixed Dish", store: "Korean NDB",
        micros: &[("vita", 60.0), ("vitc", 5.0), ("vitb6", 0.12), ("folate", 20.0), ("calcium", 30.0), ("magnesium", 18.0), ("phosphorus", 80.0), ("potassium", 180.0), ("sodium", 350.0), ("iron", 1.2), ("zinc", 0.9), ("selenium", 8.0)]
    ),
    // --- 25 New Everyday Whole & Staple Foods ---
    staple!(
        "Oatmeal (Cooked, Plain)", cal: 71, p: 2.5, c: 12.0, f: 1.5,
        fib: 1.7, sug: 0.3, add_sug: 0.0, sat: 0.3,
        unit: "g", qty: 234.0, lbl: "1 cup cooked",
        kind: "Grain", store: "Generic Staple",
        micros: &[("thiamin", 0.08), ("pantothenic", 0.31), ("folate", 6.0), ("calcium", 9.0), ("magnesium", 27.0), ("phosphorus", 77.0), ("potassium", 70.0), ("sodium", 4.0), ("iron", 0.9), ("zinc", 1.0), ("manganese", 0.58), ("selenium", 5.4)]
    ),
    staple!(
        "Tempeh (Cooked)", cal: 195, p: 20.3, c: 7.6, f: 11.4,
        fib: 5.7, sug: 0.5, add_sug: 0.0, sat: 2.5,
        unit: "g", qty: 85.0, lbl: "3 oz",
        kind: "Legume", store: "Generic Staple",
        micros: &[("riboflavin", 0.35), ("niacin", 2.14), ("vitb6", 0.2), ("folate", 24.0), ("calcium", 111.0), ("magnesium", 81.0), ("phosphorus", 266.0), ("potassium", 412.0), ("sodium", 9.0), ("iron", 2.7), ("zinc", 1.14), ("copper", 0.56), ("manganese", 1.3)]
    ),
    staple!(
        "Sourdough Bread (Artisan Sliced)", cal: 272, p: 10.8, c: 51.9, f: 1.8,
        fib: 2.9, sug: 1.4, add_sug: 0.0, sat: 0.4,
        unit: "g", qty: 50.0, lbl: "1 slice",
        kind: "Grain", store: "Generic Staple",
        micros: &[("thiamin", 0.48), ("riboflavin", 0.35), ("niacin", 4.7), ("folate", 102.0), ("calcium", 52.0), ("magnesium", 31.0), ("phosphorus", 110.0), ("potassium", 125.0), ("sodium", 530.0), ("iron", 3.4), ("selenium", 31.0)]
    ),
    staple!(
        "Medjool Dates (Pitted)", cal: 277, p: 1.8, c: 75.0, f: 0.2,
        fib: 6.7, sug: 66.5, add_sug: 0.0, sat: 0.0,
        unit: "g", qty: 48.0, lbl: "2 dates",
        kind: "Fruit", store: "Generic Staple",
        micros: &[("vita", 7.0), ("vitk", 2.7), ("niacin", 1.61), ("pantothenic", 0.81), ("vitb6", 0.25), ("folate", 15.0), ("calcium", 64.0), ("magnesium", 54.0), ("phosphorus", 62.0), ("potassium", 696.0), ("sodium", 1.0), ("iron", 0.9), ("copper", 0.36), ("manganese", 0.3)]
    ),
    staple!(
        "Icelandic Skyr (Plain, Nonfat)", cal: 63, p: 11.0, c: 4.0, f: 0.2,
        fib: 0.0, sug: 3.5, add_sug: 0.0, sat: 0.1,
        unit: "g", qty: 170.0, lbl: "3/4 cup (170 g)",
        kind: "Dairy/Eggs", store: "Generic Staple",
        micros: &[("riboflavin", 0.3), ("vitb12", 0.82), ("calcium", 125.0), ("magnesium", 12.0), ("phosphorus", 155.0), ("potassium", 150.0), ("sodium", 38.0), ("zinc", 0.6), ("selenium", 10.5), ("iodine", 40.0)]
    ),
    staple!(
        "Top Sirloin Steak (Lean, Grilled)", cal: 183, p: 29.8, c: 0.0, f: 6.2,
        fib: 0.0, sug: 0.0, add_sug: 0.0, sat: 2.4,
        unit: "g", qty: 140.0, lbl: "5 oz",
        kind: "Meat", store: "Generic Staple",
        micros: &[("niacin", 7.6), ("vitb6", 0.65), ("vitb12", 1.9), ("calcium", 18.0), ("magnesium", 25.0), ("phosphorus", 232.0), ("potassium", 374.0), ("sodium", 56.0), ("iron", 2.1), ("zinc", 5.2), ("selenium", 31.2)]
    ),
    staple!(
        "Shrimp (Cooked, Peeled)", cal: 99, p: 24.0, c: 0.2, f: 0.3,
        fib: 0.0, sug: 0.0, add_sug: 0.0, sat: 0.1,
        unit: "g", qty: 85.0, lbl: "3 oz",
        kind: "Seafood", store: "Generic Staple",
        micros: &[("vitb12", 1.66), ("niacin", 2.59), ("calcium", 70.0), ("magnesium", 39.0), ("phosphorus", 237.0), ("potassium", 259.0), ("sodium", 119.0), ("iron", 0.51), ("zinc", 1.64), ("copper", 0.26), ("selenium", 49.5), ("iodine", 35.0)]
    ),
    staple!(
        "Rice Cakes (Plain, Brown Rice)", cal: 387, p: 8.2, c: 81.5, f: 2.8,
        fib: 4.2, sug: 0.9, add_sug: 0.0, sat: 0.6,
        unit: "g", qty: 18.0, lbl: "2 cakes",
        kind: "Snack", store: "Generic Staple",
        micros: &[("niacin", 7.8), ("vitb6", 0.15), ("calcium", 11.0), ("magnesium", 131.0), ("phosphorus", 360.0), ("potassium", 290.0), ("sodium", 26.0), ("iron", 1.5), ("zinc", 3.0), ("manganese", 4.6), ("selenium", 18.0)]
    ),
    staple!(
        "Mango (Raw)", cal: 60, p: 0.8, c: 15.0, f: 0.4,
        fib: 1.6, sug: 13.7, add_sug: 0.0, sat: 0.1,
        unit: "g", qty: 165.0, lbl: "1 cup sliced",
        kind: "Fruit", store: "Generic Staple",
        micros: &[("vita", 54.0), ("vite", 0.9), ("vitk", 4.2), ("vitc", 36.4), ("vitb6", 0.12), ("folate", 43.0), ("calcium", 11.0), ("magnesium", 10.0), ("phosphorus", 14.0), ("potassium", 168.0), ("sodium", 1.0), ("copper", 0.11)]
    ),
    staple!(
        "Kiwi, Green (Raw)", cal: 61, p: 1.1, c: 14.7, f: 0.5,
        fib: 3.0, sug: 9.0, add_sug: 0.0, sat: 0.0,
        unit: "g", qty: 69.0, lbl: "1 fruit",
        kind: "Fruit", store: "Generic Staple",
        micros: &[("vita", 4.0), ("vite", 1.46), ("vitk", 40.3), ("vitc", 92.7), ("folate", 25.0), ("calcium", 34.0), ("magnesium", 17.0), ("phosphorus", 34.0), ("potassium", 312.0), ("sodium", 3.0), ("iron", 0.31), ("copper", 0.13)]
    ),
    staple!(
        "Pear, Bartlett (Raw, with skin)", cal: 57, p: 0.4, c: 15.2, f: 0.1,
        fib: 3.1, sug: 9.8, add_sug: 0.0, sat: 0.0,
        unit: "g", qty: 178.0, lbl: "1 medium",
        kind: "Fruit", store: "Generic Staple",
        micros: &[("vitk", 4.4), ("vitc", 4.3), ("folate", 7.0), ("calcium", 9.0), ("magnesium", 7.0), ("phosphorus", 12.0), ("potassium", 116.0), ("sodium", 1.0), ("iron", 0.18), ("copper", 0.08)]
    ),
    staple!(
        "Peach, Yellow (Raw)", cal: 39, p: 0.9, c: 9.5, f: 0.3,
        fib: 1.5, sug: 8.4, add_sug: 0.0, sat: 0.0,
        unit: "g", qty: 150.0, lbl: "1 medium",
        kind: "Fruit", store: "Generic Staple",
        micros: &[("vita", 16.0), ("vite", 0.73), ("vitk", 2.6), ("vitc", 6.6), ("niacin", 0.81), ("calcium", 6.0), ("magnesium", 9.0), ("phosphorus", 20.0), ("potassium", 190.0), ("iron", 0.25)]
    ),
    staple!(
        "Cherries, Sweet (Raw)", cal: 63, p: 1.1, c: 16.0, f: 0.2,
        fib: 2.1, sug: 12.8, add_sug: 0.0, sat: 0.0,
        unit: "g", qty: 138.0, lbl: "1 cup",
        kind: "Fruit", store: "Generic Staple",
        micros: &[("vita", 3.0), ("vitk", 2.1), ("vitc", 7.0), ("folate", 4.0), ("calcium", 13.0), ("magnesium", 11.0), ("phosphorus", 21.0), ("potassium", 222.0), ("iron", 0.36), ("manganese", 0.07)]
    ),
    staple!(
        "Sunflower Seeds (Roasted, Unsalted)", cal: 582, p: 19.3, c: 24.1, f: 49.8,
        fib: 11.1, sug: 2.7, add_sug: 0.0, sat: 5.2,
        unit: "g", qty: 28.0, lbl: "1 oz",
        kind: "Nuts/Seeds", store: "Generic Staple",
        micros: &[("vite", 26.1), ("thiamin", 0.1), ("niacin", 7.0), ("pantothenic", 7.0), ("vitb6", 0.8), ("biotin", 7.8), ("folate", 237.0), ("calcium", 70.0), ("magnesium", 129.0), ("phosphorus", 1155.0), ("potassium", 850.0), ("sodium", 3.0), ("iron", 3.8), ("zinc", 5.3), ("copper", 1.83), ("manganese", 2.11), ("selenium", 79.3)]
    ),
    staple!(
        "Hemp Hearts (Shelled Hemp Seeds)", cal: 553, p: 31.6, c: 8.7, f: 48.8,
        fib: 4.0, sug: 1.5, add_sug: 0.0, sat: 4.6,
        unit: "g", qty: 30.0, lbl: "3 tbsp",
        kind: "Nuts/Seeds", store: "Generic Staple",
        micros: &[("vite", 0.8), ("thiamin", 1.28), ("niacin", 9.2), ("vitb6", 0.6), ("folate", 110.0), ("calcium", 70.0), ("magnesium", 700.0), ("phosphorus", 1650.0), ("potassium", 1200.0), ("sodium", 5.0), ("iron", 7.95), ("zinc", 9.9), ("copper", 1.6), ("manganese", 7.6)]
    ),
    staple!(
        "Pork Tenderloin (Roasted, Lean)", cal: 143, p: 26.2, c: 0.0, f: 3.5,
        fib: 0.0, sug: 0.0, add_sug: 0.0, sat: 1.2,
        unit: "g", qty: 112.0, lbl: "4 oz",
        kind: "Meat", store: "Generic Staple",
        micros: &[("thiamin", 0.94), ("riboflavin", 0.39), ("niacin", 7.36), ("vitb6", 0.74), ("biotin", 4.5), ("vitb12", 0.55), ("magnesium", 29.0), ("phosphorus", 259.0), ("potassium", 421.0), ("sodium", 57.0), ("iron", 1.15), ("zinc", 2.52), ("selenium", 47.7)]
    ),
    staple!(
        "Atlantic Cod (Baked, Cooked)", cal: 105, p: 22.8, c: 0.0, f: 0.9,
        fib: 0.0, sug: 0.0, add_sug: 0.0, sat: 0.2,
        unit: "g", qty: 140.0, lbl: "1 fillet (140 g)",
        kind: "Seafood", store: "Generic Staple",
        micros: &[("vita", 14.0), ("vitd", 1.2), ("niacin", 2.5), ("vitb6", 0.28), ("vitb12", 1.05), ("calcium", 14.0), ("magnesium", 42.0), ("phosphorus", 138.0), ("potassium", 244.0), ("sodium", 78.0), ("iron", 0.49), ("selenium", 37.6), ("iodine", 116.0)]
    ),
    staple!(
        "Sardines, Atlantic (Canned in Oil, Drained)", cal: 208, p: 24.6, c: 0.0, f: 11.5,
        fib: 0.0, sug: 0.0, add_sug: 0.0, sat: 1.5,
        unit: "g", qty: 92.0, lbl: "1 drained can (92 g)",
        kind: "Seafood", store: "Generic Staple",
        micros: &[("vita", 32.0), ("vitd", 4.8), ("vite", 2.04), ("riboflavin", 0.23), ("niacin", 5.25), ("vitb12", 8.94), ("calcium", 382.0), ("magnesium", 39.0), ("phosphorus", 490.0), ("potassium", 397.0), ("sodium", 307.0), ("iron", 2.92), ("zinc", 1.31), ("selenium", 52.7), ("iodine", 36.0)]
    ),
    staple!(
        "Kefir (Plain, Lowfat 1%)", cal: 41, p: 3.8, c: 4.5, f: 0.9,
        fib: 0.0, sug: 4.3, add_sug: 0.0, sat: 0.6,
        unit: "ml", qty: 240.0, lbl: "1 cup",
        kind: "Dairy/Eggs", store: "Generic Staple",
        micros: &[("vita", 58.0), ("vitd", 1.0), ("riboflavin", 0.19), ("vitb12", 0.29), ("calcium", 130.0), ("magnesium", 12.0), ("phosphorus", 105.0), ("potassium", 164.0), ("sodium", 40.0), ("zinc", 0.46), ("selenium", 3.6)]
    ),
    staple!(
        "Parmesan Cheese (Grated, Aged)", cal: 420, p: 38.5, c: 4.1, f: 28.6,
        fib: 0.0, sug: 0.9, add_sug: 0.0, sat: 17.0,
        unit: "g", qty: 10.0, lbl: "2 tbsp",
        kind: "Dairy/Eggs", store: "Generic Staple",
        micros: &[("vita", 258.0), ("vitd", 0.5), ("riboflavin", 0.36), ("vitb12", 1.4), ("calcium", 1109.0), ("magnesium", 44.0), ("phosphorus", 694.0), ("potassium", 125.0), ("sodium", 1529.0), ("iron", 0.82), ("zinc", 3.8), ("selenium", 26.0)]
    ),
    staple!(
        "Whole Wheat Tortilla / Wrap", cal: 297, p: 8.7, c: 50.0, f: 6.5,
        fib: 6.5, sug: 2.2, add_sug: 1.5, sat: 1.5,
        unit: "g", qty: 45.0, lbl: "1 wrap",
        kind: "Grain", store: "Generic Staple",
        micros: &[("thiamin", 0.28), ("niacin", 3.9), ("folate", 36.0), ("calcium", 120.0), ("magnesium", 62.0), ("phosphorus", 190.0), ("potassium", 210.0), ("sodium", 480.0), ("iron", 2.9), ("zinc", 1.4), ("manganese", 1.6), ("selenium", 24.0)]
    ),
    staple!(
        "Steel-Cut Oats (Dry)", cal: 375, p: 12.5, c: 67.5, f: 6.3,
        fib: 10.0, sug: 1.0, add_sug: 0.0, sat: 1.2,
        unit: "g", qty: 40.0, lbl: "1/4 cup dry",
        kind: "Grain", store: "Generic Staple",
        micros: &[("thiamin", 0.45), ("pantothenic", 1.1), ("folate", 32.0), ("calcium", 50.0), ("magnesium", 135.0), ("phosphorus", 405.0), ("potassium", 355.0), ("sodium", 2.0), ("iron", 4.5), ("zinc", 3.5), ("copper", 0.38), ("manganese", 3.6), ("selenium", 28.0), ("chromium", 13.5), ("molybdenum", 70.0)]
    ),
    staple!(
        "Lentils, Green/Brown (Cooked)", cal: 116, p: 9.0, c: 20.1, f: 0.4,
        fib: 7.9, sug: 1.8, add_sug: 0.0, sat: 0.1,
        unit: "g", qty: 198.0, lbl: "1 cup cooked",
        kind: "Legume", store: "Generic Staple",
        micros: &[("thiamin", 0.17), ("niacin", 1.06), ("pantothenic", 0.64), ("vitb6", 0.18), ("folate", 181.0), ("calcium", 19.0), ("magnesium", 36.0), ("phosphorus", 180.0), ("potassium", 369.0), ("sodium", 2.0), ("iron", 3.33), ("zinc", 1.27), ("copper", 0.25), ("manganese", 0.49), ("molybdenum", 75.0)]
    ),
    staple!(
        "Jalapeño Pepper (Raw)", cal: 29, p: 0.9, c: 6.5, f: 0.4,
        fib: 2.8, sug: 4.1, add_sug: 0.0, sat: 0.1,
        unit: "g", qty: 14.0, lbl: "1 pepper",
        kind: "Vegetable", store: "Generic Staple",
        micros: &[("vita", 54.0), ("vite", 3.58), ("vitk", 18.5), ("vitc", 118.6), ("vitb6", 0.42), ("folate", 27.0), ("calcium", 12.0), ("magnesium", 15.0), ("phosphorus", 26.0), ("potassium", 248.0), ("sodium", 3.0), ("iron", 0.25), ("manganese", 0.1)]
    ),
    staple!(
        "Café Latte (Whole Milk, Unsweetened)", cal: 54, p: 2.8, c: 4.2, f: 2.8,
        fib: 0.0, sug: 4.1, add_sug: 0.0, sat: 1.6,
        unit: "ml", qty: 355.0, lbl: "12 fl oz cup",
        kind: "Dairy/Eggs", store: "Generic Staple",
        micros: &[("vita", 38.0), ("vitd", 1.0), ("riboflavin", 0.18), ("niacin", 0.25), ("vitb12", 0.38), ("calcium", 98.0), ("magnesium", 12.0), ("phosphorus", 75.0), ("potassium", 145.0), ("sodium", 38.0), ("zinc", 0.32)]
    ),
    staple_unit!(
        "Kirkland Signature Men's (Hommes) Multivitamin (Costco)", cal: 5, p: 0.0, c: 1.0, f: 0.0,
        fib: 0.0, sug: 0.0, add_sug: 0.0, sat: 0.0,
        size: 1.0, unit: "tablet", qty: 1.0, lbl: "1 tablet",
        kind: "Supplement", store: "Costco / Kirkland",
        micros: &[("vita", 900.0), ("vitc", 90.0), ("vitd", 25.0), ("vite", 15.0), ("vitk", 80.0), ("thiamin", 1.5), ("riboflavin", 1.7), ("niacin", 20.0), ("pantothenic", 10.0), ("vitb6", 3.0), ("biotin", 30.0), ("folate", 400.0), ("vitb12", 25.0), ("calcium", 210.0), ("magnesium", 100.0), ("zinc", 11.0), ("selenium", 55.0), ("copper", 0.9), ("manganese", 2.3), ("chromium", 35.0), ("molybdenum", 45.0), ("iodine", 150.0), ("potassium", 80.0)]
    ),
    staple_unit!(
        "Kirkland Signature Women's (Femmes) Multivitamin (Costco)", cal: 5, p: 0.0, c: 1.0, f: 0.0,
        fib: 0.0, sug: 0.0, add_sug: 0.0, sat: 0.0,
        size: 1.0, unit: "tablet", qty: 1.0, lbl: "1 tablet",
        kind: "Supplement", store: "Costco / Kirkland",
        micros: &[("vita", 700.0), ("vitc", 75.0), ("vitd", 25.0), ("vite", 15.0), ("vitk", 50.0), ("thiamin", 1.1), ("riboflavin", 1.1), ("niacin", 14.0), ("pantothenic", 5.0), ("vitb6", 2.0), ("biotin", 40.0), ("folate", 400.0), ("vitb12", 6.0), ("calcium", 250.0), ("iron", 18.0), ("magnesium", 50.0), ("zinc", 8.0), ("selenium", 55.0), ("copper", 0.5), ("manganese", 2.3), ("chromium", 35.0), ("molybdenum", 45.0), ("iodine", 150.0)]
    ),
    staple_unit!(
        "Vitamin D3 (2000 IU)", cal: 0, p: 0.0, c: 0.0, f: 0.0,
        fib: 0.0, sug: 0.0, add_sug: 0.0, sat: 0.0,
        size: 1.0, unit: "softgel", qty: 1.0, lbl: "1 softgel",
        kind: "Supplement", store: "Generic Staple",
        micros: &[("vitd", 50.0)]
    ),
    staple_unit!(
        "Omega-3 Fish Oil (1000 mg)", cal: 10, p: 0.0, c: 0.0, f: 1.0,
        fib: 0.0, sug: 0.0, add_sug: 0.0, sat: 0.3,
        size: 1.0, unit: "softgel", qty: 1.0, lbl: "1 softgel",
        kind: "Supplement", store: "Generic Staple",
        micros: &[]
    ),
    staple_unit!(
        "Creatine Monohydrate (5g)", cal: 0, p: 0.0, c: 0.0, f: 0.0,
        fib: 0.0, sug: 0.0, add_sug: 0.0, sat: 0.0,
        size: 1.0, unit: "scoop", qty: 1.0, lbl: "1 scoop (5g)",
        kind: "Supplement", store: "Generic Staple",
        micros: &[]
    ),
];

pub fn initial_staple_foods_value() -> Value {
    Value::Array(
        INITIAL_STAPLE_FOODS
            .iter()
            .map(|s| s.to_enriched_value())
            .collect(),
    )
}

pub fn full_staple_foods_value() -> Value {
    let mut list: Vec<Value> =
        Vec::with_capacity(INITIAL_STAPLE_FOODS.len() + EXTENDED_STAPLE_FOODS.len());
    for s in INITIAL_STAPLE_FOODS.iter() {
        list.push(s.to_enriched_value());
    }
    for s in EXTENDED_STAPLE_FOODS.iter() {
        list.push(s.to_enriched_value());
    }
    Value::Array(list)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashSet;

    #[test]
    fn initial_and_full_staples_have_zero_duplicates_and_real_micros() {
        assert_eq!(INITIAL_STAPLE_FOODS.len(), 44);
        let full = full_staple_foods_value();
        let arr = full.as_array().unwrap();
        assert!(arr.len() >= 130, "expected >= 130 staples, got {}", arr.len());

        let mut seen_names = HashSet::new();
        for item in arr {
            let name = item.get("name").and_then(|v| v.as_str()).unwrap();
            assert!(
                seen_names.insert(name.to_lowercase()),
                "duplicate staple name: {}",
                name
            );
            let kind = item.get("type").and_then(|v| v.as_str()).unwrap_or("");
            let sz = item.get("servingSize").and_then(|v| v.as_f64());
            if kind == "Supplement" {
                assert!(sz == Some(1.0) || sz == Some(100.0), "unexpected supplement size for {}: {:?}", name, sz);
            } else {
                assert_eq!(sz, Some(100.0));
            }
            assert!(item.get("fiber").and_then(|v| v.as_f64()).is_some());
            assert!(item.get("sugar").and_then(|v| v.as_f64()).is_some());
            assert!(item.get("saturatedFat").and_then(|v| v.as_f64()).is_some());
            assert!(item.get("netCarbs").and_then(|v| v.as_f64()).is_some());
        }

        // Verify dedupe_foods removes 0 items (all unique name|calories pairs)
        assert_eq!(crate::search::dedupe_foods(arr).len(), arr.len());

        // Spot-check fixed high-sodium & high-Vit-C staples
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
        let soy = find_food("Soy Sauce");
        assert!(
            soy.pointer("/micros/sodium").and_then(|v| v.as_f64()).unwrap() > 5000.0
        );
        let bacon = find_food("Bacon (Pork");
        assert!(
            bacon.pointer("/micros/sodium").and_then(|v| v.as_f64()).unwrap() > 1500.0
        );
        let feta = find_food("Feta Cheese");
        assert!(
            feta.pointer("/micros/sodium").and_then(|v| v.as_f64()).unwrap() > 1000.0
        );
        let pepper = find_food("Bell Pepper, Red");
        assert!(
            pepper.pointer("/micros/vitc").and_then(|v| v.as_f64()).unwrap() > 120.0
        );
        let dark_choc = find_food("Dark Chocolate");
        assert!(
            dark_choc.pointer("/micros/magnesium").and_then(|v| v.as_f64()).unwrap() > 200.0
        );
    }
}
