const { Network, Incident, Scenario, MetricSample } = require('../models');
const { generateId } = require('../utils/helpers');
const { AppError } = require('../middleware/errorHandler');

/**
 * Get all networks
 * Supports ?demo=true to filter demo networks
 * Returns only name, description, isDemo, createdAt, and count of nodes/links
 */
const getAllNetworks = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.demo !== undefined) {
      filter.isDemo = req.query.demo === 'true';
    }

    const networks = await Network.find(filter).select('name description isDemo createdAt nodes links');

    const formattedNetworks = networks.map((net) => ({
      _id: net._id,
      name: net.name,
      description: net.description,
      isDemo: net.isDemo,
      createdAt: net.createdAt,
      nodeCount: Array.isArray(net.nodes) ? net.nodes.length : 0,
      linkCount: Array.isArray(net.links) ? net.links.length : 0
    }));

    return res.status(200).json({
      success: true,
      count: formattedNetworks.length,
      data: formattedNetworks
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get single network by ID with full data
 */
const getNetwork = async (req, res, next) => {
  try {
    const network = await Network.findById(req.params.id);
    if (!network) {
      return next(new AppError('Network not found', 404));
    }

    return res.status(200).json({
      success: true,
      data: network
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Create network from request body
 * Generates unique IDs for nodes and links if not provided
 */
const createNetwork = async (req, res, next) => {
  try {
    const networkData = { ...req.body };

    if (Array.isArray(networkData.nodes)) {
      networkData.nodes = networkData.nodes.map((node) => ({
        ...node,
        id: node.id || generateId()
      }));
    }

    if (Array.isArray(networkData.links)) {
      networkData.links = networkData.links.map((link) => ({
        ...link,
        id: link.id || generateId()
      }));
    }

    const network = await Network.create(networkData);

    return res.status(201).json({
      success: true,
      data: network
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Update network by ID
 * Validates and preserves component IDs
 */
const updateNetwork = async (req, res, next) => {
  try {
    const updateData = { ...req.body };

    if (Array.isArray(updateData.nodes)) {
      updateData.nodes = updateData.nodes.map((node) => ({
        ...node,
        id: node.id || generateId()
      }));
    }

    if (Array.isArray(updateData.links)) {
      updateData.links = updateData.links.map((link) => ({
        ...link,
        id: link.id || generateId()
      }));
    }

    const network = await Network.findByIdAndUpdate(req.params.id, updateData, {
      new: true,
      runValidators: true
    });

    if (!network) {
      return next(new AppError('Network not found', 404));
    }

    return res.status(200).json({
      success: true,
      data: network
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Delete network and cascade-delete its incidents, scenarios, and metric samples
 */
const deleteNetwork = async (req, res, next) => {
  try {
    const network = await Network.findByIdAndDelete(req.params.id);
    if (!network) {
      return next(new AppError('Network not found', 404));
    }

    await Promise.all([
      Incident.deleteMany({ networkId: req.params.id }),
      Scenario.deleteMany({ networkId: req.params.id }),
      MetricSample.deleteMany({ networkId: req.params.id })
    ]);

    return res.status(200).json({
      success: true,
      message: 'Network deleted'
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Reset demo network: delete existing demo network and reseed
 */
const resetDemo = async (req, res, next) => {
  try {
    const { seedDemoNetwork } = require('../utils/seedDemo');
    const existingDemo = await Network.findOne({ isDemo: true });

    if (existingDemo) {
      await Promise.all([
        Network.deleteOne({ _id: existingDemo._id }),
        Incident.deleteMany({ networkId: existingDemo._id }),
        Scenario.deleteMany({ networkId: existingDemo._id }),
        MetricSample.deleteMany({ networkId: existingDemo._id })
      ]);
    }

    const freshDemo = await seedDemoNetwork();

    return res.status(200).json({
      success: true,
      data: freshDemo
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllNetworks,
  getNetwork,
  createNetwork,
  updateNetwork,
  deleteNetwork,
  resetDemo
};
