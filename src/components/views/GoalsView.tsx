'use client';

import { useState, useEffect, useCallback } from 'react';
import { Target, Loader2, Plus, ChevronRight, ChevronDown, X, Check } from 'lucide-react';
import type { Goal, GoalStatus } from '@/lib/types';

const statusColors: Record<GoalStatus, { bg: string; text: string; label: string }> = {
  active: { bg: 'bg-mc-accent-green/20', text: 'text-mc-accent-green', label: 'Active' },
  achieved: { bg: 'bg-mc-accent/20', text: 'text-mc-accent', label: 'Achieved' },
  paused: { bg: 'bg-mc-accent-yellow/20', text: 'text-mc-accent-yellow', label: 'Paused' },
  cancelled: { bg: 'bg-mc-text-secondary/20', text: 'text-mc-text-secondary', label: 'Cancelled' },
};

interface GoalNode extends Goal {
  children: GoalNode[];
  taskCount?: number;
}

export function GoalsView() {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [expandedGoals, setExpandedGoals] = useState<Set<string>>(new Set());
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);

  // Create form state
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formParentId, setFormParentId] = useState<string>('');
  const [formDeadline, setFormDeadline] = useState('');
  const [formStatus, setFormStatus] = useState<GoalStatus>('active');

  const fetchGoals = useCallback(async () => {
    try {
      const res = await fetch('/api/goals');
      if (res.ok) setGoals(await res.json());
    } catch (err) {
      console.error('Failed to fetch goals:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchGoals(); }, [fetchGoals]);

  const buildTree = (goals: Goal[]): GoalNode[] => {
    const map = new Map<string, GoalNode>();
    const roots: GoalNode[] = [];
    goals.forEach(g => map.set(g.id, { ...g, children: [] }));
    goals.forEach(g => {
      const node = map.get(g.id)!;
      if (g.parent_goal_id && map.has(g.parent_goal_id)) {
        map.get(g.parent_goal_id)!.children.push(node);
      } else {
        roots.push(node);
      }
    });
    return roots;
  };

  const toggleExpand = (id: string) => {
    setExpandedGoals(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const handleCreate = async () => {
    if (!formTitle.trim()) return;
    try {
      const res = await fetch('/api/goals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: formTitle,
          description: formDescription || undefined,
          parent_goal_id: formParentId || undefined,
          status: formStatus,
          deadline: formDeadline || undefined,
        }),
      });
      if (res.ok) {
        resetForm();
        setShowCreate(false);
        fetchGoals();
      }
    } catch (err) {
      console.error('Failed to create goal:', err);
    }
  };

  const handleUpdate = async (id: string, updates: Partial<Goal>) => {
    try {
      await fetch(`/api/goals/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
      setEditingGoal(null);
      fetchGoals();
    } catch (err) {
      console.error('Failed to update goal:', err);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this goal?')) return;
    try {
      await fetch(`/api/goals/${id}`, { method: 'DELETE' });
      fetchGoals();
    } catch (err) {
      console.error('Failed to delete goal:', err);
    }
  };

  const resetForm = () => {
    setFormTitle('');
    setFormDescription('');
    setFormParentId('');
    setFormDeadline('');
    setFormStatus('active');
  };

  const renderGoalNode = (node: GoalNode, depth: number = 0) => {
    const isExpanded = expandedGoals.has(node.id);
    const hasChildren = node.children.length > 0;
    const status = statusColors[node.status];

    return (
      <div key={node.id}>
        <div
          className={`flex items-center gap-2 p-3 rounded-lg border border-mc-border bg-mc-bg-secondary hover:border-mc-accent/30 transition-colors group ${
            depth > 0 ? 'ml-6' : ''
          }`}
        >
          {hasChildren ? (
            <button onClick={() => toggleExpand(node.id)} className="text-mc-text-secondary hover:text-mc-text">
              {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            </button>
          ) : (
            <div className="w-4" />
          )}

          <Target className="w-4 h-4 text-mc-accent flex-shrink-0" />

          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium text-mc-text truncate">{node.title}</div>
            {node.description && (
              <div className="text-xs text-mc-text-secondary truncate">{node.description}</div>
            )}
          </div>

          <span className={`text-[10px] px-2 py-0.5 rounded-full ${status.bg} ${status.text} flex-shrink-0`}>
            {status.label}
          </span>

          {node.deadline && (
            <span className="text-[10px] text-mc-text-secondary flex-shrink-0">
              {new Date(node.deadline).toLocaleDateString()}
            </span>
          )}

          <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1 transition-opacity">
            <button
              onClick={() => handleUpdate(node.id, { status: node.status === 'active' ? 'achieved' : 'active' })}
              className="text-mc-text-secondary hover:text-mc-accent-green p-1"
              title={node.status === 'active' ? 'Mark achieved' : 'Reactivate'}
            >
              <Check className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => handleDelete(node.id)}
              className="text-mc-text-secondary hover:text-mc-accent-red p-1"
              title="Delete"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {isExpanded && hasChildren && (
          <div className="mt-1 space-y-1">
            {node.children.map(child => renderGoalNode(child, depth + 1))}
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

  const tree = buildTree(goals);
  const activeCount = goals.filter(g => g.status === 'active').length;
  const achievedCount = goals.filter(g => g.status === 'achieved').length;

  return (
    <div className="flex-1 overflow-auto p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Target className="w-6 h-6 text-mc-accent" />
          <h2 className="text-xl font-semibold text-mc-text">Goals</h2>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-xs text-mc-text-secondary">{activeCount} active, {achievedCount} achieved</span>
          <button
            onClick={() => setShowCreate(!showCreate)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-mc-accent text-white text-xs font-medium hover:bg-mc-accent/90 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            New Goal
          </button>
        </div>
      </div>

      {/* Create Form */}
      {showCreate && (
        <div className="mb-6 p-4 rounded-lg border border-mc-accent/30 bg-mc-bg-secondary">
          <h3 className="text-sm font-medium text-mc-text mb-3">Create New Goal</h3>
          <div className="space-y-3">
            <input
              type="text"
              placeholder="Goal title..."
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              className="w-full bg-mc-bg border border-mc-border rounded-md px-3 py-2 text-sm text-mc-text placeholder-mc-text-secondary focus:outline-none focus:border-mc-accent"
            />
            <textarea
              placeholder="Description (optional)..."
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              className="w-full bg-mc-bg border border-mc-border rounded-md px-3 py-2 text-sm text-mc-text placeholder-mc-text-secondary focus:outline-none focus:border-mc-accent resize-none"
              rows={2}
            />
            <div className="flex gap-3">
              <select
                value={formParentId}
                onChange={(e) => setFormParentId(e.target.value)}
                className="flex-1 bg-mc-bg border border-mc-border rounded-md px-3 py-2 text-sm text-mc-text focus:outline-none focus:border-mc-accent"
              >
                <option value="">No parent (top-level)</option>
                {goals.filter(g => g.status === 'active').map(g => (
                  <option key={g.id} value={g.id}>{g.title}</option>
                ))}
              </select>
              <input
                type="date"
                value={formDeadline}
                onChange={(e) => setFormDeadline(e.target.value)}
                className="bg-mc-bg border border-mc-border rounded-md px-3 py-2 text-sm text-mc-text focus:outline-none focus:border-mc-accent"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => { resetForm(); setShowCreate(false); }}
                className="px-3 py-1.5 text-xs text-mc-text-secondary hover:text-mc-text"
              >
                Cancel
              </button>
              <button
                onClick={handleCreate}
                disabled={!formTitle.trim()}
                className="px-4 py-1.5 rounded-md bg-mc-accent text-white text-xs font-medium hover:bg-mc-accent/90 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Goal Tree */}
      {tree.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-mc-text-secondary">
          <Target className="w-10 h-10 mb-3 opacity-50" />
          <p className="text-sm">No goals yet</p>
          <p className="text-xs mt-1">Create your first goal to align tasks with objectives</p>
        </div>
      ) : (
        <div className="space-y-2">
          {tree.map(node => renderGoalNode(node))}
        </div>
      )}
    </div>
  );
}
