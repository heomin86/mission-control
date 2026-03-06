import { NextResponse } from 'next/server';
import { execSync } from 'child_process';

interface CronJob {
  name: string;
  schedule: string;
  command?: string;
  model?: string;
  last_run?: string;
  frequency: 'daily' | 'weekly' | 'monthly' | 'custom';
  day_of_week?: number; // 0=Sunday, 1=Monday, etc.
  day_of_month?: number;
}

function parseFrequency(schedule: string): { frequency: CronJob['frequency']; day_of_week?: number; day_of_month?: number } {
  // Common cron patterns
  const parts = schedule.trim().split(/\s+/);
  if (parts.length < 5) return { frequency: 'custom' };

  const [, , dayOfMonth, , dayOfWeek] = parts;

  if (dayOfMonth === '*' && dayOfWeek === '*') {
    return { frequency: 'daily' };
  }
  if (dayOfMonth === '*' && dayOfWeek !== '*') {
    return { frequency: 'weekly', day_of_week: parseInt(dayOfWeek) };
  }
  if (dayOfMonth !== '*' && dayOfWeek === '*') {
    return { frequency: 'monthly', day_of_month: parseInt(dayOfMonth) };
  }
  return { frequency: 'custom' };
}

// GET /api/cron - List cron jobs from openclaw
export async function GET() {
  try {
    let output: string;
    try {
      output = execSync('openclaw cron list --json', {
        encoding: 'utf-8',
        timeout: 10000,
        env: { ...process.env, PATH: process.env.PATH || '/usr/local/bin:/usr/bin:/bin' },
      });
    } catch {
      // If openclaw command fails, return empty list
      return NextResponse.json({ jobs: [], stats: { total: 0, daily: 0, weekly: 0, monthly: 0 } });
    }

    let rawJobs: Array<Record<string, string>>;
    try {
      rawJobs = JSON.parse(output);
    } catch {
      // Try to handle non-JSON output
      return NextResponse.json({ jobs: [], stats: { total: 0, daily: 0, weekly: 0, monthly: 0 } });
    }

    if (!Array.isArray(rawJobs)) {
      rawJobs = [];
    }

    const jobs: CronJob[] = rawJobs.map((job) => {
      const schedule = job.schedule || job.cron || '* * * * *';
      const { frequency, day_of_week, day_of_month } = parseFrequency(schedule);
      return {
        name: job.name || job.title || 'Unnamed',
        schedule,
        command: job.command || job.cmd,
        model: job.model,
        last_run: job.last_run || job.lastRun,
        frequency,
        day_of_week,
        day_of_month,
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
