'use client';

/**
 * ConfirmDialog
 * -------------
 * Reusable confirmation dialog for destructive / irreversible actions.
 * Supports Nielsen #3 (User control & freedom), #5 (Error prevention) and
 * #9 (helps users recognise consequences before acting).
 *
 * Built on the existing shadcn AlertDialog primitive.
 */

import * as React from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { cn } from '@/lib/utils';

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: React.ReactNode;
  /** Text typed-confirmation requirement (e.g. project name) for high-risk ops */
  confirmPhrase?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Visual tone of the confirm button */
  tone?: 'destructive' | 'primary';
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmPhrase,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'destructive',
  loading = false,
  onConfirm,
}: ConfirmDialogProps) {
  const [typed, setTyped] = React.useState('');
  const phraseOk = !confirmPhrase || typed.trim() === confirmPhrase.trim();

  React.useEffect(() => {
    if (!open) setTyped('');
  }, [open]);

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <AlertTriangle
              className={cn(
                'h-5 w-5',
                tone === 'destructive' ? 'text-destructive' : 'text-amber-500'
              )}
              aria-hidden="true"
            />
            {title}
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="text-sm text-muted-foreground">{description}</div>
          </AlertDialogDescription>
        </AlertDialogHeader>

        {confirmPhrase && (
          <div className="space-y-1.5">
            <label htmlFor="confirm-phrase" className="text-xs text-muted-foreground">
              Type <span className="font-mono font-semibold text-foreground">{confirmPhrase}</span> to
              confirm
            </label>
            <input
              id="confirm-phrase"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              className="w-full rounded-lg border border-border bg-muted px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={loading}>{cancelLabel}</AlertDialogCancel>
          <AlertDialogAction
            disabled={!phraseOk || loading}
            onClick={(e) => {
              e.preventDefault();
              if (phraseOk && !loading) onConfirm();
            }}
            className={cn(
              tone === 'destructive' &&
                'bg-destructive text-destructive-foreground hover:bg-destructive/90'
            )}
          >
            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/**
 * useConfirm — small helper to drive a single ConfirmDialog imperatively.
 */
export function useConfirm() {
  const [state, setState] = React.useState<{
    open: boolean;
    props: Partial<ConfirmDialogProps>;
    resolve?: (v: boolean) => void;
  }>({ open: false, props: {} });

  const confirm = React.useCallback(
    (props: Omit<ConfirmDialogProps, 'open' | 'onOpenChange' | 'onConfirm'>) =>
      new Promise<boolean>((resolve) => {
        setState({ open: true, props, resolve });
      }),
    []
  );

  const node = (
    <ConfirmDialog
      open={state.open}
      onOpenChange={(open) => {
        if (!open) {
          state.resolve?.(false);
          setState((s) => ({ ...s, open: false }));
        }
      }}
      title={state.props.title ?? 'Are you sure?'}
      description={state.props.description ?? ''}
      confirmPhrase={state.props.confirmPhrase}
      confirmLabel={state.props.confirmLabel}
      cancelLabel={state.props.cancelLabel}
      tone={state.props.tone}
      onConfirm={() => {
        state.resolve?.(true);
        setState((s) => ({ ...s, open: false }));
      }}
    />
  );

  return { confirm, node };
}
