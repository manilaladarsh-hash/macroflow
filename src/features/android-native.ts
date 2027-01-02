// MacroFlow v3.1 — Native Android (Capacitor 8) & Android Health Connect Bridge
// Compiled via `tsconfig.json` (`"outFile": "dist/app.js"`, shared global scope — no ES module syntax).
// Zero-regression design: on web/iOS/desktop this layer safely no-ops and preserves Apple Health & browser exports.

interface CapacitorGlobal {
    isNativePlatform?: () => boolean;
    getPlatform?: () => string;
    Plugins?: Record<string, any>;
}

function getCapacitorGlobal(): CapacitorGlobal | null {
    if (typeof window === 'undefined') return null;
    const cap = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
    return cap && typeof cap === 'object' ? cap : null;
}

function isNativeCapacitor(): boolean {
    const cap = getCapacitorGlobal();
    if (!cap) return false;
    if (typeof cap.isNativePlatform === 'function') {
        try {
            return Boolean(cap.isNativePlatform());
        } catch (_e) {
            return false;
        }
    }
    const p = typeof cap.getPlatform === 'function' ? cap.getPlatform() : '';
    return p === 'android' || p === 'ios';
}

function isNativeAndroid(): boolean {
    if (!isNativeCapacitor()) return false;
    const cap = getCapacitorGlobal();
    const p = typeof cap?.getPlatform === 'function' ? cap.getPlatform() : '';
    return p === 'android';
}

function getCapPlugin(name: string): Record<string, any> | null {
    const cap = getCapacitorGlobal();
    const plugin = cap?.Plugins?.[name];
    return plugin && typeof plugin === 'object' ? plugin : null;
}

// ============================================================================
// Android Health Connect 2-Way Bridge
// ============================================================================

let androidHealthConnectStatus: AndroidHealthConnectStatus = {
    available: false,
    sdkStatus: 'WEB_PREVIEW',
    grantedPermissions: [],
    missingPermissions: [],
    hasReadAccess: false,
    hasWriteAccess: false
};

const HC_READ_TYPES = ['READ_STEPS', 'READ_BODY_FAT', 'READ_HYDRATION', 'READ_WEIGHT',
    'READ_ACTIVE_CALORIES_BURNED', 'READ_BASAL_METABOLIC_RATE'] as const;
const HC_WRITE_TYPES = ['WRITE_NUTRITION', 'WRITE_HYDRATION'] as const;
const hcPermission = (id: string): string => 'android.permission.health.' + id;
const hcChoice = (id: string): HTMLInputElement => domEl('hc-' + id);
let healthPermissionPending = false;

function resetHealthChoices(): void {
    for (const type of [...HC_READ_TYPES, ...HC_WRITE_TYPES]) hcChoice(type).checked = false;
}

function selectedReadPermissions(): string[] {
    return HC_READ_TYPES.filter(type => hcChoice(type).checked && !hcChoice(type).disabled).map(hcPermission);
}

function updateHealthReadButtons(): void {
    const status = androidHealthConnectStatus;
    const adding = selectedReadPermissions().length > 0;
    const connect = domEl('hc-connect-btn');
    connect.disabled = !adding || healthPermissionPending;
    connect.classList.toggle('hidden', !status.available || (status.hasReadAccess && !adding));
    domEl('hc-connect-label').innerText = status.hasReadAccess ? 'Allow & sync' : 'Connect Health Connect';
    domEl('hc-sync-now-btn').classList.toggle('hidden', !status.available || !status.hasReadAccess || adding);
}

function prepareHealthExport(): void {
    const payload = buildTodayAppleHealthExportPayload();
    const water = localWaterMl(payload.date);
    hcChoice('WRITE_NUTRITION').disabled = !payload.calories;
    hcChoice('WRITE_HYDRATION').disabled = !water;
    for (const type of HC_WRITE_TYPES) hcChoice(type).checked = false;
    domEl('hc-send-food').innerText = payload.calories
        ? 'Send calories, macros, fiber, sugar, saturated fat and sodium.' : 'Log a meal to send nutrition.';
    domEl('hc-send-water').innerText = water
        ? `Send ${water.toLocaleString('en-US')} ml logged here to your other health apps.`
        : 'Log water in MacroFlow to send hydration.';
    updateHealthWriteButton();
}

function updateHealthWriteButton(): void {
    domEl('health-write-shortcut-btn').disabled = healthPermissionPending ||
        !HC_WRITE_TYPES.some(type => hcChoice(type).checked && !hcChoice(type).disabled);
}

async function askHealthPermissions(action: 'read' | 'write', permissions: string[]): Promise<void> {
    if (!permissions.length || healthPermissionPending) throw new Error('Choose which data to connect.');
    const hc = getCapPlugin('HealthConnect');
    if (!hc?.requestPermissions) throw new Error('Health Connect is unavailable.');
    healthPermissionPending = true;
    updateHealthReadButtons();
    updateHealthWriteButton();
    try {
        await hc.requestPermissions({ action, permissions });
    } finally {
        healthPermissionPending = false;
        await refreshAndroidHealthConnectStatus();
        updateHealthWriteButton();
    }
}

