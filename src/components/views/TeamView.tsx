'use client';

import { Users, Zap, ZapOff } from 'lucide-react';
import { useMissionControl } from '@/lib/store';

export function TeamView() {
  const agents = useMissionControl((s) => s.agents);

  return (
    <div className="flex-1 overflow-auto p-6">
      <div className="flex items-center gap-3 mb-6">
        <Users className="w-6 h-6 text-mc-accent" />
        <h2 className="text-xl font-semibold text-mc-text">Team</h2>
        <span className="text-xs text-mc-text-secondary">{agents.length} agent{agents.length !== 1 ? 's' : ''}</span>
      </div>

      {agents.length === 0 ? (
        <p className="text-sm text-mc-text-secondary">No agents registered yet.</p>
      ) : (
        <div className="grid gap-3">
          {agents.map((agent) => (
            <div
              key={agent.id}
              className="flex items-center gap-3 p-3 rounded-lg border border-mc-border bg-mc-bg-secondary"
            >
              <div className="w-8 h-8 rounded-full bg-mc-accent/20 flex items-center justify-center text-mc-accent text-sm font-medium">
                {agent.name.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-mc-text truncate">{agent.name}</div>
                <div className="text-xs text-mc-text-secondary truncate">{agent.role || 'Agent'}</div>
              </div>
              {agent.status === 'working' ? (
                <Zap className="w-4 h-4 text-green-400" />
              ) : (
                <ZapOff className="w-4 h-4 text-mc-text-secondary" />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
