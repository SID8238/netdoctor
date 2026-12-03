const { Network, Incident, MetricSample } = require('../models');
const simulationEngine = require('../services/simulationEngine');
const diagnosticEngine = require('../services/diagnosticEngine');
const anomalyDetector = require('../services/anomalyDetector');
const riskScorer = require('../services/riskScorer');
const serviceImpact = require('../services/serviceImpact');
const recoveryEngine = require('../services/recoveryEngine');
const qosEngine = require('../services/qosEngine');
const { AppError } = require('../middleware/errorHandler');

/**
 * Get network health score and recent metric trend (last 20 samples)
 */
const getHealth = async (req, res, next) => {
  try {
    const network = await Network.findById(req.params.id);
    if (!network) {
      return next(new AppError('Network not found', 404));
    }

    const health = simulationEngine.calculateNetworkHealth(network);
    const trend = await MetricSample.find({ networkId: req.params.id })
      .sort({ timestamp: -1 })
      .limit(20);

    return res.status(200).json({
      success: true,
      data: {
        health,
        trend
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Run rule-based diagnostics scan on the network
 */
const getDiagnostics = async (req, res, next) => {
  try {
    const network = await Network.findById(req.params.id);
    if (!network) {
      return next(new AppError('Network not found', 404));
    }

    const diagnostics = diagnosticEngine.runDiagnostics(network);

    return res.status(200).json({
      success: true,
      data: diagnostics
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Detect statistical and threshold-based anomalies using recent metric samples
 */
const getAnomalies = async (req, res, next) => {
  try {
    const network = await Network.findById(req.params.id);
    if (!network) {
      return next(new AppError('Network not found', 404));
    }

    const recentSamples = await MetricSample.find({ networkId: req.params.id })
      .sort({ timestamp: -1 })
      .limit(50);

    const anomalies = anomalyDetector.detectAnomalies(network, recentSamples);

    return res.status(200).json({
      success: true,
      data: anomalies
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Calculate predictive risk scores for all components
 */
const getRiskScores = async (req, res, next) => {
  try {
    const network = await Network.findById(req.params.id);
    if (!network) {
      return next(new AppError('Network not found', 404));
    }

    const recentIncidents = await Incident.find({ networkId: req.params.id })
      .sort({ timestamp: -1 })
      .limit(100);

    const recentMetrics = await MetricSample.find({ networkId: req.params.id })
      .sort({ timestamp: -1 })
      .limit(50);

    const scores = riskScorer.calculateRiskScores(network, recentIncidents, recentMetrics);

    return res.status(200).json({
      success: true,
      data: scores
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Analyze clinical service availability and impact
 */
const getServiceImpact = async (req, res, next) => {
  try {
    const network = await Network.findById(req.params.id);
    if (!network) {
      return next(new AppError('Network not found', 404));
    }

    const impact = serviceImpact.analyzeServiceImpact(network);

    return res.status(200).json({
      success: true,
      data: impact
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Recommend prioritized recovery recommendations for failed network components
 */
const getRecoveryRecommendations = async (req, res, next) => {
  try {
    const network = await Network.findById(req.params.id);
    if (!network) {
      return next(new AppError('Network not found', 404));
    }

    const failedComponents = [
      ...(network.nodes || []).filter((n) => n.status === 'failed').map((n) => ({ id: n.id, type: 'node' })),
      ...(network.links || []).filter((l) => l.status === 'failed').map((l) => ({ id: l.id, type: 'link' }))
    ];

    const recommendations = recoveryEngine.recommendRecovery(network, failedComponents);

    return res.status(200).json({
      success: true,
      data: recommendations
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Simulate QoS-prioritized multi-demand traffic routing
 */
const simulateQoS = async (req, res, next) => {
  try {
    const network = await Network.findById(req.params.id);
    if (!network) {
      return next(new AppError('Network not found', 404));
    }

    const demands = Array.isArray(req.body.demands) ? req.body.demands : (Array.isArray(req.body) ? req.body : []);
    const qosResults = qosEngine.simulateQoSTraffic(network, demands);

    return res.status(200).json({
      success: true,
      data: qosResults
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getHealth,
  getDiagnostics,
  getAnomalies,
  getRiskScores,
  getServiceImpact,
  getRecoveryRecommendations,
  simulateQoS
};
