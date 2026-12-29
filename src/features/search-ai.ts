// MacroFlow v3.0 — Unified Search, Food Review, Multi-Add, Gemini AI Flows,
// Custom Food Full CRUD & Scalable Recipes / Saved Meals.
// Compiled via `tsconfig.json` (`"outFile": "dist/app.js"`, shared global scope — no ES module syntax).

interface FoodReviewOpenOptions {
    meal?: MealSlot;
    note?: string;
    noteKind?: string;
    onConfirm?: ((portion: FoodItem, meal: MealSlot) => void) | null;
    confirmLabel?: string;
    closeSearchOnAdd?: boolean;
}

interface FoodReviewState {
    food: FoodItem;
    options: PortionOption[];
    optionId: string;
    meal: MealSlot;
    onConfirm: ((portion: FoodItem, meal: MealSlot) => void) | null;
    confirmLabel: string;
    closeSearchOnAdd: boolean;
}

interface AiResultsModalState {
    items: FoodItem[];
    selected: boolean[];
    meal: MealSlot;
}

interface VisionImagePayload {
    dataUrl: string;
    base64: string;
    mimeType: string;
}

interface CustomFoodPrefill extends Partial<FoodItem> {
    meal?: MealSlot;
    onSaved?: (food: FoodItem) => void;
    editId?: string;
}

type SaveMealModalState =
    | { mode: 'create'; meal: MealSlot; foods: FoodItem[] }
    | { mode: 'edit'; savedId: string; foods: FoodItem[] };

const REVIEW_SCALE_MULTIPLIERS: readonly number[] = [0.5, 1, 1.5, 2];

// ============================================================================
// USDA FoodData Central, Open Food Facts & Google Gemini AI Network Layer
// ============================================================================

async function queryUSDAFDC(
    query: string,
    { allowDemo = false }: { allowDemo?: boolean } = {}
): Promise<FoodItem[]> {
    const usdaKey: string = getUsdaKey({ allowDemo });
    if (!usdaKey) return [];
    try {
        const res: Response = await fetchWithTimeout(
            `https://api.nal.usda.gov/fdc/v1/foods/search?api_key=${encodeURIComponent(usdaKey)}&query=${encodeURIComponent(query)}&pageSize=10`
        );
        const data: { foods?: Record<string, any>[] } = (await res.json()) as {
            foods?: Record<string, any>[];
        };
        if (!Array.isArray(data.foods)) return [];
        return data.foods.map((f: Record<string, any>): FoodItem =>
            f.dataType === 'Branded'
                ? foodFromUsdaBranded(f, String(f.gtinUpc || ''))
                : {
                      ...normalizeUSDANutrients(f),
                      name: titleCaseIfShouting(String(f.description || ''))
                  }
        );
    } catch (err: unknown) {
        console.error('USDA Search error:', err);
        return [];
    }
}

async function searchOpenFoodFacts(
    query: string,
    { retries = 1, country = '' }: { retries?: number; country?: string } = {}
): Promise<FoodItem[]> {
    try {
        const normCountry: string = country.trim().toLowerCase();
        const isIndia: boolean = normCountry === 'india';
        const host: string = isIndia ? 'in.openfoodfacts.org' : 'world.openfoodfacts.org';
        const countryParams: string = normCountry
            ? `&tagtype_0=countries&tag_contains_0=contains&tag_0=${encodeURIComponent(normCountry)}`
            : '';
        const fields: string =
            'code,product_name,product_name_en,product_name_fr,product_name_de,product_name_es,product_name_pt,product_name_it,product_name_nl,product_name_pl,product_name_hi,product_name_ja,product_name_ko,product_name_zh,product_name_th,product_name_ar,abbreviated_product_name,generic_name,generic_name_en,brands,nutriments,serving_quantity,serving_quantity_unit,serving_size,quantity,image_front_small_url,countries_tags';
        const url = `https://${host}/cgi/search.pl?search_terms=${encodeURIComponent(query)}&search_simple=1&action=process&json=1&page_size=15${countryParams}&fields=${fields}`;
        const res: Response = await fetchWithTimeout(url);
        if (!res.ok) throw new Error(`Open Food Facts search returned ${res.status}`);
        const data: { products?: Record<string, any>[] } = (await res.json()) as {
            products?: Record<string, any>[];
        };
        const rawProducts: Record<string, any>[] = Array.isArray(data.products) ? data.products : [];
        const parsed: FoodItem[] = rawProducts
            .map((p: Record<string, any>): FoodItem => {
                const food: FoodItem = foodFromOpenFoodFactsProduct(p);
                if (isIndia) {
                    food.region = 'Indian';
                    food.cuisine = 'Indian';
                }
                return food;
            })
            .filter((f: FoodItem): boolean => Boolean(f.hasName && !f.missingNutrition))
            .map((f: FoodItem): FoodItem => ({
                ...f,
                name: f.brand ? `${f.name} (${f.brand})` : f.name
            }));
        if (normCountry && parsed.length === 0) {
            return searchOpenFoodFacts(query, { retries: 0, country: '' }).catch((): FoodItem[] => []);
        }
        return parsed;
    } catch (err: unknown) {
        if (retries > 0) {
            await new Promise<void>((resolve: () => void) => {
                setTimeout(resolve, 800);
            });
            return searchOpenFoodFacts(query, { retries: retries - 1, country });
        }
        console.warn('Open Food Facts search unavailable:', err);
        throw new Error('Open Food Facts search is not responding right now.');
    }
}

function parseModelJson(text: string): any {
    if (!text) throw new Error('The AI returned an empty response.');
    const cleaned: string = String(text)
        .trim()
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/```\s*$/, '');
    return JSON.parse(cleaned);
}

function pickLatestCheapGeminiModels(models: unknown): string[] {
    if (!Array.isArray(models)) return [];
    const seen = new Set<string>();
    const ranked: {
        id: string;
        tier: number;
        isLatestAlias: number;
        major: number;
        minor: number;
        isStable: number;
    }[] = [];

    for (const raw of models) {
        if (!raw || typeof raw !== 'object') continue;
        const entry = raw as { name?: unknown; supportedGenerationMethods?: unknown };
        const methods = Array.isArray(entry.supportedGenerationMethods)
            ? entry.supportedGenerationMethods
            : [];
        if (methods.length > 0 && !methods.includes('generateContent')) continue;

        const id = String(entry.name || '')
            .replace(/^models\//i, '')
            .trim();
        if (!id || seen.has(id)) continue;
        const lower = id.toLowerCase();
        if (!lower.startsWith('gemini-')) continue;
        // Skip specialized media/audio/embedding/tool models and expensive flagship tiers
        if (
            /(?:^|-)(?:tts|audio|live|image|imagen|veo|embedding|embed|aqa|robotics|computer-use|deep-research|nano-banana|vision|bisociative|thinking|learnlm|pro|ultra|argon|carbon|neon)(?:-|$)/i.test(
                lower
            )
        ) {
            continue;
        }

        let tier = 0;
        if (lower.includes('flash-lite')) tier = 3;
        else if (/(?:^|-)(?:lite|nano|mini)(?:-|$)/.test(lower)) tier = 2;
        else if (/(?:^|-)(?:flash|hydrogen)(?:-|$)/.test(lower)) tier = 1;
        if (tier === 0) continue;

        const ver = /^gemini-(\d+)(?:\.(\d+))?/i.exec(lower);
        const major = ver ? Number(ver[1]) || 0 : 0;
        const minor = ver && ver[2] !== undefined ? Number(ver[2]) || 0 : 0;
        const isLatestAlias = /-latest$/i.test(lower) ? 1 : 0;
        const isStable =
            !/(?:^|-)(?:preview|exp|experimental|beta|alpha)(?:-|$)/i.test(lower) &&
            !/-\d{2}-\d{4}$/.test(lower) &&
            !/-\d{3}$/.test(lower)
                ? 1
                : 0;

        seen.add(id);
        ranked.push({ id, tier, isLatestAlias, major, minor, isStable });
    }

    ranked.sort((a, b) => {
        if (b.tier !== a.tier) return b.tier - a.tier;
        if (b.isLatestAlias !== a.isLatestAlias) return b.isLatestAlias - a.isLatestAlias;
        if (b.major !== a.major) return b.major - a.major;
        if (b.minor !== a.minor) return b.minor - a.minor;
        if (b.isStable !== a.isStable) return b.isStable - a.isStable;
        return a.id.length - b.id.length;
    });
    return ranked.map(r => r.id);
}

async function discoverLatestCheapGeminiModels(key: string): Promise<string[]> {
    try {
        const res = await fetchWithTimeout(
            'https://generativelanguage.googleapis.com/v1beta/models?pageSize=100',
            {
                method: 'GET',
                headers: { 'x-goog-api-key': key }
            },
            6000
        );
        if (!res.ok) return [];
        const data = (await res.json()) as { models?: unknown };
        return pickLatestCheapGeminiModels(data?.models);
    } catch (_e) {
        return [];
    }
}

async function callGemini(
    parts: Record<string, unknown>[],
    {
        timeoutMs = 45000,
        schema = null
    }: { timeoutMs?: number; schema?: Record<string, unknown> | null } = {}
): Promise<any> {
    const key: string = getGeminiKey();
    if (!key) throw new Error('Add your Gemini API key in Settings to use AI features.');
    const generationConfig: Record<string, unknown> = {
        responseMimeType: 'application/json',
        temperature: 0.2
    };
    if (schema) generationConfig.responseSchema = schema;

    let res!: Response;
    let data: Record<string, any> = {};
    for (;;) {
        const model: string = GEMINI_MODELS[geminiModelIndex];
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
        try {
            res = await fetchWithTimeout(
                url,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
                    body: JSON.stringify({ contents: [{ parts }], generationConfig })
                },
                timeoutMs
            );
        } catch (err: unknown) {
            const errName: string =
                err && typeof err === 'object' && 'name' in err
                    ? String((err as { name?: unknown }).name)
                    : '';
            throw new Error(
                errName === 'AbortError'
                    ? 'The AI request timed out. Try again.'
                    : 'Could not reach Gemini. Check your connection.'
            );
        }
        data = {};
        try {
            data = (await res.json()) as Record<string, any>;
        } catch (_e) {
            // Non-JSON error page
        }
        const errMsg: string = String(data?.error?.message || '');
        const unavailable: boolean =
            res.status === 404 ||
            (res.status === 400 &&
                /model.*(not found|not supported|unsupported)|no longer available/i.test(errMsg));
        if (unavailable) {
            if (geminiModelIndex < GEMINI_MODELS.length - 1) {
                geminiModelIndex++;
                continue;
            }
            if (!CONFIG.geminiModel && !geminiModelDiscoveryAttempted) {
                geminiModelDiscoveryAttempted = true;
                const discovered = await discoverLatestCheapGeminiModels(key);
                const fresh = discovered.filter(m => !GEMINI_MODELS.includes(m));
                if (fresh.length > 0) {
                    GEMINI_MODELS.push(...fresh);
                    geminiModelIndex++;
                    continue;
                }
            }
        }
        break;
    }

    if (!res.ok) {
        const msg: string = String(data?.error?.message || `Gemini error (${res.status}).`);
        if (res.status === 400 && /api key/i.test(msg)) {
            throw new Error('Gemini rejected the API key. Check it in Settings.');
        }
        if (res.status === 403) {
            throw new Error('This API key is not allowed to use Gemini. Check it in Settings.');
        }
        if (res.status === 429) {
            throw new Error('Gemini rate limit reached. Wait a minute and try again.');
        }
        throw new Error(msg);
    }

    const candidateParts: { text?: string }[] =
        data?.candidates?.[0]?.content?.parts || [];
    const text: string = candidateParts
        .map((p: { text?: string }): string => p.text || '')
        .join('');
    return parseModelJson(text);
}

const AI_FOOD_SCHEMA: string =
    '{"name": string, "calories": number, "protein": number, "carbs": number, "fats": number, "fiber": number, "sugar": number, "addedSugar": number, "saturatedFat": number, "servingSize": number, "servingUnit": "g" | "ml" | "serving", "micros": {"vita": number, "vitd": number, "vite": number, "vitk": number, "vitc": number, "thiamin": number, "riboflavin": number, "niacin": number, "pantothenic": number, "vitb6": number, "biotin": number, "folate": number, "vitb12": number, "calcium": number, "iron": number, "magnesium": number, "phosphorus": number, "zinc": number, "copper": number, "manganese": number, "selenium": number, "iodine": number, "chromium": number, "molybdenum": number, "potassium": number, "sodium": number}}';

const AI_UNITS_NOTE: string =
    'Secondary macros (fiber, sugar, addedSugar, saturatedFat) in grams. Always report carbs as TOTAL carbohydrates (including fiber). Micronutrient units: vita, vitd, vitk, biotin, folate, vitb12, selenium, iodine, chromium, molybdenum in micrograms; all other micros in milligrams. All nutrition values are totals for the stated servingSize.';

async function queryGeminiGroundedSearch(query: string): Promise<FoodItem[]> {
    const prompt = `You are a global nutrition database grounded in USDA, CIQUAL, McCance & Widdowson, MEXT Japan, KFDA Korea, CFCD China, FSANZ, and IFCT India. The user searched for: ${JSON.stringify(query)}.
Return a JSON array of up to 5 plausible matching foods (generic dishes or regional packaged brands worldwide) with typical nutrition per common serving. Each item must match: ${AI_FOOD_SCHEMA}. ${AI_UNITS_NOTE} Return only the JSON array.`;
    const list: unknown = await callGemini([{ text: prompt }], { timeoutMs: 25000 });
    return (Array.isArray(list) ? list : []).map(
        (item: Record<string, unknown>): FoodItem => ({
            ...normalizeNutritionObject(item),
            type: 'AI estimate',
            store: 'AI estimate'
        })
    );
}

async function queryGeminiMealDescription(description: string): Promise<FoodItem[]> {
    const prompt = `You are a careful dietitian experienced with global cuisines (East/Southeast/South Asian, Indian IFCT, Middle Eastern, European, African, Latin American & Caribbean, North American & Oceanian). Split this meal description into separate foods and estimate each portion's nutrition: ${JSON.stringify(description)}.
Use the quantities the user gives and realistic household weights (1 rice bowl ≈ 180–200 g, 1 medium steel katori ≈ 150 g, 1 phulka/roti ≈ 35 g, 1 taco ≈ 90 g, 1 dumpling/gyoza ≈ 28 g, 1 sushi nigiri ≈ 30 g, 1 onigiri ≈ 110 g, 1 croissant ≈ 60 g, 1 falafel ≈ 25 g, 1 idli ≈ 45 g, 1 masala dosa ≈ 150 g); otherwise assume typical portions including realistic cooking oil/sauce/butter/ghee. Return a JSON array where each item matches: ${AI_FOOD_SCHEMA}. ${AI_UNITS_NOTE} Use a short, specific name including the portion (e.g. "Tonkotsu Ramen, 1 bowl", "Chicken Tacos, 2 pcs", "Dal Tadka, 1 katori"). Return only the JSON array.`;
    const list: unknown = await callGemini([{ text: prompt }]);
    if (!Array.isArray(list) || list.length === 0) {
        throw new Error('The AI could not identify any foods. Try adding more detail.');
    }
    return list.map(
        (item: Record<string, unknown>): FoodItem => ({
            ...normalizeNutritionObject(item),
            type: 'AI estimate',
            store: 'AI estimate'
        })
    );
}

async function queryGeminiVisionItems(
    base64Image: string,
    mimeType: string = 'image/jpeg',
    context: string = ''
): Promise<FoodItem[]> {
    const prompt = `You are a careful dietitian estimating the nutrition of the meal in this photo across ALL world cuisines (Japanese bento/teishoku/sushi/ramen, Korean banchan/bibimbap, Chinese dim sum/stir-fry, Southeast Asian noodles/curries, Indian thalis & flatbreads, Middle Eastern mezze/shawarma, European tapas/breakfast/pasta, African jollof/suya/injera, Latin American tacos/empanadas/bowls, and Western plates).
Identify EACH distinct visible dish or food item separately (for example, split a Japanese bento, Korean banchan spread, mezze platter, taco plate, or Indian thali into separate items with clear counts/portions like "Salmon Nigiri, 4 pcs", "Miso Soup, 1 bowl", "Carne Asada Tacos, 2 pcs", "Roti / Chapati, 2 pcs", "Dal Tadka, 1 katori").
Use visual cues and standard global household references when relevant (1 rice bowl ≈ 180–200 g, 1 medium katori ≈ 150 g, 1 phulka/roti ≈ 35 g, 1 taco ≈ 90 g, 1 dumpling/gyoza ≈ 28 g, 1 sushi nigiri ≈ 30 g, 1 croissant ≈ 60 g, 1 falafel ≈ 25 g, and account for realistic cooking oil/butter/ghee/sauces). For packaged cans, bottles, or cartons, read the exact printed net volume/weight on the container (for example 355 ml / 12 fl oz, 473 ml / 16 fl oz tallboy, 500 ml, 710 ml, or 740 ml / 25 fl oz) and keep the "name" concise without conflicting sizes.${context ? ` The user adds: ${JSON.stringify(context)} — trust these details over visual guesses.` : ''}
Return a JSON array of 1 to 10 items, each matching: ${AI_FOOD_SCHEMA}. ${AI_UNITS_NOTE} Set each item's "name" to a clear dish or product name, "servingSize" to its estimated weight in grams (or exact printed ml for drinks), and "servingUnit" to "g" or "ml". If the photo does not show food, return [].`;
    const result: unknown = await callGemini(
        [{ text: prompt }, { inline_data: { mime_type: mimeType, data: base64Image } }],
        { timeoutMs: 60000 }
    );
    const resObj = result && typeof result === 'object' ? (result as Record<string, any>) : null;
    const rawList: Record<string, any>[] = Array.isArray(result)
        ? (result as Record<string, any>[])
        : resObj && Array.isArray(resObj.items)
          ? (resObj.items as Record<string, any>[])
          : resObj && Array.isArray(resObj.foods)
            ? (resObj.foods as Record<string, any>[])
            : resObj
              ? [resObj]
              : [];
    const items: FoodItem[] = rawList
        .filter((it: Record<string, any>): boolean => Boolean(it && String(it.name || '').trim()))
        .map(
            (it: Record<string, any>): FoodItem => ({
                ...normalizeNutritionObject(it),
                type: 'AI estimate',
                store: 'AI photo estimate'
            })
        );
    if (!items.length) throw new Error('No food was recognised in that photo.');
    return items;
}

async function queryGeminiVisionAI(
    base64Image: string,
    mimeType: string = 'image/jpeg',
    context: string = ''
): Promise<FoodItem> {
    const items: FoodItem[] = await queryGeminiVisionItems(base64Image, mimeType, context);
    return items[0];
}

const LABEL_SCHEMA: Record<string, unknown> = {
    type: 'OBJECT',
    properties: {
        readable: { type: 'BOOLEAN' },
        name: { type: 'STRING' },
        brand: { type: 'STRING' },
        basis: { type: 'STRING', enum: ['serving', '100g', '100ml'] },
        servingSize: { type: 'NUMBER' },
        servingUnit: { type: 'STRING', enum: ['g', 'ml'] },
        servingLabel: { type: 'STRING' },
        calories: { type: 'NUMBER' },
        protein: { type: 'NUMBER' },
        carbs: { type: 'NUMBER' },
        fats: { type: 'NUMBER' },
        fiber: { type: 'NUMBER', nullable: true },
        sugar: { type: 'NUMBER', nullable: true },
        addedSugar: { type: 'NUMBER', nullable: true },
        saturatedFat: { type: 'NUMBER', nullable: true },
        sodiumMg: { type: 'NUMBER', nullable: true },
        potassiumMg: { type: 'NUMBER', nullable: true },
        calciumMg: { type: 'NUMBER', nullable: true },
        ironMg: { type: 'NUMBER', nullable: true },
        vitaminDMcg: { type: 'NUMBER', nullable: true }
    },
    required: [
        'readable',
        'basis',
        'servingSize',
        'servingUnit',
        'calories',
        'protein',
        'carbs',
        'fats'
    ]
};

async function queryGeminiNutritionLabel(
    images: { base64: string; mimeType: string }[]
): Promise<LabelReadingInput> {
    const prompt = `You transcribe international nutrition labels from photos of packaged food across ALL world regulatory standards: US FDA, Canada CFIA (bilingual EN/FR), EU Reg 1169/2011 & UK, Australia/NZ FSANZ, China GB 28050, Japan, Korea, Latin America (Mexico NOM-051 / Brazil ANVISA), Middle East (SFDA/GSO), South Africa, and India FSSAI. Photo 1 is the nutrition facts panel${images.length > 1 ? '; photo 2 is the front of the pack' : ''}.
Copy the numbers exactly as printed — never estimate or invent values.
- IGNORE PERCENTAGE COLUMNS: Never read "% DV", "% Daily Value", "% VQ", "% RI", "% RDA", "NRV%", "%VD", or "% 1일 영양성분 기준치" as grams, mg, or kcal!
- EU / UK / AUSTRALIA / NZ / SOUTH AFRICA AVAILABLE CARBS: On EU, UK, Australian/NZ, and South African labels, "Carbohydrate / Glucides / Kohlenhydrate / Hidratos de carbono" lists AVAILABLE carbs (excluding Fibre/Ballaststoffe/Fibres). For those labels, set carbs = printed available carbohydrate + printed fiber so carbs represents TOTAL carbohydrates (matching US/Canada/Japan/India). For US FDA, Canada CFIA, Japan, Korea, China, Brazil, Mexico, and India labels, carbohydrate already includes fiber — copy as printed.
- ENERGY / KILOJOULES: Return calories in kcal. If only kJ is printed (common in China GB 28050 能量 kJ, Australia/NZ FSANZ, or some EU labels), divide kJ by 4.184.
- SALT TO SODIUM: Return sodiumMg in mg. If only Salt / Sel / Salz / Sal / 食塩相当量 is printed in grams, set sodiumMg = salt (g) × 400. (On Korean 나트륨, Chinese 钠, US/CA Sodium labels printed in mg, copy mg directly.)
- SERVING VS PER 100g/100ml: If the label has a per-serving (Per Serve / Par portion / 1食あたり / 1회 제공량 / Por porción) column with a gram or ml amount, use it: basis "serving", servingSize = that amount, servingUnit "g" or "ml", servingLabel = the household measure (e.g. "1 packet (70 g)", "2 biscuits (38 g)", "1 can (330 ml)"). Otherwise use the Per 100 g / Per 100 ml column: basis "100g" or "100ml", servingSize 100, servingLabel "" (or Net Wt for single-serve packs while keeping servingSize 100 to match the column read).
- fats = total fat (Fett / Matières grasses / Grasas / Gorduras / 脂質 / 지방 / 脂肪). fiber, sugar, addedSugar, saturatedFat in grams when printed, else null. potassiumMg, calciumMg, ironMg in mg and vitaminDMcg in mcg when printed, else null.
- name: product name (in English/Latin script if shown, or original script) from front of pack or label, or "" if not visible. brand: brand if visible, else "".
- readable: false if photo 1 does not show a legible nutrition label; then set numbers to 0.`;
    const parts: Record<string, unknown>[] = [
        { text: prompt },
        ...images.map((img: { base64: string; mimeType: string }): Record<string, unknown> => ({
            inline_data: { mime_type: img.mimeType, data: img.base64 }
        }))
    ];
    const result: unknown = await callGemini(parts, { timeoutMs: 60000, schema: LABEL_SCHEMA });
    return (Array.isArray(result) ? result[0] : result) as LabelReadingInput;
}

