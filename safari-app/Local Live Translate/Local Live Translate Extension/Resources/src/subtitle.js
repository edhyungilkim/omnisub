// Subtitle-specific pre-processing (zero-latency pure string parsing).
// Handles:
//   - Two-speaker lines ("- Wait.\n- Why?" and inline "- Wait. - Why?")
//   - Wrapping single-speaker 2-line captions into one coherent sentence for better Korean SOV translation
//   - Speaker labels ("JOHN: Hello", "DR. GRACE: Hold on.") kept intact
//   - Keeping & translating bracketed/parenthesized SDH cues ("[Spider-Man]", "[music playing]", "(sighs)")
//   - Skipping bare/generic music note markers ("♪", "♪ music ♪") while translating real lyrics
//   - Rolling duplicate overlap cleanup common in YouTube auto-generated captions
(function (root) {
  const MUSIC_RE = /[♪♫♬]+/g;
  const PURE_MUSIC_LABEL_RE = /^[♪♫♬\s]+(?:music|music playing|instrumental|soft music|dramatic music|song playing|singing|theme music|upbeat music|suspenseful music)?[♪♫♬\s]*$/i;
  const STANDALONE_TAG_RE = /^(?:\[[^\]]+\]|\([^)]+\))$/;
  const SPEAKER_PREFIX_RE = /^([A-Z][A-Z0-9 .'-]{1,22}:\s+)/;
  const DASH_PREFIX_RE = /^(?:[-–—]\s*)/;

  function normalizeMultiline(rawText) {
    return String(rawText || '')
      .replace(/\r\n?/g, '\n')
      .split('\n')
      .filter((line) => !PURE_MUSIC_LABEL_RE.test(line.trim()))
      .map((line) => line.replace(MUSIC_RE, ' ').replace(/[ \t]+/g, ' ').trim())
      .filter(Boolean)
      .join('\n');
  }

  // Collapse YouTube rolling-caption overlap:
  // "we need to go\nwe need to go now" -> "we need to go now"
  function dedupeRollingLines(lines) {
    if (lines.length <= 1) return lines;
    const out = [];
    for (const line of lines) {
      if (out.length) {
        const prev = out[out.length - 1];
        if (prev === line) continue;
        if (line.startsWith(prev) && line.length > prev.length) {
          out[out.length - 1] = line;
          continue;
        }
      }
      out.push(line);
    }
    return out;
  }

  // Split inline two-speaker lines like "- Wait. - Why?" into separate lines.
  function expandInlineSpeakers(lines) {
    const out = [];
    for (const line of lines) {
      if (DASH_PREFIX_RE.test(line) && /[.?!…]\s+[-–—]\s+/.test(line)) {
        const parts = line
          .split(/(?<=[.?!…])\s+(?=[-–—]\s+)/)
          .map((p) => p.trim())
          .filter(Boolean);
        out.push(...parts);
      } else {
        out.push(line);
      }
    }
    return out;
  }

  function cleanDialogueText(text) {
    return String(text || '')
      .replace(/\s+/g, ' ')
      .replace(/\s+([,.?!…;:])/g, '$1')
      .trim();
  }

  // Returns { segments: [{ prefix, text, translate }], sourceDisplay }
  // Each dialogue segment is ready to translate independently with exact prefix preserved.
  function parseCue(rawText) {
    const normalized = normalizeMultiline(rawText);
    if (!normalized) {
      return { segments: [], sourceDisplay: '' };
    }

    const rawLines = expandInlineSpeakers(
      dedupeRollingLines(normalized.split('\n'))
    );

    const grouped = [];
    for (const line of rawLines) {
      if (!line) continue;

      const hasDash = DASH_PREFIX_RE.test(line);
      let body = hasDash ? line.replace(DASH_PREFIX_RE, '').trim() : line;

      body = cleanDialogueText(body);
      if (!body) continue;

      let prefix = hasDash ? '- ' : '';
      const speakerMatch = body.match(SPEAKER_PREFIX_RE);
      if (speakerMatch) {
        prefix += speakerMatch[1];
        body = body.slice(speakerMatch[1].length).trim();
      }
      if (!body) continue;

      const isStandaloneTag = STANDALONE_TAG_RE.test(body);
      const prev = grouped.length > 0 ? grouped[grouped.length - 1] : null;
      const prevIsStandaloneTag = prev ? STANDALONE_TAG_RE.test(prev.text) : false;

      // Join wrapped lines belonging to the SAME speaker into one sentence
      // (improves English -> Korean word order dramatically), but keep standalone
      // bracketed descriptions like "[music playing]" on their own line.
      if (
        !hasDash &&
        !speakerMatch &&
        !isStandaloneTag &&
        prev &&
        !prevIsStandaloneTag &&
        !/[.?!…]["']?$/.test(prev.text)
      ) {
        prev.text = `${prev.text} ${body}`.replace(/\s+/g, ' ').trim();
      } else {
        grouped.push({ prefix, text: body, translate: true });
      }
    }

    const sourceDisplay = grouped.map((s) => `${s.prefix}${s.text}`).join('\n');
    return { segments: grouped, sourceDisplay };
  }

  // Translate all dialogue segments using an async translateSegment(text) function
  // and reconstruct the final multi-line subtitle preserving speaker dashes/labels.
  async function translateParsedCue(parsed, translateSegment) {
    if (!parsed || !parsed.segments || !parsed.segments.length) {
      return { translatedText: '', anyFailed: false };
    }

    const results = await Promise.all(
      parsed.segments.map(async (seg) => {
        if (!seg.translate || !seg.text) return { text: seg.text, ok: true };
        const translated = await translateSegment(seg.text);
        if (translated) return { text: `${seg.prefix}${translated}`, ok: true };
        return { text: '', ok: false };
      })
    );

    const anyFailed = results.some((r) => !r.ok);
    const lines = results.map((r) => r.text).filter(Boolean);
    return {
      translatedText: lines.join('\n').trim(),
      anyFailed,
    };
  }

  const subtitle = {
    normalizeMultiline,
    dedupeRollingLines,
    expandInlineSpeakers,
    cleanDialogueText,
    parseCue,
    translateParsedCue,
  };

  root.LLT = root.LLT || {};
  root.LLT.subtitle = subtitle;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = subtitle;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
