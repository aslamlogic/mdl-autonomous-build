'use client';
import { useState, useEffect } from 'react';
import {
  Bug, Shield, AlertTriangle, CheckCircle2, XCircle,
  ChevronDown, ChevronRight, Search, Filter, Layers,
  Code, FileWarning, Wrench, Eye, RefreshCw,
  AlertOctagon, Info
} from 'lucide-react';
import type { ValidationFinding } from '@/types/factory';
import { P6_LAYERS } from '@/types/factory';

const severityConfig: Record<string, { color: string; icon: any; bg: string }> = {
  CRITICAL: { color: 'text-red-400', icon: AlertOctagon, bg: 'bg-red-400/10' },
  WARNING: { color: 'text-amber-400', icon: AlertTriangle, bg: 'bg-amber-400/10' },
  INFO: { color: 'text-blue-400', icon: Info, bg: 'bg-blue-400/10' },
};

export default function FaultInspectionPage() {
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
          if ((data?.length ?? 0) > 0) {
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
          setFindings(data?.validationFindings ?? []);
        }
      } catch { /* ignore */ }
    };
    fetchDetail();
  }, [selectedBuildId]);

  const filteredFindings = (findings ?? [])?.filter?.((f: ValidationFinding) => {
    if (severityFilter !== 'all' && f?.severity !== severityFilter) return false;
    if (layerFilter >= 0 && f?.layerIndex !== layerFilter) return false;
    if (searchQuery) {
      const q = searchQuery?.toLowerCase?.() ?? '';
      return (
        f?.findingCode?.toLowerCase?.()?.includes?.(q) ||
        f?.description?.toLowerCase?.()?.includes?.(q) ||
        f?.layerName?.toLowerCase?.()?.includes?.(q)
      );
    }
    return true;
  }) ?? [];

  // P6 layer pass/fail summary
  const layerSummary = P6_LAYERS?.map?.((layerName: string, idx: number) => {
    const layerFindings = (findings ?? [])?.filter?.((f: ValidationFinding) => f?.layerIndex === idx) ?? [];
    const unresolvedCount = layerFindings?.filter?.((f: ValidationFinding) => !f?.resolved)?.length ?? 0;
    return {
      index: idx,
      name: layerName,
      total: layerFindings?.length ?? 0,
      unresolved: unresolvedCount,
      passed: unresolvedCount === 0,
    };
  }) ?? [];

  // P0 Arbitration info from events
  const p0Events = (buildDetail?.eventLogs ?? [])?.filter?.((e: any) => e?.eventType === 'P0_ARBITRATION') ?? [];
  const p7Events = (buildDetail?.eventLogs ?? [])?.filter?.((e: any) => e?.eventType === 'P7_CORRECTION') ?? [];

  if (loading) {
    return <div className="flex items-center justify-center h-64"><RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" /></div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold tracking-tight">Fault Inspection</h1>
        <p className="text-muted-foreground text-sm mt-1">Forensic analysis of P0 arbitration, P6 validation failures, and P7 corrections</p>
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
                {b?.id?.slice?.(0, 12) ?? ''} — {b?.status ?? ''} ({b?.iterationCount ?? 0} iter)
              </option>
            )) ?? []}
          </select>
        </div>
      )}

      {/* P0 Arbitration Section */}
      <div className="bg-card rounded-xl p-5 border border-border" style={{ boxShadow: 'var(--shadow-sm)' }}>
        <h3 className="text-sm font-medium flex items-center gap-2 mb-4">
          <Shield className="w-4 h-4 text-primary" />
          P0 Arbitration Layer (BB/WB Adjudication)
        </h3>
        {(p0Events?.length ?? 0) > 0 ? (
          <div className="space-y-2">
            {p0Events?.map?.((evt: any) => (
              <div key={evt?.id} className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                <CheckCircle2 className="w-4 h-4 text-green-400 flex-shrink-0" />
                <div>
                  <p className="text-sm">{evt?.eventPayload ?? 'No details'}</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">
                    {new Date(evt?.loggedAt ?? Date.now()).toLocaleString()}
                  </p>
                </div>
              </div>
            )) ?? []}
          </div>
        ) : (
          <div className="text-center py-6">
            <Shield className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
            <p className="text-xs text-muted-foreground">No P0 arbitration data for this build</p>
          </div>
        )}
        <div className="grid grid-cols-2 gap-4 mt-4">
          <div className="p-3 bg-muted/30 rounded-lg">
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Black-Box (BB)</p>
            <p className="text-sm font-medium mt-1">Input validation → Expected output assertion</p>
          </div>
          <div className="p-3 bg-muted/30 rounded-lg">
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider">White-Box (WB)</p>
            <p className="text-sm font-medium mt-1">State transition → Path controller verification</p>
          </div>
        </div>
      </div>

      {/* P6 10-Layer Breakdown */}
      <div className="bg-card rounded-xl p-5 border border-border" style={{ boxShadow: 'var(--shadow-sm)' }}>
        <h3 className="text-sm font-medium flex items-center gap-2 mb-4">
          <Layers className="w-4 h-4 text-primary" />
          P6 10-Layer Validation Kernel
        </h3>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-2">
          {layerSummary?.map?.((layer: any) => (
            <button
              key={layer?.index}
              onClick={() => setLayerFilter(layerFilter === layer?.index ? -1 : layer?.index)}
              className={`p-3 rounded-lg border transition-all text-left ${
                layerFilter === layer?.index
                  ? 'border-primary bg-primary/10'
                  : 'border-border hover:border-primary/30'
              }`}
            >
              <div className="flex items-center gap-1.5 mb-1">
                {layer?.passed ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-green-400" />
                ) : (
                  <XCircle className="w-3.5 h-3.5 text-red-400" />
                )}
                <span className="text-[10px] font-mono text-muted-foreground">L{layer?.index}</span>
              </div>
              <p className="text-xs font-medium truncate">{layer?.name ?? ''}</p>
              <p className="text-[10px] text-muted-foreground">
                {layer?.total ?? 0} finding{(layer?.total ?? 0) !== 1 ? 's' : ''}
                {(layer?.unresolved ?? 0) > 0 && <span className="text-red-400"> ({layer.unresolved} open)</span>}
              </p>
            </button>
          )) ?? []}
        </div>
      </div>

      {/* P7 Correction Engine */}
      {(p7Events?.length ?? 0) > 0 && (
        <div className="bg-card rounded-xl p-5 border border-border" style={{ boxShadow: 'var(--shadow-sm)' }}>
          <h3 className="text-sm font-medium flex items-center gap-2 mb-4">
            <Wrench className="w-4 h-4 text-amber-400" />
            P7 Correction Engine Activity
          </h3>
          <div className="space-y-2">
            {p7Events?.map?.((evt: any) => (
              <div key={evt?.id} className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
                <Wrench className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm">{evt?.eventPayload ?? ''}</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">
                    {new Date(evt?.loggedAt ?? Date.now()).toLocaleString()}
                  </p>
                </div>
              </div>
            )) ?? []}
          </div>
        </div>
      )}

      {/* Findings Filter & Search */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search findings by code, description, layer..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e?.target?.value ?? '')}
            className="w-full bg-muted border border-border rounded-lg pl-10 pr-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e?.target?.value ?? 'all')}
          className="bg-muted border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <option value="all">All Severities</option>
          <option value="CRITICAL">Critical</option>
          <option value="WARNING">Warning</option>
          <option value="INFO">Info</option>
        </select>
        {layerFilter >= 0 && (
          <button
            onClick={() => setLayerFilter(-1)}
            className="flex items-center gap-1.5 px-3 py-2 text-xs bg-primary/10 text-primary rounded-lg border border-primary/20"
          >
            <Filter className="w-3.5 h-3.5" />
            Layer {layerFilter}: {P6_LAYERS?.[layerFilter] ?? ''}
            <XCircle className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Findings List */}
      <div className="space-y-2">
        {(filteredFindings?.length ?? 0) === 0 ? (
          <div className="text-center py-12 bg-card rounded-xl border border-border">
            <CheckCircle2 className="w-10 h-10 text-green-400 mx-auto mb-3" />
            <h3 className="text-sm font-medium">No findings match the criteria</h3>
            <p className="text-xs text-muted-foreground mt-1">
              {(findings?.length ?? 0) === 0 ? 'No validation findings for this build' : 'Try adjusting your filters'}
            </p>
          </div>
        ) : (
          filteredFindings?.map?.((finding: ValidationFinding) => {
            const config = severityConfig[finding?.severity ?? 'INFO'] ?? severityConfig.INFO;
            const SeverityIcon = config?.icon ?? Info;
            const isExpanded = expandedId === finding?.id;
            return (
              <div
                key={finding?.id}
                className={`bg-card rounded-xl border border-border overflow-hidden transition-all ${
                  isExpanded ? 'ring-1 ring-primary/30' : ''
                }`}
                style={{ boxShadow: 'var(--shadow-sm)' }}
              >
                <button
                  onClick={() => setExpandedId(isExpanded ? '' : (finding?.id ?? ''))}
                  className="w-full flex items-center gap-3 p-4 text-left hover:bg-muted/30 transition-colors"
                >
                  <div className={`p-1.5 rounded-md ${config?.bg ?? ''}`}>
                    <SeverityIcon className={`w-4 h-4 ${config?.color ?? ''}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-medium">{finding?.findingCode ?? ''}</span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded ${config?.bg ?? ''} ${config?.color ?? ''}`}>
                        {finding?.severity ?? ''}
                      </span>
                      {finding?.resolved && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-green-400/10 text-green-400">Resolved</span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5 truncate">{finding?.description ?? ''}</p>
                  </div>
                  <div className="text-xs text-muted-foreground text-right flex-shrink-0">
                    <p>L{finding?.layerIndex ?? 0}: {finding?.layerName ?? ''}</p>
                    <p>Iter {finding?.iterationNum ?? 0}</p>
                  </div>
                  {isExpanded ? <ChevronDown className="w-4 h-4 flex-shrink-0" /> : <ChevronRight className="w-4 h-4 flex-shrink-0" />}
                </button>
                {isExpanded && (
                  <div className="border-t border-border p-4 space-y-3 bg-muted/20">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">Expected Value</p>
                        <div className="bg-muted rounded-lg p-3">
                          <code className="text-xs text-green-400 font-mono break-all">{finding?.expectedValue ?? 'N/A'}</code>
                        </div>
                      </div>
                      <div>
                        <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">Actual Value</p>
                        <div className="bg-muted rounded-lg p-3">
                          <code className="text-xs text-red-400 font-mono break-all">{finding?.actualValue ?? 'N/A'}</code>
                        </div>
                      </div>
                    </div>
                    {finding?.classCode && (
                      <div>
                        <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">Failure Taxonomy</p>
                        <p className="text-xs"><span className="font-mono text-primary">{finding.classCode}</span> — {finding?.className ?? ''}</p>
                      </div>
                    )}
                    {finding?.constraintText && (
                      <div>
                        <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">Correction Constraint</p>
                        <div className="bg-muted rounded-lg p-3">
                          <code className="text-xs text-amber-400 font-mono">{finding.constraintText}</code>
                        </div>
                      </div>
                    )}
                    {finding?.stackTrace && (
                      <div>
                        <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">Stack Trace</p>
                        <pre className="bg-muted rounded-lg p-3 overflow-x-auto">
                          <code className="text-[10px] text-muted-foreground font-mono whitespace-pre">{finding.stackTrace}</code>
                        </pre>
                      </div>
                    )}
                    <div className="flex items-center gap-4 text-[10px] text-muted-foreground pt-2 border-t border-border">
                      <span>SMR v5.6 Compliant</span>
                      <span>KUP v1.5 Audit Trail</span>
                      <span>{new Date(finding?.createdAt ?? Date.now()).toLocaleString()}</span>
                    </div>
                  </div>
                )}
              </div>
            );
          }) ?? []
        )}
      </div>
    </div>
  );
}
