/**
 * NetDoctor Diagnostic Engine Service
 * Executes automated rule-based analysis across topology, configurations,
 * performance metrics, and connectivity to detect anomalies and root causes.
 */

const { generateId, buildGraph } = require('../utils/helpers');
const { dijkstra } = require('../algorithms/dijkstra');
let ipValidationModule;
try {
  ipValidationModule = require('../algorithms/ipValidation');
} catch (e) {
  ipValidationModule = {};
}

/**
 * Validates whether an IPv4 address string is well-formed.
 * @param {string} ip - IP address string
 * @returns {boolean}
 */
function isValidIPv4(ip) {
  if (typeof ip !== 'string') return false;
  const parts = ip.trim().split('.');
  if (parts.length !== 4) return false;
  return parts.every(part => {
    if (!/^\d+$/.test(part)) return false;
    const num = parseInt(part, 10);
    return num >= 0 && num <= 255 && (part === '0' || !part.startsWith('0'));
  });
}

/**
 * Converts IPv4 dot-decimal string to 32-bit unsigned integer.
 * @param {string} ip - IPv4 address
 * @returns {number}
 */
function ipToLong(ip) {
  return ip.split('.').reduce((acc, octet) => ((acc << 8) + parseInt(octet, 10)) >>> 0, 0);
}

/**
 * Determines whether two IPv4 addresses share the same subnet under a given mask.
 * @param {string} ip1 - First IP address
 * @param {string} ip2 - Second IP address
 * @param {string} [mask='255.255.255.0'] - Subnet mask
 * @returns {boolean}
 */
function checkSubnetMatch(ip1, ip2, mask = '255.255.255.0') {
  if (!isValidIPv4(ip1) || !isValidIPv4(ip2)) return true; // Skip if invalid
  const maskLong = isValidIPv4(mask) ? ipToLong(mask) : ipToLong('255.255.255.0');
  const net1 = (ipToLong(ip1) & maskLong) >>> 0;
  const net2 = (ipToLong(ip2) & maskLong) >>> 0;
  return net1 === net2;
}

/**
 * Executes a comprehensive diagnostic scan across the network topology.
 * Evaluates failed devices, failed links, broken service paths, IP configuration flaws,
 * latency thresholds, high utilization, packet loss, and fan-out bottlenecks.
 *
 * @param {Object} network - The network topology data
 * @returns {Array<Object>} Array of standardized diagnostic findings
 */
