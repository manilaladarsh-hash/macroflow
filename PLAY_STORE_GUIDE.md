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

> **Updating the existing app?** Use the existing MacroFlow listing (`com.macroflow.nutrition`) and upload key. Skip account and key creation. For Health Connect review, go directly to [the declaration and submission instructions](#health-connect-review).

---

## 2. Step 1 — Free Privacy Policy URL (Already Done & Live!)

Your Privacy Policy is already pushed to `main` and live on GitHub Pages (HTTPS enforced):
- **`https://manilaladarsh-hash.github.io/macroflow/privacy.html`**

Keep this URL handy — you will paste it into Google Play Console in Step 5.

---

## 3. Step 2 — One-Time Windows PC Setup & Test on Your Android Phone

On a **Windows PC**, you only need two free tools:
1. **[Node.js (LTS)](https://nodejs.org/)** (includes `npm`)
2. **[Android Studio for Windows](https://developer.android.com/studio)** (automatically installs Java 21 / `keytool`, Android SDK, and `adb` — no manual Java install needed!)

Open **PowerShell** (or **Windows Terminal**) in your cloned `macroflow` folder:

```powershell
git pull
npm install
npm run android:apk
```

*(All `npm run android:*` commands automatically use `gradlew.bat` on Windows!)*

This builds:
- `android\app\build\outputs\apk\debug\app-debug.apk`

Install it on your Android phone either by:
- **Easiest (No cables/ADB):** Upload `app-debug.apk` to Google Drive or email/copy it over USB to your phone's **Downloads** folder, tap it on your phone, and allow *"Install unknown apps"* for testing.
- **Via Android Studio:** Open the `android` folder in Android Studio, plug in your Android phone with **USB Debugging** enabled, and click the green **Run ▶** button!

---

## 4. Step 3 — Create Your Private Upload Keystore & Build the Signed `.aab` (Windows)

Google Play requires a **signed Android App Bundle (`.aab`)**, not an `.apk`. Pick whichever method feels easier on Windows:

### Option A (Easiest on Windows — Android Studio GUI, 4 Clicks!)
1. Run `npm run android:sync` in PowerShell so the latest web app is synced into `android\`.
2. Open **Android Studio** → **Open** → select the `macroflow\android` folder.
3. Wait for Gradle sync to finish, then click **Build → Generate Signed App Bundle or APK… → Android App Bundle → Next**.
4. Click **Create new…** to create `macroflow-upload-key.jks` (save it somewhere safe like `C:\Users\<You>\Keys\macroflow-upload-key.jks` and back up the file + passwords in a password manager — **never** commit it to GitHub!).
5. Choose **`release`** → click **Create**. Android Studio builds your signed bundle at:
   - **`android\app\release\app-release.aab`** (ready to upload straight to Google Play Console!).

### Option B (Windows PowerShell Command Line)
1. **Generate your upload keystore (ONE TIME ONLY)** — run this single line in PowerShell (uses Android Studio's built-in `keytool.exe`):
   ```powershell
   & "C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe" -genkeypair -v -storetype PKCS12 -keystore android\macroflow-upload-key.jks -alias macroflow -keyalg RSA -keysize 2048 -validity 10000
   ```
   *(If you installed standalone JDK 21 on `PATH`, you can simply start with `keytool` instead of `& "C:\Program Files\..."`.)*
   Back up `android\macroflow-upload-key.jks` and your passwords in a password manager. Never commit `.jks` or `keystore.properties` to GitHub (both are already in `.gitignore`).

2. **Create `android\keystore.properties`** (copy `android\keystore.properties.example`):
   ```powershell
   Copy-Item android\keystore.properties.example android\keystore.properties
   notepad android\keystore.properties
   ```
   Fill in your passwords:
   ```properties
   storeFile=macroflow-upload-key.jks
   storePassword=YOUR_STORE_PASSWORD
   keyAlias=macroflow
   keyPassword=YOUR_KEY_PASSWORD
   ```

3. **Build your signed Play Store App Bundle (`.aab`)**:
   ```powershell
   npm run android:bundle
   ```
   Your Play Store–ready bundle is generated at:
   - **`android\app\build\outputs\bundle\release\app-release.aab`**

*(Whenever you release an update later, increment `versionCode` by +1 and update `versionName` in `android\app\build.gradle`, then run `npm run android:bundle` again.)*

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

## 6. Step 5 — Complete Play Console App Content & Declarations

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

### 6. Data safety

Check the current build against the Play data safety definitions. Core diary and Health Connect features work locally. Optional food queries, barcodes, user-initiated Gemini text and photo analysis, and explicit exports have different data flows. Review their recipients, retention, purposes and applicable exceptions before answering the form. Local diary storage alone does not determine all answers.

<a id="health-connect-review"></a>
### 7. Health Apps Declaration and Health Connect permissions

Open [Play Console](https://play.google.com/console/) and choose MacroFlow (`com.macroflow.nutrition`). In **App content → Health apps**, check **Nutrition and weight management** and **Activity and fitness** against the current listing. Open the Health Connect permissions declaration. The eight permissions below correspond to 3.83.0 (85). Android groups steps and cadence under one permission. MacroFlow reads only daily step counts. It does not request background access or extended history.

#### BodyFat · READ_BODY_FAT

When the user enables Body fat in Health Connect Hub, MacroFlow reads body fat percentage and measurement time. Progress → Weight shows the latest percentage, its date and source beside the weight trend. This lets users compare a body composition reading from their scale with weight changes without entering it again.

#### Hydration · READ_HYDRATION

When the user enables Hydration in Health Connect Hub, MacroFlow reads water volumes recorded by other apps. Today → Water shows the imported amount and counts it toward the daily goal so users can see how much remains without logging the same drink twice. MacroFlow excludes its own exports.

#### Hydration · WRITE_HYDRATION

In Health Connect Hub → Send to Health, the user selects Hydration and taps Write to Health Connect. MacroFlow saves the selected date’s water volume logged in MacroFlow, excluding synced water. This lets users see their intake in other authorized health apps without retyping it. Sending again updates the same daily record.

#### StepsCadence/Steps · READ_STEPS

When the user enables Steps in Health Connect Hub, MacroFlow reads the daily step total from Health Connect. Today → More tools → Exercise shows the count for the selected date so users can compare walking with their meals and logged exercise without entering steps manually. MacroFlow never reads step cadence, pace or individual step timestamps.

#### Active calories burned · READ_ACTIVE_CALORIES_BURNED

When the user enables Active calories, MacroFlow sums activity calories recorded in Health Connect by day. Today → More tools → Exercise adds the daily amount to the exercise log. Users can compare their food intake with activity calories without re-entering workouts.

#### Basal metabolic rate · READ_BASAL_METABOLIC_RATE

When the user enables Basal metabolic rate, MacroFlow reads resting energy in kcal per day. Today → More tools → Exercise shows that rate and combines it with active calories when available. Users can compare estimated daily energy use, including rest, with their food intake.

#### Weight · READ_WEIGHT

When the user enables Weight, MacroFlow reads dated weigh-ins from Health Connect. Progress → Weight plots readings and weekly averages so users can follow longer-term weight changes without copying measurements from another app. Manual weigh-ins take priority on the same date.

#### Nutrition · WRITE_NUTRITION

In Health Connect Hub → Send to Health, the user selects Nutrition and taps Write to Health Connect. MacroFlow saves daily calories, protein, carbohydrates, fat, saturated fat, fiber, sugar and sodium for the displayed date. Users can view nutrition alongside activity in other authorized apps without logging meals twice. Sending again updates the same daily record.

#### If there is one Hydration field

Today → Water reads water volumes from other apps via Health Connect and shows the imported amount against the daily goal, avoiding duplicate logging. In Health Connect Hub → Send to Health, users select Hydration and tap Write to Health Connect to share only water logged in MacroFlow for that date with authorized health apps. Imports exclude MacroFlow’s exports. Sending again updates the same daily record.

#### Review walkthrough

1. On Android, use a Health Connect profile with recent body fat, steps and water records from another app. No MacroFlow account is needed.
2. Open **Today → + → More tools → Health Connect Hub**. Choose **Steps**, **Body fat** and **Hydration**, then tap **Connect Health Connect**. Approve read access in Android. If already connected, tap **Sync Last 14 Days**.
3. Check **Progress → Weight** for the latest dated body fat percentage. For a day with data, check **Today → Water** for the imported volume and **Today → More tools → Exercise** for steps.
4. Log 250 ml in **Today → Water**. Open the Hub, then **Send to Health → Hydration → Write to Health Connect**. Approve hydration write access. Verify that the daily MacroFlow record in Health Connect excludes water from other apps.
5. **Manage Permissions** opens Android settings. **Import File → Remove imported** removes imported activity, body fat, weigh-ins and water attributed to Health Connect, and turns off automatic sync. Sync on open is optional and covers seven days. Writes are always manual.

#### Resubmission

Save the revised explanations in Play Console. Check that the [public privacy policy](https://manilaladarsh-hash.github.io/macroflow/privacy.html) opens without signing in. Edit the release on the affected track, replace the rejected bundle with signed version 3.83.0 (85) and save the release notes. Check **Publishing overview** for the declaration and release changes, then choose **Send changes for review**. A new bundle by itself does not update the declaration. Wait for Google's decision.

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
  • Choose which data to import from Health Connect. See steps, activity calories, resting energy, weight, body fat and water in your diary and progress views. Send daily nutrition or water totals when you choose.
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
