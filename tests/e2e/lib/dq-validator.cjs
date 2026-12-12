'use strict';

const assert = require('node:assert/strict');
const {
    CANONICAL_REGIONS,
    ALLOWED_TYPES,
    CANONICAL_MICRO_KEYS,
    ADVISOR_EXCLUDED_TYPES,
    isDarkChocolate70,
    isPureOilSugarOrWater,
    expectedNetCarbs
} = require('./contracts.cjs');

const ALLOWED_TYPE_SET = new Set(ALLOWED_TYPES);
const CANONICAL_REGION_SET = new Set(CANONICAL_REGIONS);
const CANONICAL_MICRO_SET = new Set(CANONICAL_MICRO_KEYS);

const MICRO_BOUNDS = Object.freeze({
    sodium: 40000,
    iron: 100,
    calcium: 3000,
    vita: 15000,
    vitc: 3000,
    potassium: 10000,
    magnesium: 2000,
    zinc: 200
});

function foodLabel(food, ctx) {
    const name = food && food.name ? `"${food.name}"` : '<unnamed>';
    return ctx ? `[${ctx}] ${name}` : name;
}

// DQ-4: Total Carb & Net Carb invariant
function assertTotalCarbs(food, ctx = '') {
    const label = foodLabel(food, ctx);
    assert.ok(food && typeof food === 'object', `${label}: food must be an object`);
    const carbs = food.carbs;
    const fiber = food.fiber;
    const sugar = food.sugar;
    const addedSugar = food.addedSugar;
    const netCarbs = food.netCarbs;

    assert.ok(typeof carbs === 'number' && Number.isFinite(carbs), `${label}: carbs must be a finite number (got ${typeof carbs}: ${JSON.stringify(carbs)})`);
    assert.ok(typeof fiber === 'number' && Number.isFinite(fiber), `${label}: fiber must be a finite number (got ${typeof fiber}: ${JSON.stringify(fiber)})`);
    assert.ok(typeof sugar === 'number' && Number.isFinite(sugar), `${label}: sugar must be a finite number (got ${typeof sugar}: ${JSON.stringify(sugar)})`);
    assert.ok(typeof addedSugar === 'number' && Number.isFinite(addedSugar), `${label}: addedSugar must be a finite number (got ${typeof addedSugar}: ${JSON.stringify(addedSugar)})`);
    assert.ok(typeof netCarbs === 'number' && Number.isFinite(netCarbs), `${label}: netCarbs must be a finite number (got ${typeof netCarbs}: ${JSON.stringify(netCarbs)})`);

    assert.ok(
        carbs >= fiber - 0.01,
        `${label}: DQ-4 violation carbs (${carbs}) < fiber (${fiber})`
    );
    // Exact parity with crates/macroflow-core/src/staples/mod.rs:871-883:
    // Scope the 0.30 g USDA HPLC lactose vs carb-by-difference tolerance exclusively
    // to frozen legacy "Whole Milk (3.25% Fat)"; keep strict 0.01 g for all other foods.
    const sugarTol = food.name === 'Whole Milk (3.25% Fat)' ? 0.30 : 0.01;
    assert.ok(
        carbs >= sugar - sugarTol,
        `${label}: DQ-4 violation carbs (${carbs}) < sugar (${sugar}) - ${sugarTol}`
    );
    assert.ok(
        sugar >= addedSugar - 0.01,
        `${label}: DQ-4 violation sugar (${sugar}) < addedSugar (${addedSugar})`
    );
    const expected = expectedNetCarbs(carbs, fiber);
    assert.ok(
        Math.abs(netCarbs - expected) <= 0.05,
        `${label}: DQ-4 violation netCarbs (${netCarbs}) != expected (${expected}) [carbs=${carbs}, fiber=${fiber}]`
    );
    assert.ok(netCarbs >= 0, `${label}: DQ-4 violation netCarbs (${netCarbs}) < 0`);
}

// DQ-6: Dual Atwater energy balance (USDA standard OR IFCT/FAO fiber-adjusted)
function assertDualAtwater(food, ctx = '') {
    const label = foodLabel(food, ctx);
    if (food.type === 'Supplement') return;

    const kcal = Number(food.calories);
    const P = Number(food.protein);
    const C = Number(food.carbs);
    const F = Number(food.fats);
    const fib = Number(food.fiber || 0);

    const eStd = 4 * P + 4 * C + 9 * F;
    const eFib = 4 * P + 4 * (C - fib) + 2 * fib + 9 * F;
    const okStd = Math.abs(kcal - eStd) <= Math.max(22.0, 0.18 * kcal);
    const okFib = Math.abs(kcal - eFib) <= Math.max(18.0, 0.14 * kcal);

    assert.ok(
        okStd || okFib,
        `${label}: DQ-6 Dual Atwater failure: kcal=${kcal}, 4P+4C+9F=${eStd.toFixed(1)}, fiberAdj=${eFib.toFixed(1)} (P=${P}, C=${C}, fib=${fib}, F=${F})`
    );
}

