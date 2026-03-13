import { NextRequest, NextResponse } from 'next/server';
import { queryAll, queryOne, run } from '@/lib/db';
import type { AgentBudget } from '@/lib/types';

// GET /api/budget - Overview of all agent budgets
export async function GET(request: NextRequest) {
  try {
    const workspaceId = request.nextUrl.searchParams.get('workspace_id');

    const budgets = queryAll<AgentBudget & { agent_name: string; agent_emoji: string; spent_percentage: number }>(
      `SELECT 
        ab.*, 
        a.name as agent_name, 
        a.avatar_emoji as agent_emoji,
        CASE WHEN ab.monthly_limit_usd > 0 
          THEN ROUND((ab.spent_usd / ab.monthly_limit_usd) * 100, 1) 
          ELSE 0 
        END as spent_percentage
       FROM agent_budgets ab
       JOIN agents a ON a.id = ab.agent_id
       ${workspaceId ? 'WHERE a.workspace_id = ?' : ''}
       ORDER BY ab.spent_usd DESC`,
      workspaceId ? [workspaceId] : []
    );

    const totalBudget = budgets.reduce((sum, b) => sum + b.monthly_limit_usd, 0);
    const totalSpent = budgets.reduce((sum, b) => sum + b.spent_usd, 0);

    return NextResponse.json({
      budgets,
      summary: {
        total_budget_usd: totalBudget,
        total_spent_usd: totalSpent,
        spent_percentage: totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 1000) / 10 : 0,
        agent_count: budgets.length,
      },
    });
  } catch (error) {
    console.error('Failed to fetch budgets:', error);
    return NextResponse.json({ error: 'Failed to fetch budgets' }, { status: 500 });
  }
}

// POST /api/budget - Create or update agent budget
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    if (!body.agent_id) {
      return NextResponse.json({ error: 'agent_id is required' }, { status: 400 });
    }

    const now = new Date();
    const periodStart = body.period_start || new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    const periodEnd = body.period_end || new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString();

    // Check if budget exists for this agent in current period
    const existing = queryOne<AgentBudget>(
      `SELECT * FROM agent_budgets WHERE agent_id = ? AND period_start = ?`,
      [body.agent_id, periodStart]
    );

    if (existing) {
      run(
        `UPDATE agent_budgets SET monthly_limit_usd = ?, auto_pause_on_exceed = ?, updated_at = ? WHERE id = ?`,
        [body.monthly_limit_usd ?? existing.monthly_limit_usd, body.auto_pause_on_exceed ?? 1, now.toISOString(), existing.id]
      );
      const updated = queryOne<AgentBudget>('SELECT * FROM agent_budgets WHERE id = ?', [existing.id]);
      return NextResponse.json(updated);
    } else {
      const id = crypto.randomUUID();
      run(
        `INSERT INTO agent_budgets (id, agent_id, monthly_limit_usd, spent_usd, period_start, period_end, auto_pause_on_exceed, created_at, updated_at)
         VALUES (?, ?, ?, 0, ?, ?, ?, ?, ?)`,
        [id, body.agent_id, body.monthly_limit_usd ?? 100, periodStart, periodEnd, body.auto_pause_on_exceed ?? 1, now.toISOString(), now.toISOString()]
      );
      const budget = queryOne<AgentBudget>('SELECT * FROM agent_budgets WHERE id = ?', [id]);
      return NextResponse.json(budget, { status: 201 });
    }
  } catch (error) {
    console.error('Failed to create/update budget:', error);
    return NextResponse.json({ error: 'Failed to create/update budget' }, { status: 500 });
  }
}
