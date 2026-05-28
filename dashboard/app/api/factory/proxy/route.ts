export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';

export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const url = new URL(request.url);
  const endpoint = url.searchParams.get('endpoint') ?? '/health';
  const target = url.searchParams.get('target') ?? 'fastapi';

  let baseUrl = process.env.FASTAPI_URL ?? 'http://localhost:5000';
  if (target === 'n8n') baseUrl = process.env.N8N_URL ?? 'http://localhost:5678';
  if (target === 'coolify') baseUrl = process.env.COOLIFY_URL ?? 'http://localhost:8000';

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(`${baseUrl}${endpoint}`, {
      signal: controller.signal,
      headers: {
        'Accept': 'application/json',
      },
    });
    clearTimeout(timeout);
    const text = await res.text().catch(() => '');
    let data: any;
    try { data = JSON.parse(text); } catch { data = { raw: text }; }
    return NextResponse.json({ status: res.status, data });
  } catch (error: any) {
    return NextResponse.json({ status: 0, error: error?.message ?? 'Request failed' }, { status: 502 });
  }
}

export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const url = new URL(request.url);
  const endpoint = url.searchParams.get('endpoint') ?? '/run';
  const target = url.searchParams.get('target') ?? 'fastapi';

  let baseUrl = process.env.FASTAPI_URL ?? 'http://localhost:5000';
  if (target === 'n8n') baseUrl = process.env.N8N_URL ?? 'http://localhost:5678';
  if (target === 'coolify') baseUrl = process.env.COOLIFY_URL ?? 'http://localhost:8000';

  try {
    const body = await request.json().catch(() => ({}));
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    const res = await fetch(`${baseUrl}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    clearTimeout(timeout);
    const data = await res.json().catch(() => ({}));
    return NextResponse.json({ status: res.status, data });
  } catch (error: any) {
    return NextResponse.json({ status: 0, error: error?.message ?? 'Request failed' }, { status: 502 });
  }
}
