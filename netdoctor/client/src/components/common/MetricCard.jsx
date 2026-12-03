import React from 'react';
import {
  ArrowTrendingUpIcon,
  ArrowTrendingDownIcon,
  MinusIcon,
} from '@heroicons/react/24/outline';

export default function MetricCard({
  title,
  value,
  unit = '',
  icon: Icon,
  trend,
  trendDirection,
  changePercent,
  subtitle,
  description,
  onClick,
  className = '',
  status = 'healthy',
}) {
  const isUp =
    trendDirection === 'up' ||
    (typeof trend === 'string' && trend.startsWith('+')) ||
    (typeof changePercent === 'number' && changePercent > 0);
  const isDown =
    trendDirection === 'down' ||
    (typeof trend === 'string' && trend.startsWith('-')) ||
    (typeof changePercent === 'number' && changePercent < 0);

  const getTrendIcon = () => {
    if (isUp) return <ArrowTrendingUpIcon className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />;
    if (isDown) return <ArrowTrendingDownIcon className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />;
    return <MinusIcon className="w-3.5 h-3.5 text-slate-400" />;
  };

  const getTrendColor = () => {
    if (isUp) return 'text-emerald-600 dark:text-emerald-400';
    if (isDown) return 'text-rose-600 dark:text-rose-400';
    return 'text-slate-500 dark:text-slate-400';
  };

  const displaySubtitle = description || subtitle;

  return (
    <div
      onClick={onClick}
      className={`group relative overflow-hidden rounded-2xl bg-white dark:bg-navy-900/90 border border-slate-200 dark:border-slate-800 p-5 shadow-sm dark:shadow-xl backdrop-blur-xl transition-all duration-200 hover:border-slate-300 dark:hover:border-cyan-500/40 hover:-translate-y-0.5 ${
        onClick ? 'cursor-pointer' : ''
      } ${className}`}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tracking-tight">
          {title}
        </span>
        {Icon && (
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800/80 text-cyan-600 dark:text-cyan-400 border border-slate-200 dark:border-slate-700/80 group-hover:scale-105 transition-all shadow-sm">
            <Icon className="h-4.5 w-4.5" />
          </div>
        )}
      </div>

      <div className="mt-3 flex items-baseline gap-1.5">
        <span className="text-3xl font-black tracking-tight text-slate-900 dark:text-white font-mono">
          {value !== undefined && value !== null ? value : '--'}
        </span>
        {unit && (
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 font-mono">
            {unit}
          </span>
        )}
      </div>

      {(trend !== undefined || displaySubtitle || changePercent !== undefined) && (
        <div className="mt-3.5 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs">
          {trend ? (
            <div className={`flex items-center gap-1 font-mono text-[11px] font-bold ${getTrendColor()}`}>
              {getTrendIcon()}
              <span>{trend}</span>
            </div>
          ) : changePercent !== undefined ? (
            <div className={`flex items-center gap-1 font-mono text-[11px] font-bold ${getTrendColor()}`}>
              {getTrendIcon()}
              <span>{changePercent > 0 ? `+${changePercent}%` : `${changePercent}%`}</span>
            </div>
          ) : (
            <div />
          )}

          {displaySubtitle && (
            <span className="text-slate-400 dark:text-slate-400 text-[11px] truncate max-w-[150px] font-medium">
              {displaySubtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
