import { NextRequest } from 'next/server';
import { handleVercelApi } from '../../../../lib/vercelApiEngine';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ path: string[] }> };

export async function GET(req: NextRequest, ctx: Context) {
  const { path } = await ctx.params;
  return handleVercelApi(req, path ?? []);
}

export async function POST(req: NextRequest, ctx: Context) {
  const { path } = await ctx.params;
  return handleVercelApi(req, path ?? []);
}

export async function PATCH(req: NextRequest, ctx: Context) {
  const { path } = await ctx.params;
  return handleVercelApi(req, path ?? []);
}

export async function PUT(req: NextRequest, ctx: Context) {
  const { path } = await ctx.params;
  return handleVercelApi(req, path ?? []);
}

export async function DELETE(req: NextRequest, ctx: Context) {
  const { path } = await ctx.params;
  return handleVercelApi(req, path ?? []);
}
