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

  function pickActiveTracks(video) {
    if (!video || !video.textTracks || !video.textTracks.length) return [];
    const tracks = Array.from(video.textTracks);
    const captionTracks = tracks.filter(
      (t) => t.kind === 'subtitles' || t.kind === 'captions' || !t.kind
    );
    if (!captionTracks.length) return [];

    // 1. All currently showing tracks; if multiple languages are showing, prefer English ones
    // so dual-language native tracks (e.g. EN + KO) don't mix.
    const showingAll = captionTracks.filter((t) => t.mode === 'showing');
    if (showingAll.length) {
      const showingEn = showingAll.filter((t) => /^en\b/i.test(t.language || ''));
      return showingEn.length ? showingEn : showingAll;
    }

    // 2. Fallback: first English track (switched to 'hidden' so cues fire without forcing native render).
    const enTrack = captionTracks.find((t) => /^en\b/i.test(t.language || ''));
    return enTrack ? [enTrack] : [];
  }

  function readTracksText(tracks) {
    const cues = [];
    for (const track of tracks || []) {
      if (!track || !track.activeCues || !track.activeCues.length) continue;
      for (const cue of Array.from(track.activeCues)) {
        const text = extractCueText(cue);
        if (text) {
          cues.push({
            text,
            line: typeof cue.line === 'number' && cue.line >= 0 ? cue.line : Infinity,
          });
        }
      }
    }
    cues.sort((a, b) => a.line - b.line);
    const lines = [];
    for (const c of cues) {
      if (!lines.includes(c.text)) lines.push(c.text);
    }
    return lines.join('\n').trim();
  }

  function tracksEqual(a, b) {
    return a.length === b.length && a.every((t, i) => t === b[i]);
  }

  function createAdapter() {
    let activeTracks = [];
    let boundCueHandler = null;
    let timer = null;
    let nativeHidden = false;
    const savedModes = new Map();

    function setNativeHidden(hidden) {
      nativeHidden = Boolean(hidden);
      for (const track of activeTracks) {
        if (nativeHidden) {
          if (track.mode === 'showing') {
            savedModes.set(track, 'showing');
            track.mode = 'hidden';
          }
        } else if (savedModes.get(track) === 'showing' && track.mode === 'hidden') {
          track.mode = 'showing';
          savedModes.delete(track);
        }
      }
    }

    function clearTrackListeners() {
      if (!boundCueHandler) return;
      for (const track of activeTracks) {
        track.removeEventListener('cuechange', boundCueHandler);
      }
    }

    function attach(onText) {
      const bindTrack = () => {
        if (document.hidden) return;
        const video = findPrimaryVideo();
        const tracks = pickActiveTracks(video);
        if (tracksEqual(tracks, activeTracks)) {
          if (activeTracks.length) onText(readTracksText(activeTracks));
          return;
        }

        clearTrackListeners();
        for (const prev of activeTracks) {
          if (!tracks.includes(prev) && savedModes.get(prev) === 'showing' && prev.mode === 'hidden') {
            prev.mode = 'showing';
            savedModes.delete(prev);
          }
        }

        activeTracks = tracks;
        if (!activeTracks.length) {
          onText('');
          return;
        }

        boundCueHandler = () => onText(readTracksText(activeTracks));
        for (const track of activeTracks) {
          if (track.mode === 'disabled') {
            track.mode = nativeHidden ? 'hidden' : 'showing';
          } else if (nativeHidden && track.mode === 'showing') {
            savedModes.set(track, 'showing');
            track.mode = 'hidden';
          }
          track.addEventListener('cuechange', boundCueHandler);
        }
        onText(readTracksText(activeTracks));
      };

      bindTrack();
      timer = setInterval(bindTrack, 1500);
    }

    function detach() {
      clearTrackListeners();
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
      for (const track of activeTracks) {
        if (savedModes.get(track) === 'showing' && track.mode === 'hidden') {
          track.mode = 'showing';
        }
      }
      activeTracks = [];
      boundCueHandler = null;
      savedModes.clear();
    }

    return {
      id: 'html5',
      label: 'HTML5 textTracks',
      findPlayerContainer,
      readCaption: () => readTracksText(activeTracks),
      setNativeHidden,
      attach,
      detach,
    };
  }

  root.LLT = root.LLT || {};
  root.LLT.adapters = root.LLT.adapters || {};
  root.LLT.adapters.html5 = { createAdapter, extractCueText, pickActiveTracks, readTracksText };
})(typeof globalThis !== 'undefined' ? globalThis : this);
