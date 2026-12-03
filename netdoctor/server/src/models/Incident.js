const mongoose = require('mongoose');

const componentSchema = new mongoose.Schema(
  {
    id: { type: String },
    type: { type: String },
    label: { type: String }
  },
  { _id: false }
);

const diagnosisSchema = new mongoose.Schema(
  {
    problem: { type: String },
    cause: { type: String },
    evidence: [{ type: String }],
    recommendation: { type: String }
  },
  { _id: false }
);

const affectedServiceSchema = new mongoose.Schema(
  {
    serviceId: { type: String },
    serviceName: { type: String },
    impact: { type: String }
  },
  { _id: false }
);

const recoverySchema = new mongoose.Schema(
  {
    action: { type: String },
    route: [{ type: String }],
    outcome: { type: String },
    metricsAfter: { type: mongoose.Schema.Types.Mixed, default: {} }
  },
  { _id: false }
);

const incidentSchema = new mongoose.Schema({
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
  type: {
    type: String,
    enum: ['failure', 'recovery', 'anomaly', 'warning', 'configuration'],
    required: true
  },
  severity: {
    type: String,
    enum: ['critical', 'high', 'medium', 'low', 'info'],
    default: 'medium'
  },
  component: componentSchema,
  faultType: { type: String },
  description: { type: String },
  diagnosis: diagnosisSchema,
  affectedServices: [affectedServiceSchema],
  recovery: recoverySchema,
  metricsBefore: { type: mongoose.Schema.Types.Mixed, default: {} },
  metricsAfter: { type: mongoose.Schema.Types.Mixed, default: {} },
  resolved: { type: Boolean, default: false },
  resolvedAt: { type: Date }
});

const Incident = mongoose.model('Incident', incidentSchema);

module.exports = Incident;
