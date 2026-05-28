export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import { prisma } from '@/lib/prisma';

export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const userId = (session.user as any)?.id;
  const url = new URL(request.url);
  const projectId = url.searchParams.get('projectId');
  try {
    const where: any = { userId };
    if (projectId) where.projectId = projectId;
    const builds = await prisma.buildRun.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        iterations: { orderBy: { iterationNumber: 'asc' } },
        _count: { select: { validationFindings: true, commitRecords: true, deployments: true } },
      },
    });
    return NextResponse.json(builds ?? []);
  } catch (error: any) {
    console.error('Builds fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch builds' }, { status: 500 });
  }
}
