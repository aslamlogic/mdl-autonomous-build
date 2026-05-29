'use client';
import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Activity, Cpu, DollarSign, Hash, Timer, Globe, Zap,
  RefreshCw, ArrowRight, Radio, ScrollText,
} from 'lucide-react';
import Link from 'next/link';
import { useBuildStream } from '@/hooks/use-build-stream';
import { useProject } from '@/lib/project-context';
import { PhasesStepper } from '@/components/factory/PhasesStepper';
import { BuildControls } from '@/components/factory/BuildControls';
import { StatusBadge } from '@/components/factory/StatusBadge';
import { ErrorRecovery, defaultRecoveryActions } from '@/components/factory/ErrorRecovery';
import { ContextualHelp, TermLabel, HelpTip } from '@/components/factory/ContextualHelp';
import { typography, buttons } from '@/lib/design-tokens';
import { friendly } from '@/lib/terminology';
import { cn } from '@/lib/utils';
import BuildCharts from './_components/build-charts';

const HELP_SECTIONS = [
  { heading: 'What am I looking at?', body: 'This is the live monitor for a build. The stepper shows which of the 18 steps the factory is on, grouped into 6 plain-language stages.' },
  { heading: 'The numbers', body: 'Fix Rounds = how many review-and-fix cycles have run. Spend = cost used against your limit. Elapsed = time since the build started.' },
  { heading: 'Staying in control', body: 'Use the Pause, Cancel, Retry and Rollback buttons at the top. Destructive actions ask for confirmation first.' },
  { heading: 'If a build fails', body: 'A recovery panel appears explaining what happened, why, and what to do next — usually Retry or View logs.' },
];

