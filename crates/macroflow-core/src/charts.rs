use crate::json::Value;
use crate::nutrition::{escape_html, js_round};
use std::collections::HashSet;
use std::fmt::Write as _;

fn fmt_us_int(n: i64) -> String {
    let neg = n < 0;
    let digits = n.unsigned_abs().to_string();
    let len = digits.len();
    let mut out = String::with_capacity(len + len / 3 + usize::from(neg));
    if neg {
        out.push('-');
    }
    for (i, ch) in digits.bytes().enumerate() {
        if i > 0 && (len - i) % 3 == 0 {
            out.push(',');
        }
        out.push(ch as char);
    }
    out
}

pub fn nut_fmt_compact(n: f64) -> String {
    let v = js_round(if n.is_finite() { n } else { 0.0 }) as i64;
    if v.abs() >= 1000 {
        let s = format!("{:.1}", (v as f64) / 1000.0);
        let trimmed = s.strip_suffix(".0").unwrap_or(&s);
        format!("{}k", trimmed)
    } else {
        v.to_string()
    }
}

pub fn nut_nice_scale(max_data: f64, goal_val: f64) -> (f64, f64) {
    let md = if max_data.is_finite() { max_data } else { 0.0 };
    let gv = if goal_val.is_finite() { goal_val } else { 0.0 };
    let raw_max = md.max(gv).max(1.0);
    let padded = raw_max * 1.16;
    let exp = 10.0_f64.powf(padded.log10().floor());
    let frac = padded / exp;
    let nice_frac = if frac <= 1.2 {
        1.2
    } else if frac <= 1.5 {
        1.5
    } else if frac <= 2.0 {
        2.0
    } else if frac <= 2.5 {
        2.5
    } else if frac <= 3.0 {
        3.0
    } else if frac <= 4.0 {
        4.0
    } else if frac <= 5.0 {
        5.0
    } else if frac <= 6.0 {
        6.0
    } else if frac <= 8.0 {
        8.0
    } else {
        10.0
    };
    let raw_y_max = js_round(nice_frac * exp).max(2.0);
    let y_max = if raw_y_max < 100.0 && (raw_y_max as i64) % 2 != 0 {
        raw_y_max + 1.0
    } else {
        raw_y_max
    };
    (y_max, y_max / 2.0)
}

fn nut_pick_label_indices(count: usize, selected_idx: Option<usize>) -> HashSet<usize> {
    let mut out = HashSet::new();
    if count == 0 {
        return out;
    }
    if count <= 9 {
        for i in 0..count {
            out.insert(i);
        }
        return out;
    }
    let step = if count <= 16 {
        3
    } else if count <= 31 {
        6
    } else {
        count.div_ceil(5)
    };
    let min_gap = if count <= 16 {
        2
    } else {
        count.div_ceil(5).max(6)
    };
    let mut i = 0;
    let tail_guard = ((step as f64) * 0.75).floor() as usize;
    while i < count {
        if count - 1 - i >= tail_guard {
            out.insert(i);
        }
        i += step;
    }
    out.insert(count - 1);
    if let Some(sel) = selected_idx {
        if sel < count {
            out.retain(|&idx| idx == sel || idx.abs_diff(sel) >= min_gap);
            out.insert(sel);
        }
    }
    out
}

fn write_day_label_svg(
    out: &mut String,
    cx: f64,
    base_y: f64,
    label: &str,
    selected: bool,
    pad_l: f64,
    w: f64,
    pad_r: f64,
) {
    let safe_label = escape_html(label);
    let char_len = label.chars().count() as f64;
    let half_w = (char_len * 3.7 + 5.5).max(10.0);
    let pill_w = half_w * 2.0;
    let min_x = (pad_l - 6.0).max(2.0);
    let max_x = w - (pad_r - 2.0).max(2.0);
    if selected {
        let pill_x = (cx - half_w).min(max_x - pill_w).max(min_x);
        let text_x = pill_x + half_w;
        let _ = write!(
            out,
            r##"<rect class="nc-day-pill" x="{:.1}" y="{:.1}" width="{:.1}" height="16" rx="8"/><text class="nc-day-txt is-sel" x="{:.1}" y="{:.1}" text-anchor="middle">{}</text>"##,
            pill_x,
            base_y + 6.0,
            pill_w,
            text_x,
            base_y + 17.5,
            safe_label
        );
    } else {
        let text_half = (char_len * 3.1).max(5.0);
        let clamped_x = cx.min(max_x - text_half).max(min_x + text_half);
        let _ = write!(
            out,
            r##"<text class="nc-day-txt" x="{:.1}" y="{:.1}" text-anchor="middle">{}</text>"##,
            clamped_x,
            base_y + 17.5,
            safe_label
        );
    }
}

fn nut_pick_goal_pill_x(
    bar_tops: &[(f64, f64)],
    goal_y: f64,
    pad_l: f64,
    plot_w: f64,
    pill_w: f64,
) -> f64 {
    let candidates = [
        pad_l + plot_w - pill_w,
        pad_l + 2.0,
        pad_l + js_round((plot_w - pill_w) / 2.0),
    ];
    let mut best_x = candidates[0];
    let mut best_score = -1e9_f64;
    for (ci, &cx) in candidates.iter().enumerate() {
        let left = cx - 4.0;
        let right = cx + pill_w + 4.0;
        let mut min_clearance = 999.0_f64;
        for &(bx, top_y) in bar_tops {
            if bx >= left && bx <= right {
                let clearance = top_y - goal_y;
                if clearance < min_clearance {
                    min_clearance = clearance;
                }
            }
        }
        let score = min_clearance + if ci == 0 { 1.5 } else { 0.0 };
        if score > best_score {
            best_score = score;
            best_x = cx;
        }
    }
    best_x
}

fn write_rounded_bar_path(out: &mut String, x: f64, y: f64, w: f64, h: f64, r_top: f64, r_bot: f64) {
    let cw = w.max(0.5);
    let ch = h.max(0.5);
    let rt = r_top.min(cw / 2.0).min(ch / 2.0);
    let rb = r_bot.min(cw / 2.0).min(ch / 2.0);
    let x2 = x + cw;
    let y2 = y + ch;
    let _ = write!(out, "M{:.2},{:.2} H{:.2}", x + rt, y, x2 - rt);
    if rt > 0.0 {
        let _ = write!(out, " A{:.2},{:.2} 0 0 1 {:.2},{:.2}", rt, rt, x2, y + rt);
    }
    let _ = write!(out, " V{:.2}", y2 - rb);
    if rb > 0.0 {
        let _ = write!(out, " A{:.2},{:.2} 0 0 1 {:.2},{:.2}", rb, rb, x2 - rb, y2);
    }
    let _ = write!(out, " H{:.2}", x + rb);
    if rb > 0.0 {
        let _ = write!(out, " A{:.2},{:.2} 0 0 1 {:.2},{:.2}", rb, rb, x, y2 - rb);
    }
    let _ = write!(out, " V{:.2}", y + rt);
    if rt > 0.0 {
        let _ = write!(out, " A{:.2},{:.2} 0 0 1 {:.2},{:.2}", rt, rt, x + rt, y);
    }
    out.push_str(" Z");
}

