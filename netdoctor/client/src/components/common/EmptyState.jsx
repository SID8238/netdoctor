import React from 'react';
import { InformationCircleIcon } from '@heroicons/react/24/outline';

export default function EmptyState({
  icon: Icon = InformationCircleIcon,
  title = 'No Data Available',
  description = 'There are currently no items or telemetry data to display.',
  actionLabel,
  onAction,
  className = '',
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center p-8 text-center rounded-xl border border-dashed border-navy-700/80 bg-navy-900/40 backdrop-blur-sm ${className}`}
    >
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-navy-800/80 text-cyan-400 border border-navy-700 shadow-inner mb-4">
        <Icon className="h-7 w-7" />
      </div>
      <h3 className="text-base font-semibold text-gray-200">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm text-gray-400 leading-relaxed">
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          onClick={onAction}
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-navy-950 font-medium px-4 py-2 text-xs uppercase tracking-wider transition-all duration-150 shadow-md hover:shadow-cyan-500/20 active:scale-95"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
