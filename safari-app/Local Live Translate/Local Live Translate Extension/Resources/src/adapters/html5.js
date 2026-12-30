// Generic HTML5 <video>.textTracks adapter.
// Automatically works on Vimeo, Coursera, Udemy, news sites, and standard web video players.
(function (root) {
  function findPrimaryVideo() {
    const videos = Array.from(document.querySelectorAll('video'));
    if (!videos.length) return null;
    // Prefer the largest visible playing video.
    videos.sort((a, b) => {
      const aPlaying = !a.paused && !a.ended ? 1 : 0;
      const bPlaying = !b.paused && !b.ended ? 1 : 0;
      if (aPlaying !== bPlaying) return bPlaying - aPlaying;
      const ar = a.getBoundingClientRect();
      const br = b.getBoundingClientRect();
      return br.width * br.height - ar.width * ar.height;
    });
    return videos[0];
  }

  function findPlayerContainer() {
    const video = findPrimaryVideo();
    return video ? video.parentElement : null;
  }

  function extractCueText(cue) {
    if (!cue) return '';
    const raw = cue.text || '';
    // Strip basic WebVTT markup tags like <i>, <b>, <c.color>.
    return String(raw)
      .replace(/<[^>]+>/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function pickEnglishOrShowingTrack(video) {
    if (!video || !video.textTracks || !video.textTracks.length) return null;
    const tracks = Array.from(video.textTracks);
    const captionTracks = tracks.filter(
      (t) => t.kind === 'subtitles' || t.kind === 'captions' || !t.kind
    );
    if (!captionTracks.length) return null;

    // 1. Currently showing English track
    const showingEn = captionTracks.find(
      (t) => t.mode === 'showing' && /^en\b/i.test(t.language || '')
    );
    if (showingEn) return showingEn;

    // 2. Any currently showing track
    const showingAny = captionTracks.find((t) => t.mode === 'showing');
    if (showingAny) return showingAny;

    // 3. Any English track (we can switch it to 'hidden' so cues fire without forcing native render)
    const enTrack = captionTracks.find((t) => /^en\b/i.test(t.language || ''));
    return enTrack || null;
  }

  function createAdapter() {
    let activeTrack = null;
    let boundCueHandler = null;
    let timer = null;
    let nativeHidden = false;
    let savedMode = null;

    function readActiveCues(track) {
      if (!track || !track.activeCues || !track.activeCues.length) return '';
      return Array.from(track.activeCues)
        .map(extractCueText)
        .filter(Boolean)
        .join('\n')
        .trim();
    }

    function setNativeHidden(hidden) {
      nativeHidden = Boolean(hidden);
      if (!activeTrack) return;
      if (nativeHidden) {
        if (activeTrack.mode === 'showing') {
          savedMode = 'showing';
          activeTrack.mode = 'hidden';
        }
      } else if (savedMode === 'showing' && activeTrack.mode === 'hidden') {
        activeTrack.mode = 'showing';
        savedMode = null;
      }
    }

    function attach(onText) {
      const bindTrack = () => {
        if (document.hidden) return;
        const video = findPrimaryVideo();
        const track = pickEnglishOrShowingTrack(video);
        if (track === activeTrack) {
          if (activeTrack) onText(readActiveCues(activeTrack));
          return;
        }

        if (activeTrack && boundCueHandler) {
          activeTrack.removeEventListener('cuechange', boundCueHandler);
        }

        activeTrack = track;
        if (!activeTrack) {
          onText('');
          return;
        }

        if (activeTrack.mode === 'disabled') {
          activeTrack.mode = nativeHidden ? 'hidden' : 'showing';
        } else if (nativeHidden && activeTrack.mode === 'showing') {
          savedMode = 'showing';
          activeTrack.mode = 'hidden';
        }

        boundCueHandler = () => onText(readActiveCues(activeTrack));
        activeTrack.addEventListener('cuechange', boundCueHandler);
        onText(readActiveCues(activeTrack));
      };

      bindTrack();
      timer = setInterval(bindTrack, 1500);
    }

    function detach() {
      if (activeTrack && boundCueHandler) {
        activeTrack.removeEventListener('cuechange', boundCueHandler);
      }
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
      if (activeTrack && savedMode === 'showing' && activeTrack.mode === 'hidden') {
        activeTrack.mode = 'showing';
      }
      activeTrack = null;
      boundCueHandler = null;
      savedMode = null;
    }

    return {
      id: 'html5',
      label: 'HTML5 textTracks',
      findPlayerContainer,
      readCaption: () => readActiveCues(activeTrack),
      setNativeHidden,
      attach,
      detach,
    };
  }

  root.LLT = root.LLT || {};
  root.LLT.adapters = root.LLT.adapters || {};
  root.LLT.adapters.html5 = { createAdapter, extractCueText };
})(typeof globalThis !== 'undefined' ? globalThis : this);
