// A button that opens iOS's own menu: on iOS 26 a glass one, which its menu pours out of (Francisco, 25 December 2026: "Use
// Apple's liquid glass design language"). Without glass it is clear, and lies over words the app has drawn. The app says
// what is in the menu (src/ui/menu.ios.js); what is picked goes back as an event.

import ExpoModulesCore
import UIKit

struct MenuItem: Record {
  @Field var id: String = ""
  @Field var name: String = ""
  /// Items of one section stand together, a line between it and the next.
  @Field var section: Int = 0
  @Field var on: Bool = false
  /// The menu is left open, for another to be picked.
  @Field var stays: Bool = false
  @Field var symbol: String? = nil
  @Field var danger: Bool = false
}

final class MenuButton: ExpoView {
  let onPick = EventDispatcher()

  var items: [MenuItem] = []
  var glass = false
  var title = ""
  var label = ""
  /// The ball of whoever serves, before the words; or the arrows of a choice, after them.
  var ball = false
  var arrows = false
  var opens = false

  private let button = UIButton(type: .system)
  private var opened = false

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    button.showsMenuAsPrimaryAction = true
    button.preferredMenuElementOrder = .fixed
    addSubview(button)
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    button.frame = bounds
  }

  func refresh() {
    button.configuration = look()
    button.accessibilityLabel = label
    button.menu = menu()
    // one that stays open shows what was just picked
    button.contextMenuInteraction?.updateVisibleMenu { [weak self] now in self?.menu() ?? now }
    guard opens, !opened else { return }
    opened = true
    // a simulator asked to show the menu (src/preview.js)
    DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) { [weak self] in
      if #available(iOS 17.4, *) { self?.button.performPrimaryAction() }
    }
  }

  private func menu() -> UIMenu {
    var sections: [Int: [UIMenuElement]] = [:]
    for item in items {
      var how: UIMenuElement.Attributes = []
      if item.danger { how.insert(.destructive) }
      if item.stays { how.insert(.keepsMenuPresented) }
      let id = item.id
      sections[item.section, default: []].append(UIAction(
        title: item.name, image: item.symbol.flatMap { UIImage(systemName: $0) }, attributes: how, state: item.on ? .on : .off
      ) { [weak self] _ in self?.onPick(["id": id]) })
    }
    return UIMenu(children: sections.keys.sorted().map { UIMenu(options: .displayInline, children: sections[$0] ?? []) })
  }

  private static let ink = UIColor { $0.userInterfaceStyle == .dark ? .white : UIColor(red: 15 / 255, green: 21 / 255, blue: 18 / 255, alpha: 1) }

  private func look() -> UIButton.Configuration {
    guard glass else {
      var clear = UIButton.Configuration.plain()
      clear.background.backgroundColor = .clear
      return clear
    }
    var look: UIButton.Configuration
    if #available(iOS 26.0, *) {
      look = .glass()
    } else {
      look = .gray()
      look.background.visualEffect = UIBlurEffect(style: .systemThinMaterial)
      look.background.backgroundColor = .clear
    }
    look.cornerStyle = .capsule
    var words = AttributedString(title)
    words.font = UIFontMetrics(forTextStyle: .body).scaledFont(for: .systemFont(ofSize: 16, weight: .medium), maximumPointSize: 20)
    look.attributedTitle = words
    look.titleLineBreakMode = .byTruncatingTail
    look.baseForegroundColor = MenuButton.ink
    look.contentInsets = NSDirectionalEdgeInsets(top: 0, leading: 14, bottom: 0, trailing: 14)
    look.imagePadding = 8
    if ball {
      look.image = MenuButton.ball
      look.imagePlacement = .leading
    } else if arrows {
      look.image = UIImage(systemName: "chevron.up.chevron.down", withConfiguration: UIImage.SymbolConfiguration(pointSize: 11, weight: .semibold))?
        .withTintColor(MenuButton.ink.withAlphaComponent(0.6), renderingMode: .alwaysOriginal)
      look.imagePlacement = .trailing
    }
    return look
  }

  /// The tennis ball, ringed so that it shows on light glass as well.
  private static let ball: UIImage = {
    func drawn(_ ring: UIColor) -> UIImage {
      let size = CGSize(width: 16, height: 16)
      return UIGraphicsImageRenderer(size: size).image { _ in
        let circle = UIBezierPath(ovalIn: CGRect(origin: .zero, size: size).insetBy(dx: 1, dy: 1))
        UIColor(red: 215 / 255, green: 242 / 255, blue: 74 / 255, alpha: 1).setFill()
        circle.fill()
        ring.setStroke()
        circle.lineWidth = 2
        circle.stroke()
      }
    }
    let light = drawn(UIColor(red: 36 / 255, green: 116 / 255, blue: 79 / 255, alpha: 1))
    let both = UIImageAsset()
    both.register(light, with: UITraitCollection(userInterfaceStyle: .light))
    both.register(drawn(UIColor(red: 215 / 255, green: 242 / 255, blue: 74 / 255, alpha: 1)), with: UITraitCollection(userInterfaceStyle: .dark))
    return light.withRenderingMode(.alwaysOriginal)
  }()
}
