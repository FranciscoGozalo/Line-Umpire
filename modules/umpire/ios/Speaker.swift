// The speaker iPhone's sound goes to, and iOS's own list of them to choose another from (Francisco, 26 December 2026: "add a
// bluetooth button on the app to remind the user to connect to a speaker"). The list is Apple's AVRoutePickerView: a Bluetooth
// speaker already paired is one touch away in it, and no permission is asked for. The app draws the button
// (src/ui/speaker.js) and this lies over it, seen through, to take the touch.

import AVFoundation
import AVKit
import ExpoModulesCore

enum Speaker {
  /// What is heard through now. outside: something other than iPhone's own speaker, called by its name.
  static func now() -> [String: Any] {
    let own: [AVAudioSession.Port] = [.builtInSpeaker, .builtInReceiver]
    let other = AVAudioSession.sharedInstance().currentRoute.outputs.first { !own.contains($0.portType) }
    return ["outside": other != nil, "name": other?.portName ?? ""]
  }
}

final class SpeakerPicker: ExpoView {
  /// A simulator asked to show the list (src/preview.js).
  var opens = false
  private var opened = false
  private let picker = AVRoutePickerView()

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    picker.backgroundColor = .clear
    picker.tintColor = .clear
    picker.activeTintColor = .clear
    addSubview(picker)
  }

  private var button: UIButton? { picker.subviews.lazy.compactMap { $0 as? UIButton }.first }

  override func layoutSubviews() {
    super.layoutSubviews()
    picker.frame = bounds
    picker.layoutIfNeeded()
    // all of what the app has drawn is to be pressed, not just where Apple's picture would be
    button?.frame = picker.bounds
    guard opens, !opened, bounds.width > 0 else { return }
    opened = true
    DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) { [weak self] in
      guard let self else { return }
      let corner = self.hitTest(CGPoint(x: 6, y: self.bounds.midY), with: nil)
      NSLog("[Umpire] the speaker button is %.0f by %.0f, and its end %@", self.bounds.width, self.bounds.height, corner is UIButton ? "is pressed too" : "is not pressed")
      self.button?.sendActions(for: .touchUpInside)
    }
  }
}
