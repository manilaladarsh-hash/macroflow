// MacroFlow v3.0 — Strict TypeScript Domain, Wasm & UI Type Contracts
// Paired with the Rust WebAssembly core engine (`crates/macroflow-core`).
// Compiled via `tsconfig.json` (`"outFile": "dist/app.js"`, shared global scope — no ES module syntax).

interface MacroFlowConfig {
    geminiApiKey?: string;
    geminiModel?: string;
    usdaApiKey?: string;
}

interface ZoomCapability {
    min?: number;
    max?: number;
    step?: number;
}

interface MediaTrackConstraintSet {
    focusMode?: ConstrainDOMString | string;
    zoom?: ConstrainDouble | number;
    torch?: ConstrainBoolean | boolean;
}

interface MediaTrackCapabilities {
    torch?: boolean;
    zoom?: ZoomCapability;
    focusMode?: string[];
}

interface BarcodeDetectedItem {
    rawValue: string;
    format: string;
}

interface BarcodeDetectorInstance {
    detect(source: ImageBitmapSource): Promise<BarcodeDetectedItem[]>;
}

interface BarcodeDetectorConstructor {
    new (options?: { formats?: string[] }): BarcodeDetectorInstance;
    getSupportedFormats(): Promise<string[]>;
}

interface BarcodeDetectionAPIGlobal {
    BarcodeDetector: BarcodeDetectorConstructor;
}

interface FflateFilterFile {
    name: string;
    size: number;
    originalSize: number;
    compression: number;
}

interface FflateGlobal {
    unzipSync(
        data: Uint8Array,
        opts?: { filter?: (file: FflateFilterFile) => boolean }
    ): Record<string, Uint8Array>;
}

interface Window {
    MACROFLOW_CONFIG?: MacroFlowConfig;
    ZXing?: any;
    BarcodeDetector?: BarcodeDetectorConstructor;
    BarcodeDetectorPolyfill?: BarcodeDetectorConstructor;
    BarcodeDetectionAPI?: BarcodeDetectionAPIGlobal;
    fflate?: FflateGlobal;
}

type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snacks';
type WeightUnit = 'lbs' | 'kg';
type Sex = 'male' | 'female';
type ActivityLevel =
    | 'sedentary'
    | 'light'
    | 'moderate'
    | 'very'
    | 'extreme'
    | 'active'
    | 'very_active';
type GoalType =
    | 'aggressive'
    | 'moderate_loss'
    | 'recomp'
    | 'mild_cut'
    | 'maintenance'
    | 'reverse_diet'
    | 'slow_bulk'
    | 'lean_bulk'
    | 'bulk'
    | 'aggressive_bulk'
    | 'cut'
    | 'maintain';
type DietStyle = 'balanced' | 'high_protein' | 'low_carb' | 'keto' | 'plant_forward';
type ThemePreference = 'system' | 'light' | 'dark';
type CarbDisplayMode = 'total' | 'net';
type CalorieDisplayMode = 'consumed' | 'remaining';

interface FastRecord {
    startDate: string;
    endDate: string;
    targetHours: number;
    completedHours: number;
    goalReached?: boolean;
}

interface FastingState {
    isFasting: boolean;
    startDate: string | null;
    targetHours: number;
    history?: FastRecord[];
}

interface MacroTargets {
    calories: number;
    protein: number;
    carbs: number;
    fats: number;
    fiber: number;
    sugarMax: number;
    saturatedFatMax: number;
    water: number;
    vita: number;
    vitd: number;
    vite: number;
    vitk: number;
    vitc: number;
    thiamin: number;
    riboflavin: number;
    niacin: number;
    pantothenic: number;
    vitb6: number;
    biotin: number;
    folate: number;
    vitb12: number;
    calcium: number;
    iron: number;
    magnesium: number;
    phosphorus: number;
    zinc: number;
    copper: number;
    manganese: number;
    selenium: number;
    iodine: number;
    chromium: number;
    molybdenum: number;
    potassium: number;
    sodium: number;
    [key: string]: number;
}

interface BodyProfile {
    sex: Sex;
    age: number;
    heightFt: number;
    heightIn: number;
    heightCm?: number;
    weight: number; // Stored in lbs for backward compatibility with tests/setup.test.cjs
    unit: WeightUnit;
    heightUnit?: 'cm' | 'ft';
    tapeUnit?: 'cm' | 'in';
    activityLevel: string;
    goal: string;
    dietStyle?: DietStyle;
}