async function queryGeminiBarcodeDigits(image: {
    base64: string;
    mimeType: string;
}): Promise<{ digits: string; readable: boolean }> {
    const prompt = `This photo shows a retail product barcode from anywhere in the world (EAN-13, EAN-8, UPC-A, UPC-E, Japan JAN-13/JAN-8, or GTIN-14). Read the human-readable digits printed directly under or beside the vertical black-and-white bars, left to right, including the small digits at the far left and right edges. IGNORE non-barcode numbers such as India's 14-digit FSSAI Lic. No., batch/lot numbers, production/expiry dates, or phone numbers. Return only digits in "digits" (no spaces). If any digit is unreadable, set readable to false and give your best reading.`;
    const schema: Record<string, unknown> = {
        type: 'OBJECT',
        properties: { digits: { type: 'STRING' }, readable: { type: 'BOOLEAN' } },
        required: ['digits', 'readable']
    };
    const result: unknown = await callGemini(
        [
            { text: prompt },
            { inline_data: { mime_type: image.mimeType, data: image.base64 } }
        ],
        { timeoutMs: 30000, schema }
    );
    const r: { digits?: unknown; readable?: unknown } = (
        Array.isArray(result) ? result[0] : result
    ) as { digits?: unknown; readable?: unknown };
    return {
        digits: String(r?.digits || '').replace(/\D/g, ''),
        readable: r?.readable !== false
    };
}

function requireGemini(): boolean {
    if (getGeminiKey()) return true;
    showToast(
        'Add a Gemini key in Profile → Sync & AI to use this feature.',
        'warn',
        typeof openSettingsModal === 'function'
            ? {
                  label: 'Set up key',
                  onClick: (): void => {
                      openSettingsModal();
                      setSettingsSection('sync');
                      const aiSec = byId<HTMLDetailsElement>('settings-ai-section');
                      if (aiSec) {
                          aiSec.open = true;
                          aiSec.scrollIntoView?.({ block: 'start' });
                      }
                  }
              }
            : null
    );
    return false;
}

// ============================================================================
// Unified Search Screen, Multi-Add & Food Results
// ============================================================================

const SEARCH_PAGE_SIZE = 30;
const SEARCH_CUISINE_REGIONS: readonly string[] = [
    'all',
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
];

let currentSearchMealSlot: MealSlot = 'breakfast';
let searchRequestId = 0;
let lastSearchQueryText: string = '';
let lastSearchSourceKey: string = '';
let lastSearchResults: FoodItem[] = [];
let lastMatchedMeals: SavedMeal[] = [];
let selectedSearchFoods: FoodItem[] = [];
let activeSearchCuisineFilter: string = 'all';
let visibleSearchResultLimit: number = SEARCH_PAGE_SIZE;
let lastRenderedFoods: FoodItem[] = [];
let lastRenderedPending: boolean = false;
let lastRenderedMatchedMeals: SavedMeal[] = [];

function currentSearchSourceKey(): string {
    const c = (id: string): string => (domEl(id)?.checked ?? true ? '1' : '0');
    return [
        c('source-toggle-staples'),
        c('source-toggle-custom'),
        c('source-toggle-off'),
        c('source-toggle-usda'),
        c('source-toggle-ai')
    ].join('');
}

function searchFoodIdentityKey(food: FoodItem | null | undefined): string {
    if (!food) return '';
    if (food.id) return `id:${String(food.id)}`;
    return [
        String(food.name || '').trim().toLowerCase(),
        Math.round((Number(food.calories) || 0) * 10),
        Math.round((Number(food.servingSize) || 0) * 10),
        String(food.servingUnit || '').trim().toLowerCase(),
        String(food.store || '').trim().toLowerCase()
    ].join('|');
}

function normalizeCuisineRegionFilter(rawRegion: unknown): string {
    if (typeof rawRegion !== 'string') return 'all';
    const cleaned: string = rawRegion
        .replace(/&amp;/gi, '&')
        .trim();
    if (!cleaned || cleaned.toLowerCase() === 'all') return 'all';
    const lower: string = cleaned.toLowerCase();
    for (let i = 0; i < SEARCH_CUISINE_REGIONS.length; i++) {
        if (SEARCH_CUISINE_REGIONS[i].toLowerCase() === lower) {
            return SEARCH_CUISINE_REGIONS[i];
        }
    }
    return 'all';
}

function backFromFoodSearch(): void {
    if (domEl('search-options-panel').classList.contains('hidden')) closeFoodSearchModal();
    else toggleSearchOptions(false);
}

function toggleSearchOptions(expand?: boolean): void {
    const panel = domEl('search-options-panel');
    const toggle = domEl('search-filter-toggle');
    const open = expand ?? panel.classList.contains('hidden');
    if (!open && panel.contains?.(document.activeElement)) toggle.focus({ preventScroll: true });
    panel.classList.toggle('hidden', !open);
    toggle.setAttribute('aria-expanded', String(open));
    if (!open) domEl('search-scroll').scrollTop = 0;
}

function syncSearchFilterSummary(): void {
    const labels: string[] = [];
    if (activeSearchDensityFilter !== 'all') {
        const names: Record<Exclude<SearchDensityFilter, 'all'>, string> = {
            usuals: 'Usuals', packaged: 'Packaged', high_protein: 'High protein',
            high_fiber: 'High fiber', low_carb: 'Low carb', custom: 'My foods'
        };
        labels.push(names[activeSearchDensityFilter]);
    }
    if (activeSearchCuisineFilter !== 'all') {
        labels.push(activeSearchCuisineFilter === 'Global Staple' ? 'Basics' : activeSearchCuisineFilter);
    }
    domEl('search-filter-label').innerText = currentSearchSourceKey().includes('0') ? 'Filters · Sources' : 'Filters';
    domEl('search-active-filters').classList.toggle('hidden', !labels.length);
    domEl('search-filter-summary').innerText = labels.join(' · ');
}

function syncDensityChipsUI(): void {
    syncSearchFilterSummary();
    const chipsWrap: any = domEl('search-filter-chips');
    if (chipsWrap && typeof chipsWrap.querySelectorAll === 'function') {
        chipsWrap.querySelectorAll('button[data-filter]').forEach((b: any): void => {
            const rawFilter: string = String(
                b.dataset?.filter ??
                    (typeof b.getAttribute === 'function' ? b.getAttribute('data-filter') : '') ??
                    ''
            ).trim();
            const on: boolean = rawFilter === activeSearchDensityFilter;
            b.classList?.toggle?.('is-active', on);
            if (typeof b.setAttribute === 'function') b.setAttribute('aria-pressed', String(on));
        });
    }
}

function syncCuisineChipsUI(): void {
    syncSearchFilterSummary();
    const chipsWrap: any = domEl('search-cuisine-chips');
    if (chipsWrap && typeof chipsWrap.querySelectorAll === 'function') {
        chipsWrap.querySelectorAll('button[data-cuisine]').forEach((b: any): void => {
            const rawAttr: unknown =
                b.dataset?.cuisine ??
                (typeof b.getAttribute === 'function' ? b.getAttribute('data-cuisine') : '');
            const chipRegion: string = normalizeCuisineRegionFilter(rawAttr);
            const on: boolean = chipRegion === activeSearchCuisineFilter;
            b.classList?.toggle?.('is-active', on);
            if (typeof b.setAttribute === 'function') b.setAttribute('aria-pressed', String(on));
        });
    }
}

function fastDedupeFoodList(list: FoodItem[]): FoodItem[] {
    const seen: Set<string> = new Set<string>();
    const out: FoodItem[] = [];
    for (let i = 0; i < list.length; i++) {
        const f: FoodItem | undefined = list[i];
        if (!f) continue;
        const nameCompact: string = String(f.name || '').toLowerCase().replace(/\s+/g, '');
        const calStr: string =
            f.calories !== undefined && f.calories !== null ? String(f.calories) : 'undefined';
        const key: string = `${nameCompact}|${calStr}`;
        if (!seen.has(key)) {
            seen.add(key);
            out.push(f);
        }
    }
    return out;
}

function getDisplayCuisineLabel(food: FoodItem | null | undefined): string {
    if (!food) return '';
    const cuisine: string = String(food.cuisine || '').trim();
    if (cuisine && !/^(global\s*staple|generic|none|all)$/i.test(cuisine)) {
        return cuisine;
    }
    const region: string = String(food.region || '').trim();
    if (region && !/^(global\s*staple|generic|none|all)$/i.test(region)) {
        return region;
    }
    return '';
}

function cuisineBadge(food: FoodItem | null | undefined): string {
    const label: string = getDisplayCuisineLabel(food);
    if (!label) return '';
    return `<span class="badge cuisine">${escapeHTML(label)}</span>`;
}

function refreshActiveSearchModalAfterMutation(): void {
    if (!isOverlayOpen('modal-food-search')) return;
    const q: string = String(domEl('food-search-input')?.value || '').trim();
    if (q || activeSearchCuisineFilter !== 'all' || activeSearchDensityFilter !== 'all') {
        void triggerMainSearch();
    } else {
        renderOftenLoggedSection();
    }
}

function onSearchSourceToggleChange(): void {
    syncSearchFilterSummary();
    refreshActiveSearchModalAfterMutation();
}

function refreshEmptyQueryCuisineResultsAfterFavoriteToggle(): void {
    if (
        isOverlayOpen('modal-food-search') &&
        !lastSearchQueryText &&
        activeSearchDensityFilter === 'all' &&
        activeSearchCuisineFilter !== 'all' &&
        lastRenderedFoods.length > 0
    ) {
        renderSearchResults(lastRenderedFoods, {
            pending: lastRenderedPending,
            matchedMeals: lastRenderedMatchedMeals
        });
    }
}

type MacroHelperKind = 'protein' | 'carbs' | 'fats' | 'fiber';
let activeSearchMacroHint: MacroHelperKind | null = null;
let searchSessionAddedCount = 0;
let searchSessionAddedKcal = 0;

function updateSearchQuickDoneBar(): void {
    const bar: any = domEl('search-quick-done-bar');
    if (!bar) return;
    const hide: boolean = searchSessionAddedCount <= 0 || selectedSearchFoods.length > 0;
    bar.classList.toggle('hidden', hide);
    const txt: any = domEl('search-quick-done-text');
    if (txt && !hide) {
        const kcal: number = Math.round(searchSessionAddedKcal);
        txt.innerText =
            kcal > 0
                ? `${searchSessionAddedCount} added · +${kcal.toLocaleString('en-US')} kcal`
                : `${searchSessionAddedCount} added`;
    }
}

function recordSearchQuickAdd(loggedFood: FoodItem | null | undefined): void {
    searchSessionAddedCount += 1;
    searchSessionAddedKcal += Math.max(0, Number(loggedFood?.calories) || 0);
    updateSearchBudgetPill();
    renderSearchMacroHint();
    updateSearchQuickDoneBar();
}

function onSearchQuickAddUndone(removedFood: FoodItem | null | undefined): void {
    if (!isOverlayOpen('modal-food-search')) return;
    if (searchSessionAddedCount > 0) {
        searchSessionAddedCount = Math.max(0, searchSessionAddedCount - 1);
        searchSessionAddedKcal = Math.max(
            0,
            searchSessionAddedKcal - Math.max(0, Number(removedFood?.calories) || 0)
        );
    }
    updateSearchBudgetPill();
    renderSearchMacroHint();
    updateSearchQuickDoneBar();
}

function updateSearchBudgetPill(): void {
    const pill: any = domEl('search-budget-pill');
    if (!pill) return;
    const d: string = appState.currentDate;
    const goalKcal: number = Math.max(0, Number(dayGoal(d)) || 0);
    const eatenKcal: number = Math.max(0, Number(dayTotals(d).calories) || 0);
    const rem: number = goalKcal - eatenKcal;
    if (goalKcal > 0) {
        pill.innerText =
            rem >= 0
                ? `${Math.round(rem).toLocaleString('en-US')} left`
                : `${Math.round(Math.abs(rem)).toLocaleString('en-US')} over`;
        if (pill.classList) {
            pill.classList.remove('hidden');
            pill.classList.toggle('is-over', rem < 0);
        }
    } else if (pill.classList) {
        pill.classList.add('hidden');
    }
}

function renderSearchMacroHint(): void {
    const box: any = domEl('search-macro-hint');
    if (!box) return;
    if (!activeSearchMacroHint) {
        box.innerHTML = '';
        box.classList.add('hidden');
        return;
    }
    const d: string = appState.currentDate;
    const totals = dayTotals(d);
    const targets = appState.targets || ({} as any);
    const isNetCarb: boolean = appState.settings?.carbMode === 'net';
    let label = 'Protein';
    let logged = Math.round(Number(totals.protein) || 0);
    let target = Math.max(1, Math.round(Number(targets.protein) || 150));
    let tip = 'High-protein';
    let tone = 'protein';

    if (activeSearchMacroHint === 'fiber') {
        label = 'Fiber';
        logged = Math.round(Number(totals.fiber) || 0);
        target = Math.max(1, Math.round(Number(targets.fiber) || 28));
        tip = 'High-fiber';
        tone = 'fiber';
    } else if (activeSearchMacroHint === 'carbs') {
        label = isNetCarb ? 'Net carbs' : 'Carbs';
        logged = Math.round(Number(isNetCarb ? totals.netCarbs : totals.carbs) || 0);
        target = Math.max(
            1,
            Math.round(
                isNetCarb
                    ? Math.max(10, (Number(targets.carbs) || 200) - (Number(targets.fiber) || 28))
                    : Number(targets.carbs) || 200
            )
        );
        tip = target - logged <= 15 ? 'Low-carb' : 'Search & log';
        tone = 'carbs';
    } else if (activeSearchMacroHint === 'fats') {
        label = 'Fat';
        logged = Math.round(Number(totals.fats) || 0);
        target = Math.max(1, Math.round(Number(targets.fats) || 65));
        tip = 'Search & log';
        tone = 'fat';
    }

    const rem: number = target - logged;
    const remTxt: string =
        rem > 0 ? `${rem}g left` : rem === 0 ? 'Goal hit' : `${Math.abs(rem)}g over`;
    if (box.classList) {
        box.classList.remove('hidden', 'is-protein', 'is-carbs', 'is-fat', 'is-fiber');
        box.classList.add(`is-${tone}`);
    } else {
        box.className = `search-macro-hint is-${tone}`;
    }
    box.innerHTML = `
        <span class="smh-dot" aria-hidden="true"></span>
        <span class="smh-text"><b>${escapeHTML(label)}</b> · ${logged}/${target}g · <strong>${escapeHTML(remTxt)}</strong> <small>· ${escapeHTML(tip)}</small></span>
        <button type="button" class="smh-clear" onclick="clearSearchMacroHint()" aria-label="Clear macro hint">${svgIcon('xmark')}</button>
    `;
}

function clearSearchMacroHint(): void {
    activeSearchMacroHint = null;
    renderSearchMacroHint();
    if (activeSearchDensityFilter !== 'all') {
        setSearchDensityFilter('all');
    }
}

function handleMacroVesselKey(event: KeyboardEvent, macro: MacroHelperKind): void {
    if (!event) return;
    if ((event.target as HTMLElement | null)?.id === 'carb-mode-toggle') return;
    if (event.key === 'Enter' || event.key === ' ') {
        if (typeof event.preventDefault === 'function') event.preventDefault();
        openMacroHelperSearch(macro);
    }
}

function openMacroHelperSearch(macro: MacroHelperKind): void {
    openFoodSearchModal(guessMealForNow());
    activeSearchMacroHint = macro;
    renderSearchMacroHint();
    if (macro === 'protein') {
        setSearchDensityFilter('high_protein');
    } else if (macro === 'fiber') {
        setSearchDensityFilter('high_fiber');
    } else if (macro === 'carbs') {
        const d: string = appState.currentDate;
        const totals = dayTotals(d);
        const targetCarbs: number = Math.max(1, Number(appState.targets?.carbs) || 200);
        if (targetCarbs - (Number(totals.carbs) || 0) <= 15) {
            setSearchDensityFilter('low_carb');
        }
    }
}

const RECENT_SEARCH_STORAGE_KEY = 'mf_recent_searches';

function loadRecentSearches(): string[] {
    try {
        if (typeof localStorage === 'undefined') return [];
        const raw: string | null = localStorage.getItem(RECENT_SEARCH_STORAGE_KEY);
        const parsed: unknown = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed)
            ? parsed.filter((x: unknown): x is string => typeof x === 'string' && x.trim().length >= 2).slice(0, 6)
            : [];
    } catch (_e) {
        return [];
    }
}

function saveRecentSearch(rawQuery: string): void {
    const q: string = String(rawQuery || '').trim();
    if (q.length < 2 || q.length > 48 || /^\d{6,}$/.test(q.replace(/[\s-]/g, ''))) return;
    const prev: string[] = loadRecentSearches().filter(
        (item: string): boolean => item.toLowerCase() !== q.toLowerCase()
    );
    prev.unshift(q);
    try {
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem(RECENT_SEARCH_STORAGE_KEY, JSON.stringify(prev.slice(0, 6)));
        }
    } catch (_e) {
        // ignore storage quota failures
    }
}

function clearRecentSearches(): void {
    try {
        if (typeof localStorage !== 'undefined') {
            if (typeof localStorage.removeItem === 'function') {
                localStorage.removeItem(RECENT_SEARCH_STORAGE_KEY);
            } else {
                localStorage.setItem(RECENT_SEARCH_STORAGE_KEY, '[]');
            }
        }
    } catch (_e) {
        // ignore
    }
    renderRecentSearchChips();
}

function applyRecentSearch(query: string): void {
    const input: any = domEl('food-search-input');
    if (input) input.value = query;
    onFoodSearchInput(input);
    void triggerMainSearch();
}

function renderRecentSearchChips(): void {
    const box: any = domEl('search-recent-chips');
    if (!box) return;
    const currentQ: string = String(domEl('food-search-input')?.value || '').trim();
    const list: string[] = currentQ ? [] : loadRecentSearches();
    box.innerHTML = '';
    if (!list.length) {
        box.classList.add('hidden');
        return;
    }
    box.classList.remove('hidden');
    list.forEach((term: string): void => {
        const chip: any = document.createElement('button');
        chip.type = 'button';
        chip.className = 'search-recent-chip';
        chip.innerHTML = `${svgIcon('clock-rotate-left')}<span>${escapeHTML(term)}</span>`;
        chip.onclick = (): void => applyRecentSearch(term);
        box.appendChild(chip);
    });
    const clearBtn: any = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'search-recent-chip is-clear';
    clearBtn.innerText = 'Clear';
    clearBtn.onclick = (): void => clearRecentSearches();
    box.appendChild(clearBtn);
}

function resetSearchFilters(): void {
    if (domEl('search-active-filters').contains?.(document.activeElement)) {
        domEl('search-filter-toggle').focus({ preventScroll: true });
    }
    activeSearchMacroHint = null;
    renderSearchMacroHint();
    activeSearchDensityFilter = 'all';
    activeSearchCuisineFilter = 'all';
    visibleSearchResultLimit = SEARCH_PAGE_SIZE;
    syncDensityChipsUI();
    syncCuisineChipsUI();
    const q: string = String(domEl('food-search-input')?.value || '').trim();
    if (q) {
        void triggerMainSearch();
    } else {
        refreshEmptyQuerySearchResults();
    }
}

function createFoodFromSearchQuery(): void {
    const q: string = String(domEl('food-search-input')?.value || '').trim();
    if (typeof openCustomFoodModal === 'function') {
        openCustomFoodModal(q ? { name: q } : null);
    }
}

function quickAddFromSearchQuery(): void {
    const q: string = String(domEl('food-search-input')?.value || '').trim();
    openQuickLogModal(currentSearchMealSlot, q || undefined);
}

function openFoodSearchModal(meal?: MealSlot): void {
    searchRequestId++;
    currentSearchMealSlot = meal && MEAL_KEYS.includes(meal) ? meal : guessMealForNow();
    const shouldFocusInput: boolean = prefersPointer();
    showOverlay('modal-food-search', { focus: !shouldFocusInput });
    toggleSearchOptions(false);
    const searchInput: any = domEl('food-search-input');
    if (searchInput) searchInput.value = '';
    domEl('modal-food-search')?.classList?.remove('is-searching');
    domEl('food-search-clear-btn')?.classList?.add('hidden');
    const resBox: any = domEl('search-results-container');
    if (resBox) resBox.innerHTML = '';
    const aiBox: any = domEl('search-ai-results');
    if (aiBox) aiBox.innerHTML = '';
    domEl('smart-search-debug')?.classList?.add('hidden');
    domEl('often-logged-panel')?.classList?.remove('hidden');
    selectedSearchFoods = [];
    searchSessionAddedCount = 0;
    searchSessionAddedKcal = 0;
    lastSearchQueryText = '';
    lastSearchSourceKey = '';
    lastSearchResults = [];
    lastMatchedMeals = [];
    lastRenderedFoods = [];
    lastRenderedPending = false;
    lastRenderedMatchedMeals = [];
    activeSearchDensityFilter = 'all';
    activeSearchCuisineFilter = 'all';
    activeSearchMacroHint = null;
    visibleSearchResultLimit = SEARCH_PAGE_SIZE;
    syncDensityChipsUI();
    syncCuisineChipsUI();
    renderSearchMacroHint();
    renderRecentSearchChips();
    updateSearchBudgetPill();
    updateMultiAddBar();
    updateSearchQuickDoneBar();
    setSearchMeal(currentSearchMealSlot);
    scheduleFoodSearchArchivePreload();
    if (shouldFocusInput && searchInput && typeof searchInput.focus === 'function') {
        if (typeof requestAnimationFrame === 'function') {
            requestAnimationFrame((): void => {
                if (isOverlayOpen('modal-food-search')) {
                    try {
                        searchInput.focus({ preventScroll: true });
                    } catch (_e) {
                        searchInput.focus();
                    }
                }
            });
        } else {
            searchInput.focus();
        }
    }
}

let searchArchivePreloadTimers: Array<ReturnType<typeof setTimeout>> = [];
let searchBodyScrollTrackerBound = false;
let lastSearchBodyScrollAt = 0;

function cancelFoodSearchArchivePreload(): void {
    if (typeof clearTimeout === 'function') {
        for (let i = 0; i < searchArchivePreloadTimers.length; i++) {
            clearTimeout(searchArchivePreloadTimers[i]);
        }
    }
    searchArchivePreloadTimers = [];
}

