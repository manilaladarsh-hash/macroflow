package com.macroflow.nutrition

import android.content.Intent
import android.net.Uri
import androidx.activity.result.ActivityResultLauncher
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.ActiveCaloriesBurnedRecord
import androidx.health.connect.client.records.BasalMetabolicRateRecord
import androidx.health.connect.client.records.BodyFatRecord
import androidx.health.connect.client.records.HydrationRecord
import androidx.health.connect.client.records.MealType
import androidx.health.connect.client.records.NutritionRecord
import androidx.health.connect.client.records.Record
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.WeightRecord
import androidx.health.connect.client.records.metadata.Metadata
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.request.AggregateGroupByPeriodRequest
import java.time.Period
import java.time.LocalDateTime
import androidx.health.connect.client.time.TimeRangeFilter
import androidx.health.connect.client.units.Energy
import androidx.health.connect.client.units.Mass
import androidx.health.connect.client.units.Volume
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import kotlin.math.roundToInt

/**
 * First-party Capacitor plugin bridging MacroFlow to Android Health Connect (Jetpack 1.1.0).
 * Supports 2-way on-device sync:
 *  - Read: Steps, Active Calories Burned, Basal Metabolic Rate, Weight, Body Fat %, Hydration (<=30d)
 *  - Write: Daily NutritionRecord & HydrationRecord using deterministic clientRecordId deduplication
 */
@CapacitorPlugin(name = "HealthConnect")
class HealthConnectPlugin : Plugin() {

    private val pluginScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var permissionLauncher: ActivityResultLauncher<Set<String>>? = null
    private var pendingPermissionCall: PluginCall? = null

    private val readPermissions: Set<String> = setOf(
        HealthPermission.getReadPermission(StepsRecord::class),
        HealthPermission.getReadPermission(ActiveCaloriesBurnedRecord::class),
        HealthPermission.getReadPermission(BasalMetabolicRateRecord::class),
        HealthPermission.getReadPermission(WeightRecord::class),
        HealthPermission.getReadPermission(BodyFatRecord::class),
        HealthPermission.getReadPermission(HydrationRecord::class)
    )

    private val writePermissions: Set<String> = setOf(
        HealthPermission.getWritePermission(NutritionRecord::class),
        HealthPermission.getWritePermission(HydrationRecord::class)
    )

    private val allPermissions: Set<String> = readPermissions + writePermissions

    override fun load() {
        super.load()
        val hostActivity = activity ?: return
        try {
            permissionLauncher = hostActivity.activityResultRegistry.register(
                "macroflow_health_connect_permissions",
                PermissionController.createRequestPermissionResultContract()
            ) { granted: Set<String> ->
                val call = pendingPermissionCall
                pendingPermissionCall = null
                if (call != null) {
                    call.resolve(buildStatusObject("AVAILABLE", true, granted))
                }
            }
        } catch (_e: Exception) {
            permissionLauncher = null
        }
    }

    override fun handleOnDestroy() {
        super.handleOnDestroy()
        permissionLauncher?.unregister()
        permissionLauncher = null
        pluginScope.cancel()
    }

    private fun sdkAvailabilityString(sdkStatus: Int): Pair<String, Boolean> = when (sdkStatus) {
        HealthConnectClient.SDK_AVAILABLE -> "AVAILABLE" to true
        HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED -> "UPDATE_REQUIRED" to false
        else -> "UNAVAILABLE" to false
    }

    private fun buildStatusObject(
        sdkStatusName: String,
        available: Boolean,
        granted: Set<String>
    ): JSObject {
        val missing = allPermissions - granted
        val hasRead = readPermissions.any { it in granted }
        val hasWrite = HealthPermission.getWritePermission(NutritionRecord::class) in granted ||
            HealthPermission.getWritePermission(HydrationRecord::class) in granted

        val grantedArr = JSArray()
        granted.sorted().forEach { grantedArr.put(it) }
        val missingArr = JSArray()
        missing.sorted().forEach { missingArr.put(it) }

        return JSObject().apply {
            put("available", available)
            put("sdkStatus", sdkStatusName)
            put("grantedPermissions", grantedArr)
            put("missingPermissions", missingArr)
            put("hasReadAccess", hasRead)
            put("hasWriteAccess", hasWrite)
        }
    }

