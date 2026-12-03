/**
 * NetDoctor - Utility formatters and helpers
 */

export function formatLatency(ms) {
  if (ms === null || ms === undefined || isNaN(ms)) return '0 ms';
  if (ms < 1 && ms > 0) return `${(ms * 1000).toFixed(0)} µs`;
  if (ms >= 1000) return `${(ms / 1000).toFixed(2)} s`;
  return `${Number(ms).toFixed(1)} ms`;
}

export function formatBandwidth(mbps) {
  if (mbps === null || mbps === undefined || isNaN(mbps)) return '0 Mbps';
  const val = Number(mbps);
  if (val >= 1000) {
    return `${(val / 1000).toFixed(val % 1000 === 0 ? 0 : 1)} Gbps`;
  }
  return `${val.toFixed(0)} Mbps`;
}

export function formatPercentage(value) {
  if (value === null || value === undefined || isNaN(value)) return '0%';
  return `${Math.round(Number(value))}%`;
}

export function formatTimestamp(date) {
  if (!date) return 'N/A';
  const d = new Date(date);
  if (isNaN(d.getTime())) return 'Invalid date';

  const now = new Date();
  const diffInSec = Math.floor((now.getTime() - d.getTime()) / 1000);

  if (diffInSec < 5) return 'just now';
  if (diffInSec < 60) return `${diffInSec}s ago`;

  const diffInMin = Math.floor(diffInSec / 60);
  if (diffInMin < 60) return `${diffInMin}m ago`;

  const diffInHours = Math.floor(diffInMin / 60);
  if (diffInHours < 24) return `${diffInHours}h ago`;

  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays < 7) return `${diffInDays}d ago`;

  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateTime(date) {
  if (!date) return 'N/A';
  const d = new Date(date);
  if (isNaN(d.getTime())) return 'Invalid date';
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function getStatusColor(status) {
  const norm = (status || '').toLowerCase();
  switch (norm) {
    case 'active':
    case 'healthy':
    case 'operational':
    case 'online':
      return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30';
    case 'warning':
    case 'degraded':
      return 'text-amber-400 bg-amber-500/10 border-amber-500/30';
    case 'failed':
    case 'critical':
    case 'down':
    case 'offline':
      return 'text-rose-400 bg-rose-500/10 border-rose-500/30';
    case 'recovered':
    case 'standby':
      return 'text-cyan-400 bg-cyan-500/10 border-cyan-500/30';
    default:
      return 'text-gray-400 bg-gray-500/10 border-gray-500/30';
  }
}

export function getStatusDotClass(status) {
  const norm = (status || '').toLowerCase();
  switch (norm) {
    case 'active':
    case 'healthy':
      return 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]';
    case 'warning':
      return 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.8)]';
    case 'degraded':
      return 'bg-blue-400 shadow-[0_0_8px_rgba(96,165,250,0.8)]';
    case 'failed':
    case 'critical':
      return 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.8)]';
    case 'recovered':
      return 'bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.8)]';
    default:
      return 'bg-gray-400';
  }
}

export function getSeverityColor(severity) {
  const norm = (severity || '').toLowerCase();
  switch (norm) {
    case 'critical':
      return 'text-rose-400 bg-rose-500/15 border-rose-500/40';
    case 'high':
      return 'text-orange-400 bg-orange-500/15 border-orange-500/40';
    case 'medium':
      return 'text-amber-400 bg-amber-500/15 border-amber-500/40';
    case 'low':
      return 'text-cyan-400 bg-cyan-500/15 border-cyan-500/40';
    default:
      return 'text-gray-400 bg-gray-500/15 border-gray-500/40';
  }
}

export function getDepartmentColor(department) {
  const norm = (department || '').toLowerCase();
  switch (norm) {
    case 'icu':
      return 'border-rose-500/40 bg-rose-500/10 text-rose-300';
    case 'emergency':
      return 'border-amber-500/40 bg-amber-500/10 text-amber-300';
    case 'laboratory':
      return 'border-purple-500/40 bg-purple-500/10 text-purple-300';
    case 'pharmacy':
      return 'border-teal-500/40 bg-teal-500/10 text-teal-300';
    case 'serverroom':
      return 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300';
    case 'administration':
      return 'border-blue-500/40 bg-blue-500/10 text-blue-300';
    default:
      return 'border-gray-500/40 bg-gray-500/10 text-gray-300';
  }
}