export default function BuildMonitorPage() {
  const { activeProject } = useProject();
  const { builds, state, lastUpdate } = useBuildStream(activeProject?.id);
  const [selectedId, setSelectedId] = useState<string>('');
  const [events, setEvents] = useState<any[]>([]);
  const [showAllEvents, setShowAllEvents] = useState(false);

  // Keep a valid selection as builds stream in
  useEffect(() => {
    if (builds.length === 0) {
      setSelectedId('');
      return;
    }
    if (!selectedId || !builds.find((b) => b.id === selectedId)) {
      setSelectedId(builds[0].id);
    }
  }, [builds, selectedId]);

  const b = useMemo(() => builds.find((x) => x.id === selectedId) ?? null, [builds, selectedId]);

  const fetchEvents = useCallback(async (buildId: string) => {
    if (!buildId) return;
    try {
      const res = await fetch(`/api/builds/${buildId}/events`);
      if (res.ok) setEvents((await res.json()) ?? []);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    if (selectedId) fetchEvents(selectedId);
  }, [selectedId, fetchEvents, lastUpdate]);

  const isActive = b ? ['running', 'pending', 'queued'].includes(b.status) : false;
  const isFailed = b?.status === 'failed';
  const progressPct = b ? Math.round(((b.currentStep ?? 0) / (b.totalSteps ?? 18)) * 100) : 0;
  const budgetPct = b ? Math.round(((b.budgetConsumed ?? 0) / (b.budgetLimit ?? 1)) * 100) : 0;
  const elapsed = b?.elapsedTimeMs ? (b.elapsedTimeMs / 1000).toFixed(0) : '0';
  const visibleEvents = showAllEvents ? events : events.slice(0, 25);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className={typography.pageTitle}>Build Monitor</h1>
          <p className="mt-1 text-sm text-muted-foreground">Watch your builds progress through the factory in real time.</p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs',
              state === 'live'
                ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-500'
                : 'border-amber-500/30 bg-amber-500/5 text-amber-500'
            )}
          >
            <Radio className={cn('h-3.5 w-3.5', state === 'live' && 'pulse-glow')} />
            {state === 'live' ? 'Live' : state === 'polling' ? 'Polling' : 'Connecting…'}
          </span>
          <ContextualHelp title="Build Monitor help" sections={HELP_SECTIONS} />
        </div>
      </div>

      {!b ? (
        <div className="rounded-xl border border-border bg-card py-16 text-center">
          <Activity className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
          <h3 className="text-lg font-medium">No builds yet</h3>
          <p className="mt-1 text-sm text-muted-foreground">Upload a blueprint to start your first build.</p>
          <Link href="/spec-upload" className={cn(buttons.primary, 'mt-4')}>
            Start a new build <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <>
          {/* Build selector */}
          {builds.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Select a build">
              {builds.map((build) => (
                <button
                  key={build.id}
                  role="tab"
                  aria-selected={build.id === b.id}
                  onClick={() => setSelectedId(build.id)}
                  className={cn(
                    'flex flex-shrink-0 items-center gap-2 rounded-lg border px-3 py-2 text-xs transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    build.id === b.id ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-card hover:bg-muted'
                  )}
                >
                  <span className="font-mono">{build.id.slice(0, 8)}</span>
                  <StatusBadge status={build.status} />
                </button>
              ))}
            </div>
          )}

          {/* Controls + status header */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4" style={{ boxShadow: 'var(--shadow-sm)' }}>
            <div className="flex items-center gap-3">
              <StatusBadge status={b.status} size="md" />
              <span className="font-mono text-xs text-muted-foreground">{b.id}</span>
            </div>
            <BuildControls buildId={b.id} status={b.status} onChanged={() => fetchEvents(b.id)} />
          </div>

          {/* Failure recovery (Nielsen #9) */}
          {isFailed && (
            <ErrorRecovery
              what={b.errorMessage || 'The build stopped before completing all checks.'}
              why="A step in the pipeline could not be completed — often a failed Code Review the Auto-Fix Engine could not resolve within the allowed fix rounds, or a service being unavailable."
              actions={defaultRecoveryActions({
                onViewLogs: () => {
                  setShowAllEvents(true);
                  document.getElementById('event-log')?.scrollIntoView({ behavior: 'smooth' });
                },
              })}
              technicalDetail={b.errorMessage ?? undefined}
              docsHref="/fault-inspection"
              docsLabel="Open Quality Results for a detailed breakdown"
            />
          )}

          {/* Stat cards */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard icon={Hash} label={<>Fix Rounds <HelpTip content={friendly('ITERATION') + ' — review-and-fix cycles run so far.'} /></>}>
              <span className="text-lg font-bold">{b.iterationCount ?? 0}</span>
              <span className="text-sm text-muted-foreground"> / {b.maxIterations ?? 5}</span>
            </StatCard>

            <StatCard icon={DollarSign} label="Spend">
              <span className="text-lg font-bold">${(b.budgetConsumed ?? 0).toFixed(2)}</span>
              <span className="text-sm text-muted-foreground"> / ${(b.budgetLimit ?? 1).toFixed(2)}</span>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                <div
                  className={cn('h-full rounded-full transition-all', budgetPct > 80 ? 'bg-red-500' : budgetPct > 50 ? 'bg-amber-500' : 'bg-emerald-500')}
                  style={{ width: `${Math.min(budgetPct, 100)}%` }}
                />
              </div>
            </StatCard>

            <StatCard icon={Timer} label="Elapsed">
              <span className="text-lg font-bold">{elapsed}s</span>
              <p className="mt-1 text-xs text-muted-foreground">{b.tokenCount ?? 0} tokens · {b.apiCalls ?? 0} API calls</p>
            </StatCard>

            <StatCard icon={Cpu} label={<><TermLabel termKey="PROVIDER" /></>}>
              <span className="truncate text-sm font-bold">
                {b.activeProvider ? b.activeProvider.split('/')[1] ?? b.activeProvider : '—'}
              </span>
              <p className="mt-1 text-xs text-muted-foreground">{progressPct}% complete</p>
            </StatCard>
          </div>

          {/* Pipeline stepper (Nielsen #1) */}
          <section className="rounded-xl border border-border bg-card p-5" style={{ boxShadow: 'var(--shadow-sm)' }}>
            <PhasesStepper
              currentStep={b.currentStep}
              totalSteps={b.totalSteps ?? 18}
              currentPhase={b.currentPhase}
              active={isActive}
              failed={isFailed}
            />
            {b.deploymentUrl && (
              <div className="mt-4 flex items-center gap-2 border-t border-border pt-4 text-sm">
                <Globe className="h-4 w-4 text-emerald-500" />
                <span className="text-muted-foreground">Live at</span>
                <a href={b.deploymentUrl} target="_blank" rel="noreferrer" className="text-primary hover:underline">
                  {b.deploymentUrl}
                </a>
              </div>
            )}
          </section>

          {/* Charts + iterations */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-border bg-card p-5" style={{ boxShadow: 'var(--shadow-sm)' }}>
              <h2 className="mb-4 flex items-center gap-2 text-sm font-medium">
                <Activity className="h-4 w-4 text-primary" /> Cost & quality per round
              </h2>
              <BuildCharts iterations={b.iterations ?? []} />
            </div>

            <div className="rounded-xl border border-border bg-card p-5" style={{ boxShadow: 'var(--shadow-sm)' }}>
              <h2 className="mb-4 flex items-center gap-2 text-sm font-medium">
                <Hash className="h-4 w-4 text-primary" /> Fix round history
                <HelpTip content="Each row is one review-and-fix cycle. Review = checks passed/failed; Fixes = problems auto-corrected." />
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground">
                      <th className="px-2 py-2 text-left">#</th>
                      <th className="px-2 py-2 text-left">Stage</th>
                      <th className="px-2 py-2 text-left">AI Model</th>
                      <th className="px-2 py-2 text-left">Review</th>
                      <th className="px-2 py-2 text-left">Fixes</th>
                      <th className="px-2 py-2 text-right">Cost</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(b.iterations ?? []).map((iter: any) => (
                      <tr key={iter.id} className="border-b border-border/50 hover:bg-muted/50">
                        <td className="px-2 py-2 font-mono">{iter.iterationNumber ?? 0}</td>
                        <td className="px-2 py-2">{iter.phase ?? ''}</td>
                        <td className="px-2 py-2 font-mono text-[10px]">{iter.provider?.split('/')?.[1] ?? iter.provider ?? ''}</td>
                        <td className="px-2 py-2">
                          <span className="text-emerald-500">{iter.p6PassCount ?? 0}</span>
                          <span className="text-muted-foreground">/</span>
                          <span className="text-red-500">{iter.p6FailCount ?? 0}</span>
                        </td>
                        <td className="px-2 py-2">{iter.p7Corrections ?? 0}</td>
                        <td className="px-2 py-2 text-right font-mono">${(iter.costUsd ?? 0).toFixed(3)}</td>
                      </tr>
                    ))}
                    {(b.iterations?.length ?? 0) === 0 && (
                      <tr><td colSpan={6} className="py-4 text-center text-muted-foreground">No fix rounds yet</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Event log */}
          <section id="event-log" className="rounded-xl border border-border bg-card p-5" style={{ boxShadow: 'var(--shadow-sm)' }}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-medium">
                <Zap className="h-4 w-4 text-primary" /> Activity log
              </h2>
              {events.length > 25 && (
                <button onClick={() => setShowAllEvents((v) => !v)} className="text-xs text-primary hover:underline">
                  {showAllEvents ? 'Show less' : `Show all (${events.length})`}
                </button>
              )}
            </div>
            <div className="max-h-72 space-y-1 overflow-y-auto">
              {visibleEvents.length === 0 && (
                <p className="py-4 text-center text-xs text-muted-foreground">No activity recorded yet</p>
              )}
              {visibleEvents.map((evt: any) => {
                const sev = evt.severity === 'warning' ? 'text-amber-500' : evt.severity === 'error' ? 'text-red-500' : 'text-muted-foreground';
                return (
                  <div key={evt.id} className="log-line flex items-start gap-2 rounded px-2 py-1.5 hover:bg-muted/50">
                    <span className={cn('flex-shrink-0 text-[10px]', sev)}>{new Date(evt.loggedAt ?? Date.now()).toLocaleTimeString()}</span>
                    <span className="min-w-[110px] flex-shrink-0 text-[10px] font-medium text-primary">{evt.eventType ?? ''}</span>
                    <span className="text-[10px] text-foreground">{evt.eventPayload ?? ''}</span>
                  </div>
                );
              })}
            </div>
            {events.length === 0 && (
              <div className="mt-2 flex items-center gap-1.5 text-[10px] text-muted-foreground">
                <ScrollText className="h-3 w-3" /> Logs appear here as the build runs.
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-4" style={{ boxShadow: 'var(--shadow-sm)' }}>
      <div className="mb-2 flex items-center gap-1.5 text-xs text-muted-foreground">
        <Icon className="h-3.5 w-3.5" />
        {label}
      </div>
      <div>{children}</div>
    </div>
  );
}
