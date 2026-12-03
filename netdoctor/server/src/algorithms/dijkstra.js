/**
 * Dijkstra's shortest path and Yen's K-shortest paths algorithms for NetDoctor
 */

class MinPriorityQueue {
  constructor() {
    this.heap = [];
  }

  push(nodeId, priority) {
    this.heap.push({ nodeId, priority });
    this._bubbleUp(this.heap.length - 1);
  }

  pop() {
    if (this.heap.length === 0) return null;
    const min = this.heap[0];
    const end = this.heap.pop();
    if (this.heap.length > 0) {
      this.heap[0] = end;
      this._sinkDown(0);
    }
    return min;
  }

  isEmpty() {
    return this.heap.length === 0;
  }

  _bubbleUp(n) {
    const element = this.heap[n];
    while (n > 0) {
      const parentN = Math.floor((n - 1) / 2);
      const parent = this.heap[parentN];
      if (element.priority >= parent.priority) break;
      this.heap[parentN] = element;
      this.heap[n] = parent;
      n = parentN;
    }
  }

  _sinkDown(n) {
    const length = this.heap.length;
    const element = this.heap[n];
    while (true) {
      const child2N = (n + 1) * 2;
      const child1N = child2N - 1;
      let swap = null;
      let child1;

      if (child1N < length) {
        child1 = this.heap[child1N];
        if (child1.priority < element.priority) {
          swap = child1N;
        }
      }
      if (child2N < length) {
        const child2 = this.heap[child2N];
        if (
          (swap === null && child2.priority < element.priority) ||
          (swap !== null && child2.priority < child1.priority)
        ) {
          swap = child2N;
        }
      }
      if (swap === null) break;
      this.heap[n] = this.heap[swap];
      this.heap[swap] = element;
      n = swap;
    }
  }
}

/**
 * Standard weight function: link.cost + (link.latency / 10)
 */
const defaultWeightFn = (link) => {
  const cost = typeof link.cost === 'number' ? link.cost : 1;
  const latency = typeof link.latency === 'number' ? link.latency : 0;
  return cost + latency / 10;
};

/**
 * Run Dijkstra's algorithm to find the shortest path between sourceId and destinationId
 *
 * @param {Object} graph - { nodes: Map<id, nodeObj>, adjacency: Map<id, [{neighborId, linkId, cost, latency, bandwidth, status, utilization}]> }
 * @param {string} sourceId - Source node ID
 * @param {string} destinationId - Destination node ID
 * @param {Object} [options={}] - Options { weightFn, excludeNodes, excludeLinks }
 * @returns {Object} { path: [nodeIds], totalCost, totalLatency, totalHops, links: [linkIds], found: boolean }
 */
function dijkstra(graph, sourceId, destinationId, options = {}) {
  const notFoundResult = {
    path: [],
    totalCost: Infinity,
    totalLatency: Infinity,
    totalHops: 0,
    links: [],
    found: false
  };

  if (!graph || !graph.nodes || !graph.adjacency) {
    return notFoundResult;
  }

  if (!graph.nodes.has(sourceId) || !graph.nodes.has(destinationId)) {
    return notFoundResult;
  }

  const excludeNodes = new Set(options.excludeNodes ? Array.from(options.excludeNodes) : []);
  const excludeLinks = new Set(options.excludeLinks ? Array.from(options.excludeLinks) : []);
  const weightFn = typeof options.weightFn === 'function' ? options.weightFn : defaultWeightFn;

  const sourceNode = graph.nodes.get(sourceId);
  const destNode = graph.nodes.get(destinationId);

  if (sourceNode.status === 'failed' || excludeNodes.has(sourceId)) {
    return notFoundResult;
  }

  if (destNode.status === 'failed' || excludeNodes.has(destinationId)) {
    return notFoundResult;
  }

  if (sourceId === destinationId) {
    return {
      path: [sourceId],
      totalCost: 0,
      totalLatency: 0,
      totalHops: 0,
      links: [],
      found: true
    };
  }

  const distances = new Map();
  const previous = new Map();
  const pq = new MinPriorityQueue();

  distances.set(sourceId, 0);
  pq.push(sourceId, 0);

  while (!pq.isEmpty()) {
    const item = pq.pop();
    if (!item) break;
    const current = item.nodeId;
    const currentDist = item.priority;

    if (currentDist > (distances.get(current) ?? Infinity)) {
      continue;
    }

    if (current === destinationId) {
      break;
    }

    const neighbors = graph.adjacency.get(current) || [];
    for (const edge of neighbors) {
      if (edge.status === 'failed') continue;
      if (excludeLinks.has(edge.linkId)) continue;
      if (excludeNodes.has(edge.neighborId)) continue;

      const neighborNode = graph.nodes.get(edge.neighborId);
      if (!neighborNode || neighborNode.status === 'failed') continue;

      const weight = weightFn(edge, graph.nodes.get(current), neighborNode);
      const newDist = currentDist + weight;

      if (newDist < (distances.get(edge.neighborId) ?? Infinity)) {
        distances.set(edge.neighborId, newDist);
        previous.set(edge.neighborId, {
          prevNodeId: current,
          linkId: edge.linkId,
          cost: typeof edge.cost === 'number' ? edge.cost : 1,
          latency: typeof edge.latency === 'number' ? edge.latency : 0
        });
        pq.push(edge.neighborId, newDist);
      }
    }
  }

  if (!previous.has(destinationId)) {
    return notFoundResult;
  }

  // Reconstruct path
  const path = [];
  const links = [];
  let totalCost = 0;
  let totalLatency = 0;
  let curr = destinationId;

  while (curr !== sourceId) {
    path.unshift(curr);
    const prevInfo = previous.get(curr);
    if (!prevInfo) break;
    links.unshift(prevInfo.linkId);
    totalCost += prevInfo.cost;
    totalLatency += prevInfo.latency;
    curr = prevInfo.prevNodeId;
  }
  path.unshift(sourceId);

  return {
    path,
    totalCost: Number(totalCost.toFixed(2)),
    totalLatency: Number(totalLatency.toFixed(2)),
    totalHops: links.length,
    links,
    found: true
  };
}

