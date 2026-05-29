'use client';

/**
 * ErrorRecovery
 * -------------
 * Human-friendly error panel that answers three questions:
 *   1. What happened?
 *   2. Why did this happen?
 *   3. What to do next?  (action buttons)
 *
 * Supports Nielsen #9 (Help users recognise, diagnose & recover from errors)
 * and #2 (plain language). Used on the Fault Inspection page and inline on
 * the Build Dashboard when a build fails.
 */

import * as React from 'react';
import {
  AlertOctagon,
  RotateCcw,
  ScrollText,
  LifeBuoy,
  ExternalLink,
  ChevronDown,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { buttons } from '@/lib/design-tokens';

export interface RecoveryAction {
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
  onClick?: () => void;
  href?: string;
  tone?: 'primary' | 'secondary';
}

interface ErrorRecoveryProps {
  /** Short, plain-language summary of what happened */
  what: string;
  /** Plain-language reason / likely cause */
  why?: string;
  /** Suggested next steps */
  actions?: RecoveryAction[];
  /** Optional raw technical detail (collapsed by default) */
  technicalDetail?: string;
  /** Link to relevant documentation */
  docsHref?: string;
  docsLabel?: string;
  className?: string;
}

export function ErrorRecovery({
  what,
  why,
  actions = [],
  technicalDetail,
  docsHref,
  docsLabel = 'Read the troubleshooting guide',
  className,
}: ErrorRecoveryProps) {
  const [showDetail, setShowDetail] = React.useState(false);

  return (
    <div
      className={cn(
        'rounded-xl border border-destructive/30 bg-destructive/5 p-5',
        className
      )}
      role="alert"
    >
      <div className="flex items-start gap-3">
        <div className="rounded-lg bg-destructive/10 p-2">
          <AlertOctagon className="h-5 w-5 text-destructive" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1 space-y-3">
          {/* What happened */}
          <div>
            <h3 className="text-sm font-semibold text-foreground">What happened</h3>
            <p className="mt-0.5 text-sm text-muted-foreground">{what}</p>
          </div>

          {/* Why */}
          {why && (
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Why did this happen?
              </h4>
              <p className="mt-0.5 text-sm text-muted-foreground">{why}</p>
            </div>
          )}

          {/* What to do next */}
          {(actions.length > 0 || docsHref) && (
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                What to do next
              </h4>
              <div className="mt-2 flex flex-wrap gap-2">
                {actions.map((a, i) => {
                  const Icon = a.icon ?? RotateCcw;
                  const cls = a.tone === 'secondary' ? buttons.secondary : buttons.primary;
                  if (a.href) {
                    return (
                      <a key={i} href={a.href} target="_blank" rel="noreferrer" className={cls}>
                        <Icon className="h-4 w-4" />
                        {a.label}
                      </a>
                    );
                  }
                  return (
                    <button key={i} onClick={a.onClick} className={cls}>
                      <Icon className="h-4 w-4" />
                      {a.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Docs link */}
          {docsHref && (
            <a
              href={docsHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              {docsLabel}
            </a>
          )}

          {/* Technical detail (progressive disclosure) */}
          {technicalDetail && (
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowDetail((v) => !v)}
                className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                aria-expanded={showDetail}
              >
                <ChevronDown
                  className={cn('h-3.5 w-3.5 transition-transform', showDetail && 'rotate-180')}
                />
                {showDetail ? 'Hide' : 'Show'} technical details
              </button>
              {showDetail && (
                <pre className="mt-2 max-h-48 overflow-auto rounded-lg bg-muted p-3 text-[11px] leading-relaxed">
                  <code className="font-mono text-muted-foreground">{technicalDetail}</code>
                </pre>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** Convenience: default action set (Retry / View Logs / Contact Support). */
export function defaultRecoveryActions(opts: {
  onRetry?: () => void;
  onViewLogs?: () => void;
  supportHref?: string;
}): RecoveryAction[] {
  const actions: RecoveryAction[] = [];
  if (opts.onRetry) actions.push({ label: 'Retry build', icon: RotateCcw, onClick: opts.onRetry });
  if (opts.onViewLogs)
    actions.push({ label: 'View logs', icon: ScrollText, onClick: opts.onViewLogs, tone: 'secondary' });
  actions.push({
    label: 'Contact support',
    icon: LifeBuoy,
    href: opts.supportHref ?? 'mailto:support@asf.dev',
    tone: 'secondary',
  });
  return actions;
}
