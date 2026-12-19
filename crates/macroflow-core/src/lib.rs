#[macro_use]
pub mod json;
pub mod analytics;
pub mod archives;
pub mod barcode;
pub mod charts;
pub mod coaching;
pub mod diary_engine;
pub mod health;
pub mod nutrition;
pub mod parser;
pub mod search;
pub mod staples;
pub mod types;

use crate::json::{IntoValue, Value};
use std::alloc::{alloc, dealloc, handle_alloc_error, Layout};
use std::cell::RefCell;
use std::ptr::NonNull;
use std::slice;

thread_local! {
    static RESULT_BUF: RefCell<Vec<u8>> = const { RefCell::new(Vec::new()) };
}

fn set_result(s: String) -> usize {
    RESULT_BUF.with(|buf| {
        let mut b = buf.borrow_mut();
        *b = s.into_bytes();
        b.len()
    })
}

fn set_value_result(val: &Value) -> usize {
    set_result(json::to_string_value(val))
}

fn set_json_result<T: IntoValue>(val: T) -> usize {
    let v = val.into_value();
    set_value_result(&v)
}

unsafe fn str_from_raw<'a>(ptr: *const u8, len: usize) -> &'a str {
    if len == 0 || ptr.is_null() {
        return "";
    }
    let bytes = unsafe { slice::from_raw_parts(ptr, len) };
    std::str::from_utf8(bytes).unwrap_or("")
}

#[no_mangle]
pub extern "C" fn wasm_alloc(len: usize) -> *mut u8 {
    if len == 0 {
        return NonNull::<u8>::dangling().as_ptr();
    }
    let Ok(layout) = Layout::from_size_align(len, 1) else {
        return std::ptr::null_mut();
    };
    // SAFETY: `len > 0` and alignment is 1.
    let ptr = unsafe { alloc(layout) };
    if ptr.is_null() {
        handle_alloc_error(layout);
    }
    ptr
}

#[no_mangle]
pub unsafe extern "C" fn wasm_dealloc(ptr: *mut u8, cap: usize) {
    if ptr.is_null() || cap == 0 {
        return;
    }
    if let Ok(layout) = Layout::from_size_align(cap, 1) {
        // SAFETY: `ptr` was allocated by `wasm_alloc` with `Layout::from_size_align(cap, 1)`.
        unsafe {
            dealloc(ptr, layout);
        }
    }
}

#[no_mangle]
pub extern "C" fn wasm_result_ptr() -> *const u8 {
    RESULT_BUF.with(|buf| buf.borrow().as_ptr())
}

#[no_mangle]
pub extern "C" fn wasm_result_len() -> usize {
    RESULT_BUF.with(|buf| buf.borrow().len())
}

// ============================================================================
// Barcode FFI exports
// ============================================================================

#[no_mangle]
pub unsafe extern "C" fn wasm_gtin_check_digit(ptr: *const u8, len: usize) -> u32 {
    let s = unsafe { str_from_raw(ptr, len) };
    barcode::gtin_check_digit(s)
}

#[no_mangle]
pub unsafe extern "C" fn wasm_is_valid_gtin(ptr: *const u8, len: usize) -> u32 {
    let s = unsafe { str_from_raw(ptr, len) };
    u32::from(barcode::is_valid_gtin(s))
}

#[no_mangle]
pub unsafe extern "C" fn wasm_expand_upc_e(ptr: *const u8, len: usize) -> u32 {
    let s = unsafe { str_from_raw(ptr, len) };
    match barcode::expand_upc_e(s) {
        Some(expanded) => {
            set_result(expanded);
            1
        }
        None => {
            set_result(String::new());
            0
        }
    }
}

#[no_mangle]
pub unsafe extern "C" fn wasm_clean_barcode(ptr: *const u8, len: usize) -> usize {
    let s = unsafe { str_from_raw(ptr, len) };
    set_result(barcode::clean_barcode(s))
}

#[no_mangle]
pub unsafe extern "C" fn wasm_is_acceptable_barcode(
    raw_ptr: *const u8,
    raw_len: usize,
    fmt_ptr: *const u8,
    fmt_len: usize,
) -> u32 {
    let raw = unsafe { str_from_raw(raw_ptr, raw_len) };
    let fmt = unsafe { str_from_raw(fmt_ptr, fmt_len) };
    u32::from(barcode::is_acceptable_barcode(raw, fmt))
}

#[no_mangle]
pub unsafe extern "C" fn wasm_barcode_candidates(ptr: *const u8, len: usize) -> usize {
    let s = unsafe { str_from_raw(ptr, len) };
    set_json_result(barcode::barcode_candidates(s))
}

#[no_mangle]
pub unsafe extern "C" fn wasm_format_barcode(ptr: *const u8, len: usize) -> usize {
    let s = unsafe { str_from_raw(ptr, len) };
    set_result(barcode::format_barcode(s))
}

#[no_mangle]
pub unsafe extern "C" fn wasm_is_indian_barcode(ptr: *const u8, len: usize) -> u32 {
    let s = unsafe { str_from_raw(ptr, len) };
    u32::from(barcode::is_indian_barcode(s))
}

#[no_mangle]
pub unsafe extern "C" fn wasm_is_likely_fssai_license(ptr: *const u8, len: usize) -> u32 {
    let s = unsafe { str_from_raw(ptr, len) };
    u32::from(barcode::is_likely_fssai_license(s))
}

#[no_mangle]
pub unsafe extern "C" fn wasm_is_instore_variable_barcode(ptr: *const u8, len: usize) -> u32 {
    let s = unsafe { str_from_raw(ptr, len) };
    u32::from(barcode::is_instore_variable_barcode(s))
}

#[no_mangle]
pub unsafe extern "C" fn wasm_classify_barcode_region(ptr: *const u8, len: usize) -> usize {
    let s = unsafe { str_from_raw(ptr, len) };
    set_result(barcode::classify_barcode_region(s).to_string())
}

#[no_mangle]
pub unsafe extern "C" fn wasm_usda_gtin_spellings(ptr: *const u8, len: usize) -> usize {
    let s = unsafe { str_from_raw(ptr, len) };
    set_json_result(barcode::usda_gtin_spellings(s))
}

#[no_mangle]
pub unsafe extern "C" fn wasm_title_case_if_shouting(ptr: *const u8, len: usize) -> usize {
    let s = unsafe { str_from_raw(ptr, len) };
    set_result(barcode::title_case_if_shouting(s))
}

#[no_mangle]
pub unsafe extern "C" fn wasm_pick_ios_close_up_camera_index(ptr: *const u8, len: usize) -> i32 {
    let s = unsafe { str_from_raw(ptr, len) };
    let labels: Vec<String> = json::from_str(s)
        .ok()
        .and_then(|v| v.as_array().cloned())
        .map(|arr| {
            arr.into_iter()
                .filter_map(|v| v.as_str().map(|x| x.to_string()))
                .collect()
        })
        .unwrap_or_default();
    barcode::pick_ios_close_up_camera_index(&labels)
        .map(|i| i as i32)
        .unwrap_or(-1)
}

// ============================================================================
// Nutrition, Portions, OFF/USDA, Targets & Label Reading FFI exports
// ============================================================================

#[no_mangle]
pub unsafe extern "C" fn wasm_escape_html(ptr: *const u8, len: usize) -> usize {
    let s = unsafe { str_from_raw(ptr, len) };
    set_result(nutrition::escape_html(s))
}

#[no_mangle]
pub extern "C" fn wasm_format_amount(value: f64) -> usize {
    set_result(nutrition::format_amount(value))
}

