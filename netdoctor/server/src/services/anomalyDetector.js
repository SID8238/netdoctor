/**
 * NetDoctor Anomaly Detector Service
 * Performs statistical anomaly detection using historical metric baselines,
 * standard deviations, z-score calculations, and static/dynamic threshold evaluations.
 */

const helpers = require('../utils/helpers');

const generateId = helpers.generateId || (() => `anomaly-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`);
const mean = helpers.mean;
const stdDev = helpers.stdDev;
const zScore = helpers.zScore;

/**
 * Calculates mean of an array of numbers with fallback safety.
 * @param {Array<number>} arr
 * @returns {number}
 */
function safeMean(arr) {
  if (!Array.isArray(arr) || arr.length === 0) return 0;
  if (typeof mean === 'function') {
    try {
      const result = mean(arr);
      if (!isNaN(result)) return result;
    } catch (e) {
      // Fallback
    }
  }
  const sum = arr.reduce((acc, val) => acc + (typeof val === 'number' ? val : 0), 0);
  return sum / arr.length;
}

/**
 * Calculates standard deviation of an array of numbers with fallback safety.
 * @param {Array<number>} arr
 * @returns {number}
 */
function safeStdDev(arr) {
  if (!Array.isArray(arr) || arr.length <= 1) return 0;
  if (typeof stdDev === 'function') {
    try {
      const result = stdDev(arr);
      if (!isNaN(result)) return result;
    } catch (e) {
      // Fallback
    }
  }
  const avg = safeMean(arr);
  const sumSquares = arr.reduce((acc, val) => acc + Math.pow((val - avg), 2), 0);
  return Math.sqrt(sumSquares / arr.length);
}

/**
 * Computes standard z-score with safe handling of zero variance.
 * @param {number} val
 * @param {number} avg
 * @param {number} std
 * @returns {number}
 */
function safeZScore(val, avg, std) {
  if (typeof zScore === 'function') {
    try {
      const result = zScore(val, avg, std);
      if (!isNaN(result)) return result;
    } catch (e) {
      // Fallback
    }
  }
  if (std === 0) return 0;
  return (val - avg) / std;
}

/**
 * Evaluates network and link-level performance against historical baseline metrics
 * to detect statistical and threshold-based anomalies.
 *
 * @param {Object} network - Current network topology state
 * @param {Array<Object>} [historicalMetrics=[]] - Chronologically sorted array of MetricSample documents
 * @returns {Array<Object>} List of detected anomalies
 */
