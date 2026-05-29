/**
 * ASF Dashboard — Plain-language terminology layer
 * -------------------------------------------------
 * Supports Nielsen Heuristic #2 (Match between system and the real world).
 *
 * The factory internally uses jargon (P0, P6, P7, USS, SMR, KUP...). Users
 * shouldn't have to learn that vocabulary, so every technical term has a
 * friendly label + a short explanation surfaced through tooltips and help.
 *
 * Usage:
 *   import { friendly, term } from '@/lib/terminology';
 *   friendly('P0_ARBITRATION')          -> "Quality Gate"
 *   term('P0_ARBITRATION').description   -> "Checks the build against the rules..."
 */

export interface Term {
  /** Plain-language label shown to users */
  label: string;
  /** One–two sentence explanation for tooltips / help panels */
  description: string;
  /** Original technical term, kept for power users / advanced view */
  technical?: string;
}

export const TERMS: Record<string, Term> = {
  /* ---- Pipeline phases / gates ---- */
  P0_ARBITRATION: {
    label: 'Quality Gate',
    technical: 'P0 Arbitration',
    description:
      'Independent referee that checks each result against the rules using both black-box (inputs → expected outputs) and white-box (internal logic) testing before the build may continue.',
  },
  P6_VALIDATION: {
    label: 'Code Review',
    technical: 'P6 Validation',
    description:
      'A 10-layer automated review covering syntax, dependencies, structure, behaviour, security, performance and deploy-readiness — like a thorough senior engineer reviewing every change.',
  },
  P7_CORRECTION: {
    label: 'Auto-Fix Engine',
    technical: 'P7 Correction',
    description:
      'When the Code Review finds problems, the Auto-Fix Engine rewrites the code to resolve them, then sends it back for another review automatically.',
  },
  USS_SPEC: {
    label: 'Build Blueprint',
    technical: 'USS Specification',
    description:
      'The JSON document that describes what you want built — the app name, features and tech stack. The factory turns this blueprint into working software.',
  },
  SMR: {
    label: 'Audit Trail',
    technical: 'SMR v5.6',
    description:
      'Self-monitoring record that captures every decision and change for full traceability.',
  },
  KUP: {
    label: 'Knowledge Memory',
    technical: 'KUP v1.5',
    description:
      'Knowledge-update protocol — the factory remembers past fixes so it gets smarter over time.',
  },
  ESP: {
    label: 'Error Shield',
    technical: 'ESP v2',
    description: 'Error-surface protection that catches and contains failures safely.',
  },
  BB_ADJUDICATION: {
    label: 'Input/Output Check',
    technical: 'Black-Box (BB) Adjudication',
    description:
      'Tests the software by feeding it inputs and confirming the outputs are correct — without looking at the internal code.',
  },
  WB_ADJUDICATION: {
    label: 'Internal Logic Check',
    technical: 'White-Box (WB) Adjudication',
    description:
      'Verifies the internal logic and state transitions of the code path by path.',
  },
  ITERATION: {
    label: 'Fix Round',
    technical: 'Iteration',
    description:
      'One full review-and-fix cycle. The factory repeats these rounds until the build passes or the limit is reached.',
  },
  CONVERGED: {
    label: 'Passed All Checks',
    technical: 'Converged',
    description: 'The build met every quality requirement and is ready to deploy.',
  },
  PROVIDER: {
    label: 'AI Model',
    technical: 'Active Provider',
    description: 'The AI model currently generating or fixing code for this build.',
  },
  BUDGET: {
    label: 'Spend',
    technical: 'Budget Consumed',
    description: 'How much of your cost limit this build has used so far.',
  },
  ROUTE_COVERAGE: {
    label: 'Test Coverage',
    technical: 'Route Coverage %',
    description: 'The share of app routes/endpoints exercised by automated tests.',
  },
};

/** Returns the friendly label for a technical key (falls back to the key). */
export function friendly(key: string): string {
  return TERMS[key]?.label ?? prettify(key);
}

/** Returns the full Term object (label + description) for a key. */
export function term(key: string): Term {
  return (
    TERMS[key] ?? {
      label: prettify(key),
      description: '',
    }
  );
}

