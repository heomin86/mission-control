'use client';

import { useState, useEffect, useCallback } from 'react';
import { Users, Loader2, Zap, Clock, Bot, Crown, Wifi, WifiOff } from 'lucide-react';
import type { Agent } from '@/lib/types';

interface TeamData {
  mainAgent: Agent | null;
  subAgents: Agent[];
  cronJobs: Array<{ name: string; schedule: string; model?: string }>;
  activeSessions: Array<{ id: string; agent_id: string; status: string; created_at: string }>;
  stats: { totalAgents: number; activeNow: number; cronJobCount: number };
}

export function TeamView() {
  const [data, setData] = useState<TeamData | null>(null);
  const [loading, setLoading] = useState(true);
  const [missionStatement, setMissionStatement] = useState(
    'Orchestrating AI agents to build, ship, and iterate faster than any human team.'
  );
  const [editingMission, setEditingMission] = useState(false);
  const [missionDraft, setMissionDraft] = useState('');

  const fetchTeam = useCallback(async () => {
    try {
      const res = await fetch('/api/team');
      if (res.ok) setData(await res.json());
    } catch (err) {
      console.error('Failed to fetch team:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchTeam(); }, [fetchTeam]);

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-6 h-6 text-mc-accent animate-spin" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex-1 flex items-center justify-center text-mc-text-secondary text-sm">
        Failed to load team data
      </div>
    );
  }

  const { mainAgent, subAgents, cronJobs, activeSessions, stats } = data;

  const isAgentActive = (agentId: string) =>
    activeSessions.some((s) => s.agent_id === agentId);

  return (
    <div className="flex-1 overflow-auto p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Users className="w-6 h-6 text-mc-accent" />
          <h2 className="text-xl font-semibold text-mc-text">Team</h2>
        </div>
        <div className="flex items-center gap-4 text-xs text-mc-text-secondary">
          <span className="flex items-center gap-1.5">
            <Bot className="w-3.5 h-3.5" />
            {stats.totalAgents} agents
          </span>
          <span className="flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5 text-mc-accent-green" />
            {stats.activeNow} active
          </span>
          <span className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            {stats.cronJobCount} cron jobs
          </span>
        </div>
      </div>

      {/* Main Agent Card */}
      {mainAgent && (
        <div className="mb-6 p-5 rounded-lg border border-mc-accent/30 bg-gradient-to-br from-mc-bg-secondary to-mc-accent/5">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-full bg-mc-accent/20 flex items-center justify-center text-2xl border-2 border-mc-accent/50">
              {mainAgent.avatar_emoji || '🌙'}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-lg font-semibold text-mc-text">{mainAgent.name}</span>
                <Crown className="w-4 h-4 text-mc-accent-yellow" />
                <span className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full ${
                  mainAgent.status === 'working'
                    ? 'bg-mc-accent-green/20 text-mc-accent-green'
                    : 'bg-mc-bg-tertiary text-mc-text-secondary'
                }`}>
                  {mainAgent.status === 'working' ? <Wifi className="w-2.5 h-2.5" /> : <WifiOff className="w-2.5 h-2.5" />}
                  {mainAgent.status}
                </span>
              </div>
              <p className="text-sm text-mc-text-secondary mb-1">{mainAgent.role}</p>
              {mainAgent.model && (
                <span className="text-[10px] px-2 py-0.5 rounded bg-mc-bg-tertiary text-mc-text-secondary">
                  {mainAgent.model}
                </span>
              )}
            </div>
          </div>

          {/* Mission Statement */}
          <div className="mt-4 pt-4 border-t border-mc-border/50">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-xs font-medium text-mc-text-secondary uppercase tracking-wider">Mission Statement</span>
              <button
                onClick={() => {
                  if (editingMission) {
                    setMissionStatement(missionDraft);
                    setEditingMission(false);
                  } else {
                    setMissionDraft(missionStatement);
                    setEditingMission(true);
                  }
                }}
                className="text-[10px] text-mc-accent hover:text-mc-accent/80"
              >
                {editingMission ? 'Save' : 'Edit'}
              </button>
              {editingMission && (
                <button
                  onClick={() => setEditingMission(false)}
                  className="text-[10px] text-mc-text-secondary hover:text-mc-text"
                >
                  Cancel
                </button>
              )}
            </div>
            {editingMission ? (
              <textarea
                value={missionDraft}
                onChange={(e) => setMissionDraft(e.target.value)}
                className="w-full bg-mc-bg border border-mc-border rounded-md p-2 text-sm text-mc-text resize-none focus:outline-none focus:border-mc-accent"
                rows={2}
              />
            ) : (
              <p className="text-sm text-mc-text italic">&ldquo;{missionStatement}&rdquo;</p>
            )}
          </div>
        </div>
      )}

      {/* Sub-Agents Grid */}
      {subAgents.length > 0 && (
        <div className="mb-6">
          <h3 className="text-sm font-medium text-mc-text-secondary mb-3 uppercase tracking-wider">
            Sub-Agents ({subAgents.length})
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {subAgents.map((agent) => {
              const active = isAgentActive(agent.id) || agent.status === 'working';
              return (
                <div
                  key={agent.id}
                  className={`p-4 rounded-lg border bg-mc-bg-secondary transition-colors ${
                    active ? 'border-mc-accent-green/50' : 'border-mc-border'
                  }`}
                >
                  <div className="flex items-center gap-3 mb-2">
                    <div className={`relative w-10 h-10 rounded-full bg-mc-bg-tertiary flex items-center justify-center text-lg ${
                      active ? 'ring-2 ring-mc-accent-green/50' : ''
                    }`}>
                      {agent.avatar_emoji || '🤖'}
                      <span className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-mc-bg-secondary ${
                        active ? 'bg-mc-accent-green' : 'bg-mc-text-secondary/50'
                      }`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-mc-text truncate">{agent.name}</div>
                      <div className="text-xs text-mc-text-secondary truncate">{agent.role || 'Agent'}</div>
                    </div>
                  </div>
                  {agent.model && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-mc-bg-tertiary text-mc-text-secondary">
                      {agent.model}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Cron Jobs */}
      {cronJobs.length > 0 && (
        <div className="mb-6">
          <h3 className="text-sm font-medium text-mc-text-secondary mb-3 uppercase tracking-wider">
            Cron Job Assignments ({cronJobs.length})
          </h3>
          <div className="space-y-2">
            {cronJobs.map((job, idx) => (
              <div key={idx} className="flex items-center gap-3 p-3 rounded-lg border border-mc-border bg-mc-bg-secondary">
                <Clock className="w-4 h-4 text-mc-accent-purple flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-mc-text truncate">{job.name}</div>
                  <div className="text-xs text-mc-text-secondary font-mono">{job.schedule}</div>
                </div>
                {job.model && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-mc-bg-tertiary text-mc-text-secondary flex-shrink-0">
                    {job.model}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Active Sessions */}
      {activeSessions.length > 0 && (
        <div>
          <h3 className="text-sm font-medium text-mc-text-secondary mb-3 uppercase tracking-wider">
            Active Sessions ({activeSessions.length})
          </h3>
          <div className="space-y-2">
            {activeSessions.map((session) => (
              <div key={session.id} className="flex items-center gap-3 p-3 rounded-lg border border-mc-accent-green/30 bg-mc-accent-green/5">
                <span className="w-2 h-2 rounded-full bg-mc-accent-green animate-pulse-soft" />
                <div className="flex-1 min-w-0">
                  <div className="text-sm text-mc-text font-mono truncate">{session.id.slice(0, 12)}...</div>
                  <div className="text-xs text-mc-text-secondary">
                    Started {new Date(session.created_at).toLocaleString()}
                  </div>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-mc-accent-green/20 text-mc-accent-green">
                  {session.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
