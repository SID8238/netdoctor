/**
 * NetDoctor Simulation Engine Service
 * Handles single packet routing simulation, aggregate traffic load simulation,
 * and comprehensive network health scoring.
 */

const { buildGraph, clamp } = require('../utils/helpers');
const { dijkstra } = require('../algorithms/dijkstra');
const { isConnected, findConnectedComponents } = require('../algorithms/bfs');

/**
 * Simulates the transmission of a single network packet from source to destination.
 * Evaluates path discovery, hop-by-hop latency with congestion penalties, transmission delays,
 * TTL expiration, and protocol-specific packet loss behaviors (TCP retransmission vs. UDP drop).
 *
 * @param {Object} network - The network topology data or graph
 * @param {Object} options - Packet simulation options
 * @param {string} options.sourceId - Source node ID
 * @param {string} options.destinationId - Destination node ID
 * @param {string} [options.protocol='TCP'] - Transport protocol ('TCP' | 'UDP')
 * @param {number} [options.size=1500] - Packet size in bytes
 * @param {number} [options.ttl=64] - Time to live (hop limit)
 * @param {string} [options.priority='normal'] - Traffic priority level
 * @returns {Object} Simulation outcome including route, hops, latency, and delivery status
 */
function simulatePacket(network, options = {}) {
  const {
    sourceId,
    destinationId,
    protocol = 'TCP',
    size = 1500,
    ttl = 64,
    priority = 'normal'
  } = options;

  if (!sourceId || !destinationId) {
    return {
      delivered: false,
      reason: 'Source and destination IDs must be provided',
      sourceId,
      destinationId,
      protocol,
      size,
      route: [],
      links: [],
      hops: [],
      totalLatency: 0,
      totalHops: 0,
      ttlRemaining: ttl,
      packetLoss: false,
      retransmissions: 0,
      timestamp: new Date()
    };
  }

  // 1. Build or retrieve graph representation
  const graph = (network && network.adjacency instanceof Map) ? network : buildGraph(network);

  // Source equals destination check
  if (sourceId === destinationId) {
    return {
      delivered: true,
      reason: null,
      sourceId,
      destinationId,
      protocol,
      size,
      route: [sourceId],
      links: [],
      hops: [],
      totalLatency: 0,
      totalHops: 0,
      ttlRemaining: ttl,
      packetLoss: false,
      retransmissions: 0,
      timestamp: new Date()
    };
  }

  // 2. Find route using Dijkstra algorithm
  let dijkstraResult;
  try {
    dijkstraResult = dijkstra(graph, sourceId, destinationId);
  } catch (err) {
    dijkstraResult = null;
  }

  let route = [];
  if (Array.isArray(dijkstraResult)) {
    route = dijkstraResult;
  } else if (dijkstraResult && Array.isArray(dijkstraResult.path)) {
    route = dijkstraResult.path;
  }

  // 3. If no route found, return immediately
  if (!route || route.length < 2 || route[0] !== sourceId || route[route.length - 1] !== destinationId) {
    return {
      delivered: false,
      reason: 'No path to destination',
      sourceId,
      destinationId,
      protocol,
      size,
      route: [],
      links: [],
      hops: [],
      totalLatency: 0,
      totalHops: 0,
      ttlRemaining: ttl,
      packetLoss: false,
      retransmissions: 0,
      timestamp: new Date()
    };
  }

  // 4. Walk the route hop by hop
  let currentTTL = ttl;
  let cumulativeLatency = 0;
  const hops = [];
  const linkIds = [];
  let packetLoss = false;
  let retransmissions = 0;
  let delivered = true;
  let reason = null;

  for (let i = 0; i < route.length - 1; i++) {
    const from = route[i];
    const to = route[i + 1];

    currentTTL--;
    if (currentTTL <= 0) {
      delivered = false;
      reason = 'TTL expired';
      break;
    }

    // Find link details from graph adjacency list
    const edges = graph.adjacency.get(from) || [];
    const edge = edges.find(e => e.neighborId === to);

    const linkId = edge ? edge.linkId : `link-${from}-${to}`;
    if (linkId) linkIds.push(linkId);

    const baseLatency = edge && typeof edge.latency === 'number' ? edge.latency : 5;
    const utilization = edge && typeof edge.utilization === 'number' ? edge.utilization : 0;
    const packetLossRate = edge && typeof edge.packetLoss === 'number' ? edge.packetLoss : 0;
    const bandwidth = edge && typeof edge.bandwidth === 'number' ? edge.bandwidth : 100; // Mbps

    // Per-hop latency: link.latency * (1 + link.utilization/100 * 0.5) (congestion penalty)
    const congestionPenalty = baseLatency * (1 + (utilization / 100) * 0.5);

    // Bandwidth transmission delay: size * 8 / (link.bandwidth * 1e6) * 1000 in ms
    // size (bytes) * 8 (bits) / (bandwidth in Mbps * 1e6 bps) * 1000 ms/sec
    const transmissionDelayMs = bandwidth > 0 ? ((size * 8) / (bandwidth * 1e6)) * 1000 : 0;
    const hopLatency = Number((congestionPenalty + transmissionDelayMs).toFixed(3));

    // Packet loss probability simulation per hop: link.packetLoss / 100
    const dropProbability = Math.max(0, Math.min(1, packetLossRate / 100));
    const isDropped = Math.random() < dropProbability;

    let hopStatus = 'success';

    if (isDropped) {
      packetLoss = true;
      if (protocol.toUpperCase() === 'TCP') {
        // TCP: retransmission penalty (retransmission retry delay: hop latency * 2)
        retransmissions++;
        hopStatus = 'retransmitted';
        const retryPenalty = Number((hopLatency * 2).toFixed(3));
        const totalHopTime = Number((hopLatency + retryPenalty).toFixed(3));
        cumulativeLatency = Number((cumulativeLatency + totalHopTime).toFixed(3));

        hops.push({
          from,
          to,
          linkId,
          latency: totalHopTime,
          cumulativeLatency,
          ttl: currentTTL,
          status: hopStatus
        });
      } else {
        // UDP: packet is dropped permanently
        hopStatus = 'dropped';
        delivered = false;
        reason = 'Packet dropped due to link packet loss (UDP)';
        cumulativeLatency = Number((cumulativeLatency + hopLatency).toFixed(3));

        hops.push({
          from,
          to,
          linkId,
          latency: hopLatency,
          cumulativeLatency,
          ttl: currentTTL,
          status: hopStatus
        });
        break; // Stop transmission on UDP drop
      }
    } else {
      cumulativeLatency = Number((cumulativeLatency + hopLatency).toFixed(3));
      hops.push({
        from,
        to,
        linkId,
        latency: hopLatency,
        cumulativeLatency,
        ttl: currentTTL,
        status: hopStatus
      });
    }
  }

  return {
    delivered,
    reason,
    sourceId,
    destinationId,
    protocol,
    size,
    route,
    links: linkIds,
    hops,
    totalLatency: Number(cumulativeLatency.toFixed(3)),
    totalHops: hops.length,
    ttlRemaining: currentTTL,
    packetLoss,
    retransmissions,
    timestamp: new Date()
  };
}