    @PluginMethod
    fun getStatus(call: PluginCall) {
        val ctx = context
        val sdkStatus = HealthConnectClient.getSdkStatus(ctx)
        val (statusName, available) = sdkAvailabilityString(sdkStatus)
        if (!available) {
            call.resolve(buildStatusObject(statusName, false, emptySet()))
            return
        }

        pluginScope.launch {
            try {
                val client = HealthConnectClient.getOrCreate(ctx)
                val granted = client.permissionController.getGrantedPermissions()
                call.resolve(buildStatusObject(statusName, true, granted))
            } catch (e: Exception) {
                call.reject("Could not query Health Connect status: ${e.message}", e)
            }
        }
    }

    @PluginMethod
    override fun requestPermissions(call: PluginCall) {
        val ctx = context
        val sdkStatus = HealthConnectClient.getSdkStatus(ctx)
        val (statusName, available) = sdkAvailabilityString(sdkStatus)
        if (!available) {
            call.resolve(buildStatusObject(statusName, false, emptySet()))
            return
        }

        val launcher = permissionLauncher
        if (launcher == null) {
            call.reject("Permission launcher is not initialized.")
            return
        }

        val selection = call.getArray("permissions")
        val requested = HealthConnectMapper.requestedPermissions(
            call.getString("action"),
            (0 until (selection?.length() ?: 0)).mapNotNull { selection?.optString(it) }.toSet(),
            readPermissions, writePermissions
        )
        if (requested.isEmpty()) {
            call.reject("Choose the data you want to connect.")
            return
        }
        if (pendingPermissionCall != null) {
            call.reject("Finish the open permission request first.")
            return
        }
        pendingPermissionCall = call

        activity?.runOnUiThread {
            try {
                launcher.launch(requested)
            } catch (e: Exception) {
                pendingPermissionCall = null
                call.reject("Failed to open Health Connect permissions: ${e.message}", e)
            }
        } ?: run {
            pendingPermissionCall = null
            call.reject("Activity unavailable.")
        }
    }

    @PluginMethod
    fun showPrivacyPolicy(call: PluginCall) {
        activity.startActivity(Intent(activity, PermissionsRationaleActivity::class.java))
        call.resolve()
    }

    @PluginMethod
    fun openHealthConnectSettings(call: PluginCall) {
        val hostActivity = activity
        if (hostActivity == null) {
            call.reject("Activity unavailable.")
            return
        }
        try {
            val intent = Intent(HealthConnectClient.ACTION_HEALTH_CONNECT_SETTINGS)
            hostActivity.startActivity(intent)
            call.resolve(JSObject().put("opened", true))
        } catch (e: Exception) {
            call.reject("Could not open Health Connect settings: ${e.message}", e)
        }
    }

    @PluginMethod
    fun openPlayStoreInstall(call: PluginCall) {
        val hostActivity = activity
        if (hostActivity == null) {
            call.reject("Activity unavailable.")
            return
        }
        val providerPackage = "com.google.android.apps.healthdata"
        try {
            val marketIntent = Intent(
                Intent.ACTION_VIEW,
                Uri.parse("market://details?id=$providerPackage&url=healthconnect%3A%2F%2Fonboarding")
            ).apply {
                setPackage("com.android.vending")
                putExtra("overlay", true)
                putExtra("callerId", context.packageName)
            }
            hostActivity.startActivity(marketIntent)
            call.resolve(JSObject().put("opened", true))
        } catch (_e: Exception) {
            try {
                val webIntent = Intent(
                    Intent.ACTION_VIEW,
                    Uri.parse("https://play.google.com/store/apps/details?id=$providerPackage")
                )
                hostActivity.startActivity(webIntent)
                call.resolve(JSObject().put("opened", true))
            } catch (e2: Exception) {
                call.reject("Could not open Google Play Store: ${e2.message}", e2)
            }
        }
    }