type MicronutrientMap = Record<string, number>;

interface FoodItem {
    id?: string;
    name: string;
    brand?: string;
    calories: number;
    protein: number;
    carbs: number;
    fats: number;
    fiber?: number;
    sugar?: number;
    addedSugar?: number;
    saturatedFat?: number;
    netCarbs?: number;
    servingSize: number;
    servingUnit: string;
    servingQuantity?: number;
    servingLabel?: string;
    store?: string;
    type?: string;
    cuisine?: string;
    region?: string;
    aliases?: string[];
    source?: string;
    sourceUrl?: string;
    barcode?: string;
    imageUrl?: string;
    micros?: MicronutrientMap;
    portionBase?: Record<string, any>;
    catalogKey?: string;
    missingNutrition?: boolean;
    hasName?: boolean;
    aiWarnings?: string[];
    timestamp?: string;
    loggedAt?: string;
    cachedAt?: number;
    recurringId?: string;
}

type RecurringSchedule = 'daily' | 'weekdays' | 'weekends' | 'training' | 'rest';

interface RecurringItem {
    id: string;
    food: FoodItem;
    meal: MealSlot;
    schedule: RecurringSchedule;
    enabled: boolean;
    startDate: string;
    createdAt: number;
}

interface ExerciseEntry {
    id: string;
    name: string;
    calories: number;
    minutes?: number | null;
    source?: string;
}

interface DayMeals {
    breakfast?: FoodItem[];
    lunch?: FoodItem[];
    dinner?: FoodItem[];
    snacks?: FoodItem[];
    [key: string]: FoodItem[] | undefined;
}

type DayType = 'standard' | 'training' | 'rest' | 'refeed';

interface CaffeineEntry {
    id: string;
    name: string;
    mg: number;
    time: string;
    timestamp?: string;
}

interface DayLog {
    /** External Health Connect water already included in water (liters). */
    healthConnectWaterMl?: number;
    /** Unattributed water from a pre-v85 Health Connect sync, excluded from exports. */
    legacyWaterMl?: number;
    meals: DayMeals;
    water: number;
    caffeine?: CaffeineEntry[];
    exercise?: ExerciseEntry[];
    dayType?: DayType;
    notes?: string;
    feelingTags?: string[];
    skippedRecurringIds?: string[];
}

interface MealPlan {
    id: string;
    revision: number;
    foods: FoodItem[];
}

type MealPlans = Record<string, Partial<Record<MealSlot, MealPlan>>>;

interface DayTemplate {
    id: string;
    name: string;
    dayType?: DayType;
    meals: DayMeals;
    createdAt: number;
    lastUsedAt?: number;
}

type GroceryCategory = 'produce' | 'protein' | 'dairy' | 'grains' | 'pantry' | 'other';

interface GroceryItem {
    id: string;
    name: string;
    amountText: string;
    category: GroceryCategory;
    checked: boolean;
    custom?: boolean;
    plannedQuantity?: number;
    ingredientKey?: string;
}

interface AppleHealthWritePayload {
    app: string;
    version: number;
    date: string;
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber: number;
    sugar: number;
    saturatedFat: number;
    sodiumMg: number;
    waterMl: number;
    itemCount: number;
}

interface ActivityRecord {
    basalKcal?: number;
    steps?: number;
    caloriesOut?: number;
    caloriesOutEstimated?: boolean;
    bodyFat?: number;
    source?: string;
}

interface WeightRecord {
    date: string;
    value: number;
    unit: WeightUnit;
    source?: string;
}

interface StrengthRecord {
    date: string;
    rating: number;
    notes: string;
}

interface BodyMeasurementRecord {
    date: string;
    unit: 'cm' | 'in';
    waist?: number;
    neck?: number;
    hip?: number;
    chest?: number;
    arm?: number;
    bodyFatPct?: number | null;
    whtr?: number | null;
}

interface FoodFrequencyEntry {
    count: number;
    meals: string[];
    food: FoodItem;
    lastLogged?: number;
    lastUsed?: string;
    lastUsedAt?: number;
}

interface SavedMeal {
    id: string;
    name: string;
    items: FoodItem[];
    servings?: number;
    cookedWeightG?: number;
    createdAt?: number;
    updatedAt?: number;
    lastUsedAt?: number;
}

interface HealthCounts {
    steps: number;
    calories: number;
    weight: number;
    bodyFat?: number;
    water?: number;
}

