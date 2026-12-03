import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { getNetworks, getNetwork, resetDemo } from '../api/networks';

const NetworkContext = createContext();

// Built-in fallback demo network matching the canonical seedDemo topology
const FALLBACK_DEMO_NETWORK = {
  _id: '6add15e2a16ddc6d3bc85d13',
  name: 'Hospital Core Network',
  description: 'Standard hospital network topology featuring redundant core routing, medical telemetry, and departmental segmentation.',
  isDemo: true,
  nodes: [
    {
      id: 'icu-ws',
      type: 'pc',
      label: 'ICU Workstation',
      department: 'ICU',
      ip: '10.0.1.10',
      subnet: '255.255.255.0',
      status: 'active',
      position: { x: 100, y: 100 },
      config: { bandwidth: 1000, latency: 1, reliability: 0.99 },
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
      config: { bandwidth: 1000, latency: 1, reliability: 0.99 },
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
      config: { bandwidth: 1000, latency: 1, reliability: 0.99 },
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
      config: { bandwidth: 1000, latency: 1, reliability: 0.99 },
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
      config: { bandwidth: 100, latency: 2, reliability: 0.98 },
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
      config: { bandwidth: 10000, latency: 1, reliability: 0.999 },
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
      config: { bandwidth: 10000, latency: 1, reliability: 0.999 },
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
      config: { bandwidth: 10000, latency: 1, reliability: 0.999 },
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
      config: { bandwidth: 10000, latency: 1, reliability: 0.995 },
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
      config: { bandwidth: 40000, latency: 1, reliability: 0.9999 },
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
      config: { bandwidth: 40000, latency: 1, reliability: 0.9999 },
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
      config: { bandwidth: 20000, latency: 1, reliability: 0.999 },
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
      config: { bandwidth: 10000, latency: 1, reliability: 0.999 },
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
      config: { bandwidth: 10000, latency: 1, reliability: 0.999 },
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
      config: { bandwidth: 100, latency: 1, reliability: 0.999 },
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
      config: { bandwidth: 300, latency: 3, reliability: 0.98 },
    },
  ],
  links: [
    { id: 'link-icu-ws-switch', source: 'icu-ws', target: 'icu-switch', bandwidth: 1000, latency: 1, cost: 1, status: 'active', utilization: 10, packetLoss: 0 },
    { id: 'link-monitor-switch', source: 'monitor-device', target: 'icu-switch', bandwidth: 100, latency: 1, cost: 1, status: 'active', utilization: 15, packetLoss: 0 },
    { id: 'link-er-ws-switch', source: 'er-ws', target: 'er-switch', bandwidth: 1000, latency: 1, cost: 1, status: 'active', utilization: 12, packetLoss: 0 },
    { id: 'link-lab-ws-switch', source: 'lab-ws', target: 'lab-switch', bandwidth: 1000, latency: 1, cost: 1, status: 'active', utilization: 14, packetLoss: 0 },
    { id: 'link-pharm-ws-switch', source: 'pharm-ws', target: 'gen-switch', bandwidth: 1000, latency: 1, cost: 1, status: 'active', utilization: 8, packetLoss: 0 },
    { id: 'link-admin-ws-switch', source: 'admin-ws', target: 'gen-switch', bandwidth: 100, latency: 2, cost: 1, status: 'active', utilization: 5, packetLoss: 0 },
    { id: 'link-wifi-switch', source: 'wifi-ap', target: 'gen-switch', bandwidth: 300, latency: 3, cost: 1, status: 'active', utilization: 20, packetLoss: 0 },
    { id: 'link-icu-switch-core1', source: 'icu-switch', target: 'core-router-1', bandwidth: 10000, latency: 2, cost: 1, status: 'active', utilization: 25, packetLoss: 0 },
    { id: 'link-er-switch-core1', source: 'er-switch', target: 'core-router-1', bandwidth: 10000, latency: 2, cost: 1, status: 'active', utilization: 20, packetLoss: 0 },
    { id: 'link-lab-switch-core2', source: 'lab-switch', target: 'core-router-2', bandwidth: 10000, latency: 2, cost: 1, status: 'active', utilization: 18, packetLoss: 0 },
    { id: 'link-gen-switch-core2', source: 'gen-switch', target: 'core-router-2', bandwidth: 1000, latency: 3, cost: 2, status: 'active', utilization: 30, packetLoss: 0 },
    { id: 'link-core1-core2', source: 'core-router-1', target: 'core-router-2', bandwidth: 10000, latency: 1, cost: 1, status: 'active', utilization: 15, packetLoss: 0 },
    { id: 'link-core1-firewall', source: 'core-router-1', target: 'firewall', bandwidth: 10000, latency: 1, cost: 1, status: 'active', utilization: 35, packetLoss: 0 },
    { id: 'link-core2-firewall', source: 'core-router-2', target: 'firewall', bandwidth: 10000, latency: 1, cost: 2, status: 'active', utilization: 10, packetLoss: 0 },
    { id: 'link-firewall-app', source: 'firewall', target: 'app-server', bandwidth: 10000, latency: 1, cost: 1, status: 'active', utilization: 40, packetLoss: 0 },
    { id: 'link-firewall-db', source: 'firewall', target: 'db-server', bandwidth: 10000, latency: 1, cost: 1, status: 'active', utilization: 25, packetLoss: 0 },
  ],
  services: [
    {
      id: 'service-icu-mon',
      name: 'ICU Monitoring',
      department: 'ICU',
      criticality: 10,
      dependencies: ['monitor-device', 'icu-switch', 'core-router-1', 'firewall', 'app-server'],
    },
    {
      id: 'service-er-records',
      name: 'Emergency Records',
      department: 'Emergency',
      criticality: 9,
      dependencies: ['er-ws', 'er-switch', 'core-router-1', 'firewall', 'app-server'],
    },
    {
      id: 'service-lab-sys',
      name: 'Laboratory System',
      department: 'Laboratory',
      criticality: 7,
      dependencies: ['lab-ws', 'lab-switch', 'core-router-2', 'firewall', 'app-server'],
    },
    {
      id: 'service-pharm-sys',
      name: 'Pharmacy System',
      department: 'Pharmacy',
      criticality: 6,
      dependencies: ['pharm-ws', 'gen-switch', 'core-router-2', 'firewall', 'app-server'],
    },
    {
      id: 'service-admin-portal',
      name: 'Admin Portal',
      department: 'Administration',
      criticality: 3,
      dependencies: ['admin-ws', 'gen-switch', 'core-router-2', 'firewall', 'app-server'],
    },
    {
      id: 'service-db-svc',
      name: 'Database Service',
      department: 'ServerRoom',
      criticality: 8,
      dependencies: ['app-server', 'firewall', 'db-server'],
    },
  ],
};

