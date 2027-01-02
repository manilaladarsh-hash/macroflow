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
    run("addWater(250); setHealthHubTab('export');");
    assert.equal(await run('writeTodayToAndroidHealthConnect()'), false);
    assert.equal(calls.hcWritePayloads.length, 0);
    run("hcChoice('WRITE_NUTRITION').checked = hcChoice('WRITE_HYDRATION').checked = true");
    const wrote = await run('writeTodayToAndroidHealthConnect()');
    assert.equal(wrote, true);
    assert.equal(calls.hcWritePayloads.length, 1);
    assert.equal(calls.hcWritePayloads[0].date, '2026-10-05');
    assert.equal(calls.hcWritePayloads[0].calories, 640);
    assert.equal(calls.hcWritePayloads[0].protein, 52);
    assert.equal(calls.hcWritePayloads[0].sodiumMg, 540);
    assert.equal(calls.hcWritePayloads[0].waterMl, 250);
    await run('syncAndroidHealthConnect()');
    assert.equal(run('dayWaterMl()'), 2850);
    assert.equal(run('localWaterMl(appState.currentDate)'), 250);
});

function permissionScenario() {
    const harness = app('2026-10-05T15:00:00Z');
    const response = { days: [{ date: '2026-10-05', steps: 7120 }] };
    const calls = attachMockAndroidCapacitor(harness.context, { syncResponse: response });
    const hc = harness.context.window.Capacitor.Plugins.HealthConnect;
    const requests = [];
    const grants = new Set();
    const allowed = new Set();
    hc.getStatus = async () => ({
        available: true,
        sdkStatus: 'AVAILABLE',
        grantedPermissions: [...grants],
        hasReadAccess: [...grants].some(p => p.includes('.READ_')),
        hasWriteAccess: [...grants].some(p => p.includes('.WRITE_'))
    });
    hc.requestPermissions = async options => {
        requests.push(JSON.parse(JSON.stringify(options)));
        for (const p of options.permissions) if (allowed.has(p)) grants.add(p);
        return hc.getStatus();
    };
    harness.run('appState.currentDate = "2026-10-05"');
    return { ...harness, calls, requests, allowed, grants, response };
}

test('Health Connect does not prompt on sync and only requests selected read permissions', async () => {
    const { run, calls, requests, allowed, grants } = permissionScenario();
    assert.equal(await run('syncAndroidHealthConnect(7, true)'), null);
    assert.equal(await run('syncAndroidHealthConnect(14, false)'), null);
    assert.equal(await run('connectAndroidHealthConnect()'), false);
    assert.deepEqual(requests, []);
    run("hcChoice('READ_STEPS').checked = true");
    assert.equal(await run('connectAndroidHealthConnect()'), false);
    assert.equal(calls.hcSyncArgs.length, 0);
    const steps = 'android.permission.health.READ_STEPS';
    assert.deepEqual(requests, [{ action: 'read', permissions: [steps] }]);
    allowed.add(steps);
    run("hcChoice('READ_STEPS').checked = true");
    assert.equal(await run('connectAndroidHealthConnect()'), true);
    assert.equal(calls.hcSyncArgs[0].days, 14);
    assert.equal(run('appState.activity[appState.currentDate].steps'), 7120);
    assert.equal(run("hcChoice('READ_STEPS').disabled"), true);
    grants.clear();
    assert.equal(await run('syncAndroidHealthConnect(7, true)'), null);
    assert.equal(calls.hcSyncArgs.length, 1);
    assert.equal(run("hcChoice('READ_STEPS').checked"), false);
});

test('Send to Health respects partial grants and excludes unselected nutrition from the bridge', async () => {
    const { run, calls, requests, allowed, grants } = permissionScenario();
    const water = 'android.permission.health.WRITE_HYDRATION';
    const food = 'android.permission.health.WRITE_NUTRITION';
    allowed.add(water);
    run(`addWater(250);
         getDayLog().meals.lunch = [{ name: 'Pasta', calories: 400, protein: 16, carbs: 70, fats: 6 }];
         prepareHealthExport();
         hcChoice('WRITE_HYDRATION').checked = hcChoice('WRITE_NUTRITION').checked = true;`);
    assert.equal(await run('writeTodayToAndroidHealthConnect()'), true);
    assert.deepEqual(requests, [{ action: 'write', permissions: [food, water] }]);
    assert.equal(run('androidHealthConnectStatus.hasReadAccess'), false);
    grants.add(food);
    run("prepareHealthExport(); hcChoice('WRITE_HYDRATION').checked = true");
    assert.equal(await run('writeTodayToAndroidHealthConnect()'), true);
    assert.equal(requests.length, 1);
    for (const payload of calls.hcWritePayloads) {
        assert.deepEqual({ ...payload }, { date: '2026-10-05', waterMl: 250 });
    }
    run("prepareHealthExport(); hcChoice('WRITE_NUTRITION').checked = true");
    assert.equal(await run('writeTodayToAndroidHealthConnect()'), true);
    assert.equal(calls.hcWritePayloads[2].calories, 400);
    assert.equal('waterMl' in calls.hcWritePayloads[2], false);
});

