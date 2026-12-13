package com.macroflow.nutrition;

import android.app.ActionBar;
import android.os.Bundle;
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
