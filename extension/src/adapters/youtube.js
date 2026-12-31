// YouTube caption adapter (supports standard watch pages, embeds, and auto-generated rolling captions).
(function (root) {
  function matches(hostname) {
    return /(^|\.)youtube\.com$/.test(hostname);
  }

  function findPlayerContainer() {
    return (
      document.querySelector('#movie_player') ||
      document.querySelector('.html5-video-player') ||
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

  function readCaption() {
    const windows = Array.from(
      document.querySelectorAll('.ytp-caption-window-container .caption-window')
    ).filter(isVisible);
    if (!windows.length) return '';

    const lines = [];
    for (const win of sortByPosition(windows)) {
      const winText = (win.innerText || win.textContent || '')
        .replace(/\r?\n+/g, '\n')
        .replace(/[ \t]+/g, ' ')
        .trim();
      const segments = win.querySelectorAll('.ytp-caption-segment');
      let text = '';
      if (segments.length) {
        const parts = Array.from(segments)
          .map((el) => (el.textContent || '').trim())
          .filter(Boolean);
        text = parts.join(' ').replace(/\s+/g, ' ').trim();
        if (winText) {
          let rem = winText.replace(/\s+/g, '');
          for (const p of parts) {
            const compact = p.replace(/\s+/g, '');
            const idx = rem.indexOf(compact);
            if (idx !== -1) rem = rem.slice(0, idx) + rem.slice(idx + compact.length);
          }
          if (rem.length > 0) text = winText;
        }
      } else {
        text = winText;
      }
      if (text && !lines.includes(text)) lines.push(text);
    }
    return lines.join('\n').trim();
  }

  function setNativeHidden(hidden) {
    document.documentElement.classList.toggle('llt-hide-native-youtube', Boolean(hidden));
  }

  function createAdapter() {
    let observer = null;
    let currentTarget = null;
    let timer = null;

    function attach(onText) {
      const emit = () => onText(readCaption());

      const ensureObserver = () => {
        if (document.hidden) return;
        const containers = document.querySelectorAll('.ytp-caption-window-container');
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
      // YouTube SPA navigation can replace player nodes; re-check gently.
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
      id: 'youtube',
      label: 'YouTube CC',
      findPlayerContainer,
      readCaption,
      setNativeHidden,
      attach,
      detach,
    };
  }

  root.LLT = root.LLT || {};
  root.LLT.adapters = root.LLT.adapters || {};
  root.LLT.adapters.youtube = { matches, createAdapter, readCaption };
})(typeof globalThis !== 'undefined' ? globalThis : this);