interface HealthSyncRecord {
    waterSourcesTracked?: boolean;
    at: string;
    from: string | null;
    to: string | null;
    counts: HealthCounts;
    origin?: string | null;
    caloriesKind?: string | null;
    files?: number | string[];
}

type QuickLogFilterMode = 'all' | 'frequent' | 'recent' | 'favorites' | 'saved';

interface ReminderSettings {
    enabled: boolean;
    breakfast: boolean;
    lunch: boolean;
    dinner: boolean;
    water: boolean;
    breakfastHour?: number;
    breakfastMinute?: number;
    lunchHour?: number;
    lunchMinute?: number;
    dinnerHour?: number;
    dinnerMinute?: number;
    waterHour?: number;
    waterMinute?: number;
}

type HealthConnectSdkAvailability = 'AVAILABLE' | 'UPDATE_REQUIRED' | 'UNAVAILABLE' | 'WEB_PREVIEW';

interface AndroidHealthConnectStatus {
    available: boolean;
    sdkStatus: HealthConnectSdkAvailability;
    grantedPermissions: string[];
    missingPermissions: string[];
    hasReadAccess: boolean;
    hasWriteAccess: boolean;
}

interface AndroidHealthConnectDayEntry {
    date: string;
    steps?: number;
    active?: number;
    resting?: number;
    total?: number;
    weightKg?: number;
    bodyFat?: number;
    waterMl?: number;
}

interface AndroidHealthConnectSyncResponse {
    waterFrom?: string;
    waterThrough?: string;
    days: AndroidHealthConnectDayEntry[];
    from?: string | null;
    to?: string | null;
}

interface AndroidHealthConnectWriteResponse {
    writtenNutrition: boolean;
    writtenHydration: boolean;
    recordId?: string;
    date: string;
}

interface LiftEntry {
    id: string;
    date: string;
    lift: string;
    weight: number;
    unit: WeightUnit;
    reps: number;
    notes?: string;
}

interface AppSettings {
    exerciseAddsToGoal?: boolean;
    theme?: ThemePreference;
    carbMode?: CarbDisplayMode;
    showWaterTracker?: boolean;
    insightsCustomMode?: boolean;
    insightsCustomStart?: string | null;
    insightsCustomEnd?: string | null;
    lastCoachingCheckIn?: string | null;
    coachingDismissedFor?: string | null;
    healthConnectAutoSync?: boolean;
    reminders?: ReminderSettings;
    caffeineLimitMg?: number;
    bedtime?: string;
    goalPacePct?: number;
    goalTargetDate?: string | null;
    goalRefeedDays?: number;
}

interface GameState {
    /** Badge id → local date key (YYYY-MM-DD) it was unlocked on. Badges are permanent. */
    badges: Record<string, string>;
    /** True once the silent first-run pass has recorded already-earned badges. */
    seeded: boolean;
}

interface AppState {
    fasting: FastingState;
    multiAddEnabled: boolean;
    targets: MacroTargets;
    currentDate: string;
    dailyLogs: Record<string, DayLog>;
    mealPlans?: MealPlans;
    myBowls?: Record<string, number>;
    bodyProfile: BodyProfile;
    weightHistory: WeightRecord[];
    weighInFrequency: number;
    strengthHistory: StrengthRecord[];
    liftHistory?: LiftEntry[];
    measurementHistory?: BodyMeasurementRecord[];
    foodFrequency: Record<string, FoodFrequencyEntry>;
    customPacks: FoodItem[];
    savedMeals?: SavedMeal[];
    dayTemplates?: DayTemplate[];
    groceryList?: GroceryItem[];
    recurringItems?: RecurringItem[];
    favoriteFoods?: FoodItem[];
    barcodeCache?: Record<string, FoodItem>;
    activity?: Record<string, ActivityRecord>;
    settings?: AppSettings;
    lastHealthImport?: HealthSyncRecord | null;
    lastHealthSync?: HealthSyncRecord | null;
    onboarded?: boolean;
    healthBannerDismissed?: boolean;
    goalWeight?: number | null;
    bestStreak?: number;
    game?: GameState;
    activeTab: string;
    calorieDisplayMode: CalorieDisplayMode;
    expandedMeals: Record<string, boolean>;
    progressRange: number;
    progressSubTab: string;
    insightsRange?: number;
}

