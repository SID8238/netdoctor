const mongoose = require('mongoose');

const nodeSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    type: {
      type: String,
      enum: ['pc', 'router', 'switch', 'server', 'firewall', 'access_point', 'medical_device'],
      required: true
    },
    label: { type: String, required: true },
    department: {
      type: String,
      enum: ['ICU', 'Emergency', 'Laboratory', 'Pharmacy', 'Administration', 'ServerRoom', 'General'],
      default: 'General'
    },
    ip: { type: String },
    subnet: { type: String, default: '255.255.255.0' },
    status: {
      type: String,
      enum: ['active', 'failed', 'warning'],
      default: 'active'
    },
    position: {
      x: { type: Number, default: 0 },
      y: { type: Number, default: 0 }
    },
    config: {
      bandwidth: { type: Number, default: 1000 }, // Mbps
      latency: { type: Number, default: 1 }, // ms base latency
      reliability: { type: Number, default: 0.99, min: 0, max: 1 }
    }
  },
  { _id: false }
);

const linkSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    source: { type: String, required: true },
    target: { type: String, required: true },
    bandwidth: { type: Number, default: 1000 },
    latency: { type: Number, default: 2 },
    cost: { type: Number, default: 1 },
    status: {
      type: String,
      enum: ['active', 'failed', 'degraded'],
      default: 'active'
    },
    utilization: { type: Number, default: 0, min: 0, max: 100 },
    packetLoss: { type: Number, default: 0, min: 0, max: 100 }
  },
  { _id: false }
);

const serviceSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    department: { type: String },
    criticality: { type: Number, default: 5, min: 1, max: 10 },
    dependencies: [{ type: String }] // ordered node IDs forming the service path
  },
  { _id: false }
);

const networkSchema = new mongoose.Schema({
  name: { type: String, required: true },
  description: { type: String },
  nodes: [nodeSchema],
  links: [linkSchema],
  services: [serviceSchema],
  qosConfig: {
    priorities: {
      critical: { type: Number, default: 1 },
      high: { type: Number, default: 2 },
      medium: { type: Number, default: 3 },
      normal: { type: Number, default: 4 }
    },
    congestionThreshold: { type: Number, default: 80 }
  },
  isDemo: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

// Indexes on isDemo and createdAt
networkSchema.index({ isDemo: 1 });
networkSchema.index({ createdAt: -1 });

// Pre-save middleware to update updatedAt
networkSchema.pre('save', function (next) {
  this.updatedAt = new Date();
  if (typeof next === 'function') next();
});

const Network = mongoose.model('Network', networkSchema);

module.exports = Network;
