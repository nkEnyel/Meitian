package com.meitian.app;

import android.content.Intent;
import android.os.Bundle;
import android.webkit.WebView;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {
    private MeitianTts tts;
    private MeitianSocial social;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        CrashReporter.install();
        registerPlugin(AdsBuildPlugin.class);
        super.onCreate(savedInstanceState);
        WebView webView = getBridge().getWebView();
        tts = new MeitianTts(this);
        social = new MeitianSocial(this);
        webView.addJavascriptInterface(tts, "MeitianTTS");
        webView.addJavascriptInterface(social, "MeitianSocialNative");
        webView.addJavascriptInterface(new MeitianLinks(this), "MeitianLinks");
        getBridge().addWebViewListener(new WebViewListener() {
            @Override
            public void onPageLoaded(WebView view) {
                view.evaluateJavascript(MeitianSocial.BOOTSTRAP, null);
            }
        });
    }

    WebView webView() {
        return getBridge() == null ? null : getBridge().getWebView();
    }

    @Override
    public void onStart() {
        super.onStart();
        WebView view = webView();
        if (view != null) view.post(() -> view.evaluateJavascript(MeitianSocial.BOOTSTRAP, null));
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (social != null) social.onActivityResult(requestCode, data, webView());
    }

    @Override
    public void onDestroy() {
        if (tts != null) tts.shutdown();
        super.onDestroy();
    }
}