export function NetworkProvider({ children }) {
  const [networks, setNetworks] = useState([]);
  const [currentNetwork, setCurrentNetwork] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Load all networks
  const loadNetworks = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await getNetworks();
      const list = Array.isArray(data) ? data : data?.networks || [];
      setNetworks(list);
      return list;
    } catch (err) {
      console.warn('Could not load networks from API, using fallback demo:', err);
      setNetworks([FALLBACK_DEMO_NETWORK]);
      return [FALLBACK_DEMO_NETWORK];
    } finally {
      setLoading(false);
    }
  }, []);

  // Load a single network by ID
  const loadNetwork = useCallback(async (id) => {
    if (!id) return null;
    try {
      setLoading(true);
      setError(null);
      const data = await getNetwork(id);
      setCurrentNetwork(data);
      return data;
    } catch (err) {
      console.error(`Failed to load network ${id}:`, err);
      setError(err.message || 'Failed to load network');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  // Refresh current network
  const refreshNetwork = useCallback(async () => {
    if (currentNetwork?._id) {
      try {
        const refreshed = await getNetwork(currentNetwork._id);
        setCurrentNetwork(refreshed);
      } catch (e) {
        console.warn('Network refresh error:', e);
      }
    }
  }, [currentNetwork?._id]);

  // Initial load
  useEffect(() => {
    let isMounted = true;

    async function init() {
      try {
        const list = await loadNetworks();
        if (!isMounted) return;

        if (list && list.length > 0) {
          // Find demo network or default to first
          const demo = list.find((n) => n.isDemo) || list[0];
          // Load full network detail
          try {
            const fullNet = await getNetwork(demo._id);
            if (isMounted) setCurrentNetwork(fullNet);
          } catch {
            if (isMounted) setCurrentNetwork(demo);
          }
        } else {
          // Call resetDemo if list is empty
          try {
            const demoNet = await resetDemo();
            if (isMounted) {
              const net = demoNet?.network || demoNet || FALLBACK_DEMO_NETWORK;
              setNetworks([net]);
              setCurrentNetwork(net);
            }
          } catch (e) {
            if (isMounted) {
              setNetworks([FALLBACK_DEMO_NETWORK]);
              setCurrentNetwork(FALLBACK_DEMO_NETWORK);
            }
          }
        }
      } catch (err) {
        if (isMounted) {
          setNetworks([FALLBACK_DEMO_NETWORK]);
          setCurrentNetwork(FALLBACK_DEMO_NETWORK);
        }
      }
    }

    init();

    return () => {
      isMounted = false;
    };
  }, [loadNetworks]);

  return (
    <NetworkContext.Provider
      value={{
        currentNetwork,
        setCurrentNetwork,
        networks,
        setNetworks,
        loading,
        error,
        loadNetworks,
        loadNetwork,
        refreshNetwork,
      }}
    >
      {children}
    </NetworkContext.Provider>
  );
}

export function useNetworkContext() {
  const context = useContext(NetworkContext);
  if (!context) {
    throw new Error('useNetworkContext must be used within a NetworkProvider');
  }
  return context;
}

export default NetworkContext;
