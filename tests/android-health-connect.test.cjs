const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { app } = require('./harness.cjs');

const ROOT = path.join(__dirname, '..');

function attachMockAndroidCapacitor(ctx, overrides = {}) {
    const calls = {
        statusBar: [],
        haptics: [],
        share: [],
        fsWrites: [],
        notificationsCanceled: [],
        notificationsScheduled: [],
        hcSyncArgs: [],
        hcWritePayloads: [],
        exited: 0
    };

    const hcStatus = {
        available: true,
        sdkStatus: 'AVAILABLE',
        grantedPermissions: [
            'android.permission.health.READ_STEPS',
            'android.permission.health.READ_ACTIVE_CALORIES_BURNED',
            'android.permission.health.READ_BASAL_METABOLIC_RATE',
            'android.permission.health.READ_WEIGHT',
            'android.permission.health.READ_BODY_FAT',
            'android.permission.health.READ_HYDRATION',
            'android.permission.health.WRITE_NUTRITION',
            'android.permission.health.WRITE_HYDRATION'
        ],
        missingPermissions: [],
        hasReadAccess: true,
        hasWriteAccess: true,
        ...(overrides.hcStatus || {})
    };

    ctx.window.Capacitor = {
        isNativePlatform: () => true,
        getPlatform: () => 'android',
        Plugins: {
            App: {
                addListener: async () => ({ remove: () => {} }),
                getLaunchUrl: async () => ({ url: '' }),
                exitApp: async () => {
                    calls.exited++;
                }
            },
            StatusBar: {
                setStyle: async opts => calls.statusBar.push({ op: 'style', ...opts }),
                setBackgroundColor: async opts => calls.statusBar.push({ op: 'bg', ...opts })
            },
            Haptics: {
                impact: async opts => calls.haptics.push(opts)
            },
            Filesystem: {
                writeFile: async opts => {
                    calls.fsWrites.push(opts);
                    return { uri: `file:///cache/${opts.path}` };
                }
            },
            Share: {
                share: async opts => {
                    calls.share.push(opts);
                }
            },
            LocalNotifications: {
                checkPermissions: async () => ({ display: 'granted' }),
                requestPermissions: async () => ({ display: 'granted' }),
                createChannel: async () => {},
                cancel: async opts => calls.notificationsCanceled.push(opts),
                schedule: async opts => calls.notificationsScheduled.push(opts)
            },
            SplashScreen: {
                hide: async () => {}
            },
            HealthConnect: {
                getStatus: async () => hcStatus,
                requestPermissions: async () => hcStatus,
                syncRecentData: async opts => {
                    calls.hcSyncArgs.push(opts);
                    return (
                        overrides.syncResponse || {
                            days: [
                                {
                                    date: '2026-10-04',
                                    steps: 9420,
                                    active: 510,
                                    resting: 1710,
                                    weightKg: 75.4,
                                    bodyFat: 16.4,
                                    waterMl: 2300
                                },
                                {
                                    date: '2026-10-05',
                                    steps: 10850,
                                    active: 620,
                                    resting: 1720,
                                    weightKg: 75.1,
                                    bodyFat: 16.2,
                                    waterMl: 2600
                                }
                            ],
                            from: '2026-10-04',
                            to: '2026-10-05'
                        }
                    );
                },
                writeDailyNutrition: async payload => {
                    calls.hcWritePayloads.push(payload);
                    return {
                        writtenNutrition: payload.calories > 0,
                        writtenHydration: payload.waterMl > 0,
                        recordId: `macroflow-nutrition-${payload.date}`,
                        date: payload.date
                    };
                },
                openHealthConnectSettings: async () => ({ opened: true }),
                openPlayStoreInstall: async () => ({ opened: true })
            }
        }
    };
    return calls;
}

test('web environment safely reports non-native and preserves Apple Health defaults', () => {
    const { run } = app();
    assert.equal(run('isNativeCapacitor()'), false);
    assert.equal(run('isNativeAndroid()'), false);
    run('renderAndroidHealthConnectUI()');
    assert.equal(run('byId("health-sync-title-text").innerText'), 'Apple Health Hub');
    assert.equal(run('byId("health-connect-native-box").classList.contains("hidden")'), true);
    assert.equal(run('byId("health-apple-autosync-box").classList.contains("hidden")'), false);
});

