import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AcademicCapIcon,
  PlayIcon,
  CheckCircleIcon,
  LightBulbIcon,
  ClockIcon,
  TrophyIcon,
  ArrowPathIcon,
  ExclamationCircleIcon,
  ArrowRightIcon,
  WrenchScrewdriverIcon,
} from '@heroicons/react/24/outline';
import { useNetwork } from '../hooks/useNetwork';
import { applyFailure } from '../api/simulation';
import { resetDemo } from '../api/networks';

const challengesData = [
  {
    id: 'ch-1',
    title: '1. Failed Core Router Alpha',
    difficulty: 'beginner',
    description:
      'The central hospital Core Router 1 (Primary) has suffered an ungraceful hardware failure. The server room and EMR database are isolated from clinical departments.',
    fault: {
      type: 'node_failure',
      targetId: 'core-router-1',
      params: { reason: 'Hardware failure' },
    },
    objectives: [
      'Isolate the failed core router using Diagnostics or Topology Builder',
      'Verify which clinical services (ICU Monitoring, Emergency Records) are impacted',
      'Trigger standby router failover or restore device status to active',
    ],
    hints: [
      'Inspect the Diagnostics tab to see evidence of 100% packet drop on 10.0.0.1.',
      'Head to Autonomous Recovery Planner to execute an automated standby failover reroute via Core Router 2.',
      'Alternatively, open Network Builder, select Core Router 1, and toggle "Restore Device".',
    ],
    maxScore: 100,
    solution:
      'Core Router 1 serves as the central primary gateway. When it fails, BGP peering drops. Rerouting via Core Router 2 or power-cycling restores full L3 connectivity.',
  },
  {
    id: 'ch-2',
    title: '2. Broken Fiber Link to ICU',
    difficulty: 'beginner',
    description:
      'A physical fiber optic cable between the Core Router and the ICU Access Switch was severed during facility maintenance.',
    fault: {
      type: 'link_failure',
      targetId: 'link-icu-switch-core1',
      params: { reason: 'Physical fiber break' },
    },
    objectives: [
      'Identify the severed link segment link-icu-switch-core1',
      'Assess ICU cardiac telemetry drop rate',
      'Repair or reroute traffic across redundant paths',
    ],
    hints: [
      'Look at the Link Inspector on link-icu-switch-core1 in Network Builder.',
      'Check the Diagnostics page for link severance alerts.',
      'Restoring link-icu-switch-core1 re-establishes ICU telemetry flow.',
    ],
    maxScore: 100,
    solution:
      'Hospital network architectures maintain redundant links. Restoring link-icu-switch-core1 bypasses the severed direct fiber trunk.',
  },
  {
    id: 'ch-3',
    title: '3. IP Configuration Error & Conflict',
    difficulty: 'intermediate',
    description:
      'A critical core router was assigned an invalid IP address (999.999.999.999) corrupting routing tables.',
    fault: {
      type: 'ip_misconfiguration',
      targetId: 'core-router-1',
      params: { ip: '999.999.999.999' },
    },
    objectives: [
      'Detect the invalid IP configuration on core-router-1',
      'Fix the IP configuration in the Device Inspector',
      'Validate that all clinical workstations can resolve the gateway',
    ],
    hints: [
      'Check the Diagnostics page for an invalid IP address alert.',
      'Open Network Builder and inspect IP addresses under ServerRoom.',
      'Reassign 10.0.0.1 with subnet 255.255.255.0.',
    ],
    maxScore: 150,
    solution:
      'Invalid IP octets prevent route propagation. Static reservations for critical core infrastructure must follow strict IPv4 dot-decimal standards.',
  },
  {
    id: 'ch-4',
    title: '4. Clinical Network Congestion & Jitter',
    difficulty: 'intermediate',
    description:
      'A massive bulk upload of high-resolution radiological DICOM scans is saturating distribution switches, causing telemetry jitter spikes.',
    fault: {
      type: 'bandwidth_saturation',
      targetId: 'link-gen-switch-core2',
      params: { value: 95 },
    },
    objectives: [
      'Detect high bandwidth utilization on link-gen-switch-core2',
      'Prioritize life-critical telemetry packets using QoS Expedited Forwarding',
      'Reduce packet drop to < 0.1%',
    ],
    hints: [
      'Check the Diagnostics tab to identify which link exceeded the 80% saturation threshold.',
      'Head to Packet Simulator and send a "critical" priority packet to measure queue delay.',
      'In Settings, ensure Critical QoS priority weight is allocated the highest queue headroom.',
    ],
    maxScore: 150,
    solution:
      'Non-critical bulk imaging traffic must be rate-limited or balanced across alternative trunks so real-time life-support telemetry retains guaranteed bandwidth.',
  },
  {
    id: 'ch-5',
    title: '5. Cascading Multi-Point Infrastructure Outage',
    difficulty: 'advanced',
    description:
      'A dual electrical fault has caused both Core Router 1 and the backup firewall link to fail simultaneously.',
    fault: {
      type: 'node_failure',
      targetId: 'core-router-1',
      params: { secondaryTarget: 'link-core2-firewall' },
    },
    objectives: [
      'Perform dual-point triage on both primary core routing and backup firewall paths',
      'Execute multi-path autonomous recovery across adjacent routes',
      'Restore ER and ICU workstation access to clinical database servers',
    ],
    hints: [
      'This challenge involves multiple concurrent failures.',
      'Check both the core router and firewall links in Recovery Planner.',
      'Execute the recommended alternative recovery path to restore telemetry.',
    ],
    maxScore: 200,
    solution:
      'In cascading disaster scenarios, priority is given to life-critical ICU and Emergency clinical services first, followed by administrative paths.',
  },
];

