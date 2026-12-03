import React, { useState, useMemo, useEffect } from 'react';
import ReactFlow, { Background, Controls, MarkerType } from 'reactflow';
import {
  PaperAirplaneIcon,
  PlayIcon,
  PauseIcon,
  ArrowPathIcon,
  StopIcon,
  CheckCircleIcon,
  XCircleIcon,
  ClockIcon,
  InformationCircleIcon,
} from '@heroicons/react/24/outline';
import { useNetwork } from '../hooks/useNetwork';
import { useSimulation } from '../hooks/useSimulation';
import { nodeTypes } from '../components/topology/CustomNodes';
import StatusBadge from '../components/common/StatusBadge';
import { formatLatency, formatBandwidth } from '../utils/formatters';

export default function PacketSimulator() {
  const { currentNetwork, nodes: rawNodes, links: rawLinks } = useNetwork();
  const {
    isSimulating,
    packetResult,
    currentHopIndex,
    isPlaying,
    sendPacket,
    pause,
    resume,
    replay,
    reset,
  } = useSimulation(currentNetwork);

  // Form inputs
  const [sourceId, setSourceId] = useState('');
  const [destinationId, setDestinationId] = useState('');
  const [protocol, setProtocol] = useState('TCP');
  const [packetSize, setPacketSize] = useState(1500);
  const [ttl, setTtl] = useState(64);
  const [priority, setPriority] = useState('critical');

  // Pre-select defaults when nodes are loaded
  useEffect(() => {
    if (rawNodes.length >= 2 && !sourceId && !destinationId) {
      // Pick medical device or workstation as source, and server as destination
      const src =
        rawNodes.find((n) => n.type === 'medical_device' || n.type === 'pc') || rawNodes[0];
      const dst =
        rawNodes.find((n) => n.type === 'server' && n.id !== src.id) ||
        rawNodes[rawNodes.length - 1];

      setSourceId(src.id);
      setDestinationId(dst.id);
    }
  }, [rawNodes, sourceId, destinationId]);

  // Determine which node/edge is currently active in the packet path
  const activeHop = useMemo(() => {
    if (!packetResult || !packetResult.hops || currentHopIndex < 0) return null;
    return packetResult.hops[currentHopIndex] || null;
  }, [packetResult, currentHopIndex]);

  // Map nodes with active hop highlighting
  const flowNodes = useMemo(() => {
    return rawNodes.map((n) => {
      const isSource = n.id === sourceId;
      const isDestination = n.id === destinationId;
      const isHopActive =
        activeHop && (activeHop.from === n.id || activeHop.to === n.id);
      const isPartOfRoute =
        packetResult?.hops?.some((h) => h.from === n.id || h.to === n.id);

      return {
        id: n.id,
        type: n.type || 'server',
        position: n.position || { x: 300, y: 200 },
        data: {
          label: n.label,
          type: n.type,
          department: n.department,
          ip: n.ip,
          status: n.status || 'active',
          config: n.config,
          isHopActive,
          isHighlighted: isSource || isDestination || isPartOfRoute,
        },
      };
    });
  }, [rawNodes, sourceId, destinationId, activeHop, packetResult]);

  // Map links with path animation
  const flowEdges = useMemo(() => {
    return rawLinks.map((l) => {
      const isCurrentActiveEdge =
        activeHop &&
        ((l.source === activeHop.from && l.target === activeHop.to) ||
          (l.source === activeHop.to && l.target === activeHop.from));

      const isCompletedHop =
        packetResult?.hops?.slice(0, currentHopIndex).some(
          (h) =>
            (l.source === h.from && l.target === h.to) ||
            (l.source === h.to && l.target === h.from)
        );

      let edgeColor = '#1e3a5f';
      let strokeWidth = 2;
      let animated = false;

      if (isCurrentActiveEdge) {
        edgeColor = activeHop.status === 'dropped' ? '#ef4444' : '#22d3ee';
        strokeWidth = 4;
        animated = true;
      } else if (isCompletedHop) {
        edgeColor = '#10b981';
        strokeWidth = 3;
      } else if (l.status === 'failed') {
        edgeColor = '#ef4444';
      }

      return {
        id: l.id,
        source: l.source,
        target: l.target,
        label: formatBandwidth(l.bandwidth),
        animated,
        style: {
          stroke: edgeColor,
          strokeWidth,
          transition: 'all 0.3s ease',
        },
        labelStyle: { fill: '#94a3b8', fontSize: 10, fontFamily: 'JetBrains Mono, monospace' },
        labelBgStyle: { fill: '#0a1929', fillOpacity: 0.8 },
      };
    });
  }, [rawLinks, activeHop, currentHopIndex, packetResult]);

  // Send packet trigger
  const handleSendPacket = (e) => {
    e?.preventDefault();
    if (!sourceId || !destinationId) return;

    sendPacket({
      source: sourceId,
      destination: destinationId,
      protocol,
      packetSize: Number(packetSize),
      ttl: Number(ttl),
      priority,
    });
  };

  return (
    <div className="flex flex-col lg:flex-row gap-6 h-[calc(100vh-6.5rem)]">
      {/* Left Canvas: Read-only live topology view with packet route illumination */}
      <div className="flex-1 flex flex-col rounded-2xl overflow-hidden border border-white/[0.07] bg-navy-950/80 backdrop-blur-md shadow-sm relative min-h-[400px]">
        {/* Canvas Header */}
        <div className="z-10 flex items-center justify-between border-b border-white/[0.06] bg-navy-900/60 px-4 py-3 backdrop-blur-md">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-cyan-500"></span>
            </span>
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Interactive Transmission Canvas
            </span>
          </div>

          {/* Active Hop Step Tracker */}
          {packetResult && packetResult.hops && (
            <div className="flex items-center gap-2 text-xs font-mono">
              <span className="text-slate-400">Hop:</span>
              <span className="font-bold text-cyan-400 bg-white/[0.04] px-2 py-0.5 rounded border border-white/[0.08]">
                {currentHopIndex >= 0 ? currentHopIndex + 1 : 0} / {packetResult.hops.length}
              </span>
            </div>
          )}
        </div>

        {/* React Flow Render */}
        <div className="flex-1 h-full">
          <ReactFlow
            nodes={flowNodes}
            edges={flowEdges}
            nodeTypes={nodeTypes}
            nodesDraggable={false}
            nodesConnectable={false}
            elementsSelectable={false}
            fitView
          >
            <Background color="#334155" gap={24} size={1} opacity={0.4} />
            <Controls className="!bg-navy-900/90 !border-white/[0.08] !rounded-xl overflow-hidden shadow-lg" showInteractive={false} />
          </ReactFlow>
        </div>

        {/* Floating Animation Bar at bottom of Canvas */}
        {packetResult && (
          <div className="absolute bottom-4 left-4 right-4 z-20 flex items-center justify-between rounded-xl bg-navy-900/80 border border-white/[0.08] px-4 py-2.5 backdrop-blur-xl shadow-xl">
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-medium text-slate-300">
                Playback:
              </span>
              {isPlaying ? (
                <button
                  onClick={pause}
                  className="flex items-center gap-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-slate-200 px-3 py-1 text-xs border border-white/[0.08] transition-colors"
                >
                  <PauseIcon className="h-3.5 w-3.5" /> Pause
                </button>
              ) : (
                <button
                  onClick={resume}
                  className="flex items-center gap-1 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 px-3 py-1 text-xs border border-cyan-500/30 transition-colors"
                >
                  <PlayIcon className="h-3.5 w-3.5" /> Resume
                </button>
              )}
              <button
                onClick={replay}
                className="flex items-center gap-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-slate-200 px-3 py-1 text-xs border border-white/[0.08] transition-colors"
              >
                <ArrowPathIcon className="h-3.5 w-3.5" /> Replay
              </button>
              <button
                onClick={reset}
                className="flex items-center gap-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-slate-200 px-3 py-1 text-xs border border-white/[0.08] transition-colors"
              >
                <StopIcon className="h-3.5 w-3.5" /> Reset
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs font-mono">
              <span className="text-slate-400">Total Delay:</span>
              <span className="font-bold text-cyan-400">
                {formatLatency(packetResult.totalLatency)}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Right Controls & Journey Breakdown */}
      <div className="w-full lg:w-[420px] flex flex-col rounded-2xl border border-white/[0.07] bg-navy-900/40 backdrop-blur-md p-5 shadow-sm overflow-y-auto">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-cyan-400 pb-3 border-b border-white/[0.06] flex items-center justify-between">
          <span>Packet Generator</span>
          <span className="text-[10px] text-slate-500 font-mono">Layer 3 / 4</span>
        </h2>

        {/* Input Parameters Form */}
        <form onSubmit={handleSendPacket} className="mt-4 space-y-3">
          {/* Source Device */}
          <div>
            <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
              Source Device (Tx)
            </label>
            <select
              value={sourceId}
              onChange={(e) => setSourceId(e.target.value)}
              className="w-full rounded-xl bg-navy-950/80 border border-white/[0.08] px-3 py-2 text-xs text-white focus:border-cyan-500/50 focus:outline-none transition-colors"
            >
              {rawNodes.map((n) => (
                <option key={n.id} value={n.id} disabled={n.id === destinationId}>
                  {n.label} ({n.ip}) [{n.department}]
                </option>
              ))}
            </select>
          </div>

          {/* Destination Device */}
          <div>
            <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
              Destination Device (Rx)
            </label>
            <select
              value={destinationId}
              onChange={(e) => setDestinationId(e.target.value)}
              className="w-full rounded-xl bg-navy-950/80 border border-white/[0.08] px-3 py-2 text-xs text-white focus:border-cyan-500/50 focus:outline-none transition-colors"
            >
              {rawNodes.map((n) => (
                <option key={n.id} value={n.id} disabled={n.id === sourceId}>
                  {n.label} ({n.ip}) [{n.department}]
                </option>
              ))}
            </select>
          </div>

          {/* Protocol & Priority */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
                Protocol
              </label>
              <select
                value={protocol}
                onChange={(e) => setProtocol(e.target.value)}
                className="w-full rounded-xl bg-navy-950/80 border border-white/[0.08] px-3 py-2 text-xs text-white focus:border-cyan-500/50 focus:outline-none transition-colors"
              >
                <option value="TCP">TCP (Stateful)</option>
                <option value="UDP">UDP (Real-time)</option>
                <option value="ICMP">ICMP (Echo Ping)</option>
              </select>
            </div>

            <div>
              <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
                QoS Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full rounded-xl bg-navy-950/80 border border-white/[0.08] px-3 py-2 text-xs text-white focus:border-cyan-500/50 focus:outline-none transition-colors"
              >
                <option value="critical">Critical (ICU / Telemetry)</option>
                <option value="high">High (EMR / PACS)</option>
                <option value="medium">Medium (Pharmacy)</option>
                <option value="normal">Normal (Admin)</option>
              </select>
            </div>
          </div>

          {/* Packet Size & TTL */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
                Size (Bytes)
              </label>
              <input
                type="number"
                value={packetSize}
                onChange={(e) => setPacketSize(e.target.value)}
                className="w-full rounded-xl bg-navy-950/80 border border-white/[0.08] px-3 py-2 text-xs font-mono text-white focus:border-cyan-500/50 focus:outline-none"
              />
            </div>

            <div>
              <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
                TTL (Hops)
              </label>
              <input
                type="number"
                value={ttl}
                onChange={(e) => setTtl(e.target.value)}
                className="w-full rounded-xl bg-navy-950/80 border border-white/[0.08] px-3 py-2 text-xs font-mono text-white focus:border-cyan-500/50 focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isSimulating || !sourceId || !destinationId}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-navy-950 font-semibold py-2.5 text-xs transition-all shadow-sm active:scale-[0.98] disabled:opacity-50"
          >
            <PaperAirplaneIcon className="h-3.5 w-3.5" />
            {isSimulating ? 'Routing In Transit...' : 'Transmit Diagnostic Packet'}
          </button>
        </form>

        {/* Transmission Result Status Banner */}
        {packetResult && (
          <div className="mt-5 space-y-4">
            <div
              className={`rounded-xl p-3.5 border ${
                packetResult.delivered
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
              }`}
            >
              <div className="flex items-center gap-2">
                {packetResult.delivered ? (
                  <CheckCircleIcon className="h-4 w-4 text-emerald-400 shrink-0" />
                ) : (
                  <XCircleIcon className="h-4 w-4 text-rose-400 shrink-0" />
                )}
                <span className="font-semibold text-xs">
                  {packetResult.delivered ? 'Packet Delivered Successfully' : 'Transmission Failed'}
                </span>
              </div>

              {!packetResult.delivered && packetResult.failureReason && (
                <p className="mt-1.5 text-xs text-rose-300 leading-relaxed font-mono">
                  Reason: {packetResult.failureReason}
                </p>
              )}

              {packetResult.delivered && (
                <div className="mt-2 grid grid-cols-2 gap-2 text-[11px] font-mono text-emerald-300">
                  <div>End-to-End: {formatLatency(packetResult.totalLatency)}</div>
                  <div>Hops Traversed: {packetResult.hops.length}</div>
                </div>
              )}
            </div>

            {/* Hop-by-Hop Breakdown Table */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Hop-by-Hop Breakdown
                </span>
                <span className="text-[10px] text-slate-500 font-mono">
                  {packetResult.hops.length} hops
                </span>
              </div>

              <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                {packetResult.hops.map((hop, idx) => {
                  const isCurrent = idx === currentHopIndex;
                  return (
                    <div
                      key={idx}
                      className={`rounded-xl border p-2 text-xs transition-all ${
                        isCurrent
                          ? 'bg-cyan-500/10 border-cyan-500/40 text-white shadow-sm'
                          : 'bg-navy-950/60 border-white/[0.06] text-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between font-mono">
                        <span className="font-bold text-cyan-400">#{hop.hopIndex}</span>
                        <span className="truncate max-w-[200px] text-[11px]">
                          {hop.from} &rarr; {hop.to}
                        </span>
                        <StatusBadge
                          status={hop.status === 'success' ? 'active' : 'failed'}
                          size="sm"
                          showDot={false}
                        />
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[10px] text-slate-400 font-mono">
                        <span>Hop: {formatLatency(hop.latency)}</span>
                        <span>Cumul: {formatLatency(hop.cumulativeLatency)}</span>
                        <span>TTL: {hop.ttl}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
