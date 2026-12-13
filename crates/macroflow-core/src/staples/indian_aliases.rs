/// Indian NLP meal-parser alias resolution table.
/// Input `key` is already lowercase, diacritic-folded, single-spaced, and outer-trimmed
/// by `parser::match_food_item`.
///
/// Returns the exact canonical staple `name` present in `INDIAN_STAPLE_FOODS` or `core.rs`.
///
/// Intentional omissions (preserving M1 `extraFoods` & WASM/fallback parity contracts):
/// - Do NOT map `"rotis"`, `"idlis"`, bare `"ladoo"`, bare `"lassi"`, or bare `"tikka"`.
pub fn resolve_indian_alias(key: &str) -> Option<&'static str> {
    match key {
        // Legacy IFCDB Indian staples (core.rs)
        "dal" | "daal" | "dhal" | "dahl" | "yellow dal" => Some("Dal (Cooked Yellow Lentils)"),
        "paneer" | "indian cottage cheese" | "chhena" => Some("Paneer (Indian Cheese)"),
        "naan" | "naans" | "nan" | "plain naan" => Some("Naan Bread"),
        "chawal" | "bhat" | "steamed basmati" => Some("Basmati Rice (Cooked)"),

        // F9: North Indian, Punjabi & Mughlai
        "roti" | "chapati" | "chapatis" | "chapatti" | "phulka" | "phulkas" | "fulka" | "rotli" => {
            Some("Roti / Chapati (Whole Wheat)")
        }
        "ghee roti" | "butter roti" | "ghee chapati" | "ghee phulka" => {
            Some("Ghee Roti / Butter Chapati (Whole Wheat)")
        }
        "tandoori roti" | "tandoor roti" => Some("Tandoori Roti (Clay-Oven Whole Wheat)"),
        "paratha" | "parathas" | "plain paratha" | "parantha" | "tawa paratha"
        | "lachha paratha" => Some("Plain Paratha (Whole Wheat Tawa)"),
        "aloo paratha" | "alu paratha" | "potato paratha" | "aloo parantha" => {
            Some("Aloo Paratha (Potato-Stuffed Flatbread)")
        }
        "paneer paratha" | "paneer parantha" => Some("Paneer Paratha (Stuffed Flatbread)"),
        "gobi paratha" | "gobhi paratha" | "cauliflower paratha" => {
            Some("Gobi Paratha (Cauliflower-Stuffed Flatbread)")
        }
        "methi paratha" | "fenugreek paratha" => Some("Methi Paratha (Fenugreek Flatbread)"),
        "butter naan" | "butter nan" => Some("Butter Naan (Tandoori Flatbread)"),
        "garlic naan" | "garlic nan" | "garlic butter naan" => {
            Some("Garlic Naan (Tandoori Butter Flatbread)")
        }
        "kulcha" | "amritsari kulcha" | "aloo kulcha" => {
            Some("Amritsari Kulcha (Stuffed Tandoori Bread)")
        }
        "poori" | "pooris" | "puri" | "puris" => {
            Some("Poori / Puri (Deep-Fried Whole Wheat Bread)")
        }
        "bhatura" | "bhature" | "bhaturas" => Some("Bhatura (Leavened Deep-Fried Bread)"),
        "makki di roti" | "makki roti" | "corn roti" => {
            Some("Makki di Roti (Punjabi Cornmeal Flatbread)")
        }
        "dal tadka" | "daal tadka" | "dal fry" | "dhal fry" | "toor dal fry" => {
            Some("Dal Tadka / Dal Fry (Tempered Yellow Lentils)")
        }
        "dal makhani" | "daal makhani" | "ma ki dal" => Some("Dal Makhani (Creamy Black Lentils)"),
        "rajma" | "rajma masala" | "rajmah" | "punjabi rajma" => {
            Some("Rajma Masala (Red Kidney Bean Curry)")
        }
        "chole" | "chhole" | "chana masala" | "channa masala" | "pindi chole" => {
            Some("Chole / Chana Masala (Chickpea Curry)")
        }
        "kala chana" | "kala chana curry" | "black chana" => {
            Some("Kala Chana Curry (Black Chickpea Gravy)")
        }
        "palak paneer" | "saag paneer" | "spinach paneer" => {
            Some("Palak Paneer (Spinach & Paneer Curry)")
        }
        "paneer butter masala" | "paneer makhani" | "butter paneer" => {
            Some("Paneer Butter Masala (Creamy Tomato Curry)")
        }
        "shahi paneer" => Some("Shahi Paneer (Cashew Cream Paneer Curry)"),
        "matar paneer" | "mutter paneer" => Some("Matar Paneer (Peas & Paneer Curry)"),
        "kadai paneer" | "karahi paneer" | "kadhai paneer" => {
            Some("Kadai Paneer (Spiced Bell Pepper Paneer)")
        }
        "paneer tikka" | "tandoori paneer" | "grilled paneer" => {
            Some("Paneer Tikka (Tandoori Grilled)")
        }
        "paneer bhurji" | "scrambled paneer" => Some("Paneer Bhurji (Spiced Scrambled Paneer)"),
        "malai kofta" => Some("Malai Kofta (Paneer-Potato Dumplings in Gravy)"),
        "butter chicken" | "murgh makhani" | "chicken makhani" => {
            Some("Butter Chicken (Murgh Makhani)")
        }
        "chicken tikka masala" | "tikka masala" => {
            Some("Chicken Tikka Masala (Creamy Spiced Curry)")
        }
        "tandoori chicken" | "chicken tikka" | "murgh tandoori" => {
            Some("Tandoori Chicken (Roasted Spiced, Edible)")
        }
        "chicken curry" | "homestyle chicken curry" | "murgh curry" => {
            Some("Homestyle Chicken Curry (North Indian)")
        }
        "rogan josh" | "mutton rogan josh" | "mutton curry" | "lamb curry" | "goat curry" => {
            Some("Mutton Rogan Josh (Kashmiri Lamb Curry)")
        }
        "keema matar" | "kheema matar" | "mutton keema" => {
            Some("Keema Matar (Spiced Minced Mutton & Peas)")
        }
        "egg curry" | "anda curry" | "anda masala" => Some("Egg Curry (Anda Masala Gravy)"),
        "egg bhurji" | "anda bhurji" => Some("Egg Bhurji (Indian Spiced Scrambled Eggs)"),
        "biryani" | "biriyani" | "chicken biryani" | "murgh biryani" => {
            Some("Chicken Biryani (North Indian / Lucknowi)")
        }
        "veg pulao" | "vegetable pulao" | "veg biryani" | "pulao" => {
            Some("Vegetable Pulao / Veg Biryani")
        }
        "jeera rice" | "zeera rice" | "cumin rice" => Some("Jeera Rice (Cumin Basmati Rice)"),
        "kadhi" | "kadhi pakora" | "punjabi kadhi" => {
            Some("Kadhi Pakora (Spiced Yogurt Gram-Flour Curry)")
        }
        "sarson ka saag" | "saag" => Some("Sarson ka Saag (Punjabi Mustard Greens)"),
        "aloo gobi" | "alu gobhi" | "aloo gobhi" => Some("Aloo Gobi (Potato & Cauliflower Sabzi)"),
        "bhindi masala" | "bhindi fry" | "okra curry" | "ladyfinger" => {
            Some("Bhindi Masala (Spiced Okra Sabzi)")
        }
        "baingan bharta" | "baigan bharta" => Some("Baingan Bharta (Roasted Eggplant Mash)"),
        "raita" | "cucumber raita" | "kheera raita" => {
            Some("Cucumber Raita (Kheera Spiced Yogurt)")
        }
        "boondi raita" => Some("Boondi Raita (Spiced Yogurt with Gram Pearls)"),

        // F10: South Indian
        "idli" | "idly" | "steamed idli" => Some("Idli (Steamed Rice Cake)"),
        "rava idli" | "sooji idli" => Some("Rava Idli (Steamed Semolina Cake)"),
        "dosa" | "dosas" | "dosai" | "dosais" | "plain dosa" | "sada dosa" => {
            Some("Plain Dosa (Fermented Rice-Lentil Crepe)")
        }
        "masala dosa" | "masala dosai" => Some("Masala Dosa (Potato-Stuffed Crepe)"),
        "rava dosa" | "sooji dosa" => Some("Rava Dosa (Crispy Semolina Crepe)"),
        "pesarattu" | "moong dal dosa" => Some("Pesarattu (Green Moong Dal Dosa)"),
        "uttapam" | "uthappam" | "onion uttapam" => {
            Some("Uttapam (Thick Vegetable Lentil Pancake)")
        }
        "medu vada" | "medhu vadai" | "uzhunnu vada" | "vada" | "vadas" => {
            Some("Medu Vada (Crispy Urad Dal Donut)")
        }
        "sambar" | "sambhar" => Some("Sambar (Lentil & Vegetable Tamarind Stew)"),
        "rasam" | "pepper rasam" | "tomato rasam" => Some("Rasam (Spiced Tamarind Tomato Soup)"),
        "upma" | "rava upma" | "uppuma" | "sooji upma" => {
            Some("Rava Upma (Savory Semolina Porridge)")
        }
        "pongal" | "ven pongal" | "khara pongal" => {
            Some("Ven Pongal (Savory Ghee Rice & Moong Dal)")
        }
        "appam" | "palappam" => Some("Appam (Fermented Rice & Coconut Hopper)"),
        "puttu" | "kerala puttu" => Some("Puttu (Steamed Rice & Coconut Cylinder)"),
        "malabar parotta" | "kerala parotta" | "porotta" | "porottas" => {
            Some("Malabar Parotta (Flaky Layered Flatbread)")
        }
        "curd rice" | "thayir sadam" => Some("Curd Rice (Thayir Sadam / Yogurt Rice)"),
        "lemon rice" | "chitranna" => Some("Lemon Rice (Chitranna / Citrus Tempered Rice)"),
        "tamarind rice" | "puliyogare" | "pulihora" => {
            Some("Tamarind Rice (Puliyogare / Pulihora)")
        }
        "bisi bele bath" | "bisibelebath" | "sambar rice" => {
            Some("Bisi Bele Bath (Karnataka Spiced Rice & Lentils)")
        }
        "hyderabadi biryani" | "hyderabadi chicken biryani" | "dum biryani" => {
            Some("Hyderabadi Chicken Dum Biryani")
        }
        "chicken 65" => Some("Chicken 65 (Spicy Fried South Indian Chicken)"),
        "ragi mudde" | "ragi ball" => Some("Ragi Mudde (Steamed Finger Millet Ball)"),
        "coconut chutney" | "nariyal chutney" => Some("Coconut Chutney (South Indian Fresh)"),
        "filter coffee" | "kaapi" => Some("South Indian Filter Coffee (With Milk & Sugar)"),

        // F11: West, East & Northeast Indian
        "poha" | "kanda poha" | "pohe" | "batata poha" => {
            Some("Kanda Poha (Flattened Rice with Onion & Peanuts)")
        }
        "vada pav" | "wada pav" => Some("Vada Pav (Spiced Potato Fritter in Bun)"),
        "pav bhaji" | "pao bhaji" => Some("Pav Bhaji (Spiced Vegetable Mash & Buttered Pav)"),
        "misal pav" => Some("Misal Pav (Spiced Moth Bean Curry with Pav)"),
        "sabudana khichdi" | "sago khichdi" => {
            Some("Sabudana Khichdi (Tapioca Pearls & Peanuts)")
        }
        "dhokla" | "dhoklas" | "khaman dhokla" | "khaman" => {
            Some("Khaman Dhokla (Steamed Chickpea Flour Cake)")
        }
        "thepla" | "theplas" | "methi thepla" => {
            Some("Methi Thepla (Gujarati Fenugreek Flatbread)")
        }
        "bhakri" | "jowar roti" | "bajra roti" => Some("Bhakri (Jowar / Bajra Millet Flatbread)"),
        "pork vindaloo" | "goan pork vindaloo" => {
            Some("Goan Pork Vindaloo (Tangy Spiced Pork Curry)")
        }
        "khichdi" | "khichuri" | "dal khichdi" | "moong dal khichdi" => {
            Some("Khichdi / Moong Dal Khichuri (Rice & Lentils)")
        }
        "litti chokha" | "litti" => Some("Litti Chokha (Bihari Roasted Sattu Dough & Mash)"),
        "macher jhol" | "bengali fish curry" => Some("Macher Jhol (Bengali Fish & Potato Curry)"),
        "momos" | "veg momo" | "veg momos" | "steamed momos" => {
            Some("Steamed Veg Momos (Himalayan Vegetable Dumplings)")
        }
        "chicken momo" | "chicken momos" => {
            Some("Steamed Chicken Momos (Himalayan Meat Dumplings)")
        }

        // F12: Street Food, Chaat, Staples, Millets, Mithai, Beverages, Dairy & Condiments
        "samosa" | "samosas" | "aloo samosa" => Some("Samosa (Potato & Pea Fried Pastry)"),
        "pani puri" | "golgappa" | "puchka" | "phuchka" | "panipuri" => {
            Some("Pani Puri / Golgappa (Spiced Water & Filling)")
        }
        "bhel puri" | "bhelpuri" => Some("Bhel Puri (Puffed Rice Chaat)"),
        "chole bhature" | "chhole bhature" => Some("Chole Bhature (Chickpea Curry & Fried Bread)"),
        "dahi vada" | "dahi bhalla" => {
            Some("Dahi Vada / Dahi Bhalla (Lentil Dumplings in Curd)")
        }
        "pakora" | "pakoras" | "onion pakora" | "bhajiya" | "bhajiyas" | "pakoda" | "pakodas" => {
            Some("Onion / Vegetable Pakora (Gram Flour Fritter)")
        }
        "kachori" | "kachoris" | "dal kachori" => Some("Kachori (Spiced Lentil Fried Pastry)"),
        "besan chilla" | "besan cheela" | "chilla" => {
            Some("Besan Chilla (Savory Chickpea Flour Pancake)")
        }
        "soya chunks" | "nutrela" | "meal maker" => {
            Some("Soya Chunks / Textured Soy Protein (Dry)")
        }
        "roasted chana" | "bhuna chana" => Some("Roasted Chana (Dry Roasted Bengal Gram)"),
        "roasted makhana" | "makhana" | "fox nuts" => {
            Some("Roasted Makhana (Fox Nuts, Lightly Ghee-Roasted)")
        }
        "roasted papad" | "papad" | "papads" | "papadam" | "appalam" => {
            Some("Roasted Papad (Urad Dal Crisp Wafer)")
        }
        "gulab jamun" | "gulab jamuns" | "kala jamun" => {
            Some("Gulab Jamun (Milk Solid Dumpling in Syrup)")
        }
        "jalebi" | "jalebis" | "imarti" => Some("Jalebi (Crispy Fried Saffron Syrup Spiral)"),
        "rasgulla" | "rasgullas" | "roshogolla" => Some("Rasgulla (Spongy Chhena Ball in Syrup)"),
        "rasmalai" | "ras malai" => Some("Rasmalai (Chhena Patties in Saffron Milk)"),
        "kheer" | "rice kheer" | "payasam" => Some("Rice Kheer / Payasam (Indian Rice Pudding)"),
        "gajar ka halwa" | "gajar halwa" | "carrot halwa" => {
            Some("Gajar ka Halwa (Carrot Milk & Ghee Pudding)")
        }
        "laddu" | "besan laddu" | "boondi ladoo" => Some("Besan / Motichoor Ladoo (Indian Sweet)"),
        "kaju katli" | "kaju barfi" | "barfi" | "peda" | "pedas" => {
            Some("Kaju Katli / Milk Barfi (Cashew Fudge)")
        }
        "bhujia" | "aloo bhujia" => Some("Bhujia / Namkeen Sev (Spiced Chickpea Noodles)"),
        "chai" | "masala chai" | "indian tea" | "adrak chai" => {
            Some("Masala Chai (Spiced Milk Tea, Sweetened)")
        }
        "unsweetened chai" | "unsweetened masala chai" | "sugar free chai" => {
            Some("Unsweetened Masala Chai (Spiced Milk Tea)")
        }
        "sweet lassi" | "punjabi lassi" => Some("Sweet Lassi (Punjabi Yogurt Drink)"),
        "mango lassi" | "aam lassi" => Some("Mango Lassi (Sweet Mango Yogurt Drink)"),
        "salted lassi" | "namkeen lassi" => Some("Salted Lassi (Spiced Namkeen Yogurt Drink)"),
        "chaas" | "chhaas" | "masala buttermilk" | "mattha" => {
            Some("Chaas / Masala Buttermilk (Spiced Curd Drink)")
        }
        "nimbu pani" | "shikanji" | "jaljeera" => Some("Nimbu Pani / Shikanji (Spiced Limeade)"),
        "haldi doodh" | "golden milk" | "turmeric milk" => {
            Some("Haldi Doodh (Golden Turmeric Milk)")
        }
        "dahi" | "curd" | "indian curd" | "indian yogurt" => Some("Dahi (Plain Indian Curd)"),
        "ghee" | "desi ghee" | "clarified butter" => Some("Ghee (Clarified Butter)"),
        "buffalo milk" | "doodh" => Some("Buffalo Milk (Whole, Full Cream)"),
        "green chutney" | "mint chutney" | "hari chutney" | "pudina chutney" => {
            Some("Mint-Coriander Chutney (Hari Chutney)")
        }
        "tamarind chutney" | "imli chutney" | "sweet chutney" => {
            Some("Tamarind Chutney (Imli Meethi Chutney)")
        }
        "achaar" | "achar" | "mango pickle" => Some("Indian Mango / Mixed Pickle (Achaar)"),
        "jaggery" | "gur" | "gud" | "bellam" => Some("Jaggery (Gur / Unrefined Cane Sugar)"),
        "atta" | "whole wheat atta" | "chapati flour" => {
            Some("Whole Wheat Atta (Chakki Flour, Dry)")
        }
        "besan" | "gram flour" => Some("Besan (Chickpea / Gram Flour, Dry)"),
        "ragi" | "ragi flour" | "finger millet" => Some("Ragi (Finger Millet, Dry)"),
        "jowar" | "jowar flour" | "sorghum" => Some("Jowar (Sorghum Millet, Dry)"),
        "bajra" | "bajra flour" | "pearl millet" => Some("Bajra (Pearl Millet, Dry)"),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::staples::{all_staple_specs, INDIAN_STAPLE_FOODS};
    use std::collections::{HashMap, HashSet};

    const ALL_MAPPED_ALIAS_KEYS: &[&str] = &[
        "dal", "daal", "dhal", "dahl", "yellow dal",
        "paneer", "indian cottage cheese", "chhena",
        "naan", "naans", "nan", "plain naan",
        "chawal", "bhat", "steamed basmati",
        "roti", "chapati", "chapatis", "chapatti", "phulka", "phulkas", "fulka", "rotli",
        "ghee roti", "butter roti", "ghee chapati", "ghee phulka",
        "tandoori roti", "tandoor roti",
        "paratha", "parathas", "plain paratha", "parantha", "tawa paratha", "lachha paratha",
        "aloo paratha", "alu paratha", "potato paratha", "aloo parantha",
        "paneer paratha", "paneer parantha",
        "gobi paratha", "gobhi paratha", "cauliflower paratha",
        "methi paratha", "fenugreek paratha",
        "butter naan", "butter nan",
        "garlic naan", "garlic nan", "garlic butter naan",
        "kulcha", "amritsari kulcha", "aloo kulcha",
        "poori", "pooris", "puri", "puris",
        "bhatura", "bhature", "bhaturas",
        "makki di roti", "makki roti", "corn roti",
        "dal tadka", "daal tadka", "dal fry", "dhal fry", "toor dal fry",
        "dal makhani", "daal makhani", "ma ki dal",
        "rajma", "rajma masala", "rajmah", "punjabi rajma",
        "chole", "chhole", "chana masala", "channa masala", "pindi chole",
        "kala chana", "kala chana curry", "black chana",
        "palak paneer", "saag paneer", "spinach paneer",
        "paneer butter masala", "paneer makhani", "butter paneer",
        "shahi paneer",
        "matar paneer", "mutter paneer",
        "kadai paneer", "karahi paneer", "kadhai paneer",
        "paneer tikka", "tandoori paneer", "grilled paneer",
        "paneer bhurji", "scrambled paneer",
        "malai kofta",
        "butter chicken", "murgh makhani", "chicken makhani",
        "chicken tikka masala", "tikka masala",
        "tandoori chicken", "chicken tikka", "murgh tandoori",
        "chicken curry", "homestyle chicken curry", "murgh curry",
        "rogan josh", "mutton rogan josh", "mutton curry", "lamb curry", "goat curry",
        "keema matar", "kheema matar", "mutton keema",
        "egg curry", "anda curry", "anda masala",
        "egg bhurji", "anda bhurji",
        "biryani", "biriyani", "chicken biryani", "murgh biryani",
        "veg pulao", "vegetable pulao", "veg biryani", "pulao",
        "jeera rice", "zeera rice", "cumin rice",
        "kadhi", "kadhi pakora", "punjabi kadhi",
        "sarson ka saag", "saag",
        "aloo gobi", "alu gobhi", "aloo gobhi",
        "bhindi masala", "bhindi fry", "okra curry", "ladyfinger",
        "baingan bharta", "baigan bharta",
        "raita", "cucumber raita", "kheera raita",
        "boondi raita",
        "idli", "idly", "steamed idli",
        "rava idli", "sooji idli",
        "dosa", "dosas", "dosai", "dosais", "plain dosa", "sada dosa",
        "masala dosa", "masala dosai",
        "rava dosa", "sooji dosa",
        "pesarattu", "moong dal dosa",
        "uttapam", "uthappam", "onion uttapam",
        "medu vada", "medhu vadai", "uzhunnu vada", "vada", "vadas",
        "sambar", "sambhar",
        "rasam", "pepper rasam", "tomato rasam",
        "upma", "rava upma", "uppuma", "sooji upma",
        "pongal", "ven pongal", "khara pongal",
        "appam", "palappam",
        "puttu", "kerala puttu",
        "malabar parotta", "kerala parotta", "porotta", "porottas",
        "curd rice", "thayir sadam",
        "lemon rice", "chitranna",
        "tamarind rice", "puliyogare", "pulihora",
        "bisi bele bath", "bisibelebath", "sambar rice",
        "hyderabadi biryani", "hyderabadi chicken biryani", "dum biryani",
        "chicken 65",
        "ragi mudde", "ragi ball",
        "coconut chutney", "nariyal chutney",
        "filter coffee", "kaapi",
        "poha", "kanda poha", "pohe", "batata poha",
        "vada pav", "wada pav",
        "pav bhaji", "pao bhaji",
        "misal pav",
        "sabudana khichdi", "sago khichdi",
        "dhokla", "dhoklas", "khaman dhokla", "khaman",
        "thepla", "theplas", "methi thepla",
        "bhakri", "jowar roti", "bajra roti",
        "pork vindaloo", "goan pork vindaloo",
        "khichdi", "khichuri", "dal khichdi", "moong dal khichdi",
        "litti chokha", "litti",
        "macher jhol", "bengali fish curry",
        "momos", "veg momo", "veg momos", "steamed momos",
        "chicken momo", "chicken momos",
        "samosa", "samosas", "aloo samosa",
        "pani puri", "golgappa", "puchka", "phuchka", "panipuri",
        "bhel puri", "bhelpuri",
        "chole bhature", "chhole bhature",
        "dahi vada", "dahi bhalla",
        "pakora", "pakoras", "onion pakora", "bhajiya", "bhajiyas", "pakoda", "pakodas",
        "kachori", "kachoris", "dal kachori",
        "besan chilla", "besan cheela", "chilla",
        "soya chunks", "nutrela", "meal maker",
        "roasted chana", "bhuna chana",
        "roasted makhana", "makhana", "fox nuts",
        "roasted papad", "papad", "papads", "papadam", "appalam",
        "gulab jamun", "gulab jamuns", "kala jamun",
        "jalebi", "jalebis", "imarti",
        "rasgulla", "rasgullas", "roshogolla",
        "rasmalai", "ras malai",
        "kheer", "rice kheer", "payasam",
        "gajar ka halwa", "gajar halwa", "carrot halwa",
        "laddu", "besan laddu", "boondi ladoo",
        "kaju katli", "kaju barfi", "barfi", "peda", "pedas",
        "bhujia", "aloo bhujia",
        "chai", "masala chai", "indian tea", "adrak chai",
        "unsweetened chai", "unsweetened masala chai", "sugar free chai",
        "sweet lassi", "punjabi lassi",
        "mango lassi", "aam lassi",
        "salted lassi", "namkeen lassi",
        "chaas", "chhaas", "masala buttermilk", "mattha",
        "nimbu pani", "shikanji", "jaljeera",
        "haldi doodh", "golden milk", "turmeric milk",
        "dahi", "curd", "indian curd", "indian yogurt",
        "ghee", "desi ghee", "clarified butter",
        "buffalo milk", "doodh",
        "green chutney", "mint chutney", "hari chutney", "pudina chutney",
        "tamarind chutney", "imli chutney", "sweet chutney",
        "achaar", "achar", "mango pickle",
        "jaggery", "gur", "gud", "bellam",
        "atta", "whole wheat atta", "chapati flour",
        "besan", "gram flour",
        "ragi", "ragi flour", "finger millet",
        "jowar", "jowar flour", "sorghum",
        "bajra", "bajra flour", "pearl millet",
    ];

    #[test]
    fn indian_aliases_all_resolve_to_valid_canonical_targets_and_match_search_index() {
        let valid_names: HashSet<&str> = all_staple_specs().map(|s| s.name).collect();

        // Guard forbidden bare keys (M1 extraFoods & parity locks)
        for forbidden in ["rotis", "idlis", "ladoo", "lassi", "tikka"] {
            assert_eq!(
                resolve_indian_alias(forbidden),
                None,
                "forbidden collision key '{}' must not be mapped in resolve_indian_alias",
                forbidden
            );
        }

        for &key in ALL_MAPPED_ALIAS_KEYS {
            let target = resolve_indian_alias(key).unwrap_or_else(|| {
                panic!("alias key '{}' missing from resolve_indian_alias", key);
            });
            assert!(
                valid_names.contains(target),
                "broken alias target '{}' for key '{}'",
                target,
                key
            );
            // Verify search_staples(key, 1) also ranks the exact same canonical target #1
            // so strict-CSP JS fallback achieves 100% NLP parity without editing wasm-fallback.ts.
            let hits = crate::search::search_staples(key, 3);
            let top = hits
                .first()
                .and_then(|v| v.get("name"))
                .and_then(|v| v.as_str())
                .unwrap_or("");
            assert_eq!(
                top, target,
                "fallback parity mismatch for alias '{}': resolve_indian_alias='{}' vs search_staples[0]='{}'",
                key, target, top
            );
        }
    }

    #[test]
    fn indian_catalog_breadth_and_subcuisines() {
        assert!(
            INDIAN_STAPLE_FOODS.len() >= 160,
            "expected >= 160 Indian staples, got {}",
            INDIAN_STAPLE_FOODS.len()
        );
        assert_eq!(INDIAN_STAPLE_FOODS.len(), 182);

        let mut by_cuisine: HashMap<&str, usize> = HashMap::new();
        for spec in INDIAN_STAPLE_FOODS {
            assert_eq!(spec.region, "Indian", "non-Indian region on {}", spec.name);
            assert!(!spec.cuisine.is_empty(), "empty cuisine on {}", spec.name);
            *by_cuisine.entry(spec.cuisine).or_insert(0) += 1;
        }

        assert_eq!(by_cuisine.get("North Indian").copied().unwrap_or(0), 48);
        assert_eq!(by_cuisine.get("South Indian").copied().unwrap_or(0), 32);
        assert_eq!(by_cuisine.get("West Indian").copied().unwrap_or(0), 21);
        assert_eq!(by_cuisine.get("East Indian").copied().unwrap_or(0), 15);
        assert_eq!(by_cuisine.get("Indian").copied().unwrap_or(0), 66);

        let total_indian = all_staple_specs().filter(|s| s.region == "Indian").count();
        assert_eq!(crate::staples::INDIAN_EXTENDED_STAPLE_FOODS.len(), 484);
        assert_eq!(crate::staples::KERALA_STAPLE_FOODS.len(), 196);
        assert_eq!(total_indian, 866);
    }

    #[test]
    fn indian_signature_micronutrient_authenticity() {
        let find = |name: &str| {
            INDIAN_STAPLE_FOODS
                .iter()
                .find(|s| s.name == name)
                .unwrap_or_else(|| panic!("missing Indian staple '{}'", name))
        };
        let micro = |name: &str, key: &str| -> f64 { find(name).micro_value(key) };

        assert!(micro("Ragi (Finger Millet, Dry)", "calcium") >= 300.0);
        assert!(micro("Ghee (Clarified Butter)", "vita") >= 600.0);
        assert!(micro("Palak Paneer (Spinach & Paneer Curry)", "vita") >= 200.0);
        assert!(micro("Palak Paneer (Spinach & Paneer Curry)", "vitk") >= 150.0);
        assert!(micro("Palak Paneer (Spinach & Paneer Curry)", "calcium") >= 180.0);
        assert!(micro("Palak Paneer (Spinach & Paneer Curry)", "vitb12") >= 0.25);
        assert!(micro("Matar Paneer (Peas & Paneer Curry)", "vitb12") >= 0.20);
        assert!(micro("Kadai Paneer (Spiced Bell Pepper Paneer)", "vitb12") >= 0.20);
        assert!(micro("Malai Kofta (Paneer-Potato Dumplings in Gravy)", "vitb12") >= 0.18);
        assert!(micro("Chicken Xacuti (Goan Roasted Coconut Curry)", "vitb12") >= 0.25);
        assert!(micro("Dal Makhani (Creamy Black Lentils)", "vitb12") >= 0.10);
        assert!(micro("Egg Curry (Anda Masala Gravy)", "calcium") >= 30.0);
        assert!(micro("Egg Bhurji (Indian Spiced Scrambled Eggs)", "calcium") >= 35.0);
        assert!(micro("Goan Pork Vindaloo (Tangy Spiced Pork Curry)", "thiamin") >= 0.35);
        assert!(micro("Goan Pork Vindaloo (Tangy Spiced Pork Curry)", "vitb12") >= 0.45);
        assert!(micro("Hyderabadi Chicken Dum Biryani", "vitk") >= 12.0);
        assert!(micro("Sarson ka Saag (Punjabi Mustard Greens)", "vitk") >= 200.0);
        assert!(micro("Indian Mango / Mixed Pickle (Achaar)", "sodium") >= 2000.0);
        assert!(micro("Roasted Papad (Urad Dal Crisp Wafer)", "sodium") >= 1200.0);
        assert!(find("Roasted Papad (Urad Dal Crisp Wafer)").protein >= 18.0);
        assert!(find("Soya Chunks / Textured Soy Protein (Dry)").protein >= 48.0);
        assert!(micro("Soya Chunks / Textured Soy Protein (Dry)", "calcium") >= 300.0);
        assert!(micro("Buffalo Milk (Whole, Full Cream)", "calcium") >= 100.0);
        assert!(micro("Dahi (Plain Indian Curd)", "calcium") >= 100.0);
        assert!(micro("Mint-Coriander Chutney (Hari Chutney)", "vitc") >= 25.0);
        assert!(micro("Mint-Coriander Chutney (Hari Chutney)", "vitk") >= 150.0);
        assert!(micro("Jaggery (Gur / Unrefined Cane Sugar)", "iron") >= 8.0);
        assert!(micro("Jaggery (Gur / Unrefined Cane Sugar)", "potassium") >= 800.0);
    }
}
