import Foundation
import NaturalLanguage
import Network

#if canImport(Translation)
import Translation
#endif

// Lightweight local HTTP bridge on 127.0.0.1:48231 for Local Live Translate.
// Uses Apple NaturalLanguage for fast on-device English detection and
// Apple Translation framework (headless TranslationSession on macOS 26+) for fast offline translation.

struct TranslateRequest: Decodable {
    let text: String
    let source: String?
    let target: String?
}

struct TranslateResponse: Encodable {
    let ok: Bool
    let translatedText: String?
    let detectedLanguage: String?
    let skipped: Bool?
    let engine: String
    let error: String?
}

struct HealthResponse: Encodable {
    let ok: Bool
    let engine: String
    let macOS: String
    let translationAvailable: Bool
    let supportedTargets: [String]
}

actor LocalTranslatorService {
    private let supportedTargets = ["ko", "ja", "zh-Hans", "es"]

    func detectLanguage(_ text: String) -> String? {
        let recognizer = NLLanguageRecognizer()
        recognizer.processString(text)
        return recognizer.dominantLanguage?.rawValue
    }

    func health() -> HealthResponse {
        let v = ProcessInfo.processInfo.operatingSystemVersion
        let versionStr = "\(v.majorVersion).\(v.minorVersion).\(v.patchVersion)"
        var translationAvailable = false
        #if canImport(Translation)
        if #available(macOS 26.0, *) {
            translationAvailable = true
        }
        #endif
        return HealthResponse(
            ok: translationAvailable,
            engine: translationAvailable ? "apple-translation" : "needs-macos26-sdk",
            macOS: versionStr,
            translationAvailable: translationAvailable,
            supportedTargets: supportedTargets
        )
    }

    func translate(_ req: TranslateRequest) async -> TranslateResponse {
        let trimmed = req.text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else {
            return TranslateResponse(ok: false, translatedText: nil, detectedLanguage: nil, skipped: true, engine: "apple-translation", error: "Empty text")
        }

        let detected = detectLanguage(trimmed)
        let sourceCode = (req.source == nil || req.source == "auto") ? (detected ?? "en") : req.source!
        if sourceCode != "en" {
            return TranslateResponse(ok: true, translatedText: nil, detectedLanguage: detected, skipped: true, engine: "apple-translation", error: nil)
        }

        let targetCode = req.target ?? "ko"

        #if canImport(Translation)
        if #available(macOS 26.0, *) {
            let sourceLang = Locale.Language(identifier: "en")
            let targetLang = Locale.Language(identifier: targetCode)
            let availability = LanguageAvailability()
            let status = await availability.status(from: sourceLang, to: targetLang)
            guard status == .installed else {
                return TranslateResponse(
                    ok: false,
                    translatedText: nil,
                    detectedLanguage: detected,
                    skipped: false,
                    engine: "apple-translation",
                    error: "Language pack en->\(targetCode) is \(status). Download it in System Settings > Translation Languages (or via the companion app)."
                )
            }

            do {
                let session = TranslationSession(installedSource: sourceLang, target: targetLang)
                let response = try await session.translate(trimmed)
                return TranslateResponse(
                    ok: true,
                    translatedText: response.targetText,
                    detectedLanguage: detected,
                    skipped: false,
                    engine: "apple-translation",
                    error: nil
                )
            } catch {
                return TranslateResponse(
                    ok: false,
                    translatedText: nil,
                    detectedLanguage: detected,
                    skipped: false,
                    engine: "apple-translation",
                    error: error.localizedDescription
                )
            }
        }
        #endif

        return TranslateResponse(
            ok: false,
            translatedText: nil,
            detectedLanguage: detected,
            skipped: false,
            engine: "needs-macos26-sdk",
            error: "Rebuild with Xcode (macOS 26+ SDK) to enable Apple Translation framework."
        )
    }
}

final class LocalHTTPServer {
    private let port: NWEndpoint.Port
    private let listener: NWListener
    private let service = LocalTranslatorService()

    init(port: UInt16 = 48231) throws {
        self.port = NWEndpoint.Port(rawValue: port)!
        let params = NWParameters.tcp
        params.requiredLocalEndpoint = NWEndpoint.hostPort(host: .ipv4(.loopback), port: self.port)
        self.listener = try NWListener(using: params)
    }

    func start() {
        listener.newConnectionHandler = { [weak self] conn in
            self?.handleConnection(conn)
        }
        listener.stateUpdateHandler = { state in
            if case .ready = state {
                print("Apple Local Translate Bridge listening on http://127.0.0.1:\(self.port)")
            } else if case .failed(let error) = state {
                fputs("Bridge failed: \(error)\n", stderr)
                exit(1)
            }
        }
        listener.start(queue: .global(qos: .userInteractive))
        dispatchMain()
    }

    private func handleConnection(_ conn: NWConnection) {
        conn.start(queue: .global(qos: .userInteractive))
        conn.receive(minimumIncompleteLength: 1, maximumLength: 65536) { [weak self] data, _, _, _ in
            guard let self, let data, let raw = String(data: data, encoding: .utf8) else {
                conn.cancel()
                return
            }
            Task {
                let responseData = await self.route(rawRequest: raw)
                conn.send(content: responseData, completion: .contentProcessed { _ in
                    conn.cancel()
                })
            }
        }
    }

    private func jsonHTTP(_ status: String, body: Data) -> Data {
        var header = "HTTP/1.1 \(status)\r\n"
        header += "Content-Type: application/json; charset=utf-8\r\n"
        header += "Access-Control-Allow-Origin: *\r\n"
        header += "Access-Control-Allow-Headers: Content-Type\r\n"
        header += "Access-Control-Allow-Methods: GET, POST, OPTIONS\r\n"
        header += "Content-Length: \(body.count)\r\n"
        header += "Connection: close\r\n\r\n"
        var out = Data(header.utf8)
        out.append(body)
        return out
    }

    private func route(rawRequest: String) async -> Data {
        let parts = rawRequest.components(separatedBy: "\r\n\r\n")
        let head = parts.first ?? ""
        let bodyStr = parts.count > 1 ? parts.dropFirst().joined(separator: "\r\n\r\n") : ""
        let requestLine = head.components(separatedBy: "\r\n").first ?? ""
        let tokens = requestLine.split(separator: " ")
        let method = tokens.count > 0 ? String(tokens[0]) : "GET"
        let path = tokens.count > 1 ? String(tokens[1]) : "/"

        let encoder = JSONEncoder()

        if method == "OPTIONS" {
            return jsonHTTP("204 No Content", body: Data())
        }

        if method == "GET" && path == "/health" {
            let body = (try? encoder.encode(await service.health())) ?? Data("{}".utf8)
            return jsonHTTP("200 OK", body: body)
        }

        if method == "POST" && path == "/translate" {
            guard let jsonData = bodyStr.data(using: .utf8),
                  let req = try? JSONDecoder().decode(TranslateRequest.self, from: jsonData) else {
                let err = Data("{\"ok\":false,\"error\":\"Invalid JSON\"}".utf8)
                return jsonHTTP("400 Bad Request", body: err)
            }
            let result = await service.translate(req)
            let body = (try? encoder.encode(result)) ?? Data("{}".utf8)
            return jsonHTTP("200 OK", body: body)
        }

        return jsonHTTP("404 Not Found", body: Data("{\"ok\":false,\"error\":\"Not found\"}".utf8))
    }
}

do {
    let server = try LocalHTTPServer(port: 48231)
    server.start()
} catch {
    fputs("Failed to start server: \(error)\n", stderr)
    exit(1)
}
