'use client';

import { useState, useEffect, useCallback } from 'react';
import { Network, Loader2, Crown, User, Bot, Wifi, WifiOff } from 'lucide-react';
import type { Agent, RoleLevel } from '@/lib/types';

interface AgentNode extends Agent {
  children: AgentNode[];
  budget_spent?: number;
  budget_limit?: number;
}

const roleLevelConfig: Record<RoleLevel, { icon: typeof Crown; color: string; label: string }> = {
  ceo: { icon: Crown, color: 'text-mc-accent-yellow', label: 'CEO' },
  lead: { icon: User, color: 'text-mc-accent', label: 'Lead' },
  worker: { icon: Bot, color: 'text-mc-text-secondary', label: 'Worker' },
};

export function OrgChartView() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchAgents = useCallback(async () => {
    try {
      const res = await fetch('/api/agents');
      if (res.ok) {
        const data = await res.json();
        setAgents(Array.isArray(data) ? data : data.agents || []);
      }
    } catch (err) {
      console.error('Failed to fetch agents:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAgents(); }, [fetchAgents]);

  const buildTree = (agents: Agent[]): AgentNode[] => {
    const map = new Map<string, AgentNode>();
    const roots: AgentNode[] = [];
    agents.forEach(a => map.set(a.id, { ...a, children: [] }));
    agents.forEach(a => {
      const node = map.get(a.id)!;
      if (a.parent_agent_id && map.has(a.parent_agent_id)) {
        map.get(a.parent_agent_id)!.children.push(node);
      } else {
        roots.push(node);
      }
    });
    return roots;
  };

  const handleSetParent = async (agentId: string, parentId: string | null) => {
    try {
      await fetch(`/api/agents/${agentId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ parent_agent_id: parentId }),
      });
      fetchAgents();
    } catch (err) {
      console.error('Failed to update agent parent:', err);
    }
  };

  const handleSetRole = async (agentId: string, roleLevel: RoleLevel) => {
    try {
      await fetch(`/api/agents/${agentId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role_level: roleLevel }),
      });
      fetchAgents();
    } catch (err) {
      console.error('Failed to update agent role:', err);
    }
  };

  const renderNode = (node: AgentNode, depth: number = 0) => {
    const roleConfig = roleLevelConfig[node.role_level || 'worker'];
    const RoleIcon = roleConfig.icon;
    const isActive = node.status === 'working';

    return (
      <div key={node.id}>
        <div
          className={`flex items-center gap-3 p-4 rounded-lg border bg-mc-bg-secondary transition-colors hover:border-mc-accent/30 ${
            depth > 0 ? 'ml-8' : ''
          } ${isActive ? 'border-mc-accent-green/40' : 'border-mc-border'}`}
        >
          {/* Connector line */}
          {depth > 0 && (
            <div className="absolute -ml-12 w-4 h-px bg-mc-border" />
          )}

          {/* Avatar */}
          <div className={`relative w-12 h-12 rounded-full bg-mc-bg-tertiary flex items-center justify-center text-xl flex-shrink-0 ${
            isActive ? 'ring-2 ring-mc-accent-green/50' : ''
          }`}>
            {node.avatar_emoji || '🤖'}
            <span className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-mc-bg-secondary ${
              isActive ? 'bg-mc-accent-green' : 'bg-mc-text-secondary/50'
            }`} />
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-0.5">
              <span className="text-sm font-medium text-mc-text">{node.name}</span>
              <RoleIcon className={`w-3.5 h-3.5 ${roleConfig.color}`} />
              <span className={`text-[10px] px-1.5 py-0.5 rounded ${roleConfig.color} bg-mc-bg-tertiary`}>
                {roleConfig.label}
              </span>
            </div>
            <div className="text-xs text-mc-text-secondary">{node.role}</div>
            {node.model && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-mc-bg-tertiary text-mc-text-secondary mt-1 inline-block">
                {node.model}
              </span>
            )}
          </div>

          {/* Status + Controls */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <span className={`flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full ${
              isActive
                ? 'bg-mc-accent-green/20 text-mc-accent-green'
                : 'bg-mc-bg-tertiary text-mc-text-secondary'
            }`}>
              {isActive ? <Wifi className="w-2.5 h-2.5" /> : <WifiOff className="w-2.5 h-2.5" />}
              {node.status}
            </span>

            {/* Role selector */}
            <select
              value={node.role_level || 'worker'}
              onChange={(e) => handleSetRole(node.id, e.target.value as RoleLevel)}
              className="bg-mc-bg border border-mc-border rounded px-1.5 py-0.5 text-[10px] text-mc-text focus:outline-none focus:border-mc-accent"
            >
              <option value="ceo">CEO</option>
              <option value="lead">Lead</option>
              <option value="worker">Worker</option>
            </select>

            {/* Parent selector */}
            <select
              value={node.parent_agent_id || ''}
              onChange={(e) => handleSetParent(node.id, e.target.value || null)}
              className="bg-mc-bg border border-mc-border rounded px-1.5 py-0.5 text-[10px] text-mc-text focus:outline-none focus:border-mc-accent max-w-[100px]"
            >
              <option value="">No parent</option>
              {agents.filter(a => a.id !== node.id).map(a => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Children */}
        {node.children.length > 0 && (
          <div className="mt-2 space-y-2 relative">
            {depth === 0 && <div className="absolute left-8 top-0 bottom-0 w-px bg-mc-border/50" />}
            {node.children.map(child => renderNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-6 h-6 text-mc-accent animate-spin" />
      </div>
    );
  }

  const tree = buildTree(agents);
  const ceoCount = agents.filter(a => a.role_level === 'ceo').length;
  const leadCount = agents.filter(a => a.role_level === 'lead').length;
  const workerCount = agents.filter(a => !a.role_level || a.role_level === 'worker').length;

  return (
    <div className="flex-1 overflow-auto p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Network className="w-6 h-6 text-mc-accent" />
          <h2 className="text-xl font-semibold text-mc-text">Org Chart</h2>
        </div>
        <div className="flex items-center gap-4 text-xs text-mc-text-secondary">
          <span className="flex items-center gap-1.5">
            <Crown className="w-3.5 h-3.5 text-mc-accent-yellow" />
            {ceoCount} CEO
          </span>
          <span className="flex items-center gap-1.5">
            <User className="w-3.5 h-3.5 text-mc-accent" />
            {leadCount} Leads
          </span>
          <span className="flex items-center gap-1.5">
            <Bot className="w-3.5 h-3.5" />
            {workerCount} Workers
          </span>
        </div>
      </div>

      {/* Org Tree */}
      {tree.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-mc-text-secondary">
          <Network className="w-10 h-10 mb-3 opacity-50" />
          <p className="text-sm">No agents yet</p>
          <p className="text-xs mt-1">Add agents to build your org chart</p>
        </div>
      ) : (
        <div className="space-y-3">
          {tree.map(node => renderNode(node))}
        </div>
      )}
    </div>
  );
}
