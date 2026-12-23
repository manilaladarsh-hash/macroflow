use crate::health::{parse_ymd_strict, ymd_from_days};
use crate::json::Value;
use crate::nutrition::{
    compute_macros_for_calories, format_amount, goal_calorie_multiplier, js_round, round1,
    scale_food_portion, LB_PER_KG,
};
use crate::staples::{
    all_staple_specs, rda_profiles_value, StapleFoodSpec, MICRONUTRIENT_DEFS,
};
use std::collections::{BTreeMap, HashSet};

fn v_str(v: Option<&Value>, default: &str) -> String {
    match v {
        Some(Value::String(s)) => s.clone(),
        Some(Value::Number(n)) => n.to_string(),
        _ => default.to_string(),
    }
}

fn v_opt_f64(v: Option<&Value>) -> Option<f64> {
    match v {
        Some(Value::Number(n)) => n.as_f64().filter(|x| x.is_finite()),
        Some(Value::String(s)) => s.trim().parse::<f64>().ok().filter(|x| x.is_finite()),
        _ => None,
    }
}

#[inline]
fn round2(x: f64) -> f64 {
    js_round(x * 100.0) / 100.0
}

fn interpolate_trend_at(trend_by_day: &BTreeMap<i64, f64>, day: i64) -> Option<f64> {
    if let Some(&exact) = trend_by_day.get(&day) {
        return Some(round2(exact));
    }
    let before = trend_by_day.range(..day).next_back();
    let after = trend_by_day.range((day + 1)..).next();
    match (before, after) {
        (Some((&d0, &t0)), Some((&d1, &t1))) if d1 > d0 => {
            let frac = (day - d0) as f64 / (d1 - d0) as f64;
            Some(round2(t0 + (t1 - t0) * frac))
        }
        (Some((_, &t0)), _) => Some(round2(t0)),
        _ => None,
    }
}

pub fn compute_adaptive_expenditure(input: &Value) -> Value {
    let baseline_tdee = v_opt_f64(input.get("baselineTdee"))
        .filter(|&x| x > 0.0)
        .unwrap_or(2000.0)
        .clamp(800.0, 10000.0);
    let height_cm = v_opt_f64(input.get("heightCm"))
        .filter(|&x| x > 0.0)
        .unwrap_or(178.0);
    let _body_fat_pct = v_opt_f64(input.get("bodyFatPct")).filter(|&x| (2.0..=70.0).contains(&x));
    let goal = v_str(input.get("goal"), "maintenance");
    let diet_style = v_str(input.get("dietStyle"), "balanced");
    let today_key = v_str(input.get("todayKey"), "");
    let last_checkin_str = v_str(input.get("lastCheckInDate"), "");

    // Collect raw intake & weight days first so we can infer `today_days` if omitted.
    let mut raw_intakes: Vec<(i64, f64, bool)> = Vec::new();
    if let Some(arr) = input.get("intakeDays").and_then(|v| v.as_array()) {
        for item in arr {
            let Some(date_str) = item.get("date").and_then(|v| v.as_str()) else {
                continue;
            };
            let Some(day) = parse_ymd_strict(date_str) else {
                continue;
            };
            let kcal = v_opt_f64(item.get("calories")).unwrap_or(0.0);
            let logged = item
                .get("logged")
                .and_then(|v| v.as_bool())
                .unwrap_or(kcal > 0.0);
            raw_intakes.push((day, kcal, logged));
        }
    }

    let mut raw_weights: Vec<(i64, f64)> = Vec::new();
    if let Some(arr) = input.get("weightsKg").and_then(|v| v.as_array()) {
        for item in arr {
            let Some(date_str) = item.get("date").and_then(|v| v.as_str()) else {
                continue;
            };
            let Some(day) = parse_ymd_strict(date_str) else {
                continue;
            };
            let Some(val) = v_opt_f64(item.get("value")).filter(|&x| x > 0.0) else {
                continue;
            };
            raw_weights.push((day, val));
        }
    }

    let today_days = parse_ymd_strict(&today_key).unwrap_or_else(|| {
        let max_i = raw_intakes.iter().map(|(d, _, _)| *d).max();
        let max_w = raw_weights.iter().map(|(d, _)| *d).max();
        max_i.max(max_w).map(|d| d + 1).unwrap_or(20000)
    });

    // 1. Filter intakeDays to finished days (`date < todayKey`) with >= 500 kcal outlier guard.
    let mut intake_dedup: BTreeMap<i64, (f64, bool)> = BTreeMap::new();
    for (day, kcal, logged) in raw_intakes {
        if day < today_days {
            intake_dedup.insert(day, (kcal, logged));
        }
    }

    let mut valid_intake: BTreeMap<i64, f64> = BTreeMap::new();
    let mut partial_days_skipped: usize = 0;
    for (day, (kcal, logged)) in intake_dedup {
        if !logged {
            continue;
        }
        if kcal > 0.0 && kcal < 500.0 {
            partial_days_skipped += 1;
        } else if kcal >= 500.0 {
            valid_intake.insert(day, kcal);
        }
    }

    // 2. Sort weightsKg by valid civil date and compute gap-aware EWMA trend (`alpha = 0.10`).
    let mut weights_by_day: BTreeMap<i64, f64> = BTreeMap::new();
    for (day, val) in raw_weights {
        if day <= today_days {
            weights_by_day.insert(day, val);
        }
    }

    let alpha = 0.10_f64;
    let mut trend_by_day: BTreeMap<i64, f64> = BTreeMap::new();
    let mut prev_trend_state: Option<(i64, f64)> = None;
    for (&day, &val) in &weights_by_day {
        let next_trend = match prev_trend_state {
            Some((prev_day, prev_t)) => {
                let delta_days = (day - prev_day).max(1) as i32;
                let w = 1.0 - (1.0 - alpha).powi(delta_days);
                prev_t + w * (val - prev_t)
            }
            None => val,
        };
        prev_trend_state = Some((day, next_trend));
        trend_by_day.insert(day, next_trend);
    }

    // Determine simulation date range for rolling 21-day windows `[d - 20 ..= d]`.
    let min_i = valid_intake.keys().next().copied();
    let min_w = trend_by_day.keys().next().copied();
    let first_data_day = match (min_i, min_w) {
        (Some(a), Some(b)) => Some(a.min(b)),
        (Some(a), None) => Some(a),
        (None, Some(b)) => Some(b),
        (None, None) => None,
    };

    let end_day = if trend_by_day.contains_key(&today_days) {
        today_days
    } else {
        today_days - 1
    };

    let beta = 0.20_f64;
    let min_tdee = baseline_tdee * 0.55;
    let max_tdee = baseline_tdee * 1.75;

    let mut smoothed_tdee: Option<f64> = None;
    let mut latest_daily_delta_kg: f64 = 0.0;
    let mut series: Vec<Value> = Vec::new();

    if let Some(first_day) = first_data_day {
        // Bound iteration start to at most 120 days before end_day to avoid huge loops on multi-year logs,
        // while keeping `series` crisp (up to last 90 days).
        let sim_start = first_day.max(end_day - 120);
        let series_start = first_day.max(end_day - 89);

        for d in sim_start..=end_day {
            let win_start = d - 20;
            let mut intake_sum = 0.0;
            let mut w_logged = 0usize;
            for (_, &kcal) in valid_intake.range(win_start..=d) {
                intake_sum += kcal;
                w_logged += 1;
            }

            let trends_in_win: Vec<(i64, f64)> = trend_by_day
                .range(win_start..=d)
                .map(|(&k, &v)| (k, v))
                .collect();
            let w_weigh_ins = trends_in_win.len();
            let w_span = if w_weigh_ins >= 2 {
                trends_in_win.last().unwrap().0 - trends_in_win.first().unwrap().0
            } else {
                0
            };

            if w_logged >= 4 && w_weigh_ins >= 2 && w_span >= 4 {
                let mean_intake = intake_sum / (w_logged as f64);
                let trend_start = trends_in_win.first().unwrap().1;
                let trend_end = trends_in_win.last().unwrap().1;
                let daily_delta_kg = (trend_end - trend_start) / (w_span as f64);
                latest_daily_delta_kg = daily_delta_kg;

                let raw_tdee = (mean_intake - daily_delta_kg * 7700.0).clamp(min_tdee, max_tdee);
                let conf_w = ((w_logged as f64 / 14.0).min(1.0)
                    * (w_weigh_ins as f64 / 4.0).min(1.0))
                .clamp(0.0, 1.0);
                let blended = baseline_tdee * (1.0 - conf_w) + raw_tdee * conf_w;

                smoothed_tdee = Some(match smoothed_tdee {
                    Some(prev) => prev + beta * (blended - prev),
                    None => blended,
                });
            }

            if d >= series_start {
                let day_tdee = js_round(smoothed_tdee.unwrap_or(baseline_tdee)) as i64;
                let trend_w = interpolate_trend_at(&trend_by_day, d);
                let day_intake = valid_intake.get(&d).map(|&c| js_round(c) as i64);
                series.push(json!({
                    "date": ymd_from_days(d),
                    "tdee": day_tdee,
                    "trendWeightKg": trend_w,
                    "intake": day_intake
                }));
            }
        }
    }

    // Active 21-day window summary metrics ending at `end_day` / `today_days - 1`.
    let intake_win_end = today_days - 1;
    let intake_win_start = intake_win_end - 20;
    let logged_days = valid_intake.range(intake_win_start..=intake_win_end).count();

    let weight_win_start = end_day - 20;
    let active_trends: Vec<(i64, f64)> = trend_by_day
        .range(weight_win_start..=end_day)
        .map(|(&k, &v)| (k, v))
        .collect();
    let weigh_in_count = active_trends.len();
    let span_days = if weigh_in_count >= 2 {
        (active_trends.last().unwrap().0 - active_trends.first().unwrap().0).max(0) as usize
    } else {
        0
    };

    let weekly_rate_kg = if weigh_in_count >= 2 && span_days >= 1 {
        let delta = active_trends.last().unwrap().1 - active_trends.first().unwrap().1;
        round2((delta / (span_days as f64)) * 7.0)
    } else if smoothed_tdee.is_some() {
        round2(latest_daily_delta_kg * 7.0)
    } else {
        0.0
    };

    // Confidence score (0..=100) and tier classification.
    let confidence_score: i64 = if logged_days < 4 || weigh_in_count < 2 || span_days < 4 {
        let partial = (logged_days.min(4) as f64 / 4.0) * 14.0
            + (weigh_in_count.min(2) as f64 / 2.0) * 10.0
            + (span_days.min(4) as f64 / 4.0) * 8.0;
        (js_round(partial) as i64).clamp(0, 32)
    } else {
        let intake_pts = (logged_days as f64 / 16.0).min(1.0) * 40.0;
        let weigh_pts = (weigh_in_count as f64 / 6.0).min(1.0) * 25.0;
        let span_pts = (span_days as f64 / 14.0).min(1.0) * 25.0;
        (js_round(10.0 + intake_pts + weigh_pts + span_pts) as i64).clamp(35, 100)
    };

    let confidence = if confidence_score < 35 {
        "calibrating"
    } else if confidence_score < 60 {
        "low"
    } else if confidence_score < 80 {
        "medium"
    } else {
        "high"
    };

    let check_in_ready = confidence_score >= 50 && {
        if last_checkin_str.trim().is_empty() {
            true
        } else if let Some(last_days) = parse_ymd_strict(&last_checkin_str) {
            (today_days - last_days) >= 7
        } else {
            true
        }
    };

    let estimated_tdee = js_round(smoothed_tdee.unwrap_or(baseline_tdee)) as i64;
    let baseline_tdee_i64 = js_round(baseline_tdee) as i64;
    let delta_from_baseline = estimated_tdee - baseline_tdee_i64;

    let weight_lbs = v_opt_f64(input.get("weightLbs"))
        .filter(|&w| w > 0.0)
        .or_else(|| {
            trend_by_day
                .values()
                .next_back()
                .map(|&kg| kg * LB_PER_KG)
        })
        .unwrap_or(175.0);

    let rec_calories = js_round(estimated_tdee as f64 * goal_calorie_multiplier(&goal)) as i64;
    let rec_macros = compute_macros_for_calories(rec_calories, weight_lbs, height_cm, &diet_style);

    json!({
        "estimatedTdee": estimated_tdee,
        "baselineTdee": baseline_tdee_i64,
        "deltaFromBaseline": delta_from_baseline,
        "confidence": confidence,
        "confidenceScore": confidence_score,
        "loggedDays": logged_days,
        "partialDaysSkipped": partial_days_skipped,
        "weighInCount": weigh_in_count,
        "spanDays": span_days,
        "weeklyRateKg": weekly_rate_kg,
        "checkInReady": check_in_ready,
        "recommended": {
            "calories": rec_macros.calories,
            "protein": rec_macros.protein,
            "carbs": rec_macros.carbs,
            "fats": rec_macros.fats,
            "fiber": rec_macros.fiber,
            "netCarbs": rec_macros.net_carbs,
            "sugarMax": rec_macros.sugar_max,
            "saturatedFatMax": rec_macros.saturated_fat_max
        },
        "series": series
    })
}