#[no_mangle]
pub unsafe extern "C" fn wasm_scale_food_portion(
    food_ptr: *const u8,
    food_len: usize,
    amount: f64,
) -> u32 {
    let s = unsafe { str_from_raw(food_ptr, food_len) };
    let food = json::from_str(s).unwrap_or(Value::Null);
    match nutrition::scale_food_portion(&food, amount) {
        Ok(scaled) => {
            set_value_result(&scaled);
            1
        }
        Err(msg) => {
            set_result(msg);
            0
        }
    }
}

#[no_mangle]
pub unsafe extern "C" fn wasm_build_portion_options(ptr: *const u8, len: usize) -> usize {
    let s = unsafe { str_from_raw(ptr, len) };
    let food = json::from_str(s).unwrap_or_else(|_| json!({}));
    set_json_result(nutrition::build_portion_options(&food))
}

#[no_mangle]
pub unsafe extern "C" fn wasm_default_portion_food(ptr: *const u8, len: usize) -> usize {
    let s = unsafe { str_from_raw(ptr, len) };
    let food = json::from_str(s).unwrap_or_else(|_| json!({}));
    let out = nutrition::default_portion_food(&food);
    set_value_result(&out)
}

#[no_mangle]
pub unsafe extern "C" fn wasm_portion_description(ptr: *const u8, len: usize) -> usize {
    let s = unsafe { str_from_raw(ptr, len) };
    let food = json::from_str(s).unwrap_or_else(|_| json!({}));
    set_result(nutrition::portion_description(&food))
}

#[no_mangle]
pub unsafe extern "C" fn wasm_normalize_nutrition_object(
    src_ptr: *const u8,
    src_len: usize,
    id_ptr: *const u8,
    id_len: usize,
) -> usize {
    let src_str = unsafe { str_from_raw(src_ptr, src_len) };
    let fallback_id = unsafe { str_from_raw(id_ptr, id_len) };
    let src = json::from_str(src_str).unwrap_or_else(|_| json!({}));
    let out = nutrition::normalize_nutrition_object(&src, fallback_id);
    set_value_result(&out)
}

#[no_mangle]
pub unsafe extern "C" fn wasm_normalize_usda_nutrients(
    fdc_ptr: *const u8,
    fdc_len: usize,
    id_ptr: *const u8,
    id_len: usize,
) -> usize {
    let fdc_str = unsafe { str_from_raw(fdc_ptr, fdc_len) };
    let fallback_id = unsafe { str_from_raw(id_ptr, id_len) };
    let fdc = json::from_str(fdc_str).unwrap_or_else(|_| json!({}));
    let out = nutrition::normalize_usda_nutrients(&fdc, fallback_id);
    set_value_result(&out)
}

#[no_mangle]
pub unsafe extern "C" fn wasm_food_from_usda_branded(
    item_ptr: *const u8,
    item_len: usize,
    code_ptr: *const u8,
    code_len: usize,
    id_ptr: *const u8,
    id_len: usize,
) -> usize {
    let item_str = unsafe { str_from_raw(item_ptr, item_len) };
    let code = unsafe { str_from_raw(code_ptr, code_len) };
    let fallback_id = unsafe { str_from_raw(id_ptr, id_len) };
    let item = json::from_str(item_str).unwrap_or_else(|_| json!({}));
    let out = nutrition::food_from_usda_branded(&item, code, fallback_id);
    set_value_result(&out)
}

#[no_mangle]
pub unsafe extern "C" fn wasm_off_number(
    nut_ptr: *const u8,
    nut_len: usize,
    key_ptr: *const u8,
    key_len: usize,
) -> usize {
    let nut_str = unsafe { str_from_raw(nut_ptr, nut_len) };
    let key = unsafe { str_from_raw(key_ptr, key_len) };
    let nut = json::from_str(nut_str).unwrap_or_else(|_| json!({}));
    set_json_result(nutrition::off_number(&nut, key))
}

#[no_mangle]
pub unsafe extern "C" fn wasm_off_micros_per_100(ptr: *const u8, len: usize) -> usize {
    let s = unsafe { str_from_raw(ptr, len) };
    let nut = json::from_str(s).unwrap_or_else(|_| json!({}));
    let out = nutrition::off_micros_per_100(&nut);
    set_value_result(&out)
}

#[no_mangle]
pub unsafe extern "C" fn wasm_food_from_open_food_facts_product(
    prod_ptr: *const u8,
    prod_len: usize,
    code_ptr: *const u8,
    code_len: usize,
) -> usize {
    let prod_str = unsafe { str_from_raw(prod_ptr, prod_len) };
    let code = unsafe { str_from_raw(code_ptr, code_len) };
    let prod = json::from_str(prod_str).unwrap_or_else(|_| json!({}));
    let out = nutrition::food_from_open_food_facts_product(&prod, code);
    set_value_result(&out)
}

#[no_mangle]
pub unsafe extern "C" fn wasm_check_label_reading(ptr: *const u8, len: usize) -> u32 {
    let s = unsafe { str_from_raw(ptr, len) };
    let r = json::from_str(s).unwrap_or(Value::Null);
    match nutrition::check_label_reading(&r) {
        Ok(out) => {
            set_json_result(out);
            1
        }
        Err(msg) => {
            set_result(msg);
            0
        }
    }
}

#[no_mangle]
pub unsafe extern "C" fn wasm_compute_targets(ptr: *const u8, len: usize) -> usize {
    let s = unsafe { str_from_raw(ptr, len) };
    let v = json::from_str(s).unwrap_or_else(|_| json!({}));
    let input = types::TargetInput::from_value(&v);
    set_json_result(nutrition::compute_targets(&input))
}

#[no_mangle]
pub unsafe extern "C" fn wasm_estimate_bmr(
    sex_ptr: *const u8,
    sex_len: usize,
    age: f64,
    height_ft: f64,
    height_in: f64,
    weight_kg: f64,
) -> f64 {
    let sex = unsafe { str_from_raw(sex_ptr, sex_len) };
    nutrition::estimate_bmr(sex, age, height_ft, height_in, weight_kg)
}

#[no_mangle]
pub unsafe extern "C" fn wasm_estimate_exercise_kcal(
    type_ptr: *const u8,
    type_len: usize,
    minutes: f64,
    weight_kg: f64,
) -> i64 {
    let ex_type = unsafe { str_from_raw(type_ptr, type_len) };
    nutrition::estimate_exercise_kcal(ex_type, minutes, weight_kg)
}

#[no_mangle]
pub unsafe extern "C" fn wasm_is_ai_food(ptr: *const u8, len: usize) -> u32 {
    let s = unsafe { str_from_raw(ptr, len) };
    let food = json::from_str(s).unwrap_or_else(|_| json!({}));
    u32::from(nutrition::is_ai_food(&food))
}

#[no_mangle]
pub unsafe extern "C" fn wasm_source_badge(ptr: *const u8, len: usize) -> usize {
    let s = unsafe { str_from_raw(ptr, len) };
    let food = json::from_str(s).unwrap_or_else(|_| json!({}));
    set_result(nutrition::source_badge(&food))
}

#[no_mangle]
pub unsafe extern "C" fn wasm_food_icon(ptr: *const u8, len: usize) -> usize {
    let s = unsafe { str_from_raw(ptr, len) };
    let food = json::from_str(s).unwrap_or_else(|_| json!({}));
    set_json_result(nutrition::food_icon(&food))
}

#[no_mangle]
pub unsafe extern "C" fn wasm_food_icon_html(
    food_ptr: *const u8,
    food_len: usize,
    size_ptr: *const u8,
    size_len: usize,
) -> usize {
    let food_str = unsafe { str_from_raw(food_ptr, food_len) };
    let size = unsafe { str_from_raw(size_ptr, size_len) };
    let food = json::from_str(food_str).unwrap_or_else(|_| json!({}));
    set_result(nutrition::food_icon_html(&food, size))
}

// ============================================================================
// Coaching & Adaptive TDEE Engine FFI exports
// ============================================================================

