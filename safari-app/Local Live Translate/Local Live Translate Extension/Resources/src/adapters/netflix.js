// Netflix caption adapter (reads rendered .player-timedtext DOM nodes — DRM-proof).
(function (root) {
  function matches(hostname) {
    return /(^|\.)netflix\.com$/.test(hostname);
  }

  function findPlayerContainer() {
    return (
      document.querySelector('.watch-video--player-view') ||
      document.querySelector('.watch-video') ||
      document.querySelector('[data-uia="video-canvas"]')?.parentElement ||
      document.querySelector('video')?.parentElement ||
      null
    );
  }

  function sortByPosition(nodes) {
    return nodes.slice().sort((a, b) => {
      const ar = a.getBoundingClientRect ? a.getBoundingClientRect() : { top: 0, left: 0 };
      const br = b.getBoundingClientRect ? b.getBoundingClientRect() : { top: 0, left: 0 };
      if (Math.abs(ar.top - br.top) > 4) return ar.top - br.top;
      return ar.left - br.left;
    });
  }

  function isVisible(el) {
    const style = typeof window !== 'undefined' && window.getComputedStyle ? window.getComputedStyle(el) : null;
    return !(style && (style.display === 'none' || style.visibility === 'hidden'));
  }

  function hasUncoveredText(parentText, childTexts) {
    let remaining = String(parentText || '').replace(/\s+/g, '');
    if (!remaining) return false;
    for (const ct of childTexts) {
      const compact = String(ct || '').replace(/\s+/g, '');
      if (!compact) continue;
      const idx = remaining.indexOf(compact);
      if (idx !== -1) {
        remaining = remaining.slice(0, idx) + remaining.slice(idx + compact.length);
      }
    }
    return remaining.length > 0;
  }

  function readTextContainer(tc) {
    const containerLine = (tc.innerText || tc.textContent || '')
      .replace(/\r?\n+/g, '\n')
      .replace(/[ \t]+/g, ' ')
      .trim();
    const spans = tc.querySelectorAll('span');
    let line = '';
    if (spans.length) {
      const parts = [];
      for (const span of spans) {
        // Only read leaf spans to avoid duplicating nested span text.
        if (span.children.length === 0) {
          const t = (span.textContent || '').trim();
          if (t) parts.push(t);
        }
      }
      line = parts.join(' ').replace(/\s+/g, ' ').trim();
      // If the container holds text outside leaf <span> nodes (e.g., a <span> containing <br>
      // so children.length > 0, or plain text after <br>), keep the full container text.
      if (containerLine && hasUncoveredText(containerLine, parts)) {
        line = containerLine;
      }
    }
    return line || containerLine;
  }

  function readCaption() {
    const containers = Array.from(document.querySelectorAll('.player-timedtext')).filter(isVisible);
    if (!containers.length) return '';

    const entries = [];
    const seen = new Set();
    for (const container of containers) {
      const tcs = Array.from(container.querySelectorAll('.player-timedtext-text-container')).filter(
        (tc) => isVisible(tc)
      );
      if (tcs.length) {
        const containerLine = (container.innerText || container.textContent || '')
          .replace(/\r?\n+/g, '\n')
          .replace(/[ \t]+/g, ' ')
          .trim();
        const tcTexts = tcs.map((tc) => readTextContainer(tc));
        if (containerLine && hasUncoveredText(containerLine, tcTexts)) {
          if (!seen.has(container)) {
            seen.add(container);
            entries.push({ el: container, text: containerLine });
          }
        } else {
          for (let i = 0; i < tcs.length; i += 1) {
            const tc = tcs[i];
            const text = tcTexts[i];
            if (text && !seen.has(tc)) {
              seen.add(tc);
              entries.push({ el: tc, text });
            }
          }
        }
      } else if (!seen.has(container)) {
        const text = (container.innerText || container.textContent || '')
          .replace(/\r?\n+/g, '\n')
          .replace(/[ \t]+/g, ' ')
          .trim();
        if (text) {
          seen.add(container);
          entries.push({ el: container, text });
        }
      }
    }

    if (!entries.length) return '';

    const orderedEls = sortByPosition(entries.map((e) => e.el));
    const lines = [];
    for (const el of orderedEls) {
      const entry = entries.find((e) => e.el === el);
      if (entry && entry.text && !lines.includes(entry.text)) {
        lines.push(entry.text);
      }
    }
    return lines.join('\n').trim();
  }

  function setNativeHidden(hidden) {
    document.documentElement.classList.toggle('llt-hide-native-netflix', Boolean(hidden));
  }

  function createAdapter() {
    let observer = null;
    let currentTarget = null;
    let timer = null;

    function attach(onText) {
      const emit = () => onText(readCaption());

      const ensureObserver = () => {
        if (document.hidden) return;
        const containers = document.querySelectorAll('.player-timedtext');
        const target =
          (containers.length === 1 ? containers[0] : null) ||
          findPlayerContainer() ||
          document.body;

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

      ensureObserver();
      timer = setInterval(ensureObserver, 1500);
    }

    function detach() {
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
      currentTarget = null;
      setNativeHidden(false);
    }

    return {
      id: 'netflix',
      label: 'Netflix TimedText',
      findPlayerContainer,
      readCaption,
      setNativeHidden,
      attach,
      detach,
    };
  }

  root.LLT = root.LLT || {};
  root.LLT.adapters = root.LLT.adapters || {};
  root.LLT.adapters.netflix = { matches, createAdapter, readCaption };
})(typeof globalThis !== 'undefined' ? globalThis : this);
