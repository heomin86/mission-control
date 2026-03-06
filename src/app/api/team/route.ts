import { NextResponse } from 'next/server';
import { execSync } from 'child_process';
import { queryAll } from '@/lib/db';
import type { Agent } from '@/lib/types';

// GET /api/team - Get team overview
export async function GET() {
  try {
    // Get all agents from DB
    const agents = queryAll<Agent>('SELECT * FROM agents ORDER BY is_master DESC, name ASC');

    const mainAgent = agents.find((a) => a.is_master) || null;
    const subAgents = agents.filter((a) => !a.is_master);

    // Try to get cron jobs
    let cronJobs: Array<{ name: string; schedule: string; model?: string }> = [];
    try {
      const output = execSync('openclaw cron list --json', {
        encoding: 'utf-8',
        timeout: 10000,
        env: { ...process.env, PATH: process.env.PATH || '/usr/local/bin:/usr/bin:/bin' },
      });
      const parsed = JSON.parse(output);
      if (Array.isArray(parsed)) {
        cronJobs = parsed.map((j: Record<string, string>) => ({
          name: j.name || j.title || 'Unnamed',
          schedule: j.schedule || j.cron || '',
          model: j.model,
        }));
      }
    } catch {
      // openclaw not available
    }

    // Get active sessions from DB
    let activeSessions: Array<{ id: string; agent_id: string; status: string; created_at: string }> = [];
    try {
      activeSessions = queryAll<{ id: string; agent_id: string; status: string; created_at: string }>(
        `SELECT os.id, os.agent_id, os.status, os.created_at
         FROM openclaw_sessions os
         WHERE os.status = 'active' AND os.ended_at IS NULL
         ORDER BY os.created_at DESC`
      );
    } catch {
      // Table may not exist yet
    }

    return NextResponse.json({
      mainAgent,
      subAgents,
      cronJobs,
      activeSessions,
      stats: {
        totalAgents: agents.length,
        activeNow: agents.filter((a) => a.status === 'working').length,
        cronJobCount: cronJobs.length,
      },
    });
  } catch (error) {
    console.error('Failed to fetch team data:', error);
    return NextResponse.json({ error: 'Failed to fetch team data' }, { status: 500 });
  }
}
