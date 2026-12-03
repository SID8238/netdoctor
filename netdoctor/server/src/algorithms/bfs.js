/**
 * BFS graph traversal and connectivity analysis for NetDoctor
 */

/**
 * Breadth-First Search traversal
 *
 * @param {Object} graph - { nodes: Map<id, nodeObj>, adjacency: Map<id, [{neighborId, linkId, cost, latency, bandwidth, status, utilization}]> }
 * @param {string} startId - Starting node ID
 * @param {Object} [options={}] - Options { excludeNodes, excludeLinks }
 * @returns {Object} { visited: Set<id>, order: [ids] }
 */
function bfs(graph, startId, options = {}) {
  const emptyResult = {
    visited: new Set(),
    order: []
  };

  if (!graph || !graph.nodes || !graph.adjacency || !graph.nodes.has(startId)) {
    return emptyResult;
  }

  const excludeNodes = new Set(options.excludeNodes ? Array.from(options.excludeNodes) : []);
  const excludeLinks = new Set(options.excludeLinks ? Array.from(options.excludeLinks) : []);

  const startNode = graph.nodes.get(startId);
  if (!startNode || startNode.status === 'failed' || excludeNodes.has(startId)) {
    return emptyResult;
  }

  const visited = new Set([startId]);
  const order = [startId];
  const queue = [startId];

  while (queue.length > 0) {
    const currentId = queue.shift();
    const edges = graph.adjacency.get(currentId) || [];

    for (const edge of edges) {
      if (edge.status === 'failed' || excludeLinks.has(edge.linkId)) {
        continue;
      }
      if (excludeNodes.has(edge.neighborId)) {
        continue;
      }

      const neighborNode = graph.nodes.get(edge.neighborId);
      if (!neighborNode || neighborNode.status === 'failed') {
        continue;
      }

      if (!visited.has(edge.neighborId)) {
        visited.add(edge.neighborId);
        order.push(edge.neighborId);
        queue.push(edge.neighborId);
      }
    }
  }

  return { visited, order };
}

/**
 * Check if sourceId and targetId are connected in the graph
 *
 * @param {Object} graph - Graph structure
 * @param {string} sourceId - Source node ID
 * @param {string} targetId - Target node ID
 * @param {Object} [options={}] - Options { excludeNodes, excludeLinks }
 * @returns {boolean}
 */
function isConnected(graph, sourceId, targetId, options = {}) {
  if (!graph || !graph.nodes || !graph.adjacency) {
    return false;
  }

  if (!graph.nodes.has(sourceId) || !graph.nodes.has(targetId)) {
    return false;
  }

  const excludeNodes = new Set(options.excludeNodes ? Array.from(options.excludeNodes) : []);
  const sourceNode = graph.nodes.get(sourceId);
  const targetNode = graph.nodes.get(targetId);

  if (
    !sourceNode ||
    !targetNode ||
    sourceNode.status === 'failed' ||
    targetNode.status === 'failed' ||
    excludeNodes.has(sourceId) ||
    excludeNodes.has(targetId)
  ) {
    return false;
  }

  if (sourceId === targetId) {
    return true;
  }

  const { visited } = bfs(graph, sourceId, options);
  return visited.has(targetId);
}

/**
 * Find node IDs not reachable from the first active node
 *
 * @param {Object} graph - Graph structure
 * @param {Object} [options={}] - Options { excludeNodes, excludeLinks }
 * @returns {Array<string>} Array of unreachable node IDs
 */
function findDisconnectedNodes(graph, options = {}) {
  if (!graph || !graph.nodes) {
    return [];
  }

  const excludeNodes = new Set(options.excludeNodes ? Array.from(options.excludeNodes) : []);
  const allNodeIds = Array.from(graph.nodes.keys());

  // Find the first active node
  const firstActiveId = allNodeIds.find((id) => {
    const node = graph.nodes.get(id);
    return node && node.status !== 'failed' && !excludeNodes.has(id);
  });

  if (!firstActiveId) {
    return allNodeIds;
  }

  const { visited } = bfs(graph, firstActiveId, options);
  return allNodeIds.filter((id) => !visited.has(id));
}

/**
 * Find all connected components of reachable active nodes
 *
 * @param {Object} graph - Graph structure
 * @param {Object} [options={}] - Options { excludeNodes, excludeLinks }
 * @returns {Array<Array<string>>} List of component node ID arrays
 */
function findConnectedComponents(graph, options = {}) {
  if (!graph || !graph.nodes) {
    return [];
  }

  const excludeNodes = new Set(options.excludeNodes ? Array.from(options.excludeNodes) : []);
  const components = [];
  const globalVisited = new Set();

  for (const [nodeId, node] of graph.nodes.entries()) {
    if (excludeNodes.has(nodeId) || (node && node.status === 'failed')) {
      continue;
    }

    if (!globalVisited.has(nodeId)) {
      const { order } = bfs(graph, nodeId, options);
      for (const id of order) {
        globalVisited.add(id);
      }
      if (order.length > 0) {
        components.push(order);
      }
    }
  }

  return components;
}

module.exports = {
  bfs,
  isConnected,
  findDisconnectedNodes,
  findConnectedComponents
};