interface MicronutrientDefinition {
    id: string;
    name: string;
    unit: string;
    category: string;
    targetKey: string;
    color: string;
    isLimit?: boolean;
}

interface PortionOption {
    id: string;
    label: string;
    size: number;
    defaultAmount: number;
    step: number;
    unit?: string;
}

interface SmartSearchQuery {
    original: string;
    normalized: string;
    inferredStore: string;
}

interface CuisineSummary {
    id: string;
    label: string;
    count: number;
}

interface LocalSearchOptions {
    includeStaples?: boolean;
    includeCustom?: boolean;
    cuisine?: string;
    limit?: number;
}

interface LabelReadingInput {
    readable?: boolean;
    name?: string;
    brand?: string;
    basis?: string;
    servingSize?: number;
    servingUnit?: string;
    servingLabel?: string;
    calories?: number;
    energyKcal?: number | null;
    energyKj?: number | null;
    kilojoules?: number | null;
    kj?: number | null;
    protein?: number;
    carbs?: number;
    carbohydrates?: number | null;
    fats?: number;
    totalFat?: number | null;
    fiber?: number | null;
    fibre?: number | null;
    dietaryFibre?: number | null;
    sugar?: number | null;
    totalSugars?: number | null;
    addedSugar?: number | null;
    saturatedFat?: number | null;
    sodiumMg?: number | null;
    saltG?: number | null;
    salt?: number | null;
    potassiumMg?: number | null;
    calciumMg?: number | null;
    ironMg?: number | null;
    vitaminDMcg?: number | null;
}

interface LabelReadingResult {
    prefill: FoodItem;
    warnings: string[];
}

interface TargetCalculationInput {
    sex: string;
    age: number;
    heightCm: number;
    weightLbs: number;
    activity: string;
    goal: string;
    dietStyle?: string;
}

interface TargetCalculationOutput {
    bmr: number;
    tdee: number;
    calories: number;
    protein: number;
    carbs: number;
    fats: number;
    fiber?: number;
    netCarbs?: number;
    sugarMax?: number;
    saturatedFatMax?: number;
    dietStyle?: string;
}

interface AdaptiveSeriesPoint {
    date: string;
    tdee: number;
    trendWeightKg: number;
    intake: number;
}

interface AdaptiveWeightPoint {
    date: string;
    value?: number;
    kg?: number;
    weightKg?: number;
}

interface AdaptiveIntakePoint {
    date: string;
    calories?: number;
    kcal?: number;
    intake?: number;
}

interface AdaptiveExpenditureInput {
    weights?: AdaptiveWeightPoint[];
    intakes?: AdaptiveIntakePoint[];
    intake?: AdaptiveIntakePoint[];
    days?: AdaptiveIntakePoint[];
    dailyIntake?: Record<string, number> | AdaptiveIntakePoint[];
    baselineTdee?: number;
    sex?: string;
    age?: number;
    heightCm?: number;
    weightKg?: number;
    weightLbs?: number;
    activity?: string;
    goal?: string;
    dietStyle?: string;
    currentCalories?: number;
    today?: string;
    windowDays?: number;
    lastCheckIn?: string | null;
}

type CoachingConfidence = 'calibrating' | 'insufficient' | 'low' | 'medium' | 'high' | (string & {});

interface AdaptiveRecommendedTargets {
    calories: number;
    protein: number;
    carbs: number;
    fats: number;
    fiber?: number;
    netCarbs?: number;
    sugarMax?: number;
    saturatedFatMax?: number;
    bmr?: number;
    tdee?: number;
    deltaCalories?: number;
    dietStyle?: string;
}

interface AdaptiveExpenditureOutput {
    estimatedTdee: number;
    baselineTdee: number;
    deltaFromBaseline: number;
    confidence: CoachingConfidence;
    confidenceScore: number;
    loggedDays: number;
    partialDaysSkipped: number;
    weighInCount: number;
    spanDays: number;
    weeklyRateKg: number;
    checkInReady: boolean;
    recommended: AdaptiveRecommendedTargets;
    series: AdaptiveSeriesPoint[];
}

interface ChartSegment {
    value: number;
    color: string;
}

interface BarChartBar {
    key: string;
    label: string;
    title?: string;
    segments: ChartSegment[];
    selected?: boolean;
}

interface ChartOverlayLine {
    values: (number | null | undefined)[];
    color: string;
    width?: number;
}

