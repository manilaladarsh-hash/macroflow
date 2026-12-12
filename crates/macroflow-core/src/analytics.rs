use crate::nutrition::{escape_html, js_round};
use crate::types::{
    BarChartBar, BarChartConfig, ChartSegment, DonutPart, LineChartConfig, MacroDayInput,
    PairBarChartConfig, PairBarItem, WeightPointInput, WeeklyReportRowInput, WeeklyReportSummary,
};

fn days_in_month(y: i64, m: i64) -> i64 {
    match m {
        1 | 3 | 5 | 7 | 8 | 10 | 12 => 31,
        4 | 6 | 9 | 11 => 30,
        2 if (y % 4 == 0 && y % 100 != 0) || y % 400 == 0 => 29,
        2 => 28,
        _ => 0,
    }
}

pub fn parse_ymd_to_days(ymd: &str) -> Option<i64> {
    let parts: Vec<&str> = ymd.trim().split('-').collect();
    if parts.len() != 3 {
        return None;
    }
    if parts[0].len() != 4 || parts[1].len() > 2 || parts[2].len() > 2 {
        return None;
    }
    let y: i64 = parts[0].parse().ok()?;
    let m: i64 = parts[1].parse().ok()?;
    let d: i64 = parts[2].parse().ok()?;
    if !(1900..=2200).contains(&y) || !(1..=12).contains(&m) || d < 1 || d > days_in_month(y, m) {
        return None;
    }
    // Howard Hinnant's civil_from_days / days_from_civil algorithm
    let y_adj = y - if m <= 2 { 1 } else { 0 };
    let era = if y_adj >= 0 { y_adj } else { y_adj - 399 } / 400;
    let yoe = y_adj - era * 400;
    let doy = (153 * (m + if m > 2 { -3 } else { 9 }) + 2) / 5 + d - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    Some(era * 146097 + doe - 719468)
}

pub fn weight_trend(points: &[WeightPointInput], alpha: f64) -> Vec<f64> {
    let eff_alpha = if alpha.is_finite() && alpha > 0.0 {
        alpha.clamp(0.001, 1.0)
    } else {
        0.1
    };

    let mut valid: Vec<(i64, usize, f64)> = points
        .iter()
        .enumerate()
        .filter(|(_, p)| p.value.is_finite())
        .filter_map(|(idx, p)| parse_ymd_to_days(&p.date).map(|days| (days, idx, p.value)))
        .collect();

    // Sort chronologically while preserving input order on same-day readings.
    valid.sort_by(|a, b| a.0.cmp(&b.0).then_with(|| a.1.cmp(&b.1)));

    let mut trend: Option<f64> = None;
    let mut prev_days: Option<i64> = None;
    let mut out = Vec::with_capacity(valid.len());

    for (cur_days, _, val) in valid {
        let next_trend = match (trend, prev_days) {
            (Some(t), Some(pd)) => {
                let delta_days = (cur_days - pd).max(1) as i32;
                let weight = 1.0 - (1.0 - eff_alpha).powi(delta_days);
                t + weight * (val - t)
            }
            _ => val,
        };
        trend = Some(next_trend);
        prev_days = Some(cur_days);
        out.push(js_round(next_trend * 100.0) / 100.0);
    }
    out
}

pub fn macro_segments(day: &MacroDayInput) -> Vec<ChartSegment> {
    let p = day.protein * 4.0;
    let c = day.carbs * 4.0;
    let f = day.fats * 9.0;
    let mt = p + c + f;
    let scale = if mt > day.kcal && mt > 0.0 {
        day.kcal / mt
    } else {
        1.0
    };
    vec![
        ChartSegment {
            value: p * scale,
            color: "var(--protein)".to_string(),
        },
        ChartSegment {
            value: c * scale,
            color: "var(--carbs)".to_string(),
        },
        ChartSegment {
            value: f * scale,
            color: "var(--fat)".to_string(),
        },
        ChartSegment {
            value: (day.kcal - mt * scale).max(0.0),
            color: "#8e8e93".to_string(),
        },
    ]
}

#[inline]
pub fn svg_num(n: f64) -> String {
    if !n.is_finite() {
        return "0".to_string();
    }
    let r = js_round(n * 10.0) / 10.0;
    if !r.is_finite() || r == 0.0 {
        "0".to_string()
    } else {
        format!("{}", r)
    }
}

pub fn nice_ceil(v: f64) -> f64 {
    if !(v > 0.0) {
        return 1.0;
    }
    let p = 10.0_f64.powf(v.log10().floor());
    let n = v / p;
    let steps = [1.0, 1.2, 1.5, 2.0, 2.5, 3.0, 4.0, 5.0, 6.0, 8.0, 10.0];
    let step = steps
        .iter()
        .copied()
        .find(|&s| n <= s + 1e-9)
        .unwrap_or(10.0);
    step * p
}

