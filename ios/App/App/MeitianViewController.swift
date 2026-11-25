import Capacitor

class MeitianViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(AdsBuildPlugin())
    }
}