interface BarChartOptions {
    width: number;
    height?: number;
    bars: BarChartBar[];
    goal?: number | null;
    goalLabel?: string;
    lines?: ChartOverlayLine[];
    onTap?: string;
    fmt?: (n: number) => string;
}

interface PairBarChartItem {
    key: string;
    label: string;
    title?: string;
    a: number;
    b: number;
    selected?: boolean;
}

interface PairBarChartOptions {
    width: number;
    height?: number;
    items: PairBarChartItem[];
    colors: [string, string] | string[];
    onTap?: string;
    fmt?: (n: number) => string;
}

interface LineChartPoint {
    date?: string;
    key?: string;
    label?: string;
    title?: string;
    value: number;
    trend?: number | null;
    secondary?: number | null;
}

interface LineChartOptions {
    width: number;
    height?: number;
    points: LineChartPoint[];
    goal?: number | null;
    goalLabel?: string;
    color?: string;
    dotColor?: string;
    trendColor?: string;
    secondaryColor?: string;
    fill?: boolean;
    showDots?: boolean;
    decimals?: number;
    unit?: string;
    minY?: number | null;
    maxY?: number | null;
    startLabel?: string;
    endLabel?: string;
    onTap?: string;
    fmtKind?: string;
    fmt?: (n: number) => string;
}

interface DonutPart {
    value: number;
    color: string;
}

interface RingStrokeMetrics {
    dasharray: string;
    dashoffset: string;
    opacity: string;
    lapDashoffset: string;
    lapOpacity: string;
}

interface StreakMetrics {
    current: number;
    best: number;
}

interface WeeklyReportSummary {
    daysLogged: number;
    days: number;
    avgCalories: number | null;
    avgGoal?: number;
    avgProtein: number | null;
    avgCarbs?: number | null;
    avgFats?: number | null;
    avgFiber?: number | null;
    onTarget: number;
    proteinHit?: number;
    avgSteps: number | null;
    avgBalance: number | null;
    balanceDays?: number;
    totalExercise?: number;
}

interface HealthFieldClassification {
    metric: 'steps' | 'calories' | 'weight' | 'bodyFat';
    kind?: 'active' | 'total' | null;
    unit?: 'kg' | 'lbs' | null;
}

interface ShortcutValueParsed {
    value: number;
    unit: string;
}

interface ShortcutLineParsed {
    metric: string;
    date: string;
    dateStr?: string;
    value: number;
}

interface ShortcutReportOptions {
    requireHeader?: boolean;
    tzOffsetMinutes?: number;
    monthFirst?: boolean;
    today?: string;
    weightUnit?: string;
}

interface ShortcutProblem {
    line: string;
    reason: string;
}

interface ShortcutReport {
    summary: ShortcutPayloadSummary | null;
    header: boolean;
    lines: number;
    parsed: number;
    problemCount: number;
    problems: ShortcutProblem[];
}

interface HealthDayData {
    steps?: number;
    calories?: number;
    active?: number;
    resting?: number;
    total?: number;
    weight?: number;
    bodyFat?: number;
    waterMl?: number;
}

interface ShortcutPayloadSummary {
    days: Record<string, HealthDayData>;
    counts: HealthCounts;
    from: string | null;
    to: string | null;
    origin: string;
    files?: number | string[];
    caloriesKind?: string | null;
    weightUnit?: string | null;
}

interface HealthFileParseResult {
    days: Record<string, HealthDayData>;
    metrics: Set<string> | string[];
    caloriesKind: string | null;
    weightUnit: string | null;
    rows: number;
    file: string;
    origin?: string | null;
}

interface MergedHealthSummary {
    days: Record<string, HealthDayData>;
    counts: HealthCounts;
    caloriesKind: string;
    weightUnit: string;
    from: string | null;
    to: string | null;
    files: string[];
    origin: string | null;
}

interface BarcodeLookupResult {
    status: 'found' | 'not_found' | 'no_nutrition' | 'invalid' | 'error';
    code?: string;
    food?: FoodItem;
    source?: string;
    fromCache?: boolean;
    usdaSkipped?: boolean;
    message?: string;
}

interface BarcodeDecoderAdapter {
    kind: 'native' | 'wasm' | 'zxing' | 'builtin';
    canvasOnly?: boolean;
    detect(source: HTMLVideoElement | HTMLCanvasElement): Promise<{ text: string; format: string }[]>;
}

