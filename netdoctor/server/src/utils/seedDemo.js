const { Network, MetricSample } = require('../models');

/**
 * Predefined learning challenges for students and administrators
 */
const learningChallenges = [
  {
    id: 'challenge-1',
    title: 'Failed Core Router',
    description: 'The primary core router has failed. Diagnose the issue and recover the network.',
    difficulty: 'beginner',
    fault: { type: 'node_failure', targetId: 'core-router-1' },
    objectives: [
      'Identify failed component',
      'Find affected services',
      'Apply recovery using backup route'
    ],
    hints: [
      'Check the diagnostics panel',
      'Look for alternative paths through core-router-2'
    ],
    maxScore: 100
  },
  {
    id: 'challenge-2',
    title: 'Broken Link',
    description: 'A critical network link has failed, disrupting hospital services.',
    difficulty: 'beginner',
    fault: { type: 'link_failure', targetId: 'link-icu-switch-core1' },
    objectives: [
      'Identify the disconnected link between ICU and core network',
      'Analyze impact on ICU Monitoring service reachability',
      'Restore link connectivity or reroute through redundant path'
    ],
    hints: [
      'Check links attached to icu-switch',
      'Review service dependencies for ICU Monitoring'
    ],
    maxScore: 100
  },
  {
    id: 'challenge-3',
    title: 'IP Configuration Error',
    description: 'Someone misconfigured an IP address on a critical device.',
    difficulty: 'intermediate',
    fault: {
      type: 'ip_misconfiguration',
      targetId: 'core-router-1',
      params: { ip: '999.999.999.999' }
    },
    objectives: [
      'Detect invalid IPv4 address configuration on core router',
      'Verify disruption of routing and packet forwarding',
      'Reconfigure correct IP address on core-router-1'
    ],
    hints: [
      'Look for configuration warnings in the diagnostics panel',
      'Check device IP formats under ServerRoom department'
    ],
    maxScore: 100
  },
  {
    id: 'challenge-4',
    title: 'Network Congestion',
    description: 'A shared link is heavily congested, causing service degradation.',
    difficulty: 'intermediate',
    fault: {
      type: 'bandwidth_saturation',
      targetId: 'link-gen-switch-core2',
      params: { value: 95 }
    },
    objectives: [
      'Identify link experiencing excessive bandwidth utilization',
      'Assess service latency impact on Pharmacy and Admin portals',
      'Apply traffic shaping or balance load to alleviate congestion'
    ],
    hints: [
      'Examine link utilization metrics between General switch and Core Router 2',
      'Run QoS traffic simulation to test prioritization'
    ],
    maxScore: 100
  },
  {
    id: 'challenge-5',
    title: 'Cascading Failure',
    description: 'Multiple components have failed. Perform triage and recover critical services first.',
    difficulty: 'advanced',
    fault: [
      { type: 'node_failure', targetId: 'core-router-1' },
      { type: 'link_failure', targetId: 'link-core2-firewall' }
    ],
    objectives: [
      'Triage concurrent core router and firewall link failures',
      'Prioritize restoration for life-critical ICU and Emergency services',
      'Restore connectivity step-by-step to re-establish hospital data flow'
    ],
    hints: [
      'Note that both the primary router and the backup firewall link are affected',
      'Evaluate which failure disconnects the greatest number of high-criticality services first'
    ],
    maxScore: 150
  }
];

/**
 * Creates and seeds a realistic complete hospital network topology
 * with clinical workstations, departmental switches, redundant core routers,
 * data center firewall, application & database servers, medical devices, and WiFi APs.
 *
 * @returns {Promise<Object>} Seeded Network document
 */