// ============================================================================
// 2. Macro Gap Solver (`suggest_macro_fillers`)
// ============================================================================

#[derive(Clone, Copy)]
struct CandidateScalars {
    base_size: f64,
    base_cal: f64,
    base_p: f64,
    base_c: f64,
    base_f: f64,
    base_fib: f64,
}

impl CandidateScalars {
    fn from_food(food: &Value) -> Option<Self> {
        let base = food
            .get("portionBase")
            .filter(|v| v.is_object())
            .unwrap_or(food);
        let base_size = v_opt_f64(base.get("servingSize")).unwrap_or(0.0);
        if !base_size.is_finite() || base_size <= 0.0 {
            return None;
        }
        Some(Self {
            base_size,
            base_cal: v_opt_f64(base.get("calories")).unwrap_or(0.0),
            base_p: v_opt_f64(base.get("protein")).unwrap_or(0.0),
            base_c: v_opt_f64(base.get("carbs")).unwrap_or(0.0),
            base_f: v_opt_f64(base.get("fats")).unwrap_or(0.0),
            base_fib: v_opt_f64(base.get("fiber")).unwrap_or(0.0),
        })
    }

    #[inline]
    fn scaled_at(&self, amount: f64) -> Option<(i64, f64, f64, f64, f64)> {
        if !amount.is_finite() || amount < 0.01 {
            return None;
        }
        let factor = amount / self.base_size;
        let cal = js_round(self.base_cal * factor);
        if !cal.is_finite() {
            return None;
        }
        Some((
            cal as i64,
            round1(self.base_p * factor),
            round1(self.base_c * factor),
            round1(self.base_f * factor),
            round1(self.base_fib * factor),
        ))
    }
}

#[derive(Clone)]
struct FillerCandidate {
    food: Value,
    scalars: CandidateScalars,
    short_title: String,
    family: String,
    min_amt: f64,
    max_amt: f64,
    step_amt: f64,
    is_extra: bool,
}

fn food_family_key(name: &str) -> String {
    let l = name.to_ascii_lowercase();
    for (kw, fam) in [
        ("chicken", "chicken"),
        ("greek yogurt", "yogurt"),
        ("skyr", "yogurt"),
        ("yogurt", "yogurt"),
        ("cottage cheese", "cottage_cheese"),
        ("salmon", "salmon"),
        ("tuna", "tuna"),
        ("cod", "cod"),
        ("sardine", "sardine"),
        ("shrimp", "shrimp"),
        ("egg white", "egg_white"),
        ("egg", "egg"),
        ("whey", "whey"),
        ("protein powder", "whey"),
        ("sirloin", "steak"),
        ("ribeye", "steak"),
        ("steak", "steak"),
        ("turkey", "turkey"),
        ("pork", "pork"),
        ("tofu", "tofu"),
        ("tempeh", "tempeh"),
        ("edamame", "edamame"),
        ("lentil", "lentil"),
        ("dal", "lentil"),
        ("black bean", "beans"),
        ("chickpea", "chickpea"),
        ("garbanzo", "chickpea"),
        ("oat", "oats"),
        ("rice cake", "rice_cake"),
        ("rice", "rice"),
        ("quinoa", "quinoa"),
        ("sourdough", "bread"),
        ("bread", "bread"),
        ("tortilla", "tortilla"),
        ("sweet potato", "sweet_potato"),
        ("potato", "potato"),
        ("banana", "banana"),
        ("apple", "apple"),
        ("blueberr", "berries"),
        ("strawberr", "berries"),
        ("raspberr", "berries"),
        ("blackberr", "berries"),
        ("avocado", "avocado"),
        ("almond milk", "milk"),
        ("oat milk", "milk"),
        ("whole milk", "milk"),
        ("kefir", "milk"),
        ("peanut butter", "nut_butter"),
        ("almond", "nuts"),
        ("walnut", "nuts"),
        ("pistachio", "nuts"),
        ("cashew", "nuts"),
        ("peanut", "nuts"),
        ("pumpkin seed", "seeds"),
        ("sunflower seed", "seeds"),
        ("hemp", "seeds"),
        ("chia", "seeds"),
        ("flax", "seeds"),
        ("cheese", "cheese"),
        ("feta", "cheese"),
        ("mozzarella", "cheese"),
        ("cheddar", "cheese"),
        ("gouda", "cheese"),
        ("parmesan", "cheese"),
        ("paneer", "cheese"),
        ("chocolate", "chocolate"),
    ] {
        if l.contains(kw) {
            return fam.to_string();
        }
    }
    l.split(|c: char| !c.is_alphanumeric())
        .find(|w| w.len() >= 3)
        .unwrap_or("other")
        .to_string()
}

fn clean_display_title(name: &str) -> String {
    match name {
        "Plain Greek Yogurt (Nonfat)" => "Greek Yogurt".to_string(),
        "Icelandic Skyr (Plain, Nonfat)" => "Icelandic Skyr".to_string(),
        "Cottage Cheese (2% Milkfat)" => "Cottage Cheese".to_string(),
        "Chicken Breast (Grilled, Cooked)" => "Chicken Breast".to_string(),
        "Atlantic Salmon (Grilled, Cooked)" => "Grilled Salmon".to_string(),
        "Canned Tuna (In water, drained)" => "Canned Tuna".to_string(),
        "Top Sirloin Steak (Lean, Grilled)" => "Sirloin Steak".to_string(),
        "Pork Tenderloin (Roasted, Lean)" => "Pork Tenderloin".to_string(),
        "Atlantic Cod (Baked, Cooked)" => "Baked Cod".to_string(),
        "Shrimp (Cooked, Peeled)" => "Cooked Shrimp".to_string(),
        "Turkey Breast (Deli sliced)" => "Turkey Breast".to_string(),
        "Whole Large Egg (Boiled)" => "Boiled Eggs".to_string(),
        "Egg Whites (Liquid, Cartoned)" => "Egg Whites".to_string(),
        "Protein Powder (Whey Isolate)" => "Whey Isolate".to_string(),
        "White Rice (Cooked, Japanese Short Grain)" => "Cooked White Rice".to_string(),
        "Jasmine Rice (Cooked, Chinese)" => "Jasmine Rice".to_string(),
        "Basmati Rice (Cooked)" => "Basmati Rice".to_string(),
        "Rolled Oats (Dry)" => "Rolled Oats".to_string(),
        "Oatmeal (Cooked, Plain)" => "Oatmeal".to_string(),
        "Quinoa (Dry)" => "Quinoa".to_string(),
        "Sourdough Bread (Artisan Sliced)" => "Sourdough Bread".to_string(),
        "Whole Grain Bread (100% Sliced)" => "Whole Grain Bread".to_string(),
        "Sweet Potato (Baked)" => "Sweet Potato".to_string(),
        "Potato, Russet (Baked)" => "Baked Potato".to_string(),
        "Banana (Raw)" => "Banana".to_string(),
        "Blueberries (Raw)" => "Blueberries".to_string(),
        "Strawberries (Raw)" => "Strawberries".to_string(),
        "Raspberries (Raw)" => "Raspberries".to_string(),
        "Apple, Gala (Raw, with skin)" => "Apple".to_string(),
        "Avocado (Hass, Raw)" => "Avocado".to_string(),
        "Whole Almonds (Raw)" => "Almonds".to_string(),
        "Peanut Butter (Creamy)" => "Peanut Butter".to_string(),
        "Pumpkin Seeds / Pepitas (Raw, Dried)" => "Pumpkin Seeds".to_string(),
        "Hemp Hearts (Shelled Hemp Seeds)" => "Hemp Hearts".to_string(),
        "Chia Seeds (Dry)" => "Chia Seeds".to_string(),
        "Tofu, Extra Firm (Raw)" => "Extra-Firm Tofu".to_string(),
        "Tempeh (Cooked)" => "Tempeh".to_string(),
        "Edamame (Boiled, Shelled)" => "Edamame".to_string(),
        "Lentils, Green/Brown (Cooked)" => "Cooked Lentils".to_string(),
        "Black Beans (Canned, Drained)" => "Black Beans".to_string(),
        "Garbanzo Beans / Chickpeas (Cooked)" => "Chickpeas".to_string(),
        "Whole Milk (3.25% Fat)" => "Whole Milk".to_string(),
        _ => {
            if let Some(idx) = name.find('(') {
                let prefix = name[..idx].trim().trim_end_matches(',');
                if !prefix.is_empty() {
                    return prefix.to_string();
                }
            }
            name.to_string()
        }
    }
}

/// Curated meal-friendly staple names and their realistic culinary `(min_g, max_g, step_g)` bounds.
const CURATED_FILLER_STAPLES: &[(&str, f64, f64, f64)] = &[
    // Lean / High-Protein Anchors (75–250g; protein powder 25–50g)
    ("Plain Greek Yogurt (Nonfat)", 100.0, 250.0, 25.0),
    ("Icelandic Skyr (Plain, Nonfat)", 100.0, 250.0, 25.0),
    ("Cottage Cheese (2% Milkfat)", 100.0, 250.0, 25.0),
    ("Chicken Breast (Grilled, Cooked)", 80.0, 240.0, 20.0),
    ("Canned Tuna (In water, drained)", 80.0, 200.0, 20.0),
    ("Atlantic Salmon (Grilled, Cooked)", 80.0, 220.0, 20.0),
    ("Top Sirloin Steak (Lean, Grilled)", 80.0, 220.0, 20.0),
    ("Pork Tenderloin (Roasted, Lean)", 80.0, 220.0, 20.0),
    ("Atlantic Cod (Baked, Cooked)", 90.0, 240.0, 30.0),
    ("Shrimp (Cooked, Peeled)", 80.0, 220.0, 20.0),
    ("Turkey Breast (Deli sliced)", 75.0, 200.0, 25.0),
    ("Whole Large Egg (Boiled)", 100.0, 200.0, 50.0),
    ("Egg Whites (Liquid, Cartoned)", 100.0, 250.0, 25.0),
    ("Protein Powder (Whey Isolate)", 25.0, 50.0, 5.0),
    ("Tofu, Extra Firm (Raw)", 85.0, 245.0, 20.0),
    ("Tempeh (Cooked)", 80.0, 200.0, 20.0),
    ("Edamame (Boiled, Shelled)", 80.0, 220.0, 20.0),
    // Wholesome Carbs, Grains, Tubers, Legumes & Fruit (50–250g; dry oats 50–85g)
    ("White Rice (Cooked, Japanese Short Grain)", 80.0, 250.0, 20.0),
    ("Basmati Rice (Cooked)", 80.0, 250.0, 20.0),
    ("Rolled Oats (Dry)", 50.0, 85.0, 5.0),
    ("Oatmeal (Cooked, Plain)", 120.0, 250.0, 25.0),
    ("Quinoa (Dry)", 50.0, 80.0, 10.0),
    ("Sweet Potato (Baked)", 80.0, 250.0, 20.0),
    ("Potato, Russet (Baked)", 80.0, 250.0, 20.0),
    ("Sourdough Bread (Artisan Sliced)", 50.0, 110.0, 10.0),
    ("Whole Grain Bread (100% Sliced)", 50.0, 100.0, 10.0),
    ("Lentils, Green/Brown (Cooked)", 80.0, 240.0, 20.0),
    ("Black Beans (Canned, Drained)", 80.0, 220.0, 20.0),
    ("Garbanzo Beans / Chickpeas (Cooked)", 80.0, 220.0, 20.0),
    ("Banana (Raw)", 80.0, 200.0, 20.0),
    ("Blueberries (Raw)", 60.0, 200.0, 20.0),
    ("Strawberries (Raw)", 80.0, 240.0, 20.0),
    ("Raspberries (Raw)", 60.0, 180.0, 20.0),
    ("Apple, Gala (Raw, with skin)", 100.0, 220.0, 20.0),
    ("Whole Milk (3.25% Fat)", 150.0, 250.0, 25.0),
    // Healthy Fats, Nuts, Seeds & Nut Butters (strictly capped!)
    ("Avocado (Hass, Raw)", 50.0, 130.0, 10.0),
    ("Peanut Butter (Creamy)", 15.0, 30.0, 5.0),
    ("Whole Almonds (Raw)", 20.0, 40.0, 5.0),
    ("Walnuts (English, Halves)", 20.0, 40.0, 5.0),
    ("Pistachios (Shelled, Roasted)", 20.0, 40.0, 5.0),
    ("Pumpkin Seeds / Pepitas (Raw, Dried)", 20.0, 40.0, 5.0),
    ("Hemp Hearts (Shelled Hemp Seeds)", 20.0, 40.0, 5.0),
    ("Chia Seeds (Dry)", 15.0, 30.0, 5.0),
];

