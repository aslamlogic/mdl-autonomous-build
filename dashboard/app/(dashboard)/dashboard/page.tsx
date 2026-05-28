'use client';
import { useState, useEffect, useCallback } from 'react';
import {
  Activity, Clock, Cpu, DollarSign, Layers, Play, Pause,
  CheckCircle2, XCircle, AlertTriangle, RefreshCw, Zap,
  Hash, Timer, Globe, BarChart3, TrendingUp, ArrowRight
} from 'lucide-react';
import type { BuildRun, Iteration } from '@/types/factory';
import Link from 'next/link';
import BuildCharts from './_components/build-charts';

const PHASES = ['GOVERNANCE', 'INGEST', 'GENERATION', 'VERIFICATION', 'AUDIT', 'DEPLOYED'];

const statusColors: Record<string, string> = {
  pending: 'text-muted-foreground bg-muted',
  running: 'text-blue-400 bg-blue-400/10',
  paused: 'text-amber-400 bg-amber-400/10',
  failed: 'text-red-400 bg-red-400/10',
  converged: 'text-green-400 bg-green-400/10',
  deployed: 'text-emerald-400 bg-emerald-400/10',
};

const statusIcons: Record<string, any> = {
  pending: Clock,
  running: Play,
  paused: Pause,
  failed: XCircle,
  converged: CheckCircle2,
  deployed: Globe,
};