async function seedDemoNetwork() {
  const nodes = [
    {
      id: 'icu-ws',
      type: 'pc',
      label: 'ICU Workstation',
      department: 'ICU',
      ip: '10.0.1.10',
      subnet: '255.255.255.0',
      status: 'active',
      position: { x: 100, y: 100 },
      config: { bandwidth: 1000, latency: 1, reliability: 0.99 }
    },
    {
      id: 'er-ws',
      type: 'pc',
      label: 'ER Workstation',
      department: 'Emergency',
      ip: '10.0.2.10',
      subnet: '255.255.255.0',
      status: 'active',
      position: { x: 100, y: 300 },
      config: { bandwidth: 1000, latency: 1, reliability: 0.99 }
    },
    {
      id: 'lab-ws',
      type: 'pc',
      label: 'Laboratory Workstation',
      department: 'Laboratory',
      ip: '10.0.3.10',
      subnet: '255.255.255.0',
      status: 'active',
      position: { x: 100, y: 500 },
      config: { bandwidth: 1000, latency: 1, reliability: 0.99 }
    },
    {
      id: 'pharm-ws',
      type: 'pc',
      label: 'Pharmacy Workstation',
      department: 'Pharmacy',
      ip: '10.0.4.10',
      subnet: '255.255.255.0',
      status: 'active',
      position: { x: 100, y: 700 },
      config: { bandwidth: 1000, latency: 1, reliability: 0.99 }
    },
    {
      id: 'admin-ws',
      type: 'pc',
      label: 'Administration Workstation',
      department: 'Administration',
      ip: '10.0.5.10',
      subnet: '255.255.255.0',
      status: 'active',
      position: { x: 100, y: 900 },
      config: { bandwidth: 100, latency: 2, reliability: 0.98 }
    },
    {
      id: 'icu-switch',
      type: 'switch',
      label: 'ICU Access Switch',
      department: 'ICU',
      ip: '10.0.1.1',
      subnet: '255.255.255.0',
      status: 'active',
      position: { x: 300, y: 100 },
      config: { bandwidth: 10000, latency: 1, reliability: 0.999 }
    },
    {
      id: 'er-switch',
      type: 'switch',
      label: 'Emergency Access Switch',
      department: 'Emergency',
      ip: '10.0.2.1',
      subnet: '255.255.255.0',
      status: 'active',
      position: { x: 300, y: 300 },
      config: { bandwidth: 10000, latency: 1, reliability: 0.999 }
    },
    {
      id: 'lab-switch',
      type: 'switch',
      label: 'Laboratory Switch',
      department: 'Laboratory',
      ip: '10.0.3.1',
      subnet: '255.255.255.0',
      status: 'active',
      position: { x: 300, y: 500 },
      config: { bandwidth: 10000, latency: 1, reliability: 0.999 }
    },
    {
      id: 'gen-switch',
      type: 'switch',
      label: 'General Distribution Switch',
      department: 'General',
      ip: '10.0.4.1',
      subnet: '255.255.255.0',
      status: 'active',
      position: { x: 300, y: 800 },
      config: { bandwidth: 10000, latency: 1, reliability: 0.995 }
    },
    {
      id: 'core-router-1',
      type: 'router',
      label: 'Core Router 1 (Primary)',
      department: 'ServerRoom',
      ip: '10.0.0.1',
      subnet: '255.255.255.0',
      status: 'active',
      position: { x: 550, y: 300 },
      config: { bandwidth: 40000, latency: 1, reliability: 0.9999 }
    },
    {
      id: 'core-router-2',
      type: 'router',
      label: 'Core Router 2 (Secondary)',
      department: 'ServerRoom',
      ip: '10.0.0.2',
      subnet: '255.255.255.0',
      status: 'active',
      position: { x: 550, y: 600 },
      config: { bandwidth: 40000, latency: 1, reliability: 0.9999 }
    },
    {
      id: 'firewall',
      type: 'firewall',
      label: 'Data Center Firewall',
      department: 'ServerRoom',
      ip: '10.0.0.254',
      subnet: '255.255.255.0',
      status: 'active',
      position: { x: 750, y: 450 },
      config: { bandwidth: 20000, latency: 1, reliability: 0.999 }
    },
    {
      id: 'app-server',
      type: 'server',
      label: 'Clinical Application Server',
      department: 'ServerRoom',
      ip: '10.0.10.1',
      subnet: '255.255.255.0',
      status: 'active',
      position: { x: 950, y: 350 },
      config: { bandwidth: 10000, latency: 1, reliability: 0.999 }
    },
    {
      id: 'db-server',
      type: 'server',
      label: 'Patient Database Server',
      department: 'ServerRoom',
      ip: '10.0.10.2',
      subnet: '255.255.255.0',
      status: 'active',
      position: { x: 950, y: 550 },
      config: { bandwidth: 10000, latency: 1, reliability: 0.999 }
    },
    {
      id: 'monitor-device',
      type: 'medical_device',
      label: 'ICU Patient Bedside Monitor',
      department: 'ICU',
      ip: '10.0.1.20',
      subnet: '255.255.255.0',
      status: 'active',
      position: { x: 100, y: 200 },
      config: { bandwidth: 100, latency: 1, reliability: 0.999 }
    },
    {
      id: 'wifi-ap',
      type: 'access_point',
      label: 'Staff WiFi Access Point',
      department: 'General',
      ip: '10.0.6.1',
      subnet: '255.255.255.0',
      status: 'active',
      position: { x: 300, y: 1000 },
      config: { bandwidth: 300, latency: 3, reliability: 0.98 }
    }
  ];

  const links = [
    {
      id: 'link-icu-ws-switch',
      source: 'icu-ws',
      target: 'icu-switch',
      bandwidth: 1000,
      latency: 1,
      cost: 1,
      status: 'active',
      utilization: 10,
      packetLoss: 0
    },
    {
      id: 'link-monitor-switch',
      source: 'monitor-device',
      target: 'icu-switch',
      bandwidth: 100,
      latency: 1,
      cost: 1,
      status: 'active',
      utilization: 15,
      packetLoss: 0
    },
    {
      id: 'link-er-ws-switch',
      source: 'er-ws',
      target: 'er-switch',
      bandwidth: 1000,
      latency: 1,
      cost: 1,
      status: 'active',
      utilization: 12,
      packetLoss: 0
    },
    {
      id: 'link-lab-ws-switch',
      source: 'lab-ws',
      target: 'lab-switch',
      bandwidth: 1000,
      latency: 1,
      cost: 1,
      status: 'active',
      utilization: 14,
      packetLoss: 0
    },
    {
      id: 'link-pharm-ws-switch',
      source: 'pharm-ws',
      target: 'gen-switch',
      bandwidth: 1000,
      latency: 1,
      cost: 1,
      status: 'active',
      utilization: 8,
      packetLoss: 0
    },
    {
      id: 'link-admin-ws-switch',
      source: 'admin-ws',
      target: 'gen-switch',
      bandwidth: 100,
      latency: 2,
      cost: 1,
      status: 'active',
      utilization: 5,
      packetLoss: 0
    },
    {
      id: 'link-wifi-switch',
      source: 'wifi-ap',
      target: 'gen-switch',
      bandwidth: 300,
      latency: 3,
      cost: 1,
      status: 'active',
      utilization: 20,
      packetLoss: 0
    },
    {
      id: 'link-icu-switch-core1',
      source: 'icu-switch',
      target: 'core-router-1',
      bandwidth: 10000,
      latency: 2,
      cost: 1,
      status: 'active',
      utilization: 25,
      packetLoss: 0
    },
    {
      id: 'link-er-switch-core1',
      source: 'er-switch',
      target: 'core-router-1',
      bandwidth: 10000,
      latency: 2,
      cost: 1,
      status: 'active',
      utilization: 20,
      packetLoss: 0
    },
    {
      id: 'link-lab-switch-core2',
      source: 'lab-switch',
      target: 'core-router-2',
      bandwidth: 10000,
      latency: 2,
      cost: 1,
      status: 'active',
      utilization: 18,
      packetLoss: 0
    },
    {
      id: 'link-gen-switch-core2',
      source: 'gen-switch',
      target: 'core-router-2',
      bandwidth: 1000,
      latency: 3,
      cost: 2,
      status: 'active',
      utilization: 30,
      packetLoss: 0
    },
    {
      id: 'link-core1-core2',
      source: 'core-router-1',
      target: 'core-router-2',
      bandwidth: 10000,
      latency: 1,
      cost: 1,
      status: 'active',
      utilization: 15,
      packetLoss: 0
    },
    {
      id: 'link-core1-firewall',
      source: 'core-router-1',
      target: 'firewall',
      bandwidth: 10000,
      latency: 1,
      cost: 1,
      status: 'active',
      utilization: 35,
      packetLoss: 0
    },
    {
      id: 'link-core2-firewall',
      source: 'core-router-2',
      target: 'firewall',
      bandwidth: 10000,
      latency: 1,
      cost: 2,
      status: 'active',
      utilization: 10,
      packetLoss: 0
    },
    {
      id: 'link-firewall-app',
      source: 'firewall',
      target: 'app-server',
      bandwidth: 10000,
      latency: 1,
      cost: 1,
      status: 'active',
      utilization: 40,
      packetLoss: 0
    },
    {
      id: 'link-firewall-db',
      source: 'firewall',
      target: 'db-server',
      bandwidth: 10000,
      latency: 1,
      cost: 1,
      status: 'active',
      utilization: 25,
      packetLoss: 0
    }
  ];

  const services = [
    {
      id: 'service-icu-mon',
      name: 'ICU Monitoring',
      department: 'ICU',
      criticality: 10,
      dependencies: ['monitor-device', 'icu-switch', 'core-router-1', 'firewall', 'app-server']
    },
    {
      id: 'service-er-records',
      name: 'Emergency Records',
      department: 'Emergency',
      criticality: 9,
      dependencies: ['er-ws', 'er-switch', 'core-router-1', 'firewall', 'app-server']
    },
    {
      id: 'service-lab-sys',
      name: 'Laboratory System',
      department: 'Laboratory',
      criticality: 7,
      dependencies: ['lab-ws', 'lab-switch', 'core-router-2', 'firewall', 'app-server']
    },
    {
      id: 'service-pharm-sys',
      name: 'Pharmacy System',
      department: 'Pharmacy',
      criticality: 6,
      dependencies: ['pharm-ws', 'gen-switch', 'core-router-2', 'firewall', 'app-server']
    },
    {
      id: 'service-admin-portal',
      name: 'Admin Portal',
      department: 'Administration',
      criticality: 3,
      dependencies: ['admin-ws', 'gen-switch', 'core-router-2', 'firewall', 'app-server']
    },
    {
      id: 'service-db-svc',
      name: 'Database Service',
      department: 'ServerRoom',
      criticality: 8,
      dependencies: ['app-server', 'firewall', 'db-server']
    }
  ];

  const network = await Network.create({
    name: 'Hospital Core Network',
    description: 'Standard hospital network topology featuring redundant core routing, medical telemetry, and departmental segmentation.',
    nodes,
    links,
    services,
    qosConfig: {
      priorities: {
        critical: 1,
        high: 2,
        medium: 3,
        normal: 4
      },
      congestionThreshold: 80
    },
    isDemo: true
  });

  // Seed baseline MetricSamples
  const now = Date.now();
  const sample1 = {
    networkId: network._id,
    timestamp: new Date(now - 30 * 60 * 1000),
    healthScore: 98,
    activeDevices: 16,
    failedDevices: 0,
    totalLinks: 16,
    activeLinks: 16,
    avgLatency: 2.1,
    packetDeliveryRate: 99.8,
    packetLossRate: 0.2,
    avgUtilization: 20.4,
    anomalyCount: 0,
    incidentCount: 0
  };

  const sample2 = {
    networkId: network._id,
    timestamp: new Date(now - 15 * 60 * 1000),
    healthScore: 99,
    activeDevices: 16,
    failedDevices: 0,
    totalLinks: 16,
    activeLinks: 16,
    avgLatency: 1.9,
    packetDeliveryRate: 100,
    packetLossRate: 0.0,
    avgUtilization: 21.8,
    anomalyCount: 0,
    incidentCount: 0
  };

  const sample3 = {
    networkId: network._id,
    timestamp: new Date(now),
    healthScore: 98.5,
    activeDevices: 16,
    failedDevices: 0,
    totalLinks: 16,
    activeLinks: 16,
    avgLatency: 2.0,
    packetDeliveryRate: 99.9,
    packetLossRate: 0.1,
    avgUtilization: 22.1,
    anomalyCount: 0,
    incidentCount: 0
  };

  await MetricSample.insertMany([sample1, sample2, sample3]);

  return network;
}

if (require.main === module) {
  require('dotenv').config();
  const connectDB = require('../config/db');
  const mongoose = require('mongoose');

  connectDB()
    .then(async () => {
      console.log('Seeding demo network...');
      await seedDemoNetwork();
      console.log('Demo network seeded successfully');
      await mongoose.connection.close();
      process.exit(0);
    })
    .catch((err) => {
      console.error('Error seeding demo network:', err);
      process.exit(1);
    });
}

module.exports = {
  seedDemoNetwork,
  learningChallenges
};
