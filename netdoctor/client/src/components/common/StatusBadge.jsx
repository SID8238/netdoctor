import React from 'react';

export default function StatusBadge({
  status = 'active',
  size = 'md',
  pulse = false,
  showDot = true,
  className = '',
}) {
  const norm = (status || '').toLowerCase();

  const colorStyles = {
    active: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    healthy: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    warning: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
    degraded: 'bg-sky-500/10 text-sky-400 border-sky-500/20',
    failed: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
    critical: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
    recovered: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20',
    impacted: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
    operational: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  }[norm] || 'bg-gray-500/10 text-gray-400 border-gray-500/20';

  const dotColors = {
    active: 'bg-emerald-400',
    healthy: 'bg-emerald-400',
    warning: 'bg-amber-400',
    degraded: 'bg-sky-400',
    failed: 'bg-rose-500',
    critical: 'bg-rose-500',
    recovered: 'bg-cyan-400',
    impacted: 'bg-rose-500',
    operational: 'bg-emerald-400',
  }[norm] || 'bg-gray-400';

  const sizeStyles = {
    sm: 'text-[10px] px-2 py-0.5 gap-1',
    md: 'text-[11px] px-2.5 py-0.5 gap-1.5',
    lg: 'text-xs px-3 py-1 gap-2 font-medium',
  }[size] || 'text-[11px] px-2.5 py-0.5 gap-1.5';

  const dotSizes = {
    sm: 'w-1 h-1',
    md: 'w-1.5 h-1.5',
    lg: 'w-2 h-2',
  }[size] || 'w-1.5 h-1.5';

  const label =
    norm.charAt(0).toUpperCase() + norm.slice(1);

  return (
    <span
      className={`inline-flex items-center rounded-full border font-mono tracking-wider ${sizeStyles} ${colorStyles} ${className}`}
    >
      {showDot && (
        <span className="relative flex items-center justify-center">
          {pulse && (
            <span
              className={`absolute inline-flex h-full w-full rounded-full opacity-75 animate-ping ${dotColors}`}
            />
          )}
          <span className={`relative inline-flex rounded-full ${dotSizes} ${dotColors}`} />
        </span>
      )}
      <span>{label}</span>
    </span>
  );
}
