import React from 'react';
import { Routes, Route } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { NetworkProvider } from './context/NetworkContext';
import Layout from './components/layout/Layout';

// Pages
import Dashboard from './pages/Dashboard';
import DigitalTwin from './pages/DigitalTwin';
import NetworkBuilder from './pages/NetworkBuilder';
import PacketSimulator from './pages/PacketSimulator';
import Diagnostics from './pages/Diagnostics';
import AnomalyDetection from './pages/AnomalyDetection';
import RecoveryPlanner from './pages/RecoveryPlanner';
import Scenarios from './pages/Scenarios';
import IncidentHistory from './pages/IncidentHistory';
import Settings from './pages/Settings';
import NotFound from './pages/NotFound';

export default function App() {
  return (
    <ThemeProvider>
      <NetworkProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/twin" element={<DigitalTwin />} />
            <Route path="/builder" element={<NetworkBuilder />} />
            <Route path="/packets" element={<PacketSimulator />} />
            <Route path="/diagnostics" element={<Diagnostics />} />
            <Route path="/anomalies" element={<AnomalyDetection />} />
            <Route path="/recovery" element={<RecoveryPlanner />} />
            <Route path="/scenarios" element={<Scenarios />} />
            <Route path="/incidents" element={<IncidentHistory />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </NetworkProvider>
    </ThemeProvider>
  );
}
