import React, { useState, useEffect } from 'react';
import {
  XMarkIcon,
  TrashIcon,
  BoltIcon,
  BoltSlashIcon,
  CheckIcon,
} from '@heroicons/react/24/outline';
import StatusBadge from '../common/StatusBadge';

const nodeTypesList = [
  'pc',
  'router',
  'switch',
  'server',
  'firewall',
  'access_point',
  'medical_device',
];

const departmentsList = [
  'ICU',
  'Emergency',
  'Laboratory',
  'Pharmacy',
  'Administration',
  'ServerRoom',
  'General',
];

const statusesList = ['active', 'warning', 'degraded', 'failed'];

export default function NodeInspector({
  node,
  connectedLinks = [],
  onUpdateNode,
  onDeleteNode,
  onClose,
}) {
  const [formData, setFormData] = useState({
    label: '',
    type: 'server',
    department: 'General',
    ip: '',
    subnet: '255.255.255.0',
    status: 'active',
    bandwidth: 1000,
    latency: 1.0,
    reliability: 99.9,
  });

  const [savedFeedback, setSavedFeedback] = useState(false);

  useEffect(() => {
    if (node) {
      setFormData({
        label: node.data?.label || node.label || '',
        type: node.data?.type || node.type || 'server',
        department: node.data?.department || node.department || 'General',
        ip: node.data?.ip || node.ip || '',
        subnet: node.data?.subnet || node.subnet || '255.255.255.0',
        status: node.data?.status || node.status || 'active',
        bandwidth: node.data?.config?.bandwidth ?? (node.config?.bandwidth || 1000),
        latency: node.data?.config?.latency ?? (node.config?.latency || 1.0),
        reliability: node.data?.config?.reliability ?? (node.config?.reliability || 99.9),
      });
    }
  }, [node]);

  if (!node) return null;

  const handleChange = (field, val) => {
    setFormData((prev) => ({ ...prev, [field]: val }));
  };

  const handleApply = (e) => {
    e?.preventDefault();
    if (onUpdateNode) {
      onUpdateNode(node.id, {
        label: formData.label,
        type: formData.type,
        department: formData.department,
        ip: formData.ip,
        subnet: formData.subnet,
        status: formData.status,
        config: {
          bandwidth: Number(formData.bandwidth),
          latency: Number(formData.latency),
          reliability: Number(formData.reliability),
        },
      });
      setSavedFeedback(true);
      setTimeout(() => setSavedFeedback(false), 2000);
    }
  };

  const toggleQuickFail = () => {
    const nextStatus = formData.status === 'failed' ? 'active' : 'failed';
    handleChange('status', nextStatus);
    if (onUpdateNode) {
      onUpdateNode(node.id, {
        status: nextStatus,
      });
    }
  };

  return (
    <div className="w-80 border-l border-white/[0.08] bg-navy-900/90 backdrop-blur-xl p-5 flex flex-col h-full overflow-y-auto shadow-2xl">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
        <div className="flex items-center gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-cyan-400">
            Device Inspector
          </h2>
          <StatusBadge status={formData.status} size="sm" />
        </div>
        <button
          onClick={onClose}
          className="rounded-lg p-1 text-slate-400 hover:bg-white/[0.05] hover:text-white transition-colors"
        >
          <XMarkIcon className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={handleApply} className="mt-4 flex-1 space-y-3.5">
        {/* Device ID */}
        <div>
          <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
            Node ID
          </label>
          <input
            type="text"
            readOnly
            value={node.id}
            className="w-full rounded-xl bg-navy-950/80 border border-white/[0.06] px-3 py-1.5 font-mono text-xs text-slate-400 outline-none select-all"
          />
        </div>

        {/* Label */}
        <div>
          <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
            Label Name
          </label>
          <input
            type="text"
            value={formData.label}
            onChange={(e) => handleChange('label', e.target.value)}
            className="w-full rounded-xl bg-navy-950/80 border border-white/[0.08] px-3 py-1.5 text-xs text-white focus:border-cyan-500/50 focus:outline-none transition-colors"
            placeholder="e.g. Core Switch"
          />
        </div>

        {/* Device Type */}
        <div>
          <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
            Type
          </label>
          <select
            value={formData.type}
            onChange={(e) => handleChange('type', e.target.value)}
            className="w-full rounded-xl bg-navy-950/80 border border-white/[0.08] px-3 py-1.5 text-xs text-white capitalize focus:border-cyan-500/50 focus:outline-none transition-colors"
          >
            {nodeTypesList.map((t) => (
              <option key={t} value={t} className="bg-navy-900 text-white">
                {t.replace('_', ' ')}
              </option>
            ))}
          </select>
        </div>

        {/* Department */}
        <div>
          <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
            Department
          </label>
          <select
            value={formData.department}
            onChange={(e) => handleChange('department', e.target.value)}
            className="w-full rounded-xl bg-navy-950/80 border border-white/[0.08] px-3 py-1.5 text-xs text-white focus:border-cyan-500/50 focus:outline-none transition-colors"
          >
            {departmentsList.map((d) => (
              <option key={d} value={d} className="bg-navy-900 text-white">
                {d}
              </option>
            ))}
          </select>
        </div>

        {/* IP Address */}
        <div>
          <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
            IP Address
          </label>
          <input
            type="text"
            value={formData.ip}
            onChange={(e) => handleChange('ip', e.target.value)}
            className="w-full rounded-xl bg-navy-950/80 border border-white/[0.08] px-3 py-1.5 font-mono text-xs text-cyan-300 focus:border-cyan-500/50 focus:outline-none transition-colors"
            placeholder="10.0.0.1"
          />
        </div>

        {/* Subnet */}
        <div>
          <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
            Subnet Mask
          </label>
          <input
            type="text"
            value={formData.subnet}
            onChange={(e) => handleChange('subnet', e.target.value)}
            className="w-full rounded-xl bg-navy-950/80 border border-white/[0.08] px-3 py-1.5 font-mono text-xs text-slate-300 focus:border-cyan-500/50 focus:outline-none transition-colors"
            placeholder="255.255.255.0"
          />
        </div>

        {/* Status */}
        <div>
          <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
            Operational Status
          </label>
          <select
            value={formData.status}
            onChange={(e) => handleChange('status', e.target.value)}
            className="w-full rounded-xl bg-navy-950/80 border border-white/[0.08] px-3 py-1.5 text-xs text-white capitalize focus:border-cyan-500/50 focus:outline-none transition-colors"
          >
            {statusesList.map((s) => (
              <option key={s} value={s} className="bg-navy-900 text-white">
                {s}
              </option>
            ))}
          </select>
        </div>

        {/* Hardware Specs Config */}
        <div className="rounded-xl border border-white/[0.06] bg-navy-950/60 p-3 space-y-2.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-400">
            Hardware Configuration
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-400">Bandwidth (Mbps)</span>
            <input
              type="number"
              value={formData.bandwidth}
              onChange={(e) => handleChange('bandwidth', e.target.value)}
              className="w-24 rounded-lg bg-white/[0.04] border border-white/[0.08] px-2 py-1 text-right font-mono text-xs text-white focus:outline-none focus:border-cyan-500/50"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-400">Latency (ms)</span>
            <input
              type="number"
              step="0.1"
              value={formData.latency}
              onChange={(e) => handleChange('latency', e.target.value)}
              className="w-24 rounded-lg bg-white/[0.04] border border-white/[0.08] px-2 py-1 text-right font-mono text-xs text-white focus:outline-none focus:border-cyan-500/50"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-400">Reliability (%)</span>
            <input
              type="number"
              step="0.01"
              value={formData.reliability}
              onChange={(e) => handleChange('reliability', e.target.value)}
              className="w-24 rounded-lg bg-white/[0.04] border border-white/[0.08] px-2 py-1 text-right font-mono text-xs text-white focus:outline-none focus:border-cyan-500/50"
            />
          </div>
        </div>

        {/* Connected Links Summary */}
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
            Connected Links ({connectedLinks.length})
          </div>
          <div className="max-h-28 overflow-y-auto space-y-1 pr-1">
            {connectedLinks.length === 0 ? (
              <div className="text-xs text-slate-500 italic">No links connected</div>
            ) : (
              connectedLinks.map((l) => (
                <div
                  key={l.id}
                  className="rounded-lg bg-navy-950/60 border border-white/[0.06] px-2.5 py-1 text-[11px] text-slate-300 font-mono flex items-center justify-between"
                >
                  <span className="truncate max-w-[170px]">{l.id}</span>
                  <span className={l.status === 'failed' ? 'text-rose-400 font-medium' : 'text-emerald-400 font-medium'}>
                    {l.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="pt-2 space-y-2">
          <button
            type="submit"
            className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-navy-950 font-semibold py-2 text-xs transition-all shadow-sm active:scale-[0.98]"
          >
            {savedFeedback ? (
              <>
                <CheckIcon className="h-4 w-4" /> Updated
              </>
            ) : (
              'Apply Changes'
            )}
          </button>

          <button
            type="button"
            onClick={toggleQuickFail}
            className={`w-full flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition-all active:scale-[0.98] ${
              formData.status === 'failed'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                : 'border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
            }`}
          >
            {formData.status === 'failed' ? (
              <>
                <BoltIcon className="h-4 w-4" /> Restore Device
              </>
            ) : (
              <>
                <BoltSlashIcon className="h-4 w-4" /> Simulate Failure
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onDeleteNode(node.id)}
            className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-white/[0.08] hover:border-rose-500/40 bg-white/[0.04] hover:bg-rose-500/10 text-slate-400 hover:text-rose-400 py-1.5 text-xs transition-colors"
          >
            <TrashIcon className="h-3.5 w-3.5" />
            Delete Device
          </button>
        </div>
      </form>
    </div>
  );
}
