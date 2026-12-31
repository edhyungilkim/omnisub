//
//  ViewController.swift
//  Local Live Translate
//

import Cocoa
import SafariServices
import WebKit

let extensionBundleIdentifier = "com.local.live-translate.Extension"
private let releasesAPIURL = URL(string: "https://api.github.com/repos/edhyungilkim/omnisub/releases/latest")!
private let releasesPageURLString = "https://github.com/edhyungilkim/omnisub/releases/latest"
private let updateCacheDefaultsKey = "omnisubUpdateCache"
private let skippedVersionDefaultsKey = "omnisubSkippedVersion"
private let updateCacheTTL: TimeInterval = 24 * 60 * 60

class ViewController: NSViewController, WKNavigationDelegate, WKScriptMessageHandler {

    @IBOutlet var webView: WKWebView!

    private var currentVersion: String {
        (Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String)?
            .trimmingCharacters(in: .whitespacesAndNewlines) ?? "1.0.0"
    }

    override func viewDidLoad() {
        super.viewDidLoad()

        self.webView.navigationDelegate = self
        self.webView.configuration.userContentController.add(self, name: "controller")
        self.webView.loadFileURL(Bundle.main.url(forResource: "Main", withExtension: "html")!, allowingReadAccessTo: Bundle.main.resourceURL!)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        sendVersionToWebView()

        SFSafariExtensionManager.getStateOfSafariExtension(withIdentifier: extensionBundleIdentifier) { (state, error) in
            guard let state = state, error == nil else {
                return
            }

            DispatchQueue.main.async {
                if #available(macOS 13, *) {
                    webView.evaluateJavaScript("show(\(state.isEnabled), true)")
                } else {
                    webView.evaluateJavaScript("show(\(state.isEnabled), false)")
                }
            }
        }

        checkForUpdates(force: false)
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        if let str = message.body as? String, str == "open-preferences" {
            openSafariPreferences()
            return
        }

        guard let payload = message.body as? [String: Any],
              let action = payload["action"] as? String else {
            return
        }

