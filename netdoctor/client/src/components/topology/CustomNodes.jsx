import React, { memo } from 'react';
import { Handle, Position } from 'reactflow';
import {
  ComputerDesktopIcon,
  GlobeAltIcon,
  Squares2X2Icon,
  ServerIcon,
  ShieldCheckIcon,
  WifiIcon,
  HeartIcon,
  BoltIcon,
  SignalIcon,
} from '@heroicons/react/24/outline';
import { getDepartmentColor, formatBandwidth } from '../../utils/formatters';

const nodeConfigs = {
  pc: {
    icon: ComputerDesktopIcon,
    color: 'text-sky-400',
    border: 'border-sky-500/25 hover:border-sky-400/60',
    gradient: 'from-sky-500/15 via-sky-500/5 to-transparent',
    iconBg: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
    badge: 'PC / Workstation',
    glow: 'group-hover:shadow-[0_0_20px_rgba(56,189,248,0.2)]',
  },
  router: {
    icon: GlobeAltIcon,
    color: 'text-indigo-400',
    border: 'border-indigo-500/25 hover:border-indigo-400/60',
    gradient: 'from-indigo-500/15 via-indigo-500/5 to-transparent',
    iconBg: 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30',
    badge: 'Core Router',
    glow: 'group-hover:shadow-[0_0_20px_rgba(99,102,241,0.2)]',
  },
  switch: {
    icon: Squares2X2Icon,
    color: 'text-teal-400',
    border: 'border-teal-500/25 hover:border-teal-400/60',
    gradient: 'from-teal-500/15 via-teal-500/5 to-transparent',
    iconBg: 'bg-teal-500/15 text-teal-400 border-teal-500/30',
    badge: 'Dist Switch',
    glow: 'group-hover:shadow-[0_0_20px_rgba(20,184,166,0.2)]',
  },
  server: {
    icon: ServerIcon,
    color: 'text-cyan-400',
    border: 'border-cyan-500/25 hover:border-cyan-400/60',
    gradient: 'from-cyan-500/15 via-cyan-500/5 to-transparent',
    iconBg: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30',
    badge: 'Enterprise Server',
    glow: 'group-hover:shadow-[0_0_20px_rgba(6,182,212,0.2)]',
  },
  firewall: {
    icon: ShieldCheckIcon,
    color: 'text-amber-400',
    border: 'border-amber-500/25 hover:border-amber-400/60',
    gradient: 'from-amber-500/15 via-amber-500/5 to-transparent',
    iconBg: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    badge: 'DC Firewall',
    glow: 'group-hover:shadow-[0_0_20px_rgba(245,158,11,0.2)]',
  },
  access_point: {
    icon: WifiIcon,
    color: 'text-emerald-400',
    border: 'border-emerald-500/25 hover:border-emerald-400/60',
    gradient: 'from-emerald-500/15 via-emerald-500/5 to-transparent',
    iconBg: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    badge: 'Wireless AP',
    glow: 'group-hover:shadow-[0_0_20px_rgba(16,185,129,0.2)]',
  },
  medical_device: {
    icon: HeartIcon,
    color: 'text-rose-400',
    border: 'border-rose-500/25 hover:border-rose-400/60',
    gradient: 'from-rose-500/15 via-rose-500/5 to-transparent',
    iconBg: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
    badge: 'Clinical Device',
    glow: 'group-hover:shadow-[0_0_20px_rgba(244,63,94,0.2)]',
  },
};

