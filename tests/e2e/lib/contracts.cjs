'use strict';

const LEGACY_BASELINE = require('./legacy-150-baseline.json');

// Exact 10 canonical region IDs from PROJECT.md § Interface Contracts #1
const CANONICAL_REGIONS = Object.freeze([
    'Indian',
    'East Asian',
    'Southeast Asian',
    'South Asian',
    'Middle Eastern',
    'European',
    'African',
    'Latin American & Caribbean',
    'North American & Oceanian',
    'Global Staple'
]);

// Exact 15 allowed food_type values from PROJECT.md § Interface Contracts #1
const ALLOWED_TYPES = Object.freeze([
    'Fruit',
    'Vegetable',
    'Meat',
    'Seafood',
    'Dairy/Eggs',
    'Grain',
    'Nuts/Seeds',
    'Legume',
    'Fats/Oils',
    'Condiment',
    'Snack',
    'Mixed Dish',
    'Beverage',
    'Sweet',
    'Supplement'
]);

// Exact 17 legacy JSON keys preserved verbatim on standard serialized staples
const LEGACY_KEYS = Object.freeze([
    'name',
    'calories',
    'protein',
    'carbs',
    'fats',
    'fiber',
    'sugar',
    'addedSugar',
    'saturatedFat',
    'netCarbs',
    'servingSize',
    'servingUnit',
    'servingQuantity',
    'servingLabel',
    'type',
    'store',
    'micros'
]);

// Exact 26 canonical MICRONUTRIENT_DEFS IDs
const CANONICAL_MICRO_KEYS = Object.freeze([
    'vita',
    'vitd',
    'vite',
    'vitk',
    'vitc',
    'thiamin',
    'riboflavin',
    'niacin',
    'pantothenic',
    'vitb6',
    'biotin',
    'folate',
    'vitb12',
    'calcium',
    'magnesium',
    'phosphorus',
    'potassium',
    'sodium',
    'iron',
    'zinc',
    'copper',
    'manganese',
    'selenium',
    'iodine',
    'chromium',
    'molybdenum'
]);

// The 25 essential non-limit micronutrients (sodium is a limit, never a deficiency gap)
const NON_LIMIT_MICRO_KEYS = Object.freeze(
    CANONICAL_MICRO_KEYS.filter(k => k !== 'sodium')
);

// Exact 11 canonical #search-cuisine-chips specs from PROJECT.md § Interface Contracts #4
const CANONICAL_CUISINE_CHIPS = Object.freeze([
    Object.freeze({ id: 'all', label: 'All cuisines' }),
    Object.freeze({ id: 'Indian', label: 'Indian' }),
    Object.freeze({ id: 'East Asian', label: 'East Asian' }),
    Object.freeze({ id: 'Southeast Asian', label: 'Southeast Asian' }),
    Object.freeze({ id: 'South Asian', label: 'South Asian' }),
    Object.freeze({ id: 'Middle Eastern', label: 'Middle Eastern' }),
    Object.freeze({ id: 'European', label: 'European' }),
    Object.freeze({ id: 'African', label: 'African' }),
    Object.freeze({ id: 'Latin American & Caribbean', label: 'Latin & Caribbean' }),
    Object.freeze({ id: 'North American & Oceanian', label: 'N. America & Oceania' }),
    Object.freeze({ id: 'Global Staple', label: 'Basics' })
]);

// Exact 8 legacy redesign.test.cjs foodIcon() regression fixtures
const LEGACY_ICON_TUPLES = Object.freeze([
    Object.freeze({ food: Object.freeze({ name: 'Rolled Oats (Dry)', type: 'Grain' }), expected: Object.freeze(['fa-wheat-awn', 'grain']) }),
    Object.freeze({ food: Object.freeze({ name: 'Greek yogurt, plain' }), expected: Object.freeze(['fa-cheese', 'dairy']) }),
    Object.freeze({ food: Object.freeze({ name: 'Peanut butter, creamy' }), expected: Object.freeze(['fa-seedling', 'nuts']) }),
    Object.freeze({ food: Object.freeze({ name: 'Nutella', type: 'Open Food Facts' }), expected: Object.freeze(['fa-cookie', 'sweet']) }),
    Object.freeze({ food: Object.freeze({ name: 'Chicken salad' }), expected: Object.freeze(['fa-drumstick-bite', 'meat']) }),
    Object.freeze({ food: Object.freeze({ name: 'Grilled salmon 150 g, rice', type: 'AI estimate' }), expected: Object.freeze(['fa-wand-magic-sparkles', 'ai']) }),
    Object.freeze({ food: Object.freeze({ name: 'Quick add', type: 'Quick Add' }), expected: Object.freeze(['fa-bolt', 'quick']) }),
    Object.freeze({ food: Object.freeze({ name: 'Mystery product', type: 'Open Food Facts' }), expected: Object.freeze(['fa-basket-shopping', 'pack']) })
]);

const LEGACY_INDIAN_NAMES = Object.freeze([
    'Paneer (Indian Cheese)',
    'Basmati Rice (Cooked)',
    'Dal (Cooked Yellow Lentils)',
    'Naan Bread'
]);