function scheduleFoodSearchArchivePreload(): void {
    cancelFoodSearchArchivePreload();
    if (typeof window === 'undefined' || typeof setTimeout !== 'function') return;

    if (
        !searchBodyScrollTrackerBound &&
        typeof document !== 'undefined' &&
        typeof document.querySelector === 'function'
    ) {
        const searchBody = document.querySelector('#modal-food-search .screen-body') as HTMLElement | null;
        if (searchBody && typeof searchBody.addEventListener === 'function') {
            searchBodyScrollTrackerBound = true;
            searchBody.addEventListener(
                'scroll',
                (): void => {
                    lastSearchBodyScrollAt = Date.now();
                },
                { passive: true }
            );
        }
    }

    const scheduleStep = (delayMs: number, task: () => void): void => {
        const run = (): void => {
            if (!isOverlayOpen('modal-food-search')) return;
            const sinceScroll = Date.now() - lastSearchBodyScrollAt;
            if (lastSearchBodyScrollAt > 0 && sinceScroll < 450) {
                searchArchivePreloadTimers.push(setTimeout(run, 500 - sinceScroll + 80));
                return;
            }
            const ric = (window as any).requestIdleCallback;
            if (typeof ric === 'function') {
                ric(
                    (): void => {
                        if (!isOverlayOpen('modal-food-search')) return;
                        if (lastSearchBodyScrollAt > 0 && Date.now() - lastSearchBodyScrollAt < 350) {
                            searchArchivePreloadTimers.push(setTimeout(run, 420));
                            return;
                        }
                        task();
                    },
                    { timeout: 1400 }
                );
            } else {
                task();
            }
        };
        searchArchivePreloadTimers.push(setTimeout(run, delayMs));
    };

    scheduleStep(420, (): void => {
        if (typeof preloadOfflineUsdaArchive === 'function') preloadOfflineUsdaArchive();
    });
    scheduleStep(1100, (): void => {
        if (
            typeof loadOfflineWorldNutrientsArchive === 'function' &&
            typeof canLoadOfflineWorldNutrients === 'function' &&
            canLoadOfflineWorldNutrients()
        ) {
            void loadOfflineWorldNutrientsArchive();
        }
    });
    scheduleStep(1900, (): void => {
        if (
            typeof loadOfflineGlobalBarcodesArchive === 'function' &&
            typeof canLoadOfflineGlobalBarcodes === 'function' &&
            canLoadOfflineGlobalBarcodes()
        ) {
            void loadOfflineGlobalBarcodesArchive();
        }
    });
}

function clearFoodSearchInput(): void {
    const searchInput: any = domEl('food-search-input');
    if (searchInput) {
        searchInput.value = '';
        searchInput.focus?.();
    }
    domEl('food-search-clear-btn')?.classList?.add('hidden');
    onFoodSearchInput(searchInput);
}

function setSearchMeal(meal: MealSlot): void {
    currentSearchMealSlot = MEAL_KEYS.includes(meal) ? meal : guessMealForNow();
    setSegActive('search-meal-seg', currentSearchMealSlot);
    renderOftenLoggedSection(currentSearchMealSlot, { syncCuisineResults: false });
}

function closeFoodSearchModal(): void {
    cancelFoodSearchArchivePreload();
    hideOverlay('modal-food-search');
    searchRequestId++;
    selectedSearchFoods = [];
    searchSessionAddedCount = 0;
    searchSessionAddedKcal = 0;
    activeSearchMacroHint = null;
    renderSearchMacroHint();
    updateMultiAddBar();
    updateSearchQuickDoneBar();
}

function handleSearchKeyUp(event: KeyboardEvent): void {
    if (event.key === 'Enter') void triggerMainSearch();
}

function findCustomPackForFood(food: FoodItem): FoodItem | undefined {
    if (!food || !Array.isArray(appState.customPacks) || appState.customPacks.length === 0) {
        return undefined;
    }
    if (food.id) {
        const byIdMatch: FoodItem | undefined = appState.customPacks.find(
            (c: FoodItem): boolean => c.id === food.id
        );
        if (byIdMatch) return byIdMatch;
    }
    if (typeof BUILTIN_STAPLE_REF_NAMES !== 'undefined' && BUILTIN_STAPLE_REF_NAMES.has(food)) {
        return undefined;
    }
    const foodType: string = String(food.type || '').trim();
    if (foodType && !/^custom\b/i.test(foodType)) {
        return undefined;
    }
    const targetName: string = String(food.name || '').trim().toLowerCase();
    if (!targetName) return undefined;
    const targetBrand: string = String(food.brand || '').trim().toLowerCase();
    return appState.customPacks.find((c: FoodItem): boolean => {
        if (String(c.name || '').trim().toLowerCase() !== targetName) return false;
        const cBrand: string = String(c.brand || '').trim().toLowerCase();
        return !targetBrand || !cBrand || cBrand === targetBrand;
    });
}

function isCustomPackFood(food: FoodItem): boolean {
    return Boolean(findCustomPackForFood(food)?.id);
}

interface StapleRowDisplayCache {
    name: string;
    rawCal: number | undefined;
    rawPro: number | undefined;
    rawSize: number | undefined;
    rawUnit: string | undefined;
    kcal: number;
    protein: number;
    iconHtml: string;
    sourceBadgeHtml: string;
    cuisineBadgeHtml: string;
    portionDesc: string;
}

const STAPLE_ROW_DISPLAY_CACHE: WeakMap<FoodItem, StapleRowDisplayCache> = new WeakMap<
    FoodItem,
    StapleRowDisplayCache
>();
const ROW_META_KEY_CACHE: Map<string, StapleRowDisplayCache> = new Map<string, StapleRowDisplayCache>();

function getFoodRowDisplayMeta(food: FoodItem): {
    kcal: number;
    protein: number;
    iconHtml: string;
    sourceBadgeHtml: string;
    cuisineBadgeHtml: string;
    portionDesc: string;
} {
    const refCached: StapleRowDisplayCache | undefined = STAPLE_ROW_DISPLAY_CACHE.get(food);
    if (
        refCached &&
        refCached.name === food.name &&
        refCached.rawCal === food.calories &&
        refCached.rawPro === food.protein &&
        refCached.rawSize === food.servingSize &&
        refCached.rawUnit === food.servingUnit
    ) {
        return refCached;
    }

    const cacheKey: string = `${food.name || ''}|${food.calories ?? ''}|${food.protein ?? ''}|${food.servingSize ?? ''}|${food.servingUnit || ''}|${food.servingQuantity ?? ''}|${food.servingLabel || ''}|${food.type || ''}|${food.cuisine || ''}|${food.region || ''}|${food.store || ''}|${food.source || ''}|${food.barcode || ''}`;
    const keyCached: StapleRowDisplayCache | undefined = ROW_META_KEY_CACHE.get(cacheKey);
    if (keyCached) {
        STAPLE_ROW_DISPLAY_CACHE.set(food, keyCached);
        return keyCached;
    }

    // Slim payload omits 26-entry micros & aliases for 6x smaller WASM FFI serialization
    const slimFood: FoodItem = {
        name: food.name,
        type: food.type,
        calories: food.calories,
        protein: food.protein,
        carbs: food.carbs,
        fats: food.fats,
        fiber: food.fiber,
        servingSize: food.servingSize,
        servingUnit: food.servingUnit,
        servingQuantity: food.servingQuantity,
        servingLabel: food.servingLabel
    } as FoodItem;
    const shown: FoodItem = defaultPortionFood(slimFood);
    const meta: StapleRowDisplayCache = {
        name: String(food.name || ''),
        rawCal: food.calories,
        rawPro: food.protein,
        rawSize: food.servingSize,
        rawUnit: food.servingUnit,
        kcal: Math.round(Number(shown.calories) || 0),
        protein: Math.round((Number(shown.protein) || 0) * 10) / 10,
        iconHtml: foodIconHtml(food, 'sm'),
        sourceBadgeHtml: sourceBadge(food),
        cuisineBadgeHtml: cuisineBadge(food),
        portionDesc: portionDescription(slimFood)
    };
    STAPLE_ROW_DISPLAY_CACHE.set(food, meta);
    if (ROW_META_KEY_CACHE.size >= 500) {
        ROW_META_KEY_CACHE.clear();
    }
    ROW_META_KEY_CACHE.set(cacheKey, meta);
    return meta;
}

function renderFoodResultRow(food: FoodItem, container: any): void {
    if (!container) return;
    const rowMeta = getFoodRowDisplayMeta(food);
    const row: any = document.createElement('div');
    row.className = 'result';
    const foodKey: string = searchFoodIdentityKey(food);
    const selected: boolean = Boolean(
        foodKey && selectedSearchFoods.some((f: FoodItem): boolean => searchFoodIdentityKey(f) === foodKey)
    );
    row.classList.toggle('is-selected', selected);

    const matchedCustom: FoodItem | undefined = findCustomPackForFood(food);
    const editableCustomId: string | undefined = matchedCustom?.id;
    const editBtnHtml: string = editableCustomId
        ? `<button type="button" class="icon-btn custom-edit-btn" aria-label="Edit ${escapeHTML(food.name)}" title="Edit custom food">${svgIcon('pen')}</button>`
        : '';
    const pinned: boolean = typeof isFavoriteFood === 'function' && isFavoriteFood(food);
    const freqCount: number = typeof getFoodFrequencyCount === 'function' ? getFoodFrequencyCount(food) : 0;
    const countTag: string = freqCount >= 2 ? `<span class="result-freq">×${freqCount}</span>` : '';
    const favBtnHtml: string = `<button type="button" class="icon-btn result-fav${pinned ? ' is-active' : ''}" aria-pressed="${pinned}" aria-label="${pinned ? 'Unpin' : 'Pin'} ${escapeHTML(food.name)} to Usuals" title="${pinned ? 'Pinned in Usuals' : 'Pin to Usuals'}">${svgIcon(pinned ? 'star-solid' : 'star')}</button>`;
    const actionIcon: string = appState.multiAddEnabled
        ? selected
            ? 'check'
            : 'square'
        : 'plus';

    const pressed = appState.multiAddEnabled ? ` aria-pressed="${selected}"` : '';
    const portion = rowMeta.portionDesc.replace(/^1 serving · /, '');
    row.innerHTML = `
        <button type="button" class="result-open"${pressed}>
            ${rowMeta.iconHtml}
            <span class="result-main">
                <span class="result-name">${escapeHTML(food.name)}</span>
                <span class="result-meta">${rowMeta.sourceBadgeHtml}${rowMeta.cuisineBadgeHtml}<span>${escapeHTML(portion)}</span>${countTag}</span>
                <span class="result-nutrients"><b>${rowMeta.kcal} kcal</b> · ${rowMeta.protein} g protein</span>
            </span>
        </button>
        ${favBtnHtml}
        ${editBtnHtml}
        <button type="button" class="result-add"${pressed} aria-label="${appState.multiAddEnabled ? 'Select' : 'Quick add'} ${escapeHTML(food.name)}">${svgIcon(actionIcon)}</button>
    `;

    row.onclick = (): void => {
        if (appState.multiAddEnabled) {
            toggleSearchFoodSelection(food, row);
            return;
        }
        openFoodReview(food, { meal: currentSearchMealSlot, closeSearchOnAdd: true });
    };
    const favBtn: any = row.querySelector('.result-fav');
    if (favBtn) {
        favBtn.onclick = (e: Event): void => {
            e.stopPropagation();
            if (typeof toggleFavoriteFood === 'function') {
                toggleFavoriteFood(food);
            } else {
                refreshEmptyQueryCuisineResultsAfterFavoriteToggle();
            }
        };
    }

    if (editableCustomId) {
        const editBtn: any = row.querySelector('.custom-edit-btn');
        if (editBtn) {
            const targetId: string = editableCustomId;
            editBtn.onclick = (e: Event): void => {
                e.stopPropagation();
                editCustomFood(targetId);
            };
        }
    }

    const addBtn: any = row.querySelector('.result-add');
    if (addBtn) {
        addBtn.onclick = (e: Event): void => {
            e.stopPropagation();
            if (appState.multiAddEnabled) {
                toggleSearchFoodSelection(food, row);
                return;
            }
            const activeQ: string = String(domEl('food-search-input')?.value || '').trim();
            if (activeQ) saveRecentSearch(activeQ);
            const logged: FoodItem = logFood(defaultPortionFood(food), currentSearchMealSlot);
            recordSearchQuickAdd(logged);
            addBtn.innerHTML = svgIcon('check');
            addBtn.classList?.add('is-added');
            setTimeout((): void => {
                addBtn.innerHTML = svgIcon('plus');
                addBtn.classList?.remove('is-added');
            }, 1400);
        };
    }

    container.appendChild(row);
}

function renderOftenLoggedSection(
    meal: MealSlot = currentSearchMealSlot,
    { syncCuisineResults = true }: { syncCuisineResults?: boolean } = {}
): void {
    if (syncCuisineResults) {
        refreshEmptyQueryCuisineResultsAfterFavoriteToggle();
    }
    const list: any = domEl('often-logged-list');
    const header: any = domEl('often-logged-header');
    if (!list || !header) return;
    list.innerHTML = '';

    const savedBox: any = domEl('saved-meals-list');
    if (savedBox) {
        savedBox.innerHTML = '';
        renderSavedMealsList(savedBox);
    }

    const usuals: FoodItem[] =
        typeof getMostUsualFoods === 'function'
            ? getMostUsualFoods(12, meal).map((u: UsualFoodEntry): FoodItem => u.food)
            : [...getSuggestionsForMeal(meal), ...getRecentFoods(12)];
    const seen: Set<string> = new Set<string>();
    const foods: FoodItem[] = usuals
        .filter((f: FoodItem): boolean => {
            const key: string = (f.name || '').toLowerCase();
            if (!key || seen.has(key)) return false;
            seen.add(key);
            return true;
        })
        .slice(0, 12);

    // Always surface ALL custom foods under "My foods" so users can edit/delete them anytime
    const customs: FoodItem[] = (appState.customPacks || []).slice().reverse();

    const createBatchTarget = (host: any): any =>
        typeof document !== 'undefined' && typeof document.createDocumentFragment === 'function'
            ? document.createDocumentFragment()
            : host;
    const commitBatchTarget = (host: any, batch: any): void => {
        if (batch && batch !== host && typeof host.appendChild === 'function') {
            host.appendChild(batch);
        }
    };

    if (foods.length === 0 && customs.length === 0) {
        header.innerText = 'Popular basics';
        const batch: any = createBatchTarget(list);
        localFoodDatabase
            .slice(0, 6)
            .forEach((food: FoodItem): void => renderFoodResultRow(food, batch));
        const totalOfflineCount: number =
            localFoodDatabase.length > 44
                ? localFoodDatabase.length
                : rustWasm.listCuisines().reduce((acc: number, c: { count?: number }): number => acc + (c.count || 0), 0);
        const browseBtn: any = document.createElement('button');
        browseBtn.type = 'button';
        browseBtn.id = 'browse-all-offline-btn';
        browseBtn.className = 'btn btn-soft show-more-btn';
        const browseLabel: string = `Browse all ${totalOfflineCount.toLocaleString()} offline foods`;
        browseBtn.innerText = browseLabel;
        browseBtn.textContent = browseLabel;
        browseBtn.innerHTML = escapeHTML(browseLabel);
        browseBtn.onclick = (): void => {
            browseAllOfflineFoods();
        };
        batch.appendChild(browseBtn);
        commitBatchTarget(list, batch);
        return;
    }

    const batch: any = createBatchTarget(list);
    if (foods.length > 0) {
        header.innerText = `Your usuals · ${MEAL_LABELS[meal]}`;
        foods.forEach((food: FoodItem): void => renderFoodResultRow(food, batch));
    } else {
        header.innerText = `My foods (${customs.length})`;
    }

    if (customs.length) {
        if (foods.length > 0) {
            const label: any = document.createElement('p');
            label.className = 'list-label';
            label.style.margin = '16px 0 8px';
            label.innerText = `My foods (${customs.length})`;
            batch.appendChild(label);
        }
        customs.forEach((food: FoodItem): void =>
            renderFoodResultRow(food.type ? food : { ...food, type: 'Custom Import' }, batch)
        );
    }
    commitBatchTarget(list, batch);
}

function renderSearchResults(
    foods: FoodItem[],
    {
        pending = false,
        matchedMeals = []
    }: { pending?: boolean; matchedMeals?: SavedMeal[] } = {}
): void {
    const safeFoods: FoodItem[] = Array.isArray(foods) ? foods : [];
    const safeMeals: SavedMeal[] = Array.isArray(matchedMeals) ? matchedMeals : [];
    lastRenderedFoods = safeFoods;
    lastRenderedPending = Boolean(pending);
    lastRenderedMatchedMeals = safeMeals;

    const container: any = domEl('search-results-container');
    if (!container) return;
    container.innerHTML = '';

    const frag: any =
        typeof document !== 'undefined' && typeof document.createDocumentFragment === 'function'
            ? document.createDocumentFragment()
            : container;

    if (safeMeals.length > 0) {
        const mealHeader: any = document.createElement('p');
        mealHeader.className = 'list-label mb-2';
        mealHeader.innerText = `My meals & recipes (${safeMeals.length})`;
        frag.appendChild(mealHeader);
        safeMeals.forEach((m: SavedMeal): void => renderSavedMealRow(m, frag));
    }

    if (safeFoods.length > 0) {
        const label: any = document.createElement('p');
        label.className = 'list-label mb-2';
        if (safeMeals.length > 0) label.style.marginTop = '12px';
        label.innerText = `Results (${safeFoods.length})`;
        frag.appendChild(label);

        const visible: FoodItem[] = safeFoods.slice(0, visibleSearchResultLimit);
        visible.forEach((food: FoodItem): void => renderFoodResultRow(food, frag));

        const remaining: number = safeFoods.length - visible.length;
        if (remaining > 0) {
            const moreText: string = `Show more (${remaining} remaining)`;
            const moreBtn: any = document.createElement('button');
            moreBtn.type = 'button';
            moreBtn.className = 'btn btn-soft show-more-btn';
            moreBtn.innerText = moreText;
            moreBtn.textContent = moreText;
            moreBtn.innerHTML = escapeHTML(moreText);
            moreBtn.onclick = (): void => {
                loadMoreSearchResults();
            };
            frag.appendChild(moreBtn);
        }
    }

    if (pending) {
        const wrap: any = document.createElement('div');
        wrap.className = 'mf-skel-wrap';
        wrap.setAttribute?.('aria-busy', 'true');
        wrap.innerHTML = `
            <p class="state-msg">${svgIcon('circle-notch spin')}<span>Searching online databases…</span></p>
            <div class="mf-skel-row"><span class="mf-skel mf-skel-ico"></span><div class="mf-skel-body"><span class="mf-skel mf-skel-title"></span><span class="mf-skel mf-skel-sub"></span></div><span class="mf-skel mf-skel-kcal"></span></div>
            <div class="mf-skel-row"><span class="mf-skel mf-skel-ico"></span><div class="mf-skel-body"><span class="mf-skel mf-skel-title short"></span><span class="mf-skel mf-skel-sub"></span></div><span class="mf-skel mf-skel-kcal"></span></div>
        `;
        frag.appendChild(wrap);
        if (frag !== container && typeof container.appendChild === 'function') {
            container.appendChild(frag);
        }
    } else if (!safeFoods.length && !safeMeals.length) {
        const qText: string = String(domEl('food-search-input')?.value || '').trim();
        const hasFilter: boolean =
            activeSearchDensityFilter !== 'all' || activeSearchCuisineFilter !== 'all';
        const shortQ: string = qText.length > 26 ? `${qText.slice(0, 25)}…` : qText;
        const titleHtml: string = qText
            ? `No matches for “${escapeHTML(shortQ)}”`
            : 'No matching foods found';
        const subHtml: string = hasFilter
            ? 'Clear the filters to search more foods, or create your own.'
            : 'Try a simpler name, scan a barcode, or log it right away.';
        const filterBtnHtml: string = hasFilter
            ? `<button type="button" id="search-reset-filters-btn" class="btn btn-primary btn-sm" onclick="resetSearchFilters()">${svgIcon('filter')}<span>Show all foods</span></button>`
            : '';
        const createLbl: string = qText ? `Create “${escapeHTML(shortQ)}”` : 'Create food';
        container.innerHTML = `<div id="search-empty-recovery" class="search-empty-recovery">
            <span class="ser-ico" aria-hidden="true">${svgIcon('magnifying-glass')}</span>
            <p class="ser-title">${titleHtml}</p>
            <p class="ser-sub">${subHtml}</p>
            <div class="ser-actions">
                ${filterBtnHtml}
                <button type="button" id="search-empty-create-btn" class="btn ${hasFilter ? 'btn-soft' : 'btn-primary'} btn-sm" onclick="createFoodFromSearchQuery()">${svgIcon('pen')}<span>${createLbl}</span></button>
                <button type="button" id="search-empty-quick-btn" class="btn btn-soft btn-sm" onclick="quickAddFromSearchQuery()">${svgIcon('bolt')}<span>Quick add</span></button>
                <button type="button" id="search-empty-scan-btn" class="btn btn-soft btn-sm" onclick="openScannerModal(currentSearchMealSlot)">${svgIcon('barcode')}<span>Scan</span></button>
            </div>
        </div>`;
    } else if (frag !== container && typeof container.appendChild === 'function') {
        container.appendChild(frag);
    }
}

function loadMoreSearchResults(): void {
    if (!Array.isArray(lastRenderedFoods) || lastRenderedFoods.length <= visibleSearchResultLimit) {
        return;
    }
    visibleSearchResultLimit += SEARCH_PAGE_SIZE;
    renderSearchResults(lastRenderedFoods, {
        pending: lastRenderedPending,
        matchedMeals: lastRenderedMatchedMeals
    });
}

type SearchDensityFilter =
    | 'all'
    | 'usuals'
    | 'packaged'
    | 'high_protein'
    | 'high_fiber'
    | 'low_carb'
    | 'custom';
let activeSearchDensityFilter: SearchDensityFilter = 'all';

function isBuiltinPackagedFood(food: FoodItem): boolean {
    if (!food) return false;
    if (food.barcode && String(food.barcode).trim().length >= 8) return true;
    const src: string = String(food.source || '');
    return /Verified (?:Indian|Global)/i.test(src);
}

let emptyBuiltinSliceCacheSource: FoodItem[] | null = null;
let emptyBuiltinSliceCacheLen: number = -1;
const emptyBuiltinSliceCache: Map<string, FoodItem[]> = new Map();

function applyDensityFilterAndSort(foods: FoodItem[]): FoodItem[] {
    const mode: SearchDensityFilter = activeSearchDensityFilter;
    if (mode === 'all') return foods;
    if (mode === 'usuals') {
        const hasFav: boolean = typeof isFavoriteFood === 'function';
        const hasFreq: boolean = typeof getFoodFrequencyCount === 'function';
        const tagged: Array<[FoodItem, number, number]> = [];
        for (let i: number = 0; i < foods.length; i++) {
            const f: FoodItem = foods[i];
            const fav: number = hasFav && isFavoriteFood(f) ? 1 : 0;
            const freq: number = hasFreq ? getFoodFrequencyCount(f) : 0;
            if (fav || freq >= 1) tagged.push([f, fav, freq]);
        }
        tagged.sort((a, b): number => (b[1] !== a[1] ? b[1] - a[1] : b[2] - a[2]));
        return tagged.map((t): FoodItem => t[0]);
    }
    if (mode === 'packaged') {
        return foods.filter((f: FoodItem): boolean => isBuiltinPackagedFood(f));
    }
    if (mode === 'custom') {
        return foods.filter((f: FoodItem): boolean => isCustomPackFood(f));
    }
    if (mode === 'high_protein') {
        const tagged: Array<[FoodItem, number]> = [];
        for (let i: number = 0; i < foods.length; i++) {
            const f: FoodItem = foods[i];
            const p: number = Number(f.protein) || 0;
            const c: number = Number(f.calories) || 0;
            if (p >= 5 && c > 0) tagged.push([f, p / (c > 1 ? c : 1)]);
        }
        tagged.sort((a, b): number => b[1] - a[1]);
        return tagged.map((t): FoodItem => t[0]);
    }
    if (mode === 'high_fiber') {
        const tagged: Array<[FoodItem, number]> = [];
        for (let i: number = 0; i < foods.length; i++) {
            const f: FoodItem = foods[i];
            const fib: number = Number(f.fiber) || 0;
            if (fib >= 2.5) tagged.push([f, fib]);
        }
        tagged.sort((a, b): number => b[1] - a[1]);
        return tagged.map((t): FoodItem => t[0]);
    }
    if (mode === 'low_carb') {
        const tagged: Array<[FoodItem, number, number]> = [];
        for (let i: number = 0; i < foods.length; i++) {
            const f: FoodItem = foods[i];
            const cals: number = Number(f.calories) || 0;
            if (cals < 20) continue;
            const rawNet: number = (Number(f.carbs) || 0) - (Number(f.fiber) || 0);
            const net: number = rawNet > 0 ? rawNet : 0;
            if (net <= 12) tagged.push([f, net, Number(f.protein) || 0]);
        }
        tagged.sort((a, b): number => (a[1] !== b[1] ? a[1] - b[1] : b[2] - a[2]));
        return tagged.map((t): FoodItem => t[0]);
    }
    return foods.slice();
}

