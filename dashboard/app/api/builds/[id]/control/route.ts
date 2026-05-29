export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import { prisma } from '@/lib/prisma';

type Action = 'pause' | 'resume' | 'cancel' | 'retry' | 'rollback';

/**
 * Build control endpoint — supports Nielsen #3 (User control & freedom).
 * Updates the build record and makes a best-effort call to the FastAPI
 * backend. Backend connectivity is optional: the DB state is the source of
 * truth the UI reads from, so controls still work if the factory is offline.
 */
export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const userId = (session.user as any)?.id;
  const buildId = params?.id;

  let action: Action;
  try {
    const body = await request.json();
    action = body?.action;
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  const valid: Action[] = ['pause', 'resume', 'cancel', 'retry', 'rollback'];
  if (!valid.includes(action)) {
    return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
  }

  try {
    const build = await prisma.buildRun.findFirst({
      where: { id: buildId, userId },
      include: { specUploads: true },
    });
    if (!build) {
      return NextResponse.json({ error: 'Build not found' }, { status: 404 });
    }

    const fastApiUrl = process.env.FASTAPI_URL ?? 'http://localhost:5000';
    const notifyBackend = async (endpoint: string, payload: any) => {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 6000);
        await fetch(`${fastApiUrl}${endpoint}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });
        clearTimeout(timeout);
        return true;
      } catch {
        return false;
      }
    };

    const logEvent = (eventType: string, payload: string, severity = 'info') =>
      prisma.eventLog.create({
        data: { buildRunId: buildId, eventType, eventPayload: payload, severity },
      });

    switch (action) {
      case 'pause': {
        if (!['running', 'pending', 'queued'].includes(build.status)) {
          return NextResponse.json({ error: 'Only an active build can be paused' }, { status: 409 });
        }
        await prisma.buildRun.update({ where: { id: buildId }, data: { status: 'paused' } });
        await logEvent('BUILD_PAUSED', 'Build paused by user');
        await notifyBackend('/factory/phase', { build_id: buildId, command: 'pause' });
        return NextResponse.json({ message: 'Build paused', status: 'paused' });
      }

      case 'resume': {
        if (build.status !== 'paused') {
          return NextResponse.json({ error: 'Only a paused build can be resumed' }, { status: 409 });
        }
        await prisma.buildRun.update({ where: { id: buildId }, data: { status: 'running' } });
        await logEvent('BUILD_RESUMED', 'Build resumed by user');
        await notifyBackend('/factory/phase', { build_id: buildId, command: 'resume' });
        return NextResponse.json({ message: 'Build resumed', status: 'running' });
      }

      case 'cancel': {
        if (['converged', 'deployed', 'cancelled'].includes(build.status)) {
          return NextResponse.json({ error: 'This build can no longer be cancelled' }, { status: 409 });
        }
        await prisma.buildRun.update({
          where: { id: buildId },
          data: { status: 'cancelled', endedAt: new Date(), errorMessage: 'Cancelled by user' },
        });
        await logEvent('BUILD_CANCELLED', 'Build cancelled by user', 'warning');
        await notifyBackend('/factory/phase', { build_id: buildId, command: 'cancel' });
        return NextResponse.json({ message: 'Build cancelled', status: 'cancelled' });
      }

      case 'retry': {
        // Create a fresh build from the same spec/blueprint.
        const spec = build.specUploads?.[0];
        const newBuild = await prisma.buildRun.create({
          data: {
            userId,
            projectId: build.projectId,
            status: 'pending',
            currentPhase: 'GOVERNANCE',
            currentStep: 0,
            totalSteps: build.totalSteps ?? 18,
            maxIterations: build.maxIterations ?? 5,
            budgetLimit: build.budgetLimit ?? 1.0,
          },
        });
        await prisma.eventLog.create({
          data: {
            buildRunId: newBuild.id,
            eventType: 'BUILD_RETRY',
            eventPayload: `Retry of build ${buildId}`,
            severity: 'info',
          },
        });
        let backendTriggered = false;
        if (spec?.specContent) {
          backendTriggered = await notifyBackend('/run', {
            instruction: spec.specContent,
            build_id: newBuild.id,
          });
          if (backendTriggered) {
            await prisma.buildRun.update({ where: { id: newBuild.id }, data: { status: 'running' } });
          }
        }
        return NextResponse.json({
          message: backendTriggered ? 'New build started' : 'New build queued',
          status: backendTriggered ? 'running' : 'pending',
          newBuildId: newBuild.id,
        });
      }

      case 'rollback': {
        if (build.status !== 'deployed') {
          return NextResponse.json({ error: 'Only a deployed build can be rolled back' }, { status: 409 });
        }
        await logEvent('DEPLOYMENT_ROLLBACK', 'Deployment rollback requested by user', 'warning');
        const ok = await notifyBackend('/factory/phase', { build_id: buildId, command: 'rollback' });
        return NextResponse.json({
          message: ok ? 'Rollback initiated' : 'Rollback requested (backend offline — will retry)',
          status: 'deployed',
        });
      }

      default:
        return NextResponse.json({ error: 'Unsupported action' }, { status: 400 });
    }
  } catch (error: any) {
    console.error('Build control error:', error);
    return NextResponse.json({ error: 'Failed to control build' }, { status: 500 });
  }
}
