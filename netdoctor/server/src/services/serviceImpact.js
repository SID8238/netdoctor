/**
 * NetDoctor Service Impact Service
 * Evaluates operational availability, dependency chains, reachability fractions,
 * and clinical impact scores for all defined hospital application services.
 */

const { buildGraph } = require('../utils/helpers');
const { dijkstra, findAllPaths } = require('../algorithms/dijkstra');

/**
 * Normalizes service criticality into a 0-100 numerical weight.
 * @param {string|number} crit
 * @returns {number}
 */
function getCriticalityWeight(crit) {
  if (typeof crit === 'number') {
    return Math.max(0, Math.min(100, crit));
  }
  const level = (crit || '').toString().toLowerCase();
  switch (level) {
    case 'critical':
      return 100;
    case 'high':
      return 75;
    case 'medium':
    case 'normal':
      return 50;
    case 'low':
      return 25;
    default:
      return 50;
  }
}

/**
 * Analyzes the impact of network conditions and component failures on clinical hospital services.
 *
 * @param {Object} network - The network topology data containing nodes, links, and services
 * @returns {Object} Comprehensive service impact report including per-service status and executive summary
 */
function analyzeServiceImpact(network) {
  const defaultSummary = {
    totalServices: 0,
    operational: 0,
    degraded: 0,
    down: 0,
    criticalAffected: 0
  };

  if (!network) {
    return {
      services: [],
      summary: defaultSummary,
      timestamp: new Date()
    };
  }

  const nodes = Array.isArray(network.nodes) ? network.nodes : [];
  const links = Array.isArray(network.links) ? network.links : [];
  const services = Array.isArray(network.services) ? network.services : [];

  const nodeMap = new Map(nodes.map(n => [n.id, n]));

  // Active graph: excludes failed devices and failed links
  const activeNodes = nodes.filter(n => n.status !== 'failed');
  const activeLinks = links.filter(l => l.status !== 'failed');
  const activeGraph = buildGraph({ nodes: activeNodes, links: activeLinks });

  // Full topology graph: represents physical infrastructure
  const fullGraph = buildGraph({ nodes, links });

  const serviceResults = [];

  for (const service of services) {
    const serviceId = service.id || service.serviceId || 'unknown-service';
    const serviceName = service.name || service.serviceName || serviceId;
    const department = service.department || 'Hospital Operations';
    const criticality = service.criticality || 'medium';
    const critWeight = getCriticalityWeight(criticality);

    const dependencies = Array.isArray(service.dependencies)
      ? service.dependencies
      : (Array.isArray(service.nodes) ? service.nodes : []);

    const failedDependencies = [];
    const brokenSegments = [];
    const alternativePaths = [];

    // 1. Check if all dependency nodes exist and are active
    for (const depId of dependencies) {
      const node = nodeMap.get(depId);
      if (!node) {
        failedDependencies.push({
          nodeId: depId,
          label: depId,
          reason: 'Dependency node not found in network topology'
        });
      } else if (node.status === 'failed') {
        failedDependencies.push({
          nodeId: depId,
          label: node.label || node.name || depId,
          reason: `Node status is '${node.status}'`
        });
      }
    }

    // 2. Check path reachability between consecutive dependency nodes
    let totalSegments = 0;
    let connectedSegments = 0;

    if (dependencies.length >= 2) {
      totalSegments = dependencies.length - 1;

      for (let i = 0; i < dependencies.length - 1; i++) {
        const from = dependencies[i];
        const to = dependencies[i + 1];

        const nodeFrom = nodeMap.get(from);
        const nodeTo = nodeMap.get(to);

        let activePathResult = null;
        if (nodeFrom && nodeFrom.status !== 'failed' && nodeTo && nodeTo.status !== 'failed') {
          try {
            activePathResult = dijkstra(activeGraph, from, to);
          } catch (e) {
            activePathResult = null;
          }
        }

        const hasActivePath = activePathResult && (
          (Array.isArray(activePathResult) && activePathResult.length > 1) ||
          (activePathResult.path && activePathResult.path.length > 1)
        );

        if (hasActivePath) {
          connectedSegments++;
        } else {
          // Identify cause of disruption for this segment
          let breakReason = 'No active path connecting endpoints';
          if (!nodeFrom || nodeFrom.status === 'failed') {
            breakReason = `Source node '${from}' is failed or unavailable`;
          } else if (!nodeTo || nodeTo.status === 'failed') {
            breakReason = `Destination node '${to}' is failed or unavailable`;
          } else {
            breakReason = `Intermediate links or transit switches between '${from}' and '${to}' are offline`;
          }

          brokenSegments.push({
            from,
            to,
            reason: breakReason
          });

          // Check if alternative paths exist on the physical topology
          let altPathArr = [];
          let altLatency = 0;
          let altAvailable = false;

          try {
            // First check if any other path exists in activeGraph
            const activeAlt = dijkstra(activeGraph, from, to);
            if (activeAlt && ((Array.isArray(activeAlt) && activeAlt.length > 1) || (activeAlt.path && activeAlt.path.length > 1))) {
              altPathArr = Array.isArray(activeAlt) ? activeAlt : activeAlt.path;
              altLatency = activeAlt.distance || 0;
              altAvailable = true;
            }
          } catch (e) {}

          if (!altAvailable) {
            // Check full physical topology to identify potential restoration path
            try {
              if (typeof findAllPaths === 'function') {
                const candidates = findAllPaths(fullGraph, from, to, 3);
                if (Array.isArray(candidates) && candidates.length > 0) {
                  const candidate = candidates[0];
                  altPathArr = Array.isArray(candidate) ? candidate : (candidate.path || []);
                  altLatency = candidate.latency || candidate.distance || 0;
                }
              }
            } catch (e) {}

            if (altPathArr.length === 0) {
              try {
                const physicalPath = dijkstra(fullGraph, from, to);
                if (physicalPath) {
                  altPathArr = Array.isArray(physicalPath) ? physicalPath : (physicalPath.path || []);
                  altLatency = physicalPath.distance || 0;
                }
              } catch (e) {}
            }
          }

          alternativePaths.push({
            from,
            to,
            path: altPathArr,
            latency: Number(altLatency.toFixed(2)),
            available: altAvailable
          });
        }
      }
    } else if (dependencies.length === 1) {
      totalSegments = 1;
      const singleNode = nodeMap.get(dependencies[0]);
      connectedSegments = (singleNode && singleNode.status !== 'failed') ? 1 : 0;
      if (connectedSegments === 0) {
        brokenSegments.push({
          from: dependencies[0],
          to: dependencies[0],
          reason: 'Single dependency endpoint is offline'
        });
      }
    } else {
      totalSegments = 1;
      connectedSegments = 1;
    }

    // 3. Calculate service reachability fraction (0 - 1)
    let reachability = 1;
    if (totalSegments > 0) {
      reachability = Number((connectedSegments / totalSegments).toFixed(2));
      // If critical dependency hardware failed, cap reachability
      if (failedDependencies.length > 0 && reachability === 1) {
        reachability = 0.5;
      }
    } else if (failedDependencies.length > 0) {
      reachability = 0;
    }

    let status = 'operational';
    if (reachability === 0 || failedDependencies.length > 0) {
      status = 'down';
    } else if (reachability < 1) {
      status = 'degraded';
    }

    // 4. Calculate impact score: criticality * (1 - reachability_fraction)
    const impactScore = Math.round(critWeight * (1 - reachability));

    // Recommendation synthesis
    let recommendation = 'Service is operating normally with full dependency reachability.';
    if (status === 'down') {
      recommendation = `CRITICAL: Service is offline. Immediate recovery required for failed dependencies: ${failedDependencies.map(d => d.nodeId).join(', ') || 'broken path segments'}.`;
    } else if (status === 'degraded') {
      recommendation = `Service degraded (${brokenSegments.length} segment(s) disconnected). Reroute traffic via standby links or resolve link saturation.`;
    }

    serviceResults.push({
      serviceId,
      serviceName,
      department,
      criticality,
      status,
      reachability,
      impactScore,
      failedDependencies,
      brokenSegments,
      alternativePaths,
      recommendation
    });
  }

  // Summary aggregation
  const summary = {
    totalServices: serviceResults.length,
    operational: serviceResults.filter(s => s.status === 'operational').length,
    degraded: serviceResults.filter(s => s.status === 'degraded').length,
    down: serviceResults.filter(s => s.status === 'down').length,
    criticalAffected: serviceResults.filter(s => {
      const isCrit = s.criticality === 'critical' || getCriticalityWeight(s.criticality) >= 80;
      return isCrit && s.status !== 'operational';
    }).length
  };

  return {
    services: serviceResults,
    summary,
    timestamp: new Date()
  };
}

module.exports = {
  analyzeServiceImpact
};