const LEGACY_EAST_ASIAN_NAMES = Object.freeze([
    'Jasmine Rice (Cooked, Chinese)',
    'Bok Choy (Raw)',
    'Tofu (Silken, Chinese-style)',
    'Chinese Egg Noodles (Cooked)',
    'White Rice (Cooked, Japanese Short Grain)',
    'Edamame (Boiled, Shelled)',
    'Miso Paste (Red)',
    'Soba Noodles (Cooked)',
    'Kimchi (Napa Cabbage)',
    'Bibimbap Rice Bowl (Estimated, per 100g)'
]);

const LEGACY_EUROPEAN_NAMES = Object.freeze([
    'Baked Beans in Tomato Sauce (Heinz UK)',
    'Fish and Chips (Battered Cod, per 100g)',
    'Lamb Mince (Raw, UK)',
    'Gouda Cheese (Jong)',
    'Stroopwafel',
    'Dutch Pea Soup (Erwtensoep)'
]);

const LEGACY_MEDITERRANEAN_NAMES = Object.freeze([
    'Hummus (Classic)',
    'Falafel (Baked)',
    'Tzatziki'
]);

const LEGACY_LATIN_CA_AU_NAMES = Object.freeze([
    'Black Bean (Refried)',
    'Corn Tortilla',
    'Guacamole (Fresh)',
    'Canadian Back Bacon / Peameal (Cooked)',
    'Poutine (Estimated, per 100g)',
    'Maple Baked Beans (Canned)',
    'Kangaroo Steak (Raw)',
    'Vegemite',
    'Tim Tam (Chocolate)'
]);

const LEGACY_SUPPLEMENT_NAMES = Object.freeze([
    'Protein Powder (Whey Isolate)',
    "Kirkland Signature Men's (Hommes) Multivitamin (Costco)",
    "Kirkland Signature Women's (Femmes) Multivitamin (Costco)",
    'Vitamin D3 (2000 IU)',
    'Omega-3 Fish Oil (1000 mg)',
    'Creatine Monohydrate (5g)'
]);

const ADVISOR_EXCLUDED_TYPES = new Set([
    'Sweet',
    'Condiment',
    'Fats/Oils',
    'Beverage',
    'Mixed Dish',
    'Supplement'
]);

const RAW_NDB_BLEED_RE = /\b(?:IFCDB|Japanese NDB|Korean NDB|CFCD|CoFID|NEVO|NUTTAB|K-FCT|CIQUAL|CREA)\b|(?:USDA|IFCT|MEXT|FAO|ASEAN)\s*\(/i;

const ANDROID_STAGED_ASSETS = Object.freeze([
    'index.html',
    'privacy.html',
    'config.js',
    'manifest.webmanifest',
    'dist/app.js',
    'styles/app.css',
    'icons/icon.svg',
    'icons/icon-192.png',
    'icons/icon-512.png'
]);

// Dual exemption for Dark Chocolate (70% Cacao): allowed in Advisor despite type === 'Snack' and addedSugar === 23
function isDarkChocolate70(food) {
    const name = String((food && food.name) || '');
    return /dark\s*chocolate.*70%/i.test(name);
}

// DQ-9 exemption predicate for foods naturally lacking >= 5 micronutrients
// Strictly contains Rust's is_exempt_from_min_micros (crates/macroflow-core/src/staples/mod.rs:722-739)
// while rejecting low-fat Fats/Oils emulsions and 26-40 kcal foods lacking real micronutrient profiles.
function isPureOilSugarOrWater(food) {
    if (!food) return true;
    const type = String(food.type || '');
    const calories = Number(food.calories) || 0;
    const protein = Number(food.protein) || 0;
    const fats = Number(food.fats) || 0;
    const fiber = Number(food.fiber) || 0;
    const sugar = Number(food.sugar) || 0;

    if (type === 'Supplement') return true;
    if (fats >= 85 || (type === 'Fats/Oils' && fats >= 80)) return true;
    if (sugar >= 75 && protein <= 1.0 && fats <= 1.0) return true;
    if (type === 'Beverage' && calories <= 10) return true;
    if (calories <= 25 && protein <= 0.5 && fats <= 0.5 && fiber <= 0.5) return true;
    return false;
}

// Rust-equivalent round1((carbs - fiber).max(0.0))
function expectedNetCarbs(carbs, fiber) {
    const diff = Math.max(0, (Number(carbs) || 0) - (Number(fiber) || 0));
    return Math.floor(diff * 10 + 0.5) / 10;
}

module.exports = {
    LEGACY_BASELINE,
    CANONICAL_REGIONS,
    ALLOWED_TYPES,
    LEGACY_KEYS,
    CANONICAL_MICRO_KEYS,
    NON_LIMIT_MICRO_KEYS,
    CANONICAL_CUISINE_CHIPS,
    LEGACY_ICON_TUPLES,
    LEGACY_INDIAN_NAMES,
    LEGACY_EAST_ASIAN_NAMES,
    LEGACY_EUROPEAN_NAMES,
    LEGACY_MEDITERRANEAN_NAMES,
    LEGACY_LATIN_CA_AU_NAMES,
    LEGACY_SUPPLEMENT_NAMES,
    ADVISOR_EXCLUDED_TYPES,
    RAW_NDB_BLEED_RE,
    ANDROID_STAGED_ASSETS,
    isDarkChocolate70,
    isPureOilSugarOrWater,
    expectedNetCarbs
};