pub fn short_num(n: f64) -> String {
    let a = n.abs();
    if a >= 10000.0 {
        format!("{}k", js_round(n / 1000.0) as i64)
    } else if a >= 1000.0 {
        let s = format!("{:.1}", n / 1000.0);
        let trimmed = s.strip_suffix(".0").unwrap_or(&s);
        format!("{}k", trimmed)
    } else {
        format!("{}", js_round(n) as i64)
    }
}

fn fmt_value(n: f64, fmt_kind: &str) -> String {
    if fmt_kind == "round" {
        format!("{}", js_round(n) as i64)
    } else {
        short_num(n)
    }
}

fn fmt_line_axis_val(n: f64, span: f64) -> String {
    if span < 25.0 {
        let r = js_round(n * 10.0) / 10.0;
        if r.fract() == 0.0 {
            format!("{}", r as i64)
        } else {
            format!("{:.1}", r)
        }
    } else if n.abs() >= 1000.0 {
        short_num(n)
    } else {
        format!("{}", js_round(n) as i64)
    }
}

pub fn goal_line_svg(width: f64, pad_l: f64, pad_r: f64, y: f64, label: &str) -> String {
    let gy = svg_num(y);
    let lw = js_round(label.chars().count() as f64 * 6.1 + 12.0) as i64;
    format!(
        "<line class=\"goal\" x1=\"{}\" x2=\"{}\" y1=\"{}\" y2=\"{}\"/><rect x=\"{}\" y=\"{}\" width=\"{}\" height=\"16\" rx=\"8\" fill=\"var(--surface-3)\"/><text class=\"goal-label\" x=\"{}\" y=\"{}\" text-anchor=\"middle\">{}</text>",
        svg_num(pad_l),
        svg_num(width - pad_r),
        gy,
        gy,
        svg_num(pad_l + 2.0),
        svg_num(y - 8.0),
        lw,
        svg_num(pad_l + 2.0 + (lw as f64) / 2.0),
        svg_num(js_round(y * 10.0) / 10.0 + 3.6),
        escape_html(label)
    )
}

pub fn top_rounded_bar(x: f64, y: f64, w: f64, h: f64, r: f64, fill: &str) -> String {
    if !(h > 0.2) {
        return String::new();
    }
    let r_clamped = r.min(h).min(w / 2.0);
    format!(
        "<path d=\"M{},{}V{}Q{},{} {},{}H{}Q{},{} {},{}V{}Z\" fill=\"{}\"/>",
        svg_num(x),
        svg_num(y + h),
        svg_num(y + r_clamped),
        svg_num(x),
        svg_num(y),
        svg_num(x + r_clamped),
        svg_num(y),
        svg_num(x + w - r_clamped),
        svg_num(x + w),
        svg_num(y),
        svg_num(x + w),
        svg_num(y + r_clamped),
        svg_num(y + h),
        escape_html(fill)
    )
}

fn chart_axes_svg(
    width: f64,
    pad_l: f64,
    pad_r: f64,
    pad_t: f64,
    h: f64,
    top: f64,
    fmt_kind: &str,
) -> String {
    let y_of = |v: f64| pad_t + h - (v / top) * h;
    [0.0, 0.5, 1.0]
        .iter()
        .map(|&t| {
            let yy_val = js_round(y_of(top * t) * 10.0) / 10.0;
            let yy = svg_num(yy_val);
            let y_text = svg_num(yy_val + 3.5);
            format!(
                "<line class=\"grid\" x1=\"{}\" x2=\"{}\" y1=\"{}\" y2=\"{}\"/><text x=\"{}\" y=\"{}\" text-anchor=\"end\">{}</text>",
                svg_num(pad_l),
                svg_num(width - pad_r),
                yy,
                yy,
                svg_num(pad_l - 6.0),
                y_text,
                fmt_value(top * t, fmt_kind)
            )
        })
        .collect::<Vec<_>>()
        .join("")
}

fn chart_x_labels_bars(items: &[BarChartBar], pad_l: f64, slot: f64, height: f64) -> String {
    let step = ((items.len() as f64) / 7.0).ceil().max(1.0) as usize;
    items
        .iter()
        .enumerate()
        .map(|(i, b)| {
            if (items.len() - 1 - i) % step != 0 {
                String::new()
            } else {
                let style = if b.selected {
                    " style=\"fill:var(--text);font-weight:600\""
                } else {
                    ""
                };
                format!(
                    "<text x=\"{}\" y=\"{}\" text-anchor=\"middle\"{}>{}</text>",
                    svg_num(pad_l + slot * (i as f64) + slot / 2.0),
                    svg_num(height - 6.0),
                    style,
                    escape_html(&b.label)
                )
            }
        })
        .collect::<Vec<_>>()
        .join("")
}