// DQ-2, DQ-4, DQ-5, DQ-6, DQ-7, DQ-8, DQ-9 per-food contract check
function assertFoodInvariants(food, ctx = '') {
    const label = foodLabel(food, ctx);
    assert.ok(food && typeof food === 'object', `${label}: food must be an object`);
    assert.ok(
        typeof food.name === 'string' && food.name.trim().length > 0 && food.name === food.name.trim(),
        `${label}: DQ-1 name must be non-empty trimmed string`
    );

    const isSupp = food.type === 'Supplement';

    // DQ-2
    assert.ok(
        typeof food.servingSize === 'number' && Number.isFinite(food.servingSize),
        `${label}: DQ-2 servingSize must be a finite number (got ${typeof food.servingSize}: ${JSON.stringify(food.servingSize)})`
    );
    if (!isSupp) {
        assert.equal(
            food.servingSize,
            100,
            `${label}: DQ-2 non-Supplement servingSize must be 100 (got ${food.servingSize})`
        );
        assert.ok(
            food.servingUnit === 'g' || food.servingUnit === 'ml',
            `${label}: DQ-2 non-Supplement servingUnit must be 'g' or 'ml' (got "${food.servingUnit}")`
        );
    } else {
        assert.ok(
            food.servingSize === 1 || food.servingSize === 100,
            `${label}: DQ-2 Supplement servingSize must be 1 or 100 (got ${food.servingSize})`
        );
    }

    // DQ-4
    assertTotalCarbs(food, ctx);

    // DQ-5 (enforced strictly on ALL foods, including Supplements — rejects null/""/undefined/false)
    const macroFields = ['calories', 'protein', 'carbs', 'fats', 'fiber', 'sugar', 'addedSugar', 'saturatedFat'];
    for (const k of macroFields) {
        const v = food[k];
        assert.ok(
            typeof v === 'number' && Number.isFinite(v) && v >= 0,
            `${label}: DQ-5 ${k} must be a finite number >= 0 (got ${typeof v}: ${JSON.stringify(v)})`
        );
    }
    assert.ok(
        food.saturatedFat <= food.fats + 0.05,
        `${label}: DQ-5 saturatedFat (${food.saturatedFat}) > fats (${food.fats})`
    );
    if (!isSupp && food.servingUnit === 'g' && food.servingSize === 100) {
        const mass = food.protein + food.carbs + food.fats;
        assert.ok(
            mass <= 101.0,
            `${label}: DQ-5 macro mass P+C+F=${mass.toFixed(2)} exceeds 101.0 g per 100g`
        );
        assert.ok(
            food.calories <= 905,
            `${label}: DQ-5 calories (${food.calories}) exceeds 905 kcal per 100g`
        );
    }

    // DQ-6
    assertDualAtwater(food, ctx);

    // DQ-7
    assert.ok(
        typeof food.servingQuantity === 'number' && Number.isFinite(food.servingQuantity) && food.servingQuantity > 0,
        `${label}: DQ-7 servingQuantity must be a finite number > 0 (got ${typeof food.servingQuantity}: ${JSON.stringify(food.servingQuantity)})`
    );
    if (!isSupp) {
        assert.ok(
            food.servingQuantity >= 3.0 && food.servingQuantity <= 600.0,
            `${label}: DQ-7 non-Supplement servingQuantity (${food.servingQuantity}) outside [3, 600]`
        );
    }
    assert.ok(
        typeof food.servingLabel === 'string' && food.servingLabel.trim().length > 0 && food.servingLabel === food.servingLabel.trim(),
        `${label}: DQ-7 servingLabel must be non-empty trimmed string (got "${food.servingLabel}")`
    );

    // DQ-8
    assert.ok(
        ALLOWED_TYPE_SET.has(food.type),
        `${label}: DQ-8 invalid type "${food.type}"`
    );
    assert.ok(
        typeof food.store === 'string' && food.store.trim().length > 0,
        `${label}: DQ-8 store must be non-empty string (got "${food.store}")`
    );
    assert.ok(
        CANONICAL_REGION_SET.has(food.region),
        `${label}: DQ-8 invalid or missing region "${food.region}" (must be one of the 10 canonical regions)`
    );

    // DQ-9 (per-food keys, bounds, and richness)
    assert.ok(food.micros && typeof food.micros === 'object', `${label}: DQ-9 micros must be an object`);
    const keys = Object.keys(food.micros);
    assert.equal(
        keys.length,
        CANONICAL_MICRO_KEYS.length,
        `${label}: DQ-9 micros must expose all 26 canonical keys (got ${keys.length})`
    );
    let nonZero = 0;
    for (const k of keys) {
        assert.ok(CANONICAL_MICRO_SET.has(k), `${label}: DQ-9 unexpected micro key "${k}"`);
        const v = food.micros[k];
        assert.ok(
            typeof v === 'number' && Number.isFinite(v) && v >= 0,
            `${label}: DQ-9 micro "${k}" must be a finite number >= 0 (got ${typeof v}: ${JSON.stringify(v)})`
        );
        if (!isSupp && Object.prototype.hasOwnProperty.call(MICRO_BOUNDS, k)) {
            assert.ok(
                v <= MICRO_BOUNDS[k],
                `${label}: DQ-9 micro "${k}"=${v} exceeds biological bound ${MICRO_BOUNDS[k]}`
            );
        }
        if (v > 0) nonZero += 1;
    }
    if (!isPureOilSugarOrWater(food)) {
        assert.ok(
            nonZero >= 5,
            `${label}: DQ-9 non-oil/sugar/water food has only ${nonZero} non-zero micros (need >= 5)`
        );
    }
}

