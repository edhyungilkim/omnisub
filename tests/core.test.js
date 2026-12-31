const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const config = require('../extension/src/config.js');
const detect = require('../extension/src/detect.js');
const subtitle = require('../extension/src/subtitle.js');
const cacheMod = require('../extension/src/cache.js');
const updater = require('../extension/src/updater.js');

// Load adapter modules cleanly (they attach to globalThis.LLT.adapters)
require('../extension/src/adapters/youtube.js');
require('../extension/src/adapters/netflix.js');
require('../extension/src/adapters/prime.js');
require('../extension/src/adapters/html5.js');

test('manifest.json is valid JSON and references existing files', () => {
  const manifestPath = path.join(__dirname, '..', 'extension', 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.manifest_version, 3);
  assert.ok(manifest.action && manifest.action.default_popup);

  const extRoot = path.join(__dirname, '..', 'extension');
  assert.ok(fs.existsSync(path.join(extRoot, manifest.background.service_worker)));
  assert.ok(fs.existsSync(path.join(extRoot, manifest.action.default_popup)));
  for (const iconPath of Object.values(manifest.icons)) {
    assert.ok(fs.existsSync(path.join(extRoot, iconPath)), `missing icon ${iconPath}`);
  }
  for (const cs of manifest.content_scripts) {
    for (const file of [...cs.js, ...cs.css]) {
      assert.ok(fs.existsSync(path.join(extRoot, file)), `missing content script file ${file}`);
    }
  }
});

test('config defaults to Korean and normalizes text & language tags', () => {
  assert.equal(config.DEFAULT_SETTINGS.targetLanguage, 'ko');
  assert.equal(config.DEFAULT_SETTINGS.hideNativeCaptions, true);
  assert.equal(config.DEFAULT_SETTINGS.bgOpacity, 78);
  assert.equal(config.DEFAULT_SETTINGS.textColor, '#ffffff');
  assert.equal(config.hexToRgba('#0c0e12', 50), 'rgba(12, 14, 18, 0.50)');
  assert.equal(config.hexToRgba('#fff', 0), 'rgba(255, 255, 255, 0.00)');
  assert.equal(config.getLanguageMeta('ko').name, 'Korean');
  assert.equal(config.normalizeTargetForBrowser('zh-Hans'), 'zh');
  assert.equal(config.normalizeTargetForBrowser('ko'), 'ko');
  assert.equal(config.normalizeText('  Hello\n  world!  '), 'Hello world!');
});

test('detect.isLikelyEnglish accepts English and filters non-English/symbols', () => {
  assert.equal(detect.isLikelyEnglish('Hello, how are you doing today?'), true);
  assert.equal(detect.isLikelyEnglish('Wait!'), true);
  assert.equal(detect.isLikelyEnglish('[music playing]'), true);
  assert.equal(detect.isLikelyEnglish('♪'), false);
  assert.equal(detect.isLikelyEnglish('   '), false);
  assert.equal(detect.isLikelyEnglish('안녕하세요, 반갑습니다.'), false);
  assert.equal(detect.isLikelyEnglish('今日はいい天気ですね。'), false);
  assert.equal(detect.isLikelyEnglish('¿Dónde está la estación más cercana?'), false);
  assert.equal(detect.prepareForTranslation('♪ Wait for me ♪'), 'Wait for me');
});

test('cache handles LRU eviction and in-flight deduplication', async () => {
  const c = cacheMod.createCache(2);
  let calls = 0;
  const compute = async (val) => {
    calls += 1;
    await new Promise((r) => setTimeout(r, 15));
    return val;
  };

  // Deduplicate two simultaneous requests for the same cue.
  const [a, b] = await Promise.all([
    c.getOrCompute('en', 'ko', 'Hello', () => compute('안녕하세요')),
    c.getOrCompute('en', 'ko', 'Hello', () => compute('안녕하세요')),
  ]);
  assert.equal(calls, 1);
  assert.equal(a.value, '안녕하세요');
  assert.equal(b.value, '안녕하세요');
  assert.equal(b.cached, true);

  // Fill and trigger LRU eviction.
  c.set('en', 'ko', 'Two', '둘');
  assert.equal(c.get('en', 'ko', 'Hello'), '안녕하세요'); // refreshes Hello
  c.set('en', 'ko', 'Three', '셋'); // should evict Two
  assert.equal(c.get('en', 'ko', 'Two'), undefined);
  assert.equal(c.get('en', 'ko', 'Hello'), '안녕하세요');
  assert.equal(c.get('en', 'ko', 'Three'), '셋');
});

