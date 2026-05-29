'use client';

/**
 * BuildControls
 * -------------
 * Action toolbar giving users explicit control over a build: Pause, Resume,
 * Cancel, Retry and Rollback. Supports Nielsen #3 (User control & freedom) and
 * #5 (Error prevention via confirmation dialogs for destructive actions).
 *
 * Talks to /api/builds/[id]/control which updates the DB and (best-effort)
 * notifies the FastAPI backend.
 */

import * as React from 'react';
import { Pause, Play, Square, RotateCcw, Undo2, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from './ConfirmDialog';
import { HelpTip } from './ContextualHelp';
import { buttons } from '@/lib/design-tokens';
import { cn } from '@/lib/utils';

type Action = 'pause' | 'resume' | 'cancel' | 'retry' | 'rollback';

interface BuildControlsProps {
  buildId: string;
  status?: string | null;
  onChanged?: () => void;
  className?: string;
}

const RUNNING = ['running', 'pending', 'queued'];
const STOPPED = ['failed', 'cancelled', 'converged', 'deployed'];

export function BuildControls({ buildId, status, onChanged, className }: BuildControlsProps) {
  const [busy, setBusy] = React.useState<Action | null>(null);
  const [confirm, setConfirm] = React.useState<{
    action: Action;
    title: string;
    description: React.ReactNode;
    confirmLabel: string;
    tone: 'destructive' | 'primary';
  } | null>(null);

  const s = (status ?? '').toLowerCase();
  const isRunning = RUNNING.includes(s);
  const isPaused = s === 'paused';
  const isStopped = STOPPED.includes(s);
  const canRollback = s === 'deployed';

  const run = React.useCallback(
    async (action: Action) => {
      setBusy(action);
      try {
        const res = await fetch(`/api/builds/${buildId}/control`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          toast.success(data?.message ?? `Build ${action} requested`);
          onChanged?.();
        } else {
          toast.error(data?.error ?? `Failed to ${action} build`);
        }
      } catch {
        toast.error('Network error — please try again');
      } finally {
        setBusy(null);
        setConfirm(null);
      }
    },
    [buildId, onChanged]
  );

  const askConfirm = (action: Action) => {
    const map: Record<Action, Omit<NonNullable<typeof confirm>, 'action'>> = {
      cancel: {
        title: 'Cancel this build?',
        description:
          'The build will stop immediately. Any in-progress work will be discarded. This cannot be undone, but you can start a new build afterwards.',
        confirmLabel: 'Cancel build',
        tone: 'destructive',
      },
      rollback: {
        title: 'Roll back this deployment?',
        description:
          'The live application will be reverted to the previous successful deployment. Users may see a brief interruption.',
        confirmLabel: 'Roll back',
        tone: 'destructive',
      },
      retry: {
        title: 'Retry this build?',
        description:
          'A new build will start from the same blueprint. The existing build record is kept for reference.',
        confirmLabel: 'Retry build',
        tone: 'primary',
      },
      pause: { title: '', description: '', confirmLabel: '', tone: 'primary' },
      resume: { title: '', description: '', confirmLabel: '', tone: 'primary' },
    };
    setConfirm({ action, ...map[action] });
  };

  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)} role="group" aria-label="Build controls">
      {/* Pause — no confirm (non-destructive, reversible) */}
      {isRunning && (
        <button
          className={buttons.secondary}
          disabled={busy !== null}
          onClick={() => run('pause')}
          aria-label="Pause build"
        >
          {busy === 'pause' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Pause className="h-4 w-4" />}
          Pause
        </button>
      )}

      {/* Resume */}
      {isPaused && (
        <button
          className={buttons.primary}
          disabled={busy !== null}
          onClick={() => run('resume')}
          aria-label="Resume build"
        >
          {busy === 'resume' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
          Resume
        </button>
      )}

      {/* Cancel — destructive, confirm */}
      {(isRunning || isPaused) && (
        <button
          className={buttons.destructive}
          disabled={busy !== null}
          onClick={() => askConfirm('cancel')}
          aria-label="Cancel build"
        >
          <Square className="h-4 w-4" />
          Cancel
        </button>
      )}

      {/* Retry — for stopped/failed builds */}
      {isStopped && (
        <button
          className={buttons.primary}
          disabled={busy !== null}
          onClick={() => askConfirm('retry')}
          aria-label="Retry build"
        >
          {busy === 'retry' ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
          Retry
        </button>
      )}

      {/* Rollback — only when deployed */}
      {canRollback && (
        <button
          className={buttons.secondary}
          disabled={busy !== null}
          onClick={() => askConfirm('rollback')}
          aria-label="Roll back deployment"
        >
          <Undo2 className="h-4 w-4" />
          Rollback
        </button>
      )}

      <HelpTip
        className="ml-1"
        content="Pause temporarily halts the build (resume any time). Cancel stops it for good. Retry starts a fresh build from the same blueprint. Rollback reverts a live deployment to the previous version."
      />

      {confirm && (
        <ConfirmDialog
          open={!!confirm}
          onOpenChange={(o) => !o && setConfirm(null)}
          title={confirm.title}
          description={confirm.description}
          confirmLabel={confirm.confirmLabel}
          tone={confirm.tone}
          loading={busy === confirm.action}
          onConfirm={() => run(confirm.action)}
        />
      )}
    </div>
  );
}
