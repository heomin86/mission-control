import { NextResponse } from 'next/server';
import { execSync } from 'child_process';

const OPENCLAW_PATH = [
  '/Users/heomin/.local/nodejs/bin',
  '/opt/homebrew/bin',
  '/usr/local/bin',
  '/usr/bin',
  '/bin',
].join(':');

interface RawCronJob {
  id: string;
  name: string;
  enabled: boolean;
  schedule: {
    kind: string; // "cron" | "every" | "once"
    expr?: string;
    every?: string;
    tz?: string;
  };
  payload?: {
    model?: string;
    message?: string;
  };
  state?: {
    nextRunAtMs?: number;
    lastRunAtMs?: number;
    lastRunStatus?: string;
    lastDurationMs?: number;
    consecutiveErrors?: number;
  };
}

export interface CronJob {
  id: string;
  name: string;
  enabled: boolean;
  schedule: string;
  scheduleKind: string;
  timezone: string;
  model?: string;
  frequency: 'daily' | 'weekly' | 'monthly' | 'custom' | 'interval';
  dayOfWeek?: number;
  dayOfMonth?: number;
  hour?: number;
  minute?: number;
  lastRun?: string;
  lastStatus?: string;
  nextRun?: string;
  consecutiveErrors: number;
}

function parseCronExpr(expr: string): {
  frequency: CronJob['frequency'];
  dayOfWeek?: number;
  dayOfMonth?: number;
  hour?: number;
  minute?: number;
} {
  const parts = expr.trim().split(/\s+/);
  if (parts.length < 5) return { frequency: 'custom' };

  const [minute, hour, dayOfMonth, , dayOfWeek] = parts;
  const h = hour !== '*' ? parseInt(hour) : undefined;
  const m = minute !== '*' ? parseInt(minute) : undefined;

  if (dayOfMonth === '*' && dayOfWeek === '*') {
    return { frequency: 'daily', hour: h, minute: m };
  }
  if (dayOfMonth === '*' && dayOfWeek !== '*') {
    return { frequency: 'weekly', dayOfWeek: parseInt(dayOfWeek), hour: h, minute: m };
  }
  if (dayOfMonth !== '*' && dayOfWeek === '*') {
    return { frequency: 'monthly', dayOfMonth: parseInt(dayOfMonth), hour: h, minute: m };
  }
  return { frequency: 'custom', hour: h, minute: m };
}

function formatMs(ms: number): string {
  return new Date(ms).toISOString();
}

// GET /api/cron - List cron jobs from openclaw
export async function GET() {
  try {
    let output: string;
    try {
      output = execSync('openclaw cron list --json', {
        encoding: 'utf-8',
        timeout: 10000,
        env: { ...process.env, PATH: OPENCLAW_PATH + ':' + (process.env.PATH || '') },
      });
    } catch (err) {
      console.error('openclaw cron list failed:', err);
      return NextResponse.json({ jobs: [], stats: { total: 0, daily: 0, weekly: 0, monthly: 0 } });
    }

    let parsed: { jobs?: RawCronJob[] } | RawCronJob[];
    try {
      parsed = JSON.parse(output);
    } catch {
      return NextResponse.json({ jobs: [], stats: { total: 0, daily: 0, weekly: 0, monthly: 0 } });
    }

    const rawJobs: RawCronJob[] = Array.isArray(parsed) ? parsed : (parsed.jobs || []);

    const jobs: CronJob[] = rawJobs.map((job) => {
      const scheduleKind = job.schedule?.kind || 'cron';
      const expr = job.schedule?.expr || '';
      const tz = job.schedule?.tz || 'Asia/Seoul';

      let frequency: CronJob['frequency'] = 'custom';
      let dayOfWeek: number | undefined;
      let dayOfMonth: number | undefined;
      let hour: number | undefined;
      let minute: number | undefined;

      if (scheduleKind === 'cron' && expr) {
        const parsed = parseCronExpr(expr);
        frequency = parsed.frequency;
        dayOfWeek = parsed.dayOfWeek;
        dayOfMonth = parsed.dayOfMonth;
        hour = parsed.hour;
        minute = parsed.minute;
      } else if (scheduleKind === 'every') {
        frequency = 'interval';
      }

      return {
        id: job.id,
        name: job.name,
        enabled: job.enabled,
        schedule: expr || (job.schedule?.every || ''),
        scheduleKind,
        timezone: tz,
        model: job.payload?.model,
        frequency,
        dayOfWeek,
        dayOfMonth,
        hour,
        minute,
        lastRun: job.state?.lastRunAtMs ? formatMs(job.state.lastRunAtMs) : undefined,
        lastStatus: job.state?.lastRunStatus,
        nextRun: job.state?.nextRunAtMs ? formatMs(job.state.nextRunAtMs) : undefined,
        consecutiveErrors: job.state?.consecutiveErrors || 0,
      };
    });

    const stats = {
      total: jobs.length,
      daily: jobs.filter((j) => j.frequency === 'daily').length,
      weekly: jobs.filter((j) => j.frequency === 'weekly').length,
      monthly: jobs.filter((j) => j.frequency === 'monthly').length,
    };

    return NextResponse.json({ jobs, stats });
  } catch (error) {
    console.error('Failed to fetch cron jobs:', error);
    return NextResponse.json({ error: 'Failed to fetch cron jobs' }, { status: 500 });
  }
}