test('Hydration preserves local water across sync, reload, deletion, undo and disconnect', async () => {
    const { run, response, grants } = permissionScenario();
    grants.add('android.permission.health.READ_HYDRATION');
    response.days = [{ date: '2026-10-05', waterMl: 650 }];
    run('addWater(250); appState.settings.healthConnectAutoSync = true;');
    await run('syncAndroidHealthConnect()');
    run('loadStateFromLocalStorage()');
    assert.equal(run('dayWaterMl()'), 900);
    assert.equal(run('localWaterMl(appState.currentDate)'), 250);
    await run('syncAndroidHealthConnect()');
    assert.equal(run('dayWaterMl()'), 900);
    response.days = [];
    await run('syncAndroidHealthConnect()');
    assert.equal(run('dayWaterMl()'), 900, 'Missing read scope must not clear water');
    response.waterFrom = response.waterThrough = '2026-10-05';
    run('let undoSync; showToast = (msg, error, action) => { if (action) undoSync = action.onClick; }');
    await run('syncAndroidHealthConnect()');
    assert.equal(run('dayWaterMl()'), 250);
    run('undoSync()');
    assert.equal(run('dayWaterMl()'), 900);
    assert.equal(run('localWaterMl(appState.currentDate)'), 250);
    run('openConfirmDialog = opts => opts.onConfirm(); removeImportedHealthData()');
    assert.equal(run('dayWaterMl()'), 250);
    assert.equal(run('appState.settings.healthConnectAutoSync'), false);
});

