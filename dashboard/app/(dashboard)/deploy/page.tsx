'use client';
import { useState, useEffect, useCallback } from 'react';
import {
  Rocket, GitBranch, GitCommit, Globe, CheckCircle2,
  XCircle, Clock, RefreshCw, ExternalLink, Server,
  Container, RotateCcw, Activity, AlertTriangle,
  Terminal, ArrowRight, Loader2
} from 'lucide-react';
import { toast } from 'sonner';
import type { CommitRecord, DeploymentRecord } from '@/types/factory';

const deployStatusConfig: Record<string, { color: string; icon: any; bg: string }> = {
  pending: { color: 'text-muted-foreground', icon: Clock, bg: 'bg-muted' },
  building: { color: 'text-blue-400', icon: Loader2, bg: 'bg-blue-400/10' },
  deployed: { color: 'text-green-400', icon: CheckCircle2, bg: 'bg-green-400/10' },
  failed: { color: 'text-red-400', icon: XCircle, bg: 'bg-red-400/10' },
};

export default function DeployPage() {
  const [builds, setBuilds] = useState<any[]>([]);
  const [selectedBuildId, setSelectedBuildId] = useState('');
  const [buildDetail, setBuildDetail] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [factoryStatus, setFactoryStatus] = useState<any>(null);
  const [deploying, setDeploying] = useState(false);
  const [coolifyStatus, setCoolifyStatus] = useState<'online' | 'offline' | 'checking'>('checking');
  const [n8nStatus, setN8nStatus] = useState<'online' | 'offline' | 'checking'>('checking');

  useEffect(() => {
    const fetchBuilds = async () => {
      try {
        const res = await fetch('/api/builds');
        if (res.ok) {
          const data = await res.json();
          setBuilds(data ?? []);
          if ((data?.length ?? 0) > 0 && !selectedBuildId) {
            setSelectedBuildId(data[0]?.id ?? '');
          }
        }
      } catch { /* ignore */ }
      setLoading(false);
    };
    fetchBuilds();
  }, []);

  useEffect(() => {
    if (!selectedBuildId) return;
    const fetchDetail = async () => {
      try {
        const res = await fetch(`/api/builds/${selectedBuildId}`);
        if (res.ok) {
          const data = await res.json();
          setBuildDetail(data);
        }
      } catch { /* ignore */ }
    };
    fetchDetail();
  }, [selectedBuildId]);

  useEffect(() => {
    const checkServices = async () => {
      // Check factory health
      try {
        const res = await fetch('/api/factory/health');
        if (res.ok) {
          const data = await res.json();
          setFactoryStatus(data);
        }
      } catch { /* ignore */ }

      // Check Coolify
      try {
        const res = await fetch('/api/factory/proxy?target=coolify&endpoint=/api/v1/version');
        setCoolifyStatus(res.ok ? 'online' : 'offline');
      } catch {
        setCoolifyStatus('offline');
      }

      // Check n8n
      try {
        const res = await fetch('/api/factory/proxy?target=n8n&endpoint=/healthz');
        setN8nStatus(res.ok ? 'online' : 'offline');
      } catch {
        setN8nStatus('offline');
      }
    };
    checkServices();
    const interval = setInterval(checkServices, 15000);
    return () => clearInterval(interval);
  }, []);

  const triggerDeploy = async () => {
    if (!selectedBuildId) return;
    setDeploying(true);
    try {
      const res = await fetch('/api/factory/proxy?target=coolify&endpoint=/api/v1/applications/restart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ build_id: selectedBuildId }),
      });
      if (res.ok) {
        toast.success('Deployment triggered successfully');
      } else {
        toast.error('Deployment trigger failed');
      }
    } catch {
      toast.error('Failed to connect to Coolify');
    } finally {
      setDeploying(false);
    }
  };

  const commits: CommitRecord[] = buildDetail?.commitRecords ?? [];
  const deployments: DeploymentRecord[] = buildDetail?.deployments ?? [];
  const latestDeploy = deployments?.[0];

  if (loading) {
    return <div className="flex items-center justify-center h-64"><RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" /></div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold tracking-tight">Deploy Panel</h1>
        <p className="text-muted-foreground text-sm mt-1">Repository status, Coolify deployment, and health probes</p>
      </div>

      {/* Build Selector */}
      {(builds?.length ?? 0) > 0 && (
        <div className="flex items-center gap-3">
          <label className="text-sm text-muted-foreground">Build:</label>
          <select
            value={selectedBuildId}
            onChange={(e) => setSelectedBuildId(e?.target?.value ?? '')}
            className="bg-muted border border-border rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ring"
          >
            {builds?.map?.((b: any) => (
              <option key={b?.id} value={b?.id}>
                {b?.id?.slice?.(0, 12) ?? ''} — {b?.status ?? ''}
              </option>
            )) ?? []}
          </select>
        </div>
      )}

      {/* Service Status Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* FastAPI */}
        <div className="bg-card rounded-xl p-4 border border-border" style={{ boxShadow: 'var(--shadow-sm)' }}>
          <div className="flex items-center gap-3 mb-3">
            <div className={`p-2 rounded-lg ${factoryStatus?.status === 'healthy' ? 'bg-green-400/10' : 'bg-red-400/10'}`}>
              <Server className={`w-5 h-5 ${factoryStatus?.status === 'healthy' ? 'text-green-400' : 'text-red-400'}`} />
            </div>
            <div>
              <p className="text-sm font-medium">FastAPI Backend</p>
              <p className="text-[10px] text-muted-foreground font-mono">:5000</p>
            </div>
          </div>
          <div className={`flex items-center gap-1.5 text-xs ${
            factoryStatus?.status === 'healthy' ? 'text-green-400' : 'text-red-400'
          }`}>
            <div className={`w-2 h-2 rounded-full ${
              factoryStatus?.status === 'healthy' ? 'bg-green-400' : 'bg-red-400'
            } pulse-glow`} />
            {factoryStatus?.status ?? 'checking...'}
          </div>
        </div>

        {/* n8n */}
        <div className="bg-card rounded-xl p-4 border border-border" style={{ boxShadow: 'var(--shadow-sm)' }}>
          <div className="flex items-center gap-3 mb-3">
            <div className={`p-2 rounded-lg ${n8nStatus === 'online' ? 'bg-green-400/10' : 'bg-red-400/10'}`}>
              <Activity className={`w-5 h-5 ${n8nStatus === 'online' ? 'text-green-400' : 'text-red-400'}`} />
            </div>
            <div>
              <p className="text-sm font-medium">n8n Orchestrator</p>
              <p className="text-[10px] text-muted-foreground font-mono">:5678</p>
            </div>
          </div>
          <div className={`flex items-center gap-1.5 text-xs ${n8nStatus === 'online' ? 'text-green-400' : n8nStatus === 'checking' ? 'text-muted-foreground' : 'text-red-400'}`}>
            <div className={`w-2 h-2 rounded-full ${n8nStatus === 'online' ? 'bg-green-400' : n8nStatus === 'checking' ? 'bg-muted-foreground' : 'bg-red-400'} pulse-glow`} />
            {n8nStatus ?? 'unknown'}
          </div>
        </div>

        {/* Coolify */}
        <div className="bg-card rounded-xl p-4 border border-border" style={{ boxShadow: 'var(--shadow-sm)' }}>
          <div className="flex items-center gap-3 mb-3">
            <div className={`p-2 rounded-lg ${coolifyStatus === 'online' ? 'bg-green-400/10' : 'bg-red-400/10'}`}>
              <Container className={`w-5 h-5 ${coolifyStatus === 'online' ? 'text-green-400' : 'text-red-400'}`} />
            </div>
            <div>
              <p className="text-sm font-medium">Coolify</p>
              <p className="text-[10px] text-muted-foreground font-mono">:8000</p>
            </div>
          </div>
          <div className={`flex items-center gap-1.5 text-xs ${coolifyStatus === 'online' ? 'text-green-400' : coolifyStatus === 'checking' ? 'text-muted-foreground' : 'text-red-400'}`}>
            <div className={`w-2 h-2 rounded-full ${coolifyStatus === 'online' ? 'bg-green-400' : coolifyStatus === 'checking' ? 'bg-muted-foreground' : 'bg-red-400'} pulse-glow`} />
            {coolifyStatus ?? 'unknown'}
          </div>
        </div>
      </div>

      {/* GitHub Repos */}
      <div className="bg-card rounded-xl p-5 border border-border" style={{ boxShadow: 'var(--shadow-sm)' }}>
        <h3 className="text-sm font-medium flex items-center gap-2 mb-4">
          <GitBranch className="w-4 h-4 text-primary" />
          GitHub Repositories
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-3 bg-muted/30 rounded-lg">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium">mdl-autonomous-build</p>
              <button onClick={() => window.open('https://github.com/aslamlogic/mdl-autonomous-build', '_blank')} className="text-primary hover:underline">
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-xs text-muted-foreground mt-1">Factory core — SST V2.3 pipeline</p>
          </div>
          <div className="p-3 bg-muted/30 rounded-lg">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium">document-versioning-app</p>
              <button onClick={() => window.open('https://github.com/aslamlogic/document-versioning-app', '_blank')} className="text-primary hover:underline">
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-xs text-muted-foreground mt-1">Test product — Build target</p>
          </div>
        </div>
      </div>

      {/* Deployment Status */}
      {latestDeploy && (
        <div className="bg-card rounded-xl p-5 border border-border" style={{ boxShadow: 'var(--shadow-sm)' }}>
          <h3 className="text-sm font-medium flex items-center gap-2 mb-4">
            <Rocket className="w-4 h-4 text-primary" />
            Latest Deployment
          </h3>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Status</p>
              <div className="flex items-center gap-1.5 mt-1">
                {(() => {
                  const cfg = deployStatusConfig[latestDeploy?.status ?? 'pending'] ?? deployStatusConfig.pending;
                  const Icon = cfg?.icon ?? Clock;
                  return (
                    <>
                      <Icon className={`w-4 h-4 ${cfg?.color ?? ''}`} />
                      <span className={`text-sm font-medium capitalize ${cfg?.color ?? ''}`}>{latestDeploy?.status ?? ''}</span>
                    </>
                  );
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
                <button onClick={() => window.open(latestDeploy?.deployedUrl ?? '', '_blank')} className="text-sm text-primary hover:underline mt-1 block truncate text-left">
                  {latestDeploy.deployedUrl}
                </button>
              ) : (
                <p className="text-sm text-muted-foreground mt-1">Not deployed</p>
              )}
            </div>
            <div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Health Probe</p>
              <div className="flex items-center gap-1.5 mt-1">
                {latestDeploy?.probePass ? (
                  <><CheckCircle2 className="w-4 h-4 text-green-400" /><span className="text-sm text-green-400">PASS ({latestDeploy?.probeStatusCode ?? 200})</span></>
                ) : latestDeploy?.probePass === false ? (
                  <><XCircle className="w-4 h-4 text-red-400" /><span className="text-sm text-red-400">FAIL ({latestDeploy?.probeStatusCode ?? 0})</span></>
                ) : (
                  <span className="text-sm text-muted-foreground">Pending</span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Commit History */}
      <div className="bg-card rounded-xl p-5 border border-border" style={{ boxShadow: 'var(--shadow-sm)' }}>
        <h3 className="text-sm font-medium flex items-center gap-2 mb-4">
          <GitCommit className="w-4 h-4 text-primary" />
          Commit History
        </h3>
        {(commits?.length ?? 0) === 0 ? (
          <p className="text-xs text-muted-foreground py-4 text-center">No commits recorded for this build</p>
        ) : (
          <div className="space-y-2">
            {commits?.map?.((commit: CommitRecord) => (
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
            )) ?? []}
          </div>
        )}
      </div>

      {/* Deploy Actions */}
      <div className="bg-card rounded-xl p-5 border border-border" style={{ boxShadow: 'var(--shadow-sm)' }}>
        <h3 className="text-sm font-medium flex items-center gap-2 mb-4">
          <Terminal className="w-4 h-4 text-primary" />
          Deployment Actions
        </h3>
        <div className="flex flex-wrap gap-3">
          <button
            onClick={triggerDeploy}
            disabled={deploying || coolifyStatus !== 'online'}
            className="flex items-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground font-medium rounded-lg hover:opacity-90 transition-opacity disabled:opacity-40 disabled:cursor-not-allowed text-sm"
          >
            {deploying ? <Loader2 className="w-4 h-4 animate-spin" /> : <Rocket className="w-4 h-4" />}
            Trigger Deployment
          </button>
          <button
            className="flex items-center gap-2 px-4 py-2.5 bg-muted text-foreground font-medium rounded-lg hover:bg-accent transition-colors text-sm border border-border"
            onClick={() => toast.info('Rollback requires Coolify API access')}
          >
            <RotateCcw className="w-4 h-4" />
            Rollback
          </button>
          <button
            className="flex items-center gap-2 px-4 py-2.5 bg-muted text-foreground font-medium rounded-lg hover:bg-accent transition-colors text-sm border border-border"
            onClick={async () => {
              try {
                const res = await fetch('/api/factory/proxy?target=fastapi&endpoint=/health');
                const data = await res.json();
                toast.success(`Health probe: ${JSON.stringify(data?.data ?? {}).slice(0, 100)}`);
              } catch {
                toast.error('Health probe failed');
              }
            }}
          >
            <Activity className="w-4 h-4" />
            Run Health Probe
          </button>
        </div>
        {coolifyStatus !== 'online' && (
          <div className="flex items-center gap-2 mt-3 text-xs text-amber-400">
            <AlertTriangle className="w-3.5 h-3.5" />
            Coolify is offline — deployment actions require Coolify connection
          </div>
        )}
      </div>
    </div>
  );
}
