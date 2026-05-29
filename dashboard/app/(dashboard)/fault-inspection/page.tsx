'use client';
import { useState, useEffect, useMemo } from 'react';
import {
  Shield, AlertTriangle, CheckCircle2, XCircle,
  ChevronDown, ChevronRight, Search, Filter, Layers,
  Wrench, RefreshCw, AlertOctagon, Info, ClipboardCheck,
} from 'lucide-react';
import type { ValidationFinding } from '@/types/factory';
import { P6_LAYERS } from '@/types/factory';
import { TermLabel, HelpTip, ContextualHelp } from '@/components/factory/ContextualHelp';
import { ErrorRecovery } from '@/components/factory/ErrorRecovery';

const severityConfig: Record<string, { label: string; color: string; icon: any; bg: string }> = {
  CRITICAL: { label: 'Must fix', color: 'text-red-400', icon: AlertOctagon, bg: 'bg-red-400/10' },
  WARNING: { label: 'Should fix', color: 'text-amber-400', icon: AlertTriangle, bg: 'bg-amber-400/10' },
  INFO: { label: 'For info', color: 'text-blue-400', icon: Info, bg: 'bg-blue-400/10' },
};

const HELP_SECTIONS = [
  {
    heading: 'What am I looking at?',
    body: 'Quality Results shows everything the factory checked while building your app: the Quality Gate decision, the Code Review findings across 10 checks, and any automatic fixes the Auto-Fix Engine applied.',
  },
  {
    heading: 'Severity levels',
    body: 'Must fix (critical) blocks a build from passing. Should fix (warning) is recommended. For info is informational only.',
  },
  {
    heading: 'Why these names?',
    body: 'We use plain-language names. Hover the small "tech" label next to each section to see the original engineering term (e.g. Quality Gate = P0 Arbitration).',
  },
];