/**
 * Calculate path cost and latency from graph
 */
function calculatePathMetrics(graph, path, links) {
  let totalCost = 0;
  let totalLatency = 0;

  for (let i = 0; i < links.length; i++) {
    const u = path[i];
    const v = path[i + 1];
    const linkId = links[i];
    const edges = graph.adjacency.get(u) || [];
    const edge = edges.find((e) => e.linkId === linkId && e.neighborId === v) || edges.find((e) => e.linkId === linkId);

    if (edge) {
      totalCost += typeof edge.cost === 'number' ? edge.cost : 1;
      totalLatency += typeof edge.latency === 'number' ? edge.latency : 0;
    }
  }

  return {
    totalCost: Number(totalCost.toFixed(2)),
    totalLatency: Number(totalLatency.toFixed(2))
  };
}

/**
 * Yen's K-shortest paths algorithm to find up to maxPaths shortest paths
 *
 * @param {Object} graph - Graph structure
 * @param {string} sourceId - Source node ID
 * @param {string} destinationId - Destination node ID
 * @param {Object} [options={}] - Options { maxPaths, weightFn, excludeNodes, excludeLinks }
 * @returns {Array<Object>} List of path results
 */
function findAllPaths(graph, sourceId, destinationId, options = {}) {
  const maxPaths = typeof options.maxPaths === 'number' && options.maxPaths > 0 ? options.maxPaths : 5;
  const weightFn = typeof options.weightFn === 'function' ? options.weightFn : defaultWeightFn;

  const firstPath = dijkstra(graph, sourceId, destinationId, options);
  if (!firstPath.found) {
    return [];
  }

  const A = [firstPath];
  const B = [];
  const existingPathSignatures = new Set();
  existingPathSignatures.add(firstPath.path.join('->'));

  for (let k = 1; k < maxPaths; k++) {
    const prevPathObj = A[k - 1];

    for (let i = 0; i <= prevPathObj.path.length - 2; i++) {
      const spurNode = prevPathObj.path[i];
      const rootPath = prevPathObj.path.slice(0, i + 1);
      const rootLinks = prevPathObj.links.slice(0, i);

      const spurExcludeLinks = new Set(options.excludeLinks ? Array.from(options.excludeLinks) : []);
      for (const p of A) {
        let samePrefix = true;
        for (let r = 0; r <= i; r++) {
          if (p.path[r] !== rootPath[r]) {
            samePrefix = false;
            break;
          }
        }
        if (samePrefix && p.links[i]) {
          spurExcludeLinks.add(p.links[i]);
        }
      }

      const spurExcludeNodes = new Set(options.excludeNodes ? Array.from(options.excludeNodes) : []);
      for (let r = 0; r < i; r++) {
        spurExcludeNodes.add(rootPath[r]);
      }

      const spurPath = dijkstra(graph, spurNode, destinationId, {
        ...options,
        weightFn,
        excludeNodes: spurExcludeNodes,
        excludeLinks: spurExcludeLinks
      });

      if (spurPath.found) {
        const totalPath = rootPath.slice(0, -1).concat(spurPath.path);
        const totalLinks = rootLinks.concat(spurPath.links);
        const sig = totalPath.join('->');

        if (!existingPathSignatures.has(sig)) {
          existingPathSignatures.add(sig);
          const metrics = calculatePathMetrics(graph, totalPath, totalLinks);

          B.push({
            path: totalPath,
            totalCost: metrics.totalCost,
            totalLatency: metrics.totalLatency,
            totalHops: totalLinks.length,
            links: totalLinks,
            found: true
          });
        }
      }
    }

    if (B.length === 0) {
      break;
    }

    // Sort candidate paths in B by weight function
    B.sort((a, b) => {
      const scoreA = a.totalCost + a.totalLatency / 10;
      const scoreB = b.totalCost + b.totalLatency / 10;
      if (scoreA !== scoreB) return scoreA - scoreB;
      return a.totalHops - b.totalHops;
    });

    const bestCandidate = B.shift();
    A.push(bestCandidate);
  }

  return A;
}

module.exports = {
  dijkstra,
  findAllPaths
};
