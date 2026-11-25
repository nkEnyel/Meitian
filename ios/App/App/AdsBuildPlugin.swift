import Capacitor

/// Debug vs release for ad-unit selection. iOS DEBUG builds are test ads.
@objc(AdsBuildPlugin)
public class AdsBuildPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "AdsBuildPlugin"
    public let jsName = "AdsBuild"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "isDebuggable", returnType: CAPPluginReturnPromise)
    ]

    @objc func isDebuggable(_ call: CAPPluginCall) {
        #if DEBUG
        call.resolve(["debuggable": true])
        #else
        call.resolve(["debuggable": false])
        #endif
    }
}
