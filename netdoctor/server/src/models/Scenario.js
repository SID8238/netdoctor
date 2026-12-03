const mongoose = require('mongoose');

const faultSchema = new mongoose.Schema(
  {
    type: { type: String, required: true },
    targetId: { type: String, required: true },
    params: { type: mongoose.Schema.Types.Mixed, default: {} }
  },
  { _id: false }
);

const scenarioSchema = new mongoose.Schema({
  networkId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Network',
    required: true,
    index: true
  },
  name: {
    type: String,
    required: true
  },
  description: { type: String },
  baselineSnapshot: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  faults: [faultSchema],
  simulationResults: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  comparisonMetrics: {
    before: { type: mongoose.Schema.Types.Mixed, default: {} },
    after: { type: mongoose.Schema.Types.Mixed, default: {} }
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

const Scenario = mongoose.model('Scenario', scenarioSchema);

module.exports = Scenario;