function mapHealthConnectSyncToSummary(
    response: AndroidHealthConnectSyncResponse | null | undefined
): ShortcutPayloadSummary | null {
    const rawDays: AndroidHealthConnectDayEntry[] = Array.isArray(response?.days) ? response.days : [];
    const days: Record<string, HealthDayData> = {};
    let stepsCount = 0;
    let calCount = 0;
    let weightCount = 0;
    let bodyFatCount = 0;
    let waterCount = 0;

    for (const row of rawDays) {
        if (!row || typeof row.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(row.date)) continue;
        const entry: HealthDayData = {};
        if (typeof row.steps === 'number' && Number.isFinite(row.steps) && row.steps > 0) {
            entry.steps = Math.round(row.steps);
            stepsCount++;
        }
        if (typeof row.active === 'number' && Number.isFinite(row.active) && row.active > 0) {
            entry.active = Math.round(row.active);
        }
        if (typeof row.total === 'number' && Number.isFinite(row.total) && row.total > 0) {
            entry.total = Math.round(row.total);
        } else if (
            typeof row.active === 'number' &&
            Number.isFinite(row.active) &&
            row.active > 0 &&
            typeof row.resting === 'number' &&
            Number.isFinite(row.resting) &&
            row.resting > 0
        ) {
            entry.total = Math.round(row.active + row.resting);
        }
        if (typeof row.resting === 'number' && Number.isFinite(row.resting) && row.resting > 0) {
            entry.resting = Math.round(row.resting);
        }
        if (entry.active !== undefined || entry.total !== undefined || entry.resting !== undefined) {
            calCount++;
        }
        if (typeof row.weightKg === 'number' && Number.isFinite(row.weightKg) && row.weightKg > 0) {
            entry.weight = Math.round(row.weightKg * 100) / 100;
            weightCount++;
        }
        if (typeof row.bodyFat === 'number' && Number.isFinite(row.bodyFat) && row.bodyFat > 0) {
            entry.bodyFat = Math.round(row.bodyFat * 10) / 10;
            bodyFatCount++;
        }
        if (typeof row.waterMl === 'number' && Number.isFinite(row.waterMl) && row.waterMl > 0) {
            entry.waterMl = Math.round(row.waterMl);
            waterCount++;
        }
        if (Object.keys(entry).length > 0) {
            days[row.date] = entry;
        }
    }

    // Only a completed hydration read can clear previously synced water.
    if (response?.waterFrom && response.waterThrough &&
        isValidDateKey(response.waterFrom) && isValidDateKey(response.waterThrough)) {
        for (const [key, log] of Object.entries(appState.dailyLogs)) {
            if (key >= response.waterFrom && key <= response.waterThrough &&
                log.healthConnectWaterMl && !days[key]?.waterMl) {
                (days[key] ??= {}).waterMl = 0;
            }
        }
    }
    const sortedDates: string[] = Object.keys(days).sort();
    if (sortedDates.length === 0) return null;

    return {
        days,
        from: sortedDates[0],
        to: sortedDates[sortedDates.length - 1],
        counts: {
            steps: stepsCount,
            calories: calCount,
            weight: weightCount,
            bodyFat: bodyFatCount,
            water: waterCount
        },
        caloriesKind: 'active',
        weightUnit: 'kg',
        origin: 'health-connect',
        files: []
    };
}

async function refreshAndroidHealthConnectStatus(): Promise<AndroidHealthConnectStatus> {
    if (!isNativeAndroid()) {
        androidHealthConnectStatus = {
            available: false,
            sdkStatus: 'WEB_PREVIEW',
            grantedPermissions: [],
            missingPermissions: [],
            hasReadAccess: false,
            hasWriteAccess: false
        };
        renderAndroidHealthConnectUI();
        return androidHealthConnectStatus;
    }

    const hc = getCapPlugin('HealthConnect');
    if (!hc || typeof hc.getStatus !== 'function') {
        androidHealthConnectStatus = {
            available: false,
            sdkStatus: 'UNAVAILABLE',
            grantedPermissions: [],
            missingPermissions: [],
            hasReadAccess: false,
            hasWriteAccess: false
        };
        renderAndroidHealthConnectUI();
        return androidHealthConnectStatus;
    }

    try {
        const res = (await hc.getStatus()) as Partial<AndroidHealthConnectStatus> | null;
        androidHealthConnectStatus = {
            available: Boolean(res?.available),
            sdkStatus: (res?.sdkStatus as HealthConnectSdkAvailability) || 'UNAVAILABLE',
            grantedPermissions: Array.isArray(res?.grantedPermissions) ? res.grantedPermissions : [],
            missingPermissions: Array.isArray(res?.missingPermissions) ? res.missingPermissions : [],
            hasReadAccess: Boolean(res?.hasReadAccess),
            hasWriteAccess: Boolean(res?.hasWriteAccess)
        };
    } catch (err: unknown) {
        console.warn('Health Connect status check failed:', err);
        androidHealthConnectStatus = {
            available: false,
            sdkStatus: 'UNAVAILABLE',
            grantedPermissions: [],
            missingPermissions: [],
            hasReadAccess: false,
            hasWriteAccess: false
        };
    }

    renderAndroidHealthConnectUI();
    return androidHealthConnectStatus;
}