/// Curated culinary 2-food pairings `(food_a_name, food_b_name)`.
const CURATED_PAIRINGS: &[(&str, &str)] = &[
    ("Plain Greek Yogurt (Nonfat)", "Blueberries (Raw)"),
    ("Plain Greek Yogurt (Nonfat)", "Rolled Oats (Dry)"),
    ("Plain Greek Yogurt (Nonfat)", "Strawberries (Raw)"),
    ("Plain Greek Yogurt (Nonfat)", "Whole Almonds (Raw)"),
    ("Icelandic Skyr (Plain, Nonfat)", "Raspberries (Raw)"),
    ("Chicken Breast (Grilled, Cooked)", "White Rice (Cooked, Japanese Short Grain)"),
    ("Chicken Breast (Grilled, Cooked)", "Sweet Potato (Baked)"),
    ("Chicken Breast (Grilled, Cooked)", "Avocado (Hass, Raw)"),
    ("Canned Tuna (In water, drained)", "Sourdough Bread (Artisan Sliced)"),
    ("Canned Tuna (In water, drained)", "White Rice (Cooked, Japanese Short Grain)"),
    ("Whole Large Egg (Boiled)", "Sourdough Bread (Artisan Sliced)"),
    ("Whole Large Egg (Boiled)", "Avocado (Hass, Raw)"),
    ("Cottage Cheese (2% Milkfat)", "Banana (Raw)"),
    ("Cottage Cheese (2% Milkfat)", "Whole Almonds (Raw)"),
    ("Cottage Cheese (2% Milkfat)", "Blueberries (Raw)"),
    ("Tofu, Extra Firm (Raw)", "Quinoa (Dry)"),
    ("Edamame (Boiled, Shelled)", "Basmati Rice (Cooked)"),
    ("Atlantic Salmon (Grilled, Cooked)", "White Rice (Cooked, Japanese Short Grain)"),
    ("Atlantic Salmon (Grilled, Cooked)", "Sweet Potato (Baked)"),
    ("Top Sirloin Steak (Lean, Grilled)", "Potato, Russet (Baked)"),
    ("Protein Powder (Whey Isolate)", "Banana (Raw)"),
    ("Protein Powder (Whey Isolate)", "Rolled Oats (Dry)"),
    ("Protein Powder (Whey Isolate)", "Whole Milk (3.25% Fat)"),
    ("Turkey Breast (Deli sliced)", "Whole Grain Bread (100% Sliced)"),
    ("Sourdough Bread (Artisan Sliced)", "Peanut Butter (Creamy)"),
    ("Banana (Raw)", "Peanut Butter (Creamy)"),
    ("Apple, Gala (Raw, with skin)", "Peanut Butter (Creamy)"),
    ("Rolled Oats (Dry)", "Chia Seeds (Dry)"),
];

fn infer_extra_food_bounds(food: &Value) -> Option<(f64, f64, f64)> {
    let name = v_str(food.get("name"), "");
    if name.trim().is_empty() {
        return None;
    }
    let name_l = name.to_ascii_lowercase();
    let kind_l = v_str(food.get("type"), "").to_ascii_lowercase();

    // Exclude condiments, spices, pure salt, vinegar, soy sauce, pure oils, sweets, snacks, beverages, high added sugar
    let added_sugar_raw = v_opt_f64(food.get("addedSugar")).unwrap_or(0.0);
    if kind_l.contains("condiment")
        || kind_l.contains("fats/oils")
        || kind_l.contains("sweet")
        || kind_l.contains("beverage")
        || kind_l.contains("snack")
        || added_sugar_raw > 15.0
        || name_l.contains("soy sauce")
        || name_l.contains("vinegar")
        || name_l.contains("salt")
        || name_l.contains("lemon juice")
        || name_l.contains("olive oil")
        || name_l.contains("ghee")
        || name_l.contains("vegemite")
        || name_l.contains("miso")
    {
        return None;
    }

    let base_size = v_opt_f64(food.get("servingSize")).unwrap_or(100.0);
    let cal = v_opt_f64(food.get("calories")).unwrap_or(0.0);
    if base_size <= 0.0 || cal <= 10.0 {
        return None;
    }

    let unit = v_str(food.get("servingUnit"), "g").to_ascii_lowercase();
    if unit != "g" && unit != "ml" {
        return Some((0.5 * base_size, 2.0 * base_size, 0.5 * base_size));
    }

    let per100 = 100.0 / base_size;
    if added_sugar_raw * per100 > 15.0 {
        return None;
    }
    let p100 = v_opt_f64(food.get("protein")).unwrap_or(0.0) * per100;
    let f100 = v_opt_f64(food.get("fats")).unwrap_or(0.0) * per100;
    let na100 = food
        .pointer("/micros/sodium")
        .and_then(|v| v_opt_f64(Some(v)))
        .unwrap_or(0.0)
        * per100;
    if na100 > 2200.0 {
        return None;
    }

    if name_l.contains("butter") || f100 >= 65.0 {
        Some((15.0, 30.0, 5.0))
    } else if kind_l.contains("nuts") || f100 >= 40.0 {
        Some((20.0, 40.0, 5.0))
    } else if kind_l.contains("supplement") || p100 >= 60.0 || name_l.contains("whey") {
        Some((25.0, 50.0, 5.0))
    } else {
        Some((75.0, 240.0, 15.0))
    }
}

fn format_filler_reason(
    cal: i64,
    p: f64,
    c: f64,
    f: f64,
    fib: f64,
    rem_cal: f64,
    rem_p: f64,
    rem_c: f64,
    rem_f: f64,
) -> String {
    let mut used_protein = false;
    let mut used_carbs = false;

    let primary = if rem_p >= 10.0 && p >= rem_p * 0.50 {
        let pct = (js_round((p / rem_p) * 100.0) as i64).clamp(1, 105);
        used_protein = true;
        format!("Hits {}% of remaining protein", pct)
    } else if rem_c >= 15.0 && c >= rem_c * 0.55 {
        let pct = (js_round((c / rem_c) * 100.0) as i64).clamp(1, 105);
        used_carbs = true;
        format!("Covers {}% of remaining carbs", pct)
    } else if rem_f >= 8.0 && f >= rem_f * 0.55 {
        let pct = (js_round((f / rem_f) * 100.0) as i64).clamp(1, 105);
        format!("Supplies {}% of remaining healthy fats", pct)
    } else {
        let pct = (js_round((cal as f64 / rem_cal.max(1.0)) * 100.0) as i64).clamp(1, 108);
        format!("Closes {}% of remaining calories", pct)
    };

    if fib >= 2.5 {
        format!("{} & adds {}g fiber", primary, format_amount(round1(fib)))
    } else if used_protein && rem_c >= 15.0 && c >= rem_c * 0.55 {
        let cpct = (js_round((c / rem_c) * 100.0) as i64).clamp(1, 105);
        format!("{} & {}% of carbs", primary, cpct)
    } else if used_carbs && rem_p >= 10.0 && p >= rem_p * 0.45 {
        let ppct = (js_round((p / rem_p) * 100.0) as i64).clamp(1, 105);
        format!("{} & {}% of protein", primary, ppct)
    } else if used_protein && f <= 3.0 {
        format!("{} with minimal fat", primary)
    } else {
        format!("{} ({} kcal)", primary, cal)
    }
}

#[inline]
fn score_macro_totals(
    cal: i64,
    p_raw: f64,
    c_raw: f64,
    f_raw: f64,
    fib_raw: f64,
    is_extra: bool,
    rem_cal: f64,
    rem_p: f64,
    rem_c: f64,
    rem_f: f64,
    rem_fib: f64,
) -> Option<(f64, i64, f64, f64, f64, f64)> {
    let cal_f = cal as f64;
    if cal_f > rem_cal * 1.12 || cal_f < (rem_cal * 0.22).clamp(35.0, 110.0) {
        return None;
    }

    let p = round1(p_raw);
    let c = round1(c_raw);
    let f = round1(f_raw);
    let fib = round1(fib_raw);

    let dp = (p - rem_p) * 4.0;
    let dc = (c - rem_c) * 4.0;
    let df = (f - rem_f) * 9.0;

    // Penalize overshooting depleted macros (especially fat/carbs when near 0 remaining)
    let wp = if dp > 0.0 { 1.1 } else { 1.35 };
    let wc = if dc > 0.0 && rem_c < 10.0 { 1.6 } else { 1.0 };
    let wf = if df > 0.0 && rem_f < 6.0 { 1.8 } else { 1.05 };

    let weighted_l2 = (wp * dp * dp + wc * dc * dc + wf * df * df).sqrt();
    let target_norm = ((rem_p * 4.0).powi(2) + (rem_c * 4.0).powi(2) + (rem_f * 9.0).powi(2))
        .sqrt()
        .max(rem_cal)
        .max(80.0);

    let macro_closure = (1.0 - weighted_l2 / (target_norm * 1.15)).clamp(0.0, 1.0);
    let cal_closure = (1.0 - ((cal_f - rem_cal).abs() / rem_cal.max(80.0))).clamp(0.0, 1.0);
    let fib_bonus = if rem_fib > 0.0 {
        (fib / rem_fib.max(3.0)).min(1.0) * 5.0
    } else {
        (fib / 8.0).min(1.0) * 2.5
    };
    let extra_bonus = if is_extra { 1.5 } else { 0.0 };

    let raw_score = (0.72 * macro_closure + 0.28 * cal_closure) * 95.0 + fib_bonus + extra_bonus;
    let match_score = (js_round(raw_score) as i64).clamp(12, 99);
    Some((raw_score, match_score, p, c, f, fib))
}

enum DeferredCombo {
    Single { idx: usize, amt: f64 },
    Pair { idx_a: usize, amt_a: f64, idx_b: usize, amt_b: f64 },
}

struct RankedCombo {
    rank_metric: f64,
    match_score: i64,
    title: String,
    calories: i64,
    protein: f64,
    carbs: f64,
    fats: f64,
    fiber: f64,
    primary_family: String,
    combo: DeferredCombo,
}

