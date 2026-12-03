import { useState, useCallback, useRef, useEffect } from 'react';
import { sendPacket as apiSendPacket } from '../api/simulation';

export function useSimulation(network) {
  const [isSimulating, setIsSimulating] = useState(false);
  const [packetResult, setPacketResult] = useState(null);
  const [error, setError] = useState(null);

  // Playback state
  const [currentHopIndex, setCurrentHopIndex] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const timerRef = useRef(null);

  // Fallback route calculator if server simulation is offline
  const computeLocalRoute = useCallback(
    (sourceId, targetId, protocol = 'TCP', packetSize = 1500, ttl = 64) => {
      if (!network || !network.nodes || !network.links) return null;

      const nodes = network.nodes;
      const links = network.links;

      // Check if source or target is failed
      const srcNode = nodes.find((n) => n.id === sourceId);
      const dstNode = nodes.find((n) => n.id === targetId);

      if (!srcNode || !dstNode) {
        return {
          delivered: false,
          failureReason: 'Source or destination device does not exist',
          totalLatency: 0,
          hops: [],
        };
      }

      if (srcNode.status === 'failed') {
        return {
          delivered: false,
          failureReason: `Source device '${srcNode.label}' is currently failed/offline`,
          totalLatency: 0,
          hops: [],
        };
      }

      // BFS for shortest active path
      const queue = [[sourceId]];
      const visited = new Set([sourceId]);
      let foundPath = null;

      while (queue.length > 0) {
        const path = queue.shift();
        const curr = path[path.length - 1];

        if (curr === targetId) {
          foundPath = path;
          break;
        }

        // Active neighbors
        const neighborEdges = links.filter(
          (l) =>
            l.status !== 'failed' &&
            ((l.source === curr && !visited.has(l.target)) ||
              (l.target === curr && !visited.has(l.source)))
        );

        for (const edge of neighborEdges) {
          const nextNodeId = edge.source === curr ? edge.target : edge.source;
          const nextNode = nodes.find((n) => n.id === nextNodeId);

          if (nextNode && nextNode.status !== 'failed') {
            visited.add(nextNodeId);
            queue.push([...path, nextNodeId]);
          }
        }
      }

      if (!foundPath) {
        return {
          delivered: false,
          failureReason: 'No operational route available (link or intermediate node down)',
          totalLatency: 0,
          hops: [],
        };
      }

      // Construct hops
      const hops = [];
      let cumulativeLatency = 0;
      let remainingTtl = ttl;
      let delivered = true;
      let failureReason = null;

      for (let i = 0; i < foundPath.length - 1; i++) {
        const u = foundPath[i];
        const v = foundPath[i + 1];
        const edge = links.find(
          (l) => (l.source === u && l.target === v) || (l.source === v && l.target === u)
        );

        const hopLatency = (edge?.latency || 2) + Math.random() * 1.5;
        cumulativeLatency += hopLatency;
        remainingTtl -= 1;

        if (remainingTtl <= 0) {
          delivered = false;
          failureReason = 'TTL expired in transit';
          hops.push({
            hopIndex: i + 1,
            from: u,
            to: v,
            latency: hopLatency,
            cumulativeLatency,
            ttl: 0,
            status: 'dropped',
            details: 'Time To Live exceeded',
          });
          break;
        }

        hops.push({
          hopIndex: i + 1,
          from: u,
          to: v,
          latency: hopLatency,
          cumulativeLatency,
          ttl: remainingTtl,
          status: 'success',
          details: `${protocol} Packet (${packetSize}B) transmitted`,
        });
      }

      return {
        delivered,
        failureReason,
        totalLatency: cumulativeLatency,
        hops,
        path: foundPath,
        protocol,
        packetSize,
        priority: 'normal',
      };
    },
    [network]
  );

  const sendPacket = useCallback(
    async (params) => {
      setIsSimulating(true);
      setError(null);
      setCurrentHopIndex(0);
      setIsPlaying(false);

      try {
        let result = null;
        if (network?._id && network._id !== 'demo-network-001') {
          try {
            result = await apiSendPacket(network._id, params);
          } catch (e) {
            console.warn('API sendPacket fallback to local solver:', e);
            result = computeLocalRoute(
              params.source,
              params.destination,
              params.protocol,
              params.packetSize,
              params.ttl
            );
          }
        } else {
          result = computeLocalRoute(
            params.source,
            params.destination,
            params.protocol,
            params.packetSize,
            params.ttl
          );
        }

        setPacketResult(result);
        setIsPlaying(true);
        setCurrentHopIndex(0);
        return result;
      } catch (err) {
        setError(err.message || 'Simulation failed');
        return null;
      } finally {
        setIsSimulating(false);
      }
    },
    [network, computeLocalRoute]
  );

  // Playback timer loop
  useEffect(() => {
    if (!isPlaying || !packetResult || !packetResult.hops || packetResult.hops.length === 0) {
      return;
    }

    timerRef.current = setTimeout(() => {
      setCurrentHopIndex((prev) => {
        if (prev < packetResult.hops.length - 1) {
          return prev + 1;
        } else {
          setIsPlaying(false);
          return prev;
        }
      });
    }, 900);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [isPlaying, currentHopIndex, packetResult]);

  const pause = useCallback(() => {
    setIsPlaying(false);
  }, []);

  const resume = useCallback(() => {
    if (packetResult && packetResult.hops && packetResult.hops.length > 0) {
      if (currentHopIndex >= packetResult.hops.length - 1) {
        setCurrentHopIndex(0);
      }
      setIsPlaying(true);
    }
  }, [packetResult, currentHopIndex]);

  const replay = useCallback(() => {
    setCurrentHopIndex(0);
    setIsPlaying(true);
  }, []);

  const reset = useCallback(() => {
    setIsPlaying(false);
    setCurrentHopIndex(-1);
    setPacketResult(null);
    setError(null);
  }, []);

  return {
    isSimulating,
    packetResult,
    error,
    currentHopIndex,
    isPlaying,
    sendPacket,
    pause,
    resume,
    replay,
    reset,
    setCurrentHopIndex,
  };
}

export default useSimulation;
