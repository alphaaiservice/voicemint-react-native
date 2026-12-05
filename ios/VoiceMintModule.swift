import AVFoundation
import Foundation
import React
import VoiceMint

/// The bridge to voicemint-ios. Each JS `VoiceMintSession` owns one native
/// session by id; events go to JS as `VoiceMintEvent` with the payload shape of
/// protocol/test-vectors/scenarios.json (`event` entries) plus `id`.
@objc(VoiceMint)
final class VoiceMintModule: RCTEventEmitter {
    private var sessions: [String: VoiceMintSession] = [:]
    private let lock = NSLock()
    private var hasListeners = false

    override static func requiresMainQueueSetup() -> Bool { false }
    override func supportedEvents() -> [String] { ["VoiceMintEvent"] }
    override func startObserving() { hasListeners = true }
    override func stopObserving() { hasListeners = false }

    @objc(create:token:wsUrl:speakerphone:resolver:rejecter:)
    func create(_ id: String, token: String, wsUrl: String, speakerphone: Bool,
                resolver resolve: RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock) {
        do {
            let session = try VoiceMintSession.fromLiveSession(token: token, wsURL: wsUrl)
            session.onState = { [weak self] in self?.emit(id, ["event": "state", "state": $0.rawValue]) }
            session.onTranscript = { [weak self] role, text, isFinal in
                self?.emit(id, ["event": "transcript", "role": role.rawValue, "text": text, "final": isFinal])
            }
            session.onAgentAudioLevel = { [weak self] in self?.emit(id, ["event": "level", "level": $0]) }
            session.onError = { [weak self] error in
                self?.emit(id, ["event": "error", "kind": error.kind.rawValue,
                                "message": error.message ?? NSNull(), "close_code": error.closeCode ?? NSNull()])
            }
            session.onEnd = { [weak self] in self?.emit(id, ["event": "end", "reason": $0.rawValue]) }
            lock.lock(); sessions[id] = session; lock.unlock()
            resolve(nil)
        } catch {
            reject("invalid_config", "\(error)", error)
        }
    }

    @objc(start:resolver:rejecter:)
    func start(_ id: String, resolver resolve: RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock) {
        guard let s = session(id) else { return reject("unknown_session", "No VoiceMint session \(id).", nil) }
        s.start(); resolve(nil)
    }

    @objc(stop:resolver:rejecter:)
    func stop(_ id: String, resolver resolve: RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock) {
        guard let s = session(id) else { return reject("unknown_session", "No VoiceMint session \(id).", nil) }
        s.stop(); resolve(nil)
    }

    @objc(mute:muted:resolver:rejecter:)
    func mute(_ id: String, muted: Bool, resolver resolve: RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock) {
        guard let s = session(id) else { return reject("unknown_session", "No VoiceMint session \(id).", nil) }
        s.mute(muted); resolve(nil)
    }

    @objc(sendText:text:resolver:rejecter:)
    func sendText(_ id: String, text: String, resolver resolve: RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock) {
        resolve(session(id)?.sendText(text) ?? false)
    }

    @objc(release:resolver:rejecter:)
    func release(_ id: String, resolver resolve: RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock) {
        lock.lock(); let s = sessions.removeValue(forKey: id); lock.unlock()
        s?.stop()
        resolve(nil)
    }

    @objc(requestMicrophone:rejecter:)
    func requestMicrophone(_ resolve: @escaping RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock) {
        AVAudioSession.sharedInstance().requestRecordPermission { resolve($0) }
    }

    override func invalidate() {
        lock.lock(); let all = Array(sessions.values); sessions.removeAll(); lock.unlock()
        all.forEach { $0.stop() }
        super.invalidate()
    }

    private func session(_ id: String) -> VoiceMintSession? {
        lock.lock(); defer { lock.unlock() }
        return sessions[id]
    }

    private func emit(_ id: String, _ body: [String: Any]) {
        guard hasListeners else { return }
        var payload = body
        payload["id"] = id
        sendEvent(withName: "VoiceMintEvent", body: payload)
    }
}