pub fn suggest_macro_fillers(input: &Value) -> Value {
    let rem_cal = v_opt_f64(input.get("remCalories")).unwrap_or(0.0);
    if !rem_cal.is_finite() || rem_cal <= 60.0 {
        return json!({ "suggestions": [] });
    }

    let rem_p = v_opt_f64(input.get("remProtein")).unwrap_or(0.0).max(0.0);
    let rem_c = v_opt_f64(input.get("remCarbs")).unwrap_or(0.0).max(0.0);
    let rem_f = v_opt_f64(input.get("remFats")).unwrap_or(0.0).max(0.0);
    let rem_fib = v_opt_f64(input.get("remFiber")).unwrap_or(0.0).max(0.0);

    // Only materialize Value for curated filler staples (O(43) with early exit)
    // instead of converting the entire 500–700+ catalog on every solver invocation.
    let wanted: HashSet<&'static str> = CURATED_FILLER_STAPLES
        .iter()
        .map(|&(name, _, _, _)| name)
        .collect();
    let mut staple_by_name: BTreeMap<&'static str, Value> = BTreeMap::new();
    for spec in all_staple_specs() {
        if wanted.contains(spec.name) {
            staple_by_name.insert(spec.name, spec.to_enriched_value());
            if staple_by_name.len() == wanted.len() {
                break;
            }
        }
    }

    let mut candidates: Vec<FillerCandidate> = Vec::new();

    // 1. Add valid custom/frequent `extraFoods` first (up to 16)
    if let Some(arr) = input.get("extraFoods").and_then(|v| v.as_array()) {
        for ef in arr.iter().take(16) {
            if let Some((min_amt, max_amt, step_amt)) = infer_extra_food_bounds(ef) {
                if let Some(scalars) = CandidateScalars::from_food(ef) {
                    let name = v_str(ef.get("name"), "Custom Food");
                    candidates.push(FillerCandidate {
                        food: ef.clone(),
                        scalars,
                        short_title: clean_display_title(&name),
                        family: food_family_key(&name),
                        min_amt,
                        max_amt,
                        step_amt,
                        is_extra: true,
                    });
                }
            }
        }
    }

    // 2. Add curated meal-friendly staples
    let mut curated_map: BTreeMap<&'static str, usize> = BTreeMap::new();
    for &(st_name, min_amt, max_amt, step_amt) in CURATED_FILLER_STAPLES {
        if let Some(val) = staple_by_name.get(st_name) {
            if let Some(scalars) = CandidateScalars::from_food(val) {
                let idx = candidates.len();
                candidates.push(FillerCandidate {
                    food: val.clone(),
                    scalars,
                    short_title: clean_display_title(st_name),
                    family: food_family_key(st_name),
                    min_amt,
                    max_amt,
                    step_amt,
                    is_extra: false,
                });
                curated_map.insert(st_name, idx);
            }
        }
    }

    let mut scored_pool: Vec<RankedCombo> = Vec::with_capacity(candidates.len() + CURATED_PAIRINGS.len());

    // A. Pure-f64 scalar grid search for best single-food portion per candidate (zero Value clones!)
    for (idx, cand) in candidates.iter().enumerate() {
        let mut best: Option<(f64, i64, i64, f64, f64, f64, f64, f64)> = None;
        let mut amt = cand.min_amt;
        let step = cand.step_amt.max(0.5);
        while amt <= cand.max_amt + 1e-6 {
            let clean_amt = round1(amt);
            if let Some((cal, p, c, f, fib)) = cand.scalars.scaled_at(clean_amt) {
                if let Some((rank_metric, match_score, rp, rc, rf, rfib)) = score_macro_totals(
                    cal, p, c, f, fib, cand.is_extra, rem_cal, rem_p, rem_c, rem_f, rem_fib,
                ) {
                    if best.map_or(true, |b| rank_metric > b.0) {
                        best = Some((rank_metric, match_score, cal, rp, rc, rf, rfib, clean_amt));
                    }
                }
            }
            amt += step;
        }
        if let Some((rank_metric, match_score, calories, protein, carbs, fats, fiber, best_amt)) = best {
            scored_pool.push(RankedCombo {
                rank_metric,
                match_score,
                title: cand.short_title.clone(),
                calories,
                protein,
                carbs,
                fats,
                fiber,
                primary_family: cand.family.clone(),
                combo: DeferredCombo::Single { idx, amt: best_amt },
            });
        }
    }

    // B. Pure-f64 scalar grid search for curated 2-food pairings (when remCalories >= 130; zero Value clones!)
    if rem_cal >= 130.0 {
        for &(name_a, name_b) in CURATED_PAIRINGS {
            let (Some(&idx_a), Some(&idx_b)) = (curated_map.get(name_a), curated_map.get(name_b))
            else {
                continue;
            };
            let ca = &candidates[idx_a];
            let cb = &candidates[idx_b];

            // Coarse 10g/20g/5g grid (~8 steps per item) in pure f64 arithmetic
            let step_a = ca.step_amt.max((ca.max_amt - ca.min_amt) / 7.0);
            let step_b = cb.step_amt.max((cb.max_amt - cb.min_amt) / 7.0);
            let round_grid = |x: f64, base_step: f64| -> f64 {
                let gran = if base_step >= 10.0 { 10.0 } else { 5.0 };
                (js_round(x / gran) * gran).clamp(5.0, 250.0)
            };

            let mut best_pair: Option<(f64, i64, i64, f64, f64, f64, f64, f64, f64)> = None;
            let mut amt_a = ca.min_amt;
            while amt_a <= ca.max_amt + 1e-6 {
                let ga = round_grid(amt_a, ca.step_amt).clamp(ca.min_amt, ca.max_amt);
                if let Some((cal_a, p_a, c_a, f_a, fib_a)) = ca.scalars.scaled_at(ga) {
                    if (cal_a as f64) <= rem_cal * 1.05 {
                        let mut amt_b = cb.min_amt;
                        while amt_b <= cb.max_amt + 1e-6 {
                            let gb = round_grid(amt_b, cb.step_amt).clamp(cb.min_amt, cb.max_amt);
                            if let Some((cal_b, p_b, c_b, f_b, fib_b)) = cb.scalars.scaled_at(gb) {
                                if let Some((rank_metric, match_score, rp, rc, rf, rfib)) = score_macro_totals(
                                    cal_a + cal_b,
                                    p_a + p_b,
                                    c_a + c_b,
                                    f_a + f_b,
                                    fib_a + fib_b,
                                    false,
                                    rem_cal,
                                    rem_p,
                                    rem_c,
                                    rem_f,
                                    rem_fib,
                                ) {
                                    if best_pair.map_or(true, |b| rank_metric > b.0) {
                                        best_pair = Some((
                                            rank_metric,
                                            match_score,
                                            cal_a + cal_b,
                                            rp,
                                            rc,
                                            rf,
                                            rfib,
                                            ga,
                                            gb,
                                        ));
                                    }
                                }
                            }
                            amt_b += step_b;
                        }
                    }
                }
                amt_a += step_a;
            }

            if let Some((rank_metric, match_score, calories, protein, carbs, fats, fiber, ga, gb)) = best_pair {
                scored_pool.push(RankedCombo {
                    rank_metric,
                    match_score,
                    title: format!("{} + {}", ca.short_title, cb.short_title),
                    calories,
                    protein,
                    carbs,
                    fats,
                    fiber,
                    primary_family: ca.family.clone(),
                    combo: DeferredCombo::Pair {
                        idx_a,
                        amt_a: ga,
                        idx_b,
                        amt_b: gb,
                    },
                });
            }
        }
    }

    scored_pool.sort_by(|a, b| {
        b.rank_metric
            .partial_cmp(&a.rank_metric)
            .unwrap_or(std::cmp::Ordering::Equal)
    });

    // Enforce diversity and materialize `scale_food_portion` ONLY for the winning top 5 (<= 10 calls total!)
    let mut chosen: Vec<Value> = Vec::with_capacity(5);
    let mut used_primary_families: HashSet<String> = HashSet::new();
    let mut used_titles: HashSet<String> = HashSet::new();

    for pass in 0..2 {
        for sug in &scored_pool {
            if chosen.len() >= 5 {
                break;
            }
            if used_titles.contains(&sug.title) {
                continue;
            }
            if pass == 0 && used_primary_families.contains(&sug.primary_family) {
                continue;
            }
            let items = match sug.combo {
                DeferredCombo::Single { idx, amt } => match scale_food_portion(&candidates[idx].food, amt) {
                    Ok(scaled) => vec![scaled],
                    Err(_) => continue,
                },
                DeferredCombo::Pair {
                    idx_a,
                    amt_a,
                    idx_b,
                    amt_b,
                } => match (
                    scale_food_portion(&candidates[idx_a].food, amt_a),
                    scale_food_portion(&candidates[idx_b].food, amt_b),
                ) {
                    (Ok(sa), Ok(sb)) => vec![sa, sb],
                    _ => continue,
                },
            };
            let reason = format_filler_reason(
                sug.calories,
                sug.protein,
                sug.carbs,
                sug.fats,
                sug.fiber,
                rem_cal,
                rem_p,
                rem_c,
                rem_f,
            );
            used_primary_families.insert(sug.primary_family.clone());
            used_titles.insert(sug.title.clone());
            chosen.push(json!({
                "title": sug.title.clone(),
                "reason": reason,
                "matchScore": sug.match_score,
                "calories": sug.calories,
                "protein": sug.protein,
                "carbs": sug.carbs,
                "fats": sug.fats,
                "fiber": sug.fiber,
                "items": items
            }));
        }
        if chosen.len() >= 5 {
            break;
        }
    }

    json!({ "suggestions": chosen })
}

// ============================================================================
// 3A. U.S. Navy Body-Fat % & Waist-to-Height Estimator (`compute_body_composition`)
// ============================================================================

pub fn compute_body_composition(input: &Value) -> Value {
    let sex_raw = v_str(input.get("sex"), "male");
    let is_female = {
        let s = sex_raw.trim().to_ascii_lowercase();
        s == "female" || s == "f" || s == "woman"
    };
    let height_cm = v_opt_f64(input.get("heightCm")).unwrap_or(0.0);
    let waist_cm = v_opt_f64(input.get("waistCm")).unwrap_or(0.0);
    let neck_cm = v_opt_f64(input.get("neckCm")).unwrap_or(0.0);
    let hip_cm = v_opt_f64(input.get("hipCm")).unwrap_or(0.0);
    let weight_kg = v_opt_f64(input.get("weightKg"))
        .filter(|&w| w > 0.0)
        .or_else(|| {
            v_opt_f64(input.get("weightLbs"))
                .filter(|&lbs| lbs > 0.0)
                .map(|lbs| lbs / LB_PER_KG)
        });

    let (whtr, whtr_status): (Option<f64>, Option<&'static str>) =
        if height_cm > 50.0 && waist_cm > 25.0 {
            let raw = waist_cm / height_cm;
            let status = if raw < 0.43 {
                "athletic"
            } else if raw < 0.50 {
                "healthy"
            } else if raw < 0.60 {
                "elevated"
            } else {
                "high"
            };
            (Some(round2(raw)), Some(status))
        } else {
            (None, None)
        };

    let body_fat_pct: Option<f64> = if height_cm > 50.0 && neck_cm > 15.0 && waist_cm > neck_cm {
        if is_female {
            if hip_cm > 40.0 && (waist_cm + hip_cm - neck_cm) > 1.0 {
                let denom = 1.29579
                    - 0.35004 * (waist_cm + hip_cm - neck_cm).log10()
                    + 0.22100 * height_cm.log10();
                (denom > 0.1)
                    .then(|| round1((495.0 / denom - 450.0).clamp(3.0, 60.0)))
            } else {
                None
            }
        } else {
            let diff = waist_cm - neck_cm;
            if diff > 1.0 {
                let denom =
                    1.0324 - 0.19077 * diff.log10() + 0.15456 * height_cm.log10();
                (denom > 0.1)
                    .then(|| round1((495.0 / denom - 450.0).clamp(3.0, 60.0)))
            } else {
                None
            }
        }
    } else {
        None
    };

    let body_fat_category: Option<&'static str> = body_fat_pct.map(|bf| {
        if is_female {
            if bf < 14.0 {
                "essential"
            } else if bf < 21.0 {
                "athletic"
            } else if bf < 25.0 {
                "fitness"
            } else if bf < 32.0 {
                "average"
            } else {
                "elevated"
            }
        } else if bf < 6.0 {
            "essential"
        } else if bf < 14.0 {
            "athletic"
        } else if bf < 18.0 {
            "fitness"
        } else if bf < 25.0 {
            "average"
        } else {
            "elevated"
        }
    });

    let (fat_mass_kg, lean_mass_kg, ffmi): (Option<f64>, Option<f64>, Option<f64>) =
        match (body_fat_pct, weight_kg) {
            (Some(bf), Some(wkg)) if wkg > 0.0 => {
                let fat = round1(wkg * (bf / 100.0));
                let lean = round1((wkg - fat).max(0.0));
                let ffmi_val = if height_cm > 50.0 {
                    Some(round1(lean / (height_cm / 100.0).powi(2)))
                } else {
                    None
                };
                (Some(fat), Some(lean), ffmi_val)
            }
            _ => (None, None, None),
        };

    json!({
        "whtr": whtr,
        "whtrStatus": whtr_status,
        "bodyFatPct": body_fat_pct,
        "bodyFatCategory": body_fat_category,
        "fatMassKg": fat_mass_kg,
        "leanMassKg": lean_mass_kg,
        "ffmi": ffmi
    })
}

