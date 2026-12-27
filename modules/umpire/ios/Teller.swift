// A reel's story written by Apple's own model on its servers (Private Cloud Compute), from iOS 27 on an iPhone with Apple Intelligence:
// no key and no account, a daily limit of the person's own. It is given what Claude is given (src/core/brief.js): the score, no
// name, and nothing the Watch measured. The app needs Apple's leave for it (com.apple.developer.private-cloud-compute).

import Foundation
#if canImport(FoundationModels) && compiler(>=6.4)
import FoundationModels
#endif

enum Teller {
  // Whether it can be asked here: { state: 'ready' | 'limit' (used up for now, until: when it is there again, ms) | 'wait' (Apple
  // Intelligence isn't ready yet) | 'none' (not on this iPhone, or this version of iOS), built: whether this build has it at all }
  static func stands() -> [String: Any] {
    #if canImport(FoundationModels) && compiler(>=6.4)
    if #available(iOS 27.0, *) {
      let model = PrivateCloudComputeLanguageModel()
      switch model.availability {
      case .available:
        let used = model.quotaUsage
        guard used.isLimitReached else { return ["state": "ready", "built": true] }
        var limit: [String: Any] = ["state": "limit", "built": true]
        if let until = used.resetDate { limit["until"] = until.timeIntervalSince1970 * 1000 }
        return limit
      case .unavailable(.systemNotReady):
        return ["state": "wait", "built": true]
      default:
        return ["state": "none", "built": true]
      }
    }
    return ["state": "none", "built": true]
    #else
    return ["state": "none", "built": false]
    #endif
  }

  // Asks for the story: { text: its JSON }, or { state: 'limit' | 'offline' | 'busy' | 'refused' | 'failed', why }. The answer can only
  // be in the shape asked for. told: all of it so far, as it comes.
  static func write(rules: String, asked: String, slots: [String], tones: [String], told: @escaping (String) -> Void) async -> [String: Any] {
    #if canImport(FoundationModels) && compiler(>=6.4)
    if #available(iOS 27.0, *) {
      do {
        let session = LanguageModelSession(model: PrivateCloudComputeLanguageModel(), instructions: rules)
        var last = ""
        for try await part in session.streamResponse(to: Prompt(asked), schema: try shape(slots, tones), contextOptions: ContextOptions(includeSchemaInPrompt: true, reasoningLevel: .moderate)) {
          last = part.rawContent.jsonString
          told(last)
        }
        return last.isEmpty ? ["state": "failed", "why": "empty"] : ["text": last]
      } catch let e as PrivateCloudComputeLanguageModel.Error {
        switch e {
        case .quotaLimitReached: return ["state": "limit", "why": "\(e)"]
        case .networkFailure: return ["state": "offline", "why": "\(e)"]
        case .serviceUnavailable: return ["state": "busy", "why": "\(e)"]
        @unknown default: return ["state": "failed", "why": "\(e)"]
        }
      } catch let e as LanguageModelError {
        switch e {
        case .rateLimited, .timeout: return ["state": "busy", "why": "\(e)"]
        case .refusal, .guardrailViolation: return ["state": "refused", "why": "\(e)"]
        default: return ["state": "failed", "why": "\(e)"]
        }
      } catch {
        return ["state": "failed", "why": "\(error)"]
      }
    }
    #endif
    return ["state": "failed", "why": "not here"]
  }

  #if canImport(FoundationModels) && compiler(>=6.4)
  // The story's shape, as core/brief.js has it for Claude: a line and a plan for each of these pages and no other.
  @available(iOS 27.0, *)
  static func shape(_ slots: [String], _ tones: [String]) throws -> GenerationSchema {
    typealias Shape = DynamicGenerationSchema
    let text = Shape(type: String.self)
    func one(_ name: String, _ parts: [(String, Shape)]) -> Shape {
      return Shape(name: name, properties: parts.map { Shape.Property(name: $0.0, schema: $0.1) })
    }
    func each(_ name: String) -> Shape {
      return Shape(arrayOf: Shape(referenceTo: name), minimumElements: slots.count, maximumElements: slots.count)
    }
    return try GenerationSchema(
      root: one("Telling", [("story", text), ("title", text), ("plan", each("Page")), ("lines", each("Line"))]),
      dependencies: [
        Shape(name: "Slot", anyOf: slots),
        Shape(name: "Tone", anyOf: tones),
        one("Page", [("slot", Shape(referenceTo: "Slot")), ("adds", text)]),
        one("Line", [("slot", Shape(referenceTo: "Slot")), ("line", text), ("tone", Shape(referenceTo: "Tone"))]),
      ])
  }
  #endif
}
