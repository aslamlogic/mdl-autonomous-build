export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';

import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import { prisma } from '@/lib/prisma';

/**
 * Server-Sent Events stream of the user's builds.
 * Supports Nielsen #1 (Visibility of system status) — replaces client-side
 * polling with a push stream so the dashboard reflects build state in
 * near-real-time. The server polls the DB on an interval and only emits when
 * the data has actually changed (cheap hash compare) to limit traffic.
 */
export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return new Response('Unauthorized', { status: 401 });
  }
  const userId = (session.user as any)?.id;
  const url = new URL(request.url);
  const projectId = url.searchParams.get('projectId');

  const encoder = new TextEncoder();
  let closed = false;
  let timer: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        } catch {
          /* controller already closed */
        }
      };

      const fetchBuilds = async () => {
        const where: any = { userId };
        if (projectId) where.projectId = projectId;
        return prisma.buildRun.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          take: 50,
          include: {
            iterations: { orderBy: { iterationNumber: 'asc' } },
            _count: { select: { validationFindings: true, commitRecords: true, deployments: true } },
          },
        });
      };

      let lastHash = '';
      const tick = async () => {
        if (closed) return;
        try {
          const builds = await fetchBuilds();
          const hash = JSON.stringify(
            builds.map((b) => [b.id, b.status, b.currentStep, b.currentPhase, b.iterationCount, b.budgetConsumed, b.updatedAt])
          );
          if (hash !== lastHash) {
            lastHash = hash;
            send('builds', builds);
          } else {
            // heartbeat to keep the connection alive through proxies
            send('ping', { t: Date.now() });
          }
        } catch (err: any) {
          send('error', { message: 'Failed to read builds' });
        }
      };

      // initial push immediately, then poll
      await tick();
      timer = setInterval(tick, 3000);

      // Clean up when the client disconnects
      request.signal.addEventListener('abort', () => {
        closed = true;
        if (timer) clearInterval(timer);
        try {
          controller.close();
        } catch {
          /* noop */
        }
      });
    },
    cancel() {
      closed = true;
      if (timer) clearInterval(timer);
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
