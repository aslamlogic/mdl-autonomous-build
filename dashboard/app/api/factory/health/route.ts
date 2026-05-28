export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';

export async function GET() {
  const fastApiUrl = process.env.FASTAPI_URL ?? 'http://localhost:5000';
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(`${fastApiUrl}/health`, { signal: controller.signal });
    clearTimeout(timeout);
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      return NextResponse.json({ status: 'healthy', backend: data });
    }
    return NextResponse.json({ status: 'degraded', message: `Backend returned ${res.status}` });
  } catch (error: any) {
    return NextResponse.json({ status: 'offline', message: error?.message ?? 'Backend unreachable' });
  }
}
