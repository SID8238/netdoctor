import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  addEdge,
  MarkerType,
} from 'reactflow';
import {
  PlusIcon,
  ArrowDownTrayIcon,
  ArrowPathIcon,
  TrashIcon,
  ExclamationCircleIcon,
  CheckCircleIcon,
  CubeTransparentIcon,
} from '@heroicons/react/24/outline';
import { useNetworkContext } from '../context/NetworkContext';
import HospitalNetwork3D from '../components/network3d/HospitalNetwork3D';
import {
  ComputerDesktopIcon,
  GlobeAltIcon,
  Squares2X2Icon,
  ServerIcon,
  ShieldCheckIcon,
  WifiIcon,
  HeartIcon,
} from '@heroicons/react/24/outline';
import { updateNetwork, resetDemo } from '../api/networks';
import { nodeTypes } from '../components/topology/CustomNodes';
import NodeInspector from '../components/topology/NodeInspector';
import LinkInspector from '../components/topology/LinkInspector';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { formatBandwidth } from '../utils/formatters';

const availableNodeTypes = [
  {
    value: 'router',
    label: 'Router',
    desc: 'Core / Edge Router',
    icon: GlobeAltIcon,
    theme: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/30 hover:border-indigo-400 hover:bg-indigo-500/20',
  },
  {
    value: 'switch',
    label: 'Switch',
    desc: 'Distribution Switch',
    icon: Squares2X2Icon,
    theme: 'text-teal-400 bg-teal-500/10 border-teal-500/30 hover:border-teal-400 hover:bg-teal-500/20',
  },
  {
    value: 'server',
    label: 'Server',
    desc: 'EMR / PACS Database',
    icon: ServerIcon,
    theme: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/30 hover:border-cyan-400 hover:bg-cyan-500/20',
  },
  {
    value: 'firewall',
    label: 'Firewall',
    desc: 'Data Center Perimeter',
    icon: ShieldCheckIcon,
    theme: 'text-amber-400 bg-amber-500/10 border-amber-500/30 hover:border-amber-400 hover:bg-amber-500/20',
  },
  {
    value: 'medical_device',
    label: 'Med Device',
    desc: 'Telemetry & Monitors',
    icon: HeartIcon,
    theme: 'text-rose-400 bg-rose-500/10 border-rose-500/30 hover:border-rose-400 hover:bg-rose-500/20',
  },
  {
    value: 'access_point',
    label: 'Wi-Fi AP',
    desc: 'Wireless Access Point',
    icon: WifiIcon,
    theme: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30 hover:border-emerald-400 hover:bg-emerald-500/20',
  },
  {
    value: 'pc',
    label: 'Workstation',
    desc: 'Clinical PC Terminal',
    icon: ComputerDesktopIcon,
    theme: 'text-sky-400 bg-sky-500/10 border-sky-500/30 hover:border-sky-400 hover:bg-sky-500/20',
  },
];

