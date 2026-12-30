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

  function readCaption() {
    const windows = document.querySelectorAll('.ytp-caption-window-container .caption-window');
    if (!windows.length) return '';

    const lines = [];
    for (const win of windows) {
      const segments = win.querySelectorAll('.ytp-caption-segment');
      if (segments.length) {
        const text = Array.from(segments)
          .map((el) => el.textContent || '')
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim();
        if (text) lines.push(text);
      } else {
        const text = (win.textContent || '').replace(/\s+/g, ' ').trim();
        if (text) lines.push(text);
      }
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
        const target =
          document.querySelector('.ytp-caption-window-container') ||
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
