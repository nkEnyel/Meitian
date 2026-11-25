package com.meitian.app;

import android.content.pm.ApplicationInfo;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Tells the web layer whether this APK is debuggable.
 * Debug builds request Google's demo ad units. Release builds do not.
 */
@CapacitorPlugin(name = "AdsBuild")
public class AdsBuildPlugin extends Plugin {
    @PluginMethod
    public void isDebuggable(PluginCall call) {
        boolean debuggable =
            (getContext().getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        JSObject ret = new JSObject();
        ret.put("debuggable", debuggable);
        call.resolve(ret);
    }
}