test('site adapters match expected streaming domains', () => {
  const { youtube, netflix, prime, html5 } = globalThis.LLT.adapters;
  assert.equal(youtube.matches('www.youtube.com'), true);
  assert.equal(youtube.matches('m.youtube.com'), true);
  assert.equal(youtube.matches('example.com'), false);

  assert.equal(netflix.matches('www.netflix.com'), true);
  assert.equal(netflix.matches('netflix.com'), true);
  assert.equal(netflix.matches('primevideo.com'), false);

  assert.equal(prime.matches('www.primevideo.com'), true);
  assert.equal(prime.matches('www.amazon.com'), true);
  assert.equal(prime.matches('www.amazon.co.jp'), true);
  assert.equal(prime.matches('www.youtube.com'), false);

  assert.equal(html5.extractCueText({ text: '<i>Hello</i> <b>world</b>!' }), 'Hello world!');
});

test('subtitle pre-processor handles two-speaker lines, wrapped sentences, speaker labels, SDH tags, and rolling captions', async () => {
  // Two-speaker newline cue
  const two = subtitle.parseCue('- Wait.\n- Why?');
  assert.equal(two.segments.length, 2);
  assert.deepEqual(two.segments[0], { prefix: '- ', text: 'Wait.', translate: true });
  assert.deepEqual(two.segments[1], { prefix: '- ', text: 'Why?', translate: true });

  // Inline two-speaker cue
  const inline = subtitle.parseCue('- Hold on. - No time!');
  assert.equal(inline.segments.length, 2);
  assert.equal(inline.segments[0].text, 'Hold on.');
  assert.equal(inline.segments[1].text, 'No time!');

  // Wrapped single-speaker sentence joins cleanly for better Korean SOV order
  const wrapped = subtitle.parseCue('I think we should\nleave before dark.');
  assert.equal(wrapped.segments.length, 1);
  assert.equal(wrapped.segments[0].text, 'I think we should leave before dark.');

  // Speaker label & inline bracketed tags preserved for translation
  const labeled = subtitle.parseCue('MARK: [sighs] We made it.');
  assert.equal(labeled.segments.length, 1);
  assert.equal(labeled.segments[0].prefix, 'MARK: ');
  assert.equal(labeled.segments[0].text, '[sighs] We made it.');

  // Inline speaker tag + wrapped line join cleanly without stripping [Spider-Man]
  const spider = subtitle.parseCue("[Spider-Man] Hey, you guys are\nthe professionals. I'm just a volunteer.");
  assert.equal(spider.segments.length, 1);
  assert.equal(spider.segments[0].text, "[Spider-Man] Hey, you guys are the professionals. I'm just a volunteer.");

  // Standalone bracketed/parenthesized descriptions stay on their own line; bare music label still skipped
  const sfxCue = subtitle.parseCue('[music playing]\nWait.');
  assert.equal(sfxCue.segments.length, 2);
  assert.equal(sfxCue.segments[0].text, '[music playing]');
  assert.equal(sfxCue.segments[1].text, 'Wait.');
  assert.equal(subtitle.parseCue('(distant thunder)\n♪ music ♪').segments.length, 1);
  assert.equal(subtitle.parseCue('(distant thunder)\n♪ music ♪').segments[0].text, '(distant thunder)');
  assert.equal(subtitle.parseCue('♪ music ♪').segments.length, 0);

  // Rolling caption overlap deduplication (YouTube auto-CC)
  const rolling = subtitle.parseCue('we need to go\nwe need to go now');
  assert.equal(rolling.segments.length, 1);
  assert.equal(rolling.segments[0].text, 'we need to go now');

  // Reassembly keeps prefixes & newlines
  const dict = { 'Wait.': '잠깐.', 'Why?': '왜?' };
  const out = await subtitle.translateParsedCue(two, async (t) => dict[t]);
  assert.equal(out.anyFailed, false);
  assert.equal(out.translatedText, '- 잠깐.\n- 왜?');
});

function makeMockEl({ text = '', top = 0, left = 0, width = 200, height = 40, hidden = false, children = [], queryMap = {} } = {}) {
  const el = {
    isConnected: true,
    children,
    innerText: text,
    textContent: text,
    getBoundingClientRect: () => ({ top, left, width, height }),
    closest: () => null,
    contains: (other) => other === el || children.some((c) => c.contains && c.contains(other)),
    querySelectorAll: (sel) => queryMap[sel] || [],
    _style: hidden ? { display: 'none', visibility: 'hidden' } : { display: 'block', visibility: 'visible' },
  };
  return el;
}