fn chart_x_labels_pairs(items: &[PairBarItem], pad_l: f64, slot: f64, height: f64) -> String {
    let step = ((items.len() as f64) / 7.0).ceil().max(1.0) as usize;
    items
        .iter()
        .enumerate()
        .map(|(i, b)| {
            if (items.len() - 1 - i) % step != 0 {
                String::new()
            } else {
                let style = if b.selected {
                    " style=\"fill:var(--text);font-weight:600\""
                } else {
                    ""
                };
                format!(
                    "<text x=\"{}\" y=\"{}\" text-anchor=\"middle\"{}>{}</text>",
                    svg_num(pad_l + slot * (i as f64) + slot / 2.0),
                    svg_num(height - 6.0),
                    style,
                    escape_html(&b.label)
                )
            }
        })
        .collect::<Vec<_>>()
        .join("")
}

pub fn bar_chart_svg(cfg: &BarChartConfig) -> String {
    let pad_l = 34.0;
    let pad_r = 4.0;
    let pad_t = 18.0;
    let pad_b = 22.0;
    let w = cfg.width - pad_l - pad_r;
    let h = cfg.height - pad_t - pad_b;

    let totals: Vec<f64> = cfg
        .bars
        .iter()
        .map(|b| {
            b.segments
                .iter()
                .map(|sg| sg.value.max(0.0))
                .sum::<f64>()
        })
        .collect();

    let line_max = cfg
        .lines
        .iter()
        .flat_map(|l| l.values.iter().filter_map(|&v| v))
        .filter(|v| v.is_finite())
        .fold(0.0_f64, f64::max);

    let max_total = totals.iter().copied().fold(1.0_f64, f64::max);
    let max_val = max_total
        .max(line_max)
        .max(cfg.goal.unwrap_or(0.0));
    let top = nice_ceil(max_val * 1.08);
    let y_of = |v: f64| pad_t + h - (v / top) * h;
    let slot = w / (cfg.bars.len().max(1) as f64);
    let bw = (slot * 0.64).min(24.0).max(2.5);

    let mut svg = format!(
        "<svg viewBox=\"0 0 {} {}\" width=\"{}\" height=\"{}\" aria-hidden=\"true\">{}",
        svg_num(cfg.width),
        svg_num(cfg.height),
        svg_num(cfg.width),
        svg_num(cfg.height),
        chart_axes_svg(cfg.width, pad_l, pad_r, pad_t, h, top, &cfg.fmt_kind)
    );

    for (i, b) in cfg.bars.iter().enumerate() {
        let x = pad_l + slot * (i as f64) + (slot - bw) / 2.0;
        let segs: Vec<&ChartSegment> = b.segments.iter().filter(|sg| sg.value > 0.0).collect();
        let mut acc = 0.0;
        for (k, sg) in segs.iter().enumerate() {
            let y1 = y_of(acc + sg.value);
            let hh = y_of(acc) - y1;
            if k == segs.len() - 1 {
                svg.push_str(&top_rounded_bar(x, y1, bw, hh, 4.0, &sg.color));
            } else {
                svg.push_str(&format!(
                    "<rect x=\"{}\" y=\"{}\" width=\"{}\" height=\"{}\" fill=\"{}\"/>",
                    svg_num(x),
                    svg_num(y1),
                    svg_num(bw),
                    svg_num((hh - 0.8).max(0.0)),
                    escape_html(&sg.color)
                ));
            }
            acc += sg.value;
        }
        if b.selected && totals[i] > 0.0 {
            svg.push_str(&format!(
                "<text class=\"sel-label\" x=\"{}\" y=\"{}\" text-anchor=\"middle\">{}</text>",
                svg_num(x + bw / 2.0),
                svg_num(y_of(totals[i]) - 5.0),
                fmt_value(totals[i], &cfg.fmt_kind)
            ));
        }
    }

    for line in &cfg.lines {
        let mut d = String::new();
        let mut pen = false;
        for (i, v_opt) in line.values.iter().enumerate() {
            match v_opt {
                Some(v) if v.is_finite() => {
                    d.push_str(&format!(
                        "{}{},{}",
                        if pen { "L" } else { "M" },
                        svg_num(pad_l + slot * (i as f64) + slot / 2.0),
                        svg_num(y_of(*v))
                    ));
                    pen = true;
                }
                _ => {
                    pen = false;
                }
            }
        }
        if !d.is_empty() {
            svg.push_str(&format!(
                "<path d=\"{}\" fill=\"none\" stroke=\"{}\" stroke-width=\"{}\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/>",
                d,
                escape_html(&line.color),
                svg_num(line.width.unwrap_or(2.0))
            ));
        }
    }

    if let Some(goal) = cfg.goal.filter(|&g| g > 0.0) {
        let lbl = format!("{} {}", cfg.goal_label, fmt_value(goal, &cfg.fmt_kind))
            .trim()
            .to_string();
        svg.push_str(&goal_line_svg(cfg.width, pad_l, pad_r, y_of(goal), &lbl));
    }

    svg.push_str(&chart_x_labels_bars(&cfg.bars, pad_l, slot, cfg.height));

    if !cfg.on_tap.is_empty() {
        let safe_tap = escape_html(&cfg.on_tap);
        for (i, b) in cfg.bars.iter().enumerate() {
            let title = b.title.as_deref().unwrap_or(&b.label);
            svg.push_str(&format!(
                "<rect class=\"bar-hit\" x=\"{}\" y=\"{}\" width=\"{}\" height=\"{}\" onclick=\"{}('{}')\"><title>{}</title></rect>",
                svg_num(pad_l + slot * (i as f64)),
                svg_num(pad_t),
                svg_num(slot),
                svg_num(h),
                safe_tap,
                escape_html(&b.key),
                escape_html(title)
            ));
        }
    }

    svg.push_str("</svg>");
    svg
}