/** Turns SNAKE_CASE / kebab keys into Title Case for unknown terms. */
function prettify(key: string): string {
  return key
    .replace(/[_-]+/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/* ------------------------------------------------------------------ */
/* The 18-step build pipeline, grouped into 6 human-readable stages.  */
/* Each step has a plain label + the underlying technical phase.      */
/* ------------------------------------------------------------------ */
export interface PipelineStep {
  step: number;
  label: string;
  stage: string;
  technical: string;
  description: string;
}

export const PIPELINE_STAGES = [
  'Setup',
  'Understand',
  'Build',
  'Review',
  'Audit',
  'Deploy',
] as const;

/** Maps internal phase names to a stage index (0–5). */
export const PHASE_TO_STAGE: Record<string, number> = {
  GOVERNANCE: 0,
  INGEST: 1,
  GENERATION: 2,
  VERIFICATION: 3,
  AUDIT: 4,
  DEPLOYED: 5,
};

export const PIPELINE_STEPS: PipelineStep[] = [
  { step: 1, label: 'Initialize workspace', stage: 'Setup', technical: 'GOVERNANCE', description: 'Prepare the secure build environment and load policies.' },
  { step: 2, label: 'Apply quality rules', stage: 'Setup', technical: 'GOVERNANCE', description: 'Load the Quality Gate rules the build must satisfy.' },
  { step: 3, label: 'Read blueprint', stage: 'Understand', technical: 'INGEST', description: 'Parse your Build Blueprint (USS spec).' },
  { step: 4, label: 'Validate blueprint', stage: 'Understand', technical: 'INGEST', description: 'Check the blueprint is complete and well-formed.' },
  { step: 5, label: 'Plan features', stage: 'Understand', technical: 'INGEST', description: 'Break the blueprint into buildable tasks.' },
  { step: 6, label: 'Scaffold project', stage: 'Build', technical: 'GENERATION', description: 'Create the project structure and base files.' },
  { step: 7, label: 'Generate backend', stage: 'Build', technical: 'GENERATION', description: 'Write the server, APIs and data models.' },
  { step: 8, label: 'Generate frontend', stage: 'Build', technical: 'GENERATION', description: 'Write the user interface and pages.' },
  { step: 9, label: 'Wire integrations', stage: 'Build', technical: 'GENERATION', description: 'Connect the pieces together.' },
  { step: 10, label: 'Code review (10 layers)', stage: 'Review', technical: 'VERIFICATION', description: 'Run the full 10-layer Code Review (P6).' },
  { step: 11, label: 'Auto-fix issues', stage: 'Review', technical: 'VERIFICATION', description: 'The Auto-Fix Engine (P7) resolves any problems found.' },
  { step: 12, label: 'Re-review', stage: 'Review', technical: 'VERIFICATION', description: 'Confirm the fixes pass review.' },
  { step: 13, label: 'Quality gate', stage: 'Audit', technical: 'AUDIT', description: 'The Quality Gate (P0) adjudicates the result.' },
  { step: 14, label: 'Security scan', stage: 'Audit', technical: 'AUDIT', description: 'Check for security and compliance issues.' },
  { step: 15, label: 'Test coverage check', stage: 'Audit', technical: 'AUDIT', description: 'Verify automated tests cover the app.' },
  { step: 16, label: 'Commit to repository', stage: 'Deploy', technical: 'DEPLOYED', description: 'Push the approved code to GitHub.' },
  { step: 17, label: 'Deploy application', stage: 'Deploy', technical: 'DEPLOYED', description: 'Release the app via Coolify.' },
  { step: 18, label: 'Health probe', stage: 'Deploy', technical: 'DEPLOYED', description: 'Confirm the live app responds correctly.' },
];

/** Resolve the current step number from a phase + step, clamped to 1–18. */
export function resolveStep(currentStep?: number, totalSteps = 18): number {
  const s = currentStep ?? 0;
  if (s <= 0) return 0;
  return Math.min(s, totalSteps);
}