function browseAllOfflineFoods(): void {
    searchRequestId++;
    lastSearchQueryText = '';
    lastSearchSourceKey = '';
    visibleSearchResultLimit = SEARCH_PAGE_SIZE;
    const aiBox: any = domEl('search-ai-results');
    if (aiBox) aiBox.innerHTML = '';
    domEl('smart-search-debug')?.classList?.add('hidden');
    domEl('often-logged-panel')?.classList?.add('hidden');
    lastMatchedMeals = [];
    const wantCustom: boolean = Boolean(domEl('source-toggle-custom')?.checked ?? true);
    const wantStaples: boolean = Boolean(domEl('source-toggle-staples')?.checked ?? true);
    const customList: FoodItem[] = wantCustom ? (appState.customPacks || []).slice().reverse() : [];
    const staplesList: FoodItem[] = wantStaples
        ? localFoodDatabase.length > 44
            ? localFoodDatabase
            : rustWasm.fullStapleFoods()
        : [];
    const pool: FoodItem[] =
        customList.length === 0 ? staplesList : fastDedupeFoodList([...customList, ...staplesList]);
    lastSearchResults = pool;
    renderSearchResults(lastSearchResults, { pending: false, matchedMeals: [] });
}

function refreshEmptyQuerySearchResults(): void {
    searchRequestId++;
    lastSearchQueryText = '';
    lastSearchSourceKey = '';
    domEl('modal-food-search')?.classList?.remove('is-searching');
    const aiBox: any = domEl('search-ai-results');
    if (aiBox) aiBox.innerHTML = '';
    domEl('smart-search-debug')?.classList?.add('hidden');

    if (activeSearchCuisineFilter === 'all' && activeSearchDensityFilter === 'all') {
        lastSearchResults = [];
        lastMatchedMeals = [];
        lastRenderedFoods = [];
        lastRenderedPending = false;
        lastRenderedMatchedMeals = [];
        visibleSearchResultLimit = SEARCH_PAGE_SIZE;
        domEl('often-logged-panel')?.classList?.remove('hidden');
        const resBox: any = domEl('search-results-container');
        if (resBox) resBox.innerHTML = '';
        return;
    }

    domEl('often-logged-panel')?.classList?.add('hidden');
    lastMatchedMeals = [];

    const hasCuisine: boolean = activeSearchCuisineFilter !== 'all';
    const cuisineLower: string = hasCuisine ? activeSearchCuisineFilter.toLowerCase() : '';

    if (activeSearchDensityFilter === 'usuals') {
        const usuals: FoodItem[] =
            typeof getMostUsualFoods === 'function'
                ? getMostUsualFoods(200, currentSearchMealSlot).map((u: UsualFoodEntry): FoodItem => u.food)
                : getRecentFoods(200);
        lastSearchResults = hasCuisine
            ? usuals.filter((f: FoodItem): boolean => matchesFoodCuisineFilter(f, cuisineLower))
            : usuals;
        renderSearchResults(lastSearchResults, { pending: false, matchedMeals: [] });
        return;
    }

    if (activeSearchDensityFilter === 'packaged') {
        const inlinePackaged: FoodItem[] =
            typeof getAllBuiltinPackagedFoods === 'function'
                ? getAllBuiltinPackagedFoods(hasCuisine ? activeSearchCuisineFilter : undefined)
                : [];
        const archivePackaged: FoodItem[] =
            inlinePackaged.length < 30 &&
            typeof browseOfflineGlobalBarcodesByRegion === 'function' &&
            isOfflineGlobalBarcodesReady()
                ? browseOfflineGlobalBarcodesByRegion(
                      hasCuisine ? activeSearchCuisineFilter : undefined,
                      60
                  )
                : [];
        lastSearchResults =
            archivePackaged.length > 0
                ? fastDedupeFoodList([...inlinePackaged, ...archivePackaged])
                : inlinePackaged;
        renderSearchResults(lastSearchResults, { pending: false, matchedMeals: [] });
        return;
    }

    if (activeSearchDensityFilter === 'custom') {
        const customs: FoodItem[] = (appState.customPacks || []).slice().reverse();
        lastSearchResults = hasCuisine
            ? customs.filter((f: FoodItem): boolean => matchesFoodCuisineFilter(f, cuisineLower))
            : customs;
        renderSearchResults(lastSearchResults, { pending: false, matchedMeals: [] });
        return;
    }

    const wantCustom: boolean = Boolean(domEl('source-toggle-custom')?.checked ?? true);
    const wantStaples: boolean = Boolean(domEl('source-toggle-staples')?.checked ?? true);
    const customList: FoodItem[] = wantCustom
        ? (appState.customPacks || [])
              .slice()
              .reverse()
              .filter((f: FoodItem): boolean => !hasCuisine || matchesFoodCuisineFilter(f, cuisineLower))
        : [];

    const canMemoBuiltin: boolean =
        wantStaples &&
        customList.length === 0 &&
        localFoodDatabase.length > 44 &&
        typeof BUILTIN_STAPLE_REF_NAMES !== 'undefined';
    if (canMemoBuiltin) {
        if (
            emptyBuiltinSliceCacheSource !== localFoodDatabase ||
            emptyBuiltinSliceCacheLen !== localFoodDatabase.length
        ) {
            emptyBuiltinSliceCache.clear();
            emptyBuiltinSliceCacheSource = localFoodDatabase;
            emptyBuiltinSliceCacheLen = localFoodDatabase.length;
        }
        const cacheKey: string = `${activeSearchCuisineFilter}|${activeSearchDensityFilter}`;
        const cached: FoodItem[] | undefined = emptyBuiltinSliceCache.get(cacheKey);
        if (
            cached &&
            cached.every((f: FoodItem): boolean => BUILTIN_STAPLE_REF_NAMES.get(f) === f.name)
        ) {
            lastSearchResults = cached;
            renderSearchResults(lastSearchResults, { pending: false, matchedMeals: [] });
            return;
        }
    }

    let staplesList: FoodItem[] = [];
    if (wantStaples) {
        if (hasCuisine) {
            staplesList =
                localFoodDatabase.length > 44
                    ? localFoodDatabase.filter((f: FoodItem): boolean =>
                          matchesFoodCuisineFilter(f, cuisineLower)
                      )
                    : rustWasm.searchStaplesByCuisine('', activeSearchCuisineFilter, 2000);
        } else {
            staplesList = localFoodDatabase;
        }
    }

    const allBuiltinStaples: boolean =
        customList.length === 0 &&
        typeof BUILTIN_STAPLE_REF_NAMES !== 'undefined' &&
        staplesList.every((f: FoodItem): boolean => BUILTIN_STAPLE_REF_NAMES.get(f) === f.name);
    const pool: FoodItem[] = allBuiltinStaples
        ? staplesList
        : fastDedupeFoodList([...customList, ...staplesList]);
    lastSearchResults =
        activeSearchDensityFilter === 'all' ? pool : applyDensityFilterAndSort(pool);
    if (canMemoBuiltin && allBuiltinStaples) {
        emptyBuiltinSliceCache.set(
            `${activeSearchCuisineFilter}|${activeSearchDensityFilter}`,
            lastSearchResults
        );
    }
    renderSearchResults(lastSearchResults, { pending: false, matchedMeals: [] });
}

function setSearchCuisineFilter(regionId: string): void {
    activeSearchCuisineFilter = normalizeCuisineRegionFilter(regionId);
    visibleSearchResultLimit = SEARCH_PAGE_SIZE;
    syncCuisineChipsUI();

    const q: string = String(domEl('food-search-input')?.value || '').trim();
    if (!q) {
        refreshEmptyQuerySearchResults();
    } else {
        void triggerMainSearch();
    }
}

function setSearchDensityFilter(rawMode: string): void {
    const valid: SearchDensityFilter[] = [
        'all',
        'usuals',
        'packaged',
        'high_protein',
        'high_fiber',
        'low_carb',
        'custom'
    ];
    activeSearchDensityFilter = valid.includes(rawMode as SearchDensityFilter)
        ? (rawMode as SearchDensityFilter)
        : 'all';
    visibleSearchResultLimit = SEARCH_PAGE_SIZE;
    syncDensityChipsUI();

    const q: string = String(domEl('food-search-input')?.value || '').trim();
    if (!q) {
        refreshEmptyQuerySearchResults();
    } else if (q !== lastSearchQueryText || currentSearchSourceKey() !== lastSearchSourceKey) {
        void triggerMainSearch();
    } else if (activeSearchDensityFilter === 'packaged') {
        const hasCuisine: boolean = activeSearchCuisineFilter !== 'all';
        const cuisineArg: string | undefined = hasCuisine ? activeSearchCuisineFilter : undefined;
        const packagedHits: FoodItem[] =
            typeof searchAllBuiltinPackagedOffline === 'function'
                ? searchAllBuiltinPackagedOffline(q, 60, cuisineArg)
                : [];
        const archivePackagedHits: FoodItem[] =
            typeof searchOfflineGlobalBarcodes === 'function' && isOfflineGlobalBarcodesReady()
                ? searchOfflineGlobalBarcodes(q, 40, cuisineArg)
                : [];
        const merged: FoodItem[] = dedupeFoods([
            ...applyDensityFilterAndSort(lastSearchResults),
            ...packagedHits,
            ...archivePackagedHits
        ]);
        renderSearchResults(merged, { pending: false, matchedMeals: [] });
    } else {
        renderSearchResults(applyDensityFilterAndSort(lastSearchResults), {
            pending: lastRenderedPending,
            matchedMeals:
                activeSearchDensityFilter === 'all' && activeSearchCuisineFilter === 'all'
                    ? lastMatchedMeals
                    : []
        });
    }
}

function onFoodSearchInput(inputEl: { value?: string } | null): void {
    toggleSearchOptions(false);
    const rawVal: string = String(inputEl?.value ?? domEl('food-search-input')?.value ?? '');
    domEl('food-search-clear-btn')?.classList?.toggle('hidden', rawVal.length === 0);
    const q: string = rawVal.trim();
    domEl('modal-food-search')?.classList?.toggle('is-searching', q.length > 0);
    const aiBox: any = domEl('search-ai-results');
    if (aiBox) aiBox.innerHTML = '';

    if (!q) {
        renderRecentSearchChips();
        refreshEmptyQuerySearchResults();
        return;
    }
    domEl('search-recent-chips')?.classList?.add('hidden');

    const digitOnly: string = q.replace(/[\s-]/g, '');
    const isBarcodeQuery: boolean = /^\d{8,14}$/.test(digitOnly);
    searchRequestId++;
    visibleSearchResultLimit = SEARCH_PAGE_SIZE;
    domEl('often-logged-panel')?.classList?.add('hidden');
    if (q.length < 2) {
        lastSearchQueryText = '';
        lastSearchResults = [];
        lastMatchedMeals = [];
        lastRenderedFoods = [];
        lastRenderedPending = false;
        lastRenderedMatchedMeals = [];
        domEl('smart-search-debug').classList.add('hidden');
        domEl('search-results-container').innerHTML = '<p class="state-msg">Type one more character to see matches.</p>';
        return;
    }

    const isFssaiQuery: boolean =
        isBarcodeQuery &&
        typeof isLikelyFssaiLicense === 'function' &&
        isLikelyFssaiLicense(digitOnly) &&
        !isValidGtin(digitOnly);
    const isInstoreQuery: boolean =
        isBarcodeQuery &&
        typeof isInstoreVariableBarcode === 'function' &&
        isInstoreVariableBarcode(digitOnly);
    const debugBox: any = domEl('smart-search-debug');
    if (debugBox) {
        if (isFssaiQuery) {
            debugBox.classList.remove('hidden');
            debugBox.innerHTML =
                'That looks like a 14-digit <b style="color:var(--text)">FSSAI Lic. No.</b> — scan or enter the 13-digit <b style="color:var(--text)">890…</b> barcode instead.';
        } else if (isInstoreQuery) {
            debugBox.classList.remove('hidden');
            debugBox.innerHTML =
                'That looks like a store-weighed <b style="color:var(--text)">deli / bakery variable-weight barcode</b> — search the food by name or tap Scan to read its label.';
        } else {
            debugBox.classList.add('hidden');
        }
    }

    const wantCustom: boolean = Boolean(domEl('source-toggle-custom')?.checked ?? true);
    const wantStaples: boolean = Boolean(domEl('source-toggle-staples')?.checked ?? true);
    const wantOff: boolean = Boolean(domEl('source-toggle-off')?.checked ?? true);
    const wantUsdaOffline: boolean = Boolean(domEl('source-toggle-usda')?.checked ?? true);
    const hasCuisine: boolean = activeSearchCuisineFilter !== 'all';
    const cuisineArg: string | undefined = hasCuisine ? activeSearchCuisineFilter : undefined;

    if (activeSearchDensityFilter === 'packaged') {
        const inlinePackagedHits: FoodItem[] =
            typeof searchAllBuiltinPackagedOffline === 'function'
                ? searchAllBuiltinPackagedOffline(q, 60, cuisineArg)
                : [];
        const archivePackagedHits: FoodItem[] =
            typeof searchOfflineGlobalBarcodes === 'function' && isOfflineGlobalBarcodesReady()
                ? searchOfflineGlobalBarcodes(q, 40, cuisineArg)
                : [];
        const packagedHits: FoodItem[] =
            archivePackagedHits.length > 0
                ? dedupeFoods([...inlinePackagedHits, ...archivePackagedHits])
                : inlinePackagedHits;
        lastSearchQueryText = q;
        lastSearchSourceKey = currentSearchSourceKey();
        lastMatchedMeals = [];
        lastSearchResults = packagedHits;
        renderSearchResults(packagedHits, { pending: false, matchedMeals: [] });
        if (
            typeof isOfflineGlobalBarcodesReady === 'function' &&
            !isOfflineGlobalBarcodesReady() &&
            typeof canLoadOfflineGlobalBarcodes === 'function' &&
            canLoadOfflineGlobalBarcodes()
        ) {
            const liveReqId: number = searchRequestId;
            void loadOfflineGlobalBarcodesArchive().then((loaded: boolean): void => {
                if (!loaded || liveReqId !== searchRequestId) return;
                const latePackaged: FoodItem[] = searchOfflineGlobalBarcodes(q, 40, cuisineArg);
                if (!latePackaged.length) return;
                lastSearchResults = dedupeFoods([...lastSearchResults, ...latePackaged]);
                renderSearchResults(lastSearchResults, { pending: false, matchedMeals: [] });
            });
        }
        return;
    }

    // 100% instant offline live search (core staples + 12,299 USDA + 17,784 world official NDBs + 31,815 global barcodes, 0 API key)
    const unified = searchLocalUnified(q, {
        includeStaples: wantStaples,
        includeCustom: wantCustom,
        cuisine: cuisineArg,
        limit: hasCuisine ? 2000 : 100
    });
    const archiveBarcodeExact: FoodItem | null =
        isBarcodeQuery &&
        typeof lookupOfflineGlobalBarcodeArchive === 'function' &&
        isOfflineGlobalBarcodesReady()
            ? lookupOfflineGlobalBarcodeArchive(
                  typeof barcodeCandidates === 'function' ? barcodeCandidates(digitOnly) : [digitOnly]
              )
            : null;
    const baseFoods: FoodItem[] = archiveBarcodeExact
        ? dedupeFoods([archiveBarcodeExact, ...unified.foods])
        : unified.foods;
    const usdaOfflineHits: FoodItem[] =
        wantUsdaOffline &&
        !isBarcodeQuery &&
        typeof searchOfflineUsdaArchive === 'function' &&
        isOfflineUsdaArchiveReady()
            ? searchOfflineUsdaArchive(q, 25, cuisineArg)
            : [];
    const worldNutrientHits: FoodItem[] =
        (wantUsdaOffline || wantStaples) &&
        !isBarcodeQuery &&
        typeof searchOfflineWorldNutrientsArchive === 'function' &&
        isOfflineWorldNutrientsReady()
            ? searchOfflineWorldNutrientsArchive(q, 25, cuisineArg)
            : [];
    const globalBarcodeHits: FoodItem[] =
        (wantOff || wantStaples) &&
        !isBarcodeQuery &&
        typeof searchOfflineGlobalBarcodes === 'function' &&
        isOfflineGlobalBarcodesReady()
            ? searchOfflineGlobalBarcodes(q, 18, cuisineArg)
            : [];
    lastSearchQueryText = q;
    lastSearchSourceKey = currentSearchSourceKey();
    lastMatchedMeals = hasCuisine ? [] : unified.meals;
    lastSearchResults = mergeOfflineArchiveResults(
        baseFoods,
        [...usdaOfflineHits, ...worldNutrientHits],
        globalBarcodeHits,
        q
    );
    renderSearchResults(applyDensityFilterAndSort(lastSearchResults), {
        pending: false,
        matchedMeals: activeSearchDensityFilter === 'all' && !hasCuisine ? lastMatchedMeals : []
    });

    // If running in browser/WebView and any offline archive is still warming up, hydrate once and append seamlessly
    const archiveLoadTasks: Array<() => Promise<boolean>> = [];
    if (
        wantUsdaOffline &&
        !isBarcodeQuery &&
        typeof isOfflineUsdaArchiveReady === 'function' &&
        !isOfflineUsdaArchiveReady() &&
        typeof canLoadOfflineUsdaArchive === 'function' &&
        canLoadOfflineUsdaArchive()
    ) {
        archiveLoadTasks.push((): Promise<boolean> => loadOfflineUsdaArchive());
    }
    if (
        (wantUsdaOffline || wantStaples) &&
        !isBarcodeQuery &&
        typeof isOfflineWorldNutrientsReady === 'function' &&
        !isOfflineWorldNutrientsReady() &&
        typeof canLoadOfflineWorldNutrients === 'function' &&
        canLoadOfflineWorldNutrients()
    ) {
        archiveLoadTasks.push((): Promise<boolean> => loadOfflineWorldNutrientsArchive());
    }
    if (
        (wantOff || wantStaples || isBarcodeQuery) &&
        typeof isOfflineGlobalBarcodesReady === 'function' &&
        !isOfflineGlobalBarcodesReady() &&
        typeof canLoadOfflineGlobalBarcodes === 'function' &&
        canLoadOfflineGlobalBarcodes()
    ) {
        archiveLoadTasks.push((): Promise<boolean> => loadOfflineGlobalBarcodesArchive());
    }
    if (archiveLoadTasks.length > 0) {
        const liveReqId: number = searchRequestId;
        const mergeLateArchives = (): void => {
            if (liveReqId !== searchRequestId) return;
            if (isBarcodeQuery) {
                const lateExact: FoodItem | null =
                    typeof lookupOfflineGlobalBarcodeArchive === 'function' &&
                    isOfflineGlobalBarcodesReady()
                        ? lookupOfflineGlobalBarcodeArchive(
                              typeof barcodeCandidates === 'function'
                                  ? barcodeCandidates(digitOnly)
                                  : [digitOnly]
                          )
                        : null;
                if (!lateExact) return;
                lastSearchResults = dedupeFoods([lateExact, ...lastSearchResults]);
            } else {
                const lateUsda: FoodItem[] =
                    wantUsdaOffline &&
                    typeof searchOfflineUsdaArchive === 'function' &&
                    isOfflineUsdaArchiveReady()
                        ? searchOfflineUsdaArchive(q, 25, cuisineArg)
                        : [];
                const lateWorld: FoodItem[] =
                    (wantUsdaOffline || wantStaples) &&
                    typeof searchOfflineWorldNutrientsArchive === 'function' &&
                    isOfflineWorldNutrientsReady()
                        ? searchOfflineWorldNutrientsArchive(q, 25, cuisineArg)
                        : [];
                const lateBarcodes: FoodItem[] =
                    (wantOff || wantStaples) &&
                    typeof searchOfflineGlobalBarcodes === 'function' &&
                    isOfflineGlobalBarcodesReady()
                        ? searchOfflineGlobalBarcodes(q, 18, cuisineArg)
                        : [];
                if (!lateUsda.length && !lateWorld.length && !lateBarcodes.length) return;
                lastSearchResults = mergeOfflineArchiveResults(
                    lastSearchResults,
                    [...lateUsda, ...lateWorld],
                    lateBarcodes,
                    q
                );
            }
            renderSearchResults(applyDensityFilterAndSort(lastSearchResults), {
                pending: false,
                matchedMeals: activeSearchDensityFilter === 'all' && !hasCuisine ? lastMatchedMeals : []
            });
        };
        const runTasks = async (): Promise<void> => {
            let anyLoaded = false;
            for (let i = 0; i < archiveLoadTasks.length; i++) {
                if (liveReqId !== searchRequestId) return;
                const ok = await archiveLoadTasks[i]();
                if (ok) anyLoaded = true;
            }
            if (anyLoaded) mergeLateArchives();
        };
        if (typeof window !== 'undefined' && typeof requestAnimationFrame === 'function' && typeof setTimeout === 'function') {
            const g: any = window as any;
            g.__mfLastUserActivityAt = Date.now();
            searchArchivePreloadTimers.push(
                setTimeout((): void => {
                    if (liveReqId !== searchRequestId || !isOverlayOpen('modal-food-search')) return;
                    void runTasks();
                }, 320)
            );
        } else {
            void Promise.all(archiveLoadTasks.map((fn): Promise<boolean> => fn())).then(
                (flags: boolean[]): void => {
                    if (flags.some(Boolean)) mergeLateArchives();
                }
            );
        }
    }
}

const MERGE_COMPOSITE_TYPES = new Set<string>(['Mixed Dish', 'Sweet', 'Snack', 'Supplement']);
const MERGE_BASIC_CUT_WORDS = new Set<string>([
    'breast', 'thigh', 'wing', 'wings', 'drumstick', 'fillet', 'fillets', 'steak', 'tenderloin',
    'loin', 'chop', 'chops', 'rib', 'ribs', 'whites', 'white', 'yolk', 'yolks', 'stalks', 'florets', 'leaves'
]);