pub fn pair_bar_chart_svg(cfg: &PairBarChartConfig) -> String {
    let pad_l = 34.0;
    let pad_r = 4.0;
    let pad_t = 14.0;
    let pad_b = 22.0;
    let w = cfg.width - pad_l - pad_r;
    let h = cfg.height - pad_t - pad_b;

    let max_ab = cfg
        .items
        .iter()
        .flat_map(|it| [it.a, it.b])
        .fold(1.0_f64, f64::max);
    let top = nice_ceil(max_ab * 1.08);
    let y_of = |v: f64| pad_t + h - (v / top) * h;
    let slot = w / (cfg.items.len().max(1) as f64);
    let bw = (slot * 0.34).min(14.0).max(2.0);
    let c0 = cfg.colors.first().map(|s| s.as_str()).unwrap_or("var(--kcal)");
    let c1 = cfg.colors.get(1).map(|s| s.as_str()).unwrap_or("var(--burn)");

    let mut svg = format!(
        "<svg viewBox=\"0 0 {} {}\" width=\"{}\" height=\"{}\" aria-hidden=\"true\">{}",
        svg_num(cfg.width),
        svg_num(cfg.height),
        svg_num(cfg.width),
        svg_num(cfg.height),
        chart_axes_svg(cfg.width, pad_l, pad_r, pad_t, h, top, "short")
    );

    for (i, it) in cfg.items.iter().enumerate() {
        let cx = pad_l + slot * (i as f64) + slot / 2.0;
        if it.a > 0.0 {
            svg.push_str(&top_rounded_bar(
                cx - bw - 1.0,
                y_of(it.a),
                bw,
                y_of(0.0) - y_of(it.a),
                3.5,
                c0,
            ));
        }
        if it.b > 0.0 {
            svg.push_str(&top_rounded_bar(
                cx + 1.0,
                y_of(it.b),
                bw,
                y_of(0.0) - y_of(it.b),
                3.5,
                c1,
            ));
        }
    }

    svg.push_str(&chart_x_labels_pairs(&cfg.items, pad_l, slot, cfg.height));

    if !cfg.on_tap.is_empty() {
        let safe_tap = escape_html(&cfg.on_tap);
        for (i, it) in cfg.items.iter().enumerate() {
            let title = it.title.as_deref().unwrap_or(&it.label);
            svg.push_str(&format!(
                "<rect class=\"bar-hit\" x=\"{}\" y=\"{}\" width=\"{}\" height=\"{}\" onclick=\"{}('{}')\"><title>{}</title></rect>",
                svg_num(pad_l + slot * (i as f64)),
                svg_num(pad_t),
                svg_num(slot),
                svg_num(h),
                safe_tap,
                escape_html(&it.key),
                escape_html(title)
            ));
        }
    }

    svg.push_str("</svg>");
    svg
}

pub fn donut_svg(parts: &[DonutPart], size: f64, stroke: f64) -> String {
    let r = (size - stroke) / 2.0;
    let c = 2.0 * std::f64::consts::PI * r;
    let total: f64 = parts.iter().map(|p| p.value).sum();
    let half = svg_num(size / 2.0);
    let r_str = svg_num(r);
    let s_str = svg_num(size);
    let st_str = svg_num(stroke);

    let mut svg = format!(
        "<svg viewBox=\"0 0 {} {}\" width=\"{}\" height=\"{}\" aria-hidden=\"true\" style=\"transform:rotate(-90deg)\"><circle cx=\"{}\" cy=\"{}\" r=\"{}\" fill=\"none\" stroke=\"var(--surface-3)\" stroke-width=\"{}\"/>",
        s_str, s_str, s_str, s_str, half, half, r_str, st_str
    );

    if total > 0.0 {
        let mut offset = 0.0;
        for p in parts {
            let len = (p.value / total) * c;
            if len > 1.0 {
                svg.push_str(&format!(
                    "<circle cx=\"{}\" cy=\"{}\" r=\"{}\" fill=\"none\" stroke=\"{}\" stroke-width=\"{}\" stroke-dasharray=\"{} {}\" stroke-dashoffset=\"{}\"/>",
                    half,
                    half,
                    r_str,
                    escape_html(&p.color),
                    st_str,
                    svg_num((len - 2.0).max(0.0)),
                    svg_num(c),
                    svg_num(-offset)
                ));
            }
            offset += len;
        }
    }

    svg.push_str("</svg>");
    svg
}

