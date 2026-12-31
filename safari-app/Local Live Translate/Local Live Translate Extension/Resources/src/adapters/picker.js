// Custom CSS-selector subtitle adapter + interactive element picker for unlisted sites.
(function (root) {
  function escapeIdent(ident) {
    if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
      return CSS.escape(ident);
    }
    return String(ident).replace(/[^a-zA-Z0-9_-]/g, '\\$&');
  }

  function isStableClass(c) {
    if (!c || c.startsWith('llt-') || c.length >= 48) return false;
    // Skip Prime Video / CSS-in-JS randomized hash classes like f1sf305u, f1mbwx6h.
    if (/^f[a-z0-9]{6,8}$/i.test(c) && /\d/.test(c)) return false;
    return true;
  }

  function buildSelector(el) {
    if (!el || el.nodeType !== 1) return null;
    if (el.id) return `#${escapeIdent(el.id)}`;

    // Prefer stable Prime/Netflix/YouTube semantic classes if present on element or close ancestor.
    let probe = el;
    for (let i = 0; i < 4 && probe && probe !== document.body; i += 1) {
      if (probe.classList) {
        const semantic = Array.from(probe.classList).find((c) =>
          /^(atvwebplayersdk-(subtitle|captions)-text|ytp-caption-segment|player-timedtext-text-container)/.test(c)
        );
        if (semantic) return `.${escapeIdent(semantic)}`;
      }
      probe = probe.parentElement;
    }

    const parts = [];
    let current = el;
    let depth = 0;

    while (current && current.nodeType === 1 && current !== document.body && depth < 4) {
      let part = current.tagName.toLowerCase();
      if (current.classList && current.classList.length) {
        const classes = Array.from(current.classList)
          .filter(isStableClass)
          .slice(0, 2);
        if (classes.length) {
          part += classes.map((c) => `.${escapeIdent(c)}`).join('');
        }
      }
      parts.unshift(part);
      const candidate = parts.join(' > ');
      try {
        if (document.querySelectorAll(candidate).length === 1) {
          return candidate;
        }
      } catch {
        // Ignore invalid intermediate selector.
      }
      current = current.parentElement;
      depth += 1;
    }

    return parts.join(' > ') || null;
  }

  function createCustomAdapter(selector, fallbackAdapter = null) {
    let observer = null;
    let timer = null;
    let currentHidden = false;

    function readCaption() {
      if (selector) {
        try {
          const nodes = Array.from(document.querySelectorAll(selector)).filter((el) => {
            if (!el || (el.closest && el.closest('.llt-overlay'))) return false;
            const style = typeof window !== 'undefined' && window.getComputedStyle ? window.getComputedStyle(el) : null;
            return !(style && (style.display === 'none' || style.visibility === 'hidden'));
          });
          const candidates = nodes
            .map((el) => ({
              el,
              text: (el.innerText || el.textContent || '')
                .replace(/\r?\n+/g, '\n')
                .replace(/[ \t]+/g, ' ')
                .trim(),
            }))
            .filter((c) => c.text);
          const keep = new Set(candidates);
          for (const parent of candidates) {
            const descendants = candidates.filter(
              (other) => other !== parent && parent.el.contains && parent.el.contains(other.el)
            );
            if (!descendants.length) continue;
            let rem = parent.text.replace(/\s+/g, '');
            for (const d of descendants) {
              const compact = d.text.replace(/\s+/g, '');
              const idx = rem.indexOf(compact);
              if (idx !== -1) rem = rem.slice(0, idx) + rem.slice(idx + compact.length);
            }
            if (rem.length > 0) {
              for (const d of descendants) keep.delete(d);
            } else {
              keep.delete(parent);
            }
          }
          const leafCandidates = candidates.filter((c) => keep.has(c));
          leafCandidates.sort((a, b) => {
            const ar = a.el.getBoundingClientRect ? a.el.getBoundingClientRect() : { top: 0, left: 0 };
            const br = b.el.getBoundingClientRect ? b.el.getBoundingClientRect() : { top: 0, left: 0 };
            if (Math.abs(ar.top - br.top) > 4) return ar.top - br.top;
            return ar.left - br.left;
          });
          const lines = [];
          for (const { text } of leafCandidates) {
            if (!lines.includes(text)) lines.push(text);
          }
          if (lines.length) return lines.join('\n').trim();
        } catch {
          // fall through to fallbackAdapter
        }
      }
      return fallbackAdapter && fallbackAdapter.readCaption ? fallbackAdapter.readCaption() : '';
    }

    function setNativeHidden(hidden) {
      currentHidden = Boolean(hidden);
      try {
        const nodes = document.querySelectorAll(selector);
        for (const node of nodes) {
          node.style.opacity = currentHidden ? '0' : '';
        }
      } catch {
        // ignore invalid selector
      }
      if (fallbackAdapter && fallbackAdapter.setNativeHidden) {
        fallbackAdapter.setNativeHidden(currentHidden);
      }
    }

    function findPlayerContainer() {
      if (fallbackAdapter && fallbackAdapter.findPlayerContainer) {
        const p = fallbackAdapter.findPlayerContainer();
        if (p) return p;
      }
      const video = document.querySelector('video');
      return video ? video.parentElement : null;
    }

    function attach(onText) {
      const emit = () => {
        if (currentHidden) setNativeHidden(true);
        onText(readCaption());
      };

      observer = new MutationObserver(emit);
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true,
      });
      emit();
      timer = setInterval(emit, 600);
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
      setNativeHidden(false);
    }

    return {
      id: fallbackAdapter ? `${fallbackAdapter.id}+custom` : 'custom',
      label: fallbackAdapter ? `${fallbackAdapter.label} + Custom` : 'Custom Selector',
      selector,
      findPlayerContainer,
      readCaption,
      setNativeHidden,
      attach,
      detach,
    };
  }

  // Interactive one-click picker overlay: hover highlights, click selects, Esc cancels.
  function startPicker() {
    return new Promise((resolve) => {
      const highlight = document.createElement('div');
      highlight.className = 'llt-picker-highlight';
      document.documentElement.appendChild(highlight);

      const banner = document.createElement('div');
      banner.className = 'llt-picker-banner';
      banner.textContent = 'Click the subtitle text box to translate it (Esc to cancel)';
      document.documentElement.appendChild(banner);

      let hovered = null;

      function cleanup() {
        document.removeEventListener('mousemove', onMove, true);
        document.removeEventListener('click', onClick, true);
        document.removeEventListener('keydown', onKey, true);
        highlight.remove();
        banner.remove();
      }

      function onMove(e) {
        const el = document.elementFromPoint(e.clientX, e.clientY);
        if (!el || el === highlight || el === banner || el.closest('.llt-overlay')) return;
        hovered = el;
        const rect = el.getBoundingClientRect();
        highlight.style.left = `${rect.left}px`;
        highlight.style.top = `${rect.top}px`;
        highlight.style.width = `${rect.width}px`;
        highlight.style.height = `${rect.height}px`;
      }

      function onClick(e) {
        e.preventDefault();
        e.stopPropagation();
        const selector = buildSelector(hovered || e.target);
        cleanup();
        resolve(selector);
      }

      function onKey(e) {
        if (e.key === 'Escape') {
          e.preventDefault();
          cleanup();
          resolve(null);
        }
      }

      document.addEventListener('mousemove', onMove, true);
      document.addEventListener('click', onClick, true);
      document.addEventListener('keydown', onKey, true);
    });
  }

  root.LLT = root.LLT || {};
  root.LLT.adapters = root.LLT.adapters || {};
  root.LLT.adapters.picker = { createCustomAdapter, startPicker, buildSelector };
})(typeof globalThis !== 'undefined' ? globalThis : this);
