// Amazon Prime Video caption adapter.
// Resilient against Prime Video SDK updates: checks multiple atvwebplayersdk selectors,
// open shadow roots, and <video>.textTracks fallback (all DRM-proof).
(function (root) {
  const CAPTION_SELECTORS = [
    '.atvwebplayersdk-subtitle-text',
    '.atvwebplayersdk-captions-text',
    '.atvwebplayersdk-captions-overlay span',
    '.atvwebplayersdk-captions-overlay',
    '[class*="atvwebplayersdk-subtitle"]',
    '[class*="captions-text"]',
    '[class*="timedText"]',
    '.persistentPanel .captions',
  ];

  function matches(hostname) {
    return (
      /(^|\.)primevideo\.com$/.test(hostname) ||
      /(^|\.)amazon\.(com|co\.uk|co\.jp|de|fr|ca|com\.au)$/.test(hostname)
    );
  }

  function pickLargestVisible(selectors) {
    let best = null;
    let bestArea = 0;
    for (const sel of selectors) {
      let nodes;
      try {
        nodes = document.querySelectorAll(sel);
      } catch {
        continue;
      }
      for (const el of nodes) {
        if (!el || !el.isConnected) continue;
        const style = typeof window !== 'undefined' && window.getComputedStyle ? window.getComputedStyle(el) : null;
        if (style && (style.display === 'none' || style.visibility === 'hidden')) continue;
        const rect = el.getBoundingClientRect ? el.getBoundingClientRect() : { width: 0, height: 0 };
        const area = rect.width * rect.height;
        if (rect.width >= 100 && rect.height >= 100 && area > bestArea) {
          best = el;
          bestArea = area;
        }
      }
    }
    return best;
  }

  function findPlayerContainer() {
    // Prefer the outer player root (NOT .atvwebplayersdk-overlays-container, which Prime can fade/hide when controls auto-hide).
    const bestPlayer = pickLargestVisible([
      '#dv-web-player',
      '.webPlayerSDKContainer',
      '.atvwebplayersdk-player-container',
    ]);
    if (bestPlayer) return bestPlayer;
    const video = pickLargestVisible(['video']);
    return video ? video.parentElement : null;
  }

  function queryAllDeep(selector, scope = document) {
    const results = [];
    const seen = new Set();

    function collect(node) {
      if (!node || !node.querySelectorAll) return;
      try {
        for (const el of node.querySelectorAll(selector)) {
          if (!seen.has(el)) {
            seen.add(el);
            results.push(el);
          }
        }
      } catch {
        // Ignore invalid selector in restricted context.
      }
      // Check open shadow roots inside this scope.
      try {
        for (const el of node.querySelectorAll('*')) {
          if (el.shadowRoot) collect(el.shadowRoot);
        }
      } catch {
        // Ignore.
      }
    }

    collect(scope);
    return results;
  }

  let hideNativeActive = false;
  let lastMatchedNodes = [];

  function applyInlineHide(nodes, hide) {
    for (const el of nodes) {
      if (!el || !el.style) continue;
      if (el.closest && el.closest('.llt-overlay')) continue;
      if (hide) {
        if (!el.dataset.lltHiddenApplied) {
          el.dataset.lltHiddenApplied = '1';
          el.style.setProperty('opacity', '0', 'important');
          el.style.setProperty('color', 'transparent', 'important');
          el.style.setProperty('background', 'transparent', 'important');
          el.style.setProperty('text-shadow', 'none', 'important');
        }
      } else if (el.dataset.lltHiddenApplied) {
        delete el.dataset.lltHiddenApplied;
        el.style.removeProperty('opacity');
        el.style.removeProperty('color');
        el.style.removeProperty('background');
        el.style.removeProperty('text-shadow');
      }
    }
  }

  function readNodesText(nodes) {
    const arr = Array.from(nodes);
    const lines = [];
    const matched = [];
    for (const el of arr) {
      // Skip our own overlay, buttons, or subtitles menu controls.
      if (
        el.closest &&
        (el.closest('.llt-overlay') ||
          el.closest('.atvwebplayersdk-subtitles-panel') ||
          el.closest('button') ||
          el.closest('[role="button"]') ||
          el.closest('[role="menu"]'))
      ) {
        continue;
      }
      // Skip wrapper elements when a more specific matched child node is also present.
      if (arr.some((other) => other !== el && el.contains && el.contains(other))) {
        continue;
      }
      const style = typeof window !== 'undefined' && window.getComputedStyle ? window.getComputedStyle(el) : null;
      if (style && (style.display === 'none' || style.visibility === 'hidden')) {
        continue;
      }
      const text = (el.innerText || el.textContent || '')
        .replace(/\r?\n+/g, '\n')
        .replace(/[ \t]+/g, ' ')
        .trim();
      if (/^subtitles?\s*(cc|off|on)?$/i.test(text)) {
        continue;
      }
      matched.push(el);
      if (text && !lines.includes(text)) {
        lines.push(text);
      }
    }
    if (matched.length) {
      lastMatchedNodes = matched.filter((el) => el && el.isConnected);
      if (hideNativeActive) {
        applyInlineHide(lastMatchedNodes, true);
      }
    } else if (lastMatchedNodes.length) {
      lastMatchedNodes = lastMatchedNodes.filter((el) => el && el.isConnected);
    }
    return lines.join('\n').trim();
  }

  function readFromTextTracks() {
    const videos = document.querySelectorAll('video');
    for (const video of videos) {
      if (!video.textTracks || !video.textTracks.length) continue;
      for (const track of Array.from(video.textTracks)) {
        if (track.mode === 'disabled') continue;
        if (!track.activeCues || !track.activeCues.length) continue;
        const text = Array.from(track.activeCues)
          .map((cue) => String(cue.text || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim())
          .filter(Boolean)
          .join('\n')
          .trim();
        if (text) return text;
      }
    }
    return '';
  }

  function readCaption() {
    const player =
      pickLargestVisible(['#dv-web-player', '.webPlayerSDKContainer', '.atvwebplayersdk-player-container']) ||
      document;

    // Fast path: standard light-DOM selectors on the active visible player.
    for (const sel of CAPTION_SELECTORS) {
      let nodes;
      try {
        nodes = player.querySelectorAll(sel);
      } catch {
        continue;
      }
      if (nodes && nodes.length) {
        const text = readNodesText(nodes);
        if (text) return text;
      }
    }

    // Fallback 1: check open shadow roots inside the active player container.
    for (const sel of CAPTION_SELECTORS.slice(0, 4)) {
      const nodes = queryAllDeep(sel, player);
      if (nodes.length) {
        const text = readNodesText(nodes);
        if (text) return text;
      }
    }

    // Fallback 2: document-wide light-DOM query across ALL selectors (covers new SPA movie shells).
    if (player !== document) {
      for (const sel of CAPTION_SELECTORS) {
        let nodes;
        try {
          nodes = document.querySelectorAll(sel);
        } catch {
          continue;
        }
        if (nodes && nodes.length) {
          const text = readNodesText(nodes);
          if (text) return text;
        }
      }
    }

    return readFromTextTracks();
  }

  function setNativeHidden(hidden) {
    hideNativeActive = Boolean(hidden);
    document.documentElement.classList.toggle('llt-hide-native-prime', hideNativeActive);
    // Also hide matched nodes directly (handles shadow DOM & randomized Prime CSS classes).
    if (lastMatchedNodes.length) {
      applyInlineHide(lastMatchedNodes, hideNativeActive);
    }
    // Clear any previously inline-hidden elements when toggled back off.
    if (!hideNativeActive) {
      const flagged = queryAllDeep('[data-llt-hidden-applied="1"]', document);
      applyInlineHide(flagged, false);
    }
  }

  function createAdapter() {
    let observer = null;
    let currentTarget = null;
    let timer = null;
    let pollTimer = null;

    function attach(onText) {
      const emit = () => {
        if (document.hidden) return;
        onText(readCaption());
      };

      const ensureObserver = () => {
        if (document.hidden) return;
        // Observe the outer player root (or body) so replaced overlays/caption nodes never detach us.
        const target =
          pickLargestVisible([
            '#dv-web-player',
            '.webPlayerSDKContainer',
            '.atvwebplayersdk-player-container',
          ]) || document.body;

        if (!currentTarget || !currentTarget.isConnected || target !== currentTarget) {
          if (observer) observer.disconnect();
          currentTarget = target;
          observer = new MutationObserver(emit);
          observer.observe(target, {
            childList: true,
            subtree: true,
            characterData: true,
          });
        }
        emit();
      };

      const onVisibilityChange = () => {
        if (!document.hidden) ensureObserver();
      };
      document.addEventListener('visibilitychange', onVisibilityChange);

      ensureObserver();
      timer = setInterval(ensureObserver, 1500);
      // Reduced fallback poll (500ms, skipped while tab hidden) handles shadow-root/attribute-only swaps
      // while MutationObserver still delivers real DOM updates in <1ms.
      pollTimer = setInterval(emit, 500);

      // Save listener ref so detach cleans it up cleanly.
      attach._onVisibilityChange = onVisibilityChange;
    }

    function detach() {
      if (attach._onVisibilityChange) {
        document.removeEventListener('visibilitychange', attach._onVisibilityChange);
        attach._onVisibilityChange = null;
      }
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
      if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
      currentTarget = null;
      setNativeHidden(false);
      lastMatchedNodes = [];
    }

    return {
      id: 'prime',
      label: 'Prime Video CC',
      findPlayerContainer,
      readCaption,
      setNativeHidden,
      attach,
      detach,
    };
  }

  root.LLT = root.LLT || {};
  root.LLT.adapters = root.LLT.adapters || {};
  root.LLT.adapters.prime = { matches, createAdapter, readCaption, CAPTION_SELECTORS };
})(typeof globalThis !== 'undefined' ? globalThis : this);
