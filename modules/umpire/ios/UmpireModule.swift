// The iPhone's native side of Umpire: the voice (Voice.swift), the Apple Watch (Link.swift), a passkey (Passkey.swift), a match's weather (Conditions.swift) and a button with iOS's own menu
// (MenuButton.swift), as the app's JavaScript calls them (modules/umpire/index.js, src/ui/menu.ios.js).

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

    // A name just recorded, tidied and kept under its id.
    AsyncFunction("keepName") { (id: String, file: URL) -> Bool in
      return Voice.shared.keepName(id, from: file) != nil
    }

    // Umpire opened on the Watch, for a match just set up here.
    AsyncFunction("openWatch") { (promise: Promise) in
      Link.shared.open { promise.resolve($0) }
    }

    // Signs in with a passkey of a site's, on iPhone's own sheet (Passkey.swift).
    AsyncFunction("passkey") { (site: String, challenge: String, promise: Promise) in
      Passkey.ask(site: site, challenge: challenge) { promise.resolve($0) }
    }.runOnQueue(.main)

    // Places by name, and the weather there between two moments; null where Apple couldn't be reached (Conditions.swift).
    AsyncFunction("places") { (words: String) async -> [[String: Any]]? in
      return await Conditions.places(words)
    }
    AsyncFunction("weather") { (lat: Double, lon: Double, from: Double, to: Double) async -> [[String: Any]]? in
      return await Conditions.hours(lat: lat, lon: lon, from: from, to: to)
    }
    Function("units") { () -> [String: Bool] in
      return Conditions.units()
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

    // A button that opens iOS's own menu (MenuButton.swift).
    View(MenuButton.self) {
      Events("onPick")

      Prop("items") { (view: MenuButton, items: [MenuItem]) in view.items = items }
      Prop("title") { (view: MenuButton, title: String) in view.title = title }
      Prop("label") { (view: MenuButton, label: String) in view.label = label }
      Prop("ball") { (view: MenuButton, ball: Bool) in view.ball = ball }
      Prop("arrows") { (view: MenuButton, arrows: Bool) in view.arrows = arrows }
      Prop("opens") { (view: MenuButton, opens: Bool) in view.opens = opens }

      OnViewDidUpdateProps { (view: MenuButton) in view.refresh() }
    }
  }
}
