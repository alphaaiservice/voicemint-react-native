package com.alphaaiservice.voicemint.reactnative

import com.alphaaiservice.voicemint.VoiceMintListener
import com.alphaaiservice.voicemint.VoiceMintSession
import com.alphaaiservice.voicemint.core.EndReason
import com.alphaaiservice.voicemint.core.SessionState
import com.alphaaiservice.voicemint.core.Speaker
import com.alphaaiservice.voicemint.core.VoiceMintError
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.WritableMap
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.util.concurrent.ConcurrentHashMap

/**
 * The bridge to voicemint-android. Each JS `VoiceMintSession` owns one native
 * session by id; events go to JS as `VoiceMintEvent` with the payload shape of
 * protocol/test-vectors/scenarios.json (`event` entries) plus `id`.
 */
class VoiceMintModule(private val reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {
    private val sessions = ConcurrentHashMap<String, VoiceMintSession>()

    override fun getName() = NAME

    @ReactMethod
    fun create(id: String, token: String, wsUrl: String, speakerphone: Boolean, promise: Promise) {
        try {
            val session = VoiceMintSession.fromLiveSession(reactContext, token, wsUrl, speakerphone)
            session.listener = object : VoiceMintListener {
                override fun onState(state: SessionState) = emit(id) { putString("event", "state"); putString("state", state.wire) }
                override fun onTranscript(role: Speaker, text: String, isFinal: Boolean) = emit(id) {
                    putString("event", "transcript"); putString("role", role.wire); putString("text", text); putBoolean("final", isFinal)
                }
                override fun onAgentAudioLevel(level: Float) = emit(id) { putString("event", "level"); putDouble("level", level.toDouble()) }
                override fun onError(error: VoiceMintError) = emit(id) {
                    putString("event", "error"); putString("kind", error.kind.wire)
                    if (error.message != null) putString("message", error.message) else putNull("message")
                    if (error.closeCode != null) putInt("close_code", error.closeCode!!) else putNull("close_code")
                }
                override fun onEnd(reason: EndReason) = emit(id) { putString("event", "end"); putString("reason", reason.wire) }
            }
            sessions[id] = session
            promise.resolve(null)
        } catch (e: IllegalArgumentException) {
            promise.reject("invalid_config", e.message, e)
        }
    }

    @ReactMethod
    fun start(id: String, promise: Promise) = onSession(id, promise) { it.start() }

    @ReactMethod
    fun stop(id: String, promise: Promise) = onSession(id, promise) { it.stop() }

    @ReactMethod
    fun mute(id: String, muted: Boolean, promise: Promise) = onSession(id, promise) { it.mute(muted) }

    @ReactMethod
    fun sendText(id: String, text: String, promise: Promise) {
        promise.resolve(sessions[id]?.sendText(text) ?: false)
    }

    @ReactMethod
    fun release(id: String, promise: Promise) {
        sessions.remove(id)?.stop()
        promise.resolve(null)
    }

    // NativeEventEmitter bookkeeping (required by RN >= 0.65).
    @ReactMethod
    fun addListener(eventName: String) = Unit

    @ReactMethod
    fun removeListeners(count: Int) = Unit

    override fun invalidate() {
        sessions.values.forEach { it.stop() }
        sessions.clear()
        super.invalidate()
    }

    private inline fun onSession(id: String, promise: Promise, action: (VoiceMintSession) -> Unit) {
        val s = sessions[id] ?: return promise.reject("unknown_session", "No VoiceMint session $id (call create first).")
        action(s)
        promise.resolve(null)
    }

    private fun emit(id: String, fill: WritableMap.() -> Unit) {
        val map = Arguments.createMap()
        map.putString("id", id)
        map.fill()
        if (reactContext.hasActiveReactInstance()) {
            reactContext.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java).emit(EVENT, map)
        }
    }

    companion object {
        const val NAME = "VoiceMint"
        const val EVENT = "VoiceMintEvent"
    }
}
