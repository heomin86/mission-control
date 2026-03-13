import { NextRequest, NextResponse } from 'next/server';
import { queryOne, run } from '@/lib/db';
import type { Goal } from '@/lib/types';

// GET /api/goals/[id] - Get a single goal
export async function GET(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const goal = queryOne<Goal>('SELECT * FROM goals WHERE id = ?', [params.id]);

    if (!goal) {
      return NextResponse.json({ error: 'Goal not found' }, { status: 404 });
    }

    return NextResponse.json(goal);
  } catch (error) {
    console.error('Failed to fetch goal:', error);
    return NextResponse.json({ error: 'Failed to fetch goal' }, { status: 500 });
  }
}

// PATCH /api/goals/[id] - Update a goal
export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const existingGoal = queryOne<Goal>('SELECT * FROM goals WHERE id = ?', [params.id]);

    if (!existingGoal) {
      return NextResponse.json({ error: 'Goal not found' }, { status: 404 });
    }

    const body: Partial<Goal> = await request.json();
    const updates: string[] = [];
    const values: unknown[] = [];

    if (body.title !== undefined) {
      updates.push('title = ?');
      values.push(body.title);
    }

    if (body.description !== undefined) {
      updates.push('description = ?');
      values.push(body.description || null);
    }

    if (body.parent_goal_id !== undefined) {
      updates.push('parent_goal_id = ?');
      values.push(body.parent_goal_id || null);
    }

    if (body.status !== undefined) {
      updates.push('status = ?');
      values.push(body.status);
    }

    if (body.deadline !== undefined) {
      updates.push('deadline = ?');
      values.push(body.deadline || null);
    }

    if (body.workspace_id !== undefined) {
      updates.push('workspace_id = ?');
      values.push(body.workspace_id);
    }

    if (updates.length === 0) {
      return NextResponse.json({ error: 'No fields to update' }, { status: 400 });
    }

    updates.push('updated_at = ?');
    values.push(new Date().toISOString());
    values.push(params.id);

    run(
      `UPDATE goals SET ${updates.join(', ')} WHERE id = ?`,
      values
    );

    const goal = queryOne<Goal>('SELECT * FROM goals WHERE id = ?', [params.id]);
    return NextResponse.json(goal);
  } catch (error) {
    console.error('Failed to update goal:', error);
    return NextResponse.json({ error: 'Failed to update goal' }, { status: 500 });
  }
}

// DELETE /api/goals/[id] - Delete a goal
export async function DELETE(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const goal = queryOne<Goal>('SELECT * FROM goals WHERE id = ?', [params.id]);

    if (!goal) {
      return NextResponse.json({ error: 'Goal not found' }, { status: 404 });
    }

    run('DELETE FROM goals WHERE id = ?', [params.id]);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to delete goal:', error);
    return NextResponse.json({ error: 'Failed to delete goal' }, { status: 500 });
  }
}
