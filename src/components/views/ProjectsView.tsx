'use client';

import { FolderKanban } from 'lucide-react';
import { useMissionControl } from '@/lib/store';
import type { Workspace } from '@/lib/types';

interface ProjectsViewProps {
  workspace: Workspace;
}

export function ProjectsView({ workspace }: ProjectsViewProps) {
  const tasks = useMissionControl((s) => s.tasks);

  const queued = tasks.filter((t) => ['planning', 'inbox'].includes(t.status)).length;
  const inProgress = tasks.filter((t) => ['assigned', 'in_progress', 'testing', 'review'].includes(t.status)).length;
  const done = tasks.filter((t) => t.status === 'done').length;

  return (
    <div className="flex-1 overflow-auto p-6">
      <div className="flex items-center gap-3 mb-6">
        <FolderKanban className="w-6 h-6 text-mc-accent" />
        <h2 className="text-xl font-semibold text-mc-text">Projects</h2>
      </div>

      <div className="border border-mc-border rounded-lg bg-mc-bg-secondary p-4">
        <h3 className="text-lg font-medium text-mc-text mb-3">{workspace.name}</h3>
        <p className="text-sm text-mc-text-secondary mb-4">{workspace.description || 'No description'}</p>

        <div className="flex gap-4">
          <div className="flex-1 rounded-md bg-mc-bg p-3 border border-mc-border">
            <div className="text-2xl font-bold text-mc-text">{queued}</div>
            <div className="text-xs text-mc-text-secondary">Queued</div>
          </div>
          <div className="flex-1 rounded-md bg-mc-bg p-3 border border-mc-border">
            <div className="text-2xl font-bold text-mc-accent">{inProgress}</div>
            <div className="text-xs text-mc-text-secondary">In Progress</div>
          </div>
          <div className="flex-1 rounded-md bg-mc-bg p-3 border border-mc-border">
            <div className="text-2xl font-bold text-green-400">{done}</div>
            <div className="text-xs text-mc-text-secondary">Done</div>
          </div>
        </div>
      </div>
    </div>
  );
}
