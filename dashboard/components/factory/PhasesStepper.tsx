'use client';

/**
 * PhasesStepper
 * -------------
 * Visual 18-step pipeline indicator grouped into 6 plain-language stages.
 * Supports Nielsen #1 (Visibility of system status), #2 (real-world language)
 * and #6 (recognition over recall).
 *
 * Shows: overall progress bar, the 6 stages, and (optionally) the 18 detailed
 * steps with completed / active / pending states. Each step exposes a tooltip
 * with its plain explanation.
 */

import * as React from 'react';
import { Check, Loader2, Circle, ChevronDown } from 'lucide-react';
import {
  PIPELINE_STAGES,
  PIPELINE_STEPS,
  PHASE_TO_STAGE,
} from '@/lib/terminology';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

interface PhasesStepperProps {
  /** Current step 1–18 (0 = not started) */
  currentStep?: number;
  totalSteps?: number;
  /** Current phase name (GOVERNANCE … DEPLOYED) — used as a fallback */
  currentPhase?: string;
  /** Whether the build is actively running (animates the active step) */
  active?: boolean;
  /** Whether the build failed (marks the active step as failed) */
  failed?: boolean;
  /** Start collapsed (stages only) — defaults to expanded on desktop */
  defaultExpanded?: boolean;
}

type StepState = 'complete' | 'active' | 'pending' | 'failed';

export function PhasesStepper({
  currentStep,
  totalSteps = 18,
  currentPhase,
  active = false,
  failed = false,
  defaultExpanded = true,
}: PhasesStepperProps) {
  const [expanded, setExpanded] = React.useState(defaultExpanded);

  // Resolve current step: prefer explicit step, else infer from phase.
  let step = currentStep ?? 0;
  if (!step && currentPhase) {
    const stageIdx = PHASE_TO_STAGE[currentPhase] ?? 0;
    // first step of that stage
    const firstOfStage = PIPELINE_STEPS.find((s) => s.stage === PIPELINE_STAGES[stageIdx]);
    step = firstOfStage ? firstOfStage.step : 0;
  }

  const pct = Math.round((Math.min(step, totalSteps) / totalSteps) * 100);
  const activeStageIdx = step > 0 ? PIPELINE_STEPS[Math.min(step, totalSteps) - 1]?.stage : null;

  const stepState = (n: number): StepState => {
    if (n < step) return 'complete';
    if (n === step) return failed ? 'failed' : active ? 'active' : 'complete';
    return 'pending';
  };

  return (
    <div className="space-y-4">
      {/* Overall progress */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">Build Progress</span>
          <span className="text-xs text-muted-foreground">
            Step {Math.min(step, totalSteps)} of {totalSteps}
          </span>
        </div>
        <span className="font-mono text-sm font-semibold text-primary">{pct}%</span>
      </div>
      <div
        className="h-2 w-full overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Overall build progress"
      >
        <div
          className={cn(
            'h-full rounded-full transition-all duration-500',
            failed ? 'bg-destructive' : 'bg-primary'
          )}
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* Stage row (always visible) */}
      <ol className="grid grid-cols-3 gap-2 sm:grid-cols-6" aria-label="Build stages">
        {PIPELINE_STAGES.map((stage, i) => {
          const stageStepNums = PIPELINE_STEPS.filter((s) => s.stage === stage).map((s) => s.step);
          const allDone = stageStepNums.every((n) => n < step);
          const isActive = stage === activeStageIdx;
          return (
            <li
              key={stage}
              className={cn(
                'flex flex-col items-center gap-1 rounded-lg border p-2 text-center transition-colors',
                allDone
                  ? 'border-emerald-500/30 bg-emerald-500/5'
                  : isActive
                    ? failed
                      ? 'border-destructive/40 bg-destructive/5'
                      : 'border-primary/40 bg-primary/5'
                    : 'border-border'
              )}
              aria-current={isActive ? 'step' : undefined}
            >
              <span
                className={cn(
                  'flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold',
                  allDone
                    ? 'bg-emerald-500 text-white'
                    : isActive
                      ? failed
                        ? 'bg-destructive text-destructive-foreground'
                        : 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground'
                )}
              >
                {allDone ? <Check className="h-3.5 w-3.5" /> : i + 1}
              </span>
              <span
                className={cn(
                  'text-[11px] font-medium',
                  allDone || isActive ? 'text-foreground' : 'text-muted-foreground'
                )}
              >
                {stage}
              </span>
            </li>
          );
        })}
      </ol>

      {/* Toggle detailed steps */}
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-expanded={expanded}
      >
        <ChevronDown
          className={cn('h-3.5 w-3.5 transition-transform', expanded && 'rotate-180')}
        />
        {expanded ? 'Hide' : 'Show'} detailed steps
      </button>

      {/* Detailed 18 steps */}
      {expanded && (
        <ol className="space-y-1" aria-label="Detailed build steps">
          {PIPELINE_STEPS.map((s) => {
            const state = stepState(s.step);
            return (
              <li key={s.step}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div
                      className={cn(
                        'flex w-full cursor-help items-center gap-3 rounded-md px-2 py-1.5 text-left transition-colors',
                        state === 'active' && !failed && 'bg-primary/5',
                        state === 'failed' && 'bg-destructive/5'
                      )}
                      tabIndex={0}
                    >
                      <StepIcon state={state} />
                      <span
                        className={cn(
                          'flex-1 text-xs',
                          state === 'pending' ? 'text-muted-foreground' : 'text-foreground',
                          state === 'active' && 'font-medium'
                        )}
                      >
                        {s.label}
                      </span>
                      <span className="font-mono text-[10px] text-muted-foreground">
                        {s.stage}
                      </span>
                    </div>
                  </TooltipTrigger>
                  <TooltipContent className="max-w-xs text-xs leading-relaxed">
                    <p className="mb-0.5 font-medium">
                      Step {s.step}: {s.label}
                    </p>
                    <p className="text-muted-foreground">{s.description}</p>
                  </TooltipContent>
                </Tooltip>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

function StepIcon({ state }: { state: StepState }) {
  if (state === 'complete')
    return (
      <span className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white">
        <Check className="h-3 w-3" aria-label="Completed" />
      </span>
    );
  if (state === 'active')
    return (
      <span className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
        <Loader2 className="h-3 w-3 animate-spin" aria-label="In progress" />
      </span>
    );
  if (state === 'failed')
    return (
      <span className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-destructive text-destructive-foreground">
        <Circle className="h-3 w-3" aria-label="Failed" />
      </span>
    );
  return (
    <span className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full border border-border text-muted-foreground">
      <Circle className="h-2.5 w-2.5" aria-label="Pending" />
    </span>
  );
}
