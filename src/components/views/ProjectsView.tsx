'use client';

import { FolderKanban, AlertTriangle, CheckCircle2, Clock, TrendingUp } from 'lucide-react';
import { useMissionControl } from '@/lib/store';
import type { Workspace, Task, TaskStatus } from '@/lib/types';

interface ProjectsViewProps {
  workspace: Workspace;
}

const STATUS_ORDER: TaskStatus[] = ['planning', 'inbox', 'assigned', 'in_progress', 'testing', 'review', 'done'];

const STATUS_COLORS: Record<TaskStatus, string> = {
  planning: 'bg-mc-text-secondary',
  inbox: 'bg-mc-accent-pink',
  assigned: 'bg-mc-accent-yellow',
  in_progress: 'bg-mc-accent',
  testing: 'bg-mc-accent-purple',
  review: 'bg-mc-accent-purple',
  done: 'bg-mc-accent-green',
};

const STATUS_LABELS: Record<TaskStatus, string> = {
  planning: 'Planning',
  inbox: 'Inbox',
  assigned: 'Assigned',
  in_progress: 'In Progress',
  testing: 'Testing',
  review: 'Review',
  done: 'Done',
};

function getHealthStatus(tasks: Task[]): { label: string; color: string; icon: typeof CheckCircle2 } {
  if (tasks.length === 0) return { label: 'No Tasks', color: 'text-mc-text-secondary', icon: Clock };

  const now = Date.now();
  const stuckTasks = tasks.filter((t) => {
    if (t.status === 'done' || t.status === 'planning') return false;
    const updatedAt = new Date(t.updated_at).getTime();
    const hoursSinceUpdate = (now - updatedAt) / (1000 * 60 * 60);
    return hoursSinceUpdate > 48;
  });

  if (stuckTasks.length > 2) return { label: 'Needs Attention', color: 'text-mc-accent-red', icon: AlertTriangle };
  if (stuckTasks.length > 0) return { label: 'Warning', color: 'text-mc-accent-yellow', icon: AlertTriangle };
  return { label: 'Healthy', color: 'text-mc-accent-green', icon: CheckCircle2 };
}