// ============================================================================
// 3B. Cycled Day Targets (`compute_cycled_targets`)
// ============================================================================

pub fn compute_cycled_targets(input: &Value) -> Value {
    let base = input
        .get("baseTargets")
        .filter(|v| v.is_object())
        .unwrap_or(input);

    let base_cal = js_round(v_opt_f64(base.get("calories")).unwrap_or(2000.0).max(0.0)) as i64;
    let base_p = js_round(v_opt_f64(base.get("protein")).unwrap_or(150.0).max(0.0)) as i64;
    let base_c = js_round(v_opt_f64(base.get("carbs")).unwrap_or(200.0).max(0.0)) as i64;
    let base_f = js_round(v_opt_f64(base.get("fats")).unwrap_or(65.0).max(0.0)) as i64;
    let base_fib = js_round(
        v_opt_f64(base.get("fiber"))
            .unwrap_or_else(|| (base_cal as f64 / 1000.0) * 14.0)
            .max(0.0),
    ) as i64;

    let day_type_raw = v_str(input.get("dayType"), "standard").to_ascii_lowercase();
    let day_type = match day_type_raw.trim() {
        "training" | "train" | "workout" => "training",
        "rest" | "recovery" | "off" => "rest",
        "refeed" | "diet_break" | "dietbreak" | "maintenance_day" => "refeed",
        _ => "standard",
    };

    let t_days = v_opt_f64(input.get("trainingDaysPerWeek"))
        .map(|x| js_round(x) as i64)
        .unwrap_or(4)
        .clamp(0, 7);
    let r_days = 7 - t_days;

    if day_type == "refeed" {
        let maint_in = v_opt_f64(input.get("maintenanceCalories"))
            .filter(|&x| x > 0.0)
            .map(|x| js_round(x) as i64);
        let fallback_refeed = js_round(base_cal as f64 * 1.20) as i64;
        let target_cal = maint_in
            .map(|m| m.max(base_cal))
            .unwrap_or(fallback_refeed)
            .max(base_cal);
        let protein = base_p.min((target_cal / 4).max(0));
        let min_safe_fat = base_f.min(35);
        let mut fats = (js_round(base_f as f64 * 0.88) as i64)
            .max(min_safe_fat)
            .min(base_f);
        if 4 * protein + 9 * fats > target_cal {
            fats = ((target_cal - 4 * protein).max(0) / 9).max(0);
        }
        let carbs = (js_round((target_cal as f64 - protein as f64 * 4.0 - fats as f64 * 9.0) / 4.0)
            as i64)
            .max(0);
        let fiber = (if base_cal > 0 {
            js_round(base_fib as f64 * (target_cal as f64 / base_cal as f64)) as i64
        } else {
            base_fib
        })
        .min(carbs)
        .max(0);
        let net_carbs = (carbs - fiber).max(0);
        let sugar_max = js_round((target_cal as f64 * 0.10) / 4.0) as i64;
        let sat_max = js_round((target_cal as f64 * 0.10) / 9.0) as i64;

        return json!({
            "dayType": "refeed",
            "trainingDaysPerWeek": t_days,
            "calories": target_cal,
            "protein": protein,
            "carbs": carbs,
            "fats": fats,
            "fiber": fiber,
            "netCarbs": net_carbs,
            "sugarMax": sugar_max,
            "saturatedFatMax": sat_max,
            "calorieDelta": target_cal - base_cal,
            "weeklyCalories": 6 * base_cal + target_cal
        });
    }

    // Compute exact weekly-neutral training & rest calories:
    // For default t_days = 4, r_days = 3: shift = 0.36 -> train_mult = 1.09 (+9%), rest_mult = 0.88 (-12%)
    // 4 * 1.09 + 3 * 0.88 = 4.36 + 2.64 = 7.00!
    let (train_cal, rest_cal) = if t_days == 0 || r_days == 0 || base_cal <= 0 {
        (base_cal, base_cal)
    } else {
        let shift = 0.36_f64
            .min(0.15 * t_days as f64)
            .min(0.15 * r_days as f64);
        let t_mult = 1.0 + shift / (t_days as f64);
        let t_c = js_round(base_cal as f64 * t_mult) as i64;
        let rem_weekly = 7 * base_cal - t_days * t_c;
        let r_c = js_round(rem_weekly as f64 / (r_days as f64)).max(0.0) as i64;
        (t_c, r_c)
    };

    if day_type == "standard" || t_days == 0 || r_days == 0 {
        let net_carbs = v_opt_f64(base.get("netCarbs"))
            .map(|x| js_round(x) as i64)
            .unwrap_or_else(|| (base_c - base_fib).max(0));
        let sugar_max = v_opt_f64(base.get("sugarMax"))
            .map(|x| js_round(x) as i64)
            .unwrap_or_else(|| js_round((base_cal as f64 * 0.10) / 4.0) as i64);
        let sat_max = v_opt_f64(base.get("saturatedFatMax"))
            .map(|x| js_round(x) as i64)
            .unwrap_or_else(|| js_round((base_cal as f64 * 0.10) / 9.0) as i64);

        return json!({
            "dayType": day_type,
            "trainingDaysPerWeek": t_days,
            "calories": base_cal,
            "protein": base_p,
            "carbs": base_c,
            "fats": base_f,
            "fiber": base_fib,
            "netCarbs": net_carbs,
            "sugarMax": sugar_max,
            "saturatedFatMax": sat_max,
            "calorieDelta": 0,
            "weeklyCalories": 7 * base_cal
        });
    }

    let target_cal = if day_type == "training" {
        train_cal
    } else {
        rest_cal
    };

    // Protein is protected on both training & rest days while strictly respecting 4*P <= target_cal.
    // Training days shift slightly lower fat (-6%) to prioritize glycogen carbs, while rest days
    // receive the weekly fat offset so 7-day average fat stays conserved!
    let protein = base_p.min((target_cal / 4).max(0));
    let min_safe_fat = base_f.min(20);
    let train_f = (js_round(base_f as f64 * 0.94) as i64).max(min_safe_fat);
    let mut fats = if day_type == "training" {
        train_f
    } else {
        let rem_fat = 7 * base_f - t_days * train_f;
        (js_round(rem_fat as f64 / (r_days as f64)) as i64).max(min_safe_fat)
    };
    if 4 * protein + 9 * fats > target_cal {
        fats = ((target_cal - 4 * protein).max(0) / 9).max(0);
    }
    let carbs = (js_round((target_cal as f64 - protein as f64 * 4.0 - fats as f64 * 9.0) / 4.0)
        as i64)
        .max(0);

    let fiber = (if base_cal > 0 {
        js_round(base_fib as f64 * (target_cal as f64 / base_cal as f64)) as i64
    } else {
        base_fib
    })
    .min(carbs)
    .max(0);
    let net_carbs = (carbs - fiber).max(0);
    let sugar_max = js_round((target_cal as f64 * 0.10) / 4.0) as i64;
    let sat_max = js_round((target_cal as f64 * 0.10) / 9.0) as i64;

    json!({
        "dayType": day_type,
        "trainingDaysPerWeek": t_days,
        "calories": target_cal,
        "protein": protein,
        "carbs": carbs,
        "fats": fats,
        "fiber": fiber,
        "netCarbs": net_carbs,
        "sugarMax": sugar_max,
        "saturatedFatMax": sat_max,
        "calorieDelta": target_cal - base_cal,
        "weeklyCalories": t_days * train_cal + r_days * rest_cal
    })
}

// ============================================================================
// 3C. Interactive Goal Pace & Target-Date Simulator (`compute_goal_simulation`)
// ============================================================================

