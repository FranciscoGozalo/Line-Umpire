// The Watch app's pages, one above the other (turn the Digital Crown, or swipe up): Calling (Start Calling or Stop,
// Mute, the latest call large), the match's score while one is being scored on the iPhone, and the session's calls.
// A call opens as a sheet, seen from above (ReplayView). A line shows for a moment at the foot when there is
// something to say.

import SwiftUI
import WatchKit

extension Color {
    // the iPhone app's own colours (src/ui/kit.js)
    static let luGreen = Color(red: 48 / 255, green: 209 / 255, blue: 88 / 255)
    static let luGreenInk = Color(red: 3 / 255, green: 32 / 255, blue: 14 / 255)
    static let luRed = Color(red: 1, green: 69 / 255, blue: 58 / 255)
    static let luYellow = Color(red: 1, green: 214 / 255, blue: 10 / 255)
    static let luDim = Color(red: 169 / 255, green: 177 / 255, blue: 172 / 255)
    static let luBall = Color(red: 220 / 255, green: 242 / 255, blue: 75 / 255)
    // the court's ground on the plan, as the iPhone's looking back draws it
    static let luGround = Color(red: 30 / 255, green: 38 / 255, blue: 34 / 255)
}

/// A call opened from a page: its place in the list of the session's calls.
struct Opened: Identifiable, Equatable {
    let index: Int
    var id: Int { index }
}

struct RootView: View {
    @EnvironmentObject private var link: WatchLink
    @Environment(\.scenePhase) private var scenePhase
    @State private var page = 0
    @State private var opened: Opened? = nil

    var body: some View {
        TabView(selection: $page) {
            CallingView(open: open)
                .tag(0)
            if link.state.match != nil {
                ScoreView()
                    .tag(1)
            }
            CallsView(open: open)
                .tag(2)
        }
        .tabViewStyle(.verticalPage)
        .sheet(item: $opened) { call in
            ReplayView(start: call.index)
        }
        .overlay(alignment: .bottom) {
            if let notice = link.notice {
                Text(notice)
                    .font(.system(size: 13))
                    .multilineTextAlignment(.center)
                    .padding(.horizontal, 10)
                    .padding(.vertical, 6)
                    .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(Color(white: 0.24)))
                    .padding(.horizontal, 6)
                    .allowsHitTesting(false)
            }
        }
        .onChange(of: scenePhase) { _, phase in
            if phase == .active { link.refresh() }
        }
        // the score's page goes with the match
        .onChange(of: link.state.match == nil) { _, none in
            if none && page == 1 { page = 0 }
        }
        .onAppear {
            // the screenshots on the simulator: the page asked for
            switch link.shown ?? "" {
            case "score": page = 1
            case "calls": page = 2
            case "replay": opened = Opened(index: max(0, link.state.calls.count - 1))
            default: break
            }
        }
    }

    private func open(_ index: Int) {
        opened = Opened(index: index)
    }
}

/// A capsule button across the screen: green for the step that starts something, red for Stop, grey otherwise; one
/// that can't be used yet grey with its name still readable.
struct WideButton: View {
    let title: String
    var fill: Color = Color.luGreen
    var ink: Color = Color.luGreenInk
    let action: () -> Void
    @Environment(\.isEnabled) private var enabled

    var body: some View {
        Button(action: action) {
            Text(title)
                .font(.system(size: 17, weight: .semibold))
                .foregroundStyle(enabled ? ink : Color(white: 0.62))
                .lineLimit(1)
                .minimumScaleFactor(0.7)
                .frame(maxWidth: .infinity, minHeight: 44)
                .background(Capsule().fill(enabled ? fill : Color.white.opacity(0.12)))
        }
        .buttonStyle(.plain)
    }
}

/// A round button with one of Apple's symbols; its name is for VoiceOver.
struct RoundIcon: View {
    let symbol: String
    let label: String
    var on: Bool = false
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Image(systemName: symbol)
                .font(.system(size: 18, weight: .semibold))
                .foregroundStyle(on ? Color.black : Color.white)
                .frame(width: 44, height: 44)
                .background(Circle().fill(on ? Color.white : Color.white.opacity(0.18)))
        }
        .buttonStyle(.plain)
        .accessibilityLabel(label)
        .accessibilityAddTraits(on ? .isSelected : [])
    }
}

// MARK: Calling

/// Calling on the iPhone: Start Calling (once a court is set there; otherwise what to do on the iPhone), or the
/// latest call large with Mute and Stop. A tap on the latest call shows it from above.
struct CallingView: View {
    @EnvironmentObject private var link: WatchLink
    let open: (Int) -> Void

    var body: some View {
        let s = link.state
        VStack(spacing: 6) {
            status(s)
            Spacer(minLength: 0)
            centre(s)
            Spacer(minLength: 0)
            controls(s)
        }
        .padding(.horizontal, 2)
    }

