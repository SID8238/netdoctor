import React from 'react';
import { Link } from 'react-router-dom';
import {
  ExclamationCircleIcon,
  HomeIcon,
  WrenchScrewdriverIcon,
  AcademicCapIcon,
} from '@heroicons/react/24/outline';

export default function NotFound() {
  return (
    <div className="min-h-[70vh] flex items-center justify-center p-6">
      <div className="max-w-lg w-full bg-navy-900/90 border border-navy-700/80 rounded-3xl p-8 shadow-2xl text-center backdrop-blur-xl">
        <div className="mx-auto w-16 h-16 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center mb-6">
          <ExclamationCircleIcon className="w-8 h-8 text-cyan-400" />
        </div>

        <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-cyan-400 bg-cyan-500/10 px-3 py-1 rounded-full border border-cyan-500/20 inline-block mb-3">
          Error 404 • Route Disconnected
        </span>

        <h1 className="text-2xl font-extrabold text-white tracking-tight mb-3">
          Network Path Not Found
        </h1>

        <p className="text-xs text-gray-400 leading-relaxed mb-6 max-w-sm mx-auto">
          The requested URL does not match any operational endpoint, clinical diagnostic view, or network topology service in the hospital network registry.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6 text-left">
          <Link
            to="/diagnostics"
            className="flex items-center gap-3 p-3 rounded-xl bg-navy-950 border border-navy-800 hover:border-cyan-500/50 transition-colors group"
          >
            <div className="w-8 h-8 rounded-lg bg-navy-900 flex items-center justify-center border border-navy-700 text-cyan-400 group-hover:scale-105 transition-transform">
              <WrenchScrewdriverIcon className="w-4 h-4" />
            </div>
            <div>
              <span className="text-xs font-semibold text-white block">Diagnostics</span>
              <span className="text-[10px] text-gray-400">Root cause triage</span>
            </div>
          </Link>

          <Link
            to="/builder"
            className="flex items-center gap-3 p-3 rounded-xl bg-navy-950 border border-navy-800 hover:border-cyan-500/50 transition-colors group"
          >
            <div className="w-8 h-8 rounded-lg bg-navy-900 flex items-center justify-center border border-navy-700 text-cyan-400 group-hover:scale-105 transition-transform">
              <HomeIcon className="w-4 h-4" />
            </div>
            <div>
              <span className="text-xs font-semibold text-white block">Topology Builder</span>
              <span className="text-[10px] text-gray-400">Interactive digital twin</span>
            </div>
          </Link>
        </div>

        <div className="pt-2 border-t border-navy-800 flex justify-center">
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-xs font-semibold text-white transition-all shadow-lg shadow-cyan-600/20 active:scale-95"
          >
            <HomeIcon className="w-4 h-4" />
            Return to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
