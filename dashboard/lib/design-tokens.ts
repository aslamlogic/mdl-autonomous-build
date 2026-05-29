/**
 * ASF Dashboard — Unified Design System (Design Tokens)
 * ------------------------------------------------------
 * Single source of truth for colors, spacing, typography and motion.
 * Supports Nielsen Heuristic #4 (Consistency & Standards) and #8
 * (Aesthetic & Minimalist Design).
 *
 * Colors map to the semantic CSS variables defined in globals.css so the
 * system stays theme-aware (light/dark). Use the `statusToken` helpers for
 * anything tied to build/service state so the whole app speaks one language.
 */

import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Info,
  Loader2,
  Clock,
  Pause,
  Play,
  Rocket,
  type LucideIcon,
} from 'lucide-react';

/* ------------------------------------------------------------------ */
/* Spacing scale (px) — 4 / 8 / 12 / 16 / 24 / 32                      */
/* ------------------------------------------------------------------ */
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  '2xl': 32,
} as const;

/* Tailwind gap/padding class helpers keyed to the scale above */
export const spacingClass = {
  xs: 'gap-1', // 4px
  sm: 'gap-2', // 8px
  md: 'gap-3', // 12px
  lg: 'gap-4', // 16px
  xl: 'gap-6', // 24px
  '2xl': 'gap-8', // 32px
} as const;

/* ------------------------------------------------------------------ */
/* Typography hierarchy                                                */
/* ------------------------------------------------------------------ */
export const typography = {
  pageTitle: 'text-2xl font-display font-bold tracking-tight',
  sectionTitle: 'text-lg font-display font-semibold tracking-tight',
  cardTitle: 'text-sm font-medium',
  body: 'text-sm',
  caption: 'text-xs text-muted-foreground',
  mono: 'font-mono text-xs',
} as const;

/* ------------------------------------------------------------------ */
/* Semantic status palette — max 3 accent colors per screen.          */
/* Each token bundles text, background, border, dot and an icon so     */
/* every status renders identically everywhere.                        */
/* ------------------------------------------------------------------ */
export type StatusKind =
  | 'success'
  | 'error'
  | 'warning'
  | 'info'
  | 'progress'
  | 'idle';

export interface StatusToken {
  label: string;
  text: string;
  bg: string;
  border: string;
  dot: string;
  icon: LucideIcon;
}

export const statusTokens: Record<StatusKind, StatusToken> = {
  success: {
    label: 'Success',
    text: 'text-emerald-500 dark:text-emerald-400',
    bg: 'bg-emerald-500/10',
    border: 'border-emerald-500/30',
    dot: 'bg-emerald-500',
    icon: CheckCircle2,
  },
  error: {
    label: 'Error',
    text: 'text-red-500 dark:text-red-400',
    bg: 'bg-red-500/10',
    border: 'border-red-500/30',
    dot: 'bg-red-500',
    icon: XCircle,
  },
  warning: {
    label: 'Warning',
    text: 'text-amber-500 dark:text-amber-400',
    bg: 'bg-amber-500/10',
    border: 'border-amber-500/30',
    dot: 'bg-amber-500',
    icon: AlertTriangle,
  },
  info: {
    label: 'Info',
    text: 'text-sky-500 dark:text-sky-400',
    bg: 'bg-sky-500/10',
    border: 'border-sky-500/30',
    dot: 'bg-sky-500',
    icon: Info,
  },
  progress: {
    label: 'In Progress',
    text: 'text-indigo-500 dark:text-indigo-400',
    bg: 'bg-indigo-500/10',
    border: 'border-indigo-500/30',
    dot: 'bg-indigo-500',
    icon: Loader2,
  },
  idle: {
    label: 'Idle',
    text: 'text-muted-foreground',
    bg: 'bg-muted',
    border: 'border-border',
    dot: 'bg-muted-foreground',
    icon: Clock,
  },
};

/* ------------------------------------------------------------------ */
/* Build status → status kind + icon mapping                          */
/* ------------------------------------------------------------------ */
export const buildStatusMap: Record<
  string,
  { kind: StatusKind; icon: LucideIcon }
> = {
  pending: { kind: 'idle', icon: Clock },
  queued: { kind: 'idle', icon: Clock },
  running: { kind: 'progress', icon: Play },
  paused: { kind: 'warning', icon: Pause },
  failed: { kind: 'error', icon: XCircle },
  cancelled: { kind: 'idle', icon: XCircle },
  converged: { kind: 'success', icon: CheckCircle2 },
  deployed: { kind: 'success', icon: Rocket },
};

export function statusForBuild(status?: string | null): StatusToken {
  const entry = buildStatusMap[status ?? 'pending'] ?? buildStatusMap.pending;
  return { ...statusTokens[entry.kind], icon: entry.icon };
}

/* ------------------------------------------------------------------ */
/* Service health → status kind mapping                               */
/* ------------------------------------------------------------------ */
export function statusForService(
  health?: string | null
): StatusToken {
  switch (health) {
    case 'healthy':
    case 'online':
      return statusTokens.success;
    case 'degraded':
      return statusTokens.warning;
    case 'checking':
      return statusTokens.progress;
    default:
      return statusTokens.error;
  }
}

/* ------------------------------------------------------------------ */
/* Severity → status kind (for findings / errors)                     */
/* ------------------------------------------------------------------ */
export function statusForSeverity(severity?: string | null): StatusToken {
  switch ((severity ?? '').toUpperCase()) {
    case 'CRITICAL':
    case 'ERROR':
      return statusTokens.error;
    case 'WARNING':
    case 'WARN':
      return statusTokens.warning;
    case 'INFO':
      return statusTokens.info;
    default:
      return statusTokens.idle;
  }
}

/* ------------------------------------------------------------------ */
/* Reusable surface / button class presets                            */
/* ------------------------------------------------------------------ */
export const surfaces = {
  card: 'bg-card rounded-xl border border-border',
  cardPad: 'bg-card rounded-xl border border-border p-5',
  cardShadow: { boxShadow: 'var(--shadow-sm)' } as React.CSSProperties,
} as const;

export const buttons = {
  primary:
    'inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground font-medium rounded-lg hover:opacity-90 transition-opacity text-sm disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
  secondary:
    'inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-muted text-foreground font-medium rounded-lg hover:bg-accent transition-colors text-sm border border-border disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
  destructive:
    'inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-destructive text-destructive-foreground font-medium rounded-lg hover:opacity-90 transition-opacity text-sm disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
  ghost:
    'inline-flex items-center justify-center gap-2 px-3 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
} as const;

export const motion = {
  fast: 'duration-150',
  normal: 'duration-250',
  slow: 'duration-350',
} as const;
