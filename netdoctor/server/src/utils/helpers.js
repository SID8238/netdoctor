const { v4: uuidv4 } = require('uuid');

/**
 * Generate a short unique ID (first 8 characters of UUID v4)
 * @returns {string}
 */
function generateId() {
  return uuidv4().substring(0, 8);
}

/**
 * Clamp a number between min and max
 * @param {number} value
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
function clamp(value, min, max) {
  if (typeof value !== 'number' || isNaN(value)) return min;
  return Math.min(Math.max(value, min), max);
}

/**
 * Calculate arithmetic mean of a number array
 * @param {Array<number>} arr
 * @returns {number}
 */
function mean(arr) {
  if (!Array.isArray(arr) || arr.length === 0) return 0;
  const sum = arr.reduce((acc, val) => acc + (typeof val === 'number' ? val : 0), 0);
  return sum / arr.length;
}

/**
 * Calculate standard deviation of a number array
 * @param {Array<number>} arr
 * @returns {number}
 */
function stdDev(arr) {
  if (!Array.isArray(arr) || arr.length <= 1) return 0;
  const avg = mean(arr);
  const variance = arr.reduce((acc, val) => acc + Math.pow((typeof val === 'number' ? val : 0) - avg, 2), 0) / arr.length;
  return Math.sqrt(variance);
}

/**
 * Calculate z-score for a given value, mean, and standard deviation
 * @param {number} value
 * @param {number} meanVal
 * @param {number} stdDevVal
 * @returns {number}
 */
function zScore(value, meanVal, stdDevVal) {
  if (!stdDevVal || stdDevVal === 0) return 0;
  return (value - meanVal) / stdDevVal;
}

/**
 * Convert a network document (with nodes and links arrays) into the graph structure used by algorithms:
 * { nodes: Map, adjacency: Map }
 * Each adjacency entry is an array of { neighborId, linkId, cost, latency, bandwidth, status, utilization, packetLoss }
 * Only includes links where both endpoint nodes exist.
 *
 * @param {Object} network - Network object or Mongoose document
 * @returns {{ nodes: Map<string, Object>, adjacency: Map<string, Array<Object>> }}
 */
function buildGraph(network) {
  const nodes = new Map();
  const adjacency = new Map();

  if (!network) {
    return { nodes, adjacency };
  }

  const rawNodes = Array.isArray(network.nodes) ? network.nodes : [];
  for (const node of rawNodes) {
    const nodeObj = typeof node.toObject === 'function' ? node.toObject() : { ...node };
    if (nodeObj && nodeObj.id) {
      nodes.set(nodeObj.id, nodeObj);
      adjacency.set(nodeObj.id, []);
    }
  }

  const rawLinks = Array.isArray(network.links) ? network.links : [];
  for (const link of rawLinks) {
    const linkObj = typeof link.toObject === 'function' ? link.toObject() : { ...link };
    if (!linkObj || !linkObj.id) continue;

    const { source, target } = linkObj;

    // Only include links where both endpoint nodes exist
    if (nodes.has(source) && nodes.has(target)) {
      const cost = typeof linkObj.cost === 'number' ? linkObj.cost : 1;
      const latency = typeof linkObj.latency === 'number' ? linkObj.latency : 2;
      const bandwidth = typeof linkObj.bandwidth === 'number' ? linkObj.bandwidth : 1000;
      const status = linkObj.status || 'active';
      const utilization = typeof linkObj.utilization === 'number' ? linkObj.utilization : 0;
      const packetLoss = typeof linkObj.packetLoss === 'number' ? linkObj.packetLoss : 0;

      // Forward direction
      adjacency.get(source).push({
        neighborId: target,
        linkId: linkObj.id,
        cost,
        latency,
        bandwidth,
        status,
        utilization,
        packetLoss
      });

      // Hospital network links are bidirectional channels unless directed is explicitly true
      if (linkObj.directed !== true && source !== target) {
        adjacency.get(target).push({
          neighborId: source,
          linkId: linkObj.id,
          cost,
          latency,
          bandwidth,
          status,
          utilization,
          packetLoss
        });
      }
    }
  }

  return { nodes, adjacency };
}

module.exports = {
  generateId,
  clamp,
  mean,
  stdDev,
  zScore,
  buildGraph
};
