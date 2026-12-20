use crate::analytics::ring_stroke_metrics;
use crate::json::Value;
use crate::nutrition::js_round;

const CAFFEINE_HALF_LIFE_HOURS: f64 = 5.0;

#[inline]
fn clean2(n: f64) -> f64 {
    js_round(n * 100.0) / 100.0
}

#[inline]
fn liquid_fill_metrics(val: f64, goal: f64) -> (f64, &'static str, i64) {
    let safe_goal = if goal.is_finite() && goal > 0.0 { goal } else { 1.0 };
    let safe_val = if val.is_finite() && val > 0.0 { val } else { 0.0 };
    let raw_pct = ((safe_val / safe_goal) * 100.0).clamp(0.0, 100.0);
    let state = if raw_pct <= 0.05 {
        "empty"
    } else if raw_pct >= 99.5 {
        "full"
    } else {
        "partial"
    };
    let visual_pct = match state {
        "empty" => 0.0,
        "full" => 100.0,
        _ => raw_pct.clamp(6.0, 98.0),
    };
    (js_round(visual_pct * 10.0) / 10.0, state, js_round(raw_pct) as i64)
}

/// Computes all 4 concentric ring stroke metrics AND all 4 liquid macro vessel fill metrics
/// in a single zero-overhead Rust call (replaces 4 separate WASM FFI round-trips + JS math).
pub fn batch_today_ring_and_vessel_metrics(
    kcal: f64,
    kcal_goal: f64,
    protein: f64,
    pro_goal: f64,
    carbs: f64,
    carb_goal: f64,
    fat: f64,
    fat_goal: f64,
    fiber: f64,
    fiber_goal: f64,
) -> Value {
    let rk = ring_stroke_metrics("kcal", kcal / kcal_goal.max(1.0));
    let rp = ring_stroke_metrics("protein", protein / pro_goal.max(1.0));
    let rc = ring_stroke_metrics("carbs", carbs / carb_goal.max(1.0));
    let rf = ring_stroke_metrics("fat", fat / fat_goal.max(1.0));

    let (vp, sp, pp) = liquid_fill_metrics(protein, pro_goal);
    let (vc, sc, pc) = liquid_fill_metrics(carbs, carb_goal);
    let (vf, sf, pf) = liquid_fill_metrics(fat, fat_goal);
    let (vfib, sfib, pfib) = liquid_fill_metrics(fiber, fiber_goal);

    json!({
        "rings": {
            "kcal": rk,
            "protein": rp,
            "carbs": rc,
            "fat": rf
        },
        "vessels": {
            "protein": { "visualPct": vp, "state": sp, "rawPct": pp },
            "carbs": { "visualPct": vc, "state": sc, "rawPct": pc },
            "fats": { "visualPct": vf, "state": sf, "rawPct": pf },
            "fiber": { "visualPct": vfib, "state": sfib, "rawPct": pfib }
        }
    })
}