function classifySingleTokenMergeTier(
    food: FoodItem,
    tok: string,
    tokStem: string,
    isLabSource: boolean,
    userAskedNoisy: boolean
): number {
    if (!food) return 3;
    const rawName = String(food.name || '');
    const foodType = String(food.type || '');
    const isComposite = MERGE_COMPOSITE_TYPES.has(foodType);
    const isPackaged = Boolean(food.barcode && String(food.barcode).trim().length >= 8);
    const fold = (s: string): string =>
        typeof foldUsdaSearchText === 'function'
            ? foldUsdaSearchText(s)
            : String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

    const baseRaw = rawName.split('(')[0].trim();
    const baseFolded = fold(baseRaw);
    const headRaw = rawName.split(/[,(]/)[0].trim();
    const headFolded = fold(headRaw);

    if (typeof isCustomPackFood === 'function' && isCustomPackFood(food)) {
        const words = baseFolded.split(' ');
        if (words.includes(tok) || (tokStem && words.includes(tokStem))) return 0;
    }

    if (isPackaged) return 3;

    const fullFolded = fold(rawName);
    const isNoisyLab =
        isLabSource &&
        !userAskedNoisy &&
        typeof RE_ARCHIVE_NOISY_COMPOUND !== 'undefined' &&
        RE_ARCHIVE_NOISY_COMPOUND.test(fullFolded);

    // Check head-noun / comma-head / exact segment / basic cut match in primary name
    const segs = baseRaw.split('/');
    let isPlainHeadHit = false;
    let isPrimaryWordHit = false;
    for (let s = 0; s < segs.length; s++) {
        const segFold = fold(segs[s].split(',')[0].replace(/\s+(?:with|in|on|without|over|under)\b.*/i, ''));
        const segWords = segFold ? segFold.split(' ') : [];
        if (segWords.includes(tok) || (tokStem && segWords.includes(tokStem))) {
            isPrimaryWordHit = true;
        }
        let headWord = '';
        for (let k = segWords.length - 1; k >= 0; k--) {
            if (!/^[0-9]+$/.test(segWords[k])) {
                headWord = segWords[k];
                break;
            }
        }
        const headStem = typeof singularizeUsdaToken === 'function' ? singularizeUsdaToken(headWord) : headWord;
        if (
            headWord === tok ||
            (tokStem && (headWord === tokStem || headStem === tokStem)) ||
            (s === 0 &&
                !isComposite &&
                segWords.length >= 2 &&
                (segWords[0] === tok || (tokStem && segWords[0] === tokStem)) &&
                MERGE_BASIC_CUT_WORDS.has(segWords[1]))
        ) {
            isPlainHeadHit = true;
        }
    }
    const headFoldStem = typeof singularizeUsdaToken === 'function' ? singularizeUsdaToken(headFolded) : headFolded;
    if (headFolded === tok || (tokStem && (headFolded === tokStem || headFoldStem === tokStem))) {
        isPlainHeadHit = true;
        isPrimaryWordHit = true;
    }

    if (isPlainHeadHit && !isComposite && !isNoisyLab) {
        return 1;
    }
    if (isPrimaryWordHit && !isNoisyLab) {
        return 2;
    }
    if (Array.isArray(food.aliases) && food.aliases.some((a: string): boolean => fold(a) === tok)) {
        return 2;
    }
    return 3;
}

function mergeLocalAndOfflineUsda(
    localFoods: FoodItem[],
    usdaHits: FoodItem[],
    query: string,
    isBarcodeBucket: boolean = false
): FoodItem[] {
    if (!usdaHits.length) return localFoods;
    if (!localFoods.length) return usdaHits;
    const normQ: string =
        typeof foldUsdaSearchText === 'function'
            ? foldUsdaSearchText(query)
            : String(query || '').toLowerCase().trim();
    const qTokens: string[] = normQ.split(/\s+/).filter((w: string): boolean => w.length >= 2);
    if (qTokens.length <= 1) {
        if (isBarcodeBucket || qTokens.length === 0) {
            return dedupeFoods([...localFoods, ...usdaHits]);
        }
        const tok = qTokens[0];
        const tokStem = typeof singularizeUsdaToken === 'function' ? singularizeUsdaToken(tok) : tok;
        const userAskedNoisy =
            typeof RE_ARCHIVE_NOISY_COMPOUND !== 'undefined' && RE_ARCHIVE_NOISY_COMPOUND.test(normQ);

        const localTiers: FoodItem[][] = [[], [], [], []];
        for (let i = 0; i < localFoods.length; i++) {
            const tier = classifySingleTokenMergeTier(localFoods[i], tok, tokStem, false, userAskedNoisy);
            localTiers[tier].push(localFoods[i]);
        }
        const labTiers: FoodItem[][] = [[], [], [], []];
        for (let i = 0; i < usdaHits.length; i++) {
            const tier = classifySingleTokenMergeTier(usdaHits[i], tok, tokStem, true, userAskedNoisy);
            labTiers[tier].push(usdaHits[i]);
        }
        // Tier 0 (custom) -> Tier 1 (curated plain staples, then official USDA/World plain staples)
        // -> Tier 2 (dishes & variations) -> Tier 3 (parenthetical, partial & packaged hits)
        return dedupeFoods([
            ...localTiers[0],
            ...localTiers[1],
            ...labTiers[1],
            ...localTiers[2],
            ...labTiers[2],
            ...localTiers[3],
            ...labTiers[3]
        ]);
    }
    const matchesAll = (food: FoodItem, includeAliases: boolean): boolean => {
        const rawText = includeAliases
            ? `${food.name || ''} ${food.brand || ''} ${Array.isArray(food.aliases) ? food.aliases.join(' ') : ''}`
            : `${food.name || ''} ${food.brand || ''}`;
        const hay =
            typeof foldUsdaSearchText === 'function'
                ? foldUsdaSearchText(rawText)
                : rawText.toLowerCase();
        if (hay.includes(normQ)) return true;
        const hayWords = new Set<string>(hay.split(/\s+/).filter(Boolean));
        return qTokens.every((t: string): boolean => hayWords.has(t));
    };
    const strongLocal: FoodItem[] = [];
    const weakLocal: FoodItem[] = [];
    for (let i = 0; i < localFoods.length; i++) {
        if (matchesAll(localFoods[i], true)) strongLocal.push(localFoods[i]);
        else weakLocal.push(localFoods[i]);
    }
    const strongUsda: FoodItem[] = [];
    const weakUsda: FoodItem[] = [];
    for (let i = 0; i < usdaHits.length; i++) {
        if (matchesAll(usdaHits[i], false)) strongUsda.push(usdaHits[i]);
        else weakUsda.push(usdaHits[i]);
    }
    return dedupeFoods([...strongLocal, ...strongUsda, ...weakLocal, ...weakUsda]);
}

function mergeOfflineArchiveResults(
    localFoods: FoodItem[],
    labHits: FoodItem[],
    barcodeHits: FoodItem[],
    query: string
): FoodItem[] {
    const withLab: FoodItem[] = mergeLocalAndOfflineUsda(localFoods, labHits, query, false);
    if (!barcodeHits.length) return withLab;
    return mergeLocalAndOfflineUsda(withLab, barcodeHits, query, true);
}

async function triggerMainSearch(): Promise<void> {
    const input: any = domEl('food-search-input');
    const q: string = String(input?.value || '').trim();
    domEl('modal-food-search')?.classList?.toggle('is-searching', q.length > 0);
    const reqId: number = ++searchRequestId;
    visibleSearchResultLimit = SEARCH_PAGE_SIZE;
    const aiBox: any = domEl('search-ai-results');
    if (aiBox) aiBox.innerHTML = '';

    if (!q) {
        renderRecentSearchChips();
        refreshEmptyQuerySearchResults();
        return;
    }
    saveRecentSearch(q);
    domEl('search-recent-chips')?.classList?.add('hidden');

    if (typeof input?.blur === 'function') input.blur();
    domEl('often-logged-panel')?.classList?.add('hidden');

    const digitOnly: string = q.replace(/[\s-]/g, '');
    const isBarcodeQuery: boolean = /^\d{8,14}$/.test(digitOnly);
    const isFssaiQuery: boolean =
        isBarcodeQuery &&
        typeof isLikelyFssaiLicense === 'function' &&
        isLikelyFssaiLicense(digitOnly) &&
        !isValidGtin(digitOnly);
    const isInstoreQuery: boolean =
        isBarcodeQuery &&
        typeof isInstoreVariableBarcode === 'function' &&
        isInstoreVariableBarcode(digitOnly);

    const info: SmartSearchQuery = normalizeSmartSearchQuery(q);
    const debugBox: any = domEl('smart-search-debug');
    if (debugBox) {
        if (isFssaiQuery) {
            debugBox.classList.remove('hidden');
            debugBox.innerHTML =
                'That looks like a 14-digit <b style="color:var(--text)">FSSAI Lic. No.</b> — scan or enter the 13-digit <b style="color:var(--text)">890…</b> barcode instead.';
        } else if (isInstoreQuery) {
            debugBox.classList.remove('hidden');
            debugBox.innerHTML =
                'That looks like a store-weighed <b style="color:var(--text)">deli / bakery variable-weight barcode</b> — search the food by name or tap Scan to read its label.';
        } else if (info.normalized.toLowerCase() !== q.toLowerCase()) {
            debugBox.classList.remove('hidden');
            debugBox.innerHTML = `Showing results for <b style="color:var(--text)">${escapeHTML(info.normalized)}</b>`;
        } else {
            debugBox.classList.add('hidden');
        }
    }

    const wantCustom: boolean = Boolean(domEl('source-toggle-custom')?.checked ?? true);
    const wantStaples: boolean = Boolean(domEl('source-toggle-staples')?.checked ?? true);
    const wantOff: boolean = Boolean(domEl('source-toggle-off')?.checked ?? true);
    const usdaToggleChecked: boolean = Boolean(domEl('source-toggle-usda')?.checked ?? true);
    const wantUsda: boolean = usdaToggleChecked && Boolean(getUsdaKey());
    const wantAi: boolean = Boolean(domEl('source-toggle-ai')?.checked ?? true);
    const hasCuisine: boolean = activeSearchCuisineFilter !== 'all';
    const cuisineArg: string | undefined = hasCuisine ? activeSearchCuisineFilter : undefined;
    const isIndianCuisine: boolean =
        activeSearchCuisineFilter.trim().toLowerCase() === 'indian';
    const isOnline: boolean = typeof navigator === 'undefined' || navigator.onLine !== false;
    const hasFetch: boolean = typeof fetch === 'function';

    const unified = searchLocalUnified(q, {
        includeStaples: wantStaples,
        includeCustom: wantCustom,
        cuisine: cuisineArg,
        limit: hasCuisine ? 2000 : 100
    });
    const extraPackaged: FoodItem[] =
        activeSearchDensityFilter === 'packaged' &&
        wantStaples &&
        typeof searchAllBuiltinPackagedOffline === 'function'
            ? searchAllBuiltinPackagedOffline(q, 60, cuisineArg)
            : [];

    // Built-in offline official archives: 12,299 USDA + 17,784 world NDBs + 31,815 retail barcodes (zero API key, works offline!)
    const wantUsdaArchive: boolean =
        usdaToggleChecked &&
        !isBarcodeQuery &&
        activeSearchDensityFilter !== 'packaged' &&
        typeof searchOfflineUsdaArchive === 'function';
    const wantWorldArchive: boolean =
        (usdaToggleChecked || wantStaples) &&
        !isBarcodeQuery &&
        activeSearchDensityFilter !== 'packaged' &&
        typeof searchOfflineWorldNutrientsArchive === 'function';
    const wantBarcodeArchive: boolean =
        (wantOff || wantStaples || isBarcodeQuery || activeSearchDensityFilter === 'packaged') &&
        typeof searchOfflineGlobalBarcodes === 'function';

    const preloadPromises: Promise<boolean>[] = [];
    if (
        wantUsdaArchive &&
        !isOfflineUsdaArchiveReady() &&
        typeof canLoadOfflineUsdaArchive === 'function' &&
        canLoadOfflineUsdaArchive()
    ) {
        preloadPromises.push(loadOfflineUsdaArchive());
    }
    if (
        wantWorldArchive &&
        !isOfflineWorldNutrientsReady() &&
        typeof canLoadOfflineWorldNutrients === 'function' &&
        canLoadOfflineWorldNutrients()
    ) {
        preloadPromises.push(loadOfflineWorldNutrientsArchive());
    }
    if (
        wantBarcodeArchive &&
        !isOfflineGlobalBarcodesReady() &&
        typeof canLoadOfflineGlobalBarcodes === 'function' &&
        canLoadOfflineGlobalBarcodes()
    ) {
        preloadPromises.push(loadOfflineGlobalBarcodesArchive());
    }
    if (preloadPromises.length > 0) {
        await Promise.all(preloadPromises);
        if (reqId !== searchRequestId) return;
    }

    const archiveBarcodeExact: FoodItem | null =
        isBarcodeQuery &&
        typeof lookupOfflineGlobalBarcodeArchive === 'function' &&
        isOfflineGlobalBarcodesReady()
            ? lookupOfflineGlobalBarcodeArchive(
                  typeof barcodeCandidates === 'function' ? barcodeCandidates(digitOnly) : [digitOnly]
              )
            : null;
    const usdaOfflineHits: FoodItem[] =
        wantUsdaArchive && isOfflineUsdaArchiveReady()
            ? searchOfflineUsdaArchive(info.normalized, 40, cuisineArg)
            : [];
    const worldNutrientHits: FoodItem[] =
        wantWorldArchive && isOfflineWorldNutrientsReady()
            ? searchOfflineWorldNutrientsArchive(info.normalized, 40, cuisineArg)
            : [];
    const globalBarcodeHits: FoodItem[] =
        wantBarcodeArchive && !isBarcodeQuery && isOfflineGlobalBarcodesReady()
            ? searchOfflineGlobalBarcodes(
                  info.normalized,
                  activeSearchDensityFilter === 'packaged' ? 45 : 22,
                  cuisineArg
              )
            : [];

    const seedLocal: FoodItem[] = archiveBarcodeExact
        ? dedupeFoods([archiveBarcodeExact, ...unified.foods])
        : unified.foods;
    const localWithPackaged: FoodItem[] =
        extraPackaged.length > 0 ? dedupeFoods([...seedLocal, ...extraPackaged]) : seedLocal;
    const baseLocalFoods: FoodItem[] = mergeOfflineArchiveResults(
        localWithPackaged,
        [...usdaOfflineHits, ...worldNutrientHits],
        globalBarcodeHits,
        info.normalized
    );
    lastSearchQueryText = q;
    lastSearchSourceKey = currentSearchSourceKey();
    lastMatchedMeals = hasCuisine ? [] : unified.meals;
    lastSearchResults = baseLocalFoods;

    const hasExactBarcodeMatch: boolean =
        isBarcodeQuery &&
        Boolean(
            archiveBarcodeExact ||
                unified.foods.some(
                    (f: FoodItem): boolean =>
                        String(f.barcode || '').replace(/\D/g, '') === digitOnly
                )
        );
    const isOnlineBarcodeLookup: boolean =
        isBarcodeQuery &&
        !isFssaiQuery &&
        !hasExactBarcodeMatch &&
        isOnline &&
        hasFetch &&
        typeof isAcceptableBarcode === 'function' &&
        isAcceptableBarcode(digitOnly) &&
        typeof lookupBarcode === 'function';

    const runRegionalOnlineOff: boolean =
        !isBarcodeQuery && hasCuisine && isOnline && hasFetch && wantOff;
    const runGlobalOnline: boolean =
        !isBarcodeQuery && !hasCuisine && isOnline && hasFetch && (wantOff || wantUsda);
    const runOnline: boolean = isOnlineBarcodeLookup || runRegionalOnlineOff || runGlobalOnline;

    renderSearchResults(applyDensityFilterAndSort(lastSearchResults), {
        pending: runOnline,
        matchedMeals: activeSearchDensityFilter === 'all' && !hasCuisine ? lastMatchedMeals : []
    });

    if (isOnline && !isBarcodeQuery && !hasCuisine && wantAi && getGeminiKey()) {
        void runAiSearch(info.normalized, reqId);
    }

    if (!runOnline) return;

    if (isOnlineBarcodeLookup) {
        const res: BarcodeLookupResult = await lookupBarcode(digitOnly);
        if (reqId !== searchRequestId) return;
        const foundItems: FoodItem[] =
            res.status === 'found' && res.food
                ? [res.food]
                : res.status === 'no_nutrition' &&
                    typeof findClosestMatchesForMiss === 'function'
                  ? findClosestMatchesForMiss(res, digitOnly)
                  : [];
        lastSearchResults = dedupeFoods([...foundItems, ...unified.foods]);
        renderSearchResults(applyDensityFilterAndSort(lastSearchResults), {
            matchedMeals: activeSearchDensityFilter === 'all' && !hasCuisine ? lastMatchedMeals : []
        });
        if (res.status !== 'found') {
            const isInstore: boolean =
                typeof isInstoreVariableBarcode === 'function' &&
                isInstoreVariableBarcode(digitOnly);
            const noteText: string =
                res.status === 'no_nutrition' && res.food?.hasName
                    ? `"${res.food.name}" is listed without nutrition facts.${foundItems.length ? ' Showing closest verified matches below — or tap Scan to read its label.' : ' Tap Scan to read its nutrition label directly.'}`
                    : res.status === 'not_found' && isInstore
                      ? 'That looks like a store-weighed deli, meat, or bakery sticker (variable-weight barcode). Search the food by name or tap Scan to read its nutrition label.'
                      : res.status === 'error' && res.message
                        ? res.message
                        : 'Barcode not found online yet. Tap Scan to read its nutrition label or create it once.';
            const note: any = document.createElement('div');
            note.className = 'note info mt-3';
            note.innerHTML = `${svgIcon('circle-info')}<span>${escapeHTML(noteText)}</span>`;
            domEl('search-results-container')?.appendChild(note);
        }
        return;
    }

    const promises: Promise<FoodItem[]>[] = [];
    let usdaStandIn = false;
    if (runRegionalOnlineOff) {
        promises.push(
            searchOpenFoodFacts(info.normalized, {
                country: isIndianCuisine ? 'india' : '',
                retries: baseLocalFoods.length > 0 ? 0 : 1
            }).catch((err: unknown): FoodItem[] => {
                if (baseLocalFoods.length > 0) return [];
                throw err;
            })
        );
    } else {
        if (wantOff) {
            promises.push(
                searchOpenFoodFacts(info.normalized).catch(async (err: unknown): Promise<FoodItem[]> => {
                    if (usdaOfflineHits.length > 0 || worldNutrientHits.length > 0 || baseLocalFoods.length > 0) return [];
                    if (wantUsda || !usdaToggleChecked) throw err;
                    const foods: FoodItem[] = await queryUSDAFDC(info.normalized, { allowDemo: true });
                    if (!foods.length) throw err;
                    usdaStandIn = true;
                    return foods;
                })
            );
        }
        if (wantUsda) {
            promises.push(queryUSDAFDC(info.normalized));
        }
    }

    const results: PromiseSettledResult<FoodItem[]>[] = await Promise.allSettled(promises);
    if (reqId !== searchRequestId) return;

    const online: FoodItem[] = [];
    const failures: string[] = [];
    results.forEach((r: PromiseSettledResult<FoodItem[]>): void => {
        if (r.status === 'fulfilled') {
            online.push(...r.value);
        } else {
            const msg: string =
                r.reason instanceof Error
                    ? r.reason.message
                    : String(r.reason?.message || 'An online source failed.');
            failures.push(msg);
        }
    });

    lastSearchResults = dedupeFoods([...baseLocalFoods, ...online]);
    renderSearchResults(applyDensityFilterAndSort(lastSearchResults), {
        matchedMeals: activeSearchDensityFilter === 'all' && !hasCuisine ? lastMatchedMeals : []
    });

    const noteText: string = failures.length
        ? `${failures[0]} Packaged foods can still be added by scanning or typing their barcode.`
        : usdaStandIn
          ? 'Open Food Facts is busy right now, so online results are from USDA.'
          : '';
    if (noteText) {
        const note: any = document.createElement('div');
        note.className = 'note info mt-3';
        note.innerHTML = `${svgIcon('circle-info')}<span>${escapeHTML(noteText)}</span>`;
        domEl('search-results-container')?.appendChild(note);
    }
}

async function runAiSearch(query: string, reqId: number): Promise<void> {
    const box: any = domEl('search-ai-results');
    if (!box) return;
    box.innerHTML = `<p class="list-label mt-4 mb-2">AI suggestions</p><p class="small muted px-1">${svgIcon('circle-notch spin', 'mr-2')}Asking Gemini…</p>`;
    try {
        const foods: FoodItem[] = await queryGeminiGroundedSearch(query);
        if (reqId !== searchRequestId) return;
        box.innerHTML = '<p class="list-label mt-4 mb-2">AI suggestions · estimates</p>';
        if (!foods.length) box.innerHTML += '<p class="small muted px-1">No AI suggestions.</p>';
        foods.forEach((food: FoodItem): void => renderFoodResultRow(food, box));
    } catch (err: unknown) {
        if (reqId !== searchRequestId) return;
        const msg: string = err instanceof Error ? err.message : 'AI search failed.';
        box.innerHTML = `<p class="list-label mt-4 mb-2">AI suggestions</p><p class="small muted px-1">${escapeHTML(msg)}</p>`;
    }
}

function toggleMultiAddMode(checked: boolean): void {
    appState.multiAddEnabled = Boolean(checked);
    selectedSearchFoods = [];
    updateMultiAddBar();
    if (lastRenderedFoods.length || lastRenderedMatchedMeals.length) {
        renderSearchResults(lastRenderedFoods, {
            pending: lastRenderedPending,
            matchedMeals: lastRenderedMatchedMeals
        });
    } else if (lastSearchResults.length || lastMatchedMeals.length) {
        renderSearchResults(applyDensityFilterAndSort(lastSearchResults), {
            matchedMeals:
                activeSearchDensityFilter === 'all' && activeSearchCuisineFilter === 'all'
                    ? lastMatchedMeals
                    : []
        });
    }
    renderOftenLoggedSection(currentSearchMealSlot, { syncCuisineResults: false });
}

function toggleSearchFoodSelection(food: FoodItem, element: any): void {
    if (!appState.multiAddEnabled) return;
    const foodKey: string = searchFoodIdentityKey(food);
    const idx: number = foodKey
        ? selectedSearchFoods.findIndex((f: FoodItem): boolean => searchFoodIdentityKey(f) === foodKey)
        : selectedSearchFoods.indexOf(food);
    const selected: boolean = idx === -1;
    if (selected) selectedSearchFoods.push(food);
    else selectedSearchFoods.splice(idx, 1);

    if (element) {
        element.classList?.toggle('is-selected', selected);
        element.querySelector?.('.result-open')?.setAttribute?.('aria-pressed', String(selected));
        const addBtn: any = element.querySelector?.('.result-add');
        addBtn?.setAttribute?.('aria-pressed', String(selected));
        if (addBtn) addBtn.innerHTML = svgIcon(selected ? 'check' : 'square');
    }
    updateMultiAddBar();
}

function updateMultiAddBar(): void {
    domEl('search-help').innerText = appState.multiAddEnabled
        ? 'Select foods, then tap Log selected to add them together.'
        : 'Tap a food to edit its portion, or + to add it now.';
    const bar: any = domEl('multi-add-floating-bar');
    if (bar) bar.classList.toggle('hidden', selectedSearchFoods.length === 0);
    const badge: any = domEl('multi-add-count-badge');
    if (badge) badge.innerText = selectedSearchFoods.length;
    updateSearchQuickDoneBar();
}

function executeMultiAddLog(): void {
    if (selectedSearchFoods.length === 0) return;
    const count: number = selectedSearchFoods.length;
    selectedSearchFoods.forEach((food: FoodItem): void => {
        logFood(defaultPortionFood(food), currentSearchMealSlot, { silent: true });
    });
    showToast(`Added ${count} items to ${MEAL_LABELS[currentSearchMealSlot].toLowerCase()}.`);
    selectedSearchFoods = [];
    closeFoodSearchModal();
}

// ============================================================================
// Food Review Sheet (`#modal-food-review`) with Scale Pills & Secondary Macros
// ============================================================================

let reviewState: FoodReviewState | null = null;
const REVIEW_COUNTABLE_SCALE_MULTIPLIERS: readonly number[] = [0.5, 1, 1.5, 2, 3, 4];

function isCountableReviewOption(option: PortionOption): boolean {
    const id: string = String(option.id || '').toLowerCase();
    if (
        id === 'katori' ||
        id === 'bowl' ||
        id === 'glass' ||
        id === 'cup' ||
        id === 'tbsp' ||
        id === 'tsp'
    ) {
        return true;
    }
    if (id !== 'serving' && id !== 'unit') return false;
    const text: string = `${option.label || ''} ${option.unit || ''}`.toLowerCase();
    return /\b(roti|rotis|chapati|phulka|paratha|parotta|porotta|naan|kulcha|poori|puri|luchi|thepla|bhakri|bhakhri|thalipeeth|bhatura|idli|idlis|thatte|sanna|dosa|dosas|adai|vada|vadas|uttapam|appam|pathiri|orotti|kutty|shell|ada|chila|chilla|moonglet|koki|siddu|pitha|samosa|singara|kachori|kochuri|pakora|pakoras|bajji|bonda|dhokla|dhoklas|momo|momos|modak|peda|gujiya|papad|pappadam|poppadom|poppadoms|puff|puffs|frankie|sandwich|cutlet|pav|poi|parcel|pot|pie|pies|pasty|pasties|bake|bakes|plate|matka|tumbler|shot|cone|crepe|patty|patties|fillet|steak|fish|sardines|mussels|quarter|drumsticks|handful|egg|eggs|banana|plantain|bulbs|chillies|coconut|biscuit|biscuits|cookie|cookies|rusk|rusks|slice|slices|piece|pieces|pc|pcs|bar|bars|cube|cubes|ladoo|laddu|jamun|rasgulla|barfi|jalebi|jalebis|katori|bowl|cup|glass|mug|pint|packet|pack|sachet|scoop|tbsp|tsp|stick|sticks|pouch|tin|serving|taco|tacos|burrito|burritos|dumpling|dumplings|gyoza|bao|sushi|nigiri|onigiri|roll|rolls|empanada|empanadas|arepa|arepas|pupusa|pupusas|tamale|tamales|croissant|croissants|bagel|bagels|muffin|muffins|waffle|waffles|pancake|pancakes|falafel|falafels|pita|pitas|skewer|skewers|kebab|kebabs|sausage|sausages|cracker|crackers|crispbread|wafer|wafers|mochi|churro|churros|pierogi|tortilla|tortillas|wrap|wraps|bun|buns|can|cans|bottle|bottles|shake|shakes|square|squares|triangle|triangles|wheel|tray|crisp|crisps|crumpet|crumpets|scone|scones|teacake|teacakes|farl|farls|bap|baps|butty|butties|rasher|rashers|chipolata|chipolatas|roastie|roasties|pudding|puddings|finger|fingers|matchbox|wedge|wedges|oatcake|oatcakes|saveloy|jacket|tart|tarts|cake|cakes|bag|bags|ladle|platter|apple)\b/.test(
        text
    );
}

function renderReviewScalePills(): void {
    const pillsBox: any = domEl('review-scale-pills');
    if (!pillsBox || !reviewState) return;
    const option: PortionOption = currentReviewOption();
    const currentAmount: number = Number(domEl('review-amount')?.value) || 0;
    pillsBox.classList.remove('hidden');
    pillsBox.innerHTML = '';

    const multipliers: readonly number[] = isCountableReviewOption(option)
        ? REVIEW_COUNTABLE_SCALE_MULTIPLIERS
        : REVIEW_SCALE_MULTIPLIERS;

    multipliers.forEach((mult: number): void => {
        const btn: any = document.createElement('button');
        btn.type = 'button';
        const targetAmt: number = Number(formatAmount(option.defaultAmount * mult));
        const active: boolean =
            currentAmount > 0 && Math.abs(currentAmount - targetAmt) < 0.005;
        if (active) btn.className = 'is-active';
        btn.textContent = `${mult}×`;
        btn.onclick = (): void => scaleReviewPortion(mult);
        pillsBox.appendChild(btn);
    });
    if (typeof renderReviewFitPills === 'function') {
        renderReviewFitPills();
    }
}

function scaleReviewPortion(multiplier: number): void {
    if (!reviewState || !(multiplier > 0)) return;
    const option: PortionOption = currentReviewOption();
    const input: any = domEl('review-amount');
    if (input) {
        input.value = formatAmount(option.defaultAmount * multiplier);
    }
    renderFoodReview();
}

function openFoodReview(
    food: FoodItem,
    {
        meal = currentSearchMealSlot,
        note = '',
        noteKind = '',
        onConfirm = null,
        confirmLabel = '',
        closeSearchOnAdd = false
    }: FoodReviewOpenOptions = {}
): void {
    const options: PortionOption[] = buildPortionOptions(food);
    const resolvedMeal: MealSlot = MEAL_KEYS.includes(meal) ? meal : guessMealForNow();
    reviewState = {
        food,
        options,
        optionId: options[0].id,
        meal: resolvedMeal,
        onConfirm,
        confirmLabel,
        closeSearchOnAdd
    };

    const nameEl: any = domEl('review-name');
    if (nameEl) nameEl.innerText = food.name;
    const brand: string = getDisplayBrand(food);
    const brandEl: any = domEl('review-brand');
    if (brandEl) {
        brandEl.innerText = [brand, food.barcode ? `Barcode ${food.barcode}` : '']
            .filter(Boolean)
            .join(' · ');
    }
    const badgesEl: any = domEl('review-badges');
    if (badgesEl) badgesEl.innerHTML = `${sourceBadge(food)}${cuisineBadge(food)}`;

    const img: any = domEl('review-image');
    const icoBadge: any = domEl('review-icon-badge');
    if (icoBadge) {
        icoBadge.innerHTML = foodIconHtml(food, 'lg');
        icoBadge.classList?.remove('hidden');
    }
    if (img) {
        img.classList.add('hidden');
        if (food.imageUrl) {
            img.onload = (): void => {
                img.classList.remove('hidden');
                icoBadge?.classList?.add('hidden');
            };
            img.onerror = (): void => {
                img.classList.add('hidden');
                icoBadge?.classList?.remove('hidden');
            };
            img.src = food.imageUrl;
        } else if (typeof img.removeAttribute === 'function') {
            img.onload = null;
            img.removeAttribute('src');
        }
    }

    const select: any = domEl('review-unit');
    if (select) {
        select.innerHTML = options
            .map(
                (o: PortionOption): string =>
                    `<option value="${escapeHTML(o.id)}">${escapeHTML(o.label)}</option>`
            )
            .join('');
        select.value = options[0].id;
    }
    const amtInput: any = domEl('review-amount');
    if (amtInput) amtInput.value = formatAmount(options[0].defaultAmount);

    const noteEl: any = domEl('review-note');
    if (noteEl) {
        let noteText: string = note;
        let kind: string = noteKind;
        if (!noteText && isAiFood(food)) {
            noteText = 'AI estimate — check the amount and values before logging.';
            kind = 'ai';
        }
        noteEl.className = `note ${kind}`.trim();
        noteEl.innerHTML = noteText
            ? `${svgIcon(kind === 'ai' ? 'wand-magic-sparkles' : 'circle-info')}<span>${escapeHTML(noteText)}</span>`
            : '';
        noteEl.classList.toggle('hidden', !noteText);
    }

    setReviewMeal(reviewState.meal);
    const repeatCheck: any = domEl('review-repeat-daily');
    const repeatSched: any = domEl('review-repeat-schedule');
    if (repeatCheck) repeatCheck.checked = false;
    if (repeatSched) {
        repeatSched.value = 'daily';
        repeatSched.classList.add('hidden');
    }
    if (typeof syncReviewFavoriteButton === 'function') {
        syncReviewFavoriteButton();
    }
    showOverlay('modal-food-review');
    renderFoodReview();
}

function currentReviewOption(): PortionOption {
    if (!reviewState || !reviewState.options.length) {
        return { id: 'unit', label: 'g', size: 1, defaultAmount: 100, step: 1 };
    }
    return (
        reviewState.options.find((o: PortionOption): boolean => o.id === reviewState!.optionId) ||
        reviewState.options[0]
    );
}

function getReviewPortion(): FoodItem {
    if (!reviewState) throw new Error('No food selected for review.');
    const option: PortionOption = currentReviewOption();
    const amount: number = Number(domEl('review-amount')?.value);
    return scaleFoodPortion(reviewState.food, amount * option.size);
}

function renderReviewDayImpact(portion: FoodItem | null): void {
    const box: any = domEl('review-day-impact');
    if (!box) return;
    if (!portion) {
        box.innerHTML = '';
        box.classList.add('hidden');
        return;
    }
    const d: string = appState.currentDate;
    const goalKcal: number = Math.max(0, Number(dayGoal(d)) || 0);
    if (!(goalKcal > 0)) {
        box.innerHTML = '';
        box.classList.add('hidden');
        return;
    }
    const totals = dayTotals(d);
    const curKcal: number = Math.max(0, Number(totals.calories) || 0);
    const addKcal: number = Math.max(0, Number(portion.calories) || 0);
    const afterKcal: number = Math.round(curKcal + addKcal);
    const remAfter: number = Math.round(goalKcal - afterKcal);

    const proTarget: number = Math.max(0, Math.round(Number(appState.targets?.protein) || 0));
    const afterPro: number = Math.round((Number(totals.protein) || 0) + (Number(portion.protein) || 0));
    const curPct: number = Math.min(100, Math.max(0, (curKcal / goalKcal) * 100));
    const addPct: number = Math.min(100 - curPct, Math.max(0, (addKcal / goalKcal) * 100));

    const remBadge: string =
        remAfter >= 0
            ? `<span class="rdi-pill">${remAfter.toLocaleString('en-US')} left</span>`
            : `<span class="rdi-pill is-over">${Math.abs(remAfter).toLocaleString('en-US')} over</span>`;
    const proNote: string =
        proTarget > 0 ? `<span class="rdi-pro">P ${afterPro}/${proTarget}g</span>` : '';

    if (box.classList) {
        box.classList.remove('hidden');
        box.classList.toggle('is-over', remAfter < 0);
    } else {
        box.className = `review-day-impact${remAfter < 0 ? ' is-over' : ''}`;
    }
    box.innerHTML = `
        <div class="rdi-top">
            <span class="rdi-lbl">After adding</span>
            ${remBadge}
        </div>
        <div class="rdi-sub">
            <span class="rdi-vals num"><b>${afterKcal.toLocaleString('en-US')}</b> / ${Math.round(goalKcal).toLocaleString('en-US')} kcal</span>
            ${proNote}
        </div>
        <div class="rdi-bar" aria-hidden="true">
            <div class="rdi-bar-cur" style="width:${curPct.toFixed(1)}%"></div>
            <div class="rdi-bar-add" style="left:${curPct.toFixed(1)}%;width:${addPct.toFixed(1)}%"></div>
        </div>
    `;
}

function renderFoodReview(): void {
    if (!reviewState) return;
    const option: PortionOption = currentReviewOption();
    const hint: any = domEl('review-amount-hint');
    const btn: any = domEl('review-add-btn');

    renderReviewScalePills();

    try {
        const portion: FoodItem = getReviewPortion();
        const kcalEl: any = domEl('review-kcal');
        const protEl: any = domEl('review-protein');
        const carbsEl: any = domEl('review-carbs');
        const fatsEl: any = domEl('review-fats');
        const fibEl: any = domEl('review-fiber');
        const sugEl: any = domEl('review-sugar');
        const satEl: any = domEl('review-satfat');

        if (kcalEl) kcalEl.innerText = portion.calories;
        if (protEl) protEl.innerText = portion.protein;
        if (carbsEl) carbsEl.innerText = portion.carbs;
        if (fatsEl) fatsEl.innerText = portion.fats;
        if (fibEl) fibEl.innerText = formatAmount(Number(portion.fiber) || 0);
        if (sugEl) sugEl.innerText = formatAmount(Number(portion.sugar) || 0);
        if (satEl) satEl.innerText = formatAmount(Number(portion.saturatedFat) || 0);

        if (hint) {
            hint.innerText =
                option.id === 'serving'
                    ? `Total: ${formatAmount(portion.servingSize)} ${reviewState.food.servingUnit}`
                    : '';
        }
        renderReviewDayImpact(portion);
        if (btn) btn.disabled = false;
    } catch (_e: unknown) {
        [
            'review-kcal',
            'review-protein',
            'review-carbs',
            'review-fats',
            'review-fiber',
            'review-sugar',
            'review-satfat'
        ].forEach((id: string): void => {
            const elNode: any = domEl(id);
            if (elNode) elNode.innerText = '–';
        });
        if (hint) hint.innerText = 'Enter an amount greater than zero.';
        renderReviewDayImpact(null);
        if (btn) btn.disabled = true;
    }
}

function onReviewUnitChange(): void {
    if (!reviewState) return;
    const select: any = domEl('review-unit');
    const amtInput: any = domEl('review-amount');
    if (!select || !amtInput) return;

    const previous: PortionOption = currentReviewOption();
    const amount: number = Number(amtInput.value) || 0;
    reviewState.optionId = String(select.value);
    const next: PortionOption = currentReviewOption();
    const converted: number =
        amount > 0 ? (amount * previous.size) / next.size : next.defaultAmount;
    amtInput.value = formatAmount(converted);
    renderFoodReview();
}

function stepReviewAmount(direction: number): void {
    if (!reviewState) return;
    const option: PortionOption = currentReviewOption();
    const input: any = domEl('review-amount');
    if (!input) return;
    const value: number = Number(input.value) || 0;
    const step: number = option.step > 0 ? option.step : 1;
    const next: number = Math.max(step, Math.round((value + direction * step) / step) * step);
    input.value = formatAmount(next);
    renderFoodReview();
}

function setReviewMeal(meal: MealSlot): void {
    if (!reviewState) return;
    reviewState.meal = MEAL_KEYS.includes(meal) ? meal : guessMealForNow();
    setSegActive('review-meal-seg', reviewState.meal);
    const addLbl: any = domEl('review-add-label');
    if (addLbl) {
        addLbl.innerText = reviewState.confirmLabel || `Add to ${MEAL_LABELS[reviewState.meal]}`;
    }
}

function closeFoodReview(): void {
    hideOverlay('modal-food-review');
    reviewState = null;
}

function rememberBarcodeFood(food: FoodItem): void {
    if (!food.barcode || !/open food facts|usda branded/i.test(food.type || '')) return;
    if (!appState.barcodeCache) appState.barcodeCache = {};
    const { missingNutrition: _m, hasName: _h, ...stored } = food;
    appState.barcodeCache[food.barcode] = { ...stored, cachedAt: Date.now() };
    const keys: string[] = Object.keys(appState.barcodeCache);
    if (keys.length > 150) {
        keys.sort(
            (a: string, b: string): number =>
                (appState.barcodeCache![a]?.cachedAt || 0) -
                (appState.barcodeCache![b]?.cachedAt || 0)
        )
            .slice(0, keys.length - 150)
            .forEach((k: string): void => {
                delete appState.barcodeCache![k];
            });
    }
}

function confirmFoodReview(): void {
    if (!reviewState) return;
    let portion: FoodItem;
    try {
        portion = getReviewPortion();
    } catch (e: unknown) {
        const msg: string = e instanceof Error ? e.message : 'Enter a valid amount.';
        showToast(msg, true);
        return;
    }
    const wantRepeat: boolean = Boolean(domEl('review-repeat-daily')?.checked);
    const repeatSchedule: RecurringSchedule =
        (String(domEl('review-repeat-schedule')?.value || 'daily') as RecurringSchedule);
    const { onConfirm, meal, closeSearchOnAdd, food } = reviewState;
    closeFoodReview();
    if (onConfirm) {
        onConfirm(portion, meal);
        return;
    }
    rememberBarcodeFood(food);
    const logged: FoodItem = logFood(portion, meal, { silent: wantRepeat });
    if (wantRepeat && typeof addRecurringItem === 'function') {
        addRecurringItem(portion, meal, repeatSchedule, { alreadyLoggedEntry: logged });
    }
    if (closeSearchOnAdd && isOverlayOpen('modal-food-search')) {
        closeFoodSearchModal();
    }
}

function showReviewLabel(): void {
    if (!reviewState) return;
    try {
        openNutritionLabel(getReviewPortion());
    } catch (_e: unknown) {
        openNutritionLabel(reviewState.food);
    }
}

// ============================================================================
// AI Results, Describe Meal, Photo Vision & Quick Add
// ============================================================================

let aiResultsState: AiResultsModalState = {
    items: [],
    selected: [],
    meal: 'breakfast'
};

function openAiResults(items: FoodItem[], meal: MealSlot): void {
    aiResultsState = {
        items,
        selected: items.map((): boolean => true),
        meal: MEAL_KEYS.includes(meal) ? meal : guessMealForNow()
    };
    renderAiResults();
    showOverlay('modal-ai-results');
}

function renderAiResults(): void {
    const list: any = domEl('ai-results-list');
    if (!list) return;
    list.innerHTML = '';
    let total = 0;

    aiResultsState.items.forEach((food: FoodItem, i: number): void => {
        if (aiResultsState.selected[i]) total += Number(food.calories) || 0;
        const row: any = document.createElement('div');
        row.className = 'ai-item';
        const fibStr: string =
            Number(food.fiber) > 0 ? ` · Fib ${formatAmount(Number(food.fiber))}g` : '';
        row.innerHTML = `
            <input type="checkbox" ${aiResultsState.selected[i] ? 'checked' : ''} aria-label="Include ${escapeHTML(food.name)}">
            <button type="button" class="flex-1 min-w-0 text-left">
                <p class="font-semibold">${escapeHTML(food.name)}</p>
                <p class="small muted">${formatAmount(food.servingSize)} ${escapeHTML(food.servingUnit)} · P ${food.protein}g · C ${food.carbs}g · F ${food.fats}g${fibStr}</p>
            </button>
            <div class="result-kcal"><b>${food.calories}</b><span>kcal</span></div>
        `;
        const checkbox: any = row.querySelector('input');
        if (checkbox) {
            checkbox.onchange = (e: Event): void => {
                aiResultsState.selected[i] = Boolean((e.target as HTMLInputElement)?.checked);
                renderAiResults();
            };
        }
        const itemBtn: any = row.querySelector('button');
        if (itemBtn) {
            itemBtn.onclick = (): void => {
                openFoodReview(food, {
                    meal: aiResultsState.meal,
                    confirmLabel: 'Update item',
                    onConfirm: (portion: FoodItem, updatedMeal: MealSlot): void => {
                        aiResultsState.items[i] = portion;
                        aiResultsState.meal = updatedMeal;
                        renderAiResults();
                    }
                });
            };
        }
        list.appendChild(row);
    });

    const count: number = aiResultsState.selected.filter(Boolean).length;
    const totalEl: any = domEl('ai-results-total');
    if (totalEl) totalEl.innerText = `${count} selected · ${total} kcal`;
    const btn: any = domEl('ai-results-log-btn');
    if (btn) {
        btn.disabled = count === 0;
        btn.innerText = `Log ${count} to ${MEAL_LABELS[aiResultsState.meal].toLowerCase()}`;
    }
}

function closeAiResults(): void {
    hideOverlay('modal-ai-results');
}

function logAiResults(): void {
    const chosen: FoodItem[] = aiResultsState.items.filter(
        (_: FoodItem, i: number): boolean => aiResultsState.selected[i]
    );
    if (!chosen.length) return;
    chosen.forEach((food: FoodItem): void => {
        logFood(food, aiResultsState.meal, { silent: true });
    });
    showToast(
        `Logged ${chosen.length} item${chosen.length === 1 ? '' : 's'} to ${MEAL_LABELS[aiResultsState.meal].toLowerCase()}.`
    );
    closeAiResults();
    if (isOverlayOpen('modal-food-search')) closeFoodSearchModal();
}

let describeParsedOfflineItems: FoodItem[] = [];
let describeParsedMealOverride: MealSlot | null = null;
let describeMealManuallySet: boolean = false;

function openDescribeModal(meal?: MealSlot): void {
    describeParsedMealOverride = null;
    describeMealManuallySet = false;
    if (meal && MEAL_KEYS.includes(meal)) currentSearchMealSlot = meal;
    setSegActive('describe-meal-seg', currentSearchMealSlot);
    if (typeof syncAiFeatureVisibility === 'function') syncAiFeatureVisibility();
    const textarea: any = domEl('describe-meal-textarea');
    if (textarea) {
        updateCharCount(textarea);
        renderDescribeOfflinePreview(String(textarea.value || ''));
    }
    showOverlay('modal-describe-meal');
    if (prefersPointer()) textarea?.focus?.();
}

function syncDescribeOfflineCta(): void {
    const lbl: any = domEl('describe-offline-label');
    if (!lbl) return;
    const targetMeal: MealSlot =
        !describeMealManuallySet && describeParsedMealOverride
            ? describeParsedMealOverride
            : currentSearchMealSlot;
    const count: number = describeParsedOfflineItems.length;
    if (count > 0) {
        const totalKcal: number = Math.round(
            describeParsedOfflineItems.reduce(
                (s: number, f: FoodItem): number => s + (Number(f.calories) || 0),
                0
            )
        );
        lbl.innerText = `Log ${count} ${count === 1 ? 'item' : 'items'} (${totalKcal.toLocaleString('en-US')} kcal) to ${MEAL_LABELS[targetMeal]}`;
    } else {
        lbl.innerText = `Log meal`;
    }
}

function setDescribeMeal(meal: MealSlot): void {
    if (!MEAL_KEYS.includes(meal)) return;
    describeMealManuallySet = true;
    currentSearchMealSlot = meal;
    setSegActive('describe-meal-seg', meal);
    syncDescribeOfflineCta();
}

function closeDescribeModal(): void {
    if (typeof stopVoiceMealLogging === 'function') {
        stopVoiceMealLogging();
    }
    hideOverlay('modal-describe-meal');
}

function updateCharCount(textareaEl: { value?: string } | null): void {
    const countEl: any = domEl('describe-char-count');
    if (countEl) {
        countEl.innerText = `${String(textareaEl?.value || '').length}/500`;
    }
}

function onDescribeMealInput(textareaEl: { value?: string } | null): void {
    updateCharCount(textareaEl);
    renderDescribeOfflinePreview(String(textareaEl?.value || ''));
}

function fillDescribeExample(text: string): void {
    const textarea: any = domEl('describe-meal-textarea');
    if (!textarea) return;
    textarea.value = text;
    onDescribeMealInput(textarea);
    textarea.focus?.();
}

function renderDescribeOfflinePreview(rawText: string): void {
    const previewEl: any = domEl('describe-offline-preview');
    const logBtn: any = domEl('describe-offline-btn');
    const txt: string = String(rawText || '').trim();
    describeParsedOfflineItems = [];
    describeParsedMealOverride = null;

    if (!previewEl) {
        syncDescribeOfflineCta();
        return;
    }
    if (!txt) {
        previewEl.innerHTML = '';
        previewEl.classList.add('hidden');
        if (logBtn) logBtn.disabled = false;
        syncDescribeOfflineCta();
        return;
    }

    const parsed: NaturalMealParseOutput = parseNaturalMeal(txt);
    describeParsedMealOverride =
        parsed.mealOverride && MEAL_KEYS.includes(parsed.mealOverride) ? parsed.mealOverride : null;
    if (describeParsedMealOverride && !describeMealManuallySet) {
        currentSearchMealSlot = describeParsedMealOverride;
        setSegActive('describe-meal-seg', describeParsedMealOverride);
    }

    const matched: FoodItem[] = (parsed.items || [])
        .filter((it: NaturalMealParsedItem): boolean => Boolean(it.matched && it.food))
        .map((it: NaturalMealParsedItem): FoodItem => it.food as FoodItem);
    const unmatched: string[] = (parsed.items || [])
        .filter((it: NaturalMealParsedItem): boolean => !it.matched)
        .map((it: NaturalMealParsedItem): string => it.clause);

    describeParsedOfflineItems = matched;
    previewEl.classList.remove('hidden');
    const hasAiKey: boolean = Boolean(typeof getGeminiKey === 'function' && getGeminiKey());

    if (matched.length === 0) {
        previewEl.innerHTML = hasAiKey
            ? `<p class="tiny muted">No matching foods. Include a portion like <b>80 g oats</b>, or tap <b>Gemini AI</b> for an estimate.</p>`
            : `<p class="tiny muted">No matching foods. Include a portion like <b>80 g oats</b>, or search for each food.</p>`;
        syncDescribeOfflineCta();
        return;
    }

    const totalKcal: number = Math.round(
        matched.reduce((s: number, f: FoodItem): number => s + (Number(f.calories) || 0), 0)
    );
    const totalP: number = Math.round(
        matched.reduce((s: number, f: FoodItem): number => s + (Number(f.protein) || 0), 0)
    );
    const totalC: number = Math.round(
        matched.reduce((s: number, f: FoodItem): number => s + (Number(f.carbs) || 0), 0)
    );
    const totalF: number = Math.round(
        matched.reduce((s: number, f: FoodItem): number => s + (Number(f.fats) || 0), 0)
    );

    const rowsHtml: string = matched
        .map(
            (f: FoodItem): string => `
                <div class="describe-preview-row">
                    ${foodIconHtml(f, 'xs')}
                    <span class="min-w-0 flex-1 truncate"><b>${escapeHTML(f.name)}</b> <small class="muted">${formatAmount(f.servingSize)} ${escapeHTML(f.servingUnit || '')}</small></span>
                    <span class="tiny num muted shrink-0">${Math.round(f.calories)} kcal · ${Math.round(f.protein)}P</span>
                </div>`
        )
        .join('');

    const missHtml: string =
        unmatched.length > 0
            ? `<p class="tiny faint mt-1.5">No match for ${escapeHTML(unmatched.join(', '))} (${hasAiKey ? 'use Gemini AI or log separately' : 'search and log separately'})</p>`
            : '';

    previewEl.innerHTML = `
        <div class="describe-preview-head">
            <span class="mono-kicker">Matched foods (${matched.length})</span>
            <span class="tiny num describe-preview-totals"><b>${totalKcal.toLocaleString('en-US')} kcal</b><span class="dp-m dp-p">${totalP}P</span><span class="dp-m dp-c">${totalC}C</span><span class="dp-m dp-f">${totalF}F</span></span>
        </div>
        <div class="describe-preview-list">${rowsHtml}</div>
        ${missHtml}
    `;
    syncDescribeOfflineCta();
}

function logDescribeOfflineMeal(): void {
    const textarea: any = domEl('describe-meal-textarea');
    const txt: string = String(textarea?.value || '').trim();
    if (!txt) {
        showToast('Describe what you ate first (e.g. "3 eggs, 80g oats").', true);
        return;
    }
    if (describeParsedOfflineItems.length === 0) {
        renderDescribeOfflinePreview(txt);
    }
    if (describeParsedOfflineItems.length === 0) {
        const hasAiKey: boolean = Boolean(typeof getGeminiKey === 'function' && getGeminiKey());
        showToast(
            hasAiKey
                ? 'No built-in staples matched. Try e.g. "200g chicken breast, 150g rice" or tap Gemini AI.'
                : 'No built-in foods matched. Try e.g. "200g chicken breast, 150g rice" or search directly.',
            'warn'
        );
        return;
    }
    const targetMeal: MealSlot =
        !describeMealManuallySet && describeParsedMealOverride
            ? describeParsedMealOverride
            : currentSearchMealSlot;
    const items: FoodItem[] = describeParsedOfflineItems.slice();
    const totalKcal: number = Math.round(
        items.reduce((s: number, f: FoodItem): number => s + (Number(f.calories) || 0), 0)
    );
    items.forEach((food: FoodItem): void => {
        logFood(food, targetMeal, { silent: true });
    });
    if (textarea) {
        textarea.value = '';
        onDescribeMealInput(textarea);
    }
    closeDescribeModal();
    if (isOverlayOpen('modal-food-search')) closeFoodSearchModal();
    showToast(
        `Logged ${items.length} item${items.length === 1 ? '' : 's'} (${totalKcal.toLocaleString('en-US')} kcal) to ${MEAL_LABELS[targetMeal].toLowerCase()}.`
    );
}

async function processDescribeMealAI(): Promise<void> {
    const textarea: any = domEl('describe-meal-textarea');
    const txt: string = String(textarea?.value || '').trim();
    if (!txt) {
        showToast('Describe what you ate first.', true);
        return;
    }
    if (!requireGemini()) return;
    const btn: any = domEl('describe-submit-btn');
    const original: string = btn?.innerHTML || '';
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = `${svgIcon('circle-notch spin')}<span>Estimating…</span>`;
    }
    try {
        const items: FoodItem[] = await queryGeminiMealDescription(txt);
        closeDescribeModal();
        if (textarea) {
            textarea.value = '';
            onDescribeMealInput(textarea);
        }
        openAiResults(items, currentSearchMealSlot);
    } catch (e: unknown) {
        console.error('Describe meal failed:', e);
        const msg: string = e instanceof Error ? e.message : 'Could not estimate that meal.';
        showToast(msg, true);
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = original;
        }
    }
}

