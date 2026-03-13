import { NextRequest, NextResponse } from 'next/server';
import { queryOne, run } from '@/lib/db';
import type { CostLog, AgentBudget } from '@/lib/types';

// POST /api/budget/log - Log a cost entry
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    if (!body.cost_usd || body.cost_usd <= 0) {
      return NextResponse.json({ error: 'cost_usd must be positive' }, { status: 400 });
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    run(
      `INSERT INTO cost_logs (id, agent_id, task_id, cost_usd, provider, model, tokens_input, tokens_output, description, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        body.agent_id || null,
        body.task_id || null,
        body.cost_usd,
        body.provider || null,
        body.model || null,
        body.tokens_input || null,
        body.tokens_output || null,
        body.description || null,
        now,
      ]
    );

    // Update agent budget spent_usd if agent_id is provided
    if (body.agent_id) {
      const budget = queryOne<AgentBudget>(
        `SELECT * FROM agent_budgets WHERE agent_id = ? ORDER BY period_start DESC LIMIT 1`,
        [body.agent_id]
      );

      if (budget) {
        const newSpent = budget.spent_usd + body.cost_usd;
        run(
          `UPDATE agent_budgets SET spent_usd = ?, updated_at = ? WHERE id = ?`,
          [newSpent, now, budget.id]
        );

        // Check if budget exceeded and auto-pause is enabled
        if (budget.auto_pause_on_exceed && newSpent >= budget.monthly_limit_usd) {
          run(
            `UPDATE agents SET status = 'offline', updated_at = ? WHERE id = ?`,
            [now, body.agent_id]
          );

          // Log audit entry for auto-pause
          run(
            `INSERT INTO audit_log (id, actor_type, actor_id, action, target_type, target_id, details, workspace_id, created_at)
             VALUES (?, 'system', null, 'agent_auto_paused', 'agent', ?, ?, 'default', ?)`,
            [crypto.randomUUID(), body.agent_id, JSON.stringify({ reason: 'budget_exceeded', spent: newSpent, limit: budget.monthly_limit_usd }), now]
          );
        }
      }
    }

    const costLog = queryOne<CostLog>('SELECT * FROM cost_logs WHERE id = ?', [id]);
    return NextResponse.json(costLog, { status: 201 });
  } catch (error) {
    console.error('Failed to log cost:', error);
    return NextResponse.json({ error: 'Failed to log cost' }, { status: 500 });
  }
}
