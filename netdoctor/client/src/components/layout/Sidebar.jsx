import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  HomeIcon,
  CpuChipIcon,
  PaperAirplaneIcon,
  WrenchScrewdriverIcon,
  ExclamationTriangleIcon,
  ArrowPathIcon,
  BeakerIcon,
  ClockIcon,
  Cog6ToothIcon,
  SunIcon,
  MoonIcon,
  ShieldCheckIcon,
  CubeTransparentIcon,
} from '@heroicons/react/24/outline';
import { useTheme } from '../../context/ThemeContext';
import { useNetworkContext } from '../../context/NetworkContext';

const navigationGroups = [
  {
    title: 'Monitoring',
    items: [
      { name: 'Overview', path: '/', icon: HomeIcon },
      { name: '3D Digital Twin', path: '/twin', icon: CubeTransparentIcon, badge: '3D' },
      { name: 'Diagnostics', path: '/diagnostics', icon: WrenchScrewdriverIcon },
      { name: 'Anomaly Detection', path: '/anomalies', icon: ExclamationTriangleIcon },
    ],
  },
  {
    title: 'Simulation & Design',
    items: [
      { name: 'Topology Builder', path: '/builder', icon: CpuChipIcon },
      { name: 'Packet Simulator', path: '/packets', icon: PaperAirplaneIcon },
      { name: 'Disaster Scenarios', path: '/scenarios', icon: BeakerIcon },
    ],
  },
  {
    title: 'Remediation & Audit',
    items: [
      { name: 'Recovery Planner', path: '/recovery', icon: ArrowPathIcon },
      { name: 'Incident Logs', path: '/incidents', icon: ClockIcon },
      { name: 'System Settings', path: '/settings', icon: Cog6ToothIcon },
    ],
  },
];

export default function Sidebar() {
  const { theme, toggleTheme } = useTheme();
  const { currentNetwork } = useNetworkContext();

  return (
    <aside className="fixed inset-y-0 left-0 z-40 w-64 bg-navy-950/95 dark:bg-navy-950/95 bg-white/95 border-r border-slate-200 dark:border-slate-800 backdrop-blur-2xl flex flex-col justify-between select-none shadow-sm">
      {/* Brand Header */}
      <div className="flex flex-col">
        <div className="flex h-16 items-center px-5 gap-3 border-b border-slate-200 dark:border-slate-800">
          <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-cyan-500 to-blue-600 text-white font-black shadow-lg shadow-cyan-500/25">
            <ShieldCheckIcon className="h-5 w-5" />
            <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-400 border-2 border-white dark:border-navy-950 shadow-sm" />
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                NetDoctor
              </span>
              <span className="text-[9px] font-bold tracking-wider uppercase px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30">
                NOC
              </span>
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium truncate max-w-[140px]">
              {currentNetwork?.name || 'Hospital Core Network'}
            </span>
          </div>
        </div>

        {/* Navigation Groups */}
        <div className="py-4 px-3 space-y-5 overflow-y-auto max-h-[calc(100vh-8.5rem)]">
          {navigationGroups.map((group) => (
            <div key={group.title} className="space-y-1">
              <span className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {group.title}
              </span>
              <nav className="space-y-0.5 pt-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      end={item.path === '/'}
                      className={({ isActive }) =>
                        `group flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-all duration-150 ${
                          isActive
                            ? 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 font-semibold border border-cyan-500/25 shadow-sm'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60'
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <Icon
                            className={`h-4 w-4 shrink-0 transition-colors ${
                              isActive
                                ? 'text-cyan-600 dark:text-cyan-400'
                                : 'text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200'
                            }`}
                          />
                          <span className="truncate flex-1">{item.name}</span>
                          {item.badge && (
                            <span className="text-[9px] font-bold font-mono px-1.5 py-0.2 rounded bg-cyan-500/20 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30">
                              {item.badge}
                            </span>
                          )}
                        </>
                      )}
                    </NavLink>
                  );
                })}
              </nav>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Profile / Quick Info / Theme */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-navy-900/40">
        <div className="flex items-center justify-between p-2 rounded-xl bg-white dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            <div className="flex flex-col">
              <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                Live Telemetry
              </span>
              <span className="text-[9px] text-emerald-600 dark:text-emerald-400 font-mono font-medium">
                Realtime Active
              </span>
            </div>
          </div>

          <button
            onClick={toggleTheme}
            className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            {theme === 'dark' ? (
              <SunIcon className="h-4 w-4 text-amber-400" />
            ) : (
              <MoonIcon className="h-4 w-4 text-cyan-600" />
            )}
          </button>
        </div>
      </div>
    </aside>
  );
}