function setQuickAddMeal(meal: MealSlot): void {
    currentSearchMealSlot = MEAL_KEYS.includes(meal) ? meal : guessMealForNow();
    setSegActive('quick-log-meal-seg', currentSearchMealSlot);
    const lbl: any = domEl('quick-log-btn-label');
    if (lbl) lbl.innerText = `Log to ${MEAL_LABELS[currentSearchMealSlot]}`;
}

function readQuickLogNumber(id: string): number {
    const v: number = parseFloat(String(domEl(id)?.value ?? ''));
    return Number.isFinite(v) && v >= 0 ? v : 0;
}

function computeQuickLogMacroCalories(): number {
    const p: number = readQuickLogNumber('quick-log-protein');
    const c: number = readQuickLogNumber('quick-log-carbs');
    const f: number = readQuickLogNumber('quick-log-fats');
    return Math.round(p * 4 + c * 4 + f * 9);
}

function addQuickLogCalories(delta: number): void {
    const calEl: any = domEl('quick-log-calories');
    if (!calEl || !(delta > 0)) return;
    const cur: number = readQuickLogNumber('quick-log-calories');
    calEl.value = String(Math.round(cur + delta));
    onQuickLogMacroInput();
}

function applyQuickLogAutoKcal(): void {
    const macroKcal: number = computeQuickLogMacroCalories();
    const calEl: any = domEl('quick-log-calories');
    if (calEl && macroKcal > 0) {
        calEl.value = String(macroKcal);
        onQuickLogMacroInput();
    }
}

