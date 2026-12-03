/**
 * NetDoctor QoS Engine Service
 * Simulates differentiated Quality of Service (QoS) traffic prioritization,
 * dynamic link bandwidth reservations, congestion queue delays, and starvation packet drops.
 */

const { buildGraph } = require('../utils/helpers');
const { dijkstra } = require('../algorithms/dijkstra');

/**
 * Priority rank map: Lower number denotes higher QoS transmission priority.
 */
const PRIORITY_RANKS = {
  critical: 1,
  high: 2,
  medium: 3,
  normal: 3,
  low: 4
};

/**
 * Simulates QoS-aware multi-demand traffic routing.
 * Prioritizes high-criticality traffic (e.g. ICU telemetry, surgical feeds),
 * penalizes lower priority traffic with queuing delays under congestion,
 * and sheds/drops lowest priority traffic during link saturation.
 *
 * @param {Object} network - The network topology data
 * @param {Array<Object>} trafficDemands - Array of traffic demands
 * @param {string} trafficDemands[].sourceId - Originating node ID
 * @param {string} trafficDemands[].destinationId - Target node ID
 * @param {string} [trafficDemands[].priority='medium'] - Traffic priority ('critical'|'high'|'medium'|'low')
 * @param {number} [trafficDemands[].bandwidthRequired=10] - Bandwidth demand in Mbps
 * @param {string} [trafficDemands[].protocol='TCP'] - Transport protocol
 * @returns {Object} Per-demand outcomes, link utilization breakdown, and aggregate summary
 */