        switch action {
        case "open-preferences":
            openSafariPreferences()
        case "check-updates":
            checkForUpdates(force: true)
        case "skip-update":
            if let version = payload["version"] as? String {
                let cleaned = version.trimmingCharacters(in: .whitespacesAndNewlines)
                    .replacingOccurrences(of: "^v", with: "", options: [.regularExpression, .caseInsensitive])
                UserDefaults.standard.set(cleaned, forKey: skippedVersionDefaultsKey)
            }
        case "open-url":
            if let raw = payload["url"] as? String,
               let url = URL(string: raw),
               isSafeGithubURL(url) {
                NSWorkspace.shared.open(url)
            }
        default:
            break
        }
    }

    private func openSafariPreferences() {
        SFSafariApplication.showPreferencesForExtension(withIdentifier: extensionBundleIdentifier) { _ in
            DispatchQueue.main.async {
                NSApplication.shared.terminate(nil)
            }
        }
    }

    private func isSafeGithubURL(_ url: URL) -> Bool {
        guard url.scheme?.lowercased() == "https",
              url.host?.lowercased() == "github.com",
              url.path.hasPrefix("/edhyungilkim/omnisub") else {
            return false
        }
        return true
    }

    private func parseVersionParts(_ version: String) -> [Int] {
        let stripped = version
            .trimmingCharacters(in: .whitespacesAndNewlines)
            .replacingOccurrences(of: "^v", with: "", options: [.regularExpression, .caseInsensitive])
            .split(separator: "-")
            .first.map(String.init) ?? ""
        if stripped.isEmpty { return [] }
        return stripped.split(separator: ".").map { Int($0) ?? 0 }
    }

    private func compareVersions(_ a: String, _ b: String) -> Int {
        let pa = parseVersionParts(a)
        let pb = parseVersionParts(b)
        let count = max(pa.count, pb.count)
        for i in 0..<count {
            let av = i < pa.count ? pa[i] : 0
            let bv = i < pb.count ? pb[i] : 0
            if av > bv { return 1 }
            if av < bv { return -1 }
        }
        return 0
    }

    private func evaluateJSON(funcName: String, object: [String: Any]) {
        guard let data = try? JSONSerialization.data(withJSONObject: object),
              let json = String(data: data, encoding: .utf8) else {
            return
        }
        DispatchQueue.main.async { [weak self] in
            self?.webView.evaluateJavaScript("\(funcName)(\(json))")
        }
    }

    private func sendVersionToWebView() {
        evaluateJSON(funcName: "setAppVersion", object: ["version": currentVersion])
    }

    private func buildUpdatePayload(from release: [String: Any], force: Bool, error: String? = nil) -> [String: Any] {
        let latestVersion = (release["latestVersion"] as? String) ?? ""
        let skippedVersion = UserDefaults.standard.string(forKey: skippedVersionDefaultsKey) ?? ""
        let hasUpdate = !latestVersion.isEmpty && compareVersions(latestVersion, currentVersion) > 0
        let skipped = hasUpdate && skippedVersion == latestVersion
        var out: [String: Any] = [
            "ok": !latestVersion.isEmpty,
            "hasUpdate": hasUpdate,
            "skipped": skipped,
            "force": force,
            "currentVersion": currentVersion,
            "latestVersion": latestVersion,
            "title": (release["title"] as? String) ?? "OmniSub v\(latestVersion)",
            "notes": (release["notes"] as? String) ?? "",
            "downloadUrl": (release["dmgUrl"] as? String) ?? (release["releaseUrl"] as? String) ?? releasesPageURLString,
            "releaseUrl": (release["releaseUrl"] as? String) ?? releasesPageURLString,
        ]
        if let error = error { out["error"] = error }
        return out
    }

    private func checkForUpdates(force: Bool) {
        let defaults = UserDefaults.standard
        if !force,
           let cached = defaults.dictionary(forKey: updateCacheDefaultsKey),
           let checkedAt = cached["checkedAt"] as? TimeInterval,
           Date().timeIntervalSince1970 - checkedAt < updateCacheTTL,
           let release = cached["release"] as? [String: Any] {
            let payload = buildUpdatePayload(from: release, force: false)
            if (payload["hasUpdate"] as? Bool) == true {
                evaluateJSON(funcName: "showUpdate", object: payload)
            }
            return
        }

        var request = URLRequest(url: releasesAPIURL)
        request.setValue("application/vnd.github+json", forHTTPHeaderField: "Accept")
        request.cachePolicy = .reloadIgnoringLocalCacheData
        request.timeoutInterval = 10

        URLSession.shared.dataTask(with: request) { [weak self] data, response, error in
            guard let self = self else { return }
            guard error == nil,
                  let http = response as? HTTPURLResponse,
                  (200...299).contains(http.statusCode),
                  let data = data,
                  let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
                  let rawTag = json["tag_name"] as? String else {
                if force {
                    self.evaluateJSON(funcName: "showUpdate", object: [
                        "ok": false,
                        "hasUpdate": false,
                        "force": true,
                        "currentVersion": self.currentVersion,
                        "error": "Could not reach GitHub Releases.",
                    ])
                }
                return
            }

            let latestVersion = rawTag.trimmingCharacters(in: .whitespacesAndNewlines)
                .replacingOccurrences(of: "^v", with: "", options: [.regularExpression, .caseInsensitive])
            let rawReleaseUrl = (json["html_url"] as? String) ?? releasesPageURLString
            let releaseUrl = (URL(string: rawReleaseUrl).map { self.isSafeGithubURL($0) } == true)
                ? rawReleaseUrl
                : releasesPageURLString

            var dmgUrl = releaseUrl
            if let assets = json["assets"] as? [[String: Any]] {
                for asset in assets {
                    if let name = asset["name"] as? String,
                       name.lowercased().hasSuffix(".dmg"),
                       let dl = asset["browser_download_url"] as? String,
                       let url = URL(string: dl),
                       self.isSafeGithubURL(url) {
                        dmgUrl = dl
                        break
                    }
                }
            }

            let release: [String: Any] = [
                "latestVersion": latestVersion,
                "title": (json["name"] as? String) ?? "OmniSub v\(latestVersion)",
                "notes": (json["body"] as? String) ?? "",
                "releaseUrl": releaseUrl,
                "dmgUrl": dmgUrl,
            ]

            defaults.set([
                "checkedAt": Date().timeIntervalSince1970,
                "release": release,
            ], forKey: updateCacheDefaultsKey)

            let payload = self.buildUpdatePayload(from: release, force: force)
            if force || (payload["hasUpdate"] as? Bool) == true {
                self.evaluateJSON(funcName: "showUpdate", object: payload)
            }
        }.resume()
    }
}
