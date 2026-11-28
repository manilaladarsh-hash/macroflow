package com.macroflow.nutrition

import android.os.Bundle
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

/**
 * Mandatory Google Play Health Connect Privacy Policy Rationale Activity.
 * Launched by Android OS via ACTION_SHOW_PERMISSIONS_RATIONALE (Android 13)
 * and VIEW_PERMISSION_USAGE / HEALTH_PERMISSIONS (Android 14+).
 */
class PermissionsRationaleActivity : AppCompatActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)

        title = getString(R.string.privacy_rationale_title)
        supportActionBar?.setDisplayHomeAsUpEnabled(true)

        val webView = WebView(this).apply {
            settings.javaScriptEnabled = false
            settings.allowFileAccess = false
            settings.domStorageEnabled = false
            loadUrl("file:///android_asset/public/privacy.html")
        }

        ViewCompat.setOnApplyWindowInsetsListener(webView) { view, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            insets
        }

        setContentView(webView)
    }

    override fun onSupportNavigateUp(): Boolean {
        finish()
        return true
    }
}