    @PluginMethod
    fun syncRecentData(call: PluginCall) {
        val ctx = context
        val sdkStatus = HealthConnectClient.getSdkStatus(ctx)
        if (sdkStatus != HealthConnectClient.SDK_AVAILABLE) {
            call.reject("Health Connect is not available on this device.")
            return
        }

        val lookbackDays = HealthConnectMapper.clampLookbackDays(call.getInt("days"))
        val zoneId = ZoneId.systemDefault()
        val endInstant = Instant.now()
        val startLocalDate = LocalDate.now(zoneId).minusDays((lookbackDays - 1).toLong())
        val startInstant = startLocalDate.atStartOfDay(zoneId).toInstant()
        val timeRange = TimeRangeFilter.between(startInstant, endInstant)

        pluginScope.launch {
            try {
                val client = HealthConnectClient.getOrCreate(ctx)
                val granted = client.permissionController.getGrantedPermissions()
                val buckets = mutableMapOf<String, HealthConnectMapper.DailyAggregate>()

                if (HealthPermission.getReadPermission(StepsRecord::class) in granted) {
                    // Let Health Connect apply source priority for overlapping phone/watch counts.
                    // Only the daily count is needed. No cadence samples are requested.
                    val totals = client.aggregateGroupByPeriod(
                        AggregateGroupByPeriodRequest(
                            metrics = setOf(StepsRecord.COUNT_TOTAL),
                            timeRangeFilter = TimeRangeFilter.between(
                                startLocalDate.atStartOfDay(), LocalDateTime.ofInstant(endInstant, zoneId)
                            ),
                            timeRangeSlicer = Period.ofDays(1)
                        )
                    )
                    for (day in totals) {
                        val count = day.result[StepsRecord.COUNT_TOTAL] ?: continue
                        HealthConnectMapper.recordSteps(buckets, day.startTime.toLocalDate().toString(), count)
                    }
                }

                if (HealthPermission.getReadPermission(ActiveCaloriesBurnedRecord::class) in granted) {
                    val resp = client.readRecords(
                        ReadRecordsRequest(ActiveCaloriesBurnedRecord::class, timeRange)
                    )
                    for (r in resp.records) {
                        val dk = HealthConnectMapper.dateKeyFor(r.endTime, zoneId)
                        HealthConnectMapper.recordActiveKcal(buckets, dk, r.energy.inKilocalories)
                    }
                }

                if (HealthPermission.getReadPermission(BasalMetabolicRateRecord::class) in granted) {
                    val resp = client.readRecords(
                        ReadRecordsRequest(BasalMetabolicRateRecord::class, timeRange)
                    )
                    for (r in resp.records) {
                        val dk = HealthConnectMapper.dateKeyFor(r.time, zoneId)
                        HealthConnectMapper.recordRestingKcalPerDay(
                            buckets,
                            dk,
                            r.basalMetabolicRate.inKilocaloriesPerDay
                        )
                    }
                }

                if (HealthPermission.getReadPermission(WeightRecord::class) in granted) {
                    val resp = client.readRecords(ReadRecordsRequest(WeightRecord::class, timeRange))
                    for (r in resp.records) {
                        val dk = HealthConnectMapper.dateKeyFor(r.time, zoneId)
                        HealthConnectMapper.recordWeightKg(
                            buckets,
                            dk,
                            r.weight.inKilograms,
                            r.time.toEpochMilli()
                        )
                    }
                }

                if (HealthPermission.getReadPermission(BodyFatRecord::class) in granted) {
                    val resp = client.readRecords(ReadRecordsRequest(BodyFatRecord::class, timeRange))
                    for (r in resp.records) {
                        val dk = HealthConnectMapper.dateKeyFor(r.time, zoneId)
                        HealthConnectMapper.recordBodyFatPct(
                            buckets,
                            dk,
                            r.percentage.value,
                            r.time.toEpochMilli()
                        )
                    }
                }

                if (HealthPermission.getReadPermission(HydrationRecord::class) in granted) {
                    var page: String? = null
                    do {
                        val resp = client.readRecords(
                            ReadRecordsRequest(HydrationRecord::class, timeRange, pageToken = page)
                        )
                        for (r in resp.records) {
                            // A previous export already contributes to the local water total.
                            if (r.metadata.dataOrigin.packageName == ctx.packageName) continue
                            val dk = HealthConnectMapper.dateKeyFor(r.endTime, zoneId)
                            HealthConnectMapper.recordWaterMl(buckets, dk, r.volume.inMilliliters)
                        }
                        page = resp.pageToken
                    } while (page != null)
                }

                val populated = HealthConnectMapper.sortedPopulatedDays(buckets)
                val daysArray = JSArray()
                for (day in populated) {
                    val obj = JSObject().apply {
                        put("date", day.date)
                        if (day.steps > 0L) put("steps", day.steps)
                        if (day.activeKcal > 0.0) put("active", day.activeKcal.roundToInt())
                        day.averageRestingKcal()?.let { put("resting", it.roundToInt()) }
                        day.weightKg?.let { put("weightKg", HealthConnectMapper.round2(it)) }
                        day.bodyFatPct?.let { put("bodyFat", HealthConnectMapper.round1(it)) }
                        if (day.waterMl > 0.0) put("waterMl", day.waterMl.roundToInt())
                    }
                    daysArray.put(obj)
                }

                val result = JSObject().apply {
                    put("days", daysArray)
                    if (HealthPermission.getReadPermission(HydrationRecord::class) in granted) {
                        // A successful empty result can mean a previously imported drink was deleted.
                        put("waterFrom", startLocalDate.toString())
                        put("waterThrough", endInstant.atZone(zoneId).toLocalDate().toString())
                    }
                    put("from", populated.firstOrNull()?.date)
                    put("to", populated.lastOrNull()?.date)
                }
                call.resolve(result)
            } catch (e: Exception) {
                call.reject("Health Connect sync failed: ${e.message}", e)
            }
        }
    }

