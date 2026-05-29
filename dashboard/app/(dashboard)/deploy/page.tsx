'use client';
import { useState, useEffect } from 'react';
import {
  Rocket, GitBranch, GitCommit, CheckCircle2, XCircle, Clock,
  RefreshCw, ExternalLink, Server, Container, RotateCcw, Activity,
  AlertTriangle, Terminal, Loader2,
} from 'lucide-react';
import { toast } from 'sonner';
import type { CommitRecord, DeploymentRecord } from '@/types/factory';
import { ServiceStatus } from '@/components/factory/StatusBadge';
import { ConfirmDialog } from '@/components/factory/ConfirmDialog';
import { ContextualHelp, HelpTip } from '@/components/factory/ContextualHelp';
import { useServiceHealth } from '@/hooks/use-service-health';

const deployStatusConfig: Record<string, { label: string; color: string; icon: any; bg: string }> = {
  pending: { label: 'Waiting', color: 'text-muted-foreground', icon: Clock, bg: 'bg-muted' },
  building: { label: 'Deploying', color: 'text-blue-400', icon: Loader2, bg: 'bg-blue-400/10' },
  deployed: { label: 'Live', color: 'text-emerald-400', icon: CheckCircle2, bg: 'bg-emerald-400/10' },
  failed: { label: 'Failed', color: 'text-red-400', icon: XCircle, bg: 'bg-red-400/10' },
};

const HELP_SECTIONS = [
  {
    heading: 'What is deployment?',
    body: 'Deployment publishes the built app so it runs at a live URL. The factory pushes code to GitHub, then Coolify builds and serves it.',
  },
  {
    heading: 'Service health',
    body: 'The three indicators show whether the supporting services are reachable: the FastAPI backend, the n8n orchestrator, and Coolify (the host). Deployment needs Coolify online.',
  },
  {
    heading: 'Rollback',
    body: 'Rollback returns the live app to its previous working version. You\u2019ll be asked to confirm because it affects what users see.',
  },
];

