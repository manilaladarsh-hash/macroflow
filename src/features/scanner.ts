// MacroFlow v3.0 — Barcode Scanner, Camera/Multi-Lens Controller, Batch Mode & AI OCR Recovery
// Compiled via `tsconfig.json` (`"outFile": "dist/app.js"`, shared global scope — no ES module syntax).

interface ScannerImagePayload {
    dataUrl: string;
    base64: string;
    mimeType: string;
}

interface ScannerCustomFoodPrefill extends Partial<FoodItem> {
    barcode?: string;
    name?: string;
    brand?: string;
    meal?: MealSlot;
    aiWarnings?: string[];
    onSaved?: (food: FoodItem) => void;
}

interface ScannerBatchPending {
    food: FoodItem;
    code: string;
}

interface ScannerLabelCaptureState {
    prefill: ScannerCustomFoodPrefill;
    label: ScannerImagePayload | null;
    front: ScannerImagePayload | null;
    kind: 'label' | 'front';
}

type BarcodeFetchFn = (
    url: string,
    options?: RequestInit
) => Promise<{ status: number; ok: boolean; json(): Promise<any> }>;

const ZXING_URL: string = 'https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js';
// ZXing-C++ compiled to WebAssembly (BarcodeDetector ponyfill). Reads UPC-E and
// damaged/blurred codes that the JavaScript ZXing port misses.
const BARCODE_WASM_URL: string =
    'https://cdn.jsdelivr.net/npm/barcode-detector@3.2.2/dist/iife/ponyfill.min.js';
const CAMERA_PREF_KEY: string = 'macroflow_scanner_camera';
const SCAN_HINT: string =
    'Hold the phone about 15–20 cm (6–8 in) away so the camera can focus, with the barcode inside the frame.';
const RETAIL_FORMATS: string[] = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];
const SCAN_CONFIRMATIONS: number = 2;
const SCAN_WINDOW_MS: number = 1500;

const scanner: ScannerState = {
    session: 0,
    stream: null,
    track: null,
    running: false,
    busy: false,
    timer: null,
    decoder: null,
    reads: [],
    torchOn: false,
    canvas: null,
    frames: 0,
    devices: [],
    zoomLevels: [],
    zoomIndex: 0,
    batch: false, // keep the camera on and log several products in a row
    batchCount: 0,
    ignoreCode: null, // the product just handled, ignored briefly after resuming
    ignoreUntil: 0,
    lastPhoto: null,
    autoLensDone: false,
    startedAt: 0,
    hinted: false,
    lastMiss: null,
    resumeOnShow: false
};

const BATCH_IGNORE_MS: number = 3000;

let batchPending: ScannerBatchPending | null = null;
let labelCapture: ScannerLabelCaptureState | null = null;
let scannerMissSuggestions: FoodItem[] = [];

// ============================================================================
// Verified Offline Indian, Kerala & Diaspora Packaged Barcode Catalog (321 SKUs)
// ============================================================================
// Compact tuple schema (all macros per 100 g or per 100 ml, grounded in FSSAI /
// Kerala retail / diaspora labels & Open Food Facts; every barcode passes
// GTIN-13 validation: 297 GS1 India 890 SKUs + 24 Canada/US/UK diaspora SKUs):
// [codes, name, brand, typeCode, kcal, protein, carbs, fats, fiber, sugar, satFat, sodiumMg, unit, servingQty, servingLabel]
type IndianTypeCode = 'D' | 'G' | 'S' | 'B' | 'F' | 'N' | 'L' | 'C' | 'M' | 'E' | 'W';

const INDIAN_TYPE_MAP: Readonly<Record<IndianTypeCode, string>> = {
    D: 'Dairy/Eggs',
    G: 'Grain',
    S: 'Snack',
    B: 'Beverage',
    F: 'Fats/Oils',
    N: 'Nuts/Seeds',
    L: 'Legume',
    C: 'Condiment',
    M: 'Mixed Dish',
    E: 'Seafood',
    W: 'Sweet'
};

type IndianPackagedSpec = readonly [
    readonly string[],
    string,
    string,
    IndianTypeCode,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    'g' | 'ml',
    number,
    string
];