    @PluginMethod
    fun writeDailyNutrition(call: PluginCall) {
        val ctx = context
        val sdkStatus = HealthConnectClient.getSdkStatus(ctx)
        if (sdkStatus != HealthConnectClient.SDK_AVAILABLE) {
            call.reject("Health Connect is not available on this device.")
            return
        }

        val zoneId = ZoneId.systemDefault()
        val input = HealthConnectMapper.sanitizeNutritionInput(
            date = call.getString("date"),
            calories = call.getDouble("calories"),
            protein = call.getDouble("protein"),
            carbs = call.getDouble("carbs"),
            fat = call.getDouble("fat"),
            fiber = call.getDouble("fiber"),
            sugar = call.getDouble("sugar"),
            saturatedFat = call.getDouble("saturatedFat"),
            sodiumMg = call.getDouble("sodiumMg"),
            waterMl = call.getDouble("waterMl"),
            zoneId = zoneId
        )

        val localDate = LocalDate.parse(input.date)
        val startZdt = localDate.atTime(8, 0).atZone(zoneId)
        val endZdt = localDate.atTime(21, 0).atZone(zoneId)
        val versionStamp = System.currentTimeMillis()
        val nutritionClientId = HealthConnectMapper.nutritionClientRecordId(input.date)
        val hydrationClientId = HealthConnectMapper.hydrationClientRecordId(input.date)

        pluginScope.launch {
            try {
                val client = HealthConnectClient.getOrCreate(ctx)
                val granted = client.permissionController.getGrantedPermissions()
                val recordsToInsert = mutableListOf<Record>()
                var wroteNutrition = false
                var wroteHydration = false

                if (
                    input.calories > 0.0 &&
                    HealthPermission.getWritePermission(NutritionRecord::class) in granted
                ) {
                    val nutritionRecord = NutritionRecord(
                        startTime = startZdt.toInstant(),
                        startZoneOffset = startZdt.offset,
                        endTime = endZdt.toInstant(),
                        endZoneOffset = endZdt.offset,
                        metadata = Metadata.manualEntry(
                            clientRecordId = nutritionClientId,
                            clientRecordVersion = versionStamp
                        ),
                        name = "MacroFlow Daily Nutrition (${input.date})",
                        mealType = MealType.MEAL_TYPE_UNKNOWN,
                        energy = Energy.kilocalories(input.calories),
                        protein = input.protein.takeIf { it > 0.0 }?.let { Mass.grams(it) },
                        totalCarbohydrate = input.carbs.takeIf { it > 0.0 }?.let { Mass.grams(it) },
                        totalFat = input.fat.takeIf { it > 0.0 }?.let { Mass.grams(it) },
                        dietaryFiber = input.fiber.takeIf { it > 0.0 }?.let { Mass.grams(it) },
                        sugar = input.sugar.takeIf { it > 0.0 }?.let { Mass.grams(it) },
                        saturatedFat = input.saturatedFat.takeIf { it > 0.0 }?.let { Mass.grams(it) },
                        sodium = input.sodiumMg.takeIf { it > 0.0 }?.let { Mass.milligrams(it) }
                    )
                    recordsToInsert.add(nutritionRecord)
                    wroteNutrition = true
                }

                if (
                    input.waterMl > 0.0 &&
                    HealthPermission.getWritePermission(HydrationRecord::class) in granted
                ) {
                    val hydrationRecord = HydrationRecord(
                        startTime = startZdt.toInstant(),
                        startZoneOffset = startZdt.offset,
                        endTime = endZdt.toInstant(),
                        endZoneOffset = endZdt.offset,
                        volume = Volume.milliliters(input.waterMl),
                        metadata = Metadata.manualEntry(
                            clientRecordId = hydrationClientId,
                            clientRecordVersion = versionStamp
                        )
                    )
                    recordsToInsert.add(hydrationRecord)
                    wroteHydration = true
                }

                if (recordsToInsert.isNotEmpty()) {
                    client.insertRecords(recordsToInsert)
                }

                val res = JSObject().apply {
                    put("writtenNutrition", wroteNutrition)
                    put("writtenHydration", wroteHydration)
                    put("recordId", nutritionClientId)
                    put("date", input.date)
                }
                call.resolve(res)
            } catch (e: Exception) {
                call.reject("Could not write to Health Connect: ${e.message}", e)
            }
        }
    }
}