function simulateQoSTraffic(network, trafficDemands = []) {
  if (!network) {
    return {
      results: [],
      linkUtilization: {},
      summary: { totalDemands: 0, delivered: 0, dropped: 0, avgLatency: 0, byPriority: {} },
      timestamp: new Date()
    };
  }

  const links = Array.isArray(network.links) ? network.links : [];
  const graph = (network && network.adjacency instanceof Map) ? network : buildGraph(network);

  // Initialize per-link allocation tracking
  const linkStateMap = new Map();
  for (const link of links) {
    linkStateMap.set(link.id, {
      capacity: typeof link.bandwidth === 'number' && link.bandwidth > 0 ? link.bandwidth : 100, // Mbps
      allocatedTotal: 0,
      baseLatency: typeof link.latency === 'number' ? link.latency : 5,
      baseUtilization: typeof link.utilization === 'number' ? link.utilization : 0,
      byPriority: { critical: 0, high: 0, medium: 0, low: 0 }
    });
  }

  // 1. Sort demands by priority (critical first)
  const sortedDemands = [...trafficDemands].map((d, index) => {
    const rawPriority = (d.priority || 'medium').toString().toLowerCase();
    const priority = ['critical', 'high', 'medium', 'low'].includes(rawPriority)
      ? rawPriority
      : (rawPriority === 'normal' ? 'medium' : 'low');
    const rank = PRIORITY_RANKS[priority] || 3;
    return {
      ...d,
      priority,
      rank,
      bandwidthRequired: typeof d.bandwidthRequired === 'number' ? d.bandwidthRequired : 10,
      protocol: d.protocol || 'TCP',
      originalIndex: index
    };
  }).sort((a, b) => {
    if (a.rank !== b.rank) return a.rank - b.rank;
    return (b.bandwidthRequired || 0) - (a.bandwidthRequired || 0);
  });

  const demandResults = [];

  // 2. Process each demand sequentially according to priority
  for (const demand of sortedDemands) {
    const { sourceId, destinationId, priority, bandwidthRequired } = demand;

    // Find path using Dijkstra
    let dijkstraResult = null;
    try {
      dijkstraResult = dijkstra(graph, sourceId, destinationId);
    } catch (e) {
      dijkstraResult = null;
    }

    let route = [];
    if (Array.isArray(dijkstraResult)) {
      route = dijkstraResult;
    } else if (dijkstraResult && Array.isArray(dijkstraResult.path)) {
      route = dijkstraResult.path;
    }

    if (!route || route.length < 2 || route[0] !== sourceId || route[route.length - 1] !== destinationId) {
      demandResults.push({
        demand: {
          sourceId,
          destinationId,
          priority,
          bandwidthRequired,
          protocol: demand.protocol
        },
        path: route,
        delivered: false,
        latency: 0,
        effectiveBandwidth: 0,
        queueDelay: 0,
        dropped: true,
        reason: 'No path to destination'
      });
      continue;
    }

    // Inspect links along route
    const pathLinks = [];
    let bottleneckOverloadRatio = 1.0;
    let anyExceedsCapacity = false;

    for (let i = 0; i < route.length - 1; i++) {
      const from = route[i];
      const to = route[i + 1];

      const edges = graph.adjacency.get(from) || [];
      const edge = edges.find(e => e.neighborId === to);
      const linkId = edge ? edge.linkId : null;

      let linkState = linkId ? linkStateMap.get(linkId) : null;
      if (!linkState && linkId) {
        linkState = {
          capacity: edge?.bandwidth || 100,
          allocatedTotal: 0,
          baseLatency: edge?.latency || 5,
          baseUtilization: edge?.utilization || 0,
          byPriority: { critical: 0, high: 0, medium: 0, low: 0 }
        };
        linkStateMap.set(linkId, linkState);
      }

      if (linkState) {
        pathLinks.push({ linkId, state: linkState, edge });
        const projectedLoad = linkState.allocatedTotal + bandwidthRequired;
        if (projectedLoad > linkState.capacity) {
          anyExceedsCapacity = true;
          const ratio = projectedLoad / linkState.capacity;
          if (ratio > bottleneckOverloadRatio) bottleneckOverloadRatio = ratio;
        }
      }
    }

    // 4. Capacity and QoS Policy Enforcement
    if (anyExceedsCapacity && priority === 'low') {
      // Lowest priority traffic dropped when link capacity exceeded
      demandResults.push({
        demand: {
          sourceId,
          destinationId,
          priority,
          bandwidthRequired,
          protocol: demand.protocol
        },
        path: route,
        delivered: false,
        latency: 0,
        effectiveBandwidth: 0,
        queueDelay: 0,
        dropped: true,
        reason: 'Link capacity exceeded for lowest-priority traffic (QoS drop)'
      });
      continue;
    }

    // Compute hop latencies and queuing penalties
    let totalLatency = 0;
    let totalQueueDelay = 0;

    for (const item of pathLinks) {
      const { state, edge } = item;
      const baseLat = edge && typeof edge.latency === 'number' ? edge.latency : state.baseLatency;
      const projectedTotal = state.allocatedTotal + bandwidthRequired;
      const oversubscription = Math.max(1, projectedTotal / state.capacity);

      // Priority latency penalty weighting:
      // Critical traffic experiences minimal queuing buffer delay
      // Lower priority traffic absorbs escalating buffer delays
      let priorityPenaltyMultiplier = 0.2;
      if (priority === 'high') priorityPenaltyMultiplier = 1.0;
      else if (priority === 'medium') priorityPenaltyMultiplier = 2.5;
      else if (priority === 'low') priorityPenaltyMultiplier = 4.0;

      const hopQueueDelay = (oversubscription > 1)
        ? baseLat * (oversubscription - 1) * priorityPenaltyMultiplier * 5
        : 0;

      totalQueueDelay += hopQueueDelay;
      totalLatency += baseLat + hopQueueDelay;

      // Allocate bandwidth
      state.allocatedTotal += bandwidthRequired;
      state.byPriority[priority] += bandwidthRequired;
    }

    // Effective bandwidth calculation under congestion
    let effectiveBandwidth = bandwidthRequired;
    if (bottleneckOverloadRatio > 1) {
      if (priority === 'critical') {
        effectiveBandwidth = bandwidthRequired; // Full reservation
      } else if (priority === 'high') {
        effectiveBandwidth = Number((bandwidthRequired * Math.max(0.75, 1 / bottleneckOverloadRatio)).toFixed(2));
      } else {
        effectiveBandwidth = Number((bandwidthRequired * (1 / bottleneckOverloadRatio)).toFixed(2));
      }
    }

    demandResults.push({
      demand: {
        sourceId,
        destinationId,
        priority,
        bandwidthRequired,
        protocol: demand.protocol
      },
      path: route,
      delivered: true,
      latency: Number(totalLatency.toFixed(2)),
      effectiveBandwidth,
      queueDelay: Number(totalQueueDelay.toFixed(2)),
      dropped: false,
      reason: null
    });
  }

  // Restore original ordering
  demandResults.sort((a, b) => a.demand.originalIndex - b.demand.originalIndex);

  // 5. Aggregate Per-Link Utilization Metrics
  const linkUtilization = {};
  for (const [linkId, state] of linkStateMap.entries()) {
    const cap = state.capacity;
    const totalAlloc = state.allocatedTotal;
    const totalPercentage = cap > 0 ? Number(((totalAlloc / cap) * 100).toFixed(2)) : 0;

    const byPriorityPercentages = {};
    for (const p of ['critical', 'high', 'medium', 'low']) {
      const pAlloc = state.byPriority[p] || 0;
      byPriorityPercentages[p] = cap > 0 ? Number(((pAlloc / cap) * 100).toFixed(2)) : 0;
    }

    linkUtilization[linkId] = {
      total: totalPercentage,
      byPriority: byPriorityPercentages
    };
  }

  // 6. Overall QoS summary metrics
  const totalDemands = demandResults.length;
  const deliveredList = demandResults.filter(r => r.delivered);
  const droppedList = demandResults.filter(r => r.dropped);
  const delivered = deliveredList.length;
  const dropped = droppedList.length;

  const latencies = deliveredList.map(r => r.latency);
  const avgLatency = latencies.length > 0
    ? Number((latencies.reduce((sum, v) => sum + v, 0) / latencies.length).toFixed(2))
    : 0;

  const byPrioritySummary = {};
  for (const p of ['critical', 'high', 'medium', 'low']) {
    const pResults = demandResults.filter(r => r.demand.priority === p);
    const pDelivered = pResults.filter(r => r.delivered);
    const pDropped = pResults.filter(r => r.dropped);
    const pLatencies = pDelivered.map(r => r.latency);

    byPrioritySummary[p] = {
      total: pResults.length,
      delivered: pDelivered.length,
      dropped: pDropped.length,
      avgLatency: pLatencies.length > 0
        ? Number((pLatencies.reduce((s, v) => s + v, 0) / pLatencies.length).toFixed(2))
        : 0
    };
  }

  return {
    results: demandResults,
    linkUtilization,
    summary: {
      totalDemands,
      delivered,
      dropped,
      avgLatency,
      byPriority: byPrioritySummary
    },
    timestamp: new Date()
  };
}

module.exports = {
  simulateQoSTraffic
};