pub fn compute_goal_simulation(input: &Value) -> Value {
    let cur_kg = v_opt_f64(input.get("currentWeightKg"))
        .filter(|&x| x > 20.0 && x < 400.0)
        .unwrap_or(75.0);
    let goal_kg = v_opt_f64(input.get("goalWeightKg"))
        .filter(|&x| x > 20.0 && x < 400.0)
        .unwrap_or(cur_kg);
    let tdee = v_opt_f64(input.get("tdee"))
        .filter(|&x| x >= 900.0 && x <= 10000.0)
        .unwrap_or(2200.0);
    let height_cm = v_opt_f64(input.get("heightCm"))
        .filter(|&x| x > 100.0 && x < 250.0)
        .unwrap_or(175.0);
    let sex = v_str(input.get("sex"), "male").to_ascii_lowercase();
    let diet_style = v_str(input.get("dietStyle"), "balanced");
    let today_str = v_str(input.get("today"), "2026-01-01");
    let today_days = parse_ymd_strict(&today_str).unwrap_or(20454);
    let refeed_days = v_opt_f64(input.get("refeedDaysPerWeek"))
        .map(|x| js_round(x) as i64)
        .unwrap_or(0)
        .clamp(0, 2);

    let floor_kcal: f64 = if sex == "female" { 1200.0 } else { 1500.0 };
    let diff_kg = goal_kg - cur_kg; // negative = cutting, positive = bulking
    let is_cutting = diff_kg < -0.05;
    let is_bulking = diff_kg > 0.05;

    // Determine weekly rate (kg/week, signed) from targetDate OR weeklyRatePct
    let target_date_str = input
        .get("targetDate")
        .and_then(|v| v.as_str())
        .map(|s| s.trim())
        .filter(|s| !s.is_empty());

    let aligned_fallback_weekly_kg = || -> f64 {
        let default_pct = if is_cutting { -0.5 } else { 0.25 };
        let pct_in = v_opt_f64(input.get("weeklyRatePct")).unwrap_or(default_pct);
        let pct_aligned = if is_cutting {
            -pct_in.abs().clamp(0.1, 1.25)
        } else {
            pct_in.abs().clamp(0.1, 0.75)
        };
        cur_kg * (pct_aligned / 100.0)
    };

    let mut raw_weekly_kg: f64 = if !is_cutting && !is_bulking {
        0.0
    } else if let Some(td_str) = target_date_str {
        if let Some(td_days) = parse_ymd_strict(td_str) {
            let span_days = (td_days - today_days).max(7) as f64;
            diff_kg / (span_days / 7.0)
        } else {
            aligned_fallback_weekly_kg()
        }
    } else {
        aligned_fallback_weekly_kg()
    };

    // Convert weekly weight change into average daily calorie delta (7700 kcal/kg)
    let raw_daily_delta = (raw_weekly_kg * 7700.0) / 7.0;
    let mut warning: Option<String> = None;

    // Account for maintenance refeed days during a cut by concentrating weekly deficit into diet days
    let active_refeed_days = if is_cutting { refeed_days } else { 0 };
    let diet_days = (7 - active_refeed_days).max(1) as f64;

    let mut diet_day_cal_f = if active_refeed_days > 0 {
        tdee + (raw_daily_delta * 7.0) / diet_days
    } else {
        tdee + raw_daily_delta
    };

    // Guard cutting users whose TDEE is already <= clinical floor so cutting never flips positive into a surplus!
    if is_cutting && tdee <= floor_kcal {
        diet_day_cal_f = tdee;
        warning = Some(format!(
            "Estimated TDEE ({} kcal/day) is at or below the safe minimum ({} kcal/day) — maintain intake and build activity instead of cutting deeper.",
            js_round(tdee) as i64,
            floor_kcal as i64
        ));
    } else if diet_day_cal_f < floor_kcal {
        diet_day_cal_f = floor_kcal;
        warning = Some(format!(
            "Clamped at safe minimum ({} kcal/day) — consider a longer timeline or fewer refeed days.",
            floor_kcal as i64
        ));
    }
    let max_safe_cal = tdee + 900.0;
    if diet_day_cal_f > max_safe_cal {
        diet_day_cal_f = max_safe_cal;
        warning = Some(
            "Surplus capped at +900 kcal/day to minimize excess fat gain.".to_string(),
        );
    }

    let diet_day_cal = js_round(diet_day_cal_f) as i64;
    let refeed_cal = js_round(tdee) as i64;
    let avg_daily_cal_f = if active_refeed_days > 0 {
        (diet_day_cal as f64 * diet_days + refeed_cal as f64 * active_refeed_days as f64) / 7.0
    } else {
        diet_day_cal as f64
    };
    let avg_daily_cal = js_round(avg_daily_cal_f) as i64;
    let effective_daily_delta = avg_daily_cal_f - tdee;

    // Recompute effective rate after any floor/cap clamping
    raw_weekly_kg = (effective_daily_delta * 7.0) / 7700.0;
    let effective_rate_pct = if cur_kg > 0.0 {
        (raw_weekly_kg / cur_kg) * 100.0
    } else {
        0.0
    };

    // Determine pace zone & muscle-retention advisory
    let pace_zone = if !is_cutting && !is_bulking {
        "maintenance"
    } else if is_cutting {
        let abs_pct = effective_rate_pct.abs();
        if abs_pct <= 0.65 {
            "sustainable"
        } else if abs_pct <= 1.0 {
            "moderate"
        } else {
            if warning.is_none() {
                warning = Some(
                    "Aggressive deficit (>1.0% BW/week) increases lean-mass loss risk — keep protein high."
                        .to_string(),
                );
            }
            "aggressive"
        }
    } else {
        let abs_pct = effective_rate_pct.abs();
        if abs_pct <= 0.35 {
            "sustainable"
        } else if abs_pct <= 0.55 {
            "moderate"
        } else {
            if warning.is_none() {
                warning = Some(
                    "Fast surplus (>0.55% BW/week) may add extra body fat alongside muscle."
                        .to_string(),
                );
            }
            "aggressive"
        }
    };

    // Total weeks & ETA date
    let (total_weeks, eta_days) = if !is_cutting && !is_bulking {
        (0.0, today_days)
    } else if raw_weekly_kg.abs() < 0.02 || raw_weekly_kg.signum() != diff_kg.signum() {
        (0.0, today_days)
    } else {
        let wks = (diff_kg / raw_weekly_kg).abs().min(104.0);
        let d = today_days + js_round(wks * 7.0) as i64;
        (round1(wks), d)
    };

    // Weekly projected curve points (capped to 52 weeks for clean chart plotting)
    let mut curve: Vec<Value> = Vec::new();
    curve.push(json!({
        "date": ymd_from_days(today_days),
        "weightKg": round2(cur_kg)
    }));
    if total_weeks > 0.0 {
        let plot_weeks = total_weeks.min(52.0);
        let steps = (plot_weeks.ceil() as i64).clamp(1, 52);
        for w in 1..=steps {
            let day_offset = if w == steps && total_weeks <= 52.0 {
                (eta_days - today_days).max(1)
            } else {
                w * 7
            };
            let frac_wks = day_offset as f64 / 7.0;
            let proj_kg = if w == steps && total_weeks <= 52.0 {
                goal_kg
            } else {
                cur_kg + raw_weekly_kg * frac_wks
            };
            curve.push(json!({
                "date": ymd_from_days(today_days + day_offset),
                "weightKg": round2(proj_kg)
            }));
        }
    }

    let macros = compute_macros_for_calories(diet_day_cal, cur_kg * LB_PER_KG, height_cm, &diet_style);

    json!({
        "dailyCalories": avg_daily_cal,
        "dietDayCalories": diet_day_cal,
        "refeedCalories": refeed_cal,
        "refeedDaysPerWeek": active_refeed_days,
        "dailyDelta": js_round(effective_daily_delta) as i64,
        "protein": macros.protein,
        "carbs": macros.carbs,
        "fats": macros.fats,
        "fiber": macros.fiber,
        "sugarMax": macros.sugar_max,
        "saturatedFatMax": macros.saturated_fat_max,
        "weeklyRateKg": round2(raw_weekly_kg),
        "weeklyRatePct": round2(effective_rate_pct),
        "totalWeeks": total_weeks,
        "etaDate": ymd_from_days(eta_days),
        "paceZone": pace_zone,
        "warning": warning.map(Value::String).unwrap_or(Value::Null),
        "projectedCurve": Value::Array(curve)
    })
}

// ============================================================================
// 4. Micronutrient Gap Food Advisor (`micronutrient_gap_advice`)
// ============================================================================

fn is_whole_advisor_staple(spec: &StapleFoodSpec) -> bool {
    // Explicit whole-food exception: 70% dark chocolate is rich in iron & magnesium
    // despite type "Snack" and added_sugar = 23g/100g. Must precede Snack & added_sugar checks!
    if spec.name == "Dark Chocolate (70% Cacao)" {
        return true;
    }
    if matches!(
        spec.food_type,
        "Condiment" | "Fats/Oils" | "Mixed Dish" | "Supplement" | "Snack" | "Sweet" | "Beverage"
    ) {
        return false;
    }
    if spec.added_sugar > 10.0 {
        return false;
    }
    // Exclude raw aromatic garnishes, duplicate raw meats, and low-quality processed staples
    let n = spec.name;
    if matches!(
        n,
        "Garlic (Raw)"
            | "Onion, Yellow (Raw)"
            | "Lemon Juice (Fresh)"
            | "Jalapeño Pepper (Raw)"
            | "Chicken Breast (Boneless, Raw)"
            | "Chicken Thigh (Skinless, Raw)"
            | "Ribeye Steak (Raw, USDA Choice)"
            | "Lean Ground Beef (90/10, Raw)"
            | "Ground Turkey (Lean 93/7, Raw)"
            | "Lamb Mince (Raw, UK)"
            | "Kangaroo Steak (Raw)"
            | "Atlantic Salmon (Raw)"
            | "Whole Large Egg (Raw)"
            | "Soya Chunks / Textured Soy Protein (Dry)"
            | "Brown Rice (Dry)"
            | "White Bread (Generic sliced)"
            | "Bacon (Pork, Cooked)"
            | "Canadian Back Bacon / Peameal (Cooked)"
            | "Fish and Chips (Battered Cod, per 100g)"
    ) {
        return false;
    }
    true
}

fn natural_advisor_portion(spec: &StapleFoodSpec) -> f64 {
    let base_qty = if spec.serving_quantity > 0.0 {
        spec.serving_quantity
    } else {
        100.0
    };
    // Leafy greens like raw spinach have 30g for 1 loose cup; 60g (2 cups salad) is a realistic meal side
    if spec.name == "Spinach (Raw)" {
        60.0
    } else if spec.food_type == "Nuts/Seeds" {
        base_qty.clamp(15.0, 32.0)
    } else {
        base_qty.clamp(28.0, 240.0)
    }
}

fn round_micro_amount(val: f64) -> f64 {
    if val.abs() < 10.0 {
        round2(val)
    } else {
        round1(val)
    }
}