/**
 * Simulates aggregate network traffic based on an array of packet configurations.
 * Evaluates overall delivery rates, latencies, protocol breakdowns, and link utilization impact.
 *
 * @param {Object} network - The network topology data or graph
 * @param {Object} trafficConfig - Configuration of packets to simulate
 * @param {Array<Object>} trafficConfig.packets - Array of packet specifications
 * @returns {Object} Aggregated traffic simulation results
 */
function simulateTraffic(network, trafficConfig = {}) {
  const packetSpecs = trafficConfig.packets || [];
  const results = [];
  const linkTrafficMap = new Map();

  // Initialize link traffic tracking for all links in the network
  if (network && Array.isArray(network.links)) {
    for (const link of network.links) {
      linkTrafficMap.set(link.id, {
        baseUtilization: link.utilization || 0,
        bandwidth: link.bandwidth || 100, // Mbps
        bytesTransferred: 0
      });
    }
  }

  // Execute simulation for each packet specification
  for (const spec of packetSpecs) {
    const count = Math.max(1, spec.count || 1);
    for (let i = 0; i < count; i++) {
      const packetResult = simulatePacket(network, {
        sourceId: spec.sourceId,
        destinationId: spec.destinationId,
        protocol: spec.protocol || 'TCP',
        size: spec.size || 1500,
        ttl: spec.ttl || 64,
        priority: spec.priority || 'normal'
      });

      results.push(packetResult);

      // Accumulate byte traffic on traversed links
      if (Array.isArray(packetResult.links)) {
        for (const linkId of packetResult.links) {
          if (!linkTrafficMap.has(linkId)) {
            linkTrafficMap.set(linkId, {
              baseUtilization: 0,
              bandwidth: 100,
              bytesTransferred: 0
            });
          }
          const linkData = linkTrafficMap.get(linkId);
          linkData.bytesTransferred += (packetResult.size || 1500);
        }
      }
    }
  }

  const totalPackets = results.length;
  const deliveredResults = results.filter(r => r.delivered);
  const delivered = deliveredResults.length;
  const lost = totalPackets - delivered;

  const latencies = deliveredResults.map(r => r.totalLatency);
  const avgLatency = latencies.length > 0
    ? Number((latencies.reduce((a, b) => a + b, 0) / latencies.length).toFixed(2))
    : 0;
  const maxLatency = latencies.length > 0 ? Number(Math.max(...latencies).toFixed(2)) : 0;
  const minLatency = latencies.length > 0 ? Number(Math.min(...latencies).toFixed(2)) : 0;

  const packetDeliveryRate = totalPackets > 0
    ? Number(((delivered / totalPackets) * 100).toFixed(2))
    : 100;
  const packetLossRate = totalPackets > 0
    ? Number(((lost / totalPackets) * 100).toFixed(2))
    : 0;

  // Breakdown by protocol
  const byProtocol = {};
  ['TCP', 'UDP'].forEach(proto => {
    const protoResults = results.filter(r => (r.protocol || '').toUpperCase() === proto);
    const protoDelivered = protoResults.filter(r => r.delivered);
    const protoLatencies = protoDelivered.map(r => r.totalLatency);

    byProtocol[proto] = {
      total: protoResults.length,
      delivered: protoDelivered.length,
      lost: protoResults.length - protoDelivered.length,
      avgLatency: protoLatencies.length > 0
        ? Number((protoLatencies.reduce((a, b) => a + b, 0) / protoLatencies.length).toFixed(2))
        : 0,
      deliveryRate: protoResults.length > 0
        ? Number(((protoDelivered.length / protoResults.length) * 100).toFixed(2))
        : 0
    };
  });

  // Calculate simulated link utilization
  const linkUtilization = {};
  for (const [linkId, data] of linkTrafficMap.entries()) {
    // Convert transferred bytes to Mbps over 1-second reference window, add to base utilization
    const additionalUtil = data.bandwidth > 0
      ? ((data.bytesTransferred * 8) / (data.bandwidth * 1e6)) * 100
      : 0;
    const totalUtil = Math.min(100, Math.max(0, data.baseUtilization + additionalUtil));
    linkUtilization[linkId] = Number(totalUtil.toFixed(2));
  }

  return {
    totalPackets,
    delivered,
    lost,
    avgLatency,
    maxLatency,
    minLatency,
    packetDeliveryRate,
    packetLossRate,
    byProtocol,
    results,
    linkUtilization,
    timestamp: new Date()
  };
}

