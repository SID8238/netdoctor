import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  SunIcon,
  MoonIcon,
  ArrowPathIcon,
  ServerStackIcon,
  SignalIcon,
} from '@heroicons/react/24/outline';
import { useNetworkContext } from '../../context/NetworkContext';
import { useTheme } from '../../context/ThemeContext';
import { getHealth } from '../../api/analytics';

const pageTitles = {
  '/': 'Operations Center',
  '/twin': '3D Hospital Digital Twin',
  '/builder': 'Topology Architecture',
  '/packets': 'Packet Simulator',
  '/diagnostics': 'Diagnostic Engine',
  '/anomalies': 'Anomaly Detection',
  '/recovery': 'Autonomous Recovery',
  '/scenarios': 'Disaster & What-If',
  '/incidents': 'Incident Audit Logs',
  '/settings': 'System Settings',
};

export default function TopBar() {
  const location = useLocation();
  const { currentNetwork, networks, loadNetwork, refreshNetwork } = useNetworkContext();
  const { theme, toggleTheme } = useTheme();

  const [healthScore, setHealthScore] = useState(98);
  const [loadingHealth, setLoadingHealth] = useState(false);

  // Derive health score
  useEffect(() => {
    let isMounted = true;
    async function fetchScore() {
      if (!currentNetwork?._id) return;
      try {
        setLoadingHealth(true);
        const data = await getHealth(currentNetwork._id);
        const rawScore = data?.health?.score ?? data?.score ?? data?.healthScore;
        if (isMounted && rawScore !== undefined && rawScore !== null) {
          setHealthScore(Math.round(rawScore));
          return;
        }
      } catch (err) {
        if (currentNetwork.nodes && currentNetwork.nodes.length > 0) {
          const total = currentNetwork.nodes.length;
          const active = currentNetwork.nodes.filter(
            (n) => n.status === 'active' || n.status === 'healthy'
          ).length;
          const computed = Math.round((active / total) * 100);
          if (isMounted) setHealthScore(computed);
        }
      } finally {
        if (isMounted) setLoadingHealth(false);
      }
    }

    fetchScore();
    return () => {
      isMounted = false;
    };
  }, [currentNetwork?._id]);

  const currentTitle = pageTitles[location.pathname] || 'NetDoctor Management';

  const getHealthBadgeStyle = (score) => {
    if (score >= 90) {
      return {
        badge: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25',
        dot: 'bg-emerald-500',
      };
    } else if (score >= 70) {
      return {
        badge: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25',
        dot: 'bg-amber-500',
      };
    } else {
      return {
        badge: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/25',
        dot: 'bg-rose-500',
      };
    }
  };

  const healthStyle = getHealthBadgeStyle(healthScore);

  return (
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-navy-950/80 px-8 backdrop-blur-2xl transition-colors select-none shadow-sm">
      {/* Page Title & Breadcrumb */}
      <div className="flex items-center gap-2.5">
        <span className="text-xs text-slate-400 dark:text-slate-500 font-medium">NetDoctor</span>
        <span className="text-xs text-slate-300 dark:text-slate-600">/</span>
        <h1 className="text-sm font-semibold tracking-tight text-slate-900 dark:text-white">
          {currentTitle}
        </h1>
      </div>

      {/* Action controls */}
      <div className="flex items-center gap-3">
        {/* Network selector dropdown */}
        <div className="flex items-center gap-2 rounded-xl bg-slate-100 dark:bg-navy-900/90 border border-slate-200 dark:border-slate-800 px-3 py-1.5 shadow-sm hover:border-slate-300 dark:hover:border-slate-700 transition-all">
          <ServerStackIcon className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400 shrink-0" />
          <select
            value={currentNetwork?._id || ''}
            onChange={(e) => loadNetwork(e.target.value)}
            className="bg-transparent text-xs font-medium text-slate-800 dark:text-slate-200 outline-none cursor-pointer pr-1"
          >
            {networks.map((net) => (
              <option
                key={net._id}
                value={net._id}
                className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              >
                {net.name} {net.isDemo ? '(Demo)' : ''}
              </option>
            ))}
          </select>
        </div>

        {/* Live Network Health Chip */}
        <div
          className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold ${healthStyle.badge}`}
        >
          <span className="relative flex h-2 w-2">
            <span
              className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${healthStyle.dot}`}
            />
            <span className={`relative inline-flex rounded-full h-2 w-2 ${healthStyle.dot}`} />
          </span>
          <span className="font-mono text-[11px] font-bold">HEALTH {healthScore}%</span>
        </div>

        {/* Refresh Network State Button */}
        <button
          onClick={refreshNetwork}
          className="p-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 transition-all"
          title="Reload network topology"
        >
          <ArrowPathIcon className={`h-4 w-4 ${loadingHealth ? 'animate-spin' : ''}`} />
        </button>

        {/* Theme Switcher Toggle */}
        <button
          onClick={toggleTheme}
          className="p-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 transition-all"
          title={theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
        >
          {theme === 'dark' ? (
            <SunIcon className="h-4 w-4 text-amber-400" />
          ) : (
            <MoonIcon className="h-4 w-4 text-cyan-600" />
          )}
        </button>
      </div>
    </header>
  );
}