/// Computes remaining caffeine (mg) using exponential 5-hour half-life decay in compiled Rust.
pub fn compute_caffeine_summary(input: &Value) -> Value {
    let entries = input
        .get("entries")
        .and_then(|v| v.as_array())
        .map(Vec::as_slice)
        .unwrap_or(&[]);
    let now_min = input
        .get("nowMinutes")
        .and_then(|v| v.as_f64())
        .filter(|v| v.is_finite())
        .unwrap_or(720.0);
    let bedtime_min = input
        .get("bedtimeMinutes")
        .and_then(|v| v.as_f64())
        .filter(|v| v.is_finite())
        .unwrap_or(1380.0);
    let limit_mg = input
        .get("dailyLimitMg")
        .and_then(|v| v.as_f64())
        .filter(|v| v.is_finite() && *v > 0.0)
        .unwrap_or(400.0);
    let sleep_threshold = input
        .get("sleepThresholdMg")
        .and_then(|v| v.as_f64())
        .filter(|v| v.is_finite() && *v > 0.0)
        .unwrap_or(50.0);

    let mut parsed: Vec<(f64, f64)> = Vec::with_capacity(entries.len());
    let mut total_mg = 0.0_f64;
    for e in entries {
        let mg = e
            .get("mg")
            .and_then(|v| v.as_f64())
            .filter(|v| v.is_finite() && *v > 0.0)
            .unwrap_or(0.0);
        if mg <= 0.0 {
            continue;
        }
        let mins = e
            .get("minutes")
            .and_then(|v| v.as_f64())
            .filter(|v| v.is_finite())
            .unwrap_or(now_min);
        total_mg += mg;
        parsed.push((mins, mg));
    }

    let late_night_bed = bedtime_min < 360.0;
    let eff_bed = if late_night_bed {
        bedtime_min + 1440.0
    } else {
        bedtime_min
    };
    let eff_now = if late_night_bed && now_min < 240.0 {
        now_min + 1440.0
    } else {
        now_min
    };

    let mut max_eff_entry = f64::NEG_INFINITY;
    let eff_parsed: Vec<(f64, f64)> = parsed
        .into_iter()
        .map(|(t_min, mg)| {
            let eff_t = if late_night_bed && t_min < 240.0 {
                t_min + 1440.0
            } else {
                t_min
            };
            if eff_t > max_eff_entry {
                max_eff_entry = eff_t;
            }
            (eff_t, mg)
        })
        .collect();

    let remaining_at = |target_min: f64| -> f64 {
        let mut sum = 0.0_f64;
        for &(t_min, mg) in &eff_parsed {
            let delta_h = (target_min - t_min) / 60.0;
            if delta_h >= 0.0 {
                sum += mg * 0.5_f64.powf(delta_h / CAFFEINE_HALF_LIFE_HOURS);
            }
        }
        sum
    };

    let eval_bed = if max_eff_entry.is_finite() {
        eff_bed.max(max_eff_entry)
    } else {
        eff_bed
    };
    let active_now = remaining_at(eff_now);
    let at_bedtime = remaining_at(eval_bed);
    let sleep_alert = at_bedtime >= sleep_threshold;
    let over_limit = total_mg > limit_mg;

    json!({
        "totalMg": js_round(total_mg),
        "activeNowMg": clean2(active_now),
        "atBedtimeMg": clean2(at_bedtime),
        "sleepAlert": sleep_alert,
        "overLimit": over_limit
    })
}

/// Computes Epley estimated 1RM: weight * (1 + reps / 30) (returns weight for reps <= 1).
#[inline]
pub fn epley_1rm(weight: f64, reps: f64) -> f64 {
    if !weight.is_finite() || weight <= 0.0 || !reps.is_finite() || reps <= 0.0 {
        return 0.0;
    }
    if reps <= 1.0 {
        return js_round(weight * 10.0) / 10.0;
    }
    let est = weight * (1.0 + reps.min(36.0) / 30.0);
    js_round(est * 10.0) / 10.0
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn batches_ring_and_vessel_metrics_accurately() {
        let out = batch_today_ring_and_vessel_metrics(
            1800.0, 2200.0, 140.0, 165.0, 200.0, 220.0, 55.0, 70.0, 28.0, 28.0,
        );
        assert!(out
            .get("rings")
            .and_then(|v| v.get("kcal"))
            .and_then(|v| v.get("dasharray"))
            .and_then(|v| v.as_str())
            .is_some());
        assert_eq!(
            out.get("vessels")
                .and_then(|v| v.get("fiber"))
                .and_then(|v| v.get("state"))
                .and_then(|v| v.as_str()),
            Some("full")
        );
        assert_eq!(
            out.get("vessels")
                .and_then(|v| v.get("protein"))
                .and_then(|v| v.get("state"))
                .and_then(|v| v.as_str()),
            Some("partial")
        );
    }

    #[test]
    fn computes_caffeine_half_life_and_epley_1rm() {
        let caf = compute_caffeine_summary(&json!({
            "entries": [{"minutes": 480, "mg": 200}],
            "nowMinutes": 780,
            "bedtimeMinutes": 1380
        }));
        assert_eq!(caf.get("totalMg").and_then(|v| v.as_f64()), Some(200.0));
        assert_eq!(caf.get("activeNowMg").and_then(|v| v.as_f64()), Some(100.0));
        assert_eq!(epley_1rm(100.0, 10.0), 133.3);
        assert_eq!(epley_1rm(100.0, 1.0), 100.0);
    }
}
