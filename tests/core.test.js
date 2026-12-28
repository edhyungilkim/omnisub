const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const config = require('../extension/src/config.js');
const detect = require('../extension/src/detect.js');
const subtitle = require('../extension/src/subtitle.js');
const cacheMod = require('../extension/src/cache.js');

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

  // Speaker label preserved + inline SDH tag stripped
  const labeled = subtitle.parseCue('MARK: [sighs] We made it.');
  assert.equal(labeled.segments.length, 1);
  assert.equal(labeled.segments[0].prefix, 'MARK: ');
  assert.equal(labeled.segments[0].text, 'We made it.');

  // Pure SDH sound cue skipped completely
  assert.equal(subtitle.parseCue('[sighs heavily]').segments.length, 0);
  assert.equal(subtitle.parseCue('(distant thunder)\n♪ music ♪').segments.length, 0);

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
