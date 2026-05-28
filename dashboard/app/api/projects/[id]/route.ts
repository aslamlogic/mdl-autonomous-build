export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import { prisma } from '@/lib/prisma';

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const userId = (session.user as any)?.id;
  try {
    const project = await prisma.project.findFirst({
      where: { id: params.id, userId },
      include: {
        builds: {
          orderBy: { createdAt: 'desc' },
          take: 20,
          include: {
            _count: { select: { iterations: true, validationFindings: true } },
          },
        },
        _count: { select: { builds: true, specUploads: true } },
      },
    });
    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }
    return NextResponse.json(project);
  } catch (error: any) {
    console.error('Project detail error:', error);
    return NextResponse.json({ error: 'Failed to fetch project' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const userId = (session.user as any)?.id;
  try {
    const body = await request.json();
    const project = await prisma.project.updateMany({
      where: { id: params.id, userId },
      data: {
        ...(body.name !== undefined && { name: body.name }),
        ...(body.description !== undefined && { description: body.description }),
        ...(body.repoUrl !== undefined && { repoUrl: body.repoUrl }),
        ...(body.techStack !== undefined && { techStack: body.techStack }),
        ...(body.status !== undefined && { status: body.status }),
      },
    });
    return NextResponse.json({ updated: project.count });
  } catch (error: any) {
    console.error('Project update error:', error);
    return NextResponse.json({ error: 'Failed to update project' }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const userId = (session.user as any)?.id;
  try {
    await prisma.project.deleteMany({ where: { id: params.id, userId } });
    return NextResponse.json({ deleted: true });
  } catch (error: any) {
    console.error('Project delete error:', error);
    return NextResponse.json({ error: 'Failed to delete project' }, { status: 500 });
  }
}