pub fn line_chart_svg(cfg: &LineChartConfig) -> String {
    let pad_l = 36.0;
    let pad_r = 10.0;
    let pad_t = 16.0;
    let pad_b = 22.0;
    let pw = (cfg.width - pad_l - pad_r).max(1.0);
    let ph = (cfg.height - pad_t - pad_b).max(1.0);

    let mut vals: Vec<f64> = Vec::new();
    for p in &cfg.points {
        if let Some(r) = p.raw.filter(|v| v.is_finite()) {
            vals.push(r);
        }
        if let Some(t) = p.trend.filter(|v| v.is_finite()) {
            vals.push(t);
        }
    }
    if let Some(g) = cfg.goal.filter(|v| v.is_finite()) {
        vals.push(g);
    }

    let (y_low, y_high) = if vals.is_empty() {
        (cfg.y_min.unwrap_or(0.0), cfg.y_max.unwrap_or(100.0).max(1.0))
    } else {
        let d_min = vals.iter().copied().fold(f64::INFINITY, f64::min);
        let d_max = vals.iter().copied().fold(f64::NEG_INFINITY, f64::max);
        let raw_span = (d_max - d_min).max((d_max.abs() * 0.04).max(1.0));
        let pad_bottom = raw_span * 0.14;
        let pad_top = raw_span * 0.24;
        let low = cfg.y_min.unwrap_or_else(|| {
            if d_min >= 0.0 {
                (d_min - pad_bottom).max(0.0)
            } else {
                d_min - pad_bottom
            }
        });
        let high = cfg.y_max.unwrap_or(d_max + pad_top);
        if high > low {
            (low, high)
        } else {
            (low, low + 1.0)
        }
    };

    let y_span = (y_high - y_low).max(1e-6);
    let y_of = |v: f64| -> f64 {
        let clamped = v.clamp(y_low, y_high);
        pad_t + ph - ((clamped - y_low) / y_span) * ph
    };
    let n = cfg.points.len();
    let x_of = |i: usize| -> f64 {
        if n <= 1 {
            pad_l + pw / 2.0
        } else {
            pad_l + (i as f64 / (n - 1) as f64) * pw
        }
    };

    let safe_trend_color = escape_html(&cfg.trend_color);
    let safe_raw_color = escape_html(&cfg.raw_color);

    let mut svg = format!(
        "<svg viewBox=\"0 0 {} {}\" width=\"{}\" height=\"{}\" aria-hidden=\"true\">",
        svg_num(cfg.width),
        svg_num(cfg.height),
        svg_num(cfg.width),
        svg_num(cfg.height)
    );

    // Subtle area gradient definition when enabled
    let trend_coords: Vec<(f64, f64)> = cfg
        .points
        .iter()
        .enumerate()
        .filter_map(|(i, p)| p.trend.filter(|v| v.is_finite()).map(|t| (x_of(i), y_of(t))))
        .collect();

    if cfg.area_opacity > 0.0 && trend_coords.len() >= 2 {
        svg.push_str(&format!(
            "<defs><linearGradient id=\"mf-line-grad\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\"><stop offset=\"0%\" stop-color=\"{}\" stop-opacity=\"{}\"/><stop offset=\"100%\" stop-color=\"{}\" stop-opacity=\"0\"/></linearGradient></defs>",
            safe_trend_color,
            svg_num(cfg.area_opacity),
            safe_trend_color
        ));
    }

    // Horizontal gridlines & Y-axis labels
    for &frac in &[0.0_f64, 0.5, 1.0] {
        let v = y_low + y_span * frac;
        let yy_val = js_round(y_of(v) * 10.0) / 10.0;
        let yy = svg_num(yy_val);
        let y_txt = svg_num(yy_val + 3.5);
        svg.push_str(&format!(
            "<line class=\"grid\" x1=\"{}\" x2=\"{}\" y1=\"{}\" y2=\"{}\"/><text x=\"{}\" y=\"{}\" text-anchor=\"end\">{}</text>",
            svg_num(pad_l),
            svg_num(cfg.width - pad_r),
            yy,
            yy,
            svg_num(pad_l - 6.0),
            y_txt,
            fmt_line_axis_val(v, y_span)
        ));
    }

    // Optional dashed goal line (draw line behind trend, pill label smartly positioned so it never collides)
    let goal_pill_svg: String = if let Some(goal) = cfg.goal.filter(|v| v.is_finite()) {
        let gy = y_of(goal);
        let lbl = format!("{} {}", cfg.goal_label, fmt_line_axis_val(goal, y_span))
            .trim()
            .to_string();
        let lw = js_round(lbl.chars().count() as f64 * 6.2 + 14.0) as i64;
        svg.push_str(&format!(
            "<line class=\"goal\" stroke-dasharray=\"4 3\" x1=\"{}\" x2=\"{}\" y1=\"{}\" y2=\"{}\"/>",
            svg_num(pad_l),
            svg_num(cfg.width - pad_r),
            svg_num(gy),
            svg_num(gy)
        ));
        let first_dist = trend_coords
            .first()
            .map(|&(_, y)| (y - gy).abs())
            .unwrap_or(99.0);
        let last_dist = trend_coords
            .last()
            .map(|&(_, y)| (y - gy).abs())
            .unwrap_or(99.0);
        let place_right = first_dist < 22.0 && last_dist > first_dist + 4.0;
        let rx = if place_right {
            (cfg.width - pad_r - (lw as f64) - 2.0).max(pad_l + 2.0)
        } else {
            pad_l + 2.0
        };
        let pill_cy = if gy - 14.0 >= pad_t - 4.0 {
            gy - 11.0
        } else {
            gy
        };
        format!(
            "<rect x=\"{}\" y=\"{}\" width=\"{}\" height=\"16\" rx=\"8\" fill=\"var(--surface-3)\" stroke=\"var(--line)\" stroke-width=\"0.75\"/><text class=\"goal-label\" x=\"{}\" y=\"{}\" text-anchor=\"middle\">{}</text>",
            svg_num(rx),
            svg_num(pill_cy - 8.0),
            lw,
            svg_num(rx + (lw as f64) / 2.0),
            svg_num(js_round(pill_cy * 10.0) / 10.0 + 3.6),
            escape_html(&lbl)
        )
    } else {
        String::new()
    };

    // Area fill under trend line + crisp trend path
    if trend_coords.len() >= 2 {
        let mut line_d = String::new();
        for (idx, &(x, y)) in trend_coords.iter().enumerate() {
            line_d.push_str(&format!(
                "{}{},{}",
                if idx == 0 { "M" } else { "L" },
                svg_num(x),
                svg_num(y)
            ));
        }
        if cfg.area_opacity > 0.0 {
            let first_x = svg_num(trend_coords.first().unwrap().0);
            let last_x = svg_num(trend_coords.last().unwrap().0);
            let bottom_y = svg_num(pad_t + ph);
            svg.push_str(&format!(
                "<path class=\"trend-area\" d=\"{}L{},{}L{},{}Z\" fill=\"url(#mf-line-grad)\"/>",
                line_d, last_x, bottom_y, first_x, bottom_y
            ));
        }
        svg.push_str(&format!(
            "<path class=\"trend-line\" d=\"{}\" fill=\"none\" stroke=\"{}\" stroke-width=\"2.2\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/>",
            line_d, safe_trend_color
        ));
    } else if let Some(&(x, y)) = trend_coords.first() {
        svg.push_str(&format!(
            "<circle class=\"trend-dot\" cx=\"{}\" cy=\"{}\" r=\"3.2\" fill=\"{}\"/>",
            svg_num(x),
            svg_num(y),
            safe_trend_color
        ));
    }

    if !goal_pill_svg.is_empty() {
        svg.push_str(&goal_pill_svg);
    }

    // Raw scatter circles
    for (i, p) in cfg.points.iter().enumerate() {
        if let Some(rv) = p.raw.filter(|v| v.is_finite()) {
            let cx = svg_num(x_of(i));
            let cy = svg_num(y_of(rv));
            if cfg.on_tap.is_empty() {
                if let Some(t) = p.title.as_deref().filter(|s| !s.is_empty()) {
                    svg.push_str(&format!(
                        "<circle class=\"raw-dot\" cx=\"{}\" cy=\"{}\" r=\"2.8\" fill=\"{}\"><title>{}</title></circle>",
                        cx,
                        cy,
                        safe_raw_color,
                        escape_html(t)
                    ));
                } else {
                    svg.push_str(&format!(
                        "<circle class=\"raw-dot\" cx=\"{}\" cy=\"{}\" r=\"2.8\" fill=\"{}\"/>",
                        cx, cy, safe_raw_color
                    ));
                }
            } else {
                svg.push_str(&format!(
                    "<circle class=\"raw-dot\" cx=\"{}\" cy=\"{}\" r=\"2.8\" fill=\"{}\"/>",
                    cx, cy, safe_raw_color
                ));
            }
        }
    }

    // Clean start / mid / end X-axis labels
    if n == 1 {
        let lbl = escape_html(&cfg.points[0].label);
        if !lbl.is_empty() {
            svg.push_str(&format!(
                "<text x=\"{}\" y=\"{}\" text-anchor=\"middle\">{}</text>",
                svg_num(x_of(0)),
                svg_num(cfg.height - 6.0),
                lbl
            ));
        }
    } else if n >= 2 {
        let mut label_indices: Vec<(usize, &str)> = vec![(0, "start")];
        if n >= 3 {
            label_indices.push((n / 2, "middle"));
        }
        label_indices.push((n - 1, "end"));
        for (idx, anchor) in label_indices {
            let lbl = escape_html(&cfg.points[idx].label);
            if !lbl.is_empty() {
                svg.push_str(&format!(
                    "<text x=\"{}\" y=\"{}\" text-anchor=\"{}\">{}</text>",
                    svg_num(x_of(idx)),
                    svg_num(cfg.height - 6.0),
                    anchor,
                    lbl
                ));
            }
        }
    }

    // Interactive hit targets
    if !cfg.on_tap.is_empty() && n > 0 {
        let safe_tap = escape_html(&cfg.on_tap);
        let slot = pw / (n as f64);
        for (i, p) in cfg.points.iter().enumerate() {
            let hit_x = if n == 1 {
                pad_l
            } else {
                (x_of(i) - slot / 2.0).max(pad_l)
            };
            let hit_w = if n == 1 {
                pw
            } else {
                slot.min(cfg.width - pad_r - hit_x).max(2.0)
            };
            let title = p.title.as_deref().unwrap_or(&p.label);
            svg.push_str(&format!(
                "<rect class=\"bar-hit\" x=\"{}\" y=\"{}\" width=\"{}\" height=\"{}\" onclick=\"{}('{}')\"><title>{}</title></rect>",
                svg_num(hit_x),
                svg_num(pad_t),
                svg_num(hit_w),
                svg_num(ph),
                safe_tap,
                escape_html(&p.key),
                escape_html(title)
            ));
        }
    }

    svg.push_str("</svg>");
    svg
}

