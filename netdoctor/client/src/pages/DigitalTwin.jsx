import React from 'react';
import { useNetwork } from '../hooks/useNetwork';
import HospitalNetwork3D from '../components/network3d/HospitalNetwork3D';
import { CubeTransparentIcon, SparklesIcon, ShieldCheckIcon } from '@heroicons/react/24/outline';

export default function DigitalTwin() {
  const { nodes, links, currentNetwork, stats } = useNetwork();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-white dark:bg-navy-900/90 border border-slate-200 dark:border-slate-800 shadow-sm backdrop-blur-xl">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30">
              <CubeTransparentIcon className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>3D Hospital Network Digital Twin</span>
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-600 dark:text-cyan-300 border border-cyan-500/40">
                  WebGL 3D
                </span>
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Spatial topology visualization with active packet flow, telemetry beacons, and automated OSPF failover.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-400 text-xs font-semibold flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Digital Twin Synced (16/16 Nodes)</span>
          </div>
        </div>
      </div>

      {/* Full 3D Campus Viewport */}
      <HospitalNetwork3D
        nodes={nodes}
        links={links}
        className="h-[650px]"
      />

      {/* Feature Guide Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="p-4 rounded-xl bg-white dark:bg-navy-900/80 border border-slate-200 dark:border-slate-800 shadow-sm">
          <span className="text-xs font-bold text-cyan-600 dark:text-cyan-400 flex items-center gap-1.5 mb-1">
            <SparklesIcon className="h-4 w-4" />
            3D Spatial Campus Wings
          </span>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
            Infrastructure is categorized spatially into the Data Center Spine, Cardiology & ICU, Radiology PACS, and Emergency Trauma Bay.
          </p>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-navy-900/80 border border-slate-200 dark:border-slate-800 shadow-sm">
          <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 mb-1">
            <ShieldCheckIcon className="h-4 w-4" />
            Real-Time Traveling Packets
          </span>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
            Animated light particles travel along 3D fiber optic curves proportional to bandwidth capacity and link latency.
          </p>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-navy-900/80 border border-slate-200 dark:border-slate-800 shadow-sm">
          <span className="text-xs font-bold text-purple-600 dark:text-purple-400 flex items-center gap-1.5 mb-1">
            <CubeTransparentIcon className="h-4 w-4" />
            Interactive Raycast Inspection
          </span>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
            Click any 3D node or router to glide the camera in and view live IP addresses, department roles, and telemetry vitals.
          </p>
        </div>
      </div>
    </div>
  );
}