// DQ-1: Uniqueness and zero dedupe loss
function assertUniqueAndNonDuped(foods, dedupedFoods, ctx = 'catalog') {
    assert.ok(Array.isArray(foods) && foods.length > 0, `[${ctx}] foods must be a non-empty array`);
    const seen = new Map();
    const dups = [];
    const badNames = [];

    for (const f of foods) {
        if (typeof f.name !== 'string' || f.name.trim().length === 0 || f.name !== f.name.trim()) {
            badNames.push(JSON.stringify(f.name));
            continue;
        }
        const key = f.name.toLowerCase();
        if (seen.has(key)) {
            dups.push(`${seen.get(key)} vs ${f.name}`);
        } else {
            seen.set(key, f.name);
        }
    }

    assert.equal(
        badNames.length,
        0,
        `[${ctx}] DQ-1 found untrimmed/empty food names: ${badNames.slice(0, 8).join(', ')}`
    );
    assert.equal(
        dups.length,
        0,
        `[${ctx}] DQ-1 found ${dups.length} case-insensitive duplicate food names: ${dups.slice(0, 8).join('; ')}`
    );
    if (Array.isArray(dedupedFoods)) {
        assert.equal(
            dedupedFoods.length,
            foods.length,
            `[${ctx}] DQ-1 dedupeFoods(full).length (${dedupedFoods.length}) != full.length (${foods.length})`
        );
    }
}

// DQ-9 Part B: Richness (>= 5 micros) and zero copy-pasted identical micro vectors across distinct foods
function assertMicronutrientRichnessAndUniqueness(foods, ctx = 'catalog') {
    assert.ok(
        Array.isArray(foods) && foods.length > 0,
        `[${ctx}] DQ-9 foods must be a non-empty array`
    );
    const poor = [];
    const vecMap = new Map();
    const collisions = [];

    for (const food of foods) {
        if (isPureOilSugarOrWater(food)) continue;
        assert.ok(food && food.micros && typeof food.micros === 'object', `[${ctx}] "${food && food.name}": DQ-9 micros must be an object`);
        const micros = food.micros;
        let nonZero = 0;
        const vec = CANONICAL_MICRO_KEYS.map(k => {
            const raw = micros[k];
            assert.ok(
                typeof raw === 'number' && Number.isFinite(raw) && raw >= 0,
                `[${ctx}] "${food.name}": DQ-9 micro "${k}" must be a finite number >= 0 (got ${typeof raw}: ${JSON.stringify(raw)})`
            );
            if (raw > 0) nonZero += 1;
            return raw;
        }).join(',');

        if (nonZero < 5) {
            poor.push(`${food.name} (${nonZero} micros)`);
            continue;
        }
        if (vecMap.has(vec)) {
            collisions.push(`"${vecMap.get(vec)}" === "${food.name}"`);
        } else {
            vecMap.set(vec, food.name);
        }
    }

    assert.equal(
        poor.length,
        0,
        `[${ctx}] DQ-9 foods with < 5 non-zero micros (${poor.length}): ${poor.slice(0, 10).join(', ')}`
    );
    assert.equal(
        collisions.length,
        0,
        `[${ctx}] DQ-9 identical copy-pasted micro vectors (${collisions.length}): ${collisions.slice(0, 8).join('; ')}`
    );
}

