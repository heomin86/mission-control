import { NextRequest, NextResponse } from 'next/server';
import { execSync } from 'child_process';

const OPENCLAW_PATH = [
  '/Users/heomin/.local/nodejs/bin',
  '/opt/homebrew/bin',
  '/usr/local/bin',
  '/usr/bin',
  '/bin',
].join(':');

export async function POST(req: NextRequest) {
  const { cron_id } = await req.json();
  try {
    execSync(`openclaw cron run ${cron_id}`, {
      env: { ...process.env, PATH: OPENCLAW_PATH },
      timeout: 10000,
    });
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
  }
}