function toggleHealthConnectEcoGuide(): void {
    const guide = byId('hc-ecosystem-guide');
    const btn = byId('hc-ecosystem-guide-toggle');
    if (!guide) return;
    const nextHidden: boolean = !guide.classList.contains('hidden');
    guide.classList.toggle('hidden', nextHidden);
    if (btn && typeof btn.setAttribute === 'function') {
        btn.setAttribute('aria-expanded', String(!nextHidden));
    }
}

function renderAndroidHealthConnectUI(): void {
    const nativeAndroid: boolean = isNativeAndroid();

    // Adapt shell copy & panels cleanly without affecting web/iOS Apple Health Hub
    const hcBox = byId('health-connect-native-box');
    const appleBox = byId('health-apple-autosync-box');
    const applePasteWrap = byId('health-apple-paste-wrap');
    const appleGuideToggle = byId('health-sync-guide-toggle');
    const appleGuide = byId('health-sync-guide');
    if (hcBox) hcBox.classList.toggle('hidden', !nativeAndroid);
    if (appleBox) appleBox.classList.toggle('hidden', nativeAndroid);
    if (applePasteWrap) applePasteWrap.classList.toggle('hidden', nativeAndroid);
    if (appleGuideToggle) appleGuideToggle.classList.toggle('hidden', nativeAndroid);
    if (appleGuide && nativeAndroid) appleGuide.classList.add('hidden');

    // Tab 2 (Import File): Android-only badges & guide vs Web/iOS Apple Health badges & guide
    const filePillsApple = byId('health-file-pills-apple');
    const filePillsAndroid = byId('health-file-pills-android');
    const fileGuideApple = byId('health-file-guide-apple');
    const fileGuideAndroid = byId('health-file-guide-android');
    const sampleJsonLabel = byId('health-sample-json-label');
    if (filePillsApple) filePillsApple.classList.toggle('hidden', nativeAndroid);
    if (filePillsAndroid) filePillsAndroid.classList.toggle('hidden', !nativeAndroid);
    if (fileGuideApple) fileGuideApple.classList.toggle('hidden', nativeAndroid);
    if (fileGuideAndroid) fileGuideAndroid.classList.toggle('hidden', !nativeAndroid);
    if (sampleJsonLabel) {
        sampleJsonLabel.innerText = nativeAndroid
            ? 'Try Sample Android Export'
            : 'Try Health Auto Export JSON';
    }

    const titleSpan = byId('health-sync-title-text');
    if (titleSpan) {
        titleSpan.innerText = nativeAndroid ? 'Health Connect Hub' : 'Apple Health Hub';
    }
    const syncTabLabel = byId('health-hub-tab-sync-label');
    if (syncTabLabel) {
        syncTabLabel.innerText = nativeAndroid ? 'Health Connect' : 'iPhone Auto-Sync';
    }
    const exportKicker = byId('health-writeback-kicker-text');
    if (exportKicker) {
        exportKicker.innerText = nativeAndroid
            ? 'NUTRITION READY FOR HEALTH CONNECT'
            : 'NUTRITION READY FOR APPLE HEALTH';
    }
    const writeBtnLabel = byId('health-write-shortcut-label');
    if (writeBtnLabel) {
        writeBtnLabel.innerText = nativeAndroid
            ? 'Write to Health Connect'
            : 'Open in Apple Shortcuts';
    }
    const appleWriteGuide = byId('health-apple-writeback-guide');
    const hcWriteGuide = byId('health-connect-writeback-guide');
    if (appleWriteGuide) appleWriteGuide.classList.toggle('hidden', nativeAndroid);
    if (hcWriteGuide) hcWriteGuide.classList.toggle('hidden', !nativeAndroid);

    // Settings card copy
    const settingsHeading = byId('settings-health-heading');
    const settingsSub = byId('settings-health-sub');
    const settingsDesc = byId('settings-health-desc');
    const settingsOpenLabel = byId('settings-health-open-label');
    const railHealthLabel = byId('rail-health-label');
    if (settingsHeading) {
        settingsHeading.innerText = nativeAndroid
            ? 'Google Health Connect & Wearables'
            : 'Apple Health & wearables';
    }
    if (settingsSub) {
        settingsSub.innerText = nativeAndroid
            ? 'Google Health Connect, Samsung Health, Fitbit & Wear OS'
            : 'Steps, activity, weight and nutrition';
    }
    if (settingsDesc) {
        settingsDesc.innerHTML = nativeAndroid
            ? 'Use Google Health Connect to import activity, weight, body fat and water from apps like Samsung Health and Fitbit. You can also share your nutrition log.'
            : 'Use an iPhone shortcut to sync Apple Health, or import a health file. You can also send your nutrition log to Apple Health.';
    }
    if (settingsOpenLabel) {
        settingsOpenLabel.innerText = nativeAndroid ? 'Health Connect Hub' : 'Apple Health Hub';
    }
    if (railHealthLabel) {
        railHealthLabel.innerText = nativeAndroid ? 'Health Connect' : 'Apple Health';
    }
    const logSheetHealthLabel = byId('log-sheet-health-label');
    if (logSheetHealthLabel) {
        logSheetHealthLabel.innerText = nativeAndroid ? 'Health Connect Hub' : 'Apple Health Hub';
    }
    const logSheetHealthSub = byId('log-sheet-health-sub');
    if (logSheetHealthSub) {
        logSheetHealthSub.innerText = nativeAndroid
            ? 'Google, Samsung Health, Fitbit & Wear OS'
            : 'Auto-sync, import & write-back';
    }
    const logSheetHealthIcon = byId('log-sheet-health-icon');
    if (logSheetHealthIcon) {
        logSheetHealthIcon.innerHTML = svgIcon(nativeAndroid ? 'heart-pulse' : 'apple');
    }
    const exerciseHealthSyncIcon = byId('exercise-health-sync-icon');
    if (exerciseHealthSyncIcon) {
        exerciseHealthSyncIcon.innerHTML = svgIcon(nativeAndroid ? 'heart-pulse' : 'apple');
    }
    const exerciseHealthSyncLabel = byId('exercise-health-sync-label');
    if (exerciseHealthSyncLabel) {
        exerciseHealthSyncLabel.innerText = nativeAndroid ? 'Sync Health Connect' : 'Sync Health';
    }
    const exerciseHealthChipLabel = byId('exercise-health-chip-label');
    if (exerciseHealthChipLabel) {
        exerciseHealthChipLabel.innerText = nativeAndroid ? 'Health Connect' : 'Apple Health Hub';
    }
    const healthBanner = byId('health-sync-banner');
    if (healthBanner && typeof healthBanner.setAttribute === 'function') {
        healthBanner.setAttribute('aria-label', nativeAndroid ? 'Google Health Connect' : 'Apple Health');
    }
    const groceryCopyLabel = byId('grocery-copy-reminders-label');
    if (groceryCopyLabel) {
        groceryCopyLabel.innerText = nativeAndroid ? 'Copy for Keep / Notes' : 'Copy for Reminders';
    }

    if (!nativeAndroid) return;

    const badgeEl = byId('hc-sdk-status-badge');
    const hintEl = byId('hc-status-hint');
    const connectBtn = byId('hc-connect-btn');
    const syncBtn = byId('hc-sync-now-btn');
    const installBtn = byId('hc-install-btn');
    const autoSyncCheck = domEl('hc-auto-sync-toggle') as HTMLInputElement | null;

    if (autoSyncCheck) {
        autoSyncCheck.checked = Boolean(appState.settings?.healthConnectAutoSync);
    }

    const st = androidHealthConnectStatus;
    byId('health-hub-status-pill')?.classList.toggle('hidden', !appState.lastHealthSync);
    domEl('hc-read-choices').classList.toggle('hidden', !st.available);
    for (const type of HC_READ_TYPES) {
        const input = hcChoice(type);
        const granted = st.grantedPermissions.includes(hcPermission(type));
        if (input.disabled || granted) input.checked = granted;
        input.disabled = granted || !st.available;
    }
    if (autoSyncCheck) autoSyncCheck.disabled = !st.hasReadAccess;
    if (st.sdkStatus === 'UPDATE_REQUIRED') {
        if (badgeEl) {
            badgeEl.innerText = 'Update required';
            badgeEl.className = 'status-pill off';
        }
        if (hintEl) {
            hintEl.innerText =
                'Install or update Google Health Connect from Google Play, then choose which data to sync.';
        }
        connectBtn?.classList.add('hidden');
        syncBtn?.classList.add('hidden');
        installBtn?.classList.remove('hidden');
    } else if (!st.available) {
        if (badgeEl) {
            badgeEl.innerText = 'Unavailable on device';
            badgeEl.className = 'status-pill off';
        }
        if (hintEl) {
            hintEl.innerText =
                'Google Health Connect is not available on this Android device. You can still import Samsung Health CSV, Fitbit, or Google Fit Takeout files in the Import File tab.';
        }
        connectBtn?.classList.add('hidden');
        syncBtn?.classList.add('hidden');
        installBtn?.classList.add('hidden');
    } else if (st.hasReadAccess) {
        if (badgeEl) {
            badgeEl.innerText = st.hasWriteAccess ? '2-Way Connected' : 'Read Connected';
            badgeEl.className = 'status-pill on';
        }
        const hubPill = byId('health-hub-status-pill');
        if (hubPill && !appState.lastHealthSync) {
            hubPill.innerText = st.hasWriteAccess ? '2-Way Connected' : 'Connected';
            hubPill.className = 'status-pill on';
        }
        if (hintEl) {
            hintEl.innerText =
                'Checked items sync to this device. Select more to add access or use Manage Permissions to remove it.';
        }
        connectBtn?.classList.toggle('hidden', st.hasWriteAccess);
        syncBtn?.classList.remove('hidden');
        installBtn?.classList.add('hidden');
    } else {
        if (badgeEl) {
            badgeEl.innerText = st.hasWriteAccess ? 'Write access only' : 'Ready to connect';
            badgeEl.className = st.hasWriteAccess ? 'status-pill on' : 'status-pill off';
        }
        if (hintEl) {
            hintEl.innerText =
                'Select data from the last 14 days, then confirm access in Android.';
        }
        connectBtn?.classList.remove('hidden');
        syncBtn?.classList.add('hidden');
        installBtn?.classList.add('hidden');
    }
    updateHealthReadButtons();
}