test('Android Health Connect 2-way sync reads metrics, clamps <=30 days, and writes daily nutrition', async () => {
    const { run, context } = app('2026-10-05T15:00:00Z');
    const calls = attachMockAndroidCapacitor(context);

    assert.equal(run('isNativeCapacitor()'), true);
    assert.equal(run('isNativeAndroid()'), true);

    run('appState.bodyProfile.unit = "kg"; appState.currentDate = "2026-10-05";');
    run('renderAndroidHealthConnectUI()');
    assert.equal(run('byId("health-sync-title-text").innerText'), 'Health Connect Hub');
    assert.equal(run('byId("health-connect-native-box").classList.contains("hidden")'), false);
    assert.equal(run('byId("health-apple-autosync-box").classList.contains("hidden")'), true);

    // Syncing with 90 days must be clamped to Health Connect's 30-day non-restricted window
    const summary = await run('syncAndroidHealthConnect(90, false)');
    assert.ok(summary, 'Expected summary from Health Connect sync');
    assert.equal(calls.hcSyncArgs[0].days, 30);
    assert.equal(summary.origin, 'health-connect');
    assert.equal(summary.counts.steps, 2);
    assert.equal(summary.counts.weight, 2);
    assert.equal(run('appState.activity["2026-10-05"].steps'), 10850);
    assert.equal(run('appState.activity["2026-10-05"].caloriesOut'), 2340); // 620 active + 1720 resting
    assert.equal(run('appState.activity["2026-10-05"].source'), 'health-connect');
    assert.equal(run('appState.lastHealthSync.origin'), 'health-connect');
    assert.equal(run('appState.dailyLogs["2026-10-05"].water'), 2.6);

    // Body fat line attributes Health Connect
    run('renderBodyFatLine()');
    assert.match(run('byId("weight-bodyfat").innerText'), /from Health Connect/);

    // Log a meal and test 2-way Nutrition write-back to Health Connect
    run(`
        appState.dailyLogs["2026-10-05"].meals.lunch = [{
            name: "Chicken & Rice Bowl",
            calories: 640,
            protein: 52,
            carbs: 68,
            fats: 16,
            fiber: 7,
            sugar: 4,
            saturatedFat: 3,
            servingSize: 1,
            servingUnit: "bowl",
            micros: { sodium: 540 }
        }];
    `);
    const wrote = await run('writeTodayToAndroidHealthConnect()');
    assert.equal(wrote, true);
    assert.equal(calls.hcWritePayloads.length, 1);
    assert.equal(calls.hcWritePayloads[0].date, '2026-10-05');
    assert.equal(calls.hcWritePayloads[0].calories, 640);
    assert.equal(calls.hcWritePayloads[0].protein, 52);
    assert.equal(calls.hcWritePayloads[0].sodiumMg, 540);
    assert.equal(calls.hcWritePayloads[0].waterMl, 2600);
});

test('Android hardware back button unwinds modals -> returns to Today -> double-tap exits', () => {
    const { run, context } = app('2026-10-05T15:00:00Z');
    const calls = attachMockAndroidCapacitor(context);

    run('switchTab("progress"); openHealthSync("guide");');
    assert.equal(run('overlayStack.includes("modal-health-sync")'), true);

    assert.equal(run('handleAndroidBackNavigation()'), 'closed-overlay');
    assert.equal(run('overlayStack.includes("modal-health-sync")'), false);

    assert.equal(run('handleAndroidBackNavigation()'), 'switched-tab');
    assert.equal(run('appState.activeTab'), 'nutrition');

    assert.equal(run('handleAndroidBackNavigation()'), 'armed-exit');
    assert.equal(calls.exited, 0);

    assert.equal(run('handleAndroidBackNavigation()'), 'exit');
    assert.equal(calls.exited, 1);
});

test('Android App Shortcuts deep links, daily reminders, native share, and SW suppression', async () => {
    const { run, context } = app('2026-10-05T15:00:00Z');
    const calls = attachMockAndroidCapacitor(context);

    // App shortcut deep links
    run('appState.currentDate = "2026-10-05";');
    assert.equal(run('handleNativeDeepLink("macroflow://water")'), true);
    assert.equal(run('appState.dailyLogs["2026-10-05"].water'), 0.25);

    assert.equal(run('handleNativeDeepLink("macroflow://log")'), true);
    assert.equal(run('overlayStack.includes("modal-log")'), true);
    run('closeLogSheet()');

    // Local daily meal & hydration reminders
    await run('updateReminderPreference("enabled", true)');
    assert.equal(calls.notificationsScheduled.length, 1);
    assert.equal(calls.notificationsScheduled[0].notifications.length, 3); // breakfast, lunch, dinner default on
    await run('updateReminderPreference("water", true)');
    assert.equal(calls.notificationsScheduled[1].notifications.length, 4);

    // Native share sheet for JSON backup
    run('exportData()');
    await new Promise(r => setTimeout(r, 20));
    assert.equal(calls.fsWrites.length, 1);
    assert.equal(calls.share.length, 1);
    assert.match(calls.fsWrites[0].path, /^macroflow_backup_\d{4}-\d{2}-\d{2}\.json$/);

    // Status bar sync on theme toggle
    run('setThemePreference("dark")');
    assert.ok(calls.statusBar.some(x => x.op === 'style' && x.style === 'DARK'));
    assert.ok(calls.statusBar.some(x => x.op === 'bg' && x.color === '#0b0e13'));
});

