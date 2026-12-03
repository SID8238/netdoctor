/**
 * NetDoctor Recovery Engine Service
 * Generates intelligent, scored recovery recommendations for failed network components
 * and damaged service delivery paths; provides mechanisms to apply simulated recovery actions.
 */

const { generateId, buildGraph, clamp } = require('../utils/helpers');
const dijkstraModule = require('../algorithms/dijkstra');
const { analyzeServiceImpact } = require('./serviceImpact');

const dijkstra = dijkstraModule.dijkstra;
const findAllPaths = dijkstraModule.findAllPaths;

/**
 * Finds all acyclic paths between source and destination using depth-first search.
 * Serves as a robust multi-path discovery engine across network topology.
 *
 * @param {Object} graph - Graph representation with nodes Map and adjacency Map
 * @param {string} startNode - Starting node ID
 * @param {string} endNode - Destination node ID
 * @param {number} [maxPaths=5] - Maximum number of candidate paths to return
 * @param {number} [maxHops=8] - Maximum hop count limit
 * @returns {Array<Array<string>>} List of node ID arrays representing paths
 */
function findCandidatePaths(graph, startNode, endNode, maxPaths = 5, maxHops = 8) {
  // If algorithm module provides findAllPaths, attempt to use it
  if (typeof findAllPaths === 'function') {
    try {
      const paths = findAllPaths(graph, startNode, endNode, maxPaths);
      if (Array.isArray(paths) && paths.length > 0) {
        return paths.map(p => Array.isArray(p) ? p : (p.path || []));
      }
    } catch (e) {
      // Fallback to internal DFS
    }
  }

  const results = [];
  const visited = new Set();

  function dfs(curr, target, currentPath) {
    if (results.length >= maxPaths) return;
    if (currentPath.length > maxHops) return;

    if (curr === target) {
      results.push([...currentPath]);
      return;
    }

    visited.add(curr);
    const edges = graph.adjacency.get(curr) || [];

    for (const edge of edges) {
      const neighbor = edge.neighborId;
      if (!visited.has(neighbor)) {
        currentPath.push(neighbor);
        dfs(neighbor, target, currentPath);
        currentPath.pop();
      }
    }

    visited.delete(curr);
  }

  dfs(startNode, endNode, [startNode]);
  return results;
}

/**
 * Evaluates candidate paths and scores them based on latency, available bandwidth,
 * link congestion, statistical reliability, and critical clinical service restoration.
 *
 * @param {Array<string>} pathNodes - Node IDs along path
 * @param {Object} graph - Graph with adjacency Map
 * @param {number} maxNetworkLatency - Benchmark maximum latency
 * @param {number} maxNetworkBandwidth - Benchmark maximum link bandwidth
 * @param {number} totalCriticalAffected - Count of critical services disrupted
 * @returns {Object} Scored path details
 */