function detectAnomalies(network, historicalMetrics = []) {
  const anomalies = [];
  if (!network) return anomalies;

  const links = Array.isArray(network.links) ? network.links : [];
  const networkComponent = {
    id: network.id || 'network-root',
    type: 'network',
    label: network.name || 'Hospital Network Core'
  };

  // Compute current network-wide metrics from active links
  const totalLinks = links.length;
  let currentAvgLatency = 0;
  let currentPacketLossRate = 0;
  let currentAvgUtilization = 0;

  if (totalLinks > 0) {
    const sumLatency = links.reduce((s, l) => s + (typeof l.latency === 'number' ? l.latency : 0), 0);
    const sumLoss = links.reduce((s, l) => s + (typeof l.packetLoss === 'number' ? l.packetLoss : 0), 0);
    const sumUtil = links.reduce((s, l) => s + (typeof l.utilization === 'number' ? l.utilization : 0), 0);

    currentAvgLatency = Number((sumLatency / totalLinks).toFixed(2));
    currentPacketLossRate = Number((sumLoss / totalLinks).toFixed(2));
    currentAvgUtilization = Number((sumUtil / totalLinks).toFixed(2));
  }

  // Define network-wide metric specifications
  const metricConfigs = [
    {
      key: 'avgLatency',
      name: 'Average Network Latency',
      currentValue: currentAvgLatency,
      fixedThreshold: 100, // ms
      unit: 'ms',
      extractor: (m) => m.avgLatency ?? m.metrics?.avgLatency ?? m.latency
    },
    {
      key: 'packetLossRate',
      name: 'Network Packet Loss Rate',
      currentValue: currentPacketLossRate,
      fixedThreshold: 10, // %
      unit: '%',
      extractor: (m) => m.packetLossRate ?? m.metrics?.packetLossRate ?? m.packetLoss
    },
    {
      key: 'avgUtilization',
      name: 'Average Link Utilization',
      currentValue: currentAvgUtilization,
      fixedThreshold: 90, // %
      unit: '%',
      extractor: (m) => m.avgUtilization ?? m.metrics?.avgUtilization ?? m.utilization
    }
  ];

  // Evaluate each network-wide metric
  for (const config of metricConfigs) {
    const historicalValues = (historicalMetrics || [])
      .map(config.extractor)
      .filter(v => typeof v === 'number' && !isNaN(v));

    if (historicalValues.length < 5) {
      // 1. Fewer than 5 samples: Use fixed static thresholds
      if (config.currentValue > config.fixedThreshold) {
        const severity = config.currentValue > config.fixedThreshold * 1.5 ? 'critical' : 'high';
        anomalies.push({
          id: generateId(),
          type: 'network',
          severity,
          metric: config.key,
          observedValue: config.currentValue,
          baselineValue: historicalValues.length > 0 ? Number(safeMean(historicalValues).toFixed(2)) : config.fixedThreshold,
          threshold: config.fixedThreshold,
          zScore: null,
          affectedComponent: networkComponent,
          reason: `${config.name} (${config.currentValue}${config.unit}) exceeded static threshold (${config.fixedThreshold}${config.unit}) with limited historical data (< 5 samples).`,
          timestamp: new Date()
        });
      }
    } else {
      // 2. 5 or more samples: Compute mean, stdDev, and z-score
      const avg = safeMean(historicalValues);
      const std = safeStdDev(historicalValues);

      if (std === 0) {
        // Zero variance: current value must match exactly
        if (config.currentValue !== avg) {
          const isHigher = config.currentValue > avg;
          anomalies.push({
            id: generateId(),
            type: 'network',
            severity: isHigher ? 'high' : 'medium',
            metric: config.key,
            observedValue: config.currentValue,
            baselineValue: Number(avg.toFixed(2)),
            threshold: Number(avg.toFixed(2)),
            zScore: isHigher ? 999 : -999,
            affectedComponent: networkComponent,
            reason: `${config.name} (${config.currentValue}${config.unit}) deviated from zero-variance baseline (${avg.toFixed(2)}${config.unit}).`,
            timestamp: new Date()
          });
        }
      } else {
        const z = safeZScore(config.currentValue, avg, std);
        if (Math.abs(z) > 2.0) {
          const absZ = Math.abs(z);
          const severity = absZ > 3.0 ? 'critical' : (absZ > 2.5 ? 'high' : 'medium');
          const dynamicThreshold = Number((avg + (z > 0 ? 2 * std : -2 * std)).toFixed(2));

          anomalies.push({
            id: generateId(),
            type: 'network',
            severity,
            metric: config.key,
            observedValue: config.currentValue,
            baselineValue: Number(avg.toFixed(2)),
            threshold: dynamicThreshold,
            zScore: Number(z.toFixed(2)),
            affectedComponent: networkComponent,
            reason: `${config.name} (${config.currentValue}${config.unit}) statistically deviated from historical mean (${avg.toFixed(2)}${config.unit}, σ=${std.toFixed(2)}) with |z-score| = ${absZ.toFixed(2)} > 2.0.`,
            timestamp: new Date()
          });
        }
      }
    }
  }

  // 3. Check Per-Link Metrics against network links
  for (const link of links) {
    const linkComponent = {
      id: link.id,
      type: 'link',
      label: `${link.source} <-> ${link.target}`
    };

    // A. Link Latency (> 3x baseline, or > 100ms if no baseline)
    const baselineLatency = typeof link.baselineLatency === 'number'
      ? link.baselineLatency
      : (typeof link.nominalLatency === 'number' ? link.nominalLatency : null);

    const latencyThreshold = baselineLatency ? baselineLatency * 3 : 100;
    const currentLinkLatency = typeof link.latency === 'number' ? link.latency : 0;

    if (currentLinkLatency > latencyThreshold) {
      const severity = currentLinkLatency > latencyThreshold * 1.5 ? 'critical' : 'high';
      anomalies.push({
        id: generateId(),
        type: 'link',
        severity,
        metric: 'latency',
        observedValue: currentLinkLatency,
        baselineValue: baselineLatency || 100,
        threshold: latencyThreshold,
        zScore: null,
        affectedComponent: linkComponent,
        reason: baselineLatency
          ? `Link latency (${currentLinkLatency}ms) exceeds 3x historical baseline (${baselineLatency}ms, threshold: ${latencyThreshold}ms).`
          : `Link latency (${currentLinkLatency}ms) exceeds static threshold (100ms) with no established baseline.`,
        timestamp: new Date()
      });
    }

    // B. Link Utilization (> 90%)
    const currentLinkUtil = typeof link.utilization === 'number' ? link.utilization : 0;
    if (currentLinkUtil > 90) {
      const severity = currentLinkUtil > 95 ? 'critical' : 'high';
      anomalies.push({
        id: generateId(),
        type: 'link',
        severity,
        metric: 'utilization',
        observedValue: currentLinkUtil,
        baselineValue: 50,
        threshold: 90,
        zScore: null,
        affectedComponent: linkComponent,
        reason: `Link utilization (${currentLinkUtil}%) breached critical upper operational limit of 90%.`,
        timestamp: new Date()
      });
    }

    // C. Link Packet Loss (> 5%)
    const currentLinkLoss = typeof link.packetLoss === 'number' ? link.packetLoss : 0;
    if (currentLinkLoss > 5) {
      const severity = currentLinkLoss > 10 ? 'critical' : 'high';
      anomalies.push({
        id: generateId(),
        type: 'link',
        severity,
        metric: 'packetLoss',
        observedValue: currentLinkLoss,
        baselineValue: 0,
        threshold: 5,
        zScore: null,
        affectedComponent: linkComponent,
        reason: `Link packet loss rate (${currentLinkLoss}%) surpassed allowable tolerance limit of 5%.`,
        timestamp: new Date()
      });
    }
  }

  return anomalies;
}

module.exports = {
  detectAnomalies
};
