const test = require('node:test');
const assert = require('node:assert/strict');
const { LRUCache, ConsistentHashCluster } = require('./cache');

test('LRUCache evicts the least recently accessed key when capacity is reached', () => {
  const lru = new LRUCache(2);
  lru.set('a', 1);
  lru.set('b', 2);
  // Access 'a' so 'b' becomes least recently used
  assert.equal(lru.get('a'), 1);
  lru.set('c', 3);

  assert.equal(lru.get('b'), null);
  assert.equal(lru.get('a'), 1);
  assert.equal(lru.get('c'), 3);
  assert.equal(lru.evictions, 1);
});

test('ConsistentHashCluster preserves existing key mappings when scaling up', () => {
  const ring = new ConsistentHashCluster(64, 100);
  ring.addNode('shard-1');
  ring.addNode('shard-2');

  const before = new Map();
  for (let i = 0; i < 100; i++) {
    before.set(`k:${i}`, ring.getNodeForKey(`k:${i}`));
  }

  // Add 3rd shard -> majority of existing keys should stay on their original shard
  ring.addNode('shard-3');
  let unchanged = 0;
  for (let i = 0; i < 100; i++) {
    if (ring.getNodeForKey(`k:${i}`) === before.get(`k:${i}`)) unchanged++;
  }
  assert.ok(unchanged >= 50, `Expected >=50% key stability, got ${unchanged}%`);
});