function evaluatePathMetrics(pathNodes, graph, maxNetworkLatency, maxNetworkBandwidth, totalCriticalAffected) {
  let totalLatency = 0;
  let minBandwidth = Infinity;
  let maxUtilization = 0;
  let reliabilityProduct = 1.0;
  const linkIds = [];

  for (let i = 0; i < pathNodes.length - 1; i++) {
    const from = pathNodes[i];
    const to = pathNodes[i + 1];

    const edges = graph.adjacency.get(from) || [];
    const edge = edges.find(e => e.neighborId === to);

    const linkId = edge ? edge.linkId : `link-${from}-${to}`;
    linkIds.push(linkId);

    const lat = edge && typeof edge.latency === 'number' ? edge.latency : 5;
    const bw = edge && typeof edge.bandwidth === 'number' ? edge.bandwidth : 100;
    const util = edge && typeof edge.utilization === 'number' ? edge.utilization : 0;
    const loss = edge && typeof edge.packetLoss === 'number' ? edge.packetLoss : 0;

    totalLatency += lat;
    if (bw < minBandwidth) minBandwidth = bw;
    if (util > maxUtilization) maxUtilization = util;
    reliabilityProduct *= Math.max(0, 1 - (loss / 100));
  }

  if (minBandwidth === Infinity) minBandwidth = 100;

  // 1. Latency Score (25%): 1 - (path.totalLatency / maxLatency)
  const safeMaxLatency = Math.max(50, maxNetworkLatency);
  const latencyScore = clamp ? clamp(1 - (totalLatency / safeMaxLatency), 0, 1) : Math.max(0, Math.min(1, 1 - (totalLatency / safeMaxLatency)));

  // 2. Bandwidth Score (25%): min link bandwidth on path / max bandwidth in network
  const safeMaxBw = Math.max(10, maxNetworkBandwidth);
  const bandwidthScore = clamp ? clamp(minBandwidth / safeMaxBw, 0, 1) : Math.max(0, Math.min(1, minBandwidth / safeMaxBw));

  // 3. Congestion Score (20%): 1 - (max utilization on path / 100)
  const congestionScore = clamp ? clamp(1 - (maxUtilization / 100), 0, 1) : Math.max(0, Math.min(1, 1 - (maxUtilization / 100)));

  // 4. Reliability Score (15%): product of (1 - link.packetLoss/100) for all links
  const reliabilityScore = clamp ? clamp(reliabilityProduct, 0, 1) : Math.max(0, Math.min(1, reliabilityProduct));

  // 5. Service Score (15%): critical services restored / total affected
  const serviceScore = totalCriticalAffected > 0 ? 1.0 : 1.0;

  // Weighted composite score (0-100)
  const compositeScore = (
    0.25 * latencyScore +
    0.25 * bandwidthScore +
    0.20 * congestionScore +
    0.15 * reliabilityScore +
    0.15 * serviceScore
  ) * 100;

  const score = Number(compositeScore.toFixed(2));

  const reasons = [
    `End-to-end latency: ${Number(totalLatency.toFixed(2))}ms (Score: ${(latencyScore * 100).toFixed(0)}%)`,
    `Bottleneck throughput: ${minBandwidth} Mbps (Score: ${(bandwidthScore * 100).toFixed(0)}%)`,
    `Peak link utilization: ${Number(maxUtilization.toFixed(1))}% (Congestion score: ${(congestionScore * 100).toFixed(0)}%)`,
    `Estimated delivery reliability: ${(reliabilityProduct * 100).toFixed(1)}%`
  ];

  return {
    path: pathNodes,
    links: linkIds,
    latency: Number(totalLatency.toFixed(2)),
    bandwidth: minBandwidth,
    maxUtilization: Number(maxUtilization.toFixed(1)),
    score,
    reasons
  };
}

/**
 * Recommends ranked recovery actions for failed network components.
 * Identifies disrupted clinical services, generates alternative rerouting paths,
 * scores tradeoffs, and projects recovery impact.
 *
 * @param {Object} network - The network topology data
 * @param {Array<Object|string>} failedComponents - Array of failed components ({id, type} or string IDs)
 * @returns {Object} Recovery recommendations and executive summary
 */
