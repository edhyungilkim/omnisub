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

  function readCaption() {
    const container = document.querySelector('.player-timedtext');
    if (!container) return '';

    const textContainers = container.querySelectorAll('.player-timedtext-text-container');
    if (!textContainers.length) {
      return (container.innerText || container.textContent || '').trim();
    }

    const lines = [];
    for (const tc of textContainers) {
      const spans = tc.querySelectorAll('span');
      if (spans.length) {
        const parts = [];
        for (const span of spans) {
          // Only read leaf spans to avoid duplicating nested span text.
          if (span.children.length === 0) {
            const t = (span.textContent || '').trim();
            if (t) parts.push(t);
          }
        }
        const line = parts.join(' ').replace(/\s+/g, ' ').trim();
        if (line) lines.push(line);
      } else {
        const line = (tc.textContent || '').replace(/\s+/g, ' ').trim();
        if (line) lines.push(line);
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
        const target =
          document.querySelector('.player-timedtext') ||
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