export const DeviceNode = memo(({ data, selected }) => {
  const type = data.type || 'server';
  const config = nodeConfigs[type] || nodeConfigs.server;
  const Icon = config.icon;
  const status = (data.status || 'active').toLowerCase();
  const department = data.department || 'General';

  const isFailed = status === 'failed' || status === 'critical' || status === 'down';
  const isWarning = status === 'warning' || status === 'degraded';
  const isHealthy = !isFailed && !isWarning;

  const isHighlighted = data.isHighlighted;
  const isHopActive = data.isHopActive;

  // Format bandwidth nicely
  const bandwidthStr = data.config?.bandwidth
    ? formatBandwidth(data.config.bandwidth)
    : '1 Gbps';

  return (
    <div
      className={`group relative w-[210px] rounded-2xl bg-slate-900/95 dark:bg-[#0b1329]/95 border p-3.5 shadow-xl backdrop-blur-2xl transition-all duration-200 select-none ${
        config.border
      } ${config.glow} ${
        selected
          ? 'ring-2 ring-cyan-400 shadow-[0_0_25px_rgba(34,211,238,0.35)] scale-[1.02]'
          : ''
      } ${
        isHopActive
          ? 'ring-2 ring-cyan-400 shadow-[0_0_30px_rgba(6,182,212,0.85)] scale-[1.05] animate-pulse'
          : ''
      } ${
        isHighlighted
          ? 'ring-2 ring-amber-400 shadow-[0_0_20px_rgba(251,191,36,0.5)]'
          : ''
      } ${
        isFailed
          ? '!bg-rose-950/40 !border-rose-500/70 shadow-[0_0_25px_rgba(244,63,94,0.35)]'
          : ''
      }`}
    >
      {/* Ambient background glow gradient */}
      <div
        className={`absolute inset-0 rounded-2xl bg-gradient-to-br ${
          isFailed
            ? 'from-rose-500/20 via-rose-500/5 to-transparent'
            : config.gradient
        } pointer-events-none opacity-80`}
      />

      {/* Optical Fiber Connection Port Handles */}
      <Handle
        type="target"
        position={Position.Top}
        id="top"
        className="!w-3 !h-3 !rounded-full !bg-cyan-400 !border-2 !border-slate-950 shadow-[0_0_8px_#06b6d4] hover:!scale-150 hover:!bg-white transition-all cursor-crosshair"
      />
      <Handle
        type="source"
        position={Position.Bottom}
        id="bottom"
        className="!w-3 !h-3 !rounded-full !bg-cyan-400 !border-2 !border-slate-950 shadow-[0_0_8px_#06b6d4] hover:!scale-150 hover:!bg-white transition-all cursor-crosshair"
      />
      <Handle
        type="target"
        position={Position.Left}
        id="left"
        className="!w-3 !h-3 !rounded-full !bg-cyan-400 !border-2 !border-slate-950 shadow-[0_0_8px_#06b6d4] hover:!scale-150 hover:!bg-white transition-all cursor-crosshair"
      />
      <Handle
        type="source"
        position={Position.Right}
        id="right"
        className="!w-3 !h-3 !rounded-full !bg-cyan-400 !border-2 !border-slate-950 shadow-[0_0_8px_#06b6d4] hover:!scale-150 hover:!bg-white transition-all cursor-crosshair"
      />

      {/* Top Header: Device Icon & Live Status Badge */}
      <div className="relative z-10 flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className={`p-1.5 rounded-xl border flex items-center justify-center shrink-0 shadow-sm ${
              isFailed
                ? 'bg-rose-500/20 text-rose-400 border-rose-500/40'
                : config.iconBg
            }`}
          >
            <Icon className="h-4 w-4" />
          </div>
          <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-400 truncate">
            {config.badge}
          </span>
        </div>

        {/* Live Status Pill with Pulsing Beacon */}
        <div
          className={`px-2 py-0.5 rounded-full border text-[9px] font-mono font-bold flex items-center gap-1.5 shrink-0 shadow-sm ${
            isFailed
              ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
              : isWarning
              ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
              : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
          }`}
        >
          <span className="relative flex h-1.5 w-1.5">
            {isHealthy && (
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            )}
            {isFailed && (
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
            )}
            <span
              className={`relative inline-flex rounded-full h-1.5 w-1.5 ${
                isFailed
                  ? 'bg-rose-500'
                  : isWarning
                  ? 'bg-amber-400'
                  : 'bg-emerald-400'
              }`}
            />
          </span>
          <span>{isFailed ? 'DOWN' : isWarning ? 'WARN' : 'LIVE'}</span>
        </div>
      </div>

      {/* Main Device Label */}
      <div className="relative z-10 mb-2">
        <div
          className="font-bold text-xs text-white tracking-tight truncate leading-tight group-hover:text-cyan-300 transition-colors"
          title={data.label || 'Network Device'}
        >
          {data.label || 'Network Device'}
        </div>
      </div>

      {/* IP & Department Strip */}
      <div className="relative z-10 flex items-center justify-between gap-1.5 mb-2.5">
        <div className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-black/40 border border-white/[0.08] text-[10px] font-mono text-cyan-300/90 truncate shadow-inner">
          <span className="h-1 w-1 rounded-full bg-cyan-400/70 shrink-0" />
          <span className="truncate">{data.ip || '0.0.0.0'}</span>
        </div>

        <span
          className={`rounded-lg px-2 py-0.5 text-[9px] font-mono font-semibold border uppercase tracking-wider truncate shadow-sm ${getDepartmentColor(
            department
          )}`}
          title={`Department: ${department}`}
        >
          {department}
        </span>
      </div>

      {/* Footer Telemetry Specs: Bandwidth & Latency/Reliability */}
      <div className="relative z-10 pt-2 border-t border-white/[0.08] flex items-center justify-between text-[10px] font-mono text-slate-400">
        <div className="flex items-center gap-1 text-slate-300">
          <SignalIcon className="h-3 w-3 text-cyan-400" />
          <span>{bandwidthStr}</span>
        </div>

        <div className="flex items-center gap-1 text-[9px] text-slate-400">
          <span>{data.config?.latency ? `${data.config.latency}ms` : '1.0ms'}</span>
          <span className="text-slate-600">•</span>
          <span className="text-emerald-400">
            {data.config?.reliability
              ? `${(data.config.reliability * (data.config.reliability <= 1 ? 100 : 1)).toFixed(1)}%`
              : '99.9%'}
          </span>
        </div>
      </div>
    </div>
  );
});

// React Flow node types map
export const nodeTypes = {
  device: DeviceNode,
  pc: DeviceNode,
  router: DeviceNode,
  switch: DeviceNode,
  server: DeviceNode,
  firewall: DeviceNode,
  access_point: DeviceNode,
  medical_device: DeviceNode,
};

export default DeviceNode;