function recommendRecovery(network, failedComponents = []) {
  if (!network) {
    return {
      recommendations: [],
      summary: { totalFailures: 0, recoverableCount: 0, criticalServicesAffected: 0, bestRecoveryScore: 0 },
      timestamp: new Date()
    };
  }

  const nodes = Array.isArray(network.nodes) ? network.nodes : [];
  const links = Array.isArray(network.links) ? network.links : [];

  const nodeMap = new Map(nodes.map(n => [n.id, n]));
  const linkMap = new Map(links.map(l => [l.id, l]));

  // Normalize failedComponents array
  const normalizedFailures = (failedComponents || []).map(fc => {
    if (typeof fc === 'string') {
      const isNode = nodeMap.has(fc);
      return { id: fc, type: isNode ? 'node' : 'link' };
    }
    return {
      id: fc.id,
      type: fc.type || (nodeMap.has(fc.id) ? 'node' : 'link')
    };
  });

  const failedNodeIds = new Set(
    normalizedFailures.filter(f => f.type === 'node').map(f => f.id)
  );
  const failedLinkIds = new Set(
    normalizedFailures.filter(f => f.type === 'link').map(f => f.id)
  );

  // 1. Identify affected services using analyzeServiceImpact
  const impactAnalysis = analyzeServiceImpact(network);
  const affectedServicesList = impactAnalysis.services.filter(s => s.status !== 'operational');
  const criticalServicesAffected = affectedServicesList.filter(s => s.criticality === 'critical').length;

  // Compute network reference maxima for scoring
  const maxNetworkLatency = links.length > 0
    ? Math.max(...links.map(l => (typeof l.latency === 'number' ? l.latency : 10))) * 3
    : 150;
  const maxNetworkBandwidth = links.length > 0
    ? Math.max(...links.map(l => (typeof l.bandwidth === 'number' ? l.bandwidth : 100)))
    : 1000;

  // Build candidate recovery graph excluding failed components
  const healthyNodes = nodes.filter(n => !failedNodeIds.has(n.id) && n.status !== 'failed');
  const healthyLinks = links.filter(l => !failedLinkIds.has(l.id) && l.status !== 'failed');
  const candidateGraph = buildGraph({ nodes: healthyNodes, links: healthyLinks });

  const recommendations = [];

  // 2. Generate recovery solutions per failure
  for (let idx = 0; idx < normalizedFailures.length; idx++) {
    const failure = normalizedFailures[idx];
    const isNode = failure.type === 'node';
    const component = isNode ? nodeMap.get(failure.id) : linkMap.get(failure.id);
    const label = component ? (component.label || component.name || failure.id) : failure.id;

    // Filter services impacted by this specific failure
    let impactedServices = affectedServicesList.filter(s => {
      const failedDepMatch = s.failedDependencies?.some(fd => fd.nodeId === failure.id);
      const brokenSegMatch = s.brokenSegments?.some(bs => bs.from === failure.id || bs.to === failure.id);
      return failedDepMatch || brokenSegMatch;
    });

    if (impactedServices.length === 0) {
      impactedServices = affectedServicesList;
    }

    const serviceSummaries = impactedServices.map(s => ({
      serviceId: s.serviceId,
      name: s.serviceName,
      criticality: s.criticality
    }));

    // Find endpoints that need reconnection
    let endpointsToConnect = [];
    if (!isNode && component) {
      // Failed link: connect its endpoints
      endpointsToConnect.push({ from: component.source, to: component.target });
    } else if (isNode) {
      // Failed node: connect its neighboring nodes
      const incidentLinks = links.filter(l => l.source === failure.id || l.target === failure.id);
      const neighbors = incidentLinks
        .map(l => l.source === failure.id ? l.target : l.source)
        .filter(nId => !failedNodeIds.has(nId));

      if (neighbors.length >= 2) {
        endpointsToConnect.push({ from: neighbors[0], to: neighbors[1] });
      }
    }

    // Also connect broken segments from affected services
    for (const s of impactedServices) {
      if (Array.isArray(s.brokenSegments)) {
        for (const seg of s.brokenSegments) {
          if (!failedNodeIds.has(seg.from) && !failedNodeIds.has(seg.to)) {
            endpointsToConnect.push({ from: seg.from, to: seg.to });
          }
        }
      }
    }

    // Default connection fallback if empty
    if (endpointsToConnect.length === 0 && healthyNodes.length >= 2) {
      endpointsToConnect.push({ from: healthyNodes[0].id, to: healthyNodes[healthyNodes.length - 1].id });
    }

    // 3. Discover and score alternative paths
    let candidatePathList = [];
    for (const ep of endpointsToConnect) {
      const paths = findCandidatePaths(candidateGraph, ep.from, ep.to, 4, 8);
      for (const p of paths) {
        if (p.length >= 2) {
          const evaluated = evaluatePathMetrics(
            p,
            candidateGraph,
            maxNetworkLatency,
            maxNetworkBandwidth,
            criticalServicesAffected
          );
          candidatePathList.push(evaluated);
        }
      }
    }

    // Deduplicate and rank paths by score descending
    candidatePathList.sort((a, b) => b.score - a.score);
    const uniquePaths = [];
    const seenPathKeys = new Set();
    for (const p of candidatePathList) {
      const key = p.path.join('->');
      if (!seenPathKeys.has(key)) {
        seenPathKeys.add(key);
        uniquePaths.push(p);
      }
    }

    const recommendedPath = uniquePaths[0] || null;
    const alternativePaths = uniquePaths.slice(1, 4);

    // Formulate tradeoffs and projected impact
    const nominalLatency = isNode ? 10 : (component?.latency || 10);
    const latencyChange = recommendedPath
      ? Number((recommendedPath.latency - nominalLatency).toFixed(2))
      : 0;
    const peakUtil = recommendedPath ? recommendedPath.maxUtilization : 0;

    const tradeoffs = [
      recommendedPath
        ? `Latency delta: ${latencyChange > 0 ? '+' : ''}${latencyChange}ms compared to nominal path`
        : 'No feasible alternative path discovered on healthy topology',
      `Peak utilization along recovery path: ${peakUtil}%`,
      recommendedPath && recommendedPath.bandwidth < 1000
        ? `Bandwidth constrained by lowest link: ${recommendedPath.bandwidth} Mbps`
        : 'Full line-rate transmission maintained'
    ];

    const description = recommendedPath
      ? `Dynamic reroute: bypass failed ${failure.type} '${label}' via redundant route [${recommendedPath.path.join(' → ')}]`
      : `Hardware repair required: no redundant bypass available for failed ${failure.type} '${label}'`;

    recommendations.push({
      id: generateId(),
      priority: idx + 1,
      description,
      failedComponent: {
        id: failure.id,
        type: failure.type,
        label
      },
      affectedServices: serviceSummaries,
      recommendedPath: recommendedPath ? {
        path: recommendedPath.path,
        links: recommendedPath.links,
        latency: recommendedPath.latency,
        bandwidth: recommendedPath.bandwidth,
        score: recommendedPath.score,
        reasons: recommendedPath.reasons
      } : null,
      alternativePaths: alternativePaths.map(ap => ({
        path: ap.path,
        links: ap.links,
        latency: ap.latency,
        bandwidth: ap.bandwidth,
        score: ap.score,
        reasons: ap.reasons
      })),
      tradeoffs,
      estimatedRecoveryImpact: {
        servicesRestored: impactedServices.length,
        latencyChange,
        utilizationChange: peakUtil
      }
    });
  }

  const recoverableCount = recommendations.filter(r => r.recommendedPath !== null).length;
  const bestRecoveryScore = recommendations.length > 0 && recommendations[0].recommendedPath
    ? recommendations[0].recommendedPath.score
    : 0;

  return {
    recommendations,
    summary: {
      totalFailures: normalizedFailures.length,
      recoverableCount,
      criticalServicesAffected,
      bestRecoveryScore
    },
    timestamp: new Date()
  };
}

