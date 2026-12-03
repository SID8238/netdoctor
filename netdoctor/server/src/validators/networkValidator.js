const { z } = require('zod');

/**
 * Node schema
 */
const nodeSchema = z.object({
  id: z.string().min(1, 'Node id is required'),
  type: z.enum(['pc', 'router', 'switch', 'server', 'firewall', 'access_point', 'medical_device'], {
    errorMap: () => ({ message: 'Invalid node type' })
  }),
  label: z.string().min(1, 'Node label is required'),
  department: z
    .enum(['ICU', 'Emergency', 'Laboratory', 'Pharmacy', 'Administration', 'ServerRoom', 'General'])
    .default('General')
    .optional(),
  ip: z.string().optional(),
  subnet: z.string().default('255.255.255.0').optional(),
  status: z.enum(['active', 'failed', 'warning']).default('active').optional(),
  position: z
    .object({
      x: z.number().default(0),
      y: z.number().default(0)
    })
    .optional()
    .default({ x: 0, y: 0 }),
  config: z
    .object({
      bandwidth: z.number().default(1000),
      latency: z.number().default(1),
      reliability: z.number().min(0).max(1).default(0.99)
    })
    .optional()
    .default({ bandwidth: 1000, latency: 1, reliability: 0.99 })
});

/**
 * Link schema
 */
const linkSchema = z.object({
  id: z.string().min(1, 'Link id is required'),
  source: z.string().min(1, 'Link source is required'),
  target: z.string().min(1, 'Link target is required'),
  bandwidth: z.number().default(1000).optional(),
  latency: z.number().default(2).optional(),
  cost: z.number().default(1).optional(),
  status: z.enum(['active', 'failed', 'degraded']).default('active').optional(),
  utilization: z.number().min(0).max(100).default(0).optional(),
  packetLoss: z.number().min(0).max(100).default(0).optional()
});

/**
 * Create network schema
 */
const createNetworkSchema = z.object({
  name: z.string().min(1, 'Network name is required').max(100, 'Name must be 100 characters or less'),
  description: z.string().optional(),
  nodes: z.array(nodeSchema).optional().default([]),
  links: z.array(linkSchema).optional().default([]),
  services: z
    .array(
      z.object({
        id: z.string().min(1),
        name: z.string().min(1),
        department: z.string().optional(),
        criticality: z.union([z.number().min(1).max(10), z.string()]).default(5).optional(),
        dependencies: z.array(z.string()).optional().default([])
      })
    )
    .optional()
    .default([]),
  qosConfig: z
    .object({
      priorities: z
        .object({
          critical: z.number().default(1),
          high: z.number().default(2),
          medium: z.number().default(3),
          normal: z.number().default(4)
        })
        .optional(),
      congestionThreshold: z.number().default(80).optional()
    })
    .optional(),
  isDemo: z.boolean().optional()
});

/**
 * Update network schema (all fields optional)
 */
const updateNetworkSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().optional(),
  nodes: z.array(nodeSchema).optional(),
  links: z.array(linkSchema).optional(),
  services: z
    .array(
      z.object({
        id: z.string().min(1),
        name: z.string().min(1),
        department: z.string().optional(),
        criticality: z.union([z.number().min(1).max(10), z.string()]).optional(),
        dependencies: z.array(z.string()).optional()
      })
    )
    .optional(),
  qosConfig: z
    .object({
      priorities: z
        .object({
          critical: z.number().optional(),
          high: z.number().optional(),
          medium: z.number().optional(),
          normal: z.number().optional()
        })
        .optional(),
      congestionThreshold: z.number().optional()
    })
    .optional(),
  isDemo: z.boolean().optional()
});

/**
 * Packet simulation schema
 */
const packetSchema = z.object({
  sourceId: z.string().min(1, 'sourceId is required'),
  destinationId: z.string().min(1, 'destinationId is required'),
  protocol: z.enum(['TCP', 'UDP', 'ICMP']).default('TCP'),
  size: z.number().min(64).max(65535).default(1500),
  ttl: z.number().min(1).max(255).default(64),
  priority: z.enum(['critical', 'high', 'medium', 'normal']).default('normal')
});

/**
 * Failure simulation schema
 */
const failureSchema = z.object({
  type: z.enum([
    'node_failure',
    'link_failure',
    'latency_increase',
    'bandwidth_saturation',
    'packet_loss',
    'ip_misconfiguration'
  ]),
  targetId: z.string().min(1, 'targetId is required'),
  params: z.record(z.any()).optional().default({})
});

/**
 * Validation middleware factory
 * @param {import('zod').ZodSchema} schema
 * @returns {Function} Express middleware
 */
const validate = (schema) => (req, res, next) => {
  try {
    req.body = schema.parse(req.body);
    next();
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createNetworkSchema,
  updateNetworkSchema,
  nodeSchema,
  linkSchema,
  packetSchema,
  failureSchema,
  validate
};
