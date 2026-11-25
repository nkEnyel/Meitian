package com.meitian.app;

import java.io.OutputStream;
import java.io.PrintWriter;
import java.io.StringWriter;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

import org.json.JSONArray;
import org.json.JSONObject;

/** Posts an uncaught native exception to the existing /api/log sink. */
public final class CrashReporter {
    private static final String ENDPOINT = "https://app-production-f4c54ae2.up.railway.app/api/log";

    private CrashReporter() {}

    static void install() {
        Thread.UncaughtExceptionHandler previous = Thread.getDefaultUncaughtExceptionHandler();
        Thread.setDefaultUncaughtExceptionHandler((thread, error) -> {
            try {
                post(error);
            } catch (Throwable ignored) {
                // A failing reporter must not hide the original crash.
            }
            if (previous != null) previous.uncaughtException(thread, error);
        });
    }

    private static void post(Throwable error) throws Exception {
        String message = error.getClass().getSimpleName();
        if (error.getMessage() != null && !error.getMessage().isEmpty()) {
            message = message + ": " + error.getMessage();
        }
        StringWriter stackWriter = new StringWriter();
        error.printStackTrace(new PrintWriter(stackWriter));
        String stack = stackWriter.toString();
        if (stack.length() > 4000) stack = stack.substring(0, 4000);

        JSONObject line = new JSONObject();
        line.put("level", "error");
        line.put("msg", message);
        JSONObject ctx = new JSONObject();
        ctx.put("native", true);
        ctx.put("stack", stack);
        line.put("ctx", ctx);
        JSONArray body = new JSONArray();
        body.put(line);

        byte[] bytes = body.toString().getBytes(StandardCharsets.UTF_8);
        HttpURLConnection connection = (HttpURLConnection) new URL(ENDPOINT).openConnection();
        connection.setConnectTimeout(2000);
        connection.setReadTimeout(2000);
        connection.setRequestMethod("POST");
        connection.setDoOutput(true);
        connection.setRequestProperty("Content-Type", "application/json");
        connection.setFixedLengthStreamingMode(bytes.length);
        try (OutputStream out = connection.getOutputStream()) {
            out.write(bytes);
        }
        connection.getResponseCode();
        connection.disconnect();
    }
}
