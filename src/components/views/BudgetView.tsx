'use client';

import { useState, useEffect, useCallback } from 'react';
import { Wallet, Loader2, TrendingUp, TrendingDown, AlertTriangle } from 'lucide-react';
import type { AgentBudget, CostLog } from '@/lib/types';

interface BudgetOverview {
  budgets: (AgentBudget & { agent_name: string; agent_emoji: string; spent_percentage: number })[];
  summary: {
    total_budget_usd: number;
    total_spent_usd: number;
    spent_percentage: number;
    agent_count: number;
  };
}

const getBudgetColor = (percentage: number) => {
  if (percentage >= 90) return { ring: 'ring-red-500/50', bg: 'bg-red-500', text: 'text-red-400', bar: 'bg-red-500' };
  if (percentage >= 60) return { ring: 'ring-yellow-500/50', bg: 'bg-yellow-500', text: 'text-yellow-400', bar: 'bg-yellow-500' };
  return { ring: 'ring-mc-accent-green/50', bg: 'bg-mc-accent-green', text: 'text-mc-accent-green', bar: 'bg-mc-accent-green' };
};

export function BudgetView() {
  const [data, setData] = useState<BudgetOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedAgent, setSelectedAgent] = useState<string | null>(null);
  const [agentCostLogs, setAgentCostLogs] = useState<CostLog[]>([]);

  const fetchBudgets = useCallback(async () => {
    try {
      const res = await fetch('/api/budget');
      if (res.ok) setData(await res.json());
    } catch (err) {
      console.error('Failed to fetch budgets:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchBudgets(); }, [fetchBudgets]);

  const fetchAgentDetails = async (agentId: string) => {
    try {
      const res = await fetch(`/api/budget/${agentId}`);
      if (res.ok) {
        const result = await res.json();
        setAgentCostLogs(result.cost_logs || []);
      }
    } catch (err) {
      console.error('Failed to fetch agent budget details:', err);
    }
  };

  const handleAgentClick = (agentId: string) => {
    if (selectedAgent === agentId) {
      setSelectedAgent(null);
      setAgentCostLogs([]);
    } else {
      setSelectedAgent(agentId);
      fetchAgentDetails(agentId);
    }
  };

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
        Failed to load budget data
      </div>
    );
  }

  const { budgets, summary } = data;
  const summaryColor = getBudgetColor(summary.spent_percentage);

  return (
    <div className="flex-1 overflow-auto p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Wallet className="w-6 h-6 text-mc-accent" />
          <h2 className="text-xl font-semibold text-mc-text">Budget</h2>
        </div>
        <span className="text-xs text-mc-text-secondary">{summary.agent_count} agents tracked</span>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="p-4 rounded-lg border border-mc-border bg-mc-bg-secondary">
          <div className="text-xs text-mc-text-secondary mb-1">Total Budget</div>
          <div className="text-2xl font-semibold text-mc-text">${summary.total_budget_usd.toFixed(2)}</div>
        </div>
        <div className="p-4 rounded-lg border border-mc-border bg-mc-bg-secondary">
          <div className="text-xs text-mc-text-secondary mb-1">Total Spent</div>
          <div className={`text-2xl font-semibold ${summaryColor.text}`}>
            ${summary.total_spent_usd.toFixed(2)}
          </div>
        </div>
        <div className="p-4 rounded-lg border border-mc-border bg-mc-bg-secondary">
          <div className="text-xs text-mc-text-secondary mb-1">Usage</div>
          <div className="flex items-center gap-2">
            <div className={`text-2xl font-semibold ${summaryColor.text}`}>{summary.spent_percentage}%</div>
            {summary.spent_percentage >= 90 ? (
              <AlertTriangle className="w-5 h-5 text-red-400" />
            ) : summary.spent_percentage >= 60 ? (
              <TrendingUp className="w-5 h-5 text-yellow-400" />
            ) : (
              <TrendingDown className="w-5 h-5 text-mc-accent-green" />
            )}
          </div>
        </div>
      </div>

      {/* Agent Budget List */}
      {budgets.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-mc-text-secondary">
          <Wallet className="w-10 h-10 mb-3 opacity-50" />
          <p className="text-sm">No budgets set</p>
          <p className="text-xs mt-1">Set budgets via API: POST /api/budget</p>
        </div>
      ) : (
        <div className="space-y-3">
          <h3 className="text-sm font-medium text-mc-text-secondary uppercase tracking-wider">Agent Budgets</h3>
          {budgets.map((budget) => {
            const color = getBudgetColor(budget.spent_percentage);
            const isSelected = selectedAgent === budget.agent_id;

            return (
              <div key={budget.id}>
                <button
                  onClick={() => handleAgentClick(budget.agent_id)}
                  className={`w-full p-4 rounded-lg border bg-mc-bg-secondary transition-colors text-left ${
                    isSelected ? 'border-mc-accent/50' : 'border-mc-border hover:border-mc-accent/30'
                  }`}
                >
                  <div className="flex items-center gap-3 mb-3">
                    <span className="text-xl">{budget.agent_emoji}</span>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-mc-text">{budget.agent_name}</div>
                      <div className="text-xs text-mc-text-secondary">
                        ${budget.spent_usd.toFixed(2)} / ${budget.monthly_limit_usd.toFixed(2)}
                      </div>
                    </div>
                    <span className={`text-sm font-semibold ${color.text}`}>
                      {budget.spent_percentage}%
                    </span>
                  </div>

                  {/* Progress Bar */}
                  <div className="w-full h-2 rounded-full bg-mc-bg-tertiary overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${color.bar}`}
                      style={{ width: `${Math.min(budget.spent_percentage, 100)}%` }}
                    />
                  </div>
                </button>

                {/* Cost Log Details */}
                {isSelected && agentCostLogs.length > 0 && (
                  <div className="mt-2 ml-4 space-y-1">
                    <h4 className="text-xs text-mc-text-secondary font-medium mb-2">Recent Costs</h4>
                    {agentCostLogs.map((log) => (
                      <div key={log.id} className="flex items-center gap-3 p-2 rounded border border-mc-border/50 bg-mc-bg text-xs">
                        <span className="text-mc-accent font-mono">${log.cost_usd.toFixed(4)}</span>
                        {log.model && (
                          <span className="text-mc-text-secondary px-1.5 py-0.5 rounded bg-mc-bg-tertiary">{log.model}</span>
                        )}
                        {log.description && (
                          <span className="text-mc-text-secondary truncate flex-1">{log.description}</span>
                        )}
                        <span className="text-mc-text-secondary flex-shrink-0">
                          {new Date(log.created_at).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