export default function LearningMode() {
  const { currentNetwork, setCurrentNetwork, refreshNetwork } = useNetwork();
  const navigate = useNavigate();

  const [activeChallenge, setActiveChallenge] = useState(null);
  const [revealedHints, setRevealedHints] = useState(0);
  const [completedObjectives, setCompletedObjectives] = useState({});
  const [secondsElapsed, setSecondsElapsed] = useState(0);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [challengeCompleted, setChallengeCompleted] = useState(false);
  const [finalScore, setFinalScore] = useState(0);

  const timerRef = useRef(null);

  // Timer loop
  useEffect(() => {
    if (isTimerRunning) {
      timerRef.current = setInterval(() => {
        setSecondsElapsed((prev) => prev + 1);
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isTimerRunning]);

  // Start Challenge
  const handleStartChallenge = async (challenge) => {
    try {
      // 1. Reset demo network first to provide clean starting slate
      const resetNet = await resetDemo();
      if (resetNet) {
        setCurrentNetwork(resetNet.network || resetNet);
      }
    } catch (e) {
      // Proceed with current network
    }

    // 2. Induce the challenge's specific fault
    try {
      if (currentNetwork?._id) {
        await applyFailure(currentNetwork._id, {
          type: challenge.fault.type,
          targetId: challenge.fault.targetId,
          params: challenge.fault.params || {},
        });

        if (challenge.fault.params?.secondaryTarget) {
          await applyFailure(currentNetwork._id, {
            type: 'link_failure',
            targetId: challenge.fault.params.secondaryTarget,
            params: {},
          });
        }
        await refreshNetwork();
      }
    } catch (e) {
      // Fallback: manually mark the node/link in local context
      setCurrentNetwork((prev) => {
        if (!prev) return prev;
        const targetId = challenge.fault.targetId;
        const updatedNodes = (prev.nodes || []).map((n) =>
          n.id === targetId ? { ...n, status: 'failed' } : n
        );
        const updatedLinks = (prev.links || []).map((l) =>
          l.id === targetId ? { ...l, status: 'failed' } : l
        );
        return { ...prev, nodes: updatedNodes, links: updatedLinks };
      });
    }

    setActiveChallenge(challenge);
    setRevealedHints(0);
    setCompletedObjectives({});
    setSecondsElapsed(0);
    setIsTimerRunning(true);
    setChallengeCompleted(false);
    setFinalScore(0);
  };

  // Toggle objective checkbox
  const toggleObjective = (index) => {
    setCompletedObjectives((prev) => ({
      ...prev,
      [index]: !prev[index],
    }));
  };

  // Reveal next hint
  const handleRevealHint = () => {
    if (activeChallenge && revealedHints < activeChallenge.hints.length) {
      setRevealedHints((prev) => prev + 1);
    }
  };

  // Check Solution
  const handleCheckSolution = () => {
    if (!activeChallenge) return;

    // Calculate score: maxScore minus hint penalty (15 pts per hint) minus time penalty
    const hintPenalty = revealedHints * 15;
    const timePenalty = Math.min(25, Math.floor(secondsElapsed / 45) * 5);
    const calculated = Math.max(20, activeChallenge.maxScore - hintPenalty - timePenalty);

    setIsTimerRunning(false);
    setFinalScore(calculated);
    setChallengeCompleted(true);
  };

  // Format timer
  const formatTimer = (sec) => {
    const mins = Math.floor(sec / 60);
    const s = sec % 60;
    return `${mins.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const getDifficultyBadge = (diff) => {
    switch (diff) {
      case 'beginner':
        return 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30';
      case 'intermediate':
        return 'bg-amber-500/15 text-amber-400 border-amber-500/30';
      case 'advanced':
        return 'bg-rose-500/15 text-rose-400 border-rose-500/30';
      default:
        return 'bg-gray-500/15 text-gray-400 border-gray-500/30';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-navy-900/60 p-4 rounded-2xl border border-navy-800">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            <AcademicCapIcon className="h-6 w-6 text-cyan-400" />
            Clinical IT Troubleshooting Simulation Lab
          </h2>
          <p className="text-xs text-gray-400 mt-0.5">
            Hands-on biomedical network incident simulations, diagnosis drills, and scoring evaluations.
          </p>
        </div>

        {activeChallenge && (
          <button
            onClick={() => {
              setActiveChallenge(null);
              setIsTimerRunning(false);
            }}
            className="text-xs text-gray-400 hover:text-white underline font-mono"
          >
            Exit Active Lab
          </button>
        )}
      </div>

      {/* Active Challenge Runner Interface */}
      {activeChallenge ? (
        <div className="rounded-2xl border-2 border-cyan-400/50 bg-navy-900/90 p-6 shadow-2xl space-y-6 animate-fade-in">
          {/* Active Lab Header with Timer and Score */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-navy-800 pb-4">
            <div>
              <div className="flex items-center gap-2.5 mb-1">
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase border ${getDifficultyBadge(
                    activeChallenge.difficulty
                  )}`}
                >
                  {activeChallenge.difficulty}
                </span>
                <span className="text-xs font-mono text-cyan-400 font-bold">
                  Max: {activeChallenge.maxScore} PTS
                </span>
              </div>
              <h3 className="text-lg font-bold text-white tracking-tight">
                {activeChallenge.title}
              </h3>
            </div>

            {/* Timer Display */}
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 rounded-xl bg-navy-950 border border-navy-800 px-4 py-2 font-mono text-cyan-400">
                <ClockIcon className="h-5 w-5" />
                <span className="text-base font-bold">{formatTimer(secondsElapsed)}</span>
              </div>

              {!challengeCompleted && (
                <button
                  onClick={handleCheckSolution}
                  className="flex items-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-navy-950 font-bold px-4 py-2 text-xs uppercase tracking-wider transition-all shadow-md active:scale-95"
                >
                  <CheckCircleIcon className="h-4 w-4" />
                  Check Solution
                </button>
              )}
            </div>
          </div>

          {/* Description & Navigation Shortcuts */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-4">
              <div className="bg-navy-950/70 p-4 rounded-xl border border-navy-800 space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-rose-400">
                  Scenario Brief
                </span>
                <p className="text-xs text-gray-300 leading-relaxed">
                  {activeChallenge.description}
                </p>
              </div>

              {/* Objectives Checklist */}
              <div className="space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                  Mission Objectives Checklist
                </span>
                <div className="space-y-2">
                  {activeChallenge.objectives.map((obj, idx) => {
                    const isDone = Boolean(completedObjectives[idx]);
                    return (
                      <div
                        key={idx}
                        onClick={() => toggleObjective(idx)}
                        className={`cursor-pointer rounded-xl border p-3 flex items-center justify-between transition-colors ${
                          isDone
                            ? 'bg-emerald-950/20 border-emerald-500/50 text-emerald-200'
                            : 'bg-navy-950/50 border-navy-800 text-gray-300 hover:border-navy-700'
                        }`}
                      >
                        <div className="flex items-center gap-3 text-xs">
                          <input
                            type="checkbox"
                            checked={isDone}
                            onChange={() => {}}
                            className="rounded accent-emerald-500 h-4 w-4"
                          />
                          <span className={isDone ? 'line-through text-gray-400' : ''}>{obj}</span>
                        </div>
                        {isDone && <CheckCircleIcon className="h-4 w-4 text-emerald-400 shrink-0" />}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Quick Navigation Tools for Student */}
            <div className="space-y-4">
              <div className="rounded-xl border border-navy-800 bg-navy-950/80 p-4 space-y-3">
                <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-400 block">
                  Investigation Tool Links
                </span>
                <p className="text-[11px] text-gray-400">
                  Navigate to clinical diagnostic and recovery modules to triage the injected fault:
                </p>

                <div className="space-y-2">
                  <button
                    onClick={() => navigate('/diagnostics')}
                    className="w-full flex items-center justify-between rounded-lg bg-navy-900 border border-navy-700 hover:border-cyan-400 px-3 py-2 text-xs text-white transition-colors"
                  >
                    <span>1. Diagnostics Console</span>
                    <ArrowRightIcon className="h-3.5 w-3.5 text-cyan-400" />
                  </button>
                  <button
                    onClick={() => navigate('/recovery')}
                    className="w-full flex items-center justify-between rounded-lg bg-navy-900 border border-navy-700 hover:border-cyan-400 px-3 py-2 text-xs text-white transition-colors"
                  >
                    <span>2. Recovery Planner</span>
                    <ArrowRightIcon className="h-3.5 w-3.5 text-cyan-400" />
                  </button>
                  <button
                    onClick={() => navigate('/builder')}
                    className="w-full flex items-center justify-between rounded-lg bg-navy-900 border border-navy-700 hover:border-cyan-400 px-3 py-2 text-xs text-white transition-colors"
                  >
                    <span>3. Topology Canvas</span>
                    <ArrowRightIcon className="h-3.5 w-3.5 text-cyan-400" />
                  </button>
                </div>
              </div>

              {/* Hints Box */}
              <div className="rounded-xl border border-navy-800 bg-navy-950/80 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1">
                    <LightBulbIcon className="h-3.5 w-3.5" /> Hints ({revealedHints}/{activeChallenge.hints.length})
                  </span>
                  {revealedHints < activeChallenge.hints.length && (
                    <button
                      onClick={handleRevealHint}
                      className="text-[11px] font-semibold text-cyan-400 hover:text-cyan-300 underline"
                    >
                      Reveal Next (-15 PTS)
                    </button>
                  )}
                </div>

                {revealedHints === 0 ? (
                  <p className="text-xs text-gray-500 italic">No hints revealed yet. Try solving autonomously for max score!</p>
                ) : (
                  <div className="space-y-2">
                    {activeChallenge.hints.slice(0, revealedHints).map((h, idx) => (
                      <div
                        key={idx}
                        className="text-xs text-amber-200/90 bg-amber-500/10 p-2.5 rounded-lg border border-amber-500/20 leading-relaxed font-mono"
                      >
                        Hint {idx + 1}: {h}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Solution & Score Modal / Panel on Completion */}
          {challengeCompleted && (
            <div className="rounded-xl border-2 border-emerald-500/70 bg-emerald-950/30 p-6 space-y-4 animate-fade-in">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/40">
                    <TrophyIcon className="h-7 w-7" />
                  </div>
                  <div>
                    <h4 className="text-lg font-bold text-white">Challenge Completed!</h4>
                    <span className="text-xs text-emerald-300">
                      Elapsed Time: {formatTimer(secondsElapsed)}
                    </span>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-xs text-gray-400 font-bold uppercase tracking-wider block">
                    Final Score
                  </span>
                  <span className="font-mono text-3xl font-extrabold text-emerald-400">
                    {finalScore} / {activeChallenge.maxScore}
                  </span>
                </div>
              </div>

              <div className="pt-2 border-t border-emerald-500/30 space-y-2">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-300 block">
                  Clinical Engineering Post-Mortem & Explanation:
                </span>
                <p className="text-xs text-gray-200 leading-relaxed bg-navy-950/80 p-3.5 rounded-xl border border-navy-800 font-mono">
                  {activeChallenge.solution}
                </p>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  onClick={() => handleStartChallenge(activeChallenge)}
                  className="rounded-xl border border-navy-700 bg-navy-800 px-4 py-2 text-xs text-gray-300 hover:text-white"
                >
                  Try Again
                </button>
                <button
                  onClick={() => setActiveChallenge(null)}
                  className="rounded-xl bg-cyan-500 hover:bg-cyan-400 text-navy-950 font-bold px-4 py-2 text-xs uppercase tracking-wider"
                >
                  Return to Challenge List
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Challenges Gallery List */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {challengesData.map((chal) => (
            <div
              key={chal.id}
              className="rounded-2xl border border-navy-700/60 bg-navy-900/90 p-5 shadow-xl flex flex-col justify-between hover:border-cyan-500/40 transition-all duration-200 group"
            >
              <div>
                {/* Header */}
                <div className="flex items-center justify-between mb-3 border-b border-navy-800 pb-3">
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase border ${getDifficultyBadge(
                      chal.difficulty
                    )}`}
                  >
                    {chal.difficulty}
                  </span>
                  <span className="font-mono text-xs font-bold text-cyan-400">
                    {chal.maxScore} PTS
                  </span>
                </div>

                <h3 className="text-base font-bold text-white tracking-tight group-hover:text-cyan-300 transition-colors">
                  {chal.title}
                </h3>

                <p className="mt-2 text-xs text-gray-300 leading-relaxed">
                  {chal.description}
                </p>

                {/* Objectives Preview */}
                <div className="mt-4 space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
                    Objectives ({chal.objectives.length})
                  </span>
                  <ul className="space-y-1">
                    {chal.objectives.slice(0, 2).map((obj, idx) => (
                      <li key={idx} className="text-[11px] text-gray-400 flex items-start gap-1.5 truncate">
                        <span className="text-cyan-400 font-bold">&bull;</span>
                        <span className="truncate">{obj}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Action Button */}
              <div className="mt-5 pt-3 border-t border-navy-800">
                <button
                  onClick={() => handleStartChallenge(chal)}
                  className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-navy-800 hover:bg-cyan-500 hover:text-navy-950 text-cyan-400 font-semibold py-2 text-xs uppercase tracking-wider transition-all border border-navy-700 hover:border-cyan-400 shadow-sm"
                >
                  <PlayIcon className="h-4 w-4" />
                  Launch Challenge Lab
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
