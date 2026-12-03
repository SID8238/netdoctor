import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  WrenchScrewdriverIcon,
  ArrowPathIcon,
  CheckCircleIcon,
  MagnifyingGlassIcon,
  FunnelIcon,
  ChevronRightIcon,
  LightBulbIcon,
  BoltIcon,
  ShieldCheckIcon,
  ExclamationTriangleIcon,
  CubeTransparentIcon,
  SparklesIcon,
} from '@heroicons/react/24/outline';
import { useNetwork } from '../hooks/useNetwork';
import { getDiagnostics } from '../api/analytics';
import { updateNetwork } from '../api/networks';
import EmptyState from '../components/common/EmptyState';
import { getSeverityColor } from '../utils/formatters';

function getComponentLabel(comp) {
  if (!comp) return 'General';
  if (typeof comp === 'string') return comp;
  return comp.label || comp.name || comp.id || 'Component';
}

function getComponentId(comp) {
  if (!comp) return '';
  if (typeof comp === 'string') return comp;
  return comp.id || comp.label || '';
}

function getComponentType(comp) {
  if (!comp || typeof comp !== 'object') return null;
  return comp.type || null;
}

export default function Diagnostics() {
  const { currentNetwork, setCurrentNetwork, nodes, links } = useNetwork();
  const navigate = useNavigate();

  const [diagnosticsList, setDiagnosticsList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [feedback, setFeedback] = useState(null); // { type: 'success' | 'error', message: string }
  const [remediatingId, setRemediatingId] = useState(null);

  // Auto-dismiss feedback after 4.5 seconds
  useEffect(() => {
    if (!feedback) return;
    const t = setTimeout(() => setFeedback(null), 4500);
    return () => clearTimeout(t);
  }, [feedback]);

  // Comprehensive local diagnostic generator based on active topology state
  const generateLocalDiagnostics = useCallback(() => {
    const findings = [];

    // 1. Check failed nodes
    (nodes || [])
      .filter((n) => n.status === 'failed' || n.status === 'critical')
      .forEach((n) => {
        findings.push({
          id: `diag-fail-${n.id}`,
          severity: 'critical',
          category: 'Hardware Availability',
          title: `Hardware Outage: ${n.label || n.id}`,
          affectedComponent: {
            id: n.id,
            type: 'node',
            label: n.label || n.id,
          },
          componentName: n.label || n.id,
          evidence: [
            `Device IP ${n.ip || 'Unassigned'} unreachable on port ping/SNMP`,
            `Zero ingress and egress packet telemetry for > 180s`,
            `Upstream switch port down`,
          ],
          cause: `Power supply disruption or NIC firmware panic on ${n.label || n.id}.`,
          recommendation: `Engage on-site biomedical/infrastructure engineer for physical hardware reset or automated failover redirection.`,
        });
      });

    // 2. Check failed links
    (links || [])
      .filter((l) => l.status === 'failed')
      .forEach((l) => {
        findings.push({
          id: `diag-link-${l.id}`,
          severity: 'critical',
          category: 'Physical Layer / Fiber Cut',
          title: `Severed Link Segment: ${l.source} <-> ${l.target}`,
          affectedComponent: {
            id: l.id,
            type: 'link',
            label: `${l.source} <-> ${l.target}`,
          },
          componentName: `Link ${l.id}`,
          evidence: [
            `Loss of optical carrier signal on interface`,
            `100% packet loss measured across trunk`,
            `Autonomous OSPF rerouting activated on redundant spine`,
          ],
          cause: `Physical patch cable disconnection or transponder optical transceiver failure.`,
          recommendation: `Verify optical transceiver power levels on switch ports ${l.source} and ${l.target}, or engage autonomous alternate path.`,
        });
      });

    // 3. High latency / Jitter links
    (links || [])
      .filter((l) => (l.latency || 0) > 10 && l.status !== 'failed')
      .forEach((l) => {
        findings.push({
          id: `diag-lat-${l.id}`,
          severity: 'high',
          category: 'QoS & Latency',
          title: `Excessive Propagation Jitter: ${l.id} (${l.latency}ms)`,
          affectedComponent: {
            id: l.id,
            type: 'link',
            label: `${l.source || l.id} <-> ${l.target || l.id}`,
          },
          componentName: `Link ${l.id}`,
          evidence: [
            `Round-trip latency ${l.latency}ms exceeds standard clinical baseline (2.0ms)`,
            `Buffer queue occupancy > 78% with ${l.packetLoss || 0}% packet loss`,
          ],
          cause: `Buffer bloat and congestion caused by unthrottled PACS imaging background transfers.`,
          recommendation: `Enable DSCP Expedited Forwarding (EF) rate-limiting on high-bandwidth imaging queues to safeguard real-time telemetry.`,
        });
      });

    // 4. Duplicate IP conflicts
    const ipOccurrences = new Map();
    (nodes || []).forEach((n) => {
      const ip = (n.ip || '').trim();
      if (ip && ip !== '0.0.0.0') {
        if (!ipOccurrences.has(ip)) ipOccurrences.set(ip, []);
        ipOccurrences.get(ip).push(n);
      }
    });

    ipOccurrences.forEach((nodeList, ip) => {
      if (nodeList.length > 1) {
        findings.push({
          id: `diag-ip-conflict-${ip.replace(/\./g, '-')}`,
          severity: 'high',
          category: 'IP Addressing & ARP',
          title: `Duplicate IP Address Conflict: ${ip}`,
          affectedComponent: {
            id: nodeList[0].id,
            type: 'node',
            label: `${nodeList.map((n) => n.label || n.id).join(' & ')}`,
          },
          componentName: ip,
          evidence: [
            `MAC address flapping detected on upstream access switch`,
            `Intermittent ARP reply collisions across clinical VLAN`,
            `Assigned to both ${nodeList[0].label || nodeList[0].id} and ${nodeList[1].label || nodeList[1].id}`,
          ],
          cause: `Static IP misconfiguration or overlapping DHCP pool assignment.`,
          recommendation: `Reassign unique static IP or renew DHCP reservation for conflicting devices.`,
        });
      }
    });

    return findings;
  }, [nodes, links]);

  // Fetch or generate diagnostics
  const fetchDiagnostics = useCallback(async () => {
    setLoading(true);
    try {
      if (currentNetwork?._id) {
        const data = await getDiagnostics(currentNetwork._id);
        const apiList = Array.isArray(data) ? data : data?.findings || data?.diagnostics || [];
        const localList = generateLocalDiagnostics();
        
        // Merge without duplicates
        const seenIds = new Set(apiList.map((d) => d.id));
        const merged = [...apiList];
        localList.forEach((ld) => {
          if (!seenIds.has(ld.id)) {
            merged.push(ld);
            seenIds.add(ld.id);
          }
        });
        setDiagnosticsList(merged);
      } else {
        setDiagnosticsList(generateLocalDiagnostics());
      }
    } catch (err) {
      setDiagnosticsList(generateLocalDiagnostics());
    } finally {
      setLoading(false);
    }
  }, [currentNetwork?._id, generateLocalDiagnostics]);

  useEffect(() => {
    fetchDiagnostics();
  }, [fetchDiagnostics]);

  // ==========================================
  // Interactive Simulation & Remediation Handlers
  // ==========================================

  const handleInjectFault = (type) => {
    if (!currentNetwork) return;
    let updatedNodes = [...nodes];
    let updatedLinks = [...links];
    let toast = '';

    if (type === 'fiber_cut') {
      // Find core spine link or first available link
      const targetLink =
        updatedLinks.find(
          (l) =>
            l.id === 'link-r1-r2' ||
            l.id === 'l1' ||
            (l.source?.includes('router') && l.target?.includes('router'))
        ) || updatedLinks[0];

      if (targetLink) {
        updatedLinks = updatedLinks.map((l) =>
          l.id === targetLink.id ? { ...l, status: 'failed', packetLoss: 100 } : l
        );
        toast = `⚡ INJECTED: Fiber Trunk Disruption on ${targetLink.id} (${targetLink.source} <-> ${targetLink.target}). Autonomous OSPF failover active on redundant spine!`;
      }
    } else if (type === 'pacs_congestion') {
      const pacsLink =
        updatedLinks.find(
          (l) =>
            l.id?.includes('pacs') ||
            l.target?.includes('pacs') ||
            l.source?.includes('pacs') ||
            l.target?.includes('rad') ||
            l.source?.includes('rad')
        ) || updatedLinks[1] || updatedLinks[0];

      if (pacsLink) {
        updatedLinks = updatedLinks.map((l) =>
          l.id === pacsLink.id
            ? { ...l, latency: 38, packetLoss: 14, utilization: 94 }
            : l
        );
        toast = `⚡ INJECTED: Radiology PACS Optical Link Congestion (Latency: 38ms, Loss: 14%). High Jitter advisory triggered.`;
      }
    } else if (type === 'cardiac_outage') {
      const cardiacNode =
        updatedNodes.find(
          (n) =>
            n.id?.includes('card') ||
            n.id?.includes('icu') ||
            n.department?.toLowerCase()?.includes('card')
        ) ||
        updatedNodes.find((n) => n.type === 'switch') ||
        updatedNodes[0];

      if (cardiacNode) {
        updatedNodes = updatedNodes.map((n) =>
          n.id === cardiacNode.id ? { ...n, status: 'failed' } : n
        );
        toast = `⚡ INJECTED: Critical Hardware Outage on ${cardiacNode.label || cardiacNode.id} (Cardiology & ICU Telemetry).`;
      }
    } else if (type === 'ip_conflict') {
      if (updatedNodes.length >= 2) {
        const conflictIp = '10.0.1.50';
        updatedNodes = updatedNodes.map((n, idx) => {
          if (idx === 0 || idx === 1) {
            return { ...n, ip: conflictIp };
          }
          return n;
        });
        toast = `⚡ INJECTED: Duplicate IP Address Conflict (${conflictIp}) between ${updatedNodes[0].label || updatedNodes[0].id} and ${updatedNodes[1].label || updatedNodes[1].id}.`;
      }
    }

    const newNet = { ...currentNetwork, nodes: updatedNodes, links: updatedLinks };
    setCurrentNetwork(newNet);
    if (currentNetwork._id) {
      updateNetwork(currentNetwork._id, { nodes: updatedNodes, links: updatedLinks }).catch(() => {});
    }
    setFeedback({ type: 'error', message: toast });
  };

  const handleHealAll = async () => {
    if (!currentNetwork) return;
    const baseNodes = nodes.map((n, idx) => ({
      ...n,
      status: 'active',
      ip: n.ip === '10.0.1.50' ? `10.0.${Math.floor(idx / 5)}.${(idx % 5) + 1}` : n.ip,
    }));
    const baseLinks = links.map((l) => ({
      ...l,
      status: 'active',
      latency: l.latency > 10 ? 1.4 : l.latency,
      packetLoss: 0,
      utilization: Math.min(l.utilization || 18, 30),
    }));

    const healedNet = { ...currentNetwork, nodes: baseNodes, links: baseLinks };
    setCurrentNetwork(healedNet);
    if (currentNetwork._id) {
      updateNetwork(currentNetwork._id, { nodes: baseNodes, links: baseLinks }).catch(() => {});
    }
    setFeedback({
      type: 'success',
      message: '🛡️ AUTONOMOUS SELF-HEAL COMPLETE: All hospital nodes, optical links, and routing paths restored to 100% nominal state.',
    });
  };

  const handleRemediateFinding = (finding) => {
    if (!currentNetwork) return;
    setRemediatingId(finding.id);

    const compId = getComponentId(finding.affectedComponent);
    let updatedNodes = [...nodes];
    let updatedLinks = [...links];

    // Remediate node
    if (
      finding.affectedComponent?.type === 'node' ||
      finding.id?.includes('fail') ||
      finding.id?.includes('conflict') ||
      finding.category?.includes('Hardware')
    ) {
      updatedNodes = updatedNodes.map((n, idx) => {
        if (n.id === compId || compId === '' || finding.title?.includes(n.label)) {
          return {
            ...n,
            status: 'active',
            ip: finding.id?.includes('conflict') ? `10.0.50.${idx + 10}` : n.ip,
          };
        }
        return n;
      });
    }

    // Remediate link
    if (
      finding.affectedComponent?.type === 'link' ||
      finding.id?.includes('link') ||
      finding.id?.includes('lat') ||
      finding.category?.includes('Physical') ||
      finding.category?.includes('QoS')
    ) {
      updatedLinks = updatedLinks.map((l) => {
        if (l.id === compId || finding.title?.includes(l.id)) {
          return {
            ...l,
            status: 'active',
            latency: 1.5,
            packetLoss: 0,
            utilization: 22,
          };
        }
        return l;
      });
    }

    const healedNet = { ...currentNetwork, nodes: updatedNodes, links: updatedLinks };
    setCurrentNetwork(healedNet);
    if (currentNetwork._id) {
      updateNetwork(currentNetwork._id, { nodes: updatedNodes, links: updatedLinks }).catch(() => {});
    }

    setTimeout(() => {
      setRemediatingId(null);
      setFeedback({
        type: 'success',
        message: `🛡️ Autonomous Remediation Deployed: ${finding.title} has been resolved successfully!`,
      });
    }, 400);
  };

  // Counts summary
  const summaryCounts = useMemo(() => {
    const counts = { critical: 0, high: 0, medium: 0, low: 0 };
    diagnosticsList.forEach((d) => {
      const s = (d?.severity || '').toLowerCase();
      if (counts[s] !== undefined) counts[s]++;
    });
    return counts;
  }, [diagnosticsList]);

  // Filtered list
  const filteredFindings = useMemo(() => {
    return diagnosticsList.filter((item) => {
      const matchSeverity =
        severityFilter === 'ALL' || item.severity?.toUpperCase() === severityFilter;

      const q = searchQuery.toLowerCase().trim();
      if (!q) return matchSeverity;

      const compText =
        typeof item.affectedComponent === 'object'
          ? `${item.affectedComponent?.label || ''} ${item.affectedComponent?.id || ''} ${
              item.affectedComponent?.type || ''
            }`
          : String(item.affectedComponent || '');

      const matchSearch =
        item.title?.toLowerCase().includes(q) ||
        compText.toLowerCase().includes(q) ||
        item.category?.toLowerCase().includes(q) ||
        item.cause?.toLowerCase().includes(q) ||
        item.recommendation?.toLowerCase().includes(q);

      return matchSeverity && matchSearch;
    });
  }, [diagnosticsList, severityFilter, searchQuery]);

  return (
    <div className="space-y-6">
      {/* Dynamic Feedback Toast */}
      {feedback && (
        <div
          className={`p-4 rounded-xl border flex items-center justify-between gap-3 text-xs font-semibold shadow-lg backdrop-blur-md transition-all animate-in fade-in slide-in-from-top-2 duration-200 ${
            feedback.type === 'success'
              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
              : 'bg-rose-500/15 border-rose-500/40 text-rose-300'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {feedback.type === 'success' ? (
              <ShieldCheckIcon className="h-5 w-5 text-emerald-400 shrink-0" />
            ) : (
              <ExclamationTriangleIcon className="h-5 w-5 text-rose-400 shrink-0" />
            )}
            <span className="leading-snug">{feedback.message}</span>
          </div>
          <button
            onClick={() => setFeedback(null)}
            className="text-gray-400 hover:text-white px-2 py-0.5 rounded cursor-pointer"
          >
            &times;
          </button>
        </div>
      )}

      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-navy-900/80 p-5 rounded-2xl border border-white/[0.07] backdrop-blur-xl shadow-sm">
        <div>
          <h2 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
            <WrenchScrewdriverIcon className="h-5 w-5 text-cyan-400" />
            Diagnostic Findings & Self-Healing Engine
          </h2>
          <p className="text-xs text-gray-400 mt-1">
            Real-time heuristic root-cause analysis, clinical fault injection, and autonomous multi-criteria remediation.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start md:self-auto">
          <button
            onClick={handleHealAll}
            className="flex items-center gap-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 px-3.5 py-1.5 text-xs font-bold text-emerald-300 hover:text-white transition-all cursor-pointer shadow-sm active:scale-95"
          >
            <ShieldCheckIcon className="h-4 w-4 text-emerald-400" />
            Self-Heal All
          </button>

          <button
            onClick={fetchDiagnostics}
            disabled={loading}
            className="flex items-center gap-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] px-3.5 py-1.5 text-xs font-semibold text-gray-200 hover:text-white transition-all cursor-pointer"
          >
            <ArrowPathIcon className={`h-3.5 w-3.5 ${loading ? 'animate-spin text-cyan-400' : ''}`} />
            Run Scan
          </button>
        </div>
      </div>

      {/* Interactive Fault Simulation Toolbar */}
      <div className="rounded-2xl border border-white/[0.08] bg-navy-950/60 p-4 backdrop-blur-md">
        <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/[0.06]">
          <div className="flex items-center gap-2">
            <BoltIcon className="h-4 w-4 text-amber-400 animate-pulse" />
            <span className="text-xs font-bold text-white uppercase tracking-wider font-mono">
              Clinical Fault Simulation Sandbox
            </span>
          </div>
          <span className="text-[11px] text-gray-400 hidden sm:inline">
            Click any button to inject a live incident and observe autonomous diagnosis
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <button
            onClick={() => handleInjectFault('fiber_cut')}
            className="flex items-center justify-center gap-2 p-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 hover:border-rose-500/40 text-xs font-semibold text-rose-300 transition-all cursor-pointer active:scale-95 text-left"
          >
            <BoltIcon className="h-4 w-4 text-rose-400 shrink-0" />
            <div>
              <div className="font-bold">Break Fiber Trunk</div>
              <div className="text-[10px] text-rose-400/80 font-normal">Core Spine OSPF Cut</div>
            </div>
          </button>

          <button
            onClick={() => handleInjectFault('pacs_congestion')}
            className="flex items-center justify-center gap-2 p-2.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/25 hover:border-amber-500/40 text-xs font-semibold text-amber-300 transition-all cursor-pointer active:scale-95 text-left"
          >
            <BoltIcon className="h-4 w-4 text-amber-400 shrink-0" />
            <div>
              <div className="font-bold">Congest PACS Link</div>
              <div className="text-[10px] text-amber-400/80 font-normal">38ms Latency & Loss</div>
            </div>
          </button>

          <button
            onClick={() => handleInjectFault('cardiac_outage')}
            className="flex items-center justify-center gap-2 p-2.5 rounded-xl bg-purple-500/10 hover:bg-purple-500/20 border border-purple-500/25 hover:border-purple-500/40 text-xs font-semibold text-purple-300 transition-all cursor-pointer active:scale-95 text-left"
          >
            <BoltIcon className="h-4 w-4 text-purple-400 shrink-0" />
            <div>
              <div className="font-bold">Fail Cardiac Switch</div>
              <div className="text-[10px] text-purple-400/80 font-normal">ICU Telemetry Loss</div>
            </div>
          </button>

          <button
            onClick={() => handleInjectFault('ip_conflict')}
            className="flex items-center justify-center gap-2 p-2.5 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/25 hover:border-sky-500/40 text-xs font-semibold text-sky-300 transition-all cursor-pointer active:scale-95 text-left"
          >
            <BoltIcon className="h-4 w-4 text-sky-400 shrink-0" />
            <div>
              <div className="font-bold">Duplicate IP Conflict</div>
              <div className="text-[10px] text-sky-400/80 font-normal">ARP Collision (10.0.1.50)</div>
            </div>
          </button>
        </div>
      </div>

      {/* Summary Severity Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <div
          onClick={() => setSeverityFilter(severityFilter === 'CRITICAL' ? 'ALL' : 'CRITICAL')}
          className={`cursor-pointer rounded-xl border p-4 transition-all duration-150 ${
            severityFilter === 'CRITICAL'
              ? 'bg-rose-500/10 border-rose-500/50 shadow-sm'
              : 'bg-navy-900/80 border-white/[0.07] hover:border-white/20'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono uppercase tracking-wider text-rose-400">
              Critical Issues
            </span>
            <span className="h-2 w-2 rounded-full bg-rose-500 animate-pulse" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-white">
            {summaryCounts.critical}
          </div>
          <div className="mt-1 text-[10px] text-gray-400">Urgent hospital impact</div>
        </div>

        <div
          onClick={() => setSeverityFilter(severityFilter === 'HIGH' ? 'ALL' : 'HIGH')}
          className={`cursor-pointer rounded-xl border p-4 transition-all duration-150 ${
            severityFilter === 'HIGH'
              ? 'bg-amber-500/10 border-amber-500/50 shadow-sm'
              : 'bg-navy-900/80 border-white/[0.07] hover:border-white/20'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono uppercase tracking-wider text-amber-400">
              High Severity
            </span>
            <span className="h-2 w-2 rounded-full bg-amber-500" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-white">
            {summaryCounts.high}
          </div>
          <div className="mt-1 text-[10px] text-gray-400">Redundancy degraded</div>
        </div>

        <div
          onClick={() => setSeverityFilter(severityFilter === 'MEDIUM' ? 'ALL' : 'MEDIUM')}
          className={`cursor-pointer rounded-xl border p-4 transition-all duration-150 ${
            severityFilter === 'MEDIUM'
              ? 'bg-sky-500/10 border-sky-500/50 shadow-sm'
              : 'bg-navy-900/80 border-white/[0.07] hover:border-white/20'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono uppercase tracking-wider text-sky-400">
              Medium Issues
            </span>
            <span className="h-2 w-2 rounded-full bg-sky-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-white">
            {summaryCounts.medium}
          </div>
          <div className="mt-1 text-[10px] text-gray-400">Latency / Jitter anomalies</div>
        </div>

        <div
          onClick={() => setSeverityFilter(severityFilter === 'LOW' ? 'ALL' : 'LOW')}
          className={`cursor-pointer rounded-xl border p-4 transition-all duration-150 ${
            severityFilter === 'LOW'
              ? 'bg-cyan-500/10 border-cyan-500/50 shadow-sm'
              : 'bg-navy-900/80 border-white/[0.07] hover:border-white/20'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono uppercase tracking-wider text-cyan-400">
              Low / Advisory
            </span>
            <span className="h-2 w-2 rounded-full bg-cyan-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-white">
            {summaryCounts.low}
          </div>
          <div className="mt-1 text-[10px] text-gray-400">Optimization opportunities</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-navy-900/80 p-2.5 rounded-xl border border-white/[0.07] shadow-sm">
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <FunnelIcon className="h-3.5 w-3.5 text-gray-400 ml-2" />
          <div className="flex items-center gap-1">
            {['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].map((lvl) => (
              <button
                key={lvl}
                onClick={() => setSeverityFilter(lvl)}
                className={`px-3 py-1 rounded-lg text-xs font-mono transition-colors cursor-pointer ${
                  severityFilter === lvl
                    ? 'bg-white/[0.1] text-white font-semibold shadow-sm'
                    : 'text-gray-400 hover:text-white hover:bg-white/[0.04]'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        <div className="relative w-full sm:w-72">
          <MagnifyingGlassIcon className="h-3.5 w-3.5 absolute left-3 top-2.5 text-gray-400" />
          <input
            type="text"
            placeholder="Search findings, components, cause..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-lg bg-navy-950/80 border border-white/[0.08] pl-8 pr-3 py-1.5 text-xs text-white placeholder-gray-500 focus:border-cyan-400 focus:outline-none transition-colors"
          />
        </div>
      </div>

      {/* Findings List or Interactive Healthy Sandbox */}
      {filteredFindings.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.08] bg-navy-900/50 p-8 backdrop-blur-xl text-center space-y-5">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <CheckCircleIcon className="h-7 w-7" />
          </div>

          <div className="max-w-md mx-auto space-y-1.5">
            <h3 className="text-base font-bold text-white">Hospital Campus Network is 100% Operational</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              All 16 hospital nodes and 18 fiber trunk paths are online within strict clinical SLA limits. Click below to inject a simulated clinical incident.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 max-w-2xl mx-auto pt-2">
            <div
              onClick={() => handleInjectFault('fiber_cut')}
              className="p-3.5 rounded-xl bg-white/[0.03] hover:bg-rose-500/10 border border-white/[0.06] hover:border-rose-500/30 text-left transition-all cursor-pointer group"
            >
              <div className="flex items-center gap-2 text-rose-400 font-bold text-xs mb-1">
                <BoltIcon className="h-3.5 w-3.5 group-hover:scale-110 transition-transform" />
                <span>Test OSPF Failover</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-snug">
                Sever primary spine optical trunk to trigger autonomous rerouting.
              </p>
            </div>

            <div
              onClick={() => handleInjectFault('pacs_congestion')}
              className="p-3.5 rounded-xl bg-white/[0.03] hover:bg-amber-500/10 border border-white/[0.06] hover:border-amber-500/30 text-left transition-all cursor-pointer group"
            >
              <div className="flex items-center gap-2 text-amber-400 font-bold text-xs mb-1">
                <BoltIcon className="h-3.5 w-3.5 group-hover:scale-110 transition-transform" />
                <span>Test DSCP EF QoS</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-snug">
                Simulate PACS bulk image transfer causing buffer bloat and jitter.
              </p>
            </div>

            <div
              onClick={() => handleInjectFault('cardiac_outage')}
              className="p-3.5 rounded-xl bg-white/[0.03] hover:bg-purple-500/10 border border-white/[0.06] hover:border-purple-500/30 text-left transition-all cursor-pointer group"
            >
              <div className="flex items-center gap-2 text-purple-400 font-bold text-xs mb-1">
                <BoltIcon className="h-3.5 w-3.5 group-hover:scale-110 transition-transform" />
                <span>Test ICU Redundancy</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-snug">
                Power down Cardiac access switch to evaluate patient telemetry failover.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredFindings.map((finding) => {
            const sevColor = getSeverityColor(finding.severity);
            const compLabel = getComponentLabel(finding.affectedComponent);
            const compType = getComponentType(finding.affectedComponent);
            const isRemediating = remediatingId === finding.id;

            return (
              <div
                key={finding.id}
                className="rounded-2xl border border-white/[0.08] bg-navy-900/80 p-5 shadow-sm backdrop-blur-xl transition-all duration-150 hover:border-white/20"
              >
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/[0.06] pb-3">
                  <div className="flex items-center gap-3">
                    <span
                      className={`text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full border ${sevColor}`}
                    >
                      {finding.severity}
                    </span>
                    <h3 className="text-sm font-bold text-white tracking-tight">
                      {finding.title}
                    </h3>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-gray-400 font-mono bg-white/[0.03] px-2.5 py-0.5 rounded-md border border-white/[0.06]">
                      {finding.category || 'General'}
                    </span>
                    <button
                      onClick={() => navigate('/digital-twin')}
                      title="Inspect in 3D Digital Twin"
                      className="inline-flex items-center gap-1 rounded-md bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 px-2.5 py-0.5 text-xs text-cyan-300 font-mono transition-colors cursor-pointer"
                    >
                      <CubeTransparentIcon className="h-3 w-3 text-cyan-400" />
                      <span>3D View</span>
                    </button>
                    <button
                      onClick={() => navigate('/builder')}
                      title="Inspect in 2D Builder"
                      className="inline-flex items-center gap-1 rounded-md bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] px-2.5 py-0.5 text-xs text-slate-300 font-mono transition-colors cursor-pointer"
                    >
                      {compType && (
                        <span className="text-[10px] uppercase font-sans text-gray-400 mr-0.5">
                          {compType}:
                        </span>
                      )}
                      <span>{compLabel}</span>
                      <ChevronRightIcon className="h-3 w-3" />
                    </button>
                  </div>
                </div>

                {/* Body: Evidence, Cause, Recommendation */}
                <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Evidence */}
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-gray-400 font-bold">
                      Telemetry Evidence
                    </span>
                    <ul className="space-y-1">
                      {Array.isArray(finding.evidence) && finding.evidence.length > 0 ? (
                        finding.evidence.map((bullet, idx) => (
                          <li
                            key={idx}
                            className="text-xs text-gray-300 flex items-start gap-1.5 leading-relaxed"
                          >
                            <span className="text-cyan-400 font-bold">&bull;</span>
                            <span>{typeof bullet === 'string' ? bullet : JSON.stringify(bullet)}</span>
                          </li>
                        ))
                      ) : (
                        <li className="text-xs text-gray-400 italic">No specific telemetry recorded</li>
                      )}
                    </ul>
                  </div>

                  {/* Root Cause */}
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-gray-400 font-bold">
                      Probable Root Cause
                    </span>
                    <p className="text-xs text-gray-300 leading-relaxed bg-white/[0.02] p-3 rounded-xl border border-white/[0.04]">
                      {finding.cause || 'Under continuous diagnostic investigation.'}
                    </p>
                  </div>

                  {/* Recommendation */}
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-cyan-400 font-bold flex items-center gap-1">
                      <LightBulbIcon className="h-3.5 w-3.5" /> Recommended Remediation
                    </span>
                    <p className="text-xs text-cyan-200/90 leading-relaxed bg-cyan-950/20 p-3 rounded-xl border border-cyan-500/20">
                      {finding.recommendation || 'Consult network topology documentation.'}
                    </p>
                  </div>
                </div>

                {/* Footer Action Bar */}
                <div className="mt-4 pt-3.5 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-[11px] text-slate-400 font-mono">
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                    <span>Affected Target: <strong className="text-white">{compLabel}</strong></span>
                  </div>

                  <button
                    onClick={() => handleRemediateFinding(finding)}
                    disabled={isRemediating}
                    className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-navy-950 font-bold px-4 py-2 text-xs shadow-md shadow-cyan-500/20 transition-all cursor-pointer active:scale-95"
                  >
                    <ShieldCheckIcon className={`h-4 w-4 ${isRemediating ? 'animate-spin' : ''}`} />
                    <span>{isRemediating ? 'Deploying Fix...' : 'Autonomous Remediation (Apply Fix)'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