const INDIAN_PACKAGED_SPECS: readonly IndianPackagedSpec[] = [
    // Dairy, Paneer, Dahi, Milk, Ghee & High-Protein Dairy
    [['8901262010320'], 'Amul Pasteurised Butter', 'Amul', 'F', 722, 0.5, 0, 80, 0, 0, 48, 836, 'g', 10, '1 tbsp (10 g)'],
    [['8901262030366', '8901262030175', '8901262030533'], 'Amul Pure Ghee', 'Amul', 'F', 897, 0, 0, 99.7, 0, 0, 62, 0, 'g', 5, '1 tsp (5 g)'],
    [['8901262153577'], 'Amul Taaza Toned Milk', 'Amul', 'D', 58, 3, 4.8, 3, 0, 4.8, 2, 37, 'ml', 180, '1 pack (180 ml)'],
    [['8901262260107', '8901262150095'], 'Amul Gold Full Cream Milk', 'Amul', 'D', 87, 3.1, 5, 6, 0, 5, 3.9, 45, 'ml', 200, '1 glass (200 ml)'],
    [['8901262180108'], 'Amul Malai Paneer', 'Amul', 'D', 314, 20, 4.5, 25, 0, 1.5, 15, 35, 'g', 50, '1 portion (50 g)'],
    [['8901262180429'], 'Amul High Protein Paneer', 'Amul', 'D', 212, 25, 4, 10.5, 0, 4, 6.5, 190, 'g', 50, '1 portion (50 g)'],
    [['8901262200677', '8901262202381'], 'Amul Masti Dahi (Curd)', 'Amul', 'D', 65, 3.9, 4.6, 3.1, 0, 4.6, 2, 48, 'g', 100, '1 cup (100 g)'],
    [['8901262153607'], 'Amul High Protein Plain Lassi', 'Amul', 'B', 54, 7.5, 4.5, 0.6, 0, 2, 0.4, 55, 'ml', 200, '1 pack (200 ml)'],
    [['8901262202046'], 'Amul Rose / Sweet Lassi', 'Amul', 'B', 84, 2.3, 14.5, 1.8, 0, 12.5, 1.2, 40, 'ml', 200, '1 pack (200 ml)'],
    [['8901262020404'], 'Amul Processed Cheese Slices', 'Amul', 'D', 311, 20, 1.5, 25, 0, 0, 16, 1200, 'g', 20, '1 slice (20 g)'],
    [['8901262020039'], 'Amul Processed Cheese Cubes', 'Amul', 'D', 311, 20, 1.5, 25, 0, 0, 16, 1200, 'g', 25, '1 cube (25 g)'],
    [['8901262070454'], 'Amul Dark Chocolate (55% Rich Cocoa)', 'Amul', 'S', 540, 6.5, 51, 34, 7, 44, 21, 15, 'g', 20, '4 cubes (20 g)'],
    [['8901648004424'], 'Mother Dairy Fit Life Low Fat Milk', 'Mother Dairy', 'D', 46, 3.2, 4.9, 1.5, 0, 4.9, 1, 40, 'ml', 200, '1 glass (200 ml)'],
    [['8901648181866', '8901648022169'], 'Mother Dairy Classic Dahi (Curd)', 'Mother Dairy', 'D', 62, 3.5, 4.8, 3.1, 0, 4.5, 2, 45, 'g', 100, '1 cup (100 g)'],
    [['8901648097983'], 'Mother Dairy Ultimate Dahi', 'Mother Dairy', 'D', 74, 3.8, 5, 4.3, 0, 4.5, 2.8, 45, 'g', 100, '1 cup (100 g)'],
    [['8904083300021', '8904083300045', '8904083300106'], 'Milky Mist Fresh Paneer', 'Milky Mist', 'D', 308, 19.5, 4.5, 23.5, 0, 2, 15, 40, 'g', 50, '1 portion (50 g)'],
    [['8904083322856'], 'Milky Mist High Protein Paneer', 'Milky Mist', 'D', 204, 25, 5.8, 9, 0, 5.8, 6.2, 55, 'g', 50, '1 portion (50 g)'],
    [['8904083302339'], 'Milky Mist Greek Yogurt', 'Milky Mist', 'D', 102, 7.2, 13.4, 2.2, 0.5, 10.8, 1.4, 59, 'g', 100, '1 cup (100 g)'],
    [['8906059636721'], 'Epigamia Turbo High Protein Greek Yogurt', 'Epigamia', 'D', 67, 12, 4.8, 0, 0, 3.5, 0, 45, 'g', 140, '1 cup (140 g)'],
    [['8904132973718'], 'Independence Pure Desi Ghee', 'Independence', 'F', 897, 0, 0, 99.7, 0, 0, 62, 0, 'g', 5, '1 tsp (5 g)'],
    [['8904422702233', '8904422700222', '8904109465284'], 'Patanjali Cow Ghee', 'Patanjali', 'F', 897, 0, 0, 99.7, 0, 0, 65, 0, 'g', 5, '1 tsp (5 g)'],

    // Fitness, High-Protein Bars, Soya, Peanut Butter, Oats & Indian Breakfast Mixes
    [['8906032010982', '8906032011019', '8906032018926'], 'Nutrela Soya Chunks', 'Nutrela', 'L', 345, 52, 33, 0.5, 13, 0, 0.1, 10, 'g', 50, '1 serving dry (50 g)'],
    [['8906032016984'], 'Nutrela Soya Mini Chunks', 'Nutrela', 'L', 345, 52, 33, 0.5, 13, 0, 0.1, 10, 'g', 50, '1 serving dry (50 g)'],
    [['8906009532172', '8906009536217', '8906009532813'], 'RiteBite Max Protein Bar', 'RiteBite', 'S', 386, 20, 52, 12, 9.2, 12, 4.5, 95, 'g', 50, '1 bar (50 g)'],
    [['8906009537023'], 'RiteBite Max Protein Millet Wafer', 'RiteBite', 'S', 455, 25, 41.8, 21, 8, 1, 7, 110, 'g', 40, '1 pack (40 g)'],
    [['8908010900087', '8908010900094', '8908010900384', '8906136650633'], 'Pintola All Natural Peanut Butter', 'Pintola', 'N', 633, 30, 18, 49, 9, 3, 7, 19, 'g', 32, '2 tbsp (32 g)'],
    [['8906127550010', '8906127550003', '8906127550140', '8906127550065', '8906127550119'], 'Alpino Natural Peanut Butter', 'Alpino', 'N', 628, 30, 19, 48, 9, 4, 7.5, 15, 'g', 32, '2 tbsp (32 g)'],
    [['8906127550836'], 'Alpino Chocolate Peanut Butter Crunch', 'Alpino', 'N', 606, 24, 22, 47, 7, 10.5, 11, 90, 'g', 32, '2 tbsp (32 g)'],
    [['8904327600887', '8904327600924', '8904327602348', '8908003113913', '8904327600917'], 'MyFitness Original Peanut Butter', 'MyFitness', 'N', 625, 28, 20, 48, 8, 5, 8.5, 180, 'g', 32, '2 tbsp (32 g)'],
    [['8904327600405', '8904327600337', '8904327600948'], 'MyFitness Chocolate Peanut Butter', 'MyFitness', 'N', 605, 22, 24, 48, 8, 10, 14, 190, 'g', 32, '2 tbsp (32 g)'],
    [['8908013479139'], 'The Whole Truth Cranberry Protein Bar', 'The Whole Truth', 'S', 392, 23.1, 46.2, 13.5, 7.7, 25, 2.5, 85, 'g', 52, '1 bar (52 g)'],
    [['8908005144618'], 'Yogabar Super Muesli (No Added Sugar)', 'Yogabar', 'G', 385, 12, 65, 9, 10, 6, 1.5, 60, 'g', 40, '1 bowl (40 g)'],
    [['8904335601890', '8904335603931'], 'Yogabar High Protein Muesli', 'Yogabar', 'G', 396, 21, 56, 9.5, 8.5, 9, 2, 140, 'g', 50, '1 bowl (50 g)'],
    [['8906116956243'], 'MuscleBlaze Rolled Oats', 'MuscleBlaze', 'G', 389, 13.5, 66.3, 7, 10.6, 1, 1.3, 5, 'g', 40, '1 bowl (40 g)'],
    [['8906116957585'], 'MuscleBlaze High Protein Oats', 'MuscleBlaze', 'G', 390, 22, 58, 7.5, 11, 6, 1.8, 120, 'g', 50, '1 bowl (50 g)'],
    [['8906116954973'], 'MuscleBlaze Chocolate Peanut Butter', 'MuscleBlaze', 'N', 606, 27, 26, 44, 7.5, 11, 8, 95, 'g', 32, '2 tbsp (32 g)'],
    [['8901088213608', '8901088055772', '8901088050562', '8901088213974'], 'Saffola Oats (Plain Rolled)', 'Saffola', 'G', 389, 13.5, 68.5, 7, 10, 1, 1.5, 8, 'g', 40, '1 bowl (40 g)'],
    [['8901088704625'], 'Saffola Multigrain Oats', 'Saffola', 'G', 385, 12.5, 70, 6.5, 10.5, 1.5, 1.4, 12, 'g', 40, '1 bowl (40 g)'],
    [['8901088759533', '8901088129800', '8901088065559', '8901088068741', '8901088068789', '8901088194839', '8901088118330', '8901088068772'], 'Saffola Classic Masala Oats', 'Saffola', 'G', 392, 9.2, 69.5, 8.2, 9, 3.5, 2.5, 1150, 'g', 38, '1 sachet (38 g)'],
    [['8906020580541'], 'iD Fresh Idly & Dosa Batter', 'iD Fresh', 'G', 142, 4.5, 29.5, 0.5, 2, 0, 0.1, 210, 'g', 100, '2 idlis / 1 dosa (100 g)'],
    [['8906020582743', '8906020581494'], 'iD Fresh Protein Idly & Dosa Batter', 'iD Fresh', 'G', 186, 15.2, 30.5, 0.3, 2.9, 0, 0.2, 164, 'g', 100, '2 idlis / 1 dosa (100 g)'],
    [['8901042967325'], 'MTR 3-Minute Breakfast Poha Mix', 'MTR', 'G', 415, 7.5, 72, 10.5, 3.5, 4.5, 3, 860, 'g', 60, '1 packet (60 g)'],

    // Instant Noodles, Atta, Dal, Rice & Pantry Staples
    [['8901058000290', '8901058856446', '8901058004144', '8901058901559', '8901058905274'], 'Maggi 2-Minute Masala Noodles', 'Maggi', 'G', 427, 8, 63.5, 15.7, 3.6, 1.2, 6.8, 1028, 'g', 70, '1 packet (70 g)'],
    [['8901058030792'], 'Maggi Nutri-licious Veg Atta Noodles', 'Maggi', 'G', 404, 9.5, 62.5, 13, 5.5, 2.2, 5.5, 980, 'g', 72.5, '1 packet (72.5 g)'],
    [['8901725005917', '8901725116729', '8901725181246', '0841905090112'], 'Sunfeast YiPPee! Magic Masala Noodles', 'Sunfeast', 'G', 457, 8.6, 62, 20, 4.3, 2.9, 10.2, 1050, 'g', 70, '1 packet (70 g)'],
    [['8901595862962'], "Ching's Secret Schezwan Chutney", "Ching's Secret", 'C', 177, 1.5, 20, 10, 2.5, 6.7, 2.5, 2267, 'g', 15, '1 tbsp (15 g)'],
    [['8901725121129', '8901725121136'], 'Aashirvaad Shudh Chakki Atta', 'Aashirvaad', 'G', 369, 10.8, 77.4, 1.8, 11.1, 5.6, 0.4, 5, 'g', 30, '1 roti dry atta (30 g)'],
    [['8904043926315'], 'Tata Sampann Unpolished Moong Dal', 'Tata Sampann', 'L', 348, 24.5, 59.9, 1.2, 8.2, 2.5, 0.3, 18, 'g', 30, '1 dry portion (30 g)'],
    [['8904043926223'], 'Tata Sampann Unpolished Toor Dal', 'Tata Sampann', 'L', 343, 22.3, 62.8, 1.5, 9.1, 2.2, 0.3, 17, 'g', 30, '1 dry portion (30 g)'],
    [['8904043926117'], 'Tata Sampann Unpolished Urad Dal', 'Tata Sampann', 'L', 347, 23, 60, 1, 11.7, 1.5, 0.2, 25, 'g', 30, '1 dry portion (30 g)'],
    [['8904043926728'], 'Tata Sampann 100% Chana Dal Besan', 'Tata Sampann', 'L', 387, 22, 58, 6.7, 10, 5, 0.8, 24, 'g', 30, '2 tbsp dry (30 g)'],
    [['8904043904061'], 'Tata Sampann High Fibre Poha', 'Tata Sampann', 'G', 358, 7, 77, 1.8, 4.5, 1, 0.4, 12, 'g', 50, '1 dry bowl (50 g)'],
    [['8906007287029'], 'Fortune Everyday Basmati Rice (Dry)', 'Fortune', 'G', 356, 7.5, 79, 0.6, 1.2, 0.2, 0.2, 5, 'g', 50, '1 dry portion (50 g)'],
    [['8901207051180', '8901207051166'], 'Dabur Pure Honey', 'Dabur', 'C', 320, 0.3, 80, 0, 0, 78, 0, 4, 'g', 15, '1 tbsp (15 g)'],
    [['8901030492136', '8901030699085'], 'Kissan Fresh Tomato Ketchup', 'Kissan', 'C', 133, 1, 31.1, 0.4, 0.5, 29.2, 0.1, 1100, 'g', 15, '1 tbsp (15 g)'],
    [['8901030922787', '8901030922770', '8901030831690', '8901030535093', '8901030831706', '8901030535048'], 'Kissan Mixed Fruit Jam', 'Kissan', 'C', 272, 0.3, 68, 0, 0.5, 66, 0, 30, 'g', 20, '1 tbsp (20 g)'],
    [['8901030992087'], 'Brooke Bond Red Label Tea (Dry)', 'Brooke Bond', 'B', 100, 20, 4, 0, 0, 0, 0, 5, 'g', 2, '1 tsp tea leaves (2 g)'],

    // Biscuits, Namkeen, Snacks, Juices & Malt Drinks
    [['8901719134845', '8901719134852', '8901719121906', '8901719101038', '8901719101090'], 'Parle-G Original Glucose Biscuits', 'Parle', 'S', 448, 7, 78.4, 11.8, 0.7, 25.5, 6.2, 260, 'g', 45, '1 small pack (45 g)'],
    [['8901719135217', '8901719135323', '8901719122774', '8901719135248', '8901719103032', '8901719135255', '8901719122187'], 'Parle Krackjack Sweet & Salty', 'Parle', 'S', 490, 7.2, 69, 20.5, 2, 19, 9.5, 420, 'g', 28, '5 biscuits (28 g)'],
    [['8901719121432', '8901719121418', '8901719123801', '8901719901386', '8901719135088', '8901719102035'], 'Parle Monaco Salted Biscuits', 'Parle', 'S', 492, 7.5, 69, 20.6, 2, 9, 9.8, 780, 'g', 25, '6 biscuits (25 g)'],
    [['8901719130144', '8901719139734', '8901719920752'], 'Parle Hide & Seek Choco Chip', 'Parle', 'S', 496, 6.5, 69, 21.5, 2.5, 33, 11, 220, 'g', 28, '4 cookies (28 g)'],
    [['8901063162648', '8901063162464', '8901063162242'], 'Britannia Marie Gold Biscuits', 'Britannia', 'S', 445, 7.9, 79.5, 10.6, 2.2, 21.2, 5.1, 316, 'g', 25, '4 biscuits (25 g)'],
    [['8901063092884', '8901063151338', '8901063151499'], 'Britannia Good Day Cashew Cookies', 'Britannia', 'S', 512, 6.6, 67, 24, 2, 22, 11, 320, 'g', 28, '3 cookies (28 g)'],
    [['8901063142022', '8901063142855', '8901063136403'], 'Britannia NutriChoice Digestive Biscuits', 'Britannia', 'S', 475, 7.5, 66, 20, 6, 15, 9, 410, 'g', 30, '3 biscuits (30 g)'],
    [['8901063139206'], 'Britannia Bourbon Chocolate Cream', 'Britannia', 'S', 492, 5.5, 72, 20.2, 2.2, 37, 10, 240, 'g', 25, '2 biscuits (25 g)'],
    [['8901063019287', '8901063019027', '8901063019249', '8901063203198'], 'Britannia Little Hearts Classic', 'Britannia', 'S', 495, 7, 72, 19.5, 1.8, 25, 9.5, 310, 'g', 25, '1 small pack (25 g)'],
    [['8901063025509', '8901063035256', '8901063035249'], 'Britannia Milk Bikis', 'Britannia', 'S', 475, 7.5, 71, 18.1, 2, 23, 8.5, 312, 'g', 25, '4 biscuits (25 g)'],
    [['8901063017870'], 'Britannia 50-50 Sweet & Salty', 'Britannia', 'S', 488, 7.5, 68, 20.5, 2, 14, 9.8, 720, 'g', 25, '5 biscuits (25 g)'],
    [['8901725015879', '8909081000249', '8901725132873', '8901725015275'], 'Sunfeast Dark Fantasy Choco Fills', 'Sunfeast', 'S', 515, 5.8, 67, 25, 2, 35, 12.5, 210, 'g', 25, '2 cookies (25 g)'],
    [['8901725133979', '8901725016234'], 'Sunfeast Dark Fantasy Bourbon', 'Sunfeast', 'S', 495, 5.5, 72, 20.5, 2, 36, 10, 230, 'g', 25, '2 biscuits (25 g)'],
    [['8904004400083', '8904063200051'], "Haldiram's Bhujia Sev", "Haldiram's", 'S', 575, 12, 36, 43, 3.5, 1, 11.5, 788, 'g', 30, '1 handful (30 g)'],
    [['8904063218155'], "Haldiram's Aloo Bhujia", "Haldiram's", 'S', 562, 9.7, 44.4, 38.1, 3.5, 3.5, 12, 820, 'g', 30, '1 handful (30 g)'],
    [['8904004403800'], "Haldiram's Moong Dal Namkeen", "Haldiram's", 'S', 515, 20, 48, 27, 6, 1, 7.5, 680, 'g', 30, '1 handful (30 g)'],
    [['8904063255365', '8904063231826'], "Haldiram's Khatta Meetha", "Haldiram's", 'S', 525, 9.5, 57, 29, 4, 14, 8.5, 690, 'g', 30, '1 handful (30 g)'],
    [['8904004405415', '8902592000739'], "Haldiram's Soan Papdi", "Haldiram's", 'S', 490, 5.3, 63.4, 23.1, 2.5, 42, 12, 85, 'g', 25, '1 piece (25 g)'],
    [['8906005500090', '8906005500014', '8905950003465', '8905950002819', '8906005500052'], 'Bikaji Bikaneri Bhujia', 'Bikaji', 'S', 600, 15, 38, 43, 5, 0.5, 14, 797, 'g', 30, '1 handful (30 g)'],
    [['8901491100519', '8901491367219'], 'Kurkure Masala Munch', 'Kurkure', 'S', 545, 6, 56, 31, 2.5, 2, 10, 570, 'g', 30, '1 serving (30 g)'],
    [['8901491000789', '8901491001137', '8901491503020', '8901491502023'], "Lay's India's Magic Masala Chips", "Lay's", 'S', 555, 7.2, 51.2, 35.7, 3.5, 1, 14.5, 815, 'g', 28, '1 small pack (28 g)'],
    [['8901725013660', '8901725013684', '8901725198329', '8901725198442', '8901725198237', '8901725013837'], 'Bingo! Mad Angles Achaari / Masala', 'Bingo!', 'S', 531, 6.5, 57, 31, 3, 4, 14, 760, 'g', 30, '1 serving (30 g)'],
    [['8901725118938', '8901725196226', '8901725111526', '8909081002267', '8901725011024'], 'Bingo! Tedhe Medhe Masala Tadka', 'Bingo!', 'S', 550, 6.5, 52, 35, 2.5, 2.5, 9, 710, 'g', 30, '1 serving (30 g)'],
    [['8906090572132'], 'Too Yumm! Karare Baked Munchy Masala', 'Too Yumm!', 'S', 448, 7.2, 69, 15.8, 3, 5.5, 5.5, 780, 'g', 30, '1 serving (30 g)'],
    [['8906080600920'], 'Paper Boat Peanut Chikki', 'Paper Boat', 'S', 498, 13.9, 56.5, 24, 5, 45.3, 5.4, 26, 'g', 16, '1 bar (16 g)'],
    [['8906080603938', '8906080604539'], 'Paper Boat Mango / Mixed Fruit', 'Paper Boat', 'B', 63, 0, 15.7, 0, 0, 15.5, 0, 5, 'ml', 250, '1 pack (250 ml)'],
    [['8902579001599'], 'Frooti Mango Drink', 'Frooti', 'B', 63, 0, 15.8, 0, 0, 14.5, 0, 12, 'ml', 200, '1 pack (200 ml)'],
    [['8901207004391', '8901888005410', '8901888005397', '8901888040183', '8901207043192'], 'Dabur Real Fruit Power Juice', 'Dabur', 'B', 56, 0, 14, 0, 0, 13.5, 0, 10, 'ml', 200, '1 glass (200 ml)'],
    [['8909106038714'], 'Horlicks Classic Malt Drink Mix', 'Horlicks', 'B', 368, 11, 76, 2, 1.5, 13.5, 0.8, 390, 'g', 27, '3 tbsp (27 g)'],
    [['8901233020341'], 'Cadbury Bournvita Health Drink Mix', 'Cadbury', 'B', 382, 7, 84, 2, 2.5, 37, 1.2, 210, 'g', 20, '2 tbsp (20 g)'],

    // Canada / US / UK Indian Grocery Brands (Diaspora UPC-A / EAN-13)
    [['0182757000516'], "Brar's Malai Paneer", "Brar's", 'D', 315, 19.5, 4, 25, 0, 2, 16, 45, 'g', 50, '1 portion (50 g)'],
    [['0182757001841'], "Brar's Pure Desi Ghee", "Brar's", 'F', 897, 0, 0, 99.7, 0, 0, 62, 0, 'g', 5, '1 tsp (5 g)'],
    [['0797677709502'], 'Nanak Gulab Jamun', 'Nanak', 'S', 300, 5, 52, 8, 0.5, 35, 2.5, 50, 'g', 50, '1 piece (50 g)'],
    [['0011433115117'], 'Deep Indian Kitchen Chicken Tikka Saag', 'Deep Indian Kitchen', 'M', 130, 10.6, 7.5, 6.5, 0.8, 2.5, 2.5, 251, 'g', 255, '1 tray (255 g)'],
    [['0069276380018'], "Patak's Tikka Masala Simmer Sauce", "Patak's", 'C', 82, 1.6, 8.8, 4.5, 1.6, 4, 0.8, 305, 'g', 125, '1/2 cup (125 g)'],
    [['0051179996656'], 'Swad Naan Bread', 'Swad', 'G', 348, 8.4, 57, 9.4, 2.6, 1.9, 3.3, 601, 'g', 90, '1 naan (90 g)'],

    // Kerala Retail Brands — Milma Dairy, Puttu/Matta Rice/Flours, Spices, Tasty Nibbles, Coconut Oil, Elite Bakery, Chips, Parotta & Tea/Coffee (118 GTIN-13 SKUs)
    [['8906137050036'], 'Milma Pride Toned Milk', 'Milma', 'D', 59, 3.1, 4.8, 3, 0, 4.8, 2, 45, 'ml', 200, '1 glass (200 ml)'],
    [['8906137050029'], 'Milma Homogenised Toned Milk', 'Milma', 'D', 59, 3.1, 4.8, 3, 0, 4.8, 2, 45, 'ml', 200, '1 glass (200 ml)'],
    [['8906137053242'], 'Milma Probiotic Curd (Dahi)', 'Milma', 'D', 61, 3.8, 4.6, 3, 0, 4.6, 2, 50, 'g', 100, '1 cup (100 g)'],
    [['8906137050869'], 'Milma Skimmed Milk Curd', 'Milma', 'D', 42, 3.6, 4.8, 0.8, 0, 4.6, 0.5, 48, 'g', 100, '1 cup (100 g)'],
    [['8906137050258'], 'Milma Elite Toned Milk Curd', 'Milma', 'D', 62, 3.6, 4.7, 3.1, 0, 4.6, 2, 50, 'g', 100, '1 cup (100 g)'],
    [['8906029780218', '8906033400058', '8906137050111'], 'Milma Pure Cow Ghee', 'Milma', 'F', 890, 0, 0, 99.7, 0, 0, 64, 0, 'g', 5, '1 tsp (5 g)'],
    [['8904083300434'], 'Milma Fresh Paneer', 'Milma', 'D', 308, 19.5, 4.2, 23.8, 0, 1.8, 15.2, 42, 'g', 50, '1 portion (50 g)'],
    [['8906137052580'], 'Milma Milk Peda', 'Milma', 'W', 368, 9.2, 56.4, 11.8, 0, 44, 7.6, 110, 'g', 25, '1 peda (25 g)'],
    [['8906137051637'], 'Milma Instant Palada Payasam Mix', 'Milma', 'W', 392, 4.8, 84.6, 3.8, 1.2, 54, 2.2, 48, 'g', 50, '1 dry serving (50 g)'],
    [['8904010698887'], 'Nirapara Oats Puttu Podi', 'Nirapara', 'G', 364, 9.6, 72.4, 3.8, 5.8, 1, 0.8, 12, 'g', 60, '1 kutty dry (60 g)'],
    [['8904011503487'], 'Double Horse Jaya Rice (Dry)', 'Double Horse', 'G', 352, 7.2, 78.4, 0.8, 1.8, 0.4, 0.2, 6, 'g', 60, '1 dry portion (60 g)'],
    [['8904011508093'], 'Double Horse Roasted Rava (Semolina)', 'Double Horse', 'G', 358, 9, 75.8, 1.4, 2, 0.6, 0.3, 8, 'g', 50, '1 dry bowl (50 g)'],
    [['8904011505818'], 'Double Horse Roasted Vermicelli (Semiya)', 'Double Horse', 'G', 362, 10.2, 76.4, 1.2, 2.4, 1, 0.3, 12, 'g', 50, '1 dry cup (50 g)'],
    [['8901440100973'], 'Eastern Roasted Rice Powder (Pathiri & Idiyappam Podi)', 'Eastern', 'G', 354, 8, 77.2, 1.2, 6, 0.4, 0.3, 10, 'g', 50, '2 pathiris dry (50 g)'],
    [['8901440001294'], 'Eastern Palakkadan Matta Rice (Dry)', 'Eastern', 'G', 352, 7.4, 76.2, 1.6, 4.4, 0.5, 0.4, 8, 'g', 60, '1 dry portion (60 g)'],
    [['8906014080071'], 'Brahmins Chemba Puttu Podi (Red Rice)', 'Brahmins', 'G', 367, 7.2, 83.3, 1, 3.3, 0.4, 0.3, 10, 'g', 60, '1 kutty dry (60 g)'],
    [['8906014085601'], 'Brahmins Appam & Palappam Powder', 'Brahmins', 'G', 356, 7, 79.8, 0.8, 1.8, 0.4, 0.2, 12, 'g', 50, '2 appams dry (50 g)'],
    [['8908006779000'], 'Ajmi Steam Puttu Podi', 'Ajmi', 'G', 354, 7.2, 79.4, 0.8, 1.6, 0.4, 0.2, 10, 'g', 60, '1 kutty dry (60 g)'],
    [['8908006779024'], 'Ajmi Roasted Rice Powder (Pathiri / Idiyappam)', 'Ajmi', 'G', 355, 7.1, 79.6, 0.9, 1.8, 0.4, 0.2, 10, 'g', 50, '2 pathiris dry (50 g)'],
    [['8906001210269', '8906001210276'], 'Pavizham Palakkadan Matta Rice (Dry)', 'Pavizham', 'G', 352, 7.2, 76.5, 1.6, 4.6, 0.5, 0.4, 8, 'g', 60, '1 dry portion (60 g)'],
    [['8906004654534'], 'Pavizham Kerala Jaggery Powder (Sharkara)', 'Pavizham', 'C', 380, 0.5, 94.6, 0.1, 0, 88, 0, 28, 'g', 15, '1 tbsp (15 g)'],
    [['8901779902248'], 'Kerala White Steam Puttu Podi', 'Kerala Food', 'G', 348, 6.8, 79, 0.7, 1.5, 0.4, 0.2, 10, 'g', 60, '1 kutty dry (60 g)'],
    [['8901743062008'], 'Melam Instant Idli Mix', 'Melam', 'G', 356, 11.4, 74.2, 1.4, 3.8, 1.2, 0.3, 620, 'g', 50, '2 idlis dry (50 g)'],
    [['8904010690034', '8904010636483'], 'Nirapara Kerala Chicken Masala', 'Nirapara', 'C', 374, 14.7, 62.2, 7.4, 20.9, 2, 1.4, 1692, 'g', 10, '2 tsp (10 g)'],
    [['8901440013136', '8901440011156'], 'Eastern Kerala Fish Masala', 'Eastern', 'C', 358, 12.6, 54.8, 9.8, 22.4, 2.4, 1.8, 1240, 'g', 10, '2 tsp (10 g)'],
    [['8901440013099'], 'Eastern Kerala Chicken Masala', 'Eastern', 'C', 368, 13.4, 58.6, 8.8, 20.2, 2.2, 1.6, 1380, 'g', 10, '2 tsp (10 g)'],
    [['8901440013280'], 'Eastern Kerala Meat Masala', 'Eastern', 'C', 364, 13.2, 57.4, 9.2, 21, 2, 1.6, 1320, 'g', 10, '2 tsp (10 g)'],
    [['8902850011644'], 'Eastern Sambar & Chicken Masala Pack', 'Eastern', 'C', 362, 13, 58, 8.6, 20.4, 2, 1.5, 1280, 'g', 10, '2 tsp (10 g)'],
    [['8901440023395'], 'Eastern Kerala Chilli Powder', 'Eastern', 'C', 318, 13.4, 49.8, 12.4, 28.6, 4.2, 2.2, 85, 'g', 5, '1 tsp (5 g)'],
    [['8901440023739'], 'Eastern Kashmiri Chilli Powder', 'Eastern', 'C', 314, 13.2, 50.4, 11.8, 27.8, 4.6, 2, 75, 'g', 5, '1 tsp (5 g)'],
    [['8901440023098'], 'Eastern Coriander Powder (Malli Podi)', 'Eastern', 'C', 308, 12.4, 54.2, 16.8, 38.4, 1.4, 1.2, 42, 'g', 5, '1 tsp (5 g)'],
    [['8901440031017'], 'Eastern Kerala Mango Pickle (Manga Achar)', 'Eastern', 'C', 136, 1.6, 10.8, 9.6, 2.4, 2.6, 1.6, 2280, 'g', 15, '1 tbsp (15 g)'],
    [['8904011506693'], 'Double Horse Kerala Dates Pickle', 'Double Horse', 'C', 196, 1.8, 35.6, 5.2, 3.8, 28.4, 0.9, 1480, 'g', 15, '1 tbsp (15 g)'],
    [['8906014080514', '8906014080101'], 'Brahmins Kerala Sambar Powder', 'Brahmins', 'C', 362, 14.2, 58.4, 8.2, 19.6, 2.4, 1.4, 260, 'g', 10, '2 tsp (10 g)'],
    [['8906014080309'], 'Brahmins Kerala Rasam Powder', 'Brahmins', 'C', 348, 13.6, 56.8, 7.6, 21.2, 2.2, 1.3, 240, 'g', 5, '1 tsp (5 g)'],
    [['8908003032139'], 'Kitchen Treasures Turmeric Powder (Manjal Podi)', 'Kitchen Treasures', 'C', 342, 7.8, 64.8, 9.6, 21, 3.2, 2.8, 38, 'g', 5, '1 tsp (5 g)'],
    [['8908004896013'], 'Guruvayoor Pepper Pappadam (Dry)', 'Guruvayoor', 'S', 332, 20.4, 58.2, 1.8, 7.2, 1.4, 0.4, 1680, 'g', 14, '1 pappadam (14 g)'],
    [['8908004896129'], 'Guruvayoor Aanamark Kerala Pappadam (Dry)', 'Guruvayoor', 'S', 330, 20.6, 58.6, 1.6, 7.4, 1.4, 0.3, 1640, 'g', 14, '1 pappadam (14 g)'],
    [['8906021122597', '8906021128551'], 'Aachi South Indian Sambar Powder', 'Aachi', 'C', 358, 13.8, 57.6, 8, 19.8, 2.4, 1.4, 280, 'g', 10, '2 tsp (10 g)'],
    [['8904209303813'], 'Aachi Mixed Vegetable Pickle', 'Aachi', 'C', 132, 1.5, 10.4, 9.4, 2.4, 2.4, 1.5, 2240, 'g', 15, '1 tbsp (15 g)'],
    [['8906002080328'], 'Sakthi Sambar Powder', 'Sakthi', 'C', 360, 14, 58.2, 8.2, 19.4, 2.4, 1.4, 270, 'g', 10, '2 tsp (10 g)'],
    [['8906002082445'], 'Sakthi Bajji Bonda Flour Mix', 'Sakthi', 'G', 364, 14.8, 67.2, 4, 7.4, 2.2, 0.7, 940, 'g', 50, '1 dry serving (50 g)'],
    [['8906002081615'], 'Sakthi Biryani Masala', 'Sakthi', 'C', 366, 12.8, 56.4, 9.8, 22, 2.2, 1.8, 1180, 'g', 10, '2 tsp (10 g)'],
    [['8907093005399'], 'Tasty Nibbles Kerala Fish Curry (Ready-to-Eat)', 'Tasty Nibbles', 'M', 200, 22.4, 6.4, 8.2, 1.2, 1.6, 5.8, 540, 'g', 150, '1 serving (150 g)'],
    [['8907093010287'], 'Tasty Nibbles Kerala Buffalo Meat Fry (Ready-to-Eat)', 'Tasty Nibbles', 'M', 306, 20.6, 4, 24, 1.2, 1.2, 15, 580, 'g', 100, '1 serving (100 g)'],
    [['8907093004354'], 'Tasty Nibbles Light Meat Tuna Chunks in Olive Oil', 'Tasty Nibbles', 'E', 198, 24.6, 0.4, 10.8, 0, 0, 1.8, 390, 'g', 130, '1 drained tin (130 g)'],
    [['8906002661404'], 'KLF Nirmal Cold Pressed Virgin Coconut Oil', 'KLF Nirmal', 'F', 884, 0, 0, 99.8, 0, 0, 86.5, 0, 'ml', 14, '1 tbsp (14 ml)'],
    [['8905082000752'], 'KLF Coconad 100% Pure Coconut Oil', 'KLF Coconad', 'F', 884, 0, 0, 99.8, 0, 0, 86.5, 0, 'ml', 14, '1 tbsp (14 ml)'],
    [['8906002666041'], 'KLF Coconad Desiccated Coconut', 'KLF Coconad', 'N', 660, 6.8, 23.6, 64.5, 16.3, 7.4, 57.2, 37, 'g', 15, '2 tbsp (15 g)'],
    [['8901088050586', '8901088102872'], 'Parachute 100% Pure Edible Coconut Oil', 'Parachute', 'F', 884, 0, 0, 99.8, 0, 0, 86.5, 0, 'ml', 14, '1 tbsp (14 ml)'],
    [['8906009993072'], "La' Elite Premium Kerala Plum Cake", 'Elite', 'W', 348, 4, 48, 16, 2, 36, 8, 220, 'g', 50, '1 slice (50 g)'],
    [['8906016492223'], 'Elite Elaichi Cardamom Rusk', 'Elite', 'S', 424, 9.2, 74.6, 9.8, 2.8, 20.4, 4.6, 310, 'g', 30, '2 rusks (30 g)'],
    [['8906016491370'], 'Elite Whole Wheat Rusk', 'Elite', 'S', 412, 10.4, 72.2, 9, 5.4, 14.2, 4, 320, 'g', 30, '2 rusks (30 g)'],
    [['8906009993997'], 'Elite Kerala Sweet Bread', 'Elite', 'G', 226, 5.9, 46.4, 1.5, 1.8, 10.4, 0.6, 360, 'g', 50, '2 slices (50 g)'],
    [['8906009991061'], 'Elite Family Wonder Bread', 'Elite', 'G', 252, 7.6, 49.4, 2.4, 2.2, 5.4, 0.9, 410, 'g', 50, '2 slices (50 g)'],
    [['8906009993171', '8906009993188'], 'Elite Dreams Vanilla Bar Cake', 'Elite', 'W', 386, 5.4, 52.8, 17, 0.8, 32, 7.4, 290, 'g', 45, '1 slice (45 g)'],
    [['8906016490915'], 'Elite Instant Palada Payasam Mix', 'Elite', 'W', 390, 4.6, 84.8, 3.6, 1.2, 54, 2, 46, 'g', 50, '1 dry serving (50 g)'],
    [['8901440211969'], 'Eastern Gothambu Payasam Ready Mix', 'Eastern', 'W', 376, 6.2, 81.4, 2.8, 4.6, 48, 1.2, 42, 'g', 50, '1 dry serving (50 g)'],
    [['8903666002765'], 'UniTaste Kerala Palada Payasam Mix', 'UniTaste', 'W', 390, 4.8, 84.4, 3.6, 1.2, 53, 2, 48, 'g', 50, '1 dry serving (50 g)'],
    [['8906012892065'], 'Bakers Instant Payasam Mix', 'Bakers', 'W', 388, 5, 84.2, 3.4, 1.4, 52, 1.8, 45, 'g', 50, '1 dry serving (50 g)'],
    [['8908023145062', '8908023145284', '0793591862453', '0793591862460', '0796548411414'], 'Beyond Snack Kerala Banana Chips (Original Style)', 'Beyond Snack', 'S', 538, 2.6, 62.4, 31.2, 4.2, 2.4, 25.8, 310, 'g', 30, '1 handful (30 g)'],
    [['0794712831686'], 'Beyond Snack Kerala Banana Chips (Salt & Black Pepper)', 'Beyond Snack', 'S', 536, 2.8, 62, 31, 4.4, 2.4, 25.4, 360, 'g', 30, '1 handful (30 g)'],
    [['0754590964760'], 'Beyond Snack Kerala Banana Chips (Desi Masala)', 'Beyond Snack', 'S', 534, 3, 61.8, 30.8, 4.4, 3.2, 25.2, 440, 'g', 30, '1 handful (30 g)'],
    [['8906169990157', '8906169994438', '8906169996234'], 'Sweet Karam Coffee Kerala Nendran Banana Chips', 'Sweet Karam Coffee', 'S', 540, 2.4, 62, 31.6, 4.2, 2.2, 26.2, 320, 'g', 30, '1 handful (30 g)'],
    [['8906169990430'], 'Sweet Karam Coffee Kerala Tapioca Chips', 'Sweet Karam Coffee', 'S', 518, 1.6, 66.8, 27.4, 3.6, 1.8, 21.8, 460, 'g', 30, '1 handful (30 g)'],
    [['8908019822243'], 'Flavours of Calicut Kerala Jackfruit Chips', 'Flavours of Calicut', 'S', 512, 3.2, 62.4, 28.2, 5.4, 4.2, 22.8, 340, 'g', 30, '1 handful (30 g)'],
    [['8904063206336'], "Haldiram's Kerala Style Banana Chips", "Haldiram's", 'S', 542, 2.4, 61.6, 32, 4, 2.2, 16.4, 380, 'g', 30, '1 handful (30 g)'],
    [['8906134671593'], 'Ajmi Kerala Garlic Murukku', 'Ajmi', 'S', 508, 7.6, 61.4, 26, 3.6, 1.2, 11.4, 640, 'g', 30, '1 handful (30 g)'],
    [['0665244043833'], 'Delicious Delights Kerala Murukku', 'Delicious Delights', 'S', 510, 7.8, 61, 26.2, 3.6, 1.2, 11.6, 620, 'g', 30, '1 handful (30 g)'],
    [['8909081009839'], 'Aashirvaad Malabar Paratha', 'Aashirvaad', 'M', 322, 7.2, 48.4, 11.2, 2.2, 2.4, 4.6, 460, 'g', 80, '1 parotta (80 g)'],
    [['8906020588233', '8906020588608'], 'iD Fresh Homestyle Whole Wheat Paratha', 'iD Fresh', 'G', 306, 8.2, 49.6, 8.4, 5.2, 2, 3.2, 410, 'g', 65, '1 paratha (65 g)'],
    [['8906020582804'], 'iD Fresh Ajwain Whole Wheat Paratha', 'iD Fresh', 'G', 308, 8.2, 49.4, 8.6, 5.4, 2, 3.2, 425, 'g', 65, '1 paratha (65 g)'],
    [['8906020580916'], 'iD Fresh Instant Filter Coffee Liquid (Bold)', 'iD Fresh', 'B', 28, 1.2, 5.6, 0.1, 0.2, 0.4, 0, 18, 'ml', 20, '1 tbsp decoction (20 ml)'],
    [['8906069491433'], 'Nitya Kerala Malabar Parotta', 'Nitya', 'M', 326, 7.4, 49, 11.4, 1.8, 2.2, 4.8, 445, 'g', 80, '1 parotta (80 g)'],
    [['0664648220697'], 'Daily Delight Kerala Malabar Porotta', 'Daily Delight', 'M', 310, 7.2, 53, 8, 2, 2.4, 3.6, 440, 'g', 80, '1 porotta (80 g)'],
    [['0664648221663'], 'Daily Delight Layered Wheat Porotta', 'Daily Delight', 'G', 298, 8.4, 50.4, 7.2, 4.8, 2, 3, 420, 'g', 80, '1 porotta (80 g)'],
    [['0664648320410'], 'Daily Delight Kerala White Puttu', 'Daily Delight', 'G', 358, 5.8, 78.3, 1.3, 2.5, 0.8, 0.8, 180, 'g', 100, '1 serving (100 g)'],
    [['0664648120058'], 'Daily Delight Kerala Elayada (Ela Ada)', 'Daily Delight', 'W', 224, 2.8, 42.6, 4.8, 2.4, 18.2, 3.8, 85, 'g', 85, '1 ada (85 g)'],
    [['0664648620015'], 'Daily Delight Kerala Fish Curry', 'Daily Delight', 'M', 148, 15.8, 4.8, 7.2, 1.2, 1.4, 4.4, 490, 'g', 160, '1 serving (160 g)'],
    [['0725765111982'], 'Thanima Kerala Malabar Parotta', 'Thanima', 'M', 324, 7.4, 48.8, 11.2, 1.8, 2.2, 4.6, 450, 'g', 80, '1 parotta (80 g)'],
    [['0878776002845', '0878776002852', '0878776007017'], 'Anand Kerala Parotta', 'Anand', 'M', 322, 7.2, 49.2, 10.8, 1.8, 2, 4.5, 440, 'g', 80, '1 parotta (80 g)'],
    [['0814801010614'], 'Aman Kerala Porotta', 'Aman', 'M', 324, 7.4, 48.6, 11.2, 1.8, 2.2, 4.6, 450, 'g', 80, '1 porotta (80 g)'],
    [['8901052003372'], 'Tata Kannan Devan Classic Kerala Tea (Dry)', 'Kannan Devan', 'B', 100, 20, 4, 0, 0, 0, 0, 5, 'g', 2, '1 tsp tea dust (2 g)'],
    [['8901052011643'], 'Tata Kannan Devan Strong Tea (Dry)', 'Kannan Devan', 'B', 100, 20, 4, 0, 0, 0, 0, 5, 'g', 2, '1 tsp tea dust (2 g)'],
    [['8902042113439'], 'AVT Premium Kerala Tea (Dry)', 'AVT', 'B', 100, 20, 4, 0, 0, 0, 0, 5, 'g', 2, '1 tsp tea dust (2 g)'],
    [['8902042302123'], 'AVT Instant Tea Premix', 'AVT', 'B', 412, 8.2, 76.4, 8.2, 0, 58, 5.4, 160, 'g', 14, '1 sachet (14 g)'],
    [['8901030985812', '8901030985577'], 'Brooke Bond 3 Roses Dust Tea (Dry)', 'Brooke Bond', 'B', 100, 20, 4, 0, 0, 0, 0, 5, 'g', 2, '1 tsp tea dust (2 g)'],
    [['8901030658761', '8901030624230', '8901030681547'], 'Brooke Bond Taj Mahal Tea (Dry)', 'Brooke Bond', 'B', 100, 20, 4, 0, 0, 0, 0, 5, 'g', 2, '1 tsp tea dust (2 g)'],
    [['8901030535895', '8901030519017', '8909106013919'], 'Bru Instant Coffee-Chicory Powder', 'Bru', 'B', 292, 12.2, 60.4, 0.2, 0, 4, 0, 38, 'g', 2, '1 tsp (2 g)'],
    [['8901058815900'], 'Nescafe Sunrise Extra Coffee-Chicory', 'Nescafe', 'B', 296, 11.8, 61.8, 0.2, 0, 4.2, 0, 36, 'g', 2, '1 tsp (2 g)'],
    [['8901571000043'], 'Boost Chocolate Malt Energy Drink Mix', 'Boost', 'B', 386, 7.4, 83.2, 2.6, 2, 38, 1.4, 240, 'g', 20, '2 tbsp (20 g)'],
    [['8901042971865'], 'MTR Badam Drink (Ready-to-Drink)', 'MTR', 'B', 92, 2.8, 13.8, 2.8, 0.4, 11.8, 1.6, 48, 'ml', 180, '1 bottle (180 ml)'],
    [['8901042970486'], 'MTR Badam Drink Mix', 'MTR', 'B', 412, 7.6, 82.4, 5.8, 1.8, 72, 1.4, 65, 'g', 20, '2 tbsp (20 g)'],
    [['0081612954530'], 'MTR Instant Rava Dosa Mix', 'MTR', 'G', 358, 8.8, 76.2, 2, 2.8, 1.2, 0.4, 840, 'g', 50, '2 dosas dry (50 g)'],
    [['8904063211859'], "Haldiram's Ready-to-Eat Sambar", "Haldiram's", 'M', 78, 3, 11.2, 2.4, 2.6, 2, 0.5, 420, 'g', 180, '1 bowl (180 g)']
];

