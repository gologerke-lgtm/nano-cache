const test = require("node:test");
const assert = require("node:assert/strict");
const { NanoLRUCache } = require("./cache");

test("NanoLRUCache evicts least-recently-used entries in O(1) and promotes on access", () => {
  const evictions = [];
  const cache = new NanoLRUCache({
    capacity: 2,
    onEvict: (k, v, reason) => evictions.push({ k, v, reason }),
  });

  cache.set("a", 1).set("b", 2);
  assert.equal(cache.get("a"), 1); // 'b' is now LRU
  cache.set("c", 3); // Evicts 'b'

  assert.equal(cache.get("b"), undefined);
  assert.equal(cache.get("a"), 1);
  assert.equal(cache.get("c"), 3);
  assert.deepEqual(evictions, [{ k: "b", v: 2, reason: "CAPACITY" }]);
});

test("NanoLRUCache expires entries deterministically past TTL", () => {
  let t = 100;
  const cache = new NanoLRUCache({ capacity: 5, defaultTtlMs: 500, now: () => t });

  cache.set("token", "xyz");
  t += 499;
  assert.equal(cache.get("token"), "xyz");

  t += 1;
  assert.equal(cache.get("token"), undefined);
  assert.equal(cache.stats.expirations, 1);
});