    @ViewBuilder
    private func status(_ s: UmpireState) -> some View {
        HStack(spacing: 6) {
            if s.calling {
                Circle()
                    .fill(s.paused ? Color.luYellow : Color.luRed)
                    .frame(width: 8, height: 8)
                Text(s.paused ? "Paused" : s.demo ? "A made-up rally" : "Calling")
                    .font(.system(size: 15, weight: .semibold))
            } else {
                Text("Line Umpire")
                    .font(.system(size: 15, weight: .semibold))
                    .foregroundStyle(Color.luGreen)
            }
            Spacer(minLength: 0)
        }
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isHeader)
    }

    @ViewBuilder
    private func centre(_ s: UmpireState) -> some View {
        if s.calling, let last = s.calls.last {
            Button {
                open(s.calls.count - 1)
            } label: {
                VStack(spacing: 2) {
                    Text(last.name.uppercased())
                        .font(.system(size: 46, weight: .heavy, design: .rounded))
                        .foregroundStyle(last.colour)
                        .lineLimit(1)
                        .minimumScaleFactor(0.5)
                    Text(last.detail)
                        .font(.system(size: 15, weight: .medium))
                        .monospacedDigit()
                        .lineLimit(1)
                        .minimumScaleFactor(0.7)
                    Text(s.counts)
                        .font(.system(size: 12))
                        .foregroundStyle(Color.luDim)
                        .monospacedDigit()
                }
                .frame(maxWidth: .infinity)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel("The latest call: \(last.spoken). \(s.counts).")
            .accessibilityHint("Shows it from above.")
        } else if s.calling {
            VStack(spacing: 4) {
                Text(s.paused ? "Calls paused" : "No calls yet")
                    .font(.system(size: 20, weight: .semibold))
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
                if !s.hint.isEmpty {
                    Text(s.hint)
                        .font(.system(size: 13))
                        .foregroundStyle(Color.luDim)
                        .multilineTextAlignment(.center)
                }
            }
            .frame(maxWidth: .infinity)
        } else {
            VStack(spacing: 4) {
                Text(s.ready ? "Ready to call" : "Not set up yet")
                    .font(.system(size: 20, weight: .semibold))
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
                Text(s.ready ? (s.route.isEmpty ? "The court is set on your iPhone." : "Calls play on \(s.route).")
                     : (s.hint.isEmpty ? "Set up the court on your iPhone first." : s.hint))
                    .font(.system(size: 13))
                    .foregroundStyle(Color.luDim)
                    .multilineTextAlignment(.center)
            }
            .frame(maxWidth: .infinity)
        }
    }

    @ViewBuilder
    private func controls(_ s: UmpireState) -> some View {
        if s.calling {
            HStack(spacing: 8) {
                RoundIcon(symbol: s.muted ? "speaker.slash.fill" : "speaker.wave.2.fill",
                          label: s.muted ? "Unmute the Calls" : "Mute the Calls", on: s.muted) {
                    link.setMuted(!s.muted)
                }
                WideButton(title: link.busy == "stop" ? "Stopping…" : "Stop", fill: Color.luRed, ink: Color.white) {
                    link.stopCalling()
                }
                .disabled(link.busy != nil)
                .accessibilityLabel("Stop Calling")
            }
        } else {
            WideButton(title: link.busy == "start" ? "Starting…" : "Start Calling") {
                link.startCalling()
            }
            .disabled(!s.ready || link.busy != nil)
        }
    }
}

// MARK: The session's calls

/// The session's calls, newest first; a tap shows one from above.
struct CallsView: View {
    @EnvironmentObject private var link: WatchLink
    let open: (Int) -> Void

    var body: some View {
        let s = link.state
        List {
            VStack(alignment: .leading, spacing: 2) {
                Text("Calls")
                    .font(.system(size: 17, weight: .semibold))
                    .foregroundStyle(Color.luGreen)
                Text(s.total == 0 ? "No calls yet." : s.counts)
                    .font(.system(size: 13))
                    .foregroundStyle(Color.luDim)
                    .monospacedDigit()
            }
            .listRowBackground(Color.clear)
            .accessibilityElement(children: .combine)
            .accessibilityAddTraits(.isHeader)
            ForEach(Array(s.calls.indices.reversed()), id: \.self) { i in
                Button {
                    open(i)
                } label: {
                    CallRow(call: s.calls[i])
                }
                .accessibilityLabel("Call \(s.calls[i].id): \(s.calls[i].spoken)")
                .accessibilityHint("Shows it from above.")
            }
        }
    }
}

struct CallRow: View {
    let call: CallInfo

    var body: some View {
        HStack(spacing: 8) {
            Circle()
                .fill(call.colour)
                .frame(width: 10, height: 10)
            VStack(alignment: .leading, spacing: 0) {
                Text(call.name)
                    .font(.system(size: 16, weight: .semibold))
                Text(call.detail)
                    .font(.system(size: 13))
                    .foregroundStyle(Color.luDim)
                    .monospacedDigit()
                    .lineLimit(1)
                    .minimumScaleFactor(0.8)
            }
            Spacer(minLength: 0)
            Text("\(call.id)")
                .font(.system(size: 13))
                .foregroundStyle(Color.luDim)
                .monospacedDigit()
        }
    }
}
