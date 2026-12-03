const { Network, Incident, MetricSample } = require('../models');
const simulationEngine = require('../services/simulationEngine');
const diagnosticEngine = require('../services/diagnosticEngine');
const serviceImpact = require('../services/serviceImpact');
const { AppError } = require('../middleware/errorHandler');

/**
 * Get paginated list of incidents for a network
 * Query parameters supported: page, limit, severity, type
 */
const getIncidents = async (req, res, next) => {
  try {
    const networkId = req.params.id;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, parseInt(req.query.limit, 10) || 20);

    const filter = { networkId };
    if (req.query.severity) filter.severity = req.query.severity;
    if (req.query.type) filter.type = req.query.type;

    const total = await Incident.countDocuments(filter);
    const pages = Math.ceil(total / limit) || 1;

    const incidents = await Incident.find(filter)
      .sort({ timestamp: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    return res.status(200).json({
      success: true,
      data: incidents,
      pagination: {
        page,
        limit,
        total,
        pages
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get single incident by its ID
 */
const getIncident = async (req, res, next) => {
  try {
    const incidentId = req.params.incidentId || req.params.id;
    const incident = await Incident.findById(incidentId);

    if (!incident) {
      return next(new AppError('Incident not found', 404));
    }

    return res.status(200).json({
      success: true,
      data: incident
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get metric telemetry samples for a network
 * Supports query parameters: limit, from (date), to (date)
 */
const getMetrics = async (req, res, next) => {
  try {
    const networkId = req.params.id;
    const limit = Math.max(1, parseInt(req.query.limit, 10) || 50);

    const filter = { networkId };
    if (req.query.from || req.query.to) {
      filter.timestamp = {};
      if (req.query.from) filter.timestamp.$gte = new Date(req.query.from);
      if (req.query.to) filter.timestamp.$lte = new Date(req.query.to);
    }

    const metrics = await MetricSample.find(filter)
      .sort({ timestamp: -1 })
      .limit(limit);

    return res.status(200).json({
      success: true,
      count: metrics.length,
      data: metrics
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Generate a comprehensive audit and health report for the network
 * Aggregates network topology, incidents, health score, diagnostics, and service impact
 */
const generateReport = async (req, res, next) => {
  try {
    const network = await Network.findById(req.params.id);
    if (!network) {
      return next(new AppError('Network not found', 404));
    }

    const incidents = await Incident.find({ networkId: req.params.id }).sort({ timestamp: -1 });

    const health = simulationEngine.calculateNetworkHealth(network);
    const diagnostics = diagnosticEngine.runDiagnostics(network);
    const impact = serviceImpact.analyzeServiceImpact(network);

    const report = {
      reportId: `rep-${Date.now()}`,
      generatedAt: new Date(),
      network: {
        id: network._id,
        name: network.name,
        description: network.description,
        isDemo: network.isDemo,
        createdAt: network.createdAt,
        nodeCount: Array.isArray(network.nodes) ? network.nodes.length : 0,
        linkCount: Array.isArray(network.links) ? network.links.length : 0,
        serviceCount: Array.isArray(network.services) ? network.services.length : 0
      },
      health,
      diagnostics: {
        totalFindings: diagnostics.length,
        criticalFindings: diagnostics.filter((d) => d.severity === 'critical').length,
        findings: diagnostics
      },
      serviceImpact: impact,
      incidentSummary: {
        total: incidents.length,
        activeUnresolved: incidents.filter((i) => !i.resolved).length,
        bySeverity: {
          critical: incidents.filter((i) => i.severity === 'critical').length,
          high: incidents.filter((i) => i.severity === 'high').length,
          medium: incidents.filter((i) => i.severity === 'medium').length,
          low: incidents.filter((i) => i.severity === 'low').length,
          info: incidents.filter((i) => i.severity === 'info').length
        },
        recentIncidents: incidents.slice(0, 10)
      }
    };

    return res.status(200).json({
      success: true,
      data: report
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getIncidents,
  getIncident,
  getMetrics,
  generateReport
};
