'use client';

/**
 * StatusBadge & ServiceStatus
 * ----------------------------
 * Consistent, accessible status indicators used across the whole app.
 * Supports Nielsen #1 (Visibility of system status), #4 (Consistency) and
 * #6 (Recognition over recall — same icon+colour everywhere).
 */

import { cn } from '@/lib/utils';
import {
  statusForBuild,
  statusForService,
  statusForSeverity,
  type StatusToken,
} from '@/lib/design-tokens';

type Variant = 'build' | 'service' | 'severity';

interface StatusBadgeProps {
  /** Raw status string (e.g. "running", "healthy", "CRITICAL") */
  status?: string | null;
  /** How to interpret the status string */
  variant?: Variant;
  /** Override the displayed label (defaults to the status text) */
  label?: string;
  /** Show the small pulsing dot */
  showDot?: boolean;
  /** Show the leading icon */
  showIcon?: boolean;
  /** Animate the icon (spin) — auto for progress */
  size?: 'sm' | 'md';
  className?: string;
}

function resolveToken(status: string | null | undefined, variant: Variant): StatusToken {
  if (variant === 'service') return statusForService(status);
  if (variant === 'severity') return statusForSeverity(status);
  return statusForBuild(status);
}

export function StatusBadge({
  status,
  variant = 'build',
  label,
  showDot = false,
  showIcon = true,
  size = 'sm',
  className,
}: StatusBadgeProps) {
  const token = resolveToken(status, variant);
  const Icon = token.icon;
  const isProgress = token.label === 'In Progress';
  const text = label ?? status ?? 'unknown';

  return (
    <span
      role="status"
      aria-label={`Status: ${text}`}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border font-medium capitalize',
        size === 'sm' ? 'px-2.5 py-0.5 text-xs' : 'px-3 py-1 text-sm',
        token.text,
        token.bg,
        token.border,
        className
      )}
    >
      {showDot && (
        <span
          className={cn('h-1.5 w-1.5 rounded-full', token.dot, isProgress && 'pulse-glow')}
          aria-hidden="true"
        />
      )}
      {showIcon && !showDot && (
        <Icon
          className={cn('h-3.5 w-3.5 flex-shrink-0', isProgress && 'animate-spin')}
          aria-hidden="true"
        />
      )}
      {text}
    </span>
  );
}

interface ServiceStatusProps {
  name: string;
  port?: string;
  health?: string | null; // healthy | degraded | offline | checking | online
  icon?: React.ComponentType<{ className?: string }>;
  className?: string;
}

/** Compact health indicator for a single service (FastAPI, n8n, Coolify...). */
export function ServiceStatus({ name, port, health, icon: Icon, className }: ServiceStatusProps) {
  const token = statusForService(health);
  const isChecking = health === 'checking';
  return (
    <div
      className={cn('flex items-center gap-3 rounded-lg border border-border bg-card p-3', className)}
    >
      {Icon && (
        <div className={cn('rounded-lg p-2', token.bg)}>
          <Icon className={cn('h-4 w-4', token.text)} />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{name}</p>
        {port && <p className="font-mono text-[10px] text-muted-foreground">{port}</p>}
      </div>
      <div className={cn('flex items-center gap-1.5 text-xs', token.text)}>
        <span
          className={cn('h-2 w-2 rounded-full', token.dot, (isChecking || token === undefined) && 'pulse-glow')}
          aria-hidden="true"
        />
        <span className="capitalize">{health ?? 'unknown'}</span>
      </div>
    </div>
  );
}
