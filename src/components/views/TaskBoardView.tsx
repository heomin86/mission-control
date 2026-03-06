'use client';

import { AgentsSidebar } from '@/components/AgentsSidebar';
import { MissionQueue } from '@/components/MissionQueue';
import { LiveFeed } from '@/components/LiveFeed';

interface TaskBoardViewProps {
  workspaceId: string;
}

export function TaskBoardView({ workspaceId }: TaskBoardViewProps) {
  return (
    <div className="flex-1 flex overflow-hidden">
      <AgentsSidebar workspaceId={workspaceId} />
      <MissionQueue workspaceId={workspaceId} />
      <LiveFeed />
    </div>
  );
}