async function connectAndroidHealthConnect(): Promise<boolean> {
    if (!isNativeAndroid()) {
        showToast('Android Health Connect is available inside the MacroFlow Android app.', true);
        return false;
    }
    const permissions = selectedReadPermissions();
    if (!permissions.length || healthPermissionPending) return false;
    try {
        await askHealthPermissions('read', permissions);
        for (const type of HC_READ_TYPES) {
            hcChoice(type).checked = androidHealthConnectStatus.grantedPermissions.includes(hcPermission(type));
        }
        updateHealthReadButtons();
        if (permissions.some(p => androidHealthConnectStatus.grantedPermissions.includes(p))) {
            triggerHaptic('light');
            showToast('Health Connect is syncing the last 14 days…');
            await syncAndroidHealthConnect(14, false);
            return true;
        }
        showToast('Health Connect permissions were not granted. You can enable them anytime in Settings.', true);
        return false;
    } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Could not open Health Connect permissions.';
        showToast(msg, true);
        return false;
    }
}

async function syncAndroidHealthConnect(
    days: number = 14,
    silent: boolean = false
): Promise<ShortcutPayloadSummary | null> {
    if (!isNativeAndroid()) {
        openHealthSync('guide');
        return null;
    }
    const hc = getCapPlugin('HealthConnect');
    if (!hc || typeof hc.syncRecentData !== 'function') {
        if (!silent) showToast('Health Connect unavailable on this device.', true);
        return null;
    }

    // Clamp to Health Connect's 30-day non-restricted history window
    const clampedDays: number = Math.max(1, Math.min(30, Math.round(days || 14)));
    try {
        const status = await refreshAndroidHealthConnectStatus();
        if (status.sdkStatus === 'UPDATE_REQUIRED') {
            if (!silent) {
                openHealthSync('guide');
                showToast('Install or update Health Connect from Google Play first.', true);
            }
            return null;
        }
        if (!status.available) {
            if (!silent) showToast('Health Connect is not available on this device.', true);
            return null;
        }
        if (!status.hasReadAccess) {
            if (silent) return null;
            openHealthSync('guide');
            return null;
        }

        const raw = (await hc.syncRecentData({ days: clampedDays })) as AndroidHealthConnectSyncResponse | null;
        const summary = mapHealthConnectSyncToSummary(raw);
        if (!summary) {
            if (!silent) {
                showToast(
                    `Connected to Health Connect, but no permitted records were found in the last ${clampedDays} days.`
                );
            }
            return null;
        }
        if (!silent && overlayStack.includes('modal-health-sync')) {
            closeHealthSync();
        }
        triggerHaptic('light');
        return applyShortcutSync(summary);
    } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Health Connect sync failed.';
        if (!silent) showToast(msg, true);
        return null;
    }
}