pub fn weekly_report_from_rows(
    rows: &[WeeklyReportRowInput],
    today_key: &str,
) -> WeeklyReportSummary {
    let logged: Vec<&WeeklyReportRowInput> = rows.iter().filter(|r| r.calories > 0.0).collect();
    let avg_calories = if logged.is_empty() {
        0
    } else {
        js_round(logged.iter().map(|r| r.calories).sum::<f64>() / (logged.len() as f64)) as i64
    };
    let goal_source: Vec<f64> = if logged.is_empty() {
        rows.iter().map(|r| r.goal).collect()
    } else {
        logged.iter().map(|r| r.goal).collect()
    };
    let avg_goal = if goal_source.is_empty() {
        0
    } else {
        js_round(goal_source.iter().sum::<f64>() / (goal_source.len() as f64)) as i64
    };
    let avg_protein = if logged.is_empty() {
        0
    } else {
        js_round(logged.iter().map(|r| r.protein).sum::<f64>() / (logged.len() as f64)) as i64
    };
    let on_target = logged
        .iter()
        .filter(|r| (r.calories - r.goal).abs() <= r.goal * 0.1)
        .count();

    let with_steps: Vec<f64> = rows.iter().filter_map(|r| r.steps).collect();
    let avg_steps = if with_steps.is_empty() {
        None
    } else {
        Some(js_round(with_steps.iter().sum::<f64>() / (with_steps.len() as f64)) as i64)
    };

    let with_burn: Vec<&WeeklyReportRowInput> = rows
        .iter()
        .filter(|r| {
            r.burned.unwrap_or(0.0) > 0.0
                && r.calories > 0.0
                && r.key.as_str() < today_key
        })
        .collect();
    let avg_balance = if with_burn.is_empty() {
        None
    } else {
        let sum_bal: f64 = with_burn
            .iter()
            .map(|r| r.calories - r.burned.unwrap_or(0.0))
            .sum();
        Some(js_round(sum_bal / (with_burn.len() as f64)) as i64)
    };

    let total_exercise: f64 = rows.iter().map(|r| r.exercise).sum();

    WeeklyReportSummary {
        days_logged: logged.len(),
        days: rows.len(),
        avg_calories,
        avg_goal,
        avg_protein,
        on_target,
        avg_steps,
        avg_balance,
        total_exercise,
    }
}