#[no_mangle]
pub unsafe extern "C" fn wasm_compute_adaptive_expenditure(ptr: *const u8, len: usize) -> usize {
    let s = unsafe { str_from_raw(ptr, len) };
    let v = json::from_str(s).unwrap_or_else(|_| json!({}));
    let out = coaching::compute_adaptive_expenditure(&v);
    set_value_result(&out)
}

unsafe fn run_parse_natural_meal(
    text_ptr: *const u8,
    text_len: usize,
    extra_foods_ptr: *const u8,
    extra_foods_len: usize,
    packed: bool,
) -> usize {
    let text = unsafe { str_from_raw(text_ptr, text_len) };
    let extra_str = unsafe { str_from_raw(extra_foods_ptr, extra_foods_len) };
    let extra_foods: Vec<Value> = json::from_str(extra_str)
        .ok()
        .and_then(|v| v.as_array().cloned())
        .unwrap_or_default();
    let out = if packed {
        parser::parse_natural_meal_packed(text, &extra_foods)
    } else {
        parser::parse_natural_meal(text, &extra_foods)
    };
    set_value_result(&out)
}

#[no_mangle]
pub unsafe extern "C" fn wasm_parse_natural_meal(
    text_ptr: *const u8,
    text_len: usize,
    extra_foods_ptr: *const u8,
    extra_foods_len: usize,
) -> usize {
    unsafe { run_parse_natural_meal(text_ptr, text_len, extra_foods_ptr, extra_foods_len, false) }
}

#[no_mangle]
pub unsafe extern "C" fn wasm_parse_natural_meal_packed(
    text_ptr: *const u8,
    text_len: usize,
    extra_foods_ptr: *const u8,
    extra_foods_len: usize,
) -> usize {
    unsafe { run_parse_natural_meal(text_ptr, text_len, extra_foods_ptr, extra_foods_len, true) }
}

#[no_mangle]
pub unsafe extern "C" fn wasm_suggest_macro_fillers(
    input_ptr: *const u8,
    input_len: usize,
) -> usize {
    let s = unsafe { str_from_raw(input_ptr, input_len) };
    let v = json::from_str(s).unwrap_or_else(|_| json!({}));
    let out = coaching::suggest_macro_fillers(&v);
    set_value_result(&out)
}

#[no_mangle]
pub unsafe extern "C" fn wasm_compute_body_composition(
    input_ptr: *const u8,
    input_len: usize,
) -> usize {
    let s = unsafe { str_from_raw(input_ptr, input_len) };
    let v = json::from_str(s).unwrap_or_else(|_| json!({}));
    let out = coaching::compute_body_composition(&v);
    set_value_result(&out)
}

#[no_mangle]
pub unsafe extern "C" fn wasm_compute_cycled_targets(
    input_ptr: *const u8,
    input_len: usize,
) -> usize {
    let s = unsafe { str_from_raw(input_ptr, input_len) };
    let v = json::from_str(s).unwrap_or_else(|_| json!({}));
    let out = coaching::compute_cycled_targets(&v);
    set_value_result(&out)
}

#[no_mangle]
pub unsafe extern "C" fn wasm_compute_goal_simulation(
    input_ptr: *const u8,
    input_len: usize,
) -> usize {
    let s = unsafe { str_from_raw(input_ptr, input_len) };
    let v = json::from_str(s).unwrap_or_else(|_| json!({}));
    let out = coaching::compute_goal_simulation(&v);
    set_value_result(&out)
}

#[no_mangle]
pub unsafe extern "C" fn wasm_micronutrient_gap_advice(
    input_ptr: *const u8,
    input_len: usize,
) -> usize {
    let s = unsafe { str_from_raw(input_ptr, input_len) };
    let v = json::from_str(s).unwrap_or_else(|_| json!({}));
    let out = coaching::micronutrient_gap_advice(&v);
    set_value_result(&out)
}

// ============================================================================
// Smart Search & Fuzzy Matching FFI exports
// ============================================================================

#[no_mangle]
pub unsafe extern "C" fn wasm_normalize_smart_search_query(ptr: *const u8, len: usize) -> usize {
    let s = unsafe { str_from_raw(ptr, len) };
    set_json_result(search::normalize_smart_search_query(s))
}

#[no_mangle]
pub unsafe extern "C" fn wasm_local_fuzzy_matches(
    q_ptr: *const u8,
    q_len: usize,
    db_ptr: *const u8,
    db_len: usize,
) -> usize {
    let q = unsafe { str_from_raw(q_ptr, q_len) };
    let db_str = unsafe { str_from_raw(db_ptr, db_len) };
    let db: Vec<Value> = json::from_str(db_str)
        .ok()
        .and_then(|v| v.as_array().cloned())
        .unwrap_or_default();
    set_json_result(search::local_fuzzy_matches(q, &db))
}

#[no_mangle]
pub unsafe extern "C" fn wasm_search_staples(
    q_ptr: *const u8,
    q_len: usize,
    limit: u32,
) -> usize {
    let q = unsafe { str_from_raw(q_ptr, q_len) };
    set_result(search::search_staples_json(q, limit as usize))
}

#[no_mangle]
pub unsafe extern "C" fn wasm_search_staples_by_cuisine(
    q_ptr: *const u8,
    q_len: usize,
    cuisine_ptr: *const u8,
    cuisine_len: usize,
    limit: u32,
) -> usize {
    let q = unsafe { str_from_raw(q_ptr, q_len) };
    let cuisine = unsafe { str_from_raw(cuisine_ptr, cuisine_len) };
    set_result(search::search_staples_by_cuisine_json(
        q,
        cuisine,
        limit as usize,
    ))
}

#[no_mangle]
pub extern "C" fn wasm_list_cuisines() -> usize {
    let out = search::list_cuisines();
    set_value_result(&out)
}

#[no_mangle]
pub unsafe extern "C" fn wasm_dedupe_foods(ptr: *const u8, len: usize) -> usize {
    let s = unsafe { str_from_raw(ptr, len) };
    let list: Vec<Value> = json::from_str(s)
        .ok()
        .and_then(|v| v.as_array().cloned())
        .unwrap_or_default();
    set_json_result(search::dedupe_foods(&list))
}

// ============================================================================
// Analytics, Trends, & SVG Charts FFI exports
// ============================================================================

#[no_mangle]
pub unsafe extern "C" fn wasm_weight_trend(
    pts_ptr: *const u8,
    pts_len: usize,
    alpha: f64,
) -> usize {
    let s = unsafe { str_from_raw(pts_ptr, pts_len) };
    let pts: Vec<types::WeightPointInput> = json::from_str(s)
        .ok()
        .and_then(|v| v.as_array().cloned())
        .map(|arr| {
            arr.iter()
                .filter_map(types::WeightPointInput::from_value)
                .collect()
        })
        .unwrap_or_default();
    set_json_result(analytics::weight_trend(&pts, alpha))
}

#[no_mangle]
pub unsafe extern "C" fn wasm_macro_segments(ptr: *const u8, len: usize) -> usize {
    let s = unsafe { str_from_raw(ptr, len) };
    let v = json::from_str(s).unwrap_or_else(|_| json!({}));
    let day = types::MacroDayInput::from_value(&v);
    set_json_result(analytics::macro_segments(&day))
}

#[no_mangle]
pub extern "C" fn wasm_svg_num(n: f64) -> usize {
    set_result(analytics::svg_num(n))
}

#[no_mangle]
pub extern "C" fn wasm_nice_ceil(v: f64) -> f64 {
    analytics::nice_ceil(v)
}

#[no_mangle]
pub extern "C" fn wasm_short_num(n: f64) -> usize {
    set_result(analytics::short_num(n))
}

