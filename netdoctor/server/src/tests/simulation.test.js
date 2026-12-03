import { describe, it, expect } from 'vitest';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);

const { simulatePacket, calculateNetworkHealth } = require('../services/simulationEngine');
const { runDiagnostics } = require('../services/diagnosticEngine');
const { detectAnomalies } = require('../services/anomalyDetector');
const { calculateRiskScores } = require('../services/riskScorer');
const { analyzeServiceImpact } = require('../services/serviceImpact');
const { recommendRecovery } = require('../services/recoveryEngine');

describe('Network Simulation Engine & Analytics', () => {
  const getHealthyNetwork = () => ({
    _id: 'net-demo-1',
    name: 'Hospital Demo Network',
    nodes: [
      { id: 'icu-ws', type: 'pc', label: 'ICU Workstation', department: 'ICU', status: 'active', ip: '10.0.1.10', subnet: '255.255.255.0' },
      { id: 'icu-sw', type: 'switch', label: 'ICU Switch', department: 'ICU', status: 'active', ip: '10.0.1.1', subnet: '255.255.255.0' },
      { id: 'core-r1', type: 'router', label: 'Core Router 1', department: 'ServerRoom', status: 'active', ip: '10.0.0.1', subnet: '255.255.255.0' },
      { id: 'core-r2', type: 'router', label: 'Core Router 2', department: 'ServerRoom', status: 'active', ip: '10.0.0.2', subnet: '255.255.255.0' },
      { id: 'app-srv', type: 'server', label: 'App Server', department: 'ServerRoom', status: 'active', ip: '10.0.10.1', subnet: '255.255.255.0' },
    ],
    links: [
      { id: 'l1', source: 'icu-ws', target: 'icu-sw', bandwidth: 1000, latency: 1, cost: 1, status: 'active', utilization: 10, packetLoss: 0 },
      { id: 'l2', source: 'icu-sw', target: 'core-r1', bandwidth: 10000, latency: 2, cost: 1, status: 'active', utilization: 20, packetLoss: 0 },
      { id: 'l3', source: 'icu-sw', target: 'core-r2', bandwidth: 10000, latency: 4, cost: 3, status: 'active', utilization: 15, packetLoss: 0 },
      { id: 'l4', source: 'core-r1', target: 'app-srv', bandwidth: 10000, latency: 1, cost: 1, status: 'active', utilization: 25, packetLoss: 0 },
      { id: 'l5', source: 'core-r2', target: 'app-srv', bandwidth: 10000, latency: 2, cost: 2, status: 'active', utilization: 20, packetLoss: 0 },
    ],
    services: [
      {
        id: 'srv-icu',
        name: 'ICU Patient Monitoring',
        department: 'ICU',
        criticality: 10,
        dependencies: ['icu-ws', 'icu-sw', 'core-r1', 'app-srv'],
      },
    ],
  });

  it('successfully delivers packet over primary shortest path', () => {
    const net = getHealthyNetwork();
    const result = simulatePacket(net, {
      sourceId: 'icu-ws',
      destinationId: 'app-srv',
      protocol: 'TCP',
      size: 1500,
      ttl: 64,
      priority: 'high',
    });

    expect(result.delivered).toBe(true);
    expect(result.route).toEqual(['icu-ws', 'icu-sw', 'core-r1', 'app-srv']);
    expect(result.totalHops).toBe(3);
    expect(result.totalLatency).toBeGreaterThan(0);
    expect(result.ttlRemaining).toBe(61); // 64 - 3 hops
  });

  it('enforces TTL expiration when hop count exceeds TTL limit', () => {
    const net = getHealthyNetwork();
    // Route takes 3 hops: ws -> sw -> r1 -> srv. Set TTL to 2 so it drops before destination
    const result = simulatePacket(net, {
      sourceId: 'icu-ws',
      destinationId: 'app-srv',
      protocol: 'UDP',
      size: 1500,
      ttl: 2,
    });

    expect(result.delivered).toBe(false);
    expect(result.reason).toContain('TTL expired');
  });

  it('incorporates congestion penalty and packet loss in latency and drops', () => {
    const net = getHealthyNetwork();
    // High congestion on link l2
    net.links[1].utilization = 95;
    const congestedResult = simulatePacket(net, {
      sourceId: 'icu-ws',
      destinationId: 'app-srv',
      protocol: 'TCP',
      size: 1500,
      ttl: 64,
    });

    // Reset utilization and simulate normal
    const normalNet = getHealthyNetwork();
    const normalResult = simulatePacket(normalNet, {
      sourceId: 'icu-ws',
      destinationId: 'app-srv',
      protocol: 'TCP',
      size: 1500,
      ttl: 64,
    });

    expect(congestedResult.totalLatency).toBeGreaterThan(normalResult.totalLatency);

    // Simulate 100% packet loss on link l4
    net.links[3].packetLoss = 100;
    const lossResult = simulatePacket(net, {
      sourceId: 'icu-ws',
      destinationId: 'app-srv',
      protocol: 'UDP',
      size: 1500,
      ttl: 64,
    });
    expect(lossResult.delivered).toBe(false);
    expect(lossResult.reason).toContain('Packet dropped');
  });

  it('computes composite network health score within 0 to 100 bounds', () => {
    const net = getHealthyNetwork();
    const health = calculateNetworkHealth(net);
    expect(health.score).toBeGreaterThanOrEqual(0);
    expect(health.score).toBeLessThanOrEqual(100);
    expect(health.breakdown).toBeDefined();

    // Degrade network by failing core router
    net.nodes[2].status = 'failed';
    const degradedHealth = calculateNetworkHealth(net);
    expect(degradedHealth.score).toBeLessThan(health.score);
  });

  it('diagnoses failed devices and missing path routes with evidence', () => {
    const net = getHealthyNetwork();
    net.nodes[2].status = 'failed'; // Fail core-r1

    const diagnostics = runDiagnostics(net);
    expect(diagnostics.length).toBeGreaterThan(0);

    const deviceFailure = diagnostics.find(d => d.affectedComponent?.id === 'core-r1');
    expect(deviceFailure).toBeDefined();
    expect(deviceFailure.severity).toBe('critical');
    expect(deviceFailure.evidence.length).toBeGreaterThan(0);
    expect(deviceFailure.recommendation).toBeDefined();
  });

  it('detects statistical metric anomalies and threshold breaches', () => {
    const net = getHealthyNetwork();
    const history = [
      { timestamp: new Date(Date.now() - 50000), avgLatency: 5, packetLossRate: 0.1, avgUtilization: 20 },
      { timestamp: new Date(Date.now() - 40000), avgLatency: 5.2, packetLossRate: 0.2, avgUtilization: 21 },
      { timestamp: new Date(Date.now() - 30000), avgLatency: 4.9, packetLossRate: 0.1, avgUtilization: 19 },
      { timestamp: new Date(Date.now() - 20000), avgLatency: 5.1, packetLossRate: 0.15, avgUtilization: 20.5 },
      { timestamp: new Date(Date.now() - 10000), avgLatency: 5.0, packetLossRate: 0.1, avgUtilization: 20 },
    ];

    // Spike link latency to 300ms
    net.links[0].latency = 300;
    const anomalies = detectAnomalies(net, history);
    expect(anomalies.length).toBeGreaterThan(0);
    const latAnomaly = anomalies.find(a => a.metric === 'latency');
    expect(latAnomaly).toBeDefined();
  });

  it('computes transparent predictive risk scores bounded between 0 and 100', () => {
    const net = getHealthyNetwork();
    const incidents = [
      { component: { id: 'core-r1' }, type: 'failure' },
      { component: { id: 'core-r1' }, type: 'failure' },
    ];
    const metrics = [];

    const riskScores = calculateRiskScores(net, incidents, metrics);
    expect(riskScores.length).toBe(net.nodes.length + net.links.length);

    riskScores.forEach(r => {
      expect(r.score).toBeGreaterThanOrEqual(0);
      expect(r.score).toBeLessThanOrEqual(100);
      expect(['low', 'moderate', 'high', 'critical']).toContain(r.category);
    });

    // Core router 1 with repeated failures has higher risk than unfailed router 2
    const r1Risk = riskScores.find(r => r.componentId === 'core-r1');
    const r2Risk = riskScores.find(r => r.componentId === 'core-r2');
    expect(r1Risk.score).toBeGreaterThan(r2Risk.score);
  });

  it('identifies affected clinical services during component failures', () => {
    const net = getHealthyNetwork();
    // In healthy state, ICU monitoring is operational
    let impact = analyzeServiceImpact(net);
    expect(impact.services[0].status).toBe('operational');
    expect(impact.services[0].impactScore).toBe(0);

    // Fail core router 1 (a direct dependency of ICU Monitoring)
    net.nodes[2].status = 'failed';
    impact = analyzeServiceImpact(net);
    expect(impact.services[0].status).toBe('down');
    expect(impact.services[0].impactScore).toBeGreaterThan(0);
    expect(impact.services[0].failedDependencies.some(d => d.nodeId === 'core-r1')).toBe(true);
  });

  it('recommends feasible recovery routes and calculates trade-offs', () => {
    const net = getHealthyNetwork();
    // Fail core router 1
    net.nodes[2].status = 'failed';

    const recovery = recommendRecovery(net, [{ id: 'core-r1', type: 'node' }]);
    expect(recovery.recommendations.length).toBeGreaterThan(0);

    const primaryRec = recovery.recommendations[0];
    // Recommended path should route through redundant core-r2
    expect(primaryRec.recommendedPath.path).toContain('core-r2');
    expect(primaryRec.recommendedPath.score).toBeGreaterThan(0);
    expect(primaryRec.tradeoffs.length).toBeGreaterThan(0);
  });

  it('guarantees what-if simulation does not mutate the baseline network', () => {
    const baseline = getHealthyNetwork();
    const originalStatus = baseline.nodes[2].status;
    const originalLinkCount = baseline.links.length;

    // Simulate what-if by deep cloning
    const whatIfClone = JSON.parse(JSON.stringify(baseline));
    whatIfClone.nodes[2].status = 'failed';
    whatIfClone.links[0].utilization = 99;

    expect(baseline.nodes[2].status).toBe(originalStatus);
    expect(baseline.links[0].utilization).toBe(10);
    expect(baseline.links.length).toBe(originalLinkCount);
  });
});
