package com.macroflow.nutrition

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import java.time.Instant
import java.time.ZoneOffset

class HealthConnectMapperTest {

    @Test
    fun consentIsExplicitAndLimitedToTheSelectedDirection() {
        val reads = setOf("steps", "bodyFat", "water")
        val writes = setOf("saveWater", "saveNutrition")
        val mixed = setOf("steps", "saveWater", "unknown")
        assertEquals(setOf("steps"), HealthConnectMapper.requestedPermissions("read", mixed, reads, writes))
        assertEquals(setOf("saveWater"), HealthConnectMapper.requestedPermissions("write", mixed, reads, writes))
        assertEquals(emptySet<String>(), HealthConnectMapper.requestedPermissions(null, mixed, reads, writes))
        assertEquals(emptySet<String>(), HealthConnectMapper.requestedPermissions("read", emptySet(), reads, writes))
    }

    @Test
    fun clampLookbackDaysEnforces30DayStandardWindow() {
        assertEquals(14, HealthConnectMapper.clampLookbackDays(null))
        assertEquals(1, HealthConnectMapper.clampLookbackDays(0))
        assertEquals(1, HealthConnectMapper.clampLookbackDays(-5))
        assertEquals(7, HealthConnectMapper.clampLookbackDays(7))
        assertEquals(30, HealthConnectMapper.clampLookbackDays(30))
        assertEquals(30, HealthConnectMapper.clampLookbackDays(90))
    }

    @Test
    fun deterministicClientRecordIdsPreventDuplicates() {
        assertEquals(
            "macroflow-nutrition-2026-11-28",
            HealthConnectMapper.nutritionClientRecordId("2026-11-28")
        )
        assertEquals(
            "macroflow-hydration-2026-11-28",
            HealthConnectMapper.hydrationClientRecordId("2026-11-28")
        )
    }

    @Test
    fun aggregatesDailyMetricsAndKeepsLatestWeightAndBodyFat() {
        val buckets = mutableMapOf<String, HealthConnectMapper.DailyAggregate>()
        HealthConnectMapper.recordSteps(buckets, "2026-11-27", 4200)
        HealthConnectMapper.recordSteps(buckets, "2026-11-27", 5100)
        HealthConnectMapper.recordActiveKcal(buckets, "2026-11-27", 210.4)
        HealthConnectMapper.recordActiveKcal(buckets, "2026-11-27", 315.2)
        HealthConnectMapper.recordRestingKcalPerDay(buckets, "2026-11-27", 1700.0)
        HealthConnectMapper.recordRestingKcalPerDay(buckets, "2026-11-27", 1740.0)
        HealthConnectMapper.recordWeightKg(buckets, "2026-11-27", 76.2, 1000L)
        HealthConnectMapper.recordWeightKg(buckets, "2026-11-27", 75.8, 2000L)
        HealthConnectMapper.recordWeightKg(buckets, "2026-11-27", 76.5, 1500L)
        HealthConnectMapper.recordBodyFatPct(buckets, "2026-11-27", 17.2, 1000L)
        HealthConnectMapper.recordBodyFatPct(buckets, "2026-11-27", 16.8, 3000L)
        HealthConnectMapper.recordWaterMl(buckets, "2026-11-27", 750.0)
        HealthConnectMapper.recordWaterMl(buckets, "2026-11-27", 1500.0)

        // Ignored invalid records
        HealthConnectMapper.recordSteps(buckets, "2026-11-28", -10)
        HealthConnectMapper.recordBodyFatPct(buckets, "2026-11-28", 120.0, 5000L)

        val days = HealthConnectMapper.sortedPopulatedDays(buckets)
        assertEquals(1, days.size)
        val day = days[0]
        assertEquals("2026-11-27", day.date)
        assertEquals(9300L, day.steps)
        assertEquals(525.6, day.activeKcal, 0.01)
        assertEquals(1720.0, day.averageRestingKcal()!!, 0.01)
        assertEquals(75.8, day.weightKg!!, 0.01)
        assertEquals(16.8, day.bodyFatPct!!, 0.01)
        assertEquals(2250.0, day.waterMl, 0.01)
    }

    @Test
    fun sanitizeNutritionInputClampsNegativesAndInvalidDates() {
        val sanitized = HealthConnectMapper.sanitizeNutritionInput(
            date = "2026-11-28",
            calories = 2240.0,
            protein = 175.5,
            carbs = -12.0,
            fat = Double.NaN,
            fiber = 34.0,
            sugar = 28.0,
            saturatedFat = 14.0,
            sodiumMg = 2150.0,
            waterMl = 2500.0,
            zoneId = ZoneOffset.UTC
        )
        assertEquals("2026-11-28", sanitized.date)
        assertEquals(2240.0, sanitized.calories, 0.01)
        assertEquals(175.5, sanitized.protein, 0.01)
        assertEquals(0.0, sanitized.carbs, 0.01)
        assertEquals(0.0, sanitized.fat, 0.01)
        assertEquals(34.0, sanitized.fiber, 0.01)
        assertEquals(2150.0, sanitized.sodiumMg, 0.01)
        assertEquals(2500.0, sanitized.waterMl, 0.01)
    }

    @Test
    fun dateKeyForRespectsZoneOffset() {
        val inst = Instant.parse("2026-11-28T02:30:00Z")
        assertEquals("2026-11-28", HealthConnectMapper.dateKeyFor(inst, ZoneOffset.UTC))
        assertEquals("2026-11-27", HealthConnectMapper.dateKeyFor(inst, ZoneOffset.ofHours(-5)))
        assertNull(HealthConnectMapper.DailyAggregate("2026-11-28").averageRestingKcal())
    }
}
