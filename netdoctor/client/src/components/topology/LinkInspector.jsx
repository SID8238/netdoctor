import React, { useState, useEffect } from 'react';
import {
  XMarkIcon,
  TrashIcon,
  BoltIcon,
  BoltSlashIcon,
  CheckIcon,
} from '@heroicons/react/24/outline';
import StatusBadge from '../common/StatusBadge';

export default function LinkInspector({
  link,
  sourceNode,
  targetNode,
  onUpdateLink,
  onDeleteLink,
  onClose,
}) {
  const [formData, setFormData] = useState({
    bandwidth: 1000,
    latency: 2,
    cost: 1,
    status: 'active',
    utilization: 20,
    packetLoss: 0,
  });

  const [savedFeedback, setSavedFeedback] = useState(false);

  useEffect(() => {
    if (link) {
      setFormData({
        bandwidth: link.data?.bandwidth ?? (link.bandwidth || 1000),
        latency: link.data?.latency ?? (link.latency || 2),
        cost: link.data?.cost ?? (link.cost || 1),
        status: link.data?.status ?? (link.status || 'active'),
        utilization: link.data?.utilization ?? (link.utilization || 0),
        packetLoss: link.data?.packetLoss ?? (link.packetLoss || 0),
      });
    }
  }, [link]);

  if (!link) return null;

  const handleChange = (field, val) => {
    setFormData((prev) => ({ ...prev, [field]: val }));
  };

  const handleApply = (e) => {
    e?.preventDefault();
    if (onUpdateLink) {
      onUpdateLink(link.id, {
        bandwidth: Number(formData.bandwidth),
        latency: Number(formData.latency),
        cost: Number(formData.cost),
        status: formData.status,
        utilization: Number(formData.utilization),
        packetLoss: Number(formData.packetLoss),
      });
      setSavedFeedback(true);
      setTimeout(() => setSavedFeedback(false), 2000);
    }
  };

  const toggleLinkStatus = () => {
    const nextStatus = formData.status === 'failed' ? 'active' : 'failed';
    handleChange('status', nextStatus);
    if (onUpdateLink) {
      onUpdateLink(link.id, { status: nextStatus });
    }
  };

  return (
    <div className="w-80 border-l border-white/[0.08] bg-navy-900/90 backdrop-blur-xl p-5 flex flex-col h-full overflow-y-auto shadow-2xl">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
        <div className="flex items-center gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-cyan-400">
            Link Inspector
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
        {/* Connection Endpoints */}
        <div className="rounded-xl border border-white/[0.06] bg-navy-950/60 p-3 space-y-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Connection Endpoints
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">Source:</span>
            <span className="font-medium text-white truncate max-w-[180px]">
              {sourceNode?.data?.label || sourceNode?.label || link.source}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">Target:</span>
            <span className="font-medium text-white truncate max-w-[180px]">
              {targetNode?.data?.label || targetNode?.label || link.target}
            </span>
          </div>
        </div>

        {/* Bandwidth */}
        <div>
          <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
            Bandwidth Capacity (Mbps)
          </label>
          <input
            type="number"
            value={formData.bandwidth}
            onChange={(e) => handleChange('bandwidth', e.target.value)}
            className="w-full rounded-xl bg-navy-950/80 border border-white/[0.08] px-3 py-1.5 font-mono text-xs text-white focus:border-cyan-500/50 focus:outline-none transition-colors"
          />
        </div>

        {/* Latency */}
        <div>
          <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
            Propagation Latency (ms)
          </label>
          <input
            type="number"
            step="0.1"
            value={formData.latency}
            onChange={(e) => handleChange('latency', e.target.value)}
            className="w-full rounded-xl bg-navy-950/80 border border-white/[0.08] px-3 py-1.5 font-mono text-xs text-white focus:border-cyan-500/50 focus:outline-none transition-colors"
          />
        </div>

        {/* Routing Cost */}
        <div>
          <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
            Routing Metric / Cost
          </label>
          <input
            type="number"
            value={formData.cost}
            onChange={(e) => handleChange('cost', e.target.value)}
            className="w-full rounded-xl bg-navy-950/80 border border-white/[0.08] px-3 py-1.5 font-mono text-xs text-white focus:border-cyan-500/50 focus:outline-none transition-colors"
          />
        </div>

        {/* Utilization */}
        <div>
          <div className="flex items-center justify-between">
            <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Current Utilization
            </label>
            <span className="text-xs font-mono text-cyan-400 font-semibold">{formData.utilization}%</span>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            value={formData.utilization}
            onChange={(e) => handleChange('utilization', e.target.value)}
            className="mt-1 w-full accent-cyan-400 cursor-pointer"
          />
        </div>

        {/* Packet Loss */}
        <div>
          <div className="flex items-center justify-between">
            <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Packet Loss Rate
            </label>
            <span className="text-xs font-mono text-rose-400 font-semibold">{formData.packetLoss}%</span>
          </div>
          <input
            type="range"
            min="0"
            max="50"
            step="0.5"
            value={formData.packetLoss}
            onChange={(e) => handleChange('packetLoss', e.target.value)}
            className="mt-1 w-full accent-rose-500 cursor-pointer"
          />
        </div>

        {/* Operational Status */}
        <div>
          <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
            Link Status
          </label>
          <select
            value={formData.status}
            onChange={(e) => handleChange('status', e.target.value)}
            className="w-full rounded-xl bg-navy-950/80 border border-white/[0.08] px-3 py-1.5 text-xs text-white capitalize focus:border-cyan-500/50 focus:outline-none transition-colors"
          >
            <option value="active" className="bg-navy-900 text-white">Active</option>
            <option value="degraded" className="bg-navy-900 text-white">Degraded</option>
            <option value="failed" className="bg-navy-900 text-white">Failed / Severed</option>
          </select>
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
              'Apply Link Settings'
            )}
          </button>

          <button
            type="button"
            onClick={toggleLinkStatus}
            className={`w-full flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition-all active:scale-[0.98] ${
              formData.status === 'failed'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                : 'border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
            }`}
          >
            {formData.status === 'failed' ? (
              <>
                <BoltIcon className="h-4 w-4" /> Repair Link
              </>
            ) : (
              <>
                <BoltSlashIcon className="h-4 w-4" /> Sever Link
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onDeleteLink(link.id)}
            className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-white/[0.08] hover:border-rose-500/40 bg-white/[0.04] hover:bg-rose-500/10 text-slate-400 hover:text-rose-400 py-1.5 text-xs transition-colors"
          >
            <TrashIcon className="h-3.5 w-3.5" />
            Delete Link
          </button>
        </div>
      </form>
    </div>
  );
}
