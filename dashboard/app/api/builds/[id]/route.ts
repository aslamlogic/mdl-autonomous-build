export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import { prisma } from '@/lib/prisma';

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const userId = (session.user as any)?.id;
  try {
    const build = await prisma.buildRun.findFirst({
      where: { id: params?.id, userId },
      include: {
        iterations: { orderBy: { iterationNumber: 'asc' } },
        validationFindings: { orderBy: { createdAt: 'asc' } },
        commitRecords: { orderBy: { pushedAt: 'desc' } },
        deployments: { orderBy: { createdAt: 'desc' } },
        eventLogs: { orderBy: { loggedAt: 'asc' } },
      },
    });
    if (!build) {
      return NextResponse.json({ error: 'Build not found' }, { status: 404 });
    }
    return NextResponse.json(build);
  } catch (error: any) {
    console.error('Build detail error:', error);
    return NextResponse.json({ error: 'Failed to fetch build' }, { status: 500 });
  }
}