export default function DashboardPage() {
  const [builds, setBuilds] = useState<any[]>([]);
  const [selectedBuild, setSelectedBuild] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [events, setEvents] = useState<any[]>([]);

  const fetchBuilds = useCallback(async () => {
    try {
      const res = await fetch('/api/builds');
      if (res.ok) {
        const data = await res.json();
        setBuilds(data ?? []);
        if (!selectedBuild && (data?.length ?? 0) > 0) {
          setSelectedBuild(data[0]);
          fetchEvents(data[0]?.id);
        }
      }
    } catch (err: any) {
      console.error('Failed to fetch builds:', err);
    } finally {
      setLoading(false);
    }
  }, [selectedBuild]);

  const fetchEvents = async (buildId: string) => {
    if (!buildId) return;
    try {
      const res = await fetch(`/api/builds/${buildId}/events`);
      if (res.ok) {
        const data = await res.json();
        setEvents(data ?? []);
      }
    } catch { /* ignore */ }
  };

  useEffect(() => {
    fetchBuilds();
    const interval = setInterval(fetchBuilds, 5000);
    return () => clearInterval(interval);
  }, []);

  const b = selectedBuild;
  const StatusIcon = statusIcons[b?.status ?? 'pending'] ?? Clock;
  const phaseIndex = PHASES.indexOf(b?.currentPhase ?? 'GOVERNANCE');
  const progressPct = b ? Math.round(((b?.currentStep ?? 0) / (b?.totalSteps ?? 18)) * 100) : 0;
  const budgetPct = b ? Math.round(((b?.budgetConsumed ?? 0) / (b?.budgetLimit ?? 1)) * 100) : 0;
  const elapsed = b?.elapsedTimeMs ? (b.elapsedTimeMs / 1000).toFixed(0) : '0';

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-bold tracking-tight">Build Dashboard</h1>
          <p className="text-muted-foreground text-sm mt-1">Real-time telemetry and build monitoring</p>
        </div>
        <button
          onClick={() => { setLoading(true); fetchBuilds(); }}
          className="flex items-center gap-2 px-3 py-2 text-sm bg-muted rounded-lg hover:bg-accent transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      {!b ? (
        <div className="text-center py-16">
          <Activity className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-medium">No builds yet</h3>
          <p className="text-sm text-muted-foreground mt-1">Upload a USS spec to start your first build</p>
          <Link href="/spec-upload" className="inline-flex items-center gap-2 mt-4 px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm">
            Go to Spec Upload <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <>
          {/* Build Selector */}
          {(builds?.length ?? 0) > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-2">
              {builds?.map?.((build: any) => (
                <button
                  key={build?.id}
                  onClick={() => { setSelectedBuild(build); fetchEvents(build?.id); }}
                  className={`flex-shrink-0 px-3 py-2 rounded-lg text-xs border transition-all ${
                    build?.id === b?.id
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-border bg-card hover:bg-muted'
                  }`}
                >
                  <span className="font-mono">{build?.id?.slice?.(0, 8) ?? ''}</span>
                  <span className={`ml-2 ${statusColors[build?.status ?? 'pending']?.split?.(' ')?.[0] ?? ''}`}>
                    {build?.status ?? 'unknown'}
                  </span>
                </button>
              )) ?? []}
            </div>
          )}

          {/* Status Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Status */}
            <div className="bg-card rounded-xl p-4 border border-border" style={{ boxShadow: 'var(--shadow-sm)' }}>
              <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
                <Activity className="w-3.5 h-3.5" />
                Status
              </div>
              <div className="flex items-center gap-2">
                <StatusIcon className={`w-5 h-5 ${statusColors[b?.status ?? 'pending']?.split?.(' ')?.[0] ?? ''}`} />
                <span className="text-lg font-bold capitalize">{b?.status ?? 'unknown'}</span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">Phase: {b?.currentPhase ?? 'N/A'}</p>
            </div>

            {/* Iterations */}
            <div className="bg-card rounded-xl p-4 border border-border" style={{ boxShadow: 'var(--shadow-sm)' }}>
              <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
                <Hash className="w-3.5 h-3.5" />
                Iterations
              </div>
              <div className="text-lg font-bold">
                {b?.iterationCount ?? 0} <span className="text-sm font-normal text-muted-foreground">/ {b?.maxIterations ?? 5}</span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">P7 correction loops</p>
            </div>

            {/* Budget */}
            <div className="bg-card rounded-xl p-4 border border-border" style={{ boxShadow: 'var(--shadow-sm)' }}>
              <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
                <DollarSign className="w-3.5 h-3.5" />
                Budget
              </div>
              <div className="text-lg font-bold">
                ${(b?.budgetConsumed ?? 0)?.toFixed?.(2) ?? '0.00'}
                <span className="text-sm font-normal text-muted-foreground"> / ${(b?.budgetLimit ?? 1)?.toFixed?.(2) ?? '1.00'}</span>
              </div>
              <div className="mt-2 h-1.5 bg-muted rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${budgetPct > 80 ? 'bg-red-400' : budgetPct > 50 ? 'bg-amber-400' : 'bg-green-400'}`}
                  style={{ width: `${Math.min(budgetPct, 100)}%` }}
                />
              </div>
            </div>

            {/* Elapsed */}
            <div className="bg-card rounded-xl p-4 border border-border" style={{ boxShadow: 'var(--shadow-sm)' }}>
              <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
                <Timer className="w-3.5 h-3.5" />
                Elapsed
              </div>
              <div className="text-lg font-bold">{elapsed}s</div>
              <p className="text-xs text-muted-foreground mt-1">{b?.tokenCount ?? 0} tokens · {b?.apiCalls ?? 0} API calls</p>
            </div>
          </div>

          {/* Pipeline Progress */}
          <div className="bg-card rounded-xl p-5 border border-border" style={{ boxShadow: 'var(--shadow-sm)' }}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-medium flex items-center gap-2">
                <Layers className="w-4 h-4 text-primary" />
                Pipeline Progress
              </h3>
              <span className="text-xs text-muted-foreground">Step {b?.currentStep ?? 0}/{b?.totalSteps ?? 18}</span>
            </div>
            {/* Phase indicators */}
            <div className="flex gap-1 mb-3">
              {PHASES?.map?.((phase: string, i: number) => (
                <div
                  key={phase}
                  className={`flex-1 h-2 rounded-full transition-all ${
                    i < phaseIndex ? 'bg-green-400' : i === phaseIndex ? 'bg-primary pulse-glow' : 'bg-muted'
                  }`}
                />
              )) ?? []}
            </div>
            <div className="flex justify-between text-[10px] text-muted-foreground">
              {PHASES?.map?.((phase: string, i: number) => (
                <span key={phase} className={i <= phaseIndex ? 'text-foreground' : ''}>
                  {phase?.slice?.(0, 4) ?? ''}
                </span>
              )) ?? []}
            </div>
            {/* Progress bar */}
            <div className="mt-4 h-2 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-primary rounded-full transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            {b?.activeProvider && (
              <div className="flex items-center gap-2 mt-3 text-xs text-muted-foreground">
                <Cpu className="w-3.5 h-3.5" />
                Active Provider: <span className="text-foreground font-mono">{b.activeProvider}</span>
              </div>
            )}
            {b?.deploymentUrl && (
              <div className="flex items-center gap-2 mt-2 text-xs">
                <Globe className="w-3.5 h-3.5 text-green-400" />
                <button onClick={() => window.open(b?.deploymentUrl ?? '', '_blank')} className="text-primary hover:underline">
                  {b.deploymentUrl}
                </button>
              </div>
            )}
          </div>

          {/* Charts & Iterations */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <BuildCharts iterations={b?.iterations ?? []} />

            {/* Iteration Table */}
            <div className="bg-card rounded-xl p-5 border border-border" style={{ boxShadow: 'var(--shadow-sm)' }}>
              <h3 className="text-sm font-medium flex items-center gap-2 mb-4">
                <TrendingUp className="w-4 h-4 text-primary" />
                Iteration History
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-muted-foreground border-b border-border">
                      <th className="text-left py-2 px-2">#</th>
                      <th className="text-left py-2 px-2">Phase</th>
                      <th className="text-left py-2 px-2">Provider</th>
                      <th className="text-left py-2 px-2">P6</th>
                      <th className="text-left py-2 px-2">P7</th>
                      <th className="text-right py-2 px-2">Cost</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(b?.iterations ?? [])?.map?.((iter: any) => (
                      <tr key={iter?.id} className="border-b border-border/50 hover:bg-muted/50">
                        <td className="py-2 px-2 font-mono">{iter?.iterationNumber ?? 0}</td>
                        <td className="py-2 px-2">{iter?.phase ?? ''}</td>
                        <td className="py-2 px-2 font-mono text-[10px]">{iter?.provider?.split?.('/')?.[1] ?? iter?.provider ?? ''}</td>
                        <td className="py-2 px-2">
                          <span className="text-green-400">{iter?.p6PassCount ?? 0}</span>
                          <span className="text-muted-foreground">/</span>
                          <span className="text-red-400">{iter?.p6FailCount ?? 0}</span>
                        </td>
                        <td className="py-2 px-2">{iter?.p7Corrections ?? 0}</td>
                        <td className="py-2 px-2 text-right font-mono">${(iter?.costUsd ?? 0)?.toFixed?.(3) ?? '0.000'}</td>
                      </tr>
                    )) ?? []}
                    {(b?.iterations?.length ?? 0) === 0 && (
                      <tr><td colSpan={6} className="py-4 text-center text-muted-foreground">No iterations yet</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Event Log */}
          <div className="bg-card rounded-xl p-5 border border-border" style={{ boxShadow: 'var(--shadow-sm)' }}>
            <h3 className="text-sm font-medium flex items-center gap-2 mb-4">
              <Zap className="w-4 h-4 text-primary" />
              Live Event Log
            </h3>
            <div className="max-h-64 overflow-y-auto space-y-1">
              {(events?.length ?? 0) === 0 && (
                <p className="text-xs text-muted-foreground py-4 text-center">No events recorded</p>
              )}
              {events?.map?.((evt: any) => {
                const sevColor = evt?.severity === 'warning' ? 'text-amber-400' : evt?.severity === 'error' ? 'text-red-400' : 'text-muted-foreground';
                return (
                  <div key={evt?.id} className="flex items-start gap-2 py-1.5 px-2 rounded hover:bg-muted/50 log-line">
                    <span className={`text-[10px] flex-shrink-0 ${sevColor}`}>
                      {new Date(evt?.loggedAt ?? Date.now()).toLocaleTimeString()}
                    </span>
                    <span className="text-[10px] text-primary font-medium flex-shrink-0 min-w-[100px]">{evt?.eventType ?? ''}</span>
                    <span className="text-[10px] text-foreground">{evt?.eventPayload ?? ''}</span>
                  </div>
                );
              }) ?? []}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
