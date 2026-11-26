# Capacitor plugins and our WebView bridges. R8 is release-only.
-keep public class * extends com.getcapacitor.Plugin { *; }
-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }
-keepclassmembers class * {
    @com.getcapacitor.annotation.PluginMethod public *;
}
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class com.getcapacitor.** { *; }
-keep class com.meitian.app.** { *; }
-keep class ee.forgr.nativepurchases.** { *; }

# Play services / AdMob / Billing ship consumer rules; don't strip the annotations they reflect on.
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod
-keepattributes SourceFile,LineNumberTable
-keep class com.google.android.gms.ads.** { *; }
-keep class com.google.android.gms.internal.consent_sdk.** { *; }
-dontwarn com.google.android.gms.**
-keep class com.android.billingclient.** { *; }
