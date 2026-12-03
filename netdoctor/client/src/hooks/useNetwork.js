import { useMemo, useCallback } from 'react';
import { useNetworkContext } from '../context/NetworkContext';

export function useNetwork() {
  const context = useNetworkContext();
  const { currentNetwork, loadNetwork, refreshNetwork } = context;

  const nodes = useMemo(() => currentNetwork?.nodes || [], [currentNetwork]);
  const links = useMemo(() => currentNetwork?.links || [], [currentNetwork]);
  const services = useMemo(() => currentNetwork?.services || [], [currentNetwork]);

  const stats = useMemo(() => {
    const totalNodes = nodes.length;
    const activeNodes = nodes.filter((n) => n.status === 'active' || n.status === 'healthy').length;
    const failedNodes = nodes.filter((n) => n.status === 'failed' || n.status === 'critical').length;
    const warningNodes = nodes.filter((n) => n.status === 'warning' || n.status === 'degraded').length;

    const totalLinks = links.length;
    const activeLinks = links.filter((l) => l.status === 'active').length;
    const failedLinks = links.filter((l) => l.status === 'failed').length;

    return {
      totalNodes,
      activeNodes,
      failedNodes,
      warningNodes,
      totalLinks,
      activeLinks,
      failedLinks,
    };
  }, [nodes, links]);

  const findNode = useCallback((id) => nodes.find((n) => n.id === id), [nodes]);
  const findLink = useCallback((id) => links.find((l) => l.id === id), [links]);

  const getNodeNeighbors = useCallback(
    (nodeId) => {
      const neighborIds = new Set();
      links.forEach((l) => {
        if (l.source === nodeId) neighborIds.add(l.target);
        if (l.target === nodeId) neighborIds.add(l.source);
      });
      return Array.from(neighborIds).map((id) => nodes.find((n) => n.id === id)).filter(Boolean);
    },
    [nodes, links]
  );

  return {
    ...context,
    networkId: currentNetwork?._id,
    nodes,
    links,
    services,
    stats,
    findNode,
    findLink,
    getNodeNeighbors,
  };
}

export default useNetwork;
