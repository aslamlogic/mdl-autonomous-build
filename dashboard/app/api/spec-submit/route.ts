export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import { prisma } from '@/lib/prisma';

export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const userId = (session.user as any)?.id;
  try {
    const body = await request.json();
    const { specContent, fileName, cloudStoragePath, projectId } = body ?? {};
    if (!specContent) {
      return NextResponse.json({ error: 'Spec content is required' }, { status: 400 });
    }

    // Validate USS JSON schema
    let parsed: any;
    try {
      parsed = JSON.parse(specContent);
    } catch {
      return NextResponse.json({ error: 'Invalid JSON format' }, { status: 400 });
    }

    // Basic USS schema validation
    const errors: string[] = [];
    if (!parsed?.project_name && !parsed?.app_name && !parsed?.name) {
      errors.push('Missing project/app name field');
    }

    // Create spec upload record
    const specUpload = await prisma.specUpload.create({
      data: {
        userId,
        projectId: projectId ?? null,
        fileName: fileName ?? 'spec.json',
        cloudStoragePath: cloudStoragePath ?? null,
        specContent,
        validationStatus: errors?.length > 0 ? 'invalid' : 'valid',
        validationErrors: errors?.length > 0 ? JSON.stringify(errors) : null,
      },
    });

    if ((errors?.length ?? 0) > 0) {
      return NextResponse.json({
        id: specUpload.id,
        validationStatus: 'invalid',
        validationErrors: errors,
      }, { status: 422 });
    }

    // Create a build run
    const buildRun = await prisma.buildRun.create({
      data: {
        userId,
        projectId: projectId ?? null,
        status: 'pending',
        currentPhase: 'GOVERNANCE',
        currentStep: 0,
        totalSteps: 18,
        maxIterations: parsed?.max_iterations ?? 5,
        budgetLimit: parsed?.budget_limit ?? 1.0,
      },
    });

    // Link spec to build
    await prisma.specUpload.update({
      where: { id: specUpload.id },
      data: { buildRunId: buildRun.id },
    });

    // Log event
    await prisma.eventLog.create({
      data: {
        buildRunId: buildRun.id,
        eventType: 'BUILD_START',
        eventPayload: `Build initiated from spec: ${fileName ?? 'spec.json'}`,
        severity: 'info',
      },
    });

    // Try to trigger FastAPI backend
    const fastApiUrl = process.env.FASTAPI_URL ?? 'http://localhost:5000';
    let backendTriggered = false;
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      const backendRes = await fetch(`${fastApiUrl}/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ instruction: specContent, build_id: buildRun.id }),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      backendTriggered = backendRes.ok;

      // Update build status
      await prisma.buildRun.update({
        where: { id: buildRun.id },
        data: { status: backendTriggered ? 'running' : 'pending' },
      });
    } catch {
      // Backend might be offline, build stays pending
    }

    return NextResponse.json({
      id: specUpload.id,
      buildRunId: buildRun.id,
      validationStatus: 'valid',
      backendTriggered,
      message: backendTriggered
        ? 'Build triggered successfully. Monitor progress on the Build Dashboard.'
        : 'Spec saved. Backend may be offline — build will start when factory comes online.',
    });
  } catch (error: any) {
    console.error('Spec submit error:', error);
    return NextResponse.json({ error: 'Failed to submit spec' }, { status: 500 });
  }
}
