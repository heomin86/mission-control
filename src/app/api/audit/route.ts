import { NextRequest, NextResponse } from 'next/server';
import { queryAll } from '@/lib/db';
import type { AuditLog } from '@/lib/types';

// GET /api/audit - Get audit log with pagination
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = Math.min(parseInt(searchParams.get('limit') || '50', 10), 100);
    const offset = (page - 1) * limit;
    const actorType = searchParams.get('actor_type');
    const action = searchParams.get('action');
    const workspaceId = searchParams.get('workspace_id');

    const conditions: string[] = [];
    const values: unknown[] = [];

    if (actorType) {
      conditions.push('al.actor_type = ?');
      values.push(actorType);
    }

    if (action) {
      conditions.push('al.action LIKE ?');
      values.push(`%${action}%`);
    }

    if (workspaceId) {
      conditions.push('al.workspace_id = ?');
      values.push(workspaceId);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const logs = queryAll<AuditLog & { actor_name?: string }>(
      `SELECT al.*, a.name as actor_name
       FROM audit_log al
       LEFT JOIN agents a ON a.id = al.actor_id
       ${whereClause}
       ORDER BY al.created_at DESC
       LIMIT ? OFFSET ?`,
      [...values, limit, offset]
    );

    const countResult = queryAll<{ count: number }>(
      `SELECT COUNT(*) as count FROM audit_log al ${whereClause}`,
      values
    );

    const total = countResult[0]?.count || 0;

    return NextResponse.json({
      logs,
      pagination: {
        page,
        limit,
        total,
        total_pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Failed to fetch audit log:', error);
    return NextResponse.json({ error: 'Failed to fetch audit log' }, { status: 500 });
  }
}