test('Upgrade keeps previously synced water out of exports and counts it only once', async () => {
    const { run, response, grants } = permissionScenario();
    grants.add('android.permission.health.READ_HYDRATION');
    run(`ensureDayLog(appState.currentDate).water = 0.65;
        appState.lastHealthSync = {origin:'health-connect', counts:{water:1}, from:appState.currentDate, to:appState.currentDate};
        saveStateToLocalStorage(); loadStateFromLocalStorage(); addWater(250);
        loadStateFromLocalStorage();`);
    assert.equal(run('localWaterMl(appState.currentDate)'), 250);
    response.days = [{ date: '2026-10-05', waterMl: 650 }];
    await run('syncAndroidHealthConnect()');
    assert.equal(run('dayWaterMl()'), 900);
    assert.equal(run('localWaterMl(appState.currentDate)'), 250);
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
    assert.ok(calls.statusBar.some(x => x.op === 'bg' && x.color === '#000000'));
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
    const healthPermissions = [...manifest.matchAll(/android\.permission\.health\.(\w+)/g)].map(m => m[1]).sort();
    const permissionChoices = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const choices = [...permissionChoices.matchAll(/id="hc-((?:READ|WRITE)_\w+)"/g)].map(m => m[1]).sort();
    assert.equal(healthPermissions.length, 8);
    assert.deepEqual(choices, healthPermissions);
    for (const name of healthPermissions) assert.ok(guide.includes(name), name);
    assert.match(guide, /StepsCadence\/Steps/);
    assert.match(privacy, /step cadence/i);
    assert.match(privacy, /Progress → Weight/);
    assert.match(privacy, /Today → Water/);
    const plugin = fs.readFileSync(
        path.join(ROOT, 'android/app/src/main/java/com/macroflow/nutrition/HealthConnectPlugin.kt'), 'utf8'
    );
    assert.match(plugin, /StepsRecord\.COUNT_TOTAL/);
    assert.doesNotMatch(plugin, /StepsCadenceRecord/);
    assert.match(plugin, /dataOrigin\.packageName == ctx\.packageName/);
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

test('Play Store Android mode removes all Apple/iOS references across Health Hub, Settings, Log Sheet, Exercise, Insights, Omnibox & Groceries while Web retains Apple Health', () => {
    const APPLE_LEAK_RE = /apple|iphone|shortcuts|health auto export|export\.xml|app store|reminders/i;
    const APPLE_LOGO_PATH_RE = /M16\.36 12\.74/;

    // 1. Android Native Play Store mode: ZERO Apple leaks
    const { run, context } = app('2026-10-05T15:00:00Z');
    attachMockAndroidCapacitor(context);
    run(`
        const trackAttrs = (id) => {
            const el = byId(id);
            el.__attrs = {};
            el.setAttribute = (k, v) => { el.__attrs[k] = String(v); };
            el.getAttribute = (k) => el.__attrs[k] ?? null;
        };
        trackAttrs('hc-ecosystem-guide-toggle');
        trackAttrs('health-sync-banner');
        initAndroidNativeRuntime();
    `);

    // Open Health Hub with every reason (including fallback reasons) and inspect all 3 tabs
    for (const reason of ['guide', 'no-data', 'paste', 'diagnose']) {
        run(`openHealthSync(${JSON.stringify(reason)})`);
        const msg = run('byId("health-sync-message").innerText');
        assert.doesNotMatch(msg, APPLE_LEAK_RE, `openHealthSync(${reason}) leaked Apple text: ${msg}`);
        assert.match(msg, /Google Health Connect/i);
    }

    // Tab 1: Google Health Connect + Android Ecosystem guide toggle
    assert.equal(run('byId("health-sync-title-text").innerText'), 'Health Connect Hub');
    assert.equal(run('byId("health-hub-tab-sync-label").innerText'), 'Health Connect');
    assert.equal(run('byId("health-connect-native-box").classList.contains("hidden")'), false);
    assert.equal(run('byId("health-apple-autosync-box").classList.contains("hidden")'), true);
    assert.equal(run('byId("health-apple-paste-wrap").classList.contains("hidden")'), true);
    assert.equal(run('byId("health-sync-guide-toggle").classList.contains("hidden")'), true);
    assert.equal(run('byId("health-sync-guide").classList.contains("hidden")'), true);

    assert.equal(run('byId("hc-ecosystem-guide").classList.contains("hidden")'), true);
    run('toggleHealthConnectEcoGuide()');
    assert.equal(run('byId("hc-ecosystem-guide").classList.contains("hidden")'), false);
    assert.equal(run('byId("hc-ecosystem-guide-toggle").getAttribute("aria-expanded")'), 'true');

    // Verify pre-rendered index.html Android panels contain Google Health Connect ecosystem & zero Apple copy
    const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const hcBoxHtml = indexHtml.match(/id="health-connect-native-box"[\s\S]*?<div id="health-apple-autosync-box"/)?.[0] || '';
    assert.match(hcBoxHtml, /GOOGLE HEALTH CONNECT/i);
    assert.match(hcBoxHtml, /Samsung Health/i);
    assert.match(hcBoxHtml, /Fitbit/i);
    assert.match(hcBoxHtml, /Google Fit/i);
    assert.match(hcBoxHtml, /Pixel Watch \/ Wear OS/i);
    assert.match(hcBoxHtml, /Garmin/i);
    assert.match(hcBoxHtml, /Oura/i);
    assert.doesNotMatch(hcBoxHtml.replace(/id="health-apple-autosync-box"/, ''), APPLE_LEAK_RE);

    const androidPillsHtml = indexHtml.match(/id="health-file-pills-android"[\s\S]*?<\/div>/)?.[0] || '';
    assert.match(androidPillsHtml, /Samsung Health CSV/i);
    assert.match(androidPillsHtml, /Fitbit/i);
    assert.match(androidPillsHtml, /Google Fit/i);
    assert.doesNotMatch(androidPillsHtml, APPLE_LEAK_RE);

    const androidGuideHtml = indexHtml.match(/id="health-file-guide-android"[\s\S]*?<\/div>/)?.[0] || '';
    assert.match(androidGuideHtml, /Samsung Health/i);
    assert.match(androidGuideHtml, /Google Fit/i);
    assert.doesNotMatch(androidGuideHtml, APPLE_LEAK_RE);

    // Tab 2: Import File — Android badges & guide visible, Apple badges & guide hidden
    run('setHealthHubTab("file")');
    assert.equal(run('byId("health-file-pills-apple").classList.contains("hidden")'), true);
    assert.equal(run('byId("health-file-pills-android").classList.contains("hidden")'), false);
    assert.equal(run('byId("health-file-guide-apple").classList.contains("hidden")'), true);
    assert.equal(run('byId("health-file-guide-android").classList.contains("hidden")'), false);
    const sampleBtnLabel = run('byId("health-sample-json-label").innerText');
    assert.doesNotMatch(sampleBtnLabel, APPLE_LEAK_RE);
    assert.match(sampleBtnLabel, /Android/i);

    // Sample import on Android uses SamsungHealth-Fitbit-Sample.json and health-connect origin
    run('loadSampleHealthAutoExportJson()');
    assert.equal(run('pendingHealthImport.origin'), 'health-connect');
    assert.equal(run('pendingHealthImport.files[0]'), 'SamsungHealth-Fitbit-Sample.json');

    // Tab 3: Send to Health — Write to Health Connect visible, Apple Shortcuts guide hidden
    run('openHealthSync("export")');
    assert.equal(run('byId("health-writeback-kicker-text").innerText'), 'NUTRITION READY FOR HEALTH CONNECT');
    assert.equal(run('byId("health-write-shortcut-label").innerText'), 'Write to Health Connect');
    assert.equal(run('byId("health-apple-writeback-guide").classList.contains("hidden")'), true);
    assert.equal(run('byId("health-connect-writeback-guide").classList.contains("hidden")'), false);

    // Settings Sync card, Log Sheet, Exercise sync row, Grocery copy button
    assert.match(run('byId("settings-health-heading").innerText'), /Google Health Connect/i);
    assert.doesNotMatch(run('byId("settings-health-heading").innerText'), APPLE_LEAK_RE);
    assert.doesNotMatch(run('byId("settings-health-sub").innerText'), APPLE_LEAK_RE);
    assert.doesNotMatch(run('byId("settings-health-desc").innerHTML'), APPLE_LEAK_RE);
    assert.match(run('byId("settings-health-desc").innerHTML'), /Samsung Health/i);
    assert.equal(run('byId("log-sheet-health-label").innerText'), 'Health Connect Hub');
    assert.match(run('byId("log-sheet-health-sub").innerText'), /Samsung Health/i);
    assert.doesNotMatch(run('byId("log-sheet-health-icon").innerHTML'), APPLE_LOGO_PATH_RE);
    assert.doesNotMatch(run('byId("exercise-health-sync-icon").innerHTML'), APPLE_LOGO_PATH_RE);
    assert.equal(run('byId("exercise-health-sync-label").innerText'), 'Sync Health Connect');
    assert.equal(run('byId("exercise-health-chip-label").innerText'), 'Health Connect');
    assert.equal(run('byId("health-sync-banner").getAttribute("aria-label")'), 'Google Health Connect');
    assert.equal(run('byId("grocery-copy-reminders-label").innerText'), 'Copy for Keep / Notes');

    // Omnibox quick actions on Android show Health Connect, zero Apple
    run('renderOmniboxResultsList("")');
    const omniHtml = run('byId("omnibox-results").innerHTML + "\\n" + (byId("omnibox-results").children || []).map(c => c.innerHTML).join("\\n")');
    assert.match(omniHtml, /Health Connect Hub/);
    assert.doesNotMatch(omniHtml, APPLE_LEAK_RE);

    // Weekly Report & Exercise attribution on Android — zero Apple logo or Apple text
    run(`
        appState.currentDate = "2026-10-05";
        appState.activity["2026-10-05"] = { steps: 9120, caloriesOut: 2410, source: "health-connect" };
        appState.lastHealthSync = { at: new Date().toISOString(), from: "2026-10-05", to: "2026-10-05", counts: { steps: 1, calories: 1, weight: 0 }, origin: "health-connect" };
        renderExerciseSection();
        renderWeeklyReport();
    `);
    assert.match(run('byId("steps-line").innerText'), /from Health Connect/);
    assert.match(run('byId("steps-line").innerText'), /so far/);
    assert.doesNotMatch(run('byId("weekly-report").innerHTML'), APPLE_LOGO_PATH_RE);

    // 2. Web / GitHub mode MUST preserve full Apple Health experience
    const web = app('2026-10-05T15:00:00Z');
    web.run('initAndroidNativeRuntime(); openHealthSync("guide");');
    assert.equal(web.run('byId("health-sync-title-text").innerText'), 'Apple Health Hub');
    assert.equal(web.run('byId("health-hub-tab-sync-label").innerText'), 'iPhone Auto-Sync');
    assert.equal(web.run('byId("health-apple-autosync-box").classList.contains("hidden")'), false);
    assert.equal(web.run('byId("health-connect-native-box").classList.contains("hidden")'), true);
    assert.equal(web.run('byId("health-file-pills-apple").classList.contains("hidden")'), false);
    assert.equal(web.run('byId("health-file-pills-android").classList.contains("hidden")'), true);
    assert.equal(web.run('byId("health-file-guide-apple").classList.contains("hidden")'), false);
    assert.equal(web.run('byId("health-file-guide-android").classList.contains("hidden")'), true);
    assert.equal(web.run('byId("health-write-shortcut-label").innerText'), 'Open in Apple Shortcuts');
    assert.equal(web.run('byId("grocery-copy-reminders-label").innerText'), 'Copy for Reminders');
    web.run('renderOmniboxResultsList("")');
    assert.match(
        web.run('byId("omnibox-results").innerHTML + "\\n" + (byId("omnibox-results").children || []).map(c => c.innerHTML).join("\\n")'),
        /Apple Health Hub/
    );
});

test('parseSamsungHealthCsv natively imports Samsung Health 2-line-header CSV exports (steps, calories, weight & body fat)', () => {
    const { run, context } = app('2026-10-05T15:00:00Z');
    attachMockAndroidCapacitor(context);

    // Real Samsung Health step_daily_trend CSV format (metadata line 1, header line 2, epoch-ms day_time, source_type -2 = merged total)
    const stepsCsv = [
        'com.samsung.shealth.step_daily_trend,1,1',
        'binning_data,update_time,create_time,source_pkg_name,source_type,count,speed,distance,calorie,deviceuuid,pkg_name,datauuid,day_time,',
        'blob,2026-10-04 23:55:00,2026-10-04 00:00:00,com.sec.android.app.shealth,0,5120,1.2,3900,210.4,dev1,com.sec.android.app.shealth,u1,1791072000000,',
        'blob,2026-10-04 23:59:00,2026-10-04 00:00:00,com.sec.android.app.shealth,-2,9840,1.3,7420,415.6,all,com.sec.android.app.shealth,u2,1791072000000,',
        'blob,2026-10-05 20:10:00,2026-10-05 00:00:00,com.sec.android.app.shealth,-2,11420,1.4,8650,512.2,all,com.sec.android.app.shealth,u3,1791158400000,'
    ].join('\n');

    const weightCsv = [
        'com.samsung.health.weight,1,1',
        'start_time,weight,body_fat,muscle_mass,deviceuuid,',
        '2026-10-05 07:15:00,74.8,15.9,34.2,scale1,'
    ].join('\n');

    const stepRes = run(`parseSamsungHealthCsv("com.samsung.shealth.step_daily_trend.20261005.csv", ${JSON.stringify(stepsCsv)})`);
    assert.ok(stepRes, 'Expected parsed Samsung Health steps CSV');
    assert.equal(stepRes.origin, 'samsung-health');
    assert.equal(stepRes.days['2026-10-04'].steps, 9840); // picked merged source_type=-2
    assert.equal(stepRes.days['2026-10-04'].active, 416);
    assert.equal(stepRes.days['2026-10-05'].steps, 11420);
    assert.equal(stepRes.days['2026-10-05'].active, 512);

    const wtRes = run(`parseSamsungHealthCsv("com.samsung.health.weight.20261005.csv", ${JSON.stringify(weightCsv)})`);
    assert.ok(wtRes, 'Expected parsed Samsung Health weight CSV');
    assert.equal(wtRes.origin, 'samsung-health');
    assert.equal(wtRes.weightUnit, 'kg');
    assert.equal(wtRes.days['2026-10-05'].weight, 74.8);
    assert.equal(wtRes.days['2026-10-05'].bodyFat, 15.9);

    // Apply merged Samsung Health import and confirm attribution
    run(`
        appState.bodyProfile.unit = "kg";
        appState.currentDate = "2026-10-05";
        const r1 = parseSamsungHealthCsv("com.samsung.shealth.step_daily_trend.csv", ${JSON.stringify(stepsCsv)});
        const r2 = parseSamsungHealthCsv("com.samsung.health.weight.csv", ${JSON.stringify(weightCsv)});
        const merged = mergeHealthResults([r1, r2]);
        applyHealthImport(merged);
        renderBodyFatLine();
        renderExerciseSection();
    `);
    assert.equal(run('appState.activity["2026-10-05"].steps'), 11420);
    assert.equal(run('appState.activity["2026-10-05"].source'), 'samsung-health');
    assert.match(run('byId("weight-bodyfat").innerText'), /from Samsung Health/);
    assert.match(run('byId("steps-line").innerText'), /from Samsung Health/);
});

