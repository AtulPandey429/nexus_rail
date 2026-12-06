import { NextRequest, NextResponse } from 'next/server';

function getApiServerUrl(): string {
  return (
    process.env.API_SERVER_URL ||
    process.env.NEXT_PUBLIC_API_SERVER_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    (process.env.NODE_ENV === 'production' ? 'https://nexus-rail.onrender.com' : 'http://localhost:4000')
  );
}

async function proxy(req: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const apiServerUrl = getApiServerUrl();
  if (!apiServerUrl) {
    return NextResponse.json(
      { success: false, error: 'API_SERVER_URL is not set. The web app does not answer API calls itself.' },
      { status: 503 }
    );
  }
  const { path } = await context.params;
  const encodedPath = (path || []).map((seg) => encodeURIComponent(seg)).join('/');
  const target = `${apiServerUrl.replace(/\/$/, '')}/api/v1/${encodedPath}${req.nextUrl.search}`;
  const headers = new Headers();
  req.headers.forEach((value, key) => {
    if (!['host', 'connection', 'content-length', 'origin'].includes(key.toLowerCase())) {
      headers.set(key, value);
    }
  });
  const body = ['GET', 'HEAD'].includes(req.method) ? undefined : await req.arrayBuffer();
  try {
    const upstream = await fetch(target, { method: req.method, headers, body, cache: 'no-store' });
    const contentType = upstream.headers.get('content-type') || 'application/json';

    // Stream SSE directly without buffering in memory
    if (contentType.includes('text/event-stream')) {
      return new NextResponse(upstream.body, {
        status: upstream.status,
        headers: {
          'content-type': 'text/event-stream',
          'cache-control': 'no-cache, no-transform',
          'connection': 'keep-alive',
          'x-accel-buffering': 'no',
        },
      });
    }

    const text = await upstream.text();
    return new NextResponse(text, {
      status: upstream.status,
      headers: { 'content-type': contentType },
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'The API server is unreachable' },
      { status: 502 }
    );
  }
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
