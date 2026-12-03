import React from 'react';

export default function LoadingSpinner({
  message = 'Loading data...',
  size = 'md',
  fullScreen = false,
}) {
  const sizeClass = {
    sm: 'w-5 h-5 border-2',
    md: 'w-8 h-8 border-3',
    lg: 'w-12 h-12 border-4',
  }[size] || 'w-8 h-8 border-3';

  const content = (
    <div className="flex flex-col items-center justify-center p-6 space-y-3">
      <div className="relative">
        <div
          className={`${sizeClass} rounded-full border-navy-700 border-t-cyan-400 animate-spin`}
        />
        <div
          className={`absolute inset-0 rounded-full blur-[6px] bg-cyan-400/20 animate-pulse`}
        />
      </div>
      {message && <p className="text-xs uppercase font-medium tracking-wider text-cyan-300/80 animate-pulse">{message}</p>}
    </div>
  );

  if (fullScreen) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/80 backdrop-blur-sm">
        {content}
      </div>
    );
  }

  return content;
}
