// The iPhone's native side of Umpire: the voice (Voice.swift), the Apple Watch (Link.swift), a passkey (Passkey.swift), one's own iCloud (Cloud.swift), the score on the Lock Screen (Live.swift), a match's weather (Conditions.swift), a reel's story (Teller.swift), a button with iOS's own menu
// (MenuButton.swift) and one with its list of speakers (Speaker.swift), as the app's JavaScript calls them (modules/umpire/index.js,
// src/ui/menu.ios.js, src/ui/picker.ios.js).

import AVFoundation
import ExpoModulesCore

public class UmpireModule: Module {
  private var hearing: NSObjectProtocol?
  private var clouding: NSObjectProtocol?

  public func definition() -> ModuleDefinition {
    Name("Umpire")

    Events("onHeard", "onSpeaker", "onTold", "onCloud")

    OnCreate {
      Link.shared.module = self
      Link.shared.activate()
    }

    OnDestroy {
      if Link.shared.module === self { Link.shared.module = nil }
    }

    OnStartObserving("onHeard") { Link.shared.setObserving(true) }
    OnStopObserving("onHeard") { Link.shared.setObserving(false) }

    // The speaker iPhone's sound goes to: { outside, name }, now and each time it changes.
    Function("speaker") { () -> [String: Any] in
      return Speaker.now()
    }
    OnStartObserving("onSpeaker") {
      self.hearing = NotificationCenter.default.addObserver(forName: AVAudioSession.routeChangeNotification, object: nil, queue: .main) { [weak self] _ in
        self?.sendEvent("onSpeaker", Speaker.now())
      }
    }
    OnStopObserving("onSpeaker") {
      if let hearing = self.hearing { NotificationCenter.default.removeObserver(hearing) }
      self.hearing = nil
    }

    // Which of these recordings are here (the built-in ones, and the players' own kept by keepLine).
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

    // The Watch's calls are made here, or aren't. awake: there is a match to call, so that iPhone, locked or not, and a
    // Bluetooth speaker are kept from going to sleep between them.
    AsyncFunction("calls") { (on: Bool, awake: Bool) in
      Link.shared.call(on, awake: awake)
    }.runOnQueue(.main)

    // A recording's own bytes, or the music for a reel of so many seconds ("music_25"), for the page that films a reel.
    AsyncFunction("bytes") { (id: String) -> String? in
      return Voice.shared.bytes(id)?.base64EncodedString()
    }

    // A sentence just recorded for the players, tidied and kept under its id; and those no longer wanted let go of.
    AsyncFunction("keepLine") { (id: String, file: URL) -> Bool in
      return Voice.shared.keepLine(id, from: file) != nil
    }
    Function("forgetLines") { (ids: [String]) in
      Voice.shared.forget(ids)
    }

    // Umpire opened on the Watch, for a match just set up here.
    AsyncFunction("openWatch") { (promise: Promise) in
      Link.shared.open { promise.resolve($0) }
    }

    // Signs in with a passkey of a site's, on iPhone's own sheet (Passkey.swift).
    AsyncFunction("passkey") { (site: String, challenge: String, promise: Promise) in
      Passkey.ask(site: site, challenge: challenge) { promise.resolve($0) }
    }.runOnQueue(.main)

    // A new passkey for a site's account being made there.
    AsyncFunction("newPasskey") { (site: String, challenge: String, name: String, user: String, promise: Promise) in
      Passkey.make(site: site, challenge: challenge, name: name, user: user) { promise.resolve($0) }
    }.runOnQueue(.main)

    // The matches in one's own iCloud (Cloud.swift).
    Function("cloudStands") { () -> String in
      return Cloud.stands()
    }
    Function("cloudKeep") { (text: String) -> Bool in
      return Cloud.keep(text)
    }
    Function("cloudRead") { () -> String? in
      return Cloud.read()
    }
    OnStartObserving("onCloud") {
      self.clouding = Cloud.watch { [weak self] in self?.sendEvent("onCloud", [:]) }
    }
    OnStopObserving("onCloud") {
      if let clouding = self.clouding { NotificationCenter.default.removeObserver(clouding) }
      self.clouding = nil
    }

    // The score on the Lock Screen and in the Dynamic Island: how it stands now, or null once there is none (Live.swift).
    AsyncFunction("live") { (score: [String: Any]?) in
      Live.show(score)
    }.runOnQueue(.main)

    // Places by name, and the weather there between two moments; null where Apple couldn't be reached (Conditions.swift).
    AsyncFunction("places") { (words: String) async -> [[String: Any]]? in
      return await Conditions.places(words)
    }
    AsyncFunction("weather") { (lat: Double, lon: Double, from: Double, to: Double) async -> [[String: Any]]? in
      return await Conditions.hours(lat: lat, lon: lon, from: from, to: to)
    }
    // Apple's model on this iPhone, for the words on a match's page (Teller.swift).
    Function("writesHere") { () -> String in
      return Teller.here()
    }
    AsyncFunction("summarise") { (rules: String, asked: String) async -> [String: Any] in
      let got = await Teller.summarise(rules: rules, asked: asked)
      if let why = got["why"] { NSLog("%@", "[Umpire] no summary: \(why)") }
      return got
    }
    // The same asked of Apple's model on its servers, in a build that has Apple's leave for it (Teller.swift).
    AsyncFunction("summariseThere") { (rules: String, asked: String) async -> [String: Any] in
      let got = await Teller.summariseThere(rules: rules, asked: asked)
      if let why = got["why"] { NSLog("%@", "[Umpire] no summary from Apple's servers: \(why)") }
      return got
    }
    // Apple's model on its servers, for a reel's story (Teller.swift): how it stands, and the story asked of it, "onTold" as it comes.
    Function("teller") { () -> [String: Any] in
      let stands = Teller.stands()
      NSLog("%@", "[Umpire] Apple's model: \(stands)") // never as a format: what Apple says may hold a %
      return stands
    }
    AsyncFunction("writeStory") { (id: String, rules: String, asked: String, slots: [String], tones: [String]) async -> [String: Any] in
      let got = await Teller.write(rules: rules, asked: asked, slots: slots, tones: tones) { [weak self] text in
        self?.sendEvent("onTold", ["id": id, "text": text])
      }
      if let why = got["why"] { NSLog("%@", "[Umpire] Apple's model didn't write: \(why)") }
      return got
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

    // A button that opens iOS's own list of speakers, drawn by the app (Speaker.swift). The menu's stays the first: it goes by the
    // module's name alone.
    View(SpeakerPicker.self) {
      Prop("opens") { (view: SpeakerPicker, opens: Bool) in view.opens = opens }
    }

    // A match's report, page by page (PagesView.swift).
    View(PagesView.self) {
      Prop("uri") { (view: PagesView, uri: URL?) in view.show(uri) }
    }
  }
}