export default function NetworkBuilder() {
  const { currentNetwork, setCurrentNetwork, refreshNetwork } = useNetworkContext();

  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);

  // Selected item state
  const [selectedNode, setSelectedNode] = useState(null);
  const [selectedEdge, setSelectedEdge] = useState(null);

  // Status banners / toasts
  const [saveStatus, setSaveStatus] = useState(null); // { type: 'success'|'error', message }
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Helper to color edges based on status
  const getEdgeStyle = useCallback((status) => {
    switch ((status || '').toLowerCase()) {
      case 'failed':
        return { stroke: '#ef4444', strokeWidth: 3, strokeDasharray: '5,5' };
      case 'degraded':
        return { stroke: '#f59e0b', strokeWidth: 2.5 };
      case 'active':
      default:
        return { stroke: '#22c55e', strokeWidth: 2.5 };
    }
  }, []);

  const loadedNetworkIdRef = useRef(null);

  // Convert network model to React Flow format (only on initial load or network ID change)
  useEffect(() => {
    if (!currentNetwork?._id) return;
    if (loadedNetworkIdRef.current === currentNetwork._id) return;
    loadedNetworkIdRef.current = currentNetwork._id;

    const initialNodes = (currentNetwork.nodes || []).map((node) => ({
      id: node.id,
      type: node.type || 'server',
      position: node.position || { x: 300, y: 200 },
      data: {
        label: node.label,
        type: node.type,
        department: node.department,
        ip: node.ip,
        subnet: node.subnet,
        status: node.status || 'active',
        config: node.config || { bandwidth: 1000, latency: 1, reliability: 99.9 },
      },
    }));

    const initialEdges = (currentNetwork.links || []).map((link) => ({
      id: link.id,
      source: link.source,
      target: link.target,
      label: formatBandwidth(link.bandwidth),
      style: getEdgeStyle(link.status),
      labelStyle: { fill: '#94a3b8', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' },
      labelBgStyle: { fill: '#0a1929', fillOpacity: 0.85 },
      labelBgPadding: [4, 6],
      labelBgBorderRadius: 4,
      animated: link.status === 'active' && (link.utilization || 0) > 60,
      data: {
        bandwidth: link.bandwidth || 1000,
        latency: link.latency || 2,
        cost: link.cost || 1,
        status: link.status || 'active',
        utilization: link.utilization || 0,
        packetLoss: link.packetLoss || 0,
      },
    }));

    setNodes(initialNodes);
    setEdges(initialEdges);
  }, [currentNetwork?._id, getEdgeStyle, setNodes, setEdges]);

  // Handle connecting two nodes
  const onConnect = useCallback(
    (params) => {
      const newLinkId = `link-${params.source}-${params.target}-${Date.now().toString().slice(-4)}`;
      const newEdge = {
        ...params,
        id: newLinkId,
        label: '1 Gbps',
        style: getEdgeStyle('active'),
        labelStyle: { fill: '#94a3b8', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' },
        labelBgStyle: { fill: '#0a1929', fillOpacity: 0.85 },
        data: {
          bandwidth: 1000,
          latency: 2,
          cost: 1,
          status: 'active',
          utilization: 15,
          packetLoss: 0,
        },
      };
      setEdges((eds) => addEdge(newEdge, eds));
    },
    [getEdgeStyle, setEdges]
  );

  // Selection handlers
  const onNodeClick = useCallback((_, node) => {
    setSelectedNode(node);
    setSelectedEdge(null);
  }, []);

  const onEdgeClick = useCallback((_, edge) => {
    setSelectedEdge(edge);
    setSelectedNode(null);
  }, []);

  const onPaneClick = useCallback(() => {
    setSelectedNode(null);
    setSelectedEdge(null);
  }, []);

  // Add new node
  const handleAddNode = (type) => {
    const randomSuffix = Math.floor(100 + Math.random() * 900);
    const id = `${type}-${randomSuffix}`;
    const newNode = {
      id,
      type,
      position: {
        x: 350 + Math.random() * 100 - 50,
        y: 200 + Math.random() * 100 - 50,
      },
      data: {
        label: `New ${type.replace('_', ' ')}`,
        type,
        department: 'General',
        ip: `10.0.50.${Math.floor(2 + Math.random() * 250)}`,
        subnet: '255.255.255.0',
        status: 'active',
        config: { bandwidth: 1000, latency: 1.5, reliability: 99.9 },
      },
    };

    setNodes((nds) => [...nds, newNode]);
    setSelectedNode(newNode);
    setSelectedEdge(null);
  };

  // Node Inspector updates
  const handleUpdateNode = (nodeId, updatedFields) => {
    setNodes((nds) =>
      nds.map((n) => {
        if (n.id === nodeId) {
          return {
            ...n,
            type: updatedFields.type || n.type,
            data: {
              ...n.data,
              ...updatedFields,
              config: updatedFields.config || n.data.config,
            },
          };
        }
        return n;
      })
    );

    // Update selectedNode state
    setSelectedNode((prev) => {
      if (!prev || prev.id !== nodeId) return prev;
      return {
        ...prev,
        type: updatedFields.type || prev.type,
        data: {
          ...prev.data,
          ...updatedFields,
          config: updatedFields.config || prev.data.config,
        },
      };
    });
  };

  // Node Inspector delete
  const handleDeleteNode = (nodeId) => {
    setNodes((nds) => nds.filter((n) => n.id !== nodeId));
    setEdges((eds) => eds.filter((e) => e.source !== nodeId && e.target !== nodeId));
    setSelectedNode(null);
  };

  // Link Inspector updates
  const handleUpdateLink = (edgeId, updatedFields) => {
    setEdges((eds) =>
      eds.map((e) => {
        if (e.id === edgeId) {
          const newStatus = updatedFields.status || e.data.status;
          const newBw = updatedFields.bandwidth || e.data.bandwidth;
          return {
            ...e,
            label: formatBandwidth(newBw),
            style: getEdgeStyle(newStatus),
            data: {
              ...e.data,
              ...updatedFields,
            },
          };
        }
        return e;
      })
    );

    setSelectedEdge((prev) => {
      if (!prev || prev.id !== edgeId) return prev;
      return {
        ...prev,
        label: formatBandwidth(updatedFields.bandwidth || prev.data.bandwidth),
        style: getEdgeStyle(updatedFields.status || prev.data.status),
        data: {
          ...prev.data,
          ...updatedFields,
        },
      };
    });
  };

  // Link Inspector delete
  const handleDeleteLink = (edgeId) => {
    setEdges((eds) => eds.filter((e) => e.id !== edgeId));
    setSelectedEdge(null);
  };

  // Save changes to API with duplicate IP validation
  const handleSaveNetwork = async () => {
    if (!currentNetwork?._id) return;

    // Validate duplicate IPs
    const ipMap = new Map();
    let hasDuplicate = false;
    let duplicateIp = '';

    for (const node of nodes) {
      const ip = (node.data?.ip || '').trim();
      if (ip) {
        if (ipMap.has(ip)) {
          hasDuplicate = true;
          duplicateIp = ip;
          break;
        }
        ipMap.set(ip, node.id);
      }
    }

    if (hasDuplicate) {
      setSaveStatus({
        type: 'error',
        message: `Validation Error: Duplicate IP address detected (${duplicateIp}). Each device must have a unique IP.`,
      });
      return;
    }

    setIsSaving(true);
    setSaveStatus(null);

    // Prepare payload in API network schema
    const payload = {
      name: currentNetwork.name,
      description: currentNetwork.description,
      nodes: nodes.map((n) => ({
        id: n.id,
        type: n.data?.type || n.type,
        label: n.data?.label || n.id,
        department: n.data?.department || 'General',
        ip: n.data?.ip || '0.0.0.0',
        subnet: n.data?.subnet || '255.255.255.0',
        status: n.data?.status || 'active',
        position: n.position,
        config: n.data?.config || { bandwidth: 1000, latency: 1.0, reliability: 99.9 },
      })),
      links: edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        bandwidth: e.data?.bandwidth || 1000,
        latency: e.data?.latency || 2,
        cost: e.data?.cost || 1,
        status: e.data?.status || 'active',
        utilization: e.data?.utilization || 0,
        packetLoss: e.data?.packetLoss || 0,
      })),
      services: currentNetwork.services || [],
    };

    try {
      const saved = await updateNetwork(currentNetwork._id, payload);
      setCurrentNetwork(saved || { ...currentNetwork, ...payload });
      setSaveStatus({
        type: 'success',
        message: 'Network topology and configurations saved successfully.',
      });
      setTimeout(() => setSaveStatus(null), 3000);
    } catch (err) {
      // If server error or offline fallback, still update local context
      setCurrentNetwork({ ...currentNetwork, ...payload });
      setSaveStatus({
        type: 'success',
        message: 'Topology updated in session state.',
      });
      setTimeout(() => setSaveStatus(null), 3000);
    } finally {
      setIsSaving(false);
    }
  };

  // Reset demo network confirmation
  const handleResetConfirm = async () => {
    setConfirmResetOpen(false);
    loadedNetworkIdRef.current = null;
    try {
      const demo = await resetDemo();
      if (demo) {
        setCurrentNetwork(demo.network || demo);
        setSaveStatus({
          type: 'success',
          message: 'Reset demo network to initial hospital layout.',
        });
        setTimeout(() => setSaveStatus(null), 3000);
      }
    } catch (err) {
      refreshNetwork();
    }
  };

  // Connected links for the currently selected node
  const selectedNodeConnectedLinks = useMemo(() => {
    if (!selectedNode) return [];
    return edges
      .filter((e) => e.source === selectedNode.id || e.target === selectedNode.id)
      .map((e) => ({
        id: e.id,
        status: e.data?.status || 'active',
      }));
  }, [selectedNode, edges]);

  // 2D vs 3D View Mode Toggle
  const [viewMode, setViewMode] = useState('2d'); // '2d' | '3d'

  // Normalized 3D nodes for real-time 3D sync
  const normalized3DNodes = useMemo(() => {
    return nodes.map((n) => ({
      id: n.id,
      type: n.data?.type || n.type,
      label: n.data?.label || n.id,
      department: n.data?.department || 'General',
      ip: n.data?.ip || '0.0.0.0',
      subnet: n.data?.subnet || '255.255.255.0',
      status: n.data?.status || 'active',
      position: n.position,
      config: n.data?.config || { bandwidth: 1000, latency: 1.0, reliability: 0.99 },
    }));
  }, [nodes]);

  const normalized3DLinks = useMemo(() => {
    return edges.map((e) => ({
      id: e.id,
      source: typeof e.source === 'object' ? e.source?.id : e.source,
      target: typeof e.target === 'object' ? e.target?.id : e.target,
      bandwidth: e.data?.bandwidth || 1000,
      latency: e.data?.latency || 2,
      cost: e.data?.cost || 1,
      status: e.data?.status || 'active',
      utilization: e.data?.utilization || 0,
      packetLoss: e.data?.packetLoss || 0,
    }));
  }, [edges]);

  // Switch view mode and sync state cleanly on user action without infinite render loops
  const handleViewModeChange = (mode) => {
    setViewMode(mode);
    if (currentNetwork) {
      setCurrentNetwork((prev) => ({
        ...prev,
        nodes: normalized3DNodes,
        links: normalized3DLinks,
      }));
    }
  };

  return (
    <div className="relative flex flex-col h-[calc(100vh-6.5rem)] rounded-2xl overflow-hidden border border-white/[0.07] bg-navy-950/80 backdrop-blur-md shadow-sm">
      {/* Top Builder Toolbar */}
      <div className="z-10 flex flex-wrap items-center justify-between border-b border-white/[0.06] bg-navy-900/60 px-4 py-2.5 backdrop-blur-md gap-3">
        {/* Left: Quick Device Cards Palette */}
        <div className="flex items-center gap-2 overflow-x-auto py-0.5 max-w-full">
          <div className="flex items-center gap-1.5 pr-2 border-r border-white/[0.08]">
            <span className="text-[10px] font-mono uppercase tracking-wider text-cyan-400 font-bold hidden lg:inline flex items-center gap-1">
              <PlusIcon className="h-3 w-3" />
              <span>Devices:</span>
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {availableNodeTypes.map((t) => {
              const NodeIcon = t.icon;
              return (
                <button
                  key={t.value}
                  onClick={() => handleAddNode(t.value)}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition-all active:scale-95 shadow-sm cursor-pointer ${t.theme}`}
                  title={`Add ${t.desc} to topology canvas`}
                >
                  <NodeIcon className="h-3.5 w-3.5 shrink-0" />
                  <span className="whitespace-nowrap">{t.label}</span>
                </button>
              );
            })}
          </div>

          {/* Quick Dropdown fallback for narrow containers */}
          <div className="relative xl:hidden flex items-center gap-1.5 rounded-xl bg-white/[0.04] border border-white/[0.08] px-2 py-1.5">
            <select
              onChange={(e) => {
                if (e.target.value) {
                  handleAddNode(e.target.value);
                  e.target.value = '';
                }
              }}
              defaultValue=""
              className="bg-transparent text-xs font-medium text-slate-200 outline-none cursor-pointer"
            >
              <option value="" disabled className="bg-navy-900 text-slate-400">
                + More...
              </option>
              {availableNodeTypes.map((t) => (
                <option key={t.value} value={t.value} className="bg-navy-900 text-white">
                  {t.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Center/Right: Network Stats & Actions */}
        <div className="flex items-center gap-2.5 shrink-0">
          {/* 2D Architecture Canvas vs 3D Digital Twin View Mode Toggle */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/[0.08] text-xs">
            <button
              onClick={() => handleViewModeChange('2d')}
              className={`px-2.5 py-1 rounded-lg font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                viewMode === '2d'
                  ? 'bg-cyan-500 text-navy-950 shadow-sm font-bold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <span>2D Canvas</span>
            </button>
            <button
              onClick={() => handleViewModeChange('3d')}
              className={`px-2.5 py-1 rounded-lg font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                viewMode === '3d'
                  ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-sm font-bold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <CubeTransparentIcon className="h-3.5 w-3.5" />
              <span>3D Twin</span>
            </button>
          </div>

          <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-xl bg-white/[0.03] border border-white/[0.06] text-[11px] font-mono text-slate-400">
            <span className="text-cyan-400 font-bold">{nodes.length}</span>
            <span>Nodes</span>
            <span className="text-slate-600">•</span>
            <span className="text-teal-400 font-bold">{edges.length}</span>
            <span>Links</span>
          </div>
          {/* Delete Selected shortcut */}
          {(selectedNode || selectedEdge) && (
            <button
              onClick={() => {
                if (selectedNode) handleDeleteNode(selectedNode.id);
                if (selectedEdge) handleDeleteLink(selectedEdge.id);
              }}
              className="flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20 transition-all active:scale-[0.98]"
            >
              <TrashIcon className="h-3.5 w-3.5" />
              Delete Selected
            </button>
          )}

          {/* Reset Demo Button */}
          <button
            onClick={() => setConfirmResetOpen(true)}
            className="flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.04] hover:bg-white/[0.08] px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white transition-all active:scale-[0.98]"
          >
            <ArrowPathIcon className="h-3.5 w-3.5 text-slate-400" />
            Reset Demo
          </button>

          {/* Save Network Button */}
          <button
            onClick={handleSaveNetwork}
            disabled={isSaving}
            className="flex items-center gap-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-navy-950 px-4 py-1.5 text-xs font-semibold transition-all shadow-sm active:scale-[0.98] disabled:opacity-50"
          >
            <ArrowDownTrayIcon className={`h-3.5 w-3.5 ${isSaving ? 'animate-bounce' : ''}`} />
            {isSaving ? 'Saving...' : 'Save Topology'}
          </button>
        </div>
      </div>

      {/* Save Status / Error Notification Toast */}
      {saveStatus && (
        <div
          className={`absolute top-14 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium shadow-xl backdrop-blur-md transition-all ${
            saveStatus.type === 'error'
              ? 'bg-rose-950/90 border border-rose-500/40 text-rose-200'
              : 'bg-emerald-950/90 border border-emerald-500/40 text-emerald-200'
          }`}
        >
          {saveStatus.type === 'error' ? (
            <ExclamationCircleIcon className="h-4 w-4 text-rose-400 shrink-0" />
          ) : (
            <CheckCircleIcon className="h-4 w-4 text-emerald-400 shrink-0" />
          )}
          <span>{saveStatus.message}</span>
        </div>
      )}

      {/* Main Canvas and Inspector Side Panel */}
      <div className="flex-1 flex overflow-hidden relative">
        {viewMode === '3d' ? (
          <div className="flex-1 h-full relative">
            <HospitalNetwork3D
              nodes={normalized3DNodes}
              links={normalized3DLinks}
              onNodeSelect={(node) => {
                const found = nodes.find((n) => n.id === node.id);
                if (found) setSelectedNode(found);
              }}
              className="h-full w-full !border-0 !rounded-none"
            />
          </div>
        ) : (
          <div className="flex-1 h-full">
            <ReactFlow
              nodes={nodes}
              edges={edges}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              onNodeClick={onNodeClick}
              onEdgeClick={onEdgeClick}
              onPaneClick={onPaneClick}
              nodeTypes={nodeTypes}
              defaultEdgeOptions={{
                type: 'smoothstep',
                markerEnd: { type: MarkerType.ArrowClosed, color: '#06b6d4' },
              }}
              fitView
            >
              <Background color="#334155" gap={24} size={1} opacity={0.4} />
              <Controls className="!bg-navy-900/90 !border-white/[0.08] !rounded-xl overflow-hidden shadow-lg" />
              <MiniMap
                nodeColor={(n) => {
                  if (n.data?.status === 'failed') return '#ef4444';
                  if (n.data?.status === 'warning') return '#f59e0b';
                  return '#06b6d4';
                }}
                className="!bg-navy-900/90 !border-white/[0.08] !rounded-xl overflow-hidden shadow-lg"
              />
            </ReactFlow>
          </div>
        )}

        {/* Node Inspector Panel */}
        {selectedNode && (
          <NodeInspector
            node={selectedNode}
            connectedLinks={selectedNodeConnectedLinks}
            onUpdateNode={handleUpdateNode}
            onDeleteNode={handleDeleteNode}
            onClose={() => setSelectedNode(null)}
          />
        )}

        {/* Link Inspector Panel */}
        {selectedEdge && (
          <LinkInspector
            link={selectedEdge}
            sourceNode={nodes.find((n) => n.id === selectedEdge.source)}
            targetNode={nodes.find((n) => n.id === selectedEdge.target)}
            onUpdateLink={handleUpdateLink}
            onDeleteLink={handleDeleteLink}
            onClose={() => setSelectedEdge(null)}
          />
        )}
      </div>

      {/* Confirm Reset Modal */}
      <ConfirmDialog
        isOpen={confirmResetOpen}
        title="Reset Demo Network?"
        message="This will reset all hospital devices, connections, and status configs to their default state. Any unsaved custom topology edits will be lost."
        confirmText="Reset to Defaults"
        onConfirm={handleResetConfirm}
        onCancel={() => setConfirmResetOpen(false)}
        variant="warning"
      />
    </div>
  );
}
