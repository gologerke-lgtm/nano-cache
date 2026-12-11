# NanoCache — Zero-Dependency Node.js O(1) Doubly-Linked-List LRU & TTL Cache

A constant-time $O(1)$ Least-Recently-Used (LRU) and Time-To-Live (TTL) in-memory cache engine in pure Node.js backed by a hash map and sentinel doubly-linked list with eviction hooks and hit/miss telemetry.

## Architecture & Modules
- **Doubly-Linked-List LRU Engine (`cache.js`)**: `NanoLRUCache` with $O(1)$ promotion/eviction, per-key TTL overrides, injectable monotonic clock, and `onEvict(key, value, reason)` callbacks.
- **Automated Regression Suite (`cache.test.js`)**: `node:test` verification asserting MRU promotion order, capacity eviction callbacks, and deterministic TTL expiration.
