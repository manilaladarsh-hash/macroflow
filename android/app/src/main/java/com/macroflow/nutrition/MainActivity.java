package com.macroflow.nutrition;

import android.app.ActionBar;
import android.content.Context;
import android.hardware.display.DisplayManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Display;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.core.splashscreen.SplashScreen;
import androidx.core.view.ViewCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private DisplayManager displayManager;
    private DisplayManager.DisplayListener displayListener;
    private int appliedDisplayModeId = 0;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Apply postSplashScreenTheme (@style/AppTheme.NoActionBar) before any DecorView
        // initialization so Android 12+ Theme.SplashScreen never inflates a native ActionBar.
        SplashScreen.installSplashScreen(this);
        setTheme(R.style.AppTheme_NoActionBar);
        registerPlugin(HealthConnectPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        unlockPeakRefreshRate();
        registerHighRefreshDisplayListener();
        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView webView = getBridge().getWebView();
            webView.setLayerType(View.LAYER_TYPE_HARDWARE, null);
            webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
            webView.setVerticalScrollBarEnabled(false);
            webView.setHorizontalScrollBarEnabled(false);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                webView.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);
                webView.setDefaultFocusHighlightEnabled(false);
            }
            WebSettings ws = webView.getSettings();
            ws.setSupportZoom(false);
            ws.setBuiltInZoomControls(false);
            ws.setDisplayZoomControls(false);
            ws.setUseWideViewPort(true);
            ws.setLoadWithOverviewMode(true);
            ws.setTextZoom(100);
            ws.setCacheMode(WebSettings.LOAD_DEFAULT);
        }
        if (getSupportActionBar() != null) {
            getSupportActionBar().hide();
        }
        ActionBar nativeActionBar = getActionBar();
        if (nativeActionBar != null) {
            nativeActionBar.hide();
        }
        ViewCompat.requestApplyInsets(getWindow().getDecorView());
    }

    @Override
    public void onResume() {
        super.onResume();
        unlockPeakRefreshRate();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            unlockPeakRefreshRate();
        }
    }

    @Override
    public void onDestroy() {
        if (displayManager != null && displayListener != null) {
            try {
                displayManager.unregisterDisplayListener(displayListener);
            } catch (Throwable ignored) {
            }
            displayListener = null;
        }
        super.onDestroy();
    }

    private void registerHighRefreshDisplayListener() {
        try {
            displayManager = (DisplayManager) getSystemService(Context.DISPLAY_SERVICE);
            if (displayManager == null) return;
            displayListener = new DisplayManager.DisplayListener() {
                @Override
                public void onDisplayAdded(int displayId) {}

                @Override
                public void onDisplayRemoved(int displayId) {}

                @Override
                public void onDisplayChanged(int displayId) {
                    unlockPeakRefreshRate();
                }
            };
            displayManager.registerDisplayListener(displayListener, new Handler(Looper.getMainLooper()));
        } catch (Throwable ignored) {
        }
    }

    /**
     * Opt into the highest supported native display refresh rate (90/120/144/165Hz+)
     * matching the active physical panel resolution, plus Android 14+ touch frame-rate boost.
     */
    private void unlockPeakRefreshRate() {
        Window window = getWindow();
        if (window == null) return;

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            try {
                window.setFrameRateBoostOnTouchEnabled(true);
            } catch (Throwable ignored) {
            }
        }

        try {
            Display display = null;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                display = getDisplay();
            }
            if (display == null) {
                @SuppressWarnings("deprecation")
                Display fallback = getWindowManager() != null ? getWindowManager().getDefaultDisplay() : null;
                display = fallback;
            }
            if (display == null) return;

            Display.Mode currentMode = display.getMode();
            Display.Mode[] modes = display.getSupportedModes();
            if (currentMode == null || modes == null || modes.length == 0) return;

            Display.Mode bestMode = currentMode;
            int targetW = currentMode.getPhysicalWidth();
            int targetH = currentMode.getPhysicalHeight();
            for (Display.Mode mode : modes) {
                if (mode.getPhysicalWidth() == targetW && mode.getPhysicalHeight() == targetH) {
                    if (mode.getRefreshRate() > bestMode.getRefreshRate()) {
                        bestMode = mode;
                    }
                }
            }

            if (bestMode.getModeId() != appliedDisplayModeId) {
                WindowManager.LayoutParams lp = window.getAttributes();
                lp.preferredDisplayModeId = bestMode.getModeId();
                lp.preferredRefreshRate = bestMode.getRefreshRate();
                window.setAttributes(lp);
                appliedDisplayModeId = bestMode.getModeId();
            }
        } catch (Throwable ignored) {
        }
    }
}
