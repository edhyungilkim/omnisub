import SafariServices
import Foundation
import NaturalLanguage
import os.log

#if canImport(Translation)
import Translation
#endif

actor NativeTranslatorCache {
    static let shared = NativeTranslatorCache()

    #if canImport(Translation)
    private var sessions: [String: Any] = [:]

    @available(macOS 26.0, *)
    func checkStatus(source: String, target: String) async -> String {
        let availability = LanguageAvailability()
        let status = await availability.status(
            from: Locale.Language(identifier: source),
            to: Locale.Language(identifier: target)
        )
        switch status {
        case .installed: return "installed"
        case .supported: return "downloadable"
        case .unsupported: return "unsupported"
        @unknown default: return "unknown"
        }
    }

    @available(macOS 26.0, *)
    func prewarm(source: String, target: String) async -> String {
        let status = await checkStatus(source: source, target: target)
        guard status == "installed" else { return status }
        let key = "\(source)|\(target)"
        let session: TranslationSession
        if let existing = sessions[key] as? TranslationSession {
            session = existing
        } else {
            let created = TranslationSession(
                installedSource: Locale.Language(identifier: source),
                target: Locale.Language(identifier: target)
            )
            sessions[key] = created
            session = created
        }
        // Tiny warm-up call loads the on-device neural engine before subtitle #1 appears.
        _ = try? await session.translate("Hello")
        return "installed"
    }

    @available(macOS 26.0, *)
    func translate(text: String, source: String, target: String) async throws -> (translated: String?, status: String, error: String?) {
        let status = await checkStatus(source: source, target: target)
        guard status == "installed" else {
            return (nil, status, "Language pack \(source)->\(target) is not installed. Download it in System Settings > General > Language & Region > Translation Languages.")
        }

        let key = "\(source)|\(target)"
        let session: TranslationSession
        if let existing = sessions[key] as? TranslationSession {
            session = existing
        } else {
            let created = TranslationSession(
                installedSource: Locale.Language(identifier: source),
                target: Locale.Language(identifier: target)
            )
            sessions[key] = created
            session = created
        }

        let response = try await session.translate(text)
        return (response.targetText, "installed", nil)
    }
    #endif
}

final class SafariWebExtensionHandler: NSObject, NSExtensionRequestHandling {
    private let logger = Logger(subsystem: "com.local.live-translate", category: "NativeHandler")

    func beginRequest(with context: NSExtensionContext) {
        let request = context.inputItems.first as? NSExtensionItem
        let message: [String: Any]?
        if #available(macOS 11.0, *) {
            message = request?.userInfo?[SFExtensionMessageKey] as? [String: Any]
        } else {
            message = request?.userInfo?["message"] as? [String: Any]
        }

        guard let message else {
            reply(context, payload: ["ok": false, "error": "Invalid message payload"])
            return
        }

        let type = (message["type"] as? String) ?? "translate"
        let sourceCode = (message["source"] as? String) ?? "en"
        let targetCode = (message["target"] as? String) ?? "ko"

        if type == "health" {
            Task { @Sendable in
                #if canImport(Translation)
                if #available(macOS 26.0, *) {
                    // Pre-warm the session on health check so cue #1 has near-zero cold-start delay.
                    let status = await NativeTranslatorCache.shared.prewarm(source: sourceCode, target: targetCode)
                    self.reply(context, payload: [
                        "ok": status == "installed",
                        "engine": "apple-native",
                        "state": status,
                        "source": sourceCode,
                        "target": targetCode
                    ])
                    return
                }
                #endif
                self.reply(context, payload: [
                    "ok": false,
                    "engine": "apple-native",
                    "state": "unsupported",
                    "error": "Requires macOS 26+ with Apple Translation."
                ])
            }
            return
        }

        guard let text = message["text"] as? String,
              !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else {
            reply(context, payload: ["ok": false, "error": "Missing text"])
            return
        }

        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        let verifiedEnglish = (message["verifiedEnglish"] as? Bool) ?? false
        if !verifiedEnglish && sourceCode == "en" {
            let recognizer = NLLanguageRecognizer()
            recognizer.processString(trimmed)
            if let lang = recognizer.dominantLanguage?.rawValue, lang != "en" {
                // Skip clearly non-English cues for speed and accuracy.
                if (recognizer.languageHypotheses(withMaximum: 1)[.init(lang)] ?? 0) > 0.75 {
                    reply(context, payload: [
                        "ok": false,
                        "skipped": true,
                        "detectedLanguage": lang,
                        "engine": "apple-native"
                    ])
                    return
                }
            }
        }

        Task { @Sendable in
            #if canImport(Translation)
            if #available(macOS 26.0, *) {
                do {
                    let result = try await NativeTranslatorCache.shared.translate(
                        text: trimmed,
                        source: sourceCode,
                        target: targetCode
                    )
                    if let translated = result.translated {
                        self.reply(context, payload: [
                            "ok": true,
                            "translatedText": translated,
                            "engine": "apple-native",
                            "state": result.status
                        ])
                    } else {
                        self.reply(context, payload: [
                            "ok": false,
                            "engine": "apple-native",
                            "state": result.status,
                            "error": result.error ?? "Translation unavailable"
                        ])
                    }
                    return
                } catch {
                    self.logger.error("Translation failed: \(error.localizedDescription, privacy: .public)")
                    self.reply(context, payload: [
                        "ok": false,
                        "engine": "apple-native",
                        "error": error.localizedDescription
                    ])
                    return
                }
            }
            #endif
            self.reply(context, payload: [
                "ok": false,
                "engine": "apple-native",
                "error": "Requires macOS 26+ with Apple Translation."
            ])
        }
    }

    private func reply(_ context: NSExtensionContext, payload: [String: Any]) {
        let response = NSExtensionItem()
        if #available(macOS 11.0, *) {
            response.userInfo = [SFExtensionMessageKey: payload]
        } else {
            response.userInfo = ["message": payload]
        }
        context.completeRequest(returningItems: [response], completionHandler: nil)
    }
}
