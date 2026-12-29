import { NextRequest, NextResponse } from 'next/server';
import { handleVercelApi } from '../../../../lib/vercelApiEngine';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ path: string[] }> };

function isCloudManagedEnv(): boolean {
  return (
    process.env.VERCEL === '1' ||
    process.env.NEXT_PUBLIC_APP_ENV === 'staging' ||
    process.env.NEXT_PUBLIC_APP_ENV === 'production' ||
    Boolean(process.env.API_BACKEND_URL)
  );
}

async function proxyToRailwayOrFailClosed(req: NextRequest, pathSegments: string[]): Promise<Response> {
  const backendBase = process.env.API_BACKEND_URL?.trim().replace(/\/+$/, '');
  if (!backendBase) {
    return NextResponse.json(
      {
        error: 'BACKEND_NOT_CONFIGURED',
        message: 'CampusOne backend API origin (API_BACKEND_URL) is not configured for this environment.',
      },
      { status: 503, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  const upstreamUrl = new URL(`${backendBase}/api/v1/${pathSegments.join('/')}`);
  upstreamUrl.search = req.nextUrl.search;

  const forwardHeaders = new Headers();
  req.headers.forEach((value, key) => {
    const lk = key.toLowerCase();
    if (!['host', 'connection', 'content-length', 'transfer-encoding'].includes(lk)) {
      forwardHeaders.set(key, value);
    }
  });

  const hasBody = !['GET', 'HEAD'].includes(req.method.toUpperCase());
  const bodyBuf = hasBody ? await req.arrayBuffer() : undefined;

  try {
    const upstream = await fetch(upstreamUrl.toString(), {
      method: req.method,
      headers: forwardHeaders,
      body: bodyBuf && bodyBuf.byteLength > 0 ? bodyBuf : undefined,
      redirect: 'manual',
      signal: AbortSignal.timeout(25000),
    });

    const outHeaders = new Headers();
    upstream.headers.forEach((value, key) => {
      if (!['transfer-encoding', 'content-encoding'].includes(key.toLowerCase())) {
        outHeaders.append(key, value);
      }
    });
    outHeaders.set('Cache-Control', 'private, no-store, max-age=0');

    return new NextResponse(upstream.body, {
      status: upstream.status,
      headers: outHeaders,
    });
  } catch {
    return NextResponse.json(
      {
        error: 'BACKEND_UNAVAILABLE',
        message: 'CampusOne backend service on Railway is currently unreachable. No simulated records were substituted.',
      },
      { status: 503, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }
}

async function routeApi(req: NextRequest, ctx: Context): Promise<Response> {
  const { path } = await ctx.params;
  const segments = path ?? [];
  if (isCloudManagedEnv()) {
    return proxyToRailwayOrFailClosed(req, segments);
  }
  return handleVercelApi(req, segments);
}

export async function GET(req: NextRequest, ctx: Context) {
  return routeApi(req, ctx);
}

export async function POST(req: NextRequest, ctx: Context) {
  return routeApi(req, ctx);
}

export async function PATCH(req: NextRequest, ctx: Context) {
  return routeApi(req, ctx);
}

export async function PUT(req: NextRequest, ctx: Context) {
  return routeApi(req, ctx);
}

export async function DELETE(req: NextRequest, ctx: Context) {
  return routeApi(req, ctx);
}
