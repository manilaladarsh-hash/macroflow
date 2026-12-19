#!/usr/bin/env node
// Generates Google Play Store graphic assets (512x512 icon, 1024x500 Feature Graphic,
// Phone + 7" Tablet + 10" Tablet Landscape screenshots) AND crisp MacroFlow Android mipmap PNG icons.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(rootDir, 'play-store-assets');
const shotsDir = path.join(outDir, 'screenshots');
fs.mkdirSync(shotsDir, { recursive: true });

const pyScript = `
import os, math, threading, http.server, socketserver
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = ${JSON.stringify(rootDir)}
OUT = ${JSON.stringify(outDir)}
SHOTS = ${JSON.stringify(shotsDir)}

def load_font(size, bold=False):
    candidates = [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf"
    ]
    for p in candidates:
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()

def _draw_radial_glow(canvas, cx, cy, r, rgba, blur_r=None):
    S = canvas.size[0]
    layer = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ld = ImageDraw.Draw(layer)
    ld.ellipse([cx - r, cy - r, cx + r, cy + r], fill=rgba)
    layer = layer.filter(ImageFilter.GaussianBlur(radius=blur_r if blur_r is not None else max(2, r * 0.45)))
    return Image.alpha_composite(canvas, layer)

def _draw_rounded_polyline(draw, pts, width, fill):
    for i in range(len(pts) - 1):
        draw.line([pts[i], pts[i + 1]], fill=fill, width=width)
    rj = width / 2.0
    for (x, y) in pts:
        draw.ellipse([x - rj, y - rj, x + rj, y + rj], fill=fill)

def render_brand_icon(size, rounded=True, circle=False, transparent_bg=False):
    # Supersample at 4x (min 512px internal canvas) for ultra-clean optical glass anti-aliasing
    S = max(512, size * 4)
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))

    # 1. Shape mask (full square for Play Store 512x512, squircle for mipmap/PWA, circle for round)
    mask = Image.new("L", (S, S), 0)
    md = ImageDraw.Draw(mask)
    if circle:
        md.ellipse([0, 0, S - 1, S - 1], fill=255)
    elif rounded:
        md.rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.225), fill=255)
    else:
        md.rectangle([0, 0, S, S], fill=255)

    if not transparent_bg:
        # Deep sapphire-obsidian base gradient
        base = Image.new("RGBA", (S, S), (9, 15, 28, 255))
        bd = ImageDraw.Draw(base)
        for y in range(S):
            t = y / max(1, S - 1)
            r = int(8 + 8 * t)
            g = int(14 + 14 * (1 - abs(t - 0.35)))
            b = int(26 + 22 * t)
            bd.line([(0, y), (S, y)], fill=(r, g, b, 255))

        # Internal ambient emerald + sky-cyan + teal optical light pools refracting through glass
        base = _draw_radial_glow(base, int(S * 0.50), int(S * 0.26), int(S * 0.34), (42, 212, 128, 118), blur_r=S * 0.16)
        base = _draw_radial_glow(base, int(S * 0.84), int(S * 0.18), int(S * 0.30), (56, 189, 248, 86), blur_r=S * 0.15)
        base = _draw_radial_glow(base, int(S * 0.16), int(S * 0.84), int(S * 0.32), (20, 184, 166, 72), blur_r=S * 0.16)
        base = _draw_radial_glow(base, int(S * 0.86), int(S * 0.86), int(S * 0.28), (52, 211, 153, 62), blur_r=S * 0.14)

        # Curved overhead crystal glass dome reflection sweeping across top half
        dome = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        dd = ImageDraw.Draw(dome)
        dd.ellipse([-int(S * 0.22), -int(S * 0.44), int(S * 1.12), int(S * 0.48)], fill=(255, 255, 255, 42))
        dome = dome.filter(ImageFilter.GaussianBlur(radius=S * 0.045))
        base = Image.alpha_composite(base, dome)

        # Crisp top specular arc reflection
        arc_layer = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        ad = ImageDraw.Draw(arc_layer)
        ad.ellipse([int(S * 0.04), -int(S * 0.32), int(S * 0.78), int(S * 0.22)], fill=(255, 255, 255, 48))
        arc_layer = arc_layer.filter(ImageFilter.GaussianBlur(radius=S * 0.055))
        base = Image.alpha_composite(base, arc_layer)

        # Sculpted translucent inner glass glaze & seamless continuous prismatic bevel rim
        rim_mask = Image.new("L", (S, S), 0)
        rmd = ImageDraw.Draw(rim_mask)
        if circle:
            inset = int(S * 0.014)
            rim_w = max(3, int(S * 0.018))
            rmd.ellipse([inset, inset, S - 1 - inset, S - 1 - inset], outline=255, width=rim_w)
        elif rounded:
            inset = int(S * 0.010)
            rim_w = max(3, int(S * 0.018))
            rmd.rounded_rectangle([inset, inset, S - 1 - inset, S - 1 - inset], radius=int(S * 0.218), outline=255, width=rim_w)
        else:
            # Play Store full-bleed 512x512: subtle recessed crystal glass frame inside Play's 20% corner mask
            inset = int(S * 0.042)
            plate_r = int(S * 0.195)
            plate = Image.new("RGBA", (S, S), (0, 0, 0, 0))
            pd = ImageDraw.Draw(plate)
            pd.rounded_rectangle([inset, inset, S - inset, S - inset], radius=plate_r, fill=(255, 255, 255, 14))
            base = Image.alpha_composite(base, plate)
            rim_w = max(3, int(S * 0.012))
            rmd.rounded_rectangle([inset, inset, S - inset, S - inset], radius=plate_r, outline=255, width=rim_w)

        # Smooth continuous prismatic color stops (zero seam!)
        stops = [
            (0.00, (255, 255, 255, 235)),
            (0.24, (192, 234, 255, 165)),
            (0.48, (255, 255, 255, 42)),
            (0.74, (124, 238, 194, 130)),
            (1.00, (236, 252, 246, 205)),
        ]
        def _sample_rim(u):
            u = max(0.0, min(1.0, u))
            for i in range(len(stops) - 1):
                u0, c0 = stops[i]
                u1, c1 = stops[i + 1]
                if u <= u1:
                    t = (u - u0) / max(1e-6, u1 - u0)
                    # Smoothstep easing for buttery optical transitions
                    t = t * t * (3.0 - 2.0 * t)
                    return tuple(int(c0[k] + (c1[k] - c0[k]) * t) for k in range(4))
            return stops[-1][1]

        rim_grad = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        rgpx = rim_grad.load()
        rmpx = rim_mask.load()
        inv2s = 1.0 / max(1.0, 2.0 * (S - 1))
        for y in range(S):
            for x in range(S):
                mval = rmpx[x, y]
                if mval > 0:
                    cr, cg, cb, ca = _sample_rim((x + y) * inv2s)
                    rgpx[x, y] = (cr, cg, cb, int(ca * mval / 255))
        base = Image.alpha_composite(base, rim_grad)

        img.paste(base, (0, 0), mask)

    # 2. Beloved MacroFlow M monogram + glowing emerald Liquid Glass crystal sphere
    pad = 0.265 if not transparent_bg else 0.315
    left = int(S * pad)
    right = int(S * (1.0 - pad))
    top = int(S * (pad + 0.085))
    bottom = int(S * (1.0 - pad + 0.025))
    mid_x = S // 2
    mid_y = int(S * 0.565)
    stroke = max(6, int(S * (0.072 if not transparent_bg else 0.062)))
    pts = [(left, bottom), (left, top), (mid_x, mid_y), (right, top), (right, bottom)]

    # Soft depth drop-shadow beneath the floating crystal M
    sh = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    sh_d = ImageDraw.Draw(sh)
    sh_off = max(3, int(S * 0.022))
    _draw_rounded_polyline(sh_d, [(x, y + sh_off) for (x, y) in pts], stroke + int(S * 0.008), (0, 6, 16, 138))
    sh = sh.filter(ImageFilter.GaussianBlur(radius=S * 0.028))
    img = Image.alpha_composite(img, sh)

    # Frosted crystal-white M body (bright pure white at top -> cool crystalline silver-white at base)
    m_mask = Image.new("L", (S, S), 0)
    m_md = ImageDraw.Draw(m_mask)
    _draw_rounded_polyline(m_md, pts, stroke, 255)
    m_fill = Image.new("RGBA", (S, S), (255, 255, 255, 255))
    m_fd = ImageDraw.Draw(m_fill)
    for y in range(top - stroke, bottom + stroke):
        if 0 <= y < S:
            t = max(0.0, min(1.0, (y - top) / max(1, bottom - top)))
            c = int(255 - 24 * t)
            b = int(255 - 10 * t)
            m_fd.line([(0, y), (S, y)], fill=(c, min(255, c + 3), b, 248))
    m_layer = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    m_layer.paste(m_fill, (0, 0), m_mask)
    img = Image.alpha_composite(img, m_layer)

    # Subtle specular inner-top highlight along the M stroke
    m_hi = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    m_hd = ImageDraw.Draw(m_hi)
    _draw_rounded_polyline(m_hd, [(x, y - max(2, int(S * 0.007))) for (x, y) in pts], max(3, int(stroke * 0.42)), (255, 255, 255, 115))
    m_hi = m_hi.filter(ImageFilter.GaussianBlur(radius=max(1, S * 0.006)))
    m_hi_clipped = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    m_hi_clipped.paste(m_hi, (0, 0), m_mask)
    img = Image.alpha_composite(img, m_hi_clipped)

    # Glowing Emerald Liquid Glass Orb above the M vertex
    dot_r = int(S * (0.064 if not transparent_bg else 0.052))
    dot_y = int(S * (0.305 if not transparent_bg else 0.335))

    # Outer luminous emerald crystal aura
    img = _draw_radial_glow(img, mid_x, dot_y, int(dot_r * 2.1), (52, 211, 153, 120), blur_r=dot_r * 0.95)

    # Spherical translucent emerald jewel body
    orb = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    opx = orb.load()
    x0, x1 = max(0, mid_x - dot_r - 2), min(S, mid_x + dot_r + 2)
    y0, y1 = max(0, dot_y - dot_r - 2), min(S, dot_y + dot_r + 2)
    for y in range(y0, y1):
        for x in range(x0, x1):
            dx = (x - mid_x) / float(dot_r)
            dy = (y - dot_y) / float(dot_r)
            dist = math.hypot(dx, dy)
            if dist <= 1.0:
                # 3D sphere shading + caustic bottom glow + bright top-left specular crystal glint
                hl = max(0.0, 1.0 - math.hypot(dx + 0.34, dy + 0.38) * 1.45)
                caustic = max(0.0, 1.0 - math.hypot(dx - 0.28, dy - 0.44) * 1.65)
                rim = max(0.0, (dist - 0.78) / 0.22)
                rr = int(min(255, 22 + 195 * (hl ** 1.8) + 60 * caustic + 80 * rim))
                gg = int(min(255, 198 + 57 * (hl ** 1.3) + 45 * caustic - 45 * max(0.0, dy)))
                bb = int(min(255, 108 + 140 * (hl ** 1.7) + 40 * caustic + 40 * rim))
                aa = 255 if dist < 0.94 else int(255 * (1.0 - (dist - 0.94) / 0.06))
                opx[x, y] = (rr, gg, bb, aa)
    img = Image.alpha_composite(img, orb)

    # Clip final composition cleanly to shape mask if opaque
    if not transparent_bg:
        out = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        out.paste(img, (0, 0), mask)
        img = out

    return img.resize((size, size), Image.Resampling.LANCZOS)

# 1. Play Store 512x512 hi-res Liquid Glass app icon (opaque full-bleed as Google Play applies rounded mask)
icon_512 = render_brand_icon(512, rounded=False, circle=False, transparent_bg=False).convert("RGB")
icon_512.save(os.path.join(OUT, "app-icon-512.png"), "PNG", optimize=True)
print("[play:assets] Wrote play-store-assets/app-icon-512.png (512x512 Liquid Glass)")

# 1b. Update PWA icons (icons/icon-192.png & icons/icon-512.png) with matching Liquid Glass squircle icon
icons_dir = os.path.join(ROOT, "icons")
if os.path.isdir(icons_dir):
    render_brand_icon(192, rounded=True, circle=False, transparent_bg=False).save(os.path.join(icons_dir, "icon-192.png"), "PNG", optimize=True)
    render_brand_icon(512, rounded=True, circle=False, transparent_bg=False).save(os.path.join(icons_dir, "icon-512.png"), "PNG", optimize=True)
    print("[play:assets] Updated icons/icon-192.png & icons/icon-512.png (Liquid Glass)")

# 2. Replace legacy Android mipmap launcher PNGs so older launchers & splash match MacroFlow Liquid Glass brand
res_dir = os.path.join(ROOT, "android", "app", "src", "main", "res")
if os.path.isdir(res_dir):
    densities = [
        ("mipmap-mdpi", 48, 108),
        ("mipmap-hdpi", 72, 162),
        ("mipmap-xhdpi", 96, 216),
        ("mipmap-xxhdpi", 144, 324),
        ("mipmap-xxxhdpi", 192, 432),
    ]
    for folder, px, fg_px in densities:
        dpath = os.path.join(res_dir, folder)
        os.makedirs(dpath, exist_ok=True)
        render_brand_icon(px, rounded=True).save(os.path.join(dpath, "ic_launcher.png"), "PNG", optimize=True)
        render_brand_icon(px, rounded=False, circle=True).save(os.path.join(dpath, "ic_launcher_round.png"), "PNG", optimize=True)
        render_brand_icon(fg_px, rounded=False, transparent_bg=True).save(os.path.join(dpath, "ic_launcher_foreground.png"), "PNG", optimize=True)
    # Liquid Glass splash fallback PNG
    splash_bg = Image.new("RGB", (480, 320), (10, 14, 22))
    badge = render_brand_icon(120, rounded=True)
    splash_bg.paste(badge, ((480 - 120) // 2, (320 - 120) // 2), badge)
    splash_bg.save(os.path.join(res_dir, "drawable", "splash.png"), "PNG", optimize=True)
    print("[play:assets] Updated Android mipmap-* Liquid Glass launcher icons & splash.png")

# 3. Play Store 1024x500 Feature Graphic
fg = Image.new("RGB", (1024, 500), (11, 14, 19))
fd = ImageDraw.Draw(fg)

# Subtle architectural grid lines
for x in range(0, 1024, 64):
    fd.line([(x, 0), (x, 500)], fill=(20, 26, 36), width=1)
for y in range(0, 500, 64):
    fd.line([(0, y), (1024, y)], fill=(20, 26, 36), width=1)

# Subtle emerald accent bar at top
fd.rectangle([0, 0, 1024, 5], fill=(52, 199, 89))

# Left brand + headline block (strictly <= x=590 so generous gutter before telemetry card at x=626)
badge_sm = render_brand_icon(64, rounded=True)
fg.paste(badge_sm, (56, 62), badge_sm)
f_brand = load_font(32, bold=True)
f_title = load_font(42, bold=True)
f_sub = load_font(18, bold=False)
f_pill = load_font(13, bold=True)
f_mono = load_font(14, bold=True)

fd.text((136, 76), "MacroFlow", fill=(241, 245, 249), font=f_brand)
fd.text((56, 162), "Precision Nutrition.", fill=(255, 255, 255), font=f_title)
fd.text((56, 214), "100% On-Device.", fill=(52, 199, 89), font=f_title)
fd.text((56, 282), "Macros, 26 micronutrients & adaptive TDEE coaching", fill=(148, 163, 184), font=f_sub)
fd.text((56, 310), "582 Indian & world foods · 2-way Health Connect.", fill=(148, 163, 184), font=f_sub)

# Feature pills cleanly contained inside x=56..590
pills = ["ZERO ADS", "OFFLINE-FIRST", "HEALTH CONNECT", "TABLET READY"]
px_x = 56
for p in pills:
    bbox = fd.textbbox((0, 0), p, font=f_pill)
    tw = bbox[2] - bbox[0]
    pw = tw + 20
    fd.rounded_rectangle([px_x, 376, px_x + pw, 410], radius=17, fill=(22, 30, 42), outline=(45, 58, 78), width=1)
    fd.text((px_x + 10, 385), p, fill=(226, 232, 240), font=f_pill)
    px_x += pw + 10

# Right telemetry preview card
cx0, cy0, cx1, cy1 = 626, 58, 968, 442
fd.rounded_rectangle([cx0, cy0, cx1, cy1], radius=22, fill=(20, 25, 35), outline=(41, 52, 70), width=2)
fd.text((cx0 + 24, cy0 + 24), "TODAY'S TELEMETRY", fill=(148, 163, 184), font=f_mono)
badge_txt = "HEALTH SYNC"
f_badge = load_font(11, bold=True)
bb = fd.textbbox((0, 0), badge_txt, font=f_badge)
bw = (bb[2] - bb[0]) + 22
fd.rounded_rectangle([cx1 - 24 - bw, cy0 + 20, cx1 - 24, cy0 + 44], radius=12, fill=(20, 56, 35))
fd.text((cx1 - 24 - bw + 11, cy0 + 25), badge_txt, fill=(52, 199, 89), font=f_badge)

# Calorie ring
rx, ry, rr = cx0 + 90, cy0 + 152, 58
fd.arc([rx - rr, ry - rr, rx + rr, ry + rr], start=0, end=360, fill=(36, 46, 64), width=12)
fd.arc([rx - rr, ry - rr, rx + rr, ry + rr], start=-90, end=190, fill=(52, 199, 89), width=12)
fd.text((rx - 36, ry - 20), "1,840", fill=(255, 255, 255), font=load_font(25, bold=True))
fd.text((rx - 28, ry + 12), "360 left", fill=(148, 163, 184), font=load_font(13, bold=False))

# Macro rows
macros = [
    ("Protein", "158 / 175g", 0.90, (59, 130, 246)),
    ("Carbs", "184 / 220g", 0.84, (245, 158, 11)),
    ("Fat", "52 / 65g", 0.80, (168, 85, 247)),
    ("Fiber", "31 / 35g", 0.89, (52, 199, 89)),
]
my = cy0 + 94
for name, val, pct, col in macros:
    bx0, bx1 = cx0 + 174, cx1 - 24
    fd.text((bx0, my), name, fill=(226, 232, 240), font=load_font(13, bold=True))
    vb = fd.textbbox((0, 0), val, font=load_font(12, bold=False))
    fd.text((bx1 - (vb[2] - vb[0]), my), val, fill=(148, 163, 184), font=load_font(12, bold=False))
    fd.rounded_rectangle([bx0, my + 20, bx1, my + 28], radius=4, fill=(36, 46, 64))
    fd.rounded_rectangle([bx0, my + 20, bx0 + int((bx1 - bx0) * pct), my + 28], radius=4, fill=col)
    my += 40

# Bottom stats strip inside card
fd.line([(cx0 + 24, cy0 + 280), (cx1 - 24, cy0 + 280)], fill=(38, 49, 68), width=1)
stats = [("STEPS", "9,640"), ("WEIGHT", "75.1 kg"), ("STREAK", "14 days")]
sx = cx0 + 24
for k, v in stats:
    fd.text((sx, cy0 + 298), k, fill=(100, 116, 139), font=load_font(12, bold=True))
    fd.text((sx, cy0 + 318), v, fill=(241, 245, 249), font=load_font(20, bold=True))
    sx += 104

fg.save(os.path.join(OUT, "feature-graphic-1024x500.png"), "PNG", optimize=True)
print("[play:assets] Wrote play-store-assets/feature-graphic-1024x500.png (1024x500)")

# 4. Playwright Play Store Screenshots (Phone, 7-inch Tablet, 10-inch Tablet Landscape)
try:
    from playwright.sync_api import sync_playwright
except Exception as e:
    print("[play:assets] Playwright unavailable, skipping screenshots:", e)
    raise SystemExit(0)

class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)
    def log_message(self, format, *args):
        pass

class FastHTTPServer(http.server.ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True

httpd = FastHTTPServer(("127.0.0.1", 0), QuietHandler)
port = httpd.server_address[1]
t = threading.Thread(target=httpd.serve_forever, daemon=True)
t.start()
print(f"[play:assets] Local server on 127.0.0.1:{port}", flush=True)

MOCK_ANDROID_INIT = """
window.Capacitor = {
  isNativePlatform: () => true,
  getPlatform: () => 'android',
  Plugins: {
    App: { addListener: async () => ({ remove: () => {} }), getLaunchUrl: async () => ({ url: '' }) },
    StatusBar: { setStyle: async () => {}, setBackgroundColor: async () => {} },
    Haptics: { impact: async () => {} },
    SplashScreen: { hide: async () => {} },
    LocalNotifications: { checkPermissions: async () => ({ display: 'granted' }), requestPermissions: async () => ({ display: 'granted' }), createChannel: async () => {}, cancel: async () => {}, schedule: async () => {} },
    HealthConnect: {
      getStatus: async () => ({
        available: true,
        sdkStatus: 'AVAILABLE',
        grantedPermissions: ['android.permission.health.READ_STEPS', 'android.permission.health.WRITE_NUTRITION'],
        missingPermissions: [],
        hasReadAccess: true,
        hasWriteAccess: true
      }),
      requestPermissions: async () => ({ available: true, sdkStatus: 'AVAILABLE', hasReadAccess: true, hasWriteAccess: true }),
      syncRecentData: async () => ({ days: [] }),
      writeDailyNutrition: async (p) => ({ writtenNutrition: true, writtenHydration: true, date: p.date })
    }
  }
};
"""

SEED_SCRIPT = """
() => {
  const today = localDateKey();
  const d = (offset) => localDateKey(localDayOffset(offset));
  appState.onboarded = true;
  appState.targets = { calories: 2200, protein: 175, carbs: 220, fats: 65, fiber: 35 };
  appState.bodyProfile = { sex: 'male', age: 29, heightFt: 5, heightIn: 10, heightCm: 178, weight: 165.6, unit: 'lbs', activityLevel: 'moderate', goal: 'cut', dietStyle: 'high-protein' };
  appState.goalWeight = 160;
  appState.settings = { ...(appState.settings || {}), theme: 'light', showWaterTracker: true, healthConnectAutoSync: true, reminders: { enabled: true, breakfast: true, lunch: true, dinner: true, water: true } };
  appState.dailyLogs[today] = {
    meals: {
      breakfast: [
        { name: 'Greek Yogurt Bowl & Berries', brand: 'Kirkland', calories: 340, protein: 32, carbs: 36, fats: 7, fiber: 6, sugar: 14, saturatedFat: 2, servingSize: 1, servingUnit: 'bowl', micros: { calcium: 320, potassium: 480, vitC: 24, vitD: 4 } },
        { name: "Men's Daily Multivitamin", brand: 'Kirkland Signature', calories: 5, protein: 0, carbs: 1, fats: 0, fiber: 0, servingSize: 1, servingUnit: 'tablet', recurringId: 'rec-mv', micros: { vitA: 900, vitC: 90, vitD: 25, vitE: 15, vitK: 30, vitB12: 6, magnesium: 100, zinc: 11, selenium: 55 } }
      ],
      lunch: [
        { name: 'Grilled Chicken Quinoa Bowl', calories: 640, protein: 56, carbs: 64, fats: 17, fiber: 9, sugar: 6, saturatedFat: 3, servingSize: 1, servingUnit: 'bowl', micros: { iron: 4.5, potassium: 890, magnesium: 140, vitB6: 1.1, sodium: 610 } }
      ],
      dinner: [
        { name: 'Wild Salmon, Sweet Potato & Broccoli', calories: 685, protein: 52, carbs: 58, fats: 25, fiber: 10, sugar: 9, saturatedFat: 5, servingSize: 1, servingUnit: 'plate', micros: { omega3: 2.1, vitD: 14, vitC: 85, potassium: 1240, vitK: 110, iron: 3.1, sodium: 490 } }
      ],
      snacks: [
        { name: 'Whey Isolate & Banana', calories: 235, protein: 28, carbs: 29, fats: 1.5, fiber: 3.5, sugar: 15, servingSize: 1, servingUnit: 'shake', micros: { potassium: 450, calcium: 150, magnesium: 45 } }
      ]
    },
    water: 2.25,
    dayType: 'training',
    feelingTags: ['Energetic', 'Great Pump'],
    notes: 'Hit protein target early; felt strong on compound lifts.'
  };
  appState.activity = {};
  appState.weightHistory = [];
  for (let i = 13; i >= 0; i--) {
    const dk = d(-i);
    appState.activity[dk] = { steps: 7800 + (i % 5) * 780, caloriesOut: 2480 + (i % 4) * 110, bodyFat: +(16.9 - (13 - i) * 0.04).toFixed(1), source: 'health-connect' };
    if (i % 2 === 0 || i === 0) {
      appState.weightHistory.push({ date: dk, value: +(167.8 - (13 - i) * 0.16).toFixed(1), unit: 'lbs', source: 'import' });
    }
    if (i > 0) {
      appState.dailyLogs[dk] = {
        meals: { lunch: [{ name: 'Tracked Day Meals', calories: 2060 + (i % 4) * 75, protein: 168, carbs: 205, fats: 62, fiber: 31, servingSize: 1, servingUnit: 'day' }] },
        water: 2.4
      };
    }
  }
  appState.lastHealthSync = { at: new Date().toISOString(), from: d(-13), to: today, counts: { steps: 14, calories: 14, weight: 8, bodyFat: 14, water: 14 }, origin: 'health-connect' };
  localStorage.removeItem('mf_more_tools_open');
  saveStateToLocalStorage();
  if (typeof applyMoreToolsState === 'function') applyMoreToolsState(false);
  applyInitialUI();
  renderAndroidHealthConnectUI();
  const tc = document.getElementById('toast-container');
  if (tc) tc.innerHTML = '';
}
"""

with sync_playwright() as p:
    chrome_path = "/usr/bin/google-chrome"
    launch_kwargs = {"args": ["--no-sandbox", "--disable-gpu"]}
    if os.path.exists(chrome_path):
        launch_kwargs["executable_path"] = chrome_path
    browser = p.chromium.launch(**launch_kwargs)

    # Phone screenshots (390x694 @ 3x DPR = 1170x2082 Play Store 9:16 high-res portrait!)
    ctx_phone = browser.new_context(viewport={"width": 390, "height": 694}, device_scale_factor=3)
    ctx_phone.add_init_script(MOCK_ANDROID_INIT)
    page = ctx_phone.new_page()
    page.goto(f"http://127.0.0.1:{port}/index.html", wait_until="load", timeout=15000)
    page.evaluate(SEED_SCRIPT)
    page.wait_for_timeout(300)
    page.screenshot(path=os.path.join(SHOTS, "phone-1-today-light.png"))

    page.evaluate("setThemePreference('dark')")
    page.wait_for_timeout(200)
    page.screenshot(path=os.path.join(SHOTS, "phone-2-today-dark.png"))

    page.evaluate("setThemePreference('light'); switchTab('dashboard');")
    page.wait_for_timeout(250)
    page.screenshot(path=os.path.join(SHOTS, "phone-3-nutrition.png"))

    page.evaluate("switchTab('progress');")
    page.wait_for_timeout(250)
    page.screenshot(path=os.path.join(SHOTS, "phone-4-progress.png"))

    page.evaluate("openHealthSync('guide');")
    page.wait_for_timeout(250)
    page.screenshot(path=os.path.join(SHOTS, "phone-5-health-connect.png"))

    page.evaluate("closeHealthSync(); switchTab('today'); openFoodSearchModal('lunch'); setSearchCuisineFilter('Indian');")
    page.wait_for_timeout(300)
    page.screenshot(path=os.path.join(SHOTS, "phone-6-global-foods.png"))
    ctx_phone.close()
    print("[play:assets] Captured 6 Phone (1170x2082) screenshots", flush=True)

    # 7-inch Android Tablet portrait (600x960 @ 2x DPR = 1200x1920)
    ctx_tab7 = browser.new_context(viewport={"width": 600, "height": 960}, device_scale_factor=2)
    ctx_tab7.add_init_script(MOCK_ANDROID_INIT)
    p7 = ctx_tab7.new_page()
    p7.goto(f"http://127.0.0.1:{port}/index.html", wait_until="load", timeout=15000)
    p7.evaluate(SEED_SCRIPT)
    p7.wait_for_timeout(200)
    p7.screenshot(path=os.path.join(SHOTS, "tablet7-1-today.png"))
    p7.evaluate("switchTab('dashboard');")
    p7.wait_for_timeout(200)
    p7.screenshot(path=os.path.join(SHOTS, "tablet7-2-nutrition.png"))
    ctx_tab7.close()
    print("[play:assets] Captured 2 7-inch Tablet (1200x1920) screenshots", flush=True)

    # 10-inch Android Tablet landscape (1280x800 @ 1.5x DPR = 1920x1200)
    ctx_tab10 = browser.new_context(viewport={"width": 1280, "height": 800}, device_scale_factor=1.5)
    ctx_tab10.add_init_script(MOCK_ANDROID_INIT)
    p10 = ctx_tab10.new_page()
    p10.goto(f"http://127.0.0.1:{port}/index.html", wait_until="load", timeout=15000)
    p10.evaluate(SEED_SCRIPT)
    p10.wait_for_timeout(200)
    p10.screenshot(path=os.path.join(SHOTS, "tablet10-1-today-landscape.png"))
    p10.evaluate("openHealthSync('guide');")
    p10.wait_for_timeout(200)
    p10.screenshot(path=os.path.join(SHOTS, "tablet10-2-health-connect.png"))
    ctx_tab10.close()
    print("[play:assets] Captured 2 10-inch Tablet (1920x1200) screenshots", flush=True)

    browser.close()

print("[play:assets] Done!", flush=True)
`;

execFileSync('python3', ['-c', pyScript], { cwd: rootDir, stdio: 'inherit' });
