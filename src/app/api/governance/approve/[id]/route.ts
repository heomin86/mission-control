import { NextRequest, NextResponse } from 'next/server';
import { queryOne, run } from '@/lib/db';
import type { ApprovalRequest } from '@/lib/types';

// POST /api/governance/approve/[id] - Approve or reject a request
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const existing = queryOne<ApprovalRequest>(
      'SELECT * FROM approval_requests WHERE id = ?',
      [params.id]
    );

    if (!existing) {
      return NextResponse.json({ error: 'Approval request not found' }, { status: 404 });
    }

    if (existing.status !== 'pending') {
      return NextResponse.json({ error: 'Request already processed' }, { status: 400 });
    }

    const body = await request.json();
    const status = body.approved ? 'approved' : 'rejected';
    const now = new Date().toISOString();

    run(
      `UPDATE approval_requests SET status = ?, response_details = ?, responded_at = ?, responded_by = ? WHERE id = ?`,
      [status, body.response_details || null, now, body.responded_by || 'human', params.id]
    );

    // Log to audit
    run(
      `INSERT INTO audit_log (id, actor_type, actor_id, action, target_type, target_id, details, workspace_id, created_at)
       VALUES (?, 'human', ?, ?, 'approval_request', ?, ?, 'default', ?)`,
      [
        crypto.randomUUID(),
        body.responded_by || null,
        `approval_${status}`,
        params.id,
        JSON.stringify({ gate_id: existing.gate_id, task_id: existing.task_id }),
        now,
      ]
    );

    const updated = queryOne<ApprovalRequest>('SELECT * FROM approval_requests WHERE id = ?', [params.id]);
    return NextResponse.json(updated);
  } catch (error) {
    console.error('Failed to process approval:', error);
    return NextResponse.json({ error: 'Failed to process approval' }, { status: 500 });
  }
}
