// Passkeys, on iPhone's own sheet over the app: Umpire's own account, made and signed in to here (src/account.js), and The Tennis Broker's,
// for the names of its players (src/broker.js). A passkey belongs to a website's address, and that site says which apps may use its
// passkeys (its apple-app-site-association file; Associated Domains in app.json). What comes back is for the server to check.

import AuthenticationServices
import UIKit

final class Passkey: NSObject, ASAuthorizationControllerDelegate, ASAuthorizationControllerPresentationContextProviding {
  // the controller holds its delegate weakly: kept until it has answered
  private static var asking: Passkey?

  private let done: ([String: String]) -> Void
  private let controller: ASAuthorizationController

  private init(_ controller: ASAuthorizationController, _ done: @escaping ([String: String]) -> Void) {
    self.controller = controller
    self.done = done
    super.init()
  }

  /// done: { state: "ready", credentialId, clientDataJSON, authenticatorData, signature } (base64url), "cancelled", or
  /// "failed" with why, in the system's own words, for the log.
  static func ask(site: String, challenge: String, done: @escaping ([String: String]) -> Void) {
    guard let bytes = Data(base64url: challenge) else { return done(["state": "failed", "why": "the challenge isn't base64url"]) }
    show(ASAuthorizationPlatformPublicKeyCredentialProvider(relyingPartyIdentifier: site).createCredentialAssertionRequest(challenge: bytes), done)
  }

  /// A new passkey, for an account just being made. user: the account's own number at the server, base64url as the challenge is.
  /// done: { state: "ready", credentialId, clientDataJSON, attestationObject }, or as ask has it.
  static func make(site: String, challenge: String, name: String, user: String, done: @escaping ([String: String]) -> Void) {
    guard let bytes = Data(base64url: challenge), let id = Data(base64url: user) else { return done(["state": "failed", "why": "the challenge or the user isn't base64url"]) }
    show(ASAuthorizationPlatformPublicKeyCredentialProvider(relyingPartyIdentifier: site).createCredentialRegistrationRequest(challenge: bytes, name: name, userID: id), done)
  }

  private static func show(_ request: ASAuthorizationRequest, _ done: @escaping ([String: String]) -> Void) {
    asking?.controller.cancel()
    let one = Passkey(ASAuthorizationController(authorizationRequests: [request]), done)
    asking = one
    one.controller.delegate = one
    one.controller.presentationContextProvider = one
    one.controller.performRequests()
  }

  private func answer(_ said: [String: String]) {
    if Passkey.asking === self { Passkey.asking = nil }
    done(said)
  }

  func presentationAnchor(for controller: ASAuthorizationController) -> ASPresentationAnchor {
    let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
    let scene = scenes.first { $0.activationState == .foregroundActive } ?? scenes.first
    return scene?.windows.first { $0.isKeyWindow } ?? scene?.windows.first ?? ASPresentationAnchor()
  }

  func authorizationController(controller: ASAuthorizationController, didCompleteWithAuthorization authorization: ASAuthorization) {
    if let new = authorization.credential as? ASAuthorizationPlatformPublicKeyCredentialRegistration {
      guard let attested = new.rawAttestationObject else { return answer(["state": "failed", "why": "no attestation"]) }
      return answer(["state": "ready", "credentialId": new.credentialID.base64url, "clientDataJSON": new.rawClientDataJSON.base64url, "attestationObject": attested.base64url])
    }
    guard let used = authorization.credential as? ASAuthorizationPlatformPublicKeyCredentialAssertion else {
      return answer(["state": "failed", "why": "not a passkey"])
    }
    answer([
      "state": "ready",
      "credentialId": used.credentialID.base64url,
      "clientDataJSON": used.rawClientDataJSON.base64url,
      "authenticatorData": used.rawAuthenticatorData.base64url,
      "signature": used.signature.base64url,
    ])
  }

  func authorizationController(controller: ASAuthorizationController, didCompleteWithError error: Error) {
    if (error as? ASAuthorizationError)?.code == .canceled { return answer(["state": "cancelled"]) }
    NSLog("[Umpire] the passkey: %@", String(describing: error))
    answer(["state": "failed", "why": error.localizedDescription])
  }
}

/// base64url without its padding, as passkeys and the server write it.
private extension Data {
  init?(base64url: String) {
    var text = base64url.replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/")
    text += String(repeating: "=", count: (4 - text.count % 4) % 4)
    self.init(base64Encoded: text)
  }
  var base64url: String {
    base64EncodedString().replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
  }
}
