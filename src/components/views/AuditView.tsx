'use client';

import { useState, useEffect, useCallback } from 'react';
import { Shield, Loader2, ChevronLeft, ChevronRight, User, Bot, Cpu } from 'lucide-react';
import type { AuditLog, AuditActorType } from '@/lib/types';

const actorIcons: Record<AuditActorType, typeof User> = {
  human: User,
  agent: Bot,
  system: Cpu,
};

const actorColors: Record<AuditActorType, string> = {
  human: 'text-mc-accent',
  agent: 'text-mc-accent-green',
  system: 'text-mc-accent-purple',
};

interface AuditResponse {
  logs: (AuditLog & { actor_name?: string })[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    total_pages: number;
  };
}

export function AuditView() {
  const [data, setData] = useState<AuditResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [filterActorType, setFilterActorType] = useState<string>('');
  const [filterAction, setFilterAction] = useState('');

  const fetchAudit = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '30' });
      if (filterActorType) params.set('actor_type', filterActorType);
      if (filterAction) params.set('action', filterAction);

      const res = await fetch(`/api/audit?${params}`);
      if (res.ok) setData(await res.json());
    } catch (err) {
      console.error('Failed to fetch audit log:', err);
    } finally {
      setLoading(false);
    }
  }, [page, filterActorType, filterAction]);

  useEffect(() => { fetchAudit(); }, [fetchAudit]);

  const formatAction = (action: string) => {
    return action.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  };

  return (
    <div className="flex-1 overflow-auto p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Shield className="w-6 h-6 text-mc-accent" />
          <h2 className="text-xl font-semibold text-mc-text">Audit Log</h2>
        </div>
        {data && (
          <span className="text-xs text-mc-text-secondary">{data.pagination.total} entries</span>
        )}
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 mb-4">
        <select
          value={filterActorType}
          onChange={(e) => { setFilterActorType(e.target.value); setPage(1); }}
          className="bg-mc-bg border border-mc-border rounded-md px-3 py-1.5 text-xs text-mc-text focus:outline-none focus:border-mc-accent"
        >
          <option value="">All actors</option>
          <option value="human">Human</option>
          <option value="agent">Agent</option>
          <option value="system">System</option>
        </select>
        <input
          type="text"
          placeholder="Filter by action..."
          value={filterAction}
          onChange={(e) => { setFilterAction(e.target.value); setPage(1); }}
          className="flex-1 max-w-xs bg-mc-bg border border-mc-border rounded-md px-3 py-1.5 text-xs text-mc-text placeholder-mc-text-secondary focus:outline-none focus:border-mc-accent"
        />
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="w-6 h-6 text-mc-accent animate-spin" />
        </div>
      ) : !data || data.logs.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-mc-text-secondary">
          <Shield className="w-10 h-10 mb-3 opacity-50" />
          <p className="text-sm">No audit entries</p>
          <p className="text-xs mt-1">Actions will be logged here automatically</p>
        </div>
      ) : (
        <>
          {/* Timeline */}
          <div className="space-y-1">
            {data.logs.map((log) => {
              const ActorIcon = actorIcons[log.actor_type] || Cpu;
              const actorColor = actorColors[log.actor_type] || 'text-mc-text-secondary';
              let parsedDetails: Record<string, unknown> | null = null;
              try {
                if (log.details) parsedDetails = JSON.parse(log.details);
              } catch { /* ignore */ }

              return (
                <div key={log.id} className="flex items-start gap-3 p-3 rounded-lg border border-mc-border bg-mc-bg-secondary hover:border-mc-accent/20 transition-colors">
                  <div className={`mt-0.5 p-1.5 rounded-full bg-mc-bg-tertiary ${actorColor}`}>
                    <ActorIcon className="w-3.5 h-3.5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="text-sm font-medium text-mc-text">{formatAction(log.action)}</span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded ${actorColor} bg-mc-bg-tertiary`}>
                        {log.actor_name || log.actor_type}
                      </span>
                    </div>
                    {log.target_type && (
                      <div className="text-xs text-mc-text-secondary">
                        Target: {log.target_type} {log.target_id ? `(${log.target_id.slice(0, 8)}...)` : ''}
                      </div>
                    )}
                    {parsedDetails && (
                      <div className="text-[10px] text-mc-text-secondary mt-1 font-mono bg-mc-bg rounded px-2 py-1 overflow-hidden">
                        {Object.entries(parsedDetails).map(([k, v]) => (
                          <span key={k} className="mr-3">{k}: {String(v)}</span>
                        ))}
                      </div>
                    )}
                  </div>
                  <span className="text-[10px] text-mc-text-secondary flex-shrink-0 whitespace-nowrap">
                    {new Date(log.created_at).toLocaleString()}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          {data.pagination.total_pages > 1 && (
            <div className="flex items-center justify-center gap-3 mt-6">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="p-1.5 rounded-md border border-mc-border text-mc-text-secondary hover:text-mc-text disabled:opacity-30"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs text-mc-text-secondary">
                Page {page} of {data.pagination.total_pages}
              </span>
              <button
                onClick={() => setPage(p => Math.min(data!.pagination.total_pages, p + 1))}
                disabled={page === data.pagination.total_pages}
                className="p-1.5 rounded-md border border-mc-border text-mc-text-secondary hover:text-mc-text disabled:opacity-30"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
