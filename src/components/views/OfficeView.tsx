'use client';

import { useState, useEffect } from 'react';
import { Building2, Sun, Moon, Focus } from 'lucide-react';
import { useMissionControl } from '@/lib/store';

type Atmosphere = 'normal' | 'focus' | 'late-night';

const atmosphereConfig: Record<Atmosphere, { bg: string; wall: string; floor: string; glow: string; label: string }> = {
  'normal': { bg: 'bg-mc-bg', wall: 'bg-mc-bg-tertiary', floor: 'bg-mc-bg-secondary', glow: 'shadow-mc-accent/20', label: 'Normal' },
  'focus': { bg: 'bg-[#0a0e14]', wall: 'bg-[#1a1f2e]', floor: 'bg-[#0f1320]', glow: 'shadow-mc-accent-purple/30', label: 'Focus Mode' },
  'late-night': { bg: 'bg-[#0a0a12]', wall: 'bg-[#14141e]', floor: 'bg-[#0e0e16]', glow: 'shadow-mc-accent-yellow/20', label: 'Late Night' },
};

interface DeskProps {
  emoji: string;
  name: string;
  role: string;
  active: boolean;
  atmosphere: Atmosphere;
  position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
}

function Desk({ emoji, name, role, active, atmosphere, position }: DeskProps) {
  const config = atmosphereConfig[atmosphere];
  const isLeft = position.includes('left');
  const isTop = position.includes('top');

  return (
    <div className={`relative flex flex-col items-center ${isTop ? '' : 'mt-2'}`}>
      {/* Agent avatar */}
      <div className={`
        relative z-10 w-12 h-12 rounded-full flex items-center justify-center text-2xl
        transition-all duration-500
        ${active
          ? `bg-mc-accent-green/10 ring-2 ring-mc-accent-green/50 ${config.glow} shadow-lg`
          : 'bg-mc-bg-tertiary/50 opacity-60'
        }
      `}>
        {emoji}
        {active && (
          <span className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-mc-accent-green border-2 border-mc-bg animate-pulse-soft" />
        )}
      </div>
      <span className="text-[10px] font-medium text-mc-text mt-1 truncate max-w-[80px] text-center">{name}</span>
      <span className="text-[9px] text-mc-text-secondary truncate max-w-[80px] text-center">{role}</span>

      {/* Desk surface */}
      <div className={`
        w-24 h-14 rounded-md border border-mc-border/50 mt-1
        ${config.wall} relative overflow-hidden
      `}>
        {/* Monitor */}
        <div className={`
          absolute ${isLeft ? 'left-2' : 'right-2'} top-1 w-10 h-7 rounded-sm border border-mc-border/70
          ${active ? 'bg-mc-accent/10' : 'bg-mc-bg/50'}
        `}>
          {active && (
            <div className="w-full h-full flex items-center justify-center">
              <div className="w-6 h-0.5 bg-mc-accent/40 rounded animate-pulse-soft" />
            </div>
          )}
        </div>
        {/* Keyboard */}
        <div className={`absolute ${isLeft ? 'left-2' : 'right-2'} bottom-1.5 w-8 h-2 rounded-[2px] bg-mc-border/40`} />
        {/* Coffee/plant decoration */}
        <div className={`absolute ${isLeft ? 'right-2' : 'left-2'} ${isTop ? 'top-2' : 'bottom-2'} text-[10px]`}>
          {position === 'top-left' ? '☕' : position === 'top-right' ? '🪴' : position === 'bottom-left' ? '📋' : '☕'}
        </div>
      </div>

      {/* Chair (small circle below desk) */}
      <div className={`w-6 h-3 rounded-b-full ${config.wall} border-x border-b border-mc-border/30 -mt-0.5`} />
    </div>
  );
}

function Particle({ delay, atmosphere }: { delay: number; atmosphere: Atmosphere }) {
  const colors = {
    'normal': 'bg-mc-accent/30',
    'focus': 'bg-mc-accent-purple/30',
    'late-night': 'bg-mc-accent-yellow/30',
  };

  return (
    <div
      className={`absolute w-1 h-1 rounded-full ${colors[atmosphere]}`}
      style={{
        left: `${10 + Math.random() * 80}%`,
        top: `${10 + Math.random() * 80}%`,
        animation: `float-particle ${3 + Math.random() * 4}s ease-in-out ${delay}s infinite`,
      }}
    />
  );
}

