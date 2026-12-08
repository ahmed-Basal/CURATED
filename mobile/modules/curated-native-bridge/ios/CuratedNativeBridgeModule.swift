import ExpoModulesCore
import Network
import UIKit

public final class CuratedNativeBridgeModule: Module {
  private let pathMonitor = NWPathMonitor()
  private let monitorQueue = DispatchQueue(label: "com.curated.nativebridge.network")
  private var isOnline = true

  public func definition() -> ModuleDefinition {
    Name("CuratedNativeBridge")

    OnCreate {
      self.pathMonitor.pathUpdateHandler = { [weak self] path in
        self?.isOnline = (path.status == .satisfied)
      }
      self.pathMonitor.start(queue: self.monitorQueue)
    }

    OnDestroy {
      self.pathMonitor.cancel()
    }

    Function("getDeviceProfile") { () -> [String: Any] in
      #if targetEnvironment(simulator)
      let isPhysicalDevice = false
      #else
      let isPhysicalDevice = true
      #endif

      return [
        "platform": "ios",
        "osVersion": "\(UIDevice.current.systemName) \(UIDevice.current.systemVersion)",
        "deviceModel": UIDevice.current.model,
        "architecture": "arm64",
        "nativeEngine": "Swift (Expo Modules JSI)",
        "isPhysicalDevice": isPhysicalDevice
      ]
    }

    Function("isNetworkAvailable") { () -> Bool in
      return self.isOnline
    }

    AsyncFunction("triggerHaptic") { (style: String) -> Bool in
      DispatchQueue.main.async {
        switch style {
        case "light":
          let generator = UIImpactFeedbackGenerator(style: .light)
          generator.prepare()
          generator.impactOccurred()
        case "medium":
          let generator = UIImpactFeedbackGenerator(style: .medium)
          generator.prepare()
          generator.impactOccurred()
        case "heavy":
          let generator = UIImpactFeedbackGenerator(style: .heavy)
          generator.prepare()
          generator.impactOccurred()
        case "success":
          let generator = UINotificationFeedbackGenerator()
          generator.prepare()
          generator.notificationOccurred(.success)
        case "error":
          let generator = UINotificationFeedbackGenerator()
          generator.prepare()
          generator.notificationOccurred(.error)
        default:
          let generator = UIImpactFeedbackGenerator(style: .medium)
          generator.prepare()
          generator.impactOccurred()
        }
      }
      return true
    }
  }
}