interface ScannerState {
    session: number;
    stream: MediaStream | null;
    track: MediaStreamTrack | null;
    running: boolean;
    busy: boolean;
    timer: ReturnType<typeof setTimeout> | number | null;
    decoder: BarcodeDecoderAdapter | null;
    reads: { code: string; at: number }[];
    torchOn: boolean;
    canvas: HTMLCanvasElement | null;
    frames: number;
    devices: MediaDeviceInfo[];
    zoomLevels: number[];
    zoomIndex: number;
    appliedZoom?: number;
    batch: boolean;
    batchCount: number;
    ignoreCode: string | null;
    ignoreUntil: number;
    lastPhoto?: File | null;
    autoLensDone: boolean;
    startedAt?: number;
    hinted?: boolean;
    lastMiss?: { result: BarcodeLookupResult; code: string } | null;
    resumeOnShow?: boolean;
}

interface ToastAction {
    label: string;
    onClick: () => void;
}

interface NaturalMealParsedItem {
    clause: string;
    matched: boolean;
    amount: number;
    unitLabel: string;
    food: FoodItem | null;
}

interface NaturalMealParseOutput {
    mealOverride: MealSlot | null;
    items: NaturalMealParsedItem[];
    totals: {
        calories: number;
        protein: number;
        carbs: number;
        fats: number;
        fiber: number;
    };
}

interface MacroFillerSuggestion {
    title: string;
    reason: string;
    matchScore: number;
    calories: number;
    protein: number;
    carbs: number;
    fats: number;
    fiber: number;
    items: FoodItem[];
}

interface MacroFillerInput {
    remCalories: number;
    remProtein: number;
    remCarbs: number;
    remFats: number;
    remFiber?: number;
    extraFoods?: FoodItem[];
}

interface MacroFillerOutput {
    suggestions: MacroFillerSuggestion[];
}

interface BodyCompositionInput {
    sex: string;
    heightCm: number;
    waistCm: number;
    neckCm?: number;
    hipCm?: number;
    weightKg?: number;
}

interface BodyCompositionOutput {
    whtr: number | null;
    whtrStatus: 'athletic' | 'healthy' | 'elevated' | 'high' | string | null;
    bodyFatPct: number | null;
    bodyFatCategory: 'essential' | 'athletic' | 'fitness' | 'average' | 'elevated' | string | null;
    fatMassKg: number | null;
    leanMassKg: number | null;
    ffmi: number | null;
}

interface CycledTargetsInput {
    baseTargets: {
        calories: number;
        protein: number;
        carbs: number;
        fats: number;
        fiber: number;
        netCarbs?: number;
        sugarMax?: number;
        saturatedFatMax?: number;
    };
    dayType: DayType;
    trainingDaysPerWeek?: number;
    maintenanceCalories?: number;
}

interface CycledTargetsOutput {
    dayType: DayType;
    trainingDaysPerWeek: number;
    calories: number;
    protein: number;
    carbs: number;
    fats: number;
    fiber: number;
    netCarbs: number;
    sugarMax: number;
    saturatedFatMax: number;
    calorieDelta: number;
    weeklyCalories: number;
}

interface GoalSimulationInput {
    currentWeightKg: number;
    goalWeightKg: number;
    tdee: number;
    heightCm?: number;
    sex?: string;
    dietStyle?: string;
    today?: string;
    weeklyRatePct?: number | null;
    targetDate?: string | null;
    refeedDaysPerWeek?: number;
}

interface GoalSimulationOutput {
    dailyCalories: number;
    dietDayCalories: number;
    refeedCalories: number;
    refeedDaysPerWeek: number;
    dailyDelta: number;
    protein: number;
    carbs: number;
    fats: number;
    fiber: number;
    sugarMax?: number;
    saturatedFatMax?: number;
    weeklyRateKg: number;
    weeklyRatePct: number;
    totalWeeks: number;
    etaDate: string;
    paceZone: 'sustainable' | 'moderate' | 'aggressive' | 'maintenance';
    warning: string | null;
    projectedCurve: { date: string; weightKg: number }[];
}

interface MicronutrientGapFood {
    name: string;
    amount: number;
    portionLabel: string;
    food: FoodItem;
}

interface MicronutrientGapItem {
    id: string;
    name: string;
    unit: string;
    avg: number;
    target: number;
    pct: number;
    topFoods: MicronutrientGapFood[];
}

interface MicronutrientGapAdviceInput {
    avgIntakes: Record<string, number>;
    targets: Record<string, number>;
    daysCount?: number;
}