async function writeTodayToAndroidHealthConnect(): Promise<boolean> {
    if (!isNativeAndroid()) {
        return false;
    }
    const hc = getCapPlugin('HealthConnect');
    if (!hc || typeof hc.writeDailyNutrition !== 'function') {
        showToast('Health Connect plugin unavailable.', true);
        return false;
    }

    const payload = buildTodayAppleHealthExportPayload();
    const water = localWaterMl(payload.date);
    const foodSelected = hcChoice('WRITE_NUTRITION').checked && payload.calories > 0;
    const waterSelected = hcChoice('WRITE_HYDRATION').checked && water > 0;
    if (healthPermissionPending || (!foodSelected && !waterSelected)) return false;
    try {
        const status = await refreshAndroidHealthConnectStatus();
        if (!status.available) throw new Error('Health Connect is unavailable.');
        const requested = [
            ...(foodSelected ? [hcPermission('WRITE_NUTRITION')] : []),
            ...(waterSelected ? [hcPermission('WRITE_HYDRATION')] : [])
        ];
        const missing = requested.filter(p => !status.grantedPermissions.includes(p));
        if (missing.length) await askHealthPermissions('write', missing);
        const granted = androidHealthConnectStatus.grantedPermissions;
        const sendFood = foodSelected && granted.includes(hcPermission('WRITE_NUTRITION'));
        const sendWater = waterSelected && granted.includes(hcPermission('WRITE_HYDRATION'));
        if (!sendFood && !sendWater) throw new Error('No write access. Check Manage Permissions.');
        // Keep unselected data out of the native bridge, even when already authorized.
        const { waterMl, ...food } = payload;
        const result: AndroidHealthConnectWriteResponse = await hc.writeDailyNutrition({
            ...(sendFood ? food : { date: payload.date }),
            ...(sendWater ? { waterMl: water } : {})
        });
        const saved = [result?.writtenNutrition && 'nutrition', result?.writtenHydration && 'water'].filter(Boolean);
        if (!saved.length) throw new Error('Nothing was saved to Health Connect.');
        triggerHaptic('medium');
        const skipped = requested.length > saved.length ? ' Other selected data was not saved.' : '';
        showToast(`Saved ${saved.join(' and ')} for ${formatDateShort(payload.date)}.${skipped}`);
        return true;
    } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Failed to write to Health Connect.';
        showToast(msg, true);
        return false;
    }
}

function toggleHealthConnectAutoSync(enabled: boolean): void {
    appState.settings = { ...(appState.settings || {}), healthConnectAutoSync: Boolean(enabled) };
    saveStateToLocalStorage();
    showToast(enabled ? 'Auto-sync on app open enabled.' : 'Auto-sync on app open disabled.');
}

