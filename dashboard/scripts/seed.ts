import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash('johndoe123', 12);
  await prisma.user.upsert({
    where: { email: 'john@doe.com' },
    update: {},
    create: {
      email: 'john@doe.com',
      name: 'Factory Admin',
      passwordHash,
      role: 'admin',
    },
  });

  // Seed a sample build run for demo purposes
  const user = await prisma.user.findUnique({ where: { email: 'john@doe.com' } });
  if (user) {
    // Create default project
    const existingProject = await prisma.project.findFirst({ where: { userId: user.id } });
    const project = existingProject ?? await prisma.project.create({
      data: {
        userId: user.id,
        name: 'document-versioning-app',
        description: 'A document versioning and collaboration platform',
        repoUrl: 'https://github.com/aslamlogic/document-versioning-app',
        techStack: 'React + FastAPI + PostgreSQL',
        status: 'active',
      },
    });

    const existingBuild = await prisma.buildRun.findFirst({ where: { userId: user.id } });
    if (!existingBuild) {
      const build = await prisma.buildRun.create({
        data: {
          userId: user.id,
          projectId: project.id,
          status: 'converged',
          currentPhase: 'DEPLOYED',
          currentStep: 18,
          totalSteps: 18,
          iterationCount: 3,
          maxIterations: 5,
          activeProvider: 'anthropic/claude-sonnet-4',
          budgetConsumed: 0.47,
          budgetLimit: 1.0,
          tokenCount: 125000,
          apiCalls: 42,
          deploymentUrl: null,
          overallPass: true,
          routeCoveragePct: 100,
          elapsedTimeMs: 384000,
          startedAt: new Date(Date.now() - 384000),
          endedAt: new Date(),
        },
      });

      // Seed iterations
      for (let i = 1; i <= 3; i++) {
        await prisma.iteration.create({
          data: {
            buildRunId: build.id,
            iterationNumber: i,
            phase: i < 3 ? 'VERIFICATION' : 'DEPLOYED',
            status: i < 3 ? 'failed' : 'passed',
            provider: i === 1 ? 'anthropic/claude-sonnet-4' : i === 2 ? 'qwen/qwen-2.5-coder-32b' : 'anthropic/claude-sonnet-4',
            tokensUsed: 30000 + i * 10000,
            costUsd: 0.1 + i * 0.05,
            p6PassCount: i < 3 ? 7 + i : 10,
            p6FailCount: i < 3 ? 3 - i : 0,
            p7Corrections: i < 3 ? 3 - i : 0,
            startedAt: new Date(Date.now() - (4 - i) * 128000),
            endedAt: new Date(Date.now() - (3 - i) * 128000),
          },
        });
      }

      // Seed validation findings
      const layers = [
        'Syntax', 'Import/Dependency', 'Structural', 'Behavioral', 'Schema Compliance',
        'Governance', 'Security', 'Performance', 'Deploy Readiness', 'Acceptance'
      ];
      await prisma.validationFinding.create({
        data: {
          buildRunId: build.id,
          iterationNum: 1,
          layerIndex: 3,
          layerName: 'Behavioral',
          findingCode: 'E401',
          severity: 'CRITICAL',
          actualValue: 'POST /api/users returns 500',
          expectedValue: 'POST /api/users returns 201',
          description: 'Route mismatch: user creation endpoint returns server error instead of success',
          classCode: 'BEH_ROUTE',
          className: 'Behavioral Mismatch',
          constraintText: 'Ensure POST /api/users handler returns 201 on valid input',
          resolved: true,
        },
      });
      await prisma.validationFinding.create({
        data: {
          buildRunId: build.id,
          iterationNum: 1,
          layerIndex: 6,
          layerName: 'Security',
          findingCode: 'S201',
          severity: 'WARNING',
          actualValue: 'API key visible in client bundle',
          expectedValue: 'API keys in environment variables only',
          description: 'Security violation: API key leaked into client-side code',
          classCode: 'SEC_LEAK',
          className: 'Security Violation',
          constraintText: 'Move API key to server-side environment variable',
          resolved: true,
        },
      });

      // Seed commit records
      await prisma.commitRecord.create({
        data: {
          buildRunId: build.id,
          commitHash: 'a1b2c3d4',
          commitMessage: 'Build iteration 3 — all validations passed',
          branch: 'main',
        },
      });

      // Seed deployment
      await prisma.deployment.create({
        data: {
          buildRunId: build.id,
          status: 'deployed',
          environment: 'production',
          deployedUrl: null,
          probePass: true,
          probeStatusCode: 200,
          probeBody: '{"status":"healthy"}',
          deployedAt: new Date(),
        },
      });

      // Seed event logs
      const events = [
        { type: 'BUILD_START', payload: 'Build initiated from USS spec upload', severity: 'info' },
        { type: 'P0_ARBITRATION', payload: 'P0 governing arbitration complete — BB/WB scores: 0.95/0.92', severity: 'info' },
        { type: 'P6_VALIDATION', payload: 'Iteration 1: 7/10 layers passed', severity: 'warning' },
        { type: 'P7_CORRECTION', payload: 'P7 correction engine applied 3 fixes', severity: 'info' },
        { type: 'P6_VALIDATION', payload: 'Iteration 2: 9/10 layers passed', severity: 'warning' },
        { type: 'P7_CORRECTION', payload: 'P7 correction engine applied 1 fix', severity: 'info' },
        { type: 'P6_VALIDATION', payload: 'Iteration 3: 10/10 layers passed', severity: 'info' },
        { type: 'DEPLOY_SUCCESS', payload: 'Deployed to http://209.97.187.234:3000', severity: 'info' },
      ];
      for (const evt of events) {
        await prisma.eventLog.create({
          data: {
            buildRunId: build.id,
            eventType: evt.type,
            eventPayload: evt.payload,
            severity: evt.severity,
          },
        });
      }
    }
  }

  console.log('Seed completed successfully');
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
