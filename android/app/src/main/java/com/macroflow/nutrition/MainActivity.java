package com.macroflow.nutrition;

import android.app.ActionBar;
import android.os.Bundle;
import android.webkit.WebSettings;
import androidx.activity.EdgeToEdge;
import androidx.core.splashscreen.SplashScreen;
import androidx.core.view.ViewCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Apply postSplashScreenTheme (@style/AppTheme.NoActionBar) before any DecorView
        // initialization so Android 12+ Theme.SplashScreen never inflates a native ActionBar.
        SplashScreen.installSplashScreen(this);
        setTheme(R.style.AppTheme_NoActionBar);
        registerPlugin(HealthConnectPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        if (getBridge() != null && getBridge().getWebView() != null) {
            WebSettings ws = getBridge().getWebView().getSettings();
            ws.setSupportZoom(false);
            ws.setBuiltInZoomControls(false);
            ws.setDisplayZoomControls(false);
            ws.setUseWideViewPort(true);
            ws.setLoadWithOverviewMode(true);
            ws.setTextZoom(100);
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
}