export function OfficeView() {
  const agents = useMissionControl((s) => s.agents);
  const [atmosphere, setAtmosphere] = useState<Atmosphere>('normal');
  const [mounted, setMounted] = useState(false);

  useEffect(() => { setMounted(true); }, []);

  const config = atmosphereConfig[atmosphere];

  // Map agents to desk positions
  const mainAgent = agents.find((a) => a.is_master);
  const subAgents = agents.filter((a) => !a.is_master);

  const desks: DeskProps[] = [
    {
      emoji: mainAgent?.avatar_emoji || '🌙',
      name: mainAgent?.name || 'Luna',
      role: mainAgent?.role || 'Lead Agent',
      active: mainAgent?.status === 'working',
      atmosphere,
      position: 'top-left',
    },
    {
      emoji: subAgents[0]?.avatar_emoji || '🤖',
      name: subAgents[0]?.name || 'Agent-2',
      role: subAgents[0]?.role || 'Sub-Agent',
      active: subAgents[0]?.status === 'working',
      atmosphere,
      position: 'top-right',
    },
    {
      emoji: subAgents[1]?.avatar_emoji || '🔧',
      name: subAgents[1]?.name || 'Agent-3',
      role: subAgents[1]?.role || 'Sub-Agent',
      active: subAgents[1]?.status === 'working',
      atmosphere,
      position: 'bottom-left',
    },
    {
      emoji: subAgents[2]?.avatar_emoji || '📊',
      name: subAgents[2]?.name || 'Agent-4',
      role: subAgents[2]?.role || 'Sub-Agent',
      active: subAgents[2]?.status === 'working',
      atmosphere,
      position: 'bottom-right',
    },
  ];

  const activeCount = agents.filter((a) => a.status === 'working').length;

  return (
    <div className={`flex-1 flex flex-col overflow-hidden p-6 transition-colors duration-500 ${config.bg}`}>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Building2 className="w-6 h-6 text-mc-accent" />
          <h2 className="text-xl font-semibold text-mc-text">Office</h2>
          <span className="text-xs text-mc-text-secondary">
            {activeCount} working, {agents.length - activeCount} idle
          </span>
        </div>

        {/* Atmosphere selector */}
        <div className="flex items-center gap-1 rounded-lg border border-mc-border overflow-hidden">
          {([
            { id: 'normal' as Atmosphere, icon: Sun, label: 'Normal' },
            { id: 'focus' as Atmosphere, icon: Focus, label: 'Focus' },
            { id: 'late-night' as Atmosphere, icon: Moon, label: 'Late Night' },
          ]).map((atm) => {
            const Icon = atm.icon;
            const isActive = atmosphere === atm.id;
            return (
              <button
                key={atm.id}
                onClick={() => setAtmosphere(atm.id)}
                className={`flex items-center gap-1.5 px-3 py-2 text-xs transition-colors ${
                  isActive
                    ? 'bg-mc-accent/20 text-mc-accent'
                    : 'bg-mc-bg-secondary text-mc-text-secondary hover:text-mc-text'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {atm.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Office scene */}
      <div className={`
        flex-1 relative rounded-xl border border-mc-border overflow-hidden
        ${config.floor} transition-colors duration-500
      `}>
        {/* Wall */}
        <div className={`absolute inset-x-0 top-0 h-1/3 ${config.wall} transition-colors duration-500 border-b border-mc-border/50`}>
          {/* Window */}
          <div className="absolute left-1/2 -translate-x-1/2 top-4 w-32 h-16 rounded-md border border-mc-border/70 bg-mc-accent/5 overflow-hidden">
            <div className="absolute inset-0 flex items-center justify-center text-mc-text-secondary/30">
              {atmosphere === 'late-night' ? '🌃' : atmosphere === 'focus' ? '🧘' : '🏙️'}
            </div>
            <div className="absolute inset-y-0 left-1/2 w-px bg-mc-border/50" />
            <div className="absolute inset-x-0 top-1/2 h-px bg-mc-border/50" />
          </div>

          {/* Whiteboard */}
          <div className="absolute right-6 top-3 w-20 h-12 rounded-sm border border-mc-border/70 bg-mc-bg/40 flex items-center justify-center">
            <span className="text-xs text-mc-text-secondary/50">📋 Board</span>
          </div>

          {/* Clock */}
          <div className="absolute left-6 top-4 w-8 h-8 rounded-full border border-mc-border/70 bg-mc-bg/40 flex items-center justify-center text-xs">
            🕐
          </div>
        </div>

        {/* Floor area with desks */}
        <div className="absolute inset-x-0 bottom-0 top-1/3 flex items-center justify-center">
          <div className="grid grid-cols-2 gap-x-16 gap-y-6">
            {desks.map((desk, i) => (
              <Desk key={i} {...desk} />
            ))}
          </div>
        </div>

        {/* Decorations */}
        <div className="absolute bottom-4 left-6 text-xl">🪴</div>
        <div className="absolute bottom-4 right-6 text-xl">🪴</div>
        <div className="absolute bottom-12 left-1/2 -translate-x-1/2 text-sm">
          <div className="w-20 h-8 rounded-md border border-mc-border/40 bg-mc-bg-tertiary/30 flex items-center justify-center gap-1 text-[10px] text-mc-text-secondary">
            ☕ Lounge
          </div>
        </div>

        {/* Floating particles */}
        {mounted && Array.from({ length: 6 }, (_, i) => (
          <Particle key={i} delay={i * 0.7} atmosphere={atmosphere} />
        ))}

        {/* Status lights on the ceiling */}
        <div className="absolute top-[33%] left-1/4 -translate-x-1/2">
          <div className={`w-2 h-2 rounded-full ${
            activeCount > 0 ? 'bg-mc-accent-green animate-pulse-soft' : 'bg-mc-text-secondary/30'
          }`} />
        </div>
        <div className="absolute top-[33%] right-1/4 translate-x-1/2">
          <div className={`w-2 h-2 rounded-full ${
            activeCount > 1 ? 'bg-mc-accent-green animate-pulse-soft' : 'bg-mc-text-secondary/30'
          }`} />
        </div>
      </div>
    </div>
  );
}