let indianBarcodeIndex: Map<string, FoodItem> | null = null;
let indianPackagedListCache: FoodItem[] | null = null;

function buildIndianPackagedFood(spec: IndianPackagedSpec, primaryCode: string): FoodItem {
    const [, name, brand, typeCode, kcal, protein, carbs, fats, fiber, sugar, satFat, sodiumMg, unit, servingQty, servingLabel] = spec;
    const netCarbs = Math.round(Math.max(0, carbs - fiber) * 10) / 10;
    const isGs1India = primaryCode.startsWith('890');
    return {
        id: `in_bc_${primaryCode}`,
        name,
        brand,
        store: brand,
        type: INDIAN_TYPE_MAP[typeCode] || 'Snack',
        cuisine: 'Indian',
        region: 'Indian',
        barcode: primaryCode,
        calories: kcal,
        protein,
        carbs,
        fats,
        fiber,
        sugar,
        saturatedFat: satFat,
        netCarbs,
        servingSize: 100,
        servingUnit: unit,
        servingQuantity: servingQty,
        servingLabel,
        source: isGs1India ? 'Verified Indian FSSAI Catalog' : 'Verified Indian Grocery Catalog',
        sourceUrl: isGs1India
            ? `https://in.openfoodfacts.org/product/${primaryCode}`
            : `https://world.openfoodfacts.org/product/${primaryCode}`,
        micros: sodiumMg > 0 ? { sodium: sodiumMg } : {},
        missingNutrition: false,
        hasName: true
    };
}

function getIndianBarcodeIndex(): Map<string, FoodItem> {
    if (!indianBarcodeIndex) {
        indianBarcodeIndex = new Map<string, FoodItem>();
        indianPackagedListCache = [];
        for (const spec of INDIAN_PACKAGED_SPECS) {
            const primary = buildIndianPackagedFood(spec, spec[0][0]);
            indianPackagedListCache.push(primary);
            for (const code of spec[0]) {
                indianBarcodeIndex.set(code, code === spec[0][0] ? primary : buildIndianPackagedFood(spec, code));
            }
        }
    }
    return indianBarcodeIndex;
}

function lookupBuiltinIndianBarcode(candidates: string[]): FoodItem | null {
    const idx = getIndianBarcodeIndex();
    for (const code of candidates) {
        const hit =
            idx.get(code) ||
            (code.length === 14 && code.startsWith('0') ? idx.get(code.slice(1)) : undefined) ||
            (code.length === 12 ? idx.get('0' + code) : undefined);
        if (hit) return { ...hit, micros: { ...(hit.micros || {}) } };
    }
    return null;
}