fn nut_monotone_spline_path(pts: &[(f64, f64)]) -> String {
    let n = pts.len();
    if n == 0 {
        return String::new();
    }
    if n == 1 {
        return format!("M{:.2},{:.2}", pts[0].0, pts[0].1);
    }
    if n == 2 {
        return format!("M{:.2},{:.2} L{:.2},{:.2}", pts[0].0, pts[0].1, pts[1].0, pts[1].1);
    }
    let mut dx = Vec::with_capacity(n - 1);
    let mut slope = Vec::with_capacity(n - 1);
    for i in 0..(n - 1) {
        let ddx = (pts[i + 1].0 - pts[i].0).max(0.001);
        let ddy = pts[i + 1].1 - pts[i].1;
        dx.push(ddx);
        slope.push(ddy / ddx);
    }
    let mut tangents = vec![0.0_f64; n];
    tangents[0] = slope[0];
    tangents[n - 1] = slope[n - 2];
    for i in 1..(n - 1) {
        if slope[i - 1] * slope[i] <= 0.0 {
            tangents[i] = 0.0;
        } else {
            let w1 = 2.0 * dx[i] + dx[i - 1];
            let w2 = dx[i] + 2.0 * dx[i - 1];
            tangents[i] = (w1 + w2) / (w1 / slope[i - 1] + w2 / slope[i]);
        }
    }
    let mut out = String::with_capacity(n * 42);
    let _ = write!(out, "M{:.2},{:.2}", pts[0].0, pts[0].1);
    for i in 0..(n - 1) {
        let h = dx[i] / 3.0;
        let c1x = pts[i].0 + h;
        let c1y = pts[i].1 + tangents[i] * h;
        let c2x = pts[i + 1].0 - h;
        let c2y = pts[i + 1].1 - tangents[i + 1] * h;
        let _ = write!(
            out,
            " C{:.2},{:.2} {:.2},{:.2} {:.2},{:.2}",
            c1x, c1y, c2x, c2y, pts[i + 1].0, pts[i + 1].1
        );
    }
    out
}

#[inline]
fn val_f64(v: &Value, key: &str, default: f64) -> f64 {
    v.get(key)
        .and_then(|x| x.as_f64())
        .filter(|x| x.is_finite())
        .unwrap_or(default)
}

#[inline]
fn val_str<'a>(v: &'a Value, key: &str) -> &'a str {
    v.get(key).and_then(|x| x.as_str()).unwrap_or("")
}

#[inline]
fn val_bool(v: &Value, key: &str) -> bool {
    v.get(key).and_then(|x| x.as_bool()).unwrap_or(false)
}

// ============================================================================
// 1. Stacked Daily Calories Liquid Glass SVG Chart
// ============================================================================

