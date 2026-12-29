// Not used since 28 December 2026: Share shows a report's cover and makes the report when it is shared (src/screens/Report.js), so this
// goes with the next build. It showed a match's report as it is: its pages one under another, as wide as there is room for, read and searched by VoiceOver
// as any PDF is. A web view asks another process for a PDF's pages, and on a simulator never got them (27 December 2026).

import ExpoModulesCore
import PDFKit

final class PagesView: ExpoView {
  private let pages = PDFView()
  private var shown: URL?
  private var fresh = false

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    clipsToBounds = true
    pages.displayMode = .singlePageContinuous
    pages.pageBreakMargins = UIEdgeInsets(top: 10, left: 10, bottom: 10, right: 10)
    pages.backgroundColor = .clear
    pages.autoScales = true
    addSubview(pages)
  }

  func show(_ url: URL?) {
    guard url != shown else { return }
    shown = url
    fresh = true
    pages.document = url.flatMap { PDFDocument(url: $0) }
    NSLog("[Umpire] report: %d pages", pages.document?.pageCount ?? 0)
    fit()
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    guard pages.frame != bounds else { return }
    pages.frame = bounds
    fit()
  }

  /// As wide as there is room for, whichever way iPhone is held, and no smaller; four times that at most.
  private func fit() {
    let whole = pages.scaleFactorForSizeToFit
    guard pages.document != nil, whole > 0 else { return }
    pages.minScaleFactor = whole
    pages.maxScaleFactor = whole * 4
    pages.scaleFactor = whole
    pages.autoScales = true
    if fresh { pages.goToFirstPage(nil) }
    fresh = false
  }
}
