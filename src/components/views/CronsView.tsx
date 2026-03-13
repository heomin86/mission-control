'use client';

import { useState, useEffect, useCallback } from 'react';
import { Timer, Play, History, Loader2, CheckCircle, XCircle, Clock, Activity } from 'lucide-react';
import { useSocket } from '@/hooks/useSocket';

interface CronJob {
  id: string;
  name: string;
  enabled: boolean;
  schedule: string;
  scheduleKind: string;
  frequency: string;
  model?: string;
  lastRun?: string;
  lastStatus?: string;
  nextRun?: string;
  consecutiveErrors: number;
}

interface CronRun {
  id: string;
  cron_id: string;
  cron_name: string;
  status: string;
  started_at: string;
  completed_at?: string;
  duration_ms?: number;
  error_message?: string;
  output_preview?: string;
}

interface CronStat {
  cron_id: string;
  cron_name: string;
  total_runs: number;
  success_count: number;
  fail_count: number;
  avg_duration_ms: number | null;
  last_run_at: string;
}

interface CronEvent {
  type: 'start' | 'complete' | 'failed';
  cron_id: string;
  cron_name: string;
  run_id: string;
  timestamp: string;
  duration_ms?: number;
  error?: string | null;
}

function formatRelativeTime(isoStr: string): string {
  const diff = Date.now() - new Date(isoStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${(ms / 60000).toFixed(1)}m`;
}

export function CronsView() {
  const [jobs, setJobs] = useState<CronJob[]>([]);
  const [runs, setRuns] = useState<CronRun[]>([]);
  const [stats, setStats] = useState<CronStat[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedJob, setSelectedJob] = useState<string | null>(null);
  const [runningCrons, setRunningCrons] = useState<string[]>([]);
  const [activityFeed, setActivityFeed] = useState<CronEvent[]>([]);
  const [triggeringJob, setTriggeringJob] = useState<string | null>(null);

  const socket = useSocket();

  const fetchJobs = useCallback(async () => {
    try {
      const res = await fetch('/api/cron');
      if (res.ok) {
        const data = await res.json();
        setJobs(data.jobs || []);
      }
    } catch (err) {
      console.error('Failed to fetch cron jobs:', err);
    }
  }, []);

  const fetchHistory = useCallback(async (cronId?: string) => {
    try {
      const url = cronId
        ? `/api/cron/status?cron_id=${encodeURIComponent(cronId)}`
        : '/api/cron/status';
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setRuns(data.runs || []);
        setStats(data.stats || []);
      }
    } catch (err) {
      console.error('Failed to fetch cron history:', err);
    }
  }, []);

  useEffect(() => {
    Promise.all([fetchJobs(), fetchHistory()]).finally(() => setLoading(false));
  }, [fetchJobs, fetchHistory]);

  useEffect(() => {
    if (selectedJob) {
      fetchHistory(selectedJob);
    }
  }, [selectedJob, fetchHistory]);

  // Socket.io real-time events
  useEffect(() => {
    if (!socket) return;

    const handleEvent = (event: CronEvent) => {
      setActivityFeed((prev) => [event, ...prev].slice(0, 20));

      if (event.type === 'start') {
        setRunningCrons((prev) => [...prev, event.cron_id]);
      } else {
        setRunningCrons((prev) => prev.filter((id) => id !== event.cron_id));
      }

      // Refresh history if viewing the affected cron
      if (selectedJob === event.cron_id || !selectedJob) {
        fetchHistory(selectedJob || undefined);
      }
    };

    socket.on('cron:event', handleEvent);
    return () => {
      socket.off('cron:event', handleEvent);
    };
  }, [socket, selectedJob, fetchHistory]);

  const triggerRun = async (cronId: string) => {
    setTriggeringJob(cronId);
    try {
      await fetch('/api/cron/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cron_id: cronId }),
      });
    } catch (err) {
      console.error('Failed to trigger cron run:', err);
    } finally {
      setTriggeringJob(null);
    }
  };

  // Compute today's stats
  const today = new Date().toISOString().split('T')[0];
  const todayRuns = runs.filter((r) => r.started_at.startsWith(today));
  const totalRuns = stats.reduce((sum, s) => sum + s.total_runs, 0);
  const totalSuccess = stats.reduce((sum, s) => sum + s.success_count, 0);
  const successRate = totalRuns > 0 ? Math.round((totalSuccess / totalRuns) * 100) : 0;

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-6 h-6 text-mc-accent animate-spin" />
      </div>
    );
  }

  const selectedJobData = selectedJob ? jobs.find((j) => j.id === selectedJob) : null;
  const selectedStats = selectedJob ? stats.find((s) => s.cron_id === selectedJob) : null;

  return (
    <div className="flex-1 flex flex-col overflow-hidden p-6">
      {/* Header */}
      <div className="flex items-center gap-3 mb-4">
        <Timer className="w-6 h-6 text-mc-accent" />
        <h2 className="text-xl font-semibold text-mc-text">Crons</h2>
        <span className="text-xs text-mc-text-secondary">{jobs.length} jobs</span>
      </div>

      {/* Stats bar */}
      <div className="grid grid-cols-4 gap-3 mb-4">
        <div className="bg-mc-bg-secondary border border-mc-border rounded-lg p-3">
          <div className="text-xs text-mc-text-secondary mb-1">Total Jobs</div>
          <div className="text-lg font-semibold text-mc-text">{jobs.length}</div>
        </div>
        <div className="bg-mc-bg-secondary border border-mc-border rounded-lg p-3">
          <div className="text-xs text-mc-text-secondary mb-1">Today&apos;s Runs</div>
          <div className="text-lg font-semibold text-mc-text">{todayRuns.length}</div>
        </div>
        <div className="bg-mc-bg-secondary border border-mc-border rounded-lg p-3">
          <div className="text-xs text-mc-text-secondary mb-1">Success Rate</div>
          <div className="text-lg font-semibold text-mc-accent-green">{successRate}%</div>
        </div>
        <div className="bg-mc-bg-secondary border border-mc-border rounded-lg p-3">
          <div className="text-xs text-mc-text-secondary mb-1">Running Now</div>
          <div className="text-lg font-semibold text-mc-accent">{runningCrons.length}</div>
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 flex gap-4 overflow-hidden">
        {/* Left: Job list */}
        <div className="w-80 flex-shrink-0 overflow-auto space-y-2">
          {jobs.length === 0 ? (
            <div className="text-sm text-mc-text-secondary p-4 text-center">
              No cron jobs found
            </div>
          ) : (
            jobs.map((job) => {
              const isSelected = selectedJob === job.id;
              const isRunning = runningCrons.includes(job.id);
              const jobStat = stats.find((s) => s.cron_id === job.id);

              return (
                <button
                  key={job.id}
                  onClick={() => setSelectedJob(isSelected ? null : job.id)}
                  className={`
                    w-full text-left p-3 rounded-lg border transition-colors
                    ${isSelected
                      ? 'border-mc-accent bg-mc-accent/10'
                      : 'border-mc-border bg-mc-bg-secondary hover:border-mc-accent/50'
                    }
                  `}
                >
                  <div className="flex items-center gap-2 mb-1">
                    {isRunning ? (
                      <div className="w-2 h-2 rounded-full bg-mc-accent animate-pulse" />
                    ) : job.lastStatus === 'completed' || job.lastStatus === 'ok' ? (
                      <div className="w-2 h-2 rounded-full bg-mc-accent-green" />
                    ) : job.lastStatus === 'failed' || job.lastStatus === 'error' ? (
                      <div className="w-2 h-2 rounded-full bg-mc-accent-red" />
                    ) : (
                      <div className="w-2 h-2 rounded-full bg-mc-text-secondary" />
                    )}
                    <span className="text-sm font-medium text-mc-text truncate flex-1">
                      {job.name}
                    </span>
                    {!job.enabled && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-mc-bg-tertiary text-mc-text-secondary">
                        OFF
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-mc-text-secondary ml-4">
                    <Clock className="w-3 h-3" />
                    <span>{job.schedule || job.frequency}</span>
                    {job.model && <span className="text-mc-accent">· {job.model}</span>}
                  </div>
                  {jobStat && (
                    <div className="flex items-center gap-3 text-[10px] text-mc-text-secondary mt-1.5 ml-4">
                      <span>{jobStat.total_runs} runs</span>
                      {jobStat.avg_duration_ms && (
                        <span>avg {formatDuration(jobStat.avg_duration_ms)}</span>
                      )}
                    </div>
                  )}
                  {job.lastRun && (
                    <div className="text-[10px] text-mc-text-secondary mt-1 ml-4">
                      Last: {formatRelativeTime(job.lastRun)}
                    </div>
                  )}
                  <div className="flex gap-2 mt-2 ml-4">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        triggerRun(job.id);
                      }}
                      disabled={triggeringJob === job.id || isRunning}
                      className="flex items-center gap-1 px-2 py-1 text-[10px] rounded bg-mc-accent/20 text-mc-accent hover:bg-mc-accent/30 disabled:opacity-50 transition-colors"
                    >
                      {triggeringJob === job.id ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Play className="w-3 h-3" />
                      )}
                      Run Now
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedJob(job.id);
                      }}
                      className="flex items-center gap-1 px-2 py-1 text-[10px] rounded bg-mc-bg-tertiary text-mc-text-secondary hover:text-mc-text transition-colors"
                    >
                      <History className="w-3 h-3" />
                      Logs
                    </button>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Right: History panel */}
        <div className="flex-1 flex flex-col overflow-hidden border border-mc-border rounded-lg bg-mc-bg-secondary">
          {!selectedJob ? (
            <div className="flex-1 flex items-center justify-center text-sm text-mc-text-secondary">
              Select a cron job to view execution history
            </div>
          ) : (
            <>
              {/* Selected job header */}
              <div className="p-4 border-b border-mc-border">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-mc-text">
                      {selectedJobData?.name || selectedJob}
                    </h3>
                    <div className="text-xs text-mc-text-secondary mt-0.5">
                      {selectedJobData?.schedule} · {selectedJobData?.frequency}
                    </div>
                  </div>
                  {selectedStats && (
                    <div className="flex gap-4 text-xs">
                      <div className="text-center">
                        <div className="text-mc-accent-green font-medium">{selectedStats.success_count}</div>
                        <div className="text-mc-text-secondary">success</div>
                      </div>
                      <div className="text-center">
                        <div className="text-mc-accent-red font-medium">{selectedStats.fail_count}</div>
                        <div className="text-mc-text-secondary">failed</div>
                      </div>
                      <div className="text-center">
                        <div className="text-mc-text font-medium">
                          {selectedStats.avg_duration_ms
                            ? formatDuration(selectedStats.avg_duration_ms)
                            : '-'}
                        </div>
                        <div className="text-mc-text-secondary">avg time</div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Simple success rate bar */}
                {selectedStats && selectedStats.total_runs > 0 && (
                  <div className="mt-3">
                    <div className="flex justify-between text-[10px] text-mc-text-secondary mb-1">
                      <span>Success Rate</span>
                      <span>
                        {Math.round(
                          (selectedStats.success_count / selectedStats.total_runs) * 100
                        )}
                        %
                      </span>
                    </div>
                    <div className="h-1.5 bg-mc-bg-tertiary rounded-full overflow-hidden">
                      <div
                        className="h-full bg-mc-accent-green rounded-full transition-all"
                        style={{
                          width: `${(selectedStats.success_count / selectedStats.total_runs) * 100}%`,
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Run history timeline */}
              <div className="flex-1 overflow-auto p-4 space-y-2">
                {runs.length === 0 ? (
                  <div className="text-sm text-mc-text-secondary text-center py-8">
                    No execution history yet
                  </div>
                ) : (
                  runs.map((run) => (
                    <div
                      key={run.id}
                      className="flex items-start gap-3 p-3 rounded-md bg-mc-bg hover:bg-mc-bg-tertiary transition-colors"
                    >
                      {run.status === 'running' ? (
                        <Loader2 className="w-4 h-4 text-mc-accent animate-spin mt-0.5 flex-shrink-0" />
                      ) : run.status === 'completed' ? (
                        <CheckCircle className="w-4 h-4 text-mc-accent-green mt-0.5 flex-shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 text-mc-accent-red mt-0.5 flex-shrink-0" />
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-mc-text">
                            {new Date(run.started_at).toLocaleString()}
                          </span>
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded ${
                              run.status === 'completed'
                                ? 'bg-mc-accent-green/20 text-mc-accent-green'
                                : run.status === 'failed'
                                ? 'bg-mc-accent-red/20 text-mc-accent-red'
                                : 'bg-mc-accent/20 text-mc-accent'
                            }`}
                          >
                            {run.status}
                          </span>
                          {run.duration_ms != null && (
                            <span className="text-[10px] text-mc-text-secondary">
                              {formatDuration(run.duration_ms)}
                            </span>
                          )}
                        </div>
                        {run.output_preview && (
                          <p className="text-[11px] text-mc-text-secondary mt-1 truncate">
                            {run.output_preview}
                          </p>
                        )}
                        {run.error_message && (
                          <p className="text-[11px] text-mc-accent-red mt-1 truncate">
                            {run.error_message}
                          </p>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Activity Feed */}
      {activityFeed.length > 0 && (
        <div className="mt-4 border border-mc-border rounded-lg bg-mc-bg-secondary p-3">
          <div className="flex items-center gap-2 mb-2">
            <Activity className="w-4 h-4 text-mc-accent" />
            <span className="text-xs font-medium text-mc-text">Live Activity</span>
          </div>
          <div className="flex gap-2 overflow-x-auto">
            {activityFeed.slice(0, 5).map((event, i) => (
              <div
                key={`${event.run_id}-${i}`}
                className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-mc-bg text-xs text-mc-text-secondary whitespace-nowrap flex-shrink-0"
              >
                <span>
                  {event.type === 'start' ? '🟢' : event.type === 'complete' ? '✅' : '🔴'}
                </span>
                <span className="text-mc-text">{event.cron_name}</span>
                <span>{formatRelativeTime(event.timestamp)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
