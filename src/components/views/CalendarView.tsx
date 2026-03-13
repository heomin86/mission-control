'use client';

import { useState, useEffect, useCallback } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Clock, X, Loader2 } from 'lucide-react';

interface CronJob {
  id: string;
  name: string;
  enabled: boolean;
  schedule: string;
  scheduleKind: string;
  model?: string;
  frequency: 'daily' | 'weekly' | 'monthly' | 'custom' | 'interval';
  dayOfWeek?: number;
  dayOfMonth?: number;
  hour?: number | null;
  minute?: number | null;
  lastRun?: string;
  lastStatus?: string;
  nextRun?: string;
  consecutiveErrors: number;
}

interface CronData {
  jobs: CronJob[];
  stats: { total: number; daily: number; weekly: number; monthly: number };
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function getFrequencyColor(freq: string): string {
  switch (freq) {
    case 'daily': return 'bg-mc-accent';
    case 'weekly': return 'bg-mc-accent-green';
    case 'monthly': return 'bg-mc-accent-purple';
    default: return 'bg-mc-accent-yellow';
  }
}

function getJobsForDay(jobs: CronJob[], year: number, month: number, day: number): CronJob[] {
  const date = new Date(year, month, day);
  const dayOfWeek = date.getDay();

  return jobs.filter((job) => {
    if (!job.enabled) return false;
    if (job.frequency === 'daily' || job.frequency === 'interval') return true;
    if (job.frequency === 'weekly' && job.dayOfWeek === dayOfWeek) return true;
    if (job.frequency === 'monthly' && job.dayOfMonth === day) return true;
    return false;
  });
}

function formatTime(hour?: number | null, minute?: number | null): string {
  if (hour === undefined || hour === null) return '';
  const h = hour.toString().padStart(2, '0');
  const m = (minute ?? 0).toString().padStart(2, '0');
  return `${h}:${m}`;
}

export function CalendarView() {
  const [data, setData] = useState<CronData | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const fetchCron = useCallback(async () => {
    try {
      const res = await fetch('/api/cron');
      if (res.ok) setData(await res.json());
    } catch (err) {
      console.error('Failed to fetch cron:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchCron(); }, [fetchCron]);

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOfWeek = new Date(year, month, 1).getDay();
  const today = new Date();
  const isCurrentMonth = today.getFullYear() === year && today.getMonth() === month;

  const prevMonth = () => setCurrentDate(new Date(year, month - 1, 1));
  const nextMonth = () => setCurrentDate(new Date(year, month + 1, 1));

  const jobs = data?.jobs || [];

  const selectedDayJobs = selectedDay ? getJobsForDay(jobs, year, month, selectedDay) : [];

  return (
    <div className="flex-1 flex flex-col overflow-hidden p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <CalendarDays className="w-6 h-6 text-mc-accent" />
          <h2 className="text-xl font-semibold text-mc-text">Calendar</h2>
        </div>
        {data && (
          <div className="flex items-center gap-4 text-xs">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-mc-accent" />
              Daily ({data.stats.daily})
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-mc-accent-green" />
              Weekly ({data.stats.weekly})
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-mc-accent-purple" />
              Monthly ({data.stats.monthly})
            </span>
            <span className="text-mc-text-secondary">
              {data.stats.total} total cron jobs
            </span>
          </div>
        )}
      </div>

      {loading ? (
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="w-6 h-6 text-mc-accent animate-spin" />
        </div>
      ) : (
        <div className="flex-1 flex gap-4 overflow-hidden">
          {/* Calendar Grid */}
          <div className="flex-1 flex flex-col">
            {/* Month navigation */}
            <div className="flex items-center justify-between mb-4">
              <button onClick={prevMonth} className="p-1.5 rounded hover:bg-mc-bg-tertiary text-mc-text-secondary hover:text-mc-text">
                <ChevronLeft className="w-5 h-5" />
              </button>
              <h3 className="text-lg font-medium text-mc-text">
                {MONTH_NAMES[month]} {year}
              </h3>
              <button onClick={nextMonth} className="p-1.5 rounded hover:bg-mc-bg-tertiary text-mc-text-secondary hover:text-mc-text">
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            {/* Weekday headers */}
            <div className="grid grid-cols-7 mb-1">
              {WEEKDAYS.map((day) => (
                <div key={day} className="text-center text-xs font-medium text-mc-text-secondary py-2">
                  {day}
                </div>
              ))}
            </div>

            {/* Day cells */}
            <div className="grid grid-cols-7 flex-1 border border-mc-border rounded-lg overflow-hidden bg-mc-bg-secondary">
              {/* Empty cells before first day */}
              {Array.from({ length: firstDayOfWeek }, (_, i) => (
                <div key={`empty-${i}`} className="border-b border-r border-mc-border/50 bg-mc-bg/30" />
              ))}

              {/* Day cells */}
              {Array.from({ length: daysInMonth }, (_, i) => {
                const day = i + 1;
                const dayJobs = getJobsForDay(jobs, year, month, day);
                const isToday = isCurrentMonth && today.getDate() === day;
                const isSelected = selectedDay === day;

                return (
                  <button
                    key={day}
                    onClick={() => setSelectedDay(isSelected ? null : day)}
                    className={`
                      relative p-1.5 border-b border-r border-mc-border/50 text-left
                      transition-colors min-h-[72px] flex flex-col
                      ${isSelected ? 'bg-mc-accent/10 ring-1 ring-mc-accent' : 'hover:bg-mc-bg-tertiary/50'}
                    `}
                  >
                    <span className={`
                      text-xs font-medium inline-flex items-center justify-center w-6 h-6 rounded-full
                      ${isToday ? 'bg-mc-accent text-mc-bg' : 'text-mc-text-secondary'}
                    `}>
                      {day}
                    </span>
                    {dayJobs.length > 0 && (
                      <div className="flex flex-wrap gap-0.5 mt-1">
                        {dayJobs.slice(0, 4).map((job, idx) => (
                          <span
                            key={idx}
                            className={`w-2 h-2 rounded-full ${getFrequencyColor(job.frequency)}`}
                            title={job.name}
                          />
                        ))}
                        {dayJobs.length > 4 && (
                          <span className="text-[9px] text-mc-text-secondary">+{dayJobs.length - 4}</span>
                        )}
                      </div>
                    )}
                    {dayJobs.length > 0 && (
                      <span className="absolute top-1 right-1 text-[9px] text-mc-text-secondary bg-mc-bg-tertiary rounded px-1">
                        {dayJobs.length}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Side panel - selected day details */}
          {selectedDay !== null && (
            <div className="w-72 flex-shrink-0 border border-mc-border rounded-lg bg-mc-bg-secondary overflow-auto">
              <div className="p-3 border-b border-mc-border flex items-center justify-between">
                <h4 className="text-sm font-medium text-mc-text">
                  {MONTH_NAMES[month]} {selectedDay}, {year}
                </h4>
                <button onClick={() => setSelectedDay(null)} className="p-1 rounded hover:bg-mc-bg-tertiary">
                  <X className="w-4 h-4 text-mc-text-secondary" />
                </button>
              </div>
              {selectedDayJobs.length === 0 ? (
                <div className="p-4 text-center text-sm text-mc-text-secondary">
                  No cron jobs scheduled
                </div>
              ) : (
                <div className="p-2 space-y-2">
                  {selectedDayJobs.map((job) => (
                    <div key={job.id} className="p-3 rounded-md bg-mc-bg border border-mc-border">
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className={`w-2 h-2 rounded-full ${getFrequencyColor(job.frequency)}`} />
                        <span className="text-sm font-medium text-mc-text truncate">{job.name}</span>
                      </div>
                      <div className="space-y-1 text-xs text-mc-text-secondary">
                        <div className="flex items-center gap-1.5">
                          <Clock className="w-3 h-3" />
                          <span>{job.schedule || '-'} {job.hour !== undefined ? `(${formatTime(job.hour, job.minute)})` : ''}</span>
                        </div>
                        {job.model && <div className="truncate">Model: {job.model}</div>}
                        {job.lastStatus && (
                          <div className="flex items-center gap-1">
                            <span className={`w-1.5 h-1.5 rounded-full ${job.lastStatus === 'ok' ? 'bg-mc-accent-green' : 'bg-mc-accent-red'}`} />
                            Last: {job.lastStatus}
                          </div>
                        )}
                        {job.consecutiveErrors && job.consecutiveErrors > 0 && (
                          <div className="text-mc-accent-red">⚠ {job.consecutiveErrors} consecutive errors</div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
