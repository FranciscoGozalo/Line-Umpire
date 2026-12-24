// The iPhone's native side of Umpire: the voice (Voice.swift) and the Apple Watch (Link.swift), as the app's JavaScript
// calls them (modules/umpire/index.js).

import ExpoModulesCore

public class UmpireModule: Module {
  public func definition() -> ModuleDefinition {
    Name("Umpire")

    Events("onHeard")

    OnCreate {
      Link.shared.module = self
      Link.shared.activate()
    }

    OnDestroy {
      if Link.shared.module === self { Link.shared.module = nil }
    }

    OnStartObserving("onHeard") { Link.shared.setObserving(true) }
    OnStopObserving("onHeard") { Link.shared.setObserving(false) }

    // Which of these recordings are here (the built-in ones, and names kept by keepName).
    Function("have") { (ids: [String]) -> [String] in
      return ids.filter { Voice.shared.has($0) }
    }

    // Sentences, each a list of recordings, said in order; whatever was being said stops.
    AsyncFunction("say") { (call: [[String]]) -> Bool in
      return Voice.shared.play(call)
    }.runOnQueue(.main)

    AsyncFunction("hush") { () in
      Voice.shared.stop()
    }.runOnQueue(.main)

    // The scoreboard is on, with its sound: the Watch's calls are made here, and a Bluetooth speaker is kept from going
    // to sleep between them.
    AsyncFunction("board") { (on: Bool) in
      Link.shared.board = on
      Voice.shared.keepAwake(on)
    }.runOnQueue(.main)

    // A recording's own bytes, or the music for a reel of so many seconds ("music_25"), for the page that films a reel.
    AsyncFunction("bytes") { (id: String) -> String? in
      return Voice.shared.bytes(id)?.base64EncodedString()
    }

    // A name just recorded, tidied and kept under its id, and sent to the Watch.
    AsyncFunction("keepName") { (id: String, file: URL) -> Bool in
      guard let kept = Voice.shared.keepName(id, from: file) else { return false }
      Link.shared.sendName(id, kept)
      return true
    }

    // Names' recordings, sent to a Watch that may not have them yet.
    Function("sendNames") { (ids: [String]) in
      for id in ids {
        if let url = Voice.shared.name(id) { Link.shared.sendName(id, url) }
      }
    }

    Function("tell") { (state: [String: Any]) in
      Link.shared.send(state)
    }

    // What the Watch said before the JavaScript was listening.
    Function("takeHeard") { () -> [[String: Any]] in
      return Link.shared.take()
    }

    Function("watch") { () -> [String: Any] in
      return Link.shared.status()
    }
  }
}