function runDiagnostics(network) {
  const findings = [];
  if (!network) return findings;

  const nodes = Array.isArray(network.nodes) ? network.nodes : [];
  const links = Array.isArray(network.links) ? network.links : [];
  const services = Array.isArray(network.services) ? network.services : [];

  const nodeMap = new Map(nodes.map(n => [n.id, n]));

  // Build an active graph (excluding failed components) for path connectivity checks
  const activeNodes = nodes.filter(n => n.status !== 'failed');
  const activeLinks = links.filter(l => l.status !== 'failed');
  const activeGraph = buildGraph({ nodes: activeNodes, links: activeLinks });

  // 1. Check for Failed Devices
  for (const node of nodes) {
    if (node.status === 'failed') {
      findings.push({
        id: generateId(),
        title: `Failed Network Device: ${node.label || node.name || node.id}`,
        severity: 'critical',
        category: 'reliability',
        affectedComponent: {
          id: node.id,
          type: 'node',
          label: node.label || node.name || node.id
        },
        evidence: [
          `Device operational status is 'failed'`,
          `Device type: ${node.type || 'generic'}`,
          `Configured IP: ${node.ip || 'Unassigned'}`
        ],
        cause: 'Hardware failure, unhandled crash, or power disconnection.',
        recommendation: 'Inspect physical hardware and power supply, examine console logs, or replace unit.',
        confidence: 1.0,
        timestamp: new Date()
      });
    }
  }

  // 2. Check for Failed Links
  for (const link of links) {
    if (link.status === 'failed') {
      findings.push({
        id: generateId(),
        title: `Failed Network Link: ${link.id}`,
        severity: 'critical',
        category: 'reliability',
        affectedComponent: {
          id: link.id,
          type: 'link',
          label: `${link.source} <-> ${link.target}`
        },
        evidence: [
          `Link operational status is 'failed'`,
          `Connected endpoints: ${link.source} and ${link.target}`,
          `Provisioned bandwidth: ${link.bandwidth || 'unknown'} Mbps`
        ],
        cause: 'Physical cable disconnection, optical transceiver failure, or interface shutdown.',
        recommendation: 'Inspect physical cabling, verify port transceiver status, and re-enable interface.',
        confidence: 1.0,
        timestamp: new Date()
      });
    }
  }

  // 3. Check for No Path Issues on Services
  for (const service of services) {
    const dependencies = service.dependencies || service.nodes || [];
    if (Array.isArray(dependencies) && dependencies.length >= 2) {
      let brokenSegmentFound = false;

      for (let i = 0; i < dependencies.length - 1; i++) {
        const u = dependencies[i];
        const v = dependencies[i + 1];

        // Check if endpoints exist and are active
        const nodeU = nodeMap.get(u);
        const nodeV = nodeMap.get(v);

        let pathResult = null;
        if (nodeU && nodeU.status !== 'failed' && nodeV && nodeV.status !== 'failed') {
          try {
            pathResult = dijkstra(activeGraph, u, v);
          } catch (e) {
            pathResult = null;
          }
        }

        const hasValidPath = pathResult && (
          (Array.isArray(pathResult) && pathResult.length > 1) ||
          (pathResult.path && pathResult.path.length > 1)
        );

        if (!hasValidPath) {
          brokenSegmentFound = true;
          findings.push({
            id: generateId(),
            title: `Service Path Disruption: ${service.name || service.serviceName || service.id}`,
            severity: 'critical',
            category: 'connectivity',
            affectedComponent: {
              id: service.id || service.serviceId || 'unknown-service',
              type: 'service',
              label: service.name || service.serviceName || service.id
            },
            evidence: [
              `No active network path connecting dependency nodes '${u}' and '${v}'`,
              `Service criticality: ${service.criticality || 'normal'}`,
              `Hospital department: ${service.department || 'General'}`
            ],
            cause: 'Network partition or failed intermediate nodes/links disconnecting service dependencies.',
            recommendation: 'Restore intermediate link/node availability or execute dynamic reroute via backup path.',
            confidence: 0.95,
            timestamp: new Date()
          });
          break; // Avoid spamming multiple path findings for the same service
        }
      }
    }
  }

  // 4. Check for Duplicate IPs
  let duplicateIPMap = new Map();
  if (ipValidationModule && typeof ipValidationModule.findDuplicateIPs === 'function') {
    try {
      const dupes = ipValidationModule.findDuplicateIPs(nodes);
      if (Array.isArray(dupes)) {
        for (const item of dupes) {
          const ip = item.ip;
          const nodeIds = item.nodes || item.nodeIds || [];
          if (ip && nodeIds.length > 1) {
            duplicateIPMap.set(ip, nodeIds);
          }
        }
      }
    } catch (e) {
      // Fallback to internal duplicate check
    }
  }

  if (duplicateIPMap.size === 0) {
    // Internal duplicate IP detection
    const ipGroups = new Map();
    for (const node of nodes) {
      if (node.ip && typeof node.ip === 'string') {
        const cleanIp = node.ip.trim();
        if (cleanIp !== '0.0.0.0' && cleanIp !== '127.0.0.1' && cleanIp !== '') {
          if (!ipGroups.has(cleanIp)) ipGroups.set(cleanIp, []);
          ipGroups.get(cleanIp).push(node);
        }
      }
    }
    for (const [ip, nodeList] of ipGroups.entries()) {
      if (nodeList.length > 1) {
        duplicateIPMap.set(ip, nodeList.map(n => n.id));
      }
    }
  }

  for (const [ip, nodeIds] of duplicateIPMap.entries()) {
    const primaryNode = nodeMap.get(nodeIds[0]) || { id: nodeIds[0], label: nodeIds[0] };
    findings.push({
      id: generateId(),
      title: `Duplicate IP Address Conflict: ${ip}`,
      severity: 'high',
      category: 'configuration',
      affectedComponent: {
        id: primaryNode.id,
        type: 'node',
        label: primaryNode.label || primaryNode.name || primaryNode.id
      },
      evidence: [
        `IP address ${ip} is simultaneously configured on nodes: ${nodeIds.join(', ')}`
      ],
      cause: 'IP address collision resulting from conflicting static IP assignment or overlapping DHCP scope.',
      recommendation: 'Reassign a unique IP address or configure a dedicated DHCP reservation.',
      confidence: 0.98,
      timestamp: new Date()
    });
  }

  // 5. Check for Invalid IPs & Subnet Configuration Issues
  let invalidNodes = [];
  if (ipValidationModule && typeof ipValidationModule.validateNetworkIPs === 'function') {
    try {
      const invalidResults = ipValidationModule.validateNetworkIPs(nodes);
      if (Array.isArray(invalidResults)) {
        // Exclude DUPLICATE_IP since it is already diagnosed in step 4 above
        invalidNodes = invalidResults.filter((r) => r.issue !== 'DUPLICATE_IP');
      }
    } catch (e) {
      invalidNodes = [];
    }
  }

  if (invalidNodes.length === 0) {
    for (const node of nodes) {
      if (node.ip && !isValidIPv4(node.ip)) {
        invalidNodes.push({
          nodeId: node.id,
          ip: node.ip,
          label: node.label,
          issue: 'INVALID_IPV4',
          detail: `IP "${node.ip}" is not a valid IPv4 address`,
        });
      }
    }
  }

  for (const item of invalidNodes) {
    const nodeId = item.nodeId || item.id;
    const node = nodeMap.get(nodeId) || item;
    const isMissing = item.issue === 'MISSING_IP';
    const isMask = item.issue === 'INVALID_SUBNET_MASK';

    const title = isMissing
      ? `Missing IP Configuration on Device: ${node.label || node.name || nodeId}`
      : isMask
      ? `Invalid Subnet Mask on Device: ${node.label || node.name || nodeId}`
      : `Invalid IP Configuration on Device: ${node.label || node.name || nodeId}`;

    const evidenceText =
      item.detail ||
      `Device has an invalid IP address format: '${item.ip || node.ip || 'Unassigned'}'`;

    const recommendationText = isMissing
      ? 'Assign a valid static IP address or verify DHCP client lease configuration.'
      : isMask
      ? 'Configure a valid subnet mask conforming to CIDR boundary standards (e.g., 255.255.255.0).'
      : 'Update device IP address to conform to standard IPv4 dot-decimal notation.';

    findings.push({
      id: generateId(),
      title,
      severity: 'high',
      category: 'configuration',
      affectedComponent: {
        id: nodeId,
        type: 'node',
        label: node.label || node.name || nodeId,
      },
      evidence: [evidenceText],
      cause: 'Configuration syntax error, unassigned interface parameter, or corrupted octet value.',
      recommendation: recommendationText,
      confidence: 1.0,
      timestamp: new Date(),
    });
  }

  // 6. Check for Subnet Mismatches on Connected Links
  for (const link of links) {
    const sourceNode = nodeMap.get(link.source);
    const targetNode = nodeMap.get(link.target);

    if (sourceNode && targetNode && sourceNode.ip && targetNode.ip) {
      // Routers, gateways, and firewalls route across differing subnets.
      // Layer-2 switches bridge broadcast domains across VLANs without enforcing host IP subnets.
      const canBridgeDifferentSubnets = (n) =>
        n && (n.type === 'router' || n.type === 'gateway' || n.type === 'firewall' || n.type === 'switch');
      if (!canBridgeDifferentSubnets(sourceNode) && !canBridgeDifferentSubnets(targetNode)) {
        let isMatch = true;
        if (ipValidationModule && typeof ipValidationModule.areInSameSubnet === 'function') {
          try {
            isMatch = ipValidationModule.areInSameSubnet(sourceNode.ip, targetNode.ip, sourceNode.subnetMask || targetNode.subnetMask || '255.255.255.0');
          } catch (e) {
            isMatch = checkSubnetMatch(sourceNode.ip, targetNode.ip, sourceNode.subnetMask);
          }
        } else {
          isMatch = checkSubnetMatch(sourceNode.ip, targetNode.ip, sourceNode.subnetMask || targetNode.subnetMask);
        }

        if (!isMatch) {
          findings.push({
            id: generateId(),
            title: `Subnet Mismatch on Link: ${link.id}`,
            severity: 'medium',
            category: 'configuration',
            affectedComponent: {
              id: link.id,
              type: 'link',
              label: `${link.source} <-> ${link.target}`
            },
            evidence: [
              `Directly connected nodes reside on differing IP subnets:`,
              `${sourceNode.label || sourceNode.id}: ${sourceNode.ip}`,
              `${targetNode.label || targetNode.id}: ${targetNode.ip}`
            ],
            cause: 'Endpoints connected on the same layer-2 broadcast domain are configured with mismatched subnets without a router.',
            recommendation: 'Reconfigure both node interfaces with identical subnet masks and prefixes or route via a layer-3 gateway.',
            confidence: 0.88,
            timestamp: new Date()
          });
        }
      }
    }
  }

  // 7. Check for High Latency Links (latency > 50ms)
  for (const link of links) {
    if (typeof link.latency === 'number' && link.latency > 50) {
      findings.push({
        id: generateId(),
        title: `High Latency Detected on Link: ${link.id}`,
        severity: 'medium',
        category: 'performance',
        affectedComponent: {
          id: link.id,
          type: 'link',
          label: `${link.source} <-> ${link.target}`
        },
        evidence: [
          `Measured link latency is ${link.latency}ms (threshold: 50ms)`,
          `Endpoints: ${link.source} and ${link.target}`
        ],
        cause: 'Physical cable distance, degradation in transmission medium, or switch queuing delay.',
        recommendation: 'Verify physical link integrity, test cable attenuation, or re-route latency-sensitive traffic.',
        confidence: 0.90,
        timestamp: new Date()
      });
    }
  }

  // 8. Check for High Utilization Links (utilization > 80%)
  for (const link of links) {
    if (typeof link.utilization === 'number' && link.utilization > 80) {
      findings.push({
        id: generateId(),
        title: `High Utilization on Link: ${link.id}`,
        severity: 'medium',
        category: 'performance',
        affectedComponent: {
          id: link.id,
          type: 'link',
          label: `${link.source} <-> ${link.target}`
        },
        evidence: [
          `Link utilization reached ${link.utilization}% (threshold: 80%)`,
          `Bandwidth capacity: ${link.bandwidth || 100} Mbps`
        ],
        cause: 'High traffic volume saturating available link bandwidth.',
        recommendation: 'Apply QoS traffic shaping, balance traffic across alternative links, or upgrade bandwidth.',
        confidence: 0.92,
        timestamp: new Date()
      });
    }
  }

  // 9. Check for High Packet Loss Links (packetLoss > 5%)
  for (const link of links) {
    if (typeof link.packetLoss === 'number' && link.packetLoss > 5) {
      findings.push({
        id: generateId(),
        title: `High Packet Loss on Link: ${link.id}`,
        severity: 'high',
        category: 'reliability',
        affectedComponent: {
          id: link.id,
          type: 'link',
          label: `${link.source} <-> ${link.target}`
        },
        evidence: [
          `Link packet loss measured at ${link.packetLoss}% (threshold: 5%)`,
          `Endpoints: ${link.source} and ${link.target}`
        ],
        cause: 'Hardware interface CRC errors, port buffer exhaustion, or electromagnetic interference.',
        recommendation: 'Check switch interface error counters, inspect patch cabling, and verify optical transceiver levels.',
        confidence: 0.95,
        timestamp: new Date()
      });
    }
  }

  // 10. Bottleneck Detection (node with degree > 4 and any connected link utilization > 70%)
  const nodeIncidentLinks = new Map();
  for (const node of nodes) {
    nodeIncidentLinks.set(node.id, []);
  }
  for (const link of links) {
    if (nodeIncidentLinks.has(link.source)) {
      nodeIncidentLinks.get(link.source).push(link);
    }
    if (nodeIncidentLinks.has(link.target)) {
      nodeIncidentLinks.get(link.target).push(link);
    }
  }

  for (const [nodeId, incidentLinks] of nodeIncidentLinks.entries()) {
    const degree = incidentLinks.length;
    if (degree > 4) {
      const highUtilLink = incidentLinks.find(l => typeof l.utilization === 'number' && l.utilization > 70);
      if (highUtilLink) {
        const node = nodeMap.get(nodeId) || { id: nodeId, label: nodeId };
        findings.push({
          id: generateId(),
          title: `Network Bottleneck Node: ${node.label || node.name || nodeId}`,
          severity: 'medium',
          category: 'performance',
          affectedComponent: {
            id: nodeId,
            type: 'node',
            label: node.label || node.name || nodeId
          },
          evidence: [
            `Node fan-out degree is ${degree} (> 4 links)`,
            `Connected link ${highUtilLink.id} has high utilization at ${highUtilLink.utilization}% (> 70%)`
          ],
          cause: 'Traffic convergence on a high-degree hub causing local congestion and forwarding delays.',
          recommendation: 'Offload connections across secondary switches or aggregate links with 802.3ad LACP.',
          confidence: 0.85,
          timestamp: new Date()
        });
      }
    }
  }

  return findings;
}

module.exports = {
  runDiagnostics
};