pub fn nut_stacked_calories_svg(cfg: &Value) -> String {
    let w = js_round(val_f64(cfg, "width", 320.0)).max(250.0);
    let h = js_round(val_f64(cfg, "height", 176.0)).max(148.0);
    let goal = val_f64(cfg, "goal", 0.0);
    let series = cfg.get("series").and_then(|v| v.as_array()).map(Vec::as_slice).unwrap_or(&[]);

    let pad_l = 34.0;
    let pad_r = 8.0;
    let pad_t = 22.0;
    let pad_b = 26.0;
    let plot_w = (w - pad_l - pad_r).max(120.0);
    let plot_h = (h - pad_t - pad_b).max(70.0);
    let base_y = pad_t + plot_h;

    let max_kcal = series
        .iter()
        .map(|d| val_f64(d, "kcal", 0.0))
        .fold(0.0_f64, f64::max);
    let (y_max, mid) = nut_nice_scale(max_kcal, goal);
    let y_of = |val: f64| base_y - (val.max(0.0) / y_max) * plot_h;

    let n = series.len().max(1);
    let slot_w = plot_w / (n as f64);
    let bar_w = (slot_w * if n <= 7 { 0.54 } else if n <= 14 { 0.62 } else { 0.72 }).clamp(5.0, 28.0);
    let sel_idx = series.iter().position(|d| val_bool(d, "selected"));
    let label_idx = nut_pick_label_indices(n, sel_idx);
    let seg_gap: f64 = if n <= 14 { 1.5 } else { 0.8 };
    let bar_r = (bar_w / 2.2).min(6.0);

    let mut out = String::with_capacity(n * 520 + 1200);
    let _ = write!(
        out,
        r##"<svg class="nut-svg" viewBox="0 0 {} {}" role="img" aria-label="Daily calories stacked bar chart"><defs><linearGradient id="nc-cal-pro" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fb7185"/><stop offset="100%" stop-color="#e11d48"/></linearGradient><linearGradient id="nc-cal-carb" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#60a5fa"/><stop offset="100%" stop-color="#2563eb"/></linearGradient><linearGradient id="nc-cal-fat" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fcd34d"/><stop offset="100%" stop-color="#d97706"/></linearGradient><linearGradient id="nc-cal-other" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#94a3b8"/><stop offset="100%" stop-color="#475569"/></linearGradient><linearGradient id="nc-cal-spot" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="rgba(52,211,153,0.16)"/><stop offset="100%" stop-color="rgba(52,211,153,0.02)"/></linearGradient></defs>"##,
        w as i64, h as i64
    );

    for tick in [0.0, mid, y_max] {
        let y = y_of(tick);
        let cls = if tick == 0.0 { "nc-baseline" } else { "nc-grid-line" };
        let lbl = if tick == 0.0 { "0".to_string() } else { nut_fmt_compact(tick) };
        let _ = write!(
            out,
            r##"<line class="{}" x1="{}" y1="{:.1}" x2="{}" y2="{:.1}"/><text class="nc-axis-txt" x="{}" y="{:.1}" text-anchor="end">{}</text>"##,
            cls,
            pad_l as i64,
            y,
            (w - pad_r) as i64,
            y,
            (pad_l - 6.0) as i64,
            y + 3.0,
            lbl
        );
    }

    let mut bar_tops: Vec<(f64, f64)> = Vec::with_capacity(series.len());
    let mut selected_top: Option<(f64, f64, String)> = None;

    for (i, d) in series.iter().enumerate() {
        let cx = pad_l + slot_w * (i as f64 + 0.5);
        let bx = cx - bar_w / 2.0;
        let key = val_str(d, "key");
        let label = val_str(d, "label");
        let d_title = val_str(d, "title");
        let kcal = val_f64(d, "kcal", 0.0).max(0.0);
        let d_goal = val_f64(d, "goal", goal);
        let protein = val_f64(d, "protein", 0.0);
        let carbs = val_f64(d, "carbs", 0.0);
        let fats = val_f64(d, "fats", 0.0);
        let selected = val_bool(d, "selected");

        let safe_key = escape_html(key);
        let title = if kcal > 0.0 {
            format!(
                "{} · {} / {} kcal · {}g P · {}g C · {}g F",
                d_title,
                fmt_us_int(js_round(kcal) as i64),
                fmt_us_int(js_round(d_goal) as i64),
                js_round(protein) as i64,
                js_round(carbs) as i64,
                js_round(fats) as i64
            )
        } else {
            format!("{} · No meals logged", d_title)
        };
        let safe_title = escape_html(&title);

        let _ = write!(
            out,
            r##"<g class="nc-hit" role="button" tabindex="0" aria-label="{}" onclick="selectInsightsDay('{}')"><title>{}</title>"##,
            safe_title, safe_key, safe_title
        );

        if selected {
            let sw_half = (slot_w * 0.44).min(bar_w * 0.85);
            let _ = write!(
                out,
                r##"<rect x="{:.1}" y="{}" width="{:.1}" height="{:.1}" rx="9" fill="url(#nc-cal-spot)"/>"##,
                cx - sw_half,
                pad_t as i64,
                sw_half * 2.0,
                plot_h
            );
        }

        let raw_p = (protein * 4.0).max(0.0);
        let raw_c = (carbs * 4.0).max(0.0);
        let raw_f = (fats * 9.0).max(0.0);
        let raw_sum = raw_p + raw_c + raw_f;

        let mut segs: [(&str, f64); 3] = [("", 0.0); 3];
        let mut seg_len = 0usize;
        if kcal > 0.0 {
            if raw_sum > 0.0 {
                let items = [
                    ("url(#nc-cal-pro)", (raw_p / raw_sum) * kcal),
                    ("url(#nc-cal-carb)", (raw_c / raw_sum) * kcal),
                    ("url(#nc-cal-fat)", (raw_f / raw_sum) * kcal),
                ];
                for (fill, v) in items {
                    if v > 0.5 {
                        segs[seg_len] = (fill, v);
                        seg_len += 1;
                    }
                }
            } else {
                segs[0] = ("url(#nc-cal-other)", kcal);
                seg_len = 1;
            }
        }

        if seg_len > 0 {
            let total_h = (base_y - y_of(kcal)).max(4.0);
            let eff_gap = if seg_len > 1 {
                seg_gap.min((total_h / (seg_len as f64) * 0.25).max(0.0))
            } else {
                0.0
            };
            let usable_h = (total_h - eff_gap * ((seg_len - 1) as f64)).max(2.0);
            let mut seg_heights = [0.0_f64; 3];
            let mut sum_h = 0.0_f64;
            for s_idx in 0..seg_len {
                let h_raw = ((segs[s_idx].1 / kcal) * usable_h).max(1.5_f64.min(usable_h / (seg_len as f64)));
                seg_heights[s_idx] = h_raw;
                sum_h += h_raw;
            }
            if sum_h > usable_h && sum_h > 0.0 {
                let scale_h = usable_h / sum_h;
                for h_slot in seg_heights.iter_mut().take(seg_len) {
                    *h_slot *= scale_h;
                }
            }
            let mut cur_bottom = base_y;
            let mut top_y = base_y;
            for s_idx in 0..seg_len {
                let fill = segs[s_idx].0;
                let seg_h = seg_heights[s_idx];
                let seg_top = cur_bottom - seg_h;
                let is_bot = s_idx == 0;
                let is_top = s_idx == seg_len - 1;
                out.push_str(r##"<path d=""##);
                write_rounded_bar_path(
                    &mut out,
                    bx,
                    seg_top,
                    bar_w,
                    seg_h,
                    if is_top { bar_r } else { 1.5 },
                    if is_bot { bar_r.min(3.0) } else { 1.5 },
                );
                let _ = write!(out, r##"" fill="{}"/>"##, fill);
                if is_top {
                    let _ = write!(
                        out,
                        r##"<line x1="{:.1}" y1="{:.1}" x2="{:.1}" y2="{:.1}" stroke="rgba(255,255,255,0.42)" stroke-width="1" stroke-linecap="round"/>"##,
                        bx + 2.0,
                        seg_top + 1.1,
                        bx + bar_w - 2.0,
                        seg_top + 1.1
                    );
                    top_y = seg_top;
                }
                cur_bottom = seg_top - eff_gap;
            }
            bar_tops.push((cx, top_y));
            if selected && n <= 14 {
                selected_top = Some((cx, top_y, nut_fmt_compact(kcal)));
            }
        } else {
            let _ = write!(
                out,
                r##"<rect x="{:.1}" y="{:.1}" width="{:.1}" height="3" rx="1.5" class="nc-ghost-bar"/>"##,
                bx,
                base_y - 3.0,
                bar_w
            );
        }

        if selected || label_idx.contains(&i) {
            write_day_label_svg(&mut out, cx, base_y, label, selected, pad_l, w, pad_r);
        }
        let _ = write!(
            out,
            r##"<rect x="{:.1}" y="{}" width="{:.1}" height="{:.1}" fill="transparent"/></g>"##,
            pad_l + slot_w * (i as f64),
            pad_t as i64,
            slot_w,
            plot_h + pad_b
        );
    }

    let mut goal_box: Option<(f64, f64, f64, f64)> = None;
    if goal > 0.0 {
        let gy = y_of(goal);
        let pill_text = format!("Goal {}", nut_fmt_compact(goal));
        let pill_w = ((pill_text.len() as f64) * 5.8 + 14.0).max(54.0);
        let pill_h = 16.0;
        let pill_x = nut_pick_goal_pill_x(&bar_tops, gy, pad_l, plot_w, pill_w);
        let pill_y = (gy - pill_h - 3.0).max(2.0);
        goal_box = Some((pill_x - 3.0, pill_x + pill_w + 3.0, pill_y - 2.0, pill_y + pill_h + 2.0));
        let _ = write!(
            out,
            r##"<line class="nc-goal-line" x1="{}" y1="{:.1}" x2="{}" y2="{:.1}"/><rect class="nc-goal-pill-bg" x="{:.1}" y="{:.1}" width="{:.1}" height="16" rx="8"/><text class="nc-goal-pill-txt" x="{:.1}" y="{:.1}" text-anchor="middle">{}</text>"##,
            pad_l as i64,
            gy,
            (w - pad_r) as i64,
            gy,
            pill_x,
            pill_y,
            pill_w,
            pill_x + pill_w / 2.0,
            pill_y + 11.2,
            escape_html(&pill_text)
        );
    }

    if let Some((ix, iy, text)) = selected_top {
        let ty = (iy - 6.0).max(12.0);
        let collides = goal_box.is_some_and(|(x1, x2, y1, y2)| {
            ix >= x1 - 14.0 && ix <= x2 + 14.0 && ty >= y1 - 4.0 && ty <= y2 + 10.0
        });
        if !collides {
            let _ = write!(
                out,
                r##"<text class="nc-val-txt" x="{:.1}" y="{:.1}" text-anchor="middle">{}</text>"##,
                ix,
                ty,
                escape_html(&text)
            );
        }
    }

    out.push_str("</svg>");
    out
}

// ============================================================================
// 2. Single-Metric Liquid Glass Bar Chart (Daily Protein & Steps)
// ============================================================================

pub fn nut_single_metric_bar_svg(cfg: &Value) -> String {
    let w = js_round(val_f64(cfg, "width", 320.0)).max(250.0);
    let h = js_round(val_f64(cfg, "height", 168.0)).max(142.0);
    let goal = val_f64(cfg, "goal", 0.0);
    let px = val_str(cfg, "idPrefix");
    let goal_text = val_str(cfg, "goalText");
    let theme = val_str(cfg, "theme");
    let unit_suffix = val_str(cfg, "unitSuffix");
    let items = cfg.get("items").and_then(|v| v.as_array()).map(Vec::as_slice).unwrap_or(&[]);

    let pad_l = 34.0;
    let pad_r = 8.0;
    let pad_t = 22.0;
    let pad_b = 26.0;
    let plot_w = (w - pad_l - pad_r).max(120.0);
    let plot_h = (h - pad_t - pad_b).max(68.0);
    let base_y = pad_t + plot_h;

    let max_val = items
        .iter()
        .map(|d| val_f64(d, "value", 0.0))
        .fold(0.0_f64, f64::max);
    let (y_max, mid) = nut_nice_scale(max_val, goal);
    let y_of = |val: f64| base_y - (val.max(0.0) / y_max) * plot_h;

    let n = items.len().max(1);
    let slot_w = plot_w / (n as f64);
    let bar_w = (slot_w * if n <= 7 { 0.54 } else if n <= 14 { 0.62 } else { 0.72 }).clamp(5.0, 28.0);
    let bar_r = (bar_w / 2.1).min(7.0);
    let sel_idx = items.iter().position(|d| val_bool(d, "selected"));
    let label_idx = nut_pick_label_indices(n, sel_idx);
    let is_pro = theme == "protein";

    let mut out = String::with_capacity(n * 420 + 1100);
    let _ = write!(
        out,
        r##"<svg class="nut-svg" viewBox="0 0 {} {}" role="img" aria-label="{} daily bar chart"><defs>"##,
        w as i64,
        h as i64,
        escape_html(theme)
    );
    if is_pro {
        let _ = write!(
            out,
            r##"<linearGradient id="{px}-hit" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fb7185"/><stop offset="100%" stop-color="#e11d48"/></linearGradient><linearGradient id="{px}-low" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="rgba(251,113,133,0.44)"/><stop offset="100%" stop-color="rgba(225,29,72,0.18)"/></linearGradient><linearGradient id="{px}-spot" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="rgba(251,113,133,0.16)"/><stop offset="100%" stop-color="rgba(251,113,133,0.02)"/></linearGradient>"##
        );
    } else {
        let _ = write!(
            out,
            r##"<linearGradient id="{px}-hit" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#34d399"/><stop offset="55%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#0284c7"/></linearGradient><linearGradient id="{px}-low" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="rgba(56,189,248,0.52)"/><stop offset="100%" stop-color="rgba(2,132,199,0.22)"/></linearGradient><linearGradient id="{px}-spot" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="rgba(56,189,248,0.16)"/><stop offset="100%" stop-color="rgba(56,189,248,0.02)"/></linearGradient>"##
        );
    }
    out.push_str("</defs>");

    for tick in [0.0, mid, y_max] {
        let y = y_of(tick);
        let cls = if tick == 0.0 { "nc-baseline" } else { "nc-grid-line" };
        let lbl = if tick == 0.0 { "0".to_string() } else { nut_fmt_compact(tick) };
        let _ = write!(
            out,
            r##"<line class="{}" x1="{}" y1="{:.1}" x2="{}" y2="{:.1}"/><text class="nc-axis-txt" x="{}" y="{:.1}" text-anchor="end">{}</text>"##,
            cls,
            pad_l as i64,
            y,
            (w - pad_r) as i64,
            y,
            (pad_l - 6.0) as i64,
            y + 3.0,
            lbl
        );
    }

    let dot_color = if is_pro { "#fda4af" } else { "#6ee7b7" };
    let low_rim = if is_pro {
        "rgba(251,113,133,0.58)"
    } else {
        "rgba(56,189,248,0.58)"
    };
    let mut bar_tops: Vec<(f64, f64)> = Vec::with_capacity(items.len());
    let mut selected_top: Option<(f64, f64, String)> = None;

    for (i, item) in items.iter().enumerate() {
        let cx = pad_l + slot_w * (i as f64 + 0.5);
        let bx = cx - bar_w / 2.0;
        let safe_key = escape_html(val_str(item, "key"));
        let safe_title = escape_html(val_str(item, "title"));
        let label = val_str(item, "label");
        let val = val_f64(item, "value", 0.0);
        let hit_goal = val_bool(item, "hitGoal");
        let selected = val_bool(item, "selected");

        let _ = write!(
            out,
            r##"<g class="nc-hit" role="button" tabindex="0" aria-label="{}" onclick="selectInsightsDay('{}')"><title>{}</title>"##,
            safe_title, safe_key, safe_title
        );

        if selected {
            let sw_half = (slot_w * 0.44).min(bar_w * 0.85);
            let _ = write!(
                out,
                r##"<rect x="{:.1}" y="{}" width="{:.1}" height="{:.1}" rx="9" fill="url(#{}-spot)"/>"##,
                cx - sw_half,
                pad_t as i64,
                sw_half * 2.0,
                plot_h,
                px
            );
        }

        if val > 0.0 {
            let bh = (base_y - y_of(val)).max(4.0);
            let top_y = base_y - bh;
            out.push_str(r##"<path d=""##);
            write_rounded_bar_path(&mut out, bx, top_y, bar_w, bh, bar_r, bar_r.min(3.0));
            if hit_goal {
                let _ = write!(out, r##"" fill="url(#{}-hit)"/>"##, px);
            } else {
                let _ = write!(
                    out,
                    r##"" fill="url(#{}-low)" stroke="{}" stroke-width="0.9"/>"##,
                    px, low_rim
                );
            }
            let rim_stroke = if hit_goal {
                "rgba(255,255,255,0.42)"
            } else {
                low_rim
            };
            let _ = write!(
                out,
                r##"<line x1="{:.1}" y1="{:.1}" x2="{:.1}" y2="{:.1}" stroke="{}" stroke-width="1" stroke-linecap="round"/>"##,
                bx + 2.2,
                top_y + 1.2,
                bx + bar_w - 2.2,
                top_y + 1.2,
                rim_stroke
            );
            if hit_goal && n <= 14 && !selected {
                let _ = write!(
                    out,
                    r##"<circle cx="{:.1}" cy="{:.1}" r="2.2" fill="{}"/>"##,
                    cx,
                    (top_y - 6.0).max(pad_t - 5.0),
                    dot_color
                );
            }
            bar_tops.push((cx, top_y));
            if selected && n <= 14 {
                let v_text = if theme == "steps" {
                    nut_fmt_compact(val)
                } else {
                    format!("{}{}", js_round(val) as i64, unit_suffix)
                };
                selected_top = Some((cx, top_y, v_text));
            }
        } else {
            let _ = write!(
                out,
                r##"<rect x="{:.1}" y="{:.1}" width="{:.1}" height="3" rx="1.5" class="nc-ghost-bar"/>"##,
                bx,
                base_y - 3.0,
                bar_w
            );
        }

        if selected || label_idx.contains(&i) {
            write_day_label_svg(&mut out, cx, base_y, label, selected, pad_l, w, pad_r);
        }
        let _ = write!(
            out,
            r##"<rect x="{:.1}" y="{}" width="{:.1}" height="{:.1}" fill="transparent"/></g>"##,
            pad_l + slot_w * (i as f64),
            pad_t as i64,
            slot_w,
            plot_h + pad_b
        );
    }

    let mut goal_box: Option<(f64, f64, f64, f64)> = None;
    if goal > 0.0 {
        let gy = y_of(goal);
        let pill_w = ((goal_text.chars().count() as f64) * 5.8 + 14.0).max(54.0);
        let pill_h = 16.0;
        let pill_x = nut_pick_goal_pill_x(&bar_tops, gy, pad_l, plot_w, pill_w);
        let pill_y = (gy - pill_h - 3.0).max(2.0);
        goal_box = Some((pill_x - 3.0, pill_x + pill_w + 3.0, pill_y - 2.0, pill_y + pill_h + 2.0));
        let _ = write!(
            out,
            r##"<line class="nc-goal-line" x1="{}" y1="{:.1}" x2="{}" y2="{:.1}"/><rect class="nc-goal-pill-bg" x="{:.1}" y="{:.1}" width="{:.1}" height="16" rx="8"/><text class="nc-goal-pill-txt" x="{:.1}" y="{:.1}" text-anchor="middle">{}</text>"##,
            pad_l as i64,
            gy,
            (w - pad_r) as i64,
            gy,
            pill_x,
            pill_y,
            pill_w,
            pill_x + pill_w / 2.0,
            pill_y + 11.2,
            escape_html(goal_text)
        );
    }

    if let Some((ix, iy, text)) = selected_top {
        let ty = (iy - 6.0).max(12.0);
        let collides = goal_box.is_some_and(|(x1, x2, y1, y2)| {
            ix >= x1 - 14.0 && ix <= x2 + 14.0 && ty >= y1 - 4.0 && ty <= y2 + 10.0
        });
        if !collides {
            let _ = write!(
                out,
                r##"<text class="nc-val-txt" x="{:.1}" y="{:.1}" text-anchor="middle">{}</text>"##,
                ix,
                ty,
                escape_html(&text)
            );
        }
    }

    out.push_str("</svg>");
    out
}

// ============================================================================
// 3. Adaptive Burn Monotone Cubic Bézier Spline Chart
// ============================================================================

pub fn nut_adaptive_burn_spline_svg(cfg: &Value) -> String {
    let w = js_round(val_f64(cfg, "width", 320.0)).max(250.0);
    let h = js_round(val_f64(cfg, "height", 172.0)).max(150.0);
    let baseline = val_f64(cfg, "baselineTdee", 0.0);
    let points = cfg.get("points").and_then(|v| v.as_array()).map(Vec::as_slice).unwrap_or(&[]);

    let pad_l = 36.0;
    let pad_r = 12.0;
    let pad_t = 22.0;
    let pad_b = 26.0;
    let plot_w = (w - pad_l - pad_r).max(120.0);
    let plot_h = (h - pad_t - pad_b).max(70.0);
    let base_y = pad_t + plot_h;

    let mut raw_min = f64::INFINITY;
    let mut raw_max = f64::NEG_INFINITY;
    for p in points {
        let b = val_f64(p, "burn", 0.0);
        if b > 0.0 {
            raw_min = raw_min.min(b);
            raw_max = raw_max.max(b);
        }
        if let Some(iv) = p.get("intake").and_then(|x| x.as_f64()) {
            if iv.is_finite() && iv > 0.0 {
                raw_min = raw_min.min(iv);
                raw_max = raw_max.max(iv);
            }
        }
    }
    if baseline > 0.0 {
        raw_min = raw_min.min(baseline);
        raw_max = raw_max.max(baseline);
    }
    if !raw_min.is_finite() {
        raw_min = 1500.0;
        raw_max = 2800.0;
    }
    let span = (raw_max - raw_min).max(300.0);
    let y_min = (((raw_min - span * 0.18) / 100.0).floor() * 100.0).max(0.0);
    let y_max = ((raw_max + span * 0.22) / 100.0).ceil() * 100.0;
    let y_mid = js_round((y_min + y_max) / 2.0);
    let y_span = (y_max - y_min).max(1.0);
    let y_of = |val: f64| base_y - ((val.clamp(y_min, y_max) - y_min) / y_span) * plot_h;

    let n = points.len().max(1);
    let x_of = |i: usize| {
        if n == 1 {
            pad_l + plot_w / 2.0
        } else {
            pad_l + ((i as f64) / ((n - 1) as f64)) * plot_w
        }
    };
    let sel_idx = points.iter().position(|p| val_bool(p, "selected"));
    let label_idx = nut_pick_label_indices(n, sel_idx);

    let mut burn_coords: Vec<(f64, f64)> = Vec::with_capacity(points.len());
    let mut intake_coords: Vec<(f64, f64)> = Vec::with_capacity(points.len());
    for (i, p) in points.iter().enumerate() {
        let cx = x_of(i);
        let burn = val_f64(p, "burn", 0.0);
        if burn > 0.0 {
            burn_coords.push((cx, y_of(burn)));
        }
        if let Some(iv) = p.get("intake").and_then(|x| x.as_f64()) {
            if iv.is_finite() && iv > 0.0 {
                intake_coords.push((cx, y_of(iv)));
            }
        }
    }

    let burn_curve = nut_monotone_spline_path(&burn_coords);
    let area_d = if burn_coords.len() >= 2 {
        format!(
            "{} L{:.2},{:.2} L{:.2},{:.2} Z",
            burn_curve,
            burn_coords[burn_coords.len() - 1].0,
            base_y,
            burn_coords[0].0,
            base_y
        )
    } else {
        String::new()
    };
    let intake_curve = if intake_coords.len() >= 2 {
        nut_monotone_spline_path(&intake_coords)
    } else {
        String::new()
    };

    let mut out = String::with_capacity(n * 420 + 1600);
    let _ = write!(
        out,
        r##"<svg class="nut-svg" viewBox="0 0 {} {}" role="img" aria-label="Daily calorie burn trend chart"><defs><linearGradient id="nc-tdee-stroke" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#fcd34d"/><stop offset="55%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#fb923c"/></linearGradient><linearGradient id="nc-tdee-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="rgba(251,191,36,0.28)"/><stop offset="65%" stop-color="rgba(245,158,11,0.07)"/><stop offset="100%" stop-color="rgba(245,158,11,0)"/></linearGradient><linearGradient id="nc-tdee-spot" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="rgba(251,191,36,0.18)"/><stop offset="100%" stop-color="rgba(251,191,36,0.01)"/></linearGradient></defs>"##,
        w as i64, h as i64
    );

    for tick in [y_min, y_mid, y_max] {
        let y = y_of(tick);
        let cls = if tick == y_min { "nc-baseline" } else { "nc-grid-line" };
        let _ = write!(
            out,
            r##"<line class="{}" x1="{}" y1="{:.1}" x2="{}" y2="{:.1}"/><text class="nc-axis-txt" x="{}" y="{:.1}" text-anchor="end">{}</text>"##,
            cls,
            pad_l as i64,
            y,
            (w - pad_r) as i64,
            y,
            (pad_l - 6.0) as i64,
            y + 3.0,
            nut_fmt_compact(tick)
        );
    }

    if !area_d.is_empty() {
        let _ = write!(out, r##"<path d="{}" fill="url(#nc-tdee-area)"/>"##, area_d);
    }

    if baseline > 0.0 {
        let gy = y_of(baseline);
        let pill_text = format!("Profile {}", nut_fmt_compact(baseline));
        let pill_w = ((pill_text.len() as f64) * 5.6 + 14.0).max(66.0);
        let pill_h = 16.0;
        let pill_x = nut_pick_goal_pill_x(&burn_coords, gy, pad_l, plot_w, pill_w);
        let pill_y = (gy - pill_h - 3.0).max(2.0);
        let _ = write!(
            out,
            r##"<line class="nc-goal-line" x1="{}" y1="{:.1}" x2="{}" y2="{:.1}"/><rect class="nc-goal-pill-bg" x="{:.1}" y="{:.1}" width="{:.1}" height="16" rx="8"/><text class="nc-goal-pill-txt" x="{:.1}" y="{:.1}" text-anchor="middle">{}</text>"##,
            pad_l as i64,
            gy,
            (w - pad_r) as i64,
            gy,
            pill_x,
            pill_y,
            pill_w,
            pill_x + pill_w / 2.0,
            pill_y + 11.2,
            escape_html(&pill_text)
        );
    }

    let mut stems = String::with_capacity(n * 110);
    let mut dots = String::with_capacity(n * 120);
    let mut hits = String::with_capacity(n * 220);
    let slot_w = plot_w / (n as f64);

    for (i, p) in points.iter().enumerate() {
        let cx = x_of(i);
        let burn = val_f64(p, "burn", 0.0);
        let by = y_of(burn);
        let intake_opt = p
            .get("intake")
            .and_then(|x| x.as_f64())
            .filter(|&x| x.is_finite() && x > 0.0);
        let selected = val_bool(p, "selected");
        let safe_key = escape_html(val_str(p, "key"));
        let full_date = val_str(p, "fullDate");
        let label = val_str(p, "label");

        let title = if let Some(iv) = intake_opt {
            format!(
                "{} · Burn {} kcal · Eaten {} kcal",
                full_date,
                fmt_us_int(js_round(burn) as i64),
                fmt_us_int(js_round(iv) as i64)
            )
        } else {
            format!("{} · Burn {} kcal", full_date, fmt_us_int(js_round(burn) as i64))
        };
        let safe_title = escape_html(&title);

        if selected {
            let _ = write!(
                stems,
                r##"<rect x="{:.1}" y="{}" width="20" height="{:.1}" rx="10" fill="url(#nc-tdee-spot)"/><line x1="{:.1}" y1="{}" x2="{:.1}" y2="{:.1}" stroke="rgba(251,191,36,0.34)" stroke-width="1" stroke-dasharray="2 3"/>"##,
                cx - 10.0,
                pad_t as i64,
                plot_h,
                cx,
                pad_t as i64,
                cx,
                base_y
            );
        }

        if let Some(iv) = intake_opt {
            let iy = y_of(iv);
            let is_def = iv <= burn;
            if burn > 0.0 {
                let _ = write!(
                    stems,
                    r##"<line x1="{:.1}" y1="{:.1}" x2="{:.1}" y2="{:.1}" stroke="{}" stroke-width="{}" stroke-linecap="round"/>"##,
                    cx,
                    by,
                    cx,
                    iy,
                    if is_def { "rgba(52,211,153,0.34)" } else { "rgba(251,113,133,0.38)" },
                    if selected { "2" } else { "1.25" }
                );
            }
            let _ = write!(
                dots,
                r##"<circle cx="{:.1}" cy="{:.1}" r="{}" class="nc-dot-core" stroke="#34d399" stroke-width="{}"/>"##,
                cx,
                iy,
                if selected { "4.8" } else { "3.6" },
                if selected { "2.4" } else { "1.9" }
            );
        }

        if burn > 0.0 && (selected || n <= 10) {
            let _ = write!(
                dots,
                r##"<circle cx="{:.1}" cy="{:.1}" r="{}" fill="#fbbf24" stroke="{}" stroke-width="{}"/>"##,
                cx,
                by,
                if selected { "4.5" } else { "2.6" },
                if selected { "#ffffff" } else { "rgba(15,23,42,0.7)" },
                if selected { "1.8" } else { "1" }
            );
        }

        let hit_x = if n == 1 { pad_l } else { (cx - slot_w / 2.0).max(pad_l) };
        let hit_w = if n == 1 {
            plot_w
        } else {
            slot_w.min(w - pad_r - hit_x).max(12.0)
        };
        let _ = write!(
            hits,
            r##"<g class="nc-hit" role="button" tabindex="0" aria-label="{}" onclick="selectInsightsDay('{}')"><title>{}</title>"##,
            safe_title, safe_key, safe_title
        );
        if selected || label_idx.contains(&i) {
            write_day_label_svg(&mut hits, cx, base_y, label, selected, pad_l, w, pad_r);
        }
        let _ = write!(
            hits,
            r##"<rect x="{:.1}" y="{}" width="{:.1}" height="{:.1}" fill="transparent"/></g>"##,
            hit_x,
            pad_t as i64,
            hit_w,
            plot_h + pad_b
        );
    }

    out.push_str(&stems);
    if !intake_curve.is_empty() {
        let _ = write!(
            out,
            r##"<path d="{}" fill="none" stroke="rgba(52,211,153,0.52)" stroke-width="1.6" stroke-dasharray="3 3" stroke-linecap="round"/>"##,
            intake_curve
        );
    }
    let _ = write!(
        out,
        r##"<path d="{}" fill="none" stroke="url(#nc-tdee-stroke)" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>"##,
        burn_curve
    );
    out.push_str(&dots);
    out.push_str(&hits);
    out.push_str("</svg>");
    out
}

// ============================================================================
// 4. Eaten vs Burned Paired Twin Capsule Chart
// ============================================================================

pub fn nut_paired_balance_svg(cfg: &Value) -> String {
    let w = js_round(val_f64(cfg, "width", 320.0)).max(250.0);
    let h = js_round(val_f64(cfg, "height", 174.0)).max(150.0);
    let today_key = val_str(cfg, "todayKey");
    let series = cfg.get("series").and_then(|v| v.as_array()).map(Vec::as_slice).unwrap_or(&[]);

    let pad_l = 34.0;
    let pad_r = 8.0;
    let pad_t = 22.0;
    let pad_b = 26.0;
    let plot_w = (w - pad_l - pad_r).max(120.0);
    let plot_h = (h - pad_t - pad_b).max(70.0);
    let base_y = pad_t + plot_h;

    let mut max_val = 0.0_f64;
    let mut rows: Vec<(i64, i64, bool)> = Vec::with_capacity(series.len());
    for d in series {
        let key = val_str(d, "key");
        let pending = !today_key.is_empty() && key >= today_key;
        let burned_raw = val_f64(d, "burned", 0.0);
        let eaten = if !pending && burned_raw > 0.0 {
            js_round(val_f64(d, "kcal", 0.0).max(0.0)) as i64
        } else {
            0
        };
        let burned = if !pending && burned_raw > 0.0 {
            js_round(burned_raw) as i64
        } else {
            0
        };
        if eaten > 0 && burned > 0 {
            max_val = max_val.max(eaten as f64).max(burned as f64);
        }
        rows.push((eaten, burned, pending));
    }

    let (y_max, mid) = nut_nice_scale(max_val, 0.0);
    let y_of = |val: f64| base_y - (val.max(0.0) / y_max) * plot_h;

    let n = series.len().max(1);
    let slot_w = plot_w / (n as f64);
    let pair_gap = if n <= 10 { 2.5 } else { 1.2 };
    let single_w = ((slot_w * if n <= 7 { 0.68 } else { 0.74 } - pair_gap) / 2.0).clamp(3.0, 14.0);
    let bar_r = (single_w / 2.0).min(5.0);
    let sel_idx = series.iter().position(|d| val_bool(d, "selected"));
    let label_idx = nut_pick_label_indices(n, sel_idx);

    let mut out = String::with_capacity(n * 480 + 1100);
    let _ = write!(
        out,
        r##"<svg class="nut-svg" viewBox="0 0 {} {}" role="img" aria-label="Calories eaten versus burned chart"><defs><linearGradient id="nc-bal-eat" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#34d399"/><stop offset="100%" stop-color="#059669"/></linearGradient><linearGradient id="nc-bal-burn" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fb923c"/><stop offset="100%" stop-color="#ea580c"/></linearGradient><linearGradient id="nc-bal-spot" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="rgba(255,255,255,0.11)"/><stop offset="100%" stop-color="rgba(255,255,255,0.01)"/></linearGradient></defs>"##,
        w as i64, h as i64
    );

    for tick in [0.0, mid, y_max] {
        let y = y_of(tick);
        let cls = if tick == 0.0 { "nc-baseline" } else { "nc-grid-line" };
        let lbl = if tick == 0.0 { "0".to_string() } else { nut_fmt_compact(tick) };
        let _ = write!(
            out,
            r##"<line class="{}" x1="{}" y1="{:.1}" x2="{}" y2="{:.1}"/><text class="nc-axis-txt" x="{}" y="{:.1}" text-anchor="end">{}</text>"##,
            cls,
            pad_l as i64,
            y,
            (w - pad_r) as i64,
            y,
            (pad_l - 6.0) as i64,
            y + 3.0,
            lbl
        );
    }

    for (i, d) in series.iter().enumerate() {
        let (eaten, burned, pending) = rows[i];
        let cx = pad_l + slot_w * (i as f64 + 0.5);
        let total_pair_w = single_w * 2.0 + pair_gap;
        let x1 = cx - total_pair_w / 2.0;
        let x2 = x1 + single_w + pair_gap;
        let safe_key = escape_html(val_str(d, "key"));
        let d_title = val_str(d, "title");
        let label = val_str(d, "label");
        let selected = val_bool(d, "selected");
        let diff = eaten - burned;

        let title = if eaten > 0 && burned > 0 {
            let net_str = if diff == 0 {
                "0".to_string()
            } else {
                format!("{}{}", if diff > 0 { "+" } else { "−" }, fmt_us_int(diff.abs()))
            };
            format!(
                "{} · Eaten {} kcal · Burned {} kcal · Net {} kcal",
                d_title,
                fmt_us_int(eaten),
                fmt_us_int(burned),
                net_str
            )
        } else if pending {
            format!("{} · Today in progress", d_title)
        } else if burned > 0 && eaten == 0 {
            format!("{} · No meals logged", d_title)
        } else {
            format!("{} · No burn data", d_title)
        };
        let safe_title = escape_html(&title);

        let _ = write!(
            out,
            r##"<g class="nc-hit" role="button" tabindex="0" aria-label="{}" onclick="selectInsightsDay('{}')"><title>{}</title>"##,
            safe_title, safe_key, safe_title
        );

        if selected {
            let sw_half = (slot_w * 0.46).min(total_pair_w * 0.66);
            let _ = write!(
                out,
                r##"<rect x="{:.1}" y="{}" width="{:.1}" height="{:.1}" rx="9" fill="url(#nc-bal-spot)"/>"##,
                cx - sw_half,
                pad_t as i64,
                sw_half * 2.0,
                plot_h
            );
        }

        if eaten > 0 && burned > 0 {
            let h1 = (base_y - y_of(eaten as f64)).max(4.0);
            let y1 = base_y - h1;
            let h2 = (base_y - y_of(burned as f64)).max(4.0);
            let y2 = base_y - h2;
            out.push_str(r##"<path d=""##);
            write_rounded_bar_path(&mut out, x1, y1, single_w, h1, bar_r, 2.0);
            let _ = write!(
                out,
                r##"" fill="url(#nc-bal-eat)"/><line x1="{:.1}" y1="{:.1}" x2="{:.1}" y2="{:.1}" stroke="rgba(255,255,255,0.4)" stroke-width="0.9" stroke-linecap="round"/><path d=""##,
                x1 + 1.5,
                y1 + 1.0,
                x1 + single_w - 1.5,
                y1 + 1.0
            );
            write_rounded_bar_path(&mut out, x2, y2, single_w, h2, bar_r, 2.0);
            let _ = write!(
                out,
                r##"" fill="url(#nc-bal-burn)"/><line x1="{:.1}" y1="{:.1}" x2="{:.1}" y2="{:.1}" stroke="rgba(255,255,255,0.4)" stroke-width="0.9" stroke-linecap="round"/>"##,
                x2 + 1.5,
                y2 + 1.0,
                x2 + single_w - 1.5,
                y2 + 1.0
            );
            if n <= 8 {
                let top_y = y1.min(y2);
                let abs_d = diff.abs();
                let delta_str = if diff == 0 {
                    "0".to_string()
                } else if abs_d >= 1000 {
                    format!("{}{}", if diff > 0 { "+" } else { "−" }, nut_fmt_compact(abs_d as f64))
                } else {
                    format!("{}{}", if diff > 0 { "+" } else { "−" }, abs_d)
                };
                let _ = write!(
                    out,
                    r##"<text class="nc-delta-txt {}" x="{:.1}" y="{:.1}" text-anchor="middle">{}</text>"##,
                    if diff <= 0 { "is-def" } else { "is-sur" },
                    cx,
                    (top_y - 6.0).max(12.0),
                    delta_str
                );
            }
        } else if pending {
            let ghost_h = js_round(plot_h * 0.42);
            let gy = base_y - ghost_h;
            let _ = write!(
                out,
                r##"<rect x="{:.1}" y="{:.1}" width="{:.1}" height="{}" rx="5" class="nc-ghost-bar"/>"##,
                x1, gy, total_pair_w, ghost_h as i64
            );
            if n <= 8 {
                let _ = write!(
                    out,
                    r##"<text class="nc-axis-txt" x="{:.1}" y="{:.1}" text-anchor="middle">live</text>"##,
                    cx,
                    gy - 5.0
                );
            }
        } else {
            let _ = write!(
                out,
                r##"<rect x="{:.1}" y="{:.1}" width="{:.1}" height="3" rx="1.5" class="nc-ghost-bar"/>"##,
                x1,
                base_y - 3.0,
                total_pair_w
            );
        }

        if selected || label_idx.contains(&i) {
            write_day_label_svg(&mut out, cx, base_y, label, selected, pad_l, w, pad_r);
        }
        let _ = write!(
            out,
            r##"<rect x="{:.1}" y="{}" width="{:.1}" height="{:.1}" fill="transparent"/></g>"##,
            pad_l + slot_w * (i as f64),
            pad_t as i64,
            slot_w,
            plot_h + pad_b
        );
    }

    out.push_str("</svg>");
    out
}

// ============================================================================
// 5. Sculpted 118x118 Liquid Glass Macro Balance Ring Gauge SVG
// ============================================================================

pub fn nut_macro_donut_svg(kcal_p: f64, kcal_c: f64, kcal_f: f64, avg_daily_kcal: f64) -> String {
    let size = 118.0_f64;
    let cx = size / 2.0;
    let cy = size / 2.0;
    let r = 45.0_f64;
    let sw = 12.5_f64;
    let circ = 2.0 * std::f64::consts::PI * r;
    let kp = if kcal_p.is_finite() { kcal_p.max(0.0) } else { 0.0 };
    let kc = if kcal_c.is_finite() { kcal_c.max(0.0) } else { 0.0 };
    let kf = if kcal_f.is_finite() { kcal_f.max(0.0) } else { 0.0 };
    let total = kp + kc + kf;

    let mut out = String::with_capacity(1400);
    let _ = write!(
        out,
        r##"<svg class="nut-svg" viewBox="0 0 118 118" role="img" aria-label="Macro split donut chart"><defs><linearGradient id="nc-dn-pro" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fb7185"/><stop offset="100%" stop-color="#e11d48"/></linearGradient><linearGradient id="nc-dn-carb" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#60a5fa"/><stop offset="100%" stop-color="#2563eb"/></linearGradient><linearGradient id="nc-dn-fat" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fcd34d"/><stop offset="100%" stop-color="#d97706"/></linearGradient></defs><circle cx="59" cy="59" r="45" fill="none" stroke="rgba(148,163,184,0.14)" stroke-width="12.5"/><circle cx="59" cy="59" r="34.75" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="1"/>"##
    );

    if total > 0.0 {
        let mut parts: [(&str, f64); 3] = [("", 0.0); 3];
        let mut plen = 0usize;
        for (stroke, val) in [
            ("url(#nc-dn-pro)", kp),
            ("url(#nc-dn-carb)", kc),
            ("url(#nc-dn-fat)", kf),
        ] {
            if val > 0.0 {
                parts[plen] = (stroke, val);
                plen += 1;
            }
        }
        let min_arc = parts[..plen]
            .iter()
            .map(|&(_, v)| (v / total) * circ)
            .fold(f64::INFINITY, f64::min);
        let gap_px = if plen > 1 {
            15.0_f64.min((min_arc * 0.65).max(0.0))
        } else {
            0.0
        };
        let mut offset_px = 0.0_f64;
        for i in 0..plen {
            let (stroke, val) = parts[i];
            let frac = val / total;
            let raw_arc = frac * circ;
            let seg_len = (raw_arc - gap_px).max(1.5).min((raw_arc - 0.5).max(1.0));
            let _ = write!(
                out,
                r##"<circle cx="{}" cy="{}" r="{}" fill="none" stroke="{}" stroke-width="{}" stroke-linecap="round" stroke-dasharray="{:.2} {:.2}" stroke-dashoffset="{:.2}" transform="rotate(-90 {} {})"/>"##,
                cx,
                cy,
                r,
                stroke,
                sw,
                seg_len,
                (circ - seg_len).max(0.0),
                -offset_px,
                cx,
                cy
            );
            offset_px += raw_arc;
        }
    }

    let kcal_display = if avg_daily_kcal.is_finite() && avg_daily_kcal > 0.0 {
        fmt_us_int(js_round(avg_daily_kcal) as i64)
    } else {
        "—".to_string()
    };
    let _ = write!(
        out,
        r##"<text x="59" y="58" text-anchor="middle" style="font-size:17px;font-weight:800;fill:var(--text);font-variant-numeric:tabular-nums;letter-spacing:-0.03em">{}</text><text x="59" y="72" text-anchor="middle" style="font-size:9px;font-weight:700;fill:var(--muted);text-transform:uppercase;letter-spacing:0.06em">kcal / day</text></svg>"##,
        escape_html(&kcal_display)
    );
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn renders_all_five_liquid_glass_nutrition_svgs() {
        let cal_cfg = json!({
            "width": 340,
            "height": 176,
            "goal": 2200,
            "series": [
                {"key": "2026-10-01", "label": "Thu", "title": "Thu Oct 1", "kcal": 2100, "goal": 2200, "protein": 160, "carbs": 210, "fats": 65, "selected": false},
                {"key": "2026-10-02", "label": "Fri", "title": "Fri Oct 2", "kcal": 2250, "goal": 2200, "protein": 175, "carbs": 220, "fats": 70, "selected": true}
            ]
        });
        let cal_svg = nut_stacked_calories_svg(&cal_cfg);
        assert!(cal_svg.starts_with("<svg class=\"nut-svg\""));
        assert!(cal_svg.contains("nc-cal-pro"));
        assert!(cal_svg.contains("Goal 2.2k"));

        let pro_cfg = json!({
            "idPrefix": "nc-pro",
            "width": 340,
            "height": 168,
            "goal": 165,
            "goalText": "165g target",
            "theme": "protein",
            "unitSuffix": "g",
            "items": [
                {"key": "2026-10-01", "label": "Thu", "title": "Thu · 172g", "value": 172, "hitGoal": true, "selected": true}
            ]
        });
        let pro_svg = nut_single_metric_bar_svg(&pro_cfg);
        assert!(pro_svg.contains("nc-pro-hit"));
        assert!(pro_svg.contains("165g target"));

        let burn_cfg = json!({
            "width": 340,
            "height": 172,
            "baselineTdee": 2450,
            "points": [
                {"key": "2026-10-01", "label": "Thu", "fullDate": "Oct 1", "burn": 2520, "intake": 2100, "selected": false},
                {"key": "2026-10-02", "label": "Fri", "fullDate": "Oct 2", "burn": 2490, "intake": 2250, "selected": true},
                {"key": "2026-10-03", "label": "Sat", "fullDate": "Oct 3", "burn": 2540, "intake": null, "selected": false}
            ]
        });
        let burn_svg = nut_adaptive_burn_spline_svg(&burn_cfg);
        assert!(burn_svg.contains("nc-tdee-stroke"));
        assert!(burn_svg.contains("Profile 2.5k"));

        let bal_cfg = json!({
            "width": 340,
            "height": 174,
            "todayKey": "2026-10-03",
            "series": [
                {"key": "2026-10-02", "label": "Fri", "title": "Fri", "kcal": 2100, "burned": 2500, "selected": true},
                {"key": "2026-10-03", "label": "Sat", "title": "Sat", "kcal": 900, "burned": 1200, "selected": false}
            ]
        });
        let bal_svg = nut_paired_balance_svg(&bal_cfg);
        assert!(bal_svg.contains("nc-bal-eat"));
        assert!(bal_svg.contains(">live<"));

        let donut = nut_macro_donut_svg(680.0, 880.0, 540.0, 2100.0);
        assert!(donut.contains("2,100"));
        assert!(donut.contains("nc-dn-pro"));
    }
}
