import React from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import TopBar from './TopBar';
import ErrorBoundary from '../common/ErrorBoundary';

export default function Layout() {
  return (
    <div className="min-h-screen bg-navy-950 text-slate-900 dark:text-slate-100 flex selection:bg-cyan-500/25 selection:text-cyan-200">
      {/* Fixed Left Navigation */}
      <Sidebar />

      {/* Main App Container */}
      <div className="flex-1 pl-64 flex flex-col min-h-screen">
        <TopBar />
        <main className="flex-1 p-8 overflow-y-auto max-w-[1600px] w-full mx-auto">
          <ErrorBoundary>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
}
