class LRUCache {
  constructor(capacity = 100) {
    this.capacity = capacity;
    this.map = new Map(); // Preserves insertion order in JS: oldest first, newest last
    this.hits = 0;
    this.misses = 0;
    this.evictions = 0;
  }

  get(key) {
    if (!this.map.has(key)) {
      this.misses += 1;
      return null;
    }
    const val = this.map.get(key);
    // Refresh recency by re-inserting at the end
    this.map.delete(key);
    this.map.set(key, val);
    this.hits += 1;
    return val;
  }

  set(key, value) {
    if (this.map.has(key)) {
      this.map.delete(key);
    } else if (this.map.size >= this.capacity) {
      const oldestKey = this.map.keys().next().value;
      this.map.delete(oldestKey);
      this.evictions += 1;
    }
    this.map.set(key, value);
  }

  stats() {
    const total = this.hits + this.misses;
    const hitRate = total > 0 ? ((this.hits / total) * 100).toFixed(1) + '%' : '0.0%';
    return { size: this.map.size, capacity: this.capacity, hits: this.hits, misses: this.misses, evictions: this.evictions, hitRate };
  }
}

class ConsistentHashCluster {
  constructor(virtualNodes = 64, perNodeCapacity = 250) {
    this.virtualNodes = virtualNodes;
    this.perNodeCapacity = perNodeCapacity;
    this.shards = new Map(); // nodeId -> LRUCache
    this.ring = []; // [{ hash, nodeId }] sorted by hash
  }

  _hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
  }

  addNode(nodeId) {
    if (this.shards.has(nodeId)) return;
    this.shards.set(nodeId, new LRUCache(this.perNodeCapacity));
    for (let v = 0; v < this.virtualNodes; v++) {
      this.ring.push({ hash: this._hash(`${nodeId}#vnode-${v}`), nodeId });
    }
    this.ring.sort((a, b) => a.hash - b.hash);
  }

  removeNode(nodeId) {
    this.shards.delete(nodeId);
    this.ring = this.ring.filter((entry) => entry.nodeId !== nodeId);
  }

  getNodeForKey(key) {
    if (this.ring.length === 0) return null;
    const h = this._hash(String(key));
    // Binary search for first vnode with hash >= h
    let lo = 0;
    let hi = this.ring.length - 1;
    let idx = 0;
    while (lo <= hi) {
      const mid = (lo + hi) >>> 1;
      if (this.ring[mid].hash >= h) {
        idx = mid;
        hi = mid - 1;
      } else {
        lo = mid + 1;
      }
    }
    return this.ring[idx].nodeId;
  }

  set(key, value) {
    const nodeId = this.getNodeForKey(key);
    if (!nodeId) throw new Error('No cache nodes in ring');
    this.shards.get(nodeId).set(key, value);
    return nodeId;
  }

  get(key) {
    const nodeId = this.getNodeForKey(key);
    if (!nodeId) return null;
    return this.shards.get(nodeId).get(key);
  }

  clusterStats() {
    return Array.from(this.shards.entries()).map(([nodeId, lru]) => ({ nodeId, ...lru.stats() }));
  }
}

if (require.main === module) {
  const cluster = new ConsistentHashCluster(64, 50);
  cluster.addNode('redis-shard-1');
  cluster.addNode('redis-shard-2');
  cluster.addNode('redis-shard-3');

  for (let i = 1; i <= 120; i++) {
    cluster.set(`session:${i}`, { userId: i });
  }
  for (let i = 1; i <= 60; i++) {
    cluster.get(`session:${i}`);
  }

  console.log('Consistent Hash Ring Distribution & LRU Eviction Telemetry:\n');
  console.table(cluster.clusterStats());
}

module.exports = { LRUCache, ConsistentHashCluster };
