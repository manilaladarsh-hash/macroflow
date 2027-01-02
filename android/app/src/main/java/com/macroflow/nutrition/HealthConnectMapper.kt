package com.macroflow.nutrition

import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import kotlin.math.roundToInt

/**
 * Pure Kotlin helper for Android Health Connect record aggregation, date clamping,
 * deterministic deduplication IDs, and nutrition write-back sanitization.
 * Kept free of Android runtime classes so it is 100% covered by JVM unit tests.
 */
object HealthConnectMapper {

    const val MAX_LOOKBACK_DAYS = 30
    const val DEFAULT_LOOKBACK_DAYS = 14

    data class DailyAggregate(
        val date: String,
        var steps: Long = 0L,
        var activeKcal: Double = 0.0,
        var restingKcalSum: Double = 0.0,
        var restingKcalSamples: Int = 0,
        var weightKg: Double? = null,
        var weightTimestampMs: Long = Long.MIN_VALUE,
        var bodyFatPct: Double? = null,
        var bodyFatTimestampMs: Long = Long.MIN_VALUE,
        var waterMl: Double = 0.0
    ) {
        fun hasAnyMetric(): Boolean =
            steps > 0L ||
                activeKcal > 0.0 ||
                restingKcalSamples > 0 ||
                (weightKg != null && weightKg!! > 0.0) ||
                (bodyFatPct != null && bodyFatPct!! > 0.0) ||
                waterMl > 0.0

        fun averageRestingKcal(): Double? =
            if (restingKcalSamples > 0) restingKcalSum / restingKcalSamples else null
    }

    data class NutritionWriteInput(
        val date: String,
        val calories: Double,
        val protein: Double,
        val carbs: Double,
        val fat: Double,
        val fiber: Double,
        val sugar: Double,
        val saturatedFat: Double,
        val sodiumMg: Double,
        val waterMl: Double
    )

    // Only the data types selected by the user for this action can be requested.
    fun requestedPermissions(
        action: String?, selection: Set<String>, reads: Set<String>, writes: Set<String>
    ): Set<String> = when (action) {
        "read" -> selection.intersect(reads)
        "write" -> selection.intersect(writes)
        else -> emptySet()
    }

    fun clampLookbackDays(requestedDays: Int?): Int {
        val raw = requestedDays ?: DEFAULT_LOOKBACK_DAYS
        return raw.coerceIn(1, MAX_LOOKBACK_DAYS)
    }

    fun nutritionClientRecordId(dateKey: String): String =
        "macroflow-nutrition-${sanitizeDateKey(dateKey)}"

    fun hydrationClientRecordId(dateKey: String): String =
        "macroflow-hydration-${sanitizeDateKey(dateKey)}"

    fun sanitizeDateKey(raw: String?, zoneId: ZoneId = ZoneId.systemDefault()): String {
        val trimmed = raw?.trim().orEmpty()
        if (Regex("^\\d{4}-\\d{2}-\\d{2}$").matches(trimmed)) {
            return trimmed
        }
        return LocalDate.now(zoneId).toString()
    }

    fun dateKeyFor(instant: Instant, zoneId: ZoneId = ZoneId.systemDefault()): String =
        instant.atZone(zoneId).toLocalDate().toString()

    fun sanitizeNonNegative(value: Double?, maxValue: Double = 100000.0): Double {
        if (value == null || !value.isFinite() || value <= 0.0) return 0.0
        return value.coerceAtMost(maxValue)
    }

    fun sanitizeNutritionInput(
        date: String?,
        calories: Double?,
        protein: Double?,
        carbs: Double?,
        fat: Double?,
        fiber: Double?,
        sugar: Double?,
        saturatedFat: Double?,
        sodiumMg: Double?,
        waterMl: Double?,
        zoneId: ZoneId = ZoneId.systemDefault()
    ): NutritionWriteInput = NutritionWriteInput(
        date = sanitizeDateKey(date, zoneId),
        calories = sanitizeNonNegative(calories, 25000.0),
        protein = sanitizeNonNegative(protein, 1500.0),
        carbs = sanitizeNonNegative(carbs, 3000.0),
        fat = sanitizeNonNegative(fat, 1000.0),
        fiber = sanitizeNonNegative(fiber, 500.0),
        sugar = sanitizeNonNegative(sugar, 1500.0),
        saturatedFat = sanitizeNonNegative(saturatedFat, 500.0),
        sodiumMg = sanitizeNonNegative(sodiumMg, 50000.0),
        waterMl = sanitizeNonNegative(waterMl, 20000.0)
    )

    fun recordSteps(
        buckets: MutableMap<String, DailyAggregate>,
        dateKey: String,
        count: Long
    ) {
        if (count <= 0L) return
        val bucket = buckets.getOrPut(dateKey) { DailyAggregate(dateKey) }
        bucket.steps += count
    }

    fun recordActiveKcal(
        buckets: MutableMap<String, DailyAggregate>,
        dateKey: String,
        kcal: Double
    ) {
        if (!kcal.isFinite() || kcal <= 0.0) return
        val bucket = buckets.getOrPut(dateKey) { DailyAggregate(dateKey) }
        bucket.activeKcal += kcal
    }

    fun recordRestingKcalPerDay(
        buckets: MutableMap<String, DailyAggregate>,
        dateKey: String,
        kcalPerDay: Double
    ) {
        if (!kcalPerDay.isFinite() || kcalPerDay <= 0.0) return
        val bucket = buckets.getOrPut(dateKey) { DailyAggregate(dateKey) }
        bucket.restingKcalSum += kcalPerDay
        bucket.restingKcalSamples += 1
    }

    fun recordWeightKg(
        buckets: MutableMap<String, DailyAggregate>,
        dateKey: String,
        weightKg: Double,
        timestampMs: Long
    ) {
        if (!weightKg.isFinite() || weightKg <= 0.0) return
        val bucket = buckets.getOrPut(dateKey) { DailyAggregate(dateKey) }
        if (timestampMs >= bucket.weightTimestampMs) {
            bucket.weightKg = weightKg
            bucket.weightTimestampMs = timestampMs
        }
    }

    fun recordBodyFatPct(
        buckets: MutableMap<String, DailyAggregate>,
        dateKey: String,
        bodyFatPct: Double,
        timestampMs: Long
    ) {
        if (!bodyFatPct.isFinite() || bodyFatPct <= 0.0 || bodyFatPct >= 100.0) return
        val bucket = buckets.getOrPut(dateKey) { DailyAggregate(dateKey) }
        if (timestampMs >= bucket.bodyFatTimestampMs) {
            bucket.bodyFatPct = bodyFatPct
            bucket.bodyFatTimestampMs = timestampMs
        }
    }

    fun recordWaterMl(
        buckets: MutableMap<String, DailyAggregate>,
        dateKey: String,
        waterMl: Double
    ) {
        if (!waterMl.isFinite() || waterMl <= 0.0) return
        val bucket = buckets.getOrPut(dateKey) { DailyAggregate(dateKey) }
        bucket.waterMl += waterMl
    }

    fun sortedPopulatedDays(buckets: Map<String, DailyAggregate>): List<DailyAggregate> =
        buckets.values
            .filter { it.hasAnyMetric() }
            .sortedBy { it.date }

    fun round1(v: Double): Double = (v * 10.0).roundToInt() / 10.0

    fun round2(v: Double): Double = (v * 100.0).roundToInt() / 100.0
}
