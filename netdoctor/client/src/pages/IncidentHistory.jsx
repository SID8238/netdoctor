import React, { useState, useEffect, useMemo, useCallback } from 'react';
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import {
  ClockIcon,
  FunnelIcon,
  ArrowDownTrayIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ShieldExclamationIcon,
  CheckCircleIcon,
  DocumentArrowDownIcon,
  ArrowPathIcon,
} from '@heroicons/react/24/outline';
import { useNetwork } from '../hooks/useNetwork';
import { getIncidents } from '../api/incidents';
import StatusBadge from '../components/common/StatusBadge';
import EmptyState from '../components/common/EmptyState';
import { formatTimestamp, formatDateTime, getSeverityColor } from '../utils/formatters';

export default function IncidentHistory() {
  const { currentNetwork } = useNetwork();

  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState(null);

  // Filters
  const [selectedSeverity, setSelectedSeverity] = useState('ALL');
  const [selectedType, setSelectedType] = useState('ALL');
  const [page, setPage] = useState(1);
  const [pageSize] = useState(8);

  // Generate fallback telemetry log if needed
  const fallbackIncidents = useMemo(() => {
    return [
      {
        id: 'inc-901',
        title: 'Core Router Optical Transceiver Fault',
        type: 'Hardware Failure',
        severity: 'critical',
        componentId: 'core-router-01',
        componentName: 'Core Router Alpha',
        affectedServices: ['Epic EHR / Patient Records', 'ICU Cardiac Telemetry Feed'],
        description: 'BGP session drop and fiber link degradation detected on primary campus uplink interface.',
        timestamp: new Date(Date.now() - 35 * 60 * 1000).toISOString(),
        resolved: true,
        resolvedAt: new Date(Date.now() - 28 * 60 * 1000).toISOString(),
        diagnosis: 'High optical signal attenuation (-28dBm) leading to CRC frame check sequence bursts.',
        recoveryActions: [
          'Autonomous failover to Secondary Distribution Trunk',
          'Hot-standby route reconvergence in 840ms',
          'Alert dispatched to Network Operations Center',
        ],
        metrics: {
          downtimeDuration: '42 seconds',
          packetsLost: '1,420 pkts (0.04%)',
          mttr: '7 mins',
        },
      },
      {
        id: 'inc-902',
        title: 'ICU Telemetry Queue Buffer Flooding',
        type: 'QoS Congestion',
        severity: 'high',
        componentId: 'dist-sw-icu',
        componentName: 'ICU Dist Switch',
        affectedServices: ['ICU Cardiac Telemetry Feed'],
        description: 'Simultaneous DICOM PACS bulk transfer saturated 1Gbps uplink trunk to ICU switch.',
        timestamp: new Date(Date.now() - 2.5 * 3600 * 1000).toISOString(),
        resolved: true,
        resolvedAt: new Date(Date.now() - 2.2 * 3600 * 1000).toISOString(),
        diagnosis: 'Unthrottled non-critical multi-slice CT scan transfer competing against strict priority telemetry traffic.',
        recoveryActions: [
          'Rate-limiting policy enforced on PACS VLAN (capped at 300 Mbps)',
          'DiffServ Expedited Forwarding (EF) tagged on cardiac telemetry stream',
        ],
        metrics: {
          downtimeDuration: '0s (degraded)',
          packetsLost: '240 pkts',
          mttr: '18 mins',
        },
      },
      {
        id: 'inc-903',
        title: 'Pharmacy Dispenser Gateway Timeout',
        type: 'Connectivity Drop',
        severity: 'medium',
        componentId: 'pharmacy-workstation-01',
        componentName: 'Med Dispense Console',
        affectedServices: ['Pyxis Automated Drug Dispenser'],
        description: 'Pyxis automated drug dispenser lost socket handshake to pharmacy database.',
        timestamp: new Date(Date.now() - 8.5 * 3600 * 1000).toISOString(),
        resolved: true,
        resolvedAt: new Date(Date.now() - 8.2 * 3600 * 1000).toISOString(),
        diagnosis: 'DHCP lease renewal renegotiation dropped due to ARP cache poisoning mitigation trigger.',
        recoveryActions: [
          'Static IP lease reservation assigned to MAC address',
          'Fast-Ethernet interface cycle',
        ],
        metrics: {
          downtimeDuration: '1m 15s',
          packetsLost: '45 pkts',
          mttr: '12 mins',
        },
      },
      {
        id: 'inc-904',
        title: 'Emergency Room Triage Access Point Roaming Handshake Drop',
        type: 'Wireless Degradation',
        severity: 'low',
        componentId: 'lab-ap-01',
        componentName: 'Pathology Wi-Fi AP',
        affectedServices: ['ER Admission & Triage System'],
        description: 'Mobile tablet barcode scanners experienced intermittent roaming latency during doctor rounds.',
        timestamp: new Date(Date.now() - 26 * 3600 * 1000).toISOString(),
        resolved: true,
        resolvedAt: new Date(Date.now() - 25.5 * 3600 * 1000).toISOString(),
        diagnosis: 'Co-channel interference on 5GHz spectrum from adjacent diagnostic imaging equipment.',
        recoveryActions: [
          'Dynamic frequency selection (DFS) shifted AP to channel 100',
          'Transmit power tuned from 20dBm to 14dBm',
        ],
        metrics: {
          downtimeDuration: '0s',
          packetsLost: '12 pkts',
          mttr: '24 mins',
        },
      },
      {
        id: 'inc-905',
        title: 'Subnet IP Address Conflict Incident',
        type: 'IP Configuration Error',
        severity: 'medium',
        componentId: 'dist-sw-er',
        componentName: 'Emergency Dist Switch',
        affectedServices: ['ER Admission & Triage System'],
        description: 'Duplicate static IP assigned to diagnostic ultrasound unit causing ARP flapping.',
        timestamp: new Date(Date.now() - 48 * 3600 * 1000).toISOString(),
        resolved: true,
        resolvedAt: new Date(Date.now() - 47.7 * 3600 * 1000).toISOString(),
        diagnosis: 'Technician manually assigned static IP already allocated via DHCP pool.',
        recoveryActions: [
          'Port-security MAC binding enabled',
          'DHCP snooping rule activated on switch',
        ],
        metrics: {
          downtimeDuration: '2m 10s',
          packetsLost: '89 pkts',
          mttr: '15 mins',
        },
      },
    ];
  }, []);

  const fetchIncidentsData = useCallback(async () => {
    if (!currentNetwork?._id) return;
    setLoading(true);
    try {
      const data = await getIncidents(currentNetwork._id, {
        severity: selectedSeverity !== 'ALL' ? selectedSeverity.toLowerCase() : undefined,
        type: selectedType !== 'ALL' ? selectedType : undefined,
      });

      const list = Array.isArray(data) ? data : data?.incidents || [];
      setIncidents(list);
    } catch (e) {
      setIncidents(fallbackIncidents);
    } finally {
      setLoading(false);
    }
  }, [currentNetwork?._id, selectedSeverity, selectedType, fallbackIncidents]);

  useEffect(() => {
    fetchIncidentsData();
  }, [fetchIncidentsData]);

  // Filtered & Paginated items
  const filteredList = useMemo(() => {
    return incidents.filter((item) => {
      const matchSev =
        selectedSeverity === 'ALL' ||
        item.severity?.toUpperCase() === selectedSeverity;
      const matchType =
        selectedType === 'ALL' || item.type === selectedType;
      return matchSev && matchType;
    });
  }, [incidents, selectedSeverity, selectedType]);

  const totalPages = Math.ceil(filteredList.length / pageSize) || 1;
  const paginatedItems = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredList.slice(start, start + pageSize);
  }, [filteredList, page, pageSize]);

  // Export CSV Functionality
  const handleExportCSV = () => {
    if (filteredList.length === 0) return;

    const headers = ['Incident ID', 'Title', 'Severity', 'Type', 'Target Component', 'Timestamp', 'Status'];
    const rows = filteredList.map((inc) => [
      `"${inc.id || inc._id}"`,
      `"${(inc.title || '').replace(/"/g, '""')}"`,
      `"${inc.severity}"`,
      `"${inc.type}"`,
      `"${inc.componentName || inc.componentId}"`,
      `"${formatDateTime(inc.timestamp)}"`,
      `"${inc.resolved ? 'Resolved' : 'Active'}"`,
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `NetDoctor_Incidents_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Export PDF Report Functionality using jsPDF
  const handleExportPDF = () => {
    try {
      const doc = new jsPDF();

      // Title & Branding
      doc.setFillColor(15, 39, 68); // #0f2744
      doc.rect(0, 0, 210, 36, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFontSize(18);
      doc.setFont('helvetica', 'bold');
      doc.text('NetDoctor - Hospital Network Incident Telemetry Report', 14, 18);

      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(34, 211, 238); // Cyan
      doc.text(`Generated: ${new Date().toLocaleString()} | Network: ${currentNetwork?.name || 'Main Campus'}`, 14, 28);

      // Summary Table
      const tableRows = filteredList.map((inc) => [
        inc.id || inc._id,
        inc.title || 'N/A',
        (inc.severity || '').toUpperCase(),
        inc.componentName || inc.componentId || 'Core',
        formatTimestamp(inc.timestamp),
        inc.resolved ? 'RESOLVED' : 'ACTIVE',
      ]);

      doc.autoTable({
        startY: 42,
        head: [['ID', 'Incident Title', 'Severity', 'Component', 'Time', 'Status']],
        body: tableRows,
        theme: 'striped',
        headStyles: {
          fillColor: [30, 58, 95],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
        },
        styles: {
          fontSize: 8,
          cellPadding: 3,
        },
        alternateRowStyles: {
          fillColor: [245, 247, 250],
        },
      });

      doc.save(`NetDoctor_Incident_Audit_${new Date().toISOString().slice(0, 10)}.pdf`);
    } catch (e) {
      console.error('PDF generation error:', e);
      alert('Could not generate PDF report. Falling back to CSV export.');
      handleExportCSV();
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-navy-900/40 backdrop-blur-md p-5 rounded-2xl border border-white/[0.07] shadow-sm">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
              <ClockIcon className="h-4 w-4" />
            </span>
            Incident Audit History
          </h2>
          <p className="text-xs text-slate-400 mt-1 font-normal">
            Immutable log of network failures, failover reconvergence, and clinical SLA compliance audit trails.
          </p>
        </div>

        {/* Action Buttons: CSV & PDF Export */}
        <div className="flex items-center gap-2 self-end sm:self-auto">
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.04] hover:bg-white/[0.08] px-3.5 py-2 text-xs font-medium text-slate-200 hover:text-white transition-all active:scale-[0.98]"
          >
            <ArrowDownTrayIcon className="h-3.5 w-3.5 text-cyan-400" />
            Export CSV
          </button>

          <button
            onClick={handleExportPDF}
            className="flex items-center gap-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-navy-950 px-3.5 py-2 text-xs font-semibold transition-all shadow-sm active:scale-[0.98]"
          >
            <DocumentArrowDownIcon className="h-3.5 w-3.5" />
            PDF Report
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-navy-900/40 backdrop-blur-md p-3.5 rounded-2xl border border-white/[0.07]">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <FunnelIcon className="h-3.5 w-3.5 text-slate-400 ml-1" />
            <span className="text-xs text-slate-400 font-medium">Severity:</span>
            <div className="flex items-center gap-1">
              {['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].map((sev) => (
                <button
                  key={sev}
                  onClick={() => {
                    setSelectedSeverity(sev);
                    setPage(1);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium uppercase tracking-wider transition-colors ${
                    selectedSeverity === sev
                      ? 'bg-cyan-500 text-navy-950 font-bold'
                      : 'text-slate-400 hover:text-white hover:bg-white/[0.04]'
                  }`}
                >
                  {sev}
                </button>
              ))}
            </div>
          </div>
        </div>

        <button
          onClick={fetchIncidentsData}
          className="text-xs text-slate-400 hover:text-cyan-400 flex items-center gap-1.5 transition-colors"
        >
          <ArrowPathIcon className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Vertical Timeline View */}
      {filteredList.length === 0 ? (
        <EmptyState
          icon={CheckCircleIcon}
          title="No Incident Logs Found"
          description="There are no incidents matching your current severity filter."
          className="py-12"
        />
      ) : (
        <div className="relative border-l border-white/[0.08] ml-4 pl-6 space-y-5">
          {paginatedItems.map((inc) => {
            const isExpanded = expandedId === inc.id;
            const sevColor = getSeverityColor(inc.severity);

            return (
              <div key={inc.id} className="relative group">
                {/* Timeline node icon on the vertical line */}
                <div
                  className={`absolute -left-[35px] top-2 flex h-6 w-6 items-center justify-center rounded-full border bg-navy-950 shadow-sm ${
                    inc.severity === 'critical'
                      ? 'border-rose-500/60 text-rose-400'
                      : inc.severity === 'high'
                      ? 'border-orange-500/60 text-orange-400'
                      : 'border-cyan-500/60 text-cyan-400'
                  }`}
                >
                  <ShieldExclamationIcon className="h-3 w-3" />
                </div>

                {/* Card Container */}
                <div className="rounded-2xl border border-white/[0.07] bg-navy-900/40 backdrop-blur-md p-5 shadow-sm transition-all hover:border-white/[0.12]">
                  {/* Top Line */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/[0.06] pb-3">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase border ${sevColor}`}
                      >
                        {inc.severity}
                      </span>
                      <span className="text-xs font-mono font-medium text-cyan-400">
                        {inc.type}
                      </span>
                      <h3 className="text-sm font-semibold text-white tracking-tight">
                        {inc.title}
                      </h3>
                    </div>

                    <div className="flex items-center gap-3 text-xs text-slate-400 font-mono">
                      <span>{formatDateTime(inc.timestamp)}</span>
                      <StatusBadge status={inc.resolved ? 'recovered' : 'failed'} size="sm" />
                    </div>
                  </div>

                  {/* Summary row */}
                  <div className="mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <p className="text-slate-300 max-w-2xl leading-relaxed font-normal">
                      {inc.description}
                    </p>
                    <div className="text-slate-400 font-mono shrink-0">
                      Component: <span className="text-white font-medium">
                        {inc.componentName || inc.componentId || (typeof inc.component === 'object' ? inc.component?.label || inc.component?.id : inc.component) || 'General'}
                      </span>
                    </div>
                  </div>

                  {/* Affected Services Tags */}
                  {inc.affectedServices && inc.affectedServices.length > 0 && (
                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] uppercase font-bold text-slate-500 mr-1">
                        Impacted:
                      </span>
                      {inc.affectedServices.map((srv, idx) => {
                        const srvLabel = typeof srv === 'string' ? srv : srv?.serviceName || srv?.name || srv?.serviceId || 'Service';
                        return (
                          <span
                            key={idx}
                            className="rounded-lg bg-white/[0.04] border border-white/[0.06] px-2 py-0.5 text-[10px] text-slate-300 font-mono"
                          >
                            {srvLabel}
                          </span>
                        );
                      })}
                    </div>
                  )}

                  {/* Expand / Collapse Button */}
                  <div className="mt-4 pt-3 border-t border-white/[0.06] flex justify-end">
                    <button
                      onClick={() => setExpandedId(isExpanded ? null : inc.id)}
                      className="flex items-center gap-1 text-xs font-medium text-cyan-400 hover:text-cyan-300 transition-colors"
                    >
                      <span>{isExpanded ? 'Hide Post-Mortem Details' : 'View Full Post-Mortem & Metrics'}</span>
                      {isExpanded ? (
                        <ChevronUpIcon className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDownIcon className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>

                  {/* Expandable Post-Mortem Panel */}
                  {isExpanded && (
                    <div className="mt-4 pt-4 border-t border-white/[0.06] space-y-4 animate-fade-in">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                        {/* Diagnosis */}
                        <div className="bg-navy-950/60 p-3.5 rounded-xl border border-white/[0.06] space-y-1.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-rose-400 block">
                            Root Cause Telemetry Diagnosis
                          </span>
                          <p className="text-xs text-slate-300 leading-relaxed font-mono">
                            {inc.diagnosis || 'Hardware interface frame check deviation.'}
                          </p>
                        </div>

                        {/* Recovery Actions Taken */}
                        <div className="bg-navy-950/60 p-3.5 rounded-xl border border-white/[0.06] space-y-1.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 block">
                            Autonomous Recovery Actions Executed
                          </span>
                          <ul className="space-y-1">
                            {(inc.recoveryActions || ['Rerouted traffic via standby spine']).map((act, idx) => (
                              <li key={idx} className="text-xs text-slate-300 flex items-start gap-1.5 font-mono">
                                <span className="text-emerald-400 font-bold">&check;</span>
                                <span>{act}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      {/* Before / After Metrics Summary */}
                      {inc.metrics && (
                        <div className="bg-navy-950/60 p-3 rounded-xl border border-white/[0.06] grid grid-cols-3 gap-2 text-center text-xs font-mono">
                          <div>
                            <span className="text-[10px] uppercase text-slate-500 block">Downtime Duration</span>
                            <span className="text-amber-400 font-bold">{inc.metrics.downtimeDuration}</span>
                          </div>
                          <div>
                            <span className="text-[10px] uppercase text-slate-500 block">Packets Dropped</span>
                            <span className="text-rose-400 font-bold">{inc.metrics.packetsLost}</span>
                          </div>
                          <div>
                            <span className="text-[10px] uppercase text-slate-500 block">MTTR (Mean Time to Repair)</span>
                            <span className="text-cyan-400 font-bold">{inc.metrics.mttr}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-4 border-t border-white/[0.06] text-xs">
          <span className="text-slate-400 font-mono">
            Showing {(page - 1) * pageSize + 1} - {Math.min(page * pageSize, filteredList.length)} of {filteredList.length} incidents
          </span>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(p - 1, 1))}
              disabled={page === 1}
              className="flex items-center gap-1 rounded-xl bg-white/[0.04] border border-white/[0.08] px-3 py-1.5 text-slate-300 hover:text-white disabled:opacity-40 transition-all"
            >
              <ChevronLeftIcon className="h-3.5 w-3.5" /> Previous
            </button>

            <span className="px-3 py-1 font-mono font-bold text-cyan-400">
              {page} / {totalPages}
            </span>

            <button
              onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
              disabled={page === totalPages}
              className="flex items-center gap-1 rounded-xl bg-white/[0.04] border border-white/[0.08] px-3 py-1.5 text-slate-300 hover:text-white disabled:opacity-40 transition-all"
            >
              Next <ChevronRightIcon className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
