let currentUpdate = null;

function show(enabled, useSettingsInsteadOfPreferences) {
    if (useSettingsInsteadOfPreferences) {
        document.getElementsByClassName('state-on')[0].innerText = "OmniSub is enabled in Safari. Open YouTube, Netflix, or Prime Video with English CC.";
        document.getElementsByClassName('state-off')[0].innerText = "OmniSub is currently turned off in Safari Extensions Settings.";
        document.getElementsByClassName('state-unknown')[0].innerText = "Ready to turn on OmniSub in Safari Extensions Settings.";
        document.getElementsByClassName('open-preferences')[0].innerText = "Open Safari Extensions Settings";
    }

    if (typeof enabled === "boolean") {
        document.body.classList.toggle("state-on", enabled);
        document.body.classList.toggle("state-off", !enabled);
    } else {
        document.body.classList.remove("state-on");
        document.body.classList.remove("state-off");
    }
}

function setAppVersion(info) {
    const label = document.getElementById("appVersionLabel");
    if (label && info && info.version) {
        label.textContent = `v${info.version}`;
    }
}

function parseNotes(markdown) {
    const out = [];
    const lines = String(markdown || "").replace(/\r\n?/g, "\n").split("\n");
    for (const raw of lines) {
        const trimmed = raw.trim();
        if (!trimmed) continue;
        if (/^#{1,4}\s+/.test(trimmed)) {
            out.push({ kind: "heading", text: trimmed.replace(/^#{1,4}\s+/, "").replace(/\*\*/g, "").replace(/`/g, "").trim() });
        } else if (/^[-*•]\s+/.test(trimmed)) {
            out.push({ kind: "bullet", text: trimmed.replace(/^[-*•]\s+/, "").replace(/\*\*/g, "").replace(/`/g, "").trim() });
        } else {
            out.push({ kind: "text", text: trimmed.replace(/\*\*/g, "").replace(/`/g, "").trim() });
        }
    }
    return out;
}

function closeUpdateModal() {
    const modal = document.getElementById("updateModal");
    if (modal) modal.hidden = true;
}

function showUpdate(info) {
    const checkBtn = document.getElementById("checkUpdatesBtn");
    if (checkBtn) {
        checkBtn.disabled = false;
        if (info && info.hasUpdate) {
            checkBtn.textContent = `Update v${info.latestVersion}`;
        } else if (info && info.force) {
            checkBtn.textContent = info.ok ? "Up to date" : "Check failed";
            setTimeout(() => {
                checkBtn.textContent = "Check for Updates";
            }, 2200);
        }
    }

    if (!info || !info.hasUpdate) return;
    if (info.skipped && !info.force) return;

    currentUpdate = info;
    const title = document.getElementById("updateTitle");
    const sub = document.getElementById("updateSub");
    const notes = document.getElementById("updateNotes");
    const modal = document.getElementById("updateModal");
    if (!title || !sub || !notes || !modal) return;

    title.textContent = `OmniSub v${info.latestVersion} is available`;
    sub.textContent = `You have v${info.currentVersion} → v${info.latestVersion}`;
    notes.textContent = "";

    const parsed = parseNotes(info.notes);
    if (!parsed.length) {
        const empty = document.createElement("div");
        empty.textContent = "Bug fixes and performance improvements.";
        notes.appendChild(empty);
    } else {
        for (const item of parsed) {
            if (!item.text) continue;
            const el = document.createElement("div");
            if (item.kind === "heading") el.className = "note-heading";
            else if (item.kind === "bullet") el.className = "note-bullet";
            el.textContent = item.text;
            notes.appendChild(el);
        }
    }
    modal.hidden = false;
}

function post(body) {
    webkit.messageHandlers.controller.postMessage(body);
}

document.querySelector("button.open-preferences").addEventListener("click", () => {
    post({ action: "open-preferences" });
});

document.getElementById("checkUpdatesBtn").addEventListener("click", (e) => {
    e.currentTarget.disabled = true;
    e.currentTarget.textContent = "Checking…";
    post({ action: "check-updates" });
});

document.getElementById("updateCloseBtn").addEventListener("click", closeUpdateModal);
document.getElementById("updateLaterBtn").addEventListener("click", closeUpdateModal);

document.getElementById("updateDownloadBtn").addEventListener("click", () => {
    if (currentUpdate && (currentUpdate.downloadUrl || currentUpdate.releaseUrl)) {
        post({ action: "open-url", url: currentUpdate.downloadUrl || currentUpdate.releaseUrl });
    }
});

document.getElementById("updateSkipBtn").addEventListener("click", () => {
    if (currentUpdate && currentUpdate.latestVersion) {
        post({ action: "skip-update", version: currentUpdate.latestVersion });
    }
    closeUpdateModal();
});