export function ProjectsView({ workspace }: ProjectsViewProps) {
  const tasks = useMissionControl((s) => s.tasks);

  const statusCounts = STATUS_ORDER.reduce((acc, status) => {
    acc[status] = tasks.filter((t) => t.status === status).length;
    return acc;
  }, {} as Record<TaskStatus, number>);

  const total = tasks.length;
  const doneCount = statusCounts.done;
  const inProgressCount = tasks.filter((t) => ['assigned', 'in_progress', 'testing', 'review'].includes(t.status)).length;
  const queuedCount = tasks.filter((t) => ['planning', 'inbox'].includes(t.status)).length;
  const progressPercent = total > 0 ? Math.round((doneCount / total) * 100) : 0;

  const health = getHealthStatus(tasks);
  const HealthIcon = health.icon;

  const recentTasks = [...tasks]
    .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())
    .slice(0, 8);

  return (
    <div className="flex-1 overflow-auto p-6">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <FolderKanban className="w-6 h-6 text-mc-accent" />
        <h2 className="text-xl font-semibold text-mc-text">Projects</h2>
      </div>

      {/* Project Card */}
      <div className="border border-mc-border rounded-lg bg-mc-bg-secondary p-5 mb-6">
        <div className="flex items-start justify-between mb-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-lg">{workspace.icon || '📁'}</span>
              <h3 className="text-lg font-medium text-mc-text">{workspace.name}</h3>
            </div>
            <p className="text-sm text-mc-text-secondary">{workspace.description || 'No description'}</p>
          </div>
          <div className={`flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border ${
            health.label === 'Healthy' ? 'border-mc-accent-green/30 bg-mc-accent-green/10' :
            health.label === 'Warning' ? 'border-mc-accent-yellow/30 bg-mc-accent-yellow/10' :
            health.label === 'Needs Attention' ? 'border-mc-accent-red/30 bg-mc-accent-red/10' :
            'border-mc-border bg-mc-bg-tertiary'
          }`}>
            <HealthIcon className={`w-3.5 h-3.5 ${health.color}`} />
            <span className={health.color}>{health.label}</span>
          </div>
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-4 gap-3 mb-5">
          <div className="rounded-md bg-mc-bg p-3 border border-mc-border">
            <div className="text-2xl font-bold text-mc-text">{total}</div>
            <div className="text-xs text-mc-text-secondary">Total</div>
          </div>
          <div className="rounded-md bg-mc-bg p-3 border border-mc-border">
            <div className="text-2xl font-bold text-mc-text-secondary">{queuedCount}</div>
            <div className="text-xs text-mc-text-secondary">Queued</div>
          </div>
          <div className="rounded-md bg-mc-bg p-3 border border-mc-border">
            <div className="text-2xl font-bold text-mc-accent">{inProgressCount}</div>
            <div className="text-xs text-mc-text-secondary">In Progress</div>
          </div>
          <div className="rounded-md bg-mc-bg p-3 border border-mc-border">
            <div className="text-2xl font-bold text-mc-accent-green">{doneCount}</div>
            <div className="text-xs text-mc-text-secondary">Done</div>
          </div>
        </div>

        {/* Progress bar */}
        <div className="mb-2">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs text-mc-text-secondary flex items-center gap-1">
              <TrendingUp className="w-3 h-3" />
              Overall Progress
            </span>
            <span className="text-xs font-medium text-mc-text">{progressPercent}%</span>
          </div>
          <div className="w-full h-2 bg-mc-bg rounded-full overflow-hidden">
            <div
              className="h-full bg-mc-accent-green rounded-full transition-all duration-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Status breakdown bar */}
        {total > 0 && (
          <div className="mt-4">
            <div className="text-xs text-mc-text-secondary mb-2">Task Breakdown</div>
            <div className="flex h-3 rounded-full overflow-hidden bg-mc-bg">
              {STATUS_ORDER.map((status) => {
                const count = statusCounts[status];
                if (count === 0) return null;
                const widthPercent = (count / total) * 100;
                return (
                  <div
                    key={status}
                    className={`${STATUS_COLORS[status]} transition-all duration-500`}
                    style={{ width: `${widthPercent}%` }}
                    title={`${STATUS_LABELS[status]}: ${count}`}
                  />
                );
              })}
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2">
              {STATUS_ORDER.map((status) => {
                const count = statusCounts[status];
                if (count === 0) return null;
                return (
                  <span key={status} className="flex items-center gap-1 text-[10px] text-mc-text-secondary">
                    <span className={`w-2 h-2 rounded-full ${STATUS_COLORS[status]}`} />
                    {STATUS_LABELS[status]} ({count})
                  </span>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Recent Tasks */}
      {recentTasks.length > 0 && (
        <div>
          <h3 className="text-sm font-medium text-mc-text-secondary mb-3 uppercase tracking-wider">
            Recent Tasks
          </h3>
          <div className="space-y-2">
            {recentTasks.map((task) => (
              <div
                key={task.id}
                className="flex items-center gap-3 p-3 rounded-lg border border-mc-border bg-mc-bg-secondary"
              >
                <span className={`w-2 h-2 rounded-full flex-shrink-0 ${STATUS_COLORS[task.status]}`} />
                <div className="flex-1 min-w-0">
                  <div className="text-sm text-mc-text truncate">{task.title}</div>
                  {task.assigned_agent && (
                    <div className="text-[10px] text-mc-text-secondary mt-0.5">
                      {task.assigned_agent.avatar_emoji} {task.assigned_agent.name}
                    </div>
                  )}
                </div>
                <span className={`text-[10px] px-2 py-0.5 rounded-full ${
                  task.status === 'done' ? 'bg-mc-accent-green/20 text-mc-accent-green' :
                  task.status === 'in_progress' ? 'bg-mc-accent/20 text-mc-accent' :
                  'bg-mc-bg-tertiary text-mc-text-secondary'
                }`}>
                  {STATUS_LABELS[task.status]}
                </span>
                <span className={`text-[10px] px-1.5 py-0.5 rounded ${
                  task.priority === 'urgent' ? 'bg-mc-accent-red/20 text-mc-accent-red' :
                  task.priority === 'high' ? 'bg-mc-accent-yellow/20 text-mc-accent-yellow' :
                  'text-mc-text-secondary'
                }`}>
                  {task.priority !== 'normal' && task.priority !== 'low' ? task.priority : ''}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
