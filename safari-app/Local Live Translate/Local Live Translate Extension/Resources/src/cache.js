// Fast LRU translation cache with in-flight promise deduplication.
// Prevents duplicate translator calls when MutationObserver fires multiple times for the same cue.
(function (root) {
  function createCache(maxEntries = 500) {
    const map = new Map();
    const inflight = new Map();
    let hits = 0;
    let misses = 0;

    function makeKey(source, target, text) {
      return `${source || 'auto'}|${target || 'ko'}|${text}`;
    }

    function get(source, target, text) {
      const key = makeKey(source, target, text);
      if (!map.has(key)) {
        return undefined;
      }
      const value = map.get(key);
      // Promote to most-recently-used.
      map.delete(key);
      map.set(key, value);
      hits += 1;
      return value;
    }

    function set(source, target, text, value) {
      const key = makeKey(source, target, text);
      if (map.has(key)) {
        map.delete(key);
      } else if (map.size >= maxEntries) {
        const oldestKey = map.keys().next().value;
        map.delete(oldestKey);
      }
      map.set(key, value);
    }

    async function getOrCompute(source, target, text, computeFn) {
      const cached = get(source, target, text);
      if (cached !== undefined) {
        return { value: cached, cached: true };
      }

      const key = makeKey(source, target, text);
      if (inflight.has(key)) {
        const value = await inflight.get(key);
        return { value, cached: true };
      }

      misses += 1;
      const promise = (async () => {
        try {
          const result = await computeFn();
          if (result !== null && result !== undefined && result !== '') {
            set(source, target, text, result);
          }
          return result;
        } finally {
          inflight.delete(key);
        }
      })();

      inflight.set(key, promise);
      const value = await promise;
      return { value, cached: false };
    }

    function clear() {
      map.clear();
      inflight.clear();
      hits = 0;
      misses = 0;
    }

    function stats() {
      return { size: map.size, hits, misses, inflight: inflight.size };
    }

    return { get, set, getOrCompute, clear, stats, makeKey };
  }

  const cacheMod = { createCache };

  root.LLT = root.LLT || {};
  root.LLT.cache = cacheMod;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = cacheMod;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