async function openAndroidHealthConnectSettings(): Promise<void> {
    const hc = getCapPlugin('HealthConnect');
    if (hc && typeof hc.openHealthConnectSettings === 'function') {
        try {
            await hc.openHealthConnectSettings();
            return;
        } catch (_e) {
            // Fall through
        }
    }
    showToast('Open Android Settings → Health Connect → App permissions → MacroFlow.');
}

async function openHealthConnectPlayStore(): Promise<void> {
    const hc = getCapPlugin('HealthConnect');
    if (hc && typeof hc.openPlayStoreInstall === 'function') {
        try {
            await hc.openPlayStoreInstall();
            return;
        } catch (_e) {
            // Fall through
        }
    }
    if (typeof window !== 'undefined') {
        window.open(
            'https://play.google.com/store/apps/details?id=com.google.android.apps.healthdata',
            '_blank',
            'noopener'
        );
    }
}

function openPrivacyPolicy(): void {
    if (typeof window === 'undefined') return;
    const hc = isNativeAndroid() ? getCapPlugin('HealthConnect') : null;
    if (hc?.showPrivacyPolicy) {
        void hc.showPrivacyPolicy().catch(() => showToast('Could not open the privacy policy.', true));
        return;
    }
    try {
        window.open('privacy.html', '_blank', 'noopener');
    } catch (_e) {
        window.location.href = 'privacy.html';
    }
}

// ============================================================================
// Android System Bars, Haptics, Native Share & Edge-to-Edge
// ============================================================================

function syncAndroidSystemBars(resolvedTheme: 'light' | 'dark'): void {
    if (!isNativeAndroid()) return;
    const statusBar = getCapPlugin('StatusBar');
    if (!statusBar) return;
    const bgColor: string = resolvedTheme === 'dark' ? '#000000' : '#f3f5f8';
    // Capacitor StatusBar: Style.Dark = light text for dark backgrounds; Style.Light = dark text for light backgrounds
    const style: string = resolvedTheme === 'dark' ? 'DARK' : 'LIGHT';
    try {
        if (typeof statusBar.setStyle === 'function') {
            void statusBar.setStyle({ style });
        }
        if (typeof statusBar.setBackgroundColor === 'function') {
            void statusBar.setBackgroundColor({ color: bgColor });
        }
    } catch (_e) {
        // Ignore on unsupported older WebViews
    }
}

function triggerHaptic(kind: 'light' | 'medium' = 'light'): void {
    if (!isNativeCapacitor()) return;
    const haptics = getCapPlugin('Haptics');
    if (!haptics || typeof haptics.impact !== 'function') return;
    try {
        void haptics.impact({ style: kind === 'medium' ? 'MEDIUM' : 'LIGHT' });
    } catch (_e) {
        // No-op
    }
}

async function shareOrDownloadFileNative(
    filename: string,
    text: string,
    mimeType: string,
    shareTitle: string
): Promise<boolean> {
    if (!isNativeAndroid()) {
        return downloadFile(filename, text, mimeType);
    }
    const fsPlugin = getCapPlugin('Filesystem');
    const sharePlugin = getCapPlugin('Share');
    if (fsPlugin && sharePlugin && typeof fsPlugin.writeFile === 'function' && typeof sharePlugin.share === 'function') {
        try {
            const writeRes = (await fsPlugin.writeFile({
                path: filename,
                data: text,
                directory: 'CACHE',
                encoding: 'utf8'
            })) as { uri?: string } | null;
            if (writeRes?.uri) {
                await sharePlugin.share({
                    title: shareTitle,
                    text: shareTitle,
                    url: writeRes.uri,
                    dialogTitle: shareTitle
                });
                return true;
            }
        } catch (err: unknown) {
            // User canceled share dialog or plugin error — fall back cleanly
            const msg = err instanceof Error ? err.message : '';
            if (/cancel/i.test(msg)) return true;
        }
    }
    return downloadFile(filename, text, mimeType);
}

// ============================================================================
// Android Hardware & Predictive Back Button Stack Handler
// ============================================================================

let androidBackExitArmedAt: number = 0;

function handleAndroidBackNavigation(): 'closed-overlay' | 'switched-tab' | 'armed-exit' | 'exit' {
    if (typeof overlayStack !== 'undefined' && overlayStack.length > 0) {
        if (typeof closeTopOverlay === 'function' && closeTopOverlay()) {
            return 'closed-overlay';
        }
        const topId: string = overlayStack[overlayStack.length - 1];
        const closer: (() => void) | undefined = OVERLAY_CLOSERS[topId];
        if (closer) {
            closer();
        } else {
            hideOverlay(topId);
        }
        return 'closed-overlay';
    }
    if (appState.activeTab && appState.activeTab !== 'nutrition') {
        switchTab('nutrition');
        return 'switched-tab';
    }
    const now: number = Date.now();
    if (now - androidBackExitArmedAt < 2200) {
        const appPlugin = getCapPlugin('App');
        if (appPlugin && typeof appPlugin.exitApp === 'function') {
            try {
                void appPlugin.exitApp();
            } catch (_e) {
                // Ignore
            }
        }
        return 'exit';
    }
    androidBackExitArmedAt = now;
    showToast('Tap Back again to exit MacroFlow.');
    return 'armed-exit';
}

