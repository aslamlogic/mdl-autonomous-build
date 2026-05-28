export interface Project {
  id: string;
  name: string;
  description: string | null;
  repoUrl: string | null;
  status: string;
  techStack: string | null;
  userId: string;
  createdAt: string;
  updatedAt: string;
  _count?: { builds: number; specUploads: number };
  builds?: BuildRun[];
}

export interface BuildRun {
  id: string;
  userId: string;
  projectId: string | null;
  status: string;
  currentPhase: string;
  currentStep: number;
  totalSteps: number;
  iterationCount: number;
  maxIterations: number;
  activeProvider: string | null;
  budgetConsumed: number;
  budgetLimit: number;
  tokenCount: number;
  apiCalls: number;
  deploymentUrl: string | null;
  overallPass: boolean;
  routeCoveragePct: number;
  elapsedTimeMs: number;
  errorMessage: string | null;
  startedAt: string;
  endedAt: string | null;
  createdAt: string;
}

export interface Iteration {
  id: string;
  buildRunId: string;
  iterationNumber: number;
  phase: string;
  status: string;
  provider: string | null;
  tokensUsed: number;
  costUsd: number;
  p6PassCount: number;
  p6FailCount: number;
  p7Corrections: number;
  startedAt: string;
  endedAt: string | null;
}

export interface ValidationFinding {
  id: string;
  buildRunId: string;
  iterationNum: number;
  layerIndex: number;
  layerName: string;
  findingCode: string;
  severity: string;
  actualValue: string | null;
  expectedValue: string | null;
  description: string;
  stackTrace: string | null;
  classCode: string | null;
  className: string | null;
  constraintText: string | null;
  resolved: boolean;
  createdAt: string;
}

export interface CommitRecord {
  id: string;
  buildRunId: string;
  commitHash: string;
  commitMessage: string;
  branch: string;
  pushedAt: string;
}

export interface DeploymentRecord {
  id: string;
  buildRunId: string;
  status: string;
  environment: string;
  deployedUrl: string | null;
  probePass: boolean | null;
  probeStatusCode: number | null;
  probeBody: string | null;
  coolifyAppId: string | null;
  deployedAt: string | null;
  createdAt: string;
}

export interface EventLogEntry {
  id: string;
  buildRunId: string | null;
  eventType: string;
  eventPayload: string;
  severity: string;
  loggedAt: string;
}

export interface SpecUploadData {
  id: string;
  fileName: string;
  validationStatus: string;
  validationErrors: string | null;
  buildRunId: string | null;
  createdAt: string;
}

export const P6_LAYERS = [
  'Syntax',
  'Import/Dependency',
  'Structural',
  'Behavioral',
  'Schema Compliance',
  'Governance',
  'Security',
  'Performance',
  'Deploy Readiness',
  'Acceptance',
] as const;

export const PHASES = [
  'GOVERNANCE',
  'INGEST',
  'GENERATION',
  'VERIFICATION',
  'AUDIT',
  'DEPLOYED',
] as const;

export const STATUSES = [
  'pending',
  'running',
  'paused',
  'failed',
  'converged',
  'deployed',
] as const;
