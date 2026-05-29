'use client';
import { useMemo } from 'react';
import Link from 'next/link';
import {
  Upload, FolderKanban, LayoutDashboard, Rocket, ArrowRight,
  Activity, Clock, CheckCircle2, Plus, Radio,
} from 'lucide-react';
import { useProject } from '@/lib/project-context';
import { useBuildStream } from '@/hooks/use-build-stream';
import { useServiceHealth } from '@/hooks/use-service-health';
import { StatusBadge } from '@/components/factory/StatusBadge';
import { ContextualHelp, TermLabel } from '@/components/factory/ContextualHelp';
import { resolveStep } from '@/lib/terminology';
import { buttons, typography } from '@/lib/design-tokens';
import { cn } from '@/lib/utils';

const HELP_SECTIONS = [
  { heading: 'Overview', body: 'This page gives you a single glance at everything: service health, your recent projects, and the latest builds. Use the quick actions to jump straight into common tasks.' },
  { heading: 'Live updates', body: 'The "Live" badge means the dashboard is receiving real-time updates. If it shows "Polling", it is refreshing every few seconds instead.' },
];

const QUICK_ACTIONS = [
  { href: '/spec-upload', label: 'Start a new build', desc: 'Upload a blueprint', icon: Upload },
  { href: '/projects', label: 'Manage projects', desc: 'Your apps', icon: FolderKanban },
  { href: '/dashboard', label: 'Build monitor', desc: 'Live progress', icon: LayoutDashboard },
  { href: '/deploy', label: 'Deploy', desc: 'Release & status', icon: Rocket },
];

export default function OverviewPage() {
  const { projects, activeProject } = useProject();
  const { builds, state } = useBuildStream(activeProject?.id);
  const health = useServiceHealth();

  const stats = useMemo(() => {
    const total = builds.length;
    const running = builds.filter((b) => ['running', 'pending', 'paused'].includes(b.status)).length;
    const passed = builds.filter((b) => ['converged', 'deployed'].includes(b.status)).length;
    return { total, running, passed };
  }, [builds]);

  const recentBuilds = builds.slice(0, 6);
  const recentProjects = projects.slice(0, 4);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className={typography.pageTitle}>Welcome to the Software Factory</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Turn a <TermLabel termKey="USS_SPEC" /> into working software — built, reviewed and deployed automatically.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs',
              state === 'live'
                ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-500'
                : 'border-amber-500/30 bg-amber-500/5 text-amber-500'
            )}
            title={state === 'live' ? 'Receiving real-time updates' : 'Refreshing periodically'}
          >
            <Radio className={cn('h-3.5 w-3.5', state === 'live' && 'pulse-glow')} />
            {state === 'live' ? 'Live' : state === 'polling' ? 'Polling' : 'Connecting…'}
          </span>
          <ContextualHelp title="Overview help" sections={HELP_SECTIONS} />
        </div>
      </div>

      {/* Quick actions */}
      <section aria-labelledby="quick-actions-heading">
        <h2 id="quick-actions-heading" className="sr-only">Quick actions</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {QUICK_ACTIONS.map((a) => {
            const Icon = a.icon;
            return (
              <Link
                key={a.href}
                href={a.href}
                className="group flex items-center gap-3 rounded-xl border border-border bg-card p-4 transition-all hover:border-primary/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="rounded-lg bg-primary/10 p-2">
                  <Icon className="h-5 w-5 text-primary" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{a.label}</p>
                  <p className="truncate text-[11px] text-muted-foreground">{a.desc}</p>
                </div>
                <ArrowRight className="ml-auto h-4 w-4 flex-shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </Link>
            );
          })}
        </div>
      </section>

      {/* Stats */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon={Activity} label="Total builds" value={stats.total} />
        <StatCard icon={Clock} label="In progress" value={stats.running} tone="progress" />
        <StatCard icon={CheckCircle2} label="Passed" value={stats.passed} tone="success" />
        <StatCard icon={FolderKanban} label="Projects" value={projects.length} />
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Recent builds */}
        <section className="rounded-xl border border-border bg-card p-5" style={{ boxShadow: 'var(--shadow-sm)' }}>
          <div className="mb-4 flex items-center justify-between">
            <h2 className={typography.sectionTitle}>Recent builds</h2>
            <Link href="/dashboard" className="text-xs text-primary hover:underline">View all</Link>
          </div>
          {recentBuilds.length === 0 ? (
            <EmptyState
              icon={Activity}
              title="No builds yet"
              desc="Start your first build from a blueprint."
              cta={{ href: '/spec-upload', label: 'New build' }}
            />
          ) : (
            <ol className="space-y-2">
              {recentBuilds.map((b) => {
                const step = resolveStep(b.currentStep, b.totalSteps ?? 18);
                const pct = Math.round((step / (b.totalSteps ?? 18)) * 100);
                return (
                  <li key={b.id}>
                    <Link
                      href="/dashboard"
                      className="flex items-center gap-3 rounded-lg border border-border/60 p-3 transition-colors hover:bg-muted/50"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate font-mono text-xs text-muted-foreground">{b.id.slice(0, 8)}</span>
                          <StatusBadge status={b.status} />
                        </div>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                      <span className="text-xs text-muted-foreground">{pct}%</span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        {/* Recent projects */}
        <section className="rounded-xl border border-border bg-card p-5" style={{ boxShadow: 'var(--shadow-sm)' }}>
          <div className="mb-4 flex items-center justify-between">
            <h2 className={typography.sectionTitle}>Your projects</h2>
            <Link href="/projects" className="text-xs text-primary hover:underline">View all</Link>
          </div>
          {recentProjects.length === 0 ? (
            <EmptyState
              icon={FolderKanban}
              title="No projects yet"
              desc="Create a project to organise your builds."
              cta={{ href: '/projects', label: 'New project' }}
            />
          ) : (
            <ul className="space-y-2">
              {recentProjects.map((p) => (
                <li key={p.id}>
                  <Link
                    href="/projects"
                    className="flex items-center gap-3 rounded-lg border border-border/60 p-3 transition-colors hover:bg-muted/50"
                  >
                    <div className="rounded-lg bg-primary/10 p-2">
                      <FolderKanban className="h-4 w-4 text-primary" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{p.name}</p>
                      <p className="truncate text-[11px] text-muted-foreground">{p.description ?? 'No description'}</p>
                    </div>
                    <span className="text-xs text-muted-foreground">{p._count?.builds ?? 0} builds</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  tone = 'default',
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: number;
  tone?: 'default' | 'progress' | 'success';
}) {
  const toneClass =
    tone === 'progress' ? 'text-indigo-500' : tone === 'success' ? 'text-emerald-500' : 'text-primary';
  return (
    <div className="rounded-xl border border-border bg-card p-4" style={{ boxShadow: 'var(--shadow-sm)' }}>
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Icon className={cn('h-3.5 w-3.5', toneClass)} />
        {label}
      </div>
      <p className="mt-2 text-2xl font-bold tracking-tight">{value}</p>
    </div>
  );
}

function EmptyState({
  icon: Icon,
  title,
  desc,
  cta,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  desc: string;
  cta: { href: string; label: string };
}) {
  return (
    <div className="flex flex-col items-center py-8 text-center">
      <Icon className="mb-3 h-10 w-10 text-muted-foreground" />
      <h3 className="text-sm font-medium">{title}</h3>
      <p className="mt-1 text-xs text-muted-foreground">{desc}</p>
      <Link href={cta.href} className={cn(buttons.primary, 'mt-4')}>
        <Plus className="h-4 w-4" />
        {cta.label}
      </Link>
    </div>
  );
}