// ============================================================================
// Android App Shortcuts & Deep Links (`macroflow://log|scan|water|health-sync`)
// ============================================================================

function handleNativeDeepLink(rawUrl: string): boolean {
    const clean: string = String(rawUrl || '').trim();
    if (!clean) return false;
    if (clean.includes('#health-sync')) {
        if (typeof parseHealthSyncUrlPayload === 'function') {
            const parsed = parseHealthSyncUrlPayload(clean);
            if (parsed) {
                applyShortcutSync(parsed);
                return true;
            }
        }
    }

    const match = clean.match(/^macroflow:\/\/([a-z0-9_-]+)/i);
    if (!match) return false;
    const action: string = match[1].toLowerCase();

    if (action === 'log' || action === 'meal') {
        switchTab('nutrition');
        if (typeof openLogSheet === 'function') openLogSheet();
        return true;
    }
    if (action === 'scan' || action === 'barcode') {
        switchTab('nutrition');
        if (typeof openScannerModal === 'function') openScannerModal();
        return true;
    }
    if (action === 'water' || action === 'hydrate') {
        switchTab('nutrition');
        if (typeof addWater === 'function') {
            addWater(250);
            triggerHaptic('light');
        }
        return true;
    }
    if (action === 'health-sync' || action === 'health') {
        if (isNativeAndroid()) {
            void syncAndroidHealthConnect(14, false);
        } else if (typeof openHealthSync === 'function') {
            openHealthSync('guide');
        }
        return true;
    }
    return false;
}

// ============================================================================
// Android Opt-In Daily Meal & Water Local Reminders
// ============================================================================

const DEFAULT_REMINDERS: ReminderSettings = {
    enabled: false,
    breakfast: true,
    lunch: true,
    dinner: true,
    water: false,
    breakfastHour: 8,
    breakfastMinute: 30,
    lunchHour: 12,
    lunchMinute: 30,
    dinnerHour: 18,
    dinnerMinute: 30,
    waterHour: 15,
    waterMinute: 0
};

const REMINDER_NOTIFICATION_IDS = {
    breakfast: 4101,
    lunch: 4102,
    dinner: 4103,
    water: 4104
} as const;

function getReminderSettings(): ReminderSettings {
    return {
        ...DEFAULT_REMINDERS,
        ...(appState.settings?.reminders || {})
    };
}

function buildReminderScheduleSpec(cfg: ReminderSettings): Array<{
    id: number;
    title: string;
    body: string;
    hour: number;
    minute: number;
}> {
    if (!cfg.enabled) return [];
    const items: Array<{ id: number; title: string; body: string; hour: number; minute: number }> = [];
    if (cfg.breakfast) {
        items.push({
            id: REMINDER_NOTIFICATION_IDS.breakfast,
            title: 'Log Breakfast · MacroFlow',
            body: 'Start your day on target — tap to log breakfast in seconds.',
            hour: cfg.breakfastHour ?? 8,
            minute: cfg.breakfastMinute ?? 30
        });
    }
    if (cfg.lunch) {
        items.push({
            id: REMINDER_NOTIFICATION_IDS.lunch,
            title: 'Midday Check-In · MacroFlow',
            body: 'Log lunch and see your remaining protein & calories for the day.',
            hour: cfg.lunchHour ?? 12,
            minute: cfg.lunchMinute ?? 30
        });
    }
    if (cfg.dinner) {
        items.push({
            id: REMINDER_NOTIFICATION_IDS.dinner,
            title: 'Dinner & Daily Macros · MacroFlow',
            body: 'Finish strong — log dinner and review your fiber & micronutrient goals.',
            hour: cfg.dinnerHour ?? 18,
            minute: cfg.dinnerMinute ?? 30
        });
    }
    if (cfg.water) {
        items.push({
            id: REMINDER_NOTIFICATION_IDS.water,
            title: 'Hydration Check · MacroFlow',
            body: 'Take a quick water break and stay hydrated.',
            hour: cfg.waterHour ?? 15,
            minute: cfg.waterMinute ?? 0
        });
    }
    return items;
}

function renderReminderSettingsUI(): void {
    const cfg: ReminderSettings = getReminderSettings();
    const bindCheck = (id: string, val: boolean): void => {
        const el = domEl(id) as HTMLInputElement | null;
        if (el) el.checked = val;
    };
    bindCheck('rem-master-toggle', cfg.enabled);
    bindCheck('rem-breakfast', cfg.breakfast);
    bindCheck('rem-lunch', cfg.lunch);
    bindCheck('rem-dinner', cfg.dinner);
    bindCheck('rem-water', cfg.water);

    const sub = byId('rem-options-grid');
    if (sub) sub.classList.toggle('hidden', !cfg.enabled);

    const badge = byId('rem-status-badge');
    if (badge) {
        const activeCount: number = buildReminderScheduleSpec(cfg).length;
        badge.classList.toggle('on', activeCount > 0);
        badge.classList.toggle('off', activeCount === 0);
        badge.innerText =
            activeCount > 0
                ? `${activeCount} daily reminder${activeCount === 1 ? '' : 's'}`
                : isNativeAndroid()
                  ? 'Off'
                  : 'Android app feature';
    }
}