// F6 / DQ-11: Micronutrient Gap Advisor safety gate
function assertAdvisorSafety(advice, ctx = 'advisor', options = {}) {
    let label = ctx;
    let opts = options;
    if (ctx && typeof ctx === 'object') {
        opts = ctx;
        label = opts.ctx || 'advisor';
    }
    const minGaps = Number.isFinite(opts && opts.minGaps) ? opts.minGaps : 0;

    assert.ok(advice && typeof advice === 'object', `[${label}] advisor output must be an object`);
    assert.ok(Array.isArray(advice.gaps), `[${label}] advisor output must expose a gaps array`);
    const gaps = advice.gaps;
    assert.ok(
        gaps.length >= minGaps,
        `[${label}] expected at least ${minGaps} micronutrient gap(s), got ${gaps.length}`
    );
    const violations = [];

    for (const gap of gaps) {
        assert.notEqual(
            gap.id,
            'sodium',
            `[${label}] sodium must NEVER be recommended as a deficiency gap`
        );
        assert.ok(
            Array.isArray(gap.topFoods),
            `[${label}] gap="${gap.id}" must expose a topFoods array`
        );
        for (const entry of gap.topFoods) {
            const food = entry && entry.food ? entry.food : entry;
            if (!food || typeof food !== 'object' || typeof food.name !== 'string' || !food.name.trim()) {
                violations.push(`gap=${gap.id}: malformed topFood entry missing food object/name`);
                continue;
            }
            if (typeof food.type !== 'string' || !ALLOWED_TYPE_SET.has(food.type)) {
                violations.push(`gap=${gap.id}: missing or invalid food.type="${food.type}" on "${food.name}"`);
                continue;
            }

            const rawAdded = food.addedSugar === undefined ? 0 : food.addedSugar;
            if (typeof rawAdded !== 'number' || !Number.isFinite(rawAdded) || rawAdded < 0) {
                violations.push(`gap=${gap.id}: invalid addedSugar=${JSON.stringify(food.addedSugar)} on "${food.name}"`);
                continue;
            }
            const srvSize = Number(food.servingSize);
            const per100AddedSugar =
                Number.isFinite(srvSize) && srvSize > 0 && (food.servingUnit === 'g' || food.servingUnit === 'ml')
                    ? rawAdded * (100 / srvSize)
                    : rawAdded;
            const darkChoc = isDarkChocolate70(food);

            if (ADVISOR_EXCLUDED_TYPES.has(food.type)) {
                violations.push(`gap=${gap.id}: forbidden type "${food.type}" on "${food.name}"`);
            }
            if (food.type === 'Snack' && !darkChoc) {
                violations.push(`gap=${gap.id}: forbidden Snack "${food.name}"`);
            }
            if (per100AddedSugar > 10.05 && !darkChoc) {
                violations.push(
                    `gap=${gap.id}: forbidden addedSugar=${rawAdded}g (${per100AddedSugar.toFixed(1)}g/100${food.servingUnit || 'g'}) on "${food.name}"`
                );
            }
        }
    }

    assert.equal(
        violations.length,
        0,
        `[${label}] Micronutrient Advisor safety violations (${violations.length}): ${violations.slice(0, 8).join('; ')}`
    );
}

// Batch helper for clean diagnostics across large regional catalogs
function assertAllFoodInvariants(foods, ctx = 'catalog') {
    assert.ok(
        Array.isArray(foods) && foods.length > 0,
        `[${ctx}] foods must be a non-empty array (got ${Array.isArray(foods) ? foods.length : typeof foods})`
    );
    const failures = [];
    for (const f of foods) {
        try {
            assertFoodInvariants(f, ctx);
        } catch (err) {
            failures.push(err.message);
            if (failures.length >= 10) break;
        }
    }
    assert.equal(
        failures.length,
        0,
        `[${ctx}] Food invariant failures (showing up to 10):\n  - ${failures.join('\n  - ')}`
    );
}

module.exports = {
    MICRO_BOUNDS,
    assertTotalCarbs,
    assertDualAtwater,
    assertFoodInvariants,
    assertAllFoodInvariants,
    assertUniqueAndNonDuped,
    assertMicronutrientRichnessAndUniqueness,
    assertAdvisorSafety
};
