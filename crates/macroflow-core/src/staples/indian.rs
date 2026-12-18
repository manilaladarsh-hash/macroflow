use super::StapleFoodSpec;

/// Comprehensive regional Indian food catalog (182 authentic items across North, South,
/// West, East/Northeast India, staples/millets/pulses, street food/chaat, mithai/namkeen,
/// and Indian beverages/dairy/condiments).
///
/// Nutritional conventions:
/// - All per-100 g (or per-100 ml) values store Total Carbohydrate (`Available Carb + Fiber`)
///   so `netCarbs = round1((carbs - fiber).max(0.0))` is accurate across IFCT 2017, ICMR-NIN 2024,
///   USDA FDC, and yield-adjusted traditional Indian home/restaurant recipes.
/// - Every entry carries verified non-zero micronutrients (omitting zeros to keep WASM `.rodata`
///   and strict-CSP fallback payloads compact).
pub const INDIAN_STAPLE_FOODS: &[StapleFoodSpec] = &[
    // =========================================================================
    // F9: NORTH INDIAN, PUNJABI & MUGHLAI (48 items, cuisine: "North Indian")
    // =========================================================================
    staple!(
        "Roti / Chapati (Whole Wheat)",
        cal: 272, p: 9.4, c: 52.8, f: 2.6,
        fib: 8.4, sug: 1.2, add_sug: 0.0, sat: 0.4,
        unit: "g", qty: 35.0, lbl: "1 roti (35 g)",
        kind: "Grain", store: "IFCT (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "chapati,chapatis,chapatti,phulka,phulkas,fulka,rotli",
        micros: &[
            ("calcium", 28.0), ("iron", 2.8), ("magnesium", 88.0), ("phosphorus", 215.0),
            ("potassium", 248.0), ("sodium", 125.0), ("zinc", 1.85), ("copper", 0.34),
            ("manganese", 2.15), ("thiamin", 0.31), ("niacin", 3.4), ("folate", 26.0)
        ]
    ),
    staple!(
        "Ghee Roti / Butter Chapati (Whole Wheat)",
        cal: 328, p: 8.3, c: 46.5, f: 12.2,
        fib: 7.4, sug: 1.0, add_sug: 0.0, sat: 6.5,
        unit: "g", qty: 40.0, lbl: "1 roti (40 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "ghee chapati,butter roti,ghee phulka",
        micros: &[
            ("vita", 84.0), ("vite", 0.45), ("calcium", 25.0), ("iron", 2.45),
            ("magnesium", 78.0), ("phosphorus", 190.0), ("potassium", 218.0),
            ("sodium", 132.0), ("zinc", 1.62), ("manganese", 1.88), ("thiamin", 0.27),
            ("niacin", 2.95)
        ]
    ),
    staple!(
        "Tandoori Roti (Clay-Oven Whole Wheat)",
        cal: 278, p: 9.2, c: 53.0, f: 3.2,
        fib: 7.5, sug: 1.4, add_sug: 0.0, sat: 0.8,
        unit: "g", qty: 55.0, lbl: "1 roti (55 g)",
        kind: "Grain", store: "IFCT (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "tandoor roti",
        micros: &[
            ("calcium", 34.0), ("iron", 2.65), ("magnesium", 82.0), ("phosphorus", 204.0),
            ("potassium", 236.0), ("sodium", 265.0), ("zinc", 1.72), ("copper", 0.31),
            ("manganese", 1.96), ("thiamin", 0.28), ("niacin", 3.15), ("selenium", 24.0)
        ]
    ),
    staple!(
        "Plain Paratha (Whole Wheat Tawa)",
        cal: 326, p: 8.1, c: 46.2, f: 12.1,
        fib: 6.6, sug: 1.2, add_sug: 0.0, sat: 4.2,
        unit: "g", qty: 60.0, lbl: "1 paratha (60 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "paratha,parathas,parantha,lachha paratha",
        micros: &[
            ("vita", 36.0), ("vite", 1.35), ("calcium", 26.0), ("iron", 2.4),
            ("magnesium", 74.0), ("phosphorus", 184.0), ("potassium", 212.0),
            ("sodium", 245.0), ("zinc", 1.56), ("manganese", 1.78), ("thiamin", 0.26),
            ("niacin", 2.85)
        ]
    ),
    staple!(
        "Aloo Paratha (Potato-Stuffed Flatbread)",
        cal: 242, p: 5.6, c: 35.4, f: 8.8,
        fib: 4.6, sug: 1.8, add_sug: 0.0, sat: 3.2,
        unit: "g", qty: 120.0, lbl: "1 paratha (120 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "alu paratha,aloo parantha",
        micros: &[
            ("vitc", 7.2), ("vitb6", 0.19), ("vita", 34.0), ("calcium", 24.0),
            ("iron", 1.75), ("magnesium", 52.0), ("phosphorus", 128.0), ("potassium", 315.0),
            ("sodium", 310.0), ("zinc", 1.05), ("manganese", 1.08), ("folate", 22.0)
        ]
    ),
    staple!(
        "Paneer Paratha (Stuffed Flatbread)",
        cal: 266, p: 10.6, c: 30.2, f: 11.4,
        fib: 4.0, sug: 1.6, add_sug: 0.0, sat: 5.4,
        unit: "g", qty: 125.0, lbl: "1 paratha (125 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "paneer parantha",
        micros: &[
            ("calcium", 168.0), ("phosphorus", 212.0), ("vita", 72.0), ("riboflavin", 0.14),
            ("vitb12", 0.26), ("iron", 1.65), ("magnesium", 54.0), ("potassium", 188.0),
            ("sodium", 295.0), ("zinc", 1.68), ("manganese", 1.05), ("niacin", 1.85)
        ]
    ),
    staple!(
        "Gobi Paratha (Cauliflower-Stuffed Flatbread)",
        cal: 224, p: 6.1, c: 32.2, f: 8.0,
        fib: 4.8, sug: 2.0, add_sug: 0.0, sat: 2.8,
        unit: "g", qty: 120.0, lbl: "1 paratha (120 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "gobhi paratha,gobi parantha",
        micros: &[
            ("vitc", 18.5), ("vitk", 9.8), ("folate", 34.0), ("calcium", 29.0),
            ("iron", 1.72), ("magnesium", 50.0), ("phosphorus", 132.0), ("potassium", 246.0),
            ("sodium", 290.0), ("zinc", 1.12), ("manganese", 1.14), ("vitb6", 0.16)
        ]
    ),
    staple!(
        "Methi Paratha (Fenugreek Flatbread)",
        cal: 292, p: 8.2, c: 43.4, f: 9.6,
        fib: 6.8, sug: 1.5, add_sug: 0.0, sat: 3.0,
        unit: "g", qty: 60.0, lbl: "1 paratha (60 g)",
        kind: "Grain", store: "IFCT (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "methi parantha",
        micros: &[
            ("vita", 95.0), ("vitk", 68.0), ("vitc", 9.4), ("calcium", 78.0),
            ("iron", 2.95), ("magnesium", 76.0), ("phosphorus", 178.0), ("potassium", 268.0),
            ("sodium", 265.0), ("folate", 42.0), ("manganese", 1.65), ("zinc", 1.52)
        ]
    ),
    staple!(
        "Butter Naan (Tandoori Flatbread)",
        cal: 316, p: 8.5, c: 44.2, f: 11.6,
        fib: 2.0, sug: 3.2, add_sug: 1.2, sat: 5.4,
        unit: "g", qty: 95.0, lbl: "1 naan (95 g)",
        kind: "Mixed Dish", store: "USDA (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "butter nan",
        micros: &[
            ("vita", 78.0), ("calcium", 58.0), ("iron", 2.1), ("magnesium", 24.0),
            ("phosphorus", 94.0), ("potassium", 126.0), ("sodium", 445.0),
            ("thiamin", 0.24), ("riboflavin", 0.16), ("niacin", 2.55), ("selenium", 22.0)
        ]
    ),
    staple!(
        "Garlic Naan (Tandoori Butter Flatbread)",
        cal: 310, p: 8.6, c: 44.8, f: 10.8,
        fib: 2.2, sug: 3.1, add_sug: 1.0, sat: 4.8,
        unit: "g", qty: 100.0, lbl: "1 naan (100 g)",
        kind: "Mixed Dish", store: "USDA (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "garlic nan,lehsun naan",
        micros: &[
            ("vita", 68.0), ("vitc", 1.8), ("vitb6", 0.11), ("calcium", 62.0),
            ("iron", 2.15), ("magnesium", 26.0), ("phosphorus", 102.0), ("potassium", 148.0),
            ("sodium", 460.0), ("thiamin", 0.25), ("niacin", 2.6), ("selenium", 23.5)
        ]
    ),
    staple!(
        "Amritsari Kulcha (Stuffed Tandoori Bread)",
        cal: 292, p: 8.0, c: 44.5, f: 9.2,
        fib: 3.0, sug: 2.8, add_sug: 0.8, sat: 3.6,
        unit: "g", qty: 100.0, lbl: "1 kulcha (100 g)",
        kind: "Mixed Dish", store: "USDA (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "kulcha,aloo kulcha",
        micros: &[
            ("vita", 44.0), ("vitc", 4.6), ("calcium", 54.0), ("iron", 2.05),
            ("magnesium", 29.0), ("phosphorus", 98.0), ("potassium", 224.0),
            ("sodium", 425.0), ("thiamin", 0.23), ("niacin", 2.48), ("vitb6", 0.14)
        ]
    ),
    staple!(
        "Poori / Puri (Deep-Fried Whole Wheat Bread)",
        cal: 396, p: 8.4, c: 46.2, f: 20.2,
        fib: 5.2, sug: 1.0, add_sug: 0.0, sat: 3.4,
        unit: "g", qty: 35.0, lbl: "1 poori (35 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "puri,pooris,puris",
        micros: &[
            ("vite", 3.4), ("vitk", 8.2), ("calcium", 24.0), ("iron", 2.35),
            ("magnesium", 68.0), ("phosphorus", 172.0), ("potassium", 198.0),
            ("sodium", 215.0), ("zinc", 1.48), ("manganese", 1.62), ("thiamin", 0.24)
        ]
    ),
    staple!(
        "Bhatura (Leavened Deep-Fried Bread)",
        cal: 362, p: 7.6, c: 46.4, f: 16.4,
        fib: 2.1, sug: 2.6, add_sug: 1.0, sat: 3.2,
        unit: "g", qty: 75.0, lbl: "1 bhatura (75 g)",
        kind: "Mixed Dish", store: "USDA (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "bhature,bhaturas",
        micros: &[
            ("vite", 2.8), ("calcium", 48.0), ("iron", 1.85), ("magnesium", 22.0),
            ("phosphorus", 86.0), ("potassium", 112.0), ("sodium", 390.0),
            ("thiamin", 0.21), ("riboflavin", 0.14), ("niacin", 2.25), ("selenium", 19.5)
        ]
    ),
    staple!(
        "Makki di Roti (Punjabi Cornmeal Flatbread)",
        cal: 254, p: 5.2, c: 48.2, f: 4.8,
        fib: 5.6, sug: 1.2, add_sug: 0.0, sat: 1.2,
        unit: "g", qty: 60.0, lbl: "1 roti (60 g)",
        kind: "Grain", store: "IFCT (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "makki roti,corn roti",
        micros: &[
            ("vita", 24.0), ("calcium", 18.0), ("iron", 1.85), ("magnesium", 74.0),
            ("phosphorus", 168.0), ("potassium", 204.0), ("sodium", 135.0),
            ("zinc", 1.32), ("thiamin", 0.22), ("niacin", 1.92), ("vitb6", 0.21),
            ("folate", 24.0)
        ]
    ),
    staple!(
        "Dal Tadka / Dal Fry (Tempered Yellow Lentils)",
        cal: 118, p: 6.5, c: 15.6, f: 3.5,
        fib: 4.2, sug: 1.6, add_sug: 0.0, sat: 1.4,
        unit: "g", qty: 150.0, lbl: "1 katori (150 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "dal fry,daal tadka,dhal fry,toor dal fry",
        micros: &[
            ("folate", 76.0), ("iron", 1.65), ("potassium", 285.0), ("magnesium", 36.0),
            ("phosphorus", 98.0), ("calcium", 32.0), ("sodium", 315.0), ("zinc", 0.88),
            ("thiamin", 0.15), ("vita", 38.0), ("vitc", 5.8), ("copper", 0.24)
        ]
    ),
    staple!(
        "Dal Makhani (Creamy Black Lentils)",
        cal: 156, p: 6.3, c: 14.8, f: 8.2,
        fib: 4.4, sug: 2.2, add_sug: 0.0, sat: 4.6,
        unit: "g", qty: 150.0, lbl: "1 katori (150 g)",
        kind: "Mixed Dish", store: "USDA (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "daal makhani,ma ki dal",
        micros: &[
            ("vita", 82.0), ("calcium", 62.0), ("iron", 1.95), ("potassium", 298.0),
            ("magnesium", 48.0), ("phosphorus", 118.0), ("sodium", 365.0),
            ("folate", 68.0), ("zinc", 0.96), ("vitc", 6.2), ("copper", 0.26), ("vitb12", 0.14)
        ]
    ),
    staple!(
        "Rajma Masala (Red Kidney Bean Curry)",
        cal: 124, p: 6.4, c: 17.6, f: 3.4,
        fib: 5.4, sug: 2.0, add_sug: 0.0, sat: 0.8,
        unit: "g", qty: 160.0, lbl: "1 katori (160 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "rajma,rajmah,punjabi rajma",
        micros: &[
            ("folate", 84.0), ("iron", 1.88), ("potassium", 324.0), ("magnesium", 42.0),
            ("phosphorus", 112.0), ("calcium", 36.0), ("sodium", 335.0), ("zinc", 0.86),
            ("thiamin", 0.14), ("vitc", 6.8), ("manganese", 0.36), ("copper", 0.19)
        ]
    ),
    staple!(
        "Chole / Chana Masala (Chickpea Curry)",
        cal: 142, p: 6.6, c: 19.6, f: 4.4,
        fib: 5.8, sug: 2.6, add_sug: 0.0, sat: 0.9,
        unit: "g", qty: 160.0, lbl: "1 katori (160 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "chhole,chana masala,channa masala,pindi chole",
        micros: &[
            ("folate", 96.0), ("iron", 2.05), ("potassium", 292.0), ("magnesium", 44.0),
            ("phosphorus", 116.0), ("calcium", 48.0), ("sodium", 355.0), ("zinc", 1.04),
            ("manganese", 0.68), ("vitc", 7.4), ("vitb6", 0.14), ("copper", 0.25)
        ]
    ),
    staple!(
        "Kala Chana Curry (Black Chickpea Gravy)",
        cal: 130, p: 7.2, c: 18.8, f: 3.2,
        fib: 6.4, sug: 2.2, add_sug: 0.0, sat: 0.7,
        unit: "g", qty: 150.0, lbl: "1 katori (150 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "black chana,desi chana",
        micros: &[
            ("folate", 88.0), ("iron", 2.35), ("calcium", 58.0), ("magnesium", 50.0),
            ("phosphorus", 122.0), ("potassium", 308.0), ("sodium", 320.0),
            ("zinc", 1.12), ("manganese", 0.74), ("vitc", 6.0), ("copper", 0.28)
        ]
    ),
    staple!(
        "Palak Paneer (Spinach & Paneer Curry)",
        cal: 152, p: 8.4, c: 5.6, f: 11.0,
        fib: 2.2, sug: 1.8, add_sug: 0.0, sat: 5.6,
        unit: "g", qty: 160.0, lbl: "1 katori (160 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "saag paneer",
        micros: &[
            ("vita", 245.0), ("vitk", 215.0), ("calcium", 225.0), ("iron", 2.1),
            ("folate", 88.0), ("potassium", 285.0), ("magnesium", 44.0), ("vitc", 12.0),
            ("phosphorus", 145.0), ("sodium", 360.0), ("riboflavin", 0.16), ("zinc", 1.18),
            ("vitb12", 0.32)
        ]
    ),
    staple!(
        "Paneer Butter Masala (Creamy Tomato Curry)",
        cal: 198, p: 8.5, c: 9.2, f: 14.5,
        fib: 1.5, sug: 4.2, add_sug: 1.2, sat: 7.8,
        unit: "g", qty: 160.0, lbl: "1 katori (160 g)",
        kind: "Mixed Dish", store: "USDA (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "paneer makhani,butter paneer",
        micros: &[
            ("calcium", 188.0), ("vita", 128.0), ("phosphorus", 158.0), ("potassium", 232.0),
            ("sodium", 415.0), ("vitc", 8.6), ("riboflavin", 0.15), ("vitb12", 0.28),
            ("magnesium", 26.0), ("zinc", 1.24), ("iron", 0.85), ("vite", 1.15)
        ]
    ),
    staple!(
        "Shahi Paneer (Cashew Cream Paneer Curry)",
        cal: 214, p: 8.6, c: 10.2, f: 15.8,
        fib: 1.6, sug: 4.5, add_sug: 1.5, sat: 7.2,
        unit: "g", qty: 160.0, lbl: "1 katori (160 g)",
        kind: "Mixed Dish", store: "USDA (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "mughlai paneer",
        micros: &[
            ("calcium", 192.0), ("phosphorus", 182.0), ("vita", 114.0), ("magnesium", 42.0),
            ("potassium", 218.0), ("sodium", 395.0), ("zinc", 1.48), ("copper", 0.28),
            ("iron", 1.12), ("riboflavin", 0.14), ("vitb12", 0.25), ("vite", 1.05)
        ]
    ),
    staple!(
        "Matar Paneer (Peas & Paneer Curry)",
        cal: 162, p: 8.6, c: 9.6, f: 10.2,
        fib: 2.6, sug: 2.8, add_sug: 0.0, sat: 5.0,
        unit: "g", qty: 160.0, lbl: "1 katori (160 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "mutter paneer,mattar paneer",
        micros: &[
            ("calcium", 174.0), ("phosphorus", 156.0), ("vita", 92.0), ("vitc", 11.4),
            ("vitk", 14.2), ("folate", 32.0), ("potassium", 224.0), ("sodium", 365.0),
            ("magnesium", 24.0), ("iron", 1.15), ("zinc", 1.32), ("thiamin", 0.12),
            ("vitb12", 0.26)
        ]
    ),
    staple!(
        "Kadai Paneer (Spiced Bell Pepper Paneer)",
        cal: 176, p: 9.0, c: 7.6, f: 12.4,
        fib: 2.0, sug: 2.6, add_sug: 0.0, sat: 5.8,
        unit: "g", qty: 160.0, lbl: "1 katori (160 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "karahi paneer,kadhai paneer",
        micros: &[
            ("vitc", 28.0), ("calcium", 184.0), ("vita", 104.0), ("phosphorus", 152.0),
            ("potassium", 228.0), ("sodium", 385.0), ("vitb6", 0.15), ("magnesium", 22.0),
            ("iron", 1.05), ("zinc", 1.26), ("vite", 1.42), ("riboflavin", 0.13),
            ("vitb12", 0.28)
        ]
    ),
    staple!(
        "Paneer Tikka (Tandoori Grilled)",
        cal: 224, p: 14.4, c: 5.2, f: 16.4,
        fib: 1.0, sug: 2.0, add_sug: 0.0, sat: 8.8,
        unit: "g", qty: 120.0, lbl: "4 pieces (120 g)",
        kind: "Mixed Dish", store: "USDA (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "tandoori paneer,grilled paneer",
        micros: &[
            ("calcium", 318.0), ("phosphorus", 246.0), ("vita", 118.0), ("riboflavin", 0.21),
            ("vitb12", 0.42), ("vitc", 14.5), ("potassium", 168.0), ("sodium", 445.0),
            ("zinc", 1.85), ("magnesium", 24.0), ("selenium", 12.4)
        ]
    ),
    staple!(
        "Paneer Bhurji (Spiced Scrambled Paneer)",
        cal: 204, p: 13.0, c: 5.6, f: 14.6,
        fib: 1.2, sug: 2.2, add_sug: 0.0, sat: 7.6,
        unit: "g", qty: 120.0, lbl: "1 katori (120 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "bhurji",
        micros: &[
            ("calcium", 285.0), ("phosphorus", 224.0), ("vita", 96.0), ("vitc", 10.2),
            ("riboflavin", 0.19), ("vitb12", 0.36), ("potassium", 192.0), ("sodium", 395.0),
            ("zinc", 1.68), ("magnesium", 23.0), ("iron", 0.92)
        ]
    ),
    staple!(
        "Malai Kofta (Paneer-Potato Dumplings in Gravy)",
        cal: 222, p: 6.4, c: 15.8, f: 15.0,
        fib: 2.0, sug: 4.8, add_sug: 1.5, sat: 6.4,
        unit: "g", qty: 180.0, lbl: "1 bowl (180 g)",
        kind: "Mixed Dish", store: "USDA (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "kofta curry",
        micros: &[
            ("calcium", 118.0), ("vita", 108.0), ("phosphorus", 126.0), ("potassium", 248.0),
            ("sodium", 410.0), ("vite", 1.85), ("vitc", 7.8), ("magnesium", 31.0),
            ("iron", 1.08), ("zinc", 1.05), ("copper", 0.22), ("vitb12", 0.22)
        ]
    ),
    staple!(
        "Butter Chicken (Murgh Makhani)",
        cal: 176, p: 13.2, c: 6.6, f: 10.8,
        fib: 1.1, sug: 3.2, add_sug: 1.0, sat: 5.2,
        unit: "g", qty: 180.0, lbl: "1 bowl (180 g)",
        kind: "Mixed Dish", store: "USDA (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "murgh makhani,chicken makhani",
        micros: &[
            ("niacin", 5.2), ("vitb6", 0.32), ("phosphorus", 142.0), ("selenium", 17.5),
            ("vita", 98.0), ("potassium", 248.0), ("sodium", 465.0), ("zinc", 1.35),
            ("vitb12", 0.28), ("calcium", 38.0), ("vitc", 6.5), ("iron", 0.95)
        ]
    ),
    staple!(
        "Chicken Tikka Masala (Creamy Spiced Curry)",
        cal: 158, p: 12.8, c: 7.2, f: 8.8,
        fib: 1.4, sug: 3.4, add_sug: 0.8, sat: 3.8,
        unit: "g", qty: 180.0, lbl: "1 bowl (180 g)",
        kind: "Mixed Dish", store: "USDA (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "tikka,tikka masala,ctm",
        micros: &[
            ("niacin", 4.9), ("vitb6", 0.34), ("phosphorus", 138.0), ("selenium", 16.8),
            ("vita", 84.0), ("potassium", 268.0), ("sodium", 455.0), ("zinc", 1.28),
            ("vitb12", 0.26), ("vitc", 9.2), ("calcium", 42.0), ("iron", 1.08)
        ]
    ),
    staple!(
        "Tandoori Chicken (Roasted Spiced, Edible)",
        cal: 164, p: 24.2, c: 3.2, f: 6.0,
        fib: 0.4, sug: 1.2, add_sug: 0.0, sat: 1.8,
        unit: "g", qty: 150.0, lbl: "2 pieces (150 g)",
        kind: "Meat", store: "USDA (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "chicken tikka,murgh tandoori",
        micros: &[
            ("niacin", 8.4), ("vitb6", 0.48), ("phosphorus", 196.0), ("selenium", 23.8),
            ("potassium", 312.0), ("sodium", 495.0), ("zinc", 1.72), ("vitb12", 0.36),
            ("magnesium", 28.0), ("iron", 1.12), ("riboflavin", 0.19), ("calcium", 34.0)
        ]
    ),
    staple!(
        "Homestyle Chicken Curry (North Indian)",
        cal: 142, p: 14.6, c: 4.8, f: 7.2,
        fib: 1.1, sug: 1.8, add_sug: 0.0, sat: 1.9,
        unit: "g", qty: 180.0, lbl: "1 bowl (180 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "chicken curry,murgh curry,kadai chicken",
        micros: &[
            ("niacin", 5.6), ("vitb6", 0.35), ("phosphorus", 148.0), ("selenium", 18.2),
            ("potassium", 264.0), ("sodium", 395.0), ("zinc", 1.46), ("vitb12", 0.29),
            ("iron", 1.18), ("vitc", 6.2), ("magnesium", 24.0), ("vita", 34.0)
        ]
    ),
    staple!(
        "Mutton Rogan Josh (Kashmiri Lamb Curry)",
        cal: 178, p: 14.8, c: 4.6, f: 11.2,
        fib: 1.0, sug: 1.6, add_sug: 0.0, sat: 4.4,
        unit: "g", qty: 180.0, lbl: "1 bowl (180 g)",
        kind: "Mixed Dish", store: "USDA (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "rogan josh,mutton curry,lamb curry,goat curry,korma",
        micros: &[
            ("vitb12", 1.65), ("zinc", 2.85), ("niacin", 4.6), ("iron", 1.72),
            ("phosphorus", 146.0), ("selenium", 16.4), ("potassium", 252.0),
            ("sodium", 425.0), ("riboflavin", 0.22), ("vitb6", 0.18), ("vita", 42.0)
        ]
    ),
    staple!(
        "Keema Matar (Spiced Minced Mutton & Peas)",
        cal: 174, p: 14.2, c: 6.8, f: 10.2,
        fib: 2.0, sug: 1.8, add_sug: 0.0, sat: 3.8,
        unit: "g", qty: 160.0, lbl: "1 katori (160 g)",
        kind: "Mixed Dish", store: "USDA (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "kheema matar,mutton keema",
        micros: &[
            ("vitb12", 1.48), ("zinc", 2.68), ("iron", 1.88), ("niacin", 4.4),
            ("phosphorus", 152.0), ("potassium", 268.0), ("sodium", 415.0),
            ("vitc", 8.8), ("folate", 26.0), ("selenium", 15.2), ("vitb6", 0.21)
        ]
    ),
    staple!(
        "Egg Curry (Anda Masala Gravy)",
        cal: 148, p: 9.2, c: 5.4, f: 10.0,
        fib: 1.3, sug: 2.2, add_sug: 0.0, sat: 2.8,
        unit: "g", qty: 180.0, lbl: "1 bowl (180 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "anda curry,anda masala",
        micros: &[
            ("vitb12", 0.72), ("selenium", 20.5), ("riboflavin", 0.31), ("vita", 104.0),
            ("vitd", 1.35), ("phosphorus", 128.0), ("calcium", 36.0), ("iron", 1.24),
            ("folate", 34.0), ("potassium", 198.0), ("sodium", 375.0), ("zinc", 0.88), ("vitc", 6.4)
        ]
    ),
    staple!(
        "Egg Bhurji (Indian Spiced Scrambled Eggs)",
        cal: 168, p: 10.6, c: 4.2, f: 12.2,
        fib: 1.0, sug: 1.8, add_sug: 0.0, sat: 3.6,
        unit: "g", qty: 120.0, lbl: "1 katori (120 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "anda bhurji",
        micros: &[
            ("vitb12", 0.84), ("selenium", 23.6), ("riboflavin", 0.35), ("vita", 122.0),
            ("vitd", 1.58), ("phosphorus", 144.0), ("calcium", 42.0), ("iron", 1.38),
            ("folate", 37.0), ("potassium", 174.0), ("sodium", 412.0), ("zinc", 0.98), ("vitc", 8.2)
        ]
    ),
    staple!(
        "Chicken Biryani (North Indian / Lucknowi)",
        cal: 168, p: 9.4, c: 21.4, f: 5.0,
        fib: 1.4, sug: 1.2, add_sug: 0.0, sat: 1.6,
        unit: "g", qty: 300.0, lbl: "1 plate (300 g)",
        kind: "Mixed Dish", store: "USDA (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "biryani,biriyani,murgh biryani",
        micros: &[
            ("niacin", 3.45), ("vitb6", 0.24), ("phosphorus", 104.0), ("selenium", 13.8),
            ("potassium", 178.0), ("sodium", 395.0), ("iron", 1.05), ("zinc", 0.94),
            ("magnesium", 24.0), ("calcium", 32.0), ("vita", 28.0), ("vitb12", 0.18)
        ]
    ),
    staple!(
        "Vegetable Pulao / Veg Biryani",
        cal: 138, p: 3.4, c: 23.6, f: 3.4,
        fib: 2.5, sug: 1.8, add_sug: 0.0, sat: 1.0,
        unit: "g", qty: 220.0, lbl: "1 bowl (220 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "veg pulao,pulao,pulav,tehri",
        micros: &[
            ("vita", 68.0), ("vitc", 6.8), ("potassium", 158.0), ("magnesium", 22.0),
            ("phosphorus", 56.0), ("calcium", 24.0), ("iron", 0.86), ("sodium", 312.0),
            ("folate", 21.0), ("manganese", 0.42), ("thiamin", 0.09)
        ]
    ),
    staple!(
        "Jeera Rice (Cumin Basmati Rice)",
        cal: 152, p: 3.0, c: 26.2, f: 3.8,
        fib: 0.8, sug: 0.2, add_sug: 0.0, sat: 1.6,
        unit: "g", qty: 160.0, lbl: "1 katori (160 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "zeera rice,jira rice",
        micros: &[
            ("vita", 26.0), ("iron", 0.92), ("manganese", 0.46), ("phosphorus", 48.0),
            ("magnesium", 18.0), ("potassium", 62.0), ("calcium", 22.0),
            ("sodium", 245.0), ("selenium", 7.4), ("niacin", 1.15)
        ]
    ),
    staple!(
        "Kadhi Pakora (Spiced Yogurt Gram-Flour Curry)",
        cal: 122, p: 4.2, c: 11.6, f: 6.6,
        fib: 2.0, sug: 2.8, add_sug: 0.0, sat: 2.2,
        unit: "g", qty: 180.0, lbl: "1 katori (180 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "kadhi,punjabi kadhi,kadi pakoda",
        micros: &[
            ("calcium", 88.0), ("phosphorus", 86.0), ("potassium", 184.0), ("magnesium", 28.0),
            ("iron", 1.15), ("folate", 44.0), ("riboflavin", 0.12), ("vitb12", 0.22),
            ("sodium", 365.0), ("vita", 36.0), ("zinc", 0.62)
        ]
    ),
    staple!(
        "Sarson ka Saag (Punjabi Mustard Greens)",
        cal: 104, p: 3.8, c: 7.4, f: 6.8,
        fib: 3.8, sug: 1.4, add_sug: 0.0, sat: 3.2,
        unit: "g", qty: 150.0, lbl: "1 katori (150 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "saag,sarson saag",
        micros: &[
            ("vita", 280.0), ("vitk", 260.0), ("vitc", 28.0), ("calcium", 125.0),
            ("iron", 2.5), ("folate", 75.0), ("potassium", 310.0), ("magnesium", 32.0),
            ("phosphorus", 56.0), ("sodium", 340.0), ("vite", 1.45), ("manganese", 0.42)
        ]
    ),
    staple!(
        "Aloo Gobi (Potato & Cauliflower Sabzi)",
        cal: 108, p: 2.6, c: 14.6, f: 4.6,
        fib: 3.2, sug: 2.2, add_sug: 0.0, sat: 0.7,
        unit: "g", qty: 150.0, lbl: "1 katori (150 g)",
        kind: "Vegetable", store: "IFCT (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "alu gobhi,aloo gobhi",
        micros: &[
            ("vitc", 26.5), ("potassium", 332.0), ("vitb6", 0.22), ("folate", 34.0),
            ("vitk", 11.5), ("magnesium", 22.0), ("phosphorus", 48.0), ("calcium", 24.0),
            ("iron", 0.96), ("sodium", 285.0), ("vite", 0.95)
        ]
    ),
    staple!(
        "Bhindi Masala (Spiced Okra Sabzi)",
        cal: 112, p: 2.5, c: 10.6, f: 6.8,
        fib: 4.0, sug: 2.4, add_sug: 0.0, sat: 0.9,
        unit: "g", qty: 120.0, lbl: "1 katori (120 g)",
        kind: "Vegetable", store: "IFCT (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "bhindi fry,okra curry,ladyfinger,lady finger,ladies finger",
        micros: &[
            ("vitk", 38.0), ("vitc", 16.8), ("folate", 48.0), ("calcium", 74.0),
            ("magnesium", 46.0), ("potassium", 256.0), ("phosphorus", 54.0),
            ("iron", 1.05), ("vita", 38.0), ("sodium", 295.0), ("vite", 1.25)
        ]
    ),
    staple!(
        "Baingan Bharta (Roasted Eggplant Mash)",
        cal: 96, p: 2.0, c: 9.6, f: 5.6,
        fib: 3.8, sug: 3.2, add_sug: 0.0, sat: 0.8,
        unit: "g", qty: 150.0, lbl: "1 katori (150 g)",
        kind: "Vegetable", store: "IFCT (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "baigan bharta,brinjal bharta",
        micros: &[
            ("potassium", 244.0), ("vitc", 10.4), ("folate", 24.0), ("magnesium", 18.0),
            ("phosphorus", 34.0), ("calcium", 20.0), ("iron", 0.78), ("vita", 32.0),
            ("vite", 1.18), ("manganese", 0.26), ("sodium", 290.0)
        ]
    ),
    staple!(
        "Aloo Matar (Potato & Green Pea Curry)",
        cal: 104, p: 3.2, c: 15.2, f: 3.5,
        fib: 3.4, sug: 2.8, add_sug: 0.0, sat: 0.6,
        unit: "g", qty: 150.0, lbl: "1 katori (150 g)",
        kind: "Vegetable", store: "IFCT (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "alu mutter,aloo mutter",
        micros: &[
            ("vitc", 16.2), ("potassium", 295.0), ("vita", 44.0), ("folate", 32.0),
            ("vitk", 13.4), ("phosphorus", 62.0), ("magnesium", 24.0), ("iron", 1.12),
            ("thiamin", 0.14), ("vitb6", 0.18), ("sodium", 310.0)
        ]
    ),
    staple!(
        "Mix Veg Sabzi (Mixed Vegetable Curry)",
        cal: 110, p: 3.2, c: 12.6, f: 5.2,
        fib: 3.6, sug: 3.2, add_sug: 0.0, sat: 0.8,
        unit: "g", qty: 150.0, lbl: "1 katori (150 g)",
        kind: "Vegetable", store: "IFCT (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "sabzi,subzi,jalfrezi",
        micros: &[
            ("vita", 142.0), ("vitc", 19.5), ("potassium", 272.0), ("vitk", 16.5),
            ("folate", 34.0), ("calcium", 36.0), ("magnesium", 25.0), ("phosphorus", 56.0),
            ("iron", 1.08), ("vite", 1.12), ("sodium", 325.0)
        ]
    ),
    staple!(
        "Dum Aloo (Spiced Baby Potato Gravy)",
        cal: 146, p: 2.8, c: 17.8, f: 7.2,
        fib: 2.6, sug: 2.4, add_sug: 0.0, sat: 1.8,
        unit: "g", qty: 150.0, lbl: "1 katori (150 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "dam aloo,kashmiri dum aloo",
        micros: &[
            ("potassium", 348.0), ("vitc", 12.4), ("vitb6", 0.24), ("vita", 46.0),
            ("calcium", 38.0), ("magnesium", 26.0), ("phosphorus", 64.0), ("iron", 1.02),
            ("vite", 1.38), ("folate", 19.0), ("sodium", 355.0)
        ]
    ),
    staple!(
        "Cucumber Raita (Kheera Spiced Yogurt)",
        cal: 58, p: 2.9, c: 4.8, f: 3.0,
        fib: 0.5, sug: 3.8, add_sug: 0.0, sat: 1.8,
        unit: "g", qty: 100.0, lbl: "1 katori (100 g)",
        kind: "Condiment", store: "IFCT (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "raita,kheera raita",
        micros: &[
            ("calcium", 94.0), ("phosphorus", 76.0), ("potassium", 146.0),
            ("riboflavin", 0.14), ("vitb12", 0.32), ("vitk", 8.4), ("vita", 31.0),
            ("magnesium", 12.0), ("zinc", 0.42), ("sodium", 215.0)
        ]
    ),
    staple!(
        "Boondi Raita (Spiced Yogurt with Gram Pearls)",
        cal: 98, p: 3.8, c: 8.8, f: 5.4,
        fib: 0.9, sug: 3.6, add_sug: 0.0, sat: 2.2,
        unit: "g", qty: 100.0, lbl: "1 katori (100 g)",
        kind: "Condiment", store: "IFCT (Indian)",
        cuisine: "North Indian", region: "Indian",
        aliases: "bundi raita",
        micros: &[
            ("calcium", 98.0), ("phosphorus", 94.0), ("potassium", 162.0),
            ("riboflavin", 0.15), ("vitb12", 0.31), ("folate", 26.0), ("iron", 0.68),
            ("magnesium", 18.0), ("zinc", 0.54), ("sodium", 285.0)
        ]
    ),

    // =========================================================================
    // F10: SOUTH INDIAN (32 items, cuisine: "South Indian")
    // =========================================================================
    staple!(
        "Idli (Steamed Rice Cake)",
        cal: 148, p: 4.5, c: 30.6, f: 0.7,
        fib: 1.8, sug: 0.5, add_sug: 0.0, sat: 0.2,
        unit: "g", qty: 80.0, lbl: "2 idlis (80 g)",
        kind: "Grain", store: "IFCT (Indian)",
        cuisine: "South Indian", region: "Indian",
        aliases: "idly",
        micros: &[
            ("iron", 1.15), ("calcium", 22.0), ("magnesium", 26.0), ("phosphorus", 78.0),
            ("potassium", 104.0), ("sodium", 235.0), ("thiamin", 0.14), ("riboflavin", 0.09),
            ("folate", 34.0), ("zinc", 0.72), ("manganese", 0.44)
        ]
    ),
    staple!(
        "Rava Idli (Steamed Semolina Cake)",
        cal: 162, p: 4.8, c: 28.4, f: 3.2,
        fib: 2.0, sug: 1.2, add_sug: 0.0, sat: 0.8,
        unit: "g", qty: 100.0, lbl: "2 idlis (100 g)",
        kind: "Grain", store: "IFCT (Indian)",
        cuisine: "South Indian", region: "Indian",
        aliases: "sooji idli,suji idli",
        micros: &[
            ("calcium", 48.0), ("iron", 1.08), ("magnesium", 28.0), ("phosphorus", 86.0),
            ("potassium", 118.0), ("sodium", 295.0), ("thiamin", 0.13), ("niacin", 1.35),
            ("folate", 24.0), ("zinc", 0.68), ("selenium", 12.5)
        ]
    ),
    staple!(
        "Plain Dosa (Fermented Rice-Lentil Crepe)",
        cal: 192, p: 4.8, c: 32.0, f: 5.0,
        fib: 2.1, sug: 0.8, add_sug: 0.0, sat: 0.9,
        unit: "g", qty: 95.0, lbl: "1 dosa (95 g)",
        kind: "Grain", store: "IFCT (Indian)",
        cuisine: "South Indian", region: "Indian",
        aliases: "dosa,dosas,dosai,dosais,thosai,sada dosa",
        micros: &[
            ("iron", 1.32), ("calcium", 26.0), ("magnesium", 31.0), ("phosphorus", 88.0),
            ("potassium", 122.0), ("sodium", 285.0), ("thiamin", 0.15), ("riboflavin", 0.1),
            ("folate", 36.0), ("vite", 0.85), ("zinc", 0.78), ("manganese", 0.48)
        ]
    ),
    staple!(
        "Masala Dosa (Potato-Stuffed Crepe)",
        cal: 176, p: 4.2, c: 27.6, f: 5.6,
        fib: 2.8, sug: 1.4, add_sug: 0.0, sat: 1.2,
        unit: "g", qty: 180.0, lbl: "1 dosa (180 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "South Indian", region: "Indian",
        aliases: "masala dosai",
        micros: &[
            ("potassium", 245.0), ("vitc", 6.8), ("iron", 1.28), ("calcium", 28.0),
            ("magnesium", 30.0), ("phosphorus", 76.0), ("sodium", 335.0),
            ("vitb6", 0.17), ("thiamin", 0.13), ("folate", 29.0), ("vite", 0.92)
        ]
    ),
    staple!(
        "Rava Dosa (Crispy Semolina Crepe)",
        cal: 218, p: 4.5, c: 33.2, f: 7.5,
        fib: 1.8, sug: 1.0, add_sug: 0.0, sat: 1.4,
        unit: "g", qty: 100.0, lbl: "1 dosa (100 g)",
        kind: "Grain", store: "IFCT (Indian)",
        cuisine: "South Indian", region: "Indian",
        aliases: "sooji dosa,rava dosai",
        micros: &[
            ("iron", 1.18), ("calcium", 24.0), ("magnesium", 27.0), ("phosphorus", 82.0),
            ("potassium", 116.0), ("sodium", 325.0), ("thiamin", 0.14), ("niacin", 1.48),
            ("vite", 1.18), ("selenium", 14.2), ("zinc", 0.65)
        ]
    ),
    staple!(
        "Set Dosa (Soft Spongy Thick Dosa)",
        cal: 178, p: 4.6, c: 31.4, f: 3.8,
        fib: 1.9, sug: 0.8, add_sug: 0.0, sat: 0.8,
        unit: "g", qty: 120.0, lbl: "2 dosas (120 g)",
        kind: "Grain", store: "IFCT (Indian)",
        cuisine: "South Indian", region: "Indian",
        aliases: "sponge dosa,benne dosa",
        micros: &[
            ("iron", 1.26), ("calcium", 25.0), ("magnesium", 29.0), ("phosphorus", 84.0),
            ("potassium", 114.0), ("sodium", 268.0), ("thiamin", 0.14), ("riboflavin", 0.09),
            ("folate", 33.0), ("zinc", 0.74), ("manganese", 0.45)
        ]
    ),
    staple!(
        "Pesarattu (Green Moong Dal Dosa)",
        cal: 168, p: 8.2, c: 23.6, f: 4.6,
        fib: 4.5, sug: 1.2, add_sug: 0.0, sat: 0.8,
        unit: "g", qty: 100.0, lbl: "1 dosa (100 g)",
        kind: "Legume", store: "IFCT (Indian)",
        cuisine: "South Indian", region: "Indian",
        aliases: "adai,pesaratu",
        micros: &[
            ("folate", 112.0), ("iron", 2.15), ("magnesium", 58.0), ("potassium", 342.0),
            ("phosphorus", 126.0), ("calcium", 38.0), ("sodium", 275.0), ("zinc", 1.08),
            ("thiamin", 0.18), ("copper", 0.28), ("vitc", 5.2)
        ]
    ),
    staple!(
        "Uttapam (Thick Vegetable Lentil Pancake)",
        cal: 174, p: 4.8, c: 29.2, f: 4.4,
        fib: 2.4, sug: 1.8, add_sug: 0.0, sat: 0.8,
        unit: "g", qty: 130.0, lbl: "1 uttapam (130 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "South Indian", region: "Indian",
        aliases: "uthappam,oothappam,onion uttapam",
        micros: &[
            ("vitc", 8.6), ("vita", 38.0), ("iron", 1.24), ("calcium", 29.0),
            ("magnesium", 30.0), ("phosphorus", 85.0), ("potassium", 168.0),
            ("sodium", 290.0), ("folate", 35.0), ("thiamin", 0.13), ("zinc", 0.72)
        ]
    ),
    staple!(
        "Medu Vada (Crispy Urad Dal Donut)",
        cal: 278, p: 8.8, c: 29.0, f: 14.2,
        fib: 4.5, sug: 1.0, add_sug: 0.0, sat: 2.4,
        unit: "g", qty: 60.0, lbl: "1 vada (60 g)",
        kind: "Snack", store: "IFCT (Indian)",
        cuisine: "South Indian", region: "Indian",
        aliases: "medhu vadai,uzhunnu vada,vada,vadas",
        micros: &[
            ("folate", 68.0), ("iron", 2.65), ("calcium", 58.0), ("magnesium", 78.0),
            ("phosphorus", 168.0), ("potassium", 365.0), ("sodium", 355.0),
            ("zinc", 1.38), ("vite", 2.35), ("thiamin", 0.18), ("copper", 0.34)
        ]
    ),
    staple!(
        "Sambar (Lentil & Vegetable Tamarind Stew)",
        cal: 68, p: 3.2, c: 10.4, f: 1.6,
        fib: 2.8, sug: 2.0, add_sug: 0.0, sat: 0.3,
        unit: "g", qty: 150.0, lbl: "1 katori (150 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "South Indian", region: "Indian",
        aliases: "sambhar",
        micros: &[
            ("vita", 52.0), ("vitc", 11.2), ("folate", 38.0), ("potassium", 215.0),
            ("calcium", 34.0), ("iron", 1.05), ("magnesium", 24.0), ("phosphorus", 56.0),
            ("sodium", 315.0), ("thiamin", 0.08), ("zinc", 0.45)
        ]
    ),
    staple!(
        "Rasam (Spiced Tamarind Tomato Soup)",
        cal: 32, p: 0.9, c: 5.2, f: 0.9,
        fib: 1.1, sug: 1.8, add_sug: 0.0, sat: 0.2,
        unit: "g", qty: 150.0, lbl: "1 katori (150 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "South Indian", region: "Indian",
        aliases: "saaru,charu,pepper rasam",
        micros: &[
            ("vitc", 8.4), ("vita", 28.0), ("potassium", 142.0), ("calcium", 22.0),
            ("iron", 0.62), ("magnesium", 14.0), ("phosphorus", 24.0), ("sodium", 280.0),
            ("folate", 12.0), ("manganese", 0.18)
        ]
    ),
    staple!(
        "Rava Upma (Savory Semolina Porridge)",
        cal: 152, p: 4.0, c: 23.6, f: 4.8,
        fib: 2.2, sug: 1.2, add_sug: 0.0, sat: 1.0,
        unit: "g", qty: 160.0, lbl: "1 bowl (160 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "South Indian", region: "Indian",
        aliases: "upma,uppuma,uppittu,sooji upma",
        micros: &[
            ("iron", 1.12), ("magnesium", 28.0), ("phosphorus", 72.0), ("potassium", 128.0),
            ("calcium", 24.0), ("sodium", 310.0), ("thiamin", 0.14), ("niacin", 1.42),
            ("vitc", 4.8), ("folate", 21.0), ("selenium", 11.8)
        ]
    ),
    staple!(
        "Ven Pongal (Savory Ghee Rice & Moong Dal)",
        cal: 155, p: 4.6, c: 21.6, f: 5.6,
        fib: 1.8, sug: 0.6, add_sug: 0.0, sat: 2.8,
        unit: "g", qty: 200.0, lbl: "1 bowl (200 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "South Indian", region: "Indian",
        aliases: "pongal,khara pongal,huggi",
        micros: &[
            ("vita", 46.0), ("folate", 44.0), ("iron", 1.02), ("magnesium", 31.0),
            ("phosphorus", 78.0), ("potassium", 142.0), ("calcium", 22.0),
            ("sodium", 275.0), ("zinc", 0.68), ("manganese", 0.42), ("copper", 0.16)
        ]
    ),
    staple!(
        "Appam (Fermented Rice & Coconut Hopper)",
        cal: 182, p: 3.4, c: 35.6, f: 2.8,
        fib: 1.2, sug: 2.4, add_sug: 1.2, sat: 2.2,
        unit: "g", qty: 60.0, lbl: "1 appam (60 g)",
        kind: "Grain", store: "IFCT (Indian)",
        cuisine: "South Indian", region: "Indian",
        aliases: "palappam,vellayappam",
        micros: &[
            ("manganese", 0.56), ("iron", 0.85), ("magnesium", 22.0), ("phosphorus", 62.0),
            ("potassium", 108.0), ("calcium", 16.0), ("sodium", 210.0), ("niacin", 1.18),
            ("selenium", 8.2), ("copper", 0.14)
        ]
    ),
    staple!(
        "Puttu (Steamed Rice & Coconut Cylinder)",
        cal: 194, p: 3.8, c: 36.6, f: 3.8,
        fib: 2.5, sug: 1.2, add_sug: 0.0, sat: 3.1,
        unit: "g", qty: 130.0, lbl: "1 piece (130 g)",
        kind: "Grain", store: "IFCT (Indian)",
        cuisine: "South Indian", region: "Indian",
        aliases: "pittu,kerala puttu",
        micros: &[
            ("manganese", 0.78), ("iron", 1.15), ("magnesium", 34.0), ("phosphorus", 86.0),
            ("potassium", 146.0), ("calcium", 18.0), ("sodium", 185.0), ("niacin", 1.48),
            ("copper", 0.18), ("zinc", 0.72), ("selenium", 9.6)
        ]
    ),
    staple!(
        "Idiyappam (Steamed Rice String Hoppers)",
        cal: 152, p: 3.1, c: 33.2, f: 0.8,
        fib: 1.1, sug: 0.4, add_sug: 0.0, sat: 0.4,
        unit: "g", qty: 100.0, lbl: "2 pieces (100 g)",
        kind: "Grain", store: "IFCT (Indian)",
        cuisine: "South Indian", region: "Indian",
        aliases: "noolappam,sevai",
        micros: &[
            ("manganese", 0.46), ("phosphorus", 52.0), ("magnesium", 16.0),
            ("potassium", 64.0), ("iron", 0.64), ("calcium", 12.0), ("sodium", 175.0),
            ("niacin", 1.05), ("selenium", 7.8), ("zinc", 0.52)
        ]
    ),
    staple!(
        "Malabar Parotta (Flaky Layered Flatbread)",
        cal: 334, p: 7.2, c: 48.2, f: 12.5,
        fib: 2.2, sug: 2.0, add_sug: 0.6, sat: 3.4,
        unit: "g", qty: 85.0, lbl: "1 parotta (85 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "South Indian", region: "Indian",
        aliases: "kerala parotta,porotta,porottas,barotta",
        micros: &[
            ("vite", 1.95), ("iron", 1.78), ("calcium", 28.0), ("magnesium", 22.0),
            ("phosphorus", 82.0), ("potassium", 96.0), ("sodium", 395.0),
            ("thiamin", 0.19), ("niacin", 2.18), ("selenium", 21.0)
        ]
    ),
    staple!(
        "Avial (Kerala Coconut Vegetable Stew)",
        cal: 112, p: 2.5, c: 10.6, f: 6.8,
        fib: 3.5, sug: 2.4, add_sug: 0.0, sat: 4.6,
        unit: "g", qty: 150.0, lbl: "1 katori (150 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "South Indian", region: "Indian",
        aliases: "aviyal,sadhya avial",
        micros: &[
            ("vita", 118.0), ("vitc", 18.4), ("potassium", 284.0), ("calcium", 52.0),
            ("magnesium", 32.0), ("phosphorus", 62.0), ("iron", 0.96), ("manganese", 0.44),
            ("folate", 26.0), ("sodium", 265.0), ("copper", 0.15)
        ]
    ),
    staple!(
        "Kadala Curry (Kerala Black Chickpea Curry)",
        cal: 148, p: 6.2, c: 16.6, f: 6.4,
        fib: 5.5, sug: 1.8, add_sug: 0.0, sat: 3.8,
        unit: "g", qty: 160.0, lbl: "1 katori (160 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "South Indian", region: "Indian",
        aliases: "puttu kadala",
        micros: &[
            ("folate", 78.0), ("iron", 2.25), ("calcium", 54.0), ("magnesium", 52.0),
            ("phosphorus", 118.0), ("potassium", 316.0), ("manganese", 0.86),
            ("zinc", 1.06), ("copper", 0.31), ("sodium", 325.0), ("vitc", 4.6)
        ]
    ),
    staple!(
        "Kerala Fish Curry (Meen Coconut-Tamarind)",
        cal: 142, p: 13.5, c: 3.8, f: 8.0,
        fib: 0.9, sug: 1.2, add_sug: 0.0, sat: 4.4,
        unit: "g", qty: 180.0, lbl: "1 bowl (180 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "South Indian", region: "Indian",
        aliases: "meen curry,meen moilee",
        micros: &[
            ("vitb12", 2.15), ("selenium", 29.5), ("vitd", 3.4), ("phosphorus", 162.0),
            ("potassium", 274.0), ("niacin", 4.2), ("vitb6", 0.28), ("magnesium", 32.0),
            ("calcium", 42.0), ("iron", 0.95), ("sodium", 395.0)
        ]
    ),
    staple!(
        "Curd Rice (Thayir Sadam / Yogurt Rice)",
        cal: 118, p: 3.6, c: 17.6, f: 3.6,
        fib: 0.6, sug: 2.2, add_sug: 0.0, sat: 1.8,
        unit: "g", qty: 200.0, lbl: "1 bowl (200 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "South Indian", region: "Indian",
        aliases: "daddojanam,mosaranna,dahi chawal",
        micros: &[
            ("calcium", 84.0), ("phosphorus", 78.0), ("potassium", 126.0),
            ("riboflavin", 0.12), ("vitb12", 0.26), ("vita", 24.0), ("magnesium", 16.0),
            ("zinc", 0.56), ("selenium", 6.4), ("sodium", 260.0)
        ]
    ),
    staple!(
        "Lemon Rice (Chitranna / Citrus Tempered Rice)",
        cal: 172, p: 3.6, c: 28.6, f: 4.8,
        fib: 1.6, sug: 0.8, add_sug: 0.0, sat: 0.8,
        unit: "g", qty: 180.0, lbl: "1 bowl (180 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "South Indian", region: "Indian",
        aliases: "chitranna,elumichai sadam,nimmakaya pulihora",
        micros: &[
            ("vitc", 9.6), ("niacin", 1.85), ("magnesium", 29.0), ("phosphorus", 68.0),
            ("potassium", 124.0), ("iron", 0.98), ("calcium", 22.0), ("vite", 0.95),
            ("folate", 24.0), ("manganese", 0.52), ("sodium", 315.0)
        ]
    ),
    staple!(
        "Tamarind Rice (Puliyogare / Pulihora)",
        cal: 184, p: 3.8, c: 30.2, f: 5.4,
        fib: 2.0, sug: 2.8, add_sug: 1.0, sat: 0.9,
        unit: "g", qty: 180.0, lbl: "1 bowl (180 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "South Indian", region: "Indian",
        aliases: "puliyodharai",
        micros: &[
            ("magnesium", 36.0), ("potassium", 168.0), ("phosphorus", 78.0),
            ("calcium", 34.0), ("iron", 1.32), ("niacin", 1.95), ("vite", 1.08),
            ("manganese", 0.58), ("folate", 26.0), ("sodium", 355.0)
        ]
    ),
    staple!(
        "Bisi Bele Bath (Karnataka Spiced Rice & Lentils)",
        cal: 142, p: 4.8, c: 21.6, f: 4.2,
        fib: 3.2, sug: 1.6, add_sug: 0.0, sat: 1.4,
        unit: "g", qty: 220.0, lbl: "1 bowl (220 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "South Indian", region: "Indian",
        aliases: "bisibelebath,sambar rice",
        micros: &[
            ("vita", 74.0), ("vitc", 8.2), ("folate", 46.0), ("potassium", 218.0),
            ("magnesium", 32.0), ("phosphorus", 82.0), ("calcium", 36.0),
            ("iron", 1.28), ("zinc", 0.74), ("manganese", 0.48), ("sodium", 345.0)
        ]
    ),
    staple!(
        "Hyderabadi Chicken Dum Biryani",
        cal: 176, p: 9.8, c: 21.2, f: 5.8,
        fib: 1.4, sug: 1.2, add_sug: 0.0, sat: 2.0,
        unit: "g", qty: 320.0, lbl: "1 plate (320 g)",
        kind: "Mixed Dish", store: "USDA (Indian)",
        cuisine: "South Indian", region: "Indian",
        aliases: "hyderabadi biryani,hyderabadi chicken biryani,dum biryani,kacchi biryani",
        micros: &[
            ("niacin", 3.65), ("vitb6", 0.26), ("phosphorus", 112.0), ("selenium", 14.6),
            ("potassium", 192.0), ("sodium", 425.0), ("iron", 1.18), ("zinc", 1.02),
            ("magnesium", 26.0), ("calcium", 38.0), ("vita", 34.0), ("vitb12", 0.21),
            ("vitk", 16.5), ("folate", 21.0), ("riboflavin", 0.14)
        ]
    ),
    staple!(
        "Chettinad Chicken Curry (Pepper-Spiced)",
        cal: 162, p: 15.0, c: 5.2, f: 9.0,
        fib: 1.4, sug: 1.4, add_sug: 0.0, sat: 3.2,
        unit: "g", qty: 180.0, lbl: "1 bowl (180 g)",
        kind: "Mixed Dish", store: "USDA (Indian)",
        cuisine: "South Indian", region: "Indian",
        aliases: "chicken chettinad",
        micros: &[
            ("niacin", 5.8), ("vitb6", 0.36), ("phosphorus", 156.0), ("selenium", 19.2),
            ("potassium", 278.0), ("sodium", 435.0), ("zinc", 1.52), ("iron", 1.42),
            ("magnesium", 31.0), ("manganese", 0.48), ("vitb12", 0.31)
        ]
    ),
    staple!(
        "Chicken 65 (Spicy Fried South Indian Chicken)",
        cal: 258, p: 21.6, c: 8.8, f: 15.2,
        fib: 0.8, sug: 1.2, add_sug: 0.0, sat: 3.0,
        unit: "g", qty: 150.0, lbl: "1 plate (150 g)",
        kind: "Mixed Dish", store: "USDA (Indian)",
        cuisine: "South Indian", region: "Indian",
        aliases: "",
        micros: &[
            ("niacin", 7.4), ("vitb6", 0.42), ("phosphorus", 182.0), ("selenium", 21.4),
            ("potassium", 268.0), ("sodium", 565.0), ("zinc", 1.58), ("vite", 2.45),
            ("vitb12", 0.32), ("iron", 1.22), ("magnesium", 26.0)
        ]
    ),
    staple!(
        "Ragi Mudde (Steamed Finger Millet Ball)",
        cal: 118, p: 2.7, c: 25.8, f: 0.7,
        fib: 3.8, sug: 0.3, add_sug: 0.0, sat: 0.1,
        unit: "g", qty: 150.0, lbl: "1 piece (150 g)",
        kind: "Grain", store: "IFCT (Indian)",
        cuisine: "South Indian", region: "Indian",
        aliases: "ragi sangati,ragi kali",
        micros: &[
            ("calcium", 122.0), ("magnesium", 48.0), ("phosphorus", 72.0), ("potassium", 148.0),
            ("iron", 1.5), ("manganese", 1.05), ("zinc", 0.85), ("thiamin", 0.12),
            ("copper", 0.16), ("sodium", 12.0)
        ]
    ),
    staple!(
        "Paniyaram / Paddu (Spiced Batter Dumplings)",
        cal: 188, p: 4.6, c: 30.2, f: 5.4,
        fib: 2.0, sug: 1.0, add_sug: 0.0, sat: 0.9,
        unit: "g", qty: 100.0, lbl: "4 pieces (100 g)",
        kind: "Snack", store: "IFCT (Indian)",
        cuisine: "South Indian", region: "Indian",
        aliases: "appe,ponganalu",
        micros: &[
            ("iron", 1.24), ("calcium", 28.0), ("magnesium", 30.0), ("phosphorus", 84.0),
            ("potassium", 136.0), ("sodium", 295.0), ("thiamin", 0.13), ("folate", 34.0),
            ("vite", 0.94), ("zinc", 0.74), ("manganese", 0.44)
        ]
    ),
    staple!(
        "Coconut Chutney (South Indian Fresh)",
        cal: 194, p: 3.6, c: 9.8, f: 16.0,
        fib: 4.5, sug: 2.2, add_sug: 0.0, sat: 12.2,
        unit: "g", qty: 35.0, lbl: "2 tbsp (35 g)",
        kind: "Condiment", store: "IFCT (Indian)",
        cuisine: "South Indian", region: "Indian",
        aliases: "nariyal chutney,thengai chutney",
        micros: &[
            ("manganese", 0.82), ("copper", 0.28), ("potassium", 232.0), ("magnesium", 34.0),
            ("phosphorus", 86.0), ("iron", 1.52), ("calcium", 24.0), ("folate", 32.0),
            ("selenium", 5.8), ("sodium", 315.0)
        ]
    ),
    staple!(
        "Tomato-Peanut Chutney (Kara Chutney)",
        cal: 146, p: 4.2, c: 10.6, f: 9.8,
        fib: 2.5, sug: 3.2, add_sug: 0.0, sat: 1.6,
        unit: "g", qty: 35.0, lbl: "2 tbsp (35 g)",
        kind: "Condiment", store: "IFCT (Indian)",
        cuisine: "South Indian", region: "Indian",
        aliases: "kara chutney,peanut chutney",
        micros: &[
            ("niacin", 2.35), ("vite", 1.85), ("vitc", 11.4), ("potassium", 248.0),
            ("magnesium", 38.0), ("phosphorus", 78.0), ("folate", 38.0), ("vita", 44.0),
            ("iron", 1.05), ("calcium", 26.0), ("sodium", 345.0)
        ]
    ),
    staple!(
        "South Indian Filter Coffee (With Milk & Sugar)",
        cal: 68, p: 2.2, c: 8.8, f: 2.6,
        fib: 0.0, sug: 8.5, add_sug: 5.5, sat: 1.6,
        unit: "ml", qty: 150.0, lbl: "1 cup (150 ml)",
        kind: "Beverage", store: "IFCT (Indian)",
        cuisine: "South Indian", region: "Indian",
        aliases: "filter coffee,kaapi",
        micros: &[
            ("calcium", 78.0), ("phosphorus", 62.0), ("potassium", 124.0),
            ("riboflavin", 0.13), ("niacin", 0.38), ("vitb12", 0.28), ("vita", 31.0),
            ("magnesium", 11.0), ("sodium", 32.0), ("zinc", 0.26)
        ]
    ),

    // =========================================================================
    // F11a: WEST INDIAN — Maharashtrian, Gujarati, Rajasthani, Goan (21 items)
    // =========================================================================
    staple!(
        "Kanda Poha (Flattened Rice with Onion & Peanuts)",
        cal: 152, p: 3.5, c: 24.6, f: 4.5,
        fib: 2.1, sug: 1.6, add_sug: 0.4, sat: 0.8,
        unit: "g", qty: 160.0, lbl: "1 bowl (160 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "West Indian", region: "Indian",
        aliases: "poha,pohe,batata poha,avalakki",
        micros: &[
            ("iron", 1.65), ("vitc", 7.8), ("niacin", 1.72), ("magnesium", 34.0),
            ("phosphorus", 72.0), ("potassium", 148.0), ("calcium", 20.0),
            ("folate", 24.0), ("vite", 0.92), ("manganese", 0.48), ("sodium", 295.0)
        ]
    ),
    staple!(
        "Vada Pav (Spiced Potato Fritter in Bun)",
        cal: 245, p: 5.8, c: 36.2, f: 8.6,
        fib: 3.4, sug: 2.8, add_sug: 1.0, sat: 1.8,
        unit: "g", qty: 140.0, lbl: "1 pav (140 g)",
        kind: "Snack", store: "IFCT (Indian)",
        cuisine: "West Indian", region: "Indian",
        aliases: "wada pav,batata vada",
        micros: &[
            ("potassium", 268.0), ("vitc", 8.4), ("iron", 1.85), ("folate", 44.0),
            ("thiamin", 0.18), ("niacin", 2.15), ("magnesium", 32.0), ("phosphorus", 94.0),
            ("calcium", 38.0), ("vite", 1.55), ("sodium", 445.0)
        ]
    ),
    staple!(
        "Pav Bhaji (Spiced Vegetable Mash & Buttered Pav)",
        cal: 172, p: 4.6, c: 24.2, f: 6.5,
        fib: 3.4, sug: 3.2, add_sug: 0.8, sat: 3.0,
        unit: "g", qty: 280.0, lbl: "1 plate (280 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "West Indian", region: "Indian",
        aliases: "pao bhaji",
        micros: &[
            ("vitc", 18.6), ("vita", 104.0), ("potassium", 262.0), ("iron", 1.48),
            ("calcium", 42.0), ("magnesium", 26.0), ("phosphorus", 78.0),
            ("folate", 36.0), ("thiamin", 0.14), ("niacin", 1.65), ("sodium", 465.0)
        ]
    ),
    staple!(
        "Misal Pav (Spiced Moth Bean Curry with Pav)",
        cal: 162, p: 6.2, c: 22.2, f: 5.6,
        fib: 4.2, sug: 2.4, add_sug: 0.4, sat: 1.2,
        unit: "g", qty: 260.0, lbl: "1 plate (260 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "West Indian", region: "Indian",
        aliases: "usal pav",
        micros: &[
            ("folate", 64.0), ("iron", 2.15), ("potassium", 274.0), ("magnesium", 44.0),
            ("phosphorus", 112.0), ("calcium", 46.0), ("vitc", 7.6), ("zinc", 0.94),
            ("thiamin", 0.15), ("niacin", 1.58), ("sodium", 475.0)
        ]
    ),
    staple!(
        "Sabudana Khichdi (Tapioca Pearls & Peanuts)",
        cal: 202, p: 3.8, c: 34.2, f: 5.8,
        fib: 2.2, sug: 1.6, add_sug: 0.6, sat: 1.4,
        unit: "g", qty: 180.0, lbl: "1 bowl (180 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "West Indian", region: "Indian",
        aliases: "sago khichdi,sabudana",
        micros: &[
            ("niacin", 1.95), ("potassium", 186.0), ("magnesium", 34.0), ("phosphorus", 64.0),
            ("iron", 0.98), ("calcium", 20.0), ("folate", 32.0), ("vite", 1.15),
            ("vitc", 5.4), ("manganese", 0.36), ("sodium", 265.0)
        ]
    ),
    staple!(
        "Sabudana Vada (Crispy Tapioca Peanut Fritter)",
        cal: 298, p: 5.2, c: 39.4, f: 13.4,
        fib: 2.8, sug: 1.4, add_sug: 0.0, sat: 2.4,
        unit: "g", qty: 90.0, lbl: "2 vadas (90 g)",
        kind: "Snack", store: "IFCT (Indian)",
        cuisine: "West Indian", region: "Indian",
        aliases: "sago vada",
        micros: &[
            ("niacin", 2.65), ("vite", 2.45), ("potassium", 224.0), ("magnesium", 44.0),
            ("phosphorus", 86.0), ("iron", 1.24), ("folate", 42.0), ("calcium", 24.0),
            ("manganese", 0.46), ("sodium", 355.0)
        ]
    ),
    staple!(
        "Puran Poli (Sweet Lentil-Stuffed Flatbread)",
        cal: 278, p: 6.8, c: 49.2, f: 6.2,
        fib: 4.5, sug: 18.0, add_sug: 15.5, sat: 2.6,
        unit: "g", qty: 95.0, lbl: "1 piece (95 g)",
        kind: "Sweet", store: "IFCT (Indian)",
        cuisine: "West Indian", region: "Indian",
        aliases: "holige,obbattu,bobbatlu",
        micros: &[
            ("iron", 2.85), ("potassium", 296.0), ("magnesium", 52.0), ("phosphorus", 118.0),
            ("calcium", 42.0), ("folate", 58.0), ("thiamin", 0.16), ("vita", 38.0),
            ("manganese", 0.88), ("zinc", 0.96), ("sodium", 95.0)
        ]
    ),
    staple!(
        "Bhakri (Jowar / Bajra Millet Flatbread)",
        cal: 242, p: 7.2, c: 48.2, f: 2.6,
        fib: 7.2, sug: 0.8, add_sug: 0.0, sat: 0.4,
        unit: "g", qty: 65.0, lbl: "1 bhakri (65 g)",
        kind: "Grain", store: "IFCT (Indian)",
        cuisine: "West Indian", region: "Indian",
        aliases: "jowar roti,bajra roti",
        micros: &[
            ("magnesium", 92.0), ("phosphorus", 192.0), ("iron", 3.35), ("potassium", 238.0),
            ("zinc", 1.56), ("manganese", 0.96), ("thiamin", 0.21), ("niacin", 1.72),
            ("folate", 25.0), ("calcium", 24.0), ("sodium", 95.0)
        ]
    ),
    staple!(
        "Thalipeeth (Maharashtrian Multigrain Flatbread)",
        cal: 234, p: 7.8, c: 38.2, f: 5.6,
        fib: 6.5, sug: 1.4, add_sug: 0.0, sat: 1.0,
        unit: "g", qty: 85.0, lbl: "1 piece (85 g)",
        kind: "Grain", store: "IFCT (Indian)",
        cuisine: "West Indian", region: "Indian",
        aliases: "bhajani thalipeeth",
        micros: &[
            ("iron", 2.88), ("magnesium", 78.0), ("phosphorus", 174.0), ("potassium", 248.0),
            ("calcium", 48.0), ("zinc", 1.42), ("folate", 42.0), ("thiamin", 0.19),
            ("manganese", 1.12), ("vitc", 5.8), ("sodium", 285.0)
        ]
    ),
    staple!(
        "Khaman Dhokla (Steamed Chickpea Flour Cake)",
        cal: 162, p: 6.2, c: 24.6, f: 4.4,
        fib: 3.4, sug: 5.4, add_sug: 4.2, sat: 0.7,
        unit: "g", qty: 100.0, lbl: "2 dhoklas (100 g)",
        kind: "Snack", store: "IFCT (Indian)",
        cuisine: "West Indian", region: "Indian",
        aliases: "dhokla,dhoklas,khaman",
        micros: &[
            ("folate", 84.0), ("iron", 1.82), ("magnesium", 48.0), ("phosphorus", 104.0),
            ("potassium", 232.0), ("calcium", 36.0), ("zinc", 0.86), ("thiamin", 0.13),
            ("vitc", 6.2), ("manganese", 0.54), ("sodium", 415.0)
        ]
    ),
    staple!(
        "Methi Thepla (Gujarati Fenugreek Flatbread)",
        cal: 284, p: 7.5, c: 43.2, f: 9.2,
        fib: 6.2, sug: 2.2, add_sug: 0.8, sat: 1.6,
        unit: "g", qty: 45.0, lbl: "1 thepla (45 g)",
        kind: "Grain", store: "IFCT (Indian)",
        cuisine: "West Indian", region: "Indian",
        aliases: "thepla,theplas,dhebra",
        micros: &[
            ("vita", 88.0), ("vitk", 62.0), ("calcium", 72.0), ("iron", 2.75),
            ("magnesium", 72.0), ("phosphorus", 168.0), ("potassium", 252.0),
            ("vite", 1.65), ("folate", 38.0), ("manganese", 1.52), ("sodium", 315.0)
        ]
    ),
    staple!(
        "Khandvi (Rolled Gram Flour & Yogurt Snack)",
        cal: 148, p: 6.5, c: 17.6, f: 5.8,
        fib: 3.0, sug: 2.4, add_sug: 0.6, sat: 1.6,
        unit: "g", qty: 90.0, lbl: "4 rolls (90 g)",
        kind: "Snack", store: "IFCT (Indian)",
        cuisine: "West Indian", region: "Indian",
        aliases: "patuli,suralichi vadi",
        micros: &[
            ("calcium", 86.0), ("folate", 76.0), ("iron", 1.65), ("phosphorus", 118.0),
            ("potassium", 236.0), ("magnesium", 44.0), ("riboflavin", 0.11), ("vitb12", 0.14),
            ("zinc", 0.84), ("manganese", 0.48), ("sodium", 355.0)
        ]
    ),
    staple!(
        "Undhiyu (Gujarati Spiced Winter Vegetable Curry)",
        cal: 152, p: 4.2, c: 16.6, f: 7.8,
        fib: 5.2, sug: 3.4, add_sug: 0.5, sat: 1.4,
        unit: "g", qty: 160.0, lbl: "1 katori (160 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "West Indian", region: "Indian",
        aliases: "surti undhiyu",
        micros: &[
            ("vitc", 18.2), ("vita", 86.0), ("vitk", 44.0), ("potassium", 342.0),
            ("calcium", 62.0), ("magnesium", 42.0), ("phosphorus", 84.0), ("iron", 1.72),
            ("folate", 54.0), ("vite", 1.62), ("sodium", 365.0)
        ]
    ),
    staple!(
        "Handvo (Gujarati Savory Lentil & Rice Cake)",
        cal: 192, p: 6.8, c: 26.2, f: 6.8,
        fib: 4.2, sug: 2.4, add_sug: 0.5, sat: 1.2,
        unit: "g", qty: 120.0, lbl: "1 slice (120 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "West Indian", region: "Indian",
        aliases: "",
        micros: &[
            ("calcium", 74.0), ("folate", 68.0), ("iron", 1.92), ("magnesium", 46.0),
            ("phosphorus", 118.0), ("potassium", 248.0), ("zinc", 0.92),
            ("thiamin", 0.15), ("vite", 1.28), ("manganese", 0.62), ("sodium", 355.0)
        ]
    ),
    staple!(
        "Khakhra (Roasted Crisp Wheat Flatbread)",
        cal: 428, p: 10.6, c: 62.4, f: 15.2,
        fib: 8.4, sug: 1.6, add_sug: 0.0, sat: 2.6,
        unit: "g", qty: 30.0, lbl: "2 pieces (30 g)",
        kind: "Snack", store: "IFCT (Indian)",
        cuisine: "West Indian", region: "Indian",
        aliases: "methi khakhra,jeera khakhra",
        micros: &[
            ("iron", 3.65), ("magnesium", 104.0), ("phosphorus", 252.0), ("potassium", 304.0),
            ("calcium", 48.0), ("zinc", 2.18), ("manganese", 2.48), ("vite", 2.65),
            ("thiamin", 0.32), ("niacin", 3.85), ("sodium", 495.0)
        ]
    ),
    staple!(
        "Dal Baati Churma (Rajasthani Baked Wheat & Lentils)",
        cal: 236, p: 6.8, c: 32.2, f: 9.0,
        fib: 4.8, sug: 6.5, add_sug: 4.8, sat: 4.6,
        unit: "g", qty: 280.0, lbl: "1 plate (280 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "West Indian", region: "Indian",
        aliases: "dal bati,bati churma",
        micros: &[
            ("vita", 74.0), ("iron", 2.24), ("magnesium", 56.0), ("phosphorus", 142.0),
            ("potassium", 238.0), ("calcium", 38.0), ("folate", 48.0), ("zinc", 1.22),
            ("manganese", 1.18), ("thiamin", 0.21), ("sodium", 325.0)
        ]
    ),
    staple!(
        "Gatte ki Sabzi (Rajasthani Gram-Flour Dumpling Curry)",
        cal: 158, p: 6.2, c: 16.6, f: 7.6,
        fib: 3.2, sug: 2.2, add_sug: 0.0, sat: 1.8,
        unit: "g", qty: 160.0, lbl: "1 katori (160 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "West Indian", region: "Indian",
        aliases: "gatta curry,besan gatte",
        micros: &[
            ("calcium", 68.0), ("folate", 62.0), ("iron", 1.78), ("magnesium", 42.0),
            ("phosphorus", 108.0), ("potassium", 224.0), ("zinc", 0.88),
            ("vite", 1.32), ("riboflavin", 0.11), ("manganese", 0.48), ("sodium", 385.0)
        ]
    ),
    staple!(
        "Goan Fish Curry (Coconut & Kokum Gravy)",
        cal: 145, p: 13.0, c: 4.6, f: 8.2,
        fib: 1.2, sug: 1.2, add_sug: 0.0, sat: 5.2,
        unit: "g", qty: 180.0, lbl: "1 bowl (180 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "West Indian", region: "Indian",
        aliases: "xitt kodi",
        micros: &[
            ("vitb12", 1.98), ("selenium", 27.8), ("vitd", 2.95), ("phosphorus", 154.0),
            ("potassium", 268.0), ("niacin", 3.85), ("vitb6", 0.26), ("magnesium", 31.0),
            ("manganese", 0.36), ("iron", 1.05), ("sodium", 415.0)
        ]
    ),
    staple!(
        "Chicken Vindaloo (Goan Tangy Spiced Curry)",
        cal: 168, p: 15.5, c: 5.2, f: 9.4,
        fib: 1.1, sug: 1.6, add_sug: 0.0, sat: 2.4,
        unit: "g", qty: 180.0, lbl: "1 bowl (180 g)",
        kind: "Mixed Dish", store: "USDA (Indian)",
        cuisine: "West Indian", region: "Indian",
        aliases: "vindaloo",
        micros: &[
            ("niacin", 6.1), ("vitb6", 0.38), ("phosphorus", 152.0), ("selenium", 19.6),
            ("potassium", 282.0), ("sodium", 445.0), ("zinc", 1.48), ("iron", 1.36),
            ("vita", 54.0), ("vitc", 7.4), ("vitb12", 0.31)
        ]
    ),
    staple!(
        "Goan Pork Vindaloo (Tangy Spiced Pork Curry)",
        cal: 198, p: 15.6, c: 5.4, f: 12.6,
        fib: 1.0, sug: 1.8, add_sug: 0.0, sat: 4.2,
        unit: "g", qty: 180.0, lbl: "1 bowl (180 g)",
        kind: "Mixed Dish", store: "USDA (Indian)",
        cuisine: "West Indian", region: "Indian",
        aliases: "pork vindaloo,goan pork vindaloo",
        micros: &[
            ("thiamin", 0.44), ("vitb12", 0.58), ("selenium", 24.5), ("zinc", 2.35),
            ("niacin", 4.5), ("vitb6", 0.34), ("phosphorus", 164.0), ("potassium", 288.0),
            ("iron", 1.45), ("magnesium", 23.0), ("vita", 48.0), ("sodium", 430.0)
        ]
    ),
    staple!(
        "Chicken Xacuti (Goan Roasted Coconut Curry)",
        cal: 172, p: 14.2, c: 6.0, f: 10.2,
        fib: 1.8, sug: 1.5, add_sug: 0.0, sat: 4.6,
        unit: "g", qty: 180.0, lbl: "1 bowl (180 g)",
        kind: "Mixed Dish", store: "USDA (Indian)",
        cuisine: "West Indian", region: "Indian",
        aliases: "xacuti,shagoti,cafreal",
        micros: &[
            ("niacin", 5.5), ("vitb6", 0.34), ("phosphorus", 158.0), ("selenium", 18.4),
            ("potassium", 276.0), ("magnesium", 36.0), ("manganese", 0.58),
            ("iron", 1.48), ("zinc", 1.44), ("calcium", 48.0), ("vitb12", 0.30), ("sodium", 420.0)
        ]
    ),

    // =========================================================================
    // F11b: EAST & NORTHEAST INDIAN — Bengali, Bihari, Odia, Assamese, Himalayan (15 items)
    // =========================================================================
    staple!(
        "Macher Jhol (Bengali Fish & Potato Curry)",
        cal: 125, p: 12.2, c: 5.2, f: 6.2,
        fib: 1.0, sug: 1.2, add_sug: 0.0, sat: 1.1,
        unit: "g", qty: 200.0, lbl: "1 bowl (200 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "East Indian", region: "Indian",
        aliases: "bengali fish curry,rohu,ilish",
        micros: &[
            ("vitb12", 1.85), ("selenium", 25.4), ("vitd", 2.6), ("phosphorus", 158.0),
            ("potassium", 288.0), ("niacin", 3.65), ("vitb6", 0.25), ("magnesium", 28.0),
            ("calcium", 46.0), ("vite", 1.15), ("sodium", 375.0)
        ]
    ),
    staple!(
        "Kosha Mangsho (Bengali Slow-Cooked Mutton)",
        cal: 192, p: 15.2, c: 5.6, f: 12.2,
        fib: 1.1, sug: 1.8, add_sug: 0.0, sat: 4.2,
        unit: "g", qty: 180.0, lbl: "1 bowl (180 g)",
        kind: "Mixed Dish", store: "USDA (Indian)",
        cuisine: "East Indian", region: "Indian",
        aliases: "mangsho,mutton kosha",
        micros: &[
            ("vitb12", 1.72), ("zinc", 2.95), ("iron", 1.85), ("niacin", 4.8),
            ("phosphorus", 152.0), ("selenium", 17.2), ("potassium", 264.0),
            ("vite", 1.38), ("riboflavin", 0.23), ("vitb6", 0.2), ("sodium", 435.0)
        ]
    ),
    staple!(
        "Shukto (Bengali Bitter-Sweet Vegetable Medley)",
        cal: 92, p: 2.6, c: 10.6, f: 4.5,
        fib: 3.2, sug: 2.8, add_sug: 0.8, sat: 1.0,
        unit: "g", qty: 150.0, lbl: "1 katori (150 g)",
        kind: "Vegetable", store: "IFCT (Indian)",
        cuisine: "East Indian", region: "Indian",
        aliases: "shuktoni",
        micros: &[
            ("vitc", 19.4), ("potassium", 296.0), ("calcium", 62.0), ("vita", 64.0),
            ("magnesium", 29.0), ("phosphorus", 58.0), ("folate", 34.0),
            ("iron", 1.04), ("manganese", 0.34), ("sodium", 265.0)
        ]
    ),
    staple!(
        "Luchi (Bengali Deep-Fried White Flour Bread)",
        cal: 386, p: 7.5, c: 48.0, f: 18.4,
        fib: 2.0, sug: 1.2, add_sug: 0.0, sat: 3.2,
        unit: "g", qty: 30.0, lbl: "1 luchi (30 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "East Indian", region: "Indian",
        aliases: "bengali puri",
        micros: &[
            ("vite", 3.1), ("vitk", 7.4), ("iron", 1.68), ("calcium", 20.0),
            ("magnesium", 20.0), ("phosphorus", 78.0), ("potassium", 88.0),
            ("thiamin", 0.18), ("niacin", 2.05), ("selenium", 19.2), ("sodium", 245.0)
        ]
    ),
    staple!(
        "Cholar Dal (Bengali Sweet Split Chickpea Dal)",
        cal: 148, p: 6.2, c: 20.6, f: 4.6,
        fib: 4.5, sug: 4.6, add_sug: 2.8, sat: 1.8,
        unit: "g", qty: 150.0, lbl: "1 katori (150 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "East Indian", region: "Indian",
        aliases: "chholar dal",
        micros: &[
            ("folate", 72.0), ("iron", 1.72), ("potassium", 262.0), ("magnesium", 38.0),
            ("phosphorus", 104.0), ("calcium", 36.0), ("manganese", 0.62), ("zinc", 0.84),
            ("thiamin", 0.14), ("vita", 28.0), ("sodium", 285.0)
        ]
    ),
    staple!(
        "Aloo Posto (Bengali Potatoes in Poppy Seed Paste)",
        cal: 156, p: 3.8, c: 15.6, f: 8.8,
        fib: 3.2, sug: 1.2, add_sug: 0.0, sat: 1.2,
        unit: "g", qty: 150.0, lbl: "1 katori (150 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "East Indian", region: "Indian",
        aliases: "alu posto",
        micros: &[
            ("calcium", 175.0), ("manganese", 0.85), ("potassium", 335.0), ("magnesium", 48.0),
            ("phosphorus", 118.0), ("iron", 1.5), ("zinc", 1.1), ("vitc", 9.5),
            ("thiamin", 0.14), ("copper", 0.24), ("sodium", 290.0)
        ]
    ),
    staple!(
        "Khichdi / Moong Dal Khichuri (Rice & Lentils)",
        cal: 122, p: 4.4, c: 20.4, f: 2.6,
        fib: 2.2, sug: 0.8, add_sug: 0.0, sat: 1.2,
        unit: "g", qty: 220.0, lbl: "1 bowl (220 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "East Indian", region: "Indian",
        aliases: "khichuri,dal khichdi,moong dal khichdi,kichadi,khichri,khichadi",
        micros: &[
            ("folate", 52.0), ("iron", 1.05), ("magnesium", 28.0), ("phosphorus", 76.0),
            ("potassium", 156.0), ("calcium", 22.0), ("vita", 26.0), ("zinc", 0.68),
            ("thiamin", 0.11), ("manganese", 0.39), ("sodium", 265.0)
        ]
    ),
    staple!(
        "Litti Chokha (Bihari Roasted Sattu Dough & Mash)",
        cal: 214, p: 7.4, c: 33.2, f: 6.0,
        fib: 5.8, sug: 1.8, add_sug: 0.0, sat: 2.4,
        unit: "g", qty: 220.0, lbl: "2 pieces (220 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "East Indian", region: "Indian",
        aliases: "litti,chokha",
        micros: &[
            ("iron", 2.38), ("potassium", 312.0), ("magnesium", 62.0), ("phosphorus", 148.0),
            ("calcium", 42.0), ("folate", 54.0), ("vitc", 9.2), ("zinc", 1.24),
            ("manganese", 1.08), ("vita", 38.0), ("sodium", 345.0)
        ]
    ),
    staple!(
        "Sattu (Roasted Bengal Gram Flour, Dry)",
        cal: 366, p: 21.5, c: 59.2, f: 5.6,
        fib: 14.5, sug: 3.2, add_sug: 0.0, sat: 0.7,
        unit: "g", qty: 30.0, lbl: "3 tbsp (30 g)",
        kind: "Legume", store: "IFCT (Indian)",
        cuisine: "East Indian", region: "Indian",
        aliases: "chana sattu,sattu sharbat",
        micros: &[
            ("folate", 215.0), ("iron", 5.6), ("magnesium", 132.0), ("phosphorus", 318.0),
            ("potassium", 845.0), ("calcium", 64.0), ("zinc", 2.85), ("copper", 0.74),
            ("manganese", 1.88), ("thiamin", 0.42), ("vitb6", 0.46), ("sodium", 22.0)
        ]
    ),
    staple!(
        "Pakhala Bhata (Odia Fermented Water Rice)",
        cal: 78, p: 1.8, c: 16.6, f: 0.5,
        fib: 0.4, sug: 0.2, add_sug: 0.0, sat: 0.1,
        unit: "g", qty: 250.0, lbl: "1 bowl (250 g)",
        kind: "Grain", store: "IFCT (Indian)",
        cuisine: "East Indian", region: "Indian",
        aliases: "poita bhat,panta bhat",
        micros: &[
            ("potassium", 58.0), ("phosphorus", 34.0), ("magnesium", 14.0),
            ("calcium", 18.0), ("iron", 0.48), ("niacin", 0.76), ("thiamin", 0.06),
            ("riboflavin", 0.05), ("manganese", 0.28), ("sodium", 145.0)
        ]
    ),
    staple!(
        "Dalma (Odia Lentil & Vegetable Stew)",
        cal: 96, p: 4.5, c: 14.6, f: 2.2,
        fib: 3.8, sug: 2.2, add_sug: 0.0, sat: 0.8,
        unit: "g", qty: 180.0, lbl: "1 katori (180 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "East Indian", region: "Indian",
        aliases: "",
        micros: &[
            ("vita", 112.0), ("vitc", 13.5), ("folate", 56.0), ("potassium", 268.0),
            ("magnesium", 31.0), ("phosphorus", 74.0), ("calcium", 36.0),
            ("iron", 1.32), ("zinc", 0.64), ("thiamin", 0.11), ("sodium", 265.0)
        ]
    ),
    staple!(
        "Assamese Fish Tenga (Sour Tomato-Lemon Fish Curry)",
        cal: 110, p: 13.5, c: 4.2, f: 4.2,
        fib: 0.9, sug: 1.8, add_sug: 0.0, sat: 0.8,
        unit: "g", qty: 180.0, lbl: "1 bowl (180 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "East Indian", region: "Indian",
        aliases: "masor tenga",
        micros: &[
            ("vitb12", 1.72), ("selenium", 24.2), ("vitd", 2.35), ("vitc", 14.8),
            ("phosphorus", 152.0), ("potassium", 262.0), ("niacin", 3.48),
            ("vitb6", 0.24), ("magnesium", 26.0), ("vita", 38.0), ("sodium", 360.0)
        ]
    ),
    staple!(
        "Steamed Veg Momos (Himalayan Vegetable Dumplings)",
        cal: 152, p: 5.2, c: 26.2, f: 3.0,
        fib: 2.8, sug: 2.0, add_sug: 0.0, sat: 0.5,
        unit: "g", qty: 150.0, lbl: "6 momos (150 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "East Indian", region: "Indian",
        aliases: "veg momo,veg momos,momos,steamed momos",
        micros: &[
            ("vitc", 14.2), ("vita", 78.0), ("vitk", 24.0), ("potassium", 174.0),
            ("calcium", 32.0), ("iron", 1.22), ("magnesium", 22.0), ("phosphorus", 68.0),
            ("folate", 32.0), ("thiamin", 0.14), ("sodium", 365.0)
        ]
    ),
    staple!(
        "Steamed Chicken Momos (Himalayan Meat Dumplings)",
        cal: 172, p: 11.2, c: 21.2, f: 4.8,
        fib: 1.5, sug: 1.2, add_sug: 0.0, sat: 1.1,
        unit: "g", qty: 150.0, lbl: "6 momos (150 g)",
        kind: "Mixed Dish", store: "USDA (Indian)",
        cuisine: "East Indian", region: "Indian",
        aliases: "chicken momo,chicken momos",
        micros: &[
            ("niacin", 3.95), ("vitb6", 0.24), ("phosphorus", 118.0), ("selenium", 15.8),
            ("potassium", 184.0), ("iron", 1.18), ("zinc", 0.96), ("thiamin", 0.15),
            ("vitb12", 0.19), ("calcium", 22.0), ("sodium", 385.0)
        ]
    ),
    staple!(
        "Thukpa (Himalayan Spiced Noodle Soup)",
        cal: 82, p: 4.5, c: 11.8, f: 1.8,
        fib: 1.5, sug: 1.4, add_sug: 0.0, sat: 0.4,
        unit: "g", qty: 350.0, lbl: "1 bowl (350 g)",
        kind: "Mixed Dish", store: "IFCT (Indian)",
        cuisine: "East Indian", region: "Indian",
        aliases: "tibetan soup",
        micros: &[
            ("vita", 62.0), ("vitc", 9.6), ("niacin", 1.65), ("potassium", 148.0),
            ("phosphorus", 56.0), ("calcium", 24.0), ("iron", 0.88), ("magnesium", 18.0),
            ("folate", 24.0), ("selenium", 8.4), ("sodium", 395.0)
        ]
    ),

    // =========================================================================
    // F12a: INDIAN STAPLES, MILLETS, FLOURS & PULSES (22 items, cuisine: "Indian")
    // =========================================================================
    staple!(
        "Whole Wheat Atta (Chakki Flour, Dry)",
        cal: 338, p: 10.6, c: 75.5, f: 1.5,
        fib: 11.3, sug: 1.2, add_sug: 0.0, sat: 0.3,
        unit: "g", qty: 35.0, lbl: "1/4 cup dry (35 g)",
        kind: "Grain", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "atta,gehun atta,chapati flour",
        micros: &[
            ("iron", 4.1), ("magnesium", 125.0), ("phosphorus", 315.0), ("potassium", 311.0),
            ("calcium", 31.0), ("zinc", 2.85), ("copper", 0.48), ("manganese", 3.05),
            ("thiamin", 0.42), ("niacin", 4.65), ("folate", 34.0), ("selenium", 47.0),
            ("sodium", 3.0)
        ]
    ),
    staple!(
        "Maida (Refined Wheat Flour, Dry)",
        cal: 352, p: 10.4, c: 77.0, f: 0.8,
        fib: 2.7, sug: 0.6, add_sug: 0.0, sat: 0.1,
        unit: "g", qty: 30.0, lbl: "1/4 cup dry (30 g)",
        kind: "Grain", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "all purpose flour",
        micros: &[
            ("iron", 1.77), ("phosphorus", 110.0), ("potassium", 128.0), ("magnesium", 24.0),
            ("calcium", 20.0), ("zinc", 0.86), ("thiamin", 0.15), ("niacin", 1.65),
            ("manganese", 0.68), ("selenium", 34.0), ("sodium", 2.5)
        ]
    ),
    staple!(
        "Besan (Chickpea / Gram Flour, Dry)",
        cal: 362, p: 21.5, c: 61.5, f: 5.5,
        fib: 10.8, sug: 3.8, add_sug: 0.0, sat: 0.6,
        unit: "g", qty: 30.0, lbl: "1/4 cup dry (30 g)",
        kind: "Legume", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "gram flour,kadalai maavu",
        micros: &[
            ("folate", 298.0), ("iron", 5.2), ("magnesium", 142.0), ("phosphorus", 328.0),
            ("potassium", 856.0), ("calcium", 54.0), ("zinc", 2.94), ("copper", 0.82),
            ("manganese", 1.92), ("thiamin", 0.45), ("vitb6", 0.49), ("sodium", 26.0)
        ]
    ),
    staple!(
        "Besan Chilla (Savory Chickpea Flour Pancake)",
        cal: 188, p: 8.8, c: 23.6, f: 6.5,
        fib: 4.5, sug: 1.8, add_sug: 0.0, sat: 0.9,
        unit: "g", qty: 85.0, lbl: "1 chilla (85 g)",
        kind: "Legume", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "besan cheela,pudla,chilla",
        micros: &[
            ("folate", 104.0), ("iron", 2.15), ("magnesium", 56.0), ("phosphorus", 128.0),
            ("potassium", 345.0), ("calcium", 34.0), ("zinc", 1.15), ("vitc", 9.8),
            ("copper", 0.31), ("manganese", 0.72), ("sodium", 315.0)
        ]
    ),
    staple!(
        "Sooji / Rava (Semolina, Dry)",
        cal: 354, p: 11.4, c: 73.5, f: 1.0,
        fib: 3.9, sug: 0.8, add_sug: 0.0, sat: 0.2,
        unit: "g", qty: 40.0, lbl: "1/4 cup dry (40 g)",
        kind: "Grain", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "suji,rava,semolina",
        micros: &[
            ("iron", 2.98), ("phosphorus", 142.0), ("magnesium", 44.0), ("potassium", 184.0),
            ("calcium", 22.0), ("zinc", 1.12), ("thiamin", 0.29), ("niacin", 3.15),
            ("folate", 36.0), ("manganese", 0.76), ("selenium", 36.5), ("sodium", 2.0)
        ]
    ),
    staple!(
        "Dalia (Cooked Broken Wheat Porridge)",
        cal: 96, p: 3.3, c: 19.6, f: 0.6,
        fib: 3.8, sug: 0.6, add_sug: 0.0, sat: 0.1,
        unit: "g", qty: 180.0, lbl: "1 bowl (180 g)",
        kind: "Grain", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "daliya,lapsi",
        micros: &[
            ("iron", 1.18), ("magnesium", 36.0), ("phosphorus", 88.0), ("potassium", 96.0),
            ("calcium", 14.0), ("zinc", 0.84), ("manganese", 0.86), ("thiamin", 0.11),
            ("niacin", 1.38), ("folate", 14.0), ("sodium", 125.0)
        ]
    ),
    staple!(
        "Sona Masoori / Parboiled Rice (Cooked)",
        cal: 130, p: 2.7, c: 28.4, f: 0.3,
        fib: 0.6, sug: 0.1, add_sug: 0.0, sat: 0.1,
        unit: "g", qty: 150.0, lbl: "1 katori (150 g)",
        kind: "Grain", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "sona masuri,ponni rice,sadam",
        micros: &[
            ("manganese", 0.42), ("phosphorus", 46.0), ("magnesium", 14.0),
            ("potassium", 52.0), ("niacin", 1.48), ("thiamin", 0.08), ("iron", 0.38),
            ("calcium", 9.0), ("selenium", 7.8), ("zinc", 0.44)
        ]
    ),
    staple!(
        "Flattened Rice (Dry Poha / Aval)",
        cal: 356, p: 7.4, c: 78.6, f: 1.2,
        fib: 3.5, sug: 0.6, add_sug: 0.0, sat: 0.3,
        unit: "g", qty: 45.0, lbl: "1/2 cup dry (45 g)",
        kind: "Grain", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "chura,atukulu,beaten rice",
        micros: &[
            ("iron", 4.46), ("magnesium", 74.0), ("phosphorus", 186.0), ("potassium", 164.0),
            ("calcium", 18.0), ("zinc", 1.38), ("copper", 0.31), ("manganese", 1.42),
            ("thiamin", 0.19), ("niacin", 2.45), ("sodium", 6.0)
        ]
    ),
    staple!(
        "Puffed Rice (Murmura / Mamra)",
        cal: 368, p: 7.5, c: 81.4, f: 0.9,
        fib: 2.4, sug: 0.4, add_sug: 0.0, sat: 0.2,
        unit: "g", qty: 30.0, lbl: "1 cup (30 g)",
        kind: "Grain", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "murmura,muri,pori,kurmura",
        micros: &[
            ("iron", 4.2), ("phosphorus", 148.0), ("magnesium", 44.0), ("potassium", 142.0),
            ("calcium", 19.0), ("zinc", 1.24), ("manganese", 1.18), ("niacin", 2.85),
            ("thiamin", 0.14), ("selenium", 15.2), ("sodium", 12.0)
        ]
    ),
    staple!(
        "Jowar (Sorghum Millet, Dry)",
        cal: 334, p: 10.0, c: 77.9, f: 1.7,
        fib: 10.2, sug: 1.2, add_sug: 0.0, sat: 0.3,
        unit: "g", qty: 40.0, lbl: "1/4 cup dry (40 g)",
        kind: "Grain", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "sorghum,jowar flour,jola,cholam",
        micros: &[
            ("magnesium", 133.0), ("phosphorus", 274.0), ("iron", 3.95), ("potassium", 328.0),
            ("calcium", 27.6), ("zinc", 1.96), ("copper", 0.45), ("manganese", 1.19),
            ("thiamin", 0.35), ("niacin", 2.1), ("folate", 39.4), ("vitb6", 0.28),
            ("sodium", 5.4)
        ]
    ),
    staple!(
        "Bajra (Pearl Millet, Dry)",
        cal: 348, p: 11.0, c: 73.3, f: 5.4,
        fib: 11.5, sug: 1.0, add_sug: 0.0, sat: 1.0,
        unit: "g", qty: 40.0, lbl: "1/4 cup dry (40 g)",
        kind: "Grain", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "pearl millet,bajra flour,kambu,sajje",
        micros: &[
            ("iron", 6.42), ("magnesium", 137.0), ("phosphorus", 289.0), ("potassium", 365.0),
            ("calcium", 27.4), ("zinc", 2.76), ("copper", 0.54), ("manganese", 1.55),
            ("thiamin", 0.25), ("niacin", 2.88), ("folate", 36.1), ("vitb6", 0.27),
            ("sodium", 4.1)
        ]
    ),
    staple!(
        "Ragi (Finger Millet, Dry)",
        cal: 322, p: 7.2, c: 78.0, f: 1.9,
        fib: 11.2, sug: 0.8, add_sug: 0.0, sat: 0.4,
        unit: "g", qty: 40.0, lbl: "1/4 cup dry (40 g)",
        kind: "Grain", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "finger millet,ragi flour,nachni,kezhvaragu",
        micros: &[
            ("calcium", 364.0), ("iron", 4.62), ("magnesium", 146.0), ("phosphorus", 210.0),
            ("potassium", 443.0), ("manganese", 3.19), ("thiamin", 0.37), ("zinc", 2.53),
            ("copper", 0.67), ("niacin", 1.34), ("folate", 34.7), ("sodium", 4.8)
        ]
    ),
    staple!(
        "Foxtail / Little Millet (Cooked)",
        cal: 124, p: 3.6, c: 24.6, f: 1.4,
        fib: 2.8, sug: 0.3, add_sug: 0.0, sat: 0.2,
        unit: "g", qty: 150.0, lbl: "1 katori (150 g)",
        kind: "Grain", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "kangni,thinai,samai,kutki,varai",
        micros: &[
            ("magnesium", 44.0), ("phosphorus", 86.0), ("iron", 1.25), ("potassium", 94.0),
            ("calcium", 14.0), ("zinc", 0.82), ("manganese", 0.48), ("thiamin", 0.14),
            ("niacin", 1.15), ("copper", 0.18), ("sodium", 8.0)
        ]
    ),
    staple!(
        "Toor Dal / Arhar Dal (Dry Split Pigeon Pea)",
        cal: 331, p: 21.7, c: 64.3, f: 1.6,
        fib: 9.1, sug: 2.6, add_sug: 0.0, sat: 0.3,
        unit: "g", qty: 30.0, lbl: "2 tbsp dry (30 g)",
        kind: "Legume", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "tuvar dal,kandi pappu,thuvaram paruppu",
        micros: &[
            ("folate", 229.0), ("potassium", 1204.0), ("phosphorus", 312.0), ("magnesium", 118.0),
            ("iron", 3.9), ("calcium", 72.0), ("zinc", 2.98), ("copper", 0.94),
            ("manganese", 1.12), ("thiamin", 0.56), ("niacin", 2.48), ("sodium", 18.0)
        ]
    ),
    staple!(
        "Moong Dal (Dry Split Yellow Mung Bean)",
        cal: 326, p: 23.9, c: 62.0, f: 1.4,
        fib: 9.4, sug: 2.4, add_sug: 0.0, sat: 0.3,
        unit: "g", qty: 30.0, lbl: "2 tbsp dry (30 g)",
        kind: "Legume", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "pasi paruppu,pesara pappu",
        micros: &[
            ("folate", 342.0), ("potassium", 1156.0), ("phosphorus", 358.0), ("magnesium", 148.0),
            ("iron", 4.18), ("calcium", 48.0), ("zinc", 2.68), ("copper", 0.88),
            ("manganese", 1.08), ("thiamin", 0.45), ("vitb6", 0.34), ("sodium", 14.0)
        ]
    ),
    staple!(
        "Masoor Dal (Dry Split Red Lentils)",
        cal: 322, p: 24.4, c: 62.9, f: 0.7,
        fib: 10.4, sug: 2.0, add_sug: 0.0, sat: 0.1,
        unit: "g", qty: 30.0, lbl: "2 tbsp dry (30 g)",
        kind: "Legume", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "masur dal,pink lentils",
        micros: &[
            ("folate", 285.0), ("iron", 7.06), ("potassium", 846.0), ("phosphorus", 316.0),
            ("magnesium", 104.0), ("calcium", 42.0), ("zinc", 3.42), ("copper", 0.84),
            ("manganese", 1.32), ("thiamin", 0.44), ("vitb6", 0.42), ("sodium", 12.0)
        ]
    ),
    staple!(
        "Chana Dal (Dry Split Bengal Gram)",
        cal: 329, p: 21.6, c: 61.9, f: 5.3,
        fib: 15.2, sug: 3.4, add_sug: 0.0, sat: 0.6,
        unit: "g", qty: 30.0, lbl: "2 tbsp dry (30 g)",
        kind: "Legume", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "channa dal,kadalai paruppu,senagapappu",
        micros: &[
            ("folate", 268.0), ("potassium", 942.0), ("phosphorus", 336.0), ("magnesium", 136.0),
            ("iron", 6.08), ("calcium", 47.0), ("zinc", 3.12), ("copper", 0.86),
            ("manganese", 1.48), ("thiamin", 0.42), ("vitb6", 0.44), ("sodium", 21.0)
        ]
    ),
    staple!(
        "Urad Dal (Dry Split Black Gram)",
        cal: 324, p: 23.1, c: 63.0, f: 1.6,
        fib: 11.9, sug: 2.2, add_sug: 0.0, sat: 0.3,
        unit: "g", qty: 30.0, lbl: "2 tbsp dry (30 g)",
        kind: "Legume", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "ulundhu,minapappu,mash dal",
        micros: &[
            ("folate", 196.0), ("potassium", 1094.0), ("phosphorus", 368.0), ("magnesium", 168.0),
            ("iron", 4.67), ("calcium", 56.0), ("zinc", 3.05), ("copper", 0.92),
            ("manganese", 1.24), ("thiamin", 0.41), ("niacin", 2.12), ("sodium", 26.0)
        ]
    ),
    staple!(
        "Green Moong / Sprouted Mung Beans (Cooked)",
        cal: 105, p: 7.0, c: 19.2, f: 0.4,
        fib: 7.6, sug: 2.0, add_sug: 0.0, sat: 0.1,
        unit: "g", qty: 150.0, lbl: "1 katori (150 g)",
        kind: "Legume", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "sabut moong,moong sprouts",
        micros: &[
            ("folate", 159.0), ("potassium", 266.0), ("phosphorus", 99.0), ("magnesium", 48.0),
            ("iron", 1.4), ("calcium", 27.0), ("zinc", 0.84), ("copper", 0.16),
            ("manganese", 0.3), ("thiamin", 0.16), ("vitc", 4.5), ("sodium", 6.0)
        ]
    ),
    staple!(
        "Soya Chunks / Textured Soy Protein (Dry)",
        cal: 345, p: 52.0, c: 33.0, f: 0.5,
        fib: 13.0, sug: 5.2, add_sug: 0.0, sat: 0.1,
        unit: "g", qty: 30.0, lbl: "1/2 cup dry (30 g)",
        kind: "Legume", store: "USDA (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "soya chunks,nutrela,meal maker,soya bari",
        micros: &[
            ("calcium", 340.0), ("iron", 9.2), ("potassium", 1850.0), ("magnesium", 290.0),
            ("phosphorus", 670.0), ("zinc", 4.6), ("folate", 305.0), ("copper", 1.35),
            ("manganese", 2.8), ("thiamin", 0.65), ("sodium", 18.0)
        ]
    ),
    staple!(
        "Soya Chunks (Boiled / Rehydrated)",
        cal: 115, p: 17.3, c: 11.0, f: 0.2,
        fib: 4.3, sug: 1.7, add_sug: 0.0, sat: 0.0,
        unit: "g", qty: 100.0, lbl: "1 cup cooked (100 g)",
        kind: "Legume", store: "USDA (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "cooked soya",
        micros: &[
            ("calcium", 114.0), ("iron", 3.1), ("potassium", 615.0), ("magnesium", 96.0),
            ("phosphorus", 224.0), ("zinc", 1.5), ("folate", 102.0), ("copper", 0.45),
            ("manganese", 0.94), ("thiamin", 0.22), ("sodium", 8.0)
        ]
    ),
    staple!(
        "Boiled Rajma (Plain Red Kidney Beans)",
        cal: 127, p: 8.7, c: 22.8, f: 0.5,
        fib: 6.4, sug: 0.4, add_sug: 0.0, sat: 0.1,
        unit: "g", qty: 150.0, lbl: "1 katori (150 g)",
        kind: "Legume", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "plain rajma",
        micros: &[
            ("folate", 130.0), ("potassium", 405.0), ("phosphorus", 138.0), ("magnesium", 42.0),
            ("iron", 2.2), ("calcium", 35.0), ("zinc", 0.98), ("copper", 0.21),
            ("manganese", 0.43), ("thiamin", 0.16), ("sodium", 4.0)
        ]
    ),

    // =========================================================================
    // F12b: INDIAN STREET FOOD & CHAAT (14 items, cuisine: "Indian")
    // =========================================================================
    staple!(
        "Samosa (Potato & Pea Fried Pastry)",
        cal: 298, p: 5.2, c: 33.2, f: 16.5,
        fib: 3.2, sug: 2.0, add_sug: 0.0, sat: 3.0,
        unit: "g", qty: 85.0, lbl: "1 samosa (85 g)",
        kind: "Snack", store: "USDA (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "samosas,singara,aloo samosa",
        micros: &[
            ("vite", 2.75), ("potassium", 218.0), ("vitc", 6.8), ("iron", 1.68),
            ("magnesium", 24.0), ("phosphorus", 68.0), ("calcium", 22.0),
            ("thiamin", 0.16), ("niacin", 1.92), ("folate", 24.0), ("sodium", 415.0)
        ]
    ),
    staple!(
        "Pani Puri / Golgappa (Spiced Water & Filling)",
        cal: 164, p: 3.8, c: 25.6, f: 5.5,
        fib: 3.2, sug: 2.8, add_sug: 1.0, sat: 1.0,
        unit: "g", qty: 150.0, lbl: "6 pieces (150 g)",
        kind: "Snack", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "golgappa,puchka,phuchka,gupchup,panipuri",
        micros: &[
            ("vitc", 11.4), ("vitk", 32.0), ("potassium", 214.0), ("iron", 1.56),
            ("folate", 34.0), ("magnesium", 24.0), ("phosphorus", 58.0),
            ("calcium", 28.0), ("vita", 34.0), ("sodium", 545.0)
        ]
    ),
    staple!(
        "Bhel Puri (Puffed Rice Chaat)",
        cal: 215, p: 5.2, c: 33.2, f: 7.2,
        fib: 3.8, sug: 4.6, add_sug: 2.2, sat: 1.2,
        unit: "g", qty: 120.0, lbl: "1 plate (120 g)",
        kind: "Snack", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "bhelpuri,jhal muri",
        micros: &[
            ("vitc", 12.6), ("iron", 2.05), ("potassium", 232.0), ("magnesium", 36.0),
            ("phosphorus", 86.0), ("calcium", 29.0), ("niacin", 2.12), ("folate", 32.0),
            ("vite", 1.35), ("sodium", 485.0)
        ]
    ),
    staple!(
        "Sev Puri / Dahi Puri (Crispy Chaat)",
        cal: 232, p: 5.6, c: 31.2, f: 9.6,
        fib: 3.5, sug: 5.2, add_sug: 2.4, sat: 2.0,
        unit: "g", qty: 140.0, lbl: "6 pieces (140 g)",
        kind: "Snack", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "sevpuri,dahipuri",
        micros: &[
            ("vitc", 10.2), ("calcium", 62.0), ("potassium", 242.0), ("iron", 1.78),
            ("magnesium", 34.0), ("phosphorus", 94.0), ("folate", 38.0),
            ("vite", 1.68), ("vita", 42.0), ("vitb12", 0.15), ("sodium", 510.0)
        ]
    ),
    staple!(
        "Papdi Chaat (Crispy Wafer & Yogurt Chaat)",
        cal: 208, p: 5.4, c: 28.4, f: 8.4,
        fib: 3.2, sug: 5.6, add_sug: 2.6, sat: 2.2,
        unit: "g", qty: 150.0, lbl: "1 plate (150 g)",
        kind: "Snack", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "papri chaat",
        micros: &[
            ("calcium", 74.0), ("potassium", 228.0), ("vitc", 8.8), ("iron", 1.62),
            ("phosphorus", 92.0), ("magnesium", 29.0), ("folate", 36.0),
            ("riboflavin", 0.12), ("vitb12", 0.16), ("vite", 1.42), ("sodium", 495.0)
        ]
    ),
    staple!(
        "Aloo Tikki Chaat (Spiced Potato Patty)",
        cal: 192, p: 4.2, c: 26.2, f: 8.0,
        fib: 3.2, sug: 3.4, add_sug: 1.2, sat: 1.5,
        unit: "g", qty: 150.0, lbl: "2 tikkis (150 g)",
        kind: "Snack", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "alu tikki,ragda pattice",
        micros: &[
            ("potassium", 318.0), ("vitc", 12.2), ("vitb6", 0.21), ("calcium", 48.0),
            ("iron", 1.38), ("magnesium", 26.0), ("phosphorus", 72.0), ("folate", 28.0),
            ("vite", 1.48), ("sodium", 455.0)
        ]
    ),
    staple!(
        "Kachori (Spiced Lentil Fried Pastry)",
        cal: 344, p: 7.2, c: 40.2, f: 17.5,
        fib: 3.6, sug: 1.8, add_sug: 0.0, sat: 3.4,
        unit: "g", qty: 75.0, lbl: "1 kachori (75 g)",
        kind: "Snack", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "kachoris,dal kachori,raj kachori",
        micros: &[
            ("vite", 2.95), ("iron", 2.15), ("folate", 52.0), ("magnesium", 38.0),
            ("phosphorus", 112.0), ("potassium", 214.0), ("calcium", 28.0),
            ("thiamin", 0.19), ("niacin", 2.08), ("zinc", 1.05), ("sodium", 475.0)
        ]
    ),
    staple!(
        "Kutchi Dabeli (Spiced Potato Peanut Bun)",
        cal: 238, p: 5.5, c: 35.2, f: 8.4,
        fib: 3.5, sug: 6.2, add_sug: 3.0, sat: 1.8,
        unit: "g", qty: 135.0, lbl: "1 piece (135 g)",
        kind: "Snack", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "dabeli",
        micros: &[
            ("potassium", 256.0), ("niacin", 2.48), ("vitc", 7.4), ("iron", 1.72),
            ("magnesium", 36.0), ("phosphorus", 96.0), ("calcium", 36.0),
            ("folate", 42.0), ("vite", 1.52), ("sodium", 465.0)
        ]
    ),
    staple!(
        "Onion / Vegetable Pakora (Gram Flour Fritter)",
        cal: 272, p: 6.8, c: 28.2, f: 14.8,
        fib: 4.2, sug: 2.4, add_sug: 0.0, sat: 2.4,
        unit: "g", qty: 80.0, lbl: "4 pakoras (80 g)",
        kind: "Snack", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "pakora,pakoras,bhajiya,bhajiyas,bhajji,pakoda,pakodas,kanda bhaji",
        micros: &[
            ("folate", 76.0), ("vite", 2.55), ("iron", 2.05), ("magnesium", 46.0),
            ("phosphorus", 108.0), ("potassium", 284.0), ("calcium", 34.0),
            ("zinc", 0.96), ("vitc", 6.4), ("manganese", 0.62), ("sodium", 425.0)
        ]
    ),
    staple!(
        "Chicken Kathi Roll (Paratha Wrap)",
        cal: 212, p: 11.5, c: 23.2, f: 8.2,
        fib: 2.2, sug: 1.8, add_sug: 0.0, sat: 2.4,
        unit: "g", qty: 210.0, lbl: "1 roll (210 g)",
        kind: "Mixed Dish", store: "USDA (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "kati roll,frankie",
        micros: &[
            ("niacin", 4.25), ("vitb6", 0.24), ("phosphorus", 122.0), ("selenium", 18.6),
            ("iron", 1.48), ("potassium", 198.0), ("calcium", 36.0), ("zinc", 1.18),
            ("vitb12", 0.26), ("vitc", 5.8), ("sodium", 465.0)
        ]
    ),
    staple!(
        "Chole Bhature (Chickpea Curry & Fried Bread)",
        cal: 242, p: 7.0, c: 31.2, f: 10.0,
        fib: 4.0, sug: 2.6, add_sug: 0.4, sat: 2.2,
        unit: "g", qty: 300.0, lbl: "1 plate (300 g)",
        kind: "Mixed Dish", store: "USDA (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "chhole bhature",
        micros: &[
            ("folate", 62.0), ("iron", 1.96), ("potassium", 214.0), ("magnesium", 34.0),
            ("phosphorus", 104.0), ("calcium", 48.0), ("vite", 1.72), ("zinc", 0.94),
            ("thiamin", 0.17), ("manganese", 0.48), ("sodium", 415.0)
        ]
    ),
    staple!(
        "Dahi Vada / Dahi Bhalla (Lentil Dumplings in Curd)",
        cal: 148, p: 5.8, c: 18.6, f: 5.6,
        fib: 2.4, sug: 6.4, add_sug: 3.2, sat: 1.8,
        unit: "g", qty: 180.0, lbl: "2 vadas (180 g)",
        kind: "Snack", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "dahi bhalla,thayir vadai,dahi bara",
        micros: &[
            ("calcium", 88.0), ("phosphorus", 112.0), ("potassium", 232.0),
            ("folate", 38.0), ("iron", 1.28), ("magnesium", 36.0), ("riboflavin", 0.13),
            ("vitb12", 0.24), ("zinc", 0.78), ("sodium", 365.0)
        ]
    ),
    staple!(
        "Chana / Sprout Chaat (Spiced Legume Salad)",
        cal: 118, p: 6.2, c: 19.6, f: 1.8,
        fib: 5.5, sug: 2.6, add_sug: 0.0, sat: 0.3,
        unit: "g", qty: 150.0, lbl: "1 bowl (150 g)",
        kind: "Snack", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "chana chaat,sprout chaat,kosambari",
        micros: &[
            ("vitc", 16.4), ("folate", 108.0), ("iron", 2.05), ("potassium", 286.0),
            ("magnesium", 46.0), ("phosphorus", 108.0), ("calcium", 44.0),
            ("zinc", 0.96), ("manganese", 0.56), ("vita", 36.0), ("sodium", 320.0)
        ]
    ),
    staple!(
        "Roasted Makhana (Fox Nuts, Lightly Ghee-Roasted)",
        cal: 382, p: 9.2, c: 72.0, f: 6.2,
        fib: 7.5, sug: 0.6, add_sug: 0.0, sat: 3.6,
        unit: "g", qty: 30.0, lbl: "1 cup (30 g)",
        kind: "Snack", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "makhana,fox nuts,lotus seeds",
        micros: &[
            ("magnesium", 198.0), ("potassium", 492.0), ("phosphorus", 258.0),
            ("calcium", 58.0), ("iron", 1.48), ("vita", 48.0), ("zinc", 1.15),
            ("manganese", 1.32), ("thiamin", 0.18), ("sodium", 245.0)
        ]
    ),

    // =========================================================================
    // F12c: INDIAN SWEETS / MITHAI & NAMKEEN (14 items, cuisine: "Indian")
    // =========================================================================
    staple!(
        "Gulab Jamun (Milk Solid Dumpling in Syrup)",
        cal: 322, p: 4.5, c: 52.0, f: 11.0,
        fib: 0.8, sug: 38.0, add_sug: 34.0, sat: 4.2,
        unit: "g", qty: 50.0, lbl: "1 piece (50 g)",
        kind: "Sweet", store: "USDA (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "gulab jamuns,kala jamun",
        micros: &[
            ("calcium", 112.0), ("phosphorus", 94.0), ("potassium", 128.0), ("vita", 58.0),
            ("riboflavin", 0.14), ("vitb12", 0.24), ("vite", 1.45), ("magnesium", 14.0),
            ("zinc", 0.56), ("sodium", 78.0)
        ]
    ),
    staple!(
        "Jalebi (Crispy Fried Saffron Syrup Spiral)",
        cal: 366, p: 2.8, c: 62.2, f: 12.0,
        fib: 0.6, sug: 45.0, add_sug: 44.0, sat: 2.8,
        unit: "g", qty: 50.0, lbl: "2 jalebis (50 g)",
        kind: "Sweet", store: "USDA (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "jalebis,imarti,jilapi",
        micros: &[
            ("vite", 1.95), ("iron", 0.72), ("phosphorus", 36.0), ("potassium", 48.0),
            ("calcium", 18.0), ("magnesium", 9.0), ("thiamin", 0.06), ("niacin", 0.68),
            ("selenium", 7.4), ("sodium", 42.0)
        ]
    ),
    staple!(
        "Rasgulla (Spongy Chhena Ball in Syrup)",
        cal: 186, p: 4.2, c: 38.6, f: 1.8,
        fib: 0.0, sug: 35.0, add_sug: 34.0, sat: 1.1,
        unit: "g", qty: 50.0, lbl: "1 rasgulla (50 g)",
        kind: "Sweet", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "rasgullas,roshogolla",
        micros: &[
            ("calcium", 96.0), ("phosphorus", 72.0), ("potassium", 58.0),
            ("riboflavin", 0.09), ("vitb12", 0.18), ("vita", 22.0), ("zinc", 0.48),
            ("magnesium", 8.0), ("sodium", 28.0)
        ]
    ),
    staple!(
        "Rasmalai (Chhena Patties in Saffron Milk)",
        cal: 212, p: 6.5, c: 27.2, f: 8.6,
        fib: 0.3, sug: 22.0, add_sug: 18.0, sat: 5.0,
        unit: "g", qty: 100.0, lbl: "2 pieces (100 g)",
        kind: "Sweet", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "ras malai,rossomalai",
        micros: &[
            ("calcium", 184.0), ("phosphorus", 142.0), ("potassium", 164.0), ("vita", 72.0),
            ("riboflavin", 0.21), ("vitb12", 0.42), ("magnesium", 18.0), ("zinc", 0.78),
            ("selenium", 5.8), ("sodium", 56.0)
        ]
    ),
    staple!(
        "Rice Kheer / Payasam (Indian Rice Pudding)",
        cal: 155, p: 4.2, c: 23.6, f: 5.0,
        fib: 0.4, sug: 14.5, add_sug: 11.0, sat: 2.8,
        unit: "g", qty: 150.0, lbl: "1 katori (150 g)",
        kind: "Sweet", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "kheer,payasam,payesh,phirni",
        micros: &[
            ("calcium", 114.0), ("phosphorus", 96.0), ("potassium", 142.0), ("vita", 44.0),
            ("riboflavin", 0.16), ("vitb12", 0.32), ("magnesium", 16.0), ("zinc", 0.54),
            ("selenium", 4.8), ("sodium", 44.0)
        ]
    ),
    staple!(
        "Gajar ka Halwa (Carrot Milk & Ghee Pudding)",
        cal: 228, p: 4.2, c: 30.2, f: 10.2,
        fib: 2.4, sug: 22.0, add_sug: 16.5, sat: 5.8,
        unit: "g", qty: 120.0, lbl: "1 katori (120 g)",
        kind: "Sweet", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "gajrela,gajar halwa",
        micros: &[
            ("vita", 380.0), ("calcium", 112.0), ("potassium", 215.0), ("phosphorus", 88.0),
            ("vite", 1.2), ("riboflavin", 0.14), ("vitb12", 0.28), ("magnesium", 19.0),
            ("vitk", 9.6), ("zinc", 0.56), ("sodium", 48.0)
        ]
    ),
    staple!(
        "Sooji Halwa / Sheera (Semolina Ghee Pudding)",
        cal: 284, p: 3.6, c: 41.2, f: 11.8,
        fib: 1.2, sug: 24.0, add_sug: 23.5, sat: 6.8,
        unit: "g", qty: 100.0, lbl: "1 katori (100 g)",
        kind: "Sweet", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "suji halwa,kesari bath,sheera",
        micros: &[
            ("vita", 94.0), ("vite", 0.88), ("iron", 0.92), ("phosphorus", 56.0),
            ("magnesium", 22.0), ("potassium", 78.0), ("calcium", 18.0),
            ("thiamin", 0.09), ("niacin", 0.98), ("selenium", 11.2), ("sodium", 16.0)
        ]
    ),
    staple!(
        "Besan / Motichoor Ladoo (Indian Sweet)",
        cal: 428, p: 7.8, c: 54.0, f: 20.0,
        fib: 3.2, sug: 32.0, add_sug: 30.0, sat: 10.2,
        unit: "g", qty: 45.0, lbl: "1 ladoo (45 g)",
        kind: "Sweet", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "laddu,boondi ladoo,besan laddu",
        micros: &[
            ("vita", 128.0), ("folate", 76.0), ("iron", 1.85), ("magnesium", 48.0),
            ("phosphorus", 116.0), ("potassium", 268.0), ("calcium", 34.0),
            ("zinc", 1.05), ("manganese", 0.62), ("vite", 1.42), ("sodium", 28.0)
        ]
    ),
    staple!(
        "Kaju Katli / Milk Barfi (Cashew Fudge)",
        cal: 448, p: 8.5, c: 52.0, f: 23.0,
        fib: 1.8, sug: 38.0, add_sug: 35.0, sat: 6.2,
        unit: "g", qty: 25.0, lbl: "1 piece (25 g)",
        kind: "Sweet", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "kaju barfi,barfi,burfi,peda,pedas,kalakand,sandesh",
        micros: &[
            ("copper", 1.15), ("magnesium", 135.0), ("phosphorus", 245.0), ("zinc", 2.7),
            ("iron", 3.1), ("potassium", 295.0), ("vitk", 16.0), ("selenium", 9.5),
            ("manganese", 0.78), ("calcium", 38.0), ("sodium", 18.0)
        ]
    ),
    staple!(
        "Mysore Pak (Ghee & Gram Flour Fudge)",
        cal: 484, p: 6.2, c: 52.0, f: 28.0,
        fib: 2.4, sug: 38.0, add_sug: 37.0, sat: 17.2,
        unit: "g", qty: 35.0, lbl: "1 piece (35 g)",
        kind: "Sweet", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "mysore paak",
        micros: &[
            ("vita", 224.0), ("vite", 1.12), ("folate", 68.0), ("iron", 1.54),
            ("magnesium", 39.0), ("phosphorus", 94.0), ("potassium", 226.0),
            ("calcium", 24.0), ("zinc", 0.84), ("manganese", 0.52), ("sodium", 14.0)
        ]
    ),
    staple!(
        "Kulfi (Malai / Pistachio Indian Ice Cream)",
        cal: 224, p: 5.5, c: 26.0, f: 11.0,
        fib: 0.5, sug: 21.0, add_sug: 16.5, sat: 6.4,
        unit: "g", qty: 75.0, lbl: "1 piece (75 g)",
        kind: "Sweet", store: "USDA (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "matka kulfi,falooda",
        micros: &[
            ("calcium", 168.0), ("phosphorus", 138.0), ("potassium", 186.0), ("vita", 88.0),
            ("riboflavin", 0.22), ("vitb12", 0.44), ("magnesium", 22.0), ("zinc", 0.74),
            ("vitb6", 0.11), ("sodium", 64.0)
        ]
    ),
    staple!(
        "Bhujia / Namkeen Sev (Spiced Chickpea Noodles)",
        cal: 542, p: 13.5, c: 44.2, f: 35.0,
        fib: 5.5, sug: 2.2, add_sug: 0.0, sat: 5.8,
        unit: "g", qty: 30.0, lbl: "1 small bowl (30 g)",
        kind: "Snack", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "namkeen,sev,farsan,chivda,aloo bhujia",
        micros: &[
            ("vite", 5.8), ("folate", 118.0), ("iron", 3.45), ("magnesium", 88.0),
            ("phosphorus", 204.0), ("potassium", 518.0), ("calcium", 48.0),
            ("zinc", 1.82), ("manganese", 1.14), ("sodium", 745.0)
        ]
    ),
    staple!(
        "Murukku / Chakli (Spiced Rice-Lentil Spiral)",
        cal: 496, p: 8.6, c: 58.2, f: 25.6,
        fib: 4.2, sug: 1.2, add_sug: 0.0, sat: 4.4,
        unit: "g", qty: 30.0, lbl: "2 pieces (30 g)",
        kind: "Snack", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "chakli,chakri",
        micros: &[
            ("vite", 4.35), ("calcium", 72.0), ("iron", 2.48), ("magnesium", 62.0),
            ("phosphorus", 156.0), ("potassium", 284.0), ("zinc", 1.34),
            ("manganese", 0.96), ("folate", 44.0), ("sodium", 625.0)
        ]
    ),
    staple!(
        "Roasted Chana (Dry Roasted Bengal Gram)",
        cal: 364, p: 19.5, c: 58.2, f: 5.5,
        fib: 14.5, sug: 3.2, add_sug: 0.0, sat: 0.6,
        unit: "g", qty: 30.0, lbl: "1 small bowl (30 g)",
        kind: "Legume", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "bhuna chana,daliya dal",
        micros: &[
            ("folate", 198.0), ("iron", 5.42), ("magnesium", 128.0), ("phosphorus", 310.0),
            ("potassium", 812.0), ("calcium", 58.0), ("zinc", 2.74), ("copper", 0.72),
            ("manganese", 1.76), ("thiamin", 0.36), ("sodium", 185.0)
        ]
    ),

    // =========================================================================
    // F12d: INDIAN BEVERAGES, DAIRY & CONDIMENTS (16 items, cuisine: "Indian")
    // =========================================================================
    staple!(
        "Masala Chai (Spiced Milk Tea, Sweetened)",
        cal: 56, p: 1.8, c: 8.2, f: 1.8,
        fib: 0.0, sug: 8.0, add_sug: 5.6, sat: 1.1,
        unit: "ml", qty: 150.0, lbl: "1 cup (150 ml)",
        kind: "Beverage", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "chai,indian tea,adrak chai",
        micros: &[
            ("calcium", 60.0), ("phosphorus", 46.0), ("potassium", 86.0),
            ("riboflavin", 0.09), ("vitb12", 0.21), ("vita", 23.0),
            ("magnesium", 8.0), ("manganese", 0.17), ("sodium", 23.0)
        ]
    ),
    staple!(
        "Unsweetened Masala Chai (Spiced Milk Tea)",
        cal: 34, p: 1.8, c: 2.6, f: 1.8,
        fib: 0.0, sug: 2.5, add_sug: 0.0, sat: 1.1,
        unit: "ml", qty: 150.0, lbl: "1 cup (150 ml)",
        kind: "Beverage", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "unsweetened chai,sugar free chai",
        micros: &[
            ("calcium", 62.0), ("phosphorus", 48.0), ("potassium", 88.0),
            ("riboflavin", 0.09), ("vitb12", 0.22), ("vita", 24.0),
            ("magnesium", 8.5), ("manganese", 0.18), ("sodium", 24.0)
        ]
    ),
    staple!(
        "Sweet Lassi (Punjabi Yogurt Drink)",
        cal: 78, p: 2.8, c: 12.2, f: 2.0,
        fib: 0.0, sug: 11.8, add_sug: 8.5, sat: 1.2,
        unit: "ml", qty: 250.0, lbl: "1 glass (250 ml)",
        kind: "Beverage", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "punjabi lassi,meethi lassi",
        micros: &[
            ("calcium", 94.0), ("phosphorus", 74.0), ("potassium", 118.0),
            ("riboflavin", 0.14), ("vitb12", 0.34), ("vita", 28.0),
            ("zinc", 0.42), ("magnesium", 10.0), ("sodium", 38.0)
        ]
    ),
    staple!(
        "Mango Lassi (Sweet Mango Yogurt Drink)",
        cal: 86, p: 2.6, c: 14.8, f: 1.9,
        fib: 0.4, sug: 13.6, add_sug: 8.0, sat: 1.1,
        unit: "ml", qty: 250.0, lbl: "1 glass (250 ml)",
        kind: "Beverage", store: "USDA (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "aam lassi",
        micros: &[
            ("calcium", 86.0), ("vitc", 10.5), ("vita", 52.0), ("phosphorus", 68.0),
            ("potassium", 148.0), ("riboflavin", 0.13), ("vitb12", 0.29),
            ("folate", 14.0), ("magnesium", 11.0), ("sodium", 34.0)
        ]
    ),
    staple!(
        "Salted Lassi (Spiced Namkeen Yogurt Drink)",
        cal: 46, p: 2.6, c: 3.8, f: 2.2,
        fib: 0.0, sug: 3.4, add_sug: 0.0, sat: 1.4,
        unit: "ml", qty: 250.0, lbl: "1 glass (250 ml)",
        kind: "Beverage", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "namkeen lassi,jeera lassi",
        micros: &[
            ("calcium", 92.0), ("phosphorus", 72.0), ("potassium", 114.0),
            ("riboflavin", 0.13), ("vitb12", 0.32), ("vita", 26.0),
            ("zinc", 0.38), ("magnesium", 10.0), ("sodium", 210.0)
        ]
    ),
    staple!(
        "Chaas / Masala Buttermilk (Spiced Curd Drink)",
        cal: 26, p: 1.4, c: 2.2, f: 1.2,
        fib: 0.0, sug: 1.9, add_sug: 0.0, sat: 0.7,
        unit: "ml", qty: 250.0, lbl: "1 glass (250 ml)",
        kind: "Beverage", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "chhaas,chaach,chach,chhaach,mattha,mor,neer mor,majjiga,taak",
        micros: &[
            ("calcium", 55.0), ("phosphorus", 42.0), ("potassium", 72.0),
            ("sodium", 180.0), ("riboflavin", 0.08), ("vitb12", 0.18),
            ("zinc", 0.22), ("magnesium", 6.0), ("vita", 14.0)
        ]
    ),
    staple!(
        "Nimbu Pani / Shikanji (Spiced Limeade)",
        cal: 32, p: 0.1, c: 8.0, f: 0.0,
        fib: 0.1, sug: 7.5, add_sug: 6.8, sat: 0.0,
        unit: "ml", qty: 250.0, lbl: "1 glass (250 ml)",
        kind: "Beverage", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "shikanji,jaljeera,aam panna",
        micros: &[
            ("vitc", 11.2), ("sodium", 115.0), ("potassium", 30.0),
            ("calcium", 6.0), ("magnesium", 4.0), ("folate", 4.0), ("iron", 0.15)
        ]
    ),
    staple!(
        "Haldi Doodh (Golden Turmeric Milk)",
        cal: 74, p: 3.2, c: 6.8, f: 3.8,
        fib: 0.3, sug: 6.0, add_sug: 2.2, sat: 2.2,
        unit: "ml", qty: 200.0, lbl: "1 mug (200 ml)",
        kind: "Beverage", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "golden milk,turmeric milk",
        micros: &[
            ("calcium", 116.0), ("phosphorus", 92.0), ("potassium", 148.0),
            ("riboflavin", 0.17), ("vitb12", 0.41), ("vita", 42.0),
            ("iron", 0.42), ("manganese", 0.16), ("magnesium", 13.0), ("sodium", 44.0)
        ]
    ),
    staple!(
        "Dahi (Plain Indian Curd)",
        cal: 64, p: 3.4, c: 4.7, f: 3.6,
        fib: 0.0, sug: 4.4, add_sug: 0.0, sat: 2.2,
        unit: "g", qty: 150.0, lbl: "1 katori (150 g)",
        kind: "Dairy/Eggs", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "curd,indian yogurt,thayir,perugu,mosaru,doi",
        micros: &[
            ("calcium", 118.0), ("phosphorus", 94.0), ("potassium", 148.0),
            ("riboflavin", 0.18), ("vitb12", 0.42), ("vita", 38.0), ("zinc", 0.52),
            ("magnesium", 12.0), ("selenium", 3.1), ("sodium", 48.0)
        ]
    ),
    staple!(
        "Ghee (Clarified Butter)",
        cal: 884, p: 0.2, c: 0.0, f: 99.5,
        fib: 0.0, sug: 0.0, add_sug: 0.0, sat: 61.9,
        unit: "g", qty: 5.0, lbl: "1 tsp (5 g)",
        kind: "Fats/Oils", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "desi ghee,tuppa,neyyi",
        micros: &[
            ("vita", 840.0), ("vite", 2.8), ("vitk", 8.6), ("vitd", 0.5),
            ("calcium", 4.0), ("sodium", 2.0)
        ]
    ),
    staple!(
        "Buffalo Milk (Whole, Full Cream)",
        cal: 107, p: 3.7, c: 5.2, f: 6.6,
        fib: 0.0, sug: 5.0, add_sug: 0.0, sat: 4.2,
        unit: "ml", qty: 200.0, lbl: "1 glass (200 ml)",
        kind: "Dairy/Eggs", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "doodh",
        micros: &[
            ("calcium", 121.0), ("phosphorus", 98.0), ("potassium", 145.0), ("vita", 54.0),
            ("riboflavin", 0.19), ("vitb12", 0.48), ("magnesium", 14.0), ("zinc", 0.44),
            ("selenium", 3.4), ("sodium", 46.0)
        ]
    ),
    staple!(
        "Mint-Coriander Chutney (Hari Chutney)",
        cal: 42, p: 2.2, c: 7.2, f: 0.6,
        fib: 3.2, sug: 1.4, add_sug: 0.0, sat: 0.1,
        unit: "g", qty: 20.0, lbl: "1 tbsp (20 g)",
        kind: "Condiment", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "green chutney,mint chutney,pudina chutney,dhania chutney",
        micros: &[
            ("vitc", 32.0), ("vitk", 185.0), ("vita", 165.0), ("folate", 52.0),
            ("potassium", 340.0), ("calcium", 78.0), ("iron", 2.4), ("magnesium", 30.0),
            ("phosphorus", 36.0), ("manganese", 0.42), ("sodium", 380.0)
        ]
    ),
    staple!(
        "Tamarind Chutney (Imli Meethi Chutney)",
        cal: 168, p: 0.8, c: 41.2, f: 0.2,
        fib: 2.4, sug: 34.0, add_sug: 28.0, sat: 0.0,
        unit: "g", qty: 20.0, lbl: "1 tbsp (20 g)",
        kind: "Condiment", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "imli chutney,sweet chutney,saunth chutney",
        micros: &[
            ("potassium", 318.0), ("iron", 2.15), ("calcium", 38.0), ("magnesium", 34.0),
            ("phosphorus", 42.0), ("thiamin", 0.12), ("niacin", 0.64),
            ("vitc", 2.4), ("sodium", 310.0)
        ]
    ),
    staple!(
        "Indian Mango / Mixed Pickle (Achaar)",
        cal: 172, p: 1.8, c: 10.6, f: 13.8,
        fib: 3.2, sug: 3.4, add_sug: 0.0, sat: 1.6,
        unit: "g", qty: 15.0, lbl: "1 tbsp (15 g)",
        kind: "Condiment", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "achaar,achar,avakaya,mango pickle",
        micros: &[
            ("sodium", 3250.0), ("vita", 48.0), ("vite", 4.2), ("vitc", 8.0),
            ("potassium", 185.0), ("calcium", 45.0), ("iron", 2.2), ("magnesium", 26.0),
            ("phosphorus", 34.0), ("manganese", 0.34)
        ]
    ),
    staple!(
        "Roasted Papad (Urad Dal Crisp Wafer)",
        cal: 334, p: 22.0, c: 55.2, f: 3.0,
        fib: 11.0, sug: 2.2, add_sug: 0.0, sat: 0.5,
        unit: "g", qty: 12.0, lbl: "1 papad (12 g)",
        kind: "Snack", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "papad,papads,papadam,appalam,happala",
        micros: &[
            ("sodium", 1820.0), ("potassium", 680.0), ("calcium", 110.0), ("iron", 5.4),
            ("magnesium", 165.0), ("phosphorus", 340.0), ("folate", 115.0),
            ("zinc", 2.8), ("copper", 0.72), ("manganese", 1.15)
        ]
    ),
    staple!(
        "Jaggery (Gur / Unrefined Cane Sugar)",
        cal: 383, p: 0.4, c: 95.0, f: 0.1,
        fib: 0.0, sug: 90.0, add_sug: 90.0, sat: 0.0,
        unit: "g", qty: 15.0, lbl: "1 tbsp (15 g)",
        kind: "Condiment", store: "IFCT (Indian)",
        cuisine: "Indian", region: "Indian",
        aliases: "gur,gud,bellam,vellam",
        micros: &[
            ("iron", 11.0), ("potassium", 1050.0), ("calcium", 80.0), ("magnesium", 70.0),
            ("phosphorus", 40.0), ("manganese", 0.4), ("copper", 0.17), ("sodium", 30.0)
        ]
    ),
];
