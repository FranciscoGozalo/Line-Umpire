import ExpoModulesCore
import AVFoundation
import UIKit

// What JavaScript sees as `LineJudgeCamera`: the camera view, the voice, the motion sensor and the phone's state.
public class LineJudgeCameraModule: Module {
  public func definition() -> ModuleDefinition {
    Name("LineJudgeCamera")

    OnCreate {
      Speaker.shared.prepare()
      Motion.shared.start()
    }

    // Where sound goes now: the Bluetooth speaker's name, or the phone's own speaker.
    Function("audioRoute") { () -> [String: String] in
      return Speaker.shared.route()
    }

    AsyncFunction("say") { (text: String) in
      Speaker.shared.say(text)
    }.runOnQueue(.main)

    Function("cameraAccess") { () -> String in
      switch AVCaptureDevice.authorizationStatus(for: .video) {
      case .authorized: return "granted"
      case .notDetermined: return "undetermined"
      default: return "denied"
      }
    }

    AsyncFunction("requestCameraAccess") { (promise: Promise) in
      AVCaptureDevice.requestAccess(for: .video) { granted in
        promise.resolve(granted)
      }
    }

    // Gravity (in g, the phone's own axes), the biggest jolt since the last read, and how long ago that was.
    Function("motion") { () -> [String: Double] in
      return Motion.shared.read()
    }

    Function("thermalState") { () -> String in
      switch ProcessInfo.processInfo.thermalState {
      case .nominal: return "nominal"
      case .fair: return "fair"
      case .serious: return "serious"
      case .critical: return "critical"
      @unknown default: return "nominal"
      }
    }

    AsyncFunction("battery") { () -> [String: Any] in
      let device = UIDevice.current
      device.isBatteryMonitoringEnabled = true
      let state: String
      switch device.batteryState {
      case .charging: state = "charging"
      case .full: state = "full"
      case .unplugged: state = "unplugged"
      default: state = "unknown"
      }
      return ["level": Double(device.batteryLevel), "state": state]
    }.runOnQueue(.main)

    // While calling: the screen stays on but dim, which keeps the phone cooler. Off again: as it was.
    AsyncFunction("setCalling") { (on: Bool) in
      Screen.shared.setCalling(on)
    }.runOnQueue(.main)

    View(LineJudgeCameraView.self) {
      Events("onStatus", "onFrames")

      Prop("position") { (view: LineJudgeCameraView, value: String) in
        view.setPosition(value)
      }

      Prop("detecting") { (view: LineJudgeCameraView, value: Bool) in
        view.setDetecting(value)
      }

      Prop("roi") { (view: LineJudgeCameraView, value: [Double]) in
        view.setRoi(value)
      }

      AsyncFunction("takeStill") { (view: LineJudgeCameraView, promise: Promise) in
        view.takeStill(promise)
      }

      AsyncFunction("findCrossings") { (view: LineJudgeCameraView, points: [[Double]], promise: Promise) in
        view.findCrossings(points, promise)
      }

      AsyncFunction("startClip") { (view: LineJudgeCameraView, seconds: Double, promise: Promise) in
        view.startClip(seconds: seconds, promise: promise)
      }

      AsyncFunction("stopClip") { (view: LineJudgeCameraView) in
        view.stopClip()
      }
    }
  }
}

// What JavaScript sees as `LineJudgeRoutePicker`: Apple's button for choosing where sound plays.
public class LineJudgeRoutePickerModule: Module {
  public func definition() -> ModuleDefinition {
    Name("LineJudgeRoutePicker")
    View(RoutePickerView.self) {
      Events("onReady")
    }
  }
}

final class Screen {
  static let shared = Screen()
  private var brightnessBefore: CGFloat?

  func setCalling(_ on: Bool) {
    UIApplication.shared.isIdleTimerDisabled = on
    if on {
      if brightnessBefore == nil { brightnessBefore = UIScreen.main.brightness }
      UIScreen.main.brightness = 0.15
    } else if let before = brightnessBefore {
      UIScreen.main.brightness = before
      brightnessBefore = nil
    }
  }
}
