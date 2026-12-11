class DLLNode {
  constructor(key, value, expiresAt = Infinity) {
    this.key = key;
    this.value = value;
    this.expiresAt = expiresAt;
    this.prev = null;
    this.next = null;
  }
}

class NanoLRUCache {
  constructor({ capacity = 128, defaultTtlMs = null, now = () => Date.now(), onEvict = null } = {}) {
    if (!Number.isInteger(capacity) || capacity <= 0) {
      throw new Error("Capacity must be a positive integer");
    }
    this.capacity = capacity;
    this.defaultTtlMs = defaultTtlMs;
    this.now = now;
    this.onEvict = onEvict;

    this.map = new Map();
    this.head = new DLLNode("__HEAD__", null);
    this.tail = new DLLNode("__TAIL__", null);
    this.head.next = this.tail;
    this.tail.prev = this.head;

    this.stats = { hits: 0, misses: 0, evictions: 0, expirations: 0 };
  }

  _removeNode(node) {
    node.prev.next = node.next;
    node.next.prev = node.prev;
    node.prev = null;
    node.next = null;
  }

  _insertFront(node) {
    node.next = this.head.next;
    node.prev = this.head;
    this.head.next.prev = node;
    this.head.next = node;
  }

  _moveToFront(node) {
    this._removeNode(node);
    this._insertFront(node);
  }

  get(key) {
    const node = this.map.get(key);
    if (!node) {
      this.stats.misses += 1;
      return undefined;
    }

    if (node.expiresAt <= this.now()) {
      this._removeNode(node);
      this.map.delete(key);
      this.stats.misses += 1;
      this.stats.expirations += 1;
      if (this.onEvict) this.onEvict(node.key, node.value, "EXPIRED");
      return undefined;
    }

    this._moveToFront(node);
    this.stats.hits += 1;
    return node.value;
  }

  set(key, value, ttlMs = this.defaultTtlMs) {
    const expiresAt = ttlMs !== null && ttlMs !== undefined ? this.now() + ttlMs : Infinity;
    const existing = this.map.get(key);

    if (existing) {
      existing.value = value;
      existing.expiresAt = expiresAt;
      this._moveToFront(existing);
      return this;
    }

    if (this.map.size >= this.capacity) {
      const lru = this.tail.prev;
      this._removeNode(lru);
      this.map.delete(lru.key);
      this.stats.evictions += 1;
      if (this.onEvict) this.onEvict(lru.key, lru.value, "CAPACITY");
    }

    const node = new DLLNode(key, value, expiresAt);
    this._insertFront(node);
    this.map.set(key, node);
    return this;
  }

  delete(key) {
    const node = this.map.get(key);
    if (!node) return false;
    this._removeNode(node);
    this.map.delete(key);
    return true;
  }

  size() {
    return this.map.size;
  }
}

if (require.main === module) {
  let clock = 1000;
  const evicted = [];
  const cache = new NanoLRUCache({
    capacity: 3,
    defaultTtlMs: 5000,
    now: () => clock,
    onEvict: (k, v, reason) => evicted.push({ k, v, reason }),
  });

  cache.set("session:1", "alice").set("session:2", "bob").set("session:3", "charlie");
  cache.get("session:1"); // Promotes session:1 to MRU; session:2 becomes LRU
  cache.set("session:4", "diana"); // Evicts session:2

  clock += 6000; // Expire remaining entries
  console.log("Lookup expired session:1:", cache.get("session:1"));
  console.log("Eviction Log:", evicted);
  console.log("Cache Telemetry:", cache.stats);
}

module.exports = { NanoLRUCache };