interface MicronutrientGapAdviceOutput {
    completenessScore: number;
    gaps: MicronutrientGapItem[];
}

interface RustWasmApi {
    raw: MacroFlowWasmExports | null;
    runSelfTests(): boolean;
    gtinCheckDigit(body: string): number;
    isValidGtin(code: string): boolean;
    expandUpcE(code: string): string | null;
    cleanBarcode(rawCode: string): string;
    isAcceptableBarcode(rawCode: string, format?: string): boolean;
    barcodeCandidates(rawCode: string): string[];
    formatBarcode(code: string): string;
    isIndianBarcode(rawCode: string): boolean;
    isLikelyFssaiLicense(rawCode: string): boolean;
    isInstoreVariableBarcode(rawCode: string): boolean;
    classifyBarcodeRegion(rawCode: string): string;
    usdaGtinSpellings(rawCode: string): string[];
    titleCaseIfShouting(text: string): string;
    pickIosCloseUpCameraIndex(labels: string[]): number;
    escapeHtml(value: unknown): string;
    formatAmount(value: number): string;
    scaleFoodPortion(food: FoodItem, amount: number): FoodItem;
    buildPortionOptions(food: FoodItem): PortionOption[];
    defaultPortionFood(food: FoodItem): FoodItem;
    portionDescription(food: FoodItem): string;
    normalizeNutritionObject(sourceObj: Record<string, unknown>, fallbackId: string): FoodItem;
    normalizeUsdaNutrients(fdcFood: Record<string, unknown>, fallbackId: string): FoodItem;
    foodFromUsdaBranded(item: Record<string, unknown>, code: string, fallbackId: string): FoodItem;
    offNumber(nutriments: Record<string, unknown> | null | undefined, key: string): number | null;
    offMicrosPer100(nutriments: Record<string, unknown> | null | undefined): MicronutrientMap;
    foodFromOpenFoodFactsProduct(product: Record<string, unknown> | null | undefined, scannedCode?: string): FoodItem;
    checkLabelReading(reading: LabelReadingInput | null | undefined): LabelReadingResult;
    computeTargets(input: TargetCalculationInput): TargetCalculationOutput;
    computeAdaptiveExpenditure(input: AdaptiveExpenditureInput): AdaptiveExpenditureOutput;
    parseNaturalMeal(text: string, extraFoods?: FoodItem[]): NaturalMealParseOutput;
    suggestMacroFillers(input: MacroFillerInput): MacroFillerOutput;
    computeBodyComposition(input: BodyCompositionInput): BodyCompositionOutput;
    computeCycledTargets(input: CycledTargetsInput): CycledTargetsOutput;
    computeGoalSimulation(input: GoalSimulationInput): GoalSimulationOutput;
    micronutrientGapAdvice(input: MicronutrientGapAdviceInput): MicronutrientGapAdviceOutput;
    estimateBmr(sex: string, age: number, heightFt: number, heightIn: number, weightKg: number): number;
    estimateExerciseKcal(type: string, minutes: number, weightKg: number): number;
    isAiFood(food: FoodItem | null | undefined): boolean;
    sourceBadge(food: FoodItem | null | undefined): string;
    foodIcon(food: FoodItem | null | undefined): [string, string];
    foodIconHtml(food: FoodItem | null | undefined, size?: string): string;
    normalizeSmartSearchQuery(rawQuery: string): SmartSearchQuery;
    localFuzzyMatches(query: string, db: FoodItem[]): FoodItem[];
    searchStaples(query: string, limit?: number): FoodItem[];
    searchStaplesByCuisine(query: string, cuisineOrRegion: string, limit?: number): FoodItem[];
    listCuisines(): CuisineSummary[];
    dedupeFoods(list: FoodItem[]): FoodItem[];
    weightTrend(points: { date: string; value: number }[], alpha?: number): number[];
    macroSegments(day: { kcal: number; protein: number; carbs: number; fats: number }): ChartSegment[];
    svgNum(n: number): number;
    niceCeil(v: number): number;
    shortNum(n: number): string;
    goalLineSvg(opts: { width: number; padL: number; padR: number; y: number; label: string }): string;
    topRoundedBar(x: number, y: number, w: number, h: number, r: number, fill: string): string;
    barChartSvg(cfg: Record<string, unknown>): string;
    pairBarChartSvg(cfg: Record<string, unknown>): string;
    lineChartSvg(cfg: LineChartOptions): string;
    donutSvg(parts: DonutPart[], size?: number, stroke?: number): string;
    weeklyReportFromRows(rows: Record<string, unknown>[], todayKey: string): WeeklyReportSummary;
    parseCsv(text: string): string[][];
    parseHealthDateStr(rawDate: string): string | null;
    healthNumber(value: unknown): number | null;
    classifyHealthField(name: string, fileName?: string): HealthFieldClassification | null;
    pickDateField(names: string[]): string | undefined;
    parseShortcutValue(rawVal: string, metric: string): ShortcutValueParsed | null;
    parseShortcutLine(line: string): ShortcutLineParsed | null;
    parseShortcutPayload(text: string, requireHeader?: boolean): ShortcutPayloadSummary | null;
    shortcutReport(text: string, opts?: ShortcutReportOptions): ShortcutReport;
    parseHealthFile(fileName: string, text: string): HealthFileParseResult;
    mergeHealthResults(results: HealthFileParseResult[], fallbackUnit?: string): MergedHealthSummary;
    micronutrientDefinitions(): MicronutrientDefinition[];
    upperLimits(): Record<string, number>;
    rdaProfiles(): Record<string, Record<string, number>>;
    initialStapleFoods(): FoodItem[];
    fullStapleFoods(): FoodItem[];
    ringStrokeMetrics(name: string, fraction: number): RingStrokeMetrics;
    calculateStreakMetrics(logDates: string[], todayKey: string): StreakMetrics;
    decodeBarcodeGrayscale(luma: Uint8Array, width: number, height: number): { text: string; format: string }[];
    decodeBarcodeRgba(rgba: Uint8Array, width: number, height: number): { text: string; format: string }[];
    loadUsdaArchiveBytes(bytes: Uint8Array): number;
    usdaArchiveCount(): number;
    searchUsdaArchive(query: string, limit?: number, cuisineFilter?: string): FoodItem[];
    loadWorldArchiveBytes(bytes: Uint8Array): number;
    worldArchiveCount(): number;
    searchWorldArchive(query: string, limit?: number, cuisineFilter?: string): FoodItem[];
    loadGlobalBarcodesBytes(bytes: Uint8Array): number;
    beginArchiveLoad(kind: number, bytes: Uint8Array): number;
    stepArchiveLoad(kind: number, maxRows: number): number;
    globalBarcodesCount(): number;
    lookupGlobalBarcode(candidates: readonly string[]): FoodItem | null;
    searchGlobalBarcodes(query: string, limit?: number, cuisineFilter?: string): FoodItem[];
    browseGlobalBarcodes(cuisineFilter?: string, limit?: number): FoodItem[];
    nutStackedCaloriesSvg(cfg: Record<string, unknown>): string;
    nutSingleMetricBarSvg(cfg: Record<string, unknown>): string;
    nutAdaptiveBurnSplineSvg(cfg: Record<string, unknown>): string;
    nutPairedBalanceSvg(cfg: Record<string, unknown>): string;
    nutMacroDonutSvg(kcalP: number, kcalC: number, kcalF: number, avgDailyKcal: number): string;
    batchTodayRingAndVesselMetrics(
        kcal: number,
        kcalGoal: number,
        protein: number,
        proGoal: number,
        carbs: number,
        carbGoal: number,
        fat: number,
        fatGoal: number,
        fiber: number,
        fiberGoal: number
    ): TodayBatchMetrics;
    computeCaffeineSummary(input: Record<string, unknown>): CaffeineSummaryOutput;
    epley1rm(weight: number, reps: number): number;
    mountAppShell(): void;
}

interface TodayVesselMetric {
    visualPct: number;
    state: 'empty' | 'partial' | 'full';
    rawPct: number;
}

interface TodayBatchMetrics {
    rings: {
        kcal: RingStrokeMetrics;
        protein: RingStrokeMetrics;
        carbs: RingStrokeMetrics;
        fat: RingStrokeMetrics;
    };
    vessels: {
        protein: TodayVesselMetric;
        carbs: TodayVesselMetric;
        fats: TodayVesselMetric;
        fiber: TodayVesselMetric;
    };
}

interface CaffeineSummaryOutput {
    totalMg: number;
    activeNowMg: number;
    atBedtimeMg: number;
    sleepAlert: boolean;
    overLimit: boolean;
}
