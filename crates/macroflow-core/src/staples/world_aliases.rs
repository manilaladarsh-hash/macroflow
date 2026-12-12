/// Global NLP meal-parser alias resolution table (Milestone M3).
/// Returns exact canonical staple `name` in `WORLD_STAPLE_FOODS` or `core.rs`.
/// Every mapped key is lowercase, diacritic-folded, single-spaced, disjoint from
/// `parser.rs::resolve_core_alias` and `indian_aliases.rs::resolve_indian_alias`,
/// and verified by unit tests to rank `#1` in `search::search_staples(key, 3)`
/// for 100% strict-CSP JS fallback parity.
pub fn resolve_world_alias(key: &str) -> Option<&'static str> {
    match key {
        // Existing world staples (core.rs)
        "hummus" => Some("Hummus (Classic)"),
        "falafel" => Some("Falafel (Baked)"),
        "guacamole" | "guac" => Some("Guacamole (Fresh)"),
        "fish and chips" => Some("Fish and Chips (Battered Cod, per 100g)"),

        // East Asian
        "fried rice" | "egg fried rice" => Some("Chinese Fried Rice (Egg & Chicken)"),
        "chow mein" | "lo mein" => Some("Chow Mein / Lo Mein (Stir-Fried Noodles)"),
        "dumpling" | "dumplings" | "jiaozi" | "potstickers" => {
            Some("Pork & Chive Dumplings (Jiaozi / Potstickers)")
        }
        "xiaolongbao" | "soup dumplings" => Some("Xiaolongbao (Shanghai Pork Soup Dumplings)"),
        "dim sum" => Some("Shrimp Har Gow & Siu Mai (Dim Sum)"),
        "spring roll" | "spring rolls" => Some("Vegetable Spring Roll (Fried Chinese)"),
        "sesame oil" | "chili crisp" => Some("Sesame Oil / Chili Crisp (Chinese Aromatic Oil)"),
        "sushi" | "nigiri" => Some("Salmon Nigiri Sushi"),
        "california roll" => Some("California Sushi Roll (Maki)"),
        "ramen" | "tonkotsu ramen" => Some("Tonkotsu Ramen (Pork & Egg Noodle Soup)"),
        "udon" => Some("Udon Noodle Soup (Kake Udon)"),
        "miso soup" => Some("Miso Soup (Japanese Tofu & Wakame Broth)"),
        "teriyaki chicken" | "chicken teriyaki" => Some("Chicken Teriyaki (Glazed Grilled Chicken)"),
        "tonkatsu" | "katsu" => Some("Tonkatsu (Japanese Crispy Pork Cutlet)"),
        "gyoza" | "gyozas" => Some("Gyoza (Pan-Fried Japanese Dumplings)"),
        "natto" => Some("Natto (Fermented Soybeans)"),
        "matcha latte" => Some("Matcha Latte (With Milk, Lightly Sweetened)"),
        "bulgogi" => Some("Bulgogi (Korean Marinated Grilled Beef)"),
        "kimbap" | "gimbap" => Some("Kimbap / Gimbap (Korean Seaweed Rice Roll)"),
        "korean fried chicken" => Some("Korean Fried Chicken (Yangnyeom / Soy Garlic)"),
        "boba" | "bubble tea" | "boba tea" => {
            Some("Bubble Tea / Boba Milk Tea (With Tapioca Pearls)")
        }

        // Southeast Asian
        "pad thai" => Some("Pad Thai (Thai Stir-Fried Rice Noodles)"),
        "green curry" => Some("Thai Green Curry with Chicken (Kaeng Khiao Wan)"),
        "tom yum" => Some("Tom Yum Goong (Thai Hot & Sour Shrimp Soup)"),
        "pho" | "pho bo" => Some("Pho Bo (Vietnamese Beef Noodle Soup)"),
        "banh mi" => Some("Banh Mi (Vietnamese Baguette Sandwich)"),
        "nasi goreng" => Some("Nasi Goreng (Indonesian Spiced Fried Rice)"),
        "rendang" => Some("Beef Rendang (Indonesian Slow-Braised Coconut Beef)"),
        "satay" => Some("Chicken Satay with Peanut Sauce (Sate Ayam)"),
        "sambal" => Some("Sambal Oelek (Indonesian Chili Paste)"),
        "nasi lemak" => Some("Nasi Lemak (Malaysian Coconut Rice, Egg & Anchovies)"),
        "laksa" => Some("Laksa (Spicy Coconut Curry Noodle Soup)"),
        "adobo" => Some("Chicken Adobo (Filipino Vinegar-Soy Braise)"),

        // South Asian Neighbors
        "nihari" => Some("Beef Nihari (Pakistani Slow-Cooked Shank Stew)"),
        "seekh kebab" => Some("Seekh Kebab / Chapli Kebab (Spiced Grilled Meat)"),
        "kacchi biryani" => Some("Kacchi Biryani (Bangladeshi Mutton & Potato Biryani)"),
        "kottu roti" => Some("Kottu Roti (Sri Lankan Chopped Flatbread Stir-Fry)"),
        "dal bhat" => Some("Dal Bhat Tarkari (Nepali Lentil, Rice & Veg Meal)"),

        // Middle Eastern, Turkish & Persian
        "shawarma" | "chicken shawarma" => Some("Chicken Shawarma (Levantine Spit-Roasted Chicken)"),
        "pita" | "pitas" | "pita bread" => Some("Pita Bread (Levantine Pocket Flatbread)"),
        "tabbouleh" => Some("Tabbouleh (Parsley, Tomato & Bulgur Salad)"),
        "baba ganoush" => Some("Baba Ganoush (Roasted Eggplant & Tahini Dip)"),
        "tahini" => Some("Tahini (Middle Eastern Sesame Seed Paste)"),
        "manakish" | "zaatar" => Some("Manakish Za'atar (Middle Eastern Thyme Flatbread)"),
        "doner" | "doner kebab" => Some("Doner Kebab (Turkish Spiced Spit-Roasted Meat)"),
        "shakshuka" | "shakshouka" => Some("Shakshuka / Menemen (Eggs in Spiced Tomato Sauce)"),
        "baklava" => Some("Baklava (Pistachio & Walnut Phyllo Pastry)"),
        "ghormeh sabzi" => Some("Ghormeh Sabzi (Persian Herb, Bean & Lamb Stew)"),

        // European
        "pizza" => Some("Pizza Margherita (Neapolitan Thin Crust)"),
        "spaghetti bolognese" => Some("Spaghetti Bolognese (Pasta with Meat Sauce)"),
        "carbonara" => Some("Pasta Carbonara (Guanciale, Egg & Pecorino)"),
        "lasagna" => Some("Beef Lasagna (Baked Pasta with Ricotta)"),
        "risotto" => Some("Mushroom Risotto (Arborio Rice & Parmesan)"),
        "croissant" | "croissants" => Some("Butter Croissant (French Flaky Pastry)"),
        "baguette" => Some("French Baguette (Crusty White Bread)"),
        "crepe" | "crepes" => Some("French Crepe (Plain Thin Pancake)"),
        "paella" => Some("Seafood Paella (Spanish Saffron Rice)"),
        "churro" | "churros" => Some("Churros (Spanish Fried Cinnamon Dough Pastry)"),
        "pastel de nata" => Some("Pastel de Nata (Portuguese Egg Custard Tart)"),
        "greek salad" => Some("Greek Salad (Horiatiki with Feta & Olives)"),
        "kalamata olives" => Some("Kalamata Olives (Cured Greek Olives)"),
        "souvlaki" | "gyro" => Some("Chicken Souvlaki & Gyro (Greek Grilled Meat)"),
        "bratwurst" => Some("Bratwurst (German Grilled Pork Sausage)"),
        "schnitzel" => Some("Wiener Schnitzel (Austrian Crispy Pork Cutlet)"),
        "pretzel" | "pretzels" => Some("Bavarian Soft Pretzel (Laugenbrezel)"),
        "goulash" => Some("Hungarian Goulash (Beef & Paprika Stew)"),
        "cornish pasty" => Some("Cornish Pasty (British Beef & Potato Pastry)"),
        "pierogi" | "pierogis" => Some("Pierogi (Polish Potato & Cheese Dumplings)"),
        "borscht" => Some("Borscht (Ukrainian Beet & Cabbage Soup)"),

        // African
        "jollof" | "jollof rice" => Some("Jollof Rice (West African Spiced Tomato Rice)"),
        "fufu" => Some("Fufu / Pounded Yam (West African Swallow)"),
        "egusi" => Some("Egusi Soup (West African Melon Seed & Greens Stew)"),
        "cassava" => Some("Boiled Cassava / Yam (West African Staple Tuber)"),
        "injera" => Some("Injera (Ethiopian Fermented Teff Flatbread)"),
        "doro wat" => Some("Doro Wat (Ethiopian Spiced Chicken & Egg Stew)"),
        "couscous" => Some("Couscous (Cooked Semolina Grains)"),
        "koshari" => Some("Koshari (Egyptian Lentils, Rice & Pasta Bowl)"),
        "taameya" => Some("Taameya (Egyptian Fava Bean Falafel)"),
        "harissa" => Some("Harissa Paste (North African Chili Spice Paste)"),
        "biltong" => Some("Biltong (South African Air-Dried Spiced Beef)"),

        // Latin American & Caribbean
        "taco" | "tacos" => Some("Carne Asada / Al Pastor Taco (Corn Tortilla)"),
        "burrito" | "burritos" => Some("Chicken / Beef Burrito (Flour Tortilla, Rice & Beans)"),
        "quesadilla" | "quesadillas" => Some("Cheese & Chicken Quesadilla"),
        "enchilada" | "enchiladas" => Some("Chicken Enchiladas (With Red & Green Sauce)"),
        "tamale" | "tamales" => Some("Pork Tamale (Steamed Masa in Corn Husk)"),
        "salsa" => Some("Pico de Gallo / Salsa Roja (Fresh Tomato Salsa)"),
        "pupusa" | "pupusas" => Some("Pupusa (Salvadoran Stuffed Masa Griddle Cake)"),
        "feijoada" => Some("Feijoada (Brazilian Black Bean & Pork Stew)"),
        "pao de queijo" => Some("Pao de Queijo (Brazilian Cheese Bread)"),
        "acai bowl" => Some("Acai Bowl (With Granola & Banana)"),
        "tapioca crepe" => Some("Tapioca Crepe (Brazilian Cassava Flatbread)"),
        "ceviche" => Some("Peruvian Ceviche (Citrus-Cured White Fish)"),
        "empanada" | "empanadas" => Some("Beef Empanada (Baked Savory Pastry)"),
        "arepa" | "arepas" => Some("Arepa (Colombian / Venezuelan Grilled Corn Cake)"),
        "chimichurri" => Some("Chimichurri Sauce (Argentine Herb & Garlic Sauce)"),
        "milanesa" | "choripan" => Some("Milanesa / Choripan (Argentine Crispy Cutlet)"),
        "jerk chicken" => Some("Jamaican Jerk Chicken (Spiced Grilled Chicken)"),
        "doubles" => Some("Trinidadian Doubles (Curried Chickpeas on Bara)"),

        // North American & Oceanian
        "chili" => Some("Beef & Bean Chili (Homestyle)"),
        "mac and cheese" | "mac n cheese" => Some("Macaroni and Cheese (Baked Stovetop Pasta)"),
        "gumbo" => Some("Louisiana Chicken & Sausage Gumbo"),
        "poke" | "poke bowl" => Some("Hawaiian Ahi Tuna Poke Bowl"),
        "bagel" | "bagels" => Some("Bagel (Plain, Toasted)"),
        "pancake" | "pancakes" => Some("Pancakes (Buttermilk, Plain)"),
        "cheeseburger" | "burger" => Some("Classic Beef Cheeseburger (With Bun)"),
        "flat white" => Some("Flat White Coffee (Espresso & Whole Milk)"),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::staples::{all_staple_specs, resolve_indian_alias, WORLD_STAPLE_FOODS};
    use std::collections::{HashMap, HashSet};

    const ALL_MAPPED_WORLD_ALIAS_KEYS: &[&str] = &[
        "hummus", "falafel", "guacamole", "guac", "fish and chips",
        "fried rice", "egg fried rice", "chow mein", "lo mein",
        "dumpling", "dumplings", "jiaozi", "potstickers",
        "xiaolongbao", "soup dumplings", "dim sum",
        "spring roll", "spring rolls", "sesame oil", "chili crisp",
        "sushi", "nigiri", "california roll", "ramen", "tonkotsu ramen",
        "udon", "miso soup", "teriyaki chicken", "chicken teriyaki",
        "tonkatsu", "katsu", "gyoza", "gyozas", "natto", "matcha latte",
        "bulgogi", "kimbap", "gimbap", "korean fried chicken",
        "boba", "bubble tea", "boba tea",
        "pad thai", "green curry", "tom yum", "pho", "pho bo", "banh mi",
        "nasi goreng", "rendang", "satay", "sambal", "nasi lemak", "laksa", "adobo",
        "nihari", "seekh kebab", "kacchi biryani", "kottu roti", "dal bhat",
        "shawarma", "chicken shawarma", "pita", "pitas", "pita bread",
        "tabbouleh", "baba ganoush", "tahini", "manakish", "zaatar",
        "doner", "doner kebab", "shakshuka", "shakshouka", "baklava", "ghormeh sabzi",
        "pizza", "spaghetti bolognese", "carbonara", "lasagna", "risotto",
        "croissant", "croissants", "baguette", "crepe", "crepes",
        "paella", "churro", "churros", "pastel de nata",
        "greek salad", "kalamata olives", "souvlaki", "gyro",
        "bratwurst", "schnitzel", "pretzel", "pretzels", "goulash",
        "cornish pasty", "pierogi", "pierogis", "borscht",
        "jollof", "jollof rice", "fufu", "egusi", "cassava",
        "injera", "doro wat", "couscous", "koshari", "taameya", "harissa", "biltong",
        "taco", "tacos", "burrito", "burritos", "quesadilla", "quesadillas",
        "enchilada", "enchiladas", "tamale", "tamales", "salsa",
        "pupusa", "pupusas", "feijoada", "pao de queijo", "acai bowl",
        "tapioca crepe", "ceviche", "empanada", "empanadas", "arepa", "arepas",
        "chimichurri", "milanesa", "choripan", "jerk chicken", "doubles",
        "chili", "mac and cheese", "mac n cheese", "gumbo", "poke", "poke bowl",
        "bagel", "bagels", "pancake", "pancakes", "cheeseburger", "burger", "flat white",
    ];

    const STRICTLY_VEGAN_WORLD_FOODS: &[&str] = &[
        // East Asian (6)
        "Congee / Jook (Plain Chinese Rice Porridge)",
        "Vegetable Spring Roll (Fried Chinese)",
        "Scallion Pancake (Cong You Bing)",
        "Sesame Oil / Chili Crisp (Chinese Aromatic Oil)",
        "Natto (Fermented Soybeans)",
        "Gochujang (Korean Fermented Chili Paste)",
        // Southeast Asian (2)
        "Mango Sticky Rice (Thai Khao Niao Mamuang)",
        "Sambal Oelek (Indonesian Chili Paste)",
        // South Asian Neighbors (6)
        "Chana Pulao / Sindhi Biryani (Pakistani Rice)",
        "Aloo Bhorta / Begun Bhorta (Bangladeshi Mash)",
        "Pol Sambol (Sri Lankan Spiced Coconut Relish)",
        "Parippu (Sri Lankan Coconut Red Lentil Curry)",
        "Dal Bhat Tarkari (Nepali Lentil, Rice & Veg Meal)",
        "Gundruk & Aloo Tama Soup (Nepali Fermented Greens)",
        // Middle Eastern (13)
        "Pita Bread (Levantine Pocket Flatbread)",
        "Tabbouleh (Parsley, Tomato & Bulgur Salad)",
        "Fattoush (Levantine Toasted Pita & Sumac Salad)",
        "Baba Ganoush (Roasted Eggplant & Tahini Dip)",
        "Tahini (Middle Eastern Sesame Seed Paste)",
        "Foul Mudammas (Spiced Fava Bean Stew)",
        "Mujadara (Lentils, Rice & Crispy Onions)",
        "Manakish Za'atar (Middle Eastern Thyme Flatbread)",
        "Mercimek Corbasi (Turkish Red Lentil Soup)",
        "Dolma / Sarma (Stuffed Grape Leaves with Rice)",
        "Simit (Turkish Sesame Bread Ring)",
        "Lavash / Sangak (Persian Flatbread)",
        "Halva (Middle Eastern Sesame Tahini Sweet)",
        // European (15)
        "Potato Gnocchi (Cooked Italian Dumplings)",
        "Minestrone Soup (Italian Vegetable & Bean Soup)",
        "Focaccia / Ciabatta (Italian Olive Oil Bread)",
        "French Baguette (Crusty White Bread)",
        "Ratatouille (Provencal Stewed Vegetables)",
        "Gazpacho (Andalusian Chilled Tomato Soup)",
        "Patatas Bravas (Spanish Spiced Fried Potatoes)",
        "Churros (Spanish Fried Cinnamon Dough Pastry)",
        "Kalamata Olives (Cured Greek Olives)",
        "Bavarian Soft Pretzel (Laugenbrezel)",
        "Sauerkraut (German Fermented Cabbage)",
        "English Muffin / Crumpet (Toasted)",
        "Borscht (Ukrainian Beet & Cabbage Soup)",
        "Buckwheat Kasha (Cooked Groats)",
        "Nordic Dark Rye Bread (Rugbrod)",
        // African (18)
        "Jollof Rice (West African Spiced Tomato Rice)",
        "Fufu / Pounded Yam (West African Swallow)",
        "Fried Sweet Plantain (Dodo / Kelewele)",
        "Moi Moi (Steamed Black-Eyed Pea Pudding)",
        "Waakye (Ghanaian Rice & Black-Eyed Peas)",
        "Boiled Cassava / Yam (West African Staple Tuber)",
        "Injera (Ethiopian Fermented Teff Flatbread)",
        "Misir Wat (Ethiopian Berbere Red Lentil Stew)",
        "Ugali / Posho / Nshima (East African Maize Porridge)",
        "Sukuma Wiki (Kenyan Braised Collard Greens)",
        "Githeri / Swahili Pilau (East African Maize & Beans)",
        "Mandazi / Sambusa (East African Spiced Pastry)",
        "Couscous (Cooked Semolina Grains)",
        "Harira (Moroccan Tomato, Lentil & Chickpea Soup)",
        "Koshari (Egyptian Lentils, Rice & Pasta Bowl)",
        "Taameya (Egyptian Fava Bean Falafel)",
        "Harissa Paste (North African Chili Spice Paste)",
        "Pap & Chakalaka (Maize Porridge & Spiced Relish)",
        // Latin American & Caribbean (11)
        "Pico de Gallo / Salsa Roja (Fresh Tomato Salsa)",
        "Mexican Rice (Arroz Rojo)",
        "Gallo Pinto (Costa Rican Rice & Beans)",
        "Yuca Frita / Tostones (Fried Cassava & Plantain)",
        "Acai Bowl (With Granola & Banana)",
        "Tapioca Crepe (Brazilian Cassava Flatbread)",
        "Arepa (Colombian / Venezuelan Grilled Corn Cake)",
        "Yerba Mate (Brewed Herbal Infusion)",
        "Chimichurri Sauce (Argentine Herb & Garlic Sauce)",
        "Jamaican Rice and Peas (Coconut Kidney Bean Rice)",
        "Trinidadian Doubles (Curried Chickpeas on Bara)",
        // North American & Oceanian (2)
        "Bagel (Plain, Toasted)",
        "Boiled Taro Root / Poi (Pacific Staple)",
    ];

    #[test]
    fn world_aliases_all_resolve_to_valid_canonical_targets_and_match_search_index() {
        let valid_names: HashSet<&str> = all_staple_specs().map(|s| s.name).collect();

        // Guard forbidden collision keys (M1 extraFoods, M2 Indian locks, core locks)
        for forbidden in [
            "chicken taco",
            "chicken tacos",
            "smorrebrod",
            "falafels",
            "house protein pancakes",
            "tea",
            "roti",
            "dal",
            "biryani",
            "goat curry",
            "chicken curry",
            "momos",
            "samosa",
            "pulao",
            "fish",
        ] {
            assert_eq!(
                resolve_world_alias(forbidden),
                None,
                "forbidden collision key '{}' must not be mapped in resolve_world_alias",
                forbidden
            );
        }

        let mut seen_keys: HashSet<&str> = HashSet::new();
        for &key in ALL_MAPPED_WORLD_ALIAS_KEYS {
            assert!(
                seen_keys.insert(key),
                "duplicate key '{}' in ALL_MAPPED_WORLD_ALIAS_KEYS",
                key
            );
            assert_eq!(
                resolve_indian_alias(key),
                None,
                "world alias key '{}' collides with resolve_indian_alias",
                key
            );
            let target = resolve_world_alias(key).unwrap_or_else(|| {
                panic!("world alias key '{}' missing from resolve_world_alias", key);
            });
            assert!(
                valid_names.contains(target),
                "broken world alias target '{}' for key '{}'",
                target,
                key
            );
            // Strict-CSP fallback parity lock: search_staples(key, 3)[0] MUST equal target.
            let hits = crate::search::search_staples(key, 3);
            let top = hits
                .first()
                .and_then(|v| v.get("name"))
                .and_then(|v| v.as_str())
                .unwrap_or("");
            assert_eq!(
                top, target,
                "fallback parity mismatch for world alias '{}': resolve_world_alias='{}' vs search_staples[0]='{}'",
                key, target, top
            );
        }
    }

    #[test]
    fn world_catalog_breadth_and_regions() {
        assert!(
            WORLD_STAPLE_FOODS.len() >= 240,
            "expected >= 240 world staples, got {}",
            WORLD_STAPLE_FOODS.len()
        );
        assert_eq!(WORLD_STAPLE_FOODS.len(), 250);

        let mut by_region: HashMap<&str, usize> = HashMap::new();
        for spec in WORLD_STAPLE_FOODS {
            assert_ne!(
                spec.region, "Indian",
                "world.rs must never use region == 'Indian' (found on {})",
                spec.name
            );
            assert_ne!(
                spec.region, "Global Staple",
                "world.rs must never use region == 'Global Staple' (found on {})",
                spec.name
            );
            assert!(
                !spec.cuisine.is_empty(),
                "empty cuisine on world staple {}",
                spec.name
            );
            *by_region.entry(spec.region).or_insert(0) += 1;
        }

        assert_eq!(by_region.get("East Asian").copied().unwrap_or(0), 44);
        assert_eq!(by_region.get("Southeast Asian").copied().unwrap_or(0), 32);
        assert_eq!(by_region.get("South Asian").copied().unwrap_or(0), 16);
        assert_eq!(by_region.get("Middle Eastern").copied().unwrap_or(0), 28);
        assert_eq!(by_region.get("European").copied().unwrap_or(0), 47);
        assert_eq!(by_region.get("African").copied().unwrap_or(0), 30);
        assert_eq!(
            by_region
                .get("Latin American & Caribbean")
                .copied()
                .unwrap_or(0),
            38
        );
        assert_eq!(
            by_region
                .get("North American & Oceanian")
                .copied()
                .unwrap_or(0),
            15
        );

        let total_all = all_staple_specs().count();
        assert_eq!(total_all, 582);
    }

    #[test]
    fn world_signature_micronutrient_authenticity_and_advisor_ceilings() {
        let find = |name: &str| {
            WORLD_STAPLE_FOODS
                .iter()
                .find(|s| s.name == name)
                .unwrap_or_else(|| panic!("missing world staple '{}'", name))
        };
        let micro = |name: &str, key: &str| -> f64 {
            find(name)
                .micros
                .iter()
                .find(|(k, _)| *k == key)
                .map(|(_, v)| *v)
                .unwrap_or(0.0)
        };

        // Hallmark biological micronutrient checks
        assert!(micro("Natto (Fermented Soybeans)", "vitk") >= 550.0);
        assert!(micro("Natto (Fermented Soybeans)", "iron") <= 3.5);
        assert_eq!(micro("Natto (Fermented Soybeans)", "vitb12"), 0.0);
        assert_eq!(micro("Natto (Fermented Soybeans)", "vitd"), 0.0);

        let biltong = find("Biltong (South African Air-Dried Spiced Beef)");
        assert!(biltong.protein >= 50.0);
        assert_eq!(biltong.food_type, "Snack");
        assert!(micro(biltong.name, "iron") >= 5.5);
        assert!(micro(biltong.name, "zinc") >= 8.0);
        assert!(micro(biltong.name, "vitb12") >= 3.5);

        assert!(micro("Tahini (Middle Eastern Sesame Seed Paste)", "calcium") >= 400.0);
        assert!(micro("Tahini (Middle Eastern Sesame Seed Paste)", "iron") >= 8.0);
        assert!(micro("Tahini (Middle Eastern Sesame Seed Paste)", "copper") >= 1.4);

        assert!(micro("Injera (Ethiopian Fermented Teff Flatbread)", "iron") <= 3.2);
        assert!(micro("Injera (Ethiopian Fermented Teff Flatbread)", "manganese") >= 2.0);

        assert!(micro("Shorshe Ilish (Bangladeshi Hilsa in Mustard Sauce)", "vitb12") >= 3.5);
        assert!(micro("Shorshe Ilish (Bangladeshi Hilsa in Mustard Sauce)", "vitd") >= 6.0);

        assert!(micro("Tabbouleh (Parsley, Tomato & Bulgur Salad)", "vitk") >= 350.0);
        assert!(micro("Tabbouleh (Parsley, Tomato & Bulgur Salad)", "vitc") >= 30.0);

        assert!(micro("Sauerkraut (German Fermented Cabbage)", "vitc") >= 12.0);
        assert!(micro("Sauerkraut (German Fermented Cabbage)", "sodium") >= 500.0);

        assert!(micro("Kalamata Olives (Cured Greek Olives)", "vite") >= 3.0);
        assert!(micro("Kalamata Olives (Cured Greek Olives)", "sodium") >= 1200.0);

        assert!(micro("Barramundi Fillet (Grilled, Australian)", "vitd") >= 2.5);
        assert!(micro("Barramundi Fillet (Grilled, Australian)", "vitb12") >= 1.5);
        assert!(micro("Barramundi Fillet (Grilled, Australian)", "selenium") >= 30.0);

        // Strictly plant-based / vegan world foods MUST have ZERO vitb12 and ZERO vitd
        assert_eq!(STRICTLY_VEGAN_WORLD_FOODS.len(), 73);
        for &name in STRICTLY_VEGAN_WORLD_FOODS {
            assert_eq!(
                micro(name, "vitb12"),
                0.0,
                "strictly plant-based food '{}' must not contain vitb12",
                name
            );
            assert_eq!(
                micro(name, "vitd"),
                0.0,
                "strictly plant-based food '{}' must not contain vitd",
                name
            );
        }

        // Advisor lock math check: no whole-food world staple may exceed Dark Chocolate's
        // iron (5.0456) or copper (0.7505) advisor rank scores.
        let excluded_types: HashSet<&str> = [
            "Condiment",
            "Fats/Oils",
            "Mixed Dish",
            "Supplement",
            "Snack",
            "Sweet",
            "Beverage",
        ]
        .into_iter()
        .collect();
        for spec in WORLD_STAPLE_FOODS {
            if excluded_types.contains(spec.food_type) || spec.added_sugar > 10.0 {
                continue;
            }
            let q = if spec.food_type == "Nuts/Seeds" {
                spec.serving_quantity.clamp(15.0, 32.0)
            } else {
                spec.serving_quantity.clamp(28.0, 240.0)
            };
            let mult = 0.008 * q + 0.20;
            let iron_score = micro(spec.name, "iron") * mult;
            let copper_score = micro(spec.name, "copper") * mult;
            assert!(
                iron_score < 5.00,
                "advisor-eligible world staple '{}' iron score {:.4} threatens Dark Chocolate lock (5.0456)",
                spec.name,
                iron_score
            );
            assert!(
                copper_score < 0.72,
                "advisor-eligible world staple '{}' copper score {:.4} threatens Dark Chocolate lock (0.7505)",
                spec.name,
                copper_score
            );
        }
    }
}
