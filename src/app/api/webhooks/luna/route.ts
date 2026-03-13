import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { v4 as uuidv4 } from 'uuid';

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { cron_id, cron_name, event, output, error } = body;
  const db = getDb();
  const io = (global as any)._socketIo;
  const now = new Date().toISOString();

  if (event === 'start') {
    const id = uuidv4();
    db.prepare(`
      INSERT INTO cron_runs (id, cron_id, cron_name, status, started_at)
      VALUES (?, ?, ?, 'running', ?)
    `).run(id, cron_id, cron_name, now);

    io?.emit('cron:event', { type: 'start', cron_id, cron_name, run_id: id, timestamp: now });
    return NextResponse.json({ ok: true, run_id: id });
  }

  if (event === 'complete' || event === 'failed') {
    const run = db.prepare(`
      SELECT * FROM cron_runs WHERE cron_id = ? AND status = 'running' ORDER BY started_at DESC LIMIT 1
    `).get(cron_id) as any;

    if (run) {
      const duration = Date.now() - new Date(run.started_at).getTime();
      db.prepare(`
        UPDATE cron_runs
        SET status = ?, completed_at = ?, duration_ms = ?, output_preview = ?, error_message = ?
        WHERE id = ?
      `).run(
        event === 'complete' ? 'completed' : 'failed',
        now,
        duration,
        output?.substring(0, 500) || null,
        error || null,
        run.id
      );

      io?.emit('cron:event', {
        type: event,
        cron_id,
        cron_name,
        run_id: run.id,
        duration_ms: duration,
        timestamp: now,
        error: error || null,
      });
    }
  }

  return NextResponse.json({ ok: true });
}
