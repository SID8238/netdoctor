/**
 * NetDoctor Risk Scorer Service
 * Computes predictive risk scores (0-100) for network components (nodes and links)
 * based on failure histories, latency, packet loss, bandwidth utilization, and anomaly frequencies.
 */

const helpers = require('../utils/helpers');

const clamp = helpers.clamp || ((val, min, max) => Math.min(Math.max(val, min), max));

/**
 * Calculates predictive risk scores for all nodes and links in the network.
 *
 * @param {Object} network - The network topology data
 * @param {Array<Object>} [incidents=[]] - Historical incident records
 * @param {Array<Object>} [metrics=[]] - Historical metric samples or anomaly reports
 * @param {Object} [customWeights] - Optional custom factor weightings
 * @returns {Array<Object>} Array of risk score assessments per component
 */
function calculateRiskScores(network, incidents = [], metrics = [], customWeights = {}) {
  const scores = [];
  if (!network) return scores;

  const nodes = Array.isArray(network.nodes) ? network.nodes : [];
  const links = Array.isArray(network.links) ? network.links : [];

  // Default factor weight distribution
  const weights = {
    failureHistory: customWeights.failureHistory ?? 0.30,
    currentLatency: customWeights.currentLatency ?? 0.15,
    packetLoss: customWeights.packetLoss ?? 0.20,
    utilization: customWeights.utilization ?? 0.15,
    anomalyFrequency: customWeights.anomalyFrequency ?? 0.20
  };

  // Build incident failure count per component
  const failureCountMap = new Map();
  for (const inc of (incidents || [])) {
    const compId = inc.affectedComponent?.id || inc.componentId || inc.nodeId || inc.linkId || inc.targetId;
    if (compId) {
      failureCountMap.set(compId, (failureCountMap.get(compId) || 0) + 1);
    }
    if (Array.isArray(inc.affectedComponents)) {
      for (const item of inc.affectedComponents) {
        const id = item.id || item;
        if (id && id !== compId) {
          failureCountMap.set(id, (failureCountMap.get(id) || 0) + 1);
        }
      }
    }
  }

  // Determine maximum failure count across all components for normalization
  let maxFailures = 0;
  for (const count of failureCountMap.values()) {
    if (count > maxFailures) maxFailures = count;
  }

  // Pre-calculate adjacent links for nodes to derive node-level network metrics
  const nodeIncidentLinks = new Map();
  for (const node of nodes) {
    nodeIncidentLinks.set(node.id, []);
  }
  for (const link of links) {
    if (nodeIncidentLinks.has(link.source)) nodeIncidentLinks.get(link.source).push(link);
    if (nodeIncidentLinks.has(link.target)) nodeIncidentLinks.get(link.target).push(link);
  }

  // Count anomalies per component from metric samples
  const anomalyCountMap = new Map();
  const totalMetricSamples = Math.max(1, (metrics || []).length);
  for (const sample of (metrics || [])) {
    if (Array.isArray(sample.anomalies)) {
      for (const anom of sample.anomalies) {
        const compId = anom.affectedComponent?.id || anom.componentId;
        if (compId) {
          anomalyCountMap.set(compId, (anomalyCountMap.get(compId) || 0) + 1);
        }
      }
    }
    if (sample.affectedComponent?.id) {
      anomalyCountMap.set(sample.affectedComponent.id, (anomalyCountMap.get(sample.affectedComponent.id) || 0) + 1);
    }
  }

  /**
   * Evaluates trend for a component based on recent vs older metrics
   * @param {string} compId
   * @returns {'increasing' | 'stable' | 'decreasing'}
   */
  function determineTrend(compId) {
    if (!metrics || metrics.length < 4) return 'stable';
    const mid = Math.floor(metrics.length / 2);
    const olderSamples = metrics.slice(0, mid);
    const recentSamples = metrics.slice(mid);

    let olderIssues = 0;
    let recentIssues = 0;

    olderSamples.forEach(s => {
      if (s.affectedComponent?.id === compId || s.anomalies?.some(a => a.affectedComponent?.id === compId)) {
        olderIssues++;
      }
    });
    recentSamples.forEach(s => {
      if (s.affectedComponent?.id === compId || s.anomalies?.some(a => a.affectedComponent?.id === compId)) {
        recentIssues++;
      }
    });

    const olderRate = olderIssues / olderSamples.length;
    const recentRate = recentIssues / recentSamples.length;

    if (recentRate - olderRate > 0.1) return 'increasing';
    if (olderRate - recentRate > 0.1) return 'decreasing';
    return 'stable';
  }

  /**
   * Returns human-readable suggested remediation action
   * @param {number} score
   * @param {Object} factors
   * @param {'node' | 'link'} type
   * @returns {string}
   */
  function generateSuggestedAction(score, factors, type) {
    if (score >= 76) {
      return type === 'node'
        ? 'Critical risk: schedule urgent hardware replacement or transfer clinical services to secondary cluster.'
        : 'Critical risk: immediately isolate link and reroute mission-critical traffic through redundant core paths.';
    }

    // Identify highest contributing factor
    const entries = [
      { key: 'packetLoss', val: factors.packetLoss },
      { key: 'utilization', val: factors.utilization },
      { key: 'currentLatency', val: factors.currentLatency },
      { key: 'failureHistory', val: factors.failureHistory },
      { key: 'anomalyFrequency', val: factors.anomalyFrequency }
    ];
    entries.sort((a, b) => b.val - a.val);
    const highest = entries[0];

    if (highest.val > 0.4) {
      switch (highest.key) {
        case 'packetLoss':
          return 'Inspect physical transceivers and cables for interface CRC errors and dirty fiber connections.';
        case 'utilization':
          return 'Apply QoS bandwidth rate limiting or balance traffic load across underutilized link segments.';
        case 'currentLatency':
          return 'Investigate queue depth and transmission delays; optimize routing path hops.';
        case 'failureHistory':
          return 'Component has recurring failure history; schedule preventative maintenance replacement.';
        case 'anomalyFrequency':
          return 'Telemetry instability detected; review system audit logs and firmware stability.';
      }
    }

    if (score >= 51) {
      return 'Elevated risk: increase telemetry polling frequency and prepare contingency backup.';
    }
    if (score >= 26) {
      return 'Moderate risk: maintain standard operational monitoring and log inspection.';
    }
    return 'Normal operations: routine health checks active.';
  }

  // 1. Process Nodes
  for (const node of nodes) {
    const adjLinks = nodeIncidentLinks.get(node.id) || [];

    // Failure history factor (0-1)
    const failures = failureCountMap.get(node.id) || 0;
    const failureHistory = maxFailures > 0 ? failures / maxFailures : 0;

    // Current latency factor (0-1): average of adjacent links / 100ms
    let avgLatency = 0;
    if (adjLinks.length > 0) {
      avgLatency = adjLinks.reduce((sum, l) => sum + (l.latency || 0), 0) / adjLinks.length;
    }
    const currentLatency = clamp(avgLatency / 100, 0, 1);

    // Packet loss factor (0-1): average of adjacent links
    let avgLoss = 0;
    if (adjLinks.length > 0) {
      avgLoss = adjLinks.reduce((sum, l) => sum + (l.packetLoss || 0), 0) / adjLinks.length;
    }
    const packetLoss = clamp(avgLoss / 100, 0, 1);

    // Utilization factor (0-1): node CPU/memory utilization or adjacent links
    let utilVal = typeof node.utilization === 'number'
      ? node.utilization
      : (typeof node.cpuUtilization === 'number'
        ? node.cpuUtilization
        : (adjLinks.length > 0
          ? adjLinks.reduce((sum, l) => sum + (l.utilization || 0), 0) / adjLinks.length
          : 0));
    const utilization = clamp(utilVal / 100, 0, 1);

    // Anomaly frequency factor (0-1)
    const anomalies = anomalyCountMap.get(node.id) || 0;
    const anomalyFrequency = clamp(anomalies / totalMetricSamples, 0, 1);

    // Weighted sum (0-100)
    const weightedSum = (
      weights.failureHistory * failureHistory +
      weights.currentLatency * currentLatency +
      weights.packetLoss * packetLoss +
      weights.utilization * utilization +
      weights.anomalyFrequency * anomalyFrequency
    );

    const score = Math.round(clamp(weightedSum * 100, 0, 100));

    let category = 'low';
    if (score > 75) category = 'critical';
    else if (score > 50) category = 'high';
    else if (score > 25) category = 'moderate';

    const factorDetails = {
      failureHistory: Number(failureHistory.toFixed(3)),
      currentLatency: Number(currentLatency.toFixed(3)),
      packetLoss: Number(packetLoss.toFixed(3)),
      utilization: Number(utilization.toFixed(3)),
      anomalyFrequency: Number(anomalyFrequency.toFixed(3))
    };

    scores.push({
      componentId: node.id,
      componentType: 'node',
      componentLabel: node.label || node.name || node.id,
      score,
      category,
      factors: factorDetails,
      trend: determineTrend(node.id),
      suggestedAction: generateSuggestedAction(score, factorDetails, 'node'),
      timestamp: new Date()
    });
  }

  // 2. Process Links
  for (const link of links) {
    // Failure history factor (0-1)
    const failures = failureCountMap.get(link.id) || 0;
    const failureHistory = maxFailures > 0 ? failures / maxFailures : 0;

    // Current latency factor (0-1): latency / 100ms
    const currentLatency = clamp((link.latency || 0) / 100, 0, 1);

    // Packet loss factor (0-1): packetLoss / 100
    const packetLoss = clamp((link.packetLoss || 0) / 100, 0, 1);

    // Utilization factor (0-1): utilization / 100
    const utilization = clamp((link.utilization || 0) / 100, 0, 1);

    // Anomaly frequency factor (0-1)
    const anomalies = anomalyCountMap.get(link.id) || 0;
    const anomalyFrequency = clamp(anomalies / totalMetricSamples, 0, 1);

    // Weighted sum
    const weightedSum = (
      weights.failureHistory * failureHistory +
      weights.currentLatency * currentLatency +
      weights.packetLoss * packetLoss +
      weights.utilization * utilization +
      weights.anomalyFrequency * anomalyFrequency
    );

    const score = Math.round(clamp(weightedSum * 100, 0, 100));

    let category = 'low';
    if (score > 75) category = 'critical';
    else if (score > 50) category = 'high';
    else if (score > 25) category = 'moderate';

    const factorDetails = {
      failureHistory: Number(failureHistory.toFixed(3)),
      currentLatency: Number(currentLatency.toFixed(3)),
      packetLoss: Number(packetLoss.toFixed(3)),
      utilization: Number(utilization.toFixed(3)),
      anomalyFrequency: Number(anomalyFrequency.toFixed(3))
    };

    scores.push({
      componentId: link.id,
      componentType: 'link',
      componentLabel: `${link.source} <-> ${link.target}`,
      score,
      category,
      factors: factorDetails,
      trend: determineTrend(link.id),
      suggestedAction: generateSuggestedAction(score, factorDetails, 'link'),
      timestamp: new Date()
    });
  }

  return scores;
}

module.exports = {
  calculateRiskScores
};