/**
 * Computes an overall network health score (0-100) based on availability, link health,
 * graph connectivity, average utilization, and packet loss metrics.
 *
 * @param {Object} network - The network topology data
 * @returns {Object} Network health score and metric breakdown
 */
function calculateNetworkHealth(network) {
  if (!network) {
    return {
      score: 0,
      breakdown: { availability: 0, linkHealth: 0, connectivity: 0, utilization: 0, packetLoss: 0 },
      details: {}
    };
  }

  const nodes = Array.isArray(network.nodes) ? network.nodes : [];
  const links = Array.isArray(network.links) ? network.links : [];

  const totalNodes = nodes.length;
  const totalLinks = links.length;

  // 1. Device availability: (active / total) * 40 points
  const activeNodes = nodes.filter(n => n.status === 'active' || (!n.status && n.status !== 'failed')).length;
  const availabilityScore = totalNodes > 0 ? (activeNodes / totalNodes) * 40 : 40;

  // 2. Link health: (active links / total links) * 20 points
  const activeLinks = links.filter(l => l.status === 'active' || (!l.status && l.status !== 'failed')).length;
  const linkHealthScore = totalLinks > 0 ? (activeLinks / totalLinks) * 20 : 20;

  // 3. Connectivity: fully connected = 20 points, else proportional
  let connectivityScore = 20;
  let connectedComponentsCount = 1;
  let largestComponentSize = totalNodes;

  if (totalNodes > 0) {
    try {
      const graph = (network && network.adjacency instanceof Map) ? network : buildGraph(network);
      if (typeof findConnectedComponents === 'function') {
        const components = findConnectedComponents(graph);
        connectedComponentsCount = components.length;
        if (connectedComponentsCount > 1) {
          largestComponentSize = Math.max(...components.map(c => c.length));
          connectivityScore = (largestComponentSize / totalNodes) * 20;
        } else if (connectedComponentsCount === 1) {
          connectivityScore = 20;
        } else {
          connectivityScore = 0;
        }
      } else if (typeof isConnected === 'function') {
        connectivityScore = isConnected(graph) ? 20 : 10;
      }
    } catch (err) {
      connectivityScore = 15; // Safe fallback on error
    }
  }

  // 4. Average utilization: (1 - avg_util/100) * 10 points
  let avgUtilization = 0;
  if (totalLinks > 0) {
    const sumUtil = links.reduce((sum, l) => sum + (typeof l.utilization === 'number' ? l.utilization : 0), 0);
    avgUtilization = sumUtil / totalLinks;
  }
  const safeAvgUtil = Math.max(0, Math.min(100, avgUtilization));
  const utilizationScore = (1 - safeAvgUtil / 100) * 10;

  // 5. Packet loss penalty: (1 - avg_packet_loss/100) * 10 points
  let avgPacketLoss = 0;
  if (totalLinks > 0) {
    const sumLoss = links.reduce((sum, l) => sum + (typeof l.packetLoss === 'number' ? l.packetLoss : 0), 0);
    avgPacketLoss = sumLoss / totalLinks;
  }
  const safeAvgLoss = Math.max(0, Math.min(100, avgPacketLoss));
  const packetLossScore = (1 - safeAvgLoss / 100) * 10;

  // Total score calculation
  const totalScore = clamp
    ? clamp(availabilityScore + linkHealthScore + connectivityScore + utilizationScore + packetLossScore, 0, 100)
    : Math.min(100, Math.max(0, availabilityScore + linkHealthScore + connectivityScore + utilizationScore + packetLossScore));

  return {
    score: Number(totalScore.toFixed(1)),
    breakdown: {
      availability: Number(availabilityScore.toFixed(2)),
      linkHealth: Number(linkHealthScore.toFixed(2)),
      connectivity: Number(connectivityScore.toFixed(2)),
      utilization: Number(utilizationScore.toFixed(2)),
      packetLoss: Number(packetLossScore.toFixed(2))
    },
    details: {
      totalNodes,
      activeNodes,
      totalLinks,
      activeLinks,
      avgUtilization: Number(safeAvgUtil.toFixed(2)),
      avgPacketLoss: Number(safeAvgLoss.toFixed(2)),
      connectedComponentsCount,
      largestComponentSize
    }
  };
}

module.exports = {
  simulatePacket,
  simulateTraffic,
  calculateNetworkHealth
};
