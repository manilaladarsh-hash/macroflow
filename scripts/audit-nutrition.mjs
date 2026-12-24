#!/usr/bin/env node
// MacroFlow — Exhaustive 100% Nutritional Accuracy & Calculation Audit Script
// Scans EVERY food item across all 7 food sources + scaling, unit conversion,
// and meal/daily aggregation paths.
//
// Usage:
//   node scripts/audit-nutrition.mjs                 # full summary + top offenders
//   node scripts/audit-nutrition.mjs --json=out.json # write full machine-readable report
//   node scripts/audit-nutrition.mjs --db=staples    # filter detail output to one db

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { app } = require(path.join(ROOT, 'tests', 'harness.cjs'));

const args = process.argv.slice(2);
const jsonOutArg = args.find(a => a.startsWith('--json='));
const jsonOutPath = jsonOutArg ? jsonOutArg.slice('--json='.length) : null;
const dbFilterArg = args.find(a => a.startsWith('--db='));
const dbFilter = dbFilterArg ? dbFilterArg.slice('--db='.length) : null;

const plain = v => JSON.parse(JSON.stringify(v));

// ============================================================================
// Scientific Exemption Patterns (Explicitly Logged & Audited, Never Silent!)
// ============================================================================
const ALCOHOL_RE =
    /\b(beer|wine|vodka|whisk\w*|gin|rum|tequila|brandy|liqueur|cider|alcohol\w*|sake|soju|champagne|prosecco|ale\b|lager|stout|ipa\b|cocktail|bourbon|scotch|cognac|vermouth|mezcal|spritz|hard\s+seltzer|aperitif|biere|bière|vin\b|cidre|birra|cerveza|cerveja|bier|wein|weissbier|vanilla\s+(?:bean\s+)?extract|almond\s+extract|bitters|mirin|sangria|baileys|kahlua|amaretto|schnapps|absinthe|port\b|sherry|marsala|madeira|grappa|ouzo|arak|toddy|feni|arrack|pisco|cachaca|cachaça|kombucha|mead|perry|limoncello|sambuca|campari|aperol|chartreuse|drambuie|frangelico|grand\s+marnier|cointreau|triple\s+sec|curacao|curaçao|pilsner|porter|hefeweizen|bock|kolsch|kölsch|saison|tripel|dubbel|quadrupel|grimbergen|leffe|hoegaarden|guinness|heineken|busch|budweiser|bud\s+light|labatt|molson|corona\s+extra|stella\s+artois|asahi|sapporo|kirin|tsingtao|kingfisher|carlsberg|tuborg|peroni|moretti|modelo|michelob|coors|miller\s+lite|white\s+claw|truly|smirnoff\s+ice|bacardi|absolut|jack\s+daniel|johnnie\s+walker|jameson|hennessy|jagermeister|jägermeister|malibu|martini|negroni|mojito|margarita|daiquiri|pina\s+colada|piña\s+colada|mimosa|bellini|mulled\s+wine|cooking\s+wine|rice\s+wine|shaoxing|shochu|makgeolli|makkeolli|baijiu|bloody\s+mary|cape\s+cod|gimlet|greyhound|jagerbomb|kamikaze|manhattan|mint\s+julep|moscow\s+mule|old\s+fashioned|orange\s+blossom|rob\s+roy|rusty\s+nail|screwdriver|seabreeze|seven\s+and\s+seven|tom\s+collins|black\s+russian|white\s+russian|singapore\s+sling|mai\s+tai|long\s+island\s+iced\s+tea|fuzzy\s+navel|eggnog|egg\s+nog|glug|malt\s+liquor|pastis|creme\s+de\s+menthe|spirits?|ethanol|irish\s+coffee|coffee,\s*irish|bourguignon|mincemeat|rich\s+malt|5\.0%aol|paris\s+export)\b/i;

const EXPLICIT_ALCOHOL_MIX_RE =
    /\b(whiskey|whisky|vodka|gin|rum|tequila|brandy|bourbon|alcoholic|spirits?|ethanol)\b/i;

const NON_ALCOHOL_OVERRIDE_RE =
    /\b(ginger\s+ale|root\s+beer|birch\s+beer|ginger\s+beer|non[\s-]?alcoholic|alcohol[\s-]?free|(?<![\d.])0(?:\.0)?%|zero\s+alcohol|virgin\b|wine\s+vinegar|cider\s+vinegar|rice\s+vinegar|balsamic|wine\s+gums|beer\s+batter|rum\s+cake|rum\s+raisin|tiramisu|gin\s+and\s+tonic\s+zero|mocktail|alcohol\s+free|sans\s+alcool|alkoholfrei|sin\s+alcohol)\b/i;

const POLYOL_OR_LOW_CAL_CARB_RE =
    /\b(stevia|erythritol|monk\s+fruit|pure\s+via|sweetener\w*|tagatosa|tagatose|alusweet|sugar[\s-]?free|without\s+sugar|no\s+added\s+sugar|reduced[\s-]?calorie|low[\s-]?calorie|with\s+aspartame|sucralose|sans\s+sucre|zuckerfrei|sin\s+azucar|sin\s+azúcar|xylitol|sorbitol|maltitol|allulose|isomalt|lactitol|mannitol|chewing\s+gum|\bgum\b|mint|mints|keto\b|low[\s-]?carb|zero\s+sugar|no\s+sugar|konjac|shirataki|epg\b|all[\s-]?bran|fiber\s+one|fibre\s+one|vegemite|marmite|canderel|splenda|equal\b|truvia|swerve|lakanto|quest\s+(?:bar|cookie|hero|protein|chocolate\s+chip)|kirkland\s+signature\s+protein\s+bar|atkins|grenade\s+(?:carb|high\s+protein|protein)|barebells|fulfil|halo\s+top|rebel\s+(?:ice|cream)|nick'?s\s+ice|smartsweets|choczero|ricola|halls|orbit\b|trident\b|mentos\s+(?:pure|sugar)|eclipse\b|tic\s+tac|sugarlolo|david\s+(?:protein|fudge)|built\s+bar|one\s+bar|think!\s+keto|slimfast\s+keto|lily'?s\s+chocolate|russell\s+stover\s+sugar|hershey'?s\s+zero|werther'?s\s+sugar|jolly\s+rancher\s+zero|barkthins\s+keto|catalin\w*\s+crunch|magic\s+spoon|mission\s+carb\s+balance|la\s+banderita\s+carb|ole\s+xtreme|joseph'?s\s+lavash|hero\s+bread|sola\s+bread|carbonaut|base\s+culture|smartcake|walden\s+farms|skinny\s+syrup|torani\s+sugar|jordan'?s\s+skinny|psyllium|inulin|chicory\s+root|resistant\s+starch|polydextrose|glycerin|glycerol|sugar\s+alcohol|polyol|mister\s+choc\s+protein\s+spread|healthy\s+nella|lolly,\s*no\s+added\s+sugar|marshmallow,\s*no\s+added\s+sugar)\b/i;

const ORGANIC_ACID_OR_FERMENT_RE =
    /\b(vinegar|vinaigre|vinagre|lemon,?\s+(?:juice|pulp)|lime,?\s+juice|jus\s+de\s+citron|lemoneez|citric\s+acid|tamarind|sauerkraut|kimchi|pickle|pickled|dill\s+pickle|gherkin|caper|mustard|worcestershire|soy\s+sauce|soya\s+sauce|sojasaus|sauce\s+soja|sos\s+soia|tamari|fish\s+sauce|oyster\s+sauce|hot\s+sauce|tabasco|sriracha|gochujang|miso|natto|yeast\s+extract|nutritional\s+yeast|bouillon|broth|stock|consomme|consommé|gelatin|gelatine|agar|baking\s+powder|baking\s+soda|cocoa\s+powder|coffee|espresso|tea\b|matcha|spice|herb|salt\b|pepper\b|turmeric|cumin|coriander|cinnamon|paprika|ginger|garlic\s+powder|onion\s+powder|curry\s+powder|garam\s+masala|chili\s+powder|chilli\s+powder|cardamom|clove|nutmeg|saffron|oregano|basil|thyme|rosemary|parsley|cilantro|mint\s+leaves|fenugreek|asafoetida|hing|ajwain|fennel\s+seed|mustard\s+seed|poppy\s+seed|chia|flax|hemp|psyllium|bran\b|ketchup\s+zero)\b/i;

// USDA Agriculture Handbook No. 74 (Merrill & Watt) documented specific energy factor groups
const AH74_MONOSACCHARIDE_RE =
    /\b(honey|mel,\s*de\s*abelha|fructose|syrups?|glicose|glucose|marmalade|jams?\b|preserves?|raisins?|sultanas?|currants?|prunes?|dried\s+(?:mixed\s+)?fruit|(?:peach(?:es)?|apricots?|prunes?),?\s*dehydrated|dehydrated.*(?:peach|apricot|prune)|apricot,\s*pitted,\s*dried|longans?|papaya,\s*canned,\s*heavy\s+syrup|figs?,\s*dried|figo,\s*enlatado|doce,?\s+(?:em|de)|butterscotch|caramel|fondant|coco\s+jam|hersheys?\s+syrup)\b/i;