#[no_mangle]
pub unsafe extern "C" fn wasm_goal_line_svg(
    width: f64,
    pad_l: f64,
    pad_r: f64,
    y: f64,
    lbl_ptr: *const u8,
    lbl_len: usize,
) -> usize {
    let label = unsafe { str_from_raw(lbl_ptr, lbl_len) };
    set_result(analytics::goal_line_svg(width, pad_l, pad_r, y, label))
}

#[no_mangle]
pub unsafe extern "C" fn wasm_top_rounded_bar(
    x: f64,
    y: f64,
    w: f64,
    h: f64,
    r: f64,
    fill_ptr: *const u8,
    fill_len: usize,
) -> usize {
    let fill = unsafe { str_from_raw(fill_ptr, fill_len) };
    set_result(analytics::top_rounded_bar(x, y, w, h, r, fill))
}

#[no_mangle]
pub unsafe extern "C" fn wasm_bar_chart_svg(ptr: *const u8, len: usize) -> usize {
    let s = unsafe { str_from_raw(ptr, len) };
    match json::from_str(s) {
        Ok(v) => {
            let cfg = types::BarChartConfig::from_value(&v);
            set_result(analytics::bar_chart_svg(&cfg))
        }
        Err(_) => set_result(String::new()),
    }
}

#[no_mangle]
pub unsafe extern "C" fn wasm_pair_bar_chart_svg(ptr: *const u8, len: usize) -> usize {
    let s = unsafe { str_from_raw(ptr, len) };
    match json::from_str(s) {
        Ok(v) => {
            let cfg = types::PairBarChartConfig::from_value(&v);
            set_result(analytics::pair_bar_chart_svg(&cfg))
        }
        Err(_) => set_result(String::new()),
    }
}

#[no_mangle]
pub unsafe extern "C" fn wasm_line_chart_svg(cfg_ptr: *const u8, cfg_len: usize) -> usize {
    let s = unsafe { str_from_raw(cfg_ptr, cfg_len) };
    match json::from_str(s) {
        Ok(v) => {
            let cfg = types::LineChartConfig::from_value(&v);
            set_result(analytics::line_chart_svg(&cfg))
        }
        Err(_) => set_result(String::new()),
    }
}

#[no_mangle]
pub unsafe extern "C" fn wasm_donut_svg(
    parts_ptr: *const u8,
    parts_len: usize,
    size: f64,
    stroke: f64,
) -> usize {
    let s = unsafe { str_from_raw(parts_ptr, parts_len) };
    let parts: Vec<types::DonutPart> = json::from_str(s)
        .ok()
        .and_then(|v| v.as_array().cloned())
        .map(|arr| arr.iter().map(types::DonutPart::from_value).collect())
        .unwrap_or_default();
    set_result(analytics::donut_svg(&parts, size, stroke))
}

#[no_mangle]
pub unsafe extern "C" fn wasm_weekly_report_from_rows(
    rows_ptr: *const u8,
    rows_len: usize,
    today_ptr: *const u8,
    today_len: usize,
) -> usize {
    let rows_str = unsafe { str_from_raw(rows_ptr, rows_len) };
    let today_key = unsafe { str_from_raw(today_ptr, today_len) };
    let rows: Vec<types::WeeklyReportRowInput> = json::from_str(rows_str)
        .ok()
        .and_then(|v| v.as_array().cloned())
        .map(|arr| {
            arr.iter()
                .map(types::WeeklyReportRowInput::from_value)
                .collect()
        })
        .unwrap_or_default();
    set_json_result(analytics::weekly_report_from_rows(&rows, today_key))
}

#[no_mangle]
pub unsafe extern "C" fn wasm_ring_stroke_metrics(
    name_ptr: *const u8,
    name_len: usize,
    fraction: f64,
) -> usize {
    let name = unsafe { str_from_raw(name_ptr, name_len) };
    let out = analytics::ring_stroke_metrics(name, fraction);
    set_value_result(&out)
}

#[no_mangle]
pub unsafe extern "C" fn wasm_calculate_streak_metrics(
    dates_ptr: *const u8,
    dates_len: usize,
    today_ptr: *const u8,
    today_len: usize,
) -> usize {
    let dates_str = unsafe { str_from_raw(dates_ptr, dates_len) };
    let today_str = unsafe { str_from_raw(today_ptr, today_len) };
    let dates: Vec<String> = json::from_str(dates_str)
        .ok()
        .and_then(|v| v.as_array().cloned())
        .map(|arr| {
            arr.into_iter()
                .filter_map(|v| v.as_str().map(|s| s.to_string()))
                .collect()
        })
        .unwrap_or_default();
    let today_days = analytics::parse_ymd_to_days(today_str).unwrap_or(0);
    let out = analytics::calculate_streak_metrics(&dates, today_days);
    set_value_result(&out)
}

// ============================================================================
// Health Sync, CSV, XML, & Apple Health Shortcut FFI exports
// ============================================================================

#[no_mangle]
pub unsafe extern "C" fn wasm_parse_csv(ptr: *const u8, len: usize) -> usize {
    let s = unsafe { str_from_raw(ptr, len) };
    set_json_result(health::parse_csv(s))
}

#[no_mangle]
pub unsafe extern "C" fn wasm_parse_health_date_str(ptr: *const u8, len: usize) -> usize {
    let s = unsafe { str_from_raw(ptr, len) };
    set_json_result(health::parse_health_date_str(s))
}

#[no_mangle]
pub unsafe extern "C" fn wasm_health_number(ptr: *const u8, len: usize) -> usize {
    let s = unsafe { str_from_raw(ptr, len) };
    let v = json::from_str(s).unwrap_or(Value::Null);
    set_json_result(health::health_number(&v))
}

#[no_mangle]
pub unsafe extern "C" fn wasm_classify_health_field(
    name_ptr: *const u8,
    name_len: usize,
    file_ptr: *const u8,
    file_len: usize,
) -> usize {
    let name = unsafe { str_from_raw(name_ptr, name_len) };
    let file_name = unsafe { str_from_raw(file_ptr, file_len) };
    set_json_result(health::classify_health_field(name, file_name))
}

#[no_mangle]
pub unsafe extern "C" fn wasm_pick_date_field(ptr: *const u8, len: usize) -> usize {
    let s = unsafe { str_from_raw(ptr, len) };
    let names: Vec<String> = json::from_str(s)
        .ok()
        .and_then(|v| v.as_array().cloned())
        .map(|arr| {
            arr.into_iter()
                .filter_map(|v| v.as_str().map(|x| x.to_string()))
                .collect()
        })
        .unwrap_or_default();
    set_json_result(health::pick_date_field(&names))
}

#[no_mangle]
pub unsafe extern "C" fn wasm_parse_shortcut_value(
    raw_ptr: *const u8,
    raw_len: usize,
    metric_ptr: *const u8,
    metric_len: usize,
) -> usize {
    let raw = unsafe { str_from_raw(raw_ptr, raw_len) };
    let metric = unsafe { str_from_raw(metric_ptr, metric_len) };
    set_json_result(health::parse_shortcut_value(raw, metric))
}

#[no_mangle]
pub unsafe extern "C" fn wasm_parse_shortcut_line(ptr: *const u8, len: usize) -> usize {
    let s = unsafe { str_from_raw(ptr, len) };
    set_json_result(health::parse_shortcut_line(s))
}

#[no_mangle]
pub unsafe extern "C" fn wasm_parse_shortcut_payload(
    ptr: *const u8,
    len: usize,
    require_header: u32,
) -> usize {
    let s = unsafe { str_from_raw(ptr, len) };
    set_json_result(health::parse_shortcut_payload(s, require_header != 0))
}

