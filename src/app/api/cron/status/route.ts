import { NextRequest, NextResponse } from 'next/server';
import { readdirSync, readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { execSync } from 'child_process';
import { homedir } from 'os';

const RUNS_DIR = join(homedir(), '.openclaw', 'cron', 'runs');

interface RunEntry {
  ts: number;
  jobId: string;
  action: string;
  status: string;
  summary?: string;
  error?: string;
  sessionId?: string;
  runAtMs?: number;
  durationMs?: number;
  nextRunAtMs?: number;
  deliveryStatus?: string;
  delivered?: boolean;
  model?: string;
  provider?: string;
  usage?: { input_tokens?: number; output_tokens?: number; total_tokens?: number };
}

interface CronRun {
  id: string;
  cron_id: string;
  cron_name: string;
  status: string;
  started_at: string;
  completed_at?: string;
  duration_ms?: number;
  error_message?: string;
  output_preview?: string;
}

interface CronStat {
  cron_id: string;
  cron_name: string;
  total_runs: number;
  success_count: number;
  fail_count: number;
  avg_duration_ms: number | null;
  last_run_at: string;
}

// Load job name mapping from openclaw cron list
function getJobNames(): Record<string, string> {
  try {
    const OPENCLAW_PATH = [
      join(homedir(), '.local', 'nodejs', 'bin'),
      '/opt/homebrew/bin',
      '/usr/local/bin',
      '/usr/bin',
      '/bin',
    ].join(':');

    const output = execSync('openclaw cron list --json', {
      encoding: 'utf-8',
      timeout: 10000,
      env: { ...process.env, PATH: OPENCLAW_PATH + ':' + (process.env.PATH || '') },
    });

    const parsed = JSON.parse(output);
    const jobs = Array.isArray(parsed) ? parsed : (parsed.jobs || []);
    const map: Record<string, string> = {};
    for (const job of jobs) {
      map[job.id] = job.name || job.id;
    }
    return map;
  } catch {
    return {};
  }
}

// Parse JSONL run files from OpenClaw cron/runs/
function loadRuns(cronId?: string, limit = 50): { runs: CronRun[]; stats: CronStat[] } {
  if (!existsSync(RUNS_DIR)) {
    return { runs: [], stats: [] };
  }

  const jobNames = getJobNames();
  const allEntries: RunEntry[] = [];

  try {
    const files = readdirSync(RUNS_DIR).filter((f) => f.endsWith('.jsonl'));

    for (const file of files) {
      const jobId = file.replace('.jsonl', '');

      // If filtering by cronId, skip other files
      if (cronId && jobId !== cronId) continue;

      try {
        const content = readFileSync(join(RUNS_DIR, file), 'utf-8');
        const lines = content.trim().split('\n').filter(Boolean);

        for (const line of lines) {
          try {
            const entry = JSON.parse(line) as RunEntry;
            if (entry.action === 'finished') {
              allEntries.push(entry);
            }
          } catch {
            // Skip malformed lines
          }
        }
      } catch {
        // Skip unreadable files
      }
    }
  } catch {
    return { runs: [], stats: [] };
  }

  // Sort by timestamp descending
  allEntries.sort((a, b) => b.ts - a.ts);

  // Convert to CronRun format
  const runs: CronRun[] = allEntries.slice(0, limit).map((entry) => {
    const startedAt = entry.runAtMs
      ? new Date(entry.runAtMs).toISOString()
      : new Date(entry.ts - (entry.durationMs || 0)).toISOString();
    const completedAt = new Date(entry.ts).toISOString();

    return {
      id: entry.sessionId || `${entry.jobId}-${entry.ts}`,
      cron_id: entry.jobId,
      cron_name: jobNames[entry.jobId] || entry.jobId,
      status: entry.status === 'ok' ? 'completed' : 'failed',
      started_at: startedAt,
      completed_at: completedAt,
      duration_ms: entry.durationMs,
      error_message: entry.error || undefined,
      output_preview: entry.summary?.substring(0, 500) || undefined,
    };
  });

  // Aggregate stats per cron job
  const statsMap = new Map<string, {
    total: number;
    success: number;
    fail: number;
    durations: number[];
    lastTs: number;
  }>();

  for (const entry of allEntries) {
    const existing = statsMap.get(entry.jobId) || {
      total: 0, success: 0, fail: 0, durations: [], lastTs: 0,
    };

    existing.total++;
    if (entry.status === 'ok') {
      existing.success++;
    } else {
      existing.fail++;
    }
    if (entry.durationMs) {
      existing.durations.push(entry.durationMs);
    }
    if (entry.ts > existing.lastTs) {
      existing.lastTs = entry.ts;
    }

    statsMap.set(entry.jobId, existing);
  }

  const stats: CronStat[] = Array.from(statsMap.entries()).map(([jobId, data]) => ({
    cron_id: jobId,
    cron_name: jobNames[jobId] || jobId,
    total_runs: data.total,
    success_count: data.success,
    fail_count: data.fail,
    avg_duration_ms: data.durations.length > 0
      ? Math.round(data.durations.reduce((a, b) => a + b, 0) / data.durations.length)
      : null,
    last_run_at: new Date(data.lastTs).toISOString(),
  }));

  return { runs, stats };
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const limit = parseInt(searchParams.get('limit') || '50');
  const cron_id = searchParams.get('cron_id') || undefined;

  try {
    const { runs, stats } = loadRuns(cron_id, limit);
    return NextResponse.json({ runs, stats });
  } catch (error) {
    console.error('Failed to load cron runs:', error);
    return NextResponse.json({ runs: [], stats: [] });
  }
}
