import ExpoModulesCore
import AVFoundation
import UIKit

// What JavaScript sees as `LineUmpireCamera`: the camera view, the voice, the motion sensor and the phone's state.
public class LineUmpireCameraModule: Module {
  public func definition() -> ModuleDefinition {
    Name("LineUmpireCamera")

    OnCreate {
      Speaker.shared.prepare()
      Motion.shared.start()
    }

    // What this build can do that the first one couldn't, so JavaScript arriving in an update can ask before it
    // uses any of it.
    Constant("features") { () -> [String] in
      return ["sayOptions", "clips", "finder", "clipMegabits", "speakerAwake", "ballNet"]
    }

    // Where sound goes now: the Bluetooth speaker's name, or the phone's own speaker.
    Function("audioRoute") { () -> [String: String] in
      return Speaker.shared.route()
    }

    // The iPhone voice. Options (all optional): rate and pitch as multiples of the usual, volume from 0 to 1.
    AsyncFunction("say") { (text: String, options: [String: Any]?) in
      Speaker.shared.say(text, options: options ?? [:])
    }.runOnQueue(.main)

    // Recorded calls. Load them once (each clip's name and its file), then any of them plays at once.
    AsyncFunction("loadClips") { (clips: [String: String]) -> [String] in
      return Calls.shared.load(clips)
    }.runOnQueue(.main)

    AsyncFunction("playClip") { (name: String, volume: Double?) -> Bool in
      return Calls.shared.play(name, volume: volume ?? 1)
    }.runOnQueue(.main)

    AsyncFunction("unloadClips") { () in
      Calls.shared.unload()
    }.runOnQueue(.main)

    // Keeps a Bluetooth speaker awake between calls with a sound too quiet and low to hear, so it doesn't lose the
    // start of "Out". level (0 to 0.05, 0.002 unless given) and hz (10 to 200, 20 unless given) can be tuned.
    AsyncFunction("keepSpeakerAwake") { (on: Bool, level: Double?, hz: Double?) -> Bool in
      Hum.shared.set(on, level: level, hz: hz)
      return Hum.shared.isOn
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

    View(LineUmpireCameraView.self) {
      Events("onStatus", "onFrames")

      Prop("position") { (view: LineUmpireCameraView, value: String) in
        view.setPosition(value)
      }

      Prop("detecting") { (view: LineUmpireCameraView, value: Bool) in
        view.setDetecting(value)
      }

      Prop("roi") { (view: LineUmpireCameraView, value: [Double]) in
        view.setRoi(value)
      }

      // The ball finder's own settings (its colour and movement thresholds), so tuning can arrive in an update.
      Prop("finder") { (view: LineUmpireCameraView, value: [String: Any]) in
        view.setFinder(value)
      }

      // The ball network (BallNet.swift): off unless this says { on: true, ... } (src/tuning.js BALL_NET). Its answers
      // come with the frames (onFrames' `net`), what it costs with the status (`netMs`).
      Prop("ballNet") { (view: LineUmpireCameraView, value: [String: Any]) in
        view.setBallNet(value)
      }

      // How heavy a test clip is, in megabits a second (45 unless set): lighter clips are easier to send.
      Prop("clipMegabits") { (view: LineUmpireCameraView, value: Double) in
        view.setClipMegabits(value)
      }

      AsyncFunction("takeStill") { (view: LineUmpireCameraView, promise: Promise) in
        view.takeStill(promise)
      }

      AsyncFunction("findCrossings") { (view: LineUmpireCameraView, points: [[Double]], promise: Promise) in
        view.findCrossings(points, promise)
      }

      AsyncFunction("startClip") { (view: LineUmpireCameraView, seconds: Double, promise: Promise) in
        view.startClip(seconds: seconds, promise: promise)
      }

      AsyncFunction("stopClip") { (view: LineUmpireCameraView) in
        view.stopClip()
      }

      // The frames around a bounce the umpire holds for the network: [[t, u, v, across]], judged as they can be.
      AsyncFunction("ballNetLook") { (view: LineUmpireCameraView, path: [[Double]]) in
        view.ballNetLook(path)
      }
    }
  }
}

// What JavaScript sees as `LineUmpireRoutePicker`: Apple's button for choosing where sound plays.
public class LineUmpireRoutePickerModule: Module {
  public func definition() -> ModuleDefinition {
    Name("LineUmpireRoutePicker")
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
