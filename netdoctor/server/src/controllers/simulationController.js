const { Network, Incident, MetricSample } = require('../models');
const simulationEngine = require('../services/simulationEngine');
const diagnosticEngine = require('../services/diagnosticEngine');
const serviceImpact = require('../services/serviceImpact');
const recoveryEngine = require('../services/recoveryEngine');
const { AppError } = require('../middleware/errorHandler');

/**
 * Helper to apply a single fault configuration to a network object/document
 * @param {Object} netObj - Network document or plain JS clone
 * @param {Object} fault - { type, targetId, params }
 * @returns {Object|null} The affected component representation
 */
function applyFaultToNetwork(netObj, fault) {
  const { type, targetId, params = {} } = fault;
  let component = null;

  const nodes = netObj.nodes || [];
  const links = netObj.links || [];

  switch (type) {
    case 'node_failure': {
      const node = nodes.find((n) => n.id === targetId);
      if (node) {
        node.status = 'failed';
        component = { id: node.id, type: 'node', label: node.label || node.id };
      }
      break;
    }
    case 'link_failure': {
      const link = links.find((l) => l.id === targetId);
      if (link) {
        link.status = 'failed';
        component = { id: link.id, type: 'link', label: `${link.source} <-> ${link.target}` };
      }
      break;
    }
    case 'latency_increase': {
      const link = links.find((l) => l.id === targetId);
      if (link) {
        const factor = params.factor !== undefined ? Number(params.factor) : 5;
        link.latency = Number(((link.latency || 1) * factor).toFixed(2));
        component = { id: link.id, type: 'link', label: `${link.source} <-> ${link.target}` };
      }
      break;
    }
    case 'bandwidth_saturation': {
      const link = links.find((l) => l.id === targetId);
      if (link) {
        link.utilization = params.value !== undefined ? Number(params.value) : 95;
        component = { id: link.id, type: 'link', label: `${link.source} <-> ${link.target}` };
      }
      break;
    }
    case 'packet_loss': {
      const link = links.find((l) => l.id === targetId);
      if (link) {
        link.packetLoss = params.value !== undefined ? Number(params.value) : 30;
        component = { id: link.id, type: 'link', label: `${link.source} <-> ${link.target}` };
      }
      break;
    }
    case 'ip_misconfiguration': {
      const node = nodes.find((n) => n.id === targetId);
      if (node) {
        node.ip = params.ip || '999.999.999.999';
        component = { id: node.id, type: 'node', label: node.label || node.id };
      }
      break;
    }
    default:
      break;
  }

  return component;
}

/**
 * Simulate single packet transmission and record a MetricSample
 */