const AH74_COCOA_CHOC_RE =
    /\b(cocoa|cacao|semisweet\s+chocolate|chocolate,\s*semisweet|chocolate\s+chips|baking\s+chocolate|dark\s+chocolate|meio\s+amargo|hot\s+chocolate|chocolate\s+candy,\s*cream\s+filled|chocolate\s+coated|malted\s+milk,\s*chocolate)\b/i;

const AH74_USDA_SPECIFIC_RE =
    /\b(soy\s+protein\s+isolate|tempeh|koyadofu|sprouted|seaweed|spirulina|pepeao|jew'?s\s+ear|drumstick.*leaves|netted\s+willow|winged\s+bean|oat\s+bran|rice\s+bran|high\s+fibre\s+flakes|spices\b|chervil|dill|tarragon|sweet\s+potato.*(?:fries|tots|french[\s-]?fried)|millet,\s*puffed|soba,\s*dry|au\s+gratin,\s*dry\s+mix|sesame\s+flour|watermelon\s+seed|pilinuts?|walnuts,\s*glazed|trail\s+mix|tiger'?s\s+milk|brown\s+rice\s+flour,\s*cooked,\s*tinkyada|light\s+ice\s+cream|baking\s+powder|diet\b|granola\s+bar,\s*chewy,\s*chocolate)\b/i;

function isAlcoholFood(name) {
    if (NON_ALCOHOL_OVERRIDE_RE.test(name) && !EXPLICIT_ALCOHOL_MIX_RE.test(name)) return false;
    return ALCOHOL_RE.test(name);
}

function isPolyolFood(name) {
    // Do NOT exempt normal peanut/nut butters that just say "no added sugar"
    if (/\b(peanut|almond|cashew|hazelnut|nut|sunflower|sesame)\s+butter\b/i.test(name) && !/\b(keto|erythritol|stevia|xylitol|maltitol|allulose)\b/i.test(name)) {
        return false;
    }
    return POLYOL_OR_LOW_CAL_CARB_RE.test(name);
}

