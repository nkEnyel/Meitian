package com.meitian.app;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.webkit.JavascriptInterface;

/** Opens the public privacy and account-deletion pages outside the WebView. */
public final class MeitianLinks {
    private static final String HOST = "app-production-f4c54ae2.up.railway.app";
    private final Activity activity;

    MeitianLinks(Activity activity) {
        this.activity = activity;
    }

    @JavascriptInterface
    public void open(String url) {
        if (url == null) return;
        Uri uri;
        try {
            uri = Uri.parse(url);
        } catch (Exception ignored) {
            return;
        }
        if (!"https".equalsIgnoreCase(uri.getScheme())) return;
        if (!HOST.equals(uri.getHost())) return;
        String path = uri.getPath() == null ? "" : uri.getPath();
        if (!path.equals("/privacidad") && !path.equals("/privacidad/")
            && !path.equals("/eliminar-cuenta") && !path.equals("/eliminar-cuenta/")
            && !path.equals("/delete-account") && !path.equals("/delete-account/")) {
            return;
        }
        Intent intent = new Intent(Intent.ACTION_VIEW, uri);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        activity.startActivity(intent);
    }
}
