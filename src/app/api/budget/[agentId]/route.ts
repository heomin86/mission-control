import { NextRequest, NextResponse } from 'next/server';
import { queryAll, queryOne } from '@/lib/db';
import type { AgentBudget, CostLog } from '@/lib/types';

// GET /api/budget/[agentId] - Get agent budget + recent cost logs
export async function GET(
  _request: NextRequest,
  { params }: { params: { agentId: string } }
) {
  try {
    const budget = queryOne<AgentBudget>(
      `SELECT * FROM agent_budgets WHERE agent_id = ? ORDER BY period_start DESC LIMIT 1`,
      [params.agentId]
    );

    const costLogs = queryAll<CostLog>(
      `SELECT * FROM cost_logs WHERE agent_id = ? ORDER BY created_at DESC LIMIT 20`,
      [params.agentId]
    );

    const spentPercentage = budget && budget.monthly_limit_usd > 0
      ? Math.round((budget.spent_usd / budget.monthly_limit_usd) * 1000) / 10
      : 0;

    return NextResponse.json({
      budget,
      cost_logs: costLogs,
      spent_percentage: spentPercentage,
    });
  } catch (error) {
    console.error('Failed to fetch agent budget:', error);
    return NextResponse.json({ error: 'Failed to fetch agent budget' }, { status: 500 });
  }
}