async function applyAndroidReminders(cfg: ReminderSettings): Promise<boolean> {
    if (!isNativeAndroid()) return true;
    const notif = getCapPlugin('LocalNotifications');
    if (!notif) return false;

    try {
        const allIds = Object.values(REMINDER_NOTIFICATION_IDS).map((id: number) => ({ id }));
        if (typeof notif.cancel === 'function') {
            await notif.cancel({ notifications: allIds });
        }

        const spec = buildReminderScheduleSpec(cfg);
        if (spec.length === 0) return true;

        if (typeof notif.checkPermissions === 'function' && typeof notif.requestPermissions === 'function') {
            const perm = (await notif.checkPermissions()) as { display?: string } | null;
            if (perm?.display !== 'granted') {
                const req = (await notif.requestPermissions()) as { display?: string } | null;
                if (req?.display !== 'granted') {
                    showToast('Enable Notifications in Android Settings to receive meal reminders.', true);
                    return false;
                }
            }
        }

        if (typeof notif.createChannel === 'function') {
            await notif.createChannel({
                id: 'macroflow_reminders',
                name: 'Daily Meal & Hydration Reminders',
                description: 'Optional on-device reminders to log meals and water.',
                importance: 3,
                visibility: 1
            });
        }

        if (typeof notif.schedule === 'function') {
            await notif.schedule({
                notifications: spec.map(item => ({
                    id: item.id,
                    title: item.title,
                    body: item.body,
                    channelId: 'macroflow_reminders',
                    schedule: {
                        on: { hour: item.hour, minute: item.minute },
                        allowWhileIdle: true
                    }
                }))
            });
        }
        return true;
    } catch (err: unknown) {
        console.warn('Reminder scheduling failed:', err);
        return false;
    }
}

async function updateReminderPreference(
    field: 'enabled' | 'breakfast' | 'lunch' | 'dinner' | 'water',
    value: boolean
): Promise<void> {
    const next: ReminderSettings = {
        ...getReminderSettings(),
        [field]: Boolean(value)
    };
    appState.settings = {
        ...(appState.settings || {}),
        reminders: next
    };
    saveStateToLocalStorage();
    renderReminderSettingsUI();

    if (isNativeAndroid()) {
        const ok = await applyAndroidReminders(next);
        if (ok) {
            const count = buildReminderScheduleSpec(next).length;
            showToast(
                count > 0
                    ? `Scheduled ${count} daily on-device reminder${count === 1 ? '' : 's'}.`
                    : 'Daily reminders turned off.'
            );
        }
    } else if (field === 'enabled' && value) {
        showToast('Reminders saved. Notifications are available in the Android app.');
    }
}

// ============================================================================
// Native Android Bootstrap
// ============================================================================

let androidNativeInitialized: boolean = false;

function initAndroidNativeRuntime(): void {
    if (typeof document !== 'undefined' && document.documentElement) {
        document.documentElement.classList.toggle('is-native-app', isNativeCapacitor());
        document.documentElement.classList.toggle('is-android-native', isNativeAndroid());
    }

    renderAndroidHealthConnectUI();
    renderReminderSettingsUI();

    if (!isNativeAndroid() || androidNativeInitialized) return;
    androidNativeInitialized = true;

    // Sync system bar theme immediately
    syncAndroidSystemBars(resolveTheme());

    // Bind Android hardware/gesture back button & deep-link intents via @capacitor/app
    const appPlugin = getCapPlugin('App');
    if (appPlugin && typeof appPlugin.addListener === 'function') {
        try {
            void appPlugin.addListener('backButton', (): void => {
                handleAndroidBackNavigation();
            });
            void appPlugin.addListener('appUrlOpen', (data: { url?: string }): void => {
                if (data?.url) {
                    handleNativeDeepLink(data.url);
                }
            });
            void appPlugin.addListener('appStateChange', (state: { isActive?: boolean }): void => {
                if (!state?.isActive || healthPermissionPending) return;
                if (overlayStack.includes('modal-health-sync')) {
                    void refreshAndroidHealthConnectStatus();
                } else if (appState.settings?.healthConnectAutoSync) {
                    void syncAndroidHealthConnect(7, true);
                }
            });
            if (typeof appPlugin.getLaunchUrl === 'function') {
                void appPlugin.getLaunchUrl().then((launch: { url?: string } | null): void => {
                    if (launch?.url) {
                        handleNativeDeepLink(launch.url);
                    }
                });
            }
        } catch (err: unknown) {
            console.warn('Capacitor App listener setup skipped:', err);
        }
    }

    // Hide Splash Screen gracefully once first frame is painted
    const splash = getCapPlugin('SplashScreen');
    if (splash && typeof splash.hide === 'function') {
        try {
            void splash.hide();
        } catch (_e) {
            // Ignore
        }
    }

    // Refresh Health Connect availability & run optional auto-sync
    void refreshAndroidHealthConnectStatus().then((status: AndroidHealthConnectStatus): void => {
        if (status.available && status.hasReadAccess && appState.settings?.healthConnectAutoSync) {
            void syncAndroidHealthConnect(7, true);
        }
    });
}
