import { NextRequest, NextResponse } from 'next/server';
import { queryOne, run } from '@/lib/db';
import type { AgentBudget, GovernanceGate } from '@/lib/types';

// POST /api/governance/check-dispatch - Pre-dispatch check
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { agent_id, task_id, estimated_cost_usd } = body;

    if (!agent_id) {
      return NextResponse.json({ error: 'agent_id is required' }, { status: 400 });
    }

    // Check agent status
    const agent = queryOne<{ id: string; status: string; name: string }>(
      'SELECT id, status, name FROM agents WHERE id = ?',
      [agent_id]
    );

    if (!agent) {
      return NextResponse.json({ allowed: false, reason: 'Agent not found' });
    }

    if (agent.status === 'offline') {
      return NextResponse.json({ allowed: false, reason: 'Agent is offline (possibly budget-paused)' });
    }

    // Check budget
    const budget = queryOne<AgentBudget>(
      'SELECT * FROM agent_budgets WHERE agent_id = ? ORDER BY period_start DESC LIMIT 1',
      [agent_id]
    );

    let budgetState = 'no_budget';
    if (budget) {
      const projectedSpent = budget.spent_usd + (estimated_cost_usd || 0);
      if (projectedSpent >= budget.monthly_limit_usd) {
        budgetState = 'exceeded';
      } else if (projectedSpent >= budget.monthly_limit_usd * 0.9) {
        budgetState = 'warning';
      } else {
        budgetState = 'ok';
      }
    }

    // Check governance gate for dispatch
    const gate = queryOne<GovernanceGate>(
      "SELECT * FROM governance_gates WHERE gate_type = 'dispatch' AND workspace_id = 'default'",
      []
    );

    let governanceState = 'no_gate';
    if (gate) {
      if (!gate.requires_approval) {
        governanceState = 'approved';
      } else if (estimated_cost_usd && estimated_cost_usd <= gate.auto_approve_under_usd) {
        governanceState = 'auto_approved';
      } else {
        governanceState = 'requires_approval';

        // Create approval request
        const requestId = crypto.randomUUID();
        run(
          `INSERT INTO approval_requests (id, gate_id, requestor_agent_id, task_id, status, request_details, created_at)
           VALUES (?, ?, ?, ?, 'pending', ?, ?)`,
          [
            requestId,
            gate.id,
            agent_id,
            task_id || null,
            JSON.stringify({ estimated_cost_usd, agent_name: agent.name }),
            new Date().toISOString(),
          ]
        );
      }
    }

    const allowed = budgetState !== 'exceeded' && governanceState !== 'requires_approval';

    return NextResponse.json({
      allowed,
      agent_name: agent.name,
      budget_state: budgetState,
      governance_state: governanceState,
      budget: budget ? {
        limit: budget.monthly_limit_usd,
        spent: budget.spent_usd,
        remaining: budget.monthly_limit_usd - budget.spent_usd,
      } : null,
    });
  } catch (error) {
    console.error('Failed to check dispatch:', error);
    return NextResponse.json({ error: 'Failed to check dispatch' }, { status: 500 });
  }
}