#[no_mangle]
pub unsafe extern "C" fn wasm_shortcut_report(
    text_ptr: *const u8,
    text_len: usize,
    opts_ptr: *const u8,
    opts_len: usize,
) -> usize {
    let text = unsafe { str_from_raw(text_ptr, text_len) };
    let opts_str = unsafe { str_from_raw(opts_ptr, opts_len) };
    let opts_val = json::from_str(opts_str).unwrap_or(Value::Null);
    let require_header = opts_val
        .get("requireHeader")
        .and_then(|v| v.as_bool())
        .unwrap_or(false);
    let opts = health::ShortcutOptions::from_value(&opts_val);
    let out = health::shortcut_report(text, require_header, &opts);
    set_value_result(&out)
}

#[no_mangle]
pub unsafe extern "C" fn wasm_parse_health_file(
    name_ptr: *const u8,
    name_len: usize,
    text_ptr: *const u8,
    text_len: usize,
) -> usize {
    let name = unsafe { str_from_raw(name_ptr, name_len) };
    let text = unsafe { str_from_raw(text_ptr, text_len) };
    let out = health::parse_health_file(name, text);
    set_value_result(&out)
}

#[no_mangle]
pub unsafe extern "C" fn wasm_merge_health_results(
    res_ptr: *const u8,
    res_len: usize,
    unit_ptr: *const u8,
    unit_len: usize,
) -> usize {
    let res_str = unsafe { str_from_raw(res_ptr, res_len) };
    let unit = unsafe { str_from_raw(unit_ptr, unit_len) };
    let results: Vec<Value> = json::from_str(res_str)
        .ok()
        .and_then(|v| v.as_array().cloned())
        .unwrap_or_default();
    let out = health::merge_health_results(&results, unit);
    set_value_result(&out)
}

// ============================================================================
// Nutrient Reference & Staple Food Database FFI exports
// ============================================================================

#[no_mangle]
pub extern "C" fn wasm_micronutrient_definitions() -> usize {
    let out = staples::micronutrient_definitions_value();
    set_value_result(&out)
}

#[no_mangle]
pub extern "C" fn wasm_upper_limits() -> usize {
    let out = staples::upper_limits_value();
    set_value_result(&out)
}

#[no_mangle]
pub extern "C" fn wasm_rda_profiles() -> usize {
    let out = staples::rda_profiles_value();
    set_value_result(&out)
}

#[no_mangle]
pub extern "C" fn wasm_initial_staple_foods() -> usize {
    let out = staples::initial_staple_foods_value();
    set_value_result(&out)
}

#[no_mangle]
pub extern "C" fn wasm_full_staple_foods() -> usize {
    set_result(search::full_staple_foods_json())
}

// ============================================================================
// Native Rust 1D Barcode Vision Decoder FFI exports (v3.56.0)
// ============================================================================

