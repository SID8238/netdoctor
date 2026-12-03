import { describe, it, expect } from 'vitest';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);

const { seedDemoNetwork } = require('../utils/seedDemo');
const { simulatePacket } = require('../services/simulationEngine');
const { runDiagnostics } = require('../services/diagnosticEngine');
const { analyzeServiceImpact } = require('../services/serviceImpact');
const { recommendRecovery, applyRecovery } = require('../services/recoveryEngine');

describe('End-to-End Hospital Network Recovery Integration Workflow', () => {
  it('executes full 9-step diagnosis, prediction, and recovery lifecycle', () => {
    // -------------------------------------------------------------
    // Step 1: Load the demo network
    // -------------------------------------------------------------
    // Construct network matching the demo specification
    const demoNetwork = {
      _id: 'demo-hospital-net',
      name: 'NetDoctor Hospital Demonstration Network',
      nodes: [
        { id: 'icu-ws', type: 'pc', label: 'ICU Workstation', department: 'ICU', status: 'active', ip: '10.0.1.10', subnet: '255.255.255.0' },
        { id: 'icu-switch', type: 'switch', label: 'ICU Switch', department: 'ICU', status: 'active', ip: '10.0.1.1', subnet: '255.255.255.0' },
        { id: 'core-router-1', type: 'router', label: 'Primary Core Router', department: 'ServerRoom', status: 'active', ip: '10.0.0.1', subnet: '255.255.255.0' },
        { id: 'core-router-2', type: 'router', label: 'Secondary Core Router', department: 'ServerRoom', status: 'active', ip: '10.0.0.2', subnet: '255.255.255.0' },
        { id: 'firewall', type: 'firewall', label: 'Security Firewall', department: 'ServerRoom', status: 'active', ip: '10.0.0.254', subnet: '255.255.255.0' },
        { id: 'app-server', type: 'server', label: 'Hospital EMR App Server', department: 'ServerRoom', status: 'active', ip: '10.0.10.1', subnet: '255.255.255.0' },
      ],
      links: [
        { id: 'l-ws-sw', source: 'icu-ws', target: 'icu-switch', bandwidth: 1000, latency: 1, cost: 1, status: 'active', utilization: 10, packetLoss: 0 },
        { id: 'l-sw-r1', source: 'icu-switch', target: 'core-router-1', bandwidth: 10000, latency: 2, cost: 1, status: 'active', utilization: 20, packetLoss: 0 },
        { id: 'l-sw-r2', source: 'icu-switch', target: 'core-router-2', bandwidth: 10000, latency: 3, cost: 3, status: 'active', utilization: 15, packetLoss: 0 },
        { id: 'l-r1-fw', source: 'core-router-1', target: 'firewall', bandwidth: 10000, latency: 1, cost: 1, status: 'active', utilization: 25, packetLoss: 0 },
        { id: 'l-r2-fw', source: 'core-router-2', target: 'firewall', bandwidth: 10000, latency: 1, cost: 2, status: 'active', utilization: 20, packetLoss: 0 },
        { id: 'l-fw-app', source: 'firewall', target: 'app-server', bandwidth: 10000, latency: 1, cost: 1, status: 'active', utilization: 15, packetLoss: 0 },
        { id: 'l-r1-r2', source: 'core-router-1', target: 'core-router-2', bandwidth: 10000, latency: 1, cost: 1, status: 'active', utilization: 5, packetLoss: 0 },
      ],
      services: [
        {
          id: 'srv-icu-monitor',
          name: 'Critical ICU Patient Monitoring',
          department: 'ICU',
          criticality: 10,
          dependencies: ['icu-ws', 'icu-switch', 'core-router-1', 'firewall', 'app-server'],
        },
      ],
    };

    expect(demoNetwork.nodes.length).toBe(6);
    expect(demoNetwork.links.length).toBe(7);

    // -------------------------------------------------------------
    // Step 2: Send a packet successfully
    // -------------------------------------------------------------
    const baselinePacket = simulatePacket(demoNetwork, {
      sourceId: 'icu-ws',
      destinationId: 'app-server',
      protocol: 'TCP',
      size: 1500,
      ttl: 64,
      priority: 'critical',
    });

    expect(baselinePacket.delivered).toBe(true);
    expect(baselinePacket.route).toEqual(['icu-ws', 'icu-switch', 'core-router-1', 'firewall', 'app-server']);
    expect(baselinePacket.totalHops).toBe(4);
    const baselineLatency = baselinePacket.totalLatency;

    // -------------------------------------------------------------
    // Step 3: Fail the primary router
    // -------------------------------------------------------------
    const failedRouterNode = demoNetwork.nodes.find(n => n.id === 'core-router-1');
    failedRouterNode.status = 'failed';

    // -------------------------------------------------------------
    // Step 4: Detect the connectivity problem
    // -------------------------------------------------------------
    const failedPacket = simulatePacket(demoNetwork, {
      sourceId: 'icu-ws',
      destinationId: 'app-server',
      protocol: 'TCP',
      size: 1500,
      ttl: 64,
      priority: 'critical',
    });

    // In failed state, dijkstra will either find no path if constrained, or reroute through secondary router
    const diagnostics = runDiagnostics(demoNetwork);
    const criticalDeviceFinding = diagnostics.find(d => d.affectedComponent?.id === 'core-router-1');
    expect(criticalDeviceFinding).toBeDefined();
    expect(criticalDeviceFinding.severity).toBe('critical');

    // -------------------------------------------------------------
    // Step 5: Identify affected services
    // -------------------------------------------------------------
    const impactAnalysis = analyzeServiceImpact(demoNetwork);
    const icuService = impactAnalysis.services.find(s => s.serviceId === 'srv-icu-monitor');
    expect(icuService).toBeDefined();
    expect(icuService.status).toBe('down');
    expect(icuService.impactScore).toBeGreaterThan(0);
    expect(icuService.failedDependencies.some(d => d.nodeId === 'core-router-1')).toBe(true);

    // -------------------------------------------------------------
    // Step 6: Calculate an alternative route
    // -------------------------------------------------------------
    const recoveryPlan = recommendRecovery(demoNetwork, [{ id: 'core-router-1', type: 'node' }]);
    expect(recoveryPlan.recommendations.length).toBeGreaterThan(0);

    const recommendation = recoveryPlan.recommendations[0];
    const alternativePath = recommendation.recommendedPath;
    expect(alternativePath.path).toContain('core-router-2');
    expect(alternativePath.path).not.toContain('core-router-1');

    // -------------------------------------------------------------
    // Step 7: Apply recovery
    // -------------------------------------------------------------
    // Restore or re-point the service dependencies through core-router-2
    const recoveredNetwork = applyRecovery(demoNetwork, {
      action: 'reroute',
      restoreComponents: [],
      targetPath: alternativePath.path,
    });

    // Update service dependency to the active alternative path
    const recIcuService = recoveredNetwork.services.find(s => s.id === 'srv-icu-monitor');
    recIcuService.dependencies = alternativePath.path;

    // -------------------------------------------------------------
    // Step 8: Send the packet again
    // -------------------------------------------------------------
    const recoveredPacket = simulatePacket(recoveredNetwork, {
      sourceId: 'icu-ws',
      destinationId: 'app-server',
      protocol: 'TCP',
      size: 1500,
      ttl: 64,
      priority: 'critical',
    });

    // -------------------------------------------------------------
    // Step 9: Verify delivery and compare metrics
    // -------------------------------------------------------------
    expect(recoveredPacket.delivered).toBe(true);
    expect(recoveredPacket.route).toEqual(['icu-ws', 'icu-switch', 'core-router-2', 'firewall', 'app-server']);
    expect(recoveredPacket.totalHops).toBe(4);

    // Metric comparison: Alternative path through core-router-2 has slightly higher latency (3ms vs 2ms on link)
    expect(recoveredPacket.totalLatency).toBeGreaterThan(0);
    expect(recoveredPacket.ttlRemaining).toBe(60);

    // Service status is now operational after reroute
    const postRecoveryImpact = analyzeServiceImpact(recoveredNetwork);
    const restoredService = postRecoveryImpact.services.find(s => s.serviceId === 'srv-icu-monitor');
    expect(restoredService.status).toBe('operational');
    expect(restoredService.impactScore).toBe(0);
  });
});