pub fn micronutrient_gap_advice(input: &Value) -> Value {
    let empty_obj = json!({});
    let intakes = input.get("avgIntakes").unwrap_or(&empty_obj);
    let targets = input.get("targets").unwrap_or(&empty_obj);
    let rda_all = rda_profiles_value();
    let default_targets = rda_all.get("male_19_50").unwrap_or(&empty_obj);

    let mut sum_capped_pct = 0.0;
    let mut essential_count = 0usize;

    struct GapEntry {
        id: &'static str,
        name: &'static str,
        unit: &'static str,
        avg: f64,
        target: f64,
        raw_pct: f64,
        pct_int: i64,
    }

    let mut under_consumed: Vec<GapEntry> = Vec::new();

    for def in MICRONUTRIENT_DEFS.iter() {
        if def.is_limit {
            // Exclude limit nutrients (`sodium`) -> leaves exact 25 essential non-limit micronutrients
            continue;
        }
        let target = v_opt_f64(targets.get(def.id))
            .or_else(|| v_opt_f64(targets.get(def.target_key)))
            .filter(|&t| t > 0.0)
            .or_else(|| v_opt_f64(default_targets.get(def.id)).filter(|&t| t > 0.0))
            .unwrap_or(0.0);
        if target <= 0.0 {
            continue;
        }

        let avg = v_opt_f64(intakes.get(def.id))
            .or_else(|| v_opt_f64(intakes.get(def.target_key)))
            .unwrap_or(0.0)
            .max(0.0);

        let raw_pct = (avg / target) * 100.0;
        let capped_pct = raw_pct.clamp(0.0, 100.0);
        sum_capped_pct += capped_pct;
        essential_count += 1;

        if raw_pct < 80.0 {
            under_consumed.push(GapEntry {
                id: def.id,
                name: def.name,
                unit: def.unit,
                avg,
                target,
                raw_pct,
                pct_int: js_round(raw_pct) as i64,
            });
        }
    }

    let completeness_score = if essential_count > 0 {
        (js_round(sum_capped_pct / (essential_count as f64)) as i64).clamp(0, 100)
    } else {
        0
    };

    under_consumed.sort_by(|a, b| {
        a.raw_pct
            .partial_cmp(&b.raw_pct)
            .unwrap_or(std::cmp::Ordering::Equal)
    });

    let mut gaps_out = Vec::new();
    for gap in under_consumed {
        if gaps_out.len() >= 4 {
            break;
        }

        // Rank whole foods across all staples by nutrient amount per natural serving (with per-100g density tie-weight)
        let mut ranked_foods: Vec<(f64, f64, f64, &StapleFoodSpec)> = Vec::new();
        for spec in all_staple_specs() {
            if !is_whole_advisor_staple(spec) {
                continue;
            }
            let per_100 = spec.micro_value(gap.id);
            if per_100 <= 0.0 {
                continue;
            }
            let portion = natural_advisor_portion(spec);
            let portion_amt = per_100 * (portion / 100.0);
            let score = portion_amt * 0.80 + per_100 * 0.20;
            ranked_foods.push((score, portion_amt, portion, spec));
        }

        ranked_foods.sort_by(|a, b| {
            b.0.partial_cmp(&a.0).unwrap_or(std::cmp::Ordering::Equal)
        });

        let mut top_foods = Vec::with_capacity(3);
        let mut used_fams = HashSet::new();
        for (_, portion_amt, portion, spec) in ranked_foods {
            if top_foods.len() >= 3 {
                break;
            }
            let fam = food_family_key(spec.name);
            if !used_fams.insert(fam) {
                continue;
            }
            let enriched = spec.to_enriched_value();
            if let Ok(scaled) = scale_food_portion(&enriched, portion) {
                let portion_label = format!("{} {}", format_amount(portion), spec.serving_unit);
                top_foods.push(json!({
                    "name": spec.name,
                    "amount": round_micro_amount(portion_amt),
                    "portionLabel": portion_label,
                    "food": scaled
                }));
            }
        }

        if !top_foods.is_empty() {
            gaps_out.push(json!({
                "id": gap.id,
                "name": gap.name,
                "unit": gap.unit,
                "avg": round_micro_amount(gap.avg),
                "target": round_micro_amount(gap.target),
                "pct": gap.pct_int,
                "topFoods": top_foods
            }));
        }
    }

    json!({
        "completenessScore": completeness_score,
        "gaps": gaps_out
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn calibrates_when_insufficient_logs_and_skips_partial_days() {
        let res = compute_adaptive_expenditure(&json!({
            "baselineTdee": 2200,
            "weightLbs": 176,
            "heightCm": 180,
            "goal": "recomp",
            "dietStyle": "balanced",
            "todayKey": "2026-10-10",
            "intakeDays": [
                { "date": "2026-10-08", "calories": 2100, "logged": true },
                { "date": "2026-10-09", "calories": 280, "logged": true },
                { "date": "2026-10-10", "calories": 900, "logged": true }
            ],
            "weightsKg": [
                { "date": "2026-10-08", "value": 80.0 }
            ]
        }));
        assert_eq!(res.get("confidence").and_then(|v| v.as_str()), Some("calibrating"));
        assert!(res.get("confidenceScore").and_then(|v| v.as_i64()).unwrap() < 35);
        assert_eq!(res.get("estimatedTdee").and_then(|v| v.as_i64()), Some(2200));
        assert_eq!(res.get("partialDaysSkipped").and_then(|v| v.as_i64()), Some(1));
        assert_eq!(res.get("loggedDays").and_then(|v| v.as_i64()), Some(1));
        assert_eq!(res.get("checkInReady").and_then(|v| v.as_bool()), Some(false));
    }

    #[test]
    fn converges_toward_true_expenditure_over_multi_week_window() {
        // User eats 2000 kcal/day for 28 days while losing ~0.5 kg/week (-0.0714 kg/day),
        // meaning true TDEE is ~2000 - (-0.0714 * 7700) ≈ 2550 kcal/day (vs baseline 2200).
        let mut intakes = Vec::new();
        let mut weights = Vec::new();
        for i in 1..=28 {
            let d = format!("2026-10-{:02}", i);
            intakes.push(json!({ "date": d, "calories": 2000, "logged": true }));
            let w = 80.0 - (i as f64 - 1.0) * 0.0714;
            weights.push(json!({ "date": format!("2026-10-{:02}", i), "value": w }));
        }
        let res = compute_adaptive_expenditure(&json!({
            "baselineTdee": 2200,
            "weightLbs": 175,
            "heightCm": 178,
            "goal": "moderate_loss",
            "dietStyle": "high_protein",
            "todayKey": "2026-10-29",
            "lastCheckInDate": "2026-10-15",
            "intakeDays": intakes,
            "weightsKg": weights
        }));

        let est = res.get("estimatedTdee").and_then(|v| v.as_i64()).unwrap();
        assert!(est > 2380 && est < 2560, "expected est TDEE ~2400..2550, got {}", est);
        assert_eq!(res.get("confidence").and_then(|v| v.as_str()), Some("high"));
        assert!(res.get("confidenceScore").and_then(|v| v.as_i64()).unwrap() >= 80);
        assert_eq!(res.get("checkInReady").and_then(|v| v.as_bool()), Some(true));
        assert!(res.get("weeklyRateKg").and_then(|v| v.as_f64()).unwrap() < -0.35);
        assert_eq!(
            res.get("series").and_then(|v| v.as_array()).map(|a| a.len()),
            Some(28)
        );
        let rec_cal = res.pointer("/recommended/calories").and_then(|v| v.as_i64()).unwrap();
        assert_eq!(rec_cal, ((est as f64 * 0.80) + 0.5).floor() as i64);
    }

    #[test]
    fn clamps_extreme_outliers_to_physiological_bounds() {
        let mut intakes = Vec::new();
        for i in 1..=10 {
            intakes.push(json!({
                "date": format!("2026-10-{:02}", i),
                "calories": 4500,
                "logged": true
            }));
        }
        let weights = vec![
            json!({ "date": "2026-10-01", "value": 82.0 }),
            json!({ "date": "2026-10-05", "value": 80.0 }),
            json!({ "date": "2026-10-10", "value": 78.0 }),
        ];
        let res = compute_adaptive_expenditure(&json!({
            "baselineTdee": 2000,
            "weightLbs": 176,
            "goal": "maintenance",
            "todayKey": "2026-10-11",
            "intakeDays": intakes,
            "weightsKg": weights
        }));
        let est = res.get("estimatedTdee").and_then(|v| v.as_i64()).unwrap();
        assert!(est <= (2000.0 * 1.75) as i64);
        assert!(est >= (2000.0 * 0.55) as i64);
    }

    #[test]
    fn macro_fillers_respect_culinary_bounds_calorie_cap_and_diversity() {
        let tiny = suggest_macro_fillers(&json!({
            "remCalories": 50,
            "remProtein": 8,
            "remCarbs": 4,
            "remFats": 1
        }));
        assert_eq!(
            tiny.get("suggestions").and_then(|v| v.as_array()).unwrap().len(),
            0
        );

        let res = suggest_macro_fillers(&json!({
            "remCalories": 320,
            "remProtein": 32,
            "remCarbs": 35,
            "remFats": 4,
            "remFiber": 4,
            "extraFoods": [
                { "name": "Soy Sauce (Tamari)", "type": "Condiment", "calories": 60, "protein": 10.5, "carbs": 5.6, "fats": 0.1, "servingSize": 100, "servingUnit": "ml" },
                { "name": "Olive Oil", "type": "Fats/Oils", "calories": 884, "protein": 0, "carbs": 0, "fats": 100, "servingSize": 100, "servingUnit": "ml" }
            ]
        }));
        let sugs = res.get("suggestions").and_then(|v| v.as_array()).unwrap();
        assert_eq!(sugs.len(), 5);

        let mut titles = HashSet::new();
        for s in sugs {
            let title = s.get("title").and_then(|v| v.as_str()).unwrap();
            assert!(!title.to_lowercase().contains("soy sauce"));
            assert!(!title.to_lowercase().contains("olive oil"));
            assert!(titles.insert(title.to_string()), "duplicate title: {}", title);

            let cal = s.get("calories").and_then(|v| v.as_i64()).unwrap();
            assert!(cal as f64 <= 320.0 * 1.12 + 1.0, "exceeded calorie cap: {}", cal);
            let score = s.get("matchScore").and_then(|v| v.as_i64()).unwrap();
            assert!((50..=100).contains(&score));

            for item in s.get("items").and_then(|v| v.as_array()).unwrap() {
                let sz = item.get("servingSize").and_then(|v| v.as_f64()).unwrap();
                let nm = item.get("name").and_then(|v| v.as_str()).unwrap().to_lowercase();
                if nm.contains("peanut butter") {
                    assert!((15.0..=30.0).contains(&sz));
                } else if nm.contains("whey") {
                    assert!((25.0..=50.0).contains(&sz));
                } else if nm.contains("almond") {
                    assert!((20.0..=40.0).contains(&sz));
                } else {
                    assert!(sz <= 250.0);
                }
            }
        }
    }

    #[test]
    fn computes_us_navy_body_composition_and_whtr_statuses() {
        let male = compute_body_composition(&json!({
            "sex": "male",
            "heightCm": 180.0,
            "waistCm": 85.0,
            "neckCm": 38.0,
            "weightKg": 80.0
        }));
        assert_eq!(male.get("whtr").and_then(|v| v.as_f64()), Some(0.47));
        assert_eq!(male.get("whtrStatus").and_then(|v| v.as_str()), Some("healthy"));
        let m_bf = male.get("bodyFatPct").and_then(|v| v.as_f64()).unwrap();
        assert!((15.8..=16.4).contains(&m_bf), "got male bf {}", m_bf);
        assert_eq!(male.get("fatMassKg").and_then(|v| v.as_f64()), Some(12.9));
        assert_eq!(male.get("leanMassKg").and_then(|v| v.as_f64()), Some(67.1));

        let female = compute_body_composition(&json!({
            "sex": "female",
            "heightCm": 165.0,
            "waistCm": 74.0,
            "neckCm": 33.0,
            "hipCm": 96.0,
            "weightKg": 62.0
        }));
        assert_eq!(female.get("whtr").and_then(|v| v.as_f64()), Some(0.45));
        assert_eq!(female.get("whtrStatus").and_then(|v| v.as_str()), Some("healthy"));
        let f_bf = female.get("bodyFatPct").and_then(|v| v.as_f64()).unwrap();
        assert!((26.5..=27.3).contains(&f_bf), "got female bf {}", f_bf);

        let whtr_only = compute_body_composition(&json!({
            "sex": "male",
            "heightCm": 180.0,
            "waistCm": 74.0
        }));
        assert_eq!(whtr_only.get("whtrStatus").and_then(|v| v.as_str()), Some("athletic"));
        assert!(whtr_only.get("bodyFatPct").unwrap().is_null());
    }

    #[test]
    fn cycled_targets_preserve_weekly_calorie_neutrality_and_protein() {
        let base = json!({
            "calories": 2200,
            "protein": 175,
            "carbs": 225,
            "fats": 67,
            "fiber": 31
        });
        let std_day = compute_cycled_targets(&json!({
            "baseTargets": base.clone(),
            "dayType": "standard"
        }));
        assert_eq!(std_day.get("calories").and_then(|v| v.as_i64()), Some(2200));
        assert_eq!(std_day.get("protein").and_then(|v| v.as_i64()), Some(175));

        let train_day = compute_cycled_targets(&json!({
            "baseTargets": base.clone(),
            "dayType": "training",
            "trainingDaysPerWeek": 4
        }));
        let rest_day = compute_cycled_targets(&json!({
            "baseTargets": base.clone(),
            "dayType": "rest",
            "trainingDaysPerWeek": 4
        }));

        let t_cal = train_day.get("calories").and_then(|v| v.as_i64()).unwrap();
        let r_cal = rest_day.get("calories").and_then(|v| v.as_i64()).unwrap();
        assert_eq!(t_cal, 2398); // +9%
        assert_eq!(r_cal, 1936); // -12%
        assert_eq!(4 * t_cal + 3 * r_cal, 7 * 2200);
        assert_eq!(train_day.get("protein").and_then(|v| v.as_i64()), Some(175));
        assert_eq!(rest_day.get("protein").and_then(|v| v.as_i64()), Some(175));
        assert!(train_day.get("carbs").and_then(|v| v.as_i64()).unwrap() >= 270);
    }

    #[test]
    fn micronutrient_gap_advisor_excludes_sodium_and_condiments() {
        let rda = rda_profiles_value();
        let targets = rda.get("male_19_50").unwrap().clone();
        let mut intakes = targets.clone();
        if let Some(m) = intakes.as_object_mut() {
            m.insert("magnesium".to_string(), json!(160.0)); // 40%
            m.insert("vitd".to_string(), json!(4.5));        // 30%
            m.insert("vitc".to_string(), json!(45.0));       // 50%
            m.insert("folate".to_string(), json!(240.0));    // 60%
            m.insert("sodium".to_string(), json!(400.0));    // low sodium should NOT be flagged as a deficiency!
        }

        let advice = micronutrient_gap_advice(&json!({
            "avgIntakes": intakes,
            "targets": targets,
            "daysCount": 7
        }));

        let score = advice.get("completenessScore").and_then(|v| v.as_i64()).unwrap();
        assert!((88..=96).contains(&score), "expected completeness ~91, got {}", score);

        let gaps = advice.get("gaps").and_then(|v| v.as_array()).unwrap();
        assert_eq!(gaps.len(), 4);
        assert_eq!(gaps[0].get("id").and_then(|v| v.as_str()), Some("vitd"));
        assert_eq!(gaps[1].get("id").and_then(|v| v.as_str()), Some("magnesium"));

        for g in gaps {
            assert_ne!(g.get("id").and_then(|v| v.as_str()), Some("sodium"));
            let foods = g.get("topFoods").and_then(|v| v.as_array()).unwrap();
            assert_eq!(foods.len(), 3);
            for tf in foods {
                let fnm = tf.get("name").and_then(|v| v.as_str()).unwrap().to_lowercase();
                assert!(!fnm.contains("soy sauce"));
                assert!(!fnm.contains("vegemite"));
                assert!(tf.get("amount").and_then(|v| v.as_f64()).unwrap() > 0.0);
            }
        }
    }

    #[test]
    fn cycled_targets_support_high_carb_maintenance_refeed_day() {
        let base = json!({
            "calories": 2000,
            "protein": 175,
            "carbs": 185,
            "fats": 62,
            "fiber": 28
        });
        let refeed = compute_cycled_targets(&json!({
            "baseTargets": base,
            "dayType": "refeed",
            "maintenanceCalories": 2550
        }));
        assert_eq!(refeed.get("dayType").and_then(|v| v.as_str()), Some("refeed"));
        assert_eq!(refeed.get("calories").and_then(|v| v.as_i64()), Some(2550));
        assert_eq!(refeed.get("protein").and_then(|v| v.as_i64()), Some(175));
        assert!(refeed.get("carbs").and_then(|v| v.as_i64()).unwrap() >= 330);
        assert!(refeed.get("fats").and_then(|v| v.as_i64()).unwrap() <= 62);
        assert_eq!(refeed.get("calorieDelta").and_then(|v| v.as_i64()), Some(550));
    }

    #[test]
    fn goal_simulation_computes_pace_refeed_spreading_floor_and_curve() {
        let sim = compute_goal_simulation(&json!({
            "currentWeightKg": 82.0,
            "goalWeightKg": 76.0,
            "tdee": 2700.0,
            "heightCm": 178.0,
            "sex": "male",
            "dietStyle": "high_protein",
            "today": "2026-12-04",
            "weeklyRatePct": -0.6,
            "refeedDaysPerWeek": 1
        }));
        let diet_cal = sim.get("dietDayCalories").and_then(|v| v.as_i64()).unwrap();
        let refeed_cal = sim.get("refeedCalories").and_then(|v| v.as_i64()).unwrap();
        let avg_cal = sim.get("dailyCalories").and_then(|v| v.as_i64()).unwrap();
        assert_eq!(refeed_cal, 2700);
        assert!(diet_cal < avg_cal && avg_cal < refeed_cal);
        assert_eq!(sim.get("paceZone").and_then(|v| v.as_str()), Some("sustainable"));
        assert!(sim.get("warning").unwrap().is_null());
        let curve = sim.get("projectedCurve").and_then(|v| v.as_array()).unwrap();
        assert!(curve.len() >= 10);
        assert_eq!(curve.last().unwrap().get("weightKg").and_then(|v| v.as_f64()), Some(76.0));

        // Verify safe calorie floor clamping on extreme target date
        let clamped = compute_goal_simulation(&json!({
            "currentWeightKg": 65.0,
            "goalWeightKg": 55.0,
            "tdee": 1850.0,
            "sex": "female",
            "today": "2026-12-04",
            "targetDate": "2026-12-25"
        }));
        assert_eq!(clamped.get("dietDayCalories").and_then(|v| v.as_i64()), Some(1200));
        assert!(clamped.get("warning").and_then(|v| v.as_str()).is_some());
    }

    #[test]
    fn advisor_safety_gate_excludes_sweets_beverages_and_high_added_sugar_while_keeping_dark_chocolate() {
        const IRON_TEST_MICROS: &[(u8, f32)] = &[(crate::staples::micro_key_id("iron"), 5.0)];
        let make_spec = |name: &'static str, food_type: &'static str, added_sugar: f64| StapleFoodSpec {
            name,
            calories: 200,
            protein: 5.0,
            carbs: 30.0,
            fats: 5.0,
            fiber: 2.0,
            sugar: added_sugar,
            added_sugar,
            saturated_fat: 1.0,
            serving_size: 100.0,
            serving_unit: "g",
            serving_quantity: 50.0,
            serving_label: "1 serving",
            food_type,
            store: "Generic Staple",
            cuisine: "",
            region: "Global Staple",
            aliases: "",
            micros: IRON_TEST_MICROS,
        };

        assert!(is_whole_advisor_staple(&make_spec("Dark Chocolate (70% Cacao)", "Snack", 23.0)));
        assert!(is_whole_advisor_staple(&make_spec("Spinach (Raw)", "Vegetable", 0.0)));
        assert!(is_whole_advisor_staple(&make_spec("Paneer (Indian Cheese)", "Dairy/Eggs", 0.0)));

        for (nm, ft, asug) in [
            ("Gulab Jamun", "Sweet", 35.0),
            ("Rice Cakes (Plain, Brown Rice)", "Snack", 0.0),
            ("Mango Lassi", "Beverage", 14.0),
            ("Soy Sauce", "Condiment", 0.0),
            ("Ghee", "Fats/Oils", 0.0),
            ("Poutine", "Mixed Dish", 0.0),
            ("Multivitamin", "Supplement", 0.0),
            ("Sweetened Cereal", "Grain", 15.0),
        ] {
            assert!(!is_whole_advisor_staple(&make_spec(nm, ft, asug)), "expected {} ({}) to be excluded", nm, ft);
        }

        // Verify micronutrient_gap_advice never recommends excluded types/sugars across all 25 essential nutrients
        let rda = rda_profiles_value();
        let targets = rda.get("male_19_50").unwrap().clone();
        for def in MICRONUTRIENT_DEFS.iter().filter(|d| !d.is_limit) {
            let mut intakes = targets.clone();
            if let Some(m) = intakes.as_object_mut() {
                m.insert(def.id.to_string(), json!(0.0));
            }
            let advice = micronutrient_gap_advice(&json!({
                "avgIntakes": intakes,
                "targets": targets.clone()
            }));
            let gaps = advice.get("gaps").and_then(|v| v.as_array()).unwrap();
            for g in gaps {
                for tf in g.get("topFoods").and_then(|v| v.as_array()).unwrap() {
                    let food = tf.get("food").unwrap();
                    let fname = food.get("name").and_then(|v| v.as_str()).unwrap_or("");
                    let ftype = food.get("type").and_then(|v| v.as_str()).unwrap_or("");
                    let asug = food.get("addedSugar").and_then(|v| v.as_f64()).unwrap_or(0.0);
                    if fname != "Dark Chocolate (70% Cacao)" {
                        assert!(
                            !matches!(ftype, "Condiment" | "Fats/Oils" | "Mixed Dish" | "Supplement" | "Snack" | "Sweet" | "Beverage"),
                            "nutrient {} recommended excluded type {} ({})",
                            def.id,
                            ftype,
                            fname
                        );
                        assert!(asug <= 10.0, "nutrient {} recommended high addedSugar {} ({})", def.id, asug, fname);
                    }
                }
            }
        }
    }

    #[test]
    fn macro_fillers_exclude_snacks_high_added_sugar_ghee_and_miso_from_extra_foods() {
        let res = suggest_macro_fillers(&json!({
            "remCalories": 560,
            "remProtein": 12,
            "remCarbs": 42,
            "remFats": 38,
            "extraFoods": [
                { "name": "Bikaneri Bhujia Sev", "type": "Snack", "calories": 560, "protein": 12.0, "carbs": 42.0, "fats": 38.0, "servingSize": 100, "servingUnit": "g" },
                { "name": "Gulab Jamun Special", "type": "Custom Import", "calories": 380, "protein": 5.0, "carbs": 55.0, "fats": 15.0, "addedSugar": 28.0, "servingSize": 100, "servingUnit": "g" },
                { "name": "Homemade Ghee", "type": "Custom Import", "calories": 900, "protein": 0.0, "carbs": 0.0, "fats": 100.0, "servingSize": 100, "servingUnit": "g" },
                { "name": "Miso Paste", "type": "Legume", "calories": 199, "protein": 12.0, "carbs": 26.0, "fats": 6.0, "servingSize": 100, "servingUnit": "g", "micros": { "sodium": 3728 } }
            ]
        }));
        let sugs = res.get("suggestions").and_then(|v| v.as_array()).unwrap();
        assert!(!sugs.is_empty());
        for s in sugs {
            let title = s.get("title").and_then(|v| v.as_str()).unwrap().to_lowercase();
            assert!(!title.contains("bhujia"), "leaked Snack extraFood: {}", title);
            assert!(!title.contains("gulab jamun"), "leaked high-addedSugar extraFood: {}", title);
            assert!(!title.contains("ghee"), "leaked ghee extraFood: {}", title);
            assert!(!title.contains("miso"), "leaked miso extraFood: {}", title);
        }
    }

    #[test]
    fn advisor_excludes_raw_meats_and_dry_staples_while_locking_dark_chocolate_ranks() {
        let excluded = [
            "Kangaroo Steak (Raw)",
            "Lean Ground Beef (90/10, Raw)",
            "Ground Turkey (Lean 93/7, Raw)",
            "Chicken Thigh (Skinless, Raw)",
            "Lamb Mince (Raw, UK)",
            "Soya Chunks / Textured Soy Protein (Dry)",
            "Brown Rice (Dry)",
        ];
        let rda = rda_profiles_value();
        let profiles = ["male_19_50", "female_19_50", "male_51_plus", "female_51_plus"];
        for profile in profiles {
            let targets = rda.get(profile).unwrap().clone();
            // Zero out all essential nutrients -> verify none of excluded appear anywhere & Dark Chocolate stays iron #2, copper #3
            let mut iron_intakes = targets.clone();
            iron_intakes.as_object_mut().unwrap().insert("iron".to_string(), json!(0.0));
            let iron_adv = micronutrient_gap_advice(&json!({ "avgIntakes": iron_intakes, "targets": targets.clone() }));
            let iron_gap = iron_adv.get("gaps").and_then(|v| v.as_array()).unwrap().iter().find(|g| g.get("id").and_then(|v| v.as_str()) == Some("iron")).unwrap();
            let iron_top: Vec<&str> = iron_gap.get("topFoods").and_then(|v| v.as_array()).unwrap().iter().filter_map(|tf| tf.pointer("/food/name").and_then(|v| v.as_str())).collect();
            assert_eq!(iron_top.get(1).copied(), Some("Dark Chocolate (70% Cacao)"), "profile {}: iron_top={:?}", profile, iron_top);

            let mut copper_intakes = targets.clone();
            copper_intakes.as_object_mut().unwrap().insert("copper".to_string(), json!(0.0));
            let copper_adv = micronutrient_gap_advice(&json!({ "avgIntakes": copper_intakes, "targets": targets.clone() }));
            let copper_gap = copper_adv.get("gaps").and_then(|v| v.as_array()).unwrap().iter().find(|g| g.get("id").and_then(|v| v.as_str()) == Some("copper")).unwrap();
            let copper_top: Vec<&str> = copper_gap.get("topFoods").and_then(|v| v.as_array()).unwrap().iter().filter_map(|tf| tf.pointer("/food/name").and_then(|v| v.as_str())).collect();
            assert_eq!(copper_top.get(2).copied(), Some("Dark Chocolate (70% Cacao)"), "profile {}: copper_top={:?}", profile, copper_top);
        }

        let targets = rda.get("male_19_50").unwrap().clone();
        for def in MICRONUTRIENT_DEFS.iter().filter(|d| !d.is_limit) {
            let mut intakes = targets.clone();
            intakes.as_object_mut().unwrap().insert(def.id.to_string(), json!(0.0));
            let adv = micronutrient_gap_advice(&json!({ "avgIntakes": intakes, "targets": targets.clone() }));
            for g in adv.get("gaps").and_then(|v| v.as_array()).unwrap() {
                for tf in g.get("topFoods").and_then(|v| v.as_array()).unwrap() {
                    let fname = tf.pointer("/food/name").and_then(|v| v.as_str()).unwrap_or("");
                    assert!(
                        !excluded.contains(&fname),
                        "nutrient {} recommended excluded raw/dry staple '{}'",
                        def.id,
                        fname
                    );
                }
            }
        }
    }
}

