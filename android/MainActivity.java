package uz.samarqandstrike.game;

import android.app.Activity;
import android.app.AlertDialog;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.IOException;

/** O'yinni to'liq ekranda ochadi. Internet bo'lsa saytdagi eng yangi nusxa, bo'lmasa APK ichidagi nusxa ishlaydi. */
public class MainActivity extends Activity {
    private static final String HOST = "amohira591-ux.github.io", PATH = "/samarqand-strike/", HOME = "https://" + HOST + PATH;
    private WebView web;
    private volatile boolean offline;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        if (Build.VERSION.SDK_INT >= 28) getWindow().getAttributes().layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setLongClickable(true);
        web.setOnLongClickListener(v -> true);
        web.setHapticFeedbackEnabled(false);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !HOST.equals(r.getUrl().getHost()); }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) { if (r.isForMainFrame()) useLocal(v); }
            @Override public void onReceivedHttpError(WebView v, WebResourceRequest r, WebResourceResponse e) { if (r.isForMainFrame()) useLocal(v); }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return offline ? local(r.getUrl()) : null; }
        });
        setContentView(web);
        hideBars();
        web.loadUrl(HOME);
    }

    private void useLocal(WebView v) { if (offline) return; offline = true; v.post(() -> v.loadUrl(HOME)); }

    private WebResourceResponse local(Uri u) {
        String p = u.getPath();
        if (!HOST.equals(u.getHost()) || p == null || !p.startsWith(PATH)) return null;
        p = p.substring(PATH.length());
        if (p.isEmpty()) p = "index.html";
        String t = p.endsWith(".html") ? "text/html" : p.endsWith(".js") ? "text/javascript" : p.endsWith(".css") ? "text/css" : p.endsWith(".svg") ? "image/svg+xml" : "application/json";
        try { return new WebResourceResponse(t, "utf-8", getAssets().open("www/" + p)); } catch (IOException e) { return null; }
    }

    @SuppressWarnings("deprecation")
    private void hideBars() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override public void onWindowFocusChanged(boolean has) { super.onWindowFocusChanged(has); if (has) hideBars(); }
    @Override protected void onPause() { super.onPause(); web.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); hideBars(); }
    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }

    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() {
        new AlertDialog.Builder(this).setMessage("O\u02BByindan chiqasizmi?").setPositiveButton("Chiqish", (d, w) -> finish()).setNegativeButton("Qolish", null).show();
    }
}