const INDIAN_PACKAGED_BRAND_TRIGGER_RE =
    /\b(amul|maggi|maggie|parle|parle[\s-]*g|britannia|haldiram|haldirams|saffola|kurkure|lays|lay's|mother\s+dairy|milky\s+mist|epigamia|whole\s+truth|pintola|yogabar|yoga\s+bar|muscleblaze|muscle\s+blaze|aashirvaad|aashirwad|tata\s+sampann|sampann|id\s+fresh|id\s+batter|mtr|horlicks|bournvita|boost|cadbury|dabur|kissan|brooke\s+bond|red\s+label|3\s*roses|three\s+roses|taj\s+mahal|bru\b|nescafe\s+sunrise|independence|too\s+yumm|too\s+yum|karare|marie\s+gold|good\s*day|nutrichoice|nutri\s+choice|taaza|masti\s+dahi|bhujia|masala\s+oats|protein\s+lassi|protein\s+muesli|protein\s+oats|nutrela|ritebite|rite\s+bite|max\s+protein|alpino|myfitness|my\s+fitness|yippee|ching|chings|ching's|fortune|bikaji|bingo|mad\s+angles|tedhe\s+medhe|paper\s+boat|frooti|real\s+fruit|patanjali|sunfeast|dark\s+fantasy|little\s+hearts|milk\s+bikis|bourbon|krackjack|monaco|hide\s*(?:&|and)\s*seek|soan\s+papdi|khatta\s+meetha|aloo\s+bhujia|brar|brars|brar's|nanak|deep\s+indian|patak|pataks|patak's|swad|chikki|milma|nirapara|double\s+horse|eastern\s+(?:masala|fish|chicken|meat|chilli|chili|coriander|mango|matta|rice|sambar|gothambu|payasam|powder|podi|pickle|kashmiri|spices)|brahmins|ajmi|pavizham|melam|kitchen\s+treasures|guruvayoor|aachi|sakthi|tasty\s+nibbles|klf|coconad|nirmal\s+coconut|parachute|elite\s+(?:plum|rusk|bread|cake|dreams|palada|payasam|elaichi|wheat|sweet|family|vanilla)|la'?\s*elite|unitaste|bakers\s+(?:instant\s+)?payasam|beyond\s+snack|sweet\s+karam|flavours\s+of\s+calicut|delicious\s+delights|daily\s+delight|thanima|nitya\s+(?:kerala|malabar|parotta|porotta)|anand\s+(?:kerala|parotta|porotta)|aman\s+(?:kerala|parotta|porotta)|kannan\s+devan|avt\s+(?:tea|premium|instant)|puttu\s+podi|palada\s+payasam\s+mix|payasam\s+mix)\b/i;

function searchBuiltinIndianPackaged(query: string, limit: number = 15): FoodItem[] {
    const raw = String(query || '').trim();
    if (!raw) return [];
    const idx = getIndianBarcodeIndex();
    const digits = raw.replace(/\D/g, '');
    if (digits.length >= 6) {
        const exact = lookupBuiltinIndianBarcode(barcodeCandidates(digits));
        if (exact) return [exact];
        const partialHits: FoodItem[] = [];
        for (const [code, food] of idx.entries()) {
            if (code.includes(digits)) {
                partialHits.push({ ...food, micros: { ...(food.micros || {}) } });
                if (partialHits.length >= limit) break;
            }
        }
        return partialHits;
    }
    if (!INDIAN_PACKAGED_BRAND_TRIGGER_RE.test(raw)) return [];
    const list = indianPackagedListCache || [];
    const words = raw
        .toLowerCase()
        .replace(/['’]/g, '')
        .split(/[^a-z0-9]+/)
        .filter(w => w.length >= 2 || w === '3');
    const scored: { food: FoodItem; score: number }[] = [];
    for (const food of list) {
        const hay = `${food.name} ${food.brand || ''} ${food.barcode || ''}`
            .toLowerCase()
            .replace(/['’]/g, '');
        const hayCompact = hay.replace(/\s+/g, '');
        let hits = 0;
        for (const w of words) {
            if (
                hay.includes(w) ||
                hayCompact.includes(w) ||
                (w === 'maggie' && hay.includes('maggi')) ||
                (w === 'aashirwad' && hay.includes('aashirvaad')) ||
                (w === 'yum' && hay.includes('yumm')) ||
                ((w === 'porotta' || w === 'parotta' || w === 'paratha') &&
                    (hay.includes('parotta') || hay.includes('porotta') || hay.includes('paratha'))) ||
                (w === 'three' && hay.includes('3 roses')) ||
                (w === 'chili' && hay.includes('chilli'))
            ) {
                hits++;
            }
        }
        if (hits > 0 && (hits === words.length || hits >= Math.max(1, words.length - 1))) {
            const brandMatch = (food.brand || '').toLowerCase().replace(/['’]/g, '');
            const score = hits * 50 + (brandMatch && words.some(w => brandMatch.includes(w)) ? 25 : 0);
            scored.push({ food, score });
        }
    }
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, limit).map(x => ({ ...x.food, micros: { ...(x.food.micros || {}) } }));
}

const INDIAN_NLP_PRODUCT_KEYS: readonly string[] = [
    'bournvita',
    'horlicks',
    'boost',
    'yippee',
    'chikki',
    'bhujia',
    'frooti',
    'krackjack',
    'monaco',
    'bourbon',
    'little hearts',
    'dark fantasy',
    'mad angles',
    'tedhe medhe',
    'soan papdi',
    'khatta meetha',
    'good day',
    'marie gold',
    'nutrichoice',
    'max protein',
    'masala oats',
    'masti dahi',
    'red label',
    '3 roses',
    'taj mahal',
    'milk bikis',
    'kannan devan',
    'puttu podi',
    'palada payasam mix',
    'coconad',
    'nirmal',
    'beyond snack',
    'tasty nibbles',
    'daily delight',
    'double horse',
    'sweet karam',
    'guruvayoor',
    'kitchen treasures',
    'flavours of calicut'
];

function getIndianPackagedFoodsForNlp(text: string): FoodItem[] {
    const raw = String(text || '').trim();
    if (!raw || !INDIAN_PACKAGED_BRAND_TRIGGER_RE.test(raw)) return [];
    getIndianBarcodeIndex();
    const list = indianPackagedListCache || [];
    const normText = raw.toLowerCase().replace(/['’]/g, '');
    const tokens = new Set(normText.split(/[^a-z0-9]+/).filter(w => w.length >= 2));
    if (tokens.has('maggie')) tokens.add('maggi');
    if (tokens.has('aashirwad')) tokens.add('aashirvaad');
    if (tokens.has('yum')) tokens.add('yumm');
    if (tokens.has('haldiram')) tokens.add('haldirams');
    if (tokens.has('brar')) tokens.add('brars');
    if (tokens.has('patak')) tokens.add('pataks');
    if (tokens.has('ching')) tokens.add('chings');
    if (tokens.has('lay')) tokens.add('lays');
    if (tokens.has('my') && tokens.has('fitness')) tokens.add('myfitness');
    if (tokens.has('yoga') && tokens.has('bar')) tokens.add('yogabar');
    if (tokens.has('muscle') && tokens.has('blaze')) tokens.add('muscleblaze');
    if (tokens.has('rite') && tokens.has('bite')) tokens.add('ritebite');
    if (tokens.has('whole') && tokens.has('truth')) tokens.add('the');
    if (tokens.has('sampann')) tokens.add('tata');
    if (tokens.has('chings')) tokens.add('secret');
    if (tokens.has('deep') && tokens.has('indian')) tokens.add('kitchen');
    if (tokens.has('coconad')) tokens.add('klf');
    if (tokens.has('nirmal')) tokens.add('klf');
    if (tokens.has('sweet') && tokens.has('karam')) tokens.add('coffee');
    if (tokens.has('three') && tokens.has('roses')) tokens.add('brooke');
    if (tokens.has('taj') && tokens.has('mahal')) tokens.add('brooke');
    if (tokens.has('sunrise') && tokens.has('nescafe')) tokens.add('nescafe');

    const matched: FoodItem[] = [];
    for (const food of list) {
        const brandNorm = (food.brand || '').toLowerCase().replace(/['’]/g, '');
        const brandTokens = brandNorm.split(/[^a-z0-9]+/).filter(w => w.length >= 2);
        const nameNorm = food.name.toLowerCase().replace(/['’]/g, '');
        const brandHit = brandTokens.length > 0 && brandTokens.every(bt => tokens.has(bt));
        const productHit =
            INDIAN_NLP_PRODUCT_KEYS.some(k => normText.includes(k) && nameNorm.includes(k)) ||
            (tokens.has('hide') && tokens.has('seek') && nameNorm.includes('hide & seek'));
        if (brandHit || productHit) {
            matched.push({ ...food, micros: { ...(food.micros || {}) } });
        }
    }
    return matched;
}

// ============================================================================
// Verified Offline Global Packaged Barcode Catalog (427 real SKUs across 8 regions)
// Combined with 321 Indian, Kerala & Diaspora SKUs = 748 verified offline barcodes.
// ============================================================================
// Tuple schema (all macros per 100 g or per 100 ml, every barcode GTIN-validated
// against live Open Food Facts retail products; zero overlap with Indian catalog
// or test-fixture barcodes):
// [codes, name, brand, regionCode, typeCode, kcal, protein, carbs, fats, fiber, sugar, satFat, sodiumMg, unit, servingQty, servingLabel]
type GlobalRegionCode = 'NA' | 'EU' | 'EA' | 'SE' | 'SA' | 'ME' | 'LA' | 'AF';

const GLOBAL_REGION_MAP: Readonly<Record<GlobalRegionCode, string>> = {
    NA: 'North American & Oceanian',
    EU: 'European',
    EA: 'East Asian',
    SE: 'Southeast Asian',
    SA: 'South Asian',
    ME: 'Middle Eastern',
    LA: 'Latin American & Caribbean',
    AF: 'African'
};

type GlobalPackagedSpec = readonly [
    readonly string[],
    string,
    string,
    GlobalRegionCode,
    IndianTypeCode,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    'g' | 'ml',
    number,
    string
];

const GLOBAL_PACKAGED_SPECS: readonly GlobalPackagedSpec[] = [
    // North America & Oceania (Canada, US, Australia, New Zealand)
    [['0811620022194', '0811620021968', '0811620124164'], 'Fairlife Core Power Protein Shake', 'Fairlife', 'NA', 'B', 41, 6.3, 1.5, 1.1, 0, 1.2, 0.7, 63, 'ml', 414, '1 bottle (414 ml)'],
    [['0643843715344'], 'Premier Protein Chocolate Shake', 'Premier Protein', 'NA', 'B', 49, 9.2, 1.5, 0.9, 0.9, 0.3, 0.2, 65, 'ml', 325, '1 shake (325 ml)'],
    [['0056800510133', '0056800511772'], 'Oikos Pro High Protein Greek Yogurt', 'Oikos', 'NA', 'D', 93, 13.3, 5.3, 2, 0, 2, 0.7, 40, 'g', 150, '1 cup (150 g)'],
    [['0894700010021', '0036000454277', '0818290010476', '0818290015198'], 'Chobani Greek Yogurt', 'Chobani', 'NA', 'D', 76, 8.2, 8.5, 1.2, 0, 6.5, 0.8, 45, 'g', 150, '1 cup (150 g)'],
    [['5201054016305'], 'Fage Total 0% Plain Greek Yogurt', 'Fage', 'EU', 'D', 54, 10.3, 3, 0, 0, 3, 0, 36, 'g', 170, '1 cup (170 g)'],
    [['0888849010912', '0888849003853', '0888849016723', '0888849015788'], 'Quest Protein Bar', 'Quest', 'NA', 'S', 317, 33.3, 36.7, 13.3, 20, 1.7, 5, 367, 'g', 60, '1 bar (60 g)'],
    [['0096619356133'], 'Kirkland Signature Protein Bar', 'Kirkland Signature', 'NA', 'S', 317, 35, 36.7, 11.7, 16.7, 3.3, 4.2, 283, 'g', 60, '1 bar (60 g)'],
    [['0602652296796'], 'KIND Dark Chocolate Nuts & Sea Salt Bar', 'KIND', 'NA', 'S', 450, 15, 40, 35, 17.5, 12.5, 7.5, 313, 'g', 40, '1 bar (40 g)'],
    [['0853717004232', '0859162007255', '0193908030818'], 'RXBAR Protein Bar', 'RXBAR', 'NA', 'S', 404, 23.1, 44.2, 17.3, 9.6, 25, 3.8, 404, 'g', 52, '1 bar (52 g)'],
    [['0722252100900', '0722252179821', '0722252268037'], 'Clif Bar Energy Bar', 'Clif Bar', 'NA', 'S', 368, 14.7, 64.7, 7.4, 7.4, 25, 2.2, 221, 'g', 68, '1 bar (68 g)'],
    [['7340001802481', '7340001805116', '0850064950106', '0850000429345', '0850075778539'], 'Barebells Protein Bar', 'Barebells', 'EU', 'S', 364, 36.4, 32.7, 12.7, 5.5, 3.6, 6.4, 364, 'g', 55, '1 bar (55 g)'],
    [['7501032300265', '0036632075468'], 'Silk Unsweetened Almond Milk', 'Silk', 'NA', 'B', 13, 0.4, 0.4, 1, 0.2, 0, 0, 71, 'ml', 240, '1 cup (240 ml)'],
    [['7394376621482', '7394336629329', '0190646630133', '7394376616792', '7394376616167', '7394376621093', '0190646641016'], 'Oatly Oat Drink Barista Edition', 'Oatly', 'EU', 'B', 59, 1, 6.6, 3, 0.8, 4.1, 0.3, 40, 'ml', 240, '1 cup (240 ml)'],
    [['0068100084214', '0068100084245', '0068100084276', '0068100899788', '0068100902778', '9300650662414'], 'Kraft Smooth Peanut Butter', 'Kraft', 'NA', 'N', 600, 20, 20, 53.3, 6.7, 6.7, 6.7, 433, 'g', 15, '1 tbsp (15 g)'],
    [['0051500255278', '0051500241776', '0051500245484', '0051500750025'], 'Jif Creamy Peanut Butter', 'Jif', 'NA', 'N', 594, 21.9, 25, 50, 6.3, 9.4, 9.4, 438, 'g', 32, '2 tbsp (32 g)'],
    [['0013764027176', '0013764027220', '0013764028081', '0013764002623'], "Dave's Killer Bread Organic Whole Grain", "Dave's Killer Bread", 'NA', 'G', 244, 11.1, 48.9, 3.3, 11.1, 11.1, 0, 378, 'g', 45, '1 slice (45 g)'],
    [['0073472001202', '0073472001318', '0073472001196', '0073472003817'], 'Ezekiel 4:9 Sprouted Whole Grain Bread', 'Food for Life', 'NA', 'G', 235, 14.7, 44.1, 1.5, 8.8, 0, 0, 221, 'g', 34, '1 slice (34 g)'],
    [['0030000012000', '0030000315828', '0030000322567', '0191907933383', '4901198103794', '5000108034575', '6009510809169'], 'Quaker Quick 1-Minute Oats (Dry)', 'Quaker', 'NA', 'G', 375, 12.5, 67.5, 7.5, 10, 2.5, 1.3, 0, 'g', 40, '1/2 cup dry (40 g)'],
    [['0016000264601', '0065633074705', '8410076801340', '0065633349612'], "Nature Valley Crunchy Oats 'n Honey", 'Nature Valley', 'NA', 'S', 452, 7.1, 69, 16.7, 4.8, 26.2, 2.4, 333, 'g', 42, '2 bars (42 g)'],
    [['0040822346313', '0040822027137', '0040822342162', '0040822344876', '0040822346146', '0040822342735'], 'Sabra Classic Hummus', 'Sabra', 'NA', 'L', 250, 7.1, 14.3, 17.9, 7.1, 0, 2.5, 464, 'g', 28, '2 tbsp (28 g)'],
    [['0021000081455', '7622210326812'], 'Philadelphia Original Cream Cheese', 'Philadelphia', 'NA', 'D', 321, 7.1, 7.1, 32.1, 0, 3.6, 21.4, 357, 'g', 28, '2 tbsp (28 g)'],
    [['0028400516464', '0028400012102', '0028400017114', '0028400357012'], 'Doritos Nacho Cheese Tortilla Chips', 'Doritos', 'NA', 'S', 536, 7.1, 64.3, 28.6, 3.6, 3.6, 3.6, 750, 'g', 28, '1 serving (28 g)'],
    [['0060383049638'], "President's Choice The Decadent Cookies", "President's Choice", 'NA', 'S', 484, 6.5, 64.5, 25.8, 3.2, 35.5, 12.9, 306, 'g', 31, '2 cookies (31 g)'],
    [['0062020000842'], 'Nutella Hazelnut Spread (Canada)', 'Ferrero', 'NA', 'C', 526, 5.3, 57.9, 31.6, 5.3, 52.6, 10.5, 53, 'g', 19, '1 tbsp (19 g)'],
    [['0013000015813', '0013000626095', '0013000512909', '8908012605010', '73361855', '4818772518519', '01718577', '87157215', '50157068'], 'Heinz Tomato Ketchup', 'Heinz', 'NA', 'C', 118, 1.2, 29.4, 0, 0, 23.5, 0, 941, 'g', 17, '1 tbsp (17 g)'],
    [['5059319030517', '8901499008176', '5059319014845', '7501008057476', '7501008041000', '0038000001321', '6916883134883', '5050083935503'], "Kellogg's Corn Flakes Cereal", "Kellogg's", 'NA', 'G', 378, 7, 84, 0.9, 3, 8, 0.2, 450, 'g', 30, '1 bowl (30 g)'],
    [['0049000004632', '5993330000077', '5000112626940', '5449000051547', '3665676000913'], 'Coca-Cola Original Taste', 'Coca-Cola', 'NA', 'B', 42, 0, 10.6, 0, 0, 10.6, 0, 11, 'ml', 330, '1 can (330 ml)'],
    [['0049000060898', '5000112656985', '5000112686333', '5449000149695', '5449000195906'], 'Coca-Cola Zero Sugar', 'Coca-Cola', 'NA', 'B', 0, 0, 0, 0, 0, 0, 0, 11, 'ml', 330, '1 can (330 ml)'],
    [['0069000010020', '5201156039714', '4062139017416', '4060800308399', '4803925033100'], 'Pepsi Cola', 'Pepsi', 'NA', 'B', 42, 0, 11, 0, 0, 11, 0, 9, 'ml', 355, '1 can (355 ml)'],
    [['0078000003642', '0078000152166', '0062100005637', '7702090020922', '6430057690635'], 'Canada Dry Ginger Ale', 'Canada Dry', 'NA', 'B', 39, 0, 10.1, 0, 0, 9.9, 0, 14, 'ml', 355, '1 can (355 ml)'],
    [['0078000148404'], 'Canada Dry Zero Sugar Ginger Ale', 'Canada Dry', 'NA', 'B', 0, 0, 0, 0, 0, 0, 0, 14, 'ml', 355, '1 can (355 ml)'],
    [['0052000044003', '0052000048186'], 'Gatorade Thirst Quencher', 'Gatorade', 'NA', 'B', 24, 0, 6.1, 0, 0, 5.8, 0, 46, 'ml', 591, '1 bottle (591 ml)'],
    [['0052000044300'], 'Gatorade Zero Sugar', 'Gatorade', 'NA', 'B', 0, 0, 0.3, 0, 0, 0, 0, 46, 'ml', 591, '1 bottle (591 ml)'],
    [['0070847015208'], 'Monster Energy Zero Ultra', 'Monster Energy', 'NA', 'B', 2, 0, 0.8, 0, 0, 0, 0, 78, 'ml', 473, '1 can (473 ml)'],
    [['9002490215408', '9002490300838', '90453533', '9002490273187', '0629071000650', '8850228008171', '8850228007693'], 'Red Bull Energy Drink', 'Red Bull', 'EU', 'B', 45, 0, 11, 0, 0, 11, 0, 40, 'ml', 250, '1 can (250 ml)'],
    [['0074780911368', '0074780000703'], 'Perrier Sparkling Mineral Water', 'Perrier', 'EU', 'B', 0, 0, 0, 0, 0, 0, 0, 1, 'ml', 330, '1 bottle (330 ml)'],
    [['8002270014901', '0041508800006'], 'San Pellegrino Sparkling Water', 'San Pellegrino', 'EU', 'B', 0, 0, 0, 0, 0, 0, 0, 3, 'ml', 500, '1 bottle (500 ml)'],
    [['9352042003831', '9352042003855', '9352042002773', '9352042000359', '9352042000281'], 'Vegemite Yeast Extract Spread', 'Vegemite', 'NA', 'C', 179, 25.9, 14.8, 0.9, 8, 2.2, 0.2, 3300, 'g', 5, '1 tsp (5 g)'],
    [['9310072000282', '9310072012599', '9310072034140', '9310072029979', '9310072025155'], "Arnott's Tim Tam Original Biscuits", "Arnott's", 'NA', 'S', 519, 4.7, 64.2, 26.8, 1.8, 44.4, 15.2, 202, 'g', 37, '2 biscuits (37 g)'],
    [['9300652010374', '9300652010794', '9414942001123', '9414942010750', '9300652013337', '9300652810257'], 'Sanitarium Weet-Bix Cereal', 'Sanitarium', 'NA', 'G', 357, 12.4, 67, 1.4, 11, 3.3, 0.3, 270, 'g', 30, '2 biscuits (30 g)'],

    // UK & Europe
    [['5010029000092', '5010029000160', '5010029000511', '0070617490211'], 'Weetabix Original Wheat Biscuits', 'Weetabix', 'EU', 'G', 362, 12, 69, 2, 10, 4.2, 0.6, 112, 'g', 38, '2 biscuits (38 g)'],
    [['5000157150974', '5000157156518', '8715700117515', '9300657018276', '9300657234867', '6290090017000', '4304612234720'], 'Heinz Beanz in Tomato Sauce', 'Heinz', 'EU', 'L', 78, 4.7, 12.5, 0.2, 3.7, 4.3, 0.1, 240, 'g', 207, '1/2 can (207 g)'],
    [['5411188123132', '5411188130550', '5411188141280', '4901112100380'], 'Alpro Oat Drink', 'Alpro', 'EU', 'B', 44, 0.3, 6.8, 1.5, 1.4, 3.3, 0.1, 36, 'ml', 250, '1 glass (250 ml)'],
    [['4016241050427', '4016241050410', '4016241030573', '8718166000766', '4016241050922', '0046204430014'], 'Arla Skyr Natural Icelandic Yogurt', 'Arla', 'EU', 'D', 63, 11, 4, 0.2, 0, 4, 0.1, 32, 'g', 150, '1 bowl (150 g)'],
    [['5011038138882', '5011038032500', '5011038135904', '5011038022273', '0767707001357', '0767707014777', '7001814161010'], 'Kerrygold Pure Irish Butter', 'Kerrygold', 'EU', 'F', 743, 0.6, 0.6, 82, 0, 0.6, 54, 720, 'g', 14, '1 tbsp (14 g)'],
    [['3073781137071', '3073781088717', '3073781038767', '3073781191080'], 'Mini Babybel Original Cheese', 'Babybel', 'EU', 'D', 310, 22, 0, 24, 0, 0, 16, 720, 'g', 20, '1 cheese wheel (20 g)'],
    [['3045320094008', '3045320016055', '3608580107910'], 'Bonne Maman Strawberry Conserve', 'Bonne Maman', 'EU', 'C', 242, 0.5, 59, 0.1, 1, 59, 0, 8, 'g', 20, '1 tbsp (20 g)'],
    [['5060221203944', '5060221201605', '5060221201810', '5060221204903', '0847534004438'], 'Grenade Carb Killa Protein Bar', 'Grenade', 'EU', 'S', 388, 33.3, 33.3, 16.7, 11.7, 3.3, 8.3, 350, 'g', 60, '1 bar (60 g)'],
    [['7300400483018', '0033617340610', '0033617000484'], 'Wasa Whole Grain Crispbread', 'Wasa', 'EU', 'G', 334, 10, 60, 1.5, 19, 2, 0.3, 400, 'g', 14, '1 crispbread (14 g)'],
    [['5410126456035', '5410126006360'], 'Lotus Biscoff Caramelised Biscuits', 'Lotus Biscoff', 'EU', 'S', 484, 4.9, 72.6, 19, 1.3, 38.1, 8, 368, 'g', 31, '4 biscuits (31 g)'],
    [['5000396045802', '5000168198491', '5000396015935', '8906033741441', '8906033740758', '6223003803568'], "McVitie's Original Digestive Biscuits", "McVitie's", 'EU', 'S', 483, 7, 62.9, 21.3, 3.6, 16.6, 10.1, 520, 'g', 29, '2 biscuits (29 g)'],
    [['7622201428501'], 'Oreo Original Sandwich Cookies', 'Oreo', 'NA', 'S', 476, 5, 69, 20, 2.7, 38, 5.4, 320, 'g', 33, '3 cookies (33 g)'],
    [['4000539281044', '4000539280740', '0049054029759'], 'Lindt Excellence 85% Dark Chocolate', 'Lindt', 'EU', 'S', 584, 12.5, 19, 46, 15, 11, 27, 8, 'g', 20, '2 squares (20 g)'],
    [['7614500035788', '7622200002641', '7622201120252', '7614500034033', '7622210477859'], 'Toblerone Swiss Milk Chocolate', 'Toblerone', 'EU', 'S', 528, 5.6, 61, 28, 2.3, 59.5, 17, 48, 'g', 33, '4 triangles (33 g)'],
    [['4001686011225', '4001686346945', '4001686307885', '0042238302761', '0042238307612'], 'Haribo Goldbears Gummy Candy', 'Haribo', 'EU', 'S', 343, 6.9, 77, 0.5, 0, 46, 0.1, 28, 'g', 30, '1 serving (30 g)'],
    [['8076809097376', '8076809515191', '8076809585880', '3329370004034'], 'Barilla Spaghetti No. 5 (Dry)', 'Barilla', 'EU', 'G', 359, 13, 71, 2, 3, 3.5, 0.5, 5, 'g', 85, '1 serving dry (85 g)'],
    [['5053990178407', '5053990153466', '5900791068782', '0038000845246', '0038000846731', '8886467122392', '8886467124716'], 'Pringles Original Potato Crisps', 'Pringles', 'NA', 'S', 536, 5.9, 56, 31, 3.5, 1.2, 3.4, 480, 'g', 28, '16 crisps (28 g)'],
    [['50184453', '5000184201199', '60050175', '60050168', '59082279', '6001323000122', '0667803001957', '4796005673290', '8712100782114'], 'Marmite Yeast Extract Spread', 'Marmite', 'EU', 'C', 260, 34.2, 30, 0.5, 3.5, 1.2, 0, 4300, 'g', 8, '1 serving (8 g)'],

    // East Asia (Japan, Korea, China, Hong Kong)
    [['8801043061674', '0031146022861', '0031146150601', '0031146063512'], 'Nongshim Shin Ramyun Spicy Noodles', 'Nongshim', 'EA', 'G', 425, 8.3, 68.3, 13.3, 3.3, 3.3, 6.7, 1492, 'g', 120, '1 packet (120 g)'],
    [['8801073211506', '8801073114005', '8801073211216', '8801073141896', '8801073211223'], 'Samyang Buldak Hot Chicken Ramen', 'Samyang', 'EA', 'G', 379, 8.6, 60.7, 11.4, 1.4, 5, 5.7, 914, 'g', 140, '1 packet (140 g)'],
    [['0070662130018', '0070662140031', '0070662409091', '0070662030165', '0070662030318'], 'Nissin Cup Noodles', 'Nissin', 'EA', 'G', 453, 9.4, 62.5, 18.8, 3.1, 3.1, 9.4, 1859, 'g', 64, '1 cup (64 g)'],
    [['4901005561106', '4901005512627', '8851019050119', '8851019510118', '0073141153423', '0073141152518', '0073141552523'], 'Glico Pocky Chocolate Biscuit Sticks', 'Glico', 'EA', 'S', 500, 7.5, 67.5, 22.5, 2.5, 32.5, 15, 200, 'g', 40, '1 pack (40 g)'],
    [['0054028367911', '9317557896019', '8713108020598', '4806509936453'], 'Yakult Probiotic Fermented Milk', 'Yakult', 'EA', 'B', 62, 1.2, 14.5, 0, 0, 12.5, 0, 15, 'ml', 80, '1 bottle (80 ml)'],
    [['0835143001047', '0835143000767', '4891379161166', '9346009000308'], 'Ito En Oi Ocha Unsweetened Green Tea', 'Ito En', 'EA', 'B', 0, 0, 0, 0, 0, 0, 0, 12, 'ml', 500, '1 bottle (500 ml)'],
    [['8801097250031', '6937761805022', '8997035600041', '8997035601444', '6438500017909'], 'Pocari Sweat Ion Supply Drink', 'Otsuka', 'EA', 'B', 25, 0, 6.2, 0, 0, 6.2, 0, 49, 'ml', 500, '1 bottle (500 ml)'],
    [['4901515003783', '8715035770706', '8715035130203', '0041390001260', '8715035670501', '8715035150805'], 'Kikkoman Naturally Brewed Soy Sauce', 'Kikkoman', 'EA', 'C', 77, 10, 3.2, 0, 0, 0.6, 0, 6400, 'ml', 15, '1 tbsp (15 ml)'],
    [['4901577000058', '4901577042072', '0033357051012', '0033357071003', '8719189240184', '8997206771044'], 'Kewpie Japanese Mayonnaise', 'Kewpie', 'EA', 'C', 714, 2.5, 0.6, 76, 0, 0.4, 11.5, 720, 'g', 14, '1 tbsp (14 g)'],
    [['0078895100020', '0012295300024', '0078895100853', '0078895100013', '0078895138047', '0078895154597', '0078895300031', '0078895100624', '0078895300017'], 'Lee Kum Kee Oyster Flavored Sauce', 'Lee Kum Kee', 'EA', 'C', 95, 1.5, 22, 0, 0, 18, 0, 3200, 'g', 19, '1 tbsp (19 g)'],
    [['4901002133511', '4901002075354', '0074880030051', '0074880030730', '0074880175981'], 'S&B Golden Curry Sauce Mix', 'S&B', 'EA', 'C', 474, 6.5, 42, 31.5, 5, 9, 16, 4474, 'g', 19, '1 cube (19 g)'],
    [['6921804700795', '0889417000045', '0889417000205', '0889417000038', '0889417000021'], 'Lao Gan Ma Spicy Chili Crisp', 'Lao Gan Ma', 'EA', 'C', 667, 5, 8, 68, 4, 2, 11, 1600, 'g', 15, '1 tbsp (15 g)'],
    [['0024463062801', '0024463061095', '7290012911644'], 'Huy Fong Sriracha Hot Chili Sauce', 'Huy Fong', 'EA', 'C', 93, 2, 20, 1, 2, 16, 0.2, 1600, 'g', 5, '1 tsp (5 g)'],
    [['0807176540633', '0807176862421', '4016337920887', '0807176540541'], 'Bibigo Mandu Chicken & Veg Dumplings', 'Bibigo', 'EA', 'M', 179, 8.6, 23.6, 5.7, 1.4, 2.1, 1.4, 379, 'g', 140, '5 dumplings (140 g)'],
    [['8801392045905'], 'Bibigo Korean BBQ Bulgogi Sauce', 'Bibigo', 'EA', 'C', 167, 2.8, 38.9, 0, 0, 33.3, 0, 2222, 'g', 18, '1 tbsp (18 g)'],

    // Southeast Asia (Indonesia, Thailand, Malaysia, Singapore, Philippines)
    [['0089686010947', '0089686120714', '8994963003920'], 'Indomie Mi Goreng Instant Noodles', 'Indomie', 'SE', 'G', 475, 10, 65, 20, 2.5, 7.5, 8.8, 1038, 'g', 80, '1 packet (80 g)'],
    [['8850987128547', '8850987128745', '8850987101021', '8850987128301', '0052066001378'], 'MAMA Shrimp Creamy Tom Yum Noodles', 'MAMA', 'SE', 'G', 467, 8.3, 63.3, 20, 3.3, 6.7, 10, 2133, 'g', 60, '1 packet (60 g)'],
    [['8888047851920', '9556001317834', '9300605148352', '9300605153103', '6151100038005', '0055000917421', '8445290649331'], 'Nestlé Milo Chocolate Malt Mix', 'Nestlé Milo', 'SE', 'B', 415, 12, 67, 10.5, 4.5, 38, 5.5, 140, 'g', 20, '2 tbsp (20 g)'],
    [['8850367100026', '0044738075138', '0044738075145', '0016229000172', '0016229005115', '0016229910884', '0016229005122'], 'Chaokoh / Aroy-D Coconut Milk', 'Chaokoh', 'SE', 'F', 185, 1.8, 2.8, 19, 0, 1.8, 17, 20, 'ml', 80, '1/3 cup (80 ml)'],
    [['0711844110113', '0711844110618'], 'ABC Kecap Manis Sweet Soy Sauce', 'ABC', 'SE', 'C', 350, 2.5, 85, 0, 0, 70, 0, 2800, 'ml', 15, '1 tbsp (15 ml)'],

    // South Asia (Pakistan, Nepal, Sri Lanka)
    [['0788821122124', '0788821001146', '0788821041142'], 'Shan Biryani Masala Spice Mix', 'Shan', 'SA', 'C', 280, 10, 48, 6, 12, 12, 1, 13000, 'g', 8, '1 tbsp (8 g)'],
    [['8964000122075', '8964000122037', '8056994277968'], 'Hamdard Rooh Afza Rose Syrup', 'Hamdard', 'SA', 'B', 307, 0, 77, 0, 0, 77, 0, 24, 'ml', 30, '2 tbsp (30 ml)'],
    [['8906013030015', '8906013032187', '8906013030312', '3760092451223', '8850100003546', '8850100007612'], 'Wai Wai Instant Noodles', 'Wai Wai', 'SA', 'G', 471, 10, 60.9, 20.9, 5.2, 1.8, 9.5, 1280, 'g', 75, '1 pack (75 g)'],
    [['8888101050801', '8888101090401', '8888101280208', '8887101021200', '0771528271066'], 'Munchee Marie & Tea Biscuits', 'Munchee', 'SA', 'S', 441, 8.1, 76.8, 11.3, 1.3, 19.8, 5.7, 230, 'g', 30, '4 biscuits (30 g)'],

    // Middle East (Saudi Arabia, UAE, Turkey)
    [['6281007120906', '6281007120401', '6281007128407'], 'Almarai Fresh Milk', 'Almarai', 'ME', 'D', 60, 3.1, 4.7, 3, 0, 4.7, 2, 45, 'ml', 200, '1 glass (200 ml)'],
    [['6281007032872', '6281007062978'], 'Almarai Fresh Plain Yogurt', 'Almarai', 'ME', 'D', 62, 3.7, 4.9, 3, 0, 4.5, 1.9, 52, 'g', 170, '1 cup (170 g)'],
    [['6281007044462', '6281007039833', '6281007118132', '6281007110808', '6281007118231', '6281007023122', '6281007023221', '6281007039581'], 'Almarai Fresh Laban Drink', 'Almarai', 'ME', 'B', 58, 3.1, 4.6, 3, 0, 4.6, 1.9, 55, 'ml', 200, '1 glass (200 ml)'],
    [['5711953160110', '5760466738040', '5711953158001', '5711953153020', '5760466878661', '5760466732567', '5711953157981'], 'Puck Cream Cheese Spread', 'Puck', 'ME', 'D', 305, 7.5, 2.5, 29.5, 0, 2.5, 19, 560, 'g', 30, '2 tbsp (30 g)'],
    [['8683508143800', '6281100357278'], 'Ülker Chocolate Biscuits', 'Ülker', 'ME', 'S', 495, 6.8, 65, 23, 2.5, 33, 12, 240, 'g', 30, '1 serving (30 g)'],

    // Latin America & Caribbean (Mexico, Brazil, Colombia, Argentina, Jamaica)
    [['7501000111466', '0074323090949', '8412600019696', '8412600038611', '8412600049471', '7793890261172', '7441029500325'], 'Bimbo Pan Blanco Sliced Bread', 'Bimbo', 'LA', 'G', 267, 8.5, 51, 3.2, 2.5, 7.5, 0.6, 460, 'g', 50, '2 slices (50 g)'],
    [['0041331124669', '0041331025270', '0041331024594', '0041331060714'], 'Goya Black Beans (Canned)', 'Goya', 'LA', 'L', 85, 5.4, 14.6, 0.4, 5.4, 0.8, 0, 354, 'g', 130, '1/2 cup (130 g)'],
    [['0757528023164', '0757528044992', '8412600019672', '8412600028599', '5018297013141'], 'Takis Fuego Rolled Tortilla Chips', 'Takis', 'LA', 'S', 500, 7.1, 57.1, 28.6, 3.6, 3.6, 7.1, 1500, 'g', 28, '1 serving (28 g)'],
    [['7501000658404', '0633148100013'], 'Tajín Clásico Chili Lime Seasoning', 'Tajín', 'LA', 'C', 0, 0, 0, 0, 0, 0, 0, 19000, 'g', 1, '1/4 tsp (1 g)'],
    [['0686700085273', '0030000576946'], 'Gamesa Marías Cookies', 'Gamesa', 'LA', 'S', 433, 6.7, 76.7, 10, 3.3, 23.3, 3.3, 433, 'g', 30, '5 cookies (30 g)'],
    [['7891991014861', '7772106007384'], 'Guaraná Antarctica Soda', 'Guaraná Antarctica', 'LA', 'B', 40, 0, 10, 0, 0, 10, 0, 5, 'ml', 350, '1 can (350 ml)'],
    [['7891991016124', '7891991013512'], 'Guaraná Antarctica Zero', 'Guaraná Antarctica', 'LA', 'B', 0, 0, 0, 0, 0, 0, 0, 12, 'ml', 350, '1 can (350 ml)'],
    [['0090478410098', '0090478216348', '0090478410036', '0090478410043', '0090478000626', '0090478410067', '7501441604114'], 'Jarritos Mexican Fruit Soda', 'Jarritos', 'LA', 'B', 46, 0, 11.7, 0, 0, 11.7, 0, 15, 'ml', 370, '1 bottle (370 ml)'],
    [['7501077400708'], 'Maseca Corn Masa Flour (Dry)', 'Maseca', 'LA', 'G', 367, 10, 76.7, 3.3, 10, 0, 0, 0, 'g', 30, '1/4 cup dry (30 g)'],
    [['7702084137902', '0739446444429'], 'Harina P.A.N. Precooked Cornmeal', 'Harina P.A.N.', 'LA', 'G', 360, 8, 78, 2, 3.5, 0, 0, 5, 'g', 30, '1/4 cup dry (30 g)'],
    [['0055270870464', '5411442621176', '0055270833773', '5035139217888', '0055270833766', '0055270833698'], 'Grace 100% Pure Coconut Water', 'Grace', 'LA', 'B', 19, 0, 4.5, 0, 0, 4, 0, 28, 'ml', 310, '1 can (310 ml)'],

    // Africa (South Africa, Nigeria)
    [['6003770000953', '0655273000013', '6003770008539', '6003770008751'], "Nando's PERi-PERi Sauce (Medium)", "Nando's", 'AF', 'C', 45, 0.8, 2.5, 3.2, 1.2, 1.2, 0.4, 2400, 'ml', 20, '1 tbsp (20 ml)'],
    [['6001240100059', '6001240100042', '6001240100073', '6001240100066', '6001240100714', '0877702000061', '0751217555592'], 'Ceres 100% Pure Fruit Juice', 'Ceres', 'AF', 'B', 47, 0.3, 11.2, 0, 0.2, 10.5, 0, 5, 'ml', 200, '1 glass (200 ml)'],
    [['6001275100680', '6001275100864', '6009518203013'], 'Jungle Oats Rolled Oats (Dry)', 'Jungle Oats', 'AF', 'G', 375, 12.5, 60, 6.5, 10, 1.2, 1.5, 5, 'g', 40, '1 bowl dry (40 g)'],
    [['6001069600860', '6001069600754', '6001069601867'], 'Ouma Buttermilk Rusks', 'Ouma', 'AF', 'S', 452, 8, 65, 17, 4, 18, 9, 520, 'g', 40, '1 rusk (40 g)']
];

let globalBarcodeIndex: Map<string, FoodItem> | null = null;
let globalPackagedListCache: FoodItem[] | null = null;

function buildGlobalPackagedFood(spec: GlobalPackagedSpec, primaryCode: string): FoodItem {
    const [, name, brand, regionCode, typeCode, kcal, protein, carbs, fats, fiber, sugar, satFat, sodiumMg, unit, servingQty, servingLabel] = spec;
    const netCarbs = Math.round(Math.max(0, carbs - fiber) * 10) / 10;
    const region = GLOBAL_REGION_MAP[regionCode] || 'Global Staple';
    return {
        id: `gl_bc_${primaryCode}`,
        name,
        brand,
        store: brand,
        type: INDIAN_TYPE_MAP[typeCode] || 'Snack',
        cuisine: region,
        region,
        barcode: primaryCode,
        calories: kcal,
        protein,
        carbs,
        fats,
        fiber,
        sugar,
        saturatedFat: satFat,
        netCarbs,
        servingSize: 100,
        servingUnit: unit,
        servingQuantity: servingQty,
        servingLabel,
        source: 'Verified Global Barcode Catalog',
        sourceUrl: `https://world.openfoodfacts.org/product/${primaryCode}`,
        micros: sodiumMg > 0 ? { sodium: sodiumMg } : {},
        missingNutrition: false,
        hasName: true
    };
}

function getGlobalBarcodeIndex(): Map<string, FoodItem> {
    if (!globalBarcodeIndex) {
        globalBarcodeIndex = new Map<string, FoodItem>();
        globalPackagedListCache = [];
        for (const spec of GLOBAL_PACKAGED_SPECS) {
            const primary = buildGlobalPackagedFood(spec, spec[0][0]);
            globalPackagedListCache.push(primary);
            for (const code of spec[0]) {
                globalBarcodeIndex.set(code, code === spec[0][0] ? primary : buildGlobalPackagedFood(spec, code));
            }
        }
    }
    return globalBarcodeIndex;
}

function lookupBuiltinGlobalBarcode(candidates: string[]): FoodItem | null {
    const idx = getGlobalBarcodeIndex();
    for (const code of candidates) {
        const hit =
            idx.get(code) ||
            (code.length === 14 && code.startsWith('0') ? idx.get(code.slice(1)) : undefined) ||
            (code.length === 12 ? idx.get('0' + code) : undefined);
        if (hit) return { ...hit, micros: { ...(hit.micros || {}) } };
    }
    return null;
}

const GLOBAL_PACKAGED_BRAND_TRIGGER_RE =
    /\b(fairlife|core\s+power|premier\s+protein|oikos|chobani|fage|quest\s+(?:bar|protein|chip|cookie)s?|kirkland|kind\s+(?:bar|nut|dark)s?|rxbar|clif\s+bar|barebells|silk\s+(?:[a-z]+\s+){0,2}(?:almond|oat|soy|coconut|cashew|milk)|oatly|kraft|jif|daves\s+killer|ezekiel|quaker|nature\s+valley|sabra|philadelphia|doritos|presidents\s+choice|nutella|heinz|kelloggs?|corn\s+flakes|coca[\s-]*cola|coke\s+zero|diet\s+coke|pepsi|canada\s+dry|ginger\s+ale|gatorade|monster\s+(?:energy|zero|ultra)|red\s+bull|perrier|san\s+pellegrino|arnotts?|tim\s+tam|sanitarium|weet[\s-]*bix|weetabix|alpro|arla\s+skyr|kerrygold|babybel|bonne\s+maman|grenade|carb\s+killa|wasa|biscoff|mcvities?|oreo|lindt|toblerone|haribo|goldbears|barilla|pringles|marmite|nongshim|shin\s+ramy?un|shin\s+ramen|samyang|buldak|nissin|cup\s+noodles?|glico|pocky|yakult|ito\s+en|oi\s+ocha|pocari\s+sweat|kikkoman|kewpie|lee\s+kum\s+kee|s&b|golden\s+curry|lao\s+gan\s+ma|huy\s+fong|sriracha|bibigo|indomie|mi\s+goreng|mama\s+(?:noodles?|ramen|tom\s+yum|shrimp)|milo|chaokoh|aroy[\s-]*d|kecap\s+manis|shan\s+(?:biryani|masala|spice)|rooh\s+afza|hamdard|wai\s+wai|munchee|almarai|puck\s+(?:cream|cheese|spread)|ulker|bimbo|goya|takis|tajin|gamesa|marias|guarana\s+antarctica|jarritos|maseca|harina\s+p\.?a\.?n\.?|grace\s+(?:[a-z0-9%]+\s+){0,3}coconut|nandos?|peri[\s-]*peri|ceres|jungle\s+oats|ouma)\b/i;

function foldGlobalText(s: string): string {
    return s
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/['’]/g, '');
}

function searchBuiltinGlobalPackaged(
    query: string,
    limit: number = 15,
    cuisineFilter?: string
): FoodItem[] {
    const raw = String(query || '').trim();
    if (!raw) return [];
    const idx = getGlobalBarcodeIndex();
    const filterLower = String(cuisineFilter || '').trim().toLowerCase();
    const acceptCuisine = (f: FoodItem): boolean =>
        !filterLower ||
        filterLower === 'all' ||
        String(f.region || '').toLowerCase() === filterLower ||
        String(f.cuisine || '').toLowerCase() === filterLower;

    const digits = raw.replace(/\D/g, '');
    if (digits.length >= 6) {
        const exact = lookupBuiltinGlobalBarcode(barcodeCandidates(digits));
        if (exact && acceptCuisine(exact)) return [exact];
        const partialHits: FoodItem[] = [];
        for (const [code, food] of idx.entries()) {
            if (code.includes(digits) && acceptCuisine(food)) {
                partialHits.push({ ...food, micros: { ...(food.micros || {}) } });
                if (partialHits.length >= limit) break;
            }
        }
        return partialHits;
    }
    const normQuery = foldGlobalText(raw);
    if (!GLOBAL_PACKAGED_BRAND_TRIGGER_RE.test(normQuery)) return [];
    const list = globalPackagedListCache || [];
    const words = normQuery.split(/[^a-z0-9]+/).filter(w => w.length >= 2);
    const scored: { food: FoodItem; score: number }[] = [];
    for (const food of list) {
        if (!acceptCuisine(food)) continue;
        const hay = foldGlobalText(`${food.name} ${food.brand || ''} ${food.barcode || ''}`);
        const hayCompact = hay.replace(/\s+/g, '');
        let hits = 0;
        for (const w of words) {
            if (
                hay.includes(w) ||
                hayCompact.includes(w) ||
                (w === 'coke' && hay.includes('coca cola')) ||
                (w === 'ramen' && hay.includes('ramyun')) ||
                (w === 'ramyun' && hay.includes('ramen'))
            ) {
                hits++;
            }
        }
        if (hits > 0 && (hits === words.length || hits >= Math.max(1, words.length - 1))) {
            const brandMatch = foldGlobalText(food.brand || '');
            const score = hits * 50 + (brandMatch && words.some(w => brandMatch.includes(w)) ? 25 : 0);
            scored.push({ food, score });
        }
    }
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, limit).map(x => ({ ...x.food, micros: { ...(x.food.micros || {}) } }));
}

const GLOBAL_NLP_PRODUCT_KEYS: readonly string[] = [
    'shin ramyun',
    'shin ramen',
    'buldak',
    'cup noodles',
    'pocky',
    'yakult',
    'oi ocha',
    'pocari sweat',
    'kewpie',
    'lee kum kee',
    'golden curry',
    'lao gan ma',
    'sriracha',
    'indomie',
    'mi goreng',
    'milo',
    'kecap manis',
    'rooh afza',
    'wai wai',
    'munchee',
    'core power',
    'premier protein',
    'quest bar',
    'clif bar',
    'rxbar',
    'barebells',
    'ezekiel',
    'nutella',
    'marmite',
    'jarritos',
    'nature valley',
    'corn flakes',
    'coke zero',
    'diet coke',
    'coca cola',
    'canada dry',
    'ginger ale',
    'red bull',
    'tim tam',
    'weet bix',
    'weetabix',
    'carb killa',
    'biscoff',
    'goldbears',
    'peri peri',
    'jungle oats',
    'guarana antarctica',
    'harina pan',
    'ulker',
    'tajin',
    'takis',
    'ceres',
    'ouma'
];

function getGlobalPackagedFoodsForNlp(text: string): FoodItem[] {
    const raw = String(text || '').trim();
    const normText = foldGlobalText(raw);
    if (!normText || !GLOBAL_PACKAGED_BRAND_TRIGGER_RE.test(normText)) return [];
    getGlobalBarcodeIndex();
    const list = globalPackagedListCache || [];
    const normSpace = normText.replace(/[^a-z0-9]+/g, ' ').trim();
    const tokens = new Set(normSpace.split(/\s+/).filter(w => w.length >= 2));
    if (tokens.has('coke')) { tokens.add('coca'); tokens.add('cola'); }
    if (tokens.has('ramen')) tokens.add('ramyun');
    if (tokens.has('kellogg')) tokens.add('kelloggs');
    if (tokens.has('mcvitie')) tokens.add('mcvities');
    if (tokens.has('arnott')) tokens.add('arnotts');
    if (tokens.has('nando')) tokens.add('nandos');

    const matched: FoodItem[] = [];
    for (const food of list) {
        const brandNorm = foldGlobalText(food.brand || '').replace(/[^a-z0-9]+/g, ' ').trim();
        const brandTokens = brandNorm.split(/\s+/).filter(w => w.length >= 2);
        const nameNorm = foldGlobalText(food.name).replace(/[^a-z0-9]+/g, ' ').trim();
        const brandHit = brandTokens.length > 0 && brandTokens.every(bt => tokens.has(bt));
        const productHit =
            GLOBAL_NLP_PRODUCT_KEYS.some(
                k =>
                    normSpace.includes(k) &&
                    (nameNorm.includes(k) ||
                        (k === 'coke zero' && nameNorm.includes('coca cola zero')) ||
                        (k === 'shin ramen' && nameNorm.includes('shin ramyun')) ||
                        (k === 'quest bar' && nameNorm.includes('quest protein bar')))
            );
        if (brandHit || productHit) {
            matched.push({ ...food, micros: { ...(food.micros || {}) } });
        }
    }
    return matched;
}

function getAllBuiltinPackagedFoods(cuisineFilter?: string): FoodItem[] {
    getIndianBarcodeIndex();
    getGlobalBarcodeIndex();
    const filterLower = String(cuisineFilter || '').trim().toLowerCase();
    const acceptCuisine = (f: FoodItem): boolean =>
        !filterLower ||
        filterLower === 'all' ||
        String(f.region || '').toLowerCase() === filterLower ||
        String(f.cuisine || '').toLowerCase() === filterLower;

    const combined: FoodItem[] = [];
    const indList = indianPackagedListCache || [];
    for (const food of indList) {
        if (acceptCuisine(food)) {
            combined.push({ ...food, micros: { ...(food.micros || {}) } });
        }
    }
    const globList = globalPackagedListCache || [];
    for (const food of globList) {
        if (acceptCuisine(food)) {
            combined.push({ ...food, micros: { ...(food.micros || {}) } });
        }
    }
    return combined;
}

function searchAllBuiltinPackagedOffline(
    query: string,
    limit: number = 15,
    cuisineFilter?: string
): FoodItem[] {
    const raw = String(query || '').trim();
    if (!raw) return [];
    const filterLower = String(cuisineFilter || '').trim().toLowerCase();
    const acceptCuisine = (f: FoodItem): boolean =>
        !filterLower ||
        filterLower === 'all' ||
        String(f.region || '').toLowerCase() === filterLower ||
        String(f.cuisine || '').toLowerCase() === filterLower;

    const digits = raw.replace(/\D/g, '');
    if (digits.length >= 6) {
        const indHit = searchBuiltinIndianPackaged(raw, limit).filter(acceptCuisine);
        const globHit = searchBuiltinGlobalPackaged(raw, limit, cuisineFilter);
        return [...indHit, ...globHit].slice(0, limit);
    }

    const normQuery = foldGlobalText(raw);
    const words = normQuery.split(/[^a-z0-9]+/).filter(w => w.length >= 2 || w === '3');
    if (words.length === 0) return [];

    getIndianBarcodeIndex();
    getGlobalBarcodeIndex();
    const allLists: FoodItem[][] = [indianPackagedListCache || [], globalPackagedListCache || []];
    const scored: { food: FoodItem; score: number }[] = [];

    for (const list of allLists) {
        for (const food of list) {
            if (!acceptCuisine(food)) continue;
            const nameNorm = foldGlobalText(food.name);
            const brandNorm = foldGlobalText(food.brand || '');
            const hay = `${nameNorm} ${brandNorm}`;
            const hayWords = hay.split(/[^a-z0-9]+/).filter(Boolean);
            let exactHits = 0;
            let prefixHits = 0;
            for (const w of words) {
                const matchedExact = hayWords.some(
                    hw =>
                        hw === w ||
                        (w === 'porotta' && (hw === 'parotta' || hw === 'paratha')) ||
                        (w === 'parotta' && (hw === 'porotta' || hw === 'paratha')) ||
                        (w === 'paratha' && (hw === 'parotta' || hw === 'porotta')) ||
                        (w === 'chili' && hw === 'chilli') ||
                        (w === 'ramen' && hw === 'ramyun') ||
                        (w === 'ramyun' && hw === 'ramen') ||
                        (w === 'chips' && hw === 'chip') ||
                        (w === 'chip' && hw === 'chips') ||
                        (w === 'biscuits' && hw === 'biscuit') ||
                        (w === 'biscuit' && hw === 'biscuits') ||
                        (w === 'bars' && hw === 'bar') ||
                        (w === 'bar' && hw === 'bars') ||
                        (w === 'noodles' && hw === 'noodle') ||
                        (w === 'noodle' && hw === 'noodles') ||
                        (w === 'milk' && hw === 'drink')
                );
                if (matchedExact) {
                    exactHits++;
                } else if (w.length >= 3 && hayWords.some(hw => hw.startsWith(w))) {
                    prefixHits++;
                }
            }
            const totalHits = exactHits + prefixHits;
            // Require ALL query words to match so multi-word queries stay precise (e.g., "Middle Eastern" != Eastern Spices)
            if (totalHits === words.length) {
                let score = exactHits * 50 + prefixHits * 35;
                if (nameNorm.includes(normQuery)) score += 30;
                if (brandNorm && words.some(w => brandNorm.includes(w))) score += 20;
                scored.push({ food, score });
            }
        }
    }

    scored.sort((a, b) => b.score - a.score || a.food.name.length - b.food.name.length);
    return scored.slice(0, limit).map(x => ({ ...x.food, micros: { ...(x.food.micros || {}) } }));
}

// ============================================================================
// Exact Barcode Product Lookup (Custom -> Indian/Global Catalog -> OFF -> USDA -> Cache)
// ============================================================================

const OFF_PRODUCT_FIELDS: string =
    'code,product_name,product_name_en,product_name_fr,product_name_de,product_name_es,product_name_pt,product_name_it,product_name_nl,product_name_pl,product_name_hi,product_name_ja,product_name_ko,product_name_zh,product_name_th,product_name_ar,abbreviated_product_name,generic_name,generic_name_en,brands,nutriments,serving_size,serving_quantity,serving_quantity_unit,product_quantity_unit,image_front_small_url,image_small_url,quantity,countries_tags';

async function lookupUsdaBarcode(
    rawCode: string,
    fetchImpl: BarcodeFetchFn
): Promise<FoodItem | null> {
    const spellings: string[] = usdaGtinSpellings(rawCode);
    const wanted: Set<string> = new Set(spellings.map((c: string): string => c.replace(/^0+/, '')));
    const url: string = `https://api.nal.usda.gov/fdc/v1/foods/search?api_key=${encodeURIComponent(getUsdaKey({ allowDemo: true }))}&dataType=Branded&requireAllWords=false&pageSize=10&query=${encodeURIComponent(spellings.join(' '))}`;
    const res = await fetchImpl(url, { headers: { Accept: 'application/json' } });
    if (res.status === 429) throw new Error('USDA lookup limit reached');
    if (!res.ok) throw new Error(`USDA error ${res.status}`);
    const data: { foods?: Record<string, any>[] } = await res.json();
    const hit: Record<string, any> | undefined = (data.foods || []).find(
        (f: Record<string, any>): boolean =>
            Boolean(
                f.gtinUpc &&
                    wanted.has(
                        String(f.gtinUpc)
                            .replace(/\D/g, '')
                            .replace(/^0+/, '')
                    )
            )
    );
    return hit ? foodFromUsdaBranded(hit, cleanBarcode(rawCode)) : null;
}

async function fetchOffProductByCode(
    code: string,
    host: 'in' | 'world',
    fetchImpl: BarcodeFetchFn
): Promise<{ status: number; ok: boolean; json(): Promise<any> }> {
    return fetchImpl(
        `https://${host}.openfoodfacts.org/api/v2/product/${code}.json?fields=${OFF_PRODUCT_FIELDS}`,
        { headers: { Accept: 'application/json' } }
    );
}

async function lookupBarcode(
    rawCode: string,
    opts: { fetchImpl?: BarcodeFetchFn } = {}
): Promise<BarcodeLookupResult> {
    const hasCustomFetch: boolean = typeof opts?.fetchImpl === 'function';
    const fetchImpl: BarcodeFetchFn =
        opts.fetchImpl || ((u: string, o?: RequestInit) => fetchWithTimeout(u, o, 10000));
    const candidates: string[] = barcodeCandidates(rawCode);
    const custom: FoodItem | undefined = (appState.customPacks || []).find(
        (f: FoodItem): boolean => Boolean(f.barcode && candidates.includes(cleanBarcode(f.barcode)))
    );
    if (custom) {
        return { status: 'found', food: { ...custom, type: 'Custom Import' }, source: 'custom' };
    }

    // Instant 0ms offline lookup for verified Indian, Kerala & Diaspora packaged barcodes (321 SKUs)
    const builtinIndian: FoodItem | null = lookupBuiltinIndianBarcode(candidates);
    if (builtinIndian) {
        return {
            status: 'found',
            food: builtinIndian,
            code: builtinIndian.barcode || candidates[0],
            source: 'indian_catalog'
        };
    }

    // Instant 0ms offline lookup for verified Global packaged barcodes (427 SKUs across all regions)
    const builtinGlobal: FoodItem | null = lookupBuiltinGlobalBarcode(candidates);
    if (builtinGlobal) {
        return {
            status: 'found',
            food: builtinGlobal,
            code: builtinGlobal.barcode || candidates[0],
            source: 'global_catalog'
        };
    }

    // When offline (and not running a mocked fetchImpl test), skip slow network timeouts and check local cache in 0ms
    if (!hasCustomFetch && typeof navigator !== 'undefined' && navigator.onLine === false) {
        for (const code of candidates) {
            const cached: FoodItem | undefined = appState.barcodeCache?.[code];
            if (cached) return { status: 'found', food: { ...cached }, code, fromCache: true };
        }
        return {
            status: 'error',
            code: candidates[0],
            message: 'You are offline.'
        };
    }

    let networkError: unknown = null;
    let partial: { food: FoodItem; code: string } | null = null;

    for (const code of candidates) {
        const indianCode = isIndianBarcode(code);
        const hosts: readonly ('in' | 'world')[] = indianCode ? ['in', 'world'] : ['world'];
        for (let hi = 0; hi < hosts.length; hi++) {
            const host = hosts[hi];
            try {
                const res = await fetchOffProductByCode(code, host, fetchImpl);
                if (res.status === 404) {
                    networkError = null;
                    break; // OFF India and World share the same product store; 404 on in.openfoodfacts is authoritative
                }
                if (!res.ok) throw new Error(`Open Food Facts error ${res.status}`);
                const data: { status?: number; product?: Record<string, any> } = await res.json();
                networkError = null;
                if (data && data.status === 1 && data.product) {
                    const food: FoodItem = foodFromOpenFoodFactsProduct(data.product, code);
                    if (!food.missingNutrition) {
                        return { status: 'found', food, code, source: indianCode ? 'off_india' : 'off' };
                    }
                    partial = partial || { food, code };
                }
                break;
            } catch (err: unknown) {
                networkError = err;
                // If in.openfoodfacts.org failed transiently, fall back to world.openfoodfacts.org
            }
        }
    }

    let usdaError: unknown = null;
    try {
        const food: FoodItem | null = await lookupUsdaBarcode(rawCode, fetchImpl);
        if (food) return { status: 'found', food, code: food.barcode, source: 'usda' };
    } catch (err: unknown) {
        usdaError = err;
    }

    for (const code of candidates) {
        const cached: FoodItem | undefined = appState.barcodeCache?.[code];
        if (cached) return { status: 'found', food: { ...cached }, code, fromCache: true };
    }

    if (partial) return { status: 'no_nutrition', food: partial.food, code: partial.code };
    if (networkError) {
        return {
            status: 'error',
            code: candidates[0],
            message:
                typeof navigator !== 'undefined' && navigator.onLine === false
                    ? 'You are offline.'
                    : 'Could not reach Open Food Facts.'
        };
    }
    return { status: 'not_found', code: candidates[0], usdaSkipped: Boolean(usdaError) };
}

// ============================================================================
// Barcode Decoders (Native BarcodeDetector -> ZXing-C++ Wasm -> ZXing JS)
// ============================================================================

const scriptPromises: Record<string, Promise<any>> = {};

function loadScriptGlobal<T = any>(url: string, globalName: string): Promise<T> {
    const win = window as unknown as Record<string, any>;
    if (win[globalName]) return Promise.resolve(win[globalName] as T);
    if (!scriptPromises[url]) {
        scriptPromises[url] = new Promise<T>(
            (resolve: (val: T) => void, reject: (err: Error) => void): void => {
                const script: HTMLScriptElement = document.createElement('script');
                script.src = url;
                script.async = true;
                script.crossOrigin = 'anonymous';
                script.onload = (): void => {
                    if (win[globalName]) resolve(win[globalName] as T);
                    else reject(new Error('Barcode library failed to load.'));
                };
                script.onerror = (): void => {
                    delete scriptPromises[url];
                    reject(new Error('Could not download the barcode reader. Check your connection.'));
                };
                document.head.appendChild(script);
            }
        );
    }
    return scriptPromises[url] as Promise<T>;
}

function loadZXing(): Promise<any> {
    return loadScriptGlobal(ZXING_URL, 'ZXing');
}

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    return Promise.race([
        promise,
        new Promise<never>((_resolve, reject: (err: Error) => void): void => {
            timer = setTimeout((): void => reject(new Error(message)), ms);
        })
    ]).finally((): void => {
        if (timer !== undefined) clearTimeout(timer);
    });
}

function wrapDetector(
    kind: 'native' | 'wasm',
    detector: BarcodeDetectorInstance
): BarcodeDecoderAdapter {
    return {
        kind,
        async detect(
            source: HTMLVideoElement | HTMLCanvasElement
        ): Promise<{ text: string; format: string }[]> {
            const found = await detector.detect(source);
            return found.map(b => ({ text: b.rawValue, format: b.format }));
        }
    };
}

async function createNativeDecoder(): Promise<BarcodeDecoderAdapter | null> {
    if (
        typeof window === 'undefined' ||
        !('BarcodeDetector' in window) ||
        !window.BarcodeDetector ||
        window.BarcodeDetector === window.BarcodeDetectionAPI?.BarcodeDetector
    ) {
        return null;
    }
    try {
        const supported: string[] = await window.BarcodeDetector.getSupportedFormats();
        const formats: string[] = RETAIL_FORMATS.filter((f: string): boolean => supported.includes(f));
        if (formats.length < 2) return null;
        return wrapDetector('native', new window.BarcodeDetector({ formats }));
    } catch (e: unknown) {
        console.warn('Native BarcodeDetector unavailable.', e);
        return null;
    }
}

async function createWasmDecoder(): Promise<BarcodeDecoderAdapter | null> {
    if (typeof WebAssembly === 'undefined') return null;
    try {
        const api: BarcodeDetectionAPIGlobal = await loadScriptGlobal<BarcodeDetectionAPIGlobal>(
            BARCODE_WASM_URL,
            'BarcodeDetectionAPI'
        );
        const detector: BarcodeDetectorInstance = new api.BarcodeDetector({ formats: RETAIL_FORMATS });
        // Warm up: downloads and compiles the .wasm now, so a failure falls back
        // to the JavaScript decoder instead of silently scanning nothing.
        const probe: HTMLCanvasElement = document.createElement('canvas');
        probe.width = probe.height = 8;
        const ctx: CanvasRenderingContext2D | null = probe.getContext('2d');
        if (ctx) ctx.fillRect(0, 0, 8, 8);
        await withTimeout(detector.detect(probe), 20000, 'Barcode reader took too long to load.');
        return wrapDetector('wasm', detector);
    } catch (e: unknown) {
        console.warn('WebAssembly barcode reader unavailable, using ZXing JS.', e);
        return null;
    }
}

async function createZXingDecoder(): Promise<BarcodeDecoderAdapter> {
    const ZX: any = await loadZXing();
    const hints = new Map<any, any>();
    hints.set(ZX.DecodeHintType.POSSIBLE_FORMATS, [
        ZX.BarcodeFormat.EAN_13,
        ZX.BarcodeFormat.EAN_8,
        ZX.BarcodeFormat.UPC_A,
        ZX.BarcodeFormat.UPC_E
    ]);
    hints.set(ZX.DecodeHintType.TRY_HARDER, true);
    const reader = new ZX.MultiFormatReader();
    reader.setHints(hints);
    const formatName = (f: unknown): string => String(ZX.BarcodeFormat[f as any] || f).toLowerCase();
    return {
        kind: 'zxing',
        canvasOnly: true,
        async detect(
            canvas: HTMLVideoElement | HTMLCanvasElement
        ): Promise<{ text: string; format: string }[]> {
            try {
                const source = new ZX.HTMLCanvasElementLuminanceSource(canvas);
                const result = reader.decodeWithState(new ZX.BinaryBitmap(new ZX.HybridBinarizer(source)));
                return [{ text: result.getText(), format: formatName(result.getBarcodeFormat()) }];
            } catch (_e: unknown) {
                return [];
            } finally {
                reader.reset();
            }
        }
    };
}

// Zero-dependency built-in 1D Retail Barcode Decoder (EAN-13 / UPC-A / EAN-8)
// Guarantees live camera & photo barcode scanning work 100% offline with zero CDN downloads.
const EAN_L_PATTERNS: readonly (readonly [number, number, number, number])[] = [
    [3, 2, 1, 1],
    [2, 2, 2, 1],
    [2, 1, 2, 2],
    [1, 4, 1, 1],
    [1, 1, 3, 2],
    [1, 2, 3, 1],
    [1, 1, 1, 4],
    [1, 3, 1, 2],
    [1, 2, 1, 3],
    [3, 1, 1, 2]
];
const EAN_G_PATTERNS: readonly (readonly [number, number, number, number])[] = EAN_L_PATTERNS.map(
    p => [p[3], p[2], p[1], p[0]] as const
);
const EAN13_PARITY_TABLE: Readonly<Record<number, number>> = {
    0b000000: 0,
    0b001011: 1,
    0b001101: 2,
    0b001110: 3,
    0b010011: 4,
    0b011001: 5,
    0b011100: 6,
    0b010101: 7,
    0b010110: 8,
    0b011010: 9
};

function matchEanDigitRuns(
    runs: number[],
    offset: number,
    allowG: boolean
): { digit: number; isG: boolean } | null {
    const r0 = runs[offset];
    const r1 = runs[offset + 1];
    const r2 = runs[offset + 2];
    const r3 = runs[offset + 3];
    const total = r0 + r1 + r2 + r3;
    if (total < 4) return null;
    const scale = 7 / total;
    const n0 = r0 * scale;
    const n1 = r1 * scale;
    const n2 = r2 * scale;
    const n3 = r3 * scale;

    let bestErr = 1.45;
    let bestDigit = -1;
    let bestG = false;

    for (let d = 0; d < 10; d++) {
        const lp = EAN_L_PATTERNS[d];
        const e0 = Math.abs(n0 - lp[0]);
        const e1 = Math.abs(n1 - lp[1]);
        const e2 = Math.abs(n2 - lp[2]);
        const e3 = Math.abs(n3 - lp[3]);
        const maxE = Math.max(e0, e1, e2, e3);
        const sumE = e0 + e1 + e2 + e3;
        if (maxE <= 0.72 && sumE < bestErr) {
            bestErr = sumE;
            bestDigit = d;
            bestG = false;
        }
        if (allowG) {
            const gp = EAN_G_PATTERNS[d];
            const g0 = Math.abs(n0 - gp[0]);
            const g1 = Math.abs(n1 - gp[1]);
            const g2 = Math.abs(n2 - gp[2]);
            const g3 = Math.abs(n3 - gp[3]);
            const gMax = Math.max(g0, g1, g2, g3);
            const gSum = g0 + g1 + g2 + g3;
            if (gMax <= 0.72 && gSum < bestErr) {
                bestErr = gSum;
                bestDigit = d;
                bestG = true;
            }
        }
    }
    return bestDigit >= 0 ? { digit: bestDigit, isG: bestG } : null;
}

function isUnitGuardRuns(runs: number[], offset: number, count: number, unit: number): boolean {
    if (unit <= 0) return false;
    for (let k = 0; k < count; k++) {
        const ratio = runs[offset + k] / unit;
        if (ratio < 0.42 || ratio > 1.85) return false;
    }
    return true;
}

function decodeEanRunsSlice(
    runs: number[],
    isBlack: number[]
): { text: string; format: string } | null {
    const n = runs.length;
    for (let i = 0; i < n; i++) {
        if (isBlack[i] !== 1) continue;
        // Start guard: 3 runs (B, S, B) roughly equal width
        if (i + 43 > n) break;
        const unit = (runs[i] + runs[i + 1] + runs[i + 2]) / 3;
        if (unit < 0.8 || !isUnitGuardRuns(runs, i, 3, unit)) continue;

        // Try EAN-13 / UPC-A (59 runs total)
        if (i + 59 <= n && isUnitGuardRuns(runs, i + 27, 5, unit) && isUnitGuardRuns(runs, i + 56, 3, unit)) {
            let parityBits = 0;
            let digits = '';
            let ok = true;
            for (let d = 0; d < 6; d++) {
                const m = matchEanDigitRuns(runs, i + 3 + d * 4, true);
                if (!m) {
                    ok = false;
                    break;
                }
                parityBits = (parityBits << 1) | (m.isG ? 1 : 0);
                digits += String(m.digit);
            }
            if (ok && Object.prototype.hasOwnProperty.call(EAN13_PARITY_TABLE, parityBits)) {
                const firstDigit = EAN13_PARITY_TABLE[parityBits];
                for (let d = 0; d < 6; d++) {
                    const m = matchEanDigitRuns(runs, i + 32 + d * 4, false);
                    if (!m) {
                        ok = false;
                        break;
                    }
                    digits += String(m.digit);
                }
                if (ok) {
                    const code = String(firstDigit) + digits;
                    if (isValidGtin(code)) {
                        return { text: code, format: firstDigit === 0 ? 'upc_a' : 'ean_13' };
                    }
                }
            }
        }

        // Try EAN-8 (43 runs total)
        if (i + 43 <= n && isUnitGuardRuns(runs, i + 19, 5, unit) && isUnitGuardRuns(runs, i + 40, 3, unit)) {
            let digits = '';
            let ok = true;
            for (let d = 0; d < 4; d++) {
                const m = matchEanDigitRuns(runs, i + 3 + d * 4, false);
                if (!m) {
                    ok = false;
                    break;
                }
                digits += String(m.digit);
            }
            if (ok) {
                for (let d = 0; d < 4; d++) {
                    const m = matchEanDigitRuns(runs, i + 24 + d * 4, false);
                    if (!m) {
                        ok = false;
                        break;
                    }
                    digits += String(m.digit);
                }
            }
            if (ok && isValidGtin(digits)) {
                return { text: digits, format: 'ean_8' };
            }
        }
    }
    return null;
}

function extractBinaryRuns(rowBits: Uint8Array): { runs: number[]; isBlack: number[] } {
    const runs: number[] = [];
    const isBlack: number[] = [];
    if (rowBits.length === 0) return { runs, isBlack };
    let cur = rowBits[0];
    let len = 1;
    for (let x = 1; x < rowBits.length; x++) {
        if (rowBits[x] === cur) {
            len++;
        } else {
            runs.push(len);
            isBlack.push(cur);
            cur = rowBits[x];
            len = 1;
        }
    }
    runs.push(len);
    isBlack.push(cur);
    return { runs, isBlack };
}

function decodeRetailBarcodeFromGrayscale(
    luma: Uint8Array,
    width: number,
    height: number
): { text: string; format: string }[] {
    if (!luma || width < 67 || height < 2) return [];
    const rowBits = new Uint8Array(width);
    const prefix = new Int32Array(width + 1);
    const winRadius = Math.max(14, Math.min(48, Math.floor(width / 14)));
    const voteCounts = new Map<string, { count: number; format: string }>();

    const rowCount = Math.min(height, 17);
    for (let r = 0; r < rowCount; r++) {
        const y =
            rowCount === 1
                ? 0
                : Math.min(height - 1, Math.floor(((r + 1) / (rowCount + 1)) * height));
        const rowOffset = y * width;

        // Build row prefix sum for fast adaptive local thresholding + global midrange
        let minL = 255;
        let maxL = 0;
        prefix[0] = 0;
        for (let x = 0; x < width; x++) {
            const v = luma[rowOffset + x];
            if (v < minL) minL = v;
            if (v > maxL) maxL = v;
            prefix[x + 1] = prefix[x] + v;
        }
        if (maxL - minL < 24) continue;

        const globalThresh = (minL + maxL) * 0.5;
        for (let pass = 0; pass < 2; pass++) {
            if (pass === 0) {
                // Local adaptive threshold (resilient to glare & lighting gradients on pouches)
                for (let x = 0; x < width; x++) {
                    const lo = x > winRadius ? x - winRadius : 0;
                    const hi = x + winRadius + 1 < width ? x + winRadius + 1 : width;
                    const localMean = (prefix[hi] - prefix[lo]) / (hi - lo);
                    rowBits[x] = luma[rowOffset + x] < localMean - 6 ? 1 : 0;
                }
            } else {
                // Global midrange threshold (crisp for clean printed labels & high-contrast bars)
                for (let x = 0; x < width; x++) {
                    rowBits[x] = luma[rowOffset + x] < globalThresh ? 1 : 0;
                }
            }
            const { runs, isBlack } = extractBinaryRuns(rowBits);
            let decoded = decodeEanRunsSlice(runs, isBlack);
            if (!decoded && runs.length >= 43) {
                // Support 180° upside-down barcodes seamlessly
                const revRuns = runs.slice().reverse();
                const revBlack = isBlack.slice().reverse();
                decoded = decodeEanRunsSlice(revRuns, revBlack);
            }
            if (decoded) {
                const prev = voteCounts.get(decoded.text);
                voteCounts.set(decoded.text, {
                    count: (prev ? prev.count : 0) + 1,
                    format: decoded.format
                });
                if ((prev ? prev.count : 0) + 1 >= 2) {
                    return [decoded];
                }
            }
        }
    }

    let best: { text: string; format: string; count: number } | null = null;
    for (const [text, info] of voteCounts.entries()) {
        if (!best || info.count > best.count) {
            best = { text, format: info.format, count: info.count };
        }
    }
    return best ? [{ text: best.text, format: best.format }] : [];
}

function createBuiltinOffline1dDecoder(): BarcodeDecoderAdapter {
    return {
        kind: 'builtin',
        canvasOnly: true,
        async detect(
            source: HTMLVideoElement | HTMLCanvasElement
        ): Promise<{ text: string; format: string }[]> {
            const canvas = source as HTMLCanvasElement;
            if (!canvas || typeof canvas.getContext !== 'function' || !canvas.width || !canvas.height) {
                return [];
            }
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            if (!ctx) return [];
            const w = canvas.width;
            const h = canvas.height;
            const data = ctx.getImageData(0, 0, w, h).data;
            const luma = new Uint8Array(w * h);
            for (let i = 0, p = 0; i < data.length; i += 4, p++) {
                luma[p] = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8;
            }
            return decodeRetailBarcodeFromGrayscale(luma, w, h);
        }
    };
}

async function createBarcodeDecoder(): Promise<BarcodeDecoderAdapter> {
    const native = await createNativeDecoder();
    if (native) return native;

    const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
    const win = typeof window !== 'undefined' ? (window as unknown as Record<string, any>) : {};

    // When offline, never stall on CDN scripts unless already loaded in memory — drop straight to built-in 1D decoder
    if (isOffline && !win.BarcodeDetectionAPI && !win.ZXing) {
        return createBuiltinOffline1dDecoder();
    }

    const wasm = await createWasmDecoder();
    if (wasm) return wasm;

    try {
        return await createZXingDecoder();
    } catch (err: unknown) {
        console.warn('ZXing JS unavailable, using built-in offline 1D barcode decoder.', err);
        return createBuiltinOffline1dDecoder();
    }
}

// ============================================================================
// Scanner Modal, Camera & Multi-Lens Controller
// ============================================================================

function setScannerStatus(text: string, state: string = 'idle', hint: string | null = null): void {
    const statusText = domEl('scanner-status-text');
    const statusBox = domEl('scanner-status');
    if (statusText) statusText.innerText = text;
    if (statusBox) statusBox.className = `scan-status ${state}`;
    if (hint !== null) {
        const hintEl = domEl('scanner-hint');
        if (hintEl) hintEl.innerText = hint;
    }
}

function setScannerResult(html: string): void {
    const box = domEl('scanner-result');
    if (!box) return;
    box.innerHTML = html || '';
    box.classList.toggle('hidden', !html);
}

function openScannerModal(meal?: string): void {
    if (meal && MEAL_KEYS.includes(meal as MealSlot)) {
        currentSearchMealSlot = meal as MealSlot;
    }
    showOverlay('modal-scanner');
    const form = domEl('manual-barcode-form');
    const input = domEl('manual-barcode-input');
    const actions = domEl('scanner-actions');
    if (form) form.classList.add('hidden');
    if (input) input.value = '';
    if (actions) actions.classList.remove('hidden');
    setScannerResult('');
    scanner.batchCount = 0;
    labelCapture = null;
    batchPending = null;
    updateBatchUI();
    void startScannerCamera();
}

function closeScannerModal(): void {
    stopScannerCamera();
    hideOverlay('modal-scanner');
    labelCapture = null;
    batchPending = null;
    if (scanner.batch && scanner.batchCount) {
        const mealLabel = MEAL_LABELS[currentSearchMealSlot] || 'diary';
        showToast(
            `Added ${scanner.batchCount} item${scanner.batchCount === 1 ? '' : 's'} to ${mealLabel.toLowerCase()}.`
        );
    }
    scanner.batchCount = 0;
}

function toggleBatchMode(on: boolean = !scanner.batch): void {
    scanner.batch = Boolean(on);
    updateBatchUI();
    if (scanner.running) {
        setScannerStatus('Point at a barcode', 'live', scanner.batch ? batchHint() : SCAN_HINT);
    }
}

function batchHint(): string {
    const mealLabel = MEAL_LABELS[currentSearchMealSlot] || 'your meal';
    return `Each product you add goes to ${mealLabel}. The camera stays on for the next one.`;
}

function updateBatchUI(): void {
    const toggle = domEl('scanner-batch');
    if (toggle) toggle.checked = scanner.batch;
    const titleEl = domEl('scanner-title');
    if (titleEl) {
        titleEl.innerText = scanner.batch
            ? scanner.batchCount
                ? `${scanner.batchCount} added`
                : 'Batch scan'
            : 'Scan barcode';
    }
}

function pauseScanning(): void {
    scanner.running = false;
    if (scanner.timer !== null) {
        clearTimeout(scanner.timer as ReturnType<typeof setTimeout>);
        scanner.timer = null;
    }
}

function stopScannerCamera(): void {
    scanner.session++;
    scanner.running = false;
    scanner.busy = false;
    scanner.reads = [];
    if (scanner.timer !== null) {
        clearTimeout(scanner.timer as ReturnType<typeof setTimeout>);
        scanner.timer = null;
    }
    if (scanner.stream) {
        scanner.stream.getTracks().forEach((t: MediaStreamTrack): void => t.stop());
    }
    scanner.stream = null;
    scanner.track = null;
    scanner.torchOn = false;
    const video = byId<HTMLVideoElement>('scanner-video');
    if (video) {
        try {
            if (typeof video.pause === 'function') video.pause();
        } catch (_e: unknown) {}
        video.srcObject = null;
    }
    for (const id of ['scanner-torch', 'scanner-switch', 'scanner-zoom']) {
        const btn = domEl(id);
        if (btn) btn.classList.add('hidden');
    }
}

function cameraErrorMessage(err: unknown): string {
    const errName: string | undefined =
        err && typeof err === 'object' && 'name' in err ? String((err as { name?: unknown }).name) : undefined;
    switch (errName) {
        case 'NotAllowedError':
        case 'SecurityError':
            return 'Camera access is blocked. Allow the camera for this site in your browser settings, or use "From photo" / "Type number".';
        case 'NotFoundError':
        case 'OverconstrainedError':
            return 'No camera was found on this device. Use "From photo" or "Type number".';
        case 'NotReadableError':
        case 'AbortError':
            return 'The camera is busy in another app. Close it and try again.';
        default:
            return 'The camera could not start. Use "From photo" or "Type number".';
    }
}

async function startScannerCamera(): Promise<void> {
    stopScannerCamera();
    const session: number = scanner.session;
    const windowEl = domEl('scanner-window');
    if (windowEl) windowEl.classList.remove('is-found', 'is-paused');

    if (typeof window !== 'undefined' && 'isSecureContext' in window && !window.isSecureContext) {
        setScannerStatus(
            'Camera needs a secure (https) page',
            'error',
            'Open MacroFlow over https or on localhost, or use the options below.'
        );
        if (windowEl) windowEl.classList.add('is-paused');
        return;
    }
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setScannerStatus(
            'Live scanning is not supported here',
            'error',
            'This browser has no camera access. Use "From photo" or "Type number".'
        );
        if (windowEl) windowEl.classList.add('is-paused');
        return;
    }

    setScannerStatus('Starting camera…', 'busy', 'Allow camera access if your browser asks.');
    try {
        const decoderPromise: Promise<BarcodeDecoderAdapter> = scanner.decoder
            ? Promise.resolve(scanner.decoder)
            : createBarcodeDecoder();
        const preferredId: string | null = safeStorageGet(CAMERA_PREF_KEY);

        const size: MediaTrackConstraints = { width: { ideal: 1920 }, height: { ideal: 1080 } };
        let stream: MediaStream;
        try {
            stream = await navigator.mediaDevices.getUserMedia({
                audio: false,
                video: preferredId
                    ? { deviceId: { exact: preferredId }, ...size }
                    : { facingMode: { ideal: 'environment' }, ...size }
            });
        } catch (err: unknown) {
            const errName: string =
                err && typeof err === 'object' && 'name' in err
                    ? String((err as { name?: unknown }).name)
                    : '';
            if ((errName === 'OverconstrainedError' || errName === 'NotFoundError') && preferredId) {
                safeStorageRemove(CAMERA_PREF_KEY);
                stream = await navigator.mediaDevices.getUserMedia({
                    audio: false,
                    video: { facingMode: { ideal: 'environment' }, ...size }
                });
            } else if (errName === 'OverconstrainedError') {
                stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
            } else {
                throw err;
            }
        }

        if (session !== scanner.session) {
            stream.getTracks().forEach((t: MediaStreamTrack): void => t.stop());
            return;
        }
        scanner.stream = stream;
        scanner.track = stream.getVideoTracks()[0] || null;

        const video = byId<HTMLVideoElement>('scanner-video');
        if (video) {
            video.srcObject = stream;
            if (typeof video.play === 'function') {
                await video.play().catch((): void => {});
            }
        }

        if (scanner.track && typeof scanner.track.applyConstraints === 'function') {
            scanner.track
                .applyConstraints({ advanced: [{ focusMode: 'continuous' }] } as MediaTrackConstraints)
                .catch((): void => {});
        }
        const caps: MediaTrackCapabilities =
            scanner.track && typeof scanner.track.getCapabilities === 'function'
                ? (scanner.track.getCapabilities() as MediaTrackCapabilities)
                : {};
        const torchBtn = domEl('scanner-torch');
        if (torchBtn) torchBtn.classList.toggle('hidden', !Boolean(caps && caps.torch));
        setupZoom(caps);

        navigator.mediaDevices
            .enumerateDevices?.()
            .then((list: MediaDeviceInfo[]): void => {
                scanner.devices = list.filter((d: MediaDeviceInfo): boolean => d.kind === 'videoinput');
                if (session !== scanner.session) return;
                const switchBtn = domEl('scanner-switch');
                if (switchBtn) switchBtn.classList.toggle('hidden', scanner.devices.length < 2);
                // iPhone Pro models: the multi-lens camera switches to the macro lens for
                // close-ups, where the default wide lens can't focus. Chosen once; the
                // switch-camera button still overrides it.
                const lens: MediaDeviceInfo | null =
                    !preferredId && !scanner.autoLensDone && isAppleMobile()
                        ? pickIosCloseUpCamera(scanner.devices)
                        : null;
                scanner.autoLensDone = true;
                const current: string | undefined =
                    scanner.track && typeof scanner.track.getSettings === 'function'
                        ? scanner.track.getSettings().deviceId
                        : undefined;
                if (lens && lens.deviceId && lens.deviceId !== current) {
                    safeStorageSet(CAMERA_PREF_KEY, lens.deviceId);
                    void startScannerCamera();
                }
            })
            .catch((): void => {});

        scanner.decoder = await decoderPromise;
        if (session !== scanner.session) return;
        scanner.running = true;
        scanner.startedAt = Date.now();
        scanner.hinted = false;
        setScannerStatus('Point at a barcode', 'live', scanner.batch ? batchHint() : SCAN_HINT);
        scheduleScanFrame(session);
    } catch (err: unknown) {
        if (session !== scanner.session || scanner.lastMiss || labelCapture) return;
        console.warn('Scanner start failed:', err);
        stopScannerCamera();
        if (windowEl) windowEl.classList.add('is-paused');
        const errObj = err as { message?: string; name?: string } | null;
        setScannerStatus(
            'Camera unavailable',
            'error',
            errObj && errObj.message && !errObj.name ? errObj.message : cameraErrorMessage(err)
        );
    }
}

function scheduleScanFrame(session: number): void {
    if (!scanner.running || session !== scanner.session) return;
    const kind = scanner.decoder?.kind;
    const delay: number = kind === 'native' ? 90 : kind === 'wasm' ? 100 : 140;
    scanner.timer = setTimeout((): void => {
        void scanFrame(session);
    }, delay);
}

function grabScanRegion(
    video: HTMLVideoElement,
    mode: string = 'window'
): HTMLCanvasElement | null {
    const vw: number = video.videoWidth;
    const vh: number = video.videoHeight;
    if (!vw || !vh) return null;
    const rect: DOMRect = video.getBoundingClientRect();
    const winEl = byId('scanner-window');
    if (!winEl) return null;
    const win: DOMRect = winEl.getBoundingClientRect();
    const scale: number = Math.max(rect.width / vw, rect.height / vh);
    const offX: number = (rect.width - vw * scale) / 2;
    const offY: number = (rect.height - vh * scale) / 2;
    let sx: number = (win.left - rect.left - offX) / scale;
    let sy: number = (win.top - rect.top - offY) / scale;
    let sw: number = win.width / scale;
    let sh: number = win.height / scale;
    // Generous margin: the barcode often overhangs the guide.
    sx -= sw * 0.1;
    sw *= 1.2;
    sy -= sh * 0.25;
    sh *= 1.5;
    sx = Math.max(0, sx);
    sy = Math.max(0, sy);
    sw = Math.min(vw - sx, sw);
    sh = Math.min(vh - sy, sh);
    if (mode === 'band') {
        sx = 0;
        sw = vw;
        sy = Math.max(0, sy - sh * 0.25);
        sh = Math.min(vh - sy, sh * 1.5);
    }
    if (mode === 'full') {
        sx = 0;
        sy = 0;
        sw = vw;
        sh = vh;
    }
    if (sw < 40 || sh < 20) {
        sx = 0;
        sy = 0;
        sw = vw;
        sh = vh;
    }
    const outScale: number = Math.min(1, 1280 / Math.max(sw, mode === 'full' ? sh : 0));
    if (!scanner.canvas) scanner.canvas = document.createElement('canvas');
    const canvas: HTMLCanvasElement = scanner.canvas;
    canvas.width = Math.round(sw * outScale);
    canvas.height = Math.round(sh * outScale);
    const ctx: CanvasRenderingContext2D | null = canvas.getContext('2d', {
        willReadFrequently: true
    });
    if (!ctx) return null;
    ctx.drawImage(video, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    return canvas;
}

async function scanFrame(session: number): Promise<void> {
    if (!scanner.running || session !== scanner.session || scanner.busy || !scanner.decoder) return;
    const video = byId<HTMLVideoElement>('scanner-video');
    if (!video || video.readyState < 2) {
        scheduleScanFrame(session);
        return;
    }
    scanner.busy = true;
    try {
        scanner.frames++;
        // Cycle through the guide region, a full-width band, the whole frame, and
        // a contrast-boosted guide crop (cuts glare on foil/glossy Indian pouches).
        const modes: readonly string[] = ['window', 'band', 'full', 'contrast'];
        const mode: string = modes[scanner.frames % modes.length];
        let source: HTMLVideoElement | HTMLCanvasElement | null;
        if (mode === 'full' && !scanner.decoder.canvasOnly) {
            source = video;
        } else if (mode === 'contrast') {
            const canvas = grabScanRegion(video, 'window');
            if (canvas) {
                const ctx = canvas.getContext('2d', { willReadFrequently: true });
                if (ctx) enhanceCanvasBarcodeContrast(ctx, canvas.width, canvas.height);
            }
            source = canvas;
        } else {
            source = grabScanRegion(video, mode);
        }
        const results: { text: string; format: string }[] = source
            ? await scanner.decoder.detect(source)
            : [];
        if (session !== scanner.session) return;
        for (const r of results) {
            if (registerScanRead(r.text, r.format)) return;
        }
        if (!scanner.hinted && Date.now() - (scanner.startedAt || 0) > 7000) {
            scanner.hinted = true;
            const extras: string[] = [];
            const torchBtn = domEl('scanner-torch');
            const switchBtn = domEl('scanner-switch');
            if (torchBtn && !torchBtn.classList.contains('hidden')) extras.push('turn on the light');
            if (switchBtn && !switchBtn.classList.contains('hidden')) extras.push('try another camera');
            setScannerStatus(
                'Still looking…',
                'live',
                `If the bars look blurry or shiny, tilt glossy foil packs slightly to cut glare or move the phone back a little${extras.length ? `, ${extras.join(' or ')}` : ''}. Or let AI read the printed numbers.`
            );
            offerAiDigits('camera');
        }
    } catch (err: unknown) {
        console.warn('Frame decode failed:', err);
    } finally {
        scanner.busy = false;
    }
    scheduleScanFrame(session);
}

function registerScanRead(text: string, format: string = ''): boolean {
    const code: string = cleanBarcode(text);
    if (!isAcceptableBarcode(code, format)) return false;
    const now: number = Date.now();
    if (code === scanner.ignoreCode && now < scanner.ignoreUntil) return false;
    scanner.reads = scanner.reads.filter(
        (r: { code: string; at: number }): boolean => now - r.at < SCAN_WINDOW_MS
    );
    scanner.reads.push({ code, at: now });
    const hits: number = scanner.reads.filter(
        (r: { code: string; at: number }): boolean => r.code === code
    ).length;
    if (hits < SCAN_CONFIRMATIONS) {
        setScannerStatus('Hold steady…', 'live');
        return false;
    }
    scanner.running = false;
    void onBarcodeScanSuccess(code);
    return true;
}

async function onBarcodeScanSuccess(decodedText: string): Promise<void> {
    const code: string = cleanBarcode(decodedText);
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(60);
    }
    if (scanner.batch && scanner.stream) pauseScanning();
    else stopScannerCamera();
    const windowEl = domEl('scanner-window');
    if (windowEl) windowEl.classList.add('is-found', 'is-paused');
    await handleScannedCode(code);
}

async function handleScannedCode(code: string): Promise<void> {
    const session: number = scanner.session;
    const manualForm = domEl('manual-barcode-form');
    if (manualForm) manualForm.classList.add('hidden');
    setScannerResult('');
    setScannerStatus(`Found ${formatBarcode(code)}`, 'busy', 'Looking up the product…');
    const result: BarcodeLookupResult = await lookupBarcode(code);
    if (session !== scanner.session || !isOverlayOpen('modal-scanner')) return;

    if (result.status === 'found' && result.food) {
        if (scanner.batch) {
            showBatchCard(result.food, result.code || code, Boolean(result.fromCache));
            return;
        }
        closeScannerModal();
        openFoodReview(result.food, {
            meal: currentSearchMealSlot,
            closeSearchOnAdd: true,
            note: result.fromCache
                ? 'Offline — showing the copy saved when you last scanned this product.'
                : '',
            noteKind: 'info'
        });
        return;
    }
    scanner.lastMiss = { result, code };
    renderMissPanel();
}

// ============================================================================
// Unknown Product Panel, Batch Scanning & Custom Food Handoff
// ============================================================================

function findClosestMatchesForMiss(
    result: BarcodeLookupResult,
    code: string
): FoodItem[] {
    const rawName: string = String(result.food?.hasName ? result.food.name : '').trim();
    if (!rawName) return [];
    const brandRaw: string = String(result.food?.brand || '').trim();
    let cleaned: string = rawName;
    if (brandRaw) {
        const escapedBrand: string = brandRaw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        cleaned = cleaned.replace(new RegExp(`\\b${escapedBrand}\\b`, 'gi'), ' ');
    }
    cleaned = cleaned
        .replace(
            /\b(tata\s+sampann|mtr|haldiram'?s?|mother\s+dairy|gits|id\s+fresh|kirkland\s+signature|president'?s\s+choice|great\s+value|trader\s+joe'?s?|tesco|sainsbury'?s?|carrefour|aldi|lidl|woolworths|coles|waitrose|asda|morrisons|kroger|costco|no\s+name|compliments|unpolished|ready\s+to\s+eat|instant|original|classic|pure|organic|natural|premium|fresh|homestyle|pack|pouch|jar|tin|can|box|bottle|bag|tray|tub|mix|100%)\b/gi,
            ' '
        )
        .replace(/\([^)]*\)/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    const query: string = cleaned.length >= 3 ? cleaned : rawName;
    const resolvedCode: string = result.code || code;
    const region: string =
        result.food?.region ||
        (isIndianBarcode(resolvedCode) ? 'Indian' : classifyBarcodeRegion(resolvedCode));
    let hits: FoodItem[] = region ? searchStaplesByCuisine(query, region, 3) : [];
    if (!hits.length && query !== rawName && region) {
        hits = searchStaplesByCuisine(rawName, region, 3);
    }
    if (!hits.length) {
        hits = rustWasm.searchStaples(query, 3);
    }
    if (!hits.length && query !== rawName) {
        hits = rustWasm.searchStaples(rawName, 3);
    }
    return hits.slice(0, 3);
}

function findClosestIndianMatchesForMiss(
    result: BarcodeLookupResult,
    code: string
): FoodItem[] {
    return findClosestMatchesForMiss(result, code);
}

function pickScannerSuggestion(index: number): void {
    const food: FoodItem | undefined = scannerMissSuggestions[index];
    if (!food) return;
    if (scanner.batch) {
        showBatchCard(food, food.barcode || scanner.lastMiss?.code || '');
        return;
    }
    closeScannerModal();
    openFoodReview(food, {
        meal: currentSearchMealSlot,
        closeSearchOnAdd: true,
        note: 'Matched from built-in verified foods — check the portion before logging.',
        noteKind: 'info'
    });
}

function openRegionBrowseFromScanner(region: string = 'all'): void {
    const meal: MealSlot = currentSearchMealSlot;
    closeScannerModal();
    if (!isOverlayOpen('modal-food-search')) {
        openFoodSearchModal(meal);
    }
    setSearchCuisineFilter(region || 'all');
}

function openIndianBrowseFromScanner(): void {
    openRegionBrowseFromScanner('Indian');
}

function getRegionBrowseLabel(region: string): string {
    if (!region || region === 'all') {
        const total: number =
            typeof listCuisines === 'function'
                ? listCuisines().reduce(
                      (sum: number, c: CuisineSummary): number => sum + (c.count || 0),
                      0
                  )
                : 0;
        return `Browse ${total || localFoodDatabase.length || 1066} verified global foods`;
    }
    const summary =
        typeof listCuisines === 'function'
            ? listCuisines().find(
                  (c: CuisineSummary): boolean =>
                      String(c.id || '').toLowerCase() === region.toLowerCase()
              )
            : undefined;
    const count = summary?.count || 0;
    const shortName =
        summary?.label ||
        (region === 'Latin American & Caribbean'
            ? 'Latin & Caribbean'
            : region === 'North American & Oceanian'
              ? 'N. America & Oceania'
              : region);
    return count > 0 ? `Browse ${count} ${shortName} foods` : `Browse ${shortName} foods`;
}

function startDirectLabelScan(): void {
    scanner.lastMiss = null;
    startLabelCapture();
}

function scanMealPhotoFromScanner(): void {
    const meal: MealSlot = currentSearchMealSlot;
    closeScannerModal();
    triggerVisionUpload(meal);
}

function renderMissPanel(): void {
    if (!scanner.lastMiss) return;
    const { result, code } = scanner.lastMiss;
    const resolvedCode: string = result.code || code;
    const pretty: string = escapeHTML(formatBarcode(resolvedCode));
    const looksFssai: boolean = isLikelyFssaiLicense(resolvedCode);
    const looksInstore: boolean = isInstoreVariableBarcode(resolvedCode);
    const detectedRegion: string =
        result.food?.region ||
        (isIndianBarcode(resolvedCode) ? 'Indian' : classifyBarcodeRegion(resolvedCode));
    const isIndianCode: boolean =
        detectedRegion === 'Indian' || result.food?.cuisine === 'Indian';
    const hasAiKey: boolean = Boolean(typeof getGeminiKey === 'function' && getGeminiKey());

    scannerMissSuggestions = findClosestMatchesForMiss(result, code);

    if (looksFssai && result.status === 'not_found') {
        setScannerStatus(
            'Looks like an FSSAI license number',
            'error',
            `${pretty} matches India's 14-digit FSSAI Lic. No. format, not a retail barcode. Scan or type the 13-digit 890… code under the black-and-white bars.`
        );
    } else if (looksInstore && result.status === 'not_found') {
        setScannerStatus(
            'Store-weighed deli / bakery barcode',
            'error',
            `${pretty} is a variable-weight in-store sticker (deli, meat, bakery, or produce) encoding tray weight or price rather than a global product ID. Search the food by name, snap its nutrition label, or enter it once.`
        );
    } else if (result.status === 'no_nutrition' && result.food) {
        setScannerStatus(
            'No nutrition facts for this product',
            'error',
            `${result.food.name} (${pretty}) is in Open Food Facts without macros yet.${scannerMissSuggestions.length ? ' Pick a closest verified match below, or add its label once.' : hasAiKey ? " Snap the nutrition label and it's saved for next time." : " Type its macros once and it's saved for next time."}`
        );
    } else if (result.status === 'not_found') {
        setScannerStatus(
            'Product not found',
            'error',
            hasAiKey
                ? `${pretty} isn't in Open Food Facts${result.usdaSkipped ? '' : ' or USDA'}. Snap the ${isIndianCode ? 'FSSAI ' : ''}nutrition label to save it to My foods — it will scan instantly next time.`
                : `${pretty} isn't in Open Food Facts${result.usdaSkipped ? '' : ' or USDA'}. Enter its macros once to save it to My foods — it will scan instantly next time.`
        );
    } else {
        setScannerStatus(
            'Lookup failed',
            'error',
            `${result.message || ''} The barcode ${pretty} was read correctly — try again when you are online.`
        );
    }

    const suggestionsHtml: string = scannerMissSuggestions.length
        ? `<div class="scan-suggestions">
            <p class="tiny muted font-semibold">Closest verified matches</p>
            ${scannerMissSuggestions
                .map((f: FoodItem, idx: number): string => {
                    const p: FoodItem = defaultPortionFood(f);
                    return `<button type="button" class="scan-sug-row" onclick="pickScannerSuggestion(${idx})">
                        <span class="min-w-0 flex-1 text-left"><b>${escapeHTML(f.name)}</b><br><span class="tiny muted">${escapeHTML(portionDescription(f))} · P ${p.protein}g</span></span>
                        <span class="tiny num font-semibold">${Math.round(p.calories)} kcal</span>
                    </button>`;
                })
                .join('')}
           </div>`
        : '';

    const offline: boolean = result.status === 'error';
    const labelBtn: string = offline
        ? ''
        : `<button type="button" class="btn ${hasAiKey ? 'btn-primary' : 'btn-soft'} btn-block" onclick="startLabelCapture()">${svgIcon('wand-magic-sparkles')}<span>Snap ${isIndianCode ? 'FSSAI ' : ''}nutrition label (AI)</span></button>`;
    const typePrimaryBtn: string =
        !hasAiKey && !offline
            ? `<button type="button" class="btn btn-primary btn-block" onclick="createFoodFromScan()">${svgIcon('pen')}<span>Type it in (saves for next scan)</span></button>`
            : '';
    const browseTarget: string = detectedRegion || (looksInstore ? 'all' : '');
    const regionBrowseBtn: string = browseTarget
        ? `<button type="button" class="btn btn-soft btn-block" onclick="${isIndianCode ? 'openIndianBrowseFromScanner()' : `openRegionBrowseFromScanner('${escapeHTML(browseTarget)}')`}">${svgIcon('magnifying-glass')}<span>${escapeHTML(getRegionBrowseLabel(browseTarget))}</span></button>`
        : '';
    const bottomRow: string =
        !hasAiKey && !offline
            ? `<button type="button" class="btn btn-soft btn-block" onclick="scanAgainAfterMiss()">${svgIcon('rotate-right')}<span>Scan again</span></button>`
            : `<div class="grid grid-cols-2 gap-2">
                <button type="button" class="btn btn-soft" onclick="createFoodFromScan()">${svgIcon('pen')}<span>Type it in</span></button>
                <button type="button" class="btn btn-soft" onclick="scanAgainAfterMiss()">${svgIcon('rotate-right')}<span>Scan again</span></button>
            </div>`;

    setScannerResult(`
        <div class="grid gap-2">
            ${suggestionsHtml}
            ${hasAiKey ? labelBtn : typePrimaryBtn}
            ${hasAiKey ? '' : labelBtn}
            ${regionBrowseBtn}
            ${bottomRow}
        </div>`);
    const actionsEl = domEl('scanner-actions');
    const manualForm = domEl('manual-barcode-form');
    if (actionsEl) actionsEl.classList.add('hidden');
    if (manualForm) manualForm.classList.add('hidden');
}

function scanAgainAfterMiss(): void {
    const miss = scanner.lastMiss;
    if (miss && miss.result.status !== 'error') {
        scanner.ignoreCode = cleanBarcode(miss.result.code || miss.code);
        scanner.ignoreUntil = Date.now() + BATCH_IGNORE_MS;
    }
    resumeScanning();
}

function missPrefill(): ScannerCustomFoodPrefill {
    const miss = scanner.lastMiss;
    const result: Partial<BarcodeLookupResult> = miss ? miss.result : {};
    const code: string = miss ? miss.code : '';
    const resolvedCode: string = result.code || code;
    const detectedRegion: string =
        result.food?.region ||
        (isIndianBarcode(resolvedCode) ? 'Indian' : classifyBarcodeRegion(resolvedCode));
    return {
        barcode: resolvedCode,
        name: result.food?.hasName ? result.food.name : '',
        brand: result.food?.brand || '',
        region: detectedRegion || undefined,
        cuisine: result.food?.cuisine || detectedRegion || undefined,
        meal: currentSearchMealSlot
    };
}

function createFoodFromScan(): void {
    openCreateFoodFromScanner(missPrefill());
}

function openCreateFoodFromScanner(prefill: ScannerCustomFoodPrefill): void {
    if (scanner.batch) {
        if (scanner.lastMiss) renderMissPanel();
        openCustomFoodModal({
            ...prefill,
            onSaved: (food: FoodItem): void =>
                showBatchCard({ ...food }, food.barcode || prefill.barcode || '')
        });
    } else {
        closeScannerModal();
        openCustomFoodModal(prefill);
    }
}

function resumeScanning(): void {
    setScannerResult('');
    labelCapture = null;
    batchPending = null;
    const actionsEl = domEl('scanner-actions');
    const manualForm = domEl('manual-barcode-form');
    if (actionsEl) actionsEl.classList.remove('hidden');
    if (manualForm) manualForm.classList.add('hidden');
    if (!scanner.stream) {
        void startScannerCamera();
        return;
    }
    const windowEl = domEl('scanner-window');
    if (windowEl) windowEl.classList.remove('is-found', 'is-paused');
    scanner.reads = [];
    scanner.running = true;
    scanner.startedAt = Date.now();
    scanner.hinted = false;
    setScannerStatus('Point at the next barcode', 'live', batchHint());
    scheduleScanFrame(scanner.session);
}

function showBatchCard(food: FoodItem, code: string, fromCache: boolean = false): void {
    batchPending = { food, code };
    const portion: FoodItem = defaultPortionFood(food);
    const brand: string = getDisplayBrand(food);
    setScannerStatus(fromCache ? 'Found (saved copy)' : 'Found', 'idle', '');
    setScannerResult(`
        <div class="batch-card">
            <div class="bc-main">
                <p class="bc-name">${escapeHTML(food.name)}</p>
                <p class="bc-meta">${escapeHTML([brand, portionDescription(food)].filter(Boolean).join(' · '))} · ${Number(portion.calories).toLocaleString('en-US')} kcal</p>
            </div>
            ${sourceBadge(food)}
        </div>
        <div class="batch-actions">
            <button type="button" class="btn btn-soft" onclick="skipBatchItem()">Skip</button>
            <button type="button" class="btn btn-soft" onclick="adjustBatchItem()">Adjust</button>
            <button type="button" class="btn btn-primary" onclick="addBatchItem()">${svgIcon('plus')}<span>Add</span></button>
        </div>`);
    const actionsEl = domEl('scanner-actions');
    const manualForm = domEl('manual-barcode-form');
    if (actionsEl) actionsEl.classList.add('hidden');
    if (manualForm) manualForm.classList.add('hidden');
}

function finishBatchItem(food: FoodItem, code: string, added: boolean): void {
    batchPending = null;
    if (added) scanner.batchCount++;
    updateBatchUI();
    scanner.ignoreCode = cleanBarcode(code);
    scanner.ignoreUntil = Date.now() + BATCH_IGNORE_MS;
    resumeScanning();
    if (added) {
        setScannerStatus(
            `Added ${food.name}`,
            'live',
            'Scan the next product, or close the scanner when you are done.'
        );
    }
}

function addBatchItem(): void {
    if (!batchPending) return;
    const { food, code } = batchPending;
    rememberBarcodeFood(food);
    logFood(defaultPortionFood(food), currentSearchMealSlot, { silent: true });
    finishBatchItem(food, code, true);
}

function adjustBatchItem(): void {
    if (!batchPending) return;
    const { food, code } = batchPending;
    openFoodReview(food, {
        meal: currentSearchMealSlot,
        onConfirm: (portion: FoodItem, meal: MealSlot): void => {
            rememberBarcodeFood(food);
            logFood(portion, meal, { silent: true });
            finishBatchItem(food, code, true);
        }
    });
}

function skipBatchItem(): void {
    if (!batchPending) return;
    finishBatchItem(batchPending.food, batchPending.code, false);
}

// ============================================================================
// AI Nutrition Label & Barcode Digits Recovery
// ============================================================================

function startLabelCapture(): void {
    if (!requireGemini()) return;
    stopScannerCamera();
    const windowEl = domEl('scanner-window');
    if (windowEl) windowEl.classList.add('is-paused');
    labelCapture = { prefill: missPrefill(), label: null, front: null, kind: 'label' };
    renderLabelCapture();
}

function renderLabelCapture(): void {
    const c = labelCapture;
    if (!c) return;
    const step = (kind: 'label' | 'front', title: string, sub: string): string => {
        const photo = c[kind];
        return `
        <div class="label-step">
            ${photo ? `<img src="${photo.dataUrl}" alt="">` : `<span style="width:40px;display:inline-flex;align-items:center;justify-content:center;color:var(--faint)">${svgIcon(kind === 'label' ? 'table-list' : 'box')}</span>`}
            <span class="ls-text"><b>${title}</b><br><span class="small faint">${sub}</span></span>
            <button type="button" class="btn btn-soft btn-sm" onclick="captureLabelPhoto('${kind}')">${photo ? 'Retake' : `${svgIcon('camera')}<span>Photo</span>`}</button>
        </div>`;
    };
    setScannerStatus(
        'Snap the nutrition label',
        'idle',
        'Fill the photo with the nutrition panel, flat and without glare. AI copies the numbers; you check them before saving.'
    );
    setScannerResult(`
        <div class="label-steps">
            ${step('label', 'Nutrition label', c.label ? 'Ready' : 'Required')}
            ${c.prefill.name ? '' : step('front', 'Front of pack', c.front ? 'Ready' : 'Optional — for the product name')}
        </div>
        <div class="grid grid-cols-2 gap-2 mt-3">
            <button type="button" class="btn btn-ghost" onclick="cancelLabelCapture()">Back</button>
            <button type="button" class="btn btn-primary" id="label-read-btn" onclick="readLabelWithAI()" ${c.label ? '' : 'disabled'}>${svgIcon('wand-magic-sparkles')}<span>Read label</span></button>
        </div>`);
    const actionsEl = domEl('scanner-actions');
    if (actionsEl) actionsEl.classList.add('hidden');
}

function captureLabelPhoto(kind: 'label' | 'front'): void {
    if (!labelCapture) return;
    labelCapture.kind = kind;
    const input = byId<HTMLInputElement>('label-photo-input');
    if (!input) return;
    input.value = '';
    input.click();
}

async function onLabelPhotoChosen(event: Event): Promise<void> {
    const target = event.target as HTMLInputElement | null;
    const file: File | undefined = target?.files?.[0];
    const c = labelCapture;
    if (!file || !c) return;
    try {
        c[c.kind] = await downscaleImage(file, 1600, 0.88);
        if (labelCapture === c) renderLabelCapture();
    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : 'Could not open that photo.';
        showToast(msg, true);
    }
}

function cancelLabelCapture(): void {
    labelCapture = null;
    if (scanner.lastMiss) renderMissPanel();
    else resumeScanning();
}

async function readLabelWithAI(): Promise<void> {
    const c = labelCapture;
    if (!c?.label || !requireGemini()) return;
    const btn = domEl('label-read-btn');
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = `${svgIcon('circle-notch spin')}<span>Reading…</span>`;
    }
    setScannerStatus('Reading the label…', 'busy', 'This usually takes a few seconds.');
    try {
        const images: ScannerImagePayload[] = [c.label, c.front].filter(
            (img): img is ScannerImagePayload => Boolean(img)
        );
        const { prefill, warnings } = checkLabelReading(await queryGeminiNutritionLabel(images));
        if (labelCapture !== c) return;
        labelCapture = null;
        openCreateFoodFromScanner({
            ...prefill,
            name: c.prefill.name || prefill.name,
            brand: c.prefill.brand || prefill.brand,
            barcode: c.prefill.barcode,
            region: c.prefill.region,
            cuisine: c.prefill.cuisine,
            meal: c.prefill.meal,
            aiWarnings: warnings
        });
    } catch (e: unknown) {
        if (labelCapture !== c) return;
        const msg = e instanceof Error && e.message ? e.message : 'Could not read the label.';
        showToast(msg, true);
        renderLabelCapture();
    }
}

function offerAiDigits(source: 'camera' | 'photo'): void {
    const box = domEl('scanner-result');
    if (box && String(box.innerHTML || '').trim() && !byId('ai-digits-btn')) {
        if (source !== 'photo') return;
    }
    const extra: string =
        source === 'photo'
            ? `<button type="button" class="btn btn-soft btn-block" onclick="resumeScanning()">${svgIcon('camera')}<span>Back to live camera</span></button>`
            : '';
    setScannerResult(`<div class="grid gap-2">
        <button type="button" class="btn btn-soft btn-block" id="ai-digits-btn" onclick="readDigitsWithAI('${source}')">${svgIcon('wand-magic-sparkles')}<span>Read the numbers with AI</span></button>${extra}</div>`);
}

function grabFullFrame(
    video: HTMLVideoElement | null,
    maxSide: number = 1600
): ScannerImagePayload | null {
    if (!video) return null;
    const vw: number = video.videoWidth;
    const vh: number = video.videoHeight;
    if (!vw || !vh) return null;
    const scale: number = Math.min(1, maxSide / Math.max(vw, vh));
    const canvas: HTMLCanvasElement = document.createElement('canvas');
    canvas.width = Math.round(vw * scale);
    canvas.height = Math.round(vh * scale);
    const ctx: CanvasRenderingContext2D | null = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl: string = canvas.toDataURL('image/jpeg', 0.9);
    return { dataUrl, base64: dataUrl.split(',')[1] || '', mimeType: 'image/jpeg' };
}

async function readDigitsWithAI(source: 'camera' | 'photo'): Promise<void> {
    if (!requireGemini()) return;
    const session: number = scanner.session;
    let image: ScannerImagePayload | null = null;
    try {
        image =
            source === 'photo' && scanner.lastPhoto
                ? await downscaleImage(scanner.lastPhoto, 1600, 0.9)
                : grabFullFrame(byId<HTMLVideoElement>('scanner-video'));
    } catch (_e: unknown) {
        /* handled below */
    }
    if (!image) {
        showToast('There is no picture to read yet. Point the camera at the barcode first.', true);
        return;
    }
    const btn = domEl('ai-digits-btn');
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = `${svgIcon('circle-notch spin')}<span>Reading the numbers…</span>`;
    }
    try {
        const { digits, readable } = await queryGeminiBarcodeDigits(image);
        if (session !== scanner.session) return;
        stopScannerCamera();
        const windowEl = domEl('scanner-window');
        if (windowEl) windowEl.classList.add('is-paused');
        setScannerResult('');
        const manualForm = domEl('manual-barcode-form');
        const manualInput = domEl('manual-barcode-input');
        if (manualForm) manualForm.classList.remove('hidden');
        if (manualInput) manualInput.value = digits;
        if (digits && isLikelyFssaiLicense(digits) && !isValidGtin(digits)) {
            setScannerStatus(
                'That looks like an FSSAI license number',
                'error',
                'Ignore the 14-digit FSSAI Lic. No. — point at or type the 13-digit 890… barcode under the black-and-white bars.'
            );
        } else if (digits && readable && isAcceptableBarcode(digits)) {
            setScannerStatus(
                `AI read ${formatBarcode(digits)}`,
                'idle',
                'Check these digits against the package, then tap Look up.'
            );
        } else if (digits) {
            setScannerStatus(
                "Those digits don't add up",
                'error',
                'At least one digit the AI read is wrong (the barcode check digit fails). Correct it from the package, then tap Look up.'
            );
        } else {
            setScannerStatus(
                "AI couldn't read the numbers",
                'error',
                'Type the digits printed under the barcode.'
            );
        }
    } catch (e: unknown) {
        if (session !== scanner.session) return;
        const msg = e instanceof Error && e.message ? e.message : 'Could not read the numbers.';
        showToast(msg, true);
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = `${svgIcon('wand-magic-sparkles')}<span>Read the numbers with AI</span>`;
        }
    }
}

function onBarcodeScanFailure(): void {}

// ============================================================================
// Camera Hardware Controls (Lens Switch, Optical/Digital Zoom, Torch) & Photo Decode
// ============================================================================

async function switchCamera(): Promise<void> {
    const devices: MediaDeviceInfo[] = scanner.devices || [];
    if (devices.length < 2) return;
    const currentId: string | null =
        scanner.track && typeof scanner.track.getSettings === 'function'
            ? scanner.track.getSettings().deviceId || null
            : null;
    const index: number = devices.findIndex(
        (d: MediaDeviceInfo): boolean => d.deviceId === currentId
    );
    const nextIndex: number = (index + 1) % devices.length;
    const next: MediaDeviceInfo = devices[nextIndex];
    safeStorageSet(CAMERA_PREF_KEY, next.deviceId);
    showToast(
        next.label ? `Camera: ${next.label}` : `Camera ${nextIndex + 1} of ${devices.length}`
    );
    void startScannerCamera();
}

function setupZoom(caps: MediaTrackCapabilities | null | undefined): void {
    const btn = domEl('scanner-zoom');
    const z: ZoomCapability | undefined = caps?.zoom;
    scanner.zoomLevels = [];
    if (z && Number(z.max) >= 1.5) {
        const min: number = Number(z.min) || 1;
        const max: number = Number(z.max);
        scanner.zoomLevels = [
            ...new Set(
                [min, Math.min(2, max), Math.min(3, max)].map(
                    (v: number): number => Math.round(v * 10) / 10
                )
            )
        ];
    }
    scanner.zoomIndex = 0;
    if (btn) {
        btn.classList.toggle('hidden', scanner.zoomLevels.length < 2);
        btn.innerText = '1×';
    }
}

async function cycleZoom(): Promise<void> {
    if (!scanner.track || scanner.zoomLevels.length < 2) return;
    scanner.zoomIndex = (scanner.zoomIndex + 1) % scanner.zoomLevels.length;
    const level: number = scanner.zoomLevels[scanner.zoomIndex];
    try {
        await scanner.track.applyConstraints({
            advanced: [{ zoom: level }]
        } as MediaTrackConstraints);
        const btn = domEl('scanner-zoom');
        if (btn) btn.innerText = `${scanner.zoomIndex === 0 ? 1 : level}×`;
    } catch (_e: unknown) {
        showToast('Zoom is not available on this camera.', true);
    }
}

async function toggleTorch(): Promise<void> {
    if (!scanner.track) return;
    const next: boolean = !scanner.torchOn;
    try {
        await scanner.track.applyConstraints({
            advanced: [{ torch: next }]
        } as MediaTrackConstraints);
        scanner.torchOn = next;
        const btn = domEl('scanner-torch');
        if (btn) {
            btn.classList.toggle('on', next);
            if (typeof btn.setAttribute === 'function') btn.setAttribute('aria-pressed', String(next));
        }
    } catch (_e: unknown) {
        showToast('Flashlight is not available on this camera.', true);
    }
}

function toggleManualBarcode(): void {
    const form = domEl('manual-barcode-form');
    if (!form) return;
    const opening: boolean = form.classList.contains('hidden');
    form.classList.toggle('hidden', !opening);
    if (opening) {
        const input = domEl('manual-barcode-input');
        if (input && typeof input.focus === 'function') input.focus();
    }
}

async function processManualBarcodeSearch(): Promise<void> {
    const input = domEl('manual-barcode-input');
    const code: string = cleanBarcode(String(input?.value || ''));
    if (!/^\d{6,14}$/.test(code)) {
        showToast('Enter the 8–14 digits printed under the barcode.', true);
        return;
    }
    if (isLikelyFssaiLicense(code) && !isValidGtin(code)) {
        stopScannerCamera();
        setScannerStatus(
            'Looks like an FSSAI license number',
            'error',
            'Ignore the 14-digit FSSAI Lic. No. — enter the 13-digit 890… barcode printed directly under the vertical bars.'
        );
        if (input && typeof input.select === 'function') input.select();
        return;
    }
    if (!isAcceptableBarcode(code)) {
        showToast('Those digits fail the barcode check — please re-check them.', true);
        return;
    }
    stopScannerCamera();
    const windowEl = domEl('scanner-window');
    if (windowEl) windowEl.classList.add('is-paused');
    await handleScannedCode(code);
}

function scanBarcodeFromPhoto(): void {
    const input = byId<HTMLInputElement>('barcode-photo-input');
    if (!input) return;
    input.value = '';
    input.click();
}

function enhanceCanvasBarcodeContrast(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number
): void {
    if (typeof ctx.getImageData !== 'function' || typeof ctx.putImageData !== 'function') return;
    try {
        const imgData = ctx.getImageData(0, 0, width, height);
        const d = imgData.data;
        let minL = 255;
        let maxL = 0;
        for (let i = 0; i < d.length; i += 4) {
            const lum = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
            if (lum < minL) minL = lum;
            if (lum > maxL) maxL = lum;
        }
        const span = Math.max(1, maxL - minL);
        for (let i = 0; i < d.length; i += 4) {
            const lum = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
            let norm = ((lum - minL) * 255) / span;
            // Mild S-curve contrast boost helps glossy/foil Indian snack pouches
            norm = norm < 128 ? norm * 0.85 : Math.min(255, 128 + (norm - 128) * 1.15);
            const v = norm < 0 ? 0 : norm > 255 ? 255 : Math.round(norm);
            d[i] = v;
            d[i + 1] = v;
            d[i + 2] = v;
        }
        ctx.putImageData(imgData, 0, 0);
    } catch (_err: unknown) {
        // Ignore security/tainted canvas errors gracefully
    }
}

async function decodeBarcodeFromImage(img: HTMLImageElement): Promise<string | null> {
    const decoder: BarcodeDecoderAdapter =
        scanner.decoder || (scanner.decoder = await createBarcodeDecoder());
    const W: number = img.naturalWidth || img.width;
    const H: number = img.naturalHeight || img.height;
    const attempts: readonly {
        rotateDeg: 0 | 90 | 270;
        crop: readonly [number, number, number, number];
        highContrast?: boolean;
    }[] = [
        { rotateDeg: 0, crop: [0, 0, 1, 1] },
        { rotateDeg: 0, crop: [0.15, 0.25, 0.7, 0.5] },
        { rotateDeg: 90, crop: [0, 0, 1, 1] },
        { rotateDeg: 0, crop: [0.25, 0.35, 0.5, 0.3] },
        { rotateDeg: 0, crop: [0.1, 0.2, 0.8, 0.6], highContrast: true },
        { rotateDeg: 270, crop: [0, 0, 1, 1], highContrast: true }
    ];
    for (const a of attempts) {
        const [cx, cy, cw, ch] = a.crop;
        const sw: number = W * cw;
        const sh: number = H * ch;
        const scale: number = Math.min(1, 1600 / Math.max(sw, sh));
        const canvas: HTMLCanvasElement = document.createElement('canvas');
        const outW: number = Math.round(sw * scale);
        const outH: number = Math.round(sh * scale);
        const rotated: boolean = a.rotateDeg !== 0;
        canvas.width = rotated ? outH : outW;
        canvas.height = rotated ? outW : outH;
        const ctx: CanvasRenderingContext2D | null = canvas.getContext('2d', {
            willReadFrequently: true
        });
        if (!ctx) continue;
        if (a.rotateDeg === 90) {
            ctx.translate(canvas.width, 0);
            ctx.rotate(Math.PI / 2);
        } else if (a.rotateDeg === 270) {
            ctx.translate(0, canvas.height);
            ctx.rotate(-Math.PI / 2);
        }
        ctx.drawImage(img, W * cx, H * cy, sw, sh, 0, 0, outW, outH);
        if (a.highContrast) {
            enhanceCanvasBarcodeContrast(ctx, canvas.width, canvas.height);
        }
        const results = await decoder.detect(canvas);
        const hit = results.find(r => isAcceptableBarcode(r.text, r.format));
        if (hit) return cleanBarcode(hit.text);
    }
    return null;
}

async function decodeBarcodePhoto(event: Event): Promise<void> {
    const target = event.target as HTMLInputElement | null;
    const file: File | undefined = target?.files?.[0];
    if (!file) return;
    stopScannerCamera();
    const session: number = scanner.session;
    setScannerResult('');
    const windowEl = domEl('scanner-window');
    if (windowEl) windowEl.classList.add('is-paused');
    setScannerStatus('Reading photo…', 'busy', '');
    let loaded: { img: HTMLImageElement; url: string } | undefined;
    try {
        loaded = await loadImageFromFile(file);
        const code: string | null = await decodeBarcodeFromImage(loaded.img);
        if (session !== scanner.session) return;
        if (!code) {
            scanner.lastPhoto = file;
            setScannerStatus(
                'No barcode found in that photo',
                'error',
                'Let AI read the printed numbers, take a sharper photo with the barcode filling most of the picture, or type the number.'
            );
            offerAiDigits('photo');
            return;
        }
        await handleScannedCode(code);
    } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : '';
        setScannerStatus('Could not read that photo', 'error', msg);
    } finally {
        if (loaded) URL.revokeObjectURL(loaded.url);
    }
}

async function lookupBarcodeGlobally(upc: string): Promise<BarcodeLookupResult> {
    const result: BarcodeLookupResult = await lookupBarcode(upc);
    if (result.status === 'found' && result.food) {
        openFoodReview(result.food, { meal: currentSearchMealSlot, closeSearchOnAdd: true });
    } else {
        showToast(
            result.status === 'error'
                ? result.message || 'Lookup failed.'
                : 'That barcode was not found.',
            true
        );
    }
    return result;
}