export default function DeployPage() {
  const [builds, setBuilds] = useState<any[]>([]);
  const [selectedBuildId, setSelectedBuildId] = useState('');
  const [buildDetail, setBuildDetail] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [deploying, setDeploying] = useState(false);
  const [confirmRollback, setConfirmRollback] = useState(false);
  const health = useServiceHealth(15000);

  useEffect(() => {
    const fetchBuilds = async () => {
      try {
        const res = await fetch('/api/builds');
        if (res.ok) {
          const data = await res.json();
          setBuilds(data ?? []);
          if ((data?.length ?? 0) > 0 && !selectedBuildId) setSelectedBuildId(data[0]?.id ?? '');
        }
      } catch { /* ignore */ }
      setLoading(false);
    };
    fetchBuilds();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!selectedBuildId) return;
    const fetchDetail = async () => {
      try {
        const res = await fetch(`/api/builds/${selectedBuildId}`);
        if (res.ok) setBuildDetail(await res.json());
      } catch { /* ignore */ }
    };
    fetchDetail();
  }, [selectedBuildId]);

  const triggerDeploy = async () => {
    if (!selectedBuildId) return;
    setDeploying(true);
    try {
      const res = await fetch('/api/factory/proxy?target=coolify&endpoint=/api/v1/applications/restart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ build_id: selectedBuildId }),
      });
      if (res.ok) toast.success('Deployment started');
      else toast.error('Could not start deployment');
    } catch {
      toast.error('Failed to connect to Coolify');
    } finally {
      setDeploying(false);
    }
  };

  const doRollback = async () => {
    setConfirmRollback(false);
    try {
      const res = await fetch('/api/factory/proxy?target=coolify&endpoint=/api/v1/applications/rollback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ build_id: selectedBuildId }),
      });
      if (res.ok) toast.success('Rollback started — restoring the previous version');
      else toast.error('Rollback failed — Coolify API may be unavailable');
    } catch {
      toast.error('Failed to connect to Coolify for rollback');
    }
  };

  const commits: CommitRecord[] = buildDetail?.commitRecords ?? [];
  const deployments: DeploymentRecord[] = buildDetail?.deployments ?? [];
  const latestDeploy = deployments?.[0];
  const coolifyOnline = health.coolify === 'online' || health.coolify === 'healthy';

  if (loading) {
    return <div className="flex items-center justify-center h-64"><RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" /></div>;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold tracking-tight flex items-center gap-2">
            Deploy
            <HelpTip content="Publish your built app to a live URL and check the health of the supporting services." />
          </h1>
          <p className="text-muted-foreground text-sm mt-1">Publish builds, check service health, and roll back if needed.</p>
        </div>
        <ContextualHelp title="Deploying your app" sections={HELP_SECTIONS} />
      </div>

      {/* Build selector */}
      {(builds?.length ?? 0) > 0 && (
        <div className="flex items-center gap-3">
          <label htmlFor="deploy-build" className="text-sm text-muted-foreground">Build:</label>
          <select
            id="deploy-build"
            value={selectedBuildId}
            onChange={(e) => setSelectedBuildId(e?.target?.value ?? '')}
            className="bg-muted border border-border rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ring"
          >
            {builds.map((b: any) => (
              <option key={b?.id} value={b?.id}>{b?.id?.slice?.(0, 12) ?? ''} — {b?.status ?? ''}</option>
            ))}
          </select>
        </div>
      )}

      {/* Service health (heuristic #1: visibility of system status) */}
      <div>
        <h3 className="text-sm font-medium mb-3 flex items-center gap-2">
          Service health
          <HelpTip content="Live status of the services that power builds and deployments. Deployment requires Coolify to be online." />
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <ServiceStatus name="FastAPI Backend" port=":5000" health={health.fastapi} icon={Server} />
          <ServiceStatus name="n8n Orchestrator" port=":5678" health={health.n8n} icon={Activity} />
          <ServiceStatus name="Coolify Host" port=":8000" health={health.coolify} icon={Container} />
        </div>
      </div>

      {/* GitHub repos */}
      <div className="bg-card rounded-xl p-5 border border-border" style={{ boxShadow: 'var(--shadow-sm)' }}>
        <h3 className="text-sm font-medium flex items-center gap-2 mb-4">
          <GitBranch className="w-4 h-4 text-primary" />
          GitHub repositories
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-3 bg-muted/30 rounded-lg">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium">mdl-autonomous-build</p>
              <button onClick={() => window.open('https://github.com/aslamlogic/mdl-autonomous-build', '_blank')} className="text-primary hover:underline" aria-label="Open factory repo">
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-xs text-muted-foreground mt-1">The factory itself</p>
          </div>
          <div className="p-3 bg-muted/30 rounded-lg">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium">document-versioning-app</p>
              <button onClick={() => window.open('https://github.com/aslamlogic/document-versioning-app', '_blank')} className="text-primary hover:underline" aria-label="Open product repo">
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-xs text-muted-foreground mt-1">The app being built</p>
          </div>
        </div>
      </div>

      {/* Latest deployment */}
      {latestDeploy && (
        <div className="bg-card rounded-xl p-5 border border-border" style={{ boxShadow: 'var(--shadow-sm)' }}>
          <h3 className="text-sm font-medium flex items-center gap-2 mb-4">
            <Rocket className="w-4 h-4 text-primary" />
            Latest deployment
          </h3>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Status</p>
              <div className="flex items-center gap-1.5 mt-1">
                {(() => {
                  const cfg = deployStatusConfig[latestDeploy?.status ?? 'pending'] ?? deployStatusConfig.pending;
                  const Icon = cfg?.icon ?? Clock;
                  return (<><Icon className={`w-4 h-4 ${cfg?.color ?? ''}`} /><span className={`text-sm font-medium ${cfg?.color ?? ''}`}>{cfg.label}</span></>);
                })()}
              </div>
            </div>
            <div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Environment</p>
              <p className="text-sm font-medium mt-1 capitalize">{latestDeploy?.environment ?? 'N/A'}</p>
            </div>
            <div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Live URL</p>
              {latestDeploy?.deployedUrl ? (
                <button onClick={() => window.open(latestDeploy?.deployedUrl ?? '', '_blank')} className="text-sm text-primary hover:underline mt-1 block truncate text-left">{latestDeploy.deployedUrl}</button>
              ) : (<p className="text-sm text-muted-foreground mt-1">Not deployed yet</p>)}
            </div>
            <div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Health check</p>
              <div className="flex items-center gap-1.5 mt-1">
                {latestDeploy?.probePass ? (
                  <><CheckCircle2 className="w-4 h-4 text-emerald-400" /><span className="text-sm text-emerald-400">Passed</span></>
                ) : latestDeploy?.probePass === false ? (
                  <><XCircle className="w-4 h-4 text-red-400" /><span className="text-sm text-red-400">Failed</span></>
                ) : (<span className="text-sm text-muted-foreground">Pending</span>)}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Commit history */}
      <div className="bg-card rounded-xl p-5 border border-border" style={{ boxShadow: 'var(--shadow-sm)' }}>
        <h3 className="text-sm font-medium flex items-center gap-2 mb-4">
          <GitCommit className="w-4 h-4 text-primary" />
          Commit history
        </h3>
        {(commits?.length ?? 0) === 0 ? (
          <p className="text-xs text-muted-foreground py-4 text-center">No commits recorded for this build yet.</p>
        ) : (
          <div className="space-y-2">
            {commits.map((commit: CommitRecord) => (
              <div key={commit?.id} className="flex items-center gap-3 p-3 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors">
                <div className="w-2 h-2 rounded-full bg-primary flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm truncate">{commit?.commitMessage ?? ''}</p>
                  <div className="flex items-center gap-3 mt-0.5 text-[10px] text-muted-foreground">
                    <span className="font-mono">{commit?.commitHash ?? ''}</span>
                    <span>{commit?.branch ?? 'main'}</span>
                    <span>{new Date(commit?.pushedAt ?? Date.now()).toLocaleString()}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Deploy actions */}
      <div className="bg-card rounded-xl p-5 border border-border" style={{ boxShadow: 'var(--shadow-sm)' }}>
        <h3 className="text-sm font-medium flex items-center gap-2 mb-4">
          <Terminal className="w-4 h-4 text-primary" />
          Deployment actions
        </h3>
        <div className="flex flex-wrap gap-3">
          <button
            onClick={triggerDeploy}
            disabled={deploying || !coolifyOnline}
            className="flex items-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground font-medium rounded-lg hover:opacity-90 transition-opacity disabled:opacity-40 disabled:cursor-not-allowed text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {deploying ? <Loader2 className="w-4 h-4 animate-spin" /> : <Rocket className="w-4 h-4" />}
            Deploy now
          </button>
          <button
            disabled={!coolifyOnline}
            className="flex items-center gap-2 px-4 py-2.5 bg-muted text-foreground font-medium rounded-lg hover:bg-accent transition-colors text-sm border border-border disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={() => setConfirmRollback(true)}
          >
            <RotateCcw className="w-4 h-4" />
            Roll back
          </button>
          <button
            className="flex items-center gap-2 px-4 py-2.5 bg-muted text-foreground font-medium rounded-lg hover:bg-accent transition-colors text-sm border border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={async () => {
              try {
                const res = await fetch('/api/factory/proxy?target=fastapi&endpoint=/health');
                const data = await res.json();
                toast.success(`Health check: ${JSON.stringify(data?.data ?? {}).slice(0, 100)}`);
              } catch {
                toast.error('Health check failed');
              }
            }}
          >
            <Activity className="w-4 h-4" />
            Run health check
          </button>
        </div>
        {!coolifyOnline && (
          <div className="flex items-center gap-2 mt-3 text-xs text-amber-400">
            <AlertTriangle className="w-3.5 h-3.5" />
            Coolify is offline — deployment and rollback need Coolify connected.
          </div>
        )}
      </div>

      {/* Rollback confirmation (heuristic #5: error prevention, #3: user control) */}
      <ConfirmDialog
        open={confirmRollback}
        onOpenChange={setConfirmRollback}
        title="Roll back to the previous version?"
        description="This restores the last working deployment and replaces what users currently see. You can deploy again afterwards."
        confirmLabel="Roll back now"
        cancelLabel="Keep current version"
        tone="destructive"
        onConfirm={doRollback}
      />
    </div>
  );
}
