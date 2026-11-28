# Publishing MacroFlow to Google Play Store (Beginner A-to-Z Guide)

Welcome! This guide walks you step by step from **zero** to publishing **MacroFlow** (`com.macroflow.nutrition`) on the **Google Play Store** for Android phones, foldables, and tablets — with **2-way Android Health Connect** support and **zero recurring server or Apple fees**.

---

## 1. Costs & Prerequisites Checklist

| Requirement | Cost | Notes |
| --- | --- | --- |
| **Google Play Developer Account** | **\$25 one-time** | Lifetime fee (compared to Apple App Store's \$99/year). Requires a Google account + government ID verification. |
| **Android Package ID** (`com.macroflow.nutrition`) | **\$0 (Free)** | Already configured in `capacitor.config.json` and `android/app/build.gradle`. No domain purchase needed. |
| **Public Privacy Policy URL** | **\$0 (Free)** | Host the included `privacy.html` on free **GitHub Pages** (`https://manilaladarsh-hash.github.io/macroflow/privacy.html`). |
| **12 Closed Testers × 14 Days** | **\$0 (Friends/Family)** | Required by Google Play for **Personal** accounts created after Nov 2023 before Production access unlocks. |
| **Backend / Cloud Hosting** | **\$0 (Free)** | MacroFlow runs 100% on-device (Rust/WebAssembly + `localStorage`/`IndexedDB`). |

> **Store Naming Tip:** Another calorie app named *"MacroFlow - Calories & Macros"* (`com.tomhunt.macroflow`) exists on Google Play, and `com.macroflow.app` is also taken. Your package ID **`com.macroflow.nutrition`** is unique and unused — using a clear Play Store display title such as **`MacroFlow: Adaptive Nutrition`** or **`MacroFlow Nutrition Studio`** helps your listing stand out cleanly in Play Store search.

---

## 2. Step 1 — Publish Your Free Privacy Policy URL (5 Minutes)

Google Play **requires** a live, publicly reachable Privacy Policy URL for both your Store Listing and Android Health Connect review.

1. Push your latest `macroflow` repo (including `privacy.html`) to GitHub.
2. Open your repo on GitHub → **Settings → Pages**.
3. Under **Build and deployment → Source**, choose **Deploy from a branch** → branch **`main`**, folder **`/ (root)`**, and click **Save**.
4. Wait ~1 minute and verify that your Privacy Policy loads in a browser:
   - `https://manilaladarsh-hash.github.io/macroflow/privacy.html`
5. Keep this URL handy — you will paste it into Google Play Console in Step 5.

---

## 3. Step 2 — Test the App on Your Own Android Phone Today (Optional, Free!)

Before even paying the \$25 Play Console fee, you can test the real Android app on your own phone:

```bash
npm run android:apk
```

This outputs:
- `android/app/build/outputs/apk/debug/app-debug.apk`

Install it on your Android phone either by:
- **USB cable (`adb`)**: Enable *Developer Options → USB Debugging* on your Android phone, connect via USB, and run:
  ```bash
  adb install -r android/app/build/outputs/apk/debug/app-debug.apk
  ```
- **Direct file copy**: Copy `app-debug.apk` to your phone (Google Drive / USB), tap it, and allow *"Install unknown apps"* for testing.

---

## 4. Step 3 — Create Your Private Upload Keystore & Build the Signed `.aab`

Google Play requires a **signed Android App Bundle (`.aab`)**, not an `.apk`.

### A. Generate your upload keystore (ONE TIME ONLY)
Run this on your own computer and **back up `macroflow-upload-key.jks` + passwords in a password manager (e.g., 1Password / Bitwarden / encrypted cloud drive)**. Never commit `.jks` or `keystore.properties` to GitHub (both are already in `.gitignore`).

```bash
keytool -genkeypair -v \
  -storetype PKCS12 \
  -keystore android/macroflow-upload-key.jks \
  -alias macroflow \
  -keyalg RSA \
  -keysize 2048 \
  -validity 10000
```

### B. Configure `android/keystore.properties`
Copy `android/keystore.properties.example` to `android/keystore.properties` and fill in your passwords:

```properties
storeFile=macroflow-upload-key.jks
storePassword=YOUR_STORE_PASSWORD
keyAlias=macroflow
keyPassword=YOUR_KEY_PASSWORD
```

### C. Build your signed Play Store App Bundle (`.aab`)
```bash
npm run android:bundle
```

Your Play Store–ready bundle is generated at:
- **`android/app/build/outputs/bundle/release/app-release.aab`**

*(Whenever you release an update later, increment `versionCode` by +1 and update `versionName` in `android/app/build.gradle`, then run `npm run android:bundle` again.)*

---

## 5. Step 4 — Create Your Google Play Console Account

1. Go to [play.google.com/console](https://play.google.com/console) and sign in with your Google account.
2. Choose **Yourself (Personal)** (unless you own a registered business with a D-U-N-S number).
3. Pay the **\$25 one-time** registration fee and complete Google's identity verification (takes 1–3 business days).
4. Once approved, click **Create app**:
   - **App name:** `MacroFlow: Adaptive Nutrition` *(up to 30 characters)*
   - **Default language:** English (United States)
   - **App or game:** App
   - **Free or paid:** Free
   - Accept Developer Program Policies & US export laws → **Create app**.

---

## 6. Step 5 — Complete Play Console App Content & Declarations (Exact Copy-Paste Answers)

Go to **Monitor and improve → Policy and programs → App content** and complete each item:

### 1. Privacy Policy
- Paste: `https://manilaladarsh-hash.github.io/macroflow/privacy.html`

### 2. Ads
- Select: **No, my app does not contain ads.**

### 3. App Access
- Select: **All functionality in my app is available without any access restrictions.** *(MacroFlow requires no login or paid subscription.)*

### 4. Content Rating (IARC)
- Category: **Utility, Productivity, Communication, or Other**
- Answer **No** to violence, sexuality, language, controlled substances, gambling, user-generated public chat, and location sharing.
- Expected rating: **Everyone / PEGI 3**.

### 5. Target Audience and Content
- Select: **18 and over** (or **13–15, 16–17, 18 and over**) — do **not** select under-13 children's age bands unless you want Families Policy review.

### 6. Data Safety Form (Exact Answers)
- *"Does your app collect or share any of the required user data types?"* → **No**
  - **Why?** MacroFlow stores all food logs, body weight, and synced Health Connect records **locally on the user's device only**. There is no developer server collecting user data.
  - *(Note: On-device barcode/food lookup queries to Open Food Facts/USDA and user-supplied Gemini API keys contain no account identity and are ephemeral requests initiated directly by the user.)*

### 7. Health Apps Declaration (REQUIRED for Android Health Connect!)
Open **App content → Health apps → Start** and check these **exact** features:
- **Activity and fitness**
- **Nutrition and weight management**

Then in **Health Connect permissions** (when prompted during upload / Health Connect access review), declare **only** the permissions in our `AndroidManifest.xml` with these exact justifications:

| Permission | Justification (Copy & Paste) |
| --- | --- |
| `READ_STEPS` | Displays daily step count alongside calorie intake and activity summary on the Today dashboard. |
| `READ_ACTIVE_CALORIES_BURNED` | Integrates active workout calories burned into daily energy balance and adaptive TDEE calculations. |
| `READ_BASAL_METABOLIC_RATE` | Combines resting energy expenditure with active calories to accurately estimate total daily energy expenditure (TDEE). |
| `READ_WEIGHT` | Plots body weight trends and calculates weekly moving averages for MacroFlow's adaptive calorie coaching engine. |
| `READ_BODY_FAT` | Displays body fat percentage history alongside weight trends in the Progress tab. |
| `READ_HYDRATION` | Syncs daily water intake into the daily diary summary and nutrition export. |
| `WRITE_NUTRITION` | Allows users to save their logged daily calories, protein, carbohydrates, fat, saturated fat, fiber, sugar, and sodium back into Health Connect on tap. |
| `WRITE_HYDRATION` | Allows users to save their logged daily water intake back into Health Connect on tap. |

> **Why MacroFlow passes Health Connect review cleanly:**
> - Syncs only the **last 14 days** (inside Health Connect's 30-day standard window — no restricted `READ_HEALTH_DATA_HISTORY` needed).
> - Includes the mandatory native **`PermissionsRationaleActivity`** (`ACTION_SHOW_PERMISSIONS_RATIONALE` & `VIEW_PERMISSION_USAGE`) displaying our Privacy Policy right inside the app!
> - 100% on-device — adheres strictly to Google's Health Connect **Limited Use Policy**.

---

## 7. Step 6 — Set Up Your Store Listing (Graphics + Copy Included!)

Go to **Grow users → Store presence → Main store listing**:

- **App name (max 30 chars):** `MacroFlow: Adaptive Nutrition`
- **Short description (max 80 chars):** `Privacy-first macro, micronutrient & TDEE tracker with 2-way Health Connect.`
- **Full description:**
  ```text
  MacroFlow is a fast, minimalist, privacy-first nutrition and macro tracker built for Android phones, foldables, and tablets — with zero ads, zero subscriptions, and no account required.

  KEY FEATURES
  • Fast Food Logging: Instant search, frequent & recent foods, favorites, custom recipes, daily recurring items (supplements/staples), meal plans, and barcode scanning.
  • 26 Micronutrients & Fiber: Track vitamins, minerals, omega-3, electrolytes, sugar, and saturated fat against personalized RDA & upper intake targets.
  • Adaptive TDEE Coaching: Uses your food intake and weight trend to calculate weekly coaching recommendations right on your device.
  • 2-Way Android Health Connect Sync: Connect Samsung Health, Fitbit, Pixel Watch, Wear OS, and Google Fit in one tap. Pull steps, active & resting calories, weight, body fat %, and water — and write your daily nutrition back to Health Connect.
  • Built for Android Phones & Tablets: Responsive navigation rail for tablets & foldables, Edge-to-Edge Material design, dark & light themes, home screen app shortcuts, opt-in daily meal reminders, and native CSV/JSON backup sharing.
  • 100% Private & Offline-First: Powered by a local Rust/WebAssembly engine. Your health data stays on your device — never sold, never tracked, and exportable anytime.

  MacroFlow is a nutrition tracking tool and does not provide medical advice.
  ```
- **App category:** Health & Fitness
- **Tags:** Nutrition, Calorie Counter, Macro Tracker, Health & Fitness
- **Graphics & Screenshots** *(generated in `play-store-assets/` via `npm run play:assets`)*:
  - **App icon (512×512):** `play-store-assets/app-icon-512.png`
  - **Feature graphic (1024×500):** `play-store-assets/feature-graphic-1024x500.png`
  - **Phone screenshots:** `play-store-assets/screenshots/phone-*.png`
  - **7-inch Tablet screenshots:** `play-store-assets/screenshots/tablet7-*.png`
  - **10-inch Tablet screenshots:** `play-store-assets/screenshots/tablet10-*.png`

---

## 8. Step 7 — Closed Testing (12 Testers × 14 Days) → Production Rollout

Because new personal Google Play accounts require Closed Testing before Production:

1. In Play Console, go to **Test and release → Testing → Closed testing → Manage track**.
2. Click **Create new release**:
   - Accept **Play App Signing** (Google securely manages your app signing key while you sign uploads with your upload keystore).
   - Upload **`android/app/build/outputs/bundle/release/app-release.aab`**.
   - Add release notes (e.g., *"Initial closed beta release of MacroFlow with adaptive TDEE coaching, 26 micronutrients, barcode scanner, and 2-way Android Health Connect."*).
   - Click **Next → Save → Send changes for review**.
3. **Add Testers (Testers tab)**:
   - Create an email list of **15–20 real Android users** (friends, family, colleagues — invite slightly more than 12 in case someone opts out!).
   - Once Google approves the closed test release (usually 1–3 days), share the **Join on Android / Join on Web** opt-in link with your testers.
4. **Keep 12+ Testers Opted In for 14 Consecutive Days**:
   - The 14-day clock starts once the **12th tester opts in and installs** the app on a real Android device.
   - Ask testers to actually open MacroFlow a few times during the 2 weeks, log a meal, test barcode scanning / Health Connect, and share real feedback.
   - Ship at least **one small polish update** (bump `versionCode` by 1) based on tester feedback — Google reviews tester engagement closely!
5. **Apply for Production**:
   - After Day 14, click **Apply for production** on your Play Console Dashboard.
   - Answer Google's short questionnaire honestly about how you recruited testers, what feedback they gave, and what you improved.
   - Google reviews the application (typically 2–7 days). Once approved, go to **Production → Create new release**, promote your tested `.aab`, and launch to the Google Play Store!

---

## Quick Command Reference

| Command | What it does |
| --- | --- |
| `npm run build` | Rebuilds Rust/Wasm + TypeScript + `index.html` (web app) |
| `npm run android:web` | Stages compiled web bundle + `privacy.html` into `www/` |
| `npm run android:sync` | Stages `www/` and syncs Capacitor plugins into `android/` |
| `npm run android:test` | Runs Android Kotlin JVM unit tests |
| `npm run android:apk` | Builds installable `android/app/build/outputs/apk/debug/app-debug.apk` |
| `npm run android:bundle` | Builds Play Store `android/app/build/outputs/bundle/release/app-release.aab` |
| `npm run play:assets` | Regenerates Play Store icon, feature graphic, and Phone + Tablet screenshots |