test('adapters capture both top and bottom subtitle sections in vertical order', () => {
  const { prime, netflix, youtube, html5 } = globalThis.LLT.adapters;
  const origDoc = globalThis.document;
  const origWin = globalThis.window;

  globalThis.window = {
    getComputedStyle: (el) => el._style || { display: 'block', visibility: 'visible' },
  };

  try {
    // Prime: bottom uses .atvwebplayersdk-subtitle-text inside an overlay wrapper;
    // top uses a separate .atvwebplayersdk-captions-overlay with no inner span.
    const bottomSpan = makeMockEl({ text: 'We have to go.', top: 520, left: 100 });
    const bottomOverlay = makeMockEl({
      text: 'We have to go.',
      top: 520,
      left: 100,
      children: [bottomSpan],
    });
    const topOverlay = makeMockEl({ text: 'TOKYO, 2026', top: 60, left: 100 });
    const hiddenOverlay = makeMockEl({ text: 'Ignored hidden', top: 20, hidden: true });
    const player = makeMockEl({
      width: 1280,
      height: 720,
      queryMap: {
        '.atvwebplayersdk-subtitle-text': [bottomSpan],
        '.atvwebplayersdk-captions-overlay': [bottomOverlay, topOverlay, hiddenOverlay],
      },
    });
    globalThis.document = {
      querySelectorAll: (sel) => (sel === '#dv-web-player' ? [player] : []),
    };
    assert.equal(prime.readCaption(), 'TOKYO, 2026\nWe have to go.');

    // Prime: wrapper holds line 1 in a <span> AND line 2 as unmatched text directly inside the overlay.
    const mixedSpan = makeMockEl({ text: '[Spider-Man] Hey, you guys are', top: 500, left: 100 });
    const mixedOverlay = makeMockEl({
      text: "[Spider-Man] Hey, you guys are\nthe professionals. I'm just a volunteer.",
      top: 500,
      left: 100,
      children: [mixedSpan],
    });
    const mixedPlayer = makeMockEl({
      width: 1280,
      height: 720,
      queryMap: {
        '.atvwebplayersdk-captions-overlay span': [mixedSpan],
        '.atvwebplayersdk-captions-overlay': [mixedOverlay],
      },
    });
    globalThis.document = {
      querySelectorAll: (sel) => (sel === '#dv-web-player' ? [mixedPlayer] : []),
    };
    assert.equal(
      prime.readCaption(),
      "[Spider-Man] Hey, you guys are\nthe professionals. I'm just a volunteer."
    );

    // Netflix: two separate .player-timedtext containers (bottom listed first in DOM).
    const nfBottomTc = makeMockEl({
      text: 'Stay down!',
      top: 540,
      queryMap: { span: [makeMockEl({ text: 'Stay down!' })] },
    });
    const nfTopTc = makeMockEl({
      text: 'INCOMING MESSAGE',
      top: 48,
      queryMap: { span: [makeMockEl({ text: 'INCOMING MESSAGE' })] },
    });
    const nfContainerBottom = makeMockEl({
      queryMap: { '.player-timedtext-text-container': [nfBottomTc] },
    });
    const nfContainerTop = makeMockEl({
      queryMap: { '.player-timedtext-text-container': [nfTopTc] },
    });
    globalThis.document = {
      querySelectorAll: (sel) =>
        sel === '.player-timedtext' ? [nfContainerBottom, nfContainerTop] : [],
    };
    assert.equal(netflix.readCaption(), 'INCOMING MESSAGE\nStay down!');

    // Netflix: second <span> contains a <br> child (children.length === 1), which used to be skipped.
    const nfLeaf1 = makeMockEl({ text: '[Spider-Man] Hey, you guys are' });
    const nfBrSpan2 = makeMockEl({
      text: "the professionals. I'm just a volunteer.",
      children: [makeMockEl({ text: '' })],
    });
    const nfMixedTc = makeMockEl({
      text: "[Spider-Man] Hey, you guys are\nthe professionals. I'm just a volunteer.",
      top: 500,
      queryMap: { span: [nfLeaf1, nfBrSpan2] },
    });
    const nfMixedContainer = makeMockEl({
      text: "[Spider-Man] Hey, you guys are\nthe professionals. I'm just a volunteer.",
      queryMap: { '.player-timedtext-text-container': [nfMixedTc] },
    });
    globalThis.document = {
      querySelectorAll: (sel) => (sel === '.player-timedtext' ? [nfMixedContainer] : []),
    };
    assert.equal(
      netflix.readCaption(),
      "[Spider-Man] Hey, you guys are\nthe professionals. I'm just a volunteer."
    );

    // Netflix: .player-timedtext has a second sibling line outside .player-timedtext-text-container.
    const nfOuterTc = makeMockEl({
      text: '[Spider-Man] DeWolff,',
      top: 60,
      queryMap: { span: [makeMockEl({ text: '[Spider-Man] DeWolff,' })] },
    });
    const nfOuterContainer = makeMockEl({
      text: "[Spider-Man] DeWolff,\nall the evidence you're gonna need",
      top: 60,
      queryMap: { '.player-timedtext-text-container': [nfOuterTc] },
    });
    globalThis.document = {
      querySelectorAll: (sel) => (sel === '.player-timedtext' ? [nfOuterContainer] : []),
    };
    assert.equal(
      netflix.readCaption(),
      "[Spider-Man] DeWolff,\nall the evidence you're gonna need"
    );

    // YouTube: two caption windows (bottom listed first in DOM).
    const ytBottom = makeMockEl({
      top: 500,
      queryMap: { '.ytp-caption-segment': [makeMockEl({ text: 'Wait for me.' })] },
    });
    const ytTop = makeMockEl({
      top: 40,
      queryMap: { '.ytp-caption-segment': [makeMockEl({ text: '[On screen: Lab B]' })] },
    });
    globalThis.document = {
      querySelectorAll: (sel) =>
        sel === '.ytp-caption-window-container .caption-window' ? [ytBottom, ytTop] : [],
    };
    assert.equal(youtube.readCaption(), '[On screen: Lab B]\nWait for me.');

    // HTML5: two showing English tracks combined top (line: 2) before bottom (line: -1).
    const enBottom = {
      kind: 'subtitles',
      language: 'en',
      mode: 'showing',
      activeCues: [{ text: 'Let us move.', line: -1 }],
    };
    const enTop = {
      kind: 'captions',
      language: 'en-US',
      mode: 'showing',
      activeCues: [{ text: 'CHAPTER ONE', line: 2 }],
    };
    const koTrack = {
      kind: 'subtitles',
      language: 'ko',
      mode: 'showing',
      activeCues: [{ text: '이동하자.', line: -1 }],
    };
    const picked = html5.pickActiveTracks({ textTracks: [enBottom, enTop, koTrack] });
    assert.deepEqual(picked, [enBottom, enTop]);
    assert.equal(html5.readTracksText(picked), 'CHAPTER ONE\nLet us move.');
  } finally {
    globalThis.document = origDoc;
    globalThis.window = origWin;
  }
});