function onQuickLogMacroInput(): void {
    const box: any = domEl('quick-log-auto-hint');
    if (!box) return;
    const macroKcal: number = computeQuickLogMacroCalories();
    const curCalRaw: string = String(domEl('quick-log-calories')?.value ?? '').trim();
    const curCal: number = curCalRaw === '' ? -1 : Math.round(readQuickLogNumber('quick-log-calories'));
    const goalKcal: number = Math.max(0, Number(dayGoal(appState.currentDate)) || 0);
    const curDayKcal: number = Math.max(0, Number(dayTotals(appState.currentDate).calories) || 0);

    const showCalcBtn: boolean = macroKcal > 0 && curCal !== macroKcal;
    const effectiveAdd: number = curCal >= 0 ? curCal : macroKcal > 0 ? macroKcal : 0;
    const showImpact: boolean = goalKcal > 0 && effectiveAdd > 0;

    if (!showCalcBtn && !showImpact) {
        box.innerHTML = '';
        box.classList.add('hidden');
        return;
    }

    const parts: string[] = [];
    if (showCalcBtn) {
        parts.push(
            `<div class="qla-calc-row"><span class="tiny muted">From macros (4P+4C+9F): <b>${macroKcal.toLocaleString('en-US')} kcal</b></span><button type="button" id="quick-log-use-macro-kcal" class="chip qla-use-btn" onclick="applyQuickLogAutoKcal()">Use ${macroKcal} kcal</button></div>`
        );
    }
    if (showImpact) {
        const after: number = Math.round(curDayKcal + effectiveAdd);
        const rem: number = Math.round(goalKcal - after);
        const remLabel: string =
            rem >= 0
                ? `${rem.toLocaleString('en-US')} left`
                : `${Math.abs(rem).toLocaleString('en-US')} over`;
        parts.push(
            `<div class="qla-impact-row tiny muted"><span>After logging: <b class="num">${after.toLocaleString('en-US')} / ${Math.round(goalKcal).toLocaleString('en-US')} kcal</b></span><span class="rdi-pill${rem < 0 ? ' is-over' : ''}">${remLabel}</span></div>`
        );
    }
    box.classList.remove('hidden');
    box.innerHTML = parts.join('');
}

function openQuickLogModal(meal?: MealSlot, prefillName?: string): void {
    if (meal && MEAL_KEYS.includes(meal)) currentSearchMealSlot = meal;
    setQuickAddMeal(currentSearchMealSlot);
    if (prefillName && prefillName.trim()) {
        const nameInput: any = domEl('quick-log-name');
        if (nameInput) nameInput.value = prefillName.trim();
    }
    onQuickLogMacroInput();
    showOverlay('modal-quick-log');
    if (prefersPointer()) domEl('quick-log-calories')?.focus?.();
}

function closeQuickLogModal(): void {
    hideOverlay('modal-quick-log');
    const nameInput: any = domEl('quick-log-name');
    if (nameInput) nameInput.value = 'Quick add';
    ['calories', 'protein', 'carbs', 'fats', 'fiber'].forEach((k: string): void => {
        const input: any = domEl(`quick-log-${k}`);
        if (input) input.value = '';
    });
    const box: any = domEl('quick-log-auto-hint');
    if (box) {
        box.innerHTML = '';
        box.classList.add('hidden');
    }
}

function saveQuickLog(): void {
    const name: string = String(domEl('quick-log-name')?.value || '').trim() || 'Quick add';
    const calRaw: string = String(domEl('quick-log-calories')?.value ?? '');
    const cal: number = parseFloat(calRaw);
    if (calRaw === '' || !Number.isFinite(cal) || cal < 0) {
        showToast('Enter the calories.', true);
        return;
    }
    const readNonNeg = (id: string): number => {
        const v: number = parseFloat(String(domEl(id)?.value ?? ''));
        return Number.isFinite(v) && v >= 0 ? Math.round(v * 10) / 10 : 0;
    };
    const protein: number = readNonNeg('quick-log-protein');
    const carbs: number = readNonNeg('quick-log-carbs');
    const fats: number = readNonNeg('quick-log-fats');
    const fiber: number = readNonNeg('quick-log-fiber');
    const food: FoodItem = {
        name,
        calories: Math.round(cal),
        protein,
        carbs,
        fats,
        fiber,
        netCarbs: Math.round(Math.max(0, carbs - fiber) * 10) / 10,
        servingSize: 1,
        servingUnit: 'serving',
        store: 'Manual Entry',
        type: 'Quick Log'
    };
    logFood(food, currentSearchMealSlot);
    closeQuickLogModal();
    if (isOverlayOpen('modal-food-search')) closeFoodSearchModal();
}

let activeVisionImage: VisionImagePayload | null = null;

function triggerVisionUpload(meal?: MealSlot): void {
    if (meal && MEAL_KEYS.includes(meal)) currentSearchMealSlot = meal;
    if (!requireGemini()) return;
    const input: any = domEl('vision-file-input');
    if (input) {
        input.value = '';
        input.click?.();
    }
}

function loadImageFromFile(file: File): Promise<{ img: HTMLImageElement; url: string }> {
    return new Promise<{ img: HTMLImageElement; url: string }>((resolve, reject) => {
        const url: string = URL.createObjectURL(file);
        const img: HTMLImageElement = new Image();
        img.onload = (): void => resolve({ img, url });
        img.onerror = (): void => {
            URL.revokeObjectURL(url);
            reject(new Error('That image could not be opened. Try a JPEG or PNG.'));
        };
        img.src = url;
    });
}

async function downscaleImage(
    file: File,
    maxSide: number = 1280,
    quality: number = 0.85
): Promise<VisionImagePayload> {
    const { img, url } = await loadImageFromFile(file);
    try {
        const scale: number = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
        const canvas: HTMLCanvasElement = document.createElement('canvas');
        canvas.width = Math.round(img.naturalWidth * scale);
        canvas.height = Math.round(img.naturalHeight * scale);
        const ctx: CanvasRenderingContext2D | null = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl: string = canvas.toDataURL('image/jpeg', quality);
        return {
            dataUrl,
            base64: dataUrl.split(',')[1] || '',
            mimeType: 'image/jpeg'
        };
    } finally {
        URL.revokeObjectURL(url);
    }
}

async function processVisionUpload(event: Event): Promise<void> {
    const target = event.target as HTMLInputElement | null;
    const file: File | undefined = target?.files?.[0];
    if (!file) return;
    try {
        activeVisionImage = await downscaleImage(file);
        const previewImg: any = domEl('vision-preview-img');
        if (previewImg) previewImg.src = activeVisionImage.dataUrl;
        showOverlay('modal-vision-confirm');
    } catch (e: unknown) {
        const msg: string = e instanceof Error ? e.message : 'Could not open image.';
        showToast(msg, true);
    }
}

function openVisionConfirmModal(): void {
    showOverlay('modal-vision-confirm');
}

function closeVisionConfirmModal(): void {
    hideOverlay('modal-vision-confirm');
    const desc: any = domEl('vision-confirm-description');
    if (desc) desc.value = '';
    activeVisionImage = null;
}

async function executeVisionScan(): Promise<void> {
    if (!activeVisionImage || !requireGemini()) return;
    const desc: string = String(domEl('vision-confirm-description')?.value || '').trim();
    const btn: any = domEl('vision-confirm-btn');
    const original: string = btn?.innerHTML || '';
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = `${svgIcon('circle-notch spin')}<span>Analyzing photo…</span>`;
    }
    try {
        const items: FoodItem[] = await queryGeminiVisionItems(
            activeVisionImage.base64,
            activeVisionImage.mimeType,
            desc
        );
        closeVisionConfirmModal();
        if (items.length > 1) {
            openAiResults(items, currentSearchMealSlot);
        } else {
            openFoodReview(items[0], { meal: currentSearchMealSlot, closeSearchOnAdd: true });
        }
    } catch (e: unknown) {
        console.error('Vision AI failed:', e);
        const msg: string = e instanceof Error ? e.message : 'Could not analyze that photo.';
        showToast(msg, true);
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = original;
        }
    }
}

// ============================================================================
// Custom Foods Full CRUD (`#modal-custom-food` — Create, Edit, Update, Delete)
// ============================================================================

let customFoodContext: CustomFoodPrefill | null = null;
let isCustomMicrosOpen = false;

function allCustomMicroIds(): string[] {
    return micronutrients.map((m: MicronutrientDefinition): string => m.id);
}

function resetCustomFoodFormFields(): void {
    const editIdInput: any = domEl('custom-food-edit-id');
    if (editIdInput) editIdInput.value = '';
    const titleEl: any = domEl('custom-title');
    if (titleEl) titleEl.innerText = 'Create a food';
    const saveLbl: any = domEl('custom-food-save-label');
    if (saveLbl) saveLbl.innerText = 'Save food';
    domEl('custom-food-delete-btn')?.classList?.add('hidden');

    const noteEl: any = domEl('custom-food-note');
    if (noteEl) {
        noteEl.classList.add('hidden');
        noteEl.innerHTML = '';
    }

    [
        'name',
        'brand',
        'barcode',
        'calories',
        'protein',
        'carbs',
        'fats',
        'fiber',
        'sugar',
        'added-sugar',
        'satfat'
    ].forEach((k: string): void => {
        const input: any = domEl(`custom-food-${k}`);
        if (input) input.value = '';
    });

    const sizeInput: any = domEl('custom-food-size');
    const unitInput: any = domEl('custom-food-unit');
    if (sizeInput) sizeInput.value = '100';
    if (unitInput) unitInput.value = 'g';

    allCustomMicroIds().forEach((mId: string): void => {
        const input: any = domEl(`custom-micro-${mId}`);
        if (input) input.value = '';
    });
    const customRepeatEl: any = domEl('custom-repeat-daily');
    if (customRepeatEl) customRepeatEl.checked = false;
    updateCustomFoodPreview();
}

function updateCustomFoodPreview(): void {
    const numVal = (id: string): number => {
        const raw = Number(domEl(id)?.value);
        return Number.isFinite(raw) && raw > 0 ? raw : 0;
    };
    const rawName: string = String(domEl('custom-food-name')?.value || '').trim();
    const rawBrand: string = String(domEl('custom-food-brand')?.value || '').trim();
    const size: number = numVal('custom-food-size') || 100;
    const unit: string = String(domEl('custom-food-unit')?.value || 'g');
    const kcal: number = numVal('custom-food-calories');
    const pro: number = numVal('custom-food-protein');
    const carb: number = numVal('custom-food-carbs');
    const fat: number = numVal('custom-food-fats');
    const fib: number = numVal('custom-food-fiber');

    const nameEl: any = domEl('cf-live-name');
    if (nameEl) {
        nameEl.innerText = rawName || 'Untitled food';
        nameEl.classList?.toggle('is-placeholder', !rawName);
    }
    const srvEl: any = domEl('cf-live-serving');
    if (srvEl) {
        srvEl.innerText = `Per ${formatAmount(size)} ${unit}${rawBrand ? ` · ${rawBrand}` : ''}`;
    }
    const kcalEl: any = domEl('cf-live-kcal');
    if (kcalEl) kcalEl.innerText = String(Math.round(kcal));
    const setMacro = (id: string, v: number): void => {
        const el: any = domEl(id);
        if (el) el.innerText = `${formatAmount(Math.round(v * 10) / 10)}g`;
    };
    setMacro('cf-live-pro', pro);
    setMacro('cf-live-carb', carb);
    setMacro('cf-live-fat', fat);
    setMacro('cf-live-fib', fib);

    // Smart auto-calculate calories helper pill (4P + 4C + 9F)
    const calcBtn: any = domEl('custom-food-calc-kcal-btn');
    if (calcBtn) {
        const est: number = Math.round(pro * 4 + carb * 4 + fat * 9);
        const showEst: boolean = est > 0 && (kcal === 0 || Math.abs(kcal - est) >= 15);
        calcBtn.classList?.toggle('hidden', !showEst);
        if (showEst) {
            calcBtn.innerText = `Use ~${est} kcal`;
            if (calcBtn.dataset) calcBtn.dataset.estKcal = String(est);
        }
    }

    // Count non-empty micronutrients for disclosure badge
    const microBadge: any = domEl('cf-micros-count');
    if (microBadge) {
        let filled = 0;
        allCustomMicroIds().forEach((mId: string): void => {
            if (numVal(`custom-micro-${mId}`) > 0) filled++;
        });
        microBadge.classList?.toggle('hidden', filled === 0);
        if (filled > 0) microBadge.innerText = `${filled} set`;
    }
}

function applyCalculatedCustomCalories(): void {
    const numVal = (id: string): number => {
        const raw = Number(domEl(id)?.value);
        return Number.isFinite(raw) && raw > 0 ? raw : 0;
    };
    const est: number = Math.round(
        numVal('custom-food-protein') * 4 +
            numVal('custom-food-carbs') * 4 +
            numVal('custom-food-fats') * 9
    );
    const calEl: any = domEl('custom-food-calories');
    if (calEl && est > 0) {
        calEl.value = String(est);
        updateCustomFoodPreview();
    }
}

function normalizeCustomUnitOption(rawUnit: string | undefined): string {
    const u: string = String(rawUnit || '').trim().toLowerCase();
    if (
        u === 'ml' ||
        u === 'oz' ||
        u === 'pcs' ||
        u === 'serving' ||
        u === 'tablet' ||
        u === 'katori' ||
        u === 'bowl' ||
        u === 'cup' ||
        u === 'packet' ||
        u === 'can' ||
        u === 'bottle'
    ) {
        return u;
    }
    return 'g';
}

function openCustomFoodModal(prefill: CustomFoodPrefill | null = null): void {
    resetCustomFoodFormFields();
    customFoodContext = prefill;
    const noteEl: any = domEl('custom-food-note');

    if (prefill) {
        const nameEl: any = domEl('custom-food-name');
        const brandEl: any = domEl('custom-food-brand');
        const barcodeEl: any = domEl('custom-food-barcode');
        if (nameEl) nameEl.value = prefill.name || '';
        if (brandEl) brandEl.value = prefill.brand || '';
        if (barcodeEl) barcodeEl.value = prefill.barcode || '';

        const fromLabel: boolean = prefill.calories !== undefined;
        if (fromLabel) {
            const sizeEl: any = domEl('custom-food-size');
            const unitEl: any = domEl('custom-food-unit');
            if (sizeEl) sizeEl.value = formatAmount(prefill.servingSize || 100);
            if (unitEl) unitEl.value = normalizeCustomUnitOption(prefill.servingUnit);

            const macroKeys: [string, number | undefined][] = [
                ['calories', prefill.calories],
                ['protein', prefill.protein],
                ['carbs', prefill.carbs],
                ['fats', prefill.fats]
            ];
            macroKeys.forEach(([k, val]: [string, number | undefined]): void => {
                const input: any = domEl(`custom-food-${k}`);
                if (input) input.value = formatAmount(Number(val) || 0);
            });

            const optionalSecKeys: [string, number | undefined][] = [
                ['fiber', prefill.fiber],
                ['sugar', prefill.sugar],
                ['added-sugar', prefill.addedSugar],
                ['satfat', prefill.saturatedFat]
            ];
            optionalSecKeys.forEach(([k, val]: [string, number | undefined]): void => {
                if (val !== undefined && val !== null && Number.isFinite(Number(val))) {
                    const input: any = domEl(`custom-food-${k}`);
                    if (input) input.value = formatAmount(Number(val));
                }
            });

            Object.entries(prefill.micros || {}).forEach(([m, v]: [string, number]): void => {
                const input: any = domEl(`custom-micro-${m}`);
                if (input && Number.isFinite(Number(v))) {
                    input.value = formatAmount(Number(v));
                }
            });

            if (noteEl) {
                const lines: string[] = [
                    `Read from your photo by AI${prefill.servingLabel ? ` · serving: ${prefill.servingLabel}` : ''}. Compare with the label before saving.`,
                    ...(prefill.aiWarnings || [])
                ];
                const hasWarn: boolean = Boolean(prefill.aiWarnings && prefill.aiWarnings.length);
                noteEl.className = `note ${hasWarn ? '' : 'ai'}`.trim();
                noteEl.innerHTML = `${svgIcon(hasWarn ? 'triangle-exclamation' : 'wand-magic-sparkles')}<span>${lines.map(escapeHTML).join('<br>')}</span>`;
                noteEl.classList.remove('hidden');
            }
        }
    }

    updateCustomFoodPreview();
    showOverlay('modal-custom-food');
    const focusId: string | null = !prefill
        ? 'custom-food-name'
        : !prefill.name
          ? 'custom-food-name'
          : prefill.calories === undefined
            ? 'custom-food-calories'
            : null;
    if (focusId && (prefersPointer() || prefill)) {
        domEl(focusId)?.focus?.();
    }
}