test('Play Store compliance files (privacy.html, capacitor.config.json, Manifest, PLAY_STORE_GUIDE.md) are properly configured', () => {
    const capCfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'capacitor.config.json'), 'utf8'));
    assert.equal(capCfg.appId, 'com.macroflow.nutrition');
    assert.equal(capCfg.webDir, 'www');
    assert.equal(capCfg.server.androidScheme, 'https');

    const privacy = fs.readFileSync(path.join(ROOT, 'privacy.html'), 'utf8');
    assert.match(privacy, /com\.macroflow\.nutrition/);
    assert.match(privacy, /Health Connect/i);
    assert.match(privacy, /Limited Use/i);

    const guide = fs.readFileSync(path.join(ROOT, 'PLAY_STORE_GUIDE.md'), 'utf8');
    assert.match(guide, /com\.macroflow\.nutrition/);
    assert.match(guide, /12.*14/i);
    assert.match(guide, /Health Apps Declaration/i);

    const manifest = fs.readFileSync(
        path.join(ROOT, 'android/app/src/main/AndroidManifest.xml'),
        'utf8'
    );
    assert.match(manifest, /android\.permission\.health\.READ_STEPS/);
    assert.match(manifest, /android\.permission\.health\.WRITE_NUTRITION/);
    assert.match(manifest, /ACTION_SHOW_PERMISSIONS_RATIONALE/);
    assert.match(manifest, /VIEW_PERMISSION_USAGE/);
    assert.match(manifest, /android:resizeableActivity="true"/);
    assert.match(manifest, /android\.hardware\.camera" android:required="false"/);
    assert.doesNotMatch(manifest, /screenOrientation="portrait"/);

    const varsGradle = fs.readFileSync(path.join(ROOT, 'android/variables.gradle'), 'utf8');
    assert.match(varsGradle, /minSdkVersion\s*=\s*26/);
    assert.match(varsGradle, /compileSdkVersion\s*=\s*36/);
    assert.match(varsGradle, /targetSdkVersion\s*=\s*36/);

    // Regression guard: Android 12+ Theme.SplashScreen inherits android:Theme.DeviceDefault.DayNight
    // (which has a native ActionBar titled "MacroFlow") unless explicitly disabled and switched to
    // AppTheme.NoActionBar before DecorView creation / EdgeToEdge.enable().
    const lightStyles = fs.readFileSync(
        path.join(ROOT, 'android/app/src/main/res/values/styles.xml'),
        'utf8'
    );
    const nightStyles = fs.readFileSync(
        path.join(ROOT, 'android/app/src/main/res/values-night/styles.xml'),
        'utf8'
    );
    for (const [label, xml] of [
        ['values/styles.xml', lightStyles],
        ['values-night/styles.xml', nightStyles]
    ]) {
        const launchBlock = xml.match(/<style name="AppTheme\.NoActionBarLaunch"[\s\S]*?<\/style>/);
        assert.ok(launchBlock, `${label} missing AppTheme.NoActionBarLaunch`);
        assert.match(launchBlock[0], /name="android:windowActionBar">false</, `${label} launch theme must disable android:windowActionBar`);
        assert.match(launchBlock[0], /name="android:windowNoTitle">true</, `${label} launch theme must set android:windowNoTitle`);
        assert.match(launchBlock[0], /name="windowActionBar">false</, `${label} launch theme must disable windowActionBar`);
        assert.match(launchBlock[0], /name="windowNoTitle">true</, `${label} launch theme must set windowNoTitle`);
    }

    const mainActivity = fs.readFileSync(
        path.join(ROOT, 'android/app/src/main/java/com/macroflow/nutrition/MainActivity.java'),
        'utf8'
    );
    const splashIdx = mainActivity.indexOf('SplashScreen.installSplashScreen(this)');
    const themeIdx = mainActivity.indexOf('setTheme(R.style.AppTheme_NoActionBar)');
    const superIdx = mainActivity.indexOf('super.onCreate(savedInstanceState)');
    const edgeIdx = mainActivity.indexOf('EdgeToEdge.enable(this)');
    assert.ok(splashIdx !== -1 && themeIdx !== -1 && superIdx !== -1 && edgeIdx !== -1, 'MainActivity lifecycle calls missing');
    assert.ok(splashIdx < superIdx && themeIdx < superIdx, 'MainActivity must swap out of Theme.SplashScreen before super.onCreate()');
    assert.ok(edgeIdx > superIdx, 'MainActivity must call EdgeToEdge.enable() AFTER super.onCreate() so DecorView is never inflated with a native ActionBar');

    const css = fs.readFileSync(path.join(ROOT, 'styles/app.css'), 'utf8');
    assert.match(css, /--safe-top:\s*max\(env\(safe-area-inset-top,\s*0px\),\s*var\(--safe-area-inset-top,\s*0px\)\)/);
    assert.match(css, /--safe-bottom:\s*max\(env\(safe-area-inset-bottom,\s*0px\),\s*var\(--safe-area-inset-bottom,\s*0px\)\)/);
});