test('updater compares semver, validates URLs, parses release notes, and caches responses', async () => {
  assert.equal(updater.compareVersions('1.0.1', '1.0.0'), 1);
  assert.equal(updater.compareVersions('v1.10.0', '1.2.9'), 1);
  assert.equal(updater.compareVersions('v1.0.0', '1.0.0'), 0);
  assert.equal(updater.compareVersions('1.0.0', '1.2.0'), -1);

  assert.equal(updater.isSafeGithubUrl('https://github.com/edhyungilkim/omnisub/releases/download/v1.0.1/OmniSub.dmg'), true);
  assert.equal(updater.isSafeGithubUrl('https://evil.example.com/OmniSub.dmg'), false);
  assert.equal(updater.isSafeGithubUrl('javascript:alert(1)'), false);

  const release = updater.normalizeRelease({
    tag_name: 'v1.0.1',
    name: 'OmniSub v1.0.1',
    html_url: 'https://github.com/edhyungilkim/omnisub/releases/tag/v1.0.1',
    body: '### What\'s Fixed\n- Fixed **Netflix** second line.\n- Keep `[tag]` cues.',
    assets: [
      { name: 'OmniSub.dmg', browser_download_url: 'https://github.com/edhyungilkim/omnisub/releases/download/v1.0.1/OmniSub.dmg' },
      { name: 'omnisub-chrome.zip', browser_download_url: 'https://github.com/edhyungilkim/omnisub/releases/download/v1.0.1/omnisub-chrome.zip' },
    ],
  }, '1.0.0');
  assert.equal(release.hasUpdate, true);
  assert.equal(release.latestVersion, '1.0.1');
  assert.ok(release.dmgUrl.endsWith('OmniSub.dmg'));
  assert.ok(release.chromeZipUrl.endsWith('omnisub-chrome.zip'));

  const lines = updater.parseNotesLines(release.notes);
  assert.deepEqual(lines, [
    { kind: 'heading', text: "What's Fixed" },
    { kind: 'bullet', text: 'Fixed Netflix second line.' },
    { kind: 'bullet', text: 'Keep [tag] cues.' },
  ]);

  let fetchCalls = 0;
  const mockFetch = async () => {
    fetchCalls += 1;
    return {
      ok: true,
      json: async () => ({
        tag_name: 'v1.0.1',
        name: 'OmniSub v1.0.1',
        html_url: 'https://github.com/edhyungilkim/omnisub/releases/tag/v1.0.1',
        body: '- Fixed line 2',
        assets: [
          { name: 'OmniSub.dmg', browser_download_url: 'https://github.com/edhyungilkim/omnisub/releases/download/v1.0.1/OmniSub.dmg' },
        ],
      }),
    };
  };
  const info = await updater.checkForUpdates({ currentVersion: '1.0.0', force: true, isSafari: true, fetchImpl: mockFetch });
  assert.equal(fetchCalls, 1);
  assert.equal(info.hasUpdate, true);
  assert.ok(info.downloadUrl.endsWith('OmniSub.dmg'));
});