#[no_mangle]
pub unsafe extern "C" fn wasm_decode_barcode_grayscale(
    ptr: *const u8,
    len: usize,
    width: usize,
    height: usize,
) -> usize {
    if ptr.is_null() || len == 0 {
        return set_result("[]".to_string());
    }
    let bytes = unsafe { slice::from_raw_parts(ptr, len) };
    match barcode::decode_retail_barcode_from_grayscale(bytes, width, height) {
        Some((text, format)) => set_result(format!(r#"[{{"text":"{}","format":"{}"}}]"#, text, format)),
        None => set_result("[]".to_string()),
    }
}

#[no_mangle]
pub unsafe extern "C" fn wasm_decode_barcode_rgba(
    ptr: *const u8,
    len: usize,
    width: usize,
    height: usize,
) -> usize {
    if ptr.is_null() || len == 0 {
        return set_result("[]".to_string());
    }
    let bytes = unsafe { slice::from_raw_parts(ptr, len) };
    match barcode::decode_retail_barcode_from_rgba(bytes, width, height) {
        Some((text, format)) => set_result(format!(r#"[{{"text":"{}","format":"{}"}}]"#, text, format)),
        None => set_result("[]".to_string()),
    }
}

// ============================================================================
// Native Rust 61,898-Food Multi-Archive Engine FFI exports (v3.56.0)
// ============================================================================

#[no_mangle]
pub unsafe extern "C" fn wasm_load_usda_archive(ptr: *const u8, len: usize) -> i32 {
    if ptr.is_null() || len == 0 {
        return -1;
    }
    let bytes = unsafe { slice::from_raw_parts(ptr, len) };
    archives::load_usda_archive_bytes(bytes)
        .map(|n| n as i32)
        .unwrap_or(-1)
}

#[no_mangle]
pub extern "C" fn wasm_usda_archive_count() -> u32 {
    archives::usda_archive_count() as u32
}

#[no_mangle]
pub unsafe extern "C" fn wasm_search_usda_archive(
    q_ptr: *const u8,
    q_len: usize,
    limit: u32,
    cui_ptr: *const u8,
    cui_len: usize,
) -> usize {
    let q = unsafe { str_from_raw(q_ptr, q_len) };
    let cui = unsafe { str_from_raw(cui_ptr, cui_len) };
    set_result(archives::search_usda_archive(q, limit as usize, cui))
}

#[no_mangle]
pub unsafe extern "C" fn wasm_load_world_archive(ptr: *const u8, len: usize) -> i32 {
    if ptr.is_null() || len == 0 {
        return -1;
    }
    let bytes = unsafe { slice::from_raw_parts(ptr, len) };
    archives::load_world_archive_bytes(bytes)
        .map(|n| n as i32)
        .unwrap_or(-1)
}

#[no_mangle]
pub extern "C" fn wasm_world_archive_count() -> u32 {
    archives::world_archive_count() as u32
}

#[no_mangle]
pub unsafe extern "C" fn wasm_search_world_archive(
    q_ptr: *const u8,
    q_len: usize,
    limit: u32,
    cui_ptr: *const u8,
    cui_len: usize,
) -> usize {
    let q = unsafe { str_from_raw(q_ptr, q_len) };
    let cui = unsafe { str_from_raw(cui_ptr, cui_len) };
    set_result(archives::search_world_archive(q, limit as usize, cui))
}

#[no_mangle]
pub unsafe extern "C" fn wasm_load_global_barcodes_archive(ptr: *const u8, len: usize) -> i32 {
    if ptr.is_null() || len == 0 {
        return -1;
    }
    let bytes = unsafe { slice::from_raw_parts(ptr, len) };
    archives::load_global_barcodes_bytes(bytes)
        .map(|n| n as i32)
        .unwrap_or(-1)
}

#[no_mangle]
pub unsafe extern "C" fn wasm_begin_archive_load(kind: u32, ptr: *const u8, len: usize) -> i32 {
    if ptr.is_null() || len == 0 {
        return -1;
    }
    let bytes = unsafe { slice::from_raw_parts(ptr, len) }.to_vec();
    archives::begin_archive_load(kind, bytes)
}

#[no_mangle]
pub extern "C" fn wasm_step_archive_load(kind: u32, max_rows: usize) -> i32 {
    archives::step_archive_load(kind, max_rows)
}

#[no_mangle]
pub extern "C" fn wasm_global_barcodes_count() -> u32 {
    archives::global_barcodes_count() as u32
}

#[no_mangle]
pub unsafe extern "C" fn wasm_lookup_global_barcode(ptr: *const u8, len: usize) -> u32 {
    let s = unsafe { str_from_raw(ptr, len) };
    let cands: Vec<String> = json::from_str(s)
        .ok()
        .and_then(|v| v.as_array().cloned())
        .map(|arr| {
            arr.into_iter()
                .filter_map(|v| v.as_str().map(String::from))
                .collect()
        })
        .unwrap_or_default();
    match archives::lookup_global_barcode(&cands) {
        Some(hit_json) => {
            set_result(hit_json);
            1
        }
        None => {
            set_result(String::new());
            0
        }
    }
}

#[no_mangle]
pub unsafe extern "C" fn wasm_search_global_barcodes(
    q_ptr: *const u8,
    q_len: usize,
    limit: u32,
    cui_ptr: *const u8,
    cui_len: usize,
) -> usize {
    let q = unsafe { str_from_raw(q_ptr, q_len) };
    let cui = unsafe { str_from_raw(cui_ptr, cui_len) };
    set_result(archives::search_global_barcodes(q, limit as usize, cui))
}

#[no_mangle]
pub unsafe extern "C" fn wasm_browse_global_barcodes(
    cui_ptr: *const u8,
    cui_len: usize,
    limit: u32,
) -> usize {
    let cui = unsafe { str_from_raw(cui_ptr, cui_len) };
    set_result(archives::browse_global_barcodes(cui, limit as usize))
}

// ============================================================================
// Native Rust Liquid Glass Nutrition SVG Charts & Diary Batch Engine (v3.56.0)
// ============================================================================

#[no_mangle]
pub unsafe extern "C" fn wasm_nut_stacked_calories_svg(ptr: *const u8, len: usize) -> usize {
    let s = unsafe { str_from_raw(ptr, len) };
    let cfg = json::from_str(s).unwrap_or_else(|_| json!({}));
    set_result(charts::nut_stacked_calories_svg(&cfg))
}

#[no_mangle]
pub unsafe extern "C" fn wasm_nut_single_metric_bar_svg(ptr: *const u8, len: usize) -> usize {
    let s = unsafe { str_from_raw(ptr, len) };
    let cfg = json::from_str(s).unwrap_or_else(|_| json!({}));
    set_result(charts::nut_single_metric_bar_svg(&cfg))
}

#[no_mangle]
pub unsafe extern "C" fn wasm_nut_adaptive_burn_spline_svg(ptr: *const u8, len: usize) -> usize {
    let s = unsafe { str_from_raw(ptr, len) };
    let cfg = json::from_str(s).unwrap_or_else(|_| json!({}));
    set_result(charts::nut_adaptive_burn_spline_svg(&cfg))
}

#[no_mangle]
pub unsafe extern "C" fn wasm_nut_paired_balance_svg(ptr: *const u8, len: usize) -> usize {
    let s = unsafe { str_from_raw(ptr, len) };
    let cfg = json::from_str(s).unwrap_or_else(|_| json!({}));
    set_result(charts::nut_paired_balance_svg(&cfg))
}

#[no_mangle]
pub extern "C" fn wasm_nut_macro_donut_svg(
    kcal_p: f64,
    kcal_c: f64,
    kcal_f: f64,
    avg_daily_kcal: f64,
) -> usize {
    set_result(charts::nut_macro_donut_svg(kcal_p, kcal_c, kcal_f, avg_daily_kcal))
}

#[no_mangle]
pub extern "C" fn wasm_batch_today_ring_and_vessel_metrics(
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
) -> usize {
    let out = diary_engine::batch_today_ring_and_vessel_metrics(
        kcal, kcal_goal, protein, pro_goal, carbs, carb_goal, fat, fat_goal, fiber, fiber_goal,
    );
    set_value_result(&out)
}

#[no_mangle]
pub unsafe extern "C" fn wasm_compute_caffeine_summary(ptr: *const u8, len: usize) -> usize {
    let s = unsafe { str_from_raw(ptr, len) };
    let input = json::from_str(s).unwrap_or_else(|_| json!({}));
    let out = diary_engine::compute_caffeine_summary(&input);
    set_value_result(&out)
}

#[no_mangle]
pub extern "C" fn wasm_epley_1rm(weight: f64, reps: f64) -> f64 {
    diary_engine::epley_1rm(weight, reps)
}

// ============================================================================
// Rust Self-Test Suite (callable in Wasm)
// ============================================================================

#[no_mangle]
pub extern "C" fn wasm_run_self_tests() -> u32 {
    // 0. Sound allocator checks
    let zero_ptr = wasm_alloc(0);
    assert!(!zero_ptr.is_null());
    unsafe { wasm_dealloc(zero_ptr, 0) };
    let buf_ptr = wasm_alloc(64);
    assert!(!buf_ptr.is_null());
    unsafe {
        std::ptr::write_bytes(buf_ptr, 0xAB, 64);
        wasm_dealloc(buf_ptr, 64);
    }

    // 1. Non-duplicate staples & reference tables
    assert_eq!(staples::MICRONUTRIENT_DEFS.len(), 26);
    assert_eq!(staples::INITIAL_STAPLE_FOODS.len(), 44);
    let full_staples = staples::full_staple_foods_value();
    let full_arr = full_staples.as_array().unwrap();
    assert!(full_arr.len() >= 130);
    assert_eq!(search::dedupe_foods(full_arr).len(), full_arr.len());

    // 2. Barcode & Unicode title-case tests
    assert_eq!(barcode::gtin_check_digit("301762042200"), 3);
    assert!(barcode::is_valid_gtin("3017620422003"));
    assert!(!barcode::is_valid_gtin("3017620422004"));
    assert_eq!(
        barcode::expand_upc_e("04252614"),
        Some("042100005264".to_string())
    );
    assert_eq!(barcode::expand_upc_e("04252615"), None);
    assert_eq!(barcode::format_barcode("3017620422003"), "3 017620 422003");
    assert_eq!(
        barcode::title_case_if_shouting("ORGANIC GREEK YOGURT"),
        "Organic Greek Yogurt"
    );
    assert_eq!(
        barcode::title_case_if_shouting("ÉCLAIR AU CAFÉ"),
        "Éclair Au Café"
    );

    // 3. Nutrition, scaling & USDA Vitamin A/D fixes
    let base_food = json!({
        "name": "Oats",
        "servingSize": 100,
        "servingUnit": "g",
        "calories": 389,
        "protein": 16.9,
        "carbs": 66.3,
        "fats": 6.9,
        "fiber": 10.6,
        "sugar": 0.9,
        "saturatedFat": 1.2,
        "micros": { "iron": 4.7 }
    });
    let scaled = nutrition::scale_food_portion(&base_food, 50.0).unwrap();
    assert_eq!(scaled.get("calories").and_then(|v| v.as_i64()), Some(195));
    assert_eq!(scaled.get("fiber").and_then(|v| v.as_f64()), Some(5.3));

    let usda = nutrition::normalize_usda_nutrients(
        &json!({
            "description": "TEST FOOD",
            "foodNutrients": [
                { "nutrient": { "id": 1106 }, "amount": 90.0 },
                { "nutrient": { "id": 1104 }, "amount": 500.0 },
                { "nutrient": { "id": 1114 }, "amount": 2.5 },
                { "nutrient": { "id": 1110 }, "amount": 100.0 }
            ]
        }),
        "u1",
    );
    assert_eq!(usda.pointer("/micros/vita").and_then(|v| v.as_f64()), Some(90.0));
    assert_eq!(usda.pointer("/micros/vitd").and_then(|v| v.as_f64()), Some(2.5));

    // 4. Target computation tests
    let targets = nutrition::compute_targets(&types::TargetInput {
        sex: "male".to_string(),
        age: 30.0,
        height_cm: 180.0,
        weight_lbs: 180.0,
        activity: "moderate".to_string(),
        goal: "recomp".to_string(),
        diet_style: "balanced".to_string(),
    });
    assert!(targets.bmr > 1700 && targets.tdee > 2600 && targets.protein == 180);

    // 5. UTF-8 accented & typo-tolerant smart search tests
    let sq = search::normalize_smart_search_query("pc popcoen");
    assert_eq!(sq.normalized, "President's Choice popcorn");
    assert_eq!(sq.inferred_store, "loblaws");

    let two_pc = search::normalize_smart_search_query("2 pc chicken");
    assert_eq!(two_pc.normalized, "2 pc chicken");
    assert_eq!(two_pc.inferred_store, "all");

    let cafe_q = search::normalize_smart_search_query("café");
    assert_eq!(cafe_q.normalized, "café");
    let jal_q = search::normalize_smart_search_query("jalapeño");
    assert_eq!(jal_q.normalized, "jalapeño");
    assert!(!search::search_staples("chiken", 5).is_empty());
    assert!(!search::search_staples("avacado", 5).is_empty());
    assert!(!search::search_staples("brocoli", 5).is_empty());
    assert!(!search::search_staples("oatmel", 5).is_empty());
    assert!(
        !search::search_staples("indian", 25)
            .iter()
            .any(|v| v.get("name").and_then(|s| s.as_str()).unwrap_or("").contains("Fish and Chips"))
    );
    assert!(
        !search::search_staples("ramen", 25)
            .iter()
            .any(|v| v.get("name").and_then(|s| s.as_str()).unwrap_or("").contains("Multivitamin"))
    );
    assert!(
        !search::search_staples("dim sum", 25)
            .iter()
            .any(|v| v.get("type").and_then(|s| s.as_str()) == Some("Condiment"))
    );
    assert!(
        !search::search_staples("taco", 25)
            .iter()
            .any(|v| v.get("name").and_then(|s| s.as_str()).unwrap_or("").contains("Bacon"))
    );
    let cuisines = search::list_cuisines();
    let cuisines_arr = cuisines.as_array().unwrap();
    assert!(!cuisines_arr.is_empty());
    assert_eq!(cuisines_arr[0].get("id").and_then(|v| v.as_str()), Some("Indian"));
    assert!(cuisines_arr[0].get("count").and_then(|v| v.as_i64()).unwrap() >= 4);
    assert!(cuisines_arr.iter().all(|c| c.get("count").and_then(|v| v.as_i64()).unwrap_or(0) > 0));
    let ind_browse = search::search_staples_by_cuisine("", "Indian", 60);
    let ind_arr = ind_browse.as_array().unwrap();
    assert!(ind_arr.len() >= 4);
    assert!(ind_arr.iter().all(|v| v.get("region").and_then(|s| s.as_str()) == Some("Indian")));
    let ind_paneer = search::search_staples_by_cuisine("paneer", "Indian", 10);
    assert!(
        ind_paneer
            .as_array()
            .unwrap()
            .iter()
            .any(|v| v.get("name").and_then(|s| s.as_str()) == Some("Paneer (Indian Cheese)"))
    );
    assert!(!search::search_staples_by_cuisine("chiken", "all", 10).as_array().unwrap().is_empty());

    // 6. Analytics & line_chart_svg tests
    let trend = analytics::weight_trend(
        &[
            types::WeightPointInput {
                date: "2026-10-01".to_string(),
                value: 80.0,
            },
            types::WeightPointInput {
                date: "2026-10-02".to_string(),
                value: 79.0,
            },
        ],
        0.1,
    );
    assert_eq!(trend, vec![80.0, 79.9]);

    let line_svg = analytics::line_chart_svg(&types::LineChartConfig::from_value(&json!({
        "width": 320,
        "height": 160,
        "points": [
            { "key": "d1", "label": "Oct 1", "raw": 80.0, "trend": 80.0 },
            { "key": "d2", "label": "Oct 8", "raw": 79.4, "trend": 79.7 }
        ],
        "goal": 78.0
    })));
    assert!(line_svg.starts_with("<svg viewBox=\"0 0 320 160\""));

    // 7. Adaptive TDEE coaching engine test
    let coaching_out = coaching::compute_adaptive_expenditure(&json!({
        "baselineTdee": 2200,
        "weightLbs": 176,
        "heightCm": 180,
        "goal": "recomp",
        "dietStyle": "balanced",
        "todayKey": "2026-10-10",
        "intakeDays": [
            { "date": "2026-10-01", "calories": 2000, "logged": true },
            { "date": "2026-10-02", "calories": 2050, "logged": true },
            { "date": "2026-10-03", "calories": 1950, "logged": true },
            { "date": "2026-10-04", "calories": 2000, "logged": true },
            { "date": "2026-10-05", "calories": 2000, "logged": true },
            { "date": "2026-10-06", "calories": 2000, "logged": true }
        ],
        "weightsKg": [
            { "date": "2026-10-01", "value": 80.0 },
            { "date": "2026-10-06", "value": 79.7 }
        ]
    }));
    assert!(coaching_out.get("estimatedTdee").and_then(|v| v.as_i64()).unwrap() > 1500);

    // 8. Health Shortcut & Unicode value parsing tests
    assert_eq!(
        health::parse_shortcut_value("100 µg", "weight").map(|v| v.value),
        Some(100.0)
    );
    assert_eq!(
        health::parse_shortcut_value("75 kg —", "weight").map(|v| v.value),
        Some(75.0)
    );

    let shortcut = health::parse_shortcut_payload(
        "MacroFlow Health v1\nsteps;2026-10-09;8420\nactive;2026-10-09;512\nweight;2026-10-09;75.4\n",
        true,
    )
    .unwrap();
    assert_eq!(
        shortcut
            .pointer("/days/2026-10-09/steps")
            .and_then(|v| v.as_i64()),
        Some(8420)
    );

    let toronto_opts = health::DateOptions {
        tz_offset_min: Some(-240),
        month_first: None,
        today: Some("2026-10-16".to_string()),
    };
    for (raw, want) in [
        ("10/15/26, 12:00 AM", "2026-10-15"),
        ("10/15/2026, 12:00\u{202f}AM", "2026-10-15"),
        ("15.10.2026, 00:00", "2026-10-15"),
        ("Wednesday, October 15, 2026", "2026-10-15"),
        ("Oct 15, 2026 at 12:00 AM", "2026-10-15"),
        ("2026-10-16T02:30:00Z", "2026-10-15"),
        ("Today at 7:00 AM", "2026-10-16"),
        ("Yesterday at 12:00 AM", "2026-10-15"),
    ] {
        assert_eq!(
            health::parse_health_date_opts(raw, &toronto_opts).as_deref(),
            Some(want)
        );
    }

    let rep = health::shortcut_report(
        "steps;13/10/2026, 00:00;9000\nsteps;05/10/2026, 00:00;8000",
        false,
        &health::ShortcutOptions::default(),
    );
    assert_eq!(
        rep.pointer("/summary/days/2026-10-13/steps")
            .and_then(|v| v.as_i64()),
        Some(9000)
    );
    assert_eq!(
        rep.pointer("/summary/days/2026-10-05/steps")
        .and_then(|v| v.as_i64()),
        Some(8000)
    );

    // 9. Natural-language meal parser tests
    let parsed_meal = parser::parse_natural_meal(
        "220g chicken breast + 180g cooked white rice + 100g broccoli for dinner",
        &[],
    );
    assert_eq!(
        parsed_meal.get("mealOverride").and_then(|v| v.as_str()),
        Some("dinner")
    );
    assert_eq!(
        parsed_meal
            .get("items")
            .and_then(|v| v.as_array())
            .map(|a| a.len()),
        Some(3)
    );
    assert!(
        parsed_meal
            .pointer("/totals/protein")
            .and_then(|v| v.as_f64())
            .unwrap()
            >= 65.0
    );

    // 10. Macro gap solver, body composition, cycled targets & micronutrient gap advisor tests
    let fillers = coaching::suggest_macro_fillers(&json!({
        "remCalories": 280,
        "remProtein": 28,
        "remCarbs": 30,
        "remFats": 4,
        "remFiber": 4
    }));
    assert_eq!(
        fillers
            .get("suggestions")
            .and_then(|v| v.as_array())
            .map(|a| a.len()),
        Some(5)
    );

    let body_comp = coaching::compute_body_composition(&json!({
        "sex": "male",
        "heightCm": 180,
        "waistCm": 85,
        "neckCm": 38,
        "weightKg": 80
    }));
    assert_eq!(
        body_comp.get("whtrStatus").and_then(|v| v.as_str()),
        Some("healthy")
    );
    assert!(body_comp.get("bodyFatPct").and_then(|v| v.as_f64()).is_some());

    let cyc_train = coaching::compute_cycled_targets(&json!({
        "baseTargets": { "calories": 2000, "protein": 160, "carbs": 200, "fats": 62, "fiber": 28 },
        "dayType": "training",
        "trainingDaysPerWeek": 4
    }));
    let cyc_rest = coaching::compute_cycled_targets(&json!({
        "baseTargets": { "calories": 2000, "protein": 160, "carbs": 200, "fats": 62, "fiber": 28 },
        "dayType": "rest",
        "trainingDaysPerWeek": 4
    }));
    assert_eq!(
        4 * cyc_train.get("calories").and_then(|v| v.as_i64()).unwrap()
            + 3 * cyc_rest.get("calories").and_then(|v| v.as_i64()).unwrap(),
        14000
    );

    let micro_adv = coaching::micronutrient_gap_advice(&json!({
        "avgIntakes": { "magnesium": 150, "vitd": 3, "iron": 4, "vitc": 30 },
        "targets": { "magnesium": 400, "vitd": 15, "iron": 8, "vitc": 90 }
    }));
    assert_eq!(
        micro_adv
            .get("gaps")
            .and_then(|v| v.as_array())
            .map(|a| a.len()),
        Some(4)
    );

    set_result("ok".to_string());
    1
}

#[cfg(test)]
mod lib_tests {
    use super::*;

    #[test]
    fn runs_wasm_self_test_suite_and_ffi_roundtrips() {
        assert_eq!(wasm_run_self_tests(), 1);

        let q = "chiken";
        let len = unsafe { wasm_search_staples(q.as_ptr(), q.len(), 5) };
        let res_str = unsafe { str_from_raw(wasm_result_ptr(), len) };
        let parsed = json::from_str(res_str).unwrap();
        assert!(!parsed.as_array().unwrap().is_empty());

        let c_len = wasm_list_cuisines();
        let c_json = json::from_str(unsafe { str_from_raw(wasm_result_ptr(), c_len) }).unwrap();
        let c_arr = c_json.as_array().unwrap();
        assert_eq!(c_arr[0].get("id").and_then(|v| v.as_str()), Some("Indian"));
        assert!(c_arr[0].get("count").and_then(|v| v.as_i64()).unwrap() >= 4);

        let ind = "Indian";
        let ib_len = unsafe { wasm_search_staples_by_cuisine(std::ptr::null(), 0, ind.as_ptr(), ind.len(), 60) };
        let ib_json = json::from_str(unsafe { str_from_raw(wasm_result_ptr(), ib_len) }).unwrap();
        let ib_arr = ib_json.as_array().unwrap();
        assert!(ib_arr.len() >= 4);
        assert!(ib_arr.iter().all(|v| v.get("region").and_then(|s| s.as_str()) == Some("Indian")));

        let dal_q = "dal";
        let id_len = unsafe { wasm_search_staples_by_cuisine(dal_q.as_ptr(), dal_q.len(), ind.as_ptr(), ind.len(), 10) };
        let id_json = json::from_str(unsafe { str_from_raw(wasm_result_ptr(), id_len) }).unwrap();
        let id_arr = id_json.as_array().unwrap();
        assert!(!id_arr.is_empty());
        assert!(id_arr.iter().all(|v| v.get("region").and_then(|s| s.as_str()) == Some("Indian")));

        let cfg = r#"{"width":320,"points":[{"key":"a","label":"Oct 1","raw":80,"trend":80}]}"#;
        let svg_len = unsafe { wasm_line_chart_svg(cfg.as_ptr(), cfg.len()) };
        let svg_str = unsafe { str_from_raw(wasm_result_ptr(), svg_len) };
        assert!(svg_str.starts_with("<svg viewBox=\"0 0 320 176\""));

        // FFI roundtrip for wasm_parse_natural_meal
        let meal_txt = "1/2 avocado on 2 slices sourdough bread";
        let empty_arr = "[]";
        let m_len = unsafe {
            wasm_parse_natural_meal(
                meal_txt.as_ptr(),
                meal_txt.len(),
                empty_arr.as_ptr(),
                empty_arr.len(),
            )
        };
        let m_json = json::from_str(unsafe { str_from_raw(wasm_result_ptr(), m_len) }).unwrap();
        assert_eq!(
            m_json
                .get("items")
                .and_then(|v| v.as_array())
                .map(|a| a.len()),
            Some(2)
        );

        // FFI roundtrips for coaching & micronutrient advisor exports
        let filler_in = r#"{"remCalories":260,"remProtein":26,"remCarbs":28,"remFats":4}"#;
        let f_len = unsafe { wasm_suggest_macro_fillers(filler_in.as_ptr(), filler_in.len()) };
        let f_json = json::from_str(unsafe { str_from_raw(wasm_result_ptr(), f_len) }).unwrap();
        assert_eq!(
            f_json
                .get("suggestions")
                .and_then(|v| v.as_array())
                .map(|a| a.len()),
            Some(5)
        );

        let bc_in = r#"{"sex":"female","heightCm":165,"waistCm":74,"neckCm":33,"hipCm":96,"weightKg":62}"#;
        let bc_len = unsafe { wasm_compute_body_composition(bc_in.as_ptr(), bc_in.len()) };
        let bc_json = json::from_str(unsafe { str_from_raw(wasm_result_ptr(), bc_len) }).unwrap();
        assert!(bc_json.get("leanMassKg").and_then(|v| v.as_f64()).is_some());

        let cyc_in = r#"{"baseTargets":{"calories":2000,"protein":160,"carbs":200,"fats":62,"fiber":28},"dayType":"training"}"#;
        let cyc_len = unsafe { wasm_compute_cycled_targets(cyc_in.as_ptr(), cyc_in.len()) };
        let cyc_json = json::from_str(unsafe { str_from_raw(wasm_result_ptr(), cyc_len) }).unwrap();
        assert_eq!(cyc_json.get("calories").and_then(|v| v.as_i64()), Some(2180));

        let mg_in = r#"{"avgIntakes":{"magnesium":195},"targets":{"magnesium":400}}"#;
        let mg_len = unsafe { wasm_micronutrient_gap_advice(mg_in.as_ptr(), mg_in.len()) };
        let mg_json = json::from_str(unsafe { str_from_raw(wasm_result_ptr(), mg_len) }).unwrap();
        assert!(mg_json.get("completenessScore").and_then(|v| v.as_i64()).is_some());

        let sim_in = r#"{"currentWeightKg":82,"goalWeightKg":76,"tdee":2650,"sex":"male","today":"2026-12-04","weeklyRatePct":-0.5}"#;
        let sim_len = unsafe { wasm_compute_goal_simulation(sim_in.as_ptr(), sim_in.len()) };
        let sim_json = json::from_str(unsafe { str_from_raw(wasm_result_ptr(), sim_len) }).unwrap();
        assert_eq!(sim_json.get("paceZone").and_then(|v| v.as_str()), Some("sustainable"));

        let maggi_bc = "8901058000290";
        let fssai = "10012011000168";
        assert_eq!(unsafe { wasm_is_indian_barcode(maggi_bc.as_ptr(), maggi_bc.len()) }, 1);
        assert_eq!(unsafe { wasm_is_indian_barcode(fssai.as_ptr(), fssai.len()) }, 0);
        assert_eq!(unsafe { wasm_is_likely_fssai_license(fssai.as_ptr(), fssai.len()) }, 1);
        assert_eq!(unsafe { wasm_is_likely_fssai_license(maggi_bc.as_ptr(), maggi_bc.len()) }, 0);
    }
}
