const { Network, Scenario } = require('../models');
const { AppError } = require('../middleware/errorHandler');

/**
 * Get all scenarios for a given network
 */
const getScenarios = async (req, res, next) => {
  try {
    const networkId = req.params.id;
    const scenarios = await Scenario.find({ networkId }).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: scenarios.length,
      data: scenarios
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Create a new scenario with a baseline snapshot of the current network state
 */
const createScenario = async (req, res, next) => {
  try {
    const network = await Network.findById(req.params.id);
    if (!network) {
      return next(new AppError('Network not found', 404));
    }

    const baselineSnapshot = JSON.parse(JSON.stringify(network.toObject()));

    const scenario = await Scenario.create({
      networkId: network._id,
      name: req.body.name || 'Untitled Scenario',
      description: req.body.description || '',
      baselineSnapshot,
      faults: req.body.faults || [],
      simulationResults: req.body.simulationResults || {},
      comparisonMetrics: req.body.comparisonMetrics || { before: {}, after: {} }
    });

    return res.status(201).json({
      success: true,
      data: scenario
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get a single scenario by its ID
 */
const getScenario = async (req, res, next) => {
  try {
    const scenarioId = req.params.scenarioId || req.params.id;
    const scenario = await Scenario.findById(scenarioId);

    if (!scenario) {
      return next(new AppError('Scenario not found', 404));
    }

    return res.status(200).json({
      success: true,
      data: scenario
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Delete a scenario by its ID
 */
const deleteScenario = async (req, res, next) => {
  try {
    const scenarioId = req.params.scenarioId || req.params.id;
    const scenario = await Scenario.findByIdAndDelete(scenarioId);

    if (!scenario) {
      return next(new AppError('Scenario not found', 404));
    }

    return res.status(200).json({
      success: true,
      message: 'Scenario deleted'
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getScenarios,
  createScenario,
  getScenario,
  deleteScenario
};