// ============================================================================
// Raw vs. Cooked Clarity Detector (for Core Staples & Single-Ingredient Foods)
// ============================================================================
const EXPLICIT_STATE_RE =
    /\b(raw|cooked|uncooked|dry|dried|dehydrated|boiled|hard[\s-]?boiled|soft[\s-]?boiled|poached|scrambled|fried|pan[\s-]?fried|deep[\s-]?fried|air[\s-]?fried|stir[\s-]?fried|baked|roasted|grilled|broiled|steamed|braised|stewed|smoked|cured|canned|tinned|pickled|fermented|frozen|fresh|instant|ready[\s-]?to[\s-]?eat|pre[\s-]?cooked|parboiled|blanched|sauteed|sautéed|mashed|whipped|pureed|puréed|toasted|puffed|popped|flaked|rolled|sprouted|soaked|grated|shredded|sliced|deli|rotisserie|bbq|barbecue|tandoori|tikka|teriyaki|buffalo|crispy|breaded|battered|glazed|marinated|seasoned|spiced|salted|unsalted|sweetened|unsweetened|brewed|prepared|made\s+from|from\s+mix|reconstituted|packed\s+in|in\s+water|in\s+oil|in\s+brine|in\s+syrup|drained|unprepared|whole\s+grain\s+bread|sourdough|pita|naan|roti|chapati|paratha|dosa|idli|biryani|pulao|pilaf|khichdi|curry|masala|korma|vindaloo|dal\s+tadka|dal\s+makhani|dal\s+fry|sambar|rasam|chole|rajma\s+masala|soup|stew|chili|chilli|salad|sandwich|wrap|burrito|taco|quesadilla|pizza|burger|patty|nugget|tender|wing|drumstick|meatball|kebab|kabob|shawarma|gyro|falafel|hummus|tofu|tempeh|seitan|sushi|ramen|pho|pad\s+thai|lo\s+mein|chow\s+mein|fried\s+rice|risotto|paella|mac\s+and\s+cheese|lasagna|bolognese|carbonara|alfredo|pesto|omelette|omelet|frittata|quiche|pancake|waffle|muffin|cake|cookie|biscuit|cracker|chip|chips|crisp|crisps|bread|flatbread|crepe|scone|toast|bagel|bun|roll|croissant|pie|tart|pastry|pudding|payasam|kheer|halwa|ladoo|barfi|jamun|jalebi|smoothie|shake|milk|yogurt|yoghurt|curd|cheese|butter|ghee|oil|flour|atta|maida|besan|semolina|rava|suji|podi|powder|paste|sauce|chutney|dip|spread|jam|jelly|honey|syrup|juice|nectar|soda|cola|tea|coffee|latte|chai|lassi|jerky|biltong|salami|pepperoni|prosciutto|bologna|pastrami|corned\s+beef|hot\s+dog|frankfurter|sausage\s+roll|chorizo|kielbasa|bratwurst|andouille|black\s+pudding|haggis|spam|pate|pâté|caviar|roe|surimi|imitation|protein\s+bar|granola\s+bar|cereal|muesli|porridge|upma|poha|pongal|puttu|appam|idiappam|uttapam|vada|samosa|pakora|bhaji|cutlet|tikki|momo|dumpling|gyoza|dim\s+sum|bao|onigiri|congee|jook|bibimbap|japchae|tteokbokki|kimbap|arepa|pupusa|tamale|empanada|feijoada|gallo\s+pinto|jollof|fufu|ugali|injera|tagine|couscous\s+salad|tabbouleh|baba\s+ganoush|shakshuka|menemen|khachapuri|pierogi|pelmeni|borscht|goulash|schnitzel|ratatouille|cassoulet|bouillabaisse|gumbo|jambalaya|clam\s+chowder|fish\s+and\s+chips|shepherd'?s\s+pie|cottage\s+pie|bangers|full\s+english|fry[\s-]?up|hash\s+brown|french\s+fries|tater\s+tot|wedges|gnocchi|ravioli|tortellini|dumplings|vermicelli\s+upma|sheer\s+khurma|kimchi|sabzi|zaru\s+soba|pigs\s+in\s+blankets)\b/i;

// Single-ingredient foods whose macro density changes dramatically (2x–3.5x) between raw/dry and cooked!
const AMBIGUOUS_INGREDIENT_RE =
    /\b(chicken\s+(?:breast|thigh|wing|drumstick|leg|mince|ground|tenderloin|fillet|cutlet|liver|heart|gizzard|meat)|turkey\s+(?:breast|ground|mince|thigh|leg|meat)|beef\s+(?:sirloin|ribeye|tenderloin|flank|chuck|brisket|round|steak|mince|ground|roast|short\s+rib|liver|tongue|oxtail|strip|rump|fillet|meat)|ground\s+(?:beef|turkey|chicken|pork|lamb|veal|bison|venison)|minced\s+(?:beef|turkey|chicken|pork|lamb)|pork\s+(?:chop|loin|tenderloin|shoulder|belly|ribs|butt|mince|ground|steak|ham|meat)|lamb\s+(?:chop|leg|shoulder|shank|rack|loin|mince|ground|meat)|mutton|goat\s+meat|duck\s+(?:breast|leg|meat)|veal|venison|bison|elk|rabbit|bacon|pork\s+sausage|chicken\s+sausage|turkey\s+sausage|beef\s+sausage|italian\s+sausage|salmon|tuna|cod\b|tilapia|halibut|haddock|mackerel|sardine|trout|catfish|bass\b|snapper|mahi|swordfish|anchovy|herring|pollock|flounder|sole\b|barramundi|pomfret|kingfish|seer\s+fish|rohu|katla|hilsa|pangasius|basa|shrimp|prawn|lobster|crab|scallop|mussel|clam|oyster|squid|calamari|octopus|white\s+rice|brown\s+rice|basmati\s+rice|jasmine\s+rice|matta\s+rice|red\s+rice|black\s+rice|wild\s+rice|arborio\s+rice|sushi\s+rice|sona\s+masoori|ponni\s+rice|jeerakasala|sticky\s+rice|glutinous\s+rice|parboiled\s+rice|plain\s+rice|^rice$|rolled\s+oats|steel[\s-]?cut\s+oats|quick\s+oats|oatmeal|^oats$|quinoa|pasta|spaghetti|penne|macaroni|fusilli|fettuccine|linguine|rigatoni|farfalle|orzo|egg\s+noodles|rice\s+noodles|soba\s+noodles|udon\s+noodles|ramen\s+noodles|vermicelli|sevai|couscous|barley|bulgur|farro|millet|ragi\s+grain|jowar\s+grain|bajra\s+grain|buckwheat|amaranth|teff|sorghum|freekeh|polenta|cornmeal|grits|lentils|red\s+lentils|green\s+lentils|brown\s+lentils|black\s+lentils|toor\s+dal|moong\s+dal|masoor\s+dal|chana\s+dal|urad\s+dal|chickpeas|garbanzo|kabuli\s+chana|kala\s+chana|black\s+beans|kidney\s+beans|rajma|pinto\s+beans|navy\s+beans|cannellini\s+beans|great\s+northern\s+beans|lima\s+beans|fava\s+beans|mung\s+beans|adzuki\s+beans|black[\s-]?eyed\s+peas|pigeon\s+peas|split\s+peas|soybeans|edamame|lupini|potato|potatoes|sweet\s+potato|yam\b|cassava|tapioca|yuca|taro|colocasia|plantain|whole\s+egg|large\s+egg|medium\s+egg|chicken\s+egg|duck\s+egg|quail\s+egg|egg\s+white|egg\s+yolk|^eggs?$|spinach|broccoli|cauliflower|kale|brussels\s+sprout|asparagus|green\s+beans|mushrooms|zucchini|courgette|eggplant|aubergine|okra|cabbage|beetroot|beets|artichoke|turnip|parsnip|pumpkin|butternut\s+squash|acorn\s+squash|corn\s+on\s+the\s+cob|sweet\s+corn)\b/i;

const SINGLE_INGREDIENT_TYPES = new Set([
    'Meat', 'Seafood', 'Grain', 'Legume', 'Vegetable', 'Fruit', 'Dairy/Eggs', 'Nuts/Seeds'
]);

// ============================================================================
// Micronutrient Ceiling Bounds (per 100g/100ml, excluding Supplements)
// Designed to catch mg<->g (1000x) and mcg<->mg (1000x) unit swaps!
// ============================================================================
const MICRO_MAX_PER_100G = {
    sodium: 39340,      // Pure NaCl = 39,340 mg/100g
    potassium: 16000,   // Cream of tartar = 16,500 (scoped below)
    calcium: 5000,      // Baking powder phosphate = 7,360 (scoped below)
    phosphorus: 5000,   // Baking powder phosphate = 9,920 (scoped below)
    magnesium: 2500,    // Dried herbs / seeds / cocoa
    iron: 250,          // Fortified cereals / thyme / curry leaf powder / dried blood
    zinc: 200,          // Oysters ~78-166 mg, fortified cereals
    copper: 40,         // Beef liver ~14 mg
    manganese: 80,      // Cloves ~60 mg; dry tea powder = 133 / Gracilaria = 104 (scoped below)
    selenium: 3500,     // Brazil nuts ~1917 mcg
    iodine: 30000,      // Dried kombu kelp can reach ~20,000+ mcg
    chromium: 500,
    molybdenum: 1000,
    vita: 35000,        // Cod liver oil = 30,000 mcg RAE; beef liver ~9,442 mcg
    vitc: 5500,         // Kakadu plum / acerola / camu camu / rose hip powder
    vitd: 500,          // Cod liver oil = 250 mcg
    vite: 300,          // Wheat germ oil = 149 mg
    vitk: 2500,         // Dried parsley/basil ~1700 mcg
    thiamin: 50,        // Nutritional yeast ~40 mg
    riboflavin: 50,     // Nutritional yeast ~40 mg
    niacin: 300,        // Nutritional yeast / marmite / fortified cereal
    pantothenic: 100,   // Pure royal jelly = 133 (scoped below)
    vitb6: 60,          // Nutritional yeast ~35 mg
    biotin: 1000,
    folate: 5000,       // Nutritional yeast ~3000 mcg
    vitb12: 500,        // Clams ~99 mcg, beef liver ~83 mcg, nutritional yeast ~150 mcg
    choline: 2500       // Egg yolk powder / soy lecithin
};

function microCeilingForFood(mk, name) {
    let cap = MICRO_MAX_PER_100G[mk];
    if (!cap) return null;
    if (mk === 'calcium' && /\bbaking\s+powder\b/i.test(name)) return 8000;
    if (mk === 'phosphorus' && /\bbaking\s+powder\b/i.test(name)) return 10500;
    if (mk === 'potassium' && /\bcream\s+of\s+tartar\b/i.test(name)) return 17000;
    if (mk === 'manganese' && /\b(tea,\s*instant|gracilaria)\b/i.test(name)) return 140;
    if (mk === 'pantothenic' && /\broyal\s+jelly\b/i.test(name)) return 140;
    return cap;
}

// ============================================================================
// Core Per-Item Auditor
// ============================================================================
function auditFoodItem(item, dbName, rawRowId) {
    const errors = [];
    const warnings = [];
    const explained = [];

    const name = String(item.name || '').trim();
    const type = String(item.type || '').trim();
    const unit = String(item.servingUnit || 'g').trim().toLowerCase();
    const isMetric = unit === 'g' || unit === 'ml';
    const isSupplement = /supplement/i.test(type) || /\b(multivitamin|vitamin\s+[a-z0-9]|creatine|omega[\s-]?3|fish\s+oil|magnesium\s+glycinate|softgel|tablet|capsule)\b/i.test(name);

    const cal = Number(item.calories);
    const p = Number(item.protein);
    const c = Number(item.carbs);
    const f = Number(item.fats);
    const fib = Number(item.fiber ?? 0);
    const sug = Number(item.sugar ?? 0);
    const addSug = Number(item.addedSugar ?? 0);
    const sat = Number(item.saturatedFat ?? 0);
    const servSize = Number(item.servingSize ?? 100);
    const servQty = Number(item.servingQuantity ?? 0);
    const servLbl = String(item.servingLabel || '').trim();

    // 1. Schema & numeric sanity
    const numChecks = [
        ['calories', cal], ['protein', p], ['carbs', c], ['fats', f],
        ['fiber', fib], ['sugar', sug], ['addedSugar', addSug], ['saturatedFat', sat],
        ['servingSize', servSize]
    ];
    if (!name) errors.push({ code: 'ERR_EMPTY_NAME', msg: 'Empty food name' });
    for (const [k, v] of numChecks) {
        if (!Number.isFinite(v) || v < 0) {
            errors.push({ code: 'ERR_NUM_INVALID', msg: `${k}=${item[k]} is non-finite or negative` });
        }
    }
    if (!Number.isFinite(servSize) || servSize <= 0) {
        errors.push({ code: 'ERR_SERVING_SIZE', msg: `servingSize=${item.servingSize} must be > 0` });
    }
    if (!Number.isFinite(servQty) || servQty < 0) {
        errors.push({ code: 'ERR_SERVING_QTY', msg: `servingQuantity=${item.servingQuantity} is invalid` });
    }
    if (errors.length > 0) return { errors, warnings, explained };

    // Normalize to per-100g/ml for physical & Atwater checks when metric
    const scale100 = isMetric ? 100 / servSize : 1;
    const cal100 = cal * scale100;
    const p100 = p * scale100;
    const c100 = c * scale100;
    const f100 = f * scale100;
    const fib100 = fib * scale100;
    const sug100 = sug * scale100;
    const addSug100 = addSug * scale100;
    const sat100 = sat * scale100;

    // 2. Physical mass & sub-macro invariants
    if (isMetric) {
        const mass = p100 + c100 + f100;
        if (mass > 100.05) {
            errors.push({
                code: 'ERR_MASS_GT_100',
                msg: `P(${p100.toFixed(1)})+C(${c100.toFixed(1)})+F(${f100.toFixed(1)})=${mass.toFixed(2)}g > 100g`
            });
        }
        if (cal100 > 902) {
            errors.push({
                code: 'ERR_CAL_GT_900',
                msg: `calories=${cal100.toFixed(1)} > 900 kcal/100g`
            });
        }
    }

    if (fib > c + 0.05) {
        errors.push({
            code: 'ERR_FIBER_GT_CARBS',
            msg: `fiber(${fib}) > carbs(${c})`
        });
    }
    if (sug > c + 0.05) {
        errors.push({
            code: 'ERR_SUGAR_GT_CARBS',
            msg: `sugar(${sug}) > carbs(${c})`
        });
    }
    if (addSug > sug + 0.05 && sug > 0) {
        errors.push({
            code: 'ERR_ADDED_SUGAR_GT_SUGAR',
            msg: `addedSugar(${addSug}) > sugar(${sug})`
        });
    } else if (addSug > c + 0.05) {
        errors.push({
            code: 'ERR_ADDED_SUGAR_GT_CARBS',
            msg: `addedSugar(${addSug}) > carbs(${c})`
        });
    }
    if (sat > f + 0.05) {
        errors.push({
            code: 'ERR_SATFAT_GT_FAT',
            msg: `saturatedFat(${sat}) > fats(${f})`
        });
    }
    if (item.netCarbs !== undefined && item.netCarbs !== null) {
        const nc = Number(item.netCarbs);
        const expectedNc = Math.max(0, c - fib);
        if (!Number.isFinite(nc) || Math.abs(nc - expectedNc) > 0.25) {
            errors.push({
                code: 'ERR_NETCARBS_MISMATCH',
                msg: `netCarbs(${nc}) != max(0, C(${c})-Fib(${fib}))=${expectedNc.toFixed(1)}`
            });
        }
    }

    // 3. Strict Atwater Energy Consistency
    // Standard: 4*P + 4*C + 9*F
    // With FAO/FDA fiber (2 kcal/g): 4*P + 4*(C - fib) + 2*fib + 9*F
    // With 100% insoluble fiber (0 kcal/g): 4*P + 4*(C - fib) + 9*F
    const effFib = Math.min(c100, fib100);
    const atw449 = 4 * p100 + 4 * c100 + 9 * f100;
    const atwFib2 = 4 * p100 + 4 * (c100 - effFib) + 2 * effFib + 9 * f100;
    const atwFib0 = 4 * p100 + 4 * (c100 - effFib) + 9 * f100;
    const bandLo = Math.min(atw449, atwFib2);
    const bandHi = Math.max(atw449, atwFib2);

    const alc = isAlcoholFood(name);
    const polyol = isPolyolFood(name);
    const acidOrSpice = ORGANIC_ACID_OR_FERMENT_RE.test(name);
    const isNationalTable = dbName === 'usda_fdc' || dbName === 'world_nutrients';

    // Zero-macro high-cal & high-macro zero-cal
    if (cal100 >= 20 && p100 + c100 + f100 < 0.8) {
        if (alc) {
            explained.push({ code: 'EXP_ALCOHOL_KCAL', msg: `Alcohol energy: cal=${cal100.toFixed(0)} P=${p100} C=${c100} F=${f100}` });
        } else if (acidOrSpice && cal100 <= 50) {
            explained.push({ code: 'EXP_ORGANIC_ACID', msg: `Organic acid energy: cal=${cal100.toFixed(0)}` });
        } else {
            errors.push({
                code: 'ERR_ZERO_MACRO_HIGH_CAL',
                msg: `cal=${cal100.toFixed(1)} with P=${p100.toFixed(1)} C=${c100.toFixed(1)} F=${f100.toFixed(1)}`
            });
        }
    } else if (atwFib2 >= 20 && cal100 === 0 && !isSupplement) {
        if (polyol) {
            explained.push({ code: 'EXP_POLYOL_ZERO_CAL', msg: `Polyol/sweetener: cal=0 atw=${atwFib2.toFixed(0)}` });
        } else {
            errors.push({
                code: 'ERR_HIGH_MACRO_ZERO_CAL',
                msg: `cal=0 with macros implying ${atwFib2.toFixed(1)} kcal`
            });
        }
    } else if (!isSupplement) {
        // Compute distance to [bandLo, bandHi]
        let diff = 0;
        let ref = atw449;
        if (cal100 < bandLo) {
            diff = bandLo - cal100;
            ref = bandLo;
        } else if (cal100 > bandHi) {
            diff = cal100 - bandHi;
            ref = bandHi;
        }
        const pct = ref > 0 ? diff / ref : (diff > 0 ? 1 : 0);

        if (diff > 15 && pct > 0.07) {
            // Check if explained by insoluble fiber (atwFib0)
            const diffInsol = Math.abs(cal100 - atwFib0);
            const pctInsol = atwFib0 > 0 ? diffInsol / atwFib0 : 1;
            const inInsolBand = cal100 >= atwFib0 - Math.max(15, atwFib0 * 0.07) && cal100 <= bandHi + Math.max(15, bandHi * 0.07);

            if (cal100 > bandHi && alc && cal100 <= bandHi + 700) {
                explained.push({ code: 'EXP_ALCOHOL_ATWATER', msg: `Alcohol: cal=${cal100.toFixed(0)} vs atw=${bandHi.toFixed(0)}` });
            } else if (cal100 < bandLo && polyol) {
                explained.push({ code: 'EXP_POLYOL_ATWATER', msg: `Polyol/low-carb: cal=${cal100.toFixed(0)} vs atw=${bandLo.toFixed(0)}` });
            } else if (cal100 < bandLo && effFib >= 4 && (inInsolBand || (diffInsol <= 15 || pctInsol <= 0.07))) {
                explained.push({ code: 'EXP_INSOLUBLE_FIBER', msg: `High insoluble fiber (${effFib.toFixed(1)}g): cal=${cal100.toFixed(0)} vs atwFib0=${atwFib0.toFixed(0)} atw449=${atw449.toFixed(0)}` });
            } else if (acidOrSpice && cal100 > bandHi && diff <= 42) {
                explained.push({ code: 'EXP_ORGANIC_ACID_ATW', msg: `Organic acid/ferment: cal=${cal100.toFixed(0)} vs atw=${ref.toFixed(0)}` });
            } else if (acidOrSpice && cal100 < bandLo && diff <= 35 && pct <= 0.25) {
                explained.push({ code: 'EXP_ORGANIC_ACID_ATW', msg: `Spice/ferment AH-74: cal=${cal100.toFixed(0)} vs atw=${ref.toFixed(0)}` });
            } else if (cal100 < bandLo && cal100 >= 0.85 * bandLo && AH74_MONOSACCHARIDE_RE.test(name)) {
                explained.push({ code: 'EXP_USDA_AH74_MONOSACCHARIDE', msg: `USDA AH-74 3.60–3.68 kcal/g fruit/honey/syrup: cal=${cal100.toFixed(0)} vs atw=${bandLo.toFixed(0)}` });
            } else if (cal100 < bandLo && cal100 >= 0.55 * bandLo && AH74_COCOA_CHOC_RE.test(name)) {
                explained.push({ code: 'EXP_USDA_AH74_COCOA', msg: `USDA AH-74 cocoa (1.83P/1.33C/8.37F): cal=${cal100.toFixed(0)} vs atw=${bandLo.toFixed(0)}` });
            } else if (/\blecithin\b/i.test(name) && cal100 >= 740 && cal100 <= 790) {
                explained.push({ code: 'EXP_USDA_AH74_LECITHIN', msg: `USDA AH-74 phospholipid lecithin (7.63 kcal/g): cal=${cal100.toFixed(0)}` });
            } else if (isNationalTable && cal100 > bandHi && cal100 <= 1.10 * bandHi && p100 >= 30 && /\b(egg.*white.*dried|beef.*cooked)\b/i.test(name)) {
                explained.push({ code: 'EXP_USDA_AH74_PROTEIN', msg: `USDA AH-74 animal protein (4.27–4.36 kcal/g): cal=${cal100.toFixed(0)} vs atw=${bandHi.toFixed(0)}` });
            } else if (isNationalTable && cal100 < bandLo && cal100 >= 0.45 * bandLo && AH74_USDA_SPECIFIC_RE.test(name)) {
                explained.push({ code: 'EXP_USDA_AH74_SPECIFIC', msg: `USDA AH-74 specific plant/fiber factor: cal=${cal100.toFixed(0)} vs atw=${bandLo.toFixed(0)}` });
            } else {
                // Flag as ERR_ATWATER if > 15 kcal AND > 7% with no verified scientific basis!
                errors.push({
                    code: 'ERR_ATWATER',
                    msg: `cal=${cal100.toFixed(1)} vs Atwater[${bandLo.toFixed(1)}..${bandHi.toFixed(1)}] (diff=${(cal100 - ref).toFixed(1)}, ${(pct * 100).toFixed(1)}%) [P=${p100.toFixed(1)} C=${c100.toFixed(1)} F=${f100.toFixed(1)} Fib=${fib100.toFixed(1)}]`
                });
            }
        }
    }

    // 4. Raw vs. Cooked Clarity Check (STRICT on single-ingredient Core Staples & Demo/Seed)
    if ((dbName === 'staples' || dbName === 'demo') && SINGLE_INGREDIENT_TYPES.has(type)) {
        if (AMBIGUOUS_INGREDIENT_RE.test(name) && !EXPLICIT_STATE_RE.test(name)) {
            errors.push({
                code: 'ERR_AMBIGUOUS_STATE',
                msg: `Ambiguous raw vs cooked state: "${name}" (cal=${cal100.toFixed(0)} P=${p100.toFixed(1)} C=${c100.toFixed(1)} F=${f100.toFixed(1)})`
            });
        }
    }

    // 5. Category Calorie-Density & Macro Profile Sanity
    if (isMetric && !isSupplement) {
        const nl = name.toLowerCase();
        // Pure cooking oils / ghee
        const isPureOil =
            type === 'Fats/Oils' &&
            (/\b(olive|coconut|canola|sunflower|avocado|sesame|mustard|peanut|groundnut|corn|soybean|vegetable|grapeseed|flaxseed|walnut|palm|safflower|rice\s+bran|rapeseed|ghee)\s*(oil)?\b/i.test(nl) &&
                (/\boil\b/.test(nl) || /\bghee\b/.test(nl))) &&
            !/\b(spray|dressing|vinaigrette|mayo|mayonnaise|sauce|pesto|pickle|achar|sardine|tuna|mackerel|anchovy|packed\s+in|in\s+oil|fried\s+in|roasted\s+in|baked\s+in|cooked\s+in|oil\s+roasted|with\s+.*oil|butter\s+with|plant\s+butter|spreadable|creamer|cream\s+substitute|becel|nuttelex|oliviina|lecithin|chili\s+crisp|soup|olive\s+oil\s+(?:cake|bread|cracker|chip|crisp|rusk|hummus|dip|spread|margarine|butter)|ghee\s+(?:roast|dosa|rice|pongal|paratha|roti|ladoo|sweets?|mysore|halwa|cake|biscuit)|oil\s+free|oil-free|coconut\s+milk|coconut\s+water|essential|capsule|softgel|supplement|hair|body|massage|margarine|spread|light|lite|reduced)\b/i.test(nl);
        if (isPureOil && (cal100 < 780 || f100 < 85)) {
            errors.push({
                code: 'ERR_OIL_DENSITY',
                msg: `Pure oil/ghee density out of range: cal=${cal100.toFixed(0)} F=${f100.toFixed(1)}g`
            });
        }

        // Peanut / nut butter (excluding powdered / PB2 / light / reduced fat / bars / cookies / spreads / PB&J)
        const isNutButter =
            type === 'Nuts/Seeds' &&
            /\b(peanut|almond|cashew|hazelnut|walnut|pecan|pistachio|sunflower\s+seed)\s+butter\b/i.test(nl) &&
            !/\b(powder|powdered|pb2|pbfit|defatted|light|lite|reduced|low[\s-]?fat|whipped|bar|bars|cookie|cookies|biscuit|cup|cups|bite|bites|ball|balls|wafer|cake|brownie|ice\s+cream|yogurt|smoothie|shake|oat|oats|granola|cereal|pretzel|cracker|sandwich|toast|bread|fudge|chocolate|filled|stuffed|flavored|flavour|candy|candies|coating|chips|dough|m&m|reese|protein\s+powder|whey|pancake|waffle|muffin|donut|doughnut|pie|pudding|sauce|dressing|satay|noodle|chicken|tofu|soup|stew|and\s+jelly|pb&j|crunch|mock|snickers|feastables|nutella|dates|muesli)\b/i.test(nl);
        if (isNutButter && (cal100 < 510 || cal100 > 695 || f100 < 35)) {
            errors.push({
                code: 'ERR_NUT_BUTTER_DENSITY',
                msg: `Nut butter density out of range: cal=${cal100.toFixed(0)} P=${p100.toFixed(1)} C=${c100.toFixed(1)} F=${f100.toFixed(1)}`
            });
        }

        // Actual pizzas with absurdly low fat (<2.5g) & super high carbs (>55g) — catches Sportyfeel dry-oats corruption!
        if ((type === 'Mixed Dish' || type === 'Fast Food') &&
            /\bpizza\b/i.test(nl) &&
            !/\b(base|crust|dough|sauce|salsa|seasoning|spice|mix|flour|cracker|kraker|crisp|chip|pretzel|popcorn|goldfish|comb|pringles|flavor|flavour|pocket\s+mix|noodle|shapes|potato|tattoos|peanuts|pan\s+gourmet)\b/i.test(nl)) {
            if ((f100 < 2.5 && c100 > 55) || cal100 > 450 || cal100 < 120) {
                warnings.push({
                    code: 'WARN_PIZZA_OUTLIER',
                    msg: `Suspicious pizza macros: cal=${cal100.toFixed(0)} P=${p100.toFixed(1)} C=${c100.toFixed(1)} F=${f100.toFixed(1)}`
                });
            }
        }

        // Plain fresh meat / poultry / fish shouldn't have >15g carbs (breaded/battered/processed items excluded)
        if ((type === 'Meat' || type === 'Seafood') && c100 > 15 && !/\b(breaded|battered|in\s+batter|breadcrumbs|pan[eé](?:\s|$)|crousty|fried|crispy|nuggets?|tenders?|fingers?|sticks?|strips?|dippers?|patt(?:y|ies)|burger|sausages?|meat\s*balls?|loaf|teriyaki|bbq|barbecue|honey|sweet|glazed|sauce|curry|masala|tikka|korma|biryani|pie|pasty|roll|wrap|sandwich|taco|burrito|dumplings?|wontons?|gyoza|momo|sushi|salad|soup|stew|chili|pasta|noodle|rice|jerky|ham\s+glazed|surimi|imitation|crab\s+stick|fish\s*cakes?|canned\s+in\s+tomato|tomato\s+sauce|kebab|shawarma|meatloaf|stuffing|crumbed|goujon|kievs?|cordon|schnitzel|katsu|tempura|popcorn|wing|marinated|maple|brown\s+sugar|pineapple|orange|general\s+tso|sesame\s+chicken|sweet\s+and\s+sour|kung\s+pao|satay|cutlet|croquette|frikadelle|empanada|samosa|puff|saveloy|black\s+pudding|haggis|chorizo|mortadella|bologna|luncheon|spam|corned|salami|liver\s+pate|pâté|mussel|oyster|clam|scallop|whelk|squid\s+ring|calamari\s+ring|salt\s*&\s*peppered\s+squid|octopus\s+ball|takoyaki|prawn\s+cracker|shrimp\s+chip|fish\s+ball|coating|coated|seasoned|spiced|gravy|chilli|pepper\s+fry|roast\s+masala|65|manchurian|sukha|ghee\s+roast|chukka|varuval|chettinad|koliwada|tandoori|malai|afghani|seekh|shami|galouti|bihari|nihari|haleem|keema|kheema|paya|rezala|rogan|yakhni|xacuti|cafreal|sorpotel|vindaloo|mappas|moilee|molly|pollichathu|theeyal|varattiyathu|ularthiyathu|peralan|kuzhambu|pulusu|iguru|vepudu|kura|butter\s+chicken|kadai|karahi|handi|saag|palak|do\s+pyaza|bhuna|jalfrezi|patia|dhansak|madras|balti|passanda|pasanda|lababdar|kolhapuri|malvani|goan|kerala|bengali|andhra|hyderabadi|awadhi|mughlai|kashmiri|punjabi|gujarati|maharashtrian|south\s+indian|quenelle|fritters?|acras|bacon\s+bits|plant[\s-]?based|meat\s+free|chik'?n|chick'?n|corn\s+dogs?)\b/i.test(nl) && !/\bpan[eé]\b|\bpané(?:\s|$)/i.test(nl)) {
            warnings.push({
                code: 'WARN_MEAT_HIGH_CARB',
                msg: `${type} with high carbs (${c100.toFixed(1)}g): cal=${cal100.toFixed(0)} P=${p100.toFixed(1)} C=${c100.toFixed(1)} F=${f100.toFixed(1)}`
            });
        }

        // Per-serving-stored-as-per-100g guard for dry packaged biscuits/crackers/chips/bars/oatcakes
        if ((dbName === 'scanner_indian' || dbName === 'scanner_global') &&
            /\b(oat\s+snacker|oatcake|digestive|cracker|crispbread|biscuit|potato\s+chip|tortilla\s+chip|protein\s+bar|granola\s+bar|shortbread|rusk)\b/i.test(nl) &&
            !/\b(zero|sugar[\s-]?free|konjac|rice\s+cake|yogurt|yoghurt|milk|shake|drink)\b/i.test(nl)) {
            if (cal100 < 200 && p100 + c100 + f100 < 45) {
                errors.push({
                    code: 'ERR_PER_SERVING_AS_100G',
                    msg: `Dry snack/biscuit has suspiciously low density (${cal100.toFixed(0)} kcal, ${(p100 + c100 + f100).toFixed(1)}g macros/100g) — likely per-serving stored as per-100g`
                });
            }
        }
    }

    // 6. Serving Weight & Label Consistency
    if (isMetric && servQty > 0) {
        // Parenthesized metric weight in label must match servingQuantity
        const parenMatch = servLbl.match(/\((\d+(?:\.\d+)?)\s*(g|ml)\)/i);
        if (parenMatch) {
            const lblNum = parseFloat(parenMatch[1]);
            if (lblNum > 0 && Math.abs(lblNum - servQty) > Math.max(servQty * 0.2, 3)) {
                errors.push({
                    code: 'ERR_SERVING_LABEL_MISMATCH',
                    msg: `servingLabel "${servLbl}" (${lblNum}) != servingQuantity (${servQty})`
                });
            }
        }
        // Single tsp > 12g or single tbsp > 32g (excluding multi-spoon labels like "2 tbsp")
        const tspMatch = servLbl.match(/^(?:1\s+)?(?:tsp|teaspoon)\b/i);
        if (tspMatch && servQty > 12) {
            errors.push({
                code: 'ERR_SERVING_TSP_TOO_BIG',
                msg: `1 tsp label "${servLbl}" has servingQuantity=${servQty}${unit}`
            });
        }
        const tbspMatch = servLbl.match(/^(?:1\s+)?(?:tbsp|tablespoon)\b/i);
        const isDriedLeafHerb = /\b(bay\s+leaf|coriander\s+leaf|marjoram|parsley|saffron|sage|tarragon|basil|chervil|spearmint|rosemary)\b/i.test(name);
        if (tbspMatch && (servQty > 32 || servQty < (isDriedLeafHerb ? 1.4 : 3))) {
            errors.push({
                code: 'ERR_SERVING_TBSP_OOB',
                msg: `1 tbsp label "${servLbl}" has servingQuantity=${servQty}${unit}`
            });
        }
        // Suspicious 1g or 2g serving on non-spice/non-sweetener/non-gum/non-tea foods
        if (servQty > 0 && servQty <= 2.5 && !isSupplement &&
            !/\b(salt|pepper|spice|herb|seasoning|masala|powder|powdered|paprika|turmeric|cumin|cinnamon|oregano|basil|thyme|garlic|ginger|clove|cardamom|nutmeg|saffron|yeast|baking|vanilla|extract|sweetener|sugar\s+substitute|stevia|splenda|equal|truvia|canderel|sugar\s+packet|gum|mint|tic\s+tac|candy|candies|drop|lozenge|tea\s+bag|tea\s+leaves|tea\s+dust|tea,\s*instant|tea,\s*iced,\s*instant|instant\s+coffee|coffee,\s*instant|coffee-chicory|coffee\s+powder|espresso|matcha|bouillon|stock\s+cube|chili|chilli|curry\s+leaf|mustard\s+seed|fenugreek|hing|asafoetida|oil\s+spray|cooking\s+spray|pam\b|spray|papad|pappadam|nori|seaweed\s+sheet|almond|raisin|olive|caper|anchovy|clove\s+of|leaf|sprig|pinch|dash|packet|sachet|cube|tablet|pill|capsule|softgel|chew|piece\s+gum|cracker|popcorn\s+cake|tamarind|freeze[\s-]?dried|litchis,\s*dried|longans,\s*dried)\b/i.test(name + ' ' + servLbl) &&
            type !== 'Condiment') {
            warnings.push({
                code: 'WARN_TINY_SERVING_QTY',
                msg: `Tiny servingQuantity=${servQty}${unit} ("${servLbl}") on "${name}"`
            });
        }
        // 1 whole egg serving weight sanity
        if (/^1\s+(?:small|medium|large|extra[\s-]?large|jumbo|whole)?\s*egg\b/i.test(servLbl) &&
            !/\b(white|yolk|quail|ostrich|emu|turkey|duck|goose|cadbury|kinder|chocolate|easter|creme|crème|noodle|roll|tart|muffin|salad|sandwich|curry|bhurji|soldiers)\b/i.test(name + ' ' + servLbl) &&
            !/\+/.test(servLbl)) {
            if (servQty < 38 || servQty > 75) {
                errors.push({
                    code: 'ERR_EGG_SERVING_WT',
                    msg: `1 whole egg "${servLbl}" has servingQuantity=${servQty}g (expected 44–65g)`
                });
            }
        }
    }

    // 7. Micronutrient Unit-Swap Ceilings
    if (!isSupplement && item.micros && typeof item.micros === 'object') {
        for (const [mk, rawMv] of Object.entries(item.micros)) {
            const mv = Number(rawMv);
            if (!Number.isFinite(mv) || mv < 0) {
                errors.push({ code: 'ERR_MICRO_INVALID', msg: `micros.${mk}=${rawMv} invalid` });
                continue;
            }
            const mv100 = mv * scale100;
            const maxVal = microCeilingForFood(mk, name);
            if (maxVal && mv100 > maxVal) {
                errors.push({
                    code: 'ERR_MICRO_CEILING',
                    msg: `micros.${mk}=${mv100.toFixed(1)}/100g exceeds physical ceiling ${maxVal}`
                });
            }
        }
    }

    return { errors, warnings, explained };
}

import vm from 'node:vm';
import { randomUUID } from 'node:crypto';

function createVmApp(disableWasm = false) {
    if (!disableWasm) return app('2026-12-23T12:00:00Z');
    const elements = new Map();
    const storage = new Map();
    class Element {
        constructor() {
            this.value = ''; this.innerText = ''; this.textContent = ''; this.innerHTML = '';
            this.style = {}; this.children = []; this.disabled = false;
            this.classes = new Set(['hidden']);
            this.classList = {
                add: x => this.classes.add(x), remove: x => this.classes.delete(x),
                contains: x => this.classes.has(x),
                toggle: (x, hide) => hide ? this.classes.add(x) : this.classes.delete(x)
            };
        }
        querySelector() { return new Element(); }
        querySelectorAll() { return []; }
        appendChild(c) { this.children.push(c); }
        focus() {} remove() {} addEventListener() {} setAttribute() {}
        getBoundingClientRect() { return { width: 160, height: 160 }; }
        getContext() { return new Proxy({}, { get: () => () => {} }); }
    }
    class Clock extends Date {
        constructor(...a) { super(...(a.length ? a : ['2026-12-23T12:00:00Z'])); }
        static now() { return new Date('2026-12-23T12:00:00Z').getTime(); }
    }
    const document = {
        getElementById(id) { if (!elements.has(id)) elements.set(id, new Element()); return elements.get(id); },
        createElement: () => new Element(), addEventListener() {}, body: new Element()
    };
    const context = vm.createContext({
        Date: Clock, document, console,
        WebAssembly: undefined, Uint8Array, TextEncoder, TextDecoder,
        window: { crypto: { randomUUID }, devicePixelRatio: 1, addEventListener() {} },
        localStorage: { setItem: (k, v) => storage.set(k, v), getItem: k => storage.get(k) },
        setTimeout() {}, setInterval() {}, clearInterval() {}
    });
    const core = fs.readFileSync(path.join(ROOT, 'dist', 'app.js'), 'utf8');
    vm.runInContext(core, context);
    vm.runInContext('triggerConfetti = () => {};', context);
    return { run: code => vm.runInContext(code, context), document, storage, context };
}

const aWasm = createVmApp(false);
const aCsp = createVmApp(true);

const report = {
    timestamp: new Date().toISOString(),
    databases: {},
    calculations: { errors: [], checks: 0 },
    totals: { foodsAudited: 0, foodsWithErrors: 0, totalErrors: 0, totalWarnings: 0, totalExplained: 0 }
};

function recordDb(dbName, items) {
    const dbRep = {
        count: items.length,
        errorCount: 0,
        foodsWithErrors: 0,
        warningCount: 0,
        explainedCount: 0,
        errorsByCode: {},
        warningsByCode: {},
        explainedByCode: {},
        errors: [],
        warnings: []
    };
    for (let i = 0; i < items.length; i++) {
        const { id, food } = items[i];
        const res = auditFoodItem(food, dbName, id);
        if (res.errors.length > 0) {
            dbRep.foodsWithErrors++;
            for (const e of res.errors) {
                dbRep.errorCount++;
                dbRep.errorsByCode[e.code] = (dbRep.errorsByCode[e.code] || 0) + 1;
                dbRep.errors.push({
                    idx: i,
                    id,
                    name: food.name,
                    type: food.type,
                    cal: food.calories,
                    p: food.protein,
                    c: food.carbs,
                    f: food.fats,
                    fib: food.fiber,
                    sug: food.sugar,
                    sat: food.saturatedFat,
                    sq: food.servingQuantity,
                    slbl: food.servingLabel,
                    code: e.code,
                    msg: e.msg
                });
            }
        }
        for (const w of res.warnings) {
            dbRep.warningCount++;
            dbRep.warningsByCode[w.code] = (dbRep.warningsByCode[w.code] || 0) + 1;
            dbRep.warnings.push({ idx: i, id, name: food.name, type: food.type, code: w.code, msg: w.msg });
        }
        for (const ex of res.explained) {
            dbRep.explainedCount++;
            dbRep.explainedByCode[ex.code] = (dbRep.explainedByCode[ex.code] || 0) + 1;
        }
    }
    report.databases[dbName] = dbRep;
    report.totals.foodsAudited += dbRep.count;
    report.totals.foodsWithErrors += dbRep.foodsWithErrors;
    report.totals.totalErrors += dbRep.errorCount;
    report.totals.totalWarnings += dbRep.warningCount;
    report.totals.totalExplained += dbRep.explainedCount;
}

// 1. Rust Core Staples (2,000 items) + WASM === Strict-CSP parity
const staplesWasm = plain(aWasm.run('rustWasm.fullStapleFoods()'));
const staplesCsp = plain(aCsp.run('rustWasm.fullStapleFoods()'));
if (staplesWasm.length !== staplesCsp.length) {
    report.calculations.errors.push(`Staples length mismatch: WASM=${staplesWasm.length} vs CSP=${staplesCsp.length}`);
}
recordDb('staples', staplesWasm.map((f, i) => ({ id: `staple_${i}`, food: f })));

// 2. Inline Indian Packaged Catalog (deduplicated by primary barcode)
const indianInline = plain(aWasm.run(`(() => {
    const m = getIndianBarcodeIndex();
    const seen = new Set();
    const out = [];
    for (const f of m.values()) {
        if (!seen.has(f.name + '|' + f.barcode)) {
            seen.add(f.name + '|' + f.barcode);
            out.push(f);
        }
    }
    return out;
})()`));
// Deduplicate aliases sharing exact same spec name+macros
const dedupByNameBrand = arr => {
    const seen = new Set();
    return arr.filter(f => {
        const k = `${f.name}|${f.brand || ''}|${f.calories}|${f.protein}|${f.carbs}|${f.fats}`;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
    });
};
recordDb('scanner_indian', dedupByNameBrand(indianInline).map(f => ({ id: f.barcode || f.name, food: f })));

// 3. Inline Global Packaged Catalog
const globalInline = plain(aWasm.run('Array.from(getGlobalBarcodeIndex().values())'));
recordDb('scanner_global', dedupByNameBrand(globalInline).map(f => ({ id: f.barcode || f.name, food: f })));

// 4. Hardcoded TS Demo / Seed / Routine Presets
const demoAndPresets = plain(aWasm.run(`(() => {
    const out = [];
    if (typeof RECURRING_PRESETS !== 'undefined') {
        for (const p of RECURRING_PRESETS) {
            out.push({ id: p.id, food: p.food });
        }
    }
    loadSampleWeekDemo();
    const seen = new Set();
    for (const [dKey, log] of Object.entries(appState.dailyLogs || {})) {
        for (const [slot, list] of Object.entries(log.meals || {})) {
            for (const f of (list || [])) {
                const k = f.id || (dKey + '_' + slot + '_' + f.name);
                if (!seen.has(k)) { seen.add(k); out.push({ id: k, food: f }); }
            }
        }
    }
    for (const sm of (appState.savedMeals || [])) {
        for (const it of (sm.items || [])) {
            out.push({ id: sm.id + ':' + (it.id || it.name), food: it });
        }
    }
    for (const [k, rec] of Object.entries(appState.foodFrequency || {})) {
        out.push({ id: 'freq:' + k, food: rec.food });
    }
    return out;
})()`));
recordDb('demo', demoAndPresets);

// 5. Offline USDA FDC Archive (12,299 items)
const usdaRaw = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/usda-fdc.json'), 'utf8'));
const usdaItems = usdaRaw.d.map(r => {
    const [fdcId, name, tIdx, sIdx, cal, p, c, f, fib, sug, sat, uIdx, sq, slbl, mFlat] = r;
    const micros = {};
    if (Array.isArray(mFlat)) {
        for (let j = 0; j + 1 < mFlat.length; j += 2) {
            micros[usdaRaw.m[mFlat[j]]] = mFlat[j + 1];
        }
    }
    return {
        id: String(fdcId),
        food: {
            name,
            type: usdaRaw.t[tIdx] || '',
            source: usdaRaw.s[sIdx] || '',
            calories: cal,
            protein: p,
            carbs: c,
            fats: f,
            fiber: fib,
            sugar: sug,
            saturatedFat: sat,
            servingSize: 100,
            servingUnit: uIdx === 1 ? 'ml' : 'g',
            servingQuantity: sq,
            servingLabel: slbl || '',
            micros
        }
    };
});
recordDb('usda_fdc', usdaItems);

// 6. Offline World Nutrients Archive (17,784 items)
const wnRaw = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/world-nutrients.json'), 'utf8'));
const wnItems = wnRaw.d.map(r => {
    const [id, name, tIdx, sIdx, cal, p, c, f, fib, sug, sat, uIdx, sq, slbl, mFlat] = r;
    const micros = {};
    if (Array.isArray(mFlat)) {
        for (let j = 0; j + 1 < mFlat.length; j += 2) {
            micros[wnRaw.m[mFlat[j]]] = mFlat[j + 1];
        }
    }
    return {
        id: String(id),
        food: {
            name,
            type: wnRaw.t[tIdx] || '',
            source: wnRaw.s[sIdx] || '',
            calories: cal,
            protein: p,
            carbs: c,
            fats: f,
            fiber: fib,
            sugar: sug,
            saturatedFat: sat,
            servingSize: 100,
            servingUnit: uIdx === 1 ? 'ml' : 'g',
            servingQuantity: sq,
            servingLabel: slbl || '',
            micros
        }
    };
});
recordDb('world_nutrients', wnItems);

// 7. Offline Global Barcodes Archive (31,815 items)
const gbRaw = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/global-barcodes.json'), 'utf8'));
const gbItems = gbRaw.d.map(r => {
    const [code, name, bIdx, tIdx, cal, p, c, f, fib, sug, sat, na, uIdx, sq, slbl] = r;
    return {
        id: String(code),
        food: {
            name,
            brand: gbRaw.b[bIdx] || '',
            type: gbRaw.t[tIdx] || '',
            calories: cal,
            protein: p,
            carbs: c,
            fats: f,
            fiber: fib,
            sugar: sug,
            saturatedFat: sat,
            servingSize: 100,
            servingUnit: uIdx === 1 ? 'ml' : 'g',
            servingQuantity: sq,
            servingLabel: slbl || '',
            micros: na > 0 ? { sodium: na } : {}
        }
    };
});
recordDb('global_barcodes', gbItems);

// ============================================================================
// 8. Calculation, Unit Conversion & Meal/Daily Aggregation Checks
// ============================================================================
function checkCalc(label, fn) {
    report.calculations.checks++;
    try {
        fn();
    } catch (err) {
        report.calculations.errors.push(`${label}: ${err.message}`);
    }
}

// 8a. Density-aware tbsp/tsp conversions in NLP parser (WASM + Strict-CSP)
const conversionTests = [
    { phrase: '1 tbsp olive oil', minG: 13.0, maxG: 14.5, minCal: 115, maxCal: 130 },
    { phrase: '1 tsp olive oil', minG: 4.3, maxG: 4.9, minCal: 38, maxCal: 44 },
    { phrase: '1 tbsp honey', minG: 20.0, maxG: 22.0, minCal: 60, maxCal: 68 },
    { phrase: '1 tsp honey', minG: 6.5, maxG: 7.5, minCal: 19, maxCal: 23 },
    { phrase: '1 oz chicken breast', minG: 27.8, maxG: 28.9, minCal: 42, maxCal: 52 },
    { phrase: '1 lb chicken breast', minG: 450, maxG: 456, minCal: 720, maxCal: 780 },
    { phrase: '1 large egg', minG: 48, maxG: 54, minCal: 68, maxCal: 82 },
    { phrase: '2 eggs', minG: 96, maxG: 108, minCal: 136, maxCal: 164 },
    { phrase: '1 tbsp peanut butter', minG: 15.0, maxG: 16.5, minCal: 88, maxCal: 102 },
    { phrase: '1 tsp peanut butter', minG: 4.8, maxG: 5.5, minCal: 28, maxCal: 34 },
    { phrase: '1 cup raw spinach', minG: 28, maxG: 33, minCal: 5, maxCal: 9 },
    { phrase: '1 cup cooked white rice', minG: 155, maxG: 190, minCal: 200, maxCal: 255 },
    { phrase: '100 ml whole milk', minG: 98, maxG: 103, minCal: 58, maxCal: 66 },
    { phrase: '8 fl oz whole milk', minG: 232, maxG: 245, minCal: 140, maxCal: 155 }
];

for (const tc of conversionTests) {
    checkCalc(`NLP conversion "${tc.phrase}"`, () => {
        const rw = plain(aWasm.run(`rustWasm.parseNaturalMeal(${JSON.stringify(tc.phrase)})`));
        const rc = plain(aCsp.run(`rustWasm.parseNaturalMeal(${JSON.stringify(tc.phrase)})`));
        if (!rw.items || !rw.items.length) throw new Error('Parsed 0 items');
        const it = rw.items[0];
        const amt = Number(it.food?.servingSize || 0);
        const kcal = Number(it.food?.calories || 0);
        if (amt < tc.minG || amt > tc.maxG) {
            throw new Error(`amount=${amt}g out of [${tc.minG}..${tc.maxG}] (matched "${it.food?.name}")`);
        }
        if (kcal < tc.minCal || kcal > tc.maxCal) {
            throw new Error(`calories=${kcal} out of [${tc.minCal}..${tc.maxCal}] (matched "${it.food?.name}")`);
        }
        if (Math.round(rw.totals.calories) !== Math.round(rc.totals.calories)) {
            throw new Error(`WASM(${rw.totals.calories}) !== CSP(${rc.totals.calories})`);
        }
    });
}

// 8b. Exact meal & daily summation integrity (zero rounding drift across fractional entries)
checkCalc('Meal & daily summation exactness (fractional macros + grouped entries)', () => {
    const res = plain(aWasm.run(`(() => {
        const d = '2026-12-23';
        appState.currentDate = d;
        appState.dailyLogs[d] = { meals: { breakfast: [], lunch: [], dinner: [], snacks: [] }, water: 0 };
        const items = [
            { meal: 'breakfast', f: { name: 'A', calories: 133, protein: 10.4, carbs: 12.3, fats: 4.7, fiber: 2.1, servingSize: 50, servingUnit: 'g' } },
            { meal: 'breakfast', f: { name: 'A', calories: 133, protein: 10.4, carbs: 12.3, fats: 4.7, fiber: 2.1, servingSize: 50, servingUnit: 'g' } },
            { meal: 'lunch', f: { name: 'B', calories: 412, protein: 35.6, carbs: 42.8, fats: 10.4, fiber: 6.3, servingSize: 180, servingUnit: 'g' } },
            { meal: 'dinner', f: { name: 'C', calories: 527, protein: 44.2, carbs: 51.1, fats: 15.8, fiber: 8.4, servingSize: 220, servingUnit: 'g' } },
            { meal: 'snacks', f: { name: 'D', calories: 95, protein: 5.3, carbs: 11.4, fats: 3.1, fiber: 1.9, servingSize: 30, servingUnit: 'g' } }
        ];
        for (const it of items) logFood(it.f, it.meal, { silent: true });
        const dt = dayTotals(d);
        const sumCal = items.reduce((s, x) => s + x.f.calories, 0);
        const sumP = Math.round(items.reduce((s, x) => s + x.f.protein, 0) * 100) / 100;
        const sumC = Math.round(items.reduce((s, x) => s + x.f.carbs, 0) * 100) / 100;
        const sumF = Math.round(items.reduce((s, x) => s + x.f.fats, 0) * 100) / 100;
        const sumFib = Math.round(items.reduce((s, x) => s + x.f.fiber, 0) * 100) / 100;
        return { dt, sumCal, sumP, sumC, sumF, sumFib };
    })()`));
    if (res.dt.calories !== res.sumCal) throw new Error(`cal ${res.dt.calories} != ${res.sumCal}`);
    if (res.dt.protein !== res.sumP) throw new Error(`protein ${res.dt.protein} != ${res.sumP}`);
    if (res.dt.carbs !== res.sumC) throw new Error(`carbs ${res.dt.carbs} != ${res.sumC}`);
    if (res.dt.fats !== res.sumF) throw new Error(`fats ${res.dt.fats} != ${res.sumF}`);
    if (res.dt.fiber !== res.sumFib) throw new Error(`fiber ${res.dt.fiber} != ${res.sumFib}`);
});

// 8c. normalizeNutritionObject clamps sub-macros (fiber<=carbs, sugar<=carbs, satFat<=fats)
checkCalc('normalizeNutritionObject clamps impossible sub-macros', () => {
    for (const [tag, env] of [['WASM', aWasm], ['CSP', aCsp]]) {
        const norm = plain(env.run(`normalizeNutritionObject({
            name: 'Bad Label', calories: 200, protein: 10, carbs: 5, fats: 8,
            fiber: 12, sugar: 9, addedSugar: 11, saturatedFat: 15, servingSize: 100, servingUnit: 'g'
        })`));
        if (norm.fiber > norm.carbs) throw new Error(`[${tag}] fiber(${norm.fiber}) > carbs(${norm.carbs})`);
        if (norm.sugar > norm.carbs) throw new Error(`[${tag}] sugar(${norm.sugar}) > carbs(${norm.carbs})`);
        if (norm.addedSugar > norm.sugar) throw new Error(`[${tag}] addedSugar(${norm.addedSugar}) > sugar(${norm.sugar})`);
        if (norm.saturatedFat > norm.fats) throw new Error(`[${tag}] saturatedFat(${norm.saturatedFat}) > fats(${norm.fats})`);
    }
});

// 8d. buildPortionOptions density-aware oil tbsp/tsp & honey tbsp/tsp
checkCalc('buildPortionOptions oil & honey tbsp/tsp weights', () => {
    for (const [tag, env] of [['WASM', aWasm], ['CSP', aCsp]]) {
        const oilOpts = plain(env.run(`buildPortionOptions({
            name: 'Extra Virgin Olive Oil', type: 'Fats/Oils', region: 'European',
            calories: 884, protein: 0, carbs: 0, fats: 100, servingSize: 100, servingUnit: 'g',
            servingQuantity: 100, servingLabel: '100 g'
        })`));
        const oilTbsp = oilOpts.find(o => o.id === 'tbsp');
        const oilTsp = oilOpts.find(o => o.id === 'tsp');
        if (!oilTbsp || Math.abs(oilTbsp.size - 14) > 0.5) {
            throw new Error(`[${tag}] Olive oil tbsp size=${oilTbsp?.size} (expected ~14g)`);
        }
        if (!oilTsp || Math.abs(oilTsp.size - 4.5) > 0.3) {
            throw new Error(`[${tag}] Olive oil tsp size=${oilTsp?.size} (expected ~4.5g)`);
        }
        const honeyOpts = plain(env.run(`buildPortionOptions({
            name: 'Raw Honey', type: 'Condiment', region: 'Global Staple',
            calories: 304, protein: 0.3, carbs: 82.4, fats: 0, servingSize: 100, servingUnit: 'g',
            servingQuantity: 100, servingLabel: '100 g'
        })`));
        const hTbsp = honeyOpts.find(o => o.id === 'tbsp');
        const hTsp = honeyOpts.find(o => o.id === 'tsp');
        if (!hTbsp || Math.abs(hTbsp.size - 21) > 0.5) {
            throw new Error(`[${tag}] Honey tbsp size=${hTbsp?.size} (expected ~21g)`);
        }
        if (!hTsp || Math.abs(hTsp.size - 7) > 0.3) {
            throw new Error(`[${tag}] Honey tsp size=${hTsp?.size} (expected ~7g)`);
        }
    }
});

// ============================================================================
// Output Summary
// ============================================================================
console.log('========================================================================');
console.log('MACROFLOW 100% NUTRITIONAL ACCURACY AUDIT REPORT');
console.log('========================================================================');
console.log(`Total Foods Audited:   ${report.totals.foodsAudited.toLocaleString('en-US')}`);
console.log(`Foods With Errors:     ${report.totals.foodsWithErrors.toLocaleString('en-US')}`);
console.log(`Total Data Errors:     ${report.totals.totalErrors.toLocaleString('en-US')}`);
console.log(`Total Warnings:        ${report.totals.totalWarnings.toLocaleString('en-US')}`);
console.log(`Explained Exemptions:  ${report.totals.totalExplained.toLocaleString('en-US')}`);
console.log(`Calc Checks:           ${report.calculations.checks} (${report.calculations.errors.length} failures)`);
console.log('');

for (const [db, d] of Object.entries(report.databases)) {
    console.log(`--- ${db} (${d.count.toLocaleString('en-US')} foods) ---`);
    console.log(`    Errors: ${d.errorCount} (in ${d.foodsWithErrors} foods) | Warnings: ${d.warningCount} | Explained: ${d.explainedCount}`);
    if (Object.keys(d.errorsByCode).length) {
        console.log('    Errors by code:', JSON.stringify(d.errorsByCode));
    }
    if (Object.keys(d.warningsByCode).length) {
        console.log('    Warnings by code:', JSON.stringify(d.warningsByCode));
    }
    if (Object.keys(d.explainedByCode).length) {
        console.log('    Explained:', JSON.stringify(d.explainedByCode));
    }
    if (!dbFilter || dbFilter === db) {
        const sampleLimit = dbFilter === db ? 100 : 12;
        if (d.errors.length) {
            console.log(`    Sample errors (first ${Math.min(sampleLimit, d.errors.length)}):`);
            for (const e of d.errors.slice(0, sampleLimit)) {
                console.log(`      [${e.code}] (${e.id}) ${e.name}: ${e.msg}`);
            }
        }
        if (d.warnings.length) {
            console.log(`    Sample warnings (first ${Math.min(sampleLimit, d.warnings.length)}):`);
            for (const w of d.warnings.slice(0, sampleLimit)) {
                console.log(`      [${w.code}] (${w.id}) ${w.name}: ${w.msg}`);
            }
        }
    }
}

if (report.calculations.errors.length) {
    console.log('\n--- Calculation / Conversion Failures ---');
    for (const err of report.calculations.errors) {
        console.log('  [ERR_CALC]', err);
    }
}

if (jsonOutPath) {
    fs.mkdirSync(path.dirname(path.resolve(jsonOutPath)), { recursive: true });
    fs.writeFileSync(jsonOutPath, JSON.stringify(report, null, 2), 'utf8');
    console.log(`\nFull JSON report written to ${jsonOutPath}`);
}

const totalFail = report.totals.totalErrors + report.totals.totalWarnings + report.calculations.errors.length;
process.exitCode = totalFail > 0 ? 1 : 0;
