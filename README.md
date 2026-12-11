# NanoCache — Zero-Dependency Node.js LRU Cache & Consistent Hashing Ring

A lightweight distributed in-memory cache engine implementing O(1) Least Recently Used (LRU) eviction and a binary-searched Consistent Hash Ring with virtual nodes in pure Node.js.

## Architecture & Modules
- **LRU & Consistent Hash Ring (`cache.js`)**: O(1) `Map`-ordered LRU eviction, FNV-1a ring hashing with 64 virtual nodes per shard, and dynamic node scaling.
- **Cluster HTTP API (`server.js`)**: Zero-dependency REST endpoints (`/cache/:key`, `/nodes/add`, `/nodes/remove`, `/stats`) on `127.0.0.1:6379`.
- **Automated Regression Suite (`cache.test.js`)**: `node:test` verification covering LRU recency promotion, eviction, and consistent hash key stability.