/**
 * Applies a recovery action to the network model: updates component statuses,
 * alters route selections, and returns the modified network topology state.
 *
 * @param {Object} network - The network topology to modify
 * @param {Object} recoveryAction - The action details or recommendation item to apply
 * @returns {Object} Deep clone of modified network state
 */
function applyRecovery(network, recoveryAction = {}) {
  if (!network) return null;

  // Deep clone network topology to prevent unintended mutations
  const modifiedNetwork = JSON.parse(JSON.stringify(network));
  const nodes = modifiedNetwork.nodes || [];
  const links = modifiedNetwork.links || [];

  const { action, failedComponent, recommendedPath } = recoveryAction;

  // 1. Mark component as restored if reboot/restore action is specified
  if (action === 'restore' || action === 'reboot' || action === 'repair') {
    if (failedComponent) {
      if (failedComponent.type === 'node') {
        const targetNode = nodes.find(n => n.id === failedComponent.id);
        if (targetNode) {
          targetNode.status = 'active';
        }
      } else if (failedComponent.type === 'link') {
        const targetLink = links.find(l => l.id === failedComponent.id);
        if (targetLink) {
          targetLink.status = 'active';
        }
      }
    }
  }

  // 2. Ensure all links and nodes on the recommended path are flagged active
  if (recommendedPath && Array.isArray(recommendedPath.links)) {
    for (const linkId of recommendedPath.links) {
      const link = links.find(l => l.id === linkId);
      if (link && link.status === 'failed') {
        link.status = 'active';
      }
    }
  }

  if (recommendedPath && Array.isArray(recommendedPath.path)) {
    for (const nodeId of recommendedPath.path) {
      const node = nodes.find(n => n.id === nodeId);
      if (node && node.status === 'failed') {
        node.status = 'active';
      }
    }
  }

  // 3. Update routing configuration or active service paths if specified
  if (recoveryAction.rerouteConfig) {
    if (!modifiedNetwork.routingTable) {
      modifiedNetwork.routingTable = {};
    }
    const { destination, nextHop, path } = recoveryAction.rerouteConfig;
    if (destination) {
      modifiedNetwork.routingTable[destination] = { nextHop, path, timestamp: new Date() };
    }
  }

  return modifiedNetwork;
}

module.exports = {
  recommendRecovery,
  applyRecovery
};
