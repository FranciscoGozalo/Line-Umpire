// What a match was played in, for its reel (src/weather.js): a place found by name, from Apple Maps, and Apple Weather's hours
// there. Neither needs a permission, as nobody's location is used: only the place that was typed. WeatherKit has to be on for
// this app at Apple too, under Capabilities and under App Services; where it isn't, or there is no signal, there is no weather.

import CoreLocation
import Foundation
import MapKit
import WeatherKit

enum Conditions {
  // Places called `words` (a club, a park, a town), the likeliest first.
  @MainActor
  static func places(_ words: String) async -> [[String: Any]]? {
    let request = MKLocalSearch.Request()
    request.naturalLanguageQuery = words
    request.resultTypes = [.address, .pointOfInterest]
    do {
      return try await MKLocalSearch(request: request).start().mapItems.prefix(6).map { item in
        let p = item.placemark
        let name = item.name ?? p.name ?? words
        let around = [p.locality, p.administrativeArea, p.country].compactMap { $0 }.filter { $0 != name }
        return ["name": name, "line": around.prefix(2).joined(separator: ", "), "lat": p.coordinate.latitude, "lon": p.coordinate.longitude]
      }
    } catch let error as MKError where error.code == .placemarkNotFound {
      return []
    } catch {
      return nil
    }
  }

  // The hours between two moments (milliseconds since 1970).
  static func hours(lat: Double, lon: Double, from: Double, to: Double) async -> [[String: Any]]? {
    let place = CLLocation(latitude: lat, longitude: lon)
    let span = (Date(timeIntervalSince1970: from / 1000), Date(timeIntervalSince1970: to / 1000))
    guard let hourly = try? await WeatherService.shared.weather(for: place, including: .hourly(startDate: span.0, endDate: span.1)) else { return nil }
    return hourly.forecast.map { h in
      [
        "at": h.date.timeIntervalSince1970 * 1000,
        "c": h.temperature.converted(to: .celsius).value,
        "kind": h.condition.rawValue,
        "kmh": h.wind.speed.converted(to: .kilometersPerHour).value,
        "day": h.isDaylight,
      ]
    }
  }

  // How this iPhone is set to show them: its Temperature setting, and its region's own way with the wind.
  static func units() -> [String: Bool] {
    let shown = MeasurementFormatter().string(from: Measurement(value: 0, unit: UnitTemperature.celsius))
    return ["f": shown.hasSuffix("F"), "mph": Locale.current.measurementSystem != .metric]
  }
}
