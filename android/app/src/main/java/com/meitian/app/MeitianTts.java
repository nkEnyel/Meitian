package com.meitian.app;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.webkit.JavascriptInterface;

import java.util.Locale;

/** window.MeitianTTS — Android WebView has no Web Speech API. */
public final class MeitianTts {
    private final TextToSpeech tts;
    private final Handler main = new Handler(Looper.getMainLooper());
    private volatile boolean ready;

    MeitianTts(Context context) {
        tts = new TextToSpeech(context.getApplicationContext(), status -> ready = status == TextToSpeech.SUCCESS);
    }

    @JavascriptInterface
    public void speak(String text, String lang, double rate) {
        if (text == null || text.isEmpty()) return;
        main.post(() -> {
            if (!ready) return;
            Locale locale = (lang == null || lang.isEmpty()) ? Locale.getDefault() : Locale.forLanguageTag(lang);
            int result = tts.setLanguage(locale);
            if (result == TextToSpeech.LANG_MISSING_DATA || result == TextToSpeech.LANG_NOT_SUPPORTED) {
                tts.setLanguage(Locale.forLanguageTag("en-US"));
            }
            float speechRate = (float) Math.max(0.5d, Math.min(rate, 1.5d));
            tts.setSpeechRate(speechRate);
            tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "meitian");
        });
    }

    @JavascriptInterface
    public void stop() {
        main.post(() -> {
            if (ready) tts.stop();
        });
    }

    void shutdown() {
        ready = false;
        tts.shutdown();
    }
}
