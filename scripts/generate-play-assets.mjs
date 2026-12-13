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
from PIL import Image, ImageDraw, ImageFont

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

def render_brand_icon(size, rounded=True, circle=False, transparent_bg=False):
    scale = 4
    S = size * scale
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0) if (transparent_bg or rounded or circle) else (15, 23, 42, 255))
    d = ImageDraw.Draw(img)

    if not transparent_bg:
        if circle:
            d.ellipse([0, 0, S - 1, S - 1], fill=(15, 23, 42, 255))
        elif rounded:
            d.rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.22), fill=(15, 23, 42, 255))
        else:
            d.rectangle([0, 0, S, S], fill=(15, 23, 42, 255))

    # Draw crisp MacroFlow M monogram + emerald dot
    pad = 0.26 if not transparent_bg else 0.31
    left = int(S * pad)
    right = int(S * (1.0 - pad))
    top = int(S * (pad + 0.08))
    bottom = int(S * (1.0 - pad + 0.02))
    mid_x = S // 2
    mid_y = int(S * 0.56)
    stroke = max(4, int(S * (0.072 if not transparent_bg else 0.062)))

    pts = [(left, bottom), (left, top), (mid_x, mid_y), (right, top), (right, bottom)]
    for i in range(len(pts) - 1):
        d.line([pts[i], pts[i + 1]], fill=(255, 255, 255, 255), width=stroke)
    r_joint = stroke // 2
    for (x, y) in pts:
        d.ellipse([x - r_joint, y - r_joint, x + r_joint, y + r_joint], fill=(255, 255, 255, 255))

    # Emerald telemetry dot above V vertex
    dot_r = int(S * (0.058 if not transparent_bg else 0.048))
    dot_y = int(S * (0.31 if not transparent_bg else 0.34))
    d.ellipse([mid_x - dot_r, dot_y - dot_r, mid_x + dot_r, dot_y + dot_r], fill=(52, 199, 89, 255))

    return img.resize((size, size), Image.Resampling.LANCZOS)

# 1. Play Store 512x512 hi-res app icon (opaque full-bleed as Google Play applies rounded mask automatically)
icon_512 = render_brand_icon(512, rounded=False, circle=False, transparent_bg=False).convert("RGB")
icon_512.save(os.path.join(OUT, "app-icon-512.png"), "PNG", optimize=True)
print("[play:assets] Wrote play-store-assets/app-icon-512.png (512x512)")

# 2. Replace legacy Android mipmap launcher PNGs so older launchers & splash match MacroFlow brand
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
    # Clean splash fallback PNG
    splash_bg = Image.new("RGB", (480, 320), (243, 245, 248))
    badge = render_brand_icon(112, rounded=True)
    splash_bg.paste(badge, ((480 - 112) // 2, (320 - 112) // 2), badge)
    splash_bg.save(os.path.join(res_dir, "drawable", "splash.png"), "PNG", optimize=True)
    print("[play:assets] Updated Android mipmap-* launcher icons & splash.png")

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
