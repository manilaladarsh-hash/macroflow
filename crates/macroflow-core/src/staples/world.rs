use super::StapleFoodSpec;

/// Comprehensive global world food catalog (250 authentic items across East Asian,
/// Southeast Asian, South Asian neighbors, Middle Eastern/Turkish/Persian, European,
/// African, Latin American & Caribbean, and North American & Oceanian cuisines).
///
/// Nutritional conventions:
/// - All per-100 g (or per-100 ml) entries store Total Carbohydrate (`Available Carb + Fiber`)
///   so `netCarbs = round1((carbs - fiber).max(0.0))` is accurate across CFCD, MEXT 2020,
///   K-FCT, ASEAN FCD, FAO/INFOODS, USDA FNDDS/SR Legacy, CREA, CIQUAL, BEDCA, BLS, CoFID,
///   TBCA, and AFCD/NUTTAB.
/// - Every non-exempt entry carries 7–11 verified, biologically differentiated non-zero
///   micronutrients; strictly plant-based/vegan entries omit `vitb12` and `vitd`.
pub const WORLD_STAPLE_FOODS: &[StapleFoodSpec] = &[
    // =========================================================================
    // F13 (PART A): EAST ASIAN (44 items — Chinese 16, Japanese 14, Korean 10, Taiwanese 4)
    // =========================================================================
    staple!(
        "Chinese Fried Rice (Egg & Chicken)",
        cal: 168, p: 7.4, c: 22.8, f: 5.1,
        fib: 1.3, sug: 1.2, add_sug: 0.2, sat: 1.1,
        unit: "g", qty: 220.0, lbl: "1 bowl (220 g)",
        kind: "Mixed Dish", store: "CFCD (Chinese)",
        cuisine: "Chinese", region: "East Asian",
        aliases: "egg fried rice,yangzhou fried rice,chao fan",
        micros: &[
            ("sodium", 445.0), ("potassium", 142.0), ("phosphorus", 96.0), ("iron", 1.15),
            ("zinc", 0.92), ("selenium", 13.8), ("niacin", 2.35), ("vitb12", 0.28),
            ("vitd", 0.35), ("folate", 24.0)
        ]
    ),
    staple!(
        "Chow Mein / Lo Mein (Stir-Fried Noodles)",
        cal: 162, p: 6.8, c: 21.4, f: 5.4,
        fib: 1.9, sug: 2.1, add_sug: 0.6, sat: 0.9,
        unit: "g", qty: 220.0, lbl: "1 bowl (220 g)",
        kind: "Mixed Dish", store: "CFCD (Chinese)",
        cuisine: "Chinese", region: "East Asian",
        aliases: "lo mein,chowmein,lomein,hakka noodles",
        micros: &[
            ("sodium", 512.0), ("potassium", 168.0), ("iron", 1.42), ("magnesium", 24.0),
            ("phosphorus", 84.0), ("thiamin", 0.19), ("niacin", 1.95), ("folate", 38.0),
            ("vitk", 24.0), ("vitb12", 0.22)
        ]
    ),
    staple!(
        "Kung Pao Chicken (Sichuan Peanut Stir-Fry)",
        cal: 186, p: 13.8, c: 9.6, f: 10.2,
        fib: 1.8, sug: 4.2, add_sug: 2.5, sat: 1.7,
        unit: "g", qty: 200.0, lbl: "1 bowl (200 g)",
        kind: "Mixed Dish", store: "CFCD (Chinese)",
        cuisine: "Chinese", region: "East Asian",
        aliases: "gong bao chicken,spicy peanut chicken",
        micros: &[
            ("sodium", 585.0), ("potassium", 285.0), ("phosphorus", 158.0), ("magnesium", 44.0),
            ("niacin", 5.8), ("vitb6", 0.36), ("vite", 1.95), ("zinc", 1.28),
            ("selenium", 14.5), ("vitb12", 0.21)
        ]
    ),
    staple!(
        "Mapo Tofu (Sichuan Spicy Tofu & Pork)",
        cal: 134, p: 8.6, c: 5.4, f: 8.8,
        fib: 1.4, sug: 1.5, add_sug: 0.4, sat: 2.1,
        unit: "g", qty: 200.0, lbl: "1 bowl (200 g)",
        kind: "Mixed Dish", store: "CFCD (Chinese)",
        cuisine: "Chinese", region: "East Asian",
        aliases: "ma po tofu,sichuan tofu",
        micros: &[
            ("calcium", 118.0), ("iron", 1.68), ("magnesium", 36.0), ("phosphorus", 112.0),
            ("potassium", 196.0), ("sodium", 560.0), ("thiamin", 0.24), ("zinc", 1.15),
            ("vitb12", 0.26)
        ]
    ),
    staple!(
        "Sweet and Sour Pork (Chinese Stir-Fry)",
        cal: 218, p: 10.6, c: 20.8, f: 10.3,
        fib: 1.1, sug: 11.4, add_sug: 8.2, sat: 2.8,
        unit: "g", qty: 200.0, lbl: "1 bowl (200 g)",
        kind: "Mixed Dish", store: "CFCD (Chinese)",
        cuisine: "Chinese", region: "East Asian",
        aliases: "sweet sour pork,sweet and sour chicken,gu lao rou",
        micros: &[
            ("sodium", 468.0), ("potassium", 214.0), ("vitc", 18.5), ("thiamin", 0.38),
            ("niacin", 2.65), ("vitb6", 0.24), ("phosphorus", 114.0), ("zinc", 1.24),
            ("vitb12", 0.36)
        ]
    ),
    staple!(
        "Beef and Broccoli Stir-Fry (Chinese)",
        cal: 128, p: 10.8, c: 7.4, f: 6.2,
        fib: 2.0, sug: 2.4, add_sug: 1.0, sat: 1.6,
        unit: "g", qty: 220.0, lbl: "1 bowl (220 g)",
        kind: "Mixed Dish", store: "CFCD (Chinese)",
        cuisine: "Chinese", region: "East Asian",
        aliases: "beef broccoli,chinese beef broccoli",
        micros: &[
            ("vitc", 34.0), ("vitk", 58.0), ("folate", 36.0), ("potassium", 268.0),
            ("sodium", 518.0), ("iron", 1.48), ("zinc", 2.35), ("selenium", 12.2),
            ("vitb12", 0.95)
        ]
    ),
    staple!(
        "Pork & Chive Dumplings (Jiaozi / Potstickers)",
        cal: 204, p: 9.2, c: 24.6, f: 7.6,
        fib: 1.5, sug: 1.4, add_sug: 0.2, sat: 2.4,
        unit: "g", qty: 150.0, lbl: "5 dumplings (150 g)",
        kind: "Mixed Dish", store: "CFCD (Chinese)",
        cuisine: "Chinese", region: "East Asian",
        aliases: "dumpling,dumplings,jiaozi,potstickers,guotie,wonton",
        micros: &[
            ("sodium", 495.0), ("potassium", 162.0), ("thiamin", 0.39), ("niacin", 2.48),
            ("selenium", 18.4), ("vitk", 44.0), ("vita", 64.0), ("vitc", 11.8),
            ("folate", 36.0), ("vitb12", 0.34)
        ]
    ),
    staple!(
        "Xiaolongbao (Shanghai Pork Soup Dumplings)",
        cal: 192, p: 9.6, c: 21.2, f: 7.5,
        fib: 1.0, sug: 1.6, add_sug: 0.5, sat: 2.7,
        unit: "g", qty: 150.0, lbl: "6 dumplings (150 g)",
        kind: "Mixed Dish", store: "CFCD (Chinese)",
        cuisine: "Chinese", region: "East Asian",
        aliases: "soup dumplings,xlb,dim sum",
        micros: &[
            ("sodium", 540.0), ("potassium", 148.0), ("thiamin", 0.36), ("niacin", 2.6),
            ("selenium", 17.6), ("phosphorus", 104.0), ("zinc", 1.34), ("riboflavin", 0.21),
            ("calcium", 32.0), ("vitb12", 0.38)
        ]
    ),
    staple!(
        "Char Siu Bao (Steamed BBQ Pork Bun)",
        cal: 256, p: 8.8, c: 41.2, f: 6.1,
        fib: 1.6, sug: 9.8, add_sug: 7.4, sat: 2.0,
        unit: "g", qty: 90.0, lbl: "1 bun (90 g)",
        kind: "Mixed Dish", store: "CFCD (Chinese)",
        cuisine: "Chinese", region: "East Asian",
        aliases: "baozi,pork bun,mantou",
        micros: &[
            ("sodium", 428.0), ("potassium", 136.0), ("thiamin", 0.34), ("niacin", 2.75),
            ("folate", 44.0), ("iron", 1.54), ("selenium", 19.2), ("zinc", 1.08),
            ("vitb12", 0.25)
        ]
    ),
    staple!(
        "Shrimp Har Gow & Siu Mai (Dim Sum)",
        cal: 174, p: 11.4, c: 18.8, f: 5.8,
        fib: 0.9, sug: 1.5, add_sug: 0.4, sat: 1.6,
        unit: "g", qty: 100.0, lbl: "4 pieces (100 g)",
        kind: "Mixed Dish", store: "CFCD (Chinese)",
        cuisine: "Chinese", region: "East Asian",
        aliases: "har gow,shumai,siu mai,dim sum",
        micros: &[
            ("sodium", 535.0), ("potassium", 164.0), ("selenium", 24.5), ("iodine", 18.0),
            ("phosphorus", 132.0), ("thiamin", 0.22), ("niacin", 1.88), ("zinc", 1.12),
            ("vitb12", 0.68)
        ]
    ),
    staple!(
        "Congee / Jook (Plain Chinese Rice Porridge)",
        cal: 54, p: 1.2, c: 11.8, f: 0.2,
        fib: 0.3, sug: 0.1, add_sug: 0.0, sat: 0.0,
        unit: "g", qty: 250.0, lbl: "1 bowl (250 g)",
        kind: "Grain", store: "CFCD (Chinese)",
        cuisine: "Chinese", region: "East Asian",
        aliases: "jook,zhou,rice porridge",
        micros: &[
            ("manganese", 0.22), ("selenium", 4.1), ("magnesium", 7.2), ("phosphorus", 22.0),
            ("potassium", 19.0), ("sodium", 92.0), ("niacin", 0.36), ("iron", 0.24)
        ]
    ),
    staple!(
        "Peking Duck / Roast Duck (Skin-On)",
        cal: 318, p: 19.6, c: 3.4, f: 25.2,
        fib: 0.1, sug: 2.2, add_sug: 1.8, sat: 8.6,
        unit: "g", qty: 120.0, lbl: "1 piece (120 g)",
        kind: "Mixed Dish", store: "CFCD (Chinese)",
        cuisine: "Chinese", region: "East Asian",
        aliases: "roast duck,char siu",
        micros: &[
            ("sodium", 485.0), ("potassium", 212.0), ("iron", 2.68), ("zinc", 1.92),
            ("selenium", 21.8), ("niacin", 4.95), ("riboflavin", 0.29), ("phosphorus", 162.0),
            ("vitb12", 0.42)
        ]
    ),
    staple!(
        "Hot and Sour Soup (Chinese)",
        cal: 42, p: 2.8, c: 4.5, f: 1.4,
        fib: 0.6, sug: 1.1, add_sug: 0.3, sat: 0.3,
        unit: "g", qty: 240.0, lbl: "1 bowl (240 g)",
        kind: "Mixed Dish", store: "CFCD (Chinese)",
        cuisine: "Chinese", region: "East Asian",
        aliases: "wonton soup,egg drop soup",
        micros: &[
            ("sodium", 412.0), ("potassium", 94.0), ("calcium", 28.0), ("iron", 0.56),
            ("phosphorus", 42.0), ("selenium", 6.2), ("riboflavin", 0.08), ("vitb12", 0.16),
            ("vitd", 0.25)
        ]
    ),
    staple!(
        "Vegetable Spring Roll (Fried Chinese)",
        cal: 238, p: 4.8, c: 28.6, f: 11.6,
        fib: 2.8, sug: 2.6, add_sug: 0.4, sat: 1.8,
        unit: "g", qty: 65.0, lbl: "1 roll (65 g)",
        kind: "Snack", store: "CFCD (Chinese)",
        cuisine: "Chinese", region: "East Asian",
        aliases: "spring roll,spring rolls,egg roll,chunjuan",
        micros: &[
            ("vita", 78.0), ("vitk", 26.0), ("vite", 2.15), ("sodium", 392.0),
            ("potassium", 146.0), ("iron", 1.24), ("folate", 28.0), ("thiamin", 0.14),
            ("manganese", 0.38)
        ]
    ),
    staple!(
        "Scallion Pancake (Cong You Bing)",
        cal: 294, p: 6.4, c: 39.2, f: 12.4,
        fib: 2.1, sug: 1.2, add_sug: 0.0, sat: 2.1,
        unit: "g", qty: 90.0, lbl: "1 pancake (90 g)",
        kind: "Mixed Dish", store: "CFCD (Chinese)",
        cuisine: "Chinese", region: "East Asian",
        aliases: "green onion pancake,cong you bing",
        micros: &[
            ("sodium", 418.0), ("potassium", 118.0), ("vitk", 32.0), ("vite", 1.85),
            ("thiamin", 0.28), ("niacin", 2.35), ("folate", 52.0), ("iron", 1.85),
            ("selenium", 21.0)
        ]
    ),
    staple!(
        "Sesame Oil / Chili Crisp (Chinese Aromatic Oil)",
        cal: 748, p: 3.6, c: 9.2, f: 77.5,
        fib: 3.4, sug: 1.8, add_sug: 0.5, sat: 11.4,
        unit: "ml", qty: 15.0, lbl: "1 tbsp (15 ml)",
        kind: "Fats/Oils", store: "CFCD (Chinese)",
        cuisine: "Chinese", region: "East Asian",
        aliases: "toasted sesame oil,sesame oil,chili crisp,lao gan ma",
        micros: &[
            ("vite", 14.2), ("vitk", 13.6), ("vita", 68.0), ("sodium", 820.0),
            ("potassium", 215.0), ("iron", 2.1), ("calcium", 42.0), ("magnesium", 38.0)
        ]
    ),
    staple!(
        "Salmon Nigiri Sushi",
        cal: 162, p: 9.4, c: 23.8, f: 3.1,
        fib: 0.4, sug: 3.6, add_sug: 3.2, sat: 0.6,
        unit: "g", qty: 120.0, lbl: "4 pieces (120 g)",
        kind: "Mixed Dish", store: "MEXT (Japanese)",
        cuisine: "Japanese", region: "East Asian",
        aliases: "sushi,nigiri,salmon sushi,tuna nigiri",
        micros: &[
            ("vitd", 5.8), ("vitb12", 1.95), ("selenium", 21.4), ("niacin", 3.65),
            ("vitb6", 0.34), ("potassium", 192.0), ("sodium", 315.0), ("phosphorus", 118.0),
            ("iodine", 16.0)
        ]
    ),
    staple!(
        "California Sushi Roll (Maki)",
        cal: 148, p: 4.9, c: 24.4, f: 3.4,
        fib: 1.5, sug: 3.8, add_sug: 2.9, sat: 0.6,
        unit: "g", qty: 180.0, lbl: "6 pieces (180 g)",
        kind: "Mixed Dish", store: "MEXT (Japanese)",
        cuisine: "Japanese", region: "East Asian",
        aliases: "sushi roll,maki,california roll,spicy tuna roll",
        micros: &[
            ("sodium", 398.0), ("potassium", 158.0), ("iodine", 28.0), ("selenium", 11.6),
            ("folate", 22.0), ("vitk", 11.4), ("vite", 0.72), ("magnesium", 19.0),
            ("vitb12", 0.42)
        ]
    ),
    staple!(
        "Tonkotsu Ramen (Pork & Egg Noodle Soup)",
        cal: 118, p: 6.2, c: 13.4, f: 4.4,
        fib: 0.9, sug: 1.1, add_sug: 0.2, sat: 1.6,
        unit: "g", qty: 450.0, lbl: "1 bowl (450 g)",
        kind: "Mixed Dish", store: "MEXT (Japanese)",
        cuisine: "Japanese", region: "East Asian",
        aliases: "ramen,shoyu ramen,miso ramen",
        micros: &[
            ("sodium", 485.0), ("potassium", 118.0), ("phosphorus", 76.0), ("thiamin", 0.16),
            ("niacin", 1.65), ("selenium", 12.4), ("iron", 0.88), ("vitb12", 0.31),
            ("vitd", 0.28)
        ]
    ),
    staple!(
        "Udon Noodle Soup (Kake Udon)",
        cal: 74, p: 2.6, c: 14.8, f: 0.4,
        fib: 0.7, sug: 1.0, add_sug: 0.5, sat: 0.1,
        unit: "g", qty: 380.0, lbl: "1 bowl (380 g)",
        kind: "Mixed Dish", store: "MEXT (Japanese)",
        cuisine: "Japanese", region: "East Asian",
        aliases: "udon,yaki udon,kitsune udon",
        micros: &[
            ("sodium", 435.0), ("potassium", 64.0), ("selenium", 11.2), ("iodine", 24.0),
            ("niacin", 0.82), ("thiamin", 0.06), ("phosphorus", 34.0), ("iron", 0.36),
            ("vitb12", 0.15)
        ]
    ),
    staple!(
        "Miso Soup (Japanese Tofu & Wakame Broth)",
        cal: 26, p: 1.9, c: 2.6, f: 0.9,
        fib: 0.5, sug: 0.8, add_sug: 0.0, sat: 0.2,
        unit: "ml", qty: 240.0, lbl: "1 bowl (240 ml)",
        kind: "Mixed Dish", store: "MEXT (Japanese)",
        cuisine: "Japanese", region: "East Asian",
        aliases: "misoshiru,japanese soup",
        micros: &[
            ("sodium", 392.0), ("potassium", 88.0), ("iodine", 36.0), ("vitk", 14.5),
            ("calcium", 26.0), ("magnesium", 16.0), ("iron", 0.48), ("manganese", 0.14),
            ("vitb12", 0.15)
        ]
    ),
    staple!(
        "Chicken Teriyaki (Glazed Grilled Chicken)",
        cal: 184, p: 21.8, c: 9.2, f: 6.4,
        fib: 0.2, sug: 7.4, add_sug: 6.8, sat: 1.6,
        unit: "g", qty: 160.0, lbl: "1 piece (160 g)",
        kind: "Mixed Dish", store: "MEXT (Japanese)",
        cuisine: "Japanese", region: "East Asian",
        aliases: "teriyaki chicken,teriyaki,salmon teriyaki",
        micros: &[
            ("sodium", 645.0), ("potassium", 248.0), ("phosphorus", 186.0), ("niacin", 7.4),
            ("vitb6", 0.44), ("selenium", 20.5), ("zinc", 1.46), ("iron", 0.92),
            ("vitb12", 0.32)
        ]
    ),
    staple!(
        "Tonkatsu (Japanese Crispy Pork Cutlet)",
        cal: 298, p: 18.4, c: 16.8, f: 17.5,
        fib: 0.9, sug: 1.4, add_sug: 0.4, sat: 4.8,
        unit: "g", qty: 150.0, lbl: "1 piece (150 g)",
        kind: "Mixed Dish", store: "MEXT (Japanese)",
        cuisine: "Japanese", region: "East Asian",
        aliases: "katsu,chicken katsu,pork katsu,katsudon",
        micros: &[
            ("thiamin", 0.62), ("niacin", 4.45), ("vitb6", 0.36), ("selenium", 26.4),
            ("phosphorus", 164.0), ("zinc", 1.72), ("vite", 2.35), ("folate", 28.0),
            ("sodium", 368.0), ("vitb12", 0.48)
        ]
    ),
    staple!(
        "Onigiri (Japanese Salmon Rice Ball)",
        cal: 168, p: 5.4, c: 33.2, f: 1.3,
        fib: 0.7, sug: 0.4, add_sug: 0.0, sat: 0.3,
        unit: "g", qty: 110.0, lbl: "1 onigiri (110 g)",
        kind: "Mixed Dish", store: "MEXT (Japanese)",
        cuisine: "Japanese", region: "East Asian",
        aliases: "omusubi,rice ball",
        micros: &[
            ("sodium", 342.0), ("potassium", 98.0), ("iodine", 26.0), ("selenium", 11.4),
            ("niacin", 1.72), ("manganese", 0.44), ("vitd", 2.1), ("vitb12", 0.68),
            ("phosphorus", 68.0)
        ]
    ),
    staple!(
        "Gyoza (Pan-Fried Japanese Dumplings)",
        cal: 212, p: 8.6, c: 25.4, f: 8.4,
        fib: 1.6, sug: 1.8, add_sug: 0.4, sat: 2.3,
        unit: "g", qty: 125.0, lbl: "5 dumplings (125 g)",
        kind: "Mixed Dish", store: "MEXT (Japanese)",
        cuisine: "Japanese", region: "East Asian",
        aliases: "gyōza,gyozas,japanese dumplings",
        micros: &[
            ("sodium", 448.0), ("potassium", 166.0), ("thiamin", 0.33), ("niacin", 2.15),
            ("selenium", 16.2), ("iron", 1.18), ("vitk", 18.0), ("phosphorus", 88.0),
            ("vitb12", 0.29)
        ]
    ),
    staple!(
        "Shrimp & Vegetable Tempura",
        cal: 248, p: 8.9, c: 23.6, f: 13.1,
        fib: 1.4, sug: 1.8, add_sug: 0.0, sat: 1.9,
        unit: "g", qty: 120.0, lbl: "4 pieces (120 g)",
        kind: "Mixed Dish", store: "MEXT (Japanese)",
        cuisine: "Japanese", region: "East Asian",
        aliases: "tempura,ebi tempura,shrimp tempura",
        micros: &[
            ("vite", 2.85), ("selenium", 22.8), ("iodine", 17.5), ("sodium", 286.0),
            ("potassium", 174.0), ("phosphorus", 122.0), ("vita", 62.0), ("vitb12", 0.56),
            ("vitd", 0.22)
        ]
    ),
    staple!(
        "Gyudon (Japanese Simmered Beef Rice Bowl)",
        cal: 158, p: 6.9, c: 22.4, f: 4.5,
        fib: 0.8, sug: 2.4, add_sug: 1.6, sat: 1.7,
        unit: "g", qty: 350.0, lbl: "1 bowl (350 g)",
        kind: "Mixed Dish", store: "MEXT (Japanese)",
        cuisine: "Japanese", region: "East Asian",
        aliases: "beef bowl,donburi,oyakodon",
        micros: &[
            ("sodium", 394.0), ("potassium", 132.0), ("zinc", 1.78), ("iron", 0.96),
            ("niacin", 1.92), ("selenium", 11.4), ("phosphorus", 78.0), ("vitb12", 0.64)
        ]
    ),
    staple!(
        "Natto (Fermented Soybeans)",
        cal: 196, p: 16.5, c: 12.1, f: 10.0,
        fib: 6.7, sug: 1.9, add_sug: 0.0, sat: 1.5,
        unit: "g", qty: 45.0, lbl: "1 piece (45 g)",
        kind: "Legume", store: "MEXT (Japanese)",
        cuisine: "Japanese", region: "East Asian",
        aliases: "nattō,fermented soy",
        micros: &[
            ("vitk", 600.0), ("iron", 3.3), ("calcium", 90.0), ("magnesium", 100.0),
            ("potassium", 660.0), ("phosphorus", 190.0), ("folate", 120.0), ("manganese", 1.5),
            ("copper", 0.61), ("riboflavin", 0.56)
        ]
    ),
    staple!(
        "Okonomiyaki (Savory Japanese Cabbage Pancake)",
        cal: 176, p: 7.4, c: 19.6, f: 7.6,
        fib: 1.9, sug: 3.4, add_sug: 1.8, sat: 2.1,
        unit: "g", qty: 180.0, lbl: "1 pancake (180 g)",
        kind: "Mixed Dish", store: "MEXT (Japanese)",
        cuisine: "Japanese", region: "East Asian",
        aliases: "takoyaki,japanese pancake",
        micros: &[
            ("sodium", 442.0), ("potassium", 194.0), ("vitc", 16.5), ("vitk", 34.0),
            ("thiamin", 0.21), ("folate", 34.0), ("selenium", 13.8), ("vitb12", 0.36),
            ("vitd", 0.45)
        ]
    ),
    staple!(
        "Matcha Latte (With Milk, Lightly Sweetened)",
        cal: 68, p: 3.0, c: 8.6, f: 2.4,
        fib: 0.4, sug: 8.0, add_sug: 3.8, sat: 1.5,
        unit: "ml", qty: 240.0, lbl: "1 mug (240 ml)",
        kind: "Beverage", store: "MEXT (Japanese)",
        cuisine: "Japanese", region: "East Asian",
        aliases: "matcha,green tea latte",
        micros: &[
            ("calcium", 104.0), ("potassium", 148.0), ("phosphorus", 82.0), ("riboflavin", 0.16),
            ("vita", 48.0), ("vitk", 24.0), ("vitb12", 0.38), ("vitd", 0.95),
            ("manganese", 0.28)
        ]
    ),
    staple!(
        "Bulgogi (Korean Marinated Grilled Beef)",
        cal: 208, p: 21.4, c: 8.6, f: 9.8,
        fib: 0.5, sug: 6.4, add_sug: 4.5, sat: 3.4,
        unit: "g", qty: 150.0, lbl: "1 piece (150 g)",
        kind: "Mixed Dish", store: "K-FCT (Korean)",
        cuisine: "Korean", region: "East Asian",
        aliases: "beef bulgogi,galbi,kalbi,korean bbq",
        micros: &[
            ("zinc", 4.15), ("vitb12", 1.75), ("iron", 2.25), ("niacin", 4.6),
            ("vitb6", 0.42), ("selenium", 21.2), ("phosphorus", 178.0), ("potassium", 296.0),
            ("sodium", 595.0)
        ]
    ),
    staple!(
        "Samgyeopsal (Korean Grilled Pork Belly)",
        cal: 368, p: 17.8, c: 0.5, f: 32.8,
        fib: 0.0, sug: 0.1, add_sug: 0.0, sat: 11.8,
        unit: "g", qty: 150.0, lbl: "1 piece (150 g)",
        kind: "Mixed Dish", store: "K-FCT (Korean)",
        cuisine: "Korean", region: "East Asian",
        aliases: "korean pork belly,pork belly bbq",
        micros: &[
            ("thiamin", 0.58), ("niacin", 4.8), ("vitb6", 0.32), ("selenium", 27.5),
            ("zinc", 2.15), ("phosphorus", 162.0), ("potassium", 248.0), ("sodium", 145.0),
            ("vitb12", 0.64)
        ]
    ),
    staple!(
        "Japchae (Korean Sweet Potato Glass Noodles)",
        cal: 146, p: 4.2, c: 23.6, f: 4.0,
        fib: 1.8, sug: 5.2, add_sug: 2.8, sat: 0.7,
        unit: "g", qty: 200.0, lbl: "1 bowl (200 g)",
        kind: "Mixed Dish", store: "K-FCT (Korean)",
        cuisine: "Korean", region: "East Asian",
        aliases: "chapchae,glass noodles",
        micros: &[
            ("vita", 118.0), ("vitk", 46.0), ("sodium", 465.0), ("potassium", 162.0),
            ("iron", 1.16), ("calcium", 34.0), ("folate", 24.0), ("zinc", 0.84),
            ("vitb12", 0.24)
        ]
    ),
    staple!(
        "Tteokbokki (Korean Spicy Rice Cakes)",
        cal: 158, p: 4.1, c: 32.4, f: 1.5,
        fib: 1.4, sug: 7.2, add_sug: 5.4, sat: 0.3,
        unit: "g", qty: 200.0, lbl: "1 bowl (200 g)",
        kind: "Mixed Dish", store: "K-FCT (Korean)",
        cuisine: "Korean", region: "East Asian",
        aliases: "topokki,ddukbokki",
        micros: &[
            ("sodium", 590.0), ("potassium", 124.0), ("vita", 44.0), ("vitc", 8.5),
            ("calcium", 24.0), ("iron", 0.74), ("phosphorus", 56.0), ("manganese", 0.36),
            ("vitb12", 0.25)
        ]
    ),
    staple!(
        "Kimchi Jjigae (Korean Kimchi & Pork Stew)",
        cal: 86, p: 6.4, c: 4.2, f: 4.9,
        fib: 1.4, sug: 1.5, add_sug: 0.2, sat: 1.5,
        unit: "g", qty: 300.0, lbl: "1 bowl (300 g)",
        kind: "Mixed Dish", store: "K-FCT (Korean)",
        cuisine: "Korean", region: "East Asian",
        aliases: "kimchi stew,doenjang jjigae",
        micros: &[
            ("sodium", 548.0), ("potassium", 184.0), ("vitc", 11.2), ("vitk", 26.0),
            ("calcium", 48.0), ("thiamin", 0.24), ("iron", 0.92), ("zinc", 0.86),
            ("vitb12", 0.28)
        ]
    ),
    staple!(
        "Sundubu Jjigae (Korean Spicy Soft Tofu Stew)",
        cal: 74, p: 5.8, c: 3.4, f: 4.1,
        fib: 0.7, sug: 1.0, add_sug: 0.0, sat: 0.9,
        unit: "g", qty: 300.0, lbl: "1 bowl (300 g)",
        kind: "Mixed Dish", store: "K-FCT (Korean)",
        cuisine: "Korean", region: "East Asian",
        aliases: "soondubu,sundubu,soft tofu stew",
        micros: &[
            ("sodium", 522.0), ("calcium", 62.0), ("iron", 1.38), ("selenium", 14.5),
            ("phosphorus", 82.0), ("potassium", 142.0), ("vitb12", 1.15), ("vitd", 0.38),
            ("riboflavin", 0.11)
        ]
    ),
    staple!(
        "Kimbap / Gimbap (Korean Seaweed Rice Roll)",
        cal: 156, p: 5.8, c: 25.6, f: 3.4,
        fib: 1.6, sug: 2.2, add_sug: 0.6, sat: 0.7,
        unit: "g", qty: 220.0, lbl: "1 roll (220 g)",
        kind: "Mixed Dish", store: "K-FCT (Korean)",
        cuisine: "Korean", region: "East Asian",
        aliases: "gimbap,korean sushi roll",
        micros: &[
            ("vita", 112.0), ("vitk", 44.0), ("iodine", 32.0), ("sodium", 392.0),
            ("potassium", 144.0), ("iron", 1.08), ("folate", 26.0), ("vitb12", 0.38),
            ("vitd", 0.32)
        ]
    ),
    staple!(
        "Korean Fried Chicken (Yangnyeom / Soy Garlic)",
        cal: 274, p: 17.6, c: 18.4, f: 14.5,
        fib: 0.7, sug: 8.6, add_sug: 7.2, sat: 2.8,
        unit: "g", qty: 180.0, lbl: "4 pieces (180 g)",
        kind: "Mixed Dish", store: "K-FCT (Korean)",
        cuisine: "Korean", region: "East Asian",
        aliases: "yangnyeom chicken,kfc korean",
        micros: &[
            ("sodium", 618.0), ("potassium", 224.0), ("niacin", 5.9), ("vitb6", 0.34),
            ("selenium", 18.6), ("phosphorus", 148.0), ("vite", 2.4), ("zinc", 1.38),
            ("vitb12", 0.26)
        ]
    ),
    staple!(
        "Gochujang (Korean Fermented Chili Paste)",
        cal: 218, p: 4.9, c: 46.8, f: 1.6,
        fib: 4.8, sug: 23.4, add_sug: 16.0, sat: 0.3,
        unit: "g", qty: 18.0, lbl: "1 tbsp (18 g)",
        kind: "Condiment", store: "K-FCT (Korean)",
        cuisine: "Korean", region: "East Asian",
        aliases: "korean chili paste,ssamjang",
        micros: &[
            ("sodium", 2420.0), ("potassium", 465.0), ("vita", 148.0), ("vitc", 14.2),
            ("iron", 2.4), ("calcium", 48.0), ("magnesium", 52.0), ("niacin", 2.2)
        ]
    ),
    staple!(
        "Pajeon / Kimchijeon (Korean Savory Pancake)",
        cal: 198, p: 6.6, c: 23.8, f: 8.6,
        fib: 1.8, sug: 1.9, add_sug: 0.2, sat: 1.6,
        unit: "g", qty: 140.0, lbl: "1 pancake (140 g)",
        kind: "Mixed Dish", store: "K-FCT (Korean)",
        cuisine: "Korean", region: "East Asian",
        aliases: "kimchijeon,kimchi pancake,haemul pajeon",
        micros: &[
            ("sodium", 476.0), ("potassium", 162.0), ("vitk", 42.0), ("vitc", 12.4),
            ("selenium", 18.8), ("thiamin", 0.19), ("folate", 36.0), ("vitb12", 0.48),
            ("vitd", 0.32)
        ]
    ),
    staple!(
        "Taiwanese Beef Noodle Soup (Niu Rou Mian)",
        cal: 112, p: 7.8, c: 12.6, f: 3.4,
        fib: 1.1, sug: 1.4, add_sug: 0.3, sat: 1.2,
        unit: "g", qty: 420.0, lbl: "1 bowl (420 g)",
        kind: "Mixed Dish", store: "USDA (Taiwanese)",
        cuisine: "Taiwanese", region: "East Asian",
        aliases: "niu rou mian,beef noodle soup",
        micros: &[
            ("sodium", 498.0), ("potassium", 164.0), ("zinc", 1.95), ("iron", 1.14),
            ("vitk", 24.0), ("niacin", 1.95), ("selenium", 12.8), ("phosphorus", 84.0),
            ("vitb12", 0.72)
        ]
    ),
    staple!(
        "Lu Rou Fan (Taiwanese Braised Pork Rice)",
        cal: 194, p: 8.2, c: 24.2, f: 7.2,
        fib: 0.6, sug: 2.2, add_sug: 1.6, sat: 2.6,
        unit: "g", qty: 280.0, lbl: "1 bowl (280 g)",
        kind: "Mixed Dish", store: "USDA (Taiwanese)",
        cuisine: "Taiwanese", region: "East Asian",
        aliases: "braised pork rice,minced pork rice",
        micros: &[
            ("sodium", 462.0), ("potassium", 136.0), ("thiamin", 0.28), ("niacin", 2.34),
            ("selenium", 13.6), ("zinc", 1.18), ("phosphorus", 86.0), ("manganese", 0.36),
            ("vitb12", 0.32)
        ]
    ),
    staple!(
        "Bubble Tea / Boba Milk Tea (With Tapioca Pearls)",
        cal: 86, p: 1.2, c: 15.8, f: 2.1,
        fib: 0.2, sug: 10.6, add_sug: 8.8, sat: 1.3,
        unit: "ml", qty: 450.0, lbl: "1 glass (450 ml)",
        kind: "Beverage", store: "USDA (Taiwanese)",
        cuisine: "Taiwanese", region: "East Asian",
        aliases: "boba,bubble tea,boba tea,pearl milk tea,brown sugar boba",
        micros: &[
            ("calcium", 42.0), ("potassium", 68.0), ("phosphorus", 36.0), ("sodium", 34.0),
            ("riboflavin", 0.06), ("manganese", 0.14), ("vitb12", 0.14)
        ]
    ),
    staple!(
        "Gua Bao (Taiwanese Braised Pork Belly Bun)",
        cal: 268, p: 9.8, c: 32.4, f: 11.2,
        fib: 1.6, sug: 5.4, add_sug: 3.6, sat: 3.9,
        unit: "g", qty: 130.0, lbl: "1 bao (130 g)",
        kind: "Mixed Dish", store: "USDA (Taiwanese)",
        cuisine: "Taiwanese", region: "East Asian",
        aliases: "pork belly bao,dan bing",
        micros: &[
            ("sodium", 458.0), ("potassium", 174.0), ("thiamin", 0.35), ("niacin", 3.1),
            ("folate", 42.0), ("magnesium", 26.0), ("iron", 1.38), ("zinc", 1.24),
            ("vitb12", 0.31)
        ]
    ),

    // =========================================================================
    // F13 (PART B): SOUTHEAST ASIAN (32 items — Thai 8, Vietnamese 6, Indonesian 6,
    // Malaysian 3, Singaporean 3, Filipino 6)
    // =========================================================================
    staple!(
        "Pad Thai (Thai Stir-Fried Rice Noodles)",
        cal: 176, p: 7.8, c: 23.4, f: 5.8,
        fib: 1.6, sug: 5.2, add_sug: 3.6, sat: 1.1,
        unit: "g", qty: 300.0, lbl: "1 plate (300 g)",
        kind: "Mixed Dish", store: "ASEAN (Thai)",
        cuisine: "Thai", region: "Southeast Asian",
        aliases: "phad thai,padthai,thai noodles",
        micros: &[
            ("sodium", 542.0), ("potassium", 178.0), ("calcium", 48.0), ("iron", 1.22),
            ("magnesium", 28.0), ("niacin", 2.15), ("vite", 1.42), ("selenium", 12.6),
            ("vitb12", 0.54)
        ]
    ),
    staple!(
        "Thai Green Curry with Chicken (Kaeng Khiao Wan)",
        cal: 144, p: 9.4, c: 6.2, f: 9.4,
        fib: 1.6, sug: 2.8, add_sug: 1.2, sat: 6.8,
        unit: "g", qty: 240.0, lbl: "1 bowl (240 g)",
        kind: "Mixed Dish", store: "ASEAN (Thai)",
        cuisine: "Thai", region: "Southeast Asian",
        aliases: "green curry,red curry,panang curry,massaman curry",
        micros: &[
            ("sodium", 492.0), ("potassium", 246.0), ("magnesium", 28.0), ("phosphorus", 118.0),
            ("niacin", 3.45), ("vitc", 12.4), ("vitk", 22.0), ("manganese", 0.38),
            ("vitb12", 0.24)
        ]
    ),
    staple!(
        "Tom Yum Goong (Thai Hot & Sour Shrimp Soup)",
        cal: 46, p: 5.6, c: 3.4, f: 1.1,
        fib: 0.7, sug: 1.2, add_sug: 0.3, sat: 0.3,
        unit: "g", qty: 250.0, lbl: "1 bowl (250 g)",
        kind: "Mixed Dish", store: "ASEAN (Thai)",
        cuisine: "Thai", region: "Southeast Asian",
        aliases: "tom yum,tom kha gai,thai soup",
        micros: &[
            ("sodium", 528.0), ("potassium", 142.0), ("selenium", 14.8), ("iodine", 15.0),
            ("vitc", 11.8), ("phosphorus", 74.0), ("niacin", 1.24), ("iron", 0.62),
            ("vitb12", 0.58)
        ]
    ),
    staple!(
        "Pad Kra Pao (Thai Holy Basil Pork & Rice)",
        cal: 184, p: 10.4, c: 21.8, f: 6.2,
        fib: 1.1, sug: 2.4, add_sug: 1.4, sat: 1.9,
        unit: "g", qty: 320.0, lbl: "1 plate (320 g)",
        kind: "Mixed Dish", store: "ASEAN (Thai)",
        cuisine: "Thai", region: "Southeast Asian",
        aliases: "pad krapow,grapow,thai basil chicken",
        micros: &[
            ("sodium", 564.0), ("potassium", 198.0), ("thiamin", 0.34), ("niacin", 2.95),
            ("vitk", 32.0), ("vitc", 10.6), ("selenium", 15.4), ("zinc", 1.32),
            ("vitb12", 0.36)
        ]
    ),
    staple!(
        "Som Tum (Thai Green Papaya Salad)",
        cal: 64, p: 2.6, c: 9.8, f: 1.8,
        fib: 2.2, sug: 5.6, add_sug: 3.2, sat: 0.3,
        unit: "g", qty: 160.0, lbl: "1 plate (160 g)",
        kind: "Mixed Dish", store: "ASEAN (Thai)",
        cuisine: "Thai", region: "Southeast Asian",
        aliases: "papaya salad,som tam",
        micros: &[
            ("vitc", 38.0), ("vita", 64.0), ("folate", 32.0), ("potassium", 224.0),
            ("sodium", 518.0), ("calcium", 42.0), ("magnesium", 24.0), ("iron", 0.64),
            ("vitb12", 0.32)
        ]
    ),
    staple!(
        "Pad See Ew (Thai Wide Rice Noodles)",
        cal: 172, p: 7.6, c: 23.8, f: 5.2,
        fib: 1.7, sug: 3.4, add_sug: 2.0, sat: 1.0,
        unit: "g", qty: 280.0, lbl: "1 plate (280 g)",
        kind: "Mixed Dish", store: "ASEAN (Thai)",
        cuisine: "Thai", region: "Southeast Asian",
        aliases: "drunken noodles,pad kee mao",
        micros: &[
            ("vitk", 68.0), ("vitc", 18.4), ("vita", 72.0), ("sodium", 562.0),
            ("potassium", 174.0), ("calcium", 58.0), ("iron", 1.18), ("niacin", 2.18),
            ("vitb12", 0.34)
        ]
    ),
    staple!(
        "Mango Sticky Rice (Thai Khao Niao Mamuang)",
        cal: 168, p: 2.1, c: 31.6, f: 3.9,
        fib: 1.5, sug: 14.8, add_sug: 8.2, sat: 3.3,
        unit: "g", qty: 200.0, lbl: "1 bowl (200 g)",
        kind: "Sweet", store: "ASEAN (Thai)",
        cuisine: "Thai", region: "Southeast Asian",
        aliases: "khao niao,thai sticky rice",
        micros: &[
            ("vitc", 16.4), ("vita", 42.0), ("folate", 24.0), ("potassium", 148.0),
            ("magnesium", 18.0), ("manganese", 0.32), ("sodium", 118.0), ("iron", 0.42)
        ]
    ),
    staple!(
        "Thai Iced Tea (Cha Yen, With Condensed Milk)",
        cal: 94, p: 1.6, c: 16.4, f: 2.4,
        fib: 0.0, sug: 15.8, add_sug: 13.4, sat: 1.5,
        unit: "ml", qty: 350.0, lbl: "1 glass (350 ml)",
        kind: "Beverage", store: "ASEAN (Thai)",
        cuisine: "Thai", region: "Southeast Asian",
        aliases: "cha yen,thai milk tea",
        micros: &[
            ("calcium", 58.0), ("potassium", 92.0), ("phosphorus", 52.0), ("riboflavin", 0.09),
            ("sodium", 38.0), ("manganese", 0.18), ("vitb12", 0.12)
        ]
    ),
    staple!(
        "Pho Bo (Vietnamese Beef Noodle Soup)",
        cal: 78, p: 6.4, c: 9.6, f: 1.6,
        fib: 0.6, sug: 0.9, add_sug: 0.3, sat: 0.6,
        unit: "g", qty: 480.0, lbl: "1 bowl (480 g)",
        kind: "Mixed Dish", store: "ASEAN (Vietnamese)",
        cuisine: "Vietnamese", region: "Southeast Asian",
        aliases: "pho,phở,phở bò,pho ga",
        micros: &[
            ("sodium", 448.0), ("potassium", 128.0), ("zinc", 1.42), ("iron", 0.88),
            ("niacin", 1.54), ("selenium", 9.4), ("phosphorus", 68.0), ("vitk", 14.0),
            ("vitb12", 0.62)
        ]
    ),
    staple!(
        "Banh Mi (Vietnamese Baguette Sandwich)",
        cal: 234, p: 10.6, c: 29.8, f: 8.1,
        fib: 2.1, sug: 4.2, add_sug: 2.2, sat: 2.3,
        unit: "g", qty: 220.0, lbl: "1 piece (220 g)",
        kind: "Mixed Dish", store: "ASEAN (Vietnamese)",
        cuisine: "Vietnamese", region: "Southeast Asian",
        aliases: "bánh mì,vietnamese sandwich",
        micros: &[
            ("sodium", 538.0), ("potassium", 178.0), ("vita", 168.0), ("vitc", 11.4),
            ("thiamin", 0.36), ("niacin", 3.15), ("iron", 2.05), ("folate", 56.0),
            ("vitb12", 0.74)
        ]
    ),
    staple!(
        "Goi Cuon (Vietnamese Fresh Shrimp Summer Rolls)",
        cal: 112, p: 6.8, c: 18.4, f: 1.3,
        fib: 1.4, sug: 2.2, add_sug: 0.6, sat: 0.3,
        unit: "g", qty: 130.0, lbl: "2 rolls (130 g)",
        kind: "Mixed Dish", store: "ASEAN (Vietnamese)",
        cuisine: "Vietnamese", region: "Southeast Asian",
        aliases: "gỏi cuốn,summer roll,summer rolls",
        micros: &[
            ("vitk", 48.0), ("vita", 64.0), ("vitc", 8.6), ("selenium", 13.4),
            ("iodine", 14.0), ("sodium", 296.0), ("potassium", 142.0), ("phosphorus", 86.0),
            ("vitb12", 0.52)
        ]
    ),
    staple!(
        "Bun Cha (Vietnamese Grilled Pork Vermicelli Bowl)",
        cal: 142, p: 8.6, c: 18.2, f: 3.8,
        fib: 1.6, sug: 4.6, add_sug: 3.2, sat: 1.2,
        unit: "g", qty: 350.0, lbl: "1 bowl (350 g)",
        kind: "Mixed Dish", store: "ASEAN (Vietnamese)",
        cuisine: "Vietnamese", region: "Southeast Asian",
        aliases: "bún chả,bun thit nuong,vermicelli bowl",
        micros: &[
            ("sodium", 476.0), ("potassium", 174.0), ("vitk", 36.0), ("vita", 84.0),
            ("thiamin", 0.28), ("niacin", 2.38), ("zinc", 1.12), ("selenium", 12.6),
            ("vitb12", 0.34)
        ]
    ),
    staple!(
        "Com Tam (Vietnamese Broken Rice & Grilled Pork)",
        cal: 178, p: 10.2, c: 23.6, f: 4.6,
        fib: 1.0, sug: 3.2, add_sug: 2.0, sat: 1.4,
        unit: "g", qty: 350.0, lbl: "1 plate (350 g)",
        kind: "Mixed Dish", store: "ASEAN (Vietnamese)",
        cuisine: "Vietnamese", region: "Southeast Asian",
        aliases: "cơm tấm,broken rice",
        micros: &[
            ("sodium", 464.0), ("potassium", 188.0), ("thiamin", 0.34), ("niacin", 3.12),
            ("vitb6", 0.28), ("selenium", 16.4), ("phosphorus", 112.0), ("zinc", 1.26),
            ("vitb12", 0.38)
        ]
    ),
    staple!(
        "Ca Phe Sua Da (Vietnamese Iced Coffee)",
        cal: 82, p: 1.9, c: 13.6, f: 2.2,
        fib: 0.0, sug: 13.2, add_sug: 10.8, sat: 1.4,
        unit: "ml", qty: 240.0, lbl: "1 glass (240 ml)",
        kind: "Beverage", store: "ASEAN (Vietnamese)",
        cuisine: "Vietnamese", region: "Southeast Asian",
        aliases: "cà phê sữa đá,vietnamese coffee,vietnamese iced coffee",
        micros: &[
            ("calcium", 68.0), ("potassium", 116.0), ("phosphorus", 62.0), ("riboflavin", 0.11),
            ("magnesium", 12.0), ("niacin", 0.42), ("sodium", 32.0), ("vitb12", 0.11)
        ]
    ),
    staple!(
        "Nasi Goreng (Indonesian Spiced Fried Rice)",
        cal: 176, p: 6.4, c: 24.8, f: 5.6,
        fib: 1.5, sug: 3.2, add_sug: 1.8, sat: 1.3,
        unit: "g", qty: 260.0, lbl: "1 plate (260 g)",
        kind: "Mixed Dish", store: "ASEAN (Indonesian)",
        cuisine: "Indonesian", region: "Southeast Asian",
        aliases: "mie goreng,indonesian fried rice",
        micros: &[
            ("sodium", 518.0), ("potassium", 156.0), ("iron", 1.24), ("selenium", 12.8),
            ("phosphorus", 88.0), ("niacin", 1.68), ("manganese", 0.42), ("vitb12", 0.44),
            ("vitd", 0.34)
        ]
    ),
    staple!(
        "Beef Rendang (Indonesian Slow-Braised Coconut Beef)",
        cal: 236, p: 19.4, c: 4.8, f: 15.4,
        fib: 1.4, sug: 1.6, add_sug: 0.4, sat: 9.8,
        unit: "g", qty: 160.0, lbl: "1 bowl (160 g)",
        kind: "Mixed Dish", store: "ASEAN (Indonesian)",
        cuisine: "Indonesian", region: "Southeast Asian",
        aliases: "rendang,padang rendang",
        micros: &[
            ("zinc", 4.45), ("vitb12", 1.85), ("iron", 2.65), ("selenium", 21.4),
            ("niacin", 3.95), ("potassium", 312.0), ("magnesium", 36.0), ("manganese", 0.48),
            ("sodium", 428.0)
        ]
    ),
    staple!(
        "Chicken Satay with Peanut Sauce (Sate Ayam)",
        cal: 214, p: 18.6, c: 7.4, f: 12.2,
        fib: 1.5, sug: 4.2, add_sug: 2.8, sat: 2.4,
        unit: "g", qty: 150.0, lbl: "4 skewers (150 g)",
        kind: "Mixed Dish", store: "ASEAN (Indonesian)",
        cuisine: "Indonesian", region: "Southeast Asian",
        aliases: "satay,sate,sate ayam",
        micros: &[
            ("niacin", 7.8), ("magnesium", 48.0), ("phosphorus", 174.0), ("potassium", 276.0),
            ("sodium", 472.0), ("vite", 2.15), ("vitb6", 0.38), ("selenium", 18.4),
            ("vitb12", 0.24)
        ]
    ),
    staple!(
        "Gado-Gado (Indonesian Vegetable & Tofu Peanut Salad)",
        cal: 138, p: 6.4, c: 11.4, f: 7.8,
        fib: 3.1, sug: 3.6, add_sug: 1.6, sat: 1.4,
        unit: "g", qty: 240.0, lbl: "1 plate (240 g)",
        kind: "Mixed Dish", store: "ASEAN (Indonesian)",
        cuisine: "Indonesian", region: "Southeast Asian",
        aliases: "gado gado,gadogado,peanut salad",
        micros: &[
            ("calcium", 74.0), ("magnesium", 46.0), ("potassium", 248.0), ("folate", 44.0),
            ("vitk", 42.0), ("vite", 1.85), ("iron", 1.42), ("sodium", 328.0),
            ("vitb12", 0.22)
        ]
    ),
    staple!(
        "Soto Ayam (Indonesian Turmeric Chicken Soup)",
        cal: 74, p: 6.2, c: 6.4, f: 2.6,
        fib: 0.8, sug: 0.9, add_sug: 0.0, sat: 0.7,
        unit: "g", qty: 320.0, lbl: "1 bowl (320 g)",
        kind: "Mixed Dish", store: "ASEAN (Indonesian)",
        cuisine: "Indonesian", region: "Southeast Asian",
        aliases: "bakso,indonesian chicken soup",
        micros: &[
            ("sodium", 398.0), ("potassium", 146.0), ("niacin", 2.25), ("selenium", 11.4),
            ("phosphorus", 78.0), ("iron", 0.72), ("vitb6", 0.16), ("vitb12", 0.26),
            ("vitd", 0.24)
        ]
    ),
    staple!(
        "Sambal Oelek (Indonesian Chili Paste)",
        cal: 54, p: 1.8, c: 9.4, f: 1.2,
        fib: 2.8, sug: 4.8, add_sug: 1.2, sat: 0.2,
        unit: "g", qty: 15.0, lbl: "1 tbsp (15 g)",
        kind: "Condiment", store: "ASEAN (Indonesian)",
        cuisine: "Indonesian", region: "Southeast Asian",
        aliases: "sambal,kecap manis",
        micros: &[
            ("sodium", 2180.0), ("vitc", 46.0), ("vita", 112.0), ("vitk", 11.4),
            ("potassium", 268.0), ("iron", 1.25), ("vitb6", 0.34), ("magnesium", 22.0)
        ]
    ),
    staple!(
        "Nasi Lemak (Malaysian Coconut Rice, Egg & Anchovies)",
        cal: 186, p: 6.8, c: 23.4, f: 7.4,
        fib: 1.6, sug: 2.4, add_sug: 1.0, sat: 4.1,
        unit: "g", qty: 320.0, lbl: "1 plate (320 g)",
        kind: "Mixed Dish", store: "ASEAN (Malaysian)",
        cuisine: "Malaysian", region: "Southeast Asian",
        aliases: "malaysian coconut rice,nasi kerabu",
        micros: &[
            ("calcium", 88.0), ("sodium", 384.0), ("potassium", 168.0), ("selenium", 18.6),
            ("niacin", 2.45), ("iron", 1.18), ("phosphorus", 124.0), ("vitb12", 0.88),
            ("vitd", 0.68)
        ]
    ),
    staple!(
        "Laksa (Spicy Coconut Curry Noodle Soup)",
        cal: 132, p: 6.4, c: 13.8, f: 5.8,
        fib: 1.2, sug: 2.1, add_sug: 0.8, sat: 3.8,
        unit: "g", qty: 420.0, lbl: "1 bowl (420 g)",
        kind: "Mixed Dish", store: "ASEAN (Malaysian)",
        cuisine: "Malaysian", region: "Southeast Asian",
        aliases: "curry laksa,asam laksa,katong laksa",
        micros: &[
            ("sodium", 476.0), ("potassium", 154.0), ("selenium", 15.2), ("calcium", 48.0),
            ("iron", 1.04), ("magnesium", 24.0), ("manganese", 0.34), ("vitb12", 0.52),
            ("vitd", 0.26)
        ]
    ),
    staple!(
        "Roti Canai (Malaysian Flaky Griddle Flatbread)",
        cal: 334, p: 7.4, c: 46.8, f: 12.8,
        fib: 1.8, sug: 4.4, add_sug: 3.2, sat: 6.4,
        unit: "g", qty: 85.0, lbl: "1 piece (85 g)",
        kind: "Mixed Dish", store: "ASEAN (Malaysian)",
        cuisine: "Malaysian", region: "Southeast Asian",
        aliases: "roti prata,murtabak",
        micros: &[
            ("sodium", 435.0), ("thiamin", 0.26), ("niacin", 2.42), ("folate", 58.0),
            ("iron", 1.92), ("selenium", 22.4), ("vita", 56.0), ("calcium", 34.0),
            ("vitb12", 0.12)
        ]
    ),
    staple!(
        "Hainanese Chicken Rice (Poached Chicken & Rice)",
        cal: 168, p: 11.4, c: 19.6, f: 4.8,
        fib: 0.7, sug: 0.8, add_sug: 0.2, sat: 1.3,
        unit: "g", qty: 340.0, lbl: "1 plate (340 g)",
        kind: "Mixed Dish", store: "ASEAN (Singaporean)",
        cuisine: "Singaporean", region: "Southeast Asian",
        aliases: "singapore chicken rice",
        micros: &[
            ("sodium", 392.0), ("potassium", 164.0), ("niacin", 4.15), ("vitb6", 0.24),
            ("selenium", 16.8), ("phosphorus", 112.0), ("zinc", 0.94), ("manganese", 0.32),
            ("vitb12", 0.22)
        ]
    ),
    staple!(
        "Char Kway Teow (Stir-Fried Flat Rice Noodles)",
        cal: 212, p: 8.6, c: 24.4, f: 8.9,
        fib: 1.2, sug: 3.4, add_sug: 2.2, sat: 2.6,
        unit: "g", qty: 300.0, lbl: "1 plate (300 g)",
        kind: "Mixed Dish", store: "ASEAN (Singaporean)",
        cuisine: "Singaporean", region: "Southeast Asian",
        aliases: "kway teow,hokkien mee",
        micros: &[
            ("sodium", 568.0), ("potassium", 158.0), ("selenium", 18.4), ("iron", 1.32),
            ("phosphorus", 96.0), ("thiamin", 0.16), ("niacin", 1.92), ("vitb12", 0.62),
            ("vitd", 0.28)
        ]
    ),
    staple!(
        "Kaya Toast (Singaporean Coconut Jam Toast)",
        cal: 312, p: 6.4, c: 42.6, f: 12.8,
        fib: 1.6, sug: 14.2, add_sug: 11.4, sat: 7.2,
        unit: "g", qty: 75.0, lbl: "2 slices (75 g)",
        kind: "Snack", store: "ASEAN (Singaporean)",
        cuisine: "Singaporean", region: "Southeast Asian",
        aliases: "kaya,singapore breakfast",
        micros: &[
            ("sodium", 362.0), ("vita", 94.0), ("calcium", 64.0), ("iron", 1.68),
            ("thiamin", 0.22), ("riboflavin", 0.19), ("folate", 54.0), ("selenium", 18.5),
            ("vitb12", 0.24), ("vitd", 0.4)
        ]
    ),
    staple!(
        "Chicken Adobo (Filipino Vinegar-Soy Braise)",
        cal: 188, p: 19.6, c: 3.2, f: 10.6,
        fib: 0.2, sug: 1.4, add_sug: 0.8, sat: 3.1,
        unit: "g", qty: 180.0, lbl: "1 bowl (180 g)",
        kind: "Mixed Dish", store: "ASEAN (Filipino)",
        cuisine: "Filipino", region: "Southeast Asian",
        aliases: "adobo,pork adobo",
        micros: &[
            ("sodium", 695.0), ("potassium", 242.0), ("niacin", 6.2), ("vitb6", 0.36),
            ("selenium", 21.4), ("phosphorus", 174.0), ("zinc", 1.78), ("iron", 1.12),
            ("vitb12", 0.34)
        ]
    ),
    staple!(
        "Sinigang (Filipino Tamarind Pork & Vegetable Soup)",
        cal: 76, p: 6.8, c: 4.8, f: 3.3,
        fib: 1.2, sug: 1.6, add_sug: 0.0, sat: 1.2,
        unit: "g", qty: 300.0, lbl: "1 bowl (300 g)",
        kind: "Mixed Dish", store: "ASEAN (Filipino)",
        cuisine: "Filipino", region: "Southeast Asian",
        aliases: "pork sinigang,shrimp sinigang",
        micros: &[
            ("sodium", 422.0), ("potassium", 218.0), ("vitc", 14.8), ("vita", 62.0),
            ("thiamin", 0.29), ("niacin", 1.85), ("folate", 26.0), ("iron", 0.82),
            ("vitb12", 0.28)
        ]
    ),
    staple!(
        "Pancit Canton / Bihon (Filipino Stir-Fried Noodles)",
        cal: 168, p: 7.4, c: 23.2, f: 5.1,
        fib: 1.8, sug: 2.2, add_sug: 0.5, sat: 1.2,
        unit: "g", qty: 220.0, lbl: "1 bowl (220 g)",
        kind: "Mixed Dish", store: "ASEAN (Filipino)",
        cuisine: "Filipino", region: "Southeast Asian",
        aliases: "pancit,pansit",
        micros: &[
            ("sodium", 514.0), ("potassium", 168.0), ("vita", 88.0), ("vitc", 12.6),
            ("thiamin", 0.22), ("niacin", 2.12), ("selenium", 13.4), ("iron", 1.18),
            ("vitb12", 0.36)
        ]
    ),
    staple!(
        "Lumpia Shanghai (Filipino Crispy Pork Spring Rolls)",
        cal: 286, p: 11.4, c: 22.8, f: 16.5,
        fib: 1.4, sug: 1.8, add_sug: 0.3, sat: 4.6,
        unit: "g", qty: 100.0, lbl: "4 rolls (100 g)",
        kind: "Snack", store: "ASEAN (Filipino)",
        cuisine: "Filipino", region: "Southeast Asian",
        aliases: "lumpia,lumpiang shanghai",
        micros: &[
            ("sodium", 482.0), ("potassium", 184.0), ("thiamin", 0.42), ("niacin", 2.95),
            ("vita", 74.0), ("vite", 2.65), ("selenium", 17.8), ("zinc", 1.36),
            ("vitb12", 0.39)
        ]
    ),
    staple!(
        "Pork Sisig (Filipino Sizzling Spiced Pork)",
        cal: 294, p: 18.8, c: 3.6, f: 22.8,
        fib: 0.5, sug: 1.1, add_sug: 0.2, sat: 8.2,
        unit: "g", qty: 150.0, lbl: "1 plate (150 g)",
        kind: "Mixed Dish", store: "ASEAN (Filipino)",
        cuisine: "Filipino", region: "Southeast Asian",
        aliases: "sisig,lechon,lechon kawali,kare kare",
        micros: &[
            ("sodium", 595.0), ("potassium", 254.0), ("thiamin", 0.52), ("niacin", 4.6),
            ("vitc", 11.2), ("iron", 2.35), ("zinc", 2.48), ("selenium", 24.6),
            ("vitb12", 1.45)
        ]
    ),
    staple!(
        "Tapsilog (Filipino Garlic Rice, Cured Beef & Egg)",
        cal: 184, p: 10.6, c: 21.2, f: 6.2,
        fib: 0.6, sug: 2.2, add_sug: 1.4, sat: 2.0,
        unit: "g", qty: 320.0, lbl: "1 plate (320 g)",
        kind: "Mixed Dish", store: "ASEAN (Filipino)",
        cuisine: "Filipino", region: "Southeast Asian",
        aliases: "longsilog,silog,sinangag",
        micros: &[
            ("sodium", 492.0), ("potassium", 176.0), ("zinc", 1.98), ("iron", 1.38),
            ("selenium", 17.4), ("niacin", 2.32), ("phosphorus", 118.0), ("vitb12", 0.92),
            ("vitd", 0.54)
        ]
    ),

    // =========================================================================
    // F14 (PART A): SOUTH ASIAN NEIGHBORS (16 items — Pakistani 5, Bangladeshi 4,
    // Sri Lankan 4, Nepali 3; region: "South Asian")
    // =========================================================================
    staple!(
        "Beef Nihari (Pakistani Slow-Cooked Shank Stew)",
        cal: 178, p: 15.6, c: 5.4, f: 10.4,
        fib: 0.8, sug: 1.1, add_sug: 0.0, sat: 4.1,
        unit: "g", qty: 220.0, lbl: "1 bowl (220 g)",
        kind: "Mixed Dish", store: "FAO (Pakistani)",
        cuisine: "Pakistani", region: "South Asian",
        aliases: "nihari,nalli nihari",
        micros: &[
            ("zinc", 4.65), ("vitb12", 2.05), ("iron", 2.38), ("niacin", 3.65),
            ("selenium", 18.8), ("calcium", 36.0), ("folate", 24.0), ("riboflavin", 0.28),
            ("sodium", 448.0), ("thiamin", 0.14)
        ]
    ),
    staple!(
        "Haleem (Slow-Cooked Wheat, Lentil & Meat Stew)",
        cal: 164, p: 10.2, c: 15.8, f: 6.8,
        fib: 3.4, sug: 1.4, add_sug: 0.0, sat: 2.8,
        unit: "g", qty: 240.0, lbl: "1 bowl (240 g)",
        kind: "Mixed Dish", store: "FAO (Pakistani)",
        cuisine: "Pakistani", region: "South Asian",
        aliases: "khichra,hyderabadi haleem,daleem",
        micros: &[
            ("iron", 2.45), ("zinc", 2.65), ("magnesium", 42.0), ("folate", 48.0),
            ("phosphorus", 136.0), ("potassium", 242.0), ("sodium", 412.0), ("manganese", 0.68),
            ("vitb12", 0.88)
        ]
    ),
    staple!(
        "Seekh Kebab / Chapli Kebab (Spiced Grilled Meat)",
        cal: 244, p: 20.8, c: 4.6, f: 15.8,
        fib: 0.9, sug: 1.2, add_sug: 0.0, sat: 6.2,
        unit: "g", qty: 120.0, lbl: "2 skewers (120 g)",
        kind: "Mixed Dish", store: "FAO (Pakistani)",
        cuisine: "Pakistani", region: "South Asian",
        aliases: "chapli kebab,shami kebab,seekh kabab",
        micros: &[
            ("zinc", 4.35), ("vitb12", 2.18), ("iron", 2.35), ("niacin", 4.85),
            ("selenium", 22.4), ("vitc", 14.2), ("vitk", 28.0), ("riboflavin", 0.26),
            ("sodium", 495.0), ("potassium", 294.0)
        ]
    ),
    staple!(
        "Chicken Karahi (Pakistani Tomato-Ginger Wok Curry)",
        cal: 156, p: 14.2, c: 5.2, f: 8.8,
        fib: 1.2, sug: 2.6, add_sug: 0.0, sat: 2.1,
        unit: "g", qty: 200.0, lbl: "1 bowl (200 g)",
        kind: "Mixed Dish", store: "FAO (Pakistani)",
        cuisine: "Pakistani", region: "South Asian",
        aliases: "karahi gosht,mutton karahi",
        micros: &[
            ("niacin", 5.45), ("vitb6", 0.38), ("vitc", 14.6), ("potassium", 284.0),
            ("sodium", 436.0), ("phosphorus", 146.0), ("selenium", 16.4), ("vite", 1.75),
            ("vitb12", 0.26)
        ]
    ),
    staple!(
        "Chana Pulao / Sindhi Biryani (Pakistani Rice)",
        cal: 162, p: 4.6, c: 27.4, f: 3.9,
        fib: 3.2, sug: 1.6, add_sug: 0.0, sat: 0.7,
        unit: "g", qty: 280.0, lbl: "1 plate (280 g)",
        kind: "Mixed Dish", store: "FAO (Pakistani)",
        cuisine: "Pakistani", region: "South Asian",
        aliases: "kabuli pulao,yakhni pulao,sindhi biryani",
        micros: &[
            ("folate", 54.0), ("manganese", 0.62), ("magnesium", 32.0), ("iron", 1.38),
            ("potassium", 168.0), ("sodium", 348.0), ("phosphorus", 84.0), ("zinc", 0.86)
        ]
    ),
    staple!(
        "Kacchi Biryani (Bangladeshi Mutton & Potato Biryani)",
        cal: 192, p: 9.4, c: 22.8, f: 7.2,
        fib: 1.5, sug: 1.4, add_sug: 0.0, sat: 3.1,
        unit: "g", qty: 340.0, lbl: "1 plate (340 g)",
        kind: "Mixed Dish", store: "FAO (Bangladeshi)",
        cuisine: "Bangladeshi", region: "South Asian",
        aliases: "kacchi biryani,dhaka biryani,beef tehari,tehari",
        micros: &[
            ("zinc", 2.15), ("vitb12", 0.94), ("niacin", 2.95), ("potassium", 228.0),
            ("sodium", 398.0), ("iron", 1.32), ("phosphorus", 108.0), ("selenium", 14.2),
            ("vita", 46.0)
        ]
    ),
    staple!(
        "Shorshe Ilish (Bangladeshi Hilsa in Mustard Sauce)",
        cal: 248, p: 16.4, c: 3.2, f: 18.8,
        fib: 0.8, sug: 0.6, add_sug: 0.0, sat: 4.4,
        unit: "g", qty: 180.0, lbl: "1 piece (180 g)",
        kind: "Mixed Dish", store: "FAO (Bangladeshi)",
        cuisine: "Bangladeshi", region: "South Asian",
        aliases: "ilish,ilish bhapa,hilsa curry",
        micros: &[
            ("vitd", 7.8), ("vitb12", 4.2), ("calcium", 148.0), ("selenium", 32.5),
            ("niacin", 5.4), ("phosphorus", 218.0), ("potassium", 286.0), ("vite", 3.85),
            ("sodium", 378.0)
        ]
    ),
    staple!(
        "Beef Bhuna / Kala Bhuna (Bangladeshi Spiced Beef)",
        cal: 218, p: 19.2, c: 4.8, f: 13.6,
        fib: 1.1, sug: 1.4, add_sug: 0.0, sat: 4.8,
        unit: "g", qty: 180.0, lbl: "1 bowl (180 g)",
        kind: "Mixed Dish", store: "FAO (Bangladeshi)",
        cuisine: "Bangladeshi", region: "South Asian",
        aliases: "kala bhuna,beef rezala",
        micros: &[
            ("zinc", 4.55), ("vitb12", 1.98), ("iron", 2.52), ("selenium", 21.8),
            ("niacin", 4.12), ("vite", 2.45), ("manganese", 0.44), ("magnesium", 28.0),
            ("sodium", 442.0), ("potassium", 292.0)
        ]
    ),
    staple!(
        "Aloo Bhorta / Begun Bhorta (Bangladeshi Mash)",
        cal: 118, p: 2.2, c: 17.6, f: 4.4,
        fib: 2.8, sug: 2.1, add_sug: 0.0, sat: 0.5,
        unit: "g", qty: 100.0, lbl: "1 bowl (100 g)",
        kind: "Mixed Dish", store: "FAO (Bangladeshi)",
        cuisine: "Bangladeshi", region: "South Asian",
        aliases: "bhorta,begun bhorta",
        micros: &[
            ("potassium", 348.0), ("vitc", 14.2), ("vitb6", 0.24), ("vite", 1.45),
            ("magnesium", 24.0), ("folate", 18.0), ("sodium", 312.0), ("manganese", 0.26)
        ]
    ),
    staple!(
        "Kottu Roti (Sri Lankan Chopped Flatbread Stir-Fry)",
        cal: 204, p: 9.2, c: 23.6, f: 8.2,
        fib: 2.1, sug: 2.4, add_sug: 0.2, sat: 2.6,
        unit: "g", qty: 320.0, lbl: "1 plate (320 g)",
        kind: "Mixed Dish", store: "FAO (Sri Lankan)",
        cuisine: "Sri Lankan", region: "South Asian",
        aliases: "kottu,kothu parotta,koththu",
        micros: &[
            ("sodium", 468.0), ("potassium", 214.0), ("vita", 114.0), ("niacin", 3.15),
            ("iron", 1.56), ("selenium", 17.4), ("thiamin", 0.18), ("vitb12", 0.36),
            ("vitd", 0.34)
        ]
    ),
    staple!(
        "Pol Sambol (Sri Lankan Spiced Coconut Relish)",
        cal: 274, p: 3.1, c: 13.4, f: 24.6,
        fib: 7.2, sug: 4.8, add_sug: 0.0, sat: 21.4,
        unit: "g", qty: 35.0, lbl: "2 tbsp (35 g)",
        kind: "Condiment", store: "FAO (Sri Lankan)",
        cuisine: "Sri Lankan", region: "South Asian",
        aliases: "coconut sambol,seeni sambol",
        micros: &[
            ("manganese", 1.18), ("potassium", 324.0), ("iron", 2.15), ("magnesium", 34.0),
            ("copper", 0.36), ("vitc", 12.6), ("sodium", 485.0), ("selenium", 8.2)
        ]
    ),
    staple!(
        "Parippu (Sri Lankan Coconut Red Lentil Curry)",
        cal: 126, p: 5.8, c: 14.4, f: 5.2,
        fib: 3.6, sug: 1.6, add_sug: 0.0, sat: 4.2,
        unit: "g", qty: 160.0, lbl: "1 bowl (160 g)",
        kind: "Mixed Dish", store: "FAO (Sri Lankan)",
        cuisine: "Sri Lankan", region: "South Asian",
        aliases: "sri lankan dal,dhal curry",
        micros: &[
            ("folate", 92.0), ("iron", 2.15), ("potassium", 268.0), ("magnesium", 34.0),
            ("manganese", 0.56), ("copper", 0.32), ("calcium", 38.0), ("vita", 46.0),
            ("selenium", 6.4), ("sodium", 295.0)
        ]
    ),
    staple!(
        "Egg Hopper (Sri Lankan Bowl-Shaped Rice Crepe)",
        cal: 174, p: 6.4, c: 22.8, f: 6.4,
        fib: 0.8, sug: 1.8, add_sug: 0.4, sat: 3.4,
        unit: "g", qty: 100.0, lbl: "1 piece (100 g)",
        kind: "Mixed Dish", store: "FAO (Sri Lankan)",
        cuisine: "Sri Lankan", region: "South Asian",
        aliases: "sri lankan hopper,appa,lamprais",
        micros: &[
            ("vitd", 0.85), ("vitb12", 0.44), ("riboflavin", 0.21), ("selenium", 15.8),
            ("phosphorus", 104.0), ("vita", 62.0), ("iron", 0.96), ("sodium", 248.0),
            ("manganese", 0.42)
        ]
    ),
    staple!(
        "Dal Bhat Tarkari (Nepali Lentil, Rice & Veg Meal)",
        cal: 124, p: 4.4, c: 22.4, f: 1.9,
        fib: 3.1, sug: 1.8, add_sug: 0.0, sat: 0.4,
        unit: "g", qty: 380.0, lbl: "1 plate (380 g)",
        kind: "Mixed Dish", store: "FAO (Nepali)",
        cuisine: "Nepali", region: "South Asian",
        aliases: "dal bhat,nepali thali,tarkari",
        micros: &[
            ("folate", 58.0), ("potassium", 224.0), ("iron", 1.48), ("magnesium", 31.0),
            ("vitc", 11.4), ("vitk", 38.0), ("manganese", 0.54), ("sodium", 288.0)
        ]
    ),
    staple!(
        "Sel Roti (Nepali Crispy Sweet Rice Ring)",
        cal: 342, p: 4.2, c: 53.8, f: 12.2,
        fib: 1.1, sug: 16.4, add_sug: 14.8, sat: 4.8,
        unit: "g", qty: 70.0, lbl: "1 piece (70 g)",
        kind: "Sweet", store: "FAO (Nepali)",
        cuisine: "Nepali", region: "South Asian",
        aliases: "selroti,nepali donut",
        micros: &[
            ("vita", 52.0), ("manganese", 0.62), ("calcium", 36.0), ("phosphorus", 64.0),
            ("potassium", 84.0), ("magnesium", 22.0), ("selenium", 8.6), ("vitb12", 0.09)
        ]
    ),
    staple!(
        "Gundruk & Aloo Tama Soup (Nepali Fermented Greens)",
        cal: 54, p: 2.4, c: 9.2, f: 1.0,
        fib: 2.6, sug: 1.8, add_sug: 0.0, sat: 0.2,
        unit: "g", qty: 180.0, lbl: "1 bowl (180 g)",
        kind: "Mixed Dish", store: "FAO (Nepali)",
        cuisine: "Nepali", region: "South Asian",
        aliases: "aloo tama,dhido,chatamari",
        micros: &[
            ("vitk", 112.0), ("vitc", 18.4), ("vita", 124.0), ("calcium", 74.0),
            ("potassium", 262.0), ("iron", 1.62), ("folate", 36.0), ("sodium", 315.0)
        ]
    ),

    // =========================================================================
    // F14 (PART B): MIDDLE EASTERN (28 items — Middle Eastern 12, Turkish 8, Persian 8)
    // =========================================================================
    staple!(
        "Chicken Shawarma (Levantine Spit-Roasted Chicken)",
        cal: 196, p: 23.4, c: 3.4, f: 9.8,
        fib: 0.6, sug: 0.9, add_sug: 0.0, sat: 2.4,
        unit: "g", qty: 150.0, lbl: "1 piece (150 g)",
        kind: "Meat", store: "USDA (Middle Eastern)",
        cuisine: "Middle Eastern", region: "Middle Eastern",
        aliases: "shawarma,shawerma,beef shawarma,shawarma wrap",
        micros: &[
            ("niacin", 7.6), ("vitb6", 0.46), ("selenium", 23.5), ("calcium", 36.0),
            ("vite", 1.45), ("riboflavin", 0.22), ("pantothenic", 1.15), ("zinc", 1.85),
            ("sodium", 528.0), ("vitb12", 0.34), ("iron", 1.1)
        ]
    ),
    staple!(
        "Pita Bread (Levantine Pocket Flatbread)",
        cal: 274, p: 9.1, c: 55.6, f: 1.3,
        fib: 2.3, sug: 1.4, add_sug: 0.5, sat: 0.2,
        unit: "g", qty: 60.0, lbl: "1 pita (60 g)",
        kind: "Grain", store: "USDA (Middle Eastern)",
        cuisine: "Middle Eastern", region: "Middle Eastern",
        aliases: "pita,pitas,khubz,arabic bread",
        micros: &[
            ("thiamin", 0.54), ("niacin", 4.6), ("folate", 95.0), ("selenium", 26.8),
            ("iron", 2.55), ("calcium", 86.0), ("magnesium", 26.0), ("sodium", 482.0),
            ("manganese", 0.56)
        ]
    ),
    staple!(
        "Tabbouleh (Parsley, Tomato & Bulgur Salad)",
        cal: 112, p: 2.6, c: 12.8, f: 5.9,
        fib: 3.4, sug: 2.2, add_sug: 0.0, sat: 0.9,
        unit: "g", qty: 140.0, lbl: "1 bowl (140 g)",
        kind: "Vegetable", store: "USDA (Middle Eastern)",
        cuisine: "Middle Eastern", region: "Middle Eastern",
        aliases: "tabouli,tabouleh",
        micros: &[
            ("vitk", 412.0), ("vitc", 36.5), ("vita", 128.0), ("folate", 48.0),
            ("manganese", 0.52), ("iron", 1.75), ("vite", 1.65), ("copper", 0.14),
            ("niacin", 1.15), ("sodium", 246.0), ("potassium", 285.0)
        ]
    ),
    staple!(
        "Fattoush (Levantine Toasted Pita & Sumac Salad)",
        cal: 108, p: 2.4, c: 12.2, f: 5.7,
        fib: 2.4, sug: 2.8, add_sug: 0.2, sat: 0.8,
        unit: "g", qty: 180.0, lbl: "1 bowl (180 g)",
        kind: "Mixed Dish", store: "USDA (Middle Eastern)",
        cuisine: "Middle Eastern", region: "Middle Eastern",
        aliases: "arabic salad",
        micros: &[
            ("vitk", 84.0), ("vitc", 22.4), ("vita", 96.0), ("potassium", 218.0),
            ("folate", 38.0), ("vite", 1.48), ("calcium", 34.0), ("sodium", 294.0)
        ]
    ),
    staple!(
        "Baba Ganoush (Roasted Eggplant & Tahini Dip)",
        cal: 132, p: 3.2, c: 9.8, f: 9.2,
        fib: 3.6, sug: 2.8, add_sug: 0.0, sat: 1.3,
        unit: "g", qty: 60.0, lbl: "4 tbsp (60 g)",
        kind: "Mixed Dish", store: "USDA (Middle Eastern)",
        cuisine: "Middle Eastern", region: "Middle Eastern",
        aliases: "baba ghanoush,mutabbal",
        micros: &[
            ("calcium", 68.0), ("potassium", 232.0), ("iron", 1.36), ("magnesium", 28.0),
            ("phosphorus", 112.0), ("thiamin", 0.19), ("vite", 1.45), ("sodium", 342.0)
        ]
    ),
    staple!(
        "Tahini (Middle Eastern Sesame Seed Paste)",
        cal: 595, p: 17.0, c: 21.2, f: 53.8,
        fib: 9.3, sug: 0.5, add_sug: 0.0, sat: 7.5,
        unit: "g", qty: 15.0, lbl: "1 tbsp (15 g)",
        kind: "Condiment", store: "USDA (Middle Eastern)",
        cuisine: "Middle Eastern", region: "Middle Eastern",
        aliases: "tehina,sesame paste",
        micros: &[
            ("calcium", 426.0), ("iron", 8.95), ("copper", 1.61), ("magnesium", 95.0),
            ("phosphorus", 732.0), ("thiamin", 1.22), ("zinc", 4.62), ("selenium", 34.4),
            ("potassium", 414.0), ("sodium", 115.0)
        ]
    ),
    staple!(
        "Labneh (Strained Levantine Yogurt Cheese)",
        cal: 162, p: 8.6, c: 4.8, f: 12.1,
        fib: 0.0, sug: 4.2, add_sug: 0.0, sat: 7.6,
        unit: "g", qty: 60.0, lbl: "4 tbsp (60 g)",
        kind: "Dairy/Eggs", store: "USDA (Middle Eastern)",
        cuisine: "Middle Eastern", region: "Middle Eastern",
        aliases: "labaneh,strained yogurt",
        micros: &[
            ("calcium", 168.0), ("phosphorus", 142.0), ("riboflavin", 0.28), ("vitb12", 0.62),
            ("vita", 118.0), ("potassium", 164.0), ("zinc", 0.88), ("sodium", 328.0),
            ("vitd", 0.24)
        ]
    ),
    staple!(
        "Foul Mudammas (Spiced Fava Bean Stew)",
        cal: 124, p: 6.8, c: 15.6, f: 4.1,
        fib: 4.8, sug: 1.4, add_sug: 0.0, sat: 0.6,
        unit: "g", qty: 180.0, lbl: "1 bowl (180 g)",
        kind: "Mixed Dish", store: "USDA (Middle Eastern)",
        cuisine: "Middle Eastern", region: "Middle Eastern",
        aliases: "ful medames,fava beans",
        micros: &[
            ("folate", 96.0), ("iron", 2.05), ("potassium", 284.0), ("magnesium", 42.0),
            ("phosphorus", 118.0), ("copper", 0.24), ("manganese", 0.44), ("vitc", 11.2),
            ("sodium", 336.0)
        ]
    ),
    staple!(
        "Mujadara (Lentils, Rice & Crispy Onions)",
        cal: 168, p: 6.2, c: 25.4, f: 4.8,
        fib: 4.6, sug: 2.1, add_sug: 0.0, sat: 0.7,
        unit: "g", qty: 220.0, lbl: "1 bowl (220 g)",
        kind: "Mixed Dish", store: "USDA (Middle Eastern)",
        cuisine: "Middle Eastern", region: "Middle Eastern",
        aliases: "mujaddara,mejadra",
        micros: &[
            ("folate", 84.0), ("iron", 2.18), ("potassium", 246.0), ("magnesium", 36.0),
            ("vite", 1.38), ("thiamin", 0.16), ("niacin", 1.65), ("vitb6", 0.18),
            ("manganese", 0.58), ("sodium", 284.0)
        ]
    ),
    staple!(
        "Kibbeh (Bulgur & Spiced Lamb Croquette)",
        cal: 248, p: 13.4, c: 21.8, f: 12.1,
        fib: 3.2, sug: 1.4, add_sug: 0.0, sat: 4.2,
        unit: "g", qty: 90.0, lbl: "2 pieces (90 g)",
        kind: "Mixed Dish", store: "USDA (Middle Eastern)",
        cuisine: "Middle Eastern", region: "Middle Eastern",
        aliases: "kubba,kibbe",
        micros: &[
            ("zinc", 2.85), ("vitb12", 1.24), ("niacin", 3.85), ("iron", 1.86),
            ("magnesium", 38.0), ("manganese", 0.68), ("selenium", 16.4), ("potassium", 224.0),
            ("sodium", 394.0)
        ]
    ),
    staple!(
        "Chicken Kabsa / Mandi (Spiced Gulf Rice)",
        cal: 174, p: 10.6, c: 21.4, f: 5.1,
        fib: 1.4, sug: 2.2, add_sug: 0.0, sat: 1.3,
        unit: "g", qty: 320.0, lbl: "1 plate (320 g)",
        kind: "Mixed Dish", store: "USDA (Middle Eastern)",
        cuisine: "Middle Eastern", region: "Middle Eastern",
        aliases: "kabsa,mandi,maqluba,mansaf",
        micros: &[
            ("niacin", 4.15), ("vitb6", 0.28), ("selenium", 15.8), ("potassium", 218.0),
            ("phosphorus", 116.0), ("iron", 1.18), ("magnesium", 26.0), ("sodium", 388.0),
            ("vitb12", 0.24)
        ]
    ),
    staple!(
        "Manakish Za'atar (Middle Eastern Thyme Flatbread)",
        cal: 318, p: 8.4, c: 41.6, f: 13.2,
        fib: 3.4, sug: 1.6, add_sug: 0.4, sat: 1.9,
        unit: "g", qty: 110.0, lbl: "1 piece (110 g)",
        kind: "Mixed Dish", store: "USDA (Middle Eastern)",
        cuisine: "Middle Eastern", region: "Middle Eastern",
        aliases: "manakish,zaatar,zaatar bread,manousheh",
        micros: &[
            ("calcium", 118.0), ("iron", 3.25), ("vite", 2.35), ("vitk", 42.0),
            ("thiamin", 0.36), ("folate", 76.0), ("magnesium", 44.0), ("manganese", 0.86),
            ("sodium", 488.0)
        ]
    ),
    staple!(
        "Doner Kebab (Turkish Spiced Spit-Roasted Meat)",
        cal: 242, p: 21.6, c: 3.8, f: 15.6,
        fib: 0.5, sug: 1.1, add_sug: 0.0, sat: 6.4,
        unit: "g", qty: 160.0, lbl: "1 piece (160 g)",
        kind: "Mixed Dish", store: "FAO (Turkish)",
        cuisine: "Turkish", region: "Middle Eastern",
        aliases: "doner,döner,adana kebab,iskender kebab",
        micros: &[
            ("zinc", 4.25), ("vitb12", 2.28), ("niacin", 5.2), ("calcium", 42.0),
            ("riboflavin", 0.31), ("pantothenic", 0.85), ("selenium", 21.6), ("phosphorus", 184.0),
            ("sodium", 612.0), ("iron", 2.2)
        ]
    ),
    staple!(
        "Shakshuka / Menemen (Eggs in Spiced Tomato Sauce)",
        cal: 108, p: 5.8, c: 6.8, f: 6.4,
        fib: 1.6, sug: 3.8, add_sug: 0.0, sat: 1.5,
        unit: "g", qty: 240.0, lbl: "1 bowl (240 g)",
        kind: "Mixed Dish", store: "FAO (Turkish)",
        cuisine: "Turkish", region: "Middle Eastern",
        aliases: "shakshouka,menemen",
        micros: &[
            ("vitc", 24.5), ("vita", 118.0), ("vitd", 0.82), ("vitb12", 0.42),
            ("selenium", 13.4), ("potassium", 248.0), ("folate", 34.0), ("iron", 1.18),
            ("sodium", 342.0)
        ]
    ),
    staple!(
        "Mercimek Corbasi (Turkish Red Lentil Soup)",
        cal: 78, p: 4.1, c: 11.4, f: 2.0,
        fib: 2.8, sug: 1.6, add_sug: 0.0, sat: 0.4,
        unit: "g", qty: 250.0, lbl: "1 bowl (250 g)",
        kind: "Mixed Dish", store: "FAO (Turkish)",
        cuisine: "Turkish", region: "Middle Eastern",
        aliases: "mercimek çorbası,turkish lentil soup",
        micros: &[
            ("folate", 76.0), ("vita", 94.0), ("iron", 1.68), ("potassium", 214.0),
            ("magnesium", 26.0), ("phosphorus", 78.0), ("manganese", 0.36), ("sodium", 365.0)
        ]
    ),
    staple!(
        "Dolma / Sarma (Stuffed Grape Leaves with Rice)",
        cal: 158, p: 3.2, c: 22.8, f: 6.2,
        fib: 3.1, sug: 2.4, add_sug: 0.0, sat: 0.9,
        unit: "g", qty: 120.0, lbl: "4 pieces (120 g)",
        kind: "Mixed Dish", store: "FAO (Turkish)",
        cuisine: "Turkish", region: "Middle Eastern",
        aliases: "sarma,yaprak sarma,stuffed vine leaves",
        micros: &[
            ("vita", 184.0), ("vitk", 96.0), ("calcium", 78.0), ("iron", 1.44),
            ("manganese", 0.72), ("magnesium", 28.0), ("potassium", 164.0), ("sodium", 485.0)
        ]
    ),
    staple!(
        "Lahmacun / Pide (Turkish Minced Meat Flatbread)",
        cal: 242, p: 11.4, c: 31.6, f: 7.8,
        fib: 2.1, sug: 2.2, add_sug: 0.4, sat: 2.9,
        unit: "g", qty: 160.0, lbl: "1 piece (160 g)",
        kind: "Mixed Dish", store: "FAO (Turkish)",
        cuisine: "Turkish", region: "Middle Eastern",
        aliases: "pide,turkish pizza,borek,börek",
        micros: &[
            ("sodium", 478.0), ("iron", 2.12), ("zinc", 2.18), ("niacin", 3.65),
            ("thiamin", 0.29), ("folate", 62.0), ("vitc", 11.8), ("selenium", 19.6),
            ("vitb12", 0.86)
        ]
    ),
    staple!(
        "Simit (Turkish Sesame Bread Ring)",
        cal: 318, p: 10.2, c: 54.4, f: 6.6,
        fib: 3.6, sug: 4.8, add_sug: 3.2, sat: 1.0,
        unit: "g", qty: 100.0, lbl: "1 piece (100 g)",
        kind: "Snack", store: "FAO (Turkish)",
        cuisine: "Turkish", region: "Middle Eastern",
        aliases: "turkish bagel,gevrek",
        micros: &[
            ("calcium", 112.0), ("iron", 3.15), ("magnesium", 56.0), ("phosphorus", 168.0),
            ("thiamin", 0.44), ("niacin", 3.95), ("folate", 78.0), ("copper", 0.34),
            ("sodium", 462.0)
        ]
    ),
    staple!(
        "Baklava (Pistachio & Walnut Phyllo Pastry)",
        cal: 428, p: 6.6, c: 46.8, f: 24.4,
        fib: 2.6, sug: 28.4, add_sug: 26.5, sat: 9.8,
        unit: "g", qty: 50.0, lbl: "1 piece (50 g)",
        kind: "Sweet", store: "FAO (Turkish)",
        cuisine: "Turkish", region: "Middle Eastern",
        aliases: "kunafa,knafeh,kanafeh",
        micros: &[
            ("vita", 118.0), ("vite", 1.85), ("magnesium", 44.0), ("phosphorus", 136.0),
            ("potassium", 218.0), ("copper", 0.38), ("manganese", 0.72), ("thiamin", 0.24),
            ("vitb12", 0.04)
        ]
    ),
    staple!(
        "Ayran (Cold Salted Turkish Yogurt Drink)",
        cal: 38, p: 2.0, c: 2.8, f: 2.0,
        fib: 0.0, sug: 2.7, add_sug: 0.0, sat: 1.3,
        unit: "ml", qty: 250.0, lbl: "1 glass (250 ml)",
        kind: "Beverage", store: "FAO (Turkish)",
        cuisine: "Turkish", region: "Middle Eastern",
        aliases: "doogh,turkish yogurt drink",
        micros: &[
            ("calcium", 76.0), ("phosphorus", 62.0), ("potassium", 96.0), ("sodium", 268.0),
            ("riboflavin", 0.11), ("vitb12", 0.24), ("zinc", 0.34)
        ]
    ),
    staple!(
        "Kabab Koobideh (Persian Grilled Minced Lamb Skewers)",
        cal: 258, p: 21.8, c: 2.4, f: 17.8,
        fib: 0.4, sug: 0.8, add_sug: 0.0, sat: 7.4,
        unit: "g", qty: 150.0, lbl: "2 skewers (150 g)",
        kind: "Mixed Dish", store: "USDA (Persian)",
        cuisine: "Persian", region: "Middle Eastern",
        aliases: "koobideh,kubideh,chelo kabab,joojeh kabab",
        micros: &[
            ("zinc", 4.45), ("vitb12", 2.42), ("niacin", 5.85), ("iron", 2.15),
            ("selenium", 23.4), ("phosphorus", 182.0), ("potassium", 296.0), ("riboflavin", 0.26),
            ("sodium", 445.0)
        ]
    ),
    staple!(
        "Ghormeh Sabzi (Persian Herb, Bean & Lamb Stew)",
        cal: 138, p: 9.8, c: 8.6, f: 7.4,
        fib: 3.1, sug: 1.4, add_sug: 0.0, sat: 2.4,
        unit: "g", qty: 220.0, lbl: "1 bowl (220 g)",
        kind: "Mixed Dish", store: "USDA (Persian)",
        cuisine: "Persian", region: "Middle Eastern",
        aliases: "qormeh sabzi,persian herb stew",
        micros: &[
            ("vitk", 268.0), ("vita", 142.0), ("vitc", 18.6), ("folate", 68.0),
            ("iron", 2.24), ("zinc", 1.98), ("potassium", 284.0), ("sodium", 358.0),
            ("vitb12", 0.92)
        ]
    ),
    staple!(
        "Fesenjan (Persian Pomegranate & Walnut Chicken Stew)",
        cal: 246, p: 13.6, c: 12.8, f: 16.4,
        fib: 2.1, sug: 8.4, add_sug: 3.2, sat: 2.1,
        unit: "g", qty: 200.0, lbl: "1 bowl (200 g)",
        kind: "Mixed Dish", store: "USDA (Persian)",
        cuisine: "Persian", region: "Middle Eastern",
        aliases: "fesenjoon,pomegranate walnut stew",
        micros: &[
            ("magnesium", 52.0), ("copper", 0.42), ("manganese", 0.94), ("phosphorus", 158.0),
            ("niacin", 4.25), ("vitb6", 0.34), ("potassium", 268.0), ("sodium", 312.0),
            ("vitb12", 0.22)
        ]
    ),
    staple!(
        "Tahdig (Persian Crispy Saffron Basmati Rice)",
        cal: 184, p: 3.4, c: 29.6, f: 5.8,
        fib: 0.6, sug: 0.4, add_sug: 0.0, sat: 2.6,
        unit: "g", qty: 180.0, lbl: "1 bowl (180 g)",
        kind: "Mixed Dish", store: "USDA (Persian)",
        cuisine: "Persian", region: "Middle Eastern",
        aliases: "chelow,zereshk polo,tahchin",
        micros: &[
            ("vita", 44.0), ("manganese", 0.42), ("selenium", 8.6), ("niacin", 1.38),
            ("thiamin", 0.14), ("calcium", 28.0), ("potassium", 58.0), ("sodium", 285.0),
            ("vitb12", 0.09)
        ]
    ),
    staple!(
        "Mirza Ghasemi (Persian Smoky Eggplant & Egg Dip)",
        cal: 122, p: 4.8, c: 7.4, f: 8.4,
        fib: 2.4, sug: 3.2, add_sug: 0.0, sat: 1.5,
        unit: "g", qty: 150.0, lbl: "1 bowl (150 g)",
        kind: "Mixed Dish", store: "USDA (Persian)",
        cuisine: "Persian", region: "Middle Eastern",
        aliases: "kashke bademjan,persian eggplant",
        micros: &[
            ("potassium", 242.0), ("vitc", 11.4), ("vita", 74.0), ("vite", 1.92),
            ("selenium", 11.2), ("folate", 28.0), ("vitd", 0.65), ("vitb12", 0.34),
            ("sodium", 318.0)
        ]
    ),
    staple!(
        "Ash Reshteh (Persian Herb, Bean & Noodle Soup)",
        cal: 108, p: 4.8, c: 15.8, f: 2.8,
        fib: 3.4, sug: 1.6, add_sug: 0.0, sat: 0.9,
        unit: "g", qty: 280.0, lbl: "1 bowl (280 g)",
        kind: "Mixed Dish", store: "USDA (Persian)",
        cuisine: "Persian", region: "Middle Eastern",
        aliases: "aash reshteh,persian noodle soup",
        micros: &[
            ("vitk", 168.0), ("folate", 68.0), ("calcium", 94.0), ("iron", 1.72),
            ("potassium", 236.0), ("magnesium", 34.0), ("sodium", 445.0), ("vitb12", 0.18)
        ]
    ),
    staple!(
        "Lavash / Sangak (Persian Flatbread)",
        cal: 276, p: 9.4, c: 54.2, f: 2.2,
        fib: 4.4, sug: 1.8, add_sug: 0.0, sat: 0.4,
        unit: "g", qty: 60.0, lbl: "1 piece (60 g)",
        kind: "Mixed Dish", store: "USDA (Persian)",
        cuisine: "Persian", region: "Middle Eastern",
        aliases: "sangak,barbari,taftoon",
        micros: &[
            ("thiamin", 0.38), ("niacin", 4.15), ("magnesium", 52.0), ("phosphorus", 148.0),
            ("iron", 2.48), ("selenium", 28.4), ("manganese", 1.15), ("sodium", 418.0)
        ]
    ),
    staple!(
        "Halva (Middle Eastern Sesame Tahini Sweet)",
        cal: 486, p: 11.6, c: 52.8, f: 26.4,
        fib: 4.6, sug: 42.4, add_sug: 41.0, sat: 3.9,
        unit: "g", qty: 30.0, lbl: "1 piece (30 g)",
        kind: "Sweet", store: "USDA (Persian)",
        cuisine: "Persian", region: "Middle Eastern",
        aliases: "sesame halva,tahini halva,sohan",
        micros: &[
            ("calcium", 198.0), ("iron", 4.45), ("copper", 0.78), ("magnesium", 86.0),
            ("vite", 1.95), ("potassium", 268.0), ("vitb6", 0.22), ("manganese", 1.35),
            ("thiamin", 0.54)
        ]
    ),

    // =========================================================================
    // F15: EUROPEAN & MEDITERRANEAN (47 items — Italian 11, French 8, Spanish 6,
    // Portuguese 1, Greek 5, German 5, British 4, Eastern European 5, Nordic 2)
    // =========================================================================
    staple!(
        "Pizza Margherita (Neapolitan Thin Crust)",
        cal: 256, p: 10.8, c: 31.4, f: 9.6,
        fib: 2.2, sug: 3.2, add_sug: 0.8, sat: 4.1,
        unit: "g", qty: 125.0, lbl: "1 slice (125 g)",
        kind: "Mixed Dish", store: "CREA (Italian)",
        cuisine: "Italian", region: "European",
        aliases: "pizza,margherita pizza,cheese pizza,pepperoni pizza",
        micros: &[
            ("calcium", 168.0), ("sodium", 512.0), ("phosphorus", 174.0), ("selenium", 21.4),
            ("thiamin", 0.28), ("folate", 56.0), ("iron", 1.84), ("vita", 62.0),
            ("vitb12", 0.34)
        ]
    ),
    staple!(
        "Spaghetti Bolognese (Pasta with Meat Sauce)",
        cal: 138, p: 7.8, c: 16.4, f: 4.6,
        fib: 1.8, sug: 3.2, add_sug: 0.4, sat: 1.5,
        unit: "g", qty: 320.0, lbl: "1 bowl (320 g)",
        kind: "Mixed Dish", store: "CREA (Italian)",
        cuisine: "Italian", region: "European",
        aliases: "bolognese,pasta bolognese,ragu",
        micros: &[
            ("potassium", 242.0), ("sodium", 338.0), ("zinc", 1.64), ("iron", 1.32),
            ("niacin", 2.48), ("selenium", 15.8), ("vitc", 8.6), ("vita", 58.0),
            ("vitb12", 0.62)
        ]
    ),
    staple!(
        "Pasta Carbonara (Guanciale, Egg & Pecorino)",
        cal: 214, p: 9.6, c: 23.4, f: 9.1,
        fib: 1.3, sug: 1.1, add_sug: 0.0, sat: 3.9,
        unit: "g", qty: 280.0, lbl: "1 bowl (280 g)",
        kind: "Mixed Dish", store: "CREA (Italian)",
        cuisine: "Italian", region: "European",
        aliases: "carbonara,spaghetti carbonara,cacio e pepe",
        micros: &[
            ("calcium", 118.0), ("phosphorus", 164.0), ("sodium", 468.0), ("selenium", 24.6),
            ("thiamin", 0.26), ("riboflavin", 0.22), ("vitd", 0.56), ("vitb12", 0.58),
            ("zinc", 1.38)
        ]
    ),
    staple!(
        "Beef Lasagna (Baked Pasta with Ricotta)",
        cal: 158, p: 10.2, c: 13.8, f: 6.9,
        fib: 1.4, sug: 3.1, add_sug: 0.4, sat: 3.2,
        unit: "g", qty: 250.0, lbl: "1 piece (250 g)",
        kind: "Mixed Dish", store: "CREA (Italian)",
        cuisine: "Italian", region: "European",
        aliases: "lasagna,lasagne,baked ziti",
        micros: &[
            ("calcium", 142.0), ("phosphorus", 154.0), ("sodium", 448.0), ("potassium", 228.0),
            ("zinc", 1.88), ("iron", 1.24), ("vita", 78.0), ("selenium", 16.4),
            ("vitb12", 0.74)
        ]
    ),
    staple!(
        "Mushroom Risotto (Arborio Rice & Parmesan)",
        cal: 148, p: 4.4, c: 20.6, f: 5.2,
        fib: 1.0, sug: 1.2, add_sug: 0.0, sat: 2.7,
        unit: "g", qty: 250.0, lbl: "1 bowl (250 g)",
        kind: "Mixed Dish", store: "CREA (Italian)",
        cuisine: "Italian", region: "European",
        aliases: "risotto,risotto alla milanese",
        micros: &[
            ("calcium", 92.0), ("phosphorus", 114.0), ("sodium", 392.0), ("potassium", 168.0),
            ("riboflavin", 0.19), ("niacin", 1.95), ("selenium", 11.4), ("vitb12", 0.18),
            ("vitd", 0.28)
        ]
    ),
    staple!(
        "Potato Gnocchi (Cooked Italian Dumplings)",
        cal: 162, p: 4.2, c: 34.4, f: 0.9,
        fib: 2.1, sug: 1.0, add_sug: 0.0, sat: 0.2,
        unit: "g", qty: 175.0, lbl: "1 bowl (175 g)",
        kind: "Mixed Dish", store: "CREA (Italian)",
        cuisine: "Italian", region: "European",
        aliases: "gnocchi,ravioli,tortellini",
        micros: &[
            ("potassium", 218.0), ("sodium", 324.0), ("thiamin", 0.16), ("niacin", 1.65),
            ("folate", 34.0), ("vitb6", 0.15), ("selenium", 12.6), ("iron", 1.12)
        ]
    ),
    staple!(
        "Minestrone Soup (Italian Vegetable & Bean Soup)",
        cal: 58, p: 2.6, c: 8.8, f: 1.4,
        fib: 2.4, sug: 2.6, add_sug: 0.0, sat: 0.2,
        unit: "g", qty: 250.0, lbl: "1 bowl (250 g)",
        kind: "Mixed Dish", store: "CREA (Italian)",
        cuisine: "Italian", region: "European",
        aliases: "ribollita,pasta e fagioli",
        micros: &[
            ("vita", 118.0), ("vitc", 11.6), ("vitk", 24.0), ("potassium", 224.0),
            ("folate", 32.0), ("iron", 0.84), ("magnesium", 22.0), ("sodium", 346.0)
        ]
    ),
    staple!(
        "Caprese Salad (Mozzarella, Tomato & Basil)",
        cal: 146, p: 8.4, c: 3.4, f: 11.2,
        fib: 0.8, sug: 2.4, add_sug: 0.0, sat: 4.6,
        unit: "g", qty: 180.0, lbl: "1 plate (180 g)",
        kind: "Mixed Dish", store: "CREA (Italian)",
        cuisine: "Italian", region: "European",
        aliases: "insalata caprese,burrata",
        micros: &[
            ("calcium", 192.0), ("phosphorus", 148.0), ("vitc", 12.4), ("vitk", 36.0),
            ("vite", 1.68), ("potassium", 186.0), ("sodium", 268.0), ("zinc", 1.12),
            ("vitb12", 0.68)
        ]
    ),
    staple!(
        "Basil Pesto Sauce (Genovese)",
        cal: 438, p: 5.4, c: 6.2, f: 43.8,
        fib: 1.8, sug: 1.1, add_sug: 0.0, sat: 6.9,
        unit: "g", qty: 30.0, lbl: "2 tbsp (30 g)",
        kind: "Condiment", store: "CREA (Italian)",
        cuisine: "Italian", region: "European",
        aliases: "pesto,pesto sauce,genovese pesto",
        micros: &[
            ("vitk", 148.0), ("vite", 6.8), ("calcium", 184.0), ("magnesium", 52.0),
            ("manganese", 1.45), ("phosphorus", 168.0), ("sodium", 645.0), ("potassium", 186.0),
            ("vitb12", 0.16)
        ]
    ),
    staple!(
        "Focaccia / Ciabatta (Italian Olive Oil Bread)",
        cal: 288, p: 8.2, c: 46.4, f: 7.8,
        fib: 2.4, sug: 1.6, add_sug: 0.4, sat: 1.1,
        unit: "g", qty: 60.0, lbl: "1 piece (60 g)",
        kind: "Mixed Dish", store: "CREA (Italian)",
        cuisine: "Italian", region: "European",
        aliases: "ciabatta,bruschetta,polenta",
        micros: &[
            ("sodium", 548.0), ("thiamin", 0.36), ("niacin", 3.45), ("folate", 74.0),
            ("iron", 2.15), ("selenium", 24.2), ("vite", 1.24), ("magnesium", 24.0)
        ]
    ),
    staple!(
        "Tiramisu (Italian Espresso Mascarpone Dessert)",
        cal: 284, p: 4.8, c: 27.6, f: 17.2,
        fib: 0.8, sug: 18.4, add_sug: 16.2, sat: 10.4,
        unit: "g", qty: 120.0, lbl: "1 piece (120 g)",
        kind: "Sweet", store: "CREA (Italian)",
        cuisine: "Italian", region: "European",
        aliases: "gelato,cannoli,panna cotta",
        micros: &[
            ("vita", 164.0), ("calcium", 78.0), ("magnesium", 24.0), ("potassium", 162.0),
            ("niacin", 0.85), ("iron", 0.96), ("riboflavin", 0.19), ("vitd", 0.48),
            ("vitb12", 0.38)
        ]
    ),
    staple!(
        "Butter Croissant (French Flaky Pastry)",
        cal: 406, p: 8.2, c: 45.8, f: 21.0,
        fib: 2.6, sug: 11.2, add_sug: 8.6, sat: 11.7,
        unit: "g", qty: 60.0, lbl: "1 croissant (60 g)",
        kind: "Snack", store: "CIQUAL (French)",
        cuisine: "French", region: "European",
        aliases: "croissant,croissants,pain au chocolat,brioche",
        micros: &[
            ("vita", 206.0), ("thiamin", 0.39), ("riboflavin", 0.24), ("niacin", 2.19),
            ("folate", 88.0), ("selenium", 22.7), ("iron", 2.05), ("sodium", 467.0),
            ("vitb12", 0.16), ("calcium", 34.0)
        ]
    ),
    staple!(
        "French Baguette (Crusty White Bread)",
        cal: 272, p: 9.2, c: 55.4, f: 1.4,
        fib: 2.8, sug: 2.6, add_sug: 0.5, sat: 0.3,
        unit: "g", qty: 60.0, lbl: "1 piece (60 g)",
        kind: "Grain", store: "CIQUAL (French)",
        cuisine: "French", region: "European",
        aliases: "baguette,french bread",
        micros: &[
            ("sodium", 564.0), ("thiamin", 0.38), ("niacin", 3.62), ("folate", 82.0),
            ("selenium", 28.6), ("iron", 2.35), ("magnesium", 24.0), ("manganese", 0.54)
        ]
    ),
    staple!(
        "Ratatouille (Provencal Stewed Vegetables)",
        cal: 74, p: 1.6, c: 7.4, f: 4.3,
        fib: 2.4, sug: 4.2, add_sug: 0.0, sat: 0.6,
        unit: "g", qty: 200.0, lbl: "1 bowl (200 g)",
        kind: "Mixed Dish", store: "CIQUAL (French)",
        cuisine: "French", region: "European",
        aliases: "piperade,provencal stew",
        micros: &[
            ("vitc", 28.4), ("vita", 64.0), ("vite", 1.38), ("vitk", 14.5),
            ("potassium", 254.0), ("folate", 26.0), ("magnesium", 18.0), ("sodium", 248.0)
        ]
    ),
    staple!(
        "Quiche Lorraine (Egg, Cream & Bacon Tart)",
        cal: 288, p: 10.6, c: 18.4, f: 19.2,
        fib: 0.8, sug: 1.9, add_sug: 0.0, sat: 9.8,
        unit: "g", qty: 150.0, lbl: "1 slice (150 g)",
        kind: "Mixed Dish", store: "CIQUAL (French)",
        cuisine: "French", region: "European",
        aliases: "quiche,spinach quiche",
        micros: &[
            ("calcium", 136.0), ("vita", 174.0), ("phosphorus", 158.0), ("selenium", 19.8),
            ("riboflavin", 0.24), ("vitd", 0.88), ("vitb12", 0.56), ("sodium", 486.0),
            ("zinc", 1.32), ("thiamin", 0.18)
        ]
    ),
    staple!(
        "French Onion Soup (With Gruyere Crouton)",
        cal: 72, p: 3.6, c: 7.4, f: 3.1,
        fib: 1.0, sug: 3.2, add_sug: 0.0, sat: 1.7,
        unit: "g", qty: 280.0, lbl: "1 bowl (280 g)",
        kind: "Mixed Dish", store: "CIQUAL (French)",
        cuisine: "French", region: "European",
        aliases: "soupe a loignon,bouillabaisse",
        micros: &[
            ("calcium", 94.0), ("sodium", 442.0), ("potassium", 124.0), ("phosphorus", 78.0),
            ("selenium", 8.6), ("zinc", 0.62), ("vita", 42.0), ("vitb12", 0.24)
        ]
    ),
    staple!(
        "Boeuf Bourguignon (French Red Wine Beef Stew)",
        cal: 144, p: 13.8, c: 5.4, f: 7.2,
        fib: 1.2, sug: 2.2, add_sug: 0.0, sat: 2.6,
        unit: "g", qty: 240.0, lbl: "1 bowl (240 g)",
        kind: "Mixed Dish", store: "CIQUAL (French)",
        cuisine: "French", region: "European",
        aliases: "beef bourguignon,coq au vin,cassoulet",
        micros: &[
            ("zinc", 3.45), ("vitb12", 1.62), ("iron", 1.98), ("vita", 168.0),
            ("niacin", 3.42), ("selenium", 17.8), ("potassium", 284.0), ("sodium", 368.0),
            ("vitb6", 0.29)
        ]
    ),
    staple!(
        "French Crepe (Plain Thin Pancake)",
        cal: 224, p: 7.2, c: 29.8, f: 8.4,
        fib: 1.0, sug: 5.4, add_sug: 2.6, sat: 4.1,
        unit: "g", qty: 60.0, lbl: "1 crepe (60 g)",
        kind: "Mixed Dish", store: "CIQUAL (French)",
        cuisine: "French", region: "European",
        aliases: "crepe,crepes,crêpe,galette",
        micros: &[
            ("calcium", 88.0), ("vita", 112.0), ("riboflavin", 0.26), ("selenium", 18.4),
            ("phosphorus", 118.0), ("thiamin", 0.19), ("vitd", 0.58), ("vitb12", 0.42),
            ("sodium", 218.0)
        ]
    ),
    staple!(
        "Brie Cheese (Soft Ripened French Cheese)",
        cal: 334, p: 20.8, c: 0.5, f: 27.7,
        fib: 0.0, sug: 0.5, add_sug: 0.0, sat: 17.4,
        unit: "g", qty: 28.0, lbl: "1 slice (28 g)",
        kind: "Dairy/Eggs", store: "CIQUAL (French)",
        cuisine: "French", region: "European",
        aliases: "camembert,gruyere,comte",
        micros: &[
            ("calcium", 184.0), ("vitb12", 1.65), ("riboflavin", 0.52), ("vita", 174.0),
            ("phosphorus", 188.0), ("zinc", 2.38), ("folate", 65.0), ("selenium", 14.5),
            ("sodium", 629.0)
        ]
    ),
    staple!(
        "Seafood Paella (Spanish Saffron Rice)",
        cal: 154, p: 10.4, c: 19.6, f: 3.6,
        fib: 1.3, sug: 1.6, add_sug: 0.0, sat: 0.7,
        unit: "g", qty: 300.0, lbl: "1 plate (300 g)",
        kind: "Mixed Dish", store: "BEDCA (Spanish)",
        cuisine: "Spanish", region: "European",
        aliases: "paella,valencian paella,arroz con pollo",
        micros: &[
            ("vitb12", 3.15), ("selenium", 24.8), ("iodine", 28.0), ("vitd", 1.1),
            ("iron", 1.92), ("vitc", 14.2), ("potassium", 212.0), ("sodium", 442.0),
            ("niacin", 2.48)
        ]
    ),
    staple!(
        "Tortilla Espanola (Spanish Potato Omelette)",
        cal: 164, p: 6.8, c: 13.8, f: 9.2,
        fib: 1.4, sug: 1.4, add_sug: 0.0, sat: 1.9,
        unit: "g", qty: 150.0, lbl: "1 slice (150 g)",
        kind: "Mixed Dish", store: "BEDCA (Spanish)",
        cuisine: "Spanish", region: "European",
        aliases: "tortilla española,spanish omelette",
        micros: &[
            ("potassium", 286.0), ("vitd", 0.92), ("vitb12", 0.48), ("riboflavin", 0.24),
            ("selenium", 15.6), ("vite", 1.65), ("vitb6", 0.22), ("sodium", 284.0),
            ("vita", 74.0)
        ]
    ),
    staple!(
        "Gazpacho (Andalusian Chilled Tomato Soup)",
        cal: 48, p: 1.1, c: 5.6, f: 2.4,
        fib: 1.3, sug: 3.2, add_sug: 0.0, sat: 0.4,
        unit: "ml", qty: 250.0, lbl: "1 bowl (250 ml)",
        kind: "Mixed Dish", store: "BEDCA (Spanish)",
        cuisine: "Spanish", region: "European",
        aliases: "salmorejo,cold tomato soup",
        micros: &[
            ("vitc", 28.8), ("vita", 68.0), ("potassium", 228.0), ("vite", 0.96),
            ("vitk", 9.4), ("folate", 21.0), ("sodium", 296.0), ("magnesium", 14.0)
        ]
    ),
    staple!(
        "Patatas Bravas (Spanish Spiced Fried Potatoes)",
        cal: 196, p: 2.8, c: 23.6, f: 10.2,
        fib: 2.6, sug: 2.4, add_sug: 0.4, sat: 1.4,
        unit: "g", qty: 180.0, lbl: "1 plate (180 g)",
        kind: "Mixed Dish", store: "BEDCA (Spanish)",
        cuisine: "Spanish", region: "European",
        aliases: "tapas potatoes,croquetas",
        micros: &[
            ("potassium", 412.0), ("vitc", 16.8), ("vitb6", 0.28), ("vite", 2.15),
            ("vita", 62.0), ("magnesium", 26.0), ("sodium", 392.0), ("niacin", 1.54)
        ]
    ),
    staple!(
        "Jamon Serrano (Spanish Dry-Cured Ham)",
        cal: 242, p: 31.2, c: 0.4, f: 12.8,
        fib: 0.0, sug: 0.0, add_sug: 0.0, sat: 4.5,
        unit: "g", qty: 30.0, lbl: "3 slices (30 g)",
        kind: "Snack", store: "BEDCA (Spanish)",
        cuisine: "Spanish", region: "European",
        aliases: "jamón serrano,spanish chorizo,prosciutto",
        micros: &[
            ("sodium", 2180.0), ("thiamin", 0.68), ("niacin", 6.8), ("vitb6", 0.48),
            ("selenium", 36.4), ("zinc", 2.85), ("phosphorus", 224.0), ("iron", 1.52),
            ("vitb12", 0.84)
        ]
    ),
    staple!(
        "Churros (Spanish Fried Cinnamon Dough Pastry)",
        cal: 396, p: 5.4, c: 48.6, f: 20.1,
        fib: 1.8, sug: 15.8, add_sug: 14.6, sat: 3.1,
        unit: "g", qty: 60.0, lbl: "2 churros (60 g)",
        kind: "Sweet", store: "BEDCA (Spanish)",
        cuisine: "Spanish", region: "European",
        aliases: "churro,porras",
        micros: &[
            ("vite", 3.45), ("thiamin", 0.24), ("niacin", 2.15), ("folate", 48.0),
            ("iron", 1.72), ("selenium", 16.8), ("sodium", 312.0), ("manganese", 0.48)
        ]
    ),
    staple!(
        "Pastel de Nata (Portuguese Egg Custard Tart)",
        cal: 314, p: 5.6, c: 34.2, f: 17.4,
        fib: 0.8, sug: 18.6, add_sug: 16.4, sat: 9.2,
        unit: "g", qty: 60.0, lbl: "1 piece (60 g)",
        kind: "Sweet", store: "BEDCA (Portuguese)",
        cuisine: "Portuguese", region: "European",
        aliases: "portuguese egg tart,pasteis de nata",
        micros: &[
            ("vita", 168.0), ("vitd", 0.72), ("vitb12", 0.44), ("calcium", 68.0),
            ("thiamin", 0.14), ("folate", 38.0), ("manganese", 0.28), ("selenium", 13.2),
            ("sodium", 184.0)
        ]
    ),
    staple!(
        "Greek Salad (Horiatiki with Feta & Olives)",
        cal: 118, p: 3.8, c: 5.4, f: 9.2,
        fib: 1.5, sug: 3.1, add_sug: 0.0, sat: 2.9,
        unit: "g", qty: 220.0, lbl: "1 bowl (220 g)",
        kind: "Mixed Dish", store: "USDA (Greek)",
        cuisine: "Greek", region: "European",
        aliases: "horiatiki,greek horiatiki",
        micros: &[
            ("calcium", 118.0), ("vitc", 22.4), ("vita", 64.0), ("vite", 1.72),
            ("vitk", 24.0), ("potassium", 198.0), ("sodium", 392.0), ("riboflavin", 0.18),
            ("vitb12", 0.34)
        ]
    ),
    staple!(
        "Kalamata Olives (Cured Greek Olives)",
        cal: 214, p: 1.6, c: 6.4, f: 21.2,
        fib: 3.8, sug: 0.0, add_sug: 0.0, sat: 2.8,
        unit: "g", qty: 30.0, lbl: "8 pieces (30 g)",
        kind: "Condiment", store: "USDA (Greek)",
        cuisine: "Greek", region: "European",
        aliases: "olives,green olives,olive tapenade",
        micros: &[
            ("sodium", 1556.0), ("vite", 3.81), ("iron", 3.3), ("copper", 0.25),
            ("calcium", 52.0), ("magnesium", 11.0), ("vita", 20.0), ("potassium", 42.0)
        ]
    ),
    staple!(
        "Chicken Souvlaki & Gyro (Greek Grilled Meat)",
        cal: 178, p: 25.4, c: 2.2, f: 7.4,
        fib: 0.3, sug: 0.6, add_sug: 0.0, sat: 1.6,
        unit: "g", qty: 180.0, lbl: "2 skewers (180 g)",
        kind: "Meat", store: "USDA (Greek)",
        cuisine: "Greek", region: "European",
        aliases: "souvlaki,gyro,gyros,chicken gyro",
        micros: &[
            ("niacin", 9.2), ("vitb6", 0.52), ("selenium", 25.4), ("phosphorus", 214.0),
            ("potassium", 308.0), ("zinc", 1.54), ("iron", 1.15), ("sodium", 448.0),
            ("vitb12", 0.36)
        ]
    ),
    staple!(
        "Moussaka (Greek Baked Eggplant & Meat Casserole)",
        cal: 168, p: 9.2, c: 9.6, f: 10.4,
        fib: 2.1, sug: 3.4, add_sug: 0.0, sat: 4.4,
        unit: "g", qty: 250.0, lbl: "1 piece (250 g)",
        kind: "Mixed Dish", store: "USDA (Greek)",
        cuisine: "Greek", region: "European",
        aliases: "pastitsio",
        micros: &[
            ("calcium", 88.0), ("potassium", 242.0), ("zinc", 1.92), ("iron", 1.28),
            ("niacin", 2.68), ("selenium", 13.6), ("vita", 78.0), ("sodium", 362.0),
            ("vitb12", 0.86)
        ]
    ),
    staple!(
        "Spanakopita (Greek Spinach & Feta Phyllo Pie)",
        cal: 264, p: 8.6, c: 24.4, f: 14.8,
        fib: 2.4, sug: 1.8, add_sug: 0.0, sat: 5.2,
        unit: "g", qty: 140.0, lbl: "1 piece (140 g)",
        kind: "Mixed Dish", store: "USDA (Greek)",
        cuisine: "Greek", region: "European",
        aliases: "tiropita,spinach pie",
        micros: &[
            ("vitk", 218.0), ("vita", 224.0), ("calcium", 184.0), ("folate", 76.0),
            ("iron", 2.18), ("riboflavin", 0.29), ("sodium", 524.0), ("vitb12", 0.48),
            ("vitd", 0.36)
        ]
    ),
    staple!(
        "Bratwurst (German Grilled Pork Sausage)",
        cal: 298, p: 13.8, c: 2.8, f: 25.8,
        fib: 0.0, sug: 1.1, add_sug: 0.4, sat: 9.4,
        unit: "g", qty: 85.0, lbl: "1 sausage (85 g)",
        kind: "Mixed Dish", store: "BLS (German)",
        cuisine: "German", region: "European",
        aliases: "currywurst,weisswurst,frankfurter",
        micros: &[
            ("sodium", 742.0), ("thiamin", 0.44), ("niacin", 3.35), ("calcium", 34.0),
            ("riboflavin", 0.24), ("pantothenic", 0.65), ("zinc", 1.96), ("selenium", 21.8),
            ("vitb12", 0.78)
        ]
    ),
    staple!(
        "Wiener Schnitzel (Austrian Crispy Pork Cutlet)",
        cal: 282, p: 19.2, c: 15.8, f: 15.6,
        fib: 0.8, sug: 0.9, add_sug: 0.0, sat: 4.2,
        unit: "g", qty: 170.0, lbl: "1 piece (170 g)",
        kind: "Mixed Dish", store: "BLS (German)",
        cuisine: "German", region: "European",
        aliases: "schnitzel,schweineschnitzel",
        micros: &[
            ("thiamin", 0.58), ("niacin", 4.85), ("vitb6", 0.38), ("selenium", 27.6),
            ("vita", 68.0), ("vitc", 11.4), ("riboflavin", 0.28), ("vitd", 0.36),
            ("sodium", 394.0), ("vitb12", 0.54)
        ]
    ),
    staple!(
        "Bavarian Soft Pretzel (Laugenbrezel)",
        cal: 312, p: 9.6, c: 61.4, f: 3.0,
        fib: 2.6, sug: 2.2, add_sug: 1.0, sat: 0.6,
        unit: "g", qty: 115.0, lbl: "1 pretzel (115 g)",
        kind: "Snack", store: "BLS (German)",
        cuisine: "German", region: "European",
        aliases: "pretzel,pretzels,brezel,laugenbrezel",
        micros: &[
            ("sodium", 1185.0), ("thiamin", 0.42), ("niacin", 3.95), ("folate", 92.0),
            ("selenium", 26.4), ("iron", 2.86), ("magnesium", 28.0), ("manganese", 0.62)
        ]
    ),
    staple!(
        "Sauerkraut (German Fermented Cabbage)",
        cal: 21, p: 0.9, c: 4.3, f: 0.2,
        fib: 2.9, sug: 1.8, add_sug: 0.0, sat: 0.0,
        unit: "g", qty: 100.0, lbl: "1 bowl (100 g)",
        kind: "Vegetable", store: "BLS (German)",
        cuisine: "German", region: "European",
        aliases: "rotkohl",
        micros: &[
            ("sodium", 661.0), ("vitc", 14.7), ("vitk", 13.0), ("iron", 1.47),
            ("potassium", 170.0), ("calcium", 30.0), ("folate", 24.0), ("vitb6", 0.13),
            ("copper", 0.1)
        ]
    ),
    staple!(
        "Hungarian Goulash (Beef & Paprika Stew)",
        cal: 124, p: 11.4, c: 7.8, f: 5.2,
        fib: 1.6, sug: 2.4, add_sug: 0.0, sat: 1.8,
        unit: "g", qty: 260.0, lbl: "1 bowl (260 g)",
        kind: "Mixed Dish", store: "BLS (Central European)",
        cuisine: "German", region: "European",
        aliases: "goulash,gulyás,paprikash",
        micros: &[
            ("vita", 148.0), ("vitc", 18.4), ("zinc", 2.95), ("vitb12", 1.34),
            ("iron", 1.72), ("niacin", 2.85), ("potassium", 296.0), ("sodium", 398.0),
            ("selenium", 14.2)
        ]
    ),
    staple!(
        "Shepherd's Pie (British Lamb & Potato Bake)",
        cal: 138, p: 7.8, c: 12.6, f: 6.4,
        fib: 1.8, sug: 2.1, add_sug: 0.0, sat: 3.1,
        unit: "g", qty: 280.0, lbl: "1 bowl (280 g)",
        kind: "Mixed Dish", store: "CoFID (British)",
        cuisine: "British", region: "European",
        aliases: "shepherds pie,cottage pie",
        micros: &[
            ("potassium", 284.0), ("vita", 146.0), ("zinc", 1.84), ("vitb12", 0.96),
            ("niacin", 2.94), ("iron", 1.18), ("vitc", 9.6), ("sodium", 326.0),
            ("phosphorus", 104.0)
        ]
    ),
    staple!(
        "English Muffin / Crumpet (Toasted)",
        cal: 234, p: 7.9, c: 46.2, f: 1.8,
        fib: 2.7, sug: 3.4, add_sug: 1.6, sat: 0.3,
        unit: "g", qty: 57.0, lbl: "1 muffin (57 g)",
        kind: "Grain", store: "CoFID (British)",
        cuisine: "British", region: "European",
        aliases: "crumpet,scone,irish soda bread",
        micros: &[
            ("calcium", 168.0), ("thiamin", 0.44), ("niacin", 3.85), ("folate", 96.0),
            ("iron", 2.48), ("selenium", 24.8), ("sodium", 446.0), ("magnesium", 22.0)
        ]
    ),
    staple!(
        "Bangers and Mash (Sausages & Mashed Potatoes)",
        cal: 178, p: 6.8, c: 13.4, f: 10.9,
        fib: 1.5, sug: 1.8, add_sug: 0.2, sat: 4.3,
        unit: "g", qty: 320.0, lbl: "1 plate (320 g)",
        kind: "Mixed Dish", store: "CoFID (British)",
        cuisine: "British", region: "European",
        aliases: "british sausages and mash,toad in the hole",
        micros: &[
            ("potassium", 262.0), ("sodium", 495.0), ("thiamin", 0.24), ("niacin", 2.18),
            ("selenium", 12.6), ("zinc", 1.12), ("vitc", 8.2), ("vita", 52.0),
            ("vitb12", 0.42)
        ]
    ),
    staple!(
        "Cornish Pasty (British Beef & Potato Pastry)",
        cal: 268, p: 8.4, c: 28.6, f: 13.4,
        fib: 2.1, sug: 2.0, add_sug: 0.0, sat: 5.8,
        unit: "g", qty: 220.0, lbl: "1 piece (220 g)",
        kind: "Mixed Dish", store: "CoFID (British)",
        cuisine: "British", region: "European",
        aliases: "steak and ale pie,british meat pie",
        micros: &[
            ("sodium", 432.0), ("potassium", 218.0), ("iron", 1.62), ("zinc", 1.68),
            ("thiamin", 0.22), ("niacin", 2.65), ("selenium", 14.8), ("vita", 64.0),
            ("vitb12", 0.68)
        ]
    ),
    staple!(
        "Pierogi (Polish Potato & Cheese Dumplings)",
        cal: 196, p: 6.4, c: 31.2, f: 5.2,
        fib: 2.0, sug: 1.6, add_sug: 0.0, sat: 2.6,
        unit: "g", qty: 180.0, lbl: "5 pierogi (180 g)",
        kind: "Mixed Dish", store: "USDA (Eastern European)",
        cuisine: "Eastern European", region: "European",
        aliases: "pierogis,perogi,varenyky,pelmeni",
        micros: &[
            ("calcium", 84.0), ("potassium", 184.0), ("sodium", 368.0), ("thiamin", 0.21),
            ("folate", 44.0), ("selenium", 14.8), ("phosphorus", 104.0), ("vitb12", 0.24),
            ("vita", 52.0)
        ]
    ),
    staple!(
        "Borscht (Ukrainian Beet & Cabbage Soup)",
        cal: 46, p: 1.5, c: 8.2, f: 1.0,
        fib: 2.2, sug: 4.4, add_sug: 0.0, sat: 0.2,
        unit: "g", qty: 280.0, lbl: "1 bowl (280 g)",
        kind: "Mixed Dish", store: "USDA (Eastern European)",
        cuisine: "Eastern European", region: "European",
        aliases: "borsch,beetroot soup",
        micros: &[
            ("folate", 48.0), ("potassium", 242.0), ("vitc", 14.4), ("manganese", 0.24),
            ("vita", 74.0), ("iron", 0.64), ("magnesium", 18.0), ("sodium", 324.0)
        ]
    ),
    staple!(
        "Kielbasa (Polish Smoked Pork Sausage)",
        cal: 308, p: 13.4, c: 2.4, f: 27.2,
        fib: 0.0, sug: 1.2, add_sug: 0.6, sat: 9.8,
        unit: "g", qty: 85.0, lbl: "1 sausage (85 g)",
        kind: "Mixed Dish", store: "USDA (Eastern European)",
        cuisine: "Eastern European", region: "European",
        aliases: "polish sausage,bigos,golabki",
        micros: &[
            ("sodium", 918.0), ("thiamin", 0.48), ("niacin", 3.65), ("vitc", 12.0),
            ("selenium", 24.4), ("zinc", 2.12), ("phosphorus", 154.0), ("potassium", 232.0),
            ("vitb12", 0.86)
        ]
    ),
    staple!(
        "Buckwheat Kasha (Cooked Groats)",
        cal: 92, p: 3.4, c: 19.9, f: 0.6,
        fib: 2.7, sug: 0.9, add_sug: 0.0, sat: 0.1,
        unit: "g", qty: 168.0, lbl: "1 bowl (168 g)",
        kind: "Grain", store: "USDA (Eastern European)",
        cuisine: "Eastern European", region: "European",
        aliases: "grechka,kasha",
        micros: &[
            ("magnesium", 51.0), ("manganese", 0.4), ("copper", 0.15), ("phosphorus", 70.0),
            ("potassium", 88.0), ("niacin", 0.94), ("iron", 0.8), ("folate", 14.0),
            ("zinc", 0.61)
        ]
    ),
    staple!(
        "Beef Stroganoff (Creamy Mushroom Beef)",
        cal: 176, p: 12.6, c: 6.8, f: 11.2,
        fib: 0.9, sug: 2.2, add_sug: 0.0, sat: 5.4,
        unit: "g", qty: 260.0, lbl: "1 bowl (260 g)",
        kind: "Mixed Dish", store: "USDA (Eastern European)",
        cuisine: "Eastern European", region: "European",
        aliases: "stroganoff,russian beef stroganoff",
        micros: &[
            ("zinc", 3.15), ("vitb12", 1.54), ("riboflavin", 0.28), ("niacin", 3.24),
            ("selenium", 18.6), ("potassium", 268.0), ("vita", 88.0), ("sodium", 384.0),
            ("phosphorus", 142.0), ("calcium", 46.0), ("iron", 1.7)
        ]
    ),
    staple!(
        "Swedish Meatballs (Kottbullar)",
        cal: 242, p: 14.8, c: 8.6, f: 16.4,
        fib: 0.7, sug: 1.8, add_sug: 0.2, sat: 6.8,
        unit: "g", qty: 140.0, lbl: "6 pieces (140 g)",
        kind: "Mixed Dish", store: "FAO (Nordic)",
        cuisine: "Nordic", region: "European",
        aliases: "köttbullar,frikadeller",
        micros: &[
            ("zinc", 2.95), ("vitb12", 1.38), ("vita", 74.0), ("calcium", 56.0),
            ("riboflavin", 0.24), ("vitd", 0.34), ("thiamin", 0.26), ("selenium", 19.2),
            ("sodium", 518.0), ("iron", 1.8)
        ]
    ),
    staple!(
        "Nordic Dark Rye Bread (Rugbrod)",
        cal: 226, p: 6.8, c: 44.2, f: 2.6,
        fib: 8.4, sug: 3.6, add_sug: 1.2, sat: 0.4,
        unit: "g", qty: 50.0, lbl: "1 slice (50 g)",
        kind: "Grain", store: "FAO (Nordic)",
        cuisine: "Nordic", region: "European",
        aliases: "rugbrød,knäckebröd,dark rye bread",
        micros: &[
            ("manganese", 1.45), ("magnesium", 48.0), ("phosphorus", 146.0), ("iron", 2.65),
            ("selenium", 21.4), ("thiamin", 0.24), ("folate", 44.0), ("zinc", 1.38),
            ("sodium", 482.0)
        ]
    ),

    // =========================================================================
    // F16 (PART A): AFRICAN (30 items — West African 10, East African 8,
    // North African 7, South African 5; region: "African")
    // =========================================================================
    staple!(
        "Jollof Rice (West African Spiced Tomato Rice)",
        cal: 158, p: 3.2, c: 26.8, f: 4.3,
        fib: 1.6, sug: 2.8, add_sug: 0.0, sat: 0.8,
        unit: "g", qty: 240.0, lbl: "1 bowl (240 g)",
        kind: "Mixed Dish", store: "FAO (West African)",
        cuisine: "West African", region: "African",
        aliases: "jollof,party jollof,benachin",
        micros: &[
            ("vita", 114.0), ("vitc", 16.4), ("potassium", 184.0), ("sodium", 368.0),
            ("niacin", 1.48), ("manganese", 0.46), ("iron", 0.94), ("magnesium", 22.0)
        ]
    ),
    staple!(
        "Fufu / Pounded Yam (West African Swallow)",
        cal: 128, p: 1.4, c: 30.2, f: 0.2,
        fib: 2.2, sug: 1.1, add_sug: 0.0, sat: 0.0,
        unit: "g", qty: 220.0, lbl: "1 piece (220 g)",
        kind: "Grain", store: "FAO (West African)",
        cuisine: "West African", region: "African",
        aliases: "pounded yam,iyan,eba,garri,amala,banku",
        micros: &[
            ("potassium", 382.0), ("vitc", 14.8), ("vita", 24.0), ("niacin", 0.72),
            ("phosphorus", 36.0), ("manganese", 0.34), ("magnesium", 24.0), ("folate", 19.0)
        ]
    ),
    staple!(
        "Egusi Soup (West African Melon Seed & Greens Stew)",
        cal: 194, p: 11.4, c: 6.2, f: 14.2,
        fib: 2.1, sug: 1.4, add_sug: 0.0, sat: 4.2,
        unit: "g", qty: 200.0, lbl: "1 bowl (200 g)",
        kind: "Mixed Dish", store: "FAO (West African)",
        cuisine: "West African", region: "African",
        aliases: "egusi,efo riro,ogbono soup",
        micros: &[
            ("vita", 342.0), ("vite", 4.65), ("vitk", 96.0), ("magnesium", 104.0),
            ("phosphorus", 188.0), ("zinc", 2.45), ("iron", 2.38), ("sodium", 446.0),
            ("vitb12", 0.78)
        ]
    ),
    staple!(
        "Beef Suya (West African Spiced Peanut Skewers)",
        cal: 248, p: 25.4, c: 5.2, f: 14.2,
        fib: 1.1, sug: 1.2, add_sug: 0.0, sat: 4.2,
        unit: "g", qty: 130.0, lbl: "2 skewers (130 g)",
        kind: "Mixed Dish", store: "FAO (West African)",
        cuisine: "West African", region: "African",
        aliases: "suya,kyinkyinga",
        micros: &[
            ("zinc", 4.85), ("vitb12", 1.95), ("niacin", 6.4), ("iron", 2.68),
            ("magnesium", 48.0), ("selenium", 24.2), ("potassium", 346.0), ("sodium", 492.0),
            ("vite", 1.85)
        ]
    ),
    staple!(
        "Fried Sweet Plantain (Dodo / Kelewele)",
        cal: 236, p: 1.5, c: 37.8, f: 9.4,
        fib: 2.4, sug: 16.8, add_sug: 0.0, sat: 1.6,
        unit: "g", qty: 120.0, lbl: "1 bowl (120 g)",
        kind: "Mixed Dish", store: "FAO (West African)",
        cuisine: "West African", region: "African",
        aliases: "dodo,kelewele,alloco,maduros,fried plantain",
        micros: &[
            ("potassium", 468.0), ("vita", 62.0), ("vitc", 14.6), ("vitb6", 0.28),
            ("magnesium", 36.0), ("vite", 2.15), ("folate", 21.0), ("sodium", 118.0)
        ]
    ),
    staple!(
        "Moi Moi (Steamed Black-Eyed Pea Pudding)",
        cal: 156, p: 7.4, c: 17.8, f: 6.4,
        fib: 4.2, sug: 2.2, add_sug: 0.0, sat: 1.4,
        unit: "g", qty: 150.0, lbl: "1 piece (150 g)",
        kind: "Legume", store: "FAO (West African)",
        cuisine: "West African", region: "African",
        aliases: "moin moin,akara",
        micros: &[
            ("folate", 118.0), ("vita", 185.0), ("potassium", 268.0), ("magnesium", 46.0),
            ("iron", 1.92), ("zinc", 1.18), ("copper", 0.22), ("sodium", 312.0),
            ("vitc", 14.2)
        ]
    ),
    staple!(
        "Waakye (Ghanaian Rice & Black-Eyed Peas)",
        cal: 146, p: 4.6, c: 29.8, f: 1.1,
        fib: 3.4, sug: 1.1, add_sug: 0.0, sat: 0.2,
        unit: "g", qty: 250.0, lbl: "1 bowl (250 g)",
        kind: "Mixed Dish", store: "FAO (West African)",
        cuisine: "West African", region: "African",
        aliases: "red red,ghanaian rice and beans",
        micros: &[
            ("folate", 76.0), ("magnesium", 38.0), ("potassium", 214.0), ("iron", 1.54),
            ("calcium", 36.0), ("thiamin", 0.16), ("copper", 0.24), ("vitb6", 0.14),
            ("sodium", 268.0)
        ]
    ),
    staple!(
        "Maafe (West African Peanut Stew)",
        cal: 174, p: 10.6, c: 9.8, f: 10.6,
        fib: 2.4, sug: 3.2, add_sug: 0.0, sat: 2.3,
        unit: "g", qty: 240.0, lbl: "1 bowl (240 g)",
        kind: "Mixed Dish", store: "FAO (West African)",
        cuisine: "West African", region: "African",
        aliases: "mafe,groundnut stew,peanut stew",
        micros: &[
            ("niacin", 4.85), ("vita", 196.0), ("vite", 2.95), ("magnesium", 62.0),
            ("potassium", 312.0), ("zinc", 2.18), ("iron", 1.56), ("sodium", 358.0),
            ("vitb12", 0.86)
        ]
    ),
    staple!(
        "Thieboudienne (Senegalese Fish & Vegetable Rice)",
        cal: 144, p: 8.8, c: 19.6, f: 3.4,
        fib: 1.8, sug: 2.4, add_sug: 0.0, sat: 0.7,
        unit: "g", qty: 320.0, lbl: "1 plate (320 g)",
        kind: "Mixed Dish", store: "FAO (West African)",
        cuisine: "West African", region: "African",
        aliases: "ceebu jen,senegalese fish rice",
        micros: &[
            ("vitb12", 1.35), ("vitd", 1.65), ("selenium", 21.4), ("vita", 142.0),
            ("vitc", 16.8), ("potassium", 254.0), ("niacin", 2.65), ("sodium", 412.0),
            ("iodine", 24.0)
        ]
    ),
    staple!(
        "Boiled Cassava / Yam (West African Staple Tuber)",
        cal: 136, p: 1.4, c: 32.2, f: 0.2,
        fib: 2.8, sug: 1.4, add_sug: 0.0, sat: 0.0,
        unit: "g", qty: 180.0, lbl: "1 bowl (180 g)",
        kind: "Vegetable", store: "FAO (West African)",
        cuisine: "West African", region: "African",
        aliases: "cassava,yuca,white yam,manioc",
        micros: &[
            ("potassium", 468.0), ("vitc", 18.2), ("vitb6", 0.21), ("copper", 0.16),
            ("thiamin", 0.09), ("pantothenic", 0.28), ("iron", 0.42), ("calcium", 18.0)
        ]
    ),
    staple!(
        "Injera (Ethiopian Fermented Teff Flatbread)",
        cal: 158, p: 5.4, c: 31.8, f: 1.1,
        fib: 3.6, sug: 0.8, add_sug: 0.0, sat: 0.2,
        unit: "g", qty: 110.0, lbl: "1 piece (110 g)",
        kind: "Grain", store: "FAO (East African)",
        cuisine: "East African", region: "African",
        aliases: "enjera,teff flatbread,ethiopian bread",
        micros: &[
            ("manganese", 2.45), ("iron", 3.05), ("calcium", 58.0), ("magnesium", 62.0),
            ("phosphorus", 148.0), ("zinc", 1.38), ("copper", 0.31), ("thiamin", 0.16),
            ("potassium", 146.0)
        ]
    ),
    staple!(
        "Doro Wat (Ethiopian Spiced Chicken & Egg Stew)",
        cal: 168, p: 14.8, c: 6.4, f: 9.4,
        fib: 1.4, sug: 2.8, add_sug: 0.0, sat: 4.1,
        unit: "g", qty: 220.0, lbl: "1 bowl (220 g)",
        kind: "Mixed Dish", store: "FAO (East African)",
        cuisine: "East African", region: "African",
        aliases: "doro wot,siga wat",
        micros: &[
            ("vita", 168.0), ("niacin", 5.25), ("selenium", 18.4), ("vitb6", 0.34),
            ("vitd", 0.55), ("vitb12", 0.64), ("iron", 1.62), ("potassium", 242.0),
            ("sodium", 418.0)
        ]
    ),
    staple!(
        "Misir Wat (Ethiopian Berbere Red Lentil Stew)",
        cal: 122, p: 6.4, c: 17.8, f: 3.1,
        fib: 4.8, sug: 2.2, add_sug: 0.0, sat: 0.5,
        unit: "g", qty: 180.0, lbl: "1 bowl (180 g)",
        kind: "Mixed Dish", store: "FAO (East African)",
        cuisine: "East African", region: "African",
        aliases: "misir wot,shiro wat,kik alicha",
        micros: &[
            ("folate", 104.0), ("iron", 2.74), ("vita", 124.0), ("potassium", 286.0),
            ("magnesium", 36.0), ("phosphorus", 118.0), ("zinc", 1.04), ("sodium", 334.0)
        ]
    ),
    staple!(
        "Ugali / Posho / Nshima (East African Maize Porridge)",
        cal: 124, p: 2.6, c: 26.8, f: 0.8,
        fib: 2.2, sug: 0.4, add_sug: 0.0, sat: 0.1,
        unit: "g", qty: 220.0, lbl: "1 piece (220 g)",
        kind: "Grain", store: "FAO (East African)",
        cuisine: "East African", region: "African",
        aliases: "sima,posho,nshima,sadza",
        micros: &[
            ("magnesium", 36.0), ("phosphorus", 74.0), ("niacin", 0.96), ("thiamin", 0.11),
            ("folate", 18.0), ("iron", 0.68), ("potassium", 94.0), ("zinc", 0.54)
        ]
    ),
    staple!(
        "Sukuma Wiki (Kenyan Braised Collard Greens)",
        cal: 68, p: 2.6, c: 6.4, f: 4.1,
        fib: 3.2, sug: 1.8, add_sug: 0.0, sat: 0.6,
        unit: "g", qty: 140.0, lbl: "1 bowl (140 g)",
        kind: "Vegetable", store: "FAO (East African)",
        cuisine: "East African", region: "African",
        aliases: "collard greens,ethiopian gomen",
        micros: &[
            ("vitk", 365.0), ("vita", 298.0), ("vitc", 24.5), ("calcium", 142.0),
            ("folate", 52.0), ("riboflavin", 0.14), ("vitb6", 0.18), ("iron", 1.48),
            ("sodium", 242.0)
        ]
    ),
    staple!(
        "Nyama Choma (East African Grilled Goat & Beef)",
        cal: 212, p: 27.6, c: 0.4, f: 10.6,
        fib: 0.0, sug: 0.0, add_sug: 0.0, sat: 3.8,
        unit: "g", qty: 170.0, lbl: "1 piece (170 g)",
        kind: "Meat", store: "FAO (East African)",
        cuisine: "East African", region: "African",
        aliases: "mishkaki,grilled goat",
        micros: &[
            ("zinc", 4.35), ("vitb12", 1.92), ("iron", 2.65), ("niacin", 4.65),
            ("riboflavin", 0.42), ("selenium", 19.6), ("potassium", 342.0), ("phosphorus", 212.0),
            ("sodium", 318.0)
        ]
    ),
    staple!(
        "Githeri / Swahili Pilau (East African Maize & Beans)",
        cal: 138, p: 5.4, c: 23.6, f: 2.8,
        fib: 5.2, sug: 1.8, add_sug: 0.0, sat: 0.4,
        unit: "g", qty: 240.0, lbl: "1 bowl (240 g)",
        kind: "Mixed Dish", store: "FAO (East African)",
        cuisine: "East African", region: "African",
        aliases: "kenyan pilau,swahili pilau,mukimo",
        micros: &[
            ("folate", 68.0), ("magnesium", 44.0), ("potassium", 274.0), ("iron", 1.62),
            ("phosphorus", 112.0), ("zinc", 0.94), ("thiamin", 0.14), ("sodium", 264.0)
        ]
    ),
    staple!(
        "Mandazi / Sambusa (East African Spiced Pastry)",
        cal: 344, p: 6.4, c: 46.8, f: 14.6,
        fib: 1.9, sug: 9.8, add_sug: 8.2, sat: 4.8,
        unit: "g", qty: 75.0, lbl: "2 pieces (75 g)",
        kind: "Snack", store: "FAO (East African)",
        cuisine: "East African", region: "African",
        aliases: "sambusa,mahamri",
        micros: &[
            ("thiamin", 0.28), ("niacin", 2.45), ("folate", 56.0), ("iron", 1.88),
            ("vite", 2.25), ("selenium", 18.4), ("manganese", 0.56), ("sodium", 284.0)
        ]
    ),
    staple!(
        "Couscous (Cooked Semolina Grains)",
        cal: 112, p: 3.8, c: 23.2, f: 0.2,
        fib: 1.4, sug: 0.1, add_sug: 0.0, sat: 0.0,
        unit: "g", qty: 157.0, lbl: "1 bowl (157 g)",
        kind: "Grain", store: "FAO (North African)",
        cuisine: "North African", region: "African",
        aliases: "moroccan couscous,pearl couscous",
        micros: &[
            ("selenium", 27.5), ("niacin", 0.98), ("thiamin", 0.06), ("folate", 15.0),
            ("iron", 0.38), ("magnesium", 8.0), ("phosphorus", 22.0), ("potassium", 58.0)
        ]
    ),
    staple!(
        "Moroccan Chicken Tagine (Spiced Braised Stew)",
        cal: 138, p: 12.6, c: 8.8, f: 5.8,
        fib: 1.8, sug: 4.2, add_sug: 0.0, sat: 1.2,
        unit: "g", qty: 250.0, lbl: "1 bowl (250 g)",
        kind: "Mixed Dish", store: "FAO (North African)",
        cuisine: "North African", region: "African",
        aliases: "tagine,tajine,lamb tagine",
        micros: &[
            ("niacin", 4.65), ("vitb6", 0.31), ("vita", 118.0), ("potassium", 278.0),
            ("selenium", 15.6), ("iron", 1.32), ("sodium", 442.0), ("vite", 1.54),
            ("vitb12", 0.28)
        ]
    ),
    staple!(
        "Harira (Moroccan Tomato, Lentil & Chickpea Soup)",
        cal: 88, p: 4.4, c: 13.8, f: 1.9,
        fib: 3.2, sug: 2.4, add_sug: 0.0, sat: 0.3,
        unit: "g", qty: 260.0, lbl: "1 bowl (260 g)",
        kind: "Mixed Dish", store: "FAO (North African)",
        cuisine: "North African", region: "African",
        aliases: "moroccan soup,chorba",
        micros: &[
            ("folate", 72.0), ("iron", 1.78), ("potassium", 238.0), ("vitc", 11.8),
            ("vitk", 32.0), ("magnesium", 28.0), ("phosphorus", 86.0), ("sodium", 364.0)
        ]
    ),
    staple!(
        "Koshari (Egyptian Lentils, Rice & Pasta Bowl)",
        cal: 158, p: 5.8, c: 27.6, f: 3.1,
        fib: 4.2, sug: 2.4, add_sug: 0.0, sat: 0.5,
        unit: "g", qty: 300.0, lbl: "1 bowl (300 g)",
        kind: "Mixed Dish", store: "FAO (North African)",
        cuisine: "North African", region: "African",
        aliases: "koshary,kushari",
        micros: &[
            ("folate", 86.0), ("iron", 2.04), ("potassium", 242.0), ("magnesium", 36.0),
            ("selenium", 14.8), ("thiamin", 0.18), ("manganese", 0.58), ("sodium", 342.0)
        ]
    ),
    staple!(
        "Taameya (Egyptian Fava Bean Falafel)",
        cal: 268, p: 11.4, c: 26.8, f: 13.4,
        fib: 5.8, sug: 1.8, add_sug: 0.0, sat: 1.8,
        unit: "g", qty: 90.0, lbl: "3 patties (90 g)",
        kind: "Mixed Dish", store: "FAO (North African)",
        cuisine: "North African", region: "African",
        aliases: "taameya,ta'ameya,egyptian falafel",
        micros: &[
            ("folate", 128.0), ("vitk", 94.0), ("iron", 2.96), ("potassium", 362.0),
            ("magnesium", 58.0), ("copper", 0.34), ("vite", 2.45), ("sodium", 448.0)
        ]
    ),
    staple!(
        "Molokhia (Egyptian Jute Leaf Garlic Stew)",
        cal: 62, p: 3.6, c: 5.2, f: 3.2,
        fib: 2.4, sug: 0.8, add_sug: 0.0, sat: 0.7,
        unit: "g", qty: 200.0, lbl: "1 bowl (200 g)",
        kind: "Mixed Dish", store: "FAO (North African)",
        cuisine: "North African", region: "African",
        aliases: "mulukhiyah,egyptian greens soup",
        micros: &[
            ("vitk", 248.0), ("vita", 268.0), ("vitc", 22.6), ("calcium", 118.0),
            ("iron", 2.38), ("potassium", 274.0), ("folate", 68.0), ("sodium", 392.0),
            ("vitb12", 0.16)
        ]
    ),
    staple!(
        "Harissa Paste (North African Chili Spice Paste)",
        cal: 114, p: 3.4, c: 12.6, f: 6.2,
        fib: 4.8, sug: 4.2, add_sug: 0.0, sat: 0.9,
        unit: "g", qty: 15.0, lbl: "1 tbsp (15 g)",
        kind: "Condiment", store: "FAO (North African)",
        cuisine: "North African", region: "African",
        aliases: "harissa,zaalouk",
        micros: &[
            ("vita", 385.0), ("vitc", 28.4), ("vite", 3.65), ("sodium", 1420.0),
            ("potassium", 418.0), ("iron", 2.65), ("magnesium", 36.0), ("vitb6", 0.42)
        ]
    ),
    staple!(
        "Bobotie (South African Spiced Minced Beef Bake)",
        cal: 194, p: 13.2, c: 11.4, f: 10.8,
        fib: 1.4, sug: 5.6, add_sug: 1.8, sat: 4.2,
        unit: "g", qty: 220.0, lbl: "1 piece (220 g)",
        kind: "Mixed Dish", store: "FAO (South African)",
        cuisine: "South African", region: "African",
        aliases: "cape malay bobotie",
        micros: &[
            ("zinc", 2.95), ("vitb12", 1.24), ("iron", 1.84), ("calcium", 78.0),
            ("niacin", 3.15), ("selenium", 16.4), ("vitd", 0.42), ("potassium", 268.0),
            ("sodium", 384.0)
        ]
    ),
    staple!(
        "Biltong (South African Air-Dried Spiced Beef)",
        cal: 268, p: 55.6, c: 2.2, f: 4.2,
        fib: 0.2, sug: 1.0, add_sug: 0.4, sat: 1.6,
        unit: "g", qty: 30.0, lbl: "1 piece (30 g)",
        kind: "Snack", store: "FAO (South African)",
        cuisine: "South African", region: "African",
        aliases: "beef biltong,droewors,beef jerky",
        micros: &[
            ("zinc", 9.2), ("vitb12", 4.15), ("iron", 6.2), ("niacin", 11.8),
            ("selenium", 44.5), ("phosphorus", 428.0), ("potassium", 684.0), ("sodium", 1920.0),
            ("vitb6", 0.84)
        ]
    ),
    staple!(
        "Boerewors (South African Coiled Spiced Sausage)",
        cal: 312, p: 15.8, c: 2.4, f: 26.8,
        fib: 0.3, sug: 0.6, add_sug: 0.0, sat: 10.6,
        unit: "g", qty: 120.0, lbl: "1 link (120 g)",
        kind: "Mixed Dish", store: "FAO (South African)",
        cuisine: "South African", region: "African",
        aliases: "braai sausage",
        micros: &[
            ("zinc", 3.45), ("vitb12", 1.52), ("thiamin", 0.32), ("niacin", 3.85),
            ("vitc", 8.4), ("magnesium", 24.0), ("manganese", 0.26), ("selenium", 22.8),
            ("sodium", 785.0), ("iron", 1.9)
        ]
    ),
    staple!(
        "Bunny Chow (Durban Curry-Filled Bread Loaf)",
        cal: 214, p: 9.8, c: 26.8, f: 7.4,
        fib: 2.4, sug: 2.6, add_sug: 0.8, sat: 2.2,
        unit: "g", qty: 320.0, lbl: "1 piece (320 g)",
        kind: "Mixed Dish", store: "FAO (South African)",
        cuisine: "South African", region: "African",
        aliases: "durban curry",
        micros: &[
            ("sodium", 468.0), ("potassium", 248.0), ("vitc", 14.8), ("vitb6", 0.24),
            ("calcium", 74.0), ("iron", 1.92), ("folate", 58.0), ("zinc", 1.88),
            ("vitb12", 0.78)
        ]
    ),
    staple!(
        "Pap & Chakalaka (Maize Porridge & Spiced Relish)",
        cal: 112, p: 3.1, c: 20.6, f: 2.1,
        fib: 2.9, sug: 2.6, add_sug: 0.4, sat: 0.3,
        unit: "g", qty: 260.0, lbl: "1 bowl (260 g)",
        kind: "Mixed Dish", store: "FAO (South African)",
        cuisine: "South African", region: "African",
        aliases: "chakalaka,mieliepap,krummelpap",
        micros: &[
            ("vita", 142.0), ("vitc", 16.4), ("potassium", 214.0), ("folate", 34.0),
            ("magnesium", 32.0), ("iron", 1.08), ("phosphorus", 76.0), ("sodium", 318.0)
        ]
    ),

    // =========================================================================
    // F16 (PART B): LATIN AMERICAN & CARIBBEAN (38 items — Mexican 12,
    // Central American 4, Brazilian 6, Peruvian 2, Latin American 7, Caribbean 7)
    // =========================================================================
    staple!(
        "Carne Asada / Al Pastor Taco (Corn Tortilla)",
        cal: 214, p: 13.8, c: 17.6, f: 9.8,
        fib: 2.4, sug: 1.6, add_sug: 0.0, sat: 3.1,
        unit: "g", qty: 105.0, lbl: "1 taco (105 g)",
        kind: "Mixed Dish", store: "USDA (Mexican)",
        cuisine: "Mexican", region: "Latin American & Caribbean",
        aliases: "taco,tacos,street taco,beef taco,beef tacos,al pastor,carnitas,barbacoa",
        micros: &[
            ("zinc", 2.95), ("vitb12", 1.18), ("niacin", 3.45), ("iron", 1.62),
            ("calcium", 58.0), ("potassium", 242.0), ("vitc", 9.8), ("sodium", 442.0),
            ("selenium", 15.4), ("thiamin", 0.19)
        ]
    ),
    staple!(
        "Chicken / Beef Burrito (Flour Tortilla, Rice & Beans)",
        cal: 196, p: 9.8, c: 23.4, f: 7.1,
        fib: 3.6, sug: 1.8, add_sug: 0.4, sat: 2.6,
        unit: "g", qty: 320.0, lbl: "1 burrito (320 g)",
        kind: "Mixed Dish", store: "USDA (Mexican)",
        cuisine: "Mexican", region: "Latin American & Caribbean",
        aliases: "burrito,burritos,burrito bowl,chimichanga",
        micros: &[
            ("calcium", 112.0), ("folate", 58.0), ("iron", 1.84), ("zinc", 1.68),
            ("potassium", 248.0), ("sodium", 518.0), ("niacin", 2.85), ("phosphorus", 142.0),
            ("vitb12", 0.56)
        ]
    ),
    staple!(
        "Cheese & Chicken Quesadilla",
        cal: 274, p: 15.2, c: 24.6, f: 12.8,
        fib: 1.8, sug: 1.6, add_sug: 0.4, sat: 6.4,
        unit: "g", qty: 180.0, lbl: "1 quesadilla (180 g)",
        kind: "Mixed Dish", store: "USDA (Mexican)",
        cuisine: "Mexican", region: "Latin American & Caribbean",
        aliases: "quesadilla,quesadillas,sincronizada",
        micros: &[
            ("calcium", 246.0), ("phosphorus", 218.0), ("sodium", 594.0), ("niacin", 4.15),
            ("selenium", 21.8), ("vita", 112.0), ("zinc", 1.86), ("riboflavin", 0.24),
            ("vitb12", 0.52)
        ]
    ),
    staple!(
        "Chicken Enchiladas (With Red & Green Sauce)",
        cal: 168, p: 9.8, c: 14.8, f: 7.9,
        fib: 2.2, sug: 2.2, add_sug: 0.2, sat: 3.4,
        unit: "g", qty: 240.0, lbl: "2 enchiladas (240 g)",
        kind: "Mixed Dish", store: "USDA (Mexican)",
        cuisine: "Mexican", region: "Latin American & Caribbean",
        aliases: "enchilada,enchiladas,chilaquiles",
        micros: &[
            ("calcium", 168.0), ("vita", 136.0), ("niacin", 3.42), ("phosphorus", 154.0),
            ("potassium", 224.0), ("sodium", 512.0), ("zinc", 1.42), ("vitb6", 0.24),
            ("vitb12", 0.34)
        ]
    ),
    staple!(
        "Pork Tamale (Steamed Masa in Corn Husk)",
        cal: 218, p: 8.4, c: 22.8, f: 10.4,
        fib: 3.1, sug: 1.2, add_sug: 0.0, sat: 3.8,
        unit: "g", qty: 135.0, lbl: "1 tamale (135 g)",
        kind: "Mixed Dish", store: "USDA (Mexican)",
        cuisine: "Mexican", region: "Latin American & Caribbean",
        aliases: "tamale,tamales,tamal",
        micros: &[
            ("thiamin", 0.32), ("niacin", 2.95), ("calcium", 52.0), ("iron", 1.54),
            ("phosphorus", 118.0), ("zinc", 1.48), ("selenium", 14.6), ("sodium", 468.0),
            ("vitb12", 0.32)
        ]
    ),
    staple!(
        "Pozole Rojo (Mexican Hominy & Pork Stew)",
        cal: 86, p: 6.4, c: 9.2, f: 2.6,
        fib: 1.9, sug: 1.4, add_sug: 0.0, sat: 0.9,
        unit: "g", qty: 320.0, lbl: "1 bowl (320 g)",
        kind: "Mixed Dish", store: "USDA (Mexican)",
        cuisine: "Mexican", region: "Latin American & Caribbean",
        aliases: "posole,menudo,tortilla soup",
        micros: &[
            ("vita", 118.0), ("thiamin", 0.24), ("niacin", 1.95), ("zinc", 1.28),
            ("potassium", 184.0), ("sodium", 412.0), ("vitc", 11.4), ("selenium", 11.8),
            ("vitb12", 0.28)
        ]
    ),
    staple!(
        "Elote / Esquites (Mexican Street Corn)",
        cal: 154, p: 4.4, c: 17.8, f: 7.8,
        fib: 2.4, sug: 4.6, add_sug: 0.0, sat: 2.6,
        unit: "g", qty: 160.0, lbl: "1 bowl (160 g)",
        kind: "Mixed Dish", store: "USDA (Mexican)",
        cuisine: "Mexican", region: "Latin American & Caribbean",
        aliases: "esquites,street corn",
        micros: &[
            ("calcium", 84.0), ("potassium", 218.0), ("folate", 36.0), ("magnesium", 28.0),
            ("niacin", 1.42), ("vitc", 9.6), ("vita", 68.0), ("sodium", 312.0),
            ("vitb12", 0.16)
        ]
    ),
    staple!(
        "Pico de Gallo / Salsa Roja (Fresh Tomato Salsa)",
        cal: 28, p: 1.1, c: 5.8, f: 0.2,
        fib: 1.5, sug: 3.2, add_sug: 0.0, sat: 0.0,
        unit: "g", qty: 30.0, lbl: "2 tbsp (30 g)",
        kind: "Condiment", store: "USDA (Mexican)",
        cuisine: "Mexican", region: "Latin American & Caribbean",
        aliases: "salsa,salsa verde,tomato salsa",
        micros: &[
            ("vitc", 24.5), ("vita", 48.0), ("vitk", 28.0), ("potassium", 224.0),
            ("folate", 18.0), ("sodium", 385.0), ("magnesium", 12.0), ("vitb6", 0.11)
        ]
    ),
    staple!(
        "Mexican Rice (Arroz Rojo)",
        cal: 152, p: 3.1, c: 27.6, f: 3.2,
        fib: 1.4, sug: 2.1, add_sug: 0.0, sat: 0.5,
        unit: "g", qty: 160.0, lbl: "1 bowl (160 g)",
        kind: "Mixed Dish", store: "USDA (Mexican)",
        cuisine: "Mexican", region: "Latin American & Caribbean",
        aliases: "spanish rice,arroz rojo",
        micros: &[
            ("vita", 68.0), ("vitc", 9.4), ("manganese", 0.42), ("niacin", 1.46),
            ("folate", 38.0), ("potassium", 146.0), ("iron", 1.08), ("sodium", 358.0)
        ]
    ),
    staple!(
        "Chicken Fajitas (Grilled Chicken & Peppers)",
        cal: 138, p: 15.8, c: 7.4, f: 5.1,
        fib: 1.6, sug: 3.4, add_sug: 0.0, sat: 0.9,
        unit: "g", qty: 240.0, lbl: "1 plate (240 g)",
        kind: "Mixed Dish", store: "USDA (Mexican)",
        cuisine: "Mexican", region: "Latin American & Caribbean",
        aliases: "fajitas,beef fajitas",
        micros: &[
            ("vitc", 48.0), ("vitb6", 0.44), ("niacin", 5.85), ("vita", 64.0),
            ("potassium", 286.0), ("selenium", 16.4), ("phosphorus", 148.0), ("sodium", 398.0),
            ("vitb12", 0.24)
        ]
    ),
    staple!(
        "Horchata (Mexican Cinnamon Rice Drink)",
        cal: 78, p: 1.4, c: 14.6, f: 1.6,
        fib: 0.3, sug: 12.4, add_sug: 10.6, sat: 0.9,
        unit: "ml", qty: 250.0, lbl: "1 glass (250 ml)",
        kind: "Beverage", store: "USDA (Mexican)",
        cuisine: "Mexican", region: "Latin American & Caribbean",
        aliases: "agua fresca,agua de jamaica",
        micros: &[
            ("calcium", 54.0), ("potassium", 68.0), ("phosphorus", 46.0), ("manganese", 0.22),
            ("riboflavin", 0.08), ("sodium", 28.0), ("vitb12", 0.11)
        ]
    ),
    staple!(
        "Tres Leches Cake (Mexican Sponge Cake)",
        cal: 268, p: 5.8, c: 36.4, f: 11.2,
        fib: 0.4, sug: 24.8, add_sug: 20.5, sat: 6.8,
        unit: "g", qty: 120.0, lbl: "1 slice (120 g)",
        kind: "Sweet", store: "USDA (Mexican)",
        cuisine: "Mexican", region: "Latin American & Caribbean",
        aliases: "flan,dulce de leche",
        micros: &[
            ("calcium", 148.0), ("phosphorus", 132.0), ("vita", 118.0), ("riboflavin", 0.26),
            ("potassium", 168.0), ("vitd", 0.64), ("vitb12", 0.46), ("sodium", 184.0)
        ]
    ),
    staple!(
        "Pupusa (Salvadoran Stuffed Masa Griddle Cake)",
        cal: 224, p: 9.2, c: 24.6, f: 9.8,
        fib: 3.4, sug: 1.4, add_sug: 0.0, sat: 4.1,
        unit: "g", qty: 130.0, lbl: "1 pupusa (130 g)",
        kind: "Mixed Dish", store: "FAO (Central American)",
        cuisine: "Central American", region: "Latin American & Caribbean",
        aliases: "pupusas,curtido,revuelta",
        micros: &[
            ("calcium", 156.0), ("phosphorus", 158.0), ("thiamin", 0.24), ("niacin", 2.25),
            ("iron", 1.48), ("zinc", 1.54), ("potassium", 196.0), ("sodium", 442.0),
            ("vitb12", 0.36)
        ]
    ),
    staple!(
        "Gallo Pinto (Costa Rican Rice & Beans)",
        cal: 152, p: 4.8, c: 26.8, f: 2.9,
        fib: 4.2, sug: 1.2, add_sug: 0.0, sat: 0.4,
        unit: "g", qty: 220.0, lbl: "1 bowl (220 g)",
        kind: "Mixed Dish", store: "FAO (Central American)",
        cuisine: "Central American", region: "Latin American & Caribbean",
        aliases: "casado,rice and beans",
        micros: &[
            ("folate", 74.0), ("iron", 1.52), ("magnesium", 38.0), ("potassium", 228.0),
            ("phosphorus", 96.0), ("manganese", 0.54), ("vitc", 11.2), ("sodium", 318.0)
        ]
    ),
    staple!(
        "Baleada (Honduran Flour Tortilla & Beans)",
        cal: 238, p: 7.8, c: 32.6, f: 8.6,
        fib: 4.1, sug: 1.8, add_sug: 0.4, sat: 3.8,
        unit: "g", qty: 190.0, lbl: "1 piece (190 g)",
        kind: "Mixed Dish", store: "FAO (Central American)",
        cuisine: "Central American", region: "Latin American & Caribbean",
        aliases: "baleadas",
        micros: &[
            ("calcium", 136.0), ("folate", 68.0), ("iron", 1.98), ("phosphorus", 142.0),
            ("potassium", 224.0), ("thiamin", 0.26), ("sodium", 468.0), ("vitb12", 0.24)
        ]
    ),
    staple!(
        "Yuca Frita / Tostones (Fried Cassava & Plantain)",
        cal: 258, p: 1.6, c: 39.4, f: 10.6,
        fib: 2.8, sug: 2.2, add_sug: 0.0, sat: 1.5,
        unit: "g", qty: 110.0, lbl: "4 pieces (110 g)",
        kind: "Mixed Dish", store: "FAO (Central American)",
        cuisine: "Central American", region: "Latin American & Caribbean",
        aliases: "tostones,patacones",
        micros: &[
            ("potassium", 398.0), ("vitc", 21.4), ("vite", 2.35), ("vitb6", 0.24),
            ("magnesium", 31.0), ("manganese", 0.42), ("folate", 24.0), ("sodium", 268.0)
        ]
    ),
    staple!(
        "Feijoada (Brazilian Black Bean & Pork Stew)",
        cal: 154, p: 10.6, c: 12.8, f: 6.8,
        fib: 4.6, sug: 1.0, add_sug: 0.0, sat: 2.4,
        unit: "g", qty: 280.0, lbl: "1 bowl (280 g)",
        kind: "Mixed Dish", store: "TBCA (Brazilian)",
        cuisine: "Brazilian", region: "Latin American & Caribbean",
        aliases: "brazilian beans,feijao",
        micros: &[
            ("folate", 88.0), ("iron", 2.18), ("thiamin", 0.34), ("potassium", 318.0),
            ("magnesium", 48.0), ("zinc", 1.88), ("selenium", 16.4), ("sodium", 492.0),
            ("vitb12", 0.46)
        ]
    ),
    staple!(
        "Pao de Queijo (Brazilian Cheese Bread)",
        cal: 332, p: 8.6, c: 42.4, f: 14.2,
        fib: 0.8, sug: 1.8, add_sug: 0.0, sat: 6.8,
        unit: "g", qty: 60.0, lbl: "2 rolls (60 g)",
        kind: "Snack", store: "TBCA (Brazilian)",
        cuisine: "Brazilian", region: "Latin American & Caribbean",
        aliases: "pão de queijo,cheese bread",
        micros: &[
            ("calcium", 224.0), ("phosphorus", 184.0), ("vita", 124.0), ("riboflavin", 0.22),
            ("selenium", 12.4), ("zinc", 1.18), ("vitd", 0.36), ("vitb12", 0.44),
            ("sodium", 512.0)
        ]
    ),
    staple!(
        "Picanha / Churrasco (Brazilian Grilled Sirloin)",
        cal: 264, p: 24.2, c: 0.2, f: 18.2,
        fib: 0.0, sug: 0.0, add_sug: 0.0, sat: 7.4,
        unit: "g", qty: 170.0, lbl: "1 steak (170 g)",
        kind: "Mixed Dish", store: "TBCA (Brazilian)",
        cuisine: "Brazilian", region: "Latin American & Caribbean",
        aliases: "churrasco,brazilian steak",
        micros: &[
            ("zinc", 4.65), ("vitb12", 2.18), ("niacin", 5.85), ("riboflavin", 0.24),
            ("pantothenic", 0.72), ("magnesium", 24.0), ("selenium", 24.6), ("phosphorus", 198.0),
            ("sodium", 468.0), ("iron", 2.3)
        ]
    ),
    staple!(
        "Acai Bowl (With Granola & Banana)",
        cal: 138, p: 2.6, c: 23.4, f: 4.1,
        fib: 3.8, sug: 14.6, add_sug: 5.4, sat: 0.9,
        unit: "g", qty: 300.0, lbl: "1 bowl (300 g)",
        kind: "Mixed Dish", store: "TBCA (Brazilian)",
        cuisine: "Brazilian", region: "Latin American & Caribbean",
        aliases: "acai,açaí,açaí bowl",
        micros: &[
            ("manganese", 1.12), ("potassium", 242.0), ("vitc", 12.4), ("vitb6", 0.19),
            ("magnesium", 36.0), ("calcium", 48.0), ("iron", 1.12), ("vite", 1.65),
            ("sodium", 18.0)
        ]
    ),
    staple!(
        "Coxinha (Brazilian Crispy Chicken Croquette)",
        cal: 274, p: 11.8, c: 27.6, f: 13.1,
        fib: 1.4, sug: 1.6, add_sug: 0.0, sat: 3.4,
        unit: "g", qty: 100.0, lbl: "1 piece (100 g)",
        kind: "Snack", store: "TBCA (Brazilian)",
        cuisine: "Brazilian", region: "Latin American & Caribbean",
        aliases: "coxinha,brazilian chicken croquette",
        micros: &[
            ("niacin", 4.45), ("selenium", 18.8), ("thiamin", 0.22), ("folate", 46.0),
            ("phosphorus", 128.0), ("vite", 2.15), ("sodium", 448.0), ("vitb12", 0.24)
        ]
    ),
    staple!(
        "Tapioca Crepe (Brazilian Cassava Flatbread)",
        cal: 248, p: 0.4, c: 61.2, f: 0.2,
        fib: 1.2, sug: 0.6, add_sug: 0.0, sat: 0.0,
        unit: "g", qty: 80.0, lbl: "1 crepe (80 g)",
        kind: "Grain", store: "TBCA (Brazilian)",
        cuisine: "Brazilian", region: "Latin American & Caribbean",
        aliases: "beiju,brazilian tapioca",
        micros: &[
            ("calcium", 18.0), ("iron", 0.45), ("potassium", 46.0), ("manganese", 0.22),
            ("magnesium", 6.0), ("sodium", 142.0), ("phosphorus", 14.0)
        ]
    ),
    staple!(
        "Peruvian Ceviche (Citrus-Cured White Fish)",
        cal: 92, p: 14.6, c: 5.4, f: 1.4,
        fib: 1.1, sug: 1.8, add_sug: 0.0, sat: 0.3,
        unit: "g", qty: 200.0, lbl: "1 bowl (200 g)",
        kind: "Mixed Dish", store: "FAO (Peruvian)",
        cuisine: "Peruvian", region: "Latin American & Caribbean",
        aliases: "ceviche,cebiche,tiradito",
        micros: &[
            ("vitc", 22.8), ("vitb12", 1.35), ("vitd", 1.15), ("selenium", 26.4),
            ("iodine", 32.0), ("potassium", 312.0), ("niacin", 2.85), ("phosphorus", 168.0),
            ("sodium", 398.0)
        ]
    ),
    staple!(
        "Lomo Saltado (Peruvian Beef, Fries & Rice Stir-Fry)",
        cal: 178, p: 10.6, c: 19.4, f: 6.4,
        fib: 1.5, sug: 2.1, add_sug: 0.2, sat: 1.8,
        unit: "g", qty: 320.0, lbl: "1 plate (320 g)",
        kind: "Mixed Dish", store: "FAO (Peruvian)",
        cuisine: "Peruvian", region: "Latin American & Caribbean",
        aliases: "pollo a la brasa,aji de gallina",
        micros: &[
            ("potassium", 286.0), ("zinc", 2.18), ("vitb12", 0.94), ("vitc", 12.6),
            ("niacin", 3.12), ("iron", 1.42), ("selenium", 14.8), ("sodium", 486.0),
            ("vitb6", 0.28)
        ]
    ),
    staple!(
        "Beef Empanada (Baked Savory Pastry)",
        cal: 274, p: 10.4, c: 27.8, f: 13.4,
        fib: 1.8, sug: 2.2, add_sug: 0.2, sat: 4.8,
        unit: "g", qty: 115.0, lbl: "1 empanada (115 g)",
        kind: "Mixed Dish", store: "FAO (Latin American)",
        cuisine: "Latin American", region: "Latin American & Caribbean",
        aliases: "empanada,empanadas,salteña",
        micros: &[
            ("iron", 2.14), ("zinc", 2.15), ("vitb12", 0.88), ("vitd", 0.34),
            ("riboflavin", 0.24), ("calcium", 44.0), ("copper", 0.16), ("folate", 54.0),
            ("sodium", 468.0)
        ]
    ),
    staple!(
        "Arepa (Colombian / Venezuelan Grilled Corn Cake)",
        cal: 214, p: 4.6, c: 42.4, f: 2.8,
        fib: 3.2, sug: 1.1, add_sug: 0.0, sat: 0.4,
        unit: "g", qty: 110.0, lbl: "1 arepa (110 g)",
        kind: "Grain", store: "FAO (Latin American)",
        cuisine: "Latin American", region: "Latin American & Caribbean",
        aliases: "arepas,reina pepiada,cachapa",
        micros: &[
            ("thiamin", 0.26), ("niacin", 2.15), ("folate", 52.0), ("iron", 1.65),
            ("magnesium", 28.0), ("phosphorus", 68.0), ("potassium", 88.0), ("sodium", 312.0)
        ]
    ),
    staple!(
        "Bandeja Paisa (Colombian Beans, Rice & Meat)",
        cal: 212, p: 11.4, c: 19.6, f: 9.8,
        fib: 3.4, sug: 2.4, add_sug: 0.0, sat: 3.4,
        unit: "g", qty: 350.0, lbl: "1 plate (350 g)",
        kind: "Mixed Dish", store: "FAO (Latin American)",
        cuisine: "Latin American", region: "Latin American & Caribbean",
        aliases: "ajiaco,sancocho",
        micros: &[
            ("potassium", 318.0), ("folate", 64.0), ("zinc", 2.25), ("iron", 1.88),
            ("thiamin", 0.28), ("niacin", 2.95), ("vitb12", 0.84), ("vitd", 0.36),
            ("sodium", 442.0)
        ]
    ),
    staple!(
        "Pabellon Criollo (Venezuelan Beef, Beans & Rice)",
        cal: 174, p: 10.8, c: 21.4, f: 5.1,
        fib: 3.2, sug: 3.8, add_sug: 0.0, sat: 1.4,
        unit: "g", qty: 320.0, lbl: "1 plate (320 g)",
        kind: "Mixed Dish", store: "FAO (Latin American)",
        cuisine: "Latin American", region: "Latin American & Caribbean",
        aliases: "pabellón,tequenos,tequeños",
        micros: &[
            ("potassium", 314.0), ("folate", 68.0), ("zinc", 2.38), ("iron", 1.94),
            ("niacin", 2.74), ("vitb6", 0.26), ("magnesium", 42.0), ("sodium", 386.0),
            ("vitb12", 0.96)
        ]
    ),
    staple!(
        "Yerba Mate (Brewed Herbal Infusion)",
        cal: 4, p: 0.2, c: 0.6, f: 0.0,
        fib: 0.0, sug: 0.0, add_sug: 0.0, sat: 0.0,
        unit: "ml", qty: 240.0, lbl: "1 mug (240 ml)",
        kind: "Beverage", store: "FAO (Latin American)",
        cuisine: "Latin American", region: "Latin American & Caribbean",
        aliases: "mate,chimarrao",
        micros: &[
            ("potassium", 36.0), ("magnesium", 6.4), ("manganese", 0.38), ("vitc", 2.4),
            ("niacin", 0.18)
        ]
    ),
    staple!(
        "Chimichurri Sauce (Argentine Herb & Garlic Sauce)",
        cal: 418, p: 1.4, c: 4.8, f: 44.5,
        fib: 1.6, sug: 0.8, add_sug: 0.0, sat: 6.2,
        unit: "ml", qty: 15.0, lbl: "1 tbsp (15 ml)",
        kind: "Condiment", store: "FAO (Latin American)",
        cuisine: "Latin American", region: "Latin American & Caribbean",
        aliases: "chimichurri,argentine chimichurri",
        micros: &[
            ("vitk", 286.0), ("vite", 6.4), ("vitc", 24.8), ("vita", 86.0),
            ("potassium", 142.0), ("iron", 1.48), ("sodium", 495.0), ("folate", 28.0)
        ]
    ),
    staple!(
        "Milanesa / Choripan (Argentine Crispy Cutlet)",
        cal: 268, p: 20.6, c: 15.4, f: 13.8,
        fib: 0.9, sug: 1.1, add_sug: 0.0, sat: 3.8,
        unit: "g", qty: 180.0, lbl: "1 piece (180 g)",
        kind: "Mixed Dish", store: "FAO (Latin American)",
        cuisine: "Latin American", region: "Latin American & Caribbean",
        aliases: "milanesa,choripan,choripán",
        micros: &[
            ("zinc", 3.65), ("vitb12", 1.54), ("niacin", 4.95), ("iron", 2.38),
            ("selenium", 24.4), ("thiamin", 0.24), ("phosphorus", 178.0), ("sodium", 442.0),
            ("potassium", 274.0)
        ]
    ),
    staple!(
        "Jamaican Jerk Chicken (Spiced Grilled Chicken)",
        cal: 186, p: 24.8, c: 3.6, f: 8.1,
        fib: 0.9, sug: 1.8, add_sug: 0.8, sat: 2.1,
        unit: "g", qty: 170.0, lbl: "2 pieces (170 g)",
        kind: "Meat", store: "USDA (Caribbean)",
        cuisine: "Caribbean", region: "Latin American & Caribbean",
        aliases: "jerk chicken,jerk pork",
        micros: &[
            ("niacin", 7.4), ("vitb6", 0.48), ("vitc", 16.4), ("vita", 68.0),
            ("vitk", 22.0), ("manganese", 0.42), ("selenium", 22.8), ("sodium", 518.0),
            ("vitb12", 0.34), ("iron", 1.15)
        ]
    ),
    staple!(
        "Jamaican Rice and Peas (Coconut Kidney Bean Rice)",
        cal: 164, p: 4.4, c: 28.6, f: 3.8,
        fib: 3.6, sug: 1.2, add_sug: 0.0, sat: 3.1,
        unit: "g", qty: 200.0, lbl: "1 bowl (200 g)",
        kind: "Mixed Dish", store: "USDA (Caribbean)",
        cuisine: "Caribbean", region: "Latin American & Caribbean",
        aliases: "rice and peas,arroz con gandules",
        micros: &[
            ("folate", 68.0), ("iron", 1.48), ("selenium", 9.2), ("vitc", 8.6),
            ("vita", 38.0), ("manganese", 0.62), ("magnesium", 36.0), ("sodium", 284.0),
            ("potassium", 235.0)
        ]
    ),
    staple!(
        "Jamaican Beef Patty (Spiced Turmeric Pastry)",
        cal: 318, p: 10.2, c: 31.4, f: 16.8,
        fib: 1.8, sug: 2.4, add_sug: 0.8, sat: 7.4,
        unit: "g", qty: 140.0, lbl: "1 patty (140 g)",
        kind: "Snack", store: "USDA (Caribbean)",
        cuisine: "Caribbean", region: "Latin American & Caribbean",
        aliases: "beef patty,oxtail stew",
        micros: &[
            ("vita", 84.0), ("manganese", 0.68), ("vitc", 9.4), ("vite", 1.42),
            ("iron", 2.34), ("zinc", 2.28), ("thiamin", 0.28), ("sodium", 538.0),
            ("vitb12", 0.92)
        ]
    ),
    staple!(
        "Cuban Ropa Vieja (Braised Shredded Beef)",
        cal: 158, p: 18.6, c: 5.8, f: 6.6,
        fib: 1.4, sug: 2.8, add_sug: 0.0, sat: 2.1,
        unit: "g", qty: 200.0, lbl: "1 bowl (200 g)",
        kind: "Mixed Dish", store: "USDA (Caribbean)",
        cuisine: "Caribbean", region: "Latin American & Caribbean",
        aliases: "ropa vieja,cuban sandwich,cubano",
        micros: &[
            ("zinc", 4.15), ("vitb12", 1.68), ("vitc", 32.0), ("iron", 1.98),
            ("niacin", 4.12), ("vitb6", 0.38), ("potassium", 312.0), ("sodium", 446.0),
            ("selenium", 18.6)
        ]
    ),
    staple!(
        "Puerto Rican Mofongo (Garlicky Mashed Plantains)",
        cal: 218, p: 4.8, c: 31.4, f: 8.6,
        fib: 2.4, sug: 2.2, add_sug: 0.0, sat: 2.6,
        unit: "g", qty: 200.0, lbl: "1 bowl (200 g)",
        kind: "Mixed Dish", store: "USDA (Caribbean)",
        cuisine: "Caribbean", region: "Latin American & Caribbean",
        aliases: "mofongo,pernil",
        micros: &[
            ("potassium", 424.0), ("vitc", 14.8), ("vitb6", 0.29), ("magnesium", 36.0),
            ("vita", 58.0), ("thiamin", 0.16), ("sodium", 412.0), ("vitb12", 0.18)
        ]
    ),
    staple!(
        "Trinidadian Doubles (Curried Chickpeas on Bara)",
        cal: 218, p: 6.8, c: 31.6, f: 7.4,
        fib: 4.8, sug: 2.6, add_sug: 0.6, sat: 1.1,
        unit: "g", qty: 160.0, lbl: "1 piece (160 g)",
        kind: "Mixed Dish", store: "USDA (Caribbean)",
        cuisine: "Caribbean", region: "Latin American & Caribbean",
        aliases: "doubles,caribbean roti",
        micros: &[
            ("folate", 94.0), ("iron", 2.18), ("magnesium", 38.0), ("potassium", 214.0),
            ("manganese", 0.68), ("thiamin", 0.24), ("vite", 1.85), ("sodium", 438.0)
        ]
    ),
    staple!(
        "Haitian Griot & Pikliz (Crispy Citrus Pork)",
        cal: 264, p: 21.8, c: 4.2, f: 17.8,
        fib: 1.1, sug: 1.8, add_sug: 0.0, sat: 6.2,
        unit: "g", qty: 160.0, lbl: "1 plate (160 g)",
        kind: "Mixed Dish", store: "USDA (Caribbean)",
        cuisine: "Caribbean", region: "Latin American & Caribbean",
        aliases: "griot,diri djon djon",
        micros: &[
            ("thiamin", 0.56), ("niacin", 4.95), ("vitb6", 0.38), ("vitc", 18.6),
            ("selenium", 28.4), ("zinc", 2.48), ("potassium", 312.0), ("sodium", 448.0),
            ("vitb12", 0.62)
        ]
    ),

    // =========================================================================
    // F16 (PART C): NORTH AMERICAN & OCEANIAN (15 items — American 10, Australian 5)
    // =========================================================================
    staple!(
        "Beef & Bean Chili (Homestyle)",
        cal: 128, p: 9.4, c: 12.6, f: 4.6,
        fib: 3.4, sug: 2.8, add_sug: 0.4, sat: 1.6,
        unit: "g", qty: 250.0, lbl: "1 bowl (250 g)",
        kind: "Mixed Dish", store: "USDA (American)",
        cuisine: "American", region: "North American & Oceanian",
        aliases: "chili,chili con carne,turkey chili",
        micros: &[
            ("zinc", 2.34), ("iron", 1.86), ("potassium", 312.0), ("folate", 44.0),
            ("vita", 96.0), ("vitc", 11.4), ("niacin", 2.45), ("sodium", 448.0),
            ("vitb12", 0.78)
        ]
    ),
    staple!(
        "Macaroni and Cheese (Baked Stovetop Pasta)",
        cal: 196, p: 8.4, c: 21.6, f: 8.6,
        fib: 1.1, sug: 2.8, add_sug: 0.0, sat: 4.8,
        unit: "g", qty: 220.0, lbl: "1 bowl (220 g)",
        kind: "Mixed Dish", store: "USDA (American)",
        cuisine: "American", region: "North American & Oceanian",
        aliases: "mac and cheese,mac n cheese",
        micros: &[
            ("calcium", 186.0), ("phosphorus", 174.0), ("vita", 98.0), ("riboflavin", 0.24),
            ("selenium", 18.6), ("thiamin", 0.18), ("sodium", 468.0), ("vitb12", 0.34),
            ("vitd", 0.32)
        ]
    ),
    staple!(
        "New England Clam Chowder (Creamy Soup)",
        cal: 96, p: 4.8, c: 9.8, f: 4.2,
        fib: 0.8, sug: 1.6, add_sug: 0.0, sat: 2.2,
        unit: "g", qty: 250.0, lbl: "1 bowl (250 g)",
        kind: "Mixed Dish", store: "USDA (American)",
        cuisine: "American", region: "North American & Oceanian",
        aliases: "clam chowder,new england chowder",
        micros: &[
            ("vitb12", 5.4), ("iron", 1.85), ("selenium", 18.4), ("calcium", 58.0),
            ("potassium", 198.0), ("sodium", 412.0), ("vitd", 0.62), ("phosphorus", 86.0),
            ("iodine", 24.0)
        ]
    ),
    staple!(
        "Louisiana Chicken & Sausage Gumbo",
        cal: 118, p: 8.6, c: 8.8, f: 5.4,
        fib: 1.6, sug: 1.8, add_sug: 0.0, sat: 1.8,
        unit: "g", qty: 280.0, lbl: "1 bowl (280 g)",
        kind: "Mixed Dish", store: "USDA (American)",
        cuisine: "American", region: "North American & Oceanian",
        aliases: "gumbo,jambalaya",
        micros: &[
            ("sodium", 518.0), ("potassium", 214.0), ("vitc", 16.4), ("vitk", 24.0),
            ("niacin", 3.18), ("thiamin", 0.22), ("selenium", 14.6), ("zinc", 1.24),
            ("vitb12", 0.42)
        ]
    ),
    staple!(
        "Hawaiian Ahi Tuna Poke Bowl",
        cal: 156, p: 11.8, c: 18.8, f: 3.8,
        fib: 2.1, sug: 2.8, add_sug: 1.0, sat: 0.7,
        unit: "g", qty: 320.0, lbl: "1 bowl (320 g)",
        kind: "Mixed Dish", store: "USDA (American)",
        cuisine: "American", region: "North American & Oceanian",
        aliases: "poke,poke bowl,ahi poke",
        micros: &[
            ("selenium", 36.4), ("niacin", 6.8), ("vitb12", 1.85), ("vitd", 1.55),
            ("vitb6", 0.44), ("potassium", 286.0), ("iodine", 22.0), ("sodium", 436.0),
            ("folate", 34.0)
        ]
    ),
    staple!(
        "BBQ Pulled Pork (Smoked, Light Sauce)",
        cal: 218, p: 21.4, c: 9.8, f: 10.4,
        fib: 0.4, sug: 7.8, add_sug: 6.4, sat: 3.6,
        unit: "g", qty: 140.0, lbl: "1 piece (140 g)",
        kind: "Mixed Dish", store: "USDA (American)",
        cuisine: "American", region: "North American & Oceanian",
        aliases: "pulled pork,brisket,bbq ribs",
        micros: &[
            ("thiamin", 0.54), ("niacin", 5.2), ("vitb6", 0.42), ("selenium", 31.2),
            ("zinc", 2.85), ("phosphorus", 188.0), ("potassium", 318.0), ("sodium", 612.0),
            ("vitb12", 0.68)
        ]
    ),
    staple!(
        "Cornbread (Southern Baked)",
        cal: 292, p: 6.4, c: 46.8, f: 8.8,
        fib: 2.4, sug: 9.4, add_sug: 7.2, sat: 2.8,
        unit: "g", qty: 65.0, lbl: "1 piece (65 g)",
        kind: "Mixed Dish", store: "USDA (American)",
        cuisine: "American", region: "North American & Oceanian",
        aliases: "hominy grits,grits",
        micros: &[
            ("calcium", 148.0), ("phosphorus", 214.0), ("thiamin", 0.28), ("niacin", 2.24),
            ("folate", 68.0), ("iron", 2.15), ("vita", 72.0), ("sodium", 584.0),
            ("vitb12", 0.24)
        ]
    ),
    staple!(
        "Bagel (Plain, Toasted)",
        cal: 274, p: 10.6, c: 53.8, f: 1.6,
        fib: 2.4, sug: 5.4, add_sug: 3.8, sat: 0.3,
        unit: "g", qty: 95.0, lbl: "1 bagel (95 g)",
        kind: "Grain", store: "USDA (American)",
        cuisine: "American", region: "North American & Oceanian",
        aliases: "bagels,everything bagel",
        micros: &[
            ("thiamin", 0.48), ("niacin", 4.25), ("folate", 108.0), ("selenium", 31.2),
            ("iron", 3.15), ("magnesium", 28.0), ("manganese", 0.56), ("sodium", 442.0)
        ]
    ),
    staple!(
        "Pancakes (Buttermilk, Plain)",
        cal: 228, p: 6.4, c: 28.4, f: 9.8,
        fib: 1.0, sug: 6.4, add_sug: 4.2, sat: 2.4,
        unit: "g", qty: 115.0, lbl: "2 pancakes (115 g)",
        kind: "Mixed Dish", store: "USDA (American)",
        cuisine: "American", region: "North American & Oceanian",
        aliases: "pancake,waffle,french toast",
        micros: &[
            ("calcium", 218.0), ("phosphorus", 158.0), ("riboflavin", 0.28), ("thiamin", 0.21),
            ("folate", 38.0), ("iron", 1.78), ("vitd", 0.52), ("vitb12", 0.24),
            ("sodium", 442.0)
        ]
    ),
    staple!(
        "Classic Beef Cheeseburger (With Bun)",
        cal: 264, p: 14.8, c: 22.8, f: 12.6,
        fib: 1.3, sug: 4.6, add_sug: 2.4, sat: 5.4,
        unit: "g", qty: 180.0, lbl: "1 piece (180 g)",
        kind: "Mixed Dish", store: "USDA (American)",
        cuisine: "American", region: "North American & Oceanian",
        aliases: "cheeseburger,hamburger,burger",
        micros: &[
            ("calcium", 142.0), ("zinc", 2.95), ("vitb12", 1.24), ("iron", 2.18),
            ("niacin", 3.65), ("selenium", 21.4), ("phosphorus", 168.0), ("sodium", 548.0),
            ("folate", 48.0)
        ]
    ),
    staple!(
        "Australian Meat Pie (Beef Mince Pastry)",
        cal: 256, p: 9.8, c: 26.4, f: 12.4,
        fib: 1.6, sug: 1.8, add_sug: 0.4, sat: 5.6,
        unit: "g", qty: 180.0, lbl: "1 piece (180 g)",
        kind: "Mixed Dish", store: "AFCD (Australian)",
        cuisine: "Australian", region: "North American & Oceanian",
        aliases: "aussie meat pie,meat pie,sausage roll",
        micros: &[
            ("zinc", 2.28), ("vitb12", 0.94), ("iron", 1.84), ("niacin", 3.15),
            ("thiamin", 0.21), ("selenium", 16.4), ("phosphorus", 118.0), ("sodium", 482.0),
            ("potassium", 184.0)
        ]
    ),
    staple!(
        "Flat White Coffee (Espresso & Whole Milk)",
        cal: 54, p: 2.8, c: 4.2, f: 2.8,
        fib: 0.0, sug: 4.1, add_sug: 0.0, sat: 1.8,
        unit: "ml", qty: 180.0, lbl: "1 mug (180 ml)",
        kind: "Beverage", store: "AFCD (Australian)",
        cuisine: "Australian", region: "North American & Oceanian",
        aliases: "flat white,cappuccino,cortado",
        micros: &[
            ("calcium", 102.0), ("phosphorus", 78.0), ("potassium", 156.0), ("riboflavin", 0.16),
            ("niacin", 0.54), ("vitb12", 0.36), ("vita", 38.0), ("sodium", 38.0)
        ]
    ),
    staple!(
        "Lamington (Australian Chocolate Coconut Cake)",
        cal: 346, p: 4.6, c: 54.2, f: 12.6,
        fib: 2.2, sug: 34.8, add_sug: 32.0, sat: 8.2,
        unit: "g", qty: 80.0, lbl: "1 piece (80 g)",
        kind: "Sweet", store: "AFCD (Australian)",
        cuisine: "Australian", region: "North American & Oceanian",
        aliases: "pavlova,anzac biscuit",
        micros: &[
            ("calcium", 68.0), ("phosphorus", 98.0), ("iron", 1.42), ("manganese", 0.48),
            ("selenium", 11.4), ("riboflavin", 0.18), ("vita", 76.0), ("vitb12", 0.22),
            ("sodium", 242.0)
        ]
    ),
    staple!(
        "Boiled Taro Root / Poi (Pacific Staple)",
        cal: 138, p: 0.6, c: 33.4, f: 0.2,
        fib: 4.8, sug: 1.2, add_sug: 0.0, sat: 0.0,
        unit: "g", qty: 150.0, lbl: "1 bowl (150 g)",
        kind: "Vegetable", store: "AFCD (Pacific)",
        cuisine: "Australian", region: "North American & Oceanian",
        aliases: "poi,taro,kumara",
        micros: &[
            ("potassium", 448.0), ("vite", 2.85), ("manganese", 0.42), ("vitb6", 0.31),
            ("magnesium", 31.0), ("phosphorus", 72.0), ("copper", 0.19), ("vitc", 5.2),
            ("iron", 0.68)
        ]
    ),
    staple!(
        "Barramundi Fillet (Grilled, Australian)",
        cal: 132, p: 23.4, c: 0.2, f: 3.9,
        fib: 0.0, sug: 0.0, add_sug: 0.0, sat: 1.1,
        unit: "g", qty: 140.0, lbl: "1 fillet (140 g)",
        kind: "Seafood", store: "AFCD (Australian)",
        cuisine: "Australian", region: "North American & Oceanian",
        aliases: "barramundi,grilled snapper",
        micros: &[
            ("selenium", 36.5), ("vitd", 3.4), ("vitb12", 1.95), ("iodine", 28.0),
            ("niacin", 3.85), ("phosphorus", 228.0), ("potassium", 368.0), ("magnesium", 32.0),
            ("iron", 0.42)
        ]
    ),
];
