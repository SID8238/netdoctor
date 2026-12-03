import { describe, it, expect } from 'vitest';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);

const { dijkstra, findAllPaths } = require('../algorithms/dijkstra');
const { bfs, isConnected, findDisconnectedNodes, findConnectedComponents } = require('../algorithms/bfs');
const {
  isValidIPv4,
  isValidSubnetMask,
  getNetworkAddress,
  areInSameSubnet,
  findDuplicateIPs,
  validateNetworkIPs,
} = require('../algorithms/ipValidation');
const { buildGraph } = require('../utils/helpers');

describe('Network Graph & Routing Algorithms', () => {
  const sampleNetwork = {
    nodes: [
      { id: 'nodeA', label: 'Node A', status: 'active' },
      { id: 'nodeB', label: 'Node B', status: 'active' },
      { id: 'nodeC', label: 'Node C', status: 'active' },
      { id: 'nodeD', label: 'Node D', status: 'active' },
      { id: 'nodeIsolated', label: 'Node Isolated', status: 'active' },
    ],
    links: [
      { id: 'linkAB', source: 'nodeA', target: 'nodeB', cost: 1, latency: 5, bandwidth: 1000, status: 'active', utilization: 10, packetLoss: 0 },
      { id: 'linkBC', source: 'nodeB', target: 'nodeC', cost: 2, latency: 10, bandwidth: 1000, status: 'active', utilization: 15, packetLoss: 0 },
      { id: 'linkAC', source: 'nodeA', target: 'nodeC', cost: 10, latency: 50, bandwidth: 100, status: 'active', utilization: 20, packetLoss: 0 },
      { id: 'linkCD', source: 'nodeC', target: 'nodeD', cost: 1, latency: 2, bandwidth: 1000, status: 'active', utilization: 5, packetLoss: 0 },
    ],
  };

  it('computes shortest path using Dijkstra algorithm', () => {
    const graph = buildGraph(sampleNetwork);
    const result = dijkstra(graph, 'nodeA', 'nodeD');

    expect(result.found).toBe(true);
    // Path through B is cost: (1+0.5) + (2+1.0) + (1+0.2) = 4.7 < Direct AC (10+5.0) = 15
    expect(result.path).toEqual(['nodeA', 'nodeB', 'nodeC', 'nodeD']);
    expect(result.totalHops).toBe(3);
    expect(result.links).toEqual(['linkAB', 'linkBC', 'linkCD']);
  });

  it('excludes failed nodes from routing path', () => {
    const graph = buildGraph(sampleNetwork);
    // Exclude nodeB (simulate node failure)
    const result = dijkstra(graph, 'nodeA', 'nodeD', { excludeNodes: new Set(['nodeB']) });

    expect(result.found).toBe(true);
    // Must reroute through direct link AC
    expect(result.path).toEqual(['nodeA', 'nodeC', 'nodeD']);
    expect(result.links).toEqual(['linkAC', 'linkCD']);
  });

  it('excludes failed links from routing path', () => {
    const graph = buildGraph(sampleNetwork);
    // Exclude linkAB (simulate link failure)
    const result = dijkstra(graph, 'nodeA', 'nodeD', { excludeLinks: new Set(['linkAB']) });

    expect(result.found).toBe(true);
    expect(result.path).toEqual(['nodeA', 'nodeC', 'nodeD']);
  });

  it('handles completely disconnected target node correctly', () => {
    const graph = buildGraph(sampleNetwork);
    const result = dijkstra(graph, 'nodeA', 'nodeIsolated');

    expect(result.found).toBe(false);
    expect(result.path).toEqual([]);
    expect(result.totalHops).toBe(0);
    expect(result.totalCost).toBe(Infinity);
  });

  it('finds alternative candidate paths using findAllPaths (K-shortest paths)', () => {
    const graph = buildGraph(sampleNetwork);
    const paths = findAllPaths(graph, 'nodeA', 'nodeC', { maxPaths: 3 });

    expect(paths.length).toBeGreaterThanOrEqual(2);
    expect(paths[0].path).toEqual(['nodeA', 'nodeB', 'nodeC']); // lower cost path first
    expect(paths[1].path).toEqual(['nodeA', 'nodeC']); // alternative direct path
  });

  it('correctly tests connectivity with BFS', () => {
    const graph = buildGraph(sampleNetwork);
    expect(isConnected(graph, 'nodeA', 'nodeD')).toBe(true);
    expect(isConnected(graph, 'nodeA', 'nodeIsolated')).toBe(false);

    // After excluding linkCD, D becomes disconnected
    expect(isConnected(graph, 'nodeA', 'nodeD', { excludeLinks: new Set(['linkCD']) })).toBe(false);
  });

  it('identifies disconnected nodes and partitions connected components', () => {
    const graph = buildGraph(sampleNetwork);
    const disconnected = findDisconnectedNodes(graph);
    expect(disconnected).toContain('nodeIsolated');

    const components = findConnectedComponents(graph);
    expect(components.length).toBe(2);
    const isolatedComp = components.find(c => c.includes('nodeIsolated'));
    expect(isolatedComp).toEqual(['nodeIsolated']);
  });
});

describe('IP & Subnet Validation', () => {
  it('validates IPv4 formats accurately', () => {
    expect(isValidIPv4('192.168.1.1')).toBe(true);
    expect(isValidIPv4('10.0.0.254')).toBe(true);
    expect(isValidIPv4('256.0.0.1')).toBe(false);
    expect(isValidIPv4('10.0.1')).toBe(false);
    expect(isValidIPv4('not-an-ip')).toBe(false);
  });

  it('validates subnet masks correctly', () => {
    expect(isValidSubnetMask('255.255.255.0')).toBe(true);
    expect(isValidSubnetMask('255.255.0.0')).toBe(true);
    expect(isValidSubnetMask('255.255.255.128')).toBe(true);
    expect(isValidSubnetMask('255.255.255.1')).toBe(false);
  });

  it('determines network addresses and subnet membership', () => {
    const netAddr = getNetworkAddress('192.168.1.50', '255.255.255.0');
    expect(netAddr).toBe('192.168.1.0');

    expect(areInSameSubnet('10.0.1.5', '10.0.1.20', '255.255.255.0')).toBe(true);
    expect(areInSameSubnet('10.0.1.5', '10.0.2.5', '255.255.255.0')).toBe(false);
  });

  it('detects duplicate IP addresses across devices', () => {
    const nodes = [
      { id: 'n1', label: 'PC 1', ip: '10.0.1.10' },
      { id: 'n2', label: 'PC 2', ip: '10.0.1.20' },
      { id: 'n3', label: 'PC 3', ip: '10.0.1.10' }, // duplicate of n1
    ];

    const duplicates = findDuplicateIPs(nodes);
    expect(duplicates.length).toBe(1);
    expect(duplicates[0].ip).toBe('10.0.1.10');
    expect(duplicates[0].nodeIds).toEqual(['n1', 'n3']);
  });

  it('validates entire network node IP configurations', () => {
    const nodes = [
      { id: 'n1', label: 'Good Node', ip: '10.0.1.10', subnet: '255.255.255.0' },
      { id: 'n2', label: 'Bad IP', ip: '999.1.1.1', subnet: '255.255.255.0' },
      { id: 'n3', label: 'Bad Mask', ip: '10.0.1.12', subnet: '255.0.255.0' },
    ];

    const issues = validateNetworkIPs(nodes);
    expect(issues.some(i => i.nodeId === 'n2')).toBe(true);
    expect(issues.some(i => i.nodeId === 'n3')).toBe(true);
  });
});
