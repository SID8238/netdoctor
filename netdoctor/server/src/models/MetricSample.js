const mongoose = require('mongoose');

const metricSampleSchema = new mongoose.Schema({
  networkId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Network',
    required: true,
    index: true
  },
  timestamp: {
    type: Date,
    default: Date.now,
    index: true
  },
  healthScore: { type: Number },
  activeDevices: { type: Number },
  failedDevices: { type: Number },
  totalLinks: { type: Number },
  activeLinks: { type: Number },
  avgLatency: { type: Number },
  packetDeliveryRate: { type: Number },
  packetLossRate: { type: Number },
  avgUtilization: { type: Number },
  anomalyCount: { type: Number },
  incidentCount: { type: Number }
});

// Compound index on { networkId: 1, timestamp: -1 }
metricSampleSchema.index({ networkId: 1, timestamp: -1 });

const MetricSample = mongoose.model('MetricSample', metricSampleSchema);

module.exports = MetricSample;