export default function QualityResultsPage() {
  const [builds, setBuilds] = useState<any[]>([]);
  const [selectedBuildId, setSelectedBuildId] = useState<string>('');
  const [buildDetail, setBuildDetail] = useState<any>(null);
  const [findings, setFindings] = useState<ValidationFinding[]>([]);
  const [expandedId, setExpandedId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [severityFilter, setSeverityFilter] = useState<string>('all');
  const [layerFilter, setLayerFilter] = useState<number>(-1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchBuilds = async () => {
      try {
        const res = await fetch('/api/builds');
        if (res.ok) {
          const data = await res.json();
          setBuilds(data ?? []);
          if ((data?.length ?? 0) > 0) setSelectedBuildId(data[0]?.id ?? '');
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
          setFindings(data?.validationFindings ?? []);
        }
      } catch { /* ignore */ }
    };
    fetchDetail();
  }, [selectedBuildId]);

  const filteredFindings = useMemo(() => (findings ?? []).filter((f: ValidationFinding) => {
    if (severityFilter !== 'all' && f?.severity !== severityFilter) return false;
    if (layerFilter >= 0 && f?.layerIndex !== layerFilter) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return (
        f?.findingCode?.toLowerCase?.()?.includes?.(q) ||
        f?.description?.toLowerCase?.()?.includes?.(q) ||
        f?.layerName?.toLowerCase?.()?.includes?.(q)
      );
    }
    return true;
  }), [findings, severityFilter, layerFilter, searchQuery]);

  const layerSummary = (P6_LAYERS ?? []).map((layerName: string, idx: number) => {
    const layerFindings = (findings ?? []).filter((f: ValidationFinding) => f?.layerIndex === idx);
    const unresolvedCount = layerFindings.filter((f: ValidationFinding) => !f?.resolved).length;
    return { index: idx, name: layerName, total: layerFindings.length, unresolved: unresolvedCount, passed: unresolvedCount === 0 };
  });

  const p0Events = (buildDetail?.eventLogs ?? []).filter((e: any) => e?.eventType === 'P0_ARBITRATION');
  const p7Events = (buildDetail?.eventLogs ?? []).filter((e: any) => e?.eventType === 'P7_CORRECTION');

  const totals = useMemo(() => {
    const open = (findings ?? []).filter((f) => !f.resolved);
    return {
      critical: open.filter((f) => f.severity === 'CRITICAL').length,
      warning: open.filter((f) => f.severity === 'WARNING').length,
      resolved: (findings ?? []).filter((f) => f.resolved).length,
      total: (findings ?? []).length,
    };
  }, [findings]);

  if (loading) {
    return <div className="flex items-center justify-center h-64"><RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" /></div>;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold tracking-tight flex items-center gap-2">
            Quality Results
            <HelpTip content="A plain-language view of every quality check the factory ran on your build." />
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            See what passed, what needs fixing, and what was fixed automatically.
          </p>
        </div>
        <ContextualHelp title="Understanding Quality Results" sections={HELP_SECTIONS} />
      </div>

      {/* Build selector */}
      {(builds?.length ?? 0) > 0 && (
        <div className="flex items-center gap-3">
          <label htmlFor="build-select" className="text-sm text-muted-foreground">Build:</label>
          <select
            id="build-select"
            value={selectedBuildId}
            onChange={(e) => setSelectedBuildId(e?.target?.value ?? '')}
            className="bg-muted border border-border rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ring"
          >
            {builds.map((b: any) => (
              <option key={b?.id} value={b?.id}>
                {b?.id?.slice?.(0, 12) ?? ''} — {b?.status ?? ''} ({b?.iterationCount ?? 0} fix rounds)
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Must-fix issues', value: totals.critical, tone: totals.critical > 0 ? 'text-red-400' : 'text-emerald-400', icon: AlertOctagon },
          { label: 'Should-fix issues', value: totals.warning, tone: totals.warning > 0 ? 'text-amber-400' : 'text-emerald-400', icon: AlertTriangle },
          { label: 'Resolved', value: totals.resolved, tone: 'text-emerald-400', icon: CheckCircle2 },
          { label: 'Total checks logged', value: totals.total, tone: 'text-foreground', icon: ClipboardCheck },
        ].map((c) => (
          <div key={c.label} className="bg-card rounded-xl p-4 border border-border" style={{ boxShadow: 'var(--shadow-sm)' }}>
            <div className="flex items-center gap-2 text-muted-foreground text-xs">
              <c.icon className="w-3.5 h-3.5" /> {c.label}
            </div>
            <p className={`text-2xl font-bold mt-1 ${c.tone}`}>{c.value}</p>
          </div>
        ))}
      </div>

      {/* Quality Gate (P0) */}
      <div className="bg-card rounded-xl p-5 border border-border" style={{ boxShadow: 'var(--shadow-sm)' }}>
        <h3 className="text-sm font-medium flex items-center gap-2 mb-4">
          <Shield className="w-4 h-4 text-primary" />
          <TermLabel termKey="P0_ARBITRATION" showTechnical />
        </h3>
        {(p0Events?.length ?? 0) > 0 ? (
          <div className="space-y-2">
            {p0Events.map((evt: any) => (
              <div key={evt?.id} className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                <div>
                  <p className="text-sm">{evt?.eventPayload ?? 'No details'}</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">{new Date(evt?.loggedAt ?? Date.now()).toLocaleString()}</p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-6">
            <Shield className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
            <p className="text-xs text-muted-foreground">No Quality Gate decisions recorded for this build yet.</p>
          </div>
        )}
        <div className="grid grid-cols-2 gap-4 mt-4">
          <div className="p-3 bg-muted/30 rounded-lg">
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider"><TermLabel termKey="BB_ADJUDICATION" showTechnical /></p>
            <p className="text-sm font-medium mt-1">Does the app give the right output for a given input?</p>
          </div>
          <div className="p-3 bg-muted/30 rounded-lg">
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider"><TermLabel termKey="WB_ADJUDICATION" showTechnical /></p>
            <p className="text-sm font-medium mt-1">Is the internal logic and flow correct?</p>
          </div>
        </div>
      </div>

      {/* Code Review (P6) 10-layer */}
      <div className="bg-card rounded-xl p-5 border border-border" style={{ boxShadow: 'var(--shadow-sm)' }}>
        <h3 className="text-sm font-medium flex items-center gap-2 mb-1">
          <Layers className="w-4 h-4 text-primary" />
          <TermLabel termKey="P6_VALIDATION" showTechnical />
        </h3>
        <p className="text-xs text-muted-foreground mb-4">10 automated checks. Click a check to filter the findings below.</p>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-2">
          {layerSummary.map((layer) => (
            <button
              key={layer.index}
              onClick={() => setLayerFilter(layerFilter === layer.index ? -1 : layer.index)}
              aria-pressed={layerFilter === layer.index}
              className={`p-3 rounded-lg border transition-all text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                layerFilter === layer.index ? 'border-primary bg-primary/10' : 'border-border hover:border-primary/30'
              }`}
            >
              <div className="flex items-center gap-1.5 mb-1">
                {layer.passed ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : <XCircle className="w-3.5 h-3.5 text-red-400" />}
                <span className="text-[10px] font-mono text-muted-foreground">Check {layer.index + 1}</span>
              </div>
              <p className="text-xs font-medium truncate">{layer.name ?? ''}</p>
              <p className="text-[10px] text-muted-foreground">
                {layer.passed ? 'Passed' : `${layer.unresolved} open`}
              </p>
            </button>
          ))}
        </div>
      </div>

      {/* Auto-Fix Engine (P7) */}
      {(p7Events?.length ?? 0) > 0 && (
        <div className="bg-card rounded-xl p-5 border border-border" style={{ boxShadow: 'var(--shadow-sm)' }}>
          <h3 className="text-sm font-medium flex items-center gap-2 mb-4">
            <Wrench className="w-4 h-4 text-amber-400" />
            <TermLabel termKey="P7_CORRECTION" showTechnical />
          </h3>
          <div className="space-y-2">
            {p7Events.map((evt: any) => (
              <div key={evt?.id} className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
                <Wrench className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm">{evt?.eventPayload ?? ''}</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">{new Date(evt?.loggedAt ?? Date.now()).toLocaleString()}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Findings filter & search */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search findings…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e?.target?.value ?? '')}
            className="w-full bg-muted border border-border rounded-lg pl-10 pr-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            aria-label="Search findings"
          />
        </div>
        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e?.target?.value ?? 'all')}
          className="bg-muted border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          aria-label="Filter by severity"
        >
          <option value="all">All severities</option>
          <option value="CRITICAL">Must fix</option>
          <option value="WARNING">Should fix</option>
          <option value="INFO">For info</option>
        </select>
        {layerFilter >= 0 && (
          <button
            onClick={() => setLayerFilter(-1)}
            className="flex items-center gap-1.5 px-3 py-2 text-xs bg-primary/10 text-primary rounded-lg border border-primary/20"
          >
            <Filter className="w-3.5 h-3.5" />
            Check {layerFilter + 1}: {P6_LAYERS?.[layerFilter] ?? ''}
            <XCircle className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Findings list */}
      <div className="space-y-2">
        {(filteredFindings?.length ?? 0) === 0 ? (
          <div className="text-center py-12 bg-card rounded-xl border border-border">
            <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto mb-3" />
            <h3 className="text-sm font-medium">{(findings?.length ?? 0) === 0 ? 'No issues found' : 'Nothing matches your filters'}</h3>
            <p className="text-xs text-muted-foreground mt-1">
              {(findings?.length ?? 0) === 0 ? 'This build passed all logged checks.' : 'Try clearing the search or filters.'}
            </p>
          </div>
        ) : (
          filteredFindings.map((finding: ValidationFinding) => {
            const config = severityConfig[finding?.severity ?? 'INFO'] ?? severityConfig.INFO;
            const SeverityIcon = config?.icon ?? Info;
            const isExpanded = expandedId === finding?.id;
            return (
              <div
                key={finding?.id}
                className={`bg-card rounded-xl border border-border overflow-hidden transition-all ${isExpanded ? 'ring-1 ring-primary/30' : ''}`}
                style={{ boxShadow: 'var(--shadow-sm)' }}
              >
                <button
                  onClick={() => setExpandedId(isExpanded ? '' : (finding?.id ?? ''))}
                  className="w-full flex items-center gap-3 p-4 text-left hover:bg-muted/30 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-expanded={isExpanded}
                >
                  <div className={`p-1.5 rounded-md ${config?.bg ?? ''}`}>
                    <SeverityIcon className={`w-4 h-4 ${config?.color ?? ''}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-sm font-medium">{finding?.findingCode ?? ''}</span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded ${config?.bg ?? ''} ${config?.color ?? ''}`}>{config.label}</span>
                      {finding?.resolved && <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-400/10 text-emerald-400">Resolved</span>}
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5 truncate">{finding?.description ?? ''}</p>
                  </div>
                  <div className="text-xs text-muted-foreground text-right flex-shrink-0">
                    <p>Check {(finding?.layerIndex ?? 0) + 1}</p>
                    <p>Fix round {finding?.iterationNum ?? 0}</p>
                  </div>
                  {isExpanded ? <ChevronDown className="w-4 h-4 flex-shrink-0" /> : <ChevronRight className="w-4 h-4 flex-shrink-0" />}
                </button>
                {isExpanded && (
                  <div className="border-t border-border p-4 space-y-4 bg-muted/20">
                    {!finding?.resolved && (
                      <ErrorRecovery
                        what={finding?.description ?? 'This check found an issue that needs attention.'}
                        why={finding?.className ? `Category: ${finding.className}` : undefined}
                        technicalDetail={finding?.constraintText ?? undefined}
                      />
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">Expected</p>
                        <div className="bg-muted rounded-lg p-3"><code className="text-xs text-emerald-400 font-mono break-all">{finding?.expectedValue ?? 'N/A'}</code></div>
                      </div>
                      <div>
                        <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">Actual</p>
                        <div className="bg-muted rounded-lg p-3"><code className="text-xs text-red-400 font-mono break-all">{finding?.actualValue ?? 'N/A'}</code></div>
                      </div>
                    </div>
                    {finding?.constraintText && (
                      <div>
                        <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">How it should be fixed</p>
                        <div className="bg-muted rounded-lg p-3"><code className="text-xs text-amber-400 font-mono">{finding.constraintText}</code></div>
                      </div>
                    )}
                    {finding?.stackTrace && (
                      <div>
                        <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">Technical details</p>
                        <pre className="bg-muted rounded-lg p-3 overflow-x-auto"><code className="text-[10px] text-muted-foreground font-mono whitespace-pre">{finding.stackTrace}</code></pre>
                      </div>
                    )}
                    <div className="flex items-center gap-4 text-[10px] text-muted-foreground pt-2 border-t border-border">
                      <span><TermLabel termKey="SMR" showTechnical /></span>
                      <span><TermLabel termKey="KUP" showTechnical /></span>
                      <span>{new Date(finding?.createdAt ?? Date.now()).toLocaleString()}</span>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
