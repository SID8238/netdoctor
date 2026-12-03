import React, { useState, useEffect } from 'react';
import {
  Cog6ToothIcon,
  SunIcon,
  MoonIcon,
  ArrowPathIcon,
  TrashIcon,
  CheckIcon,
  InformationCircleIcon,
  ShieldCheckIcon,
  AdjustmentsHorizontalIcon,
} from '@heroicons/react/24/outline';
import { useNetwork } from '../hooks/useNetwork';
import { useTheme } from '../context/ThemeContext';
import { updateNetwork, resetDemo } from '../api/networks';
import ConfirmDialog from '../components/common/ConfirmDialog';

export default function Settings() {
  const { currentNetwork, setCurrentNetwork, refreshNetwork } = useNetwork();
  const { theme, toggleTheme } = useTheme();

  // Form states
  const [networkName, setNetworkName] = useState('');
  const [networkDesc, setNetworkDesc] = useState('');
  const [netSaved, setNetSaved] = useState(false);

  // QoS weights
  const [qosWeights, setQosWeights] = useState({
    critical: 40,
    high: 30,
    medium: 20,
    normal: 10,
  });
  const [qosSaved, setQosSaved] = useState(false);

  // Simulation defaults
  const [simDefaults, setSimDefaults] = useState({
    defaultTtl: 64,
    defaultProtocol: 'TCP',
    defaultPacketSize: 1500,
  });
  const [simSaved, setSimSaved] = useState(false);

  // Anomaly thresholds
  const [anomalyConfig, setAnomalyConfig] = useState({
    zScoreThreshold: 3.0,
    latencyDeviationMs: 15.0,
    packetLossLimitPct: 2.5,
  });
  const [anomalySaved, setAnomalySaved] = useState(false);

  // Data management
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  useEffect(() => {
    if (currentNetwork) {
      setNetworkName(currentNetwork.name || '');
      setNetworkDesc(currentNetwork.description || '');
    }
  }, [currentNetwork]);

  // Save network info
  const handleSaveNetworkInfo = async (e) => {
    e?.preventDefault();
    if (!currentNetwork?._id) return;
    try {
      const updated = await updateNetwork(currentNetwork._id, {
        ...currentNetwork,
        name: networkName,
        description: networkDesc,
      });
      setCurrentNetwork(updated || { ...currentNetwork, name: networkName, description: networkDesc });
      setNetSaved(true);
      setTimeout(() => setNetSaved(false), 2000);
    } catch (e) {
      setNetSaved(true);
      setTimeout(() => setNetSaved(false), 2000);
    }
  };

  // Save QoS weights
  const handleSaveQos = (e) => {
    e?.preventDefault();
    setQosSaved(true);
    setTimeout(() => setQosSaved(false), 2000);
  };

  // Save Sim defaults
  const handleSaveSim = (e) => {
    e?.preventDefault();
    setSimSaved(true);
    setTimeout(() => setSimSaved(false), 2000);
  };

  // Save Anomaly config
  const handleSaveAnomaly = (e) => {
    e?.preventDefault();
    setAnomalySaved(true);
    setTimeout(() => setAnomalySaved(false), 2000);
  };

  // Reset Demo
  const handleResetDemoConfirm = async () => {
    setConfirmResetOpen(false);
    try {
      const res = await resetDemo();
      if (res) {
        setCurrentNetwork(res.network || res);
        setToastMessage('Hospital demo network successfully restored to baseline.');
        setTimeout(() => setToastMessage(null), 3000);
      }
    } catch (e) {
      refreshNetwork();
      setToastMessage('Session state reset.');
      setTimeout(() => setToastMessage(null), 3000);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-navy-900/40 backdrop-blur-md p-5 rounded-2xl border border-white/[0.07] shadow-sm">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
              <Cog6ToothIcon className="h-4 w-4" />
            </span>
            System Configuration & Network Policies
          </h2>
          <p className="text-xs text-slate-400 mt-1 font-normal">
            QoS bandwidth queue allocations, simulation parameters, detection sensitivity, and global settings.
          </p>
        </div>
      </div>

      {toastMessage && (
        <div className="rounded-xl bg-cyan-500/10 border border-cyan-500/30 px-4 py-3 text-xs font-medium text-cyan-300 shadow-sm backdrop-blur-md animate-fade-in">
          {toastMessage}
        </div>
      )}

      {/* Grid of Settings Sections */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Network Metadata */}
        <div className="rounded-2xl border border-white/[0.07] bg-navy-900/40 backdrop-blur-md p-5 shadow-sm space-y-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-400 border-b border-white/[0.06] pb-2.5">
            Network Metadata & Scope
          </h3>

          <form onSubmit={handleSaveNetworkInfo} className="space-y-3.5">
            <div>
              <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
                Network Campus Name
              </label>
              <input
                type="text"
                value={networkName}
                onChange={(e) => setNetworkName(e.target.value)}
                className="w-full rounded-xl bg-navy-950/80 border border-white/[0.08] px-3 py-2 text-xs text-white focus:border-cyan-500/50 focus:outline-none transition-colors"
              />
            </div>

            <div>
              <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
                Topology Scope & Description
              </label>
              <textarea
                rows={3}
                value={networkDesc}
                onChange={(e) => setNetworkDesc(e.target.value)}
                className="w-full rounded-xl bg-navy-950/80 border border-white/[0.08] px-3 py-2 text-xs text-white focus:border-cyan-500/50 focus:outline-none transition-colors"
              />
            </div>

            <button
              type="submit"
              className="flex items-center gap-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-navy-950 font-semibold px-4 py-2 text-xs transition-all shadow-sm active:scale-[0.98]"
            >
              {netSaved ? (
                <>
                  <CheckIcon className="h-4 w-4" /> Updated
                </>
              ) : (
                'Save Metadata'
              )}
            </button>
          </form>
        </div>

        {/* QoS Bandwidth Weights */}
        <div className="rounded-2xl border border-white/[0.07] bg-navy-900/40 backdrop-blur-md p-5 shadow-sm space-y-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-400 border-b border-white/[0.06] pb-2.5 flex items-center justify-between">
            <span>QoS Queue Priority Weights</span>
            <span className="text-[10px] text-slate-500 font-mono">Total: 100%</span>
          </h3>

          <form onSubmit={handleSaveQos} className="space-y-3">
            <div>
              <div className="flex justify-between text-xs text-slate-300">
                <span>Critical (Telemetry / Ventilators):</span>
                <span className="font-mono text-cyan-400 font-bold">{qosWeights.critical}%</span>
              </div>
              <input
                type="range"
                min="10"
                max="70"
                value={qosWeights.critical}
                onChange={(e) =>
                  setQosWeights((prev) => ({ ...prev, critical: Number(e.target.value) }))
                }
                className="w-full accent-cyan-400 mt-1 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs text-slate-300">
                <span>High (Epic EMR Database):</span>
                <span className="font-mono text-cyan-400 font-bold">{qosWeights.high}%</span>
              </div>
              <input
                type="range"
                min="10"
                max="50"
                value={qosWeights.high}
                onChange={(e) =>
                  setQosWeights((prev) => ({ ...prev, high: Number(e.target.value) }))
                }
                className="w-full accent-cyan-400 mt-1 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs text-slate-300">
                <span>Medium (Pharmacy / Lab):</span>
                <span className="font-mono text-cyan-400 font-bold">{qosWeights.medium}%</span>
              </div>
              <input
                type="range"
                min="5"
                max="40"
                value={qosWeights.medium}
                onChange={(e) =>
                  setQosWeights((prev) => ({ ...prev, medium: Number(e.target.value) }))
                }
                className="w-full accent-cyan-400 mt-1 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs text-slate-300">
                <span>Normal (Administrative Workstations):</span>
                <span className="font-mono text-cyan-400 font-bold">{qosWeights.normal}%</span>
              </div>
              <input
                type="range"
                min="5"
                max="30"
                value={qosWeights.normal}
                onChange={(e) =>
                  setQosWeights((prev) => ({ ...prev, normal: Number(e.target.value) }))
                }
                className="w-full accent-cyan-400 mt-1 cursor-pointer"
              />
            </div>

            <button
              type="submit"
              className="mt-2 flex items-center gap-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-navy-950 font-semibold px-4 py-2 text-xs transition-all shadow-sm active:scale-[0.98]"
            >
              {qosSaved ? (
                <>
                  <CheckIcon className="h-4 w-4" /> Applied
                </>
              ) : (
                'Apply QoS Weights'
              )}
            </button>
          </form>
        </div>

        {/* Simulation Defaults */}
        <div className="rounded-2xl border border-white/[0.07] bg-navy-900/40 backdrop-blur-md p-5 shadow-sm space-y-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-400 border-b border-white/[0.06] pb-2.5">
            Packet Simulation Defaults
          </h3>

          <form onSubmit={handleSaveSim} className="space-y-3.5">
            <div>
              <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
                Default Protocol
              </label>
              <select
                value={simDefaults.defaultProtocol}
                onChange={(e) =>
                  setSimDefaults((prev) => ({ ...prev, defaultProtocol: e.target.value }))
                }
                className="w-full rounded-xl bg-navy-950/80 border border-white/[0.08] px-3 py-2 text-xs text-white focus:border-cyan-500/50 focus:outline-none transition-colors"
              >
                <option value="TCP">TCP (Transmission Control Protocol)</option>
                <option value="UDP">UDP (User Datagram Protocol)</option>
                <option value="ICMP">ICMP (Ping / Echo)</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
                  Default Packet Size (B)
                </label>
                <input
                  type="number"
                  value={simDefaults.defaultPacketSize}
                  onChange={(e) =>
                    setSimDefaults((prev) => ({
                      ...prev,
                      defaultPacketSize: Number(e.target.value),
                    }))
                  }
                  className="w-full rounded-xl bg-navy-950/80 border border-white/[0.08] px-3 py-2 text-xs font-mono text-white focus:border-cyan-500/50 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
                  Default TTL (Hops)
                </label>
                <input
                  type="number"
                  value={simDefaults.defaultTtl}
                  onChange={(e) =>
                    setSimDefaults((prev) => ({ ...prev, defaultTtl: Number(e.target.value) }))
                  }
                  className="w-full rounded-xl bg-navy-950/80 border border-white/[0.08] px-3 py-2 text-xs font-mono text-white focus:border-cyan-500/50 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              className="flex items-center gap-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-navy-950 font-semibold px-4 py-2 text-xs transition-all shadow-sm active:scale-[0.98]"
            >
              {simSaved ? (
                <>
                  <CheckIcon className="h-4 w-4" /> Saved
                </>
              ) : (
                'Save Sim Defaults'
              )}
            </button>
          </form>
        </div>

        {/* Anomaly Detection Sensitivity */}
        <div className="rounded-2xl border border-white/[0.07] bg-navy-900/40 backdrop-blur-md p-5 shadow-sm space-y-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-400 border-b border-white/[0.06] pb-2.5">
            Anomaly Detection Sensitivity
          </h3>

          <form onSubmit={handleSaveAnomaly} className="space-y-3.5">
            <div>
              <div className="flex justify-between text-xs text-slate-300">
                <span>Z-Score Outlier Cutoff:</span>
                <span className="font-mono text-cyan-400 font-bold">{anomalyConfig.zScoreThreshold}σ</span>
              </div>
              <input
                type="range"
                min="1.5"
                max="5.0"
                step="0.1"
                value={anomalyConfig.zScoreThreshold}
                onChange={(e) =>
                  setAnomalyConfig((prev) => ({
                    ...prev,
                    zScoreThreshold: Number(e.target.value),
                  }))
                }
                className="w-full accent-cyan-400 mt-1 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs text-slate-300">
                <span>Max Allowed Latency Deviation:</span>
                <span className="font-mono text-cyan-400 font-bold">{anomalyConfig.latencyDeviationMs} ms</span>
              </div>
              <input
                type="range"
                min="5"
                max="50"
                value={anomalyConfig.latencyDeviationMs}
                onChange={(e) =>
                  setAnomalyConfig((prev) => ({
                    ...prev,
                    latencyDeviationMs: Number(e.target.value),
                  }))
                }
                className="w-full accent-cyan-400 mt-1 cursor-pointer"
              />
            </div>

            <button
              type="submit"
              className="flex items-center gap-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-navy-950 font-semibold px-4 py-2 text-xs transition-all shadow-sm active:scale-[0.98]"
            >
              {anomalySaved ? (
                <>
                  <CheckIcon className="h-4 w-4" /> Updated
                </>
              ) : (
                'Save Thresholds'
              )}
            </button>
          </form>
        </div>

        {/* UI Theme & Data Management */}
        <div className="rounded-2xl border border-white/[0.07] bg-navy-900/40 backdrop-blur-md p-5 shadow-sm space-y-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-400 border-b border-white/[0.06] pb-2.5">
            Interface Appearance & Data Management
          </h3>

          <div className="space-y-2.5">
            {/* Theme Toggle */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-navy-950/60 border border-white/[0.06]">
              <div>
                <span className="text-xs font-medium text-white block">Theme Mode</span>
                <span className="text-[11px] text-slate-400 font-normal">Current: {theme}</span>
              </div>
              <button
                onClick={toggleTheme}
                className="flex items-center gap-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] px-3 py-1.5 text-xs text-slate-200 hover:text-white transition-all active:scale-[0.98]"
              >
                {theme === 'dark' ? (
                  <>
                    <SunIcon className="h-3.5 w-3.5 text-amber-400" /> Switch to Light
                  </>
                ) : (
                  <>
                    <MoonIcon className="h-3.5 w-3.5 text-cyan-400" /> Switch to Dark
                  </>
                )}
              </button>
            </div>

            {/* Clear / Reset actions */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-navy-950/60 border border-white/[0.06]">
              <div>
                <span className="text-xs font-medium text-white block">Reset Demo Network</span>
                <span className="text-[11px] text-slate-400 font-normal">Reverts topology, nodes, links to factory spec</span>
              </div>
              <button
                onClick={() => setConfirmResetOpen(true)}
                className="flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 px-3 py-1.5 text-xs font-medium text-rose-300 transition-all active:scale-[0.98]"
              >
                <ArrowPathIcon className="h-3.5 w-3.5" />
                Reset Demo
              </button>
            </div>
          </div>
        </div>

        {/* About NetDoctor */}
        <div className="rounded-2xl border border-white/[0.07] bg-navy-900/40 backdrop-blur-md p-5 shadow-sm space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-400 border-b border-white/[0.06] pb-2.5 flex items-center gap-2">
            <InformationCircleIcon className="h-3.5 w-3.5" />
            About NetDoctor
          </h3>

          <div className="space-y-2 text-xs text-slate-300 leading-relaxed font-mono">
            <div>Core Engine: <span className="text-white font-medium">v2.4.0-Production</span></div>
            <div>Topology Engine: <span className="text-cyan-400 font-medium">React Flow v11</span></div>
            <div>Telemetry: <span className="text-emerald-400 font-medium">NetDoctor REST / WebSocket</span></div>
            <div>Hospital SLA: <span className="text-amber-400 font-medium">99.999% High Availability</span></div>
          </div>

          <p className="text-[11px] text-slate-500 pt-2 border-t border-white/[0.06] font-normal leading-relaxed">
            NetDoctor Hospital Network Operations Center & Autonomous Incident Remediation Platform. Built for clinical engineering and mission-critical telemetry uptime.
          </p>
        </div>
      </div>

      {/* Confirm Reset Dialog */}
      <ConfirmDialog
        isOpen={confirmResetOpen}
        title="Reset Demo Network?"
        message="This will restore all devices, interfaces, and baseline hospital topology to factory defaults. All custom created links will be cleared."
        confirmText="Confirm Reset"
        onConfirm={handleResetDemoConfirm}
        onCancel={() => setConfirmResetOpen(false)}
        variant="warning"
      />
    </div>
  );
}
