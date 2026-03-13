import { NextRequest, NextResponse } from 'next/server';
import { queryAll, queryOne, run } from '@/lib/db';
import type { Goal } from '@/lib/types';

// GET /api/goals - List all goals
export async function GET(request: NextRequest) {
  try {
    const workspaceId = request.nextUrl.searchParams.get('workspace_id');
    
    let goals: Goal[];
    if (workspaceId) {
      goals = queryAll<Goal>(`
        SELECT * FROM goals WHERE workspace_id = ? ORDER BY created_at DESC
      `, [workspaceId]);
    } else {
      goals = queryAll<Goal>(`
        SELECT * FROM goals ORDER BY created_at DESC
      `);
    }
    return NextResponse.json(goals);
  } catch (error) {
    console.error('Failed to fetch goals:', error);
    return NextResponse.json({ error: 'Failed to fetch goals' }, { status: 500 });
  }
}

// POST /api/goals - Create a new goal
export async function POST(request: NextRequest) {
  try {
    const body: Partial<Goal> = await request.json();

    if (!body.title) {
      return NextResponse.json({ error: 'Title is required' }, { status: 400 });
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    run(
      `INSERT INTO goals (id, title, description, parent_goal_id, status, deadline, workspace_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        body.title,
        body.description || null,
        body.parent_goal_id || null,
        body.status || 'active',
        body.deadline || null,
        body.workspace_id || 'default',
        now,
        now,
      ]
    );

    const goal = queryOne<Goal>('SELECT * FROM goals WHERE id = ?', [id]);
    return NextResponse.json(goal, { status: 201 });
  } catch (error) {
    console.error('Failed to create goal:', error);
    return NextResponse.json({ error: 'Failed to create goal' }, { status: 500 });
  }
}