function editCustomFood(foodId: string): void {
    const existing: FoodItem | undefined = (appState.customPacks || []).find(
        (f: FoodItem): boolean => f.id === foodId
    );
    if (!existing) return;

    resetCustomFoodFormFields();
    customFoodContext = {
        editId: foodId,
        servingLabel: existing.servingLabel,
        servingQuantity: existing.servingQuantity,
        servingSize: existing.servingSize,
        servingUnit: existing.servingUnit,
        region: existing.region,
        cuisine: existing.cuisine
    };

    const editIdInput: any = domEl('custom-food-edit-id');
    if (editIdInput) editIdInput.value = foodId;
    const titleEl: any = domEl('custom-title');
    if (titleEl) titleEl.innerText = 'Edit food';
    const saveLbl: any = domEl('custom-food-save-label');
    if (saveLbl) saveLbl.innerText = 'Update food';
    domEl('custom-food-delete-btn')?.classList?.remove('hidden');

    const nameEl: any = domEl('custom-food-name');
    const brandEl: any = domEl('custom-food-brand');
    const barcodeEl: any = domEl('custom-food-barcode');
    const sizeEl: any = domEl('custom-food-size');
    const unitEl: any = domEl('custom-food-unit');

    if (nameEl) nameEl.value = existing.name || '';
    if (brandEl) {
        brandEl.value =
            existing.brand ||
            (existing.store && existing.store !== 'Custom' ? existing.store : '');
    }
    if (barcodeEl) barcodeEl.value = existing.barcode || '';
    if (sizeEl) sizeEl.value = formatAmount(existing.servingSize || 100);
    if (unitEl) unitEl.value = normalizeCustomUnitOption(existing.servingUnit);

    const fieldPairs: [string, number | undefined][] = [
        ['calories', existing.calories],
        ['protein', existing.protein],
        ['carbs', existing.carbs],
        ['fats', existing.fats],
        ['fiber', existing.fiber],
        ['sugar', existing.sugar],
        ['added-sugar', existing.addedSugar],
        ['satfat', existing.saturatedFat]
    ];
    fieldPairs.forEach(([k, val]: [string, number | undefined]): void => {
        if (val !== undefined && Number.isFinite(Number(val))) {
            const input: any = domEl(`custom-food-${k}`);
            if (input) input.value = formatAmount(Number(val));
        }
    });

    allCustomMicroIds().forEach((mId: string): void => {
        const val: number = Number(existing.micros?.[mId]) || 0;
        const input: any = domEl(`custom-micro-${mId}`);
        if (input) input.value = val > 0 ? formatAmount(val) : '';
    });

    updateCustomFoodPreview();
    showOverlay('modal-custom-food');
    if (prefersPointer()) domEl('custom-food-name')?.focus?.();
}

function closeCustomFoodModal(): void {
    hideOverlay('modal-custom-food');
    customFoodContext = null;
    resetCustomFoodFormFields();
}

function toggleCustomMicrosSection(): void {
    isCustomMicrosOpen = !isCustomMicrosOpen;
    domEl('custom-micros-content')?.classList?.toggle('hidden', !isCustomMicrosOpen);
    const chevron: any = domEl('custom-micros-chevron');
    if (chevron && chevron.style) {
        chevron.style.transform = isCustomMicrosOpen ? 'rotate(180deg)' : '';
    }
    const toggle: any = domEl('custom-micros-toggle');
    if (toggle && typeof toggle.setAttribute === 'function') {
        toggle.setAttribute('aria-expanded', String(isCustomMicrosOpen));
    }
}

function saveCustomFood(): void {
    const name: string = String(domEl('custom-food-name')?.value || '').trim();
    const brand: string = String(domEl('custom-food-brand')?.value || '').trim();
    const barcode: string = String(domEl('custom-food-barcode')?.value || '').replace(/\D/g, '');
    const size: number = parseFloat(String(domEl('custom-food-size')?.value ?? ''));
    const calories: number = parseFloat(String(domEl('custom-food-calories')?.value ?? ''));

    if (!name) {
        showToast('Enter a name for the food.', true);
        return;
    }
    if (!Number.isFinite(size) || !(size > 0)) {
        showToast('Serving size must be greater than zero.', true);
        return;
    }
    if (!Number.isFinite(calories) || !(calories >= 0)) {
        showToast('Enter the calories per serving.', true);
        return;
    }

    const round1 = (v: number): number => Math.round(v * 10) / 10;
    const readOpt = (id: string): number => {
        const raw: number = parseFloat(String(domEl(id)?.value ?? ''));
        return Number.isFinite(raw) && raw >= 0 ? round1(raw) : 0;
    };

    const protein: number = readOpt('custom-food-protein');
    const carbs: number = readOpt('custom-food-carbs');
    const fats: number = readOpt('custom-food-fats');
    const fiber: number = readOpt('custom-food-fiber');
    const sugar: number = readOpt('custom-food-sugar');
    const addedSugar: number = readOpt('custom-food-added-sugar');
    const saturatedFat: number = readOpt('custom-food-satfat');
    const netCarbs: number = round1(Math.max(0, carbs - fiber));
    const unit: string = String(domEl('custom-food-unit')?.value || 'g');

    const micros: MicronutrientMap = {};
    allCustomMicroIds().forEach((mId: string): void => {
        const val: number = parseFloat(String(domEl(`custom-micro-${mId}`)?.value ?? ''));
        micros[mId] = Number.isFinite(val) && val >= 0 ? val : 0;
    });

    const editId: string =
        String(domEl('custom-food-edit-id')?.value || '').trim() ||
        customFoodContext?.editId ||
        '';
    const ctx: CustomFoodPrefill | null = customFoodContext;
    const wantDaily: boolean = Boolean(domEl('custom-repeat-daily')?.checked);

    const foodItem: FoodItem = {
        id: editId || `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name,
        store: brand || 'Custom',
        brand,
        barcode,
        calories: Math.round(calories),
        protein,
        carbs,
        fats,
        fiber,
        sugar,
        addedSugar,
        saturatedFat,
        netCarbs,
        servingSize: size,
        servingUnit: unit,
        micros,
        type: 'Custom Import'
    };

    const isIndianCustom: boolean =
        Boolean(barcode && typeof isIndianBarcode === 'function' && isIndianBarcode(barcode)) ||
        unit === 'katori' ||
        ctx?.region === 'Indian' ||
        ctx?.cuisine === 'Indian';
    if (isIndianCustom) {
        foodItem.region = 'Indian';
        foodItem.cuisine = 'Indian';
    } else if (ctx?.region) {
        foodItem.region = ctx.region;
        if (ctx.cuisine) foodItem.cuisine = ctx.cuisine;
    }

    if (
        ctx?.servingLabel &&
        Number(ctx.servingSize) === size &&
        foodItem.servingUnit === normalizeCustomUnitOption(ctx.servingUnit)
    ) {
        foodItem.servingLabel = ctx.servingLabel;
        foodItem.servingQuantity = ctx.servingQuantity || size;
    }

    if (!Array.isArray(appState.customPacks)) appState.customPacks = [];

    if (editId) {
        if (barcode) {
            appState.customPacks = appState.customPacks.filter(
                (f: FoodItem): boolean => f.id === editId || f.barcode !== barcode
            );
        }
        const idx: number = appState.customPacks.findIndex(
            (f: FoodItem): boolean => f.id === editId
        );
        if (idx >= 0) {
            appState.customPacks[idx] = foodItem;
        } else {
            appState.customPacks.push(foodItem);
        }
        saveStateToLocalStorage();
        closeCustomFoodModal();
        if (wantDaily && typeof addRecurringItem === 'function') {
            addRecurringItem(foodItem, currentSearchMealSlot, 'daily');
        } else {
            showToast(`Updated "${name}".`);
        }
        refreshActiveSearchModalAfterMutation();
        return;
    }

    if (barcode) {
        appState.customPacks = appState.customPacks.filter(
            (f: FoodItem): boolean => f.barcode !== barcode
        );
    }
    appState.customPacks.push(foodItem);
    saveStateToLocalStorage();

    const meal: MealSlot = ctx?.meal || currentSearchMealSlot;
    const onSaved = ctx?.onSaved;
    closeCustomFoodModal();
    if (wantDaily && typeof addRecurringItem === 'function') {
        addRecurringItem(foodItem, meal, 'daily');
        refreshActiveSearchModalAfterMutation();
        return;
    }
    showToast(`Saved "${name}" to My foods.`);
    if (onSaved) {
        onSaved(foodItem);
    } else {
        openFoodReview(foodItem, { meal, closeSearchOnAdd: true });
    }
    refreshActiveSearchModalAfterMutation();
}

function deleteCustomFood(): void {
    const editId: string =
        String(domEl('custom-food-edit-id')?.value || '').trim() ||
        customFoodContext?.editId ||
        '';
    if (!editId || !Array.isArray(appState.customPacks)) return;
    const index: number = appState.customPacks.findIndex(
        (f: FoodItem): boolean => f.id === editId
    );
    if (index < 0) return;

    const removed: FoodItem = appState.customPacks[index];
    appState.customPacks.splice(index, 1);
    saveStateToLocalStorage();
    closeCustomFoodModal();

    refreshActiveSearchModalAfterMutation();

    showToast(`Deleted "${removed.name}".`, false, {
        label: 'Undo',
        onClick: (): void => {
            if (!Array.isArray(appState.customPacks)) appState.customPacks = [];
            appState.customPacks.splice(
                Math.min(index, appState.customPacks.length),
                0,
                removed
            );
            saveStateToLocalStorage();
            refreshActiveSearchModalAfterMutation();
        }
    });
}

// ============================================================================
// Scalable Recipes & Saved Meals (`#modal-save-meal`)
// ============================================================================

let saveMealSource: SaveMealModalState | null = null;

function openSaveMealModal(mealOrSavedId: string): void {
    if (MEAL_KEYS.includes(mealOrSavedId as MealSlot)) {
        const meal = mealOrSavedId as MealSlot;
        const foods: FoodItem[] = getDayLog().meals?.[meal] || [];
        if (foods.length < 1) return;
        saveMealSource = {
            mode: 'create',
            meal,
            foods: JSON.parse(JSON.stringify(foods)) as FoodItem[]
        };

        const idInput: any = domEl('save-meal-id');
        const titleEl: any = domEl('save-meal-title');
        const nameInput: any = domEl('save-meal-name');
        const servingsInput: any = domEl('save-meal-servings');
        const summaryEl: any = domEl('save-meal-summary');

        if (idInput) idInput.value = '';
        if (titleEl) titleEl.innerText = 'Save meal or recipe';
        const firstWords: string = foods
            .slice(0, 2)
            .map((f: FoodItem): string => f.name.split(/[,(]/)[0].trim())
            .join(' & ');
        if (nameInput) {
            nameInput.value =
                firstWords.length > 40 ? `My ${MEAL_LABELS[meal].toLowerCase()}` : firstWords;
        }
        if (servingsInput) servingsInput.value = '1';
        const totalKcal: number = foods.reduce(
            (s: number, f: FoodItem): number => s + (Number(f.calories) || 0),
            0
        );
        if (summaryEl) {
            summaryEl.innerText = `${foods.length} item${foods.length === 1 ? '' : 's'} · ${totalKcal.toLocaleString('en-US')} kcal`;
        }
        showOverlay('modal-save-meal');
        nameInput?.select?.();
        return;
    }

    const saved: SavedMeal | undefined = (appState.savedMeals || []).find(
        (m: SavedMeal): boolean => m.id === mealOrSavedId
    );
    if (!saved) return;

    saveMealSource = {
        mode: 'edit',
        savedId: saved.id,
        foods: JSON.parse(JSON.stringify(saved.items || [])) as FoodItem[]
    };

    const idInput: any = domEl('save-meal-id');
    const titleEl: any = domEl('save-meal-title');
    const nameInput: any = domEl('save-meal-name');
    const servingsInput: any = domEl('save-meal-servings');
    const summaryEl: any = domEl('save-meal-summary');

    if (idInput) idInput.value = saved.id;
    if (titleEl) titleEl.innerText = 'Edit meal or recipe';
    if (nameInput) nameInput.value = saved.name;
    if (servingsInput) {
        servingsInput.value = formatAmount(
            Number(saved.servings) > 0 ? Number(saved.servings) : 1
        );
    }
    const totalKcal: number = (saved.items || []).reduce(
        (s: number, f: FoodItem): number => s + (Number(f.calories) || 0),
        0
    );
    if (summaryEl) {
        summaryEl.innerText = `${saved.items.length} item${saved.items.length === 1 ? '' : 's'} · ${totalKcal.toLocaleString('en-US')} kcal batch total`;
    }
    showOverlay('modal-save-meal');
    nameInput?.select?.();
}

function editSavedMeal(mealId: string): void {
    if (typeof openRecipeBuilderModal === 'function') {
        openRecipeBuilderModal(mealId);
        return;
    }
    openSaveMealModal(mealId);
}

function closeSaveMealModal(): void {
    hideOverlay('modal-save-meal');
    saveMealSource = null;
}

function confirmSaveMeal(): void {
    if (!saveMealSource) return;
    const rawServings: number = Number(domEl('save-meal-servings')?.value);
    const servings: number = Math.max(
        0.25,
        Number.isFinite(rawServings) && rawServings > 0 ? rawServings : 1
    );
    const editId: string =
        String(domEl('save-meal-id')?.value || '').trim() ||
        (saveMealSource.mode === 'edit' ? saveMealSource.savedId : '');

    if (!Array.isArray(appState.savedMeals)) appState.savedMeals = [];

    if (editId) {
        const existing: SavedMeal | undefined = appState.savedMeals.find(
            (m: SavedMeal): boolean => m.id === editId
        );
        const name: string =
            String(domEl('save-meal-name')?.value || '').trim() ||
            existing?.name ||
            'Saved recipe';
        if (existing) {
            existing.name = name;
            existing.servings = servings;
            existing.updatedAt = Date.now();
        }
        closeSaveMealModal();
        saveStateToLocalStorage();
        renderQuickLog();
        refreshActiveSearchModalAfterMutation();
        showToast(`Updated "${name}" (${formatAmount(servings)} serving${servings === 1 ? '' : 's'}).`);
        return;
    }

    const fallbackName: string =
        saveMealSource.mode === 'create'
            ? `My ${MEAL_LABELS[saveMealSource.meal].toLowerCase()}`
            : 'Saved meal';
    const name: string =
        String(domEl('save-meal-name')?.value || '').trim() || fallbackName;

    const cleanItems: FoodItem[] = saveMealSource.foods.map((rawFood: FoodItem): FoodItem => {
        const {
            id: _id,
            timestamp: _ts,
            loggedAt: _la,
            portionBase: _pb,
            ...food
        } = rawFood;
        return food;
    });

    appState.savedMeals.unshift({
        id: createDiaryEntryId(),
        name,
        servings,
        items: cleanItems,
        createdAt: Date.now()
    });
    closeSaveMealModal();
    saveStateToLocalStorage();
    renderQuickLog();
    showToast(`Saved "${name}". Find it under My meals when adding food.`);
}

function logSavedMeal(
    mealId: string,
    meal: MealSlot = currentSearchMealSlot,
    scaleServings: number = 1
): FoodItem[] {
    const saved: SavedMeal | undefined = (appState.savedMeals || []).find(
        (m: SavedMeal): boolean => m.id === mealId
    );
    if (!saved || !Array.isArray(saved.items) || !saved.items.length) return [];

    const targetMeal: MealSlot = MEAL_KEYS.includes(meal) ? meal : guessMealForNow();
    const rawYield = Number(saved.servings);
    const yieldServings: number = Number.isFinite(rawYield) && rawYield > 0 ? rawYield : 1;
    const rawReq = Number(scaleServings);
    const requested: number = Number.isFinite(rawReq) && rawReq > 0 ? rawReq : 1;
    const factor: number = requested / yieldServings;

    const loggedEntries: FoodItem[] = saved.items.map((item: FoodItem): FoodItem => {
        const rawBase = Number(item.servingSize);
        const baseAmount: number = Number.isFinite(rawBase) && rawBase > 0 ? rawBase : 1;
        let scaled: FoodItem = item;
        if (Math.abs(factor - 1) >= 1e-9) {
            try {
                scaled = scaleFoodPortion(item, Math.max(0.01, baseAmount * factor));
            } catch {
                scaled = item;
            }
        }
        return logFood(scaled, targetMeal, { silent: true });
    });

    saved.lastUsedAt = Date.now();
    saveStateToLocalStorage();

    const totalKcal: number = loggedEntries.reduce(
        (s: number, e: FoodItem): number => s + (Number(e.calories) || 0),
        0
    );
    const portionNote: string =
        yieldServings !== 1 || requested !== 1
            ? `${formatAmount(requested)} srv · ${totalKcal.toLocaleString('en-US')} kcal`
            : `${saved.items.length} items · ${totalKcal.toLocaleString('en-US')} kcal`;

    showToast(
        `Added ${saved.name} (${portionNote}) to ${MEAL_LABELS[targetMeal].toLowerCase()}.`,
        false,
        mealAdditionUndo(loggedEntries.map((entry) => entry.id), targetMeal)
    );

    if (isOverlayOpen('modal-food-search')) closeFoodSearchModal();
    return loggedEntries;
}

function deleteSavedMeal(mealId: string): void {
    if (!Array.isArray(appState.savedMeals)) return;
    const index: number = appState.savedMeals.findIndex(
        (m: SavedMeal): boolean => m.id === mealId
    );
    if (index < 0) return;

    const removed: SavedMeal = appState.savedMeals[index];
    appState.savedMeals.splice(index, 1);
    saveStateToLocalStorage();
    renderQuickLog();
    refreshActiveSearchModalAfterMutation();

    showToast(`Deleted "${removed.name}".`, false, {
        label: 'Undo',
        onClick: (): void => {
            if (!Array.isArray(appState.savedMeals)) appState.savedMeals = [];
            appState.savedMeals.splice(
                Math.min(index, appState.savedMeals.length),
                0,
                removed
            );
            saveStateToLocalStorage();
            renderQuickLog();
            refreshActiveSearchModalAfterMutation();
        }
    });
}

function renderSavedMealRow(m: SavedMeal, container: any): void {
    if (!container) return;
    const yieldServings: number = Number(m.servings) > 0 ? Number(m.servings) : 1;
    const batchKcal: number = (m.items || []).reduce(
        (s: number, f: FoodItem): number => s + (Number(f.calories) || 0),
        0
    );
    const batchProt: number = (m.items || []).reduce(
        (s: number, f: FoodItem): number => s + (Number(f.protein) || 0),
        0
    );
    const perServingKcal: number = Math.round(batchKcal / yieldServings);
    const perServingProt: number = Math.round(batchProt / yieldServings);

    const ingPreview: string = (m.items || [])
        .map((f: FoodItem): string => f.name.split(/[,(]/)[0].trim())
        .slice(0, 3)
        .join(', ');
    const yieldMeta: string =
        yieldServings !== 1 ? `${formatAmount(yieldServings)} servings · ` : '';

    const row: any = document.createElement('div');
    row.className = 'result result-recipe';
    row.innerHTML = `
        <div class="result-recipe-top">
            <span class="fi sm fi-meal" aria-hidden="true">${svgIcon('bookmark')}</span>
            <div class="result-main">
                <p class="result-name">${escapeHTML(m.name)}</p>
                <p class="result-meta"><span>${escapeHTML(yieldMeta)}${m.items.length} item${m.items.length === 1 ? '' : 's'} · ${escapeHTML(ingPreview)}</span></p>
            </div>
            <div class="result-kcal"><b>${perServingKcal.toLocaleString('en-US')}</b><span>kcal · ${perServingProt}g P</span></div>
            <button type="button" class="result-add" aria-label="Add ${escapeHTML(m.name)}">${svgIcon('plus')}</button>
        </div>
        <div class="result-recipe-foot">
            <div class="recipe-scale-pills">
                <button type="button" data-scale="0.5" aria-label="Log 0.5 serving of ${escapeHTML(m.name)}">0.5×</button>
                <button type="button" data-scale="1" class="is-active" aria-label="Log 1 serving of ${escapeHTML(m.name)}">1×</button>
                <button type="button" data-scale="2" aria-label="Log 2 servings of ${escapeHTML(m.name)}">2×</button>
            </div>
            <div class="result-recipe-actions">
                <button type="button" class="icon-btn saved-edit" aria-label="Edit ${escapeHTML(m.name)}" title="Edit recipe">${svgIcon('pen')}</button>
                <button type="button" class="icon-btn saved-del" aria-label="Delete ${escapeHTML(m.name)}" title="Delete recipe">${svgIcon('trash-can')}</button>
            </div>
        </div>`;

    const scaleBtns: NodeListOf<HTMLButtonElement> | HTMLButtonElement[] =
        typeof row.querySelectorAll === 'function'
            ? row.querySelectorAll('[data-scale]')
            : [];
    Array.from(scaleBtns).forEach((btn: HTMLButtonElement): void => {
        btn.onclick = (e: Event): void => {
            e.stopPropagation();
            const scaleVal: number = Number(btn.getAttribute('data-scale')) || 1;
            logSavedMeal(m.id, currentSearchMealSlot, scaleVal);
        };
    });

    const addBtn: any = row.querySelector('.result-add');
    if (addBtn) {
        addBtn.onclick = (e: Event): void => {
            e.stopPropagation();
            logSavedMeal(m.id, currentSearchMealSlot, 1);
        };
    }
    const editBtn: any = row.querySelector('.saved-edit');
    if (editBtn) {
        editBtn.onclick = (e: Event): void => {
            e.stopPropagation();
            editSavedMeal(m.id);
        };
    }
    const delBtn: any = row.querySelector('.saved-del');
    if (delBtn) {
        delBtn.onclick = (e: Event): void => {
            e.stopPropagation();
            deleteSavedMeal(m.id);
        };
    }
    row.onclick = (): void => {
        logSavedMeal(m.id, currentSearchMealSlot, 1);
    };

    container.appendChild(row);
}

function renderSavedMealsList(container: HTMLElement | null): void {
    if (!container) return;
    const meals: SavedMeal[] = (appState.savedMeals || [])
        .slice()
        .sort(
            (a: SavedMeal, b: SavedMeal): number =>
                (b.lastUsedAt || b.createdAt || 0) - (a.lastUsedAt || a.createdAt || 0)
        );
    if (!meals.length) return;

    const label: any = document.createElement('p');
    label.className = 'list-label mb-1';
    label.innerText = 'My meals & recipes';
    container.appendChild(label);

    meals.forEach((m: SavedMeal): void => renderSavedMealRow(m, container));

    const spacer: any = document.createElement('div');
    spacer.style.height = '20px';
    container.appendChild(spacer);
}