const sendPacket = async (req, res, next) => {
  try {
    const network = await Network.findById(req.params.id);
    if (!network) {
      return next(new AppError('Network not found', 404));
    }

    const { sourceId, destinationId, protocol, size, ttl, priority } = req.body;
    const packetResult = simulationEngine.simulatePacket(network, {
      sourceId,
      destinationId,
      protocol,
      size,
      ttl,
      priority
    });

    // Derive current network telemetry for MetricSample
    const nodes = network.nodes || [];
    const links = network.links || [];
    const activeDevices = nodes.filter((n) => n.status === 'active').length;
    const failedDevices = nodes.filter((n) => n.status === 'failed').length;
    const totalLinks = links.length;
    const activeLinks = links.filter((l) => l.status === 'active').length;

    let healthScore = 100;
    try {
      const health = simulationEngine.calculateNetworkHealth(network);
      healthScore = typeof health === 'object' ? (health.score ?? 100) : health;
    } catch (e) {
      healthScore = 100;
    }

    const totalUtil = totalLinks > 0
      ? links.reduce((sum, l) => sum + (l.utilization || 0), 0) / totalLinks
      : 0;

    await MetricSample.create({
      networkId: network._id,
      timestamp: new Date(),
      healthScore,
      activeDevices,
      failedDevices,
      totalLinks,
      activeLinks,
      avgLatency: packetResult.totalLatency || 0,
      packetDeliveryRate: packetResult.delivered ? 100 : 0,
      packetLossRate: packetResult.delivered ? 0 : 100,
      avgUtilization: Number(totalUtil.toFixed(2)),
      anomalyCount: 0,
      incidentCount: 0
    });

    return res.status(200).json({
      success: true,
      data: packetResult
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Simulate aggregate traffic flow across network
 */
const simulateTraffic = async (req, res, next) => {
  try {
    const network = await Network.findById(req.params.id);
    if (!network) {
      return next(new AppError('Network not found', 404));
    }

    const results = simulationEngine.simulateTraffic(network, req.body);

    return res.status(200).json({
      success: true,
      data: results
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Apply fault/failure condition to network, persist changes, create incident, and run diagnostics
 */
const applyFailure = async (req, res, next) => {
  try {
    const network = await Network.findById(req.params.id);
    if (!network) {
      return next(new AppError('Network not found', 404));
    }

    const { type, targetId, params = {} } = req.body;
    const component = applyFaultToNetwork(network, { type, targetId, params });

    await network.save();

    const severity = (type === 'node_failure' || type === 'link_failure') ? 'critical' : 'high';

    const incident = await Incident.create({
      networkId: network._id,
      timestamp: new Date(),
      type: 'failure',
      severity,
      component: component || { id: targetId, type: 'unknown', label: targetId },
      faultType: type,
      description: `Injected fault '${type}' on target '${targetId}'`,
      resolved: false
    });

    let diagnostics = [];
    if (diagnosticEngine && typeof diagnosticEngine.runDiagnostics === 'function') {
      diagnostics = diagnosticEngine.runDiagnostics(network);
    }

    return res.status(200).json({
      success: true,
      data: {
        network,
        incident,
        diagnostics
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * What-If scenario analysis: clone network, apply fault to CLONE only,
 * run diagnostics, service impact, and recovery recommendations WITHOUT saving to DB.
 */
const whatIf = async (req, res, next) => {
  try {
    const network = await Network.findById(req.params.id);
    if (!network) {
      return next(new AppError('Network not found', 404));
    }

    // Deep clone the document
    const clone = JSON.parse(JSON.stringify(network.toObject()));

    const faultSpecs = Array.isArray(req.body)
      ? req.body
      : (Array.isArray(req.body.faults) ? req.body.faults : [req.body]);

    for (const fault of faultSpecs) {
      if (fault && fault.type && fault.targetId) {
        applyFaultToNetwork(clone, fault);
      }
    }

    let diagnostics = [];
    if (diagnosticEngine && typeof diagnosticEngine.runDiagnostics === 'function') {
      diagnostics = diagnosticEngine.runDiagnostics(clone);
    }

    let impact = null;
    if (serviceImpact && typeof serviceImpact.analyzeServiceImpact === 'function') {
      impact = serviceImpact.analyzeServiceImpact(clone);
    }

    let recovery = null;
    if (recoveryEngine && typeof recoveryEngine.recommendRecovery === 'function') {
      const failedComponents = [
        ...(clone.nodes || []).filter((n) => n.status === 'failed').map((n) => ({ id: n.id, type: 'node' })),
        ...(clone.links || []).filter((l) => l.status === 'failed').map((l) => ({ id: l.id, type: 'link' }))
      ];
      recovery = recoveryEngine.recommendRecovery(clone, failedComponents);
    }

    return res.status(200).json({
      success: true,
      data: {
        network: clone,
        diagnostics,
        serviceImpact: impact,
        recovery
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Apply recovery action to network: restore specified components to active status,
 * recalculate routing, log recovery Incident, and return updated network and metrics.
 */
const applyRecovery = async (req, res, next) => {
  try {
    const network = await Network.findById(req.params.id);
    if (!network) {
      return next(new AppError('Network not found', 404));
    }

    const { recoveryId, path, restoreComponents } = req.body;

    if (Array.isArray(restoreComponents)) {
      (network.nodes || []).forEach((n) => {
        if (restoreComponents.includes(n.id)) {
          n.status = 'active';
        }
      });
      (network.links || []).forEach((l) => {
        if (restoreComponents.includes(l.id)) {
          l.status = 'active';
        }
      });
    }

    let recoveryMetrics = {};
    if (recoveryEngine && typeof recoveryEngine.applyRecovery === 'function') {
      recoveryMetrics = recoveryEngine.applyRecovery(network, req.body);
    } else if (simulationEngine && typeof simulationEngine.calculateNetworkHealth === 'function') {
      recoveryMetrics = simulationEngine.calculateNetworkHealth(network);
    }

    await network.save();

    const incident = await Incident.create({
      networkId: network._id,
      timestamp: new Date(),
      type: 'recovery',
      severity: 'info',
      description: `Recovery executed: ${recoveryId || 'Component restore'}`,
      recovery: {
        action: 'restoreComponents',
        route: Array.isArray(path) ? path : [],
        outcome: 'success',
        metricsAfter: recoveryMetrics
      },
      resolved: true,
      resolvedAt: new Date()
    });

    return res.status(200).json({
      success: true,
      data: {
        network,
        incident,
        recoveryMetrics
      }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  sendPacket,
  simulateTraffic,
  applyFailure,
  whatIf,
  applyRecovery
};
