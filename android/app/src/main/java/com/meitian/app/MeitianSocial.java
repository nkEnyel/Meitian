package com.meitian.app;

import android.app.Activity;
import android.content.Intent;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import com.google.android.gms.auth.api.signin.GoogleSignIn;
import com.google.android.gms.auth.api.signin.GoogleSignInAccount;
import com.google.android.gms.auth.api.signin.GoogleSignInClient;
import com.google.android.gms.auth.api.signin.GoogleSignInOptions;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.tasks.Task;

import org.json.JSONObject;

/**
 * window.MeitianSocial. The web layer only shows Google when signInGoogle exists.
 * Without GOOGLE_WEB_CLIENT_ID the method is not installed, so the button stays hidden.
 */
public final class MeitianSocial {
    static final int REQUEST_CODE = 9101;

    static final String BOOTSTRAP =
        "(function(){" +
        "if(window.MeitianSocial&&window.MeitianSocial.__meitian)return;" +
        "var n=window.MeitianSocialNative;if(!n)return;" +
        "var configured=false;try{configured=!!n.isConfigured();}catch(e){}" +
        "var api={__meitian:true,configured:configured};" +
        "if(configured){api.signInGoogle=function(){return new Promise(function(resolve,reject){" +
        "var id='g'+Date.now()+Math.random().toString(16).slice(2);" +
        "window.__meitianSocialCb=window.__meitianSocialCb||{};" +
        "window.__meitianSocialCb[id]=function(token,err){delete window.__meitianSocialCb[id];" +
        "if(err)reject(new Error(err));else resolve(token||null);};" +
        "try{n.beginSignIn(id);}catch(e){reject(e);}" +
        "});};}" +
        "window.MeitianSocial=api;" +
        "})();";

    private final Activity activity;
    private final String clientId;
    private String pendingId;

    MeitianSocial(Activity activity) {
        this.activity = activity;
        String id = "";
        try {
            id = activity.getString(R.string.google_web_client_id);
        } catch (Exception ignored) {
            id = "";
        }
        this.clientId = id == null ? "" : id.trim();
    }

    @JavascriptInterface
    public boolean isConfigured() {
        return !clientId.isEmpty();
    }

    @JavascriptInterface
    public void beginSignIn(String callbackId) {
        pendingId = callbackId;
        if (!isConfigured()) {
            finish(null, "Google sign-in is not configured");
            return;
        }
        activity.runOnUiThread(() -> {
            GoogleSignInOptions options = new GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN)
                .requestIdToken(clientId)
                .requestEmail()
                .build();
            GoogleSignInClient client = GoogleSignIn.getClient(activity, options);
            activity.startActivityForResult(client.getSignInIntent(), REQUEST_CODE);
        });
    }

    void onActivityResult(int requestCode, Intent data, WebView webView) {
        if (requestCode != REQUEST_CODE) return;
        Task<GoogleSignInAccount> task = GoogleSignIn.getSignedInAccountFromIntent(data);
        try {
            GoogleSignInAccount account = task.getResult(ApiException.class);
            String token = account == null ? null : account.getIdToken();
            finish(webView, token, token == null ? "Google did not return an id token" : null);
        } catch (ApiException ex) {
            // 12501 = user cancelled. Resolve empty so the web treats it as a cancel.
            if (ex.getStatusCode() == 12501) finish(webView, null, null);
            else finish(webView, null, "Google sign-in failed");
        }
    }

    private void finish(String token, String error) {
        WebView webView = null;
        if (activity instanceof MainActivity) webView = ((MainActivity) activity).webView();
        finish(webView, token, error);
    }

    private void finish(WebView webView, String token, String error) {
        String id = pendingId;
        pendingId = null;
        if (webView == null || id == null) return;
        String js = "window.__meitianSocialCb&&window.__meitianSocialCb[" + JSONObject.quote(id) + "]&&" +
            "window.__meitianSocialCb[" + JSONObject.quote(id) + "](" +
            (token == null ? "null" : JSONObject.quote(token)) + "," +
            (error == null ? "null" : JSONObject.quote(error)) + ")";
        webView.post(() -> webView.evaluateJavascript(js, null));
    }
}
