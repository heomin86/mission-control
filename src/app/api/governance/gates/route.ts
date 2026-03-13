import { NextRequest, NextResponse } from 'next/server';
import { queryAll, queryOne, run } from '@/lib/db';
import type { GovernanceGate } from '@/lib/types';

// GET /api/governance/gates - List all governance gates
export async function GET(request: NextRequest) {
  try {
    const workspaceId = request.nextUrl.searchParams.get('workspace_id');

    const gates = queryAll<GovernanceGate>(
      `SELECT * FROM governance_gates ${workspaceId ? 'WHERE workspace_id = ?' : ''} ORDER BY gate_type`,
      workspaceId ? [workspaceId] : []
    );

    return NextResponse.json(gates);
  } catch (error) {
    console.error('Failed to fetch governance gates:', error);
    return NextResponse.json({ error: 'Failed to fetch governance gates' }, { status: 500 });
  }
}

// POST /api/governance/gates - Create a governance gate
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    if (!body.gate_type) {
      return NextResponse.json({ error: 'gate_type is required' }, { status: 400 });
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    run(
      `INSERT INTO governance_gates (id, gate_type, requires_approval, auto_approve_under_usd, approver_agent_id, workspace_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        body.gate_type,
        body.requires_approval ?? 1,
        body.auto_approve_under_usd ?? 5.0,
        body.approver_agent_id || null,
        body.workspace_id || 'default',
        now,
      ]
    );

    const gate = queryOne<GovernanceGate>('SELECT * FROM governance_gates WHERE id = ?', [id]);
    return NextResponse.json(gate, { status: 201 });
  } catch (error) {
    console.error('Failed to create governance gate:', error);
    return NextResponse.json({ error: 'Failed to create governance gate' }, { status: 500 });
  }
}