pub fn ring_stroke_metrics(name: &str, fraction: f64) -> crate::json::Value {
    let r = match name {
        "kcal" => 87.0,
        "protein" => 65.0,
        "carbs" => 43.0,
        "fat" => 21.0,
        _ => 65.0,
    };
    let c = 2.0 * std::f64::consts::PI * r;
    let f = if fraction.is_finite() && fraction > 0.0 {
        fraction
    } else {
        0.0
    };
    let first = f.min(1.0);
    let over = (f - 1.0).max(0.0).min(1.0);
    json!({
        "dasharray": format!("{:.2} {:.2}", c, c),
        "dashoffset": format!("{:.2}", c * (1.0 - first)),
        "opacity": if f > 0.005 { "1" } else { "0" },
        "lapDashoffset": format!("{:.2}", c * (1.0 - over)),
        "lapOpacity": if over > 0.005 { "1" } else { "0" }
    })
}

pub fn calculate_streak_metrics(log_dates: &[String], today_days: i64) -> crate::json::Value {
    let mut days_vec: Vec<i64> = log_dates
        .iter()
        .filter_map(|d| parse_ymd_to_days(d))
        .collect();
    days_vec.sort_unstable();
    days_vec.dedup();

    if days_vec.is_empty() {
        return json!({ "current": 0, "best": 0 });
    }

    let mut max_contig: i64 = 1;
    let mut temp_contig: i64 = 1;
    for i in 1..days_vec.len() {
        let diff = days_vec[i] - days_vec[i - 1];
        if diff == 1 {
            temp_contig += 1;
        } else if diff > 1 {
            if temp_contig > max_contig {
                max_contig = temp_contig;
            }
            temp_contig = 1;
        }
    }
    if temp_contig > max_contig {
        max_contig = temp_contig;
    }

    let day_set: std::collections::BTreeSet<i64> = days_vec.into_iter().collect();
    let mut current: i64 = 0;
    let mut cursor = if day_set.contains(&today_days) {
        Some(today_days)
    } else if day_set.contains(&(today_days - 1)) {
        Some(today_days - 1)
    } else {
        None
    };

    while let Some(d) = cursor {
        if day_set.contains(&d) {
            current += 1;
            cursor = Some(d - 1);
        } else {
            break;
        }
    }

    json!({
        "current": current,
        "best": max_contig.max(current)
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn weight_trend_sorts_unsorted_dates_and_preserves_chronological_values() {
        let ordered = vec![
            WeightPointInput {
                date: "2026-10-01".to_string(),
                value: 180.0,
            },
            WeightPointInput {
                date: "2026-10-02".to_string(),
                value: 178.0,
            },
            WeightPointInput {
                date: "2026-10-12".to_string(),
                value: 176.0,
            },
        ];
        let t1 = weight_trend(&ordered, 0.1);
        assert_eq!(t1[0], 180.0);
        assert_eq!(t1[1], 179.8);
        assert_eq!(t1[2], 177.32);

        let unordered = vec![
            WeightPointInput {
                date: "2026-10-12".to_string(),
                value: 176.0,
            },
            WeightPointInput {
                date: "not-a-date".to_string(),
                value: 999.0,
            },
            WeightPointInput {
                date: "2026-10-01".to_string(),
                value: 180.0,
            },
            WeightPointInput {
                date: "2026-10-02".to_string(),
                value: 178.0,
            },
        ];
        let t2 = weight_trend(&unordered, 0.1);
        assert_eq!(t1, t2);
    }

    #[test]
    fn escapes_svg_attributes_while_preserving_safe_onclick_syntax() {
        let cfg = BarChartConfig::from_value(&json!({
            "width": 320,
            "bars": [
                { "key": "a", "label": "M", "segments": [{ "value": 1800, "color": "red" }] },
                { "key": "x');alert(1)//", "label": "T", "segments": [{ "value": 2000, "color": "red\" onload=\"evil()" }] }
            ],
            "onTap": "selectInsightsDay"
        }));
        let svg = bar_chart_svg(&cfg);
        assert!(svg.contains("onclick=\"selectInsightsDay('a')\""));
        assert!(!svg.contains("onload=\"evil()\""));
        assert!(!svg.contains("onclick=\"selectInsightsDay('x')"));

        let donut = donut_svg(
            &[DonutPart {
                value: 100.0,
                color: "green\" onclick=\"evil()".to_string(),
            }],
            120.0,
            14.0,
        );
        assert!(!donut.contains("onclick=\"evil()\""));
    }

    #[test]
    fn renders_line_chart_svg_with_trend_raw_dots_goal_and_labels() {
        let cfg = LineChartConfig::from_value(&json!({
            "width": 340,
            "height": 180,
            "points": [
                { "key": "2026-10-01", "label": "Oct 1", "raw": 80.4, "trend": 80.4, "title": "Oct 1: 80.4 kg" },
                { "key": "2026-10-07", "label": "Oct 7", "raw": 79.6, "trend": 80.0, "title": "Oct 7: 79.6 kg" },
                { "key": "2026-10-14", "label": "Oct 14", "raw": 79.1, "trend": 79.5, "title": "Oct 14: 79.1 kg" }
            ],
            "goal": 78.0,
            "goalLabel": "Target",
            "onTap": "onWeightPointTap"
        }));
        let svg = line_chart_svg(&cfg);
        assert!(svg.starts_with("<svg viewBox=\"0 0 340 180\""));
        assert!(svg.contains("class=\"trend-area\""));
        assert!(svg.contains("class=\"trend-line\""));
        assert!(svg.contains("class=\"raw-dot\""));
        assert!(svg.contains("Target 78"));
        assert!(svg.contains(">Oct 1<"));
        assert!(svg.contains(">Oct 7<"));
        assert!(svg.contains(">Oct 14<"));
        assert!(svg.contains("onclick=\"onWeightPointTap('2026-10-01')\""));
    }

    #[test]
    fn svg_num_sanitizes_non_finite_and_negative_zero() {
        assert_eq!(svg_num(f64::NAN), "0");
        assert_eq!(svg_num(f64::INFINITY), "0");
        assert_eq!(svg_num(f64::NEG_INFINITY), "0");
        assert_eq!(svg_num(1e308), "0");
        assert_eq!(svg_num(-0.0), "0");
        assert_eq!(svg_num(12.34), "12.3");
    }
}
