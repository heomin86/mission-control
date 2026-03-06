'use client';

import { CalendarDays } from 'lucide-react';

const weekDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const hours = Array.from({ length: 10 }, (_, i) => i + 8); // 8AM - 5PM

export function CalendarView() {
  return (
    <div className="flex-1 flex flex-col overflow-hidden p-6">
      <div className="flex items-center gap-3 mb-6">
        <CalendarDays className="w-6 h-6 text-mc-accent" />
        <h2 className="text-xl font-semibold text-mc-text">Calendar</h2>
        <span className="text-xs px-2 py-0.5 rounded-full bg-mc-accent/20 text-mc-accent">Coming Soon</span>
      </div>

      <div className="flex-1 overflow-auto border border-mc-border rounded-lg bg-mc-bg-secondary">
        {/* Header row */}
        <div className="grid grid-cols-[60px_repeat(7,1fr)] border-b border-mc-border sticky top-0 bg-mc-bg-secondary z-10">
          <div className="p-2 text-xs text-mc-text-secondary" />
          {weekDays.map((day) => (
            <div key={day} className="p-2 text-xs font-medium text-mc-text-secondary text-center border-l border-mc-border">
              {day}
            </div>
          ))}
        </div>

        {/* Time grid */}
        {hours.map((hour) => (
          <div key={hour} className="grid grid-cols-[60px_repeat(7,1fr)] border-b border-mc-border/50">
            <div className="p-2 text-xs text-mc-text-secondary text-right pr-3">
              {hour}:00
            </div>
            {weekDays.map((day) => (
              <div key={day} className="h-12 border-l border-mc-border/50" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
