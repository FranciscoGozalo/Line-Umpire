// Apple's two models, as Umpire asks them.
//
// On this iPhone (SystemLanguageModel, from iOS 26 on an iPhone with Apple Intelligence): the paragraph or two on a match's page
// (src/core/summary.js). It needs nobody's leave, no key and no connection, and nothing leaves the iPhone.
//
// And a reel's story written by its model on its servers (Private Cloud Compute), from iOS 27 on an iPhone with Apple Intelligence:
// no key and no account, a daily limit of the person's own. It is given what Claude is given (src/core/brief.js): the score, no
// name, and nothing the Watch measured. The app needs Apple's leave for it: the entitlement com.apple.developer.private-cloud-compute, and beside
// it in app.json's infoPlist UmpireServerModel, without which it is never asked here, and never offered.
//
// Where a build has that leave, the same model can write a match's paragraphs too (summariseThere; Francisco, 27 December 2026: "the
// smarter model should also write the match summary"): it reasons over a whole match better than the one on this iPhone, which is
// asked wherever the larger one isn't there, has reached its limit or doesn't answer (src/summary.js).

import Foundation
#if canImport(FoundationModels) && compiler(>=6.2)
import FoundationModels
#endif

enum Teller {
  // Whether the one on this iPhone can be asked: 'ready', 'wait' (Apple Intelligence is still being made ready) or 'none'.
  static func here() -> String {
    #if canImport(FoundationModels) && compiler(>=6.2)
    if #available(iOS 26.0, macOS 26.0, *) {
      switch SystemLanguageModel.default.availability {
      case .available: return "ready"
      case .unavailable(.modelNotReady): return "wait"
      default: return "none"
      }
    }
    #endif
    return "none"
  }

  // Asks it: { text }, or { state: 'failed', why }.
  static func summarise(rules: String, asked: String) async -> [String: Any] {
    #if canImport(FoundationModels) && compiler(>=6.2)
    if #available(iOS 26.0, macOS 26.0, *), here() == "ready" {
      do {
        let session = LanguageModelSession(instructions: rules)
        let answer = try await session.respond(to: asked, options: GenerationOptions(temperature: 0.6, maximumResponseTokens: 420))
        return ["text": answer.content]
      } catch {
        return ["state": "failed", "why": "\(error)"]
      }
    }
    #endif
    return ["state": "failed", "why": "not here"]
  }

  // Whether this build has Apple's leave to ask the one on its servers.
  static var allowed: Bool { return Bundle.main.object(forInfoDictionaryKey: "UmpireServerModel") as? Bool ?? false }

  // A match's paragraphs asked of the one on Apple's servers: { text }, or { state: 'limit' | 'offline' | 'busy' | 'refused' | 'failed', why }.
  static func summariseThere(rules: String, asked: String) async -> [String: Any] {
    #if canImport(FoundationModels) && compiler(>=6.4)
    if allowed, #available(iOS 27.0, *) {
      do {
        let session = LanguageModelSession(model: PrivateCloudComputeLanguageModel(), instructions: rules)
        let answer = try await session.respond(to: asked, options: GenerationOptions(temperature: 0.6, maximumResponseTokens: 600))
        return answer.content.isEmpty ? ["state": "failed", "why": "empty"] : ["text": answer.content]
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

  // Whether it can be asked here: { state: 'ready' | 'limit' (used up for now, until: when it is there again, ms) | 'wait' (Apple
  // Intelligence isn't ready yet) | 'none' (not on this iPhone, or this version of iOS), built: whether this build has it at all }
  static func stands() -> [String: Any] {
    #if canImport(FoundationModels) && compiler(>=6.4)
    if allowed, #available(iOS 27.0, *) {
      let model = PrivateCloudComputeLanguageModel()
      switch model.availability {
      case .available:
        let used = model.quotaUsage
        guard used.isLimitReached else { return ["state": "ready", "built": true, "allowed": true] }
        var limit: [String: Any] = ["state": "limit", "built": true, "allowed": true]
        if let until = used.resetDate { limit["until"] = until.timeIntervalSince1970 * 1000 }
        return limit
      case .unavailable(.systemNotReady):
        return ["state": "wait", "built": true, "allowed": true]
      default:
        return ["state": "none", "built": true, "allowed": true]
      }
    }
    return ["state": "none", "built": true, "allowed": allowed]
    #else
    return ["state": "none", "built": false]
    #endif
  }

  // Asks for the story: { text: its JSON }, or { state: 'limit' | 'offline' | 'busy' | 'refused' | 'failed', why }. The answer can only
  // be in the shape asked for. told: all of it so far, as it comes.
  static func write(rules: String, asked: String, slots: [String], tones: [String], told: @escaping (String) -> Void) async -> [String: Any] {
    #if canImport(FoundationModels) && compiler(>=6.4)
    if allowed, #available(iOS 27.0, *) {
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
