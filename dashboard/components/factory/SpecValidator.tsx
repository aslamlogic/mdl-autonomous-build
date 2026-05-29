'use client';

/**
 * SpecValidator
 * -------------
 * Validates a Build Blueprint (USS JSON spec) and renders a clear, friendly
 * report plus an at-a-glance preview. Supports Nielsen #5 (Error prevention),
 * #1 (visibility) and #9 (clear, recoverable errors).
 *
 * Pure client-side validation that mirrors the server schema so users get
 * instant feedback *before* submitting.
 */

import * as React from 'react';
import { CheckCircle2, XCircle, AlertTriangle, Eye, FileJson } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface SpecIssue {
  level: 'error' | 'warning';
  field?: string;
  message: string;
}

export interface SpecValidationResult {
  status: 'idle' | 'valid' | 'invalid' | 'warnings';
  issues: SpecIssue[];
  parsed: any | null;
}

/** Validate raw spec text. Exported so pages can reuse the same logic. */
export function validateSpec(content: string): SpecValidationResult {
  if (!content || content.trim().length < 2) {
    return { status: 'idle', issues: [], parsed: null };
  }
  const issues: SpecIssue[] = [];
  let parsed: any = null;
  try {
    parsed = JSON.parse(content);
  } catch (e: any) {
    return {
      status: 'invalid',
      issues: [{ level: 'error', message: `This isn't valid JSON: ${e?.message ?? 'parse error'}` }],
      parsed: null,
    };
  }

  if (typeof parsed !== 'object' || Array.isArray(parsed)) {
    issues.push({ level: 'error', message: 'The blueprint must be a single JSON object, not a list or value.' });
    return { status: 'invalid', issues, parsed: null };
  }

  // Required: a name
  const name = parsed.project_name || parsed.app_name || parsed.name;
  if (!name) {
    issues.push({
      level: 'error',
      field: 'project_name',
      message: 'Give your app a name — add "project_name", "app_name" or "name".',
    });
  }

  // Recommended fields → warnings (don't block)
  if (!parsed.features || (Array.isArray(parsed.features) && parsed.features.length === 0)) {
    issues.push({
      level: 'warning',
      field: 'features',
      message: 'No features listed. Add a "features" array so the factory knows what to build.',
    });
  }
  if (!parsed.tech_stack) {
    issues.push({
      level: 'warning',
      field: 'tech_stack',
      message: 'No tech stack specified. Add "tech_stack" to control the frameworks used.',
    });
  }
  if (parsed.budget_limit !== undefined && typeof parsed.budget_limit !== 'number') {
    issues.push({ level: 'warning', field: 'budget_limit', message: '"budget_limit" should be a number (e.g. 1.0).' });
  }
  if (parsed.max_iterations !== undefined && typeof parsed.max_iterations !== 'number') {
    issues.push({ level: 'warning', field: 'max_iterations', message: '"max_iterations" should be a whole number (e.g. 5).' });
  }

  const hasError = issues.some((i) => i.level === 'error');
  const hasWarn = issues.some((i) => i.level === 'warning');
  return {
    status: hasError ? 'invalid' : hasWarn ? 'warnings' : 'valid',
    issues,
    parsed: hasError ? null : parsed,
  };
}

interface SpecValidatorProps {
  result: SpecValidationResult;
  className?: string;
}

export function SpecValidator({ result, className }: SpecValidatorProps) {
  if (result.status === 'idle') return null;

  const tone =
    result.status === 'valid'
      ? 'border-emerald-500/30 bg-emerald-500/5'
      : result.status === 'warnings'
        ? 'border-amber-500/30 bg-amber-500/5'
        : 'border-red-500/30 bg-red-500/5';

  return (
    <div className={cn('space-y-4', className)}>
      <div className={cn('rounded-lg border p-4', tone)}>
        <div className="flex items-center gap-2">
          {result.status === 'valid' && <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
          {result.status === 'warnings' && <AlertTriangle className="h-4 w-4 text-amber-500" />}
          {result.status === 'invalid' && <XCircle className="h-4 w-4 text-red-500" />}
          <span className="text-sm font-medium">
            {result.status === 'valid' && 'Blueprint looks good — ready to build'}
            {result.status === 'warnings' && 'Blueprint is usable, with suggestions'}
            {result.status === 'invalid' && 'Blueprint needs fixing before you can build'}
          </span>
        </div>

        {result.issues.length > 0 && (
          <ul className="mt-3 space-y-1.5">
            {result.issues.map((issue, i) => (
              <li key={i} className="flex items-start gap-2 text-xs">
                {issue.level === 'error' ? (
                  <XCircle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-red-500" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-amber-500" />
                )}
                <span className="text-muted-foreground">
                  {issue.field && (
                    <span className="font-mono font-medium text-foreground">{issue.field}: </span>
                  )}
                  {issue.message}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Preview of the parsed blueprint */}
      {result.parsed && <SpecPreview spec={result.parsed} />}
    </div>
  );
}

function SpecPreview({ spec }: { spec: any }) {
  const name = spec.project_name || spec.app_name || spec.name || 'Unnamed app';
  const features: string[] = Array.isArray(spec.features) ? spec.features : [];
  const stack = spec.tech_stack ?? {};
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="mb-3 flex items-center gap-2">
        <Eye className="h-4 w-4 text-primary" />
        <span className="text-sm font-medium">Blueprint preview</span>
      </div>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">App name</dt>
          <dd className="flex items-center gap-1.5 text-sm font-medium">
            <FileJson className="h-3.5 w-3.5 text-primary" />
            {name}
          </dd>
        </div>
        {spec.description && (
          <div>
            <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">Description</dt>
            <dd className="text-sm">{spec.description}</dd>
          </div>
        )}
        {(spec.budget_limit !== undefined || spec.max_iterations !== undefined) && (
          <div>
            <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">Limits</dt>
            <dd className="text-sm">
              {spec.budget_limit !== undefined && <>Budget ${spec.budget_limit} </>}
              {spec.max_iterations !== undefined && <>· {spec.max_iterations} fix rounds</>}
            </dd>
          </div>
        )}
        {Object.keys(stack).length > 0 && (
          <div>
            <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">Tech stack</dt>
            <dd className="flex flex-wrap gap-1.5">
              {Object.entries(stack).map(([k, v]) => (
                <span
                  key={k}
                  className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-foreground"
                >
                  {k}: {String(v)}
                </span>
              ))}
            </dd>
          </div>
        )}
      </dl>
      {features.length > 0 && (
        <div className="mt-3">
          <dt className="mb-1 text-[10px] uppercase tracking-wider text-muted-foreground">
            Features ({features.length})
          </dt>
          <ul className="flex flex-wrap gap-1.5">
            {features.map((f, i) => (
              <li
                key={i}
                className="rounded-full border border-primary/20 bg-primary/5 px-2 py-0.5 text-[11px] text-foreground"
              >
                {f}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
