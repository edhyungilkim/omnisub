// Lightweight fast client-side English detector.
// Filters out non-English lines, sound-effect brackets, music notes, and empty cues
// before invoking the local translator (Apple NLLanguageRecognizer double-checks server-side).
(function (root) {
  const ENGLISH_STOPWORDS = new Set([
    'the', 'be', 'to', 'of', 'and', 'a', 'in', 'that', 'have', 'i',
    'it', 'for', 'not', 'on', 'with', 'he', 'as', 'you', 'do', 'at',
    'this', 'but', 'his', 'by', 'from', 'they', 'we', 'say', 'her', 'she',
    'or', 'an', 'will', 'my', 'one', 'all', 'would', 'there', 'their', 'what',
    'so', 'up', 'out', 'if', 'about', 'who', 'get', 'which', 'go', 'me',
    'is', 'are', 'was', 'were', 'been', 'am', 'can', 'could', 'should', 'would',
    'no', 'yes', 'just', 'like', 'know', 'don', 'didn', 'won', 'can\'t', 'don\'t',
    'it\'s', 'i\'m', 'you\'re', 'we\'re', 'they\'re', 'that\'s', 'what\'s', 'here',
  ]);

  // Distinctly non-Latin script ranges (Hangul, CJK, Hiragana/Katakana, Cyrillic, Arabic, Thai, etc.)
  const NON_LATIN_RE = /[\u0400-\u04FF\u0600-\u06FF\u0E00-\u0E7F\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF]/g;
  const LATIN_LETTER_RE = /[A-Za-z]/g;
  const EXTENDED_LATIN_RE = /[À-ÖØ-öø-ÿ]/g;

  function stripNonSpeechMarkers(text) {
    return String(text || '')
      .replace(/[♪♫♬]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function isLikelyEnglish(rawText) {
    const cleaned = stripNonSpeechMarkers(rawText);
    if (!cleaned) return false;

    const latinMatches = cleaned.match(LATIN_LETTER_RE) || [];
    const nonLatinMatches = cleaned.match(NON_LATIN_RE) || [];
    const letterCount = latinMatches.length + nonLatinMatches.length;

    // Require at least 2 Latin letters (skip punctuation-only or pure symbols like "♪").
    if (latinMatches.length < 2) return false;

    // If a significant fraction is Hangul/CJK/etc., it's already non-English.
    if (nonLatinMatches.length > 0 && nonLatinMatches.length / Math.max(1, letterCount) > 0.2) {
      return false;
    }

    // Heavily accented Latin text (e.g., dense French/Spanish/Vietnamese) check.
    const extLatinMatches = cleaned.match(EXTENDED_LATIN_RE) || [];
    const words = cleaned
      .toLowerCase()
      .split(/[^a-z'à-öø-ÿ]+/)
      .filter(Boolean);

    if (words.length === 0) return false;

    let stopwordHits = 0;
    for (const w of words) {
      if (ENGLISH_STOPWORDS.has(w)) stopwordHits += 1;
    }

    // Short cues like "Stop.", "Wait!", "Get out." or "[sighs]"
    if (words.length <= 3) {
      return extLatinMatches.length / Math.max(1, latinMatches.length) < 0.2;
    }

    // Longer lines with many diacritics and zero English stopwords are likely another Latin language.
    if (extLatinMatches.length >= 2 && stopwordHits === 0) {
      return false;
    }

    // With 5+ words, require at least one common English indicator or clean ASCII ratio.
    if (words.length >= 5 && stopwordHits === 0 && extLatinMatches.length > 0) {
      return false;
    }

    return true;
  }

  // Strip speaker dashes / keep brackets intact for natural subtitle translation.
  function prepareForTranslation(rawText) {
    return stripNonSpeechMarkers(rawText)
      .replace(/\s+/g, ' ')
      .trim();
  }

  const detect = {
    isLikelyEnglish,
    prepareForTranslation,
    stripNonSpeechMarkers,
  };

  root.LLT = root.LLT || {};
  root.LLT.detect = detect;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = detect;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
