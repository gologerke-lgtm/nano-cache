const http = require('http');
const { ConsistentHashCluster } = require('./cache');

const PORT = 6379;
const HOST = '127.0.0.1';
const cluster = new ConsistentHashCluster(64, 500);
cluster.addNode('cache-node-1');
cluster.addNode('cache-node-2');
cluster.addNode('cache-node-3');

http.createServer((req, res) => {
  const url = new URL(req.url, `http://${HOST}:${PORT}`);
  res.setHeader('Content-Type', 'application/json');

  if (req.method === 'GET' && url.pathname === '/stats') {
    res.writeHead(200);
    return res.end(JSON.stringify({ ok: true, shards: cluster.clusterStats() }));
  }

  if (req.method === 'POST' && (url.pathname === '/nodes/add' || url.pathname === '/nodes/remove')) {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      const { nodeId } = JSON.parse(body || '{}');
      if (!nodeId) {
        res.writeHead(400);
        return res.end(JSON.stringify({ ok: false, error: 'nodeId required' }));
      }
      if (url.pathname === '/nodes/add') cluster.addNode(nodeId);
      else cluster.removeNode(nodeId);
      res.writeHead(200);
      res.end(JSON.stringify({ ok: true, shards: cluster.clusterStats() }));
    });
    return;
  }

  if (url.pathname.startsWith('/cache/')) {
    const key = decodeURIComponent(url.pathname.slice(7));
    if (req.method === 'GET') {
      const shard = cluster.getNodeForKey(key);
      const value = cluster.get(key);
      res.writeHead(value !== null ? 200 : 404);
      return res.end(JSON.stringify({ ok: value !== null, key, shard, value }));
    }
    if (req.method === 'PUT' || req.method === 'POST') {
      let body = '';
      req.on('data', (c) => { body += c; });
      req.on('end', () => {
        const { value } = JSON.parse(body || '{}');
        const shard = cluster.set(key, value);
        res.writeHead(201);
        res.end(JSON.stringify({ ok: true, key, shard }));
      });
      return;
    }
  }

  res.writeHead(404);
  res.end(JSON.stringify({ ok: false, error: 'Not found' }));
}).listen(PORT, HOST, () => {
  console.log(`NanoCache Consistent-Hash Cluster listening on http://${HOST}:${PORT}`);
});